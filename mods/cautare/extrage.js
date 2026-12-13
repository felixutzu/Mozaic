'use strict';
// Găsește: parcurgerea fișierelor și extragerea textului / amprentelor pozelor (pdftotext, unzip, tesseract, ffmpeg).
// Toate procesele rulează cu execFile (fără shell), câte unul odată, cu nice.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const DOC = new Set(['pdf', 'docx', 'odt', 'txt', 'md', 'rtf', 'csv']);
const POZA = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic']);
const MAX_SIZE = 50 * 1024 * 1024;
const MAX_TEXT = 20000;
const NICE = fs.existsSync('/usr/bin/nice') ? '/usr/bin/nice' : null;

// ---------- un singur proces odată ----------
let coada = Promise.resolve();
function rul(cmd, args, { timeout = 30000, binar = false, maxBuffer = 32 << 20 } = {}) {
  const treaba = () => new Promise(res => {
    const [c, a] = NICE ? [NICE, ['-n', '15', cmd, ...args]] : [cmd, args];
    execFile(c, a, { timeout, maxBuffer, encoding: binar ? 'buffer' : 'utf8', killSignal: 'SIGKILL' }, (err, out) => {
      res({ ok: !err, out: out == null ? (binar ? Buffer.alloc(0) : '') : out });
    });
  });
  const p = coada.then(treaba, treaba);
  coada = p.then(() => {}, () => {});
  return p;
}

const ext = f => path.extname(f).slice(1).toLowerCase();
const tipDupaExt = f => { const e = ext(f); return DOC.has(e) ? 'doc' : POZA.has(e) ? 'poza' : null; };

// ---------- parcurgerea ----------
// întoarce [{ cale (relativă, cu /), abs, mtime, size, tip }]
function listeaza(root) {
  const out = [];
  const merge = (dir, radacina) => {
    let ent;
    try { ent = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    if (!radacina && ent.some(e => e.name === 'package.json' || e.name === '.git')) return;   // proiect de cod
    for (const e of ent) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) { merge(abs, false); continue; }
      if (!e.isFile()) continue;
      const tip = tipDupaExt(e.name);
      if (!tip) continue;
      let st; try { st = fs.statSync(abs); } catch { continue; }
      if (st.size > MAX_SIZE) continue;
      out.push({ cale: path.relative(root, abs).split(path.sep).join('/'), abs, mtime: Math.round(st.mtimeMs), size: st.size, tip });
    }
  };
  merge(root, true);
  return out;
}

