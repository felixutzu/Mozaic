'use strict';
// Voce — notiță vocală (înregistrare → transcriere → rezumat + sarcini în agendă), citește cu voce (Piper), transcrie audio/video (whisper.cpp), text din poze și PDF (tesseract), audiocărți.
// Expune: window.mzSpeak(text), window.mzOcr(path), window.mzTranscribe(path), window.mzVoceJob(jobId, titlu), window.mzVoceText(titlu, text, opts)
(() => {

Object.assign(P, {
  wave: P.wave || '<path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4M21 12h0"/>',
  speak: P.speak || '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  textdoc: P.textdoc || '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 12h8M8 15h8M8 18h5"/>',
  copy: P.copy || '<rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/>',
  search: P.search || '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  folder: P.folder || '<path d="M3 6h7l2 2h9v11H3z"/>',
  x: P.x || '<path d="M5 5l14 14M19 5L5 19"/>',
});

const enc = encodeURIComponent;
const SAVE_DIR = '/Documents/Voce/';
const MEDIA_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|wma|amr|mp4|m4v|mkv|webm|mov|avi|3gp)$/i;
const IMG_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif)$/i;
const DOC_RE = /\.(txt|md|epub|pdf|html?|rtf)$/i;
const OCR_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif|pdf)$/i;
const fmtDur = s => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? `${m} min ${s % 60 ? s % 60 + ' s' : ''}` : s + ' s'; };
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'acum' : s < 3600 ? Math.round(s / 60) + ' min' : s < 86400 ? Math.round(s / 3600) + ' h' : Math.round(s / 86400) + ' z'; };
const bn = p => p.split('/').pop();
const KIND = { ocr: ['textdoc', 'text din poză', '#00a300'], transcribe: ['mic', 'transcriere', '#a20025'], book: ['headphones', 'audiocarte', '#6a00ff'], model: ['down', 'descărcare', '#1ba1e2'] };

document.head.append(h('style', {}, `
.vc-wrap { width: 100%; max-width: 760px; margin: 0 auto; padding: 4px 14px 96px; box-sizing: border-box; }
.vc-hero { position: relative; display: flex; align-items: center; gap: 16px; padding: 16px; margin-bottom: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--vc, var(--accent)) 38%, #000), #0a0a0a 85%); overflow: hidden; }
.vc-hero .ic { width: 38px; height: 38px; flex: none; color: #fff; }
.vc-hero b { display: block; font-weight: 300; font-size: 22px; }
.vc-hero span { color: rgba(255,255,255,.7); font-size: 14px; }
.vc-eq { display: flex; align-items: flex-end; gap: 3px; height: 34px; margin-left: auto; flex: none; }
.vc-eq i { display: block; width: 4px; height: 100%; background: var(--vc, var(--accent)); transform-origin: bottom; transform: scaleY(.15); animation: vcIdle 3s ease-in-out infinite alternate; }
@keyframes vcIdle { to { transform: scaleY(.3) } }
.vc-eq.on i { animation-name: vcEq; animation: vcEq .9s ease-in-out infinite alternate; }
.vc-eq i:nth-child(2n) { animation-duration: .7s; animation-delay: -.3s } .vc-eq i:nth-child(3n) { animation-duration: 1.1s; animation-delay: -.6s } .vc-eq i:nth-child(5n) { animation-duration: .6s }
@keyframes vcEq { to { transform: scaleY(1) } }
.vc-ta { width: 100%; min-height: 150px; box-sizing: border-box; resize: vertical; font-size: 16px; line-height: 1.45; }
.vc-row { display: flex; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
.vc-row .btn { min-height: 46px; flex: 1 1 140px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.vc-row .btn svg { width: 20px; height: 20px; }
.vc-seg { display: flex; gap: 2px; margin: 8px 0; }
.vc-seg button { flex: 1; min-height: 46px; background: var(--panel); color: var(--sub); border: 0; font: inherit; font-size: 15px; transition: background .2s, color .2s; }
.vc-seg button.on { background: var(--accent); color: #fff; }
.vc-lbl { color: var(--sub); font-size: 13px; text-transform: uppercase; letter-spacing: 1px; margin: 16px 0 4px; }
.vc-drop { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 84px; padding: 14px 16px; box-sizing: border-box; background: var(--panel); border: 0; color: var(--fg); font: inherit; text-align: left; cursor: pointer; transition: transform .15s, background .2s; }
.vc-drop:active { transform: scale(.98); }
.vc-drop .ic { width: 34px; height: 34px; flex: none; color: var(--vc, var(--accent)); }
.vc-drop b { display: block; font-weight: 300; font-size: 19px; }
.vc-drop span { color: var(--sub); font-size: 13px; }
.vc-job { position: relative; background: var(--panel); padding: 12px 14px; margin-bottom: 8px; overflow: hidden; }
.vc-job .t { display: flex; align-items: center; gap: 10px; }
.vc-job .t .ic { width: 22px; height: 22px; flex: none; color: var(--jc); }
.vc-job .t b { font-weight: 400; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vc-job .t em { font-style: normal; color: var(--sub); font-size: 12px; flex: none; }
.vc-job .m { color: var(--sub); font-size: 13px; margin-top: 4px; min-height: 17px; }
.vc-job.error .m { color: #e51400; }
.vc-bar { height: 4px; background: rgba(255,255,255,.1); margin-top: 8px; overflow: hidden; }
.vc-bar i { display: block; height: 100%; width: 100%; background: var(--jc, var(--accent)); transform-origin: left; transform: scaleX(0); transition: transform .5s cubic-bezier(.2,.8,.2,1); }
.vc-job.running .vc-bar i::after { content: ''; display: block; height: 100%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); animation: vcSh 1.2s linear infinite; }
@keyframes vcSh { from { transform: translateX(-100%) } to { transform: translateX(100%) } }
.vc-job .a { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
.vc-job .a button { min-height: 40px; padding: 0 14px; background: rgba(255,255,255,.1); color: var(--fg); border: 0; font: inherit; font-size: 14px; }
.vc-job .a button.acc { background: var(--accent); }
.vc-mod { display: flex; align-items: center; gap: 10px; padding: 8px 0; min-height: 46px; }
.vc-mod .tx { flex: 1; min-width: 0; } .vc-mod .tx small { display: block; color: var(--sub); }
.vc-mod button { min-height: 40px; padding: 0 14px; border: 0; background: var(--accent); color: #fff; font: inherit; }
.vc-ok { color: #60a917; }
/* vizualizator text */
.vc-view { display: flex; flex-direction: column; background: var(--bg); }
.vc-view .vh { padding: 14px 16px 6px; }
.vc-view .vh b { font-weight: 200; font-size: 26px; display: block; }
.vc-view .vs { display: flex; gap: 6px; padding: 6px 16px; align-items: center; }
.vc-view .vs input { flex: 1; min-height: 44px; box-sizing: border-box; }
.vc-view .vs button { width: 44px; height: 44px; border: 0; background: var(--panel); color: var(--fg); font-size: 18px; }
.vc-view .vs small { color: var(--sub); min-width: 46px; text-align: center; }
.vc-view .vb { flex: 1; overflow-y: auto; padding: 8px 16px 20px; white-space: pre-wrap; line-height: 1.55; font-size: 16px; user-select: text; -webkit-user-select: text; }
.vc-view .vb mark { background: color-mix(in srgb, var(--accent) 55%, transparent); color: inherit; }
.vc-view .vb mark.cur { background: var(--accent); color: #fff; }
.vc-view .vf { display: flex; gap: 8px; padding: 10px 16px 18px; flex-wrap: wrap; }
.vc-view .vf .btn { flex: 1 1 100px; min-height: 46px; }
.vc-pick { max-height: 52vh; overflow-y: auto; margin: 6px -4px; }
.vc-pick .item { min-height: 48px; }
.vc-bc { color: var(--sub); font-size: 13px; padding: 2px 4px 6px; word-break: break-all; }
.vc-rec { margin-top: 18px; } .vc-rec .item { min-height: 56px; }
.vc-est { font-size: 13px; color: var(--sub); min-height: 20px; display: flex; justify-content: space-between; gap: 10px; }
.tile .vc-wb { flex: none; min-width: 40px; height: 40px; background: rgba(255,255,255,.2); color: #fff; display: flex; gap: 6px; align-items: center; justify-content: center; padding: 0 12px; font-size: 14px; transition: transform .12s; }
.tile .vc-wb:active { transform: scale(.9); } .tile .vc-wb svg { width: 20px; height: 20px; }
.tile .vc-pb { height: 5px; background: rgba(255,255,255,.25); } .tile .vc-pb i { display: block; height: 100%; background: #fff; transition: width .6s; }
.vc-tile-eq { position: absolute; left: 10px; bottom: 10px; display: flex; align-items: flex-end; gap: 3px; height: 40px; }
.vc-tile-eq i { display: block; width: 5px; height: 100%; background: rgba(255,255,255,.85); transform-origin: bottom; animation: vcEq 1s ease-in-out infinite alternate; }
.vc-tile-eq i:nth-child(2n) { animation-duration: .75s; animation-delay: -.3s } .vc-tile-eq i:nth-child(3n) { animation-duration: 1.2s; animation-delay: -.7s }
@media (prefers-reduced-motion: reduce) { .vc-eq.on i, .vc-tile-eq i, .vc-job.running .vc-bar i::after { animation: none } }
`));

