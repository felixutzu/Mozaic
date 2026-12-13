'use strict';
// Cunoaștere — Dicționar (dexonline), Wikipedia (română) și Cerul (astronomie calculată local).
(() => {

// ---------- Iconițe (adăugate doar dacă lipsesc) ----------
P.dict = P.dict || '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5V21h16M9 15l3-8 3 8M10.2 12.4h3.6"/>';
P.wiki = P.wiki || '<path d="M2.5 5l3.6 14L10 8.5 12 14l2-5.5L17.9 19 21.5 5"/>';
P.moon = P.moon || '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
P.globe = P.globe || '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18"/>';
P.star = P.star || '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.3l-5.6 3.1 1.1-6.3-4.5-4.4 6.2-.9z"/>';
P.bookmark = P.bookmark || '<path d="M6 3h12v18l-6-4-6 4z"/>';

// ---------- Stiluri ----------
document.head.append(h('style', {}, `
.cu-err{padding:16px 0;display:grid;gap:10px;justify-items:start}
.cu-err-t{font-size:24px;font-weight:300;line-height:1.15}
.cu-err .sub{font-size:15px;line-height:1.4}
.cu-pg{padding:6px 0 24px}
/* Dicționar */
.dx-pg{padding-bottom:24px}
.dx-bar{display:flex;gap:10px;align-items:stretch;margin:4px 0 12px}
.dx-bar .field.dx-q{flex:1;min-width:0;font-size:26px;font-weight:300;padding:12px 14px}
.dx-bar .round{flex:none;width:56px;height:56px}
.dx-sug{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.dx-chip{padding:9px 14px;border:2px solid var(--line);font-size:16px;text-align:left;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:background .2s,color .2s}
.dx-chip:active{background:var(--accent);border-color:var(--accent);color:#fff}
.dx-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:6px 0 10px}
.dx-w0{font-size:44px;font-weight:200;line-height:1.05;word-break:break-word}
.dx-star{width:48px;height:48px;flex:none;display:grid;place-items:center;color:var(--accent)}
.dx-star svg{width:34px;height:34px;transition:transform .2s}
.dx-star path{fill:none;transition:fill .45s ease}
.dx-star.on path{fill:currentColor}
.dx-star.spin svg{animation:dxStar .6s cubic-bezier(.2,.8,.2,1)}
@keyframes dxStar{0%{transform:rotate(0) scale(1)}50%{transform:rotate(180deg) scale(1.35)}100%{transform:rotate(360deg) scale(1)}}
.dx-card{position:relative;background:var(--panel);padding:30px 16px 16px;margin-bottom:12px;border-left:4px solid var(--accent)}
.dx-src{position:absolute;top:6px;right:10px;font-size:12px;color:var(--sub);max-width:60%;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dx-txt{font-size:18px;line-height:1.5;font-weight:300;word-break:break-word}
.dx-txt abbr{text-decoration:underline dotted}
.dx-w{cursor:pointer;border-bottom:1px dotted transparent;transition:color .2s,background .2s;border-radius:2px}
.dx-w:active{color:var(--accent);background:rgba(127,127,127,.18)}
.dx-ghost{position:fixed;z-index:80;pointer-events:none;background:var(--accent);color:#fff;display:flex;align-items:center;padding:0 10px;overflow:hidden;white-space:nowrap;transform-origin:0 0;font-size:18px;transition:transform .3s cubic-bezier(.6,0,.3,1),width .3s,height .3s,font-size .3s,opacity .3s}
.dx-zi{position:relative;height:280px;margin:0 -20px 14px;background:var(--accent) center/cover no-repeat;color:#fff;display:flex;align-items:flex-end}
.dx-zi::before{content:'';position:absolute;inset:0;background:linear-gradient(transparent 20%,rgba(0,0,0,.85))}
.dx-zi-tx{position:relative;padding:20px;width:100%}
.dx-zi-l{font-size:13px;opacity:.85;text-transform:lowercase}
.dx-zi-w{font-size:58px;font-weight:200;line-height:1.05;margin:6px 0 12px;word-break:break-word}
.dx-zi-tx .btn{color:#fff;border-color:#fff}
.dx-quiz{background:var(--panel);padding:18px 16px;margin:8px 0 14px;min-height:120px}
.dx-quiz-t{font-size:21px;font-weight:300;line-height:1.45}
.dx-ginfo{font-size:15px;color:var(--sub);margin:4px 0 8px}
.dx-ginfo b{color:var(--accent);font-weight:400;font-size:20px}
.dx-opt{display:grid;gap:10px}
.dx-opt-b{min-height:56px;text-align:left;padding:12px 16px;border:2px solid var(--line);font-size:20px;font-weight:300;transition:background .25s,border-color .25s,color .25s}
.dx-opt-b:active{background:var(--accent);border-color:var(--accent);color:#fff}
.dx-opt-b.ok{background:#4caf50;border-color:#4caf50;color:#fff}
.dx-opt-b.bad{background:#e0463c;border-color:#e0463c;color:#fff}
.dx-gnext{margin-top:14px}
/* Wikipedia */
.wk-pg{padding-bottom:24px}
.dx-hz{display:block;width:100%;text-align:left;position:relative;color:#fff;padding:20px 18px 18px;margin:6px 0 16px;background:linear-gradient(135deg,var(--accent),#0d2f6b);overflow:hidden;animation:fxIn .5s backwards}
.dx-hz::after{content:'';position:absolute;right:-30px;top:-40px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.1)}
.dx-hz small{font-size:13px;opacity:.85}.dx-hz b{display:block;font-size:46px;font-weight:200;line-height:1.1;margin:4px 0 8px;word-break:break-word;position:relative}
.dx-hz p{margin:0;font-size:15px;line-height:1.4;opacity:.92;position:relative;min-height:42px}
.dx-h4{font-size:14px;text-transform:uppercase;letter-spacing:1px;color:var(--sub);margin:16px 0 8px;display:flex;align-items:center;justify-content:space-between;font-weight:400}
.dx-h4 button{color:var(--accent);text-transform:none;letter-spacing:0;font-size:15px;min-height:44px;padding:0 4px}
.dx-chip.c{border-color:transparent;color:#fff}
.wk-sk{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:8px;background:linear-gradient(135deg,#1d2a3a,#0b0f14);color:var(--sub);font-size:15px}
.wk-img{opacity:0;transition:opacity .6s}.wk-img.ld{opacity:1}
.wk-fz{position:relative;display:block;width:100%;height:230px;margin:4px 0 14px;background:linear-gradient(135deg,var(--accent),#222) center/cover no-repeat;color:#fff;text-align:left;overflow:hidden;animation:fxIn .5s backwards}
.wk-fz::before{content:'';position:absolute;inset:0;background:linear-gradient(transparent 25%,rgba(0,0,0,.88))}
.wk-fz div{position:absolute;left:16px;right:16px;bottom:14px}.wk-fz small{font-size:12px;opacity:.85;text-transform:uppercase;letter-spacing:1px}
.wk-fz b{display:block;font-size:30px;font-weight:300;line-height:1.1;margin-top:4px}.wk-fz span{display:block;font-size:14px;opacity:.88;margin-top:4px}
.wk-mr{display:flex;gap:10px;overflow-x:auto;margin:0 -20px 10px;padding:0 20px 6px;scrollbar-width:none}
.wk-mr::-webkit-scrollbar{display:none}
.wk-mc{flex:none;width:132px;height:132px;position:relative;background:#1d2a3a center/cover no-repeat;color:#fff;text-align:left;overflow:hidden}
.wk-mc::before{content:'';position:absolute;inset:0;background:linear-gradient(transparent 35%,rgba(0,0,0,.85))}
.wk-mc span{position:absolute;left:8px;right:8px;bottom:6px;font-size:14px;line-height:1.15;max-height:48px;overflow:hidden}
.wk-mc i{position:absolute;top:4px;left:8px;font-style:normal;font-size:26px;font-weight:200;color:#fff;z-index:1}
.wk-sug{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}
.wk-deck{position:relative;height:max(340px,calc(100vh - 340px));margin:8px 0 6px}
.wk-card{position:absolute;left:0;right:0;top:0;bottom:0;background:#111;overflow:hidden;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45);transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .42s;touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none}
.wk-card.drag{transition:none;cursor:grabbing}
.wk-card.fly{transition:transform .42s cubic-bezier(.5,0,.8,.4),opacity .42s}
.wk-img{position:absolute;inset:0;background-size:cover;background-position:center;pointer-events:none}
.wk-init{position:absolute;inset:0;display:grid;place-items:center;font-size:160px;font-weight:200;background:var(--accent);pointer-events:none}
.wk-cap{position:absolute;left:0;right:0;bottom:0;padding:70px 18px 18px;background:linear-gradient(transparent,rgba(0,0,0,.88));pointer-events:none}
.wk-t{font-size:32px;font-weight:300;line-height:1.1}
.wk-d{font-size:15px;opacity:.85;margin-top:8px;line-height:1.35}
.wk-tag{position:absolute;top:18px;padding:6px 12px;border:3px solid #fff;font-size:20px;font-weight:600;text-transform:uppercase;opacity:0;pointer-events:none;background:rgba(0,0,0,.2)}
.wk-tag-s{left:18px;color:#7ee07e;border-color:#7ee07e;transform:rotate(-8deg)}
.wk-tag-n{right:18px;color:#ff8a80;border-color:#ff8a80;transform:rotate(8deg)}
.wk-hint{font-size:13px;text-align:center}
.wk-art{padding:0 0 24px}
.wk-hero{height:300px;margin:0 -20px;background-size:cover;background-position:center;background-color:var(--accent);transform-origin:50% 0}
.wk-hc{padding:18px 0 4px}
.wk-h1{font-size:40px;font-weight:300;line-height:1.08;margin:0 0 8px}
.wk-desc{font-size:15px;margin-bottom:12px}
.wk-corp p{font-size:18px;line-height:1.55;font-weight:300;margin:0 0 14px}
.wk-acts{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
.wk-frame{margin-top:12px}
.wk-ifr{width:100%;height:70vh;min-height:360px;border:0;background:#000;display:block}
.wk-azi-h{font-size:14px;margin:4px 0 16px;text-transform:lowercase}
.wk-tl{position:relative;padding-left:28px;margin-top:6px}
.wk-tl::before{content:'';position:absolute;left:8px;top:0;bottom:0;width:2px;background:var(--accent);transform:scaleY(0);transform-origin:top;transition:transform 1.4s cubic-bezier(.2,.8,.2,1)}
.wk-tl.on::before{transform:scaleY(1)}
.wk-ev{display:block;width:100%;text-align:left;position:relative;padding:2px 0 26px;opacity:0;transform:translateX(-16px);transition:opacity .55s,transform .55s cubic-bezier(.2,.8,.2,1)}
.wk-ev.on{opacity:1;transform:none}
.wk-ev::before{content:'';position:absolute;left:-23px;top:10px;width:12px;height:12px;background:var(--accent)}
.wk-yr{font-size:36px;font-weight:200;line-height:1}
.wk-evt{font-size:18px;font-weight:400;margin-top:4px}
.wk-evd{font-size:15px;line-height:1.45;margin-top:4px;font-weight:300}
.wk-evl{font-size:12px;margin-top:4px}
.wk-q{margin-bottom:12px;font-size:22px;padding:12px 14px}
.wk-sal{display:flex;align-items:center;gap:12px;padding:6px 0}
.wk-sal-tx{flex:1;min-width:0;text-align:left;padding:4px 0}
.wk-sal .sq{width:56px;height:56px;flex:none;background:var(--accent);display:grid;place-items:center;overflow:hidden;color:#fff}
.wk-sal .sq img{width:100%;height:100%;object-fit:cover}
.wk-sal .round{flex:none}
.wk-layer .app-body{position:relative}
/* Cerul */
.ce-pg{padding-bottom:24px}
.ce-loc{font-size:13px;margin:2px 0 14px}
.ce-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}
.ce-stat{background:var(--panel);padding:12px}
.ce-stat span{display:block;font-size:13px;color:var(--sub)}
.ce-stat b{display:block;font-size:26px;font-weight:300;margin-top:4px;white-space:nowrap}
.ce-stat i{display:block;font-style:normal;font-size:12px;color:var(--accent);margin-top:2px}
.ce-stat.wide{grid-column:span 2}
.ce-arc{width:100%;height:180px;display:block}
.ce-now{font-size:16px;margin-top:8px;font-weight:300}
.ce-moon-w{display:grid;place-items:center;padding:6px 0 4px}
.ce-moon{display:block}
.ce-faza{font-size:30px;font-weight:200;text-align:center;margin-top:6px}
.ce-pct{text-align:center;font-size:16px;color:var(--sub);margin-bottom:10px}
.ce-next{display:grid;gap:6px;margin:12px 0 18px;font-size:16px}
.ce-next b{font-weight:400;color:var(--accent)}
.ce-tt{display:flex;justify-content:space-between;font-size:15px;margin-bottom:4px}
.ce-slide{width:100%;height:44px;accent-color:var(--accent)}
.ce-sky{position:relative;height:max(360px,calc(100vh - 250px));background:#02040c}
.ce-sky canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
.ce-sky-i{position:absolute;left:8px;top:6px;font-size:12px;color:#9bb0e0;pointer-events:none}
.ce-map-w{position:relative;margin:0 auto;max-width:440px}
.ce-map{display:block;width:100%;height:auto;filter:grayscale(1) invert(.92) contrast(.9) brightness(.8)}
.ce-iss-st{font-size:18px;margin:14px 0 4px;font-weight:300}
.ce-iss-w{font-size:17px;line-height:1.4;margin-bottom:6px}
.ce-cred{font-size:11px;color:var(--sub);margin-top:8px}
.ce-lv{width:100%;height:100%;display:grid;place-items:center}
`));

// =====================================================================
// Utilitare comune
// =====================================================================
const cuSfx = k => { try { window.sfx && window.sfx(k); } catch { /* fără sunet */ } };
const cuPad = n => String(n).padStart(2, '0');
const cuEnc = encodeURIComponent;
const cuAbs = (u, base) => { if (!u) return ''; try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const cuImg = u => (!u ? '' : /^http:\/\//i.test(u) ? '/api/pipe?url=' + cuEnc(u) : u);
const cuUrl = u => 'url("' + String(u).replace(/"/g, '%22') + '")';
const cuMesaj = e => (e && e.message && !/fetch|network|Load failed|Failed/i.test(e.message)) ? e.message : 'Verifică conexiunea la internet.';
const cuDots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
const cuEroare = (e, retry) => h('div', { class: 'cu-err' },
  h('div', { class: 'cu-err-t' }, 'Nu am putut încărca.'),
  h('div', { class: 'sub' }, cuMesaj(e)),
  h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou'));
function cuBg(el, urls) {
  const l = urls.filter(Boolean);
  let i = 0;
  const next = () => {
    if (i >= l.length) return;
    const u = cuImg(l[i++]), im = new Image();
    im.onload = () => { el.style.backgroundImage = cuUrl(u); el.classList.add('ld'); };
    im.onerror = next;
    im.src = u;
  };
  next();
}
const cuGol = t => h('div', { class: 'empty' }, t);
const cuTrunc = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
const cuTxtFix = s => String(s || '');

// =====================================================================
// DICȚIONAR (dexonline)
// =====================================================================
const DX_LISTA = ['dor', 'zăpușeală', 'ciocârlie', 'izvor', 'pârâu', 'răsărit', 'amurg', 'cumpănă', 'seceriș', 'pădure',
  'lumină', 'tăcere', 'priveghi', 'colind', 'dulcață', 'prichindel', 'rouă', 'scânteie', 'fulger', 'zvon',
  'sihastru', 'fărâmă', 'înserare', 'ghiocel', 'cerdac', 'pridvor', 'sclipire', 'poiană', 'adiere', 'murmur',
  'boare', 'ulcior', 'mărgică', 'nesfârșit', 'zorele', 'ninsoare', 'plapumă', 'cuvios', 'tihnă', 'hodorog'];
const DX_OK = new Set(['B', 'I', 'SUP', 'SUB', 'ABBR']);
const DX_SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT']);
P.volume = P.volume || '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>';
const dxCache = new Map();

const DX_LS = 'mozaic-dex-offline';
const dxLsGet = k => { try { return (JSON.parse(localStorage.getItem(DX_LS) || '{}') || {})[k]; } catch { return null; } };
function dxLsPune(k, defs) {
  try {
    const m = JSON.parse(localStorage.getItem(DX_LS) || '{}') || {};
    delete m[k]; m[k] = defs.slice(0, 4).map(d => ({ html: d.html.slice(0, 1500), src: d.src }));
    const ks = Object.keys(m); if (ks.length > 60) for (const x of ks.slice(0, ks.length - 60)) delete m[x];
    localStorage.setItem(DX_LS, JSON.stringify(m));
  } catch { /* plin */ }
}
function dxSpune(cuvant) {
  if (!window.speechSynthesis) { toast('Telefonul nu poate citi cuvinte cu voce tare.'); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(cuvant); u.lang = 'ro-RO'; u.rate = 0.85;
    speechSynthesis.speak(u);
  } catch { toast('Nu am putut reda sunetul.'); }
}
async function dxBuscar(cuvant) {
  const k = cuvant.toLowerCase();
  const c = dxCache.get(k);
  if (c && Date.now() - c.t < 6e5) return c.defs;
  let f;
  try { f = await api('/fetch?url=' + cuEnc('https://dexonline.ro/definitie/' + cuEnc(k) + '/json')); }
  catch (e) { const o = dxLsGet(k); if (o && o.length) return o; throw e; }
  let defs = [];
  if (f.status === 404) defs = [];
  else if (f.status >= 400) throw new Error('dicționarul a răspuns cu eroarea ' + f.status + '.');
  else {
    let j;
    try { j = JSON.parse(f.text || '{}'); } catch { throw new Error('răspuns neașteptat de la dicționar.'); }
    defs = (j.definitions || []).map(d => ({ html: String(d.htmlRep || ''), src: String(d.sourceName || '') })).filter(d => d.html);
  }
  dxCache.set(k, { t: Date.now(), defs });
  if (defs.length && (dxEsteFav(k) || (prefs.dex_istoric || []).includes(k))) dxLsPune(k, defs);
  return defs;
}

// curățare sigură: doar b, i, sup, sub, abbr; restul taginelor se elimină, textul rămâne; fără atribute
function dxCurata(html) {
  const doc = new DOMParser().parseFromString('<body>' + cuTxtFix(html), 'text/html');
  const out = document.createDocumentFragment();
  const walk = (node, dst) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) dst.append(c.textContent);
      else if (c.nodeType === 1 && !DX_SKIP.has(c.tagName)) {
        if (DX_OK.has(c.tagName)) { const e = document.createElement(c.tagName.toLowerCase()); walk(c, e); dst.append(e); }
        else walk(c, dst);
      }
    }
  };
  walk(doc.body, out);
  return out;
}
const dxPlain = html => dxCurata(html).textContent.replace(/\s+/g, ' ').trim();

// fiecare cuvânt din definiție devine atingeable
function dxCuvinte(frag, st) {
  const walk = n => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 3) {
        const parts = c.textContent.split(/(\p{L}+(?:-\p{L}+)*)/u);
        if (parts.length < 2) continue;
        const f = document.createDocumentFragment();
        parts.forEach((p, i) => {
          if (!p) return;
          if (i % 2) f.append(h('span', { class: 'dx-w', onclick: e => dxZoom(e.currentTarget, p) }, p));
          else f.append(p);
        });
        c.replaceWith(f);
      } else if (c.nodeType === 1) walk(c);
    }
  };
  walk(frag);
  return frag;
}

