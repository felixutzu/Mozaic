// Abonamente — evidența abonamentelor și a facturilor recurente.
// Date: /.mozaic/abonamente.json în dosarul utilizatorului (fiecare profil are al lui).
(() => {
  const PATH = '/.mozaic/abonamente.json';
  Object.assign(P, {
    check: '<path d="M4 12l5 5L20 6"/>',
    abon: '<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M7 15h4"/>',
    ab_tv: '<rect x="3" y="5" width="18" height="12"/><path d="M8 21h8M12 17v4"/>',
    ab_phone: '<rect x="7" y="2" width="10" height="20"/><path d="M11 18h2"/>',
    ab_bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    ab_drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    ab_flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
    ab_shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    ab_home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
    ab_code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    ab_run: '<circle cx="14" cy="4" r="2"/><path d="M6 21l4-6 3 1 2-5-4-2-3 3M13 16l1 5"/>',
    ab_dots: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
    ab_music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  });
  const ICONS = ['ab_tv', 'ab_music', 'ab_phone', 'ab_bolt', 'ab_flame', 'ab_drop', 'ab_shield', 'ab_home', 'ab_code', 'ab_run', 'abon', 'ab_dots'];
  const CATS = [
    { id: 'stream', n: 'streaming', c: '#e51400', i: 'ab_tv' },
    { id: 'tel', n: 'telefon și internet', c: '#1ba1e2', i: 'ab_phone' },
    { id: 'util', n: 'utilități', c: '#e3a21a', i: 'ab_bolt' },
    { id: 'asig', n: 'asigurări', c: '#00a300', i: 'ab_shield' },
    { id: 'chirie', n: 'chirie și rate', c: '#9f00a7', i: 'ab_home' },
    { id: 'soft', n: 'software', c: '#647687', i: 'ab_code' },
    { id: 'sport', n: 'sport', c: '#f09609', i: 'ab_run' },
    { id: 'alt', n: 'altele', c: '#8a8a8a', i: 'ab_dots' },
  ];
  const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
  const COLORS = ['#e51400', '#f09609', '#e3a21a', '#00a300', '#1ba1e2', '#0050ef', '#9f00a7', '#d80073', '#647687', '#825a2c'];
  const TPL = [
    { n: 'Netflix', k: 'stream', i: 'ab_tv' }, { n: 'HBO Max', k: 'stream', i: 'ab_tv' }, { n: 'Disney+', k: 'stream', i: 'ab_tv' },
    { n: 'YouTube Premium', k: 'stream', i: 'ab_tv' }, { n: 'Spotify', k: 'stream', i: 'ab_music' },
    { n: 'Digi (internet și TV)', k: 'tel' }, { n: 'Orange', k: 'tel' }, { n: 'Vodafone', k: 'tel' }, { n: 'Telekom', k: 'tel' },
    { n: 'Enel (curent)', k: 'util', v: 1, i: 'ab_bolt' }, { n: 'Hidroelectrica (curent)', k: 'util', v: 1, i: 'ab_bolt' }, { n: 'E.ON (curent)', k: 'util', v: 1, i: 'ab_bolt' },
    { n: 'Engie (gaz)', k: 'util', v: 1, i: 'ab_flame' }, { n: 'E.ON (gaz)', k: 'util', v: 1, i: 'ab_flame' },
    { n: 'Apă și canal', k: 'util', v: 1, i: 'ab_drop' }, { n: 'Întreținere', k: 'util', v: 1, i: 'ab_home' }, { n: 'Salubritate', k: 'util' },
    { n: 'RCA', k: 'asig', per: 'y' }, { n: 'CASCO', k: 'asig', per: 'y' }, { n: 'Asigurare locuință', k: 'asig', per: 'y' }, { n: 'Asigurare de viață', k: 'asig' },
    { n: 'Chirie', k: 'chirie' }, { n: 'Rată credit', k: 'chirie' },
    { n: 'iCloud / Google One', k: 'soft' }, { n: 'Domeniu web', k: 'soft', per: 'y' }, { n: 'Abonament sală', k: 'sport' },
  ];
  const PERS = { m: 'lunar', y: 'anual', w: 'săptămânal', n: 'la N luni' };
  const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const CUR = { lei: 'lei', eur: '€', usd: '$' };

  // ---------- date și stocare ----------
  const S = { data: null, loaded: 0, loading: null, subs: [] };
  const defData = () => ({ v: 1, items: [], set: { remind: 3, eur: 5, usd: 4.6, notif: true }, notified: {} });
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const addMonths = (d, n, day) => { const t = new Date(d.getFullYear(), d.getMonth() + n, 1); t.setDate(Math.min(day || d.getDate(), dim(t.getFullYear(), t.getMonth()))); return t; };
  const advance = it => {
    const d = parse(it.next), day = it.day || d.getDate();
    if (it.per === 'w') d.setDate(d.getDate() + 7);
    else return iso(addMonths(d, it.per === 'y' ? 12 : it.per === 'n' ? Math.max(1, it.n | 0) : 1, day));
    return iso(d);
  };
  const daysTo = it => Math.round((parse(it.next) - today()) / 864e5);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : 0; };
  const fmtN = n => { const r = Math.round(n * 100) / 100; return r.toLocaleString('ro-RO', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }); };
  const money = (n, cur) => fmtN(n) + (cur === 'lei' || !cur ? ' lei' : ' ' + CUR[cur]);
  const dShort = s => { const d = parse(s); return d.getDate() + ' ' + MON[d.getMonth()]; };
  const rel = n => n < -1 ? `întârziat ${-n} zile` : n === -1 ? 'întârziat o zi' : n === 0 ? 'azi' : n === 1 ? 'mâine' : `în ${n} zile`;
  const avg = it => { const a = (it.hist || []).slice(-6).map(x => x.amt).filter(x => x > 0); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; };
  const est = it => (it.var && avg(it)) || it.amt || 0;
  const toLei = (v, cur) => v * (cur === 'eur' ? S.data.set.eur : cur === 'usd' ? S.data.set.usd : 1);
  const monthly = it => { const a = toLei(est(it), it.cur); return it.per === 'y' ? a / 12 : it.per === 'w' ? a * 52 / 12 : it.per === 'n' ? a / Math.max(1, it.n | 0) : a; };
  const color = it => it.color || CAT[it.cat]?.c || '#888';
  const icon = it => it.icon || CAT[it.cat]?.i || 'abon';
  const sorted = () => S.data.items.slice().sort((a, b) => a.next.localeCompare(b.next) || a.name.localeCompare(b.name, 'ro'));

  // plățile automate cu data trecută se trec singure în istoric
  function catchUp() {
    let ch = false; const t = today();
    for (const it of S.data.items) {
      if (!it.auto) continue;
      let k = 0;
      while (parse(it.next) < t && k++ < 60) {
        (it.hist = it.hist || []).push({ d: it.next, amt: est(it), on: it.next, auto: 1 });
        it.next = advance(it); ch = true;
      }
      if (it.hist && it.hist.length > 120) it.hist = it.hist.slice(-120);
    }
    return ch;
  }
  function norm(j) {
    const d = defData();
    if (!j || typeof j !== 'object') return d;
    d.items = Array.isArray(j.items) ? j.items.filter(x => x && x.name && x.next) : [];
    d.set = Object.assign(d.set, j.set || {});
    d.notified = j.notified || {};
    d._t = j._t;
    return d;
  }
  async function load(force) {
    if (!force && S.data && Date.now() - S.loaded < 20000) return S.data;
    if (S.loading) return S.loading;
    S.loading = (async () => {
      try {
        const r = await fetch(fileUrl(PATH) + '&_=' + Date.now(), { cache: 'no-store' });
        if (r.status === 404) S.data = S.data || defData();
        else if (r.ok) S.data = norm(await r.json());
        else if (!S.data) S.data = defData();
        else throw 0;
        S.loaded = Date.now();
        if (catchUp()) save();
      } catch { if (!S.data) S.data = defData(); S.loaded = Date.now() - 12000; }
      S.loading = null; return S.data;
    })();
    return S.loading;
  }
  let saveT = 0, saveBusy = false;
  function save() {
    S.data._t = Date.now();
    S.subs.forEach(f => f());
    clearTimeout(saveT); saveT = setTimeout(flush, 400);
  }
  async function flush() {
    if (saveBusy) { saveT = setTimeout(flush, 500); return; }
    saveBusy = true;
    try { await api('/mkdir', { json: { path: '/.mozaic' } }).catch(() => {}); await api('/file?path=' + encodeURIComponent(PATH), { method: 'PUT', body: JSON.stringify(S.data) }); }
    catch { toast('Nu s-au putut salva abonamentele'); }
    saveBusy = false;
  }
  addEventListener('pagehide', () => { if (saveT) flush(); });

  // ---------- plata ----------
  async function pay(it) {
    let amt = est(it);
    if (it.var) {
      const v = await dialog((box, close) => {
        const inp = h('input', { class: 'field', inputmode: 'decimal', value: amt ? String(Math.round(amt * 100) / 100) : '', placeholder: 'suma de pe factură' });
        const a = avg(it);
        box.append(h('h3', {}, it.name), h('p', { class: 'sub' }, 'Suma facturii din ' + dShort(it.next) + (a ? ' · media: ' + money(a, it.cur) : '')), inp,
          h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => { const x = num(inp.value); if (x > 0) close(x); else anim.shake(inp); } }, 'plătit'), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const x = num(inp.value); if (x > 0) close(x); } });
        setTimeout(() => { inp.focus(); inp.select(); }, 80);
      });
      if (v == null) return false;
      amt = v;
    }
    (it.hist = it.hist || []).push({ d: it.next, amt, on: iso(today()) });
    if (it.hist.length > 120) it.hist = it.hist.slice(-120);
    it.next = advance(it);
    if (it.var) it.amt = amt;
    save(); vibrate?.(15);
    toast(`${it.name}: plătit ${money(amt, it.cur)} · următoarea ${dShort(it.next)}`);
    return true;
  }

  // ---------- reamintiri ----------
  function remind() {
    try { if (typeof unlocked !== 'undefined' && !unlocked) return; } catch {}
    load().then(d => {
      if (!d.set.notif) return;
      let ch = false;
      for (const it of d.items) {
        const n = daysTo(it);
        if (n > d.set.remind) continue;
        const key = it.id, tag = it.next;
        if (d.notified[key] === tag) continue;
        d.notified[key] = tag; ch = true;
        notify('Abonamente: ' + it.name, `${n < 0 ? 'Scadent' : 'Scadență'} ${rel(n)}${n < 0 ? '' : ' (' + dShort(it.next) + ')'} · ${it.var && !avg(it) ? 'sumă variabilă' : money(est(it), it.cur)}${it.auto ? ' · se plătește automat' : ''}`);
      }
      if (ch) { clearTimeout(saveT); saveT = setTimeout(flush, 400); }
    });
  }
  let remT = 0;
  const startRemind = () => { if (remT) return; setTimeout(remind, 6000); remT = setInterval(remind, 3600e3); };
  startRemind();

  // ---------- CSS ----------
  document.head.append(h('style', {}, `
.ab-wrap { padding: 4px 18px 90px; max-width: 1100px; margin: 0 auto; width: 100%; box-sizing: border-box; }
.ab-sum { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 6px 0 14px; }
.ab-card { background: var(--panel); padding: 12px 14px; border-left: 3px solid var(--accent); min-width: 0; }
.ab-card .l { font-size: 12px; opacity: .65; text-transform: lowercase; }
.ab-card .v { font-size: 28px; font-weight: 200; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ab-card .v small { font-size: 14px; opacity: .7; margin-left: 4px; font-weight: 300; }
.ab-h { font-size: 13px; opacity: .6; margin: 14px 0 6px; text-transform: lowercase; letter-spacing: .02em; }
.ab-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 2px 22px; }
.ab-it { display: flex; align-items: center; gap: 12px; padding: 7px 0; min-height: 56px; text-align: left; width: 100%; color: inherit; min-width: 0; }
.ab-it .sq { width: 46px; height: 46px; flex: none; display: grid; place-items: center; color: #fff; }
.ab-it .sq svg { width: 24px; height: 24px; }
.ab-it .tx { flex: 1; min-width: 0; }
.ab-it .t1 { font-size: 17px; font-weight: 300; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ab-it .t2 { font-size: 12.5px; opacity: .65; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ab-it .t2.late { color: #ff6a5a; opacity: 1; }
.ab-it .t2.soon { color: var(--accent); opacity: 1; }
.ab-it .am { font-size: 16px; font-weight: 300; white-space: nowrap; text-align: right; }
.ab-it .am small { display: block; font-size: 11px; opacity: .6; }
.ab-ok { width: 44px; height: 44px; flex: none; border: 1.5px solid currentColor; display: grid; place-items: center; transition: transform .12s, background .15s; }
.ab-ok:active { transform: scale(.9); background: var(--accent); border-color: var(--accent); }
.ab-ok svg { width: 22px; height: 22px; }
.ab-auto { font-size: 11px; opacity: .6; width: 44px; text-align: center; flex: none; }
.ab-chart { display: flex; gap: 22px; align-items: center; flex-wrap: wrap; justify-content: center; margin: 8px 0 14px; }
.ab-chart svg { width: min(60vw, 230px); height: auto; flex: none; }
.ab-leg { flex: 1; min-width: 220px; max-width: 520px; display: grid; gap: 8px; }
.ab-lr { display: grid; grid-template-columns: 14px 1fr auto; gap: 8px; align-items: center; font-size: 14px; }
.ab-lr i { width: 14px; height: 14px; display: block; }
.ab-bar { grid-column: 2 / 4; height: 4px; background: rgba(128,128,128,.25); margin-top: -4px; }
.ab-bar b { display: block; height: 100%; transform-origin: left; animation: ab-grow .6s cubic-bezier(.2,.8,.2,1) both; }
@keyframes ab-grow { from { transform: scaleX(0); } }
.ab-donut circle.s { transition: stroke-dasharray .6s cubic-bezier(.2,.8,.2,1); }
.ab-form { display: grid; gap: 10px; max-height: 76vh; overflow-y: auto; padding-right: 2px; }
.ab-form label { font-size: 12px; opacity: .65; display: block; margin-bottom: 3px; }
.ab-f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ab-f2 > div { min-width: 0; }
.ab-form select.field, .ab-form input.field { width: 100%; box-sizing: border-box; min-height: 44px; }
.ab-sw { display: flex; flex-wrap: wrap; gap: 8px; }
.ab-sw button { width: 38px; height: 38px; display: grid; place-items: center; color: #fff; border: 2px solid transparent; transition: transform .12s; }
.ab-sw button svg { width: 20px; height: 20px; }
.ab-sw button.on { border-color: #fff; transform: scale(1.1); }
.ab-tg { display: flex; align-items: center; gap: 12px; min-height: 44px; text-align: left; width: 100%; color: inherit; }
.ab-tg span { flex: 1; font-size: 15px; }
.ab-tpl { display: flex; flex-wrap: wrap; gap: 8px; max-height: 62vh; overflow-y: auto; }
.ab-tpl button { padding: 10px 14px; min-height: 44px; background: rgba(128,128,128,.18); border-left: 4px solid var(--c); font-size: 15px; color: inherit; transition: transform .1s; }
.ab-tpl button:active { transform: scale(.96); }
.ab-hist { display: grid; gap: 2px; max-height: 32vh; overflow-y: auto; font-size: 14px; }
.ab-hist div { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid rgba(128,128,128,.2); }
.ab-det { max-height: 78vh; overflow-y: auto; display: grid; gap: 12px; }
.ab-wide { grid-column: 1 / -1; }
/* plăci */
.tile .ab-w { width: 100%; height: 100%; box-sizing: border-box; padding: 10px 12px 28px; display: flex; flex-direction: column; justify-content: flex-start; align-items: stretch; text-align: left; gap: 3px; overflow: hidden; }
.tile .ab-w .row { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; white-space: nowrap; }
.tile .ab-w .row span:first-child { overflow: hidden; text-overflow: ellipsis; }
.tile .ab-wb { position: absolute; right: 38px; bottom: 6px; z-index: 3; min-width: 40px; height: 36px; padding: 0 12px; background: rgba(255,255,255,.2); color: #fff; font-size: 14px; display: flex; align-items: center; gap: 6px; transition: transform .1s; }
.tile .ab-wb:active { transform: scale(.9); }
.tile .ab-wb svg { width: 18px; height: 18px; }
`));

  // ---------- interfață ----------
  function rowOf(it, st, opts = {}) {
    const n = daysTo(it), late = n < 0;
    const sub = `${it.auto ? 'card · ' : ''}${rel(n)}${n >= 2 ? ' · ' + dShort(it.next) : ''}`;
    const a = est(it);
    const right = !it.auto && !opts.noPay
      ? h('button', { class: 'ab-ok', 'aria-label': 'plătit: ' + it.name, html: ic('check', ''), onclick: async e => { e.stopPropagation(); await pay(it); } })
      : opts.noPay ? null : h('div', { class: 'ab-auto' }, 'auto');
    return h('div', { class: 'ab-it', role: 'button', tabindex: '0', onclick: () => detail(st, it), onkeydown: e => { if (e.key === 'Enter') detail(st, it); } },
      h('div', { class: 'sq', style: { background: color(it) }, html: ic(icon(it), '') }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, it.name), h('div', { class: 't2' + (late ? ' late' : n <= S.data.set.remind ? ' soon' : '') }, sub)),
      h('div', { class: 'am' }, a ? money(a, it.cur) : '—', h('small', {}, it.var ? 'variabil' : PERS[it.per] + (it.per === 'n' ? ' ' + it.n : ''))),
      right);
  }
  function totals() {
    let m = 0;
    for (const it of S.data.items) m += monthly(it);
    return { m, y: m * 12 };
  }
  function drawHome(st) {
    const d = S.data, box = st.home; box.innerHTML = '';
    const t = totals(), l = sorted();
    const wk = l.filter(i => daysTo(i) <= 7).length;
    const sum = h('div', { class: 'ab-sum' },
      h('div', { class: 'ab-card' }, h('div', { class: 'l' }, 'pe lună (lei)'), h('div', { class: 'v' }, fmtN(t.m))),
      h('div', { class: 'ab-card' }, h('div', { class: 'l' }, 'pe an (lei)'), h('div', { class: 'v' }, fmtN(t.y))),
      h('div', { class: 'ab-card' }, h('div', { class: 'l' }, 'scadențe în 7 zile'), h('div', { class: 'v' }, String(wk))));
    box.append(sum);
    if (!l.length) {
      box.append(emptyState({ icon: 'abon', title: 'niciun abonament', text: 'Adaugă abonamente și facturi recurente (Netflix, curent, chirie…) ca să vezi cât plătești și când scade următoarea plată.', action: { label: 'adaugă din șabloane', run: () => templates(st) }, color: 'var(--accent)' }));
    } else {
      const t0 = today(), end = new Date(t0); end.setDate(end.getDate() + 30);
      const late = l.filter(i => daysTo(i) < 0), soon = l.filter(i => daysTo(i) >= 0 && daysTo(i) <= 30), later = l.filter(i => daysTo(i) > 30);
      const sec = (title, arr) => { if (!arr.length) return; box.append(h('div', { class: 'ab-h' }, title), h('div', { class: 'ab-list' }, ...arr.map(i => rowOf(i, st)))); };
      sec('întârziate', late); sec('următoarele 30 de zile', soon); sec('mai târziu', later);
    }
    anim.stagger(box, '.ab-it, .ab-card');
  }
  function drawCats(st) {
    const box = st.cats; box.innerHTML = '';
    const by = {}; let tot = 0;
    for (const it of S.data.items) { const v = monthly(it); by[it.cat] = (by[it.cat] || 0) + v; tot += v; }
    const rows = CATS.filter(c => by[c.id] > 0).map(c => ({ c, v: by[c.id] })).sort((a, b) => b.v - a.v);
    if (!rows.length) { box.append(emptyState({ icon: 'abon', title: 'nimic de afișat', text: 'Graficul apare după ce adaugi primul abonament cu o sumă.', color: 'var(--accent)' })); return; }
    const R = 42, C = 2 * Math.PI * R; let off = 0;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'ab-donut');
    const mk = (tag, at) => { const e = document.createElementNS(svgNS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
    svg.append(mk('circle', { cx: 60, cy: 60, r: R, fill: 'none', stroke: 'rgba(128,128,128,.2)', 'stroke-width': 16 }));
    for (const r of rows) {
      const len = r.v / tot * C;
      const c = mk('circle', { class: 's', cx: 60, cy: 60, r: R, fill: 'none', stroke: r.c.c, 'stroke-width': 16, 'stroke-dasharray': '0 ' + C, 'stroke-dashoffset': -off, transform: 'rotate(-90 60 60)' });
      svg.append(c); off += len;
      requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute('stroke-dasharray', `${Math.max(0, len - 1.5)} ${C}`)));
    }
    const tx = mk('text', { x: 60, y: 58, 'text-anchor': 'middle', fill: 'currentColor', 'font-size': 15, 'font-weight': 200 }); tx.textContent = fmtN(tot);
    const tx2 = mk('text', { x: 60, y: 73, 'text-anchor': 'middle', fill: 'currentColor', 'font-size': 8, opacity: .6 }); tx2.textContent = 'lei / lună';
    svg.append(tx, tx2);
    const leg = h('div', { class: 'ab-leg' });
    for (const r of rows) leg.append(h('div', { class: 'ab-lr' }, h('i', { style: { background: r.c.c } }), h('span', {}, r.c.n), h('span', {}, fmtN(r.v) + ' lei · ' + Math.round(r.v / tot * 100) + '%'),
      h('div', { class: 'ab-bar' }, h('b', { style: { width: (r.v / rows[0].v * 100) + '%', background: r.c.c } }))));
    box.append(h('div', { class: 'ab-chart' }, svg, leg));
    // cele mai scumpe
    const top = S.data.items.slice().sort((a, b) => monthly(b) - monthly(a)).slice(0, 6);
    box.append(h('div', { class: 'ab-h' }, 'cele mai scumpe (pe lună)'), h('div', { class: 'ab-list' }, ...top.map(i => h('div', { class: 'ab-it', onclick: () => detail(st, i) },
      h('div', { class: 'sq', style: { background: color(i) }, html: ic(icon(i), '') }), h('div', { class: 'tx' }, h('div', { class: 't1' }, i.name), h('div', { class: 't2' }, CAT[i.cat]?.n)),
      h('div', { class: 'am' }, fmtN(monthly(i)) + ' lei')))));
    const ccur = S.data.items.some(i => i.cur !== 'lei');
    if (ccur) box.append(h('p', { class: 'sub', style: { fontSize: '12px' } }, `Sumele în € și $ sunt convertite la cursul din setări (1 € = ${S.data.set.eur} lei, 1 $ = ${S.data.set.usd} lei).`));
    anim.stagger(box, '.ab-it');
  }
  function drawAll(st) {
    const box = st.all; box.innerHTML = '';
    const items = S.data.items;
    if (!items.length) { box.append(emptyState({ icon: 'abon', title: 'listă goală', text: 'Atinge + ca să adaugi un abonament.', color: 'var(--accent)' })); return; }
    for (const c of CATS) {
      const arr = items.filter(i => i.cat === c.id).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
      if (!arr.length) continue;
      box.append(h('div', { class: 'ab-h' }, c.n), h('div', { class: 'ab-list' }, ...arr.map(i => rowOf(i, st, { noPay: true }))));
    }
    const hist = [];
    for (const i of items) for (const x of i.hist || []) hist.push({ i, x });
    hist.sort((a, b) => b.x.on.localeCompare(a.x.on));
    if (hist.length) box.append(h('div', { class: 'ab-h' }, 'plăți recente'), h('div', { class: 'ab-hist ab-wide', style: { maxHeight: 'none' } },
      ...hist.slice(0, 15).map(({ i, x }) => h('div', {}, h('span', {}, `${dShort(x.on)} · ${i.name}${x.auto ? ' (auto)' : ''}`), h('span', {}, money(x.amt, i.cur))))));
    anim.stagger(box, '.ab-it');
  }
  function paint(st) { if (!S.data || !st.home) return; drawHome(st); drawCats(st); drawAll(st); }

  function detail(st, it) {
    dialog((box, close) => {
      const a = avg(it), h2 = (it.hist || []).slice().reverse();
      box.append(h('div', { class: 'ab-det' },
        h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } },
          h('div', { class: 'sq', style: { width: '46px', height: '46px', display: 'grid', placeItems: 'center', background: color(it), color: '#fff', flex: 'none' }, html: ic(icon(it), '') }),
          h('div', { style: { minWidth: 0 } }, h('h3', { style: { margin: 0, overflow: 'hidden', textOverflow: 'ellipsis' } }, it.name), h('div', { class: 'sub' }, CAT[it.cat]?.n + ' · ' + PERS[it.per] + (it.per === 'n' ? ' ' + it.n + ' luni' : '') + (it.auto ? ' · card' : ' · manual')))),
        h('div', { class: 'ab-sum', style: { margin: 0 } },
          h('div', { class: 'ab-card' }, h('div', { class: 'l' }, 'următoarea plată'), h('div', { class: 'v', style: { fontSize: '22px' } }, dShort(it.next)), h('div', { class: 'sub' }, rel(daysTo(it)))),
          h('div', { class: 'ab-card' }, h('div', { class: 'l' }, it.var ? 'estimare' : 'sumă'), h('div', { class: 'v', style: { fontSize: '22px' } }, est(it) ? money(est(it), it.cur) : '—'), a ? h('div', { class: 'sub' }, 'medie ' + money(a, it.cur)) : null)),
        it.note ? h('p', { class: 'sub', style: { margin: 0, whiteSpace: 'pre-wrap' } }, it.note) : null,
        h2.length ? h('div', {}, h('div', { class: 'ab-h', style: { marginTop: 0 } }, it.var ? 'istoric facturi' : 'istoric plăți'),
          h('div', { class: 'ab-hist' }, ...h2.slice(0, 24).map(x => h('div', {}, h('span', {}, dShort(x.d) + ' ' + parse(x.d).getFullYear() + (x.auto ? ' · auto' : '')), h('span', {}, money(x.amt, it.cur)))))) : h('p', { class: 'sub', style: { margin: 0 } }, 'Încă nu există plăți înregistrate.'),
        h('div', { class: 'row' },
          !it.auto ? h('button', { class: 'btn acc', onclick: async () => { if (await pay(it)) close(); } }, 'plătit') : null,
          h('button', { class: 'btn', onclick: () => { close(); form(st, it); } }, 'editează')),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: async () => { if (await confirmBox('Ștergi „' + it.name + '”?', 'Se șterge și istoricul plăților.', 'șterge')) { S.data.items = S.data.items.filter(x => x !== it); delete S.data.notified[it.id]; save(); close(); } } }, 'șterge'),
          h('button', { class: 'btn', onclick: () => close() }, 'închide'))));
    });
  }

  function form(st, it, tpl) {
    const isNew = !it;
    const f = Object.assign({ id: uid(), name: '', amt: 0, cur: 'lei', per: 'm', n: 3, next: iso(addMonths(today(), 0, today().getDate() + 1)), cat: 'alt', color: '', icon: '', note: '', auto: false, var: false, hist: [] }, it || {}, tpl ? { name: tpl.n, cat: tpl.k, per: tpl.per || 'm', var: !!tpl.v, icon: tpl.i || '' } : {});
    f.next = it ? it.next : iso((() => { const d = today(); d.setDate(d.getDate() + 1); return d; })());
    dialog((box, close) => {
      const nm = h('input', { class: 'field', value: f.name, placeholder: 'ex. Netflix, curent, chirie', autocapitalize: 'sentences' });
      const am = h('input', { class: 'field', inputmode: 'decimal', value: f.amt ? String(f.amt) : '', placeholder: f.var ? 'estimare (opțional)' : '0' });
      const cur = h('select', { class: 'field' }, ...Object.keys(CUR).map(k => h('option', { value: k, selected: f.cur === k }, CUR[k])));
      const per = h('select', { class: 'field' }, ...Object.keys(PERS).map(k => h('option', { value: k, selected: f.per === k }, PERS[k])));
      const nn = h('input', { class: 'field', type: 'number', min: 1, max: 60, value: f.n, inputmode: 'numeric' });
      const nWrap = h('div', { style: { display: f.per === 'n' ? '' : 'none' } }, h('label', {}, 'la câte luni'), nn);
      per.onchange = () => { nWrap.style.display = per.value === 'n' ? '' : 'none'; };
      const nx = h('input', { class: 'field', type: 'date', value: f.next });
      const cat = h('select', { class: 'field' }, ...CATS.map(c => h('option', { value: c.id, selected: f.cat === c.id }, c.n)));
      const note = h('input', { class: 'field', value: f.note, placeholder: 'notă (opțional)' });
      const sw = h('div', { class: 'ab-sw' }), isw = h('div', { class: 'ab-sw' });
      const drawSw = () => {
        sw.innerHTML = ''; isw.innerHTML = '';
        const c0 = CAT[cat.value];
        for (const c of ['', ...COLORS]) sw.append(h('button', { type: 'button', class: f.color === c ? 'on' : '', style: { background: c || c0.c }, 'aria-label': c ? 'culoare' : 'culoarea categoriei', html: c ? '' : ic('refresh', ''), onclick: () => { f.color = c; drawSw(); } }));
        for (const i of ['', ...ICONS]) isw.append(h('button', { type: 'button', class: f.icon === i ? 'on' : '', style: { background: f.color || c0.c }, 'aria-label': 'iconiță', html: ic(i || c0.i, ''), onclick: () => { f.icon = i; drawSw(); } }));
      };
      cat.onchange = drawSw; drawSw();
      const tg = (label, key, hint) => { const t = h('i'), b = h('div', { class: 'toggle' + (f[key] ? ' on' : '') }, t); const row = h('button', { type: 'button', class: 'ab-tg', onclick: () => { f[key] = !f[key]; b.classList.toggle('on', f[key]); } }, h('span', {}, label), b); return row; };
      box.append(h('h3', {}, isNew ? 'abonament nou' : 'editează'), h('div', { class: 'ab-form' },
        h('div', {}, h('label', {}, 'nume'), nm),
        h('div', { class: 'ab-f2' }, h('div', {}, h('label', {}, 'sumă'), am), h('div', {}, h('label', {}, 'monedă'), cur)),
        h('div', { class: 'ab-f2' }, h('div', {}, h('label', {}, 'perioadă'), per), nWrap),
        h('div', {}, h('label', {}, 'următoarea plată (de aici se calculează ziua lunii)'), nx),
        h('div', {}, h('label', {}, 'categorie'), cat),
        tg('plătit automat (card)', 'auto'),
        tg('factură variabilă (suma se introduce la fiecare plată)', 'var'),
        h('div', {}, h('label', {}, 'culoare'), sw), h('div', {}, h('label', {}, 'iconiță'), isw),
        note),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            if (!nm.value.trim()) { anim.shake(nm); nm.focus(); return; }
            if (!nx.value) { anim.shake(nx); return; }
            const v = { ...f, name: nm.value.trim(), amt: num(am.value), cur: cur.value, per: per.value, n: Math.max(1, Math.min(60, parseInt(nn.value) || 3)), next: nx.value, cat: cat.value, note: note.value.trim(), day: parse(nx.value).getDate() };
            if (!v.var && !v.amt) { anim.shake(am); am.focus(); return; }
            if (it) Object.assign(it, v); else S.data.items.push(v);
            S.data.notified[v.id] = ''; if (catchUp()) { /* data trecută la plata automată */ }
            save(); close();
          } }, 'salvează'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
      setTimeout(() => { if (isNew && !tpl) nm.focus(); }, 80);
    });
  }
  function templates(st) {
    dialog((box, close) => {
      box.append(h('h3', {}, 'șabloane rapide'), h('p', { class: 'sub', style: { margin: 0 } }, 'Alege unul și completezi doar suma.'),
        h('div', { class: 'ab-tpl' }, ...TPL.map(t => h('button', { style: { '--c': CAT[t.k].c }, onclick: () => { close(); form(st, null, t); } }, t.n)),
          h('button', { style: { '--c': '#888' }, onclick: () => { close(); form(st, null); } }, '+ altceva…')),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'închide')));
    });
  }
  function settings(st) {
    dialog((box, close) => {
      const s = S.data.set;
      const rd = h('input', { class: 'field', type: 'number', min: 0, max: 30, value: s.remind, inputmode: 'numeric' });
      const eu = h('input', { class: 'field', inputmode: 'decimal', value: s.eur }), us = h('input', { class: 'field', inputmode: 'decimal', value: s.usd });
      const nb = h('div', { class: 'toggle' + (s.notif ? ' on' : '') }, h('i'));
      box.append(h('h3', {}, 'setări abonamente'), h('div', { class: 'ab-form' },
        h('button', { class: 'ab-tg', onclick: () => { s.notif = !s.notif; nb.classList.toggle('on', s.notif); } }, h('span', {}, 'reamintiri (cât timp Mozaic e deschis)'), nb),
        h('div', {}, h('label', {}, 'reamintește cu câte zile înainte'), rd),
        h('div', { class: 'ab-f2' }, h('div', {}, h('label', {}, '1 € în lei'), eu), h('div', {}, h('label', {}, '1 $ în lei'), us)),
        h('p', { class: 'sub', style: { margin: 0, fontSize: '12px' } }, 'Cursurile se folosesc doar la totaluri. Reamintirile se verifică la deschidere și din oră în oră, nu există notificări push când Mozaic e închis.')),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => {
          s.remind = Math.max(0, Math.min(30, parseInt(rd.value) || 0)); s.eur = num(eu.value) || 5; s.usd = num(us.value) || 4.6;
          S.data.notified = {}; save(); close(); setTimeout(remind, 300);
        } }, 'salvează'), h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- plăcile ----------
  function liveTile(L) {
    L.hasBack = false;
    const draw = () => {
      const d = S.data; if (!d) return;
      const l = sorted(), wk = l.filter(i => daysTo(i) <= 7).length;
      L.tile.querySelector('.badge').textContent = wk || '';
      if (L.size === 's') return;
      const nx = l[0], w = h('div', { class: 'ab-w' });
      if (!nx) { w.append(h('div', { class: 'mid' }, 'abonamente'), h('div', { class: 'small' }, 'adaugă prima scadență')); }
      else if (L.size === 'm') {
        const n = daysTo(nx);
        w.append(h('div', { class: 'small' }, 'următoarea plată'), h('div', { class: 'mid', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, nx.name),
          h('div', { class: 'big', style: { fontSize: '30px', marginTop: '4px' } }, est(nx) ? fmtN(est(nx)) : '—', h('span', { class: 'small', style: { marginLeft: '4px' } }, nx.cur === 'lei' ? 'lei' : CUR[nx.cur])),
          h('div', { class: 'small' }, rel(n)));
      } else {
        const t = totals(), man = l.find(i => !i.auto && daysTo(i) <= 7);
        w.append(h('div', { class: 'small' }, 'abonamente · pe lună'), h('div', { class: 'big', style: { fontSize: '32px' } }, fmtN(t.m), h('span', { class: 'small', style: { marginLeft: '5px' } }, 'lei')));
        for (const i of l.slice(0, 3)) w.append(h('div', { class: 'row' }, h('span', {}, i.name), h('span', {}, (est(i) ? fmtN(est(i)) + ' · ' : '') + rel(daysTo(i)))));
        if (man) w.append(h('button', { class: 'w-btn ab-wb', 'aria-label': 'plătit ' + man.name, onclick: async e => {
          e.stopPropagation();
          if (man.var) { openApp('abonamente', { pay: man.id }); return; }
          await pay(man); draw();
        } }, h('span', { html: ic('check', '') }), 'plătit'));
      }
      L.front.innerHTML = ''; L.front.append(w);
    };
    if (!L._sub) { L._sub = draw; S.subs.push(() => { if (L.tile.isConnected) L._sub(); }); }
    load().then(draw);
  }

  register({
    id: 'abonamente', name: 'Abonamente', icon: 'abon', color: '#0a7a8f',
    build(el, st) {
      st.home = h('div', { class: 'ab-wrap' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      st.cats = h('div', { class: 'ab-wrap' }); st.all = h('div', { class: 'ab-wrap' });
      const pg = (n, e, on) => ({ title: n, el: h('div', { class: 'app-body', style: { padding: 0 } }, e), onShow: on });
      el.append(pivot('ABONAMENTE', [pg('scadențe', st.home), pg('categorii', st.cats), pg('toate', st.all)]),
        appbar([
          { icon: 'plus', label: 'adaugă', run: () => templates(st) },
          { icon: 'bell', label: 'setări', run: () => load().then(() => settings(st)) },
          { icon: 'refresh', label: 'reîmprospătează', run: () => load(true).then(() => paint(st)) },
        ]));
      S.subs.push(() => { if (st.vis) paint(st); });
      st.paint = () => paint(st);
    },
    hide(el, st) { st.vis = false; },
    async show(el, st, arg) {
      st.vis = true;
      await load(true); paint(st); remind();
      if (arg && arg.pay) { const it = S.data.items.find(i => i.id === arg.pay); if (it) { await pay(it); paint(st); } }
    },
    live: liveTile,
  });
})();
