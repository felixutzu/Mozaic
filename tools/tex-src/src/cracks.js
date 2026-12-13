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
