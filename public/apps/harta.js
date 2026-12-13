'use strict';
// Hartă, Radar avioane, Cutremure — motor de hartă propriu (plăci OpenStreetMap, Web Mercator, fără biblioteci).
// Motorul e expus ca window.HartaMotor și e refolosit de cele trei aplicații din acest fișier.
(() => {
const R = Math.PI / 180;
const TS = 256, MINZ = 2, MAXZ = 18;
const NS = 'http://www.w3.org/2000/svg';
const BUC = [44.4268, 26.1025];
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap1 = v => v - Math.floor(v);
const easeIO = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const llN = (lat, lon) => { const s = Math.sin(clampN(lat, -85, 85) * R); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
const nLL = (x, y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / R, x * 360 - 180];
const hav = (la1, lo1, la2, lo2) => { const a = Math.sin((la2 - la1) * R / 2) ** 2 + Math.cos(la1 * R) * Math.cos(la2 * R) * Math.sin((lo2 - lo1) * R / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(a))); };
const hmKm = m => (m < 10000 ? (m / 1000).toFixed(1) : String(Math.round(m / 1000))).replace('.', ',') + ' km';
const hmDur = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const hmCoord = (la, lo) => la.toFixed(4).replace('.', ',') + ', ' + lo.toFixed(4).replace('.', ',');
const hmAgo = t => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'chiar acum';
  if (m < 60) return 'acum ' + m + ' min';
  const o = Math.round(m / 60);
  if (o < 24) return 'acum ' + o + (o === 1 ? ' oră' : ' ore');
  const z = Math.round(o / 24);
  return 'acum ' + z + (z === 1 ? ' zi' : ' zile');
};
const hmMsg = e => (e && e.message && !/fetch|network|Load failed|Failed/i.test(e.message) ? e.message : 'Verifică conexiunea la internet.');
const hmErr = (e, retry) => h('div', { class: 'hm-err' }, h('div', { class: 'hm-et' }, 'Nu am putut încărca.'), h('div', { class: 'sub' }, hmMsg(e)), h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou'));
const hmDots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
const hmStagger = box => { if (window.anim && window.anim.stagger) window.anim.stagger(box); };
const A = window.anim || { pop() {}, pulse() {}, stagger() {} };
async function hmGet(url) {
  const r = await api('/fetch?url=' + encodeURIComponent(url));
  if (r.status && r.status >= 400) { const e = new Error('sursa a răspuns cu eroarea ' + r.status + '.'); e.status = r.status; throw e; }
  return r.text || '';
}

// Iconițe noi (doar dacă lipsesc)
const ICONS = {
  map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  plane: '<path d="M12 2.5l1.2 7 7.8 4.5v2l-7.8-2.2-.4 5.2 2.2 1.5V22L12 21.2 9 22v-1.5l2.2-1.5-.4-5.2L3 16v-2l7.8-4.5z"/>',
  quake: '<path d="M2 12h4l2-6 3 12 3-9 2 3h6"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.5"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
};
for (const k in ICONS) P[k] = P[k] || ICONS[k];

// ---------- CSS ----------
document.head.append(h('style', {}, `
.hm-full{position:relative;height:100%;min-height:180px;overflow:hidden;background:#d9dde0}
.pv-page:has(> .hm-full){padding:0;overflow:hidden}
.hm{position:absolute;inset:0;overflow:hidden;background:#d9dde0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.hm.dark{background:#1b1f22}
.hm-tiles{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.hm.dark .hm-tiles{filter:invert(1) hue-rotate(180deg) brightness(.9)}
.hm-t{position:absolute;left:0;top:0;width:256px;height:256px;transform-origin:0 0;opacity:0;transition:opacity .3s;max-width:none;pointer-events:none;backface-visibility:hidden}
.hm-t.ok{opacity:1}
.hm-t.bad{display:none}
.hm-lines{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.hm-ln{fill:none;stroke:var(--accent);stroke-width:5;stroke-linecap:round;stroke-linejoin:round;opacity:.9}
.hm-ln.hm-anim{stroke-dasharray:1 1;stroke-dashoffset:1;transition:stroke-dashoffset 1.4s cubic-bezier(.45,0,.25,1)}
.hm-ln.hm-anim.go{stroke-dashoffset:0}
.hm-mk{position:absolute;inset:0;overflow:visible;pointer-events:none}
.hm-m{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none}
.hm-ai{position:absolute;left:0;top:0;transform:translate(-50%,-100%);pointer-events:auto}
.hm-ai.c{transform:translate(-50%,-50%)}
.hm-ui{position:absolute;inset:0;pointer-events:none;z-index:4}
.hm-ui>*{pointer-events:auto}
.hm-attr{position:absolute;left:0;bottom:0;padding:2px 6px;font-size:11px;line-height:1.4;background:rgba(255,255,255,.78);color:#222;text-decoration:none}
.hm-zs{position:absolute;right:10px;bottom:34px;display:grid;gap:8px}
.hm-zb{background:var(--bg);font-size:26px;font-weight:200;line-height:1}
.hm-dk{position:absolute;right:10px;top:10px;padding:8px 12px;min-height:44px;background:var(--bg);border:2px solid var(--fg);font-size:13px}
.hm-dk.on{background:var(--accent);border-color:var(--accent);color:#fff}
.hm-pin{width:28px;height:28px;background:var(--accent);border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.45);position:relative}
.hm-pin::after{content:"";position:absolute;left:50%;bottom:-12px;margin-left:-6px;border:6px solid transparent;border-top:9px solid #fff;border-bottom:0}
.hm-pin.sm{width:14px;height:14px;border-width:2px}
.hm-pin.sm::after{display:none}
.hm-drop{animation:hmDrop .95s cubic-bezier(.3,.6,.4,1) both}
@keyframes hmDrop{0%{transform:translateY(-200px);opacity:0}45%{transform:translateY(0);opacity:1}62%{transform:translateY(-16px)}76%{transform:translateY(0)}88%{transform:translateY(-5px)}100%{transform:translateY(0)}}
.hm-me{position:relative;width:0;height:0}
.hm-me>*{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none}
.hm-acc{width:40px;height:40px;border-radius:50%;background:rgba(42,127,255,.15);border:1px solid rgba(42,127,255,.55)}
.hm-cone{width:170px;height:170px;border-radius:50%;background:conic-gradient(from -32deg,rgba(60,150,255,.6) 0deg,rgba(60,150,255,0) 64deg,rgba(60,150,255,0) 360deg)}
.hm-dot{width:18px;height:18px;border-radius:50%;background:#2a7fff;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.hm-pulse{width:18px;height:18px;border-radius:50%;background:rgba(42,127,255,.55);animation:hmPulse 2.4s ease-out infinite}
.hm-pulse.p2{animation-delay:1.2s}
@keyframes hmPulse{from{transform:translate(-50%,-50%) scale(1);opacity:.9}to{transform:translate(-50%,-50%) scale(5);opacity:0}}
.hm-search{position:absolute;left:10px;right:10px;top:10px;z-index:5;display:none;gap:8px}
.hm-search.open{display:grid}
.hm-sbar{display:flex;gap:8px}
.hm-sbar .field{flex:1;min-width:0}
.hm-rl{display:grid;gap:6px;max-height:52vh;overflow-y:auto;scrollbar-width:none}
.hm-res{display:grid;gap:3px;text-align:left;background:var(--panel);padding:10px 12px;min-height:44px;font-size:16px;line-height:1.25;animation:hmRes .42s cubic-bezier(.2,.9,.2,1) both}
.hm-res span{font-size:13px;color:var(--sub)}
@keyframes hmRes{from{opacity:0;transform:translateX(34px)}to{opacity:1;transform:none}}
.hm-card{position:absolute;left:10px;right:10px;bottom:86px;z-index:6;background:var(--panel);padding:18px 16px 14px;max-height:62%;overflow-y:auto;transform:translateY(130%);transition:transform .38s cubic-bezier(.2,.9,.2,1);box-shadow:0 10px 30px rgba(0,0,0,.45)}
.hm-card.up{transform:none}
.hm-x{position:absolute;right:4px;top:4px;width:44px;height:44px;font-size:28px;line-height:1;font-weight:200}
.hm-ct{font-size:28px;font-weight:300;line-height:1.15;margin:0 40px 6px 0}
.hm-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.hm-row .btn{min-width:0;padding:10px 16px;min-height:44px}
.hm-chips{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}
.hm-chip{padding:10px 12px;min-height:44px;border:2px solid var(--line);font-size:15px}
.hm-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.hm-ci{margin-top:10px;font-size:16px;line-height:1.35;min-height:20px}
.hm-err{display:grid;gap:10px;padding:16px 0;justify-items:start}
.hm-et{font-size:24px;font-weight:300}
.hm-stat{flex:none;padding:6px 20px 2px;font-size:13px;color:var(--sub)}
.hm-list{padding:6px 20px 20px}
.hm-lvi{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hm-lvd{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;background:#fff;border:3px solid #2a7fff;border-radius:50%}
.hm-lt{display:grid;gap:4px;text-align:left;justify-items:start;width:100%}
.rd-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.rd-pl{position:relative;width:24px;height:24px;cursor:pointer}
.rd-ps{position:absolute;left:1px;top:1px;width:22px;height:22px;color:#bff5c9;fill:rgba(191,245,201,.2);transition:transform .5s ease}
.rd-lab{position:absolute;left:20px;top:-2px;font-size:11px;white-space:nowrap;color:#bff5c9;text-shadow:0 0 4px #000;pointer-events:none}
.rd-lw{display:grid;justify-items:center;gap:8px}
.rd-lf{position:relative;width:84px;height:84px;border-radius:50%;background:radial-gradient(circle,#0a2e16 0%,#021008 100%);border:1px solid rgba(60,255,120,.45);overflow:hidden}
.rd-lsw{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,rgba(120,255,160,0) 0deg,rgba(120,255,160,.55) 40deg,rgba(120,255,160,0) 42deg);animation:rdSpin 3s linear infinite}
@keyframes rdSpin{to{transform:rotate(360deg)}}
.rd-ld{position:absolute;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:#bff5c9}
.rd-ln{font-size:13px;text-align:center}
.rd-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;margin-top:14px}
.rd-cell{display:grid;gap:2px}
.cu-big{font-size:60px;font-weight:200;line-height:1}
.cu-seis{display:block;width:100%;height:120px;margin-top:12px;background:#050505}
.cu-sq{font-size:16px;font-weight:600;line-height:1}
.cu-q{position:relative;width:0;height:0}
.cu-q>*{position:absolute;left:50%;top:50%;pointer-events:none}
.cu-q>.cu-hit{pointer-events:auto;width:44px;height:44px;margin:-22px 0 0 -22px;background:transparent}
.cu-r{width:20px;height:20px;border:2px solid currentColor;border-radius:50%;transform:translate(-50%,-50%) scale(.15);opacity:0;animation:cuRing 2.8s ease-out infinite}
.cu-r.r2{animation-delay:1.4s}
.cu-q.hot .cu-r{animation-duration:1.3s}
@keyframes cuRing{0%{transform:translate(-50%,-50%) scale(.15);opacity:.95}100%{transform:translate(-50%,-50%) scale(1);opacity:0}}
.cu-c{width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;border:2px solid #fff}
.cu-hit{margin:-22px 0 0 -22px}
`));

// ---------- Geolocalizare partajată (o singură urmărire, numărată pe aplicații) ----------
const GEO = { pos: null, hdg: null, users: new Set(), watch: null, subs: new Set(), oriSubs: new Set(), ori: false, warned: false };
function geoOn(e) {
  let hd = null;
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) hd = e.webkitCompassHeading;
  else if (e.absolute && e.alpha != null) hd = (360 - e.alpha) % 360;
  if (hd == null) return;
  GEO.hdg = hd;
  for (const f of GEO.oriSubs) f(hd);
}
function geoOriOn() {
  if (GEO.ori) return;
  GEO.ori = true;
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', geoOn);
}
function geoAskOri() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().then(s => { if (s === 'granted') geoOriOn(); }).catch(() => {});
  } else geoOriOn();
}
function geoUse(k) {
  GEO.users.add(k);
  if (GEO.watch === null && navigator.geolocation) {
    GEO.watch = navigator.geolocation.watchPosition(p => {
      GEO.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 50, t: Date.now() };
      for (const f of GEO.subs) f(GEO.pos);
    }, err => {
      if (!GEO.warned) { GEO.warned = true; toast(err.code === 1 ? 'Nu am voie să văd locația ta. Dă permisiunea în browser.' : 'Locația nu e disponibilă acum.'); }
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
  }
  geoOriOn();
}
function geoFree(k) {
  GEO.users.delete(k);
  if (!GEO.users.size && GEO.watch !== null) { navigator.geolocation.clearWatch(GEO.watch); GEO.watch = null; }
}

// ---------- Motorul de hartă ----------
// host: element cu dimensiune (position relative). Întoarce un obiect cu metode (vezi jos).
function hmMapCreate(host, o = {}) {
  let W = 0, H = 0, cx = 0.5, cy = 0.5, z = 3, rafId = 0, lastT = 0, inertia = null, tween = null, queued = false;
  const tiles = new Map(), markers = new Set(), lines = new Set(), subs = new Set(), ptr = new Map();
  let mode = null, moved = false, lpT = 0, lpFired = false, lastTap = null, pn = null, samples = [];
  const el = h('div', { class: 'hm' + (prefs.hartaDark ? ' dark' : '') });
  const tl = h('div', { class: 'hm-tiles' });
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'hm-lines');
  const mk = h('div', { class: 'hm-mk' });
  const dk = h('button', { class: 'hm-dk' + (prefs.hartaDark ? ' on' : ''), onclick: () => {
    const on = !el.classList.contains('dark');
    el.classList.toggle('dark', on); dk.classList.toggle('on', on);
    prefs.hartaDark = on; savePrefs();
  } }, 'întunecat');
  const zin = h('button', { class: 'round hm-zb', 'aria-label': 'mărește', onclick: () => zoomBy(1, W / 2, H / 2) }, '+');
  const zout = h('button', { class: 'round hm-zb', 'aria-label': 'micșorează', onclick: () => zoomBy(-1, W / 2, H / 2) }, '−');
  const attr = h('a', { class: 'hm-attr', href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap');
  el.append(tl, svg, mk, h('div', { class: 'hm-ui' }, dk, h('div', { class: 'hm-zs' }, zin, zout), attr));
  host.append(el);

  const S = () => TS * Math.pow(2, z);
  const pxN = (px, py) => [cx + (px - W / 2) / S(), cy + (py - H / 2) / S()];
  const toPx = (la, lo) => { const [nx, ny] = llN(la, lo); let dx = nx - cx; dx -= Math.round(dx); return [dx * S() + W / 2, (ny - cy) * S() + H / 2]; };
  const loc = (x, y) => { const r = el.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  const llAt = (px, py) => { const [nx, ny] = pxN(px, py); return nLL(wrap1(nx), clampN(ny, 0, 1)); };
  const req = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } };

  function mkTile(L, tx, ty) {
    const n = 2 ** L, wx = ((tx % n) + n) % n;
    const img = h('img', { class: 'hm-t', alt: '', draggable: 'false', src: `https://tile.openstreetmap.org/${L}/${wx}/${ty}.png` });
    const t = { L, tx, ty, img, done: false };
    const fin = bad => { t.done = true; img.classList.add(bad ? 'bad' : 'ok'); req(); };
    img.addEventListener('load', () => fin(false));
    img.addEventListener('error', () => fin(true));
    tl.append(img);
    return t;
  }
  function placeTile(t) {
    const n = 2 ** t.L, s = S();
    const x = (t.tx / n - cx) * s + W / 2, y = (t.ty / n - cy) * s + H / 2;
    t.img.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${(2 ** (z - t.L)).toFixed(4)})`;
  }
  function placeM(m) { const [x, y] = toPx(m.la, m.lo); m.w.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
  function drawLine(ln) {
    let d = '';
    ln.pts.forEach(([la, lo], i) => { const [x, y] = toPx(la, lo); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); });
    ln.p.setAttribute('d', d);
  }
  // Un singur cadru: plăcile nivelului rotunjit, scalate CSS; plăcile vechi rămân până se încarcă cele noi.
  function render() {
    if (!W || !H) return;
    const L = clampN(Math.round(z), 0, MAXZ), n = 2 ** L, s = S();
    const hw = W / 2 / s, hh = H / 2 / s;
    const x0 = Math.floor((cx - hw) * n), x1 = Math.floor((cx + hw) * n);
    const y0 = Math.max(0, Math.floor((cy - hh) * n)), y1 = Math.min(n - 1, Math.floor((cy + hh) * n));
    const keep = new Set(); let pending = 0;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const key = L + '/' + tx + '/' + ty;
      let t = tiles.get(key);
      if (!t) { t = mkTile(L, tx, ty); tiles.set(key, t); }
      keep.add(key); placeTile(t);
      if (!t.done) pending++;
    }
    for (const [key, t] of tiles) {
      if (keep.has(key)) continue;
      if (pending === 0 || t.L === L) { t.img.remove(); tiles.delete(key); }
      else placeTile(t);
    }
    for (const m of markers) placeM(m);
    for (const ln of lines) drawLine(ln);
    for (const f of subs) f();
  }
  function loop(t) {
    const dt = Math.max(0, Math.min(50, t - lastT)); lastT = t;
    let more = false;
    if (inertia) {
      cx = wrap1(cx - inertia.vx * dt / S()); cy = clampN(cy - inertia.vy * dt / S(), 0, 1);
      const f = Math.exp(-dt / 260); inertia.vx *= f; inertia.vy *= f;
      if (Math.hypot(inertia.vx, inertia.vy) > 0.02) more = true; else inertia = null;
    }
    if (tween) {
      const p = clampN((t - tween.t0) / tween.dur, 0, 1);
      tween.step(easeIO(p), p);
      if (p >= 1) { const d = tween.done; tween = null; if (d) d(); } else more = true;
    }
    render();
    rafId = more ? requestAnimationFrame(loop) : 0;
  }
  function startLoop() { if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(loop); } }
  function stopMotion() { inertia = null; tween = null; }
  function flyNorm(nx, ny, zoom, dur = 1500) {
    stopMotion();
    return new Promise(res => {
      const z0 = z, c0x = cx, c0y = cy;
      let d = nx - c0x; d -= Math.round(d);
      const tx = c0x + d, tz = clampN(zoom, MINZ, MAXZ);
      const dip = clampN(Math.abs(tz - z0) * 0.35 + 1, 1, 3);
      tween = { t0: performance.now(), dur, done: res, step(e, p) {
        cx = wrap1(c0x + (tx - c0x) * e);
        cy = clampN(c0y + (ny - c0y) * e, 0, 1);
        z = clampN(z0 + (tz - z0) * e - dip * Math.sin(Math.PI * p), MINZ, MAXZ);
      } };
      startLoop();
    });
  }
  function zoomBy(dz, ax, ay, dur = 300) {
    stopMotion();
    const z0 = z, tz = clampN(Math.round(z0) + dz, MINZ, MAXZ);
    if (tz === z0) return;
    const [anx, any] = pxN(ax, ay);
    tween = { t0: performance.now(), dur, step(e) {
      z = z0 + (tz - z0) * e;
      const s = S();
      cx = wrap1(anx - (ax - W / 2) / s); cy = clampN(any - (ay - H / 2) / s, 0, 1);
    } };
    startLoop();
  }
  function fit(pts, pad = 56, dur = 1100) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [la, lo] of pts) { const [x, y] = llN(la, lo); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const dx = Math.max(1e-9, x1 - x0), dy = Math.max(1e-9, y1 - y0);
    const zz = Math.min((W - 2 * pad) / (TS * dx), (H - 2 * pad) / (TS * dy));
    const tz = clampN(Math.floor(Math.log2(Math.max(zz, 1e-9))), MINZ, MAXZ);
    return flyNorm((x0 + x1) / 2, (y0 + y1) / 2, tz, dur);
  }

  // gesturi: pointer events; tragere cu inerție, pinch centrat între degete, dublu-atingere, atingere lungă
  function tap(p) {
    if (p.tgt && p.tgt.closest && p.tgt.closest('.hm-m')) return;
    const [x, y] = loc(p.x, p.y), t = performance.now();
    if (lastTap && t - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) { lastTap = null; zoomBy(1, x, y, 340); return; }
    lastTap = { t, x, y };
    if (o.onTap) o.onTap();
  }
  function fling() {
    const now = performance.now(), s = samples.filter(q => now - q.t < 120);
    if (s.length < 2) return;
    const a = s[0], b = s[s.length - 1], dt = b.t - a.t;
    if (dt <= 0) return;
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (Math.hypot(vx, vy) < 0.12) return;
    inertia = { vx, vy };
    startLoop();
  }
  const onDown = e => {
    if (e.button > 0 || e.target.closest('.hm-ui')) return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, tgt: e.target });
    stopMotion();
    if (ptr.size === 1) {
      mode = 'pan'; moved = false; lpFired = false;
      samples = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
      clearTimeout(lpT);
      const id = e.pointerId;
      lpT = setTimeout(() => {
        const p = ptr.get(id);
        if (!p || moved || ptr.size !== 1) return;
        lpFired = true;
        if (o.onLong) { const [x, y] = loc(p.x, p.y); const [la, lo] = llAt(x, y); vibrate([12]); o.onLong(la, lo, x, y); }
      }, 520);
    } else if (ptr.size === 2) {
      clearTimeout(lpT); mode = 'pinch'; moved = true;
      const [a, b] = [...ptr.values()];
      const [x, y] = loc((a.x + b.x) / 2, (a.y + b.y) / 2);
      pn = { d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z0: z, an: pxN(x, y) };
    }
  };
  const onMove = e => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    const ox = p.x, oy = p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > 8) { moved = true; clearTimeout(lpT); }
    if (mode === 'pan' && ptr.size === 1) {
      const s = S();
      cx = wrap1(cx - (p.x - ox) / s); cy = clampN(cy - (p.y - oy) / s, 0, 1);
      samples.push({ t: performance.now(), x: p.x, y: p.y });
      if (samples.length > 16) samples.shift();
      req();
    } else if (mode === 'pinch' && ptr.size === 2 && pn) {
      const [a, b] = [...ptr.values()];
      const [x, y] = loc((a.x + b.x) / 2, (a.y + b.y) / 2);
      z = clampN(pn.z0 + Math.log2(Math.hypot(a.x - b.x, a.y - b.y) / pn.d0), MINZ, MAXZ);
      const s = S();
      cx = wrap1(pn.an[0] - (x - W / 2) / s); cy = clampN(pn.an[1] - (y - H / 2) / s, 0, 1);
      req();
    }
  };
  const onUp = e => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    ptr.delete(e.pointerId);
    if (ptr.size === 0) {
      clearTimeout(lpT);
      if (mode === 'pan' && !moved && !lpFired) tap(p);
      else if (mode === 'pan' && moved) fling();
      mode = null; pn = null;
    } else if (ptr.size === 1 && mode === 'pinch') {
      mode = 'pan'; moved = true; samples = [];
    }
  };
  const wins = [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]];
  el.addEventListener('pointerdown', onDown);
  for (const [ev, fn] of wins) addEventListener(ev, fn);
  el.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = loc(e.clientX, e.clientY); zoomBy(e.deltaY < 0 ? 1 : -1, x, y, 240); }, { passive: false });
  const ro = new ResizeObserver(() => { W = el.clientWidth; H = el.clientHeight; req(); });
  ro.observe(el);

  function addMarker(la, lo, node, opt = {}) {
    const w = h('div', { class: 'hm-m' }, h('div', { class: 'hm-ai' + (opt.anchor === 'c' ? ' c' : '') }, node));
    mk.append(w);
    const m = { la, lo, w, node, move(a, b) { m.la = a; m.lo = b; placeM(m); }, remove() { w.remove(); markers.delete(m); } };
    markers.add(m); placeM(m);
    return m;
  }
  function addLine(pts, opt = {}) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'hm-ln' + (opt.cls ? ' ' + opt.cls : ''));
    p.setAttribute('pathLength', '1');
    svg.append(p);
    const ln = { pts, p,
      set(v) { ln.pts = v; drawLine(ln); },
      remove() { p.remove(); lines.delete(ln); },
      draw() { p.classList.add('hm-anim'); p.getBoundingClientRect(); requestAnimationFrame(() => p.classList.add('go')); },
    };
    lines.add(ln); drawLine(ln);
    return ln;
  }
  const M = {
    el, addMarker, addLine, fit, flyNorm, zoomBy,
    flyTo: (la, lo, zoom = 15, dur = 1500) => { const [x, y] = llN(la, lo); return flyNorm(x, y, zoom, dur); },
    setView(la, lo, zoom) { stopMotion(); const [x, y] = llN(la, lo); cx = wrap1(x); cy = clampN(y, 0, 1); z = clampN(zoom, MINZ, MAXZ); req(); },
    get zoom() { return z; },
    onRender(f) { subs.add(f); return () => subs.delete(f); },
    refresh: req,
    pause: stopMotion,
    destroy() {
      stopMotion(); ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      for (const [ev, fn] of wins) removeEventListener(ev, fn);
      markers.clear(); lines.clear(); tiles.clear(); subs.clear();
      el.remove();
    },
  };
  return M;
}
window.HartaMotor = { create: hmMapCreate, llN, nLL };

// ---------- Utilitare comune aplicațiilor ----------
// Card care urcă de jos peste o aplicație. host = elementul aplicației; un singur card odată.
function hmCard(host, fill, off) {
  const prev = host._hc;
  if (prev) { if (prev.off) prev.off(); prev.el.remove(); }
  const rec = { off, el: null };
  const body = h('div', { class: 'hm-cb' });
  const close = () => {
    if (host._hc === rec) host._hc = null;
    card.classList.remove('up');
    if (rec.off) { const f = rec.off; rec.off = null; f(); }
    setTimeout(() => card.remove(), 380);
  };
  const card = h('div', { class: 'hm-card' }, h('button', { class: 'hm-x', 'aria-label': 'închide', onclick: () => close() }, '×'), body);
  rec.el = card;
  host._hc = rec;
  host.append(card);
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('up')));
  fill(body, close);
  return rec;
}
async function revName(la, lo) {
  const j = JSON.parse(await hmGet(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${la}&lon=${lo}&accept-language=ro`));
  return j.name || (j.display_name || '').split(',').slice(0, 2).join(',').trim() || 'loc fără nume';
}
const LOC_FILE = '/.mozaic/locuri.json';
async function locRead() {
  const r = await fetch(fileUrl(LOC_FILE) + '&_=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) return [];
  const v = await r.json().catch(() => []);
  return Array.isArray(v) ? v : [];
}
const locWrite = list => api('/file?path=' + encodeURIComponent(LOC_FILE), { method: 'PUT', body: JSON.stringify(list) });
async function hmShare(pl) {
  const url = `https://www.openstreetmap.org/?mlat=${pl.lat}&mlon=${pl.lon}#map=17/${pl.lat}/${pl.lon}`;
  try {
    if (navigator.share) await navigator.share({ title: pl.name || 'Loc', text: pl.name || 'Loc', url });
    else { await navigator.clipboard.writeText(url); toast('Link copiat.'); }
  } catch (e) { if (!e || e.name !== 'AbortError') toast('Nu am putut distribui.'); }
}

// =====================================================================
// HARTĂ — hartă, căutare, locul tău, locuri salvate, trasee
// =====================================================================
register({
  id: 'harta', name: 'Hartă', icon: 'map', color: '#00a300',
  build(el, st) {
    const host = h('div', { class: 'hm-full' });
    const M = st.M = hmMapCreate(host, {
      onTap: () => srch.classList.remove('open'),
      onLong: (la, lo) => placeAt(la, lo),
    });
    const srch = h('div', { class: 'hm-search' });
    const sIn = h('input', { class: 'field', placeholder: 'caută un loc', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
    const sRes = h('div', { class: 'hm-rl' });
    const openSearch = () => { srch.classList.add('open'); setTimeout(() => sIn.focus(), 60); };
    const doSearch = async () => {
      const q = sIn.value.trim();
      if (!q) return;
      sRes.replaceChildren(hmDots());
      try {
        const arr = JSON.parse(await hmGet('https://nominatim.openstreetmap.org/search?format=json&limit=8&accept-language=ro&q=' + encodeURIComponent(q)));
        sRes.replaceChildren();
        if (!arr.length) { sRes.append(h('div', { class: 'hm-res' }, 'Nimic pentru „' + q + '”.')); return; }
        arr.forEach((r, i) => {
          const nm = (r.display_name || '').split(',').slice(0, 2).join(',').trim() || r.name || 'loc';
          sRes.append(h('button', { class: 'hm-res', style: { animationDelay: (i * 90) + 'ms' }, onclick: () => pick({ lat: +r.lat, lon: +r.lon, name: nm }) },
            h('b', { style: { fontWeight: '400' } }, nm), h('span', {}, r.display_name || '')));
        });
      } catch (e) { sRes.replaceChildren(hmErr(e, () => doSearch())); }
    };
    sIn.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
    srch.append(h('div', { class: 'hm-sbar' }, sIn, h('button', { class: 'btn acc', onclick: () => doSearch() }, 'caută')), sRes);
    host.append(srch);

    const placePin = (la, lo) => {
      if (st.pin) st.pin.remove();
      st.pin = M.addMarker(la, lo, h('div', { class: 'hm-pin hm-drop' }), { anchor: 'b' });
    };
    const pick = pl => {
      srch.classList.remove('open');
      M.flyTo(pl.lat, pl.lon, 16, 1800).then(() => { placePin(pl.lat, pl.lon); showPlace(pl); });
    };

    // locul meu
    const me = h('div', { class: 'hm-me' }, h('div', { class: 'hm-acc' }), h('div', { class: 'hm-cone', style: { display: 'none' } }),
      h('i', { class: 'hm-pulse' }), h('i', { class: 'hm-pulse p2' }), h('div', { class: 'hm-dot' }));
    const accEl = me.querySelector('.hm-acc'), coneEl = me.querySelector('.hm-cone');
    let meM = null, centred = false;
    const onPos = p => {
      if (!meM) meM = M.addMarker(p.lat, p.lon, me, { anchor: 'c' }); else meM.move(p.lat, p.lon);
      if (!centred) { centred = true; M.flyTo(p.lat, p.lon, 15, 1400); } else M.refresh();
    };
    const onHdg = hd => { coneEl.style.display = 'block'; coneEl.style.transform = `translate(-50%,-50%) rotate(${hd}deg)`; };
    GEO.subs.add(onPos); GEO.oriSubs.add(onHdg);
    st.offs = [() => GEO.subs.delete(onPos), () => GEO.oriSubs.delete(onHdg)];
    M.onRender(() => {
      if (!GEO.pos) return;
      const mpp = 156543.03392 * Math.cos(GEO.pos.lat * R) / Math.pow(2, M.zoom);
      const d = clampN(GEO.pos.acc / mpp * 2, 10, 6000) + 'px';
      accEl.style.width = d; accEl.style.height = d;
    });
    M.setView(BUC[0], BUC[1], 12);
    if (GEO.pos) onPos(GEO.pos);

    // locuri salvate
    const listBox = h('div', { class: 'hm-list' });
    const pvBtns = () => pv.querySelectorAll('.pv-heads button');
    const renderPlaces = () => {
      const dd = p => (GEO.pos ? hav(GEO.pos.lat, GEO.pos.lon, p.lat, p.lon) : null);
      const items = (st.places || []).slice().sort((a, b) => (GEO.pos ? dd(a) - dd(b) : b.t - a.t));
      if (!items.length) { listBox.replaceChildren(emptyState({ icon: 'bookmark', title: 'niciun loc salvat', text: 'Ține apăsat pe hartă sau caută un loc și apasă „salvează”. Locurile apar aici, cele mai apropiate primele.', color: '#00a300' })); return; }
      listBox.replaceChildren(...items.map(p => {
        const b = h('button', { class: 'item', onclick: () => goPlace(p) },
          h('span', { class: 'sq', html: ic('bookmark', '') }),
          h('span', { class: 'tx' }, h('div', { class: 't1' }, p.name), h('div', { class: 't2' }, hmCoord(p.lat, p.lon), GEO.pos ? h('span', { class: 'hm-dist' }, hmKm(dd(p)) + ' de tine') : null)));
        longPress(b, () => sheet(p.name, [
          { label: 'redenumește', run: async () => { const n = await ask('Nume nou', p.name); if (!n) return; try { const list = (st.places || []).map(x => x === p || x.t === p.t ? { ...x, name: n } : x); await locWrite(list); st.places = list; renderPlaces(); } catch (e) { toast(hmMsg(e)); } } },
          { label: 'distribuie', run: () => hmShare(p) },
          { label: 'copiază coordonatele', run: () => { navigator.clipboard && navigator.clipboard.writeText(p.lat.toFixed(5) + ', ' + p.lon.toFixed(5)).then(() => toast('Coordonate copiate.'), () => {}); } },
          { label: 'șterge', danger: true, run: () => delPlace(p) }]));
        return b;
      }));
      hmStagger(listBox);
      syncSaved();
    };
    const reloadPlaces = async () => {
      listBox.replaceChildren(hmDots());
      try { st.places = await locRead(); renderPlaces(); }
      catch (e) { listBox.replaceChildren(hmErr(e, () => reloadPlaces())); }
    };
    const syncSaved = () => {
      for (const m of st.savedMk || []) m.remove();
      st.savedMk = (st.places || []).map(p => M.addMarker(p.lat, p.lon, h('div', { class: 'hm-pin sm' }), { anchor: 'b' }));
      M.refresh();
    };
    const delPlace = async p => {
      if (!await confirmBox('Ștergi locul?', p.name, 'șterge')) return;
      try {
        const list = (st.places || []).filter(x => x !== p && x.t !== p.t);
        await locWrite(list); st.places = list; renderPlaces();
      } catch (e) { toast(hmMsg(e)); }
    };
    const goPlace = p => {
      if (pvBtns()[0]) pvBtns()[0].click();
      M.flyTo(p.lat, p.lon, 16, 1600).then(() => { placePin(p.lat, p.lon); showPlace({ lat: p.lat, lon: p.lon, name: p.name }); });
    };

    // card loc
    const placeAt = (la, lo) => { placePin(la, lo); showPlace({ lat: la, lon: lo, name: '' }); };
    const showPlace = pl => {
      hmCard(el, (body) => {
        const title = h('div', { class: 'hm-ct' }, pl.name || 'Caut numele locului…');
        const info = h('div', { class: 'hm-ci sub' }, '');
        const profs = [['driving', 'mașină'], ['foot', 'pe jos'], ['bicycle', 'bicicletă']];
        let prof = st.prof || 'driving';
        const chips = h('div', { class: 'hm-chips' }, ...profs.map(([k, n]) => h('button', { class: 'hm-chip' + (k === prof ? ' on' : ''), onclick: e => {
          prof = st.prof = k;
          chips.querySelectorAll('.hm-chip').forEach(b => b.classList.toggle('on', b === e.currentTarget));
        } }, n)));
        const saveB = h('button', { class: 'btn acc', onclick: () => savePlace(pl, saveB) }, 'salvează');
        const routeB = h('button', { class: 'btn', onclick: () => routeTo(pl, prof, info) }, 'traseu de aici');
        const shareB = h('button', { class: 'btn', onclick: () => hmShare(pl) }, 'distribuie');
        body.append(title, h('div', { class: 'sub' }, hmCoord(pl.lat, pl.lon)), h('div', { class: 'hm-row' }, saveB, shareB), chips, h('div', { class: 'hm-row' }, routeB), info);
        if (!pl.name) revName(pl.lat, pl.lon).then(n => { pl.name = n; title.textContent = n; }).catch(e => { pl.name = 'loc fără nume'; title.textContent = pl.name; toast(hmMsg(e)); });
      }, () => { /* cardul se închide; ruta rămâne */ });
    };
    const savePlace = async (pl, btn) => {
      const name = await ask('Nume pentru loc', pl.name || 'loc');
      if (!name) return;
      try {
        const list = await locRead();
        list.push({ name, lat: pl.lat, lon: pl.lon, t: Date.now() });
        await locWrite(list);
        st.places = list; renderPlaces();
        btn.textContent = 'salvat'; A.pop(btn);
        toast('Salvat în locurile salvate.');
      } catch (e) { toast(hmMsg(e)); }
    };
    const routeTo = async (pl, prof, info) => {
      const p = GEO.pos;
      if (!p) { toast('Am nevoie de locația ta. Apasă „centrează”.'); return; }
      info.textContent = 'calculez traseul…';
      try {
        const j = JSON.parse(await hmGet(`https://router.project-osrm.org/route/v1/${prof}/${p.lon},${p.lat};${pl.lon},${pl.lat}?overview=full&geometries=geojson`));
        const rt = j.routes && j.routes[0];
        if (!rt) throw new Error('nu am găsit un traseu între aceste puncte.');
        const pts = rt.geometry.coordinates.map(c => [c[1], c[0]]);
        if (st.route) st.route.remove();
        st.route = M.addLine(pts, { cls: 'hm-route' });
        st.route.draw();
        M.fit(pts);
        info.textContent = hmKm(rt.distance) + ' · ' + hmDur(rt.duration);
      } catch (e) { info.textContent = hmMsg(e); }
    };

    const centreaza = () => {
      geoAskOri();
      if (!GEO.pos) { toast('Caut locația ta…'); return; }
      centred = true;
      M.flyTo(GEO.pos.lat, GEO.pos.lon, 15, 1300);
    };
    const pv = pivot('HARTĂ', [
      { title: 'hartă', el: host },
      { title: 'locuri salvate', el: listBox, onShow: () => reloadPlaces() },
    ]);
    el.append(pv, appbar([
      { icon: 'locate', label: 'centrează', run: centreaza },
      { icon: 'search', label: 'caută', run: openSearch },
      { icon: 'bookmark', label: 'locuri', run: () => { if (pvBtns()[1]) pvBtns()[1].click(); } },
    ]));
    st.reload = reloadPlaces;
    reloadPlaces();
  },
  show(el, st) {
    geoUse('harta');
    if (st.M) st.M.refresh();
  },
  hide(el, st) {
    geoFree('harta');
    if (st.M) st.M.pause();
  },
  kill(st) {
    geoFree('harta');
    (st.offs || []).forEach(f => f());
    if (st.M) st.M.destroy();
  },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const p = GEO.pos;
    if (!p) {
      if (!L._nop) { L._nop = true; L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '44px' } }, 'hartă')); }
      L.hasBack = false;
      return;
    }
    const zl = 13, n = 2 ** zl, [fx, fy] = llN(p.lat, p.lon), X = fx * n, Y = fy * n;
    const tx = Math.floor(X), ty = Math.floor(Y), key = tx + '/' + ty;
    if (L._k !== key) {
      L._k = key;
      L.front.replaceChildren(
        h('img', { class: 'hm-lvi', alt: '', src: `https://tile.openstreetmap.org/${zl}/${tx}/${ty}.png` }),
        h('i', { class: 'hm-lvd', style: { left: ((X - tx) * 100) + '%', top: ((Y - ty) * 100) + '%' } }));
    }
    if (!L._sv) {
      L._sv = true;
      const sv = WG.btn('plus', 'salvează locul meu', async () => {
        const q = GEO.pos; if (!q) return toast('Nu știu încă unde ești.');
        try {
          const nm = await revName(q.lat, q.lon).catch(() => 'locul meu');
          const list = await locRead(); list.push({ name: nm, lat: q.lat, lon: q.lon, t: Date.now() });
          await locWrite(list); toast('Salvat: ' + nm);
        } catch (e) { toast(hmMsg(e)); }
      });
      sv.style.cssText = 'position:absolute;right:8px;bottom:26px;z-index:3;background:rgba(0,0,0,.5)';
      L.tile.append(sv);
    }
    if (L._rk !== key) {
      L._rk = key;
      revName(p.lat, p.lon).then(nm => {
        L.back.replaceChildren(h('div', { class: 'small' }, 'ești la'), h('div', { class: 'mid clip' }, nm));
        L.hasBack = true;
      }).catch(() => { L._rk = null; });
    }
  },
});

