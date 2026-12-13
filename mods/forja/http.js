'use strict';
// Client HTTP Forja: User-Agent, timeout, cache pe disc cu ETag/Last-Modified,
// bugete pe sursă (fereastră glisantă) și pauză la 403/429.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UA = 'Forja/1.0 (Mozaic personal)';
const ORA = 3600e3, MIN = 60e3;
const TIMEOUT = 20000;

// limita și fereastra pentru fiecare sursă
const BUGETE = {
  'github-core': { limita: 50, fereastra: ORA },      // 4000 cu token
  'github-search': { limita: 8, fereastra: MIN },
  trending: { limita: 4, fereastra: ORA },
  hn: { limita: 30, fereastra: ORA },
  lobsters: { limita: 6, fereastra: ORA },
  hf: { limita: 60, fereastra: ORA },
  dockerhub: { limita: 60, fereastra: ORA },
  raw: { limita: 300, fereastra: ORA }
};

module.exports = (STATE, opts) => {
  opts = opts || {};
  const dir = path.join(STATE, 'forja');
  const cacheDir = path.join(dir, 'cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const bugete = Object.assign({}, BUGETE, opts.bugete || {}); // opts.bugete: pentru teste
  const ferestre = {};   // sursa -> [t cereri]
  const pauze = {};      // sursa -> t până când e în pauză
  const erori = {};      // sursa -> ultima eroare
  const ratelimit = {};  // sursa -> {remaining, reset}

  let tokMemo = { t: 0, v: null };
  function token() {
    if (Date.now() - tokMemo.t < 60000) return tokMemo.v;
    let v = null;
    try { v = fs.readFileSync(path.join(dir, 'github.token'), 'utf8').trim() || null; } catch (_) {}
    tokMemo = { t: Date.now(), v };
    return v;
  }

  function limitaEfectiva(sursa) {
    const b = bugete[sursa];
    if (!b) return null;
    if (sursa === 'github-core' && token() && !(opts.bugete && opts.bugete[sursa])) return { limita: 4000, fereastra: ORA };
    return b;
  }
  function curata(sursa) {
    const b = limitaEfectiva(sursa);
    const w = ferestre[sursa] || (ferestre[sursa] = []);
    if (b) { const lim = Date.now() - b.fereastra; while (w.length && w[0] <= lim) w.shift(); }
    return w;
  }

  function buget(sursa) {
    const b = limitaEfectiva(sursa);
    if (!b) return { ramase: Infinity, resetLa: 0 };
    const w = curata(sursa);
    let ramase = Math.max(0, b.limita - w.length);
    let resetLa = w.length ? w[0] + b.fereastra : 0;
    if (pauze[sursa] && pauze[sursa] > Date.now()) { ramase = 0; resetLa = Math.max(resetLa, pauze[sursa]); }
    return { ramase, resetLa };
  }

  function stare() {
    const r = {};
    for (const s of Object.keys(bugete)) {
      const b = limitaEfectiva(s);
      r[s] = { ramase: buget(s).ramase, folosite1h: Math.min(curata(s).length, b.limita), ultimaEroare: erori[s] || null };
      if (pauze[s] && pauze[s] > Date.now()) r[s].pauzaPanaLa = pauze[s];
      if (s.startsWith('github')) r[s].token = !!token();
    }
    return r;
  }

  const fisierCache = url => path.join(cacheDir, crypto.createHash('sha1').update(url).digest('hex'));
  function citesteCache(url) {
    try { return JSON.parse(fs.readFileSync(fisierCache(url), 'utf8')); } catch (_) { return null; }
  }
  function scrieCache(url, o) {
    const f = fisierCache(url), tmp = f + '.tmp';
    try { fs.writeFileSync(tmp, JSON.stringify(o)); fs.renameSync(tmp, f); } catch (e) { console.log('[forja/http] cache:', e.message); }
  }

  function rezultat(status, corp, antete, dinCache, json) {
    let data = corp;
    if (json && typeof corp === 'string') { try { data = JSON.parse(corp); } catch (_) { data = null; } }
    return { status, data, antete, dinCache };
  }

  function noteazaLimita(sursa, h) {
    const rem = h['x-ratelimit-remaining'], rst = h['x-ratelimit-reset'];
    if (rem != null) {
      const reset = rst != null ? Number(rst) * 1000 : 0;
      ratelimit[sursa] = { remaining: Number(rem), reset };
      if (Number(rem) <= 0 && reset > Date.now()) pauze[sursa] = reset;
    }
  }

  async function get(url, o) {
    o = o || {};
    const sursa = o.sursa || 'raw';
    const json = o.json !== false;
    const cache = citesteCache(url);
    if (o.ttl && cache && Date.now() - cache.t < o.ttl) return rezultat(cache.status, cache.corp, cache.antete, true, json);

    if (pauze[sursa] && pauze[sursa] > Date.now()) return { status: 0, eroare: 'pauza', data: null, antete: {}, dinCache: false, resetLa: pauze[sursa] };
    const b = limitaEfectiva(sursa);
    if (b && buget(sursa).ramase <= 0) return { status: 0, eroare: 'buget', data: null, antete: {}, dinCache: false, resetLa: buget(sursa).resetLa };

    const antete = Object.assign({ 'user-agent': UA, accept: json ? 'application/json' : '*/*' }, o.antete || {});
    let host = '';
    try { host = new URL(url).hostname; } catch (_) { return { status: 0, eroare: 'url', data: null, antete: {}, dinCache: false }; }
    if (host === 'api.github.com') { const tk = token(); if (tk) antete.authorization = 'Bearer ' + tk; }
    else delete antete.authorization, delete antete.Authorization; // tokenul nu pleacă în altă parte
    if (cache && cache.etag) antete['if-none-match'] = cache.etag;
    if (cache && cache.lastModified) antete['if-modified-since'] = cache.lastModified;

    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), opts.timeout || TIMEOUT);
    const w = ferestre[sursa] || (ferestre[sursa] = []);
    const moment = Date.now();
    try {
      const r = await fetch(url, { headers: antete, signal: ctl.signal, redirect: 'follow' });
      const corp = await r.text();
      const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
      if (r.status !== 304 || sursa !== 'github-core') w.push(moment); // 304 nu consumă core la GitHub
      noteazaLimita(sursa, h);
      if (r.status === 304 && cache) {
        cache.t = Date.now(); scrieCache(url, cache);
        return rezultat(cache.status, cache.corp, cache.antete, true, json);
      }
      if (r.status === 403 || r.status === 429) {
        const ra = Number(h['retry-after']);
        const reset = h['x-ratelimit-reset'] ? Number(h['x-ratelimit-reset']) * 1000 : 0;
        const panaLa = ra > 0 ? Date.now() + ra * 1000 : (reset > Date.now() ? reset : Date.now() + 5 * MIN);
        pauze[sursa] = panaLa;
        erori[sursa] = 'HTTP ' + r.status + ' — pauză până la ' + new Date(panaLa).toISOString();
      } else if (r.status >= 400) erori[sursa] = 'HTTP ' + r.status;
      else erori[sursa] = null;
      if (r.status >= 200 && r.status < 300) {
        scrieCache(url, { t: Date.now(), status: r.status, etag: h.etag || null, lastModified: h['last-modified'] || null, antete: h, corp });
      }
      return rezultat(r.status, corp, h, false, json);
    } catch (e) {
      w.push(moment);
      const msg = e.name === 'AbortError' ? 'timeout' : (e.cause && e.cause.code) || e.message;
      erori[sursa] = String(msg);
      if (cache) return Object.assign(rezultat(cache.status, cache.corp, cache.antete, true, json), { eroare: String(msg) });
      return { status: 0, eroare: String(msg), data: null, antete: {}, dinCache: false };
    } finally { clearTimeout(to); }
  }

  return { get, buget, stare };
};
