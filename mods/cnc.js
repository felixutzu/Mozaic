'use strict';
// Atelier CNC — asistentul AI pentru programe Okuma OSP (explică, verifică, optimizează, generează, întreabă).
// Totul rulează pe server ca „lucrare” (nu se pierde la schimbarea filei sau la închiderea aplicației):
//  1. programul utilizatorului trece prin simulator (fir separat, agent/cnc-sim.js) → probleme, timpi, regimuri pe scule;
//  2. creierul (agent/creier.js) alege modelele AI care merg acum, în paralel dacă unul tace;
//  3. orice cod propus e simulat; la „Optimizează” piesa rezultată se compară voxel cu voxel / profil cu profil
//     cu cea originală și se acceptă doar dacă e IDENTICĂ și mai RAPIDĂ; altfel AI-ul primește diferențele și corectează.
// Rezultatele stau în /state/cnc-ai/ (ultimele 40), clientul le regăsește după id.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CNC = require('../public/apps/cnc/nucleu.js');

const DIALECT = {
  strung: `MAȘINA: strung CNC cu 2 axe, comandă Okuma OSP (dialectul acceptat de simulator).
- X = DIAMETRU, Z = axa piesei. Originea: Z0 pe fața frontală a piesei, X0 pe axă. Z negativ spre mandrină.
- Scula: T010101 (corector 01, sculă 01, compensare 01) sau T0101. Nu se folosește M06. Turela are 12 posturi (T01…T12).
- G50 S3000 = limita de turație (obligatorie înainte de G96). G96 S200 = viteză constantă (m/min), G97 S900 = rot/min.
- Avansul e implicit în mm/rot (G95). M03/M04 pornesc axul, M05 îl opresc, M08/M09 emulsia, M30 sfârșitul.
- G00 rapid, G01 liniar, G02/G03 arc cu L=rază (sau I, K incremental, I pe rază). G04 F=secunde.
- Degroșare Okuma LAP: „G85 NPR1 D2 F0.25 U0.4 W0.1” (D adâncime pe rază, U adaos pe diametru, W adaos pe Z), urmat imediat de profil:
  „NPR1 G81” apoi blocurile profilului de la fața piesei spre mandrină (G00 X.. la început, apoi G01/G02/G03) și „G80” la sfârșit. Pornești din colțul semifabricatului (ex. G00 X54 Z2).
- Finisare: „G87 NPR1 F0.1” (reia profilul definit).
- Filetare compusă: „G71 X18.16 Z-22 B60 D0.35 H0.92 F1.5” (X = diametrul la fund, Z = capăt, H = înălțimea filetului 0.6134×pas, D = prima trecere, F = pasul), pornind din afara piesei (ex. G00 X24 Z5).
- Găurire pe axă: „G00 X0 Z5” apoi „G74 Z-40 K8 F0.12” (K = treapta).
- Retezare: cuțit de 3 mm, punctul programat e colțul dinspre mandrină pe partea din față: pentru lungimea L, Z = -(L+3). După retezare (sau după orice canal/gaură) retrage ÎNTÂI pe o singură axă afară din material (strung: G00 X peste diametrul barei, apoi Z; freză: G00 Z în sus, apoi X/Y) — niciodată G00 în diagonală din interiorul materialului.
- Fălcile mandrinei încep la Z = -(ieșirea din fălci): nu tăia acolo.
- Variabile VC1=..., IF [VC1 LT 10] NETICHETA, GOTO NETICHETA, CALL O100 Q2 … RTS.`,
  freza: `MAȘINA: centru de prelucrare vertical cu 4 axe (A se rotește în jurul lui X), comandă Okuma OSP.
- Originea piesei: X0 pe fața din stânga, Y0 la mijloc, Z0 pe fața de sus. Axa A trece prin centrul semifabricatului.
- „G15 H1” selectează originea piesei. Schimbarea sculei: „T2 M06”, apoi OBLIGATORIU „G56 H2” (compensarea lungimii), apoi „S8000 M03”, „M08”.
- G00/G01, G02/G03 cu R sau I J (G17). G90 absolut / G91 incremental. Avans în mm/min.
- Cicluri: G81 (găurire), G82 (cu pauză P), G83 (în trepte, Q), G73, G84 (tarodare, F = pas × S), G85, G86; „G83 Z-20 R3 Q5 F200”, apoi doar X Y pentru fiecare gaură, „G80” la final. G98/G99 = retragere la nivelul inițial / la R.
- A în grade: „G00 A90”. Rotește A doar cu scula sus (Z deasupra piesei).
- Partea de sculă care taie are lungimea „tăiș” (Lc): nu coborî mai adânc decât tăișul într-o singură trecere pe perete, altfel coada atinge piesa.
- La menghină, fălcile țin laturile Y pe partea de jos a piesei (implicit 55% din înălțime, sau cât spune „strângere”): nu coborî lângă fălci sub marginea lor de sus.
- Variabile VC1=..., IF [VC1 LT 10] NETICHETA, GOTO, CALL O100 Q2 … RTS. Sfârșit: M05, M30.`,
};
const SCULE_LIBERE = 'SCULE: poți folosi sculele de mai jos sau ORICE altă sculă: pune pe rândul cu T un comentariu care o descrie, ex. „T4 M06 (BURGHIU D6.8)”, „T8 M06 (TAROD M8)”, „T0808 (RETEZARE 4MM)”, „T2 M06 (FREZA D12)”, „T6 M06 (FREZA SFERICA D6)”; mașina o montează singură după comentariu.';
const SCOP = {
  explica: 'Explică programul pe scurt, pe operații (grupuri de linii), cu numerele de linie, pentru un programator CNC. Spune ce face fiecare sculă, regimurile de așchiere și ce trebuie verificat la mașină. Fără cod nou.',
  verifica: 'Verifică programul ca un programator CNC cu experiență: greșeli, riscuri de coliziune, corectori lipsă, regimuri nepotrivite pentru material, ordinea operațiilor. Folosește raportul simulatorului (e exact). Listează problemele cu numărul liniei și cum se repară. Dacă există probleme reale, la final dă programul corectat complet într-un bloc ```gcode.',
  optimizeaza: 'Optimizează programul ca să scadă TIMPUL DE CICLU, dar piesa finită trebuie să rămână EXACT aceeași (aceleași cote, același contur, aceeași finisare, aceeași retezare). Idei: rapide mai scurte și retrageri mai aproape (dar sigure, peste material), mai puține treceri în aer, adâncimi de așchiere și avansuri mai mari la degroșare în limitele sculei și materialului, viteze de așchiere potrivite materialului (vezi tabelul), mai puține schimbări de sculă, cicluri în loc de blocuri lungi. NU schimba profilul de finisare, cotele sau avansul de finisare. Explică pe scurt fiecare schimbare și câștigul estimat, apoi dă programul optimizat COMPLET într-un bloc ```gcode.',
  genereaza: 'Scrie un program CNC complet pentru piesa descrisă, în dialectul de mai sus, care să ruleze în simulator. Pune un comentariu scurt (MAJUSCULE, fără diacritice) la fiecare operație. Răspunde cu 2–4 rânduri de explicație și apoi programul complet într-un bloc ```gcode.',
  intreaba: 'Răspunde la întrebare ca un programator CNC experimentat pe Okuma, scurt și practic. Dacă dai cod sau o versiune modificată a programului, pune programul COMPLET într-un bloc ```gcode.',
};
const NUME_SCOP = { explica: 'Explică', verifica: 'Verifică', optimizeaza: 'Optimizează', genereaza: 'Generează', intreaba: 'Întreabă' };
const MAX_REZ = 40;
const scurt = (s, n) => String(s == null ? '' : s).slice(0, n);
const extrageCod = t => { const m = /```[a-z]*[^\S\n]*\n([\s\S]*?)(?:```|$)/i.exec(String(t || '')); return m && m[1].trim().length > 20 ? m[1].trim() + '\n' : null; };
const faraCod = t => String(t || '').replace(/```[a-z]*[^\S\n]*\n[\s\S]*?(?:```|$)/gi, '').trim();
const fmt = s => CNC.fmtTimp(s);
const pare = s => /\bM30\b|\bM0?2\b/.test(s) && /\b[GT]\d/.test(s);

