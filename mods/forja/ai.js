'use strict';
// Coada de rezumate/clasificări: Gemma locală (după verificarea sănătății), apoi modele gratuite de rezervă.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { CATEGORII, clasifica } = require('./categorii');

const HEALTH = { host: '172.17.0.1', port: 8095, path: '/health' };
const ORA = 3600000;

function sanatos(timeout = 1500) {
  return new Promise(res => {
    let gata = false;
    const sfarsit = v => { if (!gata) { gata = true; res(v); } };
    const rq = http.get({ ...HEALTH, timeout }, r => {
      let d = '';
      r.on('data', c => { d += c; if (d.length > 2000) rq.destroy(); });
      r.on('end', () => sfarsit(r.statusCode === 200 && /ok/i.test(d)));
      r.on('error', () => sfarsit(false));
    });
    rq.on('timeout', () => { rq.destroy(); sfarsit(false); });
    rq.on('error', () => sfarsit(false));
    setTimeout(() => { try { rq.destroy(); } catch {} sfarsit(false); }, timeout + 300).unref?.();
  });
}

function intrare(p) {
  const parti = ['Nume: ' + (p.nume || p.repo || p.cheie || ''), p.descriere ? 'Descriere: ' + p.descriere : '',
    (p.topicuri || []).length ? 'Topicuri: ' + p.topicuri.slice(0, 10).join(', ') : '',
    p.limbaj ? 'Limbaj: ' + p.limbaj : '',
    p.readme || p.readmeInceput ? 'README: ' + String(p.readme || p.readmeInceput).replace(/\s+/g, ' ') : ''];
  return parti.filter(Boolean).join('\n').slice(0, 1500);
}

function prompt(text) {
  const ids = Object.keys(CATEGORII).map(i => `${i} (${CATEGORII[i]})`).join(', ');
  return [
    { role: 'system', content: 'Ești un curator de proiecte software. Răspunzi STRICT cu un obiect JSON, fără alt text.' },
    { role: 'user', content: `Proiect:\n${text}\n\nCategorii posibile (id): ${ids}.\n` +
      'Întoarce STRICT JSON: {"rezumat":"…","categorie":"<id>"}\n' +
      'Rezumatul: în limba română, 1–2 propoziții, cel mult 220 de caractere, concret: ce face (cu un verb concret) + pentru cine sau la ce folosește + un detaliu distinctiv ' +
      '(limbaj, self-hosted, alternativă la ceva cunoscut). Fără reclamă, fără superlative și fără formulări goale precum „soluție software”, „oferă controlul”, „platformă modernă”. ' +
      'Exemple bune: „Server de fotografii self-hosted, scris în Go, cu recunoaștere de fețe locală; alternativă la Google Photos.” / ' +
      '„Editor de text în terminal scris în Rust, cu moduri ca în Vim și plugin-uri WebAssembly; pentru programatori care lucrează pe SSH.” ' +
      'Categoria: exact un id din listă.' }];
}

