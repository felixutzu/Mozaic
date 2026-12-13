/* textură: nisip (plajă / ud) — degetul lasă urmă în nisip (șanț cu margini ridicate), care rămâne mult și se netezește foarte încet.
   Conține și ajutorul comun MZTex.surf folosit de nisip, mușchi, lemn și catifea (suprafață din imagine reală + hartă de normale
   + o grilă mică de înălțimi/direcții calculată pe CPU și urcată ca textură doar când s-a schimbat). */
(function () {
'use strict';
const clamp8 = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;

// ------------------------------------------------------------------ ajutor comun
const VS = `attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vPx;
void main(){ vPx = aP * uRect.zw; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uImg, uNrm, uGrid;
uniform vec2 uSize, uOff; uniform float uScale, uNs, uGs, uRef, uRecol, uFlat;
uniform vec3 uTint, uMul, uAvg, uLP; uniform vec4 uP, uQ;
varying vec2 vPx;
void main(){
  vec3 L = normalize(vec3(-0.48, -0.56, 0.68));
  vec2 uv = vPx / uScale + uOff;
  vec4 g = texture2D(uGrid, vPx / uSize);
  vec3 c;
#if MODE == 2
  uv -= (g.rg - 0.502) * 4.0 * 0.012;
#endif
  if (uFlat > 0.5) c = uAvg;
  else {
    c = texture2D(uImg, uv).rgb;
    float gr = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 rc = uTint * pow(gr / uRef, 0.85); float mx = max(rc.r, max(rc.g, rc.b)); rc = mix(rc, vec3(mx), smoothstep(0.35, 1.3, mx) * 0.55); c = mix(c, rc, uRecol) * uMul;
  }
  vec3 n3 = texture2D(uNrm, uv).rgb * 2.0 - 1.0;
  vec2 nm = n3.xy / max(n3.z, 0.4);
  vec3 col;
#if MODE == 1 || MODE == 2
  vec2 gs = (g.rg - 0.502) * 4.0; float hh = (g.b - 0.502) * 2.55;
  vec3 N = normalize(vec3(nm * uNs - gs * uGs, 1.0));
  float dif = max(dot(N, L), 0.0) / L.z;
  float lit = 0.34 + 0.66 * dif;
  float ao = 1.0 + uP.x * min(hh, 0.0) + uQ.x * max(hh, 0.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float sp = pow(max(dot(N, H), 0.0), uP.z) * uP.y;
  col = c * lit * ao + sp * (0.55 + 0.45 * c);
#elif MODE == 3
  vec2 gs = (g.rg - 0.502) * 4.0; float hh = (g.b - 0.502) * 2.55;
  vec3 N = normalize(vec3(nm * uNs - gs * uGs, 1.0));
  float dif = max(dot(N, L), 0.0) / L.z;
  vec3 Lp = uLP - vec3(vPx, 0.0); float dd = length(Lp); vec3 L2 = Lp / dd;
  vec3 H2 = normalize(L2 + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(N, H2), 0.0);
  float glow = pow(max(L2.z, 0.0), 10.0);
  float lit = 0.80 + 0.20 * dif + uP.x * 0.30 * glow * (0.5 + 0.5 * dif);
  float ao = 1.0 + 0.45 * min(hh, 0.0);
  float sp = (pow(nh, uP.z) * 0.55 + pow(nh, uP.z * 5.0) * 0.6) * uP.x;
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0)); sp += pow(max(dot(N, H), 0.0), 60.0) * 0.12;
  float env = 0.045 * (1.0 - vPx.y / uSize.y) + 0.03;
  col = c * lit * ao + (sp + env) * mix(vec3(1.0), c * 1.6, 0.25);
#else
  vec2 p = (g.rg - 0.502) * 2.0; float mag = min(length(p), 1.0);
  vec2 Lx = normalize(L.xy);
  vec3 Nf = normalize(vec3(p * uGs + nm * uNs, 1.0));
  float dif = max(dot(Nf, L), 0.0) / L.z;
  float lit = 0.32 + 0.68 * dif;
  float to = dot(p, Lx);
  float f = 1.0 + uP.x * to - uP.y * mag * (1.0 - abs(to));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float sp = pow(max(dot(Nf, H), 0.0), 7.0) * uP.z;
  float sh = pow(max(to, 0.0), 1.4) * mag * uP.w;
  col = c * lit * max(f, 0.3) + (c * 0.8 + 0.12) * (sp + sh);
#endif
  gl_FragColor = vec4(col, 1.0);
}`;

const S = {
  G: null, gl: null, progs: {}, white: null, flat: null, P4: new Float32Array(4),
  init(G) {
    if (S.gl === G.gl) return;
    S.G = G; S.gl = G.gl; S.progs = {};
    const gl = G.gl, mk = px => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    S.white = mk([255, 255, 255, 255]); S.flat = mk([128, 128, 255, 255]);
  },
  prog(mode) { return S.progs[mode] || (S.progs[mode] = S.G.prog(VS, '#define MODE ' + mode + '\n' + FS, ['aP'])); },
  // câmp: kind 'h' = înălțime (+viteză), 'p' = direcția perișorilor (px,py)
  field(T, rc, kind, N) {
    const d = T.data, w = rc[2], h = rc[3];
    let f = d.f;
    if (f && Math.abs(f.w - w) < 2 && Math.abs(f.h - h) < 2) return f;
    if (f) S.drop(T);
    const gl = S.gl, big = Math.max(w, h), M = Math.max(24, Math.min(N, Math.round(big / 4.5)));
    const gw = w >= h ? M : Math.max(8, Math.round(M * w / h)), gh = w >= h ? Math.max(8, Math.round(M * h / w)) : M, n = gw * gh;
    f = d.f = { gw, gh, n, w, h, cw: w / gw, ch: h / gh, kind, a: new Float32Array(n), b: new Float32Array(n), bytes: new Uint8Array(n * 4), tex: gl.createTexture(), dirty: true };
    gl.bindTexture(gl.TEXTURE_2D, f.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, f.bytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return f;
  },
  drop(T) { const f = T.data.f; if (f && S.gl) S.gl.deleteTexture(f.tex); T.data.f = null; },
  upload(f, Hd) {
    const gl = S.gl, gw = f.gw, gh = f.gh, a = f.a, by = f.bytes;
    if (f.kind === 'h') {
      const kx = Hd / (2 * f.cw) * 63.75, ky = Hd / (2 * f.ch) * 63.75;
      for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
        const l = x > 0 ? i - 1 : i, r = x < gw - 1 ? i + 1 : i, u = y > 0 ? i - gw : i, dn = y < gh - 1 ? i + gw : i, j = i * 4;
        by[j] = clamp8(127.5 + (a[r] - a[l]) * kx); by[j + 1] = clamp8(127.5 + (a[dn] - a[u]) * ky); by[j + 2] = clamp8(128 + a[i] * 100); by[j + 3] = 255;
      }
    } else {
      const b = f.b;
      for (let i = 0, j = 0; i < f.n; i++, j += 4) { by[j] = clamp8(128 + a[i] * 127); by[j + 1] = clamp8(128 + b[i] * 127); by[j + 2] = 128; by[j + 3] = 255; }
    }
    gl.bindTexture(gl.TEXTURE_2D, f.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gw, gh, gl.RGBA, gl.UNSIGNED_BYTE, by);
    f.dirty = false;
  },
  // desenează placa: mode 1 nisip, 2 mușchi, 3 lemn, 4 catifea
  draw(T, rc, mode, scale, ns, gs, Hd) {
    const G = S.G, gl = S.gl, d = T.data, p = T.pal, f = d.f; if (!f) return;
    if (f.dirty) S.upload(f, Hd);
    d.ic = (d.ic || 0) + 1;
    if (!d.ti || !d.tn || d.ic % 30 === 0) { const a = G.img(p.img), b = G.img(p.img, 'n'); if (a) d.ti = a; if (b) d.tn = b; }
    if (!d.off) d.off = [Math.random(), Math.random()];
    const pr = S.prog(mode), u = pr.u, ok = !!d.ti;
    gl.useProgram(pr.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ok ? d.ti : S.white); gl.uniform1i(u.uImg, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.tn || S.flat); gl.uniform1i(u.uNrm, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.uniform1i(u.uGrid, 2);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H); gl.uniform2f(u.uSize, rc[2], rc[3]);
    gl.uniform2f(u.uOff, d.off[0], d.off[1]); gl.uniform1f(u.uScale, scale);
    gl.uniform1f(u.uNs, d.tn ? ns : 0); gl.uniform1f(u.uGs, gs); gl.uniform1f(u.uRef, p.ref || 0.5);
    gl.uniform1f(u.uRecol, p.tint ? 1 : 0); gl.uniform1f(u.uFlat, ok ? 0 : 1);
    gl.uniform3fv(u.uTint, p.tint || p.avg); gl.uniform3fv(u.uMul, p.mul || ONE3); gl.uniform3fv(u.uAvg, p.avg);
    const lp = d.lp || ZLP; gl.uniform3f(u.uLP, lp[0], lp[1], lp[2]);
    const P4 = S.P4; P4[0] = mode === 3 ? lp[3] : p.P[0]; P4[1] = p.P[1]; P4[2] = p.P[2]; P4[3] = p.P[3];
    gl.uniform4fv(u.uP, P4); gl.uniform4fv(u.uQ, p.Q || Q0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
  },
};
const ONE3 = [1, 1, 1], ZLP = [0, 0, 260, 0], Q0 = [0.1, 0, 0, 0];
window.MZTex.surf = S;

// ------------------------------------------------------------------ nisip
const HD = 7, FR = 15;           // adâncimea șanțului (px) și raza degetului (px)
let G0 = null;
function stamp(T, x, y, R, depth, dirx, diry) {   // dirx,diry = direcția mișcării (0,0 = adâncitură rotundă cu inel complet)
  const f = T.data.f; if (!f) return;
  const gw = f.gw, gh = f.gh, cw = f.cw, ch = f.ch, a = f.a, Rm = R * 1.55, ir = Rm / R;
  const x0 = Math.max(0, Math.floor((x - Rm) / cw)), x1 = Math.min(gw - 1, Math.ceil((x + Rm) / cw)), y0 = Math.max(0, Math.floor((y - Rm) / ch)), y1 = Math.min(gh - 1, Math.ceil((y + Rm) / ch));
  const dm = Math.hypot(dirx, diry), hasDir = dm > 0.01, ux = hasDir ? dirx / dm : 0, uy = hasDir ? diry / dm : 0;
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const px = (gx + 0.5) * cw - x, py = (gy + 0.5) * ch - y, r = Math.hypot(px, py), dn = r / R;
    if (dn > ir) continue;
    const gp = -Math.exp(-(dn / 0.62) * (dn / 0.62)) * depth;
    let wl = 1; if (hasDir && r > 0.5) { const c = (px * ux + py * uy) / r; wl = 1 - c * c; wl = wl * wl; }
    const t = (dn - 0.98) / 0.3, rp = 0.55 * Math.exp(-t * t) * wl * (0.7 + 0.3 * depth);
    const tg = gp + rp + (rp > 0.04 ? (Math.random() - 0.5) * 0.09 : 0), i = gy * gw + gx, cur = a[i];
    if (tg < cur && gp < -0.03) a[i] = tg; else if (tg > cur && gp > -0.12) a[i] = tg;
  }
  f.dirty = true; T.data.has = true;
}
function catchUp(T) {   // netezire/estompare foarte lentă, aplicată „leneș” când placa se redesenează (zero cadre în repaus)
  const d = T.data, f = d.f, now = performance.now(); if (!f) return;
  const dt = (now - (d.tl || now)) / 1000;
  if (dt < 0.35) { if (!d.tl) d.tl = now; return; }
  d.tl = now; if (!d.has) return;
  const gw = f.gw, gh = f.gh, a = f.a, t = f.b, k = Math.exp(-dt / 140), pass = Math.min(4, Math.ceil(dt / 12)), al = Math.min(0.5, (1 - Math.exp(-dt / 55)) / pass);
  let mx = 0;
  for (let s = 0; s < pass; s++) {
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      const l = x > 0 ? a[i - 1] : a[i], r = x < gw - 1 ? a[i + 1] : a[i], u = y > 0 ? a[i - gw] : a[i], dn = y < gh - 1 ? a[i + gw] : a[i];
      t[i] = a[i] + al * ((l + r + u + dn) * 0.25 - a[i]);
    }
    for (let i = 0; i < f.n; i++) a[i] = t[i];
  }
  for (let i = 0; i < f.n; i++) { a[i] *= k; const m = Math.abs(a[i]); if (m < 0.004) a[i] = 0; else if (m > mx) mx = m; }
  d.has = mx > 0; f.dirty = true;
}
function sndTap(S, g) { if (!S.sample('nisip', { g, rate: 1, vary: 0.1 })) S.synth.brush(10, 'nisip'); }

MZTex.register('nisip', {
  name: 'nisip',
  sounds: ['nisip'],
  palettes: {
    plaja: { name: 'plajă', img: 'nisip', avg: [.87, .73, .53], ref: 0.75, mul: [1, 1, 1], P: [0.22, 0.07, 18, 0], Q: [0.06, 0, 0, 0] },
    ud:    { name: 'ud',    img: 'nisip', avg: [.50, .40, .29], ref: 0.75, mul: [0.60, 0.53, 0.47], P: [0.34, 0.55, 46, 0], Q: [0.10, 0, 0, 0] },
  },
  init(G) { G0 = G; S.init(G); },
  draw(T, rc) {
    S.field(T, rc, 'h', 72);
    catchUp(T);
    S.draw(T, rc, 1, 340, 0.85, 1.0, HD);
  },
  tap(T, x, y) {
    if (!T.data.f) return;
    stamp(T, x, y, FR * 1.5, 1.15, 0, 0); sndTap(G0.snd, 0.55);
    try { navigator.vibrate && navigator.vibrate(6); } catch (e) { /* ok */ }
  },
  down(T, x, y) { const d = T.data; d.lx = x; d.ly = y; d.dx = 0; d.dy = 0; if (d.f) stamp(T, x, y, FR, 1, 0, 0); },
  move(T, x, y, vx, vy) {
    const d = T.data, f = d.f; if (!f) return;
    if (d.lx === undefined) { d.lx = x - vx; d.ly = y - vy; }
    const sx = x - d.lx, sy = y - d.ly, L = Math.hypot(sx, sy);
    d.dx += (sx - d.dx) * 0.5; d.dy += (sy - d.dy) * 0.5;
    const n = Math.max(1, Math.ceil(L / (FR * 0.4)));
    for (let i = 1; i <= n; i++) stamp(T, d.lx + sx * i / n, d.ly + sy * i / n, FR, 1, d.dx, d.dy);
    d.lx = x; d.ly = y;
    G0.snd.rub('nisip', Math.min(40, L * 1.6));
  },
  up(T) { T.data.lx = undefined; G0.snd.stopRub(); },
  step() { return false; },
  release(T) { S.drop(T); },
});
})();
