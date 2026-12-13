'use strict';
// o promisiune respinsă și netratată (ex. browserul de testare închis în timpul unei cereri) nu trebuie să oprească tot serverul
process.on('unhandledRejection', e => console.error('respingere netratată (serverul merge mai departe):', (e && e.stack) || e));
// Mozaic — server: autentificare, fișiere, terminal, informații despre sistem.
const https = require('https');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const scrieSigur = require('./mods/agent/scrie');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { AsyncLocalStorage } = require('async_hooks');
const { WebSocketServer } = require('ws');
const pty = require('node-pty');
const remoteBrowser = require('./browser');
const setupExtra = require('./extra');

const PORT = +process.env.PORT || 8443;
const ROOT = path.resolve(process.env.ROOT || '/data/home');
const STATE = process.env.STATE || '/state';
const PUB = path.join(__dirname, 'public');
const USER = process.env.APP_USER || 'admin';
const PASS = process.env.APP_PASS;
if (!PASS) { console.error('Lipsește APP_PASS'); process.exit(1); }

fs.mkdirSync(STATE, { recursive: true });
fs.mkdirSync(ROOT, { recursive: true });

// ---------- HTTPS (certificat propriu, generat o singură dată) ----------
const KEY_F = path.join(STATE, 'key.pem'), CRT_F = path.join(STATE, 'cert.pem');
if (!fs.existsSync(KEY_F)) {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3650',
    '-keyout', KEY_F, '-out', CRT_F, '-subj', '/CN=mozaic']);
}

// certificat adevărat (Let's Encrypt), dacă există: /state/tls/{fullchain,privkey}.pem — vezi cert.sh
const TLS_DIR = path.join(STATE, 'tls');
function tlsOpts() {
  try { return { key: fs.readFileSync(path.join(TLS_DIR, 'privkey.pem')), cert: fs.readFileSync(path.join(TLS_DIR, 'fullchain.pem')) }; }
  catch { return { key: fs.readFileSync(KEY_F), cert: fs.readFileSync(CRT_F) }; }
}

// ---------- Sesiuni ----------
const SESS_F = path.join(STATE, 'sessions.json');
let sessions = {};
try { sessions = JSON.parse(fs.readFileSync(SESS_F, 'utf8')); } catch { /* nicio sesiune */ }
const SESSION_DAYS = 30;
function saveSessions() { scrieSigur(SESS_F, JSON.stringify(sessions)); }
function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function authed(req) {
  const t = cookies(req).mz;
  const s = t && sessions[t];
  if (!s || !whoOf(s)) return false;
  if (Date.now() - s.t > SESSION_DAYS * 864e5) { delete sessions[t]; saveSessions(); return false; }
  extra?.touch(t, req);
  return true;
}
const attempts = new Map(); // ip -> [timestamps]
function tooMany(ip) {
  const now = Date.now(), l = (attempts.get(ip) || []).filter(t => now - t < 10 * 60e3);
  attempts.set(ip, l);
  return l.length >= 8;
}
function safeEq(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

// ---------- Profiluri ----------
// Proprietarul (APP_USER/APP_PASS) vede tot. Prietenii (profiles.json) au propriul dosar, ROOT/.profiluri/<nume>,
// și doar rutele din GUEST_OK; nu au terminal, tuneluri, procese, servicii, torente etc.
const als = new AsyncLocalStorage();
const PROF_F = path.join(STATE, 'profiles.json');
let profiles = {};
try { profiles = JSON.parse(fs.readFileSync(PROF_F, 'utf8')); } catch { /* niciun profil */ }
const saveProfiles = () => scrieSigur(PROF_F, JSON.stringify(profiles, null, 1), { mode: 0o600 });
const GUEST_HOME = path.join(ROOT, '.profiluri');
const hashPass = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString('hex');
function privateIp(ip) {
  ip = ip.replace(/^::ffff:/i, '');
  if (/^(10\.|127\.|0\.|169\.254\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.|22[4-9]\.|2[3-5]\d\.)/.test(ip)) return true;
  if (/^(::1?$|f[cd]|fe[89ab])/i.test(ip)) return true;
  return false;
}
// cerere HTTP(S) pentru prieteni: lookup-ul propriu respinge adresele private la conectare, deci IP-ul verificat e chiar cel folosit
function fetchPublic(U) {
  const hn = U.hostname.replace(/^\[|\]$/g, '');
  if (require('net').isIP(hn) && privateIp(hn)) return Promise.reject(new Error('adresă nepermisă'));   // IP literal: Node nu cheamă lookup
  const lookup = (host, opts, cb) => require('dns').lookup(host, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some(a => privateIp(a.address))) return cb(new Error('adresă nepermisă'));
    opts.all ? cb(null, addrs) : cb(null, addrs[0].address, addrs[0].family);
  });
  return new Promise((ok, fail) => {
    const mod = U.protocol === 'https:' ? require('https') : require('http');
    const rq = mod.get(U, { lookup, timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Mozaic', 'Accept-Encoding': 'identity' } }, r => {
      const parts = []; let n = 0;
      r.on('data', c => { if (n < 2e6) { parts.push(c); n += c.length; } else r.destroy(); });
      r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(parts).subarray(0, 2e6) }));
      r.on('close', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(parts).subarray(0, 2e6) }));
      r.on('error', fail);
    });
    rq.on('timeout', () => rq.destroy(new Error('timp depășit')));
    rq.on('error', fail);
  });
}
const userRoot = () => als.getStore()?.root || ROOT;
const GUEST_OK = new Set(['/me', '/logout', '/sys', '/ls', '/file', '/mkdir', '/rename', '/delete', '/find', '/search', '/recent', '/du', '/prefs', '/profil/parola', '/fetch']);
const GUEST_PREFIX = ['/player/', '/baza/', '/mesaje/', '/live/'];
function whoOf(s) {
  if (!s) return null;
  const u = s.user && s.user !== USER.toLowerCase() ? profiles[s.user] : null;
  if (s.user && s.user !== USER.toLowerCase() && !u) return null;   // profil șters
  return u ? { user: s.user, role: 'prieten', root: path.join(GUEST_HOME, s.user) } : { user: USER, role: 'admin', root: ROOT };
}

