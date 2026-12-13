'use strict';
// Mozaic 3.0 — interfață spațială condusă de gesturi.
//  • Insula: o pastilă neagră sus care se transformă (muzică, mesaje, vreme), în locul notificărilor.
//  • Aplicațiile cresc din placa atinsă și se strâng înapoi în ea la închidere.
//  • Fără butoane jos: bara de gesturi (sus = acasă, sus și ține = teanc de aplicații, stânga/dreapta = comută),
//    margine stângă = înapoi.
//  • Galaxia: toate aplicațiile pe o sferă 3D care se rotește; scrii și sfera se întoarce la aplicație.
//  • Plăcile vin din adâncime la derulare (tambur 3D).
(() => {
const root = document.documentElement;
const dev = $('#device');
const isV3 = () => prefs.v2 === true && prefs.ui === 3;
const bara = () => isV3() && prefs.v3bara !== false;
const insula = () => ['sus', 'stanga', 'jos', 'ascunsa'].includes(prefs.v3insula) ? prefs.v3insula : 'jos';
// gest care începe lângă marginea ecranului = al telefonului, nu al nostru (când e bara de butoane)
const laMargine = e => bara() && (e.clientX < 24 || e.clientX > innerWidth - 24 || e.clientY > innerHeight - 24);
function applyV3() {
  root.classList.toggle('v3', isV3());
  root.classList.toggle('v3bara', bara());
  for (const k of ['sus', 'stanga', 'jos', 'ascunsa']) root.classList.toggle('v3i-' + k, isV3() && insula() === k);
}
applyV3();
const _sp = savePrefs; savePrefs = function () { _sp.apply(this, arguments); applyV3(); };
const springy = 'cubic-bezier(.2,1.25,.3,1)';
const smooth = 'cubic-bezier(.2,.9,.1,1)';

// =====================================================================
// 1. Aplicația crește din placă / se strânge în placă
// =====================================================================
let srcEl = null, srcT = 0;
document.addEventListener('pointerdown', e => {
  const s = e.target.closest?.('.tile, .app-row, .orb-ic, .item, .sw-card, [data-morph]');
  if (s) { srcEl = s; srcT = Date.now(); }
}, true);
const colorOf = el => { const c = getComputedStyle(el).backgroundColor; return c && c !== 'rgba(0, 0, 0, 0)' ? c : getComputedStyle(root).getPropertyValue('--accent'); };
function rectIn(el) {
  const a = $('#apps').getBoundingClientRect(), r = el.getBoundingClientRect();
  return { l: r.left - a.left, t: r.top - a.top, r: a.right - r.right, b: a.bottom - r.bottom, w: r.width, h: r.height };
}
const clipOf = (q, rad) => `inset(${q.t}px ${q.r}px ${q.b}px ${q.l}px round ${rad}px)`;
function grow(el, from, color) {
  const q = rectIn(from);
  el.getAnimations().forEach(a => a.cancel());
  el.animate([{ clipPath: clipOf(q, 14) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 560, easing: smooth });
  const veil = h('div', { class: 'v3-veil', style: { background: color } });
  if (from.classList.contains('tile') || from.classList.contains('orb-ic')) {
    const ic = from.querySelector('svg');
    if (ic) veil.append(ic.cloneNode(true));
  }
  el.append(veil);
  veil.animate([{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => veil.remove();
  [...el.children].forEach((c, i) => c.classList.contains('v3-veil') || c.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 120 + i * 30, easing: smooth, fill: 'backwards' }));
}
function targetFor(r) {
  if (!r) return null;
  const id = [...running.entries()].find(([, v]) => v === r)?.[0];
  const t = id && document.querySelector(`#tiles .tile[data-id="${id}"]`);
  if (t && !$('#home').classList.contains('hidden')) {
    const b = t.getBoundingClientRect();
    if (b.bottom > 40 && b.top < innerHeight - 40) return t;
  }
  return null;
}
const _ato = animateTilesOut;
animateTilesOut = function (done) { if (isV3()) return done(); return _ato.apply(this, arguments); };
const _open = openApp;
openApp = function (id, arg) {
  const wasCurrent = current;
  const from = isV3() && srcEl && Date.now() - srcT < 900 && srcEl.isConnected ? srcEl : null;
  const fromColor = from && (from.classList.contains('orb-ic') ? from.style.getPropertyValue('--c') || colorOf(from) : colorOf(from));
  srcEl = null;
  if (orbOpen) closeOrb(true);
  if (swOpen && !swOpening) closeSwitcher(null, true);
  const res = _open.apply(this, arguments);
  if (isV3()) {
    const r = running.get(id);
    if (r && r !== wasCurrent) {
      r.el.classList.remove('in');
      if (from) grow(r.el, from, fromColor);
      else r.el.animate([{ transform: 'translateY(30px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: smooth });
    }
  }
  return res;
};
const _hide = hideApp;
hideApp = function (r, instant) {
  if (!isV3() || instant || swOpen) return _hide.apply(this, arguments);
  const el = r.el, to = targetFor(r);
  r.app.hide?.(r.el, r.state);
  el.getAnimations().forEach(a => a.cancel());
  let a;
  if (to) {
    const q = rectIn(to);
    const veil = h('div', { class: 'v3-veil', style: { background: colorOf(to), opacity: 0 } });
    el.append(veil);
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
    a = el.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: clipOf(q, 14) }], { duration: 380, easing: smooth });
    a.onfinish = () => { veil.remove(); el.classList.add('hidden-app'); to.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 500, easing: springy }); };
  } else {
    a = el.animate([{ transform: 'none', opacity: 1, borderRadius: '0px' }, { transform: 'translateY(40%) scale(.5)', opacity: 0, borderRadius: '40px' }], { duration: 340, easing: 'cubic-bezier(.4,0,.8,.4)' });
    a.onfinish = () => el.classList.add('hidden-app');
  }
};

// =====================================================================
// 2. Bara de gesturi + marginea „înapoi”
// =====================================================================
const bar = h('div', { id: 'v3bar' }, h('i'));
const edge = h('div', { id: 'v3edge' });
const bub = h('div', { id: 'v3back', html: ic('back', '') });
dev.append(bar, edge, bub);
const goBack = () => $('#nv-back').onclick();
const order = () => [...running.keys()];
(() => {
  let s = null;
  bar.addEventListener('pointerdown', e => {
    if (laMargine(e)) return;
    bar.setPointerCapture(e.pointerId);
    s = { x: e.clientX, y: e.clientY, t: performance.now(), held: 0, moved: false, el: current?.el, lp: setTimeout(() => { if (s && !s.moved) { s.done = true; vibrate(20); window.openCmd?.(); } }, 550) };
    bar.classList.add('on');
  });
  bar.addEventListener('pointermove', e => {
    if (!s || s.done) return;
    const dx = e.clientX - s.x, dy = s.y - e.clientY;
    if (Math.abs(dx) > 8 || dy > 8) { s.moved = true; clearTimeout(s.lp); }
    s.dx = dx; s.dy = dy;
    if (dy > 20 && Math.abs(dy) > Math.abs(dx)) {
      const k = Math.min(1, dy / 420);
      if (s.el) { s.el.style.transform = `translateY(${-dy * .35}px) scale(${1 - k * .42})`; s.el.style.borderRadius = 20 + k * 20 + 'px'; s.el.style.transition = 'none'; }
      // ține degetul nemișcat sus → teancul de aplicații
      clearTimeout(s.hold);
      if (dy > 90) s.hold = setTimeout(() => { if (s && !s.done) { s.done = true; vibrate(14); openSwitcher(s.el); } }, 260);
    } else if (Math.abs(dx) > 20 && s.el) {
      s.el.style.transition = 'none'; s.el.style.transform = `translateX(${dx * .5}px) scale(${1 - Math.min(.1, Math.abs(dx) / 1500)})`;
    }
  });
  const end = () => {
    if (!s) return;
    const S = s; s = null; clearTimeout(S.lp); clearTimeout(S.hold); bar.classList.remove('on');
    if (S.done) return;
    const reset = () => { if (S.el) { S.el.style.transition = 'transform .45s ' + springy + ', border-radius .3s'; S.el.style.transform = ''; S.el.style.borderRadius = ''; setTimeout(() => { S.el.style.transition = ''; }, 460); } };
    if (!S.moved) { reset(); return home(); }
    if ((S.dy || 0) > 60) { if (S.el) { S.el.style.transition = ''; S.el.style.transform = ''; S.el.style.borderRadius = ''; } return home(); }
    if (Math.abs(S.dx || 0) > 70 && running.size > 1 && current) {
      const ids = order(), i = ids.indexOf([...running.entries()].find(([, v]) => v === current)?.[0]);
      const next = ids[(i + (S.dx < 0 ? 1 : -1) + ids.length) % ids.length];
      reset(); srcEl = null; openApp(next); return;
    }
    reset();
  };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  function home() {
    if (orbOpen) return closeOrb();
    if (!current && !$('#layers').children.length) return openOrb();     // acasă, gestul în sus deschide galaxia
    goHome();
  }
})();
(() => {
  let s = null;
  edge.addEventListener('pointerdown', e => { if (laMargine(e)) return; edge.setPointerCapture(e.pointerId); s = { x: e.clientX, y: e.clientY }; bub.style.top = e.clientY - dev.getBoundingClientRect().top - 26 + 'px'; });
  edge.addEventListener('pointermove', e => {
    if (!s) return;
    const dx = Math.max(0, e.clientX - s.x);
    bub.style.setProperty('--k', Math.min(1, dx / 90));
    bub.classList.toggle('ok', dx > 70); bub.classList.add('show');
    if (dx > 70 && !s.v) { s.v = 1; vibrate(10); }
  });
  const end = e => {
    if (!s) return; const dx = e.clientX - s.x; s = null;
    bub.classList.remove('show', 'ok'); bub.style.setProperty('--k', 0);
    if (dx > 70) { if (orbOpen) closeOrb(); else if (swOpen) closeSwitcher(); else goBack(); }
  };
  edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
})();
addEventListener('keydown', e => { if (!isV3()) return; if (e.key === 'Escape') { if (orbOpen) closeOrb(); else if (swOpen) closeSwitcher(); } });

// =====================================================================
// 3. Teancul de aplicații (carduri 3D din aplicațiile vii)
// =====================================================================
let swOpen = false, swPos = 0, swCards = [];
const sw = h('div', { id: 'v3sw' }, h('div', { class: 'sw-empty' }, 'nicio aplicație deschisă'), h('div', { class: 'sw-hint' }, 'atinge ca să deschizi · aruncă în sus ca să închizi'));
dev.append(sw);
function layoutSw(anim = true) {
  const W = dev.clientWidth;
  swCards.forEach((c, i) => {
    const d = i - swPos, ad = Math.abs(d);
    const x = d * W * .62, sc = .66 - Math.min(ad, 3) * .03, ry = Math.max(-40, Math.min(40, -d * 16));
    c.el.style.transition = anim ? `transform .55s ${springy}, opacity .3s` : 'none';
    c.el.style.transform = `translateX(${x}px) translateY(${c.up || 0}px) scale(${sc}) rotateY(${ry}deg) translateZ(${-ad * 60}px)`;
    c.el.style.zIndex = 100 - Math.round(ad * 10);
    c.el.style.opacity = c.gone ? 0 : ad > 2.6 ? 0 : 1;
    c.lbl.style.transition = c.el.style.transition;
    c.lbl.style.transform = `translateX(${x}px) translateY(${c.up || 0}px)`;
    c.lbl.style.opacity = c.gone ? 0 : Math.max(0, 1 - ad * .7);
  });
}
function openSwitcher(fromEl) {
  if (swOpen) return;
  if (orbOpen) closeOrb(true);
  closeLayers();
  swOpen = true; dev.classList.add('v3-sw');
  sw.querySelectorAll('.sw-lbl').forEach(x => x.remove());
  swCards = [...running.entries()].map(([id, r]) => {
    r.el.classList.remove('hidden-app'); r.el.classList.add('sw-card'); r.el.style.borderRadius = '';
    const lbl = h('div', { class: 'sw-lbl' }, h('span', { class: 'sq', style: { background: r.app.color || 'var(--accent)' }, html: ic(r.app.icon, '') }), r.app.name);
    sw.append(lbl);
    return { id, r, el: r.el, lbl };
  });
  sw.classList.toggle('none', !swCards.length);
  const ci = swCards.findIndex(c => c.r === current);
  swPos = ci >= 0 ? ci : Math.max(0, swCards.length - 1);
  layoutSw(false);
  // pornește de la mărimea reală a aplicației curente
  swCards.forEach(c => { if (c.r !== current) { c.el.style.opacity = 0; } });
  requestAnimationFrame(() => layoutSw(true));
  sfx?.('open');
}
let swOpening = false;
function closeSwitcher(openId, silent) {
  if (!swOpen) return;
  swOpen = false; dev.classList.remove('v3-sw');
  const target = openId ? running.get(openId) : current;
  swCards.forEach(c => {
    c.el.style.transition = `transform .5s ${smooth}, opacity .3s`;
    if (c.r === target) { c.el.style.transform = ''; c.el.style.opacity = ''; c.el.style.zIndex = 200; }
    else { c.el.style.opacity = 0; }
    c.lbl.remove();
  });
  setTimeout(() => {
    swCards.forEach(c => { c.el.classList.remove('sw-card'); c.el.style.transition = ''; c.el.style.transform = ''; c.el.style.zIndex = ''; c.el.style.opacity = ''; if (c.r !== target) c.el.classList.add('hidden-app'); });
    swCards = [];
  }, 520);
  if (silent) return;
  if (openId && target !== current) { srcEl = null; swOpening = true; try { openApp(openId); } finally { swOpening = false; } }
  else if (!target) goHome();
}
(() => {
  let s = null;
  sw.addEventListener('pointerdown', e => { if (laMargine(e)) return; sw.setPointerCapture(e.pointerId); s = { x: e.clientX, y: e.clientY, p0: swPos, moved: false }; });
  sw.addEventListener('pointermove', e => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) s.moved = true;
    if (s.dir == null && s.moved) s.dir = Math.abs(dy) > Math.abs(dx) && dy < 0 ? 'up' : 'x';
    if (s.dir === 'x') { swPos = Math.max(-.4, Math.min(swCards.length - .6, s.p0 - dx / (dev.clientWidth * .62))); layoutSw(false); }
    if (s.dir === 'up') { const c = swCards[Math.round(swPos)]; if (c) { c.up = Math.min(0, dy); layoutSw(false); } }
  });
  sw.addEventListener('pointerup', e => {
    if (!s) return; const S = s; s = null;
    if (!S.moved) {
      // atingere: cardul de sub deget
      const W = dev.clientWidth, x = e.clientX - dev.getBoundingClientRect().left - W / 2;
      const i = Math.round(swPos + x / (W * .62));
      const c = swCards[i];
      if (c && Math.abs(x - (i - swPos) * W * .62) < W * .34) return closeSwitcher(c.id);
      return closeSwitcher();
    }
    if (S.dir === 'up') {
      const i = Math.round(swPos), c = swCards[i];
      if (c && (c.up || 0) < -140) {
        c.up = -dev.clientHeight; c.gone = true; layoutSw(true); vibrate(12);
        setTimeout(() => {
          killApp(c.id); c.lbl.remove(); swCards.splice(swCards.indexOf(c), 1);
          swPos = Math.min(swPos, Math.max(0, swCards.length - 1)); layoutSw(true);
          sw.classList.toggle('none', !swCards.length);
          if (!swCards.length) setTimeout(() => closeSwitcher(), 500);
        }, 300);
      } else if (c) { c.up = 0; layoutSw(true); }
      return;
    }
    swPos = Math.max(0, Math.min(swCards.length - 1, Math.round(swPos)));
    layoutSw(true);
  });
})();
const _nt = $('#nv-tasks').onclick;
$('#nv-tasks').onclick = function () { if (isV3()) return swOpen ? closeSwitcher() : openSwitcher(); return _nt.apply(this, arguments); };