// tranziție „zoom”: cuvântul se mărește și zboară în câmpul de căutare
function dxZoom(el, cuvant) {
  cuSfx('tap');
  const box = el.closest('.app')?.querySelector('.dx-q');
  const r = el.getBoundingClientRect();
  const t = box ? box.getBoundingClientRect() : r;
  const g = h('div', { class: 'dx-ghost', style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } }, cuvant);
  document.body.append(g);
  void g.offsetWidth;
  g.style.transform = `translate(${t.left - r.left}px, ${t.top - r.top}px)`;
  g.style.width = t.width + 'px';
  g.style.height = t.height + 'px';
  g.style.fontSize = '22px';
  setTimeout(() => { g.style.opacity = '0'; }, 220);
  setTimeout(() => {
    g.remove();
    if (box) box.dispatchEvent(new CustomEvent('dxgo', { detail: cuvant }));
  }, 320);
}

function dxIstoricAdd(cuvant) {
  const l = (prefs.dex_istoric || []).filter(x => x !== cuvant);
  prefs.dex_istoric = [cuvant, ...l].slice(0, 60);
  savePrefs();
}
function dxEsteFav(cuvant) { return (prefs.dex_fav || []).includes(cuvant); }
function dxFavTog(cuvant, btn) {
  const l = prefs.dex_fav || [];
  prefs.dex_fav = l.includes(cuvant) ? l.filter(x => x !== cuvant) : [cuvant, ...l].slice(0, 200);
  savePrefs();
  const on = dxEsteFav(cuvant);
  btn.classList.toggle('on', on);
  btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
  cuSfx(on ? 'notify' : 'tap');
  toast(on ? 'adăugat la favorite' : 'scos din favorite');
}

async function dxCauta(st, cuvant, res = st.res) {
  cuvant = String(cuvant || '').trim().toLowerCase();
  if (!cuvant) return;
  if (res === st.res) { st.inp.value = cuvant; st.sug.replaceChildren(); if (st.home) st.home.hidden = true; }
  dxIstoricAdd(cuvant);
  res._last = cuvant;
  res.replaceChildren(cuDots());
  try {
    const defs = await dxBuscar(cuvant);
    if (res._last !== cuvant) return;
    if (!defs.length) { res.replaceChildren(cuGol(`Nu am găsit „${cuvant}” în dicționar.`)); return; }
    const star = h('button', { class: 'dx-star' + (dxEsteFav(cuvant) ? ' on' : ''), 'aria-label': 'favorit', onclick: () => dxFavTog(cuvant, star) }, '');
    star.innerHTML = ic('star', '');
    const head = h('div', { class: 'dx-head' },
      h('div', { class: 'dx-w0' }, cuvant),
      h('button', { class: 'dx-star', 'aria-label': 'ascultă pronunția', html: ic('volume', ''), onclick: () => dxSpune(cuvant) }),
      star);
    const carduri = defs.map(d => h('div', { class: 'dx-card' },
      h('div', { class: 'dx-src' }, d.src),
      h('div', { class: 'dx-txt' }, dxCuvinte(dxCurata(d.html), st))));
    res.replaceChildren(head, ...carduri);
    anim.stagger(res);
  } catch (e) {
    if (res._last === cuvant) res.replaceChildren(cuEroare(e, () => dxCauta(st, cuvant, res)));
  }
}

function dxSugestii(st) {
  const q = st.inp.value.trim().toLowerCase();
  const toate = [...new Set([...(prefs.dex_fav || []), ...(prefs.dex_istoric || [])])];
  if (!q) { st.sug.replaceChildren(); return; }
  const lista = toate.filter(w => (w.startsWith(q) && w !== q)).slice(0, 14);
  st.sug.replaceChildren(...lista.map(w => h('button', { class: 'dx-chip', onclick: () => dxCauta(st, w) }, w)));
}

function dxIstoricRandare(st) {
  const fav = prefs.dex_fav || [], ist = prefs.dex_istoric || [];
  const rand = (lista, ico, gol) => lista.length
    ? lista.map(w => h('button', { class: 'item', onclick: () => dxCauta(st, w, st.resIst) },
        h('div', { class: 'sq', html: ic(ico, '') }),
        h('div', { class: 'tx' }, h('div', { class: 't1' }, w))))
    : [h('div', { style: { color: 'var(--sub)', padding: '6px 0 10px', fontSize: '15px' } }, gol)];
  st.istBox.replaceChildren(
    h('h4', {}, 'favorite'), ...rand(fav, 'star', 'nicio favorită încă. apasă steaua de lângă un cuvânt.'),
    h('h4', {}, 'istoric'), ...rand(ist, 'clock', 'nimic încă.'),
    ist.length ? h('button', { class: 'btn', onclick: async () => {
      if (await confirmBox('ștergi istoricul?', 'Cuvintele căutate se șterg; favoritele rămân.', 'șterge')) {
        prefs.dex_istoric = []; savePrefs(); dxIstoricRandare(st);
      }
    } }, 'șterge istoricul') : '',
    st.resIst);
  anim.stagger(st.istBox);
}

