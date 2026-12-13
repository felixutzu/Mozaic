'use strict';
// Mozaic Clasic — dosarul Jocuri: Pasiențe (Klondike) și Bule (grupuri de aceeași culoare).
// Desenul e pe canvas, scalat cu devicePixelRatio * WM.z. Totul e în această funcție ca să nu poluăm scopul global.
(() => {
const { h } = WM;

// Iconița pentru Bule (degradeuri comune din nucleu).
WM.ICO.bule = '<circle cx="10" cy="11" r="7.5" fill="url(#gr)" stroke="#00000066" stroke-width="1"/>'
  + '<circle cx="22" cy="10" r="6.5" fill="url(#gb)" stroke="#00000066" stroke-width="1"/>'
  + '<circle cx="12" cy="23" r="6.5" fill="url(#gg)" stroke="#00000066" stroke-width="1"/>'
  + '<circle cx="23" cy="23" r="7.5" fill="url(#gy)" stroke="#00000066" stroke-width="1"/>'
  + '<ellipse cx="8" cy="8" rx="2.5" ry="1.5" fill="url(#gloss)"/>'
  + '<ellipse cx="20" cy="7" rx="2.2" ry="1.3" fill="url(#gloss)"/>'
  + '<ellipse cx="10" cy="20" rx="2.2" ry="1.3" fill="url(#gloss)"/>'
  + '<ellipse cx="21" cy="20" rx="2.5" ry="1.5" fill="url(#gloss)"/>';

document.head.append(h('style', {}, `
.jc-root{flex:1;min-height:0;display:flex;flex-direction:column}
.jc-hd{flex:none;display:flex;justify-content:space-between;padding:2px 5px 1px;font-size:10.5px;background:var(--face);border-bottom:1px solid var(--line);color:var(--tx)}
.jc-wrap{flex:1;min-height:0;position:relative;overflow:hidden}
.jc-cv{position:absolute;left:0;top:0;touch-action:none;user-select:none;-webkit-user-select:none}
`));

const cssVar = (n, d) => (getComputedStyle(document.body).getPropertyValue(n) || '').trim() || d;
const mmss = s => Math.floor(s / 60) + ':' + WM.pad(s % 60);
const rr = (ctx, x, y, w, hh, r) => {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};

// Fereastra de joc: antet cu două texte + canvas care umple restul. Mapare puncte în coordonate logice.
function view(win, bg, onDraw, onTap) {
  const hl = h('span', {}), hr = h('span', {});
  const hd = h('div', { class: 'jc-hd' }, hl, hr);
  const cv = h('canvas', { class: 'jc-cv' });
  const wrap = h('div', { class: 'jc-wrap', style: { background: bg } }, cv);
  win.append(h('div', { class: 'jc-root' }, hd, wrap));
  const ctx = cv.getContext('2d');
  const V = { W: 240, H: 300, s: 0, hl, hr, ctx, cv };
  V.resize = () => {
    const W = wrap.offsetWidth, H = wrap.offsetHeight;
    if (!W || !H) return false;
    const s = (window.devicePixelRatio || 1) * (WM.z || 1);
    if (W === V.W && H === V.H && s === V.s && cv.width) return true;
    Object.assign(V, { W, H, s });
    cv.width = Math.round(W * s); cv.height = Math.round(H * s);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    return true;
  };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const q = cv.getBoundingClientRect();
    onTap((e.clientX - q.left) * V.W / q.width, (e.clientY - q.top) * V.H / q.height);
  });
  new ResizeObserver(() => { if (V.resize()) onDraw(); }).observe(wrap);
  return V;
}

