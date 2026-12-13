'use strict';
// Sănătate: memorie, procesor, disc, mărimea stării pe dosare, ultimele erori și starea modelelor AI.
//   GET /sanatate — doar proprietarul
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

module.exports = ctx => {
  // ---------- ultimele erori (buffer circular de 100) ----------
  const erori = [];
  for (const fn of ['error', 'warn']) {
    const orig = console[fn].bind(console);
    console[fn] = (...a) => {
      try {
        const text = a.map(x => x instanceof Error ? (x.stack || x.message) : typeof x === 'string' ? x : JSON.stringify(x)).join(' ').slice(0, 300);
        erori.push({ t: Date.now(), nivel: fn, text });
        if (erori.length > 100) erori.shift();
      } catch { /* nimic */ }
      return orig(...a);
    };
  }

  // ---------- mărimea /state pe dosare (cel mult o dată la 10 min) ----------
  let dim = { t: 0, dosare: null, lucreaza: false };
  function calculeazaDim() {
    if (dim.lucreaza || Date.now() - dim.t < 600000) return;
    dim.lucreaza = true;
    execFile('du', ['-s', '-k', '-x', '--', ...safeDirs()], { timeout: 120000, maxBuffer: 1 << 20 }, (err, out) => {
      dim.lucreaza = false; dim.t = Date.now();
      const d = [];
      for (const l of String(out || '').split('\n')) {
        const m = /^(\d+)\t(.+)$/.exec(l); if (m) d.push({ nume: path.basename(m[2]), kb: +m[1] });
      }
      d.sort((a, b) => b.kb - a.kb);
      dim.dosare = d;
    });
  }
  function safeDirs() {
    try { return fs.readdirSync(ctx.STATE, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(ctx.STATE, e.name)); } catch { return []; }
  }

  const disc = p => { try { const s = fs.statfsSync(p); return { total: s.blocks * s.bsize, liber: s.bavail * s.bsize }; } catch { return null; } };
  function memorie() {
    const o = { total: os.totalmem(), liber: os.freemem(), disponibil: null, swapTotal: null, swapLiber: null };
    try {
      const t = fs.readFileSync('/proc/meminfo', 'utf8');
      const g = k => { const m = new RegExp('^' + k + ':\\s+(\\d+)', 'm').exec(t); return m ? +m[1] * 1024 : null; };
      o.disponibil = g('MemAvailable'); o.swapTotal = g('SwapTotal'); o.swapLiber = g('SwapFree');
    } catch { /* nimic */ }
    return o;
  }
  function modele() {
    try { const c = ctx.bus && ctx.bus.creier; if (c && typeof c.stareModele === 'function') return c.stareModele(); } catch { /* nimic */ }
    return null;
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/sanatate' || req.method !== 'GET') return false;
      if (ctx.who()?.role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
      calculeazaDim();
      const pm = process.memoryUsage();
      return ctx.json(res, 200, {
        t: Date.now(),
        memorie: memorie(),
        cpu: { nuclee: os.cpus().length, incarcare: os.loadavg() },
        disc: { state: disc('/state'), date: disc('/data/home') },
        dimensiuni: { calculat: dim.t || null, lucreaza: dim.lucreaza, dosare: dim.dosare },
        proces: { uptime: Math.round(process.uptime()), rss: pm.rss, heap: pm.heapUsed },
        erori: erori.slice(-30).reverse(),
        modele: modele(),
      });
    },
  };
};
