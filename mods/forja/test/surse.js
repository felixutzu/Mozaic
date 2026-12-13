'use strict';
// Test unitar pentru surse/comunitate.js și surse/hub.js (http fals cu fixturi salvate).
// Rulare în container: node /tmp/forja-test-surse/test/surse.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const comunitate = require('../surse/comunitate');
const hub = require('../surse/hub');
const FX = path.join(__dirname, 'fixturi');
const citeste = (f, json = true) => { const t = fs.readFileSync(path.join(FX, f), 'utf8'); return json ? JSON.parse(t) : t; };

let ok = 0;
const t = (nume, f) => Promise.resolve().then(f).then(() => { ok++; console.log('ok  ' + nume); },
  (e) => { console.error('EȘEC ' + nume + '\n' + (e && e.stack)); process.exitCode = 1; });

function httpFals(harta) {
  const cereri = [];
  return {
    cereri,
    async get(url, opt) {
      cereri.push({ url, sursa: opt && opt.sursa, ttl: opt && opt.ttl, json: opt && opt.json });
      for (const [prefix, raspuns] of harta) {
        if (url.startsWith(prefix)) {
          const r = typeof raspuns === 'function' ? raspuns(url) : raspuns;
          return { status: 200, data: r, antete: {}, dinCache: false };
        }
      }
      return { status: 0, data: null, antete: {}, dinCache: false };
    },
  };
}

