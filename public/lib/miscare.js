'use strict';
// Mozaic — mișcare în stilul Metro. Regula de aur: animăm doar transform și opacity (60 fps pe telefon).
// Duratele și curbele vin din tokenurile CSS (lib/aspect.css: --d-*, --e-*, --stagger, --pivot-lag),
// nivelul din Setări → aspect → animații (complete / reduse / oprite, implicit după sistem și dispozitiv).
//  1. plăci vii: flip 3D la 6–10 s, decalat aleator, cel mult 2 deodată, oprit când nu se vede
//  2. intrare în cascadă (de sus în jos, 30 ms între plăci)        3. înclinare la apăsare (app.js → tilt)
//  4. deschidere din placă (FLIP) și strângere înapoi                5. pivoturi: titlul, apoi conținutul
//  6. contoare care se derulează                                     7. skeleton cu strălucire
//  8. micro-animații (clopoțel, scut, cutremur)                      9. paralaxă pe fundal
(() => {
const root = document.documentElement;
const level = () => root.dataset.anim || 'complete';
const on = () => level() !== 'oprite';
const full = () => level() === 'complete';
// tokenurile de durată sunt calc(…): le rezolvă browserul pe un element de probă, în ms
let probe;
const tok = name => {
  const v = getComputedStyle(root).getPropertyValue(name).trim();
  if (!/^(calc|var)\(|m?s$/.test(v)) return v;
  if (!probe) { probe = document.createElement('i'); probe.style.cssText = 'position:absolute;visibility:hidden'; document.body.append(probe); }
  probe.style.transitionDuration = `var(${name})`;
  const d = getComputedStyle(probe).transitionDuration;
  return d.endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000;
};
// poziția ecranului de start ținută din evenimentul scroll: citirea scrollLeft la fiecare cadru forța recalcularea așezării
const homeEl = $('#home'), layersEl = $('#layers');
let homeX = homeEl.scrollLeft;
homeEl.addEventListener('scroll', () => { homeX = homeEl.scrollLeft; }, { passive: true });
const startVisible = () => unlocked && !current && !document.hidden && homeX < 10 && !homeEl.classList.contains('hidden') && !layersEl.children.length;
window.MZAnim = { level, on, full, tok, startVisible };

// plăci „statice” (apăsare lungă → editare → „static”): nu se rotesc și nu au animații vii
const isStatic = tile => !!prefs.placiStatice?.includes(tile.dataset.key);
function setStatic(tile, v) {
  const list = new Set(prefs.placiStatice || []);
  v ? list.add(tile.dataset.key) : list.delete(tile.dataset.key);
  prefs.placiStatice = [...list]; savePrefs();
  tile.classList.toggle('mz-static', v);
  if (v) tile.classList.remove('flip');
  window.dispatchEvent(new CustomEvent('mz-static', { detail: tile }));
}
window.MZAnim.isStatic = isStatic; window.MZAnim.setStatic = setStatic;

// ---------- vizibilitate: ce plăci se văd pe ecran ----------
const seen = new Set();
const io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); }, { threshold: 0.6 });
const tracked = new WeakSet();
function track() {
  for (const t of document.querySelectorAll('#tiles .tile')) {
    if (!tracked.has(t)) { tracked.add(t); io.observe(t); }
    t.classList.toggle('mz-static', isStatic(t));
    if (!t.style.getPropertyValue('--bd')) t.style.setProperty('--bd', (-Math.random() * 6).toFixed(2) + 's');
  }
}
new MutationObserver(track).observe($('#tiles'), { childList: true });
track();
window.MZAnim.visibleTiles = () => [...seen].filter(t => t.isConnected);

// ---------- 1. flip programat ----------
const next = new WeakMap(); const busy = new Map();   // placă → până când e „în mișcare”
const rnd = (a, b) => a + Math.random() * (b - a);
setInterval(() => {
  const now = performance.now();
  for (const [t, until] of busy) if (until < now || !t.isConnected) busy.delete(t);
  if (!on() || !startVisible() || editMode) return;
  for (const t of seen) {
    const L = live[t.dataset.key];
    if (!L || !L.hasBack || isStatic(t) || !t.isConnected) { if (t.classList.contains('flip') && !L?.hasBack) t.classList.remove('flip'); continue; }
    if (!next.has(t)) { next.set(t, now + rnd(1500, 10000)); continue; }     // prima rotire: decalată aleator
    if (now < next.get(t) || busy.size >= 2) continue;
    const dur = (tok('--d-xl') || 800) + 120;
    if (full()) {                                       // 3D doar cât se rotește (vezi aspect.css)
      t.classList.add('mz-3d'); void t.offsetWidth;
      clearTimeout(t._mz3d); t._mz3d = setTimeout(() => t.classList.remove('mz-3d'), dur);
    }
    t.classList.toggle('flip');
    busy.set(t, now + dur);
    next.set(t, now + rnd(6000, 10000));
  }
}, 400);
// când pleci de pe start sau devine static: plăcile revin cu fața
addEventListener('mz-aspect', () => { if (!on()) document.querySelectorAll('#tiles .tile.flip').forEach(t => t.classList.remove('flip')); });

