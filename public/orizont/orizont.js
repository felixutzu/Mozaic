'use strict';
// Orizont — un desktop de calculator (bară de meniu, Dock, ferestre) făcut pentru telefon,
// care rulează toate aplicațiile Mozaic. Se încarcă după app.js, extrem.js și aplicații
// și înlocuiește doar „coaja”: openApp, goHome, centrul de notificări, ecranul de start.
(() => {
const root = document.documentElement;
const D = $('#device');
const wide = () => innerWidth >= 900;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (k, v) => { if (v === undefined) { try { return JSON.parse(localStorage.getItem('oz-' + k)); } catch { return null; } } localStorage.setItem('oz-' + k, JSON.stringify(v)); };
const play = k => { try { window.sfx?.(k); } catch { /* fără sunet */ } };
const icon = (app, cls = '') => { const e = h('span', { class: 'oz-ic ' + cls, html: ic(app?.icon || 'file', '') }); if (app?.color) e.style.setProperty('--c', app.color); return e; };
const lite = () => root.classList.contains('oz-lite');
if (prefs.oz_lite === true || (prefs.oz_lite === undefined && navigator.deviceMemory && navigator.deviceMemory <= 2)) root.classList.add('oz-lite');
const setWide = () => root.classList.toggle('wide', wide());
setWide(); addEventListener('resize', () => { setWide(); layoutAll(); });

// ---------- Butonul „înapoi” fără curse ----------
// O singură intrare-santinelă în istoric cât timp ceva e deschis. Închiderile din interfață
// nu mai apelează history.back() pe loc (ar „mânca” intrarea următoarei deschideri).
let armed = !!history.state?.oz;
const arm = () => { if (!armed) { history.pushState({ oz: 1 }, ''); armed = true; } };
pushStack = function (el, close) { stack.push({ el, close }); arm(); };
popStack = function (el) {
  const i = stack.findIndex(s => s.el === el); if (i >= 0) stack.splice(i, 1);
  if (!stack.length) setTimeout(() => { if (!stack.length && armed) { armed = false; ignorePop++; history.back(); } }, 0);
};
addEventListener('popstate', () => { armed = !!history.state?.oz; if (stack.length) arm(); });

// ===================================================================
// Elementele: fundal, bară de meniu, desktop, ferestre, Dock, pastilă
// ===================================================================
const wall = h('div', { id: 'oz-wall' }, h('i', { class: 'blob b1' }), h('i', { class: 'blob b2' }), h('i', { class: 'blob b3' }), h('div', { class: 'photo' }));
const bar = h('div', { id: 'oz-bar' });
const desk = h('div', { id: 'oz-desk' });
const wins = h('div', { id: 'oz-wins' });
const expoBg = h('div', { id: 'oz-expo' });
const dock = h('div', { id: 'oz-dock', role: 'toolbar', 'aria-label': 'Dock' });
const pill = h('div', { id: 'oz-pill', 'aria-label': 'acasă' }, h('i'));
D.prepend(wall);
$('#lock').before(bar, desk, expoBg, wins, dock, pill);

// ---------- Fundalul: culorile urmează ora zilei ----------
const PAL = [ // [de la ora, fundal, pată1, pată2, pată3]
  [0, 'linear-gradient(165deg,#0d1238,#070914 70%)', '#3b2c8f', '#1b4b8f', '#5a1d6e'],
  [6, 'linear-gradient(165deg,#3a2a6b,#c76b7e 70%,#f3b48a)', '#ff9a6b', '#8f5bd8', '#ffd27a'],
  [9, 'linear-gradient(165deg,#1f5fbf,#3a8be0 55%,#8fc4f2)', '#3fd2ff', '#6b6bff', '#33e0b0'],
  [17, 'linear-gradient(165deg,#2b1f63,#b8467a 60%,#ff9e57)', '#ff7a59', '#7b5cff', '#ffb347'],
  [20, 'linear-gradient(165deg,#141a4a,#2a1752 60%,#0b0b1e)', '#6a3cff', '#c0397a', '#1fb5c9'],
];
function paintWall() {
  const hr = new Date().getHours();
  const p = [...PAL].reverse().find(x => hr >= x[0]) || PAL[0];
  wall.style.setProperty('--wb', p[1]); wall.style.setProperty('--w1', p[2]); wall.style.setProperty('--w2', p[3]); wall.style.setProperty('--w3', p[4]);
  if (prefs.wallpaper) { wall.querySelector('.photo').style.backgroundImage = `url("${fileUrl(prefs.wallpaper)}")`; wall.classList.add('has-photo'); }
  else wall.classList.remove('has-photo');
}
paintWall(); setInterval(paintWall, 5 * 60e3);
const _sp = savePrefs;
savePrefs = function () { _sp.apply(this, arguments); paintWall(); };
// înclinarea telefonului mișcă ușor fundalul (doar pe desktop, fără aplicații deschise)
addEventListener('deviceorientation', e => {
  if (e.beta == null || current || lite() || reduce) return;
  const x = Math.max(-1, Math.min(1, (e.gamma || 0) / 30)), y = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 30));
  wall.style.transform = `translate(${-x * 14}px, ${-y * 14}px)`;
});

// ===================================================================
// Meniuri derulante
// ===================================================================
let menuEl = null;
function closeMenu() { if (!menuEl) return; menuEl._btn?.classList.remove('open'); menuEl.remove(); menuEl = null; }
function menu(anchor, items, opts = {}) {
  const again = menuEl && menuEl._btn === anchor;
  closeMenu(); if (again && !opts.at) return;
  const m = h('div', { class: 'oz-menu', role: 'menu' });
  for (const it of items) {
    if (it === '-') { m.append(h('hr')); continue; }
    if (it.head) { m.append(h('div', { class: 'hd' }, it.head)); continue; }
    m.append(h('button', { class: it.danger ? 'danger' : '', role: 'menuitem', html: (it.icon ? ic(it.icon, '') : ''),
      onclick: e => { e.stopPropagation(); closeMenu(); it.run(); } }, h('span', {}, it.label), it.k ? h('span', { class: 'k' }, it.k) : null));
  }
  D.append(m);
  const W = D.clientWidth, H = D.clientHeight;
  let x, y;
  if (opts.at) { x = opts.at.x; y = opts.at.y; }
  else { const r = anchor.getBoundingClientRect(); x = r.left; y = r.bottom + 4; }
  const mw = m.offsetWidth, mh = m.offsetHeight;
  if (x + mw > W - 8) { x = Math.max(8, W - 8 - mw); m.style.transformOrigin = 'top right'; }
  if (y + mh > H - 8) y = Math.max(8, H - 8 - mh);
  m.style.left = x + 'px'; m.style.top = y + 'px';
  m._btn = anchor; anchor?.classList?.add('open');
  menuEl = m;
}
document.addEventListener('pointerdown', e => { if (menuEl && !menuEl.contains(e.target) && !(menuEl._btn && menuEl._btn.contains?.(e.target))) closeMenu(); }, true);

// ===================================================================
// Bara de meniu
// ===================================================================
const logo = h('button', { class: 'logo', 'aria-label': 'meniul Orizont' }, h('i'));
const lights = h('div', { class: 'lights' },
  h('button', { 'aria-label': 'închide aplicația', onclick: () => current && quit(current) }, h('i', { class: 'oz-x' }, '×')),
  h('button', { 'aria-label': 'minimizează', onclick: () => current && minimize(current) }, h('i', { class: 'oz-m' }, '–')));
