'use strict';
// Mozaic — modul „birou”: un mod desktop în stilul Mozaic (Metro): desktop real cu iconițe (dosarul /Desktop),
// bară de activități jos, aplicații în ferestre. Se pornește din butonul „birou” din bara de sus.
// Când e oprit, Mozaic rămâne exact ca înainte: funcțiile originale sunt doar învelite, nu rescrise.
(() => {
const root = document.documentElement, D = $('#device');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 700;
const BAR = 76, TOP = 38, MINW = 320, MINH = 220;
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('birou-' + k)); localStorage.setItem('birou-' + k, JSON.stringify(v)); } catch { return null; } };
const geos = store('geo') || {};
const DESK = '/Desktop', CFG = '/.mozaic/birou.json';
const EASE = 'cubic-bezier(.2,.9,.25,1)';
let on = false, Z = 10;

// funcțiile originale (învelite, nu rescrise)
const O = { openApp, goHome, hideApp, closeApp, killApp, pushStack, popStack, enterEdit, lockScreen, openHome, savePrefs, notify };

// ============================================================ elemente
const bz = h('div', { id: 'bz' });
const desk = h('div', { id: 'bz-desk' });
const ora = h('time'), zi = h('span');
const cadran = h('div', { class: 'bz-cadran', 'aria-hidden': 'true' }, ora, zi);
desk.append(cadran);
const formatZi = new Intl.DateTimeFormat('ro-RO', { weekday: 'long', month: 'long', day: 'numeric' });
let simplu = store('simplu') === true, ceas = store('ceas') !== false;
const pins = store('pins');
let fixate = Array.isArray(pins) ? pins : ['fisiere','notite','asistent','galerie','muzica','calculator','setari'];
const wins = h('div', { id: 'bz-wins' });
const snapEl = h('div', { class: 'bz-snap' });
const lassoEl = h('div', { class: 'bz-lasso' });
bz.append(desk, wins, snapEl);
const task = h('div', { id: 'bz-task' });
const startEl = h('div', { id: 'bz-start' });
$('#apps').before(bz);
D.append(task, startEl);
root.classList.add('bz-locked');

const S = { // săgeți mici SVG
  min: '<svg viewBox="0 0 10 10"><path d="M1 5.5h8"/></svg>',
  max: '<svg viewBox="0 0 10 10"><path d="M1.5 1.5h7v7h-7z"/></svg>',
  res: '<svg viewBox="0 0 10 10"><path d="M2.5 3.5h6v6h-6zM3.5 3.5v-2h6v6h-1"/></svg>',
  cls: '<svg viewBox="0 0 10 10"><path d="M1 1l8 8M9 1L1 9"/></svg>',
};
const el$ = (tag, cls, ...kids) => h(tag, { class: cls }, ...kids);
const kindColor = { dir: '#d99a1c', image: '#00a300', audio: '#d80073', video: '#d24726', text: '#1ba1e2', pdf: '#e51400', doc: '#2b5797', sheet: '#1e7145', other: '#647687' };

// ============================================================ meniuri (contextuale)
let menuEl = null, menuT = 0;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function openMenu(x, y, items) {
  closeMenu(); menuT = Date.now();
  const m = h('div', { class: 'bz-menu', role: 'menu', onpointerdown: e => e.stopPropagation(), oncontextmenu: e => e.preventDefault() });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { m.append(el$('div', 'bz-sep')); continue; }
    m.append(h('button', { class: 'bz-mi' + (it.danger ? ' danger' : ''), disabled: it.off ? 'true' : null, onclick: () => { closeMenu(); it.run(); } },
      el$('span', 'l', it.label), it.kbd ? el$('span', 'k', it.kbd) : null));
  }
  D.append(m); menuEl = m;
  const r = m.getBoundingClientRect();
  const dr = D.getBoundingClientRect();
  let nx = x - dr.left, ny = y - dr.top;
  if (nx + r.width > dr.width - 4) nx = Math.max(4, dr.width - r.width - 4);
  if (ny + r.height > dr.height - 4) ny = Math.max(4, ny - r.height);
  m.style.left = nx + 'px'; m.style.top = ny + 'px';
  return m;
}
document.addEventListener('pointerdown', e => {
  if (menuEl && !e.target.closest('.bz-menu')) closeMenu();
  if (startOpen && !e.target.closest('#bz-start, .bz-startbtn, .bz-menu')) closeStart();
  if (srOpen && !e.target.closest('.bz-sr, .bz-search')) closeSearch();
}, true);

