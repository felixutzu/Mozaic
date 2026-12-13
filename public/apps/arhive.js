'use strict';
// Arhive: răsfoire .zip/.7z/.rar/.tar/.tgz, comprimare în .zip, cititor de benzi desenate (.cbz/.cbr) și unelte PDF (pdf-lib local).
(() => {

const enc = encodeURIComponent;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const E = (tag, cls, ...kids) => h(tag, { class: cls }, ...kids);
const ARC_RE = /\.(zip|7z|rar|tar|tar\.gz|tgz|tar\.bz2|tbz2?|tar\.xz|txz)$/i;
const CBX_RE = /\.(cbz|cbr)$/i;
const PDF_RE = /\.pdf$/i;
const IMG_RE = /\.(jpe?g|png|gif|webp|bmp|avif)$/i;
const dirOf = p => p.replace(/\/[^/]+\/?$/, '') || '/';
const natural = new Intl.Collator('ro', { numeric: true, sensitivity: 'base' });

P.ar_arch = P.ar_arch || '<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>';
P.ar_zip = P.ar_zip || '<path d="M5 3h14v18H5z"/><path d="M11 3v2h2V3M11 7h2v2h-2M11 11h2v2h-2M10 15h4v4h-4z"/>';
P.ar_pdf = P.ar_pdf || '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 17v-5h2a1.5 1.5 0 0 1 0 3H8M13 17v-5M13 12h2.5M13 14.5h2"/>';
P.ar_merge = P.ar_merge || '<path d="M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9zM7 10v2h10v-2M12 12v2"/>';
P.ar_cut = P.ar_cut || '<path d="M4 5h16v6H4zM4 15h6v4H4zM14 15h6v4h-6z" stroke-dasharray="2 2"/><path d="M4 12.5h16"/>';
P.ar_del = P.ar_del || '<path d="M5 3h10l4 4v14H5z"/><path d="M9 13h6"/>';
P.ar_rot = P.ar_rot || '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5"/>';
P.ar_rotl = P.ar_rotl || '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>';
P.ar_photo = P.ar_photo || '<rect x="3" y="6" width="14" height="14"/><path d="M7 6V4h14v14h-4M6 17l3-4 2.5 3 2-2 2.5 3"/>';
P.ar_comic = P.ar_comic || '<path d="M3 4h18v13h-8l-4 4v-4H3z"/><path d="M7 9h10M7 12.5h6"/>';
P.ar_unzip = P.ar_unzip || '<path d="M3 5h18v4H3zM5 9v11h14V9M12 12v5M9.5 14.5L12 17l2.5-2.5"/>';
P.ar_dbl = P.ar_dbl || '<rect x="3" y="5" width="8" height="14"/><rect x="13" y="5" width="8" height="14"/>';
P.ar_sgl = P.ar_sgl || '<rect x="7" y="5" width="10" height="14"/>';
P.ar_rtl = P.ar_rtl || '<path d="M20 12H5M10 7l-5 5 5 5"/>';
P.ar_up = P.ar_up || '<path d="M6 15l6-6 6 6"/>';
P.ar_dn = P.ar_dn || '<path d="M6 9l6 6 6-6"/>';
P.ar_ok = P.ar_ok || '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
P.ar_x = P.ar_x || '<path d="M6 6l12 12M18 6L6 18"/>';

// =====================================================================
// CSS
// =====================================================================
document.head.append(h('style', {}, `
.ar-top { z-index: 10; }
.ar-note { font-size: 13px; line-height: 1.4; margin-top: 16px; color: var(--sub); }
.ar-wrap { max-width: 760px; margin: 0 auto; width: 100%; }
.ar-hero { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; margin-top: 4px; }
.ar-card { position: relative; overflow: hidden; text-align: left; padding: 16px 16px 14px; min-height: 120px; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px; background: var(--accent); color: #fff; transition: transform .12s; }
.ar-card:active { transform: scale(.97); }
.ar-card.alt { background: #3b2a5e; }
.ar-card.c3 { background: #0e6a5c; }
.ar-card.c4 { background: #8c4a12; }
.ar-card.c5 { background: #1f4f8f; }
.ar-card.c6 { background: #7b1f3d; }
.ar-card .ar-bg { position: absolute; right: -14px; top: -10px; opacity: .22; pointer-events: none; }
.ar-card .ar-bg svg { width: 112px; height: 112px; stroke-width: 1.1; }
.ar-card .t1 { font-size: 24px; font-weight: 300; position: relative; text-transform: lowercase; }
.ar-card .t2 { font-size: 13px; opacity: .85; position: relative; line-height: 1.3; }
.ar-h4 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--sub); margin: 22px 0 6px; }
.ar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.ar-grid .ar-card { min-height: 108px; padding: 12px; }
.ar-grid .ar-card .t1 { font-size: 19px; }
.ar-ck { flex: none; width: 44px; height: 44px; display: grid; place-items: center; }
.ar-ck i { width: 26px; height: 26px; border: 2px solid var(--sub); border-radius: 50%; display: grid; place-items: center; font: normal 700 13px/1 inherit; color: transparent; transition: background .15s, border-color .15s, transform .15s; }
.ar-ck.on i { background: var(--accent); border-color: var(--accent); color: #fff; transform: scale(1.06); }
.ar-ck svg { width: 15px; height: 15px; stroke: #fff; stroke-width: 2.4; }
.ar-bar { flex: none; display: flex; gap: 10px; padding: 10px 16px 12px; background: var(--panel); align-items: center; }
.ar-bar .btn { flex: 1; min-height: 46px; }
.ar-bar .info { flex: 1.2; font-size: 14px; color: var(--sub); }
.ar-selbar { position: sticky; bottom: 0; display: flex; align-items: center; gap: 10px; padding: 8px 12px; margin-top: 10px; background: var(--accent); color: #fff; z-index: 3; animation: fxPop .2s backwards; }
.ar-selbar span { flex: 1; font-size: 15px; } .ar-selbar button { min-height: 44px; padding: 0 14px; background: rgba(255,255,255,.22); color: #fff; font-size: 14px; }
.ar-selbar button:active { background: rgba(255,255,255,.4); }
.ar-find { display: flex; flex-direction: column; }
.ar-pc { margin-left: 8px; font-variant-numeric: tabular-nums; opacity: .85; }
.tile .ar-wb { flex: none; min-width: 40px; height: 40px; background: rgba(255,255,255,.2); color: #fff; display: flex; gap: 6px; align-items: center; justify-content: center; padding: 0 12px; font-size: 14px; transition: transform .12s; }
.tile .ar-wb:active { transform: scale(.9); } .tile .ar-wb svg { width: 20px; height: 20px; }
.ar-ex { flex: none; width: 44px; height: 44px; display: grid; place-items: center; color: var(--accent); }
.ar-ex svg { width: 22px; height: 22px; }
.ar-ex:active { opacity: .5; }
.ar-sum { display: flex; flex-direction: column; align-items: stretch; gap: 8px; margin: 4px 0 12px; }
.ar-sum .btn { min-height: 48px; }
.ar-sum .tx { font-size: 14px; color: var(--sub); flex: 1; }
.ar-rows .item { width: 100%; }
.ar-rows .item .sq svg { width: 22px; height: 22px; }
.ar-pv { background: #000 !important; }
.ar-pv .st { flex: 1; min-height: 0; overflow: auto; display: grid; place-items: center; padding: 8px; }
.ar-pv img { max-width: 100%; max-height: 100%; object-fit: contain; }
.ar-pv pre { margin: 0; align-self: start; justify-self: stretch; white-space: pre-wrap; word-break: break-word; font: 14px/1.45 ui-monospace, Menlo, Consolas, monospace; color: var(--fg); padding: 52px 8px 8px; }
.ar-pv .tp { position: absolute; top: 0; left: 0; right: 0; padding: 30px 14px 10px; display: flex; gap: 8px; align-items: center; background: linear-gradient(#000c, #0000); z-index: 2; }
.ar-pv .tp .nm { flex: 1; min-width: 0; font-size: 16px; font-weight: 300; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* ordine */
.ar-ord { display: flex; align-items: center; gap: 6px; padding: 6px 0; border-bottom: 1px solid var(--line, #ffffff18); }
.ar-ord .n { flex: none; width: 26px; text-align: center; color: var(--accent); font-size: 20px; font-weight: 300; }
.ar-ord .th { flex: none; width: 46px; height: 46px; background: var(--panel); display: grid; place-items: center; overflow: hidden; }
.ar-ord .th img { width: 100%; height: 100%; object-fit: cover; }
.ar-ord .th svg { width: 24px; height: 24px; }
.ar-ord .tx { flex: 1; min-width: 0; padding-left: 6px; }
.ar-ord .t1 { font-size: 17px; font-weight: 300; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ar-ord .t2 { font-size: 12px; color: var(--sub); }
.ar-ord .round { width: 40px; height: 40px; flex: none; }
.ar-ord .round svg { width: 18px; height: 18px; }
.ar-ord .round:disabled { opacity: .25; }
/* pagini PDF */
.ar-pgs { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; }
.ar-pg { position: relative; text-align: center; padding: 0; }
.ar-pg .im { position: relative; aspect-ratio: 3 / 4; background: #1b1b1b; overflow: hidden; display: grid; place-items: center; outline: 2px solid transparent; outline-offset: -2px; transition: outline-color .12s; }
.ar-pg .im img { max-width: 100%; max-height: 100%; background: #fff; transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.ar-pg.on .im { outline-color: var(--accent); }
.ar-pg .nb { font-size: 12px; color: var(--sub); margin-top: 3px; }
.ar-pg .ck { position: absolute; top: 5px; right: 5px; width: 24px; height: 24px; border-radius: 50%; border: 2px solid #fff; background: #0008; display: grid; place-items: center; transition: transform .15s; }
.ar-pg .ck svg { width: 14px; height: 14px; stroke: #fff; stroke-width: 2.6; opacity: 0; }
.ar-pg.on .ck { background: var(--accent); border-color: var(--accent); transform: scale(1.1); }
.ar-pg.on .ck svg { opacity: 1; }
.ar-pg .rb { position: absolute; left: 4px; top: 4px; font-size: 11px; background: var(--accent); color: #fff; padding: 1px 5px; }
.ar-tools { display: flex; gap: 8px; flex-wrap: wrap; margin: 2px 0 12px; }
.ar-tools .btn { min-height: 44px; padding: 0 14px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
/* cititor BD */
.ar-cm { background: #000 !important; color: #fff; user-select: none; -webkit-user-select: none; }
.ar-cm .stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.ar-cm .sp { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; will-change: transform; transform-origin: 50% 50%; }
.ar-cm .sp img { flex: 0 1 auto; max-width: 100%; max-height: 100%; object-fit: contain; -webkit-user-drag: none; pointer-events: none; opacity: 0; transition: opacity .2s; }
.ar-cm .sp.dbl img { max-width: 50%; }
.ar-cm .sp.rtl { flex-direction: row-reverse; }
.ar-cm .sp img.ld { opacity: 1; }
.ar-cm .ld-d { position: absolute; left: 0; right: 0; top: 50%; display: flex; justify-content: center; pointer-events: none; }
.ar-cm .err { position: absolute; left: 0; right: 0; top: 45%; text-align: center; padding: 0 30px; color: #ddd; z-index: 3; }
.ar-cm .tb, .ar-cm .bb { position: absolute; left: 0; right: 0; z-index: 4; display: flex; align-items: center; gap: 6px; padding: 8px 12px; transition: transform .25s cubic-bezier(.2,.8,.2,1), opacity .25s; }
.ar-cm .tb { top: 0; padding-top: 28px; background: linear-gradient(#000d, #0000); }
.ar-cm .bb { bottom: 0; padding-bottom: 14px; background: linear-gradient(#0000, #000d); }
.ar-cm.hide .tb { transform: translateY(-110%); opacity: 0; pointer-events: none; }
.ar-cm.hide .bb { transform: translateY(110%); opacity: 0; pointer-events: none; }
.ar-cm .tb .nm { flex: 1; min-width: 0; font-size: 17px; font-weight: 300; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ar-cm .round { width: 44px; height: 44px; flex: none; background: #ffffff1c; color: #fff; }
.ar-cm .round.pill { width: auto; border-radius: 22px; padding: 0 14px; font-size: 13px; }
.ar-cm .round.on { background: var(--accent); }
.ar-cm .round svg { width: 20px; height: 20px; }
.ar-cm .cnt { font-size: 14px; min-width: 64px; text-align: center; font-variant-numeric: tabular-nums; }
.ar-cm input[type=range] { flex: 1; min-width: 0; height: 44px; accent-color: var(--accent); background: transparent; }
.ar-cm .pgind { position: absolute; right: 10px; bottom: 6px; font-size: 12px; opacity: .55; z-index: 2; pointer-events: none; }
.ar-lv { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; }
.ar-lv .chips { display: flex; flex-direction: column; gap: 5px; align-items: center; }
.ar-lv .ch { font-size: 13px; letter-spacing: .1em; padding: 2px 10px; background: #fff3; animation: arlv .6s cubic-bezier(.2,.8,.2,1) both; }
@keyframes arlv { from { opacity: 0; transform: translateY(14px) scale(.9); } to { opacity: 1; transform: none; } }
`));

// =====================================================================
// utilitare
// =====================================================================
const aLayer = build => layer((el, close) => { el.classList.add('ar-top'); build(el, close); });
const fmtErr = e => (e && e.message) || 'eroare';
function recent(path, name) {
  const l = (prefs.arhiveRecent || []).filter(x => x.path !== path);
  l.unshift({ path, name, t: Date.now() }); prefs.arhiveRecent = l.slice(0, 6); savePrefs();
}
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('nu pot încărca ' + src)); document.head.append(s); });
async function pdfLib() {
  if (!window.PDFLib) await loadScript('vendor/pdflib/pdf-lib.min.js');
  return window.PDFLib;
}
function openPdf(path, name) {
  if (window.mzOpenPdf) return window.mzOpenPdf(path, name);
  return openFile(path, { name, size: 0, mime: 'application/pdf' });
}
function doneToast(msg, dir, open) {
  const t = toast('', 10000);
  t.style.pointerEvents = 'auto'; t.style.display = 'flex'; t.style.alignItems = 'center'; t.style.gap = '12px';
  t.append(E('span', '', msg), h('button', { class: 'btn', style: { marginLeft: 'auto', minHeight: '40px', padding: '0 14px', background: '#fff', color: '#000', flex: 'none' }, onclick: () => { t.remove(); open ? open() : openApp('fisiere', dir); } }, 'deschide'));
  try { sfx && sfx('ok'); } catch { /* fără sunet */ }
  return t;
}
async function runJob(label, route, body) {
  const t = toast('', 3600000);
  const pc = h('span', { class: 'ar-pc' }, '');
  t.append(label, pc, h('div', { class: 'prog' }, h('i')));
  let id;
  try { id = (await api('/arhive/' + route, { json: body })).id; } catch (e) { toast(fmtErr(e), 5000); throw e; }
  let fails = 0;
  for (;;) {
    await sleep(450);
    let j;
    try { j = await api('/arhive/job?id=' + id); fails = 0; } catch (e) { if (++fails > 8 || /nu mai există/.test(e.message)) { toast(fmtErr(e), 5000); throw e; } continue; }
    const bar = t.querySelector('i'); if (bar) bar.style.width = j.pct + '%';
    pc.textContent = j.pct > 0 && j.pct < 100 ? j.pct + '%' : '';
    if (j.state === 'done') { t.remove(); return j; }
    if (j.state === 'err') { toast(j.msg || 'n-a mers', 6000); throw new Error(j.msg); }
  }
}
async function names(dir) { try { return new Set((await api('/ls?path=' + enc(dir) + '&hidden=1')).items.map(i => i.name)); } catch { return new Set(); } }
async function uniqueName(dir, base, ext) {
  const s = await names(dir);
  base = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'fișier';
  let n = base + ext, i = 2;
  while (s.has(n)) n = `${base} ${i++}${ext}`;
  return n;
}
async function putBlob(path, blob) { await api('/file?path=' + enc(path), { method: 'PUT', body: blob }); }
const iconFor = n => IMG_RE.test(n) ? 'image' : /\.(mp3|m4a|ogg|wav|flac|opus)$/i.test(n) ? 'music' : /\.(mp4|webm|mkv|mov|avi)$/i.test(n) ? 'video' : PDF_RE.test(n) ? 'ar_pdf' : ARC_RE.test(n) || CBX_RE.test(n) ? 'ar_arch' : /\.(txt|md|json|csv|log|xml|html?|css|js|ya?ml|ini|conf|sh|py)$/i.test(n) ? 'note' : 'file';

