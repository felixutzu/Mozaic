'use strict';
// Suita „Afaceri” pe server: citire/scriere ATOMICĂ (fișier temporar + redenumire) a datelor din /.mozaic/afaceri/
// (dosarul utilizatorului; calea se rezolvă în sesiunea lui, prin ctx.resolvePath în ctx.runAs).
// Aceleași fișiere le citește și le scrie aplicația din telefon (public/lib/afaceri.js).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = '/.mozaic/afaceri';
const DEF = { clienti: () => [], documente: () => [], sabloane: () => [], radar: () => ({ teme: [], rezumate: [] }), setari: () => ({}) };
const TZ = process.env.TZ || 'Europe/Bucharest';
const pad = n => String(n).padStart(2, '0');
const today = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); // AAAA-LL-ZZ
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const str = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);

const file = (ctx, name) => { if (!DEF[name]) throw new Error('fișier necunoscut: ' + name); return ctx.resolvePath(DIR + '/' + name + '.json'); };
function read(ctx, name) {
  const f = file(ctx, name);
  let raw;
  try { raw = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return DEF[name](); throw e; }
  let j; try { j = JSON.parse(raw); } catch { throw new Error(name + '.json e stricat; nu-l modific'); }   // nu înlocuim niciodată un fișier stricat
  const d = DEF[name]();
  if (Array.isArray(d) !== Array.isArray(j) || !j || typeof j !== 'object') throw new Error(name + '.json are alt format decât cel așteptat');
  return Array.isArray(d) ? j.filter(x => x && typeof x === 'object') : Object.assign(d, j);
}
function write(ctx, name, data) {
  const f = file(ctx, name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.part-' + crypto.randomBytes(4).toString('hex');
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, f);
}
// citește, modifică, scrie (sincron, deci fără intercalări în același proces)
function update(ctx, name, fn) { const cur = read(ctx, name); const out = fn(cur); const data = out === undefined ? cur : out; write(ctx, name, data); return data; }