// Cuvântul zilei: pagina dexonline, cu cache pe zi
async function dxZi() {
  const cheie = new Date().toDateString();
  const c = prefs.dex_zi;
  if (c && c.data === cheie && c.cuvant) return c;
  const r = await api('/fetch?url=' + cuEnc('https://dexonline.ro/cuvantul-zilei'));
  if (r.status >= 400) throw new Error('pagina cuvântului zilei nu răspunde (' + r.status + ').');
  const doc = new DOMParser().parseFromString(r.text || '', 'text/html');
  let cuvant = '';
  for (const a of doc.querySelectorAll('a[href*="/definitie/"]')) {
    const m = /\/definitie\/([^/?#]+)/.exec(a.getAttribute('href') || '');
    if (!m) continue;
    let w = m[1];
    try { w = decodeURIComponent(w); } catch { /* lasă cum e */ }
    w = w.trim();
    if (w) { cuvant = w.toLowerCase(); break; }
  }
  if (!cuvant) throw new Error('nu am găsit cuvântul zilei pe pagină.');
  let img = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
  if (!img) img = [...doc.querySelectorAll('img')].map(x => x.getAttribute('src')).find(s => s && !/logo|icon|sprite|\.svg/i.test(s)) || '';
  img = cuAbs(img, 'https://dexonline.ro/cuvantul-zilei');
  const z = { data: cheie, cuvant, img };
  prefs.dex_zi = z; savePrefs();
  return z;
}

async function dxZiPage(st) {
  if (st.ziDone) return;
  st.ziBox.replaceChildren(cuDots());
  try {
    const z = await dxZi();
    const data = new Date().toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' });
    st.ziBox.replaceChildren(
      h('div', { class: 'dx-zi', style: z.img ? { backgroundImage: cuUrl(cuImg(z.img)) } : {} },
        h('div', { class: 'dx-zi-tx' },
          h('div', { class: 'dx-zi-l' }, 'cuvântul zilei · ' + data),
          h('div', { class: 'dx-zi-w' }, z.cuvant),
          h('button', { class: 'btn', onclick: () => dxCauta(st, z.cuvant, st.resZi) }, 'vezi definiția'))),
      st.resZi);
    st.ziDone = true;
  } catch (e) {
    st.ziBox.replaceChildren(cuEroare(e, () => dxZiPage(st)));
  }
}

const DX_COL = ['#1b58b8', '#a20025', '#008a00', '#7e3878', '#e3a21a', '#00aba9', '#d24726', '#603cba'];
function dxHome(st) {
  const box = st.home;
  box.replaceChildren();
  const zi = h('button', { class: 'dx-hz' }, h('small', {}, 'cuvântul zilei'), h('b', {}, '…'), h('p', {}, 'se încarcă…'));
  box.append(zi);
  dxZi().then(async z => {
    zi.querySelector('b').textContent = z.cuvant;
    zi.onclick = () => dxCauta(st, z.cuvant);
    try {
      const defs = await dxBuscar(z.cuvant);
      zi.querySelector('p').textContent = defs.length ? cuTrunc(dxPlain(defs[0].html), 130) : 'atinge ca să vezi definiția';
    } catch { zi.querySelector('p').textContent = 'atinge ca să vezi definiția'; }
  }).catch(() => {
    const w = DX_LISTA[Math.floor(Date.now() / 864e5) % DX_LISTA.length];
    zi.querySelector('small').textContent = 'un cuvânt pentru azi';
    zi.querySelector('b').textContent = w;
    zi.querySelector('p').textContent = 'atinge ca să vezi definiția';
    zi.onclick = () => dxCauta(st, w);
    dxBuscar(w).then(defs => { if (defs.length) zi.querySelector('p').textContent = cuTrunc(dxPlain(defs[0].html), 130); }).catch(() => {});
  });
  const ist = (prefs.dex_istoric || []).slice(0, 8);
  if (ist.length) box.append(h('div', { class: 'dx-h4' }, 'căutate recent'),
    h('div', { class: 'dx-sug' }, ist.map(w => h('button', { class: 'dx-chip', onclick: () => dxCauta(st, w) }, w))));
  const rnd = () => DX_LISTA.slice().sort(() => Math.random() - 0.5).slice(0, 8);
  const chips = h('div', { class: 'dx-sug' });
  const fill = () => {
    chips.replaceChildren(...rnd().map((w, i) => h('button', { class: 'dx-chip c', style: { background: DX_COL[i % DX_COL.length] }, onclick: () => dxCauta(st, w) }, w)));
    anim.stagger(chips);
  };
  box.append(h('div', { class: 'dx-h4' }, 'cuvinte frumoase', h('button', { onclick: fill }, 'altele')), chips);
  fill();
  anim.stagger(box);
}

// Joc: „ghicește definiția”
function dxScorLinie(st, puls) {
  st.gInfo.replaceChildren('scor ', h('b', {}, String(st.gScor)), ' · serie ' + st.gSerie + ' · cel mai bun ' + (prefs.dex_scor || 0));
  if (puls) anim.pulse(st.gInfo);
}
async function dxRunda(st) {
  const tok = st.gTok = {};
  st.gDone = true;
  st.gNext.hidden = true;
  st.gOpt.replaceChildren();
  st.gBox.replaceChildren(cuDots());
  dxScorLinie(st);
  const pool = [...new Set([...(prefs.dex_istoric || []), ...DX_LISTA])];
  let runda = null, eroare = null;
  for (let i = 0; i < 12 && !runda; i++) {
    const w = pool[Math.floor(Math.random() * pool.length)];
    try {
      const defs = await dxBuscar(w);
      const txt = defs.length ? dxPlain(defs[0].html) : '';
      if (txt.length < 30) continue;
      const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const def = cuTrunc(txt.replace(re, '••••'), 200);
      const altele = pool.filter(x => x !== w).sort(() => Math.random() - 0.5).slice(0, 3);
      runda = { w, def, opt: [w, ...altele].sort(() => Math.random() - 0.5) };
    } catch (e) { eroare = e; }
    if (tok !== st.gTok) return;
  }
  if (tok !== st.gTok) return;
  if (!runda) { st.gBox.replaceChildren(cuEroare(eroare || new Error('nu am găsit o definiție acum.'), () => dxRunda(st))); return; }
  st.gRunda = runda;
  st.gDone = false;
  st.gBox.replaceChildren(h('div', { class: 'dx-quiz-t' }, '„' + runda.def + '”'));
  st.gOpt.replaceChildren(...runda.opt.map(o => h('button', { class: 'dx-opt-b', onclick: e => dxRaspuns(st, runda, o, e.currentTarget) }, o)));
  anim.stagger(st.gOpt);
  anim.pop(st.gBox);
}
function dxRaspuns(st, runda, ales, btn) {
  if (st.gRunda !== runda || st.gDone) return;
  st.gDone = true;
  const bune = ales === runda.w;
  for (const b of st.gOpt.children) if (b.textContent === runda.w) b.classList.add('ok');
  if (bune) { st.gScor += 10 + st.gSerie * 2; st.gSerie++; cuSfx('notify'); }
  else { st.gSerie = 0; btn.classList.add('bad'); anim.shake(btn); cuSfx('lock'); }
  if (st.gScor > (prefs.dex_scor || 0)) { prefs.dex_scor = st.gScor; savePrefs(); }
  dxScorLinie(st, bune);
  st.gNext.hidden = false;
  anim.pop(st.gNext);
}

register({
  id: 'dex', name: 'Dicționar', icon: 'dict', color: '#1b58b8',
  build(el, st) {
    st.gScor = 0; st.gSerie = 0; st.gDone = true;
    st.inp = h('input', { class: 'field dx-q', placeholder: 'caută un cuvânt…', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
    st.sug = h('div', { class: 'dx-sug' });
    st.res = h('div', { class: 'dx-res' });
    st.resZi = h('div', { class: 'dx-res' });
    st.resIst = h('div', { class: 'dx-res' });
    st.inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); dxCauta(st, st.inp.value); } });
    st.home = h('div', {});
    st.inp.addEventListener('input', () => {
      dxSugestii(st);
      if (!st.inp.value.trim() && st.home.hidden) { st.res.replaceChildren(); st.res._last = ''; st.home.hidden = false; }
    });
    st.inp.addEventListener('focus', () => dxSugestii(st));
    st.inp.addEventListener('dxgo', e => dxCauta(st, e.detail));
    const pCauta = h('div', { class: 'dx-pg' },
      h('div', { class: 'dx-bar' }, st.inp,
        h('button', { class: 'round', 'aria-label': 'caută', html: ic('search', ''), onclick: () => dxCauta(st, st.inp.value) })),
      st.sug, st.home, st.res);
    st.ziBox = h('div', { class: 'dx-pg' });
    st.gInfo = h('div', { class: 'dx-ginfo' });
    st.gBox = h('div', { class: 'dx-quiz' });
    st.gOpt = h('div', { class: 'dx-opt' });
    st.gNext = h('button', { class: 'btn acc dx-gnext', onclick: () => dxRunda(st) }, 'următoarea');
    st.gNext.hidden = true;
    const pJoc = h('div', { class: 'dx-pg' }, st.gInfo, st.gBox, st.gOpt, st.gNext);
    st.istBox = h('div', { class: 'dx-pg' });
    const pv = pivot('DICȚIONAR', [
      { title: 'caută', el: pCauta },
      { title: 'zi', el: st.ziBox, onShow: () => dxZiPage(st) },
      { title: 'joc', el: pJoc, onShow: () => { if (!st.gRunda && st.gDone) dxRunda(st); } },
      { title: 'istoric', el: st.istBox, onShow: () => dxIstoricRandare(st) },
    ]);
    el.append(pv);
    dxSugestii(st);
    dxHome(st);
  },
  show(el, st) {
    dxSugestii(st);
    if (!st.home.hidden && Date.now() - (st.homeT || 0) > 60000) { st.homeT = Date.now(); dxHome(st); }
  },
  hide() { /* nimic nu consumă resurse */ },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    return dxZi().then(async z => {
      if (L._k !== z.cuvant + L.size) {
        L._k = z.cuvant + L.size;
        const sp = WG.btn('volume', 'ascultă', () => dxSpune(z.cuvant));
        L._def = h('div', { class: 'wg-t', style: { WebkitLineClamp: 3 } });
        L.front.replaceChildren(WG.box(
          WG.row(WG.sp(h('div', { class: 'wg-k' }, 'cuvântul zilei')), sp),
          h('div', {}, h('div', { class: 'wg-v', style: { fontSize: '30px' } }, z.cuvant), L.size === 'w' ? L._def : null)));
        L._d = null;
      }
      if (L._d !== z.cuvant) {
        L._d = z.cuvant;
        const defs = await dxBuscar(z.cuvant);
        const tx = defs.length ? cuTrunc(dxPlain(defs[0].html), 140) : '—';
        if (L._def) L._def.textContent = tx;
        L.back.replaceChildren(h('div', { class: 'small' }, 'începutul definiției'), h('div', { class: 'mid clip' }, tx));
      }
      L.hasBack = L.size === 'm';
    });
  },
});

// =====================================================================
// WIKIPEDIA (română)
// =====================================================================
async function wkText(url) {
  let r;
  try { r = await fetch(url, { headers: { Accept: 'application/json, text/html;q=0.9, */*;q=0.8' } }); }
  catch {
    const f = await api('/fetch?url=' + cuEnc(url));
    if (f.status === 404) throw new Error('nu am găsit articolul.');
    if (f.status >= 400) throw new Error('Wikipedia a răspuns cu eroarea ' + f.status + '.');
    return f.text || '';
  }
  if (r.status === 404) throw new Error('nu am găsit articolul.');
  if (!r.ok) throw new Error('Wikipedia a răspuns cu eroarea ' + r.status + '.');
  return r.text();
}
async function wkJson(url) {
  const txt = await wkText(url);
  try { return JSON.parse(txt); } catch { throw new Error('răspuns neașteptat de la Wikipedia.'); }
}
const wkBig = (u, w) => (u ? u.replace(/\/(\d+)px-([^/]+)$/, `/${w}px-$2`) : '');
function wkResum(j) {
  const title = j.title || '';
  return {
    title,
    desc: j.description || '',
    extract: j.extract || '',
    thumb: j.thumbnail?.source || '',
    big: j.originalimage?.source || j.thumbnail?.source || '',
    page: j.content_urls?.mobile?.page || 'https://ro.wikipedia.org/wiki/' + cuEnc(title.replace(/ /g, '_')),
  };
}
const wkResumTitlu = async t => wkResum(await wkJson('https://ro.wikipedia.org/api/rest_v1/page/summary/' + cuEnc(t)));
const wkCarte = async () => wkResum(await wkJson('https://ro.wikipedia.org/api/rest_v1/page/random/summary'));

// salvează / scoate din salvate (prefs.wiki_salvate)
function wkSalveaza(d, forta) {
  const l = prefs.wiki_salvate || [];
  const are = l.some(x => x.title === d.title);
  const vrem = forta === undefined ? !are : forta;
  if (vrem && !are) prefs.wiki_salvate = [{ title: d.title, desc: d.desc, thumb: d.thumb, extract: cuTrunc(d.extract, 600), page: d.page }, ...l].slice(0, 200);
  if (!vrem && are) prefs.wiki_salvate = l.filter(x => x.title !== d.title);
  savePrefs();
  return vrem;
}
const wkEsteSalvat = d => (prefs.wiki_salvate || []).some(x => x.title === d.title);

function wkDeschide(d) {
  layer((el, close) => wkArticol(el, d, close), 'wk-layer');
}
async function wkOpen(titlu) {
  try { wkDeschide(await wkResumTitlu(titlu)); }
  catch (e) { toast(cuMesaj(e)); }
}

