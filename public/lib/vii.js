'use strict';
// Mozaic — plăci VII: se mișcă singure, după date reale. Subtil, lent, continuu.
// Reguli: doar canvas (+ transform/opacity), un singur requestAnimationFrame pentru toate,
// oprit când placa nu se vede (IntersectionObserver din lib/miscare.js, document.hidden, aplicație deschisă),
// cel mult 4 plăci „intense” deodată, după nivelul animațiilor (complete / reduse / oprite) și „static” pe placă.
(() => {
const root = document.documentElement;
const A = window.MZAnim;
if (!A) return;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = NaN) => { const n = parseFloat(v); return isNaN(n) ? d : n; };
const startOn = A.startVisible;

// ---------- date comune ----------
let sysCpu = NaN, sysAt = 0;   // pentru centrul de comandă (Sistem își pune singur procentul pe placă)
async function pollSys() { if (performance.now() - sysAt < 5000) return; sysAt = performance.now(); try { sysCpu = (await api('/sys')).cpu; } catch { /* rămâne ce era */ } }
// media care cântă acum (muzică, radio, podcast) + analizor Web Audio când se poate fără să amuțim sunetul
let playing = null, actx = null; const srcs = new WeakMap();
document.addEventListener('play', e => { if (e.target instanceof HTMLMediaElement) playing = e.target; }, true);
document.addEventListener('pause', e => { if (e.target === playing) playing = null; }, true);
document.addEventListener('ended', e => { if (e.target === playing) playing = null; }, true);
function analyser(el) {
  if (!el || srcs.has(el)) return srcs.get(el) || null;
  // un flux de pe alt site fără CORS ar ieși mut prin Web Audio: îl legăm doar dacă e de pe același server
  let same = false;
  try { const u = new URL(el.currentSrc || el.src, location.href); same = u.origin === location.origin || u.protocol === 'blob:' || u.protocol === 'data:' || (el.crossOrigin && u.protocol === 'https:' && false); } catch { /* nu */ }
  if (!same) { srcs.set(el, null); return null; }
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const s = actx.createMediaElementSource(el), an = actx.createAnalyser();
    an.fftSize = 64; an.smoothingTimeConstant = 0.75;
    s.connect(an); an.connect(actx.destination);
    const o = { an, buf: new Uint8Array(an.frequencyBinCount) };
    srcs.set(el, o); if (actx.state === 'suspended') actx.resume().catch(() => {});
    return o;
  } catch { srcs.set(el, null); return null; }
}
// soarele: răsărit/apus aproximativ (NOAA simplificat), pentru cer și accentul cald de la apus
const LOC = (() => { try { const j = JSON.parse(localStorage.getItem('mz-loc') || 'null'); if (j && isFinite(j.lat)) return j; } catch { /* nu */ } return { lat: 44.43, lon: 26.1 }; })();
function sunTimes(d = new Date()) {
  const rad = Math.PI / 180, day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (day - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const ha = Math.acos(clamp(Math.cos(90.833 * rad) / (Math.cos(LOC.lat * rad) * Math.cos(decl)) - Math.tan(LOC.lat * rad) * Math.tan(decl), -1, 1)) / rad;
  const mid = new Date(d); mid.setUTCHours(0, 0, 0, 0);
  const at = m => new Date(mid.getTime() + m * 60000);
  return { rise: at(720 - 4 * (LOC.lon + ha) - eq), set: at(720 - 4 * (LOC.lon - ha) - eq) };
}
// la apus accentul se încălzește ușor (±45 min)
function warmAccent() {
  const { set } = sunTimes(), dm = Math.abs(Date.now() - set) / 60000;
  const k = dm < 45 ? (1 - dm / 45) * 0.18 : 0;
  if (k > 0.01) root.style.setProperty('--accent', `color-mix(in srgb, ${prefs.accent} ${Math.round((1 - k) * 100)}%, #ff8a3d)`);
  else root.style.setProperty('--accent', prefs.accent);
}
setInterval(warmAccent, 60000); addEventListener('mz-aspect', () => setTimeout(warmAccent, 0)); warmAccent();

// ---------- efectele ----------
// fiecare: (tile) → { draw(g, w, h, t, dt), intense() } ; t în secunde
const FX = {};
// 1. server / centru de comandă: bătăi de inimă, mai dese când procesorul e ocupat
FX.sistem = FX.centru = tile => {
  const trace = []; let ph = 0;
  return {
    intense: () => false,
    draw(g, w, h, t, dt) {
      if (tile.dataset.id === 'centru') pollSys();
      const cpu = num(tile.dataset.cpu, num(sysCpu, 10));
      const bpm = 52 + clamp(cpu, 0, 100) * 0.9;
      ph = (ph + dt * bpm / 60) % 1;
      const beat = Math.max(Math.exp(-Math.pow((ph - 0.06) / 0.035, 2)), 0.6 * Math.exp(-Math.pow((ph - 0.24) / 0.04, 2)));
      const R = Math.max(w, h) * 0.75;
      const gr = g.createRadialGradient(w * 0.85, h * 0.15, 0, w * 0.85, h * 0.15, R);
      gr.addColorStop(0, `rgba(255,255,255,${0.05 + 0.16 * beat})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // electrocardiograma discretă, jos-dreapta
      const y0 = h * 0.62, amp = h * 0.09;
      const v = ph < 0.04 ? -0.15 : ph < 0.07 ? 1 : ph < 0.1 ? -0.45 : ph > 0.2 && ph < 0.28 ? 0.25 * Math.sin((ph - 0.2) / 0.08 * Math.PI) : 0;
      trace.push(v); if (trace.length > 90) trace.shift();
      g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = Math.max(1, h / 120); g.beginPath();
      const x0 = w * 0.45, sx = (w * 0.53) / 90;
      trace.forEach((q, i) => { const x = x0 + i * sx, y = y0 - q * amp; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    },
  };
};
// 2. cutremure: seismograf care curge; vârf proporțional cu magnitudinea la un eveniment nou
FX.cutremure = tile => {
  const buf = new Float32Array(160); let acc = 0, ev = tile.dataset.ev, kick = 0, kt = 99, wn = 0;
  return {
    intense: () => kt < 6,
    draw(g, w, h, t, dt) {
      if (tile.dataset.ev && ev && tile.dataset.ev !== ev) { kick = clamp(num(tile.dataset.mag, 3), 1, 8); kt = 0; dispatchEvent(new CustomEvent('mz-cutremur')); }
      if (tile.dataset.ev) ev = tile.dataset.ev;
      kt += dt; acc += dt * 30;
      while (acc >= 1) {
        acc--; buf.copyWithin(0, 1);
        wn = wn * 0.85 + (Math.random() - 0.5) * 0.6;
        const big = kt < 6 ? kick / 8 * Math.exp(-kt / 1.6) * Math.sin(kt * 26) : 0;
        buf[buf.length - 1] = wn * 0.08 + big;
      }
      const y0 = h * 0.5, sx = w / (buf.length - 1);
      g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = Math.max(1, h / 140); g.beginPath();
      for (let i = 0; i < buf.length; i++) { const y = y0 - buf[i] * h * 0.42; i ? g.lineTo(i * sx, y) : g.moveTo(0, y); }
      g.stroke();
    },
  };
};
// 3. vremea: ploaie / ninsoare / nori după vremea reală; viteza după vânt
FX.vremea = tile => {
  let parts = [], kind = '';
  const type = c => (c >= 95 ? 'ploaie' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'zapada' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'ploaie' : c === 45 || c === 48 || (c >= 1 && c <= 3) ? 'nori' : '');
  const seed = (w, h) => {
    const n = kind === 'ploaie' ? Math.round(w * h / 1400) : kind === 'zapada' ? Math.round(w * h / 1900) : kind === 'nori' ? 3 : 0;
    parts = Array.from({ length: clamp(n, 0, 90) }, () => ({ x: Math.random() * w, y: Math.random() * h, s: 0.6 + Math.random() * 0.8, p: Math.random() * TAU }));
  };
  return {
    intense: () => !!kind,
    draw(g, w, h, t, dt) {
      const k = type(num(tile.dataset.wcode, -1));
      if (k !== kind || (parts.length && parts._w !== w)) { kind = k; seed(w, h); parts._w = w; }
      if (!kind) return;
      const wind = num(tile.dataset.wind, 5), vx = clamp(wind, 0, 80) * (w / 300);
      const u = h / 200;
      if (kind === 'ploaie') {
        g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = Math.max(1, u * 1.1); g.beginPath();
        for (const p of parts) {
          p.y += dt * 260 * u * p.s; p.x += dt * vx * 1.6;
          if (p.y > h) { p.y = -10; p.x = Math.random() * w; } if (p.x > w) p.x -= w;
          const lx = vx * 0.04 * u, ly = 9 * u * p.s;
          g.moveTo(p.x, p.y); g.lineTo(p.x + lx, p.y + ly);
        }
        g.stroke();
      } else if (kind === 'zapada') {
        g.fillStyle = 'rgba(255,255,255,.7)';
        for (const p of parts) {
          p.y += dt * 28 * u * p.s; p.x += dt * (vx * 0.8 + Math.sin(t * 1.3 + p.p) * 12 * u);
          if (p.y > h) { p.y = -4; p.x = Math.random() * w; } if (p.x > w) p.x -= w; if (p.x < 0) p.x += w;
          g.beginPath(); g.arc(p.x, p.y, 1.6 * u * p.s, 0, TAU); g.fill();
        }
      } else {
        for (const p of parts) {
          p.x += dt * (6 + vx * 0.5) * u * p.s; if (p.x - 80 * u > w) p.x = -80 * u;
          const cy = h * (0.18 + 0.12 * p.s), r = 34 * u * p.s;
          const gr = g.createRadialGradient(p.x, cy, 0, p.x, cy, r * 1.6);
          gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(p.x - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
        }
      }
    },
  };
};
// 4. radar avioane: raza (din aplicație) + un avion mic pe direcția reală a celui mai apropiat zbor
FX.radar = tile => {
  let pos = 0;
  return {
    intense: () => tile.dataset.hdg !== '' && tile.dataset.hdg != null,
    draw(g, w, h, t, dt) {
      const hdg = num(tile.dataset.hdg); if (isNaN(hdg)) return;
      pos = (pos + dt / 12) % 1;   // traversează în 12 s
      const a = (hdg - 90) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
      const L2 = Math.hypot(w, h) / 2 + 20, cx = w / 2 + dx * (pos * 2 - 1) * L2, cy = h / 2 + dy * (pos * 2 - 1) * L2;
      const s = Math.min(w, h) / 22;
      g.save(); g.translate(cx, cy); g.rotate(hdg * Math.PI / 180);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath();
      g.moveTo(0, -s * 1.4); g.lineTo(s * 0.25, -s * 0.4); g.lineTo(s * 1.3, s * 0.2); g.lineTo(s * 1.3, s * 0.5); g.lineTo(s * 0.25, s * 0.15);
      g.lineTo(s * 0.18, s * 1.0); g.lineTo(s * 0.55, s * 1.3); g.lineTo(s * 0.55, s * 1.5); g.lineTo(0, s * 1.35);
      g.lineTo(-s * 0.55, s * 1.5); g.lineTo(-s * 0.55, s * 1.3); g.lineTo(-s * 0.18, s * 1.0); g.lineTo(-s * 0.25, s * 0.15);
      g.lineTo(-s * 1.3, s * 0.5); g.lineTo(-s * 1.3, s * 0.2); g.lineTo(-s * 0.25, -s * 0.4); g.closePath(); g.fill();
      g.restore();
      // dâră
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = Math.max(1, s / 6); g.beginPath();
      g.moveTo(cx - dx * s * 2, cy - dy * s * 2); g.lineTo(cx - dx * s * 9, cy - dy * s * 9); g.stroke();
    },
  };
};
// 5. fabrica: cod care derulează în timpul construcției, confetti la un proiect terminat
const CODE = ['const app = build(plan);', 'for (const f of files) {', '  await write(f);', '}', 'test(app).then(ok =>', '  ship(app));', 'function render(s) {', '  return h(s.view);', '}', 'if (!ok) fix(err);', 'export default app;', 'await verify();'];
FX.fabrica = tile => {
  let off = 0, conf = [], ct = 99;
  tile.addEventListener('mz-gata', () => { ct = 0; conf = []; });
  return {
    intense: () => tile.dataset.build === '1' || ct < 3,
    draw(g, w, h, t, dt) {
      const u = h / 200;
      if (tile.dataset.build === '1') {
        off = (off + dt * 9 * u) % (14 * u);
        g.font = `${10 * u}px ${getComputedStyle(root).getPropertyValue('--f-mono')}`; g.fillStyle = 'rgba(255,255,255,.12)';
        const first = Math.floor(t * 0.65);
        for (let i = 0, y = h - off; y > -14 * u; i++, y -= 14 * u) g.fillText(CODE[(first + i) % CODE.length], 8 * u, y);
      }
      if (ct < 3) {
        ct += dt;
        if (!conf.length) conf = Array.from({ length: 70 }, () => ({ x: w / 2, y: h * 0.7, vx: (Math.random() - 0.5) * w * 1.6, vy: -(0.5 + Math.random()) * h * 1.4, r: Math.random() * TAU, c: ['#fff', '#ffd23f', '#3ddc97', '#ff6b6b', '#4cc9f0'][Math.floor(Math.random() * 5)] }));
        for (const p of conf) {
          p.vy += h * 2.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 8;
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = clamp(1.6 - ct / 2, 0, 1); g.fillStyle = p.c; g.fillRect(-3 * u, -1.5 * u, 6 * u, 3 * u); g.restore();
        }
      }
    },
  };
};
// 6. asistent: sferă care respiră; pulsează mai repede cât generează
FX.asistent = tile => {
  let ph = 0;
  return {
    intense: () => false,
    draw(g, w, h, t, dt) {
      const gen = root.classList.contains('mz-gen');
      ph += dt * TAU / (gen ? 1.1 : 6);
      const k = 0.5 + 0.5 * Math.sin(ph);
      const R = Math.min(w, h) * (0.26 + 0.03 * k), cx = w * 0.78, cy = h * 0.3;
      const gr = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R * 1.25);
      gr.addColorStop(0, `rgba(255,255,255,${0.30 + 0.2 * k * (gen ? 1.4 : 1)})`); gr.addColorStop(0.55, `rgba(190,160,255,${0.14 + 0.1 * k})`); gr.addColorStop(1, 'rgba(190,160,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 1.25, 0, TAU); g.fill();
    },
  };
};
// 7. muzică / radio / podcast: egalizator (Web Audio AnalyserNode) cât cântă ceva
FX.muzica = FX.radio = FX.podcast = tile => {
  const N = 18, lv = new Float32Array(N);
  return {
    intense: () => !!playing && !playing.paused,
    draw(g, w, h, t, dt) {
      if (!playing || playing.paused) { if (lv[0] > 0.01) lv.fill(0); return; }
      const an = analyser(playing);
      if (an) { an.an.getByteFrequencyData(an.buf); for (let i = 0; i < N; i++) lv[i] = lv[i] * 0.4 + 0.6 * (an.buf[Math.min(an.buf.length - 1, Math.floor(i * an.buf.length / N))] / 255); }
      else for (let i = 0; i < N; i++) lv[i] = lv[i] * 0.85 + 0.15 * (0.25 + 0.5 * Math.abs(Math.sin(t * (1.3 + i * 0.37) + i)) * (0.6 + 0.4 * Math.sin(t * 0.7 + i * 0.5)));
      const bw = w / N, base = h - (num(getComputedStyle(tile).getPropertyValue('--lz'), 24) * (w / tile.clientWidth || 1)) - 2;
      g.fillStyle = 'rgba(255,255,255,.22)';
      for (let i = 0; i < N; i++) { const bh = lv[i] * h * 0.42; g.fillRect(i * bw + bw * 0.18, base - bh, bw * 0.64, bh); }
    },
  };
};
// 8. vremea spațială: auroră, intensitate după Kp
FX.soare = tile => ({
  intense: () => true,
  draw(g, w, h, t) {
    const kp = num(tile.dataset.kp, 2), I = clamp((kp - 0.5) / 6.5, 0.12, 1);
    for (let b = 0; b < 3; b++) {
      const col = b === 1 ? '170,110,255' : '90,255,170';
      g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= w; x += w / 24) g.lineTo(x, h * (0.22 + 0.1 * b) + Math.sin(x / w * 5 + t * (0.35 + b * 0.12) + b * 2) * h * 0.07 + Math.sin(x / w * 13 - t * 0.5) * h * 0.02);
      g.lineTo(w, 0); g.closePath();
      const gr = g.createLinearGradient(0, 0, 0, h * 0.55);
      gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.7, `rgba(${col},${0.22 * I})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fill();
    }
  },
});
// 9. lansări: fum la T-0 (numărătoarea cu secunde e pe placă, în aplicație)
FX.lansari = tile => {
  const puffs = [];
  return {
    intense: () => { const d = Date.now() - num(tile.dataset.t0, 0); return d > -3000 && d < 40000; },
    draw(g, w, h, t, dt) {
      const d = Date.now() - num(tile.dataset.t0, 0);
      if (d > -3000 && d < 30000 && puffs.length < 40 && Math.random() < dt * 14) puffs.push({ x: w / 2 + (Math.random() - 0.5) * w * 0.12, y: h, r: h * 0.04, vy: -h * (0.15 + Math.random() * 0.1), vx: (Math.random() - 0.5) * w * 0.25, a: 0.5 });
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.r += h * 0.09 * dt; p.a -= dt * 0.12;
        if (p.a <= 0) { puffs.splice(i, 1); continue; }
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, `rgba(235,235,240,${p.a})`); gr.addColorStop(1, 'rgba(235,235,240,0)');
        g.fillStyle = gr; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    },
  };
};
// 10. cerul viu: soare / lună după ora reală, stele care clipesc noaptea
FX.cer = FX.ceas = tile => {
  const stars = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random() * 0.7, p: Math.random() * TAU, s: 0.5 + Math.random() }));
  return {
    intense: () => false,
    draw(g, w, h, t) {
      const { rise, set } = sunTimes(), now = Date.now(), u = Math.min(w, h) / 100;
      const day = now > rise && now < set;
      if (day) {
        const f = (now - rise) / (set - rise), x = w * (0.08 + 0.84 * f), y = h * (0.75 - 0.6 * Math.sin(f * Math.PI));
        const gr = g.createRadialGradient(x, y, 0, x, y, 22 * u);
        gr.addColorStop(0, 'rgba(255,240,200,.55)'); gr.addColorStop(0.3, 'rgba(255,220,150,.22)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
        g.fillStyle = gr; g.fillRect(x - 22 * u, y - 22 * u, 44 * u, 44 * u);
      } else {
        for (const s of stars) { g.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * (0.8 + s.s) + s.p)); g.fillStyle = '#fff'; g.fillRect(s.x * w, s.y * h, 1.4 * u * s.s, 1.4 * u * s.s); }
        g.globalAlpha = 1;
        const nr = sunTimes(new Date(now + 864e5)).rise, f = clamp((now - set) / ((now < rise ? rise : nr) - set), 0, 1);
        const x = w * (0.1 + 0.8 * (now < rise ? 0.5 + 0.5 * (1 - (rise - now) / (rise - (set - 864e5))) : f)), y = h * 0.28;
        g.fillStyle = 'rgba(240,240,255,.5)'; g.beginPath(); g.arc(x, y, 7 * u, 0, TAU); g.fill();
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + 3 * u, y - 1.5 * u, 6.2 * u, 0, TAU); g.fill();
      }
    },
  };
};

