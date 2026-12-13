'use strict';
// Mozaic — aspect: aplică tokenurile (scris, așezare, densitate, animații) pe <html>,
// încadrează textul pe plăci (MZFit: numere care se micșorează, rânduri care se reduc, nimic peste etichetă),
// textul complet la apăsare lungă, contrast AA pentru culorile plăcilor și secțiunea din Setări → aspect.
(() => {
const root = document.documentElement;
const FONTS = [['metro', 'Metro', 'Selawik', 'var(--f-metro)'], ['modern', 'Modern', 'Inter', 'var(--f-modern)'], ['rotunjit', 'Rotunjit', 'Nunito', 'var(--f-rotunjit)'], ['clasic', 'Clasic', 'Source Serif', 'var(--f-clasic)'], ['mono', 'Mono', 'JetBrains Mono', 'var(--f-mono)']];
const TEXT = [['mic', 'mic'], ['normal', 'normal'], ['mare', 'mare'], ['foarte-mare', 'foarte mare']];
const DENS = [['compact', 'compact'], ['normal', 'normal'], ['aerisit', 'aerisit']];
const LAYOUT = [['metro', 'Metro', 'jos-stânga, titluri mari și subțiri'], ['centrat', 'Centrat', 'totul la mijloc'], ['editorial', 'Editorial', 'titlul sus, detaliile jos']];
const ANIM = [['complete', 'complete'], ['reduse', 'reduse'], ['oprite', 'oprite']];

// ---------- nivelul animațiilor: ales sau automat (redus dacă sistemul cere mișcare redusă sau dispozitivul e lent) ----------
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
// „automat” = complete: telefonul era socotit lent (≤ 4 nuclee raportate, cadre pierdute) și plăcile rămâneau fără viață;
// fluiditatea o dă modul „întâi fluiditatea”, nu oprirea animațiilor. Doar sistemul (mișcare redusă) mai coboară nivelul.
const slow = false;
try { localStorage.removeItem('mz-lent'); } catch { /* nu contează */ }
const animAuto = () => (mqReduce.matches ? 'reduse' : 'complete');
const animLevel = () => (ANIM.some(a => a[0] === prefs.animatii) ? prefs.animatii : animAuto());
// dispozitiv lent descoperit pe parcurs (cadre pierdute în mod repetat) → automat devine „reduse”
function markSlow() { /* nu mai reduce animațiile singur (vezi animAuto) */ }

function apply() {
  root.dataset.font = FONTS.some(f => f[0] === prefs.scrisFont) ? prefs.scrisFont : (root.getAttribute('data-ui-style') === 'fluent' && !prefs.scrisFont ? '' : 'metro');
  if (!root.dataset.font) delete root.dataset.font;
  root.dataset.text = TEXT.some(t => t[0] === prefs.scrisMarime) ? prefs.scrisMarime : 'normal';
  root.dataset.dens = DENS.some(t => t[0] === prefs.densitate) ? prefs.densitate : 'normal';
  root.dataset.asezare = LAYOUT.some(t => t[0] === prefs.asezare) ? prefs.asezare : 'metro';
  root.dataset.titluri = prefs.titluriMici === false ? 'normale' : 'mici';
  root.dataset.anim = animLevel();
  if (prefs.perf === false) delete root.dataset.perf; else root.dataset.perf = '1';   // fluiditate întâi (implicit)
  document.querySelectorAll('#tiles .tile').forEach(aaTile);
  queueAll();
  window.dispatchEvent(new CustomEvent('mz-aspect'));
}
mqReduce.addEventListener?.('change', apply);

// ---------- contrast AA: culoarea plăcii se închide cât trebuie ca textul alb să aibă 4,5:1 ----------
const cvs = document.createElement('canvas').getContext('2d');
function rgbOf(c) { cvs.fillStyle = '#000'; cvs.fillStyle = c; const s = cvs.fillStyle; if (s[0] === '#') return [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const m = s.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; }
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrastW = rgb => 1.05 / (lum(rgb) + 0.05);
const aaCache = new Map();
function aa(c) {
  if (aaCache.has(c)) return aaCache.get(c);
  let rgb = rgbOf(c), k = 0;
  while (contrastW(rgb) < 4.5 && k < 40) { rgb = rgb.map(v => v * 0.95); k++; }
  const out = k ? '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('') : c;
  aaCache.set(c, out); return out;
}
function aaTile(tile) {
  const app = APPS[tile.dataset.id];
  const base = app?.color || prefs.accent || '#1ba1e2';
  tile.style.setProperty('--tc', aa(base));
}
window.MZaa = aa;

// ---------- MZFit: încadrarea pe plăci ----------
const CLAMP = '.mid, .small, .wg-t, .wg-k, .clip, .t-txt';
const NUM = '.big, .wg-v, [data-fitme], .mz-word';
const minFs = () => parseFloat(getComputedStyle(root).getPropertyValue('--t-min')) || 11;
function reset(face) {
  for (const e of face.querySelectorAll('[data-fit]')) { delete e.dataset.fit; e.style.removeProperty('--fit'); }
  for (const e of face.querySelectorAll('[data-cl]')) { delete e.dataset.cl; e.style.removeProperty('--fcl'); }
  for (const e of face.querySelectorAll('.mz-gone')) e.classList.remove('mz-gone');
  for (const e of face.querySelectorAll('[data-ell]')) delete e.dataset.ell;
  if (face.dataset.fz) { delete face.dataset.fz; face.style.removeProperty('--fz'); }
  for (const e of face.querySelectorAll('[data-mxh]')) { delete e.dataset.mxh; e.style.removeProperty('--mxh'); }
  if (face.dataset.lzx) { delete face.dataset.lzx; face.style.removeProperty('--lzx'); }
  for (const e of face.querySelectorAll('[data-lzb]')) { delete e.dataset.lzb; e.style.removeProperty('--lzb'); }
  for (const e of face.querySelectorAll('[data-lzp]')) { delete e.dataset.lzp; e.style.removeProperty('--lzp'); }
}
const hasText = el => { for (const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); w.nextNode();) if (w.currentNode.nodeValue.trim() && !w.currentNode.parentElement.closest('svg')) return true; return false; };
// blocurile poziționate absolut nu au voie să intre în zona etichetei
function guardLabel(face, extra = 0) {
  const tile = face.closest('.tile'), lbl = tile?.querySelector(':scope > .lbl');
  if (!tile || !lbl || getComputedStyle(lbl).display === 'none' || !lbl.textContent.trim()) return;
  const T = tile.getBoundingClientRect(), Lr = lbl.getBoundingClientRect();
  const limit = Lr.top - 2 - extra;   // conținutul se oprește deasupra etichetei
  if (extra) { const z = face.getBoundingClientRect().height / (face.offsetHeight || 1); face.dataset.lzx = '1'; face.style.setProperty('--lzx', extra / (z || 1) + 'px'); }
  for (const el of face.querySelectorAll('*')) {
    if (el.closest('svg') || !el.offsetParent) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== 'absolute') continue;
    if (el.matches('.photo, canvas') || !hasText(el)) continue;
    const r = el.getBoundingClientRect(), z = r.height / (el.offsetHeight || r.height || 1);
    if (r.top - T.top < 6 && r.height > T.height * 0.6) {   // cutie pe toată placa: jos cel puțin cât zona etichetei
      const want = (r.bottom - limit) / z;
      if (parseFloat(cs.paddingBottom) < want) { el.dataset.lzp = '1'; el.style.setProperty('--lzp', want + 'px'); }
    } else if (r.bottom > limit && cs.bottom !== 'auto' && (r.bottom - limit) < T.height * 0.5) {   // ancorată jos: urcă
      const cb = (el.offsetParent || face).getBoundingClientRect();   // poziția de acum, măsurată (nu din stil)
      el.dataset.lzb = '1'; el.style.setProperty('--lzb', ((cb.bottom - r.bottom) + (r.bottom - limit)) / z + 'px');
    }
  }
}
// un text limitat la N rânduri nu are voie să fie mai înalt de N rânduri (întins de flex ar arăta bucăți din rândul următor)
function capLines(face) {
  for (const e of face.querySelectorAll('*')) {
    if (e.closest('svg') || !e.offsetHeight) continue;
    const n = clampOf(e); if (n >= 99) continue;
    const cs = getComputedStyle(e), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    if (e.clientHeight > n * lh + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 1) { e.dataset.mxh = '1'; e.style.setProperty('--mxh', (n * lh + parseFloat(cs.paddingTop)) + 'px'); }
  }
}
// textele pe un rând care nu încap primesc „…”
function ellipsize(face) {
  for (const el of face.querySelectorAll('*')) {
    if (el.closest('svg') || el.matches(NUM) || !el.offsetWidth) continue;
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).whiteSpace.startsWith('nowrap') && [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) el.dataset.ell = '1';
  }
}
function shrink(n, ratio, min) {
  const fs = parseFloat(getComputedStyle(n).fontSize) || 16;
  const nf = Math.max(min, Math.floor(fs * ratio * 0.97 * 10) / 10);
  if (nf >= fs) return false;
  n.dataset.fit = '1'; n.style.setProperty('--fit', nf + 'px'); return true;
}
// numerele mari încap pe lățime (cel mai apropiat strămoș care se revarsă dă raportul)
function fitWidth(face) {
  const min = Math.max(minFs(), 14);
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const n of face.querySelectorAll(NUM)) {
      if (!n.offsetWidth) continue;
      let ratio = n.scrollWidth > n.clientWidth + 1 ? n.clientWidth / n.scrollWidth : 1;
      for (let a = n.parentElement; a && a !== face.parentElement; a = a.parentElement) {
        if (a.scrollWidth > a.clientWidth + 1 && a.clientWidth > 0) ratio = Math.min(ratio, a.clientWidth / a.scrollWidth);
      }
      if (ratio < 0.995 && shrink(n, ratio, min)) changed = true;
    }
    if (!changed) break;
  }
}
const innerRect = el => {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el), z = r.width / (el.offsetWidth || r.width || 1);
  return { top: r.top + parseFloat(cs.paddingTop) * z, bottom: r.bottom - parseFloat(cs.paddingBottom) * z, left: r.left + parseFloat(cs.paddingLeft) * z, right: r.right - parseFloat(cs.paddingRight) * z };
};
function overflowY(box) {
  const ir = innerRect(box);
  let top = Infinity, bottom = -Infinity;
  for (const c of box.children) {
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none') continue;
    const r = c.getBoundingClientRect(); if (!r.height) continue;
    top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
    if (c.scrollHeight > c.clientHeight + 2 && cs.overflowY !== 'visible' && !c.matches(CLAMP) && !c.matches('.wg-tk')) bottom = Math.max(bottom, r.top + c.scrollHeight * (r.height / (c.clientHeight || 1)));
  }
  if (top === Infinity) return 0;
  return Math.max(0, ir.top - top) + Math.max(0, bottom - ir.bottom);
}
const lines = el => { const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.25; return Math.round(el.scrollHeight / lh); };
const clampOf = el => { const v = parseInt(getComputedStyle(el).webkitLineClamp); return isNaN(v) ? 99 : v; };
function fitHeight(box) {
  for (let it = 0; it < 14 && overflowY(box) > 1; it++) {
    // 1. un rând mai puțin la textul cel mai lung
    const cands = [...box.querySelectorAll('*')].filter(e => !e.closest('svg') && e.offsetHeight && clampOf(e) > 1 && clampOf(e) < 99 && lines(e) > 1);
    if (cands.length) {
      const e = cands.sort((a, b) => lines(b) - lines(a))[0];
      const n = Math.min(clampOf(e), lines(e)) - 1;
      e.dataset.cl = '1'; e.style.setProperty('--fcl', Math.max(1, n)); continue;
    }
    // 2. numerele mari mai mici
    const nums = [...box.querySelectorAll(NUM)].filter(e => e.offsetHeight && parseFloat(getComputedStyle(e).fontSize) > Math.max(minFs(), 18));
    if (nums.length) { const r = Math.max(0.7, 1 - overflowY(box) / (box.clientHeight || 100)); let ch = false; for (const n of nums) ch = shrink(n, r, Math.max(minFs(), 18)) || ch; if (ch) continue; }
    // 3. ascunde detaliile de la coadă (nu primul text)
    const smalls = [...box.querySelectorAll('.small, .wg-k, small')].filter(e => e.offsetHeight && !e.classList.contains('mz-gone'));
    const texts = box.querySelectorAll(CLAMP + ', ' + NUM).length;
    if (smalls.length && texts > 1) { smalls[smalls.length - 1].classList.add('mz-gone'); continue; }
    break;
  }
}
// ce text vizibil iese din placă sau intră peste etichetă (rândurile ascunse de line-clamp nu contează)
function violates(face, cuts = true) {
  const tile = face.closest('.tile'); if (!tile) return 0;
  const T = tile.getBoundingClientRect(), lbl = tile.querySelector(':scope > .lbl');
  const Lr = lbl && lbl.offsetWidth && lbl.textContent.trim() ? lbl.getBoundingClientRect() : null;
  const bdg = tile.querySelector(':scope > .badge'), Br = bdg && bdg.textContent.trim() && bdg.offsetWidth ? bdg.getBoundingClientRect() : null;
  const range = document.createRange(); let worst = 0;
  for (const w = document.createTreeWalker(face, NodeFilter.SHOW_TEXT); w.nextNode();) {
    const n = w.currentNode, el = n.parentElement;
    if (!n.nodeValue.trim() || !el || el.closest('svg, .mz-gone, .wg-tk') || !el.offsetWidth) continue;
    let clip = null;
    for (let e = el; e && e !== face; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const r = e.getBoundingClientRect(); clip = clip ? { left: Math.max(clip.left, r.left), top: Math.max(clip.top, r.top), right: Math.min(clip.right, r.right), bottom: Math.min(clip.bottom, r.bottom) } : r; } }
    const lh = parseFloat(getComputedStyle(el).lineHeight) * (el.getBoundingClientRect().height / (el.offsetHeight || 1) || 1);   // în pixeli de ecran
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const ex = lh && r.height > lh ? (r.height - lh) / 2 : 0;
      let v = { left: r.left, right: r.right, top: r.top + ex, bottom: r.bottom - ex };
      if (clip) v = { left: Math.max(v.left, clip.left), right: Math.min(v.right, clip.right), top: Math.max(v.top, clip.top), bottom: Math.min(v.bottom, clip.bottom) };
      if (v.right - v.left < 1 || v.bottom - v.top < 1) continue;
      const cut = Math.max((r.top + ex) - v.top < -1.5 ? v.top - (r.top + ex) : 0, v.bottom < r.bottom - ex - 1.5 ? (r.bottom - ex) - v.bottom : 0);   // rând tăiat pe jumătate
      const out = Math.max(cuts ? cut : 0,T.left - v.left, v.right - T.right, T.top - v.top, v.bottom - T.bottom, Lr && v.right > Lr.left && v.left < Lr.right ? v.bottom - Lr.top + 1 : 0, Br && v.right > Br.left && v.left < Br.right ? v.bottom - Br.top + 1 : 0);
      if (out > 1) worst = Math.max(worst, out);
    }
  }
  return worst;
}
// ultima treaptă: conținutul plăcii se micșorează proporțional, cât să încapă (nu sub mărimea normală a textului)
function scaleFace(face) {
  const ts = parseFloat(getComputedStyle(root).getPropertyValue('--ts')) || 1;
  const zMin = Math.min(0.92, Math.max(0.62, 1 / ts - 0.08));
  for (let z = 0.92; z >= zMin - 0.001 && violates(face); z -= 0.07) {
    face.dataset.fz = '1'; face.style.setProperty('--fz', z.toFixed(3));
    guardLabel(face);   // micșorat, zona etichetei se recalculează din geometria reală
  }
}
function fitFace(face) {
  reset(face);
  // un singur cuvânt pe un rând (ex. „podcasturi” pe placa mică): se micșorează ca un număr, nu se taie
  for (const e of face.querySelectorAll('.mid, .wg-t')) e.classList.toggle('mz-word', !/\s/.test(e.textContent.trim()) && e.textContent.trim().length > 3);
  face.classList.toggle('mz-txt', !!face.querySelector(':scope > :is(.big, .mid, .small)'));
  if (!face.isConnected || !face.offsetWidth) return;
  fitWidth(face);
  // zona etichetei: întâi ce cere stilul; dacă tot se suprapune (conținut ancorat jos), zona crește cu exact cât trebuie
  let extra = 0;
  for (let k = 0; k < 3; k++) {
    guardLabel(face, extra);
    for (const b of [face, ...[...face.querySelectorAll('*')].filter(e => e.children.length > 1 && getComputedStyle(e).position === 'absolute' && hasText(e))]) fitHeight(b);
    const v = violates(face, false); if (v <= 1) break;   // doar suprapunerile cu eticheta mută zona
    extra += v + 1;
  }
  capLines(face);
  ellipsize(face);
  scaleFace(face);
}
function fit(tile) {
  if (!tile?.isConnected) return;
  for (const f of tile.querySelectorAll(':scope > .roll > .face')) fitFace(f);
}
// când se schimbă conținutul unei plăci: o încadrare pe cadru, doar pentru plăcile atinse
const pending = new Set(); let raf = 0;
function queue(tile) { if (!tile) return; pending.add(tile); if (!raf) raf = requestAnimationFrame(run); }
function run() { raf = 0; const ts = [...pending]; pending.clear(); for (const t of ts) { try { fit(t); } catch { /* placa rămâne cum era */ } } }
function queueAll() { document.querySelectorAll('#tiles .tile').forEach(queue); }
let mo = null;
function watch() {
  const box = document.getElementById('tiles'); if (!box || mo) return;
  mo = new MutationObserver(recs => {
    for (const r of recs) {
      const n = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (n?.closest?.('.mz-odo')) continue;
      if (n === box) { for (const a of r.addedNodes) if (a.classList?.contains('tile')) { aaTile(a); queue(a); } continue; }
      queue(n?.closest?.('.tile'));
    }
  });
  mo.observe(box, { childList: true, subtree: true, characterData: true });
  queueAll();
}
document.fonts?.addEventListener?.('loadingdone', queueAll);
addEventListener('resize', () => { clearTimeout(watch.t); watch.t = setTimeout(queueAll, 150); });

