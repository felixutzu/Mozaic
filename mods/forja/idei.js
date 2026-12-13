'use strict';
// Forja — Idei: propuneri de proiecte de weekend generate de un model gratuit, validate în cod
// (cheile repo-urilor citate trebuie să existe în db), cu trimitere la Fabrica. Contract §8.
const fs = require('fs');
const path = require('path');
const nota = require('./nota');

const MAX_IDEI = 200;
const PAUZA_GENERARE = 10 * 60 * 1000;
const ETICHETA_FARA = 'fără repo similar găsit';
const MODELE_MARI = ['cerebras', 'gemini-flash', 'mistral-large', 'openrouter'];
const DIFICULTATI = ['ușor', 'mediu', 'greu'];

const eroare = (cod, text) => Object.assign(new Error(text), { code: cod });
const sir = (x, max) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max);

// Parsare tolerantă: bloc ```json, text în jur, obiect cu cheia „idei”, virgule rămase la final.
function parseaza(text) {
  if (!text) return null;
  let t = String(text);
  const bloc = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (bloc) t = bloc[1];
  const incearca = s => {
    try { return JSON.parse(s); } catch (_) { /* încearcă și fără virgule finale */ }
    try { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } catch (_) { return undefined; }
  };
  const taie = (s, a, b) => {
    const i = s.indexOf(a), j = s.lastIndexOf(b);
    return i >= 0 && j > i ? s.slice(i, j + 1) : null;
  };
  let v = incearca(t.trim());
  if (v === undefined) { const s = taie(t, '[', ']'); if (s) v = incearca(s); }
  if (v === undefined) { const s = taie(t, '{', '}'); if (s) v = incearca(s); }
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v)) v = Array.isArray(v.idei) ? v.idei : (v.titlu ? [v] : null);
  return Array.isArray(v) ? v : null;
}

function trasaturi(p) {
  const t = [];
  for (const c of (p.categorii || [])) t.push('cat:' + c);
  if (p.limbaj) t.push('lb:' + String(p.limbaj).toLowerCase());
  for (const x of (p.topicuri || []).slice(0, 5)) t.push('tp:' + String(x).toLowerCase());
  return t;
}

// ora și ziua săptămânii în Europe/Bucharest
function timpLocal(acum) {
  const parti = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(acum));
  const g = k => (parti.find(x => x.type === k) || {}).value;
  return { zi: g('weekday'), ora: +g('hour') };
}

