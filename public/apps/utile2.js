'use strict';
// Utile 2 — Traducător (Google/MyMemory prin /fetch), Rețete (TheMealDB), Filme și seriale (TVmaze).
((h0) => {
// h care ignoră null/false printre copii
const h = (t, a, ...k) => h0(t, a, ...k.filter(x => x != null && x !== false));

// ---------- Iconițe ----------
const addIc = o => { for (const k in o) if (!P[k]) P[k] = o[k]; };
addIc({
  translate: '<path d="M3 5h11M8.5 3v2M5 5c1 4 4 7 8 8M12 5c-1 4-4 7-8 9M13 21l4.5-11L22 21M14.8 17h5.4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  copy: '<rect x="8" y="8" width="12" height="13"/><path d="M16 8V3H4v13h4"/>',
  star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.3l-5.6 3.1 1.1-6.3-4.5-4.4 6.2-.9z"/>',
  swap: '<path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/>',
  chef: '<path d="M7 14V20h10v-6M6.5 14A4 4 0 0 1 7 6a4.5 4.5 0 0 1 10 0 4 4 0 0 1 .5 8z"/><path d="M7 17h10"/>',
  film: '<rect x="3" y="4" width="18" height="16"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
  tvs: '<rect x="3" y="6" width="18" height="12"/><path d="M9 3l3 3 3-3"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6 6 0 0 1 3.5 6"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
});

// ---------- Ajutoare comune ----------
const sty = css => document.head.append(h('style', {}, css));
const pad2 = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
async function jget(u) {
  const r = await api('/fetch?url=' + encodeURIComponent(u));
  if (r.status >= 400) throw new Error('HTTP ' + r.status);
  return JSON.parse(r.text);
}
// imagine cu fundal colorat care apare lin când se încarcă
function pic(url, cls = '', alt = '') {
  const d = h('div', { class: 'u2-pic ' + cls });
  if (url) {
    const im = h('img', { alt, loading: 'lazy', decoding: 'async' });
    im.onload = () => d.classList.add('on');
    im.onerror = () => { im.remove(); d.classList.add('bad'); };
    im.src = url;
    d.append(im);
  } else d.classList.add('bad');
  return d;
}
function netErr(retry, text) {
  return emptyState({ icon: 'wifi', title: 'nu ajung la internet', text: text || 'Verifică conexiunea sau încearcă peste câteva clipe.', action: { label: 'încearcă din nou', run: retry }, color: '#e51400' });
}
const loading = () => h('div', { style: { padding: '30px 0' } }, anim.dots());
function render(box, ...kids) { box.replaceChildren(...kids.filter(Boolean)); anim.stagger(box); }
function subLayer(app, title, body, extraBar = []) {
  return layer((el, close) => {
    const head = appHead(app, title);
    el.append(head.el, h('div', { class: 'app-body' }, body), appbar([{ icon: 'back', label: 'înapoi', run: close }, ...extraBar]));
  });
}
const strip = s => s ? new DOMParser().parseFromString(String(s), 'text/html').body.textContent.replace(/\s+\n/g, '\n').trim() : '';
const store = (k, d) => (prefs[k] == null ? (prefs[k] = d) : prefs[k]);

sty(`
.u2-pic{position:relative;overflow:hidden;background:linear-gradient(135deg,#2a2a2a,#161616)}
.u2-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .45s}
.u2-pic.on img{opacity:1}
.u2-pic.bad::after{content:'';position:absolute;inset:0;background:radial-gradient(circle at 30% 30%,color-mix(in srgb,var(--accent) 50%,#222),#151515)}
.u2-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0 10px}
.u2-chips::-webkit-scrollbar{display:none}
.u2-chip{flex:none;min-height:44px;padding:0 16px;background:var(--panel);font-size:16px;font-weight:300;white-space:nowrap;transition:background .2s,transform .15s}
.u2-chip.on{background:var(--accent);color:#fff}
.u2-chip:active{transform:scale(.95)}
.u2-fab{position:absolute;width:46px;height:46px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:grid;place-items:center}
.u2-fab svg{width:22px;height:22px}
.u2-fab.on{background:var(--accent)}
.u2-sec{font-size:22px;font-weight:300;margin:22px 0 10px}
`);

// =====================================================================
// TRADUCĂTOR
// =====================================================================
const LANGS = [['ro', 'română'], ['en', 'engleză'], ['fr', 'franceză'], ['de', 'germană'], ['it', 'italiană'], ['es', 'spaniolă'], ['hu', 'maghiară'], ['pt', 'portugheză'],
  ['nl', 'olandeză'], ['pl', 'poloneză'], ['cs', 'cehă'], ['sv', 'suedeză'], ['el', 'greacă'], ['bg', 'bulgară'], ['sr', 'sârbă'], ['uk', 'ucraineană'], ['ru', 'rusă'],
  ['tr', 'turcă'], ['ar', 'arabă'], ['zh-CN', 'chineză'], ['ja', 'japoneză'], ['ko', 'coreeană']];
const LN = c => c === 'auto' ? 'detectează' : (LANGS.find(l => l[0] === c) || [c, c])[1];
const SPEECH = { ro: 'ro-RO', en: 'en-US', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', es: 'es-ES', hu: 'hu-HU', pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL', cs: 'cs-CZ', sv: 'sv-SE', el: 'el-GR', bg: 'bg-BG', sr: 'sr-RS', uk: 'uk-UA', ru: 'ru-RU', tr: 'tr-TR', ar: 'ar-SA', 'zh-CN': 'zh-CN', ja: 'ja-JP', ko: 'ko-KR' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const trCache = new Map();

function trChunks(t, max = 1200) {
  const parts = t.match(/[^.!?\n]+[.!?\n]*\s*/g) || [t];
  const out = []; let cur = '';
  for (let p of parts) {
    while (p.length > max) { out.push(p.slice(0, max)); p = p.slice(max); }
    if ((cur + p).length > max) { out.push(cur); cur = p; } else cur += p;
  }
  if (cur) out.push(cur);
  return out;
}
async function gChunk(q, from, to) {
  const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=' + encodeURIComponent(from) + '&tl=' + encodeURIComponent(to) + '&q=' + encodeURIComponent(q);
  const j = await jget(u);
  return { text: j[0].map(s => s[0]).join(''), det: j[2] };
}
async function mChunk(q, from, to) {
  const lp = (from === 'auto' ? 'Autodetect' : from) + '|' + to;
  const j = await jget('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q.slice(0, 480)) + '&langpair=' + encodeURIComponent(lp));
  if (j.responseStatus && Number(j.responseStatus) !== 200) throw new Error('mm');
  return { text: j.responseData.translatedText, det: null };
}
// traduce un text; întoarce { text, det }
async function gtr(text, from, to) {
  text = String(text || '').trim();
  if (!text) return { text: '', det: from };
  if (from === to) return { text, det: from };
  const key = from + '|' + to + '|' + text;
  if (trCache.has(key)) return trCache.get(key);
  try { const o = JSON.parse(localStorage.getItem('mozaic-tr-cache') || '{}')[key]; if (o) { trCache.set(key, o); return o; } } catch { /* nimic */ }
  let out = '', det = from === 'auto' ? null : from;
  for (const c of trChunks(text)) {
    let r;
    try { r = await gChunk(c, from, to); }
    catch { r = await mChunk(c, from, to); }
    out += r.text; det = det || r.det;
  }
  const res = { text: out.trim(), det };
  if (trCache.size > 300) trCache.clear();
  trCache.set(key, res);
  if (text.length < 400 && res.text) {
    try {
      const m = JSON.parse(localStorage.getItem('mozaic-tr-cache') || '{}'); m[key] = res;
      const ks = Object.keys(m); if (ks.length > 150) for (const k of ks.slice(0, ks.length - 150)) delete m[k];
      localStorage.setItem('mozaic-tr-cache', JSON.stringify(m));
    } catch { /* plin */ }
  }
  return res;
}
const TR = { from: 'ro', to: 'en', det: null, seq: 0 };
if (Array.isArray(prefs.tr_pair)) { TR.from = prefs.tr_pair[0]; TR.to = prefs.tr_pair[1]; }
const trHist = () => store('tr_hist', []);
const trFav = () => store('tr_fav', []);
const sameE = (e, a, b, f, t) => e.a === a && e.b === b && e.f === f && e.t === t;

function speak(text, code) {
  try {
    speechSynthesis.cancel();
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH[code] || code; u.rate = .95;
    speechSynthesis.speak(u);
  } catch { toast('Rostirea nu e disponibilă pe acest telefon.'); }
}
function listen(code, cb) {
  if (!SR) { toast('Dictarea nu e disponibilă în acest browser.'); cb.onEnd && cb.onEnd(); return null; }
  const r = new SR();
  r.lang = SPEECH[code] || code; r.interimResults = true; r.continuous = false;
  r.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; cb.onText(t, e.results[e.results.length - 1].isFinal); };
  r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Permite microfonul ca să poți dicta.'); else if (e.error === 'network') toast('Dictarea are nevoie de internet.'); };
  r.onend = () => cb.onEnd && cb.onEnd();
  try { r.start(); } catch { cb.onEnd && cb.onEnd(); return null; }
  return r;
}
function pickLang(withAuto, cur) {
  return dialog((box, close) => {
    const g = h('div', { class: 'tr-pick' });
    const items = (withAuto ? [['auto', 'detectează']] : []).concat(LANGS);
    for (const [c, n] of items) g.append(h('button', { class: 'tr-pk' + (c === cur ? ' on' : ''), onclick: () => close(c) }, h('b', {}, c === 'auto' ? 'A' : c.slice(0, 2).toUpperCase()), n));
    box.append(h('h3', {}, 'alege limba'), g);
    setTimeout(() => anim.stagger(g), 30);
  });
}

sty(`
.tr-langs{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.tr-lang{flex:1;min-height:52px;background:var(--panel);font-size:20px;font-weight:300;overflow:hidden;position:relative;text-align:center}
.tr-lang span{display:block}
.tr-lang small{display:block;font-size:11px;color:var(--sub);letter-spacing:.06em;text-transform:uppercase}
.tr-lang:active{background:var(--accent)}
.tr-swap{width:48px;height:48px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none;transition:transform .5s cubic-bezier(.2,1.3,.4,1)}
.tr-swap svg{width:22px;height:22px;transform:rotate(90deg)}
.tr-card{background:var(--panel);padding:14px 16px;margin-bottom:12px;position:relative}
.tr-ta{width:100%;background:transparent;color:var(--fg);border:0;outline:0;resize:none;font:inherit;font-size:24px;font-weight:300;line-height:1.3;min-height:110px}
.tr-ta::placeholder{color:var(--sub)}
.tr-row{display:flex;align-items:center;gap:6px;margin-top:6px}
.tr-row .sp{flex:1}
.tr-ib{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:var(--fg);transition:transform .15s,background .2s;flex:none}
.tr-ib svg{width:22px;height:22px}
.tr-ib:active{transform:scale(.88)}
.tr-ib.on{color:var(--accent)}
.tr-ib.rec{background:#e51400;color:#fff;animation:trRec 1s ease-in-out infinite}
@keyframes trRec{50%{transform:scale(1.14)}}
.tr-out{border-left:4px solid var(--accent);min-height:120px}
.tr-out .tx{font-size:26px;font-weight:300;line-height:1.3;word-break:break-word;animation:trFade .35s}
.tr-out .tx.ph{color:var(--sub);font-size:17px}
.tr-det{font-size:12px;color:var(--accent);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px}
@keyframes trFade{from{opacity:0;transform:translateY(8px)}}
.tr-conv-btn{width:100%;min-height:56px;background:var(--accent);color:#fff;font-size:20px;font-weight:300;display:flex;align-items:center;justify-content:center;gap:10px}
.tr-conv-btn svg{width:24px;height:24px}
.tr-hi{background:var(--panel);padding:12px 14px;margin-bottom:8px;display:flex;gap:6px;align-items:center}
.tr-hi .m{flex:1;min-width:0;min-height:44px;text-align:left}
.tr-hi .a{font-size:16px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-hi .b{font-size:20px;font-weight:300;line-height:1.25;margin:2px 0}
.tr-hi .l{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
.tr-pick{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:62vh;overflow-y:auto}
.tr-pk{min-height:50px;background:#222;display:flex;gap:10px;align-items:center;padding:0 10px;font-size:17px;font-weight:300;text-align:left}
.tr-pk b{font-size:12px;width:26px;color:var(--accent);font-weight:600}
.tr-pk.on{background:var(--accent)}
.tr-pk.on b{color:#fff}
.tr-convL{background:#000}
.tr-half{flex:1;display:flex;flex-direction:column;padding:14px 16px;min-height:0;position:relative}
.tr-half.top{transform:rotate(180deg);background:#101010}
.tr-hl{display:flex;align-items:center;gap:10px}
.tr-chip{min-height:40px;padding:0 14px;background:var(--accent);color:#fff;font-size:15px}
.tr-msg{flex:1;display:flex;align-items:center;font-size:32px;font-weight:300;line-height:1.2;overflow-y:auto;word-break:break-word;min-height:0}
.tr-msg.sm{font-size:23px}
.tr-msg.ph{color:#555;font-size:18px}
.tr-own{font-size:14px;color:var(--sub);min-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-ir{display:flex;gap:8px;align-items:center;margin-top:8px}
.tr-ir input{flex:1;min-width:0;height:48px;background:#1d1d1d;color:#fff;border:0;outline:0;padding:0 12px;font-size:17px}
.tr-mic{width:56px;height:56px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none}
.tr-mic svg{width:26px;height:26px}
.tr-mic.rec{background:#e51400;animation:trRec 1s ease-in-out infinite}
.tr-mid{flex:none;height:52px;background:var(--accent);display:flex;align-items:center;justify-content:space-between;padding:0 8px;color:#fff;font-size:15px;font-weight:300}
`);

register({
  id: 'traducator', name: 'Traducător', icon: 'translate', color: '#0050ef',
  build(el, st) {
    st.rec = null;
    const ta = h('textarea', { class: 'tr-ta', rows: 3, placeholder: 'scrie sau vorbește…', spellcheck: 'false', oninput: () => { sync(); sched(); } });
    const out = h('div', { class: 'tr-card tr-out' });
    const lf = h('button', { class: 'tr-lang', onclick: async () => { const c = await pickLang(true, TR.from); if (c) { TR.from = c; TR.det = null; paintL(); trSavePair(); run(); } } });
    const lt = h('button', { class: 'tr-lang', onclick: async () => { const c = await pickLang(false, TR.to); if (c) { TR.to = c; paintL(); trSavePair(); run(); } } });
    const sw = h('button', { class: 'tr-swap', 'aria-label': 'inversează', html: ic('swap', ''), onclick: swap });
    const trSavePair = () => { prefs.tr_pair = [TR.from, TR.to]; savePrefs(); };
    const paintL = () => {
      lf.replaceChildren(h('small', {}, 'din'), h('span', {}, TR.from === 'auto' && TR.det ? LN(TR.det) + ' ·auto' : LN(TR.from)));
      lt.replaceChildren(h('small', {}, 'în'), h('span', {}, LN(TR.to)));
    };
    const cnt = h('span', { class: 'sub', style: { fontSize: '13px' } });
    const btnMic = h('button', { class: 'tr-ib', 'aria-label': 'dictează', html: ic('mic', ''), onclick: dictate });
    const btnSpIn = h('button', { class: 'tr-ib', 'aria-label': 'ascultă originalul', html: ic('speaker', ''), onclick: () => speak(ta.value, TR.from === 'auto' ? (TR.det || 'en') : TR.from) });
    const btnClr = h('button', { class: 'tr-ib', 'aria-label': 'șterge', html: ic('x', ''), onclick: () => { ta.value = ''; sync(); run(); ta.focus(); } });
    const inCard = h('div', { class: 'tr-card' }, ta, h('div', { class: 'tr-row' }, btnMic, btnSpIn, cnt, h('span', { class: 'sp' }), btnClr));
    const sync = () => { cnt.textContent = ta.value ? ta.value.length + ' car.' : ''; };
    let timer = 0;
    const sched = () => { clearTimeout(timer); timer = setTimeout(run, 650); };
    st.cur = null;

    function swap() {
      const to = TR.from === 'auto' ? (TR.det || 'en') : TR.from;
      const o = st.cur ? st.cur.b : '';
      TR.from = TR.to; TR.to = to; TR.det = null;
      sw.style.transform = 'rotate(' + ((st.rot = (st.rot || 0) + 180)) + 'deg)';
      lf.animate([{ transform: 'translateX(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      lt.animate([{ transform: 'translateX(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (o) ta.value = o;
      paintL(); trSavePair(); sync(); run();
    }
    async function run() {
      clearTimeout(timer);
      const a = ta.value.trim(), my = ++TR.seq;
      if (!a) { st.cur = null; out.replaceChildren(h('div', { class: 'tx ph' }, 'traducerea apare aici')); return; }
      out.replaceChildren(anim.dots());
      try {
        const r = await gtr(a, TR.from, TR.to);
        if (my !== TR.seq) return;
        if (TR.from === 'auto') { TR.det = r.det; paintL(); }
        st.cur = { a, b: r.text, f: TR.from === 'auto' ? (r.det || 'auto') : TR.from, t: TR.to };
        paintOut();
        addHist(st.cur);
      } catch {
        if (my !== TR.seq) return;
        out.replaceChildren(h('div', { class: 'tx ph' }, 'Nu am putut traduce acum. Verifică internetul.'), h('div', { class: 'tr-row' }, h('button', { class: 'btn acc', onclick: run }, 'încearcă din nou')));
        anim.shake(out);
      }
    }
    const isFav = c => trFav().some(e => sameE(e, c.a, c.b, c.f, c.t));
    function paintOut() {
      const c = st.cur;
      const star = h('button', { class: 'tr-ib' + (isFav(c) ? ' on' : ''), 'aria-label': 'favorit', html: ic('star', ''), onclick: () => { toggleFav(c); star.classList.toggle('on', isFav(c)); anim.pulse(star); st.refresh && st.refresh(); } });
      out.replaceChildren(...[
        TR.from === 'auto' && TR.det ? h('div', { class: 'tr-det' }, 'detectat: ' + LN(TR.det)) : null,
        h('div', { class: 'tx' }, c.b),
        h('div', { class: 'tr-row' },
          h('button', { class: 'tr-ib', 'aria-label': 'ascultă', html: ic('speaker', ''), onclick: () => speak(c.b, c.t) }),
          h('button', { class: 'tr-ib', 'aria-label': 'copiază', html: ic('copy', ''), onclick: () => { (navigator.clipboard ? navigator.clipboard.writeText(c.b) : Promise.reject()).then(() => toast('Copiat.'), () => toast('Nu am putut copia.')); } }),
          star)].filter(Boolean));
    }
    function addHist(c) {
      const hs = trHist(), l = hs[0];
      if (l && l.f === c.f && l.t === c.t && Date.now() - l.ts < 25000 && (c.a.startsWith(l.a) || l.a.startsWith(c.a))) hs.shift();
      hs.unshift({ ...c, ts: Date.now() });
      hs.length = Math.min(hs.length, 80);
      savePrefs(); st.refresh && st.refresh();
    }
    function toggleFav(c) {
      const fv = trFav(), i = fv.findIndex(e => sameE(e, c.a, c.b, c.f, c.t));
      if (i >= 0) fv.splice(i, 1); else fv.unshift({ a: c.a, b: c.b, f: c.f, t: c.t, ts: Date.now() });
      savePrefs();
    }
    function dictate() {
      if (st.rec) { try { st.rec.stop(); } catch { /* nimic */ } return; }
      const base = ta.value ? ta.value.trim() + ' ' : '';
      btnMic.classList.add('rec');
      st.rec = listen(TR.from === 'auto' ? (navigator.language || 'en-US') : TR.from, {
        onText: (t, fin) => { ta.value = base + t; sync(); if (fin) run(); },
        onEnd: () => { st.rec = null; btnMic.classList.remove('rec'); if (ta.value.trim()) run(); },
      });
      if (!st.rec) btnMic.classList.remove('rec');
    }

    // ---- pagina „traduce”
    const conv = h('button', { class: 'tr-conv-btn', onclick: () => trConv(st) }, h('span', { html: ic('people', '') }), 'mod conversație');
    const p1 = h('div', {}, h('div', { class: 'tr-langs' }, lf, sw, lt), inCard, out, conv);
    // ---- istoric / favorite
    const histBox = h('div'), favBox = h('div');
    const row = (e, isF) => {
      const star = h('button', { class: 'tr-ib' + (isFav(e) ? ' on' : ''), 'aria-label': 'favorit', html: ic('star', '') });
      const r = h('div', { class: 'tr-hi' },
        h('button', { class: 'm', onclick: () => { TR.from = e.f; TR.to = e.t; ta.value = e.a; sync(); trSavePair(); paintL(); run(); pv.go(0); } },
          h('div', { class: 'l' }, LN(e.f) + ' → ' + LN(e.t)), h('div', { class: 'b' }, e.b), h('div', { class: 'a' }, e.a)),
        h('button', { class: 'tr-ib', 'aria-label': 'ascultă', html: ic('speaker', ''), onclick: () => speak(e.b, e.t) }), star);
      star.onclick = () => {
        if (isF) { const fv = trFav(), i = fv.findIndex(x => sameE(x, e.a, e.b, e.f, e.t)); if (i >= 0) fv.splice(i, 1); savePrefs(); r.style.transition = 'opacity .25s,transform .25s'; r.style.opacity = 0; r.style.transform = 'translateX(60px)'; setTimeout(() => st.refresh(), 250); }
        else { toggleFav(e); star.classList.toggle('on', isFav(e)); anim.pulse(star); }
      };
      return r;
    };
    st.refresh = () => {
      const hs = trHist(), fv = trFav();
      render(histBox, hs.length ? h('button', { class: 'btn', style: { marginBottom: '10px' }, onclick: async () => { if (await confirmBox('Ștergi istoricul?', 'Favoritele rămân.', 'șterge')) { prefs.tr_hist = []; savePrefs(); st.refresh(); } } }, 'șterge istoricul') : null,
        ...(hs.length ? hs.slice(0, 50).map(e => row(e, false)) : [emptyState({ icon: 'clock', title: 'încă nimic tradus', text: 'Frazele traduse apar aici, ca să le găsești ușor.', action: { label: 'traduce ceva', run: () => { pv.go(0); ta.focus(); } } })]));
      render(favBox, ...(fv.length ? fv.map(e => row(e, true)) : [emptyState({ icon: 'star', title: 'niciun favorit', text: 'Apasă steaua de lângă o traducere ca să o ții la îndemână (de ex. „Cât costă?”).', color: '#f0a30a' })]));
    };
    const frBox = h('div');
    const FRAZE = ['Bună ziua!', 'Mulțumesc mult.', 'Te rog.', 'Cât costă?', 'Unde este toaleta?', 'Nu înțeleg. Poți vorbi mai rar?', 'Vorbești engleză?', 'Am nevoie de ajutor.',
      'Cheamă o ambulanță!', 'Unde este stația de autobuz?', 'Aș dori o masă pentru doi.', 'Nota de plată, vă rog.', 'Sunt alergic la nuci.', 'Pot plăti cu cardul?', 'Unde este cea mai apropiată farmacie?', 'Sunt pierdut.'];
    const paintFraze = () => {
      frBox.replaceChildren(h('div', { class: 'sub', style: { padding: '0 0 10px' } }, 'atinge o frază: o traduc în ' + LN(TR.to) + ' și o poți asculta'),
        ...FRAZE.map(f => h('button', { class: 'item', onclick: async () => {
          try {
            const r = await gtr(f, 'ro', TR.to);
            dialog((box, cl) => { box.append(h('div', { class: 'sub' }, f), h('div', { style: { fontSize: '30px', fontWeight: 300, margin: '12px 0 18px', lineHeight: 1.2 } }, r.text),
              h('div', { class: 'tr-row' }, h('button', { class: 'btn acc', onclick: () => speak(r.text, TR.to) }, 'ascultă'),
                h('button', { class: 'btn', onclick: () => cl() }, 'închide'))); });
          } catch { toast('Nu am putut traduce acum. Verifică internetul.'); }
        } }, h('div', { class: 'tx' }, h('div', { class: 't1' }, f)))));
      anim.stagger(frBox);
    };
    const pv = st.pv = pivot('TRADUCĂTOR', [
      { title: 'traduce', el: p1 }, { title: 'fraze', el: frBox, onShow: paintFraze }, { title: 'istoric', el: histBox, onShow: st.refresh }, { title: 'favorite', el: favBox, onShow: st.refresh }]);
    el.append(pv);
    paintL(); sync(); out.replaceChildren(h('div', { class: 'tx ph' }, 'traducerea apare aici'));
    st.refresh();
    st.ta = ta; st.run = run;
  },
  show(el, st, arg) {
    if (arg && arg.text) { st.ta.value = arg.text; st.run(); st.pv.go(0); }
  },
  hide(el, st) { try { st.rec && st.rec.stop(); speechSynthesis.cancel(); } catch { /* nimic */ } },
  kill(st) { try { st.rec && st.rec.stop(); speechSynthesis.cancel(); } catch { /* nimic */ } },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const last = trHist()[0];
    const key = (last ? last.ts : 0) + '|' + L.size;
    if (L._k !== key || L._busy) { L._k = key;
      const sp = WG.btn('speaker', 'ascultă', () => { const l = trHist()[0]; if (l) speak(l.b, l.t); else toast('Nu ai tradus nimic încă.'); });
      const pb = WG.btn('copy', 'lipește și tradu', async () => {
        let t = '';
        try { t = (await navigator.clipboard.readText()).trim(); } catch { toast('Permite accesul la clipboard sau deschide aplicația.'); return; }
        if (!t) { toast('Clipboard-ul e gol.'); return; }
        try {
          const to = TR.to, r = await gtr(t.slice(0, 300), 'auto', to);
          const e = { a: t.slice(0, 300), b: r.text, f: r.det || 'auto', t: to, ts: Date.now() };
          const hs = trHist(); hs.unshift(e); hs.length = Math.min(hs.length, 80); savePrefs();
          L._k = ''; APPS.traducator.live(L);
        } catch { toast('Nu am putut traduce acum.'); }
      });
      L.front.replaceChildren(WG.box(
        WG.row(WG.sp(h('div', { class: 'wg-k' }, last ? LN(last.f) + ' → ' + LN(last.t) : 'traducător')), L.size === 'w' ? pb : null, sp),
        last ? h('div', {}, h('div', { class: 'wg-t', style: { fontSize: L.size === 'w' ? '22px' : '17px', WebkitLineClamp: L.size === 'w' ? 2 : 4 } }, last.b),
          h('div', { class: 'wg-k', style: { opacity: .65, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, last.a))
          : h('div', { class: 'wg-t' }, 'nicio traducere încă — copiază un text și apasă butonul')));
    }
    L.hasBack = false;
  },
});

function trConv(st) {
  layer((el, close) => {
    el.classList.add('tr-convL');
    let speakOn = true;
    const halves = [];
    const mk = (side, lang) => {
      const H = { lang, rec: null };
      H.chip = h('button', { class: 'tr-chip', onclick: async () => { const c = await pickLang(false, H.lang); if (c) { H.lang = c; H.chip.textContent = LN(c); } } }, LN(lang));
      H.msg = h('div', { class: 'tr-msg ph' }, 'aici apare ce spune celălalt');
      H.own = h('div', { class: 'tr-own' });
      H.inp = h('input', { placeholder: 'scrie…', enterkeyhint: 'send', onkeydown: e => { if (e.key === 'Enter') send(H); } });
      H.mic = h('button', { class: 'tr-mic', 'aria-label': 'vorbește', html: ic('mic', ''), onclick: () => dictate(H) });
      H.el = h('div', { class: 'tr-half ' + side }, h('div', { class: 'tr-hl' }, H.chip, h('span', { class: 'sub', style: { fontSize: '13px' } }, 'vorbești tu')), H.msg, H.own, h('div', { class: 'tr-ir' }, H.inp, H.mic));
      halves.push(H); return H;
    };
    const top = mk('top', TR.to), bot = mk('bot', TR.from === 'auto' ? 'ro' : TR.from);
    const other = H => H === top ? bot : top;
    async function send(H) {
      const t = H.inp.value.trim(); if (!t) return;
      H.inp.value = ''; H.own.textContent = t;
      const O = other(H);
      O.msg.className = 'tr-msg'; O.msg.replaceChildren(anim.dots());
      try {
        const r = await gtr(t, H.lang, O.lang);
        O.msg.className = 'tr-msg' + (r.text.length > 70 ? ' sm' : ''); O.msg.textContent = r.text;
        anim.pop(O.msg);
        if (speakOn) speak(r.text, O.lang);
        const hs = trHist(); hs.unshift({ a: t, b: r.text, f: H.lang, t: O.lang, ts: Date.now() }); hs.length = Math.min(hs.length, 80); savePrefs();
      } catch {
        O.msg.className = 'tr-msg ph'; O.msg.textContent = 'Nu am putut traduce. Verifică internetul și încearcă din nou.'; anim.shake(O.msg);
      }
    }
    function dictate(H) {
      if (H.rec) { try { H.rec.stop(); } catch { /* nimic */ } return; }
      H.mic.classList.add('rec');
      H.rec = listen(H.lang, {
        onText: (t, fin) => { H.inp.value = t; if (fin) setTimeout(() => send(H), 50); },
        onEnd: () => { H.rec = null; H.mic.classList.remove('rec'); },
      });
      if (!H.rec) H.mic.classList.remove('rec');
    }
    const spk = h('button', { class: 'tr-ib', style: { color: '#fff' }, 'aria-label': 'rostește', html: ic('speaker', ''), onclick: () => { speakOn = !speakOn; spk.style.opacity = speakOn ? 1 : .4; speechSynthesis.cancel(); } });
    const mid = h('div', { class: 'tr-mid' }, h('button', { class: 'tr-ib', style: { color: '#fff' }, 'aria-label': 'închide', html: ic('x', ''), onclick: close }), 'conversație', spk);
    el.append(top.el, mid, bot.el);
    el._onclose = () => { for (const H of halves) try { H.rec && H.rec.stop(); } catch { /* nimic */ } try { speechSynthesis.cancel(); } catch { /* nimic */ } };
  });
}

// =====================================================================
// REȚETE
// =====================================================================
const MD = 'https://www.themealdb.com/api/json/v1/1/';
const CAT_RO = { Beef: 'vită', Chicken: 'pui', Dessert: 'deserturi', Lamb: 'miel', Miscellaneous: 'diverse', Pasta: 'paste', Pork: 'porc', Seafood: 'fructe de mare', Side: 'garnituri', Starter: 'aperitive', Vegan: 'vegane', Vegetarian: 'vegetariene', Breakfast: 'mic dejun', Goat: 'capră' };
const catRo = c => CAT_RO[c] || String(c || '').toLowerCase();
const CAT_COL = ['#c2410c', '#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#a16207', '#15803d', '#a21caf', '#0e7490', '#b45309', '#4d7c0f', '#9f1239', '#6d28d9', '#b91c1c'];
const rtCump = () => prefs.rt_cump || [];
const RT = { cats: null, timers: [], tick: 0, paint: null };
const rtFav = () => store('rt_fav', []);

function normMeal(m) {
  const ings = [];
  for (let i = 1; i <= 20; i++) {
    const n = (m['strIngredient' + i] || '').trim();
    if (n) ings.push({ n, m: (m['strMeasure' + i] || '').trim() });
  }
  return { id: m.idMeal, name: m.strMeal, cat: m.strCategory, area: m.strArea || m.strCountry, thumb: m.strMealThumb, instr: m.strInstructions || '', ings, yt: m.strYoutube, src: m.strSource };
}
async function mealById(id) { const j = await jget(MD + 'lookup.php?i=' + id); return j.meals ? normMeal(j.meals[0]) : null; }
function mealSteps(txt) {
  let lines = String(txt).split(/\r?\n+/).map(s => s.trim()).filter(Boolean)
    .filter(s => !/^(step\s*)?\d+[.:)]?$/i.test(s)).map(s => s.replace(/^(step\s*)?\d+\s*[.:)-]\s*/i, '').trim()).filter(s => s.length > 2);
  if (lines.length <= 2 && lines.some(s => s.length > 350)) {
    const sents = lines.join(' ').match(/[^.!?]+[.!?]+\s*/g) || lines;
    lines = []; let cur = '';
    for (const s of sents) { cur += s; if (cur.length > 140) { lines.push(cur.trim()); cur = ''; } }
    if (cur.trim()) lines.push(cur.trim());
  }
  return lines;
}
function stepTimers(s) {
  const out = [], re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to|or)\s*\d+(?:[.,]\d+)?)?\s*(hours?|hrs?|h\b|minutes?|mins?|seconds?|secs?|ore|oră|minute|minut|secunde)/gi;
  let m;
  while ((m = re.exec(s)) && out.length < 3) {
    const v = parseFloat(m[1].replace(',', '.')), u = m[2].toLowerCase();
    const sec = Math.round(v * (/^h|^or/.test(u) ? 3600 : /^m/.test(u) ? 60 : 1));
    if (sec >= 20 && sec <= 14400 && !out.some(o => o.sec === sec)) out.push({ sec, label: fmtT(sec) });
  }
  return out;
}
const fmtT = s => s >= 3600 ? Math.floor(s / 3600) + ' h' + (s % 3600 >= 60 ? ' ' + Math.round(s % 3600 / 60) + ' min' : '') : s >= 60 ? Math.round(s / 60) + ' min' : s + ' s';
const fmtC = s => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad2(Math.floor(s % 3600 / 60)) + ':' + pad2(s % 60);

function addTimer(label, sec) {
  RT.timers.push({ id: Date.now() + Math.random(), label, end: Date.now() + sec * 1000, done: false });
  sfx('tap'); toast('Cronometru pornit: ' + fmtT(sec));
  if (!RT.tick) RT.tick = setInterval(timerTick, 500);
  timerTick();
}
function timerTick() {
  for (const t of RT.timers) {
    if (!t.done && Date.now() >= t.end) {
      t.done = true; t.fin = Date.now();
      notify('Cronometru terminat', t.label); sfx('notify'); vibrate([300, 150, 300, 150, 300]);
    }
  }
  RT.timers = RT.timers.filter(t => !t.done || Date.now() - t.fin < 60000);
  if (!RT.timers.length) { clearInterval(RT.tick); RT.tick = 0; }
  RT.paint && RT.paint();
}

sty(`
.rt-hero{position:relative;height:340px;margin:6px -20px 14px;display:block;width:calc(100% + 40px);text-align:left;overflow:hidden}
.rt-hero .u2-pic{position:absolute;inset:0;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.rt-hero:active .u2-pic{transform:scale(1.05)}
.rt-hero .tx{position:absolute;left:0;right:0;bottom:0;padding:90px 20px 16px;background:linear-gradient(transparent,rgba(0,0,0,.88))}
.rt-hero .k,.fl-big .k{display:inline-block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#fff;background:var(--accent);padding:3px 8px;font-weight:600}
.rt-hero .t{font-size:34px;font-weight:300;line-height:1.08;margin-top:4px}
.rt-hero .s{font-size:14px;opacity:.8;margin-top:6px}
.rt-row2{display:flex;gap:10px;margin-bottom:6px}
.rt-row2 .btn{flex:1;min-height:48px}
.rt-row2 .field{flex:1;min-width:0}
.rt-hs{display:flex;gap:10px;overflow-x:auto;margin:0 -20px;padding:0 20px 8px;scrollbar-width:none}
.rt-hs::-webkit-scrollbar{display:none}
.rt-hs .rt-card{flex:none;width:150px;height:150px;aspect-ratio:auto}
.rt-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rt-card{position:relative;display:block;aspect-ratio:1;overflow:hidden;text-align:left;width:100%;transition:transform .15s}
.rt-card:active{transform:scale(.96)}
.rt-card .u2-pic{position:absolute;inset:0}
.rt-card .tx{position:absolute;left:0;right:0;bottom:0;padding:34px 10px 8px;background:linear-gradient(transparent,rgba(0,0,0,.85));font-size:15px;line-height:1.15}
.rt-cat{position:relative;height:104px;overflow:hidden;text-align:left;padding:12px;color:#fff;transition:transform .15s;display:block;width:100%}
.rt-cat:active{transform:scale(.96)}
.rt-cat b{font-size:20px;font-weight:300;position:relative}
.rt-cat img{position:absolute;right:-12px;bottom:-14px;width:112px;height:112px;object-fit:contain;opacity:.92}
.rt-det{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;padding-bottom:30px}
.rt-dh{position:relative;height:360px}
.rt-dh .u2-pic{position:absolute;inset:0}
.rt-dh .tx{position:absolute;left:0;right:0;bottom:0;padding:110px 20px 14px;background:linear-gradient(transparent,var(--bg))}
.rt-dh .t{font-size:34px;font-weight:300;line-height:1.08}
.rt-pd{padding:0 20px}
.rt-meta{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 14px}
.rt-meta span{background:var(--panel);padding:6px 12px;font-size:14px}
.rt-ing{display:flex;align-items:center;gap:12px;min-height:48px;width:100%;text-align:left;border-bottom:1px solid #222;transition:opacity .2s}
.rt-ing i{flex:none;width:26px;height:26px;border:2px solid var(--sub);display:grid;place-items:center;transition:background .2s,border-color .2s}
.rt-ing i svg{width:16px;height:16px;opacity:0;transform:scale(.4);transition:all .25s cubic-bezier(.2,1.6,.4,1);color:#fff}
.rt-ing.on i{background:var(--accent);border-color:var(--accent)}
.rt-ing.on i svg{opacity:1;transform:none}
.rt-ing.on span{opacity:.45;text-decoration:line-through}
.rt-ing span{font-size:18px;font-weight:300;flex:1}
.rt-ing em{font-style:normal;color:var(--sub);font-size:15px}
.rt-st{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid #222}
.rt-st b{flex:none;width:34px;height:34px;background:var(--accent);display:grid;place-items:center;font-weight:400;font-size:17px;color:#fff}
.rt-st p{font-size:17px;font-weight:300;line-height:1.45}
.rt-ckp{height:5px;background:#222;flex:none}
.rt-ckp i{display:block;height:100%;background:var(--accent);transition:width .4s cubic-bezier(.2,.8,.2,1)}
.rt-ckh{display:flex;align-items:center;gap:6px;padding:30px 12px 4px 16px;flex:none}
.rt-ckh .n{flex:1;font-size:15px;color:var(--sub);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rt-ckb{flex:1;overflow-y:auto;padding:10px 22px;display:flex;flex-direction:column;justify-content:center}
.rt-ckt{font-weight:300;line-height:1.3;animation:rtStep .4s cubic-bezier(.2,.8,.2,1)}
@keyframes rtStep{from{opacity:0;transform:translateX(var(--dx,40px))}}
.rt-tmr{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
.rt-tmr .btn{min-height:50px;display:flex;align-items:center;gap:8px}
.rt-tmr .btn svg{width:20px;height:20px}
.rt-ckf{display:flex;gap:10px;padding:10px 14px 14px;flex:none}
.rt-ckf button{flex:1;min-height:64px;font-size:20px;font-weight:300;background:var(--panel);display:flex;align-items:center;justify-content:center;gap:8px}
.rt-ckf button.nx{background:var(--accent);color:#fff;flex:1.6}
.rt-ckf button:disabled{opacity:.3}
.rt-tl{flex:none;padding:0 14px}
.rt-ti{display:flex;align-items:center;gap:10px;min-height:46px;background:var(--panel);padding:0 14px;margin-bottom:6px;width:100%;text-align:left}
.rt-ti b{font-size:24px;font-weight:300;font-variant-numeric:tabular-nums;color:var(--accent)}
.rt-ti span{flex:1;font-size:14px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rt-ti.done{background:#e51400;animation:trRec .7s ease-in-out infinite}
.rt-ti.done b{color:#fff}
`);

function mealCard(m) {
  const id = m.idMeal || m.id, name = m.strMeal || m.name, th = (m.strMealThumb || m.thumb);
  return h('button', { class: 'rt-card', onclick: () => openMeal(id, { name, thumb: th }) },
    pic(th ? th + '/medium' : '', '', name), h('div', { class: 'tx' }, name));
}
function mealGrid(list) { return h('div', { class: 'rt-grid' }, ...list.map(m => mealCard(m))); }

// ---------- detaliu rețetă
function openMeal(id, pre) {
  layer((el, close) => {
    const det = h('div', { class: 'rt-det' });
    const back = h('button', { class: 'u2-fab', style: { left: '12px', top: '14px' }, 'aria-label': 'înapoi', html: ic('back', ''), onclick: close });
    el.append(det, back);
    const load = async () => {
      det.replaceChildren(h('div', { class: 'rt-dh' }, pic(pre && pre.thumb, '', ''), h('div', { class: 'tx' }, h('div', { class: 't' }, pre ? pre.name : ''))), h('div', { class: 'rt-pd' }, loading()));
      let m;
      try { m = await mealById(id); if (!m) throw 0; }
      catch { det.replaceChildren(h('div', { style: { paddingTop: '80px' } }, netErr(load))); return; }
      paint(m);
    };
    const paint = m => {
      const steps = mealSteps(m.instr);
      const T = { on: false, title: null, ings: null, steps: null };
      const chk = (prefs.rt_chk = prefs.rt_chk || {});
      const done = new Set(chk[m.id] || []);
      const isFav = () => rtFav().some(f => f.id === m.id);
      const fav = h('button', { class: 'u2-fab' + (isFav() ? ' on' : ''), style: { right: '12px', top: '14px' }, 'aria-label': 'favorită', html: ic('star', ''), onclick: () => {
        const fv = rtFav(), i = fv.findIndex(f => f.id === m.id);
        if (i >= 0) fv.splice(i, 1); else { fv.unshift({ id: m.id, name: m.name, thumb: m.thumb, cat: m.cat, area: m.area }); toast('Adăugată la favorite.'); }
        savePrefs(); fav.classList.toggle('on', isFav()); anim.pulse(fav);
      } });
      const title = h('div', { class: 't' }, m.name);
      const ingBox = h('div'), stBox = h('div');
      const counter = h('span', { class: 'sub', style: { fontSize: '15px', marginLeft: '8px' } });
      const paintIngs = () => {
        counter.textContent = done.size + ' / ' + m.ings.length;
        ingBox.replaceChildren(...m.ings.map((g, i) => {
          const b = h('button', { class: 'rt-ing' + (done.has(i) ? ' on' : ''), onclick: () => {
            done.has(i) ? done.delete(i) : done.add(i); b.classList.toggle('on', done.has(i)); chk[m.id] = [...done]; savePrefs(); counter.textContent = done.size + ' / ' + m.ings.length; vibrate(6);
          } }, h('i', { html: ic('check', '') }), h('span', {}, (T.on && T.ings && T.ings[i]) || g.n), h('em', {}, g.m));
          return b;
        }));
        anim.stagger(ingBox);
      };
      const stepsNow = () => (T.on && T.steps) ? T.steps : steps;
      const paintSteps = () => {
        stBox.replaceChildren(...stepsNow().map((s, i) => h('div', { class: 'rt-st' }, h('b', {}, i + 1), h('p', {}, s))));
        anim.stagger(stBox);
      };
      const trBtn = h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => {
        if (T.on) { T.on = false; trBtn.textContent = 'în română'; title.textContent = m.name; paintIngs(); paintSteps(); return; }
        if (!T.steps) {
          trBtn.textContent = 'se traduce…'; trBtn.disabled = true;
          try {
            const [tt, ti] = await Promise.all([gtr(m.name, 'en', 'ro'), gtr(m.ings.map(g => g.n).join('\n'), 'en', 'ro')]);
            T.title = tt.text; const il = ti.text.split('\n'); T.ings = il.length === m.ings.length ? il : null;
            const S = []; let k = 0;
            await Promise.all([0, 1, 2, 3].map(async () => { while (k < steps.length) { const i = k++; S[i] = (await gtr(steps[i], 'en', 'ro')).text; } }));
            T.steps = S;
          } catch { trBtn.textContent = 'în română'; trBtn.disabled = false; toast('Nu am putut traduce acum. Încearcă din nou.'); anim.shake(trBtn); return; }
          trBtn.disabled = false;
        }
        T.on = true; trBtn.textContent = 'original (engleză)'; title.textContent = T.title; paintIngs(); paintSteps();
      } }, 'în română');
      det.replaceChildren(
        h('div', { class: 'rt-dh' }, pic(m.thumb, '', m.name), h('div', { class: 'tx' }, title)),
        h('div', { class: 'rt-pd' },
          h('div', { class: 'rt-meta' }, m.cat ? h('span', {}, catRo(m.cat)) : null, m.area ? h('span', {}, m.area) : null, h('span', {}, m.ings.length + ' ingrediente'), h('span', {}, steps.length + ' pași')),
          h('div', { class: 'rt-row2' },
            h('button', { class: 'btn acc', onclick: () => cook(m, steps, T) }, 'gătesc acum'), trBtn),
          h('button', { class: 'btn', style: { width: '100%', marginBottom: '6px' }, onclick: () => {
            const l = rtCump(), nou = m.ings.filter(g => !l.some(x => x.n.toLowerCase() === ((T.on && T.ings && T.ings[m.ings.indexOf(g)]) || g.n).toLowerCase()));
            prefs.rt_cump = [...l, ...nou.map(g => ({ n: (T.on && T.ings && T.ings[m.ings.indexOf(g)]) || g.n, m: g.m, r: m.name, ok: false }))];
            savePrefs(); toast(nou.length ? nou.length + ' ingrediente adăugate la cumpărături.' : 'Sunt deja pe listă.');
          } }, 'adaugă ingredientele la cumpărături'),
          h('div', { class: 'u2-sec' }, 'ingrediente', counter), ingBox,
          h('div', { class: 'u2-sec' }, 'mod de preparare'), stBox,
          m.yt ? h('button', { class: 'btn', style: { marginTop: '18px', width: '100%' }, onclick: () => window.open(m.yt, '_blank', 'noopener') }, 'vezi videoclipul') : null));
      el.append(fav);
      paintIngs(); paintSteps();
      anim.stagger(det.querySelector('.rt-pd'));
    };
    load();
  });
}

// ---------- mod „gătesc acum”
function cook(m, steps, T) {
  layer((el, close) => {
    let i = 0, lock = null, dir = 1;
    const getLock = async () => { try { if (navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch { /* nimic */ } };
    getLock();
    if (!navigator.wakeLock) toast('Ține ecranul aprins din setările telefonului.', 3200);
    const vis = () => { if (document.visibilityState === 'visible' && el.isConnected) getLock(); };
    document.addEventListener('visibilitychange', vis);
    el._onclose = () => { document.removeEventListener('visibilitychange', vis); try { lock && lock.release(); } catch { /* nimic */ } RT.paint = null; };
    const S = () => (T.on && T.steps) ? T.steps : steps;
    const prog = h('i'), num = h('div', { class: 'n' }), body = h('div', { class: 'rt-ckb' }), tl = h('div', { class: 'rt-tl' });
    const prev = h('button', { onclick: () => go(-1) }, '‹ înapoi'), next = h('button', { class: 'nx', onclick: () => go(1) }, 'pasul următor ›');
    const trB = h('button', { class: 'tr-ib', style: { color: '#fff', width: 'auto', padding: '0 12px', borderRadius: 0, background: '#222', fontSize: '14px' }, onclick: async () => {
      if (T.on) { T.on = false; paint(); return; }
      try {
        if (!T.steps) {
          toast('Traduc pașii…');
          const R = []; let k = 0;
          await Promise.all([0, 1, 2, 3].map(async () => { while (k < steps.length) { const q = k++; R[q] = (await gtr(steps[q], 'en', 'ro')).text; } }));
          T.steps = R;
        }
        T.on = true; paint();
      } catch { toast('Nu am putut traduce.'); }
    } }, 'RO / EN');
    el.append(h('div', { class: 'rt-ckp' }, prog),
      h('div', { class: 'rt-ckh' }, num,
        h('button', { class: 'tr-ib', style: { color: '#fff' }, 'aria-label': 'ingrediente', html: ic('note', ''), onclick: () => dialog((box, cl) => { box.append(h('h3', {}, 'ingrediente'), h('div', { style: { maxHeight: '60vh', overflowY: 'auto' } }, ...m.ings.map((g, k) => h('div', { style: { padding: '8px 0', fontSize: '18px', fontWeight: 300, borderBottom: '1px solid #333' } }, (T.on && T.ings && T.ings[k]) || g.n, h('span', { class: 'sub' }, '  ' + g.m)))), h('button', { class: 'btn acc', onclick: () => cl(1) }, 'închide')); }) }),
        trB,
        h('button', { class: 'tr-ib', style: { color: '#fff' }, 'aria-label': 'ieși', html: ic('x', ''), onclick: close })),
      body, tl, h('div', { class: 'rt-ckf' }, prev, next));
    const paint = () => {
      const L = S(), s = L[i] || '';
      num.textContent = 'pasul ' + (i + 1) + ' din ' + L.length + ' · ' + ((T.on && T.title) || m.name);
      prog.style.width = ((i + 1) / L.length * 100) + '%';
      prev.disabled = i === 0;
      next.textContent = i === L.length - 1 ? 'gata! poftă bună' : 'pasul următor ›';
      const fs = s.length > 260 ? 22 : s.length > 160 ? 26 : s.length > 80 ? 30 : 36;
      const tms = stepTimers(steps[i] || s);
      body.replaceChildren(...[h('div', { class: 'rt-ckt', style: { fontSize: fs + 'px', '--dx': dir * 40 + 'px' } }, s),
        tms.length ? h('div', { class: 'rt-tmr' }, ...tms.map(t => h('button', { class: 'btn acc', onclick: () => addTimer('pasul ' + (i + 1) + ' · ' + m.name, t.sec) }, h('span', { html: ic('timer', '') }), t.label))) : null].filter(Boolean));
      body.scrollTop = 0;
    };
    const go = d => {
      const L = S();
      if (d > 0 && i === L.length - 1) { sfx('unlock'); toast('Poftă bună!'); close(); return; }
      i = Math.max(0, Math.min(L.length - 1, i + d)); dir = d; paint(); vibrate(8);
    };
    RT.paint = () => {
      tl.replaceChildren(...RT.timers.map(t => {
        const left = Math.max(0, Math.ceil((t.end - Date.now()) / 1000));
        return h('button', { class: 'rt-ti' + (t.done ? ' done' : ''), onclick: () => { RT.timers = RT.timers.filter(x => x !== t); RT.paint(); } },
          h('b', {}, t.done ? 'gata!' : fmtC(left)), h('span', {}, t.label), h('span', { style: { flex: 'none' } }, 'oprește'));
      }));
    };
    RT.paint();
    // glisare stânga/dreapta
    let sx = 0, sy = 0;
    body.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    body.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1); }, { passive: true });
    paint();
  });
}

// ---------- ecranul principal
async function rtDaily() {
  const d = dayKey();
  if (prefs.rt_day && prefs.rt_day.d === d && prefs.rt_day.m) return prefs.rt_day.m;
  const j = await jget(MD + 'random.php');
  const m = normMeal(j.meals[0]);
  prefs.rt_day = { d, m: { id: m.id, name: m.name, thumb: m.thumb, cat: m.cat, area: m.area } }; savePrefs();
  return prefs.rt_day.m;
}
async function rtCats() {
  if (RT.cats) return RT.cats;
  const j = await jget(MD + 'categories.php');
  return (RT.cats = j.categories);
}

register({
  id: 'retete', name: 'Rețete', icon: 'chef', color: '#c2410c',
  build(el, st) {
    // --- azi
    const today = h('div');
    const loadToday = async (forceRandom) => {
      render(today, loading());
      try {
        let m;
        if (forceRandom) { const j = await jget(MD + 'random.php'); m = normMeal(j.meals[0]); } else m = await rtDaily();
        const cats = await rtCats().catch(() => []);
        const c = cats.length ? cats[(new Date().getDate() + (forceRandom ? Math.floor(Math.random() * 14) : 0)) % cats.length] : null;
        let idei = [];
        if (c) { try { idei = (await jget(MD + 'filter.php?c=' + encodeURIComponent(c.strCategory))).meals.slice(0, 10); } catch { /* nimic */ } }
        render(today,
          h('button', { class: 'rt-hero', onclick: () => openMeal(m.id, m) }, pic(m.thumb, '', m.name),
            h('div', { class: 'tx' }, h('div', { class: 'k' }, forceRandom ? 'o idee' : 'rețeta zilei'), h('div', { class: 't' }, m.name), h('div', { class: 's' }, [m.cat && catRo(m.cat), m.area].filter(Boolean).join(' · ')))),
          h('div', { class: 'rt-row2' }, h('button', { class: 'btn acc', onclick: () => openMeal(m.id, m) }, 'deschide rețeta'), h('button', { class: 'btn', onclick: () => loadToday(true) }, 'altă idee')),
          idei.length ? h('div', { class: 'u2-sec' }, 'și mai multe: ' + catRo(c.strCategory)) : null,
          idei.length ? h('div', { class: 'rt-hs' }, ...idei.map(x => mealCard(x))) : null);
      } catch { render(today, netErr(() => loadToday(forceRandom))); }
    };
    // --- categorii
    const catsBox = h('div');
    const loadCats = async () => {
      render(catsBox, loading());
      try {
        const cs = await rtCats();
        render(catsBox, h('div', { class: 'rt-grid' }, ...cs.map((c, i) => h('button', { class: 'rt-cat', style: { background: CAT_COL[i % CAT_COL.length] }, onclick: () => openCat(c) },
          h('b', {}, catRo(c.strCategory)), h('img', { src: c.strCategoryThumb, alt: '', loading: 'lazy' })))));
      } catch { render(catsBox, netErr(loadCats)); }
    };
    // --- caută
    const results = h('div');
    const q = h('input', { class: 'field', placeholder: 'ex: pui, paste, cake, soup…', enterkeyhint: 'search', onkeydown: e => { if (e.key === 'Enter') search(); } });
    const hint = () => render(results, emptyState({ icon: 'search', title: 'ce gătim azi?', text: 'Caută după numele mâncării sau al unui ingredient, în engleză sau română (ex: chicken, pasta, cake).', color: '#c2410c' }));
    const search = async () => {
      const t = q.value.trim(); if (!t) { hint(); return; }
      render(results, loading());
      try {
        let j = await jget(MD + 'search.php?s=' + encodeURIComponent(t));
        if (!j.meals) {
          try { const en = (await gtr(t, 'ro', 'en')).text; if (en && en.toLowerCase() !== t.toLowerCase()) j = await jget(MD + 'search.php?s=' + encodeURIComponent(en)); } catch { /* nimic */ }
        }
        if (!j.meals) { const f = await jget(MD + 'filter.php?i=' + encodeURIComponent(t.replace(/ /g, '_'))).catch(() => ({})); j = { meals: f.meals }; }
        if (!j.meals) { render(results, emptyState({ icon: 'search', title: 'nimic găsit', text: 'Încearcă alt cuvânt, de preferat în engleză: „beef”, „rice”, „egg”.', color: '#a16207' })); return; }
        render(results, mealGrid(j.meals));
      } catch { render(results, netErr(search)); }
    };
    const pSearch = h('div', {}, h('div', { class: 'rt-row2' }, q, h('button', { class: 'btn acc', style: { flex: 'none', width: '56px' }, 'aria-label': 'caută', html: ic('search', ''), onclick: search })), results);
    // --- favorite
    const favBox = h('div');
    st.refFav = () => {
      const fv = rtFav();
      render(favBox, fv.length ? mealGrid(fv) : emptyState({ icon: 'star', title: 'nicio rețetă favorită', text: 'Deschide o rețetă și apasă steaua din colț — o găsești aici, chiar și fără să o mai cauți.', color: '#f0a30a' }));
    };
    const cumBox = h('div');
    const paintCump = () => {
      const l = rtCump();
      if (!l.length) { render(cumBox, emptyState({ icon: 'check', title: 'lista e goală', text: 'Într-o rețetă apasă „adaugă ingredientele la cumpărături” și le găsești aici, bifabile în magazin.', color: '#c2410c' })); return; }
      render(cumBox, h('div', { class: 'tr-row', style: { gap: '8px', marginBottom: '10px' } },
        h('button', { class: 'btn', onclick: () => { prefs.rt_cump = rtCump().filter(x => !x.ok); savePrefs(); paintCump(); } }, 'șterge bifatele'),
        h('button', { class: 'btn', onclick: async () => { if (await confirmBox('Golești lista?', '', 'golește')) { prefs.rt_cump = []; savePrefs(); paintCump(); } } }, 'golește')),
        ...l.map((x, i) => h('button', { class: 'rt-ing' + (x.ok ? ' on' : ''), onclick: e => { x.ok = !x.ok; savePrefs(); e.currentTarget.classList.toggle('on', x.ok); } },
          h('i', { html: ic('check', '') }), h('span', {}, x.n), h('em', {}, x.m || ''))));
    };
    const pv = pivot('REȚETE', [{ title: 'azi', el: today }, { title: 'categorii', el: catsBox, onShow: () => { if (!catsBox.children.length) loadCats(); } }, { title: 'caută', el: pSearch }, { title: 'favorite', el: favBox, onShow: st.refFav }, { title: 'cumpărături', el: cumBox, onShow: paintCump }]);
    el.append(pv);
    hint(); st.refFav(); loadToday(false);
    st.reload = () => { if (!today.querySelector('.rt-hero') && !today.querySelector('.dots')) loadToday(false); };
  },
  show(el, st) { st.refFav(); st.reload(); },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const d = prefs.rt_day;
    if (!d || d.d !== dayKey()) {
      if (!L._busy) { L._busy = true; rtDaily().catch(() => {}).finally(() => { L._busy = false; L._k = ''; }); }
    }
    const m = d && d.m;
    L.tile.querySelector('.badge').textContent = rtCump().filter(x => !x.ok).length || '';
    const key = m ? m.id + '|' + rtFav().length + '|' + rtCump().length + '|' + L.size : 'x';
    if (L._k === key) return; L._k = key;
    if (m) {
      L.front.replaceChildren(h('div', { class: 'photo', style: { backgroundImage: 'url(' + m.thumb + '/medium)' } }),
        h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: '30px 10px 8px', background: 'linear-gradient(transparent,rgba(0,0,0,.8))' } },
          h('div', { class: 'small' }, 'rețeta zilei'), h('div', { class: 'mid clip', style: { fontSize: '16px' } }, m.name)));
      if (L.size === 'w') {
        const alt = WG.btn('shuffle', 'altă rețetă', async () => { try { const j = await jget(MD + 'random.php'); const n = normMeal(j.meals[0]); prefs.rt_day = { d: dayKey(), m: n }; savePrefs(); L._k = ''; APPS.retete.live(L); } catch { toast('Nu am conexiune.'); } });
        alt.style.cssText = 'position:absolute;right:8px;top:8px;z-index:3;background:rgba(0,0,0,.5)';
        L.front.append(alt);
      }
      L.back.replaceChildren(h('div', { class: 'small' }, [m.cat && catRo(m.cat), m.area].filter(Boolean).join(' · ')), h('div', { class: 'mid clip' }, m.name), h('div', { class: 'small' }, rtFav().length + ' favorite'));
      L.hasBack = true;
    } else {
      L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '40px' } }, 'rețete'));
      L.hasBack = false;
    }
  },
});

