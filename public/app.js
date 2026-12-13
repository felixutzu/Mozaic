'use strict';
// Mozaic — sistem tactil în browser: ecran de blocare, plăci vii, aplicații.

const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
};

// ---------- Iconițe (linii albe, stil simplu) ----------
const P = {
  atelier3d: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  forja: '<path d="M3 8h13c0 3-2 5-5 5H9v3h5v3H6v-3h2v-3C5 13 3 11 3 8zM16 8l4-2M7 4l1 2M11 3v2"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z"/>',
  note: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 11h8M8 15h8M8 19h5"/>',
  term: '<rect x="2" y="4" width="20" height="16"/><path d="M6 9l3 3-3 3M12 15h6"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  image: '<rect x="3" y="4" width="18" height="16"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>',
  gauge: '<path d="M3 15a9 9 0 0 1 18 0"/><path d="M12 15l5-5"/><circle cx="12" cy="15" r="1.5"/><path d="M3 19h18"/>',
  calc: '<rect x="5" y="2" width="14" height="20"/><path d="M8 6h8v4H8zM8 14h0M12 14h0M16 14h0M8 18h0M12 18h0M16 18h0" stroke-linecap="round" stroke-width="2.6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="7"/>',
  tree: '<path d="M12 2l6 8h-3l4 6H5l4-6H6z"/><path d="M12 16v6"/>',
  monitor: '<rect x="2" y="3" width="20" height="14"/><path d="M8 21h8M12 17v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  fwd: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  home: '<rect x="3" y="3" width="8" height="10"/><rect x="13" y="3" width="8" height="6"/><rect x="13" y="11" width="8" height="10"/><rect x="3" y="15" width="8" height="6"/>',
  tasks: '<rect x="6" y="5" width="12" height="14"/><path d="M2 8v8M22 8v8"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  upload: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  download: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  up: '<path d="M12 20V5M5 11l7-7 7 7"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
  next: '<path d="M5 5l10 7-10 7zM18 5v14"/>',
  prev: '<path d="M19 5L9 12l10 7zM6 5v14"/>',
  shuffle: '<path d="M3 6h4l10 12h4M3 18h4l3-3.6M14 9.6L17 6h4M18 3l3 3-3 3M18 15l3 3-3 3"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  logout: '<path d="M10 4H4v16h6M14 8l4 4-4 4M18 12H9"/>',
  file: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5"/>',
  video: '<rect x="2" y="5" width="14" height="14"/><path d="M16 10l6-4v12l-6-4"/>',
  play2: '<circle cx="12" cy="12" r="10" fill="rgba(0,0,0,.4)"/><path d="M10 8l6 4-6 4z" fill="#fff"/>',
  lock: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
  x: '<path d="M5 5l14 14M19 5L5 19"/>',
  resize: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  sun2: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};
P.globe = P.globe || '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18"/>';
P.info = P.info || '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>';
const ic = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${P[name] || P.file}</svg>`;
const icEl = (name, cls) => { const t = document.createElement('template'); t.innerHTML = ic(name, cls); return t.content.firstChild; };

// ---------- Utilitare ----------
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const pad = n => String(n).padStart(2, '0');
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
function size(b) {
  if (b == null) return '';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return (i ? b.toFixed(b < 10 ? 1 : 0) : b) + ' ' + u[i];
}
function ago(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'acum';
  if (s < 3600) return `acum ${Math.floor(s / 60)} min`;
  if (s < 86400) return `acum ${Math.floor(s / 3600)} h`;
  const d = new Date(ms);
  return `${d.getDate()} ${LUNI[d.getMonth()].slice(0, 3)}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
function dur(s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + pad(s % 60); }
function uptime(s) {
  const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return (d ? d + ' zile ' : '') + (hh ? hh + ' h ' : '') + m + ' min';
}
const fileUrl = (p, dl) => '/api/file?path=' + encodeURIComponent(p) + (dl ? '&dl=1' : '');
const baseName = p => p.split('/').pop();
const noExt = n => n.replace(/\.[^.]+$/, '');
const joinPath = (a, b) => (a.endsWith('/') ? a : a + '/') + b;
const parentOf = p => p.replace(/\/[^/]+\/?$/, '') || '/';
const TEXT_EXT = /\.(txt|md|json|js|ts|css|html?|xml|ya?ml|ini|conf|cfg|sh|py|log|csv|env|toml|sql|c|h|cpp|java|go|rs|php|rb)$/i;
const kindOf = (name, mime) => {
  if (mime?.startsWith('image/')) return 'image';
  if (mime?.startsWith('audio/')) return 'audio';
  if (mime?.startsWith('video/')) return 'video';
  if (TEXT_EXT.test(name) || /^\.[^.]+$/.test(name)) return 'text';
  if (mime === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (/\.(docx?|odt|rtf)$/i.test(name)) return 'doc';       // viz: tipuri deschise de apps/vizualizare.js
  if (/\.(xlsx?|xlsm|ods)$/i.test(name)) return 'sheet';
  return 'other';
};
const kindIcon = k => ({ image: 'image', audio: 'music', video: 'video', text: 'note' }[k] || 'file');

async function api(path, opts = {}) {
  const init = { method: opts.method || (opts.json ? 'POST' : 'GET'), headers: { 'x-mozaic': '1' } };
  if (opts.json) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
  else if (opts.body != null) init.body = opts.body;
  const r = await fetch('/api' + path, init);
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/login') { lockScreen(true); throw new Error('Sesiunea a expirat.'); }
  if (!r.ok) throw new Error(j.error || 'Eroare ' + r.status);
  return j;
}

// ---------- Setări salvate ----------
const ACCENTS = [
  ['lime', '#a4c400'], ['verde', '#60a917'], ['smarald', '#008a00'], ['turcoaz', '#00aba9'],
  ['cyan', '#1ba1e2'], ['cobalt', '#0050ef'], ['indigo', '#6a00ff'], ['violet', '#aa00ff'],
  ['roz', '#f472d0'], ['magenta', '#d80073'], ['purpuriu', '#a20025'], ['roșu', '#e51400'],
  ['portocaliu', '#fa6800'], ['chihlimbar', '#f0a30a'], ['galben', '#e3c800'], ['maro', '#825a2c'],
  ['oliv', '#6d8764'], ['oțel', '#647687'], ['mov', '#76608a'], ['bej', '#87794e'],
];
const prefs = Object.assign({ accent: '#1ba1e2', light: false, hidden: false }, JSON.parse(localStorage.getItem('mozaic') || '{}'));
// preferințele se țin pe server, pe profil (aceleași plăci și aceeași temă în orice browser);
// câteva rămân doar pe acest dispozitiv (modul birou, modul ușor)
const PREFS_LOCAL = ['birou', 'v2lite', 'autoFull'];
let ME = null, prefsSynced = false, prefsT = 0;
const prefsForServer = () => { const o = { ...prefs }; for (const k of PREFS_LOCAL) delete o[k]; return o; };
const pushPrefs = () => api('/prefs', { method: 'PUT', json: { prefs: prefsForServer() } }).catch(() => {});
function savePrefs() {
  localStorage.setItem('mozaic', JSON.stringify(prefs)); applyPrefs();
  if (prefsSynced) { clearTimeout(prefsT); prefsT = setTimeout(pushPrefs, 900); }
}
addEventListener('pagehide', () => { if (prefsSynced && prefsT) { clearTimeout(prefsT); prefsT = 0; fetch('/api/prefs', { method: 'PUT', keepalive: true, headers: { 'x-mozaic': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ prefs: prefsForServer() }) }).catch(() => {}); } });
// aplicațiile pe care un profil de prieten nu le are (au nevoie de acces la server)
const ADMIN_APPS = ['terminal', 'taram', 'desktop', 'asistent', 'centru', 'convertor', 'copii', 'continut', 'curatenie', 'voce', 'wikiro', 'cod', 'servicii', 'arhive', 'browser',
  'descarcari', 'citeste', 'primite', 'buzunar', 'partajare', 'tunel', 'procese', 'torente', 'paznic', 'automatizari', 'forja', 'atelier3d', 'sanatate', 'gaseste'];
// după autentificare: cine sunt și preferințele mele de pe server
async function loadProfile() {
  ME = await api('/me'); window.ME = ME;
  if (ME.role !== 'admin') for (const id of ADMIN_APPS) delete APPS[id];
  document.documentElement.classList.toggle('mz-guest', ME.role !== 'admin');
  let r = null; try { r = await api('/prefs'); } catch { /* fără server: rămân cele locale */ }
  const mine = localStorage.getItem('mozaic-owner');
  const keepLocal = Object.fromEntries(PREFS_LOCAL.filter(k => k in prefs).map(k => [k, prefs[k]]));
  if (r && r.prefs) { for (const k of Object.keys(prefs)) delete prefs[k]; Object.assign(prefs, { accent: '#1ba1e2', light: false, hidden: false }, r.prefs, keepLocal); }
  else if ((mine && mine !== ME.user) || (!mine && ME.role !== 'admin')) { for (const k of Object.keys(prefs)) delete prefs[k]; Object.assign(prefs, { accent: '#1ba1e2', light: false, hidden: false, extremV: 7, sunete: true }); }
  localStorage.setItem('mozaic-owner', ME.user);
  prefsSynced = true;
  savePrefs();
  if (!(r && r.prefs)) pushPrefs();
  if (tilesBuilt) buildStart();
}
function applyPrefs() {
  document.documentElement.style.setProperty('--accent', prefs.accent);
  $('#device').classList.toggle('light', !!prefs.light);
  document.querySelector('meta[name=theme-color]').content = prefs.light ? '#ffffff' : '#000000';
  window.MZAspect?.apply();
}
applyPrefs();

// ---------- Mărimea plăcilor ----------
// densitatea grilei de plăci: normală = 4 coloane pe telefon; deasă ×1,5; foarte deasă ×2 (număr par, ca plăcile late să se alinieze)
const GRID_DENS = [['normal', 'normală', 1], ['dens', 'deasă', 1.5], ['max', 'foarte deasă', 2]];
const gridMul = () => (GRID_DENS.find(g => g[0] === prefs.grila) || GRID_DENS[0])[2];
const denseCols = base => { const m = gridMul(); if (m === 1) return base; let c = Math.round(base * m); if (c % 2) c++; return c; };
// coloane + unitate; --tz micșorează conținutul plăcilor în aceeași proporție, ca să arate la fel, doar mai mic
// spațiul dintre plăci scade odată cu plăcile (grila deasă) și urmează densitatea aleasă în Setări → aspect;
// lățimea câștigată trece în plăci. g0 = spațiul cu care a calculat apelantul.
const gridGap = () => ({ 1: 1, 1.5: .7, 2: .5 }[gridMul()] || 1), densGap = () => ({ compact: .75, aerisit: 1.4 }[prefs.densitate] || 1);
function setGrid(cols, u, uBase, g0 = 8) {
  const r = document.documentElement.style;
  const g = Math.max(2, Math.round(g0 * gridGap() * densGap())), gb = Math.round(g0 * densGap());
  u = Math.floor(u + (cols - 1) * (g0 - g) / cols); uBase = Math.floor(uBase + 3 * (g0 - gb) / 4);
  r.setProperty('--gap', g + 'px');
  if (cols === 4 && u === uBase) r.removeProperty('--cols'); else r.setProperty('--cols', cols);
  r.setProperty('--u', u + 'px');
  if (u < uBase) r.setProperty('--tz', (u / uBase).toFixed(3)); else r.removeProperty('--tz');
  document.documentElement.classList.toggle('grid-dense', u < uBase);
}
function layout() {
  const w = $('#device').clientWidth;
  const uBase = Math.floor((w - 24 - 3 * 8) / 4), cols = denseCols(4);
  setGrid(cols, Math.floor((w - 24 - (cols - 1) * 8) / cols), uBase);
}
addEventListener('resize', layout); layout();

// ---------- Ceas ----------
function tickClock() {
  const d = new Date();
  $('#st-time').textContent = hm(d);
  $('#lk-time').textContent = hm(d);
  $('#lk-day').textContent = ZILE[d.getDay()];
  $('#lk-date').textContent = `${d.getDate()} ${LUNI[d.getMonth()]}`;
}
setInterval(tickClock, 1000); tickClock();

// ---------- Ecran de blocare ----------
let unlocked = false;
function lockScreen(needLogin) {
  unlocked = false;
  const lk = $('#lock');
  lk.classList.remove('hidden'); lk.style.transform = '';
  $('#home').classList.add('hidden'); $('#nav').classList.add('hidden');
  if (needLogin) showLogin();
}
function showLogin() {
  $('#login').classList.remove('hidden'); $('#lk-hint').classList.add('hidden');
  const u = $('#lg-user');
  if (!u.value) u.value = localStorage.getItem('mozaic-user') || 'admin';
  setTimeout(() => (u.value ? $('#lg-pass') : u).focus(), 300);
}
async function tryUnlock() {
  try { await loadProfile(); openHome(); }
  catch { showLogin(); }
}
function openHome() {
  unlocked = true;
  const lk = $('#lock');
  lk.style.transform = 'translateY(-100%)';
  setTimeout(() => lk.classList.add('hidden'), 360);
  $('#home').classList.remove('hidden'); $('#nav').classList.remove('hidden');
  $('#login').classList.add('hidden'); $('#lk-hint').classList.remove('hidden');
  layout();
  if (!tilesBuilt) buildStart();
  animateTilesIn();
  refreshLive();
}
(() => {
  const lk = $('#lock'); let y0 = null, dy = 0;
  lk.addEventListener('pointerdown', e => { if (e.target.closest('#login')) return; y0 = e.clientY; dy = 0; lk.style.transition = 'none'; });
  lk.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.min(0, e.clientY - y0); lk.style.transform = `translateY(${dy}px)`; });
  const end = () => {
    if (y0 == null) return; y0 = null; lk.style.transition = '';
    lk.style.transform = '';
    if (dy < -80 || Math.abs(dy) < 6) tryUnlock();
  };
  lk.addEventListener('pointerup', end); lk.addEventListener('pointercancel', end);
  addEventListener('keydown', e => { if (!unlocked && $('#login').classList.contains('hidden') && (e.key === 'Enter' || e.key === ' ')) tryUnlock(); });
})();
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  $('#lg-err').textContent = '';
  try {
    await api('/login', { json: { user: $('#lg-user').value.trim(), pass: $('#lg-pass').value } });
    localStorage.setItem('mozaic-user', $('#lg-user').value.trim());
    $('#lg-pass').value = ''; $('#lg-pass').blur();
    if (ME && ME.user !== $('#lg-user').value.trim().toLowerCase() && ME.user.toLowerCase() !== $('#lg-user').value.trim().toLowerCase()) return location.reload();
    await loadProfile();
    openHome();
  } catch (err) { $('#lg-err').textContent = err.message; }
});

// ---------- Interfață comună ----------
let toastEl = null, toastT = 0;
function toast(msg, ms = 2200) {
  toastEl?.remove(); clearTimeout(toastT);
  toastEl = h('div', { class: 'toast' }, msg);
  $('#device').append(toastEl);
  toastT = setTimeout(() => { toastEl?.remove(); toastEl = null; }, ms);
  return toastEl;
}
function dialog(build) {
  return new Promise(resolve => {
    const box = h('div', { class: 'box' });
    const d = h('div', { class: 'dialog', onclick: e => { if (e.target === d) close(null); } }, box);
    const close = v => { d.remove(); popStack(d); resolve(v); };
    pushStack(d, () => { d.remove(); resolve(null); });
    build(box, close);
    $('#device').append(d);
  });
}
const ask = (title, value = '', ok = 'gata') => dialog((box, close) => {
  const inp = h('input', { class: 'field', value, spellcheck: 'false', autocapitalize: 'none' });
  box.append(h('h3', {}, title), inp, h('div', { class: 'row' },
    h('button', { class: 'btn acc', onclick: () => close(inp.value.trim() || null) }, ok),
    h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') close(inp.value.trim() || null); });
  setTimeout(() => { inp.focus(); const dot = value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : value.length); }, 60);
});
const confirmBox = (title, text, ok = 'da') => dialog((box, close) => {
  box.append(h('h3', {}, title), h('p', {}, text), h('div', { class: 'row' },
    h('button', { class: 'btn acc', onclick: () => close(true) }, ok),
    h('button', { class: 'btn', onclick: () => close(false) }, 'nu')));
});
const passAsk = title => dialog((box, close) => {
  const inp = h('input', { class: 'field', type: 'password', autocomplete: 'new-password' });
  box.append(h('h3', {}, title), inp, h('div', { class: 'row' },
    h('button', { class: 'btn acc', onclick: () => close(inp.value || null) }, 'gata'),
    h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') close(inp.value || null); });
  setTimeout(() => inp.focus(), 60);
});
// ---------- Profiluri (prieteni) — doar proprietarul le administrează ----------
function profilesBox() {
  const list = h('div', { class: 'pf-list' });
  const add = () => dialog((box, close) => {
    const nm = h('input', { class: 'field', placeholder: 'numele afișat (ex. Andrei)' });
    const us = h('input', { class: 'field', placeholder: 'utilizator (ex. andrei)', autocapitalize: 'none', spellcheck: 'false' });
    const pw = h('input', { class: 'field', placeholder: 'parolă (minim 6 caractere)', autocapitalize: 'none', spellcheck: 'false' });
    pw.value = Math.random().toString(36).slice(2, 6) + '-' + Math.random().toString(36).slice(2, 6);
    nm.addEventListener('input', () => { if (!us.dataset.t) us.value = nm.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, ''); });
    us.addEventListener('input', () => { us.dataset.t = 1; });
    const err = h('p', { class: 'sub', style: { color: '#e51400', minHeight: '1em' } });
    box.append(h('h3', {}, 'profil nou'), h('p', { class: 'sub', style: { lineHeight: 1.5 } }, 'Prietenul primește propriul spațiu: fișierele, plăcile și tema lui. Nu vede fișierele tale și nu are acces la terminal, procese, servicii, torente sau copii de siguranță.'),
      nm, us, pw, err, h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: async () => {
          try { await api('/profiles/add', { json: { name: nm.value.trim(), user: us.value.trim(), pass: pw.value } }); close(true);
            const txt = `Mozaic: ${location.origin}/\nutilizator: ${us.value.trim()}\nparolă: ${pw.value}`;
            dialog((b2, c2) => b2.append(h('h3', {}, 'profil creat'), h('pre', { style: { whiteSpace: 'pre-wrap', userSelect: 'text', fontSize: '14px', lineHeight: 1.6 } }, txt),
              h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => { navigator.share ? navigator.share({ text: txt }).catch(() => {}) : navigator.clipboard?.writeText(txt).then(() => toast('copiat')); } }, 'trimite'), h('button', { class: 'btn', onclick: () => c2() }, 'gata'))));
            load();
          } catch (e) { err.textContent = e.message; }
        } }, 'creează'), h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    setTimeout(() => nm.focus(), 60);
  });
  const load = async () => {
    let r; try { r = await api('/profiles'); } catch (e) { list.replaceChildren(h('p', { class: 'sub' }, e.message)); return; }
    list.replaceChildren(...r.profiles.map(p => h('button', { class: 'item', onclick: () => sheet(p.name, [
      { label: 'schimbă parola', run: async () => { const pw = await passAsk('parola nouă pentru ' + p.name); if (!pw) return; try { await api('/profiles/pass', { json: { user: p.id, pass: pw } }); toast('parola schimbată — sesiunile lui s-au închis'); } catch (e) { toast(e.message); } } },
      { label: 'șterge profilul (fișierele lui rămân)', danger: true, run: async () => { if (!(await confirmBox('ștergi profilul?', `${p.name} nu se mai poate conecta. Fișierele lui rămân în /.profiluri/${p.id}.`, 'șterge'))) return; await api('/profiles/delete', { json: { user: p.id } }).catch(e => toast(e.message)); load(); } },
      { label: 'șterge profilul și fișierele lui', danger: true, run: async () => { if (!(await confirmBox('ștergi tot?', `Profilul ${p.name} și toate fișierele lui se șterg definitiv.`, 'șterge tot'))) return; await api('/profiles/delete', { json: { user: p.id, files: true } }).catch(e => toast(e.message)); load(); } },
    ]) }, h('span', { class: 'sq', style: { background: 'var(--accent)', display: 'grid', placeItems: 'center', fontSize: '20px', color: '#fff' } }, (p.name[0] || '?').toUpperCase()),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, p.name + (p.online ? ' ●' : '')), h('div', { class: 't2' }, p.id + ' · ' + (p.last ? 'conectat ' + ago(p.last) : 'încă nu s-a conectat'))))),
      r.profiles.length ? '' : h('p', { class: 'sub' }, 'Niciun prieten încă. Creează un profil ca să le dai Mozaic de încercat.'));
  };
  load();
  return h('div', {}, h('h3', { class: 'set-sec', style: { margin: '18px 0 8px' } }, 'profiluri pentru prieteni'), list,
    h('button', { class: 'btn acc', style: { marginTop: '10px', minHeight: '48px' }, onclick: add }, '+ profil nou'));
}
// ---------- Instalare ca aplicație (PWA, pe tot ecranul) ----------
let installEvt = null;
// Atenție: în Chrome „display-mode: fullscreen” e adevărat și când browserul e doar pe ecran complet (butonul din bară),
// așa că hotărâm o singură dată, la încărcare (atunci pagina nu poate fi încă pe ecran complet din browser)
const INSTALLED = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || navigator.standalone === true || document.referrer.startsWith('android-app://');
const FULL_APP = INSTALLED && matchMedia('(display-mode: fullscreen)').matches;
const isInstalled = () => INSTALLED;
const isFullApp = () => FULL_APP;
// instalat ca fereastră (de ex. adăugat pe ecran înainte de versiunea „pe tot ecranul”): trecem singuri pe ecran complet
// la prima atingere (browserul cere un gest), și din nou dacă ai ieșit cu „înapoi”
document.addEventListener('pointerup', () => {
  if (!isInstalled() || isFullApp() || prefs.autoFull === false || !unlocked) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req && !(document.fullscreenElement || document.webkitFullscreenElement)) Promise.resolve(req.call(el, { navigationUI: 'hide' })).catch(() => {});
}, true);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; toast('Mozaic e instalat — deschide-l de pe ecranul telefonului'); });
async function installApp() {
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r?.outcome === 'accepted') installEvt = null; return; }
  let already = false;
  try { already = !!(await navigator.getInstalledRelatedApps?.())?.length; } catch { /* nu se știe */ }
  const ua = navigator.userAgent;
  const how = already ? 'Mozaic e deja instalat pe acest telefon. Deschide-l din iconița Mozaic de pe ecranul principal (sau din lista de aplicații) — acolo pornește pe tot ecranul. Dacă vrei să-l reinstalezi: ține apăsat pe iconiță → Dezinstalează, apoi revino aici.'
    : /SamsungBrowser/.test(ua) ? 'În Samsung Internet: meniul ☰ (jos, dreapta) → „Adăugare pagină la” → „Ecran Acasă”. Sau atinge iconița de instalare din bara de adrese.'
    : /iPhone|iPad/.test(ua) ? 'În Safari: butonul de partajare (pătratul cu săgeată) → „Adaugă pe ecranul principal”.'
    : /Firefox/.test(ua) ? 'În Firefox: meniul ⋮ → „Instalează” (sau „Adaugă pe ecranul de start”).'
    : 'În Chrome: meniul ⋮ (sus, dreapta) → „Instalează aplicația” sau „Adaugă pe ecranul de pornire” → „Instalează”. Dacă în meniu scrie „Deschide în aplicație”, e deja instalat.';
  dialog((box, close) => box.append(h('h3', {}, 'instalează Mozaic'), h('p', { style: { lineHeight: 1.6 } }, how), h('p', { class: 'sub', style: { lineHeight: 1.5 } }, 'Apoi deschide Mozaic de pe ecranul telefonului: pornește pe tot ecranul, fără bara browserului.'),
    h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => close() }, 'am înțeles'))));
}
const sheet = (title, items) => dialog((box, close) => {
  box.append(h('h3', { class: 'sub' }, title));
  for (const it of items) box.append(h('button', { class: 'sheet-it' + (it.danger ? ' danger' : ''), onclick: () => { close(); it.run(); } }, it.label));
});
function longPress(el, cb) {
  let t = 0, x = 0, y = 0;
  el.addEventListener('pointerdown', e => { delete el.dataset.lp; x = e.clientX; y = e.clientY; t = setTimeout(() => { t = 0; el.dataset.lp = '1'; cb(e); }, 520); });
  el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) { clearTimeout(t); t = 0; } });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { clearTimeout(t); t = 0; });
  el.addEventListener('click', e => { if (el.dataset.lp) { e.stopImmediatePropagation(); e.preventDefault(); delete el.dataset.lp; } }, true);
  el.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(t); t = 0; cb(e); });
}
// efect de înclinare la apăsare (ca pe plăci)
function tilt(el) {
  el.addEventListener('pointerdown', e => {
    if (el.classList.contains('tex-live') || (el.classList.contains('tile') && editMode)) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    if (document.documentElement.dataset.anim === 'oprite') return;
    // se apleacă spre punctul atins, cel mult 8° (redus: doar se apasă puțin)
    const k = document.documentElement.dataset.anim === 'reduse' ? 0 : 16;
    el.classList.add('mz-press');
    el.style.transform = `perspective(600px) rotateX(${-dy * k}deg) rotateY(${dx * k}deg) scale(.97)`;
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => { el.classList.remove('mz-press'); el.style.transform = ''; });
}
function appHead(name, title) {
  const t = h('div', { class: 'app-title' }, title);
  return { el: h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, name), t), title: t };
}
function appbar(buttons) {
  const bar = h('div', { class: 'appbar' });
  for (const b of buttons) {
    const btn = h('div', { class: 'ab' }, h('button', { class: 'round', 'aria-label': b.label, html: ic(b.icon, ''), onclick: b.run }), h('span', {}, b.label));
    b.el = btn; bar.append(btn);
  }
  bar.append(h('button', { class: 'more', 'aria-label': 'etichete', onclick: () => bar.classList.toggle('open') }, '···'));
  return bar;
}
function pivot(name, pages) {
  const heads = h('div', { class: 'pv-heads' });
  const box = h('div', { class: 'pv-pages' });
  const btns = pages.map((p, i) => {
    const b = h('button', { onclick: () => box.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' }) }, p.title);
    heads.append(b); box.append(h('div', { class: 'pv-page' }, p.el));
    return b;
  });
  btns[0].classList.add('on');
  box.addEventListener('scroll', () => {
    const i = Math.round(box.scrollLeft / box.clientWidth);
    btns.forEach((b, k) => b.classList.toggle('on', k === i));
    const first = btns[i];
    if (first) heads.scrollTo({ left: Math.max(0, first.offsetLeft - 20), behavior: 'smooth' });
    pages[i]?.onShow?.();
  }, { passive: true });
  // rezervă: dacă browserul nu derulează singur paginile la glisare, le schimbăm noi
  let sw = null;
  box.addEventListener('touchstart', e => { const t = e.touches[0]; sw = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, l: box.scrollLeft } : null; }, { passive: true });
  box.addEventListener('touchend', e => {
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, l0 = sw.l; sw = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    setTimeout(() => {
      if (Math.abs(box.scrollLeft - l0) > 20) return;                       // a derulat nativ
      const i = Math.round(l0 / box.clientWidth) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < pages.length) box.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' });
    }, 120);
  }, { passive: true });
  box.go = i => box.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' });
  return h('div', { style: { display: 'contents' } }, h('div', { class: 'app-head', style: { paddingBottom: '0' } }, h('div', { class: 'app-name' }, name)), heads, box);
}

