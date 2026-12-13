'use strict';
// Mozaic Clasic — aplicații de organizare: Calendar, Sarcini, Contacte.
// Datele se țin pe server, prin WM.store (get/set). Vezi /app/CLASIC.md.
(() => {
const { h, pad, hm, ZILE, LUNI } = WM;

const CSS = `
.cal-hd{display:flex;align-items:center;gap:3px;padding:2px 3px;flex:none;background:linear-gradient(180deg,#f6f6f6,#d9d9d9);border-bottom:1px solid #8a8a8a;min-height:26px}
.cal-t{flex:1;min-width:0;min-height:20px;text-align:center;font-weight:bold;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal-nb{flex:none;width:24px;height:22px;border:1px solid #003c74;border-radius:3px;background:linear-gradient(180deg,#fff,#d6d0c5);font-size:10px;color:#000}
.cal-nb.cal-azi{width:32px;font-weight:bold}
.cal-nb:active{background:#d6d0c5}
.cal-grid{position:relative;height:510px}
.cal-hr{position:absolute;left:0;right:0;border-top:1px solid #e3e3e3}
.cal-hr span{position:absolute;left:2px;top:0;font-size:9px;color:#666}
.cal-evs{position:absolute;left:32px;right:3px;top:0;bottom:0}
.cal-ev{position:absolute;border-radius:3px;border:1px solid rgba(0,0,0,.35);color:#fff;font-size:10px;line-height:1.2;padding:1px 3px;overflow:hidden;text-shadow:0 1px 1px rgba(0,0,0,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.cal-ev small{display:block;font-size:9px;opacity:.9}
.cal-ad{display:block;width:calc(100% - 6px);margin:2px 3px;padding:2px 4px;border-radius:3px;color:#fff;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;border:1px solid rgba(0,0,0,.3)}
.cal-mh,.cal-mg{display:grid;grid-template-columns:repeat(7,1fr)}
.cal-mh{text-align:center;font-size:9.5px;font-weight:bold;background:#eef1f6;border-bottom:1px solid #c9c9c9;padding:1px 0}
.cal-mg{grid-auto-rows:34px}
.cal-md{display:flex;flex-direction:column;align-items:center;padding-top:2px;border-right:1px solid #ececec;border-bottom:1px solid #ececec;font-size:10.5px;min-width:0}
.cal-md.out{color:#aaa}
.cal-md.cur{background:#dfe9f8}
.cal-md .n{width:19px;height:19px;line-height:19px;text-align:center;border-radius:50%}
.cal-md.today .n{background:#316ac5;color:#fff;font-weight:bold}
.cal-md .dots{display:flex;gap:2px;margin-top:2px;height:4px}
.cal-md .dots i{width:4px;height:4px;border-radius:50%}
.cal-wk{display:flex;align-items:stretch}
.cal-wc{flex:1;min-width:0;border-right:1px solid #e4e4e4;display:flex;flex-direction:column}
.cal-wh{display:block;width:100%;text-align:center;font-size:9.5px;padding:2px 0;background:#eef1f6;border-bottom:1px solid #c9c9c9;min-height:30px}
.cal-wh b{display:block;font-size:11px}
.cal-wh.today{background:#316ac5;color:#fff}
.cal-we{margin:1px;padding:1px 2px;border-radius:2px;color:#fff;font-size:8.5px;line-height:1.15;min-height:20px;overflow:hidden;border:1px solid rgba(0,0,0,.3)}
.cal-we span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sar-quick{margin:3px 4px;width:calc(100% - 8px);font-size:10px;font-style:italic}
.sar-row{display:flex;align-items:center;gap:5px;padding:3px 5px;min-height:24px;border-bottom:1px solid #ececec}
.sar-row.sel,.sar-row:active{background:var(--sel);color:var(--seltx)}
.sar-cb{flex:none;width:14px;height:14px;margin:0;accent-color:#316ac5}
.sar-row .tx{flex:1;min-width:0}
.sar-row .t1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sar-row .t2{font-size:9.5px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sar-row.sel .t2,.sar-row:active .t2{color:#eee}
.sar-row .done{text-decoration:line-through;color:#888}
.sar-row.sel .done{color:#ddd}
.sar-pri{color:#c00;font-weight:bold}
.sar-row .r{flex:none;font-size:10px;color:#555}
.sar-row .r.late{color:#c00;font-weight:bold}
.sar-row.sel .r{color:#fff}
.sar-row.sel .r.late{color:#ffd0c8}
.con-search{margin:3px 4px;width:calc(100% - 8px)}
.con-mid{flex:1;min-height:0;display:flex;flex-direction:column}
.con-letters{display:flex;gap:1px;overflow-x:auto;padding:2px 3px;background:#e8e8e8;border-bottom:1px solid #aaa;flex:none;scrollbar-width:none}
.con-letters::-webkit-scrollbar{display:none}
.con-letters button{flex:none;width:20px;height:20px;font-size:10px;text-transform:uppercase;border:1px solid #9a9a9a;border-radius:2px;background:linear-gradient(180deg,#fff,#dcdcdc);color:#000}
.con-letters button.dis{color:#999;background:#f0f0f0}
.con-letters button:active{background:#316ac5;color:#fff}
.con-av{flex:none;width:22px;height:22px;display:grid;place-items:center;color:#fff;font-weight:bold;font-size:10px;border:1px solid rgba(0,0,0,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
.con-av.big{width:44px;height:44px;font-size:17px}
.con-head{display:flex;align-items:center;gap:7px;padding:6px;border-bottom:1px solid #9db3d9}
.con-kv{display:flex;gap:6px;padding:3px 6px;min-height:22px;border-bottom:1px solid #ececec;line-height:1.3}
.con-kv .k{flex:none;width:72px;color:#555;font-size:10px}
.con-kv .v{flex:1;min-width:0;word-break:break-word}
.con-kv a{color:#1d4ea8}
`;
document.head.append(h('style', {}, CSS));

// ---------- Utilitare comune ----------
const ID = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sod = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const parseDT = s => {
  const [dk, tm = '00:00'] = String(s).split('T');
  const [y, m, d] = dk.split('-').map(Number);
  const [hh, mi] = tm.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mi || 0);
};
const dShort = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
const dayLabel = d => `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]}`;
const mins = s => { const [hh, mi] = String(s).slice(11, 16).split(':').map(Number); return (hh || 0) * 60 + (mi || 0); };
const colorFrom = (id, pal) => pal[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % pal.length];

async function save(name, list, app) {
  try { await WM.store.set(name, list); return true; }
  catch (e) { WM.msgbox(app, 'Nu s-au putut salva datele: ' + e.message, ['ok'], 'warn'); return false; }
}
async function load(st, name) {
  try { st.data = await WM.store.get(name, []); } catch { st.data = []; }
  if (st.mode !== 'form') st.render();
}
// formular comun: st.read() întoarce { err } sau { ev }; st.editing = elementul editat sau null
async function saveForm(st, name, app, pfx) {
  const res = st.read ? st.read() : null;
  if (!res) return;
  if (res.err) return WM.msgbox(app, res.err, ['ok'], 'warn');
  const obj = { id: st.editing ? st.editing.id : ID(pfx), ...res.ev };
  const i = st.data.findIndex(x => x.id === obj.id);
  if (i >= 0) st.data[i] = obj; else st.data.push(obj);
  if (!(await save(name, st.data, app))) return;
  st.sel = obj.id;
  goList(st);
}
const goList = st => { st.mode = 'list'; st.editing = null; st.read = null; st.render(); };
const openForm = (st, item) => { st.editing = item || null; st.mode = 'form'; st.render(); };
function formSoft(st) {
  WM.soft(st.r, { label: 'Salvare', run: () => st.save() }, { label: 'Anulare', run: () => goList(st) });
}
const okFor = st => { if (st.mode === 'form') st.save(); else if (st.mode === 'card') goList(st); else WM.close(); };
function selItem(st, app, text = 'Atingeți mai întâi un element.') {
  const it = st.data.find(x => x.id === st.sel);
  if (!it) WM.bubble(app, text, { icon: 'info', timeout: 3000 });
  return it || null;
}
async function delItem(st, name, app, it, label) {
  if (await WM.msgbox(app, `Ștergeți „${label}”?`, ['Da', 'Nu'], 'question') !== 0) return;
  st.data = st.data.filter(x => x.id !== it.id);
  if (st.sel === it.id) st.sel = null;
  if (await save(name, st.data, app)) st.render();
}

// =====================================================================
// CALENDAR
// =====================================================================
const CAL_VIEWS = [['agenda', 'Agendă'], ['zi', 'Zi'], ['saptamana', 'Săptămână'], ['luna', 'Lună']];
const CAL_COLS = ['#2b62c4', '#3c9a3c', '#e0801c', '#c43a2b', '#7d4cc4', '#1f9d8a', '#8a6a00'];
const CAL_D = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const CAL_MEM = [['0', 'fără'], ['5', '5 min'], ['15', '15 min'], ['30', '30 min'], ['60', '60 min'], ['1440', '1 zi']];
const HR0 = 7, HR1 = 22, HH = 34;
const NOTIF_KEY = 'calendar-notified';

const evColor = id => colorFrom(id, CAL_COLS);
const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
const evEnd = ev => ev.sfarsit || ev.start;
const eventsOn = (list, k) => list.filter(ev => ev.start.slice(0, 10) <= k && k <= evEnd(ev).slice(0, 10)).sort(byStart);
// intervalul (în minute) al evenimentului în ziua k, cuprins în grila 7–22; null dacă nu se vede
function gridBox(ev, k) {
  const s0 = ev.start.slice(0, 10) < k ? 0 : mins(ev.start);
  const e0 = evEnd(ev).slice(0, 10) > k ? 1440 : Math.max(mins(evEnd(ev)), s0 + 30);
  const s = Math.max(s0, HR0 * 60), e = Math.min(e0, HR1 * 60);
  return s < e ? { s, e } : null;
}
const evMenu = (st, ev) => [
  { label: 'Editare', run: () => openForm(st, ev) },
  { label: 'Ștergere', run: () => delEv(st, ev) },
];
async function detail(st, ev) {
  const s = parseDT(ev.start), e = parseDT(evEnd(ev));
  const when = ev.toataZiua ? 'Toată ziua' : `${hm(s)}–${hm(e)}`;
  const txt = [dayLabel(s), when, ev.loc, ev.note].filter(Boolean).join(' · ');
  const i = await WM.msgbox(ev.titlu, txt, ['Editare', 'Închide'], 'info');
  if (i === 0) openForm(st, ev);
}
const delEv = (st, ev) => delItem(st, 'calendar', 'Calendar', ev, ev.titlu);
const setView = (st, v) => { st.view = v; st.render(); };
function step(st, dir) {
  if (st.view === 'zi') st.cur = addDays(st.cur, dir);
  else if (st.view === 'luna') st.cur = new Date(st.cur.getFullYear(), st.cur.getMonth() + dir, 1);
  else st.cur = addDays(st.cur, 7 * dir);
  st.render();
}
function calTitle(st) {
  const c = st.cur;
  if (st.view === 'zi') return dayLabel(c);
  if (st.view === 'luna') { const s = `${LUNI[c.getMonth()]} ${c.getFullYear()}`; return s[0].toUpperCase() + s.slice(1); }
  if (st.view === 'saptamana') { const mon = addDays(c, -((c.getDay() + 6) % 7)); return `${dShort(mon)} – ${dShort(addDays(mon, 6))}`; }
  return `${dShort(c)} – ${dShort(addDays(c, 59))}`;
}

// Agendă: listă grupată pe zile, pentru următoarele 60 de zile
function viewAgenda(st, body) {
  const today = keyOf(new Date()), items = [];
  for (let i = 0; i < 60; i++) {
    const d = addDays(st.cur, i), k = keyOf(d), evs = eventsOn(st.data, k);
    if (!evs.length) continue;
    items.push({ group: (k === today ? 'Azi · ' : '') + dayLabel(d) });
    for (const ev of evs) items.push({
      icon: 'cal',
      t1: ev.toataZiua ? 'Toată ziua · ' + ev.titlu : hm(parseDT(ev.start)) + ' ' + ev.titlu,
      t2: ev.loc || '',
      onclick: () => { st.sel = ev.id; detail(st, ev); },
      hold: () => { st.sel = ev.id; return evMenu(st, ev); },
    });
  }
  body.append(WM.list(items, { empty: 'Nicio programare în perioada următoare' }));
}

// Zi: grilă orară 7–22, cu blocuri colorate
function viewDay(st, body) {
  const k = keyOf(st.cur), evs = eventsOn(st.data, k);
  for (const ev of evs.filter(x => x.toataZiua)) {
    const el = h('button', { class: 'cal-ad', style: { background: evColor(ev.id) }, onclick: () => { st.sel = ev.id; detail(st, ev); } }, 'Toată ziua · ' + ev.titlu);
    WM.hold(el, (e, p) => WM.ctxMenu(evMenu(st, ev), p));
    body.append(el);
  }
  const boxes = evs.filter(x => !x.toataZiua).map(ev => ({ ev, box: gridBox(ev, k) })).filter(x => x.box).sort((a, b) => a.box.s - b.box.s);
  const ends = [];
  for (const x of boxes) {
    let c = ends.findIndex(e => e <= x.box.s);
    if (c < 0) { c = ends.length; ends.push(x.box.e); } else ends[c] = x.box.e;
    x.col = c;
  }
  const w = 100 / Math.max(1, ends.length);
  const grid = h('div', { class: 'cal-grid' });
  for (let hr = HR0; hr < HR1; hr++) grid.append(h('div', { class: 'cal-hr', style: { top: (hr - HR0) * HH + 'px' } }, h('span', {}, pad(hr))));
  const layer = h('div', { class: 'cal-evs' });
  for (const { ev, col, box } of boxes) {
    const top = (box.s - HR0 * 60) / 60 * HH, height = Math.max((box.e - box.s) / 60 * HH - 2, 16);
    const el = h('div', {
      class: 'cal-ev',
      style: { top: top + 'px', height: height + 'px', left: `calc(${col * w}% + 1px)`, width: `calc(${w}% - 2px)`, background: evColor(ev.id) },
      onclick: () => { st.sel = ev.id; detail(st, ev); },
    }, h('small', {}, `${hm(parseDT(ev.start))}–${hm(parseDT(evEnd(ev)))}`), ev.titlu, ev.loc ? h('small', {}, ev.loc) : null);
    WM.hold(el, (e, p) => WM.ctxMenu(evMenu(st, ev), p));
    layer.append(el);
  }
  grid.append(layer);
  body.append(grid);
}

// Săptămână: 7 coloane înguste, cu blocuri mici
function viewWeek(st, body) {
  const mon = addDays(st.cur, -((st.cur.getDay() + 6) % 7)), today = keyOf(new Date());
  const wk = h('div', { class: 'cal-wk' });
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i), k = keyOf(d);
    const col = h('div', { class: 'cal-wc' },
      h('button', { class: 'cal-wh' + (k === today ? ' today' : ''), onclick: () => { st.view = 'zi'; st.cur = d; st.render(); } }, CAL_D[i], h('b', {}, String(d.getDate()))));
    for (const ev of eventsOn(st.data, k)) {
      const el = h('div', { class: 'cal-we', style: { background: evColor(ev.id) }, onclick: () => { st.sel = ev.id; detail(st, ev); } },
        h('span', {}, ev.toataZiua ? 'Toată' : hm(parseDT(ev.start))), h('span', {}, ev.titlu));
      WM.hold(el, (e, p) => WM.ctxMenu(evMenu(st, ev), p));
      col.append(el);
    }
    wk.append(col);
  }
  body.append(wk);
}

