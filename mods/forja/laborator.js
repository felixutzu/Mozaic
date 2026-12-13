'use strict';
// Laboratorul Forja: client pentru agentul de pe gazdă + planul de instalare + fișa de test (contract §9).
// `stateDir` = STATE/forja (ca la ai.js): acolo sunt agent.sock, agent.token, buget.json și laborator.json.
const fs = require('fs');
const net = require('net');
const http = require('http');
const path = require('path');
const risc = require('./risc');

const RE_ID = /^[a-z][a-z0-9-]{1,11}$/;
const RE_SVC = /^[a-z][a-z0-9-]{0,19}$/;
const RE_VOL = /^[a-z0-9][a-z0-9_-]{0,30}$/;
const RE_CALE_INT = /^\/[A-Za-z0-9_./-]{0,200}$/;
const RE_ENV_K = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const RE_IMAGINE = /^[a-z0-9]+([._/-][a-z0-9]+)*(:[A-Za-z0-9_][A-Za-z0-9_.-]{0,127})?(@sha256:[a-f0-9]{64})?$/;
const RE_INSTANTANEU = /^\d{8}-\d{6}\.tar\.gz$/;
const NIVELE = ['carantina', 'izolat', 'publicat'];
const CAI_INTERZISE = ['/', '/proc', '/sys', '/dev', '/etc', '/var/run/docker.sock', '/run'];
const BUGET_IMPLICIT = { ramMB: 2560, cpu: 2, discGB: 20 };
const MAX_SERVICII = 6;
const GAZDA_TUNEL = '172.17.0.1';
// Acțiuni care durează mai mult decât cele 30 s implicite (agentul pornește containerele pe loc).
const TIMEOUT_ACTIUNE = { porneste: 150000, control: 90000, stare: 45000, statistici: 45000, loguri: 30000 };

const err = (cod, text) => Object.assign(new Error(text), { cod });
const dormi = ms => new Promise(r => setTimeout(r, ms));

// ---------- utilitare pentru plan ----------
function slug(text, max, prefix) {
  let s = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!s || !/^[a-z]/.test(s)) s = (prefix || 'a') + s;
  return s.slice(0, max).replace(/-+$/, '');
}

function numeVolum(cale, folosite) {
  let n = String(cale).replace(/^\/+|\/+$/g, '').split('/').pop().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+/, '').slice(0, 28);
  if (!n) n = 'date';
  let rez = n, k = 2;
  while (folosite.has(rez)) rez = n.slice(0, 26) + '-' + k++;
  folosite.add(rez);
  return RE_VOL.test(rez) ? rez : 'date' + folosite.size;
}

const caleRel = p => {
  let r = path.posix.normalize(String(p || '.')).replace(/^(\.\/)+/, '');
  if (r === '' || r === './') r = '.';
  return r;
};
const caleSigura = p => p === '.' || (!p.startsWith('/') && !p.split('/').includes('..') && /^[A-Za-z0-9_][A-Za-z0-9_./-]{0,200}$/.test(p));

function areVersiuneFixa(ref) {
  const r = String(ref || '');
  if (!r) return false;
  if (r.includes('@sha256:')) return true;
  const ultim = r.split('/').pop();
  return ultim.includes(':') && !/:latest$/i.test(ultim);
}

function citesteEnvExemplu(text) {
  const rez = {};
  for (const linie of String(text || '').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(linie);
    if (!m) continue;
    let v = m[2];
    if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '');
    rez[m[1]] = v;
  }
  return rez;
}

function dinDockerfile(text) {
  const porturi = [], volume = [];
  let imagine = '';
  const brute = String(text || '').split(/\r?\n/);
  const linii = [];
  for (let i = 0; i < brute.length; i++) {
    let t = brute[i];
    while (/\\\s*$/.test(t) && i + 1 < brute.length) { i++; t = t.replace(/\\\s*$/, ' ') + brute[i]; }
    linii.push(t);
  }
  for (const t of linii) {
    let m;
    if ((m = /^\s*EXPOSE\s+(.+)$/i.exec(t))) {
      for (const p of m[1].split(/\s+/)) { const n = parseInt(p, 10); if (n >= 1 && n <= 65535 && !porturi.includes(n)) porturi.push(n); }
    } else if ((m = /^\s*VOLUME\s+(.+)$/i.exec(t))) {
      let lista;
      try { lista = JSON.parse(m[1]); } catch { lista = m[1].trim().split(/\s+/); }
      for (const c of [].concat(lista)) if (typeof c === 'string' && RE_CALE_INT.test(c) && !CAI_INTERZISE.includes(c) && !volume.includes(c)) volume.push(c);
    } else if ((m = /^\s*FROM\s+(?:--\S+\s+)*(\S+)/i.exec(t))) imagine = m[1];
  }
  return { porturi, volume, imagine };
}

function ramEstimat(rez, imagine) {
  const fis = (rez.fisiere || []).map(f => f.toLowerCase());
  const cont = rez.continut || {};
  const baza = String(imagine || '').toLowerCase();
  if (fis.includes('pom.xml') || fis.includes('build.gradle') || fis.includes('build.gradle.kts') || /(openjdk|temurin|java|maven|gradle|jdk|jre)/.test(baza)) return 768;
  if (fis.includes('go.mod') || 'go.mod' in cont || fis.includes('cargo.toml') || 'Cargo.toml' in cont || 'cargo.toml' in cont || /^(golang|rust)(:|$)/.test(baza.split('/').pop())) return 256;
  return 512;
}

