'use strict';
// Lume — Știri (RSS prin /fetch), Radio (Radio Browser), Bani (curs BNR, convertor, cheltuieli).
(() => {

// ---------- Iconițe noi ----------
Object.assign(P, {
  news: '<rect x="3" y="4" width="18" height="16"/><path d="M7 8h6v5H7zM15 8h3M15 12h3M7 16h11"/>',
  radio: '<rect x="3" y="8" width="18" height="13"/><path d="M5 8L17 3"/><circle cx="15" cy="14.5" r="2.5"/><path d="M6 12h4M6 17h4"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.2-.6-2.6-1.6M12 6.5v1.5M12 16v1.5"/>',
  down: '<path d="M12 4v16M5 13l7 7 7-7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" fill="currentColor"/>',
  star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.3l-5.6 3.1 1.1-6.3-4.5-4.4 6.2-.9z"/>',
  swap: '<path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/>',
  food: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 1.5-3 4.5-3 9h3"/>',
  car: '<path d="M4 16v-5l2-5h12l2 5v5M3 16h18M7 16v2M17 16v2"/><circle cx="7.5" cy="13.5" r=".8"/><circle cx="16.5" cy="13.5" r=".8"/>',
  game: '<circle cx="12" cy="12" r="9"/><path d="M8.5 10.5h.01M15.5 10.5h.01M8.5 15c1 1 2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
});

// ---------- Animații (fallback local, dacă nu există anim global) ----------
const anim = window.anim || (() => {
  const go = (el, cls, ms) => {
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el._lmT); el._lmT = setTimeout(() => el.classList.remove(cls), ms);
  };
  return {
    stagger(box) {
      [...box.children].forEach((ch, i) => {
        ch.classList.remove('lm-in');
        ch.style.animationDelay = Math.min(i, 12) * 45 + 'ms';
        void ch.offsetWidth; ch.classList.add('lm-in');
      });
    },
    pop: el => go(el, 'lm-pop', 450),
    shake: el => go(el, 'lm-shake', 420),
    pulse: el => go(el, 'lm-pulse', 500),
    count(el, from, to, ms, fmt = v => String(Math.round(v))) {
      const tok = el._cnt = {}, t0 = performance.now();
      const step = () => {
        if (el._cnt !== tok) return;
        const p = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step);
      };
      step();
    },
  };
})();

document.head.append(h('style', {}, `
.dots{display:flex;gap:12px;justify-content:center;align-items:center;height:56px}
.dots i{width:10px;height:10px;background:var(--accent);display:block;animation:lmDot 1.2s ease-in-out infinite}
.dots i:nth-child(2){animation-delay:.12s}.dots i:nth-child(3){animation-delay:.24s}.dots i:nth-child(4){animation-delay:.36s}.dots i:nth-child(5){animation-delay:.48s}
@keyframes lmDot{0%,100%{transform:translateY(0);opacity:.25}40%{transform:translateY(-12px);opacity:1}}
.lm-in{animation:lmIn .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes lmIn{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
.lm-pop{animation:lmPop .4s cubic-bezier(.2,.8,.2,1) both}
@keyframes lmPop{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
.lm-shake{animation:lmShake .42s}
@keyframes lmShake{20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
.lm-pulse{animation:lmPulse .5s}
@keyframes lmPulse{40%{transform:scale(1.12)}}
.lm-err{padding:20px 0;display:grid;gap:10px;justify-items:start}
.lm-err-t{font-size:26px;font-weight:300;line-height:1.15}
.lm-err .sub{font-size:16px;line-height:1.4}
/* Știri */
.nw-pull{height:0;display:flex;justify-content:center;align-items:flex-end;overflow:hidden;color:var(--accent);transition:height .25s cubic-bezier(.2,.8,.2,1)}
.nw-pull span{display:block;width:28px;height:28px;margin-bottom:6px}
.nw-pull svg{width:28px;height:28px}
.nw-hero{position:relative;display:block;width:calc(100% + 40px);margin:6px -20px 14px;height:280px;overflow:hidden;background:var(--accent);color:#fff;text-align:left}
.nw-hero-img{position:absolute;inset:0;background-size:cover;background-position:center;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.nw-hero:active .nw-hero-img{transform:scale(1.04)}
.nw-hero-tx{position:absolute;left:0;right:0;bottom:0;padding:70px 20px 16px;background:linear-gradient(transparent,rgba(0,0,0,.85))}
.nw-hero-t{font-size:30px;font-weight:300;line-height:1.1}
.nw-hero-s{font-size:14px;opacity:.85;margin-top:8px}
.nw-row{align-items:flex-start}
.nw-row.nw-read .t1{opacity:.45}
.nw-row.nw-read .sq{opacity:.5}
.nw-off{font-size:14px;color:var(--sub);padding:2px 0 10px}
.nw-nou{display:inline-block;width:8px;height:8px;background:var(--accent);margin-right:6px;vertical-align:middle}
@media (min-width:900px){.nw-hero{height:360px}.nw-page-g{display:block}}
.nw-row .sq{width:84px;height:84px}
.nw-row .t1{font-size:19px;line-height:1.2;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.nw-row .t2{margin-top:6px}
.nw-slide{position:absolute;inset:0;overflow:hidden;animation:lmUp .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes lmUp{from{transform:translateY(100%)}to{transform:none}}
.nw-slide .photo{background-color:#1f1f1f}
.nw-lt{position:absolute;left:0;right:0;bottom:calc(var(--lz) + 4px);padding:26px 8px 0;background:linear-gradient(transparent,rgba(0,0,0,.8));font-size:15px;line-height:1.2;color:#fff}
.nw-r-img{height:240px;background-size:cover;background-position:center;margin:-6px -20px 0;flex:none}
.nw-r-s{font-size:13px;color:var(--sub);margin:14px 0 4px}
.nw-r-t{font-size:30px;font-weight:300;line-height:1.15;margin-bottom:14px}
.nw-r-d{font-size:18px;line-height:1.5;font-weight:300}
/* Radio */
.rd-mini{flex:none;display:flex;align-items:center;gap:12px;padding:8px 14px;background:var(--panel)}
.rd-mn{flex:1;min-width:0;text-align:left;font-size:18px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rd-it.rd-on .t1{color:var(--accent)}
.rd-srch{display:flex;gap:8px;align-items:stretch;margin-bottom:12px}
.rd-srch .field{flex:1;min-width:0}
.rd-name{overflow:hidden;white-space:nowrap;font-size:56px;font-weight:200;line-height:1.1;padding-top:12px}
.rd-name>span{display:inline-block;white-space:nowrap;will-change:transform}
@keyframes rdMq{from{transform:translateX(0)}to{transform:translateX(var(--mv))}}
.rd-eq{display:flex;align-items:flex-end;gap:5px;height:150px;margin:18px 0}
.rd-eq i{flex:1;height:100%;background:var(--accent);transform-origin:50% 100%;animation:rdEq .9s ease-in-out infinite alternate}
.rd-eq.paused i{animation:none;transform:scaleY(.1)}
.rd-eq.sm{height:34px;gap:3px;margin:8px 0 0}
@keyframes rdEq{from{transform:scaleY(.08)}to{transform:scaleY(1)}}
.rd-st{font-size:16px;color:var(--sub)}
.rd-ctl{display:flex;gap:18px;margin-top:22px}
.rd-big{width:76px;height:76px;border:3px solid var(--fg);border-radius:50%;display:grid;place-items:center;flex:none}
.rd-big svg{width:30px;height:30px}
.rd-big.acc{background:var(--accent);border-color:var(--accent);color:#fff}
.rd-star path{fill:none;transition:fill .45s ease}
.rd-star.on path{fill:currentColor}
/* Bani */
.bn-conv{display:grid;gap:6px;padding-bottom:12px}
.bn-row{display:flex;align-items:center;gap:12px;border-bottom:1px solid var(--line);padding:4px 0 8px}
.bn-code{flex:none;min-width:92px;height:52px;padding:0 10px;background:var(--panel);font-size:20px;font-weight:400}
.bn-code.act{background:var(--accent);color:#fff}
.bn-amt,.bn-out{flex:1;min-width:0;width:100%;background:transparent;border:0;outline:none;text-align:right;font-size:clamp(34px,11vw,60px);font-weight:200;letter-spacing:-1px;color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0}
.bn-swap{display:flex;justify-content:flex-end}
.bn-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:6px 0}
.bn-chips::-webkit-scrollbar{display:none}
.bn-chip{flex:none;padding:10px 14px;border:2px solid var(--line);font-size:15px}
.bn-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.bn-wheel{position:relative;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:10px calc(50% - 48px)}
.bn-wheel::-webkit-scrollbar{display:none}
.bn-wi{flex:0 0 96px;scroll-snap-align:center;font-size:30px;font-weight:200;text-align:center;opacity:.3;transition:opacity .2s,color .2s}
.bn-wi.on{opacity:1;color:var(--accent)}
.bn-sp{margin-bottom:10px}
.bn-spark{width:100%;height:110px;display:block;overflow:visible}
.bn-spark path{fill:none;stroke:var(--accent);stroke-width:2.5;vector-effect:non-scaling-stroke;stroke-linejoin:round;transition:stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1)}
.bn-tr{display:inline-flex;align-items:center;margin-left:6px;vertical-align:middle}
.bn-tr svg{width:16px;height:16px}
.bn-up{color:#7ad37a}.bn-dn{color:#ff6b6b}
.bn-sq{font-size:13px;font-weight:600}
.bn-tot{font-size:64px;font-weight:200;line-height:1;margin:4px 0 14px;white-space:nowrap}
.bn-tot small{font-size:20px;color:var(--sub);margin-left:8px}
.bn-don-w{display:flex;align-items:center;gap:16px;margin-bottom:14px}
.bn-don{width:140px;height:140px;flex:none}
.bn-don svg{width:100%;height:100%;overflow:visible}
.bn-don circle{fill:none;stroke-width:14;transition:stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)}
.bn-leg{display:grid;gap:6px;font-size:15px}
.bn-leg i{display:inline-block;width:12px;height:12px;margin-right:8px;vertical-align:middle}
.bn-form{display:grid;gap:10px;margin:8px 0 16px}
.bn-form .cats{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.bn-form .cats::-webkit-scrollbar{display:none}
.bn-cat{flex:none;display:flex;align-items:center;gap:6px;padding:10px 12px;border:2px solid var(--line);font-size:15px}
.bn-cat svg{width:18px;height:18px}
.bn-cat.on{background:var(--accent);border-color:var(--accent);color:#fff}
.bn-ch .sq{color:#fff}
.bn-ch .sq svg{width:22px;height:22px}
.bn-lnum{font-size:28px;line-height:1.05}
.bn-quick{display:flex;gap:6px;flex-wrap:wrap;padding:2px 0 6px}
.bn-q{min-height:44px;padding:0 14px;border:1px solid var(--line);font-size:16px;transition:transform .15s}
.bn-q:active{transform:scale(.93)}
.bn-lim{margin:4px 0 14px}
.bn-lim .bar{height:8px;background:var(--panel);margin-top:8px;overflow:hidden}
.bn-lim .bar i{display:block;height:100%;background:var(--accent);transform-origin:left;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.bn-lim.over .bar i{background:#e51400}
.bn-out{cursor:pointer}
@media (min-width:900px){.bn-conv{max-width:560px}}
`));