// Lună: grilă 7x6, cu puncte sub zilele cu evenimente
function viewMonth(st, body) {
  const y = st.cur.getFullYear(), m = st.cur.getMonth();
  const first = new Date(y, m, 1), start = addDays(first, -((first.getDay() + 6) % 7));
  const today = keyOf(new Date()), curK = keyOf(st.cur);
  body.append(h('div', { class: 'cal-mh' }, CAL_D.map(d => h('div', {}, d))));
  const g = h('div', { class: 'cal-mg' });
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i), k = keyOf(d), evs = eventsOn(st.data, k);
    const cls = 'cal-md' + (d.getMonth() !== m ? ' out' : '') + (k === today ? ' today' : '') + (k === curK ? ' cur' : '');
    g.append(h('button', { class: cls, onclick: () => { st.view = 'zi'; st.cur = d; st.render(); } },
      h('span', { class: 'n' }, String(d.getDate())),
      h('span', { class: 'dots' }, evs.slice(0, 3).map(ev => h('i', { style: { background: evColor(ev.id) } })))));
  }
  body.append(g);
}

function formCal(st) {
  const b = st.editing || { titlu: '', loc: '', start: keyOf(st.cur) + 'T09:00', sfarsit: keyOf(st.cur) + 'T10:00', toataZiua: false, memento: 15, note: '' };
  const end = evEnd(b);
  const titlu = h('input', { class: 'fld', value: b.titlu, placeholder: 'Titlu' });
  const loc = h('input', { class: 'fld', value: b.loc || '' });
  const dA = h('input', { class: 'fld', type: 'date', value: b.start.slice(0, 10) });
  const dB = h('input', { class: 'fld', type: 'date', value: end.slice(0, 10) });
  const tA = h('input', { class: 'fld', type: 'time', value: b.start.slice(11, 16) });
  const tB = h('input', { class: 'fld', type: 'time', value: end.slice(11, 16) });
  const allD = h('input', { type: 'checkbox' }); allD.checked = !!b.toataZiua;
  const lA = h('label', {}, 'Ora de început', tA), lB = h('label', {}, 'Ora de sfârșit', tB);
  const syncT = () => { lA.classList.toggle('hidden', allD.checked); lB.classList.toggle('hidden', allD.checked); };
  allD.addEventListener('change', syncT); syncT();
  const mem = h('select', { class: 'fld' }, CAL_MEM.map(([v, t]) => h('option', { value: v }, t)));
  mem.value = String(b.memento || 0);
  const note = h('textarea', { class: 'fld' }); note.value = b.note || '';
  st.read = () => {
    const t = titlu.value.trim(), ad = allD.checked;
    if (!t) return { err: 'Introduceți un titlu.' };
    if (!dA.value || !dB.value || (!ad && (!tA.value || !tB.value))) return { err: 'Completați datele și orele.' };
    const start = ad ? dA.value + 'T00:00' : dA.value + 'T' + tA.value;
    const sfarsit = ad ? dB.value + 'T23:59' : dB.value + 'T' + tB.value;
    if (sfarsit < start) return { err: 'Sfârșitul este înainte de început.' };
    return { ev: { titlu: t, loc: loc.value.trim(), start, sfarsit, toataZiua: ad, memento: Number(mem.value), note: note.value.trim() } };
  };
  return h('div', { class: 'body' }, h('div', { class: 'form' },
    h('label', {}, 'Titlu', titlu), h('label', {}, 'Loc', loc),
    h('label', {}, 'Data', dA), h('label', {}, 'Data de sfârșit', dB),
    h('div', { class: 'chk' }, allD, 'Toată ziua'), lA, lB,
    h('label', {}, 'Memento', mem), h('label', {}, 'Note', note)));
}

