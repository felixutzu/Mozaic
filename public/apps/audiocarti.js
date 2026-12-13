'use strict';
// Audiocărți — cărți ascultate gratuite din LibriVox (căutare/liste prin archive.org, redare mp3 de pe archive.org).
(() => {

Object.assign(P, {
  headphones: P.headphones || '<path d="M4 16v-4a8 8 0 0 1 16 0v4"/><path d="M4 15h4v6H4zM16 15h4v6h-4z"/>',
  moon: P.moon || '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  list: P.list || '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
});

const FILE = '/Cărți/.audiocarti.json';
const KEY = 'audiocarti-prog';
const COL = ['#d80073', '#1ba1e2', '#e3a21a', '#6a00ff', '#00a300', '#f0500a', '#2d89ef', '#a4c400', '#e51400', '#00aba9'];
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const colorOf = id => COL[hash(id) % COL.length];
const enc = encodeURIComponent;
const coverUrl = id => 'https://archive.org/services/img/' + enc(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = n => String(n).padStart(2, '0');
const fmtT = s => {
  s = Math.max(0, Math.floor(s || 0));
  const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return hh ? `${hh}:${pad2(m)}:${pad2(ss)}` : `${m}:${pad2(ss)}`;
};
const fmtLeft = s => {
  s = Math.max(0, Math.round(s || 0));
  const hh = Math.floor(s / 3600), m = Math.round(s % 3600 / 60);
  if (hh && m) return `${hh} h ${m} min`;
  if (hh) return `${hh} h`;
  return `${Math.max(1, m)} min`;
};
const initials = t => String(t || '?').replace(/^(the|a|an|le|la|les|der|die|das)\s+/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
const cleanTitle = t => String(Array.isArray(t) ? t[0] : t || '').replace(/,\s*by\s+[^,]+$/i, '').replace(/\s+/g, ' ').trim();
const cleanAuthor = a => String(Array.isArray(a) ? a.join(', ') : a || '').trim();
const parseLen = l => {
  if (l == null || l === '') return 0;
  const s = String(l);
  if (s.includes(':')) return s.split(':').reduce((a, v) => a * 60 + (parseFloat(v) || 0), 0);
  return parseFloat(s) || 0;
};
const htmlText = html => {
  const t = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n');
  const d = new DOMParser().parseFromString(t, 'text/html');
  return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};
const jumpSvg = dir => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 3.5v4.2h4.2' : 'M19.5 12a7.5 7.5 0 1 1-2.4-5.5M20 3.5v4.2h-4.2'}"/><text x="12" y="15.3" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="600">30</text></svg>`;

// ---------- CSS ----------
document.head.append(h('style', {}, `
.ac-stats{display:flex;gap:10px;margin:2px 0 4px}
.ac-stats>div{flex:1;min-width:0;background:rgba(255,255,255,.07);padding:10px 12px;display:grid;gap:2px}
.ac-stats b{font-size:20px;font-weight:300}
.ac-stats span{font-size:12px;color:var(--sub)}
.tile .acb-wb{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.2);color:#fff;border:0;padding:0;flex:none;transition:transform .15s}
.tile .acb-wb:active{transform:scale(.9)}
.tile .acb-wb svg{width:20px;height:20px}
.ac-sec{font-size:13px;color:var(--sub);text-transform:lowercase;letter-spacing:.5px;margin:20px 0 10px;display:flex;align-items:center;justify-content:space-between}
.ac-sec button{color:var(--accent);font-size:14px;padding:8px 0 8px 12px}
.ac-cv{position:relative;overflow:hidden;background:#333;display:grid;place-items:center;flex:none}
.ac-cv .ac-ini{font-size:30px;font-weight:200;color:rgba(255,255,255,.85);letter-spacing:1px}
.ac-cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .45s}
.ac-cv img.ld{opacity:1}
.acb-hero{position:relative;display:flex;gap:16px;padding:16px;margin:4px 0 6px;text-align:left;width:100%;overflow:hidden;background:var(--panel);animation:acFloat .6s cubic-bezier(.1,.9,.2,1) backwards}
.acb-hero::before{content:'';position:absolute;inset:0;background:linear-gradient(120deg,var(--tc),transparent 70%);opacity:.4;pointer-events:none}
.acb-hero .ac-cv{width:116px;height:116px;box-shadow:0 8px 22px rgba(0,0,0,.5)}
.ac-hx{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;gap:6px;padding-right:0}
.ac-ht{font-size:22px;font-weight:300;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.ac-ha{font-size:14px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px}
.ac-hb{display:flex;align-items:flex-end;gap:12px}.ac-hbx{flex:1;min-width:0}.ac-hs{font-size:13px;color:var(--fg);opacity:.8}
.ac-bar{height:4px;background:rgba(255,255,255,.18);overflow:hidden;margin-top:6px}
.ac-bar i{display:block;height:100%;width:100%;background:var(--accent);transform-origin:0 50%;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.ac-go{width:52px;height:52px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none}
.ac-go svg{width:22px;height:22px}
@keyframes acFloat{from{opacity:0;transform:translateY(26px) scale(.97)}}
.ac-row{display:flex;gap:14px;align-items:center;padding:8px 0;width:100%;text-align:left;min-height:64px}
.ac-row .ac-cv{width:64px;height:64px}
.ac-rx{flex:1;min-width:0}
.ac-rt{font-size:18px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-ra{font-size:13px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.ac-row .ac-bar{margin-top:7px;height:3px}
.ac-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 20px 4px;margin:0 -20px}
.ac-chips::-webkit-scrollbar{display:none}
.ac-chip{flex:none;padding:0 16px;height:44px;border:2px solid var(--line);font-size:15px;display:flex;align-items:center;gap:8px;transition:background .2s,border-color .2s}
.ac-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.ac-rail{display:flex;gap:12px;overflow-x:auto;margin:0 -20px;padding:2px 20px 6px;scrollbar-width:none;scroll-snap-type:x proximity;scroll-padding-left:20px}
.ac-rail::-webkit-scrollbar{display:none}
.ac-rc{flex:0 0 132px;text-align:left;scroll-snap-align:start;min-width:0}
.ac-rc .ac-cv{width:132px;height:132px}
.ac-bk{text-align:left;min-width:0}
.ac-bk .ac-cv{width:100%;aspect-ratio:1}
.ac-bt{font-size:15px;line-height:1.2;margin-top:8px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.ac-bb{font-size:12px;color:var(--sub);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.acb-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px}
.ac-gen{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ac-gt{position:relative;height:92px;padding:10px 12px;text-align:left;display:flex;align-items:flex-end;font-size:18px;font-weight:300;color:#fff;overflow:hidden}
.ac-gt b{position:absolute;right:-6px;top:-18px;font-size:92px;font-weight:200;opacity:.18;line-height:1}
.ac-find{display:flex;gap:8px;margin-bottom:10px}
.ac-find .field{flex:1;min-width:0;height:48px}
.ac-find button{width:48px;height:48px;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none}
.ac-find svg{width:22px;height:22px}
.ac-more{display:block;margin:20px auto 6px;min-width:180px}
.ac-mini{flex:none;display:flex;align-items:center;gap:12px;padding:8px 14px;background:var(--panel);position:relative;animation:acUp .4s cubic-bezier(.1,.9,.2,1)}
@keyframes acUp{from{transform:translateY(100%);opacity:0}}
.ac-mini .ac-cv{width:44px;height:44px}
.ac-mx{flex:1;min-width:0;text-align:left}
.ac-mx div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-mx .a{font-size:16px;font-weight:300}.ac-mx .b{font-size:12px;color:var(--sub)}
.ac-mini .ac-bar{position:absolute;left:0;right:0;top:0;margin:0;height:2px}
.ac-eq{display:inline-flex;gap:2px;align-items:flex-end;height:14px;width:16px;flex:none}
.ac-eq i{flex:1;height:100%;background:var(--accent);transform-origin:50% 100%;transform:scaleY(.25);animation:acEq .8s ease-in-out infinite alternate;animation-play-state:paused}
.ac-eq i:nth-child(2){animation-delay:-.3s;animation-duration:.6s}.ac-eq i:nth-child(3){animation-delay:-.5s;animation-duration:.9s}
.ac-on .ac-eq i{animation-play-state:running}
.ac-hid .ac-eq i{animation-play-state:paused!important}
@keyframes acEq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}
/* player */
.ac-L{background:var(--bg);overflow:hidden}
.ac-L::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,var(--tc) 0%,transparent 62%);opacity:.5;pointer-events:none}
.acb-top{position:relative;flex:none;display:flex;align-items:center;justify-content:space-between;padding:30px 14px 0}
.acb-top .round{width:44px;height:44px}
.ac-art{position:relative;flex:1;min-height:0;display:grid;place-items:center;padding:6px 0}
.acb-big{width:min(74vw,36vh,320px);aspect-ratio:1;box-shadow:0 22px 50px rgba(0,0,0,.6);transform:scale(.9);transition:transform .7s cubic-bezier(.2,1.2,.3,1),box-shadow .7s;animation:acFloat .6s cubic-bezier(.1,.9,.2,1) backwards}
.acb-big .ac-ini{font-size:70px}
.ac-pl .acb-big{transform:scale(1);box-shadow:0 30px 60px rgba(0,0,0,.7)}
.ac-meta{position:relative;flex:none;padding:6px 26px 0;text-align:center}
.ac-tt{font-size:24px;font-weight:300;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.ac-au{color:var(--accent);font-size:15px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-cl{color:var(--sub);font-size:13px;margin-top:4px;min-height:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-ctl{position:relative;flex:none;padding:6px 22px 20px}
.ac-seek{position:relative;height:36px;touch-action:none;cursor:pointer}
.ac-seek::before{content:'';position:absolute;left:0;right:0;top:16px;height:4px;background:rgba(255,255,255,.2)}
.ac-sf{position:absolute;left:0;top:16px;height:4px;width:100%;background:var(--accent);transform-origin:0 50%;transform:scaleX(0)}
.ac-st{position:absolute;top:9px;left:0;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#fff;transition:transform .15s}
.ac-seek.dr .ac-st{transform:scale(1.5)}
.ac-tm{display:flex;justify-content:space-between;font-size:13px;color:var(--sub);margin-top:-4px;font-variant-numeric:tabular-nums}
.ac-tr{display:flex;align-items:center;justify-content:space-between;margin-top:10px}
.ac-tr button{width:56px;height:56px;display:grid;place-items:center;border-radius:50%;transition:transform .15s,opacity .2s}
.ac-tr button:active{transform:scale(.88)}
.ac-tr button svg{width:30px;height:30px}
.ac-tr .ac-pp{width:76px;height:76px;background:var(--accent);color:#fff;position:relative}
.ac-tr .ac-pp svg{width:32px;height:32px}
.ac-pp.ld::after{content:'';position:absolute;inset:-5px;border-radius:50%;border:3px solid transparent;border-top-color:var(--fg);animation:acSpin .9s linear infinite}
@keyframes acSpin{to{transform:rotate(360deg)}}
.ac-opt{display:flex;gap:8px;justify-content:center;margin-top:12px}
.ac-opt button{height:44px;padding:0 14px;background:var(--panel);display:flex;align-items:center;gap:8px;font-size:15px;white-space:nowrap}
.ac-opt svg{width:18px;height:18px}
.ac-opt button.on{background:var(--accent);color:#fff}
.ac-sb{display:none;margin:6px 0 4px;width:100%;height:60px;font-size:19px}
.ac-off .ac-sb{display:block}
.ac-off .ac-seekw,.ac-off .ac-tr,.ac-off .ac-sp,.ac-off .ac-sl{display:none}
.ac-chp{position:absolute;inset:0;background:var(--bg);z-index:3;display:flex;flex-direction:column;transform:translateY(100%);transition:transform .38s cubic-bezier(.2,.9,.2,1),visibility 0s .38s;visibility:hidden}
.ac-chp.open{transform:none;visibility:visible;transition:transform .38s cubic-bezier(.2,.9,.2,1)}
.ac-chh{flex:none;display:flex;align-items:center;justify-content:space-between;padding:30px 14px 6px 20px}
.ac-chh span{font-size:30px;font-weight:200}
.ac-chb{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 20px 24px}
.ac-ds{font-size:15px;line-height:1.5;color:var(--sub);font-weight:300;white-space:pre-line;max-height:4.6em;overflow:hidden;margin-bottom:10px;transition:max-height .4s}
.ac-ds.x{max-height:60em}
.ac-chi{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;text-align:left;border-top:1px solid var(--line);padding:6px 0}
.ac-cn{flex:none;width:26px;text-align:center;font-size:14px;color:var(--sub)}
.ac-ct{flex:1;min-width:0;font-size:16px;font-weight:300;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.ac-cd{flex:none;font-size:13px;color:var(--sub)}
.ac-chi.cur .ac-ct,.ac-chi.cur .ac-cn{color:var(--accent)}
.ac-chi.old{opacity:.5}
.ac-hbar{display:flex;align-items:center;gap:12px;padding:30px 14px 6px 8px;flex:none}
.ac-hbar span{font-size:26px;font-weight:200;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ac-lb{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:8px 20px 24px}
`));

// ---------- Date: progres ----------
let PROG = {};
try { PROG = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { PROG = {}; }
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(PROG)); } catch { /* plin */ } };
let srvT = 0, srvBusy = false;
async function saveSrv(keep) {
  const body = JSON.stringify(PROG);
  srvT = Date.now();
  try {
    if (keep) fetch('/api/file?path=' + enc(FILE), { method: 'PUT', headers: { 'x-mozaic': '1' }, body, keepalive: true }).catch(() => {});
    else if (!srvBusy) { srvBusy = true; await api('/file?path=' + enc(FILE), { method: 'PUT', body }); }
  } catch { /* offline */ } finally { if (!keep) srvBusy = false; }
}
async function loadSrv() {
  try {
    const r = await fetch(fileUrl(FILE), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    let ch = false;
    for (const [k, v] of Object.entries(j || {})) {
      if (!PROG[k] || (v.t || 0) > (PROG[k].t || 0)) {
        if (S.book && S.book.id === k && !au.paused) continue; // nu suprascrie cartea care se aude acum
        PROG[k] = v; ch = true;
      }
    }
    if (ch) { saveLocal(); refreshAll(); }
  } catch { /* fără fișier */ }
}
const list = () => Object.values(PROG).filter(r => r && !r.del && r.title).sort((a, b) => (b.t || 0) - (a.t || 0));
function fraction(r) {
  if (!r) return 0;
  if (r.done) return 1;
  const durs = r.durs || [], total = r.total || durs.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  let before = 0;
  for (let i = 0; i < (r.ch || 0); i++) before += durs[i] || 0;
  return clamp((before + (r.pos || 0)) / total, 0, 1);
}
const leftSecs = r => { const total = r.total || (r.durs || []).reduce((a, b) => a + b, 0); return total * (1 - fraction(r)); };

// ---------- Rețea ----------
async function getJson(u, ms = 15000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(u, { signal: c.signal });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } catch {
    const j = await api('/fetch?url=' + enc(u));
    if (j.status && j.status >= 400) throw new Error('Serviciul nu răspunde (' + j.status + ').');
    return JSON.parse(j.text);
  } finally { clearTimeout(t); }
}
const GEN = [
  { n: 'aventură', q: '"adventure"', c: '#e3a21a' },
  { n: 'science fiction', q: '"science fiction"', c: '#1ba1e2' },
  { n: 'mister', q: '"mystery" OR "detective"', c: '#6a00ff' },
  { n: 'poezie', q: '"poetry"', c: '#d80073' },
  { n: 'copii', q: '"children"', c: '#a4c400' },
  { n: 'dragoste', q: '"romance" OR "love"', c: '#e51400' },
  { n: 'groază', q: '"horror" OR "ghost"', c: '#555' },
  { n: 'istorie', q: '"history"', c: '#f0500a' },
  { n: 'filozofie', q: '"philosophy"', c: '#00aba9' },
  { n: 'umor', q: '"humor" OR "humour"', c: '#e3a21a' },
  { n: 'fantasy', q: '"fantasy"', c: '#2d89ef' },
  { n: 'povestiri', q: '"short stories"', c: '#00a300' },
  { n: 'călătorii', q: '"travel"', c: '#1ba1e2' },
  { n: 'biografii', q: '"biography"', c: '#d80073' },
];
const LANGS = [['engleză', 'eng'], ['franceză', 'fra'], ['germană', 'deu'], ['spaneză', 'spa'], ['italiană', 'ita'], ['olandeză', 'nld'], ['portugheză', 'por']];
const cache = new Map();
async function srch({ q = '', lang = '', genre = '', sort = 'downloads desc', page = 1, rows = 24 }) {
  let qs = 'collection:librivoxaudio';
  if (lang) qs += ' AND language:' + lang;
  if (genre) qs += ' AND subject:(' + genre + ')';
  const w = q.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (w.length) { const j = w.join(' AND '); qs += ` AND (title:(${j}) OR creator:(${j}))`; }
  const u = `https://archive.org/advancedsearch.php?q=${enc(qs)}&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&sort%5B%5D=${enc(sort)}&rows=${rows}&page=${page}&output=json`;
  const hit = cache.get(u);
  if (hit && Date.now() - hit.t < 600000) return hit.v;
  const j = await getJson(u);
  const resp = j.response || {};
  const v = { total: resp.numFound || 0, items: (resp.docs || []).map(d => ({ id: d.identifier, title: cleanTitle(d.title) || d.identifier, author: cleanAuthor(d.creator) })) };
  cache.set(u, { t: Date.now(), v });
  return v;
}
const BOOKS = new Map();
function getBook(meta) {
  if (BOOKS.has(meta.id)) return BOOKS.get(meta.id);
  const p = (async () => {
    const id = meta.id;
    const m = await getJson('https://archive.org/metadata/' + enc(id), 25000);
    let files = (m.files || []).filter(f => f.format === '64Kbps MP3');
    if (!files.length) files = (m.files || []).filter(f => /mp3/i.test(f.format || ''));
    files.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    if (!files.length) throw new Error('Cartea nu are fișiere audio disponibile.');
    const md = m.metadata || {};
    const book = {
      id, title: cleanTitle(md.title) || meta.title, author: cleanAuthor(md.creator) || meta.author,
      desc: htmlText(Array.isArray(md.description) ? md.description.join('\n') : md.description),
      chs: files.map((f, i) => {
        const raw = String(f.title || '');
        const ok = raw.length > 1 && !/_|\.mp3$/i.test(raw);
        return { t: ok ? raw : 'Capitolul ' + (i + 1), url: `https://archive.org/download/${enc(id)}/${enc(f.name)}`, d: parseLen(f.length), file: f.name };
      }),
    };
    // titluri mai frumoase ale capitolelor de la LibriVox (dacă merge)
    try {
      const j = await getJson('https://librivox.org/api/feed/audiobooks?format=json&extended=1&limit=5&title=' + enc('^' + book.title), 9000);
      const b = (j.books || []).find(x => String(x.url_iarchive || '').includes(id));
      if (b) {
        if (b.description && !book.desc) book.desc = htmlText(b.description);
        const secs = Array.isArray(b.sections) ? b.sections : [];
        const byFile = new Map(secs.map(s => [String(s.listen_url || '').split('/').pop().replace(/(_?64kb)?\.mp3$/i, ''), s]));
        book.chs.forEach((c, i) => {
          const base = c.file.replace(/(_?64kb)?\.mp3$/i, '');
          let s = byFile.get(base) || null;
          if (!s && secs.length === book.chs.length) s = secs[i];
          if (s && s.title && String(s.title).trim()) c.t = String(s.title).trim();
        });
      }
    } catch { /* titlurile din fișiere rămân */ }
    book.total = book.chs.reduce((a, c) => a + c.d, 0);
    return book;
  })();
  BOOKS.set(meta.id, p);
  p.catch(() => BOOKS.delete(meta.id));
  return p;
}

// ---------- Player ----------
const au = new Audio();
au.preload = 'metadata';
const S = { book: null, ch: 0, speed: prefs.audiocarti_v || 1, sleep: null, sleepT: 0, viaPipe: false, loading: false, playing: false, seekTo: 0 };
const subs = new Set();
const notifyUi = () => { for (const f of subs) { try { f(); } catch { /* ecran închis */ } } };
const curDur = () => (isFinite(au.duration) && au.duration > 0 ? au.duration : (S.book ? S.book.chs[S.ch].d : 0));
let lastSave = 0;
function persist(force) {
  const b = S.book;
  if (!b) return;
  const r = PROG[b.id] || (PROG[b.id] = { id: b.id });
  Object.assign(r, { title: b.title, author: b.author, ch: S.ch, pos: Math.floor(au.currentTime || S.seekTo || 0), total: b.total, durs: b.chs.map(c => Math.round(c.d)), speed: S.speed, t: Date.now() });
  delete r.del;
  if (force || Date.now() - lastSave > 5000) { lastSave = Date.now(); saveLocal(); }
  if (force || Date.now() - srvT > 25000) saveSrv(false);
}
function setSrc(seek) {
  const c = S.book.chs[S.ch];
  S.seekTo = seek || 0;
  au.src = S.viaPipe ? '/api/pipe?url=' + enc(c.url) : c.url;
  au.defaultPlaybackRate = S.speed; au.playbackRate = S.speed;
  S.loading = true;
}
function msMeta() {
  if (!('mediaSession' in navigator) || !S.book) return;
  try {
    const b = S.book, c = b.chs[S.ch];
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.t, artist: b.author, album: b.title, artwork: [{ src: coverUrl(b.id), sizes: '512x512', type: 'image/jpeg' }] });
  } catch { /* nimic */ }
}
function loadBook(book, { ch = 0, pos = 0, autoplay = false } = {}) {
  if (S.book && S.book.id !== book.id) { persist(true); au.pause(); }
  S.book = book; S.ch = clamp(ch, 0, book.chs.length - 1); S.viaPipe = false;
  setSrc(pos);
  msMeta(); persist(true);
  if (autoplay) play();
  notifyUi(); refreshLive();
}
function play() { const p = au.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') toast('Apasă din nou pe redare.'); }); }
const toggle = () => { if (!S.book) return; if (au.paused) play(); else au.pause(); };
function goCh(i, autoplay = true) {
  const b = S.book; if (!b) return;
  S.ch = clamp(i, 0, b.chs.length - 1);
  setSrc(0); msMeta(); persist(true);
  if (autoplay) play();
  notifyUi();
}
function skip(sec) {
  const b = S.book; if (!b) return;
  const t = au.currentTime + sec, d = curDur();
  if (t < 0) { if (S.ch > 0) { const pd = b.chs[S.ch - 1].d; S.ch--; setSrc(Math.max(0, pd + t)); msMeta(); play(); notifyUi(); } else au.currentTime = 0; }
  else if (d && t >= d - 0.5) { if (S.ch < b.chs.length - 1) goCh(S.ch + 1, true); else au.currentTime = d; }
  else au.currentTime = t;
}
function setSpeed(v) { S.speed = v; au.defaultPlaybackRate = v; au.playbackRate = v; prefs.audiocarti_v = v; savePrefs(); persist(true); notifyUi(); }
function setSleep(mode) {
  clearInterval(S.sleepT);
  if (!mode) S.sleep = null;
  else if (mode === 'chapter') S.sleep = { chapter: true };
  else S.sleep = { end: Date.now() + mode * 60000 };
  if (S.sleep && S.sleep.end) S.sleepT = setInterval(sleepTick, 1000);
  notifyUi();
}
function sleepTick() {
  if (S.sleep && S.sleep.end && Date.now() >= S.sleep.end) { clearInterval(S.sleepT); S.sleep = null; fadeOut(); }
  notifyUi();
}
function fadeOut() {
  let v = 1;
  const f = setInterval(() => {
    v -= 0.1;
    if (v <= 0.05 || au.paused) { clearInterval(f); au.pause(); au.volume = 1; persist(true); toast('Temporizatorul de somn a oprit cartea. Somn ușor.'); }
    else au.volume = v;
  }, 300);
}
au.addEventListener('loadedmetadata', () => {
  if (S.seekTo > 0 && S.seekTo < au.duration) au.currentTime = S.seekTo;
  S.seekTo = 0; au.playbackRate = S.speed;
  const c = S.book && S.book.chs[S.ch];
  if (c && (!c.d || Math.abs(c.d - au.duration) > 2) && isFinite(au.duration)) { c.d = au.duration; S.book.total = S.book.chs.reduce((a, x) => a + x.d, 0); }
  notifyUi();
});
au.addEventListener('play', () => { S.playing = true; if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; au.volume = 1; notifyUi(); refreshLive(); });
au.addEventListener('pause', () => { S.playing = false; if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; persist(true); notifyUi(); refreshLive(); });
au.addEventListener('waiting', () => { S.loading = true; notifyUi(); });
au.addEventListener('playing', () => { S.loading = false; notifyUi(); });
au.addEventListener('canplay', () => { S.loading = false; notifyUi(); });
let lastMs = 0, lastTick = 0, statSave = 0;
const dayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
// statistici: secundele reale de ascultare, pe zile (ultimele 60)
function statAdd() {
  const n = Date.now(), dt = lastTick ? (n - lastTick) / 1000 : 0;
  lastTick = n;
  if (dt <= 0 || dt > 3) return;
  const st = prefs.audiocarti_stat || (prefs.audiocarti_stat = {}), k = dayKey();
  st[k] = (st[k] || 0) + dt;
  if (n - statSave > 30000) {
    statSave = n;
    const ks = Object.keys(st).sort();
    while (ks.length > 60) delete st[ks.shift()];
    savePrefs();
  }
}
const statSecs = days => { const st = prefs.audiocarti_stat || {}; let t = 0; for (let i = 0; i < days; i++) t += st[dayKey(new Date(Date.now() - i * 864e5))] || 0; return t; };
au.addEventListener('pause', () => { lastTick = 0; });
au.addEventListener('timeupdate', () => {
  if (!au.paused) statAdd();
  persist(false);
  if (S.sleep && S.sleep.end && Date.now() >= S.sleep.end) sleepTick();
  if (Date.now() - lastMs > 1000 && 'mediaSession' in navigator && isFinite(au.duration) && au.duration > 0) {
    lastMs = Date.now();
    try { navigator.mediaSession.setPositionState({ duration: au.duration, playbackRate: au.playbackRate || 1, position: clamp(au.currentTime, 0, au.duration) }); } catch { /* nimic */ }
  }
  notifyUi();
});
au.addEventListener('ended', () => {
  const b = S.book; if (!b) return;
  if (S.ch < b.chs.length - 1) {
    if (S.sleep && S.sleep.chapter) { setSleep(null); goCh(S.ch + 1, false); toast('Somn ușor. Cartea s-a oprit la sfârșitul capitolului.'); return; }
    goCh(S.ch + 1, true);
  } else {
    persist(true);
    const r = PROG[b.id]; r.done = true; r.pos = 0; r.t = Date.now(); saveLocal(); saveSrv(false);
    setSleep(null); S.playing = false; notifyUi(); refreshAll();
    toast('Ai terminat „' + b.title + '”. Felicitări!');
  }
});
au.addEventListener('error', () => {
  if (!S.book || !au.src) return;
  const pos = au.currentTime || S.seekTo || 0;
  if (!S.viaPipe) { S.viaPipe = true; setSrc(pos); play(); return; }
  S.loading = false; notifyUi();
  toast('Nu se poate reda capitolul acum. Verifică rețeaua și încearcă din nou.');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.book) { persist(true); saveSrv(true); } });
