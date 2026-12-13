'use strict';
// Cer2: Radar meteo (RainViewer + Open-Meteo), Calitatea aerului (Open-Meteo Air Quality), Lansări spațiale (Launch Library 2).
// Fiecare aplicație are live(L) și un rezumat în window.MZ_RAPORT (centrul de comandă), cu cache de 5 min.
(() => {

// ---------- Iconițe (doar dacă lipsesc) ----------
P.rain = P.rain || '<path d="M7 14.5A4.5 4.5 0 0 1 7.6 5.6 5.5 5.5 0 0 1 18 8a3.8 3.8 0 0 1-.5 6.5H7z"/><path d="M8 18l-1.5 3M12 18l-1.5 3M16 18l-1.5 3"/>';
P.leaf = P.leaf || '<path d="M5 19C5 10 10 5 20 4c0 10-5 15-15 15z"/><path d="M5 19l8-8"/>';
P.rocket = P.rocket || '<path d="M12 3c3 2.5 4 6 4 10l-4 4-4-4c0-4 1-7.5 4-10z"/><circle cx="12" cy="10" r="1.6"/><path d="M8 13l-3 3 1 3 3-1M16 13l3 3-1 3-3-1M10.5 17.5L9.5 21M13.5 17.5l1 3.5"/>';
P.star = P.star || '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.3l-5.6 3.1 1.1-6.3-4.5-4.4 6.2-.9z"/>';

// ---------- Utilitare comune ----------
window.MZ_RAPORT = window.MZ_RAPORT || {};
const RO = { lat: 45.9, lon: 25.0 };
const A = () => window.anim || {};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const memo = new Map();
// cache de 5 min; cererile în curs se partajează; erorile nu se țin în cache
function cache5(key, fn, ttl = 300000) {
  const c = memo.get(key);
  if (c && Date.now() - c.t < ttl) return c.p;
  const p = Promise.resolve().then(fn);
  const rec = { t: Date.now(), p };
  memo.set(key, rec);
  p.catch(() => { if (memo.get(key) === rec) memo.delete(key); });
  return p;
}
async function getJSON(url) {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error('sursa a răspuns cu eroarea ' + r.status + '.');
    return await r.json();
  } catch (e) {
    // fără CORS sau eroare directă: serverul descarcă în locul nostru
    const r = await api('/fetch?url=' + encodeURIComponent(url));
    if (r.status && r.status >= 400) throw new Error('sursa a răspuns cu eroarea ' + r.status + '.');
    return JSON.parse(r.text || 'null');
  }
}
const mzMsg = e => (e && e.message && !/fetch|network|Load failed|Failed/i.test(e.message) ? e.message : 'Verifică conexiunea la internet.');
const mzErr = (e, retry) => h('div', { class: 'cr-err' },
  h('div', { class: 'cr-et' }, 'Nu am putut încărca.'),
  h('div', { class: 'sub' }, mzMsg(e)),
  h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou'));
const mzDots = () => (A().dots ? A().dots() : h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
const hhmmU = t => new Date(t * 1000).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

let locP = null;
function getLoc() {
  if (!locP) locP = new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => res(null),
      { timeout: 9000, maximumAge: 600000 });
  });
  return locP;
}
// locația ta, sau România întreagă dacă nu e permisă
async function locOrRo() {
  const p = await getLoc();
  return p ? { lat: p.lat, lon: p.lon, nume: 'locația ta', ok: true }
    : { lat: RO.lat, lon: RO.lon, nume: 'România', ok: false };
}

// =====================================================================
// RADAR METEO
// =====================================================================
const RV_URL = 'https://api.rainviewer.com/public/weather-maps.json';
const RV_MAXZ = 7;
const OM_RAIN = (la, lo) => `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&minutely_15=precipitation&hourly=precipitation_probability&forecast_hours=6&timezone=auto`;

function mzRV() {
  return cache5('rv', async () => {
    const j = await getJSON(RV_URL);
    const past = ((j.radar && j.radar.past) || []).slice(-12).map(f => ({ ...f, prog: false }));
    const nowc = ((j.radar && j.radar.nowcast) || []).map(f => ({ ...f, prog: true }));
    const sat = ((j.satellite && j.satellite.infrared) || []).slice(-1)[0] || null;
    return { host: j.host, frames: [...past, ...nowc], sat };
  });
}
// prognoza de ploaie pe 6 ore (pași de 15 min), ora locală a locației
function mzRain(loc) {
  return cache5('rain:' + loc.lat.toFixed(2) + ',' + loc.lon.toFixed(2), async () => {
    const j = await getJSON(OM_RAIN(loc.lat.toFixed(4), loc.lon.toFixed(4)));
    const off = (j.utc_offset_seconds || 0) * 1000;
    const nowS = new Date(Date.now() + off).toISOString().slice(0, 16);
    const fromS = new Date(Date.now() + off - 15 * 60000).toISOString().slice(0, 16);
    const mt = j.minutely_15 || {};
    const pts = [];
    (mt.time || []).forEach((t, i) => {
      if (t >= fromS && pts.length < 24) pts.push({ t: t.slice(11, 16), mm: (mt.precipitation || [])[i] || 0 });
    });
    const hr = j.hourly || {};
    const hi = (hr.time || []).findIndex(t => t.slice(0, 13) === nowS.slice(0, 13));
    const prob = hi >= 0 ? (hr.precipitation_probability || [])[hi] : null;
    const acum = pts.length > 0 && pts[0].mm >= 0.1;
    const idx = pts.findIndex(p => p.mm >= 0.1);
    let text, nivel = 'ok';
    if (acum) { text = 'plouă acum'; nivel = pts[0].mm >= 2 ? 'alerta' : 'atentie'; }
    else if (idx > 0) { text = 'începe să plouă pe la ' + pts[idx].t; nivel = idx <= 8 ? 'atentie' : 'ok'; }
    else text = 'fără ploaie în următoarele 6 ore';
    return { pts, prob, acum, idx, ora: idx > 0 ? pts[idx].t : null, text, nivel };
  });
}
// URL-urile plăcilor RainViewer (format: {host}{path}/256/{z}/{x}/{y}/2/1_1.png)
const rvTile = (host, path, Z, x, y) => `${host}${path}/256/${Z}/${x}/${y}/2/1_1.png`;
const osmTile = (Z, x, y) => `https://tile.openstreetmap.org/${Z}/${x}/${y}.png`;

// Placă vie / rezumat: grilă 3x3 de plăci OSM cu radarul peste ea, centrată pe (lat, lon)
function mzGrid(lat, lon, Z, host, path) {
  const [nx, ny] = HartaMotor.llN(lat, lon), n = 2 ** Z;
  const tx = Math.floor(nx * n), ty = Math.floor(ny * n);
  const fx = nx * n - tx, fy = ny * n - ty;
  const inner = h('div', { class: 'mzr-gr', style: { transform: `translate(${(-(1 + fx) * 256).toFixed(1)}px,${(-(1 + fy) * 256).toFixed(1)}px)` } });
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const y = ty + j;
    if (y < 0 || y >= n) continue;
    const wx = (((tx + i) % n) + n) % n;
    const pos = { left: (i + 1) * 256 + 'px', top: (j + 1) * 256 + 'px' };
    inner.append(h('img', { class: 'mzr-gt', alt: '', draggable: 'false', src: osmTile(Z, wx, y), style: pos }));
    if (path) inner.append(h('img', { class: 'mzr-gt mzr-gr2', alt: '', draggable: 'false', src: rvTile(host, path, Z, wx, y), style: pos }));
  }
  return h('div', { class: 'mzr-lf' }, inner);
}

