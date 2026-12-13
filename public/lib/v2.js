'use strict';
// Mozaic 2.0: fundal viu care urmează soarele, accent adaptiv, lumină sub deget (reveal), titluri care se strâng,
// vederea de ansamblu a startului (ciupit), aplicația „Aspect”. Se oprește din Aspect sau din bara de comenzi.
(() => {
// ---------- preferințe ----------
const V = () => ({ on: prefs.v2 === true, wall: prefs.v2wall || 'cer', acc: prefs.v2acc || 'auto', tint: prefs.v2tint ?? 86, r: prefs.v2r ?? 12, lite: !!prefs.v2lite, photo: prefs.v2photo || '' });
const root = document.documentElement;

// ---------- palete ----------
const SKY = {
  noapte: { n: 'noapte', w: ['#070b1f', '#2a1b6b', '#13306b', '#0a1430'], a: '#8b7bff' },
  zori:   { n: 'zori', w: ['#2a1745', '#ff6f61', '#ffb27a', '#4b3f8f'], a: '#ff7a59' },
  auriu:  { n: 'ora de aur', w: ['#3b1d4a', '#ff9a3c', '#ffd27a', '#2a7fd4'], a: '#ff9f1c' },
  zi:     { n: 'zi', w: ['#0d47a1', '#29b6f6', '#7c4dff', '#1565c0'], a: '#2d8cff' },
  amurg:  { n: 'amurg', w: ['#1f1238', '#ff5e62', '#ff9966', '#5b2a86'], a: '#ff5e62' },
};
const WALLS = {
  cer:    { n: 'cerul de acum', sky: true },
  aurora: { n: 'auroră', w: ['#03141f', '#00c9a7', '#845ec2', '#0b3a5a'], a: '#00c9a7' },
  ocean:  { n: 'ocean', w: ['#021526', '#0077b6', '#00b4d8', '#03045e'], a: '#00a8e8' },
  jar:    { n: 'jar', w: ['#1a0500', '#ff3d00', '#ff9100', '#6a1b9a'], a: '#ff6d00' },
  padure: { n: 'pădure', w: ['#03120a', '#2e7d32', '#9ccc65', '#00695c'], a: '#43a047' },
  roz:    { n: 'bomboană', w: ['#1a0623', '#ff4ecd', '#7f5cff', '#ff8fab'], a: '#ff4ecd' },
  grafit: { n: 'grafit', w: ['#0c0c0e', '#3a3d44', '#55585f', '#1b1c20'], a: null },
  mozaic: { n: 'mozaic', art: 'mozaic', w: ['#07090f', '#1e88e5', '#7e57c2', '#0d2a4a'], a: '#1e88e5' },
  linii:  { n: 'linii', art: 'linii', w: ['#06100f', '#26c6a8', '#3f8cff', '#0b2b33'], a: '#26c6a8' },
  sticla: { n: 'sticlă', art: 'sticla', w: ['#0b0713', '#ff5d8f', '#6c5ce7', '#1a2a5e'], a: '#ff5d8f' },
  stele:  { n: 'noapte cu stele', art: 'stele', w: ['#02030a', '#1b2a6b', '#5b3fa0', '#0a1233'], a: '#7c9cff' },
  foto:   { n: 'poza mea', photo: true, w: ['#000', '#222', '#333', '#111'], a: null },
};
// înălțimea Soarelui (grade) pentru locul ales — formulă scurtă, suficientă pentru culori
function sunAlt(d = new Date()) {
  const o = prefs.vremeaOras || { lat: 44.43, lon: 26.1 };
  const rad = Math.PI / 180, day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const decl = -23.44 * Math.cos(rad * 360 / 365 * (day + 10));
  const B = rad * 360 / 365 * (day - 81), eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solar = d.getUTCHours() * 60 + d.getUTCMinutes() + eot + 4 * o.lon;
  const ha = (solar / 4 - 180) * rad;
  const s = Math.sin(o.lat * rad) * Math.sin(decl * rad) + Math.cos(o.lat * rad) * Math.cos(decl * rad) * Math.cos(ha);
  return Math.asin(s) / rad;
}
function skyNow() {
  const a = sunAlt(), morning = new Date().getHours() < 13;
  if (a < -10) return SKY.noapte;
  if (a < 0) return morning ? SKY.zori : SKY.amurg;
  if (a < 9) return morning ? SKY.zori : SKY.auriu;
  return SKY.zi;
}

// ---------- fundalul ----------
// fundaluri stilizate statice: SVG desenat o singură dată (la schimbarea fundalului / accentului)
function artSvg(kind, w) {
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const [c0, c1, c2, c3] = w; let o = '';
  const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c3}"/></linearGradient>` +
    `<radialGradient id="r1" cx=".15" cy=".1" r=".8"><stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="r2" cx=".9" cy=".95" r=".8"><stop offset="0" stop-color="${c2}" stop-opacity=".5"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></radialGradient></defs>`;
  o += `<rect width="1200" height="1200" fill="url(#g)"/><rect width="1200" height="1200" fill="url(#r1)"/><rect width="1200" height="1200" fill="url(#r2)"/>`;
  if (kind === 'mozaic') {
    const n = 8, s = 150;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = rnd(); if (k < .3) continue;
      const col = k > .85 ? c2 : c1, op = (.05 + k * .2) * (1 - Math.abs(j / n - .5) * .5);
      const x = i * s, y = j * s, g = 5;
      o += (i + j) % 3 === 0
        ? `<path d="M${x + s / 2} ${y + g}L${x + s - g} ${y + s / 2}L${x + s / 2} ${y + s - g}L${x + g} ${y + s / 2}Z" fill="${col}" fill-opacity="${op.toFixed(3)}"/>`
        : `<rect x="${x + g}" y="${y + g}" width="${s - 2 * g}" height="${s - 2 * g}" fill="${col}" fill-opacity="${op.toFixed(3)}"/>`;
    }
  } else if (kind === 'linii') {
    for (let k = 0; k < 26; k++) {
      const y = 40 + k * 46, a = 40 + rnd() * 60, ph = rnd() * 300;
      let d = `M-20 ${y}`;
      for (let x = 0; x <= 1240; x += 120) d += `C${x + 40} ${y - a + Math.sin(ph + x / 200) * 30} ${x + 80} ${y + a - Math.cos(ph + k) * 30} ${x + 120} ${y + Math.sin((x + ph) / 180) * 40}`;
      o += `<path d="${d}" fill="none" stroke="${k % 5 === 0 ? c2 : c1}" stroke-opacity="${k % 5 === 0 ? .4 : .17}" stroke-width="${k % 5 === 0 ? 2 : 1.2}"/>`;
    }
  } else if (kind === 'sticla') {
    const sh = [[0, 0, 700, 0, 0, 800, c1, .3], [1200, 100, 400, 1200, 1200, 1000, c2, .3], [0, 1200, 900, 1200, 300, 500, c1, .2], [1200, 1200, 500, 1200, 1000, 600, c2, .22], [250, 0, 1000, 0, 1200, 700, '#fff', .05], [0, 600, 600, 1200, 0, 1200, '#fff', .05]];
    for (const [a, b, c, d, e, f, col, op] of sh) o += `<path d="M${a} ${b}L${c} ${d}L${e} ${f}Z" fill="${col}" fill-opacity="${op}"/>`;
    o += `<circle cx="900" cy="300" r="260" fill="${c1}" fill-opacity=".12"/><circle cx="260" cy="900" r="320" fill="${c2}" fill-opacity=".12"/><circle cx="700" cy="760" r="150" fill="#fff" fill-opacity=".04"/>`;
  } else if (kind === 'stele') {
    for (let i = 0; i < 160; i++) {
      const r = rnd() ** 3 * 2.2 + .5, op = .35 + rnd() * .65;
      o += `<circle cx="${(rnd() * 1200).toFixed(0)}" cy="${(rnd() * 1200).toFixed(0)}" r="${r.toFixed(1)}" fill="${rnd() < .2 ? '#ffd9b0' : '#fff'}" fill-opacity="${op.toFixed(2)}"/>`;
    }
    o += `<path d="M-50 1000C200 880 380 940 600 860S1000 780 1250 880V1250H-50Z" fill="#000" fill-opacity=".45"/><path d="M-50 1100C250 1000 500 1080 760 1000S1100 960 1250 1030V1250H-50Z" fill="#000" fill-opacity=".6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" preserveAspectRatio="xMidYMid slice">${defs}${o}</svg>`;
}
const artUrl = (kind, w) => `url("data:image/svg+xml,${encodeURIComponent(artSvg(kind, w))}")`;
const wall = h('div', { id: 'wall2' }, h('i'), h('i'), h('i'), h('i'), h('b', { class: 'art' }));
$('#device').prepend(wall);
let phaseName = '';
function applyV2() {
  const v = V();
  root.classList.toggle('v2', v.on);
  root.classList.toggle('v2-lite', v.on && v.lite);
  if (!v.on) { root.style.setProperty('--accent', prefs.accent); if (typeof layout === 'function') layout(); return; }
  root.style.setProperty('--tint', v.tint + '%');
  root.style.setProperty('--r', v.r + 'px');
  const W = WALLS[v.wall] || WALLS.cer;
  const pal = W.sky ? skyNow() : W;
  phaseName = W.sky ? pal.n : W.n;
  pal.w.forEach((c, i) => wall.style.setProperty('--w' + (i + 1), c));
  wall.querySelector('.photo')?.remove();
  wall.classList.toggle('art-on', !!W.art);
  const ak = W.art ? W.art + pal.w.join() : '';
  if (wall.dataset.ak !== ak) { wall.dataset.ak = ak; wall.style.setProperty('--art', W.art ? artUrl(W.art, pal.w) : 'none'); }
  if (W.photo && v.photo) wall.prepend(h('div', { class: 'photo', style: { backgroundImage: `url("${fileUrl(v.photo)}")` } }));
  const acc = v.acc === 'auto' ? (pal.a || prefs.accent) : v.acc;
  root.style.setProperty('--accent', acc);
  const ph = $('#hello .phase'); if (ph) ph.lastChild.textContent = phaseName;
  // spațierea plăcilor: margini 14 px, spații 10 px
  root.classList.toggle('v2-glass', !!prefs.v2glass);
  layout();
}
window.applyV2 = applyV2;
// app.js recalculează mărimea plăcilor la deblocare și la rotire cu spațierea veche: o refacem după el
const _layout = layout;
layout = function () { _layout.apply(this, arguments); if (root.classList.contains('v2')) { const w = $('#device').clientWidth; const c = denseCols(4); setGrid(c, Math.floor((w - 28 - (c - 1) * 10) / c), Math.floor((w - 28 - 3 * 10) / 4), 10); } };
const _save = savePrefs;
savePrefs = function () { _save.apply(this, arguments); applyV2(); };
addEventListener('resize', () => setTimeout(applyV2, 0));
setInterval(() => { if (V().on && V().wall === 'cer') applyV2(); }, 60000);
applyV2();
// fundalul stă fix: fără paralaxă la derulare și fără înclinare
// eticheta momentului zilei deasupra salutului
setTimeout(() => { const hi = $('#hello'); if (hi && !hi.querySelector('.phase')) { hi.prepend(h('div', { class: 'phase' }, h('i'), phaseName)); } }, 0);

// ---------- lumină sub deget (reveal) ----------
let litT = 0;
function reveal(e, on) {
  if (!root.classList.contains('v2')) return;
  const x = e.clientX, y = e.clientY;
  const t = e.target.closest?.('.tile, .item, .app-row, .sheet-it');
  if (t && !t.classList.contains('tile')) { const r = t.getBoundingClientRect(); t.style.setProperty('--mx', x - r.left + 'px'); t.style.setProperty('--my', y - r.top + 'px'); t.style.setProperty('--rv', on ? 1 : 0); }
  if (!t?.classList.contains('tile') && e.type !== 'pointermove') return;
  const tiles = document.querySelectorAll('#tiles .tile');
  for (const tl of tiles) {
    const r = tl.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
    const near = Math.hypot(dx, dy) < 120;
    tl.style.setProperty('--mx', x - r.left + 'px'); tl.style.setProperty('--my', y - r.top + 'px');
    tl.style.setProperty('--rv', on && near ? 1 : 0);
    tl.classList.toggle('lit', on && tl === t);
  }
}
document.addEventListener('pointerdown', e => reveal(e, true), true);
document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) reveal(e, true); }, { passive: true });
const off = e => { clearTimeout(litT); litT = setTimeout(() => { for (const el of document.querySelectorAll('[style*="--rv: 1"]')) el.style.setProperty('--rv', 0); document.querySelectorAll('.tile.lit').forEach(t => t.classList.remove('lit')); }, e.pointerType === 'mouse' ? 600 : 250); };
document.addEventListener('pointerup', off, true); document.addEventListener('pointercancel', off, true);
document.addEventListener('pointerleave', off, true);

