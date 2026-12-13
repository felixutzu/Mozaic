'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const { HyperFormula } = require(path.resolve(__dirname, '../../../vendor/hyperformula/hyperformula.full.min.js'));
const XLSX = require(path.resolve(__dirname, '../../../vendor/xlsx/xlsx.full.min.js'));
const Model = require(path.resolve(__dirname, '../model.js'));
const IO = require(path.resolve(__dirname, '../io.js'));
const Funcs = require(path.resolve(__dirname, '../funcs.js'));
const AI = require(path.resolve(__dirname, '../ai.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('✓', name);
  } catch (err) {
    failed++;
    console.error('✗', name);
    console.error(' ', err && err.stack ? err.stack : err);
  }
}

// 1. Formule (SUM, VLOOKUP, IF, separator ; și ,, erori, referințe între foi, $)
test('Formule: SUM, IF, VLOOKUP și separator ; sau ,', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCell(0, 0, 0, '10');
  wb.setCell(0, 1, 0, '20');
  wb.setCell(0, 2, 0, '30');
  wb.setCell(0, 3, 0, '=SUM(A1:C1)');
  // Nu: A1:C1 pe coloană este A1:A3!
  wb.setCell(0, 3, 0, '=SUM(A1:A3)');
  wb.setCell(0, 4, 0, '=IF(A4>50; "Mare"; "Mic")');
  assert.equal(wb.getCellValue(0, 3, 0), 60);
  assert.equal(wb.getCellValue(0, 4, 0), 'Mare');

  // Tabel VLOOKUP pe Foaie2
  const s2 = wb.addSheet('Preturi');
  wb.setCell(s2, 0, 0, 'P1'); wb.setCell(s2, 0, 1, '150');
  wb.setCell(s2, 1, 0, 'P2'); wb.setCell(s2, 1, 1, '250');

  wb.setCell(0, 0, 1, 'P2');
  wb.setCell(0, 0, 2, '=VLOOKUP(B1, Preturi!A1:B2, 2, FALSE())');
  assert.equal(wb.getCellValue(0, 0, 2), 250);

  // Referință simplă între foi
  wb.setCell(0, 1, 2, '=Preturi!B1*2');
  assert.equal(wb.getCellValue(0, 1, 2), 300);

  // Erori Excel (#DIV/0!, #NAME?)
  wb.setCell(0, 2, 2, '=1/0');
  wb.setCell(0, 3, 2, '=FUNCTIEINEXISTENTA(1)');
  assert.equal(wb.getCellDisplay(0, 2, 2), '#DIV/0!');
  assert.equal(wb.getCellDisplay(0, 3, 2), '#NAME?');
});

// 2. Copiere/lipire cu ajustare referințe și $ blocat + F4
test('Copiere/lipire formule cu ajustare referințe și $ absolut', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCell(0, 0, 0, '10');
  wb.setCell(0, 0, 1, '0,19'); // 0.19 format românesc
  wb.setCell(0, 1, 0, '20');
  wb.setCell(0, 0, 2, '=A1*$B$1');
  assert.ok(Math.abs(wb.getCellValue(0, 0, 2) - 1.9) < 1e-9);

  wb.copyRange(0, { r1: 0, c1: 2, r2: 0, c2: 2 });
  wb.pasteRange(0, 1, 2, 'all');
  assert.equal(wb.getCell(0, 1, 2).raw, '=A2*$B$1');
  assert.ok(Math.abs(wb.getCellValue(0, 1, 2) - 3.8) < 1e-9);

  // Lipire doar valori
  wb.copyRange(0, { r1: 1, c1: 2, r2: 1, c2: 2 });
  wb.pasteRange(0, 2, 2, 'values');
  assert.equal(wb.getCell(0, 2, 2).raw, '3.8');

  // Comutare F4
  const f1 = Model.toggleRefAbs('=A1+B2', 2);
  assert.equal(f1.text, '=$A$1+B2');
  const f2 = Model.toggleRefAbs(f1.text, 2);
  assert.equal(f2.text, '=A$1+B2');
  const f3 = Model.toggleRefAbs(f2.text, 2);
  assert.equal(f3.text, '=$A1+B2');
  const f4 = Model.toggleRefAbs(f3.text, 2);
  assert.equal(f4.text, '=A1+B2');
});

