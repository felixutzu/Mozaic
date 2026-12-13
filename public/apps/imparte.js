// Împarte — cheltuieli comune pe grupuri (vacanță, chirie, cină cu prietenii): cine a plătit, cum se împarte,
// solduri, „cine cui cât dă” cu număr minim de transferuri, decontări, statistici, rezumat partajabil, export CSV.
// Toate sumele sunt în BANI (numere întregi) — niciodată float pentru bani.
// Date: /.mozaic/imparte.json pe server + copie în localStorage ca să pornească instant.
(() => {
  const ID = 'imparte', PATH = '/.mozaic/imparte.json', CACHE = 'mozaic-imparte';

  // =====================================================================
  // NUCLEU (fără DOM; testat în Node)
  // =====================================================================
  // „12,50” / „12.5” / „1.234,56” / „1 234” → bani (întreg); NaN dacă nu e un număr
  function parseBani(v) {
    let t = String(v ?? '').trim().replace(/[\s ]/g, '').replace(/^\+/, '');
    let neg = false;
    if (/^[-−]/.test(t)) { neg = true; t = t.slice(1); }
    if (!t) return 0;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else { const p = t.split('.'); if (p.length > 2 || (p.length === 2 && p[1].length === 3)) t = p.join(''); }
    if (!/^\d*(\.\d*)?$/.test(t) || t === '.') return NaN;
    const [i, f = ''] = t.split('.');
    let b = Number(i || 0) * 100 + Number((f + '00').slice(0, 2));
    if ((f[2] || '0') >= '5') b += 1;
    return neg ? -b : b;
  }
  // bani → „1.234,50” (zecimalele doar dacă există, sau mereu cu always2)
  function fmtNum(b, always2) {
    const neg = b < 0, a = Math.abs(Math.round(b)), w = Math.floor(a / 100), c = a % 100;
    return (neg ? '−' : '') + w.toLocaleString('ro-RO') + (c || always2 ? ',' + String(c).padStart(2, '0') : '');
  }
  const money = (b, cur = 'lei', always2) => fmtNum(b, always2) + ' ' + (cur || 'lei');
  const plain = b => (b < 0 ? '-' : '') + Math.floor(Math.abs(b) / 100) + ',' + String(Math.abs(b) % 100).padStart(2, '0'); // pentru CSV

  // împarte `total` bani proporțional cu ponderile întregi `w`, cu metoda resturilor celor mai mari;
  // la egalitate de rest câștigă cel mai din față (determinist). Suma rezultatelor = total, exact.
  function allocate(total, w) {
    const W = w.reduce((a, b) => a + (b > 0 ? b : 0), 0);
    if (!(W > 0) || !(total > 0)) return w.map(() => 0);
    const T = BigInt(total), WB = BigInt(W);
    const rows = w.map((x, i) => { const p = T * BigInt(x > 0 ? x : 0); return { i, q: Number(p / WB), r: p % WB }; });
    let rest = total - rows.reduce((a, r) => a + r.q, 0);
    const order = rows.slice().sort((a, b) => (b.r > a.r ? 1 : b.r < a.r ? -1 : a.i - b.i));
    for (let k = 0; rest > 0; k++, rest--) order[k % order.length].q++;
    return rows.map(r => r.q);
  }
  const MODES = { eq: 'egal', exact: 'sume exacte', pct: 'procente', parts: 'părți' };
  // ordinea membrilor contează doar pentru cine primește banul în plus la rotunjire
  const ordered = (ids, order = []) => ids.slice().sort((a, b) => { const x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 1e9 : x) - (y < 0 ? 1e9 : y); });
  // cota fiecăruia (bani) dintr-o cheltuială: { idMembru: bani }
  function shares(e, order = []) {
    const s = e.split || { m: 'eq', v: {} }, v = s.v || {};
    const ids = ordered(Object.keys(v).filter(k => +v[k] > 0), order);
    const out = {};
    if (s.m === 'exact') { for (const k of ids) out[k] = Math.round(+v[k]); return out; }
    const w = ids.map(k => s.m === 'eq' ? 1 : Math.round(+v[k]));
    allocate(e.amt, w).forEach((x, i) => { out[ids[i]] = x; });
    return out;
  }
  const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  // '' dacă e în regulă, altfel motivul (în română)
  function checkExp(e, cur = 'lei') {
    if (!Number.isInteger(e.amt) || e.amt <= 0) return 'suma trebuie să fie mai mare ca zero';
    const paid = e.paid || {}, pk = Object.keys(paid).filter(k => paid[k] > 0);
    if (!pk.length) return 'alege cine a plătit';
    if (Object.values(paid).some(x => !Number.isInteger(x) || x < 0)) return 'sumă plătită greșită';
    const ps = sum(paid);
    if (ps !== e.amt) return ps < e.amt ? `plătitorii acoperă doar ${money(ps, cur)} din ${money(e.amt, cur)}` : `plătitorii dau ${money(ps - e.amt, cur)} în plus`;
    const s = e.split || {}, v = s.v || {}, vals = Object.values(v).map(Number);
    if (!MODES[s.m]) return 'mod de împărțire necunoscut';
    if (vals.some(x => !Number.isFinite(x) || x < 0 || !Number.isInteger(x))) return 'valoare greșită la împărțire';
    if (!vals.some(x => x > 0)) return 'bifează cel puțin o persoană';
    const t = sum(v);
    if (s.m === 'exact' && t !== e.amt) return t < e.amt ? `mai sunt de împărțit ${money(e.amt - t, cur)}` : `ai împărțit cu ${money(t - e.amt, cur)} prea mult`;
    if (s.m === 'pct' && t !== 10000) return `procentele dau ${fmtNum(t)}% (trebuie 100%)`;
    return '';
  }
  // sold: pozitiv = i se datorează, negativ = datorează
  function balances(g) {
    const b = {}, order = g.members.map(m => m.id);
    for (const m of g.members) b[m.id] = 0;
    for (const e of g.ex || []) {
      for (const [k, v] of Object.entries(e.paid || {})) b[k] = (b[k] || 0) + v;
      for (const [k, v] of Object.entries(shares(e, order))) b[k] = (b[k] || 0) - v;
    }
    for (const t of g.tr || []) { b[t.from] = (b[t.from] || 0) + t.amt; b[t.to] = (b[t.to] || 0) - t.amt; }
    return b;
  }
  // cine cui cât dă: întâi perechile cu sume egale (un singur transfer le închide), apoi lacom, cel mai mare datornic la cel mai mare creditor
  function settle(bal, order = []) {
    const ix = id => { const i = order.indexOf(id); return i < 0 ? 1e9 : i; };
    let cr = [], db = [];
    for (const [id, v] of Object.entries(bal)) { if (v > 0) cr.push({ id, v }); else if (v < 0) db.push({ id, v: -v }); }
    const by = (a, b) => b.v - a.v || ix(a.id) - ix(b.id);
    cr.sort(by); db.sort(by);
    const out = [];
    for (const d of db) { const c = cr.find(c => c.v === d.v && c.v > 0); if (c) { out.push({ from: d.id, to: c.id, amt: d.v }); c.v = 0; d.v = 0; } }
    cr = cr.filter(c => c.v); db = db.filter(d => d.v);
    while (cr.length && db.length) {
      cr.sort(by); db.sort(by);
      const c = cr[0], d = db[0], x = Math.min(c.v, d.v);
      out.push({ from: d.id, to: c.id, amt: x });
      c.v -= x; d.v -= x;
      if (!c.v) cr.shift();
      if (!d.v) db.shift();
    }
    return out;
  }
  // statistici: total, pe categorii, pe persoană (plătit vs. consumat)
  function stats(g) {
    const order = g.members.map(m => m.id), paid = {}, cons = {}, cat = {};
    let total = 0, big = null;
    for (const m of g.members) { paid[m.id] = 0; cons[m.id] = 0; }
    for (const e of g.ex || []) {
      total += e.amt; cat[e.cat || 'alt'] = (cat[e.cat || 'alt'] || 0) + e.amt;
      if (!big || e.amt > big.amt) big = e;
      for (const [k, v] of Object.entries(e.paid || {})) paid[k] = (paid[k] || 0) + v;
      for (const [k, v] of Object.entries(shares(e, order))) cons[k] = (cons[k] || 0) + v;
    }
    return { total, cat, paid, cons, big, n: (g.ex || []).length };
  }
  const CORE = { parseBani, fmtNum, money, allocate, shares, checkExp, balances, settle, stats, sum };
  if (typeof window === 'undefined' && typeof module === 'object' && module.exports) { module.exports = CORE; return; }

  // =====================================================================
  // INTERFAȚA
  // =====================================================================
  Object.assign(P, {
    imparte: '<path d="M3 6.5h8.2l-1.3 2 1.6 2-1.4 2 1.5 2-1.2 2.5H3z"/><path d="M14.5 6.5H21v11h-7.3l1.1-2.3-1.5-2.1 1.4-2-1.6-2z"/><circle cx="7" cy="12" r="1.6"/><path d="M17.8 10.4v3.2"/>',
    imp_tr: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
    imp_share: '<circle cx="6" cy="12" r="2.3"/><circle cx="17.5" cy="6" r="2.3"/><circle cx="17.5" cy="18" r="2.3"/><path d="M8 11l7.5-4M8 13l7.5 4"/>',
    imp_mai: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  });
  const CATS = [
    { id: 'mancare', n: 'mâncare', c: '#f0a30a' },
    { id: 'restaurant', n: 'restaurant', c: '#fa6800' },
    { id: 'cazare', n: 'cazare', c: '#1ba1e2' },
    { id: 'transport', n: 'transport', c: '#647687' },
    { id: 'combustibil', n: 'combustibil', c: '#825a2c' },
    { id: 'chirie', n: 'chirie', c: '#6a00ff' },
    { id: 'utilitati', n: 'utilități', c: '#00aba9' },
    { id: 'cumparaturi', n: 'cumpărături', c: '#d80073' },
    { id: 'distractie', n: 'distracție', c: '#60a917' },
    { id: 'bilete', n: 'bilete', c: '#a20025' },
    { id: 'alt', n: 'altele', c: '#8a8a8a' },
  ];
  const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
  const CURS = ['lei', 'EUR', 'USD', 'GBP', 'CHF', 'HUF'];
  const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const GRN = '#60a917', RED = '#e51400';

  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const dShort = s => { const d = parse(s); return d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== today().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fin = b => b ? fmtNum(b).replace(/\./g, '') : ''; // valoare pentru câmpuri (fără separator de mii)
  const pers = n => n === 1 ? '1 persoană' : n + ' persoane';
  const signed = (b, cur) => (b > 0 ? '+' : '') + money(b, cur);

  // ---------- date ----------
  const S = { data: null, fetched: 0, loading: null, subs: new Set() };
  const defData = () => ({ v: 1, groups: [] });
  function normG(g) {
    if (!g || !g.id) return null;
    const members = Array.isArray(g.members) ? g.members.filter(m => m && m.id).map(m => ({ id: String(m.id), name: String(m.name || '?') })) : [];
    const ok = x => x && x.id && Number.isInteger(x.amt);
    return { id: String(g.id), name: String(g.name || 'grup'), cur: String(g.cur || 'lei'), members, me: g.me || '', t0: g.t0 || '',
      ex: Array.isArray(g.ex) ? g.ex.filter(ok) : [], tr: Array.isArray(g.tr) ? g.tr.filter(ok) : [] };
  }
  function norm(j) {
    const d = defData();
    if (!j || typeof j !== 'object') return d;
    d.groups = Array.isArray(j.groups) ? j.groups.map(normG).filter(Boolean) : [];
    d._t = j._t || 0;
    return d;
  }
  try { S.data = norm(JSON.parse(localStorage.getItem(CACHE) || 'null')); } catch { S.data = defData(); }
  const emit = () => S.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  let saveT = 0, saveBusy = false;
  async function load(force) {
    if (!force && S.fetched && Date.now() - S.fetched < 600000) return S.data;
    if (S.loading) return S.loading;
    S.loading = (async () => {
      try {
        const r = await fetch(fileUrl(PATH) + '&_=' + Date.now(), { cache: 'no-store' });
        if (r.ok) {
          const j = norm(await r.json());
          if (!saveT && (j._t || 0) >= (S.data._t || 0)) { S.data = j; localStorage.setItem(CACHE, JSON.stringify(j)); emit(); }
        }
        S.fetched = Date.now();
      } catch { S.fetched = Date.now() - 540000; }
      S.loading = null; return S.data;
    })();
    return S.loading;
  }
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
    } catch { toast('Nu s-au putut salva cheltuielile comune'); }
    saveBusy = false;
  }
  addEventListener('pagehide', () => { if (saveT) { clearTimeout(saveT); flush(); } });

  // contacte (doar citire, din Oameni)
  let contacts = null;
  async function loadContacts() {
    if (contacts) return contacts;
    try {
      const r = await fetch(fileUrl('/.mozaic/contacte.json') + '&_=' + Date.now(), { cache: 'no-store' });
      const j = r.ok ? await r.json() : [];
      contacts = (Array.isArray(j) ? j : []).map(c => [c.prenume, c.nume].filter(Boolean).join(' ').trim()).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ro'));
    } catch { contacts = []; }
    return contacts;
  }

  const curG = () => { const g = S.data.groups; return g.find(x => x.id === prefs.imparte_g) || g[0] || null; };
  const mName = (g, id) => g.members.find(m => m.id === id)?.name || '?';
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const order = g => g.members.map(m => m.id);
  const byDate = (a, b) => (b.d || '').localeCompare(a.d || '') || (b.t || 0) - (a.t || 0);
  const isUsed = (g, id) => g.ex.some(e => (e.paid || {})[id] || (e.split?.v || {})[id]) || g.tr.some(t => t.from === id || t.to === id);
  const splitText = (g, e) => {
    const n = Object.values(e.split?.v || {}).filter(x => x > 0).length;
    if (e.split?.m === 'eq') return n === g.members.length ? 'egal, toți' : 'egal, ' + pers(n);
    if (e.split?.m === 'parts') return 'părți ' + ordered(Object.keys(e.split.v).filter(k => e.split.v[k] > 0), order(g)).map(k => fmtNum(e.split.v[k])).join(':');
    return MODES[e.split?.m] || '';
  };
  const payText = (g, e) => { const p = Object.keys(e.paid || {}).filter(k => e.paid[k] > 0); return p.length === 1 ? mName(g, p[0]) + ' a plătit' : p.length + ' au plătit'; };

  // ---------- CSS ----------
  document.head.append(h('style', {}, `
.imparte-wrap { padding: 2px 14px 96px; max-width: 1100px; margin: 0 auto; width: 100%; box-sizing: border-box; }
.imparte-gs { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 6px; scrollbar-width: none; }
.imparte-gs button { flex: none; min-height: 36px; padding: 0 12px; background: var(--panel); color: inherit; font-size: 13px; border-left: 3px solid transparent; }
.imparte-gs button.on { border-left-color: var(--accent); }
.imparte-meta { font-size: 12.5px; color: var(--sub); margin: 0 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-kpi { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 4px; margin-bottom: 8px; }
.imparte-k { background: var(--panel); padding: 6px 9px 7px; min-width: 0; border-left: 2px solid var(--accent); }
.imparte-k .l { font-size: 11px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-k .v { font-size: 19px; font-weight: 300; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-k .v small { font-size: 11px; color: var(--sub); margin-left: 3px; }
.imparte-h { font-size: 12px; color: var(--sub); margin: 10px 0 4px; text-transform: lowercase; display: flex; justify-content: space-between; gap: 8px; }
.imparte-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 0 18px; }
.imparte-r { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 3px 0; border-bottom: 1px solid var(--line); text-align: left; width: 100%; color: inherit; min-width: 0; box-sizing: border-box; }
.imparte-r .dt { width: 36px; flex: none; text-align: center; line-height: 1.05; }
.imparte-r .dt b { display: block; font-size: 19px; font-weight: 300; }
.imparte-r .dt span { font-size: 10.5px; color: var(--sub); }
.imparte-r .sq { width: 5px; align-self: stretch; flex: none; margin: 4px 0; }
.imparte-r .tx { flex: 1; min-width: 0; }
.imparte-r .t1 { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-r .t2 { font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-r .am { text-align: right; font-size: 15px; white-space: nowrap; flex: none; }
.imparte-r .am small { display: block; font-size: 11px; color: var(--sub); }
.imparte-r.tr .t1 { color: var(--sub); }
.imparte-pos { color: ${GRN}; } .imparte-neg { color: ${RED}; }
.imparte-bal { display: grid; grid-template-columns: minmax(70px, 30%) 1fr auto; align-items: center; gap: 8px; min-height: 40px; border-bottom: 1px solid var(--line); font-size: 14px; }
.imparte-bal .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-bal .ax { position: relative; height: 10px; }
.imparte-bal .ax::before { content: ''; position: absolute; left: 50%; top: -4px; bottom: -4px; width: 1px; background: var(--line); }
.imparte-bal .ax i { position: absolute; top: 0; bottom: 0; width: 50%; transform-origin: left center; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
.imparte-bal .ax i.p { left: 50%; background: ${GRN}; }
.imparte-bal .ax i.n { right: 50%; background: ${RED}; transform-origin: right center; }
.imparte-bal .v { text-align: right; white-space: nowrap; font-size: 14px; min-width: 84px; }
.imparte-st { display: flex; align-items: center; gap: 8px; min-height: 48px; border-bottom: 1px solid var(--line); }
.imparte-st .tx { flex: 1; min-width: 0; font-size: 14.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-st .tx b { font-weight: 600; }
.imparte-st .am { font-size: 15px; white-space: nowrap; }
.imparte-st .btn { min-height: 38px; padding: 0 10px; font-size: 12.5px; flex: none; }
.imparte-ok { font-size: 13px; color: var(--sub); padding: 10px 0; }
.imparte-bar { display: grid; grid-template-columns: 92px 1fr auto; gap: 8px; align-items: center; min-height: 26px; font-size: 12.5px; }
.imparte-bar .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-bar .tr { height: 9px; background: rgba(128,128,128,.14); position: relative; overflow: hidden; }
.imparte-bar .tr i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: left center; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
.imparte-bar .tr i.b { top: 55%; opacity: .55; }
.imparte-bar .v { white-space: nowrap; text-align: right; }
.imparte-pp { display: grid; grid-template-columns: 92px 1fr auto; gap: 2px 8px; align-items: center; padding: 4px 0; border-bottom: 1px solid var(--line); font-size: 12.5px; }
.imparte-pp .tr { height: 14px; position: relative; }
.imparte-pp .tr i { position: absolute; left: 0; height: 6px; width: 100%; transform-origin: left center; transition: transform .35s cubic-bezier(.2,.8,.2,1); }
.imparte-pp .tr i.a { top: 0; background: var(--accent); }
.imparte-pp .tr i.b { bottom: 0; background: var(--sub); opacity: .7; }
.imparte-pp .v { text-align: right; white-space: nowrap; line-height: 1.25; }
.imparte-leg { font-size: 11px; color: var(--sub); display: flex; gap: 12px; margin: 2px 0 4px; }
.imparte-leg i { display: inline-block; width: 9px; height: 6px; margin-right: 4px; vertical-align: 1px; }
.imparte-form { display: grid; gap: 8px; max-height: 72vh; overflow-y: auto; padding: 0 2px 2px 0; }
.imparte-form label { font-size: 11.5px; color: var(--sub); display: block; margin-bottom: 2px; }
.imparte-f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.imparte-f2 > div { min-width: 0; }
.imparte-form .field { width: 100%; box-sizing: border-box; min-height: 44px; margin-bottom: 0 !important; }
.imparte-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.imparte-chips button { min-height: 34px; padding: 0 10px; font-size: 12.5px; background: rgba(128,128,128,.16); color: inherit; }
.imparte-chips button.on { background: var(--accent); color: #fff; }
.imparte-chips.cat button { border-left: 3px solid var(--c); }
.imparte-sp { display: grid; grid-template-columns: 1fr 86px 78px; gap: 6px; align-items: center; min-height: 44px; border-bottom: 1px solid var(--line); }
.imparte-sp.eq { grid-template-columns: 1fr 78px; }
.imparte-sp .who { display: flex; align-items: center; gap: 8px; min-height: 44px; color: inherit; text-align: left; font-size: 14px; min-width: 0; }
.imparte-sp .who span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-sp .who i { flex: none; width: 18px; height: 18px; border: 2px solid var(--sub); box-sizing: border-box; position: relative; }
.imparte-sp .who.on i { background: var(--accent); border-color: var(--accent); }
.imparte-sp .who.on i::after { content: ''; position: absolute; left: 4px; top: 0; width: 5px; height: 10px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.imparte-sp .field { min-height: 38px !important; padding: 4px 8px; text-align: right; }
.imparte-sp .sh { font-size: 12.5px; color: var(--sub); text-align: right; white-space: nowrap; }
.imparte-hint { font-size: 12.5px; min-height: 16px; color: var(--sub); }
.imparte-hint.bad { color: ${RED}; }
.imparte-hint.good { color: ${GRN}; }
.imparte-mini { display: flex; gap: 4px; }
.imparte-mini button { min-height: 32px; padding: 0 9px; font-size: 12px; background: rgba(128,128,128,.16); color: inherit; }
.imparte-mem { display: flex; align-items: center; gap: 6px; min-height: 44px; border-bottom: 1px solid var(--line); }
.imparte-mem .nm { flex: 1; min-width: 0; font-size: 14.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.imparte-mem .me { min-height: 32px; padding: 0 9px; font-size: 12px; background: rgba(128,128,128,.16); color: inherit; }
.imparte-mem .me.on { background: var(--accent); color: #fff; }
.imparte-add { display: grid; grid-template-columns: 1fr auto; gap: 6px; }
.imparte-add .btn { min-height: 44px; }
.imparte-sum { width: 100%; box-sizing: border-box; min-height: 220px; max-height: 50vh; font: inherit; font-size: 13px; line-height: 1.4; background: var(--bg); color: var(--fg); border: 1px solid var(--line); padding: 8px; resize: vertical; }
/* plăci */
.tile .imparte-tw { position: absolute; inset: 0; box-sizing: border-box; padding: 9px 11px 28px; display: flex; flex-direction: column; gap: 1px; text-align: left; overflow: hidden; }
.tile .imparte-tw .row { display: flex; justify-content: space-between; gap: 6px; font-size: 12.5px; white-space: nowrap; line-height: 1.32; }
.tile .imparte-tw .row span:first-child { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.tile .imparte-tw .row b { font-weight: 600; flex: none; }
.tile .imparte-tw .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .imparte-tw .bg { font-size: 30px; font-weight: 300; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .imparte-tw .bg small { font-size: 13px; margin-left: 4px; }
`));

  // ---------- utilitare de formular ----------
  const field = (label, inp) => h('div', {}, h('label', {}, label), inp);
  const btnRow = (...b) => h('div', { class: 'row' }, ...b);
  const focusLater = el => setTimeout(() => el && el.focus(), 90);
  const chips = (list, isOn, onTap, cls = '') => {
    const box = h('div', { class: 'imparte-chips ' + cls });
    const draw = () => box.replaceChildren(...list().map(x => h('button', { type: 'button', class: isOn(x) ? 'on' : '', style: x.c ? { '--c': x.c } : {}, onclick: () => { onTap(x); box.redraw(); } }, x.n)));
    draw(); box.redraw = draw;
    return box;
  };

  // ---------- grup ----------
  function groupForm(g) {
    const isNew = !g;
    const f = g ? { name: g.name, cur: g.cur, me: g.me, members: g.members.map(m => ({ ...m })) } : { name: '', cur: 'lei', me: '', members: [] };
    return dialog((box, close) => {
      const nm = h('input', { class: 'field', value: f.name, placeholder: 'ex. Vacanță Sinaia, Chirie, Cina de vineri', autocapitalize: 'sentences' });
      let cur = f.cur;
      const curCh = chips(() => [...new Set([...CURS, cur])].map(c => ({ id: c, n: c })), x => x.id === cur, x => { cur = x.id; });
      const otherCur = h('button', { type: 'button', onclick: async () => { const v = await ask('moneda (ex. RON, PLN, CZK)', ''); if (v) { cur = v.trim().slice(0, 6); curCh.redraw(); } } }, 'altă…');
      const curBox = h('div', {}, curCh);
      const memList = h('div', {});
      const addIn = h('input', { class: 'field', placeholder: 'nume', autocapitalize: 'words', enterkeyhint: 'done' });
      const sug = h('div', { class: 'imparte-chips', style: { marginTop: '4px' } });
      const hint = h('div', { class: 'imparte-hint' });
      const drawMem = () => {
        memList.replaceChildren(...f.members.map(m => h('div', { class: 'imparte-mem' },
          h('div', { class: 'nm' }, m.name),
          h('button', { type: 'button', class: 'me' + (f.me === m.id ? ' on' : ''), onclick: () => { f.me = f.me === m.id ? '' : m.id; drawMem(); } }, f.me === m.id ? 'eu' : 'sunt eu?'),
          h('button', { type: 'button', class: 'round', 'aria-label': 'redenumește', html: ic('edit', ''), onclick: async () => { const v = await ask('nume', m.name); if (v) { m.name = v; drawMem(); } } }),
          h('button', { type: 'button', class: 'round', 'aria-label': 'scoate', html: ic('trash', ''), onclick: () => {
            if (g && isUsed(g, m.id)) { toast(`${m.name} apare în cheltuieli; nu poate fi scos`); return; }
            f.members = f.members.filter(x => x !== m); if (f.me === m.id) f.me = ''; drawMem(); drawSug();
          } }))));
        hint.textContent = f.members.length < 2 ? 'adaugă cel puțin două persoane' : pers(f.members.length) + (f.me ? '' : ' · alege „sunt eu?” ca să-ți vezi soldul pe placă');
      };
      const add = name => {
        name = String(name || '').trim(); if (!name) return;
        if (f.members.some(m => fold(m.name) === fold(name))) { toast(name + ' e deja în grup'); return; }
        f.members.push({ id: uid(), name }); addIn.value = ''; drawMem(); drawSug(); anim.pop(memList.lastChild);
      };
      const drawSug = () => {
        const q = fold(addIn.value.trim()), have = new Set(f.members.map(m => fold(m.name)));
        const list = (contacts || []).filter(n => !have.has(fold(n)) && (!q || fold(n).includes(q))).slice(0, 10);
        sug.replaceChildren(...list.map(n => h('button', { type: 'button', onclick: () => add(n) }, '+ ' + n)));
      };
      addIn.addEventListener('input', drawSug);
      addIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(addIn.value); } });
      loadContacts().then(drawSug);
      curCh.append(otherCur);
      const oldRedraw = curCh.redraw; curCh.redraw = () => { oldRedraw(); curCh.append(otherCur); };
      drawMem();
      box.append(h('h3', {}, isNew ? 'grup nou' : 'editează grupul'), h('div', { class: 'imparte-form' },
        field('nume', nm), field('moneda (fără conversie)', curBox),
        h('div', {}, h('label', {}, 'membri'), memList, h('div', { class: 'imparte-add', style: { marginTop: '6px' } }, addIn, h('button', { type: 'button', class: 'btn', onclick: () => { add(addIn.value); addIn.focus(); } }, '+ adaugă')), sug),
        hint),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          if (addIn.value.trim()) add(addIn.value);
          if (!nm.value.trim()) { anim.shake(nm); nm.focus(); return; }
          if (f.members.length < 2) { anim.shake(addIn); hint.classList.add('bad'); addIn.focus(); return; }
          const v = { name: nm.value.trim(), cur, me: f.me, members: f.members };
          if (g) Object.assign(g, v);
          else { const ng = { id: uid(), ...v, t0: iso(today()), ex: [], tr: [] }; S.data.groups.push(ng); prefs.imparte_g = ng.id; savePrefs(); }
          save(); close(true);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      if (isNew) focusLater(nm);
    });
  }

  // ---------- cheltuială ----------
  function expForm(g, ex, copy) {
    const isNew = !ex || copy;
    const cur = g.cur, ids = order(g);
    const f = ex ? JSON.parse(JSON.stringify(ex)) : { amt: 0, desc: '', cat: 'mancare', d: iso(today()), note: '', paid: { [g.me || ids[0]]: 0 }, split: { m: 'eq', v: Object.fromEntries(ids.map(k => [k, 1])) } };
    if (copy) { f.id = undefined; f.d = iso(today()); }
    return dialog((box, close) => {
      const ds = h('input', { class: 'field', value: f.desc, placeholder: 'ce? (ex. cazare, pizza, benzină)', autocapitalize: 'sentences' });
      const am = h('input', { class: 'field', inputmode: 'decimal', value: fin(f.amt), placeholder: cur });
      const dt = h('input', { class: 'field', type: 'date', value: f.d });
      let cat = f.cat || 'alt';
      const catCh = chips(() => CATS, c => c.id === cat, c => { cat = c.id; }, 'cat');
      // cine a plătit
      const payers = new Set(Object.keys(f.paid || {}).filter(k => ids.includes(k)));
      const payVals = Object.fromEntries(Object.entries(f.paid || {}).map(([k, v]) => [k, fin(v)]));
      let payTouched = payers.size > 1;
      const payCh = chips(() => g.members.map(m => ({ id: m.id, n: m.name })), x => payers.has(x.id), x => {
        if (payers.has(x.id)) { if (payers.size > 1) payers.delete(x.id); } else payers.add(x.id);
        payTouched = false; drawPay(); upd();
      });
      const payBox = h('div', {});
      const total = () => parseBani(am.value);
      const drawPay = () => {
        if (payers.size < 2) { payBox.replaceChildren(); return; }
        const pl = ordered([...payers], ids);
        if (!payTouched) { const t = total(); const al = allocate(t > 0 ? t : 0, pl.map(() => 1)); pl.forEach((k, i) => { payVals[k] = fin(al[i]); }); }
        payBox.replaceChildren(...pl.map(k => {
          const inp = h('input', { class: 'field', inputmode: 'decimal', value: payVals[k] || '', placeholder: '0', oninput: () => { payVals[k] = inp.value; payTouched = true; upd(); } });
          return h('div', { class: 'imparte-sp eq', style: { gridTemplateColumns: '1fr 110px' } }, h('div', { class: 'who' }, h('span', {}, mName(g, k) + ' a dat')), inp);
        }));
      };
      // cum se împarte
      let mode = f.split?.m || 'eq';
      const inc = new Set(mode === 'eq' ? Object.keys(f.split.v).filter(k => f.split.v[k] > 0) : ids);
      const vals = { exact: {}, pct: {}, parts: {} };
      if (mode !== 'eq') for (const [k, v] of Object.entries(f.split.v)) vals[mode][k] = v ? fmtNum(v).replace(/\./g, '') : '';
      const modeCh = chips(() => Object.entries(MODES).map(([id, n]) => ({ id, n })), x => x.id === mode, x => { setMode(x.id); });
      const spBox = h('div', {});
      const quick = h('div', { class: 'imparte-mini' });
      const hint = h('div', { class: 'imparte-hint' });
      const shareEls = {};
      const setMode = m => {
        mode = m;
        const t = total() > 0 ? total() : 0;
        if (m === 'exact' && !Object.values(vals.exact).some(Boolean)) { const sh = shares({ amt: t, split: { m: 'eq', v: Object.fromEntries([...inc].map(k => [k, 1])) } }, ids); ids.forEach(k => { vals.exact[k] = fin(sh[k] || 0); }); }
        if (m === 'pct' && !Object.values(vals.pct).some(Boolean)) { const sel = ids.filter(k => inc.has(k)); const al = allocate(10000, sel.map(() => 1)); sel.forEach((k, i) => { vals.pct[k] = fmtNum(al[i]); }); }
        if (m === 'parts' && !Object.values(vals.parts).some(Boolean)) ids.forEach(k => { vals.parts[k] = inc.has(k) ? '1' : ''; });
        drawSplit(); upd();
      };
      const drawSplit = () => {
        const isEq = mode === 'eq';
        spBox.replaceChildren(...g.members.map(m => {
          const k = m.id;
          shareEls[k] = h('div', { class: 'sh' });
          if (isEq) {
            const who = h('button', { type: 'button', class: 'who' + (inc.has(k) ? ' on' : ''), onclick: () => { inc.has(k) ? inc.delete(k) : inc.add(k); who.classList.toggle('on', inc.has(k)); upd(); } }, h('i'), h('span', {}, m.name));
            return h('div', { class: 'imparte-sp eq' }, who, shareEls[k]);
          }
          const inp = h('input', { class: 'field', inputmode: 'decimal', value: vals[mode][k] || '', placeholder: '0', 'aria-label': m.name, oninput: () => { vals[mode][k] = inp.value; upd(); } });
          return h('div', { class: 'imparte-sp' }, h('div', { class: 'who' }, h('span', {}, m.name)), h('div', { style: { position: 'relative' } }, inp), shareEls[k]);
        }));
        quick.replaceChildren(...(isEq ? [
          h('button', { type: 'button', onclick: () => { ids.forEach(k => inc.add(k)); drawSplit(); upd(); } }, 'toți'),
          h('button', { type: 'button', onclick: () => { inc.clear(); drawSplit(); upd(); } }, 'niciunul'),
        ] : mode === 'pct' ? [h('span', { class: 'sub', style: { fontSize: '12px', alignSelf: 'center' } }, 'în %, cu două zecimale')] : mode === 'parts' ? [h('span', { class: 'sub', style: { fontSize: '12px', alignSelf: 'center' } }, 'ex. 2 : 1 : 1')] : [
          h('button', { type: 'button', onclick: () => { const t = total(); const sel = ids.filter(k => parseBani(vals.exact[k]) > 0 || inc.has(k)); const others = sel.filter(k => parseBani(vals.exact[k]) > 0); const s0 = others.reduce((a, k) => a + parseBani(vals.exact[k]), 0); const empty = ids.filter(k => !(parseBani(vals.exact[k]) > 0) && inc.has(k)); if (t > s0 && empty.length) { const al = allocate(t - s0, empty.map(() => 1)); empty.forEach((k, i) => { vals.exact[k] = fin(al[i]); }); drawSplit(); upd(); } } }, 'completează restul'),
        ]));
      };
      const build = () => {
        const t = total();
        const paid = {};
        const pl = ordered([...payers], ids);
        if (pl.length === 1) paid[pl[0]] = t > 0 ? t : 0; else for (const k of pl) paid[k] = parseBani(payVals[k]);
        const v = {};
        if (mode === 'eq') for (const k of ids) { if (inc.has(k)) v[k] = 1; }
        else for (const k of ids) { const x = parseBani(vals[mode][k]); if (x) v[k] = x; else if (String(vals[mode][k] || '').trim() && isNaN(x)) v[k] = NaN; }
        return { amt: t, paid, split: { m: mode, v } };
      };
      const upd = () => {
        const e = build();
        const err = Number.isNaN(e.amt) ? 'suma nu e un număr' : checkExp(e, cur);
        let sh = {};
        if (e.amt > 0) {
          if (mode === 'pct' && sum(e.split.v) !== 10000) for (const [k, p] of Object.entries(e.split.v)) { if (p > 0) sh[k] = Math.floor(e.amt * p / 10000); }
          else sh = shares(e, ids);
        }
        for (const k of ids) if (shareEls[k]) shareEls[k].textContent = sh[k] ? money(sh[k], cur, true) : '—';
        hint.className = 'imparte-hint ' + (err ? (e.amt > 0 ? 'bad' : '') : 'good');
        hint.textContent = err && !(e.amt > 0) ? 'scrie suma' : err || 'suma se închide: ' + money(e.amt, cur, true);
        return { e, err };
      };
      am.oninput = () => { if (!payTouched) drawPay(); upd(); };
      const nt = h('input', { class: 'field', value: f.note || '', placeholder: 'notă (opțional)', autocapitalize: 'sentences' });
      drawPay(); drawSplit();
      box.append(h('h3', {}, isNew ? 'cheltuială' : 'editează cheltuiala'), h('div', { class: 'imparte-form' },
        ds, h('div', { class: 'imparte-f2' }, field('sumă (' + cur + ')', am), field('data', dt)),
        field('categoria', catCh),
        field('a plătit (atinge mai mulți dacă au plătit împreună)', payCh), payBox,
        h('div', {}, h('label', {}, 'cum se împarte'), modeCh),
        h('div', {}, spBox, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '4px', alignItems: 'center' } }, quick)),
        hint, nt),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          const { e, err } = upd();
          if (!ds.value.trim()) { anim.shake(ds); ds.focus(); return; }
          if (!(e.amt > 0)) { anim.shake(am); am.focus(); return; }
          if (err) { anim.shake(hint); return; }
          const v = { id: (!copy && ex?.id) || uid(), t: (!copy && ex?.t) || Date.now(), desc: ds.value.trim(), amt: e.amt, d: dt.value || iso(today()), cat, note: nt.value.trim(), paid: e.paid, split: e.split };
          if (ex && !copy) Object.assign(ex, v); else g.ex.push(v);
          save(); close(v);
          toast(`${v.desc}: ${money(v.amt, cur)}`);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      upd();
      if (isNew && !copy) focusLater(ds);
    });
  }

  // ---------- transfer (decontare) ----------
  function trForm(g, tr, preset) {
    const isNew = !tr, ids = order(g);
    const f = Object.assign({ from: g.me && ids.includes(g.me) ? g.me : ids[0], to: ids.find(k => k !== (g.me || ids[0])) || ids[1], amt: 0, d: iso(today()), note: '' }, preset || {}, tr || {});
    return dialog((box, close) => {
      let from = f.from, to = f.to;
      const mem = () => g.members.map(m => ({ id: m.id, n: m.name }));
      const fromCh = chips(mem, x => x.id === from, x => { from = x.id; if (to === from) { to = ids.find(k => k !== from); toCh.redraw(); } });
      const toCh = chips(mem, x => x.id === to, x => { to = x.id; if (to === from) { from = ids.find(k => k !== to); fromCh.redraw(); } });
      const am = h('input', { class: 'field', inputmode: 'decimal', value: fin(f.amt), placeholder: g.cur });
      const dt = h('input', { class: 'field', type: 'date', value: f.d });
      const nt = h('input', { class: 'field', value: f.note || '', placeholder: 'notă (ex. Revolut, numerar)' });
      box.append(h('h3', {}, isNew ? 'transfer' : 'editează transferul'), h('div', { class: 'imparte-form' },
        field('cine a dat', fromCh), field('cui', toCh),
        h('div', { class: 'imparte-f2' }, field('sumă (' + g.cur + ')', am), field('data', dt)), nt),
        btnRow(h('button', { class: 'btn acc', onclick: () => {
          const a = parseBani(am.value);
          if (!(a > 0)) { anim.shake(am); am.focus(); return; }
          if (from === to) { anim.shake(toCh); return; }
          const v = { id: tr?.id || uid(), t: tr?.t || Date.now(), from, to, amt: a, d: dt.value || iso(today()), note: nt.value.trim() };
          if (tr) Object.assign(tr, v); else g.tr.push(v);
          save(); close(v);
          toast(`${mName(g, from)} → ${mName(g, to)}: ${money(a, g.cur)}`);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      if (isNew && !f.amt) focusLater(am);
    });
  }

  // ---------- rezumat partajabil ----------
  function summary(g) {
    const s = stats(g), bal = balances(g), st = settle(bal, order(g)), cur = g.cur;
    const L = [];
    L.push(`${g.name}`, `${s.n === 1 ? '1 cheltuială' : s.n + ' cheltuieli'} · total ${money(s.total, cur, true)} · ${pers(g.members.length)}`, '');
    L.push('Solduri');
    for (const m of g.members) { const b = bal[m.id] || 0; L.push(`• ${m.name}: ${b > 0 ? 'primește ' + money(b, cur, true) : b < 0 ? 'dă ' + money(-b, cur, true) : 'la zi'}`); }
    L.push('');
    if (st.length) { L.push('Cine cui dă'); for (const x of st) L.push(`• ${mName(g, x.from)} → ${mName(g, x.to)}: ${money(x.amt, cur, true)}`); }
    else L.push('Toată lumea e la zi.');
    L.push('', 'Plătit / consumat');
    for (const m of g.members) L.push(`• ${m.name}: ${money(s.paid[m.id] || 0, cur, true)} / ${money(s.cons[m.id] || 0, cur, true)}`);
    const cats = Object.entries(s.cat).sort((a, b) => b[1] - a[1]);
    if (cats.length) { L.push('', 'Pe categorii'); for (const [k, v] of cats) L.push(`• ${CAT[k]?.n || k}: ${money(v, cur, true)}`); }
    L.push('', '— din Împarte, Mozaic');
    return L.join('\n');
  }
  function shareBox(g) {
    const txt = summary(g);
    return dialog((box, close) => {
      const ta = h('textarea', { class: 'imparte-sum', readonly: '' }); ta.value = txt;
      const copy = async () => {
        try { await navigator.clipboard.writeText(txt); toast('rezumat copiat'); close(true); }
        catch { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('rezumat copiat'); close(true); } catch { toast('selectează textul și copiază-l'); } }
      };
      box.append(h('h3', {}, 'rezumat'), ta, btnRow(
        navigator.share ? h('button', { class: 'btn acc', onclick: () => navigator.share({ title: g.name, text: txt }).then(() => close(true), () => {}) }, 'partajează') : null,
        h('button', { class: 'btn' + (navigator.share ? '' : ' acc'), onclick: copy }, 'copiază'),
        h('button', { class: 'btn', onclick: () => close(null) }, 'închide')));
    });
  }

  // ---------- export CSV ----------
  const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grup';
  function exportCsv(g) {
    const ids = order(g);
    const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const head = ['tip', 'data', 'descriere', 'categorie', 'suma', 'moneda', 'cine a platit', 'impartire', 'nota', ...g.members.flatMap(m => [m.name + ' platit', m.name + ' consumat'])];
    const rows = [];
    for (const e of g.ex.slice().sort((a, b) => a.d.localeCompare(b.d))) {
      const sh = shares(e, ids);
      rows.push(['cheltuiala', e.d, e.desc, CAT[e.cat]?.n || e.cat, plain(e.amt), g.cur, Object.keys(e.paid).filter(k => e.paid[k] > 0).map(k => mName(g, k)).join(' + '), splitText(g, e), e.note || '',
        ...ids.flatMap(k => [plain(e.paid[k] || 0), plain(sh[k] || 0)])]);
    }
    for (const t of g.tr.slice().sort((a, b) => a.d.localeCompare(b.d)))
      rows.push(['transfer', t.d, `${mName(g, t.from)} -> ${mName(g, t.to)}`, '', plain(t.amt), g.cur, mName(g, t.from), '', t.note || '', ...ids.flatMap(k => [plain(k === t.from ? t.amt : 0), plain(k === t.to ? t.amt : 0)])]);
    const txt = '﻿' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
    const name = `imparte-${slug(g.name)}.csv`;
    const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('descărcat: ' + name);
  }

  // ---------- paginile ----------
  const kpi = (l, v, s, cls) => h('div', { class: 'imparte-k' }, h('div', { class: 'l' }, l), h('div', { class: 'v' + (cls ? ' ' + cls : '') }, v, s ? h('small', {}, s) : null));
  const dateCell = s => { const d = parse(s); return h('div', { class: 'dt' }, h('b', {}, String(d.getDate())), h('span', {}, MON[d.getMonth()] + (d.getFullYear() !== today().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : ''))); };
  function noGroup(box) {
    box.append(emptyState({ icon: 'imparte', title: 'niciun grup', text: 'Fă un grup pentru o vacanță, chiria comună sau o cină cu prietenii. Notezi cine a plătit, iar Împarte calculează cine cui cât dă, cu cât mai puține transferuri.', action: { label: 'grup nou', run: () => groupForm() }, color: 'var(--accent)' }));
  }
  function groupChips(box, g) {
    if (S.data.groups.length < 2) return;
    box.append(h('div', { class: 'imparte-gs' }, ...S.data.groups.map(x => h('button', { class: x === g ? 'on' : '', onclick: () => { prefs.imparte_g = x.id; savePrefs(); emit(); } }, x.name))));
  }
  function expMenu(g, e) {
    sheet(e.desc + ' · ' + money(e.amt, g.cur), [
      { label: 'editează', run: () => expForm(g, e) },
      { label: 'copiază (cheltuială nouă la fel)', run: () => expForm(g, e, true) },
      { label: 'șterge', danger: true, run: async () => { if (await confirmBox('Ștergi cheltuiala?', `${e.desc} · ${dShort(e.d)} · ${money(e.amt, g.cur)}`, 'șterge')) { g.ex = g.ex.filter(x => x !== e); save(); } } },
    ]);
  }
  function trMenu(g, t) {
    sheet(`${mName(g, t.from)} → ${mName(g, t.to)} · ${money(t.amt, g.cur)}`, [
      { label: 'editează', run: () => trForm(g, t) },
      { label: 'șterge', danger: true, run: async () => { if (await confirmBox('Ștergi transferul?', `${mName(g, t.from)} → ${mName(g, t.to)} · ${money(t.amt, g.cur)}`, 'șterge')) { g.tr = g.tr.filter(x => x !== t); save(); } } },
    ]);
  }
  function drawList(st) {
    const box = st.pg.list; box.replaceChildren();
    const g = curG(); if (!g) { noGroup(box); return; }
    groupChips(box, g);
    const s = stats(g), bal = balances(g), me = g.me && g.members.some(m => m.id === g.me) ? g.me : '';
    box.append(h('div', { class: 'imparte-meta' }, `${pers(g.members.length)} · ${s.n === 1 ? '1 cheltuială' : s.n + ' cheltuieli'} · ${g.cur}`));
    const mb = me ? bal[me] || 0 : 0;
    box.append(h('div', { class: 'imparte-kpi' },
      kpi('total cheltuieli', fmtNum(s.total), g.cur),
      me ? kpi(mb > 0 ? 'ți se datorează' : mb < 0 ? 'datorezi' : 'soldul tău', fmtNum(Math.abs(mb)), g.cur, mb > 0 ? 'imparte-pos' : mb < 0 ? 'imparte-neg' : '') : kpi('pe persoană', fmtNum(g.members.length ? Math.round(s.total / g.members.length) : 0), g.cur),
      me ? kpi('ai consumat', fmtNum(s.cons[me] || 0), g.cur) : kpi('transferuri', String(g.tr.length))));
    const items = [...g.ex.map(e => ({ e })), ...g.tr.map(t => ({ t }))].sort((a, b) => byDate(a.e || a.t, b.e || b.t));
    if (!items.length) { box.append(emptyState({ icon: 'imparte', title: 'nicio cheltuială', text: 'Adaugă prima cheltuială: cât a costat, cine a plătit și cum se împarte (egal, pe sume, procente sau părți).', action: { label: 'adaugă cheltuială', run: () => expForm(g) }, color: 'var(--accent)' })); return; }
    const list = h('div', { class: 'imparte-list' });
    const ids = order(g);
    for (const it of items.slice(0, 400)) {
      if (it.e) {
        const e = it.e, c = CAT[e.cat] || CAT.alt;
        let mine = null;
        if (me) { const net = (e.paid[me] || 0) - (shares(e, ids)[me] || 0); mine = net ? h('small', { class: net > 0 ? 'imparte-pos' : 'imparte-neg' }, 'tu ' + signed(net, '')) : h('small', {}, 'tu: —'); }
        list.append(h('button', { class: 'imparte-r', onclick: () => expMenu(g, e) }, dateCell(e.d), h('div', { class: 'sq', style: { background: c.c } }),
          h('div', { class: 'tx' }, h('div', { class: 't1' }, e.desc), h('div', { class: 't2' }, [payText(g, e), splitText(g, e), e.note].filter(Boolean).join(' · '))),
          h('div', { class: 'am' }, money(e.amt, g.cur), mine)));
      } else {
        const t = it.t;
        list.append(h('button', { class: 'imparte-r tr', onclick: () => trMenu(g, t) }, dateCell(t.d), h('div', { class: 'sq', style: { background: 'var(--line)' } }),
          h('div', { class: 'tx' }, h('div', { class: 't1' }, `${mName(g, t.from)} → ${mName(g, t.to)}`), h('div', { class: 't2' }, ['transfer', t.note].filter(Boolean).join(' · '))),
          h('div', { class: 'am' }, money(t.amt, g.cur))));
      }
    }
    box.append(list);
    window.anim && items.length < 60 && anim.stagger(list);
  }
  function drawBal(st) {
    const box = st.pg.bal; box.replaceChildren();
    const g = curG(); if (!g) { noGroup(box); return; }
    groupChips(box, g);
    const bal = balances(g), ids = order(g), sug = settle(bal, ids);
    const mx = Math.max(1, ...Object.values(bal).map(Math.abs));
    box.append(h('div', { class: 'imparte-h' }, h('span', {}, 'solduri'), h('span', {}, '+ primește · − dă')));
    const bl = h('div', {});
    const bars = [];
    for (const m of g.members) {
      const b = bal[m.id] || 0, bar = h('i', { class: b >= 0 ? 'p' : 'n', style: { transform: 'scaleX(0)' } });
      bars.push([bar, Math.abs(b) / mx]);
      bl.append(h('div', { class: 'imparte-bal' }, h('div', { class: 'nm' }, m.name + (m.id === g.me ? ' (eu)' : '')), h('div', { class: 'ax' }, bar),
        h('div', { class: 'v ' + (b > 0 ? 'imparte-pos' : b < 0 ? 'imparte-neg' : 'sub') }, b ? signed(b, g.cur) : 'la zi')));
    }
    box.append(bl);
    requestAnimationFrame(() => bars.forEach(([el, k]) => { el.style.transform = `scaleX(${k})`; }));
    box.append(h('div', { class: 'imparte-h' }, h('span', {}, 'cine cui dă'), h('span', {}, sug.length ? (sug.length === 1 ? '1 transfer' : sug.length + ' transferuri') : '')));
    if (!sug.length) box.append(h('div', { class: 'imparte-ok' }, g.ex.length ? 'Toată lumea e la zi. Nimeni nu datorează nimic.' : 'Încă nu sunt cheltuieli.'));
    else {
      const sl = h('div', { class: 'imparte-list' });
      for (const x of sug) {
        sl.append(h('div', { class: 'imparte-st' },
          h('div', { class: 'tx' }, h('b', {}, mName(g, x.from)), ' → ', h('b', {}, mName(g, x.to))),
          h('div', { class: 'am' }, money(x.amt, g.cur, true)),
          h('button', { class: 'btn', onclick: async () => {
            if (!(await confirmBox('Decontat?', `${mName(g, x.from)} i-a dat lui ${mName(g, x.to)} ${money(x.amt, g.cur, true)}. Se adaugă un transfer.`, 'decontat'))) return;
            g.tr.push({ id: uid(), t: Date.now(), from: x.from, to: x.to, amt: x.amt, d: iso(today()), note: 'decontare' });
            save(); toast('transfer adăugat');
          } }, 'decontat')));
      }
      box.append(sl);
      box.append(h('div', { class: 'imparte-ok', style: { paddingTop: '6px' } }, 'Atinge „decontat” după ce s-au dat banii. Pentru o sumă parțială folosește „transfer” de jos.'));
    }
    window.anim && anim.stagger(box, '.imparte-bal, .imparte-st');
  }
  function drawStats(st) {
    const box = st.pg.stats; box.replaceChildren();
    const g = curG(); if (!g) { noGroup(box); return; }
    groupChips(box, g);
    const s = stats(g), cur = g.cur;
    const dates = g.ex.map(e => e.d).sort();
    const days = dates.length ? Math.round((parse(dates[dates.length - 1]) - parse(dates[0])) / 864e5) + 1 : 0;
    box.append(h('div', { class: 'imparte-kpi' },
      kpi('total', fmtNum(s.total), cur),
      kpi('cheltuieli', String(s.n)),
      kpi('pe persoană', fmtNum(g.members.length ? Math.round(s.total / g.members.length) : 0), cur),
      kpi('pe zi', fmtNum(days ? Math.round(s.total / days) : 0), cur + (days ? ' · ' + days + ' z' : '')),
      kpi('cea mai mare', s.big ? fmtNum(s.big.amt) : '—', s.big ? s.big.desc : ''),
      kpi('decontat', fmtNum(g.tr.reduce((a, t) => a + t.amt, 0)), cur)));
    if (!s.n) { box.append(h('div', { class: 'imparte-ok' }, 'Statisticile apar după prima cheltuială.')); return; }
    const anims = [];
    const cats = Object.entries(s.cat).sort((a, b) => b[1] - a[1]), cmx = cats[0][1];
    box.append(h('div', { class: 'imparte-h' }, h('span', {}, 'pe categorii'), h('span', {}, money(s.total, cur))));
    for (const [k, v] of cats) {
      const c = CAT[k] || CAT.alt, i = h('i', { style: { background: c.c, transform: 'scaleX(0)' } });
      anims.push([i, v / cmx]);
      box.append(h('div', { class: 'imparte-bar' }, h('div', { class: 'nm' }, c.n), h('div', { class: 'tr' }, i), h('div', { class: 'v' }, money(v, cur) + ' · ' + Math.round(v * 100 / s.total) + '%')));
    }
    box.append(h('div', { class: 'imparte-h' }, h('span', {}, 'pe persoană'), h('span', {}, '')),
      h('div', { class: 'imparte-leg' }, h('span', {}, h('i', { style: { background: 'var(--accent)' } }), 'a plătit'), h('span', {}, h('i', { style: { background: 'var(--sub)' } }), 'a consumat')));
    const pmx = Math.max(1, ...Object.values(s.paid), ...Object.values(s.cons));
    for (const m of g.members) {
      const a = h('i', { class: 'a', style: { transform: 'scaleX(0)' } }), b = h('i', { class: 'b', style: { transform: 'scaleX(0)' } });
      anims.push([a, (s.paid[m.id] || 0) / pmx], [b, (s.cons[m.id] || 0) / pmx]);
      box.append(h('div', { class: 'imparte-pp' }, h('div', { class: 'nm', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, m.name), h('div', { class: 'tr' }, a, b),
        h('div', { class: 'v' }, money(s.paid[m.id] || 0, cur), h('br'), h('span', { class: 'sub' }, money(s.cons[m.id] || 0, cur)))));
    }
    requestAnimationFrame(() => anims.forEach(([el, k]) => { el.style.transform = `scaleX(${k})`; }));
  }
  const DRAW = { list: drawList, bal: drawBal, stats: drawStats };
  function paint(st) {
    st.dirty = { list: 1, bal: 1, stats: 1 };
    if (!st.vis) return;
    const g = curG();
    if (st.nameEl) st.nameEl.textContent = 'ÎMPARTE' + (g ? ' · ' + g.name.toUpperCase() : '');
    DRAW[st.cur](st); st.dirty[st.cur] = 0;
  }
  function groupsBox() {
    return dialog((box, close) => {
      const list = h('div', {});
      const draw = () => list.replaceChildren(...S.data.groups.map(g => {
        const b = balances(g), open = settle(b, order(g)).length;
        return h('div', { class: 'imparte-r' },
          h('button', { class: 'tx', style: { minHeight: '44px', textAlign: 'left', color: 'inherit' }, onclick: () => { prefs.imparte_g = g.id; savePrefs(); emit(); close(); } },
            h('div', { class: 't1' }, (curG() === g ? '● ' : '') + g.name), h('div', { class: 't2' }, `${pers(g.members.length)} · ${money(stats(g).total, g.cur)} · ${open ? open + ' de decontat' : 'la zi'}`)),
          h('button', { class: 'round', 'aria-label': 'editează', html: ic('edit', ''), onclick: async () => { await groupForm(g); draw(); } }),
          h('button', { class: 'round', 'aria-label': 'șterge', html: ic('trash', ''), onclick: async () => {
            if (!(await confirmBox(`Ștergi „${g.name}”?`, 'Se șterg toate cheltuielile și transferurile grupului.', 'șterge'))) return;
            S.data.groups = S.data.groups.filter(x => x !== g); save(); draw();
          } }));
      }));
      draw();
      box.append(h('h3', {}, 'grupurile mele'), list, btnRow(h('button', { class: 'btn acc', onclick: async () => { if (await groupForm()) close(); } }, '+ grup'), h('button', { class: 'btn', onclick: () => close() }, 'gata')));
    });
  }
  function meSheet(g) {
    sheet('cine ești tu în „' + g.name + '”', [
      ...g.members.map(m => ({ label: (g.me === m.id ? '● ' : '') + m.name, run: () => { g.me = m.id; save(); } })),
      { label: 'nu sunt în grup', run: () => { g.me = ''; save(); } },
    ]);
  }

  // ---------- placa ----------
  function overview() {
    const mine = {}, debts = [];
    let meSet = false;
    for (const g of S.data.groups) {
      const b = balances(g), sug = settle(b, order(g));
      const me = g.me && g.members.some(m => m.id === g.me) ? g.me : '';
      if (me) { meSet = true; mine[g.cur] = (mine[g.cur] || 0) + (b[me] || 0); }
      for (const x of sug) debts.push({ ...x, g, me: me && (x.from === me || x.to === me) ? me : '' });
    }
    debts.sort((a, b) => (!!b.me - !!a.me) || b.amt - a.amt);
    const curs = Object.entries(mine).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || (a[0] === 'lei' ? -1 : 1));
    return { mine: curs, debts, meSet };
  }
  function liveTile(L) {
    if (!S.fetched) load().then(() => { if (L.tile.isConnected) liveTile(L); });
    if (!L._sub) { L._sub = () => { if (L.tile.isConnected) liveTile(L); else S.subs.delete(L._sub); }; S.subs.add(L._sub); }
    const o = overview(), myDebts = o.debts.filter(x => x.me);
    const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = (o.meSet ? myDebts.length : o.debts.length) || '';
    L.hasBack = false;
    if (L.size === 's') return;
    const w = h('div', { class: 'imparte-tw' });
    if (!S.data.groups.length) { w.append(h('div', { class: 'mid' }, 'împarte'), h('div', { class: 'small' }, 'cheltuieli comune: cine cui cât dă')); L.front.innerHTML = ''; L.front.append(w); return; }
    const line = x => {
      const t = x.me ? (x.from === x.me ? 'dai lui ' + mName(x.g, x.to) : mName(x.g, x.from) + ' îți dă') : mName(x.g, x.from) + ' → ' + mName(x.g, x.to);
      return h('div', { class: 'row' }, h('span', {}, t + (L.size === 'w' && S.data.groups.length > 1 ? ' · ' + x.g.name : '')), h('b', {}, money(x.amt, x.g.cur)));
    };
    const head = () => {
      if (!o.meSet) return [h('div', { class: 'small nm' }, S.data.groups.length === 1 ? S.data.groups[0].name : S.data.groups.length + ' grupuri'), h('div', { class: 'bg' }, String(o.debts.length), h('small', {}, o.debts.length === 1 ? 'transfer deschis' : 'transferuri deschise'))];
      const [cur, b] = o.mine[0];
      return [h('div', { class: 'small nm' }, b > 0 ? 'ți se datorează' : b < 0 ? 'datorezi' : 'ești la zi'), h('div', { class: 'bg' }, fmtNum(Math.abs(b)), h('small', {}, cur)),
        ...o.mine.slice(1, 2).map(([c, v]) => h('div', { class: 'small nm' }, (v > 0 ? 'și primești ' : v < 0 ? 'și dai ' : '') + money(Math.abs(v), c)))];
    };
    if (L.size === 'm') {
      w.append(...head(), ...(o.meSet ? myDebts : o.debts).slice(0, 2).map(line));
    } else {
      if (o.meSet) { const [cur, b] = o.mine[0]; w.append(h('div', { class: 'row' }, h('span', { class: 'small' }, b > 0 ? 'ți se datorează' : b < 0 ? 'datorezi' : 'ești la zi'), h('b', { style: { fontSize: '20px', fontWeight: 300 } }, (b > 0 ? '+' : '') + money(b, cur)))); }
      else w.append(h('div', { class: 'row' }, h('span', { class: 'small' }, 'de decontat'), h('span', { class: 'small' }, o.debts.length ? String(o.debts.length) : 'nimic')));
      const top = o.debts.slice(0, 4);
      if (top.length) w.append(...top.map(line)); else w.append(h('div', { class: 'row' }, h('span', {}, 'toată lumea e la zi'), h('span', {})));
      if (top.length < 3) {
        const rec = S.data.groups.flatMap(g => g.ex.map(e => ({ e, g }))).sort((a, b) => byDate(a.e, b.e)).slice(0, 3 - top.length);
        for (const { e, g } of rec) w.append(h('div', { class: 'row', style: { opacity: .8 } }, h('span', {}, 'ultima: ' + e.desc + ' · ' + payText(g, e)), h('span', {}, money(e.amt, g.cur))));
      }
    }
    const gs = S.data.groups, g0 = curG();
    const foot = gs.length === 1 ? `${g0.name} · ${money(stats(g0).total, g0.cur)}` : `${gs.length} grupuri · ${g0.name} ${money(stats(g0).total, g0.cur)}`;
    w.append(h('div', { class: 'small nm', style: { marginTop: 'auto', opacity: .8 } }, foot));
    L.front.innerHTML = ''; L.front.append(w);
    const last = S.data.groups.flatMap(g => g.ex.map(e => ({ e, g }))).sort((a, b) => byDate(a.e, b.e)).slice(0, L.size === 'w' ? 4 : 3);
    if (last.length) {
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'imparte-tw' }, h('div', { class: 'small' }, 'ultimele cheltuieli'),
        ...last.map(({ e, g }) => h('div', { class: 'row' }, h('span', {}, e.desc + (L.size === 'w' ? ' · ' + payText(g, e) : '')), h('b', {}, money(e.amt, g.cur))))));
      L.hasBack = true;
    }
  }

  register({
    id: ID, name: 'Împarte', icon: 'imparte', color: '#00a300',
    build(el, st) {
      st.pg = { list: h('div', { class: 'imparte-wrap' }), bal: h('div', { class: 'imparte-wrap' }), stats: h('div', { class: 'imparte-wrap' }) };
      st.dirty = { list: 1, bal: 1, stats: 1 }; st.cur = 'list';
      const pg = (n, k) => ({ title: n, el: h('div', { class: 'app-body', style: { padding: 0 } }, st.pg[k]), onShow: () => { st.cur = k; if (st.dirty[k] && st.vis) { DRAW[k](st); st.dirty[k] = 0; } } });
      const pv = pivot('ÎMPARTE', [pg('cheltuieli', 'list'), pg('solduri', 'bal'), pg('statistici', 'stats')]);
      const need = fn => () => { const g = curG(); if (!g) { groupForm(); return; } fn(g); };
      el.append(pv, appbar([
        { icon: 'plus', label: 'cheltuială', run: need(g => expForm(g)) },
        { icon: 'imp_tr', label: 'transfer', run: need(g => trForm(g)) },
        { icon: 'imp_share', label: 'rezumat', run: need(g => shareBox(g)) },
        { icon: 'imp_mai', label: 'mai mult', run: () => { const g = curG(); sheet('împarte', [
          { label: 'grupurile mele' + (S.data.groups.length ? ` (${S.data.groups.length})` : ''), run: () => groupsBox() },
          { label: 'grup nou', run: () => groupForm() },
          ...(g ? [
            { label: 'editează grupul (membri, monedă)', run: () => groupForm(g) },
            { label: 'cine sunt eu: ' + (g.me ? mName(g, g.me) : 'nesetat'), run: () => meSheet(g) },
            { label: 'export CSV', run: () => exportCsv(g) },
          ] : []),
          { label: 'reîmprospătează de pe server', run: () => load(true).then(() => paint(st)) },
        ]); } },
      ]));
      st.nameEl = el.querySelector('.app-name');
      S.subs.add(() => paint(st));
    },
    hide(el, st) { st.vis = false; },
    async show(el, st) {
      st.vis = true;
      if (st.dirty[st.cur]) paint(st);
      await load(true);
    },
    live: liveTile,
  });
})();