// Suprapunere pe harta HartaMotor: plăcile radar se poziționează după ancora (marker) pusă la o locație cunoscută
function mzDraw(st) {
  const M = st.M;
  if (!M || !st.frames.length || !st.ref) return;
  const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(st.ref.w.style.transform || '');
  if (!m) return;
  const rx = +m[1], ry = +m[2], W = M.el.clientWidth, H = M.el.clientHeight;
  const S = 256 * Math.pow(2, M.zoom);
  const [rnx, rny] = HartaMotor.llN(st.ref.la, st.ref.lo);
  const Lr = clamp(Math.round(M.zoom), 0, RV_MAXZ), n = 2 ** Lr, size = S / n;
  const x0 = Math.floor((rnx + (0 - rx) / S) * n), x1 = Math.floor((rnx + (W - rx) / S) * n);
  const y0 = Math.max(0, Math.floor((rny + (0 - ry) / S) * n)), y1 = Math.min(n - 1, Math.floor((rny + (H - ry) / S) * n));
  const want = new Set();
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const left = rx + (tx / n - rnx) * S, top = ry + (ty / n - rny) * S;
    const wx = ((tx % n) + n) % n;
    const jobs = st.frames.map((f, fi) => ({ key: f.path + '|' + Lr + '|' + tx + '|' + ty, url: rvTile(st.host, f.path, Lr, wx, ty), fi, sat: false }));
    if (st.sat) jobs.push({ key: st.sat.path + '|' + Lr + '|' + tx + '|' + ty, url: `${st.host}${st.sat.path}/256/${Lr}/${wx}/${ty}/0/0_0.png`, fi: -1, sat: true });
    for (const j of jobs) {
      want.add(j.key);
      let img = st.tiles.get(j.key);
      if (!img) {
        img = h('img', { class: 'mzr-t' + (j.sat ? ' sat' : ''), alt: '', draggable: 'false', src: j.url });
        st.ov.append(img); st.tiles.set(j.key, img);
      }
      img.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0) scale(${(size / 256).toFixed(4)})`;
      img.classList.toggle('vis', j.sat ? !!st.sat : j.fi === st.idx);
    }
  }
  for (const [k, img] of st.tiles) if (!want.has(k)) { img.remove(); st.tiles.delete(k); }
}
function mzSet(st, i) {
  if (!st.frames.length) return;
  st.idx = i;
  const f = st.frames[i];
  st.tl.value = i;
  st.lbl.textContent = (f.prog ? 'prognoză · ' : '') + hhmmU(f.time);
  mzDraw(st);
}
function mzPlay(st, on) {
  clearInterval(st.timer); st.timer = null;
  st.play = on;
  if (st.playBtn) st.playBtn.innerHTML = ic(on ? 'pause' : 'play', '');
  if (on && st.frames.length > 1) st.timer = setInterval(() => mzSet(st, (st.idx + 1) % st.frames.length), 650);
}
async function mzLoad(st) {
  st.err.replaceChildren();
  try {
    const d = await mzRV();
    st.host = d.host; st.satF = d.sat;
    st.frames = d.frames;
    st.tl.max = Math.max(0, d.frames.length - 1);
    if (!st.frames.length) { st.lbl.textContent = 'fără date radar acum'; return; }
    mzSet(st, st.frames.length - 1);
    mzPlay(st, st.play);
  } catch (e) {
    st.err.replaceChildren(mzErr(e, () => mzLoad(st)));
  }
}
// pune locația pe hartă (marker unic) și, opțional, zboară spre ea
function mzLocate(st, p, fly) {
  st.ref.move(p.lat, p.lon);
  if (st.me) st.me.remove();
  st.me = st.M.addMarker(p.lat, p.lon, h('div', { class: 'mzr-me' }));
  if (fly) st.M.flyTo(p.lat, p.lon, 8, 1400);
}
async function mzRainPage(st) {
  const box = st.rainBox;
  box.replaceChildren(mzDots());
  try {
    const loc = await locOrRo();
    const r = await mzRain(loc);
    const max = Math.max(0.5, ...r.pts.map(p => p.mm));
    const bars = h('div', { class: 'mzr-bars' });
    const bi = [];
    r.pts.forEach((p, k) => {
      const i = h('i', { style: { transitionDelay: (k * 28) + 'ms' } });
      bi.push([i, p]);
      bars.append(h('div', { class: 'mzr-b' }, h('div', { class: 'mzr-bc' }, i), h('small', {}, k % 4 === 0 ? p.t : '')));
    });
    box.replaceChildren(
      h('div', { class: 'mzr-rk' }, loc.ok ? 'în jurul tău' : 'centrul României (locația nu e disponibilă)'),
      h('div', { class: 'mzr-rt' }, r.text),
      h('div', { class: 'mzr-rs' }, r.prob != null ? `probabilitate acum: ${r.prob}%` : 'prognoză pe 15 minute'),
      bars,
      h('div', { class: 'small', style: { marginTop: '10px', color: 'var(--sub)' } }, 'bare = ploaia prevăzută pe 15 minute, în mm'));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const [i, p] of bi) i.style.height = Math.max(3, p.mm / max * 100) + '%';
    }));
  } catch (e) {
    box.replaceChildren(mzErr(e, () => mzRainPage(st)));
  }
}

register({
  id: 'meteoradar', name: 'Radar meteo', icon: 'rain', color: '#1ba1e2',
  build(el, st) {
    st.root = el; st.frames = []; st.tiles = new Map(); st.idx = 0; st.play = true; st.sat = false;
    if (!window.HartaMotor) { el.append(h('div', { class: 'app-body' }, h('div', { class: 'cr-err' }, h('div', { class: 'cr-et' }, 'Harta nu e încărcată.')))); return; }
    const mapHost = h('div', { class: 'hm-full' });
    st.M = HartaMotor.create(mapHost, {});
    st.ref = st.M.addMarker(RO.lat, RO.lon, h('i'));
    st.ov = h('div', { class: 'mzr-ov' });
    st.M.el.insertBefore(st.ov, st.M.el.querySelector('.hm-ui'));
    st.M.onRender(() => mzDraw(st));
    st.M.setView(RO.lat, RO.lon, 6);

    st.lbl = h('div', { class: 'mzr-lb' }, 'se încarcă…');
    st.tl = h('input', { type: 'range', min: '0', max: '0', value: '0', 'aria-label': 'cadru radar', oninput: e => { mzPlay(st, false); mzSet(st, +e.target.value); } });
    st.playBtn = h('button', { class: 'round mzr-play', 'aria-label': 'redare sau pauză', onclick: () => mzPlay(st, !st.play) });
    st.err = h('div', { class: 'mzr-msg' });
    const tlBox = h('div', { class: 'mzr-tl' }, h('div', { class: 'mzr-tr' }, st.playBtn, st.tl), st.lbl);

    const p1 = h('div', { class: 'mzr-p1' }, mapHost, tlBox, st.err);
    st.rainBox = h('div', { class: 'mzr-rain' });
    const pv = pivot('RADAR METEO', [
      { title: 'radar', el: p1, onShow: () => { mzDraw(st); mzPlay(st, st.play); } },
      { title: 'ploaie', el: st.rainBox, onShow: () => mzRainPage(st) },
    ]);
    st.pv = pv;
    el.append(pv, appbar([
      { icon: 'refresh', label: 'reîmprospătează', run: () => { memo.delete('rv'); mzLoad(st); } },
      { icon: 'locate', label: 'locul meu', run: async () => {
        const p = await getLoc();
        if (!p) { toast('Nu am locația ta. Permite-o în browser.'); return; }
        mzLocate(st, p, true);
      } },
      { icon: 'bell', label: prefs.radar_alerta ? 'alertă ploaie: pornită' : 'alertă ploaie', run: () => { prefs.radar_alerta = !prefs.radar_alerta; savePrefs(); toast(prefs.radar_alerta ? 'Te anunț când începe să plouă în jurul tău.' : 'Alerta de ploaie e oprită.'); } },
      { icon: 'rain', label: 'nori', run: () => { if (!st.satF) { toast('Nu există date de nori din satelit acum.'); return; } st.sat = !st.sat; mzDraw(st); } },
    ]));
  },
  show(el, st) {
    if (!st.M) return;
    if (!st.frames.length) mzLoad(st);
    else { mzDraw(st); mzPlay(st, st.play); }
    if (!st.located) { st.located = true; getLoc().then(p => { if (p && st.M) mzLocate(st, p, true); }); }
  },
  hide(el, st) { clearInterval(st.timer); st.timer = null; },
  kill(st) { clearInterval(st.timer); if (st.M) st.M.destroy(); st.M = null; st.tiles && st.tiles.clear(); },
  async live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const loc = await locOrRo();
    const [rv, rain] = await Promise.all([mzRV(), mzRain(loc)]);
    const last = rv.frames[rv.frames.length - 1];
    if (last) {
      const key = last.path + '|' + loc.lat.toFixed(2) + ',' + loc.lon.toFixed(2);
      if (L._k !== key) { L._k = key; L.front.replaceChildren(mzGrid(loc.lat, loc.lon, 6, rv.host, last.path)); }
    }
    L.back.replaceChildren(h('div', { class: 'small' }, loc.ok ? 'ploaie în jurul tău' : 'ploaie în România'), h('div', { class: 'mid' }, rain.text));
    L.hasBack = L.size === 'm';
    if (L.size === 'w' && !L._tx) {
      L._tx = h('div', { class: 'wg-t', style: { position: 'absolute', left: 0, right: 0, bottom: '24px', padding: '16px 10px 4px', background: 'linear-gradient(transparent,rgba(0,0,0,.75))', fontSize: '16px', zIndex: 2 } });
      L.tile.append(L._tx);
    }
    if (L._tx) L._tx.textContent = rain.text + (rain.prob != null ? ' · șanse ' + Math.round(rain.prob) + '%' : '');
    if (prefs.radar_alerta && rain.ora && rain.idx > 0 && rain.idx <= 3) {
      const k = new Date().toISOString().slice(0, 13);
      if (prefs.radar_alerta_k !== k) { prefs.radar_alerta_k = k; savePrefs(); notify('Ploaie în curând', rain.text + (loc.ok ? '' : ' (în România)')); }
    }
  },
});

// =====================================================================
// CALITATEA AERULUI
// =====================================================================
const AQ_VARS = 'european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide,uv_index,alder_pollen,birch_pollen,grass_pollen,ragweed_pollen';
const AQ_URL = (la, lo) => `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&current=${AQ_VARS}&hourly=european_aqi,pm2_5&timezone=auto&forecast_days=3`;
const GEO_URL = q => 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&language=ro&count=5';
// [limita superioară, nume, culoare, fața: 1 zâmbește, 0 neutră, -1 se încruntă]
const AQ_NIV = [
  [20, 'bun', '#60a917', 1], [40, 'acceptabil', '#a4c400', 1], [60, 'moderat', '#f0a30a', 0],
  [80, 'slab', '#fa6800', -1], [100, 'foarte slab', '#e51400', -1], [Infinity, 'extrem de slab', '#a20025', -1],
];
const aqNiv = v => { const r = AQ_NIV.find(x => v <= x[0]) || AQ_NIV[5]; return { nume: r[1], col: r[2], fata: r[3] }; };
// [cheie, nume, unitate, prag OMS (ghid 2021, medie)]
const AQ_POL = [
  ['pm2_5', 'PM2.5', 'µg/m³', 15], ['pm10', 'PM10', 'µg/m³', 45], ['nitrogen_dioxide', 'dioxid de azot', 'µg/m³', 25],
  ['ozone', 'ozon', 'µg/m³', 100], ['sulphur_dioxide', 'dioxid de sulf', 'µg/m³', 40], ['carbon_monoxide', 'monoxid de carbon', 'µg/m³', 4000],
];
const AQ_POLEN = [['alder_pollen', 'arin'], ['birch_pollen', 'mesteacăn'], ['grass_pollen', 'ierburi'], ['ragweed_pollen', 'ambrozie']];
const polNiv = v => (v < 10 ? 'scăzut' : v < 50 ? 'mediu' : v < 200 ? 'ridicat' : 'foarte ridicat');
const uvTxt = u => (u == null ? 'fără date' : u < 3 ? 'radiație mică: nu e nevoie de protecție specială'
  : u < 6 ? 'moderat: pălărie și cremă SPF 30' : u < 8 ? 'ridicat: evită soarele de la prânz, cremă SPF 50'
  : 'foarte ridicat: stai la umbră, ochelari și cremă SPF 50+');
const FATA_PATH = { 1: 'M11 23q9 9 18 0', 0: 'M12 27h16', '-1': 'M11 31q9-9 18 0' };
const aqFata = f => h('span', { class: 'aer-fata', html: `<svg viewBox="0 0 40 40"><circle cx="14" cy="15" r="2.6" class="f"/><circle cx="26" cy="15" r="2.6" class="f"/><path d="${FATA_PATH[f]}"/></svg>` });

function aqData(loc, force) {
  const key = 'aq:' + loc.lat.toFixed(2) + ',' + loc.lon.toFixed(2);
  if (force) memo.delete(key);
  return cache5(key, async () => {
    const j = await getJSON(AQ_URL(loc.lat.toFixed(4), loc.lon.toFixed(4)));
    return { cur: j.current || {}, hr: j.hourly || {} };
  });
}
function aqChart(hr, nowT) {
  const vals = hr.european_aqi || [], N = vals.length;
  if (N < 2) return h('div', { class: 'small' }, 'fără grafic');
  const W = 300, H = 120, mx = Math.max(100, ...vals.filter(x => x != null));
  let d = '';
  vals.forEach((v, i) => {
    if (v == null) return;
    d += (d ? 'L' : 'M') + (i / (N - 1) * W).toFixed(1) + ' ' + (H - (v / mx) * (H - 10) - 5).toFixed(1);
  });
  const nowI = Math.max(0, (hr.time || []).findIndex(t => t.slice(0, 13) === nowT.slice(0, 13)));
  const nx = (nowI / (N - 1) * W).toFixed(1);
  const box = h('div', { class: 'aer-chart' });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="aer-chs"><path class="aer-ar" d="${d}L${W} ${H}L0 ${H}Z"/><path class="aer-ln" pathLength="1" d="${d}"/><line class="aer-now" x1="${nx}" x2="${nx}" y1="0" y2="${H}"/></svg>`;
  box.append(h('div', { class: 'aer-axis' }, h('span', {}, 'azi'), h('span', {}, 'mâine'), h('span', {}, 'poimâine')));
  requestAnimationFrame(() => requestAnimationFrame(() => { const p = box.querySelector('.aer-ln'); if (p) p.classList.add('go'); }));
  return box;
}
function aqView(d) {
  const c = d.cur, v = c.european_aqi, lv = aqNiv(v);
  const num = h('div', { class: 'aer-num', style: { color: lv.col } }, v == null ? '—' : '0');
  const svgW = h('div', { html: '<svg viewBox="0 0 200 200"><circle class="aer-bg" cx="100" cy="100" r="88"/><circle class="aer-fg" cx="100" cy="100" r="88"/></svg>' });
  const fg = svgW.querySelector('.aer-fg');
  fg.style.stroke = lv.col; fg.style.strokeDasharray = '552.9'; fg.style.strokeDashoffset = '552.9';
  const ring = h('div', { class: 'aer-ring' }, svgW, num);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (v != null) {
      fg.style.strokeDashoffset = (552.9 * (1 - clamp(v, 0, 150) / 150)).toFixed(1);
      if (A().count) A().count(num, 0, v, 1400, x => String(Math.round(x)));
      else num.textContent = String(Math.round(v));
    }
  }));
  const top = h('div', { class: 'aer-top' }, ring,
    h('div', { class: 'aer-lv', style: { color: lv.col } }, aqFata(lv.fata), h('span', {}, v == null ? 'fără date' : lv.nume)),
    h('div', { class: 'small', style: { textAlign: 'center', color: 'var(--sub)', marginTop: '4px' } }, 'indicele european al calității aerului'));

  const cards = AQ_POL.map(([k, nume, u, pr]) => {
    const val = c[k];
    const pct = val == null ? 0 : val / pr * 100;
    const col = pct <= 100 ? '#60a917' : pct <= 150 ? '#f0a30a' : '#e51400';
    const bar = h('i', { style: { background: col } });
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = clamp(pct, 0, 100) + '%'; }));
    return h('div', { class: 'aer-card' },
      h('div', { class: 'aer-cn' }, nume),
      h('div', { class: 'aer-cv' }, val == null ? '—' : String(Math.round(val * 10) / 10), h('small', {}, u)),
      h('div', { class: 'aer-bar' }, bar),
      h('div', { class: 'small', style: { color: 'var(--sub)', marginTop: '6px' } }, val == null ? '' : Math.round(pct) + '% din pragul OMS'));
  });

  const pollen = AQ_POLEN.filter(([k]) => c[k] != null).map(([k, nume]) =>
    h('div', { class: 'aer-chip' }, h('span', { html: ic('leaf', '') }), h('span', {}, nume), h('small', { style: { color: 'var(--sub)' } }, polNiv(c[k]))));

  const uv = c.uv_index;
  const sfat = v == null ? null : v <= 20 ? 'Aer curat: aerisește liniștit și bucură-te de o plimbare sau de sport afară.'
    : v <= 40 ? 'Aer acceptabil: poți face mișcare afară; persoanele foarte sensibile (astm, alergii) să fie atente.'
    : v <= 60 ? 'Aer moderat: persoanele sensibile să evite efortul prelungit afară.'
    : v <= 80 ? 'Aer slab: redu efortul în aer liber și aerisește scurt, în afara orelor de trafic.'
    : 'Aer rău: stai cât mai mult în casă cu geamurile închise; la nevoie, mască FFP2.';
  return h('div', { class: 'aer-pg-in' },
    top,
    sfat ? h('div', { class: 'aer-sfat' }, h('b', {}, 'ce poți face'), sfat) : null,
    h('div', { class: 'aer-h' }, 'poluanți'),
    h('div', { class: 'aer-grid' }, ...cards),
    h('div', { class: 'aer-h' }, 'polen'),
    pollen.length ? h('div', { class: 'aer-pol' }, ...pollen) : h('div', { class: 'small', style: { color: 'var(--sub)' } }, 'fără date de polen acum'),
    h('div', { class: 'aer-h' }, 'ultraviolete'),
    h('div', { class: 'aer-card' }, h('div', { class: 'aer-cv' }, uv == null ? '—' : String(Math.round(uv * 10) / 10)), h('div', { class: 'small' }, uvTxt(uv))),
    h('div', { class: 'aer-h' }, 'următoarele 3 zile'),
    aqChart(d.hr, c.time || ''));
}
async function aqFill(box, city, force) {
  box.replaceChildren(mzDots());
  try {
    const loc = city.loc ? await locOrRo() : city;
    const d = await aqData(loc, force);
    box.replaceChildren(aqView(d));
    if (A().stagger) A().stagger(box.querySelector('.aer-pg-in'));
    box._ok = Date.now();
  } catch (e) {
    box.replaceChildren(mzErr(e, () => aqFill(box, city, true)));
  }
}
function aqRender(st) {
  const cities = [{ nume: 'aici', loc: true }, ...(prefs.aer_orase || [])];
  st.cities = cities;
  st.boxes = cities.map(() => h('div', { class: 'aer-pg' }));
  const pages = cities.map((c, i) => ({ title: c.nume, el: st.boxes[i], onShow: () => { st.cur = i; if (!st.boxes[i]._ok) aqFill(st.boxes[i], c); } }));
  st.wrap.replaceChildren(pivot('CALITATEA AERULUI', pages));
}
function aqEnsure(st) {
  const i = st.cur || 0, c = st.cities && st.cities[i];
  if (c) aqFill(st.boxes[i], c);
}
async function aqAdd(st) {
  const q = await ask('oraș sau localitate', '');
  if (!q || !q.trim()) return;
  try {
    const j = await getJSON(GEO_URL(q.trim()));
    const res = j.results || [];
    if (!res.length) { toast('Niciun oraș cu numele acesta.'); return; }
    sheet('alege localitatea', res.map(r => ({
      label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
      run: () => { prefs.aer_orase = [...(prefs.aer_orase || []), { nume: r.name, lat: r.latitude, lon: r.longitude }]; savePrefs(); aqRender(st); },
    })));
  } catch (e) { toast(mzMsg(e)); }
}
async function aqRemove(st) {
  const i = (st.cur || 0) - 1;
  const list = prefs.aer_orase || [];
  if (i < 0 || !list[i]) { toast('Locația ta nu se poate șterge.'); return; }
  const ok = await confirmBox('Ștergi orașul?', list[i].nume, 'șterge');
  if (!ok) return;
  prefs.aer_orase = list.filter((_, k) => k !== i); savePrefs(); aqRender(st);
}

