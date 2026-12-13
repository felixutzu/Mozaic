'use strict';
// Forja: descoperire de proiecte (GitHub, trending, Show HN, lobste.rs, Hugging Face, Docker Hub,
// awesome-selfhosted), istoric de stele, Nota Forja. Contract: docs/forja/contract.md §5 și §6.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { CATEGORII, clasifica } = require('./forja/categorii');
const nota = require('./forja/nota');

const MIN = 60e3, ORA = 3600e3, ZI = 86400e3;
const COLECTARE_RAPIDA = 45 * MIN, TRENDING = 3 * ORA, ZILNIC = 24 * ORA;
const PRIMA_GOALA = 60e3, PRIMA_NORMALA = 5 * MIN;

module.exports = ctx => {
  const { bus, STATE, json, bodyJson } = ctx;
  const dir = path.join(STATE, 'forja');
  const log = (...a) => { try { console.log('[forja]', ...a); } catch { /* fără log */ } };

  // ---------- legături ----------
  const categoriiImplicite = Object.entries(CATEGORII).map(([id, nume]) => ({ id, nume }));
  const db = require('./forja/db')(STATE, { categoriiImplicite });
  const http = require('./forja/http')(STATE);
  const github = require('./forja/surse/github')({ http, db, log, stateDir: STATE });
  const comunitate = require('./forja/surse/comunitate')({ http, db, log });
  const hub = require('./forja/surse/hub')({ http, db, log, stateDir: STATE });
  const ai = require('./forja/ai')({ bus, db, log, stateDir: dir });
  const vitrina = require('./forja/vitrina')({ db, http, log, stateDir: dir });
  const idei = require('./forja/idei')({ db, bus: ctx.bus, log, stateDir: STATE });
  const lab = require('./forja/laborator')({ bus: ctx.bus, log, stateDir: dir, notify: ctx.notify });
  const riscAi = require('./forja/risc-ai')({ bus: ctx.bus, log });
  lab.riscAi = riscAi;
  const sup = require('./forja/supraveghere')({ lab, db, http, log, notify: ctx.notify, stateDir: dir });
  // Expus pentru alte module (ex. atelier3d): aceeași instanță, nu un al doilea require.
  ctx.bus.forja = { lab, sup };

  // Captura Chromium a unui serviciu din Laborator: DOAR http://172.17.0.1:<18100-18999>/ (tunelul nostru).
  // E separată de captura din Vitrină, care refuză adresele private.
  const dirCapturi = path.join(dir, 'capturi');
  const RE_CAPTURA_LAB = /^http:\/\/172\.17\.0\.1:(18[1-9]\d\d)\/$/;
  let coadaLab = Promise.resolve();
  function capturaLab(adresa) {
    const m = RE_CAPTURA_LAB.exec(String(adresa || ''));
    if (!m) return Promise.resolve(null);
    const job = coadaLab.then(() => facCapturaLab(m[1], adresa), () => facCapturaLab(m[1], adresa));
    coadaLab = job.catch(() => {});
    return job;
  }
  async function facCapturaLab(port, adresa) {
    fs.mkdirSync(dirCapturi, { recursive: true });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-lab-'));
    const fis = path.join(tmp, 'c.png');
    try {
      await new Promise(ok => {
        execFile(process.env.CHROME || '/usr/bin/chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
          '--user-data-dir=' + path.join(tmp, 'profil'), '--screenshot=' + fis, '--window-size=1000,700', '--virtual-time-budget=6000', adresa],
        { timeout: 30000, killSignal: 'SIGKILL', env: { ...process.env, HOME: tmp }, stdio: 'ignore', maxBuffer: 1 << 20 }, e => {
          if (e) log('captură laborator eșuată (' + (e.killed ? 'timeout' : String(e.message).split('\n')[0]) + ')');
          ok();
        });
      });
      const buf = fs.existsSync(fis) ? fs.readFileSync(fis) : null;
      if (!buf || buf.length < 1500) return null;
      const nume = 'lab-' + port + '-' + Date.now() + '.png';
      fs.writeFileSync(path.join(dirCapturi, nume), buf);
      // păstrăm cel mult 40 de capturi de laborator
      try {
        const vechi = fs.readdirSync(dirCapturi).filter(f => f.startsWith('lab-')).sort();
        for (const f of vechi.slice(0, Math.max(0, vechi.length - 40))) fs.unlinkSync(path.join(dirCapturi, f));
      } catch { /* curățarea nu strică */ }
      return '/api/forja/lab/captura?f=' + nume;
    } catch (e) { log('captură laborator:', e.message); return null; }
    finally { fs.rm(tmp, { recursive: true, force: true }, () => {}); }
  }
  lab.capturaFn = capturaLab;

  // Curățare cache HTTP (/state/forja/cache): > 14 zile se șterg; peste 100 MB se șterg cele mai vechi.
  function curataCache() {
    try {
      const d = path.join(STATE, 'forja', 'cache');
      const f = fs.readdirSync(d).map(n => { try { const s = fs.statSync(path.join(d, n)); return s.isFile() ? { n, t: s.mtimeMs, z: s.size } : null; } catch { return null; } }).filter(Boolean);
      f.sort((a, b) => a.t - b.t);
      let tot = f.reduce((s, x) => s + x.z, 0), sters = 0;
      for (const x of f) {
        if (Date.now() - x.t > 14 * ZI || tot > 100e6) { try { fs.unlinkSync(path.join(d, x.n)); tot -= x.z; sters++; } catch { /* nimic */ } }
        else break;
      }
      if (sters) log(`curățare cache: ${sters} fișiere șterse, rămase ${Math.round(tot / 1e6)} MB`);
    } catch (e) { log('curățare cache:', e.message); }
  }
  setTimeout(curataCache, 30e3).unref?.();
  setInterval(curataCache, 6 * ORA).unref?.();

  // Supravegherea: oprire automată la 5 minute, alerte (versiuni noi, avertizări, agent) la 6 ore.
  setInterval(() => { sup.tick().catch(e => log('supraveghere tick:', e.message)); }, 5 * MIN).unref?.();
  setTimeout(() => {
    sup.verificaAlerte().catch(e => log('alerte:', e.message));
    setInterval(() => { sup.verificaAlerte().catch(e => log('alerte:', e.message)); }, 6 * ORA).unref?.();
  }, 10 * MIN).unref?.();

  // curățare unică: proiectele Docker Hub slabe (0 stele și < 50000 descărcări) adăugate înainte de filtru
  {
    let sterse = 0;
    for (const [k, p] of Object.entries(db.proiecte)) {
      if (k.startsWith('dh:') && !((p.stele || 0) >= 5 || (p.pulls || 0) >= 50000)) { delete db.proiecte[k]; sterse++; }
    }
    if (sterse) { log(`curățare Docker Hub: ${sterse} proiecte slabe șterse`); db.salveaza(); }
  }

  // ---------- starea cronometrelor (păstrată pe disc ca să nu repetăm colectări după repornire) ----------
  const fStare = path.join(dir, 'stare.json');
  let S = { rapid: 0, trending: 0, zilnic: 0, ziStele: '', ultimaColectare: 0 };
  try { Object.assign(S, JSON.parse(fs.readFileSync(fStare, 'utf8'))); } catch { /* prima pornire */ }
  const salveazaStare = () => {
    try { fs.writeFileSync(fStare + '.tmp', JSON.stringify(S)); fs.renameSync(fStare + '.tmp', fStare); }
    catch (e) { log('stare nesalvată:', e.message); }
  };

  let ruleaza = false, ultimManual = 0, ultimGasit = 0;

  // ---------- note ----------
  function calc(p) {
    try { p.nota = nota.calculeaza(p, db.seriaStele(p.cheie), db.pref); } catch (e) { log('notă eșuată pentru', p.cheie, e.message); }
    return p.nota;
  }
  // Recalcul în bucăți, ca bucla de evenimente să rămână liberă.
  function recalcul(chei) {
    return new Promise(ok => {
      const lista = chei || Object.keys(db.proiecte);
      let i = 0;
      const pas = () => {
        const sf = Math.min(lista.length, i + 150);
        for (; i < sf; i++) { const p = db.proiecte[lista[i]]; if (p) calc(p); }
        if (i < lista.length) setImmediate(pas); else { db.programeaza(); ok(); }
      };
      setImmediate(pas);
    });
  }
  let tRecalcul = null;
  function recalculTotMaTarziu(ms = 20000) {
    if (tRecalcul) clearTimeout(tRecalcul);
    tRecalcul = setTimeout(() => { tRecalcul = null; recalcul().catch(e => log('recalcul:', e.message)); }, ms);
    tRecalcul.unref?.();
  }

  // ---------- prelucrarea proiectelor găsite ----------
  function proceseaza(lista) {
    const atinse = new Set(), noi = [];
    for (const parte of lista || []) {
      if (!parte || !parte.cheie) continue;
      try {
        const vechi = db.proiecte[parte.cheie];
        const p = { ...parte };
        if (!vechi || !(vechi.categorii || []).length) {
          const c = clasifica({ ...(vechi || {}), ...p });
          if (c.categorii.length) p.categorii = c.categorii; else delete p.categorii;
        } else delete p.categorii;
        if (!vechi) p.gasit = ultimGasit = Math.max(ultimGasit + 1, Date.now());
        const r = db.upsert(p);
        if (typeof p.stele === 'number' && p.stele >= 0) db.punctStele(p.cheie, p.stele);
        atinse.add(p.cheie);
        if (r.nou) noi.push(p.cheie);
      } catch (e) { log('proiect sărit', parte.cheie, e.message); }
    }
    return { atinse: [...atinse], noi };
  }

  function notifica(noi) {
    const prag = +db.pref.praguri?.notificare || 75, urm = new Set(db.pref.urmarite?.categorii || []);
    if (!urm.size) return;
    let n = 0;
    for (const k of noi) {
      if (n >= 3) break;
      const p = db.proiecte[k];
      const cat = p && (p.categorii || []).find(c => urm.has(c));
      if (!p || !cat || !p.nota || p.nota.total < prag) continue;
      const nc = (db.pref.categorii.find(c => c.id === cat) || {}).nume || CATEGORII[cat] || cat;
      try {
        ctx.notify('Forja', `${p.nume} · nota ${p.nota.total} · ${nc}`, { kind: 'forja', url: '/#forja=' + encodeURIComponent(k), tag: 'forja-' + k });
        n++;
      } catch (e) { log('notificare eșuată:', e.message); }
    }
  }

  function ceruRezumate(max = 100) {
    const l = Object.values(db.proiecte).filter(p => !p.rezumat).sort((a, b) => (b.nota?.total || 0) - (a.nota?.total || 0)).slice(0, max);
    for (const p of l) { try { ai.cere(p); } catch (e) { log('ai.cere:', e.message); } }
  }

  // ---------- analiza adâncă ----------
  const inCurs = new Map();
  const detaliiVechi = p => !p.detalii || Date.now() - (p.detalii.t || 0) > 7 * ZI;
  async function analizaAdanca(cheie) {
    const p = db.proiecte[cheie];
    if (!p || !cheie.startsWith('gh:')) return false;
    if (inCurs.has(cheie)) return inCurs.get(cheie);
    const pr = (async () => {
      try {
        const r = await github.detalii(p);
        if (!r) return false;
        db.upsert({ cheie, ...r });
        const x = db.proiecte[cheie];
        calc(x);
        if (!x.rezumat) ai.cere(x);
        db.programeaza();
        return true;
      } catch (e) { log('detalii', cheie, e.message); return false; }
      finally { setTimeout(() => inCurs.delete(cheie), 10 * MIN).unref?.(); }
    })();
    inCurs.set(cheie, pr);
    return pr;
  }
  // Analiza adâncă continuă: cele mai bune proiecte gh: fără detalii (sau cu detalii > 7 zile), după notă,
  // cât timp bugetul github-core are peste `prag` cereri. Cele care n-au dat nimic se reîncearcă abia peste 6 ore.
  const esuate = new Map();
  async function detaliiTop(n, prag = 2) {
    const acum = Date.now();
    const l = Object.values(db.proiecte).filter(p => p.cheie.startsWith('gh:') && detaliiVechi(p) && !inCurs.has(p.cheie) && !(acum - (esuate.get(p.cheie) || 0) < 6 * ORA))
      .sort((a, b) => (b.nota?.total || 0) - (a.nota?.total || 0)).slice(0, n);
    let f = 0;
    for (const p of l) {
      if (http.buget('github-core').ramase <= prag) { log('detalii: bugetul github-core e aproape epuizat, continui la următoarea colectare'); break; }
      if (await analizaAdanca(p.cheie)) f++; else esuate.set(p.cheie, Date.now());
    }
    return f;
  }

  // ---------- pasul zilnic: punct de stele + detalii ----------
  const dormi = ms => new Promise(r => { const t = setTimeout(r, ms); t.unref?.(); });
  async function pasZilnic() {
    const urm = db.pref.urmarite?.repo || [];
    const top = Object.values(db.proiecte).filter(p => p.cheie.startsWith('gh:'))
      .sort((a, b) => (b.nota?.total || 0) - (a.nota?.total || 0)).slice(0, 300).map(p => p.cheie);
    const chei = [...new Set([...urm, ...top])].filter(k => k.startsWith('gh:'));
    let gata = 0;
    // reluabil: progresul (ziua + poziția) stă în stare.json; la repornire continuă de unde a rămas
    const azi = db.ziuaLocala();
    let start = S.stelePas && S.stelePas.zi === azi ? Math.min(+S.stelePas.i || 0, chei.length) : 0;
    if (start) log('stele: reiau de la', start, 'din', chei.length);
    for (let i = start; i < chei.length; i += 48) {
      if (http.buget('github-search').ramase < 6) { await dormi(65e3); }
      const rez = await github.reimprospateazaStele(chei.slice(i, i + 48));
      for (const [k, n] of Object.entries(rez)) {
        const p = db.proiecte[k]; if (!p) continue;
        p.stele = n; db.punctStele(k, n); gata++;
      }
      S.stelePas = { zi: azi, i: i + 48 };
      salveazaStare(); db.programeaza();
    }
    log('stele reîmprospătate:', gata, 'din', chei.length);
    S.ziStele = azi;
    delete S.stelePas;
    salveazaStare();
    await detaliiTop(25);
    await recalcul();
  }
  const oraLocala = () => +new Date().toLocaleString('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hour12: false });

  // ---------- colectarea ----------
  async function sursa(nume, f) {
    try {
      const l = await f();
      log(`sursa ${nume}: ${(l || []).length} proiecte`);
      return l || [];
    } catch (e) { log(`sursa ${nume} a eșuat:`, e && e.message); return []; }
  }

  async function colecteaza(motiv) {
    if (ruleaza) return false;
    ruleaza = true;
    const t0 = Date.now();
    try {
      const acum = Date.now();
      const rapid = acum - S.rapid >= COLECTARE_RAPIDA - 60e3;
      const trend = acum - S.trending >= TRENDING - 60e3;
      const zilnic = acum - S.zilnic >= ZILNIC - 60e3;
      log('colectare pornită (' + motiv + ')', { rapid, trend, zilnic, proiecte: Object.keys(db.proiecte).length });
      const lista = [];
      if (rapid || motiv === 'manual') {
        lista.push(...await sursa('github-search', () => github.colecteaza()));
        lista.push(...await sursa('comunitate', () => comunitate.colecteaza()));
        lista.push(...await sursa('hugging-face', () => hub.hf()));
        S.rapid = Date.now();
      }
      if (trend) {
        lista.push(...await sursa('trending-zi', () => github.trending('daily')));
        lista.push(...await sursa('trending-saptamana', () => github.trending('weekly')));
        S.trending = Date.now();
      }
      if (zilnic) {
        lista.push(...await sursa('docker-hub', () => hub.dockerHub()));
        lista.push(...await sursa('awesome-selfhosted', () => hub.awesome()));
        S.zilnic = Date.now();
      }
      const { atinse, noi } = proceseaza(lista);
      await recalcul(atinse);
      for (const k of noi) { const p = db.proiecte[k]; if (p?.nota && p.nota.total >= 60) db.eveniment('nou', k, `${p.nume} · nota ${p.nota.total}`); }
      notifica(noi);
      ceruRezumate();
      S.ultimaColectare = Date.now();
      salveazaStare();
      if (S.ziStele !== db.ziuaLocala() && oraLocala() >= 3) {
        try { await pasZilnic(); } catch (e) { log('pasul zilnic a eșuat:', e.message); }
      }
      if (rapid || motiv === 'manual') {
        try { await detaliiTop(6, 15); await recalcul(); } catch (e) { log('detalii:', e.message); }
      }
      salveazaStare();
      db.salveaza();
      try { if (idei.programeaza(Date.now())) idei.genereaza({ motiv: 'săptămânal' }); } catch (e) { log('idei săptămânal:', e.message); }
      const total = Object.keys(db.proiecte).length;
      log(`colectare gata în ${Math.round((Date.now() - t0) / 1000)} s: ${atinse.length} atinse, ${noi.length} noi, ${total} în total`);
      log('bugete:', JSON.stringify(http.stare()));
      return true;
    } catch (e) {
      log('colectare eșuată:', e && e.stack || e);
      return false;
    } finally { ruleaza = false; }
  }

  // ---------- cronometre (§6) ----------
  // după repornire: 90 s dacă ultima colectare rapidă e mai veche de 45 min, altfel la momentul cuvenit
  const PRIMA_DUPA_REPORNIRE = 90e3;
  const prima = !Object.keys(db.proiecte).length ? PRIMA_GOALA
    : (Date.now() - S.rapid > COLECTARE_RAPIDA ? PRIMA_DUPA_REPORNIRE : Math.max(PRIMA_DUPA_REPORNIRE, S.rapid + COLECTARE_RAPIDA - Date.now()));
  setTimeout(() => {
    colecteaza('pornire');
    setInterval(() => {
      const acum = Date.now();
      if (acum - S.rapid >= COLECTARE_RAPIDA || acum - S.trending >= TRENDING || acum - S.zilnic >= ZILNIC) colecteaza('cronometru');
    }, 5 * MIN).unref?.();
  }, prima).unref?.();
  log(`pornit: ${Object.keys(db.proiecte).length} proiecte, prima colectare în ${Math.round(prima / 1000)} s`);
  // note proaspete pentru ce e deja pe disc (formula sau preferințele s-ar fi putut schimba)
  setTimeout(() => recalcul().catch(() => {}), 5000).unref?.();

  // ---------- răspunsuri ----------
  const eroare = (res, cod, text) => json(res, cod, { error: text, eroare: text });
  const reactieDe = k => db.pref.reactii?.[k] || null;

  function scurt(p) {
    const serie = db.seriaStele(p.cheie);
    const n = p.nota || { total: 0, componente: {}, lipsa: [] };
    const comp = {};
    for (const [c, x] of Object.entries(n.componente || {})) comp[c] = { v: x.v };
    return {
      cheie: p.cheie, nume: p.nume, owner: p.owner, url: p.url, descriere: p.descriere, rezumat: p.rezumat || null,
      limbaj: p.limbaj || null, licenta: p.licenta || null, stele: p.stele || 0, categorii: p.categorii || [],
      nota: { total: n.total, componente: comp, lipsa: n.lipsa || [] },
      gasit: p.gasit, imagine: p.imagine || null, vitrina: !!p.vitrina, reactie: reactieDe(p.cheie),
      v7: nota.v7(serie, p), serie: serie.slice(-14), hn: p.hn ? { puncte: p.hn.puncte, comentarii: p.hn.comentarii } : null, pulls: p.pulls || null
    };
  }
  const limita = (url, implicit = 50) => Math.max(1, Math.min(200, +url.searchParams.get('limit') || implicit));

  let fierbinteCache = { t: 0, p: null };
  function fierbinte() {
    if (Date.now() - fierbinteCache.t < 60e3) return fierbinteCache.p;
    let best = null, bv = -1;
    for (const p of Object.values(db.proiecte)) {
      if (!p.nota) continue;
      const v = (p.nota.componente?.impuls?.v || 0) * 1000 + p.nota.total;
      if (v > bv) { bv = v; best = p; }
    }
    fierbinteCache = { t: Date.now(), p: best };
    return best;
  }

  function evenimenteRecente() {
    let ag = [];
    try { const l = JSON.parse(fs.readFileSync(path.join(dir, 'agent-evenimente.json'), 'utf8')); if (Array.isArray(l)) ag = l.map(x => ({ t: x.t, tip: x.tip, cheie: 'agent:' + (x.id || ''), text: x.text, agent: true })); } catch { /* fără fișier */ }
    return (Array.isArray(db.evenimente) ? db.evenimente.slice(-20) : []).concat(ag.slice(-20)).sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-20);
  }

  function stare() {
    const citite = db.pref.citite || 0;
    let noi = 0;
    for (const p of Object.values(db.proiecte)) if ((p.gasit || 0) > citite) noi++;
    const f = fierbinte();
    return {
      proiecte: Object.keys(db.proiecte).length, noi, fierbinte: f ? scurt(f) : null,
      serie: f ? db.seriaStele(f.cheie).slice(-30) : [],
      laborator: lab.rezumat(), evenimente: evenimenteRecente(), surse: http.stare(), ai: ai.stare(),
      ultimaColectare: S.ultimaColectare, colectare: ruleaza, citite
    };
  }

  function noutati(url) {
    const q = url.searchParams, de = +q.get('de') || Infinity, cat = q.get('cat'), txt = (q.get('q') || '').toLowerCase().trim();
    const toate = q.get('toate') === '1';
    const lb = (q.get('limbaj') || '').toLowerCase(), li = q.get('licenta'), srv = q.get('server');
    const lim = limita(url);
    const l = [];
    for (const p of Object.values(db.proiecte)) {
      if (!((p.gasit || 0) < de)) continue;
      if (p.slab && !toate) continue;
      if (cat && !(p.categorii || []).includes(cat)) continue;
      if (lb && String(p.limbaj || '').toLowerCase() !== lb) continue;
      if (li && p.licenta !== li) continue;
      if (srv && !(p.nota && !(p.nota.lipsa || []).includes('server') && (p.nota.componente?.server?.v || 0) >= 60)) continue;
      if (txt && !text(p).includes(txt)) continue;
      l.push(p);
    }
    l.sort((a, b) => b.gasit - a.gasit);
    const pag = l.slice(0, lim);
    return { lista: pag.map(scurt), urm: pag.length ? pag[pag.length - 1].gasit : null };
  }
  const text = p => [p.nume, p.descriere, p.rezumat, (p.topicuri || []).join(' ')].join(' ').toLowerCase();

  function exportSalvate(format) {
    const l = Object.values(db.proiecte).filter(p => reactieDe(p.cheie) === 'salvez').sort((a, b) => (b.nota?.total || 0) - (a.nota?.total || 0));
    if (format === 'json') return { tip: 'application/json; charset=utf-8', corp: JSON.stringify(l.map(p => ({ ...scurt(p), topicuri: p.topicuri || [] })), null, 2) };
    const corp = '# Proiecte salvate din Forja\n\n' + l.map(p =>
      `- [${p.nume}](${p.url}) · nota ${p.nota?.total ?? '–'}${p.limbaj ? ' · ' + p.limbaj : ''} · ${p.stele || 0} stele\n  ${p.rezumat || p.descriere || ''}`).join('\n') + '\n';
    return { tip: 'text/markdown; charset=utf-8', corp };
  }

  // ---------- scriere: validări ----------
  const nr = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : null; };
  function aplicaPref(b) {
    const pref = db.pref;
    let recalc = false;
    if (b.ponderi && typeof b.ponderi === 'object') {
      for (const k of Object.keys(nota.PONDERI)) { const v = nr(b.ponderi[k], 0, 100); if (v != null) { pref.ponderi[k] = v; recalc = true; } }
    }
    if (b.praguri && typeof b.praguri === 'object') {
      const v = nr(b.praguri.notificare, 0, 100); if (v != null) pref.praguri.notificare = v;
    }
    if (b.urmarite && typeof b.urmarite === 'object') {
      if (Array.isArray(b.urmarite.categorii)) pref.urmarite.categorii = b.urmarite.categorii.filter(c => typeof c === 'string').slice(0, 50);
      if (Array.isArray(b.urmarite.repo)) pref.urmarite.repo = b.urmarite.repo.filter(c => typeof c === 'string' && /^gh:[^/\s]+\/[^/\s]+$/.test(c)).map(c => c.toLowerCase()).slice(0, 200);
    }
    if (b.buget && typeof b.buget === 'object') {
      const m = nr(b.buget.ramMB, 128, 65536), c = nr(b.buget.cpu, 0.5, 64), d = nr(b.buget.discGB, 1, 4096);
      if (m != null) pref.buget.ramMB = m; if (c != null) pref.buget.cpu = c; if (d != null) pref.buget.discGB = d;
      recalc = true;
    }
    db.programeaza();
    if (recalc) recalculTotMaTarziu(1000);
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/forja/')) return false;
      const r = route.slice(7).replace(/\/+$/, '');
      const scrie = req.method === 'POST';
      try {
        if (r.startsWith('idei')) {
          const rr = idei.rute(route, url, req, res, json, bodyJson, () => ctx.who()?.role === 'admin');
          if (rr !== false) return rr;
        }
        if (r.startsWith('vitrina') || r === 'imagine') {
          if (vitrina.rute(route, url, req, res, json, () => ctx.who()?.role === 'admin') !== false) return;
        }
        // Laborator: ruta de capturi, apoi supravegherea (ÎNAINTEA lab.rute), apoi Laboratorul; erorile păstrează și `error`
        if (r === 'lab/captura' && req.method === 'GET') {
          if (ctx.who()?.role !== 'admin') return eroare(res, 403, 'Doar proprietarul vede capturile Laboratorului.');
          const f = url.searchParams.get('f') || '';
          if (!/^lab-\d{5}-\d{10,14}\.png$/.test(f)) return eroare(res, 404, 'Captură necunoscută.');
          try {
            const buf = fs.readFileSync(path.join(dirCapturi, f));
            res.writeHead(200, { 'content-type': 'image/png', 'content-length': buf.length, 'cache-control': 'max-age=86400', 'x-content-type-options': 'nosniff' });
            return res.end(buf);
          } catch { return eroare(res, 404, 'Captura nu mai există.'); }
        }
        if (r.startsWith('lab/') || r === 'alerte') {
          const jsonE = (rs, cod, o) => json(rs, cod, o && o.eroare && !o.error ? { error: o.eroare, ...o } : o);
          const admin = () => ctx.who()?.role === 'admin';
          const rs = sup.rute(route, url, req, res, jsonE, bodyJson, admin);
          if (rs !== false) return rs;
          const rl = await lab.rute(route, url, req, res, jsonE, bodyJson, admin);
          if (rl !== false) return;
        }
        if (r === 'pref' && !scrie) return json(res, 200, { pref: { ponderi: db.pref.ponderi, praguri: db.pref.praguri, urmarite: db.pref.urmarite, buget: db.pref.buget }, ponderi: db.pref.ponderi, praguri: db.pref.praguri, urmarite: db.pref.urmarite, buget: db.pref.buget });
        if (scrie && ctx.who()?.role !== 'admin') return eroare(res, 403, 'Doar proprietarul poate schimba Forja.');

        if (r === 'stare') return json(res, 200, stare());
        if (r === 'noutati') return json(res, 200, noutati(url));
        if (r === 'clasament') {
          const q = url.searchParams, cat = q.get('cat');
          let l = Object.values(db.proiecte).filter(p => p.nota && (!cat || (p.categorii || []).includes(cat)));
          l = nota.clasament(l, q.get('perioada') || 'azi').slice(0, limita(url));
          return json(res, 200, { lista: l.map(scurt) });
        }
        if (r === 'proiect') {
          const k = url.searchParams.get('cheie') || '';
          const p = db.proiecte[k];
          if (!p) return eroare(res, 404, 'Proiect necunoscut.');
          if (k.startsWith('gh:') && detaliiVechi(p) && !inCurs.has(k) && http.buget('github-core').ramase >= 4) analizaAdanca(k).catch(() => {});
          if (!p.nota) calc(p);
          const { readmeInceput, ...rest } = p;
          return json(res, 200, { p: { ...rest, reactie: reactieDe(k) }, serie: db.seriaStele(k) });
        }
        if (r === 'categorii' && !scrie) {
          const n = {};
          for (const p of Object.values(db.proiecte)) for (const c of p.categorii || []) n[c] = (n[c] || 0) + 1;
          return json(res, 200, { categorii: db.pref.categorii.map(c => ({ id: c.id, nume: c.nume, ascunsa: !!c.ascunsa, n: n[c.id] || 0 })) });
        }
        if (r === 'cauta') {
          const q = (url.searchParams.get('q') || '').toLowerCase().trim();
          if (q.length < 2) return json(res, 200, { lista: [] });
          const l = Object.values(db.proiecte).filter(p => text(p).includes(q))
            .sort((a, b) => (+(b.nume || '').toLowerCase().includes(q) - +(a.nume || '').toLowerCase().includes(q)) || (b.nota?.total || 0) - (a.nota?.total || 0))
            .slice(0, limita(url));
          return json(res, 200, { lista: l.map(scurt) });
        }
        if (r === 'export') {
          const e = exportSalvate(url.searchParams.get('format') === 'json' ? 'json' : 'md');
          res.writeHead(200, { 'Content-Type': e.tip, 'Content-Disposition': 'inline' });
          return res.end(e.corp);
        }

        if (scrie) {
          const b = (await bodyJson(req)) || {};
          if (r === 'reactie') {
            const p = db.proiecte[b.cheie];
            if (!p) return eroare(res, 404, 'Proiect necunoscut.');
            const ok = ['apreciez', 'salvez', 'resping', 'instalez', 'deschis'];
            if (b.reactie != null && !ok.includes(b.reactie)) return eroare(res, 400, 'Reacție necunoscută.');
            if (b.reactie == null) { delete db.pref.reactii[b.cheie]; }
            else nota.invata(p, b.reactie, db.pref);
            calc(p);
            db.programeaza();
            if (b.reactie !== 'deschis') recalculTotMaTarziu();
            return json(res, 200, { ok: true, nota: p.nota });
          }
          if (r === 'citit') {
            const t = nr(b.t, 0, Date.now() + ORA);
            db.pref.citite = t == null ? Date.now() : t;
            db.programeaza();
            return json(res, 200, { ok: true });
          }
          if (r === 'categorii') {
            if (!Array.isArray(b.categorii)) return eroare(res, 400, 'Lipsește lista de categorii.');
            const vazute = new Set(), l = [];
            for (const c of b.categorii.slice(0, 60)) {
              if (!c || typeof c.id !== 'string' || !c.id || vazute.has(c.id)) continue;
              vazute.add(c.id);
              l.push({ id: c.id.slice(0, 40), nume: String(c.nume || c.id).slice(0, 60), ascunsa: !!c.ascunsa });
            }
            db.pref.categorii = l;
            db.programeaza();
            return json(res, 200, { ok: true });
          }
          if (r === 'pref') { aplicaPref(b); return json(res, 200, { ok: true, pref: { ponderi: db.pref.ponderi, praguri: db.pref.praguri, urmarite: db.pref.urmarite, buget: db.pref.buget } }); }
          if (r === 'colecteaza') {
            if (ruleaza) return json(res, 200, { ok: true, deja: true });
            if (Date.now() - ultimManual < 5 * MIN) return eroare(res, 429, 'Colectarea manuală se poate porni cel mult o dată la 5 minute.');
            ultimManual = Date.now();
            colecteaza('manual').catch(() => {});
            return json(res, 200, { ok: true });
          }
        }
        return eroare(res, 404, 'Cale necunoscută în Forja.');
      } catch (e) {
        log('eroare la', route, e && e.message);
        return eroare(res, Number.isInteger(e && e.code) && e.code >= 400 && e.code < 600 ? e.code : 500, 'Eroare în Forja: ' + (e && e.message));
      }
    }
  };
};