(async () => {
  // 1. Extragerea cheii GitHub, 8 cazuri-limită
  await t('extrageGithub: 8 cazuri-limită', () => {
    const g = comunitate.extrageGithub;
    assert.strictEqual(g('https://github.com/Owner/Repo'), 'owner/repo');                       // minuscule
    assert.strictEqual(g('https://www.github.com/foo/bar.git'), 'foo/bar');                      // www și .git
    assert.strictEqual(g('https://github.com/foo/bar/issues/12?x=1#y'), 'foo/bar');              // cale lungă
    assert.strictEqual(g('Uite: (https://github.com/a-b/c.d_e), merge!'), 'a-b/c.d_e');          // în text, cu punctuație
    assert.strictEqual(g('https://github.com/sponsors/foo'), null);                              // sponsors
    assert.strictEqual(g('https://github.com/orgs/foo/repositories'), null);                     // orgs
    assert.strictEqual(g('https://foo.github.io/bar'), null);                                    // owner.github.io nu e repo
    assert.strictEqual(g('https://gist.github.com/foo/abcdef0123'), null);                       // gist
    assert.strictEqual(g('https://github.com/topics/llm și https://github.com/x/y'), 'x/y');     // sare peste topics
    assert.strictEqual(g('https://notgithub.com/foo/bar'), null);                                // alt domeniu
    assert.strictEqual(g('https://github.com/foo'), null);                                       // doar owner
    assert.strictEqual(g('https://github.com/foo/bar.'), 'foo/bar');                             // punct final
    assert.strictEqual(g(null), null);
    assert.strictEqual(comunitate.cheieUrl('https://www.Example.com/a/b/?q=1#z'), 'url:example.com/a/b');
    assert.strictEqual(comunitate.cheieUrl('http://example.com/'), 'url:example.com');
  });

  await t('imparteTitlu', () => {
    const i = comunitate.imparteTitlu;
    assert.deepStrictEqual(i('Show HN: Foo – a tool for bar'), { nume: 'Foo', descriere: 'a tool for bar' });
    assert.deepStrictEqual(i('Show HN: Foo: does things'), { nume: 'Foo', descriere: 'does things' });
    assert.strictEqual(i('Show HN: Simple').nume, 'Simple');
  });

  // 2. comunitate.js
  await t('comunitate: Show HN + lobste.rs din fixturi', async () => {
    const hn = citeste('hn.json');
    // adaug controlat două elemente cu link GitHub / fără url, ca să fie acoperite
    hn.hits.push({ objectID: '1', title: 'Show HN: Zed – editor', url: 'https://github.com/Zed-Industries/Zed', points: 9, num_comments: 2, created_at: '2026-12-10T10:00:00Z' });
    hn.hits.push({ objectID: '2', title: 'Show HN: Fără url', url: null, story_text: 'cod la https://github.com/ab/cd', points: 7, num_comments: 0, created_at: '2026-12-10T11:00:00Z' });
    const lob = citeste('lob-hot.json');
    lob.push({ short_id: 'zzz1', title: 'Ceva de pe GitHub', url: 'https://github.com/Foo/Bar', score: 5, comment_count: 1, tags: ['culture'], created_at: '2026-12-10T12:00:00Z' });
    lob.push({ short_id: 'zzz2', title: 'Fără etichetă bună', url: 'https://exemplu.ro/x', score: 5, comment_count: 1, tags: ['culture'], created_at: '2026-12-10T12:00:00Z' });
    lob.push({ short_id: 'zzz3', title: 'Show: proiectul meu', url: 'https://www.exemplu.ro/proiect/', score: 5, comment_count: 1, tags: ['show'], created_at: '2026-12-10T12:00:00Z' });
    const h = httpFals([
      ['https://hn.algolia.com/', hn],
      ['https://lobste.rs/hottest.json', lob],
      ['https://lobste.rs/newest.json', citeste('lob-new.json')],
    ]);
    const p = await comunitate({ http: h, db: {}, log: console.error }).colecteaza();
    assert.ok(h.cereri.some((c) => c.sursa === 'hn' && c.ttl === 30 * 60000));
    assert.ok(h.cereri.some((c) => c.sursa === 'lobsters' && /hottest/.test(c.url)));
    assert.ok(h.cereri.some((c) => c.sursa === 'lobsters' && /newest/.test(c.url)));
    const cheiL = new Set();
    for (const x of p) {
      assert.ok(/^(gh|url):/.test(x.cheie), x.cheie);
      assert.ok(!cheiL.has(x.cheie), 'duplicat ' + x.cheie); cheiL.add(x.cheie);
      assert.ok(x.nume && x.url && x.gasit > 0 && Array.isArray(x.surse));
      if (x.surse.includes('hn')) { assert.strictEqual(x.vitrina, true); assert.ok(x.hn && x.hn.id); }
    }
    const zed = p.find((x) => x.cheie === 'gh:zed-industries/zed');
    assert.ok(zed && zed.surse[0] === 'hn' && zed.nume === 'Zed' && zed.hn.puncte === 9 && zed.vitrina);
    assert.ok(p.find((x) => x.cheie === 'gh:ab/cd'), 'link GitHub din story_text');
    assert.ok(p.filter((x) => x.surse.includes('hn')).length >= 10);
    const foo = p.find((x) => x.cheie === 'gh:foo/bar');
    assert.ok(foo && foo.surse.includes('lobsters') && foo.vitrina === false);
    assert.ok(!p.some((x) => x.url === 'https://exemplu.ro/x'), 'etichetă nepotrivită trebuie omisă');
    const sh = p.find((x) => x.cheie === 'url:exemplu.ro/proiect');
    assert.ok(sh && sh.vitrina === true && sh.surse[0] === 'lobsters');
    console.log('    comunitate: ' + p.length + ' proiecte');
  });

  await t('comunitate: sursă căzută nu aruncă', async () => {
    const h = httpFals([]);
    assert.deepStrictEqual(await comunitate({ http: h, db: {}, log: () => {} }).colecteaza(), []);
  });

  // 3. hub.js
  await t('hub: Hugging Face', async () => {
    const h = httpFals([
      ['https://huggingface.co/api/models', citeste('hf-models.json')],
      ['https://huggingface.co/api/spaces', citeste('hf-spaces.json')],
    ]);
    const p = await hub({ http: h, db: {}, log: () => {}, stateDir: fs.mkdtempSync(path.join(os.tmpdir(), 'forja-')) }).hf();
    assert.ok(h.cereri.every((c) => c.sursa === 'hf' && c.ttl === 3600000));
    const m = p.find((x) => x.cheie === 'hf:qwen/qwen4-35b-a3b');
    assert.ok(m, 'model');
    assert.strictEqual(m.owner, 'Qwen'); assert.strictEqual(m.nume, 'Qwen4-35B-A3B');
    assert.strictEqual(m.url, 'https://huggingface.co/Qwen/Qwen4-35B-A3B');
    assert.strictEqual(m.stele, 8357); assert.deepStrictEqual(m.categorii, ['ai']);
    assert.ok(m.topicuri.length <= 8 && m.topicuri.length > 0 && m.descriere.includes('image-text-to-text'));
    assert.strictEqual(m.licenta, 'apache-2.0');
    const sp = p.find((x) => x.cheie.startsWith('hf:spaces/'));
    assert.ok(sp && sp.url.startsWith('https://huggingface.co/spaces/'));
    assert.ok(p.length >= 50);
  });

  await t('hub: Docker Hub, rotație pe topicuri', async () => {
    const dh = citeste('dh.json');
    dh.results.push({ repo_name: 'ex/cu-gh', short_description: 'Vezi https://github.com/Ex/Proiect pentru cod', star_count: 5, pull_count: 99 });
    dh.results.push({ repo_name: 'ex/slab', short_description: 'Nimic', star_count: 0, pull_count: 10 });
    dh.results.push({ repo_name: 'nginx', short_description: 'Official', star_count: 20000, pull_count: 1e9 });
    const h = httpFals([['https://hub.docker.com/v2/search/repositories/', (u) => dh]]);
    const sdRot = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-rot-'));
    const inst = hub({ http: h, db: {}, log: () => {}, topicuri: ['a', 'b', 'c'], stateDir: sdRot });
    const p = await inst.dockerHub();
    assert.deepStrictEqual(h.cereri.map((c) => /query=(\w+)/.exec(c.url)[1]), ['a', 'b']);
    assert.ok(h.cereri.every((c) => c.sursa === 'dockerhub' && c.ttl === 86400000 && /page_size=25/.test(c.url)));
    await inst.dockerHub();
    assert.deepStrictEqual(h.cereri.slice(2).map((c) => /query=(\w+)/.exec(c.url)[1]), ['c', 'a']);
    // „repornire”: instanță nouă, aceeași stare pe disc => continuă rotația (urmează „b”, „c”)
    const h2 = httpFals([['https://hub.docker.com/v2/search/repositories/', (u) => dh]]);
    await hub({ http: h2, db: {}, log: () => {}, topicuri: ['a', 'b', 'c'], stateDir: sdRot }).dockerHub();
    assert.deepStrictEqual(h2.cereri.map((c) => /query=(\w+)/.exec(c.url)[1]), ['b', 'c']);
    const g = p.find((x) => x.cheie === 'gh:ex/proiect');
    assert.ok(g && g.surse[0] === 'dockerhub' && g.stele === 5 && g.pulls === 99 && !g.slab);
    assert.ok(!p.find((x) => x.cheie === 'dh:ex/slab'));
    const ng = p.find((x) => x.cheie === 'dh:library/nginx');
    assert.ok(ng && ng.url === 'https://hub.docker.com/_/nginx');
    const y = p.find((x) => x.cheie === 'dh:selfhostedpro/yacht');
    assert.ok(y && y.url === 'https://hub.docker.com/r/selfhostedpro/yacht' && typeof y.pulls === 'number');
  });

  await t('hub: parser YAML minimal', () => {
    const y = hub.parseazaYaml(citeste('015.yml', false));
    assert.strictEqual(y.name, '015');
    assert.strictEqual(y.source_code_url, 'https://github.com/keven1024/015');
    assert.deepStrictEqual(y.licenses, ['AGPL-3.0']);
    assert.deepStrictEqual(y.platforms, ['Docker']);
    assert.strictEqual(y.tags.length, 2);
    assert.ok(y.description.startsWith('Temporary file sharing'));
    const z = hub.parseazaYaml("name: 'O''Neil'\ndescription: >-\n  linia unu\n  linia doi\nlicenses:\n  - MIT\nx:\n  a: 1\n");
    assert.strictEqual(z.name, "O'Neil"); assert.strictEqual(z.description, 'linia unu linia doi');
    assert.deepStrictEqual(z.licenses, ['MIT']);
  });

  await t('hub: awesome-selfhosted (prima dată doar lista, apoi diferența)', async () => {
    const stat = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-aw-'));
    const arbore = citeste('arbore.json');
    const faraNou = { tree: arbore.tree.filter((x) => x.path !== 'software/015.yml') };
    let curent = faraNou;
    const h = httpFals([
      ['https://api.github.com/repos/awesome-selfhosted/', () => curent],
      ['https://raw.githubusercontent.com/awesome-selfhosted/awesome-selfhosted-data/master/software/', () => citeste('015.yml', false)],
    ]);
    const mk = () => hub({ http: h, db: {}, log: () => {}, stateDir: stat });
    let p = await mk().awesome();
    assert.deepStrictEqual(p, []);
    const fis = path.join(stat, 'forja', 'awesome-lista.json');
    assert.ok(fs.existsSync(fis));
    assert.strictEqual(JSON.parse(fs.readFileSync(fis, 'utf8')).lista.length, faraNou.tree.length);
    assert.ok(!h.cereri.some((c) => c.sursa === 'raw'), 'prima rulare nu citește YAML');
    // a doua zi: apare 015.yml
    const j = JSON.parse(fs.readFileSync(fis, 'utf8')); j.t = Date.now() - 25 * 3600000; fs.writeFileSync(fis, JSON.stringify(j));
    curent = arbore;
    p = await mk().awesome();
    assert.strictEqual(p.length, 1);
    assert.strictEqual(p[0].cheie, 'gh:keven1024/015');
    assert.deepStrictEqual(p[0].categorii, ['selfhosted']); assert.deepStrictEqual(p[0].surse, ['awesome-selfhosted']);
    assert.strictEqual(p[0].licenta, 'AGPL-3.0'); assert.strictEqual(p[0].stele, 438);
    const raw = h.cereri.filter((c) => c.sursa === 'raw');
    assert.strictEqual(raw.length, 1); assert.ok(raw[0].url.endsWith('/software/015.yml')); assert.strictEqual(raw[0].json, false);
    assert.ok(h.cereri.find((c) => c.sursa === 'github-core').ttl === 86400000);
    // a treia rulare, imediat: nimic (o dată pe zi)
    const n = h.cereri.length;
    assert.deepStrictEqual(await mk().awesome(), []);
    assert.strictEqual(h.cereri.length, n);
  });

  await t('hub: plafon de 20 de fișiere noi, restul rămân pentru ziua următoare', async () => {
    const stat = fs.mkdtempSync(path.join(os.tmpdir(), 'forja-aw2-'));
    fs.mkdirSync(path.join(stat, 'forja'));
    fs.writeFileSync(path.join(stat, 'forja', 'awesome-lista.json'), JSON.stringify({ t: 1, lista: [] }));
    const tree = []; for (let i = 0; i < 30; i++) tree.push({ path: 'software/f' + i + '.yml', type: 'blob' });
    const h = httpFals([
      ['https://api.github.com/', { tree }],
      ['https://raw.githubusercontent.com/', (u) => 'name: ' + u.split('/').pop() + '\nsource_code_url: https://github.com/o/' + u.split('/').pop().replace('.yml', '') + '\n'],
    ]);
    const p = await hub({ http: h, db: {}, log: () => {}, stateDir: stat }).awesome();
    assert.strictEqual(p.length, 20);
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(stat, 'forja', 'awesome-lista.json'), 'utf8')).lista.length, 20);
  });

  console.log(ok + ' teste trecute' + (process.exitCode ? ' (cu eșecuri)' : ''));
})();