// ============================================================ ferestre
const WIDE = new Set(['browser', 'harta', 'radar', 'meteoradar', 'glob', 'desen', 'terminal', 'camera', 'tv', 'galerie', 'cer', 'pian', 'beat', 'centru', 'cutremure', 'arcade', 'foto', 'cod', 'wikiro', 'torente', 'biblioteca']);
const NARROW = new Set(['calculator', 'sudoku', 'cuvant', 'quiz', 'reportofon', 'laborator', 'ceas', 'buzunar', 'vremea']);
const area = () => ({ W: wins.clientWidth || innerWidth, H: wins.clientHeight || innerHeight - BAR });
function defaultGeo(id) {
  const { W, H } = area(), aH = H - TOP;
  const [w, hh] = WIDE.has(id) ? [W * .78, aH * .88] : NARROW.has(id) ? [Math.min(440, W * .9), aH * .88] : [Math.min(940, W * .66), aH * .84];
  const n = [...running.values()].filter(r => r.win).length % 7;
  return { x: Math.round((W - w) / 2 + (n - 3) * 26), y: Math.round(TOP + (aH - hh) / 2 + (n - 3) * 20), w: Math.round(w), h: Math.round(hh) };
}
function clampGeo(g) {
  const { W, H } = area();
  g.w = Math.max(Math.min(MINW, W), Math.min(g.w, W)); g.h = Math.max(Math.min(MINH, H - TOP), Math.min(g.h, H - TOP));
  g.x = Math.max(-g.w + 120, Math.min(g.x, W - 120)); g.y = Math.max(TOP, Math.min(g.y, H - 40));
  return g;
}
function place(r) {
  const g = r.geo = clampGeo(r.geo);
  Object.assign(r.win.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
  setState(r);
}
function setState(r) {
  const mx = phone() || r.max;
  r.win.classList.toggle('max', !!mx);
  r.win.classList.toggle('snap-l', !mx && r.snap === 'l');
  r.win.classList.toggle('snap-r', !mx && r.snap === 'r');
  r.bMax.innerHTML = mx ? S.res : S.max;
  r.bMax.title = mx ? 'Restaurează' : 'Mărește';
  r.bMax.setAttribute('aria-label', r.bMax.title);
}
const saveGeo = r => { geos[r.app.id] = { x: r.geo.x, y: r.geo.y, w: r.geo.w, h: r.geo.h, max: !!r.max }; store('geo', geos); };
const fireResize = () => setTimeout(() => dispatchEvent(new Event('resize')), 30);

// FLIP: animă trecerea între două geometrii (doar transform)
function flip(win, mutate) {
  const a = win.getBoundingClientRect(); mutate(); if (reduce) return;
  const b = win.getBoundingClientRect(); if (!b.width || !b.height) return;
  win.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 210, easing: EASE });
}
function animFrom(win, from) {
  if (reduce) return;
  const to = win.getBoundingClientRect();
  if (from && to.width) {
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    win.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${Math.max(.05, from.width / to.width)}, ${Math.max(.05, from.height / to.height)})`, opacity: .15 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EASE });
  } else win.animate([{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: EASE });
}
function animTo(win, to, done) {
  if (reduce) return done();
  const from = win.getBoundingClientRect(); let kf;
  if (to && from.width) {
    const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
    kf = [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${Math.max(.05, to.width / from.width)}, ${Math.max(.05, to.height / from.height)})`, opacity: .1 }];
  } else kf = [{ transform: 'none', opacity: 1 }, { transform: 'scale(.94)', opacity: 0 }];
  const a = win.animate(kf, { duration: 230, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
  a.onfinish = () => { done(); a.cancel(); };
}
const taskBtns = new Map();
const taskRect = id => { const b = taskBtns.get(id); return b ? (b.querySelector('.bz-ti') || b).getBoundingClientRect() : null; };

function makeWin(r) {
  const app = r.app;
  const mk = (cls, label, svg, fn) => h('button', { class: 'bz-b ' + cls, title: label, 'aria-label': label, html: svg, onclick: e => { e.stopPropagation(); fn(); }, onpointerdown: e => e.stopPropagation() });
  r.bMax = mk('mx', 'Mărește', S.max, () => toggleMax(r));
  const tb = h('div', { class: 'bz-tb' },
    h('span', { class: 'bz-ti', style: app.color ? { background: app.color } : null, html: ic(app.icon, '') }),
    el$('div', 'bz-tt', app.name.toLowerCase()),
    mk('mn', 'Minimizează', S.min, () => minimize(r)), r.bMax, mk('cl', 'Închide', S.cls, () => quit(r)));
  const win = h('div', { class: 'bz-win', 'data-id': app.id }, tb, el$('div', 'bz-body'));
  for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) { const rs = el$('i', 'bz-rs ' + d); win.append(rs); wireResize(r, rs, d); }
  return win;
}
function wire(r) {
  const win = r.win, tb = win.firstChild;
  win.addEventListener('pointerdown', () => { if (current !== r) focus(r); }, true);
  tb.addEventListener('dblclick', e => { if (!e.target.closest('.bz-b')) toggleMax(r); });
  let d = null;
  tb.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('.bz-b') || phone()) return;
    d = { x: e.clientX, y: e.clientY, moved: false }; tb.setPointerCapture(e.pointerId);
  });
  tb.addEventListener('pointermove', e => {
    if (!d) return;
    const bx = bz.getBoundingClientRect();
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      d.moved = true; win.classList.add('drag');
      if (r.max || r.snap) { // scoate din maximizat/lipit, sub cursor
        const wr = win.getBoundingClientRect(), p = (e.clientX - wr.left) / wr.width;
        r.max = false; r.snap = null; const g = r.geo = clampGeo({ ...r.geo });
        g.x = Math.round(e.clientX - bx.left - p * g.w); g.y = Math.max(TOP, Math.round(e.clientY - bx.top - 16));
        place(r);
      }
      d.x = e.clientX; d.y = e.clientY; d.gx = r.geo.x; d.gy = r.geo.y;
    }
    const { W, H } = area(), g = r.geo;
    const nx = Math.max(-g.w + 120, Math.min(d.gx + e.clientX - d.x, W - 120)), ny = Math.max(TOP, Math.min(d.gy + e.clientY - d.y, H - 34));
    win.style.transform = `translate(${nx - g.x}px, ${ny - g.y}px)`; d.nx = nx; d.ny = ny;
    const px = e.clientX - bx.left, py = e.clientY - bx.top;
    d.zone = py <= 3 ? 'max' : px <= 3 ? 'l' : px >= W - 4 ? 'r' : null;
    showSnap(d.zone, W, H);
  });
  const end = () => {
    if (!d) return; const m = d; d = null; showSnap(null); win.classList.remove('drag');
    if (!m.moved) return;
    win.style.transform = '';
    if (m.zone === 'max') { r.geo.x = m.nx; r.geo.y = m.ny; place(r); flip(win, () => { r.max = true; setState(r); }); }
    else if (m.zone) { r.geo.x = m.nx; r.geo.y = m.ny; place(r); flip(win, () => { r.snap = m.zone; setState(r); }); }
    else { r.geo.x = m.nx; r.geo.y = m.ny; place(r); }
    saveGeo(r); if (m.zone) fireResize();
  };
  tb.addEventListener('pointerup', end); tb.addEventListener('pointercancel', end);
}
function showSnap(zone, W, H) {
  if (!zone) { snapEl.classList.remove('on'); return; }
  const o = zone === 'max' ? { left: 0, top: TOP, width: W, height: H - TOP } : zone === 'l' ? { left: 0, top: TOP, width: W / 2, height: H - TOP } : { left: W / 2, top: TOP, width: W / 2, height: H - TOP };
  Object.assign(snapEl.style, { left: o.left + 'px', top: o.top + 'px', width: o.width + 'px', height: o.height + 'px' }); snapEl.classList.add('on');
}
function wireResize(r, rs, dir) {
  let s = null;
  rs.addEventListener('pointerdown', e => {
    if (e.button || r.max || r.snap || phone()) return;
    e.stopPropagation(); s = { x: e.clientX, y: e.clientY, g: { ...r.geo } }; rs.setPointerCapture(e.pointerId); r.win.classList.add('drag');
  });
  rs.addEventListener('pointermove', e => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, g = r.geo, o = s.g, { W, H } = area();
    g.x = o.x; g.y = o.y; g.w = o.w; g.h = o.h;
    if (dir.includes('e')) g.w = Math.max(MINW, Math.min(o.w + dx, W - o.x + o.w - 40));
    if (dir.includes('s')) g.h = Math.max(MINH, Math.min(o.h + dy, H - o.y));
    if (dir.includes('w')) { g.w = Math.max(MINW, o.w - dx); g.x = o.x + o.w - g.w; }
    if (dir.includes('n')) { g.h = Math.max(MINH, o.h - dy); g.y = o.y + o.h - g.h; if (g.y < TOP) { g.h -= TOP - g.y; g.y = TOP; } }
    Object.assign(r.win.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
  });
  const end = () => { if (!s) return; s = null; r.win.classList.remove('drag'); saveGeo(r); fireResize(); };
  rs.addEventListener('pointerup', end); rs.addEventListener('pointercancel', end);
}
function toggleMax(r) {
  if (phone()) return;
  flip(r.win, () => { r.max = !r.max; r.snap = null; setState(r); });
  saveGeo(r); fireResize();
}
function adopt(r, minimized) {
  const g = { ...(geos[r.app.id] || defaultGeo(r.app.id)) };
  r.geo = clampGeo(g); r.max = !!g.max; r.snap = null; r.min = !!minimized;
  r.win = makeWin(r); wins.append(r.win);
  r.win.querySelector('.bz-body').append(r.el);
  r.el.classList.remove('hidden-app', 'in', 'out'); r.el.removeAttribute('data-w');
  if (minimized) r.win.classList.add('min');
  wire(r); place(r);
}
function focus(r) {
  for (const x of running.values()) if (x.win) x.win.classList.toggle('focus', x === r);
  r.win.style.zIndex = ++Z; current = r; updTask();
}
function blurAll() { for (const x of running.values()) x.win?.classList.remove('focus'); current = null; updTask(); }
function topVisible() {
  let best = null;
  for (const r of running.values()) if (r.win && !r.min && (!best || +r.win.style.zIndex > +best.win.style.zIndex)) best = r;
  return best;
}
function fitApp(el) {
  for (const c of el.children) {
    if (c.classList.contains('appbar') || c.classList.contains('app-head')) continue;
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'contents') continue;
    if ((cs.overflowY === 'visible' || cs.overflowY === 'hidden') && c.scrollHeight > c.clientHeight + 4 && c.clientHeight > 80) { c.style.overflowY = 'auto'; c.style.minHeight = '0'; }
  }
}
function winOpen(id, arg) {
  const app = APPS[id]; if (!app) return;
  if (!lat() && !aziPanel.hidden) veziAzi(false);
  if (app.url) { window.open(app.url(), '_blank', 'noopener'); return; }
  closeLayers(); closeMenu(); closeStart(); closeSearch();
  try { const rc = JSON.parse(localStorage.getItem('mozaic-recent') || '[]').filter(x => x !== id); rc.unshift(id); localStorage.setItem('mozaic-recent', JSON.stringify(rc.slice(0, 10))); } catch { /* nu contează */ }
  let r = running.get(id), fresh = false;
  if (!r) {
    r = { el: h('div', { class: 'app' }), app, state: {} };
    running.set(id, r); adopt(r, false); fresh = true;
  }
  const was = fresh || r.min;
  if (phone()) for (const x of running.values()) if (x !== r && x.win && !x.min) { x.min = true; x.win.classList.add('min'); try { x.app.hide?.(x.el, x.state); } catch { /* nimic */ } const i = stack.findIndex(s => s.el === x.win); if (i >= 0) stack.splice(i, 1); }
  r.min = false; r.win.classList.remove('min');
  renderTask(); focus(r);
  if (was) animFrom(r.win, taskRect(id));
  if (fresh) { try { app.build(r.el, r.state); } catch (err) { console.error(err); r.el.append(emptyState({ icon: 'info', title: 'Aplicația nu a pornit', text: String(err.message || err) })); } }
  const doShow = () => { try { app.show?.(r.el, r.state, arg); } catch (err) { console.error(err); } };
  if (fresh) setTimeout(() => { if (running.get(id) === r) doShow(); }, 220); else doShow();
  if (phone() && !stack.some(s => s.el === r.win)) pushStack(r.win, () => minimize(r, true));
  if (fresh) { setTimeout(() => { if (running.get(id) === r) { window.anim?.stagger?.(r.el, '.item, .set-row, .pv-heads, .appbar .ab, .crumbs'); fitApp(r.el); } }, 260); setTimeout(() => fitApp(r.el), 1200); }
}
function minimize(r, fromPop) {
  if (!r || !r.win || r.min) return;
  const i = stack.findIndex(s => s.el === r.win);
  if (i >= 0) { if (fromPop) stack.splice(i, 1); else popStack(r.win); }
  r.min = true; try { r.app.hide?.(r.el, r.state); } catch { /* nimic */ }
  if (current === r) current = null;
  animTo(r.win, taskRect(r.app.id), () => { if (r.min) r.win?.classList.add('min'); });
  const nx = topVisible(); if (nx) focus(nx); else updTask();
}
function quit(r, silent) {
  if (!r) return;
  const i = stack.findIndex(s => s.el === r.win); if (i >= 0) popStack(r.win);
  try { if (!r.min) r.app.hide?.(r.el, r.state); r.app.kill?.(r.state); } catch { /* nimic */ }
  running.delete(r.app.id);
  if (current === r) current = null;
  const win = r.win;
  const fin = () => { win?.remove(); const nx = topVisible(); if (nx) focus(nx); renderTask(); };
  if (!win) return renderTask();
  if (silent || r.min) fin(); else { win.style.pointerEvents = 'none'; animTo(win, null, fin); }
  renderTask();
}
function minimizeAll() { for (const r of [...running.values()]) if (r.win && !r.min) minimize(r); }
let hiddenSet = null;
function showDesktop() {
  const vis = [...running.values()].filter(r => r.win && !r.min);
  if (vis.length) { hiddenSet = vis; vis.forEach(r => minimize(r)); }
  else if (hiddenSet) { const l = hiddenSet.filter(r => running.get(r.app.id) === r); hiddenSet = null; l.forEach(r => winOpen(r.app.id)); }
}

// ============================================================ istoric (butonul „înapoi”) fără curse
let armed = false;
const arm = () => { if (!armed) { history.pushState({ bz: 1 }, ''); armed = true; } };
const bzPush = (el, close) => { stack.push({ el, close }); arm(); };
const bzPop = el => {
  const i = stack.findIndex(s => s.el === el); if (i >= 0) stack.splice(i, 1);
  if (!stack.length) setTimeout(() => { if (on && !stack.length && armed) { armed = false; ignorePop++; history.back(); } }, 0);
};
addEventListener('popstate', () => { if (!on) return; armed = !!history.state?.bz; if (stack.length) arm(); });

// ============================================================ bara de activități
// Azi: conturul zilei și două aplicații de lucru, fără a muta plăcile de pe Start.
const aziPanel = h('aside', { id:'bz-azi', 'aria-label':'Azi', hidden:true });
const aziBtn = h('button', { class:'bz-azi-btn', title:'Planul zilei', 'aria-controls':'bz-azi',
  onclick: () => veziAzi(aziPanel.hidden, true) }, 'Azi');
