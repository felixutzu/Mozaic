'use strict';
// Rulează cod JavaScript scris de asistent, izolat:
//  - proces separat cu modelul de permisiuni Node (fără fișiere, fără procese copil, fără workers),
//  - în interior un context vm gol (fără require, process, fetch, rețea),
//  - limită de timp și de memorie.
// Datele intră ca text (FISIERE), rezultatele ies prin console.log și salveaza(nume, continut).
const { spawn } = require('child_process');

const RUNNER = `'use strict';
const vm = require('vm');
let src = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => src += d);
process.stdin.on('end', () => {
  const { cod, fisiere } = JSON.parse(src);
  // contextul primește doar șiruri (primitive); console și salveaza sunt definite ÎN context,
  // ca să nu existe nicio funcție din afară prin care să se ajungă la process
  // DONT_CONTEXTIFY: globalul e un obiect obișnuit din interiorul contextului (fără prototip din afară)
  const ctx = vm.createContext(vm.constants.DONT_CONTEXTIFY, { codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate' });
  ctx.__IN = JSON.stringify(fisiere || {});
  const boot = \`
    var __out = [], __files = {}, __size = 0;
    var __fmt = function (x) { if (typeof x === 'string') return x; try { return JSON.stringify(x, null, 2); } catch (e) { return String(x); } };
    var __push = function () { var s = Array.prototype.map.call(arguments, __fmt).join(' '); __size += s.length; if (__size < 60000) __out.push(s); };
    var console = { log: __push, info: __push, warn: __push, table: __push, error: function () { __push.apply(null, ['[eroare]'].concat([].slice.call(arguments))); } };
    var FISIERE = JSON.parse(__IN);
    var salveaza = function (nume, continut) { var n = String(nume).replace(/[\\\\\\\\/]/g, '_').slice(0, 80); var c = typeof continut === 'string' ? continut : JSON.stringify(continut, null, 2); if (Object.keys(__files).length < 5 && c.length < 2e6) __files[n] = c; return n; };
    delete globalThis.__IN;
  \`;
  let err = null, rez;
  try {
    vm.runInContext(boot, ctx, { timeout: 1000 });
    rez = vm.runInContext('"use strict";' + cod, ctx, { timeout: 8000, filename: 'cod.js' });
  } catch (e) { err = 'EROARE: ' + String(e && e.message || e).slice(0, 500); }
  // citim rezultatele ca text, serializate în context
  let res = { out: [], files: {} };
  try { res = JSON.parse(vm.runInContext('JSON.stringify({ out: __out, files: __files })', ctx, { timeout: 2000 })); } catch {}
  if (err) res.out.push(err);
  else if (rez !== undefined && (typeof rez !== 'object' || rez === null)) res.out.push('=> ' + String(rez).slice(0, 5000));
  else if (rez !== undefined) { try { ctx.__r = rez; res.out.push('=> ' + String(vm.runInContext('(function(){ try { return JSON.stringify(__r, null, 2) } catch (e) { return String(__r) } })()', ctx, { timeout: 1000 })).slice(0, 20000)); } catch {} }
  process.stdout.write(JSON.stringify(res));
});`;

function ruleaza(cod, fisiere = {}) {
  return new Promise(resolve => {
    const p = spawn(process.execPath, ['--permission', '--max-old-space-size=160', '-e', RUNNER], { stdio: ['pipe', 'pipe', 'pipe'], env: { PATH: '' } });
    let o = '', e = '', done = false;
    const fin = r => { if (!done) { done = true; clearTimeout(t); resolve(r); } };
    const t = setTimeout(() => { p.kill('SIGKILL'); fin({ out: ['EROARE: a durat prea mult (peste 10 s) — oprit.'], files: {} }); }, 10000);
    p.stdout.on('data', d => { o += d; if (o.length > 5e6) p.kill('SIGKILL'); });
    p.stderr.on('data', d => { e += d; });
    p.on('close', () => { try { fin(JSON.parse(o)); } catch { fin({ out: ['EROARE: ' + (e.split('\n').find(l => /Error|error/.test(l)) || 'procesul s-a oprit').slice(0, 300)], files: {} }); } });
    p.on('error', err => fin({ out: ['EROARE: ' + err.message], files: {} }));
    p.stdin.end(JSON.stringify({ cod: String(cod), fisiere }));
  });
}

module.exports = { ruleaza };
