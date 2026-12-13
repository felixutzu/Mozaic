'use strict';
// Vremea — prognoza meteo, date de la Open-Meteo (fără cheie, apelat direct din browser).

// ---------- Ajutoare comune pentru widgeturile de pe start (folosite de aplicațiile „lume”) ----------
window.WG = window.WG || (() => {
  document.head.append(h('style', {}, `
.tile .wg-btn { width: 38px; height: 38px; border-radius: 50%; border: 0; background: rgba(255,255,255,.2); color: #fff; display: flex; align-items: center; justify-content: center; padding: 0; flex: none; transition: transform .15s; }
.tile .wg-btn:active { transform: scale(.9); }
.tile .wg-btn svg { width: 20px; height: 20px; }
.tile .wg-box { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 8px 10px 26px; box-sizing: border-box; text-align: left; overflow: hidden; }
.tile .wg-row { display: flex; align-items: center; gap: 8px; }
.tile .wg-sp { flex: 1; min-width: 0; }
.tile .wg-k { font-size: 12px; opacity: .8; line-height: 1.2; }
.tile .wg-v { font-size: 30px; font-weight: 300; line-height: 1.05; white-space: nowrap; }
.tile .wg-t { font-size: 14px; line-height: 1.2; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.tile .wg-tk { height: 66px; overflow: hidden; position: relative; }
.tile .wg-tk > div { animation: wgTk var(--d, 14s) ease-in-out infinite; }
.tile .wg-tk p { margin: 0; height: 22px; line-height: 22px; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@keyframes wgTk { 0%,18% { transform: translateY(0); } 25%,43% { transform: translateY(-22px); } 50%,68% { transform: translateY(-44px); } 75%,93% { transform: translateY(-66px); } 100% { transform: translateY(0); } }
`));
  return {
    btn: (icon, title, fn) => h('button', { class: 'w-btn wg-btn', title, 'aria-label': title, html: ic(icon, ''), onclick: e => { e.stopPropagation(); fn(e); } }),
    box: (...c) => h('div', { class: 'wg-box' }, ...c),
    row: (...c) => h('div', { class: 'wg-row' }, ...c),
    sp: (...c) => h('div', { class: 'wg-sp' }, ...c),
  };
})();

// ---------- Iconițe meteo (viewBox 24, linii) ----------
const vzNor = 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z';
const vzNorSus = '<g transform="translate(0 -3)"><path d="' + vzNor + '"/></g>';
Object.assign(P, {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  cloud: '<path d="' + vzNor + '"/>',
  cloudSun: '<circle cx="8.5" cy="8.5" r="3.5"/><path d="M8.5 2v1.2M2.5 8.5H4M4.2 4.2l.9.9M12.8 4.2l-.9.9"/><path d="M10 20h8a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.2A3 3 0 0 0 10 20z"/>',
  rain: vzNorSus + '<path d="M8 18l-1.5 3M12 18l-1.5 3M16 18l-1.5 3"/>',
  snow: vzNorSus + '<path d="M7.5 18v4M5.5 20h4M12 18v4M10 20h4M16.5 18v4M14.5 20h4"/>',
  storm: vzNorSus + '<path d="M13 14l-2.5 4h3.5l-2.5 4"/>',
  fog: '<path d="M3 8h18M6 12h12M3 16h18M6 20h12"/>',
});