// ---------- motorul: un singur rAF, doar ce se vede ----------
const inst = new Map();   // placă → { fx, cv, g, last }
function mount(tile) {
  const mk = FX[tile.dataset.id]; if (!mk || inst.has(tile)) return;
  const cv = h('canvas', { class: 'mz-vii', 'aria-hidden': 'true' });
  const roll = tile.querySelector(':scope > .roll'); tile.insertBefore(cv, roll);
  const o = { fx: mk(tile), cv, g: cv.getContext('2d'), w: 0, h: 0, cw: 0, ch: 0, drawn: false };
  inst.set(tile, o); byCv.set(cv, o); ro.observe(cv);
}
// mărimea pânzei vine din ResizeObserver (clientWidth la fiecare desen forța recalcularea așezării)
const byCv = new WeakMap();
const ro = new ResizeObserver(es => { for (const e of es) { const o = byCv.get(e.target); if (o) { o.cw = e.contentRect.width; o.ch = e.contentRect.height; } } });
function scan() {
  for (const t of document.querySelectorAll('#tiles .tile')) mount(t);
  for (const t of inst.keys()) if (!t.isConnected) inst.delete(t);
}
new MutationObserver(scan).observe($('#tiles'), { childList: true });
scan();

let raf = 0, lastTs = 0, lastSlow = 0;
function size(o) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(o.cw * dpr), H = Math.round(o.ch * dpr);
  if (W !== o.w || H !== o.h) { o.cv.width = o.w = W; o.cv.height = o.h = H; }
  return W && H;
}
function frame(ts) {
  raf = 0;
  const lvl = A.level();
  if (!startOn() || lvl === 'oprite' || !inst.size) { lastTs = 0; return; }
  const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016; lastTs = ts;
  const t = ts / 1000;
  const vis = new Set(A.visibleTiles());
  // cel mult 4 intense: primele, în ordinea de pe ecran
  let intense = 0; const perf = !!document.documentElement.dataset.perf;   // fluiditate întâi: mai puține cadre pe plăci
  const slowTick = ts - lastSlow > 1000; if (slowTick) lastSlow = ts;
  for (const [tile, o] of inst) {
    const stat = A.isStatic(tile);
    if (!vis.has(tile) || stat) { if (stat && o.drawn) { o.g.clearRect(0, 0, o.w, o.h); o.drawn = false; } continue; }
    const isInt = o.fx.intense();
    let run = true;
    if (isInt) { if (intense >= 4) run = false; else intense++; }
    o.acc = (o.acc || 0) + dt;
    if (lvl === 'reduse') run = slowTick;            // redus: un cadru pe secundă, fără mișcare continuă
    else { o.k = ((o.k || 0) + 1) % (isInt ? 1 : 2); run = run && o.k === 0; }  // lente: jumătate din cadre; intense: toate (60, sau 30 cu fluiditate — vezi mai jos)
    if (!run || !size(o)) continue;
    o.g.clearRect(0, 0, o.w, o.h);
    try { o.fx.draw(o.g, o.w, o.h, t, lvl === 'reduse' ? 0.05 : Math.min(0.1, o.acc)); o.drawn = true; } catch { /* efectul se oprește, placa rămâne */ }
    o.acc = 0;
  }
  // fluiditate întâi: bucla merge la ~30 cadre/s, cerute cu temporizator (nu 60 de treziri din care jumătate goale)
  if (perf) { raf = -1; setTimeout(() => { raf = requestAnimationFrame(frame); }, 22); }
  else raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf && startOn() && A.level() !== 'oprite') raf = requestAnimationFrame(frame); };
setInterval(kick, 700);
document.addEventListener('visibilitychange', kick);
addEventListener('mz-aspect', () => { if (A.level() === 'oprite') for (const o of inst.values()) { o.g.clearRect(0, 0, o.w, o.h); o.drawn = false; } kick(); });
addEventListener('mz-static', kick);
window.MZVii = { FX, sunTimes, active: () => A.visibleTiles().filter(t => inst.get(t)?.drawn).map(t => t.dataset.id) };
})();
