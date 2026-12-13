'use strict';
// Notiță vocală: audio încărcat → salvat în „Notițe vocale” → transcriere (coada Vocii) → LLM (titlu, rezumat, sarcini)
// → fișier .md alături → sarcini în agendă (/.mozaic/sarcini.json) → notificare. Stare în /state/voce-notite.json.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const scrieSigur = require('../agent/scrie');

const DIR = 'Notițe vocale';
const MODELE = ['groq', 'gemini-lite', 'cerebras', 'gemini-flash'];
const LIM = 25e6;
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const pad = n => String(n).padStart(2, '0');
const ro = () => new Date(new Date().toLocaleString('en-US', { timeZone: process.env.TZ || 'Europe/Bucharest' }));
const cheie = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const EXT = [[/webm/, 'webm'], [/ogg|opus/, 'ogg'], [/mp4|m4a|aac/, 'm4a'], [/wav/, 'wav'], [/mpeg|mp3/, 'mp3'], [/flac/, 'flac'], [/3gpp?/, '3gp']];
const extDin = (tip, nume) => {
  const e = /\.([a-z0-9]{2,4})$/i.exec(nume || '');
  if (e && /^(webm|ogg|oga|opus|m4a|mp4|aac|wav|mp3|flac|3gp|amr|wma)$/i.test(e[1])) return e[1].toLowerCase();
  const t = String(tip || '').toLowerCase();
  for (const [re, x] of EXT) if (re.test(t)) return x;
  return 'webm';
};

