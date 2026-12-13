'use strict';
// Forja · sursa GitHub: căutare rotită, trending, analiză adâncă (detalii), reîmprospătare stele.
// Toate cererile trec prin http.js (bugete, cache, UA); aici nu se face niciun fetch direct.

const fs = require('fs');
const path = require('path');

const TOPICURI_IMPLICITE = ['self-hosted', 'llm', 'local-llm', 'cli', 'home-automation', 'android', 'devtools'];
const ZI = 86400000;
const RAW = 'https://raw.githubusercontent.com';

const zi = (t) => new Date(t).toISOString().slice(0, 10);

const ENTITATI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeaza(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(n); } catch { return m; }
    }
    return ENTITATI[e.toLowerCase()] ?? m;
  });
}
const text = (html) => decodeaza(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const numar = (s) => { const n = parseInt(String(s || '').replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : null; };

// „gh:owner/repo” -> {owner, repo}
function dinCheie(cheie) {
  const m = /^gh:([^/]+)\/(.+)$/.exec(String(cheie || ''));
  return m ? { owner: m[1], repo: m[2] } : null;
}

// Un element din răspunsul de căutare GitHub -> ProiectParțial.
function dinElement(it) {
  if (!it || !it.full_name || !it.owner) return null;
  const spdx = it.license && it.license.spdx_id;
  return {
    cheie: 'gh:' + it.full_name.toLowerCase(),
    nume: it.name,
    owner: it.owner.login,
    repo: it.name,
    url: it.html_url,
    descriere: it.description || '',
    limbaj: it.language || null,
    licenta: spdx && spdx !== 'NOASSERTION' ? spdx : null,
    topicuri: Array.isArray(it.topics) ? it.topics : [],
    stele: it.stargazers_count || 0,
    forkuri: it.forks_count || 0,
    issuesDeschise: it.open_issues_count || 0,
    creat: it.created_at || null,
    ultimPush: it.pushed_at || null,
    arhivat: !!it.archived,
    homepage: it.homepage || null,
    surse: ['github-search'],
  };
}

// ---------- trending ----------
function parseazaTrending(html) {
  const out = [];
  const bucati = String(html || '').split(/<article[^>]*class="[^"]*\bBox-row\b[^"]*"[^>]*>/).slice(1);
  for (const b of bucati) {
    const h2 = /<h2[\s\S]*?<\/h2>/.exec(b);
    if (!h2) continue;
    const m = /href="\/([^"\/?#]+)\/([^"\/?#]+)"/.exec(h2[0]);
    if (!m) continue;
    const [, owner, repo] = m;
    const p = /<p(?=[\s>])[^>]*>([\s\S]*?)<\/p>/.exec(b);
    const lb = /itemprop="programmingLanguage"[^>]*>([^<]+)</.exec(b);
    const st = /href="[^"]*\/stargazers"[\s\S]*?<\/svg>\s*([\d,.\s]+?)\s*<\/a>/.exec(b);
    const fk = /href="[^"]*\/(?:forks|network\/members)"[\s\S]*?<\/svg>\s*([\d,.\s]+?)\s*<\/a>/.exec(b);
    const ca = /([\d,.]+)\s+stars?\s+(?:today|this week|this month)/i.exec(b);
    const pr = {
      cheie: 'gh:' + (owner + '/' + repo).toLowerCase(),
      nume: repo, owner, repo,
      url: 'https://github.com/' + owner + '/' + repo,
      descriere: p ? text(p[1]) : '',
      limbaj: lb ? decodeaza(lb[1]).trim() : null,
      surse: ['trending'],
    };
    if (st) pr.stele = numar(st[1]);
    if (fk) pr.forkuri = numar(fk[1]);
    if (ca) pr.trendingCastig = numar(ca[1]);
    out.push(pr);
  }
  return out;
}