addEventListener('pagehide', () => { if (S.book) { persist(true); saveSrv(true); } });
if ('mediaSession' in navigator) {
  const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* neacceptat */ } };
  set('play', () => play()); set('pause', () => au.pause());
  set('previoustrack', () => { if (S.book) goCh(S.ch - 1, true); }); set('nexttrack', () => { if (S.book) goCh(S.ch + 1, true); });
  set('seekbackward', d => skip(-((d && d.seekOffset) || 30))); set('seekforward', d => skip((d && d.seekOffset) || 30));
  set('seekto', d => { if (d && isFinite(d.seekTime)) au.currentTime = d.seekTime; });
}

// ---------- Elemente de interfață ----------
function cover(id, title, cls = '') {
  const c = colorOf(id);
  const d = h('div', { class: 'ac-cv ' + cls, style: { background: `linear-gradient(135deg,${c},${c}88)` } }, h('span', { class: 'ac-ini' }, initials(title)));
  const im = new Image(); im.alt = ''; im.decoding = 'async';
  im.onload = () => { if (im.naturalWidth < 30) return; d.append(im); requestAnimationFrame(() => im.classList.add('ld')); };
  im.src = coverUrl(id);
  return d;
}
const eq = () => h('span', { class: 'ac-eq' }, h('i'), h('i'), h('i'));
const bookCell = (b, cls = 'ac-bk') => h('button', { class: cls, onclick: () => openBook(b) }, cover(b.id, b.title), h('div', { class: 'ac-bt' }, b.title), h('div', { class: 'ac-bb' }, b.author));
const errBox = (e, retry) => emptyState({ icon: 'refresh', title: 'Nu merge acum', text: (e && e.message ? e.message : 'Serviciul de cărți nu răspunde.') + ' Verifică rețeaua.', action: { label: 'încearcă din nou', run: retry }, color: '#e51400' });
function sheetSpeed() {
  sheet('viteza de ascultare', [0.75, 1, 1.25, 1.5, 1.75, 2].map(v => ({ label: (v === S.speed ? '✓  ' : '') + v.toString().replace('.', ',') + '×' + (v === 1 ? ' · normală' : ''), run: () => setSpeed(v) })));
}
function sheetSleep() {
  const it = [15, 30, 60].map(m => ({ label: m + ' de minute', run: () => { setSleep(m); toast('Cartea se oprește peste ' + m + ' min.'); } }));
  it.push({ label: 'la sfârșitul capitolului', run: () => { setSleep('chapter'); toast('Cartea se oprește la sfârșitul capitolului.'); } });
  if (S.sleep) it.push({ label: 'oprește temporizatorul', danger: true, run: () => setSleep(null) });
  sheet('temporizator de somn', it);
}
const sleepTxt = () => S.sleep ? (S.sleep.end ? fmtT((S.sleep.end - Date.now()) / 1000) : 'cap.') : 'somn';