function wkArticol(el, d, close) {
  const hero = h('div', { class: 'wk-hero' });
  cuBg(hero, [wkBig(d.thumb, 960), d.big, d.thumb]);
  const corp = h('div', { class: 'wk-corp' });
  const cadru = h('div', { class: 'wk-frame' });
  const sv = h('button', { class: 'btn' }, '');
  const syncSv = () => { sv.textContent = wkEsteSalvat(d) ? 'salvat' : 'salvează'; };
  sv.onclick = () => { wkSalveaza(d); syncSv(); cuSfx('notify'); anim.pop(sv); };
  const body = h('div', { class: 'app-body wk-art' },
    hero,
    h('div', { class: 'wk-hc' }, h('h1', { class: 'wk-h1' }, d.title), h('div', { class: 'sub wk-desc' }, d.desc || '')),
    corp,
    h('div', { class: 'wk-acts' }, sv, h('button', { class: 'btn', onclick: () => wkPagina(cadru, d.title) }, 'pagina întreagă')),
    cadru);
  body.addEventListener('scroll', () => {
    hero.style.transform = `translateY(${body.scrollTop * 0.45}px) scale(${1 + Math.min(0.12, body.scrollTop / 2000)})`;
    hero.style.opacity = String(Math.max(0, 1 - body.scrollTop / 280));
  }, { passive: true });
  const paragrafe = (d.extract || 'Nu există un rezumat pentru acest articol.').split(/\n+/).filter(Boolean);
  corp.replaceChildren(...paragrafe.map(p => h('p', {}, p)));
  anim.stagger(corp);
  syncSv();
  el.append(body, appbar([
    { icon: 'back', label: 'înapoi', run: () => close() },
    { icon: 'globe', label: 'în browser', run: () => window.open(d.page, '_blank', 'noopener') },
  ]));
}

async function wkPagina(box, titlu) {
  box.replaceChildren(cuDots());
  try {
    const html = await wkText('https://ro.wikipedia.org/api/rest_v1/page/mobile-html/' + cuEnc(titlu));
    // iframe fără scripturi: sandbox fără allow-scripts; linkurile se deschid în filă nouă
    const doc = '<!doctype html><meta charset="utf-8"><base href="https://ro.wikipedia.org/" target="_blank">'
      + '<meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<style>body{margin:0;padding:14px;font:17px/1.5 system-ui,sans-serif;background:#000;color:#eee}a{color:#8ab4ff}img{max-width:100%;height:auto}table{max-width:100%}</style>'
      + html;
    box.replaceChildren(h('iframe', { class: 'wk-ifr', sandbox: 'allow-popups allow-popups-to-escape-sandbox', srcdoc: doc, title: titlu }));
  } catch (e) {
    box.replaceChildren(cuEroare(e, () => wkPagina(box, titlu)));
  }
}

// --- Descoperă: teanc de cărți ---
function wkCarteEl(st, d) {
  const img = wkBig(d.thumb, 500);
  const el = h('div', { class: 'wk-card' + (img ? '' : ' nofoto') },
    h('div', { class: 'wk-init', style: { background: `linear-gradient(135deg, ${DX_COL[(d.title || '?').length % DX_COL.length]}, #0b0f14)` } }, (d.title || '?').charAt(0).toUpperCase()),
    img ? h('div', { class: 'wk-img' }) : '',
    h('div', { class: 'wk-cap' }, h('div', { class: 'wk-t' }, d.title), d.desc ? h('div', { class: 'wk-d' }, d.desc) : ''),
    h('div', { class: 'wk-tag wk-tag-s' }, 'salvează'),
    h('div', { class: 'wk-tag wk-tag-n' }, 'următorul'));
  if (img) cuBg(el.querySelector('.wk-img'), [img, d.thumb]);
  const card = { el, data: d, x0: 0, y0: 0, dx: 0, id: null, moved: false };
  const tagS = el.querySelector('.wk-tag-s'), tagN = el.querySelector('.wk-tag-n');
  el.addEventListener('pointerdown', e => {
    if (st.deck[0] !== card || card.id !== null) return;
    card.id = e.pointerId; card.x0 = e.clientX; card.y0 = e.clientY; card.dx = 0; card.moved = false;
    try { el.setPointerCapture(e.pointerId); } catch { /* ignorat */ }
    el.classList.add('drag');
  });
  el.addEventListener('pointermove', e => {
    if (card.id !== e.pointerId) return;
    const dx = e.clientX - card.x0, dy = e.clientY - card.y0;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) card.moved = true;
    card.dx = dx;
    el.style.transform = `translate(${dx}px, ${dy * 0.25}px) rotate(${dx / 18}deg)`;
    tagS.style.opacity = String(Math.max(0, Math.min(1, dx / 90)));
    tagN.style.opacity = String(Math.max(0, Math.min(1, -dx / 90)));
  });
  const fin = (e, anulat) => {
    if (card.id !== e.pointerId) return;
    card.id = null;
    el.classList.remove('drag');
    if (!anulat && !card.moved) { wkSnap(card); wkDeschide(card.data); return; }
    if (!anulat && Math.abs(card.dx) > 90) { wkZboara(st, card, card.dx > 0 ? 1 : -1); return; }
    wkSnap(card);
  };
  el.addEventListener('pointerup', e => fin(e, false));
  el.addEventListener('pointercancel', e => fin(e, true));
  return card;
}
function wkSnap(card) {
  card.el.style.transform = '';
  for (const t of card.el.querySelectorAll('.wk-tag')) t.style.opacity = '0';
}
function wkLayout(st) {
  st.deck.forEach((c, i) => {
    c.el.style.zIndex = String(50 - i);
    c.el.style.opacity = i > 2 ? '0' : '1';
    if (i === 0) { if (c.id === null) c.el.style.transform = ''; }
    else c.el.style.transform = `translate(0, ${i * 14}px) scale(${1 - i * 0.05})`;
  });
}
function wkZboara(st, card, dir) {
  if (dir > 0) { wkSalveaza(card.data, true); cuSfx('notify'); }
  else cuSfx('tap');
  st.deck = st.deck.filter(c => c !== card);
  card.el.style.zIndex = '99';
  card.el.classList.add('fly');
  card.el.style.transform = `translate(${dir * 130}vw, 60px) rotate(${dir * 26}deg)`;
  card.el.style.opacity = '0';
  wkLayout(st);
  setTimeout(() => { card.el.remove(); wkCompleteazaTeanc(st); }, 440);
}
async function wkCompleteazaTeanc(st) {
  if (st.deckBusy) return;
  st.deckBusy = true;
  if (!st.deck.length) st.deckBox.replaceChildren(h('div', { class: 'wk-sk' }, cuDots(), h('div', {}, 'caut articole interesante…')));
  try {
    for (let i = st.deck.length; i < 3; i++) {
      const d = await wkCarte();
      const c = wkCarteEl(st, d);
      if (!st.deck.length) st.deckBox.replaceChildren();
      st.deck.push(c);
      st.deckBox.append(c.el);
      wkLayout(st);
    }
  } catch (e) {
    if (!st.deck.length) st.deckBox.replaceChildren(cuEroare(e, () => wkCompleteazaTeanc(st)));
  } finally {
    st.deckBusy = false;
    wkLayout(st);
  }
}

// --- Azi: „s-a întâmplat azi” ---
async function wkRo(enTitlu) {
  try {
    const r = await wkJson('https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&lllang=ro&titles=' + cuEnc(enTitlu) + '&format=json&origin=*');
    const p = Object.values(r.query?.pages || {})[0];
    const ll = p?.langlinks?.[0];
    return ll ? (ll.title || ll['*'] || '') : '';
  } catch { return ''; }
}
async function wkAzi(st) {
  st.aziBox.replaceChildren(cuDots());
  const d = new Date();
  const mm = cuPad(d.getMonth() + 1), dd = cuPad(d.getDate());
  try {
    const j = await wkJson('https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/selected/' + mm + '/' + dd);
    const ev = (j.selected || []).slice().sort((a, b) => a.year - b.year).slice(0, 14);
    const intrari = await Promise.all(ev.map(async e => {
      const p = e.pages?.[0];
      const enT = p?.titles?.canonical || '';
      const ro = enT ? await wkRo(enT) : '';
      const sum = ro ? await wkResumTitlu(ro).catch(() => null) : null;
      return { an: e.year, text: e.text || '', sum, enPage: p?.content_urls?.mobile?.page || '' };
    }));
    let top = null, citite = [];
    try {
      const f = await wkJson(`https://api.wikimedia.org/feed/v1/wikipedia/ro/featured/${d.getFullYear()}/${mm}/${dd}`);
      const ok = a => a && a.title && !/^(Pagina_principală|Special:|Wikipedia:|Categorie:|Fișier:)/.test(a.title);
      top = f.tfa && ok(f.tfa) ? f.tfa : null;
      citite = (f.mostread?.articles || []).filter(ok).slice(0, 8);
      if (!top) top = citite.find(a => a.thumbnail) || null;
    } catch { /* feed indisponibil: doar „s-a întâmplat azi” */ }
    const sumFeed = a => ({ title: a.normalizedtitle || String(a.title).replace(/_/g, ' '), desc: a.description || '', extract: a.extract || '', thumb: a.thumbnail?.source || '', big: a.originalimage?.source || a.thumbnail?.source || '', page: 'https://ro.wikipedia.org/wiki/' + cuEnc(a.title) });
    const feedEls = [];
    if (top) {
      const z = h('button', { class: 'wk-fz', onclick: () => wkOpen(top.title.replace(/_/g, ' ')) },
        h('div', {}, h('small', {}, top.tfa ? 'articolul zilei' : 'în atenție azi'), h('b', {}, top.normalizedtitle || top.title.replace(/_/g, ' ')), top.description ? h('span', {}, top.description) : ''));
      if (top.thumbnail) cuBg(z, [wkBig(top.thumbnail.source, 500), top.thumbnail.source]);
      feedEls.push(z);
    }
    if (citite.length) {
      feedEls.push(h('div', { class: 'dx-h4' }, 'cele mai citite ieri'),
        h('div', { class: 'wk-mr' }, citite.map((a, i) => {
          const c = h('button', { class: 'wk-mc', style: { background: DX_COL[i % DX_COL.length] }, onclick: () => wkOpen(String(a.title).replace(/_/g, ' ')) },
            h('i', {}, String(i + 1)), h('span', {}, a.normalizedtitle || String(a.title).replace(/_/g, ' ')));
          if (a.thumbnail) cuBg(c, [a.thumbnail.source]);
          return c;
        })));
    }
    const tl = h('div', { class: 'wk-tl' }, ...intrari.map(it => h('button', {
      class: 'wk-ev',
      onclick: () => (it.sum ? wkDeschide(it.sum) : window.open(it.enPage, '_blank', 'noopener')),
    },
      h('div', { class: 'wk-yr' }, String(it.an)),
      it.sum ? h('div', { class: 'wk-evt' }, it.sum.title) : '',
      h('div', { class: 'wk-evd' }, cuTrunc(it.sum ? it.sum.extract : it.text, 220)),
      h('div', { class: 'wk-evl sub' }, it.sum ? 'română' : 'engleză, Wikipedia'))));
    st.aziBox.replaceChildren(...feedEls, h('div', { class: 'sub wk-azi-h' }, 's-a întâmplat azi, ' + d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })), tl);
    const io = new IntersectionObserver(es => es.forEach(x => {
      if (x.isIntersecting) { x.target.classList.add('on'); io.unobserve(x.target); }
    }), { threshold: 0.2 });
    io.observe(tl);
    tl.querySelectorAll('.wk-ev').forEach(e => io.observe(e));
    st.aziIo = io;
    st.aziDone = true;
  } catch (e) {
    st.aziBox.replaceChildren(cuEroare(e, () => wkAzi(st)));
  }
}

// --- Caută ---
function wkPaginaCauta(st) {
  st.q = h('input', { class: 'field wk-q', placeholder: 'caută în Wikipedia…', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
  st.qRes = h('div', { class: 'wk-qres' });
  st.wkIdle = () => {
    const rec = (prefs.wiki_cautari || []).slice(0, 6);
    const idei = ['Delta Dunării', 'Mihai Eminescu', 'Sistemul Solar', 'Brâncuși', 'Carpații', 'Dinozaur', 'Transfăgărășan', 'Inteligență artificială'];
    st.qRes.replaceChildren(h('div', { style: { color: 'var(--sub)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', margin: '10px 0 4px' } }, rec.length ? 'căutate recent' : 'idei de căutare'),
      h('div', { class: 'wk-sug' }, (rec.length ? rec : idei).map(w => h('button', { class: 'dx-chip', onclick: () => { st.q.value = w; wkCautaRun(st); } }, w))),
      rec.length ? h('div', { style: { color: 'var(--sub)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', margin: '14px 0 4px' } }, 'idei') : '',
      rec.length ? h('div', { class: 'wk-sug' }, idei.map(w => h('button', { class: 'dx-chip', onclick: () => { st.q.value = w; wkCautaRun(st); } }, w))) : '');
    anim.stagger(st.qRes);
  };
  st.wkIdle();
  let t = 0;
  st.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => wkCautaRun(st), 350); });
  st.q.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(t); wkCautaRun(st); } });
  return h('div', { class: 'wk-pg' }, st.q, st.qRes);
}
async function wkCautaRun(st) {
  const q = st.q.value.trim();
  if (!q) { st.wkIdle(); return; }
  prefs.wiki_cautari = [q, ...(prefs.wiki_cautari || []).filter(x => x !== q)].slice(0, 10); savePrefs();
  const tok = st.q._tok = {};
  st.qRes.replaceChildren(cuDots());
  try {
    const r = await wkJson('https://ro.wikipedia.org/w/api.php?action=opensearch&limit=10&format=json&origin=*&search=' + cuEnc(q));
    if (st.q._tok !== tok) return;
    const titluri = r[1] || [];
    if (!titluri.length) { st.qRes.replaceChildren(emptyState({ icon: 'search', title: 'niciun rezultat', text: 'Niciun articol pentru „' + q + '”. Încearcă alt cuvânt.', color: '#555' })); return; }
    st.qRes.replaceChildren(...titluri.map(t => h('button', { class: 'item', onclick: () => wkOpen(t) },
      h('div', { class: 'sq', html: ic('globe', '') }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, t), h('div', { class: 't2' }, 'articol')))));
    anim.stagger(st.qRes);
  } catch (e) {
    if (st.q._tok === tok) st.qRes.replaceChildren(cuEroare(e, () => wkCautaRun(st)));
  }
}