function calMenu(st) {
  return [
    { label: 'Programare nouă', run: () => openForm(st, null) },
    { label: 'Vizualizare', sub: CAL_VIEWS.map(([v, t]) => ({ label: t, checked: st.view === v, run: () => setView(st, v) })) },
    { label: 'Salt la data…', run: () => jumpDate(st) },
    { label: 'Azi', run: () => { st.cur = sod(new Date()); st.render(); } },
    '-',
    { label: 'Ștergere', run: () => { const ev = selItem(st, 'Calendar', 'Atingeți mai întâi o programare.'); if (ev) delEv(st, ev); } },
  ];
}
async function jumpDate(st) {
  const v = await WM.ask('Salt la data', 'Data (AAAA-LL-ZZ):', keyOf(st.cur));
  if (!v) return;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (!m) return WM.msgbox('Salt la data', 'Format greșit. Folosiți AAAA-LL-ZZ.', ['ok'], 'warn');
  st.cur = new Date(+m[1], +m[2] - 1, +m[3]);
  st.render();
}

function renderCal(st) {
  const win = st.win;
  win.innerHTML = '';
  if (st.mode === 'form') { win.append(formCal(st)); formSoft(st); return; }
  const hd = h('div', { class: 'cal-hd' },
    h('button', { class: 'cal-nb', title: 'Înapoi', onclick: () => step(st, -1) }, '◄'),
    h('button', { class: 'cal-t', title: 'Schimbă vederea', onclick: () => { const i = CAL_VIEWS.findIndex(([v]) => v === st.view); setView(st, CAL_VIEWS[(i + 1) % CAL_VIEWS.length][0]); } }, calTitle(st)),
    h('button', { class: 'cal-nb', title: 'Înainte', onclick: () => step(st, 1) }, '►'),
    h('button', { class: 'cal-nb cal-azi', onclick: () => { st.cur = sod(new Date()); st.render(); } }, 'Azi'));
  const body = h('div', { class: 'body' });
  if (st.view === 'zi') viewDay(st, body);
  else if (st.view === 'saptamana') viewWeek(st, body);
  else if (st.view === 'luna') viewMonth(st, body);
  else viewAgenda(st, body);
  win.append(hd, body);
  WM.soft(st.r, { label: 'Nou', run: () => openForm(st, null) }, { label: 'Meniu', menu: () => calMenu(st) });
}