const appBtn = h('button', { 'aria-label': 'meniul aplicației' }, h('span', { class: 'appname' }, 'Orizont'));
const menus = h('div', { class: 'menus' });
const searchBtn = h('button', { 'aria-label': 'caută', title: 'Caută (Ctrl+Space)', html: ic('search', ''), onclick: () => spotlight() });
const ccBadge = h('b');
const ccBtn = h('button', { class: 'cc', 'aria-label': 'centrul de control', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="5" rx="2.5"/><circle cx="8" cy="7.5" r="1.2" fill="currentColor"/><rect x="3" y="14" width="18" height="5" rx="2.5"/><circle cx="16" cy="16.5" r="1.2" fill="currentColor"/></svg>', onclick: () => controlCenter() }, ccBadge);
const clock = h('button', { class: 'clock', 'aria-label': 'ceas și notificări', onclick: () => controlCenter() });
bar.append(logo, lights, appBtn, menus, h('div', { class: 'sp' }), searchBtn, ccBtn, clock);

function tickBar() {
  const d = new Date();
  const day = ZILE[d.getDay()].slice(0, 3).replace(/^./, c => c.toUpperCase());
  clock.textContent = (innerWidth >= 400 ? `${day} ${d.getDate()} ${LUNI[d.getMonth()].slice(0, 3)}  ` : '') + hm(d);
  heroTick(d);
}
setInterval(tickBar, 1000);

const systemMenu = () => [
  { icon: 'info', label: 'Despre Orizont', run: about },
  '-',
  { icon: 'gear', label: 'Setări…', run: () => openApp('setari') },
  { icon: 'image', label: 'Schimbă fundalul…', run: () => chooseWallpaper() },
  { icon: 'search', label: 'Caută…', k: 'Ctrl Space', run: () => spotlight() },
  { icon: 'tasks', label: 'Toate ferestrele', run: () => expo() },
  '-',
  { icon: 'home', label: 'Interfața Metro (Mozaic)', run: () => { location.href = '/'; } },
  { icon: 'monitor', label: 'Interfața Clasic', run: () => { location.href = '/clasic/'; } },
  '-',
  { icon: 'lock', label: 'Blochează ecranul', run: () => { goHome(); lockScreen(false); } },
  { icon: 'logout', label: 'Deconectează-te', danger: true, run: async () => { try { await api('/logout', { method: 'POST' }); } catch { /* oricum */ } location.reload(); } },
];
logo.onclick = () => menu(logo, systemMenu());
const appMenu = () => {
  const r = current;
  if (!r) return [
    { icon: 'tasks', label: 'Toate aplicațiile', run: launcher },
    { icon: 'search', label: 'Caută…', run: () => spotlight() },
    { icon: 'plus', label: 'Adaugă un widget…', run: addWidget },
    { icon: 'tasks', label: 'Toate ferestrele', run: () => expo() },
  ];
  const id = r.app.id, inDock = dockIds().includes(id);
  return [
    { head: r.app.name },
    { icon: 'down', label: 'Minimizează', k: wide() ? '' : 'glisează pastila', run: () => minimize(r) },
    ...(wide() ? [{ icon: 'expand', label: r.win.classList.contains('max') ? 'Fereastră normală' : 'Mărește', run: () => toggleMax(r) }] : []),
    { icon: 'tasks', label: 'Toate ferestrele', run: () => expo() },
    { icon: 'refresh', label: 'Repornește aplicația', run: () => { quit(r, true); setTimeout(() => openApp(id), 260); } },
    '-',
    inDock ? { icon: 'x', label: 'Scoate din Dock', run: () => setDock(dockIds().filter(x => x !== id)) }
           : { icon: 'plus', label: 'Păstrează în Dock', run: () => setDock([...dockIds(), id]) },
    ...(r.app.live ? [{ icon: 'plus', label: 'Pune ca widget pe desktop', run: () => pinWidget(id) }] : []),
    '-',
    { icon: 'x', label: `Închide ${r.app.name}`, danger: true, run: () => quit(r) },
  ];
};
appBtn.onclick = () => menu(appBtn, appMenu());
// meniuri în plus pe ecran mare
const MENUS = [
  ['Fișier', () => [
    { icon: 'folder', label: 'Fișiere', run: () => openApp('fisiere') },
    { icon: 'note', label: 'Notiță nouă', run: () => openApp('notite') },
    { icon: 'download', label: 'Descărcări', run: () => APPS.descarcari && openApp('descarcari') },
    { icon: 'upload', label: 'Încarcă fișiere…', run: () => { const i = h('input', { type: 'file', multiple: true }); i.onchange = () => uploadFiles([...i.files], '/Downloads'); i.click(); } },
  ]],
  ['Fereastră', () => [
    { icon: 'down', label: 'Minimizează', k: 'Ctrl M', run: () => current && minimize(current) },
    { icon: 'expand', label: 'Mărește / micșorează', run: () => current && toggleMax(current) },
    { icon: 'tasks', label: 'Toate ferestrele', k: 'Ctrl ↑', run: () => expo() },
    { icon: 'home', label: 'Arată desktopul', k: 'Ctrl D', run: () => goHome() },
    '-',
    ...[...running.values()].map(r => ({ icon: r.app.icon, label: r.app.name, run: () => openApp(r.app.id) })),
  ]],
  ['Mergi', () => ['fisiere', 'browser', 'muzica', 'galerie', 'terminal', 'centru', 'sistem'].filter(id => APPS[id]).map(id => ({ icon: APPS[id].icon, label: APPS[id].name, run: () => openApp(id) }))],
  ['Ajutor', () => [{ icon: 'info', label: 'Cum se folosește Orizont', run: tour }, { icon: 'info', label: 'Despre Orizont', run: about }]],
];
for (const [name, items] of MENUS) { const b = h('button', {}, name); b.onclick = () => menu(b, items()); menus.append(b); }
function updBar() {
  appBtn.firstChild.textContent = current ? current.app.name : 'Orizont';
  root.classList.toggle('has-app', !!current && !current.win.classList.contains('min'));
}

// ===================================================================
// Desktopul: ceasul mare + widgeturi (plăcile vii ale aplicațiilor)
// ===================================================================
const hero = h('div', { id: 'oz-hero' }, h('div', { class: 'd' }), h('div', { class: 't' }), h('div', { class: 'g' }));
const widBox = h('div', { id: 'oz-wid' });
desk.append(hero, widBox);
let lastT = '';
function heroTick(d) {
  const t = hm(d);
  if (t === lastT) return;
  const box = hero.querySelector('.t');
  box.innerHTML = '';
  [...t].forEach((c, i) => { const s = h('span', {}, c); if (lastT && lastT[i] !== c && !reduce) s.className = 'roll'; box.append(s); });
  lastT = t;
  hero.querySelector('.d').textContent = `${ZILE[d.getDay()].replace(/^./, c => c.toUpperCase())}, ${d.getDate()} ${LUNI[d.getMonth()]}`;
  const hr = d.getHours(), name = localStorage.getItem('mozaic-user') || '';
  hero.querySelector('.g').textContent = (hr < 5 ? 'Noapte bună' : hr < 11 ? 'Bună dimineața' : hr < 18 ? 'Bună ziua' : hr < 22 ? 'Bună seara' : 'Noapte bună') + (name ? ', ' + name : '');
}
const DEF_WID = [{ id: 'vremea', size: 'm' }, { id: 'muzica', size: 'm' }, { id: 'agenda', size: 'w' }, { id: 'sistem', size: 'm' }, { id: 'notite', size: 'm' }];
const widList = () => (store('wid') || DEF_WID).filter(w => APPS[w.id]?.live);
let widEdit = false;
function buildDesk() {
  for (const k of Object.keys(live)) { clearInterval(live[k].timer); delete live[k]; }
  widBox.innerHTML = '';
  const l = widList();
  const save = () => { store('wid', l); buildDesk(); refreshLive(); };
  for (const w of l) {
    const app = APPS[w.id];
    const front = h('div', { class: 'face front', html: ic(app.icon) });
    const back = h('div', { class: 'face back' });
    const tile = h('button', { class: `tile ${w.size}`, 'data-id': w.id, 'data-key': w.id, onclick: () => { if (tile.dataset.lp) return; openApp(w.id); } },
      h('div', { class: 'roll' }, front, back), h('div', { class: 'lbl' }, app.name), h('div', { class: 'badge' }));
    if (app.color) tile.style.setProperty('--tc', app.color);
    longPress(tile, e => menu(tile, [
      { head: app.name },
      { icon: 'resize', label: 'Mărime: ' + ({ s: 'mică', m: 'medie', w: 'lată' }[w.size]) + ' → schimbă', run: () => { const o = ['s', 'm', 'w']; w.size = o[(o.indexOf(w.size) + 1) % 3]; save(); } },
      { icon: 'back', label: 'Mută mai în față', run: () => { const i = l.indexOf(w); if (i > 0) { [l[i - 1], l[i]] = [l[i], l[i - 1]]; save(); } } },
      { icon: 'x', label: 'Scoate widgetul', danger: true, run: () => { l.splice(l.indexOf(w), 1); save(); } },
    ], { at: { x: e.clientX ?? 20, y: e.clientY ?? 100 } }));
    live[w.id] = { tile, front, back, fn: app.live, size: w.size };
    widBox.append(tile);
  }
  widBox.append(h('button', { class: 'add', html: ic('plus', ''), onclick: addWidget }, 'Widgeturi'));
}
function pinWidget(id) {
  const l = widList();
  if (l.some(w => w.id === id)) return toast('e deja pe desktop');
  l.push({ id, size: 'm' }); store('wid', l); buildDesk(); refreshLive(); toast(APPS[id].name + ' e acum pe desktop');
  if (current && !wide()) goHome();
}
function addWidget() {
  const have = new Set(widList().map(w => w.id));
  const list = Object.values(APPS).filter(a => a.live && !a.url && !have.has(a.id)).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  dialog((box, close) => {
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(80px,1fr))', gap: '14px 6px', maxHeight: '56vh', overflowY: 'auto', padding: '4px' } });
    for (const a of list) grid.append(h('button', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', fontSize: '12px' }, onclick: () => { close(); pinWidget(a.id); } }, icon(a), a.name));
    box.append(h('h3', {}, 'Adaugă un widget'), h('p', {}, 'Widgeturile arată informații vii pe desktop. Ține apăsat pe un widget ca să-l muți, să-i schimbi mărimea sau să-l scoți.'), grid,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'Gata')));
    window.anim?.stagger(grid);
  });
}
// widgeturile cu „spate” se întorc din când în când, câte unul
setInterval(() => {
  if (!unlocked || (current && !wide()) || document.hidden) return;
  const ids = Object.keys(live).filter(id => live[id].hasBack && live[id].tile.isConnected);
  if (ids.length) live[ids[Math.floor(Math.random() * ids.length)]].tile.classList.toggle('flip');
}, 5200);
// ecranul de start Mozaic e înlocuit de desktop
buildStart = function () { tilesBuilt = true; buildDesk(); buildDock(); if (unlocked) refreshLive(); };
animateTilesIn = function () {
  if (reduce) return;
  [hero, ...widBox.children].forEach((el, i) => el.animate([{ transform: 'translateY(26px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 520, delay: 60 + i * 45, easing: 'cubic-bezier(.2,.9,.25,1.1)', fill: 'backwards' }));
};
animateTilesOut = done => done();

// ===================================================================
// Dock
// ===================================================================
const DEF_DOCK = ['fisiere', 'browser', 'muzica', 'notite', 'galerie', 'setari'];
const dockIds = () => (store('dock') || DEF_DOCK).filter(id => APPS[id]);
function setDock(ids) { store('dock', [...new Set(ids)]); buildDock(); }
function dockItem(app, run) {
  const el = h('button', { class: 'di', 'data-id': app.id, 'aria-label': app.name }, icon(app), h('i', { class: 'dot' }), h('span', { class: 'tip' }, app.name));
  el._run = run || (() => openApp(app.id));
  el.onclick = () => { if (el.dataset.lp) return; if (!dockMoved) el._run(); };
  if (!run) longPress(el, e => {
    const r = running.get(app.id), inDock = dockIds().includes(app.id);
    menu(el, [
      { head: app.name },
      { icon: 'play', label: r ? 'Arată' : 'Deschide', run: () => openApp(app.id) },
      inDock ? { icon: 'x', label: 'Scoate din Dock', run: () => setDock(dockIds().filter(x => x !== app.id)) } : { icon: 'plus', label: 'Păstrează în Dock', run: () => setDock([...dockIds(), app.id]) },
      ...(inDock ? [{ icon: 'back', label: 'Mută la stânga', run: () => { const l = dockIds(), i = l.indexOf(app.id); if (i > 0) { [l[i - 1], l[i]] = [l[i], l[i - 1]]; setDock(l); } } }] : []),
      ...(r ? ['-', { icon: 'x', label: 'Închide', danger: true, run: () => quit(r) }] : []),
    ]);
  });
  return el;
}
const LAUNCH_APP = { id: '_launch', name: 'Aplicații', icon: 'tasks', color: '#5b5f73' };
P.ozgrid = '<rect x="4" y="4" width="6" height="6" rx="1.6"/><rect x="14" y="4" width="6" height="6" rx="1.6"/><rect x="4" y="14" width="6" height="6" rx="1.6"/><rect x="14" y="14" width="6" height="6" rx="1.6"/>';
P.down = P.down || '<path d="M6 9l6 6 6-6"/>';
P.moon = P.moon || '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>';
P.bolt = P.bolt || '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>';
P.info = P.info || '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>';
LAUNCH_APP.icon = 'ozgrid';
function buildDock() {
  dock.innerHTML = '';
  dock.append(dockItem(LAUNCH_APP, launcher));
  const ids = dockIds();
  for (const id of ids) dock.append(dockItem(APPS[id]));
  const extra = [...running.keys()].filter(id => !ids.includes(id));
  const maxExtra = wide() ? 8 : Math.max(0, Math.floor((innerWidth - 20) / 56) - ids.length - 1);
  if (extra.length && maxExtra > 0) { dock.append(h('i', { class: 'sep' })); for (const id of extra.slice(-maxExtra)) dock.append(dockItem(APPS[id])); }
  updDots();
}
function updDots() { for (const el of dock.querySelectorAll('.di')) el.classList.toggle('run', running.has(el.dataset.id)); }
// mărirea iconițelor când treci cu degetul (sau cu mouse-ul) peste Dock
let dockMoved = false, dockDown = null;
function magnify(x) {
  dock.classList.add('mag');
  for (const el of dock.querySelectorAll('.di')) {
    const r = el.getBoundingClientRect(), c = r.left + r.width / 2, d = Math.abs(x - c);
    const s = reduce ? 1 : 1 + 0.55 * Math.max(0, 1 - d / 110);
    el.style.transform = s > 1.01 ? `translateY(${-(s - 1) * 26}px) scale(${s})` : '';
    el.classList.toggle('near', d < r.width / 2 + 4);
  }
}
function unmagnify() { dock.classList.remove('mag'); for (const el of dock.querySelectorAll('.di')) { el.style.transform = ''; el.classList.remove('near'); } }
dock.addEventListener('pointerdown', e => { dockDown = { x: e.clientX, y: e.clientY, id: e.pointerId }; dockMoved = false; });
dock.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !dockDown) return magnify(e.clientX);
  if (!dockDown) return;
  if (!dockMoved && Math.abs(e.clientX - dockDown.x) > 8) { dockMoved = true; try { dock.setPointerCapture(e.pointerId); } catch { /* nu */ } }
  if (dockMoved) magnify(e.clientX);
});
dock.addEventListener('pointerup', e => {
  if (dockMoved) {
    const near = dock.querySelector('.di.near');
    if (near) { vibrate(); near._run(); }
    unmagnify();
    setTimeout(() => { dockMoved = false; }, 0);
  } else if (e.pointerType !== 'mouse') unmagnify();
  dockDown = null;
});
dock.addEventListener('pointercancel', () => { dockDown = null; dockMoved = false; unmagnify(); });
dock.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') unmagnify(); });

// ===================================================================
// Ferestrele
// ===================================================================
let z = 10, lastOrigin = null;
document.addEventListener('pointerdown', e => {
  const t = e.target.closest?.('.di, .ga, #oz-wid .tile, #oz-spot .r');
  if (t) lastOrigin = t.querySelector('.oz-ic')?.getBoundingClientRect() || t.getBoundingClientRect();
}, true);
const geos = store('geo') || {};
const WIDE_APPS = new Set(['browser', 'harta', 'radar', 'meteoradar', 'glob', 'desen', 'terminal', 'camera', 'tv', 'galerie', 'cer', 'pian', 'beat', 'centru', 'cutremure', 'arcade', 'foto', 'cod', 'wikiro', 'torente', 'biblioteca']);
const NARROW_APPS = new Set(['calculator', 'sudoku', 'cuvant', 'quiz', 'reportofon', 'laborator', 'ceas', 'buzunar', 'vremea']);
function defaultGeo(id) {
  const W = innerWidth, H = innerHeight - 30;
  const [w, hh] = WIDE_APPS.has(id) ? [Math.min(1280, W * .8), Math.min(860, H * .84)] : NARROW_APPS.has(id) ? [420, Math.min(720, H * .82)] : [Math.min(900, W * .6), Math.min(760, H * .8)];
  const n = running.size % 6;
  return { x: Math.round((W - w) / 2 + (n - 2) * 28), y: Math.round(30 + Math.max(10, (H - hh) / 2 - 30) + n * 22), w: Math.round(w), h: Math.round(hh) };
}
function placeWin(r) {
  if (!wide()) { r.win.style.left = r.win.style.top = r.win.style.width = r.win.style.height = ''; return; }
  const g = r.geo || (r.geo = geos[r.app.id] || defaultGeo(r.app.id));
  const W = innerWidth, H = innerHeight;
  g.w = Math.min(g.w, W - 20); g.h = Math.min(g.h, H - 40);
  g.x = Math.max(-g.w + 120, Math.min(g.x, W - 120)); g.y = Math.max(30, Math.min(g.y, H - 60));
  Object.assign(r.win.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
}
function layoutAll() { for (const r of running.values()) placeWin(r); buildDock(); }
function makeWin(app, el) {
  const tb = h('div', { class: 'ozw-tb' },
    h('div', { class: 'lights' },
      h('button', { class: 'oz-x', 'aria-label': 'închide', title: 'Închide' }, '×'),
      h('button', { class: 'oz-m', 'aria-label': 'minimizează', title: 'Minimizează' }, '–'),
      h('button', { class: 'oz-f', 'aria-label': 'mărește', title: 'Mărește' }, '+')),
    h('div', { class: 'ttl' }, icon(app), h('span', {}, app.name)));
  const win = h('div', { class: 'ozw', 'data-id': app.id }, tb, el, h('div', { class: 'ozw-shield' }), h('div', { class: 'rs' }));
  return win;
}
function wireWin(r) {
  const { win } = r, tb = win.querySelector('.ozw-tb');
  const [bx, bm, bf] = tb.querySelectorAll('.lights button');
  bx.onclick = e => { e.stopPropagation(); quit(r); };
  bm.onclick = e => { e.stopPropagation(); minimize(r); };
  bf.onclick = e => { e.stopPropagation(); toggleMax(r); };
  win.addEventListener('pointerdown', () => { if (current !== r && !root.classList.contains('expo')) focusWin(r); }, true);
  tb.addEventListener('dblclick', e => { if (!e.target.closest('button')) toggleMax(r); });
  // mutare
  let d = null;
  tb.addEventListener('pointerdown', e => {
    if (!wide() || e.target.closest('button') || win.classList.contains('max')) return;
    d = { x: e.clientX, y: e.clientY, gx: r.geo.x, gy: r.geo.y }; tb.setPointerCapture(e.pointerId); win.classList.add('drag');
  });
  tb.addEventListener('pointermove', e => {
    if (!d) return;
    r.geo.x = d.gx + e.clientX - d.x; r.geo.y = Math.max(30, d.gy + e.clientY - d.y);
    win.style.left = r.geo.x + 'px'; win.style.top = r.geo.y + 'px';
  });
  const end = e => { if (!d) return; d = null; win.classList.remove('drag'); if (e.clientY < 34) toggleMax(r); saveGeo(r); };
  tb.addEventListener('pointerup', end); tb.addEventListener('pointercancel', end);
  // redimensionare
  const rs = win.querySelector('.rs'); let s = null;
  rs.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY, w: r.geo.w, h: r.geo.h }; rs.setPointerCapture(e.pointerId); win.classList.add('drag'); e.stopPropagation(); });
  rs.addEventListener('pointermove', e => {
    if (!s) return;
    r.geo.w = Math.max(320, s.w + e.clientX - s.x); r.geo.h = Math.max(240, s.h + e.clientY - s.y);
    win.style.width = r.geo.w + 'px'; win.style.height = r.geo.h + 'px';
  });
  const rend = () => { if (!s) return; s = null; win.classList.remove('drag'); saveGeo(r); dispatchEvent(new Event('resize')); };
  rs.addEventListener('pointerup', rend); rs.addEventListener('pointercancel', rend);
}
function saveGeo(r) { geos[r.app.id] = { ...r.geo }; store('geo', geos); }
function toggleMax(r) {
  if (!wide()) return;
  r.win.classList.toggle('max');
  setTimeout(() => dispatchEvent(new Event('resize')), 50);
}
function focusWin(r) {
  for (const x of running.values()) x.win.classList.toggle('focus', x === r);
  r.win.style.zIndex = ++z; r.used = Date.now();
  current = r;
  updBar();
}
function topVisible() {
  let best = null;
  for (const r of running.values()) if (!r.win.classList.contains('min') && (!best || +r.win.style.zIndex > +best.win.style.zIndex)) best = r;
  return best;
}
function animateFrom(win, from) {
  if (reduce) return;
  const to = win.getBoundingClientRect();
  if (from && to.width) {
    const sx = from.width / to.width, sy = from.height / to.height;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    win.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: .2, borderRadius: '40px' }, { transform: 'none', opacity: 1 }],
      { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1)' });
  } else win.animate([{ transform: 'scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.25,1)' });
}
function animateTo(win, to, done) {
  if (reduce) return done();
  const from = win.getBoundingClientRect();
  let kf;
  if (to && from.width) {
    const sx = to.width / from.width, sy = to.height / from.height;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
    kf = [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: .1, borderRadius: '40px' }];
  } else kf = [{ transform: 'none', opacity: 1 }, { transform: 'scale(.9)', opacity: 0 }];
  win.animate(kf, { duration: 300, easing: 'cubic-bezier(.5,0,.75,0)' }).onfinish = done;
}
const dockRect = id => (dock.querySelector(`.di[data-id="${id}"] .oz-ic`) || dock).getBoundingClientRect();