bz.append(aziPanel);
const aziKey = k => 'azi-' + (ME?.user || '') + '-' + k;
const lat = () => D.clientWidth >= 1080;
let aziSeq = 0, aziTimer, aziBusy = false, aziSemn = '', aziCurent, ultimaBifa;
const act = (cl, text, run, titlu = text) => h('button', { class:cl, title:titlu, 'aria-label':titlu, onclick:run }, text);
const linie = (cl, ...args) => el$('div', 'ba-' + cl, ...args);
const oraScurta = t => hm(new Date(t));
function veziAzi(v, explicit = false) {
  if (v && (!on || !unlocked)) return;
  if (v && (!window.MZAgenda || !APPS.calendar || !APPS.sarcini)) {
    if (explicit) toast('Agenda nu este disponibilă.');
    return;
  }
  if (explicit) {
    closeMenu(); closeStart(true); closeSearch();
    if (lat()) store(aziKey('vizibil'), v);
  }
  aziSeq++; clearInterval(aziTimer);
  aziPanel.hidden = !v;
  aziBtn.setAttribute('aria-expanded', String(v));
  bz.classList.toggle('cu-azi', v);
  if (!v) { ultimaBifa = null; aziPanel.replaceChildren(); aziCurent = null; aziSemn = ''; }
  else {
    if (!aziPanel.childElementCount) aziPanel.append(linie('incarca', 'Se citește agenda…'));
    actualizeazaAzi(true);
    aziTimer = setInterval(() => actualizeazaAzi(), 30000);
  }
  if (on) { relayout(); if (lat()) fireResize(); }
}
async function actualizeazaAzi(fresh = false) {
  if (aziPanel.hidden || document.hidden || !unlocked || !on) return;
  const seq = ++aziSeq;
  try {
    const plan = await MZAgenda.citeste(fresh);
    if (seq !== aziSeq) return;
    aziCurent = plan; deseneazaAzi();
  } catch {
    if (seq !== aziSeq) return;
    aziCurent = null; aziSemn = '';
    aziPanel.replaceChildren(linie('incarca', 'Agenda nu este disponibilă.',
      act('', 'Reîncearcă', () => actualizeazaAzi(true)), act('', 'Închide', () => veziAzi(false,true))));
  }
}
function deschideDinPanou(id) {
  if (document.querySelector('#layers > *')) return toast('Încheie mai întâi editarea curentă.');
  if (!lat()) veziAzi(false);
  const r = running.get(id);
  if (r?.win && !r.min) focus(r); else winOpen(id);
}
async function operatieAzi(fn) {
  if (aziBusy) return;
  aziBusy = true;
  try { await fn(); }
  catch (err) { toast(err.message); }
  finally { aziBusy = false; await actualizeazaAzi(true); }
}
async function programareAzi() {
  const d = new Date(Math.ceil((Date.now()+60000)/900000)*900000);
  const titlu = h('input',{class:'field',placeholder:'Titlul întâlnirii',maxlength:180});
  const zi = h('input',{class:'field',type:'date',value:[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),'aria-label':'Data'});
  const ora = h('input',{class:'field',type:'time',value:hm(d),'aria-label':'Ora'});
  const durata = h('select',{class:'field','aria-label':'Durata'}, ...[15,30,45,60,90,120].map(n=>h('option',{value:n,selected:n===30},n+' min')));
  await dialog((box,close)=>{
    box.classList.add('ba-form');
    const info = h('p',{role:'status'});
    let seq = 0, pending, ocupat = false;
    const sugereaza = act('btn ba-sugestie','',()=>{ora.value=sugereaza.dataset.ora;verifica(false);});
    const save = act('btn acc','Salvează',()=>verifica(true));
    async function verifica(scrie) {
      if (ocupat) return;
      clearTimeout(pending);
      const n = ++seq;
      sugereaza.hidden=true; save.disabled=true;
      if (scrie) { ocupat = true; [titlu,zi,ora,durata].forEach(el=>el.disabled=true); }
      try {
        const rez = await MZAgenda.programare({titlu:titlu.value,zi:zi.value,ora:ora.value,minute:+durata.value},scrie);
        if (!box.isConnected || seq!==n) return;
        if (rez.eroare) {
          info.textContent = rez.eroare;
          if (rez.propunere) {
            sugereaza.hidden=false;
            sugereaza.dataset.ora=rez.propunere;
            sugereaza.textContent='Mută la '+rez.propunere;
            sugereaza.setAttribute('aria-label',sugereaza.textContent);
          }
        } else if (scrie) { close(true); toast('Programare salvată'); }
        else { info.textContent='Liber între '+ora.value+' și '+hm(rez.sfarsit)+' · memento cu 15 min înainte'; save.disabled=false; }
      } catch (e) { if (seq===n) { info.textContent=e.message; save.disabled=false; } }
      finally { if (scrie) { ocupat=false; [titlu,zi,ora,durata].forEach(el=>el.disabled=false); } }
    }
    for (const el of [zi,ora,durata]) el.oninput=()=>{
      seq++; clearTimeout(pending); save.disabled=true; sugereaza.hidden=true; info.textContent='Verific disponibilitatea…';
      pending=setTimeout(()=>verifica(false),180);
    };
    box.append(h('h3',{},'Programare nouă'),titlu,zi,linie('rand',ora,durata),info,sugereaza,
      linie('rand',save,act('btn','Renunță',()=>{if(!ocupat)close(null);})));
    requestAnimationFrame(()=>{titlu.focus();verifica(false);});
  });
}
async function scrieSarcina() {
  const camp = h('input', {class:'field', placeholder:'Ex. Raport 20 min azi !', maxlength:250, autocomplete:'off'});
  await dialog((box, close) => {
    const mesaj = h('p', { role:'status' }, 'Scrie „azi” sau „mâine”, ! pentru prioritate mare și # pentru categorie.');
    const adauga = act('btn acc','Adaugă',async () => {
      if (adauga.disabled) return;
      adauga.disabled = true;
      try { await MZAgenda.adauga(camp.value.trim()); if (box.isConnected) close(true); toast('Adăugat în Sarcini'); }
      catch (e) { mesaj.textContent = e.message; adauga.disabled = false; }
    });
    camp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); adauga.click(); } };
    box.append(h('h3',{},'Sarcină nouă'),camp,mesaj,linie('rand',adauga,act('btn','Renunță',()=>close(null))));
    requestAnimationFrame(() => camp.focus());
  });
}
function poatePereche(id) { return Object.hasOwn(APPS,id) && !APPS[id].hidden && !APPS[id].url; }
function pereche() {
  const ids = store(aziKey('pereche'));
  return Array.isArray(ids) && ids.length === 2 && ids.every(poatePereche) ? ids : ['notite','calculator'];
}
async function alegePereche() {
  const lista = Object.keys(APPS).filter(poatePereche).sort((a,b) => APPS[a].name.localeCompare(APPS[b].name,'ro'));
  const sel = pereche().map((id,i) => h('select',{class:'field','aria-label':i?'Dreapta':'Stânga'},
    ...lista.map(x => h('option',{value:x, selected:id === x},APPS[x].name))));
  const opt = await dialog((box, close) => box.append(h('h3',{},'Aplicații alăturate'),...sel,
    linie('rand',act('btn acc','Salvează',()=> {
      const ids = sel.map(x=>x.value);
      if (ids[0] === ids[1]) return toast('Alege două aplicații diferite.');
      close(ids);
    }),act('btn','Renunță',()=>close(null)))));
  if (opt) { store(aziKey('pereche'),opt); deseneazaAzi(true); }
}
function deschidePereche() {
  if (document.querySelector('#layers > *, .dialog')) return toast('Încheie mai întâi editarea curentă.');
  const ids = pereche();
  if (phone() || !ids.every(poatePereche)) return;
  if (!lat()) veziAzi(false);
  ids.forEach((id,i) => {
    // O fereastră deja deschisă își păstrează editorul și datele în lucru.
    let r = running.get(id);
    if (!r?.win || r.min) { winOpen(id); r = running.get(id); }
    if (r?.win) aseaza(r, i ? 'r' : 'l');
  });
}
function pornestePas(pas) {
  operatieAzi(async () => {
    const nou = (await MZAgenda.citeste(true)).pas;
    if (!nou?.acum || nou.t.id !== pas.t.id || nou.minute !== pas.minute || nou.t.titlu !== pas.t.titlu)
      throw Error('Planul s-a schimbat. Verifică propunerea.');
    if (!on || !unlocked || aziPanel.hidden) return;
    const timer = window.MZCeasTimer;
    if (!timer?.startLiber) throw Error('Temporizatorul nu este disponibil.');
    if (!timer.startLiber(nou.minute * 60000)) throw Error('Ai deja un temporizator în Ceas.');
    store(aziKey('interval'), { id:nou.t.id, end:prefs.ceasTm?.endAt });
    toast('Interval pornit · ' + nou.minute + ' min');
  });
}
function deseneazaAzi(force = false) {
  if (!aziCurent || aziPanel.hidden) return;
  const { pas, ore, zile, conflict, lucrari, restante } = aziCurent;
  const acum = Date.now(), activ = ore[0], inCurs = activ && activ.start <= acum;
  const timpul = Math.ceil((window.MZCeasTimer?.left() || 0)/60000);
  const interval = store(aziKey('interval'));
  const inLucru = timpul && interval?.end && interval.end === prefs.ceasTm?.endAt && lucrari.find(x=>x.t.id===interval.id);
  const semn = JSON.stringify([Math.floor(acum/60000), lucrari.slice(0,4), lucrari.length, restante, pas?.t,
    pas?.acum, pas && !pas.acum && pas.start, ore.slice(0,2), zile, conflict, timpul, phone(), ultimaBifa?.id, inLucru?.nume]);
  if (!force && semn === aziSemn) return;
  aziSemn = semn;
  const titlu = act('ba-link','Calendar',()=>deschideDinPanou('calendar'));
  const program = linie('program',linie('rand',titlu,act('ba-programare','+ Programare',programareAzi),act('ba-reload','↻',()=>actualizeazaAzi(true),'Actualizează agenda')));
  if (activ) {
    program.append(linie('ora',inCurs?'Acum':oraScurta(activ.start),
      h('small',{},inCurs ? 'până la ' + oraScurta(activ.end) : 'în ' + Math.ceil((activ.start-acum)/60000) + ' min')),
      linie('titlu',activ.titlu));
    if (activ.loc) program.append(linie('sub',activ.loc));
    if (ore[1]) program.append(linie('sub',oraScurta(ore[1].start) + ' · ' + ore[1].titlu));
  } else program.append(linie('titlu','Nicio întâlnire rămasă azi'));
  if (zile.length) program.append(linie('sub','Toată ziua · ' + zile.map(e=>e.titlu).join(', ')));
  if (conflict) program.append(linie('atentie','Suprapunere · ' + conflict.join(' / ')));
  const plan = linie('pas',linie('rand',h('strong',{},inLucru ? 'În lucru' : 'Următorul pas'),timpul ? act('ba-link','Ceas · '+timpul+' min',()=>deschideDinPanou('ceas')) : null));
  if (inLucru) {
    plan.append(linie('titlu',inLucru.nume),linie('sub','Până la ' + oraScurta(interval.end)));
    if (activ && activ.start < interval.end) plan.append(linie('atentie','O întâlnire se suprapune cu intervalul în lucru.'));
  } else if (pas) {
    const cand = pas.acum ? '' : 'De la ' + oraScurta(pas.start);
    plan.append(linie('titlu',pas.nume),linie('sub',[cand,pas.motiv].filter(Boolean).join(' · ')));
    const urm = ore.find(e=>e.start>=pas.end);
    if (urm) plan.append(linie('sub','Până la ' + oraScurta(pas.end) + ' · ' + Math.floor((urm.start-pas.end)/60000) + ' min rezervă'));
    if (pas.acum && !timpul) plan.append(act('ba-start','▶  Începe · '+pas.minute+' min',()=>pornestePas(pas)));
    else if (!pas.acum) plan.append(linie('sub',pas.minute+' min disponibile după întâlniri'));
  } else {
    plan.append(linie('titlu',lucrari.length ? 'Nu mai încape un interval azi.' : 'Nu ai sarcini active.'));
    if (!lucrari.length) plan.append(linie('sub','Adaugă o sarcină cu durată, de exemplu „Raport 15 min azi !”.'));
    else if (aziCurent.liberAcum > 0) plan.append(linie('sub','Acum ai '+aziCurent.liberAcum+' min libere.'));
  }
  const sar = linie('lista',linie('rand',act('ba-link','Sarcini · '+lucrari.length,()=>deschideDinPanou('sarcini')),
    act('ba-add','+ Adaugă',scrieSarcina)));
  if (ultimaBifa) {
    const t = ultimaBifa;
    sar.append(linie('rand',linie('sub','Finalizată · '+t.titlu),act('ba-undo','Anulează',()=>operatieAzi(async()=>{
      await MZAgenda.bifeaza(t,false); ultimaBifa = null;
    }))));
  }
  if (restante) sar.append(linie('sub',restante === 1 ? '1 restantă' : restante+' restante'));
  const top = lucrari.slice(0,3);
  const ales = inLucru || pas;
  if (ales && !top.some(x=>x.t.id===ales.t.id)) top[2] = ales;
  for (const {t,minute,nume} of top) {
    const b = act('ba-bifa','',()=>operatieAzi(async()=>{
      await MZAgenda.bifeaza(t,true);
      if (on && unlocked && !aziPanel.hidden) ultimaBifa = {...t,gata:true};
    }),'Finalizează: '+t.titlu);
    sar.append(linie('task',b,act('ba-nume',nume,()=>deschideDinPanou('sarcini'),t.titlu),h('small',{},minute+' min')));
  }
  const cap = linie('cap',h('h2',{},'azi'),act('ba-close','×',()=>veziAzi(false,true),'Ascunde planul zilei'));
  const continut = [cap,program,plan];
  if (!phone() && pereche().every(poatePereche)) continut.push(linie('pereche',
    act('ba-duo',pereche().map(id=>APPS[id].name).join(' + '),deschidePereche,'Deschide alăturat'),
    act('ba-edit','Schimbă',alegePereche)));
  continut.push(sar);
  const y = aziPanel.scrollTop;
  const tinta = aziPanel.contains(document.activeElement) && document.activeElement.getAttribute('aria-label');
  aziPanel.replaceChildren(...continut); aziPanel.scrollTop = y;
  if (tinta) [...aziPanel.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===tinta)?.focus({preventScroll:true});
}
window.addEventListener('mz-agenda', () => { if (!aziBusy) actualizeazaAzi(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizeazaAzi(true); });

let sysEl, clockEl, dateEl, bellEl, badgeEl, startBtn, searchIn, appsBox;
function buildTask() {
  startBtn = h('button', { class: 'bz-startbtn', 'aria-label': 'start', title: 'Start', html: ic('home', ''), onclick: () => (startOpen ? closeStart() : openStart()) });
  searchIn = h('input', { class: 'bz-sin', 'aria-label': 'Caută aplicații și fișiere', type: 'search', placeholder: 'caută aplicații și fișiere', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
  const sb = h('div', { class: 'bz-search' }, h('span', { class: 'bz-sic', html: ic('search', ''), onclick: () => { if (phone()) { openStart(); setTimeout(() => spSearch?.focus(), 250); } else searchIn.focus(); } }), searchIn);
  appsBox = el$('div', 'bz-apps');
  sysEl = h('div', { class: 'bz-sys', title: 'procesor și memorie' },
    h('div', {}, h('span', {}, 'cpu'), h('b', {}, h('i'))), h('div', {}, h('span', {}, 'mem'), h('b', {}, h('i'))));
  bellEl = h('button', { class: 'bz-bell', 'aria-label': 'notificări', title: 'Notificări', html: ic('bell', ''), onclick: toggleCenter });
  badgeEl = el$('span', 'bz-badge'); bellEl.append(badgeEl);
  clockEl = el$('b', ''); dateEl = el$('span', '');
  appsBox.addEventListener('wheel', e => {
    if (e.deltaY && !e.deltaX && appsBox.scrollWidth > appsBox.clientWidth) {
      e.preventDefault(); appsBox.scrollLeft += e.deltaY;
    }
  }, {passive:false});
  const clk = h('button', { class: 'bz-clock', title: 'Notificări și ceas', onclick: toggleCenter }, clockEl, dateEl);
  const sliver = h('button', { class: 'bz-sliver', 'aria-label': 'arată desktopul', title: 'Arată desktopul', onclick: showDesktop });
  task.append(startBtn, sb, appsBox, h('div', { class: 'bz-tray' }, sysEl, aziBtn, bellEl, clk), sliver);
  searchIn.addEventListener('focus', () => { if (searchIn.value) openSearch(); });
  searchIn.addEventListener('input', () => { openSearch(); clearTimeout(srT); srT = setTimeout(runSearch, 220); });
  searchIn.addEventListener('keydown', e => {
    if (e.key === 'Escape') { searchIn.value = ''; closeSearch(); searchIn.blur(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); srMove(e.key === 'ArrowDown' ? 1 : -1); }
    if (e.key === 'Enter') { e.preventDefault(); const it = srRows[srIdx]; if (it) it.run(); }
  });
  tickTask(); setInterval(tickTask, 4000);
}
const toggleCenter = () => { const c = $('#center'); if (c) c.click(); else openCenter(); };
let lastMin = -1;
function tickTask() {
  const d = new Date(); if (d.getMinutes() === lastMin && clockEl.textContent) return; lastMin = d.getMinutes();
  ora.textContent = hm(d); zi.textContent = formatZi.format(d);
  clockEl.textContent = hm(d); dateEl.textContent = `${d.getDate()} ${LUNI[d.getMonth()].slice(0, 3)}.`;
}
function updBadge() { const n = notes.length; badgeEl.textContent = n > 9 ? '9+' : n || ''; badgeEl.classList.toggle('on', n > 0); }
function renderTask() {
  if (!appsBox) return;
  const deschise = [...running.keys()].filter(id => running.get(id).win);
  const ids = [...new Set([...fixate.filter(id => Object.hasOwn(APPS, id) && !APPS[id].hidden), ...deschise])];
  for (const [id, b] of [...taskBtns]) if (!ids.includes(id)) { b.remove(); taskBtns.delete(id); }
  for (const id of ids) {
    if (taskBtns.has(id)) continue;
    const app = APPS[id] || running.get(id).app;
    const b = h('button', { class: 'bz-tbtn', title: app.name, 'data-id': id, 'aria-label': app.name, onclick: () => running.get(id)?.win ? taskClick(running.get(id)) : openApp(id), onauxclick: e => { if (e.button === 1 && running.get(id)?.win) quit(running.get(id)); } },
      h('span', { class: 'bz-ti', style: app.color ? { background: app.color } : null, html: ic(app.icon, '') }), el$('span', 'bz-tn', app.name.toLowerCase()));
    longPress(b, e => { const rr = running.get(id); if (!rr?.win) return openMenu(e.clientX, e.clientY, [pinItem(id)]); const x = e.clientX ?? b.getBoundingClientRect().left, y = e.clientY ?? b.getBoundingClientRect().top; taskMenu(rr, x, y); });
    b.addEventListener('contextmenu', e => e.stopPropagation());
    appsBox.append(b); taskBtns.set(id, b);
    if (!reduce) b.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: EASE });
  }
  ids.forEach((id, i) => {
    const b = taskBtns.get(id);
    if (appsBox.children[i] !== b) appsBox.insertBefore(b, appsBox.children[i] || null);
  });
  updTask();
}
function pinItem(id) {
  const has = fixate.includes(id);
  return { label: has ? 'Desprinde din bară' : 'Fixează în bară', run() {
    fixate = has ? fixate.filter(x => x !== id) : [...fixate, id];
    store('pins', fixate); renderTask(); if (startOpen) quickGrid();
  } };
}
function aseaza(r, parte) {
  if (r.min) winOpen(r.app.id);
  focus(r);
  flip(r.win, () => { r.max = false; r.snap = parte; setState(r); });
  fireResize();
}
function taskMenu(r, x, y) {
  const m = openMenu(x, y, [
    pinItem(r.app.id),
    !phone() && { label: 'Jumătatea stângă', run: () => aseaza(r, 'l') },
    !phone() && { label: 'Jumătatea dreaptă', run: () => aseaza(r, 'r') },
    { label: 'Închide', run: () => quit(r) },
    r.min || current !== r ? { label: 'Restaurează', run: () => winOpen(r.app.id) } : { label: 'Minimizează', run: () => minimize(r) },
    phone() ? null : { label: r.max ? 'Restaurează dimensiunea' : 'Mărește', run: () => { winOpen(r.app.id); toggleMax(r); } },
  ]);
  const tr = task.getBoundingClientRect(), mr = m.getBoundingClientRect(); m.style.top = Math.max(4, Math.round(tr.top - D.getBoundingClientRect().top - mr.height - 2)) + 'px';
}
function taskClick(r) {
  if (!r) return;
  if (r.min) return winOpen(r.app.id);
  if (current === r) minimize(r); else { focus(r); }
}
function updTask() {
  for (const [id, b] of taskBtns) { const r = running.get(id); b.classList.toggle('inchis', !r?.win); b.classList.toggle('act', !!r && current === r && !r.min); b.classList.toggle('mn', !!r && !!r.min); }
  const activ = taskBtns.get(current?.app.id);
  if (activ && !current.min && !startOpen && appsBox.scrollWidth > appsBox.clientWidth) activ.scrollIntoView({block:'nearest',inline:'nearest'});
  startBtn?.classList.toggle('act', startOpen);
  if (badgeEl) updBadge();
}
async function sysTick() {
  if (!on || !unlocked || document.hidden || !sysEl || getComputedStyle(sysEl).display === 'none') return;
  try {
    const s = await api('/sys'); const mem = s.mem?.total ? 1 - s.mem.avail / s.mem.total : 0;
    const set = (i, v, txt) => { const d = sysEl.children[i]; d.querySelector('i').style.transform = `scaleX(${Math.max(.02, Math.min(1, v))})`; d.querySelector('b').classList.toggle('hot', v > .85); d.title = txt; };
    set(0, (s.cpu || 0) / 100, `procesor ${s.cpu}% · ${s.cores} nuclee`);
    set(1, mem, `memorie ${Math.round(mem * 100)}% din ${size(s.mem.total)}`);
    sysEl.title = `procesor ${s.cpu}% · memorie ${Math.round(mem * 100)}%`;
  } catch { /* fără indicator */ }
}
setInterval(sysTick, 10000);

// ============================================================ căutare din bara de activități
let srEl = null, srOpen = false, srT = 0, srRows = [], srIdx = 0, srSeq = 0;
function openSearch() {
  if (!srEl) { srEl = el$('div', 'bz-sr'); srEl.addEventListener('pointerdown', e => e.preventDefault()); D.append(srEl); }
  if (!srOpen) { srOpen = true; closeStart(); closeMenu(); srEl.classList.add('open'); }
  positionSr(); runSearch(true);
}
function positionSr() { if (!srEl) return; const b = searchIn.closest('.bz-search').getBoundingClientRect(), d = D.getBoundingClientRect(); srEl.style.left = Math.max(0, Math.min(b.left - d.left, d.width - srEl.offsetWidth)) + 'px'; }
function closeSearch() { if (!srOpen) return; srOpen = false; srEl.classList.remove('open'); }
function srMove(dir) { if (!srRows.length) return; srIdx = (srIdx + dir + srRows.length) % srRows.length; srPaint(); }
function srPaint() { srEl.querySelectorAll('.bz-sr-row').forEach((e, i) => e.classList.toggle('sel', i === srIdx)); srEl.querySelector('.bz-sr-row.sel')?.scrollIntoView({ block: 'nearest' }); }
async function runSearch(quick) {
  const v = searchIn.value.trim(), lo = v.toLowerCase(), my = ++srSeq;
  srEl.innerHTML = ''; srRows = []; srIdx = 0;
  const add = (icoHtml, color, t1, t2, run) => {
    const row = h('button', { class: 'bz-sr-row', onclick: () => { closeSearch(); searchIn.blur(); run(); } },
      h('span', { class: 'sq', style: color ? { background: color } : null, html: icoHtml }), h('span', { class: 'tx' }, el$('div', 't1', t1), t2 ? el$('div', 't2', t2) : null));
    srEl.append(row); srRows.push({ run: () => { closeSearch(); searchIn.blur(); run(); } });
  };
  if (!v) { srEl.append(el$('div', 'bz-sr-h', 'scrie ca să cauți în aplicații și fișiere')); return; }
  const apps = Object.values(APPS).filter(a => !a.hidden && (a.name.toLowerCase().includes(lo) || a.id.includes(lo))).slice(0, 7);
  if (apps.length) srEl.append(el$('div', 'bz-sr-h', 'aplicații'));
  for (const a of apps) add(ic(a.icon, ''), a.color, a.name.toLowerCase(), '', () => openApp(a.id));
  srEl.append(el$('div', 'bz-sr-h', 'web'));
  add(ic('globe', ''), '#1ba1e2', `caută „${v}” pe web`, 'în browser', () => openApp('browser', 'https://duckduckgo.com/?q=' + encodeURIComponent(v)));
  srPaint(); positionSr();
  if (v.length < 2) return;
  const res = await api('/search?q=' + encodeURIComponent(v)).catch(() => ({ items: [] }));
  if (my !== srSeq || !srOpen) return;
  const its = res.items.slice(0, 14);
  if (its.length) {
    // fișierele se pun înaintea căutării pe web
    const webRow = srEl.querySelectorAll('.bz-sr-row')[apps.length], webH = [...srEl.querySelectorAll('.bz-sr-h')].pop();
    const wr = srRows.pop(), frag = document.createDocumentFragment();
    frag.append(el$('div', 'bz-sr-h', 'fișiere'));
    const rows = [];
    for (const it of its) {
      const k = it.dir ? 'dir' : kindOf(it.name, it.mime);
      const row = h('button', { class: 'bz-sr-row', onclick: () => { closeSearch(); searchIn.blur(); openPath(it); } },
        h('span', { class: 'sq', style: { background: kindColor[k] || '' }, html: ic(it.dir ? 'folder' : kindIcon(k), '') }), h('span', { class: 'tx' }, el$('div', 't1', it.name), el$('div', 't2', parentOf(it.path))));
      frag.append(row); rows.push({ run: () => { closeSearch(); searchIn.blur(); openPath(it); } });
    }
    webH.before(frag); srRows.splice(apps.length, 0, ...rows); srRows.push(wr);
    void webRow; srPaint();
  }
}
function openPath(it) { if (it.dir) openApp('fisiere', it.path); else openFile(it.path, it); }

// ============================================================ panoul Start (plăcile vii + lista aplicațiilor)
let startOpen = false, startBuilt = false, closeT = 0, spFlip = 0, tilesBox, listBox, spSearch;
const marks = {};
let shortcuts, switcher, liveMode = store('live') === true;
function quickGrid() {
  shortcuts.replaceChildren();
  const added = new Set();
  function group(title, ids) {
    const grid = el$('div', 'bz-grid');
    for (const id of ids) {
      const app = APPS[id];
      if (!app || app.hidden || added.has(id) || !Object.hasOwn(APPS,id)) continue;
      const b = h('button', { title:app.name, onclick: () => { closeStart(); openApp(id); } },
        h('span', { class:'bz-ti', style:app.color ? {background:app.color} : null, html:ic(app.icon,'') }),
        el$('span','bz-grid-name',app.name));
      longPress(b, e => openMenu(e.clientX, e.clientY, [pinItem(id)]));
      grid.append(b); added.add(id);
    }
    if (grid.childElementCount) shortcuts.append(el$('h3','bz-sp-h',title),grid);
  }
  group('Fixate',fixate);
  let recent;
  try { recent = JSON.parse(localStorage.getItem('mozaic-recent')); } catch {}
  if (Array.isArray(recent)) group('Recente',recent);
  group('Instrumente',['ceas','vremea','calendar','camera','harti','browser','voce','calculator','notite','fisiere','setari']);
}
function viewStart() {
  const filtering = !!spSearch.value.trim();
  startEl.classList.toggle('cauta', filtering);
  startEl.classList.toggle('live-mode', liveMode);
  switcher.textContent = liveMode ? 'Acces rapid' : 'Plăci live';
  clearInterval(spFlip);
  if (!liveMode || filtering) return;
  const tiles = $('#tiles');
  if (!tilesBox.contains(tiles)) {
    marks.t = document.createComment('tiles');
    tiles.before(marks.t); tilesBox.append(tiles);
  }
  refreshLive();
  if (!reduce) spFlip = setInterval(() => {
    if (document.hidden) return;
    const ids = Object.keys(live).filter(id => live[id].hasBack && live[id].tile.isConnected);
    if (ids.length) live[ids[Math.floor(Math.random()*ids.length)]].tile.classList.toggle('flip');
  }, 3000);
}
function buildStartPanel() {
  startBuilt = true;
  tilesBox = el$('div', 'bz-sp-tiles'); listBox = el$('div', 'bz-sp-list');
  spSearch = h('input', { class: 'bz-sp-q', 'aria-label': 'Caută în aplicații', type: 'search', placeholder: 'caută în aplicații', autocomplete: 'off', spellcheck: 'false' });
  spSearch.addEventListener('input', () => { filterApps(); viewStart(); });
  spSearch.addEventListener('keydown', e => { if (e.key === 'Enter') { const r = [...$('#applist').querySelectorAll('.app-row')].find(x => x.style.display !== 'none'); if (r) r.click(); } });
  const foot = el$('div', 'bz-sp-foot',
    h('button', { onclick: () => { closeStart(); openApp('setari'); } }, h('span', { html: ic('gear', '') }), 'setări'),
    h('button', { onclick: () => { closeStart(); minimizeAll(); lockScreen(false); } }, h('span', { html: ic('lock', '') }), 'blochează'),
    h('button', { onclick: () => { closeStart(); setMode(false); } }, h('span', { html: ic('monitor', '') }), 'oprește birou'));
  const head = el$('div', 'bz-sp-h', 'Aplicații');
  listBox.append(head, spSearch);
  shortcuts = el$('div', 'bz-rapid');
  switcher = h('button', { class: 'bz-switch', onclick: () => {
    liveMode = !liveMode; store('live', liveMode); viewStart();
  } });
  tilesBox.append(switcher, shortcuts);
  const box = el$('div', 'bz-sp-box', el$('div', 'bz-sp-cols', listBox, tilesBox), foot);
  startEl.append(box);
  startEl.addEventListener('click', e => { if (e.target.closest('.tile, .app-row')) setTimeout(closeStart, 0); });
  startEl.addEventListener('pointerdown', e => e.stopPropagation(), false);
}
function filterApps() {
  const simplifica = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const q = simplifica(spSearch.value.trim()), list = $('#applist');
  let letter = null, any = false;
  for (const c of [...list.children]) {
    if (c.classList.contains('letter')) { if (letter) letter.style.display = any ? '' : 'none'; letter = c; any = false; continue; }
    const ok = !q || simplifica(c.textContent).includes(q); c.style.display = ok ? '' : 'none'; if (ok) any = true;
  }
  if (letter) letter.style.display = any ? '' : 'none';
  list.scrollTop = 0;
  listBox.classList.toggle('fara-rezultate', !!q && ![...list.querySelectorAll('.app-row')].some(c => c.style.display !== 'none'));
}
function layoutStart() {
  if (!startBuilt) return;
  const W = D.clientWidth;
  if (phone()) { const u = Math.floor((W - 26 - 3 * 6) / 4); startEl.style.setProperty('--u', u + 'px'); startEl.style.setProperty('--bc', 4); }
  else { startEl.style.setProperty('--u', Math.min(74, Math.floor((W - 356) / 6)) + 'px'); startEl.style.setProperty('--bc', 6); }
}
function openStart() {
  if (startOpen || !on || !unlocked) return;
  if (!lat() && !aziPanel.hidden) veziAzi(false);
  if (!startBuilt) buildStartPanel();
  clearTimeout(closeT); closeMenu(); closeSearch();
  startOpen = true; bz.classList.add('start-vizibil');
  const list = $('#applist');
  if (!listBox.contains(list)) { marks.l = document.createComment('list'); list.before(marks.l); listBox.append(list); }
  if (spSearch.value) { spSearch.value = ''; filterApps(); }
  layoutStart(); quickGrid();
  startEl.classList.remove('bye'); startEl.classList.add('open');
  viewStart(); updTask();
  list.scrollTop = 0;
  startEl.querySelector('.bz-sp-cols').scrollTop = 0; tilesBox.scrollTop = 0;
  if (!phone()) setTimeout(() => { if (startOpen) spSearch.focus(); }, 80);
  // Panoul are deja o singură animație, evităm câte una pentru fiecare placă.
}
function restoreStart() {
  if (spSearch.value) { spSearch.value = ''; filterApps(); }
  if (marks.t?.parentNode) { marks.t.replaceWith($('#tiles')); marks.t = null; }
  if (marks.l?.parentNode) { marks.l.replaceWith($('#applist')); marks.l = null; }
}
function closeStart(instant) {
  if (!startOpen) {
    if (instant && startBuilt) { clearTimeout(closeT); startEl.classList.remove('open','bye'); restoreStart(); }
    return;
  }
  startOpen = false; bz.classList.remove('start-vizibil'); clearInterval(spFlip); updTask();
  startEl.classList.add('bye');
  clearTimeout(closeT);
  const fin = () => { if (startOpen) return; startEl.classList.remove('open', 'bye'); restoreStart(); };
  if (instant || reduce) fin(); else closeT = setTimeout(fin, 160);
}

// ============================================================ DESKTOP: iconițe din /Desktop
const DK = { items: [], byName: new Map(), cells: {}, sel: new Set(), sort: 'name', sig: '', icons: new Map(), clip: null, anchor: null, pend: null, g: { cols: 1, rows: 1, cw: 98, ch: 106, is: 52, px: 10, py: 36 }, cfgSig: '', dirty: false, saveT: 0, loading: false };
const sortKey = { name: (a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, 'ro', { sensitivity: 'base', numeric: true }),
  date: (a, b) => (b.mtime - a.mtime) || a.name.localeCompare(b.name, 'ro'),
  type: (a, b) => (b.dir - a.dir) || (extOf(a.name).localeCompare(extOf(b.name))) || a.name.localeCompare(b.name, 'ro') };
const extOf = n => (n.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
const full = n => DESK + '/' + n;
const sortedItems = () => [...DK.items].sort(sortKey[DK.sort] || sortKey.name);
function metrics() {
  const W = wins.clientWidth || innerWidth, H = wins.clientHeight || innerHeight - BAR, ph = phone();
  const cw = ph ? Math.floor(W / 4) : 98, ch = ph ? 114 : 106, px = ph ? 0 : 10, py = TOP + 8;
  Object.assign(DK.g, { W, H, cw, ch, px, py, is: ph ? 60 : 52, cols: Math.max(1, Math.floor((W - px * 2) / cw)), rows: Math.max(1, Math.floor((H - py - 8) / ch)) });
  desk.style.setProperty('--cw', cw + 'px'); desk.style.setProperty('--ch', ch + 'px'); desk.style.setProperty('--is', DK.g.is + 'px');
}
const cellXY = c => ({ x: DK.g.px + c[0] * DK.g.cw, y: DK.g.py + c[1] * DK.g.ch });
function layoutIcons(settle) {
  metrics();
  const g = DK.g, occ = new Map(), eff = {}, rest = [];
  for (const it of sortedItems()) {
    const c = DK.cells[it.name];
    if (c && c[0] >= 0 && c[1] >= 0 && c[0] < g.cols && c[1] < g.rows && !occ.has(c[0] + ',' + c[1])) { occ.set(c[0] + ',' + c[1], it.name); eff[it.name] = c; } else rest.push(it.name);
  }
  const free = () => { for (let c = 0; ; c++) for (let r = 0; r < g.rows; r++) if (!occ.has(c + ',' + r)) return [c, r]; };
  for (const n of rest) {
    let c = null;
    if (DK.pend && DK.pend.name === n && DK.pend.c[0] < g.cols && DK.pend.c[1] < g.rows && !occ.has(DK.pend.c + '')) c = DK.pend.c;
    if (!c) c = free();
    occ.set(c[0] + ',' + c[1], n); eff[n] = c;
    if (!DK.cells[n]) { DK.cells[n] = c; DK.dirty = true; }
  }
  if (DK.pend && eff[DK.pend.name]) DK.pend = null;
  DK.eff = eff;
  for (const [n, el] of DK.icons) {
    const c = eff[n]; if (!c) continue; const p = cellXY(c);
    if (settle) el.classList.add('settle');
    el.style.transform = `translate(${p.x}px, ${p.y}px)`; el._x = p.x; el._y = p.y;
  }
  // Ceasul cedează locul fișierelor, fără deplasarea pozițiilor salvate.
  const decalaj = phone() && DK.icons.size > 0;
  const centru = (g.W + (decalaj ? g.cw : 0)) / 2, lat = Math.min(205, g.W * .31);
  cadran.style.left = centru + 'px';
  const ocupat = [...DK.icons.values()].some(el => Math.abs(el._x + g.cw / 2 - centru) < lat + g.is / 2 &&
    el._y < g.H * .24 + 85 && el._y + g.ch > g.H * .24 - 85);
  cadran.hidden = !ceas || ocupat;
  if (settle) setTimeout(() => DK.icons.forEach(e => e.classList.remove('settle')), 220);
  if (DK.dirty) saveCfg();
}
function nearestFree(c, taken) {
  const g = DK.g;
  for (let d = 0; d < 80; d++) for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
    const x = c[0] + dx, y = c[1] + dy;
    if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) continue;
    if (!taken.has(x + ',' + y)) return [x, y];
  }
  return [0, 0];
}
function iconFor(it) {
  const k = it.dir ? 'dir' : kindOf(it.name, it.mime);
  const ico = el$('span', 'bz-ico'); ico.dataset.kind = k; ico.style.background = kindColor[k] || '';
  if (k === 'image' && it.size < 12e6) { ico.classList.add('thumb'); ico.append(h('img', { src: fileUrl(full(it.name)) + '&m=' + Math.round(it.mtime), loading: 'lazy', decoding: 'async', alt: '', draggable: 'false' })); }
  else ico.innerHTML = ic(it.dir ? 'folder' : kindIcon(k), '');
  return ico;
}
function applyItems(items) {
  DK.items = items; DK.byName = new Map(items.map(i => [i.name, i]));
  for (const [n, el] of [...DK.icons]) if (!DK.byName.has(n)) { el.remove(); DK.icons.delete(n); DK.sel.delete(n); }
  for (const it of items) {
    let el = DK.icons.get(it.name);
    const sig = it.size + ':' + it.mtime;
    if (el && el._sig === sig) continue;
    const nel = h('div', { class: 'bz-ic' + (it.dir ? ' dir' : ''), 'data-n': it.name, title: it.name }, iconFor(it), el$('span', 'bz-nm', it.name));
    nel._sig = sig;
    if (el) { nel.style.transform = el.style.transform; nel._x = el._x; nel._y = el._y; nel.className = el.className; el.replaceWith(nel); }
    else { desk.append(nel); nel.classList.add('new'); setTimeout(() => nel.classList.remove('new'), 400); }
    DK.icons.set(it.name, nel);
  }
  for (const n of Object.keys(DK.cells)) if (!DK.byName.has(n)) { delete DK.cells[n]; DK.dirty = true; }
  layoutIcons(); updSel();
}
async function loadCfg() {
  try {
    const r = await fetch(fileUrl(CFG) + '&t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const txt = await r.text(); if (txt === DK.cfgSig || DK.dirty) return;
    DK.cfgSig = txt; const j = JSON.parse(txt);
    DK.cells = j.pos && typeof j.pos === 'object' ? j.pos : {}; if (['name', 'date', 'type'].includes(j.sort)) DK.sort = j.sort;
  } catch { /* fără configurare încă */ }
}
function saveCfg() {
  DK.dirty = true; clearTimeout(DK.saveT);
  DK.saveT = setTimeout(async () => {
    const txt = JSON.stringify({ v: 1, sort: DK.sort, pos: DK.cells }); DK.dirty = false; DK.cfgSig = txt;
    try { await api('/file?path=' + encodeURIComponent(CFG), { method: 'PUT', body: txt }); } catch { DK.dirty = true; }
  }, 400);
}
let ensured = false;
function refreshDesk(force) {
  if (!force && DK.loading) return DK.p;
  DK.p = (DK.p || Promise.resolve()).then(() => doRefresh(force));
  return DK.p;
}
async function doRefresh(force) {
  if (!on || !unlocked) return; DK.loading = true;
  try {
    if (!ensured) { await api('/mkdir', { json: { path: DESK } }); ensured = true; }
    await loadCfg();
    const r = await api('/ls?path=' + encodeURIComponent(DESK));
    const sig = JSON.stringify(r.items.map(i => [i.name, i.dir, i.size, i.mtime]));
    if (force || sig !== DK.sig) { DK.sig = sig; if (!drag && !renaming) applyItems(r.items); else DK.sig = ''; }
  } catch (e) { if (force) toast(e.message); }
  DK.loading = false;
}
setInterval(() => { if (on && unlocked && !document.hidden) refreshDesk(); }, 10000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && on && unlocked) refreshDesk(); });