document.head.append(h('style', {}, `
.vz-now { color: #fff; }
.vz-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.vz-temp { font-size: 110px; font-weight: 200; line-height: 1; letter-spacing: -3px; white-space: nowrap; }
.vz-ic { width: 96px; height: 96px; flex: none; }
.vz-desc { font-size: 26px; font-weight: 300; line-height: 1.2; margin-top: 8px; }
.vz-line { font-size: 16px; opacity: .85; margin-top: 6px; line-height: 1.4; }
.vz-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 14px; margin-top: 28px; }
.vz-k { font-size: 14px; opacity: .75; }
.vz-v { font-size: 26px; font-weight: 300; }
.vz-note { font-size: 14px; color: var(--sub); padding: 4px 0 10px; line-height: 1.4; }
.vz-err { font-size: 18px; font-weight: 300; line-height: 1.4; padding: 20px 0; }
.vz-row { display: flex; align-items: center; gap: 12px; min-height: 52px; border-bottom: 1px solid var(--line); font-size: 18px; }
.vz-a { width: 96px; flex: none; font-size: 19px; font-weight: 300; }
.vz-ri { width: 30px; height: 30px; flex: none; }
.vz-ri svg { width: 30px; height: 30px; }
.vz-n { flex: 1; min-width: 0; font-size: 20px; font-weight: 300; white-space: nowrap; }
.vz-n .sub { font-size: 17px; margin-left: 6px; }
.vz-p { width: 56px; flex: none; text-align: right; font-size: 16px; color: var(--sub); }
.vz-chips { display: flex; gap: 8px; overflow-x: auto; padding: 0 0 12px; scrollbar-width: none; }
.vz-chips::-webkit-scrollbar { display: none; }
.vz-chip { flex: none; min-height: 44px; padding: 0 16px; display: flex; align-items: center; gap: 6px; border: 1px solid rgba(255,255,255,.45); font-size: 16px; color: #fff; background: rgba(0,0,0,.18); transition: transform .15s; }
.vz-chip:active { transform: scale(.94); }
.vz-chip.on { background: rgba(255,255,255,.9); color: #123; }
.vz-card { background: rgba(0,0,0,.25); padding: 12px 14px; margin-top: 16px; font-size: 16px; line-height: 1.45; max-width: 760px; }
.vz-card b { font-weight: 400; display: block; font-size: 13px; opacity: .75; text-transform: uppercase; letter-spacing: .5px; margin-bottom: 2px; }
.vz-card.al { background: rgba(190,40,30,.55); }
.vz-graf { width: 100%; max-width: 760px; display: block; margin: 4px 0 12px; }
.vz-graf text { fill: #fff; font-size: 11px; font-weight: 300; }
.vz-rows { max-width: 760px; }
.tile .vz-wb { width: 36px; height: 36px; border-radius: 50%; border: 0; background: rgba(255,255,255,.2); color: #fff; display: flex; align-items: center; justify-content: center; transition: transform .15s; padding: 0; flex: none; }
.tile .vz-wb:active { transform: scale(.9); }
.tile .vz-wb svg { width: 20px; height: 20px; }
.tile .vz-hr { display: flex; justify-content: space-between; gap: 4px; width: 100%; margin-top: 6px; }
.tile .vz-hr div { display: flex; flex-direction: column; align-items: center; font-size: 12px; gap: 1px; }
.tile .vz-hr svg { width: 20px; height: 20px; }
.tile .vz-wi svg { width: 40px; height: 40px; }
.tile .vz-tf { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.tile .vz-tf .vz-tt { font-size: 44px; font-weight: 300; line-height: 1; }
.tile .vz-tf .vz-tc { font-size: 14px; line-height: 1.2; opacity: .92; }
`));