openApp = function (id, arg) {
  const app = APPS[id];
  if (!app) return;
  if (app.url) { window.open(app.url(), '_blank', 'noopener'); return; }
  closeLayers(); closeMenu(); closeOverlays();
  if (root.classList.contains('expo')) expo(false);
  try { const rc = JSON.parse(localStorage.getItem('mozaic-recent') || '[]').filter(x => x !== id); rc.unshift(id); localStorage.setItem('mozaic-recent', JSON.stringify(rc.slice(0, 10))); } catch { /* nu contează */ }
  let r = running.get(id), fresh = false;
  if (!r) {
    const el = h('div', { class: 'app' });
    const win = makeWin(app, el);
    r = { el, app, state: {}, win };
    running.set(id, r);
    wins.append(win);
    wireWin(r);
    try { app.build(el, r.state); }
    catch (err) { console.error(err); el.append(emptyState({ icon: 'info', title: 'Aplicația nu a pornit', text: String(err.message || err) })); }
    fresh = true;
  }
  const wasHidden = fresh || r.win.classList.contains('min');
  if (!wide()) for (const x of running.values()) if (x !== r && !x.win.classList.contains('min')) { x.win.classList.add('min'); x.app.hide?.(x.el, x.state); const i = stack.findIndex(s => s.el === x.win); if (i >= 0) stack.splice(i, 1); }
  r.win.classList.remove('min');
  placeWin(r);
  focusWin(r);
  if (wasHidden) { play('open'); animateFrom(r.win, lastOrigin || (fresh ? null : dockRect(id))); }
  lastOrigin = null;
  try { app.show?.(r.el, r.state, arg); } catch (err) { console.error(err); }
  if (!stack.some(s => s.el === r.win)) pushStack(r.win, () => minimize(r, true));
  if (fresh) {
    const cap = wide() ? 24 : 8;
    if (running.size > cap) [...running.values()].filter(x => x !== r && x.win.classList.contains('min')).sort((a, b) => (a.used || 0) - (b.used || 0)).slice(0, running.size - cap).forEach(x => quit(x, true));
    buildDock();
    const di = dock.querySelector(`.di[data-id="${id}"]`); if (di && wide()) { di.classList.add('bounce'); setTimeout(() => di.classList.remove('bounce'), 1100); }
    setTimeout(() => { if (running.get(id) === r) { window.anim?.stagger(r.el, '.item, .set-row, .app-head, .pv-heads, .appbar .ab, .crumbs'); fitApp(r.el); } }, 260);
    setTimeout(() => fitApp(r.el), 1200);
  }
  updBar(); updDots();
};
function fitApp(el) {
  for (const c of el.children) {
    if (c.classList.contains('appbar') || c.classList.contains('app-head')) continue;
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'contents') continue;
    if ((cs.overflowY === 'visible' || cs.overflowY === 'hidden') && c.scrollHeight > c.clientHeight + 4 && c.clientHeight > 80) { c.style.overflowY = 'auto'; c.style.minHeight = '0'; }
  }
}
function minimize(r, fromPop) {
  if (!r || r.win.classList.contains('min')) return;
  if (!fromPop) { const i = stack.findIndex(s => s.el === r.win); if (i >= 0) popStack(r.win); }
  play('close');
  try { r.app.hide?.(r.el, r.state); } catch { /* nimic */ }
  const fin = () => { r.win.classList.add('min'); if (current === r) current = topVisible(); if (current) focusWin(current); updBar(); };
  if (current === r) { current = null; updBar(); }   // desktopul începe să apară imediat
  animateTo(r.win, dockRect(r.app.id), fin);
}
function quit(r, silent) {
  if (!r) return;
  const i = stack.findIndex(s => s.el === r.win); if (i >= 0) popStack(r.win);
  try { r.app.hide?.(r.el, r.state); r.app.kill?.(r.state); } catch { /* nimic */ }
  running.delete(r.app.id);
  if (current === r) current = null;
  const fin = () => { r.win.remove(); current = current || topVisible(); if (current) focusWin(current); updBar(); buildDock(); };
  if (silent || r.win.classList.contains('min')) fin();
  else { play('close'); animateTo(r.win, null, fin); }
  updBar();
}
hideApp = function (r, instant) { if (instant) { r.win.classList.add('min'); r.app.hide?.(r.el, r.state); return; } minimize(r); };
closeApp = function (r, fromPop) { minimize(r, fromPop); };
killApp = function (id) { const r = running.get(id); if (r) quit(r, true); };
goHome = function () {
  closeLayers(); closeMenu(); closeOverlays();
  if (root.classList.contains('expo')) expo(false);
  for (const r of [...running.values()]) if (!r.win.classList.contains('min')) minimize(r);
  desk.scrollTo({ top: 0, behavior: 'smooth' });
};

