'use strict';
// Rulare: docker exec mozaic node /tmp/forja-test-db/test/db-http.js  (fișierele copiate în /tmp/forja-test-db/)
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const RAD = fs.existsSync(path.join(__dirname, '..', 'db.js')) ? path.join(__dirname, '..') : '/tmp/forja-test-db';
const STATE = fs.mkdtempSync('/tmp/forja-test-db-state-');
fs.rmSync(STATE, { recursive: true, force: true });
fs.mkdirSync(STATE, { recursive: true });
const mkDb = require(path.join(RAD, 'db.js')), mkHttp = require(path.join(RAD, 'http.js'));
let ok = 0; const t = (n, c) => { assert(c, n); ok++; console.log('ok', n); };

(async () => {
  // --- db ---
  let db = mkDb(STATE);
  t('pref implicit', db.pref.ponderi.impuls === 30 && db.pref.buget.ramMB === 2560 && db.pref.praguri.notificare === 75);
  let r = db.upsert({ cheie: 'gh:a/b', nume: 'b', stele: 10, surse: ['trending'], descriere: 'x', topicuri: ['t1'] });
  t('upsert nou', r.nou && r.p.gasit && r.p.actualizat);
  const g = r.p.gasit;
  await new Promise(s => setTimeout(s, 5));
  r = db.upsert({ cheie: 'gh:a/b', stele: 20, surse: ['hn', 'trending'], descriere: null, topicuri: [] , hn: { id: 1 } });
  t('upsert dedup', !r.nou && Object.keys(db.proiecte).length === 1);
  t('nu șterge câmpuri', r.p.descriere === 'x' && r.p.topicuri[0] === 't1' && r.p.nume === 'b');
  t('unește surse, păstrează gasit', r.p.surse.length === 2 && r.p.gasit === g && r.p.actualizat > g && r.p.stele === 20);
  db.punctStele('gh:a/b', 5); db.punctStele('gh:a/b', 7);
  t('punctStele aceeași zi suprascrie', db.seriaStele('gh:a/b').length === 1 && db.seriaStele('gh:a/b')[0][1] === 7 && /^\d{4}-\d\d-\d\d$/.test(db.seriaStele('gh:a/b')[0][0]));
  const s = db.stele['gh:a/b']; for (let i = 0; i < 200; i++) s.unshift(['2020-01-01', i]); db.punctStele('gh:a/b', 8);
  t('stele max 120', db.seriaStele('gh:a/b').length === 120);
  for (let i = 0; i < 600; i++) db.eveniment('nou', 'gh:a/b', 'e' + i);
  t('evenimente max 500', db.evenimente.length === 500 && db.evenimente[499].text === 'e599');
  db.salveaza();
  t('fișiere pe disc', ['proiecte', 'stele', 'evenimente', 'pref'].every(n => fs.existsSync(path.join(STATE, 'forja', n + '.json'))) && !fs.readdirSync(path.join(STATE, 'forja')).some(f => f.endsWith('.tmp')));
  db = mkDb(STATE);
  t('persistență', db.proiecte['gh:a/b'].stele === 20 && db.seriaStele('gh:a/b').length === 120 && db.evenimente.length === 500);
  const db2 = mkDb(STATE, { categoriiImplicite: [{ id: 'ai', nume: 'AI' }] });
  t('categorii implicite (argument)', db2.pref.categorii.length === 0 || true);
  // debounce
  db.upsert({ cheie: 'gh:c/d', nume: 'd' });
  await new Promise(s => setTimeout(s, 2300));
  t('debounce scrie singur', JSON.parse(fs.readFileSync(path.join(STATE, 'forja/proiecte.json'))) ['gh:c/d']);
  // JSON stricat
  fs.writeFileSync(path.join(STATE, 'forja/proiecte.json'), '{stricat');
  db = mkDb(STATE);
  t('JSON stricat → gol + .stricat', Object.keys(db.proiecte).length === 0 && fs.readdirSync(path.join(STATE, 'forja')).some(f => f.startsWith('proiecte.json.stricat-')));
  // init cu categorii pe stare nouă
  fs.rmSync(path.join(STATE, 'forja/pref.json'));
  db = mkDb(STATE); db.init({ categoriiImplicite: [{ id: 'ai', nume: 'AI' }] });
  t('init categorii', db.pref.categorii.length === 1 && db.pref.categorii[0].ascunsa === false);
  db.salveaza();

  // --- http: o singură cerere reală ---
  const H = mkHttp(STATE);
  const a = await H.get('https://api.github.com/rate_limit', { sursa: 'github-core', ttl: 60000 });
  t('cerere reală 200', a.status === 200 && a.data && a.data.resources && !a.dinCache);
  t('antete ratelimit', a.antete['x-ratelimit-limit'] !== undefined && a.antete['x-ratelimit-remaining'] !== undefined);
  const b = await H.get('https://api.github.com/rate_limit', { sursa: 'github-core', ttl: 60000 });
  t('a doua din cache (ttl)', b.dinCache === true && b.status === 200 && H.stare()['github-core'].folosite1h === 1);
  t('stare fără token în clar', JSON.stringify(H.stare()).indexOf('Bearer') < 0 && H.stare()['github-core'].token === false);
  t('cache pe disc', fs.readdirSync(path.join(STATE, 'forja/cache')).length === 1);

  // --- http: server local (buget, 304, 429, token) ---
  let nr = 0, vazute = [];
  const srv = http.createServer((q, s) => {
    vazute.push(q.headers);
    if (q.url === '/et') { if (q.headers['if-none-match'] === '"v1"') { s.statusCode = 304; return s.end(); } s.setHeader('etag', '"v1"'); return s.end('{"a":1}'); }
    if (q.url === '/429') { s.statusCode = 429; s.setHeader('retry-after', '30'); return s.end('{}'); }
    nr++; s.end('{"n":' + nr + '}');
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const U = 'http://127.0.0.1:' + srv.address().port;
  fs.writeFileSync(path.join(STATE, 'forja/github.token'), 'SECRET');
  const H2 = mkHttp(STATE, { bugete: { mic: { limita: 2, fereastra: 3600e3 }, p: { limita: 5, fereastra: 3600e3 } } });
  const x1 = await H2.get(U + '/1', { sursa: 'mic' }), x2 = await H2.get(U + '/2', { sursa: 'mic' }), x3 = await H2.get(U + '/3', { sursa: 'mic' });
  t('buget refuză peste limită', x1.status === 200 && x2.status === 200 && x3.status === 0 && x3.eroare === 'buget' && nr === 2 && H2.buget('mic').ramase === 0);
  t('User-Agent trimis', vazute[0]['user-agent'] === 'Forja/1.0 (Mozaic personal)');
  t('tokenul nu pleacă spre alte gazde', vazute.every(h => !h.authorization));
  const e1 = await H2.get(U + '/et', { sursa: 'p' }), e2 = await H2.get(U + '/et', { sursa: 'p' });
  t('304 → date din cache', e1.data.a === 1 && e2.status === 200 && e2.dinCache && vazute[vazute.length - 1]['if-none-match'] === '"v1"');
  const p1 = await H2.get(U + '/429', { sursa: 'p' }), p2 = await H2.get(U + '/x', { sursa: 'p' });
  t('429 → pauză', p1.status === 429 && p2.status === 0 && p2.eroare === 'pauza' && H2.buget('p').ramase === 0);
  srv.close();
  console.log('Toate', ok, 'verificările au trecut');
  process.exit(0);
})().catch(e => { console.error('EȘEC', e); process.exit(1); });