// =====================================================================
// Alegere de fișiere / dosare din fișierele utilizatorului
// =====================================================================
function pickFiles({ title = 'alege', multi = true, dirs = false, filter = null, start = '/', verb = 'gata', hint = '' } = {}) {
  return new Promise(resolve => {
    let done = false;
    aLayer((el, close) => {
      const finish = v => { if (done) return; done = true; resolve(v); close(); };
      el._onclose = () => { if (!done) { done = true; resolve(null); } };
      const sel = new Map();
      let cwd = start;
      const head = appHead('ALEGE', title);
      const crumbs = E('div', 'crumbs');
      const list = E('div', 'ar-rows');
      const body = E('div', 'app-body', E('div', 'ar-wrap', hint ? E('div', 'sub', hint) : null, crumbs, list));
      const info = E('div', 'info');
      const ok = h('button', { class: 'btn acc', onclick: () => { if (!sel.size) { anim.shake(ok); return; } finish([...sel.values()]); } }, verb);
      const bar = E('div', 'ar-bar', info, h('button', { class: 'btn', onclick: () => finish(null) }, 'anulează'), ok);
      el.append(head.el, body, bar);
      const upd = () => { info.textContent = sel.size ? `${sel.size} ales${sel.size === 1 ? '' : 'e'}` : (multi ? 'atinge cercul ca să alegi' : 'atinge un fișier'); ok.style.opacity = sel.size ? 1 : .45; };
      const mark = (ck, key) => {
        const on = sel.has(key);
        ck.classList.toggle('on', on);
        ck.firstChild.textContent = on && multi ? [...sel.keys()].indexOf(key) + 1 : '';
        if (on && !multi) ck.firstChild.innerHTML = ic('ar_ok', '');
        else if (on) ck.firstChild.textContent = [...sel.keys()].indexOf(key) + 1;
      };
      const refreshMarks = () => list.querySelectorAll('[data-k]').forEach(b => mark(b.querySelector('.ar-ck'), b.dataset.k));
      async function load(p) {
        try {
          const r = await api('/ls?path=' + enc(p));
          cwd = r.path; head.title.textContent = cwd === '/' ? 'acasă' : baseName(cwd).toLowerCase();
          crumbs.replaceChildren(h('button', { onclick: () => load('/') }, 'acasă'));
          const parts = cwd.split('/').filter(Boolean);
          parts.forEach((part, i) => crumbs.append(' › ', h('button', { onclick: () => load('/' + parts.slice(0, i + 1).join('/')) }, part)));
          list.replaceChildren();
          const items = r.items.filter(it => it.dir || !filter || filter(it));
          if (!items.length) list.append(emptyState({ icon: 'folder', title: 'nimic de ales aici', text: 'Nu sunt fișiere potrivite în dosarul ăsta. Intră într-un alt dosar.', color: '#7a4cb0' }));
          if (cwd !== '/') list.append(h('button', { class: 'item', onclick: () => load(parentOf(cwd)) }, h('span', { class: 'sq alt', html: ic('up', '') }), E('span', 'tx', E('div', 't1', '..'), E('div', 't2', 'dosarul de deasupra'))));
          for (const it of items) {
            const full = joinPath(cwd, it.name), val = { path: full, name: it.name, dir: it.dir, size: it.size };
            const sq = h('span', { class: 'sq' + (it.dir ? '' : ' alt'), html: ic(it.dir ? 'folder' : iconFor(it.name), '') });
            if (!it.dir && IMG_RE.test(it.name) && it.size < 6e6) { sq.innerHTML = ''; sq.append(h('img', { src: fileUrl(full), loading: 'lazy', alt: '' })); }
            const canSel = it.dir ? dirs : true;
            const ck = h('span', { class: 'ar-ck' }, h('i'));
            const row = h('div', { class: 'item', style: { padding: '0 0 0 0' } });
            const main = h('button', { class: 'item', style: { flex: 1, minWidth: 0, margin: 0, width: 'auto' }, onclick: () => {
              if (it.dir) return load(full);
              toggle();
            } }, sq, E('span', 'tx', E('div', 't1', it.name), E('div', 't2', it.dir ? ago(it.mtime) : `${size(it.size)} · ${ago(it.mtime)}`)));
            const toggle = () => {
              if (!canSel) return;
              if (sel.has(full)) sel.delete(full);
              else { if (!multi) { if (!it.dir) return finish([val]); sel.clear(); } sel.set(full, val); }
              refreshMarks(); upd(); if (sel.has(full)) anim.pulse(ck);
            };
            row.style.display = 'flex'; row.style.alignItems = 'center'; row.style.minHeight = '0'; row.style.padding = '0'; row.style.background = 'none';
            row.dataset.k = canSel ? full : '';
            row.append(main);
            if (canSel && (multi || it.dir)) { ck.onclick = e => { e.stopPropagation(); toggle(); }; row.append(ck); }
            else ck.remove();
            if (!canSel || !row.contains(ck)) delete row.dataset.k;
            list.append(row);
          }
          refreshMarks(); anim.stagger(list); body.scrollTop = 0;
        } catch (e) { toast(fmtErr(e)); }
      }
      upd();
      load(start).then(() => { if (cwd === start && start !== '/' && !list.children.length) load('/'); });
    });
  });
}

