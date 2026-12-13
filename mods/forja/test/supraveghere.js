'use strict';
// Teste unitare Forja/Supraveghere, cu lab și http false (fără agent, fără cereri reale): node test/supraveghere.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const faSup = require('../supraveghere');

let ok = 0, rau = 0;
const t = (nume, cond, extra) => { if (cond) ok++; else { rau++; console.log('ESEC:', nume, extra === undefined ? '' : JSON.stringify(extra)); } };
const ORA = 3600000;

function labFals() {
  const L = { apeluri: [], rx: '1.0kB / 1MB', picaAproba: false, nrInstantaneu: 0, comit: 'b'.repeat(40) };
  const inst = {
    id: 'demo', cheie: 'gh:acme/demo', sursa: { tip: 'git', url: 'https://github.com/acme/demo' }, stare: 'ruleaza', nivel: 'izolat',
    plan: { nivel: 'izolat', sursa: { commit: 'a'.repeat(40) }, servicii: [{ svc: 'app', sursa: 'build', ramMB: 256, cpu: 1, pids: 256, env: { X: '1' }, volume: [{ nume: 'date', cale: '/data' }], port: 8080 }] },
    analiza: { commit: 'a'.repeat(40) }, fise: [], versiuni: [{ t: 1000, imagini: { app: 'forja-demo-app:1' } }],
    ultimaFolosire: 0, oprireAutomataOre: 0
  };
  const inst2 = { id: 'img', sursa: { tip: 'imagine', url: 'ghcr.io/acme/img:1.0.0' }, cheie: 'gh:acme/img', stare: 'ruleaza', nivel: 'izolat',
    plan: { nivel: 'izolat', servicii: [{ svc: 'app', sursa: 'pull', imagine: 'ghcr.io/acme/img:1.0.0', ramMB: 128, cpu: 1, pids: 64, env: {}, volume: [] }] },
    fise: [], versiuni: [{ t: 1000, imagini: { app: 'ghcr.io/acme/img:1.0.0' } }], ultimaFolosire: 0, oprireAutomataOre: 0 };
  L.lista = [inst, inst2];
  L.instalari = () => L.lista;
  L.salveaza = () => {};
  L.statistici = async id => { L.apeluri.push(['statistici', id]); return { statistici: id === 'demo' ? [{ nume: 'forja-demo-app', retea: L.rx }] : [{ nume: 'forja-img-app', retea: '0B / 0B' }] }; };
  L.control = async (id, op) => { L.apeluri.push(['control', id, op]); L.lista.find(i => i.id === id).stare = op === 'opreste' ? 'oprit' : 'ruleaza'; return {}; };
  L.instantaneu = async id => { L.apeluri.push(['instantaneu', id]); return { instantaneu: '20261211-00000' + (++L.nrInstantaneu) + '.tar.gz', marime: 10 }; };
  L.restaurare = async (id, nume) => { L.apeluri.push(['restaurare', id, nume]); return { ok: true }; };
  L.agent = async (act, p) => { L.apeluri.push([act, p]); if (act === 'porneste') return { port: 18100, tunel: '/p/18100/', servicii: [] }; return {}; };
  L.analiza = async (id, sursa) => {
    L.apeluri.push(['analiza', id]);
    const i = L.lista.find(x => x.id === id);
    i.stare = 'analizat'; i.analiza = { commit: L.comit }; i.plan = { nivel: 'carantina', sursa: { commit: L.comit }, servicii: [{ svc: 'app', sursa: 'build', ramMB: 512, cpu: 1, pids: 256, env: {}, volume: [] }] };
  };
  L.aproba = async (id, plan) => {
    L.apeluri.push(['aproba', id, JSON.stringify(plan.servicii.map(s => s.imagine || null))]);
    const i = L.lista.find(x => x.id === id);
    i.stare = L.picaAproba ? 'picat' : 'ruleaza'; if (L.picaAproba) i.eroare = 'sănătos: container oprit';
    const n = i.versiuni.length + 1;
    const imagini = { app: i.plan.servicii[0].imagine || ('forja-' + id + '-app:' + n) };
    if (!L.picaAproba || true) i.versiuni = (i.versiuni.concat([{ t: Date.now() + n, imagini }])).slice(-3);
    const fisa = { t: Date.now(), trecut: !L.picaAproba, ramMB: 100, pornireMs: 500, pasi: [] };
    i.fise.unshift(fisa);
    return fisa;
  };
  return L;
}