function updSel() { for (const [n, el] of DK.icons) el.classList.toggle('sel', DK.sel.has(n)); }
const selNames = () => sortedItems().map(i => i.name).filter(n => DK.sel.has(n));
const selectOnly = n => { DK.sel = new Set(n ? [n] : []); DK.anchor = n; updSel(); };

// ---------- trage, lasou, deschidere
let drag = null, lasso = null, lastClick = { n: '', t: 0 }, renaming = null;
desk.addEventListener('pointerdown', e => {
  if (e.target.closest('.bz-ren')) return;
  closeMenu(); closeStart(); closeSearch(); searchIn?.blur();
  if (current) blurAll();
  if (e.button === 2) return;
  const ic0 = e.target.closest('.bz-ic');
  if (ic0) iconDown(e, ic0); else lassoDown(e);
});
function iconDown(e, ic0) {
  const n = ic0.dataset.n;
  if (e.ctrlKey || e.metaKey) { DK.sel.has(n) ? DK.sel.delete(n) : DK.sel.add(n); DK.anchor = n; updSel(); return; }
  if (e.shiftKey && DK.anchor) {
    const names = sortedItems().map(i => i.name), a = names.indexOf(DK.anchor), b = names.indexOf(n);
    DK.sel = new Set(names.slice(Math.min(a, b), Math.max(a, b) + 1)); updSel(); return;
  }
  const was = DK.sel.has(n);
  if (!was) { DK.sel = new Set([n]); DK.anchor = n; updSel(); }
  drag = { n, x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType !== 'mouse', was, ids: [...DK.sel], lp: 0, id: e.pointerId };
  if (drag.touch) { const d = drag; d.lp = setTimeout(() => { d.lp = 0; d.done = true; iconMenu(d.x, d.y); }, 520); }
}
function lassoDown(e) {
  const add = e.ctrlKey || e.metaKey || e.shiftKey;
  if (!add) { DK.sel.clear(); DK.anchor = null; updSel(); }
  lasso = { x: e.clientX, y: e.clientY, base: new Set(DK.sel), rects: [...DK.icons].map(([n, el]) => { const r = el.getBoundingClientRect(); return [n, { l: r.left + 10, t: r.top + 6, r: r.right - 10, b: r.bottom - 10 }]; }), moved: false, touch: e.pointerType !== 'mouse', lp: 0 };
  if (lasso.touch) { const l = lasso; l.lp = setTimeout(() => { l.lp = 0; l.done = true; deskMenu(l.x, l.y); }, 520); }
}
addEventListener('pointermove', e => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < (drag.touch ? 9 : 5) || drag.done) return;
      drag.moved = true; clearTimeout(drag.lp); desk.classList.add('dragging');
      drag.els = drag.ids.map(n => DK.icons.get(n)).filter(Boolean); drag.els.forEach(el => el.classList.add('drag'));
      drag.folders = [...DK.icons].filter(([n, el]) => el.classList.contains('dir') && !drag.ids.includes(n)).map(([n, el]) => [n, el, el.getBoundingClientRect()]);
    }
    for (const el of drag.els) el.style.transform = `translate(${el._x + dx}px, ${el._y + dy}px)`;
    const over = drag.folders.find(([, , r]) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
    if (drag.over !== (over && over[0])) { drag.folders.forEach(([, el]) => el.classList.remove('drop')); drag.over = over && over[0]; over?.[1].classList.add('drop'); }
  } else if (lasso) {
    const dx = e.clientX - lasso.x, dy = e.clientY - lasso.y;
    if (!lasso.moved) { if (Math.hypot(dx, dy) < 5 || lasso.done) return; lasso.moved = true; clearTimeout(lasso.lp); desk.append(lassoEl); lassoEl.style.display = 'block'; }
    const l = Math.min(e.clientX, lasso.x), t = Math.min(e.clientY, lasso.y), w = Math.abs(dx), hh = Math.abs(dy);
    lassoEl.style.transform = `translate(${l}px, ${t}px)`; lassoEl.style.width = w + 'px'; lassoEl.style.height = hh + 'px';
    const s = new Set(lasso.base);
    for (const [n, r] of lasso.rects) if (r.l < l + w && r.r > l && r.t < t + hh && r.b > t) s.add(n);
    DK.sel = s; updSel();
  }
});
addEventListener('pointerup', e => {
  if (drag) {
    const d = drag; drag = null; clearTimeout(d.lp); desk.classList.remove('dragging');
    if (d.moved) { d.els.forEach(el => el.classList.remove('drag')); d.folders.forEach(([, el]) => el.classList.remove('drop')); dropIcons(d, e); return; }
    if (d.done) return;
    if (d.was && d.ids.length > 1 && !e.ctrlKey) selectOnly(d.n);
    if (d.touch) { if (e.target.closest?.('.bz-ic')) openItem(d.n); return; }
    const now = Date.now();
    if (lastClick.n === d.n && now - lastClick.t < 450) { lastClick = { n: '', t: 0 }; openItem(d.n); } else lastClick = { n: d.n, t: now };
  } else if (lasso) { clearTimeout(lasso.lp); lassoEl.style.display = 'none'; lasso = null; }
});
addEventListener('pointercancel', () => { if (drag) { clearTimeout(drag.lp); drag.els?.forEach(el => el.classList.remove('drag')); desk.classList.remove('dragging'); layoutIcons(true); drag = null; } if (lasso) { lassoEl.style.display = 'none'; lasso = null; } });
function dropIcons(d, e) {
  const dx = e.clientX - d.x, dy = e.clientY - d.y, g = DK.g;
  if (d.over) { moveInto(d.ids, d.over); return; }
  // în grilă: aceeași deplasare pentru toate, evitând ciocnirile
  let sx = Math.round(dx / g.cw), sy = Math.round(dy / g.ch);
  const base = d.ids.map(n => DK.eff[n]).filter(Boolean);
  if (!base.length) return layoutIcons(true);
  sx = Math.max(-Math.min(...base.map(c => c[0])), Math.min(sx, g.cols - 1 - Math.max(...base.map(c => c[0]))));
  sy = Math.max(-Math.min(...base.map(c => c[1])), Math.min(sy, g.rows - 1 - Math.max(...base.map(c => c[1]))));
  const taken = new Set(Object.entries(DK.eff).filter(([n]) => !d.ids.includes(n)).map(([, c]) => c[0] + ',' + c[1]));
  for (const n of d.ids) {
    const c = DK.eff[n]; if (!c) continue;
    const t = nearestFree([c[0] + sx, c[1] + sy], taken); taken.add(t[0] + ',' + t[1]); DK.cells[n] = t;
  }
  saveCfg(); layoutIcons(true);
}
async function moveInto(names, folder) {
  let ok = 0;
  for (const n of names) {
    try { await api('/rename', { json: { from: full(n), to: full(folder) + '/' + n } }); ok++; delete DK.cells[n]; } catch (e) { toast(`${n}: ${e.message}`); }
  }
  if (ok) { toast(ok === 1 ? 'mutat în dosar' : `${ok} elemente mutate în dosar`); saveCfg(); }
  DK.sel.clear(); layoutIcons(true); await refreshDesk(true);
}
function openItem(n) {
  const it = DK.byName.get(n); if (!it) return;
  if (it.dir) openApp('fisiere', full(n)); else openFile(full(n), it);
}
const openSel = () => { const l = selNames(); if (l.length > 8) return toast('prea multe elemente deodată'); l.forEach(openItem); };