// =====================================================================
// Răsfoitor de arhivă
// =====================================================================
function openArchive(path, name) {
  name = name || baseName(path);
  recent(path, name);
  aLayer((el, close) => {
    const head = appHead('ARHIVĂ', name.toLowerCase());
    const crumbs = E('div', 'crumbs');
    const sum = E('div', 'ar-sum');
    const list = E('div', 'ar-rows');
    const sf = h('input', { class: 'field', type: 'search', placeholder: 'caută în arhivă…', autocomplete: 'off', style: { margin: '0 0 8px', display: 'none' }, oninput: () => { filt = sf.value.trim().toLowerCase(); show(cwd); } });
    const selbar = h('div', { class: 'ar-selbar', style: { display: 'none' } });
    const body = E('div', 'app-body', E('div', 'ar-wrap', crumbs, sum, sf, list, selbar));
    let entries = null, cwd = '', total = 0, filt = '';
    const sel = new Set();
    const updSel = () => {
      selbar.style.display = sel.size ? '' : 'none';
      selbar.replaceChildren(h('span', {}, sel.size + (sel.size === 1 ? ' element selectat' : ' elemente selectate')),
        h('button', { onclick: extractSel }, 'extrage'), h('button', { onclick: () => { sel.clear(); show(cwd); updSel(); } }, 'anulează'));
    };
    const ck = key => {
      const b = h('button', { class: 'ar-ck' + (sel.has(key) ? ' on' : ''), 'aria-label': 'selectează', html: '<i>✓</i>', onclick: () => { sel.has(key) ? sel.delete(key) : sel.add(key); b.classList.toggle('on', sel.has(key)); updSel(); } });
      return b;
    };
    const extractSel = async () => {
      const keys = [...sel]; let out = null;
      try {
        for (let i = 0; i < keys.length; i++) out = (await runJob(`extrag ${i + 1} din ${keys.length}: ${baseName(keys[i])}…`, 'extract', { path, entry: keys[i] })).out;
        sel.clear(); updSel(); show(cwd);
        doneToast(keys.length === 1 ? 'extras în „' + baseName(out) + '”' : keys.length + ' elemente extrase în „' + baseName(out) + '”', out);
      } catch { /* mesajul e deja afișat */ }
    };
    const extractAll = async () => {
      try { const j = await runJob('dezarhivez ' + name + '…', 'extract', { path }); doneToast('dezarhivat în „' + baseName(j.out) + '”', j.out); } catch { /* mesajul e deja afișat */ }
    };
    const extractOne = async (e) => {
      try { const j = await runJob('extrag ' + baseName(e.path) + '…', 'extract', { path, entry: e.path }); doneToast('extras în „' + baseName(j.out) + '”', j.out); } catch { /* idem */ }
    };
    el.append(head.el, body, appbar([
      { icon: 'up', label: 'sus', run: () => { if (cwd) show(cwd.split('/').slice(0, -1).join('/')); else toast('ești la rădăcina arhivei'); } },
      { icon: 'ar_unzip', label: 'dezarhivează tot', run: extractAll },
      { icon: 'back', label: 'închide', run: close },
    ]));
    function view(dir) {
      const pre = dir ? dir + '/' : '', ds = new Map(), fs = [];
      for (const e of entries) {
        if (!e.path.startsWith(pre) || e.path === dir) continue;
        const rest = e.path.slice(pre.length), i = rest.indexOf('/');
        if (i < 0) { if (e.dir) { if (!ds.has(rest)) ds.set(rest, { n: 0, size: 0 }); } else fs.push(e); }
        else { const k = rest.slice(0, i); const d = ds.get(k) || { n: 0, size: 0 }; if (!e.dir) { d.n++; d.size += e.size; } ds.set(k, d); }
      }
      return { dirs: [...ds.entries()].sort((a, b) => natural.compare(a[0], b[0])), files: fs.sort((a, b) => natural.compare(a.path, b.path)) };
    }
    function show(dir) {
      cwd = dir;
      crumbs.replaceChildren(h('button', { onclick: () => show('') }, name));
      const parts = dir.split('/').filter(Boolean);
      parts.forEach((p, i) => crumbs.append(' › ', h('button', { onclick: () => show(parts.slice(0, i + 1).join('/')) }, p)));
      const v = filt ? { dirs: [], files: entries.filter(e => !e.dir && e.path.toLowerCase().includes(filt)).slice(0, 300) } : view(dir);
      list.replaceChildren();
      if (!v.dirs.length && !v.files.length) list.append(emptyState({ icon: filt ? 'search' : 'folder', title: filt ? 'nimic găsit' : 'dosar gol', text: filt ? 'Niciun fișier din arhivă nu conține „' + filt + '”.' : 'Nu e nimic aici.', color: '#7a4cb0' }));
      for (const [dn, d] of v.dirs) {
        const full = (dir ? dir + '/' : '') + dn;
        list.append((() => {
          const row = h('div', { style: { display: 'flex', alignItems: 'center' } }, ck(full),
            h('button', { class: 'item', style: { flex: 1, minWidth: 0, margin: 0, width: 'auto' }, onclick: () => show(full) },
              h('span', { class: 'sq', html: ic('folder', '') }), E('span', 'tx', E('div', 't1', dn), E('div', 't2', `${d.n} fișiere · ${size(d.size)}`))),
            h('button', { class: 'ar-ex', 'aria-label': 'extrage', html: ic('download', ''), onclick: () => extractOne({ path: full }) }));
          return row;
        })());
      }
      for (const f of v.files) {
        const fn = f.path.split('/').pop();
        list.append(h('div', { style: { display: 'flex', alignItems: 'center' } }, ck(f.path),
          h('button', { class: 'item', style: { flex: 1, minWidth: 0, margin: 0, width: 'auto' }, onclick: () => preview(f) },
            h('span', { class: 'sq alt', html: ic(iconFor(fn), '') }), E('span', 'tx', E('div', 't1', fn), E('div', 't2', size(f.size) + (filt ? ' · ' + dirOf(f.path) : '')))),
          h('button', { class: 'ar-ex', 'aria-label': 'extrage doar asta', html: ic('download', ''), onclick: () => extractOne(f) })));
      }
      anim.stagger(list); body.scrollTop = 0;
    }
    function preview(f) {
      const fn = f.path.split('/').pop(), url = '/api/arhive/file?path=' + enc(path) + '&entry=' + enc(f.path);
      const isImg = IMG_RE.test(fn), isTxt = /\.(txt|md|json|csv|log|xml|html?|css|js|ya?ml|ini|conf|sh|py)$/i.test(fn);
      if (!(isImg && f.size < 12e6) && !(isTxt && f.size < 600e3)) {
        return sheet(fn, [{ label: 'extrage doar asta', run: () => extractOne(f) }, ...((CBX_RE.test(fn) || PDF_RE.test(fn)) ? [] : [])]);
      }
      aLayer((pe, pclose) => {
        pe.classList.add('ar-pv');
        const st = E('div', 'st', anim.dots());
        pe.append(E('div', 'tp', E('div', 'nm', fn + ' · ' + size(f.size)),
          h('button', { class: 'round', 'aria-label': 'extrage', html: ic('download', ''), onclick: () => extractOne(f) }),
          h('button', { class: 'round', 'aria-label': 'închide', html: ic('ar_x', ''), onclick: pclose })), st);
        if (isImg) {
          const im = h('img', { alt: '', src: url, onload: () => { st.replaceChildren(im); anim.pop(im); }, onerror: () => st.replaceChildren(E('div', 'sub', 'Nu pot arăta imaginea.')) });
        } else {
          fetch(url).then(r => r.text()).then(t => st.replaceChildren(h('pre', {}, t.slice(0, 200000)))).catch(() => st.replaceChildren(E('div', 'sub', 'Nu pot citi fișierul.')));
        }
      });
    }
    // încărcarea listei
    list.append(h('div', { style: { padding: '30px 0', display: 'flex', justifyContent: 'center' } }, anim.dots()));
    api('/arhive/list?path=' + enc(path)).then(r => {
      entries = r.entries; total = r.total;
      if (r.unsafe) { list.replaceChildren(emptyState({ icon: 'lock', title: 'arhivă refuzată', text: 'Conține căi periculoase (cu „..” sau absolute). Nu o deschid ca să-ți protejez fișierele.', color: '#c0392b' })); return; }
      if (r.enc) { list.replaceChildren(emptyState({ icon: 'lock', title: 'arhivă cu parolă', text: 'Arhivele protejate cu parolă nu pot fi deschise aici.', color: '#c0392b' })); return; }
      if (r.tooBig) { list.replaceChildren(emptyState({ icon: 'info', title: 'prea mare', text: 'Conținutul depășește 4 GB, așa că nu o dezarhivez.', color: '#c0392b' })); return; }
      const bt = h('button', { class: 'btn acc', onclick: extractAll }, 'dezarhivează tot aici');
      sum.append(bt, E('div', 'tx', `${r.files} fișiere · ${size(total)} după dezarhivare\nîntr-un dosar nou, fără să suprascrie nimic`));
      sum.lastChild.style.whiteSpace = 'pre-line';
      if (r.files > 8) sf.style.display = '';
      show('');
    }).catch(e => {
      list.replaceChildren(emptyState({ icon: 'info', title: 'nu pot deschide arhiva', text: fmtErr(e), action: { label: 'încearcă din nou', run: () => { close(); setTimeout(() => openArchive(path, name), 300); } }, color: '#c0392b' }));
    });
  });
}