function openCat(c) {
  const box = h('div', {});
  const go = async () => {
    render(box, loading());
    try { const j = await jget(MD + 'filter.php?c=' + encodeURIComponent(c.strCategory)); render(box, mealGrid(j.meals || [])); }
    catch { render(box, netErr(go)); }
  };
  subLayer('REȚETE', catRo(c.strCategory), box);
  go();
}

// =====================================================================
// FILME ȘI SERIALE
// =====================================================================
const TV = 'https://api.tvmaze.com/';
const FL = { tonight: null, tt: 0, busy: false, refresh: null };
const flList = () => store('fl_list', []);
const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dRo = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return d + ' ' + MON[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
const epCode = e => 'S' + pad2(e.season) + 'E' + pad2(e.number || 0);
const posterOf = (s, big) => s && s.image ? (big ? s.image.original : (s.image.medium || '')).replace(/^http:/, 'https:') : '';
const sumOf = s => strip(s && s.summary) || 'Nu există încă un rezumat.';

sty(`
.fl-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fl-card{display:block;text-align:left;width:100%;transition:transform .15s}
.fl-card:active{transform:scale(.96)}
.fl-card .u2-pic{aspect-ratio:2/3;width:100%}
.fl-card .n{font-size:15px;margin-top:6px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fl-card .m{font-size:12px;color:var(--sub);margin-top:1px}
.fl-rt{position:absolute;right:0;top:0;background:rgba(0,0,0,.72);padding:3px 8px;font-size:13px;z-index:2}
.fl-rt b{color:#f0a30a;font-weight:400}
.fl-tv{display:flex;gap:12px;width:100%;text-align:left;margin-bottom:10px;background:var(--panel);transition:transform .15s}
.fl-tv:active{transform:scale(.97)}
.fl-tv .u2-pic{width:92px;flex:none;aspect-ratio:2/3}
.fl-tv .i{flex:1;min-width:0;padding:10px 10px 10px 0;display:flex;flex-direction:column;justify-content:center}
.fl-tv .h{font-size:30px;font-weight:200;color:var(--accent);line-height:1}
.fl-tv .n{font-size:19px;font-weight:300;margin-top:4px;line-height:1.15}
.fl-tv .e{font-size:13px;color:var(--sub);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fl-big{position:relative;display:block;width:calc(100% + 40px);margin:0 -20px 14px;height:260px;overflow:hidden;text-align:left}
.fl-big .u2-pic{position:absolute;inset:0}
.fl-big .u2-pic img{object-position:center 20%}
.fl-big .tx{position:absolute;left:0;right:0;bottom:0;padding:70px 20px 14px;background:linear-gradient(transparent,rgba(0,0,0,.9))}
.fl-big .t{font-size:30px;font-weight:300;line-height:1.1;margin-top:2px}
.fl-big .s{font-size:13px;opacity:.8;margin-top:4px}
.fl-dh{position:relative;height:440px}
.fl-dh .u2-pic{position:absolute;inset:0}
.fl-dh .u2-pic img{object-position:center 15%}
.fl-dh .tx{position:absolute;left:0;right:0;bottom:0;padding:140px 20px 12px;background:linear-gradient(transparent,var(--bg) 92%)}
.fl-dh .t{font-size:36px;font-weight:300;line-height:1.05}
.fl-dh .s{font-size:14px;color:var(--sub);margin-top:6px}
.fl-sum{font-size:17px;font-weight:300;line-height:1.5;margin:6px 0 10px;white-space:pre-line}
.fl-sum.cl{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:6;overflow:hidden}
.fl-ep{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #222;width:100%;text-align:left;align-items:flex-start}
.fl-ep b{flex:none;width:40px;font-size:26px;font-weight:200;color:var(--accent);text-align:center;line-height:1.1}
.fl-ep .n{font-size:17px;font-weight:300;line-height:1.2}
.fl-ep .d{font-size:13px;color:var(--sub);margin-top:2px}
.fl-ep .d.fut{color:#f0a30a}
.fl-ep p{font-size:15px;font-weight:300;line-height:1.45;margin-top:8px;color:#ccc;display:none;white-space:pre-line}
.fl-ep.open p{display:block;animation:trFade .3s}
.fl-cast{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.fl-cm .u2-pic{aspect-ratio:1;width:100%}
.fl-cm .n{font-size:14px;margin-top:4px;line-height:1.15}
.fl-cm .c{font-size:12px;color:var(--sub);line-height:1.15}
.fl-w{display:flex;gap:12px;background:var(--panel);margin-bottom:10px;width:100%;text-align:left;position:relative;transition:transform .15s,opacity .25s}
.fl-w:active{transform:scale(.97)}
.fl-w .u2-pic{width:80px;flex:none;aspect-ratio:2/3}
.fl-w .i{flex:1;min-width:0;padding:10px 46px 10px 0;display:flex;flex-direction:column;justify-content:center}
.fl-w .n{font-size:20px;font-weight:300;line-height:1.15}
.fl-w .e{font-size:14px;color:var(--sub);margin-top:4px}
.fl-w .e.nw{color:#ff6a5a}
.fl-w .x{position:absolute;right:0;top:0;width:46px;height:46px;display:grid;place-items:center;color:var(--sub)}
.fl-w .x svg{width:18px;height:18px}
`);

// ---------- lista mea + verificare episoade noi
function flAdd(s, prev) {
  const l = flList();
  if (l.some(x => x.id === s.id)) return;
  l.unshift({ id: s.id, name: s.name, img: posterOf(s), status: s.status, prev: prev || null, nextAir: null, nextTxt: '', newEp: null, chk: 0 });
  savePrefs();
}
function flRemove(id) { prefs.fl_list = flList().filter(x => x.id !== id); savePrefs(); }
const flHas = id => flList().some(x => x.id === id);
let flChecking = false;
async function flCheck(force) {
  if (flChecking) return false;
  flChecking = true; let changed = false;
  try {
    for (const it of flList()) {
      if (!force && Date.now() - (it.chk || 0) < 4 * 3600e3) continue;
      try {
        const s = await jget(TV + 'shows/' + it.id + '?embed[]=nextepisode&embed[]=previousepisode');
        const E = s._embedded || {}, p = E.previousepisode, n = E.nextepisode;
        if (p) {
          if (it.prev && p.id !== it.prev) { it.newEp = { txt: epCode(p), name: p.name, date: p.airdate }; notify(it.name, 'Episod nou: ' + epCode(p) + (p.name ? ' · ' + p.name : '')); sfx('notify'); }
          it.prev = p.id;
        }
        it.nextAir = n ? n.airdate : null; it.nextTxt = n ? epCode(n) : ''; it.status = s.status; it.chk = Date.now(); changed = true;
      } catch { /* mai încercăm data viitoare */ }
    }
    if (changed) savePrefs();
  } finally { flChecking = false; }
  return changed;
}
const flNew = () => flList().filter(x => x.newEp).length;

// ---------- carduri
function showCard(s) {
  const r = s.rating && s.rating.average;
  return h('button', { class: 'fl-card', onclick: () => openShow(s) },
    h('div', { style: { position: 'relative' } }, pic(posterOf(s), '', s.name), r ? h('div', { class: 'fl-rt' }, h('b', {}, '★ '), r.toFixed(1)) : null),
    h('div', { class: 'n' }, s.name), h('div', { class: 'm' }, [s.premiered && s.premiered.slice(0, 4), (s.genres || [])[0]].filter(Boolean).join(' · ')));
}

// ---------- fișa serialului
function openShow(s0) {
  layer((el, close) => {
    const det = h('div', { class: 'rt-det' });
    el.append(det, h('button', { class: 'u2-fab', style: { left: '12px', top: '14px' }, 'aria-label': 'înapoi', html: ic('back', ''), onclick: close }));
    let s = s0, eps = [], cast = [], tab = 0, season = null, loaded = false, failed = false;
    const body = h('div'), tabs = h('div', { class: 'u2-chips' });
    const pw = () => { const on = flHas(s.id); watch.className = 'btn' + (on ? '' : ' acc'); watch.textContent = on ? '✓ în lista „de văzut”' : '+ de văzut'; };
    const watch = h('button', { class: 'btn', style: { minHeight: '48px' }, onclick: () => {
      if (flHas(s.id)) { flRemove(s.id); toast('Scos din „de văzut”.'); } else {
        const past = eps.filter(e => e.airdate && e.airdate <= dayKey()); flAdd(s, past.length ? past[past.length - 1].id : null);
        toast('Adăugat la „de văzut”. Te anunț la episoade noi.'); anim.pulse(watch);
        flCheck(true).then(() => FL.refresh && FL.refresh());
      }
      pw(); FL.refresh && FL.refresh();
    } });
    const sum = h('div', { class: 'fl-sum cl' });
    const draw = () => {
      const r = s.rating && s.rating.average;
      det.replaceChildren(
        h('div', { class: 'fl-dh' }, pic(posterOf(s, true) || posterOf(s), '', s.name),
          h('div', { class: 'tx' }, h('div', { class: 't' }, s.name),
            h('div', { class: 's' }, [r ? '★ ' + r.toFixed(1) : '', s.premiered && s.premiered.slice(0, 4), s.status === 'Running' ? 'în desfășurare' : s.status === 'Ended' ? 'încheiat' : s.status, s.runtime || s.averageRuntime ? (s.runtime || s.averageRuntime) + ' min' : '', (s.network || s.webChannel || {}).name].filter(Boolean).join(' · ')))),
        h('div', { class: 'rt-pd' },
          h('div', { class: 'rt-meta' }, ...(s.genres || []).map(g => h('span', {}, g))),
          h('div', { class: 'rt-row2' }, watch), tabs, body));
      pw(); paintTabs(); paintBody();
      anim.stagger(det.querySelector('.rt-pd'));
    };
    const paintTabs = () => {
      tabs.replaceChildren(...['despre', 'episoade', 'distribuție'].map((t, i) => h('button', { class: 'u2-chip' + (tab === i ? ' on' : ''), onclick: () => { tab = i; paintTabs(); paintBody(); } }, t)));
    };
    const paintBody = () => {
      if (tab === 0) {
        sum.textContent = sumOf(s); sum.classList.add('cl');
        const more = h('button', { class: 'btn', style: { marginTop: '6px' }, onclick: () => { sum.classList.toggle('cl'); more.textContent = sum.classList.contains('cl') ? 'citește tot' : 'mai puțin'; } }, 'citește tot');
        render(body, sum, sumOf(s).length > 220 ? more : null,
          s.officialSite ? h('button', { class: 'btn', style: { marginTop: '12px', display: 'block' }, onclick: () => window.open(s.officialSite, '_blank', 'noopener') }, 'site-ul oficial') : null,
          s.schedule && s.schedule.days && s.schedule.days.length ? h('div', { class: 'sub', style: { marginTop: '14px' } }, 'difuzare: ' + s.schedule.days.join(', ') + (s.schedule.time ? ' · ' + s.schedule.time : '')) : null);
      } else if (!loaded) {
        render(body, failed ? netErr(loadFull) : loading());
      } else if (tab === 1) {
        if (!eps.length) { render(body, emptyState({ icon: 'film', title: 'fără episoade', text: 'Încă nu există episoade listate pentru acest serial.' })); return; }
        const seas = [...new Set(eps.map(e => e.season))], today = dayKey();
        if (season == null) { const cur = eps.filter(e => e.airdate && e.airdate <= today); season = cur.length ? cur[cur.length - 1].season : seas[0]; }
        const chips = h('div', { class: 'u2-chips' }, ...seas.map(n => h('button', { class: 'u2-chip' + (n === season ? ' on' : ''), onclick: () => { season = n; paintBody(); } }, 'sezon ' + n)));
        const list = eps.filter(e => e.season === season).map(e => {
          const r = h('button', { class: 'fl-ep', onclick: () => r.classList.toggle('open') }, h('b', {}, e.number || '·'),
            h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'n' }, e.name), h('div', { class: 'd' + (e.airdate > today ? ' fut' : '') }, [dRo(e.airdate), e.runtime ? e.runtime + ' min' : '', e.airdate > today ? 'urmează' : ''].filter(Boolean).join(' · ')), h('p', {}, strip(e.summary) || 'Fără rezumat.')));
          return r;
        });
        render(body, chips, ...list);
        const on = chips.querySelector('.on'); if (on) chips.scrollLeft = Math.max(0, on.offsetLeft - 60);
      } else {
        if (!cast.length) { render(body, emptyState({ icon: 'people', title: 'fără distribuție', text: 'Nu există încă informații despre actori.' })); return; }
        render(body, h('div', { class: 'fl-cast' }, ...cast.slice(0, 30).map(c => h('div', { class: 'fl-cm' }, pic(c.person.image ? c.person.image.medium : '', '', c.person.name), h('div', { class: 'n' }, c.person.name), h('div', { class: 'c' }, c.character.name)))));
      }
    };
    const loadFull = async () => {
      failed = false; if (tab) paintBody();
      try {
        const f = await jget(TV + 'shows/' + s0.id + '?embed[]=episodes&embed[]=cast');
        eps = (f._embedded.episodes || []).filter(e => e.season); cast = f._embedded.cast || [];
        s = f; loaded = true;
        const it = flList().find(x => x.id === s.id);
        if (it) { it.newEp = null; const past = eps.filter(e => e.airdate && e.airdate <= dayKey()); if (past.length) it.prev = past[past.length - 1].id; savePrefs(); FL.refresh && FL.refresh(); }
        draw();
      } catch { failed = true; if (tab) paintBody(); else toast('Nu am putut încărca episoadele.'); }
    };
    draw(); loadFull();
  });
}