// ---------- textul complet la apăsare lungă pe un text tăiat ----------
function truncated(el) {
  return el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2 || el.dataset.fit || el.dataset.cl;
}
function full(tile, e) {
  const face = tile.querySelector(tile.classList.contains('flip') ? '.face.back' : '.face.front');
  let hit = null;
  for (let el = e?.target; el && el !== tile; el = el.parentElement) if (el.nodeType === 1 && el.matches(CLAMP + ', ' + NUM) && truncated(el)) { hit = el; break; }
  const lbl = tile.querySelector('.lbl');
  if (!hit && !(e?.target?.closest?.('.lbl') && truncated(lbl))) return false;
  showFull(tile, face, lbl);
  return true;
}
function showFull(tile, face, lbl) {
  document.querySelector('.mz-full')?.remove();
  const parts = [];
  const seen = new Set();
  for (const el of face.querySelectorAll(CLAMP + ', ' + NUM + ', p, .hi')) {
    const t = el.textContent.trim(); if (!t || seen.has(t) || [...seen].some(s => s.includes(t))) continue;
    seen.add(t); parts.push(t);
  }
  const box = h('div', { class: 'mz-full', role: 'dialog', lang: 'ro' }, h('div', { class: 'k' }, lbl?.textContent || ''), ...parts.map(t => h('p', {}, t)));
  const dev = document.getElementById('device'), r = tile.getBoundingClientRect(), d = dev.getBoundingClientRect();
  dev.append(box);
  const below = r.bottom + 8 + box.offsetHeight < d.bottom - 60;
  box.style.top = (below ? r.bottom - d.top + 8 : Math.max(30, r.top - d.top - 8 - box.offsetHeight)) + 'px';
  vibrate?.(10);
  const close = ev => { if (ev && box.contains(ev.target)) return; box.remove(); removeEventListener('pointerdown', close, true); };
  setTimeout(() => addEventListener('pointerdown', close, true), 50);
}