// =====================================================================
// 4. Insula
// =====================================================================
const isl = h('div', { id: 'v3isl' }, h('div', { class: 'isl-idle' }), h('div', { class: 'isl-body' }));
dev.append(isl);
const idle = isl.querySelector('.isl-idle'), ibody = isl.querySelector('.isl-body');
let media = null, mediaApp = null, islMode = 'idle', islT = 0;
function islSet(mode) {
  islMode = mode;
  isl.dataset.mode = mode;
}
function renderIdle() {
  idle.innerHTML = '';
  if (media && !media.paused) {
    const md = navigator.mediaSession?.metadata;
    idle.append(h('span', { class: 'eq' }, h('i'), h('i'), h('i'), h('i')), h('span', { class: 'tt' }, md?.title || APPS[mediaApp]?.name || 'redare'));
    isl.classList.add('wide');
  } else {
    isl.classList.remove('wide');
    const w = window.mzWx?.();
    idle.append(h('span', { class: 'dot' }), h('span', { class: 'tt sm' }, w && w.temp != null ? `${w.temp}°` : ''));
  }
}
document.addEventListener('play', e => { if (e.target instanceof HTMLMediaElement && !e.target.muted) { media = e.target; mediaApp = [...running.entries()].find(([, r]) => r.el.contains(media))?.[0] || (current && [...running.entries()].find(([, r]) => r === current)?.[0]); renderIdle(); } }, true);
document.addEventListener('pause', e => { if (e.target === media) renderIdle(); }, true);
document.addEventListener('ended', e => { if (e.target === media) renderIdle(); }, true);
isl.addEventListener('click', () => {
  if (islMode === 'msg') { islSet('idle'); return; }
  if (islMode === 'open') { islSet('idle'); return; }
  ibody.innerHTML = '';
  const md = navigator.mediaSession?.metadata;
  if (media) {
    const pp = h('button', { class: 'ib', html: ic(media.paused ? 'play' : 'pause', ''), onclick: e => { e.stopPropagation(); media.paused ? media.play() : media.pause(); setTimeout(() => { pp.innerHTML = ic(media.paused ? 'play' : 'pause', ''); }, 100); } });
    ibody.append(
      h('div', { class: 'i-row' },
        h('div', { class: 'art', style: { background: APPS[mediaApp]?.color || 'var(--accent)' }, html: ic(APPS[mediaApp]?.icon || 'music', '') }),
        h('div', { class: 'i-tx' }, h('div', { class: 'i-t1' }, md?.title || 'redare'), h('div', { class: 'i-t2' }, md?.artist || APPS[mediaApp]?.name || '')),
        h('span', { class: 'eq big' + (media.paused ? ' off' : '') }, h('i'), h('i'), h('i'), h('i'))),
      h('div', { class: 'i-ctl' },
        h('button', { class: 'ib', html: ic('back', ''), onclick: e => { e.stopPropagation(); media.currentTime = Math.max(0, media.currentTime - 15); } }),
        pp,
        h('button', { class: 'ib', html: ic('fwd', ''), onclick: e => { e.stopPropagation(); if (isFinite(media.duration)) media.currentTime += 15; } }),
        h('button', { class: 'ib', html: ic('expand', ''), onclick: e => { e.stopPropagation(); islSet('idle'); if (mediaApp) openApp(mediaApp); } })));
  } else {
    const w = window.mzWx?.() || {};
    const sp = window.mzSun?.sunPos();
    ibody.append(h('div', { class: 'i-row' },
      h('div', { class: 'art', style: { background: 'linear-gradient(135deg,#ffb347,#ff5e62)' }, html: ic('sun2', '') }),
      h('div', { class: 'i-tx' },
        h('div', { class: 'i-t1' }, w.temp != null ? `${w.temp}° · ${w.desc || ''}` : 'Mozaic 3.0'),
        h('div', { class: 'i-t2' }, [sp ? `soarele la ${Math.round(sp.alt)}°` : '', w.sunset ? `apus ${w.sunset}` : ''].filter(Boolean).join(' · ')))),
      h('div', { class: 'i-ctl' },
        h('button', { class: 'ib txt', onclick: e => { e.stopPropagation(); islSet('idle'); openApp('vremea'); } }, 'vremea'),
        h('button', { class: 'ib txt', onclick: e => { e.stopPropagation(); islSet('idle'); window.openCmd?.(); } }, 'comenzi'),
        h('button', { class: 'ib txt', onclick: e => { e.stopPropagation(); islSet('idle'); toggleFull(); } }, fsOn() ? 'ieși' : 'ecran complet')));
  }
  islSet('open');
});
// mesajele (toast) apar în insulă
const _toast = toast;
toast = function (msg, ms = 2200) {
  if (!isV3() || insula() === 'ascunsa') return _toast.apply(this, arguments);
  clearTimeout(islT);
  const m = h('div', { class: 'isl-msg' }, msg);
  ibody.replaceChildren(m);
  islSet('msg'); isl.classList.remove('pulse'); void isl.offsetWidth; isl.classList.add('pulse');
  new MutationObserver((_, o) => { if (!m.isConnected) { o.disconnect(); if (islMode === 'msg') islSet('idle'); } }).observe(ibody, { childList: true });
  islT = setTimeout(() => { if (islMode === 'msg' && ibody.contains(m)) islSet('idle'); }, Math.min(ms, 600000));
  return m;
};
setInterval(renderIdle, 20000); setTimeout(renderIdle, 3000);

