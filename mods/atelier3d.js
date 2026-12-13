'use strict';
// Atelier 3D: cererea în română → un LLM scrie cod Sculta-Pipe → Sculta (server 3D din Forja, instalarea „sculta”) îl rulează
// → previzualizare PNG + .glb/.stl/.step. Obiectele stau în /state/atelier3d/<id>/ (ultimele 20, cel mult 200 MB).
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const PROMPT = require('./atelier3d/prompt.js');

const MODELE = { gratuite: ['gemini-flash', 'cerebras', 'openrouter', 'mistral-large', 'kimi', 'local'], gemma: ['local'] };
const MODELE_VEDERE = ['gemini-flash', 'gemini-lite'], RUNDE_VERIFICARE = 2;
const PROMPT_PLAN = [
  'Ești un proiectant 3D. Pentru obiectul cerut scrii un PLAN de proiectare scurt (cel mult 40 de linii, text simplu, FĂRĂ cod), după care un inginer îl va transforma în cod CAD.',
  'Format: prima linie: orientare și dimensiune totală în mm (Z în sus, baza pe Z=0; un vehicul merge pe +X, o figură privește spre -Y). Apoi lista pieselor, câte una pe linie:',
  'nume — forma (box, cyl, sphere, cone, loft, revolve, tube) — dimensiuni în mm — poziția centrului sau a bazei (x,y,z) — orientarea (axa cilindrului: roțile unui vehicul pe X au axa y) — culoarea — cu ce piesă se leagă (suprapunere de cel puțin 2 mm).',
  'Reguli: proporții realiste (om ~1750 mm, cană Ø80×95, camion ~7000 mm lungime, scaun cu șezutul la 450 mm); toate piesele formează UN SINGUR corp conectat, construit de jos în sus, nimic nu plutește (brațele, picioarele, roțile, toartele intră în corp); părțile organice se fac din tuburi prin articulații; corpurile de rotație prin revolve; culori diferite pe părți; adaugă 3–6 detalii care fac obiectul recunoscut imediat; dacă sunt mai multe obiecte separate (ex. cadouri lângă brad), leagă-le printr-un soclu/podea subțire.',
  'Calculează pozițiile ca să fie consecvente (capătul unei piese e în interiorul vecinei). Răspunde doar cu planul.',
].join('\n');
const MAX_OBIECTE = 20, MAX_OCTETI = 200 * 1024 * 1024, REPARARI = 3, ID_SCULTA = 'sculta';
const MIME = { png: 'image/png', glb: 'model/gltf-binary', stl: 'model/stl', step: 'application/step' };
const dormi = ms => new Promise(r => setTimeout(r, ms));

