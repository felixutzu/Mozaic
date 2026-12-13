/* textură: folie cu bule (bubble wrap) — bule bombate, lucioase; degetul le pocnește, apoi se umflă la loc.
   O singură trecere de desen (shader pe placă); starea bulelor = textură mică (un texel = o bulă), urcată doar când s-a schimbat. */
(function () {
'use strict';
let G0 = null, PR = null, NS = null;
const S0 = 24, RAD = 0.43, RH = S0 * 0.866;   // pasul grilei (px), raza bulei (din pas), pasul rândurilor
// ---- ajutoare comune (zgomot neted care se repetă, culoarea plăcii, texturi)
function bakeNoise(N, oct, seed) {
  const out = new Uint8Array(N * N * 4);
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let o = 0; o < oct.length; o++) {
      const Lt = oct[o], lat = new Float32Array(Lt * Lt); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * Lt, fy = y / N * Lt, x0 = Math.floor(fx), y0 = Math.floor(fy);
        let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const a = lat[(y0 % Lt) * Lt + x0 % Lt], b = lat[(y0 % Lt) * Lt + (x0 + 1) % Lt], c = lat[((y0 + 1) % Lt) * Lt + x0 % Lt], d = lat[((y0 + 1) % Lt) * Lt + (x0 + 1) % Lt];
        acc[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
      tot += amp; amp *= 0.5;
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, (acc[i] / tot - 0.5) * 1.9 * 255 + 128));
  }
  return out;
}
let pcv = null;
function parseCol(s) {
  try {
    if (!pcv) pcv = document.createElement('canvas').getContext('2d');
    if (!s) return null;
    pcv.fillStyle = '#010203'; pcv.fillStyle = s; const v = pcv.fillStyle; if (v === '#010203') return null;
    if (v[0] === '#') return [parseInt(v.substr(1, 2), 16) / 255, parseInt(v.substr(3, 2), 16) / 255, parseInt(v.substr(5, 2), 16) / 255];
    const m = v.match(/[\d.]+/g); if (m) return [m[0] / 255, m[1] / 255, m[2] / 255];
  } catch (e) { /* ok */ }
  return null;
}
// culoarea plăcii (CSS var --tc, setată inline de Mozaic); citită ieftin, reparsată doar când se schimbă
function tileRGB(T, fb) {
  const d = T.data; let v = T.el.style.getPropertyValue('--tc');
  if (!v) {
    if (d._cs === undefined) d._cs = (getComputedStyle(T.el).getPropertyValue('--tc') || getComputedStyle(document.documentElement).getPropertyValue('--accent') || '').trim();
    v = d._cs;
  }
  if (v !== d._tcs || !d.tc) { d._tcs = v; d.tc = parseCol(v) || fb; }
  return d.tc;
}
function mkTex(gl, w, h, data, lin, rep) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (data && data.nodeName) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const f = lin ? gl.LINEAR : gl.NEAREST, wr = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return t;
}
const QVS = `attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; varying vec2 vPx;
void main(){ vPx = aP * uRect.zw; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
precision mediump float;
uniform sampler2D uSt, uNs; uniform vec2 uGrid; uniform float uS, uRH, uMode; uniform vec3 uC;
varying vec2 vPx;
const vec3 L = vec3(-0.505, -0.606, 0.626);
void main(){
  float s = uS, rh = uRH;
  float r0 = floor(vPx.y / rh), fy = vPx.y / rh - r0;
  float rB = fy < 0.5 ? r0 - 1.0 : r0 + 1.0;
  float oA = mod(r0, 2.0) * 0.5 * s, oB = mod(rB, 2.0) * 0.5 * s;
  float cA = floor((vPx.x - oA) / s), cB = floor((vPx.x - oB) / s);
  vec2 kA = vec2((cA + 0.5) * s + oA, (r0 + 0.5) * rh), kB = vec2((cB + 0.5) * s + oB, (rB + 0.5) * rh);
  vec2 qA = vPx - kA, qB = vPx - kB;
  bool pa = dot(qA, qA) <= dot(qB, qB);
  vec2 q = pa ? qA : qB; vec2 ci = pa ? vec2(cA, r0) : vec2(cB, rB);
  vec4 st = texture2D(uSt, (ci + 1.5) / uGrid);
  float k = st.r * 1.25, fl = st.b, sd = st.g * 255.0;
  float R = s * ${RAD.toFixed(2)};
  float dn = length(q) / R;
  vec3 base = uMode < 0.5 ? uC : vec3(0.95, 0.96, 0.98);
  vec3 film = mix(base, vec3(1.0), uMode < 0.5 ? 0.06 : 0.0);
  vec3 col;
  vec2 dir = q / max(length(q), 0.001);
  if (dn > 1.0) {
    // folia plată dintre bule, cu umbră de contact la baza bulei (lumina vine din stânga-sus)
    float ao = smoothstep(1.5, 1.0, dn) * (0.75 + 0.25 * dot(dir, vec2(0.6, 0.8)));
    col = film * (0.97 - 0.3 * ao);
    col += 0.05 * smoothstep(1.14, 1.02, dn) * (0.5 - 0.5 * dot(dir, vec2(0.6, 0.8)));
    col *= 0.985 + 0.03 * texture2D(uNs, vPx / 70.0).b;
  } else {
    float hz = sqrt(max(0.0, 1.0 - dn * dn));
    vec2 nx = q / R;
    float kc = clamp(k, 0.0, 1.0);
    vec3 n = normalize(vec3(nx * (0.35 + 0.65 * kc), hz + (1.0 - kc) * 0.9));
    float amp = 0.0;
    if (kc < 0.97) {   // plastic încrețit: normală din zgomot neted, amplitudine mai mare când tocmai a pocnit
      vec2 uv = nx * 0.2 + vec2(sd * 0.137, sd * 0.071);
      float h0 = texture2D(uNs, uv).r, h1 = texture2D(uNs, uv + vec2(0.03, 0.0)).r, h2 = texture2D(uNs, uv + vec2(0.0, 0.03)).r;
      amp = (1.0 - kc) * (0.55 + 0.9 * fl);
      n.xy += vec2(h1 - h0, h2 - h0) * 10.0 * amp;
      n = normalize(n);
    }
    float dif = max(dot(n, L), 0.0);
    if (uMode < 0.5) col = base * (0.74 + 0.38 * dif);
    else col = mix(vec3(0.74, 0.79, 0.9), vec3(1.0), smoothstep(0.05, 0.9, dif)) * base;
    float rim = smoothstep(0.7, 1.0, dn);
    col *= 1.0 - (uMode < 0.5 ? 0.3 : 0.2) * rim * kc;
    col += (uMode < 0.5 ? 0.12 : 0.05) * smoothstep(0.88, 0.96, dn) * (1.0 - smoothstep(0.96, 1.0, dn)) * dif;
    // lumina care trece prin plastic: reflexie caldă în marginea de jos-dreapta
    col += base * 0.3 * pow(max(dot(n, normalize(vec3(0.55, 0.65, 0.3))), 0.0), 5.0) * smoothstep(0.45, 1.0, dn) * kc * (uMode < 0.5 ? 1.0 : 0.3);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float ndh = max(dot(n, H), 0.0);
    float sp = pow(ndh, mix(34.0, 120.0, kc)) * mix(0.22, 1.15, kc) + pow(ndh, 14.0) * 0.16 * kc;
    // reflexia „ferestrei” (softbox), mai mare și mai moale, doar pe bula umflată
    vec2 w = abs(nx + vec2(0.36, 0.4)) - vec2(0.17, 0.12);
    float win = (1.0 - smoothstep(0.0, 0.14, max(w.x, w.y))) * kc * kc * smoothstep(0.98, 0.7, dn);
    col += vec3(1.0) * (sp + win * 0.55);
    col += vec3(1.0) * 0.18 * pow(max(dot(n, vec3(0.5, 0.62, 0.6)), 0.0), 24.0) * kc;
    col += 0.05 * amp * pow(ndh, 9.0);
    col *= mix(0.9, 1.0, kc);
    col = mix(col, film * 0.8, smoothstep(0.97, 1.0, dn));   // marginea bulei se topește în folie
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// ---- starea bulelor (rânduri hexagonale; indexul are o margine de 1 în jur)
function build(T, w, h) {
  const d = T.data, gl = G0.gl;
  if (d.tex) gl.deleteTexture(d.tex);
  clearTimeout(d.timer);
  const cols = Math.ceil(w / S0) + 3, rows = Math.ceil(h / RH) + 3, n = cols * rows;
  Object.assign(d, { w, h, cols, rows, n, k: new Float32Array(n).fill(1), vel: new Float32Array(n), ph: new Uint8Array(n), dl: new Float32Array(n), fl: new Float32Array(n),
    px: new Float32Array(n), py: new Float32Array(n), bytes: new Uint8Array(n * 4), dirty: true, popped: 0, nextSnd: 0, timer: 0 });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, cc = c - 1, rr = r - 1;
    d.px[i] = (cc + 0.5) * S0 + (((rr % 2) + 2) % 2) * 0.5 * S0; d.py[i] = (rr + 0.5) * RH;
    d.bytes[i * 4 + 1] = Math.random() * 255 | 0;
    if (d.px[i] < -S0 * 0.2 || d.px[i] > w + S0 * 0.2 || d.py[i] < -RH * 0.2 || d.py[i] > h + RH * 0.2) d.ph[i] = 9;   // în afara plăcii: nu se pocnește
  }
  d.tex = mkTex(gl, cols, rows, d.bytes, false, false);
}
function sndPop(T, big) {
  const d = T.data, S = G0.snd, now = performance.now() / 1000;
  const at = Math.max(now, d.nextSnd); if (at - now > 0.22) return;   // cel mult ~12 sunete pe secundă
  d.nextSnd = at + 0.082;
  if (!S.sample('bule', { g: big ? 0.85 : 0.7, delay: at - now, rate: 0.95 + Math.random() * 0.2, vary: 0.1 })) {
    const ac = S.ac(); if (!ac) return; const t = ac.currentTime + (at - now);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(900 + Math.random() * 500, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.4, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.09);
  }
}
function schedule(T) {   // toate pocnite → se umflă după 1 s; altfel după ~1 minut de la ultima pocnitură
  const d = T.data; clearTimeout(d.timer);
  d.timer = setTimeout(() => { d.timer = 0; reinflate(T); }, d.popped >= d.n * 0.97 || d.popped >= d.live ? 1000 : 60000);
}
function reinflate(T) {
  const d = T.data; if (!d.k) return;
  for (let i = 0; i < d.n; i++) if (d.ph[i] === 2) { d.ph[i] = 3; d.dl[i] = Math.random() * 2.4; d.vel[i] = 0; }
  d.popped = 0; G0.kick();
}
function popAt(T, x, y, big) {
  const d = T.data; if (!d.k) return 0;
  const rad = S0 * RAD + 7, r2 = rad * rad;
  let cnt = 0;
  const c0 = Math.max(0, Math.floor((x - rad) / S0)), c1 = Math.min(d.cols - 1, Math.ceil((x + rad) / S0) + 2);
  const r0 = Math.max(0, Math.floor((y - rad) / RH)), r1 = Math.min(d.rows - 1, Math.ceil((y + rad) / RH) + 2);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * d.cols + c, p = d.ph[i]; if (p === 1 || p === 2 || p === 9) continue;
    const dx = d.px[i] - x, dy = d.py[i] - y; if (dx * dx + dy * dy > r2) continue;
    d.ph[i] = 1; d.fl[i] = 1; d.popped++; cnt++; sndPop(T, big); if (cnt >= 4) break;
  }
  if (cnt) { schedule(T); try { navigator.vibrate && navigator.vibrate(6); } catch (e) { /* ok */ } }
  return cnt;
}

MZTex.register('bule', {
  name: 'folie cu bule',
  sounds: ['bule'],
  palettes: {
    clar: { name: 'clară', mode: 0 },
    alb:  { name: 'albă',  mode: 1 },
  },
  init(G) {
    G0 = G; PR = G.prog(QVS, FS, ['aP']);
    NS = mkTex(G.gl, 64, 64, bakeNoise(64, [4, 8, 16], 90210), true, true);
  },
  draw(T, rc) {
    const G = G0, gl = G.gl, d = T.data, u = PR.u;
    const w = Math.round(rc[2]), h = Math.round(rc[3]);
    if (!d.k || d.w !== w || d.h !== h) { build(T, w, h); let n = 0; for (let i = 0; i < d.n; i++) if (d.ph[i] !== 9) n++; d.live = n; }
    if (d.dirty) {
      const b = d.bytes;
      for (let i = 0; i < d.n; i++) { b[i * 4] = Math.max(0, Math.min(255, d.k[i] / 1.25 * 255)); b[i * 4 + 2] = d.fl[i] * 255; b[i * 4 + 3] = 255; }
      gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.cols, d.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); d.dirty = false;
    }
    gl.useProgram(PR.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform1i(u.uSt, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, NS); gl.uniform1i(u.uNs, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H);
    gl.uniform2f(u.uGrid, d.cols, d.rows); gl.uniform1f(u.uS, S0); gl.uniform1f(u.uRH, RH); gl.uniform1f(u.uMode, T.pal.mode);
    const c = tileRGB(T, [0.1, 0.63, 0.89]); gl.uniform3f(u.uC, c[0], c[1], c[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  },
  step(T, dt) {
    const d = T.data; if (!d.k) return false;
    let act = false; const k = d.k, vel = d.vel, ph = d.ph, fl = d.fl;
    for (let i = 0; i < d.n; i++) {
      const p = ph[i];
      if (fl[i] > 0) { fl[i] = Math.max(0, fl[i] - dt * 3.2); act = true; }
      if (p === 1) { k[i] -= dt * 13; act = true; if (k[i] <= 0.04) { k[i] = 0.04; ph[i] = 2; } }
      else if (p === 3) {
        act = true;
        if (d.dl[i] > 0) { d.dl[i] -= dt; continue; }
        const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
        for (let s = 0; s < n; s++) { vel[i] += ((1 - k[i]) * 230 - vel[i] * 17) * h; k[i] += vel[i] * h; }
        if (Math.abs(1 - k[i]) < 0.004 && Math.abs(vel[i]) < 0.06) { k[i] = 1; vel[i] = 0; ph[i] = 0; }
      }
    }
    if (act) d.dirty = true;
    return act;
  },
  tap(T, x, y) { T.data.k && popAt(T, x, y, true); },
  down(T, x, y) { T.data.k && popAt(T, x, y, true); },
  move(T, x, y, vx, vy) {
    if (!T.data.k) return;
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) / 8));
    for (let i = 1; i <= n; i++) popAt(T, x - vx + vx * i / n, y - vy + vy * i / n, false);
  },
  up() {},
  release(T) { const d = T.data; clearTimeout(d.timer); if (d.tex && G0 && G0.gl) G0.gl.deleteTexture(d.tex); d.tex = null; d.k = null; },
});
})();