const cv = (el, k, v) => { el.style.setProperty(k, v); return el; };
const eqBars = n => Array.from({ length: n }, () => h('i'));

// ---------- stare comună ----------
const S = { st: null, jobs: [], models: {}, poll: 0, active: 0, listeners: new Set() };
async function refresh() {
  try {
    const r = await api('/voce/status');
    S.jobs = r.jobs; S.models = r.models; S.active = r.queue; S.err = null;
  } catch (e) { S.err = e.message; }
  try { S.notite = (await api('/voce/notite')).notite; } catch { /* server vechi */ }
  S.listeners.forEach(f => { try { f(); } catch { /* ecran închis */ } });
}
function pollLoop() {
  clearTimeout(S.poll);
  const busy = S.jobs.some(j => j.status === 'running' || j.status === 'queued') || (S.notite || []).some(n => n.stare === 'transcriere' || n.stare === 'analiza');
  S.poll = setTimeout(async () => { if (S.visible || S.watching) await refresh(); if (S.visible || S.watching || busy) pollLoop(); else S.poll = 0; }, busy ? 1200 : 5000);
}
function ensurePoll() { if (!S.poll) { refresh().then(pollLoop); } }

// ---------- selector de fișier ----------
function pickFile({ title, re, startKey = 'voce_dir', upload = true, accept = '' }) {
  return dialog((box, close) => {
    let dir = prefs[startKey] || '/';
    const list = h('div', { class: 'vc-pick' });
    const bc = h('div', { class: 'vc-bc' });
    const up = h('input', { type: 'file', accept, style: { display: 'none' } });
    up.onchange = async () => {
      const f = up.files[0]; if (!f) return;
      toast('încarc ' + f.name + '…', 60000);
      try { await api('/file?path=' + enc(SAVE_DIR + f.name), { method: 'PUT', body: f }); close(SAVE_DIR + f.name); }
      catch (e) { toast(e.message); }
    };
    async function go(d) {
      dir = d; list.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      bc.textContent = d;
      try {
        const r = await api('/ls?path=' + enc(d));
        list.replaceChildren();
        if (d !== '/') list.append(h('div', { class: 'item', onclick: () => go(d.replace(/\/[^/]+\/?$/, '') || '/') }, h('div', { class: 'sq', html: ic('folder', 'ic') }), h('div', { class: 'tx' }, h('div', { class: 't1' }, '..'), h('div', { class: 't2' }, 'un nivel mai sus'))));
        const items = r.items.filter(i => i.dir || re.test(i.name));
        for (const i of items) {
          const p = (d.endsWith('/') ? d : d + '/') + i.name;
          list.append(h('div', { class: 'item', onclick: () => { if (i.dir) go(p); else { prefs[startKey] = d; savePrefs(); close(p); } } },
            h('div', { class: 'sq', html: ic(i.dir ? 'folder' : 'file', 'ic') }),
            h('div', { class: 'tx' }, h('div', { class: 't1' }, i.name), h('div', { class: 't2' }, i.dir ? 'dosar' : size(i.size)))));
        }
        if (!items.length) list.append(h('div', { class: 'sub', style: { padding: '14px 4px' } }, 'Nu sunt fișiere potrivite aici.'));
        anim.stagger(list);
      } catch (e) { list.replaceChildren(h('div', { class: 'sub', style: { padding: '14px 4px' } }, e.message, ' '), h('button', { class: 'btn', onclick: () => go('/') }, 'la rădăcină')); }
    }
    box.append(h('h3', {}, title), bc, list, up, h('div', { class: 'row' },
      upload ? h('button', { class: 'btn acc', onclick: () => up.click() }, 'de pe telefon') : null,
      h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    go(dir);
  });
}

// ---------- vizualizator de text (copiază, salvează, caută, ascultă) ----------
const plain = s => { let o = ''; for (const c of s) { const n = c.normalize('NFD').replace(/[̀-ͯ]/g, ''); o += (n[0] || c).toLowerCase(); } return o; };
function showText(title, text, { savePath = null } = {}) {
  return layer((el, close) => {
    el.classList.add('vc-view');
    const body = h('div', { class: 'vb' });
    const q = h('input', { class: 'field', placeholder: 'caută în text', type: 'search', enterkeyhint: 'search' });
    const cnt = h('small', {}, '');
    let marks = [], cur = -1;
    const norm = plain(text);
    function render(term) {
      body.replaceChildren(); marks = []; cur = -1;
      const t = plain(term.trim());
      if (!t) { body.textContent = text; cnt.textContent = ''; return; }
      let i = 0, k;
      while ((k = norm.indexOf(t, i)) >= 0) {
        body.append(text.slice(i, k)); const m = h('mark', {}, text.slice(k, k + t.length)); body.append(m); marks.push(m); i = k + t.length;
        if (marks.length > 3000) break;
      }
      body.append(text.slice(i));
      cnt.textContent = marks.length ? `1/${marks.length}` : '0';
      if (marks.length) step(1);
    }
    function step(d) {
      if (!marks.length) return;
      marks[cur]?.classList.remove('cur');
      cur = (cur + d + marks.length) % marks.length;
      marks[cur].classList.add('cur'); marks[cur].scrollIntoView({ block: 'center', behavior: 'smooth' });
      cnt.textContent = `${cur + 1}/${marks.length}`;
    }
    let tm = 0;
    q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => render(q.value), 200); };
    q.onkeydown = e => { if (e.key === 'Enter') step(e.shiftKey ? -1 : 1); };
    body.textContent = text || '(nu s-a găsit text)';
    const words = text.split(/\s+/).filter(Boolean).length;
    el.append(
      h('div', { class: 'vh' }, h('div', { class: 'app-name' }, 'text'), h('b', {}, title), h('span', { class: 'sub' }, `${words} cuvinte`)),
      h('div', { class: 'vs' }, q, h('button', { 'aria-label': 'anterior', onclick: () => step(-1) }, '‹'), cnt, h('button', { 'aria-label': 'următor', onclick: () => step(1) }, '›')),
      body,
      h('div', { class: 'vf' },
        h('button', { class: 'btn acc', onclick: async () => { try { await navigator.clipboard.writeText(text); } catch { const r = document.createRange(); r.selectNodeContents(body); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); } toast('copiat'); } }, 'copiază'),
        h('button', { class: 'btn', onclick: async () => {
          let p = savePath;
          if (!p) { let n = await ask('Salvează ca .txt', (title || 'text').replace(/\.[^.]+$/, ''), 'salvează'); if (!n) return; p = SAVE_DIR + n.replace(/\.txt$/i, '') + '.txt'; }
          try { await api('/file?path=' + enc(p), { method: 'PUT', body: text }); toast('salvat: ' + p); } catch (e) { toast(e.message); }
        } }, 'salvează .txt'),
        h('button', { class: 'btn', onclick: () => window.mzSpeak(text.slice(0, 6000)) }, 'ascultă'),
        h('button', { class: 'btn', onclick: () => { window.mzSpeak.stop(); close(); } }, 'închide')));
  });
}
window.mzVoceText = showText;