// 3. Inserare și ștergere de rânduri / coloane cu actualizarea formulelor
test('Inserare rânduri și coloane ajustează formulele corect', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCell(0, 0, 0, '5');
  wb.setCell(0, 1, 0, '10');
  wb.setCell(0, 2, 0, '=SUM(A1:A2)');
  assert.equal(wb.getCellValue(0, 2, 0), 15);

  wb.insertRows(0, 0, 1); // Inserează 1 rând deasupra rândului 0
  assert.equal(wb.getCell(0, 3, 0).raw, '=SUM(A2:A3)');
  assert.equal(wb.getCellValue(0, 3, 0), 15);

  wb.insertCols(0, 0, 1); // Inserează 1 coloană la stânga coloanei 0
  assert.equal(wb.getCell(0, 3, 1).raw, '=SUM(B2:B3)');
  assert.equal(wb.getCellValue(0, 3, 1), 15);

  // Undo revine la starea inițială
  wb.undo();
  wb.undo();
  assert.equal(wb.getCell(0, 2, 0).raw, '=SUM(A1:A2)');
  assert.equal(wb.getCellValue(0, 2, 0), 15);
});

// 4. Sortare (simplă și multi-coloană)
test('Sortare multi-coloană și ajustare formule pe rânduri', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCellsBatch(0, [
    { r: 0, c: 0, raw: 'Oraș' }, { r: 0, c: 1, raw: 'Sumă' },
    { r: 1, c: 0, raw: 'Cluj' }, { r: 1, c: 1, raw: '100' },
    { r: 2, c: 0, raw: 'Brașov' }, { r: 2, c: 1, raw: '300' },
    { r: 3, c: 0, raw: 'Cluj' }, { r: 3, c: 1, raw: '250' },
  ]);

  wb.sortRange(0, { r1: 1, c1: 0, r2: 3, c2: 1 }, [
    { col: 0, dir: 'asc' },
    { col: 1, dir: 'desc' },
  ]);
  assert.equal(wb.getCellValue(0, 1, 0), 'Brașov');
  assert.equal(wb.getCellValue(0, 1, 1), 300);
  assert.equal(wb.getCellValue(0, 2, 0), 'Cluj');
  assert.equal(wb.getCellValue(0, 2, 1), 250);
  assert.equal(wb.getCellValue(0, 3, 0), 'Cluj');
  assert.equal(wb.getCellValue(0, 3, 1), 100);
});

// 5. Filtrare automată
test('Filtrare automată după valori și condiții numerice', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCellsBatch(0, [
    { r: 0, c: 0, raw: 'Client' }, { r: 0, c: 1, raw: 'Oraș' }, { r: 0, c: 2, raw: 'Sumă' },
    { r: 1, c: 0, raw: 'Ana' }, { r: 1, c: 1, raw: 'Cluj' }, { r: 1, c: 2, raw: '1500' },
    { r: 2, c: 0, raw: 'Ion' }, { r: 2, c: 1, raw: 'Iași' }, { r: 2, c: 2, raw: '2000' },
    { r: 3, c: 0, raw: 'Dan' }, { r: 3, c: 1, raw: 'Cluj' }, { r: 3, c: 2, raw: '500' },
  ]);
  wb.setFilter(0, { r1: 0, c1: 0, r2: 3, c2: 2 });
  wb.setColumnFilter(0, 1, { cond: { op: '=', val: 'Cluj' } });
  wb.setColumnFilter(0, 2, { cond: { op: '>', val: 1000 } });

  const sh = wb.sheets[0];
  assert.equal(!!sh.filteredHidden[1], false); // Ana, Cluj, 1500 -> vizibil
  assert.equal(!!sh.filteredHidden[2], true);  // Ion, Iași -> ascuns
  assert.equal(!!sh.filteredHidden[3], true);  // Dan, Cluj, 500 -> ascuns
});