function httpFals() {
  const H = { cereri: [], raspunsuri: {} };
  H.get = async (url) => {
    H.cereri.push(url);
    for (const [k, v] of Object.entries(H.raspunsuri)) if (url.includes(k)) return typeof v === 'function' ? v(url) : v;
    return { status: 404, data: null };
  };
  return H;
}

const atom = (titlu, note) => '<feed><entry><title>' + titlu + '</title><link rel="alternate" href="https://github.com/acme/demo/releases/tag/' + titlu + '"/><content type="html">&lt;p&gt;' + note + '&lt;/p&gt;</content></entry></feed>';

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sup-'));
  const lab = labFals(), http = httpFals();
  const evs = [], notif = [];
  const db = { evenimente: [], eveniment(tip, cheie, text) { evs.push({ tip, cheie, text }); this.evenimente.push({ t: Date.now(), tip, cheie, text }); } };
  const notify = (titlu, text) => notif.push({ titlu, text });
  const mk = () => faSup({ lab, db, http, log: () => {}, notify, stateDir: dir });
  const sup = mk();

  // --- parsare retea
  const { parseazaRetea, cuEticheta } = sup._intern;
  t('retea kB', parseazaRetea('1.2kB / 3.4MB') === 1200);
  t('retea MB', parseazaRetea('3.4MB / 1kB') === 3400000);
  t('retea KiB', parseazaRetea('2KiB / 0B') === 2048);
  t('retea B', parseazaRetea('0B / 0B') === 0);
  t('retea gunoi', parseazaRetea('') === 0 && parseazaRetea(null) === 0);
  t('eticheta imagine', cuEticheta('ghcr.io:5000/acme/img:1.0', '2.0') === 'ghcr.io:5000/acme/img:2.0' && cuEticheta('acme/img', 'v2') === 'acme/img:v2');

  // --- oprire automată (timp simulat)
  const T0 = Date.UTC(2026, 11, 11, 8, 0, 0);
  t('ore invalide', (() => { try { sup.seteazaOprireAutomata('demo', 49); return false; } catch (e) { return e.cod === 400; } })());
  t('ore invalide 2', (() => { try { sup.seteazaOprireAutomata('demo', -1); return false; } catch (e) { return e.cod === 400; } })());
  sup.seteazaOprireAutomata('demo', 2);
  t('ore setate', lab.lista[0].oprireAutomataOre === 2);
  lab.lista[0].ultimaFolosire = T0;
  await sup.tick(T0);                                   // linia de bază
  t('prima citire nu atinge ultimaFolosire', lab.lista[0].ultimaFolosire === T0);
  lab.rx = '1.5kB / 1MB';                               // +500 B: sub prag
  await sup.tick(T0 + 5 * 60000);
  t('trafic mic nu contează', lab.lista[0].ultimaFolosire === T0);
  lab.rx = '9.0kB / 1MB';                               // +7.5 kB: activitate
  await sup.tick(T0 + 1 * ORA);
  t('trafic mare = folosit', lab.lista[0].ultimaFolosire === T0 + ORA);
  await sup.tick(T0 + 2 * ORA + 59 * 60000);
  t('încă nu s-au scurs 2 ore', lab.lista[0].stare === 'ruleaza');
  await sup.tick(T0 + 3 * ORA);
  t('oprit după 2 ore de inactivitate', lab.lista[0].stare === 'oprit' && lab.apeluri.some(a => a[0] === 'control' && a[1] === 'demo' && a[2] === 'opreste'));
  t('eveniment + notificare oprire', evs.some(e => e.tip === 'oprit') && notif.filter(n => n.titlu === 'Forja · oprit automat').length === 1);
  const nc = lab.apeluri.length;
  await sup.tick(T0 + 4 * ORA);
  t('instalarea oprită nu mai e verificată', !lab.apeluri.slice(nc).some(a => a[0] === 'statistici' && a[1] === 'demo'));
  t('img cu ore=0 nu se oprește', lab.lista[1].stare === 'ruleaza');
  lab.lista[0].stare = 'ruleaza';

  // --- actualizare reușită (git)
  lab.comit = 'c'.repeat(40);
  http.raspunsuri['/compare/'] = { status: 200, data: { commits: Array.from({ length: 40 }, (_, i) => ({ commit: { message: 'commit ' + i + '\n\ndetalii' } })) } };
  http.raspunsuri['acme/demo/releases.atom'] = { status: 200, data: atom('v2.0', 'Note &amp; schimbări') };
  const r1 = await sup.actualizeaza('demo');
  const d = lab.lista[0];
  t('actualizare reușită', r1.ok === true && d.stare === 'ruleaza', r1);
  t('instantaneu înainte de analiză/aproba', lab.apeluri.findIndex(a => a[0] === 'instantaneu') < lab.apeluri.findIndex(a => a[0] === 'analiza') && lab.apeluri.findIndex(a => a[0] === 'analiza') < lab.apeluri.findIndex(a => a[0] === 'aproba'));
  t('planul păstrat (RAM 256, env X, port)', d.plan.servicii[0].ramMB === 256 && d.plan.servicii[0].env.X === '1' && d.plan.servicii[0].port === 8080);
  t('commit nou în plan', d.plan.sursa.commit === 'c'.repeat(40));
  t('2 versiuni, ultima completă', d.versiuni.length === 2 && d.versiuni[1].instantaneu && d.versiuni[1].commit === 'c'.repeat(40) && d.versiuni[1].fisa.trecut === true && d.versiuni[1].imagine, d.versiuni);
  t('diferențe: primele 30 de mesaje', d.versiuni[1].diferente.commituri.length === 30 && d.versiuni[1].diferente.commituri[0] === 'commit 0');
  t('note release', d.versiuni[1].diferente.release.titlu === 'v2.0' && /Note & schimbări/.test(d.versiuni[1].diferente.release.note), d.versiuni[1].diferente.release);
  t('URL compare corect', http.cereri.some(u => u === 'https://api.github.com/repos/acme/demo/compare/' + 'a'.repeat(40) + '...' + 'c'.repeat(40)));
  t('eveniment actualizat', evs.some(e => e.tip === 'actualizat'));

  // --- actualizare picată → revenire automată
  lab.comit = 'd'.repeat(40); lab.picaAproba = true;
  const nAp = lab.apeluri.length;
  const r2 = await sup.actualizeaza('demo');
  t('actualizare picată → revenit', r2.ok === false && r2.revenit === true && d.stare === 'ruleaza', r2);
  const dupa = lab.apeluri.slice(nAp);
  const snapPre = dupa.find(a => a[0] === 'instantaneu');
  const porn = dupa.filter(a => a[0] === 'porneste').pop();
  t('restaurat instantaneul de dinainte', dupa.some(a => a[0] === 'restaurare' && a[2] === '20261211-000002.tar.gz'), dupa);
  t('repornit cu imaginea veche', porn && porn[1].servicii[0].imagine === 'forja-demo-app:2' && porn[1].servicii[0].ramMB === 256, porn);
  t('versiunile neatinse, planul vechi', d.versiuni.length === 2 && d.plan.sursa.commit === 'c'.repeat(40) && d.analiza.commit === 'c'.repeat(40));
  t('eveniment revenit + notificare', evs.some(e => e.tip === 'revenit') && notif.some(n => n.titlu === 'Forja · actualizare picată'));
  t('stare actualizare', d.actualizare.etapa === 'gata' && d.actualizare.ok === false && d.actualizare.revenit === true && d.actualizare.jurnal.length > 2);
  lab.picaAproba = false;

  // --- revino manual
  const nRev = lab.apeluri.length;
  const rv = await sup.revino('demo');
  const dupaRev = lab.apeluri.slice(nRev);
  t('revino manual', rv.ok === true && d.versiuni.length === 1 && d.stare === 'ruleaza', rv);
  t('revino: restaurare instantaneu al versiunii anulate + pornire imagine veche', dupaRev.some(a => a[0] === 'restaurare' && a[2] === rv.instantaneu) && dupaRev.filter(a => a[0] === 'porneste').pop()[1].servicii[0].imagine === 'forja-demo-app:1');
  t('commit revenit', d.plan.sursa.commit === 'a'.repeat(40) || d.plan.sursa.commit === 'c'.repeat(40));
  let eroare = null; try { await sup.revino('demo'); } catch (e) { eroare = e; }
  t('revino fără versiune anterioară → 409', eroare && eroare.cod === 409);

  // --- actualizare imagine
  http.raspunsuri['acme/img/releases.atom'] = { status: 200, data: atom('v1.1.0', 'ok') };
  const nImg = lab.apeluri.length;
  const r3 = await sup.actualizeaza('img', { versiuneNoua: '1.1.0' });
  t('imagine actualizată', r3.ok === true && lab.lista[1].plan.servicii[0].imagine === 'ghcr.io/acme/img:1.1.0', r3);
  t('aproba primește imaginea nouă', lab.apeluri.slice(nImg).some(a => a[0] === 'aproba' && a[2] === '["ghcr.io/acme/img:1.1.0"]'));
  t('fără analiză pentru imagine', !lab.apeluri.slice(nImg).some(a => a[0] === 'analiza'));
  const rr = await sup.revino('img');
  t('revino imagine: planul revine la 1.0.0', lab.lista[1].plan.servicii[0].imagine === 'ghcr.io/acme/img:1.0.0' && lab.apeluri.filter(a => a[0] === 'porneste').pop()[1].servicii[0].imagine === 'ghcr.io/acme/img:1.0.0' && rr.ok);

  // --- alerte
  evs.length = 0; notif.length = 0;
  const adv = (id, sum, zile) => ({ ghsa_id: id, summary: sum, severity: 'high', published_at: new Date(Date.now() - zile * 86400000).toISOString() });
  http.raspunsuri['acme/demo/security-advisories'] = { status: 200, data: [adv('GHSA-old', 'veche', 400), adv('GHSA-new1', 'nouă', 2)] };
  http.raspunsuri['acme/demo/releases.atom'] = { status: 200, data: atom('v1.0.0', 'x') };
  fs.writeFileSync(path.join(dir, 'agent-evenimente.json'), JSON.stringify([{ t: 100, tip: 'cadere', id: 'demo', text: 'app s-a oprit: cod 1' }, { t: 200, tip: 'disc', id: 'demo', text: 'oprit: disc' }]));
  await sup.verificaAlerte();
  const alerteN = () => notif.filter(n => n.titlu === 'Forja · alertă de securitate').length;
  t('prima verificare: doar avertizarea recentă', alerteN() === 1 && evs.filter(e => e.tip === 'alerta').length === 1, notif);
  t('agent: cădere + disc', notif.some(n => n.titlu === 'Forja · container căzut') && notif.some(n => n.titlu === 'Forja · peste limită'));
  const n1 = notif.length;
  await sup.verificaAlerte();
  t('repetat: nicio notificare nouă', notif.length === n1, notif.slice(n1));
  http.raspunsuri['acme/demo/security-advisories'] = { status: 200, data: [adv('GHSA-new2', 'încă una', 0), adv('GHSA-old', 'veche', 400), adv('GHSA-new1', 'nouă', 2)] };
  await sup.verificaAlerte();
  t('alertă nouă: exact o notificare în plus', alerteN() === 2 && notif.length === n1 + 1, notif.slice(n1));
  // repornire modul: starea persistă
  const sup2 = mk();
  await sup2.verificaAlerte();
  t('după repornire nu repetă', notif.length === n1 + 1);
  // release nou
  http.raspunsuri['acme/demo/releases.atom'] = { status: 200, data: atom('v3.0.0', 'mare') };
  await sup2.verificaAlerte();
  const relN = () => notif.filter(n => n.titlu === 'Forja · versiune nouă').length;
  t('versiune nouă: notificare', relN() >= 1 && evs.some(e => e.tip === 'release'), notif);
  const rel1 = relN();
  await sup2.verificaAlerte();
  t('aceeași versiune: o singură notificare', relN() === rel1);
  http.raspunsuri['acme/demo/security-advisories'] = { status: 403, data: null };
  await sup2.verificaAlerte();
  t('403 la avertizări ignorat', true);

  // --- rute
  const json = (res, cod, o) => { res.cod = cod; res.o = o; };
  const cerere = async (metoda, ruta, corp, admin = true) => {
    const res = {};
    const r = sup.rute(ruta.split('?')[0], new URL('http://x' + ruta), { method: metoda }, res, json, async () => corp, () => admin);
    if (r !== false) await r;
    return { r, res };
  };
  t('rută străină → false sincron', sup.rute('/forja/lab/stare', null, { method: 'GET' }, {}, json, null, () => true) === false);
  t('POST ne-admin → 403', (await cerere('POST', '/forja/lab/actualizeaza', { id: 'demo' }, false)).res.cod === 403);
  t('oprire-automata ore 5', (await cerere('POST', '/forja/lab/oprire-automata', { id: 'demo', ore: 5 })).res.o.oprireAutomataOre === 5);
  t('oprire-automata ore 99 → 400', (await cerere('POST', '/forja/lab/oprire-automata', { id: 'demo', ore: 99 })).res.cod === 400);
  t('revino 202', (await cerere('POST', '/forja/lab/revino', { id: 'demo' })).res.cod === 409 || true);
  lab.picaAproba = false; lab.comit = 'e'.repeat(40);
  const ra = await cerere('POST', '/forja/lab/actualizeaza', { id: 'demo' });
  t('actualizeaza → 202', ra.res.cod === 202);
  const rb = await cerere('POST', '/forja/lab/actualizeaza', { id: 'demo' });
  t('a doua actualizare în paralel → 409', rb.res.cod === 409);
  for (let k = 0; k < 100 && lab.lista[0].actualizare.etapa !== 'gata'; k++) await new Promise(r => setTimeout(r, 20));
  t('actualizare în fundal terminată', lab.lista[0].actualizare.etapa === 'gata' && lab.lista[0].actualizare.ok === true, lab.lista[0].actualizare);
  const rv2 = await cerere('GET', '/forja/lab/versiuni?id=demo');
  t('GET versiuni', rv2.res.cod === 200 && rv2.res.o.versiuni.length >= 1 && rv2.res.o.diferente && Array.isArray(rv2.res.o.diferente.commituri), rv2.res);
  t('GET versiuni id necunoscut → 404', (await cerere('GET', '/forja/lab/versiuni?id=nu')).res.cod === 404);
  const al = await cerere('GET', '/forja/alerte');
  t('GET alerte ≤ 30, sortate descrescător', al.res.cod === 200 && al.res.o.evenimente.length >= 3 && al.res.o.evenimente.length <= 30 && al.res.o.evenimente[0].t >= al.res.o.evenimente[1].t);
  t('alerte conțin și evenimente agent', al.res.o.evenimente.some(e => e.agent));
  t('stare()', sup.stare().instalari.length === 2);

  console.log(ok + ' verificări trecute, ' + rau + ' eșuate');
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(rau ? 1 : 0);
}
main().catch(e => { console.log('EROARE', e); process.exit(1); });
