'use strict';
// Arcade — emulator NES (jsnes, Apache-2.0, vendor/jsnes) pentru jocurile tale .nes din /Jocuri.
// Nu include ROM-uri comerciale. Include doar „Demo Mozaic”, un mic program scris de la zero pentru acest sistem.
(() => {

Object.assign(P, {
  arcpad: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="18" cy="14" r="1"/>',
});
P.menu = P.menu || '<path d="M4 7h16M4 12h16M4 17h16"/>';
P.volume = P.volume || '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9c1.5 1.5 1.5 4.500 0 6M18.500 6.500c3 3 3 8 0 11"/>';
P.mute = P.mute || '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6"/>';
P.play = P.play || '<path d="M7 4l13 8-13 8z" fill="currentColor"/>';
P.upload = P.upload || '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>';

const DIR = '/Jocuri', SAVES = '/Jocuri/.salvari';
const STEP = 1000 / 60;
const BTN = { A: 0, B: 1, SELECT: 2, START: 3, UP: 4, DOWN: 5, LEFT: 6, RIGHT: 7 };
const touchCapable = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const fmtDate = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- date locale (recente, capturi, locuri de salvare) ----------
const LS = 'arcade-data';
const dat = (() => { try { return Object.assign({ recent: [], img: {}, slots: {} }, JSON.parse(localStorage.getItem(LS) || '{}')); } catch { return { recent: [], img: {}, slots: {} }; } })();
const datSave = () => { try { localStorage.setItem(LS, JSON.stringify(dat)); } catch { /* spațiu plin */ } };

// ---------- nume curățat din fișier ----------
function curata(fn) {
  let s = fn.replace(/\.nes$/i, '').replace(/[_.]+/g, ' ');
  s = s.replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) s = fn.replace(/\.nes$/i, '');
  if (s === s.toLowerCase() || s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  return s;
}
const COLORS = ['#d80073', '#1ba1e2', '#a4c400', '#e3a21a', '#6a00ff', '#00a300', '#f0500a', '#2d89ef', '#e51400', '#00aba9'];
const colOf = n => COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

// ---------- jocul demonstrativ încorporat (scris de la zero, domeniu public) ----------
const DEMO_B64 = 'eNiiQI4XQKL/muiOACCOASCOEEAsAiAQ+ywCIBD7qWSFAaluhQKpAIUDrQIgqT+NBiCpAI0GIKIAvczAjQcg6OAg0PWp76IEnQAC6Ojo6ND3qYCNACCpHo0BIExbwKkBjRZAqQCNFkCiCK0WQEomAMrQ96UAKQHwAuYBpQApAvACxgGlACkE8ALmAqUAKQjwAsYCpQKNAAKpAY0BAqUASkpKSkpKKQONAgKlAY0DAqkAjQMgqQKNFEDmA6UDSo0FIKkAjQUgqYCNACBAAREhMQERITEBESExAREhMQEWJzABGiowARIiMAEVJTA=';
function demoRom() {
  const code = atob(DEMO_B64);
  const prg = new Uint8Array(16384).fill(0xFF);
  for (let i = 0; i < code.length; i++) prg[i] = code.charCodeAt(i);
  prg.set([0x5E, 0xC0, 0x00, 0xC0, 0x00, 0xC0], 0x3FFA);
  const chr = new Uint8Array(8192);
  chr.set([0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55], 0);
  chr.set([0x3C, 0x7E, 0xFF, 0xFF, 0xFF, 0xFF, 0x7E, 0x3C, 0, 0x3C, 0x7E, 0x7E, 0x7E, 0x7E, 0x3C, 0], 16);
  const all = new Uint8Array(16 + 16384 + 8192);
  all.set([0x4E, 0x45, 0x53, 0x1A, 1, 1, 1, 0], 0); all.set(prg, 16); all.set(chr, 16 + 16384);
  return all;
}
const DEMO = { id: '__demo', file: null, name: 'Demo Mozaic', demo: true, sub: 'mic joc de probă · crucea mișcă bila, A/B schimbă culoarea' };

// ---------- bibliotecă jsnes (leneș) ----------
let jsnesP = null;
function loadJsnes() {
  if (window.jsnes) return Promise.resolve(window.jsnes);
  return jsnesP || (jsnesP = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/jsnes/jsnes.min.js';
    s.onload = () => window.jsnes ? ok(window.jsnes) : no(new Error('biblioteca jsnes nu s-a încărcat'));
    s.onerror = () => { jsnesP = null; no(new Error('nu pot încărca emulatorul (verifică conexiunea)')); };
    document.head.append(s);
  }));
}
const binStr = buf => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return s;
};

