// Mozaic — stilul „Fluent Design” (Windows 11 / 12): comutare, iconițe Fluent, lumina Reveal.
// Stilul clasic (Metro) rămâne neatins: tot ce face fișierul ăsta e activ doar cu
// <html data-ui-style="fluent">. Alegerea stă în localStorage['ui-style'] (doar pe acest dispozitiv);
// scriptul mic din <head> (index.html) o pune pe <html> înainte de prima randare, ca să nu clipească.
(() => {
  'use strict';
  const root = document.documentElement;
  const KEY = 'ui-style';
  const style = () => (root.getAttribute('data-ui-style') === 'fluent' ? 'fluent' : 'classic');
  // „Mozaic 2.0” (.v2) are propria sticlă; Fluent nu se pune peste el
  const active = () => style() === 'fluent' && !root.classList.contains('v2');

  // ---------- Iconițe: Fluent UI System Icons în locul desenelor Metro ----------
  // P (din app.js) e dicționarul de iconițe; ic() îl citește la fiecare apel, deci e destul să
  // înlocuim intrările. Originalele se păstrează ca să revenim exact la ele în stilul clasic.
  const orig = Object.create(null);
  let swapped = false, iconsLoading = null;
  function loadIcons() {
    if (window.FLUENT_ICONS) return Promise.resolve();
    if (!iconsLoading) iconsLoading = new Promise((ok, bad) => {
      const s = document.createElement('script'); s.src = 'lib/fluent-icons.js'; s.onload = ok; s.onerror = bad; document.head.append(s);
    });
    return iconsLoading;
  }
  function swapIcons(on) {
    if (typeof P !== 'object') return;
    if (on && !swapped && window.FLUENT_ICONS) {
      for (const [k, body] of Object.entries(FLUENT_ICONS.reg)) {
        orig[k] = P[k];
        P[k] = body.replace('<g ', `<g data-k="${k}" `);
      }
      swapped = true;
    } else if (!on && swapped) {
      for (const k of Object.keys(orig)) { if (orig[k] === undefined) delete P[k]; else P[k] = orig[k]; delete orig[k]; }
      swapped = false;
    }
  }

  // Pe plăci și în lista de aplicații: varianta color (fluent-color), ca iconițele din meniul Start.
  const colorize = node => {
    if (!active() || !window.FLUENT_ICONS) return;
    const col = FLUENT_ICONS.col;
    node.querySelectorAll('.tile .face.front > svg.ic > g[data-k], .app-row .sq > svg > g[data-k]').forEach(g => {
      const k = g.dataset.k, svg = g.parentNode;
      if (!col[k]) return;
      const t = document.createElement('template'); t.innerHTML = col[k];
      const c = t.content.firstChild;
      if (!svg.classList.contains('ic')) c.classList.remove('ic');
      svg.replaceWith(c);
    });
  };
  let colorQueued = false;
  const queueColor = () => {
    if (colorQueued) return; colorQueued = true;
    queueMicrotask(() => { colorQueued = false; for (const id of ['tiles', 'applist']) { const n = document.getElementById(id); if (n) colorize(n); } });
  };
  for (const id of ['tiles', 'applist']) {
    const n = document.getElementById(id);
    if (n) new MutationObserver(queueColor).observe(n, { childList: true, subtree: true });
  }

  // redesenează ce a fost deja construit cu iconițele vechi
  function refresh() {
    try {
      const nav = { 'nv-back': 'back', 'nv-home': 'home', 'nv-tasks': 'tasks' };
      for (const [id, k] of Object.entries(nav)) { const b = document.getElementById(id); if (b && b.firstElementChild) b.innerHTML = ic(k, ''); }
      if (typeof tilesBuilt !== 'undefined' && tilesBuilt && typeof buildStart === 'function') buildStart();
    } catch (e) { console.warn('fluent: refresh', e); }
  }

  // ---------- Reveal: lumina urmează cursorul (o singură ascultare pe document) ----------
  const REVEAL = '.tile, .btn, .set-row, .app-row';
  let lit = null, px = 0, py = 0, frame = 0, dimT = 0;
  const paint = () => {
    frame = 0;
    if (!lit || !lit.isConnected) return;
    const r = lit.getBoundingClientRect();
    lit.style.setProperty('--mouse-x', (px - r.left) + 'px');
    lit.style.setProperty('--mouse-y', (py - r.top) + 'px');
  };
  const light = (el, x, y) => {
    clearTimeout(dimT);
    if (el !== lit) { if (lit) lit.classList.remove('fl-lit'); lit = el; if (el) el.classList.add('fl-lit'); }
    px = x; py = y;
    if (el && !frame) frame = requestAnimationFrame(paint);
  };
  const dim = () => { if (lit) { lit.classList.remove('fl-lit'); lit = null; } };
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !active()) return;
    const el = e.target instanceof Element ? e.target.closest(REVEAL) : null;
    light(el, e.clientX, e.clientY);
  }, { passive: true });
  document.addEventListener('pointerdown', e => {
    if (!active()) return;
    const el = e.target instanceof Element ? e.target.closest(REVEAL) : null;
    light(el, e.clientX, e.clientY);
  }, { passive: true });
  const up = e => { if (e.pointerType === 'touch') { clearTimeout(dimT); dimT = setTimeout(dim, 350); } };
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', up, { passive: true });
  document.documentElement.addEventListener('pointerleave', dim);

  // ---------- Comutarea ----------
  async function setStyle(next) {
    next = next === 'fluent' ? 'fluent' : 'classic';
    try { localStorage.setItem(KEY, next); } catch { /* mod privat: rămâne doar pentru sesiunea asta */ }
    if (next === 'fluent') {
      // cele două sticle nu se suprapun: Fluent oprește „Mozaic 2.0”
      if (typeof prefs === 'object' && prefs.v2 === true) {
        prefs.v2 = false;
        if (typeof savePrefs === 'function') savePrefs();
        if (typeof window.applyV2 === 'function') window.applyV2();
        if (typeof toast === 'function') toast('Mozaic 2.0 a fost oprit ca să meargă Fluent');
      }
      try { await loadIcons(); } catch { console.warn('fluent: iconițele nu s-au încărcat'); }
    }
    root.setAttribute('data-ui-style', next);
    swapIcons(next === 'fluent');
    dim();
    refresh();
    queueColor();
    window.dispatchEvent(new CustomEvent('ui-style', { detail: next }));
  }

  // la pornire: toate aplicațiile și-au definit iconițele (scripturile de la finalul paginii
  // rulează înainte de DOMContentLoaded), deci abia acum le înlocuim
  function init() {
    if (style() !== 'fluent') return;
    loadIcons().then(() => { swapIcons(true); refresh(); queueColor(); }).catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();

  // ---------- Cardul din Setări → aspect ----------
  function card() {
    const mk = (id, cls, name, desc, cells) => h('button', { class: `uis-card ${cls}`, 'data-v': id, 'aria-label': 'stil interfață: ' + name },
      h('span', { class: 'ck', html: '&#10003;' }),
      h('div', { class: 'uis-pv' }, ...cells.map(c => h('i', { class: c }))),
      h('div', { class: 'nm' }, name),
      h('div', { class: 'ds' }, desc));
    const cells = ['m', '', '', '', '', 'w'];
    const metro = mk('classic', 'uis-metro', 'Metro clasic', 'plăci pline, colțuri drepte, negru adânc', cells);
    const fluent = mk('fluent', 'uis-fluent', 'Fluent Design 11/12', 'Mica, acrilic, colțuri rotunjite, lumină Reveal', cells);
    const note = h('p', { class: 'uis-note' });
    const sync = () => {
      const s = style();
      metro.classList.toggle('on', s === 'classic'); fluent.classList.toggle('on', s === 'fluent');
      metro.setAttribute('aria-pressed', s === 'classic'); fluent.setAttribute('aria-pressed', s === 'fluent');
      note.textContent = s === 'fluent' && root.classList.contains('v2')
        ? 'Fluent e ales, dar „Mozaic 2.0” e pornit și are prioritate. Oprește-l ca să vezi Fluent.'
        : 'Se aplică imediat și se ține minte pe acest dispozitiv. Respectă tema deschisă/închisă și culoarea de accent.';
    };
    for (const b of [metro, fluent]) b.onclick = async () => {
      if (style() === b.dataset.v) return;
      if (typeof vibrate === 'function') vibrate();
      await setStyle(b.dataset.v); sync();
    };
    window.addEventListener('ui-style', sync);
    sync();
    return h('div', {}, h('h4', {}, 'stil interfață'), h('div', { class: 'uis', role: 'group', 'aria-label': 'stil interfață' }, metro, fluent), note);
  }

  window.MZFluent = { get style() { return style(); }, active, setStyle, card };
})();