// ---------- Utilitare comune ----------
const lmMesaj = e => (e && e.message && !/fetch|network|Load failed/i.test(e.message)) ? e.message : 'Verifică conexiunea la internet.';
const lmDots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
const lmEroare = (e, retry) => h('div', { class: 'lm-err' },
  h('div', { class: 'lm-err-t' }, 'Nu am putut încărca.'),
  h('div', { class: 'sub' }, lmMesaj(e)),
  h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou'));
async function lmTxt(url) {
  const r = await api('/fetch?url=' + encodeURIComponent(url));
  if (r.status && r.status >= 400) throw new Error('sursa a răspuns cu eroarea ' + r.status + '.');
  return r.text || '';
}
const urlFundal = u => 'url("' + String(u).replace(/"/g, '%22') + '")';
function relTimp(ms) {
  if (!ms) return '';
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'chiar acum';
  if (m < 60) return 'acum ' + m + ' min';
  const o = Math.round(m / 60);
  if (o < 24) return 'acum ' + o + (o === 1 ? ' oră' : ' ore');
  const z = Math.round(o / 24);
  return 'acum ' + z + (z === 1 ? ' zi' : ' zile');
}

// =====================================================================
// ŞTIRI — cititor RSS / Atom
// =====================================================================
const NW_TTL = 10 * 60 * 1000;
const NW_CACHE = new Map(); // adresă -> { t, items, err }
const NW_IMPLICIT = [
  { name: 'Digi24', url: 'https://www.digi24.ro/rss' },
  { name: 'HotNews', url: 'https://hotnews.ro/feed' },
  { name: 'G4Media', url: 'https://www.g4media.ro/feed' },
  { name: 'Mediafax', url: 'https://www.mediafax.ro/rss' },
  { name: 'Biziday', url: 'https://www.biziday.ro/feed/' },
  { name: 'Hacker News', url: 'https://hnrss.org/frontpage' },
];
const nwSurse = () => prefs.stiri_surse || NW_IMPLICIT.map(s => ({ ...s }));
const nwKid = (n, name) => [...n.children].find(c => c.localName === name);
const nwTxt = (n, name) => { const c = nwKid(n, name); return c ? c.textContent.trim() : ''; };
const nwAbs = (u, base) => {
  if (!u) return '';
  try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; }
};
function nwParse(txt, base) {
  const doc = new DOMParser().parseFromString(txt, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('feedul nu se poate citi.');
  const out = [];
  for (const it of doc.getElementsByTagName('*')) {
    if (it.localName !== 'item' && it.localName !== 'entry') continue;
    const kids = [...it.children];
    const att = (c, a) => (c ? c.getAttribute(a) || '' : '');
    const title = nwTxt(it, 'title');
    let link = '';
    for (const l of kids.filter(c => c.localName === 'link')) {
      const href = l.getAttribute('href') || l.textContent.trim();
      const rel = l.getAttribute('rel');
      if (href && (!rel || rel === 'alternate')) { link = href; break; }
    }
    const rawText = kids.filter(c => ['description', 'summary', 'content', 'encoded'].includes(c.localName))
      .map(c => c.textContent).join(' ');
    const d = new DOMParser().parseFromString(rawText, 'text/html'); // document inert: nu încarcă imagini
    const text = (d.body ? d.body.textContent : '').replace(/\s+/g, ' ').trim();
    const isImg = u => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u);
    const enc = kids.find(c => c.localName === 'enclosure' && (/image/.test(att(c, 'type')) || isImg(att(c, 'url'))));
    const mc = kids.find(c => c.localName === 'content' && att(c, 'url') && (/image/.test(att(c, 'medium') + att(c, 'type')) || isImg(att(c, 'url'))));
    const th = kids.find(c => c.localName === 'thumbnail' && att(c, 'url'));
    const rawImg = att(enc, 'url') || att(mc, 'url') || att(th, 'url') || att(d.querySelector('img'), 'src');
    const dt = nwTxt(it, 'pubDate') || nwTxt(it, 'published') || nwTxt(it, 'updated') || nwTxt(it, 'date');
    out.push({
      title, link: link ? nwAbs(link, base) : '', img: nwAbs(rawImg, link || base),
      text: text.slice(0, 900), date: Date.parse(dt) || 0,
    });
  }
  return out;
}
// copie offline: ultimele articole ale fiecărei surse, în localStorage
const NW_LS = 'mozaic-stiri-offline';
const nwLs = () => { try { return JSON.parse(localStorage.getItem(NW_LS) || '{}') || {}; } catch { return {}; } };
function nwLsPune(url, items) {
  const m = nwLs(); m[url] = { t: Date.now(), items: items.slice(0, 25).map(i => ({ ...i, text: (i.text || '').slice(0, 500) })) };
  const ks = Object.keys(m); if (ks.length > 12) for (const k of ks.slice(0, ks.length - 12)) delete m[k];
  try { localStorage.setItem(NW_LS, JSON.stringify(m)); } catch { /* plin */ }
}
const nwCitit = () => prefs.stiri_cit || {};
const nwId = it => String(it.link || it.title).slice(-90);
const nwEsteCitit = it => !!nwCitit()[nwId(it)];
function nwMarcheaza(it) {
  const c = { ...nwCitit() }; c[nwId(it)] = Date.now();
  const ks = Object.keys(c);
  if (ks.length > 500) for (const k of ks.sort((a, b) => c[a] - c[b]).slice(0, ks.length - 500)) delete c[k];
  prefs.stiri_cit = c; savePrefs();
}
const nwSalv = () => prefs.stiri_salv || [];
const nwEsteSalv = it => nwSalv().some(x => nwId(x) === nwId(it));
function nwComutaSalv(it) {
  prefs.stiri_salv = nwEsteSalv(it) ? nwSalv().filter(x => nwId(x) !== nwId(it)) : [{ ...it, salvat: Date.now() }, ...nwSalv()].slice(0, 60);
  savePrefs();
  return nwEsteSalv(it);
}
async function nwFeed(src, forta) {
  const c = NW_CACHE.get(src.url) || {};
  if (!forta && c.items && Date.now() - c.t < NW_TTL) return c.items;
  if (!forta && c.err && Date.now() - c.err < 60000) {
    if (c.items) return c.items;
    throw new Error('sursa nu răspunde acum.');
  }
  try {
    const items = nwParse(await lmTxt(src.url), src.url).map(i => ({ ...i, src: src.name }));
    NW_CACHE.set(src.url, { t: Date.now(), items });
    nwLsPune(src.url, items);
    return items;
  } catch (e) {
    const off = nwLs()[src.url];
    NW_CACHE.set(src.url, { ...c, err: Date.now() });
    if (!c.items && off && off.items.length) { NW_CACHE.set(src.url, { t: Date.now() - NW_TTL + 60000, items: off.items.map(i => ({ ...i, src: src.name })), off: off.t }); return off.items.map(i => ({ ...i, src: src.name })); }
    throw e;
  }
}
async function nwToate(forta) {
  const res = await Promise.allSettled(nwSurse().filter(s => !s.off).map(s => nwFeed(s, forta)));
  const ok = res.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  const bad = res.find(r => r.status === 'rejected');
  if (bad && !ok.length) throw bad.reason;
  return ok.sort((a, b) => b.date - a.date).slice(0, 80);
}
const nwSub = it => it.src + (it.date ? ' · ' + relTimp(it.date) : '');