// Ecran gol frumos: iconiță mare animată, titlu, explicație, buton de acțiune. Folosit de toate aplicațiile.
function emptyState({ icon = 'info', title = '', text = '', action = null, color = '' } = {}) {
  const eic = h('div', { class: 'es-ic', html: ic(icon, '') });
  if (color) eic.style.setProperty('--esc', color);
  return h('div', { class: 'es' },
    eic,
    title ? h('div', { class: 'es-t' }, title) : null,
    text ? h('div', { class: 'es-d' }, text) : null,
    action ? h('button', { class: 'btn acc es-b', onclick: action.run }, action.label) : null);
}
// ---------- Stiva de navigare (butonul „înapoi” al telefonului funcționează) ----------
const stack = []; // { el, close }
function pushStack(el, close) { stack.push({ el, close }); history.pushState({ mz: stack.length }, ''); }
function popStack(el) {
  const i = stack.findIndex(s => s.el === el);
  if (i >= 0) { stack.splice(i, 1); ignorePop++; history.back(); }
}
let ignorePop = 0;
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop--; return; }
  const top = stack.pop();
  if (top) top.close();
  else if (unlocked && $('#home').scrollLeft > 10) $('#home').scrollTo({ left: 0, behavior: 'smooth' });
});
history.replaceState({ mz: 0 }, '');

// ---------- Aplicații ----------
const APPS = {};
const running = new Map(); // id -> { el, app }
let current = null;
function register(app) { APPS[app.id] = app; }

function openApp(id, arg) {
  const app = APPS[id];
  if (!app) { toast('aplicația nu e disponibilă în acest profil'); return; }
  if (app.url) { window.open(app.url(), '_blank', 'noopener'); return; }
  closeLayers();
  try { const rc = JSON.parse(localStorage.getItem('mozaic-recent') || '[]').filter(x => x !== id); rc.unshift(id); localStorage.setItem('mozaic-recent', JSON.stringify(rc.slice(0, 10))); } catch { /* nu contează */ }
  let r = running.get(id);
  if (!r) {
    const el = h('div', { class: 'app' });
    r = { el, app, state: {} };
    running.set(id, r);
    $('#apps').append(el);
    app.build(el, r.state);
  }
  if (current && current !== r) hideApp(current, true);
  current = r; texOpenAt = performance.now(); setTimeout(() => window.MZTex?.kick(), 340);
  animateTilesOut(() => {
    if (current !== r) return;   // închisă sau înlocuită cât timp ieșeau plăcile: fără show() după hide()
    r.el.classList.remove('hidden-app', 'out'); r.el.classList.add('in');
    setTimeout(() => r.el.classList.remove('in'), 360);
    app.show?.(r.el, r.state, arg);
  });
  if (!stack.some(s => s.el === r.el)) pushStack(r.el, () => closeApp(r, true));
}
function hideApp(r, instant) {
  if (instant) { r.el.classList.add('hidden-app'); r.app.hide?.(r.el, r.state); return; }
  r.el.classList.add('out');
  setTimeout(() => { r.el.classList.add('hidden-app'); r.el.classList.remove('out'); }, 220);
  r.app.hide?.(r.el, r.state);
}
function closeApp(r, fromPop) {
  if (!r) return;
  if (!fromPop) { popStack(r.el); }
  hideApp(r);
  if (current === r) current = null;
  setTimeout(animateTilesIn, 120);
}
function killApp(id) {
  const r = running.get(id); if (!r) return;
  r.app.kill?.(r.state);
  const i = stack.findIndex(s => s.el === r.el); if (i >= 0) stack.splice(i, 1);
  r.el.remove(); running.delete(id);
  if (current === r) current = null;
}
function closeLayers() { for (const l of [...$('#layers').children]) l._close?.(); }
function goHome() {
  closeLayers();
  if (current) { const r = current; const i = stack.findIndex(s => s.el === r.el); if (i >= 0) { stack.splice(i, 1); } hideApp(r); current = null; setTimeout(animateTilesIn, 120); }
  $('#home').scrollTo({ left: 0, behavior: 'smooth' });
  $('#start').scrollTo({ top: 0, behavior: 'smooth' });
}
// Strat peste aplicație (vizualizator, editor)
function layer(build, cls = '') {
  const el = h('div', { class: 'layer in ' + cls });
  const close = () => {
    if (!el.isConnected) return;
    el.classList.add('out'); el._onclose?.();
    setTimeout(() => el.remove(), 220);
  };
  el._close = () => { popStack(el); close(); };
  pushStack(el, close);
  $('#layers').append(el);
  build(el, () => el._close());
  setTimeout(() => el.classList.remove('in'), 360);
  return el;
}

// ---------- Ecranul de start (personalizabil) ----------
let tilesBuilt = false;
const live = {}; // cheie placă -> funcții de actualizare
const DEFAULT_TILES = [
  { id: 'ceas', size: 'w' }, { id: 'browser', size: 'm' }, { id: 'vremea', size: 'm' },
  { id: 'fisiere', size: 'm' }, { id: 'notite', size: 'm' }, { id: 'muzica', size: 'w' },
  { id: 'sistem', size: 'm' }, { id: 'terminal', size: 's' }, { id: 'calculator', size: 's' }, { id: 'setari', size: 's' }, { id: 'cautare', size: 's' },
  { id: 'galerie', size: 'm' }, { id: 'jocuri', size: 'm' }, { id: 'taram', size: 'm' }, { id: 'desktop', size: 's' },
];
const tileList = () => (prefs.tiles || DEFAULT_TILES.map(x => ({ ...x }))).filter(t => APPS[t.id]);
const tileKey = t => t.id + (t.path ? ':' + t.path : '');
const vibrate = p => { try { navigator.vibrate?.(p ?? 8); } catch { /* nu e suportat */ } };
let editMode = false, flipTimer = 0;