// --- Salvate ---
function wkSalvateRandare(st) {
  const l = prefs.wiki_salvate || [];
  if (!l.length) { st.salBox.replaceChildren(emptyState({ icon: 'bookmark', title: 'nimic salvat încă', color: '#555', text: 'Glisează spre dreapta pe o carte din „descoperă” sau apasă „salvează” într-un articol.', action: { label: 'descoperă articole', run: () => st.pv.querySelector('.pv-pages').go(0) } })); return; }
  st.salBox.replaceChildren(...l.map(x => h('div', { class: 'wk-sal' },
    h('div', { class: 'sq' }, x.thumb ? h('img', { src: wkBig(x.thumb, 250), onerror: e => { e.target.onerror = null; e.target.src = x.thumb; } }) : h('span', { html: ic('bookmark', '') })),
    h('button', { class: 'wk-sal-tx', onclick: () => wkDeschide(x) },
      h('div', { class: 't1' }, x.title),
      h('div', { class: 'sub' }, cuTrunc(x.desc, 90))),
    h('button', { class: 'round', 'aria-label': 'scoate din salvate', html: ic('trash', ''), onclick: () => { wkSalveaza(x, false); wkSalvateRandare(st); } }))));
  anim.stagger(st.salBox);
}

register({
  id: 'wiki', name: 'Wikipedia', icon: 'wiki', color: '#555',
  build(el, st) {
    st.deck = []; st.deckBusy = false; st.aziDone = false;
    st.deckBox = h('div', { class: 'wk-deck' });
    st.aziBox = h('div', { class: 'wk-pg' });
    st.salBox = h('div', { class: 'wk-pg' });
    const pDesc = h('div', { class: 'wk-pg' }, st.deckBox, h('div', { class: 'wk-hint sub' }, 'stânga: următorul · dreapta: salvează · atingere: articolul'));
    st.pv = pivot('WIKIPEDIA', [
      { title: 'descoperă', el: pDesc, onShow: () => wkCompleteazaTeanc(st) },
      { title: 'azi', el: st.aziBox, onShow: () => { if (!st.aziDone) wkAzi(st); } },
      { title: 'caută', el: wkPaginaCauta(st) },
      { title: 'salvate', el: st.salBox, onShow: () => wkSalvateRandare(st) },
    ]);
    el.append(st.pv, appbar([
      { icon: 'shuffle', label: 'aleator', run: async () => { try { wkDeschide(await wkCarte()); } catch (e) { toast(cuMesaj(e)); } } },
      { icon: 'refresh', label: 'reîmprospătează', run: () => {
        for (const c of st.deck) c.el.remove();
        st.deck = [];
        wkCompleteazaTeanc(st);
      } },
    ]));
  },
  show(el, st) {
    if (!st.deck.length && !st.deckBusy) wkCompleteazaTeanc(st);
  },
  hide() { /* nimic nu rulează în fundal */ },
  kill(st) { if (st.aziIo) st.aziIo.disconnect(); },
  async live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const nou = async () => {
      let d = null;
      for (let i = 0; i < 4 && !d; i++) { const c = await wkCarte(); if (c.thumb) d = c; }
      return d || await wkCarte();
    };
    if (!L._d || L._forta || Date.now() - L._dt > 600000) {
      L._forta = false;
      try { L._d = await nou(); L._dt = Date.now(); } catch (e) { if (!L._d) return; }
    }
    const d = L._d;
    if (!d.title) return;
    if (L._k !== d.title + L.size) {
      L._k = d.title + L.size;
      const nb = WG.btn('shuffle', 'alt articol', () => { L._forta = true; APPS.wiki.live(L); });
      L.front.replaceChildren(
        h('div', { class: 'photo', style: { background: 'var(--accent)' } }),
        h('div', { style: { position: 'absolute', inset: 0, background: 'linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.1) 40%,rgba(0,0,0,.75))' } }),
        h('div', { class: 'clip', style: { position: 'absolute', left: '8px', right: '54px', top: '8px', zIndex: '2', textShadow: '0 1px 6px rgba(0,0,0,.6)', fontSize: '16px' } }, d.title),
        L.size === 'w' ? h('div', { class: 'small clip', style: { position: 'absolute', left: '8px', right: '8px', bottom: '26px', zIndex: '2', WebkitLineClamp: 2 } }, cuTrunc(d.extract, 110)) : null,
        h('div', { style: { position: 'absolute', right: '6px', top: '4px', zIndex: '3' } }, nb));
      cuBg(L.front.querySelector('.photo'), [wkBig(d.thumb, 500), d.thumb]);
    }
    const salvate = prefs.wiki_salvate || [];
    L.back.replaceChildren(
      h('div', { class: 'small' }, 'salvate: ' + salvate.length),
      h('div', { class: 'mid clip' }, salvate[0] ? salvate[0].title : 'glisează pe cărți ca să salvezi'));
    L.hasBack = L.size === 'm';
  },
});

// =====================================================================
// CERUL — astronomie calculată local (SunCalc / NOAA, Moon simplificat)
// =====================================================================
const CE_RAD = Math.PI / 180;
const CE_J0 = 0.0009, CE_J2000 = 2451545;
const CE_E = CE_RAD * 23.4397;
const CE_FB = { lat: 44.43, lng: 26.10, sursa: 'București (implicit)' };
const ceJul = t => t.valueOf() / 86400000 - 0.5 + 2440588;           // data juliană (JD)
const ceDias = t => ceJul(t) - CE_J2000;                               // zile de la J2000
const ceDinJul = j => new Date((j + 0.5 - 2440588) * 86400000);
const ceMA = d => CE_RAD * (357.5291 + 0.98560028 * d);
function ceEcl(M) {
  const C = CE_RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  return M + C + CE_RAD * 102.9372 + Math.PI;
}
const ceDecl = (l, b) => Math.asin(Math.sin(b) * Math.cos(CE_E) + Math.cos(b) * Math.sin(CE_E) * Math.sin(l));
const ceRA = (l, b) => Math.atan2(Math.sin(l) * Math.cos(CE_E) - Math.tan(b) * Math.sin(CE_E), Math.cos(l));
const ceSid = (d, lw) => CE_RAD * (280.16 + 360.9856235 * d) - lw;
// altitudine + azimut dinspre nord, în radiani
function ceHor(H, phi, dec) {
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) + Math.PI;
  return { alt, az: ((az % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
}

// Soarele: altitudinea la un moment dat
function ceSoareAlt(t, lat, lng) {
  const d = ceDias(t), M = ceMA(d), L = ceEcl(M);
  const dec = ceDecl(L, 0), ra = ceRA(L, 0);
  const lw = -lng * CE_RAD, phi = lat * CE_RAD;
  return ceHor(ceSid(d, lw) - ra, phi, dec).alt / CE_RAD;
}
// Răsărit, apus, amiază, ora de aur (SunCalc)
function ceTimpi(date, lat, lng) {
  const lw = -lng * CE_RAD, phi = lat * CE_RAD;
  const d = ceDias(date);
  const n = Math.round(d - CE_J0 - lw / (2 * Math.PI));
  const ds = CE_J0 + lw / (2 * Math.PI) + n;
  const M = ceMA(ds), L = ceEcl(M), dec = ceDecl(L, 0);
  const transit = CE_J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const apusAlt = h => {
    const w = Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
    const a = CE_J0 + (w + lw) / (2 * Math.PI) + n;
    return CE_J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  };
  const js = apusAlt(-0.833 * CE_RAD);
  const jr = transit - (js - transit);
  const jg = apusAlt(6 * CE_RAD);
  const ok = x => (isFinite(x) ? ceDinJul(x) : null);
  return { rasarit: ok(jr), apus: ok(js), amiaza: ok(transit), auraSeara: ok(jg) };
}
const ceHM = d => (d ? cuPad(d.getHours()) + ':' + cuPad(d.getMinutes()) : '—');

// Luna: poziție simplificată și iluminare (SunCalc)
function ceLuna(d) {
  const L = CE_RAD * (218.316 + 13.176396 * d), M = CE_RAD * (134.963 + 13.064993 * d), F = CE_RAD * (93.272 + 13.229350 * d);
  const l = L + CE_RAD * 6.289 * Math.sin(M), b = CE_RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
  return { ra: ceRA(l, b), dec: ceDecl(l, b), dist };
}
function ceIlum(t) {
  const d = ceDias(t), M = ceMA(d), Ls = ceEcl(M);
  const sun = { dec: ceDecl(Ls, 0), ra: ceRA(Ls, 0) };
  const mo = ceLuna(d);
  const sd = 149598000;
  const phi = Math.acos(Math.sin(sun.dec) * Math.sin(mo.dec) + Math.cos(sun.dec) * Math.cos(mo.dec) * Math.cos(sun.ra - mo.ra));
  const inc = Math.atan2(sd * Math.sin(phi), mo.dist - sd * Math.cos(phi));
  const ang = Math.atan2(Math.cos(sun.dec) * Math.sin(sun.ra - mo.ra), Math.sin(sun.dec) * Math.cos(mo.dec) - Math.cos(sun.dec) * Math.sin(mo.dec) * Math.cos(sun.ra - mo.ra));
  return { frac: (1 + Math.cos(inc)) / 2, faza: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
}
function ceFazaNume(f) {
  if (f < 0.03 || f > 0.97) return 'lună nouă';
  if (f < 0.22) return 'semilună în creștere';
  if (f < 0.28) return 'primul pătrar';
  if (f < 0.47) return 'lună în creștere';
  if (f < 0.53) return 'lună plină';
  if (f < 0.72) return 'lună în descreștere';
  if (f < 0.78) return 'ultimul pătrar';
  return 'semilună în descreștere';
}
function ceUrmatoare(t0) {
  let full = null, nou = null, pf = ceIlum(t0).faza;
  for (let k = 1; k <= 130 && (!full || !nou); k++) {
    const t = new Date(t0.getTime() + k * 0.25 * 86400000), f = ceIlum(t).faza;
    if (!full && pf < 0.5 && f >= 0.5) full = t;
    if (!nou && pf > 0.9 && f < 0.1) nou = t;
    pf = f;
  }
  return { full, nou };
}
const ceData = t => (t ? t.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' }) : '—');

// Planete: elemente orbitale medii (J2000) și calcul heliocentric → geocentric
const CE_EL = {
  Mercur: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  Pamant: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  Marte: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};
const CE_COL = { Mercur: '#c9b8a6', Venus: '#ffe2a8', Marte: '#ff7a59', Jupiter: '#ffd9a0', Saturn: '#f3e2a4' };
function ceHelio(el, T) {
  const [a0, e0, i0, L0, w0, O0, da, de, di, dL, dw, dO] = el;
  const a = a0 + da * T, e = e0 + de * T;
  const I = (i0 + di * T) * CE_RAD, L = (L0 + dL * T) * CE_RAD, w = (w0 + dw * T) * CE_RAD, O = (O0 + dO * T) * CE_RAD;
  const M = L - w;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const ww = w - O;
  const x = (Math.cos(ww) * Math.cos(O) - Math.sin(ww) * Math.sin(O) * Math.cos(I)) * xp + (-Math.sin(ww) * Math.cos(O) - Math.cos(ww) * Math.sin(O) * Math.cos(I)) * yp;
  const y = (Math.cos(ww) * Math.sin(O) + Math.sin(ww) * Math.cos(O) * Math.cos(I)) * xp + (-Math.sin(ww) * Math.sin(O) + Math.cos(ww) * Math.cos(O) * Math.cos(I)) * yp;
  const z = Math.sin(ww) * Math.sin(I) * xp + Math.cos(ww) * Math.sin(I) * yp;
  return [x, y, z];
}
function ceEfem(t) {
  const T = (ceJul(t) - CE_J2000) / 36525;
  const pm = ceHelio(CE_EL.Pamant, T);
  const eps = 23.4393 * CE_RAD;
  return ['Mercur', 'Venus', 'Marte', 'Jupiter', 'Saturn'].map(n => {
    const p = ceHelio(CE_EL[n], T);
    const x = p[0] - pm[0], y = p[1] - pm[1], z = p[2] - pm[2];
    const X = x, Y = y * Math.cos(eps) - z * Math.sin(eps), Z = y * Math.sin(eps) + z * Math.cos(eps);
    return { nume: n, ra: Math.atan2(Y, X), dec: Math.atan2(Z, Math.hypot(X, Y)), col: CE_COL[n] };
  });
}

// Catalog: nume, ascensie dreaptă (ore), declinație (grade), magnitudine
const CE_STELE = [
  ['Sirius', 6.752, -16.716, -1.46], ['Arcturus', 14.261, 19.182, -0.05], ['Vega', 18.616, 38.783, 0.03],
  ['Capella', 5.278, 45.998, 0.08], ['Rigel', 5.242, -8.202, 0.13], ['Procyon', 7.655, 5.225, 0.34],
  ['Betelgeuse', 5.919, 7.407, 0.5], ['Altair', 19.846, 8.868, 0.77], ['Aldebaran', 4.599, 16.509, 0.85],
  ['Antares', 16.490, -26.432, 1.06], ['Spica', 13.420, -11.161, 0.98], ['Pollux', 7.755, 28.026, 1.14],
  ['Deneb', 20.690, 45.280, 1.25], ['Regulus', 10.139, 11.967, 1.35], ['Castor', 7.577, 31.888, 1.58],
  ['Bellatrix', 5.419, 6.350, 1.64], ['Alnilam', 5.604, -1.202, 1.69], ['Alnitak', 5.679, -1.943, 1.77],
  ['Mintaka', 5.533, -0.299, 2.23], ['Saiph', 5.796, -9.670, 2.06], ['Elnath', 5.438, 28.607, 1.65],
  ['Alioth', 12.900, 55.960, 1.77], ['Dubhe', 11.062, 61.751, 1.79], ['Merak', 11.031, 56.382, 2.37],
  ['Phecda', 11.897, 53.695, 2.44], ['Megrez', 12.257, 57.033, 3.31], ['Mizar', 13.399, 54.925, 2.27],
  ['Alkaid', 13.792, 49.313, 1.86], ['Kochab', 14.845, 74.156, 2.08], ['Polaris', 2.530, 89.264, 1.98],
  ['Caph', 0.153, 59.150, 2.27], ['Schedar', 0.675, 56.537, 2.23], ['Navi', 0.945, 60.717, 2.47],
  ['Ruchbah', 1.430, 60.235, 2.68], ['Segin', 1.907, 63.670, 3.38], ['Sadr', 20.370, 40.257, 2.23],
  ['Albireo', 19.512, 27.960, 3.08], ['Gienah', 20.770, 33.970, 2.46], ['Sheliak', 18.834, 33.363, 3.45],
  ['Sulafat', 18.982, 32.690, 3.24], ['Dschubba', 16.006, -22.622, 2.32], ['Graffias', 16.090, -19.806, 2.56],
  ['Alphecca', 15.578, 26.715, 2.23], ['Rasalhague', 17.582, 12.560, 2.08], ['Hamal', 2.120, 23.462, 2.00],
  ['Mirfak', 3.405, 49.861, 1.79], ['Algol', 3.136, 40.955, 2.12], ['Enif', 21.736, 9.875, 2.39],
  ['Markab', 23.079, 15.205, 2.49], ['Scheat', 23.063, 28.082, 2.42], ['Alpheratz', 0.140, 29.090, 2.06],
  ['Mirach', 1.162, 35.621, 2.06], ['Almach', 2.065, 42.330, 2.26], ['Denebola', 11.818, 14.572, 2.14],
  ['Alphard', 9.460, -8.659, 1.98], ['Menkar', 3.038, 4.090, 2.53], ['Alcyone', 3.791, 24.105, 2.87],
  ['Nunki', 18.921, -26.297, 2.02], ['Diphda', 0.727, -17.987, 2.02], ['Mirzam', 6.378, -17.956, 1.98],
  ['Gomeisa', 8.075, 8.290, 2.89], ['Tarazed', 19.771, 10.613, 2.72], ['Eltanin', 17.943, 51.489, 2.23],
  ['Rastaban', 17.507, 52.301, 2.79],
];
// linii între stele: constelații cunoscute
const CE_LINII = [
  ['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Dubhe'], ['Megrez', 'Alioth', 'Mizar', 'Alkaid'],       // Ursa Mare
  ['Caph', 'Schedar', 'Navi', 'Ruchbah', 'Segin'],                                                   // Casiopeea
  ['Betelgeuse', 'Bellatrix'], ['Betelgeuse', 'Alnitak', 'Saiph'], ['Bellatrix', 'Mintaka', 'Rigel'], ['Alnitak', 'Alnilam', 'Mintaka'], // Orion
  ['Deneb', 'Sadr', 'Albireo'], ['Sadr', 'Gienah'],                                                  // Lebăda
  ['Vega', 'Sheliak', 'Sulafat', 'Vega'],                                                            // Lira
  ['Graffias', 'Dschubba', 'Antares'],                                                               // Scorpionul
];

// Stare și bucle pentru pagini
function ceStopAll(st) {
  for (const k of Object.keys(st.loops || {})) { try { st.loops[k](); } catch { /* ignorat */ } delete st.loops[k]; }
}
function ceStop1(st, cheie) {
  if (st.loops && st.loops[cheie]) { try { st.loops[cheie](); } catch { /* ignorat */ } delete st.loops[cheie]; }
}
function ceRaf(st, cheie, fn) {
  ceStop1(st, cheie);
  let on = true, rid = 0;
  const tick = t => { if (!on) return; fn(t); rid = requestAnimationFrame(tick); };
  rid = requestAnimationFrame(tick);
  st.loops[cheie] = () => { on = false; cancelAnimationFrame(rid); };
}
function ceEvery(st, cheie, ms, fn) {
  ceStop1(st, cheie);
  const id = setInterval(fn, ms);
  st.loops[cheie] = () => clearInterval(id);
}
function ceSizeCanvas(cv, w, hh) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(1, Math.round(w * dpr));
  cv.height = Math.max(1, Math.round(hh * dpr));
  cv.style.width = w + 'px';
  cv.style.height = hh + 'px';
  return dpr;
}

let ceLocP = null;
function ceLoc() {
  if (!ceLocP) ceLocP = new Promise(res => {
    if (!navigator.geolocation) return res(CE_FB);
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lng: p.coords.longitude, sursa: 'locația ta' }),
      () => res(CE_FB),
      { timeout: 6000, maximumAge: 3600e3 });
  });
  return ceLocP;
}