// =====================================================================
// PASIENȚE (Klondike)
// =====================================================================
{
  const LBL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RED = s => s === 1 || s === 2;   // 0 ♠, 1 ♥, 2 ♦, 3 ♣
  const PDEF = { jocuri: 0, castigate: 0, bestTime: null, draw: 1, auto: true };
  const P = () => {
    const q = WM.prefs.pasiente || (WM.prefs.pasiente = {});
    for (const k in PDEF) if (q[k] === undefined) q[k] = PDEF[k];
    return q;
  };

  let V = null, g = null, BACK = '#316ac5';
  let tickT = null, autoT = null, raf = null, lastKey = null, lastT = 0, vict = null;

  const deal = () => {
    const d = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ s, r, up: false });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    const tab = [];
    for (let c = 0; c < 7; c++) { const col = d.splice(0, c + 1); col[col.length - 1].up = true; tab.push(col); }
    return { tab, fnd: [[], [], [], []], stock: d, waste: [], score: 0, hist: [], sel: null, acc: 0, t0: null, started: false, won: false };
  };

  // Geometrie logică (240 px: 7 coloane de ~32 px).
  const L = () => {
    const W = V.W, H = V.H;
    const stride = Math.floor((W - 6) / 7), cw = stride - 2, ch = Math.round(cw * 1.4);
    const x0 = Math.floor((W - (6 * stride + cw)) / 2);
    return { W, H, cw, ch, stride, fan: P().draw === 3 ? 9 : 0, topY: 4, ty: 4 + ch + 8, colX: c => x0 + c * stride };
  };

  // Poziții pe verticală ale cărților dintr-o coloană (pasul se comprimă dacă nu încape).
  const tops = (col, l) => {
    const out = [];
    if (!col.length) return out;
    const avail = l.H - l.ty - 4;
    let dn = 6, up = 12;
    const steps = col.slice(0, -1).map(c => (c.up ? 'u' : 'd'));
    const sum = steps.reduce((a, s) => a + (s === 'u' ? up : dn), 0);
    if (sum + l.ch > avail && sum > 0) {
      const f = Math.max(0.2, (avail - l.ch) / sum);
      dn = Math.max(2, dn * f); up = Math.max(4, up * f);
    }
    let y = l.ty; out.push(y);
    for (const s of steps) { y += s === 'u' ? up : dn; out.push(y); }
    return out;
  };

  const hit = (x, y) => {
    const l = L();
    if (y >= l.topY && y <= l.topY + l.ch) {
      if (x >= l.colX(0) && x <= l.colX(0) + l.cw) return { type: 'stock', k: 's' };
      if (x >= l.colX(1) && x <= l.colX(1) + l.cw + 2 * l.fan) return { type: 'waste', k: 'w' };
      for (let s = 0; s < 4; s++) if (x >= l.colX(3 + s) && x <= l.colX(3 + s) + l.cw) return { type: 'fnd', s, k: 'f' + s };
    }
    for (let c = 0; c < 7; c++) {
      if (x < l.colX(c) || x > l.colX(c) + l.cw || y < l.ty - 2) continue;
      const col = g.tab[c], tp = tops(col, l);
      let i = -1;
      tp.forEach((ty, k) => { if (y >= ty) i = k; });
      if (col.length && y > tp[col.length - 1] + l.ch) i = -1;
      return { type: 'tab', c, i, k: 't' + c + ':' + i };
    }
    return null;
  };

  const srcOf = t => {
    if (!t) return null;
    if (t.type === 'waste') return g.waste.length ? { t: 'waste' } : null;
    if (t.type === 'fnd') return g.fnd[t.s].length ? { t: 'fnd', s: t.s } : null;
    if (t.type === 'tab') return t.i >= 0 && g.tab[t.c][t.i].up ? { t: 'tab', c: t.c, i: t.i } : null;
    return null;
  };
  const cardsOf = src => {
    if (!src) return [];
    if (src.t === 'waste') return g.waste.slice(-1);
    if (src.t === 'fnd') return g.fnd[src.s].slice(-1);
    return g.tab[src.c].slice(src.i);
  };
  const sameSrc = (src, t) => !!src && ((src.t === 'waste' && t.type === 'waste') || (src.t === 'fnd' && t.type === 'fnd' && src.s === t.s)
    || (src.t === 'tab' && t.type === 'tab' && src.c === t.c && src.i === t.i));
  const canFnd = c => { const f = g.fnd[c.s]; return f.length ? f[f.length - 1].r + 1 === c.r : c.r === 1; };
  const canAuto = () => !g.won && !g.stock.length && !g.waste.length && g.tab.every(col => col.every(c => c.up));

  // ---------- desen ----------
  const heart = (ctx, cx, cy, r, f) => {
    ctx.beginPath(); ctx.moveTo(cx, cy + f * r * 0.95);
    ctx.bezierCurveTo(cx - r * 1.5, cy + f * r * 0.2, cx - r * 1.1, cy - f * r * 1.0, cx, cy - f * r * 0.35);
    ctx.bezierCurveTo(cx + r * 1.1, cy - f * r * 1.0, cx + r * 1.5, cy + f * r * 0.2, cx, cy + f * r * 0.95);
    ctx.fill();
  };
  const drawSuit = (ctx, s, cx, cy, r) => {
    ctx.fillStyle = RED(s) ? '#d11f1f' : '#141414';
    if (s === 1) heart(ctx, cx, cy, r, 1);
    else if (s === 0) {
      heart(ctx, cx, cy, r, -1);
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.15); ctx.lineTo(cx + r * 0.6, cy + r * 1.05); ctx.lineTo(cx - r * 0.6, cy + r * 1.05); ctx.fill();
    } else if (s === 2) {
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy); ctx.fill();
    } else {
      for (const [dx, dy] of [[0, -0.45], [-0.5, 0.25], [0.5, 0.25]]) { ctx.beginPath(); ctx.arc(cx + dx * r, cy + dy * r, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.3); ctx.lineTo(cx + r * 0.6, cy + r * 1.05); ctx.lineTo(cx - r * 0.6, cy + r * 1.05); ctx.fill();
    }
  };
  const drawFelt = l => {
    const grd = V.ctx.createRadialGradient(V.W / 2, V.H * 0.35, 8, V.W / 2, V.H / 2, Math.max(V.W, V.H) * 0.65);
    grd.addColorStop(0, '#3d9450'); grd.addColorStop(1, '#226b33');
    V.ctx.fillStyle = grd; V.ctx.fillRect(0, 0, l.W, l.H);
  };
  const slot = (ctx, l, x, y, s) => {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    rr(ctx, x + .5, y + .5, l.cw - 1, l.ch - 1, 2.5); ctx.stroke();
    if (s != null) { ctx.globalAlpha = .35; drawSuit(ctx, s, x + l.cw / 2, y + l.ch / 2, l.cw * 0.2); ctx.globalAlpha = 1; }
  };
  const drawBack = (ctx, l, x, y) => {
    ctx.save();
    rr(ctx, x, y, l.cw, l.ch, 2.5); ctx.fillStyle = BACK; ctx.fill();
    ctx.strokeStyle = '#1f2f4a'; ctx.lineWidth = .6; ctx.stroke();
    rr(ctx, x, y, l.cw, l.ch, 2.5); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
    for (let k = -l.ch; k < l.cw + l.ch; k += 4) {
      ctx.beginPath(); ctx.moveTo(x + k, y); ctx.lineTo(x + k + l.ch, y + l.ch); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + k + l.ch, y); ctx.lineTo(x + k, y + l.ch); ctx.stroke();
    }
    ctx.restore();
    rr(ctx, x + 2.5, y + 2.5, l.cw - 5, l.ch - 5, 1.5); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = .8; ctx.stroke();
  };
  const drawCard = (ctx, l, x, y, c) => {
    if (!c.up) return drawBack(ctx, l, x, y);
    ctx.fillStyle = '#fffdf7'; rr(ctx, x, y, l.cw, l.ch, 2.5); ctx.fill();
    ctx.strokeStyle = '#6d6d6d'; ctx.lineWidth = .6; ctx.stroke();
    ctx.font = 'bold 9px Tahoma, Verdana, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = RED(c.s) ? '#d11f1f' : '#141414';
    ctx.fillText(LBL[c.r], x + 2, y + 1.5);
    drawSuit(ctx, c.s, x + 4.2, y + 12.5, 2.6);
    ctx.save(); ctx.translate(x + l.cw, y + l.ch); ctx.rotate(Math.PI);
    ctx.fillStyle = RED(c.s) ? '#d11f1f' : '#141414';
    ctx.fillText(LBL[c.r], 2, 1.5);
    drawSuit(ctx, c.s, 4.2, 12.5, 2.6);
    ctx.restore();
    drawSuit(ctx, c.s, x + l.cw / 2, y + l.ch / 2, l.cw * 0.24);
  };
  const hlCard = (ctx, l, x, y) => { ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 1.6; rr(ctx, x + .3, y + .3, l.cw - .6, l.ch - .6, 2.5); ctx.stroke(); };

  const elapsed = () => Math.floor((g.acc + (g.t0 ? Date.now() - g.t0 : 0)) / 1000);
  const pause = () => { if (g && g.t0) { g.acc += Date.now() - g.t0; g.t0 = null; } };
  const hd = () => {
    if (!g || !V) return;
    V.hl.textContent = 'Scor: ' + g.score;
    V.hr.textContent = 'Timp: ' + mmss(elapsed());
  };

  const paint = () => {
    if (!V || !g || vict || !V.resize()) return;
    const l = L(), ctx = V.ctx;
    drawFelt(l);
    if (g.stock.length) drawBack(ctx, l, l.colX(0), l.topY); else slot(ctx, l, l.colX(0), l.topY, null);
    if (g.waste.length) {
      const n = Math.min(g.waste.length, P().draw === 3 ? 3 : 1);
      for (let j = 0; j < n; j++) {
        const idx = g.waste.length - n + j, x = l.colX(1) + j * l.fan;
        drawCard(ctx, l, x, l.topY, g.waste[idx]);
        if (g.sel && g.sel.t === 'waste' && idx === g.waste.length - 1) hlCard(ctx, l, x, l.topY);
      }
    } else slot(ctx, l, l.colX(1), l.topY, null);
    for (let s = 0; s < 4; s++) {
      const x = l.colX(3 + s), f = g.fnd[s];
      if (f.length) {
        drawCard(ctx, l, x, l.topY, f[f.length - 1]);
        if (g.sel && g.sel.t === 'fnd' && g.sel.s === s) hlCard(ctx, l, x, l.topY);
      } else slot(ctx, l, x, l.topY, s);
    }
    for (let c = 0; c < 7; c++) {
      const col = g.tab[c], x = l.colX(c);
      if (!col.length) { slot(ctx, l, x, l.ty, null); continue; }
      const tp = tops(col, l);
      col.forEach((card, i) => {
        drawCard(ctx, l, x, tp[i], card);
        if (g.sel && g.sel.t === 'tab' && g.sel.c === c && i >= g.sel.i) hlCard(ctx, l, x, tp[i]);
      });
    }
    hd();
  };

  // ---------- reguli de joc ----------
  const snap = () => {
    g.hist.push(JSON.stringify({ tab: g.tab, fnd: g.fnd, stock: g.stock, waste: g.waste, score: g.score }));
    if (g.hist.length > 400) g.hist.shift();
  };
  const undo = () => {
    if (!g || vict || !g.hist.length) return;
    Object.assign(g, JSON.parse(g.hist.pop()), { sel: null });
    paint();
  };
  const doMove = (src, dst) => {
    const cards = cardsOf(src);
    if (!cards.length) return false;
    const first = cards[0];
    if (dst.t === 'fnd') {
      if (cards.length !== 1 || first.s !== dst.s || !canFnd(first)) return false;
    } else {
      if (src.t === 'tab' && src.c === dst.c) return false;
      const col = g.tab[dst.c];
      if (!col.length) { if (first.r !== 13) return false; }
      else {
        const top = col[col.length - 1];
        if (!top.up || top.r !== first.r + 1 || RED(top.s) === RED(first.s)) return false;
      }
    }
    snap();
    let gain = 0;
    if (src.t === 'waste') { g.waste.pop(); gain = dst.t === 'fnd' ? 10 : 5; }
    else if (src.t === 'fnd') { g.fnd[src.s].pop(); gain = -15; }
    else { g.tab[src.c].splice(src.i); gain = dst.t === 'fnd' ? 10 : 0; }
    if (dst.t === 'fnd') g.fnd[dst.s].push(first); else g.tab[dst.c].push(...cards);
    if (src.t === 'tab') {
      const top = g.tab[src.c][g.tab[src.c].length - 1];
      if (top && !top.up) { top.up = true; gain += 5; }
    }
    g.score = Math.max(0, g.score + gain);
    g.sel = null;
    WM.sound('tap');
    afterAction();
    return true;
  };
  const autoFnd = src => { const cards = cardsOf(src); return cards.length === 1 && doMove(src, { t: 'fnd', s: cards[0].s }); };
  const autoStep = () => {
    autoT = null;
    if (!g || g.won || !canAuto()) return;
    for (let c = 0; c < 7; c++) {
      const col = g.tab[c];
      if (col.length && canFnd(col[col.length - 1])) { doMove({ t: 'tab', c, i: col.length - 1 }, { t: 'fnd', s: col[col.length - 1].s }); return; }
    }
  };
  const afterAction = () => {
    if (!g.started) { g.started = true; P().jocuri++; WM.savePrefs(); }
    if (!g.t0 && !g.won) g.t0 = Date.now();
    paint();
    if (g.fnd.reduce((a, f) => a + f.length, 0) === 52) return win();
    if (P().auto && !autoT && canAuto()) autoT = setTimeout(autoStep, 180);
  };
  const drawStock = () => {
    if (g.won || vict) return;
    if (g.stock.length) {
      snap();
      for (let k = 0; k < P().draw && g.stock.length; k++) { const c = g.stock.pop(); c.up = true; g.waste.push(c); }
    } else if (g.waste.length) {
      snap();
      g.stock = g.waste.reverse();
      g.stock.forEach(c => { c.up = false; });
      g.waste = [];
    } else return;
    WM.sound('tap');
    afterAction();
  };

  const tap = (x, y) => {
    if (!g || g.won || vict) return;
    const t = hit(x, y);
    if (!t) { g.sel = null; paint(); return; }
    const now = Date.now();
    const dbl = t.k === lastKey && now - lastT < 380;
    lastKey = dbl ? null : t.k; lastT = now;
    if (dbl && t.type !== 'stock') {
      const src = srcOf(t);
      if (src && (t.type !== 'tab' || t.i === g.tab[t.c].length - 1) && autoFnd(src)) return;
    }
    if (t.type === 'stock') { g.sel = null; drawStock(); return; }
    if (g.sel) {
      if (sameSrc(g.sel, t)) { g.sel = null; paint(); return; }
      const dst = t.type === 'tab' ? { t: 'tab', c: t.c } : t.type === 'fnd' ? { t: 'fnd', s: t.s } : null;
      if (dst && doMove(g.sel, dst)) return;
    }
    g.sel = srcOf(t);
    paint();
  };

  // ---------- victorie ----------
  const victory = t => {
    const l = L();
    vict = { t0: performance.now(), parts: [] };
    g.fnd.forEach((f, s) => f.forEach(c => vict.parts.push({ c, x: l.colX(3 + s), y: l.topY, vx: (Math.random() - 0.5) * 4, vy: -(1 + Math.random() * 3) })));
    WM.sound('notify');
    const loop = now => {
      for (const p of vict.parts) {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy;
        if (p.y + l.ch >= l.H) { p.y = l.H - l.ch; p.vy = -(4 + Math.random() * 4); }
        if (p.x < 0 || p.x + l.cw > l.W) { p.vx = -p.vx; p.x = Math.max(0, Math.min(l.W - l.cw, p.x)); }
      }
      drawFelt(l);
      for (const p of vict.parts) drawCard(V.ctx, l, p.x, p.y, p.c);
      if (now - vict.t0 < 4200) { raf = requestAnimationFrame(loop); return; }
      raf = null; vict = null;
      paint();
      WM.msgbox('Felicitări!', `Ai câștigat în ${mmss(t)} cu ${g.score} puncte.`, ['OK'], 'info');
    };
    raf = requestAnimationFrame(loop);
  };
  const win = () => {
    g.won = true; pause();
    const t = elapsed(), p = P();
    p.castigate++;
    if (p.bestTime == null || t < p.bestTime) p.bestTime = t;
    WM.savePrefs();
    victory(t);
  };

  const stopAll = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = null; vict = null;
    if (autoT) clearTimeout(autoT);
    autoT = null;
  };
  const newGame = () => {
    stopAll();
    g = deal(); lastKey = null;
    paint();
  };
  const setDraw = n => { P().draw = n; WM.savePrefs(); paint(); };
  const stats = () => {
    const p = P();
    WM.msgbox('Statistici', `Jocuri: ${p.jocuri}. Câștigate: ${p.castigate}. Cel mai bun timp: ${p.bestTime != null ? mmss(p.bestTime) : '—'}.`, ['OK'], 'info');
  };
  const rules = () => WM.msgbox('Reguli Pasiențe', 'Muți cărțile în coloane descrescător, alternând culorile roșu și negru. Pe o coloană goală se pune doar Rigă. Fundațiile se construiesc pe culori, de la As la Rigă. Atinge o carte (sau un grup de cărți vizibile), apoi destinația. Atingere dublă: carte la fundație. Scor: deșeu-coloană +5, deșeu-fundație +10, carte întoarsă +5, coloană-fundație +10, fundație-coloană -15.', ['OK'], 'info');
  const menuItems = () => {
    const p = P();
    return [
      { label: 'Joc nou', run: newGame },
      { label: 'Anulare mutare', run: undo, disabled: !g || !g.hist.length },
      '-',
      { label: 'Întoarcere', sub: [
        { label: '1 carte', checked: p.draw === 1, run: () => setDraw(1) },
        { label: '3 cărți', checked: p.draw === 3, run: () => setDraw(3) },
      ] },
      { label: 'Mutare automată la final', checked: p.auto, run: () => { p.auto = !p.auto; WM.savePrefs(); } },
      '-',
      { label: 'Statistici', run: stats },
      { label: 'Reguli', run: rules },
    ];
  };

  const elapsedTick = () => hd();
  const resume = () => {
    if (!g) return;
    if (g.started && !g.won && !g.t0) g.t0 = Date.now();
    if (P().auto && !autoT && canAuto() && !g.won) autoT = setTimeout(autoStep, 180);
  };

  WM.register({
    id: 'pasiente', name: 'Pasiențe', icon: 'games', folder: 'Jocuri',
    build(win, st, r) {
      V = view(win, '#2d7a3c', paint, tap);
      WM.soft(r, { label: 'Joc nou', run: newGame }, { label: 'Meniu', menu: menuItems });
    },
    show() {
      BACK = cssVar('--sel', BACK);
      V.resize();
      if (!g) newGame(); else resume();
      clearInterval(tickT); tickT = setInterval(elapsedTick, 1000);
      paint();
    },
    hide() {
      pause(); stopAll();
      clearInterval(tickT); tickT = null;
    },
    kill() {
      pause(); stopAll();
      clearInterval(tickT); tickT = null;
    },
  });
}