// ---- pur (testabil fără server) ----
function prompt(azi) {
  const z = ZILE[azi.getDay()];
  return 'Ești asistentul care ordonează notițe vocale dictate în română. Primești transcrierea (poate avea mici greșeli de auzire). ' +
    `Azi este ${z}, ${cheie(azi)}. Răspunde DOAR cu un obiect JSON, fără alt text, de forma ` +
    '{"titlu": "max 6 cuvinte", "rezumat": "1-3 propoziții", "sarcini": [{"text": "ce trebuie făcut, ca ordin scurt la persoana a doua, cu majusculă, de ex. Sună la bancă / Cumpără pâine", "termen": "AAAA-LL-ZZ sau null", "ora": "HH:MM sau null"}]}. ' +
    'Pune în „sarcini” doar lucruri pe care vorbitorul spune că trebuie sau vrea să le facă (nu observații). Transformă „mâine”, „vineri”, „peste două zile” în dată reală față de azi; ' +
    '„la zece” dimineața = 10:00, fără indiciu de seară presupune ziua; dacă nu e spus termenul, pune null. Dacă nu sunt sarcini, pune lista goală.';
}
function parseaza(text, azi) {
  let s = String(text || '').replace(/```(?:json)?/gi, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('răspunsul nu e JSON');
  const j = JSON.parse(s.slice(a, b + 1));
  const data = x => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x || '').trim()); return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[0] : null; };
  const ora = x => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(x || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? pad(m[1]) + ':' + m[2] : null; };
  const sarcini = (Array.isArray(j.sarcini) ? j.sarcini : []).map(t => ({
    text: String(typeof t === 'string' ? t : t.text || '').replace(/\s+/g, ' ').trim().slice(0, 160),
    termen: data(t.termen), ora: ora(t.ora),
  })).filter(t => t.text).slice(0, 12);
  return {
    titlu: String(j.titlu || '').replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' ').slice(0, 80),
    rezumat: String(j.rezumat || '').replace(/\s+/g, ' ').trim().slice(0, 600),
    sarcini,
  };
}
function markdown(n, azi) {
  const f = x => x.termen ? ' — ' + x.termen.split('-').reverse().join('.') + (x.ora ? ' ' + x.ora : '') : x.ora ? ' — ' + x.ora : '';
  return `# ${n.titlu}\n\n*Notiță vocală din ${new Date(n.t).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' })}*\n\n` +
    `## Rezumat\n\n${n.rezumat || '(fără)'}\n\n## Sarcini\n\n${n.sarcini.length ? n.sarcini.map(x => `- [ ] ${x.text}${f(x)}`).join('\n') : '(nicio sarcină)'}\n\n## Transcriere\n\n${n.transcriere}\n`;
}

module.exports = (ctx, dep) => {
  const { STATE, ROOT } = ctx;
  const FIS = path.join(STATE, 'voce-notite.json');
  let lista = [];
  try { lista = JSON.parse(fs.readFileSync(FIS, 'utf8')); } catch { /* gol */ }
  for (const n of lista) if (n.stare === 'transcriere' || n.stare === 'analiza') { n.stare = 'eroare'; n.msg = 'întrerupt la repornirea serverului'; }
  let tS = 0;
  const salveaza = () => { clearTimeout(tS); tS = setTimeout(() => { lista = lista.slice(-100); try { scrieSigur(FIS, JSON.stringify(lista)); } catch (e) { console.error('voce-notite:', e.message); } }, 300); };
  const pub = (n, tot) => { const o = { ...n }; if (!tot) o.transcriere = undefined; return o; };
  const abs = rel => path.join(ROOT, rel);

  async function citeste(req) {
    const ch = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > LIM) { const e = new Error('fișier prea mare (maximum 25 MB)'); e.cod = 413; throw e; } ch.push(c); }
    return Buffer.concat(ch);
  }

  // agenda: același format ca unealta „adauga_sarcina” a asistentului (/.mozaic/sarcini.json în dosarul utilizatorului)
  function laAgenda(n, indici) {
    const f = ctx.resolvePath('/.mozaic/sarcini.json');
    let cur = []; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* nou */ }
    const l = Array.isArray(cur) ? cur : [];
    let k = 0;
    for (const i of indici) {
      const t = n.sarcini[i]; if (!t || t.adaugat) continue;
      t.adaugat = true;
      if (l.some(x => !x.gata && x.titlu === t.text && (x.termen || '') === (t.termen || ''))) continue; // fără dubluri
      l.push({ id: 's' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), titlu: t.text, prioritate: 'normală', termen: t.termen || '', gata: false, categorie: '',
        note: (t.ora ? 'ora ' + t.ora + ' · ' : '') + 'din notița vocală „' + n.titlu + '”' });
      k++;
    }
    if (k) { fs.mkdirSync(path.dirname(f), { recursive: true }); scrieSigur(f, JSON.stringify(l)); }
    return k;
  }

  async function analiza(n) {
    const azi = ro();
    const sys = prompt(azi);
    const mesaje = [{ role: 'system', content: sys }, { role: 'user', content: 'Transcriere:\n' + n.transcriere.slice(0, 20000) }];
    let r = null, ultim = '';
    if (ctx.bus.chat) {
      const a = await ctx.bus.chat({ models: MODELE, messages: mesaje }).catch(e => ({ error: e.message }));
      if (a && a.text) { try { r = parseaza(a.text, azi); r.model = a.model; } catch (e) { ultim = e.message; } } else ultim = (a && a.error) || '';
    }
    if (!r && ctx.bus.local) {
      const a = await ctx.bus.local(sys, 'Transcriere:\n' + n.transcriere.slice(0, 6000)).catch(e => ({ error: e.message }));
      if (a && a.text) { try { r = parseaza(a.text, azi); r.model = 'local'; } catch (e) { ultim = e.message; } } else ultim = (a && a.error) || ultim;
    }
    if (!r) throw new Error('nu am putut rezuma: ' + (ultim || 'niciun model'));
    return r;
  }

  // după transcriere: rezumat, .md, agendă, notificare (în afara cozii de transcriere)
  async function dupaTranscriere(n, text) {
    try {
      n.transcriere = String(text || '').trim();
      if (!n.transcriere) throw new Error('nu am auzit nimic în înregistrare');
      n.stare = 'analiza'; salveaza();
      let r;
      try { r = await analiza(n); } catch (e) { // măcar transcrierea rămâne
        r = { titlu: n.transcriere.split(/\s+/).slice(0, 6).join(' '), rezumat: '', sarcini: [] }; n.msg = e.message;
      }
      n.titlu = r.titlu || 'Notiță vocală'; n.rezumat = r.rezumat; n.sarcini = r.sarcini; n.model = r.model;
      const md = fisier => fisier.replace(/\.[^./]+$/, '.md');
      n.md = md(n.fisier);
      scrieSigur(abs(n.md), markdown(n));
      let k = 0;
      if (n.automat && n.sarcini.length && !ctx.test) k = laAgenda(n, n.sarcini.map((_, i) => i));
      n.adaugate = k; n.stare = 'gata'; if (!n.msg || r.model) n.msg = '';
      salveaza();
      try { ctx.notify?.('Notiță vocală: ' + n.titlu, n.sarcini.length ? n.sarcini.length + (n.sarcini.length === 1 ? ' sarcină' : ' sarcini') + (n.automat ? ' adăugate în agendă' : ' de confirmat') : 'fără sarcini', { kind: 'info', url: '/#voce', tag: 'notita-' + n.id }); } catch { /* nimic */ }
    } catch (e) { n.stare = 'eroare'; n.msg = String(e.message || e).slice(0, 300); salveaza(); }
  }

  async function primeste(req, url) {
    const buf = await citeste(req);
    if (buf.length < 1000) throw new Error('înregistrarea e goală');
    const ext = extDin(req.headers['content-type'], url.searchParams.get('nume'));
    const acum = ro();
    const dir = abs(DIR);
    fs.mkdirSync(dir, { recursive: true });
    const baza = `${cheie(acum)} ${pad(acum.getHours())}.${pad(acum.getMinutes())}`;
    let nume = baza + '.' + ext, i = 2;
    while (fs.existsSync(path.join(dir, nume)) || fs.existsSync(path.join(dir, nume.replace(/\.[^.]+$/, '.md')))) nume = `${baza} (${i++}).${ext}`;
    const full = path.join(dir, nume);
    scrieSigur(full, buf);
    const n = { id: crypto.randomBytes(5).toString('hex'), fisier: '/' + DIR + '/' + nume, md: null, titlu: 'Notiță ' + baza, rezumat: '', sarcini: [], transcriere: '', stare: 'transcriere', msg: '', t: Date.now(), durata: 0, automat: url.searchParams.get('automat') !== '0' };
    lista.push(n); salveaza();
    n.durata = await dep.probeDur(full);
    dep.transcrie(full, 'Notiță vocală ' + baza, text => dupaTranscriere(n, text), msg => { n.stare = 'eroare'; n.msg = msg; salveaza(); });
    return n;
  }

  return {
    async route(req, res, url, route) {
      const json = ctx.json;
      if (route !== '/voce/notita' && route !== '/voce/notite' && !route.startsWith('/voce/notita/')) return false;
      const eu = ctx.who?.();
      if (eu && eu.role !== 'admin') { json(res, 403, { error: 'doar proprietarul' }); return true; }
      try {
        if (route === '/voce/notite') { json(res, 200, { notite: lista.slice(-30).reverse().map(n => pub(n)) }); return true; }
        if (req.method === 'POST' && route === '/voce/notita') {
          const n = await primeste(req, url);
          json(res, 200, { id: n.id, notita: pub(n) }); return true;
        }
        if (req.method === 'GET' && route === '/voce/notita') {
          const n = lista.find(x => x.id === url.searchParams.get('id'));
          if (!n) { json(res, 404, { error: 'notița nu există' }); return true; }
          json(res, 200, pub(n, true)); return true;
        }
        if (req.method === 'POST' && route === '/voce/notita/sarcini') {
          const b = await ctx.bodyJson(req);
          const n = lista.find(x => x.id === b.id);
          if (!n) { json(res, 404, { error: 'notița nu există' }); return true; }
          const alese = (Array.isArray(b.alese) ? b.alese : []).map(Number).filter(i => i >= 0 && i < n.sarcini.length);
          const k = ctx.test ? alese.length : laAgenda(n, alese);
          n.adaugate = (n.adaugate || 0) + k; salveaza();
          json(res, 200, { adaugate: k, notita: pub(n, true) }); return true;
        }
        if (req.method === 'POST' && route === '/voce/notita/sterge') {
          const b = await ctx.bodyJson(req);
          const n = lista.find(x => x.id === b.id);
          if (!n) { json(res, 404, { error: 'notița nu există' }); return true; }
          if (n.stare === 'transcriere') { json(res, 409, { error: 'se transcrie încă' }); return true; }
          for (const r of [n.fisier, n.md]) if (r && fs.existsSync(abs(r))) await (ctx.toTrash ? ctx.toTrash(abs(r)) : fsp.rm(abs(r), { force: true }));
          lista = lista.filter(x => x !== n); salveaza();
          json(res, 200, { ok: true }); return true;
        }
        json(res, 404, { error: 'nu există' }); return true;
      } catch (e) { json(res, e.cod || 400, { error: String(e.message || e) }); return true; }
    },
    prompt, parseaza, markdown,
  };
};
module.exports.prompt = prompt;
module.exports.parseaza = parseaza;
