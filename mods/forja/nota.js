'use strict';
// Nota Forja: formula fixă din docs/forja/contract.md §4 + învățarea preferințelor.
const ZI = 86400000;
const PONDERI = { impuls: 30, sanatate: 20, calitate: 15, server: 15, mine: 20 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rot = x => Math.round(x);
const zileDe = (iso, acum) => {
  const t = iso ? Date.parse(iso) : NaN;
  return isNaN(t) ? null : Math.max(0, (acum - t) / ZI);
};
const ziuaMs = z => Date.parse(z + 'T00:00:00Z');
const plural = (n, unu, mai) => n === 1 ? unu : mai;
const acumZile = d => d < 1 ? 'azi' : 'acum ' + Math.floor(d) + ' ' + plural(Math.floor(d), 'zi', 'zile');

// Stele/zi pe ultimele 7 zile din serie [[zi, stele]]; null dacă seria are < 2 puncte.
function v7(seria, p, acum = Date.now()) {
  const s = (Array.isArray(seria) ? seria : []).filter(x => x && x[0] && isFinite(x[1]))
    .map(x => [ziuaMs(x[0]), +x[1]]).filter(x => !isNaN(x[0])).sort((a, b) => a[0] - b[0]);
  if (s.length < 2) return null;
  const ultim = s[s.length - 1];
  const tinta = ultim[0] - 7 * ZI;
  let ref = null;
  for (const x of s) if (x[0] <= tinta) ref = x;
  if (!ref) ref = s[0];
  const zile = (ultim[0] - ref[0]) / ZI;
  if (zile < 1) return null;
  const nr = Math.max(0, ultim[1] - ref[1]) / Math.min(7, zile);
  return Math.round(nr * 100) / 100;
}

function impuls(p, seria, acum) {
  const stele = p.stele || 0;
  let v = v7(seria, p, acum);
  if (v == null) {
    const varsta = zileDe(p.creat, acum);
    if (varsta == null || varsta >= 60) return null;
    v = stele / Math.max(1, varsta);
  }
  const abs = Math.log10(1 + v) / Math.log10(301);
  const rel = Math.min(1, 7 * v / Math.max(stele, 100) / 0.3);
  const val = rot(100 * clamp(0.6 * abs + 0.4 * rel));
  const proc = stele > 0 ? Math.round(Math.min(999, 700 * v / stele) * 10) / 10 : 0;
  const vTxt = v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ',');
  const parteTxt = proc > 100 ? 'crește foarte repede pentru mărimea lui' : `${String(proc).replace('.', ',')}% din total`;
  return { v: val, motiv: `+${vTxt} stele/zi în ultimele 7 zile, ${parteTxt}` };
}

function sanatate(p, acum) {
  const d = p.detalii;
  const zPush = zileDe(p.ultimPush, acum);
  const push = zPush == null ? 30 : zPush < 7 ? 100 : clamp(100 * (365 - zPush) / (365 - 7), 0, 100);
  let rel = 40, relTxt = 'release necunoscut';
  const zRel = d ? zileDe(d.ultimRelease, acum) : null;
  if (zRel != null) {
    rel = zRel <= 90 ? 100 : zRel <= 180 ? 60 : 20;
    relTxt = 'ultimul release ' + acumZile(zRel);
  }
  const iss = p.issuesDeschise || 0;
  const issV = 100 - Math.min(100, iss / ((p.stele || 0) / 100 + 1) * 5);
  const n = d && d.contribuitori != null ? d.contribuitori : null;
  const con = n == null ? 50 : Math.min(100, 25 * Math.log2(1 + n));
  let v = 0.4 * push + 0.25 * rel + 0.2 * issV + 0.15 * con;
  if (p.arhivat) v *= 0.2;
  const motiv = [
    zPush == null ? 'ultimul commit necunoscut' : 'ultimul commit ' + acumZile(zPush),
    relTxt, iss + ' issue-uri deschise',
    n == null ? 'contribuitori necunoscuți' : n + ' ' + plural(n, 'contribuitor', 'contribuitori'),
    p.arhivat ? 'ARHIVAT (×0,2)' : null].filter(Boolean).join('; ');
  return { v: rot(clamp(v, 0, 100)), motiv };
}

function calitate(p) {
  const d = p.detalii;
  const lic = p.licenta && p.licenta !== 'NOASSERTION' ? 30 : 0;
  const licTxt = lic ? 'licență ' + p.licenta : 'fără licență clară';
  if (!d) {
    return { v: rot(lic + 0.5 * 70), motiv: `${licTxt}; restul estimat (fără analiză adâncă încă)` };
  }
  const readme = (d.readmeLungime || 0) > 1500;
  const docs = !!(d.areDocs || p.homepage);
  const v = lic + (readme ? 25 : 0) + (d.areTeste ? 15 : 0) + (d.areCI ? 15 : 0) + (docs ? 15 : 0);
  const motiv = [licTxt, readme ? 'README detaliat' : 'README scurt',
    d.areTeste ? 'teste detectate' : 'fără teste detectate',
    d.areCI ? 'CI activ' : 'fără CI', docs ? 'documentație' : 'fără documentație'].join('; ');
  return { v, motiv };
}