// ---------- Codurile WMO: descriere în română și categorie ----------
const VZ_WMO = {
  0: ['senin', 'clar'], 1: ['mai mult senin', 'clar'],
  2: ['parțial noros', 'nor'], 3: ['înnorat', 'nor'],
  45: ['ceață', 'ceata'], 48: ['ceață cu chiciură', 'ceata'],
  51: ['burniță slabă', 'ploaie'], 53: ['burniță moderată', 'ploaie'], 55: ['burniță densă', 'ploaie'],
  56: ['burniță înghețată slabă', 'ploaie'], 57: ['burniță înghețată densă', 'ploaie'],
  61: ['ploaie slabă', 'ploaie'], 63: ['ploaie moderată', 'ploaie'], 65: ['ploaie puternică', 'ploaie'],
  66: ['ploaie înghețată slabă', 'ploaie'], 67: ['ploaie înghețată puternică', 'ploaie'],
  71: ['ninsoare slabă', 'ninsoare'], 73: ['ninsoare moderată', 'ninsoare'], 75: ['ninsoare puternică', 'ninsoare'],
  77: ['ninsoare granulară', 'ninsoare'],
  80: ['averse slabe', 'ploaie'], 81: ['averse moderate', 'ploaie'], 82: ['averse violente', 'ploaie'],
  85: ['averse de ninsoare slabe', 'ninsoare'], 86: ['averse de ninsoare puternice', 'ninsoare'],
  95: ['furtună', 'furtuna'], 96: ['furtună cu grindină slabă', 'furtuna'], 99: ['furtună cu grindină puternică', 'furtuna'],
};
// fundal discret pentru pagina „acum”
const VZ_FUNDAL = {
  'clar-zi': 'linear-gradient(170deg, #1e88c8 0%, #0c4a7a 100%)',
  'clar-noapte': 'linear-gradient(170deg, #152a52 0%, #060b1c 100%)',
  'nor': 'linear-gradient(170deg, #6b7b8a 0%, #2c3640 100%)',
  'ceata': 'linear-gradient(170deg, #9aa3a8 0%, #4b5359 100%)',
  'ploaie': 'linear-gradient(170deg, #3f5468 0%, #141d28 100%)',
  'ninsoare': 'linear-gradient(170deg, #8fa3b5 0%, #3d4d5e 100%)',
  'furtuna': 'linear-gradient(170deg, #3a2f5a 0%, #0d0b18 100%)',
};

function vzInfo(code, zi) {
  const w = VZ_WMO[code] || ['necunoscut', 'nor'];
  const cat = w[1];
  const icon = { clar: zi ? 'sun' : 'moon', nor: (code === 2 && zi) ? 'cloudSun' : 'cloud', ceata: 'fog',
    ploaie: 'rain', ninsoare: 'snow', furtuna: 'storm' }[cat];
  return { desc: w[0], cat, icon };
}
function vzFundal(info, zi) {
  const k = info.cat === 'clar' ? (zi ? 'clar-zi' : 'clar-noapte') : info.cat;
  return VZ_FUNDAL[k] || VZ_FUNDAL.nor;
}

// ---------- Locație, cache și cereri ----------
const VZ = {
  cheie: 'mozaic-vremea',
  ttl: 20 * 60 * 1000,
  implicit: { name: 'București', lat: 44.4268, lon: 26.1025, country: 'România' },
  zbor: null,      // cererea în curs (ca să nu se facă două deodată)
  eroareLa: 0, eroareMsg: '',
};
const vzOras = () => prefs.vremeaOras || VZ.implicit;
const vzCh = o => o.lat.toFixed(2) + ',' + o.lon.toFixed(2);
function vzMap() { try { return JSON.parse(localStorage.getItem(VZ.cheie + '-map') || '{}') || {}; } catch { return {}; } }
function vzCacheCitit() { try { return JSON.parse(localStorage.getItem(VZ.cheie) || 'null'); } catch { return null; } }
// cache-ul, doar pentru orașul cerut (implicit cel ales acum)
function vzCacheOras(o) {
  o = o || vzOras();
  const c = vzMap()[vzCh(o)];
  if (c) return c;
  const v = vzCacheCitit();
  return v && v.lat === o.lat && v.lon === o.lon ? v : null;
}
// lista orașelor salvate (cel curent e mereu în ea)
function vzOrase() {
  const l = prefs.vremeaOrase || [], o = vzOras();
  return l.some(x => vzCh(x) === vzCh(o)) ? l : [o, ...l];
}

async function vzDescarca(o) {
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + o.lat + '&longitude=' + o.lon
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,weather_code,is_day'
    + '&hourly=temperature_2m,weather_code,precipitation_probability'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum,uv_index_max,wind_gusts_10m_max'
    + '&timezone=auto&forecast_days=7';
  let r;
  try { r = await fetch(u); } catch { throw new Error('Nu am conexiune la internet.'); }
  if (!r.ok) throw new Error('Serviciul de vreme nu răspunde (eroare ' + r.status + ').');
  try { return await r.json(); } catch { throw new Error('Răspuns neașteptat de la serviciul de vreme.'); }
}

