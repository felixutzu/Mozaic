'use strict';
// Voce naturală prin Gemini TTS (API oficial): PCM → ffmpeg → mp3, cache pe disc, răcire la erori, max 2 cereri odată.
// Cheia rămâne pe server. La 429/5xx/timeout răspunde 503 {fallback:true} ca telefonul să folosească vocea lui.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

const MODEL = 'gemini-2.5-flash-preview-tts';
const VOCI = [ // alese din vocile prebuilt Gemini; genul pe baza descrierii Google (Charon/Puck/Fenrir/Orus/Iapetus/Algieba… masculin)
  { nume: 'Charon', descriere: 'masculin, calm, informativ' },
  { nume: 'Puck', descriere: 'masculin, vioi, optimist' },
  { nume: 'Fenrir', descriere: 'masculin, energic, entuziast' },
  { nume: 'Orus', descriere: 'masculin, ferm, sigur pe el' },
  { nume: 'Kore', descriere: 'feminin, ferm, clar' },
  { nume: 'Zephyr', descriere: 'feminin, luminos, vesel' },
  { nume: 'Leda', descriere: 'feminin, tânăr, prietenos' },
  { nume: 'Aoede', descriere: 'feminin, ușor, relaxat' },
];
const PIPER_VOCI = [{ nume: 'mihai', descriere: 'masculin, offline, pe server' }];
const VALID = new Set(VOCI.map(v => v.nume));
const MAX_CACHE = 300 * 1048576;

