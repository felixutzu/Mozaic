'use strict';
// Voce: OCR (tesseract), transcriere (whisper.cpp), voce sintetică (Piper), audiocărți. Joburi grele pe coadă, câte unul odată.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { spawn } = require('child_process');

module.exports = ctx => {
  const { STATE, resolvePath, relOf, json, bodyJson } = ctx;
  const MODELS = path.join(STATE, 'modele');
  const TMP = path.join(STATE, 'voce-tmp');
  const HIST = path.join(STATE, 'voce-jobs.json');
  const PIPER = '/opt/piper/piper';
  const VOICE = 'ro_RO-mihai-medium';
  const HF = 'https://huggingface.co/';
  const MODEL_DEFS = {
    small: { file: 'ggml-small-q5_1.bin', url: HF + 'ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin', label: 'transcriere calitate mai bună (small)', mb: 190 },
    base: { file: 'ggml-base-q5_1.bin', url: HF + 'ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin', label: 'transcriere rapidă (base)', mb: 60 },
    piper: {
      file: VOICE + '.onnx', label: 'voce românească (Piper)', mb: 63,
      url: HF + 'rhasspy/piper-voices/resolve/main/ro/ro_RO/mihai/medium/' + VOICE + '.onnx',
      extra: [{ file: VOICE + '.onnx.json', url: HF + 'rhasspy/piper-voices/resolve/main/ro/ro_RO/mihai/medium/' + VOICE + '.onnx.json' }],
    },
  };
  fs.mkdirSync(MODELS, { recursive: true });
  fs.mkdirSync(TMP, { recursive: true });
  try { for (const f of fs.readdirSync(TMP)) fs.rmSync(path.join(TMP, f), { recursive: true, force: true }); } catch { /* nimic */ }

  // ---------- joburi ----------
  let jobs = [];
  try { jobs = JSON.parse(fs.readFileSync(HIST, 'utf8')); } catch { /* gol */ }
  for (const j of jobs) if (j.status === 'running' || j.status === 'queued') { j.status = 'error'; j.msg = 'întrerupt la repornirea serverului'; }
  const runs = new Map(); // id -> { fn, proc, cancel }
  const queue = [];
  let working = false;
  let saveT = 0;
  function saveJobs() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      jobs = jobs.slice(-60);
      fsp.writeFile(HIST, JSON.stringify(jobs.map(j => ({ ...j, text: j.text && j.text.length > 200000 ? undefined : j.text })))).catch(() => {});
    }, 400);
  }
  const pubJob = (j, full) => { const o = { ...j }; if (!full && o.text) { o.hasText = true; o.text = undefined; } return o; };
  function addJob(kind, title, fn, extra = {}) {
    const j = { id: crypto.randomBytes(5).toString('hex'), kind, title, status: 'queued', progress: 0, msg: 'în coadă', t: Date.now(), out: [], ...extra };
    jobs.push(j);
    runs.set(j.id, { fn, proc: null, cancelled: false });
    queue.push(j);
    saveJobs();
    pump();
    return j;
  }
  async function pump() {
    if (working) return;
    const j = queue.shift();
    if (!j) return;
    working = true;
    const r = runs.get(j.id);
    if (r.cancelled) { j.status = 'error'; j.msg = 'anulat'; } else {
      j.status = 'running'; j.msg = 'pornește…'; j.t0 = Date.now();
      try { await r.fn(j, r); if (r.cancelled) { j.status = 'error'; j.msg = 'anulat'; } else { j.status = 'done'; j.progress = 1; j.msg = j.msg === 'pornește…' ? 'gata' : j.msg; } }
      catch (e) { j.status = r.cancelled ? 'error' : 'error'; j.msg = r.cancelled ? 'anulat' : String(e.message || e).slice(0, 300); }
    }
    j.t1 = Date.now();
    runs.delete(j.id);
    saveJobs();
    working = false;
    if (j.status === 'done' && j.kind !== 'model' && !j.silent) { try { ctx.notify('Voce: ' + j.title, j.msg, { kind: 'info' }); } catch { /* nimic */ } }
    setImmediate(pump);
  }

  // rulează un proces; onErr/onOut primesc linii
  function run(r, cmd, args, { onOut, onErr, input, timeout = 3600e3, collect = false } = {}) {
    return new Promise((resolve, reject) => {
      const p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      if (r) r.proc = p;
      let out = '', err = '';
      const lines = fn => { let buf = ''; return d => { buf += d.toString(); const parts = buf.split(/[\r\n]+/); buf = parts.pop(); parts.forEach(fn); }; };
      p.stdout.on('data', onOut ? lines(onOut) : d => { if (collect) out += d; });
      p.stderr.on('data', d => { err = (err + d).slice(-4000); if (onErr) lines(onErr)(d); });
      const to = setTimeout(() => p.kill('SIGKILL'), timeout);
      p.on('error', e => { clearTimeout(to); reject(e); });
      p.on('close', code => { clearTimeout(to); if (r) r.proc = null; code === 0 ? resolve(out) : reject(new Error((r && r.cancelled) ? 'anulat' : `${path.basename(cmd)} a eșuat (${code}): ${err.split('\n').filter(Boolean).pop() || ''}`)); });
      p.stdin.on('error', () => {});
      if (input != null) p.stdin.end(input); else p.stdin.end();
    });
  }

  // ---------- modele (descărcare la prima folosire) ----------
  const modelPath = n => path.join(MODELS, MODEL_DEFS[n].file);
  const hasModel = n => { try { return fs.statSync(modelPath(n)).size > 1e6; } catch { return false; } };
  function download(url, dest, onProg, r, hops = 0) {
    return new Promise((resolve, reject) => {
      if (hops > 6) return reject(new Error('prea multe redirecționări'));
      const req = https.get(url, { headers: { 'User-Agent': 'mozaic-voce' } }, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(download(new URL(res.headers.location, url).href, dest, onProg, r, hops + 1)); }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('descărcare eșuată (HTTP ' + res.statusCode + ')')); }
        const total = +res.headers['content-length'] || 0;
        let got = 0;
        const tmp = dest + '.part';
        const w = fs.createWriteStream(tmp);
        res.on('data', c => { got += c.length; onProg(got, total); });
        res.pipe(w);
        w.on('finish', () => fsp.rename(tmp, dest).then(resolve, reject));
        w.on('error', reject); res.on('error', reject);
        if (r) r.proc = { kill: () => req.destroy(new Error('anulat')) };
      });
      req.on('error', reject);
      req.setTimeout(60000, () => req.destroy(new Error('timp depășit la descărcare')));
    });
  }
  const modelJobs = {};
  function ensureModel(name) { // întoarce jobul de descărcare (existent sau nou) sau null dacă modelul e deja acolo
    if (hasModel(name) && (!MODEL_DEFS[name].extra || MODEL_DEFS[name].extra.every(e => fs.existsSync(path.join(MODELS, e.file))))) return null;
    const ex = modelJobs[name] && jobs.find(j => j.id === modelJobs[name] && (j.status === 'queued' || j.status === 'running'));
    if (ex) return ex;
    const d = MODEL_DEFS[name];
    const j = addJob('model', 'Descărcare: ' + d.label, async (job, r) => {
      const files = [{ file: d.file, url: d.url }, ...(d.extra || [])];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const dest = path.join(MODELS, f.file);
        if (fs.existsSync(dest)) continue;
        await download(f.url, dest, (got, total) => {
          job.progress = ((i + (total ? got / total : 0)) / files.length) * 0.99;
          job.msg = `descarc ${(got / 1048576).toFixed(0)}${total ? ' / ' + (total / 1048576).toFixed(0) : ''} MB`;
        }, r);
      }
      job.msg = 'model descărcat';
    }, { model: name });
    modelJobs[name] = j.id;
    return j;
  }
  // încearcă să pornească descărcarea înăuntrul unui job care are nevoie de model
  async function needModel(job, r, name) {
    if (!ensureModelNow(name)) return;
    job.msg = 'descarc modelul (doar prima dată)…';
    const d = MODEL_DEFS[name];
    const files = [{ file: d.file, url: d.url }, ...(d.extra || [])];
    for (let i = 0; i < files.length; i++) {
      const dest = path.join(MODELS, files[i].file);
      if (fs.existsSync(dest)) continue;
      await download(files[i].url, dest, (got, total) => {
        job.progress = 0.02 * (total ? got / total : 0);
        job.msg = `descarc modelul ${(got / 1048576).toFixed(0)}${total ? ' / ' + (total / 1048576).toFixed(0) : ''} MB (doar prima dată)`;
      }, r);
    }
  }
  const ensureModelNow = name => !(hasModel(name) && (!MODEL_DEFS[name].extra || MODEL_DEFS[name].extra.every(e => fs.existsSync(path.join(MODELS, e.file)))));

  // ---------- utilitare ----------
  const noExt = p => p.replace(/\.[^./]+$/, '');
  const safeName = s => String(s || 'fișier').replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'fișier';
  async function probeDur(f) {
    try { const o = await run(null, 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { collect: true, timeout: 30000 }); return parseFloat(o) || 0; } catch { return 0; }
  }
  const ensureDir = d => fsp.mkdir(d, { recursive: true });
  async function uniq(p) { // dacă există, adaugă (2), (3)
    let c = p, n = 2;
    const ext = path.extname(p), base = p.slice(0, p.length - ext.length);
    while (fs.existsSync(c)) c = `${base} (${n++})${ext}`;
    return c;
  }

  // ---------- OCR ----------
  const IMG_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif|heic)$/i;
  async function ocrFiles(job, r, inputs, { lang = 'ron+eng', makePdf = false, pdfOut = null }) {
    // inputs: căi de imagini; paginile se citesc câte 2 în paralel (tesseract, câte 1 fir fiecare); întoarce textul
    const texts = new Array(inputs.length), pdfs = new Array(inputs.length);
    const env = { ...process.env, OMP_THREAD_LIMIT: inputs.length > 1 ? '1' : '4' };
    let next = 0, done = 0;
    const one = (cmd, args) => new Promise((resolve, reject) => {
      const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env });
      r.procs = r.procs || new Set(); r.procs.add(p);
      let out = '', err = '';
      p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err = (err + d).slice(-500); });
      const to = setTimeout(() => p.kill('SIGKILL'), 300e3);
      p.on('close', c => { clearTimeout(to); r.procs.delete(p); c === 0 ? resolve(out) : reject(new Error(r.cancelled ? 'anulat' : 'tesseract a eșuat: ' + err)); });
      p.on('error', reject);
    });
    const worker = async () => {
      while (next < inputs.length) {
        if (r.cancelled) throw new Error('anulat');
        const i = next++, f = inputs[i];
        texts[i] = (await one('tesseract', [f, 'stdout', '-l', lang, '--psm', '3'])).trim();
        if (makePdf) { const b = f.replace(/\.[^.]+$/, '') + '-ocr'; await one('tesseract', [f, b, '-l', lang, 'pdf']); pdfs[i] = b + '.pdf'; }
        done++; job.msg = `pagina ${done} din ${inputs.length}`; job.progress = 0.1 + 0.88 * done / inputs.length;
      }
    };
    await Promise.all([worker(), inputs.length > 1 ? worker() : null]);
    if (makePdf && pdfs.length) {
      if (pdfs.length === 1) await fsp.copyFile(pdfs[0], pdfOut);
      else await run(r, 'pdfunite', [...pdfs, pdfOut]);
    }
    return texts.map((t, i) => (inputs.length > 1 ? `\n\n--- pagina ${i + 1} ---\n\n` : '') + t).join('').trim();
  }
  async function ocrJob(job, r, spec) {
    const work = path.join(TMP, job.id);
    await ensureDir(work);
    try {
      let imgs = [];
      if (spec.tmp) imgs = spec.tmp.map(id => path.join(TMP, 'up', path.basename(id)));
      else {
        const f = resolvePath(spec.path);
        if (/\.pdf$/i.test(f)) {
          let pages = 1;
          try { pages = +(/Pages:\s+(\d+)/.exec(await run(null, 'pdfinfo', [f], { collect: true, timeout: 30000 }))?.[1]) || 1; } catch { /* nimic */ }
          pages = Math.min(pages, 300);
          for (let p = 1; p <= pages; p++) {
            job.msg = `pregătesc pagina ${p} din ${pages}`; job.progress = 0.02 + 0.08 * p / pages;
            await run(r, 'pdftoppm', ['-r', '200', '-png', '-f', String(p), '-l', String(p), f, path.join(work, 'p')], { timeout: 120e3 });
          }
          imgs = (await fsp.readdir(work)).filter(n => /\.png$/.test(n)).sort().map(n => path.join(work, n));
        } else imgs = [f];
      }
      if (!imgs.length) throw new Error('nu am găsit nicio imagine');
      let pdfOut = null;
      if (spec.pdf && spec.path) pdfOut = await uniq(noExt(resolvePath(spec.path)) + ' (căutabil).pdf');
      const text = await ocrFiles(job, r, imgs, { lang: spec.lang || 'ron+eng', makePdf: !!pdfOut, pdfOut });
      job.text = text;
      job.chars = text.length;
      if (pdfOut) job.out.push(relOf(pdfOut));
      if (spec.save && spec.path) {
        const txt = await uniq(noExt(resolvePath(spec.path)) + '.txt');
        await fsp.writeFile(txt, text);
        job.out.push(relOf(txt));
      }
      job.msg = text ? `${text.split(/\s+/).filter(Boolean).length} cuvinte recunoscute` : 'nu am găsit text';
    } finally { fsp.rm(work, { recursive: true, force: true }).catch(() => {}); }
  }

  // ---------- transcriere ----------
  async function transcribeJob(job, r, spec) {
    const src = spec.abs || resolvePath(spec.path);
    const quality = spec.quality === 'small' ? 'small' : 'base';
    await needModel(job, r, quality);
    const work = path.join(TMP, job.id);
    await ensureDir(work);
    try {
      const dur = await probeDur(src);
      job.dur = dur;
      job.msg = 'convertesc audio…';
      const wav = path.join(work, 'a.wav');
      await run(r, 'ffmpeg', ['-y', '-v', 'error', '-i', src, '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav], { timeout: 1800e3 });
      job.progress = 0.04;
      const out = path.join(work, 'out');
      const args = ['-m', modelPath(quality), '-f', wav, '-l', spec.lang === 'auto' ? 'auto' : (spec.lang || 'ro'), '-t', '4', '-bs', '1', '-bo', '1', '-otxt', '-osrt', '-of', out, '-pp'];
      job.msg = 'transcriu…';
      const t0 = Date.now();
      const onl = l => { const m = /progress\s*=\s*(\d+)%/.exec(l); if (m) { job.progress = 0.04 + 0.95 * (+m[1]) / 100; job.msg = `transcriu… ${m[1]}%`; } };
      await run(r, 'whisper-cli', args, { onErr: onl, onOut: () => {}, timeout: 6 * 3600e3 });
      job.speed = dur ? +((Date.now() - t0) / 1000 / dur).toFixed(2) : 0;
      let txt = (await fsp.readFile(out + '.txt', 'utf8')).replace(/^\s+/gm, '').trim();
      job.text = txt; job.chars = txt.length;
      if (spec.noOut) { job.msg = `gata (${quality}, ${job.speed}× durata)`; return; }
      const base = noExt(src);
      const tf = await uniq(base + '.txt'), sf = tf.replace(/\.txt$/, '.srt');
      await fsp.writeFile(tf, txt + '\n');
      await fsp.copyFile(out + '.srt', sf);
      job.out.push(relOf(tf), relOf(sf));
      job.msg = `gata (${quality}, ${job.speed}× durata)`;
    } finally { fsp.rm(work, { recursive: true, force: true }).catch(() => {}); }
  }

  // ---------- Piper ----------
  let voiceRate = 22050;
  function voiceReady() { return hasModel('piper') && fs.existsSync(modelPath('piper') + '.json'); }
  function loadRate() {
    try {
      const f = modelPath('piper') + '.json';
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      // vocea mihai are chei de diftongi englezești (mai multe caractere) pe care Piper 2023.11.14 nu le acceptă; nu se folosesc la română
      const bad = Object.keys(j.phoneme_id_map || {}).filter(k => [...k].length !== 1);
      if (bad.length) { for (const k of bad) delete j.phoneme_id_map[k]; fs.writeFileSync(f, JSON.stringify(j)); }
      voiceRate = j.audio.sample_rate || 22050;
    } catch { /* implicit */ }
  }
  function cleanText(t) {
    return String(t || '')
      .replace(/\r/g, '').replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^\s{0,3}#{1,6}\s*/gm, '').replace(/[*_`>~|]+/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/[ \t]+/g, ' ');
  }
  function toLines(t, max = 380) { // propoziții, câte una pe linie (Piper rostește fiecare linie separat)
    const out = [];
    for (const para of cleanText(t).split(/\n{2,}|\n(?=\s*[-•\d]+[.)]\s)/)) {
      const p = para.replace(/\s*\n\s*/g, ' ').trim();
      if (!p) continue;
      const sents = p.match(/[^.!?…]+[.!?…]+["”»)]*\s*|[^.!?…]+$/g) || [p];
      let cur = '';
      for (const s of sents) {
        if ((cur + s).length > max && cur) { out.push(cur.trim()); cur = ''; }
        if (s.length > max) { for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max).trim()); continue; }
        cur += s;
      }
      if (cur.trim()) out.push(cur.trim());
    }
    return out.filter(l => /[\p{L}\p{N}]/u.test(l));
  }
  function piperSpawn(model) {
    return spawn(PIPER, ['--model', model, '--output-raw', '--quiet'], { stdio: ['pipe', 'pipe', 'pipe'] });
  }
  let speakBusy = 0;

  // ---------- extragere text ----------
  const decodeEnt = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
  function htmlToText(h) {
    return decodeEnt(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|h[1-6]|li|tr|br)>|<br\s*\/?>/gi, '\n\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function epubChapters(f) {
    const unz = async (...a) => run(null, 'unzip', ['-p', f, ...a], { collect: true, timeout: 60e3 });
    const cont = await unz('META-INF/container.xml');
    const opfPath = /full-path="([^"]+)"/.exec(cont)?.[1];
    if (!opfPath) throw new Error('epub invalid');
    const opf = await unz(opfPath);
    const dir = path.posix.dirname(opfPath);
    const man = {};
    for (const m of opf.matchAll(/<item\b[^>]*>/g)) { const id = /\bid="([^"]+)"/.exec(m[0])?.[1], hr = /\bhref="([^"]+)"/.exec(m[0])?.[1]; if (id && hr) man[id] = hr; }
    const chs = [];
    for (const m of opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)) {
      const hr = man[m[1]]; if (!hr) continue;
      const p = path.posix.normalize((dir === '.' ? '' : dir + '/') + decodeURIComponent(hr));
      let html = '';
      try { html = await unz(p); } catch { continue; }
      const text = htmlToText(html);
      if (text.length < 40) continue;
      const title = decodeEnt(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '') || `Capitolul ${chs.length + 1}`;
      chs.push({ title: title.slice(0, 80), text });
    }
    return chs;
  }
  async function extractChapters(f) {
    if (/\.epub$/i.test(f)) return epubChapters(f);
    if (/\.pdf$/i.test(f)) {
      const t = await run(null, 'pdftotext', ['-layout', f, '-'], { collect: true, timeout: 300e3 });
      return splitChapters(t.replace(/\f/g, '\n\n'));
    }
    if (/\.(html?|xhtml)$/i.test(f)) return [{ title: path.basename(f), text: htmlToText(await fsp.readFile(f, 'utf8')) }];
    return splitChapters(await fsp.readFile(f, 'utf8'));
  }
  function splitChapters(t) {
    // împarte la titluri „# ” (markdown) sau „Capitolul N”, altfel în blocuri de ~25000 caractere dacă e lung
    const lines = t.split('\n');
    const idx = [];
    lines.forEach((l, i) => { if (/^#{1,2}\s+\S/.test(l) || /^\s*(capitolul|cap\.|chapter|partea)\s+[\dIVXLC]+/i.test(l)) idx.push(i); });
    if (idx.length >= 2) {
      const chs = [];
      if (idx[0] > 0 && lines.slice(0, idx[0]).join('').trim().length > 80) chs.push({ title: 'Început', text: lines.slice(0, idx[0]).join('\n') });
      idx.forEach((s, k) => chs.push({ title: lines[s].replace(/^#+\s*/, '').trim().slice(0, 80), text: lines.slice(s, idx[k + 1] ?? lines.length).join('\n') }));
      return chs.filter(c => c.text.trim().length > 40);
    }
    if (t.length <= 40000) return [{ title: 'Text', text: t }];
    const chs = [];
    let cur = '';
    for (const para of t.split(/\n{2,}/)) { cur += para + '\n\n'; if (cur.length > 25000) { chs.push({ title: `Partea ${chs.length + 1}`, text: cur }); cur = ''; } }
    if (cur.trim()) chs.push({ title: `Partea ${chs.length + 1}`, text: cur });
    return chs;
  }

  // ---------- audiocarte ----------
  async function bookJob(job, r, spec) {
    await needModel(job, r, 'piper');
    loadRate();
    let chapters, name;
    if (spec.path) { const f = resolvePath(spec.path); chapters = await extractChapters(f); name = safeName(spec.name || path.basename(f, path.extname(f))); }
    else { chapters = splitChapters(String(spec.text || '')); name = safeName(spec.name || 'Text citit'); }
    chapters = chapters.map(c => ({ ...c, lines: toLines(c.text) })).filter(c => c.lines.length);
    if (!chapters.length) throw new Error('nu am găsit text de citit');
    const totalChars = chapters.reduce((a, c) => a + c.lines.join(' ').length, 0);
    const base = resolvePath('/Cărți/Audio');
    await ensureDir(base);
    const multi = chapters.length > 1;
    const dir = multi ? await uniq(path.join(base, name)) : base;
    if (multi) await ensureDir(dir);
    let done = 0;
    const t0 = Date.now();
    for (let ci = 0; ci < chapters.length; ci++) {
      const c = chapters[ci];
      const outF = multi ? path.join(dir, `${String(ci + 1).padStart(2, '0')} ${safeName(c.title)}.mp3`) : await uniq(path.join(base, name + '.mp3'));
      const tmpOut = outF + '.part.mp3';
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(voiceRate), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k',
        '-metadata', 'title=' + c.title, '-metadata', 'album=' + name, '-metadata', 'track=' + (ci + 1), tmpOut], { stdio: ['pipe', 'ignore', 'pipe'] });
      r.proc = ff;
      const ffDone = new Promise((res, rej) => { ff.on('close', code => code === 0 ? res() : rej(new Error('ffmpeg a eșuat'))); ff.on('error', rej); });
      ff.stdin.on('error', () => {});
      // blocuri de ~1800 caractere, un proces piper pe bloc
      const blocks = [];
      let cur = [], len = 0;
      for (const l of c.lines) { cur.push(l); len += l.length; if (len > 1800) { blocks.push(cur); cur = []; len = 0; } }
      if (cur.length) blocks.push(cur);
      try {
        for (const b of blocks) {
          if (r.cancelled) throw new Error('anulat');
          await new Promise((res, rej) => {
            const p = piperSpawn(modelPath('piper'));
            r.proc = p;
            let err = '';
            p.stderr.on('data', d => { err += d; });
            p.stdout.on('data', d => { ff.stdin.write(d); });
            p.on('error', rej);
            p.on('close', code => code === 0 ? res() : rej(new Error(r.cancelled ? 'anulat' : 'piper a eșuat: ' + err.slice(-200))));
            p.stdin.on('error', () => {});
            p.stdin.end(b.join('\n') + '\n');
          });
          done += b.join(' ').length;
          job.progress = 0.03 + 0.96 * done / totalChars;
          const el = (Date.now() - t0) / 1000, rem = el / Math.max(done, 1) * (totalChars - done);
          job.msg = `capitolul ${ci + 1} din ${chapters.length} · încă ~${rem > 90 ? Math.round(rem / 60) + ' min' : Math.round(rem) + ' s'}`;
        }
        ff.stdin.end();
        await ffDone;
        await fsp.rename(tmpOut, outF);
      } catch (e) { try { ff.kill('SIGKILL'); } catch { /* nimic */ } fsp.rm(tmpOut, { force: true }).catch(() => {}); throw e; }
      job.out.push(relOf(outF));
    }
    job.dir = multi ? relOf(dir) : null;
    job.msg = multi ? `${chapters.length} capitole în ${relOf(dir)}` : `salvat: ${relOf(job.out[0])}`;
  }

  // ---------- rute ----------
  function status() {
    return {
      models: Object.fromEntries(Object.entries(MODEL_DEFS).map(([k, d]) => [k, { ok: k === 'piper' ? voiceReady() : hasModel(k), label: d.label, mb: d.mb }])),
      queue: queue.length + (working ? 1 : 0),
      jobs: jobs.slice(-40).reverse().map(j => pubJob(j)),
    };
  }
  async function readRaw(req, limit) {
    return new Promise((resolve, reject) => {
      let n = 0; const ch = [];
      req.on('data', c => { n += c.length; if (n > limit) { reject(new Error('prea mare')); req.destroy(); } else ch.push(c); });
      req.on('end', () => resolve(Buffer.concat(ch))); req.on('error', reject);
    });
  }
  const mustExist = p => { const f = resolvePath(p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) throw new Error('fișierul nu există'); return f; };

  // ---------- conversație vocală rapidă ----------
  // Piper ținut pornit (modelul rămâne în memorie): o propoziție în ~0,1–0,3 s în loc de ~2 s.
  let pw = null, pwQ = [], pwBuf = '', pwIdle = null, pwN = 0;
  function piperWorker() {
    clearTimeout(pwIdle);
    pwIdle = setTimeout(() => { try { pw?.kill(); } catch { /* nimic */ } pw = null; }, 5 * 60000);
    if (pw) return pw;
    pw = spawn(PIPER, ['--model', modelPath('piper'), '--json-input', '--output_dir', TMP, '--quiet', '--sentence_silence', '0.1'], { stdio: ['pipe', 'pipe', 'pipe'] });
    pwBuf = '';
    pw.stderr.on('data', () => {});
    pw.stdin.on('error', () => {});
    pw.stdout.on('data', d => {
      pwBuf += d; let k;
      while ((k = pwBuf.indexOf('\n')) >= 0) { pwBuf = pwBuf.slice(k + 1); const q = pwQ.shift(); if (q) q.ok(); }
    });
    pw.on('close', () => { pw = null; for (const q of pwQ.splice(0)) q.fail(new Error('vocea s-a oprit')); });
    return pw;
  }
  // frazele scurte (confirmări, „o secundă…”) se păstrează gata rostite
  const RCACHE = path.join(STATE, 'voce-cache');
  async function rostesteCache(text) {
    if (text.length > 90) return { f: await rosteste(text), tmp: true };
    const f = path.join(RCACHE, crypto.createHash('sha1').update(VOICE + '|' + text).digest('hex').slice(0, 20) + '.wav');
    try { await fsp.access(f); return { f, tmp: false }; } catch {}
    const g = await rosteste(text);
    await fsp.mkdir(RCACHE, { recursive: true });
    await fsp.rename(g, f).catch(() => fsp.copyFile(g, f));
    // păstrăm cel mult ~400 de fraze
    fsp.readdir(RCACHE).then(async l => { if (l.length > 400) for (const x of l.slice(0, 100)) await fsp.rm(path.join(RCACHE, x), { force: true }); }).catch(() => {});
    return { f, tmp: false };
  }
  function rosteste(text) {
    return new Promise((ok, fail) => {
      const f = path.join(TMP, 'r' + Date.now().toString(36) + (pwN++) + '.wav');
      const t = setTimeout(() => fail(new Error('prea lent')), 20000);
      pwQ.push({ ok: () => { clearTimeout(t); ok(f); }, fail: e => { clearTimeout(t); fail(e); } });
      piperWorker().stdin.write(JSON.stringify({ text, output_file: f }) + '\n');
    });
  }
  async function groqStt(buf, type) {
    let key = ''; try { key = JSON.parse(fs.readFileSync(path.join(STATE, 'chei.json'), 'utf8')).groq || ''; } catch {}
    if (!key) return null;
    const ext = /ogg/.test(type || '') ? 'ogg' : /mp4|m4a|aac/.test(type || '') ? 'm4a' : /wav/.test(type || '') ? 'wav' : 'webm';
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type: type || 'audio/webm' }), 'voce.' + ext);
    fd.append('model', 'whisper-large-v3-turbo'); fd.append('language', 'ro'); fd.append('response_format', 'json'); fd.append('temperature', '0');
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: fd, signal: ac.signal });
      if (!r.ok) throw new Error('status ' + r.status);
      return String((await r.json()).text || '').trim();
    } finally { clearTimeout(tm); }
  }
  // transcriere rapidă (whisper, pe server — privat), câte una odată
  let ascBusy = Promise.resolve();
  function asculta(buf, model) {
    const run = ascBusy.then(async () => {
      const id = crypto.randomBytes(5).toString('hex'), src = path.join(TMP, 'a' + id), wav = src + '.wav';
      await fsp.writeFile(src, buf);
      try {
        await new Promise((ok, no) => { const p = spawn('ffmpeg', ['-y', '-v', 'error', '-i', src, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav]); p.on('close', c => c === 0 ? ok() : no(new Error('nu pot citi înregistrarea'))); p.on('error', no); });
        return await new Promise((ok, no) => {
          let out = '';
          const p = spawn('whisper-cli', ['-m', modelPath(model), '-f', wav, '-l', 'ro', '-t', '4', '-nt', '-np', '-bs', '1', '-bo', '1'], { stdio: ['ignore', 'pipe', 'ignore'] });
          const t = setTimeout(() => p.kill('SIGKILL'), 45000);
          p.stdout.on('data', d => { out += d; });
          p.on('close', () => { clearTimeout(t); ok(out.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()); });
          p.on('error', no);
        });
      } finally { fsp.rm(src, { force: true }).catch(() => {}); fsp.rm(wav, { force: true }).catch(() => {}); }
    });
    ascBusy = run.catch(() => {});
    return run;
  }

  const rostire = require('./voce/rostire')(ctx);
  // notiță vocală: transcriere pe coada comună (fără .txt/.srt alături), restul în mods/voce/notite.js
  const notite = require('./voce/notite')(ctx, {
    probeDur,
    transcrie(abs, title, ok, fail) {
      addJob('transcribe', title, async (job, r) => {
        await transcribeJob(job, r, { abs, quality: 'small', lang: 'ro', noOut: true });
        const text = job.text; job.text = undefined; job.hasText = false;
        setImmediate(() => ok(text));
      }, { silent: true });
      // eșecul jobului (model lipsă, ffmpeg…) se raportează prin interogarea stării jobului
      const j = jobs[jobs.length - 1];
      const t = setInterval(() => { if (j.status === 'error') { clearInterval(t); fail(j.msg || 'transcrierea a eșuat'); } else if (j.status === 'done') clearInterval(t); }, 1500);
    },
  });

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/voce/')) return false;
      if (await notite.route(req, res, url, route)) return true;
      try {
        if (route === '/voce/status') return json(res, 200, status());
        if (req.method === 'GET' && route === '/voce/voci') return json(res, 200, rostire.voci());
        if (req.method === 'POST' && route === '/voce/rostire') { // o propoziție, rapid (pentru conversația vocală)
          const b = await bodyJson(req);
          const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 600);
          if (!/[\p{L}\p{N}]/u.test(text)) return json(res, 400, { error: 'nu e text' });
          const vv = b.voce && typeof b.voce === 'object' ? b.voce : {};
          if (vv.motor === 'gemini') { // voce naturală; la orice problemă telefonul folosește vocea lui pentru această frază
            try {
              const r = await rostire.gemini(text, vv.nume, vv.viteza, { doarCache: !!vv.doarCache, usor: !!vv.usor });
              res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': r.mp3.length, 'Cache-Control': 'private, max-age=86400', 'X-Voce-Cache': r.cache ? '1' : '0' });
              return res.end(r.mp3);
            } catch (e) { return json(res, 503, { fallback: true, motiv: String(e.motiv || e.message).slice(0, 200) }); }
          }
          if (!voiceReady()) { const j = ensureModel('piper'); return json(res, 503, { error: 'vocea se descarcă prima dată', job: j ? j.id : null }); }
          const { f, tmp } = await rostesteCache(text);
          const data = await fsp.readFile(f); if (tmp) fsp.rm(f, { force: true }).catch(() => {});
          res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': data.length, 'Cache-Control': tmp ? 'no-store' : 'private, max-age=86400' });
          return res.end(data);
        }
        if (req.method === 'POST' && route === '/voce/asculta') { // înregistrare scurtă → text (whisper pe server)
          const want = url.searchParams.get('model') === 'small' ? 'small' : 'base', model = hasModel(want) ? want : hasModel('base') ? 'base' : hasModel('small') ? 'small' : null;
          let hasGroq = false; try { hasGroq = !!JSON.parse(fs.readFileSync(path.join(STATE, 'chei.json'), 'utf8')).groq; } catch {}
          if (!model && (!hasGroq || url.searchParams.get('privat') === '1')) { ensureModel('base'); return json(res, 503, { error: 'modelul de transcriere se descarcă prima dată' }); }
          const chunks = []; let size = 0;
          for await (const c of req) { size += c.length; if (size > 4e6) return json(res, 413, { error: 'înregistrare prea lungă' }); chunks.push(c); }
          if (size < 1000) return json(res, 200, { text: '' });
          const audio = Buffer.concat(chunks);
          // cu cheie Groq (și dacă nu s-a cerut „privat”): whisper-large-v3-turbo, rapid și precis; altfel whisper local
          if (url.searchParams.get('privat') !== '1') {
            const t = await groqStt(audio, req.headers['content-type']).catch(e => { console.error('voce: Groq', e.message); return null; });
            if (t != null) return json(res, 200, { text: t, motor: 'groq' });
          }
          if (!model) return json(res, 502, { error: 'transcrierea Groq nu a mers' });
          return json(res, 200, { text: await asculta(audio, model), motor: 'local' });
        }
        if (route === '/voce/job') {
          const j = jobs.find(x => x.id === url.searchParams.get('id'));
          return j ? json(res, 200, pubJob(j, true)) : json(res, 404, { error: 'job necunoscut' });
        }
        if (req.method === 'POST' && route === '/voce/cancel') {
          const b = await bodyJson(req);
          const r = runs.get(b.id);
          if (r) { r.cancelled = true; try { r.proc && r.proc.kill('SIGKILL'); r.procs && r.procs.forEach(p => p.kill('SIGKILL')); } catch { /* nimic */ } const j = jobs.find(x => x.id === b.id); if (j && j.status === 'queued') { j.status = 'error'; j.msg = 'anulat'; const qi = queue.indexOf(j); if (qi >= 0) queue.splice(qi, 1); runs.delete(b.id); saveJobs(); } }
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST' && route === '/voce/clear') { jobs = jobs.filter(j => j.status === 'queued' || j.status === 'running'); saveJobs(); return json(res, 200, { ok: true }); }
        if (req.method === 'POST' && route === '/voce/model') {
          const b = await bodyJson(req);
          if (!MODEL_DEFS[b.name]) return json(res, 400, { error: 'model necunoscut' });
          const j = ensureModel(b.name);
          return json(res, 200, { job: j ? j.id : null });
        }
        if (req.method === 'PUT' && route === '/voce/upload') { // imagine temporară (din scanner), înainte de OCR
          const id = crypto.randomBytes(6).toString('hex') + '.jpg';
          await ensureDir(path.join(TMP, 'up'));
          await fsp.writeFile(path.join(TMP, 'up', id), await readRaw(req, 40e6));
          return json(res, 200, { id });
        }
        if (req.method === 'POST' && route === '/voce/ocr') {
          const b = await bodyJson(req);
          let title;
          if (b.tmp) { if (!Array.isArray(b.tmp) || !b.tmp.length) throw new Error('nicio imagine'); title = 'Text din scanare'; for (const id of b.tmp) if (!fs.existsSync(path.join(TMP, 'up', path.basename(id)))) throw new Error('imaginea temporară a expirat'); }
          else { const f = mustExist(b.path); if (!IMG_RE.test(f) && !/\.pdf$/i.test(f)) throw new Error('doar imagini sau PDF'); title = 'Text din ' + path.basename(f); }
          const j = addJob('ocr', title, (job, r) => ocrJob(job, r, b), { src: b.path || null });
          return json(res, 200, { job: j.id });
        }
        if (req.method === 'POST' && route === '/voce/transcribe') {
          const b = await bodyJson(req);
          const f = mustExist(b.path);
          const j = addJob('transcribe', 'Transcriere: ' + path.basename(f), (job, r) => transcribeJob(job, r, b), { src: b.path });
          return json(res, 200, { job: j.id });
        }
        if (req.method === 'POST' && route === '/voce/text') { // text extras dintr-un fișier, ca previzualizare pentru „ascultă”
          const b = await bodyJson(req);
          const chs = await extractChapters(mustExist(b.path));
          return json(res, 200, { chapters: chs.map(c => ({ title: c.title, chars: c.text.length })), text: chs.map(c => c.text).join('\n\n').slice(0, 400000) });
        }
        if (req.method === 'POST' && route === '/voce/audiobook') {
          const b = await bodyJson(req);
          if (b.path) mustExist(b.path); else if (!String(b.text || '').trim()) throw new Error('nu e text');
          const j = addJob('book', 'Audiocarte: ' + (b.name || (b.path ? path.basename(b.path) : 'text')), (job, r) => bookJob(job, r, b));
          return json(res, 200, { job: j.id });
        }
        if (req.method === 'POST' && route === '/voce/speak') {
          const b = await bodyJson(req);
          const text = String(b.text || '').slice(0, 20000);
          if (!voiceReady()) {
            const j = ensureModel('piper');
            return json(res, 503, { error: 'vocea se descarcă prima dată', job: j ? j.id : null });
          }
          if (speakBusy >= 2) return json(res, 429, { error: 'ocupat' });
          const lines = toLines(text);
          if (!lines.length) return json(res, 400, { error: 'nu e text de citit' });
          loadRate();
          speakBusy++;
          const p = piperSpawn(modelPath('piper'));
          const ff = spawn('ffmpeg', ['-v', 'error', '-f', 's16le', '-ar', String(voiceRate), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
          res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' });
          p.stdout.pipe(ff.stdin); ff.stdout.pipe(res);
          p.stdin.on('error', () => {}); ff.stdin.on('error', () => {}); p.stderr.on('data', () => {});
          p.stdin.end(lines.join('\n') + '\n');
          let fin = false;
          const end = () => { if (fin) return; fin = true; speakBusy--; try { p.kill('SIGKILL'); } catch { /* nimic */ } try { ff.kill('SIGKILL'); } catch { /* nimic */ } };
          res.on('close', end); ff.on('close', end);
          return;
        }
        return json(res, 404, { error: 'nu există' });
      } catch (e) {
        if (!res.headersSent) return json(res, 400, { error: String(e.message || e) });
        res.end();
      }
    },
  };
};