// ---------- analiza arborelui ----------
const RE_TEST_DIR = /^(tests?|__tests__|spec)$/i;
function analizeazaArbore(tree) {
  const r = { areDockerfile: false, areCompose: false, areTeste: false, areCI: false, areDocs: false };
  for (const e of tree || []) {
    const path = String(e.path || '');
    const seg = path.split('/');
    const baza = seg[seg.length - 1];
    const blob = e.type !== 'tree';
    if (seg.length <= 3 && blob) {
      if (/^dockerfile(\..+)?$/i.test(baza) || /\.dockerfile$/i.test(baza)) r.areDockerfile = true;
      if (/^(docker-)?compose[^/]*\.ya?ml$/i.test(baza)) r.areCompose = true;
    }
    if (!r.areTeste) {
      if (seg.slice(0, blob ? -1 : seg.length).some((s) => RE_TEST_DIR.test(s))) r.areTeste = true;
      else if (blob && (/_test\.go$/.test(baza) || /^test_.*\.py$/.test(baza) || /\.(test|spec)\.[jt]sx?$/.test(baza))) r.areTeste = true;
    }
    if (path.startsWith('.github/workflows/') || path === '.gitlab-ci.yml') r.areCI = true;
    if (/^docs?(\/|$)/i.test(path)) r.areDocs = true;
  }
  return r;
}

// ---------- README ----------
const RE_BADGE = /shields\.io|badge|badgen|travis-ci|codecov|coveralls|circleci|star-history|sponsors|opencollective|buymeacoffee|ko-fi|api\.codacy|img\.youtube|visitor/i;