// =====================================================================
// BULE (grupuri de aceeași culoare)
// =====================================================================
{
  const CELL = 21, BR = 9.6;
  // culori: [luminos, mijloc, închis]
  const BCOL = [['#ffd9d2', '#e0463a', '#7d1a10'], ['#cfe6ff', '#3b82e0', '#14376f'], ['#d8f6c6', '#55b13a', '#22561a'],
    ['#fff2b0', '#f2c12e', '#8a6400'], ['#eadbff', '#9467d6', '#3d1a6e']];
  const NCOL = BCOL.length;

  let V = null, B = null, raf = null;

  const BP = () => {
    const q = WM.prefs.bule || (WM.prefs.bule = {});
    if (!q.best) q.best = { standard: 0, continuu: 0 };
    if (q.jocuri === undefined) q.jocuri = 0;
    if (!q.variant) q.variant = 'standard';
    return q;
  };
  const rnd = () => Math.floor(Math.random() * NCOL);
  const X0 = () => Math.floor((V.W - B.cols * CELL) / 2);
  const cx = c => X0() + c * CELL + CELL / 2;
  const cy = r => 4 + r * CELL + CELL / 2;

  const bubble = (ctx, x, y, v, a, sel) => {
    const [l, m, d] = BCOL[v];
    ctx.globalAlpha = a;
    const grd = ctx.createRadialGradient(x - BR * 0.35, y - BR * 0.4, BR * 0.1, x, y, BR);
    grd.addColorStop(0, l); grd.addColorStop(0.55, m); grd.addColorStop(1, d);
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(x, y, BR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(x - BR * 0.36, y - BR * 0.42, BR * 0.28, BR * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, BR + 0.5, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
  };

  const hdB = () => {
    if (!B || !V) return;
    const n = B.sel ? B.sel.size : 0;
    V.hl.textContent = 'Scor: ' + B.score;
    V.hr.textContent = n ? `Grup ${n}: +${n * (n - 1)}` : 'Max: ' + BP().best[B.variant];
  };

  const paintB = () => {
    if (!V || !B || !V.resize()) return;
    const ctx = V.ctx;
    ctx.fillStyle = '#1d2f4f'; ctx.fillRect(0, 0, V.W, V.H);
    const skip = B.anim ? B.anim.skip : null;
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
      const v = B.grid[r][c];
      if (v < 0 || (skip && skip.has(r * 100 + c))) continue;
      bubble(ctx, cx(c), cy(r), v, 1, !!B.sel && B.sel.has(r * 100 + c));
    }
    if (B.anim) {
      const p = Math.min(1, (performance.now() - B.anim.t0) / B.anim.dur);
      const e = 1 - (1 - p) * (1 - p);
      for (const f of B.anim.falls) bubble(ctx, cx(f.c), f.from + (f.to - f.from) * e, f.v, 1, false);
      for (const pp of B.anim.pops) {
        bubble(ctx, pp.x, pp.y, pp.v, Math.max(0, 1 - p), false);
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(pp.x, pp.y, BR * (1 + p * 0.6), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    hdB();
  };

  const runAnim = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(bLoop);
  };
  const bLoop = () => {
    raf = null;
    if (!B || !B.anim) { paintB(); return; }
    const p = (performance.now() - B.anim.t0) / B.anim.dur;
    if (p >= 1) { B.anim = null; paintB(); bCheckEnd(); return; }
    paintB();
    raf = requestAnimationFrame(bLoop);
  };

  const groupOf = (r, c) => {
    const v = B.grid[r][c];
    if (v < 0) return [];
    const seen = new Set([r * 100 + c]), q = [[r, c]], out = [];
    while (q.length) {
      const [y, x] = q.pop();
      out.push([y, x]);
      for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ny = y + dy, nx = x + dx;
        if (ny < 0 || nx < 0 || ny >= B.rows || nx >= B.cols) continue;
        const k = ny * 100 + nx;
        if (seen.has(k) || B.grid[ny][nx] !== v) continue;
        seen.add(k); q.push([ny, nx]);
      }
    }
    return out;
  };
  const hasMoves = () => {
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
      const v = B.grid[r][c];
      if (v < 0) continue;
      if ((c + 1 < B.cols && B.grid[r][c + 1] === v) || (r + 1 < B.rows && B.grid[r + 1][c] === v)) return true;
    }
    return false;
  };

  const bPop = grp => {
    B.hist.push(JSON.stringify({ grid: B.grid, score: B.score }));
    if (B.hist.length > 300) B.hist.shift();
    const n = grp.length, now = performance.now();
    const pops = grp.map(([r, c]) => ({ x: cx(c), y: cy(r), v: B.grid[r][c] }));
    for (const [r, c] of grp) B.grid[r][c] = -1;
    B.score += n * (n - 1);
    B.sel = null;
    // cădere: bulele de deasupra coboară; memorăm mișcările ca animație
    const falls = [], counts = [];
    for (let c = 0; c < B.cols; c++) {
      const vals = [];
      for (let r = B.rows - 1; r >= 0; r--) if (B.grid[r][c] >= 0) vals.push({ r0: r, v: B.grid[r][c] });
      for (let r = 0; r < B.rows; r++) B.grid[r][c] = -1;
      vals.forEach((it, k) => {
        const r1 = B.rows - 1 - k;
        B.grid[r1][c] = it.v;
        if (r1 !== it.r0) falls.push({ c, from: cy(it.r0), to: cy(r1), v: it.v, key: r1 * 100 + c });
      });
      counts.push(vals.length);
    }
    // coloanele goale: Standard le strânge spre dreapta; Continuu le scoate și aduce coloane noi din stânga
    const keep = [];
    for (let c = 0; c < B.cols; c++) if (counts[c]) keep.push(c);
    const k = B.cols - keep.length;
    const map = new Array(B.cols).fill(-1);
    const fresh = [];
    if (B.variant === 'continuu') {
      for (let j = 0; j < k; j++) fresh.push(Array.from({ length: B.rows }, rnd));
      keep.forEach((c, j) => { map[c] = k + j; });
    } else {
      keep.forEach((c, j) => { map[c] = j; });
    }
    const g2 = Array.from({ length: B.rows }, () => new Array(B.cols).fill(-1));
    for (let r = 0; r < B.rows; r++) {
      if (B.variant === 'continuu') for (let j = 0; j < k; j++) g2[r][j] = fresh[j][r];
      for (const c of keep) g2[r][map[c]] = B.grid[r][c];
    }
    B.grid = g2;
    const fl = falls.filter(f => map[f.c] === f.c);
    B.anim = { t0: now, dur: 240, falls: fl, pops, skip: new Set(fl.map(f => f.key)) };
    if (!B.started) { B.started = true; BP().jocuri++; }
    const q = BP();
    if (B.score > q.best[B.variant]) q.best[B.variant] = B.score;
    WM.savePrefs();
    WM.sound('tap');
    runAnim();
  };

  const bCheckEnd = () => {
    if (!B || B.over || B.anim || hasMoves()) return;
    B.over = true;
    const empty = B.grid.every(row => row.every(v => v < 0));
    if (empty) B.score += 1000;
    const q = BP();
    if (B.score > q.best[B.variant]) q.best[B.variant] = B.score;
    WM.savePrefs();
    paintB();
    WM.msgbox('Bule', `Joc încheiat. Scor: ${B.score}.` + (empty ? ' Bonus pentru tabla goală: 1000 de puncte.' : ''), ['OK'], 'info');
  };

  const tapB = (x, y) => {
    if (!B || B.anim || B.over) return;
    const c = Math.floor((x - X0()) / CELL), r = Math.floor((y - 4) / CELL);
    if (r < 0 || c < 0 || r >= B.rows || c >= B.cols || B.grid[r][c] < 0) { B.sel = null; paintB(); return; }
    const grp = groupOf(r, c);
    if (grp.length < 2) { B.sel = null; paintB(); return; }
    if (B.sel && B.sel.has(r * 100 + c)) { bPop(grp); return; }
    B.sel = new Set(grp.map(([y2, x2]) => y2 * 100 + x2));
    WM.sound('tap');
    paintB();
  };

  const undoB = () => {
    if (!B || B.anim || !B.hist.length) return;
    const s = JSON.parse(B.hist.pop());
    B.grid = s.grid; B.score = s.score; B.sel = null; B.over = false;
    paintB();
  };
  const stopB = () => { if (raf) cancelAnimationFrame(raf); raf = null; };
  const bNew = () => {
    stopB();
    const cols = Math.max(5, Math.floor((V.W - 2) / CELL));
    const rows = Math.min(16, Math.max(8, Math.floor((V.H - 8) / CELL)));
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, rnd));
    B = { grid, rows, cols, variant: BP().variant, score: 0, hist: [], sel: null, anim: null, over: false, started: false };
    paintB();
    bCheckEnd();
  };
  const newGameB = () => bNew();
  const setVariant = v => { BP().variant = v; WM.savePrefs(); bNew(); };
  const statsB = () => {
    const q = BP();
    WM.msgbox('Statistici', `Jocuri: ${q.jocuri}. Scor maxim Standard: ${q.best.standard}. Scor maxim Continuu: ${q.best.continuu}.`, ['OK'], 'info');
  };
  const rulesB = () => WM.msgbox('Reguli Bule', 'Atinge un grup de cel puțin 2 bule de aceeași culoare ca să-l selectezi; atinge din nou ca să-l spargi. Punctaj: n*(n-1) pentru n bule. Bulele de deasupra cad, iar coloanele goale se strâng spre dreapta. Variantă Continuu: când o coloană se golește, apare o coloană nouă din stânga. Bonus de 1000 de puncte pentru tabla goală.', ['OK'], 'info');
  const menuB = () => {
    const q = BP();
    return [
      { label: 'Joc nou', run: newGameB },
      { label: 'Anulare ultima mutare', run: undoB, disabled: !B || !B.hist.length },
      '-',
      { label: 'Variantă', sub: [
        { label: 'Standard', checked: q.variant === 'standard', run: () => setVariant('standard') },
        { label: 'Continuu', checked: q.variant === 'continuu', run: () => setVariant('continuu') },
      ] },
      '-',
      { label: 'Statistici', run: statsB },
      { label: 'Reguli', run: rulesB },
    ];
  };

  WM.register({
    id: 'bule', name: 'Bule', icon: 'bule', folder: 'Jocuri',
    build(win, st, r) {
      V = view(win, '#1d2f4f', paintB, tapB);
      WM.soft(r, { label: 'Joc nou', run: newGameB }, { label: 'Meniu', menu: menuB });
    },
    show() {
      V.resize();
      if (!B) bNew(); else paintB();
    },
    hide() {
      stopB();
      if (B) B.anim = null;
    },
    kill() {
      stopB();
      B = null;
    },
  });
}
})();
