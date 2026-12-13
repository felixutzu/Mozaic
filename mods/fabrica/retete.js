'use strict';
// Fabrica — rețete verificate: bucăți de cod care merg în testerul Fabricii (inline, fără module, telefon).
// Constructorul primește doar rețetele potrivite etapei (după cuvintele din titlu/descriere), ca să compună
// din piese bune în loc să inventeze. Toate sunt verificate de mods/fabrica/verifica-retete.js.

const RETETE = [
  {
    id: 'stocare', cuv: /localstorage|salv|persist|stocare|date|stare|state/i,
    titlu: 'Stocare în localStorage (încărcare sigură + salvare)',
    js: `// js/state.js — o singură cheie, valori implicite, nu se strică la date vechi/corupte
var Store = (function () {
  var KEY = 'app_data';                       // folosește cheia din contract
  var DEF = { items: [], settings: {} };      // forma din contract
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.assign({}, DEF, d || {}); }
    catch (e) { return Object.assign({}, DEF); }
  }
  var data = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('nu pot salva', e); } }
  return { get: function () { return data; }, save: save, reset: function () { data = Object.assign({}, DEF); save(); } };
})();
// id unic: Date.now().toString(36) + Math.random().toString(36).slice(2, 6)`,
  },
  {
    id: 'modal', cuv: /modal|dialog|fereastr|popup|formular|edit/i,
    titlu: 'Fereastră modală (deschide/închide, Esc, clic pe fundal)',
    html: `<div id="modal-x" class="modal" hidden><div class="modal-box"><input id="modal-in"><button class="modal-close">Închide</button></div></div>`,
    css: `.modal[hidden]{display:none} .modal{position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px}
.modal-box{background:var(--card,#1b1b22);border-radius:14px;padding:16px;width:100%;max-width:420px;max-height:90vh;overflow:auto}`,
    js: `function openModal(id) { var m = document.getElementById(id); m.hidden = false; var f = m.querySelector('input,textarea,select,button'); if (f) f.focus(); }
function closeModal(id) { document.getElementById(id).hidden = true; }
document.addEventListener('click', function (e) {
  if (e.target.classList.contains('modal')) e.target.hidden = true;            // clic pe fundal
  var c = e.target.closest('.modal-close'); if (c) c.closest('.modal').hidden = true;
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('.modal:not([hidden])').forEach(function (m) { m.hidden = true; }); });`,
  },
  {
    id: 'toast', cuv: /toast|notific|mesaj|confirmare|feedback/i,
    titlu: 'Toast (mesaj scurt care dispare singur)',
    html: `<div id="toast"></div>`,
    css: `#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2a2a33;color:#f2f2f5;padding:12px 18px;border-radius:12px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:60;max-width:90vw}
#toast.show{opacity:1}`,
    js: `var _toastT; function toast(msg, ms) { var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(_toastT); _toastT = setTimeout(function () { t.classList.remove('show'); }, ms || 2200); }`,
  },
  {
    id: 'formular', cuv: /formular|form|adaug|introduc|valid|submit/i,
    titlu: 'Formular fără reîncărcarea paginii, cu validare',
    html: `<form id="form-x"><input name="nume"><input name="suma"><button>Adaugă</button></form>`,
    js: `document.getElementById('form-x').addEventListener('submit', function (e) {
  e.preventDefault();                                   // OBLIGATORIU: altfel pagina se reîncarcă
  var nume = this.querySelector('[name=nume]').value.trim();
  var suma = parseFloat(String(this.querySelector('[name=suma]').value).replace(',', '.'));
  if (!nume) return toast('Scrie un nume');
  if (!isFinite(suma)) return toast('Suma nu e un număr');
  // … adaugă, salvează, redesenează
  this.reset();
});`,
  },
  {
    id: 'cautare', cuv: /caut|filtr|search|găs/i,
    titlu: 'Căutare/filtrare fără diacritice și fără majuscule',
    html: `<input id="search">`,
    js: `function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); }
var _q = ''; document.getElementById('search').addEventListener('input', function () { _q = norm(this.value); render(); });
function visibleItems(items) { return _q ? items.filter(function (it) { return norm(it.title + ' ' + (it.text || '')).indexOf(_q) >= 0; }) : items; }`,
  },
  {
    id: 'lista', cuv: /list|element|rând|card|afiș|render/i,
    titlu: 'Desenarea unei liste din date (sigur, fără HTML injectat) cu stare goală',
    html: `<div id="list"></div>`,
    js: `function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function render() {
  var box = document.getElementById('list'), items = visibleItems(Store.get().items);
  if (!items.length) { box.innerHTML = '<p class="empty">Nimic aici încă. Apasă + ca să adaugi.</p>'; return; }
  box.innerHTML = items.map(function (it) { return '<div class="item" data-id="' + esc(it.id) + '"><span class="item-title">' + esc(it.title) + '</span><button class="item-del" aria-label="Șterge">✕</button></div>'; }).join('');
}
// un singur ascultător pe listă (merge și pentru elementele desenate din nou)
document.getElementById('list').addEventListener('click', function (e) {
  var row = e.target.closest('.item'); if (!row) return;
  if (e.target.closest('.item-del')) { if (!confirm('Ștergi?')) return; var d = Store.get(); d.items = d.items.filter(function (x) { return x.id !== row.dataset.id; }); Store.save(); render(); }
});`,
  },
  {
    id: 'export-fisier', cuv: /export|descarc|download|csv|backup|salvează ca/i,
    titlu: 'Descărcarea unui fișier (CSV pentru Excel, JSON pentru backup)',
    js: `function download(name, text, type) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
  a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function toCSV(rows) {   // rows: array de array-uri; ; ca separator (Excel în română), BOM pentru diacritice
  var q = function (v) { v = String(v == null ? '' : v); return /[;"\\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\\ufeff' + rows.map(function (r) { return r.map(q).join(';'); }).join('\\r\\n');
}
// download('date.csv', toCSV([['Nume','Sumă'], ['Ana', '12,5']]), 'text/csv;charset=utf-8');
// download('backup.json', JSON.stringify(Store.get(), null, 1), 'application/json');`,
  },
  {
    id: 'import-fisier', cuv: /import|încarc|restaur|deschide fișier|upload/i,
    titlu: 'Importul unui fișier JSON ales de utilizator',
    html: `<input type="file" id="import-file" accept=".json,application/json" hidden>`,
    js: `document.getElementById('import-file').addEventListener('change', function () {
  var f = this.files[0]; if (!f) return; var input = this;
  var r = new FileReader();
  r.onload = function () {
    try { var d = JSON.parse(r.result); if (!d || !Array.isArray(d.items)) throw new Error('format necunoscut'); Object.assign(Store.get(), d); Store.save(); render(); toast('Importat'); }
    catch (e) { toast('Fișier invalid: ' + e.message); }
    input.value = '';
  };
  r.readAsText(f);
});`,
  },
  {
    id: 'tiparire', cuv: /print|tipăr|pdf/i,
    titlu: 'Tipărire / PDF (butonul și CSS-ul de tipar)',
    html: `<button id="btn-print">Tipărește</button>`,
    js: `document.getElementById('btn-print').addEventListener('click', function () { window.print(); });
// testul: CSS-ul e inline, foaia se găsește cu s.ownerNode.dataset.src === 'css/app.css'; window.print se înlocuiește în test`,
    css: `@media print {
  #sidebar, #toolbar, #toast, .modal, header, nav, button { display: none !important; }
  body { background: #fff !important; color: #000 !important; }
  #editor { box-shadow: none !important; border: 0 !important; color: #000 !important; background: #fff !important; }
}`,
  },
  {
    id: 'word', cuv: /word|docx|\.doc\b|document/i,
    titlu: 'Export ca document Word (fără bibliotecă: HTML pe care Word îl deschide)',
    js: `function exportWord(title, html) {
  var doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body>' + html + '</body></html>';
  download((title || 'document').replace(/[^\\w\\s-]+/g, '').trim() + '.doc', '\\ufeff' + doc, 'application/msword');
}`,
  },
  {
    id: 'excel', cuv: /excel|xlsx|foaie de calcul|spreadsheet/i,
    titlu: 'Export .xlsx real cu SheetJS (din CDN, versiune fixă)',
    html: `<!-- în index.html, înaintea scripturilor tale: -->
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>`,
    js: `// verifică întâi că biblioteca s-a încărcat (testele rulează fără rețea!)
function exportXlsx(rows, name) {
  if (typeof XLSX === 'undefined') { download(name.replace(/\\.xlsx$/, '') + '.csv', toCSV(rows), 'text/csv;charset=utf-8'); return; }
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Foaie1'); XLSX.writeFile(wb, name);
}`,
  },
  {
    id: 'editor', cuv: /editor|text bogat|rich|format|bold|aldin|contenteditable/i,
    titlu: 'Editor de text bogat (contenteditable + comenzi, număr de cuvinte)',
    html: `<div id="toolbar"><button data-cmd="bold">B</button><button data-cmd="formatBlock" data-val="h1">H1</button></div><div id="editor" contenteditable="true"></div>`,
    js: `document.getElementById('toolbar').addEventListener('mousedown', function (e) { if (e.target.closest('[data-cmd]')) e.preventDefault(); }); // nu pierde selecția
document.getElementById('toolbar').addEventListener('click', function (e) {
  var b = e.target.closest('[data-cmd]'); if (!b) return;
  document.getElementById('editor').focus();
  document.execCommand(b.dataset.cmd, false, b.dataset.val || null);   // bold, italic, underline, insertUnorderedList, formatBlock (val: 'h1'/'p')
  onEditorChange();
});
function wordCount(el) { var t = (el.innerText || '').trim(); return t ? t.split(/\\s+/).length : 0; }
// salvare cu întârziere (nu la fiecare tastă)
var _saveT; function onEditorChange() { clearTimeout(_saveT); _saveT = setTimeout(function () { /* doc.html = editor.innerHTML; Store.save(); */ }, 400); }
document.getElementById('editor').addEventListener('input', onEditorChange);`,
  },
  {
    id: 'undo', cuv: /undo|redo|anula|refă/i,
    titlu: 'Anulare / refacere (stivă de stări)',
    js: `var Hist = { past: [], future: [], max: 100,
  push: function (s) { this.past.push(s); if (this.past.length > this.max) this.past.shift(); this.future = []; },
  undo: function (cur) { if (!this.past.length) return null; this.future.push(cur); return this.past.pop(); },
  redo: function (cur) { if (!this.future.length) return null; this.past.push(cur); return this.future.pop(); } };
// înainte de fiecare schimbare: Hist.push(JSON.stringify(Store.get()));
// la undo: var s = Hist.undo(JSON.stringify(Store.get())); if (s) { Object.assign(Store.get(), JSON.parse(s)); Store.save(); render(); }
// Ctrl+Z / Ctrl+Y: document.addEventListener('keydown', e => { if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z') { e.preventDefault(); … } })`,
  },
  {
    id: 'date', cuv: /dat[ăae]|calendar|termen|zi|lun[ăi]|agend|program/i,
    titlu: 'Date în format românesc, fără capcane de fus orar',
    js: `function isoDay(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); } // NU toISOString (e UTC)
function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }                  // NU new Date('2026-12-07') (e UTC)
var fmtZi = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });          // 7 decembrie 2026
function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }`,
  },
  {
    id: 'bani', cuv: /sum[ăe]|lei|ron|preț|factur|total|buget|bani|cheltuial|tva/i,
    titlu: 'Sume de bani (fără erori de virgulă mobilă) și format RON',
    js: `function toBani(x) { return Math.round(parseFloat(String(x).replace(/\\s/g, '').replace(',', '.')) * 100) || 0; } // calculează în bani (întregi)
var fmtLei = new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON' });   // fmtLei.format(bani / 100) → „12,50 RON”
function tva(baniFaraTva, cota) { return Math.round(baniFaraTva * (cota == null ? 19 : cota) / 100); }`,
  },
  {
    id: 'tabs', cuv: /tab|navig|ecran|secțiun|pagin/i,
    titlu: 'Navigare pe tab-uri / ecrane (un singur ecran vizibil)',
    html: `<nav><button class="tab" data-view="list">Listă</button><button class="tab" data-view="setari">Setări</button></nav><section class="view" id="view-list">L</section><section class="view" id="view-setari" hidden>S</section>`,
    js: `function show(view) {
  document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + view; });
  document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.view === view); });
}
document.addEventListener('click', function (e) { var t = e.target.closest('.tab[data-view]'); if (t) show(t.dataset.view); });`,
  },
];

// rețetele potrivite unei etape (max n), după cuvintele din titlu + descriere
function pick(text, n) {
  const t = String(text || '');
  return RETETE.map(r => ({ r, hits: (t.match(new RegExp(r.cuv.source, 'gi')) || []).length })).filter(x => x.hits).sort((a, b) => b.hits - a.hits).slice(0, n || 3).map(x => x.r);
}
const format = list => list.map(r => `### Rețetă: ${r.titlu}` + (r.html ? '\nHTML:\n```html\n' + r.html + '\n```' : '') + (r.css ? '\nCSS:\n```css\n' + r.css + '\n```' : '') + '\nJS:\n```js\n' + r.js + '\n```').join('\n\n');

module.exports = { RETETE, pick, format };
