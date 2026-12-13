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