// ---------- Texturi 3D pe plăci (lib/texturi.js) ----------
Object.assign(P, { textura: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>' });
const texOn = () => prefs.texturi === true && !!window.MZTex && !document.documentElement.classList.contains('birou');
let texOpenAt = 0, texInited = false;
function texHidden() {
  return !unlocked || $('#home').classList.contains('hidden') || !!$('#layers').children.length || !!$('#tasks')
    || (!!current && performance.now() - texOpenAt > 300) || document.documentElement.classList.contains('birou');
}
function texApply() {
  const M = window.MZTex; if (!M) return;
  if (!texInited) {
    texInited = true;
    const st = $('#start');
    st.style.position = 'relative';
    M.mount({ parent: st, before: $('#tiles'), fixed: false, view: st, hidden: texHidden,
      size: () => { const tl = $('#tiles'); return [st.clientWidth, Math.max(st.clientHeight, tl.offsetTop + tl.offsetHeight + 12)]; } });
    const poke = () => M.kick();
    new MutationObserver(poke).observe($('#layers'), { childList: true });
    new MutationObserver(poke).observe($('#apps'), { attributes: true, attributeFilter: ['class'], childList: true, subtree: false });
    new MutationObserver(poke).observe($('#home'), { attributes: true, attributeFilter: ['class'] });
    let wasBirou = document.documentElement.classList.contains('birou');
    new MutationObserver(() => { const b = document.documentElement.classList.contains('birou'); if (b === wasBirou) return; wasBirou = b; texApply(); buildStartTex(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  M.setSoundPick(prefs.texSunete || null);
  M.setQuality(prefs.texCal || 'auto');
  M.setSound(prefs.texSnd === true);
  M.setEnabled(texOn());
}
function texTile(tile) {   // pune/scoate textura plăcii după tile._t.tex
  const M = window.MZTex, t = tile._t; if (!M || !t) return;
  tile.querySelector('.tshade')?.remove();
  if (t.tex && texOn()) {
    tile.classList.add('tex');
    tile.prepend(h('span', { class: 'tshade' }));
    if (!M.attach(tile, t.tex)) { tile.classList.remove('tex'); tile.querySelector('.tshade')?.remove(); }
  } else { M.detach(tile); tile.classList.remove('tex'); }
}
function buildStartTex() { if (tilesBuilt) document.querySelectorAll('#tiles .tile').forEach(texTile); }
const texName = spec => { const [tp, pl] = String(spec || '').split(':'); const T = window.MZTex?.types().find(x => x.id === tp); if (!T) return 'fără textură'; const P2 = T.palettes.find(x => x.id === pl); return T.name + (P2 && T.palettes.length > 1 ? ' · ' + P2.name : ''); };
function pickTexture(tile) {
  const M = window.MZTex; if (!M) return toast('texturile nu sunt disponibile');
  const items = [];
  for (const T of M.types()) for (const p of T.palettes) items.push({ label: T.name + (T.palettes.length > 1 ? ' · ' + p.name : ''), run: () => setTexture(tile, T.id + ':' + p.id) });
  items.push({ label: 'fără textură', run: () => setTexture(tile, null) });
  sheet('textură pentru placă' + (tile._t.tex ? ' (acum: ' + texName(tile._t.tex) + ')' : ''), items);
}
function setTexture(tile, spec) {
  const t = tile._t; if (spec) t.tex = spec; else delete t.tex;
  if (spec && prefs.texturi !== true) { prefs.texturi = true; texApply(); buildStartTex(); }
  texTile(tile); persistTiles(); window.MZTex?.hold(500);
}

// ---------- Poze pe plăci (simplu: o imagine clară în spate, text lizibil, mișcare lentă doar din CSS) ----------
let PLACI = null;   // { app: [{ f, b (luminozitate 0..1 în zona textului), c (autor) }] } din /placi/list.json
fetch('/placi/list.json').then(r => r.ok ? r.json() : {}).then(j => { PLACI = j || {}; if (tilesBuilt) document.querySelectorAll('#tiles .tile').forEach(photoTile); }).catch(() => { PLACI = {}; });
const photoOn = () => prefs.placiFoto !== false;
function photoSrc(t) {
  const v = t.foto;
  if (v === 'none' || !photoOn()) return null;
  const wide = t.size === 'w' || t.size === 'l';
  if (v && v.startsWith('file:')) return { url: fileUrl(v.slice(5)), b: 0.5 };
  const [app, f] = v && v.startsWith('set:') ? v.slice(4).split('/') : [t.id, PLACI?.[t.id]?.[0]?.f];
  const it = f && PLACI?.[app]?.find(x => x.f === f);
  if (!it) return null;
  return { url: `/placi/${app}/${f}-${wide ? 'w' : 'p'}.webp`, b: it.b ?? 0.5 };
}
function photoTile(tile) {
  const t = tile._t; if (!t) return;
  const src = photoSrc(t);
  let ph = tile.querySelector(':scope > .tph');
  if (!src) { ph?.remove(); tile.classList.remove('ph'); return; }
  if (!ph) { ph = h('div', { class: 'tph' }, h('i')); tile.prepend(ph); }
  const img = ph.firstChild;
  if (img.dataset.u !== src.url) {
    img.dataset.u = src.url; tile.classList.remove('ph-in');
    const pre = new Image(); pre.onload = () => { img.style.backgroundImage = `url("${src.url}")`; tile.classList.add('ph-in'); }; pre.src = src.url;
  }
  // umbra pentru text: mai puternică pe poze luminoase
  tile.style.setProperty('--sc', (0.35 + 0.5 * Math.min(1, Math.max(0, src.b))).toFixed(2));
  // fiecare placă se mișcă puțin altfel (direcție și fază)
  let hsh = 0; for (const ch of tileKey(t)) hsh = (hsh * 31 + ch.charCodeAt(0)) | 0;
  tile.style.setProperty('--kx', ((hsh & 7) - 3.5) + '%'); tile.style.setProperty('--ky', (((hsh >> 3) & 7) - 3.5) + '%');
  tile.style.setProperty('--kd', -((hsh >>> 6) % 30) + 's');
  tile.classList.add('ph'); tile.classList.toggle('ph-still', prefs.placiAnim === false);
}
async function pickPhoto(tile) {
  const t = tile._t, list = PLACI?.[t.id] || [];
  dialog((box, close) => {
    const set = (v) => { if (v === undefined) delete t.foto; else t.foto = v; photoTile(tile); persistTiles(); close(); };
    const grid = h('div', { class: 'ph-pick' });
    for (const it of list) grid.append(h('button', { 'aria-label': 'poză', onclick: () => set('set:' + t.id + '/' + it.f) }, h('img', { src: `/placi/${t.id}/${it.f}-p.webp`, loading: 'lazy', alt: '' })));
    const up = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    up.onchange = async () => { const f = up.files[0]; if (!f) return; await uploadFiles([f], '/Pictures/Plăci'); set('file:/Pictures/Plăci/' + f.name); };
    const mine = async () => {
      const r = await api('/find?kind=image').catch(() => ({ items: [] }));
      grid.innerHTML = '';
      for (const it of r.items.slice(0, 60)) grid.append(h('button', { onclick: () => set('file:' + it.path) }, h('img', { src: bzThumb(it.path), loading: 'lazy', alt: '' })));
      if (!r.items.length) grid.append(h('p', { class: 'sub' }, 'Nu ai poze încă.'));
    };
    box.append(h('h3', {}, 'poză pentru placă'), grid, up,
      h('div', { class: 'row', style: { flexWrap: 'wrap' } },
        h('button', { class: 'btn', onclick: mine }, 'pozele mele'),
        h('button', { class: 'btn', onclick: () => up.click() }, 'încarcă'),
        h('button', { class: 'btn', onclick: () => set('none') }, 'fără poză'),
        h('button', { class: 'btn', onclick: () => set(undefined) }, 'implicită')));
  });
}

function buildStart() {
  tilesBuilt = true;
  const box = $('#tiles'); box.innerHTML = '';
  for (const k of Object.keys(live)) { clearInterval(live[k].timer); delete live[k]; }
  texApply();
  for (const t of tileList()) box.append(makeTile(t));
  $('#to-list').innerHTML = ic('fwd', '');
  $('#to-list').onclick = () => $('#home').scrollTo({ left: $('#home').clientWidth, behavior: 'smooth' });
  $('#to-start').innerHTML = ic('back', '');
  $('#to-start').onclick = () => $('#home').scrollTo({ left: 0, behavior: 'smooth' });
  buildAppList();
  clearInterval(flipTimer);
  // rotirea plăcilor: lib/miscare.js (6–10 s, cel mult 2 deodată, oprită când ecranul nu se vede)
  if (unlocked) refreshLive();
}
function makeTile(t) {
  const app = APPS[t.id];
  const front = h('div', { class: 'face front', html: ic(t.path ? 'folder' : app.icon) });
  const back = h('div', { class: 'face back' });
  const roll = h('div', { class: 'roll' }, front, back);
  const tile = h('button', { class: `tile f3d ${t.size}`, lang: 'ro', 'data-id': t.id, 'data-key': tileKey(t),
    onclick: () => { if (editMode) return selectTile(tile); vibrate(); openApp(t.id, t.path); } },
    roll, h('div', { class: 'lbl' }, t.name || app.name), h('div', { class: 'badge' }));
  if (app.color) tile.style.setProperty('--tc', app.color);
  tile._t = t;
  tilt(tile);
  if (t.tex) texTile(tile);
  photoTile(tile);
  longPress(tile, e => { if (!editMode && window.MZFit?.full(tile, e)) return; if (!editMode) enterEdit(tile); });
  if (app.live && !t.path) live[tileKey(t)] = { tile, front, back, fn: app.live, size: liveSize(t.size) };
  return tile;
}
function buildAppList() {
  const list = $('#applist'); list.innerHTML = '';
  let last = '';
  for (const app of Object.values(APPS).filter(a => !a.hidden).sort((a, b) => a.name.localeCompare(b.name, 'ro'))) {
    const L = app.name[0].toLowerCase();
    if (L !== last) { list.append(h('div', { class: 'letter' }, L)); last = L; }
    const row = h('button', { class: 'app-row', onclick: () => { vibrate(); openApp(app.id); } },
      h('span', { class: 'sq', style: app.color ? { background: app.color } : null, html: ic(app.icon, '') }), app.name.toLowerCase());
    longPress(row, () => sheet(app.name.toLowerCase(), [
      { label: 'fixează pe start', run: () => pinTile({ id: app.id, size: 'm' }) },
      { label: 'deschide', run: () => openApp(app.id) },
    ]));
    list.append(row);
  }
}
function pinTile(t) {
  const list = tileList();
  if (list.some(x => tileKey(x) === tileKey(t))) return toast('e deja pe ecranul de start');
  list.push(t); prefs.tiles = list; savePrefs(); buildStart();
  toast('fixat pe start');
}
function persistTiles() { prefs.tiles = [...$('#tiles').children].map(el => el._t).filter(Boolean); savePrefs(); }
const editCtl = { unpin: null, size: null, tex: null };
// mărimile plăcilor: [cheie, nume, coloane×rânduri]. Plăcile vii primesc conținutul celei mai apropiate mărimi clasice.
const TILE_SIZES = [['s', 'mică', '1×1'], ['m', 'medie', '2×2'], ['w', 'lată', '4×2'], ['t', 'înaltă', '2×4'], ['l', 'mare', '4×4']];
const TILE_KEYS = TILE_SIZES.map(x => x[0]);
const liveSize = s => (s === 'l' ? 'w' : s === 't' ? 'm' : s);
// animație FLIP: plăcile alunecă spre noile locuri în loc să sară
function flipTiles(mutate, skip) {
  const els = [...$('#tiles').children];
  const before = new Map(els.map(e => [e, e.getBoundingClientRect()]));
  mutate();
  for (const e of els) {
    if (e === skip || !e.isConnected) continue;
    const a = before.get(e), b = e.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    e.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
function setTileSize(tile, size) {
  const t = tile._t;
  if (!t || t.size === size || !TILE_KEYS.includes(size)) return;
  vibrate(10);
  flipTiles(() => { tile.classList.remove(...TILE_KEYS); tile.classList.add(size); t.size = size; });
  photoTile(tile);
  const L = live[tile.dataset.key];
  if (L) { L.size = liveSize(size); try { L.fn(L); } catch { /* rămâne cum era */ } }
  persistTiles(); syncTileBar();
  setTimeout(() => tile.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 300);
}
// bara de editare: mărimile direct, fără să tot apeși pe butonul de mărime
let tileBar = null;
function syncTileBar() {
  if (!tileBar) return;
  const sel = $('#tiles .tile.sel');
  tileBar.classList.toggle('show', editMode);
  for (const b of tileBar.querySelectorAll('[data-sz]')) b.classList.toggle('on', !!sel && sel._t?.size === b.dataset.sz);
}
function ensureTileBar() {
  if (tileBar) return;
  tileBar = h('div', { id: 'tile-bar', role: 'toolbar', 'aria-label': 'mărimea plăcii' },
    ...TILE_SIZES.map(([k, n, d]) => h('button', { 'data-sz': k, 'aria-label': `mărime ${n} (${d})`, onclick: () => { const t = $('#tiles .tile.sel'); if (t) setTileSize(t, k); } },
      h('i', { class: 'g ' + k }), h('span', {}, n))),
    h('button', { class: 'done', 'aria-label': 'gata', onclick: () => exitEdit() }, h('span', {}, 'gata')));
  $('#device').append(tileBar);
}
function enterEdit(tile) {
  editMode = true; vibrate(25); window.MZTex?.freeze(true);
  $('#tiles').classList.add('edit');
  pushStack($('#tiles'), () => exitEdit(true));
  selectTile(tile);
  ensureTileBar(); syncTileBar();
  tileGrab?.(tile);   // ținut apăsat și tras în continuare: placa se mută din același gest
}
function exitEdit(fromPop) {
  if (!editMode) return;
  editMode = false; window.MZTex?.freeze(false);
  $('#tiles').classList.remove('edit');
  document.querySelectorAll('.tile.sel').forEach(x => x.classList.remove('sel'));
  editCtl.unpin?.remove(); editCtl.size?.remove(); editCtl.tex?.remove(); editCtl.ph?.remove();
  if (!fromPop) popStack($('#tiles'));
  persistTiles(); syncTileBar();
}
function selectTile(tile) {
  document.querySelectorAll('.tile.sel').forEach(x => x.classList.remove('sel'));
  tile.classList.add('sel');
  editCtl.unpin?.remove(); editCtl.size?.remove(); editCtl.tex?.remove();
  const stop = e => e.stopPropagation();
  editCtl.unpin = h('span', { class: 'tile-ctl unpin', role: 'button', 'aria-label': 'scoate de pe start', html: ic('x', ''),
    onpointerdown: stop, onclick: e => { e.stopPropagation(); const key = tile.dataset.key; delete live[key]; tile.remove(); persistTiles(); exitEdit(); } });
  editCtl.size = h('span', { class: 'tile-ctl size', role: 'button', 'aria-label': 'mărime', html: ic('resize', ''),
    onpointerdown: stop, onclick: e => {
      e.stopPropagation();
      setTileSize(tile, TILE_KEYS[(TILE_KEYS.indexOf(tile._t.size) + 1) % TILE_KEYS.length]);
    } });
  editCtl.ph?.remove();
  editCtl.ph = h('span', { class: 'tile-ctl phc', role: 'button', 'aria-label': 'poză', html: ic('image', ''), onpointerdown: stop, onclick: e => { e.stopPropagation(); pickPhoto(tile); } });
  tile.append(editCtl.ph);
  editCtl.tex = window.MZTex ? h('span', { class: 'tile-ctl tex', role: 'button', 'aria-label': 'textură', html: ic('textura', ''),
    onpointerdown: stop, onclick: e => { e.stopPropagation(); pickTexture(tile); } }) : null;
  tile.append(editCtl.unpin, editCtl.size);
  if (editCtl.tex) tile.append(editCtl.tex);
  syncTileBar();
}
// mutare plăci prin tragere: placa urmează degetul, celelalte se dau la o parte animat,
// ecranul se derulează singur la margini. Se poate apuca:
//  - din afara editării: ține apăsat ~0,5 s și trage în continuare (același gest);
//  - în editare: placa aleasă (sau orice placă, cu mouse-ul) imediat; altă placă, cu degetul, după ~0,2 s de ținut.
let tileGrab = null;
(() => {
  const box = $('#tiles'), page = $('#start');
  let cand = null, drag = null, holdT = 0, scrollRaf = 0;
  const tileOf = e => { const t = e.target.closest?.('.tile'); return t && box.contains(t) && !e.target.closest('.tile-ctl') ? t : null; };
  const reset = () => { clearTimeout(holdT); holdT = 0; cand = null; };
  tileGrab = tile => { if (cand && cand.tile === tile) cand.ok = true; };
  box.addEventListener('pointerdown', e => {
    const t = tileOf(e); if (!t || drag) return;
    cand = { tile: t, id: e.pointerId, x: e.clientX, y: e.clientY, ok: false };
    if (!editMode) return;   // longPress → enterEdit → tileGrab
    if (t.classList.contains('sel') || e.pointerType !== 'touch') cand.ok = true;
    else holdT = setTimeout(() => { if (cand && cand.tile === t) { cand.ok = true; selectTile(t); vibrate(12); } }, 200);
  });
  // dacă degetul ține o placă, pagina nu se mai derulează (altfel browserul ar anula tragerea)
  box.addEventListener('touchmove', e => { if (drag || cand?.ok) e.preventDefault(); }, { passive: false });
  const autoScroll = () => {
    scrollRaf = 0;
    if (!drag) return;
    const r = page.getBoundingClientRect(), edge = 80;
    let v = 0;
    if (drag.py < r.top + edge) v = -Math.ceil((r.top + edge - drag.py) / 6);
    else if (drag.py > r.bottom - edge) v = Math.ceil((drag.py - (r.bottom - edge)) / 6);
    if (v) { page.scrollTop += v; follow(); scrollRaf = requestAnimationFrame(autoScroll); }
  };
  function follow() {
    const t = drag.tile;
    const dx = drag.px - drag.sx + drag.ox - t.offsetLeft;
    const dy = drag.py - drag.sy + (page.scrollTop - drag.st) + drag.oy - t.offsetTop;
    t.style.translate = `${dx}px ${dy}px`;
    const now = performance.now();
    if (now - drag.lastMove < 110) return;
    const over = document.elementFromPoint(drag.px, drag.py)?.closest?.('.tile');
    if (!over || !box.contains(over)) {
      // sub ultima placă: o duce la final
      const last = box.lastElementChild, lr = last?.getBoundingClientRect();
      if (last && last !== t && lr && drag.py > lr.bottom + 4 && drag.lastOver !== 'end') { drag.lastOver = 'end'; drag.lastMove = now; move(() => box.append(t)); }
      else if (!over) drag.lastOver = null;
      return;
    }
    if (over === t || over === drag.lastOver) return;
    drag.lastOver = over; drag.lastMove = now;
    const kids = [...box.children];
    move(() => { if (kids.indexOf(over) > kids.indexOf(t)) over.after(t); else over.before(t); });
  }
  const move = fn => { flipTiles(fn, drag.tile); drag.moved = true; vibrate(5); const t = drag.tile;
    t.style.translate = `${drag.px - drag.sx + drag.ox - t.offsetLeft}px ${drag.py - drag.sy + (page.scrollTop - drag.st) + drag.oy - t.offsetTop}px`; };
  box.addEventListener('pointermove', e => {
    if (drag) { if (e.pointerId !== drag.id) return; drag.px = e.clientX; drag.py = e.clientY; follow(); if (!scrollRaf) scrollRaf = requestAnimationFrame(autoScroll); return; }
    if (!cand || e.pointerId !== cand.id) return;
    const d = Math.hypot(e.clientX - cand.x, e.clientY - cand.y);
    if (!cand.ok) { if (d > 8) reset(); return; }
    if (d < 6 || !editMode) return;
    const t = cand.tile;
    if (!t.classList.contains('sel')) selectTile(t);
    drag = { tile: t, id: cand.id, sx: cand.x, sy: cand.y, px: e.clientX, py: e.clientY, ox: t.offsetLeft, oy: t.offsetTop, st: page.scrollTop, lastOver: null, lastMove: 0, moved: false };
    reset();
    try { t.setPointerCapture(drag.id); } catch { /* ok */ }
    t.classList.add('drag');
    follow();
  });
  const end = e => {
    if (cand && (!e || e.pointerId === cand.id)) reset();
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const t = drag.tile, moved = drag.moved;
    cancelAnimationFrame(scrollRaf); scrollRaf = 0;
    drag = null;
    t.classList.remove('drag');
    const from = t.style.translate || '0 0';
    t.style.translate = '';
    t.animate([{ translate: from }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
    t.dataset.lp = '1';   // nu deschide aplicația la ridicarea degetului
    setTimeout(() => delete t.dataset.lp, 400);
    if (moved) persistTiles();
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  $('#start').addEventListener('click', e => { if (editMode && !e.target.closest('.tile')) exitEdit(); });
})();
function animateTilesOut(done) {
  if ($('#home').classList.contains('hidden') || current?.el.classList.contains('in')) return done();
  const tiles = [...document.querySelectorAll('.tile')].filter(t => { const r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  window.MZTex?.hold(320);
  tiles.forEach((t, i) => { t.style.animationDelay = (i % 4) * 25 + Math.floor(i / 4) * 20 + 'ms'; t.classList.add('out'); });
  setTimeout(() => { done(); tiles.forEach(t => { t.classList.remove('out'); t.style.animationDelay = ''; }); }, Math.min(260, 120 + tiles.length * 12));
}
function animateTilesIn() {
  window.MZTex?.hold(900);
  const tiles = [...document.querySelectorAll('.tile')];
  tiles.forEach((t, i) => { t.style.animationDelay = (i % 4) * 30 + Math.floor(i / 4) * 25 + 'ms'; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in'); });
  setTimeout(() => tiles.forEach(t => { t.classList.remove('in'); t.style.animationDelay = ''; }), 700);
}
let liveAt = 0, liveBusy = false;
async function refreshLive() {
  if (liveBusy) return; liveBusy = true; liveAt = Date.now();
  try {
    for (const [id, L] of Object.entries(live)) {
      try { await L.fn(L); } catch { /* placa rămâne cum era */ }
    }
  } finally { liveBusy = false; }
}
// pe start: la 15 s; cu o aplicație deschisă plăcile nu se văd → la 60 s (fără sacadări în aplicație),
// iar la întoarcerea pe start se reîmprospătează imediat dacă au rămas în urmă
setInterval(() => { if (unlocked && !document.hidden && Date.now() - liveAt > (current ? 60000 : 15000)) refreshLive(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && unlocked) refreshLive(); });

// ---------- Bara de navigare ----------
$('#nv-back').innerHTML = ic('back', '');
$('#nv-home').innerHTML = ic('home', '');
$('#nv-tasks').innerHTML = ic('tasks', '');
$('#nv-back').onclick = () => { if (stack.length) history.back(); else if ($('#home').scrollLeft > 10) $('#home').scrollTo({ left: 0, behavior: 'smooth' }); };
$('#nv-home').onclick = goHome;
$('#nv-tasks').onclick = () => {
  if ($('#tasks')) return $('#tasks').remove();
  const box = h('div', { id: 'tasks', onclick: e => { if (e.target === box) box.remove(); } });
  if (!running.size) box.append(h('div', { class: 'empty', style: { width: '100%', textAlign: 'center', color: '#aaa' } }, 'nicio aplicație deschisă'));
  for (const [id, r] of running) {
    const card = h('div', { class: 'task' },
      h('button', { class: 'sq', style: r.app.color ? { background: r.app.color } : null, html: ic(r.app.icon, ''), onclick: () => { box.remove(); openApp(id); } }),
      h('div', { class: 'nm' }, r.app.name.toLowerCase()),
      h('button', { class: 'x', 'aria-label': 'închide', onclick: () => { killApp(id); card.remove(); if (!running.size) box.remove(); } }, '×'));
    box.append(card);
  }
  $('#device').append(box);
};

// ============================================================
// APLICAȚII
// ============================================================

// ---------- baza: ajutoare comune ale aplicațiilor încorporate ----------
const bzMemo = {};
const bzCached = (k, ms, fn) => { const m = bzMemo[k]; if (m && Date.now() - m.t < ms) return m.p; const p = Promise.resolve().then(fn); bzMemo[k] = { t: Date.now(), p }; p.catch(() => { delete bzMemo[k]; }); return p; };
const bzThumb = p => '/api/baza/thumb?path=' + encodeURIComponent(p);
const bzCover = p => '/api/baza/cover?path=' + encodeURIComponent(p);
const bzExt = n => (n.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
const bzColl = new Intl.Collator('ro', { numeric: true, sensitivity: 'base' });
let bzLastStamp = '', bzStampN = 0;
const bzStamp = () => { const d = new Date(); const t = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`; if (t === bzLastStamp) return `${t} (${++bzStampN})`; bzLastStamp = t; bzStampN = 0; return t; };
const bzCopyText = async t => { try { await navigator.clipboard.writeText(t); toast('copiat'); } catch { toast('nu pot copia aici'); } };
// pune conținutul real pe fața plăcii (doar dacă s-a schimbat semnătura)
const bzFront = (L, sig, build) => {
  if (L._bzsig === sig) return false;
  L._bzsig = sig; L.front.innerHTML = ''; L.front.classList.add('bz-fr'); L.front.append(build()); return true;
};
// buton din placă (obligatoriu stopPropagation)
const bzWb = (icon, label, run, cls = '') => h('button', { class: 'bz-wb ' + cls, 'aria-label': label, html: ic(icon, ''),
  onclick: e => { e.stopPropagation(); e.preventDefault(); vibrate(8); run(e); }, onpointerdown: e => e.stopPropagation() });
Object.assign(P, {
  bzcopy: '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
  bzcut: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8 7.6 20 18M8 16.4 20 6"/>',
  bzpaste: '<rect x="5" y="5" width="14" height="16"/><path d="M9 5V3h6v2M9 12h6M9 16h6"/>',
  bzgrid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  bzlist: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  bzsort: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>',
  bzstar: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>',
  bzpin: '<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7"/>',
  bzcheck: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  bzsel: '<rect x="4" y="4" width="16" height="16"/><path d="m8 12 3 3 5-6"/>',
  bzinfo: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  bzshare: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  bztimer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  bzrepeat: '<path d="M4 11V9a3 3 0 0 1 3-3h13l-3-3M20 13v2a3 3 0 0 1-3 3H4l3 3"/>',
  bzeq: '<path d="M5 4v16M12 4v16M19 4v16"/><rect x="3" y="12" width="4" height="3" fill="currentColor"/><rect x="10" y="6" width="4" height="3" fill="currentColor"/><rect x="17" y="14" width="4" height="3" fill="currentColor"/>',
  bzqueue: '<path d="M4 6h12M4 11h12M4 16h7M16 14v6l5-3z"/>',
  bzmore: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3" stroke-linecap="round"/>',
  bzplay: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  bzslide: '<rect x="3" y="5" width="18" height="14"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
  bzzip: '<path d="M5 3h14v18H5zM12 3v6M10 9h4M10 12h4M10 15h4"/>',
  bzzoom: '<circle cx="11" cy="11" r="6"/><path d="m16 16 5 5M8.5 11h5M11 8.5v5"/>',
  bzsun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  bznote: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>',
  bzfilter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
});
document.head.append(h('style', {}, `
/* ===== baza: aplicații încorporate ===== */
.appbar.bz-scroll { justify-content: flex-start; overflow-x: auto; scrollbar-width: none; gap: 10px; }
.appbar.bz-scroll::-webkit-scrollbar { display: none; }
.appbar.bz-scroll .ab { flex: none; }
.bz-ib { width: 44px; height: 44px; flex: none; display: grid; place-items: center; background: color-mix(in srgb, var(--fg) 8%, transparent); transition: transform .15s; }
.bz-ib svg { width: 21px; height: 21px; }
.bz-ib:active { transform: scale(.9); background: var(--accent); color: #fff; }
.bz-ib.on { background: var(--accent); color: #fff; }
.bz-tools { display: flex; gap: 6px; align-items: center; margin: 2px 0 8px; }
.bz-tools .field { flex: 1; min-width: 0; height: 44px; }
.bz-chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -20px 8px; padding: 2px 20px; }
.bz-chips::-webkit-scrollbar { display: none; }
.bz-chip { flex: none; height: 38px; padding: 0 14px; display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 300;
  background: color-mix(in srgb, var(--fg) 8%, transparent); border-left: 3px solid var(--accent); transition: transform .15s; white-space: nowrap; }
.bz-chip svg { width: 16px; height: 16px; color: var(--accent); }
.bz-chip:active { transform: scale(.94); }
.bz-chip.on { background: var(--accent); color: #fff; }
.bz-chip.on svg { color: #fff; }
.bz-foot { text-align: center; font-size: 13px; color: var(--sub); padding: 16px 0 6px; }
.bz-clip { display: none; align-items: center; gap: 8px; padding: 8px 10px; margin-bottom: 8px; background: color-mix(in srgb, var(--accent) 22%, transparent); border-left: 3px solid var(--accent); font-size: 15px; }
.bz-clip.on { display: flex; }
.bz-clip span { flex: 1; min-width: 0; }
.bz-clip .btn { padding: 8px 12px; min-height: 40px; }
.bz-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.bz-cell { width: 100%; position: relative; display: flex; flex-direction: column; align-items: stretch; text-align: left; transition: transform .15s; min-width: 0; }
.bz-cell:active { transform: scale(.95); }
.bz-cell .th { width: 100%; aspect-ratio: 1; background: color-mix(in srgb, var(--fg) 8%, transparent); display: grid; place-items: center; overflow: hidden; }
.bz-cell .th svg { width: 38%; height: 38%; color: var(--accent); }
.bz-cell .th img { width: 100%; height: 100%; object-fit: cover; }
.bz-cell .nm { font-size: 13px; line-height: 1.25; padding: 5px 2px 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.bz-row { position: relative; display: flex; align-items: center; }
.bz-row .item { flex: 1; min-width: 0; }
.bz-row .bz-mn { width: 44px; height: 48px; flex: none; display: grid; place-items: center; color: var(--sub); }
.bz-row .bz-mn svg { width: 20px; height: 20px; }
.bz-row .bz-mn:active { color: var(--accent); }
.bz-pick { position: absolute; left: 4px; top: 4px; width: 24px; height: 24px; display: none; place-items: center; background: rgba(0,0,0,.55); border: 2px solid #fff; color: #fff; z-index: 2; }
.bz-pick svg { width: 16px; height: 16px; opacity: 0; }
.bz-selmode .bz-pick { display: grid; }
.bz-row .bz-pick { left: 0; top: 12px; }
.bz-selmode .bz-row .item { padding-left: 32px; }
.bz-sel .bz-pick { background: var(--accent); border-color: var(--accent); }
.bz-sel .bz-pick svg { opacity: 1; }
.bz-sel.bz-cell .th, .bz-sel.bz-row .item { outline: 3px solid var(--accent); outline-offset: -3px; }
.bz-selbar { display: none; flex: none; align-items: center; gap: 4px; padding: 6px 10px; background: var(--panel); overflow-x: auto; scrollbar-width: none; }
.bz-selmode .bz-selbar { display: flex; }
.bz-selmode .appbar { display: none; }
.bz-selbar .n { flex: 1; min-width: 70px; font-size: 18px; font-weight: 300; padding-left: 6px; white-space: nowrap; }
.bz-selbar button { flex: none; }
.bz-drop { outline: 3px dashed var(--accent); outline-offset: -8px; }
.bz-fr { align-items: stretch !important; justify-content: flex-start !important; text-align: left; }
.bz-w { position: relative; width: 100%; height: 100%; padding: 10px 10px 28px; display: flex; flex-direction: column; gap: 3px; overflow: hidden; }
.bz-w .hd { font-size: 12px; opacity: .85; text-transform: lowercase; flex: none; }
.bz-w .rows { display: grid; gap: 2px; flex: 1; min-height: 0; align-content: start; }
.bz-w.wide .rows { grid-template-columns: 1fr 1fr; column-gap: 8px; }
.bz-w .tr { width: 100%; display: flex; align-items: center; gap: 7px; height: 34px; min-width: 0; text-align: left; font-size: 14px; background: rgba(255,255,255,.12); padding: 0 8px; transition: transform .12s; }
.bz-w .tr svg { width: 15px; height: 15px; flex: none; opacity: .9; }
.bz-w .tr span + span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; text-align: left; }
.bz-w .tr > span:only-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.bz-w .tr svg { display: block; }
.bz-w .tr:active { transform: scale(.95); }
.tile .bz-wb { width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,.2); color: #fff; display: grid; place-items: center; flex: none; transition: transform .12s, background .12s; }
.tile .bz-wb svg { width: 20px; height: 20px; }
.tile .bz-wb:active { transform: scale(.9); background: rgba(255,255,255,.4); }
.tile .bz-wb.big { width: 46px; height: 46px; }
.bz-w .btns { position: absolute; right: 8px; bottom: 34px; display: flex; gap: 6px; }
.tile.s .bz-w { padding: 0; }
/* ===== Notițe ===== */
.bz-nlist { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 8px; }
.bz-note { position: relative; display: block; width: 100%; text-align: left; padding: 12px 14px 12px 16px; background: color-mix(in srgb, var(--fg) 7%, transparent); border-left: 5px solid var(--nc, var(--accent)); min-width: 0; transition: transform .15s; }
.bz-note:active { transform: scale(.97); }
.bz-note .t1 { font-size: 20px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: 22px; }
.bz-note .pv { font-size: 14px; color: var(--sub); margin-top: 4px; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-line; word-break: break-word; }
.bz-note .t2 { font-size: 12px; color: var(--sub); margin-top: 6px; display: flex; gap: 10px; align-items: center; }
.bz-note .pn { position: absolute; right: 8px; top: 10px; width: 16px; height: 16px; color: var(--nc, var(--accent)); }
.bz-note .prog { flex: 1; max-width: 90px; height: 4px; background: color-mix(in srgb, var(--fg) 18%, transparent); }
.bz-note .prog i { display: block; height: 100%; background: var(--nc, var(--accent)); }
.bz-sw { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.bz-sw button { height: 48px; position: relative; }
.bz-sw button.on::after { content: ""; position: absolute; inset: 0; border: 4px solid var(--fg); }
.bz-h4 { font-size: 13px; text-transform: lowercase; color: var(--sub); margin: 14px 0 6px; letter-spacing: .04em; }
.bz-nt .editor { padding-top: 8px; }
`));

// ---------- Fișiere ----------
const FCLIP = { paths: [], cut: false };
const FSORT = {
  'nume': (a, b) => bzColl.compare(a.name, b.name),
  'data': (a, b) => b.mtime - a.mtime,
  'mărime': (a, b) => b.size - a.size,
  'tip': (a, b) => bzColl.compare(bzExt(a.name), bzExt(b.name)) || bzColl.compare(a.name, b.name),
};
register({
  id: 'fisiere', name: 'Fișiere', icon: 'folder',
  build(el, st) {
    st.path = '/'; st.items = []; st.sel = new Set(); st.q = '';
    const head = appHead('FIȘIERE', 'acasă');
    const favs = h('div', { class: 'bz-chips' });
    const crumbs = h('div', { class: 'crumbs' });
    const q = h('input', { class: 'field', type: 'search', placeholder: 'caută în acest dosar', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search' });
    const viewB = h('button', { class: 'bz-ib', 'aria-label': 'listă sau grilă' });
    const sortB = h('button', { class: 'bz-ib', 'aria-label': 'sortare', html: ic('bzsort', ''), onclick: () => sheet('sortează după', Object.keys(FSORT).map(k => ({ label: (prefs.fsort || 'nume') === k ? '● ' + k : k, run: () => { prefs.fsort = k; savePrefs(); render(); } }))) });
    const clipBar = h('div', { class: 'bz-clip' });
    const list = h('div');
    const foot = h('div', { class: 'bz-foot' });
    const body = h('div', { class: 'app-body' }, favs, crumbs, h('div', { class: 'bz-tools' }, q, viewB, sortB), clipBar, list, foot);
    const input = h('input', { type: 'file', multiple: true, style: { display: 'none' } });
    const selN = h('div', { class: 'n' });
    const rb = (icon, label, run) => h('button', { class: 'round', 'aria-label': label, title: label, html: ic(icon, ''), onclick: run });
    const selbar = h('div', { class: 'bz-selbar' }, selN,
      rb('bzcopy', 'copiază', () => doClip(false)), rb('bzcut', 'taie', () => doClip(true)), rb('bzzip', 'arhivează', doZip),
      rb('trash', 'șterge', doDelete), rb('bzsel', 'selectează tot', () => { visible().forEach(i => st.sel.add(full(i))); sync(); }), rb('x', 'închide selecția', () => setSel(false)));
    const bar = appbar([
      { icon: 'up', label: 'sus', run: () => { if (st.path !== '/') load(parentOf(st.path)); } },
      { icon: 'upload', label: 'încarcă', run: () => input.click() },
      { icon: 'plus', label: 'dosar nou', run: async () => {
        const n = await ask('nume dosar nou'); if (!n) return;
        try { await api('/mkdir', { json: { path: joinPath(st.path, n) } }); load(st.path); } catch (e) { toast(e.message); }
      } },
      { icon: 'bzsel', label: 'selectează', run: () => setSel(true) },
      { icon: 'eye', label: 'ascunse', run: () => { prefs.hidden = !prefs.hidden; savePrefs(); toast(prefs.hidden ? 'arăt și fișierele ascunse' : 'ascund fișierele care încep cu punct'); load(st.path); } },
    ]);
    bar.classList.add('bz-scroll');
    el.append(head.el, body, selbar, bar, input);
    const full = it => joinPath(st.path, it.name);
    const visible = () => { const n = st.q.toLowerCase(); return st.items.filter(i => !n || i.name.toLowerCase().includes(n)); };
    input.onchange = async () => { await uploadFiles([...input.files], st.path); input.value = ''; load(st.path); };
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('bz-drop'); });
    el.addEventListener('dragleave', e => { if (e.target === el) el.classList.remove('bz-drop'); });
    el.addEventListener('drop', async e => { e.preventDefault(); el.classList.remove('bz-drop'); if (!e.dataTransfer.files.length) return; await uploadFiles([...e.dataTransfer.files], st.path); load(st.path); });
    el.tabIndex = 0;
    el.addEventListener('keydown', e => {
      if (e.target.closest('input, textarea')) return;
      const m = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') setSel(false);
      else if (e.key === 'Delete' && st.sel.size) doDelete();
      else if (m && e.key === 'a') { e.preventDefault(); setSel(true); visible().forEach(i => st.sel.add(full(i))); sync(); }
      else if (m && e.key === 'c' && st.sel.size) { e.preventDefault(); doClip(false); }
      else if (m && e.key === 'x' && st.sel.size) { e.preventDefault(); doClip(true); }
      else if (m && e.key === 'v' && FCLIP.paths.length) { e.preventDefault(); paste(); }
      else if (e.key === 'Backspace' && st.path !== '/') load(parentOf(st.path));
    });
    q.addEventListener('input', () => { st.q = q.value.trim(); render(true); });

    function setSel(on) { el.classList.toggle('bz-selmode', on); if (!on) st.sel.clear(); sync(); }
    function sync() {
      selN.textContent = st.sel.size ? st.sel.size + (st.sel.size === 1 ? ' ales' : ' alese') : 'alege elemente';
      list.querySelectorAll('[data-p]').forEach(n => n.classList.toggle('bz-sel', st.sel.has(n.dataset.p)));
      clipBar.classList.toggle('on', FCLIP.paths.length > 0);
      clipBar.innerHTML = '';
      if (FCLIP.paths.length) clipBar.append(h('span', {}, `${FCLIP.paths.length} ${FCLIP.paths.length === 1 ? 'element' : 'elemente'} ${FCLIP.cut ? 'tăiate' : 'copiate'}`),
        h('button', { class: 'btn acc', onclick: paste }, 'lipește aici'), h('button', { class: 'btn', onclick: () => { FCLIP.paths = []; sync(); } }, 'renunț'));
    }
    function doClip(cut) {
      if (!st.sel.size) return toast('alege ceva întâi');
      FCLIP.paths = [...st.sel]; FCLIP.cut = cut; setSel(false);
      toast(cut ? 'tăiat — deschide dosarul țintă și apasă „lipește”' : 'copiat — deschide dosarul țintă și apasă „lipește”');
    }
    async function paste() {
      if (!FCLIP.paths.length) return;
      try {
        const r = await api(FCLIP.cut ? '/baza/move' : '/baza/copy', { json: { paths: FCLIP.paths, to: st.path } });
        const bad = r.items.filter(x => x.error);
        toast(bad.length ? bad[0].error : (FCLIP.cut ? 'mutat' : 'copiat'));
        if (FCLIP.cut) FCLIP.paths = [];
        bzMemo.recent = null; load(st.path);
      } catch (e) { toast(e.message); }
    }
    async function doDelete(paths) {
      const ps = Array.isArray(paths) ? paths : [...st.sel];
      if (!ps.length) return toast('alege ceva întâi');
      if (!(await confirmBox('ștergi?', ps.length === 1 ? `„${baseName(ps[0])}” merge la gunoi.` : `${ps.length} elemente merg la gunoi.`, 'șterge'))) return;
      try { for (const p of ps) await api('/delete', { json: { path: p } }); toast('șters'); bzMemo.recent = null; setSel(false); load(st.path); } catch (e) { toast(e.message); }
    }
    async function doZip(paths) {
      const ps = Array.isArray(paths) ? paths : [...st.sel];
      if (!ps.length) return toast('alege ceva întâi');
      try {
        const { id } = await api('/arhive/compress', { json: { paths: ps } });
        const t = toast('arhivez…', 600000);
        for (let k = 0; k < 600; k++) {
          await new Promise(r => setTimeout(r, 1000));
          const j = await api('/arhive/job?id=' + id);
          if (j.state === 'done') { t.remove(); toast('arhivă creată: ' + baseName(j.out || '')); setSel(false); load(st.path); return; }
          if (j.state === 'err') { t.remove(); return toast(j.msg || 'n-a mers'); }
          t.firstChild && (t.firstChild.textContent = `arhivez… ${j.pct || 0}%`);
        }
      } catch (e) { toast(e.message); }
    }
    async function props(it) {
      const p = full(it);
      let d = null;
      if (it.dir) d = await api('/baza/du?path=' + encodeURIComponent(p)).catch(() => null);
      dialog((box, close) => {
        const row = (k, v) => h('div', { class: 'set-row', style: { fontSize: '16px', padding: '9px 0' } }, h('span', { class: 'sub' }, k), h('span', { style: { textAlign: 'right', wordBreak: 'break-all', maxWidth: '65%' } }, v));
        box.append(h('h3', {}, it.name), row('loc', parentOf(p)), row('tip', it.dir ? 'dosar' : (it.mime || bzExt(it.name) || 'fișier')),
          row('mărime', it.dir ? (d ? `${size(d.size)} (${d.files} fișiere, ${Math.max(0, d.dirs - 1)} dosare)` : '—') : `${size(it.size)} (${it.size.toLocaleString('ro')} octeți)`),
          row('modificat', new Date(it.mtime).toLocaleString('ro')),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { bzCopyText(p); } }, 'copiază calea'), h('button', { class: 'btn acc', onclick: () => close() }, 'gata')));
      });
    }
    function menu(it) {
      const p = full(it), k = it.dir ? 'dir' : kindOf(it.name, it.mime);
      const isFav = (prefs.favs || []).some(f => f.path === p);
      sheet(it.name, [
        { label: 'selectează', run: () => { setSel(true); st.sel.add(p); sync(); } },
        ...(!it.dir ? [{ label: 'descarcă', run: () => { location.href = fileUrl(p, true); } }] : []),
        ...(!it.dir && navigator.share ? [{ label: 'partajează', run: async () => { try { const b = await (await fetch(fileUrl(p))).blob(); await navigator.share({ files: [new File([b], it.name, { type: b.type })] }); } catch { /* anulat */ } } }] : []),
        ...(!it.dir && k === 'text' ? [{ label: 'deschide ca text', run: () => openEditor(p, { code: true }) }] : []),
        ...(!it.dir ? [{ label: 'deschide în filă nouă', run: () => window.open(fileUrl(p), '_blank') }] : []),
        { label: 'copiază', run: () => { FCLIP.paths = [p]; FCLIP.cut = false; sync(); toast('copiat'); } },
        { label: 'taie', run: () => { FCLIP.paths = [p]; FCLIP.cut = true; sync(); toast('tăiat'); } },
        ...(it.dir ? [{ label: isFav ? 'scoate din favorite' : 'adaugă la favorite', run: () => { prefs.favs = (prefs.favs || []).filter(f => f.path !== p); if (!isFav) prefs.favs.push({ path: p, name: it.name }); savePrefs(); renderFavs(); } },
          { label: 'fixează pe start', run: () => pinTile({ id: 'fisiere', size: 'm', path: p, name: it.name }) }] : []),
        ...(k === 'image' ? [{ label: 'pune ca fundal', run: () => { prefs.wallpaper = p; savePrefs(); toast('fundal schimbat'); } }] : []),
        ...(k === 'image' && window.mzEditPhoto ? [{ label: 'editează poza', run: () => window.mzEditPhoto(p, it) }] : []),
        ...((k === 'image' || k === 'pdf') && window.mzOcr ? [{ label: 'text din ' + (k === 'pdf' ? 'PDF (OCR)' : 'poză'), run: () => window.mzOcr(p) }] : []),
        ...((k === 'audio' || k === 'video') && window.mzTranscribe ? [{ label: 'transcrie (vorbire → text)', run: () => window.mzTranscribe(p) }] : []),
        ...((k === 'audio' || k === 'video' || k === 'image') && window.mzConvert ? [{ label: 'convertește…', run: () => window.mzConvert(p) }] : []),
        { label: 'arhivează (zip)', run: () => doZip([p]) },
        { label: 'redenumește', run: async () => {
          const n = await ask('nume nou', it.name); if (!n || n === it.name) return;
          try { await api('/rename', { json: { from: p, to: joinPath(st.path, n) } }); load(st.path); } catch (e) { toast(e.message); }
        } },
        { label: 'proprietăți', run: () => props(it) },
        { label: 'șterge', danger: true, run: () => doDelete([p]) },
      ]);
    }
    function thumbFor(it, k) {
      if (it.dir) return ic('folder', '');
      return ic(kindIcon(k), '');
    }
    function fillThumb(box, it, k, p) {
      box.innerHTML = thumbFor(it, k);
      if (!it.dir && (k === 'image' || k === 'video')) {
        const img = h('img', { src: bzThumb(p), loading: 'lazy', alt: '' });
        img.onerror = () => { img.onerror = null; if (k === 'image' && it.size < 6e6) img.src = fileUrl(p); else img.remove(); };
        img.onload = () => { box.innerHTML = ''; box.append(img); };
      }
    }
    function open(it) { const p = full(it); if (el.classList.contains('bz-selmode')) { st.sel.has(p) ? st.sel.delete(p) : st.sel.add(p); sync(); return; } it.dir ? load(p) : openFile(p, it); }
    function listRow(it) {
      const p = full(it), k = it.dir ? 'dir' : kindOf(it.name, it.mime);
      const sq = h('span', { class: 'sq' + (it.dir ? '' : ' alt') });
      fillThumb(sq, it, k, p);
      const row = h('button', { class: 'item', onclick: () => open(it) }, sq,
        h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name), h('div', { class: 't2' }, it.dir ? ago(it.mtime) : `${size(it.size)} · ${ago(it.mtime)}`)));
      longPress(row, () => { vibrate(15); setSel(true); st.sel.add(p); sync(); });
      return h('div', { class: 'bz-row', 'data-p': p }, h('span', { class: 'bz-pick', html: ic('bzcheck', '') }), row,
        h('button', { class: 'bz-mn', 'aria-label': 'mai multe', html: ic('bzmore', ''), onclick: () => menu(it) }));
    }
    function gridCell(it) {
      const p = full(it), k = it.dir ? 'dir' : kindOf(it.name, it.mime);
      const th = h('div', { class: 'th' }); fillThumb(th, it, k, p);
      const c = h('button', { class: 'bz-cell', 'data-p': p, onclick: () => open(it) }, h('span', { class: 'bz-pick', html: ic('bzcheck', '') }), th, h('div', { class: 'nm' }, it.name));
      longPress(c, () => { if (el.classList.contains('bz-selmode')) return menu(it); vibrate(15); setSel(true); st.sel.add(p); sync(); });
      return c;
    }
    function renderFavs() {
      favs.innerHTML = ''; favs.style.display = (prefs.favs || []).length ? '' : 'none';
      favs.append(h('button', { class: 'bz-chip' + (st.path === '/' ? ' on' : ''), onclick: () => load('/') }, h('span', { html: ic('home', '') }), 'acasă'));
      for (const f of prefs.favs || []) {
        const b = h('button', { class: 'bz-chip' + (st.path === f.path ? ' on' : ''), onclick: () => load(f.path) }, h('span', { html: ic('bzstar', '') }), f.name);
        longPress(b, () => sheet(f.name, [{ label: 'scoate din favorite', run: () => { prefs.favs = prefs.favs.filter(x => x.path !== f.path); savePrefs(); renderFavs(); } }]));
        favs.append(b);
      }
    }
    function render(keepScroll) {
      const mode = prefs.fview === 'grid' ? 'grid' : 'list';
      viewB.innerHTML = ic(mode === 'grid' ? 'bzlist' : 'bzgrid', '');
      viewB.onclick = () => { prefs.fview = mode === 'grid' ? 'list' : 'grid'; savePrefs(); render(); };
      const cmp = FSORT[prefs.fsort || 'nume'] || FSORT.nume;
      const items = visible().sort((a, b) => (b.dir - a.dir) || cmp(a, b));
      list.innerHTML = ''; list.className = mode === 'grid' ? 'bz-grid' : '';
      if (!st.items.length) { list.className = ''; list.append(emptyState({ icon: 'folder', title: 'dosarul e gol', text: 'Încarcă fișiere de pe telefon sau creează un dosar nou.', action: { label: 'încarcă fișiere', run: () => input.click() }, color: '#e3a21a' })); }
      else if (!items.length) { list.className = ''; list.append(h('div', { class: 'empty' }, `nimic cu „${st.q}” aici`)); }
      for (const it of items) list.append(mode === 'grid' ? gridCell(it) : listRow(it));
      const nd = items.filter(i => i.dir).length, nf = items.length - nd;
      foot.textContent = items.length ? `${nd} ${nd === 1 ? 'dosar' : 'dosare'} · ${nf} ${nf === 1 ? 'fișier' : 'fișiere'} · ${size(items.reduce((s, i) => s + (i.dir ? 0 : i.size), 0))}` : '';
      sync();
      if (!keepScroll && window.anim && items.length < 80) anim.stagger(list);
    }
    async function load(p) {
      try {
        const r = await api('/ls?path=' + encodeURIComponent(p) + (prefs.hidden ? '&hidden=1' : ''));
        const changed = r.path !== st.path;
        st.path = r.path; st.items = r.items;
        if (changed) { st.q = ''; q.value = ''; st.sel.clear(); }
        head.title.textContent = r.path === '/' ? 'acasă' : baseName(r.path).toLowerCase();
        crumbs.innerHTML = '';
        const parts = r.path.split('/').filter(Boolean);
        crumbs.append(h('button', { onclick: () => load('/') }, 'acasă'));
        parts.forEach((part, i) => { crumbs.append(' › ', h('button', { onclick: () => load('/' + parts.slice(0, i + 1).join('/')) }, part)); });
        renderFavs(); render();
        if (changed) body.scrollTop = 0;
        crumbs.scrollLeft = 9999;
      } catch (e) { toast(e.message); }
    }
    st.load = load; st.sync = sync;
    load('/');
  },
  show(el, st, arg) { if (arg) st.load(arg); else st.sync?.(); },
  async live(L) {
    L.hasBack = false;
    if (L.size === 's') return;
    const r = await bzCached('recent', 60000, () => api('/recent'));
    const items = r.items.slice(0, L.size === 'w' ? 4 : 3);
    bzFront(L, L.size + items.map(i => i.path + i.mtime).join('|'), () => h('div', { class: 'bz-w' + (L.size === 'w' ? ' wide' : '') },
      h('div', { class: 'hd' }, 'fișiere recente'),
      h('div', { class: 'rows' }, items.length ? items.map(i => {
        const k = kindOf(i.name);
        return h('button', { class: 'tr', onclick: e => { e.stopPropagation(); vibrate(); openFile(i.path, { name: i.name }); }, onpointerdown: e => e.stopPropagation() },
          h('span', { html: ic(kindIcon(k), '') }), h('span', {}, i.name));
      }) : [h('div', { class: 'small' }, 'niciun fișier încă')])));
  },
});
document.head.append(h('style', {}, `
.bz-np { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 8px 28px; align-items: start; }
.bz-np .art { max-height: 46vh; max-width: 460px; justify-self: center; overflow: hidden; }
.bz-np .art img { display: block; }
.bz-npi .t1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bz-ctl2 { display: flex; justify-content: center; gap: 10px; margin-top: 14px; }
.bz-cur .t1 { color: var(--accent); }
.bz-mu .cv { position: absolute; inset: 0; background: rgba(0,0,0,.18); display: grid; place-items: center; overflow: hidden; }
.bz-mu .cv::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.45), rgba(0,0,0,.1) 40%, rgba(0,0,0,.55)); }
.bz-mu .cv img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.bz-mu .cv svg { width: 40px; height: 40px; opacity: .5; }
.bz-mu .tt { position: relative; min-width: 0; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
.bz-mu .tt .mid { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 17px; }
.bz-mu.wide .cv { right: auto; width: 168px; }
.bz-mu.wide .cv + .tt { margin-left: 160px; }
.bz-mu .btns { bottom: 30px; }
.bz-mu:not(.wide) .btns { left: 6px; right: 6px; justify-content: center; }
`));
function openFile(path, it) {
  it = it || { name: baseName(path) };
  // viz: PDF, Word, Excel/CSV și Markdown se deschid în aplicație (apps/vizualizare.js); dacă lipsește, merge ca înainte
  if (window.mzOpen?.(path, it)) return;
  const k = kindOf(it.name, it.mime);
  if (k === 'image' || k === 'video') return openViewer([{ path, name: it.name, mime: it.mime }], 0);
  if (k === 'audio') return playQueue([{ path, name: it.name }], 0, true);
  if (k === 'text' && it.size < 2e6) return openEditor(path, { code: !/\.(txt|md)$/i.test(it.name) });
  if (k === 'pdf') return window.open(fileUrl(path), '_blank');
  location.href = fileUrl(path, true);
}

async function uploadFiles(files, dir) {
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const t = toast('', 600000);
    t.append(`încarc ${f.name} (${i + 1}/${files.length})`, h('div', { class: 'prog' }, h('i')));
    await new Promise(resolve => {
      const x = new XMLHttpRequest();
      x.open('PUT', '/api/file?path=' + encodeURIComponent(joinPath(dir, f.name)));
      x.setRequestHeader('x-mozaic', '1');
      x.upload.onprogress = e => { if (e.lengthComputable) t.querySelector('i').style.width = (e.loaded / e.total * 100) + '%'; };
      x.onload = () => { if (x.status >= 300) toast('n-a mers: ' + f.name); resolve(); };
      x.onerror = () => { toast('n-a mers: ' + f.name); resolve(); };
      x.send(f);
    });
  }
  toast(files.length === 1 ? 'fișier încărcat' : `${files.length} fișiere încărcate`);
}

// ---------- Editor de text (pentru notițe și fișiere) ----------
function openEditor(path, opts = {}) {
  return layer(async (el, close) => {
    const saved = h('span', { class: 'saved' });
    const name = h('div', { class: 'app-name' }, opts.label || baseName(path), saved);
    const ta = h('textarea', { class: 'editor' + (opts.code ? ' code' : ''), spellcheck: opts.code ? 'false' : 'true', placeholder: opts.placeholder || '' });
    let dirty = false, timer = 0, orig = '';
    const words = () => { const n = (ta.value.match(/\S+/g) || []).length; return opts.code ? `${ta.value.split('\n').length} rânduri` : `${n} ${n === 1 ? 'cuvânt' : 'cuvinte'}`; };
    const save = async () => {
      if (!dirty) return; dirty = false; clearTimeout(timer);
      saved.textContent = '· se salvează…';
      try { await api('/file?path=' + encodeURIComponent(path), { method: 'PUT', body: ta.value }); saved.textContent = '· salvat ✓ · ' + words(); opts.onSave?.(ta.value); }
      catch (e) { dirty = true; saved.textContent = '· nesalvat!'; toast(e.message); }
    };
    ta.addEventListener('input', () => { dirty = true; saved.textContent = '· se scrie… · ' + words(); clearTimeout(timer); timer = setTimeout(save, 800); });
    // listă de bifat: Enter continuă lista, butonul „bifează” schimbă rândul curent
    const lineBounds = () => { const v = ta.value, a = ta.selectionStart; const s = v.lastIndexOf('\n', a - 1) + 1; let e = v.indexOf('\n', a); if (e < 0) e = v.length; return [s, e]; };
    const setLine = txt => { const [s, e] = lineBounds(); ta.setRangeText(txt, s, e, 'end'); ta.dispatchEvent(new Event('input')); };
    const toggleCheck = () => {
      const [s, e] = lineBounds(); const line = ta.value.slice(s, e);
      if (/^(\s*)- \[ \] /.test(line)) setLine(line.replace('- [ ] ', '- [x] '));
      else if (/^(\s*)- \[x\] /i.test(line)) setLine(line.replace(/- \[x\] /i, '- [ ] '));
      else setLine('- [ ] ' + line);
      ta.focus();
    };
    ta.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || opts.code) return;
      const [s, en] = lineBounds(); const line = ta.value.slice(s, en);
      const m = line.match(/^(\s*)- \[[ x]\] (.*)$/i);
      if (!m || ta.selectionStart !== en) return;
      e.preventDefault();
      if (!m[2].trim()) { ta.setRangeText('', s, en, 'end'); } else ta.setRangeText('\n' + m[1] + '- [ ] ', en, en, 'end');
      ta.dispatchEvent(new Event('input'));
    });
    el._onclose = save;
    const moreMenu = () => sheet('mai multe', [
      { label: 'descarcă', run: async () => { dirty = true; await save(); location.href = fileUrl(path, true); } },
      { label: 'copiază tot textul', run: () => bzCopyText(ta.value) },
      ...(/\.(md|markdown)$/i.test(path) && window.mzMdPreview ? [{ label: 'previzualizare', run: async () => { dirty = true; await save(); window.mzMdPreview(() => ta.value, path); } }] : []),
    ]);
    const bar = appbar([
      ...(opts.code || !opts.onDelete ? [{ icon: 'save', label: 'salvează', run: async () => { dirty = true; await save(); } }] : []),
      ...(!opts.code ? [{ icon: 'bzcheck', label: 'bifează', run: toggleCheck }] : []),
      ...(opts.tools || []).map(t => ({ ...t, run: () => t.run({ close, ta, save }) })),
      ...(opts.onDelete ? [{ icon: 'trash', label: 'șterge', run: async () => {
        if (!(await confirmBox('ștergi notița?', 'Se șterge definitiv.', 'șterge'))) return;
        dirty = false; await opts.onDelete(); close();
      } }] : []),
      { icon: 'bzmore', label: 'mai multe', run: moreMenu },
    ]);
    bar.classList.add('bz-scroll');
    el.append(h('div', { class: 'app-head', style: { paddingBottom: '8px' } }, name), ta, bar);
    if (opts.isNew) { ta.value = opts.initial || ''; ta.focus(); if (opts.initial) { dirty = true; ta.setSelectionRange(ta.value.length, ta.value.length); } return; }
    try {
      const r = await fetch(fileUrl(path));
      orig = r.ok ? await r.text() : '';
      ta.value = orig; saved.textContent = '· ' + words();
      if (!opts.code) ta.focus();
    } catch (e) { toast(e.message); }
  });
}

// ---------- Notițe ----------
const NOTES = '/Notițe';
const NCOLORS = ['#e3a21a', '#d24726', '#00a300', '#2d89ef', '#603cba', '#008272', '#e671b8', '#7e7e7e'];
const noteTitle = t => { const l = t.split('\n').map(s => s.trim()).find(Boolean); return l ? l.replace(/^#+\s*/, '').replace(/^- \[[ x]\]\s*/i, '') : ''; };
const notePrev = t => t.split('\n').map(s => s.trim()).filter(Boolean).slice(1, 4).join('\n').replace(/^#+\s*/gm, '').replace(/^- \[ \]\s*/gm, '☐ ').replace(/^- \[x\]\s*/gim, '☑ ');
const noteProg = t => { const a = (t.match(/^\s*- \[ \]/gm) || []).length, b = (t.match(/^\s*- \[x\]/gim) || []).length; return a + b ? [b, a + b] : null; };
async function bzNotes() {
  await api('/mkdir', { json: { path: NOTES } }).catch(() => {});
  const r = await api('/ls?path=' + encodeURIComponent(NOTES));
  const notes = r.items.filter(i => !i.dir && /\.(md|txt)$/i.test(i.name));
  bzNotes.c = bzNotes.c || {};
  await Promise.all(notes.map(async n => {
    const c = bzNotes.c[n.name];
    if (c && c.m === n.mtime) { n.text = c.text; return; }
    let text = '';
    if (n.size < 60000) { try { text = await (await fetch(fileUrl(joinPath(NOTES, n.name)))).text(); } catch { /* gol */ } }
    bzNotes.c[n.name] = { m: n.mtime, text }; n.text = text;
  }));
  return notes;
}
async function bzQuickNote(text) {
  await api('/mkdir', { json: { path: NOTES } }).catch(() => {});
  await api('/file?path=' + encodeURIComponent(`${NOTES}/${bzStamp()}.md`), { method: 'PUT', body: text });
  bzMemo.notes = null; toast('notiță salvată');
  live.notite && APPS.notite.live(live.notite);
}
register({
  id: 'notite', name: 'Notițe', icon: 'note', color: '#e3a21a',
  build(el, st) {
    st.q = ''; st.f = 'toate'; st.notes = [];
    const head = appHead('NOTIȚE', 'toate');
    const list = h('div', { class: 'bz-nlist' });
    const q = h('input', { class: 'field', type: 'search', placeholder: 'caută în notițe', spellcheck: 'false', enterkeyhint: 'search' });
    const sortB = h('button', { class: 'bz-ib', 'aria-label': 'sortare', html: ic('bzsort', ''), onclick: () => sheet('sortează după', ['data', 'titlu'].map(k => ({ label: (prefs.nsort || 'data') === k ? '● ' + k : k, run: () => { prefs.nsort = k; savePrefs(); render(); } }))) });
    const chips = h('div', { class: 'bz-chips' });
    el.append(head.el, h('div', { class: 'app-body' }, h('div', { class: 'bz-tools' }, q, sortB), chips, list), appbar([
      { icon: 'plus', label: 'notiță nouă', run: () => st.newNote() },
      { icon: 'bzcheck', label: 'listă nouă', run: () => st.newNote('- [ ] ') },
      { icon: 'refresh', label: 'reîncarcă', run: () => st.load() },
    ]));
    const pins = () => prefs.npin || (prefs.npin = []);
    const colOf = n => (prefs.ncol || {})[n.name];
    const open = (n, isNew) => {
      const p = joinPath(NOTES, n.name);
      openEditor(p, { label: 'notiță', onSave: () => { bzMemo.notes = null; st.load(); }, onDelete: () => api('/delete', { json: { path: p } }).then(() => { bzMemo.notes = null; st.load(); }),
        tools: [{ icon: 'bzpin', label: pins().includes(n.name) ? 'desfixează' : 'fixează', run: ({ close }) => { togglePin(n); close(); } },
                { icon: 'bzsun', label: 'culoare', run: () => pickColor(n) }] });
    };
    function togglePin(n) { const a = pins(), i = a.indexOf(n.name); i < 0 ? a.push(n.name) : a.splice(i, 1); savePrefs(); render(); }
    function pickColor(n) {
      dialog((box, close) => {
        const sw = h('div', { class: 'bz-sw' });
        for (const c of [null, ...NCOLORS]) sw.append(h('button', { class: colOf(n) === (c || undefined) ? 'on' : '', style: { background: c || 'var(--panel)' }, 'aria-label': c || 'fără culoare',
          onclick: () => { prefs.ncol = prefs.ncol || {}; if (c) prefs.ncol[n.name] = c; else delete prefs.ncol[n.name]; savePrefs(); close(); render(); } }, c ? '' : '∅'));
        box.append(h('h3', {}, 'culoarea notiței'), sw);
      });
    }
    st.newNote = (initial) => {
      const p = `${NOTES}/${bzStamp()}.md`;
      openEditor(p, { label: initial ? 'listă nouă' : 'notiță nouă', isNew: true, initial, placeholder: 'scrie ceva…', onSave: () => { bzMemo.notes = null; st.load(); }, onDelete: () => api('/delete', { json: { path: p } }).then(() => { bzMemo.notes = null; st.load(); }) });
    };
    function render() {
      chips.innerHTML = '';
      const hasPins = st.notes.some(n => pins().includes(n.name));
      for (const [k, label] of [['toate', 'toate'], ['fixate', 'fixate'], ['liste', 'liste de bifat']]) {
        if (k === 'fixate' && !hasPins) continue;
        chips.append(h('button', { class: 'bz-chip' + (st.f === k ? ' on' : ''), onclick: () => { st.f = k; render(); } }, `${label}`));
      }
      const needle = st.q.toLowerCase();
      let ns = st.notes.filter(n => (!needle || n.text.toLowerCase().includes(needle) || n.name.toLowerCase().includes(needle)) &&
        (st.f === 'toate' || (st.f === 'fixate' && pins().includes(n.name)) || (st.f === 'liste' && noteProg(n.text))));
      const byT = (prefs.nsort || 'data') === 'titlu';
      ns.sort((a, b) => (pins().includes(b.name) - pins().includes(a.name)) || (byT ? bzColl.compare(noteTitle(a.text) || a.name, noteTitle(b.text) || b.name) : b.mtime - a.mtime));
      list.innerHTML = '';
      if (!st.notes.length) { list.style.display = 'block'; list.append(emptyState({ icon: 'note', title: 'nicio notiță încă', text: 'Scrie liste, idei sau amintiri. Se salvează singure, pe serverul tău.', action: { label: 'scrie prima notiță', run: () => st.newNote() }, color: '#e3a21a' })); return; }
      list.style.display = '';
      if (!ns.length) { list.style.display = 'block'; list.append(h('div', { class: 'empty' }, 'nicio notiță găsită')); return; }
      for (const n of ns) {
        const pr = noteProg(n.text), col = colOf(n);
        const card = h('button', { class: 'bz-note', style: col ? { '--nc': col } : null, onclick: () => open(n) },
          pins().includes(n.name) ? h('span', { class: 'pn', html: ic('bzpin', '') }) : null,
          h('div', { class: 't1' }, noteTitle(n.text) || noExt(n.name)),
          notePrev(n.text) ? h('div', { class: 'pv' }, notePrev(n.text)) : null,
          h('div', { class: 't2' }, h('span', {}, ago(n.mtime)), pr ? h('span', { class: 'prog' }, h('i', { style: { width: pr[0] / pr[1] * 100 + '%' } })) : null, pr ? h('span', {}, `${pr[0]}/${pr[1]}`) : null));
        longPress(card, () => { vibrate(15); sheet(noteTitle(n.text) || n.name, [
          { label: pins().includes(n.name) ? 'desfixează' : 'fixează sus', run: () => togglePin(n) },
          { label: 'culoare', run: () => pickColor(n) },
          { label: 'duplică', run: () => bzQuickNote(n.text).then(() => st.load()) },
          { label: 'copiază textul', run: () => bzCopyText(n.text) },
          { label: 'șterge', danger: true, run: async () => { if (await confirmBox('ștergi notița?', 'Se șterge definitiv.', 'șterge')) { await api('/delete', { json: { path: joinPath(NOTES, n.name) } }); bzMemo.notes = null; st.load(); } } },
        ]); });
        list.append(card);
      }
      if (window.anim && ns.length < 60) anim.stagger(list);
    }
    q.addEventListener('input', () => { st.q = q.value.trim(); render(); });
    st.load = async () => { try { st.notes = await bzNotes(); } catch (e) { toast(e.message); } render(); };
    st.load();
  },
  show(el, st) { st.load?.(); },
  async live(L) {
    L.hasBack = false;
    const notes = await bzCached('notes', 20000, async () => (await bzNotes()).sort((a, b) => b.mtime - a.mtime));
    L.tile.querySelector('.badge').textContent = notes.length || '';
    if (L.size === 's') return;
    const quick = bzWb('plus', 'notiță rapidă', async () => { const t = await ask('notiță rapidă', '', 'salvează'); if (t) { try { await bzQuickNote(t); } catch (e) { toast(e.message); } } }, 'big');
    const top = notes.slice(0, L.size === 'w' ? 4 : 2);
    bzFront(L, L.size + top.map(n => n.name + n.mtime).join('|'), () => h('div', { class: 'bz-w' + (L.size === 'w' ? ' wide' : '') },
      h('div', { class: 'hd' }, 'notițe'),
      h('div', { class: 'rows', style: { paddingRight: '44px' } }, top.length ? top.map(n => h('button', { class: 'tr', style: { height: L.size === 'w' ? '34px' : '40px' }, onclick: e => { e.stopPropagation(); vibrate(); open2(n); }, onpointerdown: e => e.stopPropagation() },
        h('span', {}, noteTitle(n.text) || noExt(n.name)))) : [h('div', { class: 'small' }, 'nicio notiță încă')]),
      h('div', { class: 'btns' }, quick)));
    function open2(n) { openApp('notite'); setTimeout(() => openEditor(joinPath(NOTES, n.name), { label: 'notiță', onSave: () => { bzMemo.notes = null; }, onDelete: () => api('/delete', { json: { path: joinPath(NOTES, n.name) } }).then(() => { bzMemo.notes = null; }) }), 380); }
  },
});

// ---------- Muzică ----------
const audio = $('#audio');
const player = { queue: [], i: -1, shuffle: false, repeat: 0, listeners: new Set(), tags: {}, sleepAt: 0, eq: null };
const bzTags = t => player.tags[t.path] || (player.tags[t.path] = { title: noExt(t.name), artist: '', album: '', pending: true });
function bzLoadTags(t) {
  const c = player.tags[t.path];
  if (c && !c.pending) return Promise.resolve(c);
  return api('/baza/tags?path=' + encodeURIComponent(t.path)).then(r => {
    const x = { title: r.title || noExt(t.name), artist: r.artist || '', album: r.album || '', year: r.year, cover: r.cover, dur: r.duration };
    player.tags[t.path] = x; return x;
  }).catch(() => (player.tags[t.path] = { title: noExt(t.name), artist: '', album: '' }));
}
function playQueue(q, i, openNow) {
  player.queue = q; playAt(i);
  if (openNow) openApp('muzica', 'acum');
}
function playAt(i) {
  if (!player.queue.length) return;
  player.i = (i + player.queue.length) % player.queue.length;
  const t = player.queue[player.i];
  audio.src = fileUrl(t.path);
  audio.play().catch(() => {});
  setMeta(t);
  bzLoadTags(t).then(() => { if (player.queue[player.i] === t) { setMeta(t); emitPlayer(); } });
  emitPlayer();
}
function setMeta(t) {
  if (!('mediaSession' in navigator)) return;
  const g = bzTags(t), ms = navigator.mediaSession;
  try {
    ms.metadata = new MediaMetadata({ title: g.title, artist: g.artist || 'Mozaic', album: g.album || parentOf(t.path).split('/').pop() || 'muzică',
      artwork: [{ src: location.origin + bzCover(t.path), sizes: '480x480', type: 'image/jpeg' }] });
    ms.setActionHandler('previoustrack', () => prevTrack());
    ms.setActionHandler('nexttrack', () => nextTrack());
    ms.setActionHandler('play', () => audio.play());
    ms.setActionHandler('pause', () => audio.pause());
    ms.setActionHandler('seekbackward', () => { audio.currentTime = Math.max(0, audio.currentTime - 10); });
    ms.setActionHandler('seekforward', () => { audio.currentTime = Math.min(audio.duration || 1e9, audio.currentTime + 10); });
    ms.setActionHandler('seekto', e => { if (e.seekTime != null) audio.currentTime = e.seekTime; });
  } catch { /* browser vechi */ }
}
function prevTrack() { if (audio.currentTime > 4) audio.currentTime = 0; else playAt(player.i - 1); }
function nextTrack(auto) {
  const n = player.queue.length; if (!n) return;
  if (auto && player.repeat === 2) { audio.currentTime = 0; audio.play(); return; }
  if (player.shuffle && n > 1) { let k; do { k = Math.floor(Math.random() * n); } while (k === player.i); return playAt(k); }
  if (auto && player.i + 1 >= n && player.repeat === 0) { audio.pause(); audio.currentTime = 0; return emitPlayer(); }
  playAt(player.i + 1);
}
audio.addEventListener('ended', () => nextTrack(true));
for (const ev of ['play', 'pause']) audio.addEventListener(ev, emitPlayer);
let bzPosT = 0;
audio.addEventListener('timeupdate', () => {
  const now = Date.now(); if (now - bzPosT < 1000) return; bzPosT = now;
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio.duration > 0 && isFinite(audio.duration)) {
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch { /* ok */ }
  }
});
function emitPlayer() { player.listeners.forEach(f => f()); const L = live.muzica; if (L) APPS.muzica.live(L); }
// cronometru de oprire (cu estompare în ultimele 10 secunde)
function bzSleep(min) {
  clearInterval(bzSleep.t); audio.volume = 1;
  player.sleepAt = min ? Date.now() + min * 60000 : 0;
  if (!min) { toast('cronometru oprit'); return emitPlayer(); }
  toast(`muzica se oprește peste ${min} min`);
  bzSleep.t = setInterval(() => {
    const left = player.sleepAt - Date.now();
    if (left <= 0) { clearInterval(bzSleep.t); audio.pause(); audio.volume = 1; player.sleepAt = 0; emitPlayer(); }
    else if (left < 10000) audio.volume = Math.max(0.05, left / 10000);
  }, 500);
  emitPlayer();
}
const BZ_EQ = { 'normal': [0, 0, 0], 'bas': [7, 0, -1], 'voce': [-3, 4, 2], 'acuți': [-2, 0, 7], 'rock': [5, -2, 5] };
function bzEq(name) {
  try {
    if (!player.eq) {
      const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      const f = [['lowshelf', 160], ['peaking', 1000], ['highshelf', 5000]].map(([type, fr]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = fr; return b; });
      src.connect(f[0]); f[0].connect(f[1]); f[1].connect(f[2]); f[2].connect(ctx.destination);
      player.eq = { ctx, f, name: 'normal' };
    }
    const e = player.eq; e.ctx.resume?.();
    BZ_EQ[name].forEach((g, k) => { e.f[k].gain.value = g; }); e.name = name;
    prefs.eq = name; savePrefs();
    toast('egalizor: ' + name); emitPlayer();
  } catch { toast('egalizorul nu merge pe acest browser'); }
}
async function bzPlayRandom() {
  const r = await bzCached('audioAll', 300000, () => api('/find?kind=audio'));
  if (!r.items.length) return toast('nicio melodie încă');
  player.shuffle = true;
  playQueue(r.items.slice(), Math.floor(Math.random() * r.items.length));
}

register({
  id: 'muzica', name: 'Muzică', icon: 'music', color: '#d24726',
  build(el, st) {
    st.q = '';
    const tracks = h('div');
    const tq = h('input', { class: 'field', type: 'search', placeholder: 'caută melodii', spellcheck: 'false' });
    const mixB = h('button', { class: 'bz-chip', onclick: () => { if (!st.items?.length) return; player.shuffle = true; playQueue(st.items.slice(), Math.floor(Math.random() * st.items.length)); st.goNow(); } }, h('span', { html: ic('shuffle', '') }), 'amestecă tot');
    const lib = h('div', {}, h('div', { class: 'bz-tools' }, tq), h('div', { class: 'bz-chips' }, mixB), tracks);
    const np = h('div', { class: 'np bz-np' });
    const art = h('div', { class: 'art', html: ic('music', '') });
    const t1 = h('div', { class: 't1' }, 'nimic nu cântă');
    const t2 = h('div', { class: 't2' }, 'alege o melodie din listă');
    const seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'poziție' });
    const tA = h('span'), tB = h('span');
    const playBtn = h('button', { class: 'round', 'aria-label': 'redă / pauză', html: ic('play', ''), onclick: () => { if (player.i < 0) return bzPlayRandom(); audio.paused ? audio.play() : audio.pause(); } });
    const shufBtn = h('button', { class: 'bz-ib', 'aria-label': 'amestecat', html: ic('shuffle', ''), onclick: () => { player.shuffle = !player.shuffle; toast(player.shuffle ? 'amestecat' : 'în ordine'); render(); } });
    const repBtn = h('button', { class: 'bz-ib', 'aria-label': 'repetare', html: ic('bzrepeat', ''), onclick: () => { player.repeat = (player.repeat + 1) % 3; toast(['fără repetare', 'repet lista', 'repet melodia'][player.repeat]); render(); } });
    const sleepB = h('button', { class: 'bz-ib', 'aria-label': 'cronometru de oprire', html: ic('bztimer', ''), onclick: () => sheet('oprește muzica peste', [
      ...[15, 30, 45, 60, 90].map(m => ({ label: m + ' minute', run: () => bzSleep(m) })), ...(player.sleepAt ? [{ label: 'anulează cronometrul', run: () => bzSleep(0) }] : [])]) });
    const eqB = h('button', { class: 'bz-ib', 'aria-label': 'egalizor', html: ic('bzeq', ''), onclick: () => sheet('egalizor', Object.keys(BZ_EQ).map(k => ({ label: (player.eq?.name || 'normal') === k ? '● ' + k : k, run: () => bzEq(k) }))) });
    const qB = h('button', { class: 'bz-ib', 'aria-label': 'coada', html: ic('bzqueue', ''), onclick: () => el.querySelector('.pv-pages').go?.(2) || st.goQ?.() });
    const sleepL = h('div', { class: 'sub', style: { textAlign: 'center', fontSize: '13px', minHeight: '18px', marginTop: '8px' } });
    const info = h('div', { class: 'bz-npi' }, t1, t2);
    np.append(art, h('div', {}, info, seek, h('div', { class: 'times' }, tA, tB),
      h('div', { class: 'ctl' }, h('button', { class: 'round', 'aria-label': 'anterioara', html: ic('prev', ''), onclick: prevTrack }), playBtn,
        h('button', { class: 'round', 'aria-label': 'următoarea', html: ic('next', ''), onclick: () => nextTrack() })),
      h('div', { class: 'bz-ctl2' }, shufBtn, repBtn, sleepB, eqB, qB), sleepL));
    let seeking = false;
    seek.addEventListener('input', () => { seeking = true; tA.textContent = dur(seek.value / 1000 * (audio.duration || 0)); });
    seek.addEventListener('change', () => { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; seeking = false; });
    const onTime = () => {
      if (el.classList.contains('hidden-app')) return;
      if (!seeking) tA.textContent = dur(audio.currentTime);
      tB.textContent = dur(audio.duration);
      if (!seeking && audio.duration) seek.value = audio.currentTime / audio.duration * 1000;
      if (player.sleepAt) { const m = Math.max(0, Math.ceil((player.sleepAt - Date.now()) / 60000)); sleepL.textContent = `se oprește peste ${m} min`; } else sleepL.textContent = '';
    };
    audio.addEventListener('timeupdate', onTime);
    // coada de redare
    const queue = h('div');
    const renderQueue = () => {
      queue.innerHTML = '';
      if (!player.queue.length) { queue.append(emptyState({ icon: 'music', title: 'coada e goală', text: 'Alege o melodie din listă și apare aici, cu ce urmează.', color: '#d24726' })); return; }
      queue.append(h('div', { class: 'bz-tools' }, h('div', { class: 'sub', style: { flex: 1 } }, `${player.queue.length} melodii`),
        h('button', { class: 'btn', onclick: () => { const t = player.queue[player.i]; player.queue = t ? [t] : []; player.i = t ? 0 : -1; renderQueue(); } }, 'păstrează doar ce cântă')));
      player.queue.forEach((t, k) => {
        const g = bzTags(t);
        const mv = (d) => { const j = k + d; if (j < 0 || j >= player.queue.length) return; const q = player.queue; [q[k], q[j]] = [q[j], q[k]]; if (player.i === k) player.i = j; else if (player.i === j) player.i = k; renderQueue(); };
        queue.append(h('div', { class: 'bz-row' + (k === player.i ? ' bz-cur' : '') },
          h('button', { class: 'item track' + (k === player.i ? ' on' : ''), onclick: () => playAt(k) }, h('span', { class: 'sq alt', html: ic(k === player.i && !audio.paused ? 'bzplay' : 'music', '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, g.title), h('div', { class: 't2' }, g.artist || parentOf(t.path)))),
          h('button', { class: 'bz-mn', 'aria-label': 'mai sus', html: ic('up', ''), onclick: () => mv(-1) }),
          h('button', { class: 'bz-mn', 'aria-label': 'mai jos', html: '<span style="display:block;transform:rotate(180deg);height:20px">' + ic('up', '') + '</span>', onclick: () => mv(1) }),
          h('button', { class: 'bz-mn', 'aria-label': 'scoate', html: ic('x', ''), onclick: () => { player.queue.splice(k, 1); if (k < player.i) player.i--; else if (k === player.i) { if (!player.queue.length) { audio.pause(); player.i = -1; } else playAt(Math.min(k, player.queue.length - 1)); } renderQueue(); } })));
      });
    };
    let lastKey = '';
    const render = () => {
      const t = player.queue[player.i];
      const g = t ? bzTags(t) : null;
      t1.textContent = g ? g.title : 'nimic nu cântă';
      t2.textContent = g ? [g.artist, g.album].filter(Boolean).join(' · ') || (parentOf(t.path) === '/' ? 'acasă' : parentOf(t.path)) : 'apasă ▶ ca să pornești o selecție aleatorie';
      playBtn.innerHTML = ic(audio.paused ? 'play' : 'pause', '');
      shufBtn.classList.toggle('on', player.shuffle); repBtn.classList.toggle('on', player.repeat > 0);
      repBtn.title = ['fără repetare', 'repet lista', 'repet melodia'][player.repeat]; repBtn.innerHTML = ic('bzrepeat', '') + (player.repeat === 2 ? '<b style="position:absolute;font-size:10px">1</b>' : ''); repBtn.style.position = 'relative';
      sleepB.classList.toggle('on', !!player.sleepAt); eqB.classList.toggle('on', !!player.eq && player.eq.name !== 'normal');
      tracks.querySelectorAll('.track').forEach(r => r.classList.toggle('on', r.dataset.p === t?.path));
      const key = t ? t.path : '';
      if (key !== lastKey) {
        lastKey = key; art.innerHTML = ic('music', '');
        if (t) { const img = h('img', { src: bzCover(t.path), alt: '', style: { width: '100%', height: '100%', objectFit: 'cover' } }); img.onload = () => { art.innerHTML = ''; art.append(img); art.style.padding = '0'; }; img.onerror = () => { art.style.padding = ''; }; }
        if (window.anim && t) anim.pop(art);
      }
      renderQueue(); onTime();
    };
    player.listeners.add(render);
    const pv = pivot('MUZICĂ', [{ title: 'melodii', el: lib }, { title: 'acum', el: np }, { title: 'coadă', el: queue }]);
    el.append(pv);
    st.goNow = () => el.querySelector('.pv-pages').go(1);
    st.goQ = () => el.querySelector('.pv-pages').go(2);
    const drawList = () => {
      const n = tq.value.trim().toLowerCase();
      tracks.innerHTML = '';
      const items = (st.items || []).filter(t => !n || t.name.toLowerCase().includes(n) || parentOf(t.path).toLowerCase().includes(n));
      if (!st.items?.length) { tracks.append(emptyState({ icon: 'music', title: 'nicio melodie încă', text: 'Încarcă fișiere mp3 din aplicația Fișiere (de exemplu în dosarul Music) și apar aici.', action: { label: 'deschide fișierele', run: () => openApp('fisiere') }, color: '#d24726' })); return; }
      if (!items.length) { tracks.append(h('div', { class: 'empty' }, 'nicio melodie găsită')); return; }
      const byDir = new Map();
      for (const t of items) { const d = parentOf(t.path); (byDir.get(d) || byDir.set(d, []).get(d)).push(t); }
      const dirs = [...byDir.keys()].sort(bzColl.compare);
      for (const d of dirs) {
        if (dirs.length > 1) tracks.append(h('div', { class: 'bz-h4' }, d === '/' ? 'acasă' : d.replace(/^\//, '')));
        for (const t of byDir.get(d).sort((a, b) => bzColl.compare(a.name, b.name))) {
          tracks.append(h('button', { class: 'item track', 'data-p': t.path, onclick: () => { playQueue(items.slice(), items.indexOf(t)); st.goNow(); } },
            h('span', { class: 'sq alt', html: ic('music', '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, noExt(t.name)), h('div', { class: 't2' }, `${size(t.size)} · ${ago(t.mtime)}`))));
          longPress(tracks.lastChild, () => sheet(noExt(t.name), [
            { label: 'redă', run: () => { playQueue(items.slice(), items.indexOf(t)); st.goNow(); } },
            { label: 'adaugă la coadă', run: () => { player.queue.push(t); if (player.i < 0) playAt(player.queue.length - 1); toast('adăugat la coadă'); renderQueue(); } },
            { label: 'urmează', run: () => { player.queue.splice(player.i + 1, 0, t); if (player.i < 0) playAt(0); toast('cântă următoarea'); renderQueue(); } },
            { label: 'descarcă', run: () => { location.href = fileUrl(t.path, true); } },
          ]));
        }
      }
      render();
      if (window.anim && items.length < 80) anim.stagger(tracks);
    };
    tq.addEventListener('input', drawList);
    st.load = async () => {
      try { const r = await api('/find?kind=audio'); st.items = r.items; bzMemo.audioAll = null; } catch (e) { toast(e.message); }
      drawList();
    };
    st.load();
    if (prefs.eq && prefs.eq !== 'normal') { /* egalizorul se pornește la prima atingere (browserul cere gest) */ }
  },
  show(el, st, arg) { if (arg === 'acum') setTimeout(() => st.goNow(), 50); else st.load(); },
  async live(L) {
    L.hasBack = false;
    if (L.size === 's') return;
    const t = player.queue[player.i];
    const g = t ? bzTags(t) : null;
    const paused = audio.paused;
    const sig = L.size + (t ? t.path + (g.title) + paused : 'idle');
    const ctl = h('div', { class: 'btns', style: { alignItems: 'center' } },
      ...(t ? [bzWb('prev', 'anterioara', prevTrack), bzWb(paused ? 'play' : 'pause', paused ? 'redă' : 'pauză', () => audio.paused ? audio.play() : audio.pause(), 'big'), bzWb('next', 'următoarea', () => nextTrack())]
        : [bzWb('shuffle', 'amestecă', bzPlayRandom, 'big')]));
    const built = bzFront(L, sig, () => {
      const w = h('div', { class: 'bz-w bz-mu' + (L.size === 'w' ? ' wide' : '') });
      if (t) {
        const cv = h('div', { class: 'cv', html: ic('music', '') });
        const img = h('img', { src: bzCover(t.path), alt: '' }); img.onload = () => { cv.innerHTML = ''; cv.append(img); };
        w.append(cv, h('div', { class: 'tt' }, h('div', { class: 'hd' }, paused ? 'în pauză' : 'acum cântă'), h('div', { class: 'mid' }, g.title), h('div', { class: 'small' }, g.artist || '')), ctl);
      } else w.append(h('div', { class: 'tt' }, h('div', { class: 'hd' }, 'muzică'), h('div', { class: 'mid' }, 'nimic nu cântă'), h('div', { class: 'small' }, 'apasă ▶ pentru o selecție aleatorie')), ctl);
      return w;
    });
    if (built && t) bzLoadTags(t).then(() => { if (player.queue[player.i] === t) { L._bzsig = null; } });
  },
});
// ---------- Galerie + vizualizator ----------
// citește EXIF de bază dintr-un JPEG (primii 128 KB)
async function bzExif(path) {
  try {
    const r = await fetch(fileUrl(path), { headers: { Range: 'bytes=0-131071' } });
    const b = new DataView(await r.arrayBuffer());
    if (b.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o < b.byteLength - 4) {
      const m = b.getUint16(o), len = b.getUint16(o + 2);
      if (m === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949;
        const u16 = x => b.getUint16(t + x, le), u32 = x => b.getUint32(t + x, le);
        const str = (x, n) => { let s = ''; for (let k = 0; k < n - 1 && t + x + k < b.byteLength; k++) { const c = b.getUint8(t + x + k); if (!c) break; s += String.fromCharCode(c); } return s.trim(); };
        const rat = x => { const d = u32(x + 4); return d ? u32(x) / d : 0; };
        const out = {};
        const ifd = (off, fn) => { const n = u16(off); for (let k = 0; k < n; k++) { const e = off + 2 + k * 12; if (t + e + 12 > b.byteLength) break; fn(u16(e), u16(e + 2), u32(e + 4), e + 8); } };
        let exifP = 0, gpsP = 0;
        ifd(u32(4), (tag, type, cnt, v) => {
          if (tag === 0x010F) out.make = str(cnt > 4 ? u32(v) : v, cnt);
          else if (tag === 0x0110) out.model = str(cnt > 4 ? u32(v) : v, cnt);
          else if (tag === 0x0132) out.date = str(u32(v), cnt);
          else if (tag === 0x8769) exifP = u32(v); else if (tag === 0x8825) gpsP = u32(v);
        });
        if (exifP) ifd(exifP, (tag, type, cnt, v) => {
          if (tag === 0x829A) out.exp = rat(u32(v)); else if (tag === 0x829D) out.f = rat(u32(v));
          else if (tag === 0x8827) out.iso = u16(v); else if (tag === 0x920A) out.focal = rat(u32(v));
          else if (tag === 0x9003) out.date = str(u32(v), cnt);
        });
        if (gpsP) {
          const g = {};
          ifd(gpsP, (tag, type, cnt, v) => {
            if (tag === 1 || tag === 3) g[tag] = String.fromCharCode(b.getUint8(t + v));
            else if (tag === 2 || tag === 4) { const p = u32(v); g[tag] = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600; }
          });
          if (g[2] != null && g[4] != null) out.gps = [(g[1] === 'S' ? -1 : 1) * g[2], (g[3] === 'W' ? -1 : 1) * g[4]];
        }
        return out;
      }
      if (m === 0xFFDA || (m & 0xFF00) !== 0xFF00) break;
      o += 2 + len;
    }
  } catch { /* fără exif */ }
  return null;
}
function openViewer(items, i, opts = {}) {
  layer((el, close) => {
    const stage = h('div', { class: 'stage', style: { touchAction: 'none' } });
    const cap = h('div', { class: 'cap' });
    const infoBox = h('div', { class: 'bz-vinfo' });
    let slide = 0, S = { s: 1, x: 0, y: 0 }, img = null;
    const slideB = { icon: 'bzslide', label: 'prezentare', run: () => toggleSlide() };
    const bar = appbar([
      { icon: 'prev', label: 'înapoi', run: () => go(i - 1) },
      slideB,
      { icon: 'bzinfo', label: 'detalii', run: () => info() },
      { icon: 'bzmore', label: 'mai multe', run: () => more() },
      { icon: 'next', label: 'următoarea', run: () => go(i + 1) },
    ]);
    bar.classList.add('bz-scroll');
    el.append(cap, stage, infoBox, bar);
    const isVid = it => (it.mime || '').startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(it.name);
    const apply = (anim) => { if (!img) return; img.style.transition = anim ? 'transform .25s' : 'none'; img.style.transform = `translate(${S.x}px,${S.y}px) scale(${S.s})`; };
    const clamp = () => {
      if (!img) return;
      const w = img.clientWidth * S.s, hh = img.clientHeight * S.s, mx = Math.max(0, (w - stage.clientWidth) / 2), my = Math.max(0, (hh - stage.clientHeight) / 2);
      S.x = Math.max(-mx, Math.min(mx, S.x)); S.y = Math.max(-my, Math.min(my, S.y));
      if (S.s <= 1.02) { S.s = 1; S.x = 0; S.y = 0; }
    };
    function go(n) {
      if (n < 0 || n >= items.length) { if (slide && items.length > 1) n = 0; else return; }
      i = n; stage.innerHTML = ''; infoBox.classList.remove('on'); S = { s: 1, x: 0, y: 0 }; img = null;
      const it = items[i];
      cap.textContent = `${i + 1} / ${items.length} · ${it.name}`;
      const vid = isVid(it);
      const media = vid ? h('video', { src: fileUrl(it.path), controls: true, autoplay: true, playsinline: true }) : h('img', { src: fileUrl(it.path), alt: it.name, draggable: false });
      if (!vid) img = media;
      stage.append(media);
      if (vid) window.mzSubs?.(media, it, stage);   // viz: subtitrări .srt/.vtt de lângă film (apps/vizualizare.js)
      // preîncarcă vecina
      const nx = items[i + 1]; if (nx && !isVid(nx)) { const p = new Image(); p.src = fileUrl(nx.path); }
      if (slide) { clearTimeout(go.t); go.t = setTimeout(() => { if (el.isConnected && slide) go(i + 1); }, vid ? 15000 : 4200); }
    }
    function toggleSlide() {
      slide = slide ? 0 : 1;
      slideB.el.querySelector('.round').style.background = slide ? 'var(--accent)' : '';
      toast(slide ? 'prezentare pornită' : 'prezentare oprită'); clearTimeout(go.t);
      if (slide) { cap.style.opacity = 0; go.t = setTimeout(() => go(i + 1), 2500); } else cap.style.opacity = '';
    }
    async function info() {
      if (infoBox.classList.toggle('on') === false) return;
      const it = items[i];
      infoBox.innerHTML = '';
      const row = (k, v) => v ? h('div', { class: 'r' }, h('span', {}, k), h('span', {}, v)) : null;
      infoBox.append(...[row('nume', it.name), row('loc', parentOf(it.path)), row('mărime', it.size ? size(it.size) : ''), row('modificat', it.mtime ? new Date(it.mtime).toLocaleString('ro') : ''),
        row('dimensiuni', img && img.naturalWidth ? `${img.naturalWidth} × ${img.naturalHeight}` : '')].filter(Boolean));
      if (!isVid(it) && /\.jpe?g$/i.test(it.name)) {
        const x = await bzExif(it.path);
        if (x && items[i] === it && infoBox.classList.contains('on')) {
          infoBox.append(...[row('aparat', [x.make, x.model].filter(Boolean).join(' ')), row('făcută', (x.date || '').replace(/^(\d+):(\d+):(\d+)/, '$3.$2.$1')),
            row('expunere', x.exp ? (x.exp < 1 ? '1/' + Math.round(1 / x.exp) + ' s' : x.exp + ' s') : ''), row('diafragmă', x.f ? 'f/' + x.f.toFixed(1) : ''), row('ISO', x.iso || ''), row('focală', x.focal ? Math.round(x.focal) + ' mm' : '')].filter(Boolean));
          if (x.gps) infoBox.append(h('div', { class: 'r' }, h('span', {}, 'locație'), h('a', { href: `https://www.openstreetmap.org/?mlat=${x.gps[0]}&mlon=${x.gps[1]}#map=15/${x.gps[0]}/${x.gps[1]}`, target: '_blank', rel: 'noopener', style: { color: 'var(--accent)' } }, `${x.gps[0].toFixed(4)}, ${x.gps[1].toFixed(4)}`)));
        }
      }
    }
    function more() {
      const it = items[i];
      sheet(it.name, [
        ...(navigator.share ? [{ label: 'partajează', run: async () => { try { const b = await (await fetch(fileUrl(it.path))).blob(); await navigator.share({ files: [new File([b], it.name, { type: b.type })] }); } catch { /* anulat */ } } }] : []),
        { label: 'descarcă', run: () => { location.href = fileUrl(it.path, true); } },
        ...(!isVid(it) ? [{ label: 'pune ca fundal', run: () => { prefs.wallpaper = it.path; savePrefs(); toast('fundal schimbat'); } }] : []),
        ...(!isVid(it) && window.mzEditPhoto ? [{ label: 'editează poza', run: () => window.mzEditPhoto(it.path, it) }] : []),
        { label: 'arată în dosar', run: () => { close(); openApp('fisiere', parentOf(it.path)); } },
        { label: 'șterge', danger: true, run: async () => {
          if (!(await confirmBox('ștergi?', `„${it.name}” merge la gunoi.`, 'șterge'))) return;
          try { await api('/delete', { json: { path: it.path } }); items.splice(i, 1); opts.onChange?.(); if (!items.length) return close(); go(Math.min(i, items.length - 1)); } catch (e) { toast(e.message); }
        } },
      ]);
    }
    // gesturi: glisare = următoarea, ciupire = zoom, dublu-tap = zoom, tragere = deplasare
    const ptr = new Map(); let pinch = null, tap = 0, moved = false, x0 = 0;
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('video')) return;
      stage.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; x0 = e.clientX;
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: S.s }; }
    });
    stage.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (Math.abs(e.clientX - x0) > 6) moved = true;
      if (ptr.size === 2 && pinch && img) { const [a, b] = [...ptr.values()]; S.s = Math.max(1, Math.min(6, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)); clamp(); apply(); moved = true; }
      else if (ptr.size === 1 && S.s > 1 && img) { S.x += dx; S.y += dy; clamp(); apply(); }
    });
    const end = e => {
      const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
      if (ptr.size < 2) pinch = null;
      if (ptr.size) return;
      const dx = e.clientX - x0;
      if (S.s <= 1 && Math.abs(dx) > 50 && moved) { if (dx < 0) go(i + 1); else go(i - 1); return; }
      if (!moved && img && e.type === 'pointerup') {
        const now = Date.now();
        if (now - tap < 320) { tap = 0; S.s = S.s > 1 ? 1 : 2.6; if (S.s > 1) { const r = stage.getBoundingClientRect(); S.x = -(e.clientX - r.left - r.width / 2) * (S.s - 1); S.y = -(e.clientY - r.top - r.height / 2) * (S.s - 1); } clamp(); apply(true); }
        else tap = now;
      }
    };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', e => { if (!img) return; e.preventDefault(); S.s = Math.max(1, Math.min(6, S.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); clamp(); apply(true); }, { passive: false });
    addEventListener('keydown', function k(e) {
      if (!el.isConnected) { removeEventListener('keydown', k); clearTimeout(go.t); return; }
      if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); if (e.key === ' ' && !isVid(items[i])) { e.preventDefault(); toggleSlide(); }
    });
    el._onclose = () => { slide = 0; clearTimeout(go.t); };
    go(i);
    if (opts.slide) toggleSlide();
  }, 'viewer');
}
register({
  id: 'galerie', name: 'Galerie', icon: 'image', color: '#00a300',
  build(el, st) {
    st.f = 'toate'; st.items = [];
    const body = h('div');
    const chips = h('div', { class: 'bz-chips' });
    const cam = h('input', { type: 'file', accept: 'image/*,video/*', capture: 'environment', style: { display: 'none' } });
    const pick = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, style: { display: 'none' } });
    cam.onchange = async () => { if (cam.files.length) { await uploadFiles([...cam.files], '/Pictures/Cameră'); cam.value = ''; bzMemo.imgs = null; st.load(); } };
    pick.onchange = async () => { if (pick.files.length) { await uploadFiles([...pick.files], '/Pictures'); pick.value = ''; bzMemo.imgs = null; st.load(); } };
    const bar = appbar([
      { icon: 'camera', label: 'cameră', run: () => cam.click() },
      { icon: 'upload', label: 'încarcă', run: () => pick.click() },
      { icon: 'bzslide', label: 'prezentare', run: () => { const l = shown(); if (l.length) openViewer(l, 0, { slide: true, onChange: () => st.load() }); else toast('nicio poză'); } },
      { icon: 'refresh', label: 'reîncarcă', run: () => st.load() },
    ]);
    el.append(appHead('GALERIE', 'poze').el, h('div', { class: 'app-body' }, chips, body), cam, pick, bar);
    const shown = () => st.items.filter(i => st.f === 'toate' || (st.f === 'poze' ? i.mime === 'image/' : i.mime === 'video/'));
    const render = () => {
      chips.innerHTML = '';
      const nv = st.items.filter(i => i.mime === 'video/').length, ni = st.items.length - nv;
      for (const [k, n] of [['toate', st.items.length], ['poze', ni], ['filme', nv]]) if (k === 'toate' || n) chips.append(h('button', { class: 'bz-chip' + (st.f === k ? ' on' : ''), onclick: () => { st.f = k; render(); } }, `${k} · ${n}`));
      body.innerHTML = '';
      const items = shown();
      if (!st.items.length) { body.append(emptyState({ icon: 'image', title: 'nicio poză încă', text: 'Fă o poză cu camera sau încarcă din telefon, și apar aici.', action: { label: 'încarcă poze', run: () => pick.click() }, color: '#00a300' })); return; }
      const groups = new Map();
      items.forEach(it => { const d = new Date(it.mtime); const k = d.getFullYear() * 100 + d.getMonth(); (groups.get(k) || groups.set(k, { d, l: [] }).get(k)).l.push(it); });
      for (const { d, l } of groups.values()) {
        body.append(h('div', { class: 'bz-h4', style: { marginTop: '16px' } }, d.toLocaleDateString('ro', { month: 'long', year: 'numeric' }) + ' · ' + l.length));
        const g = h('div', { class: 'bz-gg' });
        for (const it of l) {
          const vid = it.mime === 'video/';
          const im = h('img', { src: bzThumb(it.path), loading: 'lazy', alt: '' });
          im.onerror = () => { im.onerror = null; if (!vid) im.src = fileUrl(it.path); else im.remove(); };
          g.append(h('button', { 'aria-label': it.name, onclick: () => openViewer(items, items.indexOf(it), { onChange: () => { bzMemo.imgs = null; st.load(); } }) }, im, vid ? icEl('play2', 'vid') : null));
        }
        body.append(g);
      }
      if (window.anim) anim.stagger(body, '.bz-gg');
    };
    st.load = async () => {
      try {
        const [a, b] = await Promise.all([api('/find?kind=image'), api('/find?kind=video')]);
        st.items = [...a.items.map(i => ({ ...i, mime: 'image/' })), ...b.items.map(i => ({ ...i, mime: 'video/' }))].sort((x, y) => y.mtime - x.mtime);
      } catch (e) { toast(e.message); }
      render();
    };
    st.load();
  },
  show(el, st) { st.load?.(); },
  async live(L) {
    L.hasBack = false;
    const r = await bzCached('imgs', 120000, () => api('/find?kind=image'));
    L.tile.querySelector('.badge').textContent = r.items.length || '';
    if (L.size === 's' || !r.items.length) return;
    L._pool = r.items.slice(0, 60);
    // spatele: câte poze, cea mai nouă
    const nou = r.items.reduce((a, b) => (b.mtime > a.mtime ? b : a), r.items[0]);
    L.back.replaceChildren(h('div', { class: 'small' }, 'fotografii'), h('div', { class: 'big' }, String(r.items.length)), h('div', { class: 'small' }, 'cea mai nouă: ' + new Date(nou.mtime).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })));
    L.hasBack = true;
    if (L._gal) return;
    const A = h('div', { class: 'photo bz-ph' }), B = h('div', { class: 'photo bz-ph' });
    L.front.innerHTML = ''; L.front.classList.add('bz-fr');
    L.front.append(h('div', { class: 'bz-w', style: { padding: 0 } }, A, B, h('div', { class: 'bz-gl' })));
    L._gal = { cur: A, nxt: B, n: 0 };
    const step = () => {
      if (!L.tile.isConnected || document.hidden || current) return;
      const pool = L._pool, it = pool[Math.floor(Math.random() * pool.length)];
      const url = L.size === 'w' && it.size < 3e6 ? fileUrl(it.path) : bzThumb(it.path);
      const im = new Image();
      im.onload = () => { const g = L._gal; g.nxt.style.backgroundImage = `url("${url}")`; g.nxt.classList.add('on'); g.cur.classList.remove('on'); [g.cur, g.nxt] = [g.nxt, g.cur]; };
      im.src = url;
    };
    clearInterval(L.timer); L.timer = setInterval(step, 7000); step();
  },
});
document.head.append(h('style', {}, `
.bz-gg { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 3px; }
.bz-gg button { aspect-ratio: 1; background: var(--panel); overflow: hidden; position: relative; transition: transform .12s, opacity .12s; }
.bz-gg button:active { transform: scale(.94); opacity: .8; }
.bz-gg img { width: 100%; height: 100%; object-fit: cover; display: block; }
.bz-gg .vid { position: absolute; right: 4px; bottom: 4px; width: 22px; height: 22px; color: #fff; filter: drop-shadow(0 0 3px #000); }
.bz-ph { opacity: 0; transition: opacity 1.2s; }
.bz-ph.on { opacity: 1; }
.bz-gl { position: absolute; inset: 0; background: linear-gradient(180deg, transparent 60%, rgba(0,0,0,.45)); }
.bz-vinfo { display: none; position: absolute; left: 0; right: 0; bottom: 70px; max-height: 50%; overflow: auto; background: rgba(0,0,0,.82); padding: 10px 16px; font-size: 14px; z-index: 3; color: #fff; }
.bz-vinfo.on { display: block; animation: fade .15s; }
.bz-vinfo .r { display: flex; justify-content: space-between; gap: 14px; padding: 5px 0; border-bottom: 1px solid rgba(255,255,255,.12); }
.bz-vinfo .r span:first-child { opacity: .6; flex: none; }
.bz-vinfo .r span:last-child, .bz-vinfo .r a { text-align: right; word-break: break-all; }
.viewer .stage img { transform-origin: 50% 50%; user-select: none; -webkit-user-drag: none; }
`));

// ---------- Sistem ----------
function bzSpark(c, hist, max, color) {
  const dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  if (!W || !H) return;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const n = hist.length; if (n < 2) return;
  const N = 60, step = W / (N - 1);
  g.strokeStyle = 'rgba(128,128,128,.25)'; g.lineWidth = 1;
  for (const f of [.25, .5, .75]) { g.beginPath(); g.moveTo(0, H * f); g.lineTo(W, H * f); g.stroke(); }
  g.beginPath();
  hist.forEach((v, k) => { const x = W - (n - 1 - k) * step, y = H - Math.min(1, v / max) * (H - 4) - 2; k ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = color; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  g.lineTo(W, H); g.lineTo(W - (n - 1) * step, H); g.closePath(); g.globalAlpha = .2; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
}
const bzAcc = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2d89ef';
register({
  id: 'sistem', name: 'Sistem', icon: 'gauge', color: '#2d89ef',
  build(el, st) {
    st.hist = { cpu: [], mem: [] };
    const mk = (k) => { const v = h('div', { class: 'v' }), m = h('i'), c = h('canvas', { class: 'spark' }), sub = h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '4px' } });
      return { v, m, c, sub, box: h('div', { class: 'stat' }, h('div', { class: 'k' }, k), v, h('div', { class: 'meter' }, m), c, sub) }; };
    const cpu = mk('procesor'), mem = mk('memorie'), dsk = mk('spațiu pe disc'); dsk.c.remove();
    const up = h('div', { class: 'v', style: { fontSize: '30px' } });
    const procB = h('button', { class: 'btn acc', onclick: () => openApp('procese') }, 'vezi procesele');
    const res = h('div', { class: 'bz-sgrid' }, cpu.box, mem.box, dsk.box, h('div', { class: 'stat' }, h('div', { class: 'k' }, 'pornit de'), up, h('div', { class: 'sub', style: { fontSize: '13px', margin: '6px 0 10px' } }, 'de la ultima repornire a serverului'), APPS.procese ? procB : null));
    // disc: analiză pe dosare
    const dsc = h('div', {});
    const scan = async () => {
      dsc.innerHTML = ''; dsc.append(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      try {
        const r = await api('/ls?path=/&hidden=1');
        const rows = await Promise.all(r.items.map(async it => { if (!it.dir) return { name: it.name, size: it.size, dir: false }; const d = await api('/baza/du?path=' + encodeURIComponent('/' + it.name)).catch(() => ({ size: 0, files: 0 })); return { name: it.name, size: d.size, files: d.files, dir: true }; }));
        rows.sort((a, b) => b.size - a.size);
        const tot = rows.reduce((s, x) => s + x.size, 0) || 1;
        dsc.innerHTML = '';
        dsc.append(h('div', { class: 'stat' }, h('div', { class: 'k' }, 'fișierele tale'), h('div', { class: 'v' }, size(tot))));
        for (const x of rows.slice(0, 40)) dsc.append(h('button', { class: 'bz-dk', onclick: () => x.dir && openApp('fisiere', '/' + x.name) },
          h('div', { class: 'l' }, h('span', {}, x.name), h('span', { class: 'sub' }, size(x.size) + (x.files != null ? ` · ${x.files} fișiere` : ''))), h('div', { class: 'meter' }, h('i', { style: { width: Math.max(1, x.size / rows[0].size * 100) + '%' } }))));
        if (window.anim) anim.stagger(dsc, '.bz-dk');
      } catch (e) { dsc.innerHTML = ''; dsc.append(h('div', { class: 'empty' }, e.message)); }
    };
    const dscWrap = h('div', {}, h('p', { class: 'sub', style: { lineHeight: 1.5, marginBottom: '10px' } }, 'Vezi ce ocupă cel mai mult loc în dosarele tale.'), h('button', { class: 'btn acc', onclick: scan }, 'analizează dosarele'), h('div', { style: { height: '12px' } }), dsc);
    const about = h('div', {},
      h('div', { class: 'stat' }, h('div', { class: 'k' }, 'sistem'), h('div', { class: 'v', style: { fontSize: '30px' } }, 'Mozaic')),
      h('div', { class: 'stat' }, h('div', { class: 'k' }, 'server'), h('div', { class: 'v', style: { fontSize: '26px' } }, location.hostname)),
      h('div', { class: 'stat' }, h('div', { class: 'k' }, 'ecran'), st.scr = h('div', { class: 'v', style: { fontSize: '26px' } })),
      h('p', { class: 'sub', style: { lineHeight: 1.6, fontSize: '16px' } },
        'Totul rulează pe serverul tău. Fișierele de aici sunt aceleași cu cele din desktopul din browser. ',
        'Terminalul rulează într-un container separat, ca să nu poți strica serverul din greșeală.'));
    el.append(pivot('SISTEM', [{ title: 'resurse', el: res }, { title: 'disc', el: dscWrap }, { title: 'despre', el: about }]));
    const draw = () => { const a = bzAcc(); bzSpark(cpu.c, st.hist.cpu, 100, a); bzSpark(mem.c, st.hist.mem, 100, a); };
    new ResizeObserver(draw).observe(res);
    st.poll = async () => {
      let s; try { s = await api('/sys'); } catch { return; }
      const memUsed = s.mem.total - s.mem.avail, memPct = memUsed / s.mem.total * 100;
      cpu.v.innerHTML = `${s.cpu}%<small>${s.cores} nuclee</small>`; cpu.m.style.width = s.cpu + '%';
      cpu.sub.textContent = s.load ? `încărcare medie: ${s.load.map(x => x.toFixed(2)).join(' · ')}` : '';
      mem.v.innerHTML = `${size(memUsed)}<small>din ${size(s.mem.total)}</small>`; mem.m.style.width = memPct + '%';
      mem.sub.textContent = `${Math.round(memPct)}% folosit · ${size(s.mem.avail)} liberi`;
      if (s.disk) { const u = s.disk.total - s.disk.free; dsk.v.innerHTML = `${size(s.disk.free)}<small>liberi din ${size(s.disk.total)}</small>`; dsk.m.style.width = (u / s.disk.total * 100) + '%'; dsk.sub.textContent = `${Math.round(u / s.disk.total * 100)}% ocupat`; }
      up.textContent = uptime(s.uptime);
      st.scr.textContent = `${innerWidth} × ${innerHeight}`;
      for (const [k, v] of [['cpu', s.cpu], ['mem', memPct]]) { st.hist[k].push(v); if (st.hist[k].length > 60) st.hist[k].shift(); }
      draw();
    };
  },
  show(el, st) { st.poll(); clearInterval(st.t); st.t = setInterval(() => { if (!document.hidden) st.poll(); }, 2000); },
  hide(el, st) { clearInterval(st.t); },
  kill(st) { clearInterval(st.t); },
  async live(L) {
    L.hasBack = false;
    if (L.size === 's') return;
    if (!L._sys) {
      const mkr = (k) => { const v = h('span', { class: 'big', style: { fontSize: '30px' } }), bar = h('i'); return { v, bar, el: h('div', {}, h('div', { class: 'small' }, k), v, h('div', { class: 'bar', style: { margin: '2px 0 4px' } }, bar)) }; };
      const c = mkr('procesor'), m = mkr('memorie'); const sp = h('canvas', { style: { width: '100%', height: '46px', display: 'block' } });
      const w = h('div', { class: 'bz-w' + (L.size === 'w' ? ' wide' : '') }, h('div', { class: 'hd' }, 'sistem'), h('div', { class: 'rows', style: { alignContent: 'stretch' } }, c.el, m.el));
      if (L.size === 'w') w.append(h('div', { style: { position: 'absolute', right: '10px', top: '10px', width: '46%' } }, sp));
      L.front.innerHTML = ''; L.front.classList.add('bz-fr'); L.front.append(w);
      L._sys = { c, m, sp, hist: [] };
    }
    const upd = async () => {
      if (!L.tile.isConnected || document.hidden) return;
      const s = await api('/sys').catch(() => null); if (!s) return;
      const S = L._sys, mp = Math.round((1 - s.mem.avail / s.mem.total) * 100);
      S.c.v.textContent = s.cpu + '%'; S.c.bar.style.width = s.cpu + '%'; S.m.v.textContent = mp + '%'; S.m.bar.style.width = mp + '%';
      L.tile.dataset.cpu = s.cpu;   // pentru pulsul plăcii (lib/vii.js)
      // spatele: disc, încărcare, de cât timp merge
      const zile = Math.floor(s.uptime / 86400), ore = Math.floor(s.uptime % 86400 / 3600);
      const dl = s.disk ? Math.round(s.disk.free / 1e9) + ' GB liberi din ' + Math.round(s.disk.total / 1e9) : '';
      L.back.replaceChildren(h('div', { class: 'small' }, 'pornit de ' + (zile ? zile + ' z ' : '') + ore + ' h'), h('div', { class: 'mid' }, dl || ('încărcare ' + s.load[0].toFixed(2))), h('div', { class: 'small' }, s.cores + ' nuclee · încărcare ' + s.load[0].toFixed(2)));
      L.hasBack = true;
      S.hist.push(s.cpu); if (S.hist.length > 60) S.hist.shift();
      if (L.size === 'w') bzSpark(S.sp, S.hist, 100, '#fff');
    };
    if (!L.timer) L.timer = setInterval(upd, 4000);
    upd();
  },
});
document.head.append(h('style', {}, `
.bz-sgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 10px; align-items: start; }
.bz-sgrid .stat { margin: 0; }
.bz-dk { display: block; width: 100%; text-align: left; padding: 8px 0; }
.bz-dk .l { display: flex; justify-content: space-between; gap: 10px; font-size: 17px; }
.bz-dk .l span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bz-dk .l .sub { font-size: 13px; flex: none; }
.bz-dk .meter { height: 6px; background: color-mix(in srgb, var(--fg) 14%, transparent); margin-top: 4px; }
.bz-dk .meter i { display: block; height: 100%; background: var(--accent); }
`));

// ---------- Terminal ----------
// Terminal reutilizabil (xterm + rând de taste) peste un WebSocket cu protocolul: '\x00'+JSON{cols,rows} = redimensionare, restul = intrare.
// wsUrl: șir sau funcție care întoarce adresa. Întoarce {term, fit, resize, connect, dispose, sendRaw, ws()}.
function MZTerm(el, wsUrl, { closedMsg = 'sesiune închisă — apasă o tastă ca să pornești alta' } = {}) {
  const wrap = h('div', { class: 'term-wrap' });
  const keys = h('div', { class: 'keyrow' });
  el.append(wrap, keys);
  const term = new Terminal({ fontSize: prefs.termFont || (innerWidth < 500 ? 12 : 14), fontFamily: 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace',
    theme: { background: '#0c0c0c', cursor: prefs.accent }, cursorBlink: true, scrollback: 5000 });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit); term.open(wrap);
  const T = { term, fit, ws: null };
  let ctrl = false, closedKey = null, dead = false;
  const sendRaw = d => T.ws?.readyState === 1 && T.ws.send(d);
  T.sendRaw = sendRaw;
  const KEYS = [['esc', '\x1b'], ['tab', '\t'], ['ctrl', null], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C'],
                ['|', '|'], ['/', '/'], ['-', '-'], ['~', '~'], ['^C', '\x03'], ['lipește', null], ['A−', null], ['A+', null]];
  for (const [label, seq] of KEYS) {
    const b = h('button', { onclick: () => {
      if (label === 'ctrl') { ctrl = !ctrl; b.classList.toggle('on', ctrl); }
      else if (label === 'lipește') navigator.clipboard?.readText().then(t => t && sendRaw(t)).catch(() => toast('nu pot lipi — folosește lipirea din tastatură'));
      else if (label === 'A−' || label === 'A+') { term.options.fontSize = Math.max(8, Math.min(28, term.options.fontSize + (label === 'A+' ? 1 : -1))); prefs.termFont = term.options.fontSize; savePrefs(); T.resize(); }
      else sendRaw(seq);
      term.focus();
    } }, label);
    keys.append(b);
  }
  term.onData(d => {
    if (ctrl && d.length === 1) { const c = d.toUpperCase().charCodeAt(0); if (c >= 64 && c < 96) d = String.fromCharCode(c - 64); ctrl = false; keys.querySelector('.on')?.classList.remove('on'); }
    sendRaw(d);
  });
  T.resize = () => { try { fit.fit(); sendRaw('\x00' + JSON.stringify({ cols: term.cols, rows: term.rows })); } catch { /* ascuns */ } };
  new ResizeObserver(() => { if (!el.classList.contains('hidden-app')) T.resize(); }).observe(wrap);
  T.connect = () => {
    if (dead) return;
    const ws = new WebSocket(typeof wsUrl === 'function' ? wsUrl() : wsUrl);
    T.ws = ws;
    ws.onopen = () => { T.resize(); term.focus(); };
    ws.onmessage = e => term.write(typeof e.data === 'string' ? e.data : new Uint8Array(e.data));
    ws.onclose = () => { if (dead || T.ws !== ws) return; term.write('\r\n\x1b[90m[' + closedMsg + ']\x1b[0m\r\n'); closedKey?.dispose(); closedKey = term.onData(() => { closedKey.dispose(); closedKey = null; term.reset(); T.connect(); }); };
  };
  T.dispose = () => { dead = true; closedKey?.dispose(); const w = T.ws; T.ws = null; try { w?.close(); } catch { /* */ } term.dispose(); };
  return T;
}
register({
  id: 'terminal', name: 'Terminal', icon: 'term', color: '#1d1d1d',
  build(el, st) {
    el.append(h('div', { class: 'app-head', style: { paddingBottom: '8px' } }, h('div', { class: 'app-name' }, 'TERMINAL')));
    st.T = MZTerm(el, () => `wss://${location.host}/api/term`);
    st.T.connect();
  },
  show(el, st) { setTimeout(() => { st.T.resize(); st.T.term.focus(); }, 380); },
  kill(st) { st.T?.dispose(); },
});

// ---------- Calculator ----------
register({
  id: 'calculator', name: 'Calculator', icon: 'calc', color: '#603cba',
  build(el, st) {
    const expr = h('div', { class: 'expr' }), res = h('div', { class: 'res' }, '0');
    const histBtn = h('button', { class: 'round c-hb', 'aria-label': 'istoric', html: ic('clock', ''), onclick: () => toggleHist() });
    const sciBtn = h('button', { class: 'round c-sb', 'aria-label': 'științific', onclick: () => { calc.classList.toggle('sci'); sciBtn.classList.toggle('on'); } }, 'f(x)');
    const histBox = h('div', { class: 'c-hist' });
    const disp = h('div', { class: 'disp' }, h('div', { class: 'c-tools' }, histBtn, sciBtn), expr, res);
    const keys = h('div', { class: 'keys' });
    const sci = h('div', { class: 'keys sciKeys' });
    const calc = h('div', { class: 'calc' }, disp, sci, keys, histBox);
    let s = '', done = false, hist = [];
    try { hist = JSON.parse(localStorage.getItem('mozaic-calc') || '[]'); } catch { /* gol */ }
    const FN = { sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180),
      ln: Math.log, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, fact: n => { if (n > 170 || n < 0 || n % 1) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; } };
    const fmt = v => { let t = String(+v.toPrecision(12)); if (/e/.test(t)) t = v.toExponential(6).replace(/\.?0+e/, 'e'); return t.replace('.', ','); };
    const evalExpr = src => {
      if (!src) return null;
      let j = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, '(Math.PI)').replace(/\^/g, '**').replace(/√\(/g, 'sqrt(')
        .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)').replace(/(\d+)!/g, 'fact($1)');
      const open = (j.match(/\(/g) || []).length - (j.match(/\)/g) || []).length;
      if (open > 0) j += ')'.repeat(open);
      j = j.replace(/[+\-*/.\s]+(\)*)$/, '$1');
      const ids = j.replace(/Math\.PI/g, '').match(/[a-z]+/gi) || [];
      if (ids.some(i => !FN[i]) || /[^\d.+\-*/()%\sa-zA-Z]/.test(j.replace(/Math\.PI/g, ''))) return null;
      try { const v = Function(...Object.keys(FN), '"use strict";return (' + j + ')')(...Object.values(FN)); return Number.isFinite(v) ? v : null; } catch { return null; }
    };
    const show = () => {
      const v = evalExpr(s);
      expr.textContent = (done ? done + ' =' : s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/\./g, ',')) || ' ';
      const t = done ? s.replace('.', ',') : (v != null && /[+\-*/÷×^%(!]|^\w+\(/.test(s.replace(/^-/, '')) ? fmt(v) : (s ? s.replace('.', ',') : '0'));
      res.textContent = t;
      res.style.fontSize = t.length > 18 ? '30px' : t.length > 13 ? '42px' : t.length > 9 ? '54px' : '';
      res.classList.toggle('live', !done && v != null && /[+\-*/÷×^%(!]/.test(s.replace(/^-/, '')));
    };
    const press = k => {
      if (window.anim && k === '=') anim.pop(res);
      if (k === 'C') { s = ''; done = false; }
      else if (k === '⌫') { if (done) { s = ''; done = false; } else s = s.replace(/(sin\(|cos\(|tan\(|ln\(|log\(|√\(|.)$/, ''); }
      else if (k === '=') {
        const v = evalExpr(s);
        if (v == null) { if (window.anim) anim.shake(res); return; }
        const shown = s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/\./g, ',');
        const r = fmt(v);
        hist.unshift({ e: shown, r }); hist = hist.slice(0, 40);
        try { localStorage.setItem('mozaic-calc', JSON.stringify(hist)); } catch { /* plin */ }
        done = shown; s = r.replace(',', '.');
      } else if (k === '±') { s = s.startsWith('-') ? s.slice(1) : '-' + s; }
      else {
        const m = { '×': '×', '÷': '÷', ',': '.' }[k] || k;
        if (done) { if (!/^[+\-×÷^%!]$/.test(k)) s = ''; done = false; }
        if (/^[+\-×÷^]$/.test(k) && /[+\-×÷^]$/.test(s)) s = s.slice(0, -1);
        s += m;
      }
      show();
    };
    const mk = (k, cls) => h('button', { class: cls, onclick: () => { vibrate(6); press(k); },
      onpointerdown: e => { if (window.anim) anim.ripple(e.currentTarget, e.clientX, e.clientY); } }, k);
    for (const k of ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '±', '0', ',', '=']) {
      keys.append(mk(k, '÷×-+%'.includes(k) ? 'op' : k === '=' ? 'is-eq' : /\d/.test(k) ? 'num' : 'fn'));
    }
    for (const k of ['sin(', 'cos(', 'tan(', 'ln(', 'log(', 'π', '^', '√(', '(', ')', '!', 'abs(']) sci.append(mk(k, 'fn'));
    function toggleHist() {
      const on = !calc.classList.contains('hist');
      calc.classList.toggle('hist', on);
      if (!on) return;
      histBox.innerHTML = '';
      histBox.append(h('div', { class: 'c-hh' }, h('span', {}, 'istoric'), hist.length ? h('button', { onclick: () => { hist = []; localStorage.removeItem('mozaic-calc'); toggleHist(); toggleHist(); } }, 'șterge') : null));
      if (!hist.length) histBox.append(emptyState({ icon: 'clock', title: 'niciun calcul încă', text: 'Calculele tale apar aici. Glisează în jos pe afișaj ca să deschizi istoricul.' }));
      for (const x of hist) histBox.append(h('button', { class: 'c-hi', onclick: () => { s = x.r.replace(',', '.'); done = false; calc.classList.remove('hist'); show(); } },
        h('span', { class: 'e' }, x.e + ' ='), h('span', { class: 'r' }, x.r)));
      if (window.anim) anim.stagger(histBox, '.c-hi');
    }
    // glisare pe afișaj: în jos = istoric, în sus = închide, în lateral = șterge ultimul caracter
    let p0 = null;
    disp.addEventListener('pointerdown', e => { if (!e.target.closest('button')) p0 = { x: e.clientX, y: e.clientY }; });
    disp.addEventListener('pointerup', e => {
      if (!p0) return; const dx = e.clientX - p0.x, dy = e.clientY - p0.y; p0 = null;
      if (dy > 50 && Math.abs(dy) > Math.abs(dx)) { if (!calc.classList.contains('hist')) toggleHist(); }
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) press('⌫');
    });
    histBox.addEventListener('pointerdown', e => { p0 = { x: e.clientX, y: e.clientY, hb: 1 }; });
    histBox.addEventListener('pointerup', e => { if (p0?.hb && p0.y - e.clientY > 60) calc.classList.remove('hist'); p0 = null; });
    res.title = 'atinge ca să copiezi'; res.style.cursor = 'pointer'; res.addEventListener('click', () => { if (res.textContent && res.textContent !== '0') bzCopyText(res.textContent.replace(',', '.')); });
    el.append(appHead('CALCULATOR', 'standard').el, calc);
    el.tabIndex = 0;
    el.addEventListener('keydown', e => {
      const m = { Enter: '=', Backspace: '⌫', Escape: 'C', '*': '×', '/': '÷', '.': ',', '-': '-' };
      const k = m[e.key] || e.key;
      if (/^[\d+\-%^()!]$/.test(k) || ['=', '⌫', 'C', '×', '÷', ','].includes(k)) { e.preventDefault(); press(k); }
    });
    show();
  },
  show(el) { el.focus(); },
});

// ---------- Setări: texturi 3D ----------
function texSettings() {
  const tgl = (key, dflt, label, after) => {
    const on = () => (prefs[key] === undefined ? dflt : prefs[key] !== false);
    const b = h('button', { class: 'toggle' + (on() ? ' on' : ''), 'aria-label': label, onclick: () => { prefs[key] = !on(); savePrefs(); b.classList.toggle('on', on()); after?.(); } }, h('i'));
    return h('div', { class: 'set-row' }, label, b);
  };
  const qBtns = h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '4px 0 12px' } });
  const renderQ = () => {
    qBtns.innerHTML = '';
    for (const [k, n] of [['auto', 'automată'], ['mica', 'mică'], ['mare', 'mare']])
      qBtns.append(h('button', { class: 'btn' + ((prefs.texCal || 'auto') === k ? ' acc' : ''), style: { minWidth: '0', padding: '8px 16px' }, onclick: () => { prefs.texCal = k; savePrefs(); window.MZTex?.setQuality(k); renderQ(); } }, n));
  };
  renderQ();
  const demo = () => {
    const pick = { ceas: 'sticla:clara', vremea: 'zapada:zi', galerie: 'gheata:lac', jocuri: 'bule:clar', notite: 'squishy:roz' };
    const list = tileList(); let n = 0;
    for (const t of list) if (pick[t.id]) { t.tex = pick[t.id]; n++; }
    if (n < 4) for (const t of list) { if (n >= 5) break; if (!t.tex) { t.tex = ['bule:alb', 'zapada:seara', 'squishy:menta', 'sticla:fumurie', 'gheata:chiciura'][n % 5]; n++; } }
    prefs.texturi = true; prefs.tiles = list; savePrefs(); texApply(); buildStart(); toast('texturi puse pe ' + n + ' plăci — ține apăsat pe o placă ca s-o schimbi');
  };
  return h('div', {}, sec0('texturi 3D pe plăci'),
    h('p', { class: 'sub', style: { lineHeight: 1.5, marginBottom: '10px' } }, 'Plăcile pot avea sticlă, bule, gheață, squishy sau zăpadă, care răspund la deget. Ține apăsat pe o placă → butonul rotund „textură”. Atingere scurtă = efect și se deschide aplicația; tragerea pe placă e joacă.'),
    tgl('texturi', false, 'texturi pornite', () => { texApply(); buildStart(); }),
    h('div', { class: 'sub', style: { margin: '10px 0 2px' } }, 'calitate'), qBtns,
    tgl('texSnd', false, 'sunete la atingere', () => window.MZTex?.setSound(prefs.texSnd === true)),
    h('div', { class: 'row', style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '12px' } },
      h('button', { class: 'btn acc', onclick: demo }, 'pune texturi pe câteva plăci')));
}
const sec0 = t => h('h4', {}, t);