function imagineDinReadme(md, owner, repo) {
  const gasite = [];
  const re1 = /!\[[^\]]*\]\(\s*<?([^)\s>]+)/g;
  const re2 = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re1.exec(md))) gasite.push([m.index, m[1]]);
  while ((m = re2.exec(md))) gasite.push([m.index, m[1]]);
  gasite.sort((a, b) => a[0] - b[0]);
  const bune = gasite.map((g) => decodeaza(g[1])).filter((u) => !RE_BADGE.test(u));
  // întâi o imagine raster (captură, logo mare); un .svg doar ca rezervă
  const u = bune.find((x) => !/\.svg(\?|$)/i.test(x)) || bune[0];
  if (!u) return null;
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith('//')) return 'https:' + u;
  if (/^(data|mailto|javascript):/i.test(u)) return null;
  return RAW + '/' + owner + '/' + repo + '/HEAD/' + u.replace(/^(\.\/)+/, '').replace(/^\/+/, '').replace(/[?#].*$/, '');
}

function inceputReadme(md, n = 1500) {
  let s = String(md || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')   // imagini și badge-uri
    .replace(/!\[[^\]]*\]\[[^\]]*\]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1 ')
    .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1 ');
  s = decodeaza(s).replace(/^\s*(\[[^\]]+\]:\s.*)$/gm, ' ').replace(/[#*_`>|~]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.slice(0, n);
}

function ramDinReadme(md, limbaj) {
  const m = /(\d+(?:[.,]\d+)?) ?(GB|MB) (?:of )?RAM/i.exec(md || '');
  if (m) {
    const v = parseFloat(m[1].replace(',', '.'));
    return Math.round(/gb/i.test(m[2]) ? v * 1024 : v);
  }
  const l = String(limbaj || '').toLowerCase();
  if (l === 'go' || l === 'rust') return 128;
  if (['javascript', 'typescript', 'python', 'node'].includes(l)) return 384;
  if (['java', 'kotlin', 'scala'].includes(l)) return 768;
  return 256;
}

function cereGPU(md) {
  const s = String(md || '');
  if (!/cuda|nvidia gpu|requires? a gpu|vram/i.test(s)) return false;
  return !/cpu[- ]only|optional gpu|gpu (is )?optional|optionally.{0,20}gpu/i.test(s);
}

// ---------- releases.atom ----------
function parseazaAtom(xml, acum) {
  const intrari = String(xml || '').split('<entry>').slice(1);
  let ultim = null, n90 = 0;
  for (const e of intrari) {
    const m = /<updated>([^<]+)<\/updated>/.exec(e);
    if (!m) continue;
    const t = Date.parse(m[1]);
    if (!Number.isFinite(t)) continue;
    if (ultim === null || t > Date.parse(ultim)) ultim = m[1].trim();
    if (acum - t <= 90 * ZI && t <= acum + ZI) n90++;
  }
  return { ultimRelease: ultim, releaseuri90z: n90 };
}

module.exports = ({ http, db, log, topicuri, stateDir }) => {
  const lg = (...a) => { try { (log || console.log)('[forja/github]', ...a); } catch {} };
  const TOP = Array.isArray(topicuri) && topicuri.length ? topicuri : TOPICURI_IMPLICITE;
  // Rotația se păstrează pe disc (STATE/forja/rotatie.json, cheia „github”), ca repornirile containerului
  // să nu reia mereu aceleași căutări. Fără stateDir (teste) rămâne doar în memorie.
  const fRot = stateDir ? path.join(stateDir, 'forja', 'rotatie.json') : null;
  let rotatie = 0;
  try { if (fRot) rotatie = Math.max(0, parseInt(JSON.parse(fs.readFileSync(fRot, 'utf8')).github, 10) || 0); } catch { /* prima pornire */ }
  function salveazaRotatia() {
    if (!fRot) return;
    try {
      let j = {};
      try { j = JSON.parse(fs.readFileSync(fRot, 'utf8')) || {}; } catch { /* fișier nou */ }
      j.github = rotatie;
      fs.mkdirSync(path.dirname(fRot), { recursive: true });
      fs.writeFileSync(fRot + '.tmp', JSON.stringify(j));
      fs.renameSync(fRot + '.tmp', fRot);
    } catch (e) { lg('rotația nu s-a salvat', e.message); }
  }

  // Lista rotită de căutări, construită la fiecare rundă (datele se schimbă).
  function cautari(acum) {
    const d = (zile) => zi(acum - zile * ZI);
    return [
      `created:>${d(7)} stars:>30`,
      `created:>${d(30)} stars:>200`,
      ...['rust', 'go', 'python', 'typescript'].map((l) => `language:${l} created:>${d(14)} stars:>20`),
      `topic:self-hosted pushed:>${d(3)}`,
      `topic:llm created:>${d(30)}`,
      ...TOP.map((t) => `pushed:>${d(2)} stars:>1000 topic:${t}`),
    ];
  }

  async function cauta(q) {
    const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=100';
    return http.get(url, { sursa: 'github-search', json: true, ttl: 20 * 60 * 1000 });
  }

  async function colecteaza() {
    const lista = cautari(Date.now());
    const gasite = new Map();
    for (let i = 0; i < 3; i++) {
      const q = lista[(rotatie % lista.length + i) % lista.length];
      let r;
      try { r = await cauta(q); } catch (e) { lg('căutare eșuată', e.message); continue; }
      if (!r || r.status === 0) { lg('căutare refuzată (buget/rețea)'); break; }
      if (r.status !== 200 || !r.data || !Array.isArray(r.data.items)) { lg('căutare cu status', r.status); continue; }
      for (const it of r.data.items) {
        const p = dinElement(it);
        if (p && !gasite.has(p.cheie)) gasite.set(p.cheie, p);
      }
    }
    rotatie = (rotatie + 3) % lista.length;
    salveazaRotatia();
    return [...gasite.values()];
  }

  async function trending(perioada) {
    const since = perioada === 'weekly' ? 'weekly' : 'daily';
    const r = await http.get('https://github.com/trending?since=' + since, { sursa: 'trending', json: false, ttl: 2 * 3600 * 1000 });
    if (!r || r.status !== 200 || typeof r.data !== 'string') return [];
    return parseazaTrending(r.data);
  }

  async function citesteReadme(o, r) {
    for (const nume of ['README.md', 'readme.md', 'README.rst']) {
      const x = await http.get(`${RAW}/${o}/${r}/HEAD/${nume}`, { sursa: 'raw', json: false, ttl: 6 * 3600 * 1000 });
      if (x && x.status === 200 && x.data != null) return String(x.data);
      if (!x || x.status !== 404) return null; // eroare/buget: nu mai încerca alte nume
    }
    return null;
  }

  // Analiza adâncă; întoarce un Proiect parțial sau null dacă nu s-a putut afla nimic.
  async function detalii(p, opt) {
    const acum = (opt && opt.acum) || Date.now();
    const k = p && p.owner && p.repo ? { owner: p.owner, repo: p.repo } : dinCheie(p && p.cheie);
    if (!k) return null;
    const { owner: o, repo: r } = k;
    const baza = `https://api.github.com/repos/${o}/${r}`;
    const [rep, arb] = [
      await http.get(baza, { sursa: 'github-core', json: true, ttl: 3600 * 1000 }),
      await http.get(baza + '/git/trees/HEAD?recursive=1', { sursa: 'github-core', json: true, ttl: 3600 * 1000 }),
    ];
    const repoOk = rep && rep.status === 200 && rep.data && typeof rep.data === 'object';
    const arbOk = arb && arb.status === 200 && arb.data && Array.isArray(arb.data.tree);
    const md = await citesteReadme(o, r);
    const atom = await http.get(`https://github.com/${o}/${r}/releases.atom`, { sursa: 'raw', json: false, ttl: 6 * 3600 * 1000 });
    const atomOk = atom && atom.status === 200 && typeof atom.data === 'string';
    if (!repoOk && !arbOk && md == null && !atomOk) return null;

    const out = {};
    if (repoOk) {
      const x = dinElement(rep.data);
      if (x) { delete x.surse; delete x.cheie; Object.assign(out, x); }
    }
    const homepage = out.homepage || (p && p.homepage) || null;
    const limbaj = out.limbaj || (p && p.limbaj) || null;
    const ar = arbOk ? analizeazaArbore(arb.data.tree) : { areDockerfile: false, areCompose: false, areTeste: false, areCI: false, areDocs: false };
    if (homepage) ar.areDocs = true;
    const rel = atomOk ? parseazaAtom(atom.data, acum) : { ultimRelease: null, releaseuri90z: 0 };
    out.detalii = {
      t: acum,
      ...ar,
      readmeLungime: md ? md.length : 0,
      cereGPU: cereGPU(md),
      ramEstimatMB: ramDinReadme(md, limbaj),
      arhitecturi: ['amd64'],
      ultimRelease: rel.ultimRelease,
      releaseuri90z: rel.releaseuri90z,
      contribuitori: null,
    };
    if (md) {
      out.imagine = imagineDinReadme(md, o, r);
      out.readmeInceput = inceputReadme(md);
    }
    return out;
  }

  // Stele curente pentru o listă de chei `gh:`; fără token, prin căutare cu ≤ 8 repo/cerere.
  // (Calea GraphQL cu token cere POST în http.js; deocamdată se folosește mereu căutarea.)
  async function reimprospateazaStele(chei) {
    const rez = {};
    const lista = (chei || []).filter((c) => dinCheie(c));
    for (let i = 0; i < lista.length; i += 8) {
      const grup = lista.slice(i, i + 8);
      const q = grup.map((c) => 'repo:' + c.slice(3)).join(' ');
      const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) + '&per_page=100';
      let r;
      try { r = await http.get(url, { sursa: 'github-search', json: true, ttl: 10 * 60 * 1000 }); } catch (e) { lg('stele eșuate', e.message); continue; }
      if (!r || r.status === 0) { lg('stele: buget epuizat, opresc'); break; }
      if (r.status !== 200 || !r.data || !Array.isArray(r.data.items)) continue;
      for (const it of r.data.items) {
        if (it && it.full_name) rez['gh:' + it.full_name.toLowerCase()] = it.stargazers_count || 0;
      }
    }
    return rez;
  }

  return { colecteaza, trending, detalii, reimprospateazaStele };
};
module.exports._intern = { parseazaTrending, analizeazaArbore, imagineDinReadme, inceputReadme, ramDinReadme, cereGPU, parseazaAtom, dinElement };
