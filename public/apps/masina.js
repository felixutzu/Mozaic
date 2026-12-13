// Mașina — alimentări, consum real (plin la plin), cheltuieli, documente și termene (RCA, ITP, rovinietă…).
// Date: /.mozaic/masina.json pe server (fiecare profil are al lui) + copie în localStorage ca să pornească instant.
(() => {
  const ID = 'masina', PATH = '/.mozaic/masina.json', CACHE = 'mozaic-masina';
  Object.assign(P, {
    masina: '<path d="M2.5 16.5V13l2.3-4.5h9.4l3.8 4.5h3.5v3.5h-1.8"/><path d="M5.2 16.5H2.5M15.2 16.5H8.8M5 12.8h13"/><path d="M10.5 8.5v4.3"/><circle cx="7" cy="16.7" r="1.8"/><circle cx="17" cy="16.7" r="1.8"/>',
    mas_pompa: '<path d="M4 21V4.5h9V21M3 21h11M6.5 8h4"/><path d="M13 10h2.5v7a1.5 1.5 0 0 0 3 0V9l-2.5-3"/>',
    mas_chei: '<path d="M14.5 4a4.5 4.5 0 0 0-4.2 6.1L4 16.4V20h3.6l6.3-6.3A4.5 4.5 0 1 0 14.5 4z"/><circle cx="15" cy="9" r="1.2"/>',
    mas_doc: '<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>',
    mas_mai: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  });
  const FUELS = { benzina: 'benzină', motorina: 'motorină', gpl: 'GPL', electric: 'electric', hibrid: 'hibrid' };
  const CATS = [
    { id: 'comb', n: 'combustibil', c: '#f0a30a' },
    { id: 'service', n: 'service', c: '#e51400' },
    { id: 'revizie', n: 'revizie', c: '#d80073' },
    { id: 'piese', n: 'piese', c: '#825a2c' },
    { id: 'anvelope', n: 'anvelope', c: '#647687' },
    { id: 'spalatorie', n: 'spălătorie', c: '#1ba1e2' },
    { id: 'parcare', n: 'parcare', c: '#6a00ff' },
    { id: 'amenzi', n: 'amenzi', c: '#a20025' },
    { id: 'taxe', n: 'taxe', c: '#60a917' },
    { id: 'asig', n: 'asigurări', c: '#00aba9' },
    { id: 'alt', n: 'altele', c: '#8a8a8a' },
  ];
  const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
  // tipuri de termene: y = ani până la următorul, k = km, cat = categoria cheltuielii la reînnoire
  const DLT = [
    { id: 'rca', n: 'RCA', y: 1, cat: 'asig' },
    { id: 'itp', n: 'ITP', y: 2, cat: 'service' },
    { id: 'rov', n: 'Rovinietă', y: 1, cat: 'taxe' },
    { id: 'casco', n: 'CASCO', y: 1, cat: 'asig' },
    { id: 'rev', n: 'Revizie', y: 1, k: 15000, cat: 'revizie' },
    { id: 'iarna', n: 'Anvelope de iarnă', y: 1, cat: 'anvelope' },
    { id: 'vara', n: 'Anvelope de vară', y: 1, cat: 'anvelope' },
    { id: 'trusa', n: 'Trusă medicală', y: 1, cat: 'alt' },
    { id: 'ext', n: 'Extinctor', y: 1, cat: 'alt' },
    { id: 'alt', n: 'Alt termen', y: 1, cat: 'alt' },
  ];
  const DLM = Object.fromEntries(DLT.map(t => [t.id, t]));
  const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const RED = '#e51400', YEL = '#f0a30a';

  // ---------- utilitare ----------
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const daysTo = s => Math.round((parse(s) - today()) / 864e5);
  const addY = (s, y, m = 0) => { const d = parse(s); d.setFullYear(d.getFullYear() + y); d.setMonth(d.getMonth() + m); return iso(d); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const num = v => { let t = String(v ?? '').replace(/\s/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const x = parseFloat(t); return isFinite(x) ? x : 0; };
  const fin = (n, d = 2) => (+n || 0).toLocaleString('ro-RO', { maximumFractionDigits: d, useGrouping: false }); // valoare pentru câmpuri (fără separator de mii)
  const fmt = (n, d = 2, min = 0) => (+n || 0).toLocaleString('ro-RO', { minimumFractionDigits: min, maximumFractionDigits: d });
  const lei = n => fmt(n, 2, Number.isInteger(Math.round((+n || 0) * 100) / 100) ? 0 : 2) + ' lei';
  const kmf = n => fmt(Math.round(n), 0) + ' km';
  const dShort = s => { const d = parse(s); return d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== today().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const relD = n => n < -1 ? `expirat de ${-n} zile` : n === -1 ? 'expirat ieri' : n === 0 ? 'expiră azi' : n === 1 ? 'mâine' : `în ${n} zile`;
  const ym = s => String(s).slice(0, 7);
  const ymNow = () => iso(today()).slice(0, 7);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svgEl = (tag, at = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); return e; };

  // ---------- date ----------
  const S = { data: null, fetched: 0, loading: null, subs: new Set() };
  const defData = () => ({ v: 1, cars: [], fills: [], exp: [], dl: [] });
  function norm(j) {
    const d = defData();
    if (!j || typeof j !== 'object') return d;
    for (const k of ['cars', 'fills', 'exp', 'dl']) d[k] = Array.isArray(j[k]) ? j[k].filter(x => x && x.id) : [];
    d._t = j._t || 0;
    return d;
  }
  try { S.data = norm(JSON.parse(localStorage.getItem(CACHE) || 'null')); } catch { S.data = defData(); }
  const emit = () => S.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  async function load(force) {
    if (!force && S.fetched && Date.now() - S.fetched < 600000) return S.data;
    if (S.loading) return S.loading;
    S.loading = (async () => {
      try {
        const r = await fetch(fileUrl(PATH) + '&_=' + Date.now(), { cache: 'no-store' });
        if (r.ok) {
          const j = norm(await r.json());
          if (!saveT && (j._t || 0) >= (S.data._t || 0)) { S.data = j; localStorage.setItem(CACHE, JSON.stringify(j)); emit(); }
        } else if (r.status === 404 && !saveT && !S.data._t) { /* încă nimic pe server */ }
        S.fetched = Date.now();
      } catch { S.fetched = Date.now() - 540000; }
      S.loading = null; return S.data;
    })();
    return S.loading;
  }
  let saveT = 0, saveBusy = false;
  function save() {
    S.data._t = Date.now();
    try { localStorage.setItem(CACHE, JSON.stringify(S.data)); } catch {}
    emit();
    clearTimeout(saveT); saveT = setTimeout(flush, 500);
  }
  async function flush() {
    if (saveBusy) { saveT = setTimeout(flush, 500); return; }
    saveBusy = true; saveT = 0;
    try {
      await api('/mkdir', { json: { path: '/.mozaic' } }).catch(() => {});
      await api('/file?path=' + encodeURIComponent(PATH), { method: 'PUT', body: JSON.stringify(S.data) });
    } catch { toast('Nu s-au putut salva datele mașinii'); }
    saveBusy = false;
  }
  addEventListener('pagehide', () => { if (saveT) { clearTimeout(saveT); flush(); } });

  // ---------- calcule ----------
  const curCar = () => { const c = S.data.cars; return c.find(x => x.id === prefs.masina_car) || c[0] || null; };
  const unit = car => car && car.fuel === 'electric' ? 'kWh' : 'l';
  const fillsOf = id => S.data.fills.filter(f => f.car === id);
  const expOf = id => S.data.exp.filter(e => e.car === id);
  const dlOf = id => S.data.dl.filter(e => e.car === id);
  const byDateDesc = (a, b) => b.d.localeCompare(a.d) || (b.km || 0) - (a.km || 0);
  const carKm = car => {
    let m = +car.km0 || 0;
    for (const f of fillsOf(car.id)) m = Math.max(m, +f.km || 0);
    for (const e of expOf(car.id)) m = Math.max(m, +e.km || 0);
    return m;
  };
  // consumul real, plin la plin: alimentările parțiale dintre două pline se adună în intervalul care se închide la următorul plin
  function cons(car) {
    const fl = fillsOf(car.id).filter(f => f.km > 0 && f.q > 0).sort((a, b) => a.km - b.km || a.d.localeCompare(b.d));
    const iv = [], byFill = {};
    let anchor = null, q = 0, cost = 0;
    for (const f of fl) {
      if (!anchor) { if (f.full) anchor = f; continue; }
      q += f.q; cost += f.tot || 0;
      if (f.full) {
        const dist = f.km - anchor.km;
        if (dist > 0) { const x = { id: f.id, d: f.d, km: f.km, dist, q, cost, c: q / dist * 100 }; iv.push(x); byFill[f.id] = x; }
        anchor = f; q = 0; cost = 0;
      }
    }
    const td = iv.reduce((s, x) => s + x.dist, 0), tq = iv.reduce((s, x) => s + x.q, 0), tc = iv.reduce((s, x) => s + x.cost, 0);
    return { iv, byFill, avg: td ? tq / td * 100 : 0, last: iv.length ? iv[iv.length - 1].c : 0, fuelKm: td ? tc / td : 0, dist: td };
  }
  function stats(car) {
    const fl = fillsOf(car.id), ex = expOf(car.id), c = cons(car);
    const months = {}; // 'YYYY-MM' → { cat: suma }
    const addM = (d, cat, v) => { const k = ym(d); (months[k] = months[k] || {})[cat] = (months[k][cat] || 0) + v; };
    for (const f of fl) addM(f.d, 'comb', f.tot || 0);
    for (const e of ex) addM(e.d, CAT[e.cat] ? e.cat : 'alt', e.amt || 0);
    const total = Object.values(months).reduce((s, m) => s + Object.values(m).reduce((a, b) => a + b, 0), 0);
    const yr = String(today().getFullYear());
    const yearTot = Object.entries(months).filter(([k]) => k.startsWith(yr)).reduce((s, [, m]) => s + Object.values(m).reduce((a, b) => a + b, 0), 0);
    const mNow = months[ymNow()] ? Object.values(months[ymNow()]).reduce((a, b) => a + b, 0) : 0;
    const keys = Object.keys(months).sort();
    let perMonth = 0;
    if (keys.length) { const [y0, m0] = keys[0].split('-').map(Number), t = today(); const n = (t.getFullYear() - y0) * 12 + t.getMonth() + 1 - m0 + 1; perMonth = total / Math.max(1, n); }
    const kms = [+car.km0 || 0, ...fl.map(f => +f.km || 0), ...ex.map(e => +e.km || 0)].filter(x => x > 0);
    const driven = kms.length ? Math.max(...kms) - Math.min(...kms) : 0;
    return { c, months, total, yearTot, mNow, perMonth, totKm: driven > 0 ? total / driven : 0 };
  }
  // starea unui termen
  function dlState(t, curKm) {
    const days = t.d ? daysTo(t.d) : null, kmLeft = t.km ? t.km - curKm : null;
    const red = (days != null && days < 7) || (kmLeft != null && kmLeft <= 500);
    const yel = !red && ((days != null && days < 30) || (kmLeft != null && kmLeft <= 2000));
    const urgent = (days != null && days <= 7) || (kmLeft != null && kmLeft <= 500);
    const score = Math.min(days != null ? days : 1e6, kmLeft != null ? kmLeft / 40 : 1e6);
    return { days, kmLeft, red, yel, urgent, score };
  }
  const dlName = t => t.name || DLM[t.t]?.n || 'termen';
  function allDl() {
    const out = [];
    for (const car of S.data.cars) { const k = carKm(car); for (const t of dlOf(car.id)) out.push({ t, car, s: dlState(t, k) }); }
    return out.sort((a, b) => a.s.score - b.s.score);
  }
  const dlText = s => [s.days != null ? relD(s.days) : '', s.kmLeft != null ? (s.kmLeft < 0 ? `depășit cu ${kmf(-s.kmLeft)}` : `peste ${kmf(s.kmLeft)}`) : ''].filter(Boolean).join(' · ');

  // ---------- notificări (o singură dată pe zi pentru fiecare termen urgent) ----------
  function checkNotify() {
    try { if (typeof unlocked !== 'undefined' && !unlocked) return; } catch {}
    if (!S.data.dl.length) return;
    const day = iso(today());
    const mem = prefs.masina_ntf && prefs.masina_ntf.d === day ? prefs.masina_ntf : { d: day, ids: [] };
    const multi = S.data.cars.length > 1;
    const fresh = allDl().filter(x => x.s.urgent && !mem.ids.includes(x.t.id + '@' + (x.t.d || '') + (x.t.km || '')));
    if (!fresh.length) { if (prefs.masina_ntf !== mem) { prefs.masina_ntf = mem; savePrefs(); } return; }
    for (const x of fresh) mem.ids.push(x.t.id + '@' + (x.t.d || '') + (x.t.km || ''));
    if (mem.ids.length > 60) mem.ids = mem.ids.slice(-60);
    prefs.masina_ntf = mem; savePrefs();
    const line = x => `${dlName(x.t)}${multi ? ' (' + x.car.name + ')' : ''}: ${dlText(x.s)}`;
    if (fresh.length === 1) { const x = fresh[0]; notify('Mașina: ' + dlName(x.t), `${x.car.name}${x.car.plate ? ' (' + x.car.plate + ')' : ''} · ${dlText(x.s)}${x.t.d ? ' · ' + dShort(x.t.d) : ''}`); }
    else notify(`Mașina: ${fresh.length} termene urgente`, fresh.slice(0, 4).map(line).join(' · '));
  }

  // ---------- CSS ----------
  document.head.append(h('style', {}, `
.masina-wrap { padding: 2px 14px 96px; max-width: 1100px; margin: 0 auto; width: 100%; box-sizing: border-box; }
.masina-cars { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 6px; scrollbar-width: none; }
.masina-cars button { flex: none; min-height: 36px; padding: 0 12px; background: var(--panel); color: inherit; font-size: 13px; border-left: 3px solid transparent; }
.masina-cars button.on { border-left-color: var(--accent); }
.masina-meta { font-size: 12.5px; color: var(--sub); margin: 0 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masina-kpi { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 4px; margin-bottom: 8px; }
.masina-k { background: var(--panel); padding: 6px 9px 7px; min-width: 0; border-left: 2px solid var(--accent); }
.masina-k .l { font-size: 11px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masina-k .v { font-size: 20px; font-weight: 300; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masina-k .v small { font-size: 11px; color: var(--sub); margin-left: 3px; }
.masina-h { font-size: 12px; color: var(--sub); margin: 10px 0 4px; text-transform: lowercase; display: flex; justify-content: space-between; gap: 8px; }
.masina-chart { background: var(--panel); padding: 6px 6px 2px; }
.masina-chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.masina-chart .ln { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.masina-chart .av { stroke: var(--sub); stroke-dasharray: 3 3; stroke-width: 1; }
.masina-chart .gr { stroke: var(--line); stroke-width: 1; }
.masina-chart text { fill: var(--sub); font-size: 9px; }
.masina-chart text.v { fill: var(--fg); }
.masina-leg { display: flex; flex-wrap: wrap; gap: 3px 10px; font-size: 11px; color: var(--sub); padding: 4px 2px 6px; }
.masina-leg i { display: inline-block; width: 9px; height: 9px; margin-right: 4px; vertical-align: -1px; }
.masina-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 0 18px; }
.masina-r { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 3px 0; border-bottom: 1px solid var(--line); text-align: left; width: 100%; color: inherit; min-width: 0; }
.masina-r .dt { width: 40px; flex: none; text-align: center; line-height: 1.05; }
.masina-r .dt b { display: block; font-size: 19px; font-weight: 300; }
.masina-r .dt span { font-size: 10.5px; color: var(--sub); }
.masina-r .sq { width: 6px; align-self: stretch; flex: none; margin: 4px 0; }
.masina-r .tx { flex: 1; min-width: 0; }
.masina-r .t1 { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masina-r .t2 { font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.masina-r .am { text-align: right; font-size: 15px; white-space: nowrap; flex: none; }
.masina-r .am small { display: block; font-size: 11px; color: var(--sub); }
.masina-tag { display: inline-block; font-size: 10.5px; padding: 0 5px; line-height: 16px; border: 1px solid var(--line); color: var(--sub); }
.masina-pill { display: inline-block; font-size: 12px; padding: 2px 7px; min-width: 34px; text-align: center; background: var(--panel); color: var(--fg); }
.masina-pill.red { background: ${RED}; color: #fff; }
.masina-pill.yel { background: ${YEL}; color: #000; }
.masina-r.dl .sq { background: var(--line); }
.masina-r.dl.red .sq { background: ${RED}; }
.masina-r.dl.yel .sq { background: ${YEL}; }
.masina-sumcat { display: flex; flex-wrap: wrap; gap: 4px; margin: 2px 0 6px; }
.masina-sumcat span { font-size: 11.5px; background: var(--panel); padding: 3px 7px; border-left: 3px solid var(--c); }
.masina-form { display: grid; gap: 8px; max-height: 70vh; overflow-y: auto; padding: 0 2px 2px 0; }
.masina-form label { font-size: 11.5px; color: var(--sub); display: block; margin-bottom: 2px; }
.masina-f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.masina-f3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
.masina-f2 > div, .masina-f3 > div { min-width: 0; }
.masina-form .field { width: 100%; box-sizing: border-box; min-height: 44px; margin-bottom: 0 !important; }
.masina-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.masina-chips button { min-height: 32px; padding: 0 10px; font-size: 12.5px; background: rgba(128,128,128,.16); color: inherit; }
.masina-chips button.on { background: var(--accent); color: #fff; }
.masina-tg { display: flex; align-items: center; gap: 10px; min-height: 44px; width: 100%; color: inherit; text-align: left; }
.masina-tg span { flex: 1; font-size: 14px; }
.masina-hint { font-size: 12px; color: var(--sub); min-height: 15px; }
.masina-types { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 4px; }
.masina-types button { min-height: 44px; padding: 0 8px; font-size: 13.5px; background: rgba(128,128,128,.16); color: inherit; text-align: left; }
.masina-types button.on { background: var(--accent); color: #fff; }
.masina-empty { font-size: 13px; color: var(--sub); padding: 10px 0; }
.masina-dlmini .masina-r { min-height: 40px; }
/* plăci */
.tile .masina-tw { position: absolute; inset: 0; box-sizing: border-box; padding: 9px 11px 28px; display: flex; flex-direction: column; gap: 2px; text-align: left; overflow: hidden; }
.tile .masina-tw .row { display: flex; justify-content: space-between; gap: 6px; font-size: 12.5px; white-space: nowrap; line-height: 1.3; }
.tile .masina-tw .row span:first-child { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.tile .masina-tw .row b { font-weight: 600; }
.tile .masina-tw .row b.red { background: ${RED}; color: #fff; padding: 0 4px; }
.tile .masina-tw .row b.yel { background: ${YEL}; color: #000; padding: 0 4px; }
.tile .masina-tw .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .masina-spark { width: 100%; height: 100%; display: block; }
.tile .masina-spark polyline { fill: none; stroke: #fff; stroke-width: 2; stroke-linejoin: round; }
`));

  // ---------- grafice ----------
  function lineChart(iv, avg, u) {
    const pts = iv.slice(-14);
    const W = 360, H = 110, L = 28, R = 10, T = 12, B = 16;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
    if (pts.length < 2) return null;
    const vs = pts.map(p => p.c); let lo = Math.min(...vs, avg), hi = Math.max(...vs, avg);
    if (hi - lo < 0.5) { lo -= 0.5; hi += 0.5; }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const x = i => L + i * (W - L - R) / (pts.length - 1), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    for (const v of [hi - pad, lo + pad]) { svg.append(svgEl('line', { class: 'gr', x1: L, x2: W - R, y1: y(v), y2: y(v) })); const t = svgEl('text', { x: L - 4, y: y(v) + 3, 'text-anchor': 'end' }); t.textContent = fmt(v, 1); svg.append(t); }
    svg.append(svgEl('line', { class: 'av', x1: L, x2: W - R, y1: y(avg), y2: y(avg) }));
    svg.append(svgEl('polyline', { class: 'ln', points: pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.c).toFixed(1)).join(' ') }));
    pts.forEach((p, i) => svg.append(svgEl('circle', { cx: x(i), cy: y(p.c), r: i === pts.length - 1 ? 3.2 : 2, fill: 'var(--accent)' })));
    const lp = pts[pts.length - 1], lt = svgEl('text', { class: 'v', x: Math.min(x(pts.length - 1), W - R), y: y(lp.c) - 6, 'text-anchor': 'end' }); lt.textContent = fmt(lp.c, 1, 1) + ' ' + u + '/100';
    const d0 = svgEl('text', { x: L, y: H - 3 }); d0.textContent = dShort(pts[0].d);
    const d1 = svgEl('text', { x: W - R, y: H - 3, 'text-anchor': 'end' }); d1.textContent = dShort(lp.d);
    svg.append(lt, d0, d1);
    return svg;
  }
  function barChart(months) {
    const t = today(), keys = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); keys.push(iso(d).slice(0, 7)); }
    const tot = k => Object.values(months[k] || {}).reduce((a, b) => a + b, 0);
    const mx = Math.max(...keys.map(tot));
    if (!mx) return null;
    const W = 360, H = 120, T = 14, B = 15, gap = 10, bw = (W - gap * 7) / 6;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
    svg.append(svgEl('line', { class: 'gr', x1: 0, x2: W, y1: H - B, y2: H - B }));
    const used = new Set();
    keys.forEach((k, i) => {
      const x0 = gap + i * (bw + gap); let yb = H - B;
      for (const c of CATS) {
        const v = months[k]?.[c.id]; if (!v) continue; used.add(c.id);
        const hh = v / mx * (H - T - B); yb -= hh;
        svg.append(svgEl('rect', { x: x0, y: yb, width: bw, height: Math.max(0.5, hh), fill: c.c }));
      }
      const s = tot(k);
      if (s) { const tv = svgEl('text', { class: 'v', x: x0 + bw / 2, y: yb - 3, 'text-anchor': 'middle' }); tv.textContent = fmt(s, 0); svg.append(tv); }
      const tl = svgEl('text', { x: x0 + bw / 2, y: H - 3, 'text-anchor': 'middle' }); tl.textContent = MON[+k.slice(5) - 1]; svg.append(tl);
    });
    const leg = h('div', { class: 'masina-leg' }, ...CATS.filter(c => used.has(c.id)).map(c => h('span', {}, h('i', { style: { background: c.c } }), c.n)));
    return h('div', { class: 'masina-chart' }, svg, leg);
  }

  // ---------- formulare ----------
  const field = (label, inp) => h('div', {}, h('label', {}, label), inp);
  const btnRow = (...b) => h('div', { class: 'row' }, ...b);
  const focusLater = el => setTimeout(() => el && el.focus(), 90);
  const toggleRow = (label, on, cb) => { const t = h('div', { class: 'toggle' + (on ? ' on' : '') }, h('i')); return h('button', { type: 'button', class: 'masina-tg', onclick: () => { on = !on; t.classList.toggle('on', on); cb(on); } }, h('span', {}, label), t); };

  function carForm(car) {
    const isNew = !car;
    return dialog((box, close) => {
      const f = Object.assign({ id: uid(), name: '', plate: '', fuel: 'benzina', km0: 0 }, car || {});
      const nm = h('input', { class: 'field', value: f.name, placeholder: 'ex. Logan, Octavia', autocapitalize: 'sentences' });
      const pl = h('input', { class: 'field', value: f.plate, placeholder: 'B-123-ABC', autocapitalize: 'characters', spellcheck: 'false' });
      const km = h('input', { class: 'field', value: f.km0 ? String(f.km0) : '', inputmode: 'numeric', placeholder: 'km la bord acum' });
      let fuel = f.fuel;
      const ch = h('div', { class: 'masina-chips' });
      const drawCh = () => ch.replaceChildren(...Object.entries(FUELS).map(([k, n]) => h('button', { type: 'button', class: fuel === k ? 'on' : '', onclick: () => { fuel = k; drawCh(); } }, n)));
      drawCh();
      box.append(h('h3', {}, isNew ? 'mașină nouă' : 'editează mașina'), h('div', { class: 'masina-form' },
        field('nume', nm), h('div', { class: 'masina-f2' }, field('număr de înmatriculare', pl), field('kilometraj inițial', km)),
        field('combustibil', ch)),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          if (!nm.value.trim()) { anim.shake(nm); nm.focus(); return; }
          const v = { ...f, name: nm.value.trim(), plate: pl.value.trim().toUpperCase(), fuel, km0: Math.round(num(km.value)) };
          if (car) Object.assign(car, v); else { S.data.cars.push(v); prefs.masina_car = v.id; savePrefs(); }
          save(); close(v);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      if (isNew) focusLater(nm);
    });
  }

  function stations(carId) {
    const m = new Map();
    S.data.fills.slice().sort(byDateDesc).forEach((f, i) => { if (!f.st) return; const k = f.st.trim(); const o = m.get(k) || { n: k, c: 0, r: i }; o.c++; m.set(k, o); });
    return [...m.values()].sort((a, b) => (b.c - a.c) || (a.r - b.r)).map(o => o.n);
  }

  function fillForm(car, fill) {
    const isNew = !fill, u = unit(car);
    const prev = fillsOf(car.id).sort(byDateDesc);
    const last = prev[0];
    const f = Object.assign({ id: uid(), car: car.id, d: iso(today()), km: 0, q: 0, ppu: last?.ppu || 0, tot: 0, full: true, st: '' }, fill || {});
    return dialog((box, close) => {
      const dt = h('input', { class: 'field', type: 'date', value: f.d, max: iso(today()) });
      const lastKm = carKm(car);
      const km = h('input', { class: 'field', inputmode: 'numeric', value: f.km ? String(f.km) : '', placeholder: lastKm ? fmt(lastKm, 0) + ' + …' : 'km la bord' });
      const q = h('input', { class: 'field', inputmode: 'decimal', value: f.q ? fin(f.q, 2) : '', placeholder: u === 'l' ? 'litri' : 'kWh' });
      const pp = h('input', { class: 'field', inputmode: 'decimal', value: f.ppu ? fin(f.ppu, 3) : '', placeholder: 'lei/' + u });
      const tt = h('input', { class: 'field', inputmode: 'decimal', value: f.tot ? fin(f.tot, 2) : '', placeholder: 'lei' });
      const hint = h('div', { class: 'masina-hint' });
      let src = fill && fill.tot && !fill.ppu ? 'tot' : (pp.value ? 'ppu' : 'tot');
      const recalc = () => {
        const qq = num(q.value);
        if (src === 'ppu') { const p = num(pp.value); tt.value = qq && p ? fin(qq * p, 2) : ''; }
        else { const t = num(tt.value); pp.value = qq && t ? fin(t / qq, 3) : pp.value; }
        const k = num(km.value);
        hint.textContent = k && lastKm && isNew && k > lastKm ? `+${kmf(k - lastKm)} de la ultima înregistrare` : '';
      };
      q.oninput = recalc; km.oninput = recalc;
      pp.oninput = () => { src = 'ppu'; recalc(); };
      tt.oninput = () => { src = 'tot'; recalc(); };
      let full = f.full;
      const sts = stations(car.id);
      const dl = h('datalist', { id: 'masina-st-list' }, ...sts.map(s => h('option', { value: s })));
      const st = h('input', { class: 'field', value: f.st, placeholder: 'stația (ex. OMV, Petrom)', list: 'masina-st-list', autocapitalize: 'words' });
      const chips = h('div', { class: 'masina-chips' }, ...sts.slice(0, 5).map(s => h('button', { type: 'button', onclick: () => { st.value = s; } }, s)));
      box.append(h('h3', {}, isNew ? 'alimentare' : 'editează alimentarea'), h('div', { class: 'masina-form' },
        h('div', { class: 'masina-f2' }, field('data', dt), field('km la bord', km)), hint,
        h('div', { class: 'masina-f3' }, field(u === 'l' ? 'litri' : 'kWh', q), field('preț/' + u, pp), field('total lei', tt)),
        toggleRow('plin (rezervorul umplut complet)', full, v => { full = v; }),
        h('div', {}, h('label', {}, 'stația'), st, dl, sts.length ? chips : null)),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          recalc();
          const v = { ...f, d: dt.value || iso(today()), km: Math.round(num(km.value)), q: num(q.value), ppu: num(pp.value), tot: num(tt.value), full, st: st.value.trim() };
          if (!v.km) { anim.shake(km); km.focus(); return; }
          if (!v.q) { anim.shake(q); q.focus(); return; }
          if (!v.tot && v.ppu) v.tot = Math.round(v.q * v.ppu * 100) / 100;
          if (!v.ppu && v.tot) v.ppu = Math.round(v.tot / v.q * 1000) / 1000;
          const others = fillsOf(car.id).filter(x => x.id !== v.id);
          const before = others.filter(x => x.d < v.d).reduce((m, x) => Math.max(m, x.km), 0);
          const after = others.filter(x => x.d > v.d).reduce((m, x) => Math.min(m, x.km), Infinity);
          if (v.km <= before) { anim.shake(km); hint.textContent = `km trebuie să fie peste ${fmt(before, 0)} (alimentarea anterioară)`; return; }
          if (v.km >= after) { anim.shake(km); hint.textContent = `km trebuie să fie sub ${fmt(after, 0)} (alimentarea următoare)`; return; }
          if (fill) Object.assign(fill, v); else S.data.fills.push(v);
          save(); close(v);
          const c = cons(car).byFill[v.id];
          toast(c ? `consum: ${fmt(c.c, 1, 1)} ${u}/100 km pe ${kmf(c.dist)}` : v.full ? 'alimentare salvată' : 'alimentare parțială salvată (se adaugă la următorul plin)');
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      if (isNew) focusLater(km);
    });
  }

  function expForm(car, ex, preset) {
    const isNew = !ex;
    const f = Object.assign({ id: uid(), car: car.id, d: iso(today()), cat: 'service', amt: 0, km: 0, note: '' }, preset || {}, ex || {});
    return dialog((box, close) => {
      let cat = f.cat;
      const ch = h('div', { class: 'masina-types' });
      const drawCh = () => ch.replaceChildren(...CATS.filter(c => c.id !== 'comb').map(c => h('button', { type: 'button', class: cat === c.id ? 'on' : '', style: { borderLeft: '3px solid ' + c.c }, onclick: () => { cat = c.id; drawCh(); } }, c.n)));
      drawCh();
      const am = h('input', { class: 'field', inputmode: 'decimal', value: f.amt ? fin(f.amt, 2) : '', placeholder: 'lei' });
      const dt = h('input', { class: 'field', type: 'date', value: f.d });
      const km = h('input', { class: 'field', inputmode: 'numeric', value: f.km ? String(f.km) : '', placeholder: carKm(car) ? fmt(carKm(car), 0) + ' (opțional)' : 'opțional' });
      const nt = h('input', { class: 'field', value: f.note, placeholder: 'notă (ex. plăcuțe frână față)', autocapitalize: 'sentences' });
      box.append(h('h3', {}, isNew ? 'cheltuială' : 'editează cheltuiala'), h('div', { class: 'masina-form' },
        ch, h('div', { class: 'masina-f3' }, field('sumă (lei)', am), field('data', dt), field('km', km)), nt),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          const v = { ...f, cat, amt: num(am.value), d: dt.value || iso(today()), km: Math.round(num(km.value)), note: nt.value.trim() };
          if (!v.amt) { anim.shake(am); am.focus(); return; }
          if (ex) Object.assign(ex, v); else S.data.exp.push(v);
          save(); close(v); toast(`${CAT[cat].n}: ${lei(v.amt)}`);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      if (isNew && !preset) focusLater(am);
    });
  }

  function suggestDate(t, from) {
    const base = from && daysTo(from) > -400 ? from : iso(today());
    if (t === 'iarna' || t === 'vara') {
      const d = today(), m = t === 'iarna' ? 10 : 3; let y = d.getFullYear();
      if (new Date(y, m, 1) <= d) y++;
      return iso(new Date(y, m, 1));
    }
    return addY(base, DLM[t]?.y || 1);
  }
  function dlForm(car, dl, renew) {
    const isNew = !dl;
    const f = Object.assign({ id: uid(), car: car.id, t: 'rca', name: '', d: '', km: 0, note: '' }, dl || {});
    if (renew) { f.d = f.d ? suggestDate(f.t, f.d) : ''; if (f.km && DLM[f.t]?.k) f.km = Math.max(f.km, carKm(car)) + DLM[f.t].k; }
    return dialog((box, close) => {
      let t = f.t;
      const ch = h('div', { class: 'masina-types' });
      const nm = h('input', { class: 'field', value: f.name, placeholder: 'nume (opțional)', autocapitalize: 'sentences' });
      const dt = h('input', { class: 'field', type: 'date', value: f.d || (isNew ? suggestDate('rca') : '') });
      const km = h('input', { class: 'field', inputmode: 'numeric', value: f.km ? String(f.km) : '', placeholder: 'la km (opțional)' });
      const kmWrap = field('sau la km', km);
      const cost = h('input', { class: 'field', inputmode: 'decimal', placeholder: 'lei (opțional)' });
      const nt = h('input', { class: 'field', value: f.note, placeholder: 'notă (ex. Allianz, nr. poliță)' });
      const hint = h('div', { class: 'masina-hint' });
      const upd = () => { const d = dt.value ? daysTo(dt.value) : null; hint.textContent = [d != null ? relD(d) : '', km.value ? 'acum: ' + kmf(carKm(car)) : ''].filter(Boolean).join(' · '); };
      const drawCh = () => ch.replaceChildren(...DLT.map(x => h('button', { type: 'button', class: t === x.id ? 'on' : '', onclick: () => {
        t = x.id; drawCh();
        if (isNew) { dt.value = suggestDate(t); if (x.k && !km.value) km.value = String(Math.round((carKm(car) + x.k) / 100) * 100); upd(); }
        nm.style.display = t === 'alt' ? '' : 'none';
      } }, x.n)));
      drawCh(); nm.style.display = t === 'alt' || f.name ? '' : 'none';
      dt.oninput = upd; km.oninput = upd; upd();
      box.append(h('h3', {}, renew ? 'reînnoiește: ' + dlName(f) : isNew ? 'termen nou' : 'editează termenul'), h('div', { class: 'masina-form' },
        isNew ? ch : null, nm,
        h('div', { class: 'masina-f2' }, field('expiră la', dt), kmWrap), hint,
        renew ? field('cost (se adaugă la cheltuieli)', cost) : null, nt),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          const v = { ...f, t, name: t === 'alt' || nm.value.trim() ? nm.value.trim() : '', d: dt.value, km: Math.round(num(km.value)), note: nt.value.trim() };
          if (!v.d && !v.km) { anim.shake(dt); return; }
          if (dl) Object.assign(dl, v); else S.data.dl.push(v);
          const c = num(cost.value);
          if (renew && c) S.data.exp.push({ id: uid(), car: car.id, d: iso(today()), cat: DLM[t]?.cat || 'alt', amt: c, km: carKm(car), note: dlName(v) });
          save(); close(v);
          setTimeout(checkNotify, 200);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    });
  }

  function carsBox() {
    return dialog((box, close) => {
      const list = h('div', {});
      const draw = () => list.replaceChildren(...S.data.cars.map(c => h('div', { class: 'masina-r' },
        h('button', { class: 'tx', style: { minHeight: '44px', textAlign: 'left', color: 'inherit' }, onclick: () => { prefs.masina_car = c.id; savePrefs(); emit(); close(); } },
          h('div', { class: 't1' }, (curCar() === c ? '● ' : '') + c.name), h('div', { class: 't2' }, [c.plate, FUELS[c.fuel], kmf(carKm(c))].filter(Boolean).join(' · '))),
        h('button', { class: 'round', 'aria-label': 'editează', html: ic('edit', ''), onclick: async () => { await carForm(c); draw(); } }),
        h('button', { class: 'round', 'aria-label': 'șterge', html: ic('trash', ''), onclick: async () => {
          if (!(await confirmBox(`Ștergi „${c.name}”?`, 'Se șterg și alimentările, cheltuielile și termenele ei.', 'șterge'))) return;
          for (const k of ['fills', 'exp', 'dl']) S.data[k] = S.data[k].filter(x => x.car !== c.id);
          S.data.cars = S.data.cars.filter(x => x !== c); save(); draw();
        } }))));
      draw();
      box.append(h('h3', {}, 'mașinile mele'), list, btnRow(h('button', { class: 'btn acc', onclick: async () => { const v = await carForm(); if (v) close(); } }, '+ mașină'), h('button', { class: 'btn', onclick: () => close() }, 'gata')));
    });
  }

  // ---------- export CSV ----------
  function csv(name, head, rows) {
    const cell = v => { const s = typeof v === 'number' ? fin(v, 3) : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const txt = '﻿' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('descărcat: ' + name);
  }
  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'masina';
  function exportFills(car) {
    const c = cons(car), u = unit(car);
    csv(`alimentari-${slug(car.name)}.csv`, ['data', 'km', u === 'l' ? 'litri' : 'kWh', 'pret/' + u, 'total lei', 'plin', 'statia', `consum ${u}/100km`],
      fillsOf(car.id).sort((a, b) => a.d.localeCompare(b.d) || a.km - b.km).map(f => [f.d, f.km, f.q, f.ppu, f.tot, f.full ? 'da' : 'nu', f.st, c.byFill[f.id] ? Math.round(c.byFill[f.id].c * 100) / 100 : '']));
  }
  function exportExp(car) {
    csv(`cheltuieli-${slug(car.name)}.csv`, ['data', 'categorie', 'suma lei', 'km', 'nota'],
      expOf(car.id).sort((a, b) => a.d.localeCompare(b.d)).map(e => [e.d, CAT[e.cat]?.n || e.cat, e.amt, e.km || '', e.note]));
  }

  // ---------- paginile ----------
  const urgN = n => n ? (n === 1 ? '1 urgent' : n + ' urgente') : '';
  const kpi = (l, v, s) => h('div', { class: 'masina-k' }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v, s ? h('small', {}, s) : null));
  const dateCell = s => { const d = parse(s); return h('div', { class: 'dt' }, h('b', {}, String(d.getDate())), h('span', {}, MON[d.getMonth()] + (d.getFullYear() !== today().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : ''))); };
  function noCar(box) {
    box.append(emptyState({ icon: 'masina', title: 'nicio mașină', text: 'Adaugă mașina ta ca să ții evidența alimentărilor, a consumului, a cheltuielilor și a termenelor (RCA, ITP, rovinietă).', action: { label: 'adaugă mașina', run: () => carForm() }, color: 'var(--accent)' }));
  }
  function dlRow(x, st, showCar) {
    const { t, s, car } = x;
    const cls = s.red ? ' red' : s.yel ? ' yel' : '';
    const big = s.days != null ? (s.days < 0 ? '−' + (-s.days) : String(s.days)) : fmt(Math.round(s.kmLeft / 100) / 10, 1) + 'k';
    return h('button', { class: 'masina-r dl' + cls, onclick: () => dlMenu(car, t) },
      h('div', { class: 'sq' }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, dlName(t) + (showCar ? ' · ' + car.name : '')),
        h('div', { class: 't2' }, [t.d ? dShort(t.d) : '', t.km ? 'la ' + kmf(t.km) : '', dlText(s), t.note].filter(Boolean).join(' · '))),
      h('div', { class: 'am' }, h('span', { class: 'masina-pill' + cls }, big), h('small', {}, s.days != null ? (Math.abs(s.days) === 1 ? 'zi' : 'zile') : 'km rămași')));
  }
  function dlMenu(car, t) {
    sheet(dlName(t) + ' · ' + car.name, [
      { label: 'reînnoit (data următoare)', run: () => dlForm(car, t, true) },
      { label: 'editează', run: () => dlForm(car, t) },
      { label: 'șterge', danger: true, run: async () => { if (await confirmBox(`Ștergi „${dlName(t)}”?`, 'Termenul nu se mai afișează și nu mai primești reamintiri.', 'șterge')) { S.data.dl = S.data.dl.filter(x => x !== t); save(); } } },
    ]);
  }

  function drawSum(st) {
    const box = st.pg.sum; box.replaceChildren();
    const car = curCar(); if (!car) { noCar(box); return; }
    if (S.data.cars.length > 1) box.append(h('div', { class: 'masina-cars' }, ...S.data.cars.map(c => h('button', { class: c === car ? 'on' : '', onclick: () => { prefs.masina_car = c.id; savePrefs(); emit(); } }, c.name))));
    const s = stats(car), u = unit(car);
    box.append(h('div', { class: 'masina-meta' }, [car.plate, FUELS[car.fuel], 'acum ' + kmf(carKm(car))].filter(Boolean).join(' · ')));
    box.append(h('div', { class: 'masina-kpi' },
      kpi('consum mediu', s.c.avg ? fmt(s.c.avg, 1, 1) : '—', u + '/100 km'),
      kpi('ultimul consum', s.c.last ? fmt(s.c.last, 1, 1) : '—', u + '/100 km'),
      kpi('cost pe km', s.totKm ? fmt(s.totKm, 2) : '—', 'lei/km'),
      kpi('combustibil pe km', s.c.fuelKm ? fmt(s.c.fuelKm, 2) : '—', 'lei/km'),
      kpi('luna asta', fmt(s.mNow, 0), 'lei'),
      kpi('lunar (medie)', fmt(s.perMonth, 0), 'lei'),
      kpi('anul ' + today().getFullYear(), fmt(s.yearTot, 0), 'lei'),
      kpi('parcurs (plin la plin)', fmt(s.c.dist, 0), 'km')));
    const dls = allDl().filter(x => x.car === car);
    if (dls.length) {
      box.append(h('div', { class: 'masina-h' }, h('span', {}, 'termene'), h('span', {}, urgN(dls.filter(x => x.s.urgent).length))),
        h('div', { class: 'masina-list masina-dlmini' }, ...dls.slice(0, 3).map(x => dlRow(x, st))));
    }
    const lc = lineChart(s.c.iv, s.c.avg, u);
    box.append(h('div', { class: 'masina-h' }, h('span', {}, 'consum pe ultimele plinuri'), h('span', {}, s.c.avg ? 'medie ' + fmt(s.c.avg, 1, 1) : '')),
      lc ? h('div', { class: 'masina-chart' }, lc) : h('div', { class: 'masina-empty' }, 'Graficul apare după trei plinuri (consumul se calculează între două plinuri; alimentările parțiale se adună la următorul plin).'));
    const bc = barChart(s.months);
    box.append(h('div', { class: 'masina-h' }, h('span', {}, 'cheltuieli pe luni (lei)'), h('span', {}, 'total ' + lei(s.total))),
      bc || h('div', { class: 'masina-empty' }, 'Nicio cheltuială în ultimele 6 luni.'));
    window.anim && anim.stagger(box, '.masina-k, .masina-r');
  }
  function drawFills(st) {
    const box = st.pg.fills; box.replaceChildren();
    const car = curCar(); if (!car) { noCar(box); return; }
    const u = unit(car), c = cons(car), fl = fillsOf(car.id).sort(byDateDesc);
    if (!fl.length) { box.append(emptyState({ icon: 'mas_pompa', title: 'nicio alimentare', text: 'Notează fiecare alimentare (km de la bord, litri, preț). La două plinuri consecutive vezi consumul real.', action: { label: 'adaugă alimentare', run: () => fillForm(car) }, color: 'var(--accent)' })); return; }
    const tq = fl.reduce((a, f) => a + f.q, 0), tt = fl.reduce((a, f) => a + (f.tot || 0), 0);
    box.append(h('div', { class: 'masina-meta' }, `${fl.length} alimentări · ${fmt(tq, 0)} ${u} · ${lei(tt)}${tq ? ' · medie ' + fmt(tt / tq, 2) + ' lei/' + u : ''}`));
    const list = h('div', { class: 'masina-list' });
    for (const f of fl.slice(0, 300)) {
      const iv = c.byFill[f.id];
      list.append(h('button', { class: 'masina-r', onclick: () => sheet(dShort(f.d) + ' · ' + fmt(f.q, 2) + ' ' + u, [
        { label: 'editează', run: () => fillForm(car, f) },
        { label: 'șterge', danger: true, run: async () => { if (await confirmBox('Ștergi alimentarea?', `${dShort(f.d)} · ${kmf(f.km)} · ${lei(f.tot)}`, 'șterge')) { S.data.fills = S.data.fills.filter(x => x !== f); save(); } } },
      ]) }, dateCell(f.d),
        h('div', { class: 'tx' }, h('div', { class: 't1' }, `${fmt(f.q, 2)} ${u}`, f.st ? h('span', { class: 'sub' }, ' · ' + f.st) : null),
          h('div', { class: 't2' }, `${kmf(f.km)}${f.ppu ? ' · ' + fmt(f.ppu, 2) + ' lei/' + u : ''}`)),
        h('div', { class: 'am' }, lei(f.tot || 0), h('small', {}, iv ? `${fmt(iv.c, 1, 1)} ${u}/100` : f.full ? 'plin' : h('span', { class: 'masina-tag' }, 'parțial')))));
    }
    box.append(list);
    window.anim && fl.length < 60 && anim.stagger(list);
  }
  function drawExp(st) {
    const box = st.pg.exp; box.replaceChildren();
    const car = curCar(); if (!car) { noCar(box); return; }
    const ex = expOf(car.id).sort(byDateDesc);
    if (!ex.length) { box.append(emptyState({ icon: 'mas_chei', title: 'nicio cheltuială', text: 'Service, revizii, piese, anvelope, spălătorie, parcare, amenzi, taxe — toate la un loc, pe luni și pe categorii.', action: { label: 'adaugă cheltuială', run: () => expForm(car) }, color: 'var(--accent)' })); return; }
    const yr = String(today().getFullYear()), by = {};
    let ty = 0;
    for (const e of ex) if (e.d.startsWith(yr)) { by[e.cat] = (by[e.cat] || 0) + e.amt; ty += e.amt; }
    box.append(h('div', { class: 'masina-meta' }, `anul ${yr}: ${lei(ty)} fără combustibil · total ${lei(ex.reduce((a, e) => a + e.amt, 0))}`));
    if (ty) box.append(h('div', { class: 'masina-sumcat' }, ...CATS.filter(c => by[c.id]).sort((a, b) => by[b.id] - by[a.id]).map(c => h('span', { style: { '--c': c.c } }, c.n + ' ' + fmt(by[c.id], 0)))));
    const list = h('div', { class: 'masina-list' });
    let lastM = '';
    for (const e of ex.slice(0, 300)) {
      const m = ym(e.d);
      if (m !== lastM) { lastM = m; const mt = ex.filter(x => ym(x.d) === m).reduce((a, x) => a + x.amt, 0); list.append(h('div', { class: 'masina-h', style: { gridColumn: '1 / -1' } }, h('span', {}, MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4)), h('span', {}, lei(mt)))); }
      const c = CAT[e.cat] || CAT.alt;
      list.append(h('button', { class: 'masina-r', onclick: () => sheet(c.n + ' · ' + lei(e.amt), [
        { label: 'editează', run: () => expForm(car, e) },
        { label: 'șterge', danger: true, run: async () => { if (await confirmBox('Ștergi cheltuiala?', `${c.n} · ${dShort(e.d)} · ${lei(e.amt)}`, 'șterge')) { S.data.exp = S.data.exp.filter(x => x !== e); save(); } } },
      ]) }, dateCell(e.d), h('div', { class: 'sq', style: { background: c.c } }),
        h('div', { class: 'tx' }, h('div', { class: 't1' }, c.n), h('div', { class: 't2' }, [e.note, e.km ? kmf(e.km) : ''].filter(Boolean).join(' · ') || '—')),
        h('div', { class: 'am' }, lei(e.amt))));
    }
    box.append(list);
    window.anim && ex.length < 60 && anim.stagger(list);
  }
  function drawDl(st) {
    const box = st.pg.dl; box.replaceChildren();
    const car = curCar(); if (!car) { noCar(box); return; }
    const all = allDl(), multi = S.data.cars.length > 1;
    const mine = all.filter(x => x.car === car), other = all.filter(x => x.car !== car && x.s.urgent);
    if (!mine.length) box.append(emptyState({ icon: 'mas_doc', title: 'niciun termen', text: 'Adaugă RCA, ITP, rovinieta, CASCO, revizia (la dată sau la km), schimbul de anvelope, trusa și extinctorul. Primești o notificare cu 7 zile înainte.', action: { label: 'adaugă termen', run: () => dlForm(car) }, color: 'var(--accent)' }));
    else {
      const n = mine.filter(x => x.s.urgent).length;
      box.append(h('div', { class: 'masina-meta' }, `${mine.length === 1 ? '1 termen' : mine.length + ' termene'} · ${urgN(n) || 'nimic urgent'} · atinge pentru „reînnoit”`));
      box.append(h('div', { class: 'masina-list' }, ...mine.map(x => dlRow(x, st))));
    }
    if (multi && other.length) box.append(h('div', { class: 'masina-h' }, h('span', {}, 'urgente la celelalte mașini')), h('div', { class: 'masina-list' }, ...other.map(x => dlRow(x, st, true))));
    window.anim && anim.stagger(box, '.masina-r');
  }
  const DRAW = { sum: drawSum, fills: drawFills, exp: drawExp, dl: drawDl };
  // desenează doar pagina vizibilă; celelalte se redesenează când ajungi la ele
  function paint(st) {
    st.dirty = { sum: 1, fills: 1, exp: 1, dl: 1 };
    if (!st.vis) return;
    const car = curCar();
    if (st.nameEl) st.nameEl.textContent = 'MAȘINA' + (car ? ' · ' + (car.plate || car.name).toUpperCase() : '');
    DRAW[st.cur](st); st.dirty[st.cur] = 0;
  }

  // ---------- placa ----------
  function spark(iv) {
    const pts = iv.slice(-10).map(x => x.c);
    if (pts.length < 2) return null;
    let lo = Math.min(...pts), hi = Math.max(...pts); if (hi - lo < .3) { lo -= .3; hi += .3; }
    const svg = svgEl('svg', { class: 'masina-spark', viewBox: '0 0 100 50', preserveAspectRatio: 'none' });
    svg.append(svgEl('polyline', { points: pts.map((v, i) => (i * 100 / (pts.length - 1)).toFixed(1) + ',' + (4 + (hi - v) / (hi - lo) * 42).toFixed(1)).join(' '), 'vector-effect': 'non-scaling-stroke' }));
    return svg;
  }
  function liveTile(L) {
    if (!S.fetched) load().then(() => { if (L.tile.isConnected) liveTile(L); });
    checkNotify();
    const all = allDl(), urg = all.filter(x => x.s.urgent).length;
    const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = urg || '';
    const car = curCar();
    L.hasBack = false;
    if (L.size === 's' || !car) { if (!car && L.size !== 's') { L.front.innerHTML = ''; L.front.append(h('div', { class: 'masina-tw' }, h('div', { class: 'mid' }, 'mașina'), h('div', { class: 'small' }, 'adaugă mașina, alimentările și termenele'))); } return; }
    const s = stats(car), u = unit(car), multi = S.data.cars.length > 1;
    const w = h('div', { class: 'masina-tw' });
    const dlLine = x => h('div', { class: 'row' }, h('span', {}, dlName(x.t) + (multi && x.car !== car ? ' · ' + x.car.name : '')),
      h('b', { class: x.s.red ? 'red' : x.s.yel ? 'yel' : '' }, x.s.days != null ? (x.s.days < 0 ? 'expirat' : x.s.days === 0 ? 'azi' : x.s.days + ' z') : (x.s.kmLeft < 0 ? 'depășit' : kmf(x.s.kmLeft))));
    if (L.size === 'm') {
      const nx = all[0];
      w.append(h('div', { class: 'small nm' }, car.name));
      if (nx) w.append(h('div', { class: 'mid nm' }, dlName(nx.t)),
        h('div', { class: 'big', style: { fontSize: '30px', display: 'flex', alignItems: 'baseline', gap: '5px' } }, nx.s.days != null ? String(nx.s.days) : fmt(nx.s.kmLeft, 0), h('span', { class: 'small' }, nx.s.days != null ? (Math.abs(nx.s.days) === 1 ? 'zi' : 'zile') : 'km')),
        ...all.slice(1, 3).map(dlLine));
      else w.append(h('div', { class: 'small' }, 'niciun termen'));
      w.append(h('div', { class: 'small', style: { marginTop: 'auto' } }, s.c.avg ? `${fmt(s.c.avg, 1, 1)} ${u}/100 km` : 'consum: după 2 plinuri'));
    } else {
      const lastFull = fillsOf(car.id).filter(f => f.full).sort(byDateDesc)[0];
      w.append(h('div', { class: 'row' }, h('span', { class: 'small' }, car.name), h('span', { class: 'small' }, car.plate || '')));
      for (const x of all.slice(0, 3)) w.append(dlLine(x));
      if (!all.length) w.append(h('div', { class: 'row' }, h('span', {}, 'niciun termen adăugat'), h('span', {})));
      w.append(h('div', { class: 'row', style: { marginTop: 'auto' } }, h('span', {}, s.c.avg ? `consum ${fmt(s.c.avg, 1, 1)} ${u}/100` : 'consum: după 2 plinuri'), h('span', {}, s.totKm ? fmt(s.totKm, 2) + ' lei/km' : '')),
        h('div', { class: 'row' }, h('span', {}, lastFull ? `plin ${dShort(lastFull.d)} · ${fmt(lastFull.q, 1)} ${u}` : 'niciun plin'), h('span', {}, 'luna: ' + lei(s.mNow))));
    }
    L.front.innerHTML = ''; L.front.append(w);
    const sp = spark(s.c.iv);
    if (sp) {
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'masina-tw' }, h('div', { class: 'small' }, `consum · ultimul ${fmt(s.c.last, 1, 1)} ${u}/100`), h('div', { style: { flex: 1, minHeight: 0, paddingTop: '4px' } }, sp)));
      L.hasBack = true;
    }
    if (!L._sub) { L._sub = () => { if (L.tile.isConnected) liveTile(L); else S.subs.delete(L._sub); }; S.subs.add(L._sub); }
  }

  register({
    id: ID, name: 'Mașina', icon: 'masina', color: '#a20025',
    build(el, st) {
      st.pg = { sum: h('div', { class: 'masina-wrap' }), fills: h('div', { class: 'masina-wrap' }), exp: h('div', { class: 'masina-wrap' }), dl: h('div', { class: 'masina-wrap' }) };
      st.dirty = { sum: 1, fills: 1, exp: 1, dl: 1 }; st.cur = 'sum';
      const pg = (n, k) => ({ title: n, el: h('div', { class: 'app-body', style: { padding: 0 } }, st.pg[k]), onShow: () => { st.cur = k; if (st.dirty[k] && st.vis) { DRAW[k](st); st.dirty[k] = 0; } } });
      const pv = pivot('MAȘINA', [pg('sumar', 'sum'), pg('alimentări', 'fills'), pg('cheltuieli', 'exp'), pg('termene', 'dl')]);
      const need = fn => () => { const c = curCar(); if (!c) { carForm(); return; } fn(c); };
      el.append(pv, appbar([
        { icon: 'mas_pompa', label: 'alimentare', run: need(c => fillForm(c)) },
        { icon: 'mas_chei', label: 'cheltuială', run: need(c => expForm(c)) },
        { icon: 'mas_doc', label: 'termen', run: need(c => dlForm(c)) },
        { icon: 'mas_mai', label: 'mai mult', run: () => { const c = curCar(); sheet('mașina', [
          { label: 'mașinile mele' + (S.data.cars.length ? ` (${S.data.cars.length})` : ''), run: () => carsBox() },
          ...(c ? [{ label: 'export alimentări (CSV)', run: () => exportFills(c) }, { label: 'export cheltuieli (CSV)', run: () => exportExp(c) }] : []),
          { label: 'reîmprospătează de pe server', run: () => load(true).then(() => paint(st)) },
        ]); } },
      ]));
      st.nameEl = el.querySelector('.app-name');
      st.pages = el.querySelector('.pv-pages');
      S.subs.add(() => paint(st));
    },
    hide(el, st) { st.vis = false; },
    async show(el, st) {
      st.vis = true;
      if (st.dirty[st.cur]) paint(st);
      checkNotify();
      await load(true);
      checkNotify();
    },
    live: liveTile,
  });
})();
