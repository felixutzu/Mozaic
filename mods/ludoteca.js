'use strict';
// Ludoteca GBA — partea de server: lista jocurilor .gba din /Jocuri/GBA, salvările lor și memoria ocupată.
// Jocurile stau pe server; telefonul descarcă doar jocul pe care îl deschide. Salvările (cea din joc, locurile
// de salvare rapidă cu poză și „continuă de unde ai rămas”) stau în /Jocuri/GBA/.salvari, fără istoric de versiuni.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const DIR = '/Jocuri/GBA', SAV = DIR + '/.salvari';
const ROM = /\.gba$/i;
// tipurile de fișiere de salvare acceptate: sav = salvarea din joc, auto = starea de la ieșire, ss1–4 = locuri, png1–4 / pauto = poze
const TIP = /^(sav|auto|pauto|ss[1-4]|png[1-4])$/;
const MAX = { sav: 1 << 20, png: 1 << 20, stare: 8 << 20 };

module.exports = ctx => {
  const { json } = ctx;
  const dir = () => ctx.resolvePath(DIR), sdir = () => ctx.resolvePath(SAV);
  const numeJoc = j => {
    const n = path.basename(String(j || ''));
    if (!ROM.test(n) || n.startsWith('.')) throw Object.assign(new Error('joc invalid'), { code: 400 });
    return n;
  };
  const fSal = (joc, tip) => path.join(sdir(), numeJoc(joc).replace(ROM, '') + '.' + tip);
  const stat = f => fsp.stat(f).catch(() => null);

  async function lista() {
    await fsp.mkdir(sdir(), { recursive: true });
    const [roms, sal] = await Promise.all([fsp.readdir(dir()).catch(() => []), fsp.readdir(sdir()).catch(() => [])]);
    const perJoc = {};
    let totalSal = 0;
    await Promise.all(sal.map(async n => {
      const m = /^(.*)\.(sav|auto|pauto|ss[1-4]|png[1-4])$/.exec(n);
      const st = await stat(path.join(sdir(), n));
      if (!m || !st) return;
      totalSal += st.size;
      const o = perJoc[m[1]] = perJoc[m[1]] || { marime: 0, sloturi: {} };
      o.marime += st.size;
      if (m[2] === 'sav') o.sav = { t: st.mtimeMs, marime: st.size };
      else if (m[2] === 'auto') o.auto = { t: st.mtimeMs, marime: st.size };
      else if (m[2] === 'pauto') o.pauto = st.mtimeMs;
      else if (m[2][0] === 's') (o.sloturi[m[2].slice(2)] = o.sloturi[m[2].slice(2)] || {}).t = st.mtimeMs;
      else (o.sloturi[m[2].slice(3)] = o.sloturi[m[2].slice(3)] || {}).poza = st.mtimeMs;
    }));
    const jocuri = [];
    let totalJoc = 0;
    await Promise.all(roms.filter(n => ROM.test(n) && !n.startsWith('.')).map(async n => {
      const st = await stat(path.join(dir(), n));
      if (!st || !st.isFile()) return;
      totalJoc += st.size;
      const baza = n.replace(ROM, '');
      const lic = await stat(path.join(dir(), baza + '.licenta.txt'));
      jocuri.push({ id: n, marime: st.size, t: st.mtimeMs, licenta: lic ? DIR + '/' + baza + '.licenta.txt' : null,
        salvari: perJoc[baza] || { marime: 0, sloturi: {} } });
    }));
    jocuri.sort((a, b) => a.id.localeCompare(b.id, 'ro'));
    return { dir: DIR, jocuri, total: { jocuri: totalJoc, salvari: totalSal } };
  }

  async function scrie(f, req, lim) {
    await fsp.mkdir(path.dirname(f), { recursive: true });
    const tmp = f + '.part-' + crypto.randomBytes(4).toString('hex');
    let n = 0;
    try {
      await new Promise((ok, no) => {
        const w = fs.createWriteStream(tmp);
        req.on('data', c => { n += c.length; if (n > lim) { req.destroy(); w.destroy(); no(Object.assign(new Error('fișier prea mare'), { code: 413 })); } });
        req.pipe(w); w.on('finish', ok); w.on('error', no); req.on('error', no);
      });
      if (!n) throw Object.assign(new Error('fișier gol'), { code: 400 });
      await fsp.rename(tmp, f);
    } catch (e) { await fsp.rm(tmp, { force: true }); throw e; }
    return n;
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/gba/')) return false;
      const q = url.searchParams;
      try {
        if (route === '/gba/lista' && req.method === 'GET') return json(res, 200, await lista());
        if (route === '/gba/salvare') {
          const tip = String(q.get('tip') || '');
          if (!TIP.test(tip)) return json(res, 400, { error: 'tip de salvare invalid' });
          const f = fSal(q.get('joc'), tip);
          if (req.method === 'GET') {
            const st = await stat(f);
            if (!st) return json(res, 404, { error: 'nu există' });
            res.writeHead(200, { 'Content-Type': /png/.test(tip) ? 'image/png' : 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
            return fs.createReadStream(f).pipe(res);
          }
          if (req.method === 'PUT') {
            const n = await scrie(f, req, tip === 'sav' ? MAX.sav : /png/.test(tip) ? MAX.png : MAX.stare);
            return json(res, 200, { ok: true, marime: n, t: Date.now() });
          }
          if (req.method === 'DELETE') {
            await fsp.rm(f, { force: true });
            if (/^ss/.test(tip)) await fsp.rm(fSal(q.get('joc'), 'png' + tip.slice(2)), { force: true });
            if (tip === 'auto') await fsp.rm(fSal(q.get('joc'), 'pauto'), { force: true });
            return json(res, 200, { ok: true });
          }
        }
        if (route === '/gba/sterge' && req.method === 'POST') {
          const b = await ctx.bodyJson(req);
          const joc = numeJoc(b.joc), baza = joc.replace(ROM, '');
          if (b.ce === 'salvari' || b.ce === 'tot') {
            const sal = await fsp.readdir(sdir()).catch(() => []);
            await Promise.all(sal.filter(n => n.startsWith(baza + '.') && /^(sav|auto|pauto|ss[1-4]|png[1-4])$/.test(n.slice(baza.length + 1)))
              .map(n => fsp.rm(path.join(sdir(), n), { force: true })));
          }
          if (b.ce === 'joc' || b.ce === 'tot') {
            const f = path.join(dir(), joc);
            if (await stat(f)) await ctx.toTrash(f);
            const lic = path.join(dir(), baza + '.licenta.txt');
            if (await stat(lic)) await ctx.toTrash(lic);
          }
          return json(res, 200, { ok: true });
        }
        if (route === '/gba/redenumeste' && req.method === 'POST') {
          const b = await ctx.bodyJson(req);
          const vechi = numeJoc(b.joc), nou = String(b.nou || '').trim().replace(/[\\/]/g, '-').replace(ROM, '').slice(0, 120);
          if (!nou || nou.startsWith('.')) return json(res, 400, { error: 'nume invalid' });
          const to = path.join(dir(), nou + '.gba');
          if (await stat(to)) return json(res, 409, { error: 'Există deja un joc cu numele ăsta.' });
          await fsp.rename(path.join(dir(), vechi), to);
          // salvările îl urmează
          const bv = vechi.replace(ROM, ''), sal = await fsp.readdir(sdir()).catch(() => []);
          for (const n of sal) if (n.startsWith(bv + '.') && TIP.test(n.slice(bv.length + 1))) await fsp.rename(path.join(sdir(), n), path.join(sdir(), nou + n.slice(bv.length))).catch(() => {});
          for (const x of ['.licenta.txt']) await fsp.rename(path.join(dir(), bv + x), path.join(dir(), nou + x)).catch(() => {});
          return json(res, 200, { ok: true, id: nou + '.gba' });
        }
        return json(res, 404, { error: 'nu există' });
      } catch (e) {
        const code = typeof e.code === 'number' ? e.code : 500;
        if (code === 500) console.error('ludoteca:', e);
        if (!res.headersSent) json(res, code, { error: e.message });
      }
    },
  };
};
