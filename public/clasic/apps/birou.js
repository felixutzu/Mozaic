(function () {
'use strict';
// Mozaic Clasic — aplicații de birou: Notițe, Calculator, Ceas și alarme.
// Totul e înfășurat într-o funcție ca să nu intre în conflict cu declarațiile globale ale nucleului.
// Vezi /app/CLASIC.md pentru contract.

const { h } = WM;
const enc = encodeURIComponent;

const CSS = `
.nt-ed { flex: 1; min-height: 0; display: flex; padding: 2px; background: #fff; }
textarea.nt-ta.fld { flex: 1; height: auto; min-height: 0; width: 100%; resize: none; border: 1px solid #7f9db9; padding: 3px 4px; font-size: 12px; line-height: 1.4; background: #fff; }
.calc-w { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 3px; padding: 3px 4px; background: #ece9d8; overflow: hidden; }
.calc-d { flex: none; height: 40px; box-sizing: border-box; background: #cfe8b8; border: 1px solid #5d6b4c; box-shadow: inset 1px 2px 3px rgba(0,0,0,.3); padding: 1px 5px; display: flex; flex-direction: column; justify-content: space-between; color: #17260c; font-family: "Courier New", Courier, monospace; }
.calc-m { display: flex; justify-content: space-between; font-size: 10px; line-height: 11px; height: 11px; color: #2d4a1c; }
.calc-v { text-align: right; font-weight: bold; font-size: 26px; line-height: 24px; height: 24px; overflow: hidden; white-space: nowrap; }
.calc-g { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }
.calc-b.btn { height: 33px; min-height: 33px; padding: 0; font-size: 14px; display: grid; place-items: center; }
.calc-b.fn { font-size: 10px; font-weight: bold; color: #1d4ea8; }
.calc-b.op { font-weight: bold; font-size: 16px; }
.cl-w { padding: 4px 6px; display: flex; flex-direction: column; gap: 2px; }
.cl-big { text-align: center; font-size: 36px; line-height: 40px; letter-spacing: -1px; padding-top: 2px; }
.cl-big small { font-size: 14px; color: #555; letter-spacing: 0; }
.cl-face { display: block; width: 116px; height: 116px; margin: 4px auto 2px; }
.cl-face svg { width: 100%; height: 100%; }
.cl-date { text-align: center; font-weight: bold; }
.cl-tz { text-align: center; color: #555; font-size: 10px; }
.ca-row { border-bottom: 1px solid #d6d6d6; padding: 4px 6px; display: grid; gap: 3px; }
.ca-top { display: flex; align-items: center; gap: 4px; }
.ca-top input[type=checkbox] { width: 14px; height: 14px; accent-color: var(--sel); flex: none; }
.ca-top .ca-nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fld.ca-sel { width: 46px; height: 22px; padding: 0 2px; flex: none; }
.ca-days { display: flex; gap: 2px; }
.ca-d { width: 26px; height: 22px; padding: 0; border: 1px solid #7f9db9; border-radius: 2px; background: linear-gradient(180deg, #fff, #e3e3db); font-size: 10px; color: #333; }
.ca-d.on { background: linear-gradient(180deg, #8fb4f0, #2b62c4); color: #fff; border-color: #0b2f7a; font-weight: bold; }
.fld.ca-lbl { height: 22px; }
.ca-note { padding: 6px; }
`;

function injectCss() {
  if (!document.getElementById('birou-css')) document.head.append(h('style', { id: 'birou-css' }, CSS));
}

// =====================================================================
// NOTIȚE
// =====================================================================
const NDIR = '/Notițe';
const npath = n => NDIR + '/' + n;
const stripTxt = n => n.replace(/\.txt$/i, '');
const firstLine = t => { const l = String(t || '').split('\n').map(s => s.trim()).find(Boolean); return l ? l.slice(0, 60) : ''; };

const NS = {
  mode: 'list',            // 'list' | 'edit'
  items: [], sel: null,    // notițele din listă; ultima atinsă (pentru Redenumire/Ștergere)
  sort: WM.prefs['notite.sort'] === 'nume' ? 'nume' : 'data',
  path: null, name: null,  // notița deschisă în editor
  base: '',                // conținutul la deschidere sau la ultima „Salvare”
  dirty: false, timer: 0,
  r: null, listEl: null, edEl: null, ta: null,
};
const readCache = new Map();

// citește textul unei notițe (cu cache după dată, ca să nu descarce tot la fiecare listare)
function readNote(p, mtime) {
  const k = p + '|' + mtime;
  if (!readCache.has(k)) {
    if (readCache.size > 300) readCache.clear();
    readCache.set(k, fetch(WM.fileUrl(p), { cache: 'no-store' }).then(r => (r.ok ? r.text() : '')).catch(() => ''));
  }
  return readCache.get(k);
}
async function readNoteFresh(p) {
  try { const r = await fetch(WM.fileUrl(p), { cache: 'no-store' }); return r.ok ? await r.text() : ''; }
  catch { return ''; }
}

async function listNotes() {
  let r;
  try { r = await WM.api('/ls?path=' + enc(NDIR)); }
  catch { await WM.api('/mkdir', { json: { path: NDIR } }); r = await WM.api('/ls?path=' + enc(NDIR)); }
  const files = (r.items || []).filter(f => !f.dir && /\.txt$/i.test(f.name));
  return Promise.all(files.map(async f => {
    const text = await readNote(npath(f.name), f.mtime);
    return { name: f.name, path: npath(f.name), size: f.size, mtime: f.mtime, first: firstLine(text) || stripTxt(f.name) };
  }));
}

function sortNotes(items) {
  return [...items].sort(NS.sort === 'nume' ? (a, b) => a.name.localeCompare(b.name, 'ro') : (a, b) => b.mtime - a.mtime);
}

async function reloadList() {
  if (NS.mode !== 'list' || !NS.listEl) return;
  let items;
  try { items = sortNotes(await listNotes()); }
  catch (e) { NS.listEl.replaceChildren(h('div', { class: 'empty' }, 'Notițele nu pot fi citite: ' + e.message)); return; }
  NS.items = items;
  const rows = items.map(n => ({
    icon: 'note',
    t1: n.first,
    r: h('div', { style: { textAlign: 'right', lineHeight: '1.2' } }, WM.shortDate(n.mtime), h('br'), WM.size(n.size)),
    onclick: () => { NS.sel = n; openNote(n); },
    hold: () => { NS.sel = n; return noteMenu(n); },
  }));
  const ul = WM.list(rows, { empty: 'Nu ai nicio notiță. Apasă „Nou”.' });
  NS.listEl.replaceChildren(ul);
  if (NS.sel) {
    const i = items.findIndex(x => x.path === NS.sel.path);
    if (i >= 0) ul.querySelectorAll('.row')[i]?.classList.add('sel');
  }
}

function noteMenu(n) {
  return [
    { label: 'Redenumire', run: () => renameNote(n) },
    { label: 'Ștergere', run: () => deleteNote(n) },
  ];
}

function listMenu() {
  return [
    { label: 'Sortare după nume', checked: NS.sort === 'nume', run: () => setSort('nume') },
    { label: 'Sortare după dată', checked: NS.sort === 'data', run: () => setSort('data') },
    '-',
    { label: 'Redenumire', disabled: !NS.sel, run: () => NS.sel && renameNote(NS.sel) },
    { label: 'Ștergere', disabled: !NS.sel, run: () => NS.sel && deleteNote(NS.sel) },
  ];
}

function setSort(s) {
  NS.sort = s;
  WM.prefs['notite.sort'] = s;
  WM.savePrefs();
  reloadList();
}

function edMenu() {
  return [
    { label: 'Salvare', run: edSave },
    { label: 'Inserare dată/oră', run: insertStamp },
    '-',
    { label: 'Ștergere notiță', run: () => deleteNote({ path: NS.path, name: NS.name }) },
    { label: 'Anulare modificări', run: undoEdits },
  ];
}

function applyScreen() {
  const ed = NS.mode === 'edit';
  NS.listEl.classList.toggle('hidden', ed);
  NS.edEl.classList.toggle('hidden', !ed);
  if (ed) {
    WM.setTitle(NS.r, stripTxt(NS.name || 'Notiță'));
    WM.soft(NS.r, { label: 'Salvare', run: edSave }, { label: 'Meniu', menu: edMenu });
  } else {
    WM.setTitle(NS.r, 'Notițe');
    WM.soft(NS.r, { label: 'Nou', run: newNote }, { label: 'Meniu', menu: listMenu });
  }
}

function onType() {
  NS.dirty = true;
  clearTimeout(NS.timer);
  NS.timer = setTimeout(saveNote, 1500);   // autosalvare la 1,5 s după ultima tastă
}

// salvează modificările notiței deschise; întoarce true dacă totul e în regulă
async function saveNote() {
  clearTimeout(NS.timer); NS.timer = 0;
  if (!NS.path || !NS.dirty) return true;
  const path = NS.path, text = NS.ta.value;
  try {
    await WM.api('/file?path=' + enc(path), { method: 'PUT', body: text });
    if (NS.path === path) NS.dirty = NS.ta.value !== text;
    return true;
  } catch (e) {
    WM.msgbox('Notițe', 'Notița nu s-a putut salva: ' + e.message, ['ok'], 'warn');
    return false;
  }
}

async function edSave() {
  if (await saveNote()) {
    NS.base = NS.ta.value;
    WM.bubble('Notițe', 'Notița a fost salvată.', { icon: 'note', timeout: 1500 });
  }
}

function insertStamp() {
  const d = new Date();
  const s = `${WM.pad(d.getDate())}.${WM.pad(d.getMonth() + 1)}.${d.getFullYear()} ${WM.hm(d)}`;
  const ta = NS.ta;
  ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end');
  onType();
}

// revine la conținutul salvat ultima dată (la deschidere sau la „Salvare”)
function undoEdits() {
  clearTimeout(NS.timer); NS.timer = 0;
  NS.ta.value = NS.base;
  NS.dirty = true;
  saveNote();
}

async function openNote(n) {
  await saveNote();
  NS.path = n.path;
  NS.name = n.name;
  const text = await readNoteFresh(n.path);
  NS.base = text;
  NS.ta.value = text;
  NS.ta.scrollTop = 0;
  NS.dirty = false;
  NS.mode = 'edit';
  applyScreen();
}

async function goList() {
  await saveNote();
  NS.mode = 'list';
  NS.path = null;
  applyScreen();
  reloadList();
}

async function newNote() {
  await saveNote();
  const names = new Set(NS.items.map(x => x.name.toLowerCase()));
  let name = 'Notiță nouă.txt', k = 2;
  while (names.has(name.toLowerCase())) name = `Notiță nouă ${k++}.txt`;
  try { await WM.api('/file?path=' + enc(npath(name)), { method: 'PUT', body: '' }); }
  catch (e) { WM.msgbox('Notițe', 'Notița nu s-a putut crea: ' + e.message, ['ok'], 'warn'); return; }
  await openNote({ path: npath(name), name });
}

async function renameNote(n) {
  const v = await WM.ask('Redenumire', 'Nume nou:', stripTxt(n.name));
  if (!v) return;
  const base = v.replace(/[\/\\]/g, '-').replace(/\.txt$/i, '').trim();
  if (!base) return;
  const nn = base + '.txt';
  if (nn === n.name) return;
  if (NS.items.some(x => x.name.toLowerCase() === nn.toLowerCase())) {
    WM.msgbox('Redenumire', 'Există deja o notiță cu acest nume.', ['ok'], 'warn');
    return;
  }
  try { await WM.api('/rename', { json: { from: n.path, to: npath(nn) } }); }
  catch (e) { WM.msgbox('Redenumire', 'Nu s-a putut redenumi: ' + e.message, ['ok'], 'warn'); return; }
  if (NS.sel && NS.sel.path === n.path) NS.sel = null;
  if (NS.path === n.path) { NS.path = npath(nn); NS.name = nn; WM.setTitle(NS.r, stripTxt(nn)); }
  reloadList();
}

async function deleteNote(n) {
  const i = await WM.msgbox('Ștergere', `Ștergi notița „${stripTxt(n.name)}”?`, ['Da', 'Nu'], 'question');
  if (i !== 0) return;
  if (NS.path === n.path) { clearTimeout(NS.timer); NS.timer = 0; NS.dirty = false; NS.path = null; NS.mode = 'list'; }
  try { await WM.api('/delete', { json: { path: n.path } }); }
  catch (e) { WM.msgbox('Ștergere', 'Nu s-a putut șterge: ' + e.message, ['ok'], 'warn'); }
  if (NS.sel && NS.sel.path === n.path) NS.sel = null;
  applyScreen();
  reloadList();
}

WM.register({
  id: 'notite',
  name: 'Notițe',
  icon: 'note',
  build(win, st, r) {
    injectCss();
    NS.r = r;
    NS.listEl = h('div', { class: 'body' });
    NS.ta = h('textarea', { class: 'fld nt-ta', spellcheck: 'true', autocapitalize: 'sentences', oninput: onType });
    NS.edEl = h('div', { class: 'nt-ed hidden' }, NS.ta);
    win.append(NS.listEl, NS.edEl);
    applyScreen();
  },
  show(win, st, arg) {
    if (arg && arg.path) { openNote(arg); return; }
    if (NS.mode === 'list') reloadList();
  },
  hide() { saveNote(); },
  onOk() { if (NS.mode === 'edit') goList(); else WM.close(); },
  today: async () => {
    const items = await listNotes();
    const newest = items.reduce((a, b) => (!a || b.mtime > a.mtime ? b : a), null);
    return {
      icon: 'note',
      t1: items.length === 1 ? '1 notiță' : `${items.length} notițe`,
      t2: newest ? newest.first : 'Nicio notiță',
      open: () => WM.open('notite'),
    };
  },
  todayOrder: 40,
});

// =====================================================================
// CALCULATOR
// =====================================================================
const CS = { cur: '0', acc: null, op: null, fresh: true, lastOp: null, lastB: null, mem: 0, win: null, disp: null, memEl: null, histEl: null };
const OPSYM = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const CKEYS = [
  ['MC', 'MR', 'M+', 'M-'],
  ['C', 'CE', '⌫', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['±', '0', ',', '='],
];

const cnum = s => parseFloat(String(s).replace(',', '.'));
const cval = () => { const n = cnum(CS.cur); return isNaN(n) ? 0 : n; };
function cfmt(n) {
  if (!isFinite(n)) return 'Eroare';
  if (n !== 0 && (Math.abs(n) >= 1e12 || Math.abs(n) < 1e-9)) return n.toExponential(5).replace('.', ',');
  return String(Number(n.toPrecision(12))).replace('.', ',');
}
function cerr() { CS.cur = 'Eroare'; CS.acc = null; CS.op = null; CS.lastOp = null; CS.fresh = true; }
function csettle(r) {
  if (!isFinite(r)) { cerr(); return false; }
  CS.acc = Number(r.toPrecision(12));
  CS.cur = cfmt(CS.acc);
  CS.fresh = true;
  return true;
}
function capply(a, op, b) {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
  }
  return b;
}
function cdigit(d) {
  if (CS.fresh || CS.cur === 'Eroare') { CS.cur = d; CS.fresh = false; return; }
  if (CS.cur === '0') { CS.cur = d; return; }
  if (CS.cur.replace(/\D/g, '').length < 12) CS.cur += d;
}
function cdec() {
  if (CS.fresh || CS.cur === 'Eroare') { CS.cur = '0,'; CS.fresh = false; return; }
  if (!CS.cur.includes(',')) CS.cur += ',';
}
// operator: dacă există unul în așteptare și s-a introdus un operand, îl calculează întâi
function cop(o) {
  if (CS.op && !CS.fresh) { if (!csettle(capply(CS.acc, CS.op, cval()))) return; }
  else if (!CS.op) CS.acc = cval();
  CS.op = o;
  CS.fresh = true;
  CS.lastOp = null;
}
// egal; a doua oară repetă ultima operație
function cequals() {
  if (CS.op) {
    const a = CS.acc, op = CS.op, b = cval();
    CS.lastOp = op; CS.lastB = b; CS.op = null;
    csettle(capply(a, op, b));
  } else if (CS.lastOp) {
    csettle(capply(cval(), CS.lastOp, CS.lastB));
  }
}
function cneg() {
  if (CS.cur === 'Eroare' || CS.cur === '0') return;
  CS.cur = CS.cur.startsWith('-') ? CS.cur.slice(1) : '-' + CS.cur;
}
function cback() {
  if (CS.fresh || CS.cur === 'Eroare') return;
  let s = CS.cur.slice(0, -1);
  if (s === '' || s === '-') s = '0';
  CS.cur = s;
}
function cclear() { CS.cur = '0'; CS.acc = null; CS.op = null; CS.fresh = true; CS.lastOp = null; }
function cce() { CS.cur = '0'; CS.fresh = true; }

const CMEM = {
  MC() { CS.mem = 0; },
  MR() { CS.cur = cfmt(CS.mem); CS.fresh = true; },
  'M+'() { CS.mem = Number((CS.mem + cval()).toPrecision(12)); },
  'M-'() { CS.mem = Number((CS.mem - cval()).toPrecision(12)); },
};

function cpress(k) {
  if (Object.prototype.hasOwnProperty.call(CMEM, k)) CMEM[k]();
  else if (k === 'C') cclear();
  else if (k === 'CE') cce();
  else if (k === '⌫') cback();
  else if (k === '±') cneg();
  else if (k === ',') cdec();
  else if (k === '=') cequals();
  else if (k === '÷') cop('/');
  else if (k === '×') cop('*');
  else if (k === '−') cop('-');
  else if (k === '+') cop('+');
  else if (/^\d$/.test(k)) cdigit(k);
  crender();
}

function crender() {
  if (!CS.disp) return;
  CS.disp.textContent = CS.cur;
  CS.disp.style.fontSize = (CS.cur.length > 11 ? 16 : CS.cur.length > 8 ? 20 : 26) + 'px';
  CS.memEl.textContent = CS.mem !== 0 ? 'M ' + cfmt(CS.mem) : '';
  CS.histEl.textContent = CS.op ? cfmt(CS.acc) + ' ' + OPSYM[CS.op] : '';
}

async function ccopy() {
  try {
    await navigator.clipboard.writeText(CS.cur);
    WM.bubble('Calculator', `Copiat: ${CS.cur}`, { icon: 'calc', timeout: 2000 });
  } catch {
    WM.bubble('Calculator', 'Nu s-a putut copia.', { icon: 'warn', timeout: 2500 });
  }
}

async function cpaste() {
  try {
    const t = (await navigator.clipboard.readText()).replace(/\s/g, '').replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error('nu e număr');
    CS.cur = cfmt(parseFloat(t));
    CS.fresh = true;
    crender();
  } catch {
    WM.bubble('Calculator', 'Clipboardul nu conține un număr.', { icon: 'warn', timeout: 2500 });
  }
}

// tastatura PC, când fereastra Calculator e vizibilă
function ckey(e) {
  if (!CS.win || !CS.win.offsetParent || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
  const k = e.key;
  let m = null;
  if (/^\d$/.test(k)) m = k;
  else if (k === ',' || k === '.') m = ',';
  else if (k === '+') m = '+';
  else if (k === '-') m = '−';
  else if (k === '*') m = '×';
  else if (k === '/') m = '÷';
  else if (k === 'Enter' || k === '=') m = '=';
  else if (k === 'Backspace') m = '⌫';
  else if (k === 'Escape') m = 'C';
  else if (k === 'Delete') m = 'CE';
  if (!m) return;
  e.preventDefault();
  cpress(m);
}
document.addEventListener('keydown', ckey);

WM.register({
  id: 'calculator',
  name: 'Calculator',
  icon: 'calc',
  build(win, st, r) {
    injectCss();
    CS.win = win;
    WM.setTitle(r, 'Calculator');
    CS.disp = h('div', { class: 'calc-v' }, '0');
    CS.memEl = h('span');
    CS.histEl = h('span');
    const grid = h('div', { class: 'calc-g' });
    for (const row of CKEYS) {
      for (const k of row) {
        const cls = ['MC', 'MR', 'M+', 'M-'].includes(k) ? 'fn' : ['÷', '×', '−', '+', '='].includes(k) ? 'op' : '';
        grid.append(h('button', { class: 'btn calc-b ' + cls, onclick: () => { WM.sound('tap'); cpress(k); } }, k));
      }
    }
    win.append(h('div', { class: 'calc-w' },
      h('div', { class: 'calc-d' }, h('div', { class: 'calc-m' }, CS.memEl, CS.histEl), CS.disp),
      grid));
    WM.soft(r, { label: 'Copiere', run: ccopy }, {
      label: 'Meniu',
      menu: [
        { label: 'Copiere', run: ccopy },
        { label: 'Lipire', run: cpaste },
        '-',
        { label: 'Ștergere memorie', run: () => { CS.mem = 0; crender(); } },
      ],
    });
    crender();
  },
  show() { crender(); },
});

// =====================================================================
// CEAS ȘI ALARME
// =====================================================================
const ZIL = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const ZIL_NUME = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
const CL = { oraEl: null, big: null, sec: null, date: null, tz: null, hands: null, alEl: null, tabs: null, timer: 0 };

let alarms = null;        // cele 3 alarme (după încărcare)
let loadP = null, lastTry = 0;
let lastKey = '';         // cheia minutului deja verificat
let snooze = null;        // amânare: { key, label, time }
let ring = null;          // sunet în curs: { ctx, iv, stop }
let ringAuto = 0;

const defAlarms = () => [
  { on: false, hour: 7, min: 30, days: [true, true, true, true, true, false, false], label: '' },
  { on: false, hour: 9, min: 0, days: [false, false, false, false, false, true, true], label: '' },
  { on: false, hour: 12, min: 0, days: [false, false, false, false, false, false, false], label: '' },
];

function normAlarms(v) {
  const base = defAlarms();
  if (!Array.isArray(v)) return base;
  return base.map((b, i) => {
    const a = v[i];
    if (!a || typeof a !== 'object') return b;
    return {
      on: !!a.on,
      hour: Math.min(23, Math.max(0, Number(a.hour) || 0)),
      min: Math.min(59, Math.max(0, Number(a.min) || 0)),
      days: Array.from({ length: 7 }, (_, k) => !!(a.days && a.days[k])),
      label: typeof a.label === 'string' ? a.label : '',
    };
  });
}

// citește alarmele de pe server; întoarce null dacă nu sunt disponibile (de ex. neconectat)
async function fetchAlarms() {
  const r = await fetch(WM.fileUrl('/.mozaic/alarme.json'), { cache: 'no-store' });
  if (r.status === 401) return null;
  if (!r.ok) return defAlarms();          // fișierul nu există încă
  try { return normAlarms(await r.json()); } catch { return defAlarms(); }
}

function loadAlarms() {
  if (!loadP) {
    loadP = fetchAlarms()
      .then(v => { if (v) alarms = v; })
      .catch(() => {})
      .finally(() => { loadP = null; lastTry = Date.now(); });
  }
  return loadP.then(() => alarms);
}
async function ensureAlarms() {
  if (alarms) return alarms;
  if (Date.now() - lastTry < 5000 && !loadP) return null;   // reîncearcă cel mult la 5 s
  return loadAlarms();
}

function saveAlarms() {
  WM.store.set('alarme', alarms).catch(() => {
    WM.bubble('Ceas și alarme', 'Alarmele nu au putut fi salvate.', { icon: 'warn', timeout: 4000 });
  });
}

const minKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`;

// sunetul alarmei, generat cu Web Audio
function ringStop() {
  if (!ring) return;
  clearInterval(ring.iv);
  clearTimeout(ring.stop);
  try { ring.ctx && ring.ctx.close().catch(() => {}); } catch { /* deja închis */ }
  ring = null;
}
function ringStart(ms = 60000) {
  ringStop();
  let ctx = null;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  const melodie = WM.prefs['ceas.sunet'] === 'melodie';
  const note = (f, at, dur, type) => {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  };
  const cycle = () => {
    if (melodie) [659, 784, 988, 784, 1047, 988].forEach((f, i) => note(f, i * 0.2, 0.18, 'triangle'));
    else [0, 0.35, 0.7].forEach(at => note(880, at, 0.2, 'square'));
  };
  cycle();
  ring = { ctx, iv: setInterval(cycle, 1600), stop: setTimeout(ringStop, ms) };
}

function snoozeAlarm(label) {
  const mins = WM.prefs['ceas.amanare'] === 10 ? 10 : 5;
  const t = new Date(Date.now() + mins * 60000);
  snooze = { key: minKey(t), label, time: WM.hm(t) };
  WM.bubble('Amânare', `Alarma revine la ${snooze.time}.`, { icon: 'clock', timeout: 2500 });
}

function fire(label, time) {
  ringStart(60000);
  WM.vibrate([400, 200, 400, 200, 400]);
  let auto = 0;
  const done = () => { ringStop(); clearTimeout(auto); };
  const b = WM.bubble('Alarmă', (label ? label + ' ' : '') + time, {
    icon: 'clock', timeout: 0, buttons: ['Amânare', 'Închidere'],
    onbutton: i => { done(); if (i === 0) snoozeAlarm(label); },
  });
  auto = setTimeout(() => { done(); b.remove(); }, 60000);
}

// verificare globală: pornită la încărcarea fișierului, la 1 s, dar acționează o dată pe minut
function tick() {
  if (!alarms) { ensureAlarms(); return; }
  const d = new Date(), key = minKey(d);
  if (key === lastKey) return;
  lastKey = key;
  if (snooze && snooze.key === key) { const s = snooze; snooze = null; fire(s.label, WM.hm(d)); return; }
  const idx = (d.getDay() + 6) % 7;
  const a = alarms.find(x => x.on && x.days[idx] && x.hour === d.getHours() && x.min === d.getMinutes());
  if (a) fire(a.label, WM.hm(d));
}
setInterval(tick, 1000);
loadAlarms();

// următoarea alarmă activă
function nextAlarm(list) {
  const now = new Date();
  let best = null;
  for (const a of list) {
    if (!a.on) continue;
    for (let k = 0; k < 8; k++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, a.hour, a.min, 0, 0);
      if (d > now && a.days[(d.getDay() + 6) % 7]) {
        if (!best || d < best.d) best = { d, a };
        break;
      }
    }
  }
  return best;
}

// ---- Fila „Ora” ----
const FACE = (() => {
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * Math.PI / 180;
    const r1 = i % 3 === 0 ? 44 : 49;
    const x1 = 60 + r1 * Math.sin(a), y1 = 60 - r1 * Math.cos(a);
    const x2 = 60 + 54 * Math.sin(a), y2 = 60 - 54 * Math.cos(a);
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#222" stroke-width="${i % 3 === 0 ? 2.5 : 1.2}"/>`;
  }
  return `<svg viewBox="0 0 120 120" aria-label="ceas analogic">
<circle cx="60" cy="60" r="57" fill="#fff" stroke="#444" stroke-width="3"/>
<circle cx="60" cy="60" r="50" fill="none" stroke="#ddd" stroke-width="1"/>
${ticks}
<g data-k="hh"><line x1="60" y1="66" x2="60" y2="34" stroke="#111" stroke-width="4" stroke-linecap="square"/></g>
<g data-k="mm"><line x1="60" y1="70" x2="60" y2="20" stroke="#111" stroke-width="2.5" stroke-linecap="square"/></g>
<g data-k="ss"><line x1="60" y1="78" x2="60" y2="16" stroke="#c00" stroke-width="1"/></g>
<circle cx="60" cy="60" r="2.5" fill="#c00"/>
</svg>`;
})();