WM.register({
  id: 'calendar', name: 'Calendar', icon: 'cal', todayOrder: 10,
  build(win, st, r) {
    Object.assign(st, { r, win, view: 'agenda', cur: sod(new Date()), mode: 'list', data: [], editing: null, read: null, sel: null });
    st.render = () => renderCal(st);
    st.save = () => saveForm(st, 'calendar', 'Calendar', 'c');
    st.render();
  },
  show(win, st, arg, r) {
    st.r = r; st.win = win;
    if (arg && arg.view) st.view = arg.view;
    load(st, 'calendar');
  },
  onOk: (win, st) => okFor(st),
  today: async () => {
    const list = await WM.store.get('calendar', []);
    const now = Date.now(), tk = keyOf(new Date()), mk = keyOf(addDays(new Date(), 1));
    const ev = list.filter(x => parseDT(evEnd(x)).getTime() >= now).sort(byStart)[0];
    if (!ev) return { icon: 'cal', t1: 'Nicio programare viitoare', open: () => WM.open('calendar') };
    const sk = ev.start.slice(0, 10);
    const when = sk === tk ? '' : sk === mk ? 'mâine' : dShort(parseDT(ev.start));
    return {
      icon: 'cal',
      t1: (ev.toataZiua ? 'Toată ziua' : hm(parseDT(ev.start))) + ' ' + ev.titlu,
      t2: [ev.loc, when].filter(Boolean).join(' · '),
      open: () => WM.open('calendar'),
    };
  },
});

