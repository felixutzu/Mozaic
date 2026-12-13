// Testerul de chei LLM: încearcă fiecare cheie (salvată sau lipită acum) pe câteva modele și spune dacă merită în Fabrica.
// Probe pe model: răspunde deloc? scrie cod corect (verificat aici, într-un vm)? dă JSON curat (cum cere criticul)?
// cât de repede, câți tokeni/s, ce limite anunță în antete. Nu salvează nimic; cheia lipită nu pleacă nicăieri altundeva.
const https = require('https');
const http = require('http');
const vm = require('vm');

// ghicim furnizorul după începutul cheii
const DETECT = [[/^AIza/, 'google'], [/^nvapi-/, 'nvidia'], [/^gsk_/, 'groq'], [/^sk-or-/, 'openrouter'], [/^csk-/, 'cerebras'], [/^LLM[_|]/, 'meta']];
const detect = key => (DETECT.find(([re]) => re.test(key)) || [])[1] || null;

const SKIP = /guard|whisper|tts|embed|vision-only|audio|playai|orpheus|compound|prompt|allam|rerank|moderation|ocr|image|embedding|transcribe|voice|^sam-|contributor/i;

function post(url, key, body, ms) {
  return new Promise(done => {
    const U = new URL(url), lib = U.protocol === 'http:' ? http : https, t0 = Date.now();
    const data = JSON.stringify(body);
    const q = lib.request({ hostname: U.hostname, port: U.port || undefined, path: U.pathname + U.search, method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data), ...(key ? { authorization: 'Bearer ' + key } : {}) } }, rr => {
      const cs = []; rr.on('data', c => cs.push(c));
      rr.on('end', () => { let j = null; const raw = Buffer.concat(cs).toString(); try { j = JSON.parse(raw); } catch {} done({ status: rr.statusCode, j, raw: raw.slice(0, 300), headers: rr.headers, ms: Date.now() - t0 }); });
    });
    q.setTimeout(ms || 90000, () => q.destroy(new Error('timeout')));
    q.on('error', e => done({ status: 0, error: e.message, ms: Date.now() - t0 }));
    q.end(data);
  });
}
function get(url, key) {
  return new Promise(done => {
    const U = new URL(url), lib = U.protocol === 'http:' ? http : https;
    const q = lib.get({ hostname: U.hostname, port: U.port || undefined, path: U.pathname + U.search, headers: key ? { authorization: 'Bearer ' + key } : {} }, rr => {
      const cs = []; rr.on('data', c => cs.push(c)); rr.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(cs)); } catch {} done({ status: rr.statusCode, j }); });
    });
    q.setTimeout(15000, () => q.destroy()); q.on('error', () => done({ status: 0 }));
  });
}

// limitele anunțate în antete (Groq, Cerebras, OpenRouter, Mistral le trimit; Google/NVIDIA de obicei nu)
function limits(h) {
  if (!h) return null;
  const pick = (...n) => { for (const k of n) if (h[k] != null) return String(h[k]); return null; };
  const o = {
    cereriZi: pick('x-ratelimit-limit-requests-day', 'x-ratelimit-limit-requests'),
    cereriRamase: pick('x-ratelimit-remaining-requests-day', 'x-ratelimit-remaining-requests'),
    tokeniMinut: pick('x-ratelimit-limit-tokens-minute', 'x-ratelimit-limit-tokens', 'ratelimitbysize-limit'),
  };
  return Object.values(o).some(v => v != null) ? o : null;
}

const text = r => { const m = r.j?.choices?.[0]?.message; return String(m?.content || '').trim(); };
const why = r => r.status === 0 ? (r.error === 'timeout' ? 'nu a răspuns la timp' : 'nu pot ajunge la server')
  : r.status === 401 || r.status === 403 ? 'cheia e refuzată sau nu are acces'
  : r.status === 429 ? 'limită atinsă (429)'
  : r.status === 402 ? 'cere plată / credit (402)'
  : r.status === 404 ? 'modelul nu există pentru cheia asta'
  : 'eroare ' + r.status + ': ' + (r.j?.error?.message || r.raw || '').slice(0, 120);

// proba de cod: o funcție mică, dar cu capcane (diacritice, punctuație, ordine stabilă)
const CODE_PROMPT = 'Scrie o funcție JavaScript numită topCuvinte(text, n) care întoarce un array cu cele mai frecvente n cuvinte din text, ' +
  'ca obiecte {cuvant, nr}. Reguli: litere mici; cuvintele sunt secvențe de litere (inclusiv diacritice românești ăâîșț) și cifre; ' +
  'restul (punctuație, spații) desparte cuvinte; ordonează descrescător după nr, iar la egalitate alfabetic (localeCompare cu "ro"). ' +
  'Răspunde DOAR cu codul, într-un singur bloc ```js, fără explicații.';