// ---------- Pastila de jos (telefon): atingi = acasă; tragi în sus = toate ferestrele; stânga/dreapta = altă aplicație ----------
(() => {
  let s = null;
  pill.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY, t: Date.now() }; pill.setPointerCapture(e.pointerId); pill.classList.add('act'); });
  pill.addEventListener('pointermove', e => {
    if (!s || !current) return;
    const dy = Math.min(0, e.clientY - s.y), dx = e.clientX - s.x;
    if (Math.abs(dy) > 10 || Math.abs(dx) > 10) current.win.style.transform = `translate(${dx * .4}px, ${dy * .5}px) scale(${1 + dy / 1600})`;
  });
  const end = e => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, dt = Date.now() - s.t; s = null; pill.classList.remove('act');
    if (current) current.win.style.transform = '';
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) return switchApp(dx < 0 ? 1 : -1);
    if (dy < -140 || (dy < -40 && dt > 450)) return expo();
    if (dy < -30 || (Math.abs(dx) < 10 && Math.abs(dy) < 10)) return goHome();
  };
  pill.addEventListener('pointerup', end); pill.addEventListener('pointercancel', () => { s = null; pill.classList.remove('act'); if (current) current.win.style.transform = ''; });
})();
function switchApp(dir) {
  const ids = [...running.keys()]; if (ids.length < 2 || !current) return;
  const i = ids.indexOf(current.app.id), n = ids[(i + dir + ids.length) % ids.length];
  const r = running.get(n), cur = current;
  vibrate();
  cur.win.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 100}%)` }], { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)' });
  setTimeout(() => {
    lastOrigin = null; openApp(n);
    r.win.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.25,1)' });
  }, 200);
}

// ===================================================================
// Toate ferestrele (privire de ansamblu)
// ===================================================================
let expoLbls = [];
function expo(on = !root.classList.contains('expo')) {
  closeMenu(); closeOverlays();
  expoLbls.forEach(l => l.remove()); expoLbls = [];
  if (!on) {
    root.classList.remove('expo');
    for (const r of running.values()) { r.win.style.transform = ''; r.win.style.opacity = ''; r.win.classList.remove('nox'); }
    setTimeout(() => { for (const r of running.values()) r.win.style.transition = ''; }, 450);
    expoBg.innerHTML = '';
    return;
  }
  const all = [...running.values()].sort((a, b) => (b.used || 0) - (a.used || 0));
  const list = all.slice(0, wide() ? 12 : 6);
  for (const r of all) r.win.classList.toggle('nox', !list.includes(r));
  root.classList.add('expo');
  expoBg.innerHTML = '';
  if (all.length > 1) expoBg.append(h('button', { class: 'oz-expo-all', onclick: e => { e.stopPropagation(); for (const r of all) quit(r, true); expo(true); } },
    `Închide toate (${all.length})`));
  if (!list.length) { expoBg.append(h('div', { class: 'oz-expo-empty' }, 'Nicio fereastră deschisă')); return; }
  const W = innerWidth, H = innerHeight, top = 50, bot = wide() ? 150 : 90;
  const n = list.length, cols = wide() ? Math.ceil(Math.sqrt(n)) : (n <= 1 ? 1 : 2), rows = Math.ceil(n / cols);
  const cw = W / cols, ch = (H - top - bot) / rows;
  list.forEach((r, i) => {
    const w = r.win;
    w.style.transition = 'none'; w.classList.remove('min');
    const b = w.getBoundingClientRect();
    const sc = Math.min((cw - 24) / b.width, (ch - 44) / b.height, wide() ? .9 : .62);
    const cx = (i % cols) * cw + cw / 2, cy = top + Math.floor(i / cols) * ch + (ch - 30) / 2;
    const dx = cx - (b.left + b.width / 2), dy = cy - (b.top + b.height / 2);
    requestAnimationFrame(() => { w.style.transition = ''; w.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`; });
    const lbl = h('div', { class: 'oz-expo-lbl', style: { left: cx + 'px', top: (cy + b.height * sc / 2 + 8) + 'px' } }, icon(r.app), r.app.name,
      h('button', { class: 'xx', 'aria-label': 'închide ' + r.app.name, onclick: e => { e.stopPropagation(); quit(r, true); expo(true); } }, '×'));
    D.append(lbl); expoLbls.push(lbl);
    const sh = w.querySelector('.ozw-shield');
    let y0 = null;
    sh.onpointerdown = e => { y0 = e.clientY; sh.setPointerCapture(e.pointerId); };
    sh.onpointermove = e => { if (y0 != null && e.clientY - y0 < 0) w.style.transform = `translate(${dx}px, ${dy + (e.clientY - y0)}px) scale(${sc})`; };
    sh.onpointerup = e => {
      const dd = y0 == null ? 0 : e.clientY - y0; y0 = null;
      if (dd < -90) { w.style.transform = `translate(${dx}px, ${-H}px) scale(${sc})`; w.style.opacity = '0'; setTimeout(() => { quit(r, true); expo(true); }, 260); return; }
      if (Math.abs(dd) < 10) { for (const x of list) if (x !== r) { x.win.classList.add('min'); x.app.hide?.(x.el, x.state); } expo(false); lastOrigin = null; openApp(r.app.id); return; }
      w.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`;
    };
  });
  expoBg.onclick = () => { for (const r of list) { r.win.classList.add('min'); if (current === r) current = null; } expo(false); current = null; updBar(); };
  if (!stack.some(s => s.el === expoBg)) pushStack(expoBg, () => expoBg.onclick?.());
}
const _expoOff = () => { const i = stack.findIndex(s => s.el === expoBg); if (i >= 0) stack.splice(i, 1); };
const __expo = expo;
expo = function (on) { const want = on === undefined ? !root.classList.contains('expo') : on; if (!want) _expoOff(); return __expo(want); };

// ===================================================================
// Lansatorul (toate aplicațiile, pe categorii)
// ===================================================================
const CATS = [
  ['Esențiale', 'fisiere notite muzica galerie browser cautare calculator ceas setari vremea calendar sarcini oameni'],
  ['Internet', 'browser descarcari citeste primite stiri radio podcast tv torente partajare tunel traducator wiki dex'],
  ['Media', 'muzica galerie foto tv radio podcast audiocarti biblioteca sunete camera reportofon voce filme'],
  ['Creație', 'desen pian beat foto convertor arhive cod jurnal'],
  ['Lumea', 'vremea harta radar cutremure cer meteoradar aer lansari glob soare cripto bani stiri retete'],
  ['Viața', 'calendar sarcini oameni buget obiceiuri jurnal agenda'],
  ['Jocuri', 'jocuri arcade sudoku quiz cuvant taram'],
  ['Sistem', 'sistem centru terminal servicii paznic automatizari spatiu curatenie copii continut asistent laborator buzunar desktop setari wikiro'],
];
function launcher() {
  if ($('#oz-launch')) return closeOverlays();
  closeMenu();
  const all = Object.values(APPS).filter(a => !a.hidden).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  const q = h('input', { class: 'q', type: 'search', placeholder: 'Caută o aplicație', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'go' });
  const cats = h('div', { class: 'cats' });
  const grid = h('div', { class: 'grid' });
  let cat = 'Toate';
  const box = h('div', { id: 'oz-launch', onclick: e => { if (e.target === box || e.target === grid) close(); } }, q, cats, grid);
  const close = () => { if (!box.isConnected) return; box.classList.add('bye'); setTimeout(() => box.remove(), 200); const i = stack.findIndex(s => s.el === box); if (i >= 0) popStack(box); };
  box._close = close;
  const render = () => {
    grid.innerHTML = '';
    const v = q.value.trim().toLowerCase();
    let list = all;
    if (v) list = all.filter(a => a.name.toLowerCase().includes(v) || a.id.includes(v) || a.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(v));
    else if (cat !== 'Toate') { const ids = CATS.find(c => c[0] === cat)[1].split(' '); list = ids.map(id => APPS[id]).filter(Boolean); }
    if (!list.length) grid.append(h('div', { class: 'none' }, 'Nicio aplicație cu numele ăsta. Apasă Enter ca să cauți peste tot.'));
    for (const a of list) {
      const b = h('button', { class: 'ga', onclick: () => { if (b.dataset.lp) return; close(); openApp(a.id); } }, icon(a), h('span', {}, a.name));
      longPress(b, () => menu(b, [
        { head: a.name },
        { icon: 'play', label: 'Deschide', run: () => { close(); openApp(a.id); } },
        dockIds().includes(a.id) ? { icon: 'x', label: 'Scoate din Dock', run: () => setDock(dockIds().filter(x => x !== a.id)) } : { icon: 'plus', label: 'Pune în Dock', run: () => setDock([...dockIds(), a.id]) },
        ...(a.live ? [{ icon: 'plus', label: 'Pune ca widget', run: () => { close(); pinWidget(a.id); } }] : []),
      ]));
      grid.append(b);
    }
    if (!reduce) [...grid.children].slice(0, 28).forEach((el, i) => el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: i * 12, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' }));
  };
  for (const c of ['Toate', ...CATS.map(c => c[0])]) {
    const b = h('button', { class: c === cat ? 'on' : '', onclick: () => { cat = c; q.value = ''; cats.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); render(); } }, c);
    cats.append(b);
  }
  q.addEventListener('input', render);
  q.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const f = grid.querySelector('.ga'); if (f) f.click(); else { close(); spotlight(q.value); } }
    if (e.key === 'Escape') close();
  });
  render();
  D.append(box);
  pushStack(box, () => { box.classList.add('bye'); setTimeout(() => box.remove(), 200); });
  if (wide()) setTimeout(() => q.focus(), 50);
}
function closeOverlays() {
  for (const id of ['oz-launch', 'oz-spot', 'oz-cc']) { const el = $('#' + id); if (el) el._close ? el._close() : el.remove(); }
}

// ===================================================================
// Căutarea rapidă (aplicații, comenzi, fișiere, web)
// ===================================================================
function spotlight(initial = '') {
  if ($('#oz-spot')) return closeOverlays();
  closeMenu();
  const inp = h('input', { type: 'search', placeholder: 'Caută aplicații, fișiere, comenzi sau pe web', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search', value: initial });
  const res = h('div', { class: 'res' });
  const box = h('div', { id: 'oz-spot', onclick: e => { if (e.target === box) close(); } }, h('div', { class: 'box' }, h('div', { class: 'in', html: ic('search', '') }, inp), res));
  const close = () => { if (!box.isConnected) return; box.remove(); const i = stack.findIndex(s => s.el === box); if (i >= 0) popStack(box); };
  box._close = close;
  let rows = [], sel = 0, seq = 0, t = 0;
  const row = (ico, t1, t2, run) => { const b = h('button', { class: 'r', onclick: () => { close(); run(); } }, ico, h('span', { class: 'tx' }, h('div', { class: 't1' }, t1), t2 ? h('div', { class: 't2' }, t2) : null)); rows.push(b); return b; };
  const mark = () => rows.forEach((r, i) => r.classList.toggle('sel', i === sel));
  const ACTIONS = () => [
    ['Blochează ecranul', 'lock', () => { goHome(); lockScreen(false); }],
    ['Arată desktopul', 'home', () => goHome()],
    ['Toate ferestrele', 'tasks', () => expo()],
    ['Schimbă fundalul', 'image', () => chooseWallpaper()],
    [prefs.light ? 'Temă întunecată' : 'Temă luminoasă', 'sun2', () => { prefs.light = !prefs.light; savePrefs(); }],
    ['Ecran complet', 'expand', () => toggleFull()],
    ['Adaugă un widget', 'plus', addWidget],
    ...(window.MZ_ACTIONS || []).map(a => [a.t1 || a.label || a.name, a.icon || 'bolt', a.run]).filter(a => a[0] && typeof a[2] === 'function'),
  ];
  const run = async () => {
    const v = inp.value.trim(), lo = v.toLowerCase(), my = ++seq;
    res.innerHTML = ''; rows = []; sel = 0;
    if (!v) {
      const rc = (() => { try { return JSON.parse(localStorage.getItem('mozaic-recent') || '[]'); } catch { return []; } })().filter(id => APPS[id]).slice(0, 6);
      if (rc.length) { res.append(h('div', { class: 'hd' }, 'Folosite recent')); for (const id of rc) res.append(row(icon(APPS[id]), APPS[id].name, '', () => openApp(id))); }
      mark(); return;
    }
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const nv = norm(v);
    const apps = Object.values(APPS).filter(a => !a.hidden && (norm(a.name).includes(nv) || a.id.includes(nv)))
      .sort((a, b) => (norm(b.name).startsWith(nv) - norm(a.name).startsWith(nv)) || a.name.localeCompare(b.name, 'ro')).slice(0, 6);
    if (apps.length) { res.append(h('div', { class: 'hd' }, 'Aplicații')); for (const a of apps) res.append(row(icon(a), a.name, '', () => openApp(a.id))); }
    const acts = ACTIONS().filter(a => norm(a[0]).includes(nv)).slice(0, 4);
    if (acts.length) { res.append(h('div', { class: 'hd' }, 'Comenzi')); for (const [n, i, f] of acts) res.append(row(icon({ icon: i, color: '#5b5f73' }), n, '', f)); }
    res.append(h('div', { class: 'hd' }, 'Internet'));
    res.append(row(icon({ icon: 'globe', color: '#1b7fe2' }), `Caută „${v}” pe web`, 'în browser', () => openApp('browser', 'https://www.bing.com/search?q=' + encodeURIComponent(v))));
    if (APPS.wiki) res.append(row(icon(APPS.wiki), `„${v}” pe Wikipedia`, '', () => openApp('browser', 'https://ro.wikipedia.org/w/index.php?search=' + encodeURIComponent(v))));
    mark();
    if (v.length < 2) return;
    const r = await api('/search?q=' + encodeURIComponent(v)).catch(() => ({ items: [] }));
    if (my !== seq || !r.items?.length) return;
    const fh = h('div', { class: 'hd' }, 'Fișiere');
    const frag = [fh];
    for (const it of r.items.slice(0, 6)) {
      const k = it.dir ? 'folder' : kindIcon(kindOf(it.name, it.mime));
      frag.push(row(icon({ icon: k, color: it.dir ? '#3d8bfd' : '#6b7080' }), it.name, parentOf(it.path), () => it.dir ? openApp('fisiere', it.path) : openFile(it.path, it)));
    }
    frag.push(row(icon({ icon: 'search', color: '#008272' }), 'Arată toate rezultatele', 'în Căutare', () => { openApp('cautare'); const st = running.get('cautare')?.state; if (st?.q) { st.q.value = v; st.q.dispatchEvent(new Event('input')); } }));
    // fișierele vin înaintea Internetului
    const netHd = [...res.querySelectorAll('.hd')].find(x => x.textContent === 'Internet');
    for (const f of frag) res.insertBefore(f, netHd);
    rows = [...res.querySelectorAll('.r')]; mark();
  };
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(rows.length - 1, sel + 1); mark(); rows[sel]?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); mark(); rows[sel]?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'Enter') { rows[sel]?.click(); }
    else if (e.key === 'Escape') close();
  });
  D.append(box);
  pushStack(box, () => box.remove());
  run();
  setTimeout(() => inp.focus(), 30);
}

// ===================================================================
// Centrul de control (+ notificările)
// ===================================================================
function controlCenter() {
  if ($('#oz-cc')) return closeOverlays();
  closeMenu();
  const pn = h('div', { class: 'pn' });
  const box = h('div', { id: 'oz-cc', onclick: e => { if (e.target === box) close(); } }, pn);
  const close = () => { if (!box.isConnected) return; box.classList.add('bye'); setTimeout(() => box.remove(), 180); const i = stack.findIndex(s => s.el === box); if (i >= 0) popStack(box); };
  box._close = close;
  const tg = (ico, label, sub, on, fn, span = 'c2') => {
    const b = h('button', { class: `c tg ${span}` + (on ? ' on' : ''), onclick: () => { fn(); render(); } }, h('i', { html: ic(ico, '') }), h('span', {}, label, sub ? h('small', {}, sub) : null));
    return b;
  };
  const render = () => {
    pn.innerHTML = '';
    const d = new Date();
    pn.append(h('div', { class: 'c c4', style: { display: 'flex', alignItems: 'baseline', gap: '10px', minHeight: '0' } },
      h('b', { style: { fontSize: '30px', fontWeight: '700', letterSpacing: '-1px' } }, hm(d)), h('span', { style: { opacity: .7 } }, `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]}`)));
    pn.append(
      tg(prefs.light ? 'sun2' : 'moon', prefs.light ? 'Luminos' : 'Întunecat', 'aspect', !prefs.light, () => { prefs.light = !prefs.light; savePrefs(); }),
      tg('bell', 'Sunete', prefs.sunete === false ? 'oprite' : 'pornite', prefs.sunete !== false, () => { prefs.sunete = prefs.sunete === false; savePrefs(); }),
      tg('bolt', 'Efecte', lite() ? 'ușoare (rapid)' : 'sticlă și mișcare', !lite(), () => { const l = !lite(); root.classList.toggle('oz-lite', l); prefs.oz_lite = l; savePrefs(); }),
      tg('expand', 'Ecran complet', fsOn() ? 'pornit' : 'oprit', !!fsOn(), () => toggleFull()));
    // muzica
    const tr = player.queue?.[player.i];
    if (tr) {
      const paused = $('#audio').paused;
      pn.append(h('div', { class: 'c c4' }, h('div', { class: 'np' },
        icon(APPS.muzica || { icon: 'music', color: '#e4405f' }),
        h('div', { class: 'tx' }, h('b', {}, tr.name || 'Melodie'), h('span', { style: { opacity: .65 } }, paused ? 'pe pauză' : 'se aude acum')),
        h('button', { class: 'bt', html: ic('prev', ''), 'aria-label': 'anterioara', onclick: () => { playAt(Math.max(0, player.i - 1)); setTimeout(render, 200); } }),
        h('button', { class: 'bt', html: ic(paused ? 'play' : 'pause', ''), 'aria-label': 'redă sau pauză', onclick: () => { const a = $('#audio'); a.paused ? a.play() : a.pause(); setTimeout(render, 100); } }),
        h('button', { class: 'bt', html: ic('next', ''), 'aria-label': 'următoarea', onclick: () => { nextTrack(); setTimeout(render, 200); } })),
        h('input', { type: 'range', min: 0, max: 1, step: .02, value: $('#audio').volume, 'aria-label': 'volum', oninput: e => { $('#audio').volume = +e.target.value; } })));
    }
    // culoarea de accent
    const sw = h('div', { class: 'sw' });
    for (const [n, c] of ACCENTS) sw.append(h('button', { class: prefs.accent === c ? 'on' : '', style: { background: c }, 'aria-label': n, title: n, onclick: () => { prefs.accent = c; savePrefs(); render(); } }));
    pn.append(h('div', { class: 'c c4' }, h('div', { class: 'hd' }, 'Culoare'), sw));
    pn.append(h('div', { class: 'c c4' }, h('div', { class: 'links' },
      h('button', { onclick: () => { close(); chooseWallpaper(); } }, 'Fundal'),
      h('button', { onclick: () => { close(); openApp('setari'); } }, 'Setări'),
      h('button', { onclick: () => { close(); goHome(); lockScreen(false); } }, 'Blochează'))));
    // notificări
    const nb = h('div', { class: 'c c4' }, h('div', { class: 'hd' }, h('span', {}, notes.length ? `Notificări (${notes.length})` : 'Notificări'),
      notes.length ? h('button', { onclick: () => { notes.length = 0; saveNotes(); updBadge(); render(); } }, 'Șterge tot') : null));
    if (!notes.length) nb.append(h('div', { style: { opacity: .6, fontSize: '13.5px', padding: '4px 2px' } }, 'Nimic nou. Totul e liniștit.'));
    notes.slice(0, 12).forEach((n, i) => { const e = h('div', { class: 'nt', style: { animationDelay: i * 30 + 'ms' } }, h('b', {}, n.title), n.text ? h('div', {}, n.text) : null, h('small', {}, ago(n.t))); nb.append(e); });
    pn.append(nb);
    pn.append(h('div', { class: 'c c4' }, h('div', { class: 'hd' }, 'Interfața'), h('div', { class: 'links' },
      h('button', { class: '', style: { background: 'var(--accent)' } }, 'Orizont'),
      h('button', { onclick: () => { location.href = '/'; } }, 'Metro'),
      h('button', { onclick: () => { location.href = '/clasic/'; } }, 'Clasic'))));
  };
  render();
  D.append(box);
  pushStack(box, () => { box.classList.add('bye'); setTimeout(() => box.remove(), 180); });
}
openCenter = controlCenter;
function updBadge() { ccBadge.textContent = notes.length > 9 ? '9+' : notes.length || ''; ccBadge.classList.toggle('on', notes.length > 0); }
const _notify = notify;
notify = function () { const r = _notify.apply(this, arguments); updBadge(); const b = D.querySelector('.banner:last-of-type'); if (b) b.onclick = () => { b.remove(); controlCenter(); }; return r; };
updBadge();

// ===================================================================
// Ecranul de blocare
// ===================================================================
const av = h('div', { class: 'oz-av' }, (localStorage.getItem('mozaic-user') || 'f')[0].toUpperCase());
$('#login').prepend(av);
$('#login h2').textContent = localStorage.getItem('mozaic-user') || 'Conectare';
$('#lg-pass').placeholder = 'Parola';
$('#lg-user').placeholder = 'Utilizator';
$('#login .btn').textContent = 'Intră';
$('#lk-hint').textContent = 'Atinge sau glisează în sus ca să deblochezi';
const _lock = lockScreen;
lockScreen = function () { root.classList.add('oz-locked'); closeOverlays(); closeMenu(); return _lock.apply(this, arguments); };
const _home = openHome;
openHome = function () {
  const first = !unlocked;
  root.classList.remove('oz-locked');
  const r = _home.apply(this, arguments);
  if (first) { buildDock(); tickBar(); if (!reduce) dock.animate([{ transform: 'translate(-50%, 120%)' }, { transform: 'translateX(-50%)' }], { duration: 600, delay: 150, easing: 'cubic-bezier(.2,.9,.25,1.12)', fill: 'backwards' }); checkPerf(); if (!store('tour')) setTimeout(tour, 900); }
  return r;
};
if (!unlocked) root.classList.add('oz-locked');

// ===================================================================
// Fluiditate: dacă telefonul nu ține pasul, trecem singuri pe efecte ușoare
// ===================================================================
function checkPerf() {
  if (prefs.oz_lite !== undefined || lite()) return;
  let n = 0, t0 = 0, worst = 0, last = 0;
  const f = t => {
    if (!t0) { t0 = last = t; }
    worst += (t - last) > 34 ? 1 : 0; last = t; n++;
    if (t - t0 < 2000) return requestAnimationFrame(f);
    const fps = n / ((t - t0) / 1000);
    if (fps < 30 || worst > n * .4) { root.classList.add('oz-lite'); prefs.oz_lite = true; savePrefs(); toast('Am trecut pe efecte ușoare, ca să meargă fluid'); }
  };
  setTimeout(() => requestAnimationFrame(f), 2500);
}

// ===================================================================
// Scurtături de tastatură
// ===================================================================
addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if (!unlocked) return;
  const mod = e.ctrlKey || e.metaKey;
  if ((mod || e.altKey) && e.code === 'Space') { e.preventDefault(); spotlight(); return; }
  if (e.key === 'Escape') {
    if (menuEl) { closeMenu(); return; }
    if ($('#oz-spot, #oz-launch, #oz-cc')) { closeOverlays(); return; }
    if (root.classList.contains('expo')) { expo(false); return; }
    if (!typing && stack.length) { e.preventDefault(); history.back(); }
    return;
  }
  if (mod && e.key === 'ArrowUp') { e.preventDefault(); expo(); return; }
  if (mod && e.key.toLowerCase() === 'd' && !typing) { e.preventDefault(); goHome(); return; }
  if (mod && e.key.toLowerCase() === 'm' && current) { e.preventDefault(); minimize(current); return; }
  if (mod && e.key.toLowerCase() === 'w' && current && e.shiftKey) { e.preventDefault(); quit(current); return; }
  if (!typing && !mod && e.key === '/' ) { e.preventDefault(); spotlight(); }
});

// ===================================================================
// Despre + turul de început
// ===================================================================
function about() {
  dialog((box, close) => {
    box.append(h('div', { style: { display: 'grid', placeItems: 'center', gap: '10px', textAlign: 'center' } },
      h('div', { style: { width: '72px', height: '72px', borderRadius: '50%', background: 'conic-gradient(from 200deg,#ffb347,#ff5f6d,#845ef7,#22d3ee,#ffb347)', boxShadow: '0 10px 30px rgba(0,0,0,.35)' } }),
      h('h3', {}, 'Orizont'), h('p', {}, `Un desktop adevărat, făcut pentru telefon. Rulează toate cele ${Object.keys(APPS).length} de aplicații Mozaic.`),
      h('p', { class: 'sub', style: { fontSize: '13px' } }, `Efecte: ${lite() ? 'ușoare' : 'complete'} · ${innerWidth}×${innerHeight}`)),
      h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => close() }, 'Bine')));
  });
}
function tour() {
  store('tour', 1);
  const steps = wide() ? [
    ['Bun venit în Orizont', 'Un desktop în toată regula: ferestre pe care le muți din bara de titlu și le mărești din colț.'],
    ['Dock-ul', 'Jos ai aplicațiile preferate. Primul buton deschide toate aplicațiile. Clic dreapta pe o iconiță ca s-o păstrezi sau s-o scoți.'],
    ['Scurtături', 'Ctrl+Space caută orice. Ctrl+↑ arată toate ferestrele. Ctrl+D arată desktopul. Esc te duce înapoi.'],
  ] : [
    ['Bun venit în Orizont', 'Un desktop în buzunar. Sus e bara de meniu, jos e Dock-ul cu aplicațiile tale.'],
    ['Dock-ul', 'Atinge o iconiță ca s-o deschizi. Glisează degetul peste Dock și iconițele se măresc. Primul buton arată toate aplicațiile.'],
    ['Pastila de jos', 'Când ești într-o aplicație: atinge pastila ca să te întorci pe desktop, trage în sus pentru toate ferestrele, trage stânga/dreapta ca să treci la altă aplicație.'],
    ['Bara de sus', 'Numele aplicației deschide meniul ei. Butoanele roșu și galben închid sau ascund aplicația. Dreapta: căutare și centrul de control.'],
  ];
  let i = 0;
  dialog((box, close) => {
    const t = h('h3'), p = h('p'), dots = h('div', { style: { display: 'flex', gap: '6px', justifyContent: 'center' } });
    const next = h('button', { class: 'btn acc' });
    const show = () => {
      t.textContent = steps[i][0]; p.textContent = steps[i][1];
      dots.innerHTML = ''; steps.forEach((_, k) => dots.append(h('i', { style: { width: '7px', height: '7px', borderRadius: '50%', background: k === i ? 'var(--accent)' : 'color-mix(in srgb, var(--fg) 25%, transparent)' } })));
      next.textContent = i < steps.length - 1 ? 'Mai departe' : 'Am înțeles';
      window.anim?.pop(t);
    };
    next.onclick = () => { if (++i >= steps.length) return close(); show(); };
    box.append(t, p, dots, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'Sari peste'), next));
    show();
  });
}

// pornire: dacă sesiunea e deja validă, intrăm direct
tickBar();
buildDock();
updBar();
window.oz = { openApp: (...a) => openApp(...a), expo: (...a) => expo(...a), launcher, spotlight, controlCenter, tour, goHome: () => goHome() };
})();
