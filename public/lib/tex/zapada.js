/* textură: zăpadă proaspătă — degetul lasă urmă adâncă cu margini ridicate și umbră albăstruie; urma se acoperă încet
   (ninge fin doar cât se reface), apoi zero cadre. Sclipirile sunt statice și se schimbă doar când se mișcă ceva.
   O trecere de desen (relieful = câmp de înălțimi cel mult ~64×64, urcat ca textură doar când s-a schimbat) + fulgi (puncte) doar în refacere. */
(function () {
'use strict';
let G0 = null, PS = null, PF = null, NS = null, bufF = null;
// ---- ajutoare comune (zgomot neted care se repetă, culoarea plăcii, texturi)
function bakeNoise(N, oct, seed) {
  const out = new Uint8Array(N * N * 4);
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let o = 0; o < oct.length; o++) {
      const Lt = oct[o], lat = new Float32Array(Lt * Lt); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * Lt, fy = y / N * Lt, x0 = Math.floor(fx), y0 = Math.floor(fy);
        let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const a = lat[(y0 % Lt) * Lt + x0 % Lt], b = lat[(y0 % Lt) * Lt + (x0 + 1) % Lt], c = lat[((y0 + 1) % Lt) * Lt + x0 % Lt], d = lat[((y0 + 1) % Lt) * Lt + (x0 + 1) % Lt];
        acc[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
      tot += amp; amp *= 0.5;
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, (acc[i] / tot - 0.5) * 1.9 * 255 + 128));
  }
  return out;
}
let pcv = null;
function parseCol(s) {
  try {
    if (!pcv) pcv = document.createElement('canvas').getContext('2d');
    if (!s) return null;
    pcv.fillStyle = '#010203'; pcv.fillStyle = s; const v = pcv.fillStyle; if (v === '#010203') return null;
    if (v[0] === '#') return [parseInt(v.substr(1, 2), 16) / 255, parseInt(v.substr(3, 2), 16) / 255, parseInt(v.substr(5, 2), 16) / 255];
    const m = v.match(/[\d.]+/g); if (m) return [m[0] / 255, m[1] / 255, m[2] / 255];
  } catch (e) { /* ok */ }
  return null;
}
// culoarea plăcii (CSS var --tc, setată inline de Mozaic); citită ieftin, reparsată doar când se schimbă
function tileRGB(T, fb) {
  const d = T.data; let v = T.el.style.getPropertyValue('--tc');
  if (!v) {
    if (d._cs === undefined) d._cs = (getComputedStyle(T.el).getPropertyValue('--tc') || getComputedStyle(document.documentElement).getPropertyValue('--accent') || '').trim();
    v = d._cs;
  }
  if (v !== d._tcs || !d.tc) { d._tcs = v; d.tc = parseCol(v) || fb; }
  return d.tc;
}
function mkTex(gl, w, h, data, lin, rep) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (data && data.nodeName) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const f = lin ? gl.LINEAR : gl.NEAREST, wr = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return t;
}
const QVS = `attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vPx;
void main(){ vPx = aP * uRect.zw; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const SFS = `precision mediump float;
uniform sampler2D uH, uNs, uRnd; uniform vec2 uHg, uSz; uniform float uCell, uT; uniform vec3 uBase, uShade;
varying vec2 vPx;
float hAt(vec2 uv){ return (texture2D(uH, uv).r * 255.0 - 128.0) / 127.0; }
void main(){
  vec2 uv = (vPx / uCell + 1.0) / uHg;
  vec2 ex = vec2(1.0 / uHg.x, 0.0), ey = vec2(0.0, 1.0 / uHg.y);
  float h = hAt(uv);
  vec2 g = vec2(hAt(uv + ex) - hAt(uv - ex), hAt(uv + ey) - hAt(uv - ey)) * 0.5;
  vec2 q = vPx / 64.0;
  float n0 = texture2D(uNs, q).r;
  vec2 nm = vec2(texture2D(uNs, q + vec2(0.012, 0.0)).r - n0, texture2D(uNs, q + vec2(0.0, 0.012)).r - n0) + 0.5 * vec2(texture2D(uNs, q * 3.1 + vec2(0.011, 0.0)).g - texture2D(uNs, q * 3.1).g, texture2D(uNs, q * 3.1 + vec2(0.0, 0.011)).g - texture2D(uNs, q * 3.1).g);
  vec3 N = normalize(vec3(-g * 2.6 - nm * 1.5, 1.0));
  vec3 L = vec3(-0.505, -0.606, 0.626);
  float shade = max(dot(N, L), 0.0) / 0.626;
  vec3 col = mix(uShade, uBase, smoothstep(0.05, 0.92, shade)) * (0.92 + 0.08 * min(shade, 1.3));
  col = mix(col, uShade * 0.85, clamp(-h * 1.1, 0.0, 1.0) * 0.5);
  float cs = clamp((hAt(uv + vec2(-0.64 / uHg.x, -0.77 / uHg.y) * 1.8) - h - 0.12) * 2.5, 0.0, 1.0);   // umbra aruncată de marginea ridicată
  col = mix(col, uShade * 0.8, cs * 0.55);
  vec4 rr = texture2D(uRnd, floor(vPx * 0.9) / 256.0);
  col *= 0.975 + 0.05 * rr.b;
  // sclipiri fine: fațete minuscule orientate la întâmplare; pâlpâie doar cât se mișcă ceva (uT avansează doar în cadre)
  if (rr.r > 0.955) {
    vec3 f = normalize(vec3((rr.g - 0.5) * 1.5, (rr.b - 0.5) * 1.5, 1.0));
    vec3 N2 = normalize(N + f * 0.55);
    float sp = pow(max(dot(N2, vec3(-0.27, -0.33, 0.9)), 0.0), 70.0) * (0.55 + 0.45 * sin(uT * 7.0 + rr.g * 60.0));
    col += vec3(1.0, 1.0, 0.98) * sp * 1.25 * smoothstep(0.35, 0.8, shade);
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const FVS = `attribute vec3 aF; uniform vec2 uScreen, uOrg; uniform float uSize;
void main(){ gl_Position = vec4((aF.xy + uOrg) / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; gl_PointSize = uSize * aF.z; }`;
const FFS = `precision mediump float;
void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = smoothstep(1.0, 0.55, r);
  gl_FragColor = vec4(mix(vec3(0.62, 0.74, 0.92), vec3(1.0), smoothstep(0.95, 0.3, r)) * a, a); }`;

function sizeGrid(T, w, h) {
  const d = T.data, gl = G0.gl, cell = Math.max(4, Math.ceil(Math.max(w, h) / 60)), gw = Math.ceil(w / cell) + 3, gh = Math.ceil(h / cell) + 3;
  if (d.cell === cell && d.gw === gw && d.gh === gh) return;
  if (d.tex) gl.deleteTexture(d.tex);
  d.cell = cell; d.gw = gw; d.gh = gh;
  d.hh = new Float32Array(gw * gh); d.hb = new Uint8Array(gw * gh * 4); d.hb.fill(128); for (let i = 3; i < d.hb.length; i += 4) d.hb[i] = 255;
  d.tex = mkTex(gl, gw, gh, d.hb, true, false); d.dirty = false; d.fl = new Float32Array(36 * 3); d.nfl = 0;
}
function upload(T) {
  const d = T.data, gl = G0.gl, hh = d.hh, b = d.hb;
  for (let i = 0; i < hh.length; i++) b[i * 4] = Math.max(0, Math.min(255, Math.round(128 + hh[i] * 127)));
  gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.gw, d.gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); d.dirty = false;
}
function stamp(T, x, y, r, depth) {
  const d = T.data; if (!d.hh) return;
  const cx = x / d.cell + 0.5, cy = y / d.cell + 0.5, rc = r * 1.8 / d.cell, hh = d.hh, C = d.cell;
  for (let j = Math.max(0, Math.floor(cy - rc)); j <= Math.min(d.gh - 1, Math.ceil(cy + rc)); j++)
    for (let i = Math.max(0, Math.floor(cx - rc)); i <= Math.min(d.gw - 1, Math.ceil(cx + rc)); i++) {
      const dx = (i - 1 - cx + 0.5) * C + 0, dy = (j - 1 - cy + 0.5) * C, q = Math.hypot(dx, dy) / r, k = j * d.gw + i;
      if (q < 1) { const v = -depth * Math.pow(1 - q * q, 1.5); if (v < hh[k]) hh[k] = v; }
      else { const e = (q - 1.3) / 0.3, b = depth * 0.5 * Math.exp(-e * e); if (b > 0.02 && hh[k] > -0.02 && b > hh[k]) hh[k] = b; }
    }
  d.dirty = true; d.rest = 0; d.rec = true; G0.kick();
}
function sfx(T, g, rate) {
  const S = G0.snd; if (!S.sample('zapada', { g, rate, vary: 0.12 })) S.synth.brush(14, 'zapada');
}

MZTex.register('zapada', {
  name: 'zăpadă',
  sounds: ['zapada'],
  palettes: {
    zi:   { name: 'proaspătă', base: [0.97, 0.98, 1.0], shade: [0.55, 0.69, 0.9] },
    seara: { name: 'amurg',     base: [0.8, 0.86, 0.98], shade: [0.34, 0.45, 0.74] },
  },
  init(G) {
    G0 = G; PS = G.prog(QVS, SFS, ['aP']); PF = G.prog(FVS, FFS, ['aF']); bufF = G.gl.createBuffer();
    NS = mkTex(G.gl, 64, 64, bakeNoise(64, [4, 8, 16, 32], 31337), true, true);
  },
  draw(T, rc) {
    const G = G0, gl = G.gl, d = T.data, u = PS.u;
    if (d.time === undefined) { d.time = 0; d.rest = 0; d.dacc = 0; d.sn = 0; }
    sizeGrid(T, rc[2], rc[3]); if (d.dirty) upload(T);
    d.w = rc[2]; d.h = rc[3];
    gl.useProgram(PS.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform1i(u.uH, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, NS); gl.uniform1i(u.uNs, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.noiseTex); gl.uniform1i(u.uRnd, 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H); gl.uniform2f(u.uSz, rc[2], rc[3]);
    gl.uniform2f(u.uHg, d.gw, d.gh); gl.uniform1f(u.uCell, d.cell); gl.uniform1f(u.uT, d.time);
    const p = T.pal; gl.uniform3f(u.uBase, p.base[0], p.base[1], p.base[2]); gl.uniform3f(u.uShade, p.shade[0], p.shade[1], p.shade[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (d.nfl > 0) {   // fulgii (puncte), doar cât se reface urma
      gl.useProgram(PF.p); G.attrs(1); gl.bindBuffer(gl.ARRAY_BUFFER, bufF); gl.bufferData(gl.ARRAY_BUFFER, d.fl.subarray(0, d.nfl * 3), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      gl.uniform2f(PF.u.uScreen, G.W, G.H); gl.uniform2f(PF.u.uOrg, rc[0], rc[1]); gl.uniform1f(PF.u.uSize, 3.2 * G.dpr);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, d.nfl); gl.disable(gl.BLEND);
    }
  },
  step(T, dt) {
    const d = T.data; if (!d.hh) return false;
    d.time += dt; d.rest += dt;
    let more = false;
    // urma se acoperă încet, după ce degetul s-a oprit un pic
    if (d.rec && d.rest > 0.5) {
      const hh = d.hh, k = Math.exp(-dt * 0.3), lin = dt * 0.022; let e = 0;
      for (let i = 0; i < hh.length; i++) {
        let v = hh[i]; if (v === 0) continue;
        v *= k; v = v > 0 ? Math.max(0, v - lin) : Math.min(0, v + lin);
        if (Math.abs(v) < 0.006) v = 0; hh[i] = v; e += Math.abs(v);
      }
      d.dirty = true; if (e > 0) more = true; else d.rec = false;
      // ninge fin peste urmă, doar cât se reface
      if (e > 0.8 && d.nfl < 28 && Math.random() < dt * 22) { const j = d.nfl++ * 3; d.fl[j] = Math.random() * d.w; d.fl[j + 1] = -4; d.fl[j + 2] = 0.7 + Math.random() * 0.6; d.fv = d.fv || []; d.fv[j / 3] = [70 + Math.random() * 60, Math.random() * 6.28]; }
    } else if (d.rec) more = true;
    for (let i = 0; i < d.nfl; i++) {
      const j = i * 3, v = d.fv[i]; d.fl[j + 1] += v[0] * dt * d.fl[j + 2]; d.fl[j] += Math.sin(d.time * 2 + v[1]) * 9 * dt;
      if (d.fl[j + 1] > d.h + 4) { d.nfl--; const l = d.nfl * 3; d.fl[j] = d.fl[l]; d.fl[j + 1] = d.fl[l + 1]; d.fl[j + 2] = d.fl[l + 2]; d.fv[i] = d.fv[d.nfl]; i--; }
    }
    if (d.nfl > 0) more = true;
    return more || d.dirty;
  },
  tap(T, x, y) { const d = T.data; if (!d.hh) return; stamp(T, x, y, 17, 0.95); sfx(T, 0.9, 0.85); try { navigator.vibrate && navigator.vibrate(6); } catch (e) { /* ok */ } },
  down(T, x, y) { const d = T.data; if (!d.hh) return; d.dacc = 0; stamp(T, x, y, 12, 0.8); sfx(T, 0.6, 0.95); },
  move(T, x, y, vx, vy) {
    const d = T.data; if (!d.hh) return;
    const l = Math.hypot(vx, vy), n = Math.max(1, Math.ceil(l / 2));
    for (let i = 1; i <= n; i++) stamp(T, x - vx + vx * i / n, y - vy + vy * i / n, 12, 0.8);
    d.dacc += l; const now = performance.now();
    if (d.dacc > 26 && now - d.sn > 90) { d.dacc = 0; d.sn = now; sfx(T, Math.min(0.75, 0.25 + l / 40), 0.9 + Math.random() * 0.25); }
  },
  up() {},
  release(T) { const d = T.data; if (d.tex && G0 && G0.gl) G0.gl.deleteTexture(d.tex); d.tex = null; d.hh = null; },
});
})();
