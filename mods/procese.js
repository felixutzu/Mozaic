'use strict';
// Managerul de activități: citește ce scrie agentul gazdei (gazda.py + gazda_procese.py, rulat ca root pe server)
// și îi trimite comenzi ca fișiere-date. Verificările de siguranță se fac pe gazdă; aici doar filtrăm forma.
const fs = require('fs');
const path = require('path');
module.exports = ctx => {
  const G = path.join(ctx.STATE, 'gazda.json');
  let cache = null, mt = 0;
  const read = () => {
    try { const st = fs.statSync(G); if (st.mtimeMs !== mt) { mt = st.mtimeMs; cache = JSON.parse(fs.readFileSync(G, 'utf8')); } } catch { cache = null; }
    return cache && Date.now() - cache.t < 20000 && cache.procese ? cache : null;
  };
  const ACT = new Set(['term', 'kill', 'stop', 'start', 'restart', 'autostart-off', 'autostart-on', 'logs']);
  let seq = 0;
  return {
    async apiRoute(req, res, url, route) {
      if (route === '/procese') {
        const g = read();
        if (!g) return ctx.json(res, 200, { agent: false });
        return ctx.json(res, 200, { agent: true, t: g.t, cpu: g.cpu, cores: g.cores, load: g.load, mem: g.mem, swap: g.swap, uptime: g.uptime,
          procese: g.procese, grupuri: g.grupuri, sugestii: g.sugestii, comenzi: (g.commands || []).filter(c => c.actiune).map(c => ({ id: c.id, ok: c.ok, mesaj: c.mesaj || c.msg, t: c.t })) });
      }
      if (route === '/procese/cmd' && req.method === 'POST') {
        const b = await ctx.bodyJson(req);
        const actiune = String(b.actiune || '');
        if (!ACT.has(actiune)) return ctx.json(res, 400, { error: 'acțiune necunoscută' });
        const c = { actiune };
        if (actiune === 'term' || actiune === 'kill') {
          if (!Number.isInteger(b.pid) || !Number.isFinite(b.start)) return ctx.json(res, 400, { error: 'lipsește procesul' });
          c.pid = b.pid; c.start = Math.round(b.start);
        } else {
          if (!/^(container|unit):[A-Za-z0-9][A-Za-z0-9_.@-]{0,120}$/.test(String(b.grup || ''))) return ctx.json(res, 400, { error: 'grup' });
          c.grup = b.grup;
        }
        if (!read()) return ctx.json(res, 503, { error: 'agentul gazdei nu rulează' });
        const dir = path.join(ctx.STATE, 'comenzi');
        const id = Date.now() + '-p' + (++seq) + '.json';
        try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, id), JSON.stringify(c)); }
        catch (e) { return ctx.json(res, 500, { error: 'nu pot scrie comanda: ' + e.code }); }
        return ctx.json(res, 200, { ok: true, id });
      }
      if (route === '/procese/jurnal') {
        const gr = String(url.searchParams.get('grup') || '');
        if (!/^(container|unit):[A-Za-z0-9][A-Za-z0-9_.@-]{0,120}$/.test(gr)) return ctx.json(res, 400, { error: 'grup' });
        try { return ctx.json(res, 200, { text: fs.readFileSync(path.join(ctx.STATE, 'jurnale', gr.replace(/[^A-Za-z0-9_.-]/g, '_') + '.txt'), 'utf8') }); }
        catch { return ctx.json(res, 404, { error: 'încă nu există' }); }
      }
      return false;
    },
  };
};