function nwCitește(it) {
  nwMarcheaza(it);
  layer((el, close) => {
    el.append(h('div', { class: 'app-body' },
      it.img ? h('div', { class: 'nw-r-img', style: { backgroundImage: urlFundal(it.img) } }) : null,
      h('div', { class: 'nw-r-s' }, nwSub(it)),
      h('div', { class: 'nw-r-t' }, it.title),
      h('div', { class: 'nw-r-d' }, it.text || 'Articolul nu are o descriere. Deschide-l întreg ca să-l citești.')),
      appbar([
        { icon: 'back', label: 'înapoi', run: close },
        { icon: 'globe', label: 'articolul întreg', run: () => (it.link ? window.open(it.link, '_blank', 'noopener') : toast('articolul nu are adresă')) },
        { icon: 'star', label: 'salvează', run: () => toast(nwComutaSalv(it) ? 'salvat pentru citit offline' : 'scos din salvate') },
        { icon: 'bookmark', label: 'citește mai târziu', run: async () => {
          if (!it.link) return toast('articolul nu are adresă');
          try { await api('/read/add', { json: { url: it.link } }); toast('pus la citit mai târziu'); }
          catch (e) { toast(lmMesaj(e)); }
        } },
      ]));
  });
}
function nwRand(it) {
  const sq = h('span', { class: 'sq' }, it.img
    ? h('img', { src: it.img, alt: '', loading: 'lazy', onerror: e => e.target.remove() })
    : (it.src || '?').charAt(0).toUpperCase());
  const row = h('button', { class: 'item nw-row' + (nwEsteCitit(it) ? ' nw-read' : ''), onclick: () => { nwCitește(it); row.classList.add('nw-read'); } }, sq,
    h('span', { class: 'tx' }, h('div', { class: 't1' }, it.title), h('div', { class: 't2' }, nwSub(it))));
  return row;
}
function nwRandeaza(pg) {
  const it = pg.items;
  if (!it.length) { pg.list.replaceChildren(pg.salv ? emptyState({ icon: 'star', title: 'nimic salvat', text: 'Deschide un articol și apasă steaua: îl vei putea citi și fără internet.', color: '#a4c400' }) : emptyState({ icon: 'news', title: 'niciun articol', text: 'Sursa nu a întors nimic acum. Încearcă din nou puțin mai târziu.', color: '#a4c400', action: { label: 'încearcă din nou', run: () => nwIncarca(pg, true) } })); return; }
  const [a, ...rest] = it;
  const hero = h('button', { class: 'nw-hero', onclick: () => nwCitește(a) },
    h('div', { class: 'nw-hero-img', style: a.img ? { backgroundImage: urlFundal(a.img) } : { background: 'var(--accent)' } }),
    h('div', { class: 'nw-hero-tx' }, h('div', { class: 'nw-hero-t' }, a.title), h('div', { class: 'nw-hero-s' }, nwSub(a))));
  const off = pg.src && NW_CACHE.get(pg.src.url) && NW_CACHE.get(pg.src.url).off;
  pg.list.replaceChildren(...(off ? [h('div', { class: 'nw-off' }, 'Ești offline. Articole salvate la ' + hm(new Date(off)) + '.')] : []), hero, ...rest.map(nwRand));
  anim.stagger(pg.list);
}
async function nwIncarca(pg, forta) {
  if (pg.busy) return;
  pg.busy = true;
  pg.list.replaceChildren(lmDots());
  try {
    pg.items = await pg.load(forta);
    pg.loaded = true; pg.t = Date.now();
    nwRandeaza(pg);
  } catch (e) {
    pg.list.replaceChildren(lmEroare(e, () => nwIncarca(pg, true)));
  } finally { pg.busy = false; }
}
// trage în jos de sus = reîmprospătare (săgeata se rotește)
function nwTrage(pg) {
  let y0 = null, dy = 0;
  const set = px => {
    pg.ind.style.height = px + 'px';
    pg.ind.firstChild.style.transform = 'rotate(' + (Math.min(px, 56) / 56 * 180) + 'deg)';
  };
  pg.page.addEventListener('touchstart', e => {
    y0 = !pg.busy && pg.page.parentElement.scrollTop <= 0 ? e.touches[0].clientY : null;
    dy = 0;
  }, { passive: true });
  pg.page.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) return set(0);
    set(Math.min(dy * 0.5, 80));
  }, { passive: true });
  const fin = () => {
    if (y0 == null) return;
    const px = Math.min(dy * 0.5, 80);
    y0 = null;
    if (px >= 56) nwIncarca(pg, true);
    set(0);
  };
  pg.page.addEventListener('touchend', fin, { passive: true });
  pg.page.addEventListener('touchcancel', fin, { passive: true });
}
function nwPagini(st) {
  const pgs = [{ title: 'toate', src: null }, ...nwSurse().filter(s => !s.off).map(s => ({ title: s.name, src: s })), { title: 'salvate', salv: true }].map(p => {
    const pg = { title: p.title, src: p.src, salv: p.salv, list: h('div'), loaded: false, busy: false };
    pg.ind = h('div', { class: 'nw-pull' }, h('span', { html: ic('down', '') }));
    pg.page = h('div', { class: 'nw-page' }, pg.ind, pg.list);
    pg.load = forta => (pg.salv ? Promise.resolve(nwSalv()) : pg.src ? nwFeed(pg.src, forta) : nwToate(forta));
    nwTrage(pg);
    return pg;
  });
  st.pages = pgs;
  st.cur = pgs[0];
  return pivot('ȘTIRI', pgs.map(pg => ({
    title: pg.title, el: pg.page,
    onShow: () => { st.cur = pg; if (!pg.loaded || pg.salv) nwIncarca(pg, false); },
  })));
}
function nwRefac(st) {
  const nv = nwPagini(st);
  st.pv.replaceWith(nv);
  st.pv = nv;
}
function nwSurseEdit(st) {
  layer((el, close) => {
    const list = h('div', { class: 'app-body' });
    const draw = () => {
      const s = nwSurse();
      list.replaceChildren(
        ...s.map((x, i) => h('button', { class: 'item', style: x.off ? { opacity: .45 } : {}, onclick: () => sheet(x.name, [{
          label: x.off ? 'activează' : 'dezactivează (nu apare în „toate”)',
          run: () => { const l = nwSurse().map((z, k) => k === i ? { ...z, off: !z.off } : z); prefs.stiri_surse = l; savePrefs(); nwRefac(st); draw(); },
        }, {
          label: 'șterge', danger: true,
          run: () => { prefs.stiri_surse = nwSurse().filter((_, k) => k !== i); savePrefs(); nwRefac(st); draw(); },
        }]) },
        h('span', { class: 'sq alt', html: ic('news', '') }),
        h('span', { class: 'tx' }, h('div', { class: 't1' }, x.name), h('div', { class: 't2' }, x.url)))),
        h('h4', {}, 'adaugă'),
        h('button', { class: 'btn', onclick: async () => {
          const n = await ask('nume sursă');
          if (!n) return;
          const u = await ask('adresa feedului (RSS sau Atom)', 'https://');
          if (!u || !/^https?:\/\//.test(u)) return toast('adresa trebuie să înceapă cu https://');
          prefs.stiri_surse = [...nwSurse(), { name: n, url: u }];
          savePrefs(); nwRefac(st); draw();
        } }, 'adaugă sursă'),
        h('button', { class: 'btn', onclick: () => {
          prefs.stiri_surse = NW_IMPLICIT.map(s => ({ ...s }));
          savePrefs(); nwRefac(st); draw();
        } }, 'surse implicite'));
    };
    el.append(appHead('ȘTIRI', 'surse').el, list, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    draw();
  });
}

register({
  id: 'stiri', name: 'Știri', icon: 'news', color: '#a4c400',
  build(el, st) {
    st.pv = nwPagini(st);
    el.append(st.pv, appbar([
      { icon: 'refresh', label: 'reîmprospătează', run: () => st.cur && nwIncarca(st.cur, true) },
      { icon: 'check', label: 'tot citit', run: () => { (st.cur.items || []).forEach(nwMarcheaza); toast('marcate ca citite'); nwRandeaza(st.cur); } },
      { icon: 'edit', label: 'surse', run: () => nwSurseEdit(st) },
    ]));
  },
  show(el, st) {
    if (!st.cur.loaded || Date.now() - st.cur.t > NW_TTL) nwIncarca(st.cur, false);
  },
  hide() { prefs.stiri_vazut = Date.now(); savePrefs(); }, // articolele noi = cele de după ultima ieșire
  async live(L) {
    const res = await Promise.allSettled(nwSurse().filter(s => !s.off).map(s => nwFeed(s, false)));
    const all = res.filter(r => r.status === 'fulfilled').flatMap(r => r.value).sort((a, b) => b.date - a.date);
    if (!all.length) return;
    const seen = prefs.stiri_vazut || Date.now();
    L.tile.querySelector('.badge').textContent = all.filter(i => i.date > seen && !nwEsteCitit(i)).length || '';
    if (L.size === 's') { L.hasBack = false; return; }
    if (L.size === 'w') {
      const lst = all.filter(i => !nwEsteCitit(i)).slice(0, 7);
      while (lst.length < 7 && lst.length < all.length) lst.push(all[lst.length]);
      L.front.replaceChildren(WG.box(
        WG.row(WG.sp(h('div', { class: 'wg-k' }, 'știri · ' + (all[0] ? relTimp(all[0].date) : ''))),
          WG.btn('refresh', 'reîncarcă', () => { nwToate(true).then(() => APPS.stiri.live(L), () => toast('Nu am conexiune.')); })),
        h('div', { class: 'wg-tk', style: { '--d': Math.max(10, lst.length * 3) + 's' } }, h('div', {}, ...lst.map(a => h('p', {}, a.title))))));
      L.hasBack = false;
      return;
    }
    L.idx = L.idx === undefined ? 0 : (L.idx + 1) % all.length;
    const a = all[L.idx], b = all[(L.idx + 1) % all.length];
    L.front.replaceChildren(h('div', { class: 'nw-slide' },
      h('div', { class: 'photo', style: a.img ? { backgroundImage: urlFundal(a.img) } : {} }),
      h('div', { class: 'clip nw-lt' }, a.title)));
    L.back.replaceChildren(h('div', { class: 'small' }, b.src), h('div', { class: 'mid clip' }, b.title));
    L.hasBack = true;
  },
});

// =====================================================================
// RADIO — posturi prin Radio Browser, redare în <audio> propriu
// =====================================================================
const RD_RO = 'https://de1.api.radio-browser.info/json/stations/search?countrycode=RO&order=clickcount&reverse=true&limit=60&hidebroken=true';
const rdAudio = new Audio();
rdAudio.preload = 'none';
const RD = { now: null, stare: 'oprit', ro: null, ui: null, mini: null, refFav: null };
RD.now = prefs.radio_ultim || null;
const RD_TXT = { oprit: 'oprit', incarca: 'se încarcă', canta: 'acum se aude', pauza: 'în pauză', eroare: 'nu răspunde' };
const rdCanta = () => RD.stare === 'canta' || RD.stare === 'incarca';
const rdTxt = () => RD_TXT[RD.stare] || '';
const rdFav = () => prefs.radio_fav || [];
const rdEsteFav = s => rdFav().some(f => f.url === s.url);
const rdCol = name => ['#d80073', '#1ba1e2', '#a4c400', '#e3a21a', '#6a00ff', '#00a300', '#f0500a', '#2d89ef'][[...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 8];
const rdEtich = s => [...String(s.tags || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 3),
  s.codec ? String(s.codec).toLowerCase() : '', s.bitrate ? s.bitrate + ' kbps' : ''].filter(Boolean).join(' · ');
async function rdLista(url) {
  let j;
  try { j = JSON.parse(await lmTxt(url)); } catch (e) {
    if (e instanceof SyntaxError) throw new Error('răspuns neașteptat de la serviciul de radio.');
    throw e;
  }
  return (Array.isArray(j) ? j : []).filter(s => s.url_resolved).map(s => ({
    name: String(s.name || '').trim() || 'fără nume', url: s.url_resolved,
    favicon: s.favicon || '', tags: s.tags || '', codec: s.codec || '', bitrate: s.bitrate || 0,
  }));
}
function rdSet(v) { RD.stare = v; rdRefresh(); }
function rdRefresh() {
  RD.mini && RD.mini();
  RD.ui && RD.ui();
  const L = live.radio;
  if (L && APPS.radio) APPS.radio.live(L);
}
const rdRec = () => prefs.radio_rec || [];
function rdSomn(min) {
  clearTimeout(RD.somnT); RD.somnLa = 0;
  if (min) { RD.somnLa = Date.now() + min * 60000; RD.somnT = setTimeout(() => { rdOpreste(); RD.somnLa = 0; toast('Radio s-a oprit (cronometrul de somn).'); }, min * 60000); }
  rdRefresh();
}
// pasul următor/precedent printre favorite (sau recente)
function rdVecin(d) {
  const l = rdFav().length ? rdFav() : rdRec();
  if (!l.length) return null;
  const i = RD.now ? l.findIndex(x => x.url === RD.now.url) : -1;
  return l[(i + d + l.length) % l.length];
}
function rdPorneste(s) {
  if (!s || !s.url) return;
  RD.now = s;
  prefs.radio_rec = [s, ...rdRec().filter(x => x.url !== s.url)].slice(0, 10);
  prefs.radio_ultim = s; savePrefs();
  audio.pause(); // oprește muzica
  rdAudio.src = s.url;
  rdAudio.play().catch(() => { rdSet('eroare'); toast('postul nu răspunde acum.'); });
  rdSet('incarca');
  if ('mediaSession' in navigator) {
    if ('MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: 'Radio', album: 'Mozaic' });
    navigator.mediaSession.setActionHandler('play', () => rdAudio.play());
    navigator.mediaSession.setActionHandler('pause', () => rdAudio.pause());
    navigator.mediaSession.setActionHandler('stop', () => rdOpreste());
  }
}
function rdComuta() {
  if (!RD.now) return;
  if (rdCanta()) rdAudio.pause();
  else rdAudio.play().catch(() => rdSet('eroare'));
}
function rdOpreste() {
  rdAudio.pause();
  RD.stare = 'oprit';
  rdAudio.removeAttribute('src'); rdAudio.load();
  rdRefresh();
}
function rdComutaFav(s) {
  const f = rdFav();
  prefs.radio_fav = f.some(x => x.url === s.url) ? f.filter(x => x.url !== s.url) : [...f, s];
  savePrefs();
  RD.refFav && RD.refFav();
}
function rdEq(sm) {
  const eq = h('div', { class: 'rd-eq' + (sm ? ' sm' : '') });
  for (let i = 0; i < (sm ? 6 : 22); i++) {
    eq.append(h('i', { style: {
      animationDuration: (0.45 + Math.random() * 0.7).toFixed(2) + 's',
      animationDelay: (-Math.random()).toFixed(2) + 's',
    } }));
  }
  return eq;
}
function rdMarquee(sp) {
  const over = sp.offsetWidth - sp.parentElement.clientWidth;
  sp.style.setProperty('--mv', -Math.max(0, over) + 'px');
  sp.style.animation = over > 8 ? `rdMq ${Math.max(7, over / 30)}s ease-in-out infinite alternate` : 'none';
}
function rdRand(s) {
  const ini = (s.name || '?').charAt(0).toUpperCase();
  const fav = s.favicon && /^https?:\/\//.test(s.favicon)
    ? h('img', { src: s.favicon, alt: '', loading: 'lazy', onerror: e => e.target.replaceWith(ini) })
    : ini;
  const row = h('button', { class: 'item rd-it' + (RD.now && RD.now.url === s.url ? ' rd-on' : ''), onclick: () => rdPorneste(s) },
    h('span', { class: 'sq', style: { background: rdCol(s.name) } }, fav),
    h('span', { class: 'tx' }, h('div', { class: 't1' }, s.name), h('div', { class: 't2' }, rdEtich(s))));
  longPress(row, () => sheet(s.name, [{ label: rdEsteFav(s) ? 'scoate de la favorite' : 'adaugă la favorite', run: () => rdComutaFav(s) }]));
  return row;
}
function rdAfiseaza(lista, box, gol = 'nimic aici încă.') {
  if (!lista.length) { box.replaceChildren(h('div', { class: 'empty' }, gol)); return; }
  box.replaceChildren(...lista.map(rdRand));
  anim.stagger(box);
}
function rdAcum() {
  if (!RD.now) return toast('alege întâi un post');
  layer((el, close) => {
    const nameSp = h('span');
    const eq = rdEq(false);
    const stTx = h('div', { class: 'rd-st' });
    const pb = h('button', { class: 'rd-big acc', 'aria-label': 'pauză sau redare', onclick: () => rdComuta() });
    const sp = h('button', { class: 'rd-big', 'aria-label': 'oprește', html: ic('stop', ''), onclick: () => rdOpreste() });
    const somn = h('button', { class: 'btn', style: { marginTop: '18px' }, onclick: () => sheet('oprește radioul peste', [
      { label: '15 minute', run: () => { rdSomn(15); upd(); } }, { label: '30 de minute', run: () => { rdSomn(30); upd(); } },
      { label: '60 de minute', run: () => { rdSomn(60); upd(); } }, { label: 'anulează cronometrul', run: () => { rdSomn(0); upd(); } }]) });
    const fv = h('button', { class: 'rd-big rd-star', 'aria-label': 'favorit', onclick: () => { rdComutaFav(RD.now); anim.pulse(fv); upd(); } });
    const upd = () => {
      if (!el.isConnected) { RD.ui = null; return; }
      const s = RD.now;
      if (!s) return;
      if (nameSp.textContent !== s.name) { nameSp.textContent = s.name; setTimeout(() => rdMarquee(nameSp), 30); }
      eq.classList.toggle('paused', !rdCanta());
      stTx.textContent = rdTxt();
      somn.textContent = RD.somnLa ? 'se oprește la ' + hm(new Date(RD.somnLa)) : 'cronometru de somn';
      pb.innerHTML = ic(rdCanta() ? 'pause' : 'play', '');
      fv.classList.toggle('on', rdEsteFav(s));
    };
    RD.ui = upd;
    el.append(appHead('RADIO', 'acum se aude').el,
      h('div', { class: 'app-body' }, h('div', { class: 'rd-name' }, nameSp), eq, stTx,
        h('div', { class: 'rd-ctl' }, pb, sp, fv), somn),
      appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    upd();
  });
}

rdAudio.addEventListener('playing', () => rdSet('canta'));
rdAudio.addEventListener('waiting', () => rdSet('incarca'));
rdAudio.addEventListener('pause', () => { if (rdCanta()) rdSet('pauza'); });
rdAudio.addEventListener('error', () => {
  if (rdAudio.getAttribute('src')) { rdSet('eroare'); toast('postul nu răspunde acum.'); }
});
audio.addEventListener('play', () => { if (rdCanta()) rdAudio.pause(); }); // muzica oprește radioul

register({
  id: 'radio', name: 'Radio', icon: 'radio', color: '#d80073',
  build(el, st) {
    const roBox = h('div'), favBox = h('div'), recBox = h('div'), res = h('div');
    const inp = h('input', { class: 'field', placeholder: 'nume post', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
    const caut = async () => {
      const q = inp.value.trim();
      if (!q) return;
      res.replaceChildren(lmDots());
      try { rdAfiseaza(await rdLista('https://de1.api.radio-browser.info/json/stations/byname/' + encodeURIComponent(q) + '?limit=40&hidebroken=true'), res, 'niciun post cu numele acesta.'); }
      catch (e) { res.replaceChildren(lmEroare(e, () => caut())); }
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') caut(); });
    const cautaBox = h('div', {}, h('div', { class: 'rd-srch' }, inp, h('button', { class: 'btn acc', onclick: () => caut() }, 'caută')), res);
    const ro = async forta => {
      if (RD.ro && !forta) { rdAfiseaza(RD.ro, roBox); return; }
      roBox.replaceChildren(lmDots());
      try { RD.ro = await rdLista(RD_RO); rdAfiseaza(RD.ro, roBox); }
      catch (e) { roBox.replaceChildren(lmEroare(e, () => ro(true))); }
    };
    st.ro = ro;
    st.refFav = () => rdAfiseaza(rdFav(), favBox, 'nicio favorită încă. ține apăsat un post ca să-l adaugi.');
    RD.refFav = st.refFav;
    const pv = pivot('RADIO', [
      { title: 'românia', el: roBox, onShow: () => { if (!RD.ro) ro(false); } },
      { title: 'favorite', el: favBox, onShow: () => st.refFav() },
      { title: 'recente', el: recBox, onShow: () => rdAfiseaza(rdRec(), recBox, 'încă n-ai ascultat niciun post.') },
      { title: 'caută', el: cautaBox },
    ]);
    const miniName = h('button', { class: 'rd-mn', onclick: () => rdAcum() });
    const miniBtn = h('button', { class: 'round', 'aria-label': 'redare sau pauză', onclick: () => rdComuta() });
    RD.mini = () => {
      miniName.textContent = RD.now ? RD.now.name + ' · ' + rdTxt() : 'alege un post din listă';
      miniBtn.innerHTML = ic(rdCanta() ? 'pause' : 'play', '');
    };
    el.append(pv, h('div', { class: 'rd-mini' }, miniName, miniBtn), appbar([
      { icon: 'radio', label: 'acum se aude', run: () => rdAcum() },
      { icon: 'stop', label: 'oprește', run: () => rdOpreste() },
    ]));
    RD.mini();
  },
  show(el, st) {
    if (!RD.ro) st.ro(false);
    st.refFav();
    RD.mini && RD.mini();
  },
  live(L) {
    const s = RD.now || rdFav()[0] || rdRec()[0], play = rdCanta();
    const key = (s ? s.url : '') + '|' + play + '|' + L.size + '|' + rdFav().length + '|' + (RD.somnLa ? 1 : 0);
    if (L._k === key) return;
    L._k = key;
    const playBtn = WG.btn(play ? 'pause' : 'play', play ? 'pauză' : 'redă', () => {
      if (RD.now) rdComuta(); else if (s) rdPorneste(s); else toast('Alege un post în aplicația Radio.');
    });
    L.hasBack = false;
    if (L.size === 's') {
      L.front.replaceChildren(WG.box(h('div', { style: { display: 'grid', placeItems: 'center', height: '100%' } }, playBtn)));
      return;
    }
    const nav = L.size === 'w' && rdFav().length > 1;
    const cop = h('div', { class: 'wg-row', style: { justifyContent: 'center', gap: '10px' } },
      nav ? WG.btn('prev', 'postul anterior', () => rdPorneste(rdVecin(-1))) : null, playBtn,
      nav ? WG.btn('next', 'postul următor', () => rdPorneste(rdVecin(1))) : null);
    L.front.replaceChildren(WG.box(
      h('div', {}, h('div', { class: 'wg-k' }, s ? (play ? 'acum se aude' : 'postul preferat') : 'radio'),
        h('div', { class: 'wg-t', style: { fontSize: '17px' } }, s ? s.name : 'alege un post'), play ? rdEq(true) : null),
      cop));
  },
});

// =====================================================================
// BANI — curs BNR, convertor, cheltuieli
// =====================================================================
const BN_NUME = {
  RON: 'leu românesc', EUR: 'euro', USD: 'dolar american', GBP: 'liră sterlină', CHF: 'franc elvețian',
  HUF: 'forint', MDL: 'leu moldovenesc', BGN: 'leva bulgărească', PLN: 'zlot', JPY: 'yen', CAD: 'dolar canadian',
  AUD: 'dolar australian', SEK: 'coroană suedeză', NOK: 'coroană norvegiană', DKK: 'coroană daneză',
  CZK: 'coroană cehă', TRY: 'lira turcească', CNY: 'yuan', UAH: 'grivnă', RSD: 'dinar sârbesc',
};
const BN_URL = 'https://www.bnr.ro/nbrfxrates.xml';
const BN_ISTORIC = 'https://www.bnr.ro/nbrfxrates10days.xml';
const CH_FILE = '/.mozaic/cheltuieli.json';
const CH_CAT = [
  { k: 'mancare', n: 'mâncare', i: 'food', c: '#e3a21a' },
  { k: 'transport', n: 'transport', i: 'car', c: '#1ba1e2' },
  { k: 'casa', n: 'casă', i: 'home', c: '#60a917' },
  { k: 'distractie', n: 'distracție', i: 'game', c: '#d80073' },
  { k: 'altele', n: 'altele', i: 'tag', c: '#8c8c8c' },
];
const bnF = (v, d = 2) => Number(v).toLocaleString('ro-RO', { minimumFractionDigits: d, maximumFractionDigits: d });
const chLuna = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const BN = { azi: null, istoric: null, t: 0, zbor: null, ch: null, ui: null, de: 'EUR', la: 'RON', act: 'de', suma: '100', curs: 'EUR', prev: 0 };
const BN_TTL = 10 * 60 * 1000;

function bnParseCubi(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('cursul BNR nu se poate citi.');
  const zile = [];
  for (const c of doc.getElementsByTagName('*')) {
    if (c.localName !== 'Cube' || !c.getAttribute('date')) continue;
    const m = { RON: { v: 1, mu: 1 } };
    for (const r of c.children) {
      const cod = r.getAttribute('currency');
      const val = parseFloat(String(r.textContent).replace(',', '.'));
      const mu = +r.getAttribute('multiplier') || 1;
      if (cod && isFinite(val)) m[cod] = { v: val / mu, mu };
    }
    zile.push({ data: c.getAttribute('date'), m });
  }
  zile.sort((a, b) => (a.data < b.data ? -1 : 1));
  if (!zile.length) throw new Error('cursul BNR nu are date.');
  return zile;
}
const BN_BCE = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
function bnParseBce(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/xml');
  const zile = [];
  for (const c of doc.getElementsByTagName('*')) {
    if (c.localName !== 'Cube' || !c.getAttribute('time')) continue;
    const e = { EUR: 1 };
    for (const r of c.children) e[r.getAttribute('currency')] = parseFloat(r.getAttribute('rate'));
    if (!e.RON) continue;
    const m = { RON: { v: 1, mu: 1 } };
    for (const [cod, x] of Object.entries(e)) if (cod !== 'RON' && isFinite(x) && x > 0) m[cod] = { v: e.RON / x, mu: 1 };
    zile.push({ data: c.getAttribute('time'), m });
  }
  zile.sort((a, b) => (a.data < b.data ? -1 : 1));
  if (!zile.length) throw new Error('cursul nu se poate citi acum.');
  return zile;
}
async function bnDate(forta) {
  if (!forta && BN.azi && Date.now() - BN.t < BN_TTL) return;
  if (BN.zbor) return BN.zbor;
  BN.zbor = (async () => {
    try {
      const [a, b] = await Promise.all([lmTxt(BN_URL), lmTxt(BN_ISTORIC)]);
      BN.azi = bnParseCubi(a).slice(-1)[0];
      BN.istoric = bnParseCubi(b);
      BN.sursa = 'BNR';
    } catch {
      // BNR refuză uneori serverele; rezervă: cursul de referință BCE (include leul), recalculat în lei
      const z = bnParseBce(await lmTxt(BN_BCE));
      BN.istoric = z.slice(-10); BN.azi = z[z.length - 1]; BN.sursa = 'BCE';
    }
    BN.t = Date.now();
  })().finally(() => { BN.zbor = null; });
  return BN.zbor;
}
const bnCoduri = () => Object.keys(BN.azi.m).sort((a, b) => (a === 'RON' ? -1 : b === 'RON' ? 1 : a.localeCompare(b)));
function bnSelect() {
  const U = BN.ui;
  U.codeDe.textContent = BN.de; U.codeLa.textContent = BN.la;
  U.codeDe.classList.toggle('act', BN.act === 'de');
  U.codeLa.classList.toggle('act', BN.act === 'la');
  U.chipsC.querySelectorAll('.bn-chip').forEach(b => b.classList.toggle('on', b.dataset.c === BN[BN.act]));
  U.roata.querySelectorAll('.bn-wi').forEach(b => b.classList.toggle('on', b.dataset.c === BN[BN.act]));
  const sel = U.roata.querySelector('.bn-wi.on');
  if (sel) U.roata.scrollTo({ left: sel.offsetLeft - (U.roata.clientWidth - sel.offsetWidth) / 2, behavior: 'smooth' });
}
function bnCalc() {
  const U = BN.ui, m = BN.azi && BN.azi.m;
  const x = parseFloat(String(BN.suma).replace(/\s/g, '').replace(',', '.'));
  if (!m || !m[BN.de] || !m[BN.la] || !isFinite(x)) { U.outEl.textContent = '–'; BN.prev = 0; return; }
  const v = x * m[BN.de].v / m[BN.la].v;
  anim.count(U.outEl, BN.prev || 0, v, 420, bnF);
  BN.prev = v;
}
function bnSeteaza(c) { BN[BN.act] = c; bnSelect(); bnCalc(); }
function bnUI() {
  const U = BN.ui, m = BN.azi.m;
  U.chipsC.replaceChildren(...['RON', 'EUR', 'USD', 'GBP', 'CHF', 'HUF', 'MDL'].filter(c => m[c])
    .map(c => h('button', { class: 'bn-chip', 'data-c': c, onclick: () => bnSeteaza(c) }, c)));
  U.roata.replaceChildren(...bnCoduri().map(c => h('button', { class: 'bn-wi', 'data-c': c, onclick: () => bnSeteaza(c) }, c)));
  bnSelect(); bnCalc();
}
function bnCursRand() {
  const box = BN.ui.cursB, azi = BN.azi, ist = BN.istoric;
  const prev = ist.length > 1 ? ist[ist.length - 2] : null;
  const sp = h('div', { class: 'bn-sp' });
  const rows = bnCoduri().filter(c => c !== 'RON').map(c => {
    const v = azi.m[c];
    const pv = prev && prev.m[c] ? prev.m[c].v : null;
    const dir = pv == null ? 0 : Math.sign(v.v - pv);
    return h('button', { class: 'item', onclick: () => { BN.curs = c; bnSpark(sp); } },
      h('span', { class: 'sq alt bn-sq' }, c),
      h('span', { class: 'tx' },
        h('div', { class: 't1' }, (v.mu > 1 ? v.mu + ' ' : '') + c + ' = ' + bnF(v.v * v.mu, 4) + ' lei'),
        h('div', { class: 't2' }, (BN_NUME[c] || c) + ' ',
          h('span', { class: 'bn-tr ' + (dir > 0 ? 'bn-up' : dir < 0 ? 'bn-dn' : ''), html: dir ? ic(dir > 0 ? 'up' : 'down', '') : '–' }))));
  });
  box.replaceChildren(sp, ...rows);
  bnSpark(sp);
  anim.stagger(box);
}
function bnSpark(box) {
  const c = BN.curs;
  const pts = BN.istoric.map(d => (d.m[c] ? d.m[c].v : null)).filter(v => v != null);
  if (pts.length < 2) { box.replaceChildren(h('div', { class: 'empty' }, 'nu am istoric pentru ' + c + '.')); return; }
  const W = 300, H = 110, mn = Math.min(...pts), mx = Math.max(...pts);
  const d = 'M' + pts.map((v, i) => ((i / (pts.length - 1)) * W).toFixed(1) + ' ' + (H - 6 - ((v - mn) / ((mx - mn) || 1)) * (H - 12)).toFixed(1)).join(' L');
  box.replaceChildren(
    h('div', { class: 'sub' }, c + ' · ultimele ' + pts.length + ' zile · ' + bnF(pts[0], 4) + ' → ' + bnF(pts[pts.length - 1], 4)),
    h('div', { html: `<svg class="bn-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path pathLength="100" d="${d}"/></svg>` }));
  const path = box.querySelector('path');
  path.style.strokeDasharray = '100 100';
  path.style.strokeDashoffset = '100';
  requestAnimationFrame(() => requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; }));
}
async function bnSincron(forta) {
  const U = BN.ui;
  U.msgC.replaceChildren(lmDots());
  U.convC.classList.add('hidden');
  U.cursB.replaceChildren(lmDots());
  try {
    await bnDate(forta);
    U.msgC.replaceChildren();
    U.convC.classList.remove('hidden');
    bnUI(); bnCursRand();
  } catch (e) {
    U.msgC.replaceChildren(lmEroare(e, () => bnSincron(true)));
    U.cursB.replaceChildren(lmEroare(e, () => bnSincron(true)));
  }
}

// ----- cheltuieli -----
async function chLoad(forta) {
  if (forta) BN.ch = null;
  if (BN.ch) return BN.ch;
  const r = await fetch(fileUrl(CH_FILE));
  if (r.status === 404) return (BN.ch = []);
  if (!r.ok) throw new Error('jurnalul nu se poate citi (eroarea ' + r.status + ').');
  let j;
  try { j = await r.json(); } catch { j = []; }
  return (BN.ch = Array.isArray(j) ? j : []);
}
async function chSalveaza(lista) {
  await api('/file?path=' + encodeURIComponent(CH_FILE), { method: 'PUT', body: JSON.stringify(lista) });
  BN.ch = lista;
}
function chDonut(cats, tot) {
  const NS = 'http://www.w3.org/2000/svg', C = 2 * Math.PI * 40;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  const segs = [];
  let off = 0;
  for (const x of cats) {
    if (!x.v) continue;
    const f = x.v / tot;
    const ci = document.createElementNS(NS, 'circle');
    ci.setAttribute('cx', '50'); ci.setAttribute('cy', '50'); ci.setAttribute('r', '40');
    ci.setAttribute('stroke', x.c.c);
    ci.setAttribute('transform', `rotate(${off * 360 - 90} 50 50)`);
    ci.style.strokeDasharray = `0 ${C}`;
    svg.append(ci);
    segs.push({ ci, len: f * C });
    off += f;
  }
  requestAnimationFrame(() => requestAnimationFrame(() => segs.forEach(s => { s.ci.style.strokeDasharray = `${s.len} ${C}`; })));
  const wrap = h('div', { class: 'bn-don' });
  wrap.append(svg);
  return h('div', { class: 'bn-don-w' }, wrap,
    h('div', { class: 'bn-leg' }, ...cats.filter(x => x.v).map(x => h('div', {},
      h('i', { style: { background: x.c.c } }), x.c.n + ' · ' + bnF(x.v)))));
}
async function chRandeaza(forta, nouId) {
  const U = BN.ui;
  if (forta || !BN.ch) { U.chStat.replaceChildren(lmDots()); U.chLista.replaceChildren(); }
  let all;
  try { all = await chLoad(forta); }
  catch (e) { U.chStat.replaceChildren(lmEroare(e, () => chRandeaza(true))); U.chLista.replaceChildren(); return; }
  const luna = chLuna();
  const doar = all.filter(e => String(e.data || '').slice(0, 7) === luna).sort((a, b) => (a.data < b.data ? 1 : -1));
  const tot = doar.reduce((s, e) => s + (+e.suma || 0), 0);
  const cats = CH_CAT.map(c => ({ c, v: doar.filter(e => e.cat === c.k).reduce((s, e) => s + (+e.suma || 0), 0) }));
  const tn = h('span', {}, bnF(0));
  const lim = +prefs.bani_limita || 0;
  const limEl = h('div', { class: 'bn-lim' + (lim && tot > lim ? ' over' : ''), onclick: async () => {
    const v = await ask('limita lunară (lei), 0 = fără limită', lim ? String(lim) : '');
    if (v == null) return;
    prefs.bani_limita = Math.max(0, parseFloat(String(v).replace(',', '.')) || 0); savePrefs(); chRandeaza(false);
  } }, h('div', { class: 'sub' }, lim ? (tot > lim ? 'ai depășit limita cu ' + bnF(tot - lim) + ' lei' : 'mai ai ' + bnF(lim - tot) + ' lei din limita de ' + bnF(lim, 0)) : 'atinge ca să pui o limită lunară'),
    lim ? h('div', { class: 'bar' }, h('i', { style: { transform: 'scaleX(' + Math.min(1, tot / lim) + ')' } })) : null);
  U.chStat.replaceChildren(
    h('div', { class: 'sub' }, LUNI[new Date().getMonth()] + ' · ' + doar.length + ' cheltuieli'),
    h('div', { class: 'bn-tot' }, tn, h('small', {}, 'lei')), limEl,
    doar.length ? chDonut(cats, tot) : h('div', { class: 'empty' }, 'n-ai cheltuieli în luna asta încă.'));
  anim.count(tn, 0, tot, 700, bnF);
  U.chLista.replaceChildren(...doar.map(e => {
    const cat = CH_CAT.find(c => c.k === e.cat) || CH_CAT[4];
    return h('button', { class: 'item bn-ch', 'data-id': e.id, onclick: () => chSterge(e) },
      h('span', { class: 'sq', style: { background: cat.c }, html: ic(cat.i, '') }),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, bnF(e.suma) + ' lei · ' + cat.n),
        h('div', { class: 't2' }, [e.data, e.nota].filter(Boolean).join(' · '))));
  }));
  anim.stagger(U.chLista);
  if (nouId) { const r = U.chLista.querySelector(`[data-id="${nouId}"]`); if (r) anim.pop(r); }
}
function chSterge(e) {
  sheet(bnF(e.suma) + ' lei', [{ label: 'șterge', danger: true, run: async () => {
    try { await chSalveaza((BN.ch || []).filter(x => x.id !== e.id)); toast('ștearsă'); chRandeaza(false); }
    catch (err) { toast(lmMesaj(err)); }
  } }]);
}

register({
  id: 'bani', name: 'Bani', icon: 'coin', color: '#e3a21a',
  build(el, st) {
    const msgC = h('div'), convC = h('div', { class: 'bn-conv' }), cursB = h('div');
    const codeDe = h('button', { class: 'bn-code', onclick: () => { BN.act = 'de'; bnSelect(); } });
    const codeLa = h('button', { class: 'bn-code', onclick: () => { BN.act = 'la'; bnSelect(); } });
    const inp = h('input', { class: 'bn-amt', value: BN.suma, inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'suma',
      oninput: () => { BN.suma = inp.value; bnCalc(); } });
    const outEl = h('div', { class: 'bn-out' }, '–');
    const chipsC = h('div', { class: 'bn-chips' });
    const roata = h('div', { class: 'bn-wheel' });
    roata.addEventListener('scroll', () => {
      clearTimeout(roata._t);
      roata._t = setTimeout(() => {
        const els = [...roata.querySelectorAll('.bn-wi')];
        if (!els.length) return;
        const w = els[0].offsetWidth;
        const i = Math.min(els.length - 1, Math.max(0, Math.round(roata.scrollLeft / w)));
        if (els[i].dataset.c !== BN[BN.act]) bnSeteaza(els[i].dataset.c);
      }, 140);
    }, { passive: true });
    const quick = h('div', { class: 'bn-quick' }, ...[10, 50, 100, 500, 1000].map(v => h('button', { class: 'bn-q', onclick: () => { inp.value = String(v); BN.suma = String(v); bnCalc(); } }, String(v))));
    outEl.addEventListener('click', () => { const t = outEl.textContent; if (t && t !== '–' && navigator.clipboard) navigator.clipboard.writeText(t.replace(/\./g, '').replace(',', '.')).then(() => toast('rezultat copiat: ' + t), () => {}); });
    convC.append(
      h('div', { class: 'bn-row' }, codeDe, inp),
      h('div', { class: 'bn-row' }, codeLa, outEl),
      h('div', { class: 'bn-swap' }, h('button', { class: 'round', 'aria-label': 'schimbă', html: ic('swap', ''),
        onclick: () => { [BN.de, BN.la] = [BN.la, BN.de]; bnSelect(); bnCalc(); } })),
      quick, chipsC, roata);
    const chStat = h('div'), chLista = h('div');
    const formAmt = h('input', { class: 'field', inputmode: 'decimal', placeholder: 'sumă, ex. 42,50' });
    const formNota = h('input', { class: 'field', placeholder: 'notă (opțional)' });
    const formData = h('input', { class: 'field', type: 'date', value: (() => { const d = new Date(); return chLuna() + '-' + pad(d.getDate()); })() });
    let catSel = 'mancare';
    const catBtns = CH_CAT.map(c => h('button', { class: 'bn-cat' + (c.k === catSel ? ' on' : ''), 'data-k': c.k,
      html: ic(c.i, '') + c.n,
      onclick: () => { catSel = c.k; catBtns.forEach(b => b.classList.toggle('on', b.dataset.k === c.k)); } }));
    const addBtn = h('button', { class: 'btn acc', onclick: async () => {
      const v = parseFloat(String(formAmt.value).replace(/\s/g, '').replace(',', '.'));
      if (!(v > 0)) { anim.shake(formAmt); return toast('scrie o sumă mai mare ca zero'); }
      if (!formData.value) { anim.shake(formData); return toast('alege data'); }
      const e = { id: Date.now().toString(36), suma: Math.round(v * 100) / 100, cat: catSel, nota: formNota.value.trim(), data: formData.value };
      try { await chLoad(false); await chSalveaza([...(BN.ch || []), e]); }
      catch (err) { return toast(lmMesaj(err)); }
      formAmt.value = ''; formNota.value = '';
      toast('cheltuială adăugată');
      chRandeaza(false, e.id);
    } }, 'adaugă');

    BN.ui = { codeDe, codeLa, inp, outEl, chipsC, roata, msgC, convC, cursB, chStat, chLista };
    const form = h('div', { class: 'bn-form' }, formAmt,
      h('div', { class: 'cats' }, ...catBtns), formNota, formData, addBtn);
    const pv = pivot('BANI', [
      { title: 'convertor', el: h('div', {}, msgC, convC) },
      { title: 'curs', el: cursB },
      { title: 'cheltuieli', el: h('div', {}, chStat, form, chLista) },
    ]);
    el.append(pv);
  },
  show(el, st) {
    bnSincron(false); // datele pot fi deja încărcate de placa vie; interfața trebuie umplută oricum
    chRandeaza(false);
  },
  async live(L) {
    try { await bnDate(false); } catch { /* rămâne cum era */ }
    const eur = BN.azi && BN.azi.m.EUR;
    if (!eur) return;
    let lista = BN.ch;
    if (!lista) { try { lista = await chLoad(false); } catch { lista = []; } }
    const luna = chLuna();
    const tot = lista.filter(e => String(e.data || '').slice(0, 7) === luna).reduce((s, e) => s + (+e.suma || 0), 0);
    const ist = BN.istoric || [], prev = ist.length > 1 ? ist[ist.length - 2] : null;
    const tr = c => { const a = BN.azi.m[c], b = prev && prev.m[c]; return a && b ? Math.sign(a.v - b.v) : 0; };
    const sg = d => d > 0 ? ' ▲' : d < 0 ? ' ▼' : '';
    const col = () => '#fff';
    const key = bnF(eur.v, 4) + '|' + tot.toFixed(2) + '|' + L.size + '|' + (BN.azi.m.USD ? BN.azi.m.USD.v : 0);
    if (L._k === key) return;
    L._k = key;
    if (L.size === 's') {
      L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '26px' } }, bnF(eur.v)));
      L.hasBack = false; return;
    }
    const par = (c, sym) => BN.azi.m[c] ? h('div', { class: 'wg-sp' }, h('div', { class: 'wg-k' }, '1 ' + sym + ' ='),
      h('div', { class: 'wg-v', style: { fontSize: L.size === 'w' ? '27px' : '26px', color: col(tr(c)) } }, bnF(BN.azi.m[c].v), h('span', { style: { fontSize: '12px' } }, sg(tr(c))))) : null;
    L.front.replaceChildren(WG.box(
      h('div', { class: 'wg-row', style: { alignItems: 'flex-start' } }, par('EUR', '€'), L.size === 'w' ? par('USD', '$') : null, L.size === 'w' ? par('GBP', '£') : null),
      h('div', { class: 'wg-row' }, h('div', { class: 'wg-k wg-sp' }, 'lei · ' + (BN.sursa || 'BNR') + (L.size === 'w' ? ' · cheltuit luna asta ' + bnF(tot, 0) + ' lei' : '')),
        L.size === 'w' ? WG.btn('plus', 'adaugă cheltuială', async () => {
          const v = await ask('cheltuială nouă (lei)'); const x = parseFloat(String(v || '').replace(',', '.'));
          if (!(x > 0)) return;
          const e = { id: Date.now().toString(36), suma: Math.round(x * 100) / 100, cat: 'altele', nota: 'din placă', data: new Date().toISOString().slice(0, 10) };
          try { await chLoad(false); await chSalveaza([...(BN.ch || []), e]); toast('adăugat: ' + bnF(x) + ' lei'); L._k = ''; APPS.bani.live(L); } catch (err) { toast(lmMesaj(err)); }
        }) : null)));
    L.hasBack = L.size === 'm';
    L.back.replaceChildren(h('div', { class: 'small' }, 'cheltuielile lunii'), h('div', { class: 'mid' }, bnF(tot) + ' lei'));
  },
});

})();
