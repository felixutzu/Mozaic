/* Mozaic — motorul de texturi 3D pentru plăci (window.MZTex)
   Un singur <canvas> WebGL1, plăcile își „decupează” zona cu gl.scissor. Zero cadre în repaus.
   Tipurile de textură stau în lib/tex/<id>.js și se înregistrează cu MZTex.register(id, def).
   API: register, types, attach, detach, tap, kick, hold, setEnabled, setQuality, setSound, pause, freeze,
        mount, setHidden, setSoundPick, drawNow, supported */
(function () {
'use strict';
if (window.MZTex) return;

const defs = {}, order = [];
const tiles = new Map();            // element -> T
let cv = null, gl = null, G = null, ctxLost = false, glFailed = false;
let host = { parent: null, before: null, fixed: true, hidden: null, size: null, view: null };
let enabled = true, quality = 'auto', soundOn = true, paused = false, frozen = false;
let running = false, last = 0, holdUntil = 0, level = 0, slow = 0, gest = null;
const LOW = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const LV = [{ dpr: 1.75, layers: 24 }, { dpr: 1.25, layers: 18 }, { dpr: 1, layers: 12 }, { dpr: 0.75, layers: 8 }];
const q = { dpr: 1, layers: 18 };
function computeQ() {
  let b;
  if (quality === 'mare') b = { dpr: 2, layers: 28 };
  else if (quality === 'mica') b = { dpr: 1, layers: 14 };
  else b = LV[Math.max(level, LOW ? 1 : 0)];
  q.dpr = Math.max(0.5, Math.min(b.dpr, window.devicePixelRatio || 1)); q.layers = b.layers;
}
computeQ();

// ------------------------------------------------------------------ stil minim
const st = document.createElement('style');
st.textContent = '.mz-tex{touch-action:none;-webkit-user-select:none;user-select:none}';
document.head.appendChild(st);

// ------------------------------------------------------------------ GL: resurse comune
const pts = { arr: new Float32Array(32), i: 0,
  push(x, y, s) { const k = (this.i++ % 8) * 4; this.arr[k] = x; this.arr[k + 1] = y; this.arr[k + 2] = s; this.arr[k + 3] = 70; },
  decay(dt) { let e = 0; const f = Math.pow(0.12, dt); for (let i = 0; i < 8; i++) { const a = this.arr; a[i * 4 + 2] *= f; if (a[i * 4 + 2] < 0.01) a[i * 4 + 2] = 0; e += a[i * 4 + 2]; } return e; },
  last() { const k = ((this.i - 1 + 8) % 8) * 4; return [this.arr[k], this.arr[k + 1]]; } };

const CELL = 12;
const field = { active: false, FW: 1, FH: 1, f: new Float32Array(2), bytes: new Uint8Array(4), tex: null, dirty: false, lastE: 0,
  resize(W, H) {
    this.FW = Math.ceil(W / CELL) + 1; this.FH = Math.ceil(H / CELL) + 1;
    this.f = new Float32Array(this.FW * this.FH * 2); this.bytes = new Uint8Array(this.FW * this.FH * 4);
    if (!gl) return;
    if (!this.tex) this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.upload();
  },
  upload() {
    if (!gl || !this.tex) return;
    const f = this.f, b = this.bytes;
    for (let i = 0, j = 0; i < f.length; i += 2, j += 4) {
      b[j] = Math.max(0, Math.min(255, 128 + f[i] * 127)); b[j + 1] = Math.max(0, Math.min(255, 128 + f[i + 1] * 127)); b[j + 2] = 0; b[j + 3] = 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.FW, this.FH, 0, gl.RGBA, gl.UNSIGNED_BYTE, b);
    this.dirty = false;
  },
  brush(x, y, vx, vy) {
    const R = 54, r2 = R * R, cx = x / CELL, cy = y / CELL, rc = R / CELL, FW = this.FW, FH = this.FH, f = this.f;
    const sp = Math.hypot(vx, vy) || 1, k = Math.min(1, sp / 18), dx = vx / sp * k, dy = vy / sp * k;
    for (let gy = Math.max(0, Math.floor(cy - rc)); gy <= Math.min(FH - 1, Math.ceil(cy + rc)); gy++)
      for (let gx = Math.max(0, Math.floor(cx - rc)); gx <= Math.min(FW - 1, Math.ceil(cx + rc)); gx++) {
        const ddx = gx * CELL - x, ddy = gy * CELL - y, d2 = ddx * ddx + ddy * ddy;
        if (d2 > r2) continue;
        const w = (1 - d2 / r2) * (1 - d2 / r2) * 0.55, i = (gy * FW + gx) * 2;
        f[i] += (dx - f[i]) * w; f[i + 1] += (dy - f[i + 1]) * w;
        const l = Math.hypot(f[i], f[i + 1]); if (l > 1) { f[i] /= l; f[i + 1] /= l; }
      }
    this.dirty = true;
  },
  relax(dt) {   // blana revine încet (~2,5 s)
    const f = this.f, k = Math.pow(0.35, dt); let e = 0;
    for (let i = 0; i < f.length; i++) { f[i] *= k; const a = Math.abs(f[i]); if (a < 0.004) f[i] = 0; else e += a; }
    return e;
  } };

function mkProg(vs, fs, attrs) {
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  (attrs || []).forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

let maskProg = null;
function initGL() {
  const o = { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false };
  gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
  if (!gl) { glFailed = true; return false; }
  G.gl = gl;
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  G.quad = quad;
  const noise = gl.createTexture(), N = 256, d = new Uint8Array(N * N * 4);
  let s = 1234567; for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 256 | 0;
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  G.noiseTex = noise;
  field.tex = null; field.resize(G.W || 1, G.H || 1);
  // rotunjirea colțurilor (șterge ce iese din dreptunghiul rotunjit al plăcii)
  maskProg = mkProg(`attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vPx; varying vec2 vSz;
void main(){ vPx = aP * uRect.zw; vSz = uRect.zw; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`, `
precision mediump float; uniform float uR; varying vec2 vPx; varying vec2 vSz;
void main(){ vec2 h = vSz * 0.5; vec2 p = abs(vPx - h) - (h - uR); if (length(max(p, 0.0)) <= uR || max(p.x, p.y) < 0.0) discard; gl_FragColor = vec4(0.0); }`, ['aP']);
  return true;
}

G = { gl: null, quad: null, noiseTex: null, field, pts, W: 1, H: 1, dpr: 1, q, snd: null,
  prog: (vs, fs, attrs) => mkProg(vs, fs, attrs),
  // leagă bufferul pătrat și activează exact n atribute
  useQuad() { gl.bindBuffer(gl.ARRAY_BUFFER, G.quad); G.attrs(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); },
  attrs(n) { for (let i = 0; i < 6; i++) { if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i); } },
  kick: () => kick(), hold: ms => hold(ms),
  // imagini reale (public/textura/img/<nume>[-n][-512].webp): întoarce textura GL sau null cât se încarcă (apoi redesenează singur).
  // G.img('caramida') = culoarea, G.img('caramida', 'n') = harta de relief (normale). Pe calitate mică / telefoane slabe se ia varianta de 512 px.
  imgs: {},
  img(name, kind) {
    const small = quality === 'mica' || (quality === 'auto' && (G.q.dpr <= 1.25 || level > 0));
    const key = name + (kind === 'n' ? '-n' : '') + (small ? '-512' : '');
    const c = G.imgs[key]; if (c) return c.tex;
    const e = G.imgs[key] = { tex: null }, im = new Image(), g0 = gl;
    im.onload = () => { if (gl !== g0 || !gl) return;
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      e.tex = t; hold(150); };
    im.onerror = () => { e.failed = true; };
    im.src = '/textura/img/' + key + '.webp';
    return null;
  },
  imgInfo: null };
fetch('/textura/img/info.json').then(r => r.json()).then(j => { G.imgInfo = j; }).catch(() => {});
Object.defineProperty(G, 'noise', { get: () => G.noiseTex });

// ------------------------------------------------------------------ SUNET
const SDEF = {};   // eșantioanele Freesound au fost scoase (utilizatorul nu le-a vrut); rămân doar sunetele sintetizate
let soundPick = null;
const snd = (() => {
  let AC = null, nbuf = null; const SB = {}, loading = {}; const lastPick = {};
  let loopSrc = null, loopGain = null, loopKind = '', loopT = 0;
  const S = {
    on: true,
    ac() {
      if (!S.on) return null;
      if (!AC) {
        try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
        const n = AC.sampleRate * 2; nbuf = AC.createBuffer(1, n, AC.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (AC.state === 'suspended') AC.resume();
      return AC;
    },
    unlock() { if (S.ac()) S.load(); },
    load() {
      let pick = SDEF;
      try { pick = Object.assign({}, SDEF, soundPick || JSON.parse(localStorage.getItem('tx-sunete') || '{}')); } catch (e) { /* implicit */ }
      const need = new Set(); for (const T of tiles.values()) for (const c of (T.def.sounds || [])) need.add(c);
      for (const c of need) {
        if (loading[c] || !pick[c]) continue; loading[c] = 1; SB[c] = [];
        for (const id of pick[c]) fetch(`/textura/snd/${c}/${id}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
          .then(b => new Promise((ok, no) => { const r = AC.decodeAudioData(b, ok, no); if (r && r.catch) r.catch(no); })).then(buf => SB[c].push(buf)).catch(() => {});
      }
    },
    reset() { for (const k of Object.keys(loading)) delete loading[k]; for (const k of Object.keys(SB)) delete SB[k]; if (AC) S.load(); },
    sample(c, { g = 1, rate = 1, delay = 0, vary = 0.08 } = {}) {
      const l = SB[c]; if (!S.on || !AC || !l || !l.length) return false;
      let i = Math.random() * l.length | 0; if (l.length > 1 && i === lastPick[c]) i = (i + 1) % l.length; lastPick[c] = i;
      const s = AC.createBufferSource(); s.buffer = l[i]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
      const gn = AC.createGain(); gn.gain.value = g; s.connect(gn).connect(AC.destination); s.start(AC.currentTime + delay); return true;
    },
    rub(c, speed) {
      const l = SB[c]; if (!S.on || !AC || !l || !l.length) return false;
      if (loopKind !== c) {
        S.stopRub(); loopSrc = AC.createBufferSource(); loopSrc.buffer = l[Math.random() * l.length | 0]; loopSrc.loop = true;
        loopGain = AC.createGain(); loopGain.gain.value = 0; loopSrc.connect(loopGain).connect(AC.destination); loopSrc.start(0, Math.random() * loopSrc.buffer.duration); loopKind = c;
      }
      loopSrc.playbackRate.setTargetAtTime(0.85 + Math.min(0.4, speed / 120), AC.currentTime, 0.05);
      loopGain.gain.setTargetAtTime(Math.min(0.9, speed / 35), AC.currentTime, 0.04);
      clearTimeout(loopT); loopT = setTimeout(() => loopGain && loopGain.gain.setTargetAtTime(0, AC.currentTime, 0.08), 90);
      return true;
    },
    stopRub() {
      if (loopSrc && AC) { const s = loopSrc, g = loopGain; g.gain.setTargetAtTime(0, AC.currentTime, 0.06); setTimeout(() => { try { s.stop(); } catch (e) { /* oprit */ } }, 400); }
      loopSrc = loopGain = null; loopKind = '';
    },
  };
  function noise(ac, t, dur, { type = 'bandpass', f = 1000, f2, q = 1, g = 0.3, att = 0.002 } = {}) {
    const s = ac.createBufferSource(); s.buffer = nbuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = ac.createGain(); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + att); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl).connect(gn).connect(ac.destination); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(ac, t, dur, f1, f2, g, type) {
    const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = ac.createGain(); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + 0.004); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  // rezerve sintetizate (când eșantioanele nu s-au încărcat); apelate de tipurile de textură
  S.synth = {
    brick() { const ac = S.ac(); if (!ac) return; const t = ac.currentTime;
      tone(ac, t, 0.18, 130, 45, 0.55);
      noise(ac, t, 0.09, { type: 'highpass', f: 2500, g: 0.5 });
      noise(ac, t + 0.01, 0.35, { type: 'bandpass', f: 1400, f2: 500, q: 0.8, g: 0.35 });
      for (let i = 0; i < 9; i++) { const dt = 0.12 + Math.random() * 0.55; noise(ac, t + dt, 0.025 + Math.random() * 0.03, { type: 'bandpass', f: 2500 + Math.random() * 4000, q: 4, g: 0.12 + Math.random() * 0.15 }); } },
    squish(depth = 1) { const ac = S.ac(); if (!ac) return; const t = ac.currentTime;
      noise(ac, t, 0.32, { type: 'bandpass', f: 900, f2: 260, q: 5, g: 0.35 * depth, att: 0.02 });
      noise(ac, t, 0.22, { type: 'lowpass', f: 500, f2: 150, q: 1, g: 0.3 * depth, att: 0.01 });
      tone(ac, t + 0.02, 0.18, 220, 120, 0.08 * depth, 'triangle'); },
    unsquish() { const ac = S.ac(); if (!ac) return; const t = ac.currentTime;
      noise(ac, t, 0.25, { type: 'bandpass', f: 300, f2: 1100, q: 6, g: 0.22, att: 0.015 }); tone(ac, t + 0.03, 0.12, 300, 520, 0.05, 'sine'); },
    drop(s = 1) { const ac = S.ac(); if (!ac) return; const t = ac.currentTime, f = 500 + Math.random() * 500;
      tone(ac, t, 0.09, f, f * 2.6, 0.22 * s); noise(ac, t, 0.05, { type: 'bandpass', f: 3000, q: 2, g: 0.06 * s }); tone(ac, t + 0.05, 0.12, f * 1.4, f * 2.2, 0.08 * s); },
    brush(speed, kind) { const ac = S.ac(); if (!ac) return; const t = ac.currentTime, g = Math.min(0.22, speed / 90);
      if (kind === 'frunze') { for (let i = 0; i < 2; i++) noise(ac, t + Math.random() * 0.05, 0.04 + Math.random() * 0.05, { type: 'bandpass', f: 3500 + Math.random() * 3000, q: 3, g: g * (0.6 + Math.random()) }); }
      else noise(ac, t, 0.12, { type: 'lowpass', f: 900 + speed * 8, q: 0.5, g: g * 0.6, att: 0.03 }); },
  };
  return S;
})();
G.snd = snd;

// ------------------------------------------------------------------ plăcile și desenarea
function hostHidden() { try { return !!(host.hidden && host.hidden()); } catch (e) { return false; } }
function ensureCanvas() {
  if (cv) return true;
  if (glFailed) return false;
  cv = document.createElement('canvas'); cv.id = 'mz-tex-cv'; cv.setAttribute('aria-hidden', 'true');
  const s = cv.style; s.position = host.fixed ? 'fixed' : 'absolute'; s.left = '0'; s.top = '0'; if (!host.size) { s.width = '100%'; s.height = '100%'; } s.zIndex = '0'; s.pointerEvents = 'none'; s.display = 'block';
  const par = host.parent || document.body;
  if (host.before && host.before.parentNode === par) par.insertBefore(cv, host.before); else par.insertBefore(cv, par.firstChild);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ctxLost = true; for (const T of tiles.values()) setLive(T, false); });
  cv.addEventListener('webglcontextrestored', () => {
    ctxLost = false; G.imgs = {}; try { if (!initGL()) return; } catch (e) { return; }
    for (const d of Object.values(defs)) d.inited = false;
    for (const T of tiles.values()) { T.data = {}; T.failed = false; }
    refreshLive(); kick();
  });
  let ok = false; try { ok = initGL(); } catch (e) { console.warn('textură GL', e); }
  if (!ok) { glFailed = true; gl = null; cv.remove(); cv = null; return false; }
  return true;
}
function setLive(T, on) {
  T.live = on;
  T.el.classList.toggle('tex-live', on);
}
function refreshLive() { for (const T of tiles.values()) setLive(T, enabled && !!gl && !ctxLost && !T.failed && !T.def.failed); if (cv) cv.style.display = enabled ? 'block' : 'none'; }

function ensureDef(def) {
  if (def.inited) return !def.failed;
  def.inited = true;
  try { def.init && def.init(G); def.failed = false; } catch (e) { def.failed = true; console.warn('textură: ' + def.id, e); for (const T of tiles.values()) if (T.def === def) setLive(T, false); }
  return !def.failed;
}

let ox = 0, oy = 0;
function measure() {
  if (host.size) {   // canvas înalt cât conținutul, în interiorul containerului care derulează
    const sz = host.size(); if (!sz || sz[0] < 2 || sz[1] < 2) return false;
    const w = Math.round(sz[0]), h = Math.round(sz[1]);
    if (cv._w !== w) { cv._w = w; cv.style.width = w + 'px'; }
    if (cv._h !== h) { cv._h = h; cv.style.height = h + 'px'; }
  }
  const r = cv.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  ox = r.left; oy = r.top;
  const W = host.size ? cv._w : r.width, H = host.size ? cv._h : r.height;
  const dpr = Math.max(0.4, Math.min(q.dpr, 4096 / Math.max(W, H), Math.sqrt(6e6 / (W * H))));
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  if (G.W !== W || G.H !== H) { G.W = W; G.H = H; field.resize(W, H); }
  G.dpr = dpr;
  return true;
}
function viewRect() {
  let l = 0, t = 0, r = innerWidth, b = innerHeight;
  if (host.view) { const v = host.view.getBoundingClientRect(); l = Math.max(l, v.left); t = Math.max(t, v.top); r = Math.min(r, v.right); b = Math.min(b, v.bottom); }
  return { l: l - 4, t: t - 160, r: r + 4, b: b + 160 };
}
function radiusOf(T) { const v = parseFloat(getComputedStyle(T.el).borderTopLeftRadius); T.rad = isFinite(v) ? v : 0; }

function draw() {
  if (!gl || ctxLost || !cv || !enabled) return;
  if (!measure()) return;
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
  const W = G.W, H = G.H, dpr = G.dpr;
  const vr = viewRect();
  for (const T of tiles.values()) {
    if (!T.live) continue;
    if (!T.el.isConnected) { prune(T); continue; }
    const r = T.el.getBoundingClientRect(), x = r.left - ox, y = r.top - oy;
    if (r.width < 2 || r.height < 2 || r.right < vr.l || r.bottom < vr.t || r.left > vr.r || r.top > vr.b || x + r.width < 0 || y + r.height < 0 || x > W || y > H) { T.vis = false; continue; }
    T.vis = true; T.x = x; T.y = y; T.w = r.width; T.h = r.height;
    if (!ensureDef(T.def)) continue;
    const rc = T.rc; rc[0] = x; rc[1] = y; rc[2] = r.width; rc[3] = r.height;
    gl.scissor(Math.round(x * dpr), Math.round((H - y - r.height) * dpr), Math.max(1, Math.round(r.width * dpr)), Math.max(1, Math.round(r.height * dpr)));
    gl.disable(gl.BLEND);
    try { T.def.draw(T, rc); } catch (e) { console.warn('textură draw', e); T.failed = true; setLive(T, false); continue; }
    if (T.rad === undefined) radiusOf(T);
    if (T.rad > 0.5) {   // colțuri rotunjite
      gl.disable(gl.BLEND); gl.useProgram(maskProg.p); G.useQuad();
      gl.uniform4f(maskProg.u.uRect, x, y, r.width, r.height); gl.uniform2f(maskProg.u.uScreen, W, H); gl.uniform1f(maskProg.u.uR, Math.min(T.rad, r.width / 2, r.height / 2));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  gl.disable(gl.SCISSOR_TEST);
}
function prune(T) { try { T.def.release && T.def.release(T); } catch (e) { /* ok */ } tiles.delete(T.el); removeListeners(T); }

function stepAll(dt) {
  let more = false;
  if (field.active) { const e = field.relax(dt); if (e > 0.01 || field.dirty || field.lastE > 0.01) { field.upload(); } field.lastE = e; if (e > 0.01) more = true; }
  if (pts.decay(dt) > 0.01) more = true;
  for (const T of tiles.values()) {
    if (!T.live || T.vis === false) continue;
    if (!ensureDef(T.def)) continue;
    try { if (T.def.step && T.def.step(T, dt)) more = true; } catch (e) { console.warn('textură step', e); T.failed = true; setLive(T, false); }
  }
  return more;
}
function canRun() { return enabled && !paused && !document.hidden && !!gl && !ctxLost && !hostHidden(); }
function kick() {
  if (running || !enabled || !cv || !gl) return;
  if (!canRun()) { if (cv) cv.style.visibility = hostHidden() ? 'hidden' : ''; return; }
  running = true; last = performance.now(); slow = 0;
  requestAnimationFrame(frame);
}
function hold(ms) { holdUntil = Math.max(holdUntil, performance.now() + ms); kick(); }
let lastRaw = 0;
function frame(now) {
  const raw = now - last; last = now;
  if (!canRun()) { running = false; if (cv) cv.style.visibility = hostHidden() ? 'hidden' : ''; return; }
  cv.style.visibility = '';
  const dt = Math.min(0.05, raw / 1000);
  let more = false;
  if (!frozen) more = stepAll(dt);
  draw();
  if (!frozen && (gest && gest.drag)) more = true;
  // calitate automată: dacă mai multe cadre la rând durează > 22 ms, scade
  if (quality === 'auto' && more && raw > 22 && raw < 200 && lastRaw > 0) { if (++slow >= 6 && level < LV.length - 1) { level++; slow = 0; computeQ(); } } else if (slow > 0) slow--;
  lastRaw = more ? raw : 0;
  if (more || now < holdUntil) requestAnimationFrame(frame); else running = false;
}
function drawNow() { if (!running && canRun()) { cv.style.visibility = ''; draw(); } }

// ------------------------------------------------------------------ interacțiune (pe element)
const tapDelay = 200, drag0 = 8;
function rel(T, cx, cy) { const r = T.el.getBoundingClientRect(); return [cx - r.left, cy - r.top]; }
function removeListeners(T) { const l = T.ls; if (!l) return; for (const k of Object.keys(l)) T.el.removeEventListener(k, l[k]); T.ls = null; }
function playHit(T, rx, ry) { try { T.def.tap && T.def.tap(T, rx, ry); } catch (e) { console.warn(e); } kick(); }
function onDown(T, e) {
  if (!T.live || frozen || gest || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const b = e.target.closest && e.target.closest('button,a,input,select,textarea,.tile-ctl');
  if (b && b !== T.el) return;
  snd.unlock();
  try { T.el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  gest = { T, id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, drag: false };
}
function onMove(T, e) {
  const g = gest; if (!g || g.T !== T || g.id !== e.pointerId) return;
  if (!g.drag) {
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < drag0) return;
    g.drag = true; T.eat = performance.now() + 1e9;
    const [rx, ry] = rel(T, g.x0, g.y0);
    try { T.def.down && T.def.down(T, rx, ry, 0, 0); } catch (err) { console.warn(err); }
    g.lx = g.x0; g.ly = g.y0;
  }
  const x = e.clientX, y = e.clientY, vx = x - g.lx, vy = y - g.ly;
  if (Math.abs(vx) + Math.abs(vy) < 1) return;
  if (field.active) { const n = Math.ceil(Math.hypot(vx, vy) / 10); for (let i = 1; i <= n; i++) field.brush(g.lx + vx * i / n - ox, g.ly + vy * i / n - oy, vx, vy); }
  const [rx, ry] = rel(T, x, y);
  try { T.def.move && T.def.move(T, rx, ry, vx, vy); } catch (err) { console.warn(err); }
  g.lx = x; g.ly = y; kick();
}
function onUp(T, e, cancel) {
  const g = gest; if (!g || g.T !== T || g.id !== e.pointerId) return;
  gest = null;
  if (g.drag) {
    T.eat = performance.now() + 450;
    const [rx, ry] = rel(T, e.clientX, e.clientY);
    try { T.def.up && T.def.up(T, rx, ry, 0, 0); } catch (err) { console.warn(err); }
    snd.stopRub(); kick(); return;
  }
  if (cancel) return;
  // atingere scurtă: efect, apoi click-ul real după ~200 ms
  T.eat = performance.now() + 600;
  const [rx, ry] = rel(T, e.clientX, e.clientY);
  playHit(T, rx, ry);
  setTimeout(() => {
    if (!T.el.isConnected || frozen || gest) return;
    T.pass = true; try { T.el.click(); } finally { T.pass = false; }
  }, tapDelay);
}
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('.mz-tex'); if (!el) return;
  const T = tiles.get(el); if (!T || T.pass) return;
  if (performance.now() < T.eat) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

// ------------------------------------------------------------------ API
const MZTex = {
  supported: !!document.createElement('canvas').getContext,
  register(id, def) { def.id = id; def.inited = false; if (!defs[id]) order.push(id); defs[id] = def; },
  types() { return order.map(id => ({ id, name: defs[id].name || id, palettes: Object.keys(defs[id].palettes || {}).map(p => ({ id: p, name: defs[id].palettes[p].name || p })) })); },
  attach(el, spec) {
    if (!el) return false;
    this.detach(el);
    const [tp, pl] = String(spec || '').split(':'), def = defs[tp];
    if (!def) return false;
    const pals = def.palettes || {}, palId = pals[pl] ? pl : Object.keys(pals)[0];
    const T = { el, def, palId, pal: pals[palId], data: {}, live: false, vis: true, x: 0, y: 0, w: 0, h: 0, rc: [0, 0, 0, 0], eat: 0, pass: false, failed: false, rad: undefined };
    tiles.set(el, T);
    el.classList.add('mz-tex');
    T.ls = { pointerdown: e => onDown(T, e), pointermove: e => onMove(T, e), pointerup: e => onUp(T, e, false), pointercancel: e => onUp(T, e, true) };
    for (const k of Object.keys(T.ls)) el.addEventListener(k, T.ls[k], { passive: true });
    if (ensureCanvas()) { setLive(T, enabled && !ctxLost && !def.failed); kick(); }
    return T.live;
  },
  detach(el) {
    const T = tiles.get(el); if (!T) return;
    el.classList.remove('mz-tex', 'tex-live'); prune(T); kick();
  },
  tap(el, cx, cy) {   // x,y = coordonate ecran (clientX/Y); implicit centrul plăcii
    const T = tiles.get(el); if (!T || !T.live) return;
    const r = el.getBoundingClientRect(); if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    snd.unlock(); playHit(T, cx - r.left, cy - r.top);
  },
  kick, hold, drawNow,
  setEnabled(b) { enabled = !!b; if (enabled && tiles.size) ensureCanvas(); refreshLive(); if (!enabled) snd.stopRub(); else kick(); },
  setQuality(v) { quality = v === 'mica' || v === 'mare' ? v : 'auto'; level = 0; slow = 0; computeQ(); if (cv) { kick(); } },
  setSound(b) { soundOn = !!b; snd.on = soundOn; if (!soundOn) snd.stopRub(); },
  pause(b) { paused = !!b; if (paused) snd.stopRub(); else kick(); },
  freeze(b) { frozen = !!b; if (frozen) { gest = null; snd.stopRub(); } hold(400); },
  mount(opt) { host = Object.assign({ parent: null, before: null, fixed: true, hidden: null, size: null, view: null }, opt || {}); },
  setHidden(fn) { host.hidden = fn; },
  setSoundPick(o) { soundPick = o && typeof o === 'object' ? o : null; snd.reset(); },
  isEnabled: () => enabled,
};
addEventListener('resize', () => { for (const T of tiles.values()) T.rad = undefined; if (cv) hold(120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); else snd.stopRub(); });
let liteT = 0;
document.addEventListener('scroll', e => {
  if (!cv || !tiles.size) return;
  if (host.view && e.target !== host.view && e.target !== document) return;   // doar derularea containerului plăcilor
  G.lite = true; drawNow(); clearTimeout(liteT); liteT = setTimeout(() => { G.lite = false; drawNow(); }, 140);
}, { capture: true, passive: true });
window.MZTex = MZTex;
})();