// 6. Umplere automată (serii numerice, zile românești, formule)
test('Umplere automată: serii numerice, zile RO, formule', () => {
  const wb = Model.createWorkbook(HyperFormula);
  // Serie numerică 1, 2 -> 3, 4, 5
  wb.setCell(0, 0, 0, '1');
  wb.setCell(0, 1, 0, '2');
  wb.autoFill(0, { r1: 0, c1: 0, r2: 1, c2: 0 }, { r1: 0, c1: 0, r2: 4, c2: 0 });
  assert.equal(wb.getCellValue(0, 2, 0), 3);
  assert.equal(wb.getCellValue(0, 3, 0), 4);
  assert.equal(wb.getCellValue(0, 4, 0), 5);

  // Zile ale săptămânii
  wb.setCell(0, 0, 1, 'Luni');
  wb.setCell(0, 1, 1, 'Marți');
  wb.autoFill(0, { r1: 0, c1: 1, r2: 1, c2: 1 }, { r1: 0, c1: 1, r2: 3, c2: 1 });
  assert.equal(wb.getCellValue(0, 2, 1), 'Miercuri');
  assert.equal(wb.getCellValue(0, 3, 1), 'Joi');

  // Formule
  wb.setCell(0, 0, 2, '=A1*10');
  wb.autoFill(0, { r1: 0, c1: 2, r2: 0, c2: 2 }, { r1: 0, c1: 2, r2: 2, c2: 2 });
  assert.equal(wb.getCell(0, 1, 2).raw, '=A2*10');
  assert.equal(wb.getCell(0, 2, 2).raw, '=A3*10');
  assert.equal(wb.getCellValue(0, 2, 2), 30);
});

// 7. Citire / scriere XLSX dus-întors (cu formule, foi multiple, lățimi, format număr, îmbinări)
test('Citire și scriere XLSX dus-întors păstrează formule, foi, lățimi și formate', () => {
  const wb = Model.createWorkbook(HyperFormula, { fileName: 'Raport.xlsx' });
  wb.setCell(0, 0, 0, 'Produs');
  wb.setCell(0, 0, 1, 'Preț');
  wb.setCell(0, 1, 0, 'Telefon');
  wb.setCell(0, 1, 1, '1250');
  wb.setRangeNumFmt(0, { r1: 1, c1: 1, r2: 1, c2: 1 }, '#,##0.00 "lei"');
  wb.setCell(0, 2, 1, '=B2*1.19');
  wb.sheets[0].colWidths[0] = 180;
  wb.mergeCells(0, { r1: 3, c1: 0, r2: 3, c2: 1 });
  wb.sheets[0].comments[Model.key(1, 1)] = 'Preț fără TVA';

  const s2 = wb.addSheet('Sumar');
  wb.setCell(s2, 0, 0, '=Foaie1!B3');

  const bytes = IO.exportBytes(wb, XLSX, 'xlsx');
  assert.ok(bytes instanceof Uint8Array && bytes.length > 500);

  const wb2 = IO.importBytes(bytes, 'Raport.xlsx', XLSX, HyperFormula);
  assert.equal(wb2.sheets.length, 2);
  assert.equal(wb2.sheets[0].name, 'Foaie1');
  assert.equal(wb2.sheets[1].name, 'Sumar');
  assert.equal(wb2.getCellValue(0, 1, 0), 'Telefon');
  assert.equal(wb2.getCellValue(0, 1, 1), 1250);
  assert.equal(wb2.getCell(0, 2, 1).raw, '=B2*1.19');
  assert.ok(Math.abs(wb2.getCellValue(0, 2, 1) - 1487.5) < 1e-6);
  assert.equal(wb2.getCell(0, 1, 1).numFmt, '#,##0.00 "lei"');
  assert.equal(wb2.getCellDisplay(0, 1, 1), '1.250,00 lei');
  assert.equal(wb2.sheets[0].colWidths[0], 180);
  assert.equal(wb2.sheets[0].merges.length, 1);
  assert.equal(wb2.sheets[0].comments[Model.key(1, 1)], 'Preț fără TVA');
  assert.ok(Math.abs(wb2.getCellValue(1, 0, 0) - 1487.5) < 1e-6);
});