// ---------- meniuri
function cellAt(x, y) { const r = desk.getBoundingClientRect(), g = DK.g; return [Math.max(0, Math.min(g.cols - 1, Math.floor((x - r.left - g.px) / g.cw))), Math.max(0, Math.min(g.rows - 1, Math.floor((y - r.top - g.py) / g.ch)))]; }
desk.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (Date.now() - menuT < 800) return;
  const ic0 = e.target.closest('.bz-ic');
  if (ic0) { if (!DK.sel.has(ic0.dataset.n)) selectOnly(ic0.dataset.n); iconMenu(e.clientX, e.clientY); }
  else { selectOnly(null); deskMenu(e.clientX, e.clientY); }
});
function iconMenu(x, y) {
  const l = selNames(); if (!l.length) return;
  const one = l.length === 1 ? DK.byName.get(l[0]) : null;
  menuAnchor = null;
  openMenu(x, y, [
    { label: 'Deschide', kbd: 'Enter', run: openSel },
    one && !one.dir ? { label: 'Descarcă', run: () => { location.href = fileUrl(full(one.name), true); } } : null,
    '-',
    { label: 'Copiază', kbd: 'Ctrl+C', run: () => setClip('copy') },
    { label: 'Taie', kbd: 'Ctrl+X', run: () => setClip('cut') },
    one && one.dir && DK.clip ? { label: 'Lipește în dosar', run: () => pasteClip(full(one.name)) } : null,
    '-',
    one ? { label: 'Redenumește', kbd: 'F2', run: () => startRename(one.name) } : null,
    { label: 'Șterge', kbd: 'Del', danger: true, run: deleteSel },
    '-',
    { label: 'Proprietăți', run: props },
  ]);
}
let menuAnchor = null;
function deskMenu(x, y) {
  menuAnchor = cellAt(x, y);
  openMenu(x, y, [
    { label: 'Dosar nou', run: () => newItem(true) },
    { label: 'Document text nou', run: () => newItem(false) },
    { label: 'Lipește', kbd: 'Ctrl+V', off: !DK.clip, run: () => pasteClip(DESK) },
    '-',
    { label: 'Încarcă fișiere…', run: () => pickFiles() },
    { label: 'Deschide în Fișiere', run: () => openApp('fisiere', DESK) },
    '-',
    { label: 'Aranjează automat', run: () => arrange() },
    { label: 'Sortează după nume' + (DK.sort === 'name' ? '  ✓' : ''), run: () => arrange('name') },
    { label: 'Sortează după dată' + (DK.sort === 'date' ? '  ✓' : ''), run: () => arrange('date') },
    { label: 'Sortează după tip' + (DK.sort === 'type' ? '  ✓' : ''), run: () => arrange('type') },
    '-',
    { label: 'Reîmprospătează', run: () => { refreshDesk(true); } },
    !prefs.wallpaper && { label: simplu ? 'Fundal cu munți' : 'Fundal simplu', run: () => { simplu = !simplu; store('simplu', simplu); paintWall(); } },
    { label: ceas ? 'Ascunde ceasul' : 'Arată ceasul', run: () => { ceas = !ceas; store('ceas', ceas); layoutIcons(); } },
    { label: 'Schimbă fundalul', run: () => chooseWallpaper() },
  ]);
}
function arrange(sort) {
  if (sort) DK.sort = sort;
  DK.cells = {}; layoutIcons(true); DK.dirty = true; saveCfg();
}

