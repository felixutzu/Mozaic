'use strict';
// Creierul atelierelor (CNC, Program CNC, Atelier 3D): alege modelele AI după cum au mers în ultima vreme,
// pornește următorul model în paralel dacă primul tace prea mult („hedging”) și acceptă doar un răspuns valid.
// Statistica stă în /state/creier-stat.json (succese, eșecuri, timpi), ca ordinea să se adapteze singură.
const fs = require('fs');
const path = require('path');
const comutator = require('./comutator');

// ordinea de bază, după calitate, pe tipuri de sarcini (modelele indisponibile sunt sărite)
const ORDINE = {
  cod: ['cerebras', 'nemotron', 'gemini-flash', 'groq', 'kimi', 'openrouter', 'albina', 'mistral-large', 'gemini-lite', 'mistral', 'local'],
  json: ['cerebras', 'gemini-flash', 'nemotron', 'groq', 'gemini-lite', 'openrouter', 'kimi', 'mistral-large', 'albina', 'mistral', 'local'],
  text: ['cerebras', 'gemini-flash', 'groq', 'nemotron', 'gemini-lite', 'kimi', 'openrouter', 'mistral-large', 'mistral', 'albina', 'local'],
};
const dormi = ms => new Promise(r => setTimeout(r, ms));

module.exports = function creier(ctx) {
  if (ctx.bus && ctx.bus.creier) return ctx.bus.creier; // un singur creier pentru toate modulele
  const FIS = path.join(ctx.STATE, 'creier-stat.json');
  let ST = {};
  try { ST = JSON.parse(fs.readFileSync(FIS, 'utf8')) || {}; } catch { /* nou */ }
  let tmSalv = null;
  const salveaza = () => { clearTimeout(tmSalv); tmSalv = setTimeout(() => { try { fs.writeFileSync(FIS + '.tmp', JSON.stringify(ST)); fs.renameSync(FIS + '.tmp', FIS); } catch { /* nimic */ } }, 2000); };
  const stat = m => ST[m] || (ST[m] = { ok: 0, nu: 0, ms: 0, ultimNu: 0, ultimOk: 0, motiv: '' });
  const noteaza = (m, ok, ms, motiv) => {
    if (ok) succes(m); else esec(m, motiv);
    const s = stat(m);
    // medie mobilă: contează mai mult ce s-a întâmplat recent
    s.ok = s.ok * 0.9 + (ok ? 1 : 0); s.nu = s.nu * 0.9 + (ok ? 0 : 1);
    if (ok) { s.ms = s.ms ? s.ms * 0.7 + ms * 0.3 : ms; s.ultimOk = Date.now(); } else { s.ultimNu = Date.now(); s.motiv = String(motiv || '').slice(0, 120); }
    salveaza();
  };
  // ---------- răcire per model + jurnal fără spam ----------
  // 429 / „ocupat” / „s-a blocat”: modelul e sărit 60 s, apoi 2, 4 … până la 15 min; primul succes îl resetează.
  const RACIRE = {};   // model → { n: eșecuri la rând, pana: ms }
  const ERORI = {};    // model → { ts: [ms], ultimLog, numarat, motiv }
  const REFUZ = /\b429\b|ocupat|limita|rate.?limit|quota|s-a blocat|blocat|supraînc|overload|unavailable|\b503\b/i;
  const numeModel = m => { try { return ((disponibile().find(x => x.id === m) || {}).name) || m; } catch { return m; } };
  const racit = m => !!(RACIRE[m] && RACIRE[m].pana > Date.now());
  function jurnalEroare(m, motiv) {
    const e = ERORI[m] || (ERORI[m] = { ts: [], ultimLog: 0, numarat: 0, motiv: '' }), acum = Date.now();
    e.ts.push(acum); e.motiv = String(motiv || '').slice(0, 100);
    if (e.ts.length > 500) e.ts = e.ts.slice(-500);
    if (acum - e.ultimLog > 10 * 60e3 && e.numarat === 0) { e.ultimLog = acum; console.log('creier: ' + numeModel(m) + ' — ' + e.motiv); }
    else e.numarat++;
  }
  function esec(m, motiv) {
    jurnalEroare(m, motiv);
    if (REFUZ.test(String(motiv || '')) && !/^răspuns nefolositor/.test(motiv)) {
      const r = RACIRE[m] || (RACIRE[m] = { n: 0, pana: 0 });
      r.n++; r.pana = Date.now() + Math.min(15 * 60e3, 60e3 * Math.pow(2, r.n - 1));
    }
  }
  const succes = m => { if (RACIRE[m]) { RACIRE[m].n = 0; RACIRE[m].pana = 0; } };
  setInterval(() => {
    const lim = Date.now() - 10 * 60e3;
    for (const [m, e] of Object.entries(ERORI)) {
      e.ts = e.ts.filter(t => t > lim);
      if (e.numarat > 0) { console.log('creier: ' + numeModel(m) + ': ' + e.numarat + ' refuzuri/erori în ultimele 10 min (ultima: ' + e.motiv + ')'); e.numarat = 0; e.ultimLog = Date.now(); }
    }
  }, 10 * 60e3).unref();
  // pentru panoul de sănătate: [{ model, racitPanaLa (ms sau null), erori10min }]
  function stareModele() {
    const lim = Date.now() - 10 * 60e3, ids = new Set([...Object.keys(RACIRE), ...Object.keys(ERORI)]);
    return [...ids].map(m => ({ model: m, nume: numeModel(m), racitPanaLa: racit(m) ? RACIRE[m].pana : null, erori10min: ERORI[m] ? ERORI[m].ts.filter(t => t > lim).length : 0 }));
  }
  const disponibile = () => {
    const lista = typeof ctx.bus.models === 'function' ? ctx.bus.models() : [];
    let sanatate = {}; try { sanatate = typeof ctx.bus.modelHealth === 'function' ? ctx.bus.modelHealth() : {}; } catch { /* nimic */ }
    return lista.filter(m => !(sanatate[m.id] && sanatate[m.id].mort));
  };
  // scor: ordinea de calitate + penalizări pentru eșecuri recente și lentoare
  function ordine(sarcina, explicit, vedere) {
    const disp = disponibile(), ids = new Set(disp.map(m => m.id));
    const faraRacite = l => { const ok = l.filter(m => !racit(m)); return ok.length ? ok : l; }; // dacă toate sunt răcite, le încercăm tot
    if (explicit && explicit.length) return faraRacite(explicit.filter(m => ids.has(m)));
    const baza = (ORDINE[sarcina] || ORDINE.text).filter(m => ids.has(m) && (!vedere || (disp.find(x => x.id === m) || {}).vision));
    const acum = Date.now();
    const scor = (m, i) => {
      const s = stat(m); let p = i * 10;
      const rata = (s.ok + 0.5) / (s.ok + s.nu + 1); p += (1 - rata) * 40;
      if (acum - s.ultimNu < 5 * 60e3 && s.ultimNu > s.ultimOk) p += 60;      // tocmai a căzut
      else if (acum - s.ultimNu < 20 * 60e3 && s.ultimNu > s.ultimOk) p += 25;
      if (s.ms > 90e3) p += 15; else if (s.ms > 40e3) p += 6;
      if (m === 'local') p += 200; // Gemma doar când nu merge nimic altceva
      return p;
    };
    const lista = faraRacite(baza).map((m, i) => [m, scor(m, i)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    // modelul ales din comutatorul AI merge primul (sau singur, dacă e „doar el”); restul rămân rezervă
    const pref = comutator.citeste(ctx.STATE);
    if (pref.chat && pref.chat !== 'auto' && ids.has(pref.chat) && (!vedere || (disp.find(x => x.id === pref.chat) || {}).vision))
      return pref.strict ? [pref.chat] : [pref.chat, ...lista.filter(m => m !== pref.chat)].filter((m, i) => i === 0 || !racit(m) || lista.every(racit));
    return lista;
  }

  // cere(mesaje, { sarcina, valid, job, modele, paralel, hedgeMs, timeoutMs, vedere, eticheta })
  //   valid(text) → true | mesaj de eroare (răspunsul e respins și se încearcă alt model)
  //   job: { oprit, mesaj } — se actualizează mesajul pentru interfață
  async function cere(mesaje, o = {}) {
    if (typeof ctx.bus.chat !== 'function') return { error: 'Asistentul (LLM) nu e disponibil pe server.' };
    const job = o.job || {}, sarcina = o.sarcina || 'text';
    const paralel = o.paralel || 2, hedgeMs = o.hedgeMs || 22000, timeoutMs = o.timeoutMs || 6 * 60e3;
    const t0 = Date.now();
    let runde = 0, ultimaEroare = '';
    while (runde < 3) {
      const lista = ordine(sarcina, o.modele, o.vedere);
      if (!lista.length) return { error: 'niciun model AI disponibil acum (verifică cheile în Asistent → setări)' };
      const rezultat = await new Promise(rezolva => {
        let urm = 0, active = 0, terminat = false, tm = null;
        const fin = r => { if (terminat) return; terminat = true; clearTimeout(tm); clearInterval(veghe); rezolva(r); };
        const nume = m => ((disponibile().find(x => x.id === m) || {}).name) || m;
        const actualizeaza = () => { job.modeleActive = [...activeSet].map(nume); job.mesaj = (o.eticheta || 'Gândește') + ': ' + job.modeleActive.join(' + ') + '…'; };
        const activeSet = new Set();
        const porneste = () => {
          if (terminat || urm >= lista.length || active >= paralel) return false;
          const m = lista[urm++]; active++; activeSet.add(m); actualizeaza();
          const ts = Date.now();
          ctx.bus.chat({ models: [m], messages: mesaje, stopped: () => terminat || !!job.oprit }).then(r => {
            active--; activeSet.delete(m);
            if (terminat) { if (r && r.text) noteaza(m, true, Date.now() - ts); return; }
            const text = r && r.text;
            let v = text ? (o.valid ? o.valid(text) : true) : (r && r.error) || 'răspuns gol';
            if (text && v === true) { noteaza(m, true, Date.now() - ts); return fin({ text, model: m, name: nume(m), ms: Date.now() - t0 }); }
            if (text) v = 'răspuns nefolositor: ' + v;
            noteaza(m, false, 0, v); ultimaEroare = nume(m) + ': ' + v;
            actualizeaza();
            if (!porneste() && active === 0) fin(null);
          }).catch(e => { active--; activeSet.delete(m); noteaza(m, false, 0, e.message); ultimaEroare = e.message; if (!porneste() && active === 0) fin(null); });
          // dacă tace prea mult, pornește și următorul
          clearTimeout(tm); tm = setTimeout(() => porneste(), hedgeMs);
          return true;
        };
        const veghe = setInterval(() => { if (job.oprit || Date.now() - t0 > timeoutMs) fin(null); }, 1000);
        porneste();
      });
      if (rezultat) return rezultat;
      if (job.oprit) return { error: 'oprit' };
      if (Date.now() - t0 > timeoutMs) return { error: 'niciun model nu a răspuns la timp (' + Math.round(timeoutMs / 60e3) + ' min). ' + ultimaEroare };
      runde++;
      job.mesaj = 'Toate modelele sunt ocupate acum; reîncerc în câteva secunde (' + runde + '/2)…';
      await dormi(7000);
    }
    return { error: ultimaEroare || 'toate modelele au eșuat' };
  }
  const raport = () => Object.fromEntries(Object.entries(ST).filter(([, s]) => s.ok + s.nu > 0.3).map(([m, s]) => [m, { rata: Math.round(s.ok / (s.ok + s.nu) * 100), ms: Math.round(s.ms), ultimOk: s.ultimOk, ultimNu: s.ultimNu, motiv: s.motiv }]));
  const api = { cere, ordine, raport, disponibile, stareModele, jurnalEroare: esec };
  if (ctx.bus) ctx.bus.creier = api;
  return api;
};
module.exports.ORDINE = ORDINE;
