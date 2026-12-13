// SSH: servere salvate, cheie proprie, terminal prin ssh (pty) și starea serviciului claude-rc pe „acesta”
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const pty = require('node-pty');
const { WebSocketServer } = require('ws');

module.exports = ctx => {
  let gw = '172.17.0.1';
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) { const hex = line.split('\t')[2]; gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.'); }
  } catch { /* implicit */ }

  const DIR = path.join(ctx.STATE, 'ssh');
  const KEY = path.join(DIR, 'id_ed25519');
  const KNOWN = path.join(DIR, 'known_hosts');
  const LIST = path.join(DIR, 'servere.json');
  const DEFAULT = () => [{ id: 'acesta', nume: 'Serverul ăsta', host: gw, port: 22, user: 'root' }];
  const isAdmin = () => ctx.who()?.role === 'admin';
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });

  function ensureDir() { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); try { fs.chmodSync(DIR, 0o700); } catch { /* ok */ } }
  const run = (cmd, args, timeout = 15000) => new Promise(resolve =>
    execFile(cmd, args, { timeout, maxBuffer: 1 << 20 }, (err, stdout, stderr) => resolve({ err, stdout: String(stdout || ''), stderr: String(stderr || '') })));
  let keyJob = null;
  async function ensureKey() {
    ensureDir();
    if (!fs.existsSync(KEY) || !fs.existsSync(KEY + '.pub')) {
      keyJob = keyJob || (async () => {
        for (const f of [KEY, KEY + '.pub']) { try { fs.unlinkSync(f); } catch { /* lipsă */ } }
        const r = await run('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', 'mozaic', '-f', KEY]);
        if (r.err) throw new Error('nu pot genera cheia: ' + (r.stderr || r.err.message).trim());
      })().finally(() => { keyJob = null; });
      await keyJob;
    }
    return fs.readFileSync(KEY + '.pub', 'utf8').trim();
  }

  function readList() {
    try { const a = JSON.parse(fs.readFileSync(LIST, 'utf8')); if (Array.isArray(a)) return a; } catch { /* implicit */ }
    return DEFAULT();
  }
  function validate(list) {
    if (!Array.isArray(list)) throw new Error('listă nevalidă');
    if (list.length > 50) throw new Error('cel mult 50 de servere');
    const ids = new Set();
    return list.map(s => {
      const nume = String(s?.nume ?? '').trim();
      const host = String(s?.host ?? '').trim();
      const user = String(s?.user ?? '').trim();
      const port = Number(s?.port);
      let id = String(s?.id ?? '');
      if (!nume || nume.length > 60) throw new Error('numele trebuie să aibă 1–60 de caractere');
      if (!/^[a-zA-Z0-9.\-:\[\]]+$/.test(host) || host[0] === '-' || host.length > 255) throw new Error(`gazdă nevalidă: ${host}`);
      if (!/^[a-zA-Z0-9._\-]+$/.test(user) || user[0] === '-' || user.length > 64) throw new Error(`utilizator nevalid: ${user}`);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('port nevalid (1–65535)');
      if (!/^[a-zA-Z0-9_\-]{1,40}$/.test(id) || ids.has(id)) id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      ids.add(id);
      return { id, nume, host, port, user };
    });
  }

  const sshArgs = (s, batch, extra = []) => ['-i', KEY, '-o', 'IdentitiesOnly=yes', '-o', 'UserKnownHostsFile=' + KNOWN, '-o', 'StrictHostKeyChecking=accept-new',
    ...(batch ? ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5'] : ['-o', 'ServerAliveInterval=30']),
    '-p', String(s.port), '-l', s.user, ...extra, '--', s.host];

  async function remote(cmd) {
    const s = readList().find(x => x.id === 'acesta');
    if (!s) return { eroare: 'nu există serverul „acesta” în listă' };
    try { await ensureKey(); } catch (e) { return { eroare: e.message }; }
    const r = await run('ssh', [...sshArgs(s, true), cmd], 20000);
    if (r.err && (r.err.code === 255 || typeof r.err.code !== 'number' || r.err.killed)) return { eroare: (r.stderr || r.err.message).trim().split('\n').pop() || 'conexiune eșuată', out: r.stdout.trim() };
    return { out: r.stdout.trim(), code: r.err ? r.err.code : 0, stderr: r.stderr.trim() };
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/ssh/')) return false;
      if (!isAdmin()) return ctx.json(res, 403, { error: 'doar proprietarul' });
      try {
        if (route === '/ssh/servere' && req.method === 'GET') return ctx.json(res, 200, readList());
        if (route === '/ssh/servere' && req.method === 'PUT') {
          const list = validate(await ctx.bodyJson(req));
          ensureDir();
          const tmp = LIST + '.tmp';
          fs.writeFileSync(tmp, JSON.stringify(list, null, 1), { mode: 0o600 });
          fs.renameSync(tmp, LIST);
          return ctx.json(res, 200, list);
        }
        if (route === '/ssh/cheie' && req.method === 'GET') return ctx.json(res, 200, { cheie: await ensureKey() });
        if (route === '/ssh/claude' && req.method === 'GET') {
          const r = await remote('systemctl is-active claude-rc');
          if (r.eroare) return ctx.json(res, 200, { activ: false, eroare: r.eroare });
          return ctx.json(res, 200, { activ: r.out === 'active' });
        }
        if (route === '/ssh/claude/reporneste' && req.method === 'POST') {
          const r = await remote('systemctl restart claude-rc');
          if (r.eroare) return ctx.json(res, 200, { activ: false, eroare: r.eroare });
          if (r.code) return ctx.json(res, 200, { activ: false, eroare: r.stderr || 'repornirea a eșuat' });
          const a = await remote('systemctl is-active claude-rc');
          return ctx.json(res, 200, { activ: a.out === 'active', ...(a.eroare ? { eroare: a.eroare } : {}) });
        }
      } catch (e) { return ctx.json(res, 400, { error: e.message }); }
      return false;
    },
    upgrade(req, sock, head, url) {
      if (url.pathname !== '/api/ssh') return false;
      const s = readList().find(x => x.id === url.searchParams.get('id'));
      if (!s) { sock.write('HTTP/1.1 404 Not Found\r\n\r\n'); sock.destroy(); return true; }
      const claude = url.searchParams.get('claude') === '1';
      ensureKey().then(() => {
        wss.handleUpgrade(req, sock, head, ws => {
          const env = { ...process.env, TERM: 'xterm-256color', LANG: 'C.UTF-8', APP_PASS: '' };
          const p = pty.spawn('ssh', [...sshArgs(s, false, claude ? ['-t'] : []), ...(claude ? ['tmux -L rc attach -t rc'] : [])], { name: 'xterm-256color', cols: 80, rows: 24, cwd: ctx.STATE, env });
          p.onData(d => ws.readyState === 1 && ws.send(d));
          p.onExit(() => ws.close());
          ws.on('message', m => {
            const t = m.toString();
            if (t[0] === '\x00') { try { const { cols, rows } = JSON.parse(t.slice(1)); p.resize(Math.max(10, cols | 0), Math.max(5, rows | 0)); } catch { /* ignorăm */ } }
            else p.write(t);
          });
          ws.on('close', () => { try { p.kill(); } catch { /* deja închis */ } });
        });
      }).catch(() => { try { sock.write('HTTP/1.1 500 Internal Server Error\r\n\r\n'); } catch { /* */ } sock.destroy(); });
      return true;
    },
  };
};