// ---------- titluri care se strâng la derulare ----------
document.addEventListener('scroll', e => {
  const sc = e.target; if (!(sc instanceof Element)) return;
  const app = sc.closest('.app, .layer'); if (!app) return;
  app.classList.toggle('scrolled', sc.scrollTop > 36);
}, true);

// ---------- vederea de ansamblu: ciupești startul ----------
(() => {
  const st = $('#start'), tiles = $('#tiles');
  const pts = new Map(); let d0 = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  st.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) d0 = dist(); });
  st.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && d0) { const r = dist() / d0; if (r < 0.75 && !tiles.classList.contains('over')) setOver(true); if (r > 1.3 && tiles.classList.contains('over')) setOver(false); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  function setOver(on) {
    if (!root.classList.contains('v2')) return;
    tiles.classList.toggle('over', on); st.classList.toggle('over-mode', on); vibrate(12); sfx?.('tap');
    if (on) st.scrollTo({ top: 0, behavior: 'smooth' });
  }
  // în ansamblu, atingerea unei plăci te duce la ea (nu o deschide)
  tiles.addEventListener('click', e => {
    if (!tiles.classList.contains('over')) return;
    const t = e.target.closest('.tile'); e.stopPropagation(); e.preventDefault();
    setOver(false);
    if (t) setTimeout(() => { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); anim.pulse(t); }, 380);
  }, true);
  window.mzOverview = () => setOver(!tiles.classList.contains('over'));
})();