const CODE_CASES = [
  [['Mere, pere; mere! Pere? mere.', 2], [{ cuvant: 'mere', nr: 3 }, { cuvant: 'pere', nr: 2 }]],
  [['Țară țară, ȚARĂ și șir', 2], [{ cuvant: 'țară', nr: 3 }, { cuvant: 'și', nr: 1 }]],
  [['b a c a b 2 2 2', 3], [{ cuvant: '2', nr: 3 }, { cuvant: 'a', nr: 2 }, { cuvant: 'b', nr: 2 }]],
  [['', 3], []],
];
function checkCode(out) {
  const m = out.match(/```(?:js|javascript)?\s*\n([\s\S]*?)```/i);
  const src = m ? m[1] : out;
  try {
    const box = {}; vm.createContext(box);
    vm.runInContext(src + '\n;globalThis.__f = typeof topCuvinte === "function" ? topCuvinte : null;', box, { timeout: 2000 });
    if (!box.__f) return { ok: 0, of: CODE_CASES.length, note: 'nu a definit topCuvinte' };
    let ok = 0;
    for (const [args, want] of CODE_CASES) {
      try { const got = vm.runInContext('JSON.stringify(__f(...' + JSON.stringify(args) + '))', box, { timeout: 2000 }); if (got === JSON.stringify(want)) ok++; } catch {}
    }
    return { ok, of: CODE_CASES.length };
  } catch (e) { return { ok: 0, of: CODE_CASES.length, note: 'codul nu rulează: ' + String(e.message).slice(0, 80) }; }
}

// proba JSON: cum cere criticul Fabricii
const JSON_PROMPT = 'Notează de la 1 la 10 o aplicație de notițe cu temă întunecată, butoane mari și fără căutare. ' +
  'Răspunde DOAR cu JSON, fără alt text și fără ```: {"nota": număr, "bune": "scurt", "probleme": ["max 3"]}';
function checkJson(out) {
  try { const j = JSON.parse(out); return typeof j.nota === 'number' && Array.isArray(j.probleme) ? 'curat' : 'incomplet'; }
  catch { const m = out.match(/\{[\s\S]*\}/); if (m) { try { JSON.parse(m[0]); return 'cu text în jur'; } catch {} } return 'invalid'; }
}

async function testModel(prov, P, key, model, extra) {
  const res = { model, prov };
  const { __ctx, ...ex } = extra || {};
  const body = (content, max) => ({ model, messages: [{ role: 'user', content }], max_tokens: max, temperature: 0, ...ex });
  const ping = await post(P.url, key, body('Răspunde doar cu: OK', 400), 40000);
  res.limite = limits(ping.headers);
  if (ping.status !== 200 || !ping.j) {
    res.eroare = why(ping); res.scor = 0;
    res.verdict = [429, 503, 0].includes(ping.status) ? 'ocupat acum (limită sau supraîncărcat): reîncearcă mai târziu'
      : ping.status === 402 ? 'cheia merge, dar modelul cere plată' + (prov === 'mistral' ? ' (activează planul gratuit Experiment în console.mistral.ai)' : prov === 'meta' ? ' (configurează facturarea în dev.meta.ai → Billing)' : '')
      : 'nu merge';
    return res;
  }
  res.pingMs = ping.ms;
  // o reîncercare când serverul e aglomerat (502/503/429/timeout), ca să nu notăm greșit un model bun
  const tryTwice = async (b, ms) => { let r = await post(P.url, key, b, ms); if ([0, 429, 502, 503].includes(r.status)) { await new Promise(w => setTimeout(w, 5000)); r = await post(P.url, key, b, ms); } return r; };
  const code = await tryTwice(body(CODE_PROMPT, 3000), 120000);
  if (code.status === 200) {
    const out = text(code); res.cod = checkCode(out); res.codMs = code.ms;
    const toks = code.j?.usage?.completion_tokens; if (toks && code.ms) res.tokS = Math.round(toks / (code.ms / 1000));
  } else res.cod = { ok: 0, of: CODE_CASES.length, note: why(code) };
  const js = await tryTwice(body(JSON_PROMPT, 1500), 60000);
  res.json = js.status === 200 ? checkJson(text(js)) : why(js);
  res.limite = res.limite || limits(js.headers);
  // scor din 100: cod 50, JSON 20, viteză 20, stabilitate 10
  let s = Math.round(50 * res.cod.ok / res.cod.of);
  s += { curat: 20, 'cu text în jur': 12, incomplet: 6 }[res.json] || 0;
  const t = res.codMs || 999999; s += t < 15000 ? 20 : t < 40000 ? 14 : t < 90000 ? 7 : 0;
  s += code.status === 200 && js.status === 200 ? 10 : 0;
  res.scor = s;
  // Fabrica: sute de cereri pe proiect, prompturi de 20–60 de mii de tokeni (spec + toate sursele)
  const zi = Number(res.limite?.cereriZi), tpm = Number(res.limite?.tokeniMinut), ctxw = Number(extra?.__ctx) || 0;
  const mic = (tpm && tpm < 30000) ? 'limita pe minut (' + tpm + ' tokeni) e prea mică pentru prompturile Fabricii'
    : (ctxw && ctxw < 64000) ? 'contextul (' + Math.round(ctxw / 1000) + 'k) e prea mic pentru proiectele Fabricii'
    : (zi && zi < 200) ? 'doar ' + zi + ' cereri pe zi' : '';
  const instabil = code.status !== 200 || js.status !== 200;
  res.verdict = instabil ? 'instabil acum: răspunde, dar cade la probe (aglomerat); reîncearcă mai târziu'
    : s >= 80 && !mic ? 'merită în Fabrica (constructor)'
    : s >= 80 ? 'bun, dar ' + mic + ': pentru Asistent sau critic'
    : s >= 60 ? 'rezervă / critic'
    : 'nu merită';
  return res;
}