// semnătura unui fișier NES: „NES” + 0x1A
const esteNes = u => u[0] === 0x4E && u[1] === 0x45 && u[2] === 0x53 && u[3] === 0x1A;
// cititor .zip minimal (director central + deflate prin DecompressionStream); scoate doar fișierele .nes
async function nesDinZip(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer);
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('arhivă .zip stricată');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const out = [], dec = new TextDecoder();
  for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const met = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/\.nes$/i.test(name)) continue;
    const st = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(st, st + csz);
    let data;
    if (met === 0) data = raw;
    else if (met === 8 && window.DecompressionStream) data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else throw new Error('arhiva folosește o compresie pe care nu o pot deschide; dezarhiveaz-o întâi');
    out.push({ name: name.split('/').pop(), body: new Blob([data]) });
  }
  return out;
}
// jocurile .nes puse în Downloads/Primite sunt mutate automat în Jocuri, ca să rămână în Arcade
async function adunaJocuri() {
  for (const d of ['/Downloads', '/Primite']) {
    try {
      const r = await api('/ls?path=' + encodeURIComponent(d));
      for (const i of r.items) if (!i.dir && /\.nes$/i.test(i.name)) { try { await api('/rename', { json: { from: d + '/' + i.name, to: DIR + '/' + i.name } }); } catch { /* există deja */ } }
    } catch { /* dosarul lipsește */ }
  }
}

async function listaJocuri() {
  try { await api('/mkdir', { json: { path: DIR } }); } catch { /* există */ }
  await adunaJocuri();
  const r = await api('/ls?path=' + encodeURIComponent(DIR));
  return r.items.filter(i => !i.dir && /\.nes$/i.test(i.name)).map(i => ({
    id: i.name, file: DIR + '/' + i.name, name: curata(i.name), size: i.size, mtime: i.mtime,
  }));
}
const ultimulJucat = jocuri => {
  for (const r of dat.recent) { const g = jocuri.find(x => x.id === r.id); if (g) return { g, t: r.t }; }
  return null;
};

// ---------- stiluri ----------
document.head.append(h('style', {}, `
.ac-body{padding:6px 16px 24px}
.tile .ac-wb{width:44px;height:44px;border:0;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;display:grid;place-items:center;transition:transform .12s;z-index:3}.tile .ac-wb:active{transform:scale(.9)}.tile .ac-wb svg{width:22px;height:22px}
.ac-hero{position:relative;display:block;width:100%;height:190px;overflow:hidden;background:#111;text-align:left;margin:4px 0 18px;color:#fff}
.ac-hero .ac-bg,.ac-tile .ac-bg{position:absolute;inset:0;background-size:cover;background-position:center;image-rendering:pixelated;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.ac-hero:active .ac-bg,.ac-tile:active .ac-bg{transform:scale(1.06)}
.ac-hero .ac-tx{position:absolute;left:0;right:0;bottom:0;padding:50px 16px 14px;background:linear-gradient(transparent,rgba(0,0,0,.85))}
.ac-hero .ac-k{font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85}
.ac-hero .ac-n{font-size:30px;font-weight:300;line-height:1.1;margin-top:2px}
.ac-play{position:absolute;right:16px;top:50%;margin-top:-34px;width:68px;height:68px;border-radius:50%;border:2px solid #fff;display:grid;place-items:center;background:rgba(0,0,0,.35);animation:acBeat 2.4s ease-in-out infinite}
.ac-play svg{width:30px;height:30px;margin-left:4px;color:#fff}
@keyframes acBeat{0%,100%{transform:scale(1)}50%{transform:scale(1.09)}}
.ac-h4{font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin:6px 0 10px}
.ac-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.ac-tile{position:relative;aspect-ratio:1;overflow:hidden;text-align:left;color:#fff;background:var(--c);min-height:120px}
.ac-tile .ac-pix{position:absolute;inset:0;opacity:.18;background:
  linear-gradient(90deg,transparent 75%,rgba(0,0,0,.6) 75%) 0 0/16px 16px,
  linear-gradient(transparent 75%,rgba(0,0,0,.6) 75%) 0 0/16px 16px}
.ac-tile .ac-big{position:absolute;left:12px;top:8px;font-size:64px;font-weight:200;line-height:1;opacity:.95;text-transform:uppercase}
.ac-tile .ac-tx{position:absolute;left:0;right:0;bottom:0;padding:30px 10px 9px;background:linear-gradient(transparent,rgba(0,0,0,.7))}
.ac-tile .ac-n{font-size:16px;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.ac-tile .ac-s{font-size:11px;opacity:.8;margin-top:2px}
.ac-note{color:var(--sub);font-size:13px;line-height:1.45;margin-top:18px;max-width:560px}
.ac-hint{font-size:13px;color:var(--sub);margin-top:6px}

/* joc */
.ac-game{position:fixed;inset:0;z-index:9000;background:#000;color:#fff;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-touch-callout:none;animation:acIn .3s cubic-bezier(.2,.8,.2,1)}
@keyframes acIn{from{opacity:0;transform:scale(.97)}}
.ac-game *{-webkit-tap-highlight-color:transparent}
.ac-top{position:absolute;overflow:visible;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:max(6px,env(safe-area-inset-top)) 8px 0;z-index:5;pointer-events:none}
.ac-top .g{display:flex;gap:6px;pointer-events:auto}
.ac-ib{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);color:#fff}
.ac-ib svg{width:22px;height:22px}
.ac-ib:active{background:var(--accent)}
.ac-scr{position:absolute;background:#000;box-shadow:0 0 0 1px rgba(255,255,255,.08)}
.ac-scr canvas{width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.ac-pad{position:absolute;inset:0;pointer-events:none}
.ac-pad>*{pointer-events:auto;touch-action:none}
.ac-dp{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.04),rgba(255,255,255,.1));border:2px solid rgba(255,255,255,.18)}
.ac-dp i{position:absolute;background:rgba(255,255,255,.2);transition:background .06s}
.ac-dp .h{left:12%;right:12%;top:50%;height:30%;margin-top:-15%}
.ac-dp .v{top:12%;bottom:12%;left:50%;width:30%;margin-left:-15%}
.ac-dp b{position:absolute;width:0;height:0;border:9px solid transparent;opacity:.55;transition:opacity .06s,transform .06s}
.ac-dp .u{left:50%;top:5%;margin-left:-9px;border-bottom:13px solid #fff;border-top:0}
.ac-dp .d{left:50%;bottom:5%;margin-left:-9px;border-top:13px solid #fff;border-bottom:0}
.ac-dp .l{top:50%;left:5%;margin-top:-9px;border-right:13px solid #fff;border-left:0}
.ac-dp .r{top:50%;right:5%;margin-top:-9px;border-left:13px solid #fff;border-right:0}
.ac-dp b.on{opacity:1;transform:scale(1.25);filter:drop-shadow(0 0 6px var(--accent))}
.ac-ab{position:absolute;border-radius:50%;display:grid;place-items:center;font-size:26px;font-weight:300;background:rgba(255,255,255,.1);border:2px solid rgba(255,255,255,.3);transition:transform .06s,background .06s}
.ac-ab.on{background:var(--accent);border-color:var(--accent);transform:scale(.92)}
.ac-ss{position:absolute;min-width:86px;height:44px;border-radius:22px;display:grid;place-items:center;font-size:13px;letter-spacing:.06em;text-transform:lowercase;background:rgba(255,255,255,.1);border:1.5px solid rgba(255,255,255,.3)}
.ac-ss.on{background:var(--accent);border-color:var(--accent)}
.ac-keys{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:13px;opacity:.55}
.ac-menu{position:absolute;inset:0;z-index:8;background:rgba(0,0,0,.95);display:flex;flex-direction:column;align-items:center;overflow-y:auto;padding:max(56px,env(safe-area-inset-top)) 20px 28px;animation:acFade .2s ease-out}
@keyframes acFade{from{opacity:0}}
.ac-menu>div{width:100%;max-width:520px}
.ac-menu h2{font-size:34px;font-weight:300;margin:6px 0 2px;text-transform:lowercase}
.ac-menu .sub{font-size:14px;margin-bottom:14px}
.ac-resume{width:100%;height:64px;font-size:22px;font-weight:300;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:16px}
.ac-resume svg{width:24px;height:24px}
.ac-slot{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid rgba(255,255,255,.12)}
.ac-slot .th{width:64px;height:60px;background:#111 center/cover;image-rendering:pixelated;flex:none;display:grid;place-items:center;color:rgba(255,255,255,.3);font-size:22px;font-weight:200}
.ac-slot .tx{flex:1;min-width:0}
.ac-slot .t1{font-size:17px;font-weight:300}.ac-slot .t2{font-size:12px;opacity:.6}
.ac-slot button{height:44px;padding:0 14px;border:1.5px solid rgba(255,255,255,.35);font-size:14px;text-transform:lowercase}
.ac-slot button:active{background:var(--accent);border-color:var(--accent)}
.ac-slot button[disabled]{opacity:.3}
.ac-row2{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
.ac-row2 button{flex:1;min-width:120px;height:48px;border:1.5px solid rgba(255,255,255,.35);font-size:15px;text-transform:lowercase}
.ac-row2 button:active{background:var(--accent);border-color:var(--accent)}
.ac-load{position:absolute;inset:0;display:grid;place-items:center;z-index:4;background:#000}
`));

