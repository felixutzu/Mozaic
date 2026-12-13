'use strict';
// Arhive: listare/extragere/comprimare (7z), benzi desenate (pagini din .cbz/.cbr), coperți PDF/CBZ, miniaturi PDF.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');

const MAX_TOTAL = 4 * 1024 ** 3, MAX_ENTRIES = 100000, MAX_PAGE = 60 * 1024 * 1024;
const IMG_RE = /\.(jpe?g|png|gif|webp|bmp|avif)$/i;
const IMG_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif' };
const COMP_TAR = /\.(tar\.(gz|bz2|xz|zst)|tgz|tbz2?|txz)$/i;
const ENV = { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' };
const coll = new Intl.Collator('ro', { numeric: true, sensitivity: 'base' });

module.exports = ctx => {
  const { STATE, ROOT, resolvePath, relOf, json, bodyJson, mimeOf } = ctx;
  const COV = path.join(STATE, 'arhive-cov');
  fsp.mkdir(COV, { recursive: true }).catch(() => {});
  const jobs = new Map();
  const lists = new Map(); // cache liste
  const GAS = { t: 0, v: null };

  // ---------- procese ----------
  function run(cmd, args, o = {}) {
    return new Promise(resolve => {
      const p = spawn(cmd, args, { cwd: o.cwd, env: ENV, stdio: ['pipe', 'pipe', 'pipe'] });
      const out = [], err = []; let osz = 0, killed = false;
      const t = setTimeout(() => { killed = true; p.kill('SIGKILL'); }, o.timeout || 120000);
      p.stdout.on('data', c => { if (o.onOut) o.onOut(c); if (!o.noBuf) { osz += c.length; if (osz <= (o.max || 64e6)) out.push(c); else { killed = true; p.kill('SIGKILL'); } } });
      p.stderr.on('data', c => { if (err.length < 50) err.push(c); });
      p.on('error', e => { clearTimeout(t); resolve({ code: -1, out: Buffer.alloc(0), err: String(e.message), killed }); });
      p.on('close', code => { clearTimeout(t); resolve({ code, out: Buffer.concat(out), err: Buffer.concat(err).toString('utf8'), killed }); });
      if (o.stdin) p.stdin.end(o.stdin); else p.stdin.end();
    });
  }
  // două etape (tar.gz): 7z x -so | 7z <args> -ttar -si
  function runTar(real, args2, o = {}) {
    return new Promise(resolve => {
      const a = spawn('7z', ['x', '-so', '-spd', '-y', '--', real], { env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });
      const b = spawn('7z', [...args2], { cwd: o.cwd, env: ENV, stdio: ['pipe', 'pipe', 'pipe'] });
      a.stdout.pipe(b.stdin); b.stdin.on('error', () => {});
      const out = [], err = []; let osz = 0, killed = false;
      const t = setTimeout(() => { killed = true; a.kill('SIGKILL'); b.kill('SIGKILL'); }, o.timeout || 600000);
      b.stdout.on('data', c => { if (o.onOut) o.onOut(c); if (!o.noBuf) { osz += c.length; if (osz <= (o.max || 64e6)) out.push(c); else { killed = true; a.kill('SIGKILL'); b.kill('SIGKILL'); } } });
      a.stderr.on('data', c => err.push(c)); b.stderr.on('data', c => err.push(c));
      if (o.res) { o.res.on('close', () => { a.kill('SIGKILL'); b.kill('SIGKILL'); }); }
      b.on('close', code => { clearTimeout(t); a.kill(); resolve({ code, out: Buffer.concat(out), err: Buffer.concat(err).toString('utf8'), killed, stream: b }); });
      if (o.onStart) o.onStart(b);
    });
  }
  const friendlyErr = (e, real) => {
    const s = String(e || '');
    if (/password|encrypted|Wrong password/i.test(s)) return 'Arhiva e protejată cu parolă — nu pot s-o deschid.';
    if (/rar/i.test(real) && /(Unsupported|Can not open|not support|Headers Error|E_NOTIMPL)/i.test(s)) return 'Formatul RAR (această variantă) nu poate fi citit pe server. Încearcă să-l refaci ca .zip sau .7z.';
    if (/Can not open the file as archive|Is not archive|Unsupported Method/i.test(s)) return 'Nu pot citi arhiva (fișier stricat sau format neacceptat).';
    return 'Eroare la arhivă: ' + s.split('\n').filter(Boolean).slice(-2).join(' ').slice(0, 160);
  };

  // ---------- liste ----------
  const safeName = n => {
    if (!n || n.includes('\0')) return null;
    const p = n.replace(/\\/g, '/');
    if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return null;
    const parts = p.split('/').filter(x => x && x !== '.');
    if (parts.includes('..')) return null;
    return parts.join('/');
  };
  async function listArchive(real) {
    const st = await fsp.stat(real);
    const key = real + '|' + st.mtimeMs + '|' + st.size;
    const hit = lists.get(key);
    if (hit && Date.now() - hit.t < 3600e3) return hit.v;
    lists.delete(key);
    const r = COMP_TAR.test(real)
      ? await runTar(real, ['l', '-slt', '-spd', '-ttar', '-si'], { timeout: 120000 })
      : await run('7z', ['l', '-slt', '-spd', '-sccUTF-8', '--', real], { timeout: 60000 });
    if (r.code !== 0 && !r.out.length) throw Object.assign(new Error(friendlyErr(r.err, real)), { code: 422 });
    const txt = r.out.toString('utf8');
    const body = txt.split(/\r?\n----------\r?\n/)[1] || '';
    const entries = []; let unsafe = 0, total = 0, enc = false;
    for (const blk of body.split(/\r?\n\r?\n/)) {
      if (!blk.trim()) continue;
      const f = {};
      for (const ln of blk.split(/\r?\n/)) { const i = ln.indexOf(' = '); if (i > 0) f[ln.slice(0, i)] = ln.slice(i + 3); }
      if (f.Path == null) continue;
      const nm = safeName(f.Path);
      if (nm === null) { unsafe++; continue; }
      if (!nm) continue;
      const dir = f.Folder === '+' || /^D/.test(f.Attributes || '');
      const link = /^l/.test(f.Attributes || '') || /\bl[rwx-]{9}/.test(f.Attributes || '');
      const size = +f.Size || 0;
      if (f.Encrypted === '+') enc = true;
      total += size;
      entries.push({ orig: f.Path, path: nm, dir, size: dir ? 0 : size, packed: +f['Packed Size'] || 0, link, mtime: f.Modified || '' });
    }
    if (!entries.length && /Can not open|Is not archive/i.test(r.err + txt)) throw Object.assign(new Error(friendlyErr(r.err + txt, real)), { code: 422 });
    const res = { entries, total, unsafe, enc, files: entries.filter(e => !e.dir).length };
    lists.set(key, { t: Date.now(), v: res }); if (lists.size > 50) lists.delete(lists.keys().next().value);
    return res;
  }
  const checkList = L => {
    if (L.unsafe) throw Object.assign(new Error('Arhiva conține căi periculoase (cu „..” sau absolute) și a fost refuzată.'), { code: 422 });
    if (L.enc) throw Object.assign(new Error('Arhiva e protejată cu parolă — nu pot s-o deschid.'), { code: 422 });
    if (L.total > MAX_TOTAL) throw Object.assign(new Error('Arhiva e prea mare după dezarhivare (peste 4 GB).'), { code: 413 });
    if (L.entries.length > MAX_ENTRIES) throw Object.assign(new Error('Prea multe fișiere în arhivă.'), { code: 413 });
  };
  const comicPages = L => L.entries.filter(e => !e.dir && IMG_RE.test(e.path) && !/(^|\/)(__MACOSX|\.)/.test(e.path) && !/(^|\/)\._/.test(e.path)).map(e => e.path).sort((a, b) => coll.compare(a, b));

  // ---------- un singur fișier din arhivă ----------
  async function streamEntry(real, entry, res, L, mime) {
    const e = L.entries.find(x => x.path === entry && !x.dir);
    if (!e) return json(res, 404, { error: 'nu e în arhivă' });
    if (e.link) return json(res, 400, { error: 'legătură simbolică' });
    if (e.size > MAX_PAGE) return json(res, 413, { error: 'prea mare pentru previzualizare' });
    const headers = { 'Content-Type': mime, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' };
    if (e.size) headers['Content-Length'] = e.size;
    let started = false;
    const onData = c => { if (!started) { started = true; res.writeHead(200, headers); } res.write(c); };
    let r;
    entry = e.orig;
    if (COMP_TAR.test(real)) r = await runTar(real, ['x', '-so', '-spd', '-ttar', '-si', '-y', '--', entry], { onOut: onData, noBuf: true, res, timeout: 120000 });
    else r = await run('7z', ['x', '-so', '-spd', '-y', '-sccUTF-8', '--', real, entry], { onOut: onData, noBuf: true, timeout: 120000 });
    if (!started) return json(res, 500, { error: friendlyErr(r.err, real) });
    res.end();
  }
  async function bufEntry(real, entry, L) {
    if (L) { const e = L.entries.find(x => x.path === entry); if (e) entry = e.orig; }
    const r = COMP_TAR.test(real)
      ? await runTar(real, ['x', '-so', '-spd', '-ttar', '-si', '-y', '--', entry], { timeout: 60000 })
      : await run('7z', ['x', '-so', '-spd', '-y', '-sccUTF-8', '--', real, entry], { timeout: 60000 });
    return r.out;
  }

  // ---------- joburi ----------
  function newJob(kind) {
    const id = crypto.randomBytes(6).toString('hex');
    const j = { id, kind, state: 'run', pct: 0, msg: '', t: Date.now() };
    jobs.set(id, j);
    setTimeout(() => jobs.delete(id), 3600e3).unref?.();
    return j;
  }
  const pctFeed = j => c => { const m = String(c).match(/(\d{1,3})%/g); if (m) j.pct = Math.min(99, parseInt(m[m.length - 1], 10)); };
  async function uniquePath(dir, name, ext = '') {
    for (let i = 1; i < 1000; i++) {
      const cand = path.join(dir, i === 1 ? name + ext : `${name} ${i}${ext}`);
      try { await fsp.access(cand); } catch { return cand; }
    }
    return path.join(dir, name + '-' + Date.now() + ext);
  }
  async function stripLinks(dir) {
    for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isSymbolicLink()) await fsp.rm(f, { force: true });
      else if (e.isDirectory()) await stripLinks(f);
    }
  }
  const baseNoExt = n => n.replace(COMP_TAR, '').replace(/\.[^.]+$/, '') || 'arhivă';

  async function doExtract(j, real, entry) {
    const L = await listArchive(real); checkList(L);
    const parent = path.dirname(real), nm = baseNoExt(path.basename(real));
    let finalDir, tmp;
    const onOut = pctFeed(j);
    const base = ['x', '-y', '-spd', '-bsp1', '-sccUTF-8', '-aou'];
    if (entry) {
      const eN = safeName(entry); if (!eN || !L.entries.some(x => x.path === eN || x.path.startsWith(eN + '/'))) throw new Error('nu e în arhivă');
      const isDir = L.entries.some(x => x.path === eN && x.dir) || L.entries.some(x => x.path.startsWith(eN + '/'));
      finalDir = path.join(parent, nm);
      tmp = await fsp.mkdtemp(path.join(parent, '.arhive-'));
      const mode = isDir ? 'x' : 'e';
      let eO = eN;
      const ex = L.entries.find(x => x.path === eN || x.path.startsWith(eN + '/'));
      if (ex && ex.orig.endsWith(ex.path)) eO = ex.orig.slice(0, ex.orig.length - ex.path.length) + eN;
      const args = COMP_TAR.test(real) ? [mode, ...base.slice(1), '-ttar', '-si', '-o' + tmp, '--', eO] : [mode, ...base.slice(1), '-o' + tmp, '--', real, eO];
      const r = COMP_TAR.test(real) ? await runTar(real, args, { onOut, timeout: 3600e3 }) : await run('7z', args, { onOut, timeout: 3600e3 });
      if (r.code !== 0 && r.code !== 1) throw new Error(friendlyErr(r.err + r.out.toString(), real));
      await stripLinks(tmp);
      await fsp.mkdir(finalDir, { recursive: true });
      // mută fără suprascriere
      const moveIn = async (src, dst) => {
        for (const e of await fsp.readdir(src, { withFileTypes: true })) {
          const s = path.join(src, e.name);
          let d = path.join(dst, e.name);
          if (e.isDirectory()) { await fsp.mkdir(d, { recursive: true }); await moveIn(s, d); }
          else {
            const ext = path.extname(e.name), b = path.basename(e.name, ext);
            try { await fsp.access(d); d = await uniquePath(dst, b, ext); } catch { /* liber */ }
            await fsp.rename(s, d);
          }
        }
      };
      await moveIn(tmp, finalDir); await fsp.rm(tmp, { recursive: true, force: true });
      return { out: relOf(finalDir) };
    }
    tmp = await fsp.mkdtemp(path.join(parent, '.arhive-'));
    try {
      const args = COMP_TAR.test(real) ? ['x', ...base.slice(1), '-ttar', '-si', '-o' + tmp] : ['x', ...base.slice(1), '-o' + tmp, '--', real];
      const r = COMP_TAR.test(real) ? await runTar(real, args, { onOut, timeout: 3600e3 }) : await run('7z', args, { onOut, timeout: 3600e3 });
      if (r.code !== 0 && r.code !== 1) throw new Error(friendlyErr(r.err + r.out.toString(), real));
      await stripLinks(tmp);
      finalDir = await uniquePath(parent, nm);
      await fsp.rename(tmp, finalDir);
    } catch (e) { await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); throw e; }
    return { out: relOf(finalDir) };
  }

  async function sizeOf(p, acc) {
    const st = await fsp.lstat(p);
    if (st.isSymbolicLink()) return;
    acc.n++; if (acc.n > MAX_ENTRIES) throw new Error('Prea multe fișiere.');
    if (st.isDirectory()) { for (const n of await fsp.readdir(p)) await sizeOf(path.join(p, n), acc); }
    else { acc.b += st.size; if (acc.b > MAX_TOTAL) throw new Error('Prea mult de comprimat (peste 4 GB).'); }
  }
  async function doCompress(j, paths, name) {
    const reals = paths.map(p => resolvePath(p));
    if (!reals.length) throw new Error('nu ai ales nimic');
    const acc = { n: 0, b: 0 };
    for (const r of reals) { await fsp.stat(r); if (r === ROOT) throw new Error('nu pot comprima tot'); await sizeOf(r, acc); }
    const parents = new Set(reals.map(r => path.dirname(r)));
    const same = parents.size === 1;
    const outDir = same ? [...parents][0] : ROOT;
    const cwd = same ? outDir : ROOT;
    const items = reals.map(r => same ? path.basename(r) : path.relative(ROOT, r));
    let nm = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\.zip$/i, '').trim();
    if (!nm) nm = reals.length === 1 ? baseNoExt(path.basename(reals[0])) : 'arhivă';
    const fin = await uniquePath(outDir, nm, '.zip');
    const tmp = path.join(outDir, '.' + path.basename(fin) + '.part-' + crypto.randomBytes(3).toString('hex') + '.zip');
    const r = await run('7z', ['a', '-tzip', '-mx=5', '-mcu=on', '-bsp1', '-spd', '-y', tmp, '--', ...items], { cwd, onOut: pctFeed(j), timeout: 3600e3 });
    if (r.code !== 0 && r.code !== 1) { await fsp.rm(tmp, { force: true }); throw new Error('Nu am reușit să comprim: ' + (r.err || r.out.toString()).slice(-160)); }
    await fsp.rename(tmp, fin);
    return { out: relOf(fin), size: (await fsp.stat(fin)).size };
  }
  function start(j, fn) {
    fn().then(r => { Object.assign(j, r, { state: 'done', pct: 100 }); }).catch(e => { j.state = 'err'; j.msg = e.message || String(e); });
  }

  // ---------- coperți ----------
  const q = []; let active = 0;
  const limit = fn => new Promise((resolve, reject) => { q.push({ fn, resolve, reject }); pump(); });
  function pump() {
    while (active < 2 && q.length) {
      const { fn, resolve, reject } = q.shift(); active++;
      fn().then(resolve, reject).finally(() => { active--; pump(); });
    }
  }
  async function cached(key, make) {
    const f = path.join(COV, key + '.jpg');
    try { await fsp.access(f); return f; } catch { /* nu există */ }
    await limit(async () => { try { await fsp.access(f); } catch { await make(f); } });
    await fsp.access(f);
    return f;
  }
  const keyOf = async (real, extra) => {
    const st = await fsp.stat(real);
    return crypto.createHash('sha1').update(real + '|' + st.mtimeMs + '|' + st.size + '|' + extra).digest('hex');
  };
  async function pdfPage(real, page, w, out) {
    const pref = out.replace(/\.jpg$/, '');
    const r = await run('pdftoppm', ['-f', String(page), '-l', String(page), '-scale-to', String(w), '-jpeg', '-singlefile', real, pref], { timeout: 60000, noBuf: true });
    if (r.code !== 0) throw new Error('pdftoppm');
  }
  async function comicCover(real, out) {
    const L = await listArchive(real); checkList(L);
    const pg = comicPages(L)[0]; if (!pg) throw new Error('fără imagini');
    const buf = await bufEntry(real, pg, L); if (!buf.length) throw new Error('gol');
    const tmp = out + '.tmp.jpg';
    const r = await run('ffmpeg', ['-v', 'error', '-y', '-i', 'pipe:0', '-vf', 'scale=400:-2', '-frames:v', '1', '-q:v', '4', tmp], { stdin: buf, timeout: 30000, noBuf: true });
    if (r.code !== 0) throw new Error('ffmpeg');
    await fsp.rename(tmp, out);
  }
  async function sendFile(res, f, mime) {
    const st = await fsp.stat(f);
    res.writeHead(200, { 'Content-Type': mime, 'Content-Length': st.size, 'Cache-Control': 'private, max-age=604800' });
    fs.createReadStream(f).pipe(res);
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/arhive/')) return false;
      const sp = url.searchParams;
      if (route === '/arhive/gaseste') { // arhivele și PDF-urile de pe server, cele mai noi întâi (cache 60 s)
        if (!GAS.v || Date.now() - GAS.t > 60e3) {
          const out = []; let seen = 0;
          const re = /\.(zip|7z|rar|tar|tgz|tbz2?|txz|tar\.(gz|bz2|xz)|cbz|cbr)$/i;
          const walk = async (d, depth) => {
            if (depth > 6 || seen > 30000) return;
            let ents; try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
            for (const e of ents) {
              if (e.name.startsWith('.') || e.name === 'node_modules') continue;
              const f = path.join(d, e.name);
              if (e.isDirectory()) await walk(f, depth + 1);
              else { seen++; if (re.test(e.name)) { try { const st = await fsp.stat(f); out.push({ path: relOf(f), name: e.name, size: st.size, mtime: st.mtimeMs }); } catch { /* ignorăm */ } } }
            }
          };
          await walk(ROOT, 0);
          out.sort((x, y) => y.mtime - x.mtime);
          GAS.v = out.slice(0, 40); GAS.t = Date.now();
        }
        return json(res, 200, { items: GAS.v });
      }
      try {
        if (route === '/arhive/list' && req.method === 'GET') {
          const real = resolvePath(sp.get('path')); const L = await listArchive(real);
          return json(res, 200, { entries: L.entries, total: L.total, files: L.files, unsafe: L.unsafe, enc: L.enc, tooBig: L.total > MAX_TOTAL });
        }
        if (route === '/arhive/file' && req.method === 'GET') {
          const real = resolvePath(sp.get('path')); const L = await listArchive(real); checkList(L);
          const entry = safeName(sp.get('entry') || '');
          const ext = (path.extname(entry || '').slice(1) || '').toLowerCase();
          const mime = IMG_MIME[ext] || (/^(txt|md|json|csv|log|xml|html?|css|js|ya?ml|ini|conf|sh|py)$/.test(ext) ? 'text/plain; charset=utf-8' : 'application/octet-stream');
          return streamEntry(real, entry, res, L, mime);
        }
        if (route === '/arhive/comic' && req.method === 'GET') {
          const real = resolvePath(sp.get('path')); const L = await listArchive(real); checkList(L);
          const pages = comicPages(L);
          if (!pages.length) return json(res, 422, { error: 'Nu am găsit imagini în arhivă.' });
          return json(res, 200, { pages });
        }
        if (route === '/arhive/extract' && req.method === 'POST') {
          const b = await bodyJson(req); const real = resolvePath(b.path);
          const j = newJob('extract'); start(j, () => doExtract(j, real, b.entry || null));
          return json(res, 200, { id: j.id });
        }
        if (route === '/arhive/compress' && req.method === 'POST') {
          const b = await bodyJson(req);
          if (!Array.isArray(b.paths)) return json(res, 400, { error: 'lipsesc căile' });
          const j = newJob('compress'); start(j, () => doCompress(j, b.paths.slice(0, 500), b.name));
          return json(res, 200, { id: j.id });
        }
        if (route === '/arhive/job' && req.method === 'GET') {
          const j = jobs.get(sp.get('id')); if (!j) return json(res, 404, { error: 'operația nu mai există' });
          return json(res, 200, { state: j.state, pct: j.pct, msg: j.msg, out: j.out, size: j.size });
        }
        if (route === '/arhive/cover' && req.method === 'GET') {
          const real = resolvePath(sp.get('path'));
          const isPdf = /\.pdf$/i.test(real);
          const key = await keyOf(real, 'c');
          const f = await cached(key, out => isPdf ? pdfPage(real, 1, 400, out) : comicCover(real, out));
          return sendFile(res, f, 'image/jpeg');
        }
        if (route === '/arhive/pdfinfo' && req.method === 'GET') {
          const real = resolvePath(sp.get('path'));
          const r = await run('pdfinfo', [real], { timeout: 20000 });
          const t = r.out.toString();
          if (r.code !== 0) return json(res, 422, { error: /password|encrypt/i.test(r.err) ? 'PDF protejat cu parolă.' : 'Nu pot citi PDF-ul.' });
          return json(res, 200, { pages: +(/Pages:\s+(\d+)/.exec(t) || [])[1] || 0 });
        }
        if (route === '/arhive/pdfthumb' && req.method === 'GET') {
          const real = resolvePath(sp.get('path')); const pg = Math.max(1, +sp.get('page') || 1); const w = Math.min(600, Math.max(80, +sp.get('w') || 220));
          const key = await keyOf(real, 't' + pg + 'w' + w);
          const f = await cached(key, out => pdfPage(real, pg, w, out));
          return sendFile(res, f, 'image/jpeg');
        }
      } catch (e) {
        if (!res.headersSent) return json(res, e.code >= 400 && e.code < 600 ? e.code : 500, { error: e.message || 'eroare' });
        try { res.end(); } catch { /* gata */ }
        return;
      }
      return false;
    },
  };
};