// întoarce { t, lat, lon, data }; reface cererea doar dacă cache-ul e mai vechi de 20 de minute (sau forta)
function vzObtine(forta, oras) {
  const o = oras || vzOras(), c = vzCacheOras(o);
  if (!forta && c && Date.now() - c.t < VZ.ttl) return Promise.resolve(c);
  // după o eroare, nu reîncerca automat mai des de un minut (placa se reîmprospătează la 15 s)
  if (!forta && VZ.eroareMsg && Date.now() - VZ.eroareLa < 60000) return Promise.reject(new Error(VZ.eroareMsg));
  const zk = vzCh(o);
  VZ.zboruri = VZ.zboruri || {};
  if (VZ.zboruri[zk]) return VZ.zboruri[zk];
  VZ.zboruri[zk] = vzDescarca(o).then(data => {
    const e = { t: Date.now(), lat: o.lat, lon: o.lon, data };
    const m = vzMap(); m[zk] = e;
    const ks = Object.keys(m); if (ks.length > 8) for (const k of ks.slice(0, ks.length - 8)) delete m[k];
    try { localStorage.setItem(VZ.cheie + '-map', JSON.stringify(m)); localStorage.setItem(VZ.cheie, JSON.stringify(e)); } catch {}
    VZ.eroareMsg = '';
    return e;
  }, err => {
    VZ.eroareLa = Date.now(); VZ.eroareMsg = err.message;
    throw err;
  }).finally(() => { delete VZ.zboruri[zk]; });
  return VZ.zboruri[zk];
}