// 8. Parsare, validare și execuție JSON AI (cu un singur pas de Undo)
test('AI: parsare JSON (inclusiv din markdown), validare, context <= 6000 și execuție cu 1 Undo', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCellsBatch(0, [
    { r: 0, c: 0, raw: 'Nume' }, { r: 0, c: 1, raw: 'Oraș' }, { r: 0, c: 2, raw: 'Sumă' },
    { r: 1, c: 0, raw: 'ion' }, { r: 1, c: 1, raw: 'Cluj' }, { r: 1, c: 2, raw: '1500' },
    { r: 2, c: 0, raw: 'ana' }, { r: 2, c: 1, raw: 'Iași' }, { r: 2, c: 2, raw: '800' },
  ]);

  const ctx = AI.buildContext(wb, 0, { r: 1, c: 2, r1: 1, c1: 2, r2: 1, c2: 2 });
  assert.ok(ctx.length > 50 && ctx.length <= 6000);

  // Răspuns înfășurat în ```json
  const pFormula = AI.parseAIResponse('```json\n{"tip":"formula","tinta":"D2:D3","formula":"=C2*0.19"}\n```');
  assert.equal(pFormula.ok, true);
  assert.equal(pFormula.plan.tip, 'formula');
  AI.applyAIPlan(wb, 0, pFormula.plan);
  assert.equal(wb.getCell(0, 1, 3).raw, '=C2*0.19');
  assert.equal(wb.getCell(0, 2, 3).raw, '=C3*0.19');
  assert.ok(Math.abs(wb.getCellValue(0, 1, 3) - 285) < 1e-9);

  // Răspuns invalid -> respins cu eroare clară
  const pBad = AI.parseAIResponse('Nu am înțeles ce vrei.');
  assert.equal(pBad.ok, false);
  const pBadSchema = AI.parseAIResponse('{"tip":"filtru","conditii":[]}');
  assert.equal(pBadSchema.ok, false);

  // Filtru AI
  const pFlt = AI.parseAIResponse('{"tip":"filtru","conditii":[{"coloana":"Oraș","op":"=","valoare":"Cluj"},{"coloana":"Sumă","op":">","valoare":1000}]}');
  assert.equal(pFlt.ok, true);
  AI.applyAIPlan(wb, 0, pFlt.plan);
  assert.equal(!!wb.sheets[0].filteredHidden[1], false);
  assert.equal(!!wb.sheets[0].filteredHidden[2], true);

  // Acțiuni multiple într-un singur pas de Undo
  const pAct = AI.parseAIResponse('{"tip":"actiuni","pasi":[{"actiune":"majuscule","coloana":"Nume"},{"actiune":"sorteaza","coloana":"Sumă","ordine":"asc"}]}');
  assert.equal(pAct.ok, true);
  const undoBefore = wb.undoStack.length;
  AI.applyAIPlan(wb, 0, pAct.plan);
  assert.equal(wb.undoStack.length, undoBefore + 1);
  assert.equal(wb.getCellValue(0, 1, 0), 'ANA');
  assert.equal(wb.getCellValue(0, 2, 0), 'ION');

  wb.undo();
  assert.equal(wb.getCellValue(0, 1, 0), 'ion');
});