// Mementouri: verificare la 30 s; fiecare memento se arată o singură dată
async function checkMemento() {
  let list;
  try { list = await WM.store.get('calendar', []); } catch { return; }
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}') || {}; } catch { seen = {}; }
  const now = Date.now(), live = {};
  let changed = false;
  for (const ev of list) {
    if (!ev.memento) continue;
    const start = parseDT(ev.start).getTime();
    const k = ev.id + '|' + ev.start;
    live[k] = true;
    if (now >= start - ev.memento * 60000 && now < start && !seen[k]) {
      seen[k] = true; changed = true;
      const when = ev.toataZiua ? 'Toată ziua' : hm(new Date(start));
      WM.notify('Memento: ' + ev.titlu, when + (ev.loc ? ' · ' + ev.loc : ''), 'cal');
    }
  }
  for (const k of Object.keys(seen)) if (!live[k]) { delete seen[k]; changed = true; }
  if (changed) localStorage.setItem(NOTIF_KEY, JSON.stringify(seen));
}
setInterval(checkMemento, 30000);

// =====================================================================
// SARCINI
// =====================================================================
const SAR_PRI = { mare: 0, 'normală': 1, 'mică': 2 };
const SAR_SORT = [['stare', 'Stare'], ['prioritate', 'Prioritate'], ['termen', 'Termen'], ['titlu', 'Titlu']];
const SAR_FILT = [['toate', 'Toate'], ['active', 'Active'], ['finalizate', 'Finalizate']];
const sPri = t => (SAR_PRI[t.prioritate] ?? 1);
const termenCmp = (a, b) => (!a.termen && !b.termen ? 0 : !a.termen ? 1 : !b.termen ? -1 : a.termen < b.termen ? -1 : a.termen > b.termen ? 1 : 0);
const urgent = (a, b) => sPri(a) - sPri(b) || termenCmp(a, b);
const SAR_CMP = {
  stare: (a, b) => (Number(!!a.gata) - Number(!!b.gata)) || urgent(a, b),
  prioritate: urgent,
  termen: (a, b) => termenCmp(a, b) || sPri(a) - sPri(b),
  titlu: (a, b) => a.titlu.localeCompare(b.titlu, 'ro'),
};
const fmtTermen = s => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}` : '');

async function toggleSar(st, t) {
  t.gata = !t.gata;
  if (await save('sarcini', st.data, 'Sarcini')) st.render();
}
async function addSar(st, titlu) {
  st.data.push({ id: ID('s'), titlu, prioritate: 'normală', termen: '', gata: false, categorie: '', note: '' });
  st.focusQuick = true;
  if (await save('sarcini', st.data, 'Sarcini')) st.render();
}
const delSar = (st, t) => delItem(st, 'sarcini', 'Sarcini', t, t.titlu);
const sarItems = (st, t) => [
  { label: 'Editare', run: () => openForm(st, t) },
  { label: t.gata ? 'Marcare activă' : 'Marcare finalizată', run: () => toggleSar(st, t) },
  '-',
  { label: 'Ștergere', run: () => delSar(st, t) },
];
async function clearDone(st) {
  const n = st.data.filter(t => t.gata).length;
  if (!n) return WM.bubble('Sarcini', 'Nu există sarcini finalizate.', { icon: 'info', timeout: 3000 });
  if (await WM.msgbox('Sarcini', `Ștergeți ${n} sarcini finalizate?`, ['Da', 'Nu'], 'question') !== 0) return;
  st.data = st.data.filter(t => !t.gata);
  if (await save('sarcini', st.data, 'Sarcini')) st.render();
}
function sarMenu(st) {
  return [
    { label: 'Sortare după', sub: SAR_SORT.map(([v, t]) => ({ label: t, checked: st.sort === v, run: () => { st.sort = v; st.render(); } })) },
    { label: 'Filtru', sub: SAR_FILT.map(([v, t]) => ({ label: t, checked: st.filter === v, run: () => { st.filter = v; st.render(); } })) },
    { label: 'Editare', run: () => { const t = selItem(st, 'Sarcini', 'Atingeți mai întâi o sarcină.'); if (t) openForm(st, t); } },
    { label: 'Ștergere', run: () => { const t = selItem(st, 'Sarcini', 'Atingeți mai întâi o sarcină.'); if (t) delSar(st, t); } },
    '-',
    { label: 'Ștergere sarcini finalizate', run: () => clearDone(st) },
  ];
}

function sarRow(st, t) {
  const late = !!t.termen && !t.gata && t.termen < keyOf(new Date());
  const cb = h('input', { type: 'checkbox', class: 'sar-cb', onclick: e => { e.stopPropagation(); toggleSar(st, t); } });
  cb.checked = !!t.gata;
  const row = h('div', { class: 'sar-row' + (st.sel === t.id ? ' sel' : ''), onclick: () => { st.sel = t.id; openForm(st, t); } },
    cb,
    h('div', { class: 'tx' },
      h('div', { class: 't1' }, t.prioritate === 'mare' ? h('span', { class: 'sar-pri' }, '! ') : null, h('span', { class: t.gata ? 'done' : '' }, t.titlu)),
      t.categorie ? h('div', { class: 't2' }, t.categorie) : null),
    t.termen ? h('span', { class: 'r' + (late ? ' late' : '') }, fmtTermen(t.termen)) : null);
  WM.hold(row, (e, p) => { st.sel = t.id; WM.ctxMenu(sarItems(st, t), p); });
  return row;
}

function formSar(st) {
  const b = st.editing || { titlu: '', prioritate: 'normală', termen: '', gata: false, categorie: '', note: '' };
  const titlu = h('input', { class: 'fld', value: b.titlu });
  const prSel = h('select', { class: 'fld' }, [['mare', 'Mare'], ['normală', 'Normală'], ['mică', 'Mică']].map(([v, t]) => h('option', { value: v }, t)));
  prSel.value = b.prioritate || 'normală';
  const term = h('input', { class: 'fld', type: 'date', value: b.termen || '' });
  const cat = h('input', { class: 'fld', value: b.categorie || '' });
  const gata = h('input', { type: 'checkbox' }); gata.checked = !!b.gata;
  const note = h('textarea', { class: 'fld' }); note.value = b.note || '';
  st.read = () => {
    const t = titlu.value.trim();
    if (!t) return { err: 'Introduceți titlul sarcinii.' };
    return { ev: { titlu: t, prioritate: prSel.value, termen: term.value, categorie: cat.value.trim(), gata: gata.checked, note: note.value.trim() } };
  };
  return h('div', { class: 'body' }, h('div', { class: 'form' },
    h('label', {}, 'Titlu', titlu), h('label', {}, 'Prioritate', prSel), h('label', {}, 'Termen', term),
    h('label', {}, 'Categorie', cat), h('div', { class: 'chk' }, gata, 'Finalizată'), h('label', {}, 'Note', note)));
}

function renderSar(st) {
  const win = st.win;
  win.innerHTML = '';
  if (st.mode === 'form') { win.append(formSar(st)); formSoft(st); return; }
  const vis = st.data
    .filter(t => st.filter === 'toate' || (st.filter === 'active' ? !t.gata : !!t.gata))
    .sort(SAR_CMP[st.sort]);
  const active = st.data.filter(t => !t.gata).length;
  const quick = h('input', { class: 'fld sar-quick', placeholder: 'Atingeți aici pentru a adăuga o sarcină' });
  quick.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const t = quick.value.trim();
    if (!t) return;
    quick.value = '';
    addSar(st, t);
  });
  const rows = h('div', { class: 'lv' }, vis.map(t => sarRow(st, t)),
    !vis.length ? h('div', { class: 'empty' }, st.data.length ? 'Nicio sarcină în această vedere' : 'Nicio sarcină') : null);
  win.append(WM.hdr('Sarcini', `${active} active`), h('div', { class: 'body' }, quick, rows));
  if (st.focusQuick) { st.focusQuick = false; quick.focus(); }
  WM.soft(st.r, { label: 'Nou', run: () => openForm(st, null) }, { label: 'Meniu', menu: () => sarMenu(st) });
}

WM.register({
  id: 'sarcini', name: 'Sarcini', icon: 'tasks', todayOrder: 20,
  build(win, st, r) {
    Object.assign(st, { r, win, mode: 'list', data: [], editing: null, read: null, sel: null, sort: 'stare', filter: 'toate', focusQuick: false });
    st.render = () => renderSar(st);
    st.save = () => saveForm(st, 'sarcini', 'Sarcini', 's');
    st.render();
  },
  show(win, st, arg, r) { st.r = r; st.win = win; load(st, 'sarcini'); },
  onOk: (win, st) => okFor(st),
  today: async () => {
    const list = (await WM.store.get('sarcini', [])).filter(t => !t.gata);
    const n = list.length, top = [...list].sort(urgent)[0];
    return {
      icon: 'tasks',
      t1: n === 1 ? '1 sarcină activă' : `${n} sarcini active`,
      t2: top ? top.titlu + (top.termen ? ' · ' + fmtTermen(top.termen) : '') : 'Nicio sarcină',
      open: () => WM.open('sarcini'),
    };
  },
});

// =====================================================================
// CONTACTE
// =====================================================================
const CON_COLS = ['#3b82e0', '#55b13a', '#f08a24', '#e0463a', '#9467d6', '#2fb8a0', '#6b7480'];
const conColor = id => colorFrom(id, CON_COLS);
const fullName = c => [c.prenume, c.nume].filter(Boolean).join(' ') || '(fără nume)';
const sortName = c => [c.nume, c.prenume].filter(Boolean).join(' ') || '(fără nume)';
const letterOf = c => {
  const L = (sortName(c).normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0] || '#').toUpperCase();
  return /[A-Z]/.test(L) ? L : '#';
};
const conCmp = (a, b) => (letterOf(a) === '#') - (letterOf(b) === '#') || sortName(a).localeCompare(sortName(b), 'ro');
const tipOf = c => (c.mobil ? 'm' : c.telefon ? 't' : c.email ? 'e' : '');
const initials = c => ((c.prenume || c.nume || '?')[0] + (c.prenume && c.nume ? c.nume[0] : '')).toUpperCase();
const fmtZi = s => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '');

function cardCon(c) {
  const rows = [['Telefon', c.telefon, 'tel'], ['Mobil', c.mobil, 'tel'], ['E-mail', c.email, 'mail'], ['Companie', c.companie],
    ['Adresă', c.adresa], ['Zi de naștere', fmtZi(c.zi_nastere)], ['Note', c.note]].filter(x => x[1]);
  return h('div', { class: 'body' },
    h('div', { class: 'con-head' },
      h('div', { class: 'con-av big', style: { background: conColor(c.id) } }, initials(c)),
      h('div', {}, h('b', {}, fullName(c)), c.companie ? h('div', { class: 't2' }, c.companie) : null)),
    rows.map(([k, v, kind]) => h('div', { class: 'con-kv' }, h('span', { class: 'k' }, k),
      h('span', { class: 'v' }, kind === 'tel' ? h('a', { href: 'tel:' + v.replace(/\s+/g, '') }, v)
        : kind === 'mail' ? h('a', { href: 'mailto:' + v }, v) : v))));
}

function formCon(st) {
  const b = st.editing || {};
  const FL = [['prenume', 'Prenume'], ['nume', 'Nume'], ['telefon', 'Telefon'], ['mobil', 'Mobil'], ['email', 'E-mail'],
    ['companie', 'Companie'], ['adresa', 'Adresă'], ['zi_nastere', 'Zi de naștere', 'date']];
  const inp = {};
  const labels = FL.map(([k, lab, type]) => {
    inp[k] = h('input', { class: 'fld', type: type || 'text', value: b[k] || '' });
    return h('label', {}, lab, inp[k]);
  });
  const note = h('textarea', { class: 'fld' }); note.value = b.note || '';
  st.read = () => {
    const ev = { note: note.value.trim() };
    for (const [k] of FL) ev[k] = inp[k].value.trim();
    if (!ev.nume && !ev.prenume) return { err: 'Introduceți cel puțin numele sau prenumele.' };
    return { ev };
  };
  return h('div', { class: 'body' }, h('div', { class: 'form' }, labels, h('label', {}, 'Note', note)));
}

function sendText(c) {
  const txt = [fullName(c), c.telefon && 'Tel: ' + c.telefon, c.mobil && 'Mobil: ' + c.mobil, c.email && 'E-mail: ' + c.email, c.companie, c.adresa]
    .filter(Boolean).join('\n');
  const fail = () => WM.msgbox('Trimitere ca text', txt, ['ok'], 'info');
  if (!navigator.clipboard) return fail();
  navigator.clipboard.writeText(txt).then(
    () => WM.bubble('Trimitere ca text', 'Datele contactului sunt în clipboard.', { icon: 'comm', timeout: 3000 }), fail);
}

// vCard: export și import (generat și citit în browser)
const vEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const vUnesc = s => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
function toVcard(c) {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(c.nume)};${vEsc(c.prenume)};;;`, `FN:${vEsc([c.prenume, c.nume].filter(Boolean).join(' '))}`];
  if (c.telefon) L.push(`TEL;TYPE=VOICE:${c.telefon}`);
  if (c.mobil) L.push(`TEL;TYPE=CELL:${c.mobil}`);
  if (c.email) L.push(`EMAIL:${c.email}`);
  if (c.companie) L.push(`ORG:${vEsc(c.companie)}`);
  if (c.adresa) L.push(`ADR;TYPE=HOME:;;${vEsc(c.adresa)};;;;`);
  if (c.zi_nastere) L.push(`BDAY:${c.zi_nastere}`);
  if (c.note) L.push(`NOTE:${vEsc(c.note)}`);
  L.push('END:VCARD');
  return L.join('\r\n');
}
function parseVcf(text) {
  const raw = String(text).replace(/\r/g, '').split('\n');
  const lines = [];
  for (const ln of raw) {
    if (/^[ \t]/.test(ln) && lines.length) lines[lines.length - 1] += ln.slice(1);
    else lines.push(ln);
  }
  const out = [];
  let c = null;
  for (const ln of lines) {
    const i = ln.indexOf(':');
    if (i < 0) continue;
    const key = ln.slice(0, i).toUpperCase(), val = ln.slice(i + 1);
    const name = key.split(';')[0], params = key.slice(name.length);
    if (name === 'BEGIN') { c = { prenume: '', nume: '', telefon: '', mobil: '', email: '', companie: '', adresa: '', zi_nastere: '', note: '', fn: '' }; continue; }
    if (!c) continue;
    if (name === 'END') {
      if (!c.nume && !c.prenume && c.fn) { const p = c.fn.split(' '); c.prenume = p.shift() || ''; c.nume = p.join(' '); }
      if (c.nume || c.prenume) { delete c.fn; out.push(c); }
      c = null;
    } else if (name === 'N') { const p = val.split(';'); c.nume = vUnesc(p[0]); c.prenume = vUnesc(p[1]); }
    else if (name === 'FN') c.fn = vUnesc(val);
    else if (name === 'TEL') {
      const v = val.trim();
      if (/CELL|MOBILE/.test(params)) { if (!c.mobil) c.mobil = v; }
      else if (!c.telefon) c.telefon = v;
    }
    else if (name === 'EMAIL') { if (!c.email) c.email = val.trim(); }
    else if (name === 'ORG') c.companie = vUnesc(val.split(';')[0]);
    else if (name === 'ADR') c.adresa = val.split(';').slice(2, 7).map(vUnesc).filter(Boolean).join(', ');
    else if (name === 'BDAY') {
      const v = val.trim();
      c.zi_nastere = /^\d{8}$/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '';
    }
    else if (name === 'NOTE') c.note = vUnesc(val);
  }
  return out;
}
function exportVcf(st) {
  if (!st.data.length) return WM.msgbox('Contacte', 'Nu există contacte de exportat.', ['ok'], 'info');
  const url = URL.createObjectURL(new Blob([st.data.map(toVcard).join('\r\n') + '\r\n'], { type: 'text/vcard' }));
  const a = h('a', { href: url, download: 'contacte.vcf', style: { display: 'none' } });
  document.body.append(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1500);
  WM.bubble('Export', `${st.data.length} contacte în contacte.vcf`, { icon: 'download', timeout: 4000 });
}
async function importVcf(st) {
  const files = await WM.pickFiles({ accept: '.vcf', multiple: false });
  if (!files || !files.length) return;
  let added;
  try { added = parseVcf(await files[0].text()); }
  catch { return WM.msgbox('Import', 'Fișierul nu poate fi citit.', ['ok'], 'warn'); }
  if (!added.length) return WM.msgbox('Import', 'Nu am găsit contacte în fișier.', ['ok'], 'warn');
  st.data = [...st.data, ...added.map(c => ({ id: ID('k'), ...c }))];
  if (!(await save('contacte', st.data, 'Contacte'))) return;
  WM.bubble('Import', `${added.length} contacte importate.`, { icon: 'download', timeout: 4000 });
  goList(st);
}