// ---------- Căi ----------
function resolvePath(p) {
  const R = userRoot();
  const rel = String(p || '/').replace(/\\/g, '/');
  const full = path.resolve(R, '.' + path.posix.normalize('/' + rel));
  if (full !== R && !full.startsWith(R + path.sep)) throw Object.assign(new Error('cale invalidă'), { code: 400 });
  return full;
}
const relOf = full => '/' + path.relative(userRoot(), full).split(path.sep).join('/');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.opus': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.pdf': 'application/pdf',
};
const mimeOf = f => MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';

// ---------- Utilitare HTTP ----------
function json(res, code, obj, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
}
function readBody(req, limit = 1e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('prea mare'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function bodyJson(req) {
  let buf;
  try { buf = await readBody(req); } catch (e) { if (e.code === 413) throw Object.assign(new Error('Cererea e prea mare.'), { code: 413 }); return {}; }
  try { return JSON.parse(buf.toString('utf8') || '{}'); } catch { return {}; }
}

// ---------- Sistem ----------
let lastCpu = os.cpus().map(c => c.times);
let cpuPct = 0;
setInterval(() => {
  const now = os.cpus().map(c => c.times);
  let idle = 0, total = 0;
  now.forEach((t, i) => {
    const p = lastCpu[i] || t;
    const d = k => t[k] - p[k];
    const tot = d('user') + d('nice') + d('sys') + d('idle') + d('irq');
    total += tot; idle += d('idle');
  });
  cpuPct = total ? Math.round((1 - idle / total) * 100) : 0;
  lastCpu = now;
}, 2000);

function sysInfo() {
  let memTotal = os.totalmem(), memAvail = os.freemem();
  try {
    const mi = fs.readFileSync('/proc/meminfo', 'utf8');
    const g = k => +((mi.match(new RegExp('^' + k + ':\\s+(\\d+)', 'm')) || [])[1] || 0) * 1024;
    memTotal = g('MemTotal') || memTotal; memAvail = g('MemAvailable') || memAvail;
  } catch { /* fallback la os */ }
  let disk = null;
  try { const s = fs.statfsSync(ROOT); disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize }; } catch { /* indisponibil */ }
  let uptime = os.uptime();
  try { uptime = +fs.readFileSync('/proc/uptime', 'utf8').split(' ')[0]; } catch { /* ok */ }
  return { cpu: cpuPct, cores: os.cpus().length, load: os.loadavg(), mem: { total: memTotal, avail: memAvail }, disk, uptime, now: Date.now() };
}

// ---------- API ----------
async function api(req, res, url) {
  const route = url.pathname.slice(4);
  const ip = req.socket.remoteAddress;

  if (route === '/login' && req.method === 'POST') {
    if (tooMany(ip)) return json(res, 429, { error: 'Prea multe încercări. Mai încearcă peste câteva minute.' });
    const b = await bodyJson(req);
    const lu = String(b.user || '').trim().toLowerCase();
    const owner = safeEq(lu, USER.toLowerCase()) && safeEq(b.pass || '', PASS);
    const pr = !owner && profiles[lu];
    const friend = pr && safeEq(hashPass(b.pass || '', pr.salt), pr.hash);
    if (!owner && !friend) {
      attempts.get(ip).push(Date.now());
      extra.onLogin(false, ip, String(req.headers['user-agent'] || ''));
      return json(res, 401, { error: 'Utilizator sau parolă greșită.' });
    }
    const t = crypto.randomBytes(32).toString('hex');
    sessions[t] = { t: Date.now(), ua: String(req.headers['user-agent'] || '').slice(0, 120), ip, last: Date.now(), ...(friend ? { user: lu } : {}) };
    saveSessions();
    if (friend) { fs.mkdirSync(path.join(GUEST_HOME, lu), { recursive: true }); profiles[lu].last = Date.now(); saveProfiles(); }
    extra.onLogin(true, ip, String(req.headers['user-agent'] || '') + (friend ? ' [profil ' + lu + ']' : ''));
    return json(res, 200, { ok: true, user: friend ? lu : USER, role: friend ? 'prieten' : 'admin' }, {
      'Set-Cookie': `mz=${t}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`,
    });
  }

  if (!authed(req)) return json(res, 401, { error: 'neautentificat' });
  // Protecție CSRF: orice modificare trebuie să vină din aplicația noastră
  if (req.method !== 'GET' && req.headers['x-mozaic'] !== '1') return json(res, 403, { error: 'interzis' });

  const me = als.getStore();
  if (me.role !== 'admin' && !GUEST_OK.has(route) && !GUEST_PREFIX.some(x => route.startsWith(x)))
    return json(res, 403, { error: 'Nu e disponibil în profilul de prieten.' });
  // /fetch pentru prieteni: doar adrese publice (fără rețeaua locală/containere), fiecare redirecționare verificată
  if (route === '/fetch' && me.role !== 'admin') {
    let u = String(url.searchParams.get('url') || '');
    try {
      for (let hop = 0; hop < 5; hop++) {
        const U = new URL(u);
        if (!/^https?:$/.test(U.protocol) || (U.port && !['80', '443', '8080'].includes(U.port))) throw new Error('adresă nepermisă');
        const r = await fetchPublic(U);   // adresa IP e verificată chiar la conectare (fără „DNS rebinding”)
        if (r.status >= 300 && r.status < 400 && r.headers.location) { u = new URL(r.headers.location, u).href; continue; }
        const buf = r.body;
        const type = r.headers['content-type'] || '';
        const cs = /charset=([\w-]+)/i.exec(type)?.[1] || 'utf-8';
        let text; try { text = new TextDecoder(cs).decode(buf); } catch { text = buf.toString('utf8'); }
        return json(res, 200, { status: r.status, type, url: u, text });
      }
      throw new Error('prea multe redirecționări');
    } catch (e) { return json(res, 502, { error: e.message }); }
  }
  if (route === '/me') return json(res, 200, { user: me.user, role: me.role, name: me.role === 'admin' ? USER : (profiles[me.user]?.name || me.user) });
  // preferințele (plăci, temă, fundal…) se țin pe server, pe profil — la fel în orice browser
  if (route === '/prefs') {
    const f = path.join(STATE, 'prefs', (me.role === 'admin' ? '_admin' : me.user) + '.json');
    if (req.method === 'GET') { try { return json(res, 200, JSON.parse(await fsp.readFile(f, 'utf8'))); } catch { return json(res, 200, { prefs: null }); } }
    if (req.method === 'PUT') {
      const b = await bodyJson(req);
      if (!b || typeof b.prefs !== 'object' || JSON.stringify(b.prefs).length > 400000) return json(res, 400, { error: 'preferințe invalide' });
      await fsp.mkdir(path.dirname(f), { recursive: true });
      // istoric: înainte de suprascriere păstrăm versiunea veche (cel mult una pe oră, ultimele 48) în prefs/istoric/
      try {
        const H = path.join(path.dirname(f), 'istoric'), base = path.basename(f, '.json');
        await fsp.mkdir(H, { recursive: true });
        const all = await fsp.readdir(H), now = Date.now();
        const keep = async (kind, n) => {   // păstrează ultimele n copii de felul ăsta
          const xs = all.filter(x => x.startsWith(`${base}@${kind}`)).sort();
          for (const x of xs.slice(0, Math.max(0, xs.length + 1 - n))) await fsp.unlink(path.join(H, x)).catch(() => {});
        };
        const old = all.filter(x => /@\d+\.json$/.test(x) && x.startsWith(base + '@')).sort();
        const lastT = old.length ? +old[old.length - 1].slice(base.length + 1, -5) : 0;
        if (now - lastT > 3600e3) {
          await fsp.copyFile(f, path.join(H, `${base}@${now}.json`));
          for (const x of old.slice(0, Math.max(0, old.length + 1 - 48))) await fsp.unlink(path.join(H, x)).catch(() => {});
        }
        // o copie pe zi, păstrată 90 de zile
        const zi = new Date(now).toISOString().slice(0, 10);
        if (!all.includes(`${base}@zi-${zi}.json`)) { await fsp.copyFile(f, path.join(H, `${base}@zi-${zi}.json`)); await keep('zi-', 90); }
        // plăcile de pe start scad brusc (≥ 3 dispar deodată): copie imediată, oricât de recentă ar fi ultima
        const prev = JSON.parse(await fsp.readFile(f, 'utf8')).prefs || {};
        const nOld = Array.isArray(prev.tiles) ? prev.tiles.length : 0, nNew = Array.isArray(b.prefs.tiles) ? b.prefs.tiles.length : 0;
        if (nOld - nNew >= 3) { await fsp.copyFile(f, path.join(H, `${base}@placi-${now}.json`)); await keep('placi-', 30); }
      } catch { /* primul fișier: nu există încă nimic de păstrat */ }
      await fsp.writeFile(f + '.tmp', JSON.stringify({ prefs: b.prefs, t: Date.now() })); await fsp.rename(f + '.tmp', f);
      return json(res, 200, { ok: true });
    }
  }
  if (route === '/profil/parola' && req.method === 'POST') {
    if (me.role === 'admin') return json(res, 400, { error: 'Parola proprietarului se schimbă din configurarea serverului.' });
    const b = await bodyJson(req), pr = profiles[me.user];
    if (!safeEq(hashPass(b.old || '', pr.salt), pr.hash)) return json(res, 403, { error: 'Parola actuală e greșită.' });
    if (String(b.pass || '').length < 6) return json(res, 400, { error: 'Parola nouă trebuie să aibă cel puțin 6 caractere.' });
    pr.salt = crypto.randomBytes(16).toString('hex'); pr.hash = hashPass(b.pass, pr.salt); saveProfiles();
    return json(res, 200, { ok: true });
  }
  // administrarea profilurilor (doar proprietarul)
  if (route === '/profiles') {
    const list = await Promise.all(Object.entries(profiles).map(async ([id, p]) => ({ id, name: p.name || id, t: p.t, last: p.last || 0, online: Object.values(sessions).some(s => s.user === id && Date.now() - (s.last || 0) < 10 * 60e3) })));
    return json(res, 200, { owner: USER, profiles: list });
  }
  if (route === '/profiles/add' && req.method === 'POST') {
    const b = await bodyJson(req), id = String(b.user || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,23}$/.test(id)) return json(res, 400, { error: 'Numele de utilizator: 2–24 litere mici, cifre, . _ -' });
    if (id === USER.toLowerCase() || profiles[id]) return json(res, 409, { error: 'Există deja un profil cu numele ăsta.' });
    if (String(b.pass || '').length < 6) return json(res, 400, { error: 'Parola trebuie să aibă cel puțin 6 caractere.' });
    const salt = crypto.randomBytes(16).toString('hex');
    profiles[id] = { name: String(b.name || id).slice(0, 40), salt, hash: hashPass(b.pass, salt), t: Date.now() };
    saveProfiles(); fs.mkdirSync(path.join(GUEST_HOME, id), { recursive: true });
    return json(res, 200, { ok: true, id });
  }
  if (route === '/profiles/pass' && req.method === 'POST') {
    const b = await bodyJson(req), pr = profiles[b.user];
    if (!pr) return json(res, 404, { error: 'nu există' });
    if (String(b.pass || '').length < 6) return json(res, 400, { error: 'Parola trebuie să aibă cel puțin 6 caractere.' });
    pr.salt = crypto.randomBytes(16).toString('hex'); pr.hash = hashPass(b.pass, pr.salt); saveProfiles();
    for (const [t, s] of Object.entries(sessions)) if (s.user === b.user) delete sessions[t];
    saveSessions();
    return json(res, 200, { ok: true });
  }
  if (route === '/profiles/delete' && req.method === 'POST') {
    const b = await bodyJson(req);
    if (!profiles[b.user]) return json(res, 404, { error: 'nu există' });
    delete profiles[b.user]; saveProfiles();
    for (const [t, s] of Object.entries(sessions)) if (s.user === b.user) delete sessions[t];
    saveSessions();
    await fsp.rm(path.join(STATE, 'prefs', b.user + '.json'), { force: true });
    if (b.files) await fsp.rm(path.join(GUEST_HOME, b.user), { recursive: true, force: true });
    return json(res, 200, { ok: true });
  }
  if (route === '/logout' && req.method === 'POST') {
    delete sessions[cookies(req).mz]; saveSessions();
    return json(res, 200, { ok: true }, { 'Set-Cookie': 'mz=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  }
  if (route === '/sys') return json(res, 200, sysInfo());

  if (route === '/ls') {
    const dir = resolvePath(url.searchParams.get('path'));
    const hidden = url.searchParams.get('hidden') === '1';
    const names = await fsp.readdir(dir);
    const items = [];
    for (const n of names) {
      if (!hidden && n.startsWith('.')) continue;
      try {
        const st = await fsp.stat(path.join(dir, n));
        items.push({ name: n, dir: st.isDirectory(), size: st.size, mtime: st.mtimeMs, mime: st.isDirectory() ? null : mimeOf(n) });
      } catch { /* link rupt */ }
    }
    items.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, 'ro', { sensitivity: 'base' }));
    return json(res, 200, { path: relOf(dir), items });
  }

  if (route === '/find') { // fișiere după tip, recursiv (pentru muzică / galerie)
    const kind = url.searchParams.get('kind');
    const re = kind === 'audio' ? /^audio\// : kind === 'image' ? /^image\// : kind === 'video' ? /^video\// : null;
    if (!re) return json(res, 400, { error: 'tip necunoscut' });
    const out = [];
    async function walk(d, depth) {
      if (depth > 6 || out.length >= 2000) return;
      let ents; try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (e.name.startsWith('.') || e.name === 'node_modules') continue;
        const f = path.join(d, e.name);
        if (e.isDirectory()) await walk(f, depth + 1);
        else if (re.test(mimeOf(e.name))) {
          try { const st = await fsp.stat(f); out.push({ path: relOf(f), name: e.name, size: st.size, mtime: st.mtimeMs }); } catch { /* ignorăm */ }
        }
      }
    }
    await walk(userRoot(), 0);
    out.sort((a, b) => b.mtime - a.mtime);
    return json(res, 200, { items: out });
  }

  if (route === '/search') {
    const q = String(url.searchParams.get('q') || '').toLowerCase().trim();
    if (q.length < 2) return json(res, 200, { items: [] });
    const out = [];
    async function walk(d, depth) {
      if (depth > 7 || out.length >= 100) return;
      let ents; try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (e.name.startsWith('.') || e.name === 'node_modules') continue;
        const f = path.join(d, e.name);
        if (e.name.toLowerCase().includes(q)) {
          try { const st = await fsp.stat(f); out.push({ path: relOf(f), name: e.name, dir: e.isDirectory(), size: st.size, mtime: st.mtimeMs, mime: e.isDirectory() ? null : mimeOf(e.name) }); } catch { /* ignorăm */ }
        }
        if (e.isDirectory()) await walk(f, depth + 1);
      }
    }
    await walk(userRoot(), 0);
    return json(res, 200, { items: out });
  }

  if (route === '/recent') {
    const out = [];
    async function walk(d, depth) {
      if (depth > 4) return;
      let ents; try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (e.name.startsWith('.')) continue;
        const f = path.join(d, e.name);
        if (e.isDirectory()) await walk(f, depth + 1);
        else try { const st = await fsp.stat(f); out.push({ path: relOf(f), name: e.name, mtime: st.mtimeMs }); } catch { /* ignorăm */ }
      }
    }
    await walk(userRoot(), 0);
    out.sort((a, b) => b.mtime - a.mtime);
    return json(res, 200, { items: out.slice(0, 12) });
  }

  if (route === '/file' && req.method === 'GET') {
    const f = resolvePath(url.searchParams.get('path'));
    const st = await fsp.stat(f);
    if (st.isDirectory()) return json(res, 400, { error: 'e un dosar' });
    const headers = { 'Content-Type': mimeOf(f), 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=60' };
    if (url.searchParams.get('dl') === '1') headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}`;
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (range && st.size > 0) {
      let start = range[1] ? +range[1] : st.size - +range[2];
      let end = range[1] && range[2] ? +range[2] : st.size - 1;
      if (!range[1]) end = st.size - 1;
      if (start >= st.size || start < 0 || end < start) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      return fs.createReadStream(f, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    return fs.createReadStream(f).pipe(res);
  }

  if (route === '/file' && req.method === 'PUT') { // salvare text sau încărcare fișier (stream)
    const f = resolvePath(url.searchParams.get('path'));
    await fsp.mkdir(path.dirname(f), { recursive: true });
    const tmp = f + '.part-' + crypto.randomBytes(4).toString('hex');
    await new Promise((resolve, reject) => {
      const w = fs.createWriteStream(tmp);
      req.pipe(w);
      w.on('finish', resolve); w.on('error', reject); req.on('error', reject);
    });
    if (fs.existsSync(f)) await extra.snapshotVersion(f);
    await fsp.rename(tmp, f);
    return json(res, 200, { ok: true, path: relOf(f) });
  }

  if (route === '/mkdir' && req.method === 'POST') {
    const b = await bodyJson(req);
    const f = resolvePath(b.path);
    await fsp.mkdir(f, { recursive: true });
    return json(res, 200, { ok: true });
  }
  if (route === '/rename' && req.method === 'POST') {
    const b = await bodyJson(req);
    const from = resolvePath(b.from), to = resolvePath(b.to);
    if (from === userRoot()) return json(res, 400, { error: 'nu se poate' });
    if (fs.existsSync(to)) return json(res, 409, { error: 'Există deja un fișier cu numele ăsta.' });
    await fsp.rename(from, to);
    return json(res, 200, { ok: true });
  }
  if (route === '/delete' && req.method === 'POST') {
    const b = await bodyJson(req);
    const f = resolvePath(b.path);
    if (f === userRoot()) return json(res, 400, { error: 'nu se poate' });
    if (b.permanent || als.getStore()?.role === 'prieten') await fsp.rm(f, { recursive: true, force: true });
    else await extra.toTrash(f);
    return json(res, 200, { ok: true });
  }
  if ((await extra.apiRoute(req, res, url, route)) !== false) return;
  for (const m of mods) if (m.apiRoute && (await m.apiRoute(req, res, url, route)) !== false) return;
  return json(res, 404, { error: 'nu există' });
}

// ---------- Server ----------
const extra = setupExtra({ ROOT, STATE, resolvePath, relOf, json, bodyJson, mimeOf, sessions, saveSessions, cookies, browser: remoteBrowser });
const MODBUS = {}; // obiect comun între module (ex. asistentul oferă bus.llm, torentele bus.torente)
// module suplimentare: fiecare fișier din mods/ exportă (ctx) => ({ apiRoute(req,res,url,route) → false dacă nu e al lui, upgrade(req,sock,head,url) → true dacă l-a preluat })
const mods = [];
for (const f of (() => { try { return fs.readdirSync(path.join(__dirname, 'mods')).filter(n => n.endsWith('.js')).sort(); } catch { return []; } })()) {
  try { mods.push(require('./mods/' + f)({ bus: MODBUS, ROOT, STATE, resolvePath, relOf, json, bodyJson, scrieSigur, mimeOf, authed, who: () => als.getStore(), runAs: (user, fn) => als.run(whoOf({ user: String(user || USER).toLowerCase() }) || { user: USER, role: 'admin', root: ROOT }, fn), people: () => [{ id: USER, name: USER, role: 'admin' }, ...Object.entries(profiles).map(([id, p]) => ({ id, name: p.name || id, role: 'prieten' }))], notify: (...a) => extra.notify(...a), toTrash: (...a) => extra.toTrash(...a) })); console.log('modul', f); }
  catch (e) { console.error('modulul', f, 'nu a pornit:', e.message); }
}
function storeFor(req) { const t = cookies(req).mz; return whoOf(t && sessions[t]) || { user: USER, role: 'anon', root: ROOT }; }
const server = https.createServer(tlsOpts(), (req, res) => als.run(storeFor(req), () => handle(req, res)));
async function handle(req, res) {
  const url = new URL(req.url, 'https://x');
  // deschis direct pe IP: certificatul e pentru numele sslip.io → mutăm pagina acolo (altfel browserul nu instalează aplicația)
  const hostOnly = String(req.headers.host || '').replace(/:\d+$/, '');
  if (req.method === 'GET' && /^\d+\.\d+\.\d+\.\d+$/.test(hostOnly) && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/p/') && !url.pathname.startsWith('/s/') && !url.pathname.startsWith('/w/')) {
    res.writeHead(301, { Location: `https://${hostOnly.replace(/\./g, '-')}.sslip.io${url.pathname}${url.search}` }); return res.end();
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    if (await als.run({ user: USER, role: 'anon', root: ROOT }, () => extra.publicRoute(req, res, url))) return;
    if (url.pathname.startsWith('/p/')) {
      if (!authed(req) || als.getStore().role !== 'admin') { res.writeHead(302, { Location: '/clasic/' }); return res.end(); }
      if (await extra.tunnelRoute(req, res, url)) return;
    }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/clasic') { res.writeHead(301, { Location: '/clasic/' }); return res.end(); }
    if (url.pathname === '/stabil') { res.writeHead(301, { Location: '/stabil/' }); return res.end(); }
    if (url.pathname === '/orizont') { res.writeHead(301, { Location: '/orizont/' }); return res.end(); }
    let p = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    const f = path.join(PUB, path.posix.normalize(p));
    if (!f.startsWith(PUB + path.sep)) { res.writeHead(404); return res.end(); }
    return await sendStatic(req, res, f, p, url);
  } catch (e) {
    const code = e.code === 'ENOENT' ? 404 : (typeof e.code === 'number' ? e.code : 500);
    if (code === 500) console.error(e);
    const msg = code === 404 ? 'Nu există.' : (code === 500 && als.getStore()?.role !== 'admin') ? 'Eroare internă.' : e.message;
    if (!res.headersSent) json(res, code, { error: msg });
    else res.end();
  }
}

