'use strict';
// Forja: surse de tip „hub”: Hugging Face, Docker Hub, awesome-selfhosted.
// STATE: se ia din parametrul `stateDir` (preferat), apoi din `db.stateDir`, `db.dir` (dacă e deja
// dosarul forja/, se folosește direct), apoi process.env.STATE, apoi /state.
const fs = require('fs');
const path = require('path');
const { extrageGithub, cheieUrl } = require('./comunitate');

const MIN = 60 * 1000, ORA = 60 * MIN, ZI = 24 * ORA;
const RAW = 'https://raw.githubusercontent.com/awesome-selfhosted/awesome-selfhosted-data/master/software/';

// Parser YAML minimal pe linii: chei de nivel 0 cu scalar, scalar-bloc (> sau |) sau listă cu „- ”.
function parseazaYaml(text) {
  const rez = {};
  const linii = String(text || '').replace(/\r/g, '').split('\n');
  const curata = (v) => {
    v = v.trim();
    if (v.length >= 2 && v[0] === "'" && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
    if (v.length >= 2 && v[0] === '"' && v.endsWith('"')) return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    return v.replace(/\s+#.*$/, '');
  };
  for (let i = 0; i < linii.length; i++) {
    const m = linii[i].match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (!m) continue;
    const cheie = m[1], val = m[2].trim();
    if (/^[>|][+-]?$/.test(val) || val === '') {
      const bucati = [], lista = [];
      let j = i + 1;
      for (; j < linii.length && (/^\s/.test(linii[j]) || linii[j] === ''); j++) {
        const l = linii[j];
        const li = l.match(/^\s*-\s+(.*)$/);
        if (li && val === '') lista.push(curata(li[1]));
        else if (l.trim()) bucati.push(l.trim());
      }
      if (val === '' && lista.length) rez[cheie] = lista;
      else if (val !== '') rez[cheie] = bucati.join(val[0] === '|' ? '\n' : ' ');
      else if (bucati.length) rez[cheie] = bucati.join(' '); // scalar simplu pe mai multe rânduri
      i = j - 1;
    } else {
      // continuarea unui scalar simplu pe rândurile următoare, indentate (fără „- ” și fără „cheie:”)
      let v = curata(val), j = i + 1;
      if (!/^['"]/.test(val)) {
        while (j < linii.length && /^\s+\S/.test(linii[j]) && !/^\s*-\s/.test(linii[j]) && !/^\s+[A-Za-z_][\w]*:/.test(linii[j])) {
          v += ' ' + linii[j].trim(); j++;
        }
        i = j - 1;
      }
      rez[cheie] = v;
    }
  }
  return rez;
}

module.exports = ({ http, db, log, topicuri, stateDir } = {}) => {
  const L = (m) => { try { typeof log === 'function' ? log(m) : log?.warn?.(m); } catch { /* fără log */ } };
  const dosar = (() => {
    if (stateDir) return path.join(stateDir, 'forja');
    if (db && db.stateDir) return path.join(db.stateDir, 'forja');
    if (db && typeof db.dir === 'string') return db.dir;
    return path.join(process.env.STATE || '/state', 'forja');
  })();
  const fisierLista = path.join(dosar, 'awesome-lista.json');
  const teme = Array.isArray(topicuri) && topicuri.length ? topicuri : ['selfhosted', 'homelab', 'llm'];
  // Rotația topicurilor Docker Hub se păstrează în rotatie.json (cheia „hub”), peste reporniri.
  const fRot = path.join(dosar, 'rotatie.json');
  let rotatie = 0;
  try { rotatie = Math.max(0, parseInt(JSON.parse(fs.readFileSync(fRot, 'utf8')).hub, 10) || 0); } catch { /* prima pornire */ }
  function salveazaRotatia() {
    try {
      let j = {};
      try { j = JSON.parse(fs.readFileSync(fRot, 'utf8')) || {}; } catch { /* fișier nou */ }
      j.hub = rotatie;
      fs.mkdirSync(dosar, { recursive: true });
      fs.writeFileSync(fRot + '.tmp', JSON.stringify(j));
      fs.renameSync(fRot + '.tmp', fRot);
    } catch (e) { L('forja/dockerhub: rotația nu s-a salvat: ' + (e && e.message)); }
  }

  function huggingFace(lista, spatii) {
    const rez = [];
    if (!Array.isArray(lista)) return rez;
    for (const it of lista) {
      if (!it || typeof it.id !== 'string') continue;
      const [owner, nume] = it.id.includes('/') ? it.id.split('/') : [null, it.id];
      const etichete = Array.isArray(it.tags) ? it.tags.filter((t) => typeof t === 'string' && !/^region:/.test(t)) : [];
      const lic = etichete.find((t) => t.startsWith('license:'));
      const parti = [spatii ? 'Space Hugging Face' : 'Model Hugging Face'];
      if (it.pipeline_tag) parti.push(it.pipeline_tag);
      if (spatii && it.sdk) parti.push(it.sdk);
      const alte = etichete.filter((t) => !t.includes(':')).slice(0, 4);
      if (alte.length) parti.push(alte.join(', '));
      rez.push({
        cheie: 'hf:' + (spatii ? 'spaces/' : '') + it.id.toLowerCase(),
        nume, owner, repo: nume,
        url: 'https://huggingface.co/' + (spatii ? 'spaces/' : '') + it.id,
        descriere: parti.join(' · '),
        topicuri: etichete.slice(0, 8),
        stele: Number(it.likes) || 0,
        licenta: lic ? lic.slice(8) : null,
        creat: it.createdAt || null,
        categorii: ['ai'],
        surse: ['hf'],
      });
    }
    return rez;
  }

  async function hf() {
    const rez = [];
    for (const [cale, spatii] of [['models', false], ['spaces', true]]) {
      try {
        const r = await http.get('https://huggingface.co/api/' + cale + '?sort=trendingScore&limit=50',
          { sursa: 'hf', json: true, ttl: ORA });
        if (r && r.status === 200 && Array.isArray(r.data)) rez.push(...huggingFace(r.data, spatii));
        else L('forja/hf ' + cale + ': status ' + (r && r.status));
      } catch (e) { L('forja/hf ' + cale + ': ' + (e && e.message)); }
    }
    return rez;
  }

  async function dockerHub() {
    const rez = [], vazute = new Set();
    const alese = [];
    for (let i = 0; i < Math.min(2, teme.length); i++) alese.push(teme[(rotatie % teme.length + i) % teme.length]);
    rotatie = (rotatie + 2) % teme.length;
    salveazaRotatia();
    for (const tema of alese) {
      try {
        const r = await http.get('https://hub.docker.com/v2/search/repositories/?query=' + encodeURIComponent(tema) + '&page_size=25',
          { sursa: 'dockerhub', json: true, ttl: ZI });
        const rezultate = r && r.status === 200 && r.data && r.data.results;
        if (!Array.isArray(rezultate)) { L('forja/dockerhub ' + tema + ': status ' + (r && r.status)); continue; }
        for (const it of rezultate) {
          if (!it || typeof it.repo_name !== 'string') continue;
          const nume = it.repo_name;
          const [ns, n] = nume.includes('/') ? nume.split('/') : ['library', nume];
          const desc = it.short_description || '';
          if (!((Number(it.star_count) || 0) >= 5 || (Number(it.pull_count) || 0) >= 50000)) continue;
          const gh = extrageGithub(desc) || extrageGithub(it.source);
          const cheie = gh ? 'gh:' + gh : 'dh:' + (ns + '/' + n).toLowerCase();
          const urlHub = ns === 'library' ? 'https://hub.docker.com/_/' + n : 'https://hub.docker.com/r/' + ns + '/' + n;
          if (vazute.has(cheie)) continue;
          vazute.add(cheie);
          rez.push({
            cheie,
            nume: gh ? gh.split('/')[1] : n,
            owner: gh ? gh.split('/')[0] : ns,
            repo: gh ? gh.split('/')[1] : n,
            url: gh ? 'https://github.com/' + gh : urlHub,
            homepage: gh ? urlHub : null,
            descriere: desc,
            stele: Number(it.star_count) || 0,
            pulls: Number(it.pull_count) || 0,
            categorii: [],
            surse: ['dockerhub'],
            ...(gh ? {} : { slab: true }),
          });
        }
      } catch (e) { L('forja/dockerhub ' + tema + ': ' + (e && e.message)); }
    }
    return rez;
  }

  function citesteLista() {
    try {
      const j = JSON.parse(fs.readFileSync(fisierLista, 'utf8'));
      const lista = Array.isArray(j) ? j : j.lista;
      return Array.isArray(lista) ? { t: Array.isArray(j) ? 0 : (j.t || 0), lista } : null;
    } catch { return null; }
  }
  function scrieLista(lista, t) {
    try {
      fs.mkdirSync(dosar, { recursive: true });
      const tmp = fisierLista + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ t, lista }));
      fs.renameSync(tmp, fisierLista);
    } catch (e) { L('forja/awesome: nu pot salva lista: ' + (e && e.message)); }
  }

  function dinYaml(y) {
    if (!y || !y.name) return null;
    const sursa = typeof y.source_code_url === 'string' ? y.source_code_url : '';
    const gh = extrageGithub(sursa);
    const site = typeof y.website_url === 'string' ? y.website_url : '';
    const k = gh ? { cheie: 'gh:' + gh } : (cheieUrl(sursa || site) ? { cheie: cheieUrl(sursa || site) } : null);
    if (!k) return null;
    const lista = (v) => Array.isArray(v) ? v : (v ? [v] : []);
    const p = {
      cheie: k.cheie,
      nume: String(y.name),
      owner: gh ? gh.split('/')[0] : null,
      repo: gh ? gh.split('/')[1] : null,
      url: gh ? 'https://github.com/' + gh : (sursa || site),
      homepage: site || null,
      descriere: y.description || '',
      licenta: lista(y.licenses)[0] || null,
      topicuri: [...lista(y.tags), ...lista(y.platforms).map((x) => String(x).toLowerCase())],
      categorii: ['selfhosted'],
      surse: ['awesome-selfhosted'],
    };
    if (y.stargazers_count !== undefined && !isNaN(Number(y.stargazers_count))) p.stele = Number(y.stargazers_count);
    if (y.archived === 'true') p.arhivat = true;
    return p;
  }

  async function awesome() {
    const salvata = citesteLista();
    if (salvata && salvata.t && Date.now() - salvata.t < 20 * ORA) return [];
    const r = await http.get('https://api.github.com/repos/awesome-selfhosted/awesome-selfhosted-data/git/trees/master?recursive=1',
      { sursa: 'github-core', json: true, ttl: ZI });
    const arbore = r && r.status === 200 && r.data && r.data.tree;
    if (!Array.isArray(arbore)) { L('forja/awesome: arbore indisponibil (status ' + (r && r.status) + ')'); return []; }
    const acum = fisiereYml(arbore);
    if (!salvata) { scrieLista(acum, Date.now()); return []; } // prima dată doar salvăm lista
    const avute = new Set(salvata.lista);
    const noi = acum.filter((f) => !avute.has(f)).slice(0, 20);
    const rez = [], terminate = [];
    for (const f of noi) {
      try {
        const rr = await http.get(RAW + encodeURIComponent(f), { sursa: 'raw', json: false, ttl: ZI });
        if (!rr || rr.status === 0) continue; // buget/eroare: rămâne „nou” pentru data viitoare
        terminate.push(f);
        if (rr.status !== 200 || typeof rr.data !== 'string') continue;
        const p = dinYaml(parseazaYaml(rr.data));
        if (p) rez.push(p);
      } catch (e) { L('forja/awesome ' + f + ': ' + (e && e.message)); }
    }
    const nouaLista = acum.filter((f) => avute.has(f) || terminate.includes(f));
    scrieLista(nouaLista, Date.now());
    return rez;
  }
  function fisiereYml(arbore) {
    return arbore.filter((x) => x && x.type === 'blob' && /^software\/[^/]+\.yml$/.test(x.path))
      .map((x) => x.path.slice('software/'.length));
  }

  async function colecteaza() {
    const rez = [];
    for (const f of [hf, dockerHub, awesome]) {
      try { rez.push(...await f()); } catch (e) { L('forja/hub: ' + (e && e.message)); }
    }
    return rez;
  }

  return { colecteaza, hf, dockerHub, awesome };
};

module.exports.parseazaYaml = parseazaYaml;
