'use strict';
// Creativ — Pian, Desen, Beat: aplicații creative generate în browser (Web Audio, canvas).
(() => {

// ---------- Iconițe noi (se adaugă doar dacă lipsesc) ----------
const CR_ICO = {
  piano: '<rect x="3" y="4" width="18" height="16"/><path d="M7 4v16M11 4v16M15 4v16"/><path d="M5.5 4v9M9.5 4v9M13.5 4v9M17.5 4v9" stroke-width="3"/>',
  brush: '<path d="M14 4l6 6-8 8-6-6z"/><path d="M6.5 13.5c-2 0-3 1.2-3 3.2 0 1.6-.8 2.3-2 2.8 2 .9 6 .8 7.2-.8.6-.9.9-1.9.8-3"/>',
  drum: '<ellipse cx="12" cy="8" rx="8" ry="3"/><path d="M4 8v7c0 1.7 3.6 3 8 3s8-1.3 8-3V8"/><path d="M8 11l-2.5 9M16 11l2.5 9"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-6h8v6"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" fill="currentColor"/>',
  rec: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  pencil: '<path d="M4 20l4-1 10-10-3-3L5 16z"/><path d="M14 6l3 3"/>',
  marker: '<path d="M6 16l8-8 4 4-8 8H6z"/><path d="M4 21h16" stroke-width="3"/>',
  neon: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  spray: '<circle cx="7" cy="7" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="17" cy="8" r="1"/><circle cx="10" cy="11" r="1"/><circle cx="15" cy="13" r="1"/><circle cx="6" cy="15" r="1"/><path d="M4 20h16"/>',
  nib: '<path d="M14 4l6 6L10 20H4v-6z"/><path d="M4 14l6 6"/>',
  rainbow: '<path d="M3 17a9 9 0 0 1 18 0"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M10.5 17a1.5 1.5 0 0 1 3 0"/>',
  eraser: '<path d="M4 16l8-9 8 8-5 5H8z"/><path d="M9 20h11"/>',
  sym: '<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M8 7l-4 5 4 5M16 7l4 5-4 5"/>',
  timelapse: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  clear: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  learn: '<path d="M3 6c4-2 7-2 9 0 2-2 5-2 9 0v13c-4-2-7-2-9 0-2-2-5-2-9 0z"/><path d="M12 6v13"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  mixer: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  down: '<path d="M12 4v16M5 13l7 7 7-7"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
};
for (const k of Object.keys(CR_ICO)) if (!P[k]) P[k] = CR_ICO[k];

// ---------- Utilitare comune ----------
const crMesaj = e => (e && e.message) || 'a apărut o eroare.';
const crUrl = u => 'url("' + String(u).replace(/"/g, '%22') + '")';
const crStamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const crAnim = () => window.anim || { pulse() {}, pop() {}, shake() {}, stagger() {}, count() {} };
const crVar = (el, nume, val) => el.style.setProperty(nume, val);
const crClamp = (v, a, b) => Math.max(a, Math.min(b, v));
let CR_AC = null;
function crCtx() {
  if (!CR_AC) CR_AC = new (window.AudioContext || window.webkitAudioContext)();
  if (CR_AC.state === 'suspended') CR_AC.resume();
  return CR_AC;
}
const crHz = m => 440 * Math.pow(2, (m - 69) / 12);
const CR_NOTE = ['do', 'do♯', 're', 're♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
const CR_NOTE_ALB = ['do', '', 're', '', 'mi', 'fa', '', 'sol', '', 'la', '', 'si'];
const PN_NEGRU = [1, 3, 6, 8, 10];
const crNumeNota = m => CR_NOTE[m % 12] + ' ' + (Math.floor(m / 12) - 1);
const crCuloareNota = m => `hsl(${(m % 12) * 30}, 85%, 62%)`;
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function crHsv(hue, s, v) {
  const hh = ((hue % 360) + 360) % 360;
  const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c;
  const k = Math.floor(hh / 60) % 6;
  const [r, g, b] = k === 0 ? [c, x, 0] : k === 1 ? [x, c, 0] : k === 2 ? [0, c, x] : k === 3 ? [0, x, c] : k === 4 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
const crHex = rgb => '#' + rgb.map(v => Math.round(crClamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
function crRgbHsv(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue = 0;
  if (d) {
    if (mx === r) hue = ((g - b) / d) % 6;
    else if (mx === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60; if (hue < 0) hue += 360;
  }
  return [hue, mx ? d / mx : 0, mx];
}
function crImpuls(ctx, secs, decay) {
  const n = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return buf;
}

// =====================================================================
// PIAN
// =====================================================================
const PS = {
  voce: 'pian', start: 7, N: 29, pos: new Map(), keys: new Map(), act: new Map(), parts: [], ptr: new Map(),
  rec: null, play: null, learn: null, raf: 0, last: 0, cw: 0, ch: 0, dpr: 1, ro: null, bus: null,
};
const PN_LO = 36, PN_HI = 84, PN_VIEW = 14, PN_FALL = 1700;
const PN_VOCI = [['pian', 'pian'], ['orgă', 'orga'], ['sintetizator', 'sint'], ['8-bit', '8bit'], ['clopoței', 'clop']];
const PN_CANT = [
  { name: 'Oda bucuriei', bpm: 110, notes: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, 0.5], [62, 2]] },
  { name: 'Frère Jacques', bpm: 104, notes: [[60, 1], [62, 1], [64, 1], [60, 1], [60, 1], [62, 1], [64, 1], [60, 1], [64, 1], [65, 1], [67, 2], [64, 1], [65, 1], [67, 2], [67, 1], [69, 1], [67, 1], [65, 1], [64, 2], [60, 2], [67, 1], [69, 1], [67, 1], [65, 1], [64, 2], [60, 2], [60, 1], [55, 1], [60, 2], [60, 1], [55, 1], [60, 2]] },
  { name: 'Twinkle twinkle', bpm: 100, notes: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]] },
];

function pVoce(kind, m, vel) {
  const ctx = crCtx(), out = pBus(ctx), f = crHz(m), t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(out);
  g.gain.setValueAtTime(0, t);
  const nodes = [];
  const osc = (type, freq, gain) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = type; o.frequency.value = freq; og.gain.value = gain;
    o.connect(og); og.connect(g); o.start(t); nodes.push(o);
    return o;
  };
  let rel = 0.12;
  const peak = 0.5 * vel;
  switch (kind) {
    case 'pian': // ADSR scurt: atac rapid, decădere, armonice
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.setTargetAtTime(peak * 0.36, t + 0.004, 0.45);
      osc('sine', f, 1); osc('sine', f * 2, 0.42); osc('triangle', f * 3, 0.14); osc('sine', f * 4, 0.05);
      break;
    case 'orga': // sustain plin, armonice de orgă
      g.gain.linearRampToValueAtTime(peak * 0.32, t + 0.02);
      osc('sine', f, 0.8); osc('sine', f * 2, 0.5); osc('sine', f * 3, 0.32); osc('sine', f * 4, 0.2); osc('sine', f * 0.5, 0.2);
      rel = 0.06;
      break;
    case 'sint': { // dinte de fierăstrău + filtru cu anvelopă
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = o2.type = 'sawtooth';
      o1.frequency.value = f; o2.frequency.value = f; o2.detune.value = 9;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 6;
      const top = Math.min(15000, f * 9);
      lp.frequency.setValueAtTime(f * 2.5, t);
      lp.frequency.linearRampToValueAtTime(top, t + 0.03);
      lp.frequency.setTargetAtTime(Math.min(15000, f * 2.2), t + 0.03, 0.35);
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      g.gain.linearRampToValueAtTime(peak * 0.42, t + 0.012);
      g.gain.setTargetAtTime(peak * 0.3, t + 0.012, 0.6);
      o1.start(t); o2.start(t); nodes.push(o1, o2);
      rel = 0.1;
      break; }
    case '8bit':
      g.gain.linearRampToValueAtTime(peak * 0.4, t + 0.004);
      osc('square', f, 0.8); osc('square', f * 1.004, 0.35);
      rel = 0.03;
      break;
    case 'clop': { // FM: purtător + modulator, sunet care se stinge singur
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
      car.frequency.value = f; mod.frequency.value = f * 3.5;
      mg.gain.setValueAtTime(f * 2.2, t);
      mg.gain.setTargetAtTime(f * 0.05, t, 0.5);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g);
      g.gain.linearRampToValueAtTime(peak, t + 0.002);
      g.gain.setTargetAtTime(0, t + 0.002, 1.3);
      car.start(t); mod.start(t); nodes.push(car, mod);
      rel = 0.6;
      break; }
    default:
      osc('sine', f, 0.8);
  }
  let done = false;
  return {
    off() {
      if (done) return;
      done = true;
      const tt = ctx.currentTime;
      g.gain.cancelScheduledValues(tt);
      g.gain.setValueAtTime(g.gain.value, tt);
      g.gain.setTargetAtTime(0, tt, rel / 3);
      for (const n of nodes) { try { n.stop(tt + rel * 3 + 0.1); } catch { /* deja oprit */ } }
    },
  };
}
function pBus(ctx) {
  if (PS.bus) return PS.bus;
  const inp = ctx.createGain(); inp.gain.value = 0.55;
  const dry = ctx.createGain(); dry.gain.value = 0.85;
  const verb = ctx.createConvolver(); verb.buffer = crImpuls(ctx, 2.6, 3.2);
  const wet = ctx.createGain(); wet.gain.value = 0.32;
  inp.connect(dry); dry.connect(ctx.destination);
  inp.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
  PS.bus = inp;
  return inp;
}

// ----- notă pornită / oprită (contorizare: mai multe degete pe aceeași clapă) -----
function pKeyVis(m, on) { const el = PS.keys.get(m); if (el) el.classList.toggle('on', on); }
function pEticheta(m) { if (PS.nl) PS.nl.innerHTML = crNumeNota(m).replace(/ (-?\d+)$/, '<small>$1</small>'); }
function pX(m) {
  const c = PS.pos.get(m);
  if (c == null) return null;
  return (c - PS.start) / PN_VIEW * PS.cw;
}
function pBurst(m, n) {
  const x0 = pX(m);
  if (x0 == null || x0 < -20 || x0 > PS.cw + 20) return;
  const hue = (m % 12) * 30;
  for (let i = 0; i < n; i++) {
    PS.parts.push({
      x: x0 + (Math.random() - 0.5) * PS.cw / PN_VIEW * 0.5, y: PS.ch,
      r: 4 + Math.random() * 11, vy: 80 + Math.random() * 130, ph: Math.random() * 6.28,
      age: 0, life: 2.2 + Math.random() * 0.8, hue: hue + Math.random() * 24,
    });
  }
  if (PS.parts.length > 420) PS.parts.splice(0, PS.parts.length - 420);
}
function pOn(m, o = {}) {
  const r = PS.act.get(m);
  if (r) r.n++;
  else {
    PS.act.set(m, { n: 1, v: pVoce(o.voce || PS.voce, m, o.vel || 0.8), sp: 0 });
    pKeyVis(m, true);
    pBurst(m, 7);
  }
  pEticheta(m);
  if (o.src === 'user') pRecEv(m, true);
}
function pOff(m, o = {}) {
  const r = PS.act.get(m);
  if (r) {
    r.n--;
    if (r.n <= 0) { r.v.off(); PS.act.delete(m); pKeyVis(m, false); }
  }
  if (o.src === 'user') pRecEv(m, false);
}
function pToateOprite() {
  for (const [m, r] of Array.from(PS.act)) { r.v.off(); pKeyVis(m, false); }
  PS.act.clear();
}

// ----- înregistrare și redare -----
function pRecEv(m, on) { if (PS.rec) PS.rec.ev.push({ t: Math.round(performance.now() - PS.rec.t0), m, on }); }
function pRec() {
  if (PS.rec) return pStopRec();
  pRedaStop();
  PS.rec = { t0: performance.now(), ev: [] };
  PS.recB.classList.add('on');
  toast('înregistrez… apasă ● din nou ca să oprești');
}
function pStopRec() {
  const r = PS.rec;
  PS.rec = null;
  PS.recB.classList.remove('on');
  if (!r || !r.ev.length) return;
  const dur = Math.round(performance.now() - r.t0);
  const nr = (prefs.pian_melodii || []).length + 1;
  ask('numele melodiei', 'melodia ' + nr).then(name => {
    if (!name) return;
    prefs.pian_melodii = [...(prefs.pian_melodii || []), { name, voce: PS.voce, dur, ev: r.ev }].slice(-30);
    savePrefs();
    toast('melodia „' + name + '” e salvată');
  });
}
function pRedaMelodie(mel) {
  pRedaStop();
  const play = { timers: [], held: new Set() };
  PS.play = play;
  for (const e of mel.ev) {
    play.timers.push(setTimeout(() => {
      if (PS.play !== play) return;
      if (e.on) { play.held.add(e.m); pOn(e.m, { src: 'play', voce: mel.voce || 'pian', vel: 0.8 }); }
      else if (play.held.has(e.m)) { play.held.delete(e.m); pOff(e.m, { src: 'play' }); }
    }, e.t));
  }
  play.timers.push(setTimeout(() => pRedaStop(), (mel.dur || 0) + 600));
}
function pRedaStop() {
  const p = PS.play;
  if (!p) return;
  PS.play = null;
  p.timers.forEach(clearTimeout);
  for (const m of p.held) pOff(m, { src: 'play' });
  p.held.clear();
}
function pMidi(mel) {
  const vlq = n => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
  const ev = [...mel.ev].sort((a, b) => a.t - b.t);
  const tr = [0, 0xFF, 0x51, 3, 0x07, 0xA1, 0x20];
  let last = 0;
  for (const e of ev) {
    const tk = Math.round(e.t * 0.96);
    tr.push(...vlq(Math.max(0, tk - last)), e.on ? 0x90 : 0x80, e.m & 127, e.on ? 90 : 0);
    last = tk;
  }
  tr.push(0, 0xFF, 0x2F, 0);
  const len = tr.length;
  const bytes = new Uint8Array([0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xE0, 0x4D, 0x54, 0x72, 0x6B, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...tr]);
  const nume = mel.name.replace(/[\\/:*?"<>|]/g, '-') + '.mid';
  api('/file?path=' + encodeURIComponent('/Music/Pian/' + nume), { method: 'PUT', body: new Blob([bytes], { type: 'audio/midi' }) })
    .then(() => toast('salvat în Muzică/Pian'), e => toast(crMesaj(e)));
}
function pMelodii() {
  const list = prefs.pian_melodii || [];
  if (!list.length) return toast('încă nu ai melodii — apasă ● ca să înregistrezi');
  sheet('melodii', list.map((mel, i) => ({
    label: mel.name,
    run: () => sheet(mel.name, [
      { label: 'redă', run: () => pRedaMelodie(mel) },
      { label: 'redenumește', run: () => ask('numele melodiei', mel.name).then(n => { if (n && n.trim()) { mel.name = n.trim(); savePrefs(); } }) },
      { label: 'exportă MIDI în Muzică', run: () => pMidi(mel) },
      { label: 'șterge', danger: true, run: () => { prefs.pian_melodii = (prefs.pian_melodii || []).filter((_, k) => k !== i); savePrefs(); } },
    ]),
  })));
}

// ----- „învață”: note care cad spre clape -----
function pAprende() {
  sheet('învață', PN_CANT.map((s, i) => ({ label: s.name, run: () => pInvata(i) })));
}
function pInvata(idx) {
  pRedaStop();
  if (PS.rec) pStopRec();
  const s = PN_CANT[idx], beat = 60000 / s.bpm;
  const notes = [];
  let cum = 0;
  for (const [m, b] of s.notes) {
    notes.push({ m, t: PN_FALL + cum * beat, dur: b * beat, beats: b, state: null });
    cum += b;
  }
  PS.learn = { name: s.name, notes, t0: performance.now(), score: 0, hits: 0, combo: 0, end: PN_FALL + cum * beat + 900, msg: null, msgT: 0 };
  pSetStart(14);
  PS.lrnB.classList.add('on');
  PS.hud.textContent = s.name;
}
function pInvataStop(afis) {
  if (!PS.learn) return;
  const L = PS.learn;
  PS.learn = null;
  PS.lrnB.classList.remove('on');
  PS.hud.textContent = '';
  if (afis) toast('scor ' + L.score + ' · ' + L.hits + ' din ' + L.notes.length + ' note');
}
function pVerificaInvatare(m) {
  const L = PS.learn;
  if (!L) return;
  const el = performance.now() - L.t0;
  let best = null, bd = 1e9;
  for (const n of L.notes) {
    if (n.state || n.m !== m) continue;
    const d = Math.abs(n.t - el);
    if (d < bd) { bd = d; best = n; }
  }
  if (!best || bd > 220) return;
  const perfect = bd <= 90;
  best.state = { k: perfect ? 'perfect' : 'ok', t: performance.now() };
  L.hits++; L.combo++;
  L.score += (perfect ? 150 : 100) + L.combo * 5;
  L.msg = perfect ? 'perfect!' : 'bravo';
  L.msgT = performance.now();
  crAnim().pulse(PS.hud);
}
function pDeseneazaInvatare(c, W, H, now) {
  const L = PS.learn, el = now - L.t0;
  const lat = W / PN_VIEW;
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(232,197,71,.45)';
  c.beginPath(); c.moveTo(0, H - 2); c.lineTo(W, H - 2); c.stroke();
  for (const n of L.notes) {
    if (n.state && now - n.state.t > 380) continue;
    const x = pX(n.m);
    if (x == null) continue;
    const yc = H - (n.t - el) / PN_FALL * H;
    const bh = 18 + 14 * (n.beats - 1);
    if (yc + 2 < -bh || yc - bh > H) continue;
    const black = PN_NEGRU.includes(n.m % 12);
    const wd = (black ? 0.62 : 0.84) * lat;
    const col = crCuloareNota(n.m);
    if (n.state) {
      const a = 1 - (now - n.state.t) / 380;
      c.fillStyle = n.state.k === 'perfect' ? `rgba(255,255,255,${a})` : `hsla(${(n.m % 12) * 30},90%,75%,${a})`;
    } else {
      c.fillStyle = col;
    }
    c.fillRect(x - wd / 2, yc - bh, wd, bh);
  }
  c.font = '600 15px system-ui, sans-serif';
  c.fillStyle = '#fff';
  c.textAlign = 'right';
  c.fillText('scor ' + L.score + '  ·  ' + L.hits + '/' + L.notes.length, W - 12, 22);
  c.textAlign = 'left';
  if (L.msg && now - L.msgT < 700) {
    c.font = '700 26px system-ui, sans-serif';
    c.fillStyle = `rgba(232,197,71,${1 - (now - L.msgT) / 700})`;
    c.fillText(L.msg, W / 2 - 40, H * 0.35);
  }
}

// ----- desen cu particule -----
function pFrame(ts) {
  PS.raf = requestAnimationFrame(pFrame);
  const dt = PS.last ? Math.min(0.05, (ts - PS.last) / 1000) : 0.016;
  PS.last = ts;
  const W = PS.cw, H = PS.ch;
  if (!W || !H || !PS.pc) return;
  const c = PS.pc;
  c.setTransform(PS.dpr, 0, 0, PS.dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const now = performance.now();
  for (const [m, r] of PS.act) {
    if (now - r.sp > 110) { r.sp = now; pBurst(m, 1); }
  }
  for (const p of PS.parts) {
    p.age += dt; p.life -= dt;
    p.y -= p.vy * dt;
    p.x += Math.sin(p.ph + p.age * 2.4) * 14 * dt;
  }
  PS.parts = PS.parts.filter(p => p.life > 0 && p.y > -p.r);
  for (const p of PS.parts) {
    const a = Math.min(1, p.life / 0.7);
    c.beginPath();
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    c.fillStyle = `hsla(${p.hue}, 85%, 62%, ${0.22 * a})`;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = `hsla(${p.hue}, 95%, 75%, ${0.7 * a})`;
    c.stroke();
  }
  if (PS.learn) {
    const L = PS.learn, el = now - L.t0;
    for (const n of L.notes) {
      if (!n.state && el - n.t > 220) { n.state = { k: 'ratat', t: now }; L.combo = 0; }
    }
    if (el > L.end) { pInvataStop(true); return; }
    pDeseneazaInvatare(c, W, H, now);
  }
}
function pSize() {
  if (!PS.stage) return;
  const r = PS.stage.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  PS.cw = r.width; PS.ch = r.height;
  PS.dpr = Math.min(3, window.devicePixelRatio || 1);
  PS.cv.width = Math.round(PS.cw * PS.dpr);
  PS.cv.height = Math.round(PS.ch * PS.dpr);
}

// ----- claviatura: 2 octave vizibile dintr-o fâșie derulabilă -----
function pSetStart(s) {
  PS.start = Math.round(crClamp(s, 0, PS.N - PN_VIEW));
  PS.strip.style.left = (-PS.start / PN_VIEW * 100) + '%';
  PS.win.style.left = (PS.start / PS.N * 100) + '%';
}
function pClaviatura() {
  let N = 0;
  for (let m = PN_LO; m <= PN_HI; m++) if (!PN_NEGRU.includes(m % 12)) N++;
  PS.N = N;
  const albe = [], negre = [];
  let wc = 0;
  for (let m = PN_LO; m <= PN_HI; m++) {
    const negru = PN_NEGRU.includes(m % 12);
    const el = h('div', { class: 'cr-p-k ' + (negru ? 'b' : 'w'), 'data-m': m });
    crVar(el, '--c', crCuloareNota(m));
    if (negru) {
      PS.pos.set(m, wc);
      el.style.left = ((wc - 0.32) / N * 100) + '%';
      el.style.width = (0.64 / N * 100) + '%';
      negre.push(el);
    } else {
      PS.pos.set(m, wc + 0.5);
      el.style.left = (wc / N * 100) + '%';
      el.style.width = (100 / N) + '%';
      const nm = CR_NOTE_ALB[m % 12];
      if (nm) el.append(h('span', {}, nm));
      albe.push(el);
      wc++;
    }
    PS.keys.set(m, el);
  }
  PS.strip = h('div', { class: 'cr-p-strip', style: { width: (N / PN_VIEW * 100) + '%' } }, ...albe, ...negre);
  return PS.strip;
}
function pKeyAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const k = el && el.closest && el.closest('.cr-p-k');
  return k ? +k.dataset.m : null;
}
function pVel(e) { return e.pointerType === 'pen' && e.pressure > 0 ? 0.4 + 0.6 * e.pressure : 0.8; }
function pVerifica(m) { pVerificaInvatare(m); }
function pReleaseAll() {
  pRedaStop();
  pToateOprite();
  PS.ptr.clear();
}

function pSetVoce(k) {
  PS.voce = k;
  prefs.pian_voce = k;
  savePrefs();
  PS.vbtns.forEach(b => b.classList.toggle('on', b.dataset.k === k));
}

function pBuild(el) {
  el.classList.add('cr-p');
  PS.nl = h('div', { class: 'cr-p-nl' }, 'do 4');
  PS.vbtns = PN_VOCI.map(([n, k]) => h('button', { class: 'cr-p-v', 'data-k': k, onclick: () => pSetVoce(k) }, n));
  PS.recB = h('button', { class: 'cr-p-b cr-p-rec', 'aria-label': 'înregistrează', onclick: pRec, html: ic('rec', '') });
  const melB = h('button', { class: 'cr-p-b', 'aria-label': 'melodii', onclick: pMelodii, html: ic('list', '') });
  PS.lrnB = h('button', { class: 'cr-p-b lr', 'aria-label': 'învață', onclick: () => (PS.learn ? pInvataStop(false) : pAprende()), html: ic('learn', '') });
  const top = h('div', { class: 'cr-p-top' }, PS.nl, h('div', { class: 'cr-p-vs' }, ...PS.vbtns), PS.recB, melB, PS.lrnB);

  // mini-claviatura de navigare
  PS.mini = h('div', { class: 'cr-p-mini' });
  for (let i = 0; i < PS.N; i++) {
    PS.mini.append(h('i', { class: 'cr-p-mi', style: { left: (i / PS.N * 100) + '%', width: (100 / PS.N * 0.8) + '%' } }));
  }
  PS.win = h('div', { class: 'cr-p-win', style: { width: (PN_VIEW / PS.N * 100) + '%' } });
  PS.mini.append(PS.win);
  const stanga = h('button', { class: 'cr-p-b', 'aria-label': 'mai jos', onclick: () => pSetStart(PS.start - 7), html: ic('back', '') });
  const dreapta = h('button', { class: 'cr-p-b', 'aria-label': 'mai sus', onclick: () => pSetStart(PS.start + 7), html: ic('back', '') });
  dreapta.firstChild.style.transform = 'rotate(180deg)';
  const nav = h('div', { class: 'cr-p-nav' }, stanga, PS.mini, dreapta);
  let trag = false;
  const miniTo = e => {
    const r = PS.mini.getBoundingClientRect();
    pSetStart(((e.clientX - r.left) / r.width) * PS.N - PN_VIEW / 2);
  };
  PS.mini.addEventListener('pointerdown', e => { trag = true; PS.mini.setPointerCapture(e.pointerId); miniTo(e); });
  PS.mini.addEventListener('pointermove', e => { if (trag) miniTo(e); });
  const miniUp = () => { trag = false; };
  PS.mini.addEventListener('pointerup', miniUp);
  PS.mini.addEventListener('pointercancel', miniUp);

  // scena cu bule
  PS.cv = h('canvas', { class: 'cr-p-cv' });
  PS.pc = PS.cv.getContext('2d');
  PS.hud = h('div', { class: 'cr-p-hud' });
  PS.stage = h('div', { class: 'cr-p-stage' }, PS.cv, PS.hud);

  // claviatura
  PS.keysEl = h('div', { class: 'cr-p-keys' }, pClaviatura());
  PS.keysEl.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { PS.keysEl.setPointerCapture(e.pointerId); } catch { /* ignorat */ }
    const m = pKeyAt(e.clientX, e.clientY);
    PS.ptr.set(e.pointerId, m);
    if (m != null) { pOn(m, { src: 'user', vel: pVel(e) }); pVerifica(m); }
  });
  PS.keysEl.addEventListener('pointermove', e => {
    if (!PS.ptr.has(e.pointerId)) return;
    const old = PS.ptr.get(e.pointerId);
    const m = pKeyAt(e.clientX, e.clientY);
    if (m === old) return;
    if (old != null) pOff(old, { src: 'user' });
    if (m != null) { pOn(m, { src: 'user', vel: pVel(e) }); pVerifica(m); }
    PS.ptr.set(e.pointerId, m);
  });
  const up = e => {
    if (!PS.ptr.has(e.pointerId)) return;
    const old = PS.ptr.get(e.pointerId);
    PS.ptr.delete(e.pointerId);
    if (old != null) pOff(old, { src: 'user' });
  };
  PS.keysEl.addEventListener('pointerup', up);
  PS.keysEl.addEventListener('pointercancel', up);

  const rot = h('div', { class: 'cr-p-rot' }, 'Întoarce telefonul pe orizontală pentru o claviatură mai largă.');
  el.append(top, nav, PS.stage, rot, PS.keysEl);
  pSetStart(PS.start);
  pSetVoce(PS.voce);
  PS.ro = new ResizeObserver(() => pSize());
  PS.ro.observe(PS.stage);
}

// =====================================================================
// DESEN
// =====================================================================
const DS = {
  strokes: [], redo: [], cur: null, W: 0, H: 0, dpr: 1, tool: 'creion', color: '#ff0097', size: 8, op: 1,
  sym: 'none', bg: 'alb', img: null, hsv: [329, 1, 1], busy: false, raf: 0, ro: null,
};
const DZ_TOOLS = [['creion', 'pencil'], ['marker', 'marker'], ['neon', 'neon'], ['spray', 'spray'], ['caligrafie', 'nib'], ['curcubeu', 'rainbow'], ['radiera', 'eraser']];
const DZ_SYM = [['none', '○', 'fără simetrie'], ['mirror', '⇔', 'oglindă'], ['k6', '6', 'caleidoscop 6'], ['k8', '8', 'caleidoscop 8']];
const DZ_CULORI = ['#111111', '#ffffff', '#ff0097', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#0a84ff', '#5e5ce6', '#af52de', '#8e8e93'];
const DZ_NS = 'http://www.w3.org/2000/svg';

const dzMid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function dzPx(s, W, H) { return s.pts.map(q => ({ x: q.x * W, y: q.y * H, p: q.p })); }

// simetrie: aplică fn pe copii rotite/oglindite în jurul centrului
function dzSym(c, mode, W, H, fn) {
  if (mode === 'none') return fn(c);
  const cx = W / 2, cy = H / 2;
  const copie = (rot, flip) => {
    c.save();
    c.translate(cx, cy); c.rotate(rot);
    if (flip) c.scale(-1, 1);
    c.translate(-cx, -cy);
    fn(c);
    c.restore();
  };
  if (mode === 'mirror') { copie(0, false); copie(0, true); return; }
  const n = mode === 'k6' ? 6 : 8;
  for (let k = 0; k < n; k++) { copie(2 * Math.PI * k / n, false); copie(2 * Math.PI * k / n, true); }
}

// un segment al traseului: curbă cuadratică între punctele medii
function dzSeg(c, s, P, i, n) {
  const a = i === 1 ? P[0] : dzMid(P[i - 1], P[i]);
  const q = P[i];
  const b = i === n - 1 ? P[n - 1] : dzMid(P[i], P[i + 1]);
  const pr = 0.4 + q.p * 1.2;
  let w = s.size * pr;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = s.color; c.fillStyle = s.color; c.globalAlpha = s.op;
  switch (s.tool) {
    case 'creion': w = s.size * 0.5 * pr; break;
    case 'marker': w = s.size * 1.7 * pr; c.globalAlpha = s.op * 0.4; c.lineCap = 'square'; break;
    case 'neon': c.shadowColor = s.color; c.shadowBlur = Math.max(6, s.size * 1.6); break;
    case 'caligrafie': {
      const th = Math.atan2(b.y - a.y, b.x - a.x);
      w = Math.max(0.8, s.size * (0.2 + 0.8 * Math.abs(Math.sin(th - Math.PI / 4))) * pr);
      c.lineCap = 'butt';
      break; }
    case 'curcubeu': c.strokeStyle = `hsl(${(s.seed + i * 5) % 360}, 90%, 55%)`; break;
    case 'radiera': c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#000'; c.globalAlpha = 1; w = s.size * 1.8 * pr; break;
    case 'spray': {
      const r = mulberry32((s.seed * 9973 + i * 131) >>> 0);
      const n2 = Math.max(6, Math.round(s.size * 1.6));
      c.globalAlpha = s.op * 0.8;
      for (let k = 0; k < n2; k++) {
        const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * s.size * 1.4;
        c.fillRect(q.x + Math.cos(ang) * rad, q.y + Math.sin(ang) * rad, 1.6, 1.6);
      }
      c.restore();
      return; }
    default: break;
  }
  c.lineWidth = Math.max(0.6, w);
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.quadraticCurveTo(q.x, q.y, b.x, b.y);
  c.stroke();
  if (s.tool === 'neon') {
    c.shadowBlur = 0;
    c.strokeStyle = '#fff';
    c.globalAlpha = s.op * 0.85;
    c.lineWidth = Math.max(1, w * 0.3);
    c.stroke();
  }
  c.restore();
}
// desenează tot traseul (la reîmprospătare, anulare, redo)
function dzTraseu(c, s, W, H) {
  let P = dzPx(s, W, H);
  if (!P.length) return;
  if (P.length === 1) P = [P[0], { x: P[0].x + 0.01, y: P[0].y, p: P[0].p }];
  dzSym(c, s.sym, W, H, cc => {
    for (let i = 1; i < P.length - 1; i++) dzSeg(cc, s, P, i, P.length);
    dzSeg(cc, s, P, P.length - 1, P.length);
  });
}
function dzRedraw() {
  if (!DS.dc || !DS.W) return;
  DS.dc.clearRect(0, 0, DS.W, DS.H);
  for (const s of DS.strokes) dzTraseu(DS.dc, s, DS.W, DS.H);
}
function dzDrawBg() {
  if (!DS.bc || !DS.W) return;
  const c = DS.bc, W = DS.W, H = DS.H;
  c.clearRect(0, 0, W, H);
  if (DS.bg === 'negru') { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; }
  if (DS.bg === 'hartie') {
    c.fillStyle = '#f3ead0'; c.fillRect(0, 0, W, H);
    const r = mulberry32(7);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(120,95,60,${r() * 0.06})`;
      c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
    }
    c.strokeStyle = 'rgba(120,95,60,0.05)'; c.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const y = r() * H; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + r() * 6 - 3, W * 0.6, y + r() * 6 - 3, W, y); c.stroke();
    }
    return;
  }
  if (DS.bg === 'poza' && DS.img) {
    const im = DS.img, s = Math.max(W / im.width, H / im.height);
    const dw = im.width * s, dh = im.height * s;
    c.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
    return;
  }
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
}
function dzSize() {
  if (!DS.cv) return;
  const r = DS.cv.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  DS.W = r.width; DS.H = r.height;
  DS.dpr = Math.min(3, window.devicePixelRatio || 1);
  for (const c of [DS.cv, DS.bgc]) { c.width = Math.round(DS.W * DS.dpr); c.height = Math.round(DS.H * DS.dpr); }
  DS.dc.setTransform(DS.dpr, 0, 0, DS.dpr, 0, 0);
  DS.bc.setTransform(DS.dpr, 0, 0, DS.dpr, 0, 0);
  dzDrawBg();
  dzRedraw();
  dzGhid();
}
function dzGhid() {
  if (!DS.guides) return;
  DS.guides.replaceChildren();
  DS.guides.setAttribute('viewBox', `0 0 ${DS.W} ${DS.H}`);
  if (DS.sym === 'none') return;
  const cx = DS.W / 2, cy = DS.H / 2, R = Math.hypot(DS.W, DS.H);
  const linie = a => {
    const ln = document.createElementNS(DZ_NS, 'line');
    ln.setAttribute('x1', cx - Math.cos(a) * R); ln.setAttribute('y1', cy - Math.sin(a) * R);
    ln.setAttribute('x2', cx + Math.cos(a) * R); ln.setAttribute('y2', cy + Math.sin(a) * R);
    DS.guides.append(ln);
  };
  if (DS.sym === 'mirror') linie(Math.PI / 2);
  else {
    const n = DS.sym === 'k6' ? 6 : 8;
    for (let k = 0; k < n; k++) linie(Math.PI * k / n);
  }
}
function dzTb(ascuns) {
  DS.tb.classList.toggle('away', ascuns);
  DS.panel.classList.toggle('away', ascuns);
}
function dzNorm(e) {
  const r = DS.cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / DS.W, y: (e.clientY - r.top) / DS.H, p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5 };
}
function dzDown(e) {
  if (e.button > 0) return;
  if (DS.busy) { dzOpresteRedare(); return; }
  if (DS.cur || !DS.W) return;
  e.preventDefault();
  try { DS.cv.setPointerCapture(e.pointerId); } catch { /* ignorat */ }
  dzTb(true);
  DS.panel.classList.remove('open');
  const q = dzNorm(e);
  DS.cur = {
    tool: DS.tool, color: DS.color, size: DS.size, op: DS.op, sym: DS.sym,
    seed: Math.floor(Math.random() * 360), pts: [q], px: [{ x: q.x * DS.W, y: q.y * DS.H, p: q.p }], pid: e.pointerId,
  };
  dzTraseu(DS.dc, DS.cur, DS.W, DS.H);
}
function dzMove(e) {
  const c = DS.cur;
  if (!c || e.pointerId !== c.pid) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const ev of (evs.length ? evs : [e])) {
    const q = dzNorm(ev);
    const last = c.pts[c.pts.length - 1];
    if (Math.hypot((q.x - last.x) * DS.W, (q.y - last.y) * DS.H) < 1.2) continue;
    c.pts.push(q);
    c.px.push({ x: q.x * DS.W, y: q.y * DS.H, p: q.p });
    const L = c.px.length;
    if (L >= 3) dzSym(DS.dc, c.sym, DS.W, DS.H, cc => dzSeg(cc, c, c.px, L - 2, L));
  }
}
function dzUp(e) {
  const c = DS.cur;
  if (!c || e.pointerId !== c.pid) return;
  DS.cur = null;
  const n = c.px.length;
  if (n >= 2) dzSym(DS.dc, c.sym, DS.W, DS.H, cc => dzSeg(cc, c, c.px, n - 1, n));
  DS.strokes.push({ tool: c.tool, color: c.color, size: c.size, op: c.op, sym: c.sym, seed: c.seed, pts: c.pts });
  if (DS.strokes.length > 3000) DS.strokes.splice(0, DS.strokes.length - 3000);
  DS.redo = [];
  dzTb(false);
}
function dzAnuleaza() {
  if (!DS.strokes.length) return;
  DS.redo.push(DS.strokes.pop());
  dzRedraw();
}
function dzRefa() {
  if (!DS.redo.length) return;
  DS.strokes.push(DS.redo.pop());
  dzRedraw();
}
function dzRedare() {
  if (DS.busy) return dzOpresteRedare();
  if (!DS.strokes.length) return toast('nimic de redat încă');
  const W = DS.W, H = DS.H, ops = [];
  for (const s of DS.strokes) {
    let P = dzPx(s, W, H);
    if (!P.length) continue;
    if (P.length === 1) P = [P[0], { x: P[0].x + 0.01, y: P[0].y, p: P[0].p }];
    for (let i = 1; i < P.length - 1; i++) ops.push([s, P, i, P.length]);
    ops.push([s, P, P.length - 1, P.length]);
  }
  dzTb(true);
  DS.panel.classList.remove('open');
  DS.dc.clearRect(0, 0, W, H);
  DS.busy = true;
  const per = Math.max(1, Math.ceil(ops.length / 300));
  let k = 0;
  const pas = () => {
    if (!DS.busy) return;
    for (let j = 0; j < per && k < ops.length; j++, k++) {
      const [s, P, i, n] = ops[k];
      dzSym(DS.dc, s.sym, W, H, cc => dzSeg(cc, s, P, i, n));
    }
    if (k < ops.length) DS.raf = requestAnimationFrame(pas);
    else dzOpresteRedare();
  };
  DS.raf = requestAnimationFrame(pas);
}
function dzOpresteRedare() {
  if (!DS.busy) return;
  DS.busy = false;
  cancelAnimationFrame(DS.raf);
  dzRedraw();
  dzTb(false);
}
function dzPng() {
  return new Promise(res => {
    const off = document.createElement('canvas');
    off.width = DS.bgc.width; off.height = DS.bgc.height;
    const c = off.getContext('2d');
    c.drawImage(DS.bgc, 0, 0);
    c.drawImage(DS.cv, 0, 0);
    off.toBlob(res, 'image/png');
  });
}
async function dzSalveaza() {
  try {
    const blob = await dzPng();
    const nume = 'desen-' + crStamp() + '.png';
    await api('/file?path=' + encodeURIComponent('/Pictures/Desene/' + nume), { method: 'PUT', body: blob });
    crAnim().pop(DS.tb);
    toast('salvat în Imagini/Desene');
  } catch (e) { toast(crMesaj(e)); }
}
async function dzPartajeaza() {
  try {
    const blob = await dzPng();
    const file = new File([blob], 'desen.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Desen' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'desen.png'; a.click();
      toast('partajarea nu e disponibilă; am descărcat desenul');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast(crMesaj(e));
  }
}
function dzSetBg(mod) {
  DS.bg = mod;
  if (mod !== 'poza') { prefs.desen_fundal = mod; savePrefs(); }
  dzDrawBg();
}
function dzFoto(e) {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const u = URL.createObjectURL(f);
  const im = new Image();
  im.onload = () => { DS.img = im; DS.bg = 'poza'; dzDrawBg(); };
  im.onerror = () => toast('nu am putut deschide poza');
  im.src = u;
}
function dzFundal() {
  sheet('fundal', [
    { label: 'alb', run: () => dzSetBg('alb') },
    { label: 'negru', run: () => dzSetBg('negru') },
    { label: 'hârtie', run: () => dzSetBg('hartie') },
    { label: 'poză din telefon', run: () => DS.fileIn.click() },
  ]);
}
function dzTool(k) {
  DS.tool = k;
  DS.toolBtns.forEach((b, i) => b.classList.toggle('on', DZ_TOOLS[i][0] === k));
}
function dzSymCiclu() {
  const i = DZ_SYM.findIndex(x => x[0] === DS.sym);
  DS.sym = DZ_SYM[(i + 1) % DZ_SYM.length][0];
  DS.symB.textContent = DZ_SYM.find(x => x[0] === DS.sym)[1];
  DS.symB.setAttribute('aria-label', DZ_SYM.find(x => x[0] === DS.sym)[2]);
  DS.symB.classList.toggle('on', DS.sym !== 'none');
  dzGhid();
}
function dzPanou() {
  const deschis = DS.panel.classList.toggle('open');
  if (deschis) DS.panel.style.bottom = (DS.tb.offsetHeight + 18) + 'px';
}
function dzRecent(hex) {
  prefs.desen_recente = [hex, ...(prefs.desen_recente || []).filter(c => c !== hex)].slice(0, 8);
  savePrefs();
  dzRenderRecente();
}
function dzRenderRecente() {
  if (!DS.recent) return;
  DS.recent.replaceChildren(...(prefs.desen_recente || []).map(c =>
    h('button', { class: 'cr-d-sw2', 'aria-label': c, style: { background: c }, onclick: () => dzSetHex(c, true) })));
}
function dzMarker() {
  if (!DS.marker) return;
  const a = DS.hsv[0] * Math.PI / 180, r = DS.hsv[1] * 100;
  DS.marker.style.left = (100 + Math.cos(a) * r) + 'px';
  DS.marker.style.top = (100 + Math.sin(a) * r) + 'px';
}
function dzWheel() {
  if (!DS.wheelC) return;
  const c = DS.wheelC.getContext('2d');
  const S = 200, R = 100, v = DS.hsv[2];
  const img = c.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - R, dy = y + 0.5 - R;
      const r = Math.hypot(dx, dy) / R;
      const i = (y * S + x) * 4;
      if (r > 1) { d[i + 3] = 0; continue; }
      let hue = Math.atan2(dy, dx) * 180 / Math.PI;
      if (hue < 0) hue += 360;
      const rgb = crHsv(hue, r, v);
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
}
function dzSetHex(hex, remember) {
  DS.color = hex;
  const hsv = crRgbHsv(hex);
  DS.hsv = [hsv[0], hsv[1], hsv[2] < 0.05 ? 1 : hsv[2]];
  if (DS.brIn) DS.brIn.value = String(Math.round(DS.hsv[2] * 100));
  if (DS.swB) DS.swB.style.background = hex;
  if (remember) dzRecent(hex);
  dzWheel(); dzMarker();
}
function dzWheelPick(e) {
  const r = DS.wheelC.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const R = r.width / 2;
  const sat = Math.min(1, Math.hypot(dx, dy) / R);
  let hue = Math.atan2(dy, dx) * 180 / Math.PI;
  if (hue < 0) hue += 360;
  DS.hsv[0] = hue; DS.hsv[1] = sat;
  DS.color = crHex(crHsv(hue, sat, DS.hsv[2]));
  DS.swB.style.background = DS.color;
  dzMarker();
}

function dzBuild(el) {
  el.classList.add('cr-d');
  DS.bgc = h('canvas', { class: 'cr-d-bgc' });
  DS.cv = h('canvas', { class: 'cr-d-cv' });
  DS.guides = document.createElementNS(DZ_NS, 'svg');
  DS.guides.setAttribute('class', 'cr-d-guides');
  DS.bc = DS.bgc.getContext('2d');
  DS.dc = DS.cv.getContext('2d');
  DS.fileIn = h('input', { type: 'file', accept: 'image/*', class: 'cr-d-file', onchange: dzFoto });

  // panoul de culori și grosime
  DS.szVal = h('b', {}, String(DS.size));
  DS.szIn = h('input', { type: 'range', min: 1, max: 60, value: String(DS.size), oninput: e => { DS.size = +e.target.value; DS.szVal.textContent = DS.size; } });
  DS.opVal = h('b', {}, '100');
  DS.opIn = h('input', { type: 'range', min: 5, max: 100, value: '100', oninput: e => { DS.op = +e.target.value / 100; DS.opVal.textContent = e.target.value; } });
  DS.wheelC = h('canvas', { class: 'cr-d-wheel', width: 200, height: 200 });
  DS.marker = h('i', { class: 'cr-d-mk' });
  const wbox = h('div', { class: 'cr-d-wbox' }, DS.wheelC, DS.marker);
  let trageRoata = false;
  DS.wheelC.addEventListener('pointerdown', e => { trageRoata = true; try { DS.wheelC.setPointerCapture(e.pointerId); } catch { /* ignorat */ } dzWheelPick(e); });
  DS.wheelC.addEventListener('pointermove', e => { if (trageRoata) dzWheelPick(e); });
  const roataUp = () => { if (!trageRoata) return; trageRoata = false; dzRecent(DS.color); };
  DS.wheelC.addEventListener('pointerup', roataUp);
  DS.wheelC.addEventListener('pointercancel', roataUp);
  DS.brIn = h('input', { type: 'range', min: 0, max: 100, value: String(Math.round(DS.hsv[2] * 100)), oninput: e => { DS.hsv[2] = +e.target.value / 100; dzWheel(); DS.color = crHex(crHsv(DS.hsv[0], DS.hsv[1], DS.hsv[2])); DS.swB.style.background = DS.color; } });
  DS.palette = h('div', { class: 'cr-d-pal' }, ...DZ_CULORI.map(c => h('button', { class: 'cr-d-sw2', 'aria-label': c, style: { background: c }, onclick: () => dzSetHex(c, true) })));
  DS.recent = h('div', { class: 'cr-d-pal' });
  DS.panel = h('div', { class: 'cr-d-panel' },
    h('label', { class: 'cr-d-row' }, h('span', {}, 'grosime'), DS.szIn, DS.szVal),
    h('label', { class: 'cr-d-row' }, h('span', {}, 'opacitate'), DS.opIn, DS.opVal),
    h('div', { class: 'cr-d-cols' }, wbox, h('label', { class: 'cr-d-bcol' }, h('span', {}, 'luminozitate'), DS.brIn)),
    h('span', { class: 'cr-d-cap' }, 'culori'), DS.palette,
    h('span', { class: 'cr-d-cap' }, 'recente'), DS.recent);

  // bara de unelte
  DS.toolBtns = DZ_TOOLS.map(([k, ico]) => h('button', { class: 'cr-d-b', 'aria-label': k, html: ic(ico, ''), onclick: () => dzTool(k) }));
  DS.swB = h('button', { class: 'cr-d-sw', 'aria-label': 'culoare', onclick: dzPanou, style: { background: DS.color } });
  DS.symB = h('button', { class: 'cr-d-b', 'aria-label': 'simetrie', onclick: dzSymCiclu }, '○');
  const row1 = h('div', { class: 'cr-d-row1' }, ...DS.toolBtns);
  const row2 = h('div', { class: 'cr-d-row2' },
    DS.swB, DS.symB,
    h('button', { class: 'cr-d-b', 'aria-label': 'anulează', onclick: dzAnuleaza, html: ic('undo', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'refă', onclick: dzRefa, html: ic('redo', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'fundal', onclick: dzFundal, html: ic('image', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'redare', onclick: dzRedare, html: ic('timelapse', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'curăță', onclick: () => confirmBox('curăță desenul', 'Ștergi toate trăsăturile?', 'da').then(ok => { if (ok) { DS.strokes = []; DS.redo = []; dzRedraw(); } }), html: ic('clear', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'salvează', onclick: dzSalveaza, html: ic('save', '') }),
    h('button', { class: 'cr-d-b', 'aria-label': 'partajează', onclick: dzPartajeaza, html: ic('share', '') }));
  DS.tb = h('div', { class: 'cr-d-tb' }, row1, row2);

  DS.cv.addEventListener('pointerdown', dzDown);
  DS.cv.addEventListener('pointermove', dzMove);
  DS.cv.addEventListener('pointerup', dzUp);
  DS.cv.addEventListener('pointercancel', dzUp);

  DS.bg = ['alb', 'negru', 'hartie'].includes(prefs.desen_fundal) ? prefs.desen_fundal : 'alb';
  dzTool(DS.tool);
  dzSetHex(DS.color, false);
  dzRenderRecente();
  dzGhid();
  el.append(DS.bgc, DS.cv, DS.guides, DS.panel, DS.tb, DS.fileIn);
  DS.ro = new ResizeObserver(() => dzSize());
  DS.ro.observe(el);
}

// =====================================================================
// BEAT
// =====================================================================
const BT_INST = [
  { k: 'kick', n: 'tobă mare', col: '#f09609' }, { k: 'snare', n: 'tobă mică', col: '#ff3b6b' },
  { k: 'hatc', n: 'hi-hat închis', col: '#4fc3f7' }, { k: 'hato', n: 'hi-hat deschis', col: '#81d4fa' },
  { k: 'clap', n: 'palme', col: '#c3f584' }, { k: 'tom', n: 'tom', col: '#b388ff' },
  { k: 'bass', n: 'bas', col: '#00e676' }, { k: 'synth', n: 'sintetizator', col: '#ffd740' },
];
const BT_DEF = { kick: { vol: 1 }, snare: { vol: 0.8 }, hatc: { vol: 0.6 }, hato: { vol: 0.55 }, clap: { vol: 0.7 }, tom: { vol: 0.9 }, bass: { vol: 0.9, ton: 55 }, synth: { vol: 0.5, ton: 220 } };
const BT_TON = [['la', 55], ['do', 65.41], ['mi', 82.41], ['la', 110], ['do', 130.81], ['mi', 164.81], ['la', 220], ['do', 261.63]];
const BT_PRE = {
  house: { bpm: 124, rows: ['x...x...x...x...', '....x.......x...', '..x...x...x...x.', '......X.......X.', '', '', 'x.......x.....x.', '..x.....x..x....'] },
  'hip-hop': { bpm: 92, rows: ['x.....x...x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.', '..........x.....', '', '', 'x..x....x..x....', ''] },
  rock: { bpm: 128, rows: ['x.......x..x....', '....x.......x...', 'x.x.x.x.x.x.x.x.', '', '', '..............x.', 'x.x.x.x.x.x.x.x.', ''] },
  manele: { bpm: 108, rows: ['x...X...x.X.....', '..x...X...x...X.', 'x.x.x.x.x.x.x.x.', '....x.......x...', 'x..x..x.x..x..x.', '..x...x...x...x.', 'X.....x.x.....x.', 'x.X..x..x.X..x..'] },
  trap: { bpm: 140, rows: ['x.........x.....', '....X.......X...', 'xxxxxxxxxxxxxxxx', '......x.......x.', '', '', 'x.......x.......', '..x.....'] },
};
const BS = {
  bpm: 120, swing: 0, pats: [], cur: 0, chain: [], inst: null, playing: false, timer: 0, nextT: 0, step: 0, cpos: 0,
  vis: [], raf: 0, ctx: null, bus: null, cells: null, curCol: -1, kickAt: 0, liveStep: -1, st: 0, bgEl: null, grid: null,
};
function btRand(str) {
  return Array.from({ length: 16 }, (_, i) => (str[i] === 'x' ? 1 : str[i] === 'X' ? 2 : 0));
}
function btEnc(pats) { return pats.map(p => p.map(r => r.map(v => '.xX'[v]).join('')).join('|')).join('/'); }
function btDec(str) {
  return String(str).split('/').map(p => p.split('|').map(btRand));
}
function btCorect(pats) {
  return pats.length === 4 && pats.every(p => p.length === 8 && p.every(r => r.length === 16));
}
function btBus(ctx) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.ratio.value = 4;
  const g = ctx.createGain(); g.gain.value = 0.9;
  g.connect(comp); comp.connect(ctx.destination);
  return g;
}
function btEnsure() {
  BS.ctx = crCtx();
  if (!BS.bus) BS.bus = btBus(BS.ctx);
  return BS.ctx;
}
function btRuido(ctx, out, t, dur, tip, freq, q, peak) {
  if (!ctx.__nb) {
    const n = Math.floor(ctx.sampleRate * 0.5);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ctx.__nb = b;
  }
  const s = ctx.createBufferSource(); s.buffer = ctx.__nb;
  const f = ctx.createBiquadFilter(); f.type = tip; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.03);
}
// un instrument: v = nivelul (volum × accent), ton = frecvența pentru bas/sintetizator
function btNota(ctx, out, t, k, v, ton) {
  switch (k) {
    case 'kick': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.55);
      break; }
    case 'snare': {
      btRuido(ctx, out, t, 0.18, 'highpass', 1200, 0.7, v * 0.8);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 190;
      g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
      break; }
    case 'hatc': btRuido(ctx, out, t, 0.05, 'highpass', 7500, 0.7, v * 0.5); break;
    case 'hato': btRuido(ctx, out, t, 0.3, 'highpass', 6500, 0.7, v * 0.45); break;
    case 'clap': {
      for (let j = 0; j < 3; j++) btRuido(ctx, out, t + j * 0.011, 0.02, 'bandpass', 1300, 0.9, v * 0.9);
      btRuido(ctx, out, t + 0.035, 0.16, 'bandpass', 1300, 0.9, v * 0.6);
      break; }
    case 'tom': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.3);
      g.gain.setValueAtTime(v * 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
      break; }
    case 'bass': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = ton || 55;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v * 0.9, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.36);
      break; }
    case 'synth': {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = ton || 220;
      lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 3;
      g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
      break; }
    default: break;
  }
}
function btNivel(r, s, pat) {
  const v = pat[r][s];
  const ins = BS.inst[BT_INST[r].k];
  return { v, gain: (v === 2 ? 1.3 : 1) * ins.vol * 0.8, ton: ins.ton };
}
function btPlanifica(step, t) {
  const seq = BS.chain.length ? BS.chain : [BS.cur];
  const pIdx = seq[BS.cpos % seq.length];
  const pat = BS.pats[pIdx];
  const sd = 60 / BS.bpm / 4;
  const tt = t + (step % 2 ? BS.swing * 0.66 * sd : 0);
  for (let r = 0; r < 8; r++) {
    if (!pat[r][step]) continue;
    const n = btNivel(r, step, pat);
    btNota(BS.ctx, BS.bus, tt, BT_INST[r].k, n.gain, n.ton);
  }
  BS.liveStep = step;
  BS.vis.push({ t, step, kick: !!pat[0][step] });
  if (BS.vis.length > 64) BS.vis.splice(0, BS.vis.length - 64);
}
function btTick() {
  const ctx = BS.ctx;
  if (!ctx) return;
  const sd = 60 / BS.bpm / 4;
  while (BS.nextT < ctx.currentTime + 0.12) {
    btPlanifica(BS.step, BS.nextT);
    BS.nextT += sd;
    BS.step++;
    if (BS.step === 16) { BS.step = 0; BS.cpos++; }
  }
}
function btPlay() {
  if (BS.playing) return;
  const ctx = btEnsure();
  BS.playing = true;
  BS.step = 0; BS.cpos = 0; BS.vis = [];
  BS.nextT = ctx.currentTime + 0.08;
  clearInterval(BS.timer);
  BS.timer = setInterval(btTick, 25);
  btTick();
  btUiPlay();
}
function btStop() {
  if (!BS.playing) return;
  clearInterval(BS.timer);
  BS.playing = false;
  BS.liveStep = -1;
  btMarcaStep(-1);
  btUiPlay();
}
function btToggle() { BS.playing ? btStop() : btPlay(); }
function btUiPlay() {
  if (BS.playB) {
    BS.playB.classList.toggle('on', BS.playing);
    BS.playB.innerHTML = ic(BS.playing ? 'stop' : 'play', '');
  }
}
function btMarcaStep(col) {
  if (!BS.cells) return;
  if (BS.curCol === col) return;
  if (BS.curCol >= 0) for (let r = 0; r < 8; r++) BS.cells[r][BS.curCol].classList.remove('cur');
  BS.curCol = col;
  if (col < 0) return;
  for (let r = 0; r < 8; r++) {
    const cell = BS.cells[r][col];
    cell.classList.add('cur');
    if (cell.classList.contains('on')) {
      cell.classList.remove('pulse');
      void cell.offsetWidth;
      cell.classList.add('pulse');
    }
  }
  const g = BS.grid, x = BS.cells[0][col].offsetLeft;
  if (g && (x < g.scrollLeft + 120 || x > g.scrollLeft + g.clientWidth - 60)) g.scrollLeft = Math.max(0, x - 120);
}
function btFrame() {
  BS.raf = requestAnimationFrame(btFrame);
  const ctx = BS.ctx, now = ctx ? ctx.currentTime : 0;
  let ult = null;
  while (BS.vis.length && BS.vis[0].t <= now) {
    ult = BS.vis.shift();
    if (ult.kick) BS.kickAt = performance.now();
  }
  if (ult && BS.playing) btMarcaStep(ult.step);
  const p = Math.max(0, 1 - (performance.now() - BS.kickAt) / 260);
  if (BS.bgEl) {
    BS.bgEl.style.transform = `scale(${1 + 0.08 * p})`;
    BS.bgEl.style.opacity = String(0.16 + 0.5 * p);
  }
}
function btPaintCell(r, c) {
  const v = BS.pats[BS.cur][r][c];
  const cell = BS.cells[r][c];
  cell.classList.toggle('on', v > 0);
  cell.classList.toggle('acc', v === 2);
}
function btPaintAll() {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) btPaintCell(r, c);
}
function btSave() {
  clearTimeout(BS.st);
  BS.st = setTimeout(() => {
    prefs.beat_stare = { bpm: BS.bpm, swing: BS.swing, cur: BS.cur, chain: BS.chain, pats: btEnc(BS.pats), inst: BS.inst };
    savePrefs();
  }, 300);
}
function btPreviu(k, acc) {
  const ctx = btEnsure();
  const ins = BS.inst[k];
  btNota(ctx, BS.bus, ctx.currentTime + 0.01, k, (acc ? 1.3 : 1) * ins.vol * 0.8, ins.ton);
}
function btTapCell(r, c) {
  const pat = BS.pats[BS.cur];
  pat[r][c] = (pat[r][c] + 1) % 3;
  btPaintCell(r, c);
  if (pat[r][c]) btPreviu(BT_INST[r].k, pat[r][c] === 2);
  btSave();
}
function btSelPat(i) {
  BS.cur = i;
  BS.ptBtns.forEach((b, k) => b.classList.toggle('on', k === i));
  btPaintAll();
  btSave();
}
function btBpm(v) {
  BS.bpm = Math.round(crClamp(v, 60, 180));
  if (BS.bpmEl) BS.bpmEl.textContent = BS.bpm;
  if (BS.ind) BS.ind.style.transform = `rotate(${-135 + (BS.bpm - 60) / 120 * 270}deg)`;
  btSave();
}
function btPreset(nume) {
  const p = BT_PRE[nume];
  if (!p) return;
  BS.pats[BS.cur] = p.rows.map(btRand);
  btBpm(p.bpm);
  btPaintAll();
  btSave();
  toast('tipar „' + nume + '” în ' + 'ABCD'[BS.cur]);
}
function btAleator() {
  const dens = [0.5, 0, 0.55, 0.2, 0.12, 0.12, 0.25, 0.22];
  BS.pats[BS.cur] = Array.from({ length: 8 }, (_, r) => Array.from({ length: 16 }, (_, c) => {
    if (r === 0) return c % 4 === 0 ? 1 : Math.random() < 0.08 ? 1 : 0;
    if (r === 1) return c === 4 || c === 12 ? 2 : Math.random() < 0.06 ? 1 : 0;
    return Math.random() < dens[r] ? (Math.random() < 0.2 ? 2 : 1) : 0;
  }));
  btBpm(90 + Math.round(Math.random() * 50));
  btPaintAll(); btSave();
  toast('tipar aleator în ' + 'ABCD'[BS.cur]);
}
function btGoleste() {
  BS.pats[BS.cur] = Array.from({ length: 8 }, () => new Array(16).fill(0));
  btPaintAll(); btSave();
}
function btChainAdd() {
  if (BS.chain.length >= 16) return toast('lanțul are cel mult 16 tipare');
  BS.chain.push(BS.cur);
  btRenderLant();
  btSave();
}
function btChainClear() {
  BS.chain = [];
  btRenderLant();
  btSave();
}
function btRenderLant() {
  if (!BS.lantEl) return;
  const toks = BS.chain.map((p, i) => h('button', { class: 'cr-b-tok', 'aria-label': 'șterge', onclick: () => { BS.chain.splice(i, 1); btRenderLant(); btSave(); } }, 'ABCD'[p]));
  BS.lantEl.replaceChildren(...(toks.length ? toks : [h('span', { class: 'cr-b-hint' }, 'lanț gol: se repetă tiparul ales')]));
}
function btGridBuild() {
  const g = h('div', { class: 'cr-b-gi' });
  g.append(h('div', { class: 'cr-b-hd' }), ...Array.from({ length: 16 }, (_, c) => h('div', { class: 'cr-b-hd' }, String(c + 1))));
  BS.cells = [];
  BT_INST.forEach((ins, r) => {
    const lbl = h('button', { class: 'cr-b-lbl', 'aria-label': ins.n }, ins.n);
    crVar(lbl, '--rc', ins.col);
    lbl.addEventListener('click', () => {
      if (lbl.dataset.lp) { lbl.dataset.lp = ''; return; }
      btPreviu(ins.k, false);
    });
    longPress(lbl, () => btSetari(ins.k));
    g.append(lbl);
    BS.cells[r] = [];
    for (let c = 0; c < 16; c++) {
      const cell = h('button', { class: 'cr-b-c', 'aria-label': ins.n + ' pasul ' + (c + 1), onclick: () => btTapCell(r, c) });
      crVar(cell, '--rc', ins.col);
      BS.cells[r][c] = cell;
      g.append(cell);
    }
  });
  BS.grid.replaceChildren(g);
  btPaintAll();
  BS.curCol = -1;
}
function btSetari(k) {
  const ins = BS.inst[k];
  const meta = BT_INST.find(x => x.k === k);
  layer((el, close) => {
    const body = h('div', { class: 'app-body cr-b-set' },
      h('h4', {}, meta.n),
      h('label', { class: 'cr-b-srow' }, h('span', {}, 'volum'),
        h('input', { type: 'range', min: 0, max: 150, value: String(Math.round(ins.vol * 100)), oninput: e => { ins.vol = +e.target.value / 100; btSave(); } })));
    if (k === 'bass' || k === 'synth') {
      const tons = h('div', { class: 'cr-b-tons' }, ...BT_TON.map(([n, f]) => h('button', {
        class: 'cr-b-tn' + (Math.abs(ins.ton - f) < 0.5 ? ' on' : ''),
        onclick: e => {
          ins.ton = f; btSave(); btPreviu(k, false);
          e.currentTarget.parentNode.querySelectorAll('.cr-b-tn').forEach(b => b.classList.toggle('on', b === e.currentTarget));
        },
      }, n + ' ' + Math.round(f) + ' Hz')));
      body.append(h('h4', {}, 'ton'), tons);
    }
    el.append(appHead(meta.n.toUpperCase(), 'setări').el, body, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
  });
}

// ----- tipare salvate -----
function btSalveazaTipar() {
  ask('numele tiparului', 'tipar ' + ((prefs.beat_tipare || []).length + 1)).then(nume => {
    if (!nume) return;
    const lista = [...(prefs.beat_tipare || []), { name: nume, bpm: BS.bpm, swing: BS.swing, chain: BS.chain.slice(), pats: btEnc(BS.pats) }];
    prefs.beat_tipare = lista.slice(-40);
    savePrefs();
    toast('tipar salvat');
  });
}
function btIncarca() {
  const lista = prefs.beat_tipare || [];
  if (!lista.length) return toast('nu ai tipare salvate încă');
  sheet('tipare', lista.map((t, i) => ({
    label: t.name,
    run: () => sheet(t.name, [
      { label: 'încarcă', run: () => {
        const pats = btDec(t.pats);
        if (!btCorect(pats)) return toast('tiparul nu se poate citi');
        BS.pats = pats;
        BS.chain = (t.chain || []).slice();
        btRenderLant();
        btBpm(t.bpm || 120);
        BS.swing = t.swing || 0;
        btPaintAll(); btSave();
      } },
      { label: 'șterge', danger: true, run: () => { prefs.beat_tipare = (prefs.beat_tipare || []).filter((_, k) => k !== i); savePrefs(); } },
    ]),
  })));
}

// ----- export WAV (redare offline, 4 măsuri) -----
function btWavBlob(buf) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
  const dv = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const scrie = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  scrie(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); scrie(8, 'WAVE');
  scrie(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
  scrie(36, 'data'); dv.setUint32(40, n * ch * 2, true);
  const canale = [];
  for (let c = 0; c < ch; c++) canale.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = crClamp(canale[c][i], -1, 1);
      dv.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([dv], { type: 'audio/wav' });
}
async function btExporta() {
  try {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC) return toast('exportul nu e disponibil în acest browser');
    const seq = BS.chain.length ? BS.chain : [BS.cur];
    const sr = 44100, sd = 60 / BS.bpm / 4, masuri = 4;
    const len = Math.ceil((masuri * 16 * sd + 1.2) * sr);
    const off = new OC(2, len, sr);
    const bus = btBus(off);
    for (let m = 0; m < masuri; m++) {
      const pat = BS.pats[seq[m % seq.length]];
      for (let s = 0; s < 16; s++) {
        const t0 = (m * 16 + s) * sd + (s % 2 ? BS.swing * 0.66 * sd : 0);
        for (let r = 0; r < 8; r++) {
          if (!pat[r][s]) continue;
          const n = btNivel(r, s, pat);
          btNota(off, bus, t0, BT_INST[r].k, n.gain, n.ton);
        }
      }
    }
    toast('pregătesc exportul…');
    const buf = await off.startRendering();
    const blob = btWavBlob(buf);
    await api('/file?path=' + encodeURIComponent('/Music/Beat/beat-' + crStamp() + '.wav'), { method: 'PUT', body: blob });
    toast('salvat în Muzică/Beat');
  } catch (e) { toast(crMesaj(e)); }
}

function btBuild(el) {
  el.classList.add('cr-b');
  BS.bgEl = h('div', { class: 'cr-b-bg' });
  BS.playB = h('button', { class: 'cr-b-play', 'aria-label': 'redă', onclick: btToggle });
  BS.ind = h('div', { class: 'cr-b-ind' }, h('i'));
  BS.bpmEl = h('span', {}, String(BS.bpm));
  BS.knob = h('div', { class: 'cr-b-knob', 'aria-label': 'tempo' }, BS.ind, h('div', { class: 'cr-b-bpm' }, BS.bpmEl, h('small', {}, 'BPM')));
  // tempo: rotește butonul cu degetul
  let cx = 0, cy = 0, last = null, pid = null;
  BS.knob.addEventListener('pointerdown', e => {
    e.preventDefault();
    pid = e.pointerId;
    try { BS.knob.setPointerCapture(pid); } catch { /* ignorat */ }
    const r = BS.knob.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    last = Math.atan2(e.clientY - cy, e.clientX - cx);
  });
  BS.knob.addEventListener('pointermove', e => {
    if (e.pointerId !== pid || last == null) return;
    const a = Math.atan2(e.clientY - cy, e.clientX - cx);
    let d = a - last;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    last = a;
    btBpm(BS.bpm + d * 180 / Math.PI * (120 / 270));
  });
  const knobUp = e => { if (e.pointerId === pid) { pid = null; last = null; } };
  BS.knob.addEventListener('pointerup', knobUp);
  BS.knob.addEventListener('pointercancel', knobUp);

  const swIn = h('input', { type: 'range', min: 0, max: 50, value: String(Math.round(BS.swing * 100)), oninput: e => { BS.swing = +e.target.value / 100; btSave(); } });
  const top = h('div', { class: 'cr-b-top' }, BS.playB, BS.knob, h('label', { class: 'cr-b-sw' }, h('span', {}, 'swing'), swIn));

  const pres = h('div', { class: 'cr-b-pres' }, ...Object.keys(BT_PRE).map(k => h('button', { class: 'cr-b-pre', onclick: () => btPreset(k) }, k)),
    h('button', { class: 'cr-b-pre', onclick: btAleator }, 'aleator'), h('button', { class: 'cr-b-pre', onclick: btGoleste }, 'curăță'));

  BS.ptBtns = ['A', 'B', 'C', 'D'].map((n, i) => h('button', { class: 'cr-b-pt', 'aria-label': 'tipar ' + n, onclick: () => btSelPat(i) }, n));
  BS.ptBtns[BS.cur].classList.add('on');
  BS.lantEl = h('div', { class: 'cr-b-lant' });
  const pats = h('div', { class: 'cr-b-pats' }, ...BS.ptBtns,
    h('button', { class: 'cr-b-tok', onclick: btChainAdd }, '+ lanț'),
    h('button', { class: 'cr-b-tok', onclick: btChainClear }, 'golește'),
    BS.lantEl);
  BS.grid = h('div', { class: 'cr-b-grid' });
  btGridBuild();
  btRenderLant();
  btUiPlay();
  btBpm(BS.bpm);

  el.append(BS.bgEl, top, pres, pats, BS.grid,
    appbar([
      { icon: 'save', label: 'salvează', run: btSalveazaTipar },
      { icon: 'folder', label: 'încarcă', run: btIncarca },
      { icon: 'down', label: 'exportă', run: btExporta },
      { icon: 'mixer', label: 'volume', run: () => sheet('instrumente', BT_INST.map(ins => ({ label: ins.n, run: () => btSetari(ins.k) }))) },
    ]));
}

// =====================================================================
// Plăci vii
// =====================================================================
const CR_WB = `
.tile .cr-wb{min-width:0;height:40px;border:0;background:rgba(255,255,255,.2);color:#fff;font:inherit;font-size:13px;padding:0 8px;transition:transform .12s;touch-action:manipulation;display:grid;place-items:center}
.tile .cr-wb:active{transform:scale(.9)}
.tile .cr-wb svg{width:20px;height:20px}
.cr-wk{display:flex;gap:3px;width:100%;margin-top:auto;padding-bottom:26px;box-sizing:border-box}
.tile .cr-wk button{flex:1 1 0;min-width:0;height:46px;border:0;background:#f4f4f4;color:#111;font-size:11px;padding:0;align-items:flex-end;display:flex;justify-content:center;touch-action:none;transition:transform .08s,background .08s}
.tile .cr-wk button:active{background:var(--accent);transform:translateY(2px)}
.cr-wr{display:flex;gap:6px;margin-top:auto;padding-bottom:10px;box-sizing:border-box;align-items:center}
`;
document.head.append(h('style', {}, CR_WB));
function pianoLive(L) {
  const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = '';
  if (L.size === 's') { L.hasBack = false; return; }
  L.hasBack = false;
  const mel = prefs.pian_melodii || [];
  if (!L.front.querySelector('.cr-wk')) {
    L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0';
    const note = [[60, 'do'], [62, 're'], [64, 'mi'], [65, 'fa'], [67, 'sol'], [69, 'la'], [71, 'si'], [72, 'do']];
    const taste = note.slice(0, L.size === 'w' ? 8 : 7).map(([m, n]) => {
      const b = h('button', { class: 'w-btn', 'aria-label': n }, n);
      let down = false;
      b.addEventListener('pointerdown', e => { e.stopPropagation(); down = true; pOn(m, { src: 'tile', voce: PS.voce }); vibrate?.(5); });
      const up = e => { e.stopPropagation(); if (down) { down = false; setTimeout(() => pOff(m, { src: 'tile' }), 120); } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
      b.addEventListener('click', e => e.stopPropagation());
      return b;
    });
    L.front.replaceChildren(h('div', { class: 'small' }, 'pian · cântă direct'), h('div', { class: 'mid clip cr-wm', style: { fontSize: '15px' } }), h('div', { class: 'cr-wk' }, ...taste));
  }
  const m = L.front.querySelector('.cr-wm');
  const last = mel[mel.length - 1];
  m.replaceChildren(last ? h('span', {}, 'ultima: ' + last.name + ' ') : h('span', {}, 'încă nu ai melodii '),
    last ? h('button', { class: 'w-btn cr-wb', style: { display: 'inline-grid', height: '30px', width: '40px', verticalAlign: 'middle' }, 'aria-label': 'redă', onclick: e => { e.stopPropagation(); pRedaMelodie(last); }, html: ic('play') }) : '');
}
async function desenLive(L) {
  const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = '';
  if (L.size === 's') { L.hasBack = false; return; }
  L.hasBack = false;
  let pngs = [];
  try {
    const r = await api('/ls?path=' + encodeURIComponent('/Pictures/Desene'));
    pngs = (r.items || []).filter(x => !x.dir && /\.png$/i.test(x.name)).sort((a, b) => b.mtime - a.mtime);
  } catch { /* dosar lipsă */ }
  const nou = h('button', { class: 'w-btn cr-wb', 'aria-label': 'desen nou', style: { position: 'absolute', right: '8px', bottom: '24px', width: 'auto', padding: '0 14px', background: 'rgba(0,0,0,.5)', zIndex: 3 }, onclick: e => { e.stopPropagation(); vibrate?.(8); openApp('desen', { nou: true }); } }, '+ desen nou');
  L.front.style.position = 'relative';
  const info = h('div', { class: 'small', style: { position: 'absolute', left: '10px', top: '8px', textShadow: '0 1px 4px #000', zIndex: 3 } }, pngs.length ? pngs.length + (pngs.length === 1 ? ' desen' : ' desene') : 'încă niciun desen');
  L.front.replaceChildren(...(pngs.length ? [h('div', { class: 'photo', style: { backgroundImage: crUrl(fileUrl('/Pictures/Desene/' + pngs[0].name)) } })] : []), info, nou);
}
function beatLive(L) {
  if (L.size === 's') { L.hasBack = false; return; }
  L.hasBack = false;
  if (!L.front.querySelector('.cr-b-mini')) {
    L.front.style.position = 'relative';
    const play = h('button', { class: 'w-btn cr-wb', 'aria-label': 'redă/oprește', onclick: e => { e.stopPropagation(); vibrate?.(8); btToggle(); L._paint?.(); } });
    const minus = h('button', { class: 'w-btn cr-wb', 'aria-label': 'mai încet', onclick: e => { e.stopPropagation(); btBpm(BS.bpm - 5); L._paint?.(); } }, '−');
    const plus = h('button', { class: 'w-btn cr-wb', 'aria-label': 'mai repede', onclick: e => { e.stopPropagation(); btBpm(BS.bpm + 5); L._paint?.(); } }, '+');
    const info = h('div', { class: 'small', style: { flex: 1, textAlign: 'center', whiteSpace: 'nowrap' } });
    const bar = h('div', { class: 'cr-wr', style: { position: 'absolute', left: '8px', right: '8px', bottom: '24px', margin: 0, padding: 0, zIndex: 3 } }, play, L.size === 'w' ? minus : '', info, L.size === 'w' ? plus : '');
    L._paint = () => {
      play.innerHTML = ic(BS.playing ? 'stop' : 'play', '');
      info.textContent = BS.bpm + ' BPM · ' + 'ABCD'[BS.cur];
    };
    L.front.replaceChildren(h('div', { class: 'cr-b-mini', style: { position: 'absolute', left: 0, right: 0, top: 0, bottom: '72px', height: 'auto' } }, ...Array.from({ length: 128 }, () => h('i'))), bar);
  }
  L._paint();
  if (!L._t) {
    L._t = setInterval(() => {
      if (!L.tile.isConnected) { clearInterval(L._t); L._t = 0; return; }
      if (BS.playing !== L._pl) { L._pl = BS.playing; L._paint?.(); }
      const celule = L.front.querySelectorAll('.cr-b-mini > i');
      if (celule.length < 128) return;
      const pat = BS.pats[BS.cur];
      const col = BS.playing ? BS.liveStep : -1;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 16; c++) {
          const v = pat[r][c], el = celule[r * 16 + c];
          el.classList.toggle('on', v > 0);
          el.classList.toggle('acc', v === 2);
          el.classList.toggle('cur', c === col);
        }
      }
    }, 140);
  }
}

// =====================================================================
// Înregistrare aplicații
// =====================================================================
const CR_CSS = `
/* ---- Pian ---- */
.cr-p{display:flex;flex-direction:column;height:100%;background:#0c0c0c;color:#fff;--cr-acc:#e8c547;position:relative;overflow:hidden}
.cr-p-top{display:flex;align-items:center;gap:8px;padding:8px 10px;flex:none}
.cr-p-nl{font-size:30px;font-weight:200;min-width:112px;white-space:nowrap;line-height:1}
.cr-p-nl small{font-size:14px;color:#999;margin-left:4px}
.cr-p-vs{display:flex;gap:6px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.cr-p-vs::-webkit-scrollbar{display:none}
.cr-p-v{flex:none;height:44px;padding:0 12px;border:2px solid #333;background:transparent;color:#fff;font:inherit;font-size:15px}
.cr-p-v.on{background:var(--cr-acc);border-color:var(--cr-acc);color:#111}
.cr-p-b{flex:none;width:44px;height:44px;border:2px solid #fff;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center;padding:0}
.cr-p-b svg{width:20px;height:20px}
.cr-p-rec{color:#e53935;border-color:#e53935}
.cr-p-rec svg{width:22px;height:22px}
.cr-p-rec.on{background:#e53935;color:#fff;animation:crBlink 1s infinite}
.cr-p-b.lr.on{background:var(--cr-acc);border-color:var(--cr-acc);color:#111}
.cr-p-nav{display:flex;align-items:center;gap:8px;padding:4px 10px;flex:none}
.cr-p-nav .cr-p-b{width:40px;height:40px}
.cr-p-mini{position:relative;flex:1;height:30px;background:#161616;touch-action:none;cursor:pointer}
.cr-p-mi{position:absolute;top:4px;bottom:4px;background:#5a5a5a}
.cr-p-win{position:absolute;top:0;bottom:0;border:2px solid var(--cr-acc);background:rgba(232,197,71,.16);transition:left .35s cubic-bezier(.2,.8,.2,1);pointer-events:none;box-sizing:border-box}
.cr-p-stage{position:relative;flex:1;min-height:80px;overflow:hidden}
.cr-p-cv{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:block}
.cr-p-hud{position:absolute;left:12px;right:12px;top:8px;font-size:15px;color:#ddd;pointer-events:none;text-shadow:0 1px 4px #000;min-height:20px}
.cr-p-keys{position:relative;overflow:hidden;flex:none;height:40%;min-height:150px;max-height:62vh;touch-action:none;user-select:none;-webkit-user-select:none;background:#080808;border-top:2px solid var(--cr-acc)}
.cr-p-strip{position:absolute;top:0;bottom:0;transition:left .35s cubic-bezier(.2,.8,.2,1)}
.cr-p-k{position:absolute;top:0;bottom:0;box-sizing:border-box;touch-action:none;transition:background .06s}
.cr-p-k.w{background:#f4f4f4;border-right:1px solid #9a9a9a;border-radius:0 0 4px 4px;color:#444}
.cr-p-k.w span{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:11px;pointer-events:none}
.cr-p-k.w.on{background:var(--c);box-shadow:inset 0 -14px 18px -8px rgba(0,0,0,.35)}
.cr-p-k.b{height:62%;background:#141414;border:1px solid #000;border-radius:0 0 4px 4px;z-index:2;box-shadow:inset 0 -5px 0 #2b2b2b}
.cr-p-k.b.on{background:var(--c)}
.cr-p-rot{display:none;padding:4px 12px;font-size:14px;color:#999;text-align:center;flex:none}
@media (orientation: portrait){.cr-p-rot{display:block}}
.cr-lk{display:flex;gap:3px;height:100%;padding:14px 12px;align-items:flex-end;box-sizing:border-box}
.cr-lk i{flex:1;height:100%;background:#f4f4f4;border-radius:0 0 3px 3px;transition:background .3s,transform .3s;transform-origin:bottom}
.cr-lk i.on{background:#e8c547;transform:scaleY(.72)}
@keyframes crBlink{50%{opacity:.6}}

/* ---- Desen ---- */
.cr-d{position:relative;height:100%;overflow:hidden;background:#fff;touch-action:none}
.cr-d-bgc,.cr-d-cv{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.cr-d-cv{touch-action:none;cursor:crosshair}
.cr-d-guides{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.cr-d-guides line{stroke:rgba(255,255,255,.55);stroke-width:1;stroke-dasharray:6 6;mix-blend-mode:difference}
.cr-d-tb{position:absolute;left:8px;right:8px;bottom:10px;padding:8px;background:rgba(18,18,18,.84);color:#fff;display:flex;flex-direction:column;gap:6px;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .25s;z-index:3}
.cr-d-tb.away{transform:translateY(140%);opacity:0;pointer-events:none}
.cr-d-row1,.cr-d-row2{display:flex;gap:6px;align-items:center;overflow-x:auto;scrollbar-width:none}
.cr-d-row1{justify-content:space-between}
.cr-d-row1::-webkit-scrollbar,.cr-d-row2::-webkit-scrollbar{display:none}
.cr-d-b{flex:none;width:44px;height:44px;border:0;background:transparent;color:#fff;display:grid;place-items:center;padding:0;font:inherit;font-size:16px}
.cr-d-b svg{width:22px;height:22px}
.cr-d-b.on{background:#ff0097}
.cr-d-sw{flex:none;width:44px;height:44px;border:3px solid #fff;border-radius:50%;padding:0}
.cr-d-panel{position:absolute;left:8px;right:8px;bottom:120px;max-height:60vh;overflow-y:auto;background:rgba(18,18,18,.93);color:#fff;padding:12px;display:grid;gap:10px;z-index:4;opacity:0;transform:translateY(16px);pointer-events:none;transition:opacity .25s,transform .25s}
.cr-d-panel.open{opacity:1;transform:none;pointer-events:auto}
.cr-d-panel.away{opacity:0 !important;pointer-events:none !important}
.cr-d-row{display:grid;grid-template-columns:90px 1fr 34px;align-items:center;gap:8px;font-size:14px}
.cr-d-row b{font-weight:400;text-align:right}
.cr-d-cols{display:flex;gap:12px;align-items:center}
.cr-d-wbox{position:relative;width:200px;height:200px;flex:none;touch-action:none}
.cr-d-wheel{width:200px;height:200px;display:block;touch-action:none;cursor:crosshair}
.cr-d-mk{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #000;pointer-events:none}
.cr-d-bcol{display:grid;gap:8px;font-size:13px;flex:1;min-width:0}
.cr-d-bcol input{width:100%}
.cr-d-cap{font-size:12px;color:#aaa}
.cr-d-pal{display:flex;flex-wrap:wrap;gap:6px}
.cr-d-sw2{width:34px;height:34px;border:2px solid #222;border-radius:50%;padding:0}
.cr-d-file{display:none}

/* ---- Beat ---- */
.cr-b{display:flex;flex-direction:column;height:100%;background:#0b0b0b;color:#fff;position:relative;overflow:hidden}
.cr-b-bg{position:absolute;left:-20%;top:-20%;right:-20%;bottom:-20%;background:radial-gradient(circle at 50% 40%,rgba(240,150,9,.6),transparent 60%);pointer-events:none;opacity:.16}
.cr-b>*:not(.cr-b-bg){position:relative}
.cr-b-top{display:flex;align-items:center;gap:14px;padding:30px 12px 10px;flex:none}
.cr-b-play{width:64px;height:64px;flex:none;border-radius:50%;border:0;background:#f09609;color:#111;display:grid;place-items:center;padding:0}
.cr-b-play svg{width:26px;height:26px}
.cr-b-play.on{background:#fff}
.cr-b-knob{position:relative;width:84px;height:84px;flex:none;border-radius:50%;border:2px solid #444;touch-action:none;display:grid;place-items:center;cursor:grab}
.cr-b-ind{position:absolute;left:0;top:0;width:100%;height:100%;transition:transform .08s linear}
.cr-b-ind i{position:absolute;left:50%;top:4px;width:4px;height:18px;margin-left:-2px;background:#f09609;border-radius:2px}
.cr-b-bpm{font-size:24px;font-weight:200;text-align:center;line-height:1}
.cr-b-bpm small{display:block;font-size:11px;color:#999;margin-top:4px}
.cr-b-sw{flex:1;min-width:0;display:grid;gap:4px;font-size:13px;color:#999}
.cr-b-sw input{width:100%}
.cr-b-pres,.cr-b-pats{display:flex;gap:6px;align-items:center;padding:4px 12px;overflow-x:auto;scrollbar-width:none;flex:none}
.cr-b-pres::-webkit-scrollbar,.cr-b-pats::-webkit-scrollbar{display:none}
.cr-b-pre{flex:none;height:40px;padding:0 14px;border:2px solid #333;background:transparent;color:#fff;font:inherit;font-size:14px}
.cr-b-pre:active{background:#f09609;color:#111}
.cr-b-pt{flex:none;width:44px;height:40px;border:2px solid #444;background:transparent;color:#fff;font:inherit;font-size:16px}
.cr-b-pt.on{background:#f09609;border-color:#f09609;color:#111}
.cr-b-tok{flex:none;height:40px;padding:0 12px;background:#1d1d1d;color:#fff;border:0;font:inherit;font-size:14px}
.cr-b-lant{display:flex;gap:4px;align-items:center}
.cr-b-hint{font-size:13px;color:#888;white-space:nowrap}
.cr-b-grid{flex:1;min-height:0;overflow:auto;padding:6px 10px 12px;-webkit-overflow-scrolling:touch}
.cr-b-gi{display:grid;grid-template-columns:112px repeat(16,44px);gap:4px;align-items:center;width:max-content}
.cr-b-hd{font-size:11px;color:#777;text-align:center}
.cr-b-lbl{height:44px;padding:0 6px 0 10px;border:0;background:transparent;color:#ddd;font:inherit;font-size:14px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-left:4px solid var(--rc);touch-action:manipulation;-webkit-user-select:none;user-select:none}
.cr-b-c{width:44px;height:44px;background:#171717;border:0;padding:0;border-radius:0;transition:background .08s,box-shadow .15s}
.cr-b-c.on{background:var(--rc);box-shadow:0 0 14px var(--rc)}
.cr-b-c.acc{background:#fff;box-shadow:0 0 18px var(--rc),inset 0 0 0 6px var(--rc)}
.cr-b-c.cur{outline:2px solid rgba(255,255,255,.55);outline-offset:-2px}
.cr-b-c.pulse{animation:crPulse .3s ease-out}
@keyframes crPulse{0%{transform:scale(1.14)}100%{transform:none}}
.cr-b-set{display:grid;gap:12px;align-content:start}
.cr-b-srow{display:grid;grid-template-columns:90px 1fr;align-items:center;gap:10px}
.cr-b-tons{display:flex;flex-wrap:wrap;gap:8px}
.cr-b-tn{height:44px;padding:0 12px;border:2px solid #333;background:transparent;color:#fff;font:inherit;font-size:14px}
.cr-b-tn.on{background:#f09609;border-color:#f09609;color:#111}
.cr-b-mini{display:grid;grid-template-columns:repeat(16,1fr);grid-template-rows:repeat(8,1fr);gap:2px;width:100%;height:100%;padding:8px;box-sizing:border-box}
.cr-b-mini i{background:#1a1a1a;display:block}
.cr-b-mini i.on{background:#f09609}
.cr-b-mini i.acc{background:#fff}
.cr-b-mini i.cur{outline:1px solid #fff}
`;
document.head.append(h('style', {}, CR_CSS));

register({
  id: 'pian', name: 'Pian', icon: 'piano', color: '#1d1d1d',
  build(el) { pBuild(el); },
  show(el) {
    pSize();
    if (!PS.raf) { PS.last = 0; PS.raf = requestAnimationFrame(pFrame); }
  },
  hide() {
    if (PS.raf) cancelAnimationFrame(PS.raf);
    PS.raf = 0;
    if (PS.rec) pStopRec();
    pInvataStop(false);
    pReleaseAll();
  },
  kill() {
    if (PS.raf) cancelAnimationFrame(PS.raf);
    PS.raf = 0;
    pInvataStop(false);
    pReleaseAll();
    if (PS.ro) PS.ro.disconnect();
  },
  live: pianoLive,
});

register({
  id: 'desen', name: 'Desen', icon: 'brush', color: '#ff0097',
  build(el) { dzBuild(el); },
  show(el, st, arg) {
    dzSize();
    if (arg && arg.nou) { DS.strokes = []; DS.redo = []; dzRedraw(); delete prefs.desen_ciorna; }
    else if (!DS.strokes.length && prefs.desen_ciorna && Array.isArray(prefs.desen_ciorna.s)) {
      DS.strokes = prefs.desen_ciorna.s; DS.redo = []; dzRedraw();
      toast('am reluat desenul nesalvat');
    }
  },
  hide() {
    try {
      const j = DS.strokes.length ? JSON.stringify({ s: DS.strokes }) : '';
      if (j && j.length < 400000) prefs.desen_ciorna = JSON.parse(j); else delete prefs.desen_ciorna;
      savePrefs();
    } catch { /* ignorat */ }
    dzOpresteRedare();
    DS.cur = null;
    DS.panel.classList.remove('open');
  },
  kill() {
    dzOpresteRedare();
    if (DS.ro) DS.ro.disconnect();
  },
  live: desenLive,
});

register({
  id: 'beat', name: 'Beat', icon: 'drum', color: '#f09609',
  build(el) { btBuild(el); },
  show() {
    if (!BS.raf) BS.raf = requestAnimationFrame(btFrame);
    btPaintAll();
  },
  hide() {
    // sunetul continuă în fundal; oprirea se face doar cu ■
    if (BS.raf) cancelAnimationFrame(BS.raf);
    BS.raf = 0;
  },
  kill() {
    btStop();
    if (BS.raf) cancelAnimationFrame(BS.raf);
    BS.raf = 0;
  },
  live: beatLive,
});

// ----- starea salvată a pianului și a beat-ului -----
PS.voce = PN_VOCI.some(([, k]) => k === prefs.pian_voce) ? prefs.pian_voce : 'pian';
(function crIncarcaBeat() {
  const salvat = prefs.beat_stare || {};
  BS.bpm = crClamp(+salvat.bpm || 120, 60, 180);
  BS.swing = crClamp(+salvat.swing || 0, 0, 0.5);
  BS.cur = [0, 1, 2, 3].includes(salvat.cur) ? salvat.cur : 0;
  BS.chain = Array.isArray(salvat.chain) ? salvat.chain.filter(x => [0, 1, 2, 3].includes(x)) : [];
  const pats = salvat.pats ? btDec(salvat.pats) : null;
  BS.pats = pats && btCorect(pats) ? pats : [BT_PRE.house.rows, BT_PRE['hip-hop'].rows, BT_PRE.rock.rows, BT_PRE.trap.rows].map(rows => rows.map(btRand));
  BS.inst = {};
  for (const k of Object.keys(BT_DEF)) BS.inst[k] = Object.assign({}, BT_DEF[k], (salvat.inst && salvat.inst[k]) || {});
})();

})();