// ---------- fișiere statice: comprimate o singură dată (brotli/gzip) și ținute în memorie, ETag + 304,
// iar în paginile HTML scripturile și stilurile primesc ?v=<amprentă> → telefonul le ține în cache pentru totdeauna
// și nu le mai cere deloc la deschidere (doar când se schimbă conținutul, adică altă amprentă).
const zlib = require('zlib');
const { promisify } = require('util');
const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
const STATIC = new Map(); // cale → Promise<{ mtime, size, raw, etag, type, br, gz }>
const COMPRIMABIL = /\.(js|mjs|css|html|json|svg|txt|webmanifest|map|xml|wasm|ttf|otf)$/i;
let staticBytes = 0;
async function loadStatic(f) {
  const st = await fsp.stat(f);
  if (!st.isFile()) throw Object.assign(new Error('Nu există.'), { code: 'ENOENT' });
  const hit = STATIC.get(f);
  if (hit) { const e = await hit.catch(() => null); if (e && e.mtime === st.mtimeMs && e.size === st.size) return e; }
  const pr = (async () => {
    let raw = await fsp.readFile(f);
    if (/\.html$/i.test(f)) raw = Buffer.from(await versionAssets(raw.toString(), path.dirname(f)));
    const e = { mtime: st.mtimeMs, size: st.size, raw, type: mimeOf(f),
      etag: '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"' };
    if (COMPRIMABIL.test(f) && raw.length > 1200) {
      [e.br, e.gz] = await Promise.all([
        brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }),
        gzip(raw, { level: 9 })]);
    }
    return e;
  })();
  const big = st.size > 6 << 20 || staticBytes > 300 << 20;
  if (!big) { STATIC.set(f, pr); staticBytes += st.size * 1.5; }
  pr.catch(() => STATIC.delete(f));
  return pr;
}
// src="x.js" / href="y.css" (relative sau de la rădăcină) → x.js?v=<amprentă>
async function versionAssets(html, dir) {
  const base = /<base\s+href="([^"]*)"/i.exec(html)?.[1];
  if (base) { if (!base.startsWith('/')) return html; dir = path.join(PUB, base); }   // <base href="/…">: căile relative pleacă de acolo
  const refs = new Set();
  html.replace(/\b(?:src|href)="([^"?#:]+\.(?:js|css))"/g, (m, u) => refs.add(u));
  const v = {};
  await Promise.all([...refs].map(async u => {
    const f = u.startsWith('/') ? path.join(PUB, u) : path.join(dir, u);
    if (!f.startsWith(PUB + path.sep)) return;
    try { v[u] = (await loadStatic(f)).etag.slice(1, 11); } catch { /* lipsește: rămâne cum e */ }
  }));
  return html.replace(/\b(src|href)="([^"?#:]+\.(?:js|css))"/g, (m, a, u) => v[u] ? `${a}="${u}?v=${v[u]}"` : m);
}
async function sendStatic(req, res, f, p, url) {
  const e = await loadStatic(f);
  const versioned = url.searchParams.has('v') && !/\.html$/i.test(f);
  const h = { 'Content-Type': e.type, ETag: e.etag, Vary: 'Accept-Encoding',
    'Cache-Control': versioned ? 'max-age=31536000, immutable' : 'no-cache',
    ...(p === '/sw.js' ? { 'Service-Worker-Allowed': '/' } : {}),
    // emulatorul GBA (mGBA în WebAssembly) folosește fire de execuție → pagina jocului și scripturile lui trebuie „izolate”
    ...(/^\/(gba|vendor\/mgba)\//.test(p) ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' } : {}) };
  if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, h); return res.end(); }
  const ae = String(req.headers['accept-encoding'] || '');
  let body = e.raw;
  if (e.br && /\bbr\b/.test(ae)) { body = e.br; h['Content-Encoding'] = 'br'; }
  else if (e.gz && /\bgzip\b/.test(ae)) { body = e.gz; h['Content-Encoding'] = 'gzip'; }
  h['Content-Length'] = body.length;
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// Terminal prin WebSocket
const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });
server.on('upgrade', (req, sock, head) => {
  const url = new URL(req.url, 'https://x');
  if (storeFor(req).role !== 'admin') { sock.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return sock.destroy(); }
  const origin = req.headers.origin || '';
  if (authed(req) && (!origin || new URL(origin).host === req.headers.host)) for (const m of mods) if (m.upgrade && m.upgrade(req, sock, head, url)) return;
  if (!['/api/term', '/api/browser'].includes(url.pathname) || !authed(req) || (origin && new URL(origin).host !== req.headers.host)) {
    sock.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return sock.destroy();
  }
  if (url.pathname === '/api/browser') return wss.handleUpgrade(req, sock, head, ws => remoteBrowser.attach(ws));
  wss.handleUpgrade(req, sock, head, ws => {
    const sh = pty.spawn('/bin/bash', ['-l'], {
      name: 'xterm-256color', cols: 80, rows: 24, cwd: ROOT,
      env: { ...process.env, HOME: ROOT, TERM: 'xterm-256color', LANG: 'C.UTF-8', APP_PASS: '' },
    });
    sh.onData(d => ws.readyState === 1 && ws.send(d));
    sh.onExit(() => ws.close());
    ws.on('message', (m, bin) => {
      const s = m.toString();
      if (s[0] === '\x00') { // mesaj de control: redimensionare
        try { const { cols, rows } = JSON.parse(s.slice(1)); sh.resize(Math.max(10, cols | 0), Math.max(5, rows | 0)); } catch { /* ignorăm */ }
      } else sh.write(s);
    });
    ws.on('close', () => { try { sh.kill(); } catch { /* deja închis */ } });
  });
});

// certificatul reînnoit se încarcă fără repornire
let tlsT = 0;
try { fs.mkdirSync(TLS_DIR, { recursive: true }); fs.watch(TLS_DIR, () => { clearTimeout(tlsT); tlsT = setTimeout(() => { try { server.setSecureContext(tlsOpts()); console.log('certificat reîncărcat'); } catch (e) { console.error(e.message); } }, 2000); }); } catch { /* fără supraveghere */ }

server.listen(PORT, () => {
  console.log(`Mozaic pornit pe ${PORT}, fișiere în ${ROOT}`);
  // încălzește cache-ul: pagina principală trage după ea toate scripturile și stilurile (comprimate o dată)
  setTimeout(() => { for (const x of ['index.html', 'clasic/index.html']) loadStatic(path.join(PUB, x)).catch(() => {}); }, 500);
});