async function delCon(st, c) {
  if (await WM.msgbox('Contacte', `Ștergeți „${fullName(c)}”?`, ['Da', 'Nu'], 'question') !== 0) return;
  st.data = st.data.filter(x => x.id !== c.id);
  if (st.sel === c.id) st.sel = null;
  if (st.mode === 'card' && st.cardId === c.id) st.mode = 'list';
  if (await save('contacte', st.data, 'Contacte')) st.render();
}
function conMenu(st) {
  const cur = () => st.data.find(x => x.id === (st.mode === 'card' ? st.cardId : st.sel));
  const need = () => {
    const c = cur();
    if (!c) WM.bubble('Contacte', 'Atingeți mai întâi un contact.', { icon: 'info', timeout: 3000 });
    return c;
  };
  return [
    { label: 'Editare', run: () => { const c = need(); if (c) openForm(st, c); } },
    { label: 'Ștergere', run: () => { const c = need(); if (c) delCon(st, c); } },
    { label: 'Trimitere ca text', run: () => { const c = need(); if (c) sendText(c); } },
    '-',
    { label: 'Import/export', sub: [
      { label: 'Exportă (.vcf)', run: () => exportVcf(st) },
      { label: 'Importă (.vcf)…', run: () => importVcf(st) },
    ] },
  ];
}

