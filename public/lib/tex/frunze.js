/* textură: frunze reale (atlas 4×4 decupat, canal alfa), straturi cu umbre moi între ele, ușoară curbură/lumină.
   Frunzele de deasupra se dau la o parte sub deget (până la 8 puncte de atingere ale motorului) și revin singure. O singură comandă de desenare pe placă. */
(function () {
'use strict';
let LEAF = null, BG = null, G0 = null;
const LVS = `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
uniform vec4 uRect; uniform vec2 uScreen; uniform vec4 uPts[8];
varying vec2 vUv; varying vec2 vQ; varying vec4 vS; varying vec2 vRot; varying vec3 vT;
void main(){
  vec2 c = uRect.xy + aA.xy * uRect.zw;
  vec2 off = vec2(0.0); float ang = aB.x; float lift = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 dv = c - uPts[i].xy; float dist = length(dv);
    float w = uPts[i].z * (1.0 - smoothstep(0.0, uPts[i].w, dist));
    off += dv / max(dist, 1.0) * w * uPts[i].w * (0.30 + 0.62 * aB.w);
    ang += w * (aC.z - 0.5) * 1.5 * (0.4 + aB.w); lift += w * (0.3 + aB.w);
  }
  lift = min(lift, 1.0);
  float cs = cos(ang), sn = sin(ang);
  float h = aB.y * (1.0 + lift * 0.10);
  vec2 q = aA.zw * h; float shadow = aC.w;
  vec2 sh = vec2(0.0);
  if (shadow > 0.5) { q *= 1.14; sh = vec2(2.6, 4.2) * (0.35 + aB.w * 1.1) * (1.0 + lift * 2.4); }
  vec2 px = c + off + vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs) + sh;
  float cell = aB.z; float col = mod(cell, 4.0), row = floor(cell / 4.0);
  vec2 lq = aA.zw * (shadow > 0.5 ? 1.14 : 1.0);
  vUv = (vec2(col, row) + 0.5 + lq * 0.5) * 0.25;
  vQ = lq; vS = vec4(aB.w, lift, aC.z, shadow); vRot = vec2(cs, sn); vT = vec3(aC.xy, aB.z);
  gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0;
}`;
const LFS = `
precision mediump float;
uniform sampler2D uAtlas; uniform vec3 uTint;
varying vec2 vUv; varying vec2 vQ; varying vec4 vS; varying vec2 vRot; varying vec3 vT;
void main(){
  if (vS.w > 0.5) {
    if (abs(vQ.x) > 1.0 || abs(vQ.y) > 1.0) discard;
    float a = texture2D(uAtlas, vUv, 2.2).a * (0.40 + 0.2 * vS.x);
    gl_FragColor = vec4(0.0, 0.0, 0.0, a); return;
  }
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a < 0.01) discard;
  // curbură: normala locală (înclinare + pliu pe nervura mediană + bombare), rotită cu frunza, față de lumina din stânga-sus
  vec2 fold = vec2(clamp(vQ.x * 5.0, -1.0, 1.0) * 0.30, 0.0);
  vec3 n = normalize(vec3(vT.xy + fold + vQ * 0.28, 1.0));
  vec2 ns = vec2(n.x * vRot.x - n.y * vRot.y, n.x * vRot.y + n.y * vRot.x);
  vec3 L = normalize(vec3(-0.5, -0.62, 0.6));
  float dif = clamp((dot(vec3(ns, n.z), L)) / L.z, 0.0, 1.6);
  float amb = mix(0.16, 1.0, smoothstep(0.0, 0.8, vS.x));
  float shade = (0.42 + 0.62 * dif) * amb * (0.9 + 0.2 * vS.z);
  shade *= 1.0 + vS.y * 0.12;
  float sp = pow(max(dot(normalize(vec3(ns, n.z)), normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 28.0) * 0.12 * amb;
  vec3 c = t.rgb * uTint * shade + sp;
  gl_FragColor = vec4(c * t.a, t.a);
}`;
const BVS = `attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vUv;
void main(){ vUv = aP; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const BFS = `precision mediump float; uniform vec3 uC; varying vec2 vUv;
void main(){ float v = 1.0 - 0.55 * length(vUv - 0.5); gl_FragColor = vec4(uC * v, 1.0); }`;

function build(gl, p, w, h, info) {
  const m = Math.min(w, h), aspect = w / h;
  const cells = (info && info[p.atlas] && info[p.atlas].cells) || null;
  const count = Math.min(300, Math.round(46 * aspect * p.n * Math.max(1, 90 / Math.max(m, 60) * 0.6 + 0.6)));
  let s = (w * 131 + h * 17 + 7) | 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const leaves = [];
  for (let i = 0; i < count; i++) {
    const d = i / (count - 1 || 1), dd = d * d * 0.5 + d * 0.5, cell = (rnd() * 16) | 0, ci = cells ? cells[cell] : null;
    const L = m * (0.54 - 0.22 * dd + (rnd() - 0.5) * 0.18) * p.size;      // lungimea frunzei (px)
    const mx = ci ? Math.max(ci.w, ci.h) : 0.9;
    leaves.push({ x: rnd() * 1.14 - 0.07, y: rnd() * 1.14 - 0.07, a: rnd() * 6.2832, half: L / mx / 2, cell, d: dd, seed: rnd(),
      tx: (rnd() - 0.5) * 0.5, ty: (rnd() - 0.5) * 0.5 });
  }
  const C = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
  const verts = new Float32Array(count * 2 * 6 * 12);
  let o = 0;
  for (const l of leaves) for (let sh = 1; sh >= 0; sh--) for (const c of C) {
    verts[o++] = l.x; verts[o++] = l.y; verts[o++] = c[0]; verts[o++] = c[1];
    verts[o++] = l.a; verts[o++] = l.half; verts[o++] = l.cell; verts[o++] = l.d;
    verts[o++] = l.tx; verts[o++] = l.ty; verts[o++] = l.seed; verts[o++] = sh;
  }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  return { buf, n: count * 12, key: Math.round(w) + 'x' + Math.round(h) + (cells ? 'i' : '') };
}
MZTex.register('frunze', {
  name: 'frunze',
  sounds: ['frunze'],
  palettes: {
    vara:   { name: 'vară',   atlas: 'frunze-vara',   bg: [.035, .085, .03], tint: [1, 1, 1],          n: 1,    size: 1 },
    toamna: { name: 'toamnă', atlas: 'frunze-toamna', bg: [.09, .04, .015],  tint: [1, 1, 1],          n: 1.05, size: 1 },
    padure: { name: 'pădure', atlas: 'frunze-vara',   bg: [.012, .04, .02],  tint: [.46, .64, .46],     n: 1.4, size: 0.85 },
  },
  init(G) { G0 = G; LEAF = G.prog(LVS, LFS, ['aA', 'aB', 'aC']); BG = G.prog(BVS, BFS, ['aP']); },
  draw(T, rc) {
    const G = G0, gl = G.gl, p = T.pal, d = T.data;
    gl.useProgram(BG.p); G.useQuad();
    gl.uniform4f(BG.u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(BG.u.uScreen, G.W, G.H); gl.uniform3fv(BG.u.uC, p.bg);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const tex = G.img(p.atlas); if (!tex) return;
    const key = Math.round(rc[2]) + 'x' + Math.round(rc[3]) + (G.imgInfo && G.imgInfo[p.atlas] ? 'i' : '');
    if (!d.leaves || d.leaves.key !== key) { if (d.leaves) gl.deleteBuffer(d.leaves.buf); d.leaves = build(gl, p, rc[2], rc[3], G.imgInfo); }
    gl.useProgram(LEAF.p); gl.bindBuffer(gl.ARRAY_BUFFER, d.leaves.buf); G.attrs(3);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(LEAF.u.uAtlas, 0);
    gl.uniform4f(LEAF.u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(LEAF.u.uScreen, G.W, G.H); gl.uniform4fv(LEAF.u.uPts, G.pts.arr);
    gl.uniform3fv(LEAF.u.uTint, p.tint);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, d.leaves.n);
    gl.disable(gl.BLEND);
  },
  tap(T, x, y) {
    const G = G0, ax = T.x + x, ay = T.y + y;
    G.pts.push(ax, ay, 1.4);
    if (!G.snd.sample('frunze', { g: 0.7 })) G.snd.synth.brush(60, 'frunze');
  },
  down() {},
  move(T, x, y, vx, vy) {
    const G = G0, d = T.data, now = performance.now(), sp = Math.hypot(vx, vy), p = G.pts.last();
    if (Math.hypot(T.x + x - p[0], T.y + y - p[1]) > 22 || now - (d.pt || 0) > 60) { G.pts.push(T.x + x, T.y + y, 1); d.pt = now; }
    if (!G.snd.rub('frunze', sp) && now - (d.snd || 0) > 70) { G.snd.synth.brush(sp, 'frunze'); d.snd = now; }
  },
  up() { G0.snd.stopRub(); },
  step() { return false; },
  release(T) { if (T.data.leaves && G0 && G0.gl) G0.gl.deleteBuffer(T.data.leaves.buf); },
});
})();
