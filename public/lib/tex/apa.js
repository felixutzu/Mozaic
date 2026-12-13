/* textură: apă peste fundul râului (imaginea fund-rau).
   Câmp de înălțime CPU mic (≤ 64×64, ecuația undelor), urcat ca textură RGBA doar cât se mișcă:
   R,G = pantele valului, A = intensitatea causticelor (convergența razelor). Fragment shader: refracția fundului după pantă,
   caustice, reflexie de cer cu Fresnel + strălucire de soare, tentă albastru-verde de adâncime. În repaus nu se desenează nimic. */
(function () {
'use strict';
let P = null, G0 = null;
const CS = 4.6, SPEED = 230, KS = 250, KC = 85;     // px/celulă, viteza undei (px/s), scări de codare
const VS = `
attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; uniform float uInv; varying vec2 vUv; varying vec2 vG;
void main(){ vG = aP; vUv = aP * uRect.zw * uInv / 1024.0; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
precision mediump float;
uniform sampler2D uBed, uBedN, uW; uniform float uOn; uniform vec3 uDeep;
varying vec2 vUv; varying vec2 vG;
void main(){
  vec4 w = texture2D(uW, vG);
  vec2 sl = (w.rg * 255.0 - 128.0) / ${KS}.0;
  float ci = (w.a * 255.0 - 128.0) / ${KC}.0;
  float disp = 26.0 * 2.1 / 1024.0;
  vec2 uv = vUv + sl * disp;
  vec3 bed = texture2D(uBed, uv).rgb;
  vec3 bn = texture2D(uBedN, uv).xyz * 2.0 - 1.0; bn.y = -bn.y;
  vec3 L = normalize(vec3(-0.5, -0.6, 0.62));
  float lit = clamp(dot(normalize(bn), L) / L.z, 0.0, 1.7);
  bed *= 0.62 + 0.38 * lit;
  // absorbția apei: tentă albastru-verde, mai adâncă în zone diferite
  float dep = 0.30 + 0.12 * sin(vG.x * 3.3 + 1.1) * sin(vG.y * 2.7 + 0.4);
  float lum = dot(bed, vec3(0.3, 0.59, 0.11));
  bed = mix(bed * vec3(0.78, 0.93, 0.98), uDeep * (0.5 + lum * 1.1), dep);
  // caustice (doar când sunt valuri: ci = 0 în repaus)
  float cc = clamp(ci, -1.0, 1.6);
  bed *= 1.0 + 0.30 * cc * uOn;
  bed += vec3(0.92, 1.0, 0.95) * pow(max(cc, 0.0), 1.7) * 0.24 * uOn * (0.4 + 0.9 * lum);
  // reflexie de cer la unghi (Fresnel) + strălucire de soare pe creste
  vec3 n = normalize(vec3(-sl * 4.2, 1.0));
  float fres = 0.035 + 0.75 * pow(1.0 - n.z, 2.2);
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  vec3 sky = mix(vec3(0.82, 0.90, 0.96), vec3(0.34, 0.58, 0.86), clamp(0.55 - r.y * 1.4 - r.x * 0.5, 0.0, 1.0));
  float sheen = 0.035 + 0.05 * (1.0 - 0.5 * vG.x - 0.5 * vG.y);
  float glint = pow(max(dot(r, normalize(vec3(-0.42, -0.5, 0.75))), 0.0), 70.0);
  vec3 col = bed * (1.0 - fres * 0.6) + sky * (fres + sheen) + vec3(1.0, 0.98, 0.92) * glint * 1.3;
  gl_FragColor = vec4(col, 1.0);
}`;
function setup(gl, T, rc) {
  const d = T.data;
  const gw = Math.max(16, Math.min(64, Math.round(rc[2] / CS) + 1)), gh = Math.max(16, Math.min(64, Math.round(rc[3] / CS) + 1)), n = gw * gh;
  if (d.g) gl.deleteTexture(d.g.tex);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const g = d.g = { gw, gh, h: new Float32Array(n), v: new Float32Array(n), a: new Float32Array(n), bytes: new Uint8Array(n * 4), tex, w: rc[2], hh: rc[3],
    csx: rc[2] / (gw - 1), csy: rc[3] / (gh - 1), dirty: true, on: 0, e: 0 };
  for (let i = 0; i < n; i++) { g.bytes[i * 4] = 128; g.bytes[i * 4 + 1] = 128; g.bytes[i * 4 + 2] = 128; g.bytes[i * 4 + 3] = 128; }
  return g;
}
function encode(g) {
  const { gw, gh, h, bytes } = g, ix = 0.5 / g.csx, iy = 0.5 / g.csy, kx = 1 / (g.csx * g.csx), ky = 1 / (g.csy * g.csy);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, l = x > 0 ? i - 1 : i, r = x < gw - 1 ? i + 1 : i, u = y > 0 ? i - gw : i, dn = y < gh - 1 ? i + gw : i;
    const sx = (h[r] - h[l]) * ix, sy = (h[dn] - h[u]) * iy;
    const lap = (h[l] + h[r] - 2 * h[i]) * kx + (h[u] + h[dn] - 2 * h[i]) * ky;
    const I = -22 * lap, o = i * 4;     // adâncimea apei ≈ 34 px: convergența razelor
    const a = 128 + sx * KS, b = 128 + sy * KS, c = 128 + Math.max(-1.5, Math.min(1.5, I)) * KC;
    bytes[o] = a < 0 ? 0 : a > 255 ? 255 : a; bytes[o + 1] = b < 0 ? 0 : b > 255 ? 255 : b; bytes[o + 2] = 128; bytes[o + 3] = c < 0 ? 0 : c > 255 ? 255 : c;
  }
  g.dirty = true;
}
function ripple(T, x, y, s) {
  const g = T.data.g; if (!g) return;
  const cx = x / g.csx, cy = y / g.csy, R = 5;
  for (let gy = Math.max(1, Math.floor(cy - R)); gy <= Math.min(g.gh - 2, Math.ceil(cy + R)); gy++)
    for (let gx = Math.max(1, Math.floor(cx - R)); gx <= Math.min(g.gw - 2, Math.ceil(cx + R)); gx++) {
      const dx = gx - cx, dy = gy - cy; g.h[gy * g.gw + gx] -= s * Math.exp(-(dx * dx + dy * dy) / 5.5);
    }
  g.on = 1; g.quiet = 0;
}
function drop(T, s) {
  const d = T.data, S = G0.snd, now = performance.now();
  if (now - (d.snd || 0) < 140 && s < 1) return;
  d.snd = now;
  if (!S.sample('apa', { g: 0.8 * s, vary: 0.15 })) S.synth.drop(s);
}
MZTex.register('apa', {
  name: 'apă',
  sounds: ['apa'],
  palettes: {
    apa: { name: 'apă', deep: [.04, .26, .30] },
  },
  init(G) { G0 = G; P = G.prog(VS, FS, ['aP']); },
  draw(T, rc) {
    const G = G0, gl = G.gl, d = T.data, u = P.u;
    if (!d.g || Math.abs(d.g.w - rc[2]) > 2 || Math.abs(d.g.hh - rc[3]) > 2) setup(gl, T, rc);
    const g = d.g, bed = G.img('fund-rau'), bn = G.img('fund-rau', 'n');
    if (!bed || !bn) { gl.clearColor(0.1, 0.26, 0.28, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    gl.useProgram(P.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, g.tex);
    if (g.dirty) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.gw, g.gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, g.bytes); g.dirty = false; }
    gl.uniform1i(u.uW, 2);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bn); gl.uniform1i(u.uBedN, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bed); gl.uniform1i(u.uBed, 0);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H);
    gl.uniform1f(u.uInv, 2.1); gl.uniform1f(u.uOn, 1); gl.uniform3fv(u.uDeep, T.pal.deep);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  },
  step(T, dt) {
    const g = T.data.g; if (!g || !g.on) return false;
    const { gw, gh, h, v } = g, c = SPEED / CS, D = 2.0;
    const steps = Math.min(4, Math.max(1, Math.ceil(dt * c / 0.55))), sdt = dt / steps, C2 = c * c;
    for (let s = 0; s < steps; s++) {
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
        const i = y * gw + x, ed = Math.min(x, y, gw - 1 - x, gh - 1 - y), sp = ed < 4 ? (4 - ed) * 7 : 0;
        const lp = (4 * (h[i - 1] + h[i + 1] + h[i - gw] + h[i + gw]) + h[i - gw - 1] + h[i - gw + 1] + h[i + gw - 1] + h[i + gw + 1] - 20 * h[i]) / 6;
        v[i] += (C2 * lp - (D + sp) * v[i]) * sdt;
      }
      for (let i = 0; i < h.length; i++) h[i] += v[i] * sdt;
      for (let x = 0; x < gw; x++) { h[x] = h[gw + x]; h[(gh - 1) * gw + x] = h[(gh - 2) * gw + x]; }
      for (let y = 0; y < gh; y++) { h[y * gw] = h[y * gw + 1]; h[y * gw + gw - 1] = h[y * gw + gw - 2]; }
    }
    let m = 0; for (let i = 0; i < h.length; i++) m += h[i]; m /= h.length;
    let e = 0; for (let i = 0; i < h.length; i++) e += Math.abs(v[i]) * 0.02 + Math.abs(h[i] - m);
    e /= h.length;
    if (e < 0.0035) {   // liniște: zerăm și coborâm cadrul final (apă plată)
      h.fill(0); v.fill(0); g.on = 0; encode(g); return true;
    }
    encode(g); return true;
  },
  tap(T, x, y) { ripple(T, x, y, 1.4); drop(T, 1); },
  down(T, x, y) { ripple(T, x, y, 1.4); drop(T, 1); },
  move(T, x, y) { ripple(T, x, y, 4.0); drop(T, 0.5); },
  up() {},
  release(T) { const g = T.data.g; if (g && G0 && G0.gl) G0.gl.deleteTexture(g.tex); T.data.g = null; },
});
})();
