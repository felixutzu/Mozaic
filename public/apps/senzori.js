'use strict';
// Senzori: Laborator (busolă, nivelă, mișcare, sunet, acordor), Cameră (filtre, foto, video, galerie, QR), Reportofon.
(() => {

// ---------- Iconițe noi ----------
const NEW_ICONS = {
  flask: '<path d="M9.5 3h5M10.5 3v5.6L5 18.2A1.7 1.7 0 0 0 6.5 20.8h11a1.7 1.7 0 0 0 1.5-2.6L13.5 8.6V3"/><path d="M7.5 15h9"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>',
  rec: '<circle cx="12" cy="12" r="6.5" fill="currentColor"/>',
  flip: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  qr: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M6 6h1v1H6zM17 6h1v1h-1zM6 17h1v1H6zM14 14h3v3h-3zM20 20h-3M20 14v3"/>',
  mark: '<path d="M6 3v18M6 4h11l-3 4 3 4H6"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13 13l-4.5 2.5L11 11z"/>',
  level: '<rect x="2" y="9" width="20" height="6" rx="3"/><path d="M12 9v6"/>',
  wave: '<path d="M3 12h2M7 7v10M11 4v16M15 8v8M19 10v4"/>',
  tune: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
};
for (const k of Object.keys(NEW_ICONS)) P[k] = P[k] || NEW_ICONS[k];

// ---------- Utilitare ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const D2R = Math.PI / 180;
const enc = encodeURIComponent;
const p2 = n => String(n).padStart(2, '0');
const stamp = (secs = true) => {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}-${p2(d.getMinutes())}` + (secs ? `-${p2(d.getSeconds())}` : '');
};
const mmss = s => {
  s = Math.max(0, Math.floor(s || 0));
  const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return (hh ? hh + ':' + p2(m) : String(m)) + ':' + p2(s % 60);
};
const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
const sfxOn = k => { try { window.sfx?.(k); } catch { /* fără sunet */ } };
const anim = window.anim || { stagger() {}, pop() {}, shake() {}, pulse() {}, count() {} };
const AC = window.AudioContext || window.webkitAudioContext;
const pickType = list => list.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const noExt = n => n.replace(/\.[^.]+$/, '');

function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(1, r.width), H = Math.max(1, r.height);
  const cw = Math.round(W * d), ch = Math.round(H * d);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  return { c, W, H };
}

function showErr(box, msg, retry) {
  box.replaceChildren();
  if (!msg) { box.hidden = true; return; }
  box.hidden = false;
  box.append(h('div', {}, msg));
  if (retry) box.append(h('button', { class: 'btn', onclick: retry }, 'încearcă din nou'));
}

function micErr(e) {
  if (!window.isSecureContext) return 'Microfonul cere o pagină https (context securizat).';
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'Nu ai dat voie la microfon. Permite-l din setările browserului și încearcă din nou.';
  if (e && e.name === 'NotFoundError') return 'Nu am găsit un microfon pe aparatul ăsta.';
  return 'Microfonul nu a pornit. Încearcă din nou.';
}

// ---------- Microfon partajat (sunet + acordor) ----------
const MIC = {
  gen: 0, stream: null, ctx: null, an: null,
  async up() {
    if (this.an) return this.an;
    const my = ++this.gen;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('https'), { name: 'SecurityError' });
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (my !== this.gen) { s.getTracks().forEach(t => t.stop()); throw new Error('anulat'); }
    const ctx = new AC();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    const an = ctx.createAnalyser();
    an.fftSize = 2048; an.smoothingTimeConstant = .7;
    ctx.createMediaStreamSource(s).connect(an);
    this.stream = s; this.ctx = ctx; this.an = an;
    return an;
  },
  down() {
    this.gen++;
    this.stream?.getTracks().forEach(t => t.stop());
    this.ctx?.close().catch(() => {});
    this.stream = this.ctx = this.an = null;
  },
};
async function micStart(box, retry) {
  showErr(box, '');
  try { await MIC.up(); }
  catch (e) { if (e.message !== 'anulat') showErr(box, micErr(e), retry); }
}

// ---------- Senzori de mișcare (orientare, busolă, accelerometru) ----------
const SN = { on: { ori: false, mot: false }, beta: null, gamma: null, betaAt: 0, head: null, headAt: 0, acc: null, accAt: 0, grant: null };
const needPerm = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';
const headFresh = () => SN.head != null && performance.now() - SN.headAt < 2500;
const betaFresh = () => SN.beta != null && performance.now() - SN.betaAt < 2500;
const accFresh = () => SN.acc != null && performance.now() - SN.accAt < 500;
function setHead(v) { SN.head = v; SN.headAt = performance.now(); }
const onOri = e => {
  if (e.beta != null) { SN.beta = e.beta; SN.gamma = e.gamma; SN.betaAt = performance.now(); }
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) setHead(e.webkitCompassHeading);
};
const onAbs = e => { if (e.alpha != null) setHead((360 - e.alpha + 360) % 360); };
const onMot = e => {
  const a = e.acceleration || e.accelerationIncludingGravity;
  if (a) { SN.acc = { x: a.x || 0, y: a.y || 0, z: a.z || 0 }; SN.accAt = performance.now(); }
};
function snSet(what, on) {
  if (SN.on[what] === on) return;
  SN.on[what] = on;
  const fn = on ? 'addEventListener' : 'removeEventListener';
  if (what === 'ori') { window[fn]('deviceorientation', onOri); window[fn]('deviceorientationabsolute', onAbs); }
  else { window[fn]('devicemotion', onMot); if (!on) SN.acc = null; }
}
// trebuie apelat direct dintr-un tap (iOS)
function snPerm() {
  const ps = [];
  const O = window.DeviceOrientationEvent, M = window.DeviceMotionEvent;
  if (O && typeof O.requestPermission === 'function') ps.push(O.requestPermission());
  if (M && typeof M.requestPermission === 'function') ps.push(M.requestPermission());
  if (!ps.length) return Promise.resolve(true);
  return Promise.all(ps).then(r => (SN.grant = r.every(x => x === 'granted')), () => (SN.grant = false));
}

// ---------- CSS ----------
document.head.append(h('style', {}, `
.lb-ov{display:none;position:absolute;inset:0;z-index:4;background:rgba(0,0,0,.86);align-items:center;justify-content:center}
.lb-nosens .lb-ov{display:flex}
.lb-perm{display:flex;align-items:center;gap:12px;padding:10px 20px;background:var(--panel);font-size:15px;line-height:1.3}
.lb-perm[hidden],.sn-err[hidden],.cm-err[hidden],.cm-qr[hidden],.rp-player[hidden]{display:none}
.lb-perm span{flex:1}
.lb-page{position:relative;display:flex;flex-direction:column;height:100%;min-height:420px}
.lb-cv{flex:1;min-height:200px;width:100%;display:block}
.lb-cv-q{flex:none;height:96px;min-height:0}
.lb-lbl{font-size:13px;color:var(--sub);text-transform:uppercase;letter-spacing:.04em;margin:6px 0 2px}
.lb-ro{flex:none;text-align:center;padding:8px 0 4px}
.lb-big{font-size:64px;font-weight:200;line-height:1;letter-spacing:-1px;font-variant-numeric:tabular-nums}
.lb-big small{font-size:20px;font-weight:300;margin-left:6px;color:var(--accent)}
.lb-card{font-size:17px;color:var(--sub);margin-top:6px;min-height:22px}
.lb-row{display:flex;justify-content:space-around;gap:10px;margin-top:10px}
.lb-row div{font-size:13px;color:var(--sub)}
.lb-row b{display:block;font-size:26px;font-weight:300;color:var(--fg)}
.lb-modes{display:flex;gap:8px;padding:6px 0 10px}
.lb-modes button{flex:1;min-height:44px;border:2px solid var(--line);font-size:16px}
.lb-modes button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.lb-strings{display:flex;justify-content:center;gap:6px;margin-top:8px}
.lb-strings span{min-width:44px;min-height:44px;display:grid;place-items:center;border:2px solid var(--line);font-size:15px;transition:background .2s}
.lb-strings span.on{background:var(--accent);border-color:var(--accent);color:#fff}
.lb-tc{width:100%;height:100%;display:grid;place-items:center;transition:transform .45s linear;color:var(--fg)}
.lb-tc svg{width:72%;height:72%}
.sn-err{padding:10px 0;color:#ff8a80;font-size:15px;display:grid;gap:10px;justify-items:start}
.sn-err .btn{flex:none}
.cm-stage{flex:1;min-height:0;position:relative;overflow:hidden;background:#000}
.cm-cv{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.cm-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.cm-flash.go{animation:cmFlash .35s ease-out}
@keyframes cmFlash{0%{opacity:.95}100%{opacity:0}}
.cm-iris{position:absolute;inset:0;background:#000;pointer-events:none;clip-path:circle(0% at 50% 50%)}
.cm-iris.go{animation:cmIris .5s ease-in-out}
@keyframes cmIris{0%{clip-path:circle(0% at 50% 50%)}45%{clip-path:circle(75% at 50% 50%)}100%{clip-path:circle(0% at 50% 50%)}}
.cm-rt{position:absolute;left:14px;top:14px;display:none;align-items:center;gap:8px;background:rgba(0,0,0,.5);padding:6px 10px;font-size:16px;font-variant-numeric:tabular-nums}
.cm-rt.on{display:flex}
.cm-rt i,.rp-tdot{width:12px;height:12px;border-radius:50%;background:#e51400;animation:cmBlink 1s infinite;display:block}
@keyframes cmBlink{50%{opacity:.25}}
.cm-err{position:absolute;left:16px;right:16px;top:44%;transform:translateY(-50%);text-align:center;background:rgba(0,0,0,.7);padding:8px;font-size:17px;display:grid;gap:12px;justify-items:center}
.cm-flip{position:absolute;right:12px;top:12px;background:rgba(0,0,0,.45)}
.cm-qr{position:absolute;left:14px;right:14px;bottom:14px;background:rgba(10,10,10,.88);padding:14px;display:grid;gap:10px;font-size:16px;word-break:break-all}
.cm-qr-b{display:flex;gap:10px}
.cm-car{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding:10px 20px 4px;scrollbar-width:none}
.cm-car::-webkit-scrollbar{display:none}
.cm-th{flex:0 0 auto;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center;gap:4px;opacity:.45;transition:opacity .25s,transform .25s;padding:0}
.cm-th.on{opacity:1;transform:scale(1.06)}
.cm-th canvas{width:84px;height:auto;display:block;background:#111;border:2px solid transparent}
.cm-th.on canvas{border-color:var(--accent)}
.cm-th span{font-size:13px;white-space:nowrap}
.cm-lbl{text-align:center;font-size:14px;color:var(--sub);letter-spacing:.04em;text-transform:uppercase;padding-top:6px}
.cm-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:8px 26px 18px}
.cm-gal{width:52px;height:52px;justify-self:start;border:2px solid var(--fg);background:#111 center/cover;padding:0}
.cm-shut{position:relative;width:84px;height:84px;border-radius:50%;border:4px solid #fff;background:transparent;padding:0;touch-action:none;justify-self:center;transition:transform .15s}
.cm-shut:active{transform:scale(.94)}
.cm-shut i{position:absolute;inset:9px;border-radius:50%;background:#fff;transition:all .25s}
.cm-shut.rec i{inset:24px;border-radius:10px;background:#e51400}
.cm-shut svg{position:absolute;left:-9px;top:-9px;width:102px;height:102px}
.cm-rbg{fill:none;stroke:rgba(255,255,255,.25);stroke-width:4}
.cm-ring{fill:none;stroke:#e51400;stroke-width:5;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100}
.cm-fly{position:fixed;z-index:70;background:#111 center/cover;border:2px solid #fff;transform-origin:0 0;transition:transform .65s cubic-bezier(.5,0,.2,1),opacity .65s;pointer-events:none}
.cm-gl-top{display:flex;justify-content:space-between;align-items:center;padding:34px 20px 8px}
.cm-gl-strip{flex:1;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;min-height:0}
.cm-gl-strip::-webkit-scrollbar{display:none}
.cm-gl-slide{flex:0 0 100%;scroll-snap-align:center;height:100%;display:grid;grid-template-rows:1fr auto;padding:0 16px 16px;gap:10px;box-sizing:border-box}
.cm-gl-slide img{width:100%;height:100%;object-fit:contain;min-height:0;cursor:pointer}
.cm-gl-name{font-size:14px;color:var(--sub);text-align:center}
.cm-gl-empty{margin:auto;color:var(--sub);font-size:18px}
.rp-rec{display:flex;flex-direction:column;gap:6px;padding:8px 0 0}
.rp-status{font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:var(--sub);text-align:center}
.rp-time{font-size:84px;font-weight:200;text-align:center;line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:-2px}
.rp-cv{width:100%;height:150px;display:block}
.rp-marks{text-align:center;color:var(--sub);font-size:15px;min-height:20px}
.rp-ctl{display:flex;justify-content:space-around;align-items:center;margin:34px 0 18px}
.rp-ctl .round{width:56px;height:56px}
.rp-ctl .round:disabled{opacity:.3}
.rp-big{width:96px;height:96px;border-radius:50%;border:3px solid var(--fg);display:grid;place-items:center;padding:0}
.rp-big i{width:70px;height:70px;border-radius:50%;background:#e51400;transition:all .3s cubic-bezier(.2,.8,.2,1);display:block}
.rp-big{position:relative}
.rp-big::before,.rp-big::after{content:'';position:absolute;inset:-3px;border-radius:50%;border:2px solid #e51400;opacity:0;pointer-events:none;animation:rpHalo 2.8s ease-out infinite}
.rp-big::after{animation-delay:1.4s}
.rp-big.rec::before,.rp-big.rec::after{animation-duration:1.4s;border-color:rgba(229,20,0,.7)}
@keyframes rpHalo{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.9);opacity:0}}
.rp-hint{text-align:center;color:var(--sub);font-size:14px;margin-top:6px}
.rp-big.rec i{border-radius:12px;width:38px;height:38px}
.rp-big.rec{animation:rpPulse 1.4s ease-in-out infinite}
@keyframes rpPulse{0%,100%{box-shadow:0 0 0 0 rgba(229,20,0,.55)}50%{box-shadow:0 0 0 16px rgba(229,20,0,0)}}
.rp-player{padding:6px 0 14px;border-bottom:1px solid var(--line);margin-bottom:8px}
.rp-pn{font-size:22px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:6px}
.rp-pw{width:100%;height:120px;display:block;touch-action:none;cursor:pointer}
.rp-pt{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:15px;font-variant-numeric:tabular-nums;color:var(--sub)}
.rp-pb{display:flex;gap:12px;align-items:center;margin-top:10px}
.rp-pb .round{width:48px;height:48px}
.rp-speed{min-width:56px;min-height:44px;border:2px solid var(--line);font-size:15px;padding:0 8px}
.rp-mini{width:84px;height:36px;display:block;flex:none}
.rp-tile{display:flex;align-items:center;gap:8px;justify-content:center}
`));

// =====================================================================
// LABORATOR
// =====================================================================
const LB = { tools: {}, tool: null, want: 'busola', running: false, raf: 0, last: 0, banner: null, tiles: [] };
const SENSOR_TOOLS = ['busola', 'nivela', 'miscare'];
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SV', 'V', 'NV'];
const CARD_NAME = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-vest', 'vest', 'nord-vest'];

function drawRose(f, hd, ok) {
  const { c, W, H } = f;
  c.clearRect(0, 0, W, H);
  c.globalAlpha = ok ? 1 : .35;
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36;
  c.strokeStyle = '#444'; c.lineWidth = 1;
  c.beginPath(); c.arc(cx, cy, R + 4, 0, 7); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * .62, 0, 7); c.strokeStyle = 'rgba(255,255,255,.12)'; c.stroke();
  c.save(); c.translate(cx, cy); c.rotate(-hd * D2R);
  for (let d = 0; d < 360; d += 2) {
    const major = d % 10 === 0, len = major ? 14 : 6, a = d * D2R;
    c.strokeStyle = major ? '#fff' : '#888'; c.lineWidth = major ? 2 : 1;
    c.beginPath();
    c.moveTo(Math.sin(a) * R, -Math.cos(a) * R);
    c.lineTo(Math.sin(a) * (R - len), -Math.cos(a) * (R - len));
    c.stroke();
  }
  c.restore();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 15) {
    const th = (d - hd) * D2R, r = R - 26;
    const x = cx + Math.sin(th) * r, y = cy - Math.cos(th) * r;
    if (d % 45 === 0) {
      const main = d % 90 === 0;
      c.font = (main ? '600 26px' : '400 16px') + ' system-ui, sans-serif';
      c.fillStyle = d === 0 ? '#ff5c5c' : '#fff';
      c.fillText(CARD[d / 45], x, y);
    } else if (d % 30 === 0) {
      c.font = '300 14px system-ui, sans-serif';
      c.fillStyle = '#aaa';
      c.fillText(String(d), x, y);
    }
  }
  c.fillStyle = ok ? (prefs.accent || '#1ba1e2') : '#666';
  c.beginPath(); c.moveTo(cx, cy - R - 8); c.lineTo(cx - 9, cy - R - 22); c.lineTo(cx + 9, cy - R - 22); c.closePath(); c.fill();
  c.globalAlpha = 1;
}

// ecran prietenos când senzorul lipsește (după 2,5 s fără date)
const LB_NO = { ori: ['compass', 'busola nu are date', 'aparatul ăsta nu are senzor de orientare sau browserul nu îl dă. pe un telefon, mișcă-l în forma cifrei 8 și dă voie la senzori.'],
  inc: ['gauge', 'nivela nu are date', 'senzorul de înclinare nu răspunde. încearcă pe un telefon, cu permisiunea pentru senzori acordată.'],
  mis: ['wave', 'mișcarea nu are date', 'accelerometrul nu răspunde. deschide pe un telefon și permite accesul la senzorii de mișcare.'] };
function lbNo(page, bad, k) {
  if (!bad) { page._t0 = 0; if (page._ov) page.classList.remove('lb-nosens'); return; }
  const now = performance.now();
  if (!page._t0) page._t0 = now;
  if (now - page._t0 < 2500 || page.classList.contains('lb-nosens')) return;
  if (!page._ov) { const [i, t, d] = LB_NO[k]; page._ov = h('div', { class: 'lb-ov' }, emptyState({ icon: P[i] ? i : 'info', color: '#e3a21a', title: t, text: d })); page.append(page._ov); }
  page.classList.add('lb-nosens');
}
function mkBusola() {
  const cv = h('canvas', { class: 'lb-cv' });
  const big = h('div', { class: 'lb-big' }, '—');
  const card = h('div', { class: 'lb-card' }, 'se caută nordul…');
  const page = h('div', { class: 'lb-page' }, cv, h('div', { class: 'lb-ro' }, big, card));
  let sm = null;
  return {
    page,
    enter() { snSet('ori', true); },
    draw(dt) {
      const t = headFresh() ? SN.head : null;
      if (t != null) {
        if (sm == null) sm = t;
        else { const d = ((t - sm + 540) % 360) - 180; sm = (sm + d * (1 - Math.exp(-dt * 7)) + 360) % 360; }
      }
      drawRose(fit(cv), sm ?? 0, sm != null);
      lbNo(page, sm == null, 'ori');
      if (sm == null) { setText(big, '—'); setText(card, 'senzorul de busolă nu răspunde'); return; }
      const i = Math.round(sm / 45) % 8;
      setText(big, (Math.round(sm) % 360) + '°');
      setText(card, `${CARD[i]} — ${CARD_NAME[i]}`);
    },
  };
}

function mkNivela() {
  const cv = h('canvas', { class: 'lb-cv' });
  const big = h('div', { class: 'lb-big' }, '—');
  const card = h('div', { class: 'lb-card' }, 'pune telefonul pe o suprafață');
  const bL = h('b', {}, '—'), bF = h('b', {}, '—');
  const page = h('div', { class: 'lb-page' }, cv, h('div', { class: 'lb-ro' }, big, card,
    h('div', { class: 'lb-row' }, h('div', {}, bL, 'lateral'), h('div', {}, bF, 'față–spate'))));
  let bx = 0, by = 0, vx = 0, vy = 0, was = false;
  return {
    page,
    enter() { snSet('ori', true); },
    draw(dt) {
      const fresh = betaFresh();
      const b = fresh ? SN.beta : 0, g = fresh ? (SN.gamma || 0) : 0;
      const tx = clamp(-g / 20, -1, 1), ty = clamp(-b / 20, -1, 1);
      const k = 60, damp = 9;
      vx += (k * (tx - bx) - damp * vx) * dt; vy += (k * (ty - by) - damp * vy) * dt;
      bx += vx * dt; by += vy * dt;
      const r = Math.hypot(bx, by);
      if (r > .92) { bx *= .92 / r; by *= .92 / r; vx *= .5; vy *= .5; }
      const ok = fresh && Math.abs(b) <= .5 && Math.abs(g) <= .5;
      if (ok && !was) { sfxOn('tap'); vibrate([18, 20, 40]); }
      was = ok;
      lbNo(page, !fresh, 'inc');
      setText(big, fresh ? Math.hypot(b, g).toFixed(1) + '°' : '—');
      setText(card, ok ? 'la nivel' : fresh ? 'înclină până la centru' : 'senzorul de înclinare nu răspunde');
      setText(bL, fresh ? g.toFixed(1) + '°' : '—');
      setText(bF, fresh ? b.toFixed(1) + '°' : '—');
      const { c, W, H } = fit(cv);
      c.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) * .42;
      c.fillStyle = '#0d0d0d'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
      c.strokeStyle = '#555'; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
      c.strokeStyle = '#444';
      for (const rr of [.25, .5, .75]) { c.beginPath(); c.arc(cx, cy, R * rr, 0, 7); c.stroke(); }
      c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.strokeStyle = ok ? '#7ad37a' : (prefs.accent || '#1ba1e2'); c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, R * .16, 0, 7); c.stroke();
      const bxp = cx + bx * R, byp = cy + by * R, br = R * .2;
      const gr = c.createRadialGradient(bxp - br * .35, byp - br * .35, br * .1, bxp, byp, br);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(200,230,255,.55)'); gr.addColorStop(1, 'rgba(120,170,220,.35)');
      c.fillStyle = gr; c.beginPath(); c.arc(bxp, byp, br, 0, 7); c.fill();
    },
  };
}

function mkMiscare() {
  const N = 220, hx = new Float32Array(N), hy = new Float32Array(N), hz = new Float32Array(N);
  let hi = 0;
  const M = 200, mg = new Float32Array(M);
  let mi = 0, lp = 0, q0 = 0, q1 = 0, q2 = 0, steps = 0, shakes = 0, lastStep = 0, lastShake = 0;
  const gcv = h('canvas', { class: 'lb-cv' }), scv = h('canvas', { class: 'lb-cv lb-cv-q' });
  const bSteps = h('b', {}, '0'), bShakes = h('b', {}, '0');
  const status = h('div', { class: 'lb-card' }, 'mișcă telefonul');
  const reset = h('button', { class: 'btn', onclick: () => { steps = 0; shakes = 0; } }, 'resetează');
  const page = h('div', { class: 'lb-page' },
    h('div', { class: 'lb-lbl' }, 'accelerație (m/s²)'), gcv,
    h('div', { class: 'lb-lbl' }, 'seismograf'), scv,
    h('div', { class: 'lb-ro' },
      h('div', { class: 'lb-row' }, h('div', {}, bSteps, 'pași'), h('div', {}, bShakes, 'scuturături')),
      status, reset));
  return {
    page,
    enter() { snSet('ori', true); snSet('mot', true); },
    leave() { snSet('mot', false); },
    draw(dt, now) {
      const a = accFresh() ? SN.acc : { x: 0, y: 0, z: 0 };
      hx[hi] = a.x; hy[hi] = a.y; hz[hi] = a.z; hi = (hi + 1) % N;
      const m = Math.hypot(a.x, a.y, a.z);
      mg[mi] = m; mi = (mi + 1) % M;
      lp = lp * .6 + m * .4;
      q0 = q1; q1 = q2; q2 = lp;
      if (q1 > q0 && q1 >= q2 && q1 > 1.1 && now - lastStep > 300) { steps++; lastStep = now; }
      if (m > 9 && now - lastShake > 900) {
        shakes++; lastShake = now; vibrate(12);
        anim.shake(gcv);
      }
      lbNo(page, !accFresh(), 'mis');
      if (now - lastShake < 1200) setText(status, m > 18 ? 'scuturătură puternică!' : 'scuturătură ușoară!');
      else setText(status, accFresh() ? 'mișcă telefonul' : 'senzorul de mișcare nu răspunde');
      setText(bSteps, String(steps)); setText(bShakes, String(shakes));
      let f = fit(gcv), c = f.c, W = f.W, H = f.H;
      c.clearRect(0, 0, W, H);
      const sc = H / 2 / 15;
      c.strokeStyle = '#333'; c.lineWidth = 1;
      for (const v of [-10, 0, 10]) { c.beginPath(); c.moveTo(0, H / 2 - v * sc); c.lineTo(W, H / 2 - v * sc); c.stroke(); }
      for (const [arr, col] of [[hx, '#ff6b6b'], [hy, '#7ad37a'], [hz, '#5bc0ff']]) {
        c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
        for (let j = 0; j < N; j++) {
          const v = arr[(hi + j) % N], x = j / (N - 1) * W, y = H / 2 - clamp(v, -15, 15) * sc;
          if (j) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.stroke();
      }
      c.font = '13px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillStyle = '#ff6b6b'; c.fillText('x', 6, 4); c.fillStyle = '#7ad37a'; c.fillText('y', 22, 4); c.fillStyle = '#5bc0ff'; c.fillText('z', 38, 4);
      f = fit(scv); c = f.c; W = f.W; H = f.H;
      c.clearRect(0, 0, W, H);
      const sy = H / 20;
      c.strokeStyle = '#c33'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, H - 9 * sy); c.lineTo(W, H - 9 * sy); c.stroke(); c.setLineDash([]);
      c.strokeStyle = prefs.accent || '#1ba1e2'; c.lineWidth = 2; c.beginPath();
      for (let j = 0; j < M; j++) {
        const v = mg[(mi + j) % M], x = j / (M - 1) * W, y = H - clamp(v, 0, 20) * sy;
        if (j) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.stroke();
    },
  };
}

function mkSunet() {
  const dial = h('canvas', { class: 'lb-cv' });
  const hist = h('canvas', { class: 'lb-cv lb-cv-q' });
  const bDb = h('span', {}, '—');
  const card = h('div', { class: 'lb-card' }, 'pornesc microfonul…');
  const err = h('div', { class: 'sn-err', hidden: true });
  const page = h('div', { class: 'lb-page' }, dial,
    h('div', { class: 'lb-ro' }, h('div', { class: 'lb-big' }, bDb, h('small', {}, 'dB')), card),
    h('div', { class: 'lb-lbl' }, 'frecvențe'), hist, err);
  let db = 30, ang = -65, av = 0, buf = null, freq = null;
  const bars = new Float32Array(32);
  const go = () => micStart(err, go);
  return {
    page,
    enter() { return go(); },
    leave() { MIC.down(); },
    draw(dt) {
      const an = MIC.an;
      if (an) {
        if (!buf) { buf = new Float32Array(an.fftSize); freq = new Uint8Array(an.frequencyBinCount); }
        an.getFloatTimeDomainData(buf);
        let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
        const rms = Math.sqrt(s / buf.length);
        const target = clamp(20 * Math.log10(rms + 1e-9) + 94, 20, 120);
        db += (target - db) * (1 - Math.exp(-dt * 5));
        an.getByteFrequencyData(freq);
        for (let i = 0; i < 32; i++) {
          const idx = Math.min(1023, Math.floor(Math.pow(2, i * 10 / 32)));
          const v = freq[idx] / 255;
          bars[i] = v > bars[i] ? v : bars[i] * Math.exp(-dt * 4);
        }
      }
      const tgt = clamp((db - 30) / 80 * 130 - 65, -65, 65);
      av += ((tgt - ang) * 140 - av * 15) * dt; ang += av * dt;
      setText(bDb, String(Math.round(db)));
      setText(card, db < 50 ? 'liniște' : db < 68 ? 'conversație' : db < 88 ? 'stradă aglomerată' : 'concert');
      let f = fit(dial), c = f.c, W = f.W, H = f.H;
      c.clearRect(0, 0, W, H);
      const px = W / 2, py = H - 12, R = Math.min(W * .46, H * .8);
      const arcA = d => d * D2R - Math.PI / 2;
      const dbDeg = v => clamp((v - 30) / 80 * 130 - 65, -65, 65);
      c.lineWidth = 10;
      c.strokeStyle = '#7ad37a'; c.beginPath(); c.arc(px, py, R, arcA(dbDeg(30)), arcA(dbDeg(50))); c.stroke();
      c.strokeStyle = '#e3c800'; c.beginPath(); c.arc(px, py, R, arcA(dbDeg(50)), arcA(dbDeg(88))); c.stroke();
      c.strokeStyle = '#e51400'; c.beginPath(); c.arc(px, py, R, arcA(dbDeg(88)), arcA(dbDeg(110))); c.stroke();
      c.lineWidth = 1.5; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '13px system-ui, sans-serif';
      for (let v = 30; v <= 110; v += 10) {
        const th = dbDeg(v) * D2R;
        c.strokeStyle = '#ddd';
        c.beginPath(); c.moveTo(px + Math.sin(th) * (R - 16), py - Math.cos(th) * (R - 16)); c.lineTo(px + Math.sin(th) * (R + 2), py - Math.cos(th) * (R + 2)); c.stroke();
        if (v % 20 === 10 || v === 30 || v === 110) {
          c.fillStyle = '#aaa'; c.fillText(String(v), px + Math.sin(th) * (R - 30), py - Math.cos(th) * (R - 30));
        }
      }
      const na = ang * D2R;
      c.strokeStyle = prefs.accent || '#1ba1e2'; c.lineWidth = 3; c.beginPath();
      c.moveTo(px, py); c.lineTo(px + Math.sin(na) * (R - 6), py - Math.cos(na) * (R - 6)); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
      f = fit(hist); c = f.c; W = f.W; H = f.H;
      c.clearRect(0, 0, W, H);
      const bw = W / 32;
      c.fillStyle = prefs.accent || '#1ba1e2';
      for (let i = 0; i < 32; i++) {
        const bh = Math.max(2, bars[i] * H);
        c.fillRect(i * bw + 1, H - bh, bw - 3, bh);
      }
    },
  };
}

const GUITAR = [
  { k: 'E', n: 'E2', f: 82.41, ro: 'Mi' }, { k: 'A', n: 'A2', f: 110, ro: 'La' },
  { k: 'D', n: 'D3', f: 146.83, ro: 'Re' }, { k: 'G', n: 'G3', f: 196, ro: 'Sol' },
  { k: 'B', n: 'B3', f: 246.94, ro: 'Si' }, { k: 'E', n: 'E4', f: 329.63, ro: 'Mi' },
];
const NOTE_RO = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const NOTE_EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

// autocorelație normalizată: întoarce frecvența (Hz) sau -1
function detectPitch(b, sr) {
  const n = b.length;
  let e = 0; for (let i = 0; i < n; i++) e += b[i] * b[i];
  if (Math.sqrt(e / n) < .012) return -1;
  const minL = Math.floor(sr / 1000), maxL = Math.min(Math.floor(sr / 60), n - 2);
  const v = new Float64Array(maxL + 2);
  for (let l = minL - 1; l <= maxL + 1; l++) {
    let s = 0;
    for (let i = 0; i + l < n; i++) s += b[i] * b[i + l];
    v[l] = s * n / (n - l) / e;
  }
  let mx = -1;
  for (let l = minL; l <= maxL; l++) if (v[l] > mx) mx = v[l];
  if (mx < .5) return -1;
  for (let l = minL + 1; l < maxL; l++) {
    if (v[l] >= .9 * mx && v[l] > v[l - 1] && v[l] >= v[l + 1]) {
      const a = v[l - 1], c = v[l], d = v[l + 1];
      const off = .5 * (a - d) / ((a - 2 * c + d) || 1e-9);
      return sr / (l + off);
    }
  }
  return -1;
}

function mkAcordor() {
  let mode = 'liber', fq = 0, seen = 0, lastRun = 0, buf = null, ang = 0, av = 0;
  const bigN = h('span', {}, '—'), bigS = h('small', {}, '');
  const bHz = h('b', {}, '—'), bC = h('b', {}, '—');
  const card = h('div', { class: 'lb-card' }, 'cântă o notă sau o coardă');
  const dial = h('canvas', { class: 'lb-cv' });
  const bLiber = h('button', { class: 'on' }, 'liber');
  const bChit = h('button', {}, 'chitară');
  const strs = GUITAR.map(g => h('span', {}, g.k));
  const strRow = h('div', { class: 'lb-strings', hidden: true }, strs);
  const setMode = m => {
    mode = m;
    bLiber.classList.toggle('on', m === 'liber'); bChit.classList.toggle('on', m === 'chitara');
    strRow.hidden = m !== 'chitara';
  };
  bLiber.onclick = () => setMode('liber');
  bChit.onclick = () => setMode('chitara');
  const err = h('div', { class: 'sn-err', hidden: true });
  const page = h('div', { class: 'lb-page' },
    h('div', { class: 'lb-modes' }, bLiber, bChit), dial,
    h('div', { class: 'lb-ro' }, h('div', { class: 'lb-big' }, bigN, bigS), card,
      h('div', { class: 'lb-row' }, h('div', {}, bHz, 'frecvență (Hz)'), h('div', {}, bC, 'cenți')), strRow),
    err);
  const go = () => micStart(err, go);
  return {
    page,
    enter() { return go(); },
    leave() { MIC.down(); fq = 0; },
    draw(dt, now) {
      const an = MIC.an;
      if (an) {
        if (!buf) buf = new Float32Array(an.fftSize);
        if (now - lastRun > 70) {
          lastRun = now;
          an.getFloatTimeDomainData(buf);
          const f = detectPitch(buf, MIC.ctx.sampleRate);
          if (f > 0) { fq = f; seen = now; }
        }
      }
      const ok = !!an && fq > 0 && now - seen < 1000;
      let name = '—', small = '', cents = 0, si = -1;
      if (ok) {
        const midi = 69 + 12 * Math.log2(fq / 440);
        if (mode === 'chitara') {
          let best = 1e9;
          GUITAR.forEach((g, i) => { const d = Math.abs(Math.log2(fq / g.f)); if (d < best) { best = d; si = i; } });
          const g = GUITAR[si];
          cents = (midi - (69 + 12 * Math.log2(g.f / 440))) * 100;
          name = g.ro; small = g.n;
        } else {
          const n = Math.round(midi), pc = ((n % 12) + 12) % 12;
          cents = (midi - n) * 100;
          name = NOTE_RO[pc]; small = NOTE_EN[pc] + (Math.floor(n / 12) - 1);
        }
      }
      strs.forEach((s, i) => s.classList.toggle('on', ok && i === si));

      const target = ok ? clamp(cents, -50, 50) * 1.3 : 0;
      av += ((target - ang) * 140 - av * 15) * dt; ang += av * dt;
      setText(bigN, name);
      setText(bigS, small);
      setText(bHz, ok ? fq.toFixed(1) : '—');
      setText(bC, ok ? (cents > 0 ? '+' : '') + Math.round(cents) : '—');
      const a = Math.abs(cents);
      setText(card, !ok ? 'cântă o notă sau o coardă' : a < 5 ? 'acordat' : cents > 0 ? 'prea sus, coboară' : 'prea jos, urcă');
      const f = fit(dial), c = f.c, W = f.W, H = f.H;
      c.clearRect(0, 0, W, H);
      const px = W / 2, py = H - 12, R = Math.min(W * .46, H * .8);
      const arcA = d => d * D2R - Math.PI / 2;
      c.lineWidth = 10;
      c.strokeStyle = '#333'; c.beginPath(); c.arc(px, py, R, arcA(-65), arcA(65)); c.stroke();
      c.strokeStyle = '#7ad37a'; c.beginPath(); c.arc(px, py, R, arcA(-6.5), arcA(6.5)); c.stroke();
      c.lineWidth = 1.5; c.strokeStyle = '#ddd';
      for (let k = -50; k <= 50; k += 10) {
        const th = k * 1.3 * D2R;
        c.beginPath(); c.moveTo(px + Math.sin(th) * (R - 14), py - Math.cos(th) * (R - 14)); c.lineTo(px + Math.sin(th) * R, py - Math.cos(th) * R); c.stroke();
      }
      c.fillStyle = '#aaa'; c.font = '13px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('-50', px - R * .85, py - 22); c.fillText('+50', px + R * .85, py - 22); c.fillText('0', px, py - R - 12);
      const na = ang * D2R;
      c.strokeStyle = ok && a < 5 ? '#7ad37a' : (prefs.accent || '#1ba1e2'); c.lineWidth = 3;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.sin(na) * (R - 4), py - Math.cos(na) * (R - 4)); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
    },
  };
}

function labGo(name) {
  LB.want = name;
  if (!LB.running || LB.tool === name) return;
  labLeave();
  LB.tool = name;
  LB.tools[name].enter?.();
  labPerm();
  labKick();
}
function labLeave() {
  LB.tools[LB.tool]?.leave?.();
  LB.tool = null;
}
function labPerm() {
  const need = needPerm() && SN.grant !== true && SENSOR_TOOLS.includes(LB.tool);
  if (LB.banner) LB.banner.hidden = !need;
}
function labLoop(ts) {
  LB.raf = 0;
  if (!LB.running) return;
  const t = LB.tools[LB.tool];
  if (t) {
    const dt = Math.min(.05, (ts - (LB.last || ts)) / 1000);
    LB.last = ts;
    t.draw(dt, ts);
  }
  LB.raf = requestAnimationFrame(labLoop);
}
function labKick() { if (LB.running && !LB.raf) LB.raf = requestAnimationFrame(labLoop); }

function labBuild(el) {
  LB.tools = { busola: mkBusola(), nivela: mkNivela(), miscare: mkMiscare(), sunet: mkSunet(), acordor: mkAcordor() };
  LB.banner = h('div', { class: 'lb-perm', hidden: true },
    h('span', {}, 'Senzorii cer o permisiune. Atinge ca să-i activezi.'),
    h('button', { class: 'btn acc', onclick: () => snPerm().then(ok => {
      labPerm();
      toast(ok ? 'senzorii sunt activi' : 'senzorii nu au fost permiși');
    }) }, 'activează'));
  const pv = pivot('Laborator', [
    { title: 'busolă', el: LB.tools.busola.page, onShow: () => labGo('busola') },
    { title: 'nivelă', el: LB.tools.nivela.page, onShow: () => labGo('nivela') },
    { title: 'mișcare', el: LB.tools.miscare.page, onShow: () => labGo('miscare') },
    { title: 'sunet', el: LB.tools.sunet.page, onShow: () => labGo('sunet') },
    { title: 'acordor', el: LB.tools.acordor.page, onShow: () => labGo('acordor') },
  ]);
  el.append(LB.banner, pv);
}
function labShow() {
  LB.running = true;
  snSet('ori', true);
  labGo(LB.want);
  labPerm();
  labKick();
}
function labHide() {
  LB.running = false;
  labLeave();
  cancelAnimationFrame(LB.raf);
  LB.raf = 0;
}

// Placa: busolă vie + butoane către uneltele laboratorului
document.head.append(h('style', {}, `
.cm-cd{position:absolute;inset:0;display:grid;place-items:center;font-size:120px;font-weight:200;color:#fff;pointer-events:none;text-shadow:0 2px 12px #000}
.cm-cd[hidden]{display:none}
.cm-tm{font-size:18px}
.tile .rp-wb,.tile .cm-wb,.tile .lb-wb{border:0;background:rgba(255,255,255,.2);color:#fff;font:inherit;font-size:13px;transition:transform .12s;touch-action:manipulation;display:grid;place-items:center}
.tile .rp-wb:active,.tile .cm-wb:active,.tile .lb-wb:active{transform:scale(.9)}
.tile .rp-wb{width:44px;height:44px;border-radius:50%}
.tile .rp-wrec i{display:block;width:20px;height:20px;border-radius:50%;background:#ff3b30}
.rp-wrow{display:flex;gap:8px;position:absolute;left:12px;bottom:26px}
.tile .cm-wb{position:absolute;right:8px;bottom:26px;width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.5);z-index:3}
.tile .cm-wb svg{width:22px;height:22px}
.lb-wrow{display:flex;gap:6px;position:absolute;left:12px;right:12px;bottom:26px}
.tile .lb-wb{flex:1 1 0;min-width:0;height:40px;padding:0 4px}
`));
const LB_DIR = ['N', 'NE', 'E', 'SE', 'S', 'SV', 'V', 'NV'];
setInterval(() => {
  LB.tiles = LB.tiles.filter(t => t.front.isConnected);
  if (document.hidden) return;
  const fresh = headFresh();
  for (const t of LB.tiles) {
    if (!t.comp) continue;
    if (fresh) {
      t.comp.style.transform = `rotate(${-SN.head}deg)`;
      t.txt.textContent = LB_DIR[Math.round(SN.head / 45) % 8] + ' · ' + Math.round(SN.head) + '°';
    } else if (t.txt.textContent[0] !== '·') t.txt.textContent = '· fără busolă';
  }
}, 400);

async function labLive(L) {
  const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = '';
  L.hasBack = false;
  if (L.size === 's') return;
  snSet('ori', true);
  if (!LB.tiles.some(t => t.front === L.front)) {
    const comp = h('div', { class: 'lb-tc', html: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/><path d="M20 3L24 20L20 17L16 20Z" fill="#e51400"/><path d="M20 37L24 20L20 23L16 20Z" fill="currentColor" opacity=".6"/></svg>', style: { width: '52px', height: '52px', flex: 'none', color: '#fff' } });
    const txt = h('div', { class: 'mid', style: { fontSize: '22px' } }, '· fără busolă');
    const go = (tool, lbl) => h('button', { class: 'w-btn lb-wb', onclick: e => { e.stopPropagation(); vibrate(8); if (needPerm() && SN.grant !== true) snPerm(); openApp('laborator', { tool }); } }, lbl);
    L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0';
    L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, comp, h('div', { style: { textAlign: 'left' } }, h('div', { class: 'small' }, 'laborator'), txt)),
      h('div', { class: 'lb-wrow' }, go('busola', 'busolă'), go('nivela', 'nivelă'), L.size === 'w' ? go('sunet', 'sunet') : ''));
    LB.tiles.push({ front: L.front, comp, txt });
  }
}

// =====================================================================
// CAMERĂ
// =====================================================================
const CM = { gen: 0, running: false, on: false, facing: 'environment', flip: 0, sel: 0, frame: 0, stream: null, gl: null, c2: null, inited: false, raf: 0, photos: [], holding: false, pressT: 0, rec: null, chunks: [], recAudio: null, recMime: '', recTimer: 0, recT0: 0, qrDet: null, qrAt: 0, qrBusy: false, qrLast: '' };
const CM_FX = [['normal', 0], ['alb-negru', 1], ['sepia', 2], ['termic', 3], ['schiță', 4], ['pixel', 5], ['neon', 6], ['caleidoscop', 7], ['glitch', 8], ['oglindă', 9]];

const CM_VS = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }';
const CM_FS = `precision mediump float;
uniform sampler2D tex; uniform vec2 res; uniform float t; uniform float flip; uniform int mode;
varying vec2 uv;
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
vec3 S(vec2 q){ return texture2D(tex, clamp(q, 0.0, 1.0)).rgb; }
vec3 heat(float l){
  vec3 a=vec3(0.,0.,.35), b=vec3(0.,.9,1.), c=vec3(1.,1.,0.), d=vec3(1.,.1,0.);
  if (l < .33) return mix(a, b, l/.33);
  if (l < .66) return mix(b, c, (l-.33)/.33);
  return mix(c, d, clamp((l-.66)/.34, 0.0, 1.0));
}
vec2 sob(vec2 q){
  vec2 o = 1.0/res;
  float tl=lum(S(q+vec2(-o.x,o.y))), tc=lum(S(q+vec2(0.,o.y))), tr=lum(S(q+vec2(o.x,o.y)));
  float ml=lum(S(q+vec2(-o.x,0.))), mr=lum(S(q+vec2(o.x,0.)));
  float bl=lum(S(q+vec2(-o.x,-o.y))), bc=lum(S(q+vec2(0.,-o.y))), br=lum(S(q+vec2(o.x,-o.y)));
  return vec2((tr+2.*mr+br)-(tl+2.*ml+bl), (tl+2.*tc+tr)-(bl+2.*bc+br));
}
void main(){
  vec2 p = vec2(flip > .5 ? 1.0 - uv.x : uv.x, uv.y);
  vec3 c = S(p);
  if (mode == 1) { c = vec3(lum(c)); }
  else if (mode == 2) { c = vec3(dot(c,vec3(.393,.769,.189)), dot(c,vec3(.349,.686,.168)), dot(c,vec3(.272,.534,.131))); }
  else if (mode == 3) { c = heat(lum(c)); }
  else if (mode == 4) { float e = length(sob(p)); c = vec3(1.0 - smoothstep(.08, .5, e)); }
  else if (mode == 5) { vec2 g = vec2(56.0, 56.0*res.y/res.x); c = S((floor(p*g)+.5)/g); }
  else if (mode == 6) { vec2 s = sob(p); float e = length(s); float a = atan(s.y, s.x); c = (.5+.5*cos(vec3(0.,2.094,4.189)+a)) * smoothstep(.5, 2.0, e); }
  else if (mode == 7) { vec2 q = p - .5; float r = length(q)*.8; float a = atan(q.y, q.x) + t*.25; float sl = 6.2831853/6.0; a = mod(a, sl); a = abs(a - sl*.5); c = S(vec2(.5,.5) + r*vec2(cos(a), sin(a))); }
  else if (mode == 8) { float row = floor(p.y*28.0); float tm = floor(t*10.0); float h1 = fract(sin(dot(vec2(row,tm),vec2(12.9898,78.233)))*43758.5453); float off = step(.82,h1) * (h1-.5) * .12; float sh = .006; c = vec3(S(p+vec2(off+sh,0.)).r, S(p+vec2(off,0.)).g, S(p+vec2(off-sh,0.)).b); }
  else if (mode == 9) { if (p.x > .5) c = S(vec2(1.0 - p.x, p.y)); }
  gl_FragColor = vec4(c, 1.0);
}`;

function glInit(cv) {
  const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, CM_VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, CM_FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    return {
      gl, tex,
      uRes: gl.getUniformLocation(prog, 'res'), uT: gl.getUniformLocation(prog, 't'),
      uFlip: gl.getUniformLocation(prog, 'flip'), uMode: gl.getUniformLocation(prog, 'mode'),
    };
  } catch { return null; }
}
function glDraw(g, w, hgt, mode, flip, ts) {
  const gl = g.gl;
  gl.viewport(0, 0, w, hgt);
  gl.uniform2f(g.uRes, w, hgt);
  gl.uniform1f(g.uT, ts / 1000);
  gl.uniform1f(g.uFlip, flip);
  gl.uniform1i(g.uMode, mode);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function glThumbs(ts) {
  const g = CM.gl, H = CM.cv.height;
  for (const t of CM.thumbs) {
    const tw = t.cv.width, th = t.cv.height;
    glDraw(g, tw, th, t.f.mode, CM.flip, ts);
    t.c.drawImage(CM.cv, 0, H - th, tw, th, 0, 0, tw, th);
  }
}

// Randare de rezervă pe CPU (fără WebGL)
function heatRGB(l) {
  const A = [0, 0, .35], B = [0, .9, 1], C = [1, 1, 0], D = [1, .1, 0];
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  return l < .33 ? mix(A, B, l / .33) : l < .66 ? mix(B, C, (l - .33) / .33) : mix(C, D, clamp((l - .66) / .34, 0, 1));
}
function cpuRender(vid, mode, flip, w, dst, ts) {
  const vw = vid.videoWidth, vh = vid.videoHeight;
  const hgt = Math.max(1, Math.round(w * vh / vw));
  const src = cpuRender.src || (cpuRender.src = document.createElement('canvas'));
  src.width = w; src.height = hgt;
  const sc = src.getContext('2d', { willReadFrequently: true });
  sc.save(); if (flip) { sc.translate(w, 0); sc.scale(-1, 1); }
  sc.drawImage(vid, 0, 0, w, hgt); sc.restore();
  const s = sc.getImageData(0, 0, w, hgt).data, n = w * hgt;
  const L = new Float32Array(n);
  for (let j = 0; j < n; j++) L[j] = (.299 * s[j * 4] + .587 * s[j * 4 + 1] + .114 * s[j * 4 + 2]) / 255;
  const at = (x, y) => L[clamp(y, 0, hgt - 1) * w + clamp(x, 0, w - 1)];
  const out = sc.createImageData(w, hgt), d = out.data;
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x, i = j * 4;
    let r = s[i], g = s[i + 1], b = s[i + 2];
    switch (mode) {
      case 1: r = g = b = L[j] * 255; break;
      case 2: r = .393 * s[i] + .769 * s[i + 1] + .189 * s[i + 2]; g = .349 * s[i] + .686 * s[i + 1] + .168 * s[i + 2]; b = .272 * s[i] + .534 * s[i + 1] + .131 * s[i + 2]; break;
      case 3: { const k = heatRGB(L[j]); r = k[0] * 255; g = k[1] * 255; b = k[2] * 255; break; }
      case 4: case 6: {
        const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
        const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
        const e = Math.hypot(gx, gy);
        if (mode === 4) { r = g = b = (1 - smooth(.08, .5, e)) * 255; }
        else {
          const a = Math.atan2(gy, gx), k = smooth(.5, 2, e);
          r = (.5 + .5 * Math.cos(a)) * 255 * k; g = (.5 + .5 * Math.cos(a + 2.094)) * 255 * k; b = (.5 + .5 * Math.cos(a + 4.189)) * 255 * k;
        }
        break;
      }
      case 5: {
        const cs = 4, bx = Math.min(w - 1, Math.floor(x / cs) * cs + 2), by = Math.min(hgt - 1, Math.floor(y / cs) * cs + 2);
        const q = (by * w + bx) * 4; r = s[q]; g = s[q + 1]; b = s[q + 2]; break;
      }
      case 7: {
        const cx = x / w - .5, cy = y / hgt - .5, rr = Math.hypot(cx, cy) * .8, sl = 2 * Math.PI / 6;
        let a = Math.atan2(cy, cx) + ts / 4000;
        a = ((a % sl) + sl) % sl; a = Math.abs(a - sl / 2);
        const sx = clamp(Math.round((.5 + rr * Math.cos(a)) * (w - 1)), 0, w - 1), sy = clamp(Math.round((.5 + rr * Math.sin(a)) * (hgt - 1)), 0, hgt - 1);
        const q = (sy * w + sx) * 4; r = s[q]; g = s[q + 1]; b = s[q + 2]; break;
      }
      case 8: {
        const sn = Math.sin(y * 12.9898 + Math.floor(ts / 100) * 78.233) * 43758.5453, hh = sn - Math.floor(sn);
        const dx = hh > .82 ? Math.round((hh - .5) * .12 * w) : 0;
        const rx = clamp(x + dx + 1, 0, w - 1), gx2 = clamp(x + dx, 0, w - 1), bx2 = clamp(x + dx - 1, 0, w - 1);
        r = s[(y * w + rx) * 4]; g = s[(y * w + gx2) * 4 + 1]; b = s[(y * w + bx2) * 4 + 2]; break;
      }
      case 9: if (x > w / 2) { const q = (y * w + (w - 1 - x)) * 4; r = s[q]; g = s[q + 1]; b = s[q + 2]; } break;
      default: break;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  sc.putImageData(out, 0, 0);
  dst.imageSmoothingEnabled = false;
  dst.drawImage(src, 0, 0, dst.canvas.width, dst.canvas.height);
}

function camBuild(el) {
  CM.video = h('video', { playsinline: '', autoplay: '', style: { position: 'absolute', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' } });
  CM.video.muted = true;
  CM.cv = h('canvas', { class: 'cm-cv' });
  CM.flash = h('div', { class: 'cm-flash' });
  CM.iris = h('div', { class: 'cm-iris' });
  CM.rtText = h('span', {}, '00:00');
  CM.rt = h('div', { class: 'cm-rt' }, h('i'), CM.rtText);
  CM.err = h('div', { class: 'cm-err', hidden: true });
  CM.qrCard = h('div', { class: 'cm-qr', hidden: true });
  const flip = h('button', { class: 'round cm-flip', 'aria-label': 'comută față/spate', onclick: camFlip, html: ic('flip', '') });
  CM.cdEl = h('div', { class: 'cm-cd', hidden: true });
  const stage = h('div', { class: 'cm-stage' }, CM.video, CM.cv, CM.flash, CM.iris, CM.rt, CM.err, CM.qrCard, flip, CM.cdEl);

  const ring = h('div', { html: '<svg viewBox="0 0 100 100"><circle class="cm-rbg" cx="50" cy="50" r="46"/><circle class="cm-ring" cx="50" cy="50" r="46" pathLength="100"/></svg>' });
  CM.ring = ring.querySelector('.cm-ring');
  CM.shut = h('button', { class: 'cm-shut', 'aria-label': 'declanșator' }, ring.firstChild, h('i'));
  CM.shut.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { CM.shut.setPointerCapture(e.pointerId); } catch { /* ignorat */ }
    camDown();
  });
  CM.shut.addEventListener('pointerup', camUp);
  CM.shut.addEventListener('pointercancel', camUp);
  CM.gal = h('button', { class: 'cm-gal', 'aria-label': 'galerie', onclick: camGalOpen });
  CM.lbl = h('div', { class: 'cm-lbl' }, 'normal');
  CM.car = h('div', { class: 'cm-car' });

  CM.filters = CM_FX.map(([name, mode]) => ({ name, mode, qr: false }));
  try { CM.qrDet = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null; } catch { CM.qrDet = null; }
  if (CM.qrDet) CM.filters.push({ name: 'QR', mode: 0, qr: true });
  CM.thumbs = CM.filters.map((f, i) => {
    const tc = h('canvas', { width: 84, height: 112 });
    const b = h('button', { class: 'cm-th', onclick: () => camSel(i) }, tc, h('span', {}, f.name));
    CM.car.append(b);
    return { f, el: b, cv: tc, c: tc.getContext('2d') };
  });
  const tm = h('button', { class: 'round cm-tm', 'aria-label': 'temporizator' }, '');
  const tmTxt = () => { tm.textContent = prefs.cm_timer ? prefs.cm_timer + 's' : '⏱'; tm.style.color = prefs.cm_timer ? 'var(--accent)' : ''; };
  tm.onclick = () => { prefs.cm_timer = prefs.cm_timer === 3 ? 10 : prefs.cm_timer === 10 ? 0 : 3; savePrefs(); tmTxt(); toast(prefs.cm_timer ? 'temporizator: ' + prefs.cm_timer + ' secunde' : 'fără temporizator'); };
  tmTxt();
  const bar = h('div', { class: 'cm-bar' }, CM.gal, CM.shut, h('div', { style: { justifySelf: 'center' } }, tm));
  el.append(stage, CM.lbl, CM.car, bar);
  CM.built = true;
  camSel(0);
}

function camSel(i) {
  CM.sel = i;
  CM.thumbs.forEach((t, k) => t.el.classList.toggle('on', k === i));
  CM.lbl.textContent = CM.filters[i].name;
  CM.thumbs[i].el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  if (!CM.filters[i].qr) CM.qrCard.hidden = true;
}

function camErr(msg, retry) {
  if (!msg) { showErr(CM.err, msg, retry); return; }
  CM.err.replaceChildren(); CM.err.hidden = false;
  CM.err.append(emptyState({ icon: 'camera', color: '#525252', title: /voie/.test(msg) ? 'camera e blocată' : /găsit/.test(msg) ? 'nu există cameră' : 'camera nu pornește', text: msg + (/găsit/.test(msg) ? ' pe un telefon sau cu o webcam conectată funcționează.' : ''), action: retry ? { label: 'încearcă din nou', run: retry } : null }));
}

function camFlip() {
  if (CM.rec) camRecStop();
  CM.facing = CM.facing === 'user' ? 'environment' : 'user';
  camOn();
}

function camStopStream() {
  CM.stream?.getTracks().forEach(t => t.stop());
  CM.stream = null;
  if (CM.video) CM.video.srcObject = null;
}

async function camOn() {
  if (!CM.built) return;
  const my = ++CM.gen;
  camStopStream();
  camErr('');
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    camErr('Camera cere o pagină https (context securizat). Deschide Mozaic prin adresa https.');
    return;
  }
  let s;
  try {
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: CM.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (e) {
    if (my === CM.gen) camErr(e.name === 'NotAllowedError' ? 'Nu ai dat voie la cameră. Permite accesul din setările browserului.'
      : e.name === 'NotFoundError' ? 'Nu am găsit o cameră pe aparatul ăsta.' : 'Camera nu a pornit. Încearcă din nou.', camOn);
    return;
  }
  if (my !== CM.gen) { s.getTracks().forEach(t => t.stop()); return; }
  CM.stream = s; CM.video.srcObject = s;
  CM.flip = CM.facing === 'user' ? 1 : 0;
  await CM.video.play().catch(() => {});
  if (my !== CM.gen) return;
  if (!CM.inited) {
    CM.inited = true;
    CM.gl = glInit(CM.cv);
    if (!CM.gl) CM.c2 = CM.cv.getContext('2d');
  }
  CM.running = true;
  CM.raf = requestAnimationFrame(camLoop);
  camGalRefresh();
}

function camOff() {
  CM.gen++;
  CM.running = false;
  cancelAnimationFrame(CM.raf); CM.raf = 0;
  if (CM.rec) camRecStop();
  camStopStream();
  CM.holding = false; clearTimeout(CM.pressT); CM.pressT = 0;
  if (CM.qrCard) CM.qrCard.hidden = true;
  CM.qrLast = '';
}

function camLoop(ts) {
  CM.raf = 0;
  if (!CM.running) return;
  const v = CM.video;
  if (v.readyState >= 2 && v.videoWidth) {
    const vw = v.videoWidth, vh = v.videoHeight;
    if (CM.cv.width !== vw || CM.cv.height !== vh) {
      CM.cv.width = vw; CM.cv.height = vh;
      const tH = Math.round(84 * vh / vw);
      for (const t of CM.thumbs) { t.cv.width = 84; t.cv.height = tH; }
    }
    CM.frame++;
    const f = CM.filters[CM.sel];
    if (CM.gl) {
      const g = CM.gl, gl = g.gl;
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      glDraw(g, vw, vh, f.mode, CM.flip, ts);
      if (CM.frame % 3 === 0) glThumbs(ts);
    } else if (CM.c2) {
      cpuRender(v, f.mode, CM.flip, Math.min(vw, 240), CM.c2, ts);
      if (CM.frame % 4 === 0) for (const t of CM.thumbs) cpuRender(v, t.f.mode, CM.flip, 84, t.c, ts);
    }
    qrScan(ts);
  }
  CM.raf = requestAnimationFrame(camLoop);
}

function qrScan(ts) {
  const f = CM.filters[CM.sel];
  if (!f.qr || !CM.qrDet || CM.qrBusy || ts - CM.qrAt < 400 || CM.video.readyState < 2) return;
  CM.qrAt = ts; CM.qrBusy = true;
  CM.qrDet.detect(CM.video).then(list => {
    CM.qrBusy = false;
    if (!CM.running || !list.length) return;
    const txt = list[0].rawValue;
    if (txt && txt !== CM.qrLast) { CM.qrLast = txt; camQrShow(txt); }
  }, () => { CM.qrBusy = false; });
}

function camQrShow(txt) {
  const isUrl = /^https?:\/\//i.test(txt);
  CM.qrCard.hidden = false;
  CM.qrCard.replaceChildren(
    h('div', {}, txt),
    h('div', { class: 'cm-qr-b' },
      isUrl ? h('button', { class: 'btn acc', onclick: () => openApp('browser', txt) }, 'deschide în browser') : null,
      h('button', { class: 'btn', onclick: () => { CM.qrCard.hidden = true; } }, 'închide')));
}

function camFx() {
  for (const el of [CM.flash, CM.iris]) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
  shutterSnd();
  vibrate(25);
}
function shutterSnd() {
  if (prefs.sunete === false || !AC) return;
  try {
    CM.actx = CM.actx || new AC();
    const ctx = CM.actx;
    if (ctx.state === 'suspended') ctx.resume();
    const len = Math.floor(ctx.sampleRate * .12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const g = ctx.createGain(); g.gain.value = .6;
    src.connect(hp); hp.connect(g); g.connect(ctx.destination); src.start();
  } catch { /* fără sunet */ }
}

// Temporizator: 0 / 3 / 10 secunde, cu numărătoare pe ecran
function camTimed() {
  if (CM.cdTm) { clearInterval(CM.cdTm); CM.cdTm = 0; CM.cdEl.hidden = true; toast('temporizator anulat'); return; }
  const t = prefs.cm_timer || 0;
  if (!t) return camPhoto();
  let n = t;
  const tick = () => {
    CM.cdEl.hidden = false; CM.cdEl.textContent = n;
    CM.cdEl.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'ease-out' });
    vibrate(8);
    if (n-- <= 0) { clearInterval(CM.cdTm); CM.cdTm = 0; CM.cdEl.hidden = true; camPhoto(); }
  };
  tick(); CM.cdTm = setInterval(tick, 1000);
}
async function camPhoto() {
  if (!CM.running || !CM.cv.width) return;
  camFx();
  const blob = await new Promise(r => CM.cv.toBlob(r, 'image/jpeg', .92));
  if (!blob) { toast('Nu am putut face poza.'); return; }
  const name = `Poză ${stamp()}.jpg`, path = '/Pictures/Mozaic/' + name;
  try {
    await api('/file?path=' + enc(path), { method: 'PUT', body: blob });
  } catch (e) { toast(e.message); return; }
  CM.photos.unshift({ path, name });
  CM.gal.style.backgroundImage = `url("${fileUrl(path)}")`;
  camFly(URL.createObjectURL(blob));
}

function camFly(url) {
  const r0 = CM.shut.getBoundingClientRect(), r1 = CM.gal.getBoundingClientRect();
  const fly = h('div', { class: 'cm-fly', style: { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px', backgroundImage: `url("${url}")` } });
  document.body.append(fly);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fly.style.transform = `translate(${r1.left - r0.left}px, ${r1.top - r0.top}px) scale(${r1.width / r0.width})`;
    fly.style.opacity = '.4';
  }));
  setTimeout(() => { fly.remove(); URL.revokeObjectURL(url); }, 800);
}

function camDown() {
  if (!CM.running) return;
  CM.holding = true;
  clearTimeout(CM.pressT);
  CM.pressT = setTimeout(() => { CM.pressT = 0; camRecStart(); }, 350);
}
function camUp() {
  if (!CM.holding) return;
  CM.holding = false;
  if (CM.pressT) { clearTimeout(CM.pressT); CM.pressT = 0; camTimed(); }
  else if (CM.rec) camRecStop();
}

async function camRecStart() {
  if (CM.rec || !CM.running) return;
  let audio = null;
  try { audio = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* fără sunet */ }
  if (!CM.holding || !CM.running) { audio?.getTracks().forEach(t => t.stop()); return; }
  const tracks = [...CM.cv.captureStream(30).getVideoTracks(), ...(audio ? audio.getAudioTracks() : [])];
  const type = pickType(['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']);
  let rec;
  try { rec = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type } : undefined); }
  catch { audio?.getTracks().forEach(t => t.stop()); toast('Înregistrarea video nu e suportată aici.'); return; }
  CM.chunks = []; CM.recAudio = audio; CM.recMime = rec.mimeType || type || 'video/webm';
  rec.ondataavailable = e => { if (e.data && e.data.size) CM.chunks.push(e.data); };
  rec.onstop = () => camRecSave();
  rec.start(1000);
  CM.rec = rec; CM.recT0 = performance.now();
  vibrate(30);
  CM.shut.classList.add('rec'); CM.rt.classList.add('on');
  CM.recTimer = setInterval(camRecUi, 200);
  camRecUi();
}
function camRecUi() {
  const sec = (performance.now() - CM.recT0) / 1000;
  setText(CM.rtText, mmss(sec));
  CM.ring.style.strokeDashoffset = 100 * (1 - Math.min(1, sec / 60));
  if (sec >= 180) camRecStop();
}
function camRecStop() {
  if (!CM.rec) return;
  const rec = CM.rec;
  CM.rec = null;
  clearInterval(CM.recTimer);
  CM.shut.classList.remove('rec'); CM.rt.classList.remove('on');
  CM.ring.style.strokeDashoffset = 100;
  try { rec.stop(); } catch { camRecSave(); }
}
async function camRecSave() {
  const audio = CM.recAudio; CM.recAudio = null;
  audio?.getTracks().forEach(t => t.stop());
  const chunks = CM.chunks; CM.chunks = [];
  if (!chunks.length) return;
  const mime = CM.recMime || 'video/webm';
  const ext = mime.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  const path = `/Videos/Mozaic/Video ${stamp()}.${ext}`;
  try {
    await api('/file?path=' + enc(path), { method: 'PUT', body: blob });
    toast('videoclip salvat în Videos/Mozaic');
  } catch (e) { toast(e.message); }
}

async function camGalRefresh() {
  try {
    const r = await api('/ls?path=' + enc('/Pictures/Mozaic'));
    CM.photos = r.items.filter(i => !i.dir && /\.(jpe?g|png|webp)$/i.test(i.name))
      .sort((a, b) => b.name.localeCompare(a.name))
      .map(i => ({ path: '/Pictures/Mozaic/' + i.name, name: i.name, size: i.size }));
  } catch { CM.photos = []; }
  if (CM.gal) CM.gal.style.backgroundImage = CM.photos[0] ? `url("${fileUrl(CM.photos[0].path)}")` : '';
}

function camGalOpen() {
  layer((el, close) => {
    const strip = h('div', { class: 'cm-gl-strip' });
    if (!CM.photos.length) strip.append(h('div', { class: 'cm-gl-empty' }, 'Nicio poză încă.'));
    CM.photos.slice(0, 40).forEach(p => strip.append(h('div', { class: 'cm-gl-slide' },
      h('img', { src: fileUrl(p.path), alt: p.name, onclick: () => openFile(p.path, { name: p.name, size: p.size }) }),
      h('div', { class: 'cm-gl-name' }, p.name))));
    el.append(h('div', { class: 'cm-gl-top' }, h('div', { class: 'app-name' }, 'Galerie · glisează'),
      h('button', { class: 'round', 'aria-label': 'închide', onclick: close, html: ic('x', '') })), strip);
  }, 'cm-gl');
}

async function camLive(L) {
  const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = '';
  L.hasBack = false;
  if (L.size === 's') return;
  await camGalRefresh();
  const p = CM.photos[0];
  L.front.style.position = 'relative';
  const shot = h('button', { class: 'w-btn cm-wb', 'aria-label': 'fă o poză', onclick: e => { e.stopPropagation(); vibrate(10); openApp('camera', { poza: true }); }, html: ic('camera', '') });
  const info = h('div', { class: 'small', style: { position: 'absolute', left: '10px', top: '8px', textShadow: '0 1px 4px #000', zIndex: 3 } }, CM.photos.length ? CM.photos.length + (CM.photos.length === 1 ? ' poză' : ' poze') : 'nicio poză încă');
  L.front.replaceChildren(...(p ? [h('div', { class: 'photo', style: { backgroundImage: `url("${fileUrl(p.path)}")` } })] : []), info, shot);
}

// =====================================================================
// REPORTOFON
// =====================================================================
const RP_N = 96;
const AUDIO_RE = /\.(webm|ogg|m4a|mp4|aac|wav|mp3)$/i;
const FLAT = new Array(64).fill(.12);
const RP = {
  dir: '/Music/Înregistrări', on: false, state: 'idle', rec: null, stream: null, ctx: null, dctx: null, an: null, buf: null,
  chunks: [], mime: '', acc: 0, t0: 0, marks: [], levels: [], cols: new Float32Array(RP_N), seq: 0, raf: 0,
  cur: null, audio: null, speed: 1, items: [], rows: new Map(), L: null, loadAt: 0, infoBusy: false, seeking: false,
  tileTime: null, newPath: null,
};
const rpElapsed = () => RP.acc + (RP.state === 'rec' ? performance.now() - RP.t0 : 0);

// bare de forme de undă (vals în 0..1); prog: fracțiune colorată (>1 = tot colorat)
function drawBars(cv, vals, prog, marks, col) {
  const { c, W, H } = fit(cv);
  c.clearRect(0, 0, W, H);
  const n = vals.length, bw = W / n, mid = H / 2, color = col || prefs.accent || '#1ba1e2';
  for (let i = 0; i < n; i++) {
    const hh = Math.max(2, Math.min(1, vals[i]) * H * .92);
    c.fillStyle = (i + .5) / n <= prog ? color : 'rgba(255,255,255,.28)';
    c.fillRect(i * bw + bw * .2, mid - hh / 2, Math.max(1, bw * .6), hh);
  }
  if (marks) for (const m of marks) if (m >= 0 && m <= 1) { c.fillStyle = '#ffd24a'; c.fillRect(m * W - 1, 0, 2, H); }
}
function downPeaks(arr, n) {
  if (!arr.length) return new Array(n).fill(.1);
  const out = [], step = arr.length / n;
  let mx = 0;
  for (let i = 0; i < n; i++) {
    let m = 0;
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    for (let j = a; j < b && j < arr.length; j++) if (arr[j] > m) m = arr[j];
    out.push(m); if (m > mx) mx = m;
  }
  return out.map(v => +(mx ? v / mx : .1).toFixed(3));
}
function rpCache(it) { const c = prefs.rp_cache?.[it.path]; return c && c.s === it.size ? c : null; }
function rpDur() {
  const inf = RP.cur && rpCache(RP.cur);
  if (inf && inf.d) return inf.d;
  const a = RP.audio?.duration;
  return a && isFinite(a) ? a : 0;
}
const rpMarksOf = path => (prefs.rp_marks?.[path] || []).map(m => m.t !== undefined ? m.t : m);

function rpUi() {
  const s = RP.state;
  RP.big.className = 'rp-big' + (s === 'rec' ? ' rec' : '');
  RP.stEl.textContent = { idle: 'gata de înregistrare', busy: 'pornesc microfonul…', rec: 'înregistrez', pause: 'pe pauză', saving: 'salvez…' }[s] || '';
  RP.pauseBtn.disabled = !(s === 'rec' || s === 'pause');
  RP.markBtn.disabled = s !== 'rec';
  RP.pauseBtn.innerHTML = ic(s === 'pause' ? 'play' : 'pause', '');
  RP.big.disabled = s === 'busy' || s === 'saving';
}

async function rpStart() {
  if (RP.state !== 'idle') return;
  RP.state = 'busy'; rpUi();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { RP.state = 'idle'; rpUi(); toast(micErr(e)); return; }
  const type = pickType(['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']);
  let rec;
  try { rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined); }
  catch { stream.getTracks().forEach(t => t.stop()); RP.state = 'idle'; rpUi(); toast('Înregistrarea nu e suportată aici.'); return; }
  RP.stream = stream; RP.rec = rec; RP.mime = rec.mimeType || type || 'audio/webm'; RP.chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) RP.chunks.push(e.data); };
  rec.start(1000);
  try {
    if (!RP.ctx) RP.ctx = new AC();
    if (RP.ctx.state === 'suspended') RP.ctx.resume();
    RP.an = RP.ctx.createAnalyser(); RP.an.fftSize = 512;
    RP.ctx.createMediaStreamSource(stream).connect(RP.an);
  } catch { RP.an = null; }
  RP.cols.fill(0); RP.seq = 0; RP.marks = []; RP.levels = [];
  RP.acc = 0; RP.t0 = performance.now(); RP.state = 'rec';
  vibrate(30);
  rpUi(); rpTileRec();
}
function rpPause() {
  if (RP.state === 'rec') { RP.rec.pause?.(); RP.acc += performance.now() - RP.t0; RP.state = 'pause'; }
  else if (RP.state === 'pause') { RP.rec.resume?.(); RP.t0 = performance.now(); RP.state = 'rec'; }
  rpUi();
}
function rpMark() {
  if (RP.state !== 'rec') return;
  RP.marks.push({ seq: RP.seq, t: rpElapsed() / 1000 });
  vibrate(12); sfxOn('tap');
  RP.markEl.textContent = `${RP.marks.length} ${RP.marks.length === 1 ? 'marcaj' : 'marcaje'}`;
}
function rpStop() {
  if (!RP.rec || !['rec', 'pause'].includes(RP.state)) return;
  if (RP.state === 'rec') RP.acc += performance.now() - RP.t0;
  const rec = RP.rec, stream = RP.stream, dur = RP.acc, chunks = RP.chunks, mime = RP.mime;
  const marks = RP.marks.map(m => +m.t.toFixed(2)), levels = RP.levels.slice();
  RP.rec = null; RP.stream = null; RP.an = null; RP.levels = []; RP.state = 'saving';
  rpUi();
  rec.onstop = () => {
    stream?.getTracks().forEach(t => t.stop());
    rpSave(chunks, mime, dur, marks, levels).finally(() => {
      RP.state = 'idle'; RP.tileTime = null; RP.markEl.textContent = '0 marcaje';
      rpUi();
      if (RP.L) rpLive(RP.L);
    });
  };
  try { rec.stop(); } catch { rec.onstop(); }
}
async function rpSave(chunks, mime, dur, marks, levels) {
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  if (!blob.size) { toast('Nu am primit sunet.'); return; }
  const ext = /mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
  const names = new Set(RP.items.map(i => i.name));
  const base = `Înregistrare ${stamp(false)}`;
  let name = `${base}.${ext}`, k = 2;
  while (names.has(name)) name = `${base} (${k++}).${ext}`;
  const path = RP.dir + '/' + name;
  try { await api('/file?path=' + enc(path), { method: 'PUT', body: blob }); }
  catch (e) { toast(e.message); return; }
  prefs.rp_cache = prefs.rp_cache || {};
  prefs.rp_cache[path] = { s: blob.size, d: dur / 1000, p: downPeaks(levels, 64) };
  prefs.rp_marks = prefs.rp_marks || {};
  if (marks.length) prefs.rp_marks[path] = marks.map(t => ({ t }));
  savePrefs();
  toast('înregistrare salvată');
  RP.newPath = path;
  await rpLoad();
  RP.box?.scrollTo({ left: RP.box.clientWidth, behavior: 'smooth' });
}

function rpTileRec() {
  if (!RP.L || !RP.L.front) return;
  RP.tileTime = h('span', { class: 'big' }, '00:00');
  RP.L.front.replaceChildren(h('div', { class: 'rp-tile' }, h('i', { class: 'rp-tdot' }), RP.tileTime));
}

function rpFrame() {
  RP.raf = 0;
  if (!RP.on) return;
  if (RP.state === 'rec' && RP.an) {
    if (!RP.buf) RP.buf = new Float32Array(RP.an.fftSize);
    RP.an.getFloatTimeDomainData(RP.buf);
    let s = 0; for (let i = 0; i < RP.buf.length; i++) s += RP.buf[i] * RP.buf[i];
    const rms = Math.sqrt(s / RP.buf.length);
    RP.cols[RP.seq % RP_N] = rms; RP.seq++; RP.levels.push(rms);
  }
  const el = rpElapsed();
  setText(RP.tEl, mmss(el / 1000));
  if (RP.tileTime) setText(RP.tileTime, mmss(el / 1000));
  const vals = new Array(RP_N);
  for (let j = 0; j < RP_N; j++) { const a = RP.seq - RP_N + j; vals[j] = a < 0 ? 0 : RP.cols[a % RP_N]; }
  const col = RP.state === 'rec' ? '#e51400' : RP.state === 'pause' ? '#9a9a9a' : null;
  const marks = RP.marks.map(m => (m.seq - RP.seq + RP_N + .5) / RP_N);
  drawBars(RP.cv, vals.map(v => Math.min(1, v * 4)), 2, marks, col);
  if (RP.cur && !RP.player.hidden) rpDrawPlayer();
  RP.raf = requestAnimationFrame(rpFrame);
}

function rpDrawPlayer() {
  const d = rpDur(), cur = RP.audio.currentTime || 0;
  setText(RP.pTime, mmss(cur) + ' / ' + mmss(d));
  const inf = rpCache(RP.cur);
  const marks = rpMarksOf(RP.cur.path).map(t => d ? t / d : -1);
  drawBars(RP.pWave, inf ? inf.p : FLAT, d ? cur / d : 0, marks);
}

function rpLoadSoon() { if (Date.now() - RP.loadAt > 1500) rpLoad(); }
async function rpListItems() {
  const r = await api('/ls?path=' + enc(RP.dir)).catch(() => ({ items: [] }));
  return r.items.filter(i => !i.dir && AUDIO_RE.test(i.name))
    .sort((a, b) => b.mtime - a.mtime)
    .map(i => ({ name: i.name, path: RP.dir + '/' + i.name, size: i.size, mtime: i.mtime }));
}
async function rpLoad() {
  RP.loadAt = Date.now();
  RP.items = await rpListItems();
  rpRender();
  if (RP.newPath) {
    const r = RP.rows.get(RP.newPath);
    if (r) anim.pop(r.row);
    RP.newPath = null;
  }
  rpInfoAll();
}
function rpRender() {
  RP.list.replaceChildren();
  RP.rows = new Map();
  if (!RP.items.length) {
    RP.list.append(emptyState({ icon: 'mic', color: '#a20025', title: 'nicio înregistrare încă', text: 'apasă cercul roșu din prima pagină și vorbește. poți pune marcaje în timpul înregistrării.' }));
    return;
  }
  for (const it of RP.items) {
    const mini = h('canvas', { class: 'rp-mini' });
    const t2 = h('div', { class: 't2' }, '…');
    const row = h('div', { class: 'item rp-it', role: 'button' },
      h('div', { class: 'sq', html: ic('music', '') }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, noExt(it.name)), t2),
      mini,
      h('button', { 'aria-label': 'transcrie', title: 'transcrie în text', html: ic('note', ''), style: { width: '44px', height: '44px', flex: 'none', background: 'none', border: '0', color: 'var(--fg)', opacity: '.8' },
        onclick: e => { e.stopPropagation(); window.mzTranscribe ? window.mzTranscribe(it.path) : toast('modulul Voce nu e încărcat'); } }));
    row.onclick = () => rpOpen(it);
    longPress(row, () => rpMenu(it));
    RP.list.append(row);
    RP.rows.set(it.path, { row, mini, t2 });
    rpUpdRow(it);
  }
  anim.stagger(RP.list);
}
function rpUpdRow(it) {
  const r = RP.rows.get(it.path);
  if (!r) return;
  const inf = rpCache(it);
  setText(r.t2, (inf ? mmss(inf.d) + ' · ' : '') + size(it.size));
  drawBars(r.mini, inf ? inf.p : FLAT, 2, null);
}
async function rpDecode(it) {
  const buf = await (await fetch(fileUrl(it.path))).arrayBuffer();
  RP.dctx = RP.dctx || new AC();
  const ab = await RP.dctx.decodeAudioData(buf);
  const ch = ab.getChannelData(0), W = 4096, levels = [];
  for (let i = 0; i < ch.length; i += W) {
    let m = 0;
    const e = Math.min(ch.length, i + W);
    for (let j = i; j < e; j++) { const v = Math.abs(ch[j]); if (v > m) m = v; }
    levels.push(m);
  }
  return { s: it.size, d: ab.duration, p: downPeaks(levels, 64) };
}
async function rpInfoAll() {
  if (RP.infoBusy) return;
  RP.infoBusy = true;
  try {
    for (const it of [...RP.items]) {
      if (rpCache(it)) continue;
      try {
        const d = await rpDecode(it);
        prefs.rp_cache = prefs.rp_cache || {};
        prefs.rp_cache[it.path] = d;
        savePrefs();
        rpUpdRow(it);
      } catch { /* fișier ilizibil: rămâne fără formă de undă */ }
    }
  } finally { RP.infoBusy = false; }
}

function rpOpen(it) {
  RP.cur = it;
  if (!RP.audio) {
    RP.audio = new Audio();
    RP.audio.preload = 'auto';
    RP.audio.addEventListener('play', rpIcon);
    RP.audio.addEventListener('pause', rpIcon);
    RP.audio.addEventListener('ended', rpIcon);
  }
  RP.audio.src = fileUrl(it.path);
  RP.audio.playbackRate = RP.speed;
  RP.pName.textContent = noExt(it.name);
  const wasHidden = RP.player.hidden;
  RP.player.hidden = false;
  if (wasHidden) anim.pop(RP.player);
  RP.audio.play().catch(() => toast('Nu pot reda fișierul.'));
}
function rpClose() {
  RP.audio?.pause();
  RP.cur = null;
  RP.player.hidden = true;
}
function rpIcon() { RP.pBtn.innerHTML = ic(RP.audio && !RP.audio.paused ? 'pause' : 'play', ''); }
function rpSeek(e) {
  const r = RP.pWave.getBoundingClientRect();
  const f = clamp((e.clientX - r.left) / r.width, 0, 1);
  const d = rpDur();
  if (d > 0 && RP.audio.readyState > 0) RP.audio.currentTime = f * d;
}

function rpMenu(it) {
  sheet(noExt(it.name), [
    { label: 'transcrie (audio → text)', run: () => window.mzTranscribe ? window.mzTranscribe(it.path) : toast('modulul Voce nu e încărcat') },
    { label: 'redenumește', run: () => rpRename(it) },
    { label: 'taie (păstrează un fragment)', run: () => rpTrim(it) },
    { label: 'partajează', run: () => rpShare(it) },
    { label: 'șterge', danger: true, run: () => rpDelete(it) },
  ]);
}
// Taie: păstrează intervalul [de la, până la] și salvează ca fișier nou .wav
async function rpTrim(it) {
  const inf = rpCache(it);
  const tot = inf ? inf.d : 0;
  const a = await ask('păstrează de la secunda' + (tot ? ' (durata: ' + mmss(tot) + ')' : ''), '0');
  if (a == null) return;
  const b = await ask('până la secunda', tot ? String(Math.round(tot)) : '');
  if (b == null) return;
  const t0 = Math.max(0, parseFloat(String(a).replace(',', '.')) || 0), t1 = parseFloat(String(b).replace(',', '.')) || 0;
  if (!(t1 > t0)) { toast('Intervalul nu e valid.'); return; }
  toast('tai fragmentul…');
  try {
    const ab = await (await fetch(fileUrl(it.path))).arrayBuffer();
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
    const buf = await new Promise((ok, no) => { const r = ctx.decodeAudioData(ab, ok, no); if (r && r.then) r.then(ok, no); });
    const sr = buf.sampleRate, i0 = Math.min(buf.length, Math.floor(t0 * sr)), i1 = Math.min(buf.length, Math.floor(t1 * sr));
    if (i1 - i0 < sr / 20) { toast('Fragmentul e prea scurt.'); return; }
    const n = i1 - i0, ch = Math.min(2, buf.numberOfChannels), out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, str) => { for (let k = 0; k < str.length; k++) out.setUint8(o + k, str.charCodeAt(k)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
    w(36, 'data'); out.setUint32(40, n * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    let o = 44;
    for (let k = 0; k < n; k++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i0 + k])); out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2; }
    const to = RP.dir + '/' + noExt(it.name) + ' (tăiat).wav';
    await api('/file?path=' + enc(to), { method: 'PUT', body: new Blob([out], { type: 'audio/wav' }) });
    toast('fragment salvat');
    rpLoad();
  } catch (e) { toast('Nu am putut tăia fișierul: ' + (e.message || 'format necunoscut')); }
}
async function rpRename(it) {
  const v = await ask('Nume nou', noExt(it.name));
  if (!v) return;
  const ext = (it.name.match(/\.[^.]+$/) || [''])[0];
  const to = RP.dir + '/' + v.replace(/[\\/]/g, '-') + ext;
  if (to === it.path) return;
  try {
    await api('/rename', { json: { from: it.path, to } });
    if (RP.cur && RP.cur.path === it.path) rpClose();
    if (prefs.rp_cache?.[it.path]) { prefs.rp_cache[to] = prefs.rp_cache[it.path]; delete prefs.rp_cache[it.path]; }
    if (prefs.rp_marks?.[it.path]) { prefs.rp_marks[to] = prefs.rp_marks[it.path]; delete prefs.rp_marks[it.path]; }
    savePrefs();
    toast('redenumită');
    rpLoad();
  } catch (e) { toast(e.message); }
}
async function rpShare(it) {
  try {
    const blob = await (await fetch(fileUrl(it.path))).blob();
    const file = new File([blob], it.name, { type: blob.type || 'audio/webm' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: noExt(it.name) });
    else toast('Partajarea nu e disponibilă pe aparatul ăsta.');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Nu am putut partaja.'); }
}
async function rpDelete(it) {
  try {
    await api('/delete', { json: { path: it.path } });
    if (RP.cur && RP.cur.path === it.path) rpClose();
    toast('mutată în coș');
    rpLoad();
  } catch (e) { toast(e.message); }
}

async function rpLive(L) {
  RP.L = L;
  if (RP.state === 'rec' || RP.state === 'pause') return;
  const items = await rpListItems().catch(() => []);
  const badge = L.tile.querySelector('.badge');
  if (badge) badge.textContent = items.length ? String(items.length) : '';
  if (L.size === 's') return;
  const last = items[0];
  L.hasBack = false;
  L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0;position:relative';
  const rec = h('button', { class: 'w-btn rp-wb rp-wrec', 'aria-label': 'înregistrează acum', onclick: e => { e.stopPropagation(); vibrate(15); openApp('reportofon', { rec: true }); } }, h('i'));
  const play = last ? h('button', { class: 'w-btn rp-wb', 'aria-label': 'ascultă ultima', onclick: e => {
    e.stopPropagation();
    if (RP.tileAudio && !RP.tileAudio.paused) { RP.tileAudio.pause(); play.innerHTML = ic('play', ''); return; }
    RP.tileAudio = new Audio(fileUrl(last.path));
    RP.tileAudio.onended = () => { play.innerHTML = ic('play', ''); };
    RP.tileAudio.play().then(() => { play.innerHTML = ic('pause', ''); }).catch(() => toast('Nu pot reda fișierul.'));
  }, html: ic('play', '') }) : null;
  const inf = last ? rpCache(last) : null;
  L.front.replaceChildren(
    h('div', { class: 'small' }, items.length === 1 ? '1 înregistrare' : items.length + ' înregistrări'),
    last ? h('div', { class: L.size === 'w' ? 'mid clip' : 'small clip', style: { marginTop: '2px', color: '#fff' } }, noExt(last.name) + (inf ? ' · ' + mmss(inf.d) : '')) : h('div', { class: 'small', style: { color: '#fff' } }, 'nimic încă'),
    h('div', { class: 'rp-wrow' }, rec, play));
}

function rpBuild(el) {
  RP.stEl = h('div', { class: 'rp-status' }, 'gata de înregistrare');
  RP.tEl = h('div', { class: 'rp-time' }, '00:00');
  RP.cv = h('canvas', { class: 'rp-cv' });
  RP.markEl = h('div', { class: 'rp-marks' }, '0 marcaje');
  RP.pauseBtn = h('button', { class: 'round', 'aria-label': 'pauză', onclick: rpPause, html: ic('pause', '') });
  RP.markBtn = h('button', { class: 'round', 'aria-label': 'marcaj', onclick: rpMark, html: ic('mark', '') });
  RP.big = h('button', { class: 'rp-big', 'aria-label': 'înregistrează', onclick: () => (RP.state === 'idle' ? rpStart() : rpStop()) }, h('i'));
  RP.pauseBtn.disabled = true; RP.markBtn.disabled = true;
  const recPage = h('div', { class: 'rp-rec' }, RP.stEl, RP.tEl, RP.cv, RP.markEl,
    h('div', { class: 'rp-ctl' }, RP.pauseBtn, RP.big, RP.markBtn),
    h('div', { class: 'rp-hint' }, 'apasă cercul roșu ca să începi · steagul pune un marcaj'));

  RP.pName = h('div', { class: 'rp-pn' }, '');
  RP.pWave = h('canvas', { class: 'rp-pw' });
  RP.pTime = h('div', { class: 'rp-pt' }, '00:00 / 00:00');
  RP.pBtn = h('button', { class: 'round', 'aria-label': 'redare', onclick: () => { if (!RP.audio || !RP.cur) return; RP.audio.paused ? RP.audio.play() : RP.audio.pause(); } }, '');
  RP.pSpeed = h('button', { class: 'rp-speed', onclick: () => {
    RP.speed = RP.speed === 1 ? 1.5 : RP.speed === 1.5 ? 2 : 1;
    if (RP.audio) RP.audio.playbackRate = RP.speed;
    RP.pSpeed.textContent = String(RP.speed).replace('.', ',') + '×';
  } }, '1×');
  RP.pWave.addEventListener('pointerdown', e => { RP.seeking = true; try { RP.pWave.setPointerCapture(e.pointerId); } catch { /* ignorat */ } rpSeek(e); });
  RP.pWave.addEventListener('pointermove', e => { if (RP.seeking) rpSeek(e); });
  const endSeek = () => { RP.seeking = false; };
  RP.pWave.addEventListener('pointerup', endSeek);
  RP.pWave.addEventListener('pointercancel', endSeek);
  RP.player = h('div', { class: 'rp-player', hidden: true }, RP.pName, RP.pWave, RP.pTime,
    h('div', { class: 'rp-pb' }, RP.pBtn, RP.pSpeed));
  RP.list = h('div', { class: 'rp-list' });
  const listPage = h('div', {}, RP.player, RP.list);

  const pv = pivot('Reportofon', [
    { title: 'înregistrează', el: recPage },
    { title: 'înregistrări', el: listPage, onShow: rpLoadSoon },
  ]);
  RP.box = pv.querySelector('.pv-pages');
  el.append(pv);
  rpUi();
}

// =====================================================================
// Înregistrare aplicații
// =====================================================================
register({
  id: 'laborator', name: 'Laborator', icon: 'flask', color: '#e3a21a',
  build: el => labBuild(el),
  show: (el, st, arg) => {
    if (arg && LB.tools[arg.tool]) {
      LB.want = arg.tool;
      const i = Object.keys(LB.tools).indexOf(arg.tool), box = el.querySelector('.pv-pages');
      if (box && i >= 0) requestAnimationFrame(() => box.scrollTo({ left: i * box.clientWidth }));
    }
    labShow();
  },
  hide: () => labHide(),
  kill: () => labHide(),
  live: labLive,
});
register({
  id: 'camera', name: 'Cameră', icon: 'camera', color: '#525252',
  build: el => camBuild(el),
  show: () => { CM.on = true; camOn(); },
  hide: () => { CM.on = false; clearInterval(CM.cdTm); CM.cdTm = 0; if (CM.cdEl) CM.cdEl.hidden = true; camOff(); },
  kill: () => { CM.on = false; camOff(); },
  live: camLive,
});
register({
  id: 'reportofon', name: 'Reportofon', icon: 'mic', color: '#a20025',
  build: el => rpBuild(el),
  show: (el, st, arg) => {
    RP.on = true;
    if (!RP.raf) RP.raf = requestAnimationFrame(rpFrame);
    rpLoadSoon();
    if (arg && arg.rec && RP.state === 'idle') setTimeout(() => { if (RP.on && RP.state === 'idle') rpStart(); }, 400);
  },
  hide: () => {
    RP.on = false;
    cancelAnimationFrame(RP.raf); RP.raf = 0;
    if (RP.state === 'rec') rpPause();
    RP.audio?.pause();
  },
  kill: () => {
    RP.on = false;
    cancelAnimationFrame(RP.raf); RP.raf = 0;
    if (RP.state === 'rec' || RP.state === 'pause') rpStop();
    RP.audio?.pause();
  },
  live: rpLive,
});

})();