// =====================================================================
// 5. Galaxia aplicațiilor
// =====================================================================
let orbOpen = false, orbRaf = 0;
const orb = h('div', { id: 'v3orb' });
const orbStage = h('div', { class: 'orb-stage' });
const orbTitle = h('div', { class: 'orb-title' });
const orbIn = h('input', { class: 'orb-in', placeholder: 'caută o aplicație…', autocomplete: 'off', spellcheck: 'false' });
orb.append(orbTitle, orbStage, h('div', { class: 'orb-bottom' }, orbIn));
dev.append(orb);
let pts = [], rotX = -.25, rotY = 0, vX = 0, vY = .0025, tgt = null, R = 150, spread = 0;
function buildOrb() {
  const apps = Object.values(APPS).filter(a => !a.hidden).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  orbStage.innerHTML = '';
  const N = apps.length, ga = Math.PI * (3 - Math.sqrt(5));
  pts = apps.map((app, i) => {
    const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = ga * i;
    const el = h('button', { class: 'orb-ic', style: { '--c': app.color || 'var(--accent)' }, onclick: e => { e.stopPropagation(); if (el._drag) return; launch(app.id, el); } },
      h('span', { class: 'b', html: ic(app.icon, '') }), h('span', { class: 'n' }, app.name));
    el.style.setProperty('--c', app.color || getComputedStyle(root).getPropertyValue('--accent'));
    orbStage.append(el);
    return { x: Math.cos(th) * rr, y, z: Math.sin(th) * rr, el, app, m: 1 };
  });
  orbTitle.textContent = `${N} aplicații`;
}
function launch(id, el) {
  srcEl = el; srcT = Date.now();
  openApp(id);
  closeOrb(true);
}
function orbFrame() {
  if (!orbOpen) return;
  orbRaf = requestAnimationFrame(orbFrame);
  if (tgt) { rotY += (tgt.y - rotY) * .12; rotX += (tgt.x - rotX) * .12; if (Math.abs(tgt.y - rotY) < .002 && Math.abs(tgt.x - rotX) < .002) tgt = null; }
  else if (!drag) { rotY += vY; rotX += vX; vY = vY * .96 + .0022 * .04; vX *= .94; rotX += (-.25 - rotX) * .01; }
  spread += (1 - spread) * .09;
  const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
  const f = R * 3.2, Rr = R * (.15 + .85 * spread);
  for (const p of pts) {
    let x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy, y = p.y;
    const y2 = y * cx - z * sx; z = y * sx + z * cx; y = y2;
    const s = f / (f - z * Rr);
    const front = (z + 1) / 2;
    p.el.style.transform = `translate(-50%,-50%) translate3d(${x * Rr * s}px, ${y * Rr * s}px, 0) scale(${s * (.55 + front * .55) * (p.m > .5 ? 1 : .8)})`;
    p.el.style.opacity = (0.15 + front * .85) * (p.m > .5 ? 1 : .18);
    p.el.style.zIndex = Math.round(front * 100);
    p.el.classList.toggle('front', front > .78 && p.m > .5);
    p.el.style.pointerEvents = front > .45 ? 'auto' : 'none';
  }
}
let drag = null;
orbStage.addEventListener('pointerdown', e => { if (laMargine(e)) return; drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, t: e.target.closest('.orb-ic') }; tgt = null; });
addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
  if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 8) { drag.moved = true; if (drag.t) drag.t._drag = true; }
  rotY += dx / R * .9; rotX -= dy / R * .9; vY = dx / R * .9; vX = -dy / R * .9;
  rotX = Math.max(-1.3, Math.min(1.3, rotX));
});
addEventListener('pointerup', () => { if (!drag) return; const t = drag.t; setTimeout(() => { if (t) t._drag = false; }, 30); drag = null; });
orb.addEventListener('click', e => { if (e.target === orb || e.target === orbStage) closeOrb(); });
orbIn.addEventListener('input', () => {
  const q = orbIn.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let best = null;
  for (const p of pts) {
    const n = p.app.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    p.m = !q || n.includes(q) || p.app.id.includes(q) ? 1 : 0;
    if (q && p.m && (!best || n.startsWith(q) && !best.n.startsWith(q))) best = { p, n };
  }
  if (best) { const { x, y, z } = best.p; tgt = { y: -Math.atan2(x, z), x: Math.atan2(y, Math.hypot(x, z)) }; }
  orbTitle.textContent = q ? `${pts.filter(p => p.m).length} găsite` : `${pts.length} aplicații`;
});
orbIn.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const p = pts.filter(p => p.m).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; if (p) launch(p.app.id, p.el); }
});
function openOrb() {
  if (orbOpen) return;
  if (swOpen) closeSwitcher(null, true);
  closeLayers();
  if (!pts.length || orbStage.children.length !== Object.keys(APPS).length) buildOrb();
  R = Math.min(dev.clientWidth * .38, dev.clientHeight * .27);
  orbOpen = true; spread = 0; vY = .03; orbIn.value = ''; pts.forEach(p => { p.m = 1; });
  orbTitle.textContent = `${pts.length} aplicații`;
  dev.classList.add('v3-orb');
  pushStack(orb, () => closeOrb(true, true));
  orbFrame(); sfx?.('open');
}
function closeOrb(quiet, fromPop) {
  if (!orbOpen) return;
  orbOpen = false; cancelAnimationFrame(orbRaf);
  dev.classList.remove('v3-orb'); orbIn.blur();
  if (!fromPop) popStack(orb);
}
window.mzGalaxy = () => (orbOpen ? closeOrb() : openOrb());
// pe start, butonul „toate aplicațiile” deschide galaxia
$('#to-list').addEventListener('click', e => { if (!isV3()) return; e.stopImmediatePropagation(); openOrb(); }, true);