// ---------- text din documente ----------
const entitati = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const curataText = s => s.replace(/\r/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

function xmlLaText(xml) {
  return entitati(xml.replace(/<\/(w:p|text:p|text:h)>|<w:br\/>|<text:line-break\/>/g, '\n').replace(/<w:tab\/>|<text:tab\/>/g, ' ').replace(/<[^>]+>/g, ''));
}

function rtfLaText(s) {
  let out = '', adanc = 0, sari = -1;
  const SKIP = /^\{\\(\*|fonttbl|colortbl|stylesheet|info|pict|header|footer|object)/;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{') { adanc++; if (sari < 0 && SKIP.test(s.slice(i, i + 16))) sari = adanc; }
    else if (c === '}') { if (adanc === sari) sari = -1; adanc--; }
    else if (c === '\\') {
      const r = s.slice(i + 1, i + 40);
      let m;
      if ((m = /^'([0-9a-fA-F]{2})/.exec(r))) { if (sari < 0) out += String.fromCharCode(parseInt(m[1], 16)); i += 3; }
      else if ((m = /^u(-?\d+)\??/.exec(r))) { if (sari < 0) out += String.fromCharCode(+m[1] < 0 ? +m[1] + 65536 : +m[1]); i += m[0].length; }
      else if ((m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(r))) { if (sari < 0 && (m[1] === 'par' || m[1] === 'line')) out += '\n'; else if (sari < 0 && m[1] === 'tab') out += ' '; i += m[0].length; }
      else { if (sari < 0 && /[\\{}]/.test(r[0] || '')) out += r[0]; i += 1; }
    } else if (sari < 0 && c !== '\n' && c !== '\r') out += c;
  }
  return out;
}

async function textDoc(f) {
  const e = ext(f.abs);
  let t = '';
  if (e === 'pdf') {
    const r = await rul('pdftotext', ['-l', '30', '-enc', 'UTF-8', f.abs, '-'], { timeout: 60000 });
    t = r.out;
  } else if (e === 'docx' || e === 'odt') {
    const r = await rul('unzip', ['-p', f.abs, e === 'docx' ? 'word/document.xml' : 'content.xml'], { timeout: 30000 });
    t = xmlLaText(r.out);
  } else {
    let buf;
    try { const fd = fs.openSync(f.abs, 'r'); buf = Buffer.alloc(Math.min(f.size, 400000)); fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd); } catch { return ''; }
    t = buf.toString('utf8');
    if (e === 'rtf') t = rtfLaText(t);
  }
  return curataText(t).slice(0, MAX_TEXT);
}

// ---------- poze ----------
const nrLitere = s => (s.match(/\p{L}/gu) || []).length;

async function ocr(abs) {
  const r = await rul('tesseract', [abs, '-', '-l', 'ron+eng'], { timeout: 40000 });
  if (!r.ok) return '';
  const t = curataText(r.out);
  return nrLitere(t) >= 15 ? t.slice(0, MAX_TEXT) : '';
}

async function dhash(abs) {
  const r = await rul('ffmpeg', ['-v', 'error', '-i', abs, '-vf', 'scale=9:8,format=gray', '-frames:v', '1', '-f', 'rawvideo', '-'], { binar: true, timeout: 30000 });
  if (!r.ok || r.out.length < 72) return null;
  let bits = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += r.out[y * 9 + x] < r.out[y * 9 + x + 1] ? '1' : '0';
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

// varianța Laplacianului pe un cadru gri de 256x192 (imaginea e adusă la acest format fix)
async function claritate(abs) {
  const W = 256, H = 192;
  const r = await rul('ffmpeg', ['-v', 'error', '-i', abs, '-vf', `scale=${W}:${H},format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'], { binar: true, timeout: 30000 });
  if (!r.ok || r.out.length < W * H) return null;
  const p = r.out;
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const l = p[i - 1] + p[i + 1] + p[i - W] + p[i + W] - 4 * p[i];
    s += l; s2 += l * l; n++;
  }
  const m = s / n;
  return Math.round((s2 / n - m * m) * 10) / 10;
}

// data din EXIF (ffprobe), apoi din numele fișierului, apoi mtime → 'YYYY-MM-DDTHH:MM:SS'
async function dataPoza(f) {
  const r = await rul('ffprobe', ['-v', 'error', '-show_frames', '-read_intervals', '%+#1', '-show_entries', 'frame_tags', '-of', 'json', f.abs], { timeout: 15000 });
  if (r.ok) {
    try {
      const tags = JSON.parse(r.out).frames?.[0]?.tags || {};
      const k = Object.keys(tags).find(x => /DateTimeOriginal$/i.test(x)) || Object.keys(tags).find(x => /DateTime(Digitized)?$/i.test(x));
      const m = k && /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(tags[k]));
      if (m && +m[1] > 1990) return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    } catch { /* nimic */ }
  }
  const nm = /(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})[ _T-]?(\d{2})?[-_.]?(\d{2})?[-_.]?(\d{2})?/.exec(path.basename(f.abs));
  if (nm && +nm[2] >= 1 && +nm[2] <= 12 && +nm[3] >= 1 && +nm[3] <= 31) return `${nm[1]}-${nm[2]}-${nm[3]}T${nm[4] || '00'}:${nm[5] || '00'}:${nm[6] || '00'}`;
  return new Date(f.mtime).toISOString().slice(0, 19);
}

async function extrage(f) {
  const baza = { mtime: f.mtime, size: f.size, tip: f.tip, text: '', rezumat: '', etichete: [], descriere: '', dhash: null, claritate: null, data: new Date(f.mtime).toISOString().slice(0, 19), ai: false };
  if (f.tip === 'doc') baza.text = await textDoc(f);
  else {
    baza.data = await dataPoza(f);
    baza.text = await ocr(f.abs);
    baza.dhash = await dhash(f.abs);
    baza.claritate = await claritate(f.abs);
  }
  return baza;
}

// scanează ROOT și actualizează `fisiere` pe loc. opt: { opreste(), progres(n, total) }
async function scaneaza(root, fisiere, opt = {}) {
  const lista = listeaza(root);
  const prezente = new Set(lista.map(f => f.cale));
  let schimbari = 0;
  for (const c of Object.keys(fisiere)) if (!prezente.has(c)) { delete fisiere[c]; schimbari++; }
  const de_facut = lista.filter(f => { const o = fisiere[f.cale]; return !o || o.mtime !== f.mtime || o.size !== f.size; });
  let i = 0;
  for (const f of de_facut) {
    if (opt.opreste && opt.opreste()) break;
    try { fisiere[f.cale] = await extrage(f); schimbari++; } catch (e) { console.warn('cautare: ' + f.cale + ': ' + e.message); }
    if (opt.progres) opt.progres(++i, de_facut.length);
  }
  return { total: lista.length, noi: de_facut.length, schimbari };
}

module.exports = { listeaza, scaneaza, extrage, textDoc, rtfLaText, xmlLaText, rul };