// =====================================================================
// RADAR AVIOANE — OpenSky, radar pe canvas cu baleiaj, vedere pe hartă
// =====================================================================
const RD = { planes: new Map(), last: 0, ival: 15000, lim: false, busy: false, err: null, on: false, view: 'radar', sweep: 0, lastTs: 0, raf: 0, timer: 0,
  mk: new Map(), M: null, cv: null, ctx: null, W: 0, H: 0, dpr: 1, geo: null, stat: null, app: null, mapInit: false, pages: {} };
const rdCenter = () => (GEO.pos ? [GEO.pos.lat, GEO.pos.lon] : BUC);
function rdPos(rec, t) {
  const dt = clampN(rec.age + (t - rec.fetched) / 1000, 0, 180);
  const d = (rec.ground ? 0 : rec.vel) * dt;
  return {
    lat: rec.lat + d * Math.cos(rec.trk * R) / 111320,
    lon: rec.lon + d * Math.sin(rec.trk * R) / (111320 * Math.cos(rec.lat * R)),
  };
}
function rdStatus() {
  if (!RD.stat) return;
  const parts = [RD.planes.size + ' avioane în zonă'];
  if (!GEO.pos) parts.push('fără locație: afișez Bucureștiul');
  if (RD.lim) parts.push('date limitate');
  if (RD.err) parts.push(RD.err);
  RD.stat.textContent = parts.join(' · ');
  if (RD.listFn && RD.view === 'lista') RD.listFn();
}
function rdIngest(states) {
  const now = Date.now(), seen = new Set();
  for (const s of states) {
    const id = s[0];
    if (!id || s[5] == null || s[6] == null) continue;
    seen.add(id);
    const tp = s[3] ? s[3] * 1000 : now;
    const rec = RD.planes.get(id) || { id, cur: null };
    Object.assign(rec, {
      call: (s[1] || '').trim(), country: s[2] || '', lon: s[5], lat: s[6],
      alt: s[7] != null ? s[7] : s[13], ground: !!s[8], vel: s[9] || 0, trk: s[10] || 0, vr: s[11] || 0,
      fetched: now, age: clampN((now - tp) / 1000, 0, 60),
    });
    RD.planes.set(id, rec);
  }
  for (const id of [...RD.planes.keys()]) if (!seen.has(id)) RD.planes.delete(id);
}
async function rdFetch(force) {
  if (RD.busy) return;
  if (!force && Date.now() - RD.last < RD.ival) return;
  const [lat, lon] = rdCenter();
  RD.busy = true; RD.last = Date.now();
  try {
    const url = `https://opensky-network.org/api/states/all?lamin=${(lat - 2.5).toFixed(3)}&lomin=${(lon - 2.5).toFixed(3)}&lamax=${(lat + 2.5).toFixed(3)}&lomax=${(lon + 2.5).toFixed(3)}`;
    const j = JSON.parse(await hmGet(url));
    rdIngest(j.states || []);
    RD.ival = 15000; RD.lim = false; RD.err = null;
  } catch (e) {
    if (e.status === 429) { RD.ival = Math.min(RD.ival * 2, 120000); RD.lim = true; }
    else RD.err = hmMsg(e);
  } finally {
    RD.busy = false;
    rdStatus();
  }
}
function angIn(b, a0, a1) {
  const d = ((b - a0) % 360 + 360) % 360, s = ((a1 - a0) % 360 + 360) % 360;
  return d > 0 && d <= s;
}
function rdResize() {
  const cv = RD.cv;
  if (!cv) return;
  RD.dpr = window.devicePixelRatio || 1;
  RD.W = cv.clientWidth; RD.H = cv.clientHeight;
  cv.width = RD.W * RD.dpr; cv.height = RD.H * RD.dpr;
}
function rdDraw() {
  const c = RD.ctx;
  if (!c || !RD.W) return;
  const W = RD.W, H = RD.H, cx = W / 2, cy = H / 2, Rr = Math.max(20, Math.min(W, H) / 2 - 14), sc = Rr / 100;
  RD.geo = { cx, cy, sc };
  c.setTransform(RD.dpr, 0, 0, RD.dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, Rr);
  g.addColorStop(0, '#06220f'); g.addColorStop(1, '#021008');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, Rr, 0, 2 * Math.PI); c.fill();
  c.strokeStyle = 'rgba(60,255,120,.28)'; c.lineWidth = 1;
  for (const km of [25, 50, 100]) { c.beginPath(); c.arc(cx, cy, km * sc, 0, 2 * Math.PI); c.stroke(); }
  c.beginPath(); c.moveTo(cx - Rr, cy); c.lineTo(cx + Rr, cy); c.moveTo(cx, cy - Rr); c.lineTo(cx, cy + Rr); c.stroke();
  c.fillStyle = 'rgba(120,255,160,.6)'; c.font = '11px system-ui, sans-serif';
  for (const km of [25, 50, 100]) c.fillText(km + ' km', cx + 4, cy - km * sc - 3);
  const sw = RD.sweep;
  for (let k = 0; k < 36; k++) {
    const a1 = sw - k * 2.5, a0 = a1 - 2.5;
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, Rr, (a0 - 90) * R, (a1 - 90) * R); c.closePath();
    c.fillStyle = `rgba(60,255,120,${(0.2 * Math.pow(1 - k / 36, 2)).toFixed(3)})`; c.fill();
  }
  c.strokeStyle = 'rgba(160,255,190,.9)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Rr * Math.sin(sw * R), cy - Rr * Math.cos(sw * R)); c.stroke();
  for (const rec of RD.planes.values()) {
    if (rec.km > 100) continue;
    const px = cx + rec.x * sc, py = cy - rec.y * sc, L = rec.lit || 0;
    c.fillStyle = `rgba(170,255,190,${(0.35 + 0.65 * L).toFixed(3)})`;
    c.beginPath(); c.arc(px, py, 2.2 + 2.5 * L, 0, 2 * Math.PI); c.fill();
    if (L > 0.05) { c.fillStyle = `rgba(120,255,160,${(0.14 * L).toFixed(3)})`; c.beginPath(); c.arc(px, py, 12, 0, 2 * Math.PI); c.fill(); }
    c.fillStyle = `rgba(150,255,180,${(0.3 + 0.6 * L).toFixed(3)})`;
    c.fillText(rec.call || rec.id, px + 6, py + 3);
  }
}
function rdPickAt(x, y) {
  const g = RD.geo;
  if (!g) return null;
  let best = null, bd = 24;
  for (const rec of RD.planes.values()) {
    if (rec.km > 100) continue;
    const d = Math.hypot(g.cx + rec.x * g.sc - x, g.cy - rec.y * g.sc - y);
    if (d < bd) { bd = d; best = rec; }
  }
  return best;
}
function rdMapSync() {
  if (!RD.M) return;
  const seen = new Set();
  for (const rec of RD.planes.values()) {
    seen.add(rec.id);
    let m = RD.mk.get(rec.id);
    if (!m) {
      const nd = h('div', { class: 'rd-pl' }, icEl('plane', 'rd-ps'), h('span', { class: 'rd-lab' }, rec.call || rec.id));
      nd.addEventListener('click', () => rdCard(rec));
      m = RD.M.addMarker(rec.cur.lat, rec.cur.lon, nd, { anchor: 'c' });
      m.svg = nd.querySelector('svg');
      RD.mk.set(rec.id, m);
    }
    m.move(rec.cur.lat, rec.cur.lon);
    if (m.svg) m.svg.style.transform = `rotate(${rec.trk}deg)`;
  }
  for (const [id, m] of RD.mk) if (!seen.has(id)) { m.remove(); RD.mk.delete(id); }
  RD.M.refresh();
}
function rdFrame(ts) {
  if (!RD.on) return;
  const dt = RD.lastTs ? Math.min(0.1, (ts - RD.lastTs) / 1000) : 0;
  RD.lastTs = ts;
  if (RD.cv && RD.cv.clientWidth !== RD.W) rdResize();
  const prev = RD.sweep;
  RD.sweep = (RD.sweep + 80 * dt) % 360;
  const now = Date.now(), [clat, clon] = rdCenter();
  const kx = 111.32 * Math.cos(clat * R), ky = 110.574;
  for (const rec of RD.planes.values()) {
    const tg = rdPos(rec, now);
    if (!rec.cur) rec.cur = tg;
    else {
      const f = 1 - Math.exp(-dt / 0.4);
      rec.cur.lat += (tg.lat - rec.cur.lat) * f; rec.cur.lon += (tg.lon - rec.cur.lon) * f;
    }
    rec.x = (rec.cur.lon - clon) * kx; rec.y = (rec.cur.lat - clat) * ky;
    rec.km = Math.hypot(rec.x, rec.y);
    const brg = (Math.atan2(rec.x, rec.y) / R + 360) % 360;
    if (rec.km <= 100 && dt > 0 && angIn(brg, prev, RD.sweep)) rec.lit = 1;
    rec.lit = (rec.lit || 0) * Math.exp(-dt / 0.9);
  }
  if (RD.view === 'radar') rdDraw(); else rdMapSync();
  RD.raf = requestAnimationFrame(rdFrame);
}
function rdCell(lab, v) { return h('div', { class: 'rd-cell' }, h('div', { class: 'small' }, lab), h('div', { class: 'mid' }, v)); }
function rdCard(rec) {
  const [clat, clon] = rdCenter();
  const km = hav(clat, clon, rec.lat, rec.lon);
  const arrow = rec.vr > 0.5 ? '↑ urcă' : rec.vr < -0.5 ? '↓ coboară' : '→ zbor orizontal';
  hmCard(RD.app, body => {
    body.append(
      h('div', { class: 'hm-ct' }, rec.call || 'fără indicativ'),
      h('div', { class: 'sub' }, rec.country || ''),
      h('div', { class: 'rd-grid' },
        rdCell('altitudine', rec.ground ? 'la sol' : (rec.alt == null ? '—' : Math.round(rec.alt) + ' m' + (rec.alt != null ? ' · ' + Math.round(rec.alt * 3.28084) + ' ft' : ''))),
        rdCell('viteză', Math.round(rec.vel * 3.6) + ' km/h'),
        rdCell('verticală', arrow),
        rdCell('distanța față de tine', hmKm(km))),
      h('div', { class: 'hm-row' }, rec.call
        ? h('a', { class: 'btn acc', href: 'https://www.flightradar24.com/' + encodeURIComponent(rec.call), target: '_blank', rel: 'noopener' }, 'flightradar24')
        : h('span', { class: 'sub' }, 'fără indicativ, fără link')));
  });
}
register({
  id: 'radar', name: 'Radar avioane', icon: 'plane', color: '#004050',
  build(el, st) {
    RD.app = el; RD.mapInit = false; RD.mk = new Map();
    const scope = h('div', { class: 'hm-full', style: { background: '#020d08' } });
    const cv = h('canvas', { class: 'rd-cv' });
    scope.append(cv);
    RD.cv = cv; RD.ctx = cv.getContext('2d');
    RD.W = 0; RD.H = 0;
    const mapHost = h('div', { class: 'hm-full' });
    const listBox = h('div');
    RD.listFn = () => {
      const [clat, clon] = rdCenter();
      const l = [...RD.planes.values()].map(p => ({ p, km: hav(clat, clon, p.lat, p.lon) })).sort((a, b) => a.km - b.km).slice(0, 60);
      if (!l.length) { listBox.replaceChildren(emptyState({ icon: 'plane', title: 'cer liber', text: RD.err ? 'Nu am putut afla avioanele acum. Încearcă din nou.' : 'Niciun avion în zonă în acest moment.', color: '#004050', action: { label: 'actualizează', run: () => rdFetch(true) } })); return; }
      listBox.replaceChildren(...l.map(({ p, km }) => h('button', { class: 'item', onclick: () => rdCard(p) },
        h('span', { class: 'sq', style: { background: '#004050' }, html: ic('plane', '') }),
        h('span', { class: 'tx' }, h('div', { class: 't1' }, p.call || 'fără indicativ'),
          h('div', { class: 't2' }, hmKm(km) + ' · ' + (p.ground ? 'la sol' : p.alt == null ? '—' : Math.round(p.alt) + ' m') + ' · ' + Math.round(p.vel * 3.6) + ' km/h' + (p.country ? ' · ' + p.country : ''))))));
    };
    RD.M = hmMapCreate(mapHost, {});
    RD.M.setView(BUC[0], BUC[1], 7);
    RD.stat = h('div', { class: 'hm-stat' }, 'încarc avioanele…');
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect();
      const rec = rdPickAt(e.clientX - r.left, e.clientY - r.top);
      if (rec) rdCard(rec);
    });
    const pv = pivot('RADAR AVIOANE', [
      { title: 'radar', el: scope, onShow: () => { RD.view = 'radar'; } },
      { title: 'lista', el: listBox, onShow: () => { RD.view = 'lista'; RD.listFn(); } },
      { title: 'hartă', el: mapHost, onShow: () => {
        RD.view = 'map';
        if (!RD.mapInit) { RD.mapInit = true; const c = rdCenter(); RD.M.setView(c[0], c[1], 7); }
        rdMapSync();
      } },
    ]);
    el.append(pv, RD.stat, appbar([
      { icon: 'locate', label: 'centrează', run: () => {
        geoAskOri();
        if (!GEO.pos) toast('Caut locația ta…');
        const c = rdCenter();
        RD.M.flyTo(c[0], c[1], 7);
      } },
      { icon: 'refresh', label: 'actualizează', run: () => rdFetch(true) },
    ]));
    rdStatus();
  },
  show(el) {
    RD.on = true; RD.lastTs = 0;
    geoUse('radar');
    cancelAnimationFrame(RD.raf);
    RD.raf = requestAnimationFrame(rdFrame);
    clearInterval(RD.timer);
    RD.timer = setInterval(() => rdFetch(false), 3000);
    rdFetch(false);
    rdStatus();
  },
  hide() {
    RD.on = false;
    cancelAnimationFrame(RD.raf); clearInterval(RD.timer);
    geoFree('radar');
    if (RD.M) RD.M.pause();
  },
  kill() {
    RD.on = false;
    cancelAnimationFrame(RD.raf); clearInterval(RD.timer);
    geoFree('radar');
    if (RD.M) RD.M.destroy();
    RD.M = null; RD.cv = null; RD.ctx = null; RD.stat = null; RD.mk = new Map();
  },
  live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    rdFetch(false);
    const [clat, clon] = rdCenter();
    const list = [...RD.planes.values()].map(p => ({ p, km: hav(clat, clon, p.lat, p.lon) })).sort((a, b) => a.km - b.km);
    const n = list.length, near = list[0];
    L.tile.dataset.hdg = near ? (near.p.trk ?? '') : '';   // avionul mic de pe placă (lib/vii.js)
    const key = n + '|' + (near ? near.p.id + Math.round(near.km) : '');
    if (L._k === key) return;
    L._k = key;
    if (!L._rb) {
      L._rb = true;
      const b = WG.btn('refresh', 'actualizează', () => { rdFetch(true); toast('Caut avioanele…'); });
      b.style.cssText = 'position:absolute;right:8px;bottom:26px;z-index:3;background:rgba(0,0,0,.5)';
      L.tile.append(b);
    }
    L.tile.querySelector('.badge').textContent = n || '';
    const kx = 111.32 * Math.cos(clat * R);
    const dots = list.filter(q => q.km <= 100).slice(0, 14).map(q => {
      const x = (q.p.lon - clon) * kx, y = (q.p.lat - clat) * 110.574;
      return h('i', { class: 'rd-ld', style: { left: (50 + x / 100 * 50) + '%', top: (50 - y / 100 * 50) + '%' } });
    });
    L.front.replaceChildren(h('div', { class: 'rd-lw' },
      h('div', { class: 'rd-lf' }, h('div', { class: 'rd-lsw' }), ...dots),
      h('div', { class: 'small rd-ln' }, n === 1 ? '1 avion deasupra ta' : n + ' avioane deasupra ta')));
    if (near) {
      L.back.replaceChildren(h('div', { class: 'small' }, 'cel mai apropiat'), h('div', { class: 'mid clip' }, near.p.call || 'fără indicativ'),
        h('div', { class: 'small' }, hmKm(near.km) + (near.p.alt != null ? ' · ' + Math.round(near.p.alt) + ' m' : '')));
      L.hasBack = true;
    } else L.hasBack = false;
  },
});

