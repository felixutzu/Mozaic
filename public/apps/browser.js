'use strict';
// Browser (Mozaic) cu două moduri:
//  • „telefon” (implicit): serverul aduce doar pagina, telefonul o afișează nativ — derulare fluidă, text clar, video local;
//  • „server”: un Chromium real pe server transmis ca imagine (pentru site-uri complicate: conturi Google, YouTube, aplicații web).
// Se trece automat pe server când o pagină nu merge pe telefon; alegerea se ține minte pe site.
(() => {
P.globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>';
P.kbd = '<rect x="2" y="6" width="20" height="12"/><path d="M6 10h0M10 10h0M14 10h0M18 10h0M7 14h10" stroke-linecap="round" stroke-width="2.2"/>';
P.tabs = '<rect x="3" y="7" width="14" height="14"/><path d="M7 3h14v14"/>';
P.phone = P.phone || '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>';
P.cloud = P.cloud || '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z"/>';
P.search = P.search || '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>';
P.more = P.more || '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>';

document.head.append(h('style', {}, `
.br-top { display: flex; gap: 4px; padding: 30px 6px 6px; background: var(--panel); flex: none; align-items: center; transition: margin-top .25s ease; position: relative; z-index: 3; }
.br-top.hid { margin-top: -84px; }
.br-url { flex: 1; min-width: 0; background: var(--bg); color: var(--fg); border: 2px solid transparent; padding: 8px 9px; font-size: 15px; outline: none; }
.br-url:focus { border-color: var(--accent); }
.br-ic { width: 40px; height: 40px; display: grid; place-items: center; flex: none; position: relative; }
.br-ic svg { width: 22px; height: 22px; }
.br-ic:active { color: var(--accent); }
.br-mode { width: 40px; height: 40px; display: grid; place-items: center; flex: none; background: var(--accent); color: #fff; transition: background .3s, transform .3s; }
.br-mode svg { width: 20px; height: 20px; }
.br-mode.srv { background: #555; }
.br-mode:active { transform: rotateY(180deg); }
.br-prog { height: 3px; background: var(--accent); width: 0; transition: width .4s, opacity .4s; flex: none; position: relative; z-index: 3; }
.br-stage { flex: 1; position: relative; overflow: hidden; background: #fff; }
.br-tel, .br-srv { position: absolute; inset: 0; }
.br-tel iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #fff; }
.br-msg { position: absolute; inset: 0; display: grid; place-items: center; color: #666; font-size: 16px; text-align: center; padding: 20px; background: #f4f4f4; z-index: 2; }
.br-tabs .item .x { width: 44px; height: 44px; display: grid; place-items: center; }
.br-tabs .item .x svg { width: 18px; height: 18px; }
.br-tabs .item.on .t1 { color: var(--accent); }
.br-tabs .tag { font-size: 11px; padding: 1px 5px; background: var(--panel); margin-right: 6px; color: var(--sub); }
.br-home { position: absolute; inset: 0; background: var(--bg); color: var(--fg); overflow-y: auto; padding: 22px 14px 40px; z-index: 1; }
.br-home h2 { font-weight: 200; font-size: 40px; margin: 6px 0 4px; letter-spacing: -1px; }
.br-home .sub { color: var(--sub); font-size: 13px; margin: 18px 0 8px; }
.br-dial { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.br-home > * { max-width: 1000px; margin-left: auto !important; margin-right: auto !important; }
.br-dial button { aspect-ratio: 1; background: var(--tile, var(--accent)); color: #fff; position: relative; display: flex; flex-direction: column; justify-content: flex-end; padding: 8px; text-align: left; font-size: 13px; overflow: hidden; }
.br-dial img { position: absolute; left: 50%; top: 42%; width: 34px; height: 34px; transform: translate(-50%, -50%); filter: drop-shadow(0 2px 6px rgba(0,0,0,.3)); }
.br-dial .ini { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); font-size: 34px; font-weight: 200; }
.br-recent .item .t2 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.br-switch { position: absolute; left: 12px; right: 12px; bottom: 16px; z-index: 4; background: rgba(0,0,0,.86); color: #fff; padding: 12px 14px; font-size: 14px; display: flex; gap: 12px; align-items: center; justify-content: space-between; animation: fxPop .35s backwards; }
.br-switch button { color: var(--accent); font-weight: 600; padding: 6px; }
.br-cnt { width: 40px; height: 40px; flex: none; display: grid; place-items: center; position: relative; }
.br-cnt b { min-width: 24px; height: 24px; padding: 0 3px; box-sizing: border-box; border: 2px solid var(--fg); display: grid; place-items: center; font-size: 13px; font-weight: 600; line-height: 1; transition: transform .25s cubic-bezier(.2,.8,.2,1), border-color .2s; }
.br-cnt:active b { transform: scale(.85); border-color: var(--accent); }
.br-sug { position: absolute; left: 0; right: 0; top: 0; z-index: 6; background: var(--panel); max-height: 70%; overflow-y: auto; box-shadow: 0 10px 24px rgba(0,0,0,.5); animation: fxPop .18s backwards; }
.br-sug button { display: flex; gap: 12px; align-items: center; width: 100%; min-height: 52px; padding: 6px 12px; text-align: left; border-bottom: 1px solid var(--line); }
.br-sug button:active, .br-lib .row:active { background: var(--accent); }
.br-fav { width: 34px; height: 34px; flex: none; background: var(--tile, #444); color: #fff; display: grid; place-items: center; font-weight: 300; font-size: 18px; position: relative; overflow: hidden; }
.br-fav img { width: 20px; height: 20px; position: absolute; }
.br-sug .tx, .br-lib .tx { min-width: 0; flex: 1; }
.br-sug .t1, .br-lib .t1 { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.br-sug .t2, .br-lib .t2 { font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.br-lib { display: flex; flex-direction: column; max-height: 78vh; min-height: 55vh; }
.br-lib .seg { display: flex; gap: 6px; margin: 8px 0; }
.br-lib .seg button { flex: 1; min-height: 44px; border: 1px solid var(--sub); font-size: 15px; }
.br-lib .seg button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.br-lib .list { flex: 1; overflow-y: auto; margin-top: 6px; }
.br-lib .row { display: flex; align-items: center; gap: 10px; min-height: 56px; border-bottom: 1px solid var(--line); }
.br-lib .row > button.go { flex: 1; min-width: 0; display: flex; gap: 10px; align-items: center; text-align: left; min-height: 56px; }
.br-lib .row > button.x { width: 44px; height: 44px; flex: none; display: grid; place-items: center; color: var(--sub); }
.br-lib .row > button.x svg { width: 18px; height: 18px; }
.br-lib .day { font-size: 12px; color: var(--accent); text-transform: lowercase; margin: 12px 0 2px; }
.br-read { position: absolute; inset: 0; background: var(--bg); color: var(--fg); overflow-y: auto; }
.br-read .rd { max-width: 680px; margin: 0 auto; padding: 56px 20px 90px; font-size: var(--rf, 19px); line-height: 1.65; font-weight: 300; }
.br-read h1 { font-weight: 200; font-size: 1.7em; line-height: 1.15; margin: 0 0 6px; letter-spacing: -.5px; }
.br-read .src { color: var(--sub); font-size: 13px; margin-bottom: 22px; }
.br-read p { margin: 0 0 1em; } .br-read h2, .br-read h3 { font-weight: 300; color: var(--accent); margin: 1.2em 0 .4em; line-height: 1.2; }
.br-read blockquote { margin: 0 0 1em; padding-left: 14px; border-left: 3px solid var(--accent); color: var(--sub); }
.br-read img { max-width: 100%; height: auto; display: block; margin: 0 0 1em; }
.br-read .rt { position: fixed; right: 10px; top: 10px; display: flex; gap: 6px; z-index: 2; }
.br-read .rt button { width: 44px; height: 44px; background: var(--panel); font-size: 15px; }
.tile .br-wb { flex: none; min-width: 40px; height: 40px; background: rgba(255,255,255,.2); color: #fff; display: grid; place-items: center; position: relative; overflow: hidden; font-size: 20px; font-weight: 300; transition: transform .12s; }
.tile .br-wb:active { transform: scale(.9); }
.tile .br-wb img { position: absolute; width: 22px; height: 22px; }
.tile .br-wbs { display: flex; gap: 6px; }
.tile .br-wl { display: flex; align-items: center; gap: 8px; padding: 0 12px; justify-content: flex-start; font-size: 14px; }
.tile .br-wl svg { width: 20px; height: 20px; }
`));

const HARD = /(^|\.)(google\.[a-z.]+|youtube\.com|wikipedia\.org|wikimedia\.org|youtu\.be|facebook\.com|instagram\.com|x\.com|twitter\.com|tiktok\.com|netflix\.com|whatsapp\.com|messenger\.com|discord\.com|spotify\.com|twitch\.tv|linkedin\.com|microsoft\.com|live\.com|office\.com|apple\.com|icloud\.com|amazon\.[a-z.]+|paypal\.com|revolut\.com|bancatransilvania\.ro|bt24\.ro|ing\.ro|brd\.ro|bcr\.ro|github\.com|chatgpt\.com|openai\.com|claude\.ai|figma\.com|notion\.so)$/i;
const DEF_DIAL = [
  { u: 'https://www.digi24.ro/', n: 'Digi24', c: '#004e9a' }, { u: 'https://ro.wikipedia.org/', n: 'Wikipedia', c: '#444' },
  { u: 'https://www.emag.ro/', n: 'eMAG', c: '#0068c8' }, { u: 'https://www.olx.ro/', n: 'OLX', c: '#002f34' },
  { u: 'https://hotnews.ro/', n: 'HotNews', c: '#c4161c' }, { u: 'https://www.youtube.com/', n: 'YouTube', c: '#cc0000' },
  { u: 'https://www.google.com/', n: 'Google', c: '#1a73e8' }, { u: 'https://news.ycombinator.com/', n: 'Hacker News', c: '#ff6600' },
  { u: 'https://www.meteoromania.ro/', n: 'ANM', c: '#2d89ef' },
];
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const favicon = u => { const hst = hostOf(u); return hst ? 'https://icons.duckduckgo.com/ip3/' + hst + '.ico' : ''; };
function toUrl(v) {
  v = String(v || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(v) && !/\s/.test(v)) return 'https://' + v;
  return 'https://www.bing.com/search?q=' + encodeURIComponent(v);
}
const modeFor = u => {
  const hst = hostOf(u), pm = prefs.br_mode || {};
  if (pm[hst]) return pm[hst];
  // site-urile mari nu merg prin proxy: se deschid în browserul adevărat al telefonului (calitate completă), nu ca imagine de pe server
  return HARD.test(hst) ? 'ext' : 'tel';
};

let TABN = 0;
const favImg = (u, n, col) => {
  const b = h('span', { class: 'br-fav', style: col ? { '--tile': col } : {} }, (n || hostOf(u) || '?')[0].toUpperCase());
  const img = h('img', { src: favicon(u), alt: '', referrerpolicy: 'no-referrer', onerror: () => img.remove(), onload: () => { b.firstChild.textContent = ''; } });
  b.append(img); return b;
};
const histAll = () => prefs.br_hist || prefs.br_recent || [];
const dayLbl = t => { const d = new Date(t), n = new Date(); const k = x => x.toDateString(); return k(d) === k(n) ? 'azi' : k(d) === k(new Date(n - 864e5)) ? 'ieri' : d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' }); };
function suggest(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const out = [], seen = new Set();
  const add = (x, tag) => { const k = x.u.replace(/\/$/, ''); if (seen.has(k)) return; if ((x.u + ' ' + (x.n || '')).toLowerCase().includes(q)) { seen.add(k); out.push({ ...x, tag }); } };
  (prefs.br_dial || DEF_DIAL).forEach(x => add(x, 'favorit'));
  histAll().forEach(x => add(x, ''));
  return out.slice(0, 6);
}
// extrage articolul dintr-o pagină (mod citire)
function extractArticle(html, base) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,nav,footer,header,aside,form,iframe,noscript,svg,button,select,[role=navigation],[aria-hidden=true]').forEach(e => e.remove());
  let root = doc.querySelector('article') || doc.querySelector('[itemprop=articleBody]') || doc.querySelector('main');
  if (!root) {
    let best = null, bs = 0;
    doc.body?.querySelectorAll('div,section').forEach(d => { const sc = [...d.children].filter(c => c.tagName === 'P').reduce((a, c) => a + c.textContent.length, 0); if (sc > bs) { bs = sc; best = d; } });
    root = best || doc.body;
  }
  const out = [];
  root?.querySelectorAll('h1,h2,h3,p,blockquote,li,img').forEach(e => {
    if (e.tagName === 'IMG') { let u = e.getAttribute('src') || ''; try { u = new URL(u, base).href; } catch { return; } if (/^https?:/.test(u) && (+e.getAttribute('width') || 300) >= 200) out.push(h('img', { src: '/api/pipe?url=' + encodeURIComponent(u), loading: 'lazy', alt: '' })); return; }
    const t = e.textContent.replace(/\s+/g, ' ').trim();
    if (t.length < (e.tagName === 'LI' ? 25 : /^H/.test(e.tagName) ? 3 : 40)) return;
    out.push(h(e.tagName === 'LI' ? 'p' : e.tagName.toLowerCase(), {}, (e.tagName === 'LI' ? '• ' : '') + t));
  });
  return { title: (doc.querySelector('h1')?.textContent || doc.title || '').replace(/\s+/g, ' ').trim(), nodes: out };
}

register({
  id: 'browser', name: 'Browser', icon: 'globe', color: '#0078d7',
  build(el, st) {
    // o singură dată: site-urile trimise automat pe server (imagine neclară) revin la modul implicit
    if (!prefs.br_v2) { const pm = prefs.br_mode || {}; for (const k of Object.keys(pm)) if (pm[k] === 'srv') delete pm[k]; prefs.br_v2 = 1; savePrefs(); }
    st.tabs = [];     // file pe telefon: { frame, hist:[], pos, title, url }
    st.cur = -1;
    st.mode = 'home'; // ce se vede acum: 'tel' | 'srv' | 'home'
    const url = h('input', { class: 'br-url', type: 'url', inputmode: 'url', placeholder: 'caută sau scrie o adresă', spellcheck: 'false', autocapitalize: 'none', autocomplete: 'off', enterkeyhint: 'go' });
    const prog = h('div', { class: 'br-prog' });
    const modeBtn = h('button', { class: 'br-mode', 'aria-label': 'schimbă modul (telefon / server)', onclick: () => switchMode() });
    const msg = h('div', { class: 'br-msg', style: { display: 'none' } }, '');
    const tel = h('div', { class: 'br-tel' });
    const srvStage = h('div', { class: 'br-srv' }, msg);
    const home = h('div', { class: 'br-home' });
    const stage = h('div', { class: 'br-stage' }, tel, srvStage, home);
    function hideSug() { sugBox.style.display = 'none'; }
    function showSug() {
      const l = suggest(url.value);
      if (!l.length) return hideSug();
      sugBox.replaceChildren(...l.map(x => h('button', { onmousedown: e => e.preventDefault(), onclick: () => { hideSug(); url.blur(); go(x.u); } },
        favImg(x.u, x.n), h('span', { class: 'tx' }, h('div', { class: 't1' }, (x.tag ? '★ ' : '') + (x.n || hostOf(x.u))), h('div', { class: 't2' }, x.u)))));
      sugBox.style.display = '';
    }
    const cnt = h('b', {}, '1');
    const cntBtn = h('button', { class: 'br-cnt', 'aria-label': 'file deschise', onclick: () => showTabs() }, cnt);
    const sugBox = h('div', { class: 'br-sug', style: { display: 'none' } });
    const top = h('div', { class: 'br-top' }, modeBtn, url, h('button', { class: 'br-ic', 'aria-label': 'reîncarcă', html: ic('refresh', ''), onclick: () => reload() }), cntBtn);
    const updCnt = () => { const n = Math.max(1, st.tabs.length + (rb?.state?.tabs?.length || 0)); cnt.textContent = n > 99 ? '99' : n; TABN = st.tabs.length + (rb?.state?.tabs?.length || 0); };
    st.updCnt = updCnt;

    // ---------- modul server (pornit doar la nevoie) ----------
    let rb = null;
    const getRb = () => {
      if (rb) { rb.connect(); return rb; }
      rb = new RemoteBrowser(srvStage, {
        status: t => { msg.style.display = t ? '' : 'none'; if (t) msg.textContent = t; },
        toast,
        download: name => notify('descărcare terminată', name + ' · în dosarul Downloads'),
        state: m => {
          const t = m.tabs[m.cur];
          if (st.mode === 'srv' && t && document.activeElement !== url) url.value = t.url === 'about:blank' ? '' : t.url;
          progDone(); st.renderTabs?.(); st.updCnt?.();
        },
      });
      rb.attachDesktopKeys(el);
      rb.connect();
      st.rb = rb;
      return rb;
    };

    // ---------- jetonul pentru modul telefon ----------
    st.tokT = 0;
    st.token = async () => {
      if (st.tok && Date.now() - st.tokT < 6 * 3600e3) return st.tok;
      const r = await api('/w/token'); st.tok = r.token; st.tokT = Date.now(); return st.tok;
    };
    const src = (tok, u) => '/w/' + tok + '/d?u=' + encodeURIComponent(u);

    function progStart() { prog.style.transition = 'none'; prog.style.opacity = 1; prog.style.width = '8%'; void prog.offsetWidth; prog.style.transition = ''; prog.style.width = '70%'; }
    function progDone() { prog.style.width = '100%'; setTimeout(() => { prog.style.opacity = 0; prog.style.width = '0'; }, 380); }
    function show(mode) {
      st.mode = mode;
      tel.style.visibility = mode === 'tel' ? '' : 'hidden';
      srvStage.style.visibility = mode === 'srv' ? '' : 'hidden';
      home.style.display = mode === 'home' ? '' : 'none';
      modeBtn.className = 'br-mode' + (mode === 'srv' ? ' srv' : '');
      modeBtn.innerHTML = ic(mode === 'srv' ? 'cloud' : 'phone', '');
      top.classList.remove('hid'); hideSug(); updCnt();
      if (mode === 'home') { url.value = ''; renderHome(); }
      else if (mode === 'tel') { const t = st.tabs[st.cur]; if (t) url.value = t.url || ''; st.tabs.forEach((x, i) => { x.frame.style.display = i === st.cur ? '' : 'none'; }); }
      else if (mode === 'srv') { const s = rb?.state; const t = s?.tabs?.[s.cur]; if (t) url.value = t.url; setTimeout(() => rb?.hello?.(), 50); }
    }

    // ---------- file pe telefon ----------
    function newTelTab(u) {
      const frame = h('iframe', { sandbox: 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads',
        allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', referrerpolicy: 'no-referrer' });
      const t = { frame, hist: [], pos: -1, title: '', url: '' };
      tel.append(frame);
      st.tabs.push(t);
      st.cur = st.tabs.length - 1;
      if (u) loadTel(t, u, true);
      return t;
    }
    async function loadTel(t, u, push) {
      if (push) { t.hist = t.hist.slice(0, t.pos + 1); t.hist.push(u); t.pos = t.hist.length - 1; }
      t.url = u; t.title = hostOf(u); t.alive = false;
      progStart();
      clearTimeout(t.watch);
      t.watch = setTimeout(() => { if (!t.alive && t === st.tabs[st.cur] && st.mode === 'tel') offerSrv(t.url); }, 15000);
      try { t.frame.src = src(await st.token(), u); } catch { toast('nu mă pot conecta la server'); }
      if (t === st.tabs[st.cur]) { url.value = u; show('tel'); }
      remember(u);
    }
    function closeTelTab(i) {
      const t = st.tabs[i]; if (!t) return;
      t.frame.remove(); st.tabs.splice(i, 1);
      if (st.cur >= st.tabs.length) st.cur = st.tabs.length - 1;
      if (!st.tabs.length) show('home'); else if (st.mode === 'tel') show('tel');
    }
    // mesaje de la paginile din cadre (doar de la cadrele noastre)
    st.onMsg = e => {
      const d = e.data; if (!d || d.mz !== 1) return;
      const t = st.tabs.find(x => x.frame.contentWindow === e.source); if (!t) return;
      if (d.t === 'nav') { // clic pe link în pagină
        const md = modeFor(d.url);
        if (md === 'srv') { toSrv(d.url, true); return; }
        if (md === 'ext') { openExt(d.url); return; }
        t.hist = t.hist.slice(0, t.pos + 1); t.hist.push(d.url); t.pos = t.hist.length - 1; t.url = d.url; t.alive = false;
        if (t === st.tabs[st.cur]) { url.value = d.url; progStart(); }
        remember(d.url);
      } else if (d.t === 'page') {
        t.alive = true;
        t.url = d.url; if (t.pos >= 0) t.hist[t.pos] = d.url;
        t.title = d.title || hostOf(d.url);
        if (t === st.tabs[st.cur] && st.mode === 'tel') { if (document.activeElement !== url) url.value = d.url; progDone(); }
        remember(d.url, t.title);
        if (t.zoom && t.zoom !== 1) t.frame.contentWindow?.postMessage({ mz: 1, t: 'zoom', v: t.zoom }, '*');
      } else if (d.t === 'url') { t.url = d.url; if (t === st.tabs[st.cur] && document.activeElement !== url) url.value = d.url; }
      else if (d.t === 'open') { newTelTab(d.url); show('tel'); toast('filă nouă'); }
      else if (d.t === 'fail') { t.alive = true; progDone(); offerSrv(d.url || t.url); }
      else if (d.t === 'scroll' && t === st.tabs[st.cur]) top.classList.toggle('hid', d.dir > 0 && d.y > 120);
    };
    addEventListener('message', st.onMsg);
    function openExt(u) {
      remember(u);
      window.open(u, '_blank', 'noopener');
      toast('deschis în browserul telefonului');
    }
    function offerSrv(u) {
      stage.querySelector('.br-switch')?.remove();
      const b = h('div', { class: 'br-switch' }, h('span', {}, 'pagina nu merge bine aici?'),
        h('button', { onclick: () => { b.remove(); (prefs.br_mode ||= {})[hostOf(u)] = 'ext'; savePrefs(); openExt(u); } }, 'în browser'),
        h('button', { onclick: () => { b.remove(); toSrv(u); } }, 'pe server'));
      stage.append(b); setTimeout(() => b.remove(), 10000);
    }
    function toSrv(u, auto) {
      const r = getRb();
      const go = () => (r.open ? r.newTab(u) : setTimeout(go, 250));
      go(); show('srv'); url.value = u; progStart();
      if (auto) toast('site complex · deschis pe server');
    }
    function switchMode() {
      const u = /^https?:/.test(url.value) ? url.value : null;
      if (st.mode === 'srv') {
        if (u) { (prefs.br_mode ||= {})[hostOf(u)] = 'tel'; savePrefs(); go(u, 'tel'); toast('pe telefon'); } else show(st.tabs.length ? 'tel' : 'home');
      } else if (u) { (prefs.br_mode ||= {})[hostOf(u)] = 'srv'; savePrefs(); toSrv(u); toast('pe server'); }
      else { getRb(); show('srv'); }
    }
    function go(raw, force) {
      const u = toUrl(raw); if (!u) return;
      const mode = force || modeFor(u);
      if (mode === 'srv') return toSrv(u);
      if (mode === 'ext') return openExt(u);
      const t = st.tabs[st.cur];
      if (t && (st.mode === 'tel' || !t.url)) loadTel(t, u, true);
      else newTelTab(u);
      show('tel');
    }
    function reload() {
      if (st.mode === 'srv') return rb?.reload();
      const t = st.tabs[st.cur]; if (t && t.url) loadTel(t, t.url, false);
    }
    function back() {
      if (st.mode === 'srv') return rb?.back();
      if (st.mode === 'home') { if (st.tabs[st.cur]?.url) show('tel'); return; }
      const t = st.tabs[st.cur]; if (!t) return;
      if (t.pos > 0) { t.pos--; loadTel(t, t.hist[t.pos], false); } else show('home');
    }
    function fwd() {
      if (st.mode === 'srv') return rb?.fwd();
      const t = st.tabs[st.cur]; if (t && t.pos < t.hist.length - 1) { t.pos++; loadTel(t, t.hist[t.pos], false); }
    }

    // ---------- pagina de start: plăci cu site-uri + recente ----------
    function remember(u, title) {
      if (!/^https?:/.test(u) || /bing\.com\/search/.test(u)) return;
      const r = (prefs.br_recent || []).filter(x => x.u !== u);
      r.unshift({ u, n: title || hostOf(u), t: Date.now() });
      prefs.br_recent = r.slice(0, 30);
      const hs = (prefs.br_hist || []).filter(x => x.u !== u); hs.unshift({ u, n: title || hostOf(u), t: Date.now() });
      prefs.br_hist = hs.slice(0, 400); savePrefs();
    }
    function renderHome() {
      home.innerHTML = '';
      const dial = prefs.br_dial || DEF_DIAL;
      const grid = h('div', { class: 'br-dial' }, dial.map(d => {
        const b = h('button', { style: { '--tile': d.c || 'var(--accent)' }, onclick: () => go(d.u) },
          h('span', { class: 'ini' }, (d.n || '?')[0]), d.n);
        const img = h('img', { src: favicon(d.u), alt: '', referrerpolicy: 'no-referrer', onerror: () => img.remove(), onload: () => b.querySelector('.ini')?.remove() });
        b.append(img);
        longPress(b, () => sheet(d.n, [
          { label: 'deschide în browserul telefonului', run: () => openExt(d.u) },
          { label: 'deschide aici (prin Mozaic)', run: () => go(d.u, 'tel') },
          { label: 'deschide pe server', run: () => toSrv(d.u) },
          { label: 'scoate de pe pagina de start', danger: true, run: () => { prefs.br_dial = dial.filter(x => x !== d); savePrefs(); renderHome(); } },
        ]));
        return b;
      }));
      const recent = h('div', { class: 'br-recent' }, (prefs.br_recent || []).slice(0, 12).map(r =>
        h('button', { class: 'item', style: { width: '100%', textAlign: 'left' }, onclick: () => go(r.u) },
          h('div', { class: 'tx' }, h('div', { class: 't1' }, r.n), h('div', { class: 't2' }, r.u)))));
      home.append(...[h('h2', {}, 'browser'),
        h('div', { class: 'sub', style: { marginTop: 0 } }, 'pe telefon: rapid și clar · pe server (butonul din stânga): pentru site-uri complicate'),
        h('div', { class: 'sub' }, h('span', {}, 'favorite  '), h('button', { class: 'acc', style: { minHeight: '44px', padding: '0 8px' }, onclick: () => library('fav') }, 'caută în favorite și istoric ›')), grid,
        (prefs.br_recent || []).length ? h('div', { class: 'sub' }, 'recente') : null, recent].filter(Boolean));
      requestAnimationFrame(() => { anim.stagger(grid); anim.stagger(recent); });
    }

    // ---------- meniu ----------
    function curUrl() { return st.mode === 'srv' ? (rb?.state?.tabs?.[rb.state.cur]?.url || url.value) : st.mode === 'tel' ? (st.tabs[st.cur]?.url || '') : ''; }
    function menu() {
      const u = curUrl();
      const items = [];
      if (u) {
        const isFav = (prefs.br_dial || DEF_DIAL).some(d => d.u.replace(/\/$/, '') === u.replace(/\/$/, ''));
        if (st.mode === 'tel') items.push({ label: 'mod citire (doar textul articolului)', run: () => reader(u) });
        items.push({ label: isFav ? 'scoate din favorite' : 'adaugă la favorite', run: () => { if (isFav) { prefs.br_dial = (prefs.br_dial || DEF_DIAL).filter(d => d.u.replace(/\/$/, '') !== u.replace(/\/$/, '')); savePrefs(); toast('scos din favorite'); } else { const d = (prefs.br_dial || DEF_DIAL).slice(); d.unshift({ u, n: ((st.mode === 'tel' && st.tabs[st.cur]?.title) || hostOf(u)).slice(0, 24) }); prefs.br_dial = d.slice(0, 60); savePrefs(); toast('★ adăugat la favorite'); } } });
        items.push({ label: 'deschide în browserul telefonului', run: () => window.open(u, '_blank', 'noopener') });
        items.push({ label: st.mode === 'srv' ? 'mută pe telefon' : 'mută pe server', run: switchMode });
        items.push({ label: 'citește mai târziu', run: () => openApp('citeste', { url: u }) });
        items.push({ label: 'descarcă pe server', run: () => openApp('descarcari', { url: u }) });
        if (navigator.share) items.push({ label: 'partajează', run: () => navigator.share({ url: u }).catch(() => {}) });
        items.push({ label: 'copiază adresa', run: () => navigator.clipboard?.writeText(u).then(() => toast('copiat')) });
      }
      if (st.mode === 'tel') { items.push({ label: 'text mai mare', run: () => zoom(0.1) }); items.push({ label: 'text mai mic', run: () => zoom(-0.1) }); }
      if (st.mode === 'srv') items.push({ label: 'tastatură', run: () => rb?.showKeyboard() });
      items.push({ label: 'favorite și istoric', run: () => library() });
      items.push({ label: 'descărcări', run: () => openApp('descarcari') });
      items.push({ label: 'pagina de start', run: () => show('home') });
      sheet('browser', items);
    }
    function zoom(d) {
      const t = st.tabs[st.cur]; if (!t) return;
      t.zoom = Math.round(Math.max(0.6, Math.min(2, (t.zoom || 1) + d)) * 10) / 10;
      t.frame.contentWindow?.postMessage({ mz: 1, t: 'zoom', v: t.zoom }, '*');
      toast(Math.round(t.zoom * 100) + '%');
    }

    function library(start) {
      let tab = start || 'fav', q = '';
      dialog((b, close) => {
        const inp = h('input', { class: 'field', type: 'search', placeholder: 'caută după nume sau adresă…', autocomplete: 'off', oninput: () => { q = inp.value.trim().toLowerCase(); draw(); } });
        const segs = h('div', { class: 'seg' }, [['fav', '★ favorite'], ['hist', 'istoric']].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; segs.querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i === (k === 'fav' ? 0 : 1))); draw(); } }, l)));
        const list = h('div', { class: 'list' });
        const match = x => !q || (x.u + ' ' + (x.n || '')).toLowerCase().includes(q);
        function row(x, del) {
          return h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => { close(); go(x.u); } }, favImg(x.u, x.n, x.c),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, x.n || hostOf(x.u)), h('div', { class: 't2' }, x.u))),
            h('button', { class: 'x', 'aria-label': 'șterge', html: ic('x', ''), onclick: () => del() }));
        }
        function draw() {
          list.replaceChildren();
          if (tab === 'fav') {
            const d = prefs.br_dial || DEF_DIAL;
            const m = d.filter(match);
            m.forEach(x => list.append(row(x, () => { prefs.br_dial = d.filter(y => y !== x); savePrefs(); draw(); })));
            if (!m.length) list.append(h('div', { class: 'sub', style: { padding: '18px 0' } }, q ? 'Niciun favorit nu se potrivește.' : 'Niciun favorit. Din meniu: „adaugă la favorite”.'));
          } else {
            const hs = histAll(), m = hs.filter(match).slice(0, 150);
            let last = '';
            m.forEach(x => { const dl = dayLbl(x.t || 0); if (dl !== last) { last = dl; list.append(h('div', { class: 'day' }, dl)); } list.append(row(x, () => { prefs.br_hist = histAll().filter(y => y !== x); prefs.br_recent = (prefs.br_recent || []).filter(y => y.u !== x.u); savePrefs(); draw(); })); });
            if (!m.length) list.append(h('div', { class: 'sub', style: { padding: '18px 0' } }, q ? 'Nimic în istoric pentru căutarea asta.' : 'Istoricul e gol.'));
          }
          anim.stagger(list);
        }
        b.append(h('div', { class: 'br-lib' }, h('h3', {}, 'favorite și istoric'), inp, segs, list,
          h('div', { class: 'row', style: { borderBottom: 0, gap: '8px', paddingTop: '8px' } },
            h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => { if (tab === 'hist') { if (await confirmBox('ștergi tot istoricul?', 'Favoritele rămân.', 'șterge')) { prefs.br_hist = []; prefs.br_recent = []; savePrefs(); draw(); } } else toast('apasă × pe un favorit ca să-l scoți'); } }, tab === 'hist' ? 'șterge istoricul' : 'ajutor'),
            h('button', { class: 'btn acc', style: { flex: 1 }, onclick: () => close() }, 'închide'))));
        draw();
      });
    }
    st.library = library;
    async function reader(u) {
      const t = toast('pregătesc pagina pentru citit…', 20000);
      try {
        const r = await api('/fetch?url=' + encodeURIComponent(u));
        t.remove?.();
        const a = extractArticle(r.text || '', r.url || u);
        if (a.nodes.filter(n => n.tagName === 'P').length < 2) return toast('nu găsesc un articol în pagina asta');
        let fs = +prefs.br_rf || 19;
        const rd = h('div', { class: 'rd' }, h('h1', {}, a.title || hostOf(u)), h('div', { class: 'src' }, hostOf(u)), ...a.nodes);
        const box = h('div', { class: 'br-read' }, rd);
        const setF = d => { fs = Math.max(14, Math.min(32, fs + d)); prefs.br_rf = fs; savePrefs(); box.style.setProperty('--rf', fs + 'px'); };
        box.style.setProperty('--rf', fs + 'px');
        const close = () => { box.remove(); };
        box.append(h('div', { class: 'rt' }, h('button', { onclick: () => setF(-2), 'aria-label': 'text mai mic' }, 'A−'), h('button', { onclick: () => setF(2), 'aria-label': 'text mai mare' }, 'A+'), h('button', { onclick: close, 'aria-label': 'închide', html: ic('x', '') })));
        stage.append(box); anim.pop?.(rd);
      } catch (e) { t.remove?.(); toast('nu am putut citi pagina'); }
    }

    function showTabs() {
      const box = h('div', { class: 'br-tabs' });
      let close = () => {};
      st.renderTabs = () => {
        box.innerHTML = '';
        st.tabs.forEach((t, i) => box.append(h('div', { class: 'item' + (st.mode === 'tel' && i === st.cur ? ' on' : '') },
          h('button', { class: 'tx', style: { textAlign: 'left' }, onclick: () => { st.cur = i; show(t.url ? 'tel' : 'home'); close(); } },
            h('div', { class: 't1' }, h('span', { class: 'tag' }, 'telefon'), t.title || 'filă nouă'), h('div', { class: 't2', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.url || 'pagina de start')),
          h('button', { class: 'x', 'aria-label': 'închide fila', html: ic('x', ''), onclick: () => { closeTelTab(i); st.renderTabs(); } }))));
        const s = rb?.state;
        (s?.tabs || []).forEach((t, i) => box.append(h('div', { class: 'item' + (st.mode === 'srv' && i === s.cur ? ' on' : '') },
          h('button', { class: 'tx', style: { textAlign: 'left' }, onclick: () => { rb.tab(i); show('srv'); close(); } },
            h('div', { class: 't1' }, h('span', { class: 'tag' }, 'server'), t.title || 'filă nouă'), h('div', { class: 't2' }, t.url)),
          h('button', { class: 'x', 'aria-label': 'închide fila', html: ic('x', ''), onclick: () => rb.closeTab(i) }))));
        if (!box.children.length) box.append(h('div', { class: 'sub', style: { padding: '14px 0' } }, 'Nicio filă deschisă.'));
        box.append(h('div', { style: { display: 'flex', gap: '8px', marginTop: '12px' } },
          h('button', { class: 'btn acc', style: { flex: 1 }, onclick: () => { close(); newTab(); } }, 'filă nouă'),
          st.tabs.length > 1 ? h('button', { class: 'btn', style: { flex: 1 }, onclick: () => { while (st.tabs.length) closeTelTab(0); st.renderTabs(); } }, 'închide toate') : null));
        updCnt();
      };
      dialog((b, c) => { close = () => c(); b.append(h('h3', {}, 'file deschise'), box); st.renderTabs(); }).then(() => { st.renderTabs = null; });
    }
    function newTab() { newTelTab(null); show('home'); setTimeout(() => url.focus(), 100); }

    stage.append(sugBox);
    el.append(top, prog, stage, appbar([
      { icon: 'back', label: 'înapoi', run: back },
      { icon: 'fwd', label: 'înainte', run: fwd },
      { icon: 'tabs', label: 'file', run: showTabs },
      { icon: 'plus', label: 'filă nouă', run: newTab },
      { icon: 'more', label: 'meniu', run: menu },
    ]));
    url.addEventListener('focus', () => url.select());
    url.addEventListener('input', showSug);
    url.addEventListener('blur', () => setTimeout(hideSug, 200));
    url.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); url.blur(); hideSug();
      if (st.mode === 'srv') { const u = toUrl(url.value); if (u) { rb.nav(u); progStart(); } } else go(url.value);
    });
    st.go = go;
    show('home');
  },
  show(el, st, arg) {
    if (st.rb && st.mode === 'srv') { st.rb.connect(); setTimeout(() => st.rb.hello(), 380); }
    if (arg) setTimeout(() => st.go(typeof arg === 'string' ? arg : arg.url), 50);
  },
  hide(el, st) { st.rb?.close(); },
  live(L) {
    const uniq = []; for (const r of histAll()) { const k = hostOf(r.u); if (k && !uniq.some(x => hostOf(x.u) === k)) uniq.push(r); if (uniq.length >= 4) break; }
    const bd = L.tile.querySelector('.badge'); if (bd) bd.textContent = TABN > 1 ? String(TABN) : '';
    if (L.size === 's') { L.hasBack = false; return; }
    L.hasBack = false;
    const sites = uniq.slice(0, L.size === 'w' ? 4 : 3).map(r => {
      const b = h('button', { class: 'br-wb', 'aria-label': r.n || hostOf(r.u), onclick: e => { e.stopPropagation(); vibrate(); openApp('browser', r.u); } }, (r.n || hostOf(r.u) || '?')[0].toUpperCase());
      const img = h('img', { src: favicon(r.u), alt: '', referrerpolicy: 'no-referrer', onerror: () => img.remove(), onload: () => { b.firstChild.textContent = ''; } });
      b.append(img); return b;
    });
    const search = h('button', { class: 'br-wb br-wl', onclick: async e => { e.stopPropagation(); const v = await ask('caută sau scrie o adresă', ''); if (v) openApp('browser', v); } }, h('span', { html: ic('search', '') }), 'caută pe net…');
    L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, padding: '10px 10px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch' } },
      h('div', { class: 'small', style: { textAlign: 'left' } }, TABN > 1 ? TABN + ' file deschise' : uniq.length ? 'ultimele site-uri' : 'browser'),
      sites.length ? h('div', { class: 'br-wbs' }, ...sites) : h('div', { class: 'small', style: { textAlign: 'left' } }, 'încă n-ai vizitat niciun site'),
      search));
  },
  kill(st) { st.rb?.close(); removeEventListener('message', st.onMsg); },
});
})();
