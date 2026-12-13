/* textură: gheață — bule de aer prinse, fisuri fine, chiciură; atingerea crapă gheața, tragerea topește chiciura
   (rămâne gheață clară și umedă, care îngheață la loc încet, cu cristale care cresc din margini).
   Două treceri: gheața + chiciura (un shader, detaliile dintr-o textură generată o singură dată), apoi crăpăturile (buffer static). */
(function () {
'use strict';
let G0 = null, PI = null, PC = null, bufC = null, DET = null, NS = null;
const CELL = 8;   // celula câmpului de chiciură (px)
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
// ---- crăpături (generate procedural; partajate între sticlă și gheață)
const rnd = Math.random;
function ray(out, x, y, ang, len, d0, w, depth) {
  let px = x, py = y, a = ang, d = d0, rem = len; const pts = [[px, py, d]];
  while (rem > 0) {
    const sl = 6 + rnd() * 12; a += (rnd() - 0.5) * 0.46;
    const nx = px + Math.cos(a) * sl, ny = py + Math.sin(a) * sl;
    out.push(px, py, nx, ny, d, d + sl, w, w * 0.93);
    pts.push([nx, ny, d + sl]);
    if (depth < 2 && rnd() < 0.2 && rem > 36) ray(out, nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.55), rem * (0.3 + rnd() * 0.3), d + sl, w * 0.72, depth + 1);
    px = nx; py = ny; d += sl; rem -= sl; w *= 0.93;
  }
  return pts;
}
function genImpact(x, y, sc, mini) {
  const out = [], N = mini ? 3 + (rnd() * 2 | 0) : 7 + (rnd() * 4 | 0), rays = [], a0 = rnd() * 6.283;
  for (let i = 0; i < N; i++) {
    const ang = a0 + (i + (rnd() - 0.5) * 0.7) / N * 6.283, len = (mini ? 22 + rnd() * 34 : 46 + rnd() * 96) * sc;
    rays.push(ray(out, x, y, ang, len, 0, mini ? 0.8 : 1.05, 0));
  }
  if (!mini) {
    for (let k = 0; k < 14; k++) { const a = rnd() * 6.283, l = (2 + rnd() * 7) * sc; out.push(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, x + Math.cos(a) * l, y + Math.sin(a) * l, 0, l, 1.6, 1.0); }   // zona strivită din centru
    for (const j of [3, 6]) for (let i = 0; i < N; i++) {   // inele nepotrivite între raze (pânză de păianjen)
      const A = rays[i], B = rays[(i + 1) % N]; if (rnd() < 0.4 || A.length <= j || B.length <= j) continue;
      const p = A[j], q = B[j], mx = (p[0] + q[0]) / 2 + (rnd() - 0.5) * 8, my = (p[1] + q[1]) / 2 + (rnd() - 0.5) * 8, dd = (p[2] + q[2]) / 2 + 6;
      out.push(p[0], p[1], mx, my, p[2], dd, 0.7, 0.62, mx, my, q[0], q[1], dd, q[2] + 12, 0.62, 0.7);
    }
  }
  return new Float32Array(out);
}
function crackVerts(imps) {   // cvadrilatere (2 triunghiuri) pe segment: x,y, v(-1..1 peste crăpătură), d (distanța de la impact), t0, grosime
  let n = 0; for (const im of imps) n += im.seg.length / 8;
  const v = new Float32Array(n * 36); let o = 0;
  for (const im of imps) { const s = im.seg;
    for (let i = 0; i < s.length; i += 8) {
      let dx = s[i + 2] - s[i], dy = s[i + 3] - s[i + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      let nx = -dy, ny = dx; if (nx + ny < 0) { nx = -nx; ny = -ny; }   // partea +v e mereu spre dreapta-jos (lumina vine din stânga-sus)
      const x0 = s[i] - dx * 1.2, y0 = s[i + 1] - dy * 1.2, x1 = s[i + 2] + dx * 1.2, y1 = s[i + 3] + dy * 1.2, H = 5;
      for (let k = 0; k < 6; k++) { const q = [0, 1, 2, 2, 1, 3][k], e = q >> 1, sg = (q & 1) ? 1 : -1;
        v[o++] = (e ? x1 : x0) + nx * H * sg; v[o++] = (e ? y1 : y0) + ny * H * sg; v[o++] = sg; v[o++] = s[i + 4 + e]; v[o++] = im.t0; v[o++] = s[i + 6 + e]; }
    } }
  return v;
}
// textura de detalii (se generează o dată, se repetă): R = fisuri fine, G = bule de aer, B = harta cristalelor de chiciură
function makeDetail() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  const r = Math.random;
  const copies = fn => { for (let dx = -N; dx <= N; dx += N) for (let dy = -N; dy <= N; dy += N) fn(dx, dy); };
  const line = (pts, col, wd) => { c.strokeStyle = col; c.lineWidth = wd; copies((dx, dy) => { c.beginPath(); c.moveTo(pts[0][0] + dx, pts[0][1] + dy); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0] + dx, pts[i][1] + dy); c.stroke(); }); };
  // bule de aer: unele rotunde, unele alungite pe verticală, în coloane
  for (let i = 0; i < 60; i++) {
    const x = r() * N, y = r() * N, rad = 1.2 + Math.pow(r(), 2.4) * 6, el = r() < 0.22 ? 1.5 + r() * 2 : 1;
    copies((dx, dy) => { const X = x + dx, Y = y + dy; if (X < -rad - 2 || X > N + rad + 2 || Y < -rad * el - 2 || Y > N + rad * el + 2) return;
      c.save(); c.translate(X, Y); c.scale(1, el); const g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, 'rgba(0,255,0,0.75)'); g.addColorStop(0.72, 'rgba(0,255,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, 6.2832); c.fill(); c.restore(); });
  }
  // fisuri fine: rătăciri cu ramificații
  for (let i = 0; i < 16; i++) {
    let x = r() * N, y = r() * N, a = r() * 6.28; const pts = [[x, y]], n = 14 + (r() * 22 | 0);
    for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * (3 + r() * 5); y += Math.sin(a) * (3 + r() * 5); pts.push([x, y]);
      if (r() < 0.12) { let bx = x, by = y, ba = a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7); const bp = [[bx, by]]; for (let j = 0; j < 4 + (r() * 6 | 0); j++) { ba += (r() - 0.5) * 0.6; bx += Math.cos(ba) * 4; by += Math.sin(ba) * 4; bp.push([bx, by]); } line(bp, 'rgba(255,0,0,0.5)', 0.6); } }
    line(pts, 'rgba(255,0,0,' + (0.35 + r() * 0.45).toFixed(2) + ')', 0.7 + r() * 0.5);
  }
  // cristale de chiciură: ferigi + pete moi
  const fern = (x, y, a, len, wd) => {
    const stem = [[x, y]]; let px = x, py = y; const st = 3 + r() * 2, n = Math.max(2, len / st | 0);
    for (let k = 1; k <= n; k++) { px += Math.cos(a) * st; py += Math.sin(a) * st; stem.push([px, py]);
      const bl = (len * 0.42) * (1 - k / (n + 1)) + 2;
      for (const sg of [-1, 1]) { const ba = a + sg * (0.75 + r() * 0.3); line([[px, py], [px + Math.cos(ba) * bl, py + Math.sin(ba) * bl]], 'rgba(0,0,255,0.6)', 0.8); } }
    line(stem, 'rgba(0,0,255,0.8)', 1.1);
  };
  for (let i = 0; i < 38; i++) fern(r() * N, r() * N, r() * 6.28, 24 + r() * 44);
  for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, rad = 5 + r() * 16;
    copies((dx, dy) => { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad); g.addColorStop(0, 'rgba(0,0,255,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x + dx, y + dy, rad, 0, 6.2832); c.fill(); }); }
  return cv;
}
const IFS = `precision mediump float;
uniform sampler2D uDet, uNs, uFr, uRnd; uniform vec2 uSz, uFg; uniform float uMode; uniform vec3 uTint;
varying vec2 vPx;
void main(){
  vec2 uv = vPx / 200.0;
  vec4 det = texture2D(uDet, uv);
  vec4 ns = texture2D(uNs, vPx / 240.0);
  vec4 ns2 = texture2D(uNs, vPx / vec2(380.0, 64.0) + 0.37);
  vec4 fr = texture2D(uFr, (vPx / ${CELL}.0 + 1.0) / uFg);
  float wet = fr.g;
  float cloud = ns.r * 0.55 + ns.g * 0.45;
  vec3 ice = uTint * (0.72 + 0.6 * cloud);
  float lay = smoothstep(0.52, 0.86, ns2.b * 0.75 + ns.a * 0.4) * (1.0 - 0.75 * wet);
  ice = mix(ice, vec3(0.74, 0.88, 0.95), lay * (uMode < 0.5 ? 0.3 : 0.3));
  ice *= 1.14 - 0.3 * (vPx.x / uSz.x * 0.5 + vPx.y / uSz.y * 0.5);
  // bule de aer prinse: corp alburiu, contur întunecat, sclipire pe marginea luminată
  float h = det.g;
  vec2 e = vec2(1.6 / 256.0, 0.0);
  vec2 gr = vec2(texture2D(uDet, uv + e.xy).g - texture2D(uDet, uv - e.xy).g, texture2D(uDet, uv + e.yx).g - texture2D(uDet, uv - e.yx).g);
  float rim = clamp(length(gr) * 3.5, 0.0, 1.0);
  ice = mix(ice, vec3(0.8, 0.93, 1.0), clamp(h * 0.9, 0.0, 1.0) * 0.4);
  ice *= 1.0 - rim * 0.32;
  ice += vec3(0.9, 0.97, 1.0) * pow(clamp(dot(gr, vec2(-0.7, -0.7)) * 4.0, 0.0, 1.0), 1.5) * 0.55;
  ice = mix(ice, vec3(0.9, 0.97, 1.0), det.r * (0.38 - 0.18 * wet));   // fisuri fine
  // luciul suprafeței: relief fin din zgomot + reflexii
  vec2 bg = vec2(texture2D(uNs, vPx / 90.0 + vec2(0.012, 0.0)).g - texture2D(uNs, vPx / 90.0 - vec2(0.012, 0.0)).g, texture2D(uNs, vPx / 90.0 + vec2(0.0, 0.012)).g - texture2D(uNs, vPx / 90.0 - vec2(0.0, 0.012)).g);
  vec3 nrm = normalize(vec3(bg * (2.5 + 5.0 * wet), 1.0));
  float spec = pow(max(dot(nrm, vec3(-0.27, -0.33, 0.9)), 0.0), 40.0);
  float diag = (vPx.x * 0.78 + vPx.y * 0.62) / (uSz.x * 0.78 + uSz.y * 0.62);
  ice += vec3(0.85, 0.95, 1.0) * (spec * (0.25 + 0.7 * wet) + (0.05 + 0.1 * wet) * smoothstep(0.1, 0.0, abs(diag - 0.32)));
  ice = mix(ice, ice * 0.82 + vec3(0.02, 0.05, 0.08), wet * 0.4);   // umezeala întunecă puțin
  // chiciura: apare unde câmpul e plin; cristalele (harta B) îngheață primele
  float f = fr.r, map = det.b;
  float thr = 0.86 - 0.8 * map * (0.55 + 0.5 * ns.g);
  float cover = smoothstep(thr - 0.1, thr + 0.1, f);
  if (cover > 0.002) {
    vec2 g2 = vec2(texture2D(uDet, uv + e.xy).b - texture2D(uDet, uv - e.xy).b, texture2D(uDet, uv + e.yx).b - texture2D(uDet, uv - e.yx).b);
    float lit = 0.88 + 1.5 * dot(g2, vec2(-0.7, -0.7));
    vec3 fc = mix(vec3(0.8, 0.9, 0.97), vec3(0.97, 0.99, 1.0), clamp(map * 1.3, 0.0, 1.0)) * (0.82 + 0.2 * cloud) * clamp(lit, 0.62, 1.25);
    fc = mix(fc, ice * 1.15 + 0.12, 0.2 * (1.0 - map));
    float rr = texture2D(uRnd, floor(vPx * 0.8) / 256.0).r;
    fc += vec3(0.9, 0.97, 1.0) * step(0.993, rr) * (0.4 + 0.6 * map) * 1.2;
    ice = mix(ice, fc, cover * (0.8 + 0.18 * map));
  }
  gl_FragColor = vec4(ice, 1.0);
}`;
const CVS = `attribute vec2 aPos; attribute vec4 aA; uniform vec2 uScreen, uOrg; varying vec4 vA;
void main(){ vA = aA; gl_Position = vec4((aPos + uOrg) / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const CFS = `precision mediump float;
uniform float uNow; varying vec4 vA;
void main(){
  float reveal = smoothstep(0.0, 7.0, (uNow - vA.z) * 800.0 - vA.y);
  if (reveal <= 0.0) discard;
  float px = vA.x * 5.0, w = vA.w, a = abs(px);
  float spark = 0.88 + 0.22 * sin(vA.y * 0.17 + vA.z * 23.0);
  float core = (1.0 - smoothstep(0.2 * w, 0.95 * w, a)) * spark;
  float halo = 1.0 - smoothstep(0.0, 5.0, a);
  float dark = (1.0 - smoothstep(0.2 * w, 1.3 * w, abs(px - 1.3 * w))) * smoothstep(0.0, 0.5, w);
  float aL = clamp(core * 0.92 + halo * halo * 0.32 * smoothstep(0.0, 0.6, w), 0.0, 1.0), aD = dark * 0.32;
  vec3 col = mix(vec3(0.62, 0.84, 1.0), vec3(1.0), core);
  gl_FragColor = vec4(col * aL, aL + aD * (1.0 - aL)) * reveal;
}`;

function sizeField(T, w, h) {
  const d = T.data, gl = G0.gl, gw = Math.ceil(w / CELL) + 3, gh = Math.ceil(h / CELL) + 3;
  if (d.fw === gw && d.fh === gh) return;
  if (d.ftex) gl.deleteTexture(d.ftex);
  d.fw = gw; d.fh = gh; const n = gw * gh;
  d.f = new Float32Array(n); d.tg = new Float32Array(n); d.wet = new Float32Array(n); d.fb = new Uint8Array(n * 4);
  const lake = T.pal.lake;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = (i - 1) * CELL + CELL / 2, y = (j - 1) * CELL + CELL / 2, ed = Math.min(x, y, w - x, h - y);
    let t = 1;
    if (lake) t = 0.58 + 0.28 * Math.sin(x * 0.045 + 1.3) * Math.sin(y * 0.05 + 0.4) + 0.4 * Math.max(0, 1 - ed / 24);
    d.tg[j * gw + i] = Math.min(1, t); d.f[j * gw + i] = d.tg[j * gw + i];
  }
  d.ftex = mkTex(gl, gw, gh, d.fb, true, false); d.fdirty = true; d.open = 0;
}
function upField(T) {
  const d = T.data, gl = G0.gl, b = d.fb, n = d.fw * d.fh;
  for (let i = 0; i < n; i++) { b[i * 4] = Math.max(0, Math.min(255, d.f[i] * 255)); b[i * 4 + 1] = Math.max(0, Math.min(255, d.wet[i] * 255)); b[i * 4 + 3] = 255; }
  gl.bindTexture(gl.TEXTURE_2D, d.ftex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.fw, d.fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); d.fdirty = false;
}
function wipe(T, x, y, R) {
  const d = T.data; if (!d.f) return;
  const cx = x / CELL + 1 - 0.5, cy = y / CELL + 1 - 0.5, rc = R / CELL + 1;
  for (let j = Math.max(0, Math.floor(cy - rc)); j <= Math.min(d.fh - 1, Math.ceil(cy + rc)); j++)
    for (let i = Math.max(0, Math.floor(cx - rc)); i <= Math.min(d.fw - 1, Math.ceil(cx + rc)); i++) {
      const dx = (i - cx) * CELL, dy = (j - cy) * CELL, q = Math.hypot(dx, dy) / R; if (q > 1.25) continue;
      const k = j * d.fw + i, nf = Math.max(0, Math.min(1, (q - 0.55) / 0.7)) * d.tg[k];
      if (nf < d.f[k]) d.f[k] = nf;
      d.wet[k] = Math.max(d.wet[k], Math.max(0, 1.25 - q) * 0.9);
    }
  d.fdirty = true; d.act = true;
}
function crack(T, x, y) {
  const d = T.data; if (!d.imp) return;
  d.imp.push({ x, y, mini: false, t0: d.time, seg: genImpact(x, y, d.sc, false) });
  if (d.imp.length > 6) d.imp.shift();
  const v = crackVerts(d.imp); d.nv = v.length / 6; G0.gl.bindBuffer(G0.gl.ARRAY_BUFFER, bufC); G0.gl.bufferData(G0.gl.ARRAY_BUFFER, v, G0.gl.STATIC_DRAW);
  d.last = d.time;
  wipe(T, x, y, 9);
  G0.snd.sample('gheata', { g: 0.9, rate: 0.95 + Math.random() * 0.2, vary: 0.06 });
  try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* ok */ }
}

MZTex.register('gheata', {
  name: 'gheață',
  sounds: ['gheata'],
  palettes: {
    lac:     { name: 'lac înghețat', tint: [0.12, 0.32, 0.40], lake: 1, mode: 0 },
    chiciura: { name: 'chiciură',     tint: [0.45, 0.66, 0.80], lake: 0, mode: 1 },
  },
  init(G) {
    G0 = G; PI = G.prog(QVS, IFS, ['aP']); PC = G.prog(CVS, CFS, ['aPos', 'aA']); bufC = G.gl.createBuffer();
    const gl = G.gl; DET = mkTex(gl, 256, 256, makeDetail(), true, true); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    NS = mkTex(gl, 128, 128, bakeNoise(128, [4, 8, 16, 32], 4242), true, true);
  },
  draw(T, rc) {
    const G = G0, gl = G.gl, d = T.data, u = PI.u;
    if (!d.imp) { d.imp = []; d.time = 0; d.last = -9; d.nv = 0; d.dacc = 0; d.snd = 0; }
    d.w = rc[2]; d.h = rc[3]; d.sc = Math.max(0.8, Math.min(2, Math.min(rc[2], rc[3]) / 184));
    sizeField(T, rc[2], rc[3]); if (d.fdirty) upField(T);
    gl.useProgram(PI.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, DET); gl.uniform1i(u.uDet, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, NS); gl.uniform1i(u.uNs, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, d.ftex); gl.uniform1i(u.uFr, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, G.noiseTex); gl.uniform1i(u.uRnd, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H); gl.uniform2f(u.uSz, rc[2], rc[3]); gl.uniform2f(u.uFg, d.fw, d.fh);
    gl.uniform1f(u.uMode, T.pal.mode); const t = T.pal.tint; gl.uniform3f(u.uTint, t[0], t[1], t[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (d.nv > 0) {
      gl.useProgram(PC.p); G.attrs(2); gl.bindBuffer(gl.ARRAY_BUFFER, bufC);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
      gl.uniform2f(PC.u.uScreen, G.W, G.H); gl.uniform2f(PC.u.uOrg, rc[0], rc[1]); gl.uniform1f(PC.u.uNow, d.time);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, d.nv); gl.disable(gl.BLEND);
    }
  },
  step(T, dt) {
    const d = T.data; if (!d.f) return false;
    d.time += dt;
    const gw = d.fw, gh = d.fh, f = d.f, tg = d.tg, wet = d.wet; let act = false;
    // umezeala dispare; chiciura reîngheață dinspre margini (crește doar lângă celule deja înghețate)
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      if (wet[k] > 0) { wet[k] = Math.max(0, wet[k] - dt * 0.2); act = true; }
      if (f[k] < tg[k] - 0.003) {
        const nb = Math.max(i > 0 ? f[k - 1] : 1, i < gw - 1 ? f[k + 1] : 1, j > 0 ? f[k - gw] : 1, j < gh - 1 ? f[k + gw] : 1, tg[k] * 0.0);
        const edge = (i === 0 || j === 0 || i === gw - 1 || j === gh - 1) ? 1 : 0;
        f[k] = Math.min(tg[k], f[k] + dt * (0.04 + 0.3 * Math.max(0, nb - f[k]) * (0.6 + 0.4 * nb)) * (1 + edge));
        act = true;
      } else if (f[k] < tg[k]) f[k] = tg[k];
    }
    if (act || d.fdirty) { upField(T); d.fdirty = false; }
    return act || d.time - d.last < 0.5;
  },
  tap(T, x, y) { crack(T, x, y); },
  down(T, x, y) { const d = T.data; d.dacc = 0; wipe(T, x, y, 17); },
  move(T, x, y, vx, vy) {
    const d = T.data; if (!d.f) return;
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) / 6));
    for (let i = 1; i <= n; i++) wipe(T, x - vx + vx * i / n, y - vy + vy * i / n, 17);
    d.dacc += Math.hypot(vx, vy);
    const now = performance.now();
    if (d.dacc > 40 && now - d.snd > 170) { d.dacc = 0; d.snd = now; G0.snd.sample('gheata', { g: 0.32, rate: 1.35 + Math.random() * 0.4, vary: 0.1 }); }
  },
  up() {},
  release(T) { const d = T.data; if (d.ftex && G0 && G0.gl) G0.gl.deleteTexture(d.ftex); d.ftex = null; d.f = null; d.imp = null; },
});
})();