// 9. Funcții extra: Pivot, Duplicate, Intervale denumite, Format românesc, Funcs context
test('Pivot, eliminare duplicate, intervale denumite și context funcții', () => {
  const wb = Model.createWorkbook(HyperFormula);
  wb.setCellsBatch(0, [
    { r: 0, c: 0, raw: 'Cat' }, { r: 0, c: 1, raw: 'Val' },
    { r: 1, c: 0, raw: 'A' }, { r: 1, c: 1, raw: '10' },
    { r: 2, c: 0, raw: 'A' }, { r: 2, c: 1, raw: '10' },
    { r: 3, c: 0, raw: 'B' }, { r: 3, c: 1, raw: '25' },
  ]);
  const removed = wb.removeDuplicates(0, { r1: 1, c1: 0, r2: 3, c2: 1 });
  assert.equal(removed, 1);

  const pivIdx = wb.buildPivot(0, { r1: 0, c1: 0, r2: 2, c2: 1 }, { rowCol: 0, valCol: 1, agg: 'sum' });
  assert.equal(wb.sheets[pivIdx].name, 'Pivot Foaie1');
  assert.equal(wb.getCellValue(pivIdx, 1, 1), 10);
  assert.equal(wb.getCellValue(pivIdx, 2, 1), 25);

  wb.addNamedExpr('TVA', '=0.19');
  wb.setCell(0, 5, 0, '=100*TVA');
  assert.equal(wb.getCellValue(0, 5, 0), 19);

  const fc = Funcs.getFormulaContext('=VLOOKUP(A1, B2:C5, ', 20);
  assert.equal(fc.activeCall.name, 'VLOOKUP');
  assert.equal(fc.activeCall.argIdx, 2);
});

// 10. CSV, ODS, TSV clipboard, ștergere rânduri, redenumire foaie și formatare condiționată
test('CSV, ODS, TSV clipboard, redenumire foaie și formatare condiționată', () => {
  const wb = Model.createWorkbook(HyperFormula, { fileName: 'Test.ods' });
  wb.setCell(0, 0, 0, 'Produs');
  wb.setCell(0, 0, 1, 'Cantitate');
  wb.setCell(0, 1, 0, 'Caiet');
  wb.setCell(0, 1, 1, '12');

  // Redenumire foaie și referință între foi actualizată
  const s2 = wb.addSheet('Totaluri');
  wb.setCell(s2, 0, 0, '=Foaie1!B2*2');
  assert.equal(wb.renameSheet(0, 'Date'), true);
  assert.equal(wb.getCellValue(s2, 0, 0), 24);
  assert.equal(wb.getCell(s2, 0, 0).raw, '=Date!B2*2');

  // ODS dus-întors
  const odsBytes = IO.exportBytes(wb, XLSX, 'ods');
  const wbOds = IO.importBytes(odsBytes, 'Test.ods', XLSX, HyperFormula);
  assert.equal(wbOds.sheets.length, 2);
  assert.equal(wbOds.getCellValue(1, 0, 0), 24);

  // CSV cu separator ; importat corect
  const csvSample = 'Nume;Valoare\nAna;100\nIon;250\n';
  const wbCsv = IO.importBytes(csvSample, 'test.csv', XLSX, HyperFormula);
  assert.equal(wbCsv.getCellValue(0, 1, 0), 'Ana');
  assert.equal(wbCsv.getCellValue(0, 2, 1), 250);

  // TSV clipboard
  const tsv = IO.serializeTSV(wbCsv, 0, { r1: 0, c1: 0, r2: 2, c2: 1 });
  const parsed = IO.parseTSV(tsv);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[2][1], '250');

  // Formatare condiționată
  wbCsv.sheets[0].condFormats.push({
    id: 'cf1',
    range: { r1: 1, c1: 1, r2: 2, c2: 1 },
    type: 'gt',
    v1: '200',
    style: { bg: '#1b5e20' },
  });
  const cf1 = wbCsv.evalCondFormats(0, 1, 1, 100, '100');
  const cf2 = wbCsv.evalCondFormats(0, 2, 1, 250, '250');
  assert.equal(cf1, null);
  assert.equal(cf2.bg, '#1b5e20');
});

console.log(`\nRezultat teste: ${passed} trecute, ${failed} eșuate.`);
if (failed > 0) process.exit(1);
