/* textură: lemn lăcuit (stejar / nuc) — reflexia lacului urmează degetul, ciocănit la atingere, mică urmă de presiune care dispare */
(function () {
'use strict';
if (!window.MZTex || !MZTex.surf) { console.warn('lemn: lipsește MZTex.surf (nisip.js)'); return; }
const S = MZTex.surf, HD = 6;
let G0 = null;
function home(T, o) { o[0] = T.w * 0.2; o[1] = -T.h * 0.15; o[2] = 300; o[3] = 0.16; return o; }
function dent(T, x, y, R, depth) {
  const f = T.data.f; if (!f) return;
  const gw = f.gw, gh = f.gh, cw = f.cw, ch = f.ch, a = f.a, Rm = R * 1.6;
  for (let gy = Math.max(0, Math.floor((y - Rm) / ch)); gy <= Math.min(gh - 1, Math.ceil((y + Rm) / ch)); gy++)
    for (let gx = Math.max(0, Math.floor((x - Rm) / cw)); gx <= Math.min(gw - 1, Math.ceil((x + Rm) / cw)); gx++) {
      const dn = Math.hypot((gx + 0.5) * cw - x, (gy + 0.5) * ch - y) / R; if (dn > 1.6) continue;
      const t = (dn - 1.0) / 0.3, v = -Math.exp(-dn * dn * 2.2) * depth + 0.25 * depth * Math.exp(-t * t), i = gy * gw + gx;
      if (v < a[i]) a[i] = v; else if (v > a[i] && dn > 0.8) a[i] = v;
    }
  f.dirty = true; T.data.dent = true;
}
function touch(T, x, y, on) { const d = T.data; d.touch = on; d.fx = x; d.fy = y; }
MZTex.register('lemn', {
  name: 'lemn',
  sounds: ['lemn'],
  palettes: {
    stejar: { name: 'stejar', img: 'lemn', avg: [.757, .592, .408], ref: 0.62, mul: [0.98, 0.96, 0.95], P: [0, 0, 70, 0] },
    nuc:    { name: 'nuc',    img: 'lemn', avg: [.30, .17, .10], tint: [.30, .17, .10], ref: 0.62, mul: [1, 1, 1], P: [0, 0, 80, 0] },
  },
  init(G) { G0 = G; S.init(G); },
  draw(T, rc) {
    const d = T.data; S.field(T, rc, 'h', 40);
    if (!d.lp) { d.lp = home(T, [0, 0, 0, 0]); d.hm = [0, 0, 0, 0]; }
    S.draw(T, rc, 3, 430, 0.55, 0.7, HD);
  },
  tap(T, x, y) {
    const d = T.data; if (!d.f) return;
    touch(T, x, y, true); d.relT = 0.45; dent(T, x, y, 15, 1.1);
    if (!G0.snd.sample('lemn', { g: 0.9, vary: 0.1 })) G0.snd.synth.drop(0.8);
    try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* ok */ }
  },
  down(T, x, y) { const d = T.data; d.relT = 0; d.slow = 0; touch(T, x, y, true); dent(T, x, y, 14, 0.8); },
  move(T, x, y, vx, vy) {
    const d = T.data; touch(T, x, y, true); dent(T, x, y, 13, 0.7);
    const sp = Math.hypot(vx, vy), now = performance.now();
    if (sp < 4.5) { if (!d.slow) d.slow = now; else if (now - d.slow > 550 && now - (d.sq || 0) > 700) { d.sq = now; G0.snd.sample('lemn', { g: 0.1, rate: 0.5, vary: 0.25 }); } } else d.slow = 0;
  },
  up(T) { const d = T.data; d.touch = false; d.slow = 0; },
  step(T, dt) {
    const d = T.data, lp = d.lp, f = d.f; if (!lp || !f) return false;
    if (d.relT > 0) { d.relT -= dt; if (d.relT <= 0) d.touch = false; }
    const hm = home(T, d.hm), k = 1 - Math.exp(-dt * (d.touch ? 18 : 4.2));
    let e = 0;
    const tx = d.touch ? d.fx : hm[0], ty = d.touch ? d.fy : hm[1], tz = d.touch ? 90 : hm[2], ti = d.touch ? 1 : hm[3];
    e += Math.abs(tx - lp[0]) + Math.abs(ty - lp[1]) + Math.abs(tz - lp[2]) * 0.1 + Math.abs(ti - lp[3]) * 20;
    lp[0] += (tx - lp[0]) * k; lp[1] += (ty - lp[1]) * k; lp[2] += (tz - lp[2]) * k; lp[3] += (ti - lp[3]) * k;
    if (d.dent) {
      const a = f.a, kk = Math.exp(-dt / 0.55); let m = 0;
      for (let i = 0; i < f.n; i++) { a[i] *= kk; const v = Math.abs(a[i]); if (v < 0.01) a[i] = 0; else if (v > m) m = v; }
      f.dirty = true; if (m === 0) d.dent = false; else e += 5;
    }
    if (d.touch || e > 0.8) return true;
    lp[0] = hm[0]; lp[1] = hm[1]; lp[2] = hm[2]; lp[3] = hm[3]; return false;
  },
  release(T) { S.drop(T); },
});
})();
