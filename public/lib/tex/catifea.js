/* textură: catifea (vișinie / albastră / smarald) — mângâierea schimbă direcția perișorilor: nuanța și luciul depind de direcție,
   urma rămâne (poți „desena”) și se estompează foarte încet */
(function () {
'use strict';
if (!window.MZTex || !MZTex.surf) { console.warn('catifea: lipsește MZTex.surf (nisip.js)'); return; }
const S = MZTex.surf, R0 = 21;
let G0 = null;
function brush(T, x, y, R, tx, ty, s, radial) {   // împinge perișorii spre (tx,ty) sau radial spre exterior
  const f = T.data.f; if (!f) return;
  const gw = f.gw, gh = f.gh, cw = f.cw, ch = f.ch, a = f.a, b = f.b, Rm = R * 1.25;
  for (let gy = Math.max(0, Math.floor((y - Rm) / ch)); gy <= Math.min(gh - 1, Math.ceil((y + Rm) / ch)); gy++)
    for (let gx = Math.max(0, Math.floor((x - Rm) / cw)); gx <= Math.min(gw - 1, Math.ceil((x + Rm) / cw)); gx++) {
      const dx = (gx + 0.5) * cw - x, dy = (gy + 0.5) * ch - y, r = Math.hypot(dx, dy), dn = r / Rm; if (dn >= 1) continue;
      const w = Math.pow(1 - dn, 1.3) * 0.8, i = gy * gw + gx;
      let px = tx, py = ty; if (radial) { if (r < 0.5) continue; px = dx / r * s; py = dy / r * s; } else { px = tx * s; py = ty * s; }
      a[i] += (px - a[i]) * w; b[i] += (py - b[i]) * w;
      const m = Math.hypot(a[i], b[i]); if (m > 1) { a[i] /= m; b[i] /= m; }
    }
  f.dirty = true; T.data.has = true;
}
function catchUp(T) {   // estompare foarte lentă (aplicată leneș la redesenare — zero cadre în repaus)
  const d = T.data, f = d.f, now = performance.now(); if (!f) return;
  const dt = (now - (d.tl || now)) / 1000;
  if (dt < 0.35) { if (!d.tl) d.tl = now; return; }
  d.tl = now; if (!d.has) return;
  const k = Math.exp(-dt / 75), a = f.a, b = f.b; let mx = 0;
  for (let i = 0; i < f.n; i++) { a[i] *= k; b[i] *= k; const m = Math.abs(a[i]) + Math.abs(b[i]); if (m < 0.012) { a[i] = 0; b[i] = 0; } else if (m > mx) mx = m; }
  d.has = mx > 0; f.dirty = true;
}
const P = [0.95, 0.10, 0.18, 0.9];
MZTex.register('catifea', {
  name: 'catifea',
  sounds: ['catifea'],
  palettes: {
    visinie: { name: 'vișinie', img: 'catifea', avg: [.227, .039, .067], ref: 0.099, mul: [1, 1, 1], P },
    albastra: { name: 'albastră', img: 'catifea', avg: [.06, .11, .30], tint: [.06, .11, .30], ref: 0.099, mul: [1, 1, 1], P },
    smarald: { name: 'verde smarald', img: 'catifea', avg: [.02, .17, .09], tint: [.02, .17, .09], ref: 0.099, mul: [1, 1, 1], P },
  },
  init(G) { G0 = G; S.init(G); },
  draw(T, rc) { S.field(T, rc, 'p', 56); catchUp(T); S.draw(T, rc, 4, 300, 0.6, 0.38, 1); },
  tap(T, x, y) {
    if (!T.data.f) return;
    brush(T, x, y, R0 * 1.3, 0, 0, 0.95, true);
    if (!G0.snd.sample('catifea', { g: 0.35, vary: 0.1 })) G0.snd.synth.brush(8, 'catifea');
  },
  down(T, x, y) { const d = T.data; d.lx = x; d.ly = y; d.dx = 0; d.dy = 0; },
  move(T, x, y, vx, vy) {
    const d = T.data; if (!d.f) return;
    if (d.lx === undefined) { d.lx = x - vx; d.ly = y - vy; }
    const sx = x - d.lx, sy = y - d.ly, L = Math.hypot(sx, sy);
    if (L > 0.3) { d.dx += (sx / L - d.dx) * 0.5; d.dy += (sy / L - d.dy) * 0.5; }
    const dl = Math.hypot(d.dx, d.dy) || 1, s = Math.min(1, 0.45 + L / 10), n = Math.max(1, Math.ceil(L / (R0 * 0.5)));
    for (let i = 1; i <= n; i++) brush(T, d.lx + sx * i / n, d.ly + sy * i / n, R0, d.dx / dl, d.dy / dl, s, false);
    d.lx = x; d.ly = y;
    G0.snd.rub('catifea', Math.min(40, L * 1.6));
  },
  up(T) { T.data.lx = undefined; G0.snd.stopRub(); },
  step() { return false; },
  release(T) { S.drop(T); },
});
})();
