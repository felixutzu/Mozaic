'use strict';
// Mozaic „la extrem”: motorul de animații, salutul de pe ecranul de start, paralaxă, sunete, notificări de pe server,
// tranziții „continuum” de la placă la aplicație, plăci care „trag cu ochiul”, fundal viu.
(() => {
document.head.append(h('style', {}, `
/* ---- puncte Metro de încărcare ---- */
.dots { position: relative; height: 20px; overflow: hidden; margin: 18px 0; }
.dots i { position: absolute; top: 8px; left: -10px; width: 5px; height: 5px; background: var(--accent); animation: dotrun 2.6s cubic-bezier(.2,.75,.8,.25) infinite; }
.dots i:nth-child(2) { animation-delay: .17s } .dots i:nth-child(3) { animation-delay: .34s } .dots i:nth-child(4) { animation-delay: .51s } .dots i:nth-child(5) { animation-delay: .68s }
@keyframes dotrun { 0% { left: -10px; opacity: 0 } 10% { opacity: 1 } 45%, 55% { left: 50% } 90% { opacity: 1 } 100% { left: 105%; opacity: 0 } }
/* ---- intrări pe rând ---- */
.fx-in { animation: fxIn .46s cubic-bezier(.1,.9,.2,1) backwards; }
@keyframes fxIn { from { opacity: 0; transform: translateX(40px) rotateY(-25deg); } }
.fx-pop { animation: fxPop .42s cubic-bezier(.2,1.6,.4,1) backwards; }
@keyframes fxPop { from { opacity: 0; transform: scale(.6); } }
.fx-shake { animation: fxShake .42s; }
@keyframes fxShake { 20%, 60% { transform: translateX(-8px) } 40%, 80% { transform: translateX(8px) } }
.fx-pulse { animation: fxPulse .9s ease-in-out 2; }
@keyframes fxPulse { 50% { transform: scale(1.06); filter: brightness(1.25); } }
/* ---- apăsare pe rânduri (efectul de înclinare Metro) ---- */
.item, .app-row, .sheet-it, .cn-note, .set-row { transition: transform .12s ease-out; }
.fx-press { transform: perspective(500px) rotateX(3deg) scale(.975) !important; }
/* ---- continuum: placa se deschide în aplicație ---- */
.fx-cont { position: fixed; z-index: 60; pointer-events: none; transform-origin: 0 0; transition: transform .3s cubic-bezier(.6,0,.3,1), opacity .3s; }
/* ---- salutul de pe start ---- */
#hello { padding: 34px 14px 6px; position: relative; will-change: transform; }
#hello .hi { font-size: 34px; font-weight: 200; line-height: 1.05; letter-spacing: -.5px; }
#hello .hi b { font-weight: 300; color: var(--accent); }
#hello .sub2 { color: var(--sub); font-size: 15px; margin-top: 6px; min-height: 20px; }
#hello .tick { margin-top: 10px; height: 22px; overflow: hidden; position: relative; font-size: 14px; }
#hello .tick div { position: absolute; left: 0; right: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: transform .5s cubic-bezier(.2,.8,.2,1), opacity .5s; }
#hello .tick div.out { transform: translateY(-100%); opacity: 0; }
#hello .tick div.pre { transform: translateY(100%); opacity: 0; }
#hello .tick b { color: var(--accent); font-weight: 400; }
#hello .caret { display: inline-block; width: 2px; height: .9em; background: var(--accent); margin-left: 3px; vertical-align: -2px; animation: caret 1s steps(1) infinite; }
@keyframes caret { 50% { opacity: 0; } }
/* ---- plăci care trag cu ochiul ---- */
.tile.peek .roll { transform: translateY(-38%); }
.tile .face.front svg.ic { transition: transform .5s cubic-bezier(.2,1.4,.4,1); }
.tile.bump .face.front svg.ic { transform: scale(1.18) rotate(-6deg); }
/* ---- fundal viu (aurore) ---- */
#aurora { position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: .55; overflow: hidden; }
#aurora i { position: absolute; width: 55%; height: 45%; border-radius: 50%; background: radial-gradient(circle, var(--accent), transparent 70%); animation: aur 22s ease-in-out infinite alternate; }
#aurora i:nth-child(2) { background: radial-gradient(circle, #8a2be2, transparent 70%); left: 40%; top: 30%; animation-duration: 28s; animation-delay: -6s; }
#aurora i:nth-child(3) { background: radial-gradient(circle, #00b4d8, transparent 70%); left: 10%; top: 60%; animation-duration: 34s; animation-delay: -12s; }
@keyframes aur { 0% { transform: translate(0,0) scale(1); } 50% { transform: translate(30%, 20%) scale(1.3); } 100% { transform: translate(-10%, 40%) scale(.9); } }
#start { isolation: isolate; }
.light #aurora { opacity: .25; }
/* ---- ecranul de blocare viu ---- */
#lk-extra { position: absolute; left: 22px; right: 22px; bottom: 120px; color: #fff; font-size: 15px; text-shadow: 0 1px 6px rgba(0,0,0,.5); }
#lk-extra div { display: flex; gap: 10px; align-items: center; margin-top: 8px; animation: fxIn .5s backwards; }
#lk-extra svg { width: 20px; height: 20px; flex: none; }
/* ---- val la atingere ---- */
.fx-ripple { position: absolute; border-radius: 50%; background: rgba(255,255,255,.35); transform: scale(0); animation: ripple .55s ease-out forwards; pointer-events: none; z-index: 5; }
@keyframes ripple { to { transform: scale(4); opacity: 0; } }
/* ---- banner de notificare mai viu ---- */
.banner { animation: bannerIn .45s cubic-bezier(.2,1.3,.4,1) !important; }
@keyframes bannerIn { from { transform: translateY(-120%) rotateX(-40deg); opacity: 0; } }
/* ---- dungi animate pentru bare de progres ---- */
.fx-stripes { background-image: linear-gradient(45deg, rgba(255,255,255,.25) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.25) 50%, rgba(255,255,255,.25) 75%, transparent 75%) !important; background-size: 20px 20px !important; animation: stripes .8s linear infinite; }
@keyframes stripes { to { background-position: 20px 0; } }
@media (prefers-reduced-motion: reduce) { #aurora i, .dots i { animation: none; } }
`));

// =====================================================================
// Motorul de animații (folosit de aplicații: anim.stagger, anim.pop, ...)
// =====================================================================
const anim = window.anim = {
  stagger(container, sel) {
    if (!container) return;
    const kids = sel ? [...container.querySelectorAll(sel)] : [...container.children];
    let k = 0;
    for (const el of kids) {
      if (!(el instanceof HTMLElement) || el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight + 40) break; // doar ce se vede
      el.classList.remove('fx-in'); void el.offsetWidth;
      el.style.animationDelay = Math.min(k++ * 35, 600) + 'ms';
      el.classList.add('fx-in');
      el.addEventListener('animationend', () => { el.classList.remove('fx-in'); el.style.animationDelay = ''; }, { once: true });
    }
  },
  pop(el) { if (!el) return; el.classList.remove('fx-pop'); void el.offsetWidth; el.classList.add('fx-pop'); el.addEventListener('animationend', () => el.classList.remove('fx-pop'), { once: true }); },
  shake(el) { if (!el) return; el.classList.remove('fx-shake'); void el.offsetWidth; el.classList.add('fx-shake'); el.addEventListener('animationend', () => el.classList.remove('fx-shake'), { once: true }); vibrate([20, 30, 20]); },
  pulse(el) { if (!el) return; el.classList.remove('fx-pulse'); void el.offsetWidth; el.classList.add('fx-pulse'); el.addEventListener('animationend', () => el.classList.remove('fx-pulse'), { once: true }); },
  count(el, from, to, ms = 700, fmt = v => Math.round(v).toLocaleString('ro-RO')) {
    if (!el) return;
    const t0 = performance.now(), id = (el._cnt = (el._cnt || 0) + 1);
    const step = t => {
      if (el._cnt !== id) return;
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  ripple(el, x, y) {
    const r = el.getBoundingClientRect(), s = Math.max(r.width, r.height) / 2;
    const d = h('span', { class: 'fx-ripple', style: { left: (x - r.left - s / 2) + 'px', top: (y - r.top - s / 2) + 'px', width: s + 'px', height: s + 'px' } });
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.append(d); setTimeout(() => d.remove(), 600);
  },
  dots: () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')),
};

// =====================================================================
// Rezervă pentru CORS: dacă o cerere GET spre alt site e blocată de browser, o repetăm prin serverul Mozaic (/api/fetch)
// =====================================================================
(() => {
  const of = window.fetch;
  window.fetch = async function (input, init) {
    try { return await of.apply(this, arguments); }
    catch (e) {
      const u = typeof input === 'string' ? input : input?.url;
      const m = (init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
      let abs; try { abs = new URL(u, location.href); } catch { throw e; }
      if (m !== 'GET' || abs.origin === location.origin || !/^https?:$/.test(abs.protocol)) throw e;
      const r = await of('/api/fetch?url=' + encodeURIComponent(abs.href), { headers: { 'x-mozaic': '1' } });
      if (!r.ok) throw e;
      const j = await r.json();
      return new Response(j.text, { status: j.status || 200, headers: { 'content-type': j.type || 'text/plain' } });
    }
  };
})();

// =====================================================================
// Un singur sunet odată: când pornește un <audio>/<video> (muzică, radio, TV, podcast), celelalte se opresc
// =====================================================================
(() => {
  const all = new Set();
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    all.add(this);
    if (!this.muted && !this.dataset.mix) for (const m of all) if (m !== this && !m.paused && !m.dataset.mix) { try { m.pause(); } catch { /* nimic */ } }
    return play.apply(this, arguments);
  };
})();

// =====================================================================
// Sunete Metro (generate, fără fișiere)
// =====================================================================
let actx = null;
const sfx = window.sfx = (kind) => {
  if (prefs.sunete === false) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    const tone = (f, at, dur, vol, type = 'sine', f2) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t + at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + dur);
      o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(vol, t + at + .008); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur);
      o.start(t + at); o.stop(t + at + dur + .02);
    };
    if (kind === 'tap') tone(1800, 0, .03, .035, 'triangle');
    else if (kind === 'open') { tone(520, 0, .12, .05, 'sine', 900); }
    else if (kind === 'close') { tone(900, 0, .1, .04, 'sine', 500); }
    else if (kind === 'unlock') { tone(440, 0, .18, .06, 'sine', 880); tone(880, .1, .25, .05); }
    else if (kind === 'notify') { tone(1175, 0, .14, .07); tone(1568, .11, .3, .07); }
    else if (kind === 'lock') { tone(700, 0, .08, .06, 'square'); tone(350, .06, .12, .05, 'square'); }
  } catch { /* fără sunet */ }
};
// clic discret la atingerea plăcilor și butoanelor
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('.tile, .round, .btn, .app-row, .item, .cn-q, nav button, .pv-heads button, .sheet-it');
  if (!t) return;
  sfx('tap');
  if (t.matches('.item, .app-row, .sheet-it, .cn-note, .set-row')) { t.classList.add('fx-press'); const up = () => { t.classList.remove('fx-press'); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); }
  if (t.matches('.tile, .btn, .cn-q')) anim.ripple(t, e.clientX, e.clientY);
}, true);

