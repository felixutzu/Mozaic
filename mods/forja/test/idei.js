'use strict';
// Teste unitare Forja/Idei, cu bus și db false: node test/idei.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const faIdei = require('../idei');

let ok = 0, rau = 0;
const t = (nume, cond, extra) => { if (cond) ok++; else { rau++; console.log('ESEC:', nume, extra === undefined ? '' : JSON.stringify(extra)); } };
const ZI = 86400000;
const asteapta = async (cond, ms = 3000) => { const s = Date.now(); while (!cond() && Date.now() - s < ms) await new Promise(r => setTimeout(r, 10)); };

function dbFals() {
  const acum = Date.now();
  const P = {
    'gh:a/unu': { cheie: 'gh:a/unu', nume: 'unu', owner: 'a', url: 'https://github.com/a/unu', stele: 500, categorii: ['ai'], limbaj: 'Python', topicuri: ['llm'], gasit: acum, nota: { total: 80, componente: {}, lipsa: [] } },
    'gh:b/doi': { cheie: 'gh:b/doi', nume: 'doi', owner: 'b', url: 'https://github.com/b/doi', stele: 90, categorii: ['cli'], limbaj: 'Go', topicuri: [], gasit: acum, nota: { total: 60, componente: {}, lipsa: [] } }
  };
  let salvari = 0;
  return { proiecte: P, pref: { invatat: {}, reactii: {} }, programeaza() { salvari++; }, get salvari() { return salvari; } };
}

