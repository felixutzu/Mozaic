'use strict';
// Forja — Vitrina: postere pentru proiecte (Show HN, „am făcut”, proiecte noi cu imagine).
// Imaginea posterului: p.imagine → og:image din pagină → captură Chromium. Totul e adus de server
// (nu se încarcă imagini externe direct în pagină) și păstrat în <stateDir>/capturi.
// stateDir = dosarul STATE/forja.
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const dns = require('dns');
const crypto = require('crypto');
const nodeHttp = require('http');
const nodeHttps = require('https');
const { execFile } = require('child_process');
const nota = require('./nota');

const UA = 'Forja/1.0 (Mozaic personal)';
const ZI = 86400000;
const MAX_IMG = 2 * 1024 * 1024;
const MAX_HTML = 300 * 1024;
const TIMEOUT_NET = 15000;
const MAX_REDIR = 5;
const CAPTURI_PE_ORA = 20;
const TIMEOUT_CAPTURA = 25000;
const CHROMIUM = process.env.CHROME || '/usr/bin/chromium';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const TIP = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };

// ---------- validare URL / IP ----------
function ipPrivat(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const [a, b, c] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0 && c === 0) || (a === 198 && (b === 18 || b === 19));
  }
  if (v === 6) {
    const x = ip.toLowerCase().split('%')[0];
    if (x === '::' || x === '::1') return true;
    const m = x.match(/^(?:0:0:0:0:0:ffff:|::ffff:)(.+)$/);
    if (m) {
      if (net.isIP(m[1]) === 4) return ipPrivat(m[1]);
      const hx = m[1].split(':').map(s => parseInt(s, 16));
      if (hx.length === 2 && hx.every(Number.isFinite)) return ipPrivat([hx[0] >> 8, hx[0] & 255, hx[1] >> 8, hx[1] & 255].join('.'));
      return true;
    }
    const prim = parseInt(x.split(':')[0] || '0', 16);
    return (prim & 0xfe00) === 0xfc00 || (prim & 0xffc0) === 0xfe80 || (prim & 0xff00) === 0xff00;
  }
  return true; // necunoscut → refuzat
}

