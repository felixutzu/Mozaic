'use strict';
// Rulează testele unui proiect al Fabricii din linia de comandă (pentru Claude, când Fabrica cere ajutor):
//   docker exec mozaic node /app/mods/fabrica/ruleaza-teste.js <id> [etapa]
// Fără „etapa”, rulează testele până la etapa curentă inclusiv.
const fs = require('fs');
const path = require('path');
const C = require('./cod');
const T = require('./tester');

const id = process.argv[2];
const dir = path.join(process.env.ROOT || '/data/home', 'Documents/Mozaic/fabrica', String(id || ''));
let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, 'proiect.json'), 'utf8')); } catch { console.error('Nu găsesc proiectul ' + id + ' în ' + dir); process.exit(2); }
const upto = process.argv[3] ? +process.argv[3] - 1 : Math.min(p.etapa, p.spec.etape.length - 1);
const files = C.readSrc(path.join(dir, 'src'));
const b = C.bundle(files);
if (b.error) { console.error(b.error); process.exit(1); }
if (b.missing.length) console.log('Lipsesc fișierele: ' + b.missing.join(', '));
const tests = [];
p.spec.etape.slice(0, upto + 1).forEach(e => { if (!e.sarit) for (const t of e.teste) tests.push({ ...t, etapa: e.id }); });
T.run(b.html, tests).then(r => {
  console.log(T.report(r, p.spec.etape[upto].id));
  console.log(`\n${r.passed}/${r.tests.length} teste trec · deschidere ${r.loadOk ? 'OK' : 'cu probleme'}`);
  process.exit(r.loadOk && r.passed === r.tests.length ? 0 : 1);
}, e => { console.error(e); process.exit(1); });