// Textura Lunii (cache pe dimensiune)
const ceTexCache = new Map();
function ceTextura(S) {
  if (ceTexCache.has(S)) return ceTexCache.get(S);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = S / 2;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grd = g.createRadialGradient(r * 0.8, r * 0.7, r * 0.1, r, r, r);
  grd.addColorStop(0, '#ebe8e1'); grd.addColorStop(0.7, '#c8c4bb'); grd.addColorStop(1, '#8c8880');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) { // mările
    const x = r + (rnd() - 0.5) * r * 1.5, y = r + (rnd() - 0.5) * r * 1.5, rr = r * (0.12 + rnd() * 0.25);
    const mg = g.createRadialGradient(x, y, rr * 0.1, x, y, rr);
    mg.addColorStop(0, 'rgba(70,68,64,.55)'); mg.addColorStop(1, 'rgba(70,68,64,0)');
    g.fillStyle = mg; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 260; i++) { // cratere
    const a = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * r * 0.98;
    const x = r + Math.cos(a) * dd, y = r + Math.sin(a) * dd, rr = r * (0.005 + Math.pow(rnd(), 3) * 0.04);
    g.fillStyle = 'rgba(60,57,52,.35)'; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,250,.35)'; g.lineWidth = Math.max(1, rr * 0.25);
    g.beginPath(); g.arc(x + rr * 0.25, y + rr * 0.25, rr, 0, Math.PI * 2); g.stroke();
  }
  ceTexCache.set(S, c);
  return c;
}
// Luna desenată: discul cu textură, terminatorul după faza curentă
function ceDeseneazaLuna(cv, faza, frac) {
  const S = cv.width, r = S / 2;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  const halo = g.createRadialGradient(r, r, r * 0.92, r, r, r * 1.3);
  halo.addColorStop(0, 'rgba(190,210,255,' + (0.08 + 0.22 * frac).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(190,210,255,0)');
  g.fillStyle = halo; g.fillRect(0, 0, S, S);
  g.fillStyle = '#0a0e18'; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  const waxing = faza < 0.5;
  const a = r * (1 - 2 * frac);
  const m = document.createElement('canvas'); m.width = m.height = S;
  const mg = m.getContext('2d');
  mg.fillStyle = '#000'; mg.beginPath(); mg.arc(r, r, r, -Math.PI / 2, Math.PI / 2); mg.closePath(); mg.fill();
  mg.globalCompositeOperation = a >= 0 ? 'destination-out' : 'source-over';
  mg.beginPath(); mg.ellipse(r, r, Math.max(0.01, Math.abs(a)), r, 0, 0, Math.PI * 2); mg.fill();
  const lit = document.createElement('canvas'); lit.width = lit.height = S;
  const lg = lit.getContext('2d');
  lg.drawImage(ceTextura(S), 0, 0);
  lg.globalCompositeOperation = 'destination-in'; lg.drawImage(m, 0, 0);
  // umbrire spre margine
  const lim = lg.createRadialGradient(r * 0.85, r * 0.8, r * 0.2, r, r, r);
  lim.addColorStop(0, 'rgba(0,0,0,0)'); lim.addColorStop(1, 'rgba(0,0,0,.35)');
  lg.globalCompositeOperation = 'source-atop'; lg.fillStyle = lim; lg.fillRect(0, 0, S, S);
  g.save();
  if (!waxing) { g.translate(S, 0); g.scale(-1, 1); }
  g.drawImage(lit, 0, 0);
  g.restore();
  g.strokeStyle = 'rgba(200,215,255,.12)'; g.lineWidth = 1; g.beginPath(); g.arc(r, r, r - 0.5, 0, Math.PI * 2); g.stroke();
}
function ceMarimeLuna(cv, css) { return ceSizeCanvas(cv, css, css); }

// ---- Pagina „azi” ----
function ceAziDate(st, loc) {
  const acum = new Date();
  const ieri = new Date(acum.getTime() - 86400000);
  const t = ceTimpi(acum, loc.lat, loc.lng), ty = ceTimpi(ieri, loc.lat, loc.lng);
  const lungime = (t.apus && t.rasarit) ? (t.apus - t.rasarit) / 60000 : null;
  const lungimeIeri = (ty.apus && ty.rasarit) ? (ty.apus - ty.rasarit) / 60000 : null;
  const dif = (lungime != null && lungimeIeri != null) ? Math.round(lungime - lungimeIeri) : null;
  const ore = m => (m == null ? '—' : Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min');
  const difTxt = dif == null ? '' : (dif >= 0 ? '+' : '−') + Math.abs(dif) + ' min față de ieri';
  return { t, lungime, dif, ore, difTxt, alt: ceSoareAlt(acum, loc.lat, loc.lng), acum };
}
function ceAziDeseneaza(st, cv, dat, loc, progres) {
  const dpr = st.arcDpr || 1;
  const W = cv.width / dpr, H = 180;
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const yAlt = a => H - 20 - ((a + 25) / 100) * (H - 40);   // −25° … 75°
  const xOra = hr => (hr / 24) * W;
  // zona de noapte
  g.fillStyle = 'rgba(10,20,50,.55)'; g.fillRect(0, yAlt(0), W, H - yAlt(0));
  // orizontul
  g.strokeStyle = 'rgba(160,180,230,.35)'; g.beginPath(); g.moveTo(0, yAlt(0)); g.lineTo(W, yAlt(0)); g.stroke();
  // curba soarelui
  const pts = [];
  const base = new Date(); base.setHours(0, 0, 0, 0);
  for (let m = 0; m <= 1440; m += 10) {
    const t = new Date(base.getTime() + m * 60000);
    pts.push([xOra(m / 60), yAlt(ceSoareAlt(t, loc.lat, loc.lng))]);
  }
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(255,190,90,.35)'); grad.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(pts[0][0], yAlt(0));
  for (const [x, y] of pts) g.lineTo(x, Math.min(y, yAlt(0)));
  g.lineTo(pts[pts.length - 1][0], yAlt(0)); g.closePath(); g.fill();
  g.strokeStyle = '#ffc56b'; g.lineWidth = 2; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  // etichete ore
  g.fillStyle = 'rgba(200,210,240,.6)'; g.font = '11px system-ui';
  for (const hr of [0, 6, 12, 18, 24]) g.fillText(cuPad(hr) + ':00', Math.min(W - 34, xOra(hr) + 2), H - 4);
  // soarele acum (animat)
  const hr = (dat.acum.getHours() + dat.acum.getMinutes() / 60) * (progres == null ? 1 : progres);
  const alt = ceSoareAlt(new Date(base.getTime() + (hr * 60) * 60000), loc.lat, loc.lng);
  const sx = xOra(hr), sy = yAlt(alt);
  const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 22);
  sg.addColorStop(0, 'rgba(255,230,120,.9)'); sg.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff4c2'; g.beginPath(); g.arc(sx, sy, 6, 0, Math.PI * 2); g.fill();
  return alt;
}
// animat=true: soarele urcă pe curbă până la ora curentă; altfel doar se actualizează
async function ceAzi(st, animat = true) {
  const loc = st.locCurent || await ceLoc();
  st.locCurent = loc;
  const dat = ceAziDate(st, loc);
  const zi = dat.t;
  const q = sel => st.aziCadru.querySelector(sel);
  q('.ce-loc').textContent = 'locație: ' + loc.sursa + ' · ' + loc.lat.toFixed(2) + ', ' + loc.lng.toFixed(2);
  q('[data-k=rasarit]').textContent = ceHM(zi.rasarit);
  q('[data-k=apus]').textContent = ceHM(zi.apus);
  q('[data-k=amiaza]').textContent = ceHM(zi.amiaza);
  q('[data-k=aura]').textContent = ceHM(zi.auraSeara) + ' – ' + ceHM(zi.apus);
  q('[data-k=lungime]').textContent = dat.ore(dat.lungime);
  q('[data-k=dif]').textContent = dat.difTxt;
  const acum = dat.alt;
  q('.ce-now').textContent = acum > 0
    ? 'acum: soarele este la ' + Math.round(acum) + '° deasupra orizontului'
    : 'acum: soarele este sub orizont (' + Math.round(acum) + '°)';
  if (!st.arcDpr) st.arcDpr = ceSizeCanvas(st.arcCv, st.arcCv.clientWidth || 320, 180);
  if (!animat) { ceAziDeseneaza(st, st.arcCv, dat, loc, 1); return; }
  const t0 = performance.now();
  const dur = 1200;
  ceRaf(st, 'azi', t => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    ceAziDeseneaza(st, st.arcCv, dat, loc, e);
    if (p >= 1) { ceStop1(st, 'azi'); }
  });
}

