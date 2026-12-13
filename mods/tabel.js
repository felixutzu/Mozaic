'use strict';
// Modul server pentru aplicația Tabel: asistent AI legat de LLM-ul local (gateway:8095).
// Rute (doar utilizatori autentificați):
//   GET  /tabel/ai/stare — { up, model }
//   POST /tabel/ai       — { instructiune, context } → flux text/event-stream
const fs = require('fs');
const http = require('http');

module.exports = ctx => {
  let gw = '172.17.0.1';
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) {
      const hex = line.split('\t')[2];
      gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.');
    }
  } catch { /* implicit */ }
  const LLM = { host: process.env.LLM_HOST || gw, port: +process.env.LLM_PORT || 8095 };

  const llmState = { up: false, model: '', checked: 0, busy: false };

  function llmGet(p, timeout = 2500) {
    return new Promise(resolve => {
      const r = http.request({ host: LLM.host, port: LLM.port, path: p, method: 'GET', timeout }, res => {
        let b = '';
        res.setEncoding('utf8');
        res.on('data', c => { b += c; if (b.length > 1e6) r.destroy(); });
        res.on('end', () => {
          try { resolve({ status: res.statusCode, json: JSON.parse(b) }); }
          catch { resolve({ status: res.statusCode, json: null }); }
        });
      });
      r.on('timeout', () => r.destroy());
      r.on('error', () => resolve({ status: 0, json: null }));
      r.end();
    });
  }

  async function llmCheck(force = false) {
    if (!force && Date.now() - llmState.checked < 4000) return llmState;
    llmState.checked = Date.now();
    const h = await llmGet('/health');
    llmState.up = h.status === 200;
    if (llmState.up && !llmState.model) {
      const m = await llmGet('/v1/models');
      llmState.model = m.json?.data?.[0]?.id || 'gemma-4-e2b';
    }
    return llmState;
  }

  const SYS = `Ești asistentul AI al aplicației „Tabel” (foi de calcul în stil Excel).
Răspunzi ÎNTOTDEAUNA și NUMAI cu un obiect JSON valid (fără text înainte, fără text după, fără markdown).
Folosești STRICT numele coloanelor/foilor/celulelor din contextul dat de utilizator. Formulele se scriu în engleză (SUM, AVERAGE, IF, VLOOKUP, COUNTIF, ROUND etc.) cu separator virgulă „,”.

Cele 4 formate JSON permise sunt:

1. Filtrare rânduri ("tip": "filtru"):
{"tip":"filtru","conditii":[{"coloana":"Oraș","op":"=","valoare":"Cluj"},{"coloana":"Sumă","op":">","valoare":1000}]}
{"tip":"filtru","conditii":[{"coloana":"Nume","op":"contine","valoare":"Popescu"}]}
{"tip":"filtru","conditii":[{"coloana":"Status","op":"!=","valoare":"Anulat"}]}
Operatori permiși pentru "op": "=", "!=", ">", "<", ">=", "<=", "contine", "incepe_cu", "gol", "nevid".

2. Scriere formulă ("tip": "formula"):
{"tip":"formula","tinta":"D2:D200","formula":"=C2*0.19"}
{"tip":"formula","tinta":"E2","formula":"=SUM(B2:D2)"}
{"tip":"formula","tinta":"F2:F50","formula":"=IF(E2>1000,\"Mare\",\"Mic\")"}

3. Acțiuni pe foaie ("tip": "actiuni"):
{"tip":"actiuni","pasi":[{"actiune":"sorteaza","coloana":"Data","ordine":"desc"}]}
{"tip":"actiuni","pasi":[{"actiune":"titlu","coloana":"Nume"},{"actiune":"sterge_goale"}]}
{"tip":"actiuni","pasi":[{"actiune":"elimina_duplicate","coloana":"Email"},{"actiune":"sorteaza","coloana":"Nume","ordine":"asc"}]}
Acțiuni permise în "pasi":
- {"actiune":"sorteaza","coloana":"...","ordine":"asc"|"desc"}
- {"actiune":"titlu","coloana":"..."} — majusculă doar la începutul fiecărui cuvânt (ion popescu → Ion Popescu); folosește-o pentru „cu majusculă (la început)”, „prima literă mare”
- {"actiune":"majuscule","coloana":"..."} — TOT CU LITERE MARI (ion → ION); doar când se cere explicit „totul cu majuscule”
- {"actiune":"minuscule","coloana":"..."} — totul cu litere mici
- {"actiune":"sterge_goale"}
- {"actiune":"elimina_duplicate","coloana":"..."} (sau fără "coloana" pentru toate coloanele)
- {"actiune":"inlocuieste","coloana":"...","cauta":"...","cu":"..."}
- {"actiune":"seteaza","tinta":"A1","valoare":"..."}

4. Explicație / răspuns text în română ("tip": "text"):
{"tip":"text","raspuns":"Formula din E5 adună valorile din intervalul B5:D5."}
{"tip":"text","raspuns":"Totalul vânzărilor pe coloana C este calculat corect, fără erori."}
{"tip":"text","raspuns":"Nu am găsit coloana cerută în foaia curentă."}`;

  function streamAi(req, res, instructiune, contextText, retryError) {
    const ctxStr = String(contextText || '').slice(0, 6000);
    let userMsg = `Context foaie:\n${ctxStr}\n\nInstrucțiune utilizator: ${instructiune}`;
    if (retryError) {
      userMsg += `\n\nNOTĂ: Răspunsul anterior nu a fost JSON valid (${String(retryError).slice(0, 200)}). Răspunde STRICT cu un singur obiect JSON valid.`;
    }
    const messages = [
      { role: 'system', content: SYS },
      { role: 'user', content: userMsg },
    ];
    const body = JSON.stringify({
      model: llmState.model || 'gemma-4-e2b',
      messages,
      stream: true,
      max_tokens: 700,
      temperature: 0.2,
      chat_template_kwargs: { enable_thinking: false },
    });

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
      connection: 'keep-alive',
    });
    const send = o => { if (!res.writableEnded) res.write('data: ' + JSON.stringify(o) + '\n\n'); };
    llmState.busy = true;
    const t0 = Date.now();
    let tokens = 0, buf = '', done = false;
    const finish = err => {
      if (done) return;
      done = true;
      llmState.busy = false;
      if (err) send({ t: 'error', error: err });
      send({ t: 'done', ms: Date.now() - t0, tokens });
      res.end();
    };

    const up = http.request({
      host: LLM.host,
      port: LLM.port,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
      timeout: 120000,
    }, r => {
      if (r.statusCode !== 200) {
        r.resume();
        return finish('LLM-ul a răspuns cu eroarea ' + r.statusCode);
      }
      r.setEncoding('utf8');
      r.on('data', chunk => {
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const p = line.slice(5).trim();
          if (p === '[DONE]') continue;
          try {
            const j = JSON.parse(p);
            const d = j.choices?.[0]?.delta?.content;
            if (d) { tokens++; send({ t: 'delta', text: d }); }
          } catch { /* bucată incompletă */ }
        }
      });
      r.on('end', () => finish());
      r.on('error', e => finish(e.message));
    });

    up.on('timeout', () => up.destroy(new Error('LLM-ul nu a răspuns la timp (120 s)')));
    up.on('error', e => finish(e.code === 'ECONNREFUSED' ? 'Asistentul AI e oprit.' : e.message));
    req.on('close', () => { if (!done) up.destroy(); });
    send({ t: 'start', model: llmState.model || 'gemma-4-e2b' });
    up.end(body);
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/tabel/ai' && route !== '/tabel/ai/stare') return false;
      if (typeof ctx.authed === 'function' && !ctx.authed(req)) {
        return ctx.json(res, 401, { error: 'neautentificat' });
      }
      const me = ctx.who?.();
      if (!me || me.role === 'anon') {
        return ctx.json(res, 401, { error: 'autentificare necesară' });
      }
      if (route === '/tabel/ai/stare' && req.method === 'GET') {
        const s = await llmCheck();
        return ctx.json(res, 200, { up: !!s.up, model: s.model || 'gemma-4-e2b' });
      }
      if (route === '/tabel/ai' && req.method === 'POST') {
        const b = await ctx.bodyJson(req);
        const instructiune = String(b?.instructiune || '').trim().slice(0, 1500);
        if (!instructiune) return ctx.json(res, 400, { error: 'instrucțiune goală' });
        await llmCheck();
        if (!llmState.up) return ctx.json(res, 503, { error: 'Asistentul AI e oprit.' });
        if (llmState.busy) return ctx.json(res, 429, { error: 'Asistentul răspunde deja la o cerere; încearcă peste câteva secunde.' });
        const contextText = typeof b?.context === 'string' ? b.context : JSON.stringify(b?.context || {});
        return streamAi(req, res, instructiune, contextText, b?.retryError);
      }
      return ctx.json(res, 404, { error: 'rută necunoscută' });
    },
  };
};
