/* textură: squishy (gumă moale, lucioasă); apăsarea o adâncește */
(function () {
'use strict';
const L = () => MZTex.mesh;
let G0 = null;
MZTex.register('squishy', {
  name: 'squishy',
  sounds: ['squish'],
  palettes: {
    roz:   { name: 'roz',   c1: [1.0, .55, .72], c2: [.92, .36, .62] },
    menta: { name: 'mentă', c1: [.55, .95, .78], c2: [.25, .78, .62] },
  },
  init(G) { G0 = G; L().init(G); },
  draw(T, rc) { L().draw(T, rc, false); },
  step(T, dt) {
    const d = T.data;
    if (d.relT > 0) { d.relT -= dt; if (d.relT <= 0 && d.grid) { d.grid.press = null; } }
    return L().step(T, dt, false);
  },
  press(T, x, y) { const g = T.data.grid; if (!g) return false; g.press = { x, y, r: Math.min(T.w, T.h) * 0.28 }; return true; },
  tap(T, x, y) {
    const d = T.data, S = G0.snd;
    if (!this.press(T, x, y)) return;
    d.relT = 0.16;
    if (!S.sample('squish', { g: 0.9, rate: 0.9 })) S.synth.squish(1);
    try { navigator.vibrate && navigator.vibrate(10); } catch (e) { /* ok */ }
  },
  down(T, x, y) {
    const S = G0.snd; T.data.relT = 0;
    if (this.press(T, x, y)) { if (!S.sample('squish', { g: 0.9, rate: 0.9 })) S.synth.squish(1); }
  },
  move(T, x, y) { const g = T.data.grid; if (g) { g.press = g.press || { x, y, r: Math.min(T.w, T.h) * 0.28 }; g.press.x = x; g.press.y = y; } },
  up(T) {
    const g = T.data.grid; if (g && g.press) { g.press = null; const S = G0.snd; if (!S.sample('squish', { g: 0.45, rate: 1.25 })) S.synth.unsquish(); }
  },
  release(T) { L().release(T); },
});
})();