module.exports = ctx => {
  const { STATE, json, bodyJson } = ctx;
  const DIR = path.join(STATE, 'atelier3d'); fs.mkdirSync(DIR, { recursive: true });
  const FIDX = path.join(DIR, 'index.json');
  let IDX = [];
  try { const j = JSON.parse(fs.readFileSync(FIDX, 'utf8')); if (Array.isArray(j)) IDX = j; } catch { /* index nou */ }
  const salveazaIdx = () => { try { fs.writeFileSync(FIDX + '.tmp', JSON.stringify(IDX)); fs.renameSync(FIDX + '.tmp', FIDX); } catch (e) { console.log('atelier3d: index — ' + e.message); } };
  const cale = (id, f) => path.join(DIR, id, f);
  const citestePlan = id => { try { return idOk(id) ? fs.readFileSync(cale(id, 'plan.txt'), 'utf8') : ''; } catch { return ''; } };
  const idOk = s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s) && s.length <= 40;

  // ---------------------------------------------------------------- Sculta (instalare Forja)
  const instSculta = () => { const f = ctx.bus.forja; if (!f || !f.lab) return null; return (f.lab.instalari() || []).find(i => i.id === ID_SCULTA) || null; };
  const urlSculta = () => { const i = instSculta(); return i && i.port ? 'http://172.17.0.1:' + i.port : null; };
  function cere(base, metoda, cale_, corp, ms) {
    return new Promise((ok, nu) => {
      const u = new URL(cale_, base), b = corp == null ? null : Buffer.from(JSON.stringify(corp));
      const headers = b ? { 'Content-Type': 'application/json', 'Content-Length': b.length } : {};
      const rq = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: metoda, headers, timeout: ms }, r => {
        const bucati = []; r.on('data', c => bucati.push(c)); r.on('end', () => ok({ cod: r.statusCode, buf: Buffer.concat(bucati) })); r.on('error', nu);
      });
      rq.on('timeout', () => rq.destroy(new Error('Sculta nu a răspuns la timp'))); rq.on('error', nu);
      rq.end(b || undefined);
    });
  }
  const sanatos = async () => { const b = urlSculta(); if (!b) return false; try { const r = await cere(b, 'GET', '/health', null, 2500); return r.cod === 200; } catch { return false; } };
  let trezire = null;
  function trezeste() {
    if (trezire) return trezire;
    trezire = (async () => {
      const f = ctx.bus.forja;
      if (!f || !f.lab || !instSculta()) throw new Error('Sculta nu e instalat în Forja (Laborator).');
      await f.lab.control(ID_SCULTA, 'porneste');
      for (let k = 0; k < 20; k++) { if (await sanatos()) return; await dormi(1000); }
      throw new Error('Sculta nu a pornit în 20 de secunde.');
    })().finally(() => { trezire = null; });
    return trezire;
  }
  async function asigura() {
    const i = instSculta();
    if (!i || !i.port) throw new Error('Sculta nu e instalat în Forja (Laborator).');
    if (i.stare === 'ruleaza' && await sanatos()) return urlSculta();
    await trezeste();
    const b = urlSculta(); if (!b) throw new Error('Sculta nu are port publicat.');
    return b;
  }
  async function starePornire() {
    const i = instSculta();
    if (!i || !i.port) return 'lipsa';
    if (trezire) return 'porneste';
    return i.stare === 'ruleaza' && await sanatos() ? 'pornit' : 'oprit';
  }
  const mesajEroare = r => { const t = r.buf.toString('utf8'); try { const j = JSON.parse(t); return String(j.error || t).slice(0, 400); } catch { return (t || 'eroare ' + r.cod).slice(0, 400); } };
  async function evalS(base, cod, format, size) {
    const corp = { code: cod, format, unit: 'mm', strict: true }; if (size) corp.size = size;
    let r = await cere(base, 'POST', '/v1/eval', corp, 60000);
    if (r.cod === 503) { await dormi(1000); r = await cere(base, 'POST', '/v1/eval', corp, 60000); }
    return r;
  }
  // json (verificare) → png → glb; la prima eroare întoarce { eroare }
  // întoarce și `componente`: câte bucăți separate are rezultatul (>1 = părți care plutesc)
  // Sculta primește o singură lucrare odată (câteva secunde); LLM-urile lucrează în paralel
  let randSculta = Promise.resolve();
  const ruleazaCod = cod => { const p = randSculta.then(() => ruleazaCodAcum(cod)); randSculta = p.catch(() => {}); return p; };
  async function ruleazaCodAcum(cod) {
    let base; try { base = await asigura(); } catch (e) { return { eroare: e.message, fatal: true }; }
    try {
      const j = await evalS(base, cod, 'json'); if (j.cod !== 200) return { eroare: mesajEroare(j) };
      let componente = 1;
      try {
        const d = JSON.parse(j.buf.toString('utf8')), parti = d.parts || {};
        const nume = [...String(d.text || '').matchAll(/^- (\S+?):/gm)].map(m => m[1]).pop() || Object.keys(parti).pop();
        if (nume && parti[nume] && parti[nume].components > 0) componente = parti[nume].components;
      } catch { /* json neașteptat: nu verific */ }
      const p = await evalS(base, cod, 'png', 1024); if (p.cod !== 200) return { eroare: mesajEroare(p) };
      const g = await evalS(base, cod, 'glb'); if (g.cod !== 200) return { eroare: mesajEroare(g) };
      return { png: p.buf, glb: g.buf, componente };
    } catch (e) { return { eroare: e.message, fatal: true }; }
  }

  // ---------------------------------------------------------------- LLM
  const extrage = t => {
    t = String(t || '');
    const m = /```sculta[^\n]*\n([\s\S]*?)(?:```|$)/i.exec(t) || /```[a-z0-9_-]*[^\S\n]*\n([\s\S]*?)(?:```|$)/i.exec(t);
    return (m ? m[1] : t.replace(/^```[a-z]*\n?/i, '').replace(/```\s*$/, '')).trim();
  };
  // creierul comun: alege modelele care merg acum, pornește al doilea în paralel dacă primul tace
  const creier = require('./agent/creier')(ctx);
  const foto = require('./agent/foto')(ctx);
  async function llm(mod, mesaje, job, modele) {
    const vedere = modele === MODELE_VEDERE;
    const lista = mod === 'gemma' ? ['local'] : vedere ? null : modele && modele !== MODELE.gratuite ? modele : null;
    const r = await creier.cere(mesaje, { sarcina: 'cod', job, modele: lista, vedere, eticheta: 'Model 3D', hedgeMs: 30000 });
    if (r.error) return { error: r.error === 'oprit' ? 'oprit' : r.error };
    return { text: r.text, model: r.name || r.model };
  }

  // ---------------------------------------------------------------- obiecte
  const dimDir = d => { let s = 0; try { for (const f of fs.readdirSync(d)) { try { s += fs.statSync(path.join(d, f)).size; } catch { /* dispărut */ } } } catch { /* nimic */ } return s; };
  function curata() {
    const sterge = o => { try { fs.rmSync(path.join(DIR, o.id), { recursive: true, force: true }); } catch { /* nimic */ } };
    while (IDX.length > MAX_OBIECTE) sterge(IDX.pop());
    let tot = IDX.reduce((a, o) => a + dimDir(path.join(DIR, o.id)), 0);
    while (IDX.length > 1 && tot > MAX_OCTETI) { const o = IDX.pop(); tot -= dimDir(path.join(DIR, o.id)); sterge(o); }
    salveazaIdx();
  }
  function salveaza(cod, r, meta) {
    const id = Date.now().toString(36) + '-' + crypto.randomBytes(3).toString('hex');
    fs.mkdirSync(path.join(DIR, id), { recursive: true });
    fs.writeFileSync(cale(id, 'cod.sculta'), cod); fs.writeFileSync(cale(id, 'vedere.png'), r.png); fs.writeFileSync(cale(id, 'model.glb'), r.glb);
    if (meta.plan) fs.writeFileSync(cale(id, 'plan.txt'), meta.plan);
    const o = { id, t: Date.now(), cerere: String(meta.cerere || '').slice(0, 300), model: meta.model || '', incercari: meta.incercari, ms: meta.ms, ok: true };
    if (meta.verificari) o.verificari = meta.verificari;
    if (r.componente > 1) o.componente = r.componente;
    IDX.unshift(o); curata();
    return { ...o, cod, plan: meta.plan || '' };
  }

  // ---------------------------------------------------------------- lucrări (pornesc imediat, se pot opri)
  // ---------- modelul foto: poza piesei → (în browser) contur de strung / hartă de relief → CNC sau model 3D
  const FDIR = path.join(DIR, 'foto'); fs.mkdirSync(FDIR, { recursive: true });
  const fotoOk = id => typeof id === 'string' && /^[a-f0-9]{12}$/.test(id);
  const SABLON = {
    strung: en => en + '. A single solid part machined on a CNC lathe, rotationally symmetric, standing upright with its axis vertical, exact side view, orthographic, centered, the entire part visible with margin, uniform matte medium grey metal, pure white background, no shadow, no text',
    freza: en => en + '. Grayscale depth map of a bas-relief carving seen straight from above, orthographic, brighter means higher, pure black background, smooth gradients, centered with margin, no text, no frame',
  };
  async function lucruFoto(job, cerere, scop) {
    try {
      // 1. cererea în engleză (modelul foto înțelege mult mai bine) + dimensiunile, dacă sunt scrise
      const p1 = { tip: 'foto-text', n: 1, model: '', ok: false, ms: 0 }; job.pasi.push(p1); const t1 = Date.now();
      let en = cerere, lungime = 0, diametru = 0;
      const r = await creier.cere([{ role: 'system', content: 'Rescrii cererea utilizatorului (în română) ca o descriere scurtă în ENGLEZĂ a obiectului, pentru un generator de imagini (doar obiectul și forma lui, fără fundal sau stil). Răspunzi DOAR cu JSON: {"en": "...", "lungime_mm": număr sau null, "diametru_mm": număr sau null} — lungimea/diametrul doar dacă sunt scrise în cerere.' }, { role: 'user', content: cerere }],
        { sarcina: 'json', job, hedgeMs: 8000, timeoutMs: 45000, eticheta: 'Traduc cererea', valid: t => /"en"\s*:/.test(t) ? true : 'fără câmpul en' });
      try { const j = JSON.parse((r.text || '').slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); if (j.en) en = String(j.en).slice(0, 400); lungime = +j.lungime_mm || 0; diametru = +j.diametru_mm || 0; p1.model = r.name || ''; p1.ok = true; } catch { p1.ok = true; p1.nota = 'trimit cererea în română'; }
      p1.ms = Date.now() - t1;
      if (job.oprit) throw new Error('oprit');
      // 2. poza
      const p2 = { tip: 'foto', n: 1, model: '', ok: false, ms: 0 }; job.pasi.push(p2); const t2 = Date.now();
      const prompt = SABLON[scop](en);
      const f = await foto.genereaza(prompt, { job, latime: 1024, inaltime: 1024 });
      p2.ms = Date.now() - t2;
      if (f.error) throw new Error(f.error);
      p2.ok = true; p2.model = f.name;
      const id = crypto.randomBytes(6).toString('hex'), ext = f.mime === 'image/png' ? 'png' : f.mime === 'image/webp' ? 'webp' : 'jpg';
      fs.writeFileSync(path.join(FDIR, id + '.' + ext), f.img);
      fs.writeFileSync(path.join(FDIR, id + '.json'), JSON.stringify({ id, ext, mime: f.mime, cerere, en, prompt, scop, model: f.name, t: Date.now() }));
      // păstrez ultimele 40 de poze
      try { const v = fs.readdirSync(FDIR).filter(n => n.endsWith('.json')).map(n => ({ n, t: fs.statSync(path.join(FDIR, n)).mtimeMs })).sort((a, b) => b.t - a.t);
        for (const x of v.slice(40)) { const b = x.n.slice(0, -5); for (const e of ['json', 'jpg', 'png', 'webp']) try { fs.unlinkSync(path.join(FDIR, b + '.' + e)); } catch { /* lipsă */ } } } catch { /* nimic */ }
      job.foto = { id, scop, model: f.name, ms: f.ms, lungime, diametru, en, cerere };
    } catch (e) { job.eroare = e.message === 'oprit' ? 'Oprit.' : e.message; }
    job.gata = true; job.mesaj = '';
  }
  // trimite poza
  function trimiteFoto(res, id) {
    let m; try { m = JSON.parse(fs.readFileSync(path.join(FDIR, id + '.json'), 'utf8')); } catch { return json(res, 404, { error: 'poză necunoscută' }); }
    const b = fs.readFileSync(path.join(FDIR, id + '.' + m.ext));
    res.writeHead(200, { 'Content-Type': m.mime, 'Content-Length': b.length, 'Cache-Control': 'private, max-age=86400' }); res.end(b); return true;
  }
  const JOBS = new Map(); 
  const jobNou = () => { const j = { id: crypto.randomBytes(6).toString('hex'), pasi: [], gata: false, eroare: null, obiect: null, mesaj: '', coada: true, t: Date.now() };
    JOBS.set(j.id, j); for (const [k, v] of JOBS) if (v.gata && Date.now() - v.t > 30 * 60000) JOBS.delete(k); return j; };
  const pune = (job, fn) => { job.coada = false; (async () => {
    try { await fn(); } catch (e) { job.eroare = e.message || String(e); }
    if (job.oprit) return; job.gata = true; job.t = Date.now();
  })(); };
  const opreste = job => { if (job.gata) return; job.oprit = true; job.gata = true; job.eroare = 'Oprit.'; job.mesaj = ''; job.t = Date.now(); };

  const URL_PNG = b => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + b.toString('base64') } });
  // primul rând semnificativ dintr-un răspuns (problema principală), fără marcaje
  const primaLinie = t => { const l = String(t || '').split('\n').map(x => x.replace(/^[\s#*>\-\d.)]+/, '').trim()).find(x => x && !/^```/.test(x)); return (l || '').slice(0, 160); };
  function mesajVerificare(cerere, cod, png) {
    return [{ role: 'system', content: PROMPT }, { role: 'user', content: [
      { type: 'text', text: 'Cererea utilizatorului: ' + cerere + '\n\nCodul Sculta al obiectului:\n```sculta\n' + cod + '\n```\n\nImaginea e randarea lui, cu 4 vederi: F (față), R (dreapta), T (sus), ISO. Judecă strict dacă arată ca obiectul cerut. Caută: părți plutitoare sau desprinse, orientare greșită (roți, brațe, toarte, picioare), proporții greșite, piese esențiale lipsă, aspect de jucărie, o singură culoare.\nDacă e bun, răspunde exact BUN (un singur cuvânt). Altfel scrie pe prima linie problema cea mai importantă (o propoziție), apoi pe scurt celelalte probleme, apoi codul Sculta COMPLET și corectat într-un bloc ' + F3 + 'sculta.' },
      URL_PNG(png)] }];
  }
  const F3 = '```';

  function lucruLlm(job, { cerere, mod, cod, parinte, ales }) {
    // ales = modelul ales de utilizator ({ id, name, vision }); atunci doar el lucrează (și verifică, dacă vede imagini)
    const modele = ales ? [ales.id] : MODELE[mod] || MODELE.gratuite;
    const vedere = ales ? (ales.vision ? [ales.id] : null) : mod === 'gemma' ? null : MODELE_VEDERE;
    pune(job, async () => {
      const t0 = Date.now();
      // a) PLAN (doar pentru obiecte noi); corecturile păstrează planul părintelui
      let plan = cod ? citestePlan(parinte) : '';
      if (!cod) {
        const pp = { tip: 'plan', n: 0, model: '', ok: false, ms: 0 }; job.pasi.push(pp); const tp = Date.now();
        const r = await llm(mod, [{ role: 'system', content: PROMPT_PLAN }, { role: 'user', content: 'Obiectul dorit: ' + cerere }], job, modele);
        pp.ms = Date.now() - tp;
        if (r.error || !r.text) pp.eroare = 'LLM: ' + String(r.error || 'răspuns gol').slice(0, 160) + ' — continui fără plan';
        else { pp.ok = true; pp.model = r.model || ''; plan = String(r.text).trim().slice(0, 5000); job.plan = plan; }
      }
      // b) COD din plan, cu reparări (sintaxă, erori Sculta, părți care plutesc)
      const mesaje = [{ role: 'system', content: PROMPT }, { role: 'user', content: cod
        ? 'Codul curent:\n```sculta\n' + cod + '\n```\nModifică obiectul: ' + cerere
        : 'Obiectul dorit: ' + cerere + (plan ? '\n\nPlan de proiectare (respectă-l):\n' + plan + '\n\nScrie codul Sculta.' : '') }];
      let ultim = cod || '', model = '', rez = null, rezPlutitor = null, incercari = 0;
      for (let n = 1; n <= REPARARI + 1; n++) {
        const t1 = Date.now(), pas = { tip: 'cod', n, model: '', ok: false, ms: 0 }; job.pasi.push(pas);
        const r = await llm(mod, mesaje, job, modele);
        if (r.error) { pas.eroare = 'LLM: ' + String(r.error).slice(0, 200); pas.ms = Date.now() - t1; job.eroare = pas.eroare; job.cod = ultim; return; }
        pas.model = model = r.model || ''; const codNou = extrage(r.text); ultim = codNou;
        mesaje.push({ role: 'assistant', content: '```sculta\n' + codNou + '\n```' });
        const rr = await ruleazaCod(codNou); pas.ms = Date.now() - t1; incercari = n;
        if (!rr.eroare && rr.componente > 1 && n <= REPARARI) {
          pas.eroare = 'părțile nu se ating (' + rr.componente + ' bucăți separate)';
          rezPlutitor = { cod: codNou, rr, n, model };
          mesaje.push({ role: 'user', content: 'Obiectul are ' + rr.componente + ' bucăți separate: părțile nu se ating (unele plutesc sau sunt doar tangente). Suprapune fiecare piesă cu cel puțin 2 mm în vecinul ei (capetele tuburilor, picioare, brațe, roți, cap, toartă) și repară codul. Dacă obiectele separate sunt intenționate (ex. cadouri lângă brad), leagă-le printr-un soclu sau o podea subțire.' });
          continue;
        }
        if (!rr.eroare) { pas.ok = true; if (rr.componente > 1) pas.nota = 'încă ' + rr.componente + ' bucăți separate'; rez = { cod: codNou, rr }; break; }
        pas.eroare = rr.eroare;
        if (rr.fatal) { job.eroare = rr.eroare; job.cod = ultim; return; }
        mesaje.push({ role: 'user', content: 'Sculta a dat eroarea: ' + rr.eroare + '. Repară codul.' });
      }
      if (!rez && rezPlutitor) { rez = { cod: rezPlutitor.cod, rr: rezPlutitor.rr }; model = rezPlutitor.model; incercari = rezPlutitor.n; }
      if (!rez) { job.eroare = 'Nu am reușit după ' + (REPARARI + 1) + ' încercări: ' + (job.pasi[job.pasi.length - 1].eroare || ''); job.cod = ultim; return; }

      // c) VERIFICARE VIZUALĂ cu un model cu vedere (nu în modul local: Gemma nu vede imagini)
      let verificari = 0;
      if (!vedere) job.pasi.push({ tip: 'verificare', n: 1, ok: true, ms: 0, omis: true, nota: 'omisă: ' + (ales ? ales.name : 'modul local') + ' nu poate privi imaginea' });
      else {
        for (let k = 1; k <= RUNDE_VERIFICARE; k++) {
          const t2 = Date.now(), pv = { tip: 'verificare', n: k, model: '', ok: false, ms: 0, nota: '' }; job.pasi.push(pv);
          const v = await llm(mod, mesajVerificare(cerere, rez.cod, rez.rr.png), job, vedere);
          pv.ms = Date.now() - t2;
          if (v.error || !v.text) { pv.ok = true; pv.omis = true; pv.nota = 'omisă: niciun model cu vedere disponibil'; break; }
          pv.model = v.model || ''; const text = String(v.text).trim();
          if (/^\W*BUN\W*$/i.test(text) || (!/```/.test(text) && /^\W*BUN\b/i.test(text))) { pv.ok = true; pv.nota = 'arată bine'; break; }
          if (!/```/.test(text)) { pv.ok = true; pv.nota = primaLinie(text) + ' (fără cod corectat)'; break; }
          pv.nota = primaLinie(text);
          const cNou = extrage(text), r2 = cNou ? await ruleazaCod(cNou) : { eroare: 'cod gol' };
          pv.ms = Date.now() - t2; pv.ok = true;
          if (r2.eroare || (r2.componente > 1 && rez.rr.componente <= 1)) { pv.nota += ' — corectura nu a mers (' + (r2.eroare ? String(r2.eroare).slice(0, 80) : r2.componente + ' bucăți separate') + '), păstrez varianta de dinainte'; break; }
          rez = { cod: cNou, rr: r2 }; verificari = k; pv.corectat = true;
        }
      }
      if (job.oprit) return;
      job.obiect = salveaza(rez.cod, rez.rr, { cerere, model, incercari, ms: Date.now() - t0, plan, verificari });
      if (parinte) job.obiect.parinte = parinte;
    });
  }
  function lucruCod(job, cod, cerere) {
    pune(job, async () => {
      const t0 = Date.now(), pas = { n: 1, model: 'cod propriu', ok: false, ms: 0 }; job.pasi.push(pas);
      const rez = await ruleazaCod(cod); pas.ms = Date.now() - t0;
      if (rez.eroare) { pas.eroare = rez.eroare; job.eroare = rez.eroare; job.cod = cod; return; }
      pas.ok = true; job.obiect = salveaza(cod, rez, { cerere: cerere || 'cod rulat manual', model: 'cod propriu', incercari: 1, ms: pas.ms });
    });
  }

  // ---------------------------------------------------------------- fișiere
  const slug = s => (String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || 'obiect';
  async function fisier(res, id, fmt) {
    const o = IDX.find(x => x.id === id); if (!o) return json(res, 404, { error: 'obiect necunoscut' });
    let f = cale(id, fmt === 'png' ? 'vedere.png' : 'model.' + fmt);
    if (!fs.existsSync(f)) {
      if (fmt === 'png' || fmt === 'glb') return json(res, 404, { error: 'fișier lipsă' });
      let base; try { base = await asigura(); } catch (e) { return json(res, 503, { error: e.message }); }
      let r; try { r = await evalS(base, fs.readFileSync(cale(id, 'cod.sculta'), 'utf8'), fmt); } catch (e) { return json(res, 502, { error: e.message }); }
      if (r.cod !== 200) return json(res, 422, { error: mesajEroare(r) });
      fs.writeFileSync(f + '.tmp', r.buf); fs.renameSync(f + '.tmp', f);
    }
    const buf = fs.readFileSync(f);
    const h = { 'Content-Type': MIME[fmt], 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=3600' };
    if (fmt !== 'png') h['Content-Disposition'] = 'attachment; filename="' + slug(o.cerere) + '.' + fmt + '"';
    res.writeHead(200, h); res.end(buf);
  }

  // alte module (Program CNC) pot cere un model 3D: întoarce lucrarea; când job.gata, job.obiect.id e în /state/atelier3d/<id>/model.glb
  if (ctx.bus) ctx.bus.atelier3d = {
    creeaza: (cerere, modele) => { const job = jobNou(); lucruLlm(job, { cerere, mod: 'gratuite', cod: '', parinte: '', ales: modele && modele.length === 1 ? ((typeof ctx.bus.models === 'function' ? ctx.bus.models() : []).find(m => m.id === modele[0]) || null) : null }); return job; },
    opreste: job => opreste(job),
    glb: id => idOk(id) ? cale(id, 'model.glb') : null,
  };

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/atelier3d/')) return false;
      if ((ctx.who?.() || {}).role !== 'admin') return json(res, 403, { error: 'doar proprietarul poate folosi Atelier 3D' });
      const r = route.slice('/atelier3d/'.length), q = url.searchParams, post = req.method === 'POST';
      try {
        if (r === 'stare') return json(res, 200, { sculta: await starePornire(), nr: IDX.length, ultim: IDX[0] ? IDX[0].id : null });
        if (r === 'modele') return json(res, 200, { modele: typeof ctx.bus.models === 'function' ? ctx.bus.models() : [] });
        if (r === 'istoric') return json(res, 200, { obiecte: IDX });
        if (r === 'job') {
          const j = JOBS.get(q.get('id') || ''); if (!j) return json(res, 404, { error: 'lucrare necunoscută' });
          return json(res, 200, { pasi: j.pasi, gata: j.gata, eroare: j.eroare, obiect: j.obiect, mesaj: j.mesaj, coada: j.coada, cod: j.cod || null, plan: j.plan || '', foto: j.foto || null });
        }
        if (r === 'obiect') {
          const id = q.get('id'), o = idOk(id) && IDX.find(x => x.id === id); if (!o) return json(res, 404, { error: 'obiect necunoscut' });
          let cod = ''; try { cod = fs.readFileSync(cale(id, 'cod.sculta'), 'utf8'); } catch { /* lipsă */ }
          return json(res, 200, { ...o, cod, plan: citestePlan(id) });
        }
        if (r === 'fisier') {
          const id = q.get('id'), fmt = q.get('fmt');
          if (!idOk(id) || !MIME[fmt]) return json(res, 400, { error: 'cerere invalidă' });
          return await fisier(res, id, fmt);
        }
        if (r === 'creeaza' && post) {
          const b = await bodyJson(req), cerere = String(b.cerere || '').trim();
          if (cerere.length < 3) return json(res, 400, { error: 'Descrie obiectul dorit.' });
          if (cerere.length > 2000) return json(res, 400, { error: 'Cererea e prea lungă.' });
          const cod = typeof b.cod === 'string' && b.cod.trim() ? b.cod.slice(0, 20000) : '';
          let ales = null;
          if (b.model && b.model !== 'auto') {
            ales = (typeof ctx.bus.models === 'function' ? ctx.bus.models() : []).find(m => m.id === b.model) || null;
            if (!ales) return json(res, 400, { error: 'Modelul ales nu e disponibil acum (lipsește cheia sau e oprit). Alege altul.' });
          }
          const job = jobNou(); lucruLlm(job, { cerere, mod: b.mod === 'gemma' ? 'gemma' : 'gratuite', cod, parinte: idOk(b.parinte) ? b.parinte : '', ales });
          return json(res, 200, { job: job.id });
        }
        // modelul 3D → program CNC (CAM 3D: strung dacă e piesă de rotație, altfel relief pe freză), verificat în simulator
        if (r === 'cnc' && post) {
          const b = await bodyJson(req), id = String(b.id || '');
          if (!idOk(id) || !IDX.find(x => x.id === id)) return json(res, 404, { error: 'obiect necunoscut' });
          if (typeof ctx.bus.cncDin3d !== 'function') return json(res, 500, { error: 'Atelier CNC nu e încărcat pe server' });
          const o = IDX.find(x => x.id === id);
          return json(res, 200, await ctx.bus.cncDin3d({ glb: cale(id, 'model.glb'), titlu: o.cerere, masina: b.masina, marime: +b.marime || 0, material: b.material, orientare: b.orientare, sursa: id }));
        }
        // poză din cuvinte (modelul foto din comutator): scop = strung (piesa din lateral, pe alb) | freza (hartă de adâncime)
        if (r === 'foto' && post) {
          const b = await bodyJson(req), cerere = String(b.cerere || '').trim(), scop = b.scop === 'freza' ? 'freza' : 'strung';
          if (cerere.length < 3) return json(res, 400, { error: 'Descrie piesa dorită.' });
          const job = jobNou(); job.coada = false; lucruFoto(job, cerere.slice(0, 1000), scop);
          return json(res, 200, { job: job.id });
        }
        if (r === 'foto' && req.method === 'GET') { const id = q.get('id'); if (!fotoOk(id)) return json(res, 400, { error: 'id invalid' }); return trimiteFoto(res, id); }
        // conturul / harta scoase din poză (în browser) → program CNC verificat în simulator
        if (r === 'cnc-foto' && post) {
          const b = await bodyJson(req);
          if (typeof ctx.bus.cncDin3d !== 'function') return json(res, 500, { error: 'Atelier CNC nu e încărcat pe server' });
          const titlu = String(b.titlu || 'Piesă din poză').slice(0, 200), material = String(b.material || '');
          if (Array.isArray(b.profil)) {
            const profil = b.profil.slice(0, 400).map(p => [+p[0], +p[1]]).filter(p => isFinite(p[0]) && isFinite(p[1]));
            if (profil.length < 3) return json(res, 400, { error: 'Conturul din poză are prea puține puncte.' });
            return json(res, 200, await ctx.bus.cncDin3d({ profil, titlu, masina: 'strung', material, foto: fotoOk(b.foto) ? b.foto : null }));
          }
          if (b.harta && Array.isArray(b.harta.v)) {
            const h = b.harta, nx = h.nx | 0, ny = h.ny | 0;
            if (!(nx >= 8 && ny >= 8 && nx * ny <= 200 * 200 && h.v.length === nx * ny)) return json(res, 400, { error: 'Harta de relief nu e validă.' });
            return json(res, 200, await ctx.bus.cncDin3d({ harta: { nx, ny, v: h.v.map(x => +x || 0), L: +h.L, W: +h.W, H: +h.H }, titlu, masina: 'freza', material, foto: fotoOk(b.foto) ? b.foto : null }));
          }
          return json(res, 400, { error: 'Lipsește conturul sau harta.' });
        }
        if (r === 'opreste' && post) {
          const b = await bodyJson(req), j = JOBS.get(String(b.id || '')); if (!j) return json(res, 404, { error: 'lucrare necunoscută' });
          opreste(j); return json(res, 200, { ok: true });
        }
        if (r === 'ruleaza' && post) {
          const b = await bodyJson(req), cod = String(b.cod || '').trim();
          if (!cod) return json(res, 400, { error: 'Nu e niciun cod de rulat.' });
          if (cod.length > 20000) return json(res, 400, { error: 'Codul e prea lung.' });
          const job = jobNou(); lucruCod(job, cod, String(b.cerere || '').slice(0, 300));
          return json(res, 200, { job: job.id });
        }
        if (r === 'sterge' && (post || req.method === 'DELETE')) {
          const b = post ? await bodyJson(req) : { id: q.get('id') };
          if (!idOk(b.id)) return json(res, 400, { error: 'id invalid' });
          const k = IDX.findIndex(x => x.id === b.id); if (k < 0) return json(res, 404, { error: 'obiect necunoscut' });
          IDX.splice(k, 1); try { fs.rmSync(path.join(DIR, b.id), { recursive: true, force: true }); } catch { /* nimic */ }
          salveazaIdx(); return json(res, 200, { ok: true });
        }
      } catch (e) { return json(res, typeof e.code === 'number' ? e.code : 500, { error: e.message }); }
      return json(res, 404, { error: 'nu există' });
    },
  };
};