// ---------- „la TV”
const CHAN = [['RO', 'România'], ['US', 'SUA'], ['GB', 'Marea Britanie'], ['web', 'streaming']];
async function flSchedule(code) {
  const d = dayKey();
  const u = code === 'web' ? TV + 'schedule/web?date=' + d : TV + 'schedule?country=' + code + '&date=' + d;
  const j = await jget(u);
  const list = j.map(e => code === 'web' ? Object.assign({}, e, { show: e._embedded && e._embedded.show }) : e).filter(e => e.show && e.show.image);
  const seen = new Set(), out = [];
  list.sort((a, b) => (a.airtime || '99').localeCompare(b.airtime || '99'));
  const NOT = /news|talk|sports|variety|panel|game show|reality/i;
  const good = list.filter(e => !NOT.test(e.show.type || '') && !/news/i.test(e.show.name));
  if (good.length >= 5) list.splice(0, list.length, ...good);
  const prime = list.filter(e => (e.airtime || '') >= '18:00');
  for (const e of (prime.length >= 5 ? prime : list)) { if (seen.has(e.show.id)) continue; seen.add(e.show.id); out.push(e); }
  return out;
}

register({
  id: 'filme', name: 'Filme și seriale', icon: 'film', color: '#a21caf',
  build(el, st) {
    // --- la TV
    let code = prefs.fl_chan || 'RO';
    const chips = h('div', { class: 'u2-chips' }), box = h('div');
    const note = h('div', { class: 'sub', style: { fontSize: '13px', margin: '0 0 10px' } });
    const paintChips = () => chips.replaceChildren(...CHAN.map(([c, n]) => h('button', { class: 'u2-chip' + (c === code ? ' on' : ''), onclick: () => { code = c; prefs.fl_chan = c; savePrefs(); loadTV(); } }, n)));
    const loadTV = async () => {
      paintChips(); render(box, loading()); note.textContent = '';
      try {
        let list = await flSchedule(code);
        if (!list.length && code === 'RO') { code = 'US'; list = await flSchedule('US'); paintChips(); note.textContent = 'Programul TV din România nu e disponibil — îți arăt SUA.'; }
        else if (code === 'web') note.textContent = 'Ce apare azi pe platformele de streaming.';
        else if (code !== 'RO') note.textContent = 'Orele sunt cele locale ale țării.';
        if (!list.length) { render(box, emptyState({ icon: 'tvs', title: 'nimic în program', text: 'Nu am găsit emisiuni pentru azi. Încearcă alt canal.' })); return; }
        const first = list[0];
        render(box, h('button', { class: 'fl-big', onclick: () => openShow(first.show) }, pic(posterOf(first.show, true), '', first.show.name),
          h('div', { class: 'tx' }, h('div', { class: 'k' }, 'în seara asta · ' + (first.airtime || '')), h('div', { class: 't' }, first.show.name), h('div', { class: 's' }, epCode(first) + (first.name ? ' · ' + first.name : '')))),
          ...list.slice(1, 40).map(e => h('button', { class: 'fl-tv', onclick: () => openShow(e.show) }, pic(posterOf(e.show), '', e.show.name),
            h('div', { class: 'i' }, h('div', { class: 'h' }, e.airtime || '··:··'), h('div', { class: 'n' }, e.show.name), h('div', { class: 'e' }, epCode(e) + (e.name ? ' · ' + e.name : '')), h('div', { class: 'e' }, (e.show.network || e.show.webChannel || {}).name || '')))));
      } catch { render(box, netErr(loadTV)); }
    };
    // --- caută
    const results = h('div');
    const q = h('input', { class: 'field', placeholder: 'numele unui serial sau film…', enterkeyhint: 'search', onkeydown: e => { if (e.key === 'Enter') search(); } });
    const hint = () => render(results, emptyState({ icon: 'search', title: 'ce vrei să vezi?', text: 'Caută un serial și vezi rezumatul, sezoanele, episoadele și distribuția.', color: '#a21caf' }));
    const search = async () => {
      const t = q.value.trim(); if (!t) { hint(); return; }
      render(results, loading());
      try {
        const j = await jget(TV + 'search/shows?q=' + encodeURIComponent(t));
        if (!j.length) { render(results, emptyState({ icon: 'search', title: 'nimic găsit', text: 'Nu există niciun serial cu „' + t + '”. Încearcă numele în engleză.', color: '#a16207' })); return; }
        render(results, h('div', { class: 'fl-grid' }, ...j.map(x => showCard(x.show))));
      } catch { render(results, netErr(search)); }
    };
    const pSearch = h('div', {}, h('div', { class: 'rt-row2' }, q, h('button', { class: 'btn acc', style: { flex: 'none', width: '56px' }, 'aria-label': 'caută', html: ic('search', ''), onclick: search })), results);
    // --- lista mea
    const wbox = h('div');
    const refresh = st.refresh = FL.refresh = () => {
      const l = flList().slice().sort((a, b) => (b.newEp ? 1 : 0) - (a.newEp ? 1 : 0) || (a.nextAir || '9').localeCompare(b.nextAir || '9'));
      if (!l.length) { render(wbox, emptyState({ icon: 'bookmark', title: 'lista ta e goală', text: 'Deschide un serial și apasă „+ de văzut”. Te anunț când apare un episod nou.', action: { label: 'caută un serial', run: () => { pv.go(1); q.focus(); } }, color: '#a21caf' })); return; }
      render(wbox, ...l.map(it => {
        const info = it.newEp ? 'episod nou: ' + it.newEp.txt + (it.newEp.name ? ' · ' + it.newEp.name : '') : it.nextAir ? 'urmează ' + it.nextTxt + ' · ' + dRo(it.nextAir) : it.status === 'Ended' ? 'serial încheiat' : it.chk ? 'fără dată anunțată' : 'se verifică…';
        const r = h('button', { class: 'fl-w', onclick: () => { it.newEp = null; savePrefs(); openShow({ id: it.id, name: it.name, image: it.img ? { medium: it.img, original: it.img } : null, status: it.status }); } },
          pic(it.img, '', it.name), h('div', { class: 'i' }, h('div', { class: 'n' }, it.name), h('div', { class: 'e' + (it.newEp ? ' nw' : '') }, info)),
          h('span', { class: 'x', role: 'button', 'aria-label': 'scoate', html: ic('x', ''), onclick: ev => { ev.stopPropagation(); r.style.opacity = 0; r.style.transform = 'translateX(60px)'; setTimeout(() => { flRemove(it.id); refresh(); }, 250); } }));
        return r;
      }));
    };
    const pv = pivot('FILME ȘI SERIALE', [
      { title: 'la tv', el: h('div', {}, chips, note, box) }, { title: 'caută', el: pSearch }, { title: 'de văzut', el: wbox, onShow: () => { refresh(); flCheck(false).then(c => c && refresh()); } }]);
    el.append(pv);
    hint(); refresh(); loadTV();
  },
  show(el, st) { st.refresh(); flCheck(false).then(c => c && st.refresh()); },
  live(L) {
    flCheck(false).catch(() => {});
    const bd = L.tile.querySelector('.badge'); if (bd) bd.textContent = flNew() || '';
    if (L.size === 's') { L.hasBack = false; return; }
    if (!FL.tonight && !FL.busy && Date.now() - FL.tt > 3600e3) {
      FL.busy = true; FL.tt = Date.now();
      flSchedule(prefs.fl_chan === 'web' ? 'web' : 'US').then(l => { FL.tonight = l; L._k = ''; }).catch(() => {}).finally(() => { FL.busy = false; });
    }
    const nw = flList().find(x => x.newEp), nx = flList().filter(x => x.nextAir).sort((a, b) => a.nextAir.localeCompare(b.nextAir))[0];
    const T = FL.tonight && FL.tonight.length ? FL.tonight[(L._n = ((L._n || 0) + 1)) % Math.min(FL.tonight.length, 8)] : null;
    const pick = nw || nx;
    const key = (pick ? pick.id : '') + '|' + (T ? T.show.id : '') + '|' + (nw ? 1 : 0);
    if (L._k === key) return; L._k = key;
    const img = pick ? pick.img : T ? posterOf(T.show) : '';
    if (img) {
      L.front.replaceChildren(h('div', { class: 'photo', style: { backgroundImage: 'url(' + img + ')', backgroundPosition: 'center 20%' } }),
        h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: '30px 10px 8px', background: 'linear-gradient(transparent,rgba(0,0,0,.85))' } },
          h('div', { class: 'small' }, nw ? 'episod nou' : pick ? 'urmează ' + dRo(pick.nextAir) : 'în seara asta'), h('div', { class: 'mid clip', style: { fontSize: '16px' } }, pick ? pick.name : T.show.name)));
    } else L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '34px' } }, 'filme'));
    if (L.size === 'w') {
      const rb = WG.btn('refresh', 'verifică episoade noi', () => { flCheck(true).then(() => { L._k = ''; APPS.filme.live(L); toast('Verificat.'); }, () => toast('Nu am conexiune.')); });
      rb.style.cssText = 'position:absolute;right:8px;top:8px;z-index:3;background:rgba(0,0,0,.5)';
      L.front.append(rb);
    }
    const lines = [];
    if (nw) lines.push(h('div', { class: 'mid clip' }, nw.name + ' · ' + nw.newEp.txt));
    if (FL.tonight) for (const e of FL.tonight.slice(0, 3)) lines.push(h('div', { class: 'small clip', style: { fontSize: '13px' } }, (e.airtime || '') + '  ' + e.show.name));
    if (lines.length) { L.back.replaceChildren(h('div', { class: 'small' }, 'la tv acum'), ...lines); L.hasBack = true; } else L.hasBack = false;
  },
});

})(h);
