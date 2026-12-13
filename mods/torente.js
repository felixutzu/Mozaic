'use strict';
// Torente: punte spre qBittorrent (containerul „torente”, legat doar la 127.0.0.1/172.17.0.1:8090) + bibliotecă de filme
// și seriale cu istoric permanent, postere (Wikipedia / TVmaze), progres de vizionare și subtitrări.
// Descărcările ajung în /Torente (gazdă: /data/home/Torente). Datele de acces: /state/torente.json.
// Istoricul: /state/torente-istoric.json; sursele (.torrent / magnet) păstrate pentru redescărcare: /state/torente-surse/.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

module.exports = ctx => {
  const { STATE, json, bodyJson, resolvePath } = ctx;
  const cfg = () => { try { return JSON.parse(fs.readFileSync(path.join(STATE, 'torente.json'), 'utf8')); } catch { return null; } };
  const SRC = path.join(STATE, 'torente-surse'); fs.mkdirSync(SRC, { recursive: true });
  const HF = path.join(STATE, 'torente-istoric.json');
  let H = { items: {}, watch: {}, shows: {}, wish: {} };
  try { H = { ...H, ...JSON.parse(fs.readFileSync(HF, 'utf8')) }; } catch { /* istoric nou */ }
  let hT = 0;
  const saveH = () => { clearTimeout(hT); hT = setTimeout(() => fs.writeFile(HF + '.tmp', JSON.stringify(H), e => { if (!e) fs.rename(HF + '.tmp', HF, () => {}); }), 400); };

  // ---------------------------------------------------------------- qBittorrent
  let sid = '';
  async function login(c) {
    const r = await fetch(c.url + '/api/v2/auth/login', { method: 'POST', body: new URLSearchParams({ username: c.user, password: c.pass }), signal: AbortSignal.timeout(8000) });
    const m = /((?:QBT_)?SID(?:_\d+)?)=([^;]+)/.exec(r.headers.get('set-cookie') || ''); // qBittorrent 5: QBT_SID_<port>
    if (!m) throw new Error('motorul de torente a refuzat autentificarea');
    sid = m[1] + '=' + m[2];
  }
  async function qb(p, form, raw) {
    const c = cfg(); if (!c) throw Object.assign(new Error('motorul de torente nu e configurat'), { code: 503 });
    for (let i = 0; i < 2; i++) {
      if (!sid) await login(c);
      const r = await fetch(c.url + '/api/v2' + p, { method: form ? 'POST' : 'GET', headers: { cookie: sid }, body: form || undefined, signal: AbortSignal.timeout(15000) })
        .catch(e => { throw Object.assign(new Error('motorul de torente nu răspunde (' + e.message + ')'), { code: 502 }); });
      if (r.status === 403) { sid = ''; continue; }
      if (!r.ok) throw Object.assign(new Error((await r.text()) || 'eroare ' + r.status), { code: r.status === 415 ? 400 : 502 });
      return raw ? r.text() : r.json().catch(() => ({}));
    }
    throw new Error('autentificare eșuată');
  }

  const disk = () => { try { const s = fs.statfsSync(resolvePath('/')); return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }; } catch { return {}; } };
  const STATE_RO = {
    downloading: 'se descarcă', forcedDL: 'se descarcă', metaDL: 'caut informații', stalledDL: 'aștept surse', queuedDL: 'la coadă',
    checkingDL: 'verific', checkingUP: 'verific', checkingResumeData: 'verific', allocating: 'pregătesc spațiul', moving: 'mut',
    uploading: 'gata', stalledUP: 'gata', queuedUP: 'gata', forcedUP: 'gata', stoppedUP: 'gata', pausedUP: 'gata',
    stoppedDL: 'oprit', pausedDL: 'oprit', error: 'eroare', missingFiles: 'lipsesc fișierele', unknown: '…',
  };
  const VIDEO = /\.(mp4|m4v|mkv|webm|avi|mov|wmv|ts|m2ts|mpg|mpeg|flv)$/i;
  const AUDIO = /\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i;
  const SUB = /\.(srt|vtt|ass|ssa|sub)$/i;
  const mzDir = () => cfg()?.dir || '/Torente';
  const mz = rel => mzDir() + '/' + String(rel).replace(/^\/+/, '');
  const okHash = h => /^[a-f0-9]{40}$|^[a-f0-9]{64}$/i.test(String(h || ''));
  const exists = p => { try { return fs.existsSync(resolvePath(p)); } catch { return false; } };

  // ---------------------------------------------------------------- hash-ul unui torent (pentru istoric)
  function infoHash(buf) {
    let i = 0;
    const skip = () => {
      const c = buf[i];
      if (c === 0x64 || c === 0x6c) { i++; while (buf[i] !== 0x65) { if (i >= buf.length) throw new Error('torent stricat'); skip(); } i++; }
      else if (c === 0x69) i = buf.indexOf(0x65, i) + 1;
      else { const col = buf.indexOf(0x3a, i); const n = +buf.toString('ascii', i, col); if (!(n >= 0) || col < 0) throw new Error('torent stricat'); i = col + 1 + n; }
    };
    if (buf[0] !== 0x64) throw new Error('nu e un fișier .torrent');
    i = 1;
    while (buf[i] !== 0x65 && i < buf.length) {
      const col = buf.indexOf(0x3a, i), n = +buf.toString('ascii', i, col), key = buf.toString('latin1', col + 1, col + 1 + n);
      i = col + 1 + n;
      if (key === 'info') { const s = i; skip(); return crypto.createHash('sha1').update(buf.subarray(s, i)).digest('hex'); }
      skip();
    }
    throw new Error('torentul nu are secțiunea info');
  }
  function magnetHash(m) {
    const x = /xt=urn:btih:([a-z0-9]+)/i.exec(m); if (!x) return '';
    let v = x[1];
    if (v.length === 32) { // base32 → hex
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
      for (const ch of v.toUpperCase()) bits += A.indexOf(ch).toString(2).padStart(5, '0');
      v = bits.match(/.{4}/g).map(b => parseInt(b, 2).toString(16)).join('');
    }
    return v.toLowerCase();
  }
  const magnetName = m => { try { return new URLSearchParams(m.slice(m.indexOf('?') + 1)).get('dn') || ''; } catch { return ''; } };

  // ---------------------------------------------------------------- nume → titlu, an, sezon/episod
  const QUAL = /\b(2160p|1080p|720p|480p|4k|uhd|hdr|web-?dl|webrip|web|bluray|blu-ray|brrip|bdrip|dvdrip|hdtv|hdrip|x264|x265|h\.?264|h\.?265|hevc|avc|aac|ac3|dts|ddp?5\.1|10bit|remux|proper|repack|extended|unrated|imax|multi|dual|subs?|rosubbed|ro)\b/i;
  function parseName(name) {
    let s = String(name || '').replace(/\.(mkv|mp4|avi|torrent)$/i, '').replace(/^\[[^\]]*\]\s*/, '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/\s/.test(s.replace(/\s\d+$/, ''))) s = s.replace(/([a-z])([A-Z])/g, '$1 $2');   // „BigBuckBunny” → „Big Buck Bunny”
    s = s.replace(/\s(?!19\d\d|20\d\d)\d{3,}$/, '');                                     // id-uri la coadă („… 124”)
    const se = /\bS(\d{1,2})\s?E(\d{1,3})\b/i.exec(s) || /\b(\d{1,2})x(\d{2,3})\b/.exec(s);
    const season = /\bS(\d{1,2})\b(?!\s?E\d)/i.exec(s) || /\b(?:season|sezonul?)\s?(\d{1,2})\b/i.exec(s);
    const complete = /\b(complete|integral|all seasons|toate sezoanele|series)\b/i.test(s);
    const year = /\b(19[2-9]\d|20[0-4]\d)\b/.exec(s);
    let cut = s.length;
    for (const m of [se, season, year, QUAL.exec(s), /\b(complete|integral)\b/i.exec(s), /[[(]/.exec(s)]) if (m && m.index > 0 && m.index < cut) cut = m.index;
    const title = s.slice(0, cut).replace(/[-–\s]+$/, '').trim() || s;
    return { title, year: year ? +year[1] : 0, season: se ? +se[1] : season ? +season[1] : 0, episode: se ? +se[2] : 0, series: !!(se || season || complete) };
  }
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // ---------------------------------------------------------------- postere și descrieri
  const UA = { 'User-Agent': 'MozaicHome/1.1 (self-hosted personal media library; non-commercial; low volume)', 'Api-User-Agent': 'MozaicHome/1.1 (personal media library)' };
  // Wikipedia/TVmaze limitează cererile: la 429 aștept puțin și mai încerc o dată
  const getJ = async (u, ms = 9000) => {
    for (let i = 0; i < 2; i++) {
      try {
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) });
        if (r.status === 429 && i === 0) { await new Promise(ok => setTimeout(ok, Math.min(+r.headers.get('retry-after') || 2, 4) * 1000)); continue; }
        return r.ok ? await r.json() : null;
      } catch { return null; }
    }
    return null;
  };
  const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  async function wikiMovie(title, year) {
    for (const q of [`${title} ${year || ''} film`, title]) {
      const s = await getJ('https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&srsearch=' + encodeURIComponent(q));
      const hits = s?.query?.search || [];
      // potrivire strictă: titlul articolului trebuie să conțină majoritatea cuvintelor căutate
      const qw = norm(title).split(' ').filter(Boolean);
      const score = x => { const tw = new Set(norm(x.title.replace(/\(.*?\)/g, '')).split(' ')); return qw.filter(w => tw.has(w)).length / qw.length; };
      const hit = hits.filter(x => !/^(list of|lista)/i.test(x.title) && score(x) >= 0.6).sort((a, b) => (/film|movie/i.test(b.snippet) - /film|movie/i.test(a.snippet)) || score(b) - score(a))[0];
      if (!hit) continue;
      const en = await getJ('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(hit.title.replace(/ /g, '_')));
      if (!en || en.type === 'disambiguation') continue;
      const out = { src: 'wiki', title: en.title.replace(/\s*\((\d{4} )?film\)$/i, ''), summary: en.extract || '', poster: en.originalimage?.source || en.thumbnail?.source || '', year: year || +((/\b(19|20)\d\d\b/.exec(en.description || '') || [])[0] || 0) };
      // descriere în română, dacă există articolul
      const ll = await getJ(`https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&lllang=ro&format=json&titles=${encodeURIComponent(hit.title)}`);
      const pg = ll && Object.values(ll.query?.pages || {})[0];
      const ro = pg?.langlinks?.[0]?.['*'];
      if (ro) { const r = await getJ('https://ro.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(ro.replace(/ /g, '_'))); if (r?.extract) { out.summary = r.extract; out.titleRo = r.title.replace(/\s*\((\d{4} )?film\)$/i, ''); } }
      return out;
    }
    return null;
  }
  async function tvShow(title) {
    const s = await getJ('https://api.tvmaze.com/singlesearch/shows?q=' + encodeURIComponent(title));
    if (!s) return null;
    return { src: 'tvmaze', id: s.id, title: s.name, year: s.premiered ? +s.premiered.slice(0, 4) : 0, summary: strip(s.summary), poster: s.image?.original || s.image?.medium || '', genres: s.genres || [], rating: s.rating?.average || 0, network: (s.network || s.webChannel || {}).name || '' };
  }
  const metaBusy = new Set();
  async function ensureMeta(it, force) {
    if ((it.meta && !force) || metaBusy.has(it.hash)) return;
    metaBusy.add(it.hash);
    try {
      const p = parseName(it.name);
      let m = null;
      if (p.series) m = await tvShow(p.title);
      if (!m) m = await wikiMovie(p.title, p.year);
      if (!m && !p.series) { const t = await tvShow(p.title); if (t && norm(t.title) === norm(p.title)) m = t; }
      it.type = m?.src === 'tvmaze' ? 'series' : p.series ? 'series' : 'movie';
      it.meta = m || { src: 'none', title: p.title, year: p.year };
      it.season = p.season; it.episode = p.episode;
      saveH();
    } finally { metaBusy.delete(it.hash); }
  }
  async function showEpisodes(id) {
    const c = H.shows[id];
    if (c && Date.now() - c.t < 3 * 86400e3) return c.eps;
    const eps = await getJ(`https://api.tvmaze.com/shows/${id}/episodes`, 12000);
    if (!eps) return c?.eps || [];
    const slim = eps.map(e => ({ s: e.season, e: e.number, name: e.name, air: e.airdate, img: e.image?.medium || '', sum: strip(e.summary).slice(0, 400), rt: e.runtime }));
    H.shows[id] = { t: Date.now(), eps: slim }; saveH();
    return slim;
  }

  // ---------------------------------------------------------------- „vreau să văd” + recomandări cu AI
  // căutare FileList: fără punctuație (numele de release n-au „:”), filmele cu anul ca să nu iasă omonime
  const FL = (t, year, type) => { const q = String(t || '').replace(/[:'’!?,.&()\[\]]/g, ' ').replace(/\s+/g, ' ').trim() + (year && type !== 'series' ? ' ' + year : ''); return 'https://filelist.io/browse.php?search=' + encodeURIComponent(q).replace(/%20/g, '+') + '&cat=0&searchin=1&sort=2'; };
  const cleanT = t => String(t || '').replace(/\s*\([^)]*\b(film|movie|series|serial|TV|miniseries)\b[^)]*\)\s*$/i, '').trim();
  const metaCache = new Map();
  // verifică un titlu (să nu fie inventat) și aduce posterul, anul și descrierea
  async function lookup(title, year, tip) {
    const k = norm(title) + '|' + (year || '') + '|' + (tip || '');
    if (metaCache.has(k)) return metaCache.get(k);
    let m = null;
    // serialul trebuie să aibă exact același nume, iar dacă știm anul, să se potrivească (altfel „Home Alone” 1990 devine un show din 2017)
    const tvOk = t => t && norm(t.title) === norm(title) && (!year || !t.year || Math.abs(t.year - year) <= 1);
    if (tip === 'serial') { const t = await tvShow(title); if (tvOk(t)) m = t; }
    if (!m) { const w = await wikiMovie(title, year); if (w && (!year || !w.year || Math.abs(w.year - year) <= 1)) m = w; }
    if (!m && tip !== 'serial') { const t = await tvShow(title); if (tvOk(t)) m = t; }
    const out = m ? { title: cleanT(m.title), titleRo: m.titleRo || '', year: m.year || year || 0, type: m.src === 'tvmaze' ? 'series' : 'movie', poster: m.poster || '', summary: String(m.summary || '').slice(0, 420), genres: m.genres || [], rating: m.rating || 0 } : null;
    if (out) metaCache.set(k, out);
    return out;
  }
  const libTitles = () => {
    const seen = new Map();
    for (const it of Object.values(H.items)) { const t = it.meta?.title || parseName(it.name).title; if (t && !seen.has(norm(t))) seen.set(norm(t), { t, type: it.type, gone: it.gone }); }
    return seen;
  };
  const haveIt = t => { const n = norm(t); if (!n) return false; for (const [k] of libTitles()) if (k === n || (k.length > 4 && (k.includes(n) || n.includes(k)))) return true; return false; };
  const wishOut = () => Object.values(H.wish).sort((a, b) => b.added - a.added).map(w => ({ ...w, have: haveIt(w.title) || (w.titleRo && haveIt(w.titleRo)), fl: FL(w.title, w.year, w.type) }));
  function wishAdd(m, why) {
    const id = norm(m.title).replace(/ /g, '-').slice(0, 60) + (m.year ? '-' + m.year : '');
    H.wish[id] = { id, title: m.title, titleRo: m.titleRo || '', year: m.year || 0, type: m.type, poster: m.poster || '', summary: m.summary || '', why: why || H.wish[id]?.why || '', added: H.wish[id]?.added || Date.now() };
    saveH(); return H.wish[id];
  }
  async function recomanda(cerere) {
    if (!ctx.bus?.llm) throw new Error('asistentul AI nu e disponibil');
    const lib = [...libTitles().values()].slice(0, 60).map(x => x.t + (x.type === 'series' ? ' (serial)' : ''));
    const watched = Object.entries(H.watch).filter(([, w]) => w.done).length;
    const wish = Object.values(H.wish).map(w => w.title);
    const sys = 'Ești un prieten care știe foarte bine filme și seriale. Utilizatorul îți spune ce chef are; îi propui titluri REALE, potrivite exact cererii. Română cu diacritice.\n' +
      'Răspunde DOAR cu JSON: {"raspuns":"1–2 propoziții calde, scurte","optiuni":[{"titlu":"titlul original exact (de obicei în engleză), cum apare pe Wikipedia","an":2014,"tip":"film|serial","de_ce":"o propoziție: de ce i s-ar potrivi"}]}\n' +
      'Dă 6 opțiuni variate (nu toate celebre; amestecă un clasic, ceva mai nou, o surpriză). NU propune ce are deja în bibliotecă sau pe listă, decât dacă cere explicit. Dacă cere un titlu anume, pune-l primul. Nu inventa titluri; anul trebuie să fie cel real.';
    const usr = 'Cererea: ' + String(cerere).slice(0, 500) + '\n\nAre deja în bibliotecă: ' + (lib.join('; ') || '(nimic)') + '\nPe lista „vreau să văd”: ' + (wish.join('; ') || '(nimic)') + '\nFilme/episoade văzute până la capăt: ' + watched;
    const r = await ctx.bus.llm(sys, usr);
    if (!r) throw new Error('niciun model AI nu răspunde acum');
    let j = null; try { j = JSON.parse((r.text.match(/\{[\s\S]*\}/) || [''])[0]); } catch {}
    if (!j || !Array.isArray(j.optiuni)) throw new Error('nu am înțeles răspunsul modelului, încearcă din nou');
    // câte 3 deodată, ca să nu ne blocheze Wikipedia
    const lim = (() => { let n = 0; const q = []; return fn => new Promise((ok, ko) => { const go = () => { n++; fn().then(ok, ko).finally(() => { n--; q.length && q.shift()(); }); }; n < 3 ? go() : q.push(go); }); })();
    const opts = await Promise.all(j.optiuni.slice(0, 8).map(o => lim(async () => {
      const m = await lookup(String(o.titlu || ''), +o.an || 0, o.tip).catch(() => null);
      if (!m) return null;
      return { ...m, why: String(o.de_ce || '').slice(0, 240), have: haveIt(m.title), wished: !!Object.values(H.wish).find(w => norm(w.title) === norm(m.title)), fl: FL(m.title, m.year, m.type) };
    })));
    const seen = new Set();
    const out = { cerere: String(cerere).slice(0, 200), t: Date.now(), text: String(j.raspuns || '').slice(0, 300), model: r.model, options: opts.filter(o => o && !seen.has(norm(o.title)) && seen.add(norm(o.title))).slice(0, 6) };
    H.lastRec = out; saveH();
    return out;
  }
  if (ctx.bus) ctx.bus.torente = { recomanda, wishAdd, lookup, wishList: wishOut, FL, flCauta, flDescarca, flCont: () => !!flCont() };

  // ---------------------------------------------------------------- istoric
  function record(hash, src) {
    const it = H.items[hash] || (H.items[hash] = { hash, added: Date.now() });
    Object.assign(it, src);
    it.gone = false;
    saveH(); ensureMeta(it);
    return it;
  }
  const groupKey = it => it.type === 'series' ? 'tv:' + (it.meta?.id || norm(it.meta?.title || it.name)) : 'mv:' + it.hash;
  function fileEntry(rel, size, progress) {
    const name = rel.split('/').pop(), p = parseName(name);
    return { name, rel, path: mz(rel), size, progress, kind: VIDEO.test(name) ? 'video' : AUDIO.test(name) ? 'audio' : SUB.test(name) ? 'sub' : 'other', s: p.season, e: p.episode };
  }
  async function liveFiles(hash) {
    const info = (await qb('/torrents/info?hashes=' + hash))[0]; if (!info) return null;
    const base = path.relative('/downloads', info.save_path || '/downloads');
    const files = (await qb('/torrents/files?hash=' + hash)).map(x => fileEntry(path.join(base, x.name), x.size, x.progress));
    const it = H.items[hash];
    if (it && files.length) { it.files = files.map(f => ({ ...f, progress: undefined })); saveH(); }
    return files;
  }
  async function filesOf(hash) {
    let files = null;
    try { files = await liveFiles(hash); } catch { /* motorul oprit: folosim istoricul */ }
    if (!files) files = (H.items[hash]?.files || []).map(f => ({ ...f, progress: exists(f.path) ? 1 : 0, gone: !exists(f.path) }));
    // episodul se ia și din numele dosarului (ex. „Show.S02/E05.mkv”)
    for (const f of files) if (!f.s) { const d = parseName(f.rel.split('/').slice(-2, -1)[0] || ''); if (d.season) f.s = d.season; if (!f.e) { const m = /\b(?:E|ep\.?\s?|episod(?:ul)?\s?)(\d{1,3})\b/i.exec(f.name); if (m) f.e = +m[1]; } }
    return files;
  }
  async function sync() {
    let live = [];
    try { live = await qb('/torrents/info?sort=added_on&reverse=true'); } catch (e) { return { live: null, err: e.message }; }
    const seen = new Set();
    for (const x of live) {
      seen.add(x.hash);
      const it = H.items[x.hash] || record(x.hash, { name: x.name, added: x.added_on * 1000 });
      it.name = x.name; it.size = x.size; it.gone = false;
      it.root = mz(path.relative('/downloads', x.content_path || path.join('/downloads', x.name)));
      if (x.progress >= 1 && !it.doneAt) { it.doneAt = Date.now(); liveFiles(x.hash).catch(() => {}); }
      tvNotify(it, x);
      if (!it.files && x.state !== 'metaDL') liveFiles(x.hash).catch(() => {});
      if (!it.meta) ensureMeta(it);
    }
    for (const it of Object.values(H.items)) if (!seen.has(it.hash)) it.gone = true;
    return { live };
  }
  // ---------------------------------------------------------------- notificări: gata / se poate porni / blocat
  // doar pentru ce am văzut descărcându-se (nu pentru torente vechi, deja complete la pornirea serverului)
  function tvNotify(it, x) {
    const N = it.nt ||= {};
    if (x.progress < 1) N.dl = 1;
    if (!N.dl || !ctx.notify) return;
    const m = it.meta || {}, p = parseName(it.name), ri = relInfo(it.name);
    const name = m.title || p.title || it.name;
    const what = [it.type === 'series' || p.series ? (ri.episode ? `S${ri.season} E${ri.episode}` : ri.season ? 'sezonul ' + ri.season : '') : (m.year || ''), ri.res, x.size ? (x.size / 1073741824).toFixed(1).replace('.', ',') + ' GB' : ''].filter(Boolean).join(' · ');
    const send = (title, body, kind) => { try { ctx.notify(title, body, { kind, url: '/#torente=' + it.hash, tag: 'tv-' + it.hash }); } catch { /* fără notificări */ } };
    if (x.progress >= 1) {
      if (!N.done) { N.done = Date.now(); saveH(); send('Gata de văzut: ' + name, (what ? what + ' — ' : '') + 's-a descărcat. Apasă ca să-l pornești.', 'info'); }
      return;
    }
    // filmele se descarcă în ordine: anunț când se poate porni, dacă mai e mult până la final
    const movie = !(it.type === 'series' || p.series);
    if (movie && !N.play && x.seq_dl && x.progress >= 0.05 && x.eta > 900 && x.dlspeed > 0) { N.play = Date.now(); saveH(); send('Poți începe: ' + name, 'S-a descărcat destul ca să pornești filmul (restul vine din urmă, ~' + Math.round(x.eta / 60) + ' min).', 'info'); }
    // blocat: fără seederi și fără viteză de 30 de minute
    const stuck = (x.state === 'stalledDL' || x.state === 'metaDL') && !x.dlspeed && !x.num_seeds;
    if (stuck) { N.st0 ||= Date.now(); if (!N.stuck && Date.now() - N.st0 > 30 * 60e3) { N.stuck = Date.now(); saveH(); send('Blocat: ' + name, 'Nimeni nu-l împarte de 30 de minute (' + Math.round(x.progress * 100) + '%). Poate încerci altă variantă.', 'warn'); } }
    else { N.st0 = 0; }
  }
  // verific în fundal și când aplicația e închisă (doar cât timp se descarcă ceva)
  let tick = 0;
  setInterval(() => {
    tick++;
    const busy = Object.values(H.items).some(i => i.nt?.dl && !i.nt.done && !i.gone);
    if (busy || tick % 10 === 0) sync().then(r => { if (r.live) saveH(); }).catch(() => {});
  }, 30e3).unref?.();

  const prog = p => { const w = H.watch[p]; return w ? { t: w.t, dur: w.dur, at: w.at, done: w.dur > 0 && w.t / w.dur > 0.92 } : null; };

  // ---------------------------------------------------------------- media: probe, subtitrări
  function ffprobe(file) {
    return new Promise(res => execFile('ffprobe', ['-v', 'error', '-show_entries', 'stream=index,codec_type,codec_name:stream_tags=language,title:stream_disposition=default,forced:format=duration', '-of', 'json', file], { timeout: 20000, maxBuffer: 4e6 }, (e, out) => {
      try { res(JSON.parse(out)); } catch { res(null); }
    }));
  }
  const LANG = { ro: 'română', rum: 'română', ron: 'română', rom: 'română', en: 'engleză', eng: 'engleză', fr: 'franceză', fre: 'franceză', fra: 'franceză', de: 'germană', ger: 'germană', deu: 'germană', es: 'spaniolă', spa: 'spaniolă', it: 'italiană', ita: 'italiană', hu: 'maghiară', hun: 'maghiară', ru: 'rusă', rus: 'rusă', pt: 'portugheză', por: 'portugheză', jpn: 'japoneză', ja: 'japoneză', und: '' };
  const langOf = s => { const n = String(s || '').toLowerCase(); if (/\b(ro|rum|ron|rom|romana|romanian|română)\b/.test(n)) return 'ro'; if (/\b(en|eng|english)\b/.test(n)) return 'en'; const m = /\b(fr|fre|de|ger|es|spa|it|ita|hu|hun|ru|rus|pt|por)\b/.exec(n); return m ? m[1] : ''; };
  const TEXTSUB = new Set(['subrip', 'srt', 'ass', 'ssa', 'mov_text', 'webvtt', 'text']);
  function sideSubs(file) {
    const dir = path.dirname(file), base = path.basename(file).replace(/\.[^.]+$/, ''), out = [];
    const nb = norm(base);
    const scan = (d, depth) => {
      let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of list) {
        const fp = path.join(d, x.name);
        if (x.isDirectory() && depth < 2 && (depth > 0 || /sub|subtitr|subs/i.test(x.name) || norm(x.name) === nb)) scan(fp, depth + 1);
        else if (x.isFile() && /\.(srt|vtt|ass|ssa)$/i.test(x.name)) out.push(fp);
      }
    };
    scan(dir, 0);
    const vids = (() => { try { return fs.readdirSync(dir).filter(n => VIDEO.test(n)).length; } catch { return 1; } })();
    return out.map(fp => {
      const rel = path.relative(dir, fp), n = norm(rel), match = n.includes(nb) || norm(path.basename(path.dirname(fp))) === nb;
      return { fp, rel, match, own: vids <= 1 || match };
    }).filter(x => x.own).sort((a, b) => (b.match - a.match) || (langOf(b.rel) === 'ro') - (langOf(a.rel) === 'ro'));
  }
  async function media(p) {
    const file = resolvePath(p);
    const j = await ffprobe(file);
    const st = j?.streams || [];
    const v = st.find(x => x.codec_type === 'video')?.codec_name || '';
    const auds = st.filter(x => x.codec_type === 'audio');
    const a = auds[0]?.codec_name || '';
    const ext = path.extname(file).toLowerCase();
    const direct = ['.mp4', '.m4v', '.webm', '.mov'].includes(ext) && ['h264', 'vp8', 'vp9', 'av1', ''].includes(v) && ['aac', 'mp3', 'opus', 'vorbis', ''].includes(a) && auds.length <= 1;
    const subs = [];
    for (const s of sideSubs(file)) {
      const l = langOf(s.rel);
      subs.push({ id: 'f:' + mz(path.relative(resolvePath(mzDir()), s.fp)), label: (LANG[l] ? LANG[l] + ' · ' : '') + s.rel.replace(/\.[^.]+$/, ''), lang: l, kind: 'fișier' });
    }
    for (const s of st.filter(x => x.codec_type === 'subtitle')) {
      const l = langOf(s.tags?.language) || langOf(s.tags?.title);
      subs.push({ id: 's:' + s.index, label: [LANG[s.tags?.language] || LANG[l] || s.tags?.language || 'subtitrare', s.tags?.title].filter(Boolean).join(' · '), lang: l, kind: 'în film', ok: TEXTSUB.has(s.codec_name), forced: !!s.disposition?.forced });
    }
    const audio = auds.map((s, i) => ({ index: s.index, n: i, label: [LANG[s.tags?.language] || s.tags?.language || 'pista ' + (i + 1), s.tags?.title, s.codec_name].filter(Boolean).join(' · '), lang: langOf(s.tags?.language) }));
    return { direct, v, a, duration: +(j?.format?.duration) || 0, subs, audio, w: prog(p) };
  }
  // SRT / VTT / ASS → listă de replici {s, e, t}
  const ts = x => { const m = /(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/.exec(x); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000 : NaN; };
  function parseSubs(text) {
    text = text.replace(/\r/g, '').replace(/^﻿/, '');
    const cues = [];
    if (/^\[Script Info\]/m.test(text) || /^Dialogue:/m.test(text)) {
      const fmt = (/^Format:\s*(.+)$/m.exec(text.split(/\[Events\]/i)[1] || '') || [, 'Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text'])[1].split(',').map(x => x.trim().toLowerCase());
      const iS = fmt.indexOf('start'), iE = fmt.indexOf('end'), iT = fmt.indexOf('text');
      for (const line of text.split('\n')) {
        if (!line.startsWith('Dialogue:')) continue;
        const parts = line.slice(9).split(','); const t = parts.slice(iT).join(',');
        cues.push({ s: ts(parts[iS]), e: ts(parts[iE]), t: t.replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n').replace(/\\h/g, ' ').trim() });
      }
    } else {
      for (const block of text.split(/\n{2,}/)) {
        const lines = block.split('\n'); const k = lines.findIndex(l => l.includes('-->'));
        if (k < 0) continue;
        const [a, b] = lines[k].split('-->');
        cues.push({ s: ts(a), e: ts(b), t: lines.slice(k + 1).join('\n').replace(/<(?!\/?[biu]>)[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').trim() });
      }
    }
    return cues.filter(c => c.t && c.s >= 0 && c.e > c.s).sort((a, b) => a.s - b.s);
  }
  function decode(buf) {
    const u = buf.toString('utf8');
    if (!u.includes('�')) return u;
    try { return new TextDecoder('windows-1250').decode(buf); } catch { return buf.toString('latin1'); }
  }
  const fixRo = s => s.replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț').replace(/º/g, 'ș').replace(/ª/g, 'Ș').replace(/þ/g, 'ț').replace(/Þ/g, 'Ț').replace(/ã/g, 'ă').replace(/Ã/g, 'Ă');
  const subCache = new Map();
  function extractSub(file, idx) {
    const key = file + '#' + idx + '#' + (fs.statSync(file).mtimeMs | 0);
    if (subCache.has(key)) return subCache.get(key);
    const pr = new Promise((res, rej) => {
      const ff = spawn('nice', ['-n', '5', 'ffmpeg', '-v', 'error', '-i', file, '-map', '0:' + idx, '-f', 'srt', 'pipe:1'], { stdio: ['ignore', 'pipe', 'pipe'] });
      const out = []; let err = '';
      ff.stdout.on('data', c => out.push(c)); ff.stderr.on('data', c => { err += c; });
      const t = setTimeout(() => ff.kill('SIGKILL'), 90000);
      ff.on('close', () => { clearTimeout(t); const b = Buffer.concat(out); b.length ? res(b) : rej(new Error(err.split('\n')[0] || 'nu pot citi subtitrarea')); });
    });
    subCache.set(key, pr); pr.catch(() => subCache.delete(key));
    if (subCache.size > 30) subCache.delete(subCache.keys().next().value);
    return pr;
  }

  // ---------------------------------------------------------------- FILELIST (API oficial: utilizator + passkey, max ~150 cereri/oră)
  const KF = path.join(STATE, 'chei.json');
  const flCont = () => { try { const c = JSON.parse(fs.readFileSync(KF, 'utf8')).filelist; return c && c.user && c.passkey ? c : null; } catch { return null; } };
  function flSave(user, passkey) {
    let k = {}; try { k = JSON.parse(fs.readFileSync(KF, 'utf8')); } catch { /* nou */ }
    if (user) k.filelist = { user: String(user).trim(), passkey: String(passkey).trim() }; else delete k.filelist;
    fs.writeFileSync(KF + '.tmp', JSON.stringify(k, null, 2), { mode: 0o600 }); fs.renameSync(KF + '.tmp', KF); flCache.clear();
  }
  const FL_CAT = { 1: 'Filme SD', 2: 'Filme DVD', 3: 'Filme DVD-RO', 4: 'Filme HD', 5: 'FLAC', 6: 'Filme 4K', 7: 'XXX', 8: 'Programe', 9: 'Jocuri PC', 10: 'Jocuri console', 11: 'Audio', 12: 'Videoclip', 13: 'Sport', 14: 'TV', 15: 'Desene', 16: 'Documentare', 17: 'Linux', 18: 'Diverse', 19: 'Filme HD-RO', 20: 'Filme Blu-Ray', 21: 'Seriale HD', 22: 'Mobile', 23: 'Seriale SD', 24: 'Anime', 25: 'Filme 3D', 26: 'Filme 4K Blu-Ray', 27: 'Seriale 4K' };
  const CAT_FILM = [1, 2, 3, 4, 6, 19, 20, 25, 26, 15, 16], CAT_SER = [21, 23, 27, 15, 24, 16];
  const flCache = new Map(); let flCalls = [];
  async function flApi(params) {
    const c = flCont(); if (!c) throw Object.assign(new Error('Contul FileList nu e configurat.'), { code: 412 });
    const k = JSON.stringify(params);
    const hit = flCache.get(k); if (hit && Date.now() - hit.t < 15 * 60e3) return hit.v;
    flCalls = flCalls.filter(t => Date.now() - t < 3600e3);
    if (flCalls.length >= 140) throw Object.assign(new Error('Am atins limita FileList (150 căutări/oră). Mai încearcă puțin mai târziu.'), { code: 429 });
    flCalls.push(Date.now());
    const u = 'https://filelist.io/api.php?' + new URLSearchParams({ username: c.user, passkey: c.passkey, action: 'search-torrents', ...params });
    let r; try { r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000) }); } catch { throw Object.assign(new Error('FileList nu răspunde acum.'), { code: 502 }); }
    const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch { j = null; }
    if (!r.ok || !Array.isArray(j)) {
      const msg = (j && j.error) || txt.slice(0, 120);
      if (r.status === 403 || /passkey|user|auth/i.test(msg)) throw Object.assign(new Error('FileList nu acceptă utilizatorul/passkey-ul (' + msg + ').'), { code: 401 });
      if (r.status === 429) throw Object.assign(new Error('FileList: prea multe căutări, mai încearcă peste câteva minute.'), { code: 429 });
      if (Array.isArray(j?.results)) j = j.results; else if (j && !j.error && !Object.keys(j).length) j = []; else throw Object.assign(new Error('FileList: ' + msg), { code: 502 });
    }
    flCache.set(k, { t: Date.now(), v: j }); if (flCache.size > 200) flCache.delete(flCache.keys().next().value);
    return j;
  }
  // ce se vede din numele release-ului: rezoluție, sursă, HDR, sezon/episod
  function relInfo(n) {
    const x = String(n).replace(/[._]/g, ' ');
    const res = /\b(2160p|4k|uhd)\b/i.test(x) ? '4K' : /\b1080[pi]\b/i.test(x) ? '1080p' : /\b720p\b/i.test(x) ? '720p' : /\b(480p|576p|dvdrip|xvid|sd)\b/i.test(x) ? 'SD' : '';
    const src = /remux/i.test(x) ? 'Remux' : /blu-?ray|bdrip|brrip/i.test(x) ? 'BluRay' : /web-?dl/i.test(x) ? 'WEB-DL' : /webrip/i.test(x) ? 'WEBRip' : /\bweb\b/i.test(x) ? 'WEB' : /hdtv/i.test(x) ? 'HDTV' : /dvd/i.test(x) ? 'DVD' : '';
    const hdr = /\b(dv|dovi|dolby ?vision)\b/i.test(x) ? 'Dolby Vision' : /hdr10\+|hdr/i.test(x) ? 'HDR' : '';
    const codec = /x265|h ?265|hevc/i.test(x) ? 'H.265' : /av1/i.test(x) ? 'AV1' : '';
    const se = /\bS(\d{1,2})E(\d{1,3})\b/i.exec(x), sr = /\bS(\d{1,2}) ?- ?S?(\d{1,2})\b/i.exec(x), s1 = /\bS(\d{1,2})\b/i.exec(x) || /\bseason ?(\d{1,2})\b/i.exec(x);
    const season = se ? +se[1] : sr ? +sr[1] : s1 ? +s1[1] : 0;
    const seasonTo = sr ? +sr[2] : season;
    const complete = /complete|integral/i.test(x) && !se;
    return { res, src, hdr, codec, season, seasonTo, episode: se ? +se[2] : 0, pack: !se && (season > 0 || complete), complete, year: +((/\b(19[3-9]\d|20[0-4]\d)\b/.exec(x) || [])[0] || 0) };
  }
  const flQ = t => String(t || '').replace(/[:'’!?,.&()\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  async function flCauta({ q, an, tip, sezon }) {
    q = flQ(q); if (!q) throw Object.assign(new Error('ce caut?'), { code: 400 });
    // „Severance season 1”, „sezonul 2”, „S03” scrise în titlu → serial + sezon
    const ms = /\s+(?:s|season|sezon(?:ul)?)\s*0?(\d{1,2})$/i.exec(q);
    if (ms) { sezon = sezon || +ms[1]; tip = 'series'; q = q.slice(0, ms.index).trim(); }
    const series = tip === 'series' || tip === 'serial';
    const query = series && sezon ? q + ' S' + String(sezon).padStart(2, '0') : q;
    const cat = tip ? (series ? CAT_SER : CAT_FILM).join(',') : [...new Set([...CAT_FILM, ...CAT_SER])].join(',');
    let raw = await flApi({ type: 'name', query, category: cat });
    if (!raw.length && an && !series) raw = await flApi({ type: 'name', query: q + ' ' + an, category: cat });
    let out = raw.map(t => ({ id: t.id, name: t.name, size: +t.size || 0, seeders: +t.seeders || 0, leechers: +t.leechers || 0, done: +t.times_completed || 0, freeleech: !!+t.freeleech, internal: !!+t.internal, doubleup: !!+t.doubleup,
      cat: FL_CAT[+t.category] || String(t.category || ''), ro: /-RO\b/.test(FL_CAT[+t.category] || '') || /rosub|ro ?sub|romanian/i.test(t.name), imdb: t.imdb || '', date: t.upload_date || '', desc: String(t.small_description || '').slice(0, 120), ...relInfo(t.name) }));
    // filmul cu același nume din alt an (remake) iese la urmă; la serial păstrez sezonul cerut
    if (an && !series) out.forEach(o => { o.off = o.year && Math.abs(o.year - an) > 1; });
    if (series && sezon) out = out.filter(o => !o.season || (o.season <= sezon && o.seasonTo >= sezon));
    const RK = { '4K': 4, '1080p': 3, '720p': 2, SD: 1, '': 0 };
    out.sort((a, b) => (!!a.off - !!b.off) || (RK[b.res] - RK[a.res]) || (b.pack - a.pack) || (b.seeders - a.seeders));
    return { query, results: out.slice(0, 60), calls: flCalls.length };
  }
  async function flDescarca(id) {
    const c = flCont(); if (!c) throw Object.assign(new Error('Contul FileList nu e configurat.'), { code: 412 });
    const r = await fetch('https://filelist.io/download.php?' + new URLSearchParams({ id: String(+id), passkey: c.passkey }), { headers: UA, signal: AbortSignal.timeout(20000) });
    const buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok || buf[0] !== 0x64) throw Object.assign(new Error('FileList nu mi-a dat fișierul .torrent (' + r.status + ').'), { code: 502 });
    return addBuf(buf, '');
  }
  async function addBuf(buf, magnet, name) {
    let hash;
    if (magnet) { hash = magnetHash(magnet); if (!hash) throw Object.assign(new Error('Linkul magnet nu are hash (xt=urn:btih:…).'), { code: 400 }); }
    else { hash = infoHash(buf); fs.writeFileSync(path.join(SRC, hash + '.torrent'), buf); }
    const known = H.items[hash];
    await addSource({ hash, magnet });
    const it = record(hash, { name: known?.name || name || magnetName(magnet) || 'torent nou', ...(magnet ? { magnet } : {}) });
    it.again = known ? (known.again || 0) + 1 : 0;
    return { ok: true, hash, again: !!known };
  }

  let playing = null;
  async function addSource(src) {
    if (H.items[src.hash]) H.items[src.hash].nt = {}; // redescărcat → anunț din nou când e gata
    const fd = new FormData();
    if (src.magnet) fd.append('urls', src.magnet); else fd.append('torrents', new Blob([fs.readFileSync(path.join(SRC, src.hash + '.torrent'))]), src.hash + '.torrent');
    fd.append('savepath', '/downloads'); fd.append('sequentialDownload', 'true'); fd.append('firstLastPiecePrio', 'true');
    const out = await qb('/torrents/add', fd, true);
    if (/fail/i.test(out)) throw Object.assign(new Error('Torentul e deja în listă sau linkul e greșit.'), { code: 400 });
  }

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/torente/')) return false;
      const r = route.slice(9);
      try {
        // ---------- biblioteca + descărcările + istoricul, într-un singur răspuns
        if (r === 'lib' || r === 'list') {
          const { live, err } = await sync();
          const L = new Map((live || []).map(x => [x.hash, x]));
          const tr = live ? await qb('/transfer/info').catch(() => ({})) : {};
          const items = Object.values(H.items).sort((a, b) => b.added - a.added).map(it => {
            const x = L.get(it.hash);
            const vids = (it.files || []).filter(f => f.kind === 'video');
            const present = x ? true : vids.length ? vids.some(f => exists(f.path)) : (it.root ? exists(it.root) : false);
            const last = Object.entries(H.watch).filter(([p, w]) => w.hash === it.hash).sort((a, b) => b[1].at - a[1].at)[0];
            return {
              hash: it.hash, name: it.name, added: it.added, size: it.size || x?.size || 0, type: it.type || (parseName(it.name).series ? 'series' : 'movie'),
              meta: it.meta || null, season: it.season || 0, episode: it.episode || 0, key: groupKey(it), canRedo: !!(it.magnet || fs.existsSync(path.join(SRC, it.hash + '.torrent'))),
              live: !!x, present, progress: x ? x.progress : present ? 1 : 0, dl: x?.dlspeed || 0, eta: x?.eta || 0, seeds: x?.num_seeds || 0, state: x?.state || (present ? 'local' : 'gone'),
              stateRo: x ? (STATE_RO[x.state] || x.state) : present ? 'pe disc' : 'șters de pe disc', seq: !!x?.seq_dl, done: x ? x.progress >= 1 : present,
              videos: vids.length, last: last ? { path: last[0], ...prog(last[0]), name: last[0].split('/').pop() } : null,
            };
          });
          return json(res, 200, { ok: true, err: err || '', disk: disk(), dl: tr.dl_info_speed || 0, items });
        }
        if (r === 'lista' && req.method === 'GET') {
          const lr = H.lastRec && Date.now() - H.lastRec.t < 3 * 86400e3 ? { ...H.lastRec, options: H.lastRec.options.map(o => ({ ...o, have: haveIt(o.title), wished: !!Object.values(H.wish).find(w => norm(w.title) === norm(o.title)) })) } : null;
          return json(res, 200, { items: wishOut(), last: lr });
        }
        if (r === 'lista' && req.method === 'POST') {
          const b = await bodyJson(req);
          if (b.del) { delete H.wish[String(b.del)]; saveH(); return json(res, 200, { items: wishOut() }); }
          const a = b.add || {};
          let m = a.title && a.type ? a : null;
          if (!m) { m = await lookup(String(a.q || a.title || ''), +a.year || 0, a.tip); if (!m) return json(res, 404, { error: 'nu găsesc „' + (a.q || a.title) + '” (verifică numele)' }); }
          wishAdd(m, a.why); return json(res, 200, { items: wishOut() });
        }
        if (r === 'recomanda' && req.method === 'POST') {
          const b = await bodyJson(req);
          if (!String(b.cerere || '').trim()) return json(res, 400, { error: 'spune ce ai chef să vezi' });
          return json(res, 200, await recomanda(b.cerere));
        }
        if (r === 'fl/cont') {
          if (req.method === 'POST') {
            if ((ctx.who?.() || {}).role !== 'admin') return json(res, 403, { error: 'doar proprietarul poate seta contul FileList' });
            const b = await bodyJson(req);
            if (b.sterge) { flSave(null); return json(res, 200, { ok: true, cont: null }); }
            const user = String(b.user || '').trim(), pk = String(b.passkey || '').trim();
            if (!user || !/^[a-f0-9]{16,64}$/i.test(pk)) return json(res, 400, { error: 'Pune numele de utilizator și passkey-ul (32 de caractere, din filelist.io/my.php).' });
            const old = flCont(); flSave(user, pk);
            try { await flApi({ type: 'name', query: 'test', category: '4' }); } catch (e) { if (e.code === 401) { flSave(old?.user, old?.passkey); return json(res, 400, { error: e.message }); } }
            return json(res, 200, { ok: true, cont: { user } });
          }
          const c = flCont(); return json(res, 200, { cont: c ? { user: c.user } : null });
        }
        if (r === 'fl/cauta') {
          const p = url.searchParams;
          return json(res, 200, await flCauta({ q: p.get('q'), an: +p.get('an') || 0, tip: p.get('tip') || '', sezon: +p.get('sezon') || 0 }));
        }
        if (r === 'fl/descarca' && req.method === 'POST') {
          const b = await bodyJson(req);
          return json(res, 200, await flDescarca(b.id));
        }
        if (r === 'add' && req.method === 'POST') {
          const ct = String(req.headers['content-type'] || '');
          let buf = null, magnet = '';
          if (ct.includes('json')) {
            const b = await bodyJson(req);
            if (b.path) buf = fs.readFileSync(resolvePath(b.path));
            else {
              const u = String(b.url || '').trim().split(/\s+/)[0];
              if (/^magnet:\?/i.test(u)) magnet = u;
              else if (/^https?:\/\//i.test(u)) { const rr = await fetch(u, { signal: AbortSignal.timeout(20000), headers: UA }); if (!rr.ok) return json(res, 400, { error: 'Nu am putut descărca fișierul .torrent (' + rr.status + ').' }); buf = Buffer.from(await rr.arrayBuffer()); }
              else return json(res, 400, { error: 'Lipește un link magnet (magnet:?xt=…) sau o adresă de fișier .torrent.' });
            }
          } else {
            const chunks = []; let n = 0; for await (const c of req) { chunks.push(c); n += c.length; if (n > 10e6) return json(res, 413, { error: 'fișier prea mare' }); }
            buf = Buffer.concat(chunks);
          }
          return json(res, 200, await addBuf(buf, magnet));
        }
        if (r === 'op' && req.method === 'POST') {
          const b = await bodyJson(req);
          const hashes = [].concat(b.hashes || b.hash || []).filter(okHash);
          if (!hashes.length) return json(res, 400, { error: 'torent necunoscut' });
          let freed = 0;
          for (const hash of hashes) {
            const it = H.items[hash];
            const f = new URLSearchParams({ hashes: hash });
            if (b.op === 'stop') await qb('/torrents/stop', f, true);
            else if (b.op === 'start') await qb('/torrents/start', f, true);
            else if (b.op === 'seq') await qb('/torrents/toggleSequentialDownload', f, true);
            else if (b.op === 'redo') { if (!it) continue; await addSource({ hash, magnet: it.magnet }); it.gone = false; it.again = (it.again || 0) + 1; it.doneAt = 0; saveH(); }
            else if (b.op === 'delfiles' || b.op === 'forget') {
              // șterge fișierele de pe disc (prin qBittorrent dacă torentul e activ, altfel direct, în Coș nu — eliberăm spațiul)
              const live = (await qb('/torrents/info?hashes=' + hash).catch(() => []))[0];
              if (live) { freed += live.completed || 0; f.append('deleteFiles', 'true'); await qb('/torrents/delete', f, true); }
              else if (it) {
                const targets = new Set(); if (it.root) targets.add(it.root); for (const x of it.files || []) if (!it.root) targets.add(x.path);
                for (const p of targets) { try { const rp = resolvePath(p); if (!rp.startsWith(resolvePath(mzDir()) + path.sep)) continue; const st = fs.statSync(rp); freed += st.isDirectory() ? 0 : st.size; fs.rmSync(rp, { recursive: true, force: true }); } catch { /* deja șters */ } }
              }
              if (b.op === 'forget') { delete H.items[hash]; for (const k of Object.keys(H.watch)) if (H.watch[k].hash === hash) delete H.watch[k]; try { fs.unlinkSync(path.join(SRC, hash + '.torrent')); } catch { /* nu era */ } }
              else if (it) { it.gone = true; it.deletedAt = Date.now(); }
              saveH();
            } else return json(res, 400, { error: 'operație necunoscută' });
          }
          return json(res, 200, { ok: true, freed, disk: disk() });
        }
        if (r === 'files') {
          const hash = url.searchParams.get('hash'); if (!okHash(hash)) return json(res, 400, { error: 'torent necunoscut' });
          const files = await filesOf(hash);
          return json(res, 200, { ok: true, files: files.map(f => ({ ...f, w: prog(f.path) })) });
        }
        if (r === 'show') {
          // un serial: toate torentele lui, episoadele (din fișiere + TVmaze), progresul
          const key = url.searchParams.get('key');
          const its = Object.values(H.items).filter(it => groupKey(it) === key);
          if (!its.length) return json(res, 404, { error: 'nu există' });
          const meta = its.find(i => i.meta?.src === 'tvmaze')?.meta || its[0].meta || { title: parseName(its[0].name).title };
          const files = [];
          for (const it of its) for (const f of await filesOf(it.hash)) if (f.kind === 'video') files.push({ ...f, hash: it.hash, s: f.s || it.season || 1, w: prog(f.path) });
          const eps = meta.src === 'tvmaze' && meta.id ? await showEpisodes(meta.id) : [];
          return json(res, 200, { ok: true, meta, files, eps, hashes: its.map(i => i.hash) });
        }
        if (r === 'remeta' && req.method === 'POST') {
          const b = await bodyJson(req); const it = H.items[b.hash]; if (!it) return json(res, 404, { error: 'nu există' });
          const p = parseName(b.title || it.name);
          let m = b.type === 'series' ? await tvShow(p.title) : await wikiMovie(p.title, p.year);
          if (!m) return json(res, 404, { error: 'Nu am găsit nimic pentru „' + p.title + '”.' });
          it.meta = m; it.type = b.type === 'series' ? 'series' : 'movie'; saveH();
          return json(res, 200, { ok: true, meta: m });
        }
        if (r === 'watch' && req.method === 'POST') {
          const b = await bodyJson(req);
          if (!b.path || !(b.t >= 0)) return json(res, 400, { error: 'lipsesc datele' });
          H.watch[b.path] = { t: +b.t, dur: +b.dur || 0, at: Date.now(), hash: okHash(b.hash) ? b.hash : (H.watch[b.path]?.hash || '') };
          saveH(); return json(res, 200, { ok: true });
        }
        if (r === 'media') return json(res, 200, await media(url.searchParams.get('path')));
        if (r === 'sub') {
          const p = url.searchParams.get('path'), id = String(url.searchParams.get('id') || '');
          let text;
          if (id.startsWith('f:')) text = decode(fs.readFileSync(resolvePath(id.slice(2))));
          else if (id.startsWith('s:')) text = decode(await extractSub(resolvePath(p), +id.slice(2)));
          else return json(res, 400, { error: 'subtitrare necunoscută' });
          const cues = parseSubs(fixRo(text));
          if (!cues.length) return json(res, 422, { error: 'Subtitrarea e goală sau într-un format necunoscut.' });
          return json(res, 200, { ok: true, cues });
        }
        if (r === 'stream') {
          // flux convertit pe loc în MP4 fragmentat (mkv, avi, H.265, AC3, mai multe piste…); săritura = repornire cu ?t=
          const f = resolvePath(url.searchParams.get('path'));
          const t = Math.max(0, +url.searchParams.get('t') || 0);
          const ai = url.searchParams.get('a');
          const j = await ffprobe(f); const st = j?.streams || [];
          const vs = st.find(x => x.codec_type === 'video');
          const vcopy = vs && vs.codec_name === 'h264';
          const aMap = ai != null && /^\d+$/.test(ai) ? '0:' + ai : '0:a:0?';
          if (playing) try { playing.kill('SIGKILL'); } catch { /* deja oprit */ }
          // Sincronizare sunet–imagine:
          //  * la video copiat, -ss + copy pornește imaginea de la cadrul-cheie anterior, iar sunetul exact de la t → decalaj;
          //    -noaccurate_seek face ca ambele să pornească din același punct;
          //  * timpii se aduc la zero (genpts, avoid_negative_ts), iar sunetul e reeșantionat după timpii lui (aresample async),
          //    ca golurile/derivele din MKV să nu facă sunetul să „fugă” înainte sau să rămână în urmă;
          //  * la conversie: preset mai rapid (să țină pasul cu redarea) și cadre-cheie la ~2 s (fragmente mici, pornire rapidă).
          const args = ['-hide_banner', '-loglevel', 'error', '-fflags', '+genpts',
            ...(t ? ['-ss', String(t), ...(vcopy ? ['-noaccurate_seek'] : [])] : []), '-i', f, '-map', '0:v:0?', '-map', aMap, '-sn', '-dn',
            ...(vcopy ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'superfast', '-crf', '24', '-g', '48', '-keyint_min', '48', '-vf', "scale='min(1280,iw)':-2", '-pix_fmt', 'yuv420p']),
            '-af', 'aresample=async=1:min_hard_comp=0.1:first_pts=0', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-ar', '48000',
            '-avoid_negative_ts', 'make_zero', '-max_muxing_queue_size', '2048', '-muxdelay', '0',
            '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-frag_duration', '2000000', '-f', 'mp4', 'pipe:1'];
          const ff = spawn('nice', ['-n', '5', 'ffmpeg', ...args], { stdio: ['ignore', 'pipe', 'ignore'] });
          playing = ff;
          res.writeHead(200, { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' });
          ff.stdout.pipe(res);
          const stop = () => { try { ff.kill('SIGKILL'); } catch { /* gata */ } if (playing === ff) playing = null; };
          req.on('close', stop); ff.on('exit', () => { if (playing === ff) playing = null; res.end(); });
          return;
        }
        return json(res, 404, { error: 'nu există' });
      } catch (e) {
        return json(res, typeof e.code === 'number' ? e.code : 500, { error: e.message });
      }
    },
  };
};
