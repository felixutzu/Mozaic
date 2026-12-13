'use strict';
// Player video universal: orice film (mkv, avi, H.265, AC3/E-AC3/DTS…) devine HLS pe loc.
// Imaginea se copiază dacă browserul o poate decoda (H.264 8 biți), altfel se convertește; sunetul devine mereu AAC stereo.
// HLS (bucăți de 4 s, cu timpi proprii) + hls.js în browser = sunet și imagine aliniate după timpi, săritură fără repornire
// în partea deja pregătită. Rute: /player/start, /player/s/<id>/<fișier>, /player/stat.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

module.exports = ctx => {
  const ROOT = path.join(os.tmpdir(), 'mz-player');
  fs.rmSync(ROOT, { recursive: true, force: true });
  fs.mkdirSync(ROOT, { recursive: true });
  const sessions = new Map(); // id -> { id, key, dir, ff, start, mode, used, done, err }
  const MAX = 2;
  const shares = new Map(); // token -> { sid, owner, t, subs }  (vizionare împreună: invitații văd DOAR sesiunea partajată)
  const SHARE_MAX = 8 * 3600e3;
  const shareOk = sh => sh && Date.now() - sh.t < SHARE_MAX && sessions.has(sh.sid);

  const probe = file => new Promise(res => execFile('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { timeout: 30000, maxBuffer: 8 << 20 },
    (e, out) => { try { res(JSON.parse(out)); } catch { res(null); } }));

  function drop(s) {
    try { s.ff?.kill('SIGKILL'); } catch { /* oprit */ }
    sessions.delete(s.id);
    for (const [k, sh] of shares) if (sh.sid === s.id) shares.delete(k);
    fs.rm(s.dir, { recursive: true, force: true }, () => {});
  }
  setInterval(() => { for (const s of sessions.values()) if (Date.now() - s.used > 20 * 60e3) drop(s); }, 60e3).unref();

  function produced(s) {
    try {
      const m = fs.readFileSync(path.join(s.dir, 'index.m3u8'), 'utf8');
      let t = 0; for (const x of m.matchAll(/#EXTINF:([\d.]+)/g)) t += +x[1];
      return { t, end: m.includes('#EXT-X-ENDLIST') };
    } catch { return { t: 0, end: false }; }
  }

  async function start(file, a, t) {
    const j = await probe(file);
    if (!j) throw Object.assign(new Error('Nu pot citi fișierul video.'), { code: 422 });
    const st = j.streams || [];
    const vs = st.find(x => x.codec_type === 'video' && !x.disposition?.attached_pic);
    const auds = st.filter(x => x.codec_type === 'audio');
    const aStream = (a != null && auds.find(x => x.index === a)) || auds[0];
    const vcopy = !!vs && vs.codec_name === 'h264' && /^(yuv420p|yuvj420p)$/.test(vs.pix_fmt || '') && !/10/.test(vs.profile || '');
    const id = crypto.randomBytes(8).toString('hex');
    const dir = path.join(ROOT, id);
    fs.mkdirSync(dir);
    const args = ['-hide_banner', '-loglevel', 'error', '-fflags', '+genpts',
      ...(t > 0 ? ['-ss', String(t)] : []), '-i', file,
      ...(vs ? ['-map', '0:' + vs.index] : []), ...(aStream ? ['-map', '0:' + aStream.index] : []), '-sn', '-dn',
      ...(vs ? (vcopy ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'superfast', '-crf', '23', '-g', '96', '-keyint_min', '48',
        '-vf', "scale='min(1920,iw)':-2", '-pix_fmt', 'yuv420p', '-threads', '3']) : []),
      ...(aStream ? ['-af', 'aresample=async=1:min_hard_comp=0.1:first_pts=0', '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000'] : []),
      '-avoid_negative_ts', 'make_zero', '-max_muxing_queue_size', '4096',
      '-f', 'hls', '-hls_time', '4', '-hls_list_size', '0', '-hls_playlist_type', 'event', '-hls_flags', 'independent_segments+temp_file',
      '-hls_segment_type', 'mpegts', '-hls_segment_filename', path.join(dir, 's%05d.ts'), path.join(dir, 'index.m3u8')];
    const ff = spawn('nice', ['-n', '5', 'ffmpeg', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    const s = { id, owner: ctx.who?.()?.user || '', key: file + '#' + (aStream?.index ?? ''), dir, ff, start: t, mode: vcopy ? 'copy' : 'convert', used: Date.now(), err: '' };
    ff.stderr.on('data', d => { s.err = (s.err + d).slice(-2000); });
    ff.on('exit', code => { s.ff = null; s.exit = code; });
    sessions.set(id, s);
    // păstrăm puține sesiuni (fiecare conversie ține un procesor ocupat)
    const old = [...sessions.values()].filter(x => x !== s).sort((x, y) => x.used - y.used);
    while (old.length && sessions.size > MAX) drop(old.shift());
    return { s, duration: +(j.format?.duration) || 0 };
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route === '/player/start') {
        const p = url.searchParams.get('path');
        let file; try { file = ctx.resolvePath(p); } catch { return ctx.json(res, 400, { error: 'cale' }); }
        if (!fs.existsSync(file)) return ctx.json(res, 404, { error: 'Fișierul nu există (încă).' });
        const a = /^\d+$/.test(url.searchParams.get('a') || '') ? +url.searchParams.get('a') : null;
        const t = Math.max(0, Math.floor(+url.searchParams.get('t') || 0));
        // refolosim sesiunea existentă dacă momentul cerut e deja pregătit (sau se pregătește chiar acum)
        for (const s of sessions.values()) {
          if (s.key !== file + '#' + (a ?? '') && !(a == null && s.key.startsWith(file + '#'))) continue;
          const pr = produced(s);
          if (t >= s.start && (t <= s.start + pr.t + 20 || pr.end)) {
            s.used = Date.now();
            return ctx.json(res, 200, { id: s.id, url: `/api/player/s/${s.id}/index.m3u8`, start: s.start, mode: s.mode, ready: pr.t, end: pr.end });
          }
        }
        try {
          const { s, duration } = await start(file, a, t);
          // așteptăm prima bucată (max ~25 s) ca browserul să nu primească o listă goală
          for (let i = 0; i < 100 && !produced(s).t && s.ff; i++) await new Promise(r => setTimeout(r, 250));
          const pr = produced(s);
          if (!pr.t && !s.ff) { drop(s); return ctx.json(res, 422, { error: 'Nu pot pregăti filmul: ' + (s.err.split('\n')[0] || 'eroare ffmpeg') }); }
          return ctx.json(res, 200, { id: s.id, url: `/api/player/s/${s.id}/index.m3u8`, start: s.start, mode: s.mode, ready: pr.t, end: pr.end, duration });
        } catch (e) { return ctx.json(res, e.code || 500, { error: e.message }); }
      }
      // ---- vizionare împreună: gazda partajează sesiunea ei HLS printr-un token; invitații (profiluri autentificate) o citesc doar prin token
      if (route === '/player/share' && req.method === 'POST') {
        const me = ctx.who?.(); if (!me || me.role === 'anon') return ctx.json(res, 401, { error: 'autentificare necesară' });
        const b = await ctx.bodyJson(req);
        const s = sessions.get(String(b.id || ''));
        if (!s || s.owner !== me.user) return ctx.json(res, 404, { error: 'sesiune necunoscută' });
        s.used = Date.now();
        let tok = [...shares].find(([, x]) => x.sid === s.id && x.owner === me.user)?.[0];
        if (!tok) { tok = crypto.randomBytes(12).toString('hex'); shares.set(tok, { sid: s.id, owner: me.user, t: Date.now(), subs: null }); }
        if (Array.isArray(b.cues)) {
          const j = JSON.stringify(b.cues);
          if (j.length > 3e6) return ctx.json(res, 413, { error: 'subtitrare prea mare' });
          shares.get(tok).subs = j;
        }
        return ctx.json(res, 200, { token: tok, url: `/api/player/shared/${tok}/index.m3u8` });
      }
      const ms = /^\/player\/shared\/([0-9a-f]{24})\/(index\.m3u8|s\d{5}\.ts|subs\.json|stat)$/.exec(route);
      if (ms) {
        const me = ctx.who?.(); if (!me || me.role === 'anon') return ctx.json(res, 401, { error: 'autentificare necesară' });
        const sh = shares.get(ms[1]);
        if (!shareOk(sh)) { shares.delete(ms[1]); return ctx.json(res, 404, { error: 'vizionarea s-a încheiat' }); }
        const s = sessions.get(sh.sid); s.used = Date.now();
        if (ms[2] === 'subs.json') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(sh.subs || '[]'); }
        if (ms[2] === 'stat') { const pr = produced(s); return ctx.json(res, 200, { start: s.start, ready: pr.t, end: pr.end }); }
        let buf; try { buf = fs.readFileSync(path.join(s.dir, ms[2])); } catch { return ctx.json(res, 404, { error: 'încă nu e gata' }); }
        res.writeHead(200, { 'Content-Type': ms[2].endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t', 'Cache-Control': ms[2].endsWith('.m3u8') ? 'no-store' : 'max-age=3600' });
        return res.end(buf);
      }
      if (route === '/player/stat') {
        const s0 = sessions.get(url.searchParams.get('id') || ''), s = s0 && s0.owner === (ctx.who?.()?.user || '') ? s0 : null;
        if (!s) return ctx.json(res, 404, { error: 'sesiune expirată' });
        s.used = Date.now();
        const pr = produced(s);
        return ctx.json(res, 200, { start: s.start, ready: pr.t, end: pr.end, mode: s.mode, running: !!s.ff });
      }
      const m = /^\/player\/s\/([0-9a-f]{16})\/(index\.m3u8|s\d{5}\.ts)$/.exec(route);
      if (m) {
        const s0 = sessions.get(m[1]), s = s0 && s0.owner === (ctx.who?.()?.user || '') ? s0 : null;   // doar cel care a pornit sesiunea (invitații folosesc /player/shared/<token>)
        if (!s) return ctx.json(res, 404, { error: 'sesiune expirată' });
        s.used = Date.now();
        const f = path.join(s.dir, m[2]);
        let buf; try { buf = fs.readFileSync(f); } catch { return ctx.json(res, 404, { error: 'încă nu e gata' }); }
        res.writeHead(200, { 'Content-Type': m[2].endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t', 'Cache-Control': m[2].endsWith('.m3u8') ? 'no-store' : 'max-age=3600' });
        return res.end(buf);
      }
      return false;
    },
  };
};
