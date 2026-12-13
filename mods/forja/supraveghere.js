'use strict';
// Supravegherea Laboratorului Forja: oprire automată, actualizare cu revenire, alerte (contract §9).
// `lab` = mods/forja/laborator.js; pe lângă funcțiile lui publice, are nevoie de `lab.instalari()` (lista vie)
// și `lab.salveaza()` (vezi nota de integrare din raport). `stateDir` = STATE/forja.
const fs = require('fs');
const path = require('path');

const ORA = 3600 * 1000;
const PRAG_TRAFIC = 2048;                 // octeți primiți în plus între două tick-uri = „folosit”
const ZI30 = 30 * 24 * ORA;
const RE_ID = /^[a-z][a-z0-9-]{1,11}$/;
const RE_SHA = /^[0-9a-f]{7,40}$/i;
const OCUPATE = ['analizez', 'construire', 'pornire', 'testez'];

const err = (cod, text) => Object.assign(new Error(text), { cod });
const clona = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

// „1.2kB / 3.4MB” → octeți primiți (prima jumătate). Docker: kB/MB/GB zecimal, KiB/MiB/GiB binar.
function parseazaRetea(s) {
  const m = /^\s*([\d.,]+)\s*([A-Za-z]*)/.exec(String(s || '').split('/')[0]);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(n)) return 0;
  const u = m[2].toLowerCase();
  const mult = { '': 1, b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776 }[u];
  return Math.round(n * (mult || 1));
}