const rasp = idei => '```json\n' + JSON.stringify(idei) + '\n```';
const idee = (titlu, ex) => ({ titlu, deCeAcum: 'De ce', existente: ex, diferit: 'Altfel', pasi: ['unu', 'doi', 'trei'], dificultate: 'ușor', resurse: { ramMB: 100, disc: '10 MB', gpu: true } });

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'idei-'));
  const db = dbFals();
  const apeluri = [];
  let coada = [];
  const creari = [];
  const bus = {
    chat: async o => { apeluri.push(o.models.join(',') + '|' + o.messages[0].content.length); const r = coada.shift(); return r === undefined ? { error: 'gol' } : r; },
    fabrica: { create: async o => { creari.push(o); return { id: 'fab1' }; } }
  };
  const logs = [];
  const idei = faIdei({ db, bus, log: m => logs.push(m), stateDir: dir });

  // parsare tolerantă
  const pz = idei._parseaza;
  t('parsare bloc json', Array.isArray(pz('Iată:\n```json\n[{"titlu":"x"}]\n```\nSucces')));
  t('parsare text în jur', pz('Răspuns: [{"titlu":"x"},] gata').length === 1);
  t('parsare obiect idei', pz('{"idei":[{"titlu":"x"}]}').length === 1);
  t('parsare gunoi', pz('nimic de aici') === null);

  // programeaza: luni 2026-12-14 (după 09:00 locale) vs marți
  const luni10 = Date.parse('2026-12-14T09:00:00Z');   // 11:00 la București
  t('programeaza luni 11:00', idei.programeaza(luni10) === true);
  t('programeaza luni 08:00', idei.programeaza(Date.parse('2026-12-14T06:00:00Z')) === false);
  t('programeaza marți', idei.programeaza(Date.parse('2026-12-15T12:00:00Z')) === false);

  // (a) validarea cheilor: o cheie falsă e scoasă, una cu alt registru de litere e acceptată
  coada = [{ text: rasp([idee('Prima', ['gh:a/unu', 'gh:nu/exista']), idee('A doua', ['GH:B/DOI'.toLowerCase()])]), model: 'cerebras' }];
  let r = idei.genereaza({ motiv: 'test' });
  t('răspunde imediat inCurs', r.inCurs === true);
  t('al doilea apel în curs nu pornește altul', idei.genereaza({}).inCurs === true);
  await asteapta(() => !idei.stare().inCurs);
  let l = idei.lista();
  t('2 idei', l.length === 2, l.length);
  const prima = l.find(i => i.titlu === 'Prima');
  t('cheie falsă scoasă', prima && prima.existente.length === 1 && prima.existente[0] === 'gh:a/unu', prima && prima.existente);
  t('nota atașată', prima.repouri[0].nota.total === 80);
  t('fără etichetă când are repo', prima.etichete.length === 0);
  t('gpu forțat false', prima.resurse.gpu === false);
  t('o singură cerere la model (totul valid)', apeluri.length === 1, apeluri);
  t('model întâi cele mari', apeluri[0].startsWith('cerebras,gemini-flash,mistral-large,openrouter'));
  t('persistat pe disc', JSON.parse(fs.readFileSync(path.join(dir, 'forja', 'idei.json'), 'utf8')).lista.length === 2);

  // limita de 10 minute
  let cod = 0; try { idei.genereaza({}); } catch (e) { cod = e.code; }
  t('a doua generare în 10 min → 429', cod === 429, cod);

  // reîncercare + etichetă: ambele răspunsuri fără chei valide
  const idei2 = faIdei({ db, bus, log() {}, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'idei-')) });
  apeluri.length = 0;
  coada = [{ text: rasp([idee('Fără', ['gh:fals/unu'])]), model: 'm' }, { text: rasp([idee('Fără', [])]), model: 'm' }];
  idei2.genereaza({});
  await asteapta(() => !idei2.stare().inCurs);
  l = idei2.lista();
  t('reîncercare făcută (2 cereri)', apeluri.length === 2, apeluri);
  t('eticheta „fără repo similar găsit”', l.length === 1 && l[0].etichete.includes('fără repo similar găsit'), l);

  // reîncercarea repară: a doua variantă are cheie validă
  const idei3 = faIdei({ db, bus, log() {}, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'idei-')) });
  apeluri.length = 0;
  coada = [{ text: rasp([idee('Xyz', [])]), model: 'm' }, { text: rasp([idee('Xyz', ['gh:b/doi'])]), model: 'm' }];
  idei3.genereaza({});
  await asteapta(() => !idei3.stare().inCurs);
  l = idei3.lista();
  if (!l.length) console.log(idei3.stare());
  t('reîncercare reușită', l.length === 1 && l[0].existente[0] === 'gh:b/doi' && !l[0].etichete.length, l);

  // rezervă pe local când modelele mari dau text fără JSON
  const idei4 = faIdei({ db, bus, log() {}, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'idei-')) });
  apeluri.length = 0;
  coada = [{ text: 'scuze, nu pot', model: 'm' }, { text: rasp([idee('Local', ['gh:a/unu'])]), model: 'local' }];
  idei4.genereaza({});
  await asteapta(() => !idei4.stare().inCurs);
  t('rezerva locală folosită', apeluri.length === 2 && apeluri[1].startsWith('local|') && idei4.lista().length === 1, apeluri);

  // eroare totală: stare cu eroare, fără blocaj
  const idei5 = faIdei({ db, bus, log() {}, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'idei-')) });
  coada = [];
  idei5.genereaza({});
  await asteapta(() => !idei5.stare().inCurs);
  t('eroare păstrată în stare', !!idei5.stare().ultimaEroare && idei5.lista().length === 0, idei5.stare());

  // reactie: resping învață −1 pe trăsăturile repo-urilor citate
  const id = prima.id;
  idei.reactie(id, 'resping');
  t('resping învață cat:ai −1', db.pref.invatat['cat:ai'] === -1, db.pref.invatat);
  t('resping învață lb:python −1', db.pref.invatat['lb:python'] === -1);
  t('resping învață tp:llm −1', db.pref.invatat['tp:llm'] === -1);
  t('repetarea nu dublează', (idei.reactie(id, 'resping'), db.pref.invatat['cat:ai'] === -1));
  idei.reactie(id, null);
  t('anularea restabilește', db.pref.invatat['cat:ai'] === undefined, db.pref.invatat);
  idei.reactie(id, 'salvez');
  t('salvez nu învață', db.pref.invatat['cat:ai'] === undefined && idei.lista().find(i => i.id === id).reactie === 'salvez');
  let c2 = 0; try { idei.reactie(id, 'altceva'); } catch (e) { c2 = e.code; }
  t('reacție necunoscută → 400', c2 === 400);
  let c3 = 0; try { idei.reactie('nu-exista', 'salvez'); } catch (e) { c3 = e.code; }
  t('idee inexistentă → 404', c3 === 404);

  // trimiteLaFabrica (doar cu bus fals)
  const f = await idei.trimiteLaFabrica(id);
  t('fabrica: id întors', f.fabricaId === 'fab1');
  t('fabrica: sursa și titlul', creari.length === 1 && creari[0].sursa === 'forja' && creari[0].titlu === 'Prima', creari);
  t('fabrica: detalii cu pași și URL', /1\. unu/.test(creari[0].detalii) && /github\.com\/a\/unu/.test(creari[0].detalii));
  t('fabrica: idee ≥ 4 caractere', creari[0].idee.length >= 4);
  const f2 = await idei.trimiteLaFabrica(id);
  t('fabrica: nu creează de două ori', creari.length === 1 && f2.fabricaId === 'fab1');
  t('fabricaId salvat', idei.lista().find(i => i.id === id).fabricaId === 'fab1');
  const faraFab = faIdei({ db, bus: { chat: bus.chat }, log() {}, stateDir: dir });
  let c4 = 0, m4 = ''; try { await faraFab.trimiteLaFabrica(id); } catch (e) { c4 = e.code; m4 = e.message; }
  t('fără bus.fabrica → 503', c4 === 503 && m4 === 'Fabrica nu e disponibilă', [c4, m4]);

  // rute
  const iesiri = [];
  const json = (res, cod, o) => iesiri.push([cod, o]);
  const bodyJson = async rq => rq.corp || {};
  t('rută străină → false sincron', idei.rute('/forja/stare', null, { method: 'GET' }, {}, json, bodyJson, true) === false);
  await idei.rute('/forja/idei', null, { method: 'GET' }, {}, json, bodyJson, false);
  t('GET /forja/idei pentru oricine', iesiri.at(-1)[0] === 200 && Array.isArray(iesiri.at(-1)[1].lista));
  await idei.rute('/forja/idei/reactie', null, { method: 'POST', corp: { id, reactie: 'resping' } }, {}, json, bodyJson, false);
  t('POST fără admin → 403', iesiri.at(-1)[0] === 403);
  await idei.rute('/forja/idei/reactie', null, { method: 'POST', corp: { id, reactie: 'resping' } }, {}, json, bodyJson, () => true);
  t('POST reactie admin', iesiri.at(-1)[0] === 200 && iesiri.at(-1)[1].ok);
  await idei.rute('/forja/idei/genereaza', null, { method: 'POST', corp: {} }, {}, json, bodyJson, true);
  t('genereaza prea curând → 429', iesiri.at(-1)[0] === 429, iesiri.at(-1));
  await idei.rute('/forja/idei/fabrica', null, { method: 'POST', corp: { id: 'x' } }, {}, json, bodyJson, true);
  t('fabrica idee inexistentă → 404', iesiri.at(-1)[0] === 404);

  console.log(rau ? `${rau} eșecuri, ${ok} reușite` : `idei: toate cele ${ok} teste au trecut`);
  process.exit(rau ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