// ---------- 2. intrare în cascadă ----------
animateTilesIn = function () {
  window.MZTex?.hold(900);
  const tiles = [...document.querySelectorAll('#tiles .tile')];
  if (!on()) return;
  const vis = tiles.map(t => [t, t.getBoundingClientRect()]).filter(([, r]) => r.bottom > 0 && r.top < innerHeight)
    .sort((a, b) => (a[1].top - b[1].top) || (a[1].left - b[1].left));
  const st = tok('--stagger') || 30, skip = closingTo;
  vis.forEach(([t], i) => {
    if (t === skip) return;
    t.style.animationDelay = i * st + 'ms';
    t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  });
  setTimeout(() => vis.forEach(([t]) => { t.classList.remove('in'); t.style.animationDelay = ''; }), vis.length * st + (tok('--d-l') || 520) + 60);
};

// ---------- 4. deschidere din placă (FLIP) ----------
let fromTile = null, closingTo = null;
const openedFrom = new Map();   // id aplicație → cheia plăcii
document.addEventListener('pointerdown', e => { const t = e.target.closest?.('#tiles .tile'); fromTile = t || null; }, true);
const _ato = animateTilesOut;
animateTilesOut = function (done) {
  if (!on() || !growing) return _ato(done);
  // plăcile celelalte se estompează, aplicația crește din placă imediat
  for (const t of document.querySelectorAll('#tiles .tile')) if (t !== growing) t.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: tok('--d-m') || 280, easing: 'ease-in' });
  done();
};
let growing = null;
const _open = openApp;
openApp = function (id, arg) {
  const app = APPS[id];
  running.get(id)?.el.getAnimations().forEach(x => x.cancel());   // dacă tocmai se strângea, revine imediat
  const t = fromTile && fromTile.dataset.id === id && fromTile.isConnected && !current && !editMode ? fromTile : null;
  fromTile = null;
  if (!t || !app || app.url || !on()) return _open.call(this, id, arg);
  const r = t.getBoundingClientRect();
  growing = t;
  let res;
  try { res = _open.call(this, id, arg); } finally { growing = null; }
  const run = running.get(id);
  if (run && current === run) {
    openedFrom.set(id, t.dataset.key);
    grow(run.el, r);
  }
  return res;
};
function grow(el, r) {
  el.classList.remove('in');
  const d = el.getBoundingClientRect();
  if (!d.width || !d.height) return;
  const fx = full() ? [
    { transform: `translate(${r.left - d.left}px, ${r.top - d.top}px) scale(${r.width / d.width}, ${r.height / d.height})`, opacity: .35 },
    { transform: 'none', opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }];
  el.classList.add('mz-grow');
  const a = el.animate(fx, { duration: tok('--d-l') || 520, easing: getComputedStyle(root).getPropertyValue('--e-out').trim() || 'ease-out' });
  a.onfinish = a.oncancel = () => el.classList.remove('mz-grow');
}
// închidere: aplicația se strânge înapoi în placa din care a pornit
const _hide = hideApp;
hideApp = function (r, instant) {
  const key = openedFrom.get(r.app.id);
  const t = key && [...document.querySelectorAll('#tiles .tile')].find(x => x.dataset.key === key);
  if (instant || !t || !on() || r.el.classList.contains('hidden-app')) return _hide.call(this, r, instant);
  openedFrom.delete(r.app.id);
  const tr = t.getBoundingClientRect(), d = r.el.getBoundingClientRect();
  if (!tr.width || tr.bottom < 0 || tr.top > innerHeight) return _hide.call(this, r, instant);
  closingTo = t;
  const fx = full() ? [{ transform: 'none', opacity: 1 }, { transform: `translate(${tr.left - d.left}px, ${tr.top - d.top}px) scale(${tr.width / d.width}, ${tr.height / d.height})`, opacity: 0 }]
    : [{ opacity: 1 }, { opacity: 0 }];
  r.el.classList.add('mz-grow');
  const a = r.el.animate(fx, { duration: tok('--d-m') || 280, easing: getComputedStyle(root).getPropertyValue('--e-in').trim() || 'ease-in', fill: 'forwards' });
  r.app.hide?.(r.el, r.state);
  a.onfinish = () => {
    if (current === r) { closingTo = null; return; }   // a fost redeschisă între timp
    r.el.classList.add('hidden-app'); r.el.classList.remove('mz-grow'); a.cancel();
    t.animate([{ transform: 'scale(.92)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: tok('--d-m') || 280, easing: 'ease-out' });
    closingTo = null;
  };
};

// ---------- 5. pivoturi: titlurile alunecă, conținutul vine cu 50 ms după ----------
let lastPv = new WeakMap();
document.addEventListener('scroll', e => {
  const box = e.target; if (!box.classList?.contains('pv-pages') || !on()) return;
  const i = Math.round(box.scrollLeft / (box.clientWidth || 1)), prev = lastPv.get(box) ?? 0;
  if (i === prev || Math.abs(box.scrollLeft - i * box.clientWidth) > 2) return;   // doar când s-a oprit pe o pagină
  lastPv.set(box, i);
  const heads = box.previousElementSibling?.classList.contains('pv-heads') ? box.previousElementSibling : box.parentElement?.querySelector(':scope > .pv-heads');
  const page = box.children[i], rev = i < prev;
  for (const [el, cls] of [[heads, 'mz-pv-head'], [page?.firstElementChild, 'mz-pv-body']]) {
    if (!el) continue;
    el.classList.remove(cls, 'rev'); void el.offsetWidth; el.classList.add(cls); el.classList.toggle('rev', rev);
    el.addEventListener('animationend', () => el.classList.remove(cls, 'rev'), { once: true });
  }
}, true);

// ---------- 6. contoare: numerele de pe plăci se derulează când se schimbă ----------
const NUMRE = /^([^\d]*?)(-?\d[\d.,:\s]*)([^\d]*)$/;
const lastNum = new WeakMap();
function odometer(el, from, to) {
  const m1 = NUMRE.exec(from), m2 = NUMRE.exec(to);
  if (!m1 || !m2 || m1[2].length !== m2[2].length || m2[2].length > 8) return;
  const final = to;
  const wrap = h('span', { class: 'mz-odo', 'aria-label': final });
  wrap.append(document.createTextNode(m2[1]));
  const cols = [];
  for (let k = 0; k < m2[2].length; k++) {
    const a = m1[2][k], b = m2[2][k];
    if (!/\d/.test(b) || !/\d/.test(a)) { wrap.append(h('span', {}, b)); continue; }
    const col = h('span', { class: 'col' }); for (let d = 0; d <= 9; d++) col.append(h('i', {}, String(d)));
    col.style.transform = `translateY(${-a * 1.15}em)`;
    wrap.append(h('span', {}, col)); cols.push([col, +b]);
  }
  wrap.append(document.createTextNode(m2[3]));
  el.dataset.odo = '1'; el.replaceChildren(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const [c, b] of cols) c.style.transform = `translateY(${-b * 1.15}em)`; }));
  setTimeout(() => { if (el.contains(wrap)) { el.textContent = final; } delete el.dataset.odo; }, (tok('--d-l') || 520) + 80);
}
function scanNums(tile) {
  const L = live[tile.dataset.key]; if (!L) return;
  const els = [...tile.querySelectorAll('.big, .wg-v, [data-fitme]')];
  const prev = lastNum.get(tile) || [];
  const now = els.map(e => e.dataset.odo ? null : e.textContent.trim());
  if (full() && startVisible() && seen.has(tile) && !isStatic(tile)) {
    now.forEach((txt, i) => { const was = prev[i]; if (txt && was && was !== txt && /\d/.test(txt)) odometer(els[i], was, txt); });
  }
  lastNum.set(tile, now);
}
const numQ = new Set(); let numRaf = 0;
new MutationObserver(recs => {
  for (const r of recs) {
    const n = r.target.nodeType === 1 ? r.target : r.target.parentElement;
    if (n?.closest?.('.mz-odo') || n?.dataset?.odo) continue;
    const t = n?.closest?.('.tile'); if (t) numQ.add(t);
  }
  if (!numRaf) numRaf = requestAnimationFrame(() => { numRaf = 0; for (const t of numQ) scanNums(t); numQ.clear(); });
}).observe($('#tiles'), { childList: true, subtree: true, characterData: true });