// ---------- Radar ----------
const RADAR_TEME = ['piața de telefoane personalizate / modulare', 'prețuri componente telefoane', 'noutăți modele AI pe telefon', 'concurenți precomenzi hardware'];
const defaultTeme = () => RADAR_TEME.map((text, i) => ({ id: 't' + (i + 1), text, activ: true }));
const urlKey = u => String(u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');

function radarTeme(ctx) { return read(ctx, 'radar').teme.filter(t => t.activ !== false); }
// adaugă puncte noi la tema dată (text sau id); sare peste cele văzute în ultimele 7 zile; păstrează ultimele 60 de rezumate
function radarAdauga(ctx, tema, puncte) {
  const t0 = today();
  let added = 0, skipped = 0, name = '';
  update(ctx, 'radar', r => {
    const th = r.teme.find(x => x.id === tema) || r.teme.find(x => fold(x.text) === fold(tema)) || r.teme.find(x => fold(x.text).includes(fold(tema)) && fold(tema).length > 3);
    if (!th) throw new Error('nu există tema „' + str(tema, 60) + '” în radar');
    name = th.text;
    const recent = r.rezumate.filter(x => x.tema === th.id && typeof x.t === 'string' && dayDiff(t0, x.t) <= 7);
    const seenU = new Set(), seenT = new Set();
    for (const x of recent) for (const p of x.puncte || []) { seenU.add(urlKey(p.url)); seenT.add(fold(p.titlu)); }
    const fresh = [];
    for (const p of (Array.isArray(puncte) ? puncte : []).slice(0, 8)) {
      const titlu = str(p.titlu, 200), url = /^https?:\/\//i.test(p.url || '') ? String(p.url).slice(0, 500) : '';
      if (!titlu) continue;
      if ((url && seenU.has(urlKey(url))) || seenT.has(fold(titlu))) { skipped++; continue; }
      seenU.add(urlKey(url)); seenT.add(fold(titlu));
      fresh.push({ titlu, url, de_ce: str(p.de_ce, 300) }); added++;
    }
    if (!fresh.length) return;
    const today_ = r.rezumate.find(x => x.tema === th.id && x.t === t0);
    if (today_) today_.puncte.push(...fresh); else r.rezumate.push({ t: t0, tema: th.id, puncte: fresh });
    r.rezumate = r.rezumate.slice(-60);
  });
  return { added, skipped, tema: name };
}

// ---------- Clienți ----------
const STADII = { interesat: 'interesat', oferta: 'ofertă', precomanda: 'precomandă', client: 'client', pierdut: 'pierdut' };
const stadiu = v => { const f = fold(v); return Object.keys(STADII).find(k => k === f || fold(STADII[k]) === f) || null; };
const newId = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex').slice(0, 5);
const hay = c => fold([c.nume, c.firma, c.tel, c.email, c.oras, ...(c.etichete || [])].join(' '));
function gasesc(list, q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const exact = list.filter(c => fold(c.nume) === fold(q) || fold(c.firma) === fold(q));
  if (exact.length) return exact;
  return list.filter(c => words.every(w => hay(c).includes(w)));
}
const una = (list, q) => {
  const m = gasesc(list, q);
  if (!m.length) throw new Error('nu găsesc niciun client pentru „' + str(q, 60) + '”');
  if (m.length > 1) throw new Error('mai mulți clienți se potrivesc, fii mai precis: ' + m.slice(0, 6).map(c => c.nume + (c.firma ? ' (' + c.firma + ')' : '')).join('; '));
  return m[0];
};
const dueOf = (c, t0) => c.stadiu !== 'pierdut' && c.urmatorulPas && validDate(c.urmatorulPas.t) ? dayDiff(c.urmatorulPas.t, t0) : null;
const rel = n => n < -1 ? 'întârziat ' + -n + ' zile' : n === -1 ? 'întârziat o zi' : n === 0 ? 'azi' : n === 1 ? 'mâine' : 'în ' + n + ' zile';
function pasiScadenti(ctx, t0 = today(), peste = 0) {
  return read(ctx, 'clienti').map(c => ({ c, n: dueOf(c, t0) })).filter(x => x.n !== null && x.n <= peste)
    .sort((a, b) => a.c.urmatorulPas.t.localeCompare(b.c.urmatorulPas.t) || String(a.c.nume).localeCompare(String(b.c.nume), 'ro'))
    .map(x => ({ id: x.c.id, nume: x.c.nume, firma: x.c.firma || '', text: x.c.urmatorulPas.text, t: x.c.urmatorulPas.t, zile: x.n, cand: rel(x.n) }));
}
function descr(c) {
  const l = [c.nume + (c.firma ? ' (' + c.firma + ')' : '') + ' — ' + (STADII[c.stadiu] || c.stadiu)];
  const d = [c.tel, c.email, c.oras].filter(Boolean).join(', '); if (d) l.push('  ' + d);
  if (c.valoare) l.push('  valoare ' + c.valoare + (c.bucati > 1 ? ', ' + c.bucati + ' buc.' : ''));
  if (c.urmatorulPas) l.push('  pas următor (' + c.urmatorulPas.t + '): ' + c.urmatorulPas.text);
  const n = (c.note || []).slice(-3).map(x => '  notă ' + new Date(x.t).toISOString().slice(0, 10) + ': ' + str(x.text, 160));
  return l.concat(n).join('\n');
}
function clientCauta(ctx, q) {
  const list = read(ctx, 'clienti');
  const m = q ? gasesc(list, q) : list;
  return m.length ? `${m.length} client${m.length === 1 ? '' : 'i'}` + (m.length > 8 ? ' (primii 8)' : '') + ':\n' + m.slice(0, 8).map(descr).join('\n') : 'Niciun client' + (q ? ' pentru „' + str(q, 60) + '”' : '') + '.';
}
function clientAdauga(ctx, a) {
  const nume = str(a.nume || a.firma, 120);
  if (!nume) throw new Error('lipsește numele clientului');
  const st = a.stadiu ? stadiu(a.stadiu) : 'interesat';
  if (!st) throw new Error('stadiu necunoscut (interesat, ofertă, precomandă, client, pierdut)');
  let out;
  update(ctx, 'clienti', list => {
    const dig = x => String(x || '').replace(/\D/g, '');
    const dup = list.find(c => (a.email && fold(c.email) === fold(a.email)) || (dig(a.tel).length > 5 && dig(c.tel) === dig(a.tel)) || (fold(c.nume) === fold(nume) && fold(c.firma) === fold(a.firma)));
    if (dup) throw new Error('există deja: ' + dup.nume + (dup.firma ? ' (' + dup.firma + ')' : '') + ' — folosește client_nota sau client_pas');
    out = { id: newId(), nume, firma: str(a.firma, 120), tel: str(a.tel, 40), email: str(a.email, 120), oras: str(a.oras, 80), stadiu: st, valoare: Math.max(0, +a.valoare || 0), bucati: Math.max(1, Math.round(+a.bucati || 1)),
      etichete: [], note: [], urmatorulPas: null, creat: Date.now(), actualizat: Date.now() };
    if (a.nota) out.note.push({ t: Date.now(), text: str(a.nota, 2000) });
    list.push(out);
  });
  return out;
}
function clientNota(ctx, q, text) {
  text = String(text || '').trim().slice(0, 2000);
  if (!text) throw new Error('lipsește textul notei');
  let nume;
  update(ctx, 'clienti', list => { const c = una(list, q); (c.note = c.note || []).push({ t: Date.now(), text }); c.actualizat = Date.now(); nume = c.nume; });
  return nume;
}
// text + data → setează pasul; fără text → îl șterge; „facut” → îl trece în note ca ✓
function clientPas(ctx, q, text, data, facut) {
  let nume, msg;
  update(ctx, 'clienti', list => {
    const c = una(list, q); nume = c.nume;
    if (facut) {
      if (!c.urmatorulPas) throw new Error(c.nume + ' nu are niciun pas următor');
      (c.note = c.note || []).push({ t: Date.now(), text: '✓ ' + c.urmatorulPas.text }); c.urmatorulPas = null; msg = 'pasul bifat ca făcut';
    } else if (!str(text, 300)) { c.urmatorulPas = null; msg = 'pasul următor șters'; }
    else {
      if (!validDate(data)) throw new Error('data trebuie să fie AAAA-LL-ZZ');
      c.urmatorulPas = { t: data, text: str(text, 300) }; msg = 'pas următor: ' + str(text, 120) + ' (' + data + ')';
    }
    c.actualizat = Date.now();
  });
  return nume + ': ' + msg;
}

// ---------- reamintire zilnică (fără model, direct din cod) ----------
function textReamintire(due) {
  const title = due.length === 1 ? 'Clienți: ' + due[0].nume : `Clienți: ${due.length} pași de făcut`;
  const body = due.slice(0, 3).map(x => (due.length > 1 ? x.nume + ': ' : '') + x.text + (x.zile < 0 ? ' (' + x.cand + ')' : '')).join(' · ') + (due.length > 3 ? ` · și încă ${due.length - 3}` : '');
  return { title, body };
}

module.exports = { DIR, read, write, update, today, validDate, dayDiff, fold, str, defaultTeme, radarTeme, radarAdauga, clientCauta, clientAdauga, clientNota, clientPas, pasiScadenti, textReamintire };