// =====================================================================
// 6. Plăcile din adâncime (tambur la derulare)
// =====================================================================
const st = $('#start'), tl = $('#tiles');
let drumQ = false;
function drum() {
  drumQ = false;
  if (!isV3()) return;
  const H = st.clientHeight, top = st.scrollTop;
  tl.style.perspectiveOrigin = `50% ${top + H * .45 - tl.offsetTop}px`;
  for (const t of tl.children) {
    const cy = t.offsetTop + tl.offsetTop + t.offsetHeight / 2 - top;   // poziția pe ecran
    const k = (cy - H * .72) / H;                                       // >0 jos, <0 sus
    if (k > 0) {
      const kk = Math.min(1, k * 1.6);
      t.style.rotate = `x ${kk * 24}deg`; t.style.translate = `0 ${-kk * 20}px ${-kk * 110}px`; t.style.opacity = 1 - kk * .25;
    } else { t.style.rotate = ''; t.style.translate = ''; t.style.opacity = ''; }
  }
}
st.addEventListener('scroll', () => { if (!drumQ) { drumQ = true; requestAnimationFrame(drum); } }, { passive: true });
new MutationObserver(() => requestAnimationFrame(drum)).observe(tl, { childList: true });
setTimeout(drum, 500); addEventListener('resize', () => setTimeout(drum, 100));