async function vzCauta(q) {
  let r;
  try { r = await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=8&language=ro&format=json'); }
  catch { throw new Error('Nu am conexiune la internet.'); }
  if (!r.ok) throw new Error('Căutarea nu merge acum (eroare ' + r.status + ').');
  const j = await r.json().catch(() => ({}));
  return j.results || [];
}

// ---------- Formatare ----------
const vzT = v => Math.round(v) + '°';
const vzOra = s => s ? s.slice(11, 16) : '–';
const vzPct = v => (v == null ? '–' : Math.round(v) + '%');
const vzStat = (k, v) => h('div', {}, h('div', { class: 'vz-k' }, k), h('div', { class: 'vz-v' }, v));
const vzEticheta = r => [r.name, r.country].filter(Boolean).join(', ') + (r.admin1 && r.admin1 !== r.name ? ' (' + r.admin1 + ')' : '');
function vzZiNume(s, i) {
  if (i === 0) return 'azi';
  if (i === 1) return 'mâine';
  const [y, m, d] = s.split('-').map(Number);
  return ZILE[new Date(y, m - 1, d).getDay()];
}
// indexul primei ore de acum, în ora locală a orașului
function vzOreUrmatoare(d) {
  const loc = new Date(Date.now() + (d.utc_offset_seconds || 0) * 1000).toISOString().slice(0, 13) + ':00';
  const i = d.hourly.time.findIndex(t => t >= loc);
  return i < 0 ? 0 : i;
}
// ziua/noaptea pentru o oră (după răsărit și apus, dacă le avem)
function vzEsteZi(d, t) {
  const k = d.daily.time.indexOf(t.slice(0, 10));
  if (k < 0) { const hh = +t.slice(11, 13); return hh >= 7 && hh < 18; }
  return t >= d.daily.sunrise[k] && t < d.daily.sunset[k];
}

// ---------- Sfaturi și alerte (calculate din prognoză) ----------
function vzSfat(d) {
  const c = d.current, D = d.daily, t = c.apparent_temperature, ploaie = (D.precipitation_probability_max[0] || 0) >= 50
    || ['ploaie', 'furtuna'].includes(vzInfo(c.weather_code, 1).cat);
  const sn = D.weather_code[0] >= 71 && D.weather_code[0] <= 86;
  let a;
  if (t <= -10) a = 'Ger. Geacă groasă, căciulă, mănuși și fular.';
  else if (t <= 0) a = 'Frig, la limita înghețului. Geacă groasă, căciulă și mănuși.';
  else if (t <= 8) a = 'Frig. Geacă de iarnă sau palton, eventual fular.';
  else if (t <= 15) a = 'Răcoare. O geacă ușoară sau un pulover.';
  else if (t <= 22) a = 'Plăcut. Cămașă sau bluză cu mânecă lungă; ia o haină subțire pentru seară.';
  else if (t <= 28) a = 'Cald. Tricou și haine ușoare.';
  else a = 'Foarte cald. Haine subțiri, apă la îndemână, evită soarele de amiază.';
  if (sn) a += ' Ninge: încălțăminte impermeabilă.'; else if (ploaie) a += ' Ia umbrela.';
  if ((D.uv_index_max && D.uv_index_max[0] >= 6) && c.is_day) a += ' Indice UV ridicat: cremă de soare și ochelari.';
  if (c.wind_speed_10m >= 30) a += ' Bate vântul: alege ceva care te apără.';
  return a;
}
function vzAlerte(d) {
  const D = d.daily, al = [], w = D.weather_code;
  for (let i = 0; i < Math.min(3, D.time.length); i++) {
    const z = vzZiNume(D.time[i], i);
    if (D.temperature_2m_max[i] >= 35) al.push('Caniculă ' + z + ': până la ' + vzT(D.temperature_2m_max[i]) + '.');
    else if (D.temperature_2m_max[i] >= 30) al.push('Căldură ' + z + ': ' + vzT(D.temperature_2m_max[i]) + '.');
    if (D.temperature_2m_min[i] <= -15) al.push('Ger ' + z + ': ' + vzT(D.temperature_2m_min[i]) + ' noaptea.');
    else if (D.temperature_2m_min[i] <= -5) al.push('Îngheț puternic ' + z + ': ' + vzT(D.temperature_2m_min[i]) + '.');
    if ((D.wind_gusts_10m_max || [])[i] >= 70) al.push('Rafale puternice ' + z + ': până la ' + Math.round(D.wind_gusts_10m_max[i]) + ' km/h.');
    if ((D.precipitation_sum || [])[i] >= 25) al.push('Precipitații abundente ' + z + ': ~' + Math.round(D.precipitation_sum[i]) + ' mm.');
    if (w[i] >= 95) al.push('Furtună ' + z + (w[i] > 95 ? ', cu grindină' : '') + '.');
    else if ([65, 67, 75, 82, 86].includes(w[i])) al.push('Fenomene intense ' + z + ': ' + vzInfo(w[i], 1).desc + '.');
  }
  return al;
}

// ---------- Pagini ----------
function vzAcum(d) {
  const c = d.current, zi = !!c.is_day, info = vzInfo(c.weather_code, zi);
  return h('div', { class: 'vz-now' },
    h('div', { class: 'vz-top' },
      h('div', { class: 'vz-temp' }, vzT(c.temperature_2m)),
      h('div', { html: ic(info.icon, 'vz-ic') })),
    h('div', { class: 'vz-desc' }, info.desc),
    h('div', { class: 'vz-line' }, 'se simte ca ' + vzT(c.apparent_temperature)
      + ' · max ' + vzT(d.daily.temperature_2m_max[0]) + ' / min ' + vzT(d.daily.temperature_2m_min[0])),
    h('div', { class: 'vz-grid' },
      vzStat('umiditate', Math.round(c.relative_humidity_2m) + '%'),
      vzStat('vânt', Math.round(c.wind_speed_10m) + ' km/h'),
      vzStat('răsărit', vzOra(d.daily.sunrise[0])),
      vzStat('apus', vzOra(d.daily.sunset[0])),
      d.daily.uv_index_max ? vzStat('indice UV', Math.round(d.daily.uv_index_max[0] * 10) / 10) : null,
      d.daily.precipitation_sum ? vzStat('precipitații azi', Math.round(d.daily.precipitation_sum[0] * 10) / 10 + ' mm') : null),
    ...vzAlerte(d).map(t => h('div', { class: 'vz-card al' }, h('b', {}, 'alertă'), t)),
    h('div', { class: 'vz-card' }, h('b', {}, 'ce să îmbraci'), vzSfat(d)));
}
function vzGraf(d, s) {
  const H = d.hourly, n = Math.min(25, H.time.length - s);
  if (n < 3) return null;
  const T = H.temperature_2m.slice(s, s + n), mn = Math.min(...T), mx = Math.max(...T), r = (mx - mn) || 1;
  const W = 360, Hh = 150, px = 18, top = 28, bot = 120, X = i => px + i * (W - 2 * px) / (n - 1), Y = v => bot - (v - mn) / r * (bot - top);
  let g = '', pts = T.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1));
  for (let i = 0; i < n; i++) {
    const p = H.precipitation_probability[s + i] || 0;
    if (p > 0) g += '<rect x="' + (X(i) - 3.5).toFixed(1) + '" y="' + (Hh - 14 - p * 0.2).toFixed(1) + '" width="7" height="' + (p * 0.2).toFixed(1) + '" fill="#8fd3ff" opacity=".55"/>';
  }
  g += '<polygon points="' + X(0) + ',' + bot + ' ' + pts.join(' ') + ' ' + X(n - 1) + ',' + bot + '" fill="rgba(255,255,255,.14)"/>';
  g += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>';
  for (let i = 0; i < n; i += 3) {
    g += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(T[i]).toFixed(1) + '" r="3" fill="#fff"/>'
      + '<text x="' + X(i).toFixed(1) + '" y="' + (Y(T[i]) - 8).toFixed(1) + '" text-anchor="middle">' + Math.round(T[i]) + '°</text>'
      + '<text x="' + X(i).toFixed(1) + '" y="' + (Hh - 1) + '" text-anchor="middle" opacity=".7">' + vzOra(H.time[s + i]).slice(0, 2) + '</text>';
  }
  return h('div', { html: '<svg class="vz-graf" viewBox="0 0 ' + W + ' ' + Hh + '">' + g + '</svg>' });
}
function vzOre(d) {
  const H = d.hourly, s = vzOreUrmatoare(d), rows = [h('div', { class: 'vz-note' }, 'următoarele 24 de ore · temperatura și probabilitatea de precipitații (coloane)'), vzGraf(d, s)].filter(Boolean);
  for (let i = s; i < Math.min(s + 24, H.time.length); i++) {
    const info = vzInfo(H.weather_code[i], vzEsteZi(d, H.time[i]));
    rows.push(h('div', { class: 'vz-row' },
      h('span', { class: 'vz-a' }, vzOra(H.time[i])),
      h('span', { class: 'vz-ri', html: ic(info.icon, '') }),
      h('span', { class: 'vz-n' }, vzT(H.temperature_2m[i])),
      h('span', { class: 'vz-p' }, vzPct(H.precipitation_probability[i]))));
  }
  return h('div', { class: 'vz-rows' }, ...rows);
}
function vzZile(d) {
  const D = d.daily, rows = [h('div', { class: 'vz-note' }, 'următoarele 7 zile · probabilitatea maximă de ploaie')];
  for (let i = 0; i < D.time.length; i++) {
    const info = vzInfo(D.weather_code[i], true);
    rows.push(h('div', { class: 'vz-row' },
      h('span', { class: 'vz-a' }, vzZiNume(D.time[i], i)),
      h('span', { class: 'vz-ri', html: ic(info.icon, '') }),
      h('span', { class: 'vz-n' }, vzT(D.temperature_2m_max[i]), h('span', { class: 'sub' }, vzT(D.temperature_2m_min[i]))),
      h('span', { class: 'vz-p' }, vzPct(D.precipitation_probability_max[i]))));
  }
  return h('div', { class: 'vz-rows' }, ...rows);
}