// ---- Pagina „luna” ----
function ceLunaCadru(st, offZile) {
  const t = new Date(Date.now() + offZile * 86400000);
  const il = ceIlum(t);
  ceDeseneazaLuna(st.lunaCv, il.faza, il.frac);
  st.lunaFaza.textContent = ceFazaNume(il.faza);
  st.lunaPct.textContent = Math.round(il.frac * 100) + '% iluminată';
  st.lunaTitlu.textContent = Math.abs(offZile) < 0.05 ? 'azi' : (offZile > 0 ? '+' : '−') + Math.abs(offZile).toFixed(Math.abs(offZile) % 1 ? 1 : 0) + ' zile';
  const cheie = Math.round(offZile * 4) + '|' + Math.floor(Date.now() / 3600e3);
  if (st.lunaCheie !== cheie) {
    st.lunaCheie = cheie;
    const ur = ceUrmatoare(t);
    st.lunaNext.replaceChildren(
      h('div', {}, 'următoarea lună plină: ', h('b', {}, ceData(ur.full))),
      h('div', {}, 'următoarea lună nouă: ', h('b', {}, ceData(ur.nou))));
  }
}
function ceLunaPorneste(st) {
  st.lunaCur = st.lunaCur ?? 0;
  const sz = Math.max(140, Math.min(300, (st.pLuna.clientWidth || 300) - 60));
  ceMarimeLuna(st.lunaCv, sz);
  st.lunaDirty = true;
  ceRaf(st, 'luna', () => {
    const tgt = st.lunaOff ?? 0;
    const d = tgt - st.lunaCur;
    if (Math.abs(d) > 0.005) { st.lunaCur += d * 0.18; st.lunaDirty = true; }
    else if (st.lunaCur !== tgt) { st.lunaCur = tgt; st.lunaDirty = true; }
    st.lunaSlide.value = String(tgt);
    if (st.lunaDirty) { st.lunaDirty = false; ceLunaCadru(st, st.lunaCur); }
  });
}

