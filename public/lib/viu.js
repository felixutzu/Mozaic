'use strict';
// Mozaic clasic, mai viu: buton sus pentru toate aplicațiile, plăci care se întorc mai des,
// o rază de lumină care trece peste plăci, lista de aplicații care intră în cascadă.
(() => {
const root = document.documentElement;
const v1 = () => !root.classList.contains('v2');

// buton sus: toate aplicațiile
const top = h('button', { id: 'top-apps', 'aria-label': 'toate aplicațiile', onclick: () => { vibrate(); $('#home').scrollTo({ left: $('#home').clientWidth, behavior: 'smooth' }); } },
  h('span', {}, 'aplicații'), h('i', { html: ic('fwd', '') }));
$('#start').prepend(top);

// rotirea plăcilor: lib/miscare.js
// rază de lumină peste o placă la întâmplare (doar cu animații complete, rar)
setInterval(() => {
  if (!unlocked || current || document.hidden || document.documentElement.dataset.anim !== 'complete' || Math.random() < .6) return;
  const vis = [...document.querySelectorAll('#tiles .tile')].filter(t => { const r = t.getBoundingClientRect(); return r.top > 30 && r.bottom < innerHeight - 50 && t.offsetParent; });
  const t = vis[Math.floor(Math.random() * vis.length)]; if (!t) return;
  const sh = h('span', { class: 'shine' }); t.append(sh);
  setTimeout(() => sh.remove(), 1300);
}, 1800);

// lista de aplicații intră în cascadă
let listShown = false;
$('#home').addEventListener('scroll', () => {
  const on = $('#home').scrollLeft > $('#home').clientWidth * .5;
  if (on && !listShown) {
    const els = [...document.querySelectorAll('#applist > *')].filter(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }).slice(0, 18);
    els.forEach((e, i) => e.animate([{ transform: 'translateX(60px) rotateY(-30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 30, easing: 'cubic-bezier(.2,1,.3,1)', fill: 'backwards' }));
  }
  listShown = on;
}, { passive: true });

// conținutul care nu încape nu mai alunecă sub bara de jos: devine derulabil
// pe ecran mare: aplicațiile cu hărți/imagini mari ocupă tot ecranul, cele mici stau într-o coloană îngustă
const WIDE = new Set(['browser', 'harta', 'radar', 'meteoradar', 'glob', 'desen', 'terminal', 'camera', 'tv', 'galerie', 'cer', 'pian', 'beat', 'centru', 'cutremure', 'arcade', 'foto', 'cod', 'wikiro']);
const NARROW = new Set(['calculator', 'sudoku', 'cuvant', 'quiz', 'reportofon', 'laborator', 'ceas', 'buzunar']);
function fitApp(el) {
  for (const c of el.children) {
    if (c.classList.contains('appbar') || c.classList.contains('app-head')) continue;
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'contents') continue;
    if ((cs.overflowY === 'visible' || cs.overflowY === 'hidden') && c.scrollHeight > c.clientHeight + 4 && c.clientHeight > 80) {
      c.style.overflowY = 'auto'; c.style.minHeight = '0';
    }
  }
}
const _openFit = openApp;
openApp = function (id) {
  const r = _openFit.apply(this, arguments);
  const x0 = running.get(id); if (x0) x0.el.dataset.w = WIDE.has(id) ? 'full' : NARROW.has(id) ? 'narrow' : 'win';
  setTimeout(() => { const x = running.get(id); if (x) fitApp(x.el); }, 900);
  return r;
};
addEventListener('resize', () => { if (current) setTimeout(() => fitApp(current.el), 300); });

// la apăsare, placa se adâncește și revine elastic
document.addEventListener('pointerup', e => {
  const t = e.target.closest?.('#tiles .tile'); if (!t || editMode) return;
  t.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
}, true);
})();

// ---------- ecran mare: mai multe coloane de plăci + scurtături de tastatură ----------
(() => {
  const root = document.documentElement;
  const _lay = layout;
  layout = function () {
    _lay.apply(this, arguments);
    const w = $('#device').clientWidth;
    if (w >= 900 && !root.classList.contains('v2')) {
      const pad = w >= 1600 ? 160 : 112, gap = 10;
      let base = Math.round((w - pad) / 132); base = Math.max(6, Math.min(12, base)); if (base % 2) base--;
      const cols = Math.min(24, denseCols(base));
      const uBase = Math.min(140, Math.floor((w - pad - (base - 1) * gap) / base));
      setGrid(cols, Math.min(uBase, Math.floor((w - pad - (cols - 1) * gap) / cols)), uBase, gap);
      root.style.setProperty('--cols', cols);
    } else if (w >= 600 && !root.classList.contains('v2')) {     // tabletă / fereastră pe jumătate de ecran: 6 coloane pe toată lățimea
      const pad = 48, gap = 8, cols = denseCols(6);
      setGrid(cols, Math.floor((w - pad - (cols - 1) * gap) / cols), Math.floor((w - pad - 5 * gap) / 6), gap);
      root.style.setProperty('--cols', cols);
    }
  };
  layout();
  // în timp real, când se trage de fereastra browserului (ascultătorul din app.js ține varianta veche a lui layout)
  let rz = 0;
  const onResize = () => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => {
      layout();
      const home = $('#home');
      if (home) { const page = home.scrollLeft > home.clientWidth * 0.5 ? 1 : 0; home.style.scrollSnapType = 'none'; home.scrollLeft = page * home.clientWidth; home.style.scrollSnapType = ''; }
    });
  };
  addEventListener('resize', onResize);
  if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe($('#device'));
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === 'Escape' && unlocked) { e.preventDefault(); $('#nv-back').onclick(); return; }
    if (typing || !current || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const box = current.el.querySelector('.pv-pages'); if (!box || !box.go) return;
      const i = Math.round(box.scrollLeft / box.clientWidth) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < box.children.length) { e.preventDefault(); box.go(i); }
    }
  });
})();