// ---------- Stare și randare ----------
function vzNota(st) {
  if (st.incarca) return h('div', { class: 'vz-note' }, 'Se reîncarcă…');
  if (st.eroare && st.entry) return h('div', { class: 'vz-note' },
    'Nu am reușit reîncărcarea (' + st.eroare + '). Afișez datele de la ' + hm(new Date(st.entry.t)) + '.');
  return null;
}
function vzRandaj(st) {
  const e = st.entry, d = e && e.data, box = st.nowEl.parentElement;
  st.nameEl.textContent = 'VREMEA · ' + vzOras().name.toUpperCase();
  if (!d) {
    box.style.background = ''; box.style.color = '';
    const msg = st.incarca ? 'Se încarcă vremea…' : 'Nu pot încărca vremea. ' + (st.eroare || '') + ' Apasă „reîncarcă”.';
    for (const el of [st.nowEl, st.oreEl, st.zileEl]) el.replaceChildren(h('div', { class: 'vz-err' }, msg));
    return;
  }
  const zi = !!d.current.is_day;
  box.style.background = vzFundal(vzInfo(d.current.weather_code, zi), zi);
  box.style.color = '#fff';
  const nota = vzNota(st);
  st.nowEl.replaceChildren(...[vzChips(st), nota, vzAcum(d)].filter(Boolean));
  st.oreEl.replaceChildren(...[nota, vzOre(d)].filter(Boolean));
  st.zileEl.replaceChildren(...[nota, vzZile(d)].filter(Boolean));
}

