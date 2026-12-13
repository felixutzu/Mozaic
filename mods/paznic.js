'use strict';
// Paznicul de noapte: adună toată ziua erorile din jurnalul Mozaic și ce se întâmplă cu containerele,
// iar dimineața (07:00, ora României) LLM-ul local scrie un rezumat scurt în română și trimite o notificare.
// Datele nu pleacă de pe server: rezumatul îl face Gemma local. Dacă LLM-ul local e oprit, trimite lista brută.
//   GET  /paznic        — ultimele rapoarte + ce s-a adunat de la ultimul raport
//   POST /paznic/acum   — fă raportul acum (pentru probă)
const fs = require('fs');
const path = require('path');

const ORA = 7;                    // ora raportului (Europe/Bucharest)
const RAU = /eroare|error|eșu|nu a reușit|netratat|uncaught|crash|timeout|nu răspunde|refuz|429|503|500|ECONN|EAI_AGAIN|ENOSPC|ENOMEM|blocat|nu e valid|nu poate/i;
const ZGOMOT = /^modul |Mozaic pornit pe|^chat: .*— .*(429|ocupat|limita gratuită)/; // limitele gratuite se numără separat, nu ca erori

module.exports = ctx => {
  const F = path.join(ctx.STATE, 'paznic.json');
  const load = () => { try { return JSON.parse(fs.readFileSync(F, 'utf8')); } catch { return { rapoarte: [], ultimaZi: '' }; } };
  const save = d => { try { fs.writeFileSync(F + '.tmp', JSON.stringify(d)); fs.renameSync(F + '.tmp', F); } catch (e) { process.stderr.write('paznic: nu pot salva: ' + e.message + '\n'); } };

  // ---------- adunarea ----------
  // aceeași eroare cu alte numere / id-uri se numără o singură dată
  const erori = new Map(); // cheie → { m, n, prima, ultima }
  const evenimente = [];   // { t, m }
  let limite = 0;          // de câte ori un model gratuit a fost la limită
  const cheie = m => m.replace(/\d+/g, '#').replace(/\[[^\]]{0,60}\]/g, '[…]').slice(0, 160);
  function noteaza(args) {
    let m; try { m = args.map(a => a instanceof Error ? (a.stack || a.message) : typeof a === 'string' ? a : JSON.stringify(a)).join(' '); } catch { return; }
    m = m.split('\n').slice(0, 3).join(' | ').slice(0, 400);
    if (/^chat: .*(429|ocupat|limita gratuită)/.test(m) || /\(429\)/.test(m)) { limite++; return; }
    if (ZGOMOT.test(m) || !RAU.test(m)) return;
    const k = cheie(m), x = erori.get(k);
    if (x) { x.n++; x.ultima = Date.now(); x.m = m; } else if (erori.size < 400) erori.set(k, { m, n: 1, prima: Date.now(), ultima: Date.now() });
  }
  for (const fn of ['log', 'warn', 'error']) {
    const orig = console[fn].bind(console);
    console[fn] = (...a) => { try { noteaza(a); } catch {} return orig(...a); };
  }
  const ev = m => { evenimente.push({ t: Date.now(), m }); if (evenimente.length > 200) evenimente.shift(); };
  ev('Mozaic a pornit (deploy sau repornire)');

  // containerele, din starea scrisă de agentul gazdei
  let stari = {};
  setInterval(() => {
    let g; try { g = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'gazda.json'), 'utf8')); } catch { return; }
    if (Date.now() - g.t > 10 * 60000) { if (stari._gazda !== 'veche') ev('agentul gazdei nu mai scrie starea (cron oprit?)'); stari._gazda = 'veche'; return; }
    stari._gazda = 'ok';
    for (const c of g.containers || []) {
      if (c.name === 'mozaic') continue;
      const was = stari[c.name];
      if (was && was !== c.state) ev(`containerul ${c.name}: ${was} → ${c.state} (${c.status})`);
      stari[c.name] = c.state;
    }
    const disc = g.disk && g.disk.total ? g.disk.free / g.disk.total : 1;
    if (disc < 0.08 && !stari._disc) { ev(`discul e aproape plin: ${Math.round(disc * 100)}% liber`); stari._disc = 1; }
  }, 5 * 60000).unref();

  // ---------- raportul ----------
  function brut() {
    const l = [...erori.values()].sort((a, b) => b.n - a.n).slice(0, 25);
    const ora = t => new Date(t).toLocaleTimeString('ro-RO', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' });
    let s = '';
    if (evenimente.length) s += 'Evenimente:\n' + evenimente.slice(-30).map(e => `- ${ora(e.t)} ${e.m}`).join('\n') + '\n';
    if (l.length) s += `Erori (${erori.size} tipuri diferite; primele ${l.length}, după frecvență):\n` + l.map(x => `- ×${x.n} (${ora(x.prima)}–${ora(x.ultima)}) ${x.m.slice(0, 220)}`).join('\n') + '\n';
    if (limite) s += `Modelele gratuite au fost la limită de ${limite} ori (normal, nu e eroare).\n`;
    return s.slice(0, 4000) || 'Nimic de raportat.';
  }
  const SYS = `Ești paznicul de noapte al serverului Mozaic. Primești ce s-a notat în jurnal în ultima zi. Scrii pentru proprietar, dimineața, pe înțeles, în română corectă.
Scrie DOAR 2–5 puncte care încep cu „- ”: ce problemă a fost, cât de des, ce înseamnă pe scurt. Ultimul punct: „- De făcut: …” cu un pas concret, sau „- De făcut: nimic, pare trecător” dacă e cazul.
Nu scrie verdict sau introducere (îl pun eu). Nu inventa nimic ce nu e în listă. Nu pomeni pornirea Mozaic și limitele modelelor gratuite: sunt normale.`;
  let lucreaza = false;
  async function raport(motiv) {
    if (lucreaza) return { error: 'raportul se face deja' };
    lucreaza = true;
    try {
      const b = brut();
      const gol = !erori.size && !evenimente.some(e => !/a pornit/.test(e.m));
      let text = '', model = '';
      if (gol) text = 'Totul în regulă: nicio eroare în jurnal de la ultimul raport.';
      else if (ctx.bus.local) {
        const r = await ctx.bus.local(SYS, b);
        if (r.text) { text = r.text.split('\n').filter(x => /^\s*[-•*]/.test(x)).map(x => '- ' + x.replace(/^\s*[-•*]\s*/, '')).join('\n') || r.text; model = 'local'; } else text = `(LLM-ul local nu a putut face rezumatul: ${r.error})\n\n` + b;
      } else text = b;
      const nErori = [...erori.values()].reduce((a, x) => a + x.n, 0);
      const grav = evenimente.some(e => /oprit|exited|dead|plin|nu mai scrie/.test(e.m)) || nErori > 50;
      if (!gol) text = (grav ? '⚠ Ceva important de văzut' : 'Câteva probleme mici') + ` — ${erori.size} tipuri de erori (${nErori} apariții)${evenimente.length > 1 ? ', ' + (evenimente.length - 1) + ' evenimente' : ''}.\n` + text;
      const d = load();
      d.rapoarte.unshift({ t: Date.now(), motiv, text: text.slice(0, 3000), brut: b, model });
      d.rapoarte = d.rapoarte.slice(0, 14);
      save(d);
      const prima = (text.split('\n').find(x => x.trim()) || text) + (gol || model ? '' : ' Rezumatul AI nu s-a putut face (LLM-ul local era oprit).');
      try { ctx.notify('Paznicul de noapte', prima.slice(0, 180), { kind: 'paznic', tag: 'paznic', url: '/#paznic' }); } catch {}
      erori.clear(); evenimente.length = 0; limite = 0;
      return { ok: true };
    } finally { lucreaza = false; }
  }
  // pentru rezumatul dimineții: raportul din ultimele 14 h (prima linie + punctele), fără să schimbe nimic
  if (ctx.bus) ctx.bus.paznic = { rezumat: () => { const r = load().rapoarte?.[0]; return r && Date.now() - r.t < 14 * 3600000 ? String(r.text || '').replace(/\s+/g, ' ').slice(0, 400) : ''; } };
  const zi = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
  const oraRo = () => +new Date().toLocaleString('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hour12: false });
  { const d = load(); if (!d.ultimaZi) { d.ultimaZi = zi(); save(d); } } // la prima pornire nu raportează imediat, ci de mâine dimineață
  setInterval(() => {
    const d = load();
    if (oraRo() >= ORA && d.ultimaZi !== zi()) { d.ultimaZi = zi(); save(d); raport('dimineața').catch(e => process.stderr.write('paznic: ' + e.message + '\n')); }
  }, 60000).unref();

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/paznic' && !route.startsWith('/paznic/')) return false;
      if (ctx.who()?.role !== 'admin') return ctx.json(res, 403, { error: 'doar proprietarul' });
      if (route === '/paznic' && req.method === 'GET') { const d = load(); return ctx.json(res, 200, { rapoarte: d.rapoarte, acum: brut(), lucreaza }); }
      if (route === '/paznic/acum' && req.method === 'POST') { const r = await raport('cerut acum'); return ctx.json(res, r.error ? 409 : 200, r); }
      return ctx.json(res, 404, { error: 'nu există' });
    },
  };
};