// ---------- 7. skeleton în loc de „se încarcă…/pregătesc…” ----------
// textul rămâne (pentru cititoarele de ecran), doar se vede ca o bară cu strălucire; clasa pleacă singură când textul se schimbă
const LOADING = /^(se încarcă|încarc|pregătesc|caut|așteaptă|aștept|un moment)[^.!?]{0,40}(…|\.\.\.)$/i;
function skel(el) {
  if (!el || el.nodeType !== 1 || el.childElementCount || el.closest('.mz-full, input, textarea, button, select, .toast, .banner, .xterm')) return;
  const on = LOADING.test(el.textContent.trim());
  if (on !== el.classList.contains('mz-skh')) el.classList.toggle('mz-skh', on);
}
new MutationObserver(recs => {
  for (const r of recs) {
    if (r.type === 'characterData') { skel(r.target.parentElement); continue; }
    if (r.target.classList?.contains('mz-skh')) skel(r.target);
    for (const n of r.addedNodes) {
      if (n.nodeType === 3) { if (n.nodeValue.length < 60) skel(n.parentElement); continue; }
      if (n.nodeType !== 1 || n.childElementCount > 12) continue;
      if (!n.childElementCount) skel(n); else for (const c of n.querySelectorAll('*')) if (!c.childElementCount && c.textContent.length < 60) skel(c);
    }
  }
}).observe($('#device'), { childList: true, subtree: true, characterData: true });