function dinCompose(svc) {
  const porturi = [];
  for (const p of svc.ports || []) {
    const n = typeof p === 'object' ? parseInt(p.target, 10) : parseInt(String(p).split(':').pop().split('/')[0], 10);
    if (n >= 1 && n <= 65535 && !porturi.includes(n)) porturi.push(n);
  }
  for (const p of svc.expose || []) { const n = parseInt(p, 10); if (n >= 1 && n <= 65535 && !porturi.includes(n)) porturi.push(n); }
  const volume = [], avertismente = [];
  for (const v of svc.volumes || []) {
    if (!v || typeof v !== 'object') continue;
    const src = String(v.source || '');
    if (v.type === 'bind' && src.startsWith('/')) { avertismente.push('Volumul gazdei „' + src + '” nu se montează (Forja folosește doar volume proprii).'); continue; }
    if (!RE_CALE_INT.test(String(v.target || '')) || CAI_INTERZISE.includes(v.target)) continue;
    volume.push({ cale: v.target, hint: v.type === 'volume' ? src : (src ? src.split('/').pop() : '') });
  }
  let env = {};
  if (Array.isArray(svc.environment)) {
    for (const e of svc.environment) { const i = String(e).indexOf('='); env[i < 0 ? String(e) : String(e).slice(0, i)] = i < 0 ? '' : String(e).slice(i + 1); }
  } else if (svc.environment && typeof svc.environment === 'object') {
    env = Object.fromEntries(Object.entries(svc.environment).map(([k, v]) => [k, v == null ? '' : String(v)]));
  }
  return { porturi, volume, env, avertismente };
}