// ---------- operații pe fișiere
const fileInput = h('input', { type: 'file', multiple: true, style: { display: 'none' } });
D.append(fileInput);
fileInput.onchange = async () => { const f = [...fileInput.files]; fileInput.value = ''; if (f.length) { await uploadFiles(f, DESK); refreshDesk(true); } };
const pickFiles = () => fileInput.click();
const uniq = (name, taken) => {
  if (!taken.has(name)) return name;
  const m = name.match(/^(.*?)(\.[^.]*)?$/), base = m[1], ext = m[2] || '';
  for (let i = 2; ; i++) { const c = `${base} (${i})${ext}`; if (!taken.has(c)) return c; }
};
async function newItem(dir) {
  const taken = new Set(DK.items.map(i => i.name));
  const name = uniq(dir ? 'Dosar nou' : 'Document text nou.txt', taken);
  try {
    if (dir) await api('/mkdir', { json: { path: full(name) } });
    else await api('/file?path=' + encodeURIComponent(full(name)), { method: 'PUT', body: '' });
    if (menuAnchor) DK.pend = { name, c: menuAnchor };
    await refreshDesk(true); selectOnly(name); startRename(name);
  } catch (e) { toast(e.message); }
}
function startRename(n) {
  const el = DK.icons.get(n), it = DK.byName.get(n); if (!el || !it) return;
  if (renaming) return;
  const nm = el.querySelector('.bz-nm'); nm.style.display = 'none';
  const inp = h('textarea', { class: 'bz-ren', rows: 2, spellcheck: 'false' }); inp.value = n;
  el.append(inp); renaming = { n, inp };
  let done = false;
  const finish = async ok => {
    if (done) return; done = true; renaming = null;
    const v = inp.value.trim().replace(/\n/g, ' '); inp.remove(); nm.style.display = '';
    if (ok && v && v !== n && !/\//.test(v)) {
      try { await api('/rename', { json: { from: full(n), to: full(v) } }); if (DK.cells[n]) { DK.cells[v] = DK.cells[n]; delete DK.cells[n]; saveCfg(); } DK.sel = new Set([v]); } catch (e) { toast(e.message); }
      await refreshDesk(true);
    }
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } if (e.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
  inp.addEventListener('pointerdown', e => e.stopPropagation());
  setTimeout(() => { inp.focus(); const dot = it.dir ? -1 : n.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : n.length); }, 30);
}
async function deleteSel() {
  const l = selNames(); if (!l.length) return;
  if (l.length > 1 && !(await confirmBox('ștergi?', `${l.length} elemente se mută în Coș.`, 'șterge'))) return;
  let ok = 0;
  for (const n of l) { try { await api('/delete', { json: { path: full(n) } }); ok++; delete DK.cells[n]; } catch (e) { toast(e.message); } }
  if (ok) { toast(ok === 1 ? 'mutat în Coș' : `${ok} elemente mutate în Coș`); saveCfg(); }
  DK.sel.clear(); await refreshDesk(true);
}
function setClip(mode) {
  const l = selNames(); if (!l.length) return;
  DK.clip = { mode, items: l.map(n => ({ path: full(n), name: n, dir: !!DK.byName.get(n)?.dir })) };
  DK.icons.forEach((el, n) => el.classList.toggle('cut', mode === 'cut' && DK.sel.has(n)));
  toast(mode === 'copy' ? 'copiat' : 'tăiat — lipește undeva');
}
async function listNames(dir) { try { return new Set((await api('/ls?path=' + encodeURIComponent(dir) + '&hidden=1')).items.map(i => i.name)); } catch { return new Set(); } }
async function clientCopy(src, destDir, name, isDir) {
  if (isDir) {
    await api('/mkdir', { json: { path: joinPath(destDir, name) } });
    const r = await api('/ls?path=' + encodeURIComponent(src) + '&hidden=1');
    for (const it of r.items) await clientCopy(joinPath(src, it.name), joinPath(destDir, name), it.name, it.dir);
    return;
  }
  const blob = await (await fetch(fileUrl(src))).blob();
  const r = await fetch('/api/file?path=' + encodeURIComponent(joinPath(destDir, name)), { method: 'PUT', headers: { 'x-mozaic': '1' }, body: blob });
  if (!r.ok) throw new Error('nu s-a putut copia ' + name);
}
async function pasteClip(dest) {
  const c = DK.clip; if (!c) return;
  const taken = await listNames(dest); let ok = 0;
  const t = toast('lucrez…', 600000);
  try {
    if (c.mode === 'copy') {
      const paths = c.items.map(i => i.path);
      let done = false;
      try { await api('/baza/copy', { json: { paths, to: dest } }); done = true; ok = paths.length; } catch { /* ruta lipsește: copiem din browser */ }
      if (!done) for (const it of c.items) { const nm = uniq(it.name, taken); taken.add(nm); try { await clientCopy(it.path, dest, nm, it.dir); ok++; } catch (e) { toast(e.message); } }
    } else {
      for (const it of c.items) {
        if (parentOf(it.path) === dest) continue;
        if (it.dir && (dest + '/').startsWith(it.path + '/')) { toast('nu poți muta un dosar în el însuși'); continue; }
        const nm = uniq(it.name, taken); taken.add(nm);
        try { await api('/rename', { json: { from: it.path, to: joinPath(dest, nm) } }); ok++; delete DK.cells[it.name]; } catch (e) { toast(e.message); }
      }
      DK.clip = null; DK.icons.forEach(el => el.classList.remove('cut'));
    }
  } finally { t.remove(); }
  if (ok) toast(ok === 1 ? 'lipit' : `${ok} elemente lipite`);
  await refreshDesk(true);
}
async function props() {
  const l = selNames(); if (!l.length) return;
  const its = l.map(n => DK.byName.get(n)).filter(Boolean);
  const one = its.length === 1 ? its[0] : null;
  const rows = [];
  if (one) {
    const k = one.dir ? 'dir' : kindOf(one.name, one.mime);
    rows.push(['nume', one.name], ['tip', one.dir ? 'dosar' : ({ image: 'imagine', audio: 'sunet', video: 'film', text: 'text', pdf: 'PDF', doc: 'document', sheet: 'foaie de calcul', other: 'fișier' }[k] || 'fișier') + (extOf(one.name) ? ' (.' + extOf(one.name) + ')' : '')],
      ['locație', DESK], ['mărime', one.dir ? '…' : size(one.size)], ['modificat', new Date(one.mtime).toLocaleString('ro-RO')]);
  } else rows.push(['selecție', `${its.length} elemente`], ['locație', DESK], ['mărime', size(its.filter(i => !i.dir).reduce((s, i) => s + i.size, 0)) + ' (fără dosare)']);
  dialog((box, close) => {
    const dl = h('div', { class: 'bz-props' });
    for (const [a, b] of rows) dl.append(el$('span', 'a', a), el$('span', 'b', b));
    box.append(h('h3', {}, one ? one.name : 'proprietăți'), dl, h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => close() }, 'închide')));
    if (one?.dir) api('/baza/du?path=' + encodeURIComponent(full(one.name))).then(r => { dl.children[7].textContent = `${size(r.size)} · ${r.files} fișiere`; }).catch(() => { dl.children[7].textContent = '—'; });
  });
}

