'use strict';
// Rulare în container: copiază vitrina.js și nota.js în /tmp/forja-test-vitrina/ și test/vitrina.js lângă ele
//   docker exec mozaic node /tmp/forja-test-vitrina/test.js
// Face O SINGURĂ captură Chromium (example.com) și O SINGURĂ extragere og:image (github.com/louislam/uptime-kuma).
const fs = require('fs'), path = require('path');
const RAD = __dirname;
const mk = require(fs.existsSync(path.join(RAD, '..', 'vitrina.js')) ? path.join(RAD, '..', 'vitrina.js') : path.join(RAD, 'vitrina.js'));
const STATE = fs.mkdtempSync('/tmp/forja-vit-state-');
let ok = 0, rau = 0;
const t = (n, c, extra) => { if (c) ok++; else { rau++; console.log('ESEC:', n, extra === undefined ? '' : JSON.stringify(extra)); } };
const ZI = 86400000, acum = Date.now();

(async () => {
  // ---- lista din date false ----
  const P = (cheie, o) => ({ cheie, nume: cheie.split('/')[1], owner: 'o', url: 'https://example.com/' + cheie, descriere: 'd', stele: 10, categorii: [], gasit: acum - ZI, nota: { total: 60, componente: { impuls: { v: 50 } }, lipsa: [] }, ...o });
  const db = {
    proiecte: {
      'gh:o/hn-mare': P('gh:o/hn-mare', { vitrina: true, hn: { id: 1, puncte: 500, comentarii: 9, titlu: 'x' } }),
      'gh:o/hn-mic': P('gh:o/hn-mic', { vitrina: true, hn: { id: 2, puncte: 6, comentarii: 0, titlu: 'y' } }),
      'gh:o/nou-img': P('gh:o/nou-img', { imagine: 'https://example.com/i.png' }),
      'gh:o/nou-slab': P('gh:o/nou-slab', { imagine: 'https://example.com/i.png', nota: { total: 30, componente: {}, lipsa: [] } }),
      'gh:o/vechi-img': P('gh:o/vechi-img', { imagine: 'https://example.com/i.png', gasit: acum - 30 * ZI }),
      'gh:o/fara-img': P('gh:o/fara-img', {}),
      'gh:o/respins': P('gh:o/respins', { vitrina: true }),
      'gh:o/ascuns': P('gh:o/ascuns', { vitrina: true }),
    },
    pref: { reactii: { 'gh:o/respins': 'resping' } },
    seriaStele: () => [],
  };
  const V = mk({ db, http: null, log: m => console.log('log:', m), stateDir: STATE });
  V.ascunde('gh:o/ascuns');
  let l = V.lista({ limit: 30 }).map(p => p.cheie);
  t('lista: conținut', JSON.stringify(l.slice().sort()) === JSON.stringify(['gh:o/hn-mare', 'gh:o/hn-mic', 'gh:o/nou-img']), l);
  t('lista: sortare după puncte HN', l[0] === 'gh:o/hn-mare', l);
  t('lista: limit și de', V.lista({ de: 1, limit: 1 }).length === 1 && V.lista({ de: 1, limit: 1 })[0].cheie === l[1]);
  const x = V.lista({ limit: 1 })[0];
  t('lista: poster și hn', x.poster === '/api/forja/imagine?cheie=gh%3Ao%2Fhn-mare' && x.hn.puncte === 500, x.poster);
  V.ascunde('gh:o/ascuns', true);
  t('anulare ascundere', V.lista({}).some(p => p.cheie === 'gh:o/ascuns'));
  t('stare', typeof V.stare().capturiOra === 'number');
  t('imagine: cheie necunoscută', (await V.imagine('gh:nu/exista')) === null);

  // ---- validarea URL-urilor ----
  const { validare } = V._intern;
  const caz = [
    ['http://localhost/', false], ['http://127.0.0.1/', false], ['http://10.1.2.3/', false], ['http://192.168.1.5/', false],
    ['http://169.254.169.254/latest/meta-data/', false], ['file:///etc/passwd', false], ['http://[::1]/', false], ['https://example.com/', true],
  ];
  for (const [u, asteptat] of caz) { const r = await validare(u); t('validare ' + u, r.ok === asteptat, r); }

  // ---- og:image real (o singură cerere) ----
  const og = await V._intern.ogImage('https://github.com/louislam/uptime-kuma');
  console.log('og:image =', og);
  t('og:image extras', typeof og === 'string' && /^https:\/\//.test(og), og);
  t('ogDinHtml: relativ', V._intern.ogDinHtml('<meta content="/a.png" property="og:image">', 'https://x.ro/p/') === 'https://x.ro/a.png');

  // ---- captura Chromium reală (una singură) ----
  const c = await V._intern.captura('https://example.com', 'gh:o/captura');
  const dim = c ? fs.statSync(c.cale).size : 0;
  console.log('captură:', c && c.cale, dim, 'octeți');
  t('captură > 5 KB', !!c && dim > 5 * 1024, { c, dim });
  t('captură: tip png', c && c.tip === 'image/png');
  t('captură: fără dosare temporare rămase', fs.readdirSync(require('os').tmpdir()).filter(f => f.startsWith('forja-cap-')).length === 0 || (await new Promise(r => setTimeout(r, 1500)), fs.readdirSync(require('os').tmpdir()).filter(f => f.startsWith('forja-cap-')).length === 0));
  t('captură contorizată', V.stare().capturiOra === 1);

  fs.rmSync(STATE, { recursive: true, force: true });
  console.log(rau ? `ESEC: ${rau} din ${ok + rau}` : `OK: ${ok} verificări`);
  process.exit(rau ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
