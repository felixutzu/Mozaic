'use strict';
// Fabrica — lucrul cu codul unui proiect: citește răspunsul constructorului (fișiere întregi sau modificări
// SEARCH/REPLACE), le aplică peste sursele din src/ și leagă totul într-un singur index.html pentru Mozaic.
const fs = require('fs');
const path = require('path');

const OK_PATH = /^(?!.*\.\.)[a-z0-9_\-./]{1,80}\.(html|css|js|json|svg|md)$/i;

// sursele proiectului: { 'index.html': '...', 'js/app.js': '...' }
function readSrc(dir) {
  const out = {};
  const walk = (d, rel) => {
    let items = []; try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      if (it.name.startsWith('.')) continue;
      const r = rel ? rel + '/' + it.name : it.name;
      if (it.isDirectory()) walk(path.join(d, it.name), r);
      else if (OK_PATH.test(r)) out[r] = fs.readFileSync(path.join(d, it.name), 'utf8');
    }
  };
  walk(dir, '');
  return out;
}
function writeSrc(dir, files) {
  // scrie doar ce s-a schimbat; șterge ce nu mai există
  const old = readSrc(dir);
  for (const [p, c] of Object.entries(files)) {
    if (old[p] === c) continue;
    const f = path.join(dir, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, c);
  }
  for (const p of Object.keys(old)) if (!(p in files)) { try { fs.unlinkSync(path.join(dir, p)); } catch {} }
}

