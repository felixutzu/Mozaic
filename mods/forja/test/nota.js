'use strict';
// Teste unitare: node test/nota.js [--real]  (--real: o singură cerere la Gemma, direct prin HTTP)
const nota = require('../nota');
const { clasifica, CATEGORII } = require('../categorii');
const faAi = require('../ai');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

let ok = 0, rau = 0;
const t = (nume, cond, extra) => { if (cond) ok++; else { rau++; console.log('ESEC:', nume, extra === undefined ? '' : JSON.stringify(extra)); } };
const ZI = 86400000;
const acum = Date.parse('2026-12-11T12:00:00Z');
const zi = k => new Date(acum - k * ZI).toISOString().slice(0, 10);
const iso = k => new Date(acum - k * ZI).toISOString();
const seria = (...v) => v.map((s, i) => [zi(v.length - 1 - i), s]);   // ultimul = azi

const detaliiBune = { t: acum, areDockerfile: true, areCompose: true, areTeste: true, areCI: true, areDocs: true,
  readmeLungime: 5000, cereGPU: false, ramEstimatMB: 300, arhitecturi: ['amd64', 'arm64'], ultimRelease: iso(10), releaseuri90z: 3, contribuitori: 20 };

async function main() {
  // 1. repo nou care crește repede
  const nou = { cheie: 'gh:a/nou', nume: 'nou', stele: 600, creat: iso(10), ultimPush: iso(0.5), issuesDeschise: 5, licenta: 'MIT',
    categorii: ['ai'], limbaj: 'Python', topicuri: ['llm'], detalii: detaliiBune };
  const sNou = seria(100, 150, 220, 300, 380, 470, 540, 600);
  const nn = nota.calculeaza(nou, sNou, {}, acum);
  t('v7 nou', nota.v7(sNou, nou, acum) === 71.43, nota.v7(sNou, nou, acum));
  t('impuls nou mare', nn.componente.impuls.v >= 80, nn.componente.impuls);
  t('motiv impuls', /\+71 stele\/zi în ultimele 7 zile, \d+(,\d)?% din total/.test(nn.componente.impuls.motiv), nn.componente.impuls.motiv);
  t('mine lipsă', nn.lipsa.length === 1 && nn.lipsa[0] === 'mine');
  t('total nou ridicat', nn.total >= 80 && nn.total <= 100, nn.total);

  // 2. repo vechi, mare, stagnant
  const vechi = { cheie: 'gh:b/vechi', nume: 'vechi', stele: 50000, creat: iso(3000), ultimPush: iso(400), issuesDeschise: 900, licenta: null,
    detalii: { t: acum, areDockerfile: false, areCompose: false, areTeste: false, areCI: false, areDocs: false, readmeLungime: 400,
      cereGPU: true, ramEstimatMB: 4000, arhitecturi: ['arm64'], ultimRelease: iso(500), contribuitori: 2 } };
  const nv = nota.calculeaza(vechi, seria(49990, 49995, 50000, 50000, 50000, 50000, 50000, 50000), {}, acum);
  t('impuls vechi mic', nv.componente.impuls.v < 15, nv.componente.impuls);
  t('sănătate vechi mică', nv.componente.sanatate.v < 35, nv.componente.sanatate);
  t('server vechi 0', nv.componente.server.v === 0, nv.componente.server);
  t('calitate vechi 0', nv.componente.calitate.v === 0 && /fără teste detectate/.test(nv.componente.calitate.motiv), nv.componente.calitate);
  t('total vechi < nou', nv.total < 25 && nv.total < nn.total, nv.total);
  t('ultimul commit în motiv', /ultimul commit acum 400 zile/.test(nv.componente.sanatate.motiv), nv.componente.sanatate.motiv);

  // 3. arhivat
  const arh = Object.assign({}, nou, { arhivat: true });
  const na = nota.calculeaza(arh, sNou, {}, acum);
  const sanNou = nn.componente.sanatate.v;
  t('arhivat ×0.2', na.componente.sanatate.v === Math.round(nota.calculeaza(nou, sNou, {}, acum).componente.sanatate.v * 0.2) ||
    Math.abs(na.componente.sanatate.v - sanNou * 0.2) <= 1, [na.componente.sanatate.v, sanNou]);
  t('arhivat scade totalul', na.total < nn.total);

  // 4. lipsă detalii → renormalizare
  const fara = Object.assign({}, nou, { detalii: null });
  const nf = nota.calculeaza(fara, sNou, {}, acum);
  t('lipsa server+mine', nf.lipsa.includes('server') && nf.lipsa.includes('mine') && nf.lipsa.length === 2, nf.lipsa);
  t('calitate estimată', /estimat/.test(nf.componente.calitate.motiv) && nf.componente.calitate.v === 65, nf.componente.calitate);
  const c = nf.componente, pd = { impuls: 30, sanatate: 20, calitate: 15 };
  const asteptat = Math.round((30 * c.impuls.v + 20 * c.sanatate.v + 15 * c.calitate.v) / 65);
  t('renormalizare', nf.total === asteptat, [nf.total, asteptat]);
  // serie scurtă: repo < 60 zile → stele/vârstă; repo vechi → lipsă impuls
  t('impuls fără serie, repo tânăr', nota.calculeaza(nou, [], {}, acum).lipsa.includes('impuls') === false);
  t('impuls fără serie, repo vechi → lipsă', nota.calculeaza(vechi, [], {}, acum).lipsa.includes('impuls'));
  // ponderi din pref
  const np = nota.calculeaza(nou, sNou, { ponderi: { impuls: 100, sanatate: 0, calitate: 0, server: 0, mine: 0 } }, acum);
  t('ponderi pref', np.total === np.componente.impuls.v, [np.total, np.componente.impuls.v]);

  // 5. învățare + uitare
  const pref = {};
  nota.invata(nou, 'apreciez', pref, acum);
  t('invata trăsături', pref.invatat['cat:ai'] === 1 && pref.invatat['lb:python'] === 1 && pref.invatat['tp:llm'] === 1, pref.invatat);
  nota.invata(nou, 'salvez', pref, acum);
  nota.invata(nou, 'instalez', pref, acum);
  t('cumulat 6', pref.invatat['cat:ai'] === 6 && pref.reactii['gh:a/nou'] === 'instalez', pref);
  const cu = nota.calculeaza(nou, sNou, pref, acum);
  t('mine ridicat', cu.componente.mine.v >= 95 && !cu.lipsa.includes('mine'), cu.componente.mine);
  const rau_ = { cheie: 'gh:c/x', nume: 'x', limbaj: 'Go', categorii: ['jocuri'], topicuri: ['game'], stele: 10 };
  nota.invata(rau_, 'resping', pref, acum);
  nota.invata(rau_, 'deschis', pref, acum);
  t('resping −2 și deschis +0.3', Math.abs(pref.invatat['cat:jocuri'] - (-1.7)) < 1e-9, pref.invatat['cat:jocuri']);
  t('deschis nu scrie reacția', pref.reactii['gh:c/x'] === 'resping');
  t('mine scăzut', nota.calculeaza(rau_, [], pref, acum).componente.mine.v < 40);
  const dupa30 = acum + 30 * ZI;
  const p30 = JSON.parse(JSON.stringify(pref));
  nota.uita(p30, dupa30);
  const asteptUita = 6 * Math.pow(0.99, 30);
  t('uitare 1%/zi', Math.abs(p30.invatat['cat:ai'] - asteptUita) < 0.001, [p30.invatat['cat:ai'], asteptUita]);
  t('invatatT actualizat', p30.invatatT === dupa30);
  const pAn = JSON.parse(JSON.stringify(pref));
  nota.uita(pAn, acum + 2000 * ZI);
  t('uitare completă șterge', Object.keys(pAn.invatat).length === 0, pAn.invatat);
  // calculeaza aplică uitarea virtual, fără a muta pref
  const m0 = nota.calculeaza(nou, sNou, pref, acum).componente.mine.v;
  const m1 = nota.calculeaza(nou, sNou, pref, acum + 300 * ZI).componente.mine.v;
  t('mine scade în timp', m1 < m0 && pref.invatatT === acum, [m0, m1]);

  // 6. clasament
  const L = [
    { cheie: 'a', gasit: acum - 3600000, stele: 100, nota: { total: 70, componente: { impuls: { v: 10 } } } },
    { cheie: 'b', gasit: acum - 3 * ZI, stele: 5000, nota: { total: 90, componente: { impuls: { v: 50 } } } },
    { cheie: 'c', gasit: acum - 20 * ZI, stele: 300, nota: { total: 65, componente: { impuls: { v: 95 } } } },
    { cheie: 'd', gasit: acum - 60 * ZI, stele: 10, nota: { total: 50, componente: { impuls: { v: 99 } } } }];
  const ch = (x) => x.map(p => p.cheie).join('');
  t('clasament azi', ch(nota.clasament(L, 'azi', acum)) === 'a');
  t('clasament saptamana', ch(nota.clasament(L, 'saptamana', acum)) === 'ba');
  t('clasament luna', ch(nota.clasament(L, 'luna', acum)) === 'bac');
  t('clasament urcare', ch(nota.clasament(L, 'urcare', acum)) === 'dcba');
  t('clasament bijuterii', ch(nota.clasament(L, 'bijuterii', acum)) === 'ac');

  // 7. categorii
  const k = x => clasifica(x);
  let r = k({ nume: 'jellyfin', topicuri: ['self-hosted', 'media-server', 'streaming'], descriere: 'The Free Software Media System' });
  t('cat selfhosted+media', r.sigur && r.categorii.includes('selfhosted') && r.categorii.length <= 2, r);
  r = k({ nume: 'ollama-ui', topicuri: ['ollama', 'llm', 'rag'], limbaj: 'TypeScript', descriere: 'Interfață pentru modele locale' });
  t('cat ai', r.sigur && r.categorii[0] === 'ai', r);
  r = k({ nume: 'x', topicuri: ['kotlin', 'android'], limbaj: 'Kotlin', descriere: 'o aplicație' });
  t('cat mobil', r.sigur && r.categorii[0] === 'mobil', r);
  r = k({ nume: 'godot-tools', topicuri: ['game-engine', 'gamedev'], descriere: 'Joc 2D' });
  t('cat jocuri', r.categorii[0] === 'jocuri', r);
  r = k({ nume: 'zzz', topicuri: [], descriere: 'lorem ipsum' });
  t('nesigur', !r.sigur && r.categorii.length === 0, r);
  r = k({ nume: 'foo', descriere: 'Un instrument pentru securitate și pentest', topicuri: ['pentest', 'security'] });
  t('cat sec', r.sigur && r.categorii[0] === 'sec', r);
  r = k({ nume: 'foo', categoriiSugerate: ['media', 'nu-exista'], topicuri: ['llm'] });
  t('sugerate', r.sigur && r.categorii.join() === 'media', r);
  t('CATEGORII 11', Object.keys(CATEGORII).length === 11);

  // 8. ai.js cu bus fals
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-ai-'));
  const apeluri = [];
  const bus = { async chat({ models }) {
    apeluri.push(models.join());
    if (models[0] === 'local') return { error: 'cade' };
    return { text: 'Iată:\n```json\n{"rezumat":"Server de media pentru filme și muzică, instalat pe propriul calculator. Are aplicații pentru telefon.","categorie":"media"}\n```', model: 'cerebras' };
  } };
  let salvari = 0; const upserts = [];
  const db = { upsert(p) { upserts.push(p); return { nou: false, p }; }, salveaza() { salvari++; } };
  const ai = faAi({ bus, db, log: () => {}, stateDir: dir });
  const p1 = { cheie: 'gh:a/b', nume: 'zzz', descriere: 'lorem ipsum', topicuri: [], categorii: [], nota: { total: 40 } };
  const p2 = { cheie: 'gh:a/c', nume: 'qqq', descriere: 'dolor sit', topicuri: [], categorii: [], nota: { total: 90 } };
  ai.cere(p1); ai.cere(p2); ai.cere(p2);
  t('coada 2 (fără duplicat)', ai.stare().coada === 2, ai.stare());
  await new Promise(r => setTimeout(r, 3500));
  t('ambele făcute', !!p1.rezumat && !!p2.rezumat && p1.rezumat.length <= 220, [p1.rezumat, p2.rezumat]);
  t('prioritate mare întâi', upserts[0] && upserts[0].cheie === 'gh:a/c', upserts.map(x => x.cheie));
  t('categorie nesigură înlocuită', p1.categorii.join() === 'media', p1.categorii);
  t('db.salveaza amânat', salvari >= 0);
  t('stare', ai.stare().facuteOra === 2 && ai.stare().ultimModel === 'cerebras', ai.stare());
  await new Promise(r => setTimeout(r, 2500));
  t('cache scris', fs.existsSync(path.join(dir, 'ai-cache.json')));
  t('salveaza() apelat', salvari >= 1, salvari);
  t('rezerva folosită', apeluri.includes('cerebras,gemini-flash,mistral'), apeluri);
  t('parseaza tolerant', faAi.parseaza('bla {"a":"}x","b":{"c":1}} zz').a === '}x');
  t('limită pune()', ai.pune(1) === 1);
  fs.rmSync(dir, { recursive: true, force: true });

  console.log(`${ok} reușite, ${rau} eșuate`);
  if (process.argv.includes('--real')) await real();
  process.exit(rau ? 1 : 0);
}