// =====================================================================
// MOTORUL JOCULUI
// =====================================================================
let G = null; // jocul curent

async function pornesteJoc(game) {
  if (G) return;
  // sunetul se pornește din gestul de atingere care a deschis jocul
  let actx = null;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch { actx = null; }
  const root = h('div', { class: 'ac-game' });
  root.append(h('div', { class: 'ac-load' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'))));
  document.body.append(root);
  let rom;
  try {
    const jsnes = await loadJsnes();
    if (game.demo) rom = binStr(demoRom());
    else {
      const r = await fetch(fileUrl(game.file));
      if (!r.ok) throw new Error('nu pot citi fișierul jocului');
      rom = binStr(await r.arrayBuffer());
    }
    G = { game, root, actx, jsnes };
    montare(rom);
  } catch (e) {
    G = null; root.remove(); try { actx?.close(); } catch { /* ok */ }
    toast(e.message || 'nu pot porni jocul');
  }
}

function montare(rom) {
  const { game, root, actx, jsnes } = G;
  root.replaceChildren();
  const canvas = h('canvas', { width: 256, height: 240 });
  const cx = canvas.getContext('2d', { alpha: false });
  const img = cx.createImageData(256, 240);
  const buf32 = new Uint32Array(img.data.buffer);
  const scr = h('div', { class: 'ac-scr' }, canvas);

  // ----- audio -----
  const RING = 16384;
  const ringL = new Float32Array(RING), ringR = new Float32Array(RING);
  let rw = 0, rr = 0;
  const avail = () => (rw - rr + RING) % RING;
  let muted = !!prefs.arcade_mut;
  const onSample = (l, r) => {
    if (muted) return;
    ringL[rw] = l; ringR[rw] = r; rw = (rw + 1) % RING;
    if (rw === rr) rr = (rr + 1) % RING;
  };
  let proc = null;
  if (actx) {
    try {
      proc = actx.createScriptProcessor(2048, 0, 2);
      proc.onaudioprocess = ev => {
        const L = ev.outputBuffer.getChannelData(0), R = ev.outputBuffer.getChannelData(1);
        let n = avail();
        if (n > 6000) { rr = (rr + n - 3000) % RING; n = 3000; }
        for (let i = 0; i < L.length; i++) {
          if (n > 0) { L[i] = ringL[rr]; R[i] = ringR[rr]; rr = (rr + 1) % RING; n--; } else { L[i] = R[i] = 0; }
        }
      };
      proc.connect(actx.destination);
    } catch { proc = null; }
  }

  // ----- emulator -----
  let dirty = false;
  const nes = new jsnes.NES({
    onFrame: fb => { for (let i = 0; i < 61440; i++) buf32[i] = 0xFF000000 | fb[i]; dirty = true; },
    onAudioSample: proc ? onSample : null,
    emulateSound: !!proc,
    sampleRate: actx ? actx.sampleRate : 44100,
  });
  try { nes.loadROM(rom); } catch (e) {
    toast(/mapper|not supported|nesupor/i.test(e.message) ? 'jocul folosește un cartuș pe care emulatorul nu îl cunoaște încă.' : 'fișierul nu pare un joc NES valid.');
    return inchide(true);
  }

  // ----- intrări (atingere + tastatură + gamepad) -----
  const src = { touch: new Map(), key: new Set(), pad: new Set() };
  const cur = new Array(8).fill(false);
  const els = {}; // butoane afișate
  const sync = () => {
    const now = new Array(8).fill(false);
    for (const s of src.touch.values()) for (const b of s) now[b] = true;
    for (const b of src.key) now[b] = true;
    for (const b of src.pad) now[b] = true;
    for (let b = 0; b < 8; b++) if (now[b] !== cur[b]) {
      cur[b] = now[b];
      if (now[b]) nes.buttonDown(1, b); else nes.buttonUp(1, b);
      els[b]?.classList.toggle('on', now[b]);
    }
  };
  G.releaseAll = () => { src.touch.clear(); src.key.clear(); src.pad.clear(); sync(); };

  // ----- interfață -----
  const mkBtn = (cls, label, bt) => {
    const el = h('div', { class: cls, 'data-b': bt }, label);
    const id = new Set();
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* ok */ }
      src.touch.set(e.pointerId, new Set([bt])); sync(); vibrate(8); soundOn();
    });
    const up = e => { if (src.touch.delete(e.pointerId)) sync(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
    els[bt] = el; void id;
    return el;
  };
  const dp = h('div', { class: 'ac-dp' }, h('i', { class: 'h' }), h('i', { class: 'v' }),
    h('b', { class: 'u' }), h('b', { class: 'd' }), h('b', { class: 'l' }), h('b', { class: 'r' }));
  const dpArrows = { [BTN.UP]: dp.querySelector('.u'), [BTN.DOWN]: dp.querySelector('.d'), [BTN.LEFT]: dp.querySelector('.l'), [BTN.RIGHT]: dp.querySelector('.r') };
  for (const k in dpArrows) els[k] = dpArrows[k];
  const dpDir = e => {
    const r = dp.getBoundingClientRect(), R = r.width / 2;
    const dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const s = new Set(), t = R * 0.22;
    if (Math.hypot(dx, dy) > R * 0.12) {
      if (dy < -t) s.add(BTN.UP); if (dy > t) s.add(BTN.DOWN);
      if (dx < -t) s.add(BTN.LEFT); if (dx > t) s.add(BTN.RIGHT);
    }
    return s;
  };
  dp.addEventListener('pointerdown', e => {
    e.preventDefault(); try { dp.setPointerCapture(e.pointerId); } catch { /* ok */ }
    const s = dpDir(e); src.touch.set(e.pointerId, s); sync(); vibrate(8); soundOn();
  });
  dp.addEventListener('pointermove', e => {
    if (!src.touch.has(e.pointerId)) return;
    const s = dpDir(e), o = src.touch.get(e.pointerId);
    if (s.size !== o.size || [...s].some(b => !o.has(b))) { src.touch.set(e.pointerId, s); sync(); if (s.size) vibrate(5); }
  });
  const dpUp = e => { if (src.touch.delete(e.pointerId)) sync(); };
  dp.addEventListener('pointerup', dpUp); dp.addEventListener('pointercancel', dpUp); dp.addEventListener('lostpointercapture', dpUp);
  dp.addEventListener('contextmenu', e => e.preventDefault());

  const bA = mkBtn('ac-ab', 'A', BTN.A), bB = mkBtn('ac-ab', 'B', BTN.B);
  const bSel = mkBtn('ac-ss', 'select', BTN.SELECT), bSta = mkBtn('ac-ss', 'start', BTN.START);
  const pad = h('div', { class: 'ac-pad' }, dp, bB, bA, bSel, bSta);
  const keys = h('div', { class: 'ac-keys' }, 'săgeți · Z = B · X = A · Enter = start · Shift = select · Esc = meniu');
  const ibMenu = h('button', { class: 'ac-ib', title: 'meniu', onclick: () => meniu(true), html: ic('menu') });
  const ibMut = h('button', { class: 'ac-ib', title: 'sunet', onclick: () => { muted = !muted; prefs.arcade_mut = muted; savePrefs(); rrMut(); }, html: '' });
  const ibFs = h('button', { class: 'ac-ib', title: 'ecran complet', onclick: () => { try { document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.(); } catch { /* ok */ } }, html: ic('expand') });
  const rrMut = () => { ibMut.innerHTML = ic(muted || !actx ? 'mute' : 'volume'); };
  rrMut();
  const bar = h('div', { class: 'ac-top' },
    h('div', { class: 'g' }, h('button', { class: 'ac-ib', title: 'înapoi', onclick: () => inchide(), html: ic('back') })),
    h('div', { class: 'g' }, ibMut, document.fullscreenEnabled ? ibFs : null, ibMenu));
  root.append(scr, pad, bar);
  if (!touchCapable) { pad.style.display = 'none'; root.append(keys); }

  // ----- aranjare: peisaj / portret -----
  const place = (el, x, y, w, hh) => { el.style.left = x + 'px'; el.style.top = y + 'px'; if (w) el.style.width = w + 'px'; if (hh) el.style.height = (hh || w) + 'px'; };
  const layout = () => {
    const W = root.clientWidth, H = root.clientHeight;
    const land = W > H * 1.05;
    root.classList.toggle('land', land);
    let sw, sh, sx, sy;
    if (land) {
      const side = touchCapable ? Math.min(190, W * 0.26) : 0;
      sh = Math.min(H, (W - side * 2) * 3 / 4); sw = sh * 4 / 3;
      sx = (W - sw) / 2; sy = (H - sh) / 2;
      const d = Math.min(150, H * 0.52, side * 0.92);
      place(dp, Math.max(8, (side - d) / 2), H - d - Math.max(14, H * 0.1), d, d);
      const ab = Math.min(70, H * 0.2, side * 0.38);
      place(bA, W - ab - Math.max(10, side * 0.1), H - ab * 2 - Math.max(20, H * 0.12), ab, ab);
      place(bB, W - ab * 2 - Math.max(14, side * 0.1) - 6, H - ab - Math.max(14, H * 0.1), ab, ab);
      const ssy = H - 54;
      place(bSel, W / 2 - 96, ssy, 90, 44); place(bSta, W / 2 + 6, ssy, 90, 44);
      bSel.style.opacity = bSta.style.opacity = .75;
    } else {
      const top = 56;
      sw = W; sh = W * 3 / 4;
      if (sh > H * 0.56) { sh = H * 0.56; sw = sh * 4 / 3; }
      sx = (W - sw) / 2; sy = top + Math.max(0, (H * 0.56 - sh) / 2) * 0.3;
      const cy0 = sy + sh, ch = H - cy0;
      const d = Math.min(W * 0.46, ch * 0.62, 200);
      place(dp, Math.max(10, W * 0.05), cy0 + (ch - d) * 0.62, d, d);
      const ab = Math.min(W * 0.2, 84, ch * 0.28);
      place(bA, W - ab - Math.max(10, W * 0.06), cy0 + ch * 0.28, ab, ab);
      place(bB, W - ab * 2 - Math.max(10, W * 0.06) - 10, cy0 + ch * 0.28 + ab * 0.55, ab, ab);
      place(bSel, W / 2 - 96, cy0 + ch - 66, 90, 44); place(bSta, W / 2 + 6, cy0 + ch - 66, 90, 44);
      bSel.style.opacity = bSta.style.opacity = 1;
    }
    place(scr, sx, sy, sw, sh);
    for (const b of [bA, bB]) b.style.fontSize = Math.round(parseFloat(b.style.width) * 0.36) + 'px';
  };
  const ro = new ResizeObserver(layout); ro.observe(root);
  layout();

  // ----- tastatură -----
  const KEYMAP = { ArrowUp: BTN.UP, ArrowDown: BTN.DOWN, ArrowLeft: BTN.LEFT, ArrowRight: BTN.RIGHT, KeyX: BTN.A, KeyZ: BTN.B, Enter: BTN.START, ShiftLeft: BTN.SELECT, ShiftRight: BTN.SELECT };
  const onKey = (e, down) => {
    if (G.paused) { if (down && e.code === 'Escape') meniu(false); return; }
    if (e.code === 'Escape') { if (down) meniu(true); e.preventDefault(); return; }
    const b = KEYMAP[e.code];
    if (b === undefined) return;
    e.preventDefault();
    if (down) src.key.add(b); else src.key.delete(b);
    sync(); soundOn();
  };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  // ----- gamepad -----
  const padPoll = () => {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const s = new Set();
    for (const gp of gps) {
      if (!gp || !gp.connected) continue;
      const b = i => gp.buttons[i] && gp.buttons[i].pressed;
      if (b(1) || b(3)) s.add(BTN.A); if (b(0) || b(2)) s.add(BTN.B);
      if (b(8)) s.add(BTN.SELECT); if (b(9)) s.add(BTN.START);
      if (b(12) || gp.axes[1] < -0.5) s.add(BTN.UP); if (b(13) || gp.axes[1] > 0.5) s.add(BTN.DOWN);
      if (b(14) || gp.axes[0] < -0.5) s.add(BTN.LEFT); if (b(15) || gp.axes[0] > 0.5) s.add(BTN.RIGHT);
      if (b(16) && !G.padMenu) { G.padMenu = true; meniu(true); } else if (!b(16)) G.padMenu = false;
    }
    const a = [...s].sort().join(), c = [...src.pad].sort().join();
    if (a !== c) { src.pad = s; sync(); if (s.size) soundOn(); }
  };
  const onPadConnect = e => toast('controler conectat: ' + String(e.gamepad.id).replace(/\(.*$/, '').slice(0, 40));
  addEventListener('gamepadconnected', onPadConnect);

  function soundOn() { if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); }
  root.addEventListener('pointerdown', soundOn);

  // ----- bucla principală (60 fps exact, acumulator) -----
  G.paused = false; G.acc = 0; G.last = 0; G.dead = false; G.nes = nes;
  let tShot = 0;
  const frame = ts => {
    if (G.dead) return;
    G.raf = requestAnimationFrame(frame);
    if (!root.isConnected) { inchide(true); return; }
    if (G.paused) { G.last = 0; return; }
    if (!G.last) G.last = ts;
    let dt = ts - G.last; G.last = ts;
    if (dt > 100) dt = 100;
    G.acc += dt;
    padPoll();
    let n = 0;
    while (G.acc >= STEP - 1.5 && n < 4) {
      try { nes.frame(); } catch (e) { crash(e); return; }
      G.acc -= STEP; n++;
    }
    if (G.acc > STEP * 3) G.acc = 0;
    if (dirty) { cx.putImageData(img, 0, 0); dirty = false; }
    if (ts - tShot > 20000) { tShot = ts; foto(); }
  };
  G.raf = requestAnimationFrame(frame);

  function crash() {
    G.paused = true;
    toast('jocul s-a oprit din cauza unei erori a cartușului.');
    meniu(true, 'jocul s-a blocat');
  }

  // captură mică pentru placă
  function foto() {
    try {
      const c = document.createElement('canvas'); c.width = 128; c.height = 120;
      c.getContext('2d').drawImage(canvas, 0, 0, 128, 120);
      dat.img[game.id] = c.toDataURL('image/jpeg', 0.7); datSave();
    } catch { /* ok */ }
  }
  G.foto = foto;

  // ----- meniu / pauză -----
  let menu = null;
  function meniu(deschis, titlu) {
    if (!deschis) { if (menu) { menu.remove(); menu = null; } G.paused = false; G.last = 0; soundOn(); return; }
    if (menu) return;
    G.releaseAll(); G.paused = true; foto();
    if (actx && actx.state === 'running') { /* sunetul rămâne tăcut din lipsa eșantioanelor */ }
    const slots = h('div', {});
    const randSloturi = () => {
      slots.replaceChildren();
      for (let n = 1; n <= 3; n++) {
        const m = dat.slots[game.id + '#' + n];
        const th = h('div', { class: 'th', style: m?.img ? { backgroundImage: `url(${m.img})` } : {} }, m ? '' : String(n));
        slots.append(h('div', { class: 'ac-slot' }, th,
          h('div', { class: 'tx' }, h('div', { class: 't1' }, 'loc ' + n), h('div', { class: 't2' }, m ? fmtDate(m.t) : 'gol')),
          h('button', { onclick: () => salveaza(n, randSloturi) }, 'salvează'),
          h('button', { disabled: !m, onclick: () => incarca(n) }, 'încarcă')));
      }
    };
    randSloturi();
    menu = h('div', { class: 'ac-menu' }, h('div', {},
      h('h2', {}, titlu || 'pauză'), h('div', { class: 'sub' }, game.name),
      h('button', { class: 'ac-resume', onclick: () => meniu(false), html: ic('play') + '<span>reia jocul</span>' }),
      h('div', { class: 'ac-h4' }, 'locuri de salvare'), slots,
      h('div', { class: 'ac-row2' },
        h('button', { onclick: () => { try { nes.loadROM(rom); } catch { /* ok */ } meniu(false); toast('joc repornit'); } }, 'repornește'),
        h('button', { onclick: () => inchide() }, 'ieși din joc'))));
    root.append(menu);
  }
  async function salveaza(n, rer) {
    try {
      const json = JSON.stringify(nes.toJSON());
      const c = document.createElement('canvas'); c.width = 96; c.height = 90;
      c.getContext('2d').drawImage(canvas, 0, 0, 96, 90);
      await api('/file?path=' + encodeURIComponent(`${SAVES}/${game.id}.${n}.json`), { method: 'PUT', body: json });
      dat.slots[game.id + '#' + n] = { t: Date.now(), img: c.toDataURL('image/jpeg', 0.6) }; datSave();
      toast('salvat în locul ' + n); rer && rer();
    } catch (e) { toast('nu am putut salva: ' + (e.message || 'eroare')); }
  }
  async function incarca(n) {
    try {
      const r = await fetch(fileUrl(`${SAVES}/${game.id}.${n}.json`));
      if (!r.ok) throw new Error('locul e gol');
      nes.fromJSON(await r.json());
      meniu(false); toast('încărcat din locul ' + n);
    } catch (e) { toast('nu am putut încărca: ' + (e.message || 'eroare')); }
  }

  // ----- oprire -----
  G.pause = () => { if (!G.paused && !G.dead) meniu(true); };
  G.cleanup = () => {
    G.dead = true; cancelAnimationFrame(G.raf);
    removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('gamepadconnected', onPadConnect);
    ro.disconnect();
    try { proc && proc.disconnect(); actx && actx.close(); } catch { /* ok */ }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* ok */ }
  };
  G.close = inchide;
  function inchide(silent) {
    if (!G || G.closing) return;
    G.closing = true;
    if (!silent) foto();
    G.cleanup();
    const r = G.root, g = G.game;
    G = null;
    r._off && r._off();
    r.style.transition = 'opacity .2s'; r.style.opacity = 0;
    setTimeout(() => r.remove(), 200);
    dat.recent = [{ id: g.id, t: Date.now() }, ...dat.recent.filter(x => x.id !== g.id)].slice(0, 12); datSave();
    ST?.refresh && ST.refresh();
  }

  // butonul „înapoi” al telefonului
  pushStack(root, () => inchide());
  root._off = () => popStack(root);
  // la prima atingere/tastă, pornește sunetul
  tShot = performance.now();
}

// pauză automată când pagina se ascunde
document.addEventListener('visibilitychange', () => { if (document.hidden && G) { G.releaseAll?.(); G.pause?.(); } });

// =====================================================================
// APLICAȚIA — biblioteca
// =====================================================================
let ST = null;

register({
  id: 'arcade', name: 'Arcade', icon: 'arcpad', color: '#6a00ff',
  build(el, st) {
    ST = st;
    const head = appHead('ARCADE', 'arcade');
    const body = h('div', { class: 'app-body ac-body' });
    // fără „accept”: pe Android filtrul .nes face fișierele negre/neselectabile (tipul .nes nu e cunoscut de telefon)
    const input = h('input', { type: 'file', multiple: true, style: { display: 'none' } });
    input.onchange = async () => {
      const all = [...input.files];
      input.value = '';
      const fs = [];
      for (const f of all) {
        if (/\.nes$/i.test(f.name)) fs.push({ name: f.name, body: f });
        else if (/\.zip$/i.test(f.name)) {
          try { const got = await nesDinZip(f); if (!got.length) toast(f.name + ': arhiva nu conține jocuri .nes'); fs.push(...got); }
          catch (e) { toast(f.name + ': ' + e.message); }
        } else if (esteNes(new Uint8Array(await f.slice(0, 4).arrayBuffer()))) fs.push({ name: f.name.replace(/\.[^.]*$/, '') + '.nes', body: f });
        else toast(f.name + ': nu e un joc NES (.nes sau .zip cu .nes)' + (/\.(7z|rar)$/i.test(f.name) ? '. Dezarhivează-l întâi, .7z/.rar nu pot deschide' : ''));
      }
      if (!fs.length) return;
      let ok = 0;
      for (const f of fs) {
        try { await api('/file?path=' + encodeURIComponent(DIR + '/' + f.name.replace(/[\\/]/g, '-')), { method: 'PUT', body: f.body }); ok++; }
        catch (e) { toast('nu am putut încărca ' + f.name + ': ' + e.message); }
      }
      if (ok) toast(ok === 1 ? 'joc adăugat' : ok + ' jocuri adăugate');
      st.refresh();
    };
    const joaca = g => { vibrate(10); pornesteJoc(g); };
    const meniuJoc = g => sheet(g.name, [
      { label: 'joacă', run: () => joaca(g) },
      { label: 'redenumește fișierul', run: async () => {
        const n = await ask('nume nou (fără .nes)', g.file.split('/').pop().replace(/\.nes$/i, ''));
        if (!n || !n.trim()) return;
        try { await api('/rename', { json: { from: g.file, to: DIR + '/' + n.trim().replace(/[\\/]/g, '-') + '.nes' } }); st.refresh(); }
        catch (e) { toast(e.message); }
      } },
      { label: 'șterge jocul', danger: true, run: async () => {
        if (!(await confirmBox('ștergi „' + g.name + '”?', 'fișierul ajunge în coș, iar salvările rămân.', 'șterge'))) return;
        try { await api('/delete', { json: { path: g.file } }); st.refresh(); } catch (e) { toast(e.message); }
      } },
    ]);
    const tile = g => {
      const im = dat.img[g.id];
      const c = g.demo ? '#00a300' : colOf(g.name);
      const t = h('button', { class: 'ac-tile', onclick: () => joaca(g) },
        im ? h('div', { class: 'ac-bg', style: { backgroundImage: `url(${im})` } }) : h('div', { class: 'ac-pix' }),
        im ? null : h('div', { class: 'ac-big' }, g.name[0] || '?'),
        h('div', { class: 'ac-tx' }, h('div', { class: 'ac-n' }, g.name), g.demo ? h('div', { class: 'ac-s' }, 'demo încorporat') : null));
      t.style.setProperty('--c', c);
      if (!g.demo) longPress(t, () => { vibrate(15); meniuJoc(g); });
      return t;
    };
    st.refresh = async () => {
      let jocuri;
      body.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      try { jocuri = await listaJocuri(); }
      catch (e) {
        body.replaceChildren(emptyState({ icon: 'arcpad', title: 'nu pot citi dosarul Jocuri', text: e.message || 'eroare de rețea', action: { label: 'încearcă din nou', run: () => st.refresh() }, color: '#e51400' }));
        return;
      }
      const rk = g => { const i = dat.recent.findIndex(r => r.id === g.id); return i < 0 ? 99 : i; };
      jocuri.sort((a, b) => rk(a) - rk(b));
      st.jocuri = jocuri;
      body.replaceChildren();
      const last = ultimulJucat(jocuri);
      if (last) {
        const g = last.g, im = dat.img[g.id];
        const hero = h('button', { class: 'ac-hero', style: { background: colOf(g.name) }, onclick: () => joaca(g) },
          im ? h('div', { class: 'ac-bg', style: { backgroundImage: `url(${im})` } }) : null,
          h('div', { class: 'ac-play', html: ic('play') }),
          h('div', { class: 'ac-tx' }, h('div', { class: 'ac-k' }, 'continuă · ' + fmtDate(last.t)), h('div', { class: 'ac-n' }, g.name)));
        body.append(hero);
      }
      if (!jocuri.length) {
        body.append(emptyState({ icon: 'arcpad', title: 'pune aici jocurile tale .nes', text: 'Încarcă fișiere .nes (sau .zip cu .nes) ori pune-le în „Jocuri”. Cele din Downloads sunt mutate aici singure și rămân. Mozaic nu include jocuri comerciale.', action: { label: 'încarcă jocuri', run: () => input.click() }, color: '#6a00ff' }));
      } else body.append(h('div', { class: 'ac-h4' }, 'jocurile tale'));
      const grid = h('div', { class: 'ac-grid' });
      for (const g of jocuri) grid.append(tile(g));
      grid.append(tile(DEMO));
      body.append(grid);
      anim.stagger(grid);
      body.append(h('div', { class: 'ac-note' },
        'Ține apăsat pe un joc pentru redenumire sau ștergere. Controale: atingere, tastatură (săgeți, Z/X, Enter, Shift) sau gamepad. Salvările sunt în Jocuri/.salvari. „Demo Mozaic” e un program mic scris pentru acest sistem; emulatorul este jsnes (Apache-2.0).'));
    };
    el.append(head.el, body, input, appbar([
      { icon: 'upload', label: 'încarcă', run: () => input.click() },
      { icon: 'refresh', label: 'reîmprospătează', run: () => st.refresh() },
    ]));
  },
  async show(el, st, arg) {
    if (st.refresh) await st.refresh();
    if (arg && arg.continua && st.jocuri) { const l = ultimulJucat(st.jocuri); if (l) pornesteJoc(l.g); }
  },
  hide() { if (G) { G.releaseAll?.(); G.pause?.(); } },
  kill() { if (G) G.close?.(true); },
  async live(L) {
    let jocuri = ST?.jocuri;
    if (!jocuri) { try { jocuri = await listaJocuri(); } catch { return; } }
    const n = jocuri.length;
    L.tile.querySelector('.badge') && (L.tile.querySelector('.badge').textContent = '');
    if (L.size === 's') { L.hasBack = false; return; }
    const last = ultimulJucat(jocuri);
    const im = last && dat.img[last.g.id];
    L.front.replaceChildren(im
      ? h('div', {}, h('div', { class: 'photo', style: { backgroundImage: `url(${im})`, imageRendering: 'pixelated' } }),
          h('div', { class: 'small', style: { position: 'absolute', left: '10px', bottom: '8px', right: '10px', textShadow: '0 1px 4px #000' } }, last.g.name))
      : h('div', {}, h('div', { class: 'big' }, String(n + 1)), h('div', { class: 'small' }, 'jocuri de jucat')));
    const rec = dat.recent.map(r => jocuri.find(g => g.id === r.id)).filter(Boolean).slice(0, 3);
    L.back.replaceChildren(h('div', { class: 'small' }, 'arcade'),
      ...(rec.length ? rec.map(g => h('div', { class: 'mid clip', style: { fontSize: '16px' } }, g.name)) : [h('div', { class: 'mid clip' }, 'începe cu Demo Mozaic')]));
    L.hasBack = false;
    L.front.style.position = 'relative';
    if (last) L.front.append(h('button', { class: 'w-btn ac-wb', 'aria-label': 'continuă ' + last.g.name, style: { position: 'absolute', right: '8px', top: '8px' }, onclick: e => { e.stopPropagation(); vibrate?.(10); openApp('arcade', { continua: true }); }, html: ic('play') }));
    if (L.size === 'w' && rec.length > 1) L.front.append(h('div', { class: 'small', style: { position: 'absolute', right: '56px', top: '14px', textAlign: 'right', maxWidth: '45%', textShadow: '0 1px 4px #000' } }, rec.slice(1).map(g => g.name).join(' · ')));
  },
});

})();
