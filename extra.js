'use strict';
// Mozaic — funcții suplimentare: notificări push, coș de gunoi și versiuni, descărcări pe server, paznic de pagini,
// alarme de securitate, conectare prin cod, buzunar (clipboard), linkuri de partajare și cutii de primire,
// sarcini programate, citește mai târziu, analiza spațiului, tunel spre porturi, mementouri pe server.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { spawn } = require('child_process');
const webproxy = require('./webproxy');
let webpush = null;
try { webpush = require('web-push'); } catch { /* fără push */ }

module.exports = function setup(ctx) {
  const { ROOT, STATE, resolvePath, relOf, json, bodyJson, mimeOf, sessions, saveSessions, cookies, browser } = ctx;
  const MZ = path.join(ROOT, '.mozaic');
  fs.mkdirSync(MZ, { recursive: true });

  // ---------- stocare simplă în /state ----------
  const load = (n, d) => { try { return JSON.parse(fs.readFileSync(path.join(STATE, n + '.json'), 'utf8')); } catch { return d; } };
  const saveT = {};
  const save = (n, v) => { clearTimeout(saveT[n]); saveT[n] = setTimeout(() => fs.writeFile(path.join(STATE, n + '.json'), JSON.stringify(v), () => {}), 200); };
  const id = (n = 8) => crypto.randomBytes(n).toString('hex');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeName = n => String(n || 'fișier').split(/[\\/]/).pop().replace(/[\x00-\x1f<>:"|?*]/g, '_').replace(/^\.+/, '_').slice(0, 180) || 'fișier';
  async function freeName(dir, name) {
    let n = name, i = 1;
    const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
    while (fs.existsSync(path.join(dir, n))) n = `${base} (${i++})${ext}`;
    return path.join(dir, n);
  }
  const fmtSize = b => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(1) : b) + ' ' + u[i]; };

  // =====================================================================
  // 2. Notificări: listă în aplicație + push pe telefon
  // =====================================================================
  const notes = load('notes', []);
  let subs = load('push', []);
  let vapid = load('vapid', null);
  if (webpush && !vapid) { vapid = webpush.generateVAPIDKeys(); fs.writeFileSync(path.join(STATE, 'vapid.json'), JSON.stringify(vapid)); }
  if (webpush && vapid) webpush.setVapidDetails('mailto:mozaic@localhost', vapid.publicKey, vapid.privateKey);
  const listeners = new Set(); // long-poll pentru aplicațiile deschise
  function notify(title, body = '', opt = {}) {
    const n = { id: id(6), t: Date.now(), title, body, kind: opt.kind || 'info', url: opt.url || '/clasic/', tag: opt.tag };
    notes.unshift(n); notes.length = Math.min(notes.length, 150); save('notes', notes);
    for (const l of listeners) l(n);
    if (webpush && subs.length) {
      const payload = JSON.stringify({ title, body, url: n.url, tag: n.tag || n.id, kind: n.kind });
      for (const s of subs.slice()) {
        webpush.sendNotification(s.sub, payload, { TTL: 3600 * 12 }).catch(e => {
          if (e.statusCode === 404 || e.statusCode === 410) { subs = subs.filter(x => x !== s); save('push', subs); }
        });
      }
    }
    return n;
  }

  // =====================================================================
  // 5. Coș de gunoi și versiuni
  // =====================================================================
  const TRASH = path.join(MZ, 'trash'), VERS = path.join(MZ, 'versions');
  fs.mkdirSync(TRASH, { recursive: true }); fs.mkdirSync(VERS, { recursive: true });
  let trash = load('trash', []);
  async function sizeOf(f) {
    const st = await fsp.lstat(f);
    if (!st.isDirectory()) return st.size;
    let s = 0;
    for (const e of await fsp.readdir(f).catch(() => [])) s += await sizeOf(path.join(f, e)).catch(() => 0);
    return s;
  }
  async function toTrash(full) {
    const rel = relOf(full);
    if (rel.startsWith('/.mozaic/trash')) { await fsp.rm(full, { recursive: true, force: true }); return; }
    const st = await fsp.stat(full);
    const tid = Date.now().toString(36) + id(3);
    const dir = path.join(TRASH, tid);
    await fsp.mkdir(dir, { recursive: true });
    const size = await sizeOf(full).catch(() => 0);
    await fsp.rename(full, path.join(dir, path.basename(full)));
    trash.unshift({ id: tid, name: path.basename(full), orig: rel, t: Date.now(), dir: st.isDirectory(), size });
    save('trash', trash);
  }
  async function snapshotVersion(full) {
    try {
      const st = await fsp.stat(full);
      if (!st.isFile() || st.size > 20e6) return;
      const rel = relOf(full);
      if (rel.startsWith('/.mozaic/trash') || rel.startsWith('/.mozaic/versions') || rel.startsWith('/.mozaic/clip')) return;
      const vd = path.join(VERS, crypto.createHash('sha1').update(rel).digest('hex').slice(0, 20));
      await fsp.mkdir(vd, { recursive: true });
      await fsp.writeFile(path.join(vd, '_path'), rel);
      const list = (await fsp.readdir(vd)).filter(x => x !== '_path').sort();
      // nu păstrăm versiuni la fiecare tastă: cel mult una la 2 minute
      const last = list[list.length - 1];
      if (last && Date.now() - +last < 120e3) return;
      await fsp.copyFile(full, path.join(vd, String(Date.now())));
      for (const old of list.slice(0, Math.max(0, list.length + 1 - 15))) await fsp.rm(path.join(vd, old), { force: true });
    } catch { /* fără versiune */ }
  }
  const versDir = rel => path.join(VERS, crypto.createHash('sha1').update(rel).digest('hex').slice(0, 20));
  setInterval(async () => { // golire automată după 30 de zile
    const old = trash.filter(x => Date.now() - x.t > 30 * 864e5);
    for (const x of old) await fsp.rm(path.join(TRASH, x.id), { recursive: true, force: true });
    if (old.length) { trash = trash.filter(x => !old.includes(x)); save('trash', trash); }
  }, 3600e3);

  // =====================================================================
  // 4. Descărcări pe server
  // =====================================================================
  const DL = path.join(ROOT, 'Downloads');
  let dls = load('downloads', []).map(d => d.state === 'running' ? { ...d, state: 'error', error: 'întreruptă de o repornire' } : d);
  const procs = new Map();
  const MEDIA_RE = /(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|facebook\.com|fb\.watch|instagram\.com|twitter\.com|x\.com|soundcloud\.com|twitch\.tv|dailymotion\.com|reddit\.com|bandcamp\.com|mixcloud\.com)/i;
  function dlUpdate(d) { save('downloads', dls); }
  function startDownload(url, mode = 'auto', folder = '/Downloads') {
    const d = { id: id(5), url, mode, folder, t: Date.now(), state: 'running', pct: 0, name: '', size: 0, error: '' };
    dls.unshift(d); dls.length = Math.min(dls.length, 60); dlUpdate(d);
    const dir = resolvePath(folder);
    fs.mkdirSync(dir, { recursive: true });
    const useYt = mode === 'audio' || mode === 'video' || (mode === 'auto' && MEDIA_RE.test(url));
    const done = (ok, err) => {
      procs.delete(d.id);
      d.state = ok ? 'done' : (d.state === 'cancelled' ? 'cancelled' : 'error'); d.error = err || ''; d.pct = ok ? 100 : d.pct; d.end = Date.now();
      dlUpdate(d);
      if (ok) notify('Descărcare terminată', `${d.name} (${fmtSize(d.size)})`, { kind: 'download', url: '/clasic/#descarcari' });
      else if (d.state === 'error') notify('Descărcare eșuată', `${d.name || url}: ${d.error}`.slice(0, 200), { kind: 'warn', url: '/clasic/#descarcari' });
    };
    if (useYt) {
      const args = ['--newline', '--no-playlist', '--no-mtime', '--restrict-filenames', '-P', dir, '-o', '%(title).120B [%(id)s].%(ext)s', '--print', 'after_move:filepath'];
      if (mode === 'audio') args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0');
      else args.push('-f', 'bv*[height<=1080]+ba/b[height<=1080]/b', '--merge-output-format', 'mp4');
      args.push(url);
      const p = spawn('yt-dlp', args, { cwd: dir });
      procs.set(d.id, p);
      let out = '', errTxt = '';
      const onLine = l => {
        const m = /\[download\]\s+([\d.]+)%(?:\s+of\s+~?\s*([\d.]+)(\w+))?/.exec(l);
        if (m) { d.pct = Math.min(99, +m[1]); if (m[2]) { const mult = { KiB: 1024, MiB: 1048576, GiB: 1073741824 }[m[3]] || 1; d.size = Math.round(+m[2] * mult); } }
        const dest = /\[(?:download|Merger|ExtractAudio)\].*?(?:Destination: |into ")(.+?)"?$/.exec(l);
        if (dest) d.name = path.basename(dest[1]);
      };
      let buf = '';
      p.stdout.on('data', c => { buf += c; out += c; const ls = buf.split('\n'); buf = ls.pop(); ls.forEach(onLine); });
      p.stderr.on('data', c => { errTxt += c; errTxt = errTxt.slice(-2000); });
      p.on('error', e => done(false, e.message));
      p.on('close', async code => {
        const fp = out.trim().split('\n').filter(l => l.startsWith('/')).pop();
        if (code === 0 && fp) { d.name = path.basename(fp); d.path = relOf(fp); d.size = (await fsp.stat(fp).catch(() => ({ size: d.size }))).size; done(true); }
        else done(false, (errTxt.split('\n').filter(l => /ERROR/.test(l)).pop() || errTxt.trim().split('\n').pop() || 'eroare ' + code).replace(/^ERROR:\s*/, '').slice(0, 200));
      });
      return d;
    }
    // descărcare directă
    const ac = new AbortController();
    procs.set(d.id, { kill: () => ac.abort() });
    (async () => {
      try {
        const r = await fetch(url, { signal: ac.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36' } });
        if (!r.ok) throw new Error('serverul a răspuns ' + r.status);
        let name = '';
        const cd = r.headers.get('content-disposition') || '';
        const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
        if (m) { try { name = decodeURIComponent(m[1]); } catch { name = m[1]; } }
        if (!name) { try { name = decodeURIComponent(new URL(r.url).pathname.split('/').pop()); } catch { /* fără nume */ } }
        if (!name) name = 'descarcare';
        if (!path.extname(name)) { const ct = (r.headers.get('content-type') || '').split(';')[0]; const ext = { 'text/html': '.html', 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'application/zip': '.zip' }[ct]; if (ext) name += ext; }
        const target = await freeName(dir, safeName(name));
        d.name = path.basename(target);
        const total = +r.headers.get('content-length') || 0;
        const tmp = target + '.part';
        const w = fs.createWriteStream(tmp);
        let got = 0;
        for await (const chunk of r.body) {
          got += chunk.length; d.size = got; if (total) d.pct = Math.min(99, Math.round(got / total * 100));
          if (!w.write(chunk)) await new Promise(res => w.once('drain', res));
        }
        await new Promise((res, rej) => w.end(err => err ? rej(err) : res()));
        await fsp.rename(tmp, target);
        d.path = relOf(target);
        done(true);
      } catch (e) { done(false, ac.signal.aborted ? 'anulată' : e.message); }
    })();
    return d;
  }
  setInterval(() => { if (dls.some(d => d.state === 'running')) save('downloads', dls); }, 3000);

  // =====================================================================
  // 8. Paznic de pagini
  // =====================================================================
  let watches = load('watches', []);
  function pageText(html) {
    return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<(br|p|div|li|tr|h\d|section|article|td|th)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  }
  async function checkWatch(w, manual) {
    w.checking = true;
    try {
      let text;
      if (w.render && browser.render) text = await browser.render(w.url);
      else {
        const r = await fetch(w.url, { redirect: 'follow', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36', 'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.6' } });
        if (!r.ok) throw new Error('răspuns ' + r.status);
        text = pageText(await r.text());
      }
      if (w.match) { // urmărim doar zona din jurul unui cuvânt-cheie
        const i = text.toLowerCase().indexOf(w.match.toLowerCase());
        text = i < 0 ? `(„${w.match}” nu apare pe pagină)` : text.slice(Math.max(0, i - 150), i + 350);
      }
      text = text.slice(0, 60000);
      const hash = crypto.createHash('sha1').update(text).digest('hex');
      w.lastCheck = Date.now(); w.error = '';
      if (w.hash && hash !== w.hash) {
        const before = new Set((w.text || '').split('\n'));
        const added = text.split('\n').filter(l => !before.has(l) && l.length > 1).slice(0, 6);
        w.changedAt = Date.now(); w.changes = (w.changes || 0) + 1;
        w.diff = added.join('\n').slice(0, 800);
        w.history = [{ t: Date.now(), diff: w.diff }, ...(w.history || [])].slice(0, 20);
        notify('S-a schimbat: ' + w.name, w.diff.slice(0, 180) || 'Pagina are conținut nou.', { kind: 'watch', url: '/clasic/#paznic' });
      }
      w.hash = hash; w.text = text;
    } catch (e) { w.error = e.message; w.lastCheck = Date.now(); if (manual) throw e; }
    finally { w.checking = false; save('watches', watches); }
  }
  setInterval(() => {
    for (const w of watches) if (w.on && !w.checking && Date.now() - (w.lastCheck || 0) > (w.every || 60) * 60e3) checkWatch(w).catch(() => {});
  }, 60e3);

  // =====================================================================
  // 9. Securitate: conectări, parole greșite, SSH
  // =====================================================================
  let sec = load('security', { events: [], ips: [] });
  function secEvent(kind, text, ip) {
    sec.events.unshift({ t: Date.now(), kind, text, ip }); sec.events.length = Math.min(sec.events.length, 300); save('security', sec);
  }
  const failCount = new Map();
  function onLogin(ok, ip, ua, how = 'parolă') {
    if (ok) {
      const known = sec.ips.includes(ip);
      secEvent('login', `Conectare reușită (${how}) · ${ua.slice(0, 80)}`, ip);
      if (!known) { sec.ips.push(ip); sec.ips = sec.ips.slice(-50); save('security', sec); notify('Conectare nouă în Mozaic', `De la ${ip} (${how}). Dacă nu ai fost tu, deconectează sesiunea din Securitate.`, { kind: 'security', url: '/clasic/#securitate' }); }
      failCount.delete(ip);
    } else {
      secEvent('fail', 'Parolă greșită', ip);
      const n = (failCount.get(ip) || 0) + 1; failCount.set(ip, n);
      if (n === 3) notify('Încercări de parolă', `3 parole greșite de la ${ip}.`, { kind: 'security', url: '/clasic/#securitate' });
    }
  }
  // SSH: un script pe server scrie liniile din jurnal în /state/ssh.log (vezi ssh-watch.sh)
  const SSH_F = path.join(STATE, 'ssh.log');
  let sshPos = 0; try { sshPos = fs.statSync(SSH_F).size; } catch { /* încă nu există */ }
  sec.sshFails = sec.sshFails || {};
  setInterval(() => {
    let st; try { st = fs.statSync(SSH_F); } catch { return; }
    if (st.size < sshPos) sshPos = 0;
    if (st.size === sshPos) return;
    const fd = fs.openSync(SSH_F, 'r'); const b = Buffer.alloc(Math.min(st.size - sshPos, 2e6)); fs.readSync(fd, b, 0, b.length, sshPos); fs.closeSync(fd);
    sshPos = st.size;
    const day = new Date().toISOString().slice(0, 10);
    for (const l of b.toString('utf8').split('\n')) {
      let m = /Accepted (\S+) for (\S+) from (\S+)/.exec(l);
      if (m) { secEvent('ssh', `SSH: ${m[2]} conectat (${m[1]})`, m[3]); notify('Conectare SSH pe server', `${m[2]} de la ${m[3]} (${m[1]})`, { kind: 'security', url: '/clasic/#securitate' }); continue; }
      m = /(?:Failed \S+ for (?:invalid user )?(\S+)|Invalid user (\S+)) from (\S+)/.exec(l);
      if (m) { const k = day; sec.sshFails[k] = sec.sshFails[k] || { n: 0, ips: {} }; sec.sshFails[k].n++; sec.sshFails[k].ips[m[3]] = (sec.sshFails[k].ips[m[3]] || 0) + 1; }
    }
    const keys = Object.keys(sec.sshFails).sort(); for (const k of keys.slice(0, -14)) delete sec.sshFails[k];
    save('security', sec);
  }, 20e3);

  // =====================================================================
  // 6. Conectare prin cod + sesiuni
  // =====================================================================
  const pairs = new Map(); // secret -> { code, t, ip, ua, ok, token }
  const pairTries = new Map();
  const sid = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 12);
  function newSession(req) {
    const t = crypto.randomBytes(32).toString('hex');
    sessions[t] = { t: Date.now(), ua: String(req.headers['user-agent'] || '').slice(0, 120), ip: req.socket.remoteAddress, last: Date.now() };
    saveSessions();
    return t;
  }
  setInterval(() => { for (const [k, p] of pairs) if (Date.now() - p.t > 5 * 60e3) pairs.delete(k); }, 60e3);

  // =====================================================================
  // 7. Buzunar (clipboard comun)
  // =====================================================================
  let clip = load('clip', []);
  const clipWait = new Set();
  function clipPush(item) {
    clip.unshift(item); clip.length = Math.min(clip.length, 60); save('clip', clip);
    for (const w of clipWait) w(item);
  }

  // =====================================================================
  // 3. Primite (din meniul Partajare al telefonului)
  // =====================================================================
  let inbox = load('inbox', []);

  // =====================================================================
  // 10. Linkuri de partajare și cutii de primire
  // =====================================================================
  let links = load('links', []);
  const linkOk = l => l && (!l.exp || Date.now() < l.exp) && !l.off;

  // =====================================================================
  // 11. Sarcini programate
  // =====================================================================
  let tasks = load('tasks', []);
  const running = new Map();
  function runTask(t, why = 'programat') {
    if (running.has(t.id)) return;
    const start = Date.now();
    const p = spawn('/bin/bash', ['-lc', t.cmd], { cwd: ROOT, env: { ...process.env, HOME: ROOT, APP_PASS: '', LANG: 'C.UTF-8' } });
    running.set(t.id, p);
    let out = '';
    const add = c => { out += c; if (out.length > 16000) out = out.slice(-12000); };
    p.stdout.on('data', add); p.stderr.on('data', add);
    const kill = setTimeout(() => { out += '\n[oprită după 15 minute]'; p.kill('SIGKILL'); }, 15 * 60e3);
    p.on('close', code => {
      clearTimeout(kill); running.delete(t.id);
      const run = { t: start, ms: Date.now() - start, code, out: out.slice(-6000), why };
      t.runs = [run, ...(t.runs || [])].slice(0, 10); t.last = start;
      save('tasks', tasks);
      const firstLine = out.trim().split('\n').slice(-3).join(' · ').slice(0, 180);
      if (t.notify === 'always' || (t.notify !== 'never' && code !== 0)) notify(code === 0 ? `Sarcină: ${t.name}` : `Sarcina „${t.name}” a eșuat`, firstLine || (code === 0 ? 'Terminată.' : 'cod ' + code), { kind: code === 0 ? 'task' : 'warn', url: '/clasic/#automatizari' });
    });
  }
  function due(t, now) {
    if (!t.on) return false;
    const last = t.last || t.created || 0;
    if (t.kind === 'every') return now - last >= Math.max(1, t.every || 60) * 60e3;
    if (t.kind === 'daily' || t.kind === 'weekly') {
      const [hh, mm] = String(t.at || '08:00').split(':').map(Number);
      const d = new Date(now);
      if (t.kind === 'weekly' && Array.isArray(t.days) && !t.days[(d.getDay() + 6) % 7]) return false;
      const slot = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm).getTime();
      return now >= slot && now - slot < 5 * 60e3 && last < slot;
    }
    return false;
  }
  setInterval(() => { const now = Date.now(); for (const t of tasks) if (due(t, now)) runTask(t); }, 20e3);

  // =====================================================================
  // 2b. Mementouri și alarme pe server (ca să sune și cu pagina închisă)
  // =====================================================================
  const fired = new Set();
  setInterval(async () => {
    const now = new Date(), key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
    try {
      const al = JSON.parse(await fsp.readFile(path.join(MZ, 'alarme.json'), 'utf8'));
      const idx = (now.getDay() + 6) % 7;
      for (const [i, a] of (Array.isArray(al) ? al : []).entries()) {
        if (a.on && a.days?.[idx] && +a.hour === now.getHours() && +a.min === now.getMinutes() && !fired.has('a' + i + key)) {
          fired.add('a' + i + key);
          notify('⏰ Alarmă ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), a.label || 'Alarmă', { kind: 'alarm', tag: 'alarm', url: '/clasic/#ceas' });
        }
      }
    } catch { /* fără alarme */ }
    try {
      const cal = JSON.parse(await fsp.readFile(path.join(MZ, 'calendar.json'), 'utf8'));
      for (const ev of Array.isArray(cal) ? cal : []) {
        if (!ev.memento || !ev.start) continue;
        const start = new Date(ev.toataZiua ? ev.start.slice(0, 10) + 'T09:00' : ev.start).getTime();
        const k = 'c' + (ev.id || ev.titlu) + ev.start + ev.memento;
        if (now >= start - ev.memento * 60e3 && now < start && !fired.has(k)) {
          fired.add(k);
          const hhmm = ev.toataZiua ? 'toată ziua' : ev.start.slice(11, 16);
          notify('Memento: ' + (ev.titlu || 'programare'), `${hhmm}${ev.loc ? ' · ' + ev.loc : ''}`, { kind: 'cal', url: '/clasic/#calendar' });
        }
      }
    } catch { /* fără calendar */ }
    if (fired.size > 5000) fired.clear();
  }, 20e3);

  // =====================================================================
  // 12. Citește mai târziu
  // =====================================================================
  let reads = load('reads', []);
  async function saveForLater(url) {
    const r = { id: id(5), url, t: Date.now(), state: 'running', title: url };
    reads.unshift(r); save('reads', reads);
    (async () => {
      try {
        const snap = await browser.snapshot(url);
        const dir = path.join(ROOT, 'Citește');
        await fsp.mkdir(dir, { recursive: true });
        const base = safeName((snap.title || 'Pagină').slice(0, 90));
        const htmlF = await freeName(dir, base + '.html');
        await fsp.writeFile(htmlF, snap.html);
        const pdfF = htmlF.replace(/\.html$/, '.pdf');
        if (snap.pdf) await fsp.writeFile(pdfF, snap.pdf);
        Object.assign(r, { state: 'done', title: snap.title, site: snap.site, words: snap.words, html: relOf(htmlF), pdf: snap.pdf ? relOf(pdfF) : null, excerpt: snap.excerpt });
        notify('Salvat pentru mai târziu', snap.title, { kind: 'read', url: '/clasic/#citeste' });
      } catch (e) { Object.assign(r, { state: 'error', error: e.message }); }
      save('reads', reads);
    })();
    return r;
  }

  // =====================================================================
  // 14. Ce ocupă spațiu
  // =====================================================================
  const duCache = new Map();
  async function du(dirFull) {
    const c = duCache.get(dirFull); if (c && Date.now() - c.t < 120e3) return c.v;
    let count = 0; const big = [];
    async function walk(d) {
      let s = 0, ents;
      try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return 0; }
      for (const e of ents) {
        if (++count > 400000) break;
        const f = path.join(d, e.name);
        if (e.isDirectory()) s += await walk(f);
        else if (e.isFile()) { try { const st = await fsp.lstat(f); s += st.size; if (st.size > 5e6) { big.push({ path: relOf(f), size: st.size, mtime: st.mtimeMs }); if (big.length > 400) { big.sort((a, b) => b.size - a.size); big.length = 100; } } } catch { /* ignorat */ } }
      }
      return s;
    }
    const kids = [];
    let files = 0;
    for (const e of await fsp.readdir(dirFull, { withFileTypes: true })) {
      const f = path.join(dirFull, e.name);
      if (e.isDirectory()) kids.push({ name: e.name, dir: true, size: await walk(f) });
      else if (e.isFile()) { const st = await fsp.lstat(f).catch(() => ({ size: 0 })); files += st.size; kids.push({ name: e.name, dir: false, size: st.size }); if (st.size > 5e6) big.push({ path: relOf(f), size: st.size, mtime: st.mtimeMs }); }
    }
    kids.sort((a, b) => b.size - a.size);
    big.sort((a, b) => b.size - a.size);
    const v = { path: relOf(dirFull), total: kids.reduce((s, k) => s + k.size, 0), items: kids.slice(0, 80), big: big.slice(0, 25), scanned: count, partial: count > 400000 };
    duCache.set(dirFull, { t: Date.now(), v });
    return v;
  }

  // =====================================================================
  // 15. Tunel spre porturile serverului
  // =====================================================================
  let gw = '172.17.0.1';
  try { // gateway-ul implicit al containerului = serverul gazdă
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) { const hex = line.split('\t')[2]; gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.'); }
  } catch { /* rămâne implicit */ }
  let tunnels = load('tunnels', [{ port: 80, name: 'Tărâm (jocul)', tls: false }, { port: 3001, name: 'Desktop', tls: true }]);
  function proxy(req, res, port, tls, rest) {
    const mod = tls ? https : http;
    const headers = { ...req.headers, host: `${gw}:${port}` };
    delete headers.cookie; delete headers.origin; delete headers.referer;
    const preq = mod.request({ host: gw, port, method: req.method, path: rest, headers, rejectUnauthorized: false, timeout: 30000 }, pres => {
      const h = { ...pres.headers };
      const prefix = `/p/${port}`;
      if (h.location) { try { const u = new URL(h.location, `http://${gw}:${port}`); if (u.hostname === gw || h.location.startsWith('/')) h.location = prefix + u.pathname + u.search; } catch { /* lăsăm */ } }
      delete h['content-security-policy']; delete h['x-frame-options'];
      if (h['set-cookie']) h['set-cookie'] = [].concat(h['set-cookie']).map(c => c.replace(/;\s*path=[^;]*/i, '') + `; Path=${prefix}/`);
      const ct = String(h['content-type'] || '');
      if (/text\/html/.test(ct) && !h['content-encoding']) {
        // pentru linkurile absolute (/ceva) adăugăm <base>; nu acoperă tot, dar ajută
        const chunks = [];
        pres.on('data', c => chunks.push(c));
        pres.on('end', () => {
          let body = Buffer.concat(chunks).toString('utf8');
          body = body.replace(/(<head[^>]*>)/i, `$1<base href="${prefix}/">`).replace(/(href|src|action)=("|')\/(?!\/)/g, `$1=$2${prefix}/`);
          delete h['content-length'];
          res.writeHead(pres.statusCode, h); res.end(body);
        });
      } else { res.writeHead(pres.statusCode, h); pres.pipe(res); }
    });
    preq.on('timeout', () => preq.destroy(new Error('timp expirat')));
    preq.on('error', e => { if (!res.headersSent) { res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<meta name=viewport content="width=device-width"><p style="font:16px sans-serif;padding:20px">Nu răspunde nimic pe portul ${port} al serverului (${esc(e.message)}).</p>`); } });
    req.pipe(preq);
  }

  // =====================================================================
  // Pagini publice (fără cont): linkuri de partajare, cutii de primire, conectare prin cod
  // =====================================================================
  const page = (title, body) => `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font:15px/1.45 Tahoma,Verdana,sans-serif;margin:0;background:#dfe6f2;color:#111}.top{background:linear-gradient(#3a7bd5,#0b2f7a);color:#fff;padding:10px 14px;font-weight:bold}
.box{max-width:560px;margin:16px auto;background:#fff;border:1px solid #9aa8bf;padding:14px 16px}a.btn,button{display:inline-block;background:linear-gradient(#fff,#d9d9d9);border:1px solid #777;padding:7px 16px;color:#000;text-decoration:none;font:inherit;border-radius:2px}
.row{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #e3e3e3}.row a{color:#0b3fa8;word-break:break-all}.sub{color:#666;font-size:13px}.bar{height:10px;border:1px solid #888;margin-top:6px}.bar i{display:block;height:100%;background:#3c9a3c;width:0}</style></head>
<body><div class="top">Mozaic · ${esc(title)}</div><div class="box">${body}</div></body></html>`;
  async function publicRoute(req, res, url) {
    const p = url.pathname;
    if (p.startsWith('/w/')) return webproxy.handle(req, res, url, 'https://' + String(req.headers.host || '').replace(/[^\w.:\[\]-]/g, ''));
    // --- link de descărcare: /s/<token>[/f/<nume>]
    let m = /^\/s\/([a-f0-9]{20})(?:\/f\/(.+))?$/.exec(p);
    if (m) {
      const l = links.find(x => x.token === m[1]);
      if (!linkOk(l) || l.kind === 'upload') { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page('Link expirat', '<p>Linkul nu mai este valabil.</p>')); return true; }
      const base = resolvePath(l.path);
      let target = base;
      if (m[2]) { target = path.resolve(base, decodeURIComponent(m[2])); if (!target.startsWith(base + path.sep)) { res.writeHead(400); res.end(); return true; } }
      const st = await fsp.stat(target).catch(() => null);
      if (!st) { res.writeHead(404); res.end('Nu există.'); return true; }
      if (st.isDirectory()) {
        const ents = (await fsp.readdir(target, { withFileTypes: true })).filter(e => e.isFile() && !e.name.startsWith('.'));
        const rows = await Promise.all(ents.map(async e => { const s = await fsp.stat(path.join(target, e.name)); return `<div class="row"><a href="/s/${l.token}/f/${encodeURIComponent(path.relative(base, path.join(target, e.name)))}">${esc(e.name)}</a><span class="sub">${fmtSize(s.size)}</span></div>`; }));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(page(path.basename(target), `<h3 style="margin-top:0">${esc(path.basename(target))}</h3>${rows.join('') || '<p>Dosarul e gol.</p>'}${l.exp ? `<p class="sub">Linkul expiră la ${new Date(l.exp).toLocaleString('ro-RO')}.</p>` : ''}`));
        return true;
      }
      if (url.searchParams.get('dl') !== '1' && !m[2]) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(page(path.basename(target), `<h3 style="margin-top:0;word-break:break-all">${esc(path.basename(target))}</h3><p class="sub">${fmtSize(st.size)}</p><p><a class="btn" href="?dl=1">Descărcare</a></p>${l.exp ? `<p class="sub">Linkul expiră la ${new Date(l.exp).toLocaleString('ro-RO')}.</p>` : ''}`));
        return true;
      }
      l.hits = (l.hits || 0) + 1; save('links', links);
      if (l.hits === 1) notify('Link de partajare folosit', `Cineva a descărcat „${path.basename(target)}”.`, { kind: 'share', url: '/clasic/#partajare' });
      res.writeHead(200, { 'Content-Type': mimeOf(target), 'Content-Length': st.size, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(target))}` });
      fs.createReadStream(target).pipe(res);
      return true;
    }
    // --- cutie de primire: /u/<token> (pagina) și /u/<token>/put?name= (încărcare)
    m = /^\/u\/([a-f0-9]{20})(\/put)?$/.exec(p);
    if (m) {
      const l = links.find(x => x.token === m[1]);
      if (!linkOk(l) || l.kind !== 'upload') { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page('Link expirat', '<p>Cutia de primire nu mai este deschisă.</p>')); return true; }
      if (!m[2]) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(page('Trimite fișiere', `<h3 style="margin-top:0">${esc(l.title || 'Trimite-mi fișiere')}</h3><p class="sub">Alege unul sau mai multe fișiere (până la ${fmtSize(l.max || 2e9)} fiecare).</p>
<input type="file" id="f" multiple><p><button id="b">Trimite</button></p><div id="o"></div>
<script>
const o=document.getElementById('o');document.getElementById('b').onclick=async()=>{const fs=[...document.getElementById('f').files];for(const f of fs){const r=document.createElement('div');r.className='row';r.innerHTML='<span></span><span class=sub>0%</span>';r.firstChild.textContent=f.name;const bar=document.createElement('div');bar.className='bar';bar.innerHTML='<i></i>';o.append(r,bar);
await new Promise(ok=>{const x=new XMLHttpRequest();x.open('PUT',location.pathname+'/put?name='+encodeURIComponent(f.name));x.upload.onprogress=e=>{const p=Math.round(e.loaded/e.total*100);bar.firstChild.style.width=p+'%';r.lastChild.textContent=p+'%'};x.onload=()=>{r.lastChild.textContent=x.status<300?'trimis ✓':'eroare';ok()};x.onerror=()=>{r.lastChild.textContent='eroare';ok()};x.send(f)})}};
</script>`));
        return true;
      }
      if (req.method !== 'PUT') { res.writeHead(405); res.end(); return true; }
      const max = l.max || 2e9;
      if (+req.headers['content-length'] > max) { res.writeHead(413); res.end(); return true; }
      const dir = resolvePath(l.path);
      await fsp.mkdir(dir, { recursive: true });
      const target = await freeName(dir, safeName(url.searchParams.get('name')));
      const tmp = target + '.part';
      let got = 0;
      const ok = await new Promise(resolve => {
        const w = fs.createWriteStream(tmp);
        req.on('data', c => { got += c.length; if (got > max) { req.destroy(); w.destroy(); resolve(false); } });
        req.pipe(w); w.on('finish', () => resolve(true)); w.on('error', () => resolve(false)); req.on('error', () => resolve(false));
      });
      if (!ok) { await fsp.rm(tmp, { force: true }); if (!res.headersSent) { res.writeHead(400); res.end(); } return true; }
      await fsp.rename(tmp, target);
      l.hits = (l.hits || 0) + 1; save('links', links);
      notify('Ai primit un fișier', `${path.basename(target)} (${fmtSize(got)}) în ${l.path}`, { kind: 'share', url: '/clasic/#partajare' });
      res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok');
      return true;
    }
    // --- conectare prin cod: pornire și verificare (din calculatorul nou, fără cont)
    if (p === '/api/pair/start' && req.method === 'POST') {
      const ip = req.socket.remoteAddress, now = Date.now();
      const l = (pairTries.get(ip) || []).filter(t => now - t < 10 * 60e3); l.push(now); pairTries.set(ip, l);
      if (l.length > 10) { json(res, 429, { error: 'Prea multe încercări.' }); return true; }
      const secret = id(16);
      let code; do code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); while ([...pairs.values()].some(x => x.code === code));
      pairs.set(secret, { code, t: now, ip, ua: String(req.headers['user-agent'] || '').slice(0, 160), ok: false });
      json(res, 200, { secret, code, ttl: 180 });
      return true;
    }
    if (p === '/api/pair/poll') {
      const pr = pairs.get(url.searchParams.get('secret') || '');
      if (!pr || Date.now() - pr.t > 180e3) { json(res, 410, { error: 'Codul a expirat.' }); return true; }
      if (pr.denied) { pairs.delete(url.searchParams.get('secret')); json(res, 403, { error: 'Conectarea a fost refuzată.' }); return true; }
      if (!pr.ok) { json(res, 200, { ok: false }); return true; }
      pairs.delete(url.searchParams.get('secret'));
      const t = newSession(req);
      onLogin(true, req.socket.remoteAddress, String(req.headers['user-agent'] || ''), 'cod aprobat de pe telefon');
      json(res, 200, { ok: true }, { 'Set-Cookie': `mz=${t}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 86400}` });
      return true;
    }
    return false;
  }

  // =====================================================================
  // API autentificat
  // =====================================================================
  async function apiRoute(req, res, url, route) {
    const q = k => url.searchParams.get(k);
    const POST = req.method === 'POST';

    // notificări
    if (route === '/notes') return json(res, 200, { items: notes.slice(0, 80) });
    if (route === '/notes/clear' && POST) { notes.length = 0; save('notes', notes); return json(res, 200, { ok: true }); }
    if (route === '/notes/wait') { // long-poll: așteaptă o notificare nouă (max 25 s)
      const since = +q('since') || 0;
      const fresh = notes.filter(n => n.t > since);
      if (fresh.length) return json(res, 200, { items: fresh });
      let done = false;
      const l = n => { if (done) return; done = true; listeners.delete(l); clearTimeout(tm); json(res, 200, { items: [n] }); };
      const tm = setTimeout(() => { if (done) return; done = true; listeners.delete(l); json(res, 200, { items: [] }); }, 25000);
      listeners.add(l); req.on('close', () => { done = true; listeners.delete(l); clearTimeout(tm); });
      return;
    }
    if (route === '/notify/test' && POST) { notify('Test Mozaic', 'Notificările funcționează. ✓', { kind: 'info' }); return json(res, 200, { ok: true }); }
    if (route === '/push/key') return json(res, 200, { key: vapid?.publicKey || null, subs: subs.length });
    if (route === '/push/sub' && POST) {
      const b = await bodyJson(req);
      if (!b.sub?.endpoint) return json(res, 400, { error: 'abonare invalidă' });
      subs = subs.filter(s => s.sub.endpoint !== b.sub.endpoint);
      subs.push({ sub: b.sub, t: Date.now(), ua: String(req.headers['user-agent'] || '').slice(0, 120) });
      save('push', subs);
      return json(res, 200, { ok: true, subs: subs.length });
    }
    if (route === '/push/unsub' && POST) { const b = await bodyJson(req); subs = subs.filter(s => s.sub.endpoint !== b.endpoint); save('push', subs); return json(res, 200, { ok: true }); }

    // coș de gunoi și versiuni
    if (route === '/trash') return json(res, 200, { items: trash });
    if (route === '/trash/restore' && POST) {
      const b = await bodyJson(req); const x = trash.find(t => t.id === b.id);
      if (!x) return json(res, 404, { error: 'nu mai există' });
      let dest = resolvePath(b.to || x.orig);
      await fsp.mkdir(path.dirname(dest), { recursive: true });
      if (fs.existsSync(dest)) dest = await freeName(path.dirname(dest), path.basename(dest));
      await fsp.rename(path.join(TRASH, x.id, x.name), dest);
      await fsp.rm(path.join(TRASH, x.id), { recursive: true, force: true });
      trash = trash.filter(t => t !== x); save('trash', trash);
      return json(res, 200, { ok: true, path: relOf(dest) });
    }
    if (route === '/trash/delete' && POST) {
      const b = await bodyJson(req);
      const del = b.all ? trash : trash.filter(t => t.id === b.id);
      for (const x of del) await fsp.rm(path.join(TRASH, x.id), { recursive: true, force: true });
      trash = trash.filter(t => !del.includes(t)); save('trash', trash);
      return json(res, 200, { ok: true });
    }
    if (route === '/versions') {
      const rel = relOf(resolvePath(q('path')));
      const vd = versDir(rel);
      const list = (await fsp.readdir(vd).catch(() => [])).filter(x => x !== '_path').sort().reverse();
      const items = [];
      for (const v of list) { const st = await fsp.stat(path.join(vd, v)).catch(() => null); if (st) items.push({ t: +v, size: st.size }); }
      return json(res, 200, { path: rel, items });
    }
    if (route === '/versions/all') { // fișierele care au versiuni
      const out = [];
      for (const d of await fsp.readdir(VERS).catch(() => [])) {
        const rel = await fsp.readFile(path.join(VERS, d, '_path'), 'utf8').catch(() => null); if (!rel) continue;
        const vs = (await fsp.readdir(path.join(VERS, d))).filter(x => x !== '_path').sort();
        if (vs.length) out.push({ path: rel, count: vs.length, last: +vs[vs.length - 1] });
      }
      out.sort((a, b) => b.last - a.last);
      return json(res, 200, { items: out.slice(0, 200) });
    }
    if (route === '/versions/get') {
      const rel = relOf(resolvePath(q('path')));
      const f = path.join(versDir(rel), String(+q('t')));
      const st = await fsp.stat(f);
      res.writeHead(200, { 'Content-Type': mimeOf(rel), 'Content-Length': st.size, 'Cache-Control': 'no-store' });
      return fs.createReadStream(f).pipe(res);
    }
    if (route === '/versions/restore' && POST) {
      const b = await bodyJson(req);
      const full = resolvePath(b.path), rel = relOf(full);
      const f = path.join(versDir(rel), String(+b.t));
      await fsp.access(f);
      await snapshotVersion(full);
      await fsp.copyFile(f, full);
      return json(res, 200, { ok: true });
    }

    // descărcări
    if (route === '/dl') return json(res, 200, { items: dls });
    if (route === '/dl/start' && POST) {
      const b = await bodyJson(req);
      let u = String(b.url || '').trim();
      if (!/^https?:\/\//i.test(u)) return json(res, 400, { error: 'Adresa trebuie să înceapă cu http:// sau https://' });
      return json(res, 200, startDownload(u, ['auto', 'audio', 'video', 'file'].includes(b.mode) ? b.mode : 'auto', b.folder || '/Downloads'));
    }
    if (route === '/dl/cancel' && POST) { const b = await bodyJson(req); const d = dls.find(x => x.id === b.id); if (d && procs.has(d.id)) { d.state = 'cancelled'; procs.get(d.id).kill(); } return json(res, 200, { ok: true }); }
    if (route === '/dl/clear' && POST) { dls = dls.filter(d => d.state === 'running'); save('downloads', dls); return json(res, 200, { ok: true }); }

    // paznic de pagini
    const pubW = w => { const { text, ...r } = w; return r; };
    if (route === '/watch') return json(res, 200, { items: watches.map(pubW) });
    if (route === '/watch/save' && POST) {
      const b = await bodyJson(req);
      if (!/^https?:\/\//i.test(b.url || '')) return json(res, 400, { error: 'Adresă invalidă.' });
      let w = watches.find(x => x.id === b.id);
      if (!w) { w = { id: id(5), created: Date.now(), on: true }; watches.push(w); }
      Object.assign(w, { name: String(b.name || new URL(b.url).hostname).slice(0, 80), url: b.url, match: String(b.match || '').slice(0, 100), every: Math.max(5, +b.every || 60), render: !!b.render, on: b.on !== false });
      if (b.url !== w.lastUrl) { w.hash = null; w.text = ''; w.lastUrl = b.url; }
      save('watches', watches);
      checkWatch(w).catch(() => {});
      return json(res, 200, pubW(w));
    }
    if (route === '/watch/check' && POST) {
      const b = await bodyJson(req); const w = watches.find(x => x.id === b.id);
      if (!w) return json(res, 404, { error: 'nu există' });
      try { await checkWatch(w, true); } catch (e) { return json(res, 502, { error: e.message }); }
      return json(res, 200, pubW(w));
    }
    if (route === '/watch/text') { const w = watches.find(x => x.id === q('id')); return json(res, 200, { text: w?.text || '' }); }
    if (route === '/watch/delete' && POST) { const b = await bodyJson(req); watches = watches.filter(x => x.id !== b.id); save('watches', watches); return json(res, 200, { ok: true }); }

    // securitate și sesiuni
    if (route === '/security') {
      const cur = cookies(req).mz;
      const list = Object.entries(sessions).map(([t, s]) => ({ id: sid(t), t: s.t, last: s.last || s.t, ua: s.ua, ip: s.ip || '', current: t === cur })).sort((a, b) => b.last - a.last);
      return json(res, 200, { sessions: list, events: sec.events.slice(0, 100), ssh: sec.sshFails || {}, sshWatch: fs.existsSync(SSH_F) });
    }
    if (route === '/sessions/revoke' && POST) {
      const b = await bodyJson(req); const cur = cookies(req).mz;
      for (const t of Object.keys(sessions)) if ((b.all ? t !== cur : sid(t) === b.id)) delete sessions[t];
      saveSessions();
      return json(res, 200, { ok: true });
    }
    if (route === '/pair/approve' && POST) {
      const b = await bodyJson(req);
      const entry = [...pairs.entries()].find(([, x]) => x.code === String(b.code || '').replace(/\D/g, '') && Date.now() - x.t < 180e3 && !x.ok);
      if (!entry) return json(res, 404, { error: 'Cod greșit sau expirat.' });
      if (b.deny) { entry[1].denied = true; return json(res, 200, { ok: true }); }
      if (!b.confirm) return json(res, 200, { pending: true, ip: entry[1].ip, ua: entry[1].ua });
      entry[1].ok = true;
      return json(res, 200, { ok: true });
    }

    // buzunar
    if (route === '/clip') return json(res, 200, { items: clip });
    if (route === '/clip/add' && POST) {
      const b = await bodyJson(req);
      const item = { id: id(5), t: Date.now(), text: b.text ? String(b.text).slice(0, 200000) : '', file: b.file || null, from: String(b.from || '').slice(0, 40) };
      if (!item.text && !item.file) return json(res, 400, { error: 'gol' });
      clipPush(item);
      return json(res, 200, item);
    }
    if (route === '/clip/delete' && POST) { const b = await bodyJson(req); clip = b.all ? [] : clip.filter(c => c.id !== b.id); save('clip', clip); return json(res, 200, { ok: true }); }
    if (route === '/clip/wait') {
      const since = +q('since') || 0;
      if (clip[0] && clip[0].t > since) return json(res, 200, { item: clip[0] });
      let done = false;
      const w = item => { if (done) return; done = true; clipWait.delete(w); clearTimeout(tm); json(res, 200, { item }); };
      const tm = setTimeout(() => { if (done) return; done = true; clipWait.delete(w); json(res, 200, { item: null }); }, 25000);
      clipWait.add(w); req.on('close', () => { done = true; clipWait.delete(w); clearTimeout(tm); });
      return;
    }

    // primite
    if (route === '/inbox') return json(res, 200, { items: inbox });
    if (route === '/inbox/add' && POST) {
      const b = await bodyJson(req);
      const it = { id: id(5), t: Date.now(), title: String(b.title || '').slice(0, 300), text: String(b.text || '').slice(0, 20000), url: String(b.url || '').slice(0, 2000), files: (b.files || []).slice(0, 50).map(String) };
      if (!it.url) { const m = /https?:\/\/\S+/.exec(it.text); if (m) it.url = m[0]; }
      inbox.unshift(it); inbox.length = Math.min(inbox.length, 300); save('inbox', inbox);
      return json(res, 200, it);
    }
    if (route === '/inbox/delete' && POST) { const b = await bodyJson(req); inbox = b.all ? [] : inbox.filter(x => x.id !== b.id); save('inbox', inbox); return json(res, 200, { ok: true }); }

    // linkuri de partajare
    if (route === '/links') return json(res, 200, { items: links.map(l => ({ ...l, valid: linkOk(l) })) });
    if (route === '/links/new' && POST) {
      const b = await bodyJson(req);
      const full = resolvePath(b.path || '/');
      const kind = b.kind === 'upload' ? 'upload' : 'download';
      if (kind === 'download') await fsp.access(full);
      const l = { token: id(10), kind, path: relOf(full), t: Date.now(), exp: b.days ? Date.now() + Math.min(365, +b.days) * 864e5 : 0, title: String(b.title || '').slice(0, 120), max: b.maxMb ? +b.maxMb * 1048576 : 0, hits: 0 };
      links.unshift(l); save('links', links);
      return json(res, 200, { ...l, url: `/${kind === 'upload' ? 'u' : 's'}/${l.token}` });
    }
    if (route === '/links/delete' && POST) { const b = await bodyJson(req); links = links.filter(l => l.token !== b.token); save('links', links); return json(res, 200, { ok: true }); }

    // sarcini programate
    if (route === '/tasks') return json(res, 200, { items: tasks.map(t => ({ ...t, running: running.has(t.id) })) });
    if (route === '/tasks/save' && POST) {
      const b = await bodyJson(req);
      let t = tasks.find(x => x.id === b.id);
      if (!t) { t = { id: id(5), created: Date.now(), runs: [] }; tasks.push(t); }
      Object.assign(t, { name: String(b.name || 'Sarcină').slice(0, 80), cmd: String(b.cmd || '').slice(0, 8000), kind: ['every', 'daily', 'weekly', 'manual'].includes(b.kind) ? b.kind : 'daily', every: Math.max(1, +b.every || 60), at: /^\d\d:\d\d$/.test(b.at) ? b.at : '08:00', days: Array.isArray(b.days) ? b.days.map(Boolean).slice(0, 7) : [true, true, true, true, true, true, true], notify: ['always', 'error', 'never'].includes(b.notify) ? b.notify : 'error', on: b.on !== false });
      save('tasks', tasks);
      return json(res, 200, t);
    }
    if (route === '/tasks/run' && POST) { const b = await bodyJson(req); const t = tasks.find(x => x.id === b.id); if (!t) return json(res, 404, { error: 'nu există' }); runTask(t, 'manual'); return json(res, 200, { ok: true }); }
    if (route === '/tasks/delete' && POST) { const b = await bodyJson(req); tasks = tasks.filter(x => x.id !== b.id); save('tasks', tasks); return json(res, 200, { ok: true }); }

    // citește mai târziu
    if (route === '/read') return json(res, 200, { items: reads });
    if (route === '/read/add' && POST) { const b = await bodyJson(req); if (!/^https?:\/\//i.test(b.url || '')) return json(res, 400, { error: 'Adresă invalidă.' }); return json(res, 200, await saveForLater(b.url)); }
    if (route === '/read/mark' && POST) { const b = await bodyJson(req); const r = reads.find(x => x.id === b.id); if (r) { r.done = !!b.done; save('reads', reads); } return json(res, 200, { ok: true }); }
    if (route === '/read/delete' && POST) {
      const b = await bodyJson(req); const r = reads.find(x => x.id === b.id);
      if (r && b.files) for (const f of [r.html, r.pdf]) if (f) await fsp.rm(resolvePath(f), { force: true }).catch(() => {});
      reads = reads.filter(x => x !== r); save('reads', reads); return json(res, 200, { ok: true });
    }

    // spațiu
    if (route === '/du') {
      const v = await du(resolvePath(q('path') || '/'));
      let disk = null; try { const s = fs.statfsSync(ROOT); disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize }; } catch { /* ignorat */ }
      return json(res, 200, { ...v, disk, trash: trash.reduce((s, x) => s + (x.size || 0), 0) });
    }

    // flux media prin server: /pipe (orice fișier/flux, cu Range) și /hls (liste .m3u8 rescrise ca toate bucățile să treacă tot prin server)
    // — ocolește conținutul mixt http pe pagina https și lipsa CORS (radio, televiziune, podcasturi).
    if (route === '/pipe' || route === '/hls') {
      const u = String(q('url') || '');
      if (!/^https?:\/\//i.test(u)) return json(res, 400, { error: 'adresă invalidă' });
      const ac = new AbortController();
      req.on('close', () => ac.abort());
      try {
        const hd = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36', 'Accept': '*/*' };
        if (req.headers.range) hd.Range = req.headers.range;
        const r = await fetch(u, { redirect: 'follow', signal: ac.signal, headers: hd });
        const type = r.headers.get('content-type') || '';
        const isList = route === '/hls' && (/mpegurl/i.test(type) || /\.m3u8?(\?|$)/i.test(new URL(r.url).pathname));
        if (isList) {
          const text = (await r.text()).slice(0, 4e6);
          const wrap = x => '/api/hls?url=' + encodeURIComponent(new URL(x, r.url).href);
          const out = text.split(/\r?\n/).map(line => {
            const t = line.trim();
            if (!t) return line;
            if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, x) => `URI="${wrap(x)}"`);
            return wrap(t);
          }).join('\n');
          res.writeHead(r.status, { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' });
          return res.end(out);
        }
        const h = { 'Content-Type': type || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': r.headers.get('accept-ranges') || 'none' };
        for (const k of ['content-length', 'content-range']) { const v = r.headers.get(k); if (v && !r.headers.get('content-encoding')) h[k] = v; }
        res.writeHead(r.status, h);
        if (!r.body) return res.end();
        const { Readable } = require('stream');
        Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
        return;
      } catch (e) { if (!res.headersSent) return json(res, 502, { error: e.message }); return res.end(); }
    }

    { const cr = await centruRoute(req, res, url, route); if (cr !== false) return cr; }
    if (route === '/w/token') return json(res, 200, { token: webproxy.newToken() });
    if (route === '/diag' && POST) { // raport tehnic de la telefon: ce browser, ce setări, ce erori
      const b = await bodyJson(req);
      let all = []; try { all = JSON.parse(fs.readFileSync('/state/diag.json', 'utf8')); } catch { /* primul */ }
      all.push({ t: new Date().toISOString(), ua: String(req.headers['user-agent'] || '').slice(0, 200), ...b });
      fs.writeFileSync('/state/diag.json', JSON.stringify(all.slice(-15), null, 1));
      return json(res, 200, { ok: true });
    }
    // proxy simplu pentru aplicații (RSS, cursuri, API-uri publice fără CORS)
    if (route === '/fetch') {
      const u = String(q('url') || '');
      if (!/^https?:\/\//i.test(u)) return json(res, 400, { error: 'adresă invalidă' });
      try {
        const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36', 'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.6' } });
        const buf = Buffer.from(await r.arrayBuffer()).subarray(0, 2e6);
        const type = r.headers.get('content-type') || '';
        const cs = /charset=([\w-]+)/i.exec(type)?.[1] || (/<\?xml[^>]*encoding=["']([\w-]+)/i.exec(buf.subarray(0, 200).toString('latin1'))?.[1]) || 'utf-8';
        let text; try { text = new TextDecoder(cs).decode(buf); } catch { text = buf.toString('utf8'); }
        return json(res, 200, { status: r.status, type, url: r.url, text });
      } catch (e) { return json(res, 502, { error: e.message }); }
    }

    // tunel
    if (route === '/tunnels') return json(res, 200, { items: tunnels, gw });
    if (route === '/tunnels/save' && POST) { const b = await bodyJson(req); tunnels = (b.items || []).slice(0, 30).map(t => ({ port: +t.port | 0, name: String(t.name || '').slice(0, 60), tls: !!t.tls })).filter(t => t.port > 0 && t.port < 65536); save('tunnels', tunnels); return json(res, 200, { ok: true }); }
    if (route === '/tunnels/probe') {
      const port = +q('port') | 0, tls = q('tls') === '1';
      const ok = await new Promise(resolve => { const r = (tls ? https : http).request({ host: gw, port, path: '/', method: 'HEAD', timeout: 3000, rejectUnauthorized: false }, x => { resolve(x.statusCode); x.resume(); }); r.on('error', () => resolve(0)); r.on('timeout', () => { r.destroy(); resolve(0); }); r.end(); });
      return json(res, 200, { port, status: ok });
    }
    return false;
  }

  // =====================================================================
  // Centrul de comandă: starea gazdei (de la agentul gazda.py), istoric, comenzi, instrumente de rețea
  // =====================================================================
  const os = require('os');
  const dns = require('dns').promises;
  const net = require('net');
  const GAZDA = path.join(STATE, 'gazda.json');
  const hist = [];          // eșantioane { t, cpu, mem, rx, tx, load, src }
  let gazdaCache = null, gazdaMtime = 0, lastCpu = null, lastNet = null;
  function readGazda() {
    try {
      const st = fs.statSync(GAZDA);
      if (st.mtimeMs !== gazdaMtime) { gazdaMtime = st.mtimeMs; gazdaCache = JSON.parse(fs.readFileSync(GAZDA, 'utf8')); }
    } catch { gazdaCache = null; }
    return gazdaCache && Date.now() - gazdaCache.t < 20000 ? gazdaCache : null;
  }
  function containerSample() {
    const c = os.cpus().reduce((a, x) => { const t = x.times; a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq; return a; }, { idle: 0, total: 0 });
    let cpu = 0;
    if (lastCpu) { const dt = c.total - lastCpu.total; cpu = dt ? Math.round((1 - (c.idle - lastCpu.idle) / dt) * 1000) / 10 : 0; }
    lastCpu = c;
    let rx = 0, tx = 0;
    try { for (const line of fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2)) { const [n, r] = line.split(':'); if (!r || n.trim() === 'lo') continue; const p = r.trim().split(/\s+/); rx += +p[0]; tx += +p[8]; } } catch { /* indisponibil */ }
    const now = Date.now();
    let rate = { rx: 0, tx: 0 };
    if (lastNet) { const el = (now - lastNet.t) / 1000; rate = { rx: Math.max(0, (rx - lastNet.rx) / el), tx: Math.max(0, (tx - lastNet.tx) / el) }; }
    lastNet = { rx, tx, t: now };
    return { t: now, cpu, mem: 1 - os.freemem() / os.totalmem(), rx: rate.rx, tx: rate.tx, load: os.loadavg()[0], src: 'container' };
  }
  setInterval(() => {
    const g = readGazda();
    const s = g ? { t: g.t, cpu: g.cpu, mem: 1 - g.mem.avail / g.mem.total, rx: g.net.rxRate, tx: g.net.txRate, load: g.load[0], src: 'gazda' } : containerSample();
    if (hist.length && hist[hist.length - 1].t === s.t) return;
    hist.push(s); if (hist.length > 1200) hist.shift(); // ~1 h la 3 s
  }, 3000).unref();
  const enc = s => encodeURIComponent(s);
  const tcpTime = (host, port, ms = 4000) => new Promise(resolve => {
    const t0 = process.hrtime.bigint();
    const sock = net.connect({ host, port, timeout: ms });
    const end = v => { sock.destroy(); resolve(v); };
    sock.on('connect', () => end(Number(process.hrtime.bigint() - t0) / 1e6));
    sock.on('timeout', () => end(null)); sock.on('error', () => end(null));
  });
  async function httpTiming(u) {
    const url = new URL(u);
    const T = { start: performance.now() };
    const lib = url.protocol === 'https:' ? https : http;
    return new Promise(resolve => {
      const r = lib.request(url, { method: 'GET', timeout: 15000, headers: { 'User-Agent': 'Mozaic-Centru/1.0' }, rejectUnauthorized: false }, res => {
        T.ttfb = performance.now();
        let n = 0; res.on('data', c => { n += c.length; if (n > 5e6) res.destroy(); });
        res.on('end', () => done(res, n)); res.on('close', () => done(res, n));
      });
      let fin = false;
      const done = (res, n) => {
        if (fin) return; fin = true;
        const sock = r.socket; let cert = null;
        try { const c = sock?.getPeerCertificate?.(); if (c && c.valid_to) cert = { subject: c.subject?.CN, issuer: c.issuer?.O || c.issuer?.CN, validTo: c.valid_to, days: Math.round((Date.parse(c.valid_to) - Date.now()) / 864e5) }; } catch { /* fără certificat */ }
        const ms = x => x == null ? null : Math.round(x - T.start);
        resolve({ ok: true, status: res.statusCode, dns: ms(T.dns), connect: ms(T.conn), tls: ms(T.tls), ttfb: ms(T.ttfb), total: ms(performance.now()), bytes: n, server: res.headers.server || '', type: res.headers['content-type'] || '', location: res.headers.location || '', cert, ip: sock?.remoteAddress || '' });
      };
      r.on('socket', s => { s.on('lookup', () => { T.dns = performance.now(); }); s.on('connect', () => { T.conn = performance.now(); }); s.on('secureConnect', () => { T.tls = performance.now(); }); });
      r.on('timeout', () => { r.destroy(new Error('timp depășit')); });
      r.on('error', e => { if (!fin) { fin = true; resolve({ ok: false, error: e.message }); } });
      r.end();
    });
  }
  async function centruRoute(req, res, url, route) {
    const q = k => url.searchParams.get(k);
    if (route === '/gazda') {
      const g = readGazda();
      return json(res, 200, g ? { agent: true, ...g } : { agent: false, cpu: hist.at(-1)?.cpu || 0, load: os.loadavg(), uptime: os.uptime(), mem: { total: os.totalmem(), avail: os.freemem() }, cores: os.cpus().length, containers: [], procs: [], commands: [], host: os.hostname() });
    }
    if (route === '/metrics') { const since = +q('since') || 0; return json(res, 200, { items: hist.filter(x => x.t > since) }); }
    if (route === '/gazda/cmd' && req.method === 'POST') {
      const b = await bodyJson(req);
      if (!['start', 'stop', 'restart', 'logs'].includes(b.action) || !['taram', 'desktop', 'mozaic', 'llm'].includes(b.name)) return json(res, 400, { error: 'comandă nepermisă' });
      if (!readGazda()) return json(res, 503, { error: 'agentul gazdei nu rulează (rulează activeaza.sh)' });
      const dir = path.join(STATE, 'comenzi');
      try { fs.mkdirSync(dir, { recursive: true }); const idc = Date.now() + '-' + id(4); fs.writeFileSync(path.join(dir, idc + '.json'), JSON.stringify({ action: b.action, name: b.name })); return json(res, 200, { ok: true, id: idc + '.json' }); }
      catch (e) { return json(res, 500, { error: 'nu pot scrie comanda: ' + e.code }); }
    }
    if (route === '/gazda/jurnal') {
      const n = String(q('name') || '');
      if (!['taram', 'desktop', 'mozaic', 'llm'].includes(n)) return json(res, 400, { error: 'nume' });
      try { const f = path.join(STATE, 'jurnale', n + '.txt'); return json(res, 200, { text: fs.readFileSync(f, 'utf8'), t: fs.statSync(f).mtimeMs }); } catch { return json(res, 404, { error: 'încă nu există' }); }
    }
    if (route === '/net/dns') {
      const h0 = String(q('host') || '').trim(); if (!h0) return json(res, 400, { error: 'host' });
      const out = {};
      for (const [k, f] of [['A', () => dns.resolve4(h0)], ['AAAA', () => dns.resolve6(h0)], ['MX', () => dns.resolveMx(h0)], ['NS', () => dns.resolveNs(h0)], ['TXT', () => dns.resolveTxt(h0)], ['CNAME', () => dns.resolveCname(h0)]]) {
        try { out[k] = await f(); } catch { /* nu există */ }
      }
      let rev = null; try { if (out.A?.[0]) rev = await dns.reverse(out.A[0]); } catch { /* fără PTR */ }
      return json(res, 200, { host: h0, records: out, reverse: rev });
    }
    if (route === '/net/tcp') {
      const h0 = String(q('host') || ''), port = +q('port') || 443;
      const times = [];
      for (let i = 0; i < 4; i++) times.push(await tcpTime(h0, port));
      return json(res, 200, { host: h0, port, times });
    }
    if (route === '/net/http') {
      const u = String(q('url') || ''); if (!/^https?:\/\//i.test(u)) return json(res, 400, { error: 'adresă' });
      return json(res, 200, await httpTiming(u));
    }
    if (route === '/net/speed') { // descărcare de pe Cloudflare, măsurată pe server
      const bytes = Math.min(+q('mb') || 25, 100) * 1e6;
      const t0 = performance.now(); let n = 0;
      try {
        const r = await fetch('https://speed.cloudflare.com/__down?bytes=' + bytes, { signal: AbortSignal.timeout(30000) });
        for await (const c of r.body) n += c.length;
      } catch (e) { if (!n) return json(res, 502, { error: e.message }); }
      const s = (performance.now() - t0) / 1000;
      let up = null;
      try { const buf = Buffer.alloc(10e6); const t1 = performance.now(); await fetch('https://speed.cloudflare.com/__up', { method: 'POST', body: buf, signal: AbortSignal.timeout(30000) }); up = (buf.length * 8 / 1e6) / ((performance.now() - t1) / 1000); } catch { /* fără upload */ }
      const lat = []; for (let i = 0; i < 3; i++) lat.push(await tcpTime('speed.cloudflare.com', 443));
      return json(res, 200, { down: n * 8 / 1e6 / s, up, bytes: n, seconds: s, latency: lat.filter(Boolean) });
    }
    if (route === '/net/ip') {
      try { const r = await fetch('https://ipinfo.io/json', { signal: AbortSignal.timeout(8000) }); return json(res, 200, await r.json()); } catch (e) { return json(res, 502, { error: e.message }); }
    }
    return false;
  }

  // ruta pentru tunel: /p/<port>/... (autentificat prin cookie)
  async function tunnelRoute(req, res, url) {
    const m = /^\/p\/(\d{1,5})(\/.*)?$/.exec(url.pathname);
    if (!m) return false;
    if (!m[2]) { res.writeHead(301, { Location: `/p/${m[1]}/` + url.search }); res.end(); return true; }
    const port = +m[1];
    const t = tunnels.find(x => x.port === port);
    proxy(req, res, port, t ? t.tls : port === 3001 || port === 443, m[2] + url.search);
    return true;
  }

  return { notify, onLogin, toTrash, snapshotVersion, publicRoute, apiRoute, tunnelRoute, touch: (t, req) => { const s = sessions[t]; if (s && Date.now() - (s.last || 0) > 60e3) { s.last = Date.now(); s.ip = req.socket.remoteAddress; saveSessions(); } } };
};