register({
  id: 'aer', name: 'Calitatea aerului', icon: 'leaf', color: '#60a917',
  build(el, st) {
    st.root = el; st.cur = 0;
    st.wrap = h('div', { class: 'aer-wrap' });
    el.append(st.wrap, appbar([
      { icon: 'refresh', label: 'reîmprospătează', run: () => { const i = st.cur || 0, c = st.cities[i]; if (c) aqFill(st.boxes[i], c, true); } },
      { icon: 'plus', label: 'oraș nou', run: () => aqAdd(st) },
      { icon: 'trash', label: 'șterge oraș', run: () => aqRemove(st) },
    ]));
    aqRender(st);
  },
  show(el, st) { aqEnsure(st); },
  async live(L) {
    const loc = await locOrRo();
    const d = await aqData(loc);
    const c = d.cur, v = c.european_aqi, lv = aqNiv(v);
    const vv = v == null ? '—' : String(Math.round(v));
    const uvv = c.uv_index == null ? '—' : String(Math.round(c.uv_index * 10) / 10);
    const key = vv + lv.nume + L.size;
    if (L._k !== key) {
      L._k = key;
      if (L.size === 'w') {
        const pol = AQ_POLEN.filter(([k]) => c[k] != null).sort((a, b) => c[b[0]] - c[a[0]])[0];
        L.front.replaceChildren(WG.box(
          WG.row(WG.sp(h('div', { class: 'wg-k' }, 'calitatea aerului · ' + (loc.ok ? 'aici' : 'România'))), WG.btn('refresh', 'actualizează', () => { aqData(loc, true).then(() => { L._k = ''; APPS.aer.live(L); }, () => toast('Nu am conexiune.')); })),
          WG.row(h('div', { class: 'big', style: { fontSize: '56px' } }, vv), WG.sp(h('div', { class: 'wg-t', style: { fontSize: '18px' } }, lv.nume),
            h('div', { class: 'wg-k' }, 'UV ' + uvv + (pol ? ' · polen ' + pol[1] + ': ' + polNiv(c[pol[0]]) : ''))))));
      } else L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '60px' } }, vv), h('div', { class: 'small' }, lv.nume));
    }
    const top = AQ_POL.map(([k, nume, , pr]) => ({ nume, v: c[k], r: c[k] / pr })).filter(x => x.v != null).sort((a, b) => b.r - a.r)[0];
    L.back.replaceChildren(h('div', { class: 'small' }, 'cel mai mare poluant'), h('div', { class: 'mid' }, top ? top.nume : '—'), h('div', { class: 'small' }, top ? Math.round(top.r * 100) + '% din pragul OMS' : ''));
    L.hasBack = !!top && L.size === 'm';
    const day = new Date().toISOString().slice(0, 10);
    if (v != null && v > 80 && prefs.aer_notif !== day) {
      prefs.aer_notif = day; savePrefs();
      notify('Aer nesănătos', `AQI ${Math.round(v)} (${lv.nume}) ${loc.ok ? 'aici' : 'în România'}`);
    }
  },
});

