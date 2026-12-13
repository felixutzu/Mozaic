'use strict';
// Mozaic 2.0 — „Scena”: un cer adevărat în spatele interfeței.
// Soarele și Luna stau exact unde sunt pe cer acum, pentru orașul ales în Vremea (azimut + înălțime);
// culoarea cerului urmează înălțimea Soarelui (noapte → crepuscul → oră de aur → zi), stelele apar după apus,
// norii, ploaia și ninsoarea vin din vremea reală (Open-Meteo), munții au trei planuri cu perspectivă aeriană,
// iar noaptea se aprind luminile orașului. Se desenează pe un canvas, la cel mult 30 de cadre pe secundă,
// și stă pe loc când e deschisă o aplicație.
(() => {
const root = document.documentElement;
const wall = $('#wall2');
const cv = h('canvas', { id: 'scene2' });
wall.prepend(cv);
const ctx = cv.getContext('2d');
const rad = Math.PI / 180;

// ---------- astronomie ----------
const loc = () => prefs.vremeaOras || { lat: 44.43, lon: 26.1, name: 'București' };
let timeShift = 0;           // ore — pentru „plimbă-te prin zi”
const now = () => new Date(Date.now() + timeShift * 3600e3);
function sunPos(d = now()) {
  const { lat, lon } = loc();
  const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const decl = -23.44 * Math.cos(rad * 360 / 365 * (day + 10));
  const B = rad * 360 / 365 * (day - 81), eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solar = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + eot + 4 * lon;
  const ha = (solar / 4 - 180);
  return altAz(ha, decl, lat);
}
function altAz(haDeg, decl, lat) {
  const ha = haDeg * rad, dc = decl * rad, la = lat * rad;
  const sa = Math.sin(la) * Math.sin(dc) + Math.cos(la) * Math.cos(dc) * Math.cos(ha);
  const alt = Math.asin(sa);
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dc) * Math.cos(la)) / rad + 180;
  return { alt: alt / rad, az: (az + 360) % 360, ha: haDeg, decl };
}
function moonPhase(d = now()) { // 0 = lună nouă, .5 = lună plină
  const ref = Date.UTC(2000, 0, 6, 18, 14);
  return (((d - ref) / 864e5 / 29.530588) % 1 + 1) % 1;
}
function moonPos(d = now()) {
  const s = sunPos(d), ph = moonPhase(d);
  // Luna rămâne în urma Soarelui cu ~faza × 360°; declinația ei oscilează ±28° pe lună (aproximare vizuală)
  const decl = 18 * Math.sin(2 * Math.PI * (ph + 0.25));
  return { ...altAz(s.ha - ph * 360, decl, loc().lat), ph };
}
window.mzSun = { sunPos, moonPos, moonPhase };
window.mzWx = () => ({ ...wx, desc: WMO(wx.code) });

// ---------- culori ----------
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// [înălțimea Soarelui, sus, mijloc, orizont]
const SKY = [
  [-90, '#01020a', '#03061a', '#070c24'],
  [-18, '#01020a', '#050a22', '#0b1230'],
  [-12, '#040a24', '#0d1a4a', '#26285e'],
  [-6, '#0b1a4d', '#2a3a85', '#7a4d8a'],
  [-2, '#1a2f72', '#5b5fa8', '#ff8a5c'],
  [1, '#24479a', '#7d8fd0', '#ffae6b'],
  [5, '#2c62b8', '#83b2e6', '#ffd29a'],
  [12, '#2a6fd0', '#7fbaf0', '#cfe6ff'],
  [30, '#1f66d6', '#6aaef2', '#b9dcff'],
  [90, '#1a5fd6', '#5aa4f2', '#a8d4ff'],
];
function skyAt(alt) {
  let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
  const [a0, ...c0] = SKY[i], [a1, ...c1] = SKY[i + 1];
  const t = Math.max(0, Math.min(1, (alt - a0) / (a1 - a0)));
  return c0.map((c, k) => mix(hex(c), hex(c1[k]), t));
}