// =====================================================================
// Cititor de benzi desenate (.cbz / .cbr)
// =====================================================================
const CMK = 'arcm:';
const cmSet = () => { try { return JSON.parse(localStorage.getItem(CMK + 'set') || '{}'); } catch { return {}; } };
const cmPos = p => { try { return JSON.parse(localStorage.getItem(CMK + 'p:' + p) || 'null'); } catch { return null; } };
function openComic(path, name) {
  name = name || baseName(path);
  aLayer((el, close) => {
    el.classList.add('ar-cm');
    const set = Object.assign({ dbl: true, rtl: false }, cmSet());
    let pages = null, n = 0, i = 0;
    const stage = E('div', 'stage'), sp = E('div', 'sp');
    stage.append(sp);
    const nm = E('div', 'nm', noExt(name));
    const cnt = E('div', 'cnt', '…');
    const range = h('input', { type: 'range', min: 1, max: 1, value: 1, 'aria-label': 'pagina' });
    const bDbl = h('button', { class: 'round', 'aria-label': 'dublă pagină', onclick: () => { set.dbl = !set.dbl; saveSet(); layoutMode(); render(); } });
    const bRtl = h('button', { class: 'round pill', 'aria-label': 'manga: de la dreapta la stânga', onclick: () => { set.rtl = !set.rtl; saveSet(); layoutMode(); render(); toast(set.rtl ? 'manga: citești de la dreapta la stânga' : 'citești de la stânga la dreapta', 1600); } });
    bRtl.textContent = 'manga';
    const tb = E('div', 'tb', h('button', { class: 'round', 'aria-label': 'închide', html: ic('back', ''), onclick: close }), nm, bRtl, bDbl);
    const bb = E('div', 'bb', cnt, range);
    el.append(stage, tb, bb);
    const saveSet = () => localStorage.setItem(CMK + 'set', JSON.stringify(set));
    const wide = () => stage.clientWidth > stage.clientHeight * 1.15;
    let dblNow = false;
    function layoutMode() {
      dblNow = set.dbl && wide();
      bDbl.innerHTML = ic(set.dbl ? 'ar_dbl' : 'ar_sgl', ''); bDbl.classList.toggle('on', set.dbl);
      bRtl.classList.toggle('on', set.rtl);
      bDbl.style.display = wide() ? '' : 'none';
      range.style.direction = set.rtl ? 'rtl' : 'ltr';
      sp.classList.toggle('dbl', dblNow); sp.classList.toggle('rtl', set.rtl);
    }
    const spreadStart = k => dblNow ? (k === 0 ? 0 : (k % 2 ? k : k - 1)) : k;
    const nextOf = k => dblNow ? (k === 0 ? 1 : k + 2) : k + 1;
    const prevOf = k => dblNow ? (k <= 1 ? 0 : k - 2) : k - 1;
    const url = k => '/api/arhive/file?path=' + enc(path) + '&entry=' + enc(pages[k]);
    let z = { s: 1, x: 0, y: 0 };
    const applyZ = (anim_) => { sp.style.transition = anim_ ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none'; sp.style.transform = `translate3d(${z.x}px,${z.y}px,0) scale(${z.s})`; };
    const clampZ = () => {
      const mx = Math.max(0, (stage.clientWidth * z.s - stage.clientWidth) / 2), my = Math.max(0, (stage.clientHeight * z.s - stage.clientHeight) / 2);
      z.x = clamp(z.x, -mx, mx); z.y = clamp(z.y, -my, my);
    };
    function render(dirn) {
      if (!pages) return;
      layoutMode();
      i = clamp(spreadStart(i), 0, n - 1);
      const idx = dblNow && i + 1 < n && i !== 0 ? [i, i + 1] : [i];
      const imgs = idx.map(k => {
        const im = h('img', { alt: 'pagina ' + (k + 1), decoding: 'async', draggable: 'false' });
        im.onload = () => im.classList.add('ld');
        im.onerror = () => { if (!im.dataset.r) { im.dataset.r = 1; setTimeout(() => { im.src = url(k) + '&r=1'; }, 600); } else showErr(k); };
        im.src = url(k);
        return im;
      });
      sp.replaceChildren(...imgs);
      z = { s: 1, x: 0, y: 0 }; applyZ(false);
      el.querySelector('.err')?.remove();
      if (dirn) sp.animate([{ transform: `translateX(${dirn * 38}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const shown = idx.length === 2 ? `${idx[0] + 1}–${idx[1] + 1}` : `${i + 1}`;
      cnt.textContent = `${shown} / ${n}`; range.value = i + 1;
      localStorage.setItem(CMK + 'p:' + path, JSON.stringify({ i, n }));
      for (let k = i + 1; k <= i + 3 && k < n; k++) new Image().src = url(k);
    }
    function showErr(k) {
      el.querySelector('.err')?.remove();
      el.append(E('div', 'err', 'Pagina ' + (k + 1) + ' nu s-a putut încărca.', h('div', {}, h('button', { class: 'btn', style: { marginTop: '10px' }, onclick: () => render() }, 'încearcă din nou'))));
    }
    const go = (d, dirn) => {
      const t = d > 0 ? nextOf(i) : prevOf(i);
      if (t < 0 || t >= n) { anim.shake(sp); if (t >= n) toast('ai ajuns la capăt', 1400); return; }
      i = t; render(dirn || (d > 0 ? 1 : -1) * (set.rtl ? -1 : 1));
    };
    range.oninput = () => { cnt.textContent = range.value + ' / ' + n; };
    range.onchange = () => { i = +range.value - 1; render(); };
    // UI care se ascunde
    let uiT = 0;
    const ui = on => { el.classList.toggle('hide', !on); clearTimeout(uiT); if (on) uiT = setTimeout(() => ui(false), 4000); };
    // gesturi
    const ptrs = new Map(); let g = null, lastTap = { t: 0, x: 0, y: 0 }, tapT = 0, ptrMoved = false;
    const ctr = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const zoomAt = (cx, cy, s2) => { // cx,cy față de centrul scenei
      s2 = clamp(s2, 1, 6); const p = { x: (cx - z.x) / z.s, y: (cy - z.y) / z.s };
      z.x = cx - p.x * s2; z.y = cy - p.y * s2; z.s = s2; if (z.s < 1.02) z = { s: 1, x: 0, y: 0 }; clampZ();
    };
    stage.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) { g = { x0: e.clientX, y0: e.clientY, zx: z.x, zy: z.y, t: Date.now(), dx: 0 }; ptrMoved = false; }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], c = ctr(); g = { pinch: true, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: z.s, mx: (a.x + b.x) / 2 - c.x, my: (a.y + b.y) / 2 - c.y, zx: z.x, zy: z.y }; ptrMoved = true; clearTimeout(tapT); }
    });
    stage.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId) || !g) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (g.pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()], c = ctr(), d = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2 - c.x, my = (a.y + b.y) / 2 - c.y, s2 = clamp(g.s0 * d / g.d0, 1, 6);
        const px = (g.mx - g.zx) / g.s0, py = (g.my - g.zy) / g.s0;
        z.s = s2; z.x = mx - px * s2; z.y = my - py * s2; clampZ(); applyZ(false);
      } else if (ptrs.size === 1) {
        const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
        if (Math.hypot(dx, dy) > 8) ptrMoved = true;
        g.dx = dx;
        if (z.s > 1.02) { z.x = g.zx + dx; z.y = g.zy + dy; clampZ(); applyZ(false); }
        else if (ptrMoved) { sp.style.transition = 'none'; sp.style.transform = `translate3d(${dx * .85}px,0,0)`; }
      }
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (!g) return;
      if (g.pinch) { if (ptrs.size < 2) { g = null; if (z.s < 1.05) { z = { s: 1, x: 0, y: 0 }; applyZ(true); } } return; }
      const dx = g.dx, dt = Date.now() - g.t; g = null;
      if (z.s <= 1.02 && Math.abs(dx) > 55 && ptrMoved) { sp.style.transition = 'none'; sp.style.transform = ''; go(((dx < 0) !== set.rtl) ? 1 : -1); return; }
      if (z.s <= 1.02) { applyZ(true); }
      if (!ptrMoved && dt < 400) {
        const now = Date.now();
        if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
          clearTimeout(tapT); lastTap.t = 0;
          const c = ctr(); if (z.s > 1.05) z = { s: 1, x: 0, y: 0 }; else zoomAt(e.clientX - c.x, e.clientY - c.y, 2.6);
          applyZ(true); return;
        }
        lastTap = { t: now, x: e.clientX, y: e.clientY };
        const r = stage.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
        tapT = setTimeout(() => {
          if (z.s > 1.02) { ui(el.classList.contains('hide')); return; }
          if (fx < .3) go(set.rtl ? 1 : -1); else if (fx > .7) go(set.rtl ? -1 : 1); else ui(el.classList.contains('hide'));
        }, 240);
      }
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => {
      e.preventDefault();
      if (!e.ctrlKey && z.s <= 1.02 && Math.abs(e.deltaY) > 20) { go(e.deltaY > 0 ? 1 : -1); return; }
      const c = ctr(); zoomAt(e.clientX - c.x, e.clientY - c.y, z.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); applyZ(false);
    }, { passive: false });
    const key = e => {
      if (!el.isConnected) return;
      if (e.key === 'ArrowRight') go(set.rtl ? -1 : 1); else if (e.key === 'ArrowLeft') go(set.rtl ? 1 : -1);
      else if (e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1); } else if (e.key === 'PageUp') go(-1);
      else if (e.key === '+' || e.key === '=') { zoomAt(0, 0, z.s * 1.3); applyZ(true); } else if (e.key === '-') { zoomAt(0, 0, z.s / 1.3); applyZ(true); }
      else if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', key);
    const onResize = () => { if (pages) { const was = dblNow; layoutMode(); if (was !== dblNow) render(); } };
    addEventListener('resize', onResize);
    el._onclose = () => { document.removeEventListener('keydown', key); removeEventListener('resize', onResize); clearTimeout(uiT); clearTimeout(tapT); };
    // încărcare
    const wait = E('div', 'ld-d', anim.dots()); el.append(wait);
    layoutMode();
    api('/arhive/comic?path=' + enc(path)).then(r => {
      wait.remove(); pages = r.pages; n = pages.length; range.max = n;
      const sv = cmPos(path); i = sv && sv.i < n ? sv.i : 0;
      render(); ui(true); sfx && sfx('ok');
    }).catch(e => {
      wait.remove(); ui(true);
      el.append(E('div', 'err', fmtErr(e), h('div', {}, h('button', { class: 'btn', style: { marginTop: '10px' }, onclick: () => { close(); setTimeout(() => openComic(path, name), 300); } }, 'încearcă din nou'))));
    });
  });
}

// =====================================================================
// Ordonare (unește PDF-uri, poze → PDF)
// =====================================================================
function orderScreen({ title, items, thumb, verb, nameDefault, run, hint }) {
  aLayer((el, close) => {
    const head = appHead('ORDINE', title);
    const list = E('div', 'ar-wrap');
    const nameIn = h('input', { class: 'field', value: nameDefault, spellcheck: 'false', 'aria-label': 'nume fișier nou' });
    const addBtn = h('button', { class: 'btn', onclick: async () => { const more = await items.add?.(); if (more) { items.push(...more); draw(); } } }, 'adaugă');
    const body = E('div', 'app-body', E('div', 'ar-wrap', hint ? E('div', 'sub', hint) : null, list));
    const ok = h('button', { class: 'btn acc', onclick: async () => {
      if (items.length < (items.min || 1)) { anim.shake(ok); toast('alege cel puțin ' + (items.min || 1)); return; }
      ok.disabled = true;
      try { await run(items, nameIn.value.trim(), close); } finally { ok.disabled = false; }
    } }, verb);
    const bar = E('div', 'ar-bar', h('div', { style: { flex: 1.6, minWidth: 0 } }, nameIn), addBtn, ok);
    bar.style.flexWrap = 'wrap';
    el.append(head.el, body, bar);
    function draw() {
      list.replaceChildren();
      items.forEach((it, k) => {
        const th = E('div', 'th'); thumb(it, th);
        list.append(E('div', 'ar-ord', E('div', 'n', k + 1), th, E('div', 'tx', E('div', 't1', it.name), E('div', 't2', size(it.size))),
          h('button', { class: 'round', 'aria-label': 'mai sus', disabled: k === 0, html: ic('ar_up', ''), onclick: () => { [items[k - 1], items[k]] = [items[k], items[k - 1]]; draw(); } }),
          h('button', { class: 'round', 'aria-label': 'mai jos', disabled: k === items.length - 1, html: ic('ar_dn', ''), onclick: () => { [items[k + 1], items[k]] = [items[k], items[k + 1]]; draw(); } }),
          h('button', { class: 'round', 'aria-label': 'scoate', html: ic('ar_x', ''), onclick: () => { items.splice(k, 1); draw(); } })));
      });
      if (!items.length) list.append(E('div', 'sub', 'Lista e goală. Apasă „adaugă”.'));
    }
    draw();
  });
}
const pdfThumbBox = (it, th) => { th.innerHTML = ic('ar_pdf', ''); };
const imgThumbBox = (it, th) => { th.append(h('img', { src: fileUrl(it.path), loading: 'lazy', alt: '' })); };

async function readPdf(path) {
  const { PDFDocument } = await pdfLib();
  const r = await fetch(fileUrl(path)); if (!r.ok) throw new Error('nu pot citi ' + baseName(path));
  const bytes = new Uint8Array(await r.arrayBuffer());
  try { return await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); }
  catch (e) { throw new Error('PDF-ul „' + baseName(path) + '” e protejat sau stricat.'); }
}
async function savePdf(doc, dirPath, baseNm) {
  const bytes = await doc.save();
  const fn = await uniqueName(dirPath, baseNm, '.pdf');
  const path = joinPath(dirPath, fn);
  await putBlob(path, new Blob([bytes], { type: 'application/pdf' }));
  doneToast('salvat „' + fn + '”', dirPath, () => openPdf(path, fn));
  return path;
}
const busy = msg => { const t = toast(msg, 3600000); t.append(' ', h('div', { class: 'dots', style: { transform: 'scale(.6)', margin: '6px 0 0' } }, h('i'), h('i'), h('i'), h('i'), h('i'))); return t; };

async function toolMerge() {
  const picked = await pickFiles({ title: 'ce PDF-uri unești?', filter: it => PDF_RE.test(it.name), verb: 'continuă', hint: 'Alege două sau mai multe PDF-uri; ordinea alegerii e ordinea în rezultat.' });
  if (!picked) return;
  const items = picked.map(p => ({ ...p })); items.min = 2;
  items.add = () => pickFiles({ title: 'mai adaugă PDF-uri', filter: it => PDF_RE.test(it.name), verb: 'adaugă' });
  orderScreen({ title: 'unește PDF-uri', items, thumb: pdfThumbBox, verb: 'unește', nameDefault: noExt(picked[0].name) + ' (unit)', hint: 'Mută fișierele cu săgețile, apoi apasă „unește”.',
    async run(its, nm, close) {
      const t = busy('unesc PDF-urile…');
      try {
        const { PDFDocument } = await pdfLib(); const out = await PDFDocument.create();
        for (const it of its) { const src = await readPdf(it.path); const pgs = await out.copyPages(src, src.getPageIndices()); pgs.forEach(p => out.addPage(p)); }
        t.remove(); const p = await savePdf(out, dirOf(its[0].path), nm || 'unit'); close();
      } catch (e) { t.remove(); toast(fmtErr(e), 5000); }
    } });
}
async function toolPhotos() {
  let start = '/'; try { await api('/ls?path=' + enc('/Pictures')); start = '/Pictures'; } catch { /* rămâne rădăcina */ }
  const flt = it => IMG_RE.test(it.name);
  const picked = await pickFiles({ title: 'alege pozele', filter: flt, start, verb: 'continuă', hint: 'Atinge pozele în ordinea în care vrei paginile.' });
  if (!picked) return;
  const items = picked.map(p => ({ ...p }));
  items.add = () => pickFiles({ title: 'mai adaugă poze', filter: flt, start, verb: 'adaugă' });
  orderScreen({ title: 'poze → PDF', items, thumb: imgThumbBox, verb: 'creează PDF', nameDefault: items.length === 1 ? noExt(items[0].name) : 'Poze', hint: 'Ordonează pozele; fiecare devine o pagină.',
    async run(its, nm, close) {
      const t = busy('fac PDF-ul…');
      try {
        const { PDFDocument } = await pdfLib(); const doc = await PDFDocument.create();
        for (let k = 0; k < its.length; k++) {
          t.firstChild.textContent = `pagina ${k + 1}/${its.length}… `;
          const resp = await fetch(fileUrl(its[k].path)); const blob = await resp.blob();
          const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' });
          const sc = Math.min(1, 2400 / Math.max(bm.width, bm.height));
          const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc);
          const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bm, 0, 0, cv.width, cv.height);
          const jb = await new Promise(r => cv.toBlob(r, 'image/jpeg', .86));
          const img = await doc.embedJpg(new Uint8Array(await jb.arrayBuffer()));
          const w = cv.width >= cv.height ? 842 : 595, hh = w * cv.height / cv.width;
          const pg = doc.addPage([w, hh]); pg.drawImage(img, { x: 0, y: 0, width: w, height: hh });
          bm.close?.();
        }
        t.remove(); await savePdf(doc, dirOf(its[0].path), nm || 'Poze'); close();
      } catch (e) { t.remove(); toast(fmtErr(e), 5000); }
    } });
}

// alegere vizuală de pagini (extrage / șterge / rotește)
async function toolPages(mode) {
  const picked = await pickFiles({ title: 'alege PDF-ul', multi: false, filter: it => PDF_RE.test(it.name), verb: 'alege' });
  if (!picked) return;
  const f = picked[0];
  const t = busy('citesc PDF-ul…');
  let src;
  try { src = await readPdf(f.path); } catch (e) { t.remove(); toast(fmtErr(e), 5000); return; }
  t.remove();
  const n = src.getPageCount();
  const T = { extract: ['extrage pagini', 'extrage', 'Atinge paginile pe care le păstrezi.'], del: ['șterge pagini', 'șterge', 'Atinge paginile pe care vrei să le ștergi.'], rotate: ['rotește pagini', 'salvează', 'Atinge paginile de rotit (sau rotește-le pe toate), apoi alege direcția.'] }[mode];
  aLayer((el, close) => {
    const head = appHead('PDF', T[0]);
    const sel = new Set(), rot = new Array(n).fill(0);
    const grid = E('div', 'ar-pgs');
    const info = E('div', 'info');
    const cells = [];
    for (let k = 0; k < n; k++) {
      const im = h('img', { src: `/api/arhive/pdfthumb?path=${enc(f.path)}&page=${k + 1}&w=240`, loading: 'lazy', alt: 'pagina ' + (k + 1) });
      const cell = h('button', { class: 'ar-pg', onclick: () => { sel.has(k) ? sel.delete(k) : sel.add(k); cell.classList.toggle('on', sel.has(k)); upd(); anim.pulse?.(cell.querySelector('.ck')); } },
        E('div', 'im', im), h('div', { class: 'ck' }), E('div', 'nb', 'pagina ' + (k + 1)));
      cell.querySelector('.ck').innerHTML = ic('ar_ok', '');
      cells.push({ cell, im }); grid.append(cell);
    }
    const paint = k => {
      const { cell, im } = cells[k]; const d = rot[k] % 360;
      im.style.transform = d ? `rotate(${d}deg)${d % 180 ? ' scale(.74)' : ''}` : '';
      cell.querySelector('.rb')?.remove(); if (d) cell.querySelector('.im').append(E('div', 'rb', d + '°'));
    };
    const turn = dd => { const ks = sel.size ? [...sel] : [...Array(n).keys()]; ks.forEach(k => { rot[k] = (rot[k] + dd + 360) % 360; paint(k); }); upd(); };
    const tools = E('div', 'ar-tools',
      h('button', { class: 'btn', onclick: () => { for (let k = 0; k < n; k++) { sel.add(k); cells[k].cell.classList.add('on'); } upd(); } }, 'toate'),
      h('button', { class: 'btn', onclick: () => { sel.clear(); cells.forEach(c => c.cell.classList.remove('on')); upd(); } }, 'niciuna'),
      ...(mode === 'rotate' ? [h('button', { class: 'btn', html: ic('ar_rotl', 'ic') + ' 90°', onclick: () => turn(-90) }), h('button', { class: 'btn', html: ic('ar_rot', 'ic') + ' 90°', onclick: () => turn(90) })] : []));
    tools.querySelectorAll('svg').forEach(s => { s.style.width = '18px'; s.style.height = '18px'; s.style.verticalAlign = '-4px'; });
    const body = E('div', 'app-body', E('div', 'ar-wrap', E('div', 'sub', T[2] + ` (${n} pagini)`), tools, grid));
    const ok = h('button', { class: 'btn acc', onclick: save }, T[1]);
    const upd = () => {
      info.textContent = mode === 'rotate' ? (rot.some(Boolean) ? `${rot.filter(Boolean).length} rotite` : (sel.size ? sel.size + ' alese' : 'nimic rotit')) : `${sel.size} alese`;
    };
    el.append(head.el, body, E('div', 'ar-bar', info, h('button', { class: 'btn', onclick: close }, 'anulează'), ok));
    upd();
    async function save() {
      const keep = mode === 'extract' ? [...sel].sort((a, b) => a - b) : mode === 'del' ? [...Array(n).keys()].filter(k => !sel.has(k)) : [...Array(n).keys()];
      if (mode !== 'rotate' && !sel.size) { anim.shake(ok); toast('alege cel puțin o pagină'); return; }
      if (mode === 'rotate' && !rot.some(Boolean)) { anim.shake(ok); toast('rotește mai întâi ceva'); return; }
      if (!keep.length) { anim.shake(ok); toast('nu poți șterge toate paginile'); return; }
      ok.disabled = true; const tt = busy('salvez…');
      try {
        const { PDFDocument, degrees } = await pdfLib(); const out = await PDFDocument.create();
        const pgs = await out.copyPages(src, keep);
        pgs.forEach((p, j) => { if (mode === 'rotate' && rot[keep[j]]) p.setRotation(degrees((p.getRotation().angle + rot[keep[j]]) % 360)); out.addPage(p); });
        tt.remove();
        await savePdf(out, dirOf(f.path), noExt(f.name) + (mode === 'extract' ? ' (pagini alese)' : mode === 'del' ? ' (fără pagini)' : ' (rotit)'));
        close();
      } catch (e) { tt.remove(); toast(fmtErr(e), 5000); ok.disabled = false; }
    }
  });
}

// =====================================================================
// Comprimare
// =====================================================================
async function compress() {
  const picked = await pickFiles({ title: 'ce comprimi?', dirs: true, verb: 'comprimă', hint: 'Alege un dosar sau mai multe fișiere (cercul din dreapta).' });
  if (!picked) return;
  const def = picked.length === 1 ? noExt(picked[0].name) : 'arhivă';
  const nm = await ask('nume arhivă (.zip)', def, 'comprimă'); if (!nm) return;
  try {
    const j = await runJob('comprim în .zip…', 'compress', { paths: picked.map(p => p.path), name: nm });
    doneToast(`creat „${baseName(j.out)}” (${size(j.size)})`, dirOf(j.out), () => openArchive(j.out, baseName(j.out)));
  } catch { /* mesajul e deja afișat */ }
}
async function openOne() {
  const p = await pickFiles({ title: 'alege arhiva', multi: false, filter: it => ARC_RE.test(it.name) || CBX_RE.test(it.name), verb: 'deschide' });
  if (!p) return;
  CBX_RE.test(p[0].name) ? openComic(p[0].path, p[0].name) : openArchive(p[0].path, p[0].name);
}

// =====================================================================
// Aplicația „Arhive”
// =====================================================================
function card(cls, icon, t1, t2, run) {
  const b = h('button', { class: 'ar-card ' + cls, onclick: run }, h('div', { class: 'ar-bg' }), E('div', 't1', t1), E('div', 't2', t2));
  b.querySelector('.ar-bg').innerHTML = ic(icon, '');
  return b;
}
register({
  id: 'arhive', name: 'Arhive', icon: 'ar_arch', color: '#7a4cb0',
  build(el, st) {
    const home = E('div', 'ar-wrap');
    const recentBox = E('div');
    st.draw = () => {
      home.replaceChildren(
        E('div', 'ar-hero',
          card('', 'ar_zip', 'comprimă', 'dosare sau fișiere → .zip, cu progres', compress),
          card('alt', 'ar_unzip', 'deschide arhivă', 'zip, 7z, rar, tar, tgz — răsfoiești fără să dezarhivezi', openOne),
          card('c5', 'ar_comic', 'benzi desenate', 'citește .cbz / .cbr pe tot ecranul', async () => {
            const p = await pickFiles({ title: 'alege banda desenată', multi: false, filter: it => CBX_RE.test(it.name), verb: 'citește', start: '/Cărți' });
            if (p) openComic(p[0].path, p[0].name);
          })),
        recentBox);
      recentBox.replaceChildren();
      const rl = prefs.arhiveRecent || [];
      if (rl.length) {
        recentBox.append(E('div', 'ar-h4', 'deschise recent'));
        const rows = E('div', 'ar-rows');
        for (const r of rl) rows.append(h('button', { class: 'item', onclick: () => CBX_RE.test(r.name) ? openComic(r.path, r.name) : openArchive(r.path, r.name) },
          h('span', { class: 'sq alt', html: ic('ar_arch', '') }), E('span', 'tx', E('div', 't1', r.name), E('div', 't2', dirOf(r.path) + ' · ' + ago(r.t)))));
        recentBox.append(rows);
      }
      home.append(recentBox, findBox);
      anim.stagger(home.querySelector('.ar-hero'));
      loadFound();
    };
    const findBox = E('div', 'ar-find');
    let foundT = 0;
    const loadFound = async () => {
      if (Date.now() - foundT < 30e3 && findBox.childNodes.length) return;
      let r; try { r = await api('/arhive/gaseste'); } catch { return; }
      foundT = Date.now();
      const items = (r.items || []).slice(0, 12);
      findBox.replaceChildren();
      if (!items.length) return;
      findBox.append(E('div', 'ar-h4', 'arhive găsite pe server'));
      const rows = E('div', 'ar-rows');
      for (const f of items) rows.append(h('button', { class: 'item', onclick: () => CBX_RE.test(f.name) ? openComic(f.path, f.name) : openArchive(f.path, f.name) },
        h('span', { class: 'sq alt', html: ic(CBX_RE.test(f.name) ? 'ar_comic' : 'ar_arch', '') }), E('span', 'tx', E('div', 't1', f.name), E('div', 't2', size(f.size) + ' · ' + dirOf(f.path) + ' · ' + ago(f.mtime)))));
      findBox.append(rows); anim.stagger(rows);
    };
    const tools = E('div', 'ar-wrap', E('div', 'ar-grid',
      card('c3', 'ar_merge', 'unește', 'mai multe PDF-uri într-unul, cu ordine aleasă', toolMerge),
      card('c4', 'ar_cut', 'extrage pagini', 'păstrezi doar paginile alese din miniaturi', () => toolPages('extract')),
      card('c6', 'ar_del', 'șterge pagini', 'scoți paginile nedorite', () => toolPages('del')),
      card('c5', 'ar_rot', 'rotește', 'pagini întoarse cu 90° sau 180°', () => toolPages('rotate')),
      card('alt', 'ar_photo', 'poze → PDF', 'din galerie sau fișiere, în ordinea ta', toolPhotos)),
      E('div', 'ar-note', 'Rezultatul se salvează lângă original, cu nume nou — originalul rămâne neatins.'));
    const homeBody = E('div', 'app-body', home), toolsBody = E('div', 'app-body', tools);
    el.append(pivot('ARHIVE', [{ title: 'arhive', el: homeBody }, { title: 'unelte PDF', el: toolsBody }]));
    homeBody.style.height = '100%'; toolsBody.style.height = '100%';
    st.draw();
  },
  show(el, st) { st.draw(); },
  async live(L) {
    const rl = prefs.arhiveRecent || [];
    L.hasBack = false;
    if (L.size === 's') return;
    const last = rl[0];
    const b1 = h('button', { class: 'ar-wb', style: { flex: 1 }, onclick: e => { e.stopPropagation(); vibrate?.(); compress(); } }, h('span', { html: ic('ar_zip', '') }), 'comprimă');
    const b2 = last ? h('button', { class: 'ar-wb', style: { flex: 1 }, onclick: e => { e.stopPropagation(); vibrate?.(); CBX_RE.test(last.name) ? openComic(last.path, last.name) : openArchive(last.path, last.name); } }, h('span', { html: ic('ar_unzip', '') }), L.size === 'w' ? 'redeschide' : '') : null;
    const b3 = L.size === 'w' ? h('button', { class: 'ar-wb', style: { flex: 1 }, onclick: e => { e.stopPropagation(); vibrate?.(); openOne(); } }, h('span', { html: ic('folder', '') }), 'deschide…') : null;
    L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, padding: '10px 10px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch', textAlign: 'left' } },
      h('div', {}, h('div', { class: 'small' }, last ? 'ultima arhivă · ' + ago(last.t) : 'arhive și PDF'), h('div', { class: 'mid clip', style: { WebkitLineClamp: 2 } }, last ? noExt(last.name) : 'comprimă și deschide arhive')),
      h('div', { style: { display: 'flex', gap: '6px' } }, b1, b2, b3)));
  },
});

// =====================================================================
// Legături cu restul sistemului
// =====================================================================
window.mzOpenComic = openComic;
window.mzOpenArchive = openArchive;
window.mzPickFiles = pickFiles;
window.mzComicInfo = path => { const p = cmPos(path); return p && p.n ? (p.i + 1 >= p.n ? 'terminat' : `pagina ${p.i + 1}/${p.n}`) : ''; };
const _of = openFile;
openFile = function (path, it) {
  const n = (it && it.name) || path;
  if (CBX_RE.test(n)) return openComic(path, baseName(path));
  if (ARC_RE.test(n)) return openArchive(path, baseName(path));
  return _of.apply(this, arguments);
};

})();