module.exports = ctx => {
  const { STATE, json, bodyJson } = ctx;
  const creier = require('./agent/creier')(ctx);
  const sim = require('./agent/cnc-sim')();
  const DIR = path.join(STATE, 'cnc-ai'); fs.mkdirSync(DIR, { recursive: true });
  const FIDX = path.join(DIR, 'index.json');
  let IDX = []; try { const j = JSON.parse(fs.readFileSync(FIDX, 'utf8')); if (Array.isArray(j)) IDX = j; } catch { /* nou */ }
  const JOBS = new Map();
  const idOk = id => typeof id === 'string' && /^[a-f0-9]{12}$/.test(id);

  const pas = (job, t, cls) => { const p = { t, cls: cls || '' }; job.pasi.push(p); return p; };
  const descScule = (lista, tip) => lista.map(s => 'T' + s.n + ' ' + s.nume + (tip === 'freza' ? ' (Ø' + s.D + ', tăiș ' + s.Lc + ' mm, lungime ' + s.L + ')' : '')).join('\n');
  const raportSim = (r, tip) => {
    const L = [];
    L.push('Timp de ciclu: ' + fmt(r.timp) + ' (așchiere ' + fmt(r.taiere) + ', rapide + schimbări ' + fmt(r.rapid) + '), material scos ' + Math.round(r.volum / 1000) + ' cm³, temperatura maximă a sculei ' + r.tempMax + ' °C.');
    if (r.pr.length) L.push('PROBLEME (simulatorul e exact, astea sigur trebuie reparate):\n' + r.pr.slice(0, 12).map(x => '- ' + x).join('\n'));
    else L.push('Simulatorul: rulează până la capăt fără alarme.');
    if (r.av.length) L.push('Avertismente:\n' + r.av.slice(0, 8).map(x => '- ' + x).join('\n'));
    if (r.regimuri && r.regimuri.length) L.push('Pe scule:\n' + r.regimuri.map(g => '- T' + g.n + ' ' + g.nume + ': așchiere ' + fmt(g.taiere) + ', rapide ' + fmt(g.rapid) + ' (' + g.nrRapide + ' mișcări), ' + (g.turatie || 'ax oprit') + ', F mediu ' + g.f + (tip === 'strung' ? ' mm/rot' : ' mm/min') + (g.vc ? ', vc ≈ ' + g.vc + ' m/min (recomandat ' + g.vcRec.join('–') + ')' : '') + (g.nota ? ' — ' + g.nota : '')).join('\n'));
    return L.join('\n');
  };
  const mesajSistem = (tip, scule, scop) => [
    'Ești un programator CNC expert pe mașini Okuma (OSP) și un instructor răbdător. Răspunzi DOAR în limba română, concis, cu termeni de atelier.',
    DIALECT[tip],
    SCULE_LIBERE + '\nMontate acum:\n' + descScule(scule, tip),
    'Siguranță: nu inventa coduri G/M în afara celor de mai sus. Nu da niciodată G00 prin material. ' + (tip === 'freza' ? 'Sculele coboară doar după G56 H… .' : ''),
    'SARCINA: ' + SCOP[scop],
  ].join('\n\n');

  // ------------------------------------------------------------------ lucrarea
  async function lucreaza(job, b) {
    const t0 = Date.now(), tip = b.masina === 'freza' ? 'freza' : 'strung', scop = SCOP[b.scop] ? b.scop : 'intreaba';
    const semif = b.semif || (CNC.EXEMPLE.find(e => e.tip === tip) || {}).semif, material = CNC.MATERIALE[b.material] ? b.material : (tip === 'strung' ? 'otel' : 'aluminiu');
    let scule = Array.isArray(b.scule) && b.scule.length ? b.scule.slice(0, 40) : (tip === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA);
    const cod0 = scurt(b.cod, 60000), cerere = scurt(b.cerere, 3000);
    const rez = job.rez = { scop, tip, cerere, codInitial: cod0, text: '', cod: null, verificare: null, scule: null, model: '', semif, material };
    const test = (cod, o = {}) => sim.testeaza({ cod, tip, scule, semif, material, autoScule: true, regimuri: true, ...o });
    try {
      // genereaza → proiectul complet (fezabilitate + plan + program + verificare), din Program CNC
      if (scop === 'genereaza') {
        if (typeof ctx.bus.cncGenereaza !== 'function') throw new Error('generatorul de proiecte CNC nu e încărcat');
        const sub = { id: crypto.randomBytes(6).toString('hex'), t0, pasi: job.pasi, gata: false, mesaj: '' };
        job.sub = sub;
        await ctx.bus.cncGenereaza(sub, cerere, tip, b.model && b.model !== 'auto' ? [b.model] : null);
        if (sub.eroare) throw new Error(sub.eroare);
        const d = sub.doc;
        rez.proiect = d.id; rez.model = d.model; rez.semif = d.semif || semif; rez.material = d.material || material;
        rez.text = '### ' + d.titlu + '\n' + d.concluzie + (d.dimensiuni ? '\n\n**Piesa finită:** ' + d.dimensiuni : '') + (d.operatii && d.operatii.length ? '\n\n**Operații:**\n' + d.operatii.map(x => '- ' + x).join('\n') : '') + (d.observatii && d.observatii.length ? '\n\n**Observații:**\n' + d.observatii.map(x => '- ' + x).join('\n') : '');
        if (d.cod) {
          const t = await test(d.cod, { semif: rez.semif, material: rez.material });
          rez.cod = d.cod; rez.scule = t.scule; rez.imagine = d.imagine || null;
          rez.verificare = { ok: !t.pr.length, pr: t.pr, av: t.av, timp: t.timp, schimbari: t.schimbari };
        }
        return termina(job, t0);
      }
      // 1. programul actual, în simulator
      let baza = null;
      if (cod0.trim() && scop !== 'intreaba' || (scop === 'intreaba' && cod0.trim())) {
        const p = pas(job, 'Rulez programul tău în simulator…');
        baza = await test(cod0, { geom: scop === 'optimizeaza' });
        scule = baza.scule;
        p.t = 'Programul tău: ' + fmt(baza.timp) + ' · ' + baza.sculeRez.length + ' scule · ' + (baza.pr.length ? baza.pr.length + ' problem' + (baza.pr.length > 1 ? 'e' : 'ă') + ': ' + baza.pr[0] : 'fără alarme');
        p.cls = baza.pr.length ? 'w' : 'ok';
        if (baza.schimbari.length) pas(job, '🔧 Scule montate automat: ' + baza.schimbari.join(' · '), 'ok');
        rez.timpInainte = baza.timp;
      }
      // 1b. Optimizează: întâi regimurile, sistematic și fără AI (merge și când modelele sunt căzute)
      let reglat = null, codAI = cod0;
      if (scop === 'optimizeaza' && baza && !baza.pr.length) {
        const pr = pas(job, '⚙ Caut regimuri mai bune pe fiecare sculă (avans, turație, adâncime) — fără AI, fiecare variantă verificată în simulator…');
        try {
          reglat = await sim.regleaza({ cod: cod0, tip, scule, semif, material, bugetSec: tip === 'freza' ? 60 : 30 });
          if (reglat.schimbari.length) {
            const t = await test(reglat.cod, { baza: baza.geom });
            reglat.t = t; codAI = reglat.cod;
            pr.t = '⚙ Regimuri: ' + fmt(baza.timp) + ' → ' + fmt(reglat.timp) + ' (−' + Math.round((1 - reglat.timp / baza.timp) * 100) + '%), ' + reglat.schimbari.length + ' schimbări din ' + reglat.incercari + ' încercări · ' + (t.comp ? t.comp.text : '');
            pr.cls = 'ok';
          } else { pr.t = '⚙ Regimurile sunt deja la limita sigură (' + reglat.incercari + ' variante încercate).'; pr.cls = ''; reglat = null; }
        } catch (e) { pr.t = '⚙ Optimizarea regimurilor nu a mers: ' + e.message; pr.cls = 'w'; reglat = null; }
      }
      // 2. întrebarea pentru AI
      const parti = [];
      parti.push('Semifabricat: ' + JSON.stringify(semif) + ' · material: ' + (CNC.MATERIALE[material] || {}).nume + (tip === 'strung' && semif && semif.iesire
        ? '. Bara iese ' + semif.iesire + ' mm din mandrină: fălcile încep la Z-' + semif.iesire + ', deci nimic nu se programează sub Z-' + Math.max(1, semif.iesire - 3) + ' (nici degroșarea, nici retezarea).'
        : tip === 'freza' && semif && semif.forma !== 'cilindru' && (semif.prindere || 'menghina') === 'menghina' ? '. Prins în menghină: fălcile țin laturile Y pe partea de jos (sub Z' + (Math.round((-semif.H + (semif.strangere > 0 ? semif.strangere : semif.H * 0.55)) * 10) / 10) + ').' : ''));
      if (reglat) parti.push('REGIMURILE AU FOST DEJA OPTIMIZATE AUTOMAT (verificat în simulator, nu le mai crește):\n' + reglat.schimbari.map(x => '- ' + x).join('\n') + '\nCaută acum câștiguri STRUCTURALE: rapide și retrageri mai scurte, mai puține treceri în aer, ordinea operațiilor, mai puține schimbări de sculă, porniri mai aproape de piesă.');
      if (cod0.trim()) parti.push('Programul:\n```gcode\n' + codAI + '\n```');
      if (baza) parti.push('RAPORTUL SIMULATORULUI pentru programul de mai sus:\n' + raportSim(baza, tip));
      if (Array.isArray(b.mesaje) && b.mesaje.length) parti.push('Mesaje văzute de utilizator:\n' + b.mesaje.slice(0, 20).map(m => '- ' + scurt(m, 200)).join('\n'));
      if (cerere) parti.push('Cererea: ' + cerere);
      else if (scop === 'optimizeaza') parti.push('Cererea: fă programul mai rapid, cu aceeași piesă.');
      const mesaje = [{ role: 'system', content: mesajSistem(tip, scule, scop) }];
      if (scop === 'intreaba' && Array.isArray(b.istoric)) for (const m of b.istoric.slice(-8)) if (m && (m.role === 'user' || m.role === 'assistant')) mesaje.push({ role: m.role, content: scurt(m.content, 5000) });
      mesaje.push({ role: 'user', content: parti.join('\n\n') });
      const vreaCod = scop === 'optimizeaza';
      const valid = t => {
        if (t.trim().length < 30) return 'prea scurt';
        if (vreaCod && !extrageCod(t)) return 'lipsește programul în bloc ```gcode';
        if (vreaCod && !pare(extrageCod(t))) return 'programul nu e complet (lipsește M30)';
        return true;
      };
      const pAI = pas(job, 'Întreb AI-ul…');
      const textReglaj = reglat ? '### Optimizare automată a regimurilor\n' + reglat.schimbari.map(x => '- ' + x).join('\n') + '\n\n' : '';
      let r = await creier.cere(mesaje, { sarcina: vreaCod || scop === 'verifica' ? 'cod' : 'text', valid, job, modele: b.model && b.model !== 'auto' ? [b.model] : null, eticheta: NUME_SCOP[scop] });
      if (r.error) {
        if (!reglat) throw new Error('AI: ' + r.error);
        // AI-ul nu răspunde, dar optimizarea regimurilor e gata și verificată
        pAI.t = 'AI-ul nu a răspuns (' + scurt(r.error, 120) + ') — păstrez optimizarea automată.'; pAI.cls = 'w';
        rez.text = textReglaj; rez.cod = reglat.cod; rez.scule = reglat.t.scule;
        rez.verificare = { ok: true, pr: [], av: reglat.t.av, timp: reglat.t.timp, comp: reglat.t.comp, schimbari: reglat.t.schimbari };
        rez.economie = { inainte: baza.timp, dupa: reglat.t.timp, procent: Math.round((baza.timp - reglat.t.timp) / baza.timp * 1000) / 10 };
        return termina(job, t0);
      }
      rez.model = r.name; rez.text = textReglaj + (reglat ? '### Propunerea AI (' + r.name + ')\n' : '') + r.text;
      pAI.t = 'Răspuns de la ' + r.name + ' (' + Math.round(r.ms / 1000) + ' s)'; pAI.cls = 'ok';
      let cod = extrageCod(r.text);
      if (!cod) return termina(job, t0);
      // 3. verificarea codului propus + corecturi
      const ROUNDS = scop === 'optimizeaza' ? 3 : 2;
      let cel = reglat ? { cod: reglat.cod, t: reglat.t, auto: true } : null; // cea mai bună variantă validă
      const tinta = reglat ? reglat.timp : baza ? baza.timp : 0;
      let ultimaProb = '';
      for (let k = 0; k <= ROUNDS; k++) {
        if (job.oprit) throw new Error('oprit');
        const pv = pas(job, (k ? 'Verific corectura ' + k : 'Verific codul propus') + ' în simulator…');
        const t = await test(cod, { baza: scop === 'optimizeaza' && baza && !baza.pr.length ? baza.geom : null });
        const fb = [];
        if (t.pr.length) fb.push('Simulatorul a găsit probleme:\n' + t.pr.slice(0, 10).map(x => '- ' + x).join('\n'));
        if (scop === 'optimizeaza' && !t.pr.length) {
          if (t.comp && !t.comp.ok) fb.push('Piesa obținută NU mai e aceeași: ' + t.comp.text + '. Păstrează exact traseele de finisare, cotele și retezarea din programul original.');
          if (baza && t.timp >= tinta * 0.995) fb.push('Programul nu e mai rapid: ' + fmt(t.timp) + ' față de ' + fmt(tinta) + (reglat ? ' (varianta cu regimurile optimizate)' : ' înainte') + '. Caută câștiguri reale (vezi raportul pe scule: unde se pierde timpul).');
        }
        const okAcum = !fb.length;
        const castig = baza ? baza.timp - t.timp : 0;
        if (!t.pr.length && (scop !== 'optimizeaza' || ((!t.comp || t.comp.ok) && castig > 0)) && (!cel || t.timp < cel.t.timp)) cel = { cod, t, auto: false };
        if (okAcum) {
          pv.t = '✔ ' + (k ? 'Corectura ' + k : 'Codul propus') + ': rulează fără alarme · ' + fmt(t.timp) + (scop === 'optimizeaza' && baza ? ' (înainte ' + fmt(baza.timp) + ', −' + Math.round(castig / baza.timp * 100) + '%)' + (t.comp ? ' · ' + t.comp.text : '') : '');
          pv.cls = 'ok'; break;
        }
        ultimaProb = fb.join('\n\n');
        pv.t = '⚠ ' + (k ? 'Corectura ' + k : 'Codul propus') + ': ' + (t.pr[0] || (t.comp && !t.comp.ok ? t.comp.text : 'nu e mai rapid (' + fmt(t.timp) + ')'));
        pv.cls = 'w';
        if (k === ROUNDS) break;
        mesaje.push({ role: 'assistant', content: '```gcode\n' + cod + '```' }, { role: 'user', content: ultimaProb + '\n\nCorectează și dă programul COMPLET într-un bloc ```gcode, precedat de 1–3 rânduri cu ce ai schimbat.' });
        const pc = pas(job, 'Cer corectura ' + (k + 1) + '…');
        r = await creier.cere(mesaje, { sarcina: 'cod', valid: t2 => extrageCod(t2) ? true : 'fără cod', job, modele: b.model && b.model !== 'auto' ? [b.model] : null, eticheta: 'Corectura ' + (k + 1) });
        if (r.error) { pc.t = 'Corectura ' + (k + 1) + ' nu a venit: ' + r.error; pc.cls = 'w'; break; }
        pc.t = 'Corectura ' + (k + 1) + ' de la ' + r.name; pc.cls = 'ok';
        rez.text += '\n\n**Corectura ' + (k + 1) + ' (' + r.name + '):** ' + faraCod(r.text);
        cod = extrageCod(r.text) || cod;
      }
      if (cel) {
        if (cel.auto) { rez.text += '\n\n**Propunerea AI nu a trecut verificarea** (' + scurt(ultimaProb.split('\n')[0], 200) + '). Am păstrat optimizarea automată a regimurilor, verificată.'; pas(job, 'Păstrez optimizarea automată (propunerea AI nu a trecut verificarea).', 'w'); }
        rez.cod = cel.cod; rez.scule = cel.t.scule;
        rez.verificare = { ok: true, pr: [], av: cel.t.av, timp: cel.t.timp, comp: cel.t.comp || null, schimbari: cel.t.schimbari };
        if (scop === 'optimizeaza' && baza) { rez.economie = { inainte: baza.timp, dupa: cel.t.timp, procent: Math.round((baza.timp - cel.t.timp) / baza.timp * 1000) / 10 }; pas(job, '⏱ ' + fmt(baza.timp) + ' → ' + fmt(cel.t.timp) + ' (−' + rez.economie.procent + '%), piesa verificată identică', 'ok'); }
      } else {
        const t = await test(cod);
        if (scop === 'optimizeaza') {
          rez.esec = 'Nu am găsit o variantă mai rapidă care să facă exact aceeași piesă. Programul tău rămâne cel bun; mai jos e ultima încercare a AI-ului, doar ca idee.';
          pas(job, '✖ ' + rez.esec, 'bad');
        } else pas(job, '✖ Codul propus încă are probleme: ' + (t.pr[0] || ultimaProb.slice(0, 160)), 'bad');
        rez.cod = cod; rez.scule = t.scule;
        rez.verificare = { ok: false, pr: t.pr.length ? t.pr : [ultimaProb.split('\n')[0]], av: t.av, timp: t.timp, comp: t.comp || null, schimbari: t.schimbari };
      }
      return termina(job, t0);
    } catch (e) {
      job.eroare = e.message === 'oprit' || e.message === 'AI: oprit' ? 'Oprit.' : e.message;
      job.gata = true; job.ms = Date.now() - t0;
      salveaza(job);
    }
  }
  function termina(job, t0) { job.gata = true; job.ms = Date.now() - t0; job.mesaj = ''; salveaza(job); }
  function salveaza(job) {
    const d = { id: job.id, t: job.t0, ms: job.ms, pasi: job.pasi, eroare: job.eroare || null, rez: job.rez || null };
    try { fs.writeFileSync(path.join(DIR, job.id + '.json'), JSON.stringify(d)); } catch (e) { console.log('cnc-ai: ' + e.message); }
    const r = job.rez || {};
    IDX = [{ id: job.id, t: job.t0, scop: r.scop, tip: r.tip, titlu: scurt(r.cerere || NUME_SCOP[r.scop] || '', 90), ok: !!(r.verificare && r.verificare.ok), eroare: !!job.eroare, economie: r.economie ? r.economie.procent : null }, ...IDX.filter(x => x.id !== job.id)];
    for (const x of IDX.slice(MAX_REZ)) try { fs.unlinkSync(path.join(DIR, x.id + '.json')); } catch { /* deja */ }
    IDX = IDX.slice(0, MAX_REZ);
    try { fs.writeFileSync(FIDX + '.tmp', JSON.stringify(IDX)); fs.renameSync(FIDX + '.tmp', FIDX); } catch { /* nimic */ }
  }
  const vedere = j => ({ id: j.id, gata: j.gata, pasi: j.pasi, mesaj: j.mesaj || (j.sub && j.sub.mesaj) || '', eroare: j.eroare || null, rez: j.gata ? j.rez : null, s: Math.round(((j.gata ? j.ms : Date.now() - j.t0) || 0) / 1000), scop: j.scop });

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/cnc/')) return false;
      const r = route.slice(5), q = url.searchParams;
      if (r === 'ai' && req.method === 'POST') {
        const b = await bodyJson(req);
        if (!SCOP[b.scop]) return json(res, 400, { error: 'scop necunoscut' });
        if ((b.scop === 'genereaza' || b.scop === 'intreaba') && !String(b.cerere || '').trim()) return json(res, 400, { error: 'Scrie ce vrei.' });
        if (['explica', 'verifica', 'optimizeaza'].includes(b.scop) && !String(b.cod || '').trim()) return json(res, 400, { error: 'Editorul e gol.' });
        // o singură lucrare odată pentru același scop (clientul o regăsește)
        const id = crypto.randomBytes(6).toString('hex'), job = { id, t0: Date.now(), pasi: [], gata: false, mesaj: '', scop: b.scop };
        JOBS.set(id, job); for (const [k, j] of JOBS) if (Date.now() - j.t0 > 6 * 3600e3) JOBS.delete(k);
        lucreaza(job, b);
        return json(res, 200, { job: id });
      }
      if (r === 'job') {
        const id = q.get('id') || '', j = JOBS.get(id);
        if (j) return json(res, 200, vedere(j));
        if (idOk(id)) { try { const d = JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'), 'utf8')); return json(res, 200, { id, gata: true, pasi: d.pasi, eroare: d.eroare, rez: d.rez, s: Math.round((d.ms || 0) / 1000) }); } catch { /* nu există */ } }
        return json(res, 404, { error: 'lucrare necunoscută (serverul a repornit în timpul ei) — apasă din nou' });
      }
      if (r === 'opreste' && req.method === 'POST') { const b = await bodyJson(req), j = JOBS.get(String(b.id || '')); if (j) { j.oprit = true; if (j.sub) j.sub.oprit = true; } return json(res, 200, { ok: true }); }
      if (r === 'istoric') return json(res, 200, { lista: IDX });
      if (r === 'sterge' && req.method === 'POST') { const b = await bodyJson(req); if (!idOk(b.id)) return json(res, 400, { error: 'id' }); try { fs.unlinkSync(path.join(DIR, b.id + '.json')); } catch { /* deja */ } IDX = IDX.filter(x => x.id !== b.id); try { fs.writeFileSync(FIDX, JSON.stringify(IDX)); } catch { /* nimic */ } return json(res, 200, { ok: true }); }
      if (r === 'modele') return json(res, 200, { modele: creier.disponibile().map(m => ({ id: m.id, name: m.name })), stat: creier.raport(), ordine: creier.ordine('cod') });
      // verificare rapidă pe server (aceeași ca la AI), ex. pentru programele din Atelier 3D
      if (r === 'simuleaza' && req.method === 'POST') {
        const b = await bodyJson(req);
        try { const t = await sim.testeaza({ cod: scurt(b.cod, 400000), tip: b.masina === 'freza' ? 'freza' : 'strung', scule: b.scule, semif: b.semif, material: b.material, autoScule: true, regimuri: true, maxSec: 40 }); delete t.geom; return json(res, 200, t); }
        catch (e) { return json(res, 500, { error: e.message }); }
      }
      return json(res, 404, { error: 'rută necunoscută' });
    },
  };
};
module.exports.DIALECT = DIALECT;
module.exports.SCULE_LIBERE = SCULE_LIBERE;