// ---------- Player (strat) ----------
function openBook(meta, opts = {}) {
  layer((L, close) => {
    L.classList.add('ac-L', 'ac-off');
    L.style.setProperty('--tc', colorOf(meta.id) + '88');
    let data = S.book && S.book.id === meta.id ? S.book : null;
    const cur = () => !!S.book && S.book.id === meta.id;
    const rec = () => PROG[meta.id];
    const art = h('div', { class: 'ac-art' }, cover(meta.id, meta.title, 'acb-big'));
    const tt = h('div', { class: 'ac-tt' }, (data || meta).title), au_ = h('div', { class: 'ac-au' }, (data || meta).author), cl = h('div', { class: 'ac-cl' });
    const sf = h('i', { class: 'ac-sf' }), st = h('b', { class: 'ac-st' });
    const seek = h('div', { class: 'ac-seek' }, sf, st);
    const t1 = h('span', {}, '0:00'), t2 = h('span', {}, '0:00');
    const pp = h('button', { class: 'ac-pp', 'aria-label': 'redare sau pauză', onclick: toggle, html: ic('play', '') });
    const sb = h('button', { class: 'btn acc ac-sb', onclick: () => { if (!data) return; const r = rec(); const fresh = !r || r.done; loadBook(data, { ch: fresh ? 0 : r.ch, pos: fresh ? 0 : r.pos, autoplay: true }); } }, 'ascultă');
    const spd = h('button', { class: 'ac-sp', onclick: sheetSpeed });
    const slp = h('button', { class: 'ac-sl', onclick: sheetSleep, html: ic('moon', '') + '<span></span>' });
    const chb = h('button', { onclick: () => panel.classList.add('open') });
    const prevB = h('button', { 'aria-label': 'capitolul anterior', onclick: () => { if (au.currentTime > 4) au.currentTime = 0; else goCh(S.ch - 1, true); }, html: ic('prev', '') });
    const nextB = h('button', { 'aria-label': 'capitolul următor', onclick: () => goCh(S.ch + 1, true), html: ic('next', '') });
    const tr = h('div', { class: 'ac-tr' }, prevB,
      h('button', { 'aria-label': 'înapoi 30 de secunde', onclick: () => skip(-30), html: jumpSvg(-1) }), pp,
      h('button', { 'aria-label': 'înainte 30 de secunde', onclick: () => skip(30), html: jumpSvg(1) }), nextB);
    const chList = h('div', {});
    const ds = h('div', { class: 'ac-ds', onclick: () => ds.classList.toggle('x') });
    const panel = h('div', { class: 'ac-chp' },
      h('div', { class: 'ac-chh' }, h('span', {}, 'capitole'), h('button', { class: 'round', 'aria-label': 'închide', onclick: () => panel.classList.remove('open'), html: ic('x', '') })),
      h('div', { class: 'ac-chb' }, ds, chList));
    L.append(
      h('div', { class: 'acb-top' }, h('button', { class: 'round', 'aria-label': 'înapoi', onclick: close, html: ic('back', '') }), h('button', { class: 'round', 'aria-label': 'capitole', onclick: () => panel.classList.add('open'), html: ic('list', '') })),
      art, h('div', { class: 'ac-meta' }, tt, au_, cl),
      h('div', { class: 'ac-ctl' }, sb, h('div', { class: 'ac-seekw' }, seek, h('div', { class: 'ac-tm' }, t1, t2)), tr, h('div', { class: 'ac-opt' }, spd, slp, chb)),
      panel);

    let drag = false, frac = 0, lastCh = -1, lastBook = null;
    const fr = e => { const r = seek.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
    seek.addEventListener('pointerdown', e => { if (!cur()) return; drag = true; seek.classList.add('dr'); seek.setPointerCapture(e.pointerId); frac = fr(e); upd(); });
    seek.addEventListener('pointermove', e => { if (drag) { frac = fr(e); upd(); } });
    const end = () => { if (!drag) return; drag = false; seek.classList.remove('dr'); const d = curDur(); if (d) au.currentTime = frac * d; upd(); };
    seek.addEventListener('pointerup', end); seek.addEventListener('pointercancel', end);

    function renderChs() {
      if (!data) return;
      lastBook = data; lastCh = -1;
      ds.textContent = data.desc || '';
      ds.style.display = data.desc ? '' : 'none';
      chList.replaceChildren(...data.chs.map((c, i) => h('button', { class: 'ac-chi', onclick: () => {
        panel.classList.remove('open');
        if (cur()) goCh(i, true); else loadBook(data, { ch: i, pos: 0, autoplay: true });
      } }, h('span', { class: 'ac-cn' }, String(i + 1)), h('span', { class: 'ac-ct' }, c.t), h('span', { class: 'ac-cd' }, c.d ? fmtT(c.d) : ''))));
    }
    function upd() {
      const on = cur();
      L.classList.toggle('ac-off', !on);
      L.classList.toggle('ac-pl', on && S.playing);
      const src = on ? S.book : data;
      if (src && src !== lastBook) { data = src; renderChs(); tt.textContent = src.title; au_.textContent = src.author; }
      const ch = on ? S.ch : (rec() ? rec().ch || 0 : 0);
      if (data && ch !== lastCh) {
        lastCh = ch;
        chList.querySelectorAll('.ac-chi').forEach((b, i) => { b.classList.toggle('cur', i === ch); b.classList.toggle('old', i < ch); });
        chb.innerHTML = ic('list', '') + `<span>${data.chs.length} capitole</span>`;
      }
      if (!on) {
        const r = rec();
        sb.disabled = !data;
        sb.textContent = !data ? 'se încarcă…' : (r && !r.done && (r.pos || r.ch) ? `continuă · capitolul ${(r.ch || 0) + 1} · ${fmtT(r.pos)}` : r && r.done ? 'ascultă din nou' : 'ascultă');
        cl.textContent = data ? `${data.chs.length} capitole · ${fmtLeft(data.total)}` : '';
        return;
      }
      const d = curDur();
      const t = drag ? frac * d : au.currentTime || 0, f = d ? clamp(t / d, 0, 1) : 0;
      sf.style.transform = `scaleX(${f})`; st.style.left = (f * 100) + '%';
      t1.textContent = fmtT(t); t2.textContent = '-' + fmtT(Math.max(0, d - t));
      const rr = { ch: S.ch, pos: t, durs: S.book.chs.map(x => x.d), total: S.book.total };
      cl.textContent = `capitolul ${S.ch + 1} din ${S.book.chs.length} · mai ai ${fmtLeft(leftSecs(rr))}`;
      pp.classList.toggle('ld', S.loading && S.playing);
      const ico = S.playing ? 'pause' : 'play';
      if (pp.dataset.i !== ico) { pp.dataset.i = ico; pp.innerHTML = ic(ico, ''); }
      prevB.style.opacity = S.ch === 0 && t < 4 ? '.35' : '1'; nextB.style.opacity = S.ch === S.book.chs.length - 1 ? '.35' : '1';
      spd.innerHTML = ic('gauge', '') + `<span>${S.speed.toString().replace('.', ',')}×</span>`;
      slp.classList.toggle('on', !!S.sleep); slp.lastChild.textContent = sleepTxt();
    }
    subs.add(upd);
    L._onclose = () => subs.delete(upd);
    const startFrom = b => { const r = rec(); const ok = r && !r.done; loadBook(b, { ch: ok ? r.ch : 0, pos: ok ? r.pos : 0, autoplay: true }); };
    upd();
    if (!data) {
      cl.textContent = 'se încarcă…';
      getBook(meta).then(b => {
        data = b; renderChs(); upd(); anim.stagger(chList, '.ac-chi');
        if (opts.play && !cur()) startFrom(b);
      }).catch(e => {
        cl.textContent = '';
        sb.disabled = false; sb.textContent = 'încearcă din nou';
        sb.onclick = () => { close(); setTimeout(() => openBook(meta, opts), 300); };
        toast(e.message || 'Nu s-a putut încărca cartea.');
      });
    } else if (opts.play && !cur()) startFrom(data);
  });
}

// ---------- Liste (strat) ----------
function openList(title, params) {
  layer((L, close) => {
    const body = h('div', { class: 'ac-lb' });
    L.append(h('div', { class: 'ac-hbar' }, h('button', { class: 'round', 'aria-label': 'înapoi', onclick: close, html: ic('back', '') }), h('span', {}, title)), body);
    let page = 0, total = 0, busy = false, grid = null, more = null;
    const load = async () => {
      if (busy) return; busy = true;
      if (more) { more.remove(); more = null; }
      body.querySelector('.es')?.remove();
      const dots = anim.dots(); body.append(dots);
      try {
        const r = await srch({ ...params, page: page + 1 });
        dots.remove(); page++; total = r.total;
        if (!r.items.length && page === 1) { body.replaceChildren(emptyState({ icon: 'search', title: 'Nimic găsit', text: 'Încearcă alt gen sau altă limbă.' })); busy = false; return; }
        if (!grid) { grid = h('div', { class: 'acb-grid' }); body.append(grid); }
        const first = grid.children.length;
        grid.append(...r.items.map(b => bookCell(b)));
        if (!first) anim.stagger(grid, '.ac-bk');
        if (grid.children.length < total && r.items.length) { more = h('button', { class: 'btn ac-more', onclick: load }, 'mai multe'); body.append(more); }
      } catch (e) { dots.remove(); body.append(errBox(e, load)); }
      busy = false;
    };
    body.addEventListener('scroll', () => { if (more && body.scrollTop + body.clientHeight > body.scrollHeight - 300) more.click(); }, { passive: true });
    load();
  });
}

// ---------- Aplicația ----------
const refreshFns = new Set();
function refreshAll() { for (const f of refreshFns) { try { f(); } catch { /* nimic */ } } refreshLive(); }
function refreshLive() { try { if (typeof live !== 'undefined' && live.audiocarti && APPS.audiocarti) APPS.audiocarti.live(live.audiocarti); } catch { /* nimic */ } }

register({
  id: 'audiocarti', name: 'Audiocărți', icon: 'headphones', color: '#6a00ff',
  build(el, st) {
    // --- ascult ---
    const listen = h('div', {});
    const bk = r => ({ id: r.id, title: r.title, author: r.author });
    const menuFor = r => sheet(r.title, [
      { label: 'continuă ascultarea', run: () => openBook(bk(r), { play: true }) },
      { label: r.done ? 'marchează ca neterminată' : 'marchează ca terminată', run: () => { r.done = !r.done; if (!r.done) r.pos = 0; r.t = Date.now(); saveLocal(); saveSrv(false); refreshAll(); } },
      { label: 'scoate din listă', danger: true, run: () => { if (S.book && S.book.id === r.id) { au.pause(); S.book = null; S.playing = false; notifyUi(); } PROG[r.id] = { id: r.id, del: true, t: Date.now() }; saveLocal(); saveSrv(false); refreshAll(); } },
    ]);
    const renderListen = () => {
      const all = list();
      const going = all.filter(r => !r.done), done = all.filter(r => r.done);
      listen.replaceChildren();
      if (!all.length) {
        listen.append(emptyState({ icon: 'headphones', title: 'Nicio carte începută', text: 'Alege o carte gratuită din biblioteca LibriVox. Îți ținem minte exact locul unde ai rămas.', action: { label: 'descoperă cărți', run: () => pv.querySelector('.pv-pages').go(1) }, color: '#6a00ff' }));
        return;
      }
      const hr = going[0];
      const sToday = statSecs(1), sWeek = statSecs(7);
      if (sWeek > 60) listen.append(h('div', { class: 'ac-stats' },
        h('div', {}, h('b', {}, fmtLeft(sToday)), h('span', {}, 'azi')),
        h('div', {}, h('b', {}, fmtLeft(sWeek)), h('span', {}, 'în 7 zile')),
        h('div', {}, h('b', {}, String(done.length)), h('span', {}, done.length === 1 ? 'carte terminată' : 'cărți terminate'))));
      const status = r => `capitolul ${(r.ch || 0) + 1} · mai ai ${fmtLeft(leftSecs(r))}`;
      const bar = r => h('div', { class: 'ac-bar' }, h('i', { style: { transform: `scaleX(${fraction(r)})` } }));
      const rowFor = r => {
        const b = h('button', { class: 'ac-row', onclick: () => openBook(bk(r)) }, cover(r.id, r.title),
          h('div', { class: 'ac-rx' }, h('div', { class: 'ac-rt' }, r.title), h('div', { class: 'ac-ra' }, r.author + (r.done ? ' · terminată' : ' · ' + status(r))), r.done ? null : bar(r)));
        longPress(b, () => menuFor(r));
        return b;
      };
      if (hr) {
        const playing = S.book && S.book.id === hr.id && S.playing;
        const hero = h('div', { class: 'acb-hero', style: { '--tc': colorOf(hr.id) }, onclick: () => openBook(bk(hr)) },
          cover(hr.id, hr.title),
          h('div', { class: 'ac-hx' },
            h('div', {}, h('div', { class: 'ac-ht' }, hr.title), h('div', { class: 'ac-ha' }, hr.author)),
            h('div', { class: 'ac-hb' }, h('div', { class: 'ac-hbx' }, h('div', { class: 'ac-hs' }, status(hr)), bar(hr)),
              h('button', { class: 'ac-go', 'aria-label': playing ? 'pauză' : 'continuă', html: ic(playing ? 'pause' : 'play', ''), onclick: e => { e.stopPropagation(); if (S.book && S.book.id === hr.id) toggle(); else openBook(bk(hr), { play: true }); } }))));
        longPress(hero, () => menuFor(hr));
        listen.append(h('div', { class: 'ac-sec' }, 'continuă de unde ai rămas'), hero);
      }
      const rest = going.slice(hr ? 1 : 0);
      if (rest.length) listen.append(h('div', { class: 'ac-sec' }, 'în lucru'), ...rest.map(rowFor));
      if (done.length) listen.append(h('div', { class: 'ac-sec' }, 'ascultate până la capăt'), ...done.map(rowFor));
      anim.stagger(listen, '.ac-row, .ac-sec');
    };
    refreshFns.add(renderListen);

    // --- descoperă ---
    const disc = h('div', {});
    const dd = { lang: 'eng' };
    const rail = (title, params, onAll) => {
      const box = h('div', { class: 'ac-rail' });
      const wrap = h('div', {}, h('div', { class: 'ac-sec' }, title, onAll ? h('button', { onclick: onAll }, 'toate') : null), box);
      const go = async () => {
        box.replaceChildren(anim.dots());
        try {
          const r = await srch({ ...params, rows: 14 });
          if (!r.items.length) { wrap.remove(); return; }
          box.replaceChildren(...r.items.map(b => bookCell(b, 'ac-rc')));
          anim.stagger(box, '.ac-rc');
        } catch (e) { box.replaceChildren(errBox(e, go)); }
      };
      go();
      return wrap;
    };
    const renderDisc = () => {
      disc.replaceChildren();
      disc.append(rail('în limba română', { lang: 'ron' }, () => openList('în limba română', { lang: 'ron' })));
      disc.append(h('div', { class: 'ac-sec' }, 'limba cărților'));
      disc.append(h('div', { class: 'ac-chips' }, ...LANGS.map(([n, c]) => h('button', { class: 'ac-chip' + (c === dd.lang ? ' on' : ''), onclick: () => { dd.lang = c; renderDisc(); } }, n))));
      const L2 = dd.lang, ln = LANGS.find(x => x[1] === L2)[0];
      disc.append(rail('cele mai ascultate', { lang: L2 }, () => openList('cele mai ascultate · ' + ln, { lang: L2 })));
      disc.append(h('div', { class: 'ac-sec' }, 'genuri'));
      const g = h('div', { class: 'ac-gen' }, ...GEN.map(x => h('button', { class: 'ac-gt', style: { background: x.c }, onclick: () => openList(x.n + ' · ' + ln, { lang: L2, genre: x.q }) }, h('b', {}, x.n[0]), x.n)));
      disc.append(g);
      anim.stagger(g, '.ac-gt');
      disc.append(rail('adăugate recent', { lang: L2, sort: 'publicdate desc' }, () => openList('adăugate recent · ' + ln, { lang: L2, sort: 'publicdate desc' })));
    };

    // --- caută ---
    const res = h('div', {});
    const inp = h('input', { class: 'field', placeholder: 'titlu sau autor…', enterkeyhint: 'search', autocomplete: 'off' });
    let tk = 0, qt = 0;
    const showHint = () => {
      res.replaceChildren(emptyState({ icon: 'search', title: 'Ce vrei să asculți?', text: 'Scrie titlul, autorul sau un cuvânt din carte.', color: '#1ba1e2' }),
        h('div', { class: 'ac-chips', style: { flexWrap: 'wrap', overflow: 'visible', justifyContent: 'center' } }, ...['Jules Verne', 'Eminescu', 'Sherlock Holmes', 'Mark Twain', 'Dracula', 'Jane Austen'].map(s => h('button', { class: 'ac-chip', onclick: () => { inp.value = s; doSearch(); } }, s))));
    };
    const doSearch = async () => {
      const q = inp.value.trim(), my = ++tk;
      if (!q) { showHint(); return; }
      res.replaceChildren(anim.dots());
      try {
        const r = await srch({ q, rows: 30 });
        if (my !== tk) return;
        if (!r.items.length) { res.replaceChildren(emptyState({ icon: 'search', title: 'Nimic găsit', text: 'Nu avem cărți pentru „' + q + '”. Încearcă un singur cuvânt sau numele autorului.', color: '#e3a21a' })); return; }
        const g = h('div', { class: 'acb-grid' }, ...r.items.map(b => bookCell(b)));
        res.replaceChildren(g); anim.stagger(g, '.ac-bk');
      } catch (e) { if (my === tk) res.replaceChildren(errBox(e, doSearch)); }
    };
    inp.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(doSearch, 450); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(qt); inp.blur(); doSearch(); } });
    const find = h('div', {}, h('div', { class: 'ac-find' }, inp, h('button', { 'aria-label': 'caută', html: ic('search', ''), onclick: () => { clearTimeout(qt); doSearch(); } })), res);
    showHint();

    const pv = pivot('AUDIOCĂRȚI', [
      { title: 'ascult', el: listen, onShow: renderListen },
      { title: 'descoperă', el: disc, onShow: () => { if (!st.discDone) { st.discDone = true; renderDisc(); } } },
      { title: 'caută', el: find },
    ]);
    // mini-player
    let mCv = h('div', {});
    const mT = h('div', { class: 'a' }), mS = h('div', { class: 'b' }), mBar = h('i', { style: { transform: 'scaleX(0)' } });
    const mBtn = h('button', { class: 'round', 'aria-label': 'redare sau pauză', onclick: toggle });
    const openCur = () => S.book && openBook({ id: S.book.id, title: S.book.title, author: S.book.author });
    const mini = h('div', { class: 'ac-mini', style: { display: 'none' } }, h('div', { class: 'ac-bar' }, mBar), mCv, h('button', { class: 'ac-mx', onclick: openCur }, mT, mS), eq(), mBtn);
    let lastId = '';
    const updMini = () => {
      const b = S.book;
      mini.style.display = b ? '' : 'none';
      el.classList.toggle('ac-on', S.playing);
      if (!b) { lastId = ''; return; }
      if (lastId !== b.id) { lastId = b.id; const n = cover(b.id, b.title); mCv.replaceWith(n); mCv = n; mT.textContent = b.title; }
      mS.textContent = `capitolul ${S.ch + 1} · ${b.chs[S.ch].t}`;
      const d = curDur();
      mBar.style.transform = `scaleX(${d ? clamp(au.currentTime / d, 0, 1) : 0})`;
      const ico = S.playing ? 'pause' : 'play';
      if (mBtn.dataset.i !== ico) { mBtn.dataset.i = ico; mBtn.innerHTML = ic(ico, ''); }
    };
    subs.add(updMini);
    el.append(pv, mini, appbar([
      { icon: 'headphones', label: 'se aude acum', run: () => S.book ? openCur() : toast('Nicio carte pornită încă.') },
      { icon: 'search', label: 'caută', run: () => { pv.querySelector('.pv-pages').go(2); setTimeout(() => inp.focus(), 450); } },
      { icon: 'moon', label: 'somn', run: () => S.book ? sheetSleep() : toast('Pornește mai întâi o carte.') },
    ]));
    renderListen(); updMini();
    st.renderListen = renderListen;
  },
  show(el, st) {
    el.classList.remove('ac-hid');
    if (st.renderListen) st.renderListen();
    loadSrv();
  },
  hide(el) { el.classList.add('ac-hid'); if (S.book) persist(true); },
  kill() {
    if (S.book) { persist(true); saveSrv(true); au.pause(); au.removeAttribute('src'); au.load(); S.book = null; S.playing = false; setSleep(null); notifyUi(); }
  },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const all = list(), r = all.find(x => !x.done) || all[0];
    const mine = !!(r && S.book && S.book.id === r.id);
    const playing = mine && S.playing;
    const key = r ? [r.id, r.ch, Math.round(fraction(r) * 100), playing, L.size].join('|') : 'none|' + L.size;
    if (L._k === key) return;
    L._k = key;
    if (!r) {
      L.front.replaceChildren(h('div', { class: 'mid' }, 'audiocărți'), h('div', { class: 'small' }, 'cărți ascultate, gratis'));
      L.hasBack = false; L.tile.classList.remove('flip');
      return;
    }
    const toggleW = e => {
      e.stopPropagation(); vibrate(15);
      if (S.book && S.book.id === r.id) toggle();
      else getBook({ id: r.id, title: r.title, author: r.author }).then(b => loadBook(b, { ch: r.ch || 0, pos: r.pos || 0, autoplay: true })).catch(() => toast('Cartea nu răspunde acum.'));
    };
    const backW = e => { e.stopPropagation(); vibrate(10); if (S.book && S.book.id === r.id) skip(-30); else toast('Pornește cartea întâi.'); };
    const bPlay = h('button', { class: 'acb-wb', 'aria-label': playing ? 'pauză' : 'continuă', onclick: toggleW, html: ic(playing ? 'pause' : 'play', '') });
    const bBack = h('button', { class: 'acb-wb', 'aria-label': 'înapoi 30 de secunde', onclick: backW, html: jumpSvg(-1) });
    const pct = Math.round(fraction(r) * 100);
    const info = h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: '28px 10px 26px', background: 'linear-gradient(transparent,rgba(0,0,0,.85))' } },
      h('div', { class: 'small clip', style: { WebkitLineClamp: 2 } }, r.title),
      h('div', { class: 'bar', style: { margin: '6px 0 0', height: '4px' } }, h('i', { style: { width: pct + '%' } })));
    const btns = h('div', { style: { position: 'absolute', right: '8px', top: '8px', display: 'flex', gap: '6px' } }, ...(L.size === 'w' ? [bBack, bPlay] : [bPlay]));
    L.front.replaceChildren(h('div', { class: 'photo', style: { backgroundImage: `url(${coverUrl(r.id)})`, backgroundColor: colorOf(r.id) } }), info, btns);
    L.back.replaceChildren(h('div', { class: 'small' }, playing ? 'se aude acum' : 'continuă'), h('div', { class: 'mid clip' }, r.title), h('div', { class: 'small' }, `capitolul ${(r.ch || 0) + 1} · ${pct}% · ${fmtLeft(leftSecs(r))}`));
    L.hasBack = true;
  },
});

loadSrv();
})();
