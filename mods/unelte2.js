'use strict';
// Unelte 2: convertor (ffmpeg), copii de siguranță, căutare în conținut, curățenie.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

module.exports = ctx => {
  const { ROOT, STATE, resolvePath, relOf, json, bodyJson } = ctx;
  const SJ = path.join(STATE, 'unelte2.json');
  const BK_DIR = path.join(STATE, 'backup');
  const IDX_F = path.join(STATE, 'unelte2-index.ndjson');
  const pad = n => String(n).padStart(2, '0');
  const fmtD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmtDT = d => fmtD(d) + '_' + pad(d.getHours()) + pad(d.getMinutes());
  const POST = req => req.method === 'POST';

  const TYPES = {
    video: 'mp4 mkv avi mov webm m4v ts m2ts mpg mpeg wmv flv 3gp vob ogv divx',
    audio: 'mp3 flac wav m4a ogg oga opus aac wma aiff aif mka',
    image: 'jpg jpeg png gif webp bmp tif tiff heic heif avif raw cr2 nef arw dng svg ico psd',
    archive: 'zip 7z rar tar gz tgz bz2 xz zst iso img cab dmg',
    doc: 'pdf doc docx xls xlsx ppt pptx odt ods odp txt md rtf epub mobi csv djvu',
    code: 'js mjs cjs jsx tsx py java c cpp h hpp cs go rs php rb sh html htm css scss json yml yaml toml xml sql kt swift lua',
  };
  const EXT2T = {}; for (const k in TYPES) for (const e of TYPES[k].split(' ')) EXT2T[e] = k;
  const extB = n => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(n); return m ? m[1].toLowerCase() : ''; };
  const typeOfExt = e => EXT2T[e] || 'other';
  const DEF_BK = { on: true, at: '03:30', days: [0, 1, 2, 3, 4, 5, 6], skipBig: false, exclTypes: { video: true }, custom: [], exclDirs: ['/Torente'], mode: 'exclude', inclDirs: [], maxOn: false, maxMB: 100, keepDaily: 7, keepWeekly: 4, v: 2, notice: false };
  const cleanDirs = a => [...new Set((Array.isArray(a) ? a : []).map(x => '/' + String(x).split('/').filter(Boolean).join('/')).filter(x => x !== '/' && !x.split('/').includes('..')))].slice(0, 100);
  const normBk = (b, cur) => {
    const o = Object.assign({}, cur);
    if (typeof b.on === 'boolean') o.on = b.on;
    if (/^\d\d:\d\d$/.test(b.at || '')) o.at = b.at;
    if (typeof b.skipBig === 'boolean') o.skipBig = b.skipBig;
    if (Array.isArray(b.days)) { const d = [...new Set(b.days.map(Number).filter(x => x >= 0 && x <= 6))]; if (d.length) o.days = d.sort(); }
    if (b.exclTypes && typeof b.exclTypes === 'object') { o.exclTypes = {}; for (const k in TYPES) if (b.exclTypes[k]) o.exclTypes[k] = true; }
    if (Array.isArray(b.custom)) o.custom = [...new Set(b.custom.map(x => String(x).toLowerCase().replace(/^\*?\./, '').trim()).filter(x => /^[a-z0-9]{1,8}$/.test(x)))].slice(0, 40);
    if (Array.isArray(b.exclDirs)) o.exclDirs = cleanDirs(b.exclDirs);
    if (Array.isArray(b.inclDirs)) o.inclDirs = cleanDirs(b.inclDirs);
    if (b.mode === 'include' || b.mode === 'exclude') o.mode = b.mode;
    if (typeof b.maxOn === 'boolean') o.maxOn = b.maxOn;
    if (+b.maxMB >= 1) o.maxMB = Math.min(1e6, Math.round(+b.maxMB));
    if (+b.keepDaily >= 1) o.keepDaily = Math.min(60, Math.round(+b.keepDaily));
    if (b.keepWeekly !== undefined && +b.keepWeekly >= 0) o.keepWeekly = Math.min(52, Math.round(+b.keepWeekly));
    return o;
  };

  let S = { backup: Object.assign({}, DEF_BK), history: [], lastAttemptDay: '', verified: {} };
  const hadFile = fs.existsSync(SJ);
  try {
    const old = JSON.parse(fs.readFileSync(SJ, 'utf8'));
    S = Object.assign(S, old);
    const ob = old.backup || {};
    S.backup = Object.assign({}, DEF_BK, ob);
    if (ob.v !== 2) { // prima rulare după actualizare: filmele și /Torente sunt excluse implicit, se arată un mesaj o singură dată
      S.backup.v = 2; S.backup.exclTypes = { video: true }; S.backup.exclDirs = ['/Torente'];
      if (ob.skipBig) { S.backup.maxOn = true; S.backup.maxMB = 2048; S.backup.skipBig = false; }
      S.backup.notice = hadFile;
      try { fs.writeFileSync(SJ, JSON.stringify(S)); } catch { /* ignorăm */ }
    }
  } catch { /* prima pornire */ }
  if (!S.verified) S.verified = {};
  const saveS = () => { try { fs.writeFileSync(SJ, JSON.stringify(S)); } catch { /* ignorăm */ } };

  const niceExec = (cmd, args, opt = {}) => new Promise((resolve, reject) => {
    execFile('nice', ['-n', '19', cmd, ...args], { maxBuffer: opt.max || 8e6, timeout: opt.timeout || 60000, encoding: 'utf8' }, (e, out) => e ? reject(e) : resolve(out));
  });

  // =========================================================================
  // 1. CONVERTOR
  // =========================================================================
  const jobs = []; // {id,recipe,name,state,pct,out,err,t0}
  const procs = new Map();
  let running = false;
  const uniq = async (dir, base, ext) => {
    let n = 0, p;
    do { p = path.join(dir, base + (n ? ' ' + (n + 1) : '') + ext); n++; } while (await fsp.access(p).then(() => true, () => false));
    return p;
  };
  const probe = f => new Promise(resolve => {
    execFile('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', f], { timeout: 20000, maxBuffer: 4e6 }, (e, out) => {
      if (e) return resolve(null);
      try {
        const j = JSON.parse(out); const v = (j.streams || []).find(s => s.codec_type === 'video' && !(s.disposition && s.disposition.attached_pic));
        resolve({ dur: +(j.format && j.format.duration) || 0, video: !!v, audio: (j.streams || []).some(s => s.codec_type === 'audio'), w: v && v.width, h: v && v.height });
      } catch { resolve(null); }
    });
  });
  const buildRecipe = (r, o, inp, outBase, info) => {
    const ss = o.start > 0 ? ['-ss', String(o.start)] : [];
    switch (r) {
      case 'mp3': return { ext: '.mp3', suf: '', args: ['-i', inp, '-vn', '-map_metadata', '0', '-c:a', 'libmp3lame', '-q:a', '2'], dur: info.dur };
      case 'ogg': return { ext: '.ogg', suf: '', args: ['-i', inp, '-vn', '-map_metadata', '0', '-c:a', 'libvorbis', '-q:a', '5'], dur: info.dur };
      case 'small': return { ext: '.mp4', suf: ' (720p)', args: ['-i', inp, '-map', '0:v:0', '-map', '0:a?', '-vf', "scale=-2:'min(720,ih)'", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'], dur: info.dur };
      case 'small480': return { ext: '.mp4', suf: ' (480p)', args: ['-i', inp, '-map', '0:v:0', '-map', '0:a?', '-vf', "scale=-2:'min(480,ih)'", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '29', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'], dur: info.dur };
      case 'mute': return { ext: path.extname(inp).toLowerCase() || '.mp4', suf: ' (fără sunet)', args: ['-i', inp, '-map', '0:v', '-an', '-c:v', 'copy'], dur: info.dur };
      case 'png': return { ext: '.png', suf: '', args: ['-i', inp, '-frames:v', '1'], dur: 0 };
      case 'rot90': return { ext: path.extname(inp).toLowerCase() || '.jpg', suf: ' (rotit)', args: ['-i', inp, '-vf', 'transpose=1', '-frames:v', '1', '-q:v', '2'], dur: 0 };
      case 'gif': {
        const len = Math.max(1, Math.min(30, o.len || 6));
        return { ext: '.gif', suf: '', args: [...ss, '-t', String(len), '-i', inp, '-vf', 'fps=12,scale=480:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', '-loop', '0'], dur: Math.min(len, Math.max(0.5, info.dur - (o.start || 0))) };
      }
      case 'trim': {
        const st = Math.max(0, o.start || 0), en = Math.min(info.dur || 1e9, o.end || info.dur);
        if (!(en > st)) throw new Error('Intervalul tăierii e gol.');
        const ext = path.extname(inp).toLowerCase() || '.mp4';
        return { ext, suf: ' (tăiat)', args: ['-ss', String(st), '-i', inp, '-t', String(en - st), '-map', '0', '-c', 'copy', '-avoid_negative_ts', 'make_zero'], pre: true, dur: en - st };
      }
      case 'frame': return { ext: '.jpg', suf: ' (cadru ' + Math.round(o.start || 0) + 's)', args: [...ss, '-i', inp, '-frames:v', '1', '-q:v', '2'], dur: 0 };
      case 'jpg': return { ext: '.jpg', suf: ' (mic)', args: ['-i', inp, '-vf', `scale='min(${o.max || 1600},iw)':-2`, '-q:v', '3', '-frames:v', '1'], dur: 0 };
      case 'webp': return { ext: '.webp', suf: ' (mic)', args: ['-i', inp, '-vf', `scale='min(${o.max || 1600},iw)':-2`, '-c:v', 'libwebp', '-q:v', '80', '-frames:v', '1'], dur: 0 };
      default: throw new Error('Rețetă necunoscută.');
    }
  };
  const runFfmpeg = (job, args, dur, onPct) => new Promise((resolve, reject) => {
    const p = spawn('nice', ['-n', '10', 'ffmpeg', '-hide_banner', '-nostdin', '-y', '-progress', 'pipe:1', '-nostats', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    procs.set(job.id, p);
    let buf = '', errTxt = '';
    p.stdout.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
        if (m && dur > 0) onPct(Math.min(0.99, (+m[1] / 1e6) / dur));
        const sp = /^speed=\s*([\d.]+)x/.exec(line); if (sp) job.speed = +sp[1];
      }
    });
    p.stderr.on('data', d => { errTxt = (errTxt + d).slice(-1500); });
    p.on('error', reject);
    p.on('close', (code, sig) => { procs.delete(job.id); if (job.cancel) reject(Object.assign(new Error('anulat'), { cancelled: true })); else if (code === 0) resolve(); else reject(new Error(errTxt.split('\n').filter(Boolean).slice(-2).join(' ') || 'ffmpeg a eșuat (' + (code || sig) + ')')); });
  });
  async function runJob(job) {
    job.state = 'run'; job.t0 = Date.now();
    const files = job.files, outs = [];
    try {
      for (let i = 0; i < files.length; i++) {
        if (job.cancel) throw Object.assign(new Error('anulat'), { cancelled: true });
        const src = resolvePath(files[i]);
        const info = (await probe(src)) || { dur: 0 };
        const dir = job.batch ? path.join(path.dirname(src), 'Micșorate') : path.dirname(src);
        if (job.batch) await fsp.mkdir(dir, { recursive: true });
        const base = path.basename(src, path.extname(src));
        const rc = buildRecipe(job.recipe, job.opts, src, base, info);
        const out = await uniq(dir, base + rc.suf, rc.ext);
        const tmp = out + '.part' + rc.ext;
        const base0 = i / files.length, span = 1 / files.length;
        let sp = 0;
        try {
          await runFfmpeg(job, rc.args.concat([tmp]), rc.dur || 0, p => { sp = Math.max(sp, p); job.pct = Math.max(job.pct, base0 + span * sp); });
          await fsp.rename(tmp, out); outs.push(relOf(out));
          try { job.inSize = (job.inSize || 0) + (await fsp.stat(src)).size; job.outSize = (job.outSize || 0) + (await fsp.stat(out)).size; } catch { /* ignorăm */ }
          job.pct = base0 + span;
        } catch (e) { await fsp.rm(tmp, { force: true }); throw e; }
      }
      job.state = 'done'; job.pct = 1; job.outs = outs; job.out = outs[0];
    } catch (e) {
      job.state = e.cancelled ? 'cancel' : 'error'; job.err = e.cancelled ? '' : e.message;
    }
    job.t1 = Date.now();
  }
  async function pump() {
    if (running) return; running = true;
    try { for (let j; (j = jobs.find(x => x.state === 'wait')); ) await runJob(j); } finally { running = false; }
  }
  const trimJobs = () => { while (jobs.length > 30) { const i = jobs.findIndex(j => j.state !== 'wait' && j.state !== 'run'); if (i < 0) break; jobs.splice(i, 1); } };

  // =========================================================================
  // 2. COPII DE SIGURANȚĂ
  // =========================================================================
  let bk = null; // copia în lucru
  const EXCL = ['./.mozaic/versions', './.mozaic/trash', './.mozaic/clip', './.mozaic/cache'];
  const EXCL_NAMES = ['.cache', 'node_modules', '__pycache__'];
  const relS = f => '/' + path.relative(ROOT, f).split(path.sep).join('/');
  async function walkAll(dir, cb, depth = 0, skip) {
    let ents; try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const f = path.join(dir, e.name);
      if (skip && skip(e, f, depth)) continue;
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) await walkAll(f, cb, depth + 1, skip);
      else if (e.isFile()) { let st; try { st = await fsp.stat(f); } catch { continue; } await cb(f, st); }
    }
  }
  const baseSkip = (e, f) => e.isDirectory() && (EXCL.includes('.' + relS(f)) || EXCL_NAMES.includes(e.name));
  const under = (p, d) => p === d || p.startsWith(d + '/');
  // filtrul unic folosit și de previzualizare, și de copia reală: întoarce null (intră) sau motivul excluderii
  function makeFilter(cfg) {
    const exTypes = new Set(Object.keys(TYPES).filter(k => cfg.exclTypes && cfg.exclTypes[k]));
    const custom = new Set(cfg.custom || []);
    const maxB = cfg.maxOn ? cfg.maxMB * 1048576 : (cfg.skipBig ? 2 * 1024 ** 3 : 0);
    const ex = cfg.exclDirs || [], inc = cfg.mode === 'include' ? (cfg.inclDirs || []) : null;
    return (rel, size) => {
      if (inc && !inc.some(d => under(rel, d))) return 'out';
      const d = ex.find(x => under(rel, x)); if (d) return 'dir:' + d;
      const e = extB(rel);
      if (e && custom.has(e)) return 'ext:' + e;
      const t = typeOfExt(e); if (exTypes.has(t)) return 'type:' + t;
      if (maxB && size > maxB) return 'size';
      return null;
    };
  }
  try { for (const n of fs.readdirSync(BK_DIR)) if (n.endsWith('.part')) fs.rmSync(path.join(BK_DIR, n), { force: true }); } catch { /* nimic */ }
  const metaP = n => path.join(BK_DIR, n.replace(/\.tar\.gz$/, '.json'));
  async function listBackups() {
    await fsp.mkdir(BK_DIR, { recursive: true }).catch(() => { });
    const out = [];
    for (const n of await fsp.readdir(BK_DIR).catch(() => [])) {
      const m = /^mozaic-(\d{4})-(\d\d)-(\d\d)_(\d\d)(\d\d)\.tar\.gz$/.exec(n); if (!m) continue;
      const st = await fsp.stat(path.join(BK_DIR, n)).catch(() => null); if (!st) continue;
      let meta = null; try { meta = JSON.parse(await fsp.readFile(metaP(n), 'utf8')); } catch { /* copie veche, fără metadate */ }
      out.push({ name: n, size: st.size, t: new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime(), mtime: st.mtimeMs, meta, verified: S.verified[n] || null });
    }
    return out.sort((a, b) => b.t - a.t);
  }
  async function retention() {
    const list = await listBackups(); const keep = new Set(); const days = new Set(); const weeks = new Set();
    const kd = S.backup.keepDaily || 7, kw = S.backup.keepWeekly === undefined ? 4 : S.backup.keepWeekly;
    for (const b of list) { const d = fmtD(new Date(b.t)); if (days.size < kd && !days.has(d)) { days.add(d); keep.add(b.name); } }
    const wk = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fmtD(d); };
    for (const b of list) { if (keep.has(b.name)) continue; const w = wk(b.t); if (weeks.size < kw && !weeks.has(w)) { weeks.add(w); keep.add(b.name); } }
    for (const b of list) if (!keep.has(b.name)) { await fsp.rm(path.join(BK_DIR, b.name), { force: true }); await fsp.rm(metaP(b.name), { force: true }); delete S.verified[b.name]; }
  }
  async function runBackup(manual) {
    if (bk) return false;
    const now = new Date(); const name = `mozaic-${fmtDT(now)}.tar.gz`;
    const final = path.join(BK_DIR, name), tmp = final + '.part';
    bk = { name, state: 'run', pct: 0, bytes: 0, total: 0, files: 0, t0: Date.now(), manual: !!manual, cancel: false, phase: 'numărare', skipped: 0, skippedBytes: 0 };
    S.lastAttemptDay = fmtD(now); saveS();
    const rec = { t: Date.now(), name, ok: false, size: 0, dur: 0, manual: !!manual };
    let tarP = null;
    bk.kill = () => { try { tarP && tarP.kill('SIGTERM'); } catch { /* gata */ } };
    const cfg = JSON.parse(JSON.stringify(S.backup)); const filt = makeFilter(cfg);
    const exFile = path.join(STATE, 'unelte2-list.bin');
    try {
      await fsp.mkdir(BK_DIR, { recursive: true });
      const list = []; const reasons = {};
      const skip = (e, f) => baseSkip(e, f) || (e.isDirectory() && (cfg.exclDirs || []).some(d => relS(f) === d));
      const roots = cfg.mode === 'include' ? (cfg.inclDirs || []).map(d => { try { return resolvePath(d); } catch { return null; } }).filter(Boolean) : [ROOT];
      for (const root of roots) {
        const st0 = await fsp.stat(root).catch(() => null); if (!st0 || !st0.isDirectory()) continue;
        await walkAll(root, async (f, st) => {
          if (bk.cancel) return;
          const rel = relS(f); const why = filt(rel, st.size);
          if (why) { bk.skipped++; bk.skippedBytes += st.size; const k = why === 'size' ? 'size' : why; const r = reasons[k] || (reasons[k] = { n: 0, s: 0 }); r.n++; r.s += st.size; return; }
          list.push('.' + rel); bk.total += st.size; bk.files++;
          if (list.length % 2000 === 0) await new Promise(r => setImmediate(r));
        }, 0, skip);
      }
      if (bk.cancel) throw Object.assign(new Error('anulat'), { cancelled: true });
      if (!list.length) throw new Error('Nu a rămas niciun fișier de copiat. Verifică excluderile.');
      bk.phase = 'arhivare';
      await fsp.writeFile(exFile, list.join('\0') + '\0');
      const args = ['-n', '19', 'tar', '-C', ROOT, '-cf', '-', '--warning=no-file-changed', '--ignore-failed-read', '--null', '--no-recursion', '-T', exFile];
      await new Promise((resolve, reject) => {
        tarP = spawn('nice', args, { stdio: ['ignore', 'pipe', 'pipe'] });
        let errT = '';
        const gz = zlib.createGzip({ level: 6 }); const w = fs.createWriteStream(tmp);
        tarP.stdout.on('data', d => { bk.bytes += d.length; bk.pct = bk.total ? Math.min(0.99, bk.bytes / (bk.total * 1.02 + 1e5)) : 0; });
        tarP.stderr.on('data', d => { errT = (errT + d).slice(-800); });
        tarP.stdout.pipe(gz).pipe(w);
        tarP.on('error', reject); w.on('error', reject);
        let code = null, fin = false;
        const done = () => { if (code === null || !fin) return; if (bk.cancel) reject(Object.assign(new Error('anulat'), { cancelled: true })); else if (code === 0 || code === 1) resolve(); else reject(new Error(errT.trim().split('\n').pop() || 'tar a eșuat (' + code + ')')); };
        tarP.on('close', c => { code = c; done(); });
        w.on('finish', () => { fin = true; done(); });
      });
      await fsp.rename(tmp, final);
      const st = await fsp.stat(final);
      bk.phase = 'verific';
      await niceExec('gzip', ['-t', final], { timeout: 600000 });
      rec.ok = true; rec.size = st.size; bk.pct = 1; bk.state = 'done';
      const meta = { t: Date.now(), files: bk.files, bytes: bk.total, skipped: bk.skipped, skippedBytes: bk.skippedBytes, reasons, mode: cfg.mode, exclTypes: cfg.exclTypes, exclDirs: cfg.exclDirs, inclDirs: cfg.mode === 'include' ? cfg.inclDirs : [], maxMB: cfg.maxOn ? cfg.maxMB : 0, custom: cfg.custom };
      await fsp.writeFile(metaP(name), JSON.stringify(meta)).catch(() => { });
      rec.skipped = bk.skipped; rec.skippedBytes = bk.skippedBytes;
      await retention();
    } catch (e) {
      await fsp.rm(tmp, { force: true }).catch(() => { });
      if (e.cancelled) { bk.state = 'cancel'; rec.err = 'anulată'; }
      else { bk.state = 'error'; bk.err = e.message; rec.err = e.message; try { ctx.notify('Copia de siguranță a eșuat', String(e.message).slice(0, 180), { kind: 'warn' }); } catch { /* ignorăm */ } }
    }
    await fsp.rm(exFile, { force: true }).catch(() => { });
    rec.dur = Date.now() - bk.t0; rec.files = bk.files;
    S.history = [rec, ...S.history].slice(0, 30); saveS();
    const fin = bk; setTimeout(() => { if (bk === fin) bk = null; }, 15000);
    return true;
  }
  setInterval(() => {
    try {
      const b = S.backup; if (!b.on || bk) return;
      const n = new Date(); const [hh, mm] = String(b.at || '03:30').split(':').map(Number);
      if ((b.days || []).length && !b.days.includes(n.getDay())) return;
      if (S.lastAttemptDay !== fmtD(n) && (n.getHours() * 60 + n.getMinutes()) >= hh * 60 + mm) runBackup(false);
    } catch { /* ignorăm */ }
  }, 60000);

  async function bkStatus() {
    const list = await listBackups();
    let free = null, total = null;
    try { const s = fs.statfsSync(STATE); free = s.bavail * s.bsize; total = s.blocks * s.bsize; } catch { /* nu se poate */ }
    return {
      settings: S.backup, list, used: list.reduce((a, b) => a + b.size, 0), free, total, history: S.history.slice(0, 8),
      last: S.history.find(h => h.ok) || null, lastFail: S.history[0] && !S.history[0].ok && S.history[0].err !== 'anulată' ? S.history[0] : null,
      run: bk && { name: bk.name, state: bk.state, pct: bk.pct, err: bk.err, files: bk.files, phase: bk.phase, bytes: bk.bytes, total: bk.total, t0: bk.t0, manual: bk.manual, skipped: bk.skipped, skippedBytes: bk.skippedBytes },
    };
  }
  const bkPath = n => { if (!/^mozaic-\d{4}-\d\d-\d\d_\d{4}\.tar\.gz$/.test(String(n))) throw Object.assign(new Error('nume invalid'), { code: 400 }); return path.join(BK_DIR, n); };

  // --- scanare pentru previzualizare (index în memorie, valabil 10 minute)
  let scan = { state: 'none', files: 0, t: 0, idx: [], ext: new Map() };
  async function runScan(force) {
    if (scan.state === 'run') return;
    if (!force && scan.state === 'done' && Date.now() - scan.t < 10 * 60000) return;
    const job = scan = { state: 'run', files: 0, t: Date.now(), idx: [], ext: new Map() };
    try {
      await walkAll(ROOT, async (f, st) => {
        const rel = relS(f); job.idx.push([rel, st.size]); job.files++;
        const e = extB(rel) || '-'; const x = job.ext.get(e) || job.ext.set(e, { n: 0, s: 0 }).get(e); x.n++; x.s += st.size;
        if (job.files % 1500 === 0) await new Promise(r => setImmediate(r));
      }, 0, baseSkip);
      job.state = 'done'; job.t = Date.now();
    } catch (e) { job.state = 'error'; job.err = e.message; }
  }
  function previewOf(cfg) {
    const filt = makeFilter(cfg); const types = {}; for (const k of [...Object.keys(TYPES), 'other']) types[k] = { n: 0, s: 0 };
    let n = 0, s = 0, xn = 0, xs = 0; const reasons = {}; const exTop = [], inTop = [];
    for (const [p, sz] of scan.idx) {
      const t = types[typeOfExt(extB(p))]; t.n++; t.s += sz;
      const why = filt(p, sz);
      if (why) {
        xn++; xs += sz; const r = reasons[why] || (reasons[why] = { n: 0, s: 0 }); r.n++; r.s += sz;
        if (exTop.length < 8 || sz > exTop[exTop.length - 1][1]) { exTop.push([p, sz, why]); exTop.sort((a, b) => b[1] - a[1]); if (exTop.length > 8) exTop.pop(); }
      } else {
        n++; s += sz;
        if (inTop.length < 6 || sz > inTop[inTop.length - 1][1]) { inTop.push([p, sz]); inTop.sort((a, b) => b[1] - a[1]); if (inTop.length > 6) inTop.pop(); }
      }
    }
    const custom = {}; for (const e of cfg.custom || []) { const x = scan.ext.get(e); custom[e] = x ? { n: x.n, s: x.s } : { n: 0, s: 0 }; }
    return { files: n, bytes: s, exFiles: xn, exBytes: xs, reasons: Object.entries(reasons).map(([k, v]) => ({ k, ...v })).sort((a, b) => b.s - a.s), types, custom, exTop: exTop.map(([p, sz, k]) => ({ p, s: sz, k })), inTop: inTop.map(([p, sz]) => ({ p, s: sz })), est: Math.round(s * 0.6), total: scan.files, t: scan.t };
  }
  function dirsOf(prefix) {
    const pre = prefix === '/' ? '/' : prefix + '/'; const m = new Map();
    for (const [p, sz] of scan.idx) {
      if (!p.startsWith(pre)) continue;
      const rest = p.slice(pre.length); const i = rest.indexOf('/'); if (i < 0) continue;
      const nm = rest.slice(0, i); const x = m.get(nm) || m.set(nm, { n: 0, s: 0, sub: false }).get(nm); x.n++; x.s += sz; if (rest.indexOf('/', i + 1) >= 0) x.sub = true;
    }
    return [...m.entries()].map(([name, v]) => ({ name, path: pre + name, n: v.n, s: v.s, sub: v.sub })).sort((a, b) => b.s - a.s).slice(0, 80);
  }

  // --- listarea conținutului unei copii (cache pentru ultima deschisă)
  let bkIdx = { name: '', items: [] };
  async function bkItems(name) {
    if (bkIdx.name === name) return bkIdx.items;
    const f = bkPath(name);
    const items = await new Promise((resolve, reject) => {
      const p = spawn('nice', ['-n', '19', 'tar', '-tzvf', f, '--quoting-style=literal'], { stdio: ['ignore', 'pipe', 'ignore'] });
      let buf = ''; const out = [];
      const feed = line => { const m = /^(\S)\S*\s+\S+\s+(\d+)\s+(\d{4}-\d\d-\d\d \d\d:\d\d)\s+(.*)$/.exec(line); if (!m || m[1] === 'd' || m[1] === 'l') return; out.push([m[4].replace(/^\.\//, ''), +m[2], m[3]]); };
      p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { feed(buf.slice(0, i)); buf = buf.slice(i + 1); } });
      p.on('close', () => resolve(out)); p.on('error', reject);
      setTimeout(() => p.kill(), 300000);
    });
    bkIdx = { name, items }; return items;
  }
  const vjobs = new Map();
  async function verifyBackup(name) {
    const f = bkPath(name); const j = { state: 'run', t0: Date.now(), n: 0 }; vjobs.set(name, j);
    try {
      await niceExec('gzip', ['-t', f], { timeout: 900000 });
      await new Promise((resolve, reject) => {
        const p = spawn('nice', ['-n', '19', 'tar', '-tzf', f], { stdio: ['ignore', 'pipe', 'pipe'] }); let err = '';
        p.stdout.on('data', d => { for (let i = 0; i < d.length; i++) if (d[i] === 10) j.n++; });
        p.stderr.on('data', d => { err = (err + d).slice(-300); });
        p.on('error', reject); p.on('close', c => c === 0 ? resolve() : reject(new Error(err.trim().split('\n').pop() || 'arhiva e deteriorată')));
      });
      j.state = 'done'; S.verified[name] = { t: Date.now(), ok: true, n: j.n };
    } catch (e) { j.state = 'error'; j.err = String(e.message).slice(0, 200); S.verified[name] = { t: Date.now(), ok: false, err: j.err }; }
    saveS(); j.t1 = Date.now();
  }

  // =========================================================================
  // 3. CĂUTARE ÎN CONȚINUT
  // =========================================================================
  const TXT_EXT = new Set('txt md markdown csv tsv srt vtt log json xml yml yaml ini conf cfg toml tex rst js mjs ts tsx jsx py c h cpp hpp cs java kt go rs rb php sh bash css scss sql lua swift pl r gd vue svelte'.split(' '));
  const HTML_EXT = new Set(['html', 'htm', 'xhtml']);
  const ZIPX = new Set(['docx', 'odt', 'epub', 'pptx']);
  const MAX_FILE = 80 * 1024 * 1024, TXT_CAP = 600 * 1024, TOTAL_CAP = 250 * 1024 * 1024;
  const idx = new Map(); // path -> {m,s,t,n}
  let idxBytes = 0;
  const normChar = c => { const d = c.normalize('NFD')[0].toLowerCase(); return d.length === 1 ? d : c.toLowerCase()[0] || c; };
  const norm = s => { let o = ''; for (const c of s) { const n = normChar(c); o += n.length === 1 ? n : c; } return o; };
  // „norm” trebuie să păstreze lungimea (în unități UTF-16) ca să mapăm fragmentele
  const normSafe = s => { const r = norm(s); return r.length === s.length ? r : s.toLowerCase().replace(/[^\u0000-\u007f]/g, ch => { const x = ch.normalize('NFD')[0].toLowerCase(); return x.length === 1 ? x : '?'; }); };
  try {
    for (const line of fs.readFileSync(IDX_F, 'utf8').split('\n')) {
      if (!line) continue;
      try { const o = JSON.parse(line); idx.set(o.p, { m: o.m, s: o.s, t: o.t, n: normSafe(o.t) }); idxBytes += o.t.length; } catch { /* linie stricată */ }
    }
  } catch { /* fără index încă */ }
  const ft = { state: 'idle', done: 0, total: 0, t0: 0, last: 0, err: '' };
  const decode = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const stripTags = s => decode(s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|li|h\d|tr|br|text:p|w:p|a:p)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
  const clean = s => s.replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  async function extract(f, ext, size) {
    if (TXT_EXT.has(ext) || HTML_EXT.has(ext)) {
      const fh = await fsp.open(f, 'r');
      try { const b = Buffer.alloc(Math.min(size, 2 * 1024 * 1024)); const { bytesRead } = await fh.read(b, 0, b.length, 0); let t = b.slice(0, bytesRead).toString('utf8');
        if (HTML_EXT.has(ext)) t = stripTags(t);
        else if (ext === 'srt' || ext === 'vtt') t = t.replace(/^\d+\s*$/gm, '').replace(/^[\d:.,]+\s*-->.*$/gm, '').replace(/^WEBVTT.*$/m, '').replace(/<[^>]+>/g, '');
        return clean(t); } finally { await fh.close(); }
    }
    if (ext === 'pdf') return clean(await niceExec('pdftotext', ['-q', '-l', '400', '-enc', 'UTF-8', f, '-'], { max: 6e6, timeout: 90000 }));
    if (ext === 'docx') return clean(stripTags(await niceExec('unzip', ['-p', f, 'word/document.xml'], { max: 20e6 })));
    if (ext === 'odt') return clean(stripTags(await niceExec('unzip', ['-p', f, 'content.xml'], { max: 20e6 })));
    if (ext === 'pptx') return clean(stripTags(await niceExec('unzip', ['-p', f, 'ppt/slides/slide*.xml'], { max: 20e6 })));
    if (ext === 'epub') return clean(stripTags(await niceExec('unzip', ['-p', f, '*.xhtml', '*.html', '*.htm'], { max: 30e6, timeout: 60000 })));
    return null;
  }
  const extOf = n => path.extname(n).slice(1).toLowerCase();
  const indexable = ext => TXT_EXT.has(ext) || HTML_EXT.has(ext) || ZIPX.has(ext) || ext === 'pdf';
  async function persist() {
    const tmp = IDX_F + '.tmp'; const ws = fs.createWriteStream(tmp);
    for (const [p, v] of idx) ws.write(JSON.stringify({ p, m: v.m, s: v.s, t: v.t }) + '\n');
    await new Promise(r => ws.end(r)); await fsp.rename(tmp, IDX_F);
  }
  async function reindex() {
    if (ft.state === 'run') return; ft.state = 'run'; ft.done = 0; ft.total = 0; ft.t0 = Date.now(); ft.err = '';
    try {
      const cand = [];
      await walkAll(ROOT, (f, st) => { const rel = relOf(f); if (indexable(extOf(f)) && st.size <= MAX_FILE && st.size > 0) cand.push({ f, rel, st }); }, 0,
        (e) => e.name.startsWith('.') || e.name === 'node_modules');
      const seen = new Set(cand.map(c => c.rel)); let changed = false;
      for (const p of [...idx.keys()]) if (!seen.has(p)) { idxBytes -= idx.get(p).t.length; idx.delete(p); changed = true; }
      const todo = cand.filter(c => { const o = idx.get(c.rel); return !o || o.m !== Math.floor(c.st.mtimeMs) || o.s !== c.st.size; });
      ft.total = todo.length;
      for (const c of todo) {
        ft.done++;
        const ext = extOf(c.f); let text = '';
        if (idxBytes < TOTAL_CAP) { try { text = (await extract(c.f, ext, c.st.size)) || ''; } catch { text = ''; } }
        if (text.length > TXT_CAP) text = text.slice(0, TXT_CAP);
        const old = idx.get(c.rel); if (old) idxBytes -= old.t.length;
        idx.set(c.rel, { m: Math.floor(c.st.mtimeMs), s: c.st.size, t: text, n: normSafe(text) }); idxBytes += text.length; changed = true;
        await new Promise(r => setTimeout(r, 15));
        if (ft.done % 200 === 0) await persist().catch(() => { });
      }
      if (changed) await persist().catch(() => { });
      ft.state = 'idle'; ft.last = Date.now();
    } catch (e) { ft.state = 'idle'; ft.err = e.message; }
  }
  setTimeout(reindex, 25000); setInterval(reindex, 30 * 60e3);
  function search(q, limit = 40) {
    const toks = [...new Set(normSafe(String(q || '')).split(/[^\p{L}\p{N}]+/u).filter(t => t.length >= 2))].slice(0, 8);
    if (!toks.length) return { items: [], total: 0 };
    const res = [];
    for (const [p, v] of idx) {
      const n = v.n; let cnt = 0, first = -1, ok = true; const nameN = normSafe(path.basename(p));
      let nameHit = 0;
      for (const t of toks) {
        let c = 0, i = -1; while ((i = n.indexOf(t, i + 1)) >= 0 && c < 5000) { if (first < 0 || (t === toks[0] && c === 0)) first = first < 0 ? i : Math.min(first, i); c++; }
        const nh = nameN.includes(t); if (nh) nameHit++;
        if (!c && !nh) { ok = false; break; }
        cnt += c;
      }
      if (!ok) continue;
      let at = first; if (at < 0) at = 0;
      const a = Math.max(0, at - 70), b = Math.min(v.t.length, at + 150);
      let snip = v.t.slice(a, b).replace(/\s+/g, ' ');
      const sn = normSafe(v.t.slice(a, b)).replace(/\s+/g, ' ');
      const marks = [];
      for (const t of toks) { let i = -1; while ((i = sn.indexOf(t, i + 1)) >= 0) marks.push([i, i + t.length]); }
      marks.sort((x, y) => x[0] - y[0]);
      let o = '', pos = 0;
      for (const [s0, e0] of marks) { if (s0 < pos) continue; o += snip.slice(pos, s0) + '\u0001' + snip.slice(s0, e0) + '\u0002'; pos = e0; }
      o += snip.slice(pos);
      res.push({ path: p, name: path.basename(p), count: cnt, snip: (a > 0 ? '…' : '') + o + (b < v.t.length ? '…' : ''), score: cnt + nameHit * 50, mtime: v.m, size: v.s });
    }
    res.sort((x, y) => y.score - x.score);
    return { items: res.slice(0, limit), total: res.length };
  }

  // =========================================================================
  // 4. CURĂȚENIE
  // =========================================================================
  let cl = null;
  const JUNK = /(^~\$|\.tmp$|\.temp$|\.part$|\.crdownload$|\.swp$|~$|^\.DS_Store$|^Thumbs\.db$|^desktop\.ini$)/i;
  const hashFile = (f, limit) => new Promise((resolve, reject) => {
    const h = crypto.createHash('sha1'); const rs = fs.createReadStream(f, limit ? { start: 0, end: limit - 1 } : {});
    rs.on('data', d => h.update(d)); rs.on('end', () => resolve(h.digest('hex'))); rs.on('error', reject);
  });
  async function analyze() {
    if (cl && cl.state === 'run') return;
    cl = { state: 'run', phase: 'scanez fișierele', pct: 0, t0: Date.now(), files: 0 };
    const job = cl;
    try {
      const all = [];
      await walkAll(ROOT, async (f, st) => {
        all.push({ p: relOf(f), s: st.size, m: st.mtimeMs }); job.files = all.length;
        if (all.length % 500 === 0) await new Promise(r => setImmediate(r));
      }, 0, e => e.name.startsWith('.') || e.name === 'node_modules');
      const big = [...all].sort((a, b) => b.s - a.s).slice(0, 40).filter(x => x.s > 1024 * 1024);
      const junk = all.filter(x => x.s === 0 || JUNK.test(path.basename(x.p))).slice(0, 400);
      const cut = Date.now() - 30 * 864e5;
      const old = all.filter(x => /\/(downloads|descărcări|descarcari|download)\//i.test(x.p) && x.m < cut && x.s > 0).sort((a, b) => b.s - a.s).slice(0, 400);
      job.phase = 'caut duplicate'; job.pct = 0.2;
      const bySize = new Map();
      for (const x of all) if (x.s >= 1024) { const a = bySize.get(x.s); if (a) a.push(x); else bySize.set(x.s, [x]); }
      const groups = [...bySize.values()].filter(g => g.length > 1);
      const work = groups.reduce((a, g) => a + g.length * (g[0].s > 1e6 ? 1 : 0.3), 0) || 1; let doneW = 0;
      const dups = [];
      for (const g of groups) {
        const byPart = new Map();
        for (const x of g) {
          try { const k = await hashFile(resolvePath(x.p), 65536); (byPart.get(k) || byPart.set(k, []).get(k)).push(x); } catch { /* dispare */ }
          doneW += 0.3; job.pct = 0.2 + 0.78 * Math.min(1, doneW / work);
        }
        for (const pg of byPart.values()) {
          if (pg.length < 2) continue;
          const byFull = new Map();
          for (const x of pg) {
            try { const k = g[0].s <= 65536 ? 'same' : await hashFile(resolvePath(x.p)); (byFull.get(k) || byFull.set(k, []).get(k)).push(x); } catch { /* dispare */ }
            if (g[0].s > 65536) { doneW += 0.7; job.pct = 0.2 + 0.78 * Math.min(1, doneW / work); }
          }
          for (const fg of byFull.values()) if (fg.length > 1) dups.push({ size: fg[0].s, files: fg.sort((a, b) => a.m - b.m).map(x => ({ path: x.p, mtime: x.m })) });
        }
        await new Promise(r => setImmediate(r));
      }
      dups.sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1));
      const sp = new Map(), ty = {};
      for (const x of all) {
        const seg = x.p.split('/').filter(Boolean); const top = seg.length > 1 ? '/' + seg[0] : '/';
        const e = sp.get(top) || sp.set(top, { p: top, s: 0, n: 0, kids: new Map() }).get(top); e.s += x.s; e.n++;
        if (seg.length > 2) { const kp = top + '/' + seg[1]; const k = e.kids.get(kp) || e.kids.set(kp, { p: kp, s: 0, n: 0 }).get(kp); k.s += x.s; k.n++; }
        const t = typeOfExt(extB(x.p)); const y = ty[t] || (ty[t] = { s: 0, n: 0 }); y.s += x.s; y.n++;
      }
      const space = [...sp.values()].sort((a, b) => b.s - a.s).slice(0, 14).map(e => ({ p: e.p, s: e.s, n: e.n, kids: [...e.kids.values()].sort((a, b) => b.s - a.s).slice(0, 6) }));
      const cut2 = Date.now() - 365 * 864e5;
      const stale = all.filter(x => x.m < cut2 && x.s > 20 * 1048576).sort((a, b) => b.s - a.s).slice(0, 200);
      const reclaim = dups.reduce((a, g) => a + g.size * (g.files.length - 1), 0) + junk.reduce((a, x) => a + x.s, 0);
      job.res = { dups: dups.slice(0, 300), big, old, junk, stale, space, types: ty, reclaim, scanned: all.length, totalSize: all.reduce((a, b) => a + b.s, 0), t: Date.now() };
      job.state = 'done'; job.pct = 1;
    } catch (e) { job.state = 'error'; job.err = e.message; }
  }

  // =========================================================================
  // Rute
  // =========================================================================
  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/unelte/')) return false;
      const q = url.searchParams;
      try {
        // --- convertor
        if (route === '/unelte/conv/probe') {
          const f = resolvePath(q.get('path')); const st = await fsp.stat(f);
          return json(res, 200, { info: await probe(f), size: st.size });
        }
        if (route === '/unelte/conv/start' && POST(req)) {
          const b = await bodyJson(req);
          const files = (Array.isArray(b.paths) ? b.paths : [b.path]).filter(Boolean).slice(0, 200);
          if (!files.length) return json(res, 400, { error: 'Alege un fișier.' });
          for (const f of files) { const r = resolvePath(f); if (!(await fsp.stat(r)).isFile()) return json(res, 400, { error: 'Nu e un fișier.' }); }
          const o = b.opts || {};
          const job = { id: crypto.randomBytes(5).toString('hex'), recipe: String(b.recipe), name: path.basename(files[0]) + (files.length > 1 ? ` și încă ${files.length - 1}` : ''), files, batch: files.length > 1, opts: { start: +o.start || 0, end: +o.end || 0, len: +o.len || 0, max: Math.max(100, Math.min(8000, +o.max || 1600)) }, state: 'wait', pct: 0, t: Date.now() };
          jobs.push(job); trimJobs(); pump();
          return json(res, 200, { id: job.id });
        }
        if (route === '/unelte/conv/jobs') return json(res, 200, { jobs: jobs.slice(-12).reverse().map(j => ({ id: j.id, recipe: j.recipe, name: j.name, state: j.state, pct: j.pct, speed: j.speed, err: j.err, out: j.out, outs: j.outs && j.outs.length, inSize: j.inSize, outSize: j.outSize, recipe: j.recipe, t: j.t, t0: j.t0, t1: j.t1 })) });
        if (route === '/unelte/conv/cancel' && POST(req)) {
          const b = await bodyJson(req); const j = jobs.find(x => x.id === b.id);
          if (j) { if (j.state === 'wait') j.state = 'cancel'; else if (j.state === 'run') { j.cancel = true; const p = procs.get(j.id); if (p) p.kill('SIGTERM'); } }
          return json(res, 200, { ok: true });
        }
        // --- backup
        if (route === '/unelte/bk/status') return json(res, 200, await bkStatus());
        if (route === '/unelte/bk/run' && POST(req)) { if (bk && bk.state === 'run') return json(res, 409, { error: 'O copie e deja în lucru.' }); runBackup(true); return json(res, 200, { ok: true }); }
        if (route === '/unelte/bk/cancel' && POST(req)) { if (bk && bk.state === 'run') { bk.cancel = true; bk.kill(); } return json(res, 200, { ok: true }); }
        if (route === '/unelte/bk/settings' && POST(req)) {
          const b = await bodyJson(req);
          S.backup = normBk(b, S.backup);
          if (b.noticeSeen) S.backup.notice = false;
          saveS(); return json(res, 200, S.backup);
        }
        if (route === '/unelte/bk/scan' && POST(req)) { runScan(!!(await bodyJson(req)).force); return json(res, 200, { ok: true }); }
        if (route === '/unelte/bk/scan/status') return json(res, 200, { state: scan.state, files: scan.files, t: scan.t, err: scan.err });
        if (route === '/unelte/bk/preview' && POST(req)) {
          const b = await bodyJson(req);
          if (scan.state === 'none' || scan.state === 'error') runScan(true);
          if (scan.state !== 'done') return json(res, 200, { scanning: true, files: scan.files });
          if (Date.now() - scan.t > 10 * 60000) runScan(false);
          return json(res, 200, previewOf(b.cfg ? normBk(b.cfg, S.backup) : S.backup));
        }
        if (route === '/unelte/bk/dirs') {
          if (scan.state !== 'done') { if (scan.state !== 'run') runScan(true); return json(res, 200, { scanning: true, files: scan.files }); }
          const p = '/' + String(q.get('path') || '/').split('/').filter(x => x && x !== '..').join('/');
          return json(res, 200, { path: p, dirs: dirsOf(p) });
        }
        if (route === '/unelte/bk/download') {
          const f = bkPath(q.get('name')); const st = await fsp.stat(f);
          res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Length': st.size, 'Content-Disposition': `attachment; filename="${path.basename(f)}"` });
          return fs.createReadStream(f).pipe(res);
        }
        if (route === '/unelte/bk/delete' && POST(req)) { const b = await bodyJson(req); await fsp.rm(bkPath(b.name), { force: true }); await fsp.rm(metaP(b.name), { force: true }); delete S.verified[b.name]; saveS(); return json(res, 200, { ok: true }); }
        if (route === '/unelte/bk/verify' && POST(req)) {
          const b = await bodyJson(req); bkPath(b.name);
          const j = vjobs.get(b.name); if (!j || j.state !== 'run') verifyBackup(b.name);
          return json(res, 200, { ok: true });
        }
        if (route === '/unelte/bk/verify/status') {
          const n = q.get('name'); bkPath(n); const j = vjobs.get(n);
          return json(res, 200, j ? { state: j.state, n: j.n, err: j.err, t0: j.t0, t1: j.t1 } : { state: 'none', last: S.verified[n] || null });
        }
        if (route === '/unelte/bk/browse') {
          const name = q.get('name'); bkPath(name); const filt = normSafe(q.get('q') || ''); const dirP = (q.get('dir') || '').replace(/^\.?\/+/, '').replace(/\/+$/, '');
          const all = await bkItems(name);
          if (filt) {
            const items = []; for (const [p, s, d] of all) if (normSafe(p).includes(filt)) { items.push({ path: p, size: s, date: d }); if (items.length >= 300) break; }
            return json(res, 200, { items, dirs: [], n: all.length, dir: '' });
          }
          const pre = dirP ? dirP + '/' : ''; const dm = new Map(); const items = [];
          for (const [p, s, d] of all) {
            if (!p.startsWith(pre)) continue;
            const rest = p.slice(pre.length); const i = rest.indexOf('/');
            if (i < 0) { if (items.length < 500) items.push({ path: p, size: s, date: d }); }
            else { const nm = rest.slice(0, i); const x = dm.get(nm) || dm.set(nm, { n: 0, s: 0 }).get(nm); x.n++; x.s += s; }
          }
          const dirs = [...dm.entries()].map(([name2, v]) => ({ name: name2, path: pre + name2, n: v.n, s: v.s })).sort((a, b) => a.name.localeCompare(b.name));
          return json(res, 200, { items, dirs, n: all.length, dir: dirP });
        }
        if (route === '/unelte/bk/restore' && POST(req)) {
          const b = await bodyJson(req); const f = bkPath(b.name); const member = String(b.member || '').replace(/^\.?\/+/, '').replace(/\/+$/, '');
          if (!member || member.split('/').includes('..')) return json(res, 400, { error: 'cale invalidă' });
          const orig = b.dest === 'original';
          const tmp = await fsp.mkdtemp(path.join(STATE, 'unelte2-rs-'));
          try {
            await new Promise((resolve, reject) => execFile('nice', ['-n', '19', 'tar', '-xzf', f, '-C', tmp, '--no-wildcards', '--', './' + member], { timeout: 900000 }, (e, o, er) => e ? reject(new Error(String(er).slice(0, 200) || e.message)) : resolve()));
            const src = path.join(tmp, member); const sst = await fsp.stat(src).catch(() => null);
            if (!sst) return json(res, 404, { error: 'Nu am găsit elementul în copie.' });
            let n = 0;
            const put = async (from, to) => { // dacă există deja, vechiul ajunge în Coș, nu se pierde
              if (await fsp.lstat(to).then(() => true, () => false)) await ctx.toTrash(to);
              await fsp.mkdir(path.dirname(to), { recursive: true }); await fsp.copyFile(from, to); n++;
            };
            const copyTree = async (from, to, over) => {
              for (const e of await fsp.readdir(from, { withFileTypes: true })) {
                const a = path.join(from, e.name), t = path.join(to, e.name);
                if (e.isDirectory()) await copyTree(a, t, over); else if (e.isFile()) { if (over) await put(a, t); else { await fsp.mkdir(to, { recursive: true }); await fsp.copyFile(a, t); n++; } }
              }
            };
            let outP;
            if (orig) {
              outP = resolvePath('/' + member);
              if (sst.isDirectory()) await copyTree(src, outP, true); else await put(src, outP);
            } else {
              const dir = resolvePath('/Restaurat'); await fsp.mkdir(dir, { recursive: true });
              if (sst.isDirectory()) { outP = await uniq(dir, path.basename(member), ''); await copyTree(src, outP, false); }
              else { const ext = path.extname(member); outP = await uniq(dir, path.basename(member, ext), ext); await fsp.copyFile(src, outP); n = 1; }
            }
            return json(res, 200, { ok: true, path: relOf(outP), files: n, dir: sst.isDirectory() });
          } finally { await fsp.rm(tmp, { recursive: true, force: true }); }
        }
        // --- căutare
        if (route === '/unelte/ft/search') return json(res, 200, search(q.get('q'), Math.min(100, +q.get('limit') || 40)));
        if (route === '/unelte/ft/status') return json(res, 200, { ...ft, files: idx.size, bytes: idxBytes, nonEmpty: [...idx.values()].filter(v => v.t).length });
        if (route === '/unelte/ft/reindex' && POST(req)) { reindex(); return json(res, 200, { ok: true }); }
        // --- curățenie
        if (route === '/unelte/cl/start' && POST(req)) { analyze(); return json(res, 200, { ok: true }); }
        if (route === '/unelte/cl/status' && q.get('brief')) return json(res, 200, cl ? { state: cl.state, phase: cl.phase, pct: cl.pct, files: cl.files, reclaim: cl.res && cl.res.reclaim, totalSize: cl.res && cl.res.totalSize, t: cl.res && cl.res.t, dups: cl.res && cl.res.dups.length } : { state: 'none' });
        if (route === '/unelte/cl/status') return json(res, 200, cl ? { state: cl.state, phase: cl.phase, pct: cl.pct, files: cl.files, err: cl.err, res: cl.state === 'done' ? cl.res : null } : { state: 'none' });
        if (route === '/unelte/cl/trash' && POST(req)) {
          const b = await bodyJson(req); let moved = 0, bytes = 0, failed = 0;
          for (const p of (Array.isArray(b.paths) ? b.paths : []).slice(0, 2000)) {
            try {
              const f = resolvePath(p); const rel = relOf(f);
              if (f === ROOT || rel.startsWith('/.mozaic')) { failed++; continue; }
              const st = await fsp.lstat(f); if (!st.isFile()) { failed++; continue; }
              await ctx.toTrash(f); moved++; bytes += st.size;
            } catch { failed++; }
          }
          return json(res, 200, { moved, bytes, failed });
        }
      } catch (e) { return json(res, e.code && e.code >= 400 && e.code < 600 ? e.code : 500, { error: e.message || 'eroare' }); }
      return false;
    },
  };
};