// ---- Pagina „hartă cerească” ----
function ceCieluri(st) {
  const loc = st.locCurent || CE_FB;
  const now = new Date();
  const d = ceDias(now);
  const lw = -loc.lng * CE_RAD, phi = loc.lat * CE_RAD;
  const lst = ceSid(d, lw);
  st.stele = CE_STELE.map(([nume, ra, dec, mag], i) => {
    const hz = ceHor(lst - ra * 15 * CE_RAD, phi, dec * CE_RAD);
    return { nume, mag, alt: hz.alt, az: hz.az, seed: i * 1.7 };
  });
  const byName = {};
  for (const s of st.stele) byName[s.nume] = s;
  st.linii = CE_LINII.map(seq => seq.map(n => byName[n]).filter(Boolean));
  st.planete = ceEfem(now).map(p => {
    const hz = ceHor(lst - p.ra, phi, p.dec);
    return { nume: p.nume, col: p.col, alt: hz.alt, az: hz.az };
  });
  st.cieTs = Date.now();
}
function ceHartaPorneste(st) {
  const box = st.harta;
  const dpr = ceSizeCanvas(st.skyCv, box.clientWidth || 320, box.clientHeight || 420);
  st.dpr = dpr;
  ceCieluri(st);
  ceEvery(st, 'harta-c', 30000, () => ceCieluri(st));
  ceLoc().then(l => { st.locCurent = l; ceCieluri(st); }).catch(() => {});
  ceRaf(st, 'harta', t => ceHartaDeseneaza(st, t));
}
function ceProj(alt, az, cen) {
  const ea = Math.cos(alt) * Math.sin(az), na = Math.cos(alt) * Math.cos(az), ua = Math.sin(alt);
  const fa = Math.cos(cen.alt) * Math.sin(cen.az), fn = Math.cos(cen.alt) * Math.cos(cen.az), fu = Math.sin(cen.alt);
  const rE = Math.cos(cen.az), rN = -Math.sin(cen.az);
  const sE = rN * fu, sN = -rE * fu, sU = rE * fn - rN * fa;
  const depth = ea * fa + na * fn + ua * fu;
  if (depth < 0.15) return null;
  return [(ea * rE + na * rN) / depth, (ea * sE + na * sN + ua * sU) / depth];
}
function ceHartaDeseneaza(st, t) {
  const cv = st.skyCv, g = cv.getContext('2d'), dpr = st.dpr || 1;
  const W = cv.width / dpr, H = cv.height / dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = st.view || (st.view = { az: 180, alt: 35 });
  const tgt = (st.sens && performance.now() - st.sens.t < 1500) ? st.sens : (st.vd || (st.vd = { az: 180, alt: 35 }));
  let dA = ((tgt.az - v.az + 540) % 360) - 180;
  v.az = (v.az + dA * 0.2 + 360) % 360;
  v.alt += (tgt.alt - v.alt) * 0.2;
  const cen = { az: v.az * CE_RAD, alt: v.alt * CE_RAD };
  const K = (H / 2) / Math.tan(30 * CE_RAD);
  const P = (alt, az) => { const p = ceProj(alt, az, cen); return p ? [W / 2 + p[0] * K, H / 2 - p[1] * K] : null; };
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#02030a'); grd.addColorStop(1, '#0a1433');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // orizontul
  g.strokeStyle = 'rgba(120,150,255,.3)'; g.beginPath(); let pen = false;
  for (let a = 0; a <= 360; a += 2) {
    const p = P(0, a * CE_RAD);
    if (!p) { pen = false; continue; }
    if (pen) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
    pen = true;
  }
  g.stroke();
  // puncte cardinale
  g.fillStyle = 'rgba(170,190,240,.7)'; g.font = '12px system-ui';
  for (const [n, a] of [['N', 0], ['E', 90], ['S', 180], ['V', 270]]) {
    const p = P(0, a * CE_RAD);
    if (p) g.fillText(n, p[0] - 4, p[1] - 6);
  }
  // constelații
  g.strokeStyle = 'rgba(120,160,255,.35)'; g.lineWidth = 1;
  for (const seq of (st.linii || [])) {
    g.beginPath(); let pe = false;
    for (const s of seq) {
      const p = P(s.alt, s.az);
      if (!p) { pe = false; continue; }
      if (pe) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
      pe = true;
    }
    g.stroke();
  }
  // stele (sclipesc)
  for (const s of (st.stele || [])) {
    if (s.alt < -3 * CE_RAD) continue;
    const p = P(s.alt, s.az);
    if (!p || p[0] < -20 || p[0] > W + 20 || p[1] < -20 || p[1] > H + 20) continue;
    const r = Math.max(0.7, (2.4 - s.mag) * 0.9);
    const tw = 0.75 + 0.25 * Math.sin(t * 0.004 + s.seed);
    g.globalAlpha = tw; g.fillStyle = '#fff';
    g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fill();
    if (s.mag < 1.6) {
      g.globalAlpha = 0.25 * tw; g.fillStyle = '#9bb8ff';
      g.beginPath(); g.arc(p[0], p[1], r * 4, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.65; g.fillStyle = '#cfe0ff'; g.font = '11px system-ui';
      g.fillText(s.nume, p[0] + r + 4, p[1] + 3);
    }
    g.globalAlpha = 1;
  }
  // planete
  for (const pl of (st.planete || [])) {
    if (pl.alt < -3 * CE_RAD) continue;
    const p = P(pl.alt, pl.az);
    if (!p) continue;
    g.fillStyle = pl.col; g.beginPath(); g.arc(p[0], p[1], 3.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = pl.col; g.globalAlpha = 0.8; g.font = '12px system-ui';
    g.fillText(pl.nume, p[0] + 7, p[1] + 4); g.globalAlpha = 1;
  }
  // indicator
  if (st.infoSky) st.infoSky.textContent = 'privire: ' + Math.round(v.az) + '° · înălțime ' + Math.round(v.alt) + '°' + (st.sens && performance.now() - st.sens.t < 1500 ? ' · senzor' : ' · trage cu degetul');
}

// ---- Pagina „stația spațială” ----
const ceMercY = lat => { const p = Math.max(-85, Math.min(85, lat)) * CE_RAD; return (1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2; };
async function ceIssFetch(st) {
  let j;
  try {
    const r = await fetch('https://api.wheretheiss.at/v1/satellites/25544', { cache: 'no-store' });
    if (!r.ok) throw new Error('serviciul a răspuns cu eroarea ' + r.status + '.');
    j = await r.json();
  } catch {
    try {
      const f = await api('/fetch?url=' + cuEnc('https://api.wheretheiss.at/v1/satellites/25544'));
      j = JSON.parse(f.text || '{}');
    } catch (e) {
      st.issErr = e;
      st.issInfo.textContent = 'Nu am putut afla poziția stației. Încerc din nou…';
      return;
    }
  }
  st.issErr = null;
  const iss = st.iss;
  const lat = +j.latitude, lon = +j.longitude;
  if (!isFinite(lat) || !isFinite(lon)) return;
  const prev = iss.to ? { lat: iss.to.lat, lon: iss.to.lon } : null;
  iss.from = iss.shown || { lat, lon };
  iss.to = { lat, lon, alt: +j.altitude, vel: +j.velocity };
  iss.t0 = performance.now();
  iss.asc = prev ? lat >= prev.lat : true;
  iss.trail.push([lat, lon]);
  if (iss.trail.length > 60) iss.trail.shift();
  st.issStare.textContent = 'altitudine ' + Math.round(iss.to.alt) + ' km · viteză ' + Math.round(iss.to.vel).toLocaleString('ro-RO') + ' km/h';
  // deasupra: (rar, prin serviciu de localitate; aproximativ)
  if (!iss.where || Math.abs(iss.whereLat - lat) > 3 || Math.abs(iss.whereLon - lon) > 3 || Date.now() - iss.whereT > 600000) {
    iss.whereLat = lat; iss.whereLon = lon; iss.whereT = Date.now();
    try {
      const r = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=ro');
      const g = await r.json();
      const tara = g.countryName || '';
      iss.where = tara ? 'deasupra: ' + (g.locality ? g.locality + ', ' : '') + tara : 'deasupra: ocean sau mare';
    } catch { iss.where = 'deasupra: ' + lat.toFixed(1) + '°, ' + lon.toFixed(1) + '°'; }
    st.issWhere.textContent = iss.where;
  }
}
function ceIssDeseneaza(st, cv, t) {
  const g = cv.getContext('2d');
  const S = cv.width, iss = st.iss;
  g.clearRect(0, 0, S, S);
  if (st.issImg && st.issImg.complete && st.issImg.naturalWidth) g.drawImage(st.issImg, 0, 0, S, S);
  else { g.fillStyle = '#0c1424'; g.fillRect(0, 0, S, S); }
  const pt = (lat, lon) => [((lon + 180) / 360) * S, ceMercY(lat) * S];
  // traseu trecut
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(1.5, S / 260); g.setLineDash([]);
  g.beginPath(); let pen = false, lastLon = null;
  for (const [la, lo] of iss.trail) {
    if (lastLon !== null && Math.abs(lo - lastLon) > 180) pen = false;
    const [x, y] = pt(la, lo);
    if (pen) g.lineTo(x, y); else g.moveTo(x, y);
    pen = true; lastLon = lo;
  }
  g.stroke();
  // orbita prezisă (aproximativ): urmatorul ciclu, cu rotația Pământului
  if (iss.shown) {
    const i = 51.64 * CE_RAD, la0 = iss.shown.lat * CE_RAD;
    const u0 = Math.asin(Math.max(-1, Math.min(1, Math.sin(la0) / Math.sin(i))));
    const uu = iss.asc ? u0 : Math.PI - u0;
    const lam = u => Math.atan2(Math.cos(i) * Math.sin(u), Math.cos(u));
    g.strokeStyle = 'rgba(120,200,255,.55)'; g.setLineDash([4, 6]); g.lineWidth = Math.max(1, S / 340);
    g.beginPath(); pen = false; lastLon = null;
    for (let s = 0; s <= 2 * Math.PI + 0.01; s += 0.05) {
      const u = uu + s;
      const la = Math.asin(Math.sin(i) * Math.sin(u)) / CE_RAD;
      const lo = iss.shown.lon + (lam(u) - lam(uu)) / CE_RAD - s * 0.0647 / CE_RAD;
      const lon = ((lo + 540) % 360) - 180;
      if (lastLon !== null && Math.abs(lon - lastLon) > 180) pen = false;
      const [x, y] = pt(la, lon);
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true; lastLon = lon;
    }
    g.stroke(); g.setLineDash([]);
  }
  // poziția stației (mișcare lină între interogări)
  let shown = iss.shown;
  if (iss.to) {
    const p = Math.min(1, (performance.now() - iss.t0) / 5000), e = p * p * (3 - 2 * p);
    const from = iss.from || iss.to;
    let dl = iss.to.lon - from.lon; dl = ((dl + 540) % 360) - 180;
    shown = { lat: from.lat + (iss.to.lat - from.lat) * e, lon: from.lon + dl * e };
    iss.shown = shown;
  }
  if (shown) {
    const [x, y] = pt(shown.lat, shown.lon);
    const pulse = 1 + 0.25 * Math.sin(t * 0.008);
    g.fillStyle = 'rgba(255,200,80,.25)'; g.beginPath(); g.arc(x, y, 14 * pulse, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffc850'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
  }
}
function ceIssPorneste(st) {
  const cv = st.issCv;
  const S = Math.max(200, Math.min(440, (st.pIss.clientWidth || 360) - 40));
  ceSizeCanvas(cv, S, S);
  if (!st.issImg) {
    st.issImg = new Image();
    st.issImg.src = 'https://tile.openstreetmap.org/0/0/0.png';
  }
  ceRaf(st, 'iss', t => ceIssDeseneaza(st, cv, t));
  ceIssFetch(st);
  ceEvery(st, 'issT', 5000, () => ceIssFetch(st));
}

// ---- Live (placa „Cerul”) ----
let ceLiveZi = { k: '', t: null, loc: null };
register({
  id: 'cer', name: 'Cerul', icon: 'moon', color: '#0b1f4d',
  build(el, st) {
    st.loops = {}; st.cur = 'azi';
    // „azi”
    st.aziCadru = h('div', { class: 'ce-pg' },
      h('div', { class: 'ce-loc sub' }, 'se află locația…'),
      h('div', { class: 'ce-grid' },
        h('div', { class: 'ce-stat' }, h('span', {}, 'răsărit'), h('b', { 'data-k': 'rasarit' }, '—')),
        h('div', { class: 'ce-stat' }, h('span', {}, 'apus'), h('b', { 'data-k': 'apus' }, '—')),
        h('div', { class: 'ce-stat' }, h('span', {}, 'amiază'), h('b', { 'data-k': 'amiaza' }, '—')),
        h('div', { class: 'ce-stat' }, h('span', {}, 'ora de aur (seară)'), h('b', { 'data-k': 'aura', style: { fontSize: '19px' } }, '—')),
        h('div', { class: 'ce-stat wide' }, h('span', {}, 'lungimea zilei'), h('b', { 'data-k': 'lungime' }, '—'), h('i', { 'data-k': 'dif' }, ''))),
      st.arcCv = h('canvas', { class: 'ce-arc' }),
      h('div', { class: 'ce-now' }, ''));
    st.pAzi = h('div', { class: 'ce-pg' }, st.aziCadru);
    // „luna”
    st.lunaCv = h('canvas', { class: 'ce-moon' });
    st.lunaFaza = h('div', { class: 'ce-faza' }, '');
    st.lunaPct = h('div', { class: 'ce-pct' }, '');
    st.lunaTitlu = h('b', { style: { fontWeight: '400', color: 'var(--accent)' } }, 'azi');
    st.lunaNext = h('div', { class: 'ce-next' }, '');
    st.lunaSlide = h('input', { class: 'ce-slide', type: 'range', min: '-30', max: '30', step: '0.25', value: '0' });
    st.lunaSlide.addEventListener('input', () => { st.lunaOff = +st.lunaSlide.value; });
    st.pLuna = h('div', { class: 'ce-pg' },
      h('div', { class: 'ce-moon-w' }, st.lunaCv), st.lunaFaza, st.lunaPct, st.lunaNext,
      h('div', { class: 'ce-tt' }, h('span', {}, 'călătorie în timp'), st.lunaTitlu),
      st.lunaSlide);
    // „hartă cerească”
    st.skyCv = h('canvas', {});
    st.infoSky = h('div', { class: 'ce-sky-i' }, '');
    st.harta = h('div', { class: 'ce-sky' }, st.skyCv, st.infoSky);
    st.pHarta = h('div', { class: 'ce-pg' }, st.harta);
    st.vd = { az: 180, alt: 35 }; st.view = { az: 180, alt: 35 };
    let drag = null;
    st.skyCv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; try { st.skyCv.setPointerCapture(e.pointerId); } catch { /* ignorat */ } });
    st.skyCv.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      const k = 60 / Math.max(200, st.harta.clientHeight || 400);
      st.vd.az = (st.vd.az - dx * k + 360) % 360;
      st.vd.alt = Math.max(-10, Math.min(89, st.vd.alt + dy * k));
    });
    const fin = () => { drag = null; };
    st.skyCv.addEventListener('pointerup', fin);
    st.skyCv.addEventListener('pointercancel', fin);
    // senzorul de orientare: telefonul devine „fereastră” spre cer
    st.onOri = e => {
      if (e.beta == null) return;
      const alt = Math.max(-90, Math.min(90, e.beta - 90));
      const az = (360 - (e.alpha || 0)) % 360;
      st.sens = { alt, az, t: performance.now() };
    };
    // „stația spațială”
    st.issStare = h('div', { class: 'ce-iss-st' }, 'se caută stația…');
    st.issWhere = h('div', { class: 'ce-iss-w' }, '');
    st.issInfo = h('div', { class: 'sub' }, '');
    st.issCv = h('canvas', { class: 'ce-map' });
    st.iss = { trail: [], to: null, from: null, shown: null, t0: 0, asc: true, where: '' };
    st.pIss = h('div', { class: 'ce-pg' },
      h('div', { class: 'ce-map-w' }, st.issCv),
      st.issStare, st.issWhere, st.issInfo,
      h('div', { class: 'ce-cred' }, 'Harta: © OpenStreetMap. Poziția: wheretheiss.at. Localitatea este aproximativă.'));
    st.calBox = h('div', { class: 'ce-pg' });
    st.pv = pivot('CERUL', [
      { title: 'azi', el: st.pAzi, onShow: () => ceActiveaza(st, 'azi') },
      { title: 'luna', el: st.pLuna, onShow: () => ceActiveaza(st, 'luna') },
      { title: 'hartă cerească', el: st.pHarta, onShow: () => ceActiveaza(st, 'harta') },
      { title: 'stația spațială', el: st.pIss, onShow: () => ceActiveaza(st, 'iss') },
      { title: 'calendar', el: st.calBox, onShow: () => { ceActiveaza(st, 'cal'); ceCalendar(st); } },
    ]);
    const bare = [
      { icon: 'refresh', label: 'acum', run: () => { st.lunaOff = 0; st.lunaSlide.value = '0'; ceActiveaza(st, st.cur); } },
    ];
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      bare.push({ icon: 'eye', label: 'senzor', run: async () => {
        try { const r = await DeviceOrientationEvent.requestPermission(); if (r === 'granted') toast('senzorul e activ'); else toast('senzorul a fost refuzat'); }
        catch (e) { toast(cuMesaj(e)); }
      } });
    }
    el.append(st.pv, appbar(bare));
    addEventListener('deviceorientation', st.onOri);
  },
  show(el, st) { ceActiveaza(st, st.cur || 'azi'); },
  hide(el, st) { ceStopAll(st); },
  kill(st) { ceStopAll(st); if (st.onOri) removeEventListener('deviceorientation', st.onOri); },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    return ceLoc().then(loc => {
      const d = new Date();
      const cheie = d.toDateString() + loc.lat.toFixed(2);
      if (ceLiveZi.k !== cheie) {
        const tm = ceTimpi(d, loc.lat, loc.lng);
        ceLiveZi = { k: cheie, loc: { rasarit: ceHM(tm.rasarit), apus: ceHM(tm.apus) } };
      }
      const il = ceIlum(d);
      const cv = h('canvas', {});
      const css = L.size === 'w' ? 76 : Math.max(70, Math.min(110, Math.round((L.tile.clientWidth || 150) * 0.5)));
      ceMarimeLuna(cv, css);
      ceDeseneazaLuna(cv, il.faza, il.frac);
      if (L.size === 'w') {
        const ur = ceUrmatoare(d);
        L.front.replaceChildren(WG.box(
          WG.row(h('div', { class: 'ce-lv', style: { width: css + 'px', height: css + 'px', flex: 'none' } }, cv), WG.sp(
            h('div', { class: 'wg-t', style: { fontSize: '19px' } }, ceFazaNume(il.faza)), h('div', { class: 'wg-k' }, Math.round(il.frac * 100) + '% iluminată'),
            h('div', { class: 'wg-k', style: { marginTop: '4px' } }, '↑ ' + ceLiveZi.loc.rasarit + ' · ↓ ' + ceLiveZi.loc.apus))),
          h('div', { class: 'wg-k' }, 'lună plină: ' + ceData(ur.full) + ' · lună nouă: ' + ceData(ur.nou))));
        L.hasBack = false;
        return;
      }
      L.front.replaceChildren(h('div', { class: 'ce-lv' }, cv));
      L.back.replaceChildren(
        h('div', { class: 'small' }, 'răsărit ' + ceLiveZi.loc.rasarit),
        h('div', { class: 'mid' }, 'apus ' + ceLiveZi.loc.apus),
        h('div', { class: 'small' }, ceFazaNume(il.faza) + ' · ' + Math.round(il.frac * 100) + '%'));
      L.hasBack = true;
    });
  },
});

// Calendar: următoarele faze principale ale Lunii (calculate local)
function ceCalendar(st) {
  const t0 = new Date(), ev = [];
  let pf = ceIlum(t0).faza;
  const tinte = [[0.25, 'primul pătrar', 'moon'], [0.5, 'lună plină', 'moon'], [0.75, 'ultimul pătrar', 'moon'], [1, 'lună nouă', 'moon']];
  for (let k = 1; k <= 4 * 130 && ev.length < 12; k++) {
    const t = new Date(t0.getTime() + k * 0.25 * 86400000), f = ceIlum(t).faza;
    for (const [v, n] of tinte) {
      const a = v === 1 ? pf > 0.9 && f < 0.1 : pf < v && f >= v;
      if (a) ev.push({ t, n, plina: v === 0.5, noua: v === 1 });
    }
    pf = f;
  }
  const zi = t => t.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' });
  const ilum = t => { const il = ceIlum(t); const cv = h('canvas', {}); ceMarimeLuna(cv, 44); ceDeseneazaLuna(cv, il.faza, il.frac); return cv; };
  st.calBox.replaceChildren(h('div', { class: 'sub', style: { padding: '0 0 10px' } }, 'următoarele faze ale Lunii'),
    ...ev.map(e => h('div', { class: 'item' }, h('div', { class: 'sq', style: { background: 'transparent' } }, ilum(e.t)),
      h('div', { class: 'tx' }, h('div', { class: 't1', style: e.plina ? { color: 'var(--accent)' } : {} }, e.n), h('div', { class: 't2' }, zi(e.t))))));
  anim.stagger(st.calBox);
}

// Activează pagina cerută și oprește celelalte bucle
function ceActiveaza(st, nume) {
  ceStopAll(st);
  st.cur = nume;
  if (nume === 'azi') {
    ceAzi(st, true).catch(() => {});
    ceEvery(st, 'aziT', 60000, () => { ceAzi(st, false).catch(() => {}); });
  }
  if (nume === 'luna') { st.lunaCur = st.lunaCur ?? 0; ceLunaPorneste(st); }
  if (nume === 'harta') ceHartaPorneste(st);
  if (nume === 'iss') ceIssPorneste(st);
}

})();