module.exports = ({ db, bus, log, stateDir }) => {
  log = log || (() => {});
  const fisier = path.join(stateDir, 'forja', 'idei.json');
  let date = { lista: [], ultimaGenerare: 0 };
  try {
    const j = JSON.parse(fs.readFileSync(fisier, 'utf8'));
    if (j && Array.isArray(j.lista)) date = { lista: j.lista, ultimaGenerare: +j.ultimaGenerare || 0 };
  } catch (e) { if (e.code !== 'ENOENT') log('[forja/idei] idei.json stricat, pornesc gol: ' + e.message); }

  let timerSalvare = null;
  const scrie = () => {
    try {
      fs.mkdirSync(path.dirname(fisier), { recursive: true });
      const tmp = fisier + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(date));
      fs.renameSync(tmp, fisier);
    } catch (e) { log('[forja/idei] eroare la salvare: ' + e.message); }
  };
  const salveaza = (imediat) => {
    if (imediat) { if (timerSalvare) clearTimeout(timerSalvare); timerSalvare = null; return scrie(); }
    if (timerSalvare) return;
    timerSalvare = setTimeout(() => { timerSalvare = null; scrie(); }, 2000);
    timerSalvare.unref?.();
  };

  // aplicațiile Mozaic existente (numele fișierelor din public/apps)
  let aplicatii = null;
  const aplicatiiMozaic = () => {
    if (aplicatii) return aplicatii;
    for (const d of ['/app/public/apps', path.join(__dirname, '..', '..', 'public', 'apps')]) {
      try {
        aplicatii = fs.readdirSync(d).filter(f => /\.js$/.test(f)).map(f => f.replace(/\.js$/, '')).sort();
        if (aplicatii.length) return aplicatii;
      } catch (_) { /* încearcă următoarea cale */ }
    }
    return aplicatii = [];
  };

  const stareGen = { inCurs: false, ultimaPornire: 0, ultimaTerminare: 0, ultimaEroare: null, model: null, motiv: null, adaugate: 0 };

  const cautaCheie = k => {
    const P = db.proiecte;
    if (typeof k !== 'string') return null;
    k = k.trim();
    if (P[k]) return k;
    const mic = k.toLowerCase();
    return P[mic] ? mic : null;
  };

  // ---------- intrările pentru prompt ----------
  function intrari() {
    const P = db.proiecte, pref = db.pref || {};
    const toate = Object.values(P);
    let top = nota.clasament(toate, 'saptamana');
    if (top.length < 5) top = nota.clasament(toate, 'toate');
    top = top.slice(0, 15);
    const rx = pref.reactii || {};
    const apreciate = Object.keys(rx).filter(k => ['apreciez', 'salvez', 'instalez'].includes(rx[k]) && P[k]).slice(-15);
    const respinse = date.lista.filter(i => i.reactie === 'resping').slice(-20).map(i => i.titlu);
    return { top, apreciate, respinse, aplicatii: aplicatiiMozaic() };
  }

  const linie = p => `- ${p.cheie} — ${sir(p.rezumat || p.descriere, 140)} [${(p.categorii || []).join(', ')}; nota ${(p.nota && p.nota.total) ?? '?'}]`;

  function construiestePrompt(inp, reincercare) {
    const P = db.proiecte;
    const chei = new Set(inp.top.map(p => p.cheie));
    for (const k of inp.apreciate) chei.add(k);
    const parti = [
      'Ești consilierul unui dezvoltator care își construiește singur aplicații pentru telefon și server personal. Propune 3–5 idei de proiecte mici, realizabile într-un weekend, inspirate de ce e în urcare acum pe GitHub și de gusturile lui.',
      '',
      'Proiecte în urcare săptămâna aceasta (cheia, rezumat, categorii, nota 0–100):',
      inp.top.map(linie).join('\n') || '(niciunul încă)',
      '',
      'Proiecte pe care le-a apreciat sau salvat:',
      inp.apreciate.map(k => linie(P[k])).join('\n') || '(niciunul încă)',
      '',
      'Idei respinse de el (NU propune ceva asemănător):',
      inp.respinse.map(t => '- ' + t).join('\n') || '(niciuna)',
      '',
      'Aplicațiile care există deja în Mozaic (nu le propune din nou): ' + (inp.aplicatii.join(', ') || '(necunoscute)') + '.',
      '',
      'Reguli:',
      '- Răspunde STRICT cu JSON valid, fără text în jur: o listă de 3–5 obiecte.',
      '- Câmpul „existente” conține DOAR chei exact din listele de mai sus (de forma gh:owner/repo), alege 2–3 repo-uri similare, cele mai apropiate de idee (nu unul singur, dacă există mai multe potrivite); poate fi gol doar dacă nu se potrivește niciuna. Nu inventa chei.',
      '- „pasi”: 3–5 pași concreți pentru un MVP de weekend. „dificultate”: ușor, mediu sau greu. „resurse.gpu” este false.',
      '- Toate textele în română, cu diacritice.',
      '',
      'Format exact (exemplu):',
      '[{"titlu":"Numele ideii","deCeAcum":"De ce are sens acum, într-o propoziție","existente":["gh:owner/repo","gh:alt-owner/alt-repo"],"diferit":"Ce faci diferit față de ele","pasi":["Pasul 1","Pasul 2","Pasul 3"],"dificultate":"mediu","resurse":{"ramMB":200,"disc":"50 MB","gpu":false}}]'
    ];
    if (reincercare) parti.push('', 'ATENȚIE: la încercarea anterioară unele idei nu aveau nicio cheie validă în „existente”. Folosește doar chei copiate exact din liste.');
    return parti.join('\n');
  }

  // ---------- validare (în cod, nu de AI) ----------
  function valideaza(brut) {
    const rezultat = [];
    for (const x of (Array.isArray(brut) ? brut : [])) {
      if (!x || typeof x !== 'object') continue;
      const titlu = sir(x.titlu, 120);
      if (titlu.length < 3) continue;
      const existente = [];
      for (const k of (Array.isArray(x.existente) ? x.existente : [])) {
        const c = cautaCheie(k);
        if (c && !existente.includes(c)) existente.push(c);
      }
      const pasi = (Array.isArray(x.pasi) ? x.pasi : []).map(s => sir(s, 240)).filter(Boolean).slice(0, 5);
      const dif = sir(x.dificultate, 20).toLowerCase().replace('usor', 'ușor');
      const r = x.resurse && typeof x.resurse === 'object' ? x.resurse : {};
      rezultat.push({
        titlu, deCeAcum: sir(x.deCeAcum, 400), existente, diferit: sir(x.diferit, 500), pasi,
        dificultate: DIFICULTATI.includes(dif) ? dif : 'mediu',
        resurse: { ramMB: Number.isFinite(+r.ramMB) ? Math.round(+r.ramMB) : null, disc: sir(r.disc, 30) || null, gpu: false }
      });
    }
    return rezultat.slice(0, 5);
  }

  async function incearcaModele(prompt) {
    const messages = [{ role: 'user', content: prompt }];
    let ultima = 'fără răspuns';
    for (const models of [MODELE_MARI, ['local']]) {
      try {
        const r = await bus.chat({ models, messages });
        if (r && r.text) {
          const brut = parseaza(r.text);
          const v = brut && valideaza(brut);
          if (v && v.length) { stareGen.model = r.model || models[0]; return v; }
          ultima = 'răspuns fără JSON valid (' + (r.model || models[0]) + ')';
        } else ultima = (r && (r.error || (r.busy && 'ocupat'))) || 'fără răspuns';
      } catch (e) { ultima = e.message; }
    }
    stareGen.ultimaEroare = ultima;
    return null;
  }

  const fara = l => l.filter(i => !i.existente.length).length;

  async function ruleaza(motiv) {
    const inp = intrari();
    let v = await incearcaModele(construiestePrompt(inp, false));
    if (!v || fara(v) > 0) {
      const v2 = await incearcaModele(construiestePrompt(inp, true));
      // se păstrează varianta cu mai multe idei susținute de repo-uri
      if (v2 && (!v || fara(v2) <= fara(v))) v = v2;
    }
    if (!v) throw new Error(stareGen.ultimaEroare || 'generarea a eșuat');
    const t = Date.now();
    const existente = new Set(date.lista.map(i => i.titlu.toLowerCase()));
    const noi = [];
    for (const i of v) {
      if (existente.has(i.titlu.toLowerCase())) continue;
      noi.push(Object.assign({
        id: t.toString(36) + Math.random().toString(36).slice(2, 6), t, motiv: motiv || 'manual',
        etichete: i.existente.length ? [] : [ETICHETA_FARA], reactie: null, fabricaId: null
      }, i));
    }
    date.lista = noi.concat(date.lista).slice(0, MAX_IDEI);
    date.ultimaGenerare = t;
    stareGen.adaugate = noi.length;
    stareGen.ultimaEroare = null;
    salveaza(true);
    log('[forja/idei] ' + noi.length + ' idei noi (' + stareGen.model + ')');
    return noi.length;
  }

  // ---------- interfața modulului ----------
  function genereaza({ motiv } = {}) {
    const acum = Date.now();
    if (stareGen.inCurs) return { inCurs: true };
    if (acum - stareGen.ultimaPornire < PAUZA_GENERARE) {
      const min = Math.ceil((PAUZA_GENERARE - (acum - stareGen.ultimaPornire)) / 60000);
      throw eroare(429, 'Ideile s-au generat de curând; mai așteaptă ' + min + ' min.');
    }
    stareGen.inCurs = true; stareGen.ultimaPornire = acum; stareGen.motiv = motiv || 'manual'; stareGen.ultimaEroare = null;
    ruleaza(motiv).catch(e => { stareGen.ultimaEroare = e.message; log('[forja/idei] generare eșuată: ' + e.message); })
      .finally(() => { stareGen.inCurs = false; stareGen.ultimaTerminare = Date.now(); });
    return { inCurs: true };
  }

  // lista cu nota fiecărui repo citat, luată proaspăt din db
  function imbogateste(i) {
    const repouri = [];
    for (const k of (i.existente || [])) {
      const p = db.proiecte[k];
      if (!p) continue;
      const n = p.nota;
      repouri.push({
        cheie: k, nume: p.nume, owner: p.owner, url: p.url, stele: p.stele, limbaj: p.limbaj || null,
        nota: n ? { total: n.total, componente: n.componente, lipsa: n.lipsa } : null
      });
    }
    return Object.assign({}, i, { repouri });
  }
  const lista = () => date.lista.map(imbogateste);

  function reactie(id, r) {
    const i = date.lista.find(x => x.id === id);
    if (!i) throw eroare(404, 'Ideea nu există.');
    if (r !== null && r !== 'salvez' && r !== 'resping') throw eroare(400, 'Reacție necunoscută.');
    const veche = i.reactie || null;
    if (veche === r) return { ok: true, reactie: r };
    const pref = db.pref;
    const ajusteaza = pas => {
      nota.uita(pref);
      for (const k of (i.existente || [])) {
        const p = db.proiecte[k];
        if (!p) continue;
        for (const t of trasaturi(p)) {
          const x = Math.round(((pref.invatat[t] || 0) + pas) * 1e4) / 1e4;
          if (x === 0) delete pref.invatat[t]; else pref.invatat[t] = x;
        }
      }
      db.programeaza?.();
    };
    if (r === 'resping') ajusteaza(-1);
    else if (veche === 'resping') ajusteaza(1);   // revenirea anulează lecția
    i.reactie = r;
    salveaza();
    return { ok: true, reactie: r };
  }

  async function trimiteLaFabrica(id) {
    const i = date.lista.find(x => x.id === id);
    if (!i) throw eroare(404, 'Ideea nu există.');
    if (!bus || !bus.fabrica || typeof bus.fabrica.create !== 'function') throw eroare(503, 'Fabrica nu e disponibilă');
    if (i.fabricaId) return { fabricaId: i.fabricaId, deja: true };
    const similare = (i.existente || []).map(k => db.proiecte[k]).filter(Boolean).map(p => `- ${p.owner}/${p.nume}: ${p.url}`);
    const detalii = ['Pași pentru MVP:', ...i.pasi.map((s, n) => `${n + 1}. ${s}`),
      '', 'Repo-uri similare:', ...(similare.length ? similare : ['(niciunul găsit)']),
      '', 'Dificultate: ' + i.dificultate].join('\n');
    const idee = [i.deCeAcum, i.diferit].filter(Boolean).join(' ') || i.titlu;
    const p = await bus.fabrica.create({ titlu: i.titlu, idee, detalii, sursa: 'forja' });
    const fid = p && (p.id || p.projectId);
    if (!fid) throw eroare(500, 'Fabrica nu a întors un proiect.');
    i.fabricaId = fid;
    salveaza(true);
    return { fabricaId: fid };
  }

  const stare = () => Object.assign({}, stareGen, { ultimaGenerare: date.ultimaGenerare, nr: date.lista.length });

  // Cronometru săptămânal: luni după 09:00 (Europe/Bucharest) și ultima generare > 6 zile.
  function programeaza(acum = Date.now()) {
    if (stareGen.inCurs) return false;
    const l = timpLocal(acum);
    return l.zi === 'Mon' && l.ora >= 9 && acum - date.ultimaGenerare > 6 * 86400000;
  }

  // Sincron pentru rutele străine (dispecerul compară cu false); altfel întoarce o promisiune.
  function rute(route, url, req, res, json, bodyJson, eAdmin) {
    if (route !== '/forja/idei' && !route.startsWith('/forja/idei/')) return false;
    return trateaza(route, req, res, json, bodyJson, eAdmin);
  }
  async function trateaza(route, req, res, json, bodyJson, eAdmin) {
    const admin = () => (typeof eAdmin === 'function' ? eAdmin() : !!eAdmin);
    try {
      if (route === '/forja/idei' && req.method === 'GET') {
        return json(res, 200, { lista: lista(), stare: stare() }), true;
      }
      if (req.method !== 'POST') return json(res, 405, { eroare: 'Metodă nepermisă.' }), true;
      if (!admin()) return json(res, 403, { eroare: 'Doar administratorul poate face asta.' }), true;
      if (route === '/forja/idei/genereaza') {
        let b = {}; try { b = (await bodyJson(req)) || {}; } catch (_) { /* corp gol */ }
        return json(res, 200, genereaza({ motiv: sir(b.motiv, 40) || 'manual' })), true;
      }
      const b = (await bodyJson(req)) || {};
      if (route === '/forja/idei/reactie') return json(res, 200, reactie(String(b.id || ''), b.reactie == null ? null : b.reactie)), true;
      if (route === '/forja/idei/fabrica') return json(res, 200, await trimiteLaFabrica(String(b.id || ''))), true;
      return json(res, 404, { eroare: 'Rută necunoscută.' }), true;
    } catch (e) {
      const cod = Number.isInteger(e.code) && e.code >= 400 && e.code < 600 ? e.code : 500;
      json(res, cod, { eroare: e.message || 'Eroare.' });
      return true;
    }
  }

  return { genereaza, lista, reactie, trimiteLaFabrica, stare, programeaza, rute, _parseaza: parseaza };
};