module.exports = (ctx, opt = {}) => {
  const STATE = ctx.STATE;
  const CACHE = opt.cache || path.join(STATE, 'voce-cache');
  const CHEI = opt.chei || path.join(STATE, 'chei.json');
  const apiUrl = opt.url || 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent';
  fs.mkdirSync(CACHE, { recursive: true });

  const cheie = () => { try { return JSON.parse(fs.readFileSync(CHEI, 'utf8')).google || ''; } catch { return ''; } };
  // răcire: 10 min, apoi 20, 40 … max 2 h; resetată la succes
  let pana = 0, treapta = 0;
  const racit = () => Date.now() < pana;
  function raceste(motiv) {
    const min = Math.min(120, 10 * 2 ** treapta); treapta = Math.min(treapta + 1, 5);
    pana = Date.now() + min * 60e3; console.log(`[voce] gemini răcit ${min} min (${motiv})`);
    return motiv;
  }
  const disponibil = () => !!cheie() && !racit();
  // planul gratuit are ~3 cereri/minut: nu le irosim pe 429; fereastra glisantă ține minte cererile reale trimise
  const lim = () => { try { return Math.max(1, +JSON.parse(fs.readFileSync(CHEI, 'utf8')).gemini_rpm || opt.rpm || 3); } catch { return opt.rpm || 3; } };
  let ferestre = [];
  const folosite = () => { const t = Date.now() - 60e3; ferestre = ferestre.filter(x => x > t); return ferestre.length; };
  const pauzaMinut = e => { // „Please retry in 43.2s” la limita pe minut
    const m = /retry in ([\d.]+)s/i.exec(e.body || ''); return m && /PerMinute|per minute/i.test(e.body || '') ? Math.min(120, Math.ceil(+m[1]) + 2) : 0;
  };

  // coadă: max 2 cereri simultane
  let active = 0; const waiting = [];
  const slot = () => new Promise(res => { const go = () => { active++; res(() => { active--; const n = waiting.shift(); if (n) n(); }); }; active < 2 ? go() : waiting.push(go); });

  function cerere(text, voce, key) {
    const body = JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voce } } } } });
    return new Promise((resolve, reject) => {
      const u = new URL(apiUrl);
      const req = (u.protocol === 'http:' ? http : https).request({ method: 'POST', hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, headers: { 'content-type': 'application/json', 'x-goog-api-key': key, 'content-length': Buffer.byteLength(body) } }, res => {
        const ch = []; res.on('data', c => ch.push(c));
        res.on('end', () => {
          const s = Buffer.concat(ch).toString();
          if (res.statusCode !== 200) return reject(Object.assign(new Error('HTTP ' + res.statusCode), { status: res.statusCode, body: s.slice(0, 3000) }));
          try { const d = JSON.parse(s).candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data; if (!d) throw 0; resolve(Buffer.from(d, 'base64')); }
          catch { reject(Object.assign(new Error('fără audio'), { status: 0, fara: true, body: s.slice(0, 300) })); }
        });
      });
      req.setTimeout(12000, () => req.destroy(Object.assign(new Error('timp depășit'), { status: 504 })));
      req.on('error', reject);
      req.end(body);
    });
  }
  function mp3(pcm, viteza) {
    return new Promise((resolve, reject) => {
      const af = viteza && Math.abs(viteza - 1) > 0.01 ? ['-af', 'atempo=' + Math.min(2, Math.max(0.5, viteza)).toFixed(3)] : [];
      const p = spawn('ffmpeg', ['-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', ...af, '-codec:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { stdio: ['pipe', 'pipe', 'pipe'] });
      const out = []; let err = '';
      p.stdout.on('data', c => out.push(c)); p.stderr.on('data', d => err += d);
      p.stdin.on('error', () => {}); p.stdin.end(pcm);
      const to = setTimeout(() => p.kill('SIGKILL'), 10000);
      p.on('error', e => { clearTimeout(to); reject(e); });
      p.on('close', c => { clearTimeout(to); c === 0 && out.length ? resolve(Buffer.concat(out)) : reject(new Error('ffmpeg: ' + err.slice(-150))); });
    });
  }

  const cheieCache = (voce, viteza, text) => crypto.createHash('sha1').update(['gemini', voce, viteza, text].join('\u0001')).digest('hex');
  const inCurs = new Map(); // aceeași frază cerută de două ori deodată → o singură cerere

  // întoarce { mp3: Buffer, cache: bool } sau aruncă {fallback:true, motiv}
  async function gemini(text, vocea, viteza, o = {}) {
    const voce = VALID.has(vocea) ? vocea : 'Charon';
    viteza = Math.round(Math.min(1.5, Math.max(0.7, +viteza || 1)) * 100) / 100;
    const f = path.join(CACHE, cheieCache(voce, viteza, text) + '.mp3');
    try { const d = await fsp.readFile(f); fsp.utimes(f, new Date(), new Date()).catch(() => {}); return { mp3: d, cache: true }; } catch { /* nu e în cache */ }
    if (o.doarCache) throw Object.assign(new Error('nu e în cache'), { fallback: true, motiv: 'nu e în cache' });
    const key = cheie();
    if (!key) throw Object.assign(new Error('fără cheie'), { fallback: true, motiv: 'lipsește cheia google' });
    if (racit()) throw Object.assign(new Error('răcit'), { fallback: true, motiv: 'gemini răcit încă ' + Math.ceil((pana - Date.now()) / 60e3) + ' min' });
    if (inCurs.has(f)) return inCurs.get(f);
    const pr = (async () => {
      const liber = await slot();
      try {
        if (racit()) throw Object.assign(new Error('răcit'), { fallback: true, motiv: 'gemini răcit' });
        const L = lim();
        for (let i = 0; folosite() >= (o.usor ? L - 1 : L); i++) { // cererile de pregătire (usor) lasă mereu un loc liber pentru un răspuns real
          if (!o.asteapta || i > 70) throw Object.assign(new Error('limită'), { fallback: true, motiv: `limita planului gratuit (${L}/min)` });
          await new Promise(r => setTimeout(r, 1000));
        }
        ferestre.push(Date.now());
        let pcm;
        try { try { pcm = await cerere(text, voce, key); } catch (e) { if (!e.fara || folosite() >= L) throw e; ferestre.push(Date.now()); console.log('[voce] gemini fără audio, reîncerc:', e.body); pcm = await cerere(text, voce, key); } }
        catch (e) {
          if (e.status === 429 && pauzaMinut(e)) { pana = Date.now() + pauzaMinut(e) * 1000; ferestre = Array(lim()).fill(Date.now()); throw Object.assign(e, { fallback: true, motiv: 'limita pe minut, pauză ' + pauzaMinut(e) + ' s' }); }
          if (e.status === 429 || e.status >= 500 || e.status === 504 || e.code === 'ECONNRESET' || e.code === 'ENOTFOUND' || e.code === 'ETIMEDOUT') throw Object.assign(e, { fallback: true, motiv: raceste(e.message) });
          throw Object.assign(e, { fallback: true, motiv: e.message + (e.body ? ' ' + e.body.slice(0, 120) : '') }); // 400 etc.: doar pentru această frază, fără răcire
        }
        treapta = 0;
        const d = await mp3(pcm, viteza);
        try { const t = f + '.tmp' + process.pid + Date.now(); await fsp.writeFile(t, d); await fsp.rename(t, f); } catch (e) { console.log('[voce] cache:', e.message); }
        return { mp3: d, cache: false };
      } finally { liber(); }
    })();
    inCurs.set(f, pr); pr.then(() => inCurs.delete(f), () => inCurs.delete(f));
    return pr;
  }

  // curățare LRU după atime/mtime
  async function curata() {
    try {
      const fs_ = []; let tot = 0;
      for (const n of await fsp.readdir(CACHE)) {
        const p = path.join(CACHE, n);
        try { const s = await fsp.stat(p); if (!s.isFile()) continue; if (/\.tmp/.test(n) && Date.now() - s.mtimeMs > 3600e3) { await fsp.rm(p, { force: true }); continue; } fs_.push({ p, t: Math.max(s.atimeMs, s.mtimeMs), z: s.size }); tot += s.size; } catch { /* dispărut */ }
      }
      fs_.sort((a, b) => a.t - b.t);
      for (const x of fs_) { if (tot <= MAX_CACHE * 0.8) break; await fsp.rm(x.p, { force: true }); tot -= x.z; }
    } catch { /* nimic */ }
  }
  curata();
  const iv = setInterval(curata, 6 * 3600e3); iv.unref?.();

  return {
    gemini, disponibil, curata, VOCI,
    voci: () => ({ gemini: { disponibil: disponibil(), voci: VOCI }, piper: { voci: PIPER_VOCI } }),
    stare: () => ({ racitPanaLa: racit() ? pana : 0, treapta, folosite: folosite(), limita: lim() }),
  };
};