// ---------- Setări ----------
register({
  id: 'setari', name: 'Setări', icon: 'gear', color: '#525252',
  build(el, st) {
    const colors = h('div', { class: 'colors' });
    const accName = h('div', { class: 'sub', style: { margin: '10px 0' } });
    const renderColors = () => {
      colors.innerHTML = '';
      for (const [n, c] of ACCENTS) colors.append(h('button', { class: prefs.accent === c ? 'on' : '', style: { background: c }, 'aria-label': n,
        onclick: () => { prefs.accent = c; savePrefs(); renderColors(); } }));
      accName.textContent = 'culoarea aleasă: ' + (ACCENTS.find(a => a[1] === prefs.accent)?.[0] || '');
    };
    renderColors();
    const S = (node, kw) => { node.classList.add('bz-st'); node.dataset.kw = ((node.textContent || '') + ' ' + (kw || '')).toLowerCase(); return node; };
    const tog = h('button', { class: 'toggle' + (prefs.light ? ' on' : ''), 'aria-label': 'fundal deschis', onclick: () => { prefs.light = !prefs.light; savePrefs(); tog.classList.toggle('on', prefs.light); } }, h('i'));
    const sec = t => h('h4', {}, t);
    const look = h('div', {},
      window.MZFluent ? S(MZFluent.card(), 'stil interfață fluent metro windows 11 12 design mica acrilic rotunjit') : null,
      S(h('div', { class: 'set-row' }, 'fundal deschis', tog), 'temă luminoasă întunecat negru alb'),
      S(h('div', {}, sec('culoare de accent'), accName, colors), 'culoare accent temă'),
      window.MZAspect ? S(MZAspect.section(sec), 'scris font litere mărime text titluri așezare text densitate animații mișcare metro centrat editorial') : null,
      S(h('div', {}, sec('imagine pe ecranul de start'), h('div', { class: 'row', style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
        h('button', { class: 'btn acc', onclick: chooseWallpaper }, 'alege'),
        h('button', { class: 'btn', onclick: () => { prefs.wallpaper = null; savePrefs(); toast('fără imagine'); } }, 'fără'))), 'fundal tapet imagine wallpaper'),
      S(h('div', {}, sec('poze pe plăci'),
        h('p', { class: 'sub', style: { lineHeight: 1.5, marginBottom: '10px' } }, 'Fiecare placă poate avea o poză în spate. Ține apăsat pe o placă → butonul cu imaginea, ca s-o schimbi sau să pui una de-a ta.'),
        (() => { const b = h('button', { class: 'toggle' + (photoOn() ? ' on' : ''), 'aria-label': 'poze pe plăci', onclick: () => { prefs.placiFoto = !photoOn(); savePrefs(); b.classList.toggle('on', photoOn()); document.querySelectorAll('#tiles .tile').forEach(photoTile); } }, h('i')); return h('div', { class: 'set-row' }, 'poze pe plăci', b); })(),
        (() => { const on = () => prefs.placiAnim !== false; const b = h('button', { class: 'toggle' + (on() ? ' on' : ''), 'aria-label': 'mișcare lentă', onclick: () => { prefs.placiAnim = !on(); savePrefs(); b.classList.toggle('on', on()); document.querySelectorAll('#tiles .tile').forEach(photoTile); } }, h('i')); return h('div', { class: 'set-row' }, 'mișcare lentă a pozelor', b); })()), 'poze plăci imagine fundal placă'),
      S(texSettings(), 'texturi 3D sticlă bule gheață squishy zăpadă plăci sunete calitate'));
    const gridBtns = h('div', { class: 'row', style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } });
    const gridInfo = h('p', { class: 'sub', style: { lineHeight: 1.5, margin: '8px 0 0' } });
    const renderGrid = () => {
      gridBtns.innerHTML = '';
      const cur = (GRID_DENS.find(g => g[0] === prefs.grila) || GRID_DENS[0])[0];
      for (const [k, n] of GRID_DENS) gridBtns.append(h('button', { class: 'btn' + (k === cur ? ' acc' : ''), style: { minWidth: '0', flex: '1' }, 'aria-pressed': k === cur,
        onclick: () => { prefs.grila = k; savePrefs(); layout(); renderGrid(); } }, n));
      const c = getComputedStyle(document.documentElement).getPropertyValue('--cols').trim() || '4';
      gridInfo.textContent = `${c} coloane — încap de ${({ normal: 1, dens: 2.25, max: 4 })[cur]}× mai multe plăci mici pe ecran. Conținutul plăcilor se micșorează proporțional.`;
    };
    renderGrid();
    const start = h('div', {},
      S(h('div', {}, sec('mărimea grilei'), gridBtns, gridInfo), 'grilă deasă plăci mici multe coloane densitate mărime'),
      S(h('div', {}, sec('ecranul de start'),
        h('p', { class: 'sub', style: { lineHeight: 1.5, marginBottom: '10px' } }, 'Ține apăsat pe o placă ca s-o muți, s-o mărești sau s-o scoți. Ține apăsat pe o aplicație din listă ca s-o fixezi pe start. Plăcile mari arată informații în direct și au butoane.'),
        h('button', { class: 'btn', onclick: async () => { if (await confirmBox('resetezi plăcile?', 'Ecranul de start revine la aranjamentul inițial.', 'da')) { prefs.tiles = null; savePrefs(); buildStart(); toast('gata'); } } }, 'aranjament inițial')), 'plăci start aranjament resetare'));
    const acc = h('div', {},
      S(h('div', { class: 'set-row' }, 'profil', h('span', { class: 'acc' }, (ME?.name || localStorage.getItem('mozaic-user') || '') + (ME?.role === 'prieten' ? ' · prieten' : ''))), 'cont utilizator nume profil'),
      ME?.role === 'admin' ? S(profilesBox(), 'profiluri prieteni utilizatori conturi invită') : S(h('div', { class: 'set-row' }, 'schimbă parola', h('button', { class: 'round', 'aria-label': 'schimbă parola', html: ic('lock', ''), onclick: async () => {
        const old = await passAsk('parola actuală'); if (!old) return;
        const pw = await passAsk('parola nouă (minim 6 caractere)'); if (!pw) return;
        try { await api('/profil/parola', { json: { old, pass: pw } }); toast('parola a fost schimbată'); } catch (e) { toast(e.message); }
      } })), 'parolă schimbare'),
      S(h('div', { class: 'set-row' }, 'blochează ecranul', h('button', { class: 'round', 'aria-label': 'blochează', html: ic('lock', ''), onclick: () => { goHome(); lockScreen(false); } })), 'blocare ecran lock'),
      S(h('div', { class: 'set-row' }, 'deconectare', h('button', { class: 'round', 'aria-label': 'deconectare', html: ic('logout', ''), onclick: async () => {
        if (!(await confirmBox('te deconectezi?', 'Va trebui să introduci din nou parola.', 'da'))) return;
        clearTimeout(prefsT); if (prefsSynced) await pushPrefs();
        await api('/logout', { method: 'POST' }).catch(() => {});
        prefsSynced = false;
        location.reload();
      } })), 'logout ieșire parolă'),
      ME?.role !== 'admin' ? null : S(h('div', { class: 'set-row' }, 'notificare de test', h('button', { class: 'round', 'aria-label': 'trimite', html: ic('bell', ''), onclick: async () => { try { await api('/notify/test', { json: {} }); toast('trimisă'); } catch (e) { toast(e.message); } } })), 'notificări push test'),
      S(h('div', {}, sec('instalează pe telefon'),
        h('p', { class: 'sub', style: { lineHeight: 1.6, marginBottom: '10px' } }, isFullApp() ? 'Mozaic rulează ca aplicație instalată, pe tot ecranul.'
          : isInstalled() ? 'Mozaic e deja instalat, dar ca fereastră (de la o instalare mai veche). Trece singur pe ecran complet la prima atingere. Pentru ecran complet de la pornire: ține apăsat pe iconița Mozaic de pe telefon → Dezinstalează, apoi instalează-l din nou de aici, din browser.'
          : 'Instalat, Mozaic se deschide ca o aplicație, pe tot ecranul, fără bara browserului, și nu mai iese din ecran complet la gestul „înapoi”.'),
        isInstalled() ? h('div', { class: 'set-row' }, 'ecran complet automat', h('button', { class: 'toggle' + (prefs.autoFull === false ? '' : ' on'), 'aria-label': 'ecran complet automat', onclick: e => { prefs.autoFull = prefs.autoFull === false; savePrefs(); e.currentTarget.classList.toggle('on', prefs.autoFull !== false); } }, h('i')))
          : h('button', { class: 'btn acc', style: { minHeight: '48px' }, onclick: () => installApp() }, 'instalează Mozaic')), 'instalare ecran pornire telefon pwa'));
    const adv = h('div', {},
      S(h('div', { class: 'set-row' }, 'reîncarcă aplicația', h('button', { class: 'round', 'aria-label': 'reîncarcă', html: ic('refresh', ''), onclick: () => location.reload() })), 'reload actualizează'),
      S(h('div', { class: 'set-row' }, 'golește memoria locală (cache)', h('button', { class: 'round', 'aria-label': 'golește', html: ic('trash', ''), onclick: async () => {
        if (!(await confirmBox('golești memoria locală?', 'Se șterg doar fișierele păstrate pentru viteză; setările rămân. Pagina se reîncarcă.', 'da'))) return;
        try { for (const k of await caches.keys()) await caches.delete(k); const rs = await navigator.serviceWorker?.getRegistrations?.(); for (const r of rs || []) await r.unregister(); } catch { /* ok */ }
        location.reload();
      } })), 'cache sw memorie ștergere'),
      S(h('div', { class: 'set-row' }, 'copiază setările', h('button', { class: 'round', 'aria-label': 'copiază', html: ic('bzcopy', ''), onclick: () => bzCopyText(JSON.stringify(prefs)) })), 'export backup setări'),
      S(h('div', { class: 'set-row' }, 'importă setări', h('button', { class: 'round', 'aria-label': 'importă', html: ic('bzpaste', ''), onclick: async () => {
        const t = await ask('lipește setările (JSON)', ''); if (!t) return;
        try { const o = JSON.parse(t); if (typeof o !== 'object') throw 0; Object.assign(prefs, o); savePrefs(); toast('importat'); buildStart(); } catch { toast('nu e un JSON valid'); }
      } })), 'import restaurare setări'));
    const pages = [{ title: 'aspect', el: look }, { title: 'start', el: start }, { title: 'cont', el: acc }, { title: 'avansat', el: adv }];
    const q = h('input', { class: 'field', type: 'search', placeholder: 'caută în setări', spellcheck: 'false', style: { margin: '0 0 10px' } });
    const none = h('div', { class: 'empty', style: { display: 'none' } }, 'nicio setare găsită');
    look.prepend(q); look.append(none);
    const pv = pivot('SETĂRI', pages);
    el.append(pv);
    q.addEventListener('input', () => {
      const n = q.value.trim().toLowerCase(); let first = -1, any = false;
      pages.forEach((p, k) => { p.el.querySelectorAll('.bz-st').forEach(x => { const ok = !n || x.dataset.kw.includes(n); x.style.display = ok ? '' : 'none'; if (ok && n) { any = true; if (first < 0) first = k; } }); });
      none.style.display = n && !any ? '' : 'none';
      if (first > 0) el.querySelector('.pv-pages').go(first);
    });
  },
});
// ---------- Imagine de fundal ----------
function applyWallpaper() {
  const st = $('#start');
  if (prefs.wallpaper) {
    st.style.backgroundImage = `linear-gradient(rgba(0,0,0,.25), rgba(0,0,0,.45)), url("${fileUrl(prefs.wallpaper)}")`;
    $('#device').classList.add('wall');
  } else { st.style.backgroundImage = ''; $('#device').classList.remove('wall'); }
}
const _savePrefs = savePrefs;
savePrefs = function () { _savePrefs(); applyWallpaper(); };
applyWallpaper();
async function chooseWallpaper() {
  const r = await api('/find?kind=image').catch(() => ({ items: [] }));
  dialog((box, close) => {
    const grid = h('div', { class: 'grid3', style: { maxHeight: '55vh', overflowY: 'auto' } });
    const up = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    up.onchange = async () => {
      const f = up.files[0]; if (!f) return;
      await uploadFiles([f], '/Pictures/Fundaluri');
      prefs.wallpaper = '/Pictures/Fundaluri/' + f.name; savePrefs(); close();
    };
    for (const it of r.items.slice(0, 60)) grid.append(h('button', { onclick: () => { prefs.wallpaper = it.path; savePrefs(); close(); toast('fundal schimbat'); } },
      h('img', { src: fileUrl(it.path), loading: 'lazy', alt: '' })));
    box.append(h('h3', {}, 'alege o imagine'), r.items.length ? grid : h('p', {}, 'Nu ai poze încă. Încarcă una de pe telefon.'), up,
      h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => up.click() }, 'încarcă'), h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
  });
}