// lista alfabetică, cu bara de litere și căutare rapidă
function fillCon(st) {
  const q = (st.q || '').trim().toLowerCase();
  const vis = st.data
    .filter(c => !q || [fullName(c), c.telefon, c.mobil, c.email, c.companie].filter(Boolean).join(' ').toLowerCase().includes(q))
    .sort(conCmp);
  const items = [];
  let last = '';
  for (const c of vis) {
    const L = letterOf(c);
    if (L !== last) { items.push({ group: L }); last = L; }
    items.push({
      icon: 'contacts', t1: sortName(c), r: tipOf(c),
      onclick: () => { st.sel = c.id; st.cardId = c.id; st.mode = 'card'; st.render(); },
      hold: () => { st.sel = c.id; return conMenu(st); },
    });
  }
  const list = WM.list(items, { empty: q ? 'Niciun rezultat' : 'Niciun contact' });
  const body = h('div', { class: 'body' }, list);
  const present = {};
  list.querySelectorAll('.group').forEach(g => { present[g.textContent] = true; });
  const letters = h('div', { class: 'con-letters' }, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(L => h('button', {
    class: present[L] ? '' : 'dis',
    onclick: () => {
      const g = [...list.querySelectorAll('.group')].find(x => x.textContent >= L);
      if (g) body.scrollTop = g.offsetTop - body.offsetTop;
    },
  }, L)));
  st.mid.innerHTML = '';
  st.mid.append(letters, body);
}

