'use strict';
// Găsește: căutare după sens în fișierele utilizatorului (documente + poze) și organizarea pozelor. Doar proprietarul.
//   GET /cautare?q=&tip=toate|doc|poza&smart=0|1&n=30   GET /cautare/stare   GET /cautare/poze?grup=momente|duplicate|neclare
//   POST /cautare/scaneaza | /cautare/ai-acum | /cautare/opreste
// Cod intern în mods/cautare/ (cauta.js, extrage.js, ai.js, poze.js). Indexul: /state/cautare/index.json
const fs = require('fs');
const path = require('path');
const scrieSigur = require('./agent/scrie');
const { Index, cauta } = require('./cautare/cauta');
const { scaneaza } = require('./cautare/extrage');
const AI = require('./cautare/ai');
const Poze = require('./cautare/poze');

module.exports = ctx => {
  const DIR = path.join(ctx.STATE, 'cautare');
  const FIS = path.join(DIR, 'index.json');
  try { fs.mkdirSync(DIR, { recursive: true }); } catch { /* nimic */ }

  let fisiere = {}, ultimaScanare = null, eroare = null;
  try { const j = JSON.parse(fs.readFileSync(FIS, 'utf8')); fisiere = j.fisiere || {}; ultimaScanare = j.ultimaScanare || null; } catch { /* index nou */ }
  const index = new Index().construieste(fisiere);
  let lucreaza = null, opresteAI = false, ultimaScriere = 0, sterge = null;

  function salveaza(forta) {
    const acum = Date.now();
    if (!forta && acum - ultimaScriere < 30000) { if (!sterge) sterge = setTimeout(() => { sterge = null; salveaza(true); }, 30000 - (acum - ultimaScriere)); return; }
    if (sterge) { clearTimeout(sterge); sterge = null; }
    ultimaScriere = acum;
    try { scrieSigur(FIS, JSON.stringify({ fisiere, ultimaScanare })); } catch (e) { eroare = 'nu pot scrie indexul: ' + e.message; }
  }
  const reconstruieste = () => index.construieste(fisiere);

  // ---------- scanarea ----------
  async function scanare() {
    if (lucreaza) return false;
    lucreaza = 'scanare'; eroare = null;
    try {
      await scaneaza(ctx.ROOT, fisiere, { progres: () => salveaza(false) });
      ultimaScanare = Date.now();
    } catch (e) { eroare = 'scanare: ' + e.message; console.warn('cautare:', eroare); }
    reconstruieste(); salveaza(true);
    lucreaza = null;
    return true;
  }

  // ---------- etapa AI ----------
  const oraRO = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hour12: false }).format(new Date()) % 24;
  const noapte = () => { const o = oraRO(); return o >= 1 && o < 6; };
  const coada = () => Object.entries(fisiere).filter(([, f]) => !f.ai && (f.incercariAI || 0) < 3);
  const poateAI = () => !!(ctx.bus && ctx.bus.localMsgs && ctx.bus.local);
  const pauza = ms => new Promise(r => setTimeout(r, ms));

  async function etapaAI(manual) {
    if (lucreaza || !poateAI()) return false;
    lucreaza = 'ai'; opresteAI = false; eroare = null;
    try {
      for (;;) {
        if (opresteAI || !poateAI() || (!manual && !noapte())) break;
        const urm = coada()[0];
        if (!urm) break;
        const [cale, f] = urm;
        try {
          if (f.tip === 'doc' && String(f.text || '').trim().length < 40) f.ai = true;   // nimic de rezumat
          else {
            const r = f.tip === 'doc' ? await AI.documentAI(ctx, f) : await AI.pozaAI(ctx, path.join(ctx.ROOT, cale));
            Object.assign(f, r, { ai: true });
          }
        } catch (e) {
          f.incercariAI = (f.incercariAI || 0) + 1; eroare = 'AI ' + cale + ': ' + e.message;
        }
        reconstruieste(); salveaza(false);
        await pauza(2000);
      }
    } finally { lucreaza = null; reconstruieste(); salveaza(true); }
    return true;
  }

  // ---------- căutarea ----------
  const cache = new Map();   // întrebare → { t, ext }
  async function extinse(q) {
    const k = q.toLowerCase().trim();
    const c = cache.get(k);
    if (c && Date.now() - c.t < 3600000) return c.ext;
    let ext = null;
    try { if (ctx.bus && ctx.bus.chat) ext = await AI.extinde(ctx, q); } catch { /* fără extindere */ }
    if (ext) { cache.set(k, { t: Date.now(), ext }); if (cache.size > 200) cache.delete(cache.keys().next().value); }
    return ext;
  }

  async function cautaTot(q, { tip = 'toate', smart = false, n = 30 } = {}) {
    const t0 = Date.now();
    q = String(q || '').trim();
    if (!['toate', 'doc', 'poza'].includes(tip)) tip = 'toate';
    n = Math.max(1, Math.min(100, +n || 30));
    if (!q) return { rezultate: [], extinse: [], durataMs: 0 };
    let ext = null;
    if (smart) ext = await extinse(q);
    const cuv = ext ? ext.cuvinte : [];
    let tipEf = tip, per = null;
    if (ext) { if (tip === 'toate' && ext.tip) tipEf = ext.tip; per = ext.perioada; }
    let rez = cauta(index, q, { extinse: cuv, tip: tipEf, perioada: per, n });
    if (!rez.length && (tipEf !== tip || per)) rez = cauta(index, q, { extinse: cuv, tip, n });   // filtrele ghicite de model au dat zero
    return { rezultate: rez, extinse: cuv, durataMs: Date.now() - t0 };
  }

  function stare() {
    const v = Object.values(fisiere);
    return {
      fisiere: v.length, documente: v.filter(f => f.tip === 'doc').length, poze: v.filter(f => f.tip === 'poza').length,
      cuAI: v.filter(f => f.ai).length, coadaAI: coada().length, ultimaScanare, lucreazaAcum: lucreaza, eroare,
    };
  }

  if (ctx.bus) ctx.bus.cautare = { cauta: cautaTot, stare };

  // ---------- programare ----------
  const tm = [];
  tm.push(setTimeout(() => { scanare(); }, 120000));
  tm.push(setInterval(() => { scanare(); }, 30 * 60000));
  tm.push(setInterval(() => { if (noapte() && coada().length) etapaAI(false); }, 60000));
  for (const t of tm) if (t.unref) t.unref();

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/cautare' && !route.startsWith('/cautare/')) return false;
      if (ctx.who()?.role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
      const sp = url.searchParams;
      if (req.method === 'GET') {
        if (route === '/cautare') return ctx.json(res, 200, await cautaTot(sp.get('q'), { tip: sp.get('tip') || 'toate', smart: sp.get('smart') === '1', n: sp.get('n') }));
        if (route === '/cautare/stare') return ctx.json(res, 200, stare());
        if (route === '/cautare/poze') {
          const g = sp.get('grup');
          if (g === 'momente') return ctx.json(res, 200, { grupuri: Poze.momente(fisiere) });
          if (g === 'duplicate') return ctx.json(res, 200, { grupuri: Poze.duplicate(fisiere) });
          if (g === 'neclare') return ctx.json(res, 200, { poze: Poze.neclare(fisiere), prag: Poze.PRAG_NECLAR });
          return ctx.json(res, 400, { error: 'grup necunoscut' });
        }
      } else if (req.method === 'POST') {
        if (route === '/cautare/scaneaza') { const pornit = !lucreaza; if (pornit) scanare(); return ctx.json(res, 200, { ok: true, pornit, lucreazaAcum: lucreaza || 'scanare' }); }
        if (route === '/cautare/ai-acum') {
          if (!poateAI()) return ctx.json(res, 200, { ok: false, eroare: 'LLM-ul local nu e disponibil' });
          const pornit = !lucreaza; if (pornit) etapaAI(true);
          return ctx.json(res, 200, { ok: true, pornit, lucreazaAcum: lucreaza || 'ai' });
        }
        if (route === '/cautare/opreste') { opresteAI = true; return ctx.json(res, 200, { ok: true }); }
      }
      return false;
    },
  };
};
