'use strict';
// Stocare Forja pe disc: proiecte, stele, evenimente, preferințe.
// Scriere atomică (.tmp + rename) cu debounce de 2 s; citire o singură dată la pornire.
// Categoriile implicite: se dau prin `db.init({categoriiImplicite})` sau ca al doilea argument
// al fabricii `require('./db')(STATE, {categoriiImplicite})`; altfel lista rămâne goală.
const fs = require('fs');
const path = require('path');

const ZILE_STELE = 120;
const MAX_EVENIMENTE = 500;
const DEBOUNCE = 2000;

function ziuaLocala(t) {
  // sv-SE dă direct formatul AAAA-LL-ZZ
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(t == null ? Date.now() : t));
}

function prefImplicit() {
  return {
    categorii: [],
    urmarite: { categorii: [], repo: [] },
    ponderi: { impuls: 30, sanatate: 20, calitate: 15, server: 15, mine: 20 },
    invatat: {},
    praguri: { notificare: 75 },
    citite: 0,
    buget: { ramMB: 2560, cpu: 2, discGB: 20 },
    reactii: {}
  };
}

function unesteImplicit(impl, citit) {
  // completează cu valorile implicite ce lipsesc, fără să strice ce există
  const r = Object.assign({}, impl, citit && typeof citit === 'object' ? citit : {});
  for (const k of ['urmarite', 'ponderi', 'praguri', 'buget']) {
    r[k] = Object.assign({}, impl[k], r[k] && typeof r[k] === 'object' ? r[k] : {});
  }
  if (!Array.isArray(r.urmarite.categorii)) r.urmarite.categorii = [];
  if (!Array.isArray(r.urmarite.repo)) r.urmarite.repo = [];
  if (!Array.isArray(r.categorii)) r.categorii = [];
  if (!r.invatat || typeof r.invatat !== 'object') r.invatat = {};
  if (!r.reactii || typeof r.reactii !== 'object') r.reactii = {};
  return r;
}

module.exports = (STATE, opts) => {
  opts = opts || {};
  const dir = path.join(STATE, 'forja');
  fs.mkdirSync(dir, { recursive: true });
  let categoriiImplicite = Array.isArray(opts.categoriiImplicite) ? opts.categoriiImplicite : [];

  function citeste(nume, implicit) {
    const f = path.join(dir, nume);
    let txt;
    try { txt = fs.readFileSync(f, 'utf8'); }
    catch (e) { if (e.code !== 'ENOENT') console.log('[forja/db] nu pot citi', nume, e.message); return implicit; }
    try { return JSON.parse(txt); }
    catch (e) {
      const nou = f + '.stricat-' + Date.now();
      try { fs.renameSync(f, nou); } catch (_) {}
      console.log('[forja/db] fișier stricat, redenumit în', path.basename(nou), '— pornesc gol:', e.message);
      return implicit;
    }
  }
  function obiect(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }

  const proiecte = obiect(citeste('proiecte.json', {}));
  const stele = obiect(citeste('stele.json', {}));
  let evenimenteInit = citeste('evenimente.json', []);
  const evenimente = Array.isArray(evenimenteInit) ? evenimenteInit : [];
  const pref = unesteImplicit(prefImplicit(), citeste('pref.json', null));
  if (!pref.categorii.length && categoriiImplicite.length) pref.categorii = categoriiImplicite.map(c => ({ ascunsa: false, ...c }));

  function scrie(nume, val) {
    const f = path.join(dir, nume), tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(val));
    fs.renameSync(tmp, f);
  }

  let timer = null;
  function programeaza() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; salveaza(); }, DEBOUNCE);
    timer.unref?.();
  }
  function salveaza() {
    if (timer) { clearTimeout(timer); timer = null; }
    try {
      scrie('proiecte.json', proiecte);
      scrie('stele.json', stele);
      scrie('evenimente.json', evenimente);
      scrie('pref.json', pref);
    } catch (e) { console.log('[forja/db] eroare la salvare:', e.message); }
  }

  function init(o) {
    o = o || {};
    if (Array.isArray(o.categoriiImplicite)) {
      categoriiImplicite = o.categoriiImplicite;
      if (!pref.categorii.length) { pref.categorii = categoriiImplicite.map(c => ({ ascunsa: false, ...c })); programeaza(); }
    }
  }

  const gol = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

  function upsert(p) {
    if (!p || !p.cheie) throw new Error('upsert: lipsește cheia');
    const acum = Date.now();
    const vechi = proiecte[p.cheie];
    if (!vechi) {
      const nou = Object.assign({ surse: [], topicuri: [], categorii: [], rezumat: null, detalii: null, hn: null, vitrina: false }, p);
      nou.surse = Array.from(new Set(p.surse || []));
      nou.gasit = p.gasit || acum;
      nou.actualizat = acum;
      proiecte[p.cheie] = nou;
      programeaza();
      return { nou: true, p: nou };
    }
    for (const k of Object.keys(p)) {
      if (k === 'cheie' || k === 'gasit' || k === 'actualizat') continue;
      const v = p[k];
      if (k === 'surse') { vechi.surse = Array.from(new Set([...(vechi.surse || []), ...(v || [])])); continue; }
      if (k === 'vitrina') { if (v) vechi.vitrina = true; continue; }
      if (typeof v === 'boolean' || typeof v === 'number') { vechi[k] = v; continue; }
      if (gol(v)) continue; // nu șterge ce lipsește în sursa nouă
      vechi[k] = v;
    }
    vechi.actualizat = acum;
    programeaza();
    return { nou: false, p: vechi };
  }

  function punctStele(cheie, n) {
    const zi = ziuaLocala();
    const s = stele[cheie] || (stele[cheie] = []);
    const u = s[s.length - 1];
    if (u && u[0] === zi) u[1] = n; else s.push([zi, n]);
    if (s.length > ZILE_STELE) s.splice(0, s.length - ZILE_STELE);
    programeaza();
  }

  function eveniment(tip, cheie, text) {
    evenimente.push({ t: Date.now(), tip, cheie, text });
    if (evenimente.length > MAX_EVENIMENTE) evenimente.splice(0, evenimente.length - MAX_EVENIMENTE);
    programeaza();
  }

  function seriaStele(cheie) { return stele[cheie] || []; }

  return { proiecte, stele, pref, evenimente, upsert, punctStele, salveaza, eveniment, seriaStele, init, programeaza, ziuaLocala };
};