function vzChips(st) {
  const l = vzOrase(), cur = vzCh(vzOras());
  if (l.length < 2) return null;
  return h('div', { class: 'vz-chips' }, ...l.map(o => h('button', {
    class: 'vz-chip' + (vzCh(o) === cur ? ' on' : ''),
    onclick: () => { prefs.vremeaOras = o; savePrefs(); st.entry = vzCacheOras(); vzReincarca(st, false); },
  }, o.name)));
}

// afișează cache-ul dacă e proaspăt, altfel cere date noi (forta = cerere explicită)
async function vzReincarca(st, forta) {
  const c = vzCacheOras();
  if (!forta && c && Date.now() - c.t < VZ.ttl) { st.entry = c; st.eroare = ''; vzRandaj(st); return; }
  st.incarca = true; st.eroare = ''; vzRandaj(st);
  try { st.entry = await vzObtine(forta); }
  catch (e) { st.eroare = e.message; st.entry = vzCacheOras(); }
  st.incarca = false;
  vzRandaj(st);
  if (forta && !st.eroare) toast('Vremea a fost reîncărcată.');
}

async function vzAlegeOras(st) {
  const q = await ask('caută oraș');
  if (!q) return;
  let rez;
  try { rez = await vzCauta(q); } catch (e) { toast(e.message); return; }
  if (!rez.length) { toast('Niciun oraș găsit pentru „' + q + '”.'); return; }
  sheet('alege orașul', rez.map(r => ({
    label: vzEticheta(r),
    run: () => {
      const o = { name: r.name, lat: r.latitude, lon: r.longitude, country: r.country || '' };
      const l = vzOrase().filter(x => vzCh(x) !== vzCh(o)); l.push(o);
      prefs.vremeaOrase = l.slice(-8); prefs.vremeaOras = o;
      savePrefs();
      VZ.eroareLa = 0; VZ.eroareMsg = '';
      st.entry = null;
      vzReincarca(st, true);
    },
  })));
}