// ---------- 8. micro-animații ----------
function micro(el, cls) { if (!el || !on()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener('animationend', () => el.classList.remove(cls), { once: true }); }
const iconOf = id => [...document.querySelectorAll(`#tiles .tile[data-id="${id}"] .face.front svg.ic, #tiles .tile[data-id="${id}"] .face.front svg`)][0];
const _notify = notify;
notify = function (title, text) {
  const r = _notify.apply(this, arguments);
  const b = [...document.querySelectorAll('.banner')].pop();
  if (b && !b.querySelector('.mz-bell')) { const bell = h('i', { class: 'mz-bell', html: ic('bell', ''), style: { display: 'inline-block', width: '18px', height: '18px', marginRight: '6px', verticalAlign: '-3px' } }); b.prepend(bell); micro(bell, 'mz-wobble'); }
  for (const t of document.querySelectorAll('#tiles .tile[data-id="notificari"], #tiles .tile[data-id="mesaje"]')) micro(t.querySelector('.face.front svg') || t, 'mz-wobble');
  const s = (title + ' ' + text).toLowerCase();
  if (/alert|securitate|paznic|intrus|atac|suspect/.test(s)) for (const id of ['paza', 'paznic', 'securitate']) micro(iconOf(id) || document.querySelector(`#tiles .tile[data-id="${id}"] .roll`), 'mz-pulse');
  if (/cutremur/.test(s)) micro(iconOf('cutremure') || document.querySelector('#tiles .tile[data-id="cutremure"] .roll'), 'mz-quake');
  return r;
};
window.MZAnim.micro = micro;
addEventListener('mz-cutremur', () => micro(document.querySelector('#tiles .tile[data-id="cutremure"] .roll'), 'mz-quake'));

// ---------- 9. paralaxă ușoară pe fundal la derulare ----------
let pxRaf = 0;
$('#start').addEventListener('scroll', () => {
  if (pxRaf) return;
  pxRaf = requestAnimationFrame(() => {
    pxRaf = 0;
    const y = full() ? $('#start').scrollTop : 0;
    for (const bg of document.querySelectorAll('#wall2')) {
      if (!bg.classList.contains('mz-px')) bg.classList.add('mz-px');
      const k = Math.min(y * 0.08, innerHeight * 0.04);   // încet și puțin; scale ca să nu se vadă marginea
      bg.style.transform = y ? `translate3d(0, ${(-k).toFixed(1)}px, 0) scale(1.06)` : '';
    }
    window.dispatchEvent(new CustomEvent('mz-parallax', { detail: y }));
  });
}, { passive: true });

// ---------- editare: „static / viu” pentru placa selectată ----------
document.addEventListener('pointerup', () => setTimeout(() => {
  if (!editMode) return;
  const sel = $('#tiles .tile.sel'); if (!sel) return;
  let b = document.getElementById('mz-static-btn');
  if (!b) {
    b = h('span', { id: 'mz-static-btn', class: 'tile-ctl', role: 'button', style: { left: '5px', top: '5px', right: 'auto' },
      onpointerdown: e => e.stopPropagation(),
      onclick: e => { e.stopPropagation(); const t = b.parentElement; if (!t) return; setStatic(t, !isStatic(t)); paint(); toast(isStatic(t) ? 'placă statică: fără mișcare' : 'placă vie'); } });
  }
  const paint = () => { const t = b.parentElement; const st = t && isStatic(t); b.innerHTML = ic(st ? 'pause' : 'play', ''); b.setAttribute('aria-label', st ? 'placă statică (atinge pentru vie)' : 'placă vie (atinge pentru static)'); };
  if (b.parentElement !== sel) sel.append(b);
  paint();
}, 30), true);
new MutationObserver(() => { if (!editMode) document.getElementById('mz-static-btn')?.remove(); }).observe($('#tiles'), { attributes: true, attributeFilter: ['class'] });

// ---------- dispozitiv lent: dacă startul pierde cadre des, „automat” devine „reduse” ----------
(() => {
  // măsoară în ferestre de 5 s, la 30 s distanță, doar cât startul se vede: o buclă rAF permanentă
  // ține pagina în redesenare continuă (și în spatele aplicațiilor), ceea ce consumă exact ce vrem să economisim
  let last = 0, bad = 0, frames = 0, t0 = 0;
  const later = ms => setTimeout(() => { last = 0; t0 = 0; frames = bad = 0; requestAnimationFrame(loop); }, ms);
  const loop = ts => {
    if (!startVisible() || !full()) return later(3000);
    if (last) { const dt = ts - last; frames++; if (dt > 34) bad++; }
    if (!t0) t0 = ts;
    last = ts;
    if (ts - t0 > 5000) {
      if (frames > 60 && bad / frames > 0.25 && !prefs.animatii) window.MZAspect?.markSlow();
      return later(30000);
    }
    requestAnimationFrame(loop);
  };
  later(8000);   // după încărcare, nu în timpul ei
})();

// animațiile CSS de pe plăci stau pe loc cât startul nu se vede
setInterval(() => root.classList.toggle('mz-away', !startVisible()), 500);

// ---------- inactivitate: după 30 s fără atingere, plăcile „respiră” ----------
let idleT = 0;
const wake = () => { root.classList.remove('mz-idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (startVisible()) root.classList.add('mz-idle'); }, 30000); };
for (const ev of ['pointerdown', 'keydown', 'wheel', 'scroll']) addEventListener(ev, wake, { passive: true, capture: true });
wake();
// ---------- animațiile infinite de pe plăci (fotografii care plutesc, bife care clipesc, radar…) ----------
// rulează doar cât placa se vede: cu o aplicație deschisă sau placa derulată afară din ecran sunt puse pe pauză,
// altfel browserul redesenează continuu în spatele aplicației. Doar cele infinite: tranzițiile și intrările se termină normal.
const onScreen = new Set();
const io0 = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target); }, { threshold: 0 });
const tracked0 = new WeakSet();
const track0 = () => { for (const t of document.querySelectorAll('#tiles .tile')) if (!tracked0.has(t)) { tracked0.add(t); io0.observe(t); } };
new MutationObserver(track0).observe($('#tiles'), { childList: true }); track0();
const tilesEl = $('#tiles'), pausedByUs = new Set();
function syncTileAnims() {
  const vis = startVisible() && !editMode;
  for (const a of tilesEl.getAnimations({ subtree: true })) {
    if (a.effect?.getComputedTiming().iterations !== Infinity) continue;
    const t = a.effect.target?.closest?.('.tile');
    const run = vis && (!t || onScreen.has(t));
    if (!run && a.playState === 'running') { a.pause(); pausedByUs.add(a); }
    else if (run && pausedByUs.has(a)) { pausedByUs.delete(a); a.play(); }
  }
  for (const a of pausedByUs) if (!a.effect?.target?.isConnected) pausedByUs.delete(a);
}
setInterval(syncTileAnims, 500);
document.addEventListener('visibilitychange', syncTileAnims);
})();