// ---------- Ecran complet ----------
const fsOk = () => document.fullscreenEnabled || document.webkitFullscreenEnabled;
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFull() {
  if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return toast('browserul ăsta nu permite ecran complet. adaugă Mozaic pe ecranul de pornire (vezi setări → cont).');
    Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(() => {
      screen.orientation?.lock?.('portrait').catch(() => {});
      // ecranul complet din browser se pierde la „înapoi”; instalat, Mozaic stă mereu pe tot ecranul
      if (!isInstalled() && !sessionStorage.getItem('mz-inst-hint')) { sessionStorage.setItem('mz-inst-hint', '1');
        const t = toast('', 6000); t.append('pentru ecran complet permanent ', h('button', { class: 'btn', style: { marginLeft: '8px', minHeight: '34px' }, onclick: () => { t.remove(); installApp(); } }, 'instalează')); }
    }).catch(() => toast('nu s-a putut trece pe ecran complet'));
  }
}
const fsBtn = h('button', { id: 'fsbtn', 'aria-label': 'ecran complet', title: 'ecran complet', html: ic('expand', '') + '<span>ecran complet</span>', onclick: e => { e.stopPropagation(); toggleFull(); } });
$('#status').insertBefore(fsBtn, $('#st-time'));
function updFs() {
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  fsBtn.classList.toggle('gone', !!fsOn() || !fsOk() || isFullApp());
}
document.addEventListener('fullscreenchange', updFs);
document.addEventListener('webkitfullscreenchange', updFs);
addEventListener('resize', updFs);
updFs();

