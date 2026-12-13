'use strict';
// Stupul Mozaic: toate dispozitivele contului, live, plus „judecătorul” — un LLM mic local (llama.cpp + Gemma 4 E2B)
// care primește starea stupului și răspunde la întrebări de tipul „unde rulez asta?”.
// Deciziile de bază (cine e cel mai potrivit) le iau REGULI simple și previzibile; LLM-ul doar le explică și răspunde la întrebări.
//
// Rute (doar proprietarul):
//   POST /stup/beat     — un dispozitiv își trimite starea (la ~10 s cât e deschis)
//   GET  /stup          — lista: serverul + dispozitivele, cu recomandările regulilor și starea LLM-ului
//   POST /stup/nume     — redenumește un dispozitiv;  POST /stup/uita — îl scoate din listă
//   POST /stup/llm      — { action: start|stop } pornește / oprește containerul LLM (prin agentul gazdei)
//   POST /stup/intreaba — întrebare către judecător; răspuns în flux (text/event-stream)
const fs = require('fs');
const path = require('path');
const scrieSigur = require('./agent/scrie');
const http = require('http');
const os = require('os');
const crypto = require('crypto');

module.exports = ctx => {
  const F = path.join(ctx.STATE, 'stup.json');
  const G = path.join(ctx.STATE, 'gazda.json');
  let db = { devices: {} };
  try { db = JSON.parse(fs.readFileSync(F, 'utf8')); db.devices ||= {}; } catch { /* listă nouă */ }
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { scrieSigur(F, JSON.stringify(db)); } catch {} }, 1500); };

  // gateway-ul containerului = serverul gazdă (acolo ascultă LLM-ul, pe 8095)
  let gw = '172.17.0.1';
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) { const hex = line.split('\t')[2]; gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.'); }
  } catch { /* implicit */ }
  const LLM = { host: process.env.LLM_HOST || gw, port: +process.env.LLM_PORT || 8095 };

  let gCache = null, gMt = 0;
  const gazda = () => {
    try { const st = fs.statSync(G); if (st.mtimeMs !== gMt) { gMt = st.mtimeMs; gCache = JSON.parse(fs.readFileSync(G, 'utf8')); } } catch { gCache = null; }
    return gCache && Date.now() - gCache.t < 20000 ? gCache : null;
  };

  // ---------- LLM: stare ----------
  const llmState = { up: false, model: '', checked: 0, busy: false, tps: 0, last: 0 };
  function llmGet(p, timeout = 2500) {
    return new Promise(resolve => {
      const r = http.request({ host: LLM.host, port: LLM.port, path: p, method: 'GET', timeout }, res => {
        let b = ''; res.setEncoding('utf8'); res.on('data', c => { b += c; if (b.length > 1e6) r.destroy(); });
        res.on('end', () => { try { resolve({ status: res.statusCode, json: JSON.parse(b) }); } catch { resolve({ status: res.statusCode, json: null }); } });
      });
      r.on('timeout', () => r.destroy()); r.on('error', () => resolve({ status: 0, json: null })); r.end();
    });
  }
  async function llmCheck() {
    if (Date.now() - llmState.checked < 4000) return llmState;
    llmState.checked = Date.now();
    const h = await llmGet('/health');
    llmState.up = h.status === 200;
    if (llmState.up && !llmState.model) { const m = await llmGet('/v1/models'); llmState.model = m.json?.data?.[0]?.id || 'local'; }
    return llmState;
  }

  // ---------- dispozitive ----------
  const ONLINE_MS = 35e3;
  const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
  const str = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : '');
  function clean(b) {
    return {
      kind: 'browser',
      platform: str(b.platform, 40), model: str(b.model, 60), browser: str(b.browser, 40), mobile: !!b.mobile,
      cores: num(b.cores, 1, 256), mem: num(b.mem, 0, 1024),
      heap: b.heap ? { used: num(b.heap.used, 0, 1e12), limit: num(b.heap.limit, 0, 1e12) } : null,
      storage: b.storage ? { usage: num(b.storage.usage, 0, 1e15), quota: num(b.storage.quota, 0, 1e15) } : null,
      battery: b.battery ? { level: num(b.battery.level, 0, 1), charging: !!b.battery.charging } : null,
      net: b.net ? { type: str(b.net.type, 16), down: num(b.net.down, 0, 1e5), rtt: num(b.net.rtt, 0, 1e5), save: !!b.net.save } : null,
      screen: str(b.screen, 20), lag: num(b.lag, 0, 1e5), perf: num(b.perf, 0, 1e6),
      app: str(b.app, 40), visible: !!b.visible, style: str(b.style, 12),
    };
  }
  const nameGuess = d => [d.model || d.platform || 'dispozitiv', d.browser].filter(Boolean).join(' · ');

  function serverNode() {
    const g = gazda();
    const mem = g?.mem || { total: os.totalmem(), avail: os.freemem() };
    const llmC = g?.containers?.find?.(c => c.name === 'llm');
    const llmS = g?.stats?.llm;
    return {
      id: 'server', kind: 'server', name: g?.host ? 'Server · ' + g.host : 'Server', online: true, self: false, t: Date.now(),
      cores: g?.cores || os.cpus().length, cpu: g ? g.cpu : null, load: (g?.load || os.loadavg()).map(x => Math.round(x * 100) / 100),
      mem: { total: mem.total, avail: mem.avail }, disk: g?.disk || null, uptime: g?.uptime || os.uptime(), agent: !!g,
      llm: { container: llmC ? llmC.state : (g ? 'lipsă' : 'necunoscut'), mem: llmS?.mem || '', cpu: llmS?.cpu || '' },
    };
  }

  // ---------- reguli: cine e potrivit pentru ce ----------
  // Fiecare dispozitiv primește un scor pentru „muncă grea în browser” și avertismente clare.
  function judge(list) {
    const notes = [];
    for (const d of list) {
      d.warn = [];
      if (d.kind === 'server') {
        const memFree = d.mem.avail / d.mem.total, cpu = d.cpu ?? 0;
        if (memFree < 0.12) d.warn.push('memorie aproape plină (' + Math.round(memFree * 100) + '% liberă)');
        if (cpu > 85) d.warn.push('procesor ocupat (' + Math.round(cpu) + '%)');
        if (d.disk && d.disk.free / d.disk.total < 0.1) d.warn.push('disc aproape plin');
        d.score = Math.round(100 * memFree * (1 - cpu / 100) * Math.min(2, d.cores / 2));
        continue;
      }
      if (!d.online) { d.score = 0; continue; }
      const b = d.battery, st = d.storage;
      if (b && !b.charging && b.level < 0.15) d.warn.push('baterie ' + Math.round(b.level * 100) + '%');
      if (st && st.quota && st.usage / st.quota > 0.9) d.warn.push('spațiul browserului aproape plin');
      if (d.lag != null && d.lag > 120) d.warn.push('răspunde greu (întârziere ' + Math.round(d.lag) + ' ms)');
      if (d.net?.save) d.warn.push('economizor de date pornit');
      // scor: putere (test scurt + nuclee + memorie), penalizat de baterie descărcată și de lag
      const perf = d.perf || 50, cores = d.cores || 2, mem = d.mem || 2;
      let s = perf * Math.sqrt(cores / 4) * Math.sqrt(Math.min(mem, 8) / 4);
      if (b && !b.charging) s *= b.level < 0.2 ? 0.3 : b.level < 0.5 ? 0.7 : 0.9;
      if (d.lag > 120) s *= 0.6;
      d.score = Math.round(s);
    }
    const srv = list.find(d => d.kind === 'server');
    const on = list.filter(d => d.kind !== 'server' && d.online).sort((a, b) => b.score - a.score);
    const plan = [];
    plan.push({ task: 'descărcări, torente, conversii, browser la distanță, terminal, LLM', where: srv.name,
      why: srv.warn.length ? 'rulează pe server (singurul nod care le poate face acum), dar: ' + srv.warn.join(', ') : 'serverul e mereu pornit și are memorie liberă' });
    if (on.length) {
      const best = on[0];
      plan.push({ task: 'muncă grea în browser (editare foto, jocuri 3D, PDF-uri mari)', where: best.name,
        why: `cel mai bun scor dintre dispozitivele online (${best.score})` + (best.warn.length ? ', dar: ' + best.warn.join(', ') : '') });
      const weak = on.filter(d => d.warn.length);
      for (const d of weak) notes.push(`${d.name}: ${d.warn.join(', ')}` + (on.length > 1 && d !== best ? ` — mai bine folosește ${best.name}` : ''));
    }
    if (srv.warn.length) notes.push(`${srv.name}: ${srv.warn.join(', ')}`);
    return { plan, notes };
  }

  function snapshot(myId) {
    const now = Date.now();
    const devs = Object.entries(db.devices).map(([id, d]) => ({ id, ...d, online: now - d.t < ONLINE_MS, self: id === myId }));
    devs.sort((a, b) => (b.online - a.online) || (b.t - a.t));
    const list = [serverNode(), ...devs];
    const j = judge(list);
    return { t: now, devices: list, plan: j.plan, notes: j.notes, llm: { ...llmState, host: undefined } };
  }

  // rezumat scurt pentru LLM (puțini tokeni = răspuns mai rapid pe procesor)
  const gb = b => (b == null ? '?' : (b / 1073741824).toFixed(1) + ' GB');
  function brief(s) {
    const lines = s.devices.map(d => {
      if (d.kind === 'server') return `- ${d.name} [server, mereu pornit]: ${d.cores} nuclee, CPU ${d.cpu ?? '?'}%, RAM liber ${gb(d.mem.avail)} din ${gb(d.mem.total)}, disc liber ${gb(d.disk?.free)}; LLM: ${d.llm.container}${d.warn.length ? '; PROBLEME: ' + d.warn.join(', ') : ''}`;
      const bits = [d.online ? 'online' : 'offline (văzut acum ' + Math.round((s.t - d.t) / 60000) + ' min)', d.mobile ? 'telefon/tabletă' : 'calculator'];
      if (d.cores) bits.push(d.cores + ' nuclee'); if (d.mem) bits.push('~' + d.mem + ' GB RAM');
      if (d.battery) bits.push('baterie ' + Math.round(d.battery.level * 100) + '%' + (d.battery.charging ? ' (la încărcat)' : ''));
      if (d.net?.type) bits.push('rețea ' + d.net.type);
      bits.push('scor ' + d.score);
      if (d.app) bits.push('folosește acum: ' + d.app);
      return `- ${d.name}${d.self ? ' (dispozitivul de pe care întreabă)' : ''}: ${bits.join(', ')}${d.warn.length ? '; PROBLEME: ' + d.warn.join(', ') : ''}`;
    });
    return 'Dispozitivele stupului:\n' + lines.join('\n') + '\n\nRecomandările regulilor:\n' + s.plan.map(p => `- ${p.task} → ${p.where} (${p.why})`).join('\n');
  }
  const SYS = `Ești „judecătorul” stupului Mozaic: un sistem personal în care mai multe dispozitive (un server, telefoane, calculatoare) sunt legate la același cont.
Răspunzi DOAR în română, scurt și concret (maxim 6 rânduri), fără introduceri.
Folosește numai dispozitivele și cifrele din starea de mai jos; nu inventa dispozitive, cifre sau funcții.
Ce știi despre stup: sarcinile de server (descărcări, torente, conversii video, browser la distanță, terminal, LLM-ul tău) rulează pe server; telefoanele și calculatoarele rulează interfața în browser.
Când recomanzi un dispozitiv, spune pe scurt de ce (memorie, baterie, procesor, dacă e online). Dacă un dispozitiv are PROBLEME, spune-le.`;

  // ---------- flux de la llama.cpp ----------
  function ask(req, res, question, history, myId) {
    const s = snapshot(myId);
    const messages = [{ role: 'system', content: SYS + '\n\nStarea acum (' + new Date().toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' }) + '):\n' + brief(s) }];
    for (const m of (Array.isArray(history) ? history : []).slice(-6)) if ((m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') messages.push({ role: m.role, content: m.content.slice(0, 2000) });
    messages.push({ role: 'user', content: question });
    const body = JSON.stringify({ messages, stream: true, max_tokens: 400, temperature: 0.4, chat_template_kwargs: { enable_thinking: false } });
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive' });
    const send = o => { if (!res.writableEnded) res.write('data: ' + JSON.stringify(o) + '\n\n'); };
    llmState.busy = true;
    const t0 = Date.now();
    let n = 0, buf = '', done = false;
    const finish = err => { if (done) return; done = true; llmState.busy = false; llmState.last = Date.now(); if (err) send({ t: 'error', error: err }); send({ t: 'done', ms: Date.now() - t0, tokens: n }); res.end(); };
    const up = http.request({ host: LLM.host, port: LLM.port, path: '/v1/chat/completions', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }, timeout: 120000 }, r => {
      if (r.statusCode !== 200) { r.resume(); return finish('LLM-ul a răspuns cu eroarea ' + r.statusCode); }
      r.setEncoding('utf8');
      r.on('data', c => {
        buf += c; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const p = line.slice(5).trim(); if (p === '[DONE]') continue;
          try {
            const j = JSON.parse(p); const d = j.choices?.[0]?.delta?.content;
            if (d) { n++; send({ t: 'delta', text: d }); }
            if (j.timings?.predicted_per_second) llmState.tps = Math.round(j.timings.predicted_per_second * 10) / 10;
          } catch { /* bucată incompletă */ }
        }
      });
      r.on('end', () => finish());
      r.on('error', e => finish(e.message));
    });
    up.on('timeout', () => up.destroy(new Error('LLM-ul nu a răspuns la timp')));
    up.on('error', e => finish(e.code === 'ECONNREFUSED' ? 'LLM-ul e oprit. Pornește-l din Stup → judecător.' : e.message));
    req.on('close', () => { if (!done) up.destroy(); });
    send({ t: 'start', model: llmState.model });
    up.end(body);
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/stup' && !route.startsWith('/stup/')) return false;
      if (ctx.who()?.role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
      const POST = req.method === 'POST';
      const myId = String(url.searchParams.get('id') || '').slice(0, 40);
      if (route === '/stup' && !POST) { await llmCheck(); return ctx.json(res, 200, snapshot(myId)); }
      if (route === '/stup/beat' && POST) {
        const b = await ctx.bodyJson(req);
        const id = typeof b.id === 'string' && /^[a-z0-9-]{8,40}$/.test(b.id) ? b.id : null;
        if (!id) return ctx.json(res, 400, { error: 'id lipsă' });
        const prev = db.devices[id];
        if (!prev && Object.keys(db.devices).length >= 60) return ctx.json(res, 400, { error: 'prea multe dispozitive' });
        const d = clean(b);
        db.devices[id] = { ...d, name: prev?.name || nameGuess(d), first: prev?.first || Date.now(), t: Date.now(), ip: req.socket.remoteAddress };
        save();
        return ctx.json(res, 200, { ok: true, name: db.devices[id].name });
      }
      if (route === '/stup/nume' && POST) {
        const b = await ctx.bodyJson(req);
        const d = db.devices[b.id]; if (!d) return ctx.json(res, 404, { error: 'nu există' });
        d.name = String(b.name || '').trim().slice(0, 40) || nameGuess(d); save();
        return ctx.json(res, 200, { ok: true });
      }
      if (route === '/stup/uita' && POST) {
        const b = await ctx.bodyJson(req);
        delete db.devices[b.id]; save();
        return ctx.json(res, 200, { ok: true });
      }
      if (route === '/stup/llm' && POST) {
        const b = await ctx.bodyJson(req);
        if (!['start', 'stop', 'restart'].includes(b.action)) return ctx.json(res, 400, { error: 'acțiune necunoscută' });
        if (!gazda()) return ctx.json(res, 503, { error: 'agentul gazdei nu rulează' });
        const dir = path.join(ctx.STATE, 'comenzi');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.json'), JSON.stringify({ action: b.action, name: 'llm' }));
        llmState.checked = 0;
        return ctx.json(res, 200, { ok: true });
      }
      if (route === '/stup/intreaba' && POST) {
        const b = await ctx.bodyJson(req);
        const q = String(b.q || '').trim().slice(0, 2000);
        if (!q) return ctx.json(res, 400, { error: 'întrebare goală' });
        await llmCheck();
        if (llmState.busy) return ctx.json(res, 429, { error: 'judecătorul răspunde deja la o întrebare; încearcă peste câteva secunde' });
        return ask(req, res, q, b.history, myId);
      }
      return ctx.json(res, 404, { error: 'rută necunoscută' });
    },
  };
};