// =====================================================================
// 7. Deblocarea: camera coboară din cer
// =====================================================================
const _oh = openHome;
openHome = function () {
  const r = _oh.apply(this, arguments);
  if (isV3()) {
    $('#wall2')?.animate([{ transform: 'scale(1.35) translateY(8%)' }, { transform: 'none' }], { duration: 1400, easing: smooth });
    $('#hero2')?.animate([{ transform: 'translateY(-60px)', opacity: 0, filter: 'blur(12px)' }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 900, easing: smooth });
    setTimeout(drum, 50);
  }
  return r;
};

// =====================================================================
// 8. Comenzi
// =====================================================================
window.MZ_ACTIONS = window.MZ_ACTIONS || [];
window.MZ_ACTIONS.push(
  { k: 'mozaic 3.0 interfata gesturi insula', icon: 'sun2', get t1() { return isV3() ? 'treci la Mozaic 2.0 (cu butoane jos)' : 'pornește Mozaic 3.0'; }, run: () => { prefs.ui = isV3() ? 2 : 3; prefs.v2 = true; savePrefs(); toast(isV3() ? 'Mozaic 3.0' : 'Mozaic 2.0'); } },
  { k: 'galaxie toate aplicatiile sfera', icon: 'home', t1: 'galaxia aplicațiilor', run: () => { goHome(); setTimeout(openOrb, 250); } },
  { k: 'teanc aplicatii deschise comutator', icon: 'tasks', t1: 'aplicațiile deschise', run: () => openSwitcher() },
);
// un ghid scurt prima dată
setTimeout(() => {
  if (!isV3() || prefs.v3tour) return;
  const go = () => { if (!unlocked) return setTimeout(go, 2000); prefs.v3tour = 1; savePrefs(); tour(); };
  go();
}, 2500);
function tour() {
  const steps = [
    ['Mozaic 3.0', 'Butoanele de jos au dispărut. Totul e acum cu gesturi.'],
    ['acasă', 'Trage bara de jos în sus. Pe ecranul de start, același gest deschide galaxia aplicațiilor.'],
    ['aplicațiile deschise', 'Trage bara în sus și ține o clipă: apar ca un teanc de carduri. Aruncă un card în sus ca să-l închizi.'],
    ['înapoi', 'Glisează din marginea stângă a ecranului.'],
    ['insula', 'Pastila neagră de sus îți arată ce cântă și mesajele. Atinge-o.'],
  ];
  let i = 0;
  const box = h('div', { id: 'v3tour' });
  const show = () => {
    const [t, d] = steps[i];
    box.replaceChildren(h('div', { class: 'tt' }, t), h('div', { class: 'dd' }, d),
      h('div', { class: 'dots' }, ...steps.map((_, k) => h('i', { class: k === i ? 'on' : '' }))),
      h('button', { class: 'btn acc', onclick: () => { i++; if (i >= steps.length) { box.classList.add('bye'); setTimeout(() => box.remove(), 400); } else show(); } }, i === steps.length - 1 ? 'am înțeles' : 'mai departe'));
  };
  show(); dev.append(box);
}
window.mzTour = tour;
})();