// ---------- Notificări + centrul de acțiuni ----------
const notes = JSON.parse(sessionStorage.getItem('mozaic-notes') || '[]');
function saveNotes() { sessionStorage.setItem('mozaic-notes', JSON.stringify(notes.slice(0, 30))); updDot(); }
function updDot() { $('#st-left').textContent = notes.length ? `● ${notes.length}` : ''; }
updDot();
function notify(title, text = '') {
  notes.unshift({ title, text, t: Date.now() }); saveNotes();
  if (prefs.dnd) return;   // „nu deranja”: notificarea rămâne în centru, fără banner și vibrație
  vibrate([30, 40, 30]);
  const b = h('div', { class: 'banner', onclick: () => { b.remove(); openCenter(); } }, h('b', {}, title), text ? h('span', {}, text) : null);
  $('#device').append(b);
  setTimeout(() => b.classList.add('bye'), 4200);
  setTimeout(() => b.remove(), 4600);
}
function openCenter() {
  if (!unlocked || $('#center')) return;
  const quick = [
    { icon: 'expand', label: fsOn() ? 'ieși din ecran complet' : 'ecran complet', run: toggleFull, on: !!fsOn() },
    { icon: 'sun2', label: prefs.light ? 'temă închisă' : 'temă deschisă', run: () => { prefs.light = !prefs.light; savePrefs(); }, on: prefs.light },
    ...(window.birou ? [{ icon: 'monitor', label: prefs.birou ? 'oprește birou' : 'mod birou', run: () => window.birou.set(!prefs.birou), on: !!prefs.birou }] : []),
    ...(isInstalled() ? [] : [{ icon: 'download', label: 'instalează', run: installApp }]),
    { icon: 'bellOff', label: prefs.dnd ? 'nu deranja (pornit)' : 'nu deranja', run: () => { prefs.dnd = !prefs.dnd; savePrefs(); toast(prefs.dnd ? 'nu deranja: fără bannere și sunete (mesajele și notificările se adună aici)' : 'notificările sunt din nou pornite'); }, on: !!prefs.dnd, cls: 'dnd' },
    ...(window.mzChat ? [{ icon: 'chat', label: 'mesaje', run: () => window.mzChat() }] : []),
    { icon: 'lock', label: 'blochează', run: () => { goHome(); lockScreen(false); } },
    { icon: 'search', label: 'caută', run: () => openApp('cautare') },
    { icon: 'gear', label: 'setări', run: () => openApp('setari') },
  ];
  const list = h('div', { class: 'cn-list' });
  const render = () => {
    list.innerHTML = '';
    if (!notes.length) list.append(h('div', { class: 'empty' }, 'nicio notificare'));
    for (const n of notes) {
      const del = () => { el.classList.add('gone'); setTimeout(() => { const i = notes.indexOf(n); if (i >= 0) notes.splice(i, 1); saveNotes(); render(); }, 200); };
      const el = h('div', { class: 'cn-note' }, h('div', { class: 't1' }, n.title), n.text ? h('div', { class: 't2' }, n.text) : null, h('div', { class: 't3' }, ago(n.t)),
        h('button', { class: 'cn-x', 'aria-label': 'șterge notificarea', html: ic('x', ''), onclick: e => { e.stopPropagation(); del(); } }));
      // glisează lateral ca s-o ștergi
      let x0 = null;
      el.addEventListener('pointerdown', e => { x0 = e.clientX; });
      el.addEventListener('pointermove', e => { if (x0 != null && Math.abs(e.clientX - x0) > 8) { el.style.transition = 'none'; el.style.transform = `translateX(${e.clientX - x0}px)`; el.style.opacity = 1 - Math.min(.8, Math.abs(e.clientX - x0) / 300); } });
      const end = e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; el.style.transition = ''; if (Math.abs(dx) > 90) del(); else { el.style.transform = ''; el.style.opacity = ''; } };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      list.append(el);
    }
  };
  render();
  const panel = h('div', { class: 'cn-panel' },
    h('div', { class: 'cn-time' }, hm(new Date()), h('span', {}, `${ZILE[new Date().getDay()]}, ${new Date().getDate()} ${LUNI[new Date().getMonth()]}`)),
    h('div', { class: 'cn-quick' }, quick.map(q => h('button', { class: 'cn-q' + (q.on ? ' on' : '') + (q.cls ? ' ' + q.cls : ''), onclick: () => { close(); q.run(); } },
      h('span', { html: ic(q.icon, '') }), h('small', {}, q.label)))),
    h('div', { class: 'cn-head' }, h('span', {}, 'notificări'), notes.length ? h('button', { onclick: () => { notes.length = 0; saveNotes(); render(); } }, 'șterge tot') : null),
    list,
    h('div', { class: 'cn-grip' }));
  const box = h('div', { id: 'center', onclick: e => { if (e.target === box) close(); } }, panel);
  const close = () => { if (!box.isConnected) return; box.classList.add('bye'); setTimeout(() => box.remove(), 220); popStack(box); };
  pushStack(box, () => { box.classList.add('bye'); setTimeout(() => box.remove(), 220); });
  // glisare în sus pe panou = închidere
  let y0 = null;
  panel.addEventListener('pointerdown', e => { y0 = e.clientY; });
  panel.addEventListener('pointerup', e => { if (y0 != null && e.clientY - y0 < -50) close(); y0 = null; });
  $('#device').append(box);
}
// tragi în jos din bara de sus (sau atingi bara) ca să deschizi centrul
(() => {
  const st = $('#status'); let y0 = null;
  st.addEventListener('pointerdown', e => { if (e.target.closest('#fsbtn')) return; y0 = e.clientY; st.setPointerCapture(e.pointerId); });
  st.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (dy > 30 || Math.abs(dy) < 8) openCenter(); });
})();