// Parsare tolerantă: primul obiect {...} echilibrat, ghilimele dumnezeiești și blocuri ``` acceptate.
function parseaza(text) {
  if (!text) return null;
  const t = String(text).replace(/```(?:json)?/gi, '');
  const i = t.indexOf('{');
  if (i < 0) return null;
  let adanc = 0, str = false, esc = false;
  for (let j = i; j < t.length; j++) {
    const c = t[j];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{') adanc++;
    else if (c === '}' && --adanc === 0) {
      try { return JSON.parse(t.slice(i, j + 1)); } catch { return null; }
    }
  }
  return null;
}

function curata(o) {
  if (!o || typeof o.rezumat !== 'string') return null;
  let r = o.rezumat.replace(/\s+/g, ' ').trim();
  if (r.length < 10) return null;
  if (r.length > 220) {
    const cut = r.slice(0, 220);
    const p = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '));
    r = p > 60 ? cut.slice(0, p + 1) : cut.replace(/\s+\S*$/, '') + '…';
  }
  const c = typeof o.categorie === 'string' ? o.categorie.trim().toLowerCase() : null;
  return { rezumat: r, categorie: CATEGORII[c] ? c : null };
}

module.exports = ({ bus, db, log, stateDir }) => {
  const logf = (...a) => { try { (log || console.log)('[forja/ai]', ...a); } catch {} };
  const fisier = path.join(stateDir || '.', 'ai-cache.json');
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(fisier, 'utf8')) || {}; } catch {}
  let cacheTimer = null;
  const salveazaCache = () => {
    if (cacheTimer) return;
    cacheTimer = setTimeout(() => {
      cacheTimer = null;
      try {
        const ch = Object.keys(cache);
        if (ch.length > 3000) ch.sort((a, b) => (cache[a].t || 0) - (cache[b].t || 0)).slice(0, ch.length - 3000).forEach(k => delete cache[k]);
        fs.mkdirSync(path.dirname(fisier), { recursive: true });
        fs.writeFileSync(fisier + '.tmp', JSON.stringify(cache));
        fs.renameSync(fisier + '.tmp', fisier);
      } catch (e) { logf('cache nesalvat:', e.message); }
    }, 2000);
    cacheTimer.unref?.();
  };
  let salvDb = null;
  const salveazaDb = () => {
    if (salvDb) return;
    salvDb = setTimeout(() => { salvDb = null; try { db.salveaza(); } catch (e) { logf('db:', e.message); } }, 2000);
    salvDb.unref?.();
  };

  const coada = [];            // {p, prio}
  let ruleaza = false, limita = 30, ultimModel = null, ultimaEroare = null, timer = null;
  const ore = [];              // momentele joburilor reale din ultima oră

  function aplica(p, r, nesigur) {
    p.rezumat = r.rezumat;
    if (r.categorie && (nesigur || !(p.categorii || []).length)) p.categorii = [r.categorie];
    try { db.upsert(p); salveazaDb(); } catch (e) { logf('upsert:', e.message); }
  }

  async function intreaba(messages, local) {
    const grupuri = local ? [['local'], ['cerebras', 'gemini-flash', 'mistral']] : [['cerebras', 'gemini-flash', 'mistral']];
    for (const models of grupuri) {
      try {
        const r = await bus.chat({ models, messages });
        if (r && r.text) {
          const c = curata(parseaza(r.text));
          if (c) { ultimModel = r.model || models[0]; return c; }
          ultimaEroare = 'răspuns fără JSON valid (' + (r.model || models[0]) + ')';
        } else ultimaEroare = (r && (r.error || (r.busy && 'ocupat'))) || 'fără răspuns';
      } catch (e) { ultimaEroare = e.message; }
    }
    return null;
  }

  async function job(p, nesigur) {
    const text = intrare(p);
    const cheieCache = crypto.createHash('sha1').update(text).digest('hex');
    const c = cache[cheieCache];
    if (c && c.rezumat) { aplica(p, c, nesigur); return; }
    const acum = Date.now();
    while (ore.length && ore[0] < acum - ORA) ore.shift();
    ore.push(acum);
    const local = await sanatos(1500);
    if (!local) logf('Gemma indisponibilă, folosesc rezerva');
    const r = await intreaba(prompt(text), local);
    if (r) {
      cache[cheieCache] = { rezumat: r.rezumat, categorie: r.categorie, t: Date.now() };
      salveazaCache();
      ultimaEroare = null;
      aplica(p, r, nesigur);
    }
  }

  function pompa() {
    if (ruleaza || timer || !coada.length) return;
    const acum = Date.now();
    while (ore.length && ore[0] < acum - ORA) ore.shift();
    if (ore.length >= limita) {
      timer = setTimeout(() => { timer = null; pompa(); }, Math.max(1000, ore[0] + ORA - acum + 100));
      timer.unref?.();
      return;
    }
    coada.sort((a, b) => b.prio - a.prio);
    const { p, nesigur } = coada.shift();
    ruleaza = true;
    job(p, nesigur).catch(e => { ultimaEroare = e.message; logf('job:', e.message); }).finally(() => {
      ruleaza = false;
      timer = setTimeout(() => { timer = null; pompa(); }, 500);
      timer.unref?.();
    });
  }

  function cere(p) {
    if (!p || !p.cheie || p.rezumat) return false;
    if (coada.some(x => x.p.cheie === p.cheie)) return false;
    coada.push({ p, prio: (p.nota && p.nota.total) || 0, nesigur: !clasifica(p).sigur });
    setImmediate(pompa);
    return true;
  }

  return {
    cere,
    stare: () => ({ coada: coada.length + (ruleaza ? 1 : 0),
      facuteOra: ore.filter(t => t > Date.now() - ORA).length, ultimModel, ultimaEroare }),
    // Schimbă plafonul de joburi pe oră (implicit 30).
    pune(n) { n = Math.max(0, Math.min(200, +n || 0)); limita = n; return limita; },
  };
};
module.exports.parseaza = parseaza;
module.exports.curata = curata;
module.exports.intrare = intrare;
module.exports.prompt = prompt;