// ---------- fișiere trase din calculator
let dragDepth = 0;
desk.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; desk.classList.add('dropping'); } });
desk.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; desk.classList.remove('dropping'); } });
desk.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
desk.addEventListener('drop', async e => {
  e.preventDefault(); dragDepth = 0; desk.classList.remove('dropping');
  const files = [...(e.dataTransfer?.files || [])]; if (!files.length) return;
  const f = e.target.closest?.('.bz-ic.dir'); const dest = f ? full(f.dataset.n) : DESK;
  if (!f) DK.pend = { name: files[0].name, c: cellAt(e.clientX, e.clientY) };
  await uploadFiles(files, dest); refreshDesk(true);
});

// ---------- tastatură (doar când desktopul are focusul)
function deskKeys(e) {
  if (!on || !unlocked || current || startOpen) return;
  const t = e.target;
  if (t.closest?.('button')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
  if (document.querySelector('.dialog, #center, .layer') || renaming) return;
  const k = e.key, ctl = e.ctrlKey || e.metaKey;
  const used = () => { e.preventDefault(); e.stopPropagation(); };
  if (menuEl && k === 'Escape') { used(); closeMenu(); return; }
  if (k === 'Delete') { used(); deleteSel(); }
  else if (k === 'F2') { used(); const l = selNames(); if (l.length === 1) startRename(l[0]); }
  else if (k === 'Enter') { used(); openSel(); }
  else if (k === 'Escape') { used(); selectOnly(null); }
  else if (ctl && k.toLowerCase() === 'a') { used(); DK.sel = new Set(DK.items.map(i => i.name)); updSel(); }
  else if (ctl && k.toLowerCase() === 'c') { used(); setClip('copy'); }
  else if (ctl && k.toLowerCase() === 'x') { used(); setClip('cut'); }
  else if (ctl && k.toLowerCase() === 'v') { used(); pasteClip(DESK); }
  else if (k.startsWith('Arrow')) { used(); arrowSel(k, e.shiftKey); }
}
function arrowSel(k, add) {
  const cur = DK.anchor && DK.eff?.[DK.anchor] ? DK.anchor : selNames()[0];
  if (!cur) { const f = sortedItems()[0]; if (f) selectOnly(f.name); return; }
  const c = DK.eff[cur], dx = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0, dy = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0;
  let best = null, bd = 1e9;
  for (const [n, p] of Object.entries(DK.eff)) {
    if (n === cur) continue;
    const ax = (p[0] - c[0]) * dx, ay = (p[1] - c[1]) * dy; if (ax + ay <= 0) continue;
    const d = (dx ? ax * 10 + Math.abs(p[1] - c[1]) : ay * 10 + Math.abs(p[0] - c[0]));
    if (d < bd) { bd = d; best = n; }
  }
  if (best) { if (add) DK.sel.add(best); else DK.sel = new Set([best]); DK.anchor = best; updSel(); }
}
document.addEventListener('keydown', e => {
  if (!on || !unlocked || e.target.closest?.('.dialog')) return;
  if (e.key === 'Escape') {
    if (menuEl) { e.stopPropagation(); closeMenu(); return; }
    if (srOpen) { e.stopPropagation(); closeSearch(); searchIn.blur(); return; }
    if (startOpen) { e.stopPropagation(); closeStart(); return; }
    if (!aziPanel.hidden && !current && !document.querySelector('.dialog,.layer,#center')) { e.stopPropagation(); veziAzi(false,true); return; }
  }
  deskKeys(e);
}, true);
let metaAlone = false;
addEventListener('keydown', e => { metaAlone = e.key === 'Meta'; }, true);
addEventListener('keyup', e => { if (on && unlocked && e.key === 'Meta' && metaAlone) { metaAlone = false; startOpen ? closeStart() : openStart(); } });

// ============================================================ fundal
function paintWall() {
  const w = prefs.wallpaper;
  desk.style.backgroundImage = w ? `linear-gradient(rgba(0,0,0,.18), rgba(0,0,0,.4)), url("${fileUrl(w)}")` : '';
  desk.classList.toggle('photo', !!w);
  desk.classList.toggle('simplu', simplu);
}

// ============================================================ pornit / oprit
function setMode(v) {
  prefs.birou = !!v; savePrefs();
  if (!unlocked) return;
  if (v) enable(); else disable();
  syncBtn();
}
let btn;
function syncBtn() { btn?.classList.toggle('on', !!prefs.birou); btn?.setAttribute('aria-pressed', prefs.birou ? 'true' : 'false'); }
function enable() {
  if (on) { relayout(); return; }
  on = true; root.classList.add('birou');
  if (!task.firstChild) buildTask();
  const prev = current;
  closeLayers();
  for (let i = stack.length - 1; i >= 0; i--) if ([...running.values()].some(r => r.el === stack[i].el)) stack.splice(i, 1);
  pushStack = bzPush; popStack = bzPop;
  for (const r of running.values()) { adopt(r, r !== prev); if (r === prev) { r.min = false; } }
  current = null;
  if (prev && prev.win) { focus(prev); setTimeout(() => { try { prev.app.show?.(prev.el, prev.state); } catch { /* nimic */ } }, 0); }
  renderTask(); paintWall(); relayout(); refreshDesk(true); sysTick();
  if (lat() && store(aziKey('vizibil')) !== false) veziAzi(true);
  if (!reduce) { bz.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); task.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 300, easing: EASE }); }
  syncBtn();
}
function disable() {
  if (!on) return;
  veziAzi(false); closeMenu(); closeStart(true); closeSearch(); closeLayers();
  for (const r of running.values()) {
    if (!r.win) continue;
    try { if (!r.min) r.app.hide?.(r.el, r.state); } catch { /* nimic */ }
    $('#apps').append(r.el); r.el.classList.add('hidden-app'); r.win.remove(); delete r.win; delete r.min;
  }
  for (const b of taskBtns.values()) b.remove(); taskBtns.clear();
  current = null; on = false; root.classList.remove('birou');
  while (stack.length) { const s = stack.pop(); try { s.close?.(); } catch { /* nimic */ } }
  if (armed) { armed = false; ignorePop++; history.back(); }
  pushStack = O.pushStack; popStack = O.popStack;
  DK.sel.clear(); updSel();
  setTimeout(() => { animateTilesIn(); refreshLive(); }, 80);
}
function relayout() {
  if (!on) return;
  root.classList.toggle('bz-phone', phone());
  for (const r of running.values()) if (r.win) place(r);
  layoutIcons(); layoutStart();
  if (srOpen) positionSr();
  if (!aziPanel.hidden) deseneazaAzi();
}
let rzT = 0;
addEventListener('resize', () => { if (!on) return; cancelAnimationFrame(rzT); rzT = requestAnimationFrame(relayout); });