// Formatul cerut constructorului:
//   ### FILE: js/app.js        urmat de un bloc ``` cu conținutul întreg
//   ### EDIT: js/app.js        urmat de unul sau mai multe blocuri <<<<<<< SEARCH / ======= / >>>>>>> REPLACE
//   ### DELETE: js/vechi.js
//   ### TEST: <id-test>        urmat de un bloc ``` cu codul nou al testului + o linie MOTIV: ...
//   NOTĂ: ...                  (opțional, la final)
const HEAD = /^#{2,4}\s*(FILE|EDIT|DELETE|TEST)\s*:\s*`?([^\s`]+)`?\s*$/gim;
function parse(text) {
  const t = String(text || '').replace(/\r/g, '');
  const heads = [];
  let m; HEAD.lastIndex = 0;
  while ((m = HEAD.exec(t))) heads.push({ kind: m[1].toUpperCase(), name: m[2], start: m.index, body: m.index + m[0].length });
  const ops = [], problems = [];
  let truncated = false;
  heads.forEach((hd, i) => {
    const seg = t.slice(hd.body, i + 1 < heads.length ? heads[i + 1].start : t.length);
    if (hd.kind === 'DELETE') { ops.push({ kind: 'delete', path: hd.name }); return; }
    if (hd.kind === 'FILE' || hd.kind === 'TEST') {
      const open = seg.match(/^\s*\n?(`{3,})[^\n]*\n/);
      if (!open) { problems.push(`${hd.name}: lipsește blocul de cod după „### ${hd.kind}”`); return; }
      const fence = open[1];
      const rest = seg.slice(open[0].length);
      // închiderea: ultima linie care e doar ``` (conținutul poate avea ``` în interior)
      const lines = rest.split('\n');
      let end = -1;
      for (let k = lines.length - 1; k >= 0; k--) if (lines[k].trim() === fence) { end = k; break; }
      if (end < 0) { truncated = true; problems.push(`${hd.name}: blocul de cod nu e închis (răspunsul a fost tăiat?)`); return; }
      const content = lines.slice(0, end).join('\n');
      const after = lines.slice(end + 1).join('\n');
      if (hd.kind === 'FILE') ops.push({ kind: 'file', path: hd.name, content: content.endsWith('\n') ? content : content + '\n' });
      else ops.push({ kind: 'test', id: hd.name, code: content, motiv: ((after.match(/MOTIV\s*:\s*(.+)/i) || [])[1] || '').trim() });
      return;
    }
    // EDIT: blocuri SEARCH/REPLACE
    const re = /<{5,9} ?SEARCH[^\n]*\n([\s\S]*?)\n?={5,9}\s*\n([\s\S]*?)\n?>{5,9} ?REPLACE/g;
    let b, n = 0;
    while ((b = re.exec(seg))) { ops.push({ kind: 'edit', path: hd.name, search: b[1], replace: b[2] }); n++; }
    if (!n) { if (/<{5,9} ?SEARCH/.test(seg)) { truncated = true; problems.push(`${hd.name}: un bloc SEARCH/REPLACE nu e complet (tăiat?)`); } else problems.push(`${hd.name}: „### EDIT” fără blocuri SEARCH/REPLACE`); }
  });
  const note = ((t.match(/^NOT[ĂA]\s*:\s*([\s\S]{0,600})/im) || [])[1] || '').trim();
  return { ops, problems, truncated, note, empty: !heads.length };
}

// caută textul exact; dacă nu, încearcă ignorând spațiile de la capetele liniilor
function findLoose(src, search) {
  const i = src.indexOf(search);
  if (i >= 0) return src.indexOf(search, i + 1) >= 0 ? { many: true } : { start: i, end: i + search.length };
  // fără spațiile de la capete (o bucată dintr-o linie, ex. „  x = 1;”)
  const tr = search.trim();
  if (tr && !tr.includes('\n')) { const j = src.indexOf(tr); if (j >= 0) return src.indexOf(tr, j + 1) >= 0 ? { many: true } : { start: j, end: j + tr.length }; }
  const sl = search.split('\n').map(s => s.trim());
  while (sl.length && !sl[0]) sl.shift();
  while (sl.length && !sl[sl.length - 1]) sl.pop();
  if (!sl.length) return null;
  const lines = src.split('\n');
  const offs = []; let o = 0; for (const l of lines) { offs.push(o); o += l.length + 1; }
  const hits = [];
  for (let k = 0; k + sl.length <= lines.length; k++) {
    let ok = true;
    for (let j = 0; j < sl.length; j++) if (lines[k + j].trim() !== sl[j]) { ok = false; break; }
    if (ok) hits.push(k);
  }
  if (hits.length !== 1) return hits.length ? { many: true } : null;
  const k = hits[0];
  return { start: offs[k], end: offs[k + sl.length - 1] + lines[k + sl.length - 1].length };
}

// aplică operațiile; întoarce { files, applied, errors, tests }
function apply(files, ops) {
  const out = { ...files }, errors = [], tests = [];
  let applied = 0;
  for (const op of ops) {
    if (op.kind === 'test') { tests.push(op); continue; }
    if (!OK_PATH.test(op.path)) { errors.push(`${op.path}: cale nepermisă (doar litere mici, cifre, -_/. și extensii html/css/js/json/svg/md)`); continue; }
    if (op.kind === 'file') { out[op.path] = op.content; applied++; continue; }
    if (op.kind === 'delete') { if (op.path === 'index.html') errors.push('index.html nu poate fi șters'); else { delete out[op.path]; applied++; } continue; }
    const src = out[op.path];
    if (src == null) {
      if (!op.search.trim()) { out[op.path] = op.replace + '\n'; applied++; continue; }
      errors.push(`${op.path}: fișierul nu există (folosește ### FILE ca să-l creezi)`); continue;
    }
    if (!op.search.trim()) { errors.push(`${op.path}: SEARCH gol — pentru fișiere noi folosește ### FILE`); continue; }
    const f = findLoose(src, op.search);
    if (!f) { errors.push(`${op.path}: textul din SEARCH nu există în fișier. Început: ${JSON.stringify(op.search.slice(0, 90))}`); continue; }
    if (f.many) { errors.push(`${op.path}: textul din SEARCH apare de mai multe ori; include mai multe linii ca să fie unic. Început: ${JSON.stringify(op.search.slice(0, 90))}`); continue; }
    out[op.path] = src.slice(0, f.start) + op.replace + src.slice(f.end);
    applied++;
  }
  return { files: out, applied, errors, tests };
}

// leagă sursele într-un singur HTML: <link href="x.css"> și <script src="x.js"> locale devin inline
function bundle(files) {
  let html = files['index.html'];
  if (!html) return { error: 'lipsește index.html' };
  const missing = [];
  const norm = p => p.replace(/^\.\//, '').replace(/[?#].*$/, '');
  html = html.replace(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi, (tag, href) => {
    if (/^(https?:|data:|\/\/)/i.test(href) || !/stylesheet/i.test(tag)) return tag;
    const c = files[norm(href)];
    if (c == null) { missing.push(href); return tag; }
    return '<style data-src="' + norm(href) + '">\n' + c.replace(/<\/style/gi, '<\\/style') + '\n</style>';
  });
  html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a, src, b) => {
    if (/^(https?:|data:|\/\/)/i.test(src)) return tag;
    const c = files[norm(src)];
    if (c == null) { missing.push(src); return tag; }
    const attrs = (a + b).replace(/\s+(defer|async)\b/gi, '').trim();
    return '<script' + (attrs ? ' ' + attrs : '') + ' data-src="' + norm(src) + '">\n' + c.replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
  return { html, missing };
}

const size = files => Object.values(files).reduce((n, c) => n + Buffer.byteLength(c), 0);
const tree = files => Object.entries(files).map(([p, c]) => `- ${p} (${c.split('\n').length} linii)`).join('\n');

module.exports = { readSrc, writeSrc, parse, apply, bundle, size, tree, OK_PATH };
