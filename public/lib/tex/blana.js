/* textură: blană (shell texturing); câmpul de „pieptănat” e al motorului (G.field) */
(function () {
'use strict';
let P = null, G0 = null;
const VS = `
attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vUv; varying vec2 vS;
void main(){ vUv = aP; vec2 px = uRect.xy + aP * uRect.zw; vS = px / uScreen; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
precision mediump float;
uniform sampler2D uNoise, uField, uImg; uniform float uMode, uCt; uniform vec2 uTileUv; uniform float uH, uLen; uniform vec2 uCells; uniform vec3 uA, uB, uTip; uniform vec2 uRest; uniform float uSeed;
varying vec2 vUv; varying vec2 vS;
void main(){
  vec2 d = (texture2D(uField, vS).xy - 0.5) * 2.0;
  vec4 big = texture2D(uNoise, floor(vUv * uCells / 19.0 + uSeed) / 256.0);
  vec2 flow = uRest + (big.rg - 0.5) * 0.35 + d * 1.7;
  vec2 bend = flow * uH * uH * uLen;
  vec2 p = vUv * uCells - bend;
  vec2 cell = floor(p); vec2 f = fract(p);
  vec4 n = texture2D(uNoise, (cell + uSeed + 0.5) / 256.0);
  float len = mix(0.45, 1.0, n.b);
  if (uH > len) discard;
  float t = uH / len;
  vec2 c = 0.25 + 0.5 * n.rg;
  float r = 0.5 * (1.0 - t * 0.85);
  if (uH > 0.0 && distance(f, c) > r) discard;
  vec4 patch = texture2D(uNoise, floor(vUv * uCells / 41.0 + uSeed + 7.0) / 256.0);
  vec3 col = mix(uA, uB, n.a * 0.7 + patch.b * 0.3);
  col = mix(col, uTip, smoothstep(0.45, 1.0, t) * 0.8);
  if (uMode > 0.5) {
    // culoarea firului = imaginea eșantionată la baza lui (desenul real: dungi crem / portocaliu)
    vec3 im = texture2D(uImg, (cell + 0.5) / uCells * uTileUv, 0.8).rgb;
    if (uMode < 1.5) {
      vec3 c = im * (0.95 + 0.4 * n.a) * 1.12;
      col = mix(c, c * 1.16 + vec3(0.07, 0.05, 0.03), smoothstep(0.5, 1.0, t) * 0.8);
    } else {
      float tn = clamp(0.5 + (dot(im, vec3(0.3, 0.59, 0.11)) - 0.66) * uCt + (n.a - 0.5) * 0.35, 0.0, 1.0);
      col = mix(mix(uA, uB, tn), uTip, smoothstep(0.45, 1.0, t) * 0.8);
    }
  }
  float ao = mix(uMode > 0.5 ? 0.64 : 0.12, 1.0, pow(uH, 0.65));
  vec2 fd = normalize(flow + 1e-4);
  float spec = pow(max(0.0, dot(fd, normalize(vec2(-0.4, -1.0)))), 3.0) * 0.18 * smoothstep(0.35, 1.0, t);
  float edge = 1.0 - (uMode > 0.5 ? 0.14 : 0.25) * smoothstep(r * 0.5, r, distance(f, c));
  gl_FragColor = vec4(col * ao * edge + spec * (uTip + 0.3), 1.0);
}`;
MZTex.register('blana', {
  name: 'blană',
  sounds: ['blana'],
  palettes: {
    urs:    { name: 'urs',    a: [.22, .14, .08], b: [.40, .27, .16], tip: [.62, .48, .33], rest: [0.0, 0.8], cells: 64, len: 1.0, mode: 2, ct: 2.2 },
    polara: { name: 'polară', a: [.84, .85, .88], b: [1.0, .99, .96], tip: [1, 1, 1],       rest: [0.05, 0.8],  cells: 70, len: 1.15, mode: 2, ct: 1.6 },
    vulpe:  { name: 'vulpe',  a: [.55, .22, .06], b: [.80, .38, .10], tip: [.98, .86, .70], rest: [0.0, 0.85],  cells: 80, len: 1.0, mode: 1 },
    noapte: { name: 'pluș de noapte', a: [.07, .07, .11], b: [.20, .20, .28], tip: [.48, .48, .62], rest: [0.1, 0.5], cells: 84, len: 0.7, mode: 2, ct: 1.8 },
  },
  init(G) { G0 = G; G.field.active = true; G.field.resize(G.W, G.H); P = G.prog(VS, FS, ['aP']); },
  draw(T, rc) {
    const G = G0, gl = G.gl, p = T.pal, u = P.u;
    gl.useProgram(P.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.noiseTex); gl.uniform1i(u.uNoise, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.field.tex); gl.uniform1i(u.uField, 1);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H);
    const cpx = Math.max(2.6, Math.min(4.2, rc[2] / p.cells * (G.W < 600 ? 0.9 : 1)));
    gl.uniform2f(u.uCells, rc[2] / cpx, rc[3] / cpx);
    const img = p.mode ? G.img('blana-vulpe') : null;
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, img || G.noiseTex); gl.uniform1i(u.uImg, 2);
    gl.uniform1f(u.uMode, img ? p.mode : 0); gl.uniform1f(u.uCt, p.ct || 2); gl.uniform2f(u.uTileUv, rc[2] * 2.9 / 1024, rc[3] * 2.9 / 1024);
    gl.uniform3fv(u.uA, p.a); gl.uniform3fv(u.uB, p.b); gl.uniform3fv(u.uTip, p.tip); gl.uniform2fv(u.uRest, p.rest);
    gl.uniform1f(u.uLen, p.len * 5.5); gl.uniform1f(u.uSeed, T.palId.length * 37);
    const L = G.lite ? Math.max(6, Math.ceil(G.q.layers * 0.55)) : G.q.layers;
    for (let k = 0; k <= L; k++) { gl.uniform1f(u.uH, k / L); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.activeTexture(gl.TEXTURE0);
  },
  // atingere scurtă: blana se culcă sub deget
  tap(T, x, y) {
    const G = G0, ax = T.x + x, ay = T.y + y, a = Math.random() * 6.28, dx = Math.cos(a), dy = Math.sin(a) * 0.6 + 0.4;
    for (let i = 0; i < 5; i++) G.field.brush(ax + dx * i * 9, ay + dy * i * 9, dx * 14, dy * 14);
    if (!G.snd.sample('blana', { g: 0.55 })) G.snd.synth.brush(40, 'blana');
  },
  down() {},
  move(T, x, y, vx, vy) {
    const G = G0, d = T.data, now = performance.now(), sp = Math.hypot(vx, vy);
    if (!G.snd.rub('blana', sp) && now - (d.snd || 0) > 70) { G.snd.synth.brush(sp, 'blana'); d.snd = now; }
  },
  up() { G0.snd.stopRub(); },
  step() { return false; },
});
})();