// ce modele încercăm pentru o cheie: cele cunoscute din Asistent + cele mai bune din lista furnizorului
async function candidates(prov, P, key, MODELS) {
  const known = Object.entries(MODELS).filter(([, m]) => m.prov === prov && m.api).map(([id, m]) => ({ api: m.api, nume: m.name, extra: m.extra }));
  if (!P.models) return { list: known.slice(0, 4) };
  const lm = await get(P.models, key);
  if (lm.status === 401 || lm.status === 403) return { error: 'cheia e refuzată de ' + P.name };
  const data = lm.j?.data || [], ctxOf = {};
  for (const x of data) ctxOf[x.id] = x.context_length || x.context_window || x.max_context_length || 0;
  const ids = data.map(x => x.id).filter(i => !SKIP.test(i));
  const order = []; for (const re of P.prefer || []) for (const i of ids) if (re.test(i) && !order.includes(i)) order.push(i);
  const list = [...known, ...order.map(api => ({ api, nume: api, extra: { __ctx: ctxOf[api] } }))].filter((x, i, a) => a.findIndex(y => y.api === x.api) === i).slice(0, 3);
  return { list, total: ids.length };
}

module.exports = ({ PROV, MODELS, keysLoad, FABRICA, onDone }) => {
  let run = null; // un singur test odată; rezultatul rămâne în memorie până la următorul
  async function start({ key, prov }) {
    if (run && !run.gata) return { error: 'un test rulează deja' };
    const jobs = [];
    if (key) {
      key = String(key).trim(); prov = prov && PROV[prov] ? prov : detect(key);
      if (!prov) return { error: 'Nu recunosc furnizorul după cheie. Alege-l din listă.' };
      jobs.push({ prov, key, noua: true });
    } else {
      const k = keysLoad();
      for (const p of Object.keys(PROV)) if (k[p] || PROV[p].nokey) jobs.push({ prov: p, key: k[p] || '' });
    }
    run = { inceput: Date.now(), gata: false, pas: 'pornesc', furnizori: jobs.map(j => ({ prov: j.prov, nume: PROV[j.prov].name, noua: !!j.noua, modele: [], stare: 'în așteptare' })) };
    const r = run;
    (async () => {
      // furnizorii merg în paralel; modelele unui furnizor unul după altul (să nu ne lovim singuri de limite)
      await Promise.all(jobs.map(async (j, i) => {
        const F = r.furnizori[i], P = PROV[j.prov];
        F.stare = 'caut modele';
        const c = await candidates(j.prov, P, j.key, MODELS);
        if (c.error || !c.list.length) { F.stare = c.error || (j.prov === 'albina' ? 'Mac-ul nu e pornit acum' : 'niciun model de încercat'); return; }
        F.disponibile = c.total;
        for (const m of c.list) {
          F.stare = 'testez ' + m.nume;
          const t = await testModel(j.prov, P, j.key, m.api, m.extra).catch(e => ({ model: m.api, eroare: e.message, scor: 0, verdict: 'nu merge' }));
          t.nume = m.nume; t.id = Object.keys(MODELS).find(id => MODELS[id].api === m.api || (MODELS[id].dyn && MODELS[id].prov === j.prov)) || ''; t.inFabrica = FABRICA.includes(t.id); t.noua = !!j.noua;
          F.modele.push(t);
        }
        const best = F.modele.reduce((a, b) => (b.scor > (a?.scor ?? -1) ? b : a), null);
        F.stare = 'gata'; F.cel_mai_bun = best && { nume: best.nume, scor: best.scor, verdict: best.verdict };
      }));
      r.gata = true; r.durata = Date.now() - r.inceput;
      try { onDone && onDone(r); } catch {}
    })().catch(e => { r.gata = true; r.eroare = e.message; });
    return run;
  }
  return { start, state: () => run, detect };
};