function updClock() {
  if (!CL.oraEl || !CL.oraEl.offsetParent) return;
  const d = new Date();
  const s = d.getSeconds(), m = d.getMinutes(), hr = d.getHours() % 12;
  CL.big.textContent = WM.pad(d.getHours()) + ':' + WM.pad(m);
  CL.sec.textContent = ':' + WM.pad(s);
  CL.date.textContent = `${WM.ZILE[d.getDay()]}, ${d.getDate()} ${WM.LUNI[d.getMonth()]} ${d.getFullYear()}`;
  const off = -d.getTimezoneOffset(), a = Math.abs(off);
  let tzn = '';
  try { tzn = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { tzn = ''; }
  CL.tz.textContent = `Fus orar: ${tzn || 'al dispozitivului'} (UTC${off >= 0 ? '+' : '-'}${WM.pad(Math.floor(a / 60))}:${WM.pad(a % 60)})`;
  CL.hands.hh.setAttribute('transform', `rotate(${(hr + m / 60) * 30} 60 60)`);
  CL.hands.mm.setAttribute('transform', `rotate(${(m + s / 60) * 6} 60 60)`);
  CL.hands.ss.setAttribute('transform', `rotate(${s * 6} 60 60)`);
}

function pageOra() {
  CL.big = h('span');
  CL.sec = h('small');
  CL.date = h('div', { class: 'cl-date' });
  CL.tz = h('div', { class: 'cl-tz' });
  const face = h('div', { class: 'cl-face', html: FACE });
  CL.hands = { hh: face.querySelector('[data-k="hh"]'), mm: face.querySelector('[data-k="mm"]'), ss: face.querySelector('[data-k="ss"]') };
  CL.oraEl = h('div', { class: 'cl-w' }, h('div', { class: 'cl-big' }, CL.big, CL.sec), face, CL.date, CL.tz);
  return CL.oraEl;
}

// ---- Fila „Alarme” ----
function alarmRow(a, i) {
  const cb = h('input', { type: 'checkbox', title: 'Alarmă activă' });
  cb.checked = a.on;
  cb.onchange = () => { a.on = cb.checked; saveAlarms(); };
  const selH = h('select', { class: 'fld ca-sel', title: 'Ora' }, Array.from({ length: 24 }, (_, k) => h('option', { value: k }, WM.pad(k))));
  selH.value = String(a.hour);
  selH.onchange = () => { a.hour = +selH.value; saveAlarms(); };
  const selM = h('select', { class: 'fld ca-sel', title: 'Minutul' }, Array.from({ length: 60 }, (_, k) => h('option', { value: k }, WM.pad(k))));
  selM.value = String(a.min);
  selM.onchange = () => { a.min = +selM.value; saveAlarms(); };
  const days = h('div', { class: 'ca-days' }, ZIL.map((z, k) => {
    const b = h('button', { class: 'ca-d' + (a.days[k] ? ' on' : ''), title: ZIL_NUME[k] }, z);
    b.onclick = () => { a.days[k] = !a.days[k]; b.classList.toggle('on', a.days[k]); saveAlarms(); };
    return b;
  }));
  const lbl = h('input', { class: 'fld ca-lbl', placeholder: 'Etichetă, ex. Școală', value: a.label || '', spellcheck: 'false' });
  lbl.onchange = () => { a.label = lbl.value.trim(); saveAlarms(); };
  return h('div', { class: 'ca-row' },
    h('div', { class: 'ca-top' }, cb, h('span', { class: 'ca-nm' }, 'Alarmă ' + (i + 1)), selH, h('span', {}, ':'), selM),
    days, lbl);
}

async function renderAlarms() {
  if (!CL.alEl) return;
  const list = await ensureAlarms();
  if (!list) { CL.alEl.replaceChildren(h('div', { class: 'empty' }, 'Alarmele se încarcă… Verifică conexiunea.')); return; }
  CL.alEl.replaceChildren(...list.map((a, i) => alarmRow(a, i)));
}

function pageAlarme() {
  CL.alEl = h('div', { class: 'ca-list' });
  return h('div', {},
    WM.hdr('Alarme', 'până la 3'),
    CL.alEl,
    h('div', { class: 'note ca-note' }, 'Alarmele sună cât timp e deschis Mozaic. Bifează o alarmă ca s-o activezi.'));
}

// ---- Fila „Mai multe” ----
function pageMai() {
  const sunet = h('select', { class: 'fld' },
    h('option', { value: 'bipuri' }, 'Bipuri'),
    h('option', { value: 'melodie' }, 'Melodie'));
  sunet.value = WM.prefs['ceas.sunet'] === 'melodie' ? 'melodie' : 'bipuri';
  sunet.onchange = () => { WM.prefs['ceas.sunet'] = sunet.value; WM.savePrefs(); };
  const amana = h('select', { class: 'fld' },
    h('option', { value: '5' }, '5 minute'),
    h('option', { value: '10' }, '10 minute'));
  amana.value = WM.prefs['ceas.amanare'] === 10 ? '10' : '5';
  amana.onchange = () => { WM.prefs['ceas.amanare'] = +amana.value; WM.savePrefs(); };
  return h('div', { class: 'form' },
    h('label', {}, 'Sunet alarmă', sunet),
    h('div', {}, h('button', { class: 'btn', onclick: () => ringStart(2500) }, 'Ascultă')),
    h('label', {}, 'Amânare', amana),
    h('div', { class: 'note' }, 'Sunetul se repetă până apeși „Amânare” sau „Închidere”, sau cel mult 60 de secunde.'));
}

WM.register({
  id: 'ceas',
  name: 'Ceas și alarme',
  icon: 'clock',
  group: 'setari',
  tab: 'sistem',
  build(win, st, r) {
    injectCss();
    WM.setTitle(r, 'Ceas și alarme');
    CL.tabs = WM.tabs([
      { title: 'Ora', el: pageOra(), onShow: updClock },
      { title: 'Alarme', el: pageAlarme(), onShow: renderAlarms },
      { title: 'Mai multe', el: pageMai() },
    ]);
    win.append(CL.tabs);
    clearInterval(CL.timer);
    CL.timer = setInterval(updClock, 1000);
    updClock();
    renderAlarms();
  },
  show(win, st, arg) {
    if (typeof arg === 'number' && CL.tabs) CL.tabs.show(arg);
    updClock();
    renderAlarms();
  },
  kill() { clearInterval(CL.timer); CL.timer = 0; },
  today: async () => {
    const list = await ensureAlarms();
    const n = list && nextAlarm(list);
    if (!n) return null;
    return {
      icon: 'clock',
      t1: `Alarmă: ${WM.ZILE[n.d.getDay()]} ${WM.hm(n.d)}`,
      t2: n.a.label || undefined,
      open: () => WM.open('ceas'),
    };
  },
  todayOrder: 30,
});

})();