// =====================================================================
// Continuum: placa atinsă „se deschide” în aplicație, iar conținutul intră pe rând
// =====================================================================
let lastTile = null;
document.addEventListener('pointerdown', e => { const t = e.target.closest('.tile'); if (t) lastTile = t; }, true);
const _openApp = openApp;
openApp = function (id, arg) {
  const app = APPS[id];
  const fromTile = lastTile && lastTile.dataset.id === id && lastTile.isConnected && !current ? lastTile : null;
  lastTile = null;
  if (app && !app.url) {
    sfx('open');
    if (fromTile && !editMode) {
      const r = fromTile.getBoundingClientRect(), d = $('#device').getBoundingClientRect();
      const ghost = h('div', { class: 'fx-cont', style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', background: getComputedStyle(fromTile).backgroundColor } });
      document.body.append(ghost);
      requestAnimationFrame(() => {
        ghost.style.transform = `translate(${d.left - r.left}px, ${d.top - r.top}px) scale(${d.width / r.width}, ${d.height / r.height})`;
        ghost.style.opacity = '0.0';
      });
      setTimeout(() => ghost.remove(), 340);
    }
  }
  const res = _openApp.call(this, id, arg);
  // conținutul aplicației intră pe rând (după animația de deschidere)
  setTimeout(() => {
    const r = running.get(id);
    if (r && current === r) anim.stagger(r.el, '.item, .set-row, .app-head, .pv-heads, .appbar .ab, .crumbs');
  }, 300);
  return res;
};
const _goHome = goHome;
goHome = function () { if (current) sfx('close'); return _goHome.apply(this, arguments); };

// =====================================================================
// Salutul de pe ecranul de start + rândul de informații care se schimbă
// =====================================================================
const hello = h('div', { id: 'hello' }, h('div', { class: 'hi' }), h('div', { class: 'sub2' }), h('div', { class: 'tick' }));
$('#start').prepend(hello);
$('#start').prepend(h('div', { id: 'aurora' }, h('i'), h('i'), h('i')));
function greeting() {
  const hr = new Date().getHours();
  return hr < 5 ? 'noapte bună' : hr < 11 ? 'bună dimineața' : hr < 18 ? 'bună ziua' : hr < 22 ? 'bună seara' : 'noapte bună';
}
let typed = '';
function typeHello() {
  const name = (window.ME?.name || localStorage.getItem('mozaic-user') || 'admin').split(' ')[0];
  const full = `${greeting()},\n${name}`;
  if (typed === full) return;
  typed = full;
  const el = hello.querySelector('.hi');
  let i = 0;
  const step = () => {
    const s = full.slice(0, i);
    const [a, b = ''] = s.split('\n');
    el.innerHTML = '';
    el.append(a, h('br'), h('b', {}, b), h('span', { class: 'caret' }));
    if (i++ < full.length) setTimeout(step, 28 + Math.random() * 40);
    else setTimeout(() => el.querySelector('.caret')?.remove(), 2500);
  };
  step();
}
const tickItems = [];
let tickI = 0;
async function gatherTicks() {
  const out = [];
  const d = new Date();
  out.push(['', `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]}`]);
  try { const s = await api('/sys'); out.push(['procesor ', `${s.cpu}%`, ` · memorie ${size(s.mem.total - s.mem.avail)}`]); if (s.disk) out.push(['', size(s.disk.free), ' liberi pe server']); } catch { /* ignorat */ }
  try { const r = await api('/dl'); const run = r.items.filter(x => x.state === 'running'); if (run.length) out.push(['se descarcă ', `${run.length}`, ` · ${run[0].name || 'fișier'} ${Math.round(run[0].pct)}%`]); } catch { /* ignorat */ }
  try { const r = await api('/clip'); if (r.items[0]?.text) out.push(['buzunar: ', '', r.items[0].text.slice(0, 50)]); } catch { /* ignorat */ }
  try { const r = await api('/watch'); const ch = r.items.filter(w => w.changedAt && Date.now() - w.changedAt < 864e5); if (ch.length) out.push(['paznic: ', `${ch.length}`, ` pagini schimbate azi`]); } catch { /* ignorat */ }
  try { const r = await api('/read'); const n = r.items.filter(x => !x.done && x.state === 'done').length; if (n) out.push(['', `${n}`, ` articole de citit`]); } catch { /* ignorat */ }
  try {
    const cal = await fetch(fileUrl('/.mozaic/calendar.json'), { cache: 'no-store' }).then(r => r.ok ? r.json() : []);
    const next = cal.filter(e => new Date(e.start) > d).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (next) out.push(['urmează: ', next.start.slice(11, 16), ` ${next.titlu}${next.start.slice(0, 10) !== d.toISOString().slice(0, 10) ? ' (' + next.start.slice(8, 10) + '.' + next.start.slice(5, 7) + ')' : ''}`]);
  } catch { /* ignorat */ }
  if (player?.queue?.length && !$('#audio').paused) out.push(['♪ ', '', player.queue[player.i]?.name || '']);
  tickItems.splice(0, tickItems.length, ...out);
}
function nextTick() {
  if (!tickItems.length) return;
  const box = hello.querySelector('.tick');
  const [a, b, c] = tickItems[tickI++ % tickItems.length];
  const el = h('div', { class: 'pre' }, a, b ? h('b', {}, b) : null, c || '');
  box.append(el); void el.offsetWidth;
  for (const old of [...box.children].slice(0, -1)) { old.classList.add('out'); setTimeout(() => old.remove(), 600); }
  el.classList.remove('pre');
}
hello.querySelector('.sub2').textContent = '';
setInterval(() => { if (unlocked && !current) nextTick(); }, 3800);
setInterval(() => { if (unlocked && !document.hidden) gatherTicks(); }, 30000);

// salutul se estompează la derulare; fundalul stă fix
$('#start').addEventListener('scroll', () => {
  const y = $('#start').scrollTop;
  hello.style.transform = `translateY(${y * 0.35}px)`; hello.style.opacity = Math.max(0, 1 - y / 220);
  }, { passive: true });
// =====================================================================
// Plăcile: „trag cu ochiul” (spatele apare pe jumătate) și iconițele „tresar”
// =====================================================================
setInterval(() => {
  // înlocuit de lib/miscare.js (flip 3D programat); rămâne doar „tresăritul” iconițelor, rar, cu animații complete
  if (!unlocked || current || editMode || document.hidden || document.documentElement.dataset.anim !== 'complete' || Math.random() < .7) return;
  const tiles = [...document.querySelectorAll('#tiles .tile')].filter(t => { const r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  if (!tiles.length) return;
  const t = tiles[Math.floor(Math.random() * tiles.length)];
  const L = live[t.dataset.key];
  if (!L?.hasBack) { t.classList.add('bump'); setTimeout(() => t.classList.remove('bump'), 500); }
}, 2300);
// la intrarea pe start, plăcile apar în val (deja există) + salutul se tastează
const _animIn = animateTilesIn;
animateTilesIn = function () { _animIn.apply(this, arguments); if (!current) { typeHello(); gatherTicks().then(nextTick); } };

// =====================================================================
// Notificări de pe server (descărcări, paznic, securitate, fișiere primite…)
// =====================================================================
let noteGen = 0;
async function serverNotes() {
  const my = ++noteGen;
  let since = Date.now();
  while (my === noteGen) {
    if (!unlocked) { await new Promise(r => setTimeout(r, 3000)); continue; }
    try {
      const r = await fetch('/api/notes/wait?since=' + since, { cache: 'no-store' });
      if (!r.ok) { await new Promise(r2 => setTimeout(r2, 5000)); continue; }
      const j = await r.json();
      for (const n of (j.items || []).reverse()) { since = Math.max(since, n.t); notify(n.title, n.body); sfx('notify'); }
    } catch { await new Promise(r2 => setTimeout(r2, 4000)); }
  }
}
serverNotes();

// =====================================================================
// Ecranul de blocare: notificări, ce urmează, ce cântă
// =====================================================================
const lkx = h('div', { id: 'lk-extra' });
$('#lock').append(lkx);
async function renderLock() {
  if (unlocked) return;
  lkx.innerHTML = '';
  const rows = [];
  if (notes.length) rows.push(['bell', `${notes.length} ${notes.length === 1 ? 'notificare' : 'notificări'} · ${notes[0].title}`]);
  try {
    const cal = await fetch(fileUrl('/.mozaic/calendar.json'), { cache: 'no-store' }).then(r => r.ok ? r.json() : []);
    const d = new Date(), today = d.toISOString().slice(0, 10);
    const next = cal.filter(e => new Date(e.start) > d && e.start.slice(0, 10) === today).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (next) rows.push(['clock', `${next.start.slice(11, 16)} ${next.titlu}`]);
  } catch { /* neconectat */ }
  if (!$('#audio').paused && player?.queue?.[player.i]) rows.push(['music', player.queue[player.i].name]);
  for (const [i, t] of rows) lkx.append(h('div', { html: ic(i, '') }, t));
}
setInterval(renderLock, 20000);
const _lock = lockScreen;
lockScreen = function (needLogin) { sfx('lock'); const r = _lock.apply(this, arguments); setTimeout(renderLock, 100); return r; };
const _openHome = openHome;
openHome = function () { if (!unlocked) sfx('unlock'); typed = ''; return _openHome.apply(this, arguments); };

// =====================================================================
// Plăcile noi apar pe start (o singură dată, pentru aplicațiile adăugate acum)
// =====================================================================
const NEW_TILES = [
  { id: 'calendar', size: 'w' }, { id: 'stiri', size: 'w' }, { id: 'sarcini', size: 'm' }, { id: 'oameni', size: 'm' },
  { id: 'buzunar', size: 'm' }, { id: 'descarcari', size: 'm' }, { id: 'radio', size: 'm' }, { id: 'bani', size: 'm' },
  { id: 'paznic', size: 's' }, { id: 'securitate', size: 's' }, { id: 'spatiu', size: 's' }, { id: 'scanner', size: 's' },
  { id: 'citeste', size: 'm' }, { id: 'primite', size: 's' }, { id: 'automatizari', size: 's' }, { id: 'partajare', size: 's' },
  { id: 'cos', size: 's' }, { id: 'tunel', size: 's' },
];
const NEW_TILES2 = [
  { id: 'centru', size: 'w' }, { id: 'aspect', size: 's' }, { id: 'meteoradar', size: 'm' }, { id: 'glob', size: 'm' }, { id: 'lansari', size: 'm' }, { id: 'cripto', size: 's' }, { id: 'aer', size: 's' }, { id: 'soare', size: 's' },
  { id: 'tv', size: 'w' }, { id: 'harta', size: 'm' }, { id: 'radar', size: 'm' }, { id: 'pian', size: 'm' }, { id: 'camera', size: 'm' },
  { id: 'sunete', size: 'm' }, { id: 'cer', size: 'm' }, { id: 'podcast', size: 's' }, { id: 'cutremure', size: 's' }, { id: 'laborator', size: 's' },
  { id: 'reportofon', size: 's' }, { id: 'desen', size: 's' }, { id: 'beat', size: 's' }, { id: 'dex', size: 's' }, { id: 'wiki', size: 's' },
];
addEventListener('DOMContentLoaded', () => {
  if (prefs.extremV === 1) {
    prefs.extremV = 4;
    const base = prefs.tiles || DEFAULT_TILES.slice(), have = new Set(base.map(t => t.id));
    const add = NEW_TILES2.filter(t => !have.has(t.id) && APPS[t.id]);
    prefs.tiles = [...base.slice(0, 3), ...add, ...base.slice(3)];
    savePrefs(); if (tilesBuilt) buildStart();
    return;
  }
  if (prefs.extremV === 2) {
    prefs.extremV = 4;
    const base = prefs.tiles || DEFAULT_TILES.slice(), have = new Set(base.map(t => t.id));
    const add = [{ id: 'centru', size: 'w' }, { id: 'meteoradar', size: 'm' }, { id: 'glob', size: 'm' }, { id: 'lansari', size: 'm' }, { id: 'cripto', size: 's' }, { id: 'aer', size: 's' }, { id: 'soare', size: 's' }].filter(t => !have.has(t.id) && APPS[t.id]);
    prefs.tiles = [...base.slice(0, 1), ...add, ...base.slice(1)];
    savePrefs(); if (tilesBuilt) buildStart();
    return;
  }
  if (prefs.extremV === 3) {
    prefs.extremV = 4;
    const base = prefs.tiles || DEFAULT_TILES.slice();
    if (!base.some(t => t.id === 'aspect')) { prefs.tiles = [...base.slice(0, 1), { id: 'aspect', size: 's' }, ...base.slice(1)]; savePrefs(); if (tilesBuilt) buildStart(); }
    return;
  }
  if (prefs.extremV === 4) {
    prefs.extremV = 5;
    const base = prefs.tiles || DEFAULT_TILES.slice(), have = new Set(base.map(t => t.id));
    const add = [['biblioteca','m'],['audiocarti','m'],['traducator','s'],['retete','m'],['filme','m'],['buget','m'],['obiceiuri','s'],['jurnal','s'],['sudoku','s'],['quiz','s'],['cuvant','m']].filter(([id]) => !have.has(id)).map(([id, size]) => ({ id, size }));
    prefs.tiles = [...base, ...add]; savePrefs(); if (tilesBuilt) buildStart();
    return;
  }
  if (prefs.extremV === 5) {   // runda 3: unelte și aplicații noi
    prefs.extremV = 6;
    const base = prefs.tiles || DEFAULT_TILES.slice(), have = new Set(base.map(t => t.id));
    const add = [['torente','m'],['asistent','m'],['voce','s'],['convertor','s'],['arhive','s'],['continut','s'],['foto','s'],['arcade','m'],['wikiro','m'],['copii','s'],['curatenie','s'],['cod','s'],['servicii','s']].filter(([id]) => !have.has(id) && APPS[id]).map(([id, size]) => ({ id, size }));
    prefs.tiles = [...base, ...add]; savePrefs(); if (tilesBuilt) buildStart();
    return;
  }
  if (prefs.extremV === 6) {
    prefs.extremV = 7;
    const base = prefs.tiles || DEFAULT_TILES.slice();
    if (!base.some(t => t.id === 'torente') && APPS.torente) { prefs.tiles = [...base, { id: 'torente', size: 'm' }]; savePrefs(); if (tilesBuilt) buildStart(); }
    return;
  }
  if (prefs.extremV >= 7) return;
  prefs.extremV = 7;
  const base = prefs.tiles || DEFAULT_TILES.slice();
  const have = new Set(base.map(t => t.id));
  // aplicațiile noi se pun sus, după primele plăci, ca să se vadă imediat
  const add = [...NEW_TILES, ...NEW_TILES2, { id: 'meteoradar', size: 'm' }, { id: 'glob', size: 'm' }, { id: 'lansari', size: 'm' }, { id: 'cripto', size: 's' }, { id: 'aer', size: 's' }, { id: 'soare', size: 's' }].filter(t => !have.has(t.id) && APPS[t.id]);
  prefs.tiles = [...base.slice(0, 1), ...add.slice(0, 2), ...base.slice(1, 6), ...add.slice(2), ...base.slice(6)];
  if (prefs.sunete === undefined) prefs.sunete = true;
  savePrefs();
  if (tilesBuilt) buildStart();
});
// la reconstruirea startului, plăcile noi primesc și ele animația
})();
