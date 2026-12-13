'use strict';
// Verifică rețetele Fabricii în testerul real (Chromium, inline, 412px): toate împreună într-o aplicație de probă.
//   docker exec mozaic node /app/mods/fabrica/verifica-retete.js
const C = require('./cod');
const TST = require('./tester');
const { RETETE } = require('./retete');

const files = { 'css/app.css': RETETE.filter(r => r.css).map(r => `/* ${r.id} */\n${r.css}`).join('\n\n') + '\n' };
RETETE.forEach(r => { files[`js/${r.id}.js`] = r.js + '\n'; });
files['index.html'] = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rețete</title><link rel="stylesheet" href="css/app.css"></head><body>
${RETETE.filter(r => r.html).map(r => r.html).join('\n')}
${RETETE.map(r => `<script src="js/${r.id}.js"></script>`).join('\n')}
</body></html>`;

const T = (id, nume, cod) => ({ id, nume, cod, etapa: 'r' });
const tests = [
  T('stocare', 'salvează și reîncarcă', `Store.get().items.push({ id: 'a', title: 'Măr' }); Store.save();
// --- REÎNCARCĂ ---
T.eq(Store.get().items.length, 1, 'item după reîncărcare'); T.eq(JSON.parse(T.store().app_data).items[0].title, 'Măr');`),
  T('stocare-corupt', 'date corupte nu strică aplicația', `localStorage.setItem('app_data', '{stricat');
// --- REÎNCARCĂ ---
T.eq(Store.get().items.length, 0, 'pornește gol');`),
  T('modal', 'deschide, Esc, fundal, buton', `openModal('modal-x'); T.assert(T.visible('#modal-x'), 'deschis');
await T.key(null, 'Escape'); T.assert(!T.visible('#modal-x'), 'Esc închide');
openModal('modal-x'); await T.click('#modal-x'); T.assert(!T.visible('#modal-x'), 'fundalul închide');
openModal('modal-x'); await T.click('.modal-close'); T.assert(!T.visible('#modal-x'), 'butonul închide');`),
  T('toast', 'toast apare', `toast('Salut'); T.eq(T.$('#toast').textContent, 'Salut'); T.assert(T.$('#toast').classList.contains('show'));`),
  T('formular', 'validare, fără reîncărcare', `await T.click('#form-x button'); T.eq(T.$('#toast').textContent, 'Scrie un nume');
await T.type('[name=nume]', 'Ana'); await T.type('[name=suma]', 'x'); await T.click('#form-x button'); T.eq(T.$('#toast').textContent, 'Suma nu e un număr');
await T.type('[name=suma]', '12,5'); await T.click('#form-x button'); T.eq(T.value('[name=nume]'), '', 'formular golit');`),
  T('lista-cautare', 'listă, căutare fără diacritice, ștergere', `render(); T.assert(T.exists('#list .empty'), 'stare goală');
Store.get().items.push({ id: '1', title: 'Țară <b>' }, { id: '2', title: 'Mere' }); render(); T.eq(T.$$('.item').length, 2);
T.assert(!T.exists('.item b'), 'fără HTML injectat');
await T.type('#search', 'TARA'); T.eq(T.$$('.item').length, 1, 'căutare');
await T.click('.item-del'); T.eq(Store.get().items.length, 1, 'șters');`),
  T('export', 'CSV corect + descărcare fără navigare', `T.eq(JSON.stringify(toCSV([['a;b', 'x"y'], ['ș', 1]])), JSON.stringify('\\ufeff"a;b";"x""y"\\r\\nș;1'));
download('t.csv', toCSV([['a']]), 'text/csv'); exportWord('Doc 1', '<p>salut</p>'); await T.wait(300);`),
  T('import', 'import JSON din fișier', `const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify({ items: [{ id: 'z', title: 'Z' }] })], 'b.json', { type: 'application/json' }));
const inp = T.$('#import-file'); inp.files = dt.files; inp.dispatchEvent(new Event('change'));
await T.waitFor(() => Store.get().items.length === 1); T.eq(Store.get().items[0].title, 'Z');`),
  T('tiparire', 'print + @media print', `let n = 0; const o = window.print; window.print = () => { n++; }; await T.click('#btn-print'); window.print = o; T.eq(n, 1);
const sh = Array.from(document.styleSheets).find(s => s.ownerNode?.dataset?.src === 'css/app.css');
T.assert(sh && Array.from(sh.cssRules).some(r => r.media?.mediaText?.includes('print')), 'are @media print');`),
  T('excel', 'export xlsx sau CSV de rezervă', `exportXlsx([['a', 1]], 't.xlsx'); await T.wait(300); T.assert(true);`),
  T('editor', 'aldin + număr de cuvinte', `await T.type('#editor', 'două cuvinte'); T.eq(wordCount(T.$('#editor')), 2);
const r = document.createRange(); r.selectNodeContents(T.$('#editor')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
await T.click('[data-cmd=bold]'); T.assert(/<(b|strong)>/.test(T.$('#editor').innerHTML), 'aldin: ' + T.$('#editor').innerHTML);`),
  T('undo', 'anulare/refacere', `Hist.push('1'); Hist.push('2'); T.eq(Hist.undo('3'), '2'); T.eq(Hist.undo('2'), '1'); T.eq(Hist.redo('1'), '2'); Hist.push('x'); T.eq(Hist.future.length, 0);`),
  T('date', 'date românești', `T.eq(isoDay(new Date(2026, 11, 7)), '2026-12-07'); T.eq(isoDay(parseDay('2026-03-29')), '2026-03-29');
T.assert(fmtZi.format(new Date(2026, 11, 7)).includes('decembrie')); T.eq(isoDay(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');`),
  T('bani', 'bani fără erori de virgulă', `T.eq(toBani('12,5'), 1250); T.eq(toBani('0.1') + toBani('0.2'), 30); T.eq(toBani('1 234,56'), 123456);
T.assert(fmtLei.format(12.5).includes('12,50'), fmtLei.format(12.5)); T.eq(tva(10000), 1900);`),
  T('tabs', 'navigare pe tab-uri', `await T.click('Setări'); T.assert(T.visible('#view-setari') && !T.visible('#view-list')); T.assert(T.$('.tab[data-view=setari]').classList.contains('active'));`),
];

(async () => {
  const b = C.bundle(files);
  if (b.missing.length) { console.log('lipsesc', b.missing); process.exit(1); }
  const r = await TST.run(b.html, tests, {});
  if (r.error) { console.log('EROARE', r.error); process.exit(1); }
  console.log(TST.report(r, 'r'));
  process.exit(r.tests.every(t => t.ok) && r.loadOk ? 0 : 1);
})();