// ============================================================ învelișuri peste funcțiile Mozaic
openApp = function (id, arg) { if (!on) return O.openApp.apply(this, arguments); return winOpen(id, arg); };
hideApp = function (r, instant) { if (!on || !r?.win) return O.hideApp.apply(this, arguments); minimize(r); };
closeApp = function (r, fromPop) { if (!on || !r?.win) return O.closeApp.apply(this, arguments); minimize(r, fromPop); };
killApp = function (id) { const r = running.get(id); if (!on || !r?.win) return O.killApp.apply(this, arguments); quit(r, true); };
goHome = function () { if (!on) return O.goHome.apply(this, arguments); closeLayers(); closeMenu(); closeStart(); closeSearch(); minimizeAll(); };
enterEdit = function (tile) {
  if (!on) return O.enterEdit.apply(this, arguments);
  const t = tile._t, ms = menuAt || { x: innerWidth / 2, y: innerHeight / 2 };
  const setSize = s => { t.size = s; prefs.tiles = tileList(); savePrefs(); buildStart(); };
  openMenu(ms.x, ms.y, [
    { label: 'Deschide', run: () => { closeStart(); openApp(t.id, t.path); } },
    { label: 'Mică', run: () => setSize('s') }, { label: 'Medie', run: () => setSize('m') }, { label: 'Lată', run: () => setSize('w') },
    '-',
    { label: 'Elimină de la Start', danger: true, run: () => { prefs.tiles = tileList().filter(x => tileKey(x) !== tileKey(t)); savePrefs(); buildStart(); } },
  ]);
};
let menuAt = null;
addEventListener('pointerdown', e => { menuAt = { x: e.clientX, y: e.clientY }; }, true);
lockScreen = function () { veziAzi(false); root.classList.add('bz-locked'); closeMenu(); closeStart(true); closeSearch(); return O.lockScreen.apply(this, arguments); };
openHome = function () {
  const r = O.openHome.apply(this, arguments);
  root.classList.remove('bz-locked');
  if (prefs.birou && !on) enable(); else if (on) { relayout(); refreshDesk(true); if (lat() && store(aziKey('vizibil')) !== false) veziAzi(true); }
  syncBtn();
  return r;
};
savePrefs = function () { const r = O.savePrefs.apply(this, arguments); if (on) paintWall(); return r; };
notify = function () { const r = O.notify.apply(this, arguments); if (on) updBadge(); return r; };

// ============================================================ butonul din bara de sus
btn = h('button', { id: 'bz-btn', 'aria-label': 'mod birou', title: 'Mod birou (desktop)', html: ic('monitor', '') + '<span>birou</span>',
  onclick: e => { e.stopPropagation(); vibrate(); setMode(!prefs.birou); },
  onpointerdown: e => e.stopPropagation(), onpointerup: e => e.stopPropagation() });
// butonul nu mai stă în bară: modul birou se pornește din meniul de sus (centrul de acțiuni)
syncBtn();
// dacă ecranul e deja deblocat (încărcare târzie), pornește acum
if (unlocked) { root.classList.remove('bz-locked'); if (prefs.birou) enable(); }
window.birou = { on: () => on, set: setMode, refresh: () => refreshDesk(true), openStart, closeStart };
})();