// ---------- Setări → aspect: scris, așezare text, animații, cu previzualizare live ----------
function seg(items, get, set, extra) {
  const box = h('div', { class: 'mz-seg' });
  const draw = () => { for (const b of box.children) b.classList.toggle('on', b.dataset.k === get()); };
  for (const [k, name, hint, ff] of items) {
    const b = h('button', { 'data-k': k, title: hint || '', onclick: () => { set(k); draw(); } }, name);
    if (extra) extra(b, k, ff);
    box.append(b);
  }
  draw(); return box;
}
function preview() {
  const mk = (size, color, kids, lbl) => h('div', { class: 'tile f3d ' + size, style: { '--tc': aa(color) } },
    h('div', { class: 'roll' }, h('div', { class: 'face front mz-txt' }, ...kids)), h('div', { class: 'lbl' }, lbl));
  const box = h('div', { class: 'mz-prev', 'aria-hidden': 'true', lang: 'ro' },
    mk('m', '#1ba1e2', [h('div', { class: 'small' }, 'astăzi'), h('div', { class: 'big' }, '21°'), h('div', { class: 'mid' }, 'parțial noros, vânt slab')], 'Vremea'),
    mk('m', '#e51400', [h('div', { class: 'small' }, 'Știri'), h('div', { class: 'mid' }, 'Un titlu lung de știre care trebuie să încapă frumos')], 'Știri'),
    mk('w', '#008a00', [h('div', { class: 'small' }, 'calitatea aerului'), h('div', { class: 'big' }, '142'), h('div', { class: 'mid' }, 'extrem de slab')], 'Aer'));
  setTimeout(() => box.querySelectorAll('.tile').forEach(fit), 50);
  addEventListener('mz-aspect', () => box.isConnected && setTimeout(() => box.querySelectorAll('.tile').forEach(fit), 30));
  return box;
}
function section(sec) {
  const S = (k, v) => { prefs[k] = v; savePrefs(); if (k === 'densitate') layout(); };
  const lvl = h('div', { class: 'mz-prev-t' });
  const drawLvl = () => { lvl.textContent = prefs.animatii ? '' : `automat: ${animAuto()}${mqReduce.matches ? ' (sistemul cere mișcare redusă)' : slow ? ' (dispozitiv lent)' : ''}`; };
  drawLvl();
  return h('div', { lang: 'ro' },
    sec('scris'),
    preview(),
    h('div', { class: 'mz-prev-t' }, 'font'),
    seg(FONTS.map(f => [f[0], f[1], f[2], f[3]]), () => root.dataset.font || 'metro', k => S('scrisFont', k), (b, k, ff) => { b.dataset.f = k; b.style.setProperty('--ff', ff); }),
    h('div', { class: 'mz-prev-t' }, 'mărime text'),
    seg(TEXT, () => root.dataset.text, k => S('scrisMarime', k)),
    h('div', { class: 'mz-prev-t' }, 'titluri'),
    seg([['mici', 'litere mici (Metro)'], ['normale', 'normale']], () => root.dataset.titluri, k => S('titluriMici', k === 'mici')),
    sec('așezare text'),
    seg(LAYOUT, () => root.dataset.asezare, k => S('asezare', k)),
    h('div', { class: 'mz-prev-t' }, 'densitate'),
    seg(DENS, () => root.dataset.dens, k => S('densitate', k)),
    sec('fluiditate'),
    seg([['1', 'întâi fluiditatea'], ['0', 'toate efectele']], () => prefs.perf === false ? '0' : '1', k => S('perf', k === '1')),
    h('div', { class: 'mz-prev-t' }, 'fără blur, fundal fix: mult mai fluid pe telefon (Fluent, Mozaic 2.0 și 3.0)'),
    sec('animații'),
    seg(ANIM, () => prefs.animatii || '', k => { S('animatii', k); drawLvl(); }),
    h('button', { class: 'btn', style: { marginBottom: '6px' }, onclick: () => { delete prefs.animatii; savePrefs(); drawLvl(); toast('animații: automat (' + animAuto() + ')'); } }, 'automat'),
    lvl);
}

window.MZFit = { fit, queue, queueAll, full };
window.MZAspect = { apply, section, animLevel, markSlow, aa, FONTS };
apply();
if (document.getElementById('tiles')) watch(); else addEventListener('DOMContentLoaded', watch);
})();
