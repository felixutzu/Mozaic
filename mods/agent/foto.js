'use strict';
// Modelul FOTO al atelierelor: o poză din cuvinte (piesa văzută din lateral pe fundal alb, sau o hartă de adâncime pentru relief).
// Din poză, Atelier 3D scoate conturul de strung / relieful de freză (în browser) → CAM 3D → program CNC.
//   FLUX.2 Klein prin NVIDIA (cheia NVIDIA din Asistent, gratuit, ~15 s) · Pollinations (fără cheie, o poză la ~45 s de pe IP)
const fs = require('fs');
const path = require('path');
const comutator = require('./comutator');

const MODELE = {
  'flux-klein': { name: 'FLUX.2 Klein', note: 'NVIDIA · gratuit · ~15 s', cheie: 'nvidia' },
  pollinations: { name: 'Pollinations', note: 'fără cheie · o poză la 45 s', cheie: null },
};
const dormi = ms => new Promise(r => setTimeout(r, ms));
const mime = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0x52 && b[1] === 0x49 ? 'image/webp' : '';

module.exports = function foto(ctx) {
  if (ctx.bus && ctx.bus.foto) return ctx.bus.foto;
  const chei = () => { try { return JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'chei.json'), 'utf8')); } catch { return {}; } };
  const ST = {}; // model → { ok, nu, ms, ultimNu, motiv }
  const noteaza = (m, ok, ms, motiv) => { const s = ST[m] || (ST[m] = { ok: 0, nu: 0, ms: 0, ultimNu: 0, motiv: '' }); if (ok) { s.ok++; s.ms = s.ms ? s.ms * 0.7 + ms * 0.3 : ms; } else { s.nu++; s.ultimNu = Date.now(); s.motiv = String(motiv || '').slice(0, 120); } };
  const disponibile = () => { const k = chei(); return Object.entries(MODELE).filter(([, m]) => !m.cheie || k[m.cheie]).map(([id, m]) => ({ id, name: m.name, note: m.note })); };

  async function fluxKlein(prompt, o) {
    const k = chei().nvidia; if (!k) throw new Error('lipsește cheia NVIDIA');
    const w = Math.min(1024, Math.max(512, Math.round((o.latime || 1024) / 64) * 64)), h = Math.min(1024, Math.max(512, Math.round((o.inaltime || 1024) / 64) * 64));
    const r = await fetch('https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.2-klein-4b', {
      method: 'POST', headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ prompt: prompt.slice(0, 1500), width: w, height: h, steps: 4 }), signal: AbortSignal.timeout(90000) });
    const t = await r.text();
    if (!r.ok) throw new Error('NVIDIA ' + r.status + ': ' + t.slice(0, 160));
    const a = (JSON.parse(t).artifacts || [])[0];
    if (!a || !a.base64) throw new Error('NVIDIA nu a dat nicio imagine');
    if (a.finishReason && !/success/i.test(a.finishReason)) throw new Error('NVIDIA: ' + a.finishReason);
    return Buffer.from(a.base64, 'base64');
  }
  let pollUltim = 0;
  async function pollinations(prompt, o) {
    const asteapta = 46000 - (Date.now() - pollUltim); if (asteapta > 0) { if (o.job) o.job.mesaj = 'Pollinations: aștept ' + Math.ceil(asteapta / 1000) + ' s (o poză la 45 s)…'; await dormi(asteapta); }
    pollUltim = Date.now();
    const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt.slice(0, 900)) + '?width=' + (o.latime || 1024) + '&height=' + (o.inaltime || 1024) + '&nologo=true&model=flux';
    const r = await fetch(u, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error('Pollinations ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  }
  const FUNCTII = { 'flux-klein': fluxKlein, pollinations };

  // genereaza(prompt, { latime, inaltime, job, model }) → { img, mime, model, name, ms } | { error }
  async function genereaza(prompt, o = {}) {
    const pref = comutator.citeste(ctx.STATE);
    if (!o.model && pref.foto === 'oprit') return { error: 'Modelul foto e oprit din comutatorul AI.' };
    const disp = disponibile().map(m => m.id);
    const ales = o.model || (pref.foto !== 'auto' ? pref.foto : null);
    let lista = disp.filter(m => m !== ales);
    // cele care tocmai au căzut trec la coadă
    lista.sort((a, b) => ((ST[a] && Date.now() - ST[a].ultimNu < 5 * 60e3) ? 1 : 0) - ((ST[b] && Date.now() - ST[b].ultimNu < 5 * 60e3) ? 1 : 0));
    if (ales && disp.includes(ales)) lista = pref.strict && !o.model ? [ales] : [ales, ...lista];
    if (!lista.length) return { error: 'Niciun model foto disponibil (pune cheia NVIDIA în Asistent → setări).' };
    let ultima = '';
    for (const m of lista) {
      if (o.job && o.job.oprit) return { error: 'oprit' };
      const t0 = Date.now();
      if (o.job) o.job.mesaj = 'Poza: ' + MODELE[m].name + '…';
      try {
        const img = await FUNCTII[m](prompt, o), tip = mime(img);
        if (!tip || img.length < 2000) throw new Error('nu a venit o imagine');
        noteaza(m, true, Date.now() - t0);
        return { img, mime: tip, model: m, name: MODELE[m].name, ms: Date.now() - t0 };
      } catch (e) { noteaza(m, false, 0, e.message); ultima = MODELE[m].name + ': ' + e.message; }
    }
    return { error: ultima || 'modelele foto nu au răspuns' };
  }
  const raport = () => Object.fromEntries(Object.entries(ST).map(([m, s]) => [m, { rata: Math.round(s.ok / Math.max(1, s.ok + s.nu) * 100), ms: Math.round(s.ms), motiv: s.nu ? s.motiv : '' }]));
  const api = { genereaza, disponibile, raport };
  if (ctx.bus) ctx.bus.foto = api;
  return api;
};