// ---------- urmărire job (dialog cu progres, apoi rezultat) ----------
async function getJob(id) { return api('/voce/job?id=' + enc(id)); }
function watchJob(id, title, { onDone, silent } = {}) {
  S.watching = (S.watching || 0) + 1; ensurePoll();
  return new Promise((resolve, reject) => {
    let box, bar, msg, closed = false;
    const finish = () => { S.watching = Math.max(0, S.watching - 1); };
    const ui = silent ? null : dialog((b, close) => {
      box = b; bar = h('i'); msg = h('div', { class: 'sub' }, 'în coadă…');
      b.append(h('h3', {}, title), h('div', { class: 'vc-bar', style: { height: '6px', marginBottom: '8px' } }, bar), msg,
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { closed = true; close(null); toast('continuă în fundal (vezi „joburi”)'); } }, 'în fundal'),
          h('button', { class: 'btn', onclick: async () => { try { await api('/voce/cancel', { json: { id } }); } catch { /* nimic */ } } }, 'anulează')));
      b._close = close;
    });
    if (ui) ui.then(() => { closed = true; });
    const tick = async () => {
      let j;
      try { j = await getJob(id); } catch (e) { finish(); box?._close?.(null); return reject(e); }
      if (bar) { bar.style.transform = `scaleX(${Math.max(0.02, j.progress || 0)})`; msg.textContent = j.msg || ''; }
      if (j.status === 'done') { finish(); box?._close?.(null); onDone?.(j); return resolve(j); }
      if (j.status === 'error') { finish(); box?._close?.(null); return reject(new Error(j.msg || 'eroare')); }
      setTimeout(tick, 900);
    };
    tick();
  });
}
window.mzVoceJob = (id, title, o) => watchJob(id, title, o);

const startJob = async (route, body) => { const r = await api(route, { json: body }); await refresh(); return r.job; };

async function doOcr(spec, title) {
  try {
    const id = await startJob('/voce/ocr', spec);
    const j = await watchJob(id, title || 'Citesc textul…');
    refresh();
    showText(spec.path ? bn(spec.path) : 'text din scanare', j.text || '', { savePath: spec.path ? spec.path.replace(/\.[^./]+$/, '') + '.txt' : null });
  } catch (e) { if (e.message !== 'anulat') toast(e.message); }
}
window.mzOcr = async path => {
  const id = await startJob('/voce/ocr', { path });
  const j = await watchJob(id, 'Text din ' + bn(path), { silent: true });
  return j.text || '';
};