// ---------- acțiuni pentru bara de comenzi ----------
window.MZ_ACTIONS = window.MZ_ACTIONS || [];
window.MZ_ACTIONS.push(
  { k: 'mozaic 2.0 aspect nou interfață v2', icon: 'sun2', get t1() { return V().on ? 'înapoi la Mozaic clasic (0.1)' : 'pornește Mozaic 2.0'; }, run: () => { prefs.v2 = !V().on; savePrefs(); toast(V().on ? 'Mozaic 2.0' : 'aspectul clasic'); } },
  { k: 'aspect fundal culori personalizare', icon: 'image', t1: 'aspect și fundal', run: () => openApp('aspect') },
  { k: 'ansamblu toate plăcile overview', icon: 'home', t1: 'vedere de ansamblu a startului', run: () => { goHome(); setTimeout(() => window.mzOverview(), 300); } },
);

// ---------- aplicația Aspect ----------
const ACC = ['#2d8cff', '#1ba1e2', '#00aba9', '#60a917', '#f0a30a', '#ff7a59', '#e51400', '#d80073', '#a20025', '#8b7bff', '#6a00ff', '#647687'];
register({
  id: 'aspect', name: 'Aspect', icon: 'image', color: '#5b2a86',
  build(el, st) {
    const prev = h('div', { class: 'as-prev' });
    const prevWall = h('div', { style: { position: 'absolute', inset: 0 } });
    prev.append(prevWall, h('div', { class: 'cap' }, 'mozaic 2.0'));
    [[14, 52, 72, 72], [92, 52, 72, 72], [170, 52, 150, 72], [14, 130, 150, 50], [170, 130, 72, 50], [248, 130, 72, 50]].forEach(([x, y, w, hh]) => prev.append(h('div', { class: 't', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' } })));
    const sw = h('div', { class: 'as-sw' });
    const sun = h('div', { class: 'as-sun' });
    const accBox = h('div', { class: 'as-acc' });
    const tog = (on, fn) => { const b = h('button', { class: 'as-sw2' + (on ? ' on' : ''), onclick: () => { b.classList.toggle('on'); fn(b.classList.contains('on')); } }); return b; };
    const range = (val, min, max, fn) => { const r = h('input', { type: 'range', min, max, value: val }); r.addEventListener('input', () => fn(+r.value)); return r; };
    const row = (k, d, ctl) => h('div', { class: 'as-row' }, h('div', {}, h('div', { class: 'k' }, k), d ? h('div', { class: 'd' }, d) : null), ctl);
    st.render = () => {
      const v = V();
      const W = WALLS[v.wall] || WALLS.cer, pal = W.sky ? skyNow() : W;
      prevWall.style.background = `radial-gradient(circle at 20% 20%, ${pal.w[1]}, transparent 60%), radial-gradient(circle at 85% 70%, ${pal.w[2]}, transparent 60%), linear-gradient(160deg, ${pal.w[0]}, ${pal.w[3]})`;
      if (W.art) prevWall.style.background = `${artUrl(W.art, W.w)} center/cover`;
      if (W.photo && v.photo) prevWall.style.background = `center/cover url("${fileUrl(v.photo)}")`;
      prev.querySelectorAll('.t').forEach(t => { t.style.borderRadius = v.r * 0.8 + 'px'; });
      sw.replaceChildren(...Object.entries(WALLS).map(([k, w]) => {
        const p = w.sky ? skyNow() : w;
        const b = h('button', { class: v.wall === k ? 'on' : '', style: { background: w.photo && v.photo ? `center/cover url("${fileUrl(v.photo)}")` : w.art ? `${artUrl(w.art, w.w)} center/cover` : `radial-gradient(circle at 30% 25%, ${p.w[1]}, transparent 65%), radial-gradient(circle at 75% 75%, ${p.w[2]}, transparent 60%), linear-gradient(165deg, ${p.w[0]}, ${p.w[3]})` },
          onclick: async () => {
            if (w.photo) {
              const inp = h('input', { type: 'file', accept: 'image/*' });
              inp.onchange = async () => {
                const f = inp.files[0]; if (!f) return;
                const path = '/Pictures/Fundal/' + Date.now() + '-' + f.name.replace(/[^\w.\-]+/g, '_');
                try { await api('/file?path=' + encodeURIComponent(path), { method: 'PUT', body: f }); prefs.v2photo = path; prefs.v2wall = 'foto'; savePrefs(); st.render(); toast('fundal nou'); }
                catch (e) { toast(e.message); }
              };
              if (v.photo && v.wall !== 'foto') { prefs.v2wall = 'foto'; savePrefs(); st.render(); } else inp.click();
              return;
            }
            prefs.v2wall = k; savePrefs(); st.render(); anim.pop(b);
          } }, h('span', {}, w.n));
        return b;
      }));
      const sky = skyNow();
      sun.textContent = v.wall === 'cer' ? `acum: ${sky.n} · soarele la ${Math.round(sunAlt())}° · culorile se schimbă singure peste zi` : '';
      accBox.replaceChildren(
        h('button', { class: 'auto' + (v.acc === 'auto' ? ' on' : ''), 'aria-label': 'automat', onclick: () => { prefs.v2acc = 'auto'; savePrefs(); st.render(); } }),
        ...ACC.map(c => h('button', { class: v.acc === c ? 'on' : '', style: { background: c }, onclick: () => { prefs.v2acc = c; savePrefs(); st.render(); } })));
    };
    const v = V();
    const body = h('div', {},
      prev,
      h('div', { class: 'cc-h', style: { fontSize: '13px', color: 'var(--sub)', margin: '6px 0 8px' } }, 'fundal viu'), sw, sun,
      h('div', { style: { fontSize: '13px', color: 'var(--sub)', margin: '18px 0 0' } }, 'culoare de accent — prima urmează fundalul și momentul zilei'), accBox,
      row('transparența plăcilor', 'cât se vede fundalul prin ele', range(100 - v.tint, 0, 70, x => { prefs.v2tint = 100 - x; savePrefs(); })),
      row('colțuri', 'de la pătrat (Metro) la rotunjit', range(v.r, 0, 24, x => { prefs.v2r = x; savePrefs(); st.render(); })),
      row('plăci de sticlă', 'fundalul se vede încețoșat prin plăci — frumos, dar greu pentru telefon', tog(!!prefs.v2glass, on => { prefs.v2glass = on; if (on && (prefs.v2tint ?? 86) > 70) prefs.v2tint = 60; savePrefs(); st.render(); })),
      row('efecte de sticlă', 'oprește-le pe telefoane mai lente', tog(!v.lite, on => { prefs.v2lite = !on; savePrefs(); })),
      row('temă deschisă', '', tog(!!prefs.light, on => { prefs.light = on; savePrefs(); })),
      row('sunete', 'clic la atingere, deblocare, notificări', tog(prefs.sunete !== false, on => { prefs.sunete = on; savePrefs(); })),
      row('cerul viu în spate', 'soarele, norii și vremea reală în spatele plăcilor', tog(prefs.cer !== false, on => { prefs.cer = on; savePrefs(); })),
      row('Mozaic 3.0', 'gesturi în loc de butoane, insula de sus, galaxia aplicațiilor', tog(prefs.v2 === true && prefs.ui === 3, on => { prefs.ui = on ? 3 : 2; if (on) prefs.v2 = true; savePrefs(); toast(on ? 'Mozaic 3.0' : 'Mozaic 2.0'); })),
      row('bară de butoane jos', 'butoane în loc de gesturile de margine (nu se bat cu gesturile telefonului)', tog(prefs.v3bara !== false, on => { prefs.v3bara = on; savePrefs(); })),
      h('div', { class: 'as-row' }, h('div', {}, h('div', { class: 'k' }, 'insula (Mozaic 3.0)'), h('div', { class: 'd' }, 'unde stă pastila neagră — ferită de camera telefonului')),
        (() => { const box = h('div', { class: 'as-seg3' }); const draw = () => [...box.children].forEach(b => b.classList.toggle('on', b.dataset.k === (prefs.v3insula || 'jos')));
          [['sus', 'sus'], ['stanga', 'stânga'], ['jos', 'jos'], ['ascunsa', 'ascunsă']].forEach(([k, t]) => box.append(h('button', { 'data-k': k, onclick: () => { prefs.v3insula = k; savePrefs(); draw(); } }, t)));
          draw(); return box; })()),
      row('Mozaic 2.0', 'oprit = aspectul clasic, pătrat, negru', tog(v.on, on => { prefs.v2 = on; savePrefs(); toast(on ? 'Mozaic 2.0' : 'aspectul clasic'); })),
      h('div', { style: { fontSize: '12px', color: 'var(--sub)', margin: '18px 0 30px', lineHeight: 1.5 } }, 'pe ecranul de start: ciupește cu două degete pentru vederea de ansamblu · ține apăsat butonul start pentru bara de comenzi'));
    el.append(appHead('ASPECT', 'aspect').el, h('div', { class: 'app-body' }, body));
    st.render();
  },
  show(el, st) { st.render(); },
  live(L) {
    const v = V(), W = WALLS[v.wall] || WALLS.cer, p = W.sky ? skyNow() : W;
    L.front.innerHTML = '';
    L.front.append(h('div', { style: { position: 'absolute', inset: 0, background: W.art ? `${artUrl(W.art, W.w)} center/cover` : `radial-gradient(circle at 25% 25%, ${p.w[1]}, transparent 65%), radial-gradient(circle at 75% 80%, ${p.w[2]}, transparent 60%), linear-gradient(160deg, ${p.w[0]}, ${p.w[3]})` } }),
      h('div', { style: { position: 'absolute', left: '10px', top: '10px', fontSize: '13px', color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,.4)' } }, W.sky ? p.n : W.n));
  },
});
})();
