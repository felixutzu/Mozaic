'use strict';
// Asistent — chat cu Claude prin API-ul Anthropic, cu cheia utilizatorului.
// Cheia se păstrează DOAR aici (/state/asistent.json, 600) și nu e trimisă niciodată înapoi la telefon.
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');
const crypto = require('crypto');

// ---- Modele și prețuri (USD / 1 milion tokeni). ESTIMĂRI: verifică pe pagina de prețuri Anthropic și ajustează aici. ----
const MODELS = {
  'gemini-flash': { name: 'Gemini Flash', note: 'Google · rapid, bun la cod și aplicații · gratuit cu limite', inUsd: 0, outUsd: 0, maxOut: 32000, prov: 'google', vision: true, api: 'gemini-flash-latest', extra: { reasoning_effort: 'low' } },
  'gemini-lite': { name: 'Gemini Flash Lite', note: 'Google · cel mai rapid, pentru lucruri simple · gratuit cu limite', inUsd: 0, outUsd: 0, maxOut: 16000, prov: 'google', vision: true, api: 'gemini-flash-lite-latest', extra: { reasoning_effort: 'low' } },
  'mistral-large': { name: 'Mistral Large 4', note: 'NVIDIA · puternic · gratuit cu limite', inUsd: 0, outUsd: 0, maxOut: 16000, prov: 'nvidia', api: 'mistralai/mistral-large-4-1t-a52b' },
  'kimi': { name: 'Kimi K3.1', note: 'NVIDIA · foarte bun la cod · uneori ocupat', inUsd: 0, outUsd: 0, maxOut: 16000, prov: 'nvidia', api: 'moonshotai/kimi-k3.1-pro' },
  'nemotron': { name: 'Nemotron Ultra', note: 'NVIDIA · model mare de raționament', inUsd: 0, outUsd: 0, maxOut: 16000, prov: 'nvidia', api: 'nvidia/nemotron-3-ultra-550b-a55b' },
  // lean: limita gratuită e mică (~8000 de tokeni pe minut), așa că primesc un prompt scurt și unelte puține; delegă munca grea
  'groq': { name: 'Groq', note: 'cel mai rapid răspuns (sub o secundă) · pentru discuții și comenzi; munca grea o deleagă · gratuit', inUsd: 0, outUsd: 0, maxOut: 4000, prov: 'groq', dyn: true, lean: true },
  'cerebras': { name: 'Cerebras', note: 'foarte rapid · cu credit plătit (gpt-oss-120b) · folosit și în Fabrică', inUsd: 0.35, outUsd: 0.75, maxOut: 32000, prov: 'cerebras', dyn: true }, // prețuri ESTIMATE pentru gpt-oss-120b; verifică pe cloud.cerebras.ai
  'mistral': { name: 'Mistral', note: 'Mistral direct · bun în română · gratuit (plan Experiment, ~1 cerere/secundă)', inUsd: 0, outUsd: 0, maxOut: 8000, prov: 'mistral', dyn: true },
  // OpenRouter: modele mari gratuite (~50 de cereri pe zi fără credit) → rezervă, nu implicit
  'openrouter': { name: 'OpenRouter', note: 'modele mari gratuite · ~50 de cereri pe zi · rezervă când ceilalți sunt ocupați', inUsd: 0, outUsd: 0, maxOut: 6000, prov: 'openrouter', dyn: true },
  // albina: Mac-ul utilizatorului (Ollama), legat printr-un tunel SSH la 172.17.0.1:8096; gratuit, fără limite, doar cât e pornit
  'albina': { name: 'Mac · model de cod', note: 'pe laptopul tău (M1 Max) · gratuit, fără limite · doar cât e pornit', inUsd: 0, outUsd: 0, maxOut: 16000, prov: 'albina', dyn: true, patient: true },
  'local': { name: 'Local · Gemma', note: 'pe serverul tău · privat, fără internet, mai simplu', inUsd: 0, outUsd: 0, maxOut: 1200, prov: 'local', local: true },
  'claude-sonnet-5-5': { prov: 'anthropic', name: 'Sonnet 5.5', note: 'echilibrat', inUsd: 2, outUsd: 10, maxOut: 8192 },
  'claude-haiku-5-5': { prov: 'anthropic', name: 'Haiku 5.5', note: 'rapid, ieftin', inUsd: 0.1, outUsd: 0.5, maxOut: 8192 },
  'claude-opus-5-5': { prov: 'anthropic', name: 'Opus 5.5', note: 'cel mai bun', inUsd: 4, outUsd: 20, maxOut: 8192 },
};
const DEFAULT_MODEL = 'claude-sonnet-5-5';
const PROV = {
  google: { name: 'Google AI Studio', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', test: 'gemini-flash-lite-latest', site: 'aistudio.google.com' },
  nvidia: { name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1/chat/completions', test: 'mistralai/mistral-large-4-1t-a52b', site: 'build.nvidia.com' },
  // la aceștia modelul se alege singur din lista lor (numele modelelor se schimbă des)
  groq: { name: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', models: 'https://api.groq.com/openai/v1/models', site: 'console.groq.com',
    prefer: [/gpt-oss-120b/, /kimi-k2/, /llama-4-maverick/, /qwen/, /llama-3\.3-70b/, /70b/, /gpt-oss-20b/] },
  mistral: { name: 'Mistral', url: 'https://api.mistral.ai/v1/chat/completions', models: 'https://api.mistral.ai/v1/models', site: 'console.mistral.ai',
    prefer: [/^mistral-large-latest$/, /^mistral-medium-latest$/, /^magistral-medium-latest$/, /^mistral-small-latest$/] },
  openrouter: { name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', models: 'https://openrouter.ai/api/v1/models?supported_parameters=tools', check: 'https://openrouter.ai/api/v1/key', site: 'openrouter.ai',
    prefer: [/nemotron-3-ultra.*:free$/, /deepseek.*:free$/, /qwen3?.*(235|480|coder).*:free$/, /nemotron-3\.5-super.*:free$/, /gemma-4-31b.*:free$/, /llama-4-maverick.*:free$/, /gemma-4-26b.*:free$/] },
  albina: { name: 'Mac-ul tău', url: 'http://172.17.0.1:8096/v1/chat/completions', models: 'http://172.17.0.1:8096/v1/models', nokey: true, site: 'ollama.com',
    prefer: [/qwen3-coder/i, /coder/i, /devstral/i, /gpt-oss/i, /qwen/i] },
  // Meta (Muse): compatibil OpenAI; deocamdată doar în testerul de chei, nu și în modelele Asistentului
  meta: { name: 'Meta (Muse)', url: 'https://api.meta.ai/v1/chat/completions', models: 'https://api.meta.ai/v1/models', site: 'dev.meta.ai',
    prefer: [/^muse-wonder/, /^muse-spark-\d/, /^muse-ember/] },
  cerebras: { name: 'Cerebras', url: 'https://api.cerebras.ai/v1/chat/completions', models: 'https://api.cerebras.ai/v1/models', site: 'cloud.cerebras.ai',
    prefer: [/gpt-oss-120b/, /qwen-?3-235b/, /glm/, /llama-4-maverick/, /llama-3\.3-70b/, /llama/] },
};
// TURA VOCALĂ RAPIDĂ: set mic de unelte (fără lucrări în fundal, subagenți, aplicații, Fabrică, plan), prompt scurt, istoric scurt
const VOICE_TOOLS = ['actiune', 'deschide_aplicatie', 'agenda', 'adauga_sarcina', 'adauga_eveniment', 'modifica_sarcina', 'cauta_web', 'citeste_pagina', 'gaseste_fisiere', 'calculeaza', 'stare_server', 'memoreaza'];
const VOICE_ORDER = ['groq', 'cerebras', 'gemini-lite', 'gemini-flash', 'mistral', 'openrouter']; // cele mai rapide întâi
const VOICE_FIRST_MS = 6000;   // un model care nu trimite nimic în 6 s cedează locul următorului
const VOICE_MAX_TOK = 400;
// cererile care chiar vor lucru lung / aplicație → setul complet de unelte
const VOICE_HEAVY = /(în|in) fundal|lucrar[ei]|lucr[ăa]ri|fabric[ăa]|(f[ăa]|f[ăa]-mi|creeaz[ăa]|construie[șs]te|dezvolt[ăa]|genereaz[ăa]|programeaz[ăa])[^.?!]{0,40}(aplica[țt]i|joc|program|site)|plan(ific|ul)|subagen/i;
const VOICE_SCREEN = /asta|aici|buton|apas|ce v[ăa]d|pe ecran|selecteaz|completeaz|deruleaz|salveaz|deschide|ce am deschis|unde sunt|[îi]napoi/i;
const LEAN_TOOLS = ['actiune', 'gaseste_fisiere', 'aplicatiile_mele', 'modifica_sarcina', 'cauta_web', 'citeste_pagina', 'calculeaza', 'agenda', 'adauga_eveniment', 'adauga_sarcina', 'memoreaza', 'deschide_aplicatie', 'background_task', 'subagent', 'rutinele_mele', 'stare_server', 'dispozitive', 'filme', 'fabrica', 'afaceri'];
const SUB_TOOLS = ['cauta_web', 'citeste_pagina', 'cauta_fisiere', 'listeaza_dosar', 'citeste_fisier', 'calculeaza', 'ruleaza_cod', 'agenda', 'aplicatiile_mele', 'citeste_aplicatie'];
const MAX_TEXT = 150 * 1024;
const API_URL = 'https://api.anthropic.com/v1/messages';
const U = require('./agent/unelte');
const R = require('./agent/rutine');
const scrieSigur = require('./agent/scrie');
const AF = require('./agent/afaceri');
const MAX_STEPS = 40;        // pași model↔unelte pentru modelele mari (lucrează singur până termină)
const MAX_STEPS_LOCAL = 6;   // modelul local e mic
const MAX_MS = 15 * 60000;   // limită de timp pentru o cerere
const TOOL_MS = { def: 4 * 60000, subagent: 8 * 60000, actiune: 6 * 60000, verifica_aplicatie: 6 * 60000, ruleaza_cod: 6 * 60000, filme: 6 * 60000 };

module.exports = ctx => {
  const FILE = path.join(ctx.STATE, 'asistent.json');
  const TESTURL = path.join(ctx.STATE, 'asistent-test-url.txt'); // opțiune ascunsă de test: doar adrese loopback (http://127.0.0.1:port/...)

  const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
  const save = d => { scrieSigur(FILE, JSON.stringify(d), { mode: 0o600 }); try { fs.chmodSync(FILE, 0o600); } catch {} };
  const mask = k => k ? (k.length > 12 ? k.slice(0, 7) + '…' + k.slice(-4) : '…' + k.slice(-4)) : '';
  const month = () => new Date().toISOString().slice(0, 7);
  const costOf = (model, i, o) => { const m = MODELS[model] || MODELS[DEFAULT_MODEL]; return (i * m.inUsd + o * m.outUsd) / 1e6; };

  function usageSummary(d) {
    const u = (d.usage || {})[month()] || {};
    let inT = 0, outT = 0, cost = 0;
    for (const [mod, v] of Object.entries(u)) { inT += v.in || 0; outT += v.out || 0; cost += costOf(mod, v.in || 0, v.out || 0); }
    return { month: month(), inTokens: inT, outTokens: outT, costUsd: Math.round(cost * 10000) / 10000, perModel: u, estimated: true };
  }
  // cât ar fi costat tokenii modelelor gratuite la prețul Claude (estimare; prețurile sunt cele din MODELS)
  function savings() {
    const d = load(), months = Object.keys(d.usage || {}).sort();
    const ref = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'];
    const out = { luni: [], refs: ref.map(r => ({ id: r, nume: MODELS[r].name, inUsd: MODELS[r].inUsd, outUsd: MODELS[r].outUsd })) };
    const tot = { in: 0, out: 0, cereri: 0 };
    for (const mo of months) {
      const l = { luna: mo, in: 0, out: 0, modele: {} };
      for (const [m, v] of Object.entries(d.usage[mo])) {
        if (!MODELS[m] || MODELS[m].inUsd || MODELS[m].local) continue; // doar cele gratuite din cloud (și Mac-ul)
        l.in += v.in || 0; l.out += v.out || 0; l.modele[m] = { nume: MODELS[m].name, in: v.in || 0, out: v.out || 0 };
      }
      tot.in += l.in; tot.out += l.out;
      l.usd = Object.fromEntries(ref.map(r => [r, Math.round(costOf(r, l.in, l.out) * 100) / 100]));
      out.luni.push(l);
    }
    out.total = { in: tot.in, out: tot.out, usd: Object.fromEntries(ref.map(r => [r, Math.round(costOf(r, tot.in, tot.out) * 100) / 100])) };
    return out;
  }
  function addUsage(model, i, o) {
    if (!i && !o) return;
    const d = load(); d.usage = d.usage || {};
    const u = d.usage[month()] = d.usage[month()] || {};
    const m = u[model] = u[model] || { in: 0, out: 0 };
    m.in += i; m.out += o; save(d);
  }
  // LLM-ul local (llama.cpp pe gazdă): gateway-ul containerului, port 8095
  let gw = '172.17.0.1';
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) { const hex = line.split('\t')[2]; gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.'); }
  } catch {}
  const LLM = { host: process.env.LLM_HOST || gw, port: +process.env.LLM_PORT || 8095 };
  PROV.albina.url = 'http://' + gw + ':8096/v1/chat/completions'; PROV.albina.models = 'http://' + gw + ':8096/v1/models';
  // albina e „sus” cât timp tunelul de la Mac răspunde (verificat la 20 s)
  const albinaState = { up: false, model: '' };
  const albinaCheck = () => { const q = http.get(PROV.albina.models, { timeout: 3000 }, r => { const cs = []; r.on('data', c => cs.push(c)); r.on('end', () => { let ids = []; try { ids = JSON.parse(Buffer.concat(cs)).data.map(x => x.id); } catch {} const was = albinaState.up; albinaState.up = r.statusCode === 200 && ids.length > 0; albinaState.ids = ids; if (was !== albinaState.up) { console.log('albina: ' + (albinaState.up ? 'conectată (' + ids.join(', ') + ')' : 'deconectată')); delete dynCache.albina; } }); });
    q.on('timeout', () => q.destroy()); q.on('error', () => { if (albinaState.up) console.log('albina: deconectată'); albinaState.up = false; }); };
  setTimeout(albinaCheck, 3000); setInterval(albinaCheck, 20000);
  const localState = { up: false, t: 0 };
  function localUp() {
    if (Date.now() - localState.t < 8000) return Promise.resolve(localState.up);
    return new Promise(ok => {
      const r = http.get({ host: LLM.host, port: LLM.port, path: '/health', timeout: 1500 }, res => { res.resume(); localState.up = res.statusCode === 200; localState.t = Date.now(); ok(localState.up); });
      r.on('error', () => { localState.up = false; localState.t = Date.now(); ok(false); });
      r.on('timeout', () => r.destroy(new Error('timeout')));
    });
  }
  // LLM-ul local la cerere: containerul „llm” ține ~3 GB RAM, deci pornește doar când e chemat și se oprește după 20 min fără folosire.
  // Pornirea/oprirea trec prin agentul gazdei (gazda.py, fișiere în /state/comenzi, listă albă).
  const GAZDA_F = path.join(ctx.STATE, 'gazda.json');
  const gazdaVie = () => { try { return Date.now() - JSON.parse(fs.readFileSync(GAZDA_F, 'utf8')).t < 20000; } catch { return false; } };
  const LOCAL_REPAUS = 20 * 60e3;
  const localUz = { ultim: Date.now(), inLucru: 0, pornire: null, oprit: false };
  function comandaLlm(action) {
    const dir = path.join(ctx.STATE, 'comenzi'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.json'), JSON.stringify({ action, name: 'llm' }));
    localState.t = 0;
  }
  function trezesteLocal() {
    localUz.ultim = Date.now();
    if (localState.up && Date.now() - localState.t < 8000) return Promise.resolve(true);
    return localUz.pornire || (localUz.pornire = (async () => {
      try {
        if (await localUp()) return true;
        if (!gazdaVie()) return false;
        console.log('llm local: pornesc containerul (cerere nouă)');
        comandaLlm('start');
        for (const t0 = Date.now(); Date.now() - t0 < 150e3;) {
          await new Promise(r => setTimeout(r, 2000)); localState.t = 0;
          if (await localUp()) { localUz.oprit = false; return true; }
        }
        return false;
      } finally { localUz.pornire = null; }
    })());
  }
  setInterval(async () => {
    if (localUz.inLucru || localUz.pornire || Date.now() - localUz.ultim < LOCAL_REPAUS || !gazdaVie()) return;
    if (!(await localUp())) { localUz.oprit = true; return; }
    console.log('llm local: nefolosit de 20 min, opresc containerul (eliberează ~3 GB RAM)');
    comandaLlm('stop'); localUz.oprit = true;
  }, 60e3).unref();
  // disponibil = rulează acum sau poate fi pornit la cerere
  const localDisponibil = () => localState.up || gazdaVie();
  // cheile Google / NVIDIA: /state/chei.json (600), nu pleacă niciodată spre telefon
  const KEYS = path.join(ctx.STATE, 'chei.json');
  const keysLoad = () => { try { return JSON.parse(fs.readFileSync(KEYS, 'utf8')); } catch { return {}; } };
  const keysSave = k => { scrieSigur(KEYS, JSON.stringify(k), { mode: 0o600 }); try { fs.chmodSync(KEYS, 0o600); } catch {} };
  // modelele folosite de Fabrica (arhitect, constructor, critic) — testerul de chei le marchează
  const TK = require('./agent/testchei')({ PROV, MODELS, keysLoad, FABRICA: ['gemini-flash', 'gemini-lite', 'nemotron', 'kimi', 'openrouter', 'mistral', 'mistral-large', 'albina'],
    // ultimul rezultat pe fiecare model (doar cheile salvate), ca Fabrica să sară peste modelele care nu merg
    onDone: run => { const f = path.join(ctx.STATE, 'testchei.json'); let o = {}; try { o = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
      for (const F of run.furnizori) for (const m of F.modele) if (m.id && !m.noua) (o[m.id] = o[m.id] || {})[m.model] = { t: Date.now(), scor: m.scor, verdict: m.verdict, eroare: m.eroare || '' };
      fs.writeFileSync(f, JSON.stringify(o)); } });
  const provCool = {}; // furnizor → până când îl sărim (ex. 402: contul nu are planul activat)
  const has = (m, d, k, local) => { const p = MODELS[m].prov; return p === 'anthropic' ? !!d.key : p === 'local' ? (local !== false || localDisponibil()) : p === 'albina' ? albinaState.up : !!k[p] && !(provCool[p] > Date.now()); };
  const pickModel = (d, want, local) => {
    const k = keysLoad();
    for (const m of [want, d.model, k.google && 'gemini-flash', d.key && DEFAULT_MODEL, k.groq && 'groq', k.mistral && 'mistral', k.cerebras && 'cerebras', k.nvidia && 'mistral-large', 'local'])
      if (m && MODELS[m] && has(m, d, k, local)) return m;
    return 'local';
  };
  // ordinea de rezervă când un model e ocupat (doar cele compatibile OpenAI)
  const fallbacks = (model, d, local) => { const k = keysLoad(); return ['gemini-flash', 'groq', 'mistral', 'cerebras', 'mistral-large', 'gemini-lite', 'kimi', 'nemotron', 'albina', 'openrouter', 'local'].filter(m => m !== model && has(m, d, k, local)); };
  async function status() {
    const d = load();
    const local = await localUp();
    const k = keysLoad();
    return { hasKey: !!d.key, local, ready: !!d.key || local || Object.keys(PROV).some(p => !!k[p]), masked: mask(d.key), model: pickModel(d, null, local),
      keys: Object.fromEntries(Object.keys(PROV).map(p => [p, k[p] ? mask(k[p]) : ''])),
      models: Object.entries(MODELS).filter(([id]) => has(id, d, k, true)).map(([id, m]) => ({ id, name: m.name, note: m.note, inUsd: m.inUsd, outUsd: m.outUsd, local: !!m.local, prov: m.prov, free: !m.inUsd })),
      usage: usageSummary(d), memory: U.memLoad(ctx, whoMe().id) };
  }

  function target() {
    try {
      const t = fs.readFileSync(TESTURL, 'utf8').trim();
      const u = new URL(t);
      if (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(u.hostname)) return u;
    } catch {}
    return new URL(API_URL);
  }

  function errMsg(status, body) {
    let detail = ''; try { detail = JSON.parse(body).error.message || ''; } catch {}
    if (status === 401) return 'Cheia API nu e validă sau a fost revocată. Verific-o în console.anthropic.com și lipește-o din nou.';
    if (status === 403) return 'Cheia nu are voie să folosească acest model sau serviciu.';
    if (status === 402 || /credit balance|billing/i.test(detail)) return 'Contul Anthropic nu mai are credit. Adaugă credit în console.anthropic.com → Billing.';
    if (status === 404) return 'Modelul ales nu a fost găsit. Încearcă alt model din setări.';
    if (status === 413) return 'Conversația sau fișierul atașat e prea mare. Începe o conversație nouă sau atașează ceva mai mic.';
    if (status === 429) return 'Prea multe cereri într-un timp scurt (limită depășită). Așteaptă puțin și încearcă din nou.';
    if (status === 529 || status === 503) return 'Serverele Anthropic sunt aglomerate acum. Încearcă din nou peste câteva secunde.';
    if (status >= 500) return 'Eroare la Anthropic (' + status + '). Încearcă din nou puțin mai târziu.';
    return 'Cererea a eșuat (' + status + ')' + (detail ? ': ' + detail : '') + '.';
  }

  // POST către API; întoarce {status, stream(req)|body}
  function upstream(key, payload, onResponse, onNetErr) {
    const u = target();
    const lib = u.protocol === 'http:' ? http : https;
    const body = JSON.stringify(payload);
    const req = lib.request({ hostname: u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443), path: u.pathname + u.search, method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, onResponse);
    req.setTimeout(120000, () => req.destroy(new Error('timeout')));
    req.on('error', onNetErr);
    req.end(body);
    return req;
  }
  const netMsg = e => e && e.message === 'timeout' ? 'Anthropic nu a răspuns la timp. Încearcă din nou.' : 'Nu pot ajunge la Anthropic (verifică internetul serverului).';

  // ---- extragere text din fișiere ----
  function run(cmd, args, opts = {}) {
    return new Promise((ok, no) => {
      const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      const chunks = []; let n = 0; const cap = opts.cap || 4e6;
      const t = setTimeout(() => p.kill('SIGKILL'), opts.timeout || 60000);
      p.stdout.on('data', c => { if (n < cap) { chunks.push(c); n += c.length; } });
      p.on('error', no);
      p.on('close', code => { clearTimeout(t); code === 0 || opts.loose ? ok(Buffer.concat(chunks)) : no(new Error(cmd + ' a eșuat')); });
    });
  }
  const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|mjs|ts|tsx|jsx|py|java|c|cpp|h|hpp|cs|go|rs|rb|php|sh|bash|sql|yml|yaml|toml|ini|cfg|conf|log|srt|vtt|tex|rtf|svg|kt|swift|lua|r|bat|ps1)$/i;
  async function attach(rel) {
    const f = ctx.resolvePath(rel);
    const st = await fsp.stat(f);
    if (!st.isFile()) throw new Error('Nu e un fișier.');
    const name = path.basename(f);
    const ext = (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
    if (/^(jpe?g|png|webp|gif)$/.test(ext)) {
      if (st.size > 40e6) throw new Error('Imaginea e prea mare.');
      const tmp = path.join(ctx.STATE, 'asistent-' + process.pid + '-' + Date.now() + '.jpg');
      try {
        // ≤1568 px pe latura mare; JPEG (primul cadru pentru gif/webp animat)
        await run('ffmpeg', ['-v', 'error', '-y', '-i', f, '-frames:v', '1', '-vf', "scale='min(1568,iw)':'min(1568,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-q:v', '3', tmp], { timeout: 60000 });
        const buf = await fsp.readFile(tmp);
        return { kind: 'image', name, media_type: 'image/jpeg', data: buf.toString('base64'), bytes: buf.length };
      } finally { fsp.unlink(tmp).catch(() => {}); }
    }
    let text;
    if (ext === 'pdf') text = (await run('pdftotext', ['-layout', '-q', f, '-'], { cap: MAX_TEXT * 3 })).toString('utf8');
    else if (ext === 'docx') {
      const xml = (await run('unzip', ['-p', f, 'word/document.xml'], { cap: 20e6 })).toString('utf8');
      text = xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    } else if (TEXT_EXT.test(name) || st.size < 2e6) {
      const fd = await fsp.open(f, 'r'); const b = Buffer.alloc(Math.min(st.size, MAX_TEXT * 2));
      await fd.read(b, 0, b.length, 0); await fd.close();
      if (b.includes(0)) throw new Error('Tipul de fișier nu poate fi citit ca text (merg: txt, md, cod, pdf, docx și imagini).');
      text = b.toString('utf8');
    } else throw new Error('Tipul de fișier nu e acceptat.');
    text = text.replace(/\r/g, '').replace(/\n{4,}/g, '\n\n\n').trim();
    if (!text) throw new Error('Nu am găsit text în fișier (poate e scanat — încearcă OCR din Scanner).');
    let truncated = false;
    if (Buffer.byteLength(text) > MAX_TEXT) { text = Buffer.from(text).subarray(0, MAX_TEXT).toString('utf8').replace(/�$/, ''); truncated = true; }
    return { kind: 'text', name, text, truncated };
  }

  function cleanMessages(msgs) {
    if (!Array.isArray(msgs)) return [];
    const out = [];
    for (const m of msgs) {
      if (!m || (m.role !== 'user' && m.role !== 'assistant')) continue;
      let c = m.content;
      if (typeof c === 'string') { if (!c.trim()) continue; }
      else if (Array.isArray(c)) {
        c = c.filter(b => b && ((b.type === 'text' && typeof b.text === 'string' && b.text.trim()) ||
          (b.type === 'image' && b.source && b.source.type === 'base64' && /^image\/(jpeg|png|webp|gif)$/.test(b.source.media_type) && typeof b.source.data === 'string')))
          .map(b => b.type === 'text' ? { type: 'text', text: b.text } : { type: 'image', source: { type: 'base64', media_type: b.source.media_type, data: b.source.data } });
        if (!c.length) continue;
      } else continue;
      if (out.length && out[out.length - 1].role === m.role) continue;
      out.push({ role: m.role, content: c });
    }
    while (out.length && out[0].role !== 'user') out.shift();
    return out;
  }

  // ---------- agentul: buclă model ↔ unelte ----------
  // cine sunt: proprietarul are id-ul „eu” (memoria și setările lui existente), ceilalți — numele profilului
  const whoMe = () => { const s = ctx.who() || {}; return { id: s.role === 'admin' ? 'eu' : String(s.user || 'eu'), name: s.user || '', role: s.role, user: s.user }; };
  const pending = new Map(); // confirmări în așteptare: id → { user, resolve, timer }
  const calls = new Map();   // acțiuni cerute telefonului: id → { user, resolve, claimed }

  // sesiuni lungi: micșorăm rezultatele vechi ca să nu depășim memoria modelului (ultimii pași rămân întregi)
  function compact(conv) {
    let size = 0; for (const m of conv) size += typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content || '').length, size += m.tool_calls ? JSON.stringify(m.tool_calls).length : 0;
    if (size < 250000) return;
    const keep = conv.length - 8;
    for (let i = 1; i < keep; i++) {
      const m = conv[i];
      if (m.role === 'tool' && m.content.length > 1500) m.content = m.content.slice(0, 1200) + '\n… (rezultat vechi, scurtat)';
      if (m._img) { m.content = '(captură de ecran veche, omisă)'; delete m._img; }
      if (m.tool_calls) for (const tc of m.tool_calls) if (tc.function.arguments.length > 3000) {
        let a = {}; try { a = JSON.parse(tc.function.arguments); } catch {}
        for (const k of Object.keys(a)) if (JSON.stringify(a[k]).length > 600) a[k] = '(omis — conținut mare dintr-un pas vechi)';
        tc.function.arguments = JSON.stringify(a);
      }
    }
  }
  function stripImages(conv) { for (const m of conv) if (Array.isArray(m.content)) m.content = m.content.filter(b => b.type === 'text').map(b => b.text).join('\n') || '(imagine)'; }

  // prompt scurt pentru modelul local (mic): reguli puține și clare
  function sysLocal(env) {
    const tz = process.env.TZ || 'Europe/Bucharest', d = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
    const mem = U.memLoad(ctx, env.user);
    return 'Ești Asistentul din Mozaic. Răspunzi în română, scurt.\n' +
      'REGULĂ: pentru agendă, sarcini, calcule, server, dispozitive sau fișiere APELEZI ÎNTÂI unealta potrivită. Nu ghici niciodată aceste date.\n' +
      `Azi: ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}, ora ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}.` +
      (mem.length ? '\nDespre utilizator: ' + mem.slice(-12).map(m => m.text).join('; ') : '') +
      (env.phone?.length ? '\nPe telefon poți folosi unealta actiune cu nume: ' + env.phone.map(x => x.name + '(' + Object.keys(x.params.properties || {}).join(',') + ')').join(', ') + '.' : '') +
      (env.cx?.selection ? '\nText selectat de utilizator: „' + env.cx.selection.slice(0, 1500) + '”' : '') +
      (env.voice ? '\nRăspunsul tău e citit cu voce: o propoziție sau două, fără markdown.' : '') +
      (env.forced ? '\n\nUrmează aceste instrucțiuni (' + env.forced.nume + '):\n' + env.forced.body.slice(0, 3000) : '');
  }
  function sysLean(env) {
    const tz = process.env.TZ || 'Europe/Bucharest';
    const now = new Date().toLocaleString('ro-RO', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const mem = U.memLoad(ctx, env.user);
    return 'Ești Asistentul din Mozaic, sistemul personal al utilizatorului (un „telefon” în browser cu server propriu). Prietenos, direct, util: faci lucrurile, nu doar spui cum. Răspunzi în română cu diacritice, scurt.\n' +
      'Folosește uneltele în loc să ghicești (agendă, internet, calcule, server, telefon). Pentru orice actual (vreme, știri, prețuri, cursuri) caută cu cauta_web și spune sursa. Nu inventa.\n' +
      'Fără dubluri: dacă există deja o sarcină sau rutină asemănătoare, modifică-o (modifica_sarcina) în loc să adaugi alta. Memorează doar ce ți-a spus utilizatorul sau e sigur.\n' +
      'AFACERI: clienții, documentele și radarul de știri ale utilizatorului sunt în /.mozaic/afaceri/*.json (aplicațiile Clienți, Documente, Radar afaceri). Pentru clienți, pași scadenți, note și radar folosește unealta afaceri (nu edita fișierele direct).\n' +
      'FILME/SERIALE: pentru orice „la ce să mă uit”, „propune-mi un film/serial”, „pune pe listă filmul X”, „caută/descarcă X de pe FileList” TREBUIE să apelezi unealta filme. Nu inventa titluri sau torente.\n' +
      'IMPORTANT: Mozaic POATE crea aplicații pe telefon, scrie cod, organiza fișiere, crea rutine (sarcini automate la oră sau la evenimente) și face cercetări — prin background_task. Nu spune niciodată că nu poți; delegă imediat, fără să întrebi detalii (alege tu variante bune). Ca să delegi TREBUIE să apelezi unealta background_task (nu e de ajuns să spui că o faci); abia după rezultatul ei confirmi utilizatorului.\n' +
      'DELEGARE: ești varianta rapidă. Pentru sarcini mari — creat sau modificat aplicații, scris cod, lucrat cu multe fișiere, creat rutine, cercetări amănunțite, orice cere mulți pași — folosește background_task cu instrucțiuni complete (lucrarea e făcută de un model mai puternic) și spune-i utilizatorului că îl anunți când e gata. Pentru cercetare cu mai multe părți folosește mai mulți subagenți în același pas.\n' +
      'Acum: ' + now + '.' +
      (mem.length ? '\nDespre utilizator: ' + mem.slice(-15).map(m => m.text).join('; ') : '') +
      (() => { const r = recentConvs(env.user, env.convId, 5); return r ? '\nConversații recente (pentru context): \n' + r : ''; })() +
      (env.phone?.length ? '\nAcțiuni pe telefon (unealta actiune, nume + argumente): ' + env.phone.map(x => x.name + '(' + Object.keys(x.params.properties || {}).join(',') + ')').join(', ') + '. muzica.comanda: reda|pauza|continua|urmatoarea|anterioara|ce_canta; alarma.ora HH:MM, zile 0-6; minutar.secunde.' : '') +
      (env.apps?.length ? '\nAplicații (deschide_aplicatie id): ' + env.apps.map(a => a.id).join(', ') : '') +
      (env.cx?.app ? '\nPe ecran e deschisă aplicația: ' + env.cx.app + '.' : '') +
      (env.cx?.selection ? '\nText selectat: „' + env.cx.selection.slice(0, 1500) + '”' : '') +
      (env.voice ? '\nMOD VOCE: răspunsul e citit cu voce tare — 1–3 propoziții naturale, fără markdown, liste, emoji sau linkuri; orele și numerele scrise cum se spun („șapte și jumătate”). Dacă nu ai înțeles (recunoașterea vocii poate greși), întreabă scurt.' : '') +
      (env.forced ? '\n\nUrmează aceste instrucțiuni (' + env.forced.nume + '):\n' + env.forced.body.slice(0, 2500) : '');
  }
  // prompt scurt pentru tura vocală (țintă: sub ~1500 de tokeni, fără unelte)
  function sysVoice(env) {
    const tz = process.env.TZ || 'Europe/Bucharest';
    const now = new Date().toLocaleString('ro-RO', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const mem = U.memLoad(ctx, env.user).slice(-10);
    const has_ = n => (env.phoneActions || []).includes(n);
    const L = [
      'Ești Asistentul vocal din Mozaic, sistemul personal al utilizatorului. Vorbești română, natural, ca într-o conversație: 1–3 propoziții scurte, fără markdown, liste, emoji sau linkuri; orele și numerele scrise cum se spun („șapte și jumătate”). Dacă n-ai înțeles (recunoașterea vocii poate greși), întreabă scurt.',
      'Faci lucruri, nu doar vorbești: folosește uneltele (agendă, sarcini, internet, calcule, server, telefon) în loc să ghicești; pentru orice actual caută cu cauta_web. După ce ai făcut ceva, spune pe scurt ce ai făcut.',
      'ADEVĂR: nu inventa meniuri, setări, butoane, ecrane sau funcții. Dacă un lucru nu apare în `ecran` sau în unelte, spune sincer „nu pot face asta” și, dacă știi, unde ar putea utilizatorul. Nu promite notificări sau lucrări în fundal pe care nu le-ai pornit (în acest mod nu pornești lucrări în fundal). Nu pretinde că ai făcut o acțiune dacă unealta a dat eroare.',
      'Acum: ' + now + '. Utilizator: ' + (env.userName || env.user || 'proprietarul') + '.',
    ];
    if (env.cx?.app) L.push('Pe ecran acum: ' + env.cx.app + '.');
    if (env.cx?.selection) L.push('Text selectat: „' + env.cx.selection.slice(0, 400) + '”');
    if (env.phone?.length) {
      L.push('ACȚIUNI PE TELEFON (unealta actiune: nume + argumente):\n' + env.phone.map(x => `- ${x.name}(${Object.keys(x.params.properties || {}).join(',')}): ${String(x.desc).replace(/\s+/g, ' ').slice(0, 150)}`).join('\n'));
      if (has_('ecran')) L.push('APLICAȚII ȘI ECRAN: dacă cererea privește ce e pe ecran sau o aplicație (apasă, scrie, deschide ceva în ea, „ce văd”, „asta”), cheamă ÎNTÂI actiune „ecran”, apoi, pas cu pas, „apasa”/„scrie”/„deruleaza”/„inapoi” cu referințele (e1, e2…) primite, și spune pe scurt ce ai făcut. Dacă apasa răspunde „Necesită confirmare”, întreabă scurt „Să apăs X?” și așteaptă „da” înainte de a repeta cu confirmat:true (nu pune confirmat:true din proprie inițiativă).');
      if (env.ecranIntent && has_('ecran')) L.push('Cererea aceasta pare să privească ecranul: cheamă acum actiune „ecran” înainte de orice altceva.');
      L.push(has_('seteaza_vocea') ? 'VOCEA TA: ca să o schimbi folosește actiune „seteaza_vocea” (motor gemini|telefon|piper, nume, viteza)' + (has_('voci') ? '; cu „voci” vezi ce voci există (nu inventa nume)' : '') + '.' : 'VOCEA TA: nu o poți schimba tu; spune-i că se schimbă din setările modului vocal (rotița din dreapta sus).');
    }
    if (env.apps?.length) L.push('Aplicații (deschide_aplicatie id): ' + env.apps.map(a => a.id).join(', '));
    if (mem.length) L.push('Ce știi despre utilizator:\n' + mem.map(m => '- ' + String(m.text).slice(0, 140)).join('\n'));
    if (env.forced) L.push('Urmează aceste instrucțiuni (' + env.forced.nume + '):\n' + env.forced.body.slice(0, 1500));
    return L.join('\n');
  }
  // istoric vocal: ultimele ~8 mesaje, cele lungi tăiate
  function voiceTrim(messages) {
    const cut = t => t.length > 600 ? t.slice(0, 600) + '…' : t;
    let out = messages.slice(-8).map(m => typeof m.content === 'string' ? { ...m, content: cut(m.content) }
      : { ...m, content: m.content.map(c => c.type === 'text' ? { ...c, text: cut(c.text) } : c) });
    while (out.length && out[0].role !== 'user') out.shift();
    return out;
  }
  // rezultatele uneltelor din pașii vechi ai turei: tăiate la ~400 de caractere (ultimul pas rămâne întreg)
  function voiceShrink(conv) {
    let lastA = -1; for (let i = conv.length - 1; i >= 0; i--) if (conv[i].role === 'assistant' && conv[i].tool_calls) { lastA = i; break; }
    for (let i = 0; i < lastA; i++) if (conv[i].role === 'tool' && typeof conv[i].content === 'string' && conv[i].content.length > 400) conv[i].content = conv[i].content.slice(0, 400) + '… (scurtat)';
  }
  const voiceCool = {}; // model → până când nu-l mai încercăm în tura vocală (a eșuat/blocat/ocupat recent)
  function voiceModels(d, k) {
    const racit = new Set(); try { for (const x of ctx.bus?.creier?.stareModele?.() || []) if (x.racitPanaLa > Date.now()) racit.add(x.model); } catch {}
    const rece = m => racit.has(m) || voiceCool[m] > Date.now() || chatCool[m] > Date.now() || provCool[MODELS[m].prov] > Date.now();
    const ok = VOICE_ORDER.filter(m => MODELS[m] && has(m, d, k, true));
    const fine = ok.filter(m => !rece(m));
    const altele = fallbacks('', d, true).filter(m => !ok.includes(m) && m !== 'local' && !rece(m) && !MODELS[m].lean);
    return [...fine, ...altele, ...ok.filter(rece), 'local'].filter((m, i, a) => a.indexOf(m) === i && has(m, d, k, true));
  }
  const LOCAL_TOOLS = ['actiune', 'gaseste_fisiere', 'modifica_sarcina', 'cauta_web', 'foloseste_skill', 'agenda', 'calculeaza', 'stare_server', 'dispozitive', 'cauta_fisiere', 'citeste_fisier', 'memoreaza', 'adauga_sarcina', 'adauga_eveniment', 'deschide_aplicatie'];

  function sysPrompt(env) {
    const d = new Date(), tz = process.env.TZ || 'Europe/Bucharest';
    const zi = d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
    const ora = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: tz });
    const iso = new Date(d.toLocaleString('en-US', { timeZone: tz }));
    const mem = U.memLoad(ctx, env.user);
    const apps = (env.apps || []).map(a => a.id + '=' + a.name).join(', ');
    const skills = U.listSkills(ctx, env.user);
    return [
      'Ești Asistentul din Mozaic — sistemul personal al utilizatorului (un „telefon” în browser, cu server propriu). Ești prietenos, direct și util, ca un asistent bun: faci lucrurile, nu doar spui cum se fac.',
      'Răspunde în română cu diacritice, scurt și clar. Markdown simplu doar când ajută. Dacă utilizatorul scrie în altă limbă, răspunde în limba lui.',
      'Ai unelte care acționează chiar în Mozaic. Când o cerere privește fișierele, agenda, serverul, dispozitivele, calculele sau aplicațiile, FOLOSEȘTE unealta potrivită în loc să ghicești. Apeleaz-o direct, fără să anunți ce vei face. După rezultat, răspunde pe scurt cu ce ai aflat sau ai făcut.',
      'Ai acces la internet (cauta_web, citeste_pagina): pentru orice e actual (știri, prețuri, vreme, program, versiuni) sau nu știi sigur, caută în loc să ghicești, și spune sursa. Nu inventa date (fișiere, evenimente, cifre). Dacă o unealtă dă eroare sau nu găsește nimic, spune asta simplu. Acțiunile riscante cer singure confirmarea utilizatorului — nu mai întreba tu înainte.',
      'Când utilizatorul vrea o aplicație, un joc, un calculator, un tracker sau orice unealtă interactivă, construiește-o cu „creeaza_aplicatie”: HTML complet, frumos, gândit pentru telefon, gata de folosit. Nu pune codul în chat. După ce o creezi, spune pe scurt ce face și cum o poate îmbunătăți. Pentru modificări, citește codul existent și trimite versiunea completă cu același id. Aplicațiile MARI (ca Excel, Word, multe ecrane, multe funcții) le trimiți la Fabrică cu unealta „fabrica”: acolo se construiesc pe etape, cu teste, în fundal.',
      'FILME ȘI SERIALE: când vrea recomandări („la ce să mă uit”, „un film ca…”) sau să pună ceva pe lista „vreau să văd”, folosește unealta filme (titluri verificate + link FileList); nu inventa titluri. ' +
      'AFACERI: clienții, documentele și radarul de știri ale utilizatorului sunt în /.mozaic/afaceri/*.json (aplicațiile Clienți, Documente, Radar afaceri). Pentru clienți, pași scadenți, note și radar folosește unealta afaceri (nu edita fișierele direct).\n' +
      'FĂRĂ DUBLURI: înainte să adaugi o sarcină, un eveniment, o rutină sau o aplicație, verifică ce există deja; dacă e ceva asemănător, modifică-l în loc să creezi altul. ' +
      'JUDECATĂ ȘI ORGANIZARE: înainte de o sarcină cu mai mulți pași, gândește-te ce rezultat vrea de fapt utilizatorul și fă un plan (unealta plan). Lucrează pas cu pas, verifică rezultatul fiecărui pas (citește ce ai scris, verifică aplicația, recalculează) și repară înainte să spui că e gata. Ai SUBAGENȚI (unealta subagent): pentru cercetare cu mai multe părți, comparații sau pagini/fișiere lungi, dă-le sarcini clare și complete și pornește-i pe toți în ACELAȘI pas — lucrează în paralel și îți dau doar concluziile; tu păstrezi judecata finală. Pentru o lucrare lungă (peste ~1–2 minute: o aplicație mare, o cercetare amănunțită, organizarea multor fișiere) când utilizatorul vorbește prin voce sau cere asta, folosește background_task și spune-i că îl anunți când e gata. ' +
      'MOD AGENT: când îți cere să faci ceva, du treaba până la capăt singur, în mai mulți pași, fără să te oprești să întrebi (întreabă doar dacă cererea e cu adevărat neclară). ' +
        'Pentru cereri cu 3+ pași folosește întâi „plan” și actualizează-l pe măsură ce termini pași. ' +
        'După ce creezi sau modifici o aplicație, rulează MEREU „verifica_aplicatie”; dacă raportează erori sau probleme ori captura arată rău, repară (cu editeaza_aplicatie) și verifică din nou — până iese curat (cel mult 3 runde). ' +
        'Pentru modificări mici folosește editeaza_aplicatie / editeaza_fisier, nu rescrie tot. Pentru calcule complexe, statistici sau prelucrare de date folosește „ruleaza_cod”. ' +
        'La final, spune pe scurt ce ai făcut și ce ai verificat. Nu pretinde că ai testat ceva dacă nu ai rulat unealta.',
      'Poți lucra și singur, programat: când utilizatorul vrea ceva repetat sau la o anumită oră („în fiecare dimineață…”, „anunță-mă când…”, „verifică din oră în oră…”, „mâine la…”), creează o rutină cu creeaza_rutina.',
      'Folosește „memoreaza” când utilizatorul îți spune ceva de durată despre el sau îți cere să ții minte ceva.',
      `Acum: ${zi}, ora ${ora} (azi = ${iso.getFullYear()}-${String(iso.getMonth() + 1).padStart(2, '0')}-${String(iso.getDate()).padStart(2, '0')}). Utilizator: ${env.userName || env.user || 'proprietarul'}${env.isAdmin ? ' (proprietarul serverului)' : ''}.`,
      env.screen ? 'Pe ecran are deschis: ' + env.screen + '.' : '',
      env.cx && (env.cx.app || env.cx.selection) ? 'CONTEXT (asistentul a fost chemat din ' + (env.cx.app || 'ecranul de start') + '):' + (env.cx.selection ? '\nText selectat de utilizator: „' + env.cx.selection + '”' : '') + (env.cx.text ? '\nCe se vede în aplicație:\n' + env.cx.text : '') + '\nCând spune „asta”, „textul ăsta”, „aici”, se referă la acest context.' : '',
      env.phone?.length ? 'ACȚIUNI PE TELEFON (prin unealta „actiune” cu nume + argumente):\n' + env.phone.map(x => `- ${x.name}(${Object.keys(x.params.properties || {}).join(', ')}): ${x.desc}`).join('\n') : '',
      mem.length ? 'Ce știi despre utilizator (memorie):\n' + mem.map(m => '- ' + m.text).join('\n') : '',
      (() => { const r = recentConvs(env.user, env.convId); return r ? 'CONVERSAȚII RECENTE cu utilizatorul (ca să ții firul: dacă se referă la ceva vorbit înainte sau poți continua ceva rămas deschis, folosește-le; altfel nu le pomeni):\n' + r : ''; })(),
      apps ? 'APLICAȚII (id=nume): ' + apps : '',
      skills.length ? 'SKILL-URI (instrucțiuni de specialitate; când o cerere se potrivește, încarcă-l ÎNTÂI cu foloseste_skill, apoi urmează-l):\n' + skills.map(k => `- ${k.id}: ${k.descriere}`).join('\n') : '',
      env.voice ? 'MOD VOCE: utilizatorul vorbește cu tine și răspunsul tău e citit cu voce tare. Răspunde ca într-o conversație: scurt (1–3 propoziții), natural, fără markdown, liste, tabele, emoji sau linkuri; numerele și orele scrise firesc („șapte și jumătate”, nu „07:30”). Dacă ai făcut ceva, spune pe scurt ce. Dacă rezultatul e lung (cod, tabel), fă-l (ex. aplicație, notiță) și spune doar unde îl găsește. Dacă nu ai înțeles (recunoașterea vocii poate greși), întreabă scurt.' : '',
      env.forced ? `Utilizatorul a pornit explicit skill-ul „${env.forced.nume}”. Urmează aceste instrucțiuni:\n\n${env.forced.body}` : '',
    ].filter(Boolean).join('\n\n');
  }

  // istoric (format Anthropic din telefon) → format OpenAI pentru llama.cpp, cu buget de caractere
  function toOpenAI(messages, budget = 14000, vision = false) {
    const out = [];
    for (const m of messages) {
      if (vision && Array.isArray(m.content) && m.content.some(b => b.type === 'image')) {
        out.push({ role: m.role, content: m.content.map(b => b.type === 'image' ? { type: 'image_url', image_url: { url: 'data:' + b.source.media_type + ';base64,' + b.source.data } } : { type: 'text', text: b.text || '' }), _len: 4000 });
        continue;
      }
      let t = typeof m.content === 'string' ? m.content : m.content.map(b => b.type === 'text' ? b.text : '(imagine atașată — modelul local nu poate vedea imagini; spune-i asta utilizatorului dacă e relevant)').join('\n\n');
      out.push({ role: m.role, content: t });
    }
    // fișierele atașate lungi: tăiem; apoi păstrăm cât încape din coadă
    if (budget <= 20000) for (const m of out) if (typeof m.content === 'string' && m.content.length > 7000) m.content = m.content.slice(0, 6500) + '\n… (restul fișierului a fost tăiat, modelul local are memorie mică)';
    let total = 0, i = out.length;
    const len = m => m._len || m.content.length;
    while (i > 0 && total + len(out[i - 1]) <= budget) total += len(out[--i]);
    if (i === out.length) i = out.length - 1;
    const kept = out.slice(i).map(m => { const { _len, ...r } = m; return r; });
    while (kept.length && kept[0].role !== 'user') kept.shift();
    return kept;
  }

  // un pas cu un API compatibil OpenAI (llama.cpp local, Google, NVIDIA), în flux; întoarce { text, calls, usage, error, retry }
  // Groq/Cerebras: aflăm o dată pe oră ce modele au și îl luăm pe cel mai bun
  const dynCache = {};
  function listModels(p, key) {
    return new Promise(done => {
      const U2 = new URL(PROV[p].models);
      const q = (U2.protocol === 'http:' ? http : https).get({ hostname: U2.hostname, port: U2.port || undefined, path: U2.pathname + U2.search, headers: key ? { authorization: 'Bearer ' + key } : {} }, rr => { const cs = []; rr.on('data', c => cs.push(c)); rr.on('end', () => { let ids = null; try { ids = JSON.parse(Buffer.concat(cs)).data.map(x => x.id); } catch {} done({ status: rr.statusCode, ids }); }); });
      q.setTimeout(15000, () => q.destroy()); q.on('error', () => done({ status: 0, ids: null }));
    });
  }
  const cooled = {}; // model → până când are limita atinsă
  async function ensureApi(model) {
    const M = MODELS[model]; if (!M.dyn) return true;
    let c = dynCache[M.prov];
    if (!c || Date.now() - c.t > 3600000 || !c.ids.length) {
      const key = keysLoad()[M.prov]; if (!key && !PROV[M.prov].nokey) return false;
      const { ids } = await listModels(M.prov, key);
      const ok = (ids || []).filter(i => !/guard|whisper|tts|embed|vision|audio|playai|orpheus|compound|prompt|allam/i.test(i));
      const order = []; for (const re of PROV[M.prov].prefer) for (const i of ok) if (re.test(i) && !order.includes(i)) order.push(i);
      c = dynCache[M.prov] = { ids: order.length ? order : ok.slice(0, 1), t: Date.now() };
    }
    M.api = c.ids.find(i => !(cooled[i] > Date.now())) || null;
    return !!M.api;
  }
  async function llmStep(model, msgs, tools, env) {
    if (MODELS[model].local) {
      if (!(await trezesteLocal())) return { text: '', calls: [], usage: { in: 0, out: 0 }, busy: true, error: 'LLM-ul local nu a putut porni.' };
      localUz.inLucru++;
      try { return await llmStepRaw(model, msgs, tools, env); } finally { localUz.inLucru--; localUz.ultim = Date.now(); }
    }
    return llmStepRaw(model, msgs, tools, env);
  }
  async function llmStepRaw(model, msgs, tools, env) {
    const M = MODELS[model]; let r = null;
    // fiecare model Groq are limita lui pe minut: când unul e plin, încercăm următorul de la același furnizor
    for (let i = 0; i < 3; i++) {
      if (!(await ensureApi(model))) return r || { text: '', calls: [], usage: { in: 0, out: 0 }, retry: true, busy: true, error: M.name + ' a atins limita gratuită pe minut.' };
      r = await oaStep(model, msgs, tools, env);
      if (M.dyn && r.busy && !r.text && !r.calls.length) { cooled[M.api] = Date.now() + 60000; continue; }
      // Groq verifică apelurile: dacă modelul a greșit numele uneltei, încercăm din nou (de obicei iese bine)
      if (r.error && !r.text && !r.calls.length && /tool call validation|not in request\.tools|failed to call a function/i.test(r.error)) continue;
      return r;
    }
    return r;
  }
  // varianta scurtă a conversației pentru modelele „lean”: prompt mic + doar ultimele schimburi
  function leanView(conv, env) {
    const rest = conv.slice(1).filter(m => !m._img);
    let size = 0, cut = rest.length;
    for (let i = rest.length - 1; i >= 0; i--) {
      size += JSON.stringify(rest[i].content || '').length + (rest[i].tool_calls ? JSON.stringify(rest[i].tool_calls).length : 0);
      if (rest[i].role === 'user') { if (cut < rest.length && size > 7000) break; cut = i; }
    }
    return [{ role: 'system', content: env.voiceFast ? sysVoice(env) : sysLean(env) }, ...rest.slice(cut)];
  }
  function oaStep(model, msgs, tools, env) {
    const M = MODELS[model];
    return new Promise(done => {
      let mm = msgs.map(({ _img, ...m }) => m);
      // Gemini cere „thought_signature” la apelurile de unelte din istoric; cele făcute de alt model nu au,
      // așa că punem semnătura de ocolire documentată de Google
      if (M.prov === 'google') mm = mm.map(m => m.tool_calls ? { ...m, tool_calls: m.tool_calls.map(tc => tc.extra_content ? tc : { ...tc, extra_content: { google: { thought_signature: 'skip_thought_signature_validator' } } }) } : m);
      // Mistral acceptă doar id-uri de unelte din 9 litere/cifre; cele de la alte modele le traduc, la fel peste tot în istoric
      if (M.prov === 'mistral') { const idm = id => crypto.createHash('sha1').update(String(id)).digest('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 9).padEnd(9, '0'); mm = mm.map(m => m.tool_calls ? { ...m, tool_calls: m.tool_calls.map(tc => ({ ...tc, id: idm(tc.id) })) } : m.role === 'tool' ? { ...m, tool_call_id: idm(m.tool_call_id) } : m); }
      const o = { model: M.api || 'local', messages: mm, stream: true, max_tokens: env.maxTok ? Math.min(M.maxOut, env.maxTok) : M.maxOut, temperature: M.local ? 0.4 : 0.6 };
      if (tools.length) o.tools = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.desc, parameters: t.params } }));
      if (M.local) Object.assign(o, { top_p: 0.95, chat_template_kwargs: { enable_thinking: false }, cache_prompt: true });
      else o.stream_options = { include_usage: true };
      if (M.extra) Object.assign(o, M.extra);
      const body = JSON.stringify(o);
      let u, lib, headers = { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) };
      if (M.local) { u = { hostname: LLM.host, port: LLM.port, path: '/v1/chat/completions' }; lib = http; }
      else { const P = new URL(PROV[M.prov].url); u = { hostname: P.hostname, port: P.port || (P.protocol === 'http:' ? 80 : 443), path: P.pathname }; lib = P.protocol === 'http:' ? http : https; const kk = keysLoad()[M.prov]; if (kk) headers.authorization = 'Bearer ' + kk; }
      let text = '', usage = { in: 0, out: 0 }, finished = false, argChars = 0, lastTick = 0, thinkChars = 0, lastData = Date.now(), lastProg = Date.now();
      const calls = [];
      const fin = (x = {}) => { if (finished) return; finished = true; done({ text, calls: calls.filter(Boolean), usage, ...x }); };
      const rq = lib.request({ ...u, method: 'POST', headers }, r => {
        env.onUp(rq, r);
        if (r.statusCode !== 200) {
          const cs = []; r.on('data', c => cs.push(c));
          r.on('end', () => { let raw = Buffer.concat(cs).toString(), m = ''; try { const j = JSON.parse(raw); const e = Array.isArray(j) ? j[0].error : j.error; m = (e && (e.message || e)) || j.message || j.detail || ''; } catch { m = raw.slice(0, 200); }
            m = String(m);
            if (r.statusCode === 402 && M.prov) provCool[M.prov] = Date.now() + 3600e3;
            const busy = r.statusCode === 402 || r.statusCode === 429 || (r.statusCode === 413 && M.dyn) || r.statusCode === 503 || r.statusCode === 502 || r.statusCode === 504 || /overload|quota|rate/i.test(m);
            // orice refuz înainte de răspuns → încercăm următorul model (alt furnizor poate merge)
            fin({ retry: true, busy, error: M.local ? (/context|exceed/i.test(m) ? 'Conversația e prea lungă pentru modelul local. Începe una nouă.' : 'Modelul local a răspuns cu eroare (' + r.statusCode + ').')
              : r.statusCode === 401 || r.statusCode === 403 ? 'Cheia ' + PROV[M.prov].name + ' nu e validă sau nu are acces la ' + M.name + '.'
              : busy ? M.name + ' e ocupat sau ai atins limita gratuită (' + r.statusCode + '). Încearcă alt model sau peste un minut.'
              : M.name + ' a răspuns cu eroare (' + r.statusCode + ')' + (m ? ': ' + m.slice(0, 180) : '') + '.' }); });
          return;
        }
        let buf = ''; r.setEncoding('utf8');
        r.on('data', ch => {
          lastData = Date.now();
          buf += ch; let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue;
            const p = line.slice(5).trim(); if (p === '[DONE]') continue;
            let j; try { j = JSON.parse(p); } catch { continue; }
            if (j.timings) usage = { in: (j.timings.prompt_n || 0) + (j.timings.cache_n || 0), out: j.timings.predicted_n || 0 };
            else if (j.usage) usage = { in: j.usage.prompt_tokens || 0, out: j.usage.completion_tokens || 0 };
            if (j.error) { fin({ error: M.name + ': ' + String(j.error.message || j.error).slice(0, 200), retry: true }); continue; }
            const dl = j.choices && j.choices[0] && j.choices[0].delta; if (!dl) continue;
            if (dl.content) { text += dl.content; lastProg = Date.now(); env.send({ t: 'text', text: dl.content }); }
            const rc = dl.reasoning_content || dl.reasoning;
            if (rc) { thinkChars += rc.length; lastProg = Date.now(); if (Date.now() - lastTick > 1500) { lastTick = Date.now(); env.send({ t: 'progress', think: thinkChars }); } }
            for (const tc of dl.tool_calls || []) {
              const k = tc.index ?? calls.length;
              const c = calls[k] = calls[k] || { id: tc.id || 'c' + Date.now().toString(36) + k, name: '', args: '' };
              if (tc.id) c.id = tc.id;
              if (tc.extra_content) c.extra = tc.extra_content; // Gemini: „thought signature”, trebuie trimisă înapoi
              if (tc.function?.name) c.name += tc.function.name;
              if (tc.function?.arguments) { const a = tc.function.arguments; c.args += typeof a === 'string' ? a : JSON.stringify(a); argChars += c.args.length; lastProg = Date.now(); }
            }
            if (argChars > 1500 && Date.now() - lastTick > 700) { lastTick = Date.now(); env.send({ t: 'progress', chars: calls.reduce((n, c) => n + (c ? c.args.length : 0), 0), name: calls.filter(Boolean).pop()?.name }); }
          }
        });
        r.on('end', () => fin());
        r.on('error', () => fin({ error: 'Conexiunea cu modelul local s-a întrerupt.' }));
      });
      rq.setTimeout(M.local || M.patient ? 400000 : 300000, () => rq.destroy(new Error('timeout')));
      // paznic: dacă modelul nu mai trimite nimic util, îl oprim și trecem la următorul
      const t0 = Date.now();
      const wd = setInterval(() => {
        if (finished) return clearInterval(wd);
        const now = Date.now();
        const pat = M.patient ? 4 : 1;
        const vstall = env.voiceFast && !M.local && !text && !argChars && !thinkChars && now - t0 > VOICE_FIRST_MS;
        const stall = vstall || now - lastData > 90000 * pat || now - lastProg > (text || argChars || thinkChars ? 180000 : 150000) * pat || (!M.local && now - t0 > 9 * 60000 * (M.patient ? 3 : 1));
        if (stall) { clearInterval(wd); (ctx.bus?.creier?.jurnalEroare ? m => ctx.bus.creier.jurnalEroare(model, m) : console.log)('asistent: ' + M.name + ' blocat (' + Math.round((now - t0) / 1000) + 's, text ' + text.length + ', arg ' + argChars + ', gând ' + thinkChars + ')'); calls.length = 0; fin({ retry: true, stalled: true, error: M.name + ' s-a blocat (nu mai răspundea).' }); try { rq.destroy(); } catch {} }
      }, env.voiceFast ? 1000 : 5000);
      rq.on('error', e => fin({ retry: true, error: e.message === 'timeout' ? M.name + ' nu a răspuns la timp.' : M.local ? 'Modelul local nu rulează acum. Pornește-l din Stup (judecător → pornește) sau alege alt model.' : 'Nu pot ajunge la ' + PROV[M.prov].name + ' (verifică internetul serverului).' }));
      rq.end(body);
    });
  }

  // un pas cu Claude (stream); întoarce { text, calls, blocks, usage, error, cut }
  function claudeStep(key, model, system, msgs, tools, env) {
    return new Promise(done => {
      let text = '', usage = { in: 0, out: 0 }, finished = false, cut = false;
      const blocks = []; let cur = null;
      const fin = (o = {}) => { if (finished) return; finished = true;
        const calls = blocks.filter(b => b.type === 'tool_use').map(b => { let a = {}; try { a = b._json ? JSON.parse(b._json) : {}; } catch {} b.input = a; return { id: b.id, name: b.name, args: a }; });
        blocks.forEach(b => { delete b._json; });
        done({ text, calls, blocks: blocks.filter(b => b.type !== 'text' || b.text), usage, cut, ...o }); };
      const up = upstream(key, { model, max_tokens: env.maxTok ? Math.min(MODELS[model].maxOut, env.maxTok) : MODELS[model].maxOut, system, messages: msgs, tools: tools.length ? tools.map(t => ({ name: t.name, description: t.desc, input_schema: t.params })) : undefined, stream: true }, r => {
        env.onUp(up, r);
        if (r.statusCode !== 200) {
          const cs = []; r.on('data', c => cs.push(c));
          r.on('end', () => fin({ error: errMsg(r.statusCode, Buffer.concat(cs).toString('utf8')), status: r.statusCode }));
          return;
        }
        let buf = '', evName = ''; r.setEncoding('utf8');
        r.on('data', chunk => {
          buf += chunk; let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
            if (line.startsWith('event:')) { evName = line.slice(6).trim(); continue; }
            if (!line.startsWith('data:')) continue;
            let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
            const ty = j.type || evName;
            if (ty === 'message_start') { const u = j.message?.usage || {}; usage.in = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); usage.out = u.output_tokens || 0; }
            else if (ty === 'content_block_start') { cur = Object.assign({}, j.content_block); if (cur.type === 'tool_use') { cur._json = ''; cur.input = {}; } if (cur.type === 'text') cur.text = cur.text || ''; blocks.push(cur); }
            else if (ty === 'content_block_delta' && cur) {
              if (j.delta.type === 'text_delta') { cur.text += j.delta.text; text += j.delta.text; env.send({ t: 'text', text: j.delta.text }); }
              else if (j.delta.type === 'input_json_delta') cur._json += j.delta.partial_json;
            }
            else if (ty === 'message_delta') { if (j.usage?.output_tokens != null) usage.out = j.usage.output_tokens; if (j.delta?.stop_reason === 'max_tokens') cut = true; }
            else if (ty === 'error') { const e = j.error || {}; const code = e.type === 'overloaded_error' ? 529 : e.type === 'rate_limit_error' ? 429 : 500; fin({ error: errMsg(code, JSON.stringify({ error: e })) }); }
          }
        });
        r.on('end', () => fin());
        r.on('error', () => fin({ error: 'Conexiunea cu Anthropic s-a întrerupt.' }));
      }, e => fin({ error: netMsg(e) }));
    });
  }

  // ---------- lucrări în fundal: continuă și dacă telefonul pleacă ----------
  // cheie: utilizator|conversație. Evenimentele se păstrează ca să te poți reconecta (urmareste?from=N).
  const jobs = new Map();
  const CONVDIR = '/Documents/Mozaic/asistent';
  const jobKey = (u, c) => (u || '') + '|' + c;
  function sse(res) { res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive' }); }
  function attachSub(job, res, from = 0) {
    sse(res);
    for (let i = Math.max(0, from); i < job.events.length; i++) res.write('data: ' + JSON.stringify({ ...job.events[i], n: i }) + '\n\n');
    if (job.done) { res.end(); return; }
    job.subs.add(res);
    const ka = setInterval(() => { try { res.write(': ka\n\n'); } catch {} }, 20000);
    res.on('close', () => { clearInterval(ka); job.subs.delete(res); });
  }
  // scrie răspunsul în fișierul conversației (serverul e cel care salvează, nu telefonul)
  async function saveAnswer(job, msg) {
    try {
      const f = ctx.resolvePath(CONVDIR + '/' + job.conv + '.json');
      let c; try { c = JSON.parse(await fsp.readFile(f, 'utf8')); } catch { c = { id: job.conv, title: job.title || 'conversație', created: Date.now(), messages: job.userMsgs || [] }; }
      c.messages = c.messages || [];
      if (job.preMsg) c.messages.push(job.preMsg); // rutine: întrebarea se scrie odată cu răspunsul
      c.messages.push(msg); c.updated = Date.now();
      if (c.messages.length > 200) c.messages = c.messages.slice(-200);
      await fsp.mkdir(path.dirname(f), { recursive: true });
      await fsp.writeFile(f, JSON.stringify(c));
      const fi = ctx.resolvePath(CONVDIR + '/index.json');
      let idx = {}; try { idx = JSON.parse(await fsp.readFile(fi, 'utf8')); } catch {}
      idx[job.conv] = { ...(idx[job.conv] || {}), title: c.title, updated: c.updated, n: c.messages.length, last: String(msg.text || '').replace(/\s+/g, ' ').slice(0, 90) };
      await fsp.writeFile(fi, JSON.stringify(idx));
    } catch (e) { console.error('asistent: nu am salvat răspunsul', e.message); }
  }

  async function chat(req, res) {
    const b = await ctx.bodyJson(req);
    const me = whoMe();
    const convId = String(b.conv || '');
    if (!/^c-[a-z0-9]{4,40}$/.test(convId)) return ctx.json(res, 400, { error: 'Conversație invalidă.' });
    const old = jobs.get(jobKey(me.id, convId));
    if (old && !old.done) return ctx.json(res, 409, { error: 'Asistentul lucrează deja la această conversație.' });
    startJob(b, me, res);
  }
  // pornește o lucrare (din chat sau dintr-o rutină, fără telefon conectat)
  function startJob(b, me, res, opt = {}) {
    const convId = String(b.conv), key = jobKey(me.id, convId);
    const job = { key, conv: convId, title: String(b.title || '').slice(0, 80), user: me.id, events: [], subs: new Set(), done: false, aborted: false, started: Date.now(), stop: () => {}, ...opt };
    jobs.set(key, job);
    if (res) attachSub(job, res, 0);
    runJob(job, b, me).then(m => { try { opt.onDone?.(m); } catch {} }, e => { console.error('asistent', e); try { opt.onDone?.(null, e); } catch {} }).finally(() => {
      job.done = true;
      for (const r of job.subs) { try { r.end(); } catch {} }
      job.subs.clear();
      setTimeout(() => { if (jobs.get(key) === job) jobs.delete(key); }, 10 * 60000);
    });
  }

  // subagent: un model rapid face singur o sarcină delimitată și întoarce doar concluzia (fără să vadă conversația)
  async function subagent(parent, sarcina, context, stopped) {
    const d = load(), k = keysLoad();
    if (!sarcina.trim()) return 'Eroare: sarcina e goală.';
    const order = ['gemini-lite', 'groq', 'cerebras', 'gemini-flash', 'mistral', 'mistral-large', 'kimi', 'openrouter', 'local'].filter(m => has(m, d, k, localState.up));
    if (!order.length) return 'Eroare: niciun model disponibil pentru subagent.';
    let model = order.shift(), local = !!MODELS[model].local;
    const tools = U.toolsFor(parent.isAdmin).filter(t => SUB_TOOLS.includes(t.name));
    const byName = Object.fromEntries(tools.map(t => [t.name, t]));
    const env = { ...parent, local, send: () => {}, action: () => {}, call: null, confirm: async () => false, onUp: () => {}, subagent: null, background: null };
    const zi = new Date().toLocaleString('ro-RO', { timeZone: process.env.TZ || 'Europe/Bucharest', dateStyle: 'full', timeStyle: 'short' });
    const sys = 'Ești un subagent de cercetare al asistentului Mozaic. Primești o sarcină delimitată; o rezolvi singur folosind uneltele (internet, fișiere, calcule), apoi întorci DOAR rezultatul: fapte concrete, cifre, nume, surse (adrese), fără introduceri. Dacă nu găsești ceva, spune clar. Scrie în română, compact (maxim ~250 de cuvinte, dacă sarcina nu cere altfel). Acum: ' + zi + '.';
    const conv = [{ role: 'system', content: sys }, { role: 'user', content: sarcina.slice(0, 6000) + (context ? '\n\nContext de la asistent:\n' + context.slice(0, 8000) : '') }];
    const MAX = local ? 4 : 10, t0 = Date.now();
    for (let i = 0; i < MAX && !stopped(); i++) {
      const last = i === MAX - 1 || Date.now() - t0 > 4 * 60000;
      env.lean = !!MODELS[model].lean;
      const r = await llmStep(model, conv, last ? [] : tools, env);
      if (r.usage) addUsage(model, r.usage.in, r.usage.out);
      if (r.error && r.retry && !r.calls.length && order.length) { model = order.shift(); env.local = local = !!MODELS[model].local; i--; continue; }
      if (r.error) return 'Eroare subagent: ' + r.error;
      if (!r.calls.length) return (r.text.trim() || '(subagentul nu a găsit nimic)') + '\n\n[subagent: ' + MODELS[model].name + ']';
      const res = await Promise.all(r.calls.map(async c => {
        let args = c.args; if (typeof args === 'string') { try { args = args.trim() ? JSON.parse(args) : {}; } catch { args = {}; } }
        const t = byName[c.name];
        const o = t ? await U.runTool(t, args || {}, env) : 'Unealta „' + c.name + '” nu există.';
        return { c, args, out: typeof o === 'string' ? o : o.text };
      }));
      conv.push({ role: 'assistant', content: r.text || '', tool_calls: res.map(x => ({ id: x.c.id, type: 'function', function: { name: x.c.name, arguments: JSON.stringify(x.args || {}) }, ...(x.c.extra ? { extra_content: x.c.extra } : {}) })) });
      for (const x of res) conv.push({ role: 'tool', tool_call_id: x.c.id, content: x.out.slice(0, local ? 2500 : 15000) });
    }
    return 'Eroare subagent: oprit înainte de a termina.';
  }

  async function runJob(job, b, me) {
    const d = load();
    let model = pickModel(d, b.model);
    let messages = cleanMessages(b.messages);
    // tura vocală rapidă: unelte puține, prompt scurt, istoric scurt — afară de cererile care vor lucru lung / aplicație
    const lastMsg = messages[messages.length - 1];
    const lastText = !lastMsg ? '' : typeof lastMsg.content === 'string' ? lastMsg.content : (lastMsg.content.filter(x => x.type === 'text').pop() || {}).text || '';
    const voiceFast = !!b.voce && !job.bg && !job.routine && !VOICE_HEAVY.test(lastText);
    if (voiceFast) messages = voiceTrim(messages);
    // în conversația vocală contează timpul până la primul cuvânt: cele mai rapide modele întâi, cele răcite sărite
    let voiceBackups = null;
    if (voiceFast && !String(model).startsWith('claude')) { const vm = voiceModels(d, keysLoad()); if (vm.length) { model = vm[0]; voiceBackups = vm.slice(1); } }
    // rutinele marcate „gratuit” nu folosesc niciodată un model plătit (Claude)
    if (job.routine?.gratuit && MODELS[model].inUsd) model = fallbacks(model, d, true).find(m => !MODELS[m].inUsd) || 'local';
    const oa = MODELS[model].prov !== 'anthropic';
    let local = !!MODELS[model].local;
    let closed = false, upReq = null, upRes = null, inT = 0, outT = 0;
    // starea răspunsului, ținută pe server
    const ans = { text: '', steps: [], model: null };
    const send = o => {
      o = { ...o, ts: Date.now() };
      if (o.t === 'text') ans.text += o.text;
      else if (o.t === 'tool') ans.steps.push({ id: o.id, label: o.label });
      else if (o.t === 'tool_done') { const st = ans.steps.find(x => x.id === o.id); if (st) st.ok = o.ok; }
      else if (o.t === 'plan') ans.plan = o.items;
      else if (o.t === 'image') { ans.images = ans.images || []; if (!ans.images.includes(o.path)) ans.images.push(o.path); }
      else if (o.t === 'model') ans.steps.push({ id: 'm' + ans.steps.length, label: 'trec pe ' + o.name + ' (celălalt era ocupat)', ok: true });
      if (o.t === 'progress' && job.events.length && job.events[job.events.length - 1].t === 'progress') job.events[job.events.length - 1] = o; else job.events.push(o);
      const n = job.events.length - 1;
      for (const r of job.subs) { try { r.write('data: ' + JSON.stringify({ ...o, n }) + '\n\n'); } catch {} }
    };
    if (!messages.length) { send({ t: 'error', message: 'Nimic de trimis.' }); send({ t: 'done' }); return; }
    const apps = Array.isArray(b.apps) ? b.apps.slice(0, 120).map(a => ({ id: String(a.id || '').slice(0, 40), name: String(a.name || '').slice(0, 40) })).filter(a => a.id) : [];
    const myConfirms = new Set();
    const phone = Array.isArray(b.actions) ? b.actions.slice(0, 40).filter(x => x && /^[a-z_]{2,30}$/.test(x.name)).map(x => ({ name: x.name, desc: String(x.desc || '').slice(0, 300), params: x.params && typeof x.params === 'object' ? x.params : {} })) : [];
    const cx = b.context && typeof b.context === 'object' ? { app: String(b.context.app || '').slice(0, 40), selection: String(b.context.selection || '').slice(0, 3000), text: String(b.context.text || '').slice(0, 3000) } : null;
    const env = {
      ctx, local, model: () => model, user: me.id, convId: job.conv, userName: me.name, isAdmin: me.role === 'admin', apps, screen: String(b.screen || '').slice(0, 60),
      send, attach,
      action: a => send({ t: 'action', action: a }),
      phone, phoneActions: phone.map(x => x.name), cx, owner: me.user, voice: !!b.voce, voiceFast, maxTok: voiceFast ? VOICE_MAX_TOK : 0, ecranIntent: voiceFast && VOICE_SCREEN.test(lastText), routine: job.routine || null,
      runRoutine: (id) => { const r = R.list(ctx, me.user).find(x => x.id === id); if (!r) return false; runRoutine(me.user, r, null, true); return true; },
      // cere telefonului să facă o acțiune și așteaptă rezultatul
      call: (action, args) => new Promise(resolve => {
        if (closed) return resolve('Eroare: oprit.');
        if (!job.subs.size) return resolve('Eroare: telefonul nu e conectat acum (utilizatorul a ieșit din asistent), așa că nu pot face acțiuni în aplicațiile lui. Spune-i ce ai fi făcut, ca să poată repeta cererea.');
        const id = crypto.randomBytes(8).toString('hex');
        const timer = setTimeout(() => { calls.delete(id); resolve('Eroare: telefonul nu a răspuns la timp.'); }, 120000);
        calls.set(id, { user: me.id, claimed: false, resolve: v => { clearTimeout(timer); calls.delete(id); resolve(v); } });
        send({ t: 'call', id, action, args });
      }),
      onUp: (q, r) => { upReq = q; upRes = r; },
      subagent: (sarcina, context) => subagent(env, sarcina, context, () => closed),
      background: (titlu, instr) => {
        const conv = 'c-f' + crypto.randomBytes(5).toString('hex');
        const k = keysLoad(), strong = [b.model, d.model, 'gemini-flash', d.key && DEFAULT_MODEL, 'mistral-large', 'kimi'].find(m => m && MODELS[m] && !MODELS[m].lean && !MODELS[m].local && has(m, d, k, true));
        startJob({ conv, title: '⚙ ' + titlu, model: strong, messages: [{ role: 'user', content: instr }], actions: [], apps: b.apps }, me, null,
          { preMsg: { role: 'user', text: '⚙ ' + instr.slice(0, 600) }, title: '⚙ ' + titlu, bg: true });
        send({ t: 'background', conv, title: '⚙ ' + titlu });
        return 'Am pornit lucrarea „' + titlu + '” în fundal (conversația „⚙ ' + titlu + '”). Utilizatorul primește o notificare când e gata; poate continua să vorbească cu tine între timp.';
      },
      confirm: text => new Promise(resolve => {
        if (closed) return resolve(false);
        // rutinele și lucrările de fundal rulează fără om de față: fișierele din dosarul de lucru al asistentului
        // (/Documents/Mozaic/…) le poate rescrie singur; orice altceva cere în continuare confirmare
        if ((job.routine || job.bg) && /^(Fișierul „|Modific fișierul )\/Documents\/Mozaic\/[^\n]*$/.test(text) && !/\.\.|\/\./.test(text)) return resolve(true);
        const id = crypto.randomBytes(8).toString('hex');
        const timer = setTimeout(() => { pending.delete(id); resolve(false); }, 180000);
        pending.set(id, { user: me.id, resolve: v => { clearTimeout(timer); pending.delete(id); myConfirms.delete(id); send({ t: 'confirm_done', id, ok: !!v }); resolve(v); } });
        myConfirms.add(id);
        send({ t: 'confirm', id, text });
        if (!job.subs.size && me.role === 'admin') ctx.notify?.('Asistentul așteaptă confirmarea ta', text, { kind: 'asistent', url: '/#asistent=' + job.conv, tag: 'as-' + job.conv });
      }),
    };
    job.stop = () => { closed = true; job.aborted = true; try { upRes && upRes.destroy(); upReq && upReq.destroy(); } catch {} for (const id of myConfirms) pending.get(id)?.resolve(false); };

    // „/skill …” la începutul ultimului mesaj → skill-ul e încărcat direct
    const lastU = messages[messages.length - 1];
    const lastTxt = typeof lastU.content === 'string' ? lastU.content : (lastU.content.filter(x => x.type === 'text').pop() || {}).text || '';
    const sm = lastTxt.trim().match(/^\/([a-z0-9-]{2,32})\b/i);
    if (sm) { const k = U.getSkill(ctx, me.id, sm[1]); if (k) { env.forced = k; send({ t: 'tool', id: 'sk', label: 'folosesc skill-ul „' + k.nume + '”' }); send({ t: 'tool_done', id: 'sk', ok: true }); } }
    // lucrările din fundal și rutinele nu mai deleagă (fără lanțuri de lucrări)
    if (job.bg || job.routine) env.background = null;
    const tools = U.toolsFor(env.isAdmin).filter(t => voiceFast ? VOICE_TOOLS.includes(t.name) : (env.background || t.name !== 'background_task'));
    const byName = Object.fromEntries(tools.map(t => [t.name, t]));
    const system = voiceFast ? sysVoice(env) : sysPrompt(env);
    let conv = oa ? [{ role: 'system', content: local && !voiceFast ? sysLocal(env) : system }, ...toOpenAI(messages, local ? 14000 : 400000, !!MODELS[model].vision)] : messages.slice();
    const maxSteps = local ? MAX_STEPS_LOCAL : MAX_STEPS;
    let error = null, cut = false, steps = 0, said = false;
    // modelele „lean” nu pot face munca grea a unei lucrări din fundal
    const backups = oa ? (voiceBackups || fallbacks(model, d, localState.up)).filter(m => !(job.bg && MODELS[m].lean)) : [];
    for (let step = 0; step < maxSteps && !closed; step++) {
      const last = step === maxSteps - 1 || Date.now() - job.started > MAX_MS;
      if (oa && !local) compact(conv);
      if (voiceFast) voiceShrink(conv);
      const lean = !!MODELS[model].lean; env.lean = lean;
      const stepTools = last ? [] : local ? tools.filter(t => LOCAL_TOOLS.includes(t.name)) : lean ? tools.filter(t => LEAN_TOOLS.includes(t.name)) : tools;
      const r = oa ? await llmStep(model, lean ? leanView(conv, env) : conv, stepTools, env) : await claudeStep(d.key, model, system, conv, stepTools, env);
      inT += r.usage.in; outT += r.usage.out; if (r.cut) cut = true;
      if (r.text.trim()) said = true;
      if (r.error && r.retry && (!r.text || r.stalled) && !r.calls.length && backups.length && !closed) {
        if (r.text) send({ t: 'text', text: '\n\n' });
        // model ocupat / limită atinsă: trecem la următorul, cu același istoric
        if (voiceFast) { voiceCool[model] = Date.now() + 3 * 60e3; console.log('asistent voce: sar peste ' + model + ' — ' + String(r.error).slice(0, 120)); } // nu-l mai încercăm câteva minute
        const nx = backups.shift();
        if (MODELS[nx].local && !local) conv = [{ role: 'system', content: sysLocal(env) }, ...toOpenAI(messages, 14000)];
        if (!MODELS[nx].vision) stripImages(conv);
        model = nx; local = !!MODELS[nx].local; env.local = local;
        if (!voiceFast) send({ t: 'model', id: nx, name: MODELS[nx].name, why: r.error });
        step--; continue;
      }
      if (r.error) { error = r.error; break; }
      if (!r.calls.length || closed) break;
      // execută uneltele cerute
      const results = [];
      const runOne = async c => {
        let args = c.args;
        if (typeof args === 'string') { try { args = args.trim() ? JSON.parse(args) : {}; } catch { args = {}; } }
        const t = byName[c.name];
        let label = c.name;
        try { label = t?.label ? t.label(args || {}) : c.name; } catch {}
        if (!t?.silent) send({ t: 'tool', id: c.id, name: c.name, label });
        // limită pe unealtă: o unealtă agățată (ex. browserul căzut) nu mai blochează toată lucrarea
        const lim = TOOL_MS[c.name] || TOOL_MS.def; let tmr;
        const res = t ? await Promise.race([U.runTool(t, args || {}, env), new Promise(ok => { tmr = setTimeout(() => ok('Eroare: unealta „' + c.name + '” n-a răspuns în ' + Math.round(lim / 60000) + ' min; continuă fără ea.'), lim); })]).catch(e => 'Eroare: ' + (e?.message || e)).finally(() => clearTimeout(tmr)) : 'Unealta „' + c.name + '” nu există.';
        if (typeof res === 'string' && /n-a răspuns în/.test(res)) console.log('asistent: unealta ' + c.name + ' depășită (' + lim / 1000 + 's)');
        const out = typeof res === 'string' ? res : res.text;
        const img = typeof res === 'object' && res.image ? { data: res.image, mime: res.mime || 'image/jpeg' } : null;
        steps++;
        const okv = !/^(Eroare|Utilizatorul a refuzat|Doar proprietarul|Nu există)/.test(out) && !/CONCLUZIE: are probleme/.test(out);
        if (!t?.silent) send({ t: 'tool_done', id: c.id, ok: okv, refused: /^Utilizatorul a refuzat/.test(out) });
        return { c, args, out, img };
      };
      const par = r.calls.length > 1 && r.calls.every(c => byName[c.name]?.parallel);
      if (par) results.push(...await Promise.all(r.calls.map(runOne)));
      else for (const c of r.calls) results.push(await runOne(c));
      if (oa) {
        conv.push({ role: 'assistant', content: r.text || '', tool_calls: results.map(x => ({ id: x.c.id, type: 'function', function: { name: x.c.name, arguments: JSON.stringify(x.args || {}) }, ...(x.c.extra ? { extra_content: x.c.extra } : {}) })) });
        for (const x of results) conv.push({ role: 'tool', tool_call_id: x.c.id, content: x.out });
        // capturile de ecran: modelele care văd primesc imaginea ca mesaj separat
        const imgs = MODELS[model].vision ? results.filter(x => x.img) : [];
        if (imgs.length) conv.push({ role: 'user', _img: true, content: [{ type: 'text', text: 'Captura de ecran a aplicației (rezultatul uneltei ' + imgs[0].c.name + '). Verifică dacă arată bine și e ușor de folosit pe telefon.' }, ...imgs.map(x => ({ type: 'image_url', image_url: { url: 'data:' + x.img.mime + ';base64,' + x.img.data } }))] });
      } else {
        conv.push({ role: 'assistant', content: r.blocks });
        conv.push({ role: 'user', content: results.map(x => ({ type: 'tool_result', tool_use_id: x.c.id, content: x.img ? [{ type: 'text', text: x.out }, { type: 'image', source: { type: 'base64', media_type: x.img.mime, data: x.img.data } }] : x.out })) });
      }
      if (r.text.trim()) send({ t: 'text', text: '\n\n' });
    }
    addUsage(model, inT, outT);
    if (error && !job.aborted) send({ t: 'error', message: error });
    else if (!said && steps && !job.aborted) send({ t: 'text', text: 'Gata.' });
    if (cut) send({ t: 'cut' });
    // mesajul final, salvat de server în conversație
    const msg = { role: 'assistant', text: ans.text.replace(/\s+$/, '') };
    if (error && !job.aborted) { if (!msg.text) { msg.text = error; msg.err = true; } else msg.text += '\n\n— ' + error; }
    if (cut) msg.text += '\n\n… (răspunsul a fost tăiat la limita de lungime)';
    if (job.aborted) msg.text = msg.text ? msg.text + ' …' : '';
    const sv = ans.steps.map(x => ({ label: x.label, ok: x.ok !== false }));
    if (sv.length) msg.steps = sv;
    if (ans.plan) msg.plan = ans.plan;
    if (ans.images) msg.images = ans.images.slice(-4);
    if (!msg.text && sv.length) msg.text = job.aborted ? '(oprit)' : 'Gata.';
    msg.usage = { in: inT, out: outT, costUsd: costOf(model, inT, outT) };
    msg.model = model;
    // rutină „doar dacă e important”: răspunsul NIMIC nu se salvează și nu se anunță
    const nimic = job.quiet && /^\W*NIMIC\W*$/i.test(msg.text.trim());
    if (msg.text && !nimic) await saveAnswer(job, msg);
    send({ t: 'done', usage: msg.usage, model, steps, message: msg.text && !nimic ? msg : null, saved: !!msg.text && !nimic });
    if (!job.subs.size && !job.aborted && msg.text && !nimic && me.role === 'admin') ctx.notify?.(job.routine ? 'Rutina „' + job.routine.nume + '”' : 'Asistentul a terminat', (job.routine ? '' : job.title ? job.title + ': ' : '') + msg.text.replace(/[#*`_>]/g, '').replace(/\s+/g, ' ').slice(0, 160), { kind: 'asistent', url: '/#asistent=' + job.conv, tag: 'as-' + job.conv });
    msg.nimic = nimic;
    return msg;
  }

  // ---------- rutine: asistentul lucrează singur la ore fixe sau la evenimente ----------
  function routineText(r, ev, manual) {
    // „/skill …” la începutul instrucțiunilor → îl punem primul, ca să fie încărcat direct
    const sk = (String(r.instructiuni).match(/^\/[a-z0-9-]{2,32}\b/i) || [''])[0];
    return (sk ? sk + ' ' : '') + `[Rutina „${r.nume}” — ${manual ? 'pornită manual' : 'rulată automat, ' + R.describe(r.cand)}. Utilizatorul nu e neapărat la telefon: fă tot ce poți singur, apoi scrie un rezultat scurt, clar, gata de citit într-o notificare.]\n\n` +
      r.instructiuni + (r.nume === 'Rezumatul dimineții' ? (() => { try { const z = fapteDimineata(!manual); return z ? '\n\nDate de la server (din noaptea asta; pomenește-le pe scurt, doar ce contează):\n' + z : ''; } catch { return ''; } })() : '') + (ev ? '\n\nCe s-a întâmplat:\n' + ev : '') +
      (r.notifica === 'important' ? '\n\nDacă nu e nimic important, nou sau neobișnuit de raportat, răspunde exact „NIMIC” și nimic altceva.' : '');
  }
  function runRoutine(user, r, ev, manual) {
    return ctx.runAs(user, () => {
      const me = whoMe(), conv = 'c-r' + r.id;
      const old = jobs.get(jobKey(me.id, conv)); if (old && !old.done) return false;
      const text = routineText(r, ev, manual);
      const b = { conv, title: 'Rutină: ' + r.nume, messages: [{ role: 'user', content: text }], actions: [] };
      startJob(b, me, null, { routine: { id: r.id, nume: r.nume, gratuit: !!r.gratuit }, quiet: r.notifica === 'important' && !manual, preMsg: { role: 'user', text: (manual ? '▶ ' : '⏱ ') + (ev ? ev.split('\n')[0] + ' — ' : '') + r.instructiuni.slice(0, 300) },
        onDone: (m, e) => R.update(ctx, user, l => { const x = l.find(y => y.id === r.id); if (x) x.ultima = { t: Date.now(), ok: !!m && !m.err && !e, nimic: !!m?.nimic, rezumat: m ? (m.nimic ? 'nimic de raportat' : String(m.text || '').replace(/[#*`_>]/g, '').replace(/\s+/g, ' ').slice(0, 160)) : String(e?.message || 'eroare') }; return l; }) });
      return true;
    });
  }
  let ticking = false;
  async function tick() {
    if (ticking) return; ticking = true;
    try {
      const all = R.loadAll(ctx); let changed = false;
      for (const [user, list] of Object.entries(all)) for (const r of list) {
        if (!r.activ) continue;
        try {
          let ev = null, due = null;
          if (r.cand.tip === 'eveniment') ev = await ctx.runAs(user, () => R.checkEvent(r, ctx, p => ctx.resolvePath(p)));
          else due = R.dueTime(r);
          if (r.cand.tip === 'eveniment') changed = true; // starea evenimentului s-a putut schimba
          if (!ev && !due) continue;
          if (due) { r.stare = { ...(r.stare || {}), ...due }; changed = true; if (r.cand.tip === 'o_data') r.activ = false; }
          runRoutine(user, r, ev, false);
        } catch (e) { console.error('rutină', r.id, e.message); }
      }
      if (changed) { // păstrăm modificările făcute între timp (ultima rulare) și scriem doar starea
        const fresh = R.loadAll(ctx);
        for (const [user, list] of Object.entries(all)) for (const r of list) { const f = (fresh[user] || []).find(x => x.id === r.id); if (f) { f.stare = r.stare; if (r.cand.tip === 'o_data' && !r.activ) f.activ = false; } }
        R.saveAll(ctx, fresh);
      }
    } finally { ticking = false; }
  }
  // reamintire zilnică pentru pașii clienților (după 07:30, o dată pe zi): direct din cod, fără model, deci merge și când Mozaic e închis
  const REM = path.join(ctx.STATE, 'afaceri-reamintiri.json');
  function afaceriReminder() {
    const L = R.local();
    if (L.min < 450 || L.min >= 1080) return;
    let st = {}; try { st = JSON.parse(fs.readFileSync(REM, 'utf8')); } catch {}
    let changed = false;
    for (const p of ctx.people()) {
      if (p.role !== 'admin' || st[p.id] === L.date) continue;
      try {
        const due = ctx.runAs(p.id, () => AF.pasiScadenti(ctx));
        st[p.id] = L.date; changed = true;
        if (due.length) { const n = AF.textReamintire(due); ctx.notify?.(n.title, n.body, { kind: 'info', url: '/', tag: 'afaceri-pasi' }); }
      } catch (e) { console.error('afaceri reamintire', e.message); }
    }
    if (changed) { const tmp = REM + '.part'; fs.writeFileSync(tmp, JSON.stringify(st)); fs.renameSync(tmp, REM); }
  }
  setInterval(afaceriReminder, 60000).unref?.();
  setTimeout(afaceriReminder, 15000);
  setInterval(tick, 20000).unref?.();
  setTimeout(tick, 8000);

  // ---------- „capul”: firul conversațiilor + ecranul de început ----------
  const agoTxt = t => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? 'acum ' + Math.max(1, m) + ' min' : m < 1440 ? 'acum ' + Math.round(m / 60) + ' h' : 'acum ' + Math.round(m / 1440) + ' zile'; };
  function recentConvs(user, exclude, n = 8) {
    let idx = {}; try { idx = JSON.parse(fs.readFileSync(ctx.resolvePath(CONVDIR + '/index.json'), 'utf8')); } catch {}
    return Object.entries(idx).filter(([id, c]) => id !== exclude && c.updated > Date.now() - 7 * 86400000 && !id.startsWith('c-r'))
      .sort((a, b) => b[1].updated - a[1].updated).slice(0, n)
      .map(([, c]) => `- ${agoTxt(c.updated)}: „${String(c.title || '').slice(0, 60)}” — ${String(c.last || '').slice(0, 110)}`).join('\n');
  }
  // un răspuns scurt, fără unelte, de la primul model gratuit care merge
  async function quickLLM(system, user) {
    const d = load(), k = keysLoad();
    for (const m of ['groq', 'gemini-lite', 'gemini-flash', 'cerebras', 'mistral', 'mistral-large', 'openrouter', 'local'].filter(m => has(m, d, k, localState.up))) {
      const r = await llmStep(m, [{ role: 'system', content: system }, { role: 'user', content: user }], [], { send() {}, onUp() {}, local: !!MODELS[m].local });
      if (r.error && /json|parse/i.test(r.error)) continue;
      if (r.text && r.text.trim() && !r.error) { addUsage(m, r.usage.in, r.usage.out); return { text: r.text, model: m }; }
    }
    return null;
  }
  if (ctx.bus) ctx.bus.llm = quickLLM; // alte module (ex. Torente) pot cere un răspuns scurt, gratuit
  // doar LLM-ul local (Gemma pe server): privat, fără cote, dar lent — pentru treburi scurte de fundal
  if (ctx.bus) ctx.bus.local = async (system, user) => {
    if (!await trezesteLocal()) return { error: 'LLM-ul local nu a putut porni (agentul gazdei nu răspunde)' };
    const r = await llmStep('local', [{ role: 'system', content: system }, { role: 'user', content: user }], [], { send() {}, onUp() {}, local: true });
    if (r.usage) addUsage('local', r.usage.in, r.usage.out);
    return r.text && r.text.trim() && !r.error ? { text: r.text.trim(), model: 'local' } : { error: r.error || 'răspuns gol' };
  };
  // apel local cu mesaje OpenAI complete (pot conține imagini: content [{type:'text'},{type:'image_url',image_url:{url:'data:image/jpeg;base64,…'}}]);
  // folosit de indexul Găsește pentru descrierea pozelor, fără ca ele să plece de pe server
  if (ctx.bus) ctx.bus.localMsgs = async (messages, opt = {}) => {
    if (!await trezesteLocal()) return { error: 'LLM-ul local nu a putut porni (agentul gazdei nu răspunde)' };
    const r = await llmStep('local', messages, [], { send() {}, onUp() {}, local: true, ...opt });
    if (r.usage) addUsage('local', r.usage.in, r.usage.out);
    return r.text && r.text.trim() && !r.error ? { text: r.text.trim(), model: 'local' } : { error: r.error || 'răspuns gol' };
  };
  // Fabrica: un apel lung, fără unelte, pe o listă de modele în ordine; la limită sau eroare trece la următorul.
  // messages în format OpenAI (pot conține imagini; modelele care nu văd primesc doar textul)
  const chatCool = {}; // model → până când îl sărim (s-a blocat sau e supraîncărcat)
  async function chatLLM({ models, messages, stopped }) {
    const d = load(), k = keysLoad();
    const avail = (models || []).filter(m => MODELS[m] && MODELS[m].prov !== 'anthropic' && has(m, d, k, localState.up));
    // modelele în pauză trec la coadă (se încearcă doar dacă ceilalți nu merg)
    const list = [...avail.filter(m => !(chatCool[m] > Date.now())), ...avail.filter(m => chatCool[m] > Date.now())];
    if (!list.length) return { error: 'niciun model disponibil (verifică cheile din Asistent → setări)', busy: true };
    let lastErr = '', busy = true;
    for (const m of list) {
      if (stopped && stopped()) return { error: 'oprit' };
      const msgs = MODELS[m].vision ? messages : messages.map(x => Array.isArray(x.content) ? { ...x, content: x.content.filter(c => c.type === 'text').map(c => c.text).join('\n') } : x);
      const r = await llmStep(m, msgs, [], { send() {}, onUp() {}, local: !!MODELS[m].local });
      if (r.usage) addUsage(m, r.usage.in, r.usage.out);
      if (r.text && r.text.trim() && !r.error) return { text: r.text, model: m, name: MODELS[m].name };
      lastErr = r.error || MODELS[m].name + ' a trimis un răspuns gol';
      if (ctx.bus?.creier?.jurnalEroare) ctx.bus.creier.jurnalEroare(m, lastErr.slice(0, 140));   // rezumat o dată la 10 min + răcire comună
      else console.log('chat: ' + m + ' — ' + lastErr.slice(0, 140));
      if (r.stalled || r.busy) chatCool[m] = Date.now() + 15 * 60000;
      if (!r.busy && !r.retry) busy = false;
    }
    return { error: lastErr, busy };
  }
  if (ctx.bus) {
    ctx.bus.chat = chatLLM;
    // un pas cu unelte (format OpenAI) pentru agentul Fabricii; aceleași chei, aceeași evidență de tokeni
    ctx.bus.step = async (model, msgs, tools) => {
      const d = load(), k = keysLoad();
      if (!MODELS[model] || MODELS[model].prov === 'anthropic' || !has(model, d, k, localState.up)) return { text: '', calls: [], error: 'model indisponibil', busy: true };
      const r = await llmStep(model, msgs, tools || [], { send() {}, onUp() {}, local: !!MODELS[model].local });
      if (r.usage) addUsage(model, r.usage.in, r.usage.out);
      return { ...r, name: MODELS[model].name };
    };
    // ce știe testerul de chei: model → { mort: cheia refuzată / cere plată la toate variantele testate }
    ctx.bus.modelHealth = () => { let o = {}; try { o = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'testchei.json'), 'utf8')); } catch {}
      const out = {}; for (const [id, v] of Object.entries(o)) { const l = Object.values(v).filter(x => Date.now() - x.t < 7 * 864e5); if (l.length) out[id] = { mort: l.every(x => /plată|refuzată|nu există/.test(x.eroare + ' ' + x.verdict)), scor: Math.max(...l.map(x => x.scor || 0)) }; }
      return out; };
    ctx.bus.models = () => { const d = load(), k = keysLoad(); return Object.entries(MODELS).filter(([id, m]) => m.prov !== 'anthropic' && has(id, d, k, localState.up)).map(([id, m]) => ({ id, name: m.name, vision: !!m.vision, lean: !!m.lean, local: !!m.local })); };
  }
  // ---------- memorie automată (zilnic 03:30, LLM local) ----------
  const MEMAUTO = path.join(ctx.STATE, 'asistent-memorie-auto.json');
  const SENSIBIL = /\b[A-Z]{2}\d{2}\s?[A-Z0-9]{4}[\s\d A-Z]{8,30}\b|\b[1-8]\d{12}\b|\b(?:\d[ -]?){13,19}\b|parol[aăe]|password|passwd|\bpin\b|\bcnp\b|\biban\b|\bcvv\b|api[-_ ]?key|secret|token|\bsk-[\w-]{8,}|\bAIza[\w-]{10,}|\bghp_\w{10,}|cheie\s+(?:api|privat)/i;
  const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const cuvinte = s => new Set(normTxt(s).split(' ').filter(w => w.length > 2));
  function similar(a, b) { // cuvinte comune / cuvintele celui mai scurt
    const A = cuvinte(a), B = cuvinte(b); if (!A.size || !B.size) return false;
    let c = 0; for (const w of A) if (B.has(w)) c++;
    return c / Math.min(A.size, B.size) >= 0.6;
  }
  async function memorieAutoUser(p) {
    const memId = p.role === 'admin' ? 'eu' : String(p.id);
    const paths = ctx.runAs(p.id, () => ({ dir: ctx.resolvePath(CONVDIR), idx: ctx.resolvePath(CONVDIR + '/index.json') }));
    let idx = {}; try { idx = JSON.parse(await fsp.readFile(paths.idx, 'utf8')); } catch { return 0; }
    const recente = Object.entries(idx).filter(([id, c]) => !id.startsWith('c-r') && c.updated > Date.now() - 86400000 && /^c-[a-z0-9]{4,40}$/.test(id)).sort((a, b) => b[1].updated - a[1].updated).slice(0, 12);
    let text = '';
    for (const [id] of recente) {
      let c; try { c = JSON.parse(await fsp.readFile(path.join(paths.dir, id + '.json'), 'utf8')); } catch { continue; }
      for (const m of (c.messages || []).slice(-40)) {
        const t = String(m.text || '').replace(/\s+/g, ' ').trim(); if (!t) continue;
        if (m.role === 'user') text += 'U: ' + t.slice(0, 500) + '\n';
        else if (m.role === 'assistant' && t.length <= 300) text += 'A: ' + t + '\n';
      }
      if (text.length >= 6000) break;
    }
    text = text.slice(0, 6000);
    if (text.replace(/[UA]: /g, '').trim().length < 40 || !ctx.bus?.local) return 0;
    const sys = 'Din conversațiile de mai jos (U = utilizatorul, A = asistentul) extrage cel mult 5 fapte DURABILE despre utilizator: preferințe, proiecte, oameni apropiați, date importante, obiceiuri. NU sarcini temporare sau întrebări de moment. NU parole, IBAN, CNP, chei sau alte date sensibile. Fiecare fapt: o propoziție scurtă în română, la persoana a III-a. Răspunde DOAR cu JSON valid: {"fapte":["…"]}. Dacă nu e nimic durabil: {"fapte":[]}.';
    const r = await ctx.bus.local(sys, text);
    if (!r || !r.text) return 0;
    let fapte = []; try { fapte = JSON.parse((r.text.match(/\{[\s\S]*\}/) || [''])[0]).fapte; } catch {}
    if (!Array.isArray(fapte)) return 0;
    const list = U.memLoad(ctx, memId); let n = 0;
    for (const f of fapte.slice(0, 5)) {
      const t = String(f || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (t.length < 8 || SENSIBIL.test(t) || list.some(x => normTxt(x.text) === normTxt(t) || similar(x.text, t))) continue;
      list.push({ t: Date.now() + n, text: t, sursa: 'auto' }); n++;
    }
    if (n) U.memSave(ctx, memId, list);
    return n;
  }
  let memAutoRuns = false;
  async function memorieAuto(fortat) {
    if (memAutoRuns) return { error: 'rulează deja' };
    memAutoRuns = true;
    try {
      let tot = 0;
      for (const p of ctx.people()) { try { tot += await memorieAutoUser(p); } catch (e) { console.error('memorie automată', p.id, e.message); } }
      console.log(`memorie automată: ${tot} fapte noi`);
      return { ok: true, noi: tot };
    } finally { memAutoRuns = false; }
  }
  function memAutoCheck() {
    const L = R.local(); if (L.min < 210) return; // 03:30
    let st = {}; try { st = JSON.parse(fs.readFileSync(MEMAUTO, 'utf8')); } catch {}
    if (st.data === L.date) return;
    scrieSigur(MEMAUTO, JSON.stringify({ data: L.date, t: Date.now() }), { mode: 0o600 });
    memorieAuto().catch(e => console.error('memorie automată', e.message));
  }
  setInterval(memAutoCheck, 10 * 60000).unref?.();
  setTimeout(memAutoCheck, 60000).unref?.();

  // ---------- date pentru rezumatul dimineții ----------
  function fapteDimineata(snap) {
    const out = [];
    try { // Fabrica: ce s-a terminat în ultimele 12 h
      const l = (ctx.bus.fabrica?.list?.() || []).filter(x => x.terminat > Date.now() - 12 * 3600000 || (x.stare === 'gata' && x.updated > Date.now() - 12 * 3600000));
      if (l.length) out.push('FABRICA (terminate în ultimele 12 h): ' + l.slice(0, 6).map(x => `„${x.titlu}” (${x.stare})`).join(', '));
    } catch {}
    try { const z = ctx.bus.paznic?.rezumat?.(); if (z) out.push('PAZNICUL DE NOAPTE: ' + z); } catch {}
    try {
      const s = fs.statfsSync(ctx.STATE), liber = s.bavail / s.blocks * 100;
      if (liber < 10) out.push(`ALERTĂ: discul serverului are doar ${liber.toFixed(1)}% liber (${(s.bavail * s.bsize / 1073741824).toFixed(1)} GB).`);
    } catch {}
    try {
      const m = /MemAvailable:\s+(\d+) kB/.exec(fs.readFileSync('/proc/meminfo', 'utf8'));
      if (m && +m[1] / 1024 < 500) out.push(`ALERTĂ: memoria disponibilă a serverului e doar ${Math.round(+m[1] / 1024)} MB.`);
    } catch {}
    try {
      const s = ctx.bus.cautare?.stare?.();
      if (s) {
        const f = s.fisiere, po = s.cuAI;   // contractul /api/cautare/stare: { fisiere, documente, poze, cuAI, … }
        const SNAP = path.join(ctx.STATE, 'asistent-dimineata-snap.json');
        let pr = {}; try { pr = JSON.parse(fs.readFileSync(SNAP, 'utf8')); } catch {}
        const dF = typeof f === 'number' && typeof pr.f === 'number' ? Math.max(0, f - pr.f) : null;
        const dP = typeof po === 'number' && typeof pr.p === 'number' ? Math.max(0, po - pr.p) : null;
        if (snap && (typeof f === 'number' || typeof po === 'number')) scrieSigur(SNAP, JSON.stringify({ f, p: po, t: Date.now() }), { mode: 0o600 });
        if (dF || dP) out.push(`INDEX FIȘIERE: ${dF || 0} fișiere noi indexate, ${dP || 0} fișiere descrise de AI.`);
        else if (dF === null && dP === null && (f || po)) out.push(`INDEX FIȘIERE: ${f ?? '?'} fișiere indexate, ${po ?? '?'} descrise de AI.`);
      }
    } catch {}
    return out.join('\n');
  }
  const acasaCache = new Map();
  const DIMINEATA = 'Fă-mi rezumatul dimineții, scurt și prietenos (se citește într-o notificare): vremea de azi (caută-o pe internet pentru orașul meu, dacă îl știi din memorie; altfel pentru București), ce am azi în agendă, sarcinile întârziate sau cu termen azi, și orice problemă la server sau la dispozitive. La final, un singur lucru pe care ți-l propui să-l faci azi pentru mine.';
  async function acasa(me, fresh) {
    const c = acasaCache.get(me.id);
    if (!fresh && c && Date.now() - c.t < 30 * 60000) return c.data;
    const T = Object.fromEntries(U.toolsFor(me.role === 'admin').map(t => [t.name, t]));
    const env = { ctx, user: me.id, owner: me.user, isAdmin: me.role === 'admin', local: false, send() {}, action() {} };
    const get = async (n, a = {}) => T[n] ? String(await U.runTool(T[n], a, env)).slice(0, 1400) : '';
    const [ag, srv, dev] = await Promise.all([get('agenda', { zile: 2 }), get('stare_server'), get('dispozitive')]);
    const rut = R.list(ctx, me.user);
    const rutTxt = rut.map(r => `- ${r.nume} (${R.describe(r.cand)}${r.activ ? '' : ', oprită'})${r.ultima && r.ultima.t > Date.now() - 86400000 ? ': ultima rulare ' + agoTxt(r.ultima.t) + ' — ' + r.ultima.rezumat : ''}`).join('\n');
    const lucr = [...jobs.values()].filter(j => j.user === me.id && !j.done).map(j => '- ' + j.title).join('\n');
    const mem = U.memLoad(ctx, me.id).slice(-15).map(m => m.text).join('; ');
    const tz = process.env.TZ || 'Europe/Bucharest', d = new Date();
    const acum = d.toLocaleString('ro-RO', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const apps = await U.appList(ctx).catch(() => []);
    const plus = me.role === 'admin' ? fapteDimineata() : '';
    const facts = [`Acum: ${acum}. Utilizator: ${me.name || 'proprietarul'}.`, mem && 'Despre utilizator: ' + mem, ag && 'AGENDĂ ȘI SARCINI:\n' + ag,
      lucr && 'LUCRĂRI ÎN CURS (în fundal):\n' + lucr, rutTxt && 'RUTINE:\n' + rutTxt, 'CONVERSAȚII RECENTE:\n' + (recentConvs(me.id) || '(niciuna)'),
      apps.length && 'Aplicații create de asistent: ' + apps.slice(0, 15).map(a => a.name || a.id).join(', '),
      srv && 'SERVER:\n' + srv, plus && 'DIN NOAPTE:\n' + plus, dev && 'DISPOZITIVE:\n' + dev, c?.data?.propuneri?.length && 'Propuneri anterioare (nu le repeta): ' + c.data.propuneri.map(p => p.titlu).join('; ')].filter(Boolean).join('\n\n');
    const sys = 'Ești „capul” Asistentului din Mozaic (sistemul personal al utilizatorului: un telefon în browser cu server propriu). Tu deschizi discuția: utilizatorul intră și nu știe ce să-ți ceară, așa că îi spui ce e important și îi propui ce poți FACE pentru el. Română cu diacritice, cald, concis, la persoana a II-a.\n' +
      'Răspunde DOAR cu JSON valid, fără alt text: {"salut":"…","puncte":["…"],"propuneri":[{"titlu":"…","prompt":"…"}]}\n' +
      '- salut: o propoziție potrivită momentului zilei.\n' +
      '- puncte: 0–4 lucruri importante de știut ACUM, DOAR din datele primite (evenimente azi/mâine, sarcini întârziate, lucrări sau rutine terminate, server/dispozitive DOAR dacă e ceva neobișnuit). Fără umplutură și fără să inventezi; dacă nu e nimic, listă goală.\n' +
      '- propuneri: exact 5 lucruri concrete pe care asistentul le poate face ACUM singur, cu uneltele lui (internet, agendă și sarcini, notițe, alarme și minutar, muzică, fișiere, aplicații create de el, rutine automate la oră sau la evenimente, cod și calcule, starea serverului, memorie). Cel puțin 2 legate de datele de azi (pregătește un eveniment, reorganizează sarcinile întârziate, continuă o conversație recentă rămasă deschisă); restul idei utile și variate, adaptate omului și momentului, pe care poate nu știe că le poate cere. „titlu”: 3–7 cuvinte, la persoana I, ce face asistentul (ex. „Îți pregătesc întâlnirea de mâine”, „Pun factura Enel în sarcini”). „prompt”: cererea completă, scrisă ca de utilizator, pe care asistentul o execută direct, fără întrebări suplimentare.\n' +
      'PROPUNERI BUNE = muncă reală pe care omul ar face-o greu singur: pregătește ceva (întâlnire, drum, cumpărături), cercetează și compară pe internet, organizează (sarcini întârziate → plan pe zile), automatizează (o rutină care îl scutește de ceva repetat), construiește o aplicație mică potrivită lui, rezumă ce s-a adunat (fișiere noi, știri pe interesele lui), transformă un document primit în acțiuni (o factură → sarcină cu termen). ' +
      'PROPUNERI PROASTE (nu le da): mementouri banale sau inventate (cafea, apă), lucruri care sunt deja în agendă, ce a cerut deja recent și e gata, funcții pe care nu le are (notificări cu X minute înainte, linkuri în alarme, trimis e-mailuri), modificări pe ghicite la aplicații. Dacă o lucrare din fundal s-a terminat, nu o mai numi „în curs”.';
    let data = null;
    const r = await quickLLM(sys, facts).catch(() => null);
    if (r) { try { const j = JSON.parse((r.text.match(/\{[\s\S]*\}/) || [''])[0]); if (j && Array.isArray(j.propuneri)) data = {
      salut: String(j.salut || '').slice(0, 200), puncte: (Array.isArray(j.puncte) ? j.puncte : []).map(x => String(x).slice(0, 220)).filter(Boolean).slice(0, 4),
      propuneri: j.propuneri.filter(p => p && p.titlu && p.prompt).map(p => ({ titlu: String(p.titlu).slice(0, 70), prompt: String(p.prompt).slice(0, 800) })).slice(0, 6), model: r.model }; } catch {} }
    if (!data) { // fără model disponibil: ce știm sigur
      const h = +d.toLocaleString('en-GB', { timeZone: tz, hour: '2-digit', hour12: false });
      data = { salut: h < 11 ? 'Bună dimineața!' : h < 18 ? 'Bună ziua!' : 'Bună seara!', puncte: ag.split('\n').filter(l => /ÎNTÂRZIAT/.test(l)).slice(0, 3).map(l => 'Sarcină întârziată: ' + l.replace(/^- /, '')), propuneri: [
        { titlu: 'Îți spun ce ai azi', prompt: 'Ce am azi și mâine în agendă și ce sarcini am rămase? Ajută-mă să le ordonez.' },
        { titlu: 'Verific serverul', prompt: 'Cum stă serverul? Dacă e ceva de îmbunătățit, spune-mi ce și fă ce e sigur.' },
        { titlu: 'Îți fac o aplicație utilă', prompt: 'Propune-mi și fă-mi o aplicație mică, utilă pentru mine, pe baza a ce știi despre mine.' },
        { titlu: 'Îți pun o rutină de dimineață', prompt: 'Creează o rutină zilnică la 8:00 care îmi face rezumatul dimineții: vremea, agenda, sarcinile întârziate.' },
        { titlu: 'Caut ceva interesant azi', prompt: 'Caută pe internet 3 știri importante de azi din România și rezumă-le pe scurt.' }], model: null };
    }
    data.dimineata = rut.some(x => x.nume === 'Rezumatul dimineții');
    data.t = Date.now();
    acasaCache.set(me.id, { t: Date.now(), data });
    return data;
  }

  return {
    _voce: { sysVoice, sysPrompt, sysLean, voiceTrim, voiceModels, VOICE_TOOLS, VOICE_HEAVY, VOICE_SCREEN }, // doar pentru tests/voce-server.js
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/asistent/')) return false;
      const r = route.slice(9);
      if (r === '/status' && req.method === 'GET') return ctx.json(res, 200, await status());
      if (r === '/key' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const k = String(b.key || '').trim();
        if (!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k)) return ctx.json(res, 400, { error: 'Cheia nu arată bine. Trebuie să înceapă cu „sk-ant-” și să fie copiată întreagă.' });
        const d = load(); d.key = k; save(d); return ctx.json(res, 200, await status());
      }
      if (r === '/key/delete' && req.method === 'POST') { const d = load(); delete d.key; save(d); return ctx.json(res, 200, await status()); }
      if (r === '/model' && req.method === 'POST') { const b = await ctx.bodyJson(req); const d = load(); if (MODELS[b.model]) d.model = b.model; save(d); return ctx.json(res, 200, await status()); }
      if (r === '/test' && req.method === 'POST') {
        const d = load(); if (!d.key) return ctx.json(res, 400, { error: 'Nu ai încă o cheie.' });
        return new Promise(done => {
          let fin = false; const out = (c, o) => { if (!fin) { fin = true; ctx.json(res, c, o); } done(); };
          upstream(d.key, { model: 'claude-haiku-5-5', max_tokens: 8, messages: [{ role: 'user', content: 'Salut' }] }, rr => {
            const cs = []; rr.on('data', c => cs.push(c));
            rr.on('end', () => { const t = Buffer.concat(cs).toString('utf8');
              if (rr.statusCode === 200) { try { const u = JSON.parse(t).usage || {}; addUsage('claude-haiku-5-5', u.input_tokens || 0, u.output_tokens || 0); } catch {} out(200, { ok: true }); }
              else out(200, { ok: false, message: errMsg(rr.statusCode, t) }); });
          }, e => out(200, { ok: false, message: netMsg(e) }));
        });
      }
      if (r === '/attach' && req.method === 'POST') {
        const b = await ctx.bodyJson(req);
        try { return ctx.json(res, 200, await attach(String(b.path || ''))); }
        catch (e) { return ctx.json(res, 400, { error: e.code === 'ENOENT' ? 'Fișierul nu există.' : e.message }); }
      }
      if (r === '/chat' && req.method === 'POST') { await chat(req, res); return; }
      if (r === '/preia' && req.method === 'POST') { // o singură filă execută o acțiune
        const b = await ctx.bodyJson(req); const c = calls.get(String(b.id || ''));
        if (!c || c.user !== whoMe().id || c.claimed) return ctx.json(res, 200, { ok: false });
        c.claimed = true; return ctx.json(res, 200, { ok: true });
      }
      if (r === '/rezultat' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const c = calls.get(String(b.id || ''));
        if (c && c.user === whoMe().id) c.resolve(String(b.result || '').slice(0, 8000));
        return ctx.json(res, 200, { ok: true });
      }
      if (r === '/rutine' && req.method === 'GET') { const me = whoMe(); return ctx.json(res, 200, { rutine: R.list(ctx, me.user).map(x => ({ ...x, cum: R.describe(x.cand), ruleaza: !!(jobs.get(jobKey(me.id, 'c-r' + x.id)) && !jobs.get(jobKey(me.id, 'c-r' + x.id)).done) })) }); }
      if (r === '/rutina' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const me = whoMe();
        try {
          if (b.action === 'salveaza') U.saveRoutine(ctx, me.user, b);
          else if (b.action === 'sterge') R.update(ctx, me.user, l => l.filter(x => x.id !== b.id));
          else if (b.action === 'comuta') R.update(ctx, me.user, l => { const x = l.find(y => y.id === b.id); if (x) x.activ = !!b.activ; return l; });
          else if (b.action === 'ruleaza') { const x = R.list(ctx, me.user).find(y => y.id === b.id); if (!x) throw new Error('nu există'); if (!runRoutine(me.user, x, null, true)) throw new Error('rulează deja'); }
        } catch (e) { return ctx.json(res, 400, { error: e.message }); }
        return ctx.json(res, 200, { rutine: R.list(ctx, me.user).map(x => ({ ...x, cum: R.describe(x.cand) })) });
      }
      if (r === '/skilluri' && req.method === 'GET') return ctx.json(res, 200, { skills: U.listSkills(ctx, whoMe().id, true) });
      if (r === '/skill' && req.method === 'GET') { const k = U.getSkill(ctx, whoMe().id, url.searchParams.get('id') || ''); return k ? ctx.json(res, 200, k) : ctx.json(res, 404, { error: 'nu există' }); }
      if (r === '/skill' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const u = whoMe().id;
        if (b.action === 'salveaza') { if (!String(b.instructiuni || '').trim()) return ctx.json(res, 400, { error: 'Scrie instrucțiunile.' }); U.saveSkill(ctx, b); }
        else if (b.action === 'sterge') { try { await fsp.unlink(ctx.resolvePath(U.SKILLDIR + '/' + String(b.id).replace(/[^a-z0-9-]/g, '') + '.md')); } catch {} }
        else if (b.action === 'comuta') U.setSkillOff(ctx, u, String(b.id), !b.activ);
        return ctx.json(res, 200, { skills: U.listSkills(ctx, u, true) });
      }
      if (r === '/urmareste' && req.method === 'GET') {
        const job = jobs.get(jobKey(whoMe().id, url.searchParams.get('conv') || ''));
        if (!job) return ctx.json(res, 404, { error: 'nicio lucrare' });
        attachSub(job, res, +url.searchParams.get('from') || 0); return;
      }
      if (r === '/stop' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const job = jobs.get(jobKey(whoMe().id, String(b.conv || '')));
        if (job && !job.done) job.stop();
        return ctx.json(res, 200, { ok: true });
      }
      if (r === '/acasa' && req.method === 'GET') return ctx.json(res, 200, await acasa(whoMe(), url.searchParams.get('fresh') === '1'));
      if (r === '/acasa/dimineata' && req.method === 'POST') {
        const b = await ctx.bodyJson(req), me = whoMe();
        const ex = R.list(ctx, me.user).find(x => x.nume === 'Rezumatul dimineții');
        if (b.off) { if (ex) R.update(ctx, me.user, l => l.filter(x => x.id !== ex.id)); }
        else U.saveRoutine(ctx, me.user, { id: ex?.id, nume: 'Rezumatul dimineții', cand: { tip: 'zilnic', ora: /^\d{1,2}:\d{2}$/.test(b.ora || '') ? b.ora : '08:00' }, instructiuni: DIMINEATA, notifica: 'mereu' });
        const c = acasaCache.get(me.id); if (c) c.data.dimineata = !b.off;
        return ctx.json(res, 200, { ok: true, dimineata: !b.off });
      }
      if (r === '/lucrari' && req.method === 'GET') {
        const u = whoMe().id;
        return ctx.json(res, 200, { jobs: [...jobs.values()].filter(j => j.user === u && !j.done).map(j => ({ conv: j.conv, title: j.title, started: j.started, last: (j.events.filter(e => e.t === 'tool' || e.t === 'progress').pop() || {}).label || '' })) });
      }
      if (r === '/testchei' && (req.method === 'POST' || req.method === 'GET')) {
        if ((ctx.who() || {}).role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
        if (req.method === 'GET') return ctx.json(res, 200, { run: TK.state(), economie: savings(), furnizori: Object.fromEntries(Object.entries(PROV).filter(([, x]) => !x.nokey).map(([p, x]) => [p, x.name])) });
        const b = await ctx.bodyJson(req); const out = await TK.start({ key: b.key, prov: b.prov });
        return ctx.json(res, out.error ? 400 : 200, out.error ? out : { run: out });
      }
      if (r === '/cheie' && req.method === 'POST') {
        if ((ctx.who() || {}).role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
        const b = await ctx.bodyJson(req); const p = String(b.prov || '');
        if (!PROV[p]) return ctx.json(res, 400, { error: 'furnizor necunoscut' });
        const k = keysLoad();
        if (b.delete) { delete k[p]; keysSave(k); return ctx.json(res, 200, await status()); }
        const key = String(b.key || '').trim();
        if (key.length < 20 || /\s/.test(key)) return ctx.json(res, 400, { error: 'Cheia nu arată bine — copiaz-o întreagă.' });
        // test rapid înainte de salvare
        if (PROV[p].check) { const st = await new Promise(done => { const U3 = new URL(PROV[p].check); const q = https.get({ hostname: U3.hostname, path: U3.pathname, headers: { authorization: 'Bearer ' + key } }, rr => { rr.resume(); done(rr.statusCode); }); q.setTimeout(10000, () => q.destroy()); q.on('error', () => done(0)); }); if (st === 401 || st === 403) return ctx.json(res, 400, { error: 'Cheia a fost refuzată de ' + PROV[p].name + '.' }); }
        if (PROV[p].models) { const lm = await listModels(p, key); if (lm.status === 401 || lm.status === 403) return ctx.json(res, 400, { error: 'Cheia a fost refuzată de ' + PROV[p].name + '.' }); delete dynCache[p]; delete provCool[p]; k[p] = key; keysSave(k); return ctx.json(res, 200, await status()); }
        const ok = await new Promise(done => {
          const body = JSON.stringify({ model: PROV[p].test, messages: [{ role: 'user', content: 'Salut' }], max_tokens: 5 });
          const U2 = new URL(PROV[p].url);
          const q = https.request({ hostname: U2.hostname, path: U2.pathname, method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key, 'content-length': Buffer.byteLength(body) } }, rr => { rr.resume(); done(rr.statusCode === 401 || rr.statusCode === 403 ? 'bad' : 'ok'); });
          q.setTimeout(20000, () => q.destroy()); q.on('error', () => done('net')); q.end(body);
        });
        if (ok === 'bad') return ctx.json(res, 400, { error: 'Cheia a fost refuzată de ' + PROV[p].name + '.' });
        k[p] = key; keysSave(k); return ctx.json(res, 200, await status());
      }
      if (r === '/aplicatii' && req.method === 'GET') return ctx.json(res, 200, { apps: await U.appList(ctx), dir: U.APPDIR });
      if (r === '/confirm' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const p = pending.get(String(b.id || ''));
        if (!p || p.user !== whoMe().id) return ctx.json(res, 404, { error: 'cererea a expirat' });
        p.resolve(!!b.ok); return ctx.json(res, 200, { ok: true });
      }
      if (r === '/memorie/auto-acum' && req.method === 'POST') {
        if (whoMe().role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
        const o = await memorieAuto(true); return ctx.json(res, o.error ? 409 : 200, o);
      }
      if (r === '/memorie' && req.method === 'POST') {
        const b = await ctx.bodyJson(req); const u = whoMe().id;
        let list = U.memLoad(ctx, u);
        if (b.action === 'sterge') list = list.filter(x => x.t !== b.t);
        else if (b.action === 'adauga' && String(b.text || '').trim()) list.push({ t: Date.now(), text: String(b.text).trim().slice(0, 300), sursa: 'manual' });
        else if (b.action === 'goleste') list = [];
        U.memSave(ctx, u, list); return ctx.json(res, 200, { memory: list });
      }
      return ctx.json(res, 404, { error: 'rută necunoscută' });
    },
  };
};
