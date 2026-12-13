'use strict';
// Comutatorul AI: bulina din Atelier 3D / Atelier CNC citește și schimbă aici modelul de chat și modelul foto preferate.
//   GET  /api/ai/comutator → { pref, chat: [...], foto: [...] }
//   POST /api/ai/comutator { chat, foto, strict } → { pref }
const comutator = require('./agent/comutator');

module.exports = ctx => {
  const creier = require('./agent/creier')(ctx), foto = require('./agent/foto')(ctx);
  const lista = () => {
    const st = creier.raport(), fs = foto.raport();
    return {
      pref: comutator.citeste(ctx.STATE),
      chat: creier.disponibile().map(m => ({ id: m.id, name: m.name, vision: !!m.vision, local: !!m.local, rata: st[m.id] ? st[m.id].rata : null, ms: st[m.id] ? st[m.id].ms : null })),
      foto: foto.disponibile().map(m => ({ ...m, rata: fs[m.id] ? fs[m.id].rata : null, ms: fs[m.id] ? fs[m.id].ms : null })),
    };
  };
  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/ai/comutator') return false;
      if ((ctx.who?.() || {}).role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul poate schimba modelele AI' });
      if (req.method === 'POST') { const b = await ctx.bodyJson(req); comutator.scrie(ctx.STATE, b || {}); }
      return ctx.json(res, 200, lista());
    },
  };
};