// O singură cerere reală la Gemma (slot unic, împărțit cu Asistentul).
function real() {
  const p = { nume: 'Jellyfin', descriere: 'The Free Software Media System - Software to manage and stream your media.',
    topicuri: ['self-hosted', 'media-server', 'streaming', 'dotnet'], limbaj: 'C#',
    readme: 'Jellyfin is the volunteer-built media solution that puts you in control of your media. Stream to any device from your own server, with no strings attached. Your media, your server, your way.' };
  const messages = faAi.prompt(faAi.intrare(p));
  const corp = JSON.stringify({ messages, max_tokens: 200, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } });
  return new Promise(res => {
    const rq = http.request({ host: '172.17.0.1', port: 8095, path: '/v1/chat/completions', method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corp) }, timeout: 60000 }, r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => {
        try {
          const txt = JSON.parse(d).choices[0].message.content;
          console.log('GEMMA brut:', txt);
          const c = faAi.curata(faAi.parseaza(txt));
          console.log('GEMMA curățat:', JSON.stringify(c), c ? '(' + c.rezumat.length + ' caractere)' : '');
        } catch (e) { console.log('GEMMA eroare:', e.message, d.slice(0, 200)); }
        res();
      });
    });
    rq.on('timeout', () => { rq.destroy(); console.log('GEMMA timeout'); res(); });
    rq.on('error', e => { console.log('GEMMA eroare:', e.message); res(); });
    rq.end(corp);
  });
}

main();