// ---------- modulul ----------
module.exports = ({ bus, log, stateDir, notify }) => {
  const jurnal = typeof log === 'function' ? log : () => {};
  const fSock = path.join(stateDir, 'agent.sock');
  const fToken = path.join(stateDir, 'agent.token');
  const fBuget = path.join(stateDir, 'buget.json');
  const fDate = path.join(stateDir, 'laborator.json');
  const ext = { capturaFn: null };   // integratorul poate seta: lab.capturaFn = async url => cale/URL imagine

  // ----- stocare (scriere atomică cu debounce) -----
  let D = { v: 1, instalari: [] };
  try { const c = JSON.parse(fs.readFileSync(fDate, 'utf8')); if (c && Array.isArray(c.instalari)) D = c; } catch { /* prima pornire */ }
  for (const i of D.instalari) if (['analizez', 'construire', 'pornire', 'testez'].includes(i.stare)) { i.stare = 'picat'; i.eroare = 'Întrerupt de repornirea serverului.'; }
  let timer = null;
  const salveaza = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      try { fs.mkdirSync(stateDir, { recursive: true }); fs.writeFileSync(fDate + '.tmp', JSON.stringify(D)); fs.renameSync(fDate + '.tmp', fDate); }
      catch (e) { jurnal('laborator: nu pot salva', e.message); }
    }, 1000);
    timer.unref?.();
  };
  const gaseste = id => D.instalari.find(i => i.id === id);
  const cere = id => {
    if (!RE_ID.test(String(id || ''))) throw err(400, 'Nume de instalare invalid (a-z, 0-9, -, 2–12 caractere, începe cu literă).');
    const i = gaseste(id);
    if (!i) throw err(404, 'Instalarea nu există.');
    return i;
  };

  function idNou(sursa) {
    const text = String((sursa && (sursa.url || sursa.text)) || 'app');
    let baza = text.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop().replace(/\.git$/i, '').replace(/\.(tar\.gz|tgz|zip)$/i, '');
    if (sursa && sursa.tip === 'imagine') baza = baza.split(':')[0];
    if (sursa && sursa.tip === 'compose') baza = 'compose';
    baza = slug(baza, 12, 'a');
    if (baza.length < 2) baza = 'app';
    let id = baza, k = 2;
    while (gaseste(id)) { const sf = '-' + k++; id = baza.slice(0, 12 - sf.length).replace(/-+$/, '') + sf; }
    return id;
  }

  // ----- agentul de pe gazdă -----
  function agent(actiune, params, timeoutMs) {
    return new Promise((resolve, reject) => {
      let token;
      try { token = fs.readFileSync(fToken, 'utf8').trim(); } catch { return reject(err(503, 'Agentul Forja de pe gazdă nu are token (nu rulează?).')); }
      const ms = timeoutMs || TIMEOUT_ACTIUNE[actiune] || 30000;
      let buf = '', gata = false;
      const sf = (fn, v) => { if (!gata) { gata = true; clearTimeout(t); try { c.destroy(); } catch { /* deja închis */ } fn(v); } };
      const c = net.connect(fSock);
      const t = setTimeout(() => sf(reject, err(504, 'Agentul Forja nu a răspuns la timp (' + actiune + ').')), ms);
      c.on('connect', () => c.write(JSON.stringify(Object.assign({}, params || {}, { token, actiune })) + '\n'));
      c.on('data', d => { buf += d; if (buf.length > 4e6) sf(reject, err(502, 'Răspuns prea mare de la agent.')); });
      c.on('error', e => sf(reject, err(503, 'Agentul Forja nu e disponibil: ' + e.message)));
      c.on('end', () => {
        let r;
        try { r = JSON.parse(buf.trim()); } catch { return sf(reject, err(502, 'Răspuns invalid de la agent.')); }
        if (!r || r.ok !== true) return sf(reject, Object.assign(err(r && /nepermis|invalid|token/.test(r.eroare || '') ? 400 : 409, (r && r.eroare) || 'Agentul a refuzat cererea.'), { agent: true }));
        sf(resolve, r);
      });
    });
  }

  async function asteaptaJob(job, opt) {
    const o = opt || {};
    const maxMs = o.timeoutMs || 30 * 60 * 1000;
    const t0 = Date.now();
    let de = 0, pauza = 600;
    for (;;) {
      const j = await agent('job', { job, de });
      if (j.jurnal && j.jurnal.length) {
        de += j.jurnal.length;
        if (typeof o.laJurnal === 'function') { try { o.laJurnal(j.jurnal); } catch { /* callback-ul nu strică jobul */ } }
      }
      if (j.stare === 'gata') return j;
      if (j.stare === 'picat') throw Object.assign(err(500, (j.rezultat && j.rezultat.eroare) || 'Operația a eșuat.'), { job: j });
      if (Date.now() - t0 > maxMs) throw err(504, 'Operația durează prea mult; am renunțat la așteptare.');
      await dormi(pauza);
      pauza = Math.min(2000, pauza + 200);
    }
  }

  // ----- buget -----
  function buget() {
    const b = Object.assign({}, BUGET_IMPLICIT);
    try {
      const u = JSON.parse(fs.readFileSync(fBuget, 'utf8'));
      if (Number.isFinite(+u.ramMB)) b.ramMB = Math.min(3072, Math.max(256, +u.ramMB));
      if (Number.isFinite(+u.cpu)) b.cpu = Math.min(2.5, Math.max(0.25, +u.cpu));
      if (Number.isFinite(+u.discGB)) b.discGB = Math.min(30, Math.max(1, +u.discGB));
    } catch { /* implicit */ }
    return b;
  }

  // ----- plan -----
  function plan(id, rez) {
    rez = rez || {};
    const cont = rez.continut || {};
    const sursa = rez.sursa || {};
    const envExemplu = cont['.env.example'] ? citesteEnvExemplu(cont['.env.example']) : {};
    const compuneri = Object.values(rez.compose || {}).filter(c => c && c.services && !c.eroare);
    const compose = compuneri[0] || null;
    const svcCompose = compose ? Object.entries(compose.services) : [];
    const avertismente = [];
    if (Object.values(rez.compose || {}).some(c => c && c.eroare)) avertismente.push('Fișierul compose nu a putut fi interpretat; planul se bazează pe restul fișierelor.');
    const dockerfileRadacina = Object.keys(cont).find(k => /^dockerfile$/i.test(k)) || (rez.fisiere || []).find(f => /^dockerfile$/i.test(f));

    const servicii = [];
    const volFolosite = new Set();
    const nume = new Set();
    const nouNume = baza => { let n = slug(baza, 20, 's'), k = 2; while (nume.has(n)) { const sf = '-' + k++; n = n.slice(0, 20 - sf.length) + sf; } nume.add(n); return n; };

    const construieste = (svc, o) => {
      // o: {sursa, dockerfile, context, imagine, porturi, volume:[{cale,hint}], env, ram}
      const env = {}, deCompletat = [];
      for (const [k, v] of Object.entries(o.env || {})) {
        if (!RE_ENV_K.test(k)) continue;
        if (v === '' || v == null || /\$\{/.test(String(v)) || /\$[A-Za-z_]/.test(String(v))) deCompletat.push(k); else env[k] = String(v);
      }
      const volume = [];
      for (const v of o.volume || []) volume.push({ nume: numeVolum(v.hint || v.cale, volFolosite), cale: v.cale });
      const port = (o.porturi || [])[0] || null;
      const s = { svc, sursa: o.sursa, ramMB: o.ram, cpu: 1, pids: 256, porturi: o.porturi || [], port, publica: false, env, deCompletat, volume };
      if (o.sursa === 'build') { s.dockerfile = o.dockerfile; s.context = o.context; }
      else { s.imagine = o.imagine; s.versiuneFixa = areVersiuneFixa(o.imagine); }
      return s;
    };

    if (dockerfileRadacina) {
      // construire din Dockerfile-ul de la rădăcină; mai luăm env/porturi/volume din compose (serviciul cu build), dacă există
      const df = dinDockerfile(cont[dockerfileRadacina]);
      const sc = svcCompose.find(([, s]) => s.build) || svcCompose[0];
      const dc = sc ? dinCompose(sc[1]) : { porturi: [], volume: [], env: {}, avertismente: [] };
      avertismente.push(...dc.avertismente);
      const porturi = df.porturi.length ? df.porturi : dc.porturi;
      const volDf = df.volume.map(cale => ({ cale }));
      const volume = [...volDf]; for (const v of dc.volume) if (!volume.some(x => x.cale === v.cale)) volume.push(v);
      servicii.push(construieste('app', { sursa: 'build', dockerfile: caleRel(dockerfileRadacina), context: '.', porturi, volume,
        env: Object.assign({}, envExemplu, dc.env), ram: ramEstimat(rez, df.imagine) }));
    } else if (svcCompose.length) {
      for (const [n, s] of svcCompose.slice(0, MAX_SERVICII)) {
        const dc = dinCompose(s);
        avertismente.push(...dc.avertismente);
        const env = Object.assign({}, s.build ? envExemplu : {}, dc.env);
        if (s.build) {
          const b = typeof s.build === 'string' ? { context: s.build } : s.build;
          const context = caleRel(b.context || '.');
          const dockerfile = caleRel(path.posix.join(context, b.dockerfile || 'Dockerfile'));
          if (!caleSigura(context) || !caleSigura(dockerfile)) { avertismente.push('Serviciul „' + n + '” are o cale de construire în afara proiectului; nu poate fi construit.'); continue; }
          const dfTxt = cont[dockerfile] != null ? dinDockerfile(cont[dockerfile]) : { porturi: [], volume: [], imagine: '' };
          const volume = dfTxt.volume.map(cale => ({ cale })); for (const v of dc.volume) if (!volume.some(x => x.cale === v.cale)) volume.push(v);
          servicii.push(construieste(nouNume(n), { sursa: 'build', dockerfile, context, porturi: dc.porturi.length ? dc.porturi : dfTxt.porturi, volume, env,
            ram: ramEstimat(rez, dfTxt.imagine) }));
        } else if (s.image) {
          servicii.push(construieste(nouNume(n), { sursa: 'pull', imagine: String(s.image), porturi: dc.porturi, volume: dc.volume, env, ram: ramEstimat(rez, s.image) }));
        }
      }
      if (svcCompose.length > MAX_SERVICII) avertismente.push('Compose are ' + svcCompose.length + ' servicii; Forja pornește cel mult ' + MAX_SERVICII + '.');
    } else if (sursa.tip === 'imagine' && (sursa.url || sursa.text)) {
      const ref = String(sursa.url || sursa.text).trim();
      servicii.push(construieste('app', { sursa: 'pull', imagine: ref, porturi: [], volume: [], env: envExemplu, ram: ramEstimat(rez, ref) }));
    }

    const necesita = servicii.filter(s => s.sursa === 'pull' && !s.versiuneFixa)
      .map(s => 'Serviciul „' + s.svc + '” folosește imaginea „' + s.imagine + '” fără versiune fixă: necesită o versiune fixă (de exemplu `:1.2.3`) înainte de pornire.');
    if (!servicii.length) avertismente.push('Nu am găsit nimic de pornit: nici Dockerfile la rădăcină, nici compose, nici imagine.');
    return {
      id, sursa: { tip: sursa.tip || null, url: sursa.url || null, commit: rez.commit || null },
      nivel: 'carantina', servicii, necesita, necesitaVersiuneFixa: necesita.length > 0, avertismente,
      ramTotalMB: servicii.reduce((a, s) => a + s.ramMB, 0), cpuTotal: servicii.reduce((a, s) => a + s.cpu, 0)
    };
  }

  // Curăță un plan venit de la client (poate fi editat de utilizator) și îl pune în forma cerută de agent.
  function planCurat(p) {
    if (!p || typeof p !== 'object') throw err(400, 'Plan lipsă.');
    const nivel = NIVELE.includes(p.nivel) ? p.nivel : 'carantina';
    const lista = Array.isArray(p.servicii) ? p.servicii : [];
    if (lista.length < 1 || lista.length > MAX_SERVICII) throw err(400, 'Planul trebuie să aibă între 1 și ' + MAX_SERVICII + ' servicii.');
    const vazute = new Set();
    const servicii = lista.map(x => {
      const svc = String(x.svc || 'app');
      if (!RE_SVC.test(svc) || vazute.has(svc)) throw err(400, 'Nume de serviciu invalid sau repetat: ' + svc.slice(0, 30));
      vazute.add(svc);
      const sursa = x.sursa === 'pull' ? 'pull' : 'build';
      const s = { svc, sursa, ramMB: Math.round(+x.ramMB || 512), cpu: +x.cpu || 1, pids: Math.round(+x.pids || 256) };
      if (!(s.ramMB >= 64 && s.ramMB <= 3072) || !(s.cpu >= 0.1 && s.cpu <= 2.5) || !(s.pids >= 16 && s.pids <= 2048)) throw err(400, 'Limite în afara intervalului pentru „' + svc + '”.');
      if (sursa === 'pull') {
        s.imagine = String(x.imagine || '');
        if (!RE_IMAGINE.test(s.imagine) || s.imagine.length > 200) throw err(400, 'Imagine invalidă pentru „' + svc + '”.');
        if (!areVersiuneFixa(s.imagine)) throw err(409, 'Serviciul „' + svc + '” necesită o versiune fixă a imaginii (nu `latest`).');
      } else {
        s.dockerfile = caleRel(x.dockerfile || 'Dockerfile'); s.context = caleRel(x.context || '.');
        if (!caleSigura(s.dockerfile) || !caleSigura(s.context)) throw err(400, 'Cale de construire invalidă pentru „' + svc + '”.');
      }
      s.env = {};
      for (const [k, v] of Object.entries(x.env && typeof x.env === 'object' ? x.env : {})) {
        if (!RE_ENV_K.test(k) || v == null || String(v) === '' || /[\n\0]/.test(String(v)) || String(v).length > 4000) continue;
        s.env[k] = String(v);
      }
      s.volume = (Array.isArray(x.volume) ? x.volume : []).filter(v => v && RE_VOL.test(String(v.nume)) && RE_CALE_INT.test(String(v.cale)) && !CAI_INTERZISE.includes(v.cale) && !String(v.cale).split('/').includes('..'))
        .map(v => ({ nume: String(v.nume), cale: String(v.cale) }));
      const port = x.port == null ? null : Math.round(+x.port);
      if (port && port >= 1 && port <= 65535) s.port = port;
      s.publica = nivel === 'publicat' && !!x.publica && !!s.port;
      if (Array.isArray(x.comanda) && x.comanda.every(a => typeof a === 'string')) s.comanda = x.comanda;
      if (x.ca_root === true) s.ca_root = true;
      if (typeof x.doarCitire === 'boolean') s.doar_citire = x.doarCitire;
      return s;
    });
    const out = { nivel, servicii };
    if (p.unealta === true) out.unealta = true;
    if (p.test && typeof p.test === 'object' && RE_SVC.test(String(p.test.svc)) && Array.isArray(p.test.comanda)) out.test = { svc: p.test.svc, comanda: p.test.comanda.map(String), timeout: Math.min(900, +p.test.timeout || 300) };
    return out;
  }

  // ----- analiza -----
  function valideazaSursa(sursa) {
    if (!sursa || typeof sursa !== 'object') throw err(400, 'Sursă lipsă.');
    if (!['git', 'arhiva', 'compose', 'imagine'].includes(sursa.tip)) throw err(400, 'Tip de sursă necunoscut (git, arhiva, compose, imagine).');
    const o = { tip: sursa.tip };
    if (sursa.url != null) { o.url = String(sursa.url).trim(); if (o.url.length > 400) throw err(400, 'Adresă prea lungă.'); }
    if (sursa.text != null) { o.text = String(sursa.text); if (o.text.length > 100000) throw err(400, 'Text prea mare.'); }
    if ((sursa.tip === 'git' || sursa.tip === 'arhiva') && !o.url) throw err(400, 'Lipsește adresa sursei.');
    if (sursa.tip === 'compose' && !o.text) throw err(400, 'Lipsește conținutul fișierului compose.');
    if (sursa.tip === 'imagine' && !(o.url || o.text)) throw err(400, 'Lipsește numele imaginii.');
    return o;
  }

  async function analiza(id, sursa) {
    sursa = valideazaSursa(sursa);
    if (id == null) id = idNou(sursa);
    if (!RE_ID.test(id)) throw err(400, 'Nume de instalare invalid.');
    let inst = gaseste(id);
    if (inst && ['construire', 'pornire', 'testez', 'analizez'].includes(inst.stare)) throw err(409, 'Instalarea e ocupată acum.');
    if (!inst) { inst = { id, sursa, plan: null, nivel: 'carantina', stare: 'analizez', fise: [], versiuni: [], ultimaFolosire: Date.now(), oprireAutomataOre: 0, creat: Date.now() }; D.instalari.push(inst); }
    Object.assign(inst, { sursa, stare: 'analizez', eroare: null, jurnal: [] });
    salveaza();
    try {
      const params = Object.assign({ id }, sursa);
      const { job } = await agent('analizeaza', params);
      const j = await asteaptaJob(job, { laJurnal: l => { inst.jurnal = inst.jurnal.concat(l).slice(-200); } });
      const rez = Object.assign({}, j.rezultat, { sursa });
      inst.riscuri = risc.analizeaza(rez);
      if (api.riscAi && typeof api.riscAi.observatii === 'function') {
        try { inst.riscuri = inst.riscuri.concat(await api.riscAi.observatii(rez, inst.riscuri)); } catch (e) { jurnal('laborator: observații AI: ' + e.message); }
      }
      inst.plan = plan(id, rez);
      inst.nivel = inst.plan.nivel;
      inst.analiza = { t: Date.now(), commit: rez.commit || null, fisiere: (rez.fisiere || []).length, marime: rez.marime || 0 };
      inst.stare = 'analizat';
      salveaza();
      return { id, riscuri: inst.riscuri, plan: inst.plan, rez };
    } catch (e) {
      inst.stare = 'picat'; inst.eroare = e.message; salveaza();
      throw e;
    }
  }

  // ----- aprobare: construire/descărcare → pornire → fișa de test -----
  const parseMem = s => {
    const m = /([\d.]+)\s*([KMG]i?)B/i.exec(String(s || '').split('/')[0]);
    if (!m) return 0;
    const n = parseFloat(m[1]); const u = m[2][0].toUpperCase();
    return u === 'G' ? n * 1024 : u === 'M' ? n : n / 1024;
  };

  function sondeazaPort(port, ms) {
    return new Promise(resolve => {
      let gata = false;
      const sf = v => { if (!gata) { gata = true; resolve(v); } };
      const rq = http.get({ host: GAZDA_TUNEL, port, path: '/', timeout: ms || 5000, headers: { 'User-Agent': 'Forja/1.0 (Mozaic personal)' } }, r => { r.resume(); sf({ ok: true, cod: r.statusCode }); });
      rq.on('timeout', () => { rq.destroy(); sf({ ok: false, eroare: 'timp depășit (' + ((ms || 5000) / 1000) + ' s)' }); });
      rq.on('error', e => sf({ ok: false, eroare: e.code || e.message }));
    });
  }

  async function aproba(id, planPrimit, opt) {
    const o = opt || {};
    const inst = cere(id);
    if (['analizez', 'construire', 'pornire', 'testez'].includes(inst.stare)) throw err(409, 'Instalarea e ocupată acum.');
    const p = planCurat(planPrimit || inst.plan);
    const b = buget();
    const ram = p.servicii.reduce((a, s) => a + s.ramMB, 0), cpu = p.servicii.reduce((a, s) => a + s.cpu, 0);
    if (ram > b.ramMB) throw err(409, 'Planul cere ' + ram + ' MB de RAM, iar bugetul Forja e ' + b.ramMB + ' MB. Mărește bugetul sau scade limitele.');
    if (cpu > b.cpu + 1e-6) throw err(409, 'Planul cere ' + cpu + ' nuclee, iar bugetul Forja e ' + b.cpu + '.');

    inst.plan = Object.assign({}, inst.plan || {}, p, { servicii: p.servicii.map(s => Object.assign({}, (inst.plan && inst.plan.servicii || []).find(x => x.svc === s.svc) || {}, s)) });
    inst.nivel = p.nivel; inst.stare = 'construire'; inst.eroare = null; inst.jurnal = [];
    inst.ultimaFolosire = Date.now();
    salveaza();
    const laJurnal = l => { inst.jurnal = inst.jurnal.concat(l).slice(-200); if (typeof o.laJurnal === 'function') { try { o.laJurnal(l); } catch { /* ignorat */ } } };

    const fisa = { t: Date.now(), trecut: false, pasi: [], pornireMs: 0, ramMB: 0, captura: null, loguri: [] };
    const pas = async (nume, fn, critic) => {
      const t0 = Date.now();
      let r;
      try { r = await fn(); if (r === undefined) r = {}; } catch (e) { r = { ok: false, detalii: e.message }; }
      const ok = r.ok !== false;
      fisa.pasi.push({ nume, ok, detalii: r.detalii || '', ms: Date.now() - t0, critic: critic !== false });
      return Object.assign({ ok }, r);
    };
    const critic = () => fisa.pasi.filter(x => x.critic !== false).every(x => x.ok);

    try {
      // 1. construire / descărcare
      const imagini = {};
      const pasCons = await pas(p.servicii.some(s => s.sursa === 'build') ? 'construire' : 'descărcare', async () => {
        for (const s of p.servicii) {
          const { job } = s.sursa === 'build'
            ? await agent('construieste', { id, svc: s.svc, dockerfile: s.dockerfile, context: s.context })
            : await agent('trage', { id, svc: s.svc, imagine: s.imagine });
          const j = await asteaptaJob(job, { laJurnal });
          imagini[s.svc] = j.rezultat && j.rezultat.imagine;
        }
        return { detalii: Object.values(imagini).filter(Boolean).join(', ') };
      });
      if (pasCons.ok) {
        inst.versiuni = (inst.versiuni || []).concat([{ t: Date.now(), imagini }]).slice(-3);
        inst.stare = 'pornire'; salveaza();
        if (p.unealta && p.test) {
          // unealtă CLI (iese după fiecare comandă): fără pornire/sănătos, doar testul proiectului
          await pas('teste proiect', async () => {
            const { job } = await agent('testeaza', { id, serviciu: { svc: p.test.svc, comanda: p.test.comanda, ramMB: 768 }, timeout: p.test.timeout });
            const j = await asteaptaJob(job, { laJurnal, timeoutMs: (p.test.timeout + 60) * 1000 });
            fisa.loguri = (inst.jurnal || []).slice(-40);
            return j.rezultat && j.rezultat.trecut ? { detalii: 'trecut în ' + j.rezultat.durata + ' s' } : { ok: false, detalii: 'cod ' + (j.rezultat && j.rezultat.cod) };
          });
        } else {
        // 2. pornire
        const tP = Date.now();
        let rezP = null;
        const pasP = await pas('pornire', async () => {
          const servicii = p.servicii.map(s => {
            const x = { svc: s.svc, ramMB: s.ramMB, cpu: s.cpu, pids: s.pids, env: s.env, volume: s.volume };
            if (s.port) x.port = s.port;
            if (s.publica) x.publica = true;
            if (s.comanda) x.comanda = s.comanda;
            if (s.ca_root) x.ca_root = true;
            if (s.doar_citire !== undefined) x.doar_citire = s.doar_citire;
            return x;
          });
          rezP = await agent('porneste', { id, nivel: p.nivel, servicii });
          return { detalii: rezP.port ? 'port ' + rezP.port + ', tunel ' + rezP.tunel : 'pornit fără port publicat' };
        });
        fisa.pornireMs = Date.now() - tP;
        if (pasP.ok) {
          inst.stare = 'testez'; inst.port = rezP.port || null; inst.tunel = rezP.tunel || null; salveaza();
          // 3. sănătos în cel mult 90 s
          await pas('sănătos', async () => {
            const limita = Date.now() + 90000;
            let stabilDin = 0, ultim = '';
            while (Date.now() < limita) {
              const { containere } = await agent('stare', { id });
              const lista = containere || [];
              if (!lista.length) return { ok: false, detalii: 'niciun container nu rulează' };
              const cazut = lista.find(c => c.stare === 'exited' || c.stare === 'dead' || c.sanatate === 'unhealthy');
              if (cazut) return { ok: false, detalii: cazut.nume + ' s-a oprit' + (cazut.oom ? ' (memorie depășită)' : ' (cod ' + cazut.codIesire + ')') };
              const toate = lista.every(c => c.stare === 'running' && (c.sanatate === '' || c.sanatate === 'healthy'));
              ultim = lista.map(c => c.nume + ': ' + c.stare + (c.sanatate ? '/' + c.sanatate : '')).join('; ');
              if (toate) { if (!stabilDin) stabilDin = Date.now(); if (lista.every(c => c.sanatate === 'healthy') || Date.now() - stabilDin >= 5000) return { detalii: ultim + ' (' + Math.round((Date.now() - (limita - 90000)) / 1000) + ' s)' }; }
              else stabilDin = 0;
              await dormi(2000);
            }
            return { ok: false, detalii: 'nu a devenit sănătos în 90 s (' + ultim + ')' };
          });
          // 4. portul răspunde (doar pentru publicat)
          let url = null;
          if (p.nivel === 'publicat' && rezP.port) {
            url = 'http://' + GAZDA_TUNEL + ':' + rezP.port + '/';
            await pas('port răspunde', async () => {
              let r;
              for (let k = 0; k < 6; k++) { r = await sondeazaPort(rezP.port, 5000); if (r.ok) break; await dormi(3000); }
              return r.ok ? { detalii: 'HTTP ' + r.cod + ' pe ' + url } : { ok: false, detalii: 'nu răspunde pe ' + url + ': ' + r.eroare };
            });
          }
          // 5. RAM
          try {
            const st = await agent('statistici', { id });
            fisa.ramMB = Math.round((st.statistici || []).reduce((a, s) => a + parseMem(s.mem), 0));
          } catch { /* fără RAM în fișă */ }
          // 6. teste proiect (dacă planul are `test`)
          if (p.test) {
            await pas('teste proiect', async () => {
              const { job } = await agent('testeaza', { id, serviciu: { svc: p.test.svc, comanda: p.test.comanda, ramMB: 768 }, timeout: p.test.timeout });
              const j = await asteaptaJob(job, { laJurnal, timeoutMs: (p.test.timeout + 60) * 1000 });
              return j.rezultat && j.rezultat.trecut ? { detalii: 'trecut în ' + j.rezultat.durata + ' s' } : { ok: false, detalii: 'cod ' + (j.rezultat && j.rezultat.cod) };
            });
          }
          // 7. captură (opțională)
          if (url && typeof ext.capturaFn === 'function' && critic()) {
            const r = await pas('captură', async () => { fisa.captura = await ext.capturaFn(url); return { detalii: fisa.captura ? 'salvată' : 'goală' }; }, false);
            if (!r.ok) fisa.captura = null;
          }
        }
        // 8. ultimele 40 de linii de log
        try {
          const toate = [];
          for (const s of p.servicii) {
            const r = await agent('loguri', { id, svc: s.svc, n: 40 });
            for (const l of r.linii || []) toate.push(p.servicii.length > 1 ? '[' + s.svc + '] ' + l : l);
          }
          fisa.loguri = toate.slice(-40);
        } catch { /* fără loguri */ }
        }
      } else {
        fisa.loguri = (inst.jurnal || []).slice(-40);
      }
      fisa.trecut = critic() && fisa.pasi.length > 0;
    } catch (e) {
      fisa.pasi.push({ nume: 'eroare', ok: false, detalii: e.message, ms: 0, critic: true });
      fisa.trecut = false;
    }

    inst.fise = [fisa].concat(inst.fise || []).slice(0, 10);
    if (fisa.trecut) { inst.stare = p.unealta ? 'oprit' : 'ruleaza'; inst.eroare = null; }
    else {
      const rau = fisa.pasi.find(x => !x.ok && x.critic !== false);
      inst.stare = 'picat'; inst.eroare = rau ? rau.nume + ': ' + rau.detalii : 'Testul a eșuat.';
      try { await agent('control', { id, op: 'opreste' }); } catch { /* poate nu rulează nimic */ }
      try { if (typeof notify === 'function') notify('Forja · test picat', id + ' — ' + inst.eroare, { kind: 'forja', url: '/#forja=lab', tag: 'forja-lab-' + id }); } catch { /* notificarea nu strică */ }
    }
    salveaza();
    return fisa;
  }

  // ----- operații simple -----
  async function control(id, op) {
    const inst = cere(id);
    if (!['opreste', 'reporneste', 'pauza', 'reluare', 'porneste'].includes(op)) throw err(400, 'Operație necunoscută.');
    const r = await agent('control', { id, op });
    inst.stare = op === 'opreste' ? 'oprit' : op === 'pauza' ? 'pauza' : 'ruleaza';
    inst.ultimaFolosire = Date.now();
    salveaza();
    return r;
  }

  async function stare() {
    let containere = [], agentOk = true, eroareAgent = null;
    try { containere = (await agent('stare', {})).containere || []; } catch (e) { agentOk = false; eroareAgent = e.message; }
    return {
      agentOk, eroareAgent, buget: buget(),
      instalari: D.instalari.map(i => Object.assign({}, rezumatInstalare(i), { containere: containere.filter(c => c.nume.startsWith('forja-' + i.id + '-')) }))
    };
  }
  const rezumatInstalare = i => ({ id: i.id, sursa: i.sursa, stare: i.stare, nivel: i.nivel, eroare: i.eroare || null, port: i.port || null, tunel: i.tunel || null,
    ultimaFolosire: i.ultimaFolosire, oprireAutomataOre: i.oprireAutomataOre, ultimaFisa: (i.fise || [])[0] ? { t: i.fise[0].t, trecut: i.fise[0].trecut, ramMB: i.fise[0].ramMB } : null,
    riscuriMari: (i.riscuri || []).filter(r => r.gravitate === 'mare').length });
  const rezumat = () => ({ instalari: D.instalari.length, rulează: D.instalari.filter(i => i.stare === 'ruleaza').length,
    ramMB: D.instalari.filter(i => i.stare === 'ruleaza').reduce((a, i) => a + ((i.plan && i.plan.ramTotalMB) || 0), 0) });

  async function statistici(id) {
    cere(id);
    const r = await agent('statistici', { id });
    return { statistici: r.statistici || [], ramMB: Math.round((r.statistici || []).reduce((a, s) => a + parseMem(s.mem), 0)), buget: r.buget, memDisponibilaMB: r.memDisponibilaMB };
  }

  async function loguri(id, svc, de) {
    cere(id);
    const p = { id, svc: svc || 'app', n: 200 };
    if (de) p.de = String(de);
    return agent('loguri', p);
  }

  async function sterge(id) {
    const inst = cere(id);
    const { job } = await agent('sterge', { id });
    const j = await asteaptaJob(job, { timeoutMs: 10 * 60 * 1000 });
    D.instalari = D.instalari.filter(i => i !== inst);
    salveaza();
    return j.rezultat || {};
  }

  async function instantaneu(id) {
    cere(id);
    const { job } = await agent('instantaneu', { id });
    return (await asteaptaJob(job, { timeoutMs: 10 * 60 * 1000 })).rezultat;
  }

  async function restaurare(id, nume) {
    cere(id);
    if (!RE_INSTANTANEU.test(String(nume || ''))) throw err(400, 'Nume de instantaneu invalid.');
    const { job } = await agent('restaurare', { id, instantaneu: nume });
    return (await asteaptaJob(job, { timeoutMs: 10 * 60 * 1000 })).rezultat;
  }

  // ----- rute (toate cer admin) -----
  async function rute(route, url, req, res, json, bodyJson, eAdmin) {
    if (!String(route).startsWith('/forja/lab/')) return false;
    const admin = typeof eAdmin === 'function' ? eAdmin() : eAdmin;
    if (!admin) { json(res, 403, { eroare: 'Doar administratorul poate folosi Laboratorul.' }); return true; }
    const sub = route.slice('/forja/lab/'.length).replace(/\/+$/, '');
    const q = url && url.searchParams ? url.searchParams : new URLSearchParams(String(url || '').split('?')[1] || '');
    const get = req.method === 'GET';
    try {
      if (get && sub === 'stare') return json(res, 200, await stare()), true;
      if (get && sub === 'instalare') {
        const i = cere(q.get('id'));
        return json(res, 200, i), true;
      }
      if (get && sub === 'statistici') return json(res, 200, await statistici(q.get('id'))), true;
      if (get && sub === 'loguri') return json(res, 200, await loguri(q.get('id'), q.get('svc'), q.get('de'))), true;
      if (get && sub === 'instantanee') { cere(q.get('id')); const r = await agent('instantanee', { id: q.get('id') }); return json(res, 200, { instantanee: r.instantanee || [] }), true; }
      if (req.method !== 'POST') { json(res, 404, { eroare: 'Rută necunoscută.' }); return true; }
      const b = (await bodyJson(req)) || {};
      if (sub === 'analiza') {
        const sursa = valideazaSursa(b.sursa);
        const id = b.id ? String(b.id) : idNou(sursa);
        if (!RE_ID.test(id)) throw err(400, 'Nume de instalare invalid.');
        const ex = gaseste(id);
        if (ex && ['construire', 'pornire', 'testez', 'analizez'].includes(ex.stare)) throw err(409, 'Instalarea e ocupată acum.');
        analiza(id, sursa).catch(e => jurnal('laborator: analiza ' + id + ' a eșuat: ' + e.message));
        return json(res, 202, { ok: true, id }), true;
      }
      if (sub === 'aproba') {
        const i = cere(b.id);
        const p = planCurat(b.plan || i.plan);           // validare sincronă: erorile ajung la utilizator
        if (['analizez', 'construire', 'pornire', 'testez'].includes(i.stare)) throw err(409, 'Instalarea e ocupată acum.');
        aproba(b.id, p).catch(e => jurnal('laborator: aprobare ' + b.id + ' a eșuat: ' + e.message));
        return json(res, 202, { ok: true, id: b.id }), true;
      }
      if (sub === 'control') return json(res, 200, await control(b.id, b.op)), true;
      if (sub === 'sterge') return json(res, 200, await sterge(b.id)), true;
      if (sub === 'instantaneu') return json(res, 200, await instantaneu(b.id)), true;
      if (sub === 'restaurare') return json(res, 200, await restaurare(b.id, b.nume)), true;
      json(res, 404, { eroare: 'Rută necunoscută.' });
      return true;
    } catch (e) {
      json(res, Number.isInteger(e.cod) ? e.cod : 500, { eroare: e.message });
      return true;
    }
  }

  const api = { agent, asteaptaJob, analiza, plan, aproba, control, stare, rezumat, statistici, loguri, sterge, instantaneu, restaurare, rute, idNou, buget, instalari: () => D.instalari, salveaza, riscAi: null };
  Object.defineProperty(api, 'capturaFn', { get: () => ext.capturaFn, set: f => { ext.capturaFn = typeof f === 'function' ? f : null; }, enumerable: true });
  return api;
};