function server(p, pref) {
  const d = p.detalii;
  if (!d) return null;
  const ramBuget = (pref && pref.buget && pref.buget.ramMB) || 2560;
  const doc = d.areDockerfile || d.areCompose;
  const arh = Array.isArray(d.arhitecturi) && d.arhitecturi.length ? d.arhitecturi : null;
  const amd = !arh || arh.includes('amd64');
  const ram = d.ramEstimatMB;
  const ramOk = ram == null ? 10 : ram <= ramBuget / 2 ? 20 : 0;
  const gpu = !d.cereGPU;
  const v = (doc ? 40 : 0) + (amd ? 20 : 0) + ramOk + (gpu ? 20 : 0);
  const motiv = [doc ? (d.areDockerfile ? 'Dockerfile' : 'docker-compose') + ' disponibil' : 'fără Dockerfile/compose',
    amd ? 'merge pe amd64' : 'fără amd64',
    ram == null ? 'RAM necunoscut' : '~' + ram + ' MB RAM', gpu ? 'fără GPU' : 'cere GPU'].join('; ');
  return { v, motiv };
}

function trasaturi(p) {
  const t = [];
  for (const c of (p.categorii || [])) t.push('cat:' + c);
  if (p.limbaj) t.push('lb:' + String(p.limbaj).toLowerCase());
  for (const x of (p.topicuri || []).slice(0, 5)) t.push('tp:' + String(x).toLowerCase());
  return t;
}

function factorUitare(pref, acum) {
  if (!pref || !pref.invatatT) return 1;
  const z = Math.max(0, (acum - pref.invatatT) / ZI);
  return Math.pow(0.99, z);
}

function mine(p, pref, acum) {
  const inv = (pref && pref.invatat) || {};
  if (!Object.keys(inv).length) return null;
  const f = factorUitare(pref, acum);
  let scor = 0;
  const pot = [];
  for (const t of trasaturi(p)) {
    const g = (inv[t] || 0) * f;
    if (g) { scor += g; pot.push([t, g]); }
  }
  const v = rot(50 + 50 * Math.tanh(scor / 3));
  pot.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const nume = t => t.replace(/^cat:/, 'categoria ').replace(/^lb:/, 'limbajul ').replace(/^tp:/, 'topicul ');
  const motiv = pot.length
    ? pot.slice(0, 3).map(([t, g]) => (g > 0 ? 'îți place ' : 'eviți ') + nume(t)).join('; ')
    : 'nicio trăsătură cunoscută din reacțiile tale';
  return { v, motiv };
}

function calculeaza(p, seria, pref, acum = Date.now()) {
  pref = pref || {};
  const comp = { impuls: impuls(p, seria, acum), sanatate: sanatate(p, acum), calitate: calitate(p),
    server: server(p, pref), mine: mine(p, pref, acum) };
  const pond = Object.assign({}, PONDERI, pref.ponderi || {});
  const lipsa = [];
  let sp = 0, s = 0;
  for (const k of Object.keys(PONDERI)) {
    if (!comp[k]) { lipsa.push(k); comp[k] = { v: 0, motiv: 'fără date' }; continue; }
    const w = +pond[k] || 0;
    sp += w; s += w * comp[k].v;
  }
  return { total: sp > 0 ? rot(s / sp) : 0, componente: comp, lipsa, t: acum };
}

const PAS = { apreciez: 1, salvez: 2, instalez: 3, resping: -2, deschis: 0.3 };

function uita(pref, acum = Date.now()) {
  if (!pref.invatat) pref.invatat = {};
  const f = factorUitare(pref, acum);
  if (f < 1) {
    for (const k of Object.keys(pref.invatat)) {
      const x = pref.invatat[k] * f;
      if (Math.abs(x) < 0.01) delete pref.invatat[k]; else pref.invatat[k] = Math.round(x * 1e4) / 1e4;
    }
  }
  pref.invatatT = acum;
  return pref;
}

function invata(p, reactie, pref, acum = Date.now()) {
  const pas = PAS[reactie];
  if (!pas) return pref;
  uita(pref, acum);
  for (const t of trasaturi(p)) {
    const x = Math.round(((pref.invatat[t] || 0) + pas) * 1e4) / 1e4;
    if (x === 0) delete pref.invatat[t]; else pref.invatat[t] = x;
  }
  if (reactie !== 'deschis') {
    if (!pref.reactii) pref.reactii = {};
    pref.reactii[p.cheie] = reactie;
  }
  return pref;
}

function clasament(lista, perioada, acum = Date.now()) {
  const total = p => (p.nota && p.nota.total) || 0;
  const imp = p => (p.nota && p.nota.componente && p.nota.componente.impuls && p.nota.componente.impuls.v) || 0;
  const zile = { azi: 1, saptamana: 7, luna: 30 }[perioada];
  let l = (lista || []).slice();
  if (zile) return l.filter(p => (p.gasit || 0) >= acum - zile * ZI).sort((a, b) => total(b) - total(a));
  if (perioada === 'urcare') return l.sort((a, b) => imp(b) - imp(a) || total(b) - total(a));
  if (perioada === 'bijuterii') return l.filter(p => (p.stele || 0) < 500 && total(p) >= 60).sort((a, b) => total(b) - total(a));
  return l.sort((a, b) => total(b) - total(a));
}

module.exports = { calculeaza, invata, uita, clasament, v7, PONDERI };
