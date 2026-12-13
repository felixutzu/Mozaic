// Vizualizare — deschide în aplicație PDF, Word, Excel/CSV și Markdown; subtitrări pentru video.
// Globale expuse: mzOpen(path, it) (folosită de openFile), mzOpenPdf(path, name), mzOpenDocx, mzOpenSheet,
// mzOpenMd, mzMdPreview(getText, path) (folosită de editor), mzSubs(video, item, stage) (folosită de openViewer).
(() => {
  P.minus = P.minus || '<path d="M5 12h14"/>';
  P.cc = P.cc || '<rect x="3" y="5" width="18" height="14"/><path d="M10 10.5a2.5 2.5 0 1 0 0 3M17 10.5a2.5 2.5 0 1 0 0 3"/>';
  P.moon = P.moon || '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
  P.listx = P.listx || '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>';
  P.share = P.share || '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>';
  P.top = P.top || '<path d="M12 19V5M6 11l6-6 6 6"/>';

  document.head.append(h('style', {}, `
.mzv { background:#000 !important; color:#fff; }
.mzv .app-head { padding-top: 30px; padding-bottom: 6px; }
.mzv .app-name { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mzv .app-title { cursor:pointer; font-size:34px; }
.mzv .appbar { gap:4px; padding:7px 44px 6px 6px; justify-content:center; overflow:hidden; }
.mzv .appbar .ab { width:52px; }
.mzv-body { flex:1; position:relative; min-height:0; display:flex; flex-direction:column; }
.mzv-scroll { flex:1; overflow:auto; position:relative; touch-action:pan-x pan-y; outline:none; background:#1a1a1a; -webkit-overflow-scrolling:touch; }
.mzv-pages { position:relative; display:flex; flex-direction:column; align-items:center; width:max-content; min-width:100%; padding:8px 0 40px; box-sizing:border-box; }
.mzv-pg { position:relative; background:#fff; margin:0 0 8px; flex:none; box-shadow:0 2px 10px rgba(0,0,0,.5); }
.mzv-pg .no { position:absolute; inset:0; display:grid; place-items:center; color:#bbb; font-size:28px; font-weight:200; }
.mzv-pg canvas { position:absolute; left:0; top:0; width:100%; height:100%; animation:mzvIn .25s both; }
.mzv-dark .mzv-pg { background:#111; }
.mzv-dark .mzv-pg canvas { filter:invert(1) hue-rotate(180deg); }
.mzv-dark .mzv-scroll { background:#000; }
@keyframes mzvIn { from { opacity:0 } to { opacity:1 } }
.mzv-tl { position:absolute; inset:0; overflow:hidden; line-height:1; text-size-adjust:none; }
.mzv-tl span, .mzv-tl br { color:transparent; position:absolute; white-space:pre; cursor:text; transform-origin:0 0; }
.mzv-tl .endOfContent { display:block; position:absolute; inset:100% 0 0; z-index:0; cursor:default; user-select:none; }
.mzv-tl span.hit { background:rgba(255,200,0,.5); border-radius:2px; }
.mzv-tl ::selection { background:rgba(40,120,255,.4); }
.mzv-panel { position:absolute; inset:0; background:#0b0b0b; z-index:5; display:flex; flex-direction:column; animation:mzvPanel .25s cubic-bezier(.2,.8,.2,1) both; }
@keyframes mzvPanel { from { transform:translateY(24px); opacity:0 } to { transform:none; opacity:1 } }
.mzv-panel .ph { display:flex; gap:8px; align-items:center; padding:8px 14px; flex:none; }
.mzv-panel .ph .field { flex:1; min-width:0; }
.mzv-panel .pl { flex:1; overflow:auto; padding:0 6px 14px; }
.mzv-panel .st { padding:2px 16px 8px; font-size:13px; color:var(--sub); }
.mzv-row { display:block; width:100%; text-align:left; padding:11px 14px; min-height:44px; border-bottom:1px solid var(--line); font-size:16px; font-weight:300; }
.mzv-row small { display:block; color:var(--sub); font-size:12px; margin-bottom:2px; }
.mzv-row:active { background:var(--accent); }
.mzv-row mark { background:rgba(255,200,0,.35); color:inherit; }
.mzv-x { width:44px; height:44px; flex:none; display:grid; place-items:center; }
.mzv-x svg { width:22px; height:22px; }
.mzv-read { flex:1; overflow:auto; -webkit-overflow-scrolling:touch; padding:8px 20px 60px; }
.mzv-doc { max-width:720px; margin:0 auto; font-family:Georgia,'Noto Serif','Times New Roman',serif; font-size:var(--mzv-fs,18px); line-height:1.7; color:#e9e9e9; overflow-wrap:break-word; }
.mzv-doc.sans { font-family:inherit; }
.mzv-doc h1,.mzv-doc h2,.mzv-doc h3,.mzv-doc h4 { font-family:inherit; font-weight:300; line-height:1.2; margin:1.4em 0 .5em; color:#fff; }
.mzv-doc h1 { font-size:2em; color:var(--accent); } .mzv-doc h2 { font-size:1.55em; } .mzv-doc h3 { font-size:1.25em; } .mzv-doc h4 { font-size:1.05em; }
.mzv-doc p { margin:.8em 0; }
.mzv-doc img { max-width:100%; height:auto; display:block; margin:1em auto; }
.mzv-doc a { color:var(--accent); }
.mzv-doc table { border-collapse:collapse; width:100%; margin:1em 0; font-family:inherit; font-size:.9em; display:block; overflow-x:auto; }
.mzv-doc th,.mzv-doc td { border:1px solid #444; padding:6px 10px; vertical-align:top; }
.mzv-doc th { background:#1d1d1d; font-weight:400; }
.mzv-doc blockquote { margin:1em 0; padding:.2em 1em; border-left:3px solid var(--accent); color:#bbb; }
.mzv-doc pre { background:#141414; padding:12px 14px; overflow:auto; font-size:.8em; line-height:1.5; border-left:3px solid #333; }
.mzv-doc code { font-family:ui-monospace,Menlo,Consolas,monospace; font-size:.88em; background:#1a1a1a; padding:1px 5px; }
.mzv-doc pre code { background:none; padding:0; }
.mzv-doc hr { border:0; border-top:1px solid #444; margin:2em 0; }
.mzv-doc ul,.mzv-doc ol { padding-left:1.4em; }
.mzv-doc li { margin:.25em 0; }
.mzv-doc input[type=checkbox] { margin-right:.5em; }
.mzv-msg { max-width:520px; margin:12vh auto 0; padding:0 24px; text-align:center; }
.mzv-msg .big { width:96px; height:96px; margin:0 auto 18px; border:2px solid var(--accent); border-radius:50%; display:grid; place-items:center; color:var(--accent); animation:mzvPop .5s cubic-bezier(.2,1.4,.4,1) both; }
.mzv-msg .big svg { width:44px; height:44px; }
@keyframes mzvPop { from { transform:scale(.4); opacity:0 } to { transform:none; opacity:1 } }
.mzv-msg h3 { font-weight:200; font-size:26px; margin:0 0 8px; }
.mzv-msg p { color:var(--sub); line-height:1.5; margin:0 0 20px; }
.mzv-load { display:grid; place-items:center; flex:1; }
.mzv-tabs { display:flex; gap:4px; overflow-x:auto; padding:2px 14px 8px; flex:none; scrollbar-width:none; }
.mzv-tabs::-webkit-scrollbar { display:none; }
.mzv-tabs button { flex:none; padding:0 16px; min-height:40px; font-size:16px; font-weight:300; border:1.5px solid #444; white-space:nowrap; transition:background .2s,border-color .2s; }
.mzv-tabs button.on { background:var(--accent); border-color:var(--accent); }
.mzv-tool { display:flex; gap:10px; align-items:center; padding:0 14px 8px; flex:none; }
.mzv-tool .field { flex:1; min-width:0; }
.mzv-tool .cnt { font-size:12px; color:var(--sub); white-space:nowrap; }
.mzv-grid { flex:1; overflow:auto; background:#0c0c0c; -webkit-overflow-scrolling:touch; position:relative; }
.mzv-grid table { border-collapse:separate; border-spacing:0; font-size:14px; font-weight:300; min-width:100%; }
.mzv-grid th,.mzv-grid td { padding:8px 12px; border-right:1px solid #262626; border-bottom:1px solid #262626; max-width:300px; min-width:64px; vertical-align:top; background:#0c0c0c; }
.mzv-grid td { overflow-wrap:break-word; min-width:88px; }
.mzv-grid td.num { white-space:nowrap; }
.mzv-grid tbody tr:nth-child(even) td { background:#131313; }
.mzv-grid th { position:sticky; top:0; z-index:2; background:#1f1f1f; text-align:left; font-weight:400; white-space:nowrap; cursor:pointer; user-select:none; min-height:44px; height:44px; }
.mzv-grid th:first-child, .mzv-grid td:first-child { position:sticky; left:0; z-index:1; max-width:150px; border-right:2px solid #3a3a3a; }
.mzv-grid tbody td:first-child { background:#171717; }
.mzv-grid th:first-child { z-index:3; }
.mzv-grid th .ar { color:var(--accent); margin-left:6px; }
.mzv-grid td.num { text-align:right; font-variant-numeric:tabular-nums; }
.mzv-cc { position:absolute; top:62px; right:12px; z-index:4; width:44px; height:44px; border:2px solid #fff; border-radius:50%; display:grid; place-items:center; background:rgba(0,0,0,.45); color:#fff; transition:background .2s,border-color .2s; }
.mzv-cc svg { width:22px; height:22px; }
.mzv-cc.on { background:var(--accent); border-color:var(--accent); }
.mzv-hint { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); background:rgba(0,0,0,.7); padding:6px 14px; font-size:14px; pointer-events:none; animation:mzvIn .25s both; }
@media (min-width:900px) { .mzv-read { padding:16px 40px 60px; } .mzv-doc { max-width:760px; } }
`));

  // ---------- ajutoare ----------
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* plin */ } },
  };
  const abs = p => new URL(p, location.href).href;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const scripts = {};
  const loadScript = src => scripts[src] || (scripts[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = abs(src);
    s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('Nu s-a putut încărca biblioteca.')); };
    document.head.append(s);
  }));
  const dots = () => h('div', { class: 'mzv-load' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
  const dirOf = p => p.replace(/\/[^/]*$/, '') || '/';
  const frame = () => new Promise(r => setTimeout(r, 30));

  async function shareFile(path, name) {
    try {
      const r = await fetch(fileUrl(path)); const b = await r.blob();
      const f = new File([b], name, { type: b.type });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    location.href = fileUrl(path, true);
  }
  const dlButton = (path, name) => ({
    icon: 'download', label: 'descarcă', run: () => {
      if (navigator.share) sheet(name, [{ label: 'descarcă', run: () => { location.href = fileUrl(path, true); } }, { label: 'partajează', run: () => shareFile(path, name) }]);
      else location.href = fileUrl(path, true);
    },
  });

  // Curăță HTML: scoate script/stiluri/cadre, atribute on*, adrese javascript:
  const BAD = 'script,style,iframe,frame,frameset,object,embed,link,meta,base,form,input:not([type=checkbox]),button,textarea,select,svg,math,template,noscript';
  function sanitize(html, baseDir) {
    const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    doc.body.querySelectorAll(BAD).forEach(n => n.remove());
    doc.body.querySelectorAll('*').forEach(n => {
      for (const a of [...n.attributes]) {
        const nm = a.name.toLowerCase(), v = a.value.trim().toLowerCase().replace(/[\u0000- ]/g, '');
        if (nm.startsWith('on') || nm === 'style' || nm === 'srcdoc' || nm === 'formaction') { n.removeAttribute(a.name); continue; }
        if (['href', 'src', 'xlink:href', 'action', 'poster'].includes(nm) && (/^(javascript|vbscript):/.test(v) || (v.startsWith('data:') && !/^data:image\/(png|jpe?g|gif|webp|bmp)/.test(v)))) n.removeAttribute(a.name);
      }
      if (n.tagName === 'INPUT') n.disabled = true;
      if (n.tagName === 'A') { n.target = '_blank'; n.rel = 'noopener noreferrer'; }
      if (baseDir && n.tagName === 'IMG') {
        const s = n.getAttribute('src') || '';
        if (s && !/^(https?:|data:|blob:|\/api\/)/i.test(s)) n.setAttribute('src', fileUrl(resolveRel(baseDir, decodeURI(s))));
      }
    });
    return doc.body.innerHTML;
  }
  function resolveRel(dir, rel) {
    if (rel.startsWith('/')) return rel;
    const out = dir.split('/').filter(Boolean);
    for (const part of rel.split('/')) { if (part === '..') out.pop(); else if (part && part !== '.') out.push(part); }
    return '/' + out.join('/');
  }

  // Strat de vizualizare cu antet (nume mic + titlu), corp și bară jos
  function shell(path, name, title, build) {
    return layer((el, close) => {
      const head = appHead(name, title);
      const body = h('div', { class: 'mzv-body' });
      const ctx = { el, close, head, body, bar: null, setBar(btns) { ctx.bar?.remove(); ctx.bar = appbar(btns); el.append(ctx.bar); } };
      el.append(head.el, body);
      build(ctx);
    }, 'viewer mzv');
  }
  function message(ctx, icon, title, text, path, name) {
    ctx.body.innerHTML = '';
    ctx.body.append(h('div', { class: 'mzv-msg' }, h('div', { class: 'big', html: ic(icon, '') }), h('h3', {}, title), h('p', {}, text),
      h('button', { class: 'btn acc', onclick: () => { location.href = fileUrl(path, true); } }, 'descarcă fișierul')));
    ctx.setBar([dlButton(path, name)]);
  }
  async function getBuf(path) {
    const r = await fetch(fileUrl(path));
    if (!r.ok) throw new Error('Nu am putut citi fișierul (' + r.status + ').');
    return r.arrayBuffer();
  }
  function decodeText(buf) {
    let t;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch { t = new TextDecoder('windows-1250').decode(buf); }
    return t.replace(/^﻿/, '').replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț');
  }

  // =============== PDF ===============
  let pdfjsP = null;
  function pdfLib() {
    return pdfjsP || (pdfjsP = import(abs('vendor/pdfjs/pdf.min.js')).then(m => {
      m.GlobalWorkerOptions.workerSrc = abs('vendor/pdfjs/pdf.worker.min.js');
      return m;
    }).catch(e => { pdfjsP = null; throw e; }));
  }

  function mzOpenPdf(path, name) {
    name = name || baseName(path);
    return shell(path, name, 'document', async ctx => {
      const { el, body, head } = ctx;
      const key = 'mzpdf:' + path;
      let pdf = null, lib = null, n = 0, z = 1, fit = 1, scale = 1, cur = 0, dark = LS.get('mzpdf-dark', false);
      const sizes = [], pageEls = [], rec = new Map(), texts = [];
      let offs = [], pinch = null, saveT = 0, raf = 0, hl = '';
      el.classList.toggle('mzv-dark', dark);
      const scroll = h('div', { class: 'mzv-scroll', tabindex: '0' });
      const box = h('div', { class: 'mzv-pages' });
      scroll.append(box);
      body.append(dots());
      el._onclose = () => { clearTimeout(saveT); try { pdf?.destroy(); } catch { /* gata */ } };

      try {
        lib = await pdfLib();
        pdf = await lib.getDocument({
          url: abs(fileUrl(path)), cMapUrl: abs('vendor/pdfjs/cmaps/'), cMapPacked: true,
          standardFontDataUrl: abs('vendor/pdfjs/standard_fonts/'), isEvalSupported: false, enableXfa: false,
        }).promise;
      } catch (e) {
        if (e && e.name === 'PasswordException') return message(ctx, 'lock', 'PDF protejat cu parolă', 'Fișierul cere o parolă și nu îl pot deschide aici.', path, name);
        return message(ctx, 'file', 'nu pot deschide PDF-ul', (e && e.message) || 'Fișierul pare stricat.', path, name);
      }
      n = pdf.numPages;
      body.innerHTML = ''; body.append(scroll);

      const p1 = await pdf.getPage(1); const v1 = p1.getViewport({ scale: 1 });
      for (let i = 0; i < n; i++) sizes[i] = [v1.width, v1.height];
      for (let i = 0; i < n; i++) {
        const pg = h('div', { class: 'mzv-pg' }, h('div', { class: 'no' }, String(i + 1)));
        pageEls.push(pg); box.append(pg);
      }
      const title = head.title;
      const setTitle = () => { title.textContent = `pagina ${cur + 1} din ${n}`; };

      function layout() {
        fit = Math.min(900, Math.max(120, scroll.clientWidth - 16)) / sizes[0][0];
        scale = fit * z;
        for (let i = 0; i < n; i++) { const s = sizes[i]; pageEls[i].style.width = (s[0] * scale) + 'px'; pageEls[i].style.height = (s[1] * scale) + 'px'; }
        offs = pageEls.map(p => p.offsetTop);
      }
      const pageAt = y => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (offs[m] <= y) lo = m; else hi = m - 1; } return lo; };

      function applyHit(tl) {
        if (!tl) return;
        for (const s of tl.querySelectorAll('span')) s.classList.toggle('hit', !!hl && norm(s.textContent).includes(hl));
      }
      function release(i) {
        const r = rec.get(i); if (!r) return;
        r.gen++; try { r.task?.cancel(); } catch { /* gata */ }
        if (r.canvas) { r.canvas.width = 0; r.canvas.remove(); }
        r.tl?.remove(); r.page?.cleanup?.(); rec.delete(i);
      }
      async function render(i) {
        let r = rec.get(i);
        if (!r) { r = { gen: 0, scale: 0 }; rec.set(i, r); }
        const gen = ++r.gen; r.scale = scale;
        try { r.task?.cancel(); } catch { /* gata */ }
        try {
          const page = await pdf.getPage(i + 1);
          if (gen !== r.gen) return;
          r.page = page;
          const vp = page.getViewport({ scale });
          let out = Math.min(devicePixelRatio || 1, 2);
          while (vp.width * out * vp.height * out > 5e6 && out > .5) out -= .25;
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.floor(vp.width * out)); c.height = Math.max(1, Math.floor(vp.height * out));
          const task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, transform: out !== 1 ? [out, 0, 0, out, 0, 0] : null });
          r.task = task; await task.promise;
          if (gen !== r.gen) { c.width = 0; return; }
          r.canvas?.remove(); r.canvas = c; pageEls[i].append(c);
          r.tl?.remove();
          const tl = h('div', { class: 'mzv-tl' }); tl.style.setProperty('--scale-factor', vp.scale);
          pageEls[i].append(tl); r.tl = tl;
          try { await new lib.TextLayer({ textContentSource: page.streamTextContent(), container: tl, viewport: vp }).render(); applyHit(tl); } catch { /* fără text */ }
        } catch (e) { if (!(e && e.name === 'RenderingCancelledException')) console.warn('pdf pagina', i + 1, e); }
      }
      function update() {
        raf = 0;
        const top = scroll.scrollTop, bot = top + scroll.clientHeight;
        const lo = pageAt(top), hi = pageAt(bot);
        const c = pageAt(top + scroll.clientHeight * .35);
        if (c !== cur) { cur = c; }
        setTitle();
        const a = Math.max(0, lo - 2), b = Math.min(n - 1, hi + 2);
        for (const i of [...rec.keys()]) if (i < a || i > b) release(i);
        const order = []; for (let i = lo; i <= hi; i++) order.push(i); for (let d = 1; d <= 2; d++) { if (lo - d >= 0) order.push(lo - d); if (hi + d < n) order.push(hi + d); }
        for (const i of order) { const r = rec.get(i); if (!r || r.scale !== scale) render(i); }
        clearTimeout(saveT); saveT = setTimeout(() => LS.set(key, cur), 400);
      }
      const sched = () => { if (!raf) raf = requestAnimationFrame(update); };
      scroll.addEventListener('scroll', sched, { passive: true });
      const goPage = (i, smooth) => { i = Math.max(0, Math.min(n - 1, i)); scroll.scrollTo({ top: offs[i] - 4, behavior: smooth ? 'smooth' : 'auto' }); };

      function setZoom(nz, fx, fy) {
        nz = Math.max(.5, Math.min(5, nz)); if (Math.abs(nz - z) < .001) return;
        const ratio = nz / z, sx = scroll.scrollLeft, sy = scroll.scrollTop;
        fx = fx ?? scroll.clientWidth / 2; fy = fy ?? scroll.clientHeight / 2;
        z = nz; layout();
        scroll.scrollLeft = (sx + fx) * ratio - fx; scroll.scrollTop = (sy + fy) * ratio - fy;
        update();
        const t = h('div', { class: 'mzv-hint' }, Math.round(z * 100) + '%'); body.append(t); setTimeout(() => t.remove(), 900);
      }
      // două degete
      const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      scroll.addEventListener('touchstart', e => {
        if (e.touches.length === 2) {
          const r = scroll.getBoundingClientRect();
          const fx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, fy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
          pinch = { d: dist(e.touches), z0: z, nz: z, fx, fy };
          box.style.transformOrigin = `${scroll.scrollLeft + fx}px ${scroll.scrollTop + fy}px`;
        }
      }, { passive: true });
      scroll.addEventListener('touchmove', e => {
        if (!pinch || e.touches.length !== 2) return;
        e.preventDefault();
        pinch.nz = Math.max(.5, Math.min(5, pinch.z0 * dist(e.touches) / pinch.d));
        box.style.transform = `scale(${pinch.nz / pinch.z0})`;
      }, { passive: false });
      const endPinch = e => {
        if (!pinch || e.touches.length >= 2) return;
        const p = pinch; pinch = null; box.style.transform = ''; box.style.transformOrigin = '';
        setZoom(p.nz, p.fx, p.fy);
      };
      scroll.addEventListener('touchend', endPinch); scroll.addEventListener('touchcancel', endPinch);
      scroll.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = scroll.getBoundingClientRect(); setZoom(z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      scroll.addEventListener('keydown', e => {
        if (e.key === '+' || e.key === '=') setZoom(z * 1.2); else if (e.key === '-') setZoom(z / 1.2);
        else if (e.key === 'PageDown') { e.preventDefault(); goPage(cur + 1); } else if (e.key === 'PageUp') { e.preventDefault(); goPage(cur - 1); }
      });
      addEventListener('resize', () => { if (!el.isConnected) return; layout(); update(); });

      title.onclick = async () => {
        const v = await ask(`mergi la pagina (1–${n})`, String(cur + 1), 'mergi');
        const k = parseInt(v, 10); if (k >= 1 && k <= n) goPage(k - 1, true);
      };

      // panou (căutare / cuprins)
      let panel = null;
      const closePanel = () => { panel?.remove(); panel = null; };
      const openPanel = (build) => { closePanel(); panel = h('div', { class: 'mzv-panel' }); build(panel); body.append(panel); };

      async function extractAll(onProg) {
        for (let i = 0; i < n; i++) {
          if (texts[i] != null) continue;
          try { const p = await pdf.getPage(i + 1); const tc = await p.getTextContent(); texts[i] = tc.items.map(t => t.str + (t.hasEOL ? '\n' : '')).join(' ').replace(/\s+/g, ' '); p.cleanup(); }
          catch { texts[i] = ''; }
          if (!el.isConnected) return;
          if (i % 8 === 0) { onProg?.(i + 1); await frame(); }
        }
        onProg?.(n);
      }
      function openSearch() {
        openPanel(pn => {
          const inp = h('input', { class: 'field', placeholder: 'caută în document', autocapitalize: 'none', spellcheck: 'false', value: hl });
          const st = h('div', { class: 'st' }), list = h('div', { class: 'pl' });
          pn.append(h('div', { class: 'ph' }, inp, h('button', { class: 'mzv-x', 'aria-label': 'închide', html: ic('x', ''), onclick: closePanel })), st, list);
          let tm = 0, done = 0;
          const run = () => {
            const q = norm(inp.value.trim()); hl = q; rec.forEach(r => applyHit(r.tl));
            list.innerHTML = '';
            if (!q) { st.textContent = done < n ? `indexez textul… ${done}/${n}` : 'scrie un cuvânt'; return; }
            let cnt = 0;
            for (let i = 0; i < n && cnt < 200; i++) {
              const t = texts[i]; if (!t) continue;
              const nt = norm(t); let at = nt.indexOf(q);
              while (at >= 0 && cnt < 200) {
                const s = Math.max(0, at - 30), e = Math.min(t.length, at + q.length + 50);
                const row = h('button', { class: 'mzv-row', onclick: () => { closePanel(); goPage(i, true); } });
                row.append(h('small', {}, 'pagina ' + (i + 1)));
                row.insertAdjacentHTML('beforeend', (s ? '…' : '') + esc(t.slice(s, at)) + '<mark>' + esc(t.slice(at, at + q.length)) + '</mark>' + esc(t.slice(at + q.length, e)) + (e < t.length ? '…' : ''));
                list.append(row); cnt++;
                at = nt.indexOf(q, at + q.length + 40);
              }
            }
            st.textContent = (cnt ? cnt + (cnt >= 200 ? '+ rezultate' : ' rezultate') : 'niciun rezultat') + (done < n ? ` · indexez ${done}/${n}` : '');
            if (cnt) anim.stagger?.(list, '.mzv-row');
          };
          inp.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
          run(); setTimeout(() => inp.focus(), 80);
          extractAll(k => { done = k; if (pn.isConnected) { clearTimeout(tm); tm = setTimeout(run, 200); } });
        });
      }

      let outline = null;
      try { outline = await pdf.getOutline(); } catch { /* fără cuprins */ }
      function openOutline() {
        openPanel(pn => {
          const list = h('div', { class: 'pl' });
          pn.append(h('div', { class: 'ph' }, h('div', { style: { flex: 1, fontSize: '22px', fontWeight: 200 } }, 'cuprins'), h('button', { class: 'mzv-x', 'aria-label': 'închide', html: ic('x', ''), onclick: closePanel })), list);
          const add = (items, d) => {
            for (const it of items) {
              if (list.childElementCount > 600) return;
              list.append(h('button', { class: 'mzv-row', style: { paddingLeft: (14 + d * 18) + 'px' }, onclick: async () => {
                try {
                  let dest = it.dest; if (typeof dest === 'string') dest = await pdf.getDestination(dest);
                  if (Array.isArray(dest)) { const idx = typeof dest[0] === 'object' ? await pdf.getPageIndex(dest[0]) : dest[0]; closePanel(); goPage(idx, true); }
                } catch { toast('nu pot merge la acest capitol'); }
              } }, it.title || '—'));
              if (it.items?.length) add(it.items, d + 1);
            }
          };
          add(outline, 0); anim.stagger?.(list, '.mzv-row');
        });
      }

      const btns = [
        { icon: 'search', label: 'caută', run: openSearch },
        ...(outline && outline.length ? [{ icon: 'listx', label: 'cuprins', run: openOutline }] : []),
        { icon: 'minus', label: 'micșorează', run: () => setZoom(z / 1.25) },
        { icon: 'plus', label: 'mărește', run: () => setZoom(z * 1.25) },
        { icon: 'moon', label: 'întunecat', run: () => { dark = !dark; LS.set('mzpdf-dark', dark); el.classList.toggle('mzv-dark', dark); } },
        dlButton(path, name),
      ];
      ctx.setBar(btns);

      layout();
      const saved = LS.get(key, 0);
      if (saved > 0 && saved < n) { scroll.scrollTop = offs[saved] - 4; cur = saved; toast(`continui de la pagina ${saved + 1}`); }
      update(); setTitle();
      scroll.focus({ preventScroll: true });
    });
  }

  // =============== Word ===============
  function readerBar(ctx, path, name, root, extra) {
    const fs = () => root.style.setProperty('--mzv-fs', LS.get('mzfs', 18) + 'px');
    fs();
    ctx.setBar([
      ...(extra || []),
      { icon: 'minus', label: 'text mai mic', run: () => { LS.set('mzfs', Math.max(12, LS.get('mzfs', 18) - 2)); fs(); } },
      { icon: 'plus', label: 'text mai mare', run: () => { LS.set('mzfs', Math.min(34, LS.get('mzfs', 18) + 2)); fs(); } },
      dlButton(path, name),
    ]);
  }
  function mzOpenDocx(path, name) {
    name = name || baseName(path);
    if (!/\.docx$/i.test(name)) return mzOpenOld(path, name);
    return shell(path, name, 'document', async ctx => {
      ctx.body.append(dots());
      try {
        await loadScript('vendor/mammoth/mammoth.browser.min.js');
        const buf = await getBuf(path);
        await frame();
        const r = await mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"] });
        const doc = h('article', { class: 'mzv-doc', html: sanitize(r.value) });
        if (!doc.textContent.trim() && !doc.querySelector('img')) return message(ctx, 'note', 'documentul pare gol', 'Nu am găsit text de afișat în acest fișier.', path, name);
        const rd = h('div', { class: 'mzv-read' }, doc);
        ctx.body.innerHTML = ''; ctx.body.append(rd);
        readerBar(ctx, path, name, rd);
        doc.style.animation = 'mzvIn .35s both';
      } catch (e) { message(ctx, 'note', 'nu pot citi documentul', (e && e.message) || 'Fișierul pare stricat.', path, name); }
    });
  }
  function mzOpenOld(path, name) {
    name = name || baseName(path);
    return shell(path, name, 'document', ctx => message(ctx, 'note', 'format vechi de document',
      'Fișierele .doc, .odt și .rtf nu se pot afișa direct aici. Descarcă fișierul și deschide-l cu o aplicație de birou, sau salvează-l ca .docx.', path, name));
  }

  // =============== Excel / CSV ===============
  function mzOpenSheet(path, name) {
    name = name || baseName(path);
    return shell(path, name, 'foaie de calcul', async ctx => {
      const { body } = ctx;
      body.append(dots());
      let wb;
      try {
        await loadScript('vendor/xlsx/xlsx.full.min.js');
        const buf = await getBuf(path); await frame();
        wb = /\.(csv|tsv)$/i.test(name) ? XLSX.read(decodeText(buf), { type: 'string', raw: false }) : XLSX.read(buf, { type: 'array', cellDates: true });
      } catch (e) { return message(ctx, 'file', 'nu pot citi foaia de calcul', (e && e.message) || 'Fișierul pare stricat.', path, name); }
      const names = wb.SheetNames;
      if (!names.length) return message(ctx, 'file', 'foaie goală', 'Fișierul nu conține nicio foaie.', path, name);

      const tabs = h('div', { class: 'mzv-tabs' });
      const q = h('input', { class: 'field', placeholder: 'caută în foaie', autocapitalize: 'none', spellcheck: 'false' });
      const cnt = h('div', { class: 'cnt' });
      const grid = h('div', { class: 'mzv-grid' });
      body.innerHTML = '';
      if (names.length > 1) body.append(tabs);
      body.append(h('div', { class: 'mzv-tool' }, q, cnt), grid);

      const sheets = {}; let S = null;
      const CH = 150;
      const isNum = s => /^[-+]?\d[\d\s.,]*%?$/.test(s);
      const toNum = s => parseFloat(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
      function loadSheet(nm) {
        if (sheets[nm]) return sheets[nm];
        let rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, raw: false, defval: '', blankrows: false });
        let nc = 0; for (let i = 0; i < Math.min(rows.length, 3000); i++) nc = Math.max(nc, rows[i].length);
        nc = Math.min(nc, 300);
        // taie coloanele goale de la coada foii
        while (nc > 1 && rows.slice(0, 3000).every(r => r[nc - 1] === '' || r[nc - 1] == null)) nc--;
        return (sheets[nm] = { name: nm, head: rows[0] || [], data: rows.slice(1), nc, sort: -1, dir: 1, q: '', view: null, shown: 0, hay: null, scrollTop: 0 });
      }
      function computeView() {
        let idx = S.data.map((_, i) => i);
        if (S.q) {
          if (!S.hay) S.hay = S.data.map(r => norm(r.join('\t')));
          const nq = norm(S.q); idx = idx.filter(i => S.hay[i].includes(nq));
        }
        if (S.sort >= 0) {
          const c = S.sort, d = S.dir, D = S.data;
          const allNum = idx.every(i => { const v = D[i][c]; return v === '' || v == null || isNum(String(v)); });
          idx.sort((a, b) => {
            let x = D[a][c], y = D[b][c];
            const ex = x === '' || x == null, ey = y === '' || y == null;
            if (ex || ey) return ex && ey ? 0 : ex ? 1 : -1;
            return d * (allNum ? toNum(x) - toNum(y) : String(x).localeCompare(String(y), 'ro', { numeric: true, sensitivity: 'base' }));
          });
        }
        S.view = idx;
      }
      let thead, tbody, table;
      function draw() {
        grid.innerHTML = '';
        computeView(); S.shown = 0;
        thead = h('thead'); tbody = h('tbody'); table = h('table', {}, thead, tbody);
        const tr = h('tr');
        for (let c = 0; c < S.nc; c++) {
          const th = h('th', { onclick: () => { if (S.sort === c) { if (S.dir === 1) S.dir = -1; else { S.sort = -1; S.dir = 1; } } else { S.sort = c; S.dir = 1; } draw(); } },
            String(S.head[c] ?? '') || ' ');
          if (S.sort === c) th.append(h('span', { class: 'ar' }, S.dir === 1 ? '▲' : '▼'));
          tr.append(th);
        }
        thead.append(tr); grid.append(table);
        more(); count();
        grid.scrollTop = 0;
      }
      function count() {
        const t = S.data.length.toLocaleString('ro'), v = S.view.length.toLocaleString('ro');
        cnt.textContent = (S.q ? `${v} din ${t}` : `${t}`) + ' rânduri · ' + S.nc + ' col.';
        if (S.q && !S.view.length) {
          grid.append(h('div', { class: 'mzv-msg', style: { marginTop: '60px' } }, h('p', {}, 'niciun rând nu conține „' + S.q + '”')));
        }
      }
      function more() {
        const end = Math.min(S.view.length, S.shown + CH), fr = document.createDocumentFragment();
        for (let k = S.shown; k < end; k++) {
          const r = S.data[S.view[k]], tr = document.createElement('tr');
          for (let c = 0; c < S.nc; c++) {
            const td = document.createElement('td'), v = r[c] == null ? '' : String(r[c]);
            td.textContent = v; if (v && isNum(v)) td.className = 'num';
            tr.append(td);
          }
          fr.append(tr);
        }
        tbody.append(fr); S.shown = end;
      }
      grid.addEventListener('scroll', () => {
        if (S && S.view && S.shown < S.view.length && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 800) more();
      }, { passive: true });
      let qt = 0;
      q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { S.q = q.value.trim(); draw(); }, 280); });
      function pick(nm) {
        if (S) S.scrollTop = grid.scrollTop;
        S = loadSheet(nm); q.value = S.q;
        [...tabs.children].forEach((b, i) => b.classList.toggle('on', names[i] === nm));
        draw();
      }
      names.forEach(nm => tabs.append(h('button', { onclick: () => pick(nm) }, nm)));
      pick(names[0]);
      ctx.setBar([
        { icon: 'top', label: 'la început', run: () => grid.scrollTo({ top: 0, left: 0, behavior: 'smooth' }) },
        { icon: 'search', label: 'caută', run: () => q.focus() },
        dlButton(path, name),
      ]);
    });
  }

  // =============== Markdown ===============
  function mdHtml(text, dir) {
    const raw = window.marked ? (marked.parse ? marked.parse(text, { gfm: true, breaks: false }) : marked(text)) : '<pre>' + esc(text) + '</pre>';
    return sanitize(raw, dir);
  }
  function wireLinks(doc, dir) {
    doc.querySelectorAll('li > input[type=checkbox]').forEach(x => { x.parentElement.style.listStyle = 'none'; });
    doc.addEventListener('click', e => {
      const a = e.target.closest('a'); if (!a) return;
      const href = a.getAttribute('href') || '';
      if (href.startsWith('#')) { e.preventDefault(); const t = doc.querySelector(CSS.escape ? '[id="' + href.slice(1) + '"]' : href); t?.scrollIntoView({ behavior: 'smooth' }); return; }
      if (/^(https?:|mailto:|tel:)/i.test(href)) return;
      e.preventDefault();
      const p = resolveRel(dir, decodeURI(href.split('#')[0]));
      openFile(p, { name: baseName(p) });
    });
  }
  async function mzOpenMd(path, name) {
    name = name || baseName(path);
    const dir = dirOf(path);
    return shell(path, name, 'citește', async ctx => {
      const draw = async () => {
        ctx.body.innerHTML = ''; ctx.body.append(dots());
        try {
          await loadScript('vendor/marked/marked.umd.js');
          const r = await fetch(fileUrl(path)); if (!r.ok) throw new Error('Nu am putut citi fișierul.');
          const text = await r.text();
          const doc = h('article', { class: 'mzv-doc sans', html: mdHtml(text, dir) });
          wireLinks(doc, dir);
          const rd = h('div', { class: 'mzv-read' }, doc);
          ctx.body.innerHTML = ''; ctx.body.append(rd);
          readerBar(ctx, path, name, rd, [{ icon: 'edit', label: 'editează', run: () => {
            const ed = openEditor(path, { code: false });
            const t = setInterval(() => { if (!ed.isConnected) { clearInterval(t); if (ctx.el.isConnected) draw(); } }, 400);
          } }]);
        } catch (e) { message(ctx, 'note', 'nu pot afișa fișierul', (e && e.message) || '', path, name); }
      };
      draw();
    });
  }
  // previzualizare din editor
  async function mzMdPreview(getText, path) {
    try { await loadScript('vendor/marked/marked.umd.js'); } catch (e) { return toast(e.message); }
    const dir = dirOf(path);
    return shell(path, baseName(path), 'previzualizare', ctx => {
      const doc = h('article', { class: 'mzv-doc sans', html: mdHtml(getText(), dir) });
      wireLinks(doc, dir);
      const rd = h('div', { class: 'mzv-read' }, doc);
      ctx.body.append(rd);
      readerBar(ctx, path, baseName(path), rd);
      ctx.setBar([
        { icon: 'back', label: 'înapoi la editor', run: ctx.close },
        { icon: 'minus', label: 'text mai mic', run: () => { LS.set('mzfs', Math.max(12, LS.get('mzfs', 18) - 2)); rd.style.setProperty('--mzv-fs', LS.get('mzfs', 18) + 'px'); } },
        { icon: 'plus', label: 'text mai mare', run: () => { LS.set('mzfs', Math.min(34, LS.get('mzfs', 18) + 2)); rd.style.setProperty('--mzv-fs', LS.get('mzfs', 18) + 'px'); } },
      ]);
    });
  }

  // =============== Distribuitor pentru openFile ===============
  function mzOpen(path, it) {
    const n = (it && it.name) || baseName(path), sz = (it && it.size) || 0;
    if (/\.pdf$/i.test(n)) { mzOpenPdf(path, n); return true; }
    if (/\.docx$/i.test(n)) { mzOpenDocx(path, n); return true; }
    if (/\.(doc|odt|rtf)$/i.test(n)) { mzOpenOld(path, n); return true; }
    if (/\.(xlsx|xlsm|xls|ods|csv|tsv)$/i.test(n) && sz < 60e6) { mzOpenSheet(path, n); return true; }
    if (/\.(md|markdown)$/i.test(n) && sz < 4e6) { mzOpenMd(path, n); return true; }
    return false;
  }

  // =============== Subtitrări pentru video ===============
  function srt2vtt(t) {
    t = t.replace(/\r\n?/g, '\n').replace(/^﻿/, '').replace(/\{\\an?\d\}/g, '');
    t = t.replace(/(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/g, (m, a, b) => a + '.' + b.padEnd(3, '0'));
    return 'WEBVTT\n\n' + t.trim() + '\n';
  }
  const LANG = { ro: 'română', en: 'engleză', fr: 'franceză', de: 'germană', es: 'spaniolă', it: 'italiană', hu: 'maghiară', ru: 'rusă', pt: 'portugheză' };
  async function mzSubs(video, item, stage) {
    const nm = item.name || baseName(item.path), base = nm.replace(/\.[^.]+$/, '');
    const reB = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('^' + reB + '(?:[._ -]([A-Za-z]{2,3}(?:[-_][A-Za-z]{2,4})?|[A-Za-z]+))?\\.(srt|vtt)$', 'i');
    let found = [];
    try {
      const r = await api('/ls?path=' + encodeURIComponent(dirOf(item.path)) + '&hidden=1');
      found = r.items.filter(i => !i.dir && re.test(i.name)).map(i => { const m = i.name.match(re); return { path: joinPath(r.path, i.name), name: i.name, lang: (m[1] || '').toLowerCase() }; });
    } catch { /* fără listă */ }
    if (!video.isConnected && !stage.isConnected) return;
    found.sort((a, b) => (b.lang === 'ro') - (a.lang === 'ro') || (a.lang === '') - (b.lang === ''));
    const tracks = []; let active = -1;
    const btn = h('button', { class: 'mzv-cc', 'aria-label': 'subtitrări', html: ic('cc', ''), style: { display: 'none' } });
    for (const ev of ['pointerdown', 'pointerup', 'click']) btn.addEventListener(ev, e => e.stopPropagation());
    stage.append(btn);
    const show = i => {
      active = i; tracks.forEach((t, k) => { t.el.track.mode = k === i ? 'showing' : 'disabled'; });
      btn.classList.toggle('on', i >= 0); LS.set('mzcc', i >= 0);
    };
    async function addTrack(buf, label, lang) {
      const txt = decodeText(buf);
      const vtt = /^WEBVTT/.test(txt.trim()) ? txt : srt2vtt(txt);
      const url = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
      const el = h('track', { kind: 'subtitles', label, srclang: lang || 'ro', src: url });
      video.append(el); tracks.push({ el, label, url });
      return tracks.length - 1;
    }
    for (const f of found) {
      try { const r = await fetch(fileUrl(f.path)); if (r.ok) await addTrack(await r.arrayBuffer(), LANG[f.lang] || f.lang || 'subtitrare', f.lang.slice(0, 2)); } catch { /* sărim */ }
    }
    video.addEventListener('emptied', () => tracks.forEach(t => URL.revokeObjectURL(t.url)), { once: true });
    const pickLocal = () => {
      const inp = h('input', { type: 'file', accept: '.srt,.vtt,text/vtt,application/x-subrip', style: { display: 'none' } });
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        const i = await addTrack(await f.arrayBuffer(), f.name, 'ro'); show(i); toast('subtitrare încărcată');
      };
      document.body.append(inp); inp.click(); setTimeout(() => inp.remove(), 60000);
    };
    btn.style.display = '';
    btn.onclick = () => {
      sheet('subtitrări', [
        { label: active >= 0 ? 'oprește subtitrările' : (tracks.length ? 'pornește subtitrările' : 'nu am găsit subtitrări aici'), run: () => { if (active >= 0) show(-1); else if (tracks.length) show(0); } },
        ...tracks.map((t, i) => ({ label: (i === active ? '● ' : '') + t.label, run: () => show(i) })),
        { label: 'alege alt fișier (.srt / .vtt)…', run: pickLocal },
      ]);
    };
    if (tracks.length) {
      const want = LS.get('mzcc', true);
      show(want ? 0 : -1);
      if (want) toast('subtitrări: ' + tracks[0].label);
    }
  }

  Object.assign(window, { mzOpen, mzOpenPdf, mzOpenDocx, mzOpenSheet, mzOpenMd, mzMdPreview, mzSubs });
})();
