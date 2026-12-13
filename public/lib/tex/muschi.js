/* textură: mușchi — perne moi; apăsarea face o adâncitură care revine încet, cu o mică săltare; tragerea lasă o dâră care revine */
(function () {
'use strict';
if (!window.MZTex || !MZTex.surf) { console.warn('muschi: lipsește MZTex.surf (nisip.js)'); return; }
const S = MZTex.surf, HD = 17;
let G0 = null;
const K = 30, D = 4.4, C = 55, KP = 130;   // arc, amortizare (≈ 40% săltare), difuzie, forța degetului
function pressR(T) { return Math.min(40, 0.46 * Math.min(T.w, T.h)); }
function snd(g, rate) { const s = G0.snd; if (!s.sample('muschi', { g, rate, vary: 0.12 })) s.synth.squish(g * 0.5); }
MZTex.register('muschi', {
  name: 'mușchi',
  sounds: ['muschi'],
  palettes: {
    padure: { name: 'pădure', img: 'muschi', avg: [.22, .32, .09], ref: 0.265, mul: [1.0, 1.0, 1.0], P: [0.32, 0.10, 9, 0], Q: [0.35, 0, 0, 0] },
  },
  init(G) { G0 = G; S.init(G); },
  draw(T, rc) { S.field(T, rc, 'h', 44); S.draw(T, rc, 2, 300, 0.9, 2.3, HD); },
  tap(T, x, y) { const d = T.data; if (!d.f) return; d.press = { x, y, r: pressR(T) }; d.relT = 0.14; snd(0.7, 1); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* ok */ } },
  down(T, x, y) { const d = T.data; d.relT = 0; d.acc = 0; d.press = { x, y, r: pressR(T) }; d.px = x; d.py = y; snd(0.6, 1); },
  move(T, x, y, vx, vy) {
    const d = T.data; if (!d.press) d.press = { x, y, r: pressR(T) };
    d.press.x = x; d.press.y = y;
    d.acc = (d.acc || 0) + Math.hypot(vx, vy);
    if (d.acc > 90) { d.acc = 0; snd(0.22, 0.9 + Math.random() * 0.3); }
  },
  up(T) { const d = T.data; if (d.press) { d.press = null; snd(0.3, 1.2); } },
  step(T, dt) {
    const d = T.data, f = d.f; if (!f) return false;
    if (d.relT > 0) { d.relT -= dt; if (d.relT <= 0) d.press = null; }
    const gw = f.gw, gh = f.gh, h = f.a, v = f.b, cw = f.cw, ch = f.ch, pr = d.press;
    const n = Math.min(6, Math.max(1, Math.round(dt * 120))), sdt = dt / n;
    for (let s = 0; s < n; s++) {
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const i = y * gw + x, l = x > 0 ? i - 1 : i, r = x < gw - 1 ? i + 1 : i, u = y > 0 ? i - gw : i, dn = y < gh - 1 ? i + gw : i;
        let a = -K * h[i] + C * (h[l] + h[r] + h[u] + h[dn] - 4 * h[i]) - D * v[i];
        if (pr) { const dx = (x + 0.5) * cw - pr.x, dy = (y + 0.5) * ch - pr.y, d2 = dx * dx + dy * dy, R2 = pr.r * pr.r;
          if (d2 < R2) { const w = (1 - d2 / R2) * (1 - d2 / R2); a += (-1 - h[i]) * KP * w; v[i] *= 1 - Math.min(0.9, 15 * w * sdt); } }
        v[i] += a * sdt;
      }
      for (let i = 0; i < f.n; i++) h[i] += v[i] * sdt;
    }
    let e = 0; for (let i = 0; i < f.n; i++) e += Math.abs(v[i]) * 0.3 + Math.abs(h[i]);
    f.dirty = true;
    if (pr || e / f.n > 0.004) return true;
    h.fill(0); v.fill(0); return false;
  },
  release(T) { S.drop(T); },
});
})();
