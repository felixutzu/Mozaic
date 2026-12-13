'use strict';
// Fabrica — constructorul ca agent: în loc să scrie totul dintr-o încercare, se uită singur prin cod, rulează testele,
// inspectează pagina și repară pas cu pas (ca un programator). Merge cu orice model gratuit care știe unelte.
// Lucrează pe o copie a fișierelor; Fabrica păstrează rezultatul doar dacă iese mai bine la teste.
const C = require('./cod');

const TOOLS = [
  { name: 'citeste', desc: 'Citește un fișier al proiectului (cu numere de linie). Pentru fișiere mari dă de_la/pana_la.',
    params: { type: 'object', properties: { cale: { type: 'string' }, de_la: { type: 'integer' }, pana_la: { type: 'integer' } }, required: ['cale'] } },
  { name: 'cauta', desc: 'Caută un text în toate fișierele (fără majuscule). Întoarce fișier:linie: conținut.',
    params: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'modifica', desc: 'Aplică modificări în formatul Fabricii: blocuri „### FILE: cale” + ```cod``` (fișier întreg) sau „### EDIT: cale” + <<<<<<< SEARCH / ======= / >>>>>>> REPLACE. Întoarce ce s-a aplicat și erorile.',
    params: { type: 'object', properties: { blocuri: { type: 'string' } }, required: ['blocuri'] } },
  { name: 'ruleaza_teste', desc: 'Rulează testele etapei și pe cele vechi pe codul de acum. Întoarce raportul testerului.',
    params: { type: 'object', properties: {} } },
  { name: 'inspecteaza', desc: 'Rulează JavaScript în aplicația proaspăt deschisă (cu obiectul T disponibil) și întoarce rezultatul lui return. Ex: return [...document.querySelectorAll("button")].map(b => b.id)',
    params: { type: 'object', properties: { cod: { type: 'string' } }, required: ['cod'] } },
  { name: 'gata', desc: 'Termină: când testele trec sau nu mai ai ce face. Scrie pe scurt ce ai făcut.',
    params: { type: 'object', properties: { nota: { type: 'string' } }, required: ['nota'] } },
];

const numbered = (txt, a, b) => { const L = txt.split('\n'); a = Math.max(1, a || 1); b = Math.min(L.length, b || L.length);
  return L.slice(a - 1, b).map((l, i) => String(a + i).padStart(4) + '| ' + l).join('\n') + (b < L.length ? `\n… (${L.length} linii în total)` : ''); };

// step(model, msgs, tools) → { text, calls:[{id,name,args}], error }; test(files) → { rep, pass, score }; inspect(files, cod) → text
async function run({ step, model, system, task, files, test, inspect, stopped, maxSteps = 16, maxMs = 12 * 60000, log }) {
  let work = { ...files }, last = null, nota = '', steps = 0;
  const t0 = Date.now();
  const msgs = [{ role: 'system', content: system }, { role: 'user', content: task }];
  const exec = async (name, a) => {
    if (name === 'citeste') { const f = work[a.cale]; if (f == null) return `Nu există ${a.cale}. Fișiere: ${Object.keys(work).join(', ')}`; const out = numbered(f, a.de_la, a.pana_la); return out.length > 14000 ? out.slice(0, 14000) + '\n… (tăiat: cere de_la/pana_la)' : out; }
    if (name === 'cauta') { const q = String(a.text || '').toLowerCase(); if (!q) return 'Text gol.'; const hits = [];
      for (const [k, v] of Object.entries(work)) v.split('\n').forEach((l, i) => { if (hits.length < 40 && l.toLowerCase().includes(q)) hits.push(`${k}:${i + 1}: ${l.trim().slice(0, 160)}`); });
      return hits.join('\n') || 'Nimic găsit.'; }
    if (name === 'modifica') { const pr = C.parse(a.blocuri); const ap = C.apply(work, pr.ops.filter(o => o.kind !== 'test')); work = ap.files;
      const errs = [...pr.problems, ...ap.errors]; if (pr.empty) errs.push('niciun bloc ### FILE / ### EDIT');
      return `Aplicat: ${ap.applied}.` + (errs.length ? '\nErori (nu s-au aplicat):\n- ' + errs.join('\n- ') : ''); }
    if (name === 'ruleaza_teste') { last = await test(work); return (last.pass ? 'TOATE TESTELE TREC. Poți apela gata.\n\n' : '') + last.rep; }
    if (name === 'inspecteaza') return await inspect(work, String(a.cod || ''));
    return 'Unealtă necunoscută.';
  };
  for (; steps < maxSteps; steps++) {
    if (stopped && stopped()) break;
    if (Date.now() - t0 > maxMs) { log && log('timp expirat'); break; }
    const r = await step(model, msgs, TOOLS);
    if (r.error && !r.calls?.length && !r.text) { log && log('eroare model: ' + r.error); if (r.busy || steps === 0) return { error: r.error, files: work, steps }; break; }
    if (!r.calls || !r.calls.length) {
      // a răspuns cu text: poate a scris direct blocuri de cod
      if (/###\s*(FILE|EDIT)\s*:/i.test(r.text || '')) { const out = await exec('modifica', { blocuri: r.text }); msgs.push({ role: 'assistant', content: r.text }, { role: 'user', content: out + '\nFolosește uneltele (modifica, ruleaza_teste, gata).' }); continue; }
      nota = String(r.text || '').slice(0, 300); break;
    }
    const parsed = r.calls.map(c => { let a = {}; try { a = typeof c.args === 'string' ? JSON.parse(c.args || '{}') : (c.args || {}); } catch { a = { __rau: true }; } return { c, a }; });
    msgs.push({ role: 'assistant', content: r.text || '', tool_calls: parsed.map(({ c, a }) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(a) }, ...(c.extra ? { extra_content: c.extra } : {}) })) });
    let done = false;
    for (const { c, a } of parsed) {
      let out;
      if (a.__rau) out = 'Argumentele nu sunt JSON valid. Încearcă din nou.';
      else if (c.name === 'gata') { nota = String(a.nota || '').slice(0, 300); done = true; out = 'ok'; }
      else { try { out = await exec(c.name, a); } catch (e) { out = 'Eroare: ' + e.message; } }
      msgs.push({ role: 'tool', tool_call_id: c.id, content: String(out).slice(0, 15000) });
    }
    if (done) break;
  }
  return { files: work, last, nota, steps };
}

module.exports = { run, TOOLS };
