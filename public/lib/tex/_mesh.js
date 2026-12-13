/* ajutor comun pentru texturile cu grilă (squishy, apă): fizică de arcuri / ecuația undelor + desen */
(function () {
'use strict';
let M = null, G0 = null;
const VS = `
attribute vec2 aG; attribute vec3 aH; uniform vec4 uRect; uniform vec2 uScreen; uniform float uPull;
varying vec2 vG; varying vec3 vH;
void main(){ vG = aG; vH = aH; vec2 px = uRect.xy + aG * uRect.zw; px += vec2(aH.y, aH.z) * uPull;
  gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
precision mediump float;
uniform vec3 uC1, uC2; uniform float uMode, uNs;
varying vec2 vG; varying vec3 vH;
void main(){
  vec3 N = normalize(vec3(-vH.y * uNs, -vH.z * uNs, 1.0));
  vec3 L = normalize(vec3(-0.45, -0.7, 0.65));
  float dif = max(dot(N, L), 0.0);
  vec3 R = reflect(-L, N);
  float spec = pow(max(R.z, 0.0), uMode > 0.5 ? 90.0 : 40.0);
  if (uMode < 0.5) {
    vec3 base = mix(uC1, uC2, vG.y * 0.7 + 0.15);
    float sss = clamp(-vH.x * 0.9, 0.0, 1.0);
    vec3 col = base * (0.42 + 0.68 * dif) + base * base * sss * 0.6 + spec * 0.55 + pow(1.0 - N.z, 2.0) * 0.25 * base;
    gl_FragColor = vec4(col, 1.0);
  } else {
    vec3 deep = uC1, sky = uC2;
    float fres = pow(1.0 - N.z, 2.5);
    vec3 refl = mix(sky * 0.6, sky, clamp(0.5 - N.y * 2.0, 0.0, 1.0));
    vec2 cq = vG * 9.0 + N.xy * 2.5; float caust = 0.5 + 0.25 * sin(cq.x * 3.1 + sin(cq.y * 2.3) * 1.7) + 0.25 * sin(cq.y * 2.7 + sin(cq.x * 1.9) * 2.1);
    vec3 col = deep * (0.8 + 0.35 * caust * caust) + refl * (0.1 + 1.4 * fres) + spec * 1.2;
    gl_FragColor = vec4(col, 1.0);
  }
}`;
function makeGrid(gl, water, w, h) {
  const gw = 34, gh = Math.max(12, Math.round(gw * h / w)), n = gw * gh;
  const g = { gw, gh, h: new Float32Array(n), v: new Float32Array(n), base: new Float32Array(n), buf: gl.createBuffer(), gbuf: gl.createBuffer(), ibuf: gl.createBuffer(), data: new Float32Array(n * 3), press: null, w, hh: h, calm: 0 };
  const gv = new Float32Array(n * 2);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const u = x / (gw - 1), v = y / (gh - 1), i = y * gw + x; gv[i * 2] = u; gv[i * 2 + 1] = v;
    if (!water) { const ex = Math.pow(Math.abs(u * 2 - 1), 6), ey = Math.pow(Math.abs(v * 2 - 1), 6); g.base[i] = 1.2 * (1 - ex) * (1 - ey); }   // pernuță
  }
  const idx = [];
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) { const i = y * gw + x; idx.push(i, i + 1, i + gw, i + gw, i + 1, i + gw + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.gbuf); gl.bufferData(gl.ARRAY_BUFFER, gv, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferData(gl.ARRAY_BUFFER, g.data.byteLength, gl.DYNAMIC_DRAW);
  g.ni = idx.length;
  return g;
}
const lib = {
  init(G) { G0 = G; M = G.prog(VS, FS, ["aG", "aH"]); },
  reset() { M = null; },
  draw(T, rc, water) {
    const G = G0, gl = G.gl, p = T.pal, d = T.data;
    if (!M) M = G.prog(VS, FS, ['aG', 'aH']);
    if (!d.grid || Math.abs(d.grid.w - rc[2]) > 2 || Math.abs(d.grid.hh - rc[3]) > 2) { if (d.grid) lib.release(T); d.grid = makeGrid(gl, water, rc[2], rc[3]); }
    const g = d.grid, gw = g.gw, gh = g.gh, h = g.h, base = g.base, data = g.data;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, l = x > 0 ? i - 1 : i, r = x < gw - 1 ? i + 1 : i, u = y > 0 ? i - gw : i, dn = y < gh - 1 ? i + gw : i;
      data[i * 3] = h[i]; data[i * 3 + 1] = ((h[r] + base[r]) - (h[l] + base[l])) * 0.5; data[i * 3 + 2] = ((h[dn] + base[dn]) - (h[u] + base[u])) * 0.5;
    }
    gl.useProgram(M.p); G.attrs(2);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.gbuf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibuf);
    gl.uniform4f(M.u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(M.u.uScreen, G.W, G.H);
    gl.uniform3fv(M.u.uC1, p.c1); gl.uniform3fv(M.u.uC2, p.c2); gl.uniform1f(M.u.uMode, water ? 1 : 0);
    gl.uniform1f(M.u.uNs, water ? 11.0 : 3.2); gl.uniform1f(M.u.uPull, water ? 0.0 : -2.0);
    gl.drawElements(gl.TRIANGLES, g.ni, gl.UNSIGNED_SHORT, 0);
  },
  step(T, dt, water) {
    const g = T.data.grid; if (!g) return false;
    const { gw, gh, h, v } = g;
    const K = water ? 0 : 70, C = water ? 900 : 380, D = water ? 1.1 : 7.5;
    const steps = Math.min(6, Math.max(1, Math.round(dt / (1 / 120)))), sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
        const i = y * gw + x;
        let a = -K * h[i] + C * (h[i - 1] + h[i + 1] + h[i - gw] + h[i + gw] - 4 * h[i]) - D * v[i];
        if (g.press && !water) { const dx = (x / (gw - 1)) * g.w - g.press.x, dy = (y / (gh - 1)) * g.hh - g.press.y, d2 = dx * dx + dy * dy, R = g.press.r;
          if (d2 < R * R) { const f = (1 - d2 / (R * R)) * (1 - d2 / (R * R)); a += (-1.6 * f - h[i]) * 160 * f; } }
        v[i] += a * sdt;
      }
      for (let i = 0; i < h.length; i++) h[i] += v[i] * sdt;
    }
    let e = 0; for (let i = 0; i < h.length; i++) e += Math.abs(v[i]) + (water ? 0 : Math.abs(h[i]) * 0.2);
    return !!g.press || e / h.length > 0.0015;
  },
  ripple(T, x, y, s) {
    const g = T.data.grid; if (!g) return;
    const gx = Math.round(x / g.w * (g.gw - 1)), gy = Math.round(y / g.hh * (g.gh - 1));
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = gx + dx, yy = gy + dy; if (xx < 1 || yy < 1 || xx >= g.gw - 1 || yy >= g.gh - 1) continue;
      g.v[yy * g.gw + xx] -= s * Math.exp(-(dx * dx + dy * dy) / 2.5);
    }
  },
  release(T) { const g = T.data.grid; if (g && G0 && G0.gl) { G0.gl.deleteBuffer(g.buf); G0.gl.deleteBuffer(g.gbuf); G0.gl.deleteBuffer(g.ibuf); } T.data.grid = null; },
};
window.MZTex = window.MZTex || {}; window.MZTex.mesh = lib;
})();