// ---------- Căutare ----------
register({
  id: 'cautare', name: 'Căutare', icon: 'search', color: '#008272',
  build(el, st) {
    st.f = 'toate';
    const q = h('input', { class: 'field', type: 'search', placeholder: 'aplicații, fișiere sau web', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search' });
    const filt = h('div', { class: 'bz-chips' });
    const out = h('div', { class: 'srch' });
    el.append(appHead('CĂUTARE', 'caută').el, h('div', { class: 'app-body' }, q, filt, out));
    let t = 0, seq = 0;
    const web = v => openApp('browser', 'https://duckduckgo.com/?q=' + encodeURIComponent(v));
    const appRow = a => h('button', { class: 'item', onclick: () => openApp(a.id) },
      h('span', { class: 'sq', style: a.color ? { background: a.color } : null, html: ic(a.icon, '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, a.name.toLowerCase())));
    const fileRow = (it, sub) => {
      const k = it.dir ? 'dir' : kindOf(it.name, it.mime);
      const sq = h('span', { class: 'sq' + (it.dir ? '' : ' alt'), html: ic(it.dir ? 'folder' : kindIcon(k), '') });
      if (k === 'image' || k === 'video') { const im = h('img', { src: bzThumb(it.path), loading: 'lazy', alt: '' }); im.onload = () => { sq.innerHTML = ''; sq.append(im); }; }
      return h('button', { class: 'item', onclick: () => it.dir ? openApp('fisiere', it.path) : openFile(it.path, it) },
        sq, h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name), h('div', { class: 't2' }, sub ?? (parentOf(it.path) + (it.dir ? '' : ' · ' + size(it.size))))));
    };
    const SITES = [
      ['web', 'globe', '#1ba1e2', v => 'https://duckduckgo.com/?q=' + encodeURIComponent(v)],
      ['wikipedia', 'note', '#6b6b6b', v => 'https://ro.wikipedia.org/w/index.php?search=' + encodeURIComponent(v)],
      ['imagini', 'image', '#00a300', v => 'https://duckduckgo.com/?iax=images&ia=images&q=' + encodeURIComponent(v)],
      ['video', 'video', '#d24726', v => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(v)],
      ['hărți', 'home', '#008272', v => 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(v)],
    ];
    const chips = v => h('div', { class: 'srch-chips' }, SITES.map(([n, i, c, f]) => h('button', { class: 'srch-chip', style: { '--c': c }, onclick: () => openApp('browser', f(v || '')) },
      h('span', { class: 'ci', html: ic(i, '') }), n)));
    const FILTERS = [['toate', 'toate'], ['aplicații', 'aplicații'], ['dosare', 'dosare'], ['imagini', 'imagini'], ['muzică', 'muzică'], ['filme', 'filme'], ['documente', 'documente']];
    const drawFilters = () => { filt.innerHTML = ''; for (const [k, l] of FILTERS) filt.append(h('button', { class: 'bz-chip' + (st.f === k ? ' on' : ''), onclick: () => { st.f = k; drawFilters(); run(); } }, l)); };
    drawFilters();
    const home = async () => {
      const my = seq;
      const recentIds = (() => { try { return JSON.parse(localStorage.getItem('mozaic-recent') || '[]'); } catch { return []; } })().filter(id => APPS[id] && id !== 'cautare');
      out.append(h('div', { class: 'srch-hero' }, h('div', { class: 'es-ic', html: ic('search', '') }),
        h('div', { class: 'es-d' }, 'Scrie ca să cauți în aplicații și în fișierele tale. Apasă Enter ca să cauți pe internet.')));
      out.append(h('h4', {}, 'caută rapid pe web'), chips(''));
      const apps = [...new Set([...recentIds, 'fisiere', 'notite', 'muzica', 'galerie', 'setari', 'calculator'])].map(id => APPS[id]).filter(Boolean).slice(0, 8);
      out.append(h('h4', {}, 'aplicații'));
      const grid = h('div', { class: 'srch-apps' }, apps.map(a => h('button', { onclick: () => openApp(a.id) },
        h('span', { class: 'sq', style: a.color ? { background: a.color } : null, html: ic(a.icon, '') }), h('span', {}, a.name.toLowerCase()))));
      out.append(grid);
      if (window.anim) anim.stagger(grid);
      const r = await bzCached('recent', 60000, () => api('/recent')).catch(() => ({ items: [] }));
      if (my !== seq || !r.items.length) return;
      out.append(h('h4', {}, 'fișiere recente'));
      const box = h('div');
      for (const it of r.items.slice(0, 6)) box.append(fileRow(it, ago(it.mtime) + ' · ' + parentOf(it.path)));
      out.append(box);
      if (window.anim) anim.stagger(box);
    };
    const run = async () => {
      const v = q.value.trim(), my = ++seq;
      out.innerHTML = '';
      if (!v) return home();
      const lo = v.toLowerCase(), F = st.f;
      const showAll = F === 'toate';
      if (showAll) { out.append(h('button', { class: 'item srch-web', onclick: () => web(v) },
        h('span', { class: 'sq', html: ic('globe', '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, `caută „${v}” pe web`), h('div', { class: 't2' }, 'în browser'))));
        out.append(chips(v)); }
      if (showAll || F === 'aplicații') {
        const apps = Object.values(APPS).filter(a => !a.hidden && (a.name.toLowerCase().includes(lo) || a.id.includes(lo)));
        if (apps.length) { out.append(h('h4', {}, `aplicații (${apps.length})`)); for (const a of apps) out.append(appRow(a)); }
        else if (F === 'aplicații') out.append(h('div', { class: 'empty' }, 'nicio aplicație găsită'));
      }
      if (F === 'aplicații' || v.length < 2) return;
      const loading = h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')); out.append(loading);
      const r = await api('/search?q=' + encodeURIComponent(v)).catch(() => ({ items: [] }));
      if (my !== seq) return;
      loading.remove();
      const G = { dosare: [], imagini: [], muzică: [], filme: [], documente: [] };
      for (const it of r.items) { const k = it.dir ? 'dir' : kindOf(it.name, it.mime); (G[k === 'dir' ? 'dosare' : k === 'image' ? 'imagini' : k === 'audio' ? 'muzică' : k === 'video' ? 'filme' : 'documente']).push(it); }
      let any = false;
      for (const [g, list] of Object.entries(G)) {
        if (!list.length || !(showAll || F === g)) continue;
        any = true;
        out.append(h('h4', {}, `${g} (${list.length}${r.items.length >= 100 ? '+' : ''})`));
        if (g === 'imagini') {
          const grid = h('div', { class: 'bz-gg' });
          for (const it of list) { const im = h('img', { src: bzThumb(it.path), loading: 'lazy', alt: '' }); im.onerror = () => { im.onerror = null; im.src = fileUrl(it.path); };
            grid.append(h('button', { 'aria-label': it.name, onclick: () => openViewer(list, list.indexOf(it)) }, im)); }
          out.append(grid);
        } else { const box = h('div'); for (const it of list) box.append(fileRow(it)); out.append(box); if (window.anim && list.length < 40) anim.stagger(box); }
      }
      if (!any) out.append(h('div', { class: 'empty' }, `niciun rezultat pentru „${v}”`));
      // căutare și în interiorul documentelor (modulul „Caută în documente”)
      if ((showAll || F === 'documente') && window.mzFullText && v.length >= 3) {
        const ft = await window.mzFullText(v).catch(() => []);
        if (my !== seq || !ft || !ft.length) return;
        out.append(h('h4', {}, 'în conținutul documentelor'));
        for (const it of ft) {
          const snip = String(it.snippet || it.snip || '').replace(/[\u0001\u0002]/g, '');
          out.append(h('button', { class: 'item', onclick: () => openFile(it.path, { name: it.name || it.path.split('/').pop() }) },
            h('span', { class: 'sq alt', html: ic('note', '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name || it.path.split('/').pop()), h('div', { class: 't2' }, snip.slice(0, 120) || it.path))));
        }
      }
    };
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && q.value.trim()) { q.blur(); web(q.value.trim()); } });
    st.q = q; st.home = () => { if (!q.value.trim()) run(); }; st.set = v => { q.value = v; run(); };
    run();
  },
  show(el, st, arg) { if (typeof arg === 'string' && arg) st.set(arg); else st.home?.(); setTimeout(() => st.q.focus(), 380); },
  live(L) {
    L.hasBack = false;
    if (L.size === 's') return;
    bzFront(L, L.size, () => h('div', { class: 'bz-w' }, h('div', { class: 'hd' }, 'căutare'),
      h('div', { class: 'tr', style: { height: '40px', marginTop: '4px' } }, h('span', { html: ic('search', '') }), h('span', { style: { opacity: .8 } }, 'aplicații, fișiere, web')),
      h('div', { class: 'rows', style: { gridTemplateColumns: '1fr 1fr', marginTop: '4px' } },
        ...[['fisiere', 'fișiere', 'folder'], ['galerie', 'poze', 'image']].filter(([id]) => APPS[id]).map(([id, l, i]) => h('button', { class: 'tr', onclick: e => { e.stopPropagation(); vibrate(); openApp('cautare'); }, onpointerdown: e => e.stopPropagation() }, h('span', { html: ic(i, '') }), h('span', {}, l))))));
  },
});

// ---------- Scurtături ----------
register({ id: 'taram', name: 'Tărâm', icon: 'tree', color: '#3a7d2c', url: () => `http://${location.hostname}/`,
  live(L) { L.back.innerHTML = ''; L.back.append(h('div', { class: 'small' }, 'lumea comună'), h('div', { class: 'mid' }, 'construiește ceva azi')); L.hasBack = true; } });
register({ id: 'desktop', name: 'Desktop', icon: 'monitor', color: '#0f6e8c', url: () => `https://${location.hostname}:3001/` });

// ---------- Pornire ----------

// service worker: instalare ca aplicație, notificări, „Partajare → Mozaic”
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