async function chooseQuality() {
  const have = S.models.small?.ok;
  return new Promise(res => {
    sheet('Calitatea transcrierii', [
      { label: 'mai bună (recomandat, ~1× durata)' + (have ? '' : ' – se descarcă ~190 MB o dată'), run: () => res('small') },
      { label: 'rapidă (~0,5× durata, mai multe greșeli)', run: () => res('base') },
    ]);
    // dacă sheet-ul e închis fără alegere, nu blocăm
    setTimeout(() => res(null), 60000);
  });
}
async function doTranscribe(path, { quality, lang } = {}) {
  try {
    if (!quality) quality = prefs.voce_q || (await chooseQuality());
    if (!quality) return;
    const id = await startJob('/voce/transcribe', { path, quality, lang: lang || prefs.voce_lang || 'ro' });
    const j = await watchJob(id, 'Transcriu ' + bn(path));
    refresh();
    notify('Transcriere gata', bn(path));
    showText(bn(path), j.text || '', { savePath: j.out?.[0] });
  } catch (e) { if (e.message !== 'anulat') toast(e.message); }
}
window.mzTranscribe = path => doTranscribe(path);

// ---------- mzSpeak (Piper cu rezervă speechSynthesis) ----------
(() => {
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  let audio = null, gen = 0, urls = [];
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  function chunks(t, max = 420) {
    const out = [];
    for (const para of String(t).split(/\n{2,}/)) {
      const sents = clean(para).match(/[^.!?…]+[.!?…]+["”»)]*\s*|[^.!?…]+$/g) || [];
      let cur = '';
      for (const s of sents) { if ((cur + s).length > max && cur) { out.push(cur); cur = ''; } cur += s; }
      if (clean(cur)) out.push(cur);
    }
    return out.filter(c => /[\p{L}\p{N}]/u.test(c));
  }
  function stop() {
    gen++;
    if (audio) { audio.pause(); audio.removeAttribute('src'); }
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    try { speechSynthesis.cancel(); } catch { /* nimic */ }
    S.speaking = false; document.querySelectorAll('.vc-eq').forEach(e => e.classList.remove('on'));
  }
  async function fetchChunk(t) {
    const r = await fetch('/api/voce/speak', { method: 'POST', headers: { 'x-mozaic': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error || 'eroare'), { status: r.status }); }
    const u = URL.createObjectURL(await r.blob()); urls.push(u); return u;
  }
  function fallback(t, my) {
    return new Promise(res => {
      if (!('speechSynthesis' in window)) { toast('Acest browser nu poate citi cu voce.'); return res(); }
      const u = new SpeechSynthesisUtterance(t); u.lang = 'ro-RO';
      u.onend = u.onerror = () => res();
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
  }
  window.mzSpeak = async function mzSpeak(text) {
    stop();
    const my = gen;
    const cs = chunks(text);
    if (!cs.length) return;
    if (!audio) audio = new Audio();
    audio.src = SILENT; audio.play().catch(() => {}); // deblochează redarea în gestul utilizatorului
    S.speaking = true; document.querySelectorAll('.vc-eq').forEach(e => e.classList.add('on'));
    let next = fetchChunk(cs[0]);
    try {
      for (let i = 0; i < cs.length; i++) {
        let u;
        try { u = await next; } catch (e) {
          if (my !== gen) return;
          if (e.status === 503) { toast('Descarc vocea Piper (prima dată). Între timp citește vocea telefonului.'); refresh(); ensurePoll(); }
          else toast('Serverul nu a răspuns; folosesc vocea telefonului.');
          await fallback(cs.slice(i).join(' '), my); break;
        }
        if (my !== gen) return;
        if (i + 1 < cs.length) next = fetchChunk(cs[i + 1]);
        audio.src = u; audio.playbackRate = prefs.voce_rate || 1;
        await new Promise(res => { audio.onended = audio.onerror = res; audio.play().catch(res); });
        if (my !== gen) return;
      }
    } finally { if (my === gen) { S.speaking = false; document.querySelectorAll('.vc-eq').forEach(e => e.classList.remove('on')); } }
  };
  window.mzSpeak.stop = stop;
})();

// ---------- pagini ----------
function pageRead(st) {
  const ta = h('textarea', { class: 'field vc-ta', placeholder: 'Scrie sau lipește aici textul pe care vrei să-l asculți…', spellcheck: 'false' });
  st.ta = ta;
  const eq = h('div', { class: 'vc-eq' }, eqBars(14)); st.eq = eq;
  const info = h('div', { class: 'sub', style: { minHeight: '20px' } });
  let loadedPath = null;
  async function loadFile() {
    const p = await pickFile({ title: 'alege un text', re: DOC_RE, accept: '.txt,.md,.epub,.pdf,.html' });
    if (!p) return;
    info.textContent = 'citesc fișierul…';
    try {
      const r = await api('/voce/text', { json: { path: p } });
      ta.value = r.text; loadedPath = p;
      info.textContent = `${bn(p)} · ${r.chapters.length} ${r.chapters.length === 1 ? 'capitol' : 'capitole'}${r.text.length >= 400000 ? ' (previzualizare; audiocartea îl citește întreg)' : ''}`;
      anim.pop(info);
    } catch (e) { info.textContent = ''; toast(e.message); }
  }
  async function book() {
    const text = ta.value.trim();
    if (!loadedPath && !text) return anim.shake(ta), toast('Scrie un text sau alege un fișier.');
    const name = await ask('Numele audiocărții', loadedPath ? bn(loadedPath).replace(/\.[^.]+$/, '') : 'Text citit', 'creează');
    if (!name) return;
    try {
      const id = await startJob('/voce/audiobook', loadedPath && ta.value === st.loadedText ? { path: loadedPath, name } : { text, name });
      toast('Audiocartea se face în fundal. Urmărește la „joburi”.'); st.pv?.go(4); ensurePoll();
      watchJob(id, 'Audiocarte', { silent: true }).then(j => { notify('Audiocarte gata', j.msg); refresh(); }).catch(() => {});
    } catch (e) { toast(e.message); }
  }
  const est = h('div', { class: 'vc-est' }, h('span', {}, ''), h('span', {}, ''));
  const updEst = () => {
    const n = ta.value.trim().length; const r = prefs.voce_rate || 1;
    est.firstChild.textContent = n ? `${n.toLocaleString('ro-RO')} caractere` : '';
    est.lastChild.textContent = n ? `≈ ${fmtDur(n / 15 / r)} de ascultat` : '';
  };
  ta.addEventListener('input', updEst);
  const rates = [0.8, 1, 1.25, 1.5];
  const segR = seg(['lent', 'normal', 'repede', 'foarte repede'], Math.max(0, rates.indexOf(prefs.voce_rate || 1)), i => { prefs.voce_rate = rates[i]; savePrefs(); updEst(); });
  const pasteBtn = h('button', { class: 'btn', onclick: async () => {
    try { const t = await navigator.clipboard.readText(); if (!t.trim()) return toast('Clipboardul e gol.'); ta.value = t; updEst(); anim.pop(ta); }
    catch { toast('Nu pot citi clipboardul — lipește textul cu apăsare lungă în câmp.'); }
  } }, h('span', { html: ic('copy', 'ic') }), 'lipește');
  const origLoad = loadFile;
  loadFile = async () => { await origLoad(); st.loadedText = ta.value; updEst(); };
  st.updEst = updEst;
  const speakBtn = h('button', { class: 'btn acc', onclick: () => { if (S.speaking) { window.mzSpeak.stop(); return; } const t = ta.value.trim(); if (!t) { anim.shake(ta); return toast('Nu e nimic de citit.'); } window.mzSpeak(t); } }, h('span', { html: ic('speak', 'ic') }), 'ascultă');
  const hero = cv(h('div', { class: 'vc-hero' }, h('span', { html: ic('speak', 'ic') }), h('div', {}, h('b', {}, 'citește cu voce'), h('span', {}, 'voce românească naturală, pe serverul tău')), eq), '--vc', '#6a00ff');
  return h('div', { class: 'vc-wrap' },
    hero,
    ta, est, info,
    h('div', { class: 'vc-lbl' }, 'viteza citirii'), segR,
    h('div', { class: 'vc-row' }, speakBtn, pasteBtn,
      h('button', { class: 'btn', onclick: () => loadFile() }, h('span', { html: ic('folder', 'ic') }), 'alege fișier'),
      h('button', { class: 'btn', onclick: book }, h('span', { html: ic('headphones', 'ic') }), 'fă audiocarte')),
    h('div', { class: 'sub' }, 'Acceptă .txt, .md, .epub, .pdf. Audiocărțile apar în /Cărți/Audio (mp3, pe capitole dacă e lung) și pot fi redate din Audiocărți sau Muzică. Prima folosire descarcă vocea (~63 MB).'));
}

function recentBox(kind) {
  const box = h('div', { class: 'vc-rec' });
  let sig = '';
  const upd = () => {
    const l = S.jobs.filter(j => j.kind === kind && j.status === 'done' && j.hasText).slice(0, 5);
    const g = l.map(j => j.id).join();
    if (g === sig) return; sig = g;
    box.replaceChildren(...(l.length ? [h('div', { class: 'vc-lbl' }, 'rezultate recente'), ...l.map(j => h('button', { class: 'item', style: { width: '100%', textAlign: 'left' }, onclick: async () => { const f = await getJob(j.id); showText(j.title.replace(/^[^:]+:\s*/, ''), f.text || '', { savePath: j.out?.find(o => /\.txt$/i.test(o)) }); } },
      h('span', { class: 'sq', html: ic(KIND[kind][0], '') }), h('div', { class: 'tx' }, h('div', { class: 't1' }, j.title.replace(/^[^:]+:\s*/, '')), h('div', { class: 't2' }, 'atinge ca să vezi textul' + (j.t ? ' · ' + ago(j.t) : ''))))) ] : []));
    if (l.length) anim.stagger(box);
  };
  S.listeners.add(upd); upd(); return box;
}
function filePage({ color, icon, title, sub, btn, onPick, extra, kind }) {
  return cv(h('div', { class: 'vc-wrap' },
    h('div', { class: 'vc-hero' }, h('span', { html: ic(icon, 'ic') }), h('div', {}, h('b', {}, title), h('span', {}, sub))),
    extra || null,
    h('button', { class: 'vc-drop', onclick: onPick }, h('span', { html: ic('folder', 'ic') }), h('div', {}, h('b', {}, btn), h('span', {}, 'din fișierele tale sau de pe telefon'))),
    kind ? recentBox(kind) : null), '--vc', color);
}

function pageTranscribe(st) {
  if (!prefs.voce_q) prefs.voce_q = 'small';
  const segQ = seg(['mai bună', 'rapidă'], prefs.voce_q === 'base' ? 1 : 0, i => { prefs.voce_q = i ? 'base' : 'small'; savePrefs(); });
  const segL = seg(['română', 'automat'], prefs.voce_lang === 'auto' ? 1 : 0, i => { prefs.voce_lang = i ? 'auto' : 'ro'; savePrefs(); });
  return filePage({
    kind: 'transcribe', color: '#a20025', icon: 'mic', title: 'transcrie', sub: 'din orice audio sau video → text și subtitrări',
    btn: 'alege audio sau video',
    extra: h('div', {}, h('div', { class: 'vc-lbl' }, 'calitate'), segQ, h('div', { class: 'vc-lbl' }, 'limbă'), segL,
      h('div', { class: 'sub', style: { margin: '6px 0 14px' } }, '„Mai bună” înțelege mult mai bine româna (aprox. cât durata audio); „rapidă” e de ~2 ori mai iute. Rezultatul (.txt și .srt) apare lângă fișier.')),
    onPick: async () => { const p = await pickFile({ title: 'alege audio sau video', re: MEDIA_RE, accept: 'audio/*,video/*' }); if (p) doTranscribe(p, { quality: prefs.voce_q, lang: prefs.voce_lang || 'ro' }); },
  });
}
function seg(labels, on, change) {
  const bs = labels.map((l, i) => h('button', { class: i === on ? 'on' : '', onclick: () => { bs.forEach((b, k) => b.classList.toggle('on', k === i)); change(i); } }, l));
  return h('div', { class: 'vc-seg' }, bs);
}
function pageOcr(st) {
  let pdf = false;
  const tg = h('div', { class: 'set-row', style: { minHeight: '48px', cursor: 'pointer' }, onclick: () => { pdf = !pdf; sw.classList.toggle('on', pdf); } }, h('div', { class: 'tx', style: { flex: 1 } }, 'creează și PDF căutabil', h('div', { class: 'sub', style: { fontSize: '12px' } }, 'doar pentru PDF/imagine din fișiere')), (() => { return (st.sw = h('div', { class: 'toggle' }, h('i'))); })());
  const sw = st.sw;
  return filePage({
    kind: 'ocr', color: '#00a300', icon: 'textdoc', title: 'text din poză', sub: 'imagini și PDF-uri scanate → text copiabil',
    btn: 'alege poză sau PDF', extra: h('div', { style: { margin: '4px 0 14px' } }, tg),
    onPick: async () => { const p = await pickFile({ title: 'alege poză sau PDF', re: OCR_RE, accept: 'image/*,application/pdf' }); if (p) doOcr({ path: p, pdf, save: true }, 'Citesc textul din ' + bn(p)); },
  });
}

function pageJobs(st) {
  const box = h('div', {});
  const mods = h('div', {});
  const list = h('div', {});
  const cards = new Map();
  function renderModels() {
    mods.replaceChildren();
    const ms = S.models;
    for (const k of ['piper', 'base', 'small']) {
      const m = ms[k]; if (!m) continue;
      mods.append(h('div', { class: 'vc-mod' }, h('div', { class: 'tx' }, m.label, h('small', {}, `~${m.mb} MB · se descarcă o singură dată`)),
        m.ok ? h('span', { class: 'vc-ok' }, 'gata') : h('button', { onclick: async () => { try { await api('/voce/model', { json: { name: k } }); refresh(); ensurePoll(); } catch (e) { toast(e.message); } } }, 'descarcă')));
    }
  }
  function card(j) {
    const [icn, lbl, col] = KIND[j.kind] || KIND.ocr;
    const bar = h('i'), msg = h('div', { class: 'm' }), acts = h('div', { class: 'a' });
    const el = cv(h('div', { class: 'vc-job' }), '--jc', col);
    el.append(h('div', { class: 't' }, h('span', { html: ic(icn, 'ic') }), h('b', {}, j.title), h('em', {}, ago(j.t))), msg, h('div', { class: 'vc-bar' }, bar), acts);
    return { el, bar, msg, acts, sig: '' };
  }
  function upd() {
    renderModels();
    const seen = new Set();
    for (const j of S.jobs) {
      seen.add(j.id);
      let c = cards.get(j.id);
      if (!c) { c = card(j); cards.set(j.id, c); anim.pop(c.el); }
      c.el.className = 'vc-job ' + j.status;
      c.bar.style.transform = `scaleX(${j.status === 'done' ? 1 : Math.max(0.02, j.progress || 0)})`;
      c.msg.textContent = j.status === 'queued' ? 'în coadă…' : j.msg || '';
      const sig = j.status + (j.out || []).length;
      if (sig !== c.sig) {
        c.sig = sig; c.acts.replaceChildren();
        if (j.status === 'running' || j.status === 'queued') c.acts.append(h('button', { onclick: () => api('/voce/cancel', { json: { id: j.id } }).then(refresh) }, 'anulează'));
        if (j.status === 'done') {
          if (j.hasText) c.acts.append(h('button', { class: 'acc', onclick: async () => { const f = await getJob(j.id); showText(j.title.replace(/^[^:]+:\s*/, ''), f.text || '', { savePath: j.out?.find(o => /\.txt$/i.test(o)) }); } }, 'arată textul'));
          for (const o of (j.out || []).filter(o => /\.(mp3|pdf)$/i.test(o)).slice(0, 2)) c.acts.append(h('button', { onclick: () => openFile(o, { name: bn(o) }) }, bn(o).length > 22 ? 'deschide ' + bn(o).slice(0, 18) + '…' : 'deschide ' + bn(o)));
          if (j.dir) c.acts.append(h('button', { onclick: () => openApp('fisiere', j.dir) }, 'deschide dosarul'));
        }
      }
    }
    for (const [id, c] of cards) if (!seen.has(id)) { c.el.remove(); cards.delete(id); }
    // ordinea: cele din server (cele mai noi primele)
    S.jobs.forEach(j => list.append(cards.get(j.id).el));
    empty.style.display = S.jobs.length ? 'none' : '';
  }
  const empty = emptyState({ icon: 'clock', title: 'niciun job încă', text: 'Transcrierile, textele din poze și audiocărțile apar aici, cu progres. Rulează câte unul odată, ca telefonul și serverul să rămână fluide.', color: '#a20025' });
  box.append(h('div', { class: 'vc-wrap' }, h('div', { class: 'vc-lbl', style: { marginTop: '0' } }, 'modele'), mods, h('div', { class: 'vc-lbl' }, 'istoric'), list, empty,
    h('div', { class: 'vc-row' }, h('button', { class: 'btn', onclick: async () => { await api('/voce/clear', { json: {} }); cards.forEach(c => c.el.remove()); cards.clear(); refresh(); } }, 'șterge istoricul'))));
  S.listeners.add(upd);
  st.updJobs = upd;
  return box;
}

// ---------- notiță vocală ----------
const REC_TIPURI = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const fmtT = s => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const ZIUA = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const STARE_N = { transcriere: 'se transcrie…', analiza: 'se rezumă…', gata: 'gata', eroare: 'eroare' };

function notitaDetaliu(id0) {
  return layer((el, close) => {
    el.classList.add('vc-view');
    const cap = h('div', { class: 'vh', style: { paddingTop: '44px' } }), corp = h('div', { class: 'vb', style: { whiteSpace: 'normal' } }), pie = h('div', { class: 'vf' });
    el.append(cap, corp, pie);
    let n = null, gone = false, audio = null, sig = '';
    const bife = new Set();
    const opreste = () => { if (audio) { audio.pause(); audio = null; } };
    async function incarca() {
      try { n = await api('/voce/notita?id=' + enc(id0)); } catch (e) { toast(e.message); return; }
      const s = n.stare + (n.sarcini || []).length + (n.adaugate || 0) + (n.titlu || '');
      if (s === sig) return; sig = s; desen();
    }
    function desen() {
      cap.replaceChildren(h('div', { class: 'app-name' }, 'notiță vocală'), h('b', {}, n.titlu || 'Notiță'),
        h('span', { class: 'sub' }, `${ZIUA(n.t)} · ${fmtDur(n.durata)} · ${STARE_N[n.stare] || n.stare}`));
      const c = [];
      if (n.stare === 'eroare') c.push(h('p', { style: { color: '#e51400' } }, n.msg || 'a eșuat'));
      else if (n.stare !== 'gata') c.push(h('p', { class: 'sub' }, n.stare === 'transcriere' ? 'Se transcrie pe server, poate dura cât durează înregistrarea sau mai puțin. Poți închide, te anunț când e gata.' : 'Se face rezumatul…'));
      if (n.msg && n.stare === 'gata') c.push(h('p', { class: 'sub' }, 'Rezumatul automat nu a mers (' + n.msg + '); transcrierea e salvată.'));
      if (n.rezumat) c.push(h('div', { class: 'vc-lbl', style: { marginTop: 0 } }, 'rezumat'), h('p', { style: { margin: '4px 0 8px' } }, n.rezumat));
      if (n.sarcini && n.sarcini.length) {
        c.push(h('div', { class: 'vc-lbl' }, 'sarcini'));
        n.sarcini.forEach((t, i) => {
          if (!bife.has('i' + i) && !t.adaugat && !bife.has('x' + i)) bife.add('i' + i);
          const on = bife.has('i' + i);
          const ck = h('div', { class: 'toggle' + (on ? ' on' : ''), style: { flex: 'none' } }, h('i'));
          const when = [t.termen ? t.termen.split('-').reverse().join('.') : '', t.ora || ''].filter(Boolean).join(' ');
          const rand = h('div', { class: 'set-row', style: { minHeight: '52px', cursor: t.adaugat ? 'default' : 'pointer', opacity: t.adaugat ? .7 : 1 }, onclick: () => {
            if (t.adaugat) return;
            if (bife.has('i' + i)) { bife.delete('i' + i); bife.add('x' + i); } else { bife.delete('x' + i); bife.add('i' + i); }
            ck.classList.toggle('on', bife.has('i' + i));
          } }, h('div', { class: 'tx', style: { flex: 1 } }, t.text, when ? h('div', { class: 'sub', style: { fontSize: '12px' } }, when) : null), t.adaugat ? h('span', { class: 'vc-ok' }, 'în agendă') : ck);
          c.push(rand);
        });
        if (n.sarcini.some(t => !t.adaugat)) c.push(h('div', { class: 'vc-row' }, h('button', { class: 'btn acc', onclick: async () => {
          const alese = n.sarcini.map((_, i) => i).filter(i => bife.has('i' + i) && !n.sarcini[i].adaugat);
          if (!alese.length) return toast('Nicio sarcină bifată.');
          try { const r = await api('/voce/notita/sarcini', { json: { id: n.id, alese } }); toast(r.adaugate + (r.adaugate === 1 ? ' sarcină adăugată' : ' sarcini adăugate') + ' în agendă'); sig = ''; await incarca(); } catch (e) { toast(e.message); }
        } }, 'adaugă în agendă')));
      }
      if (n.transcriere) c.push(h('div', { class: 'vc-lbl' }, 'transcriere'), h('p', { style: { whiteSpace: 'pre-wrap', userSelect: 'text', WebkitUserSelect: 'text' } }, n.transcriere));
      corp.replaceChildren(...c);
      pie.replaceChildren(
        h('button', { class: 'btn acc', onclick: e => {
          if (audio) { opreste(); e.currentTarget.textContent = 'redă'; return; }
          audio = new Audio(fileUrl(n.fisier)); audio.onended = () => { audio = null; e.currentTarget.textContent = 'redă'; };
          audio.play().catch(() => toast('Nu pot reda înregistrarea.')); e.currentTarget.textContent = 'oprește';
        } }, 'redă'),
        n.transcriere ? h('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(n.transcriere); toast('copiat'); } catch { toast('Nu pot copia.'); } } }, 'copiază') : null,
        h('button', { class: 'btn', onclick: async () => {
          if (!await confirmBox('Șterge notița', 'Audio și fișierul .md merg la coș.', 'șterge')) return;
          try { await api('/voce/notita/sterge', { json: { id: n.id } }); toast('șters'); opreste(); gone = true; close(); refresh(); } catch (e) { toast(e.message); }
        } }, 'șterge'),
        h('button', { class: 'btn', onclick: () => { opreste(); close(); } }, 'închide'));
    }
    (async function bucla() { await incarca(); while (!gone && el.isConnected) { await new Promise(r => setTimeout(r, n && (n.stare === 'transcriere' || n.stare === 'analiza') ? 2000 : 6000)); if (!gone && el.isConnected && n && (n.stare === 'transcriere' || n.stare === 'analiza')) await incarca(); else if (n && n.stare !== 'transcriere' && n.stare !== 'analiza') break; } })();
  });
}

function pageNotita(st) {
  let rec = null; // { mr, chunks, stream, ctx, t0, timer, tip }
  const timp = h('div', { style: { fontSize: '34px', fontWeight: 200, fontVariantNumeric: 'tabular-nums', textAlign: 'center' } }, '0:00');
  const nivel = h('i', { style: { display: 'block', height: '100%', width: '100%', background: 'var(--vc)', transformOrigin: 'left', transform: 'scaleX(0)' } });
  const bara = h('div', { style: { height: '8px', background: 'rgba(255,255,255,.12)', margin: '10px 0 14px', overflow: 'hidden' } }, nivel);
  const panou = h('div', { style: { display: 'none' } }, timp, bara,
    h('div', { class: 'vc-row' },
      h('button', { class: 'btn acc', onclick: () => opreste(true) }, 'gata'),
      h('button', { class: 'btn', onclick: () => opreste(false) }, 'anulează')));
  const mare = h('button', { class: 'vc-drop', style: { minHeight: '104px', marginTop: '14px' }, onclick: () => porneste() },
    h('span', { html: ic('mic', 'ic') }), h('div', {}, h('b', {}, 'notiță vocală'), h('span', {}, 'vorbești, iar eu o transcriu, o rezum și îți scot sarcinile')));
  const fisier = h('input', { type: 'file', accept: 'audio/*,video/mp4', style: { display: 'none' } });
  fisier.onchange = () => { const f = fisier.files[0]; fisier.value = ''; if (f) trimite(f, f.name); };
  const alege = h('button', { class: 'btn', style: { minHeight: '46px' }, onclick: () => fisier.click() }, h('span', { html: ic('folder', 'ic') }), 'alege fișier audio');
  const auto = prefs.voce_nauto !== false;
  const segA = seg(['adaugă sarcinile în agendă', 'doar le propune'], auto ? 0 : 1, i => { prefs.voce_nauto = i === 0; savePrefs(); });
  const lista = h('div', { class: 'vc-rec' });

  async function trimite(blob, nume) {
    toast('trimit notița…', 60000);
    try {
      const r = await api('/voce/notita?automat=' + (prefs.voce_nauto === false ? 0 : 1) + (nume ? '&nume=' + enc(nume) : ''), { method: 'POST', body: blob });
      toast('se transcrie…'); await refresh(); ensurePoll();
      if (r.id) notitaDetaliu(r.id);
    } catch (e) { toast(e.message); }
  }
  async function porneste() {
    if (rec) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast('Telefonul nu permite înregistrarea aici; folosește „alege fișier audio”.');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { return toast('Nu am voie la microfon.'); }
    const tip = REC_TIPURI.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, tip ? { mimeType: tip } : {});
    rec = { mr, stream, chunks: [], t0: Date.now(), tip: mr.mimeType || tip || 'audio/webm' };
    mr.ondataavailable = e => { if (e.data && e.data.size) rec && rec.chunks.push(e.data); };
    try { // nivel: o singură bară, actualizată de ~8 ori pe secundă
      const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser(); an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an); rec.ac = ac; const buf = new Uint8Array(an.fftSize);
      rec.nv = setInterval(() => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); nivel.style.transform = `scaleX(${Math.min(1, m / 70).toFixed(2)})`; }, 120);
    } catch { /* fără indicator de nivel */ }
    rec.timer = setInterval(() => { const s = (Date.now() - rec.t0) / 1000; timp.textContent = fmtT(s); if (s > 1500) opreste(true); }, 250);
    mr.start(1000);
    timp.textContent = '0:00'; mare.style.display = 'none'; alege.style.display = 'none'; panou.style.display = '';
    vibrate?.();
  }
  function opreste(trimiteIa) {
    const r = rec; if (!r) return; rec = null;
    clearInterval(r.timer); clearInterval(r.nv); nivel.style.transform = 'scaleX(0)';
    r.mr.onstop = () => {
      r.stream.getTracks().forEach(t => t.stop()); try { r.ac?.close(); } catch { /* nimic */ }
      const blob = new Blob(r.chunks, { type: r.tip });
      if (trimiteIa) { if (blob.size < 1500) toast('Înregistrarea e prea scurtă.'); else trimite(blob, ''); }
    };
    try { r.mr.state !== 'inactive' ? r.mr.stop() : r.mr.onstop(); } catch { r.mr.onstop(); }
    panou.style.display = 'none'; mare.style.display = ''; alege.style.display = '';
  }
  function upd() {
    const l = S.notite || [];
    const sig = l.map(n => n.id + n.stare + n.titlu).join();
    if (sig === lista._sig) return; lista._sig = sig;
    lista.replaceChildren(...(l.length ? [h('div', { class: 'vc-lbl' }, 'ultimele notițe'), ...l.slice(0, 12).map(n => h('button', { class: 'item', style: { width: '100%', textAlign: 'left' }, onclick: () => notitaDetaliu(n.id) },
      h('span', { class: 'sq', html: ic(n.stare === 'gata' ? 'mic' : 'clock', '') }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, n.titlu), h('div', { class: 't2' }, `${ZIUA(n.t)} · ${fmtDur(n.durata)} · ${STARE_N[n.stare] || n.stare}${n.stare === 'gata' && n.sarcini?.length ? ' · ' + n.sarcini.length + ' sarcini' : ''}`))))] : []));
  }
  S.listeners.add(upd); upd();
  st.stopRec = () => opreste(false);
  return cv(h('div', { class: 'vc-wrap' }, mare, panou, h('div', { class: 'vc-row', style: { margin: '10px 0 0' } }, alege), fisier, h('div', { class: 'vc-lbl' }, 'sarcinile din notiță'), segA, lista), '--vc', '#e51400');
}