register({
  id: 'vremea', name: 'Vremea', icon: 'sun', color: '#1e88c8',
  build(el, st) {
    st.nowEl = h('div', {}); st.oreEl = h('div', {}); st.zileEl = h('div', {});
    const pv = pivot('VREMEA', [{ title: 'acum', el: st.nowEl }, { title: 'ore', el: st.oreEl }, { title: 'zile', el: st.zileEl }]);
    st.nameEl = pv.querySelector('.app-name');
    el.append(pv, appbar([
      { icon: 'refresh', label: 'reîncarcă', run: () => vzReincarca(st, true) },
      { icon: 'search', label: 'adaugă oraș', run: () => vzAlegeOras(st) },
      { icon: 'trash', label: 'șterge oraș', run: () => {
        const l = vzOrase();
        if (l.length < 2) { toast('Ai un singur oraș salvat.'); return; }
        sheet('șterge orașul', l.map(o => ({ label: o.name, danger: true, run: () => {
          prefs.vremeaOrase = l.filter(x => vzCh(x) !== vzCh(o));
          if (vzCh(o) === vzCh(vzOras())) prefs.vremeaOras = prefs.vremeaOrase[0];
          savePrefs(); st.entry = vzCacheOras(); vzReincarca(st, false);
        } })));
      } },
    ]));
  },
  show(el, st) { vzReincarca(st, false); },
  async live(L) {
    let e = null;
    try { e = await vzObtine(false); } catch { e = vzCacheOras(); }
    const d = e && e.data;
    if (!d) { L.hasBack = false; return; }
    const c = d.current, info = vzInfo(c.weather_code, !!c.is_day), D = d.daily;
    Object.assign(L.tile.dataset, { wcode: c.weather_code ?? '', wind: c.wind_speed_10m ?? '', zi: c.is_day ? '1' : '0' });   // pentru particulele plăcii (lib/vii.js)
    const btn = h('button', { class: 'w-btn vz-wb', title: 'reîncarcă', html: ic('refresh', ''), onclick: ev => {
      ev.stopPropagation();
      vzObtine(true).then(() => APPS.vremea.live(L), () => toast('Nu am conexiune.'));
    } });
    const oreH = n => { const s0 = vzOreUrmatoare(d); const out = [];
      for (let i = s0 + 1; i < s0 + 1 + n && i < d.hourly.time.length; i++) {
        const k = vzInfo(d.hourly.weather_code[i], vzEsteZi(d, d.hourly.time[i]));
        out.push(h('div', {}, h('span', {}, vzOra(d.hourly.time[i]).slice(0, 2) + 'h'), h('span', { html: ic(k.icon, '') }), h('span', {}, vzT(d.hourly.temperature_2m[i]))));
      } return h('div', { class: 'vz-hr' }, ...out); };
    if (L.size === 's') {
      L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '26px' } }, vzT(c.temperature_2m)));
    } else if (L.size === 'w') {
      L.front.replaceChildren(h('div', { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '8px 12px 26px', boxSizing: 'border-box', justifyContent: 'space-between' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
          h('div', { class: 'vz-wi', html: ic(info.icon, ''), style: { width: '40px', height: '40px', flex: 'none' } }),
          h('div', { style: { fontSize: '44px', fontWeight: 300, lineHeight: 1 } }, vzT(c.temperature_2m)),
          h('div', { style: { flex: 1, fontSize: '13px', lineHeight: 1.25, minWidth: 0 } }, h('div', {}, vzOras().name), h('div', { style: { opacity: .85 } }, info.desc + ' · ' + vzT(D.temperature_2m_max[0]) + '/' + vzT(D.temperature_2m_min[0]))),
          btn),
        oreH(5)));
      L.hasBack = false;
      return;
    } else {
      L.front.replaceChildren(h('div', { class: 'vz-tf' },
        h('div', { html: ic(info.icon, 'ic') }),
        h('div', { class: 'vz-tt' }, vzT(c.temperature_2m)),
        h('div', { class: 'vz-tc' }, vzOras().name),
        oreH(3)));
    }
    const back = [
      h('div', { class: 'small' }, 'azi'),
      h('div', { class: 'mid' }, vzT(D.temperature_2m_max[0]) + ' / ' + vzT(D.temperature_2m_min[0])),
      h('div', { class: 'small' }, vzInfo(D.weather_code[0], true).desc),
    ];
    if (L.size !== 's' && D.time.length > 1) {
      back.push(h('div', { class: 'small', style: { marginTop: '8px' } }, 'mâine'),
        h('div', { class: 'mid' }, vzT(D.temperature_2m_max[1]) + ' / ' + vzT(D.temperature_2m_min[1])),
        h('div', { class: 'small' }, vzInfo(D.weather_code[1], true).desc));
    }
    L.back.replaceChildren(...back);
    L.hasBack = true;
  },
});