function renderCon(st) {
  const win = st.win, r = st.r;
  win.innerHTML = '';
  if (st.mode === 'form') { win.append(formCon(st)); formSoft(st); return; }
  if (st.mode === 'card') {
    const c = st.data.find(x => x.id === st.cardId);
    if (c) {
      win.append(cardCon(c));
      WM.soft(r, { label: 'Editare', run: () => openForm(st, c) }, { label: 'Meniu', menu: () => conMenu(st) });
      return;
    }
    st.mode = 'list';
  }
  const search = h('input', { class: 'fld con-search', placeholder: 'Caută…', value: st.q || '' });
  search.addEventListener('input', () => { st.q = search.value; fillCon(st); });
  st.mid = h('div', { class: 'con-mid' });
  win.append(search, st.mid);
  fillCon(st);
  WM.soft(r, { label: 'Nou', run: () => openForm(st, null) }, { label: 'Meniu', menu: () => conMenu(st) });
}

WM.register({
  id: 'contacte', name: 'Contacte', icon: 'contacts', todayOrder: 15,
  build(win, st, r) {
    Object.assign(st, { r, win, mode: 'list', data: [], editing: null, read: null, sel: null, cardId: null, q: '' });
    st.render = () => renderCon(st);
    st.save = () => saveForm(st, 'contacte', 'Contacte', 'k');
    st.render();
  },
  show(win, st, arg, r) { st.r = r; st.win = win; load(st, 'contacte'); },
  onOk: (win, st) => okFor(st),
  today: async () => {
    const md = keyOf(new Date()).slice(5);
    const names = (await WM.store.get('contacte', []))
      .filter(c => (c.zi_nastere || '').slice(5) === md)
      .map(c => c.prenume || c.nume)
      .filter(Boolean);
    if (!names.length) return null;
    return { icon: 'contacts', t1: `La mulți ani, ${names.join(' și ')}!`, t2: 'Zi de naștere', open: () => WM.open('contacte') };
  },
});

})();
