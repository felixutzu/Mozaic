'use strict';
(() => {
// Mozaic Clasic — nucleul: ferestre, bare, meniuri, ecranul Azi, meniul Start (6.1 și fagure 6.5), SIP, sunete.
// Aplicațiile se înregistrează cu WM.register(...) — vezi /app/CLASIC.md.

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

// ---------- Iconițe colorate (desen propriu, 32x32, cu degradeuri comune) ----------
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${[['y', '#fff3a8', '#f2c12e', '#b8860b'], ['b', '#bfe0ff', '#3b82e0', '#1d4ea8'], ['g', '#d6f5c0', '#55b13a', '#2e6b21'], ['r', '#ffd0c8', '#e0463a', '#8a1c11'],
   ['k', '#f4f4f4', '#b9bec6', '#6b7480'], ['o', '#ffe0b8', '#f08a24', '#a24c00'], ['p', '#ead9ff', '#9467d6', '#46207c'], ['d', '#6b7480', '#2a2e34', '#0b0c0e'],
   ['w', '#ffffff', '#f2f2f2', '#c9c9c9'], ['s', '#e0f4ff', '#7cc4f4', '#2e86c8'], ['t', '#c8fff4', '#2fb8a0', '#11705f']]
  .map(([n, a, b, c]) => `<linearGradient id="g${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')}
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs></svg>`;
const S = 'stroke="#00000066" stroke-width="1"';
const ICO = {
  logo: `<rect x="3" y="3" width="12" height="14" rx="1.5" fill="url(#gb)" ${S}/><rect x="17" y="3" width="12" height="9" rx="1.5" fill="url(#gg)" ${S}/><rect x="17" y="14" width="12" height="15" rx="1.5" fill="url(#gr)" ${S}/><rect x="3" y="19" width="12" height="10" rx="1.5" fill="url(#gy)" ${S}/>`,
  folder: `<path d="M2 8h10l3 3h15v16H2z" fill="url(#gy)" ${S}/><path d="M2 13h28v14H2z" fill="url(#gy)" ${S}/><path d="M3 14h26v4H3z" fill="url(#gloss)"/>`,
  globe: `<circle cx="16" cy="16" r="13" fill="url(#gs)" ${S}/><path d="M9 9c3 0 4 2 3 4s-4 1-4 4 3 3 3 6M20 5c-1 3 2 3 3 5s-2 4 1 6 4-1 5 1M17 23c2-1 4 0 5 2" fill="none" stroke="#2e7d1f" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="13" cy="9" rx="8" ry="4" fill="url(#gloss)"/>`,
  note: `<path d="M6 3h20v26H6z" fill="url(#gy)" ${S}/><path d="M9 9h14M9 13h14M9 17h14M9 21h9" stroke="#8a6a00" stroke-width="1.3"/><path d="M6 3h20v4H6z" fill="#e0a800"/>`,
  doc: `<path d="M7 2h13l6 6v22H7z" fill="url(#gw)" ${S}/><path d="M20 2v6h6" fill="#ddd" ${S}/><path d="M10 13h12M10 17h12M10 21h12M10 25h8" stroke="#3b82e0" stroke-width="1.4"/>`,
  file: `<path d="M7 2h13l6 6v22H7z" fill="url(#gw)" ${S}/><path d="M20 2v6h6" fill="#ddd" ${S}/>`,
  image: `<rect x="3" y="6" width="26" height="20" fill="url(#gs)" ${S}/><path d="M3 22l8-8 6 6 4-3 8 7v2H3z" fill="#3d8a2a"/><circle cx="22" cy="12" r="3" fill="#ffe14a"/>`,
  video: `<rect x="3" y="6" width="26" height="20" fill="url(#gd)" ${S}/><path d="M13 11l8 5-8 5z" fill="#fff"/><path d="M3 6h26v3H3zM3 23h26v3H3z" fill="#555"/>`,
  audio: `<circle cx="16" cy="16" r="13" fill="url(#go)" ${S}/><path d="M13 9v11.5a3 3 0 1 1-2-2.8V9l9-2v11.5a3 3 0 1 1-2-2.8V9.5z" fill="#fff"/>`,
  media: `<circle cx="16" cy="16" r="13" fill="url(#go)" ${S}/><path d="M13 9l10 7-10 7z" fill="#fff" stroke="#a24c00" stroke-width=".8"/><ellipse cx="14" cy="9" rx="8" ry="4" fill="url(#gloss)"/>`,
  cal: `<rect x="4" y="5" width="24" height="23" fill="url(#gw)" ${S}/><path d="M4 5h24v7H4z" fill="url(#gr)"/><text x="16" y="25" font-size="12" font-weight="bold" text-anchor="middle" font-family="Verdana" fill="#333">31</text>`,
  contacts: `<rect x="5" y="3" width="22" height="26" fill="url(#gb)" ${S}/><circle cx="16" cy="12" r="5" fill="#ffe0bd" ${S}/><path d="M8 26c1-6 15-6 16 0z" fill="#fff"/>`,
  tasks: `<rect x="4" y="4" width="24" height="24" fill="url(#gw)" ${S}/><path d="M8 11l3 3 5-6M8 21l3 3 5-6" fill="none" stroke="#2e9b2e" stroke-width="2.4"/><path d="M19 12h6M19 22h6" stroke="#666" stroke-width="1.5"/>`,
  calc: `<rect x="6" y="2" width="20" height="28" rx="2" fill="url(#gk)" ${S}/><rect x="9" y="5" width="14" height="6" fill="#cfe8b8" ${S}/><g fill="#333">${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${9 + c * 5}" y="${14 + r * 5}" width="4" height="3.5"/>`).join('')).join('')}</g>`,
  clock: `<circle cx="16" cy="16" r="13" fill="url(#gw)" stroke="#555" stroke-width="2"/><path d="M16 8v8l5 3" fill="none" stroke="#c00" stroke-width="2" stroke-linecap="round"/>`,
  games: `<rect x="4" y="6" width="15" height="21" rx="2" fill="url(#gw)" ${S} transform="rotate(-12 11 16)"/><rect x="13" y="5" width="15" height="21" rx="2" fill="url(#gw)" ${S}/><path d="M20.5 10c2 2.5 4 4 0 8.5-4-4.5-2-6 0-8.5z" fill="#d02020"/>`,
  settings: `<circle cx="16" cy="16" r="10" fill="url(#gk)" stroke="#555" stroke-width="5" stroke-dasharray="4 3.85"/><circle cx="16" cy="16" r="5" fill="#fff" ${S}/>`,
  term: `<rect x="2" y="5" width="28" height="22" fill="url(#gd)" ${S}/><path d="M6 11l4 4-4 4M12 20h8" fill="none" stroke="#7fff7f" stroke-width="2"/>`,
  rdp: `<rect x="3" y="4" width="26" height="18" fill="url(#gb)" ${S}/><path d="M5 6h22v14H5z" fill="url(#gs)"/><path d="M12 27h8M16 22v5" stroke="#555" stroke-width="2.5"/><path d="M20 10l4 3-4 3M12 16l-4-3 4-3" fill="none" stroke="#fff" stroke-width="1.8"/>`,
  tree: `<path d="M16 2l8 10h-4l6 9H6l6-9H8z" fill="url(#gg)" ${S}/><rect x="14" y="21" width="4" height="8" fill="#7a4a1e"/>`,
  search: `<circle cx="13" cy="13" r="8" fill="url(#gs)" stroke="#333" stroke-width="2.5"/><path d="M19 19l8 8" stroke="#a46a2a" stroke-width="4.5" stroke-linecap="round"/><ellipse cx="11" cy="10" rx="4" ry="2.5" fill="url(#gloss)"/>`,
  help: `<circle cx="16" cy="16" r="13" fill="url(#gb)" ${S}/><path d="M12 12a4 4 0 1 1 6 3.5c-1.5.8-2 1.5-2 3.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="24" r="2" fill="#fff"/>`,
  programs: `<path d="M2 8h10l3 3h15v16H2z" fill="url(#gy)" ${S}/><rect x="7" y="15" width="7" height="7" fill="url(#gb)"/><rect x="16" y="15" width="7" height="7" fill="url(#gr)"/>`,
  comm: `<rect x="12" y="14" width="8" height="15" fill="url(#gk)" ${S}/><circle cx="16" cy="10" r="3" fill="url(#gg)"/><path d="M9 4a10 10 0 0 0 0 12M23 4a10 10 0 0 1 0 12M5 1a15 15 0 0 0 0 18M27 1a15 15 0 0 1 0 18" fill="none" stroke="#2e86c8" stroke-width="2"/>`,
  task: `<rect x="3" y="5" width="26" height="22" fill="url(#gw)" ${S}/><path d="M3 5h26v5H3z" fill="url(#gb)"/><path d="M7 15h12M7 19h16M7 23h9" stroke="#666" stroke-width="1.6"/>`,
  about: `<circle cx="16" cy="16" r="13" fill="url(#gb)" ${S}/><circle cx="16" cy="9.5" r="2.2" fill="#fff"/><path d="M16 14v10" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`,
  memory: `<rect x="3" y="9" width="26" height="14" fill="url(#gg)" ${S}/>${[0, 1, 2, 3].map(i => `<rect x="${6 + i * 6}" y="12" width="4" height="8" fill="#1a1a1a"/>`).join('')}<path d="M5 23v3M9 23v3M13 23v3M17 23v3M21 23v3M25 23v3" stroke="#c9a400" stroke-width="1.5"/>`,
  screen: `<rect x="8" y="2" width="16" height="28" rx="2" fill="url(#gd)" ${S}/><rect x="10" y="5" width="12" height="19" fill="url(#gs)"/><circle cx="16" cy="27" r="1.4" fill="#aaa"/>`,
  sound: `<path d="M4 12h6l7-6v20l-7-6H4z" fill="url(#gk)" ${S}/><path d="M21 11a7 7 0 0 1 0 10M24 7a12 12 0 0 1 0 18" fill="none" stroke="#2e86c8" stroke-width="2.2" stroke-linecap="round"/>`,
  owner: `<rect x="3" y="6" width="26" height="20" fill="url(#gw)" ${S}/><circle cx="11" cy="14" r="4" fill="#ffe0bd" ${S}/><path d="M5 24c1-5 11-5 12 0z" fill="url(#gb)"/><path d="M19 12h7M19 16h7M19 20h5" stroke="#666" stroke-width="1.5"/>`,
  lock: `<rect x="6" y="14" width="20" height="15" rx="2" fill="url(#gy)" ${S}/><path d="M10 14V10a6 6 0 0 1 12 0v4" fill="none" stroke="#777" stroke-width="3"/><circle cx="16" cy="21" r="2.4" fill="#7a5a00"/>`,
  today: `<path d="M4 15L16 4l12 11v13H4z" fill="url(#gb)" ${S}/><rect x="13" y="19" width="6" height="9" fill="#fff"/><path d="M4 15L16 4l12 11" fill="none" stroke="#8a1c11" stroke-width="3"/>`,
  net: `<circle cx="16" cy="16" r="13" fill="url(#gt)" ${S}/><path d="M7 16h18M16 7v18M10 10l12 12M22 10L10 22" stroke="#fff" stroke-width="1.6" opacity=".8"/>`,
  zip: `<path d="M7 2h13l6 6v22H7z" fill="url(#gy)" ${S}/><path d="M15 3v20" stroke="#555" stroke-width="2" stroke-dasharray="2 2"/>`,
  pdf: `<path d="M7 2h13l6 6v22H7z" fill="url(#gw)" ${S}/><rect x="7" y="15" width="19" height="8" fill="#d02020"/><text x="16.5" y="21.5" font-size="6.5" font-weight="bold" text-anchor="middle" font-family="Verdana" fill="#fff">PDF</text>`,
  warn: `<path d="M16 3l14 25H2z" fill="url(#gy)" ${S}/><path d="M16 11v9" stroke="#000" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="24" r="1.8"/>`,
  info: `<circle cx="16" cy="16" r="13" fill="url(#gb)" ${S}/><circle cx="16" cy="9.5" r="2.2" fill="#fff"/><path d="M16 14v10" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`,
  question: `<circle cx="16" cy="16" r="13" fill="url(#gb)" ${S}/><path d="M12 12a4 4 0 1 1 6 3.5c-1.5.8-2 1.5-2 3.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="24" r="2" fill="#fff"/>`,
  star: `<path d="M16 3l4 9 9.5 1-7 6.5 2 9.5-8.5-5-8.5 5 2-9.5-7-6.5 9.5-1z" fill="url(#gy)" ${S}/>`,
  fullscreen: `<rect x="3" y="5" width="26" height="22" fill="url(#gk)" ${S}/><path d="M7 13V9h4M25 13V9h-4M7 19v4h4M25 19v4h-4" fill="none" stroke="#1d4ea8" stroke-width="2.2"/>`,
  upload: `<path d="M5 22v6h22v-6" fill="none" stroke="#555" stroke-width="2.5"/><path d="M16 4l8 9h-5v9h-6v-9H8z" fill="url(#gg)" ${S}/>`,
  download: `<path d="M5 22v6h22v-6" fill="none" stroke="#555" stroke-width="2.5"/><path d="M16 24l8-9h-5V5h-6v10H8z" fill="url(#gb)" ${S}/>`,
};
const ico = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 32 32">${ICO[name] || ICO.file}</svg>`;
const icoEl = (name, cls) => { const t = document.createElement('template'); t.innerHTML = ico(name, cls); return t.content.firstChild; };
// iconițe mici, monocrome, pentru barele de sus/jos
const GL = {
  signal: '<path d="M2 14h2v-3H2zM6 14h2V9H6zM10 14h2V6h-2zM14 14h2V3h-2z" fill="currentColor"/>',
  battery: '<rect x="1" y="5" width="13" height="7" fill="none" stroke="currentColor"/><rect x="14" y="7" width="2" height="3" fill="currentColor"/><rect x="3" y="7" width="9" height="3" fill="currentColor"/>',
  speaker: '<path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor"/><path d="M11 5c1.5 1.5 1.5 4.5 0 6M13 3c2.5 2.5 2.5 7.5 0 10" fill="none" stroke="currentColor"/>',
  mute: '<path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor"/><path d="M11 5l4 6M15 5l-4 6" stroke="currentColor"/>',
  expand: '<path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  kbd: '<rect x="1" y="3" width="20" height="10" rx="1" fill="none" stroke="currentColor"/><path d="M4 6h1M7 6h1M10 6h1M13 6h1M16 6h1M5 10h11" stroke="currentColor" stroke-width="1.4"/>',
  up: '<path d="M8 3l6 8H2z" fill="currentColor"/>', down: '<path d="M8 13l6-8H2z" fill="currentColor"/>',
  left: '<path d="M3 8l8-6v12z" fill="currentColor"/>', right: '<path d="M13 8L5 2v12z" fill="currentColor"/>',
  call: '<path d="M4 2l3 0 1 4-2 1c1 2.5 2.5 4 5 5l1-2 4 1v3c0 1-1 1-2 1C8 15 1 8 1 3c0-1 1-1 3-1z" fill="currentColor"/>',
  end: '<path d="M1 9c4-4 10-4 14 0l-1 3-3-1v-2c-2-1-4-1-6 0v2l-3 1z" fill="currentColor"/>',
  back: '<path d="M6 3L1 8l5 5M1 8h9a4 4 0 0 1 0 8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
const gl = (n, vb = '0 0 16 16') => `<svg viewBox="${n === 'kbd' ? '0 0 22 16' : vb}">${GL[n]}</svg>`;

// ---------- Utilitare ----------
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const pad = n => String(n).padStart(2, '0');
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
function size(b) { if (b == null) return ''; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(b < 10 ? 1 : 0) : b) + ' ' + u[i]; }
function shortDate(ms) { const d = new Date(ms); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`; }
const fileUrl = (p, dl) => '/api/file?path=' + encodeURIComponent(p) + (dl ? '&dl=1' : '');
const baseName = p => p.split('/').pop();
const parentOf = p => p.replace(/\/[^/]+\/?$/, '') || '/';
const joinPath = (a, b) => (a.endsWith('/') ? a : a + '/') + b;
const MIMEK = n => {
  const e = (n.split('.').pop() || '').toLowerCase();
  if (/^(png|jpe?g|gif|webp|svg|bmp)$/.test(e)) return 'image';
  if (/^(mp3|m4a|ogg|wav|flac|opus|aac)$/.test(e)) return 'audio';
  if (/^(mp4|webm|mkv|mov|avi)$/.test(e)) return 'video';
  if (/^(txt|md|json|js|ts|css|html?|xml|ya?ml|ini|conf|cfg|sh|py|log|csv|env|toml|sql|c|h|cpp|java|go|rs|php|rb)$/.test(e) || !n.includes('.')) return 'text';
  if (e === 'pdf') return 'pdf';
  if (/^(zip|rar|7z|tar|gz|bz2|xz)$/.test(e)) return 'zip';
  return 'other';
};
const kindIco = k => ({ image: 'image', audio: 'audio', video: 'video', text: 'doc', pdf: 'pdf', zip: 'zip' }[k] || 'file');

async function api(path, opts = {}) {
  const init = { method: opts.method || (opts.json ? 'POST' : 'GET'), headers: { 'x-mozaic': '1' } };
  if (opts.json) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
  else if (opts.body != null) init.body = opts.body;
  const r = await fetch('/api' + path, init);
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/login' && path !== '/me') { WM.lock(true); throw new Error('Sesiunea a expirat.'); }
  if (!r.ok) throw new Error(j.error || 'Eroare ' + r.status);
  return j;
}
// Date salvate pe server (sincronizate între dispozitive), în ~/.mozaic/<nume>.json
const store = {
  cache: {},
  async get(name, def) {
    if (name in this.cache) return this.cache[name];
    // memorăm doar răspunsuri sigure (fișier găsit sau inexistent), nu erori de rețea/autentificare
    try {
      const r = await fetch(fileUrl(`/.mozaic/${name}.json`));
      if (r.ok) return (this.cache[name] = await r.json());
      if (r.status === 404) return (this.cache[name] = def);
      return def;
    } catch { return def; }
  },
  async set(name, val) {
    this.cache[name] = val;
    await api('/file?path=' + encodeURIComponent(`/.mozaic/${name}.json`), { method: 'PUT', body: JSON.stringify(val) });
  },
};

// ---------- Preferințe (pe acest dispozitiv) ----------
const prefs = Object.assign({ style: '61', theme: 'blue', sounds: true, vibrate: true, owner: 'Admin', ownerInfo: '', wallpaper: null,
  scale: 'qvga', framed: 'auto', lockMin: 0, todayItems: null, clockInNav: true }, JSON.parse(localStorage.getItem('clasic') || '{}'));
function savePrefs() { localStorage.setItem('clasic', JSON.stringify(prefs)); applyPrefs(); }
function applyPrefs() {
  document.body.classList.toggle('v65', prefs.style === '65');
  document.body.className = document.body.className.replace(/\bt-\w+/g, '').trim() + (prefs.theme !== 'blue' ? ' t-' + prefs.theme : '');
  fit();
  if (WM.ready) { renderToday(); refreshBars(); }
}

// ---------- Sunete (generate, fără fișiere) ----------
let actx = null;
function sound(kind) {
  if (!prefs.sounds) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination);
    const tone = (f, at, dur, vol = .12, type = 'sine') => {
      const o = actx.createOscillator(), gg = actx.createGain();
      o.type = type; o.frequency.value = f; o.connect(gg); gg.connect(g);
      gg.gain.setValueAtTime(0, t + at); gg.gain.linearRampToValueAtTime(vol, t + at + .01); gg.gain.exponentialRampToValueAtTime(.0001, t + at + dur);
      o.start(t + at); o.stop(t + at + dur + .02);
    };
    if (kind === 'tap') tone(2400, 0, .025, .05, 'square');
    else if (kind === 'boot') { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * .12, .7 - i * .05, .09)); tone(262, 0, 1.4, .06, 'triangle'); }
    else if (kind === 'notify') { tone(988, 0, .18, .1); tone(1319, .14, .3, .1); }
    else if (kind === 'error') { tone(300, 0, .2, .12, 'square'); tone(220, .18, .3, .1, 'square'); }
    else if (kind === 'open') tone(1600, 0, .04, .04, 'triangle');
  } catch { /* fără sunet */ }
}
const vibrate = p => { if (prefs.vibrate) try { navigator.vibrate?.(p ?? 10); } catch { /* nu e suportat */ } };

// ---------- Ecran: mărire și ramă ----------
function fit() {
  const vw = innerWidth, vh = innerHeight;
  const framed = prefs.framed === 'on' || (prefs.framed === 'auto' && vw >= 720 && vh >= 640 && matchMedia('(pointer: fine)').matches);
  document.body.classList.toggle('framed', framed);
  let z, sh;
  if (framed) {
    z = Math.max(1, Math.min((vh - 46 - 150 - 30) / 320, (vw - 52 - 40) / 240, 2.4));
    z = Math.floor(z * 4) / 4; sh = 320;
  } else {
    const base = prefs.scale === 'vga' ? 320 : prefs.scale === 'mare' ? 200 : 240;
    z = vw / base; sh = Math.floor(vh / z);
    if (base === 320) { /* mai mult conținut pe ecran: lățime logică 320 */ }
  }
  const scr = $('#screen');
  scr.style.setProperty('--z', z);
  scr.style.width = (framed ? 240 : Math.round(vw / z)) + 'px';
  scr.style.setProperty('--sh', sh + 'px');
  WM.z = z;
}
addEventListener('resize', () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 100); });

// coordonate logice (în interiorul ecranului mărit)
function rel(x, y) { const r = $('#screen').getBoundingClientRect(); return { x: (x - r.left) / WM.z, y: (y - r.top) / WM.z }; }
function relRect(el) { const r = el.getBoundingClientRect(), s = $('#screen').getBoundingClientRect(); return { x: (r.left - s.left) / WM.z, y: (r.top - s.top) / WM.z, w: r.width / WM.z, h: r.height / WM.z }; }
const SW = () => $('#screen').offsetWidth, SH = () => $('#screen').offsetHeight;

// ---------- Stiva „înapoi” (butonul înapoi al telefonului funcționează) ----------
const stack = [];
let ignorePop = 0;
function pushStack(el, close) { stack.push({ el, close }); history.pushState({ c: stack.length }, ''); }
function popStack(el) { const i = stack.findIndex(s => s.el === el); if (i >= 0) { stack.splice(i, 1); ignorePop++; history.back(); } }
addEventListener('popstate', () => { if (ignorePop) { ignorePop--; return; } const top = stack.pop(); if (top) top.close(); });
history.replaceState({ c: 0 }, '');

// ---------- Ferestre ----------
const APPS = {};
const running = new Map();
let current = null;
const recent = JSON.parse(localStorage.getItem('clasic-recent') || '[]');

function register(def) {
  def.group = def.group || 'programe';
  APPS[def.id] = def;
  if (WM.ready) { renderToday(); }
}
function open(id, arg) {
  const def = APPS[id];
  if (!def) return msgbox('Mozaic', 'Aplicația nu este instalată.', ['ok'], 'warn');
  closePopups();
  if (def.url) { window.open(typeof def.url === 'function' ? def.url() : def.url, '_blank', 'noopener'); return; }
  sound('open');
  let r = running.get(id);
  if (!r) {
    const win = h('div', { class: 'win hidden-win', 'data-app': id });
    r = { id, def, win, st: {}, soft: { left: null, right: null }, ok: def.ok === undefined ? 'ok' : def.ok, title: def.title || def.name };
    running.set(id, r);
    $('#desk').append(win);
    try { def.build(win, r.st, r); } catch (e) { console.error(e); win.append(h('div', { class: 'empty' }, 'Eroare: ' + e.message)); }
  }
  if (current && current !== r) { current.win.classList.add('hidden-win'); current.def.hide?.(current.win, current.st); }
  current = r;
  r.win.classList.remove('hidden-win'); r.win.classList.add('in'); setTimeout(() => r.win.classList.remove('in'), 180);
  $('#today').classList.add('hidden');
  if (id !== 'azi') { const i = recent.indexOf(id); if (i >= 0) recent.splice(i, 1); recent.unshift(id); recent.length = Math.min(recent.length, 6); localStorage.setItem('clasic-recent', JSON.stringify(recent)); }
  if (!stack.some(s => s.el === r.win)) pushStack(r.win, () => hideWin(r));
  refreshBars();
  try { def.show?.(r.win, r.st, arg, r); } catch (e) { console.error(e); }
}
function hideWin(r) {
  if (!r) return;
  r.win.classList.add('hidden-win'); r.def.hide?.(r.win, r.st);
  if (current === r) { current = null; home(true); }
}
function close(id) { const r = id ? running.get(id) : current; if (!r) return; popStack(r.win); hideWin(r); }
function kill(id) {
  const r = running.get(id); if (!r) return;
  r.def.kill?.(r.st);
  const i = stack.findIndex(s => s.el === r.win); if (i >= 0) stack.splice(i, 1);
  r.win.remove(); running.delete(id);
  if (current === r) { current = null; home(true); }
}
function home(silent) {
  closePopups();
  if (current) { const r = current; current = null; const i = stack.findIndex(s => s.el === r.win); if (i >= 0) stack.splice(i, 1); r.win.classList.add('hidden-win'); r.def.hide?.(r.win, r.st); }
  $('#today').classList.remove('hidden');
  if (!silent) sound('open');
  renderToday(); refreshBars();
}
function back() { if (stack.length) history.back(); else home(); }
// API pentru aplicații: titlu, taste moi, buton ok/x
function setTitle(r, t) { r.title = t; if (current === r) refreshBars(); }
function soft(r, left, right) { r.soft = { left, right }; if (current === r) refreshBars(); }
function setOk(r, mode) { r.ok = mode; if (current === r) refreshBars(); }

// ---------- Barele ----------
function refreshBars() {
  const r = current;
  const isToday = !r;
  $('#title').textContent = isToday ? (prefs.style === '65' ? '' : 'Start') : r.title;
  const okb = $('#okbtn');
  const mode = isToday ? null : r.ok;
  okb.classList.toggle('hidden', !mode);
  okb.classList.toggle('x', mode === 'x');
  okb.textContent = mode === 'x' ? '×' : 'ok';
  $('#clock').classList.toggle('hidden', !(isToday || prefs.clockInNav || prefs.style === '65'));
  const s = !unlocked ? {} : isToday ? todaySoft() : r.soft;
  const L = s.left, R = s.right;
  $('#softL').textContent = L?.label || ''; $('#softL').disabled = !L;
  $('#softR').textContent = R?.label || ''; $('#softR').disabled = !R;
  $('#fsico').classList.toggle('hidden', !!fsOn() || !fsOk());
}
function todaySoft() {
  return {
    left: APPS.calendar ? { label: 'Calendar', run: () => open('calendar') } : { label: 'Programe', run: () => open('programe') },
    right: APPS.contacte ? { label: 'Contacte', run: () => open('contacte') } : { label: 'Setări', run: () => open('setari') },
  };
}
function softPress(side, btn) {
  const s = current ? current.soft : todaySoft();
  const k = s[side];
  if (!k) return;
  sound('tap'); vibrate(8);
  if (k.menu) {
    const items = typeof k.menu === 'function' ? k.menu() : k.menu;
    btn.classList.add('on');
    menu(items, { anchor: btn, from: side === 'left' ? 'left' : 'right', onclose: () => btn.classList.remove('on') });
  } else k.run?.();
}

// ---------- Meniuri ----------
let popups = [];
function closePopups() { for (const p of popups.splice(0)) p.close(true); $('#startbtn').classList.remove('on'); }
function menu(items, opt = {}) {
  const m = h('div', { class: 'menu' });
  const close = quiet => { if (!m.isConnected) return; m.remove(); mask.remove(); popups = popups.filter(p => p.el !== m); opt.onclose?.(); if (!quiet) popStack(m); else { const i = stack.findIndex(s => s.el === m); if (i >= 0) { stack.splice(i, 1); ignorePop++; history.back(); } } };
  const mask = h('div', { style: { position: 'absolute', inset: '0', zIndex: 59 }, onpointerdown: e => { e.preventDefault(); closePopups(); } });
  for (const it of items) {
    if (!it) continue;
    if (it === '-' || it.sep) { m.append(h('div', { class: 'sep' })); continue; }
    const b = h('button', { class: 'mi' + (it.disabled ? ' dis' : '') },
      opt.icons ? h('span', { html: ico(it.icon || 'file') }) : h('span', { class: 'ck' }, it.checked ? '✓' : ''),
      it.label, it.sub ? h('span', { class: 'sub' }, '▶') : null);
    b.onclick = e => {
      e.stopPropagation(); sound('tap');
      if (it.sub) { const r = relRect(b); menu(typeof it.sub === 'function' ? it.sub() : it.sub, { x: r.x + r.w - 6, y: r.y, from: 'left', sub: true }); return; }
      closePopups(); it.run?.();
    };
    m.append(b);
  }
  const scr = $('#screen');
  scr.append(mask, m);
  // poziționare: deasupra tastei moi (se deschide în sus) sau la coordonate date
  const mw = m.offsetWidth, mh = m.offsetHeight, W = SW(), H = SH();
  let x, y;
  if (opt.anchor) {
    const r = relRect(opt.anchor);
    x = opt.from === 'right' ? Math.max(0, r.x + r.w - mw) : Math.max(0, r.x);
    y = r.y - mh; if (y < 26) y = 26;
  } else { x = opt.x ?? 20; y = opt.y ?? 40; }
  x = Math.min(x, W - mw - 1); if (y + mh > H - 26) y = Math.max(26, H - 26 - mh);
  m.style.left = x + 'px'; m.style.top = y + 'px';
  const p = { el: m, close };
  popups.push(p);
  if (!opt.sub) pushStack(m, () => close(true));
  return p;
}

// ---------- Casete de mesaj și întrebări ----------
function msgbox(title, text, buttons = ['ok'], icon = 'info') {
  return new Promise(resolve => {
    const mb = h('div', { class: 'msgbox' }, h('div', { class: 'mt' }, title),
      h('div', { class: 'mb' }, h('span', { html: ico(icon) }), h('div', {}, text)),
      h('div', { class: 'mf' }, buttons.map((b, i) => h('button', { class: 'btn', onclick: () => done(i) }, b))));
    const md = h('div', { class: 'modal' }, mb);
    const done = i => { md.remove(); popStack(md); resolve(i); };
    pushStack(md, () => { md.remove(); resolve(-1); });
    $('#screen').append(md);
    if (icon === 'warn') sound('error');
  });
}
function ask(title, label, value = '') {
  return new Promise(resolve => {
    const inp = h('input', { class: 'fld', value, spellcheck: 'false', autocapitalize: 'none' });
    const mb = h('div', { class: 'msgbox' }, h('div', { class: 'mt' }, title),
      h('div', { class: 'form' }, h('label', {}, label, inp)),
      h('div', { class: 'mf' }, h('button', { class: 'btn', onclick: () => done(inp.value.trim() || null) }, 'OK'), h('button', { class: 'btn', onclick: () => done(null) }, 'Anulare')));
    const md = h('div', { class: 'modal' }, mb);
    const done = v => { md.remove(); popStack(md); resolve(v); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(inp.value.trim() || null); if (e.key === 'Escape') done(null); });
    pushStack(md, () => { md.remove(); resolve(null); });
    $('#screen').append(md);
    setTimeout(() => { inp.focus(); const dot = value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 ? dot : value.length); }, 50);
  });
}
// Bulă de notificare (sub bara de sus)
const notes = [];
function bubble(title, text, opt = {}) {
  $('.bubble')?.remove();
  const b = h('div', { class: 'bubble' },
    h('div', { class: 'bh' }, h('span', { html: ico(opt.icon || 'info') }), title),
    text ? h('div', { class: 'bb' }, text) : null,
    h('div', { class: 'bf' }, (opt.buttons || ['Închidere']).map((t, i) => h('button', { class: 'btn', onclick: e => { e.stopPropagation(); b.remove(); opt.onbutton?.(i); } }, t))));
  $('#screen').append(b);
  if (opt.timeout !== 0) setTimeout(() => b.remove(), opt.timeout || 6000);
  return b;
}
function notify(title, text, icon = 'info', url) {
  notes.unshift({ title, text, icon, t: Date.now(), url }); notes.length = Math.min(notes.length, 20);
  sound('notify'); vibrate([30, 40, 30]);
  const hash = url && url.includes('#') ? url.split('#')[1] : null;
  bubble(title, text, hash && APPS[hash] ? { icon, buttons: ['Deschide', 'Închidere'], onbutton: i => { if (i === 0) open(hash); } } : { icon });
  if (!current) renderToday();
}

// ---------- Notificări de pe server (descărcări, paznic, securitate…) și push ----------
let noteGen = 0;
async function serverNotes() {
  const my = ++noteGen;
  let since = Date.now();
  while (my === noteGen && unlocked) {
    try {
      const r = await fetch('/api/notes/wait?since=' + since, { cache: 'no-store' });
      if (r.status === 401) { await new Promise(r2 => setTimeout(r2, 5000)); continue; }
      const j = await r.json();
      for (const n of (j.items || []).reverse()) {
        since = Math.max(since, n.t);
        if (n.kind === 'alarm' || n.kind === 'cal') continue; // le arată deja aplicațiile deschise
        const icon = { download: 'download', watch: 'search', security: 'lock', share: 'net', task: 'task', read: 'doc', warn: 'warn' }[n.kind] || 'info';
        notify(n.title, n.body, icon, n.url);
      }
    } catch { await new Promise(r2 => setTimeout(r2, 4000)); }
  }
}
const push = {
  ok: () => 'serviceWorker' in navigator && 'PushManager' in window && isSecureContext,
  async reg() { return navigator.serviceWorker.register('/sw.js', { scope: '/' }); },
  async state() {
    if (!this.ok()) return 'nesuportat';
    try { const r = await navigator.serviceWorker.getRegistration('/'); const s = await r?.pushManager.getSubscription(); return s ? 'pornit' : (Notification.permission === 'denied' ? 'blocat' : 'oprit'); } catch { return 'nesuportat'; }
  },
  async enable() {
    if (!this.ok()) throw new Error('Browserul nu permite notificări pe această adresă. Ele au nevoie de un certificat HTTPS valid (adresa cu sslip.io).');
    const reg = await this.reg();
    await navigator.serviceWorker.ready;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Permisiunea pentru notificări a fost refuzată. O poți schimba din setările browserului pentru acest site.');
    const { key } = await api('/push/key');
    if (!key) throw new Error('Serverul nu are chei pentru notificări.');
    const b64 = key.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
    await api('/push/sub', { json: { sub: sub.toJSON() } });
    return true;
  },
  async disable() {
    const r = await navigator.serviceWorker.getRegistration('/'); const s = await r?.pushManager.getSubscription();
    if (s) { await api('/push/unsub', { json: { endpoint: s.endpoint } }).catch(() => {}); await s.unsubscribe(); }
  },
};
if ('serviceWorker' in navigator && isSecureContext) {
  push.reg().catch(() => { /* certificat neacceptat de browser */ });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.t === 'open') routeHash(new URL(e.data.url, location.href).hash); });
}
function routeHash(hash) {
  const id = decodeURIComponent((hash || location.hash).replace(/^#/, ''));
  if (!id || !unlocked) return;
  if (id === 'azi') return home();
  if (APPS[id]) open(id);
  history.replaceState(history.state, '', location.pathname);
}
addEventListener('hashchange', () => routeHash());

// ---------- Ținut apăsat (cercul de puncte, apoi meniu) ----------
function hold(el, cb) {
  let t = 0, ring = null, x0 = 0, y0 = 0;
  const cancel = () => { clearTimeout(t); t = 0; ring?.remove(); ring = null; };
  el.addEventListener('pointerdown', e => {
    if (e.button === 2) return;
    x0 = e.clientX; y0 = e.clientY;
    const p = rel(e.clientX, e.clientY);
    ring = h('div', { class: 'hold', style: { left: p.x + 'px', top: p.y + 'px' } });
    for (let i = 0; i < 10; i++) ring.append(h('i', { style: { transform: `rotate(${i * 36}deg)` } }));
    $('#screen').append(ring);
    const dots = [...ring.children]; let k = 0;
    const step = () => { if (!ring) return; if (k < dots.length) { dots[k++].style.opacity = 1; t = setTimeout(step, 45); } else { cancel(); el.dataset.held = '1'; vibrate(20); cb(e, rel(x0, y0)); } };
    t = setTimeout(step, 180);
  });
  el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) cancel(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, cancel);
  el.addEventListener('click', e => { if (el.dataset.held) { e.stopImmediatePropagation(); e.preventDefault(); delete el.dataset.held; } }, true);
  el.addEventListener('contextmenu', e => { e.preventDefault(); cancel(); cb(e, rel(e.clientX, e.clientY)); });
}
// meniu contextual la coordonate
const ctxMenu = (items, p) => menu(items, { x: p.x, y: p.y });

// ---------- Componente ----------
// listă: items = [{ icon, t1, t2, r, onclick, hold: () => [meniu] }] sau { group: 'titlu' }
function list(items, opt = {}) {
  const ul = h('div', { class: 'lv' });
  for (const it of items) {
    if (it.group) { ul.append(h('div', { class: 'group' }, it.group)); continue; }
    const row = h('button', { class: 'row' + (opt.big ? ' big' : ''), style: { width: '100%', textAlign: 'left' } },
      it.icon ? h('span', { html: typeof it.icon === 'string' && it.icon.startsWith('<') ? it.icon : ico(it.icon) }) : null,
      h('span', { class: 'tx' }, h('div', { class: 't1' }, it.t1), it.t2 ? h('div', { class: 't2' }, it.t2) : null),
      it.r != null ? h('span', { class: 'r' }, it.r) : null);
    row.onclick = () => { sound('tap'); ul.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); row.classList.add('sel'); it.onclick?.(); };
    if (it.hold) hold(row, (e, p) => { ul.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); row.classList.add('sel'); ctxMenu(it.hold(), p); });
    row._item = it;
    ul.append(row);
  }
  if (!items.length && opt.empty) ul.append(h('div', { class: 'empty' }, opt.empty));
  return ul;
}
// grilă de iconițe mari
function grid(items) {
  return h('div', { class: 'grid' }, items.map(it => {
    const b = h('button', { class: 'gi', onclick: () => { sound('tap'); it.onclick(); } }, h('span', { html: ico(it.icon) }), it.label);
    if (it.hold) hold(b, (e, p) => ctxMenu(it.hold(), p));
    return b;
  }));
}
// file jos: pages = [{ title, el, onShow }]
function tabs(pages) {
  const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } });
  const body = h('div', { class: 'body' });
  const bar = h('div', { class: 'tabs' });
  const show = i => {
    body.innerHTML = ''; body.append(pages[i].el); body.scrollTop = 0;
    [...bar.children].forEach((b, k) => b.classList.toggle('on', k === i));
    pages[i].onShow?.();
  };
  pages.forEach((p, i) => bar.append(h('button', { onclick: () => { sound('tap'); show(i); } }, p.title)));
  wrap.append(body, bar); show(0);
  wrap.show = show;
  return wrap;
}
const hdr = (t, small) => h('div', { class: 'hdr' }, h('span', {}, t), small ? h('small', {}, small) : null);

// ---------- Încărcare fișiere ----------
async function uploadFiles(files, dir) {
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const b = bubble('Se încarcă', `${f.name} (${i + 1}/${files.length})`, { icon: 'upload', timeout: 0, buttons: [] });
    const bar = h('div', { class: 'bar', style: { margin: '0 7px 7px' } }, h('i', { style: { width: '0' } }));
    b.append(bar);
    await new Promise(resolve => {
      const x = new XMLHttpRequest();
      x.open('PUT', '/api/file?path=' + encodeURIComponent(joinPath(dir, f.name)));
      x.setRequestHeader('x-mozaic', '1');
      x.upload.onprogress = e => { if (e.lengthComputable) bar.firstChild.style.width = (e.loaded / e.total * 100) + '%'; };
      x.onload = () => { b.remove(); if (x.status >= 300) msgbox('Eroare', 'Nu s-a putut încărca ' + f.name, ['ok'], 'warn'); resolve(); };
      x.onerror = () => { b.remove(); msgbox('Eroare', 'Nu s-a putut încărca ' + f.name, ['ok'], 'warn'); resolve(); };
      x.send(f);
    });
  }
  notify('Încărcare terminată', files.length === 1 ? files[0].name : `${files.length} fișiere`, 'upload');
}
function pickFiles(opt = {}) {
  return new Promise(resolve => {
    const i = h('input', { type: 'file', multiple: opt.multiple !== false, accept: opt.accept || '', ...(opt.capture ? { capture: 'environment' } : {}), style: { display: 'none' } });
    i.onchange = () => { resolve([...i.files]); i.remove(); };
    document.body.append(i); i.click();
  });
}
// deschide un fișier cu aplicația potrivită
function openFile(path) {
  const k = MIMEK(baseName(path));
  if ((k === 'image' || k === 'video') && APPS.imagini) return open('imagini', { path });
  if (k === 'audio' && APPS.media) return open('media', { path });
  if (k === 'text') return open('editor', { path });
  if (k === 'pdf') return window.open(fileUrl(path), '_blank');
  location.href = fileUrl(path, true);
}

// ---------- Ecran complet ----------
const fsOk = () => document.fullscreenEnabled || document.webkitFullscreenEnabled;
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFull() {
  if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else {
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return msgbox('Ecran complet', 'Browserul acesta nu permite ecran complet. Adaugă pagina pe ecranul de pornire al telefonului.');
    Promise.resolve(req.call(el, { navigationUI: 'hide' })).catch(() => {});
  }
}
document.addEventListener('fullscreenchange', () => { refreshBars(); fit(); });
document.addEventListener('webkitfullscreenchange', () => { refreshBars(); fit(); });

// ---------- Ecranul Azi ----------
let selToday = -1;
async function todayData() {
  const out = [];
  for (const def of Object.values(APPS)) {
    if (!def.today) continue;
    if (prefs.todayItems && !prefs.todayItems.includes(def.id)) continue;
    try { const it = await def.today(); if (it) out.push({ ...it, id: def.id, order: def.todayOrder ?? 50, def }); } catch { /* elementul lipsește */ }
  }
  return out.sort((a, b) => a.order - b.order);
}
let todaySeq = 0;
async function renderToday() {
  const el = $('#today');
  if (!el || current) return;
  const my = ++todaySeq;
  const d = new Date();
  const items = await todayData();
  if (my !== todaySeq) return;
  el.innerHTML = '';
  el.classList.toggle('img', !!prefs.wallpaper);
  el.style.backgroundImage = prefs.wallpaper ? `linear-gradient(rgba(0,0,0,.15), rgba(0,0,0,.35)), url("${fileUrl(prefs.wallpaper)}")` : '';
  const dateTxt = `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]} ${d.getFullYear()}`;
  if (prefs.style === '65') {
    // panouri: primul e „acasă” cu ceasul mare
    const panels = [{ id: 'acasa', icon: 'today', t1: 'Acasă', body: [h('div', { class: 'big' }, hm(d)), h('div', {}, dateTxt), notes[0] ? h('div', { style: { marginTop: '6px' } }, `🔔 ${notes[0].title}`) : null], open: null }];
    for (const it of items) panels.push({ id: it.id, icon: it.icon, t1: it.t1, body: [it.t2 ? h('div', {}, it.t2) : null, it.more ? h('div', {}, it.more) : null, h('div', { style: { marginTop: '4px', opacity: .7 } }, 'atinge din nou ca să deschizi')], open: it.open || (() => open(it.id)) });
    const sel = el.dataset.sel || 'acasa';
    for (const p of panels) {
      const sec = h('div', { class: 'ti' + (p.id === sel ? ' on' : '') },
        h('button', { class: 'ti-h', onclick: () => { sound('tap'); if (sec.classList.contains('on')) { p.open?.(); return; } el.dataset.sel = p.id; el.querySelectorAll('.ti').forEach(x => x.classList.remove('on')); sec.classList.add('on'); } },
          h('span', { html: ico(p.icon) }), p.t1),
        h('div', { class: 'ti-b' }, p.body));
      el.append(sec);
    }
    return;
  }
  el.append(h('div', { class: 'td-date' }, dateTxt));
  el.append(h('button', { class: 'td-row', onclick: () => open('set-proprietar') },
    h('span', { html: ico('owner') }), h('span', { class: 'tx' }, h('div', {}, prefs.owner || 'Proprietar'), prefs.ownerInfo ? h('div', { class: 't2' }, prefs.ownerInfo) : null)));
  el.append(h('div', { class: 'td-sep' }));
  if (notes.length) el.append(h('button', { class: 'td-row', onclick: showNotes }, h('span', { html: ico('info') }),
    h('span', { class: 'tx' }, h('div', {}, notes.length === 1 ? '1 notificare' : `${notes.length} notificări`), h('div', { class: 't2' }, notes[0].title))));
  for (const it of items) {
    el.append(h('button', { class: 'td-row', onclick: () => { sound('tap'); (it.open || (() => open(it.id)))(); } },
      h('span', { html: ico(it.icon) }), h('span', { class: 'tx' }, h('div', {}, it.t1), it.t2 ? h('div', { class: 't2' }, it.t2) : null)));
  }
}
function showNotes() {
  menu([...notes.slice(0, 8).map(n => ({ label: `${hm(new Date(n.t))} ${n.title}`, icon: n.icon, run: () => bubble(n.title, n.text, { icon: n.icon }) })), '-',
    { label: 'Șterge notificările', icon: 'info', run: () => { notes.length = 0; renderToday(); } }], { x: 10, y: 60, icons: true });
}
setInterval(() => { if (!current && !$('#today').classList.contains('hidden')) renderToday(); }, 60000);

// ---------- Meniul Start ----------
function toggleStart() {
  if ($('#startmenu') || $('#honey')) { closePopups(); return; }
  closePopups(); sound('tap'); vibrate(8);
  if (prefs.style === '65') return honeycomb();
  const order = ['azi', 'browser', 'calendar', 'contacte', 'mesaje', 'notite', 'explorator', 'media', 'imagini', 'sarcini'];
  const m = h('div', { class: 'menu', id: 'startmenu' });
  const main = h('div', { class: 'main' });
  m.append(h('div', { class: 'side' }), main);
  const rec = recent.filter(id => APPS[id] && !APPS[id].url).slice(0, 6);
  if (rec.length) main.append(h('div', { class: 'recent' }, rec.map(id => h('button', { title: APPS[id].name, html: ico(APPS[id].icon), onclick: () => { closePopups(); open(id); } }))));
  const item = (id, label, icon, run) => main.append(h('button', { class: 'mi', onclick: () => { closePopups(); sound('tap'); run ? run() : open(id); } }, h('span', { html: ico(icon) }), label));
  item('azi', 'Azi', 'today', () => home());
  for (const id of order.slice(1)) if (APPS[id]) item(id, APPS[id].name, APPS[id].icon);
  main.append(h('div', { class: 'sep' }));
  item('programe', 'Programe', 'programs');
  item('setari', 'Setări', 'settings');
  item('ajutor', 'Ajutor', 'help');
  const mask = h('div', { style: { position: 'absolute', inset: '0', zIndex: 59 }, onpointerdown: e => { e.preventDefault(); closePopups(); } });
  $('#screen').append(mask, m);
  $('#startbtn').classList.add('on');
  const close = quiet => { if (!m.isConnected) return; m.remove(); mask.remove(); $('#startbtn').classList.remove('on'); popups = popups.filter(p => p.el !== m); if (quiet) { const i = stack.findIndex(s => s.el === m); if (i >= 0) { stack.splice(i, 1); ignorePop++; history.back(); } } };
  popups.push({ el: m, close });
  pushStack(m, () => close(false));
}
function honeycomb() {
  const wrap = h('div', { class: 'hx-wrap' });
  const ids = Object.values(APPS).filter(a => a.group !== 'setari' && a.id !== 'programe' && !a.hidden).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  const tiles = [{ id: 'azi', name: 'Azi', icon: 'today' }, ...ids, { id: 'setari', name: 'Setări', icon: 'settings' }];
  for (const a of tiles) wrap.append(h('button', { class: 'hx', onclick: () => { closePopups(); sound('tap'); a.id === 'azi' ? home() : open(a.id); } }, h('span', { html: ico(a.icon) }), h('span', {}, a.name)));
  const hc = h('div', { id: 'honey' }, wrap);
  $('#screen').append(hc);
  const close = quiet => { if (!hc.isConnected) return; hc.remove(); popups = popups.filter(p => p.el !== hc); if (quiet) { const i = stack.findIndex(s => s.el === hc); if (i >= 0) { stack.splice(i, 1); ignorePop++; history.back(); } } };
  popups.push({ el: hc, close });
  pushStack(hc, () => close(false));
}

// ---------- SIP (tastatura de pe ecran) ----------
const SIPROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '⌫'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'ă', 'î'],
  ['⇧', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ș', 'ț'],
  ['â', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '␣', '↵'],
];
let sipShift = false, sipTarget = null;
document.addEventListener('focusin', e => { if (e.target.matches?.('input, textarea')) sipTarget = e.target; });
function buildSip() {
  const sip = $('#sip'); sip.innerHTML = '';
  for (const row of SIPROWS) sip.append(h('div', { class: 'kr' }, row.map(k => h('button', {
    class: 'k' + (k === '␣' ? ' w2' : '') + (k === '⇧' && sipShift ? ' on' : ''),
    onpointerdown: e => { e.preventDefault(); sipKey(k); },
  }, k === '␣' ? 'spațiu' : sipShift && k.length === 1 ? k.toUpperCase() : k))));
}
function sipKey(k) {
  sound('tap');
  if (k === '⇧') { sipShift = !sipShift; buildSip(); return; }
  const t = sipTarget && document.contains(sipTarget) ? sipTarget : null;
  if (!t) {
    // dacă browserul are focus, trimitem acolo
    const rb = current?.st?.rb;
    if (rb) { if (k === '⌫') rb.key('Backspace'); else if (k === '↵') rb.key('Enter'); else rb.text(k === '␣' ? ' ' : sipShift ? k.toUpperCase() : k); }
    return;
  }
  t.focus({ preventScroll: true });
  const s = t.selectionStart ?? t.value.length, e2 = t.selectionEnd ?? s;
  if (k === '⌫') { if (s === e2 && s > 0) t.setRangeText('', s - 1, s, 'end'); else t.setRangeText('', s, e2, 'end'); }
  else if (k === '↵') { if (t.tagName === 'TEXTAREA') t.setRangeText('\n', s, e2, 'end'); else t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
  else t.setRangeText(k === '␣' ? ' ' : sipShift ? k.toUpperCase() : k, s, e2, 'end');
  t.dispatchEvent(new Event('input', { bubbles: true }));
  if (sipShift) { sipShift = false; buildSip(); }
}
function toggleSip() { document.body.classList.toggle('sip'); sound('tap'); if (document.body.classList.contains('sip')) buildSip(); }

// ---------- Blocare / conectare ----------
let unlocked = false, lastActivity = Date.now();
async function lockScreen(needLogin) {
  unlocked = false;
  closePopups();
  let lk = $('#lock');
  if (!lk) { lk = h('div', { id: 'lock' }); $('#screen').append(lk); }
  lk.innerHTML = '';
  const d = new Date();
  lk.append(h('div', { class: 'lk-time' }, hm(d)), h('div', { class: 'lk-date' }, `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]}`));
  if (needLogin === undefined) needLogin = !(await api('/me').then(() => true).catch(() => false));
  if (needLogin) {
    const user = h('input', { class: 'fld', value: localStorage.getItem('clasic-user') || 'admin', autocapitalize: 'none', autocomplete: 'username' });
    const pass = h('input', { class: 'fld', type: 'password', autocomplete: 'current-password' });
    const err = h('div', { class: 'lk-err' });
    const go = async () => {
      err.textContent = '';
      try {
        await api('/login', { json: { user: user.value.trim(), pass: pass.value } });
        localStorage.setItem('clasic-user', user.value.trim());
        unlock();
      } catch (e) { err.textContent = e.message; sound('error'); }
    };
    pass.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const pairBtn = h('button', { class: 'btn', onclick: () => pairLogin(lk) }, 'Cu telefonul…');
    lk.append(h('div', { class: 'lk-box' }, h('b', {}, 'Dispozitiv blocat'), h('div', {}, 'Introduceți parola pentru a debloca:'),
      h('label', {}, 'Utilizator', user), h('label', {}, 'Parolă', pass), err,
      h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '4px' } }, pairBtn, h('button', { class: 'btn', onclick: go }, 'Deblocare'))));
    setTimeout(() => pass.focus(), 100);
  } else {
    // glisor de deblocare
    const knob = h('div', { class: 'knob' }, '»»');
    const sl = h('div', { class: 'slider' }, h('span', {}, 'glisați pentru deblocare'), knob);
    lk.append(h('div', { style: { marginTop: 'auto' } }), sl);
    let x0 = null;
    knob.addEventListener('pointerdown', e => { x0 = e.clientX; knob.setPointerCapture(e.pointerId); });
    knob.addEventListener('pointermove', e => { if (x0 == null) return; const dx = Math.max(0, (e.clientX - x0) / WM.z); knob.style.left = Math.min(dx + 2, sl.offsetWidth - 52) + 'px'; });
    knob.addEventListener('pointerup', e => { if (x0 == null) return; const dx = (e.clientX - x0) / WM.z; x0 = null; if (dx > sl.offsetWidth - 70) unlock(); else knob.style.left = '2px'; });
    lk.addEventListener('keydown', e => { if (e.key === 'Enter') unlock(); });
  }
  $('#softL').textContent = ''; $('#softR').textContent = '';
}
// Conectare fără parolă: calculatorul arată un cod, telefonul conectat îl aprobă (Securitate → Conectare PC)
let pairGen = 0;
async function pairLogin(lk) {
  const my = ++pairGen;
  let r;
  try { r = await api('/pair/start', { method: 'POST' }); } catch (e) { return msgbox('Conectare', e.message, ['ok'], 'warn'); }
  const box = h('div', { class: 'lk-box' }, h('b', {}, 'Conectare cu telefonul'),
    h('div', {}, 'Pe telefonul deja conectat deschideți Securitate → Conectare PC și introduceți codul:'),
    h('div', { style: { font: 'bold 26px Verdana, sans-serif', letterSpacing: '4px', textAlign: 'center', margin: '8px 0', color: '#0b2f7a' } }, r.code.slice(0, 3) + ' ' + r.code.slice(3)),
    h('div', { class: 'lk-err', style: { color: '#555' } }, 'Se așteaptă aprobarea… (3 minute)'),
    h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => { pairGen++; lockScreen(true); } }, 'Anulare')));
  lk.querySelector('.lk-box')?.replaceWith(box);
  const t0 = Date.now();
  while (my === pairGen && Date.now() - t0 < 180e3) {
    await new Promise(res => setTimeout(res, 2000));
    if (my !== pairGen) return;
    const p = await fetch('/api/pair/poll?secret=' + r.secret, { cache: 'no-store' }).then(x => x.json().then(j => ({ s: x.status, j }))).catch(() => null);
    if (!p) continue;
    if (p.j.ok) { unlock(); return; }
    if (p.s !== 200) { box.querySelector('.lk-err').textContent = p.j.error || 'Codul a expirat.'; box.querySelector('.lk-err').style.color = ''; return; }
  }
  if (my === pairGen) box.querySelector('.lk-err').textContent = 'Codul a expirat. Încercați din nou.';
}
function unlock() {
  unlocked = true; lastActivity = Date.now();
  $('#lock')?.remove();
  sound('open');
  home(true);
  serverNotes();
  if (location.hash) setTimeout(() => routeHash(), 300);
}
addEventListener('pointerdown', () => { lastActivity = Date.now(); }, true);
setInterval(() => { if (unlocked && prefs.lockMin > 0 && Date.now() - lastActivity > prefs.lockMin * 60000) lockScreen(false); }, 15000);

// ---------- Ceas în bara de sus ----------
function tickClock() {
  const d = new Date();
  $('#clock').textContent = hm(d);
  const lt = $('#lock .lk-time'); if (lt) lt.textContent = hm(d);
}
setInterval(tickClock, 5000);

// ---------- Construirea interfeței ----------
const WM = {
  ready: false, z: 1,
  h, $, ico, icoEl, ICO, gl, api, store, prefs, savePrefs, sound, vibrate, fileUrl, size, shortDate, hm, pad, ZILE, LUNI, baseName, parentOf, joinPath, MIMEK, kindIco,
  register, open, close, kill, home, back, setTitle, soft, setOk, refresh: refreshBars, running: () => running, apps: () => APPS, current: () => current,
  menu, ctxMenu, msgbox, ask, bubble, notify, hold, list, grid, tabs, hdr, uploadFiles, pickFiles, openFile, toggleFull, fsOn, rel, relRect,
  lock: lockScreen, renderToday, toggleStart, push,
};
window.WM = WM;

function buildShell() {
  document.body.insertAdjacentHTML('afterbegin', DEFS);
  const kHw = (cls, glyph, title, run) => h('button', { class: 'hk ' + cls, title, html: gl(glyph), onclick: () => { sound('tap'); vibrate(10); run(); } });
  const phone = h('div', { id: 'phone' },
    h('div', { id: 'screen' },
      h('div', { id: 'nav' },
        h('button', { id: 'startbtn', 'aria-label': 'Start', html: ico('logo', ''), onclick: toggleStart }),
        h('div', { id: 'title' }, 'Start'),
        h('div', { id: 'icons' },
          h('button', { id: 'fsico', title: 'ecran complet', html: gl('expand'), onclick: toggleFull }),
          h('button', { title: 'conexiune', html: gl('signal'), onclick: () => open('set-conexiuni') }),
          h('button', { title: 'volum', id: 'volico', html: gl(prefs.sounds ? 'speaker' : 'mute'), onclick: () => { prefs.sounds = !prefs.sounds; savePrefs(); $('#volico').innerHTML = gl(prefs.sounds ? 'speaker' : 'mute'); bubble('Volum', prefs.sounds ? 'Sunetele sunt pornite.' : 'Sunetele sunt oprite.', { icon: 'sound', timeout: 2000 }); } }),
          h('button', { title: 'memorie', html: gl('battery'), onclick: () => open('set-memorie') }),
          h('button', { id: 'clock', onclick: () => { const d = new Date(); bubble(hm(d), `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]} ${d.getFullYear()}`, { icon: 'clock', timeout: 3000 }); } }, '')),
        h('button', { id: 'okbtn', class: 'hidden', onclick: () => { sound('tap'); const r = current; if (!r) return; if (r.def.onOk) r.def.onOk(r.win, r.st, r); else close(); } }, 'ok')),
      h('div', { id: 'desk' }),
      h('div', { id: 'today' }),
      h('div', { id: 'sip' }),
      h('div', { id: 'soft' },
        h('button', { id: 'softL', onclick: e => softPress('left', e.currentTarget) }),
        h('button', { id: 'sipbtn', html: gl('kbd'), 'aria-label': 'tastatură', onclick: toggleSip }),
        h('button', { class: 'start65', html: ico('logo', ''), 'aria-label': 'Start', onclick: toggleStart }),
        h('button', { id: 'softR', onclick: e => softPress('right', e.currentTarget) }))),
    h('div', { id: 'keys' },
      kHw('call', 'call', 'apel: contacte', () => APPS.contacte ? open('contacte') : open('programe')),
      kHw('', 'left', 'Start', toggleStart),
      h('div', { id: 'dpad' },
        h('button', { class: 'u', html: gl('up'), onclick: () => scrollCur(-40) }), h('button', { class: 'd', html: gl('down'), onclick: () => scrollCur(40) }),
        h('button', { class: 'l', html: gl('left'), onclick: () => back() }), h('button', { class: 'r', html: gl('right'), onclick: () => scrollCur(40) }),
        h('button', { class: 'c', title: 'ok', onclick: () => $('#okbtn').click() })),
      kHw('', 'back', 'înapoi', back),
      kHw('end', 'end', 'acasă', () => home()),
      kHw('', 'kbd', 'tastatură', toggleSip), h('div'), kHw('', 'expand', 'ecran complet', toggleFull), h('div')));
  // butonul „Start” de pe telefon: iconița logo
  phone.querySelector('#keys .hk:nth-child(2)').innerHTML = ico('logo', '');
  document.body.append(phone);
  function scrollCur(dy) { const b = (current?.win || $('#today')).querySelector('.body') || $('#today'); b.scrollBy({ top: dy, behavior: 'smooth' }); }
  // ținut apăsat pe ecranul Azi = meniu
  hold($('#today'), (e, p) => ctxMenu([{ label: 'Setări Azi…', run: () => open('set-azi') }, { label: 'Stil 6.1 / 6.5', run: () => { prefs.style = prefs.style === '65' ? '61' : '65'; savePrefs(); } }], p));
  addEventListener('keydown', e => { if (e.key === 'Escape' && unlocked) back(); });
  // clic discret la orice atingere de buton
  document.addEventListener('pointerdown', e => { if (e.target.closest('.btn, .gi, .tabs button')) vibrate(6); }, true);
}

async function boot() {
  buildShell();
  applyPrefs();
  tickClock();
  WM.ready = true;
  // ecranul de pornire
  const b = h('div', { id: 'boot' }, h('div', { html: ico('logo', 'logo') }), h('div', { class: 'nm' }, 'Mozaic ', h('span', {}, 'Clasic')),
    h('div', { class: 'pb' }, h('i')), h('div', { class: 'ver' }, 'versiunea 1.0 · ' + location.hostname));
  $('#screen').append(b);
  const bar = b.querySelector('.pb i');
  const authed = api('/me').then(() => true).catch(() => false);
  for (let i = 1; i <= 5; i++) { await new Promise(r => setTimeout(r, 170)); bar.style.width = i * 20 + '%'; }
  sound('boot');
  await new Promise(r => setTimeout(r, 250));
  b.style.transition = 'opacity .3s'; b.style.opacity = 0; setTimeout(() => b.remove(), 300);
  home(true);
  lockScreen(!(await authed));
}
// pornirea: după ce s-au încărcat toate aplicațiile (scripturile de după acesta)
addEventListener('DOMContentLoaded', boot);
})();
