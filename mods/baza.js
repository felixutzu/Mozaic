'use strict';
// baza: copiere de fișiere/dosare, mărimea unui dosar, copertă + etichete audio (ffmpeg/ffprobe), miniaturi.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');

module.exports = ctx => {
  const { STATE, resolvePath, relOf, json, bodyJson } = ctx;
  const COV = path.join(STATE, 'baza-cov');
  fsp.mkdir(COV, { recursive: true }).catch(() => {});

  const run = (cmd, args, timeout = 20000) => new Promise(resolve => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = []; let n = 0;
    const t = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.stdout.on('data', c => { n += c.length; if (n < 8e6) out.push(c); });
    p.on('error', () => { clearTimeout(t); resolve({ code: -1, out: Buffer.alloc(0) }); });
    p.on('close', code => { clearTimeout(t); resolve({ code, out: Buffer.concat(out) }); });
  });

  async function uniqueName(dir, name) {
    const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
    let cand = name, i = 1;
    while (fs.existsSync(path.join(dir, cand))) cand = `${base} (copie${i > 1 ? ' ' + i : ''})${ext}`, i++;
    return cand;
  }
  async function du(p, acc, depth = 0) {
    let st; try { st = await fsp.lstat(p); } catch { return; }
    if (st.isDirectory()) {
      acc.dirs++;
      if (depth > 12 || acc.files > 200000) return;
      let ents = []; try { ents = await fsp.readdir(p); } catch { return; }
      for (const e of ents) await du(path.join(p, e), acc, depth + 1);
    } else { acc.files++; acc.size += st.size; }
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/baza/')) return false;
      const sp = url.searchParams;
      try {
        if (route === '/baza/copy' && req.method === 'POST') {
          const b = await bodyJson(req);
          const dest = resolvePath(b.to);
          const out = [];
          for (const src of (b.paths || []).slice(0, 500)) {
            const from = resolvePath(src);
            if (dest === from || dest.startsWith(from + path.sep)) { out.push({ from: src, error: 'nu se poate copia în el însuși' }); continue; }
            const name = await uniqueName(dest, path.basename(from));
            await fsp.cp(from, path.join(dest, name), { recursive: true });
            out.push({ from: src, name });
          }
          return json(res, 200, { items: out });
        }
        if (route === '/baza/move' && req.method === 'POST') {
          const b = await bodyJson(req);
          const dest = resolvePath(b.to);
          const out = [];
          for (const src of (b.paths || []).slice(0, 500)) {
            const from = resolvePath(src);
            if (dest === from || dest.startsWith(from + path.sep)) { out.push({ from: src, error: 'nu se poate muta în el însuși' }); continue; }
            if (path.dirname(from) === dest) { out.push({ from: src, name: path.basename(from) }); continue; }
            const name = await uniqueName(dest, path.basename(from));
            const to = path.join(dest, name);
            try { await fsp.rename(from, to); } catch (e) { if (e.code === 'EXDEV') { await fsp.cp(from, to, { recursive: true }); await fsp.rm(from, { recursive: true, force: true }); } else throw e; }
            out.push({ from: src, name });
          }
          return json(res, 200, { items: out });
        }
        if (route === '/baza/du' && req.method === 'GET') {
          const real = resolvePath(sp.get('path'));
          const acc = { size: 0, files: 0, dirs: 0 };
          await du(real, acc);
          const st = await fsp.stat(real);
          return json(res, 200, { ...acc, mtime: st.mtimeMs, birth: st.birthtimeMs });
        }
        if (route === '/baza/tags' && req.method === 'GET') {
          const real = resolvePath(sp.get('path'));
          const r = await run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', real], 15000);
          let j = {}; try { j = JSON.parse(r.out.toString('utf8')); } catch { /* gol */ }
          const tg = Object.fromEntries(Object.entries((j.format && j.format.tags) || {}).map(([k, v]) => [k.toLowerCase(), v]));
          const cover = (j.streams || []).some(s => s.codec_type === 'video');
          return json(res, 200, { title: tg.title || '', artist: tg.artist || tg.album_artist || '', album: tg.album || '', year: String(tg.date || tg.year || '').slice(0, 4), track: tg.track || '', duration: +(j.format && j.format.duration) || 0, cover });
        }
        if (route === '/baza/cover' && req.method === 'GET') {
          const real = resolvePath(sp.get('path'));
          const st = await fsp.stat(real);
          const key = crypto.createHash('md5').update(real + st.mtimeMs).digest('hex');
          const f = path.join(COV, key + '.jpg');
          if (!fs.existsSync(f)) {
            const tmp = f + '.tmp.jpg';
            const r = await run('ffmpeg', ['-v', 'error', '-y', '-i', real, '-an', '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', tmp], 20000);
            if (r.code !== 0 || !fs.existsSync(tmp)) {
              // copertă din dosar
              const dir = path.dirname(real); let found = null;
              try { const ents = await fsp.readdir(dir); found = ents.find(n => /^(cover|folder|front|album|copert[aă])\.(jpe?g|png|webp)$/i.test(n)); } catch { /* nimic */ }
              fsp.unlink(tmp).catch(() => {});
              if (!found) { res.writeHead(404, { 'Cache-Control': 'private, max-age=600' }); return res.end(); }
              const r2 = await run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, found), '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', tmp], 20000);
              if (r2.code !== 0 || !fs.existsSync(tmp)) { res.writeHead(404); return res.end(); }
            }
            await fsp.rename(tmp, f);
          }
          const s2 = await fsp.stat(f);
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': s2.size, 'Cache-Control': 'private, max-age=604800' });
          return fs.createReadStream(f).pipe(res);
        }
        if (route === '/baza/thumb' && req.method === 'GET') { // miniatură mică pentru poze/filme
          const real = resolvePath(sp.get('path'));
          const st = await fsp.stat(real);
          const key = crypto.createHash('md5').update('t' + real + st.mtimeMs).digest('hex');
          const f = path.join(COV, key + '.jpg');
          if (!fs.existsSync(f)) {
            const tmp = f + '.tmp.jpg';
            const isVid = /\.(mp4|mkv|webm|mov|avi|m4v)$/i.test(real);
            const args = ['-v', 'error', '-y', ...(isVid ? ['-ss', '1'] : []), '-i', real, '-frames:v', '1', '-vf', 'scale=256:256:force_original_aspect_ratio=increase,crop=256:256', '-q:v', '5', tmp];
            const r = await run('ffmpeg', args, 25000);
            if (r.code !== 0 || !fs.existsSync(tmp)) { fsp.unlink(tmp).catch(() => {}); res.writeHead(404); return res.end(); }
            await fsp.rename(tmp, f);
          }
          const s2 = await fsp.stat(f);
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': s2.size, 'Cache-Control': 'private, max-age=604800' });
          return fs.createReadStream(f).pipe(res);
        }
      } catch (e) { return json(res, 500, { error: String(e.message || e) }); }
      return false;
    },
  };
};
