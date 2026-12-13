'use strict';
// Fabrica — verificarea testelor ÎNAINTE de a construi: capcanele cunoscute (greșeli pe care modelele le fac des în teste).
// Unele se repară singure (fix), celelalte ajung la un model care decide dacă testul e greșit.
// Când găsești o capcană nouă (de obicei după un AJUTOR.md), adaug-o aici.

const T_FN = ['click', 'dblclick', 'type', 'key', 'waitFor', 'wait', '$', '$$', 'exists', 'visible', 'text', 'value', 'store', 'assert', 'eq', 'near', 'contains'];
const ASYNC = ['click', 'dblclick', 'type', 'key', 'waitFor', 'wait'];

const CAPCANE = [
  { id: 'css-href', re: /\.href\s*(\?\.)?\s*\.?\s*includes\(\s*['"][^'"]*\.css/,
    msg: 'caută foaia de stil după href, dar CSS-ul e pus inline (<style data-src="css/x.css">), deci href e null',
    fix: c => c.replace(/(\b[\w$]+)\.href\s*(?:\?\.)?\s*\.?\s*includes\(/g, "($1.href || $1.ownerNode?.dataset?.src || '').includes(") },
  { id: 'script-src', re: /querySelector(All)?\(\s*['"]script\[src/,
    msg: 'caută <script src>, dar scripturile sunt puse inline (<script data-src="js/x.js">)',
    fix: c => c.replace(/script\[src/g, 'script[data-src') },
  { id: 'link-css', re: /querySelector(All)?\(\s*['"]link\[(rel|href)/,
    msg: 'caută <link> de CSS, dar CSS-ul e inline (<style data-src="css/x.css">)' },
  { id: 'await', re: new RegExp('(^|[^\\w.$])(?<!await\\s{1,3})T\\.(' + ASYNC.join('|') + ')\\(', 'm'),
    msg: 'apelează o funcție T asincronă fără await (click/type/key/waitFor/wait trebuie așteptate)',
    fix: c => c.replace(new RegExp('(^|[^\\w.$])(?<!await\\s{1,3})T\\.(' + ASYNC.join('|') + ')\\(', 'gm'), '$1await T.$2(') },
  { id: 'store-obj', re: /T\.store\(\)\s*(\[[^\]]+\]|\.[\w$]+)\s*(\?\.|\.)\s*(?!length\b)[\w$]/,
    msg: 'folosește T.store()[cheie] ca obiect, dar valorile sunt ȘIRURI: trebuie JSON.parse(T.store()[cheie])' },
  { id: 'getitem-obj', re: /localStorage\.getItem\([^)]*\)\s*(\?\.|\.)\s*(?!length\b)[\w$]/,
    msg: 'localStorage.getItem întoarce un șir: trebuie JSON.parse' },
  { id: 'reload', re: /(^|[^\w.])(window\.)?location\.(reload\(\)|href\s*=|assign\(|replace\()/m,
    msg: 'reîncarcă/navighează singur (location.reload…); testerul blochează navigarea și browserul se poate agăța. Pentru reîncărcare se folosește doar linia „// --- REÎNCARCĂ ---”',
    fix: c => { const re = /^[ \t]*(await\s+)?(window\.)?location\.reload\(\)\s*;?[ \t]*\n?/gm; if (!re.test(c)) return c; re.lastIndex = 0;
      return /^\s*\/\/\s*---\s*RE[ÎI]NCARC[ĂA]\s*---\s*$/mi.test(c) ? c.replace(re, '') : c.replace(re, '// --- REÎNCARCĂ ---\n'); } },
  { id: 'retea', re: /\bfetch\(|XMLHttpRequest|navigator\.onLine/,
    msg: 'testul folosește rețeaua, dar testele rulează fără rețea' },
  { id: 'ora', re: /new Date\(\)\.(getHours|getMinutes|getSeconds)|Date\.now\(\)\s*[<>=]/,
    msg: 'testul depinde de ora exactă (nedeterminist)' },
  { id: 'clipboard', re: /navigator\.clipboard\.(read|readText)/,
    msg: 'testul citește clipboard-ul, care nu e disponibil în testerul fără ecran' },
  { id: 'print-real', re: /window\.print\(\)/,
    msg: 'testul apelează window.print() direct (deschide dialogul); înlocuiește window.print cu o funcție care notează apelul' },
];

function lintTest(code, contract) {
  const out = [];
  let fixed = String(code || '');
  for (const c of CAPCANE) {
    if (!c.re.test(fixed)) continue;
    if (c.fix) { const n = c.fix(fixed); if (n !== fixed) { fixed = n; out.push({ id: c.id, msg: c.msg, reparat: true }); continue; } }
    out.push({ id: c.id, msg: c.msg });
  }
  // funcții T inexistente
  const bad = [...new Set([...fixed.matchAll(/\bT\.([\w$]+)/g)].map(m => m[1]).filter(f => !T_FN.includes(f)))];
  if (bad.length) out.push({ id: 't-api', msg: 'folosește funcții care nu există în T: ' + bad.map(f => 'T.' + f).join(', ') });
  // id-uri care nu apar nicăieri în contract (poate sunt create dinamic; decide modelul)
  if (contract) {
    const sels = [...fixed.matchAll(/(?:T\.(?:click|dblclick|type|key|waitFor|\$\$?|exists|visible|text|value|contains)|querySelector(?:All)?|closest|matches)\(\s*['"`]([^'"`]*)/g)].map(m => m[1]);
    const ids = [...new Set(sels.flatMap(s => [...s.matchAll(/#([a-zA-Z][\w-]*)/g)].map(m => m[1])))].filter(id => !contract.includes('#' + id) && !contract.includes('"' + id + '"') && !contract.includes("'" + id + "'"));
    if (ids.length) out.push({ id: 'contract', msg: 'folosește id-uri care nu sunt în contract: ' + ids.map(i => '#' + i).join(', ') });
  }
  return { cod: fixed, probleme: out };
}

module.exports = { CAPCANE, lintTest };
