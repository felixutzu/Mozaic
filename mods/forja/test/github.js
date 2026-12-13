'use strict';
// Test unitar pentru surse/github.js, doar cu fixturi salvate (fără rețea).
// Rulare în container: node /tmp/forja-test-github/test/github.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const FX = path.join(__dirname, 'fixturi');
const citeste = (f) => fs.readFileSync(path.join(FX, f), 'utf8');

const cereri = [];
let raspunsuri = {};
const http = {
  async get(url, opt) {
    cereri.push({ url, sursa: opt && opt.sursa });
    for (const [re, r] of raspunsuri.lista || []) if (re.test(url)) return typeof r === 'function' ? r(url) : r;
    return { status: 404, data: null, antete: {}, dinCache: false };
  },
  stare: () => ({ 'github-core': { ramase: 50, folosite1h: 0, token: false } }),
};
const ok = (data) => ({ status: 200, data, antete: {}, dinCache: false });

const gh = require('../surse/github.js')({ http, db: {}, log: () => {} });
let nr = 0;
const t = (nume, f) => f().then(() => { nr++; console.log('ok  ', nume); }, (e) => { console.error('EȘEC', nume, '\n', e.stack); process.exit(1); });

(async () => {
  const cautare = JSON.parse(citeste('gh-cautare.json'));
  raspunsuri.lista = [
    [/api\.github\.com\/search\/repositories/, () => ok(cautare)],
    [/github\.com\/trending\?since=daily/, ok(citeste('gh-trending.html'))],
    [/api\.github\.com\/repos\/louislam\/uptime-kuma\/git\/trees/, ok(JSON.parse(citeste('gh-tree.json')))],
    [/api\.github\.com\/repos\/louislam\/uptime-kuma$/, ok(JSON.parse(citeste('gh-repo.json')))],
    [/raw\.githubusercontent\.com\/louislam\/uptime-kuma\/HEAD\/README\.md/, ok(citeste('gh-readme.md'))],
    [/github\.com\/louislam\/uptime-kuma\/releases\.atom/, ok(citeste('gh-releases.atom'))],
  ];

  await t('colecteaza: ≤ 3 căutări, chei minuscule, câmpuri', async () => {
    const lista = await gh.colecteaza();
    const cautari = cereri.filter((c) => c.sursa === 'github-search');
    assert.strictEqual(cautari.length, 3);
    assert.ok(lista.length > 0);
    for (const p of lista) {
      assert.ok(/^gh:[^A-Z]+\/[^A-Z]+$/.test(p.cheie) || p.cheie === p.cheie.toLowerCase(), p.cheie);
      assert.deepStrictEqual(p.surse, ['github-search']);
      assert.strictEqual(typeof p.stele, 'number');
      assert.ok(p.url.startsWith('https://github.com/'));
      assert.ok(p.licenta === null || p.licenta !== 'NOASSERTION');
      assert.ok(Array.isArray(p.topicuri));
    }
    assert.strictEqual(new Set(lista.map((p) => p.cheie)).size, lista.length, 'fără dubluri');
  });

  await t('colecteaza: rotația avansează', async () => {
    cereri.length = 0;
    await gh.colecteaza();
    const q1 = cereri.map((c) => decodeURIComponent(c.url.split('q=')[1].split('&')[0]));
    assert.ok(q1.some((q) => /language:/.test(q)), q1.join(' | '));
    assert.ok(!/^created:>/.test(q1[0]));
  });

  await t('colecteaza: rotația persistă între instanțe (repornire)', async () => {
    const os = require('os');
    const sd = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-rot-'));
    const rulaza = async () => {
      cereri.length = 0;
      await require('../surse/github.js')({ http, db: {}, log: () => {}, stateDir: sd }).colecteaza();
      return cereri.map((c) => decodeURIComponent(c.url.split('q=')[1].split('&')[0])).join('|');
    };
    const a = await rulaza(), b = await rulaza();
    assert.notStrictEqual(a, b);
  });

  await t('colecteaza: buget epuizat => listă goală, fără excepție', async () => {
    const vechi = raspunsuri.lista;
    raspunsuri.lista = [[/./, { status: 0, data: null, eroare: 'buget' }]];
    assert.deepStrictEqual(await gh.colecteaza(), []);
    raspunsuri.lista = vechi;
  });

  await t('trending daily', async () => {
    const l = await gh.trending('daily');
    assert.ok(l.length >= 10, 'n=' + l.length);
    const p = l[0];
    assert.strictEqual(p.cheie, 'gh:mksglu/context-mode');
    assert.strictEqual(p.owner, 'mksglu');
    assert.strictEqual(p.repo, 'context-mode');
    assert.ok(p.descriere.startsWith('Free, local plugin'));
    assert.strictEqual(p.limbaj, 'JavaScript');
    assert.strictEqual(p.stele, 36348);
    assert.strictEqual(p.forkuri, 2470);
    assert.strictEqual(p.trendingCastig, 469);
    assert.deepStrictEqual(p.surse, ['trending']);
    for (const x of l) assert.ok(/^gh:[^/]+\/[^/]+$/.test(x.cheie) && x.trendingCastig > 0, x.cheie);
    const c = cereri[cereri.length - 1];
    assert.strictEqual(c.sursa, 'trending');
  });

  await t('detalii uptime-kuma', async () => {
    cereri.length = 0;
    const d = await gh.detalii({ cheie: 'gh:louislam/uptime-kuma', owner: 'louislam', repo: 'uptime-kuma' }, { acum: Date.parse('2026-12-11T12:00:00Z') });
    assert.deepStrictEqual(cereri.map((c) => c.sursa), ['github-core', 'github-core', 'raw', 'raw']);
    const x = d.detalii;
    assert.strictEqual(x.areDockerfile, true);
    assert.strictEqual(x.areCompose, true);
    assert.strictEqual(x.areTeste, true);
    assert.strictEqual(x.areCI, true);
    assert.strictEqual(x.areDocs, true);
    assert.ok(x.readmeLungime > 1500);
    assert.strictEqual(x.cereGPU, false);
    assert.strictEqual(x.ramEstimatMB, 384);
    assert.deepStrictEqual(x.arhitecturi, ['amd64']);
    assert.strictEqual(x.contribuitori, null);
    assert.ok(/^2026-/.test(x.ultimRelease), x.ultimRelease);
    assert.ok(x.releaseuri90z >= 1);
    assert.ok(d.imagine && /^https?:\/\//.test(d.imagine) && !/shields\.io/.test(d.imagine), d.imagine);
    assert.ok(d.readmeInceput.length > 200 && d.readmeInceput.length <= 1500);
    assert.ok(!/<[a-z]|!\[|shields\.io/i.test(d.readmeInceput), d.readmeInceput.slice(0, 200));
    assert.strictEqual(d.stele > 50000, true);
    assert.strictEqual(d.licenta, 'MIT');
  });

  await t('detalii: README 404 => încearcă readme.md apoi README.rst; fără nimic => null', async () => {
    cereri.length = 0;
    raspunsuri.lista = [];
    assert.strictEqual(await gh.detalii({ owner: 'a', repo: 'b' }), null);
    const raw = cereri.filter((c) => c.sursa === 'raw').map((c) => c.url.split('/HEAD/')[1] || 'atom');
    assert.deepStrictEqual(raw.slice(0, 3), ['README.md', 'readme.md', 'README.rst']);
  });

  await t('detalii: README doar rst, arbore trunchiat', async () => {
    raspunsuri.lista = [
      [/trees/, ok({ truncated: true, tree: [{ path: 'src', type: 'tree' }, { path: 'src/main_test.go', type: 'blob' }, { path: 'cmd/x/Dockerfile', type: 'blob' }] })],
      [/README\.rst/, ok('Needs 2 GB of RAM and CUDA. ![x](docs/shot.png)')],
      [/\/repos\/a\/b$/, ok({ full_name: 'a/b', name: 'b', owner: { login: 'a' }, language: 'Go', license: { spdx_id: 'NOASSERTION' }, html_url: 'https://github.com/a/b', homepage: '' })],
    ];
    const d = await gh.detalii({ owner: 'a', repo: 'b' });
    assert.strictEqual(d.detalii.areTeste, true);
    assert.strictEqual(d.detalii.areDockerfile, true);
    assert.strictEqual(d.detalii.areCI, false);
    assert.strictEqual(d.detalii.ramEstimatMB, 2048);
    assert.strictEqual(d.detalii.cereGPU, true);
    assert.strictEqual(d.licenta, null);
    assert.strictEqual(d.imagine, 'https://raw.githubusercontent.com/a/b/HEAD/docs/shot.png');
    assert.strictEqual(d.detalii.ultimRelease, null);
  });

  await t('intern: euristici', async () => {
    const I = require('../surse/github.js')._intern;
    assert.strictEqual(I.ramDinReadme('', 'Go'), 128);
    assert.strictEqual(I.ramDinReadme('', 'Java'), 768);
    assert.strictEqual(I.ramDinReadme('', 'C'), 256);
    assert.strictEqual(I.ramDinReadme('needs 512MB RAM', 'C'), 512);
    assert.strictEqual(I.cereGPU('Uses CUDA. CPU only mode works too'), false);
    assert.strictEqual(I.cereGPU('Requires a GPU'), true);
    assert.strictEqual(I.imagineDinReadme('<img src="https://img.shields.io/x.svg"> <img src="./a/b.png">', 'o', 'r'), 'https://raw.githubusercontent.com/o/r/HEAD/a/b.png');
  });

  await t('reimprospateazaStele: ≤ 8 repo pe cerere', async () => {
    cereri.length = 0;
    const chei = Array.from({ length: 19 }, (_, i) => `gh:o${i}/r${i}`);
    raspunsuri.lista = [[/search\/repositories/, (url) => {
      const repos = decodeURIComponent(url.split('q=')[1].split('&')[0]).split(' ').map((s) => s.slice(5));
      return ok({ items: repos.map((n) => ({ full_name: n.toUpperCase(), stargazers_count: 7 })) });
    }]];
    const r = await gh.reimprospateazaStele(chei);
    assert.strictEqual(cereri.length, 3);
    assert.ok(cereri.every((c) => c.sursa === 'github-search'));
    assert.strictEqual(Object.keys(r).length, 19);
    assert.strictEqual(r['gh:o3/r3'], 7);
    raspunsuri.lista = [[/./, { status: 0, data: null }]];
    cereri.length = 0;
    assert.deepStrictEqual(await gh.reimprospateazaStele(chei), {});
    assert.strictEqual(cereri.length, 1, 'se oprește la primul refuz');
  });

  console.log(`\n${nr} teste trecute`);
})();
