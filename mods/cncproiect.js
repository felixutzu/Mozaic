'use strict';
// Proiecte CNC din cuvinte (rubrica „Program CNC” din Atelier 3D): descrii piesa în română, alegi mașina (sau automat),
// un LLM judecă dacă se poate face pe strung / pe freza cu 4 axe și face planul, apoi programul Okuma OSP.
// Textele de gravat le calculează serverul (gravura.js, font de linie), nu LLM-ul. Programul trece prin simulator
// (nucleu.js, aceeași mașină ca în Atelier CNC), cu autocorectare, și iese o fișă de lucru + fișierul .MIN.
// Proiectele stau în /state/cnc-proiecte/<id>.json (ultimele 40).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CNC = require('../public/apps/cnc/nucleu.js');
const GRAV = require('../public/apps/cnc/gravura.js');
const DESEN_JS = (() => { try { return fs.readFileSync(path.join(__dirname, '..', 'public', 'apps', 'cnc', 'desen.js'), 'utf8'); } catch { return ''; } })();
const { DIALECT, SCULE_LIBERE } = require('./cnc');
const CAM3D_CALE = path.join(__dirname, '..', 'public', 'apps', 'cnc', 'cam3d.js');

const MAX_PROIECTE = 40, CORECTURI = 2;
const dormi = ms => new Promise(r => setTimeout(r, ms));
const scurt = (s, n) => String(s == null ? '' : s).slice(0, n);
const num = (v, a, b, d) => { const x = parseFloat(v); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const fara = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');

// ce pot face mașinile (aceleași ca în simulator) — LLM-ul judecă fezabilitatea pe baza asta
const descScule = (lista, strung) => lista.map(s => 'T' + s.n + ' ' + s.nume + (strung ? '' : ' (L=' + s.L + ' mm, tăiș ' + s.Lc + ' mm)')).join('; ');
const CAPAB = `MAȘINILE DIN ATELIER (doar acestea):
1) STRUNG CNC 2 axe (X diametru, Z), comandă Okuma OSP. Bară/semifabricat rotund Ø4…Ø200 mm, lungime până la 250 mm, prins în mandrină; turație max 4500 rot/min.
   Face doar piese de ROTAȚIE (axiale): cilindri, trepte, conuri, raze, canale, filete exterioare, găuri pe axă, alezaje, retezare.
   NU are scule antrenate și nici axa C: nu poate frăza, nu poate grava text, nu poate face găuri în afara axei, fețe plane laterale, plăci.
   Scule: ${descScule(CNC.SCULE_STRUNG, true)}. Poate face și piese de rotație cu profil curb (vaze, pioni, trofee) din profilul exact (CAM).
2) CENTRU DE FREZARE VERTICAL 4 axe (X, Y, Z + A care se rotește în jurul lui X), comandă Okuma OSP. Curse X 500, Y 400, Z 300 mm; turație max 12000 rot/min.
   Semifabricat: bloc în menghină (până la 400×200×150 mm) sau bloc/cilindru prins între mandrina axei A și păpușă (lungime ≤ 400 mm, diagonală/diametru ≤ 160 mm),
   care permite lucrul pe mai multe fețe și pe cilindru (hexagoane, frezări pe circumferință).
   Face: planări, contururi, buzunare, găuri, filete interioare cu tarodul, teșituri, gravură de text (litere de o linie, majuscule și diacritice), lucru pe 4 fețe cu axa A.
   Face și RELIEFURI 3D / forme libere văzute de sus (piramidă, cupolă, valuri, sculpturi mici, figurine în basorelief) cu CAM 3D: degroșare în trepte + finisare cu freză sferică.
   NU face: filete exterioare, scobituri ascunse sub alte părți (3 axe văzut de sus), colțuri interioare mai mici decât R3 (freza sferică Ø6) / R5 (freza Ø10).
   Scule: ${descScule(CNC.SCULE_FREZA, false)}.
MATERIALE: aluminiu, otel (C45), inox (304), alama, plastic (POM). Nu: lemn, sticlă, piatră, titan, materiale călite peste 45 HRC.`;

const SCHEMA = `{
  "titlu": "nume scurt al piesei",
  "strung": { "posibil": true|false, "motiv": "de ce da / de ce nu, o frază" },
  "freza": { "posibil": true|false, "motiv": "de ce da / de ce nu, o frază" },
  "masina": "strung" | "freza" | null,
  "material": "aluminiu" | "otel" | "inox" | "alama" | "plastic",
  "semif": pentru freza { "forma": "bloc", "L": mm pe X, "W": mm pe Y, "H": mm pe Z, "prindere": "menghina" | "axaA" } sau { "forma": "cilindru", "L": mm, "D": mm, "prindere": "axaA" };
           pentru strung { "D": diametrul barei, "L": lungimea semifabricatului, "iesire": cât iese din mandrină (≤ L) },
  "dimensiuni_piesa": "dimensiunile finale, pe scurt",
  "gravuri": [ { "text": "textul exact cerut, cu diacritice", "inaltime": mm înălțimea literelor, "x": mm centrul textului, "y": mm centrul, "z": mm suprafața în acel moment (după planare, ex. -0.3), "adancime": mm (0.2…1), "a": unghiul axei A în grade (0 = fața de sus) } ],
  "doar_planare_si_gravura": true dacă piesa e doar o placă (bloc) planată sus și gravată, fără alte frezări,
  "forma3d": null, SAU pentru o suprafață matematică pe freză: { "tip": "formula", "expresie": "înălțimea suprafeței deasupra bazei, în mm (≥ 0, vârful = valoarea maximă), funcție de x (0…L) și y (−W/2…W/2); ex. piramidă înaltă de 20: 20*(1-max(abs(x-L/2)/(L/2),abs(y)/(W/2)))", "L": mm, "W": mm },
              SAU pentru o piesă de rotație cu profil curb pe strung (pion, bilă, mâner, vază, trofeu, buton): { "tip": "profil", "puncte": [[z, D], …] } — z = mm de la vârful piesei (0) spre mandrină, D = diametrul în acel loc; 8…30 de puncte care descriu conturul exterior de sus până la bază (curbele se netezesc singure; pentru un umăr drept pune două puncte cu același z),
              SAU pentru un obiect/figurină/sculptură care nu e de rotație: { "tip": "model", "descriere": "obiectul 3D, în română, pentru modelatorul 3D", "marime": mm cea mai mare dimensiune },
  "operatii": [ "N1 Planare fața de sus cu T1 …", "N2 …" ],
  "observatii": [ "presupuneri făcute, ce trebuie verificat la mașină" ]
}`;

module.exports = ctx => {
  const { STATE, json, bodyJson } = ctx;
  const DIR = path.join(STATE, 'cnc-proiecte'); fs.mkdirSync(DIR, { recursive: true });
  const FIDX = path.join(DIR, 'index.json');
  let IDX = [];
  try { const j = JSON.parse(fs.readFileSync(FIDX, 'utf8')); if (Array.isArray(j)) IDX = j; } catch { /* index nou */ }
  const salveazaIdx = () => { try { fs.writeFileSync(FIDX + '.tmp', JSON.stringify(IDX)); fs.renameSync(FIDX + '.tmp', FIDX); } catch (e) { console.log('cncproiect: index — ' + e.message); } };
  const idOk = id => typeof id === 'string' && /^[a-f0-9]{12}$/.test(id);
  const citeste = id => { try { return JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'), 'utf8')); } catch { return null; } };
  const JOBS = new Map();

  const creier = require('./agent/creier')(ctx);
  const sim = require('./agent/cnc-sim')();
  async function llm(mesaje, job, modele, sarcina) {
    const r = await creier.cere(mesaje, { sarcina: sarcina || 'cod', job, modele, eticheta: 'Program CNC' });
    if (r.error) return { error: r.error };
    return { text: r.text, model: r.model, name: r.name };
  }
  const extrageJson = t => {
    t = String(t || '').replace(/```(?:json)?/gi, '');
    const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null;
    try { return JSON.parse(t.slice(a, b + 1)); } catch { /* reparații mici */ }
    try { return JSON.parse(t.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1').replace(/\/\/[^\n]*/g, '')); } catch { return null; }
  };
  const extrageCod = t => { const m = /```[a-z]*[^\S\n]*\n([\s\S]*?)(?:```|$)/i.exec(String(t || '')); return m ? m[1].trim() : ''; };

  // ---------------------------------------------------------------- planul: normalizare și verificări fără LLM
  function curataPlan(p, ceruta) {
    const o = { titlu: scurt(p.titlu || 'Piesă', 80), strung: { posibil: !!(p.strung && p.strung.posibil), motiv: scurt(p.strung && p.strung.motiv, 400) },
      freza: { posibil: !!(p.freza && p.freza.posibil), motiv: scurt(p.freza && p.freza.motiv, 400) },
      material: CNC.MATERIALE[p.material] ? p.material : 'aluminiu', dimensiuni: scurt(p.dimensiuni_piesa, 300),
      operatii: (Array.isArray(p.operatii) ? p.operatii : []).slice(0, 25).map(x => scurt(x, 300)),
      observatii: (Array.isArray(p.observatii) ? p.observatii : []).slice(0, 12).map(x => scurt(x, 300)), probleme: [] };
    let m = ceruta !== 'auto' ? ceruta : (p.masina === 'strung' || p.masina === 'freza' ? p.masina : (o.freza.posibil ? 'freza' : o.strung.posibil ? 'strung' : null));
    const sf = p.semif || {};
    const gr = (Array.isArray(p.gravuri) ? p.gravuri : []).slice(0, 8).filter(g => g && String(g.text || '').trim()).map(g => ({
      text: scurt(g.text, 60), inaltime: num(g.inaltime, 2, 60, 8), x: num(g.x, -500, 500, 0), y: num(g.y, -200, 200, 0),
      z: g.z == null ? null : num(g.z, -150, 150, 0), adancime: num(g.adancime, 0.05, 2, 0.3), a: num(g.a, -360, 360, 0) }));
    // verificări proprii (nu ne bazăm doar pe LLM)
    if (gr.length && o.strung.posibil) { o.strung.posibil = false; o.strung.motiv = 'Strungul are doar X și Z, fără scule antrenate: nu poate grava text.' + (o.strung.motiv ? ' ' + o.strung.motiv : ''); }
    if (m === 'strung') {
      o.semif = { D: num(sf.D, 4, 200, 50), L: num(sf.L, 5, 250, 80) }; o.semif.iesire = num(sf.iesire, 3, o.semif.L, Math.min(o.semif.L, o.semif.L * 0.8));
      if (sf.D > 200 || sf.L > 250) o.probleme.push('Semifabricatul (Ø' + sf.D + ' × ' + sf.L + ') depășește strungul (Ø200 × 250).');
      o.gravuri = [];
    } else if (m === 'freza') {
      const cil = sf.forma === 'cilindru';
      o.semif = cil ? { forma: 'cilindru', L: num(sf.L, 5, 400, 100), D: num(sf.D, 5, 160, 50), prindere: 'axaA' }
        : { forma: 'bloc', L: num(sf.L, 5, 400, 100), W: num(sf.W, 5, 200, 50), H: num(sf.H, 2, 150, 20), prindere: sf.prindere === 'axaA' ? 'axaA' : 'menghina' };
      if (!cil && o.semif.prindere === 'axaA' && Math.hypot(o.semif.W, o.semif.H) > 160) o.semif.prindere = 'menghina';
      if ((sf.L > 400) || (!cil && (sf.W > 200 || sf.H > 150)) || (cil && sf.D > 160)) o.probleme.push('Semifabricatul cerut depășește cursele frezei; l-am limitat la ce încape.');
      // gravurile: textul trebuie să încapă pe placă
      for (const g of gr) {
        const t = GRAV.traseeText(g.text);
        if (t.necunoscute.length) o.observatii.push('Caracterele „' + t.necunoscute.join('') + '” nu există în fontul de gravură; apar ca „?”.');
        const fata = Math.abs(((g.a % 360) + 360) % 360);
        const lungFata = o.semif.L, latFata = cil ? Math.PI * o.semif.D / 4 : (fata === 90 || fata === 270 ? o.semif.H : o.semif.W);
        const k = g.inaltime / 6; let lat = t.lat * k, inalt = (t.sus - t.jos) * k;
        const scara = Math.min(1, (lungFata - 8) / lat, (latFata - 4) / inalt);
        if (scara < 0.98) { g.inaltime = Math.max(1.5, Math.floor(g.inaltime * scara * 10) / 10); o.observatii.push('Textul „' + g.text + '” nu încăpea; am micșorat literele la ' + g.inaltime + ' mm.'); lat = t.lat * g.inaltime / 6; }
        if (g.x - lat / 2 < 2 || g.x + lat / 2 > lungFata - 2) g.x = lungFata / 2; // centrat pe lungime
        if (Math.abs(g.y) + g.inaltime > latFata / 2 + 2) g.y = 0;
        if (g.z == null) g.z = fata === 0 ? 0 : cil ? o.semif.D / 2 - o.semif.D / 2 : 0;
        if (cil) g.z = 0; // fața de sus a cilindrului e la Z0 (vârful), gravura e mică față de rază
        else if (fata === 90 || fata === 270) g.z = o.semif.W / 2 - o.semif.H / 2;
        if (o.semif.prindere === 'menghina' && fata !== 0) { o.semif.prindere = 'axaA'; o.observatii.push('Gravura pe altă față cere prinderea pe axa A.'); }
        if (g.text !== g.text.toLocaleUpperCase('ro-RO')) o.observatii.push('Fontul de gravură are doar majuscule: „' + g.text + '” se gravează „' + t.text + '”.');
        g.text = t.text;
      }
      o.gravuri = gr;
      o.doarGravura = !!p.doar_planare_si_gravura && !cil && gr.length > 0;
      // placă doar cu text: textul e piesa — îl mărim să umple placa (≈80% din lungime, cel mult jumătate din lățime)
      if (o.doarGravura && gr.length === 1 && !(gr[0].a % 360)) {
        const g = gr[0], t = GRAV.traseeText(g.text), inalt0 = g.inaltime;
        const hMax = Math.min(40, (o.semif.W * 0.55) / ((t.sus - t.jos) / 6), (o.semif.L * 0.82) / (t.lat / 6));
        if (g.inaltime < hMax * 0.92) { g.inaltime = Math.floor(hMax * 10) / 10; g.x = o.semif.L / 2; g.y = 0; o.observatii.push('Literele au ' + g.inaltime + ' mm (mărite de la ' + inalt0 + ' mm ca textul să umple placa).'); }
        g.adancime = Math.max(g.adancime, Math.min(0.8, g.inaltime / 40));
      }
    }
    if (m && !o[m].posibil) { o.nuSePoate = true; }
    o.masina = m;
    // formă 3D: formulă de suprafață (doar freză) sau model 3D făcut de Atelier 3D (freză sau strung)
    const f3 = p.forma3d;
    if (f3 && typeof f3 === 'object' && m && !o.nuSePoate) {
      if (f3.tip === 'formula' && m === 'freza' && String(f3.expresie || '').trim()) o.forma3d = { tip: 'formula', expresie: scurt(f3.expresie, 600), L: num(f3.L, 10, 300, o.semif ? o.semif.L - 12 : 80), W: num(f3.W, 10, 180, o.semif ? (o.semif.W || 60) - 12 : 60) };
      else if (f3.tip === 'profil' && m === 'strung' && Array.isArray(f3.puncte) && f3.puncte.length >= 3) o.forma3d = { tip: 'profil', puncte: f3.puncte.slice(0, 80) };
      else if (f3.tip === 'model' && String(f3.descriere || '').trim()) o.forma3d = { tip: 'model', descriere: scurt(f3.descriere, 600), marime: num(f3.marime, 10, m === 'strung' ? 150 : 200, 80) };
    }
    return o;
  }

  // ---------------------------------------------------------------- simulatorul pe server
  async function testeaza(cod, plan, cuImagine) {
    const tip = plan.masina;
    const r = await sim.testeaza({ cod, tip, scule: plan.scule || null, semif: plan.semif, material: plan.material, autoScule: true, imagine: !!cuImagine, maxSec: 90 });
    return { imagine: r.imagine || null, pr: r.pr, av: r.av, timp: r.timp, scule: r.sculeRez, volum: r.volum, sculeMasina: r.scule, schimbari: r.schimbari };
  }
  // „(GRAVURA 1)” din programul LLM-ului → blocul calculat
  function puneGravuri(cod, plan) {
    const rpm = plan.material === 'otel' || plan.material === 'inox' ? 4500 : 9000, F = plan.material === 'otel' || plan.material === 'inox' ? 250 : 500;
    const bloc = g => GRAV.gcodeGravura(g, { scula: 3, rpm, avans: F }).cod;
    let pus = new Set();
    cod = cod.replace(/^[^\S\n]*(?:N\d+\s*)?\(\s*GRAVURA\s*(\d+)?[^)\n]*\)[^\S\n]*$/gim, (m0, n) => {
      const i = (parseInt(n, 10) || 1) - 1; const g = plan.gravuri[i]; if (!g || pus.has(i)) return m0; pus.add(i); return bloc(g);
    });
    const lipsa = plan.gravuri.filter((g, i) => !pus.has(i));
    if (lipsa.length) { // înainte de sfârșit (M05/M30)
      const L = cod.split('\n'); let k = L.findIndex(l => /\bM0?5\b|\bM30\b|\bM0?2\b/.test(l)); if (k < 0) k = L.length;
      while (k > 0 && /^\s*G0?0\b.*Z/.test(L[k - 1]) ) k--; // după retragerea finală nu, înaintea ei
      L.splice(k, 0, ...lipsa.map(bloc));
      cod = L.join('\n');
    }
    return cod;
  }

  // ---------------------------------------------------------------- lucrarea
  function pas(job, t, cls) { const p = { t, cls: cls || '' }; job.pasi.push(p); return p; }
  async function lucreaza(job, cerere, ceruta, modele) {
    const t0 = Date.now(); let model = '';
    try {
      // 1. fezabilitate + plan
      const p1 = pas(job, 'Analizez piesa: se poate face pe strung? pe freză? …');
      const sys1 = ['Ești un programator CNC cu experiență (Okuma OSP) și tehnolog. Răspunzi în română.', CAPAB,
        'SARCINA: pentru piesa cerută spune, separat pentru strung și pentru freză, dacă se poate realiza pe ACESTE mașini și de ce. ' +
        (ceruta === 'auto' ? 'Alege mașina potrivită („masina”); dacă nu se poate pe niciuna, "masina": null.' : 'Utilizatorul a ales mașina „' + ceruta + '”: completează planul pentru ea chiar dacă alta ar fi mai bună.') +
        ' Dacă descrierea nu dă dimensiuni sau material, alege valori rezonabile de atelier și scrie-le în observatii. Textele de gravat le scrii EXACT cum le-a cerut utilizatorul (cu diacritice). Coordonate: freza X0 la fața din stânga, Y0 la mijloc, Z0 sus; centrul textului de obicei x = L/2, y = 0.',
        'Răspunde DOAR cu un obiect JSON valid, fără alt text, după schema:\n' + SCHEMA].join('\n\n');
      let r = await llm([{ role: 'system', content: sys1 }, { role: 'user', content: 'Piesa: ' + cerere + (ceruta !== 'auto' ? '\nMașina aleasă: ' + (ceruta === 'strung' ? 'strung' : 'freză 4 axe') : '') }], job, modele, 'json');
      if (r.error) throw new Error('AI: ' + r.error);
      let pj = extrageJson(r.text);
      if (!pj) { // o a doua șansă, cu cerere strictă
        r = await llm([{ role: 'system', content: sys1 }, { role: 'user', content: 'Piesa: ' + cerere }, { role: 'assistant', content: scurt(r.text, 4000) }, { role: 'user', content: 'Răspunsul nu a fost JSON valid. Trimite DOAR obiectul JSON.' }], job, modele);
        pj = !r.error && extrageJson(r.text);
        if (!pj) throw new Error('AI-ul nu a dat un plan citibil.');
      }
      model = r.name || r.model || '';
      const plan = curataPlan(pj, ceruta);
      p1.t = 'Analiză gata (' + (model || 'AI') + ', ' + Math.round((Date.now() - t0) / 1000) + ' s)'; p1.cls = 'ok';
      pas(job, 'Strung: ' + (plan.strung.posibil ? 'DA' : 'NU') + (plan.strung.motiv ? ' — ' + plan.strung.motiv : ''), plan.strung.posibil ? 'ok' : 'w');
      pas(job, 'Freză 4 axe: ' + (plan.freza.posibil ? 'DA' : 'NU') + (plan.freza.motiv ? ' — ' + plan.freza.motiv : ''), plan.freza.posibil ? 'ok' : 'w');
      const doc = { id: job.id, t: Date.now(), cerere, ceruta, model, ...plan, cod: '', verificare: null };
      if (!plan.masina || plan.nuSePoate) {
        doc.concluzie = plan.masina ? 'Piesa NU se poate realiza pe ' + (plan.masina === 'strung' ? 'strung' : 'freza cu 4 axe') + '.' + (plan[plan.masina === 'strung' ? 'freza' : 'strung'].posibil ? ' Se poate pe ' + (plan.masina === 'strung' ? 'freza cu 4 axe' : 'strung') + ' — alege „' + (plan.masina === 'strung' ? 'Freză 4 axe' : 'Strung') + '” sau „Automat”.' : '')
          : 'Piesa NU se poate realiza pe mașinile din atelier.';
        pas(job, doc.concluzie, 'bad');
        return gata(job, doc, t0);
      }
      // 2a. formă 3D → CAM 3D (programul îl calculează serverul, nu LLM-ul)
      if (plan.forma3d) {
        const r3 = await formaCAM(job, plan, cerere, modele);
        Object.assign(doc, r3.doc);
        plan.semif = doc.semif; plan.material = doc.material; plan.scule = r3.scule;
        const t = await testeaza(doc.cod, plan, true);
        doc.imagine = t.imagine; doc.scule = t.scule; doc.sculeMasina = t.sculeMasina;
        doc.verificare = { ok: !t.pr.length, probleme: t.pr.slice(0, 10), avertismente: t.av, timp: t.timp, volum: t.volum };
        pas(job, t.pr.length ? '✖ În simulator mai are probleme: ' + t.pr[0] : '✔ Verificat în simulator: rulează până la capăt fără alarme · ' + CNC.fmtTimp(t.timp), t.pr.length ? 'bad' : 'ok');
        doc.concluzie = (t.pr.length ? 'Se poate realiza pe ' : 'SE POATE realiza pe ') + (doc.masina === 'strung' ? 'strung' : 'freza cu 4 axe') + (t.pr.length ? ', dar programul mai trebuie corectat.' : '. Programul (CAM 3D) a trecut prin simulator.');
        return gata(job, doc, t0);
      }
      // 2. programul
      let cod = '';
      const sp = plan.semif;
      if (plan.masina === 'freza' && plan.doarGravura) {
        const pz = pas(job, 'Fac programul: planare + gravură (literele calculate exact)…');
        cod = GRAV.programPlaca({ ...sp, material: plan.material, titlu: plan.titlu, gravuri: plan.gravuri.map(g => ({ ...g, z: g.a % 360 ? g.z : null })), planare: 0.3 }).cod;
        pz.t = 'Program făcut: planare + gravură'; pz.cls = 'ok';
        // ce scrie în fișă trebuie să fie exact ce face programul calculat
        doc.dimensiuni = sp.L + ' × ' + sp.W + ' × ' + Math.round((sp.H - 0.3) * 10) / 10 + ' mm (fața de sus planată 0,3 mm), text gravat pe fața de sus';
        doc.operatii = ['N1 Planare fața de sus 0,3 mm — T1 freză frontală Ø50', ...plan.gravuri.map((g, i) => 'N' + (i + 2) + ' Gravură „' + g.text + '”, litere ' + g.inaltime + ' mm, adâncime ' + g.adancime + ' mm' + (g.a % 360 ? ', pe fața A' + g.a + '°' : '') + ' — T3 burghiu de centrare 90°')];
      } else {
        const pz = pas(job, 'Scriu programul Okuma pentru ' + (plan.masina === 'strung' ? 'strung' : 'freza cu 4 axe') + '…');
        const sys2 = ['Ești un programator CNC expert pe mașini Okuma (OSP). Răspunzi în română.', DIALECT[plan.masina],
          'Siguranță: nu inventa coduri G/M în afara celor de mai sus. Nu da niciodată G00 prin material. ' + (plan.masina === 'freza' ? 'Sculele coboară doar după G56 H… .' : ''),
          SCULE_LIBERE + '\nMontate acum: ' + descScule(plan.masina === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA, plan.masina === 'strung'),
          plan.gravuri.length ? 'GRAVURILE NU LE SCRII TU: pune pe un rând separat „(GRAVURA 1)”, „(GRAVURA 2)” … exact în locul unde trebuie gravat textul (după planarea feței respective). Serverul înlocuiește rândul cu traseele literelor (cu sculă proprie T3, schimbare de sculă și rotirea axei A incluse). După fiecare (GRAVURA n), scula e la Z25 deasupra suprafeței.' : '',
          'SARCINA: scrie programul complet pentru piesa de mai jos, după plan, care să ruleze în simulator. Pune un comentariu scurt (MAJUSCULE, fără diacritice) la fiecare operație. Răspunde cu 1–3 rânduri de explicație și programul complet într-un bloc ```gcode.'].filter(Boolean).join('\n\n');
        const ctxt = 'Piesa: ' + cerere + '\nMaterial: ' + plan.material + '\nSemifabricat: ' + JSON.stringify(sp) + '\nDimensiuni finale: ' + plan.dimensiuni +
          '\nPlanul de operații:\n' + plan.operatii.map(x => '- ' + x).join('\n') + (plan.gravuri.length ? '\nGravuri (le face serverul): ' + plan.gravuri.map((g, i) => '(GRAVURA ' + (i + 1) + ') „' + g.text + '” pe fața A' + g.a).join(', ') : '');
        const mes = [{ role: 'system', content: sys2 }, { role: 'user', content: ctxt }];
        r = await llm(mes, job, modele);
        cod = !r.error ? extrageCod(r.text) : '';
        if (!cod) {
          if (plan.masina === 'freza' && plan.gravuri.length && sp.forma === 'bloc') { cod = GRAV.programPlaca({ ...sp, material: plan.material, titlu: plan.titlu, gravuri: plan.gravuri.map(g => ({ ...g, z: g.a % 360 ? g.z : null })), planare: 0.3 }).cod; pz.t = 'AI-ul nu a dat cod; am făcut programul de rezervă (planare + gravură)'; pz.cls = 'w'; }
          else throw new Error(r.error ? 'AI: ' + r.error : 'AI-ul nu a dat niciun program.');
        } else {
          pz.t = 'Program scris (' + (r.name || r.model || 'AI') + ')'; pz.cls = 'ok';
          // 3. verificare în simulator + autocorectare
          let codLlm = cod;
          for (let k = 0; k <= CORECTURI; k++) {
            cod = plan.gravuri.length ? puneGravuri(codLlm, plan) : codLlm;
            const t = await testeaza(cod, plan);
            if (!t.pr.length) break;
            if (k === CORECTURI) { pas(job, 'Încă are probleme după ' + CORECTURI + ' corecturi: ' + t.pr.slice(0, 2).join(' · '), 'bad'); break; }
            const pc = pas(job, 'Simulatorul a găsit: ' + t.pr[0] + ' — cer corectura ' + (k + 1) + '…', 'w');
            mes.push({ role: 'assistant', content: '```gcode\n' + codLlm + '\n```' }, { role: 'user', content: 'Simulatorul a găsit problemele de mai jos (liniile sunt din programul cu gravurile deja inserate; rândurile „(GRAVURA n)” rămân cum sunt). Corectează și dă programul complet într-un bloc ```gcode:\n' + t.pr.slice(0, 12).map(x => '- ' + x).join('\n') });
            r = await llm(mes, job, modele);
            const c2 = !r.error && extrageCod(r.text);
            if (!c2) { pc.t = 'Corectura ' + (k + 1) + ' nu a venit (' + (r.error || 'fără cod') + ')'; break; }
            codLlm = c2; pc.t = 'Corectura ' + (k + 1) + ' primită (' + (r.name || r.model || 'AI') + ')';
          }
        }
      }
      const t = await testeaza(cod, plan, true);
      doc.imagine = t.imagine;
      doc.cod = cod.endsWith('\n') ? cod : cod + '\n';
      doc.verificare = { ok: !t.pr.length, probleme: t.pr.slice(0, 10), avertismente: t.av, timp: t.timp, volum: t.volum };
      doc.scule = t.scule; doc.sculeMasina = t.sculeMasina;
      if (t.schimbari.length) pas(job, '🔧 Scule montate automat: ' + t.schimbari.join(' · '), 'ok');
      pas(job, t.pr.length ? '✖ În simulator mai are probleme: ' + t.pr[0] : '✔ Verificat în simulator: rulează până la capăt fără alarme · ' + CNC.fmtTimp(t.timp), t.pr.length ? 'bad' : 'ok');
      doc.concluzie = (t.pr.length ? 'Se poate realiza pe ' : 'SE POATE realiza pe ') + (plan.masina === 'strung' ? 'strung' : 'freza cu 4 axe') + (t.pr.length ? ', dar programul mai trebuie corectat (vezi problemele).' : '. Programul a trecut prin simulator.');
      return gata(job, doc, t0);
    } catch (e) {
      job.eroare = e.message === 'AI: oprit' ? 'Oprit.' : e.message; job.gata = true;
    }
  }
  // formă 3D: formulă → relief; descriere → Atelier 3D face modelul → CAM 3D (strung dacă e de rotație)
  async function formaCAM(job, plan, cerere, modele) {
    const f = plan.forma3d;
    let rez;
    if (f.tip === 'formula') {
      const pz = pas(job, 'Calculez traseele 3D pentru suprafața z = ' + f.expresie + ' …');
      rez = await sim.ruleaza(CAM3D_CALE, 'dinFormula', [f.expresie, f.L, f.W, { material: plan.material, titlu: plan.titlu }], 120000);
      pz.t = 'Trasee 3D calculate: ' + rez.operatii.join(' · '); pz.cls = 'ok';
    } else if (f.tip === 'profil') {
      rez = await profilCAM(job, f.puncte, plan);
    } else {
      if (!ctx.bus.atelier3d) throw new Error('Atelier 3D nu e încărcat pe server');
      const pm = pas(job, 'Atelier 3D modelează: „' + f.descriere + '”…');
      const j3 = ctx.bus.atelier3d.creeaza(f.descriere, modele);
      job.sub3d = j3;
      while (!j3.gata) {
        if (job.oprit) { ctx.bus.atelier3d.opreste(j3); throw new Error('oprit'); }
        await new Promise(r => setTimeout(r, 1500));
        const u = j3.pasi[j3.pasi.length - 1];
        job.mesaj = 'Atelier 3D: ' + (u ? (u.tip === 'plan' ? 'planul obiectului' : u.tip === 'verificare' ? 'verifică imaginea' : 'scrie modelul (încercarea ' + u.n + ')') : 'pornește') + (j3.mesaj ? ' · ' + j3.mesaj : '');
      }
      job.mesaj = '';
      if (j3.eroare || !j3.obiect) {
        if (plan.masina !== 'strung') throw new Error('Atelier 3D nu a reușit modelul: ' + (j3.eroare || 'fără obiect'));
        // pe strung avem un drum mai scurt: AI-ul descrie direct conturul piesei
        pm.t = 'Atelier 3D nu a reușit modelul — trec pe conturul de rotație descris direct'; pm.cls = 'w';
        const pp = pas(job, 'AI-ul descrie conturul piesei (puncte z / diametru)…');
        const r = await llm([{ role: 'system', content: 'Ești proiectant de piese strunjite. Răspunzi DOAR cu JSON: { "puncte": [[z, D], …] } — z = mm de la vârful piesei (0) spre bază, D = diametrul exterior în acel loc, 10…30 de puncte de sus până la bază, contur realist și proporționat.' },
          { role: 'user', content: 'Piesa: ' + cerere + '\nForma: ' + f.descriere + '\nLungimea totală pe axă ≈ ' + f.marime + ' mm.' }], job, modele, 'json');
        const j = extrageJson(r.text);
        if (!j || !Array.isArray(j.puncte)) throw new Error('Atelier 3D nu a reușit modelul (' + (j3.eroare || 'fără obiect') + '), iar conturul descris de AI nu se poate citi');
        pp.t = 'Contur primit (' + (r.name || r.model || 'AI') + ', ' + j.puncte.length + ' puncte)'; pp.cls = 'ok';
        return finalCAM(await profilCAM(job, j.puncte, plan), plan);
      }
      pm.t = 'Model 3D gata (Atelier 3D, ' + (j3.obiect.model || 'AI') + ')'; pm.cls = 'ok';
      plan.sursa3d = j3.obiect.id;
      const pz = pas(job, 'CAM 3D: aleg mașina și calculez traseele…');
      rez = await sim.ruleaza(CAM3D_CALE, 'dinFisier', [ctx.bus.atelier3d.glb(j3.obiect.id), { masina: plan.masina, marime: f.marime, material: plan.material, titlu: plan.titlu }], 180000);
      pz.t = 'CAM 3D: ' + (rez.masina === 'strung' ? 'strung (piesă de rotație, simetrie ' + Math.round(rez.simetrie * 100) + '%)' : 'freză, relief 3D') + ' · ' + rez.operatii.length + ' operații'; pz.cls = 'ok';
    }
    return finalCAM(rez, plan);
  }
  function finalCAM(rez, plan) {
    const doc = { masina: rez.masina, semif: rez.semif, material: rez.material, dimensiuni: rez.dimensiuni, operatii: rez.operatii, cod: rez.cod, model: (plan.sursa3d ? 'Atelier 3D + ' : '') + 'CAM 3D', sursa3d: plan.sursa3d || null,
      observatii: [...plan.observatii, ...(rez.note || [])], gravuri: [] };
    return { doc, scule: rez.scule };
  }
  async function profilCAM(job, puncte, plan) {
    const pz = pas(job, 'Calculez profilul de strung din ' + puncte.length + ' puncte (netezit) …');
    const rez = await sim.ruleaza(CAM3D_CALE, 'dinProfil', [puncte, { material: plan.material, titlu: plan.titlu }], 60000);
    pz.t = 'Profil de strung: ' + rez.dimensiuni + ' · ' + rez.operatii.join(' · '); pz.cls = 'ok';
    return rez;
  }
  // Atelier 3D → „Fabrică pe CNC”: modelul existent → proiect CNC complet (fișă, .MIN, simulare)
  if (ctx.bus) ctx.bus.cncDin3d = async o => {
    const t0 = Date.now(), id = crypto.randomBytes(6).toString('hex');
    try {
      const oc = { masina: o.masina || 'auto', marime: o.marime || 0, material: CNC.MATERIALE[o.material] ? o.material : 'aluminiu', titlu: o.titlu, orientare: o.orientare };
      // din poză: profilul de strung sau harta de înălțimi pentru freză; altfel modelul 3D (.glb)
      const rez = o.profil ? await sim.ruleaza(CAM3D_CALE, 'dinProfil', [o.profil, oc], 60000)
        : o.harta ? await sim.ruleaza(CAM3D_CALE, 'dinHarta', [o.harta, oc], 180000)
          : await sim.ruleaza(CAM3D_CALE, 'dinFisier', [o.glb, oc], 180000);
      const plan = { masina: rez.masina, semif: rez.semif, material: rez.material, scule: rez.scule };
      const t = await testeaza(rez.cod, plan, true);
      const rot = rez.simetrie > 0.93;
      const doc = { id, t: Date.now(), cerere: (o.profil || o.harta ? 'Din poză: ' : 'Din Atelier 3D: ') + scurt(o.titlu, 200), foto: o.foto || null, ceruta: o.masina || 'auto', model: 'CAM 3D', titlu: scurt(o.titlu, 80) || 'Model 3D', sursa3d: o.sursa || null,
        strung: { posibil: rot, motiv: rot ? 'Corp de rotație (simetrie ' + Math.round(rez.simetrie * 100) + '%): profilul se strunjește exact.' : 'Nu e corp de rotație (simetrie ' + Math.round(rez.simetrie * 100) + '%).' },
        freza: { posibil: true, motiv: 'Relief 3D cu degroșare în trepte și finisare cu freză sferică.' },
        masina: rez.masina, material: rez.material, semif: rez.semif, dimensiuni: rez.dimensiuni, operatii: rez.operatii, observatii: rez.note || [], gravuri: [], probleme: [],
        cod: rez.cod, imagine: t.imagine, scule: t.scule, sculeMasina: t.sculeMasina,
        verificare: { ok: !t.pr.length, probleme: t.pr.slice(0, 10), avertismente: t.av, timp: t.timp, volum: t.volum },
        pasi: [{ t: 'CAM 3D: ' + rez.operatii.join(' · '), cls: 'ok' }, { t: t.pr.length ? '✖ ' + t.pr[0] : '✔ Verificat în simulator · ' + CNC.fmtTimp(t.timp), cls: t.pr.length ? 'bad' : 'ok' }] };
      doc.concluzie = (t.pr.length ? 'Programul mai are probleme în simulator.' : 'SE POATE realiza pe ' + (rez.masina === 'strung' ? 'strung' : 'freză') + '. Programul (CAM 3D) a trecut prin simulator.');
      const job = { id, pasi: doc.pasi };
      gata(job, doc, t0);
      return { doc };
    } catch (e) { return { error: e.message }; }
  };
  if (ctx.bus) ctx.bus.cncGenereaza = (job, cerere, masina, modele) => lucreaza(job, cerere, masina || 'auto', modele);

  function gata(job, doc, t0) {
    doc.ms = Date.now() - t0; doc.pasi = job.pasi.map(p => ({ t: p.t, cls: p.cls }));
    try { fs.writeFileSync(path.join(DIR, doc.id + '.json'), JSON.stringify(doc)); } catch (e) { console.log('cncproiect: ' + e.message); }
    IDX = [{ id: doc.id, t: doc.t, titlu: doc.titlu, cerere: scurt(doc.cerere, 200), masina: doc.masina, ok: !!(doc.verificare && doc.verificare.ok), nu: !doc.cod }, ...IDX.filter(x => x.id !== doc.id)];
    for (const x of IDX.slice(MAX_PROIECTE)) try { fs.unlinkSync(path.join(DIR, x.id + '.json')); } catch { /* deja șters */ }
    IDX = IDX.slice(0, MAX_PROIECTE); salveazaIdx();
    job.doc = doc; job.gata = true;
  }

  // ---------------------------------------------------------------- fișa de lucru (HTML de tipărit)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const numeMasina = m => m === 'strung' ? 'Strung CNC 2 axe (Okuma OSP)' : m === 'freza' ? 'Centru de frezare 4 axe (Okuma OSP)' : '—';
  const textSemif = d => !d.semif ? '—' : d.masina === 'strung' ? 'Bară Ø' + d.semif.D + ' × ' + d.semif.L + ' mm, iese ' + d.semif.iesire + ' mm din mandrină'
    : d.semif.forma === 'cilindru' ? 'Cilindru Ø' + d.semif.D + ' × ' + d.semif.L + ' mm, prins pe axa A' : 'Bloc ' + d.semif.L + ' × ' + d.semif.W + ' × ' + d.semif.H + ' mm, ' + (d.semif.prindere === 'axaA' ? 'prins pe axa A (mandrină + păpușă)' : 'prins în menghină');
  const textOrigine = d => d.masina === 'strung' ? 'Z0 pe fața frontală a piesei, X0 pe axă (X = diametru)' : 'X0 fața din stânga, Y0 la mijloc, Z0 fața de sus; axa A trece prin centrul semifabricatului';
  function html(d) {
    const rand = (k, v) => '<tr><th>' + esc(k) + '</th><td>' + v + '</td></tr>';
    const lista = a => a && a.length ? '<ul>' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>—</p>';
    const ok = d.cod && d.verificare && d.verificare.ok;
    return `<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.titlu)} — fișă CNC</title>
<style>body{font:14px/1.45 system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 6px;border-bottom:2px solid #111;padding-bottom:3px;text-transform:uppercase;letter-spacing:.05em}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:5px 8px;text-align:left;vertical-align:top}th{width:30%;background:#f2f2f2}
.v{padding:10px 12px;border-radius:4px;font-weight:600;margin:10px 0}.da{background:#e3f6e8;border:1px solid #3fb950}.nu{background:#fdecea;border:1px solid #e5534b}.poate{background:#fff6dd;border:1px solid #e3a008}
pre{background:#f6f6f6;border:1px solid #ccc;padding:10px;font:12px/1.35 ui-monospace,Consolas,monospace;white-space:pre;overflow:auto}.sub{color:#555;font-size:12.5px}@media print{pre{white-space:pre-wrap}h2{break-after:avoid}}</style></head><body>
<h1>${esc(d.titlu)}</h1><div class="sub">Fișă de lucru CNC · ${esc(new Date(d.t).toLocaleString('ro-RO'))} · cerere: „${esc(d.cerere)}”</div>
<div class="v ${!d.cod ? 'nu' : ok ? 'da' : 'poate'}">${esc(d.concluzie)}</div>
${d.imagine && DESEN_JS ? '<h2>Piesa finită (din simulare)</h2><canvas id="desen" style="width:100%;display:block;background:#fff"></canvas><script>' + DESEN_JS.replace(/<\/script/gi, '<\\/script') + ';CNCDesen.deseneaza(document.getElementById("desen"),' + JSON.stringify(d.imagine).replace(/</g, '\\u003c') + ',{linie:"#333",dpr:2});</script><p class="sub">' + (d.masina === 'strung' ? 'Vedere laterală: sus în secțiune (hașurat), jos exteriorul.' : 'Vedere de sus a feței de lucru (A0), cu umbre după adâncime.') + '</p>' : ''}
<h2>Se poate realiza?</h2><table>${rand('Strung 2 axe', (d.strung.posibil ? '✔ DA' : '✖ NU') + (d.strung.motiv ? ' — ' + esc(d.strung.motiv) : ''))}${rand('Freză 4 axe', (d.freza.posibil ? '✔ DA' : '✖ NU') + (d.freza.motiv ? ' — ' + esc(d.freza.motiv) : ''))}</table>
${d.cod ? `<h2>Date de lucru</h2><table>${rand('Mașina', esc(numeMasina(d.masina)))}${rand('Material', esc((CNC.MATERIALE[d.material] || {}).nume || d.material))}${rand('Semifabricat', esc(textSemif(d)))}${rand('Piesa finită', esc(d.dimensiuni || '—'))}${rand('Originea piesei', esc(textOrigine(d)))}${d.verificare ? rand('Timp estimat', esc(CNC.fmtTimp(d.verificare.timp))) : ''}${rand('Program', esc((/^O\w+/.exec(d.cod) || ['—'])[0]) + ' · ' + d.cod.split('\n').length + ' rânduri')}</table>
<h2>Scule</h2><table><tr><th>Sculă</th><td><b>Denumire · timp de lucru</b></td></tr>${(d.scule || []).map(s => rand('T' + s.n, esc(s.nume) + ' · ' + esc(CNC.fmtTimp(s.timp)))).join('')}</table>
${d.gravuri && d.gravuri.length ? '<h2>Gravuri</h2><table>' + d.gravuri.map(g => rand('„' + g.text + '”', 'litere ' + g.inaltime + ' mm, adâncime ' + g.adancime + ' mm, centrul X' + g.x + ' Y' + g.y + (g.a ? ', fața A' + g.a + '°' : ', fața de sus') + ', gravor T3 (burghiu de centrare 90°)')).join('') + '</table>' : ''}
<h2>Operații</h2>${lista(d.operatii)}
<h2>Verificare în simulator</h2>${d.verificare && d.verificare.ok ? '<p>✔ Programul rulează până la M30 fără alarme și fără erori.</p>' : lista(d.verificare ? d.verificare.probleme : ['neverificat'])}${d.verificare && d.verificare.avertismente.length ? '<p class="sub">Avertismente:</p>' + lista(d.verificare.avertismente) : ''}` : ''}
<h2>Observații</h2>${lista([...(d.observatii || []), ...(d.probleme || []), d.cod ? 'Programul a fost verificat doar în simulatorul Mozaic. Înainte de prima piesă: verifică originea, corectorii de sculă și rulează în gol / bloc cu bloc cu avansul redus.' : ''].filter(Boolean))}
${d.cod ? '<h2>Programul CNC</h2><pre>' + esc(d.cod) + '</pre>' : ''}
<p class="sub">Generat de Mozaic · Atelier 3D → Program CNC${d.model ? ' · ' + esc(d.model) : ''}</p></body></html>`;
  }
  const numeFis = d => fara(d.titlu).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'program';

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/cncp/')) return false;
      if ((ctx.who?.() || {}).role !== 'admin') return json(res, 403, { error: 'doar proprietarul poate face programe CNC' });
      const r = route.slice(6), q = url.searchParams;
      if (r === 'creeaza' && req.method === 'POST') {
        const b = await bodyJson(req), cerere = String(b.cerere || '').trim();
        if (cerere.length < 3) return json(res, 400, { error: 'Descrie piesa dorită.' });
        if (cerere.length > 2000) return json(res, 400, { error: 'Descrierea e prea lungă.' });
        const ceruta = ['strung', 'freza'].includes(b.masina) ? b.masina : 'auto';
        let modele = null;
        if (b.model && b.model !== 'auto') {
          const m = (typeof ctx.bus.models === 'function' ? ctx.bus.models() : []).find(x => x.id === b.model);
          if (!m) return json(res, 400, { error: 'Modelul ales nu e disponibil acum. Alege altul.' });
          modele = [m.id];
        }
        const id = crypto.randomBytes(6).toString('hex'), job = { id, t0: Date.now(), pasi: [], gata: false, mesaj: '' };
        JOBS.set(id, job); for (const [k, j] of JOBS) if (Date.now() - j.t0 > 3600e3) JOBS.delete(k);
        lucreaza(job, cerere, ceruta, modele);
        return json(res, 200, { job: id });
      }
      if (r === 'job') {
        const j = JOBS.get(q.get('id') || ''); if (!j) return json(res, 404, { error: 'lucrare necunoscută (serverul a repornit?)' });
        return json(res, 200, { pasi: j.pasi, gata: j.gata, eroare: j.eroare || null, mesaj: j.mesaj, doc: j.doc || null, s: Math.round((Date.now() - j.t0) / 1000) });
      }
      if (r === 'opreste' && req.method === 'POST') { const b = await bodyJson(req), j = JOBS.get(String(b.id || '')); if (j) j.oprit = true; return json(res, 200, { ok: true }); }
      if (r === 'lista') return json(res, 200, { proiecte: IDX });
      if (r === 'proiect') { const id = q.get('id'), d = idOk(id) && citeste(id); return d ? json(res, 200, d) : json(res, 404, { error: 'proiect necunoscut' }); }
      if (r === 'sterge' && req.method === 'POST') {
        const b = await bodyJson(req); if (!idOk(b.id)) return json(res, 400, { error: 'id invalid' });
        try { fs.unlinkSync(path.join(DIR, b.id + '.json')); } catch { /* deja */ }
        IDX = IDX.filter(x => x.id !== b.id); salveazaIdx(); return json(res, 200, { ok: true });
      }
      if (r === 'fisier') {
        const id = q.get('id'), fmt = q.get('fmt'), d = idOk(id) && citeste(id);
        if (!d) return json(res, 404, { error: 'proiect necunoscut' });
        if (fmt === 'min') {
          if (!d.cod) return json(res, 404, { error: 'proiectul nu are program' });
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="' + numeFis(d) + '.MIN"' });
          return res.end(d.cod.replace(/\r?\n/g, '\r\n'));
        }
        if (fmt === 'html') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': (q.get('dl') ? 'attachment' : 'inline') + '; filename="' + numeFis(d) + '-fisa.html"' });
          return res.end(html(d));
        }
        return json(res, 400, { error: 'format necunoscut' });
      }
      return json(res, 404, { error: 'rută necunoscută' });
    },
  };
};