// ---------- vremea reală ----------
let wx = { cloud: 20, code: 0, wind: 8, temp: null, sunrise: null, sunset: null, t: 0 };
async function loadWx() {
  const { lat, lon } = loc();
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,cloud_cover,weather_code,wind_speed_10m,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1`);
    const j = await r.json();
    wx = { cloud: j.current.cloud_cover, code: j.current.weather_code, wind: j.current.wind_speed_10m, temp: Math.round(j.current.temperature_2m),
      sunrise: j.daily.sunrise[0].slice(11), sunset: j.daily.sunset[0].slice(11), t: Date.now() };
    buildClouds(); hero();
  } catch { /* fără vreme, cerul rămâne senin */ }
}
const WMO = c => c === 0 ? 'senin' : c <= 2 ? 'parțial noros' : c === 3 ? 'înnorat' : c <= 48 ? 'ceață' : c <= 57 ? 'burniță' : c <= 67 ? 'ploaie' : c <= 77 ? 'ninsoare' : c <= 82 ? 'averse' : c <= 86 ? 'ninsoare' : 'furtună';
const precip = () => { const c = wx.code; return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? 'rain' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : null; };

// ---------- dimensiuni ----------
let W = 0, H = 0, DPR = 1, HOR = 0;
function size() {
  DPR = Math.min(devicePixelRatio || 1, 1.25);
  W = wall.clientWidth; H = wall.clientHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  HOR = H * 0.56;
  buildStars(); buildHills(); buildClouds(); lastKey = '';
}

// ---------- stele ----------
let stars = [];
function buildStars() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  stars = Array.from({ length: Math.round(W * H / 2600) }, () => ({ x: rnd() * W, y: rnd() * HOR * 1.05, r: rnd() ** 3 * 1.5 + .3, p: rnd() * 6.28, s: .5 + rnd() * 2, c: rnd() < .15 ? [255, 214, 170] : rnd() < .3 ? [180, 205, 255] : [255, 255, 255] }));
}

// ---------- munți (trei planuri) + oraș ----------
let hills = [];
function ridge(seed, base, amp, rough, sharp) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = [[1, rnd() * 9], [2.3, rnd() * 9], [5.1, rnd() * 9], [11, rnd() * 9]];
  const pts = [];
  for (let x = -20; x <= W + 20; x += 4) {
    let y = 0, a = 1, n = 0;
    for (const [f, ph] of oct) { const v = Math.sin(x / W * Math.PI * f + ph); y += a * (sharp ? 1 - 2 * Math.abs(v) : v); n += a; a *= rough; }
    pts.push([x, base - (y / n * .5 + .5) * amp]);
  }
  return pts;
}
function buildHills() {
  hills = [
    { pts: ridge(11, HOR + H * .02, H * .2, .55, true), depth: .3, par: .25, snow: true },
    { pts: ridge(29, HOR + H * .09, H * .13, .5, true), depth: .62, par: .5 },
    { pts: ridge(53, HOR + H * .2, H * .09, .45), depth: 1, par: 1 },
  ];
  // orașul de pe ultimul plan: clădiri cu ferestre
  let s = 97; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  city = [];
  const near = hills[2].pts;
  for (let x = W * .52; x < W * 1.02; x += 7 + rnd() * 9) {
    const gy = near[Math.max(0, Math.min(near.length - 1, Math.round((x + 20) / 4)))][1];
    const bw = 8 + rnd() * 14, bh = 14 + rnd() ** 2 * H * .1;
    const win = [];
    for (let wy = 4; wy < bh - 3; wy += 5) for (let wxx = 2; wxx < bw - 2; wxx += 4) if (rnd() < .42) win.push([wxx, wy, rnd()]);
    city.push({ x, y: gy + 4, w: bw, h: bh, win });
  }
}
let city = [];

// ---------- nori ----------
let clouds = [], cloudSprites = [];
function makeSprite(seed) {
  // cumulus: bază plată, umflături mari la mijloc, umbră dedesubt
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const w = 420, hh = 180, base = 140, c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d');
  g.filter = 'blur(1.5px)';
  const puffs = [];
  for (let i = 0; i < 22; i++) {
    const u = rnd(), x = 50 + u * (w - 100), mid = Math.sin(u * Math.PI);
    const r = 16 + mid * (26 + rnd() * 30);
    puffs.push([x, base - r * (.55 + rnd() * .35) - mid * 18, r]);
  }
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.75, '#f3f6fb'); gr.addColorStop(1, '#dfe6f0');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.filter = 'none';
  g.globalCompositeOperation = 'destination-out'; g.fillRect(0, base, w, hh);           // bază plată
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, base - 70, 0, base);
  sh.addColorStop(0, 'rgba(120,135,165,0)'); sh.addColorStop(1, 'rgba(120,135,165,.55)');
  g.fillStyle = sh; g.fillRect(0, 0, w, hh);
  return c;
}
function buildClouds() {
  if (!cloudSprites.length) cloudSprites = [3, 17, 41, 73, 101].map(makeSprite);
  const n = wx.cloud < 8 ? 1 : Math.round(2 + (wx.cloud / 100) * 10);
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  clouds = Array.from({ length: n }, (_, i) => ({ x: rnd() * (W + 300) - 150, y: HOR * (.12 + rnd() * .6), sc: .35 + rnd() * .55, sp: .12 + rnd() * .3, spr: cloudSprites[i % cloudSprites.length], a: .75 + rnd() * .25 }));
}

// ---------- precipitații și stele căzătoare ----------
let drops = [];
function ensureDrops(kind) {
  const want = kind ? Math.round(W * H / (kind === 'snow' ? 3500 : 2200)) : 0;
  while (drops.length < want) drops.push({ x: Math.random() * W, y: Math.random() * H, v: kind === 'snow' ? .6 + Math.random() : 9 + Math.random() * 6, r: Math.random() * 2 + .8, p: Math.random() * 6 });
  drops.length = want;
}
let meteor = null, nextMeteor = performance.now() + 6000;

// ---------- desenarea ----------
let lastKey = '', bg = null;
const mapX = az => { let a = ((az - 180 + 540) % 360) - 180; return W / 2 + (a / 115) * (W * .55); };   // sud = mijloc
const mapY = alt => HOR - (alt / 70) * HOR * .92;
let scroll = 0, tilt = 0;
function staticLayer(sun, sky) {
  // cerul și munții se recalculează doar când se schimbă culoarea (o dată pe minut)
  const key = [Math.round(sun.alt * 4), Math.round(sun.az), W, H, wx.cloud].join();
  if (key === lastKey && bg) return bg;
  lastKey = key;
  bg = bg || document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const g = bg.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grey = Math.min(1, wx.cloud / 100) * .45;
  const [top, mid, hor] = sky.map(c => mix(c, [Math.max(...c) * .55, Math.max(...c) * .58, Math.max(...c) * .62].map(Math.round), grey));
  const gr = g.createLinearGradient(0, 0, 0, HOR);
  gr.addColorStop(0, css(top)); gr.addColorStop(.62, css(mid)); gr.addColorStop(1, css(hor));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // strălucirea de la orizont spre Soare (răsărit / apus)
  if (sun.alt > -12 && sun.alt < 14) {
    const k = 1 - Math.abs(sun.alt - 0) / 14, sx = mapX(sun.az);
    const gl = g.createRadialGradient(sx, HOR, 0, sx, HOR, W * 1.1);
    gl.addColorStop(0, `rgba(255,150,80,${.55 * k})`); gl.addColorStop(.35, `rgba(255,110,90,${.25 * k})`); gl.addColorStop(1, 'rgba(255,100,80,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
  }
  return bg;
}
function hillColor(sky, depth, sun) {
  const night = Math.max(0, Math.min(1, (-sun.alt + 2) / 14));
  const far = mix(sky[2], sky[1], .3);                       // perspectiva aeriană: planul îndepărtat ia culoarea orizontului
  const nearC = mix([22, 30, 48], [4, 6, 14], night);
  return mix(far, nearC, depth * .9 + .1);
}
let t0 = performance.now(), last = 0, running = false, gen = 0;
// fluiditate întâi: cerul se mișcă lent, 12 cadre/s ajung — și următorul cadru se cere abia după ~80 ms
// (nu 60 de treziri pe secundă din care 48 nu desenează nimic)
const go = g => requestAnimationFrame(t => frame(t, g));
function frame(t, g = gen) {
  if (!running || g !== gen) return;
  const gap = root.dataset.perf ? 80 : 40;
  if (root.dataset.perf) setTimeout(() => { if (running && g === gen) go(g); }, Math.max(0, gap - 12));
  else go(g);
  if (t - last < gap - 14) return;
  if (!W || !H || !cv.width) { if (wall.clientWidth) { try { size(); } catch { /* */ } } return; }
  const dt = Math.min(100, t - last); last = t;
  const sun = sunPos(), moon = moonPos(), sky = skyAt(sun.alt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(staticLayer(sun, sky), 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const night = Math.max(0, Math.min(1, (-sun.alt - 2) / 12));
  const clear = 1 - wx.cloud / 110;
  const py = 0, px = 0;
  // stele
  if (night > .02) {
    for (const s of stars) {
      const tw = .55 + .45 * Math.sin(t / 1000 * s.s + s.p);
      ctx.fillStyle = css(s.c, night * clear * tw * (s.r > 1.2 ? 1 : .8));
      ctx.beginPath(); ctx.arc(s.x + px * .2, s.y + py * .2, s.r, 0, 7); ctx.fill();
    }
    // stea căzătoare
    if (!meteor && t > nextMeteor && night > .6) meteor = { x: Math.random() * W * .8 + W * .2, y: Math.random() * HOR * .4, l: 0 };
    if (meteor) {
      meteor.l += dt / 700;
      const L = meteor.l, x = meteor.x - L * 260, y = meteor.y + L * 120;
      const gm = ctx.createLinearGradient(x, y, x + 90, y - 42);
      gm.addColorStop(0, `rgba(255,255,255,${.9 * (1 - L)})`); gm.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gm; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90, y - 42); ctx.stroke();
      if (L >= 1) { meteor = null; nextMeteor = t + 9000 + Math.random() * 20000; }
    }
  }
  // Luna
  if (moon.alt > -4) {
    const mx = mapX(moon.az) + px * .4, my = mapY(moon.alt) + py * .4, R = Math.min(W, H) * .045;
    const halo = ctx.createRadialGradient(mx, my, R, mx, my, R * 6);
    halo.addColorStop(0, `rgba(220,230,255,${.25 * (night * .8 + .2) * clear})`); halo.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, R * 6, 0, 7); ctx.fill();
    ctx.save(); ctx.globalAlpha = .35 + night * .65;
    ctx.fillStyle = `rgba(40,45,70,${.55 * night})`; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fill();
    // partea luminată după fază
    const ph = moon.ph, k = Math.cos(ph * 2 * Math.PI);   // 1 nouă, -1 plină
    ctx.fillStyle = '#f4f1e6'; ctx.beginPath();
    const waxing = ph < .5;
    ctx.arc(mx, my, R, -Math.PI / 2, Math.PI / 2, !waxing);
    ctx.ellipse(mx, my, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === waxing ? true : false);
    ctx.fill();
    ctx.restore();
  }
  // Soarele
  if (sun.alt > -3) {
    const sx = mapX(sun.az) + px * .4, sy = mapY(sun.alt) + py * .4, R = Math.min(W, H) * .05;
    const low = Math.max(0, Math.min(1, 1 - sun.alt / 18));
    const core = mix([255, 252, 235], [255, 150, 70], low);
    const g1 = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 9);
    g1.addColorStop(0, css(core, .55 * clear + .1)); g1.addColorStop(.12, css(core, .3 * clear + .05)); g1.addColorStop(1, css(core, 0));
    ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(sx, sy, R * 9, 0, 7); ctx.fill();
    // raze care se rotesc încet
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(t / 40000);
    ctx.globalAlpha = .12 * clear;
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); const gr = ctx.createLinearGradient(0, 0, R * 7, 0); gr.addColorStop(0, css(core, 1)); gr.addColorStop(1, css(core, 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 7, -R * .5); ctx.lineTo(R * 7, R * .5); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = css(mix(core, [255, 255, 255], .5), clear * .9 + .1); ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
  }
  // nori
  const day = 1 - night;
  for (const c of clouds) {
    c.x += c.sp * (1 + wx.wind / 25) * dt / 33;
    if (c.x > W + 40) c.x = -420 * c.sc;
    ctx.save(); ctx.globalAlpha = c.a * (.25 + .75 * day); if (night > .5) ctx.filter = 'brightness(.35)';
    ctx.drawImage(c.spr, c.x + px * .6, c.y + py * .6, 420 * c.sc, 180 * c.sc);
    ctx.restore();
  }
  // munți
  hills.forEach((hl, i) => {
    const off = py * hl.par * 2 + px * hl.par;
    const col = hillColor(sky, hl.depth, sun);
    const gr = ctx.createLinearGradient(0, HOR - H * .2, 0, H);
    gr.addColorStop(0, css(mix(col, [255, 255, 255], .04 * (1 - i / 2)))); gr.addColorStop(1, css(mix(col, [0, 0, 0], .35)));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-20, H);
    for (const [x, y] of hl.pts) ctx.lineTo(x + off * .3, y + off);
    ctx.lineTo(W + 20, H); ctx.fill();
    if (hl.snow && [11, 0, 1, 2].includes(now().getMonth())) {
      ctx.save(); ctx.clip();
      const top = Math.min(...hl.pts.map(p => p[1]));
      const sg = ctx.createLinearGradient(0, top + off, 0, top + off + H * .05);
      const sc = mix([255, 255, 255], sky[2], .25 + night * .6);
      sg.addColorStop(0, css(sc, .6)); sg.addColorStop(.5, css(sc, .25)); sg.addColorStop(1, css(sc, 0));
      ctx.fillStyle = sg; ctx.fillRect(0, top + off, W, H * .08); ctx.restore();
    }
    // ceața dintre planuri
    if (i < 2) { const f = ctx.createLinearGradient(0, HOR, 0, HOR + H * .25); f.addColorStop(0, css(sky[2], 0)); f.addColorStop(1, css(sky[2], .18 * (1 - night * .6))); ctx.fillStyle = f; ctx.fillRect(0, HOR - H * .05, W, H * .4); }
  });
  // orașul și ferestrele aprinse
  const lit = Math.max(0, Math.min(1, (-sun.alt + 4) / 10));
  const nearOff = py * 2 + px;
  const bcol = hillColor(sky, 1, sun);
  for (const b of city) {
    const bx = b.x + nearOff * .3, by = b.y + nearOff - b.h;
    ctx.fillStyle = css(mix(bcol, [0, 0, 0], .2)); ctx.fillRect(bx, by, b.w, b.h);
    if (lit > .05) for (const [wx2, wy, r] of b.win) {
      if (r > lit * .9) continue;
      const flick = r < .03 ? .5 + .5 * Math.sin(t / 300 + r * 99) : 1;
      ctx.fillStyle = `rgba(255,${200 + r * 40 | 0},${120 + r * 60 | 0},${.85 * lit * flick})`; ctx.fillRect(bx + wx2, by + wy, 2, 2.4);
    }
  }
  // ploaie / ninsoare
  const pk = precip(); ensureDrops(pk);
  if (pk === 'rain') {
    ctx.strokeStyle = `rgba(200,215,255,${.35 * day + .2})`; ctx.lineWidth = 1; ctx.beginPath();
    for (const d of drops) { d.y += d.v * dt / 33; d.x -= 1.5; if (d.y > H) { d.y = -10; d.x = Math.random() * W + 40; } ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 2.5, d.y - 12); }
    ctx.stroke();
  } else if (pk === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const d of drops) { d.y += d.v * dt / 33; d.x += Math.sin(t / 900 + d.p) * .5; if (d.y > H) { d.y = -5; d.x = Math.random() * W; } ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); }
  }
  // umbrire progresivă când derulezi plăcile peste cer
  const dim = Math.min(.55, scroll / 900);
  if (dim > 0) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
  // accentul urmează cerul
  if (t - lastAcc > 5000) { lastAcc = t; tellAccent(sun); }
}
let lastAcc = 0;
function tellAccent(sun) {
  if (!active() || !root.classList.contains('v2') || (prefs.v2acc && prefs.v2acc !== 'auto')) return;
  const a = sun.alt;
  const acc = a < -8 ? '#8b7bff' : a < 0 ? '#ff6f61' : a < 10 ? '#ff9f1c' : '#2d8cff';
  root.style.setProperty('--accent', acc);
}

// ---------- pornire / oprire ----------
const active = () => prefs.cer !== false && (!root.classList.contains('v2') || (prefs.v2wall || 'cer') === 'cer');
function wanted() {
  if (!active() || document.hidden) return false;
  const lockOn = !$('#lock').classList.contains('hidden');
  return lockOn || !current || timeShift !== 0;
}
function sync() {
  wall.classList.toggle('scene-on', active()); root.classList.toggle('sky', active()); root.classList.toggle('v2-scene', active() && root.classList.contains('v2'));
  const w = wanted();
  if (w && !running) { running = true; last = 0; go(++gen); }
  if (!w) running = false;
}
new ResizeObserver(() => { if (wall.clientWidth) { try { size(); } catch { /* */ } } }).observe(wall);
document.addEventListener('visibilitychange', sync);
setInterval(sync, 700);
const _apply = window.applyV2;
window.applyV2 = function () { _apply(); sync(); };
const _save = savePrefs; savePrefs = function () { _save.apply(this, arguments); sync(); hero(); };

// ---------- ecranul de start: cerul ca scenă ----------
const heroEl = h('div', { id: 'hero2', onclick: () => openApp('soare') },
  h('div', { class: 'h-time' }), h('div', { class: 'h-day' }), h('div', { class: 'h-wx' }));
$('#start').prepend(heroEl);
let wxI = 0;
function rollText(el, txt) {
  const old = el.dataset.v || '';
  if (old === txt) return;
  el.dataset.v = txt;
  el.replaceChildren(...[...txt].map((ch, i) => {
    const sp = h('span', { class: 'dg' }, ch);
    if (old && old[i] !== ch) sp.animate([{ transform: 'translateY(-70%)', opacity: 0, filter: 'blur(4px)' }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 650, delay: i * 40, easing: 'cubic-bezier(.2,1.3,.3,1)', fill: 'backwards' });
    return sp;
  }));
}
function hero() {
  const d = new Date();
  rollText(heroEl.querySelector('.h-time'), pad(d.getHours()) + ':' + pad(d.getMinutes()));
  heroEl.querySelector('.h-day').textContent = `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]}`;
  const s = sunPos(new Date()), parts = [];
  if (wx.temp != null) parts.push(`${wx.temp}° · ${WMO(wx.code)}`);
  if (wx.sunrise) parts.push(s.alt > 0 ? `☀ apus la ${wx.sunset}` : `☀ răsărit la ${wx.sunrise}`);
  if (wx.wind != null && wx.t) parts.push(`vânt ${Math.round(wx.wind)} km/h`);
  parts.push(loc().name || 'București');
  const el = heroEl.querySelector('.h-wx'), txt = parts[wxI % parts.length];
  if (el.textContent !== txt) {
    el.animate([{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.2,1.2,.3,1)' });
    el.textContent = txt;
  }
}
setInterval(() => { wxI++; hero(); }, 4500);
hero();
$('#start').addEventListener('scroll', () => {
  scroll = $('#start').scrollTop;
  heroEl.style.transform = `translateY(${scroll * .45}px)`;
  heroEl.style.opacity = Math.max(0, 1 - scroll / 260);
}, { passive: true });

// ---------- „plimbă-te prin zi” ----------
let walkT = 0;
window.mzSkyWalk = (hours = 24, ms = 14000) => {
  cancelAnimationFrame(walkT);
  const start = performance.now();
  const step = t => {
    const k = Math.min(1, (t - start) / ms);
    timeShift = hours * (k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
    if (k < 1) walkT = requestAnimationFrame(step); else timeShift = 0;
    sync();
  };
  walkT = requestAnimationFrame(step);
};
window.mzSkyAt = h2 => { const d = new Date(); timeShift = h2 - d.getHours() - d.getMinutes() / 60; sync(); };

window.MZ_ACTIONS = window.MZ_ACTIONS || [];
window.MZ_ACTIONS.push({ k: 'cer zi scena plimba soare luna', icon: 'sun2', t1: 'plimbă-te printr-o zi pe cer', run: () => { goHome(); setTimeout(() => mzSkyWalk(), 300); } });

try { size(); } catch (e) { console.warn('scena', e); }
sync(); loadWx(); setInterval(loadWx, 15 * 60e3);
})();