// =====================================================================
// CUTREMURE — USGS + EMSC, liste pe magnitudine, hartă cu unde, seismogramă
// =====================================================================
const CU = { all: [], ro: [], at: 0, busy: false, err: null, M: null, mk: [], seis: 0, view: 'ro', off: null };
const CU_USGS = ['https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson'];
const CU_EMSC = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=100&minlat=43&maxlat=48.5&minlon=20&maxlon=30.5';
const cuTime = s => Date.parse(String(s).replace(/(\.\d{3})\d+/, '$1'));
const cuMag = m => m.toFixed(1).replace('.', ',');
const cuCol = m => (m < 3 ? '#00a300' : m < 4.5 ? '#e3c800' : m < 6 ? '#fa6800' : '#e51400');
const cuFg = m => (m >= 3 && m < 4.5 ? '#111' : '#fff');
const cuDepth = d => (d == null || isNaN(d) ? '—' : Math.round(d) + ' km');
const cuInRo = e => e.lat >= 43 && e.lat <= 48.5 && e.lon >= 20 && e.lon <= 30.5;
function cuParseUsgs(txt) {
  return (JSON.parse(txt).features || []).map(f => {
    const p = f.properties, c = f.geometry.coordinates;
    return { id: 'u' + f.id, mag: +p.mag, place: p.place || '', t: p.time, lat: c[1], lon: c[0], depth: c[2], src: 'USGS', url: p.url };
  }).filter(e => !isNaN(e.mag));
}
function cuParseEmsc(txt) {
  return (JSON.parse(txt).features || []).map(f => {
    const p = f.properties, c = f.geometry.coordinates;
    return { id: 'e' + f.id, mag: +p.mag, place: p.flynn_region || '', t: cuTime(p.time), lat: c[1], lon: c[0], depth: p.depth, src: 'EMSC',
      url: 'https://www.seismicportal.eu/eventdetails.html?unid=' + encodeURIComponent(p.unid || f.id) };
  }).filter(e => !isNaN(e.mag) && !isNaN(e.t));
}
function cuMerge(usgs, emsc) {
  const out = usgs.slice();
  for (const e of emsc) {
    const dup = out.some(o => Math.abs(o.t - e.t) < 90000 && Math.abs(o.lat - e.lat) < 0.6 && Math.abs(o.lon - e.lon) < 0.6);
    if (!dup) out.push(e);
  }
  return out.sort((a, b) => b.t - a.t);
}
// Verificare la 5 minute (throttled), din live; notificare pentru cutremure noi ≥ 3,5 în România.
function cuNotify() {
  const maxT = CU.ro.reduce((m, e) => Math.max(m, e.t), 0);
  if (!maxT) return;
  if (prefs.cutremur_ultim == null) { prefs.cutremur_ultim = maxT; savePrefs(); return; }
  const fresh = CU.ro.filter(e => e.t > prefs.cutremur_ultim && e.mag >= (prefs.cutremur_alerta || 3.5)).sort((a, b) => a.t - b.t);
  if (maxT > prefs.cutremur_ultim) { prefs.cutremur_ultim = maxT; savePrefs(); }
  for (const e of fresh) notify('Cutremur în România', `M ${cuMag(e.mag)} · ${e.place}`);
}
async function cuLoad(force) {
  if (CU.busy) return;
  if (!force && Date.now() - CU.at < 300000) return;
  CU.busy = true; CU.at = Date.now();
  const [a, b, c] = await Promise.allSettled([hmGet(CU_USGS[0]), hmGet(CU_USGS[1]), hmGet(CU_EMSC)]);
  CU.busy = false;
  const usgs = [], emsc = [];
  const safe = (fn, v) => { try { return fn(v); } catch { return []; } };
  if (a.status === 'fulfilled') usgs.push(...safe(cuParseUsgs, a.value));
  if (b.status === 'fulfilled') usgs.push(...safe(cuParseUsgs, b.value));
  if (c.status === 'fulfilled') emsc.push(...safe(cuParseEmsc, c.value));
  if (!usgs.length && !emsc.length) { CU.err = hmMsg((a.reason || b.reason || c.reason)); return; }
  CU.err = null;
  CU.all = cuMerge(usgs, emsc);
  CU.ro = CU.all.filter(cuInRo);
  cuNotify();
  if (CU.M) cuMapSync();
  if (CU.onData) CU.onData();
}
function cuMapSync() {
  if (!CU.M) return;
  for (const m of CU.mk) m.remove();
  CU.mk = [];
  const now = Date.now();
  for (const e of CU.all) {
    const r = clampN(e.mag * 4 + 8, 12, 110), col = cuCol(e.mag);
    const hot = now - e.t < 6 * 3600000;
    const nd = h('div', { class: 'cu-q' + (hot ? ' hot' : ''), style: { color: col } },
      h('i', { class: 'cu-r', style: { width: 2 * r + 'px', height: 2 * r + 'px', borderColor: col } }),
      h('i', { class: 'cu-r r2', style: { width: 2 * r + 'px', height: 2 * r + 'px', borderColor: col } }),
      h('i', { class: 'cu-c', style: { background: col } }),
      h('b', { class: 'cu-hit', onclick: () => cuCard(e) }));
    CU.mk.push(CU.M.addMarker(e.lat, e.lon, nd, { anchor: 'c' }));
  }
  CU.M.refresh();
}
const cuMin = () => prefs.cutremur_min || 0;
function cuList(box, arr, empty) {
  const tot = arr.length;
  arr = arr.filter(e => e.mag >= cuMin());
  const day = Date.now() - 86400000, a24 = arr.filter(e => e.t >= day), mx = a24.sort((a, b) => b.mag - a.mag)[0];
  const chips = h('div', { class: 'cu-chips' }, ...[[0, 'toate'], [2.5, '≥ 2,5'], [3.5, '≥ 3,5'], [4.5, '≥ 4,5']].map(([v, n]) =>
    h('button', { class: 'cu-chip' + (cuMin() === v ? ' on' : ''), onclick: () => { prefs.cutremur_min = v; savePrefs(); cuList(box, CU.view === 'lume' ? CU.all : CU.ro, empty); } }, n)));
  const stat = h('div', { class: 'cu-stat' }, ...(a24.length ? [h('b', {}, String(a24.length)), ' în ultimele 24 de ore' + (mx ? ' · cel mai mare ' + cuMag(mx.mag) : '')] : ['niciun cutremur în ultimele 24 de ore']));
  if (!arr.length) { box.replaceChildren(chips, tot ? h('div', { class: 'empty' }, 'niciun cutremur de această magnitudine.') : emptyState({ icon: 'quake', title: 'liniște', text: empty, color: '#b91d47', action: { label: 'actualizează', run: () => cuLoad(true) } })); return; }
  box.replaceChildren(chips, stat, ...arr.slice(0, 150).map(e => h('button', { class: 'item', onclick: () => cuCard(e) },
    h('span', { class: 'sq cu-sq', style: { background: cuCol(e.mag), color: cuFg(e.mag) } }, cuMag(e.mag)),
    h('span', { class: 'tx' }, h('div', { class: 't1' }, e.place || 'cutremur'), h('div', { class: 't2' }, hmAgo(e.t) + ' · adâncime ' + cuDepth(e.depth))))));
  hmStagger(box);
}
function cuTrace(e, n, fs) {
  let s = (Math.abs(Math.round(e.lat * 1000)) * 7 + Math.abs(Math.round(e.lon * 1000)) * 13 + 17) % 2147483647 || 1;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const buf = new Float32Array(n), amp = Math.pow(10, (e.mag - 3) / 1.5), on = 2 * fs;
  for (let i = 0; i < n; i++) {
    const t = i / fs, dt = i - on;
    const env = dt < 0 ? 0 : amp * Math.exp(-dt / fs / (1.2 + e.mag * 0.35)) * (dt < 20 ? dt / 20 : 1);
    const f1 = 2.2 + 0.2 * Math.sin(t * 0.7);
    const sig = Math.sin(2 * Math.PI * f1 * t) * 0.7 + Math.sin(2 * Math.PI * 4.6 * t + 1.3) * 0.5;
    buf[i] = (rnd() * 2 - 1) * (0.06 + 0.04 * amp) + env * sig;
  }
  return buf;
}
// seismogramă derulată pe canvas; întoarce funcția de oprire
function cuSeis(cv, e) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = 120;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fs = 100, n = fs * 60, buf = cuTrace(e, n, fs), K = H * 0.42 / 8, col = cuCol(e.mag);
  const t0 = performance.now(), win = 6;
  let raf = 0;
  const loop = now => {
    const tt = (now - t0) / 1000;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
    c.strokeStyle = col; c.lineWidth = 1.4;
    c.beginPath();
    for (let x = 0; x <= W; x += 2) {
      let i = Math.floor((tt - win + x / W * win) * fs) % n;
      if (i < 0) i += n;
      const y = H / 2 - buf[i] * K;
      if (x) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.stroke();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}
function cuCard(e) {
  const host = CU.app;
  if (!host) return;
  let stopSeis = null;
  hmCard(host, body => {
    const cv = h('canvas', { class: 'cu-seis' });
    const dist = GEO.pos ? hmKm(hav(GEO.pos.lat, GEO.pos.lon, e.lat, e.lon)) + ' de tine' : '';
    body.append(
      h('div', { class: 'cu-big', style: { color: cuCol(e.mag) } }, cuMag(e.mag)),
      h('div', { class: 'hm-ct' }, e.place || 'cutremur'),
      h('div', { class: 'sub' }, cuWhen(e.t) + ' · adâncime ' + cuDepth(e.depth)),
      dist ? h('div', { class: 'sub' }, dist) : h('span'),
      cv,
      h('div', { class: 'hm-row' }, h('a', { class: 'btn', href: e.url, target: '_blank', rel: 'noopener' }, 'detalii'), h('span', { class: 'sub' }, 'sursa: ' + e.src)));
    stopSeis = cuSeis(cv, e);
  }, () => { if (stopSeis) stopSeis(); });
}
document.head.append(h('style', {}, `
.cu-chips { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 10px; scrollbar-width: none; }
.cu-chip { flex: none; min-height: 44px; padding: 0 16px; border: 1px solid var(--line); font-size: 16px; transition: transform .15s; }
.cu-chip:active { transform: scale(.94); }
.cu-chip.on { background: #b91d47; border-color: #b91d47; color: #fff; }
.cu-stat { font-size: 15px; color: var(--sub); padding: 0 0 10px; }
.cu-stat b { font-size: 26px; font-weight: 300; color: var(--fg); }
.hm-dist { font-size: 12px; color: var(--accent); margin-left: 6px; }
`));
const cuWhen = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
register({
  id: 'cutremure', name: 'Cutremure', icon: 'quake', color: '#b91d47',
  build(el, st) {
    CU.app = el;
    const roBox = h('div'), luBox = h('div');
    const mapHost = h('div', { class: 'hm-full' });
    CU.M = hmMapCreate(mapHost, { onTap: () => {} });
    CU.M.setView(45.5, 24, 5);
    CU.mk = [];
    CU.onData = () => { if (CU.view === 'ro') cuList(roBox, CU.ro, 'niciun cutremur în România în ultimele zile.'); else if (CU.view === 'lume') cuList(luBox, CU.all, 'niciun cutremur recent.'); };
    const pv = pivot('CUTREMURE', [
      { title: 'românia', el: roBox, onShow: () => { CU.view = 'ro'; cuList(roBox, CU.ro, 'se încarcă…'); cuLoad(false); } },
      { title: 'lume', el: luBox, onShow: () => { CU.view = 'lume'; cuList(luBox, CU.all, 'se încarcă…'); cuLoad(false); } },
      { title: 'hartă', el: mapHost, onShow: () => { CU.view = 'map'; cuMapSync(); CU.M.refresh(); cuLoad(false); } },
    ]);
    el.append(pv, appbar([
      { icon: 'refresh', label: 'actualizează', run: () => cuLoad(true) },
      { icon: 'bell', label: 'alertă', run: () => sheet('anunță-mă pentru cutremure în România de la magnitudinea', [
        ...[3, 3.5, 4, 5].map(v => ({ label: (prefs.cutremur_alerta || 3.5) === v ? '✓ ' + cuMag(v) : cuMag(v), run: () => { prefs.cutremur_alerta = v; savePrefs(); toast('Alertă de la M ' + cuMag(v)); } })),
        { label: 'fără alerte', run: () => { prefs.cutremur_alerta = 99; savePrefs(); toast('Alertele sunt oprite.'); } }]) },
    ]));
    cuLoad(false);
  },
  show() { cuLoad(false); if (CU.M) CU.M.refresh(); },
  hide() { if (CU.M) CU.M.pause(); },
  kill() { if (CU.M) CU.M.destroy(); CU.M = null; CU.mk = []; CU.onData = null; CU.app = null; },
  live(L) {
    cuLoad(false);
    const top = CU.ro[0], day = Date.now() - 86400000, n24 = CU.ro.filter(e => e.t >= day).length;
    if (top) Object.assign(L.tile.dataset, { mag: top.mag, ev: top.id });   // seismograful plăcii (lib/vii.js)
    L.tile.querySelector('.badge').textContent = n24 || '';
    const key = (top ? top.id : (CU.err ? 'err' : 'none')) + '|' + L.size + '|' + n24;
    if (L.size === 's') { L.hasBack = false; return; }
    if (L._k !== key) {
      L._k = key;
      if (top) L.front.replaceChildren(WG.box(
        WG.row(WG.sp(h('div', { class: 'wg-k' }, 'ultimul cutremur în România')), L.size === 'w' ? WG.btn('refresh', 'actualizează', () => { cuLoad(true).then(() => { L._k = ''; APPS.cutremure.live(L); }); }) : null),
        h('div', { class: 'wg-row' }, h('div', { class: 'wg-v', style: { fontSize: '44px', color: cuCol(top.mag) === '#00a300' ? '#9be89b' : '#fff', fontWeight: 300 } }, cuMag(top.mag)),
          WG.sp(h('div', { class: 'wg-t' }, top.place || 'cutremur'), h('div', { class: 'wg-k' }, hmAgo(top.t) + ' · ' + cuDepth(top.depth) + (L.size === 'w' ? ' · ' + n24 + ' în 24 h' : ''))))));
      else L.front.replaceChildren(h('div', { class: 'mid' }, CU.err ? 'date indisponibile' : 'niciun cutremur recent'));
    }
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const big = CU.all.filter(e => e.t >= start.getTime()).sort((a, b) => b.mag - a.mag)[0];
    const bkey = big ? big.id : 'none';
    if (L._bk !== bkey) {
      L._bk = bkey;
      if (big) {
        L.back.replaceChildren(h('div', { class: 'small' }, 'cel mai mare azi'),
          h('div', { class: 'big', style: { color: cuCol(big.mag) } }, cuMag(big.mag)),
          h('div', { class: 'mid clip' }, big.place || 'cutremur'));
        L.hasBack = L.size === 'm';
      } else L.hasBack = false;
    }
  },
});
})();
