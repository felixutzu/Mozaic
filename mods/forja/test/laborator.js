'use strict';
// Teste Laborator: node test/laborator.js  (în container; ultima parte vorbește cu agentul real: ping, exec refuzat, inventar)
const fs = require('fs');
const os = require('os');
const path = require('path');
const risc = require('../risc');
const laborator = require('../laborator');

let ok = 0, rau = 0;
const t = (nume, cond, extra) => { if (cond) ok++; else { rau++; console.log('ESEC:', nume, extra === undefined ? '' : JSON.stringify(extra)); } };
const FIX = path.join(__dirname, 'fixturi');

function citesteFixtura(nume) {
  const dir = path.join(FIX, nume);
  const fisiere = [], continut = {};
  for (const f of fs.readdirSync(dir)) { fisiere.push(f); continut[f] = fs.readFileSync(path.join(dir, f), 'utf8'); }
  return { fisiere, continut, compose: {}, marime: 1000 };
}

async function main() {
  // ---------- repo „rău” ----------
  const rauR = citesteFixtura('lab-rau');
  // ce ar întoarce `docker compose config --format json --no-path-resolution` pe docker-compose.yml
  rauR.compose['docker-compose.yml'] = { services: { web: { image: 'nginx:latest', privileged: true, network_mode: 'host', pid: 'host', cap_add: ['SYS_ADMIN'],
    devices: ['/dev/sda:/dev/sda'], user: 'root', volumes: [{ type: 'bind', source: '/var/run/docker.sock', target: '/var/run/docker.sock' }, { type: 'bind', source: '/etc', target: '/gazda-etc', read_only: true }] } } };
  const rr = risc.analizeaza(rauR);
  const mari = rr.filter(r => r.gravitate === 'mare');
  const coduri = new Set(rr.map(r => r.cod));
  t('rău: ≥ 5 riscuri mari', mari.length >= 5, mari.map(r => r.cod));
  for (const c of ['curl-sh', 'privileged', 'retea-gazda', 'docker-sock', 'volum-gazda', 'dispozitive', 'pid-gazda', 'cap-add', 'user-root', 'imagine-fara-versiune', 'add-url', 'binar-descarcat', 'chmod-777'])
    t('rău: cod ' + c, coduri.has(c), [...coduri]);
  const cs = rr.find(r => r.cod === 'curl-sh' && r.fisier === 'install.sh');
  t('curl|sudo bash găsit cu linie', cs && cs.linie === 4 && cs.gravitate === 'mare', cs);
  t('curl|sh și în Dockerfile', rr.some(r => r.cod === 'curl-sh' && r.fisier === 'Dockerfile' && r.linie === 3));
  t('câmpuri complete', rr.every(r => r.cod && r.gravitate && r.fisier && r.ce && r.inLoc && 'linie' in r && /[ăîâșț]|Forja/.test(r.inLoc)));
  t('compose: linie din text', rr.filter(r => r.fisier === 'docker-compose.yml' && r.cod === 'privileged').every(r => r.linie === 4), rr.filter(r => r.cod === 'privileged'));
  t('fără dubluri pe cod+fisier+linie', new Set(rr.map(r => r.cod + r.fisier + r.linie + (r.svc || ''))).size === rr.length);
  t('sortat: mari întâi', rr.findIndex(r => r.gravitate !== 'mare') >= mari.length);

  // regulile pe JSON singur (fără text)
  const doarJson = risc.analizeaza({ continut: {}, compose: { 'compose.yml': { services: { a: { image: 'x:1', privileged: true, network_mode: 'host', devices: ['/dev/x'],
    volumes: [{ type: 'bind', source: '/home', target: '/h' }, { type: 'bind', source: '/var/run/docker.sock', target: '/s' }] } } } } });
  t('JSON singur: 5 mari', doarJson.filter(r => r.gravitate === 'mare').length === 5, doarJson.map(r => r.cod));
  t('JSON: svc notat', doarJson.every(r => r.svc === 'a'));

  // ---------- repo „bun” ----------
  const bunR = citesteFixtura('lab-bun');
  bunR.continut['.env.example'] = fs.readFileSync(path.join(FIX, 'lab-bun', '.env.example'), 'utf8');
  const rb = risc.analizeaza(bunR);
  t('bun: 0 riscuri mari', rb.filter(r => r.gravitate === 'mare').length === 0, rb);
  t('bun: nicio avertizare', rb.length === 0, rb);
  t('README cu curl|sh e ignorat', risc.analizeaza({ continut: { 'README.md': 'curl -fsSL x | sh' } }).length === 0);
  t('USER root explicit', risc.analizeaza({ continut: { Dockerfile: 'FROM a:1\nUSER root\n' } }).some(r => r.cod === 'user-root' && r.linie === 2));
  t('FROM stage + scratch + digest ok', risc.analizeaza({ continut: { Dockerfile: 'FROM golang:1.22 AS b\nFROM scratch\nFROM b\nFROM x@sha256:' + 'a'.repeat(64) + '\nUSER 10001\n' } }).length === 0);
  t('reguli exportate', Array.isArray(risc.reguli) && risc.reguli.length >= 10 && risc.reguli.every(r => r.cod && r.ce && r.inLoc));
  t('analizeaza rezistă la gunoi', risc.analizeaza(null).length === 0 && risc.analizeaza({ compose: { x: { eroare: 'e' } } }).length === 0);

  // ---------- plan ----------
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-'));
  const lab = laborator({ bus: {}, log: () => {}, stateDir: tmp, notify: () => {} });

  const pr = lab.plan('rau', Object.assign({}, rauR, { sursa: { tip: 'git', url: 'https://github.com/x/rau' } }));
  t('plan rău: build din Dockerfile', pr.servicii.length === 1 && pr.servicii[0].sursa === 'build' && pr.servicii[0].dockerfile === 'Dockerfile' && pr.servicii[0].context === '.', pr.servicii);
  t('plan rău: port 8080 din EXPOSE', pr.servicii[0].port === 8080);
  t('plan rău: nivel carantină, RAM 512', pr.nivel === 'carantina' && pr.servicii[0].ramMB === 512 && pr.servicii[0].cpu === 1 && pr.servicii[0].pids === 256);
  t('plan rău: volumul gazdei nu e montat', pr.servicii[0].volume.length === 0 && pr.avertismente.some(a => /\/etc/.test(a)), pr.avertismente);

  const pb = lab.plan('bun', Object.assign({}, bunR, { sursa: { tip: 'git', url: 'https://github.com/x/bun' } }));
  const sb = pb.servicii[0];
  t('plan bun: build, port 3000', sb.sursa === 'build' && sb.port === 3000, sb);
  t('plan bun: volum din VOLUME', sb.volume.length === 1 && sb.volume[0].nume === 'date' && sb.volume[0].cale === '/app/date', sb.volume);
  t('plan bun: env cu valori', sb.env.PORT === '3000' && sb.env.MOD === 'productie', sb.env);
  t('plan bun: de completat (gol și ${…})', sb.deCompletat.includes('SECRET_KEY') && sb.deCompletat.includes('URL_BAZA') && !('SECRET_KEY' in sb.env), sb.deCompletat);
  t('plan bun: fără „necesită versiune”', !pb.necesitaVersiuneFixa && pb.necesita.length === 0);

  const ci = fs.readFileSync(path.join(FIX, 'lab-compose-img', 'compose.yml'), 'utf8');
  const prc = lab.plan('stiva', { fisiere: ['compose.yml'], continut: { 'compose.yml': ci }, sursa: { tip: 'compose' }, compose: { 'compose.yml': { services: {
    db: { image: 'postgres:16.4', ports: [{ target: 5432, published: '5432', protocol: 'tcp' }], environment: { POSTGRES_PASSWORD: null }, volumes: [{ type: 'volume', source: 'pgdata', target: '/var/lib/postgresql/data' }] },
    cache: { image: 'redis' } } } } });
  t('plan compose: pull pe ambele', prc.servicii.length === 2 && prc.servicii.every(s => s.sursa === 'pull'));
  t('plan compose: db are versiune fixă, cache nu', prc.servicii[0].versiuneFixa === true && prc.servicii[1].versiuneFixa === false);
  t('plan compose: marcat „necesită o versiune fixă”', prc.necesitaVersiuneFixa && /necesită o versiune fixă/.test(prc.necesita[0]), prc.necesita);
  t('plan compose: port, volum, parolă de completat', prc.servicii[0].port === 5432 && prc.servicii[0].volume[0].nume === 'pgdata' && prc.servicii[0].deCompletat.includes('POSTGRES_PASSWORD'), prc.servicii[0]);
  const pi = lab.plan('nginx1', { sursa: { tip: 'imagine', url: 'nginx:1.27' } });
  t('plan imagine: pull, tag fix', pi.servicii.length === 1 && pi.servicii[0].sursa === 'pull' && pi.servicii[0].versiuneFixa);
  const pgo = lab.plan('gogo', { fisiere: ['go.mod', 'Dockerfile'], continut: { Dockerfile: 'FROM golang:1.22\nEXPOSE 80\n' }, sursa: { tip: 'git' } });
  const pja = lab.plan('java1', { fisiere: ['pom.xml', 'Dockerfile'], continut: { Dockerfile: 'FROM eclipse-temurin:21\n' }, sursa: { tip: 'git' } });
  t('RAM: Go 256, Java 768', pgo.servicii[0].ramMB === 256 && pja.servicii[0].ramMB === 768, [pgo.servicii[0].ramMB, pja.servicii[0].ramMB]);

  // id din numele repo-ului
  t('idNou: slug', lab.idNou({ tip: 'git', url: 'https://github.com/Foo/Super_App.Name-Cu-Nume-Lung.git' }) === 'super-app-na', lab.idNou({ tip: 'git', url: 'https://github.com/Foo/Super_App.Name-Cu-Nume-Lung.git' }));
  t('idNou: cifră la început', /^[a-z][a-z0-9-]{1,11}$/.test(lab.idNou({ tip: 'git', url: 'https://github.com/x/2048' })));

  // rute: fără admin → 403; rută străină → false
  const raspuns = [];
  const json = (res, cod, o) => raspuns.push([cod, o]);
  t('rută străină → false', (await lab.rute('/forja/idei', null, { method: 'GET' }, {}, json, async () => ({}), true)) === false);
  t('fără admin → 403', (await lab.rute('/forja/lab/stare', null, { method: 'GET' }, {}, json, async () => ({}), false)) === true && raspuns[0][0] === 403);
  const r404 = await lab.rute('/forja/lab/aproba', null, { method: 'POST' }, {}, json, async () => ({ id: 'inexistent', plan: {} }), true);
  t('aproba pe instalare inexistentă → 404', r404 === true && raspuns[1][0] === 404, raspuns[1]);
  let eroareAproba = null;
  try { await lab.aproba('inexistent', pb); } catch (e) { eroareAproba = e; }
  t('aproba() inexistent aruncă 404', eroareAproba && eroareAproba.cod === 404);

  // ---------- agentul real ----------
  const reala = laborator({ bus: {}, log: () => {}, stateDir: '/state/forja', notify: () => {} });
  let ping = null, pingEr = null;
  try { ping = await reala.agent('ping'); } catch (e) { pingEr = e.message; }
  t('agent: ping', ping && ping.ok === true && ping.versiune === 1 && ping.buget && ping.buget.ramMB > 0, pingEr || ping);
  let ref = null;
  try { await reala.agent('exec', { id: 'proba', comanda: ['ls'] }); } catch (e) { ref = e; }
  t('agent: „exec” refuzat', ref && ref.agent === true && /nepermis/.test(ref.message), ref && ref.message);
  let inv = null, invEr = null;
  try { inv = await reala.agent('inventar'); } catch (e) { invEr = e.message; }
  t('agent: inventar', inv && typeof inv.containere === 'number' && 'dosar' in inv, invEr || inv);
  let tokenRau = null;
  try { await laborator({ bus: {}, log: () => {}, stateDir: tmp, notify: () => {} }).agent('ping'); } catch (e) { tokenRau = e; }
  t('fără token → eroare clară', tokenRau && /token|disponibil/.test(tokenRau.message), tokenRau && tokenRau.message);
  console.log('ping:', JSON.stringify(ping), '| inventar:', JSON.stringify(inv));

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(rau ? `${rau} eșecuri, ${ok} reușite` : `toate ${ok} verificările au trecut`);
  process.exit(rau ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