// =====================================================================
// LANSĂRI SPAȚIALE
// =====================================================================
const LL_TRIM = r => ({
  id: r.id, name: r.name || '', net: r.net || '', status: (r.status && r.status.abbrev) || '', statusNume: (r.status && r.status.name) || '',
  img: (r.image && r.image.image_url) || (r.rocket && r.rocket.configuration && r.rocket.configuration.image && r.rocket.configuration.image.image_url) || null,
  racheta: (r.rocket && r.rocket.configuration && (r.rocket.configuration.full_name || r.rocket.configuration.name)) || '',
  misiune: (r.mission && r.mission.name) || '', descriere: (r.mission && r.mission.description) || '',
  orbita: (r.mission && r.mission.orbit && r.mission.orbit.name) || '',
  loc: (r.pad && r.pad.location && r.pad.location.name) || (r.pad && r.pad.name) || '',
  lat: r.pad ? parseFloat(r.pad.latitude) : NaN, lon: r.pad ? parseFloat(r.pad.longitude) : NaN,
  agentie: (r.launch_service_provider && r.launch_service_provider.name) || '',
  video: (r.vid_urls && r.vid_urls[0] && r.vid_urls[0].url) || null,
});
async function lnsFetch(p) {
  let err = null;
  for (const v of ['2.3.0', '2.2.0']) {
    try { return await getJSON(`https://ll.thespacedevs.com/${v}/${p}`); } catch (e) { err = e; }
  }
  throw err;
}
async function lnsUpcoming(force) {
  const c = prefs.lansari_cache;
  if (!force && c && Date.now() - c.t < 30 * 60000 && c.d && c.d.length) return c.d;
  let j;
  try { j = await lnsFetch('launches/upcoming/?limit=20&mode=detailed'); }
  catch (e) { if (c && c.d && c.d.length) return c.d; throw e; } // sursa limitează cererile: arăt ultima listă salvată
  const d = (j.results || []).map(LL_TRIM).sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
  prefs.lansari_cache = { t: Date.now(), d }; savePrefs();
  return d;
}
const lnsPast = () => cache5('lns:past', async () => {
  const j = await lnsFetch('launches/previous/?limit=15&mode=detailed');
  return (j.results || []).map(LL_TRIM);
});
const lnsNext = list => list.find(x => Date.parse(x.net) > Date.now() - 3 * 3600e3) || list[0] || null;
function lnsScurt(ms) {
  if (ms < 0) return 'în curs';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60);
  return d ? `T−${d}z ${hh}h` : hh ? `T−${hh}h ${mm}min` : `T−${mm}min ${s % 60}s`;
}
const lnsStatCol = s => ({ Go: '#60a917', TBD: '#f0a30a', TBC: '#f0a30a', Hold: '#e51400', Success: '#60a917', Failure: '#e51400', 'Partial Failure': '#fa6800', 'In Flight': '#1ba1e2' })[s] || 'var(--sub)';
const lnsStatTxt = s => ({ Success: 'succes', Failure: 'eșec', 'Partial Failure': 'eșec parțial' })[s] || s || '—';
const lnsFmt = iso => { const t = Date.parse(iso); return isNaN(t) ? '' : new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

// cifre care se rotesc ca un afișaj mecanic (fiecare caracter e un span; se schimbă doar cele care s-au modificat)
function lnsDigits(box, ms) {
  if (ms < 0) { box.textContent = 'în curs'; box._c = null; return; }
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const str = [d, hh, mm, ss].map(v => String(v).padStart(2, '0')).join(':');
  if (!box._c || box._c.length !== str.length) {
    box._c = [...str].map(ch => h('span', { class: ch === ':' ? 'lns-sep' : 'lns-dg' }, ch));
    box.replaceChildren(...box._c);
  }
  [...str].forEach((ch, i) => {
    const c = box._c[i];
    if (c.textContent === ch) return;
    c.textContent = ch;
    if (ch !== ':') { c.classList.remove('fl'); void c.offsetWidth; c.classList.add('fl'); }
  });
}
function lnsTick(st) {
  if (!st.root) return;
  st.root.querySelectorAll('[data-net]').forEach(n => {
    const ms = Date.parse(n.dataset.net) - Date.now();
    if (n.classList.contains('lns-dgbox')) lnsDigits(n, ms);
    else n.textContent = lnsScurt(ms);
  });
}
function lnsStele(list) {
  const stea = prefs.lansari_stea || {}, nt = prefs.lansari_notif || {};
  let ch = false;
  for (const l of list) {
    if (!stea[l.id] || nt[l.id]) continue;
    const ms = Date.parse(l.net) - Date.now();
    if (ms > 0 && ms <= 10 * 60e3) { nt[l.id] = 1; ch = true; notify('Lansare în 10 min', l.name); }
  }
  if (ch) { prefs.lansari_notif = nt; savePrefs(); }
}
function lnsRow(x, past) {
  const thumb = { backgroundImage: x.img ? `url("${x.img}")` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' };
  const sub = past
    ? h('div', { class: 't2' }, h('span', { style: { color: lnsStatCol(x.status) } }, lnsStatTxt(x.status)), ' · ' + lnsFmt(x.net))
    : h('div', { class: 't2' }, h('span', { style: { color: lnsStatCol(x.status) } }, x.status || '—'), ' · ', h('span', { 'data-net': x.net }, lnsScurt(Date.parse(x.net) - Date.now())));
  const fav = past ? null : h('button', { class: 'lns-fav' + ((prefs.lansari_stea || {})[x.id] ? ' on' : ''), 'aria-label': 'anunță-mă', html: ic('star', ''), onclick: e => {
    e.stopPropagation();
    const m = { ...(prefs.lansari_stea || {}) }; if (m[x.id]) delete m[x.id]; else m[x.id] = true;
    prefs.lansari_stea = m; savePrefs(); fav.classList.toggle('on', !!m[x.id]);
    toast(m[x.id] ? 'Te anunț cu 10 minute înainte.' : 'Steaua a fost scoasă.');
  } });
  return h('div', { class: 'item lns-it', onclick: () => lnsDetalii(x) },
    h('div', { class: 'sq', style: thumb }),
    h('div', { class: 'tx' }, h('div', { class: 't1' }, x.name), sub), fav);
}
function lnsRenderUp(st, list) {
  const n = lnsNext(list);
  if (!n) { st.upBox.replaceChildren(h('div', { class: 'empty' }, 'nicio lansare programată acum.')); return; }
  const hero = h('div', { class: 'lns-hero', style: { backgroundImage: n.img ? `url("${n.img}")` : 'none' }, onclick: () => lnsDetalii(n) },
    h('div', { class: 'lns-hg' }),
    h('div', { class: 'lns-hr' }, n.racheta || 'rachetă necunoscută'),
    h('div', { class: 'lns-hn' }, n.name),
    h('div', { class: 'lns-hl' }, n.loc),
    h('div', { class: 'lns-cd' }, h('span', { class: 'lns-pre' }, 'T−'), h('span', { class: 'lns-dgbox', 'data-net': n.net })));
  const doarStea = !!st.doarStea, stea = prefs.lansari_stea || {};
  const rows = list.filter(x => x !== n && (!doarStea || stea[x.id])).map(x => lnsRow(x, false));
  const flt = h('div', { class: 'lns-flt' },
    h('button', { class: 'lns-fl' + (doarStea ? '' : ' on'), onclick: () => { st.doarStea = false; lnsRenderUp(st, list); } }, 'toate'),
    h('button', { class: 'lns-fl' + (doarStea ? ' on' : ''), onclick: () => { st.doarStea = true; lnsRenderUp(st, list); } }, '★ urmărite'));
  st.upBox.replaceChildren(hero, flt, ...(rows.length ? rows : [h('div', { class: 'empty' }, 'nicio lansare urmărită. Apasă steaua de lângă o lansare.')]));
  lnsTick(st);
  if (A().stagger && !st._nr) { A().stagger(st.upBox); st._nr = 1; }
}
async function lnsLoad(st, force) {
  if (!force && st.list && Date.now() - st.t < 30 * 60000) return;
  if (!st.list) st.upBox.replaceChildren(mzDots());
  try {
    st.list = await lnsUpcoming(force); st.t = Date.now();
    lnsRenderUp(st, st.list);
    lnsStele(st.list);
  } catch (e) {
    st.upBox.replaceChildren(mzErr(e, () => lnsLoad(st, true)));
  }
}
async function lnsLoadPast(st) {
  st.pastBox.replaceChildren(mzDots());
  try {
    const l = await lnsPast();
    st.pastBox.replaceChildren(...(l.length ? l.map(x => lnsRow(x, true)) : [h('div', { class: 'empty' }, 'nicio lansare recentă.')]));
    if (A().stagger) A().stagger(st.pastBox);
  } catch (e) {
    st.pastBox.replaceChildren(mzErr(e, () => lnsLoadPast(st)));
  }
}

function lnsDetalii(l) {
  layer((el, close) => {
    let M = null;
    const stea = () => !!(prefs.lansari_stea || {})[l.id];
    const mapHost = h('div', { class: 'hm-full lns-map' });
    const starBtn = h('button', { class: 'round lns-star' + (stea() ? ' on' : ''), 'aria-label': 'marchează cu stea', onclick: () => {
      const s = { ...(prefs.lansari_stea || {}) };
      if (s[l.id]) delete s[l.id]; else s[l.id] = true;
      prefs.lansari_stea = s; savePrefs();
      starBtn.classList.toggle('on', !!s[l.id]);
      toast(s[l.id] ? 'Îți spun cu 10 min înainte.' : 'Steaua a fost scoasă.');
    } }, ic('star', ''));
    const cd = h('div', { class: 'lns-dcd', 'data-net': l.net }, lnsScurt(Date.parse(l.net) - Date.now()));
    const iv = setInterval(() => { cd.textContent = lnsScurt(Date.parse(l.net) - Date.now()); }, 1000);
    const head = h('div', { class: 'lns-dh', style: { backgroundImage: l.img ? `url("${l.img}")` : 'none' } });
    const body = h('div', { class: 'lns-dl' },
      head,
      h('div', { class: 'lns-hr' }, l.racheta || '—'),
      h('h2', { class: 'lns-dt' }, l.name),
      cd,
      h('div', { class: 'small', style: { color: 'var(--sub)', marginTop: '6px' } }, [lnsFmt(l.net), l.statusNume].filter(Boolean).join(' · ')),
      l.misiune ? h('div', { class: 'lns-dm' }, l.misiune) : null,
      l.descriere ? h('div', { class: 'lns-dd' }, l.descriere) : null,
      l.orbita ? h('div', { class: 'small' }, 'orbită: ' + l.orbita) : null,
      l.agentie ? h('div', { class: 'small' }, 'operator: ' + l.agentie) : null,
      l.loc ? h('div', { class: 'small' }, 'loc: ' + l.loc) : null,
      Number.isFinite(l.lat) && Number.isFinite(l.lon) ? mapHost : null);
    el.classList.add('lns-lay');
    el._onclose = () => { clearInterval(iv); if (M) M.destroy(); };
    el.append(body, appbar([
      { icon: 'back', label: 'înapoi', run: close },
      { icon: 'star', label: 'stea', run: () => starBtn.click() },
      { icon: 'play', label: 'privește live', run: () => { if (l.video) window.open(l.video, '_blank', 'noopener'); else toast('Nu există transmisie live.'); } },
    ]));
    if (Number.isFinite(l.lat) && Number.isFinite(l.lon) && window.HartaMotor) {
      requestAnimationFrame(() => {
        M = HartaMotor.create(mapHost, {});
        M.setView(l.lat, l.lon, 5);
        M.addMarker(l.lat, l.lon, h('div', { class: 'lns-pin' }));
      });
    }
  }, '');
}

register({
  id: 'lansari', name: 'Lansări spațiale', icon: 'rocket', color: '#2b1d4f',
  build(el, st) {
    st.root = el; st.t = 0;
    st.upBox = h('div', { class: 'lns-pg' });
    st.pastBox = h('div', { class: 'lns-pg' });
    const pv = pivot('LANSĂRI', [
      { title: 'următoare', el: st.upBox, onShow: () => lnsLoad(st, false) },
      { title: 'trecute', el: st.pastBox, onShow: () => lnsLoadPast(st) },
    ]);
    el.append(pv, appbar([{ icon: 'refresh', label: 'reîmprospătează', run: () => lnsLoad(st, true) }]));
  },
  show(el, st) {
    lnsLoad(st, false);
    clearInterval(st.tm);
    st.tm = setInterval(() => lnsTick(st), 1000);
  },
  hide(el, st) { clearInterval(st.tm); st.tm = null; },
  kill(st) { clearInterval(st.tm); },
  async live(L) {
    const list = await lnsUpcoming(false).catch(() => []);
    lnsStele(list);
    const n = lnsNext(list);
    if (!n) { L.hasBack = false; return; }
    if (L.size === 's') { L.hasBack = false; return; }
    const star = () => !!(prefs.lansari_stea || {})[n.id];
    const cd = h('div', { class: 'wg-v lns-lcd', style: { fontSize: L.size === 'w' ? '40px' : '28px', fontWeight: 200 } });
    L.tile.dataset.t0 = Date.parse(n.net);   // fumul de la T-0 (lib/vii.js)
    // pe placă: numărătoare cu secunde, mereu de aceeași lungime (contorul se derulează cifră cu cifră)
    const p2 = v => String(v).padStart(2, '0');
    const cdTxt = ms => { if (ms < 0) return 'în curs'; const s = Math.floor(ms / 1000), d = Math.floor(s / 86400); return 'T−' + (d ? d + 'z ' : '') + p2(Math.floor(s % 86400 / 3600)) + ':' + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60); };
    const tick = () => { if (!L.tile.isConnected) { clearInterval(L._iv); return; } cd.textContent = cdTxt(Date.parse(n.net) - Date.now()); };
    tick(); clearInterval(L._iv); L._iv = setInterval(tick, 1000);
    const sb = WG.btn('star', 'anunță-mă', () => {
      const m = { ...(prefs.lansari_stea || {}) }; if (m[n.id]) delete m[n.id]; else m[n.id] = true;
      prefs.lansari_stea = m; savePrefs(); sb.style.background = m[n.id] ? '#f0a30a' : ''; toast(m[n.id] ? 'Te anunț cu 10 min înainte.' : 'Steaua a fost scoasă.');
    });
    if (star()) sb.style.background = '#f0a30a';
    L.front.replaceChildren(WG.box(
      WG.row(WG.sp(h('div', { class: 'wg-k' }, n.racheta || 'lansare')), L.size === 'w' ? sb : null),
      h('div', {}, cd, h('div', { class: 'wg-t' }, n.name))));
    if (n.img) {
      L.back.replaceChildren(h('div', { class: 'photo', style: { backgroundImage: `url("${n.img}")` } }));
      L.hasBack = L.size === 'm';
    } else L.hasBack = false;
  },
});

// ---------- Rezumate pentru centrul de comandă (rapide, cu cache de 5 min) ----------
const raportSafe = (titlu, fn) => async () => {
  try { return await fn(); }
  catch (e) { return { titlu, valoare: '—', detaliu: mzMsg(e), nivel: 'atentie' }; }
};
MZ_RAPORT.meteoradar = raportSafe('Radar meteo', async () => {
  const loc = await locOrRo();
  const r = await mzRain(loc);
  return {
    titlu: 'Radar meteo',
    valoare: r.acum ? 'plouă acum' : (r.ora ? 'ploaie ' + r.ora : 'fără ploaie'),
    detaliu: loc.ok ? 'în jurul tău, următoarele 6 ore' : 'centrul României, următoarele 6 ore',
    nivel: r.nivel,
  };
});
MZ_RAPORT.aer = raportSafe('Calitatea aerului', async () => {
  const loc = await locOrRo();
  const d = await aqData(loc);
  const v = d.cur.european_aqi, lv = aqNiv(v);
  return {
    titlu: 'Calitatea aerului',
    valoare: v == null ? '—' : String(Math.round(v)),
    detaliu: (v == null ? 'fără date' : lv.nume) + ' · ' + (loc.ok ? 'aici' : 'România'),
    nivel: v == null ? 'ok' : v <= 40 ? 'ok' : v <= 80 ? 'atentie' : 'alerta',
  };
});
MZ_RAPORT.lansari = raportSafe('Lansări spațiale', async () => {
  const list = await lnsUpcoming(false);
  const n = lnsNext(list);
  if (!n) return { titlu: 'Lansări spațiale', valoare: '—', detaliu: 'nicio lansare programată', nivel: 'ok' };
  const ms = Date.parse(n.net) - Date.now();
  return {
    titlu: 'Lansări spațiale',
    valoare: lnsScurt(ms),
    detaliu: n.name,
    nivel: ms < 3600e3 ? 'alerta' : ms < 86400e3 ? 'atentie' : 'ok',
  };
});

// ---------- Stiluri ----------
document.head.append(h('style', {}, `
/* comune */
.cr-err{padding:20px 0;display:grid;gap:10px;justify-items:start}
.cr-et{font-size:26px;font-weight:300;line-height:1.15}
.cr-err .sub{font-size:16px;line-height:1.4}
/* radar meteo */
.pv-page:has(> .mzr-p1){padding:0;overflow:hidden}
.mzr-p1{position:relative;height:100%}
.mzr-p1 .hm-full{height:100%}
.mzr-t{position:absolute;left:0;top:0;width:256px;height:256px;transform-origin:0 0;opacity:0;transition:opacity .35s;pointer-events:none;max-width:none}
.mzr-t.vis{opacity:.72}
.mzr-t.sat.vis{opacity:.5}
.mzr-ov{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.mzr-tl{position:absolute;left:0;right:0;bottom:30px;padding:26px 18px 12px;background:linear-gradient(transparent,rgba(0,0,0,.85));display:grid;gap:8px;z-index:5}
.mzr-tr{display:flex;align-items:center;gap:12px}
.mzr-tr input{flex:1;accent-color:var(--accent);height:30px}
.mzr-lb{font-size:16px;font-weight:300;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.6)}
.mzr-play{flex:none;color:#fff;border-color:#fff}
.mzr-play svg{width:20px;height:20px}
.mzr-msg{position:absolute;left:20px;right:20px;top:40%;z-index:6}
.mzr-me{width:16px;height:16px;border-radius:50%;background:var(--accent);border:3px solid #fff;box-shadow:0 0 0 8px rgba(27,161,226,.3)}
.mzr-ref{display:none}
.mzr-lf{position:absolute;inset:0;overflow:hidden;animation:mzrDrift 16s ease-in-out infinite alternate}
@keyframes mzrDrift{from{transform:scale(1)}to{transform:scale(1.12)}}
.mzr-gr{position:absolute;left:50%;top:50%;width:768px;height:768px}
.mzr-gt{position:absolute;width:256px;height:256px}
.mzr-gr2{opacity:.7}
.mzr-rain{padding:6px 0 20px}
.mzr-rk{font-size:15px;color:var(--sub)}
.mzr-rt{font-size:38px;font-weight:200;line-height:1.1;margin:8px 0 6px}
.mzr-rs{color:var(--sub);font-size:15px;margin-bottom:18px}
.mzr-bars{display:flex;gap:3px;height:200px}
.mzr-b{flex:1;min-width:0;display:flex;flex-direction:column}
.mzr-bc{flex:1;display:flex;align-items:flex-end}
.mzr-bc i{display:block;width:100%;height:0;background:var(--accent);transition:height .8s cubic-bezier(.2,.8,.2,1)}
.mzr-b small{font-size:11px;height:18px;line-height:18px;text-align:center;color:var(--sub);white-space:nowrap;overflow:visible}
/* calitatea aerului */
.aer-wrap{flex:1;min-height:0;display:flex;flex-direction:column}
.aer-pg{min-height:100%}
.aer-pg-in{padding-bottom:10px}
.aer-ring{position:relative;width:240px;height:240px;margin:6px auto 0}
.aer-ring>div{position:absolute;inset:0}
.aer-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.aer-ring circle{fill:none;stroke-width:12;stroke-linecap:round}
.aer-bg{stroke:var(--line)}
.aer-fg{transition:stroke-dashoffset 1.6s cubic-bezier(.2,.8,.2,1)}
.aer-num{position:absolute;inset:0;display:grid;place-items:center;font-size:84px;font-weight:200;line-height:1}
.aer-lv{display:flex;justify-content:center;align-items:center;gap:10px;font-size:26px;font-weight:300;margin-top:14px}
.aer-fata svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.aer-fata svg .f{fill:currentColor;stroke:none}
.aer-h{font-size:13px;color:var(--sub);text-transform:lowercase;margin:22px 0 10px;letter-spacing:.4px}
.aer-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.aer-card{background:var(--panel);padding:12px 12px 14px;min-height:92px}
.aer-cn{font-size:14px;color:var(--sub)}
.aer-cv{font-size:30px;font-weight:300;margin:4px 0 8px;white-space:nowrap}
.aer-cv small{font-size:13px;color:var(--sub);margin-left:4px}
.aer-bar{height:6px;background:var(--line);position:relative;overflow:hidden}
.aer-bar i{position:absolute;left:0;top:0;bottom:0;width:0;transition:width 1.1s cubic-bezier(.2,.8,.2,1)}
.aer-pol{display:flex;gap:8px;flex-wrap:wrap}
.aer-chip{display:flex;align-items:center;gap:8px;background:var(--panel);padding:10px 12px;font-size:15px}
.aer-chip svg{width:20px;height:20px;color:var(--accent)}
.aer-chart{width:100%}
.aer-chs{width:100%;height:130px;display:block;overflow:visible}
.aer-ln{fill:none;stroke:var(--accent);stroke-width:3;vector-effect:non-scaling-stroke;stroke-dasharray:1 1;stroke-dashoffset:1;transition:stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1)}
.aer-ln.go{stroke-dashoffset:0}
.aer-ar{fill:var(--accent);opacity:.18}
.aer-now{stroke:var(--fg);stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke;opacity:.6}
.aer-axis{display:flex;justify-content:space-between;font-size:12px;color:var(--sub);margin-top:6px}
/* widget-uri */
.lns-fav{flex:none;width:44px;height:44px;display:grid;place-items:center;color:var(--sub);transition:transform .15s,color .2s}
.lns-fav:active{transform:scale(.85)}
.lns-fav svg{width:22px;height:22px}
.lns-fav.on{color:#f0a30a}
.lns-fav.on svg path{fill:currentColor}
.lns-flt{display:flex;gap:8px;padding:0 0 10px}
.lns-fl{min-height:44px;padding:0 16px;border:1px solid var(--line);font-size:16px}
.lns-fl.on{background:var(--accent);border-color:var(--accent);color:#fff}
.aer-sfat{background:var(--panel);padding:12px 14px;margin-top:14px;font-size:16px;line-height:1.45;font-weight:300}
.aer-sfat b{display:block;font-size:13px;color:var(--sub);font-weight:400;margin-bottom:2px}
@media (min-width:900px){.aer-grid{grid-template-columns:repeat(3,1fr)}.aer-pg-in{max-width:900px;margin:0 auto}}
/* lansări spațiale */
.lns-pg{min-height:100%}
.lns-hero{position:relative;height:380px;margin:0 -20px 16px;background:#111 center/cover no-repeat;color:#fff;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;padding:20px;cursor:pointer}
.lns-hg{position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.05) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,.92) 100%)}
.lns-hero>div:not(.lns-hg){position:relative}
.lns-hr{font-size:14px;letter-spacing:1.2px;text-transform:uppercase;opacity:.85}
.lns-hn{font-size:30px;font-weight:300;line-height:1.1;margin:6px 0}
.lns-hl{font-size:15px;opacity:.85}
.lns-cd{margin-top:14px;display:flex;align-items:baseline;gap:4px;color:var(--accent)}
.lns-pre{font-size:44px;font-weight:200}
.lns-dgbox{font-size:44px;font-weight:200;letter-spacing:-1px;white-space:nowrap;font-variant-numeric:tabular-nums;perspective:300px;color:#fff}
.lns-dg{display:inline-block;width:.6em;text-align:center}
.lns-sep{display:inline-block;width:.3em;text-align:center}
.lns-dg.fl{animation:lnsFl .45s cubic-bezier(.2,.8,.2,1)}
@keyframes lnsFl{from{transform:rotateX(90deg);opacity:0}to{transform:none;opacity:1}}
.lns-it .sq{width:64px;height:64px;background:#222}
.lns-it .t2 span{font-weight:400}
.lns-lcd{font-size:34px;font-weight:200;color:var(--fg)}
.lns-lay{display:flex;flex-direction:column;background:var(--bg)}
.lns-dl{flex:1;overflow-y:auto;padding:0 20px 20px;overscroll-behavior:contain}
.lns-dh{height:240px;margin:0 -20px 16px;background:#111 center/cover no-repeat}
.lns-dt{font-size:26px;font-weight:300;line-height:1.15;margin:8px 0}
.lns-dcd{font-size:34px;font-weight:200;color:var(--accent);margin:8px 0}
.lns-dm{font-size:20px;font-weight:300;margin-top:10px}
.lns-dd{font-size:16px;line-height:1.5;margin:10px 0 14px;font-weight:300}
.lns-map{position:relative;height:240px;margin-top:14px;overflow:hidden}
.lns-pin{width:18px;height:18px;border-radius:50%;background:var(--accent);border:3px solid #fff;box-shadow:0 0 0 6px rgba(0,0,0,.25)}
.lns-star.on{background:var(--accent);border-color:var(--accent);color:#fff}
`));

})();