// → {ok:true, adresa, familie, url:URL} | {ok:false, eroare}
async function validare(adresa) {
  let u;
  try { u = new URL(adresa); } catch (_) { return { ok: false, eroare: 'adresă invalidă' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, eroare: 'doar http(s)' };
  if (u.username || u.password) return { ok: false, eroare: 'adresa nu poate avea utilizator' };
  const gazda = u.hostname.replace(/^\[|\]$/g, '');
  if (!gazda || gazda === 'localhost' || gazda.endsWith('.localhost')) return { ok: false, eroare: 'gazdă locală' };
  let adrese;
  if (net.isIP(gazda)) adrese = [{ address: gazda, family: net.isIP(gazda) }];
  else {
    try { adrese = await dns.promises.lookup(gazda, { all: true }); } catch (e) { return { ok: false, eroare: 'nu se rezolvă DNS' }; }
  }
  if (!adrese.length) return { ok: false, eroare: 'nu se rezolvă DNS' };
  if (adrese.some(a => ipPrivat(a.address))) return { ok: false, eroare: 'adresă privată sau locală' };
  return { ok: true, adresa: adrese[0].address, familie: adrese[0].family, url: u };
}

// O cerere cu IP-ul deja verificat (lookup fixat → fără „DNS rebinding”). → {status, antete, corp:Buffer, loc}
function cerere(v, { max, acceptaTip, accept }) {
  return new Promise((ok, nu) => {
    const u = v.url, mod = u.protocol === 'https:' ? nodeHttps : nodeHttp;
    const req = mod.request({
      protocol: u.protocol, hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || undefined, path: u.pathname + u.search, method: 'GET',
      headers: { 'user-agent': UA, accept: accept || '*/*', 'accept-encoding': 'identity', host: u.host },
      servername: net.isIP(u.hostname.replace(/^\[|\]$/g, '')) ? undefined : u.hostname,
      lookup: (h, o, cb) => { if (o && o.all) cb(null, [{ address: v.adresa, family: v.familie }]); else cb(null, v.adresa, v.familie); },
      timeout: TIMEOUT_NET,
    }, res => {
      const st = res.statusCode, loc = res.headers.location;
      if (st >= 300 && st < 400 && loc) { res.resume(); return ok({ status: st, antete: res.headers, corp: Buffer.alloc(0), loc }); }
      if (acceptaTip && !acceptaTip(String(res.headers['content-type'] || ''))) { res.destroy(); return ok({ status: st, antete: res.headers, corp: Buffer.alloc(0), tipGresit: true }); }
      const cl = Number(res.headers['content-length']);
      if (max && cl > max && !acceptaTip?.truncheaza) { res.destroy(); return ok({ status: st, antete: res.headers, corp: Buffer.alloc(0), prea: true }); }
      const bucati = []; let n = 0, gata = false;
      const fin = (prea) => { if (gata) return; gata = true; ok({ status: st, antete: res.headers, corp: Buffer.concat(bucati), prea }); };
      res.on('data', b => {
        if (gata) return;
        n += b.length;
        if (n > max) {
          if (acceptaTip && acceptaTip.truncheaza) { bucati.push(b.subarray(0, b.length - (n - max))); res.destroy(); return fin(false); }
          res.destroy(); bucati.length = 0; return fin(true);
        }
        bucati.push(b);
      });
      res.on('end', () => fin(false));
      res.on('error', e => { if (!gata) { gata = true; nu(e); } });
      res.on('close', () => fin(!res.complete && !acceptaTip?.truncheaza));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', nu);
    req.end();
  });
}

// Aduce un URL cu redirecționări verificate la fel. → {status, antete, corp, url} | {eroare}
async function aduSigur(adresa, opt) {
  let cur = adresa;
  for (let i = 0; i <= MAX_REDIR; i++) {
    const v = await validare(cur);
    if (!v.ok) return { eroare: v.eroare };
    let r;
    try { r = await cerere(v, opt); } catch (e) { return { eroare: e.message || 'eroare de rețea' }; }
    if (r.loc) {
      try { cur = new URL(r.loc, cur).href; } catch (_) { return { eroare: 'redirecționare invalidă' }; }
      continue;
    }
    if (r.tipGresit) return { eroare: 'tip de conținut neacceptat' };
    if (r.prea) return { eroare: 'prea mare' };
    return { status: r.status, antete: r.antete, corp: r.corp, url: cur };
  }
  return { eroare: 'prea multe redirecționări' };
}

// ---------- og:image ----------
function ogDinHtml(html, baza) {
  const taguri = html.match(/<meta\b[^>]*>/gi) || [];
  for (const t of taguri) {
    if (!/(?:property|name)\s*=\s*["']?(?:og:image(?::url)?|twitter:image)["']?(?=[\s/>])/i.test(t)) continue;
    const m = t.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const val = m && (m[1] || m[2] || m[3]);
    if (!val) continue;
    try {
      const un = val.replace(/&amp;/g, '&');
      const u = new URL(un, baza);
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch (_) { /* încearcă următorul */ }
  }
  return null;
}
async function ogImage(adresa) {
  const acceptaHtml = t => /html|xml|text\//i.test(t) || t === '';
  acceptaHtml.truncheaza = true;
  const r = await aduSigur(adresa, { max: MAX_HTML, acceptaTip: acceptaHtml, accept: 'text/html,application/xhtml+xml' });
  if (r.eroare || !r.corp || r.status >= 400) return null;
  return ogDinHtml(r.corp.toString('utf8'), r.url);
}

// ---------- modulul ----------
module.exports = ({ db, http, log, stateDir }) => {
  log = log || (() => {});
  const dirCapturi = path.join(stateDir, 'capturi');
  const fisAscunse = path.join(stateDir, 'vitrina-ascunse.json');
  fs.mkdirSync(dirCapturi, { recursive: true });

  let ascunse = {};
  try { ascunse = JSON.parse(fs.readFileSync(fisAscunse, 'utf8')) || {}; } catch (_) { ascunse = {}; }
  let tmSalv = 0;
  const salveaza = () => {
    clearTimeout(tmSalv);
    tmSalv = setTimeout(() => {
      try { fs.writeFileSync(fisAscunse + '.tmp', JSON.stringify(ascunse)); fs.renameSync(fisAscunse + '.tmp', fisAscunse); } catch (e) { log('vitrina: nu pot salva ascunsele: ' + e.message); }
    }, 500);
    tmSalv.unref?.();
  };

  const sha = c => crypto.createHash('sha1').update(String(c)).digest('hex');
  const gasesteCache = cheie => {
    const b = sha(cheie);
    for (const e of Object.keys(TIP)) { const f = path.join(dirCapturi, b + '.' + e); if (fs.existsSync(f)) return { cale: f, tip: TIP[e] }; }
    return null;
  };
  const scrie = (cheie, ext, buf) => {
    const f = path.join(dirCapturi, sha(cheie) + '.' + ext);
    fs.writeFileSync(f + '.tmp', buf); fs.renameSync(f + '.tmp', f);
    return { cale: f, tip: TIP[ext] };
  };

  // ----- lista -----
  function lista({ de, limit } = {}) {
    const acum = Date.now();
    const lim = Math.max(1, Math.min(100, +limit || 30));
    const dela = Math.max(0, +de || 0);
    const rez = [];
    for (const p of Object.values(db.proiecte)) {
      if (ascunse[p.cheie]) continue;
      if ((db.pref?.reactii || {})[p.cheie] === 'resping') continue;
      const total = p.nota?.total ?? 0;
      const nou14 = p.gasit && acum - p.gasit <= 14 * ZI;
      if (!(p.vitrina || (p.imagine && nou14 && total >= 40))) continue;
      const varsta = Math.max(0, (acum - (p.gasit || acum)) / ZI);
      const scor = 2 * Math.log10(1 + (p.hn?.puncte || 0)) + total / 10 + 5 * Math.exp(-varsta / 7);
      rez.push({ p, scor });
    }
    rez.sort((a, b) => b.scor - a.scor);
    return rez.slice(dela, dela + lim).map(({ p }) => {
      const serie = db.seriaStele ? db.seriaStele(p.cheie) : [];
      const n = p.nota || { total: 0, componente: {}, lipsa: [] };
      const comp = {};
      for (const [c, x] of Object.entries(n.componente || {})) comp[c] = { v: x.v };
      let v7 = null; try { v7 = nota.v7(serie, p); } catch (_) { /* fără serie */ }
      return {
        cheie: p.cheie, nume: p.nume, owner: p.owner, url: p.url, descriere: p.descriere, rezumat: p.rezumat || null,
        limbaj: p.limbaj || null, licenta: p.licenta || null, stele: p.stele || 0, categorii: p.categorii || [],
        nota: { total: n.total, componente: comp, lipsa: n.lipsa || [] },
        gasit: p.gasit, imagine: p.imagine || null, vitrina: !!p.vitrina, reactie: (db.pref?.reactii || {})[p.cheie] || null,
        v7, serie: serie.slice(-14), homepage: p.homepage || null,
        poster: '/api/forja/imagine?cheie=' + encodeURIComponent(p.cheie), hn: p.hn || null,
      };
    });
  }

  // ----- aducerea imaginilor -----
  async function aduImagine(adresa, cheie) {
    const r = await aduSigur(adresa, { max: MAX_IMG, acceptaTip: t => /^image\//i.test(t), accept: 'image/*' });
    if (r.eroare || r.status >= 400 || !r.corp.length) return null;
    const tip = String(r.antete['content-type'] || '').split(';')[0].trim().toLowerCase();
    const ext = EXT[tip];
    if (!ext) return null; // SVG și alte tipuri active nu se păstrează
    return scrie(cheie, ext, r.corp);
  }

  // ----- captura Chromium (una o dată, max 20/oră) -----
  const capturiT = [];
  let coadaCaptura = Promise.resolve();
  const capturiOra = () => { const l = Date.now() - 3600e3; while (capturiT.length && capturiT[0] <= l) capturiT.shift(); return capturiT.length; };
  function captura(adresa, cheie) {
    const job = coadaCaptura.then(() => faCaptura(adresa, cheie), () => faCaptura(adresa, cheie));
    coadaCaptura = job.catch(() => {});
    return job;
  }
  async function faCaptura(adresa, cheie) {
    const v = await validare(adresa);
    if (!v.ok) return null;
    if (capturiOra() >= CAPTURI_PE_ORA) return null;
    capturiT.push(Date.now());
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-cap-'));
    const fis = path.join(tmp, 'c.png');
    try {
      await new Promise(ok => {
        execFile(CHROMIUM, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
          '--user-data-dir=' + path.join(tmp, 'profil'), '--screenshot=' + fis, '--window-size=1200,750', '--virtual-time-budget=6000', v.url.href],
        { timeout: TIMEOUT_CAPTURA, killSignal: 'SIGKILL', env: { ...process.env, HOME: tmp }, stdio: 'ignore', maxBuffer: 1 << 20 }, err => {
          if (err) log('vitrina: captură eșuată (' + (err.killed ? 'timeout' : err.message.split('\n')[0]) + ')');
          ok();
        });
      });
      const buf = fs.existsSync(fis) ? fs.readFileSync(fis) : null;
      if (!buf || buf.length < 2000) return null;
      return scrie(cheie, 'png', buf);
    } catch (e) { log('vitrina: captură: ' + e.message); return null; }
    finally { fs.rm(tmp, { recursive: true, force: true }, () => {}); }
  }

  // ----- imaginea posterului -----
  const inZbor = new Map();
  const esecuri = new Map(); // cheie → t (nu reîncerca 6 ore)
  function imagine(cheie) {
    const c = gasesteCache(cheie);
    if (c) return Promise.resolve(c);
    const p = db.proiecte[cheie];
    if (!p) return Promise.resolve(null);
    if (esecuri.get(cheie) > Date.now() - 6 * 3600e3) return Promise.resolve(null);
    if (inZbor.has(cheie)) return inZbor.get(cheie);
    const j = (async () => {
      let r = null;
      if (p.imagine) r = await aduImagine(p.imagine, cheie).catch(() => null);
      const pagina = p.homepage || p.url;
      if (!r && pagina) {
        const og = await ogImage(pagina).catch(() => null);
        if (og) r = await aduImagine(og, cheie).catch(() => null);
      }
      if (!r && pagina) r = await captura(pagina, cheie).catch(() => null);
      if (!r) esecuri.set(cheie, Date.now());
      return r;
    })().finally(() => inZbor.delete(cheie));
    inZbor.set(cheie, j);
    return j;
  }

  function ascunde(cheie, anuleaza) {
    if (!cheie || typeof cheie !== 'string') return false;
    if (anuleaza) delete ascunse[cheie]; else ascunse[cheie] = Date.now();
    salveaza();
    return true;
  }

  function stare() {
    let fisiere = 0; try { fisiere = fs.readdirSync(dirCapturi).filter(f => !f.endsWith('.tmp')).length; } catch (_) { /* gol */ }
    return { ascunse: Object.keys(ascunse).length, capturiOra: capturiOra(), capturiMax: CAPTURI_PE_ORA, imaginiInCache: fisiere, esecuri: esecuri.size, inLucru: inZbor.size };
  }

  // ----- rute -----
  const citesteCorp = req => new Promise((ok, nu) => {
    let n = 0; const b = [];
    req.on('data', c => { n += c.length; if (n > 16 * 1024) { req.destroy(); nu(new Error('corp prea mare')); } else b.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(b).toString('utf8') || '{}')); } catch (e) { nu(new Error('JSON invalid')); } });
    req.on('error', nu);
  });
  const eroare = (json, res, cod, text) => json(res, cod, { error: text, eroare: text });

  // Întoarce false dacă ruta nu e a Vitrinei; altfel true (răspunsul vine asincron).
  function rute(route, url, req, res, json, eAdmin) {
    if (route !== '/forja/vitrina' && route !== '/forja/vitrina/ascunde' && route !== '/forja/imagine') return false;
    (async () => {
      if (route === '/forja/vitrina' && req.method === 'GET') {
        const lim = Math.max(1, Math.min(100, +url.searchParams.get('limit') || 30));
        const de = Math.max(0, +url.searchParams.get('de') || 0);
        const l = lista({ de, limit: lim });
        return json(res, 200, { lista: l, urm: l.length === lim ? de + l.length : null });
      }
      if (route === '/forja/vitrina/ascunde' && req.method === 'POST') {
        const admin = typeof eAdmin === 'function' ? eAdmin() : eAdmin;
        if (!admin) return eroare(json, res, 403, 'Doar administratorul poate ascunde proiecte.');
        const b = await citesteCorp(req);
        if (!b.cheie || !db.proiecte[b.cheie]) return eroare(json, res, 404, 'Proiectul nu există.');
        ascunde(b.cheie, !!b.anuleaza);
        return json(res, 200, { ok: true });
      }
      if (route === '/forja/imagine' && req.method === 'GET') {
        const cheie = url.searchParams.get('cheie') || '';
        if (!db.proiecte[cheie]) return eroare(json, res, 404, 'Proiectul nu există.');
        const r = await imagine(cheie);
        if (!r) return eroare(json, res, 404, 'Nu există imagine pentru acest proiect.');
        const st = fs.statSync(r.cale);
        res.writeHead(200, { 'content-type': r.tip, 'content-length': st.size, 'cache-control': 'max-age=86400', 'x-content-type-options': 'nosniff' });
        return fs.createReadStream(r.cale).on('error', () => res.destroy()).pipe(res);
      }
      return eroare(json, res, 405, 'Metodă nepermisă.');
    })().catch(e => { try { if (!res.headersSent) eroare(json, res, 500, e.message || 'Eroare internă.'); else res.destroy(); } catch (_) { /* gata */ } });
    return true;
  }

  return { lista, imagine, ascunde, stare, rute, _intern: { validare, ogImage, ogDinHtml, captura, aduImagine, aduSigur, ipPrivat } };
};
module.exports.validare = validare;
module.exports.ogImage = ogImage;
module.exports.ipPrivat = ipPrivat;