const deEscape = t => String(t || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');

// Prima intrare din releases.atom → {titlu, link, note}
function primaIntrare(xml) {
  const e = String(xml || '').split('<entry>')[1];
  if (!e) return null;
  const titlu = (/<title[^>]*>([\s\S]*?)<\/title>/.exec(e) || [])[1];
  if (!titlu) return null;
  const link = (/<link[^>]*href="([^"]+)"/.exec(e) || [])[1] || null;
  const cont = (/<content[^>]*>([\s\S]*?)<\/content>/.exec(e) || [])[1] || '';
  const note = deEscape(deEscape(cont).replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);
  return { titlu: deEscape(titlu).trim(), link: link && /^https:\/\/github\.com\//.test(link) ? link : null, note };
}

function repoDin(inst) {
  const c = /^gh:([^/\s]+)\/([^/\s]+)$/.exec(String(inst.cheie || ''));
  if (c) return { o: c[1], r: c[2] };
  const u = inst.sursa && inst.sursa.url;
  const m = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?(?:[?#].*)?$/.exec(String(u || ''));
  return m ? { o: m[1], r: m[2] } : null;
}

const normVers = v => String(v || '').trim().toLowerCase().replace(/^v(?=\d)/, '');

// Schimbă eticheta unei imagini (păstrează numele și registrul; elimină digestul).
function cuEticheta(imagine, eticheta) {
  const fara = String(imagine).replace(/@sha256:[a-f0-9]{64}$/, '');
  const slash = fara.lastIndexOf('/');
  const doua = fara.indexOf(':', slash + 1);
  return (doua < 0 ? fara : fara.slice(0, doua)) + ':' + eticheta;
}
const eticheta = imagine => { const f = String(imagine || '').replace(/@sha256:[a-f0-9]{64}$/, ''); const i = f.indexOf(':', f.lastIndexOf('/') + 1); return i < 0 ? '' : f.slice(i + 1); };

module.exports = ({ lab, db, http, log, notify, stateDir }) => {
  const jurnal = typeof log === 'function' ? log : () => {};
  const fStare = path.join(stateDir, 'supraveghere.json');
  const fAgent = path.join(stateDir, 'agent-evenimente.json');

  // ----- stare proprie (alerte văzute, release-uri notificate, ultimul eveniment al agentului) -----
  let S = { alerte: {}, release: {}, agentT: 0, ultimaVerificare: 0 };
  try { const c = JSON.parse(fs.readFileSync(fStare, 'utf8')); if (c && typeof c === 'object') S = Object.assign(S, c); } catch { /* prima pornire */ }
  const salveazaS = () => {
    try { fs.mkdirSync(stateDir, { recursive: true }); fs.writeFileSync(fStare + '.tmp', JSON.stringify(S)); fs.renameSync(fStare + '.tmp', fStare); }
    catch (e) { jurnal('supraveghere: nu pot salva', e.message); }
  };

  const instalari = () => { if (typeof lab.instalari !== 'function') throw err(500, 'Laboratorul nu expune lab.instalari().'); return lab.instalari(); };
  const salveazaLab = () => { try { if (typeof lab.salveaza === 'function') lab.salveaza(); } catch { /* ignorat */ } };
  const cere = id => {
    if (!RE_ID.test(String(id || ''))) throw err(400, 'Nume de instalare invalid.');
    const i = instalari().find(x => x.id === id);
    if (!i) throw err(404, 'Instalarea nu există.');
    return i;
  };
  const ev = (tip, cheie, text) => { try { db.eveniment(tip, cheie, text); } catch { /* ignorat */ } };
  const spune = (titlu, text, id, eticheta) => {
    try { if (typeof notify === 'function') notify(titlu, text, { kind: 'forja', url: '/#forja=lab', tag: 'forja-' + eticheta + '-' + id }); } catch { /* notificarea nu strică */ }
  };

  // ===== 1. oprire automată =====
  const rxAnterior = {};   // id -> octeți primiți la tick-ul precedent
  async function tick(acum) {
    acum = acum || Date.now();
    let lista;
    try { lista = instalari().filter(i => i.stare === 'ruleaza' && !ocupat.has(i.id)); } catch (e) { jurnal('supraveghere: ' + e.message); return; }
    for (const id of Object.keys(rxAnterior)) if (!instalari().some(i => i.id === id && i.stare === 'ruleaza')) delete rxAnterior[id];
    for (const inst of lista) {
      try {
        const r = await lab.statistici(inst.id);
        const rx = (r.statistici || []).reduce((a, s) => a + parseazaRetea(s.retea), 0);
        const prev = rxAnterior[inst.id];
        rxAnterior[inst.id] = rx;
        if (!inst.ultimaFolosire) inst.ultimaFolosire = acum;
        if (prev !== undefined && rx - prev > PRAG_TRAFIC) { inst.ultimaFolosire = acum; salveazaLab(); }
        const ore = +inst.oprireAutomataOre || 0;
        if (ore > 0 && acum - inst.ultimaFolosire >= ore * ORA) {
          await lab.control(inst.id, 'opreste');
          delete rxAnterior[inst.id];
          const text = inst.id + ' oprit automat: nefolosit de ' + ore + (ore === 1 ? ' oră' : ' ore') + '.';
          ev('oprit', 'lab:' + inst.id, text);
          spune('Forja · oprit automat', text, inst.id, 'oprit');
        }
      } catch (e) { jurnal('supraveghere: tick ' + inst.id + ': ' + e.message); }
    }
  }

  function seteazaOprireAutomata(id, ore) {
    const inst = cere(id);
    const n = Number(ore);
    if (!Number.isInteger(n) || n < 0 || n > 48) throw err(400, 'Orele trebuie să fie un număr întreg între 0 și 48.');
    inst.oprireAutomataOre = n;
    if (!inst.ultimaFolosire) inst.ultimaFolosire = Date.now();
    salveazaLab();
    return { id, oprireAutomataOre: n };
  }

  // ===== 2. actualizare / revenire =====
  const ocupat = new Set();
  const incepe = id => { if (ocupat.has(id)) throw err(409, 'Operația e deja în curs pentru această instalare.'); ocupat.add(id); };

  async function ultimulRelease(repo) {
    const r = await http.get(`https://github.com/${repo.o}/${repo.r}/releases.atom`, { sursa: 'raw', json: false, ttl: 6 * ORA });
    return r && r.status === 200 && typeof r.data === 'string' ? primaIntrare(r.data) : null;
  }

  async function diferente(inst, repo, vechi, nou) {
    const d = { vechi: vechi || null, nou: nou || null, commituri: [], release: null };
    if (repo && vechi && nou && vechi !== nou && RE_SHA.test(vechi) && RE_SHA.test(nou)) {
      try {
        const r = await http.get(`https://api.github.com/repos/${repo.o}/${repo.r}/compare/${vechi}...${nou}`, { sursa: 'github-core', ttl: ORA });
        if (r && r.status === 200 && r.data && Array.isArray(r.data.commits)) {
          d.commituri = r.data.commits.slice(0, 30).map(c => String((c.commit && c.commit.message) || '').split('\n')[0].slice(0, 200));
        }
      } catch { /* fără diferențe */ }
    }
    if (repo) { try { d.release = await ultimulRelease(repo); } catch { /* fără note */ } }
    return d;
  }

  const serviciiPornire = (inst, imagini) => (inst.plan.servicii || []).map(s => {
    const x = { svc: s.svc, ramMB: s.ramMB, cpu: s.cpu, pids: s.pids, env: s.env || {}, volume: s.volume || [] };
    if (imagini && imagini[s.svc]) x.imagine = imagini[s.svc];
    if (s.port) x.port = s.port;
    if (s.publica) x.publica = true;
    if (s.comanda) x.comanda = s.comanda;
    if (s.ca_root) x.ca_root = true;
    if (s.doar_citire !== undefined) x.doar_citire = s.doar_citire;
    return x;
  });

  // Restaurează instantaneul și pornește imaginile versiunii `prev`. Comun revino/revenirea automată.
  async function reia(inst, prev, instantaneu, scrie) {
    if (!prev || !prev.imagini || !Object.keys(prev.imagini).length) throw err(409, 'Nu există o versiune anterioară cu imagini cunoscute.');
    const id = inst.id;
    try { await lab.agent('control', { id, op: 'opreste' }); } catch { /* poate nu rulează */ }
    if (instantaneu) { scrie('Restaurez instantaneul ' + instantaneu + '.'); await lab.restaurare(id, instantaneu); }
    else scrie('Nu am instantaneu; pornesc doar imaginea veche.');
    // planul păstrează referința originală (nume:versiune), nu eticheta locală forja/…; imaginea locală intră doar în `porneste`
    for (const s of inst.plan.servicii || []) if (s.sursa === 'pull' && prev.refs && prev.refs[s.svc]) s.imagine = prev.refs[s.svc];
    if (prev.commit && inst.plan.sursa) inst.plan.sursa.commit = prev.commit;
    if (prev.commit && inst.analiza) inst.analiza.commit = prev.commit;
    scrie('Pornesc versiunea anterioară.');
    const r = await lab.agent('porneste', { id, nivel: inst.nivel || inst.plan.nivel || 'carantina', servicii: serviciiPornire(inst, prev.imagini) });
    inst.stare = 'ruleaza'; inst.eroare = null; inst.port = r.port || null; inst.tunel = r.tunel || null; inst.ultimaFolosire = Date.now();
    salveazaLab();
    return r;
  }

  function progres(inst, etapa) {
    inst.actualizare = Object.assign(inst.actualizare || { jurnal: [] }, { etapa });
    const scrie = t => { for (const l of [].concat(t)) inst.actualizare.jurnal = (inst.actualizare.jurnal || []).concat(String(l).slice(0, 300)).slice(-200); };
    scrie('— ' + etapa);
    salveazaLab();
    return scrie;
  }

  async function actualizeaza(id, versiuneNoua) {
    if (versiuneNoua && typeof versiuneNoua === 'object') versiuneNoua = versiuneNoua.versiuneNoua;
    const inst = cere(id);
    if (OCUPATE.includes(inst.stare)) throw err(409, 'Instalarea e ocupată acum.');
    if (!inst.plan || !inst.plan.servicii) throw err(409, 'Instalarea nu are plan.');
    const vechiVers = clona(inst.versiuni || []);
    const prev = vechiVers[vechiVers.length - 1];
    if (!prev || !prev.imagini) throw err(409, 'Nu cunosc versiunea curentă (nicio instalare reușită).');
    const refsDin = pl => Object.fromEntries(((pl && pl.servicii) || []).filter(x => x.sursa === 'pull' && x.imagine).map(x => [x.svc, x.imagine]));
    if (!prev.refs) prev.refs = refsDin(inst.plan);
    incepe(id);
    inst.actualizare = { etapa: 'instantaneu', jurnal: [], t: Date.now(), ok: null };
    let scrie = progres(inst, 'instantaneu');
    const stareVeche = inst.stare;
    const planVechi = clona(inst.plan), analizaVeche = clona(inst.analiza), riscuriVechi = clona(inst.riscuri);
    const repo = repoDin(inst);
    const t0 = Date.now();
    let snap = null;
    try {
      // (a) instantaneu
      const rs = await lab.instantaneu(id);
      snap = rs && rs.instantaneu;
      if (!snap) throw err(502, 'Instantaneul nu a fost creat; nu actualizez fără copie de siguranță.');
      scrie('Instantaneu: ' + snap);

      // (b) sursa nouă
      let commitNou = null, versiune = null, plan = null;
      const tip = inst.sursa && inst.sursa.tip;
      if (tip === 'git') {
        scrie = progres(inst, 'analiză și construire');
        await lab.analiza(id, inst.sursa);
        commitNou = inst.analiza && inst.analiza.commit;
        plan = clona(planVechi);                           // păstrăm planul ales de utilizator
        if (plan.sursa) plan.sursa.commit = commitNou || plan.sursa.commit;
        inst.plan = plan;
      } else {
        scrie = progres(inst, 'descărcare');
        versiune = versiuneNoua ? String(versiuneNoua).trim() : null;
        if (!versiune && repo) { const r = await ultimulRelease(repo); versiune = r && r.titlu.split(/\s+/)[0]; }
        if (!versiune) throw err(400, 'Nu știu ce versiune să descarc: dă „versiuneNoua”.');
        // „versiuneNoua” e de obicei doar eticheta (1.2.3); poate fi și o imagine întreagă cu versiune (nume:1.2.3), doar pentru un singur serviciu
        const imagineIntreaga = /^[a-z0-9]+([._/-][a-z0-9]+)*:[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(versiune) && !/:latest$/i.test(versiune);
        if (!imagineIntreaga && !/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(versiune)) throw err(400, 'Versiune invalidă.');
        plan = clona(planVechi);
        let schimbat = 0;
        const dePull = plan.servicii.filter(x => x.sursa === 'pull' && x.imagine);
        if (imagineIntreaga && dePull.length !== 1) throw err(400, 'O imagine întreagă se poate schimba doar când instalarea are un singur serviciu descărcat.');
        for (const s of plan.servicii) if (s.sursa === 'pull' && s.imagine) { s.imagine = imagineIntreaga ? versiune : cuEticheta(s.imagine, versiune); schimbat++; }
        if (!schimbat) throw err(409, 'Instalarea nu are imagini de descărcat.');
        inst.plan = plan;
      }

      // (c)+(d) pornire cu planul păstrat și fișa de test (logica laboratorului)
      scrie = progres(inst, 'pornire și test');
      let fisa = null, eroare = null;
      try { fisa = await lab.aproba(id, plan, { laJurnal: l => scrie(l) }); } catch (e) { eroare = e.message; }
      const nou = (inst.versiuni || [])[(inst.versiuni || []).length - 1];
      const aAdaugat = !!nou && nou.t >= t0 && !vechiVers.some(v => v.t === nou.t);

      if (eroare || !fisa || !fisa.trecut) {
        // (e) revenire automată
        const motiv = eroare || (inst.eroare || 'fișa de test a picat');
        scrie = progres(inst, 'revenire');
        scrie('Actualizarea a picat: ' + motiv);
        inst.plan = planVechi; if (analizaVeche !== undefined) inst.analiza = analizaVeche; if (riscuriVechi !== undefined) inst.riscuri = riscuriVechi;
        inst.versiuni = vechiVers;
        let revenit = false;
        try { await reia(inst, prev, snap, scrie); revenit = true; } catch (e) { scrie('Revenirea a eșuat: ' + e.message); inst.stare = 'picat'; inst.eroare = 'Actualizare picată și revenire eșuată: ' + e.message; }
        inst.actualizare.etapa = 'gata'; inst.actualizare.ok = false; inst.actualizare.revenit = revenit;
        const text = id + ': actualizarea a picat (' + String(motiv).slice(0, 160) + ')' + (revenit ? '; am revenit la versiunea anterioară.' : '; revenirea a eșuat!');
        ev('revenit', 'lab:' + id, text);
        spune('Forja · actualizare picată', text, id, 'actualizare');
        salveazaLab();
        return { ok: false, revenit, motiv };
      }

      // (f) salvăm versiunea și diferențele
      scrie = progres(inst, 'diferențe');
      const dif = await diferente(inst, repo, prev.commit || (planVechi.sursa && planVechi.sursa.commit), commitNou);
      const intrare = Object.assign({}, aAdaugat ? nou : { t: Date.now(), imagini: {} }, {
        imagine: Object.values((aAdaugat && nou.imagini) || {}).filter(Boolean)[0] || '',
        t: aAdaugat ? nou.t : Date.now(), instantaneu: snap, refs: refsDin(plan),
        fisa: { t: fisa.t, trecut: true, ramMB: fisa.ramMB, pornireMs: fisa.pornireMs }, commit: commitNou || null, diferente: dif
      });
      if (versiune) intrare.versiune = versiune;
      else if (dif.release) intrare.versiune = dif.release.titlu;
      inst.versiuni = vechiVers.concat([intrare]).slice(-5);
      inst.actualizare.etapa = 'gata'; inst.actualizare.ok = true;
      const text = id + ' actualizat' + (versiune ? ' la ' + versiune : commitNou ? ' la ' + String(commitNou).slice(0, 7) : '') + '.';
      ev('actualizat', 'lab:' + id, text);
      spune('Forja · actualizat', text, id, 'actualizare');
      if (dif.release) { S.release[id] = Object.assign(S.release[id] || {}, { baza: dif.release.titlu }); salveazaS(); }
      salveazaLab();
      return { ok: true, versiune: intrare, diferente: dif };
    } catch (e) {
      // eșec înainte de pornire (instantaneu, analiză, validare): instalarea veche nu a fost atinsă
      if (inst.actualizare.etapa !== 'gata') {
        inst.plan = planVechi; if (analizaVeche !== undefined) inst.analiza = analizaVeche; if (riscuriVechi !== undefined) inst.riscuri = riscuriVechi;
        inst.stare = stareVeche; inst.eroare = null;
        inst.actualizare.etapa = 'gata'; inst.actualizare.ok = false; inst.actualizare.eroare = e.message;
        inst.actualizare.jurnal = (inst.actualizare.jurnal || []).concat('Actualizare oprită: ' + e.message).slice(-200);
        salveazaLab();
      }
      throw e;
    } finally { ocupat.delete(id); }
  }

  // Revenire manuală: versiunea curentă (ultima) se anulează și se pornește cea dinainte, cu instantaneul luat înaintea ei.
  async function revino(id) {
    const inst = cere(id);
    if (OCUPATE.includes(inst.stare)) throw err(409, 'Instalarea e ocupată acum.');
    const v = inst.versiuni || [];
    if (v.length < 2) throw err(409, 'Nu există o versiune anterioară la care să revin.');
    const curenta = v[v.length - 1], prev = v[v.length - 2];
    incepe(id);
    inst.actualizare = { etapa: 'revenire', jurnal: [], t: Date.now(), ok: null };
    const scrie = progres(inst, 'revenire');
    try {
      await reia(inst, prev, curenta.instantaneu || null, scrie);
      inst.versiuni = v.slice(0, -1);
      inst.actualizare.etapa = 'gata'; inst.actualizare.ok = true; inst.actualizare.revenit = true;
      ev('revenit', 'lab:' + id, id + ': am revenit manual la versiunea anterioară.');
      salveazaLab();
      return { ok: true, versiune: prev, instantaneu: curenta.instantaneu || null, anulata: curenta };
    } catch (e) {
      inst.actualizare.etapa = 'gata'; inst.actualizare.ok = false; inst.actualizare.eroare = e.message;
      salveazaLab();
      throw e;
    } finally { ocupat.delete(id); }
  }

  // ===== 3. alerte =====
  async function verificaAlerte() {
    let lista = [];
    try { lista = instalari(); } catch (e) { jurnal('supraveghere: ' + e.message); }
    const acum = Date.now();
    for (const inst of lista) {
      const repo = repoDin(inst);
      if (!repo) continue;
      const id = inst.id;
      // (a) avertizări de securitate
      try {
        const r = await http.get(`https://api.github.com/repos/${repo.o}/${repo.r}/security-advisories?state=published&per_page=10`, { sursa: 'github-core', ttl: 6 * ORA });
        if (r && r.status === 200 && Array.isArray(r.data)) {
          const st = S.alerte[id] || (S.alerte[id] = { vazute: [], init: false });
          const prima = !st.init;
          for (const a of r.data) {
            const cheie = String(a.ghsa_id || a.cve_id || a.html_url || a.summary || '');
            if (!cheie || st.vazute.includes(cheie)) continue;
            st.vazute.push(cheie);
            const pub = Date.parse(a.published_at) || 0;
            if (prima && acum - pub > ZI30) continue;   // la prima verificare nu răsunăm istoria veche
            const text = id + ': ' + String(a.summary || cheie).slice(0, 160) + (a.severity ? ' (' + a.severity + ')' : '');
            ev('alerta', 'lab:' + id, text);
            spune('Forja · alertă de securitate', text, id, 'alerta-' + cheie.slice(0, 30));
          }
          st.init = true; st.vazute = st.vazute.slice(-100);
        }
      } catch (e) { jurnal('supraveghere: avertizări ' + id + ': ' + e.message); }
      // (b) versiune nouă
      try {
        const e0 = await ultimulRelease(repo);
        if (e0) {
          const st = S.release[id] || (S.release[id] = {});
          const instalat = inst.versiuneInstalata || st.baza;
          const tagInstalat = (inst.plan && inst.plan.servicii || []).map(s => eticheta(s.imagine)).filter(Boolean);
          const aceeasi = v => normVers(v) === normVers(e0.titlu) || normVers(v) === normVers(e0.titlu.split(/\s+/)[0]);
          if (!instalat && !tagInstalat.length) { st.baza = e0.titlu; }                   // prima vedere = starea de referință
          else if (!(instalat && aceeasi(instalat)) && !tagInstalat.some(aceeasi) && st.notificat !== e0.titlu) {
            st.notificat = e0.titlu;
            const text = id + ': versiune nouă ' + e0.titlu + (instalat ? ' (instalat: ' + instalat + ')' : '');
            ev('release', 'lab:' + id, text);
            spune('Forja · versiune nouă', text, id, 'release');
          }
        }
      } catch (e) { jurnal('supraveghere: release ' + id + ': ' + e.message); }
    }
    // (c) evenimentele agentului
    try {
      const lst = JSON.parse(fs.readFileSync(fAgent, 'utf8'));
      if (Array.isArray(lst)) {
        let maxT = S.agentT;
        for (const x of lst.filter(x => x && x.t > S.agentT).sort((a, b) => a.t - b.t)) {
          maxT = Math.max(maxT, x.t);
          if (x.tip === 'cadere') spune('Forja · container căzut', String(x.id || '') + ' — ' + String(x.text || ''), x.id || 'x', 'cadere-' + x.t);
          else if (x.tip === 'disc') spune('Forja · peste limită', String(x.id || '') + ' — ' + String(x.text || ''), x.id || 'x', 'disc-' + x.t);
        }
        S.agentT = maxT;
      }
    } catch { /* fără fișier */ }
    S.ultimaVerificare = acum;
    salveazaS();
  }

  function alerte() {
    let ag = [];
    try { const l = JSON.parse(fs.readFileSync(fAgent, 'utf8')); if (Array.isArray(l)) ag = l.map(x => ({ t: x.t, tip: x.tip, cheie: 'agent:' + (x.id || ''), text: x.text, agent: true })); } catch { /* fără fișier */ }
    const dbe = (Array.isArray(db.evenimente) ? db.evenimente : []).slice(-60);
    return dbe.concat(ag).sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-30).reverse();
  }

  function stare() {
    let lista = [];
    try { lista = instalari(); } catch { /* fără lab */ }
    return {
      ultimaVerificareAlerte: S.ultimaVerificare || null, ocupate: [...ocupat],
      instalari: lista.map(i => ({ id: i.id, oprireAutomataOre: i.oprireAutomataOre || 0, ultimaFolosire: i.ultimaFolosire || null, versiuni: (i.versiuni || []).length, actualizare: i.actualizare ? { etapa: i.actualizare.etapa, ok: i.actualizare.ok } : null }))
    };
  }

  // ===== 4. rute =====
  const RUTE = ['/forja/lab/actualizeaza', '/forja/lab/revino', '/forja/lab/oprire-automata', '/forja/lab/versiuni', '/forja/alerte'];
  function rute(route, url, req, res, json, bodyJson, eAdmin) {
    route = String(route || '').replace(/(.)\/+$/, '$1');
    if (!RUTE.includes(route)) return false;           // SINCRON: altfel dispecerul crede că a tratat ruta
    return (async () => {
      const admin = typeof eAdmin === 'function' ? eAdmin() : eAdmin;
      try {
        const get = req.method === 'GET';
        if (route === '/forja/alerte' && get) { json(res, 200, { evenimente: alerte() }); return true; }
        if (route === '/forja/lab/versiuni' && get) {
          const q = url && url.searchParams ? url.searchParams : new URLSearchParams(String(url || '').split('?')[1] || '');
          const i = cere(q.get('id'));
          const v = (i.versiuni || []).map(x => { const { diferente: _d, ...rest } = x; return rest; });
          const ultima = (i.versiuni || []).slice().reverse().find(x => x.diferente);
          json(res, 200, { versiuni: v, diferente: ultima ? ultima.diferente : null, actualizare: i.actualizare || null });
          return true;
        }
        if (req.method !== 'POST') { json(res, 404, { eroare: 'Rută necunoscută.' }); return true; }
        if (!admin) { json(res, 403, { eroare: 'Doar administratorul poate folosi Laboratorul.' }); return true; }
        const b = (await bodyJson(req)) || {};
        if (route === '/forja/lab/actualizeaza') {
          const i = cere(b.id);
          if (OCUPATE.includes(i.stare) || ocupat.has(i.id)) throw err(409, 'Instalarea e ocupată acum.');
          actualizeaza(b.id, b.versiuneNoua).catch(e => jurnal('supraveghere: actualizare ' + b.id + ': ' + e.message));
          json(res, 202, { ok: true, id: b.id }); return true;
        }
        if (route === '/forja/lab/revino') {
          const i = cere(b.id);
          if (OCUPATE.includes(i.stare) || ocupat.has(i.id)) throw err(409, 'Instalarea e ocupată acum.');
          if ((i.versiuni || []).length < 2) throw err(409, 'Nu există o versiune anterioară la care să revin.');
          revino(b.id).catch(e => jurnal('supraveghere: revenire ' + b.id + ': ' + e.message));
          json(res, 202, { ok: true, id: b.id }); return true;
        }
        if (route === '/forja/lab/oprire-automata') { json(res, 200, Object.assign({ ok: true }, seteazaOprireAutomata(b.id, b.ore))); return true; }
        json(res, 404, { eroare: 'Rută necunoscută.' }); return true;
      } catch (e) {
        json(res, Number.isInteger(e.cod) ? e.cod : 500, { eroare: e.message }); return true;
      }
    })();
  }

  return { tick, actualizeaza, revino, seteazaOprireAutomata, verificaAlerte, stare, rute, _intern: { parseazaRetea, primaIntrare, cuEticheta, repoDin } };
};