register({
  id: 'voce', name: 'Voce', icon: 'wave', color: '#6a00ff',
  build(el, st) {
    S.st = st;
    const pg = [
      { title: 'notiță', el: pageNotita(st) },
      { title: 'citește', el: pageRead(st) },
      { title: 'transcrie', el: pageTranscribe(st) },
      { title: 'text din poză', el: pageOcr(st) },
      { title: 'joburi', el: pageJobs(st), onShow: refresh },
    ];
    const pv = pivot('VOCE', pg);
    st.pv = pv.querySelector('.pv-pages');
    el.append(pv);
    for (const p of el.querySelectorAll('.pv-page')) { p.style.overflowY = 'auto'; }
  },
  show(el, st, arg) {
    S.visible = true; ensurePoll(); refresh();
    if (arg && typeof arg === 'object') {
      if (arg.read && st.ta) { st.ta.value = arg.read; st.pv?.go(1); }
      if (arg.transcribe) doTranscribe(arg.transcribe, {});
      if (arg.ocr) doOcr({ path: arg.ocr, save: true });
    }
  },
  hide() { S.visible = false; S.st?.stopRec?.(); },
  kill() { S.visible = false; window.mzSpeak.stop(); },
  live(L) {
    const act = S.jobs.filter(j => j.status === 'running' || j.status === 'queued');
    const N = act.length;
    const last = S.jobs.find(j => j.status === 'done');
    L.tile.querySelector('.badge').textContent = N || '';
    L.hasBack = false;
    if (!S.listeners.size) refresh();
    if (L.size === 's') { L.front.querySelector('.vc-tile-eq')?.remove(); return; }
    const run = act.find(j => j.status === 'running') || act[0];
    const clipBtn = h('button', { class: 'vc-wb', style: { flex: 1 }, onclick: async e => {
      e.stopPropagation(); vibrate?.();
      if (S.speaking) { window.mzSpeak.stop(); return; }
      let t = ''; try { t = await navigator.clipboard.readText(); } catch { /* nu e permis */ }
      if (!t.trim()) { openApp('voce'); return toast('Copiază un text, apoi apasă din nou.'); }
      toast('citesc din clipboard…'); window.mzSpeak(t);
    } }, h('span', { html: ic(S.speaking ? 'x' : 'speak', '') }), S.speaking ? 'oprește' : L.size === 'w' ? 'citește clipboardul' : 'citește');
    const trBtn = L.size === 'w' ? h('button', { class: 'vc-wb', onclick: e => { e.stopPropagation(); vibrate?.(); openApp('voce', {}); setTimeout(() => S.st?.pv?.go?.(2), 400); } }, h('span', { html: ic('mic', '') }), 'transcrie') : null;
    L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, padding: '10px 10px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch', textAlign: 'left' } },
      h('div', {}, h('div', { class: 'small' }, run ? 'lucrez acum' + (N > 1 ? ' · +' + (N - 1) + ' în coadă' : '') : last ? 'ultimul rezultat' : 'voce'),
        h('div', { class: 'mid clip', style: { WebkitLineClamp: 2 } }, run ? run.title : last ? last.title : 'citește, transcrie, text din poze'),
        run ? h('div', { class: 'vc-pb', style: { marginTop: '6px' } }, h('i', { style: { width: Math.round((run.progress || 0) * 100) + '%' } })) : null),
      h('div', { style: { display: 'flex', gap: '6px' } }, clipBtn, trBtn)));
  },
});

})();
