/* textură: sticlă peste culoarea plăcii — atingerea face crăpături radiale (linii frânte cu refracție și sclipiri),
   a treia atingere în aceeași zonă / prea multe crăpături sparge tot: cioburi care cad rotindu-se, apoi un geam nou alunecă la loc.
   Trei treceri: geamul (un shader), crăpăturile (un buffer static de cvadrilatere), cioburile (doar cât cad). */
(function () {
'use strict';
let G0 = null, PP = null, PC = null, PS = null, bufC = null, bufS = null;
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
// aspectul geamului (același pe geam și pe cioburi, în coordonatele geamului)
const SHEEN = `
vec3 glass(vec2 p, vec2 sz, vec3 tc, float smoky){
  vec3 col = smoky > 0.5 ? mix(vec3(dot(tc, vec3(0.34))) * 0.42, tc * 0.45, 0.3) + vec3(0.03, 0.036, 0.042) : mix(tc, vec3(0.86, 0.93, 1.0), 0.1);
  float diag = (p.x * 0.78 + p.y * 0.62) / (sz.x * 0.78 + sz.y * 0.62);
  col *= 1.06 - 0.16 * diag;
  float b1 = smoothstep(0.075, 0.0, abs(diag - 0.30)), b2 = smoothstep(0.022, 0.0, abs(diag - 0.405)), b3 = smoothstep(0.05, 0.0, abs(diag - 0.78));
  col += vec3(0.9, 0.96, 1.0) * (b1 * 0.2 + b2 * 0.22 + b3 * 0.09) * (smoky > 0.5 ? 0.7 : 1.0);
  return col;
}`;
const PFS = `precision mediump float;
uniform vec3 uC; uniform float uSmoky, uOff; uniform vec2 uSz; varying vec2 vPx;
${SHEEN}
void main(){
  vec2 p = vPx - vec2(uOff, 0.0);
  vec3 back = uC * 0.5 + vec3(0.01, 0.015, 0.02);
  if (p.x < 0.0) { gl_FragColor = vec4(back, 1.0); return; }
  vec3 col = glass(p, uSz, uC, uSmoky);
  // șlefuirea marginii geamului: sus/stânga luminos, jos/dreapta întunecat
  float eL = p.x, eT = p.y, eR = uSz.x - p.x, eB = uSz.y - p.y;
  float bev = 2.6;
  col += vec3(0.8, 0.9, 1.0) * 0.38 * (smoothstep(bev, 0.0, eT) + smoothstep(bev, 0.0, eL)) * 0.6;
  col -= 0.3 * (smoothstep(bev, 0.0, eB) + smoothstep(bev, 0.0, eR)) * col;
  col = mix(col, vec3(0.9, 0.97, 1.0), 0.45 * (smoothstep(1.2, 0.0, min(eT, eL))));
  // umbra marginii din față a geamului care alunecă
  if (uOff < -0.5) col *= 1.0 - 0.45 * smoothstep(14.0, 0.0, p.x);
  gl_FragColor = vec4(col, 1.0);
}`;
const CVS = `attribute vec2 aPos; attribute vec4 aA; uniform vec2 uScreen, uOrg; varying vec4 vA;
void main(){ vA = aA; gl_Position = vec4((aPos + uOrg) / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const CFS = `precision mediump float;
uniform float uNow, uSmoky; varying vec4 vA;
void main(){
  float reveal = smoothstep(0.0, 7.0, (uNow - vA.z) * 950.0 - vA.y);
  if (reveal <= 0.0) discard;
  float px = vA.x * 5.0, w = vA.w, a = abs(px);
  float spark = 0.8 + 0.3 * pow(abs(sin(vA.y * 0.21 + vA.z * 29.0)), 3.0);
  float core = (1.0 - smoothstep(0.22 * w, 0.95 * w, a)) * spark;
  float dark = 1.0 - smoothstep(0.25 * w, 1.7 * w, abs(px - 1.5 * w));
  float halo = 1.0 - smoothstep(0.0, 4.6, a);
  float aL = clamp(core * 0.92 + halo * 0.1, 0.0, 1.0), aD = dark * (smoothstep(0.0, 0.5, w)) * 0.42;
  vec3 tint = smoothstep(0.0, 1.0, vec3(0.95, 0.98, 1.0)) * (1.0 - 0.25 * uSmoky);
  float al = aL + aD * (1.0 - aL);
  gl_FragColor = vec4(tint * aL, al) * reveal;
}`;
const SVS = `attribute vec2 aPos; attribute vec2 aUV; attribute vec3 aE; uniform vec2 uScreen; varying vec2 vUV; varying vec3 vE;
void main(){ vUV = aUV; vE = aE; gl_Position = vec4(aPos / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const SFS = `precision mediump float;
uniform vec3 uC; uniform float uSmoky; uniform vec2 uSz; varying vec2 vUV; varying vec3 vE;
${SHEEN}
void main(){
  vec3 col = glass(vUV, uSz, uC, uSmoky) * vE.y;
  float rim = smoothstep(0.22, 0.0, vE.x);
  col += vec3(0.85, 0.95, 1.0) * rim * 0.55 * (0.4 + vE.y * 0.6);
  col = mix(col, col * 0.4, smoothstep(0.03, 0.0, vE.x) * 0.5);
  gl_FragColor = vec4(col * vE.z, vE.z);
}`;

// ---- crăpături (generate procedural; partajate între sticlă și gheață)
const rnd = Math.random;
function ray(out, x, y, ang, len, d0, w, depth) {
  let px = x, py = y, a = ang, d = d0, rem = len; const pts = [[px, py, d]];
  while (rem > 0) {
    const sl = 6 + rnd() * 12; a += (rnd() - 0.5) * 0.46;
    const nx = px + Math.cos(a) * sl, ny = py + Math.sin(a) * sl;
    out.push(px, py, nx, ny, d, d + sl, w, w * 0.93);
    pts.push([nx, ny, d + sl]);
    if (depth < 2 && rnd() < 0.2 && rem > 36) ray(out, nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.55), rem * (0.3 + rnd() * 0.3), d + sl, w * 0.72, depth + 1);
    px = nx; py = ny; d += sl; rem -= sl; w *= 0.93;
  }
  return pts;
}
function genImpact(x, y, sc, mini) {
  const out = [], N = mini ? 3 + (rnd() * 2 | 0) : 7 + (rnd() * 4 | 0), rays = [], a0 = rnd() * 6.283;
  for (let i = 0; i < N; i++) {
    const ang = a0 + (i + (rnd() - 0.5) * 0.7) / N * 6.283, len = (mini ? 22 + rnd() * 34 : 46 + rnd() * 96) * sc;
    rays.push(ray(out, x, y, ang, len, 0, mini ? 0.8 : 1.05, 0));
  }
  if (!mini) {
    for (let k = 0; k < 14; k++) { const a = rnd() * 6.283, l = (2 + rnd() * 7) * sc; out.push(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, x + Math.cos(a) * l, y + Math.sin(a) * l, 0, l, 1.6, 1.0); }   // zona strivită din centru
    for (const j of [3, 6]) for (let i = 0; i < N; i++) {   // inele nepotrivite între raze (pânză de păianjen)
      const A = rays[i], B = rays[(i + 1) % N]; if (rnd() < 0.4 || A.length <= j || B.length <= j) continue;
      const p = A[j], q = B[j], mx = (p[0] + q[0]) / 2 + (rnd() - 0.5) * 8, my = (p[1] + q[1]) / 2 + (rnd() - 0.5) * 8, dd = (p[2] + q[2]) / 2 + 6;
      out.push(p[0], p[1], mx, my, p[2], dd, 0.7, 0.62, mx, my, q[0], q[1], dd, q[2] + 12, 0.62, 0.7);
    }
  }
  return new Float32Array(out);
}
function crackVerts(imps) {   // cvadrilatere (2 triunghiuri) pe segment: x,y, v(-1..1 peste crăpătură), d (distanța de la impact), t0, grosime
  let n = 0; for (const im of imps) n += im.seg.length / 8;
  const v = new Float32Array(n * 36); let o = 0;
  for (const im of imps) { const s = im.seg;
    for (let i = 0; i < s.length; i += 8) {
      let dx = s[i + 2] - s[i], dy = s[i + 3] - s[i + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      let nx = -dy, ny = dx; if (nx + ny < 0) { nx = -nx; ny = -ny; }   // partea +v e mereu spre dreapta-jos (lumina vine din stânga-sus)
      const x0 = s[i] - dx * 1.2, y0 = s[i + 1] - dy * 1.2, x1 = s[i + 2] + dx * 1.2, y1 = s[i + 3] + dy * 1.2, H = 5;
      for (let k = 0; k < 6; k++) { const q = [0, 1, 2, 2, 1, 3][k], e = q >> 1, sg = (q & 1) ? 1 : -1;
        v[o++] = (e ? x1 : x0) + nx * H * sg; v[o++] = (e ? y1 : y0) + ny * H * sg; v[o++] = sg; v[o++] = s[i + 4 + e]; v[o++] = im.t0; v[o++] = s[i + 6 + e]; }
    } }
  return v;
}
function rebuildCracks(T) {
  const d = T.data, gl = G0.gl, v = crackVerts(d.imp);
  d.nv = v.length / 6; gl.bindBuffer(gl.ARRAY_BUFFER, bufC); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
}

// ---- cioburi (celule Voronoi în dreptunghiul plăcii, decupate cu semiplane)
function clip(poly, nx, ny, c) {   // păstrează punctele cu nx*x+ny*y <= c
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function shatter(T, x, y) {
  const d = T.data, w = d.w, h = d.h, sc = d.sc, sites = [];
  for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = Math.pow(rnd(), 1.4) * 80 * sc; sites.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  const gx = Math.max(3, Math.round(w / (34 * sc))), gy = Math.max(3, Math.round(h / (34 * sc)));
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) sites.push([(i + 0.15 + rnd() * 0.7) / gx * w, (j + 0.15 + rnd() * 0.7) / gy * h]);
  const sh = [];
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i]; let poly = [[0, 0], [w, 0], [w, h], [0, h]];
    for (let j = 0; j < sites.length && poly.length > 2; j++) {
      if (j === i) continue; const t = sites[j], dx = t[0] - s[0], dy = t[1] - s[1];
      poly = clip(poly, dx, dy, dx * (s[0] + t[0]) / 2 + dy * (s[1] + t[1]) / 2);
    }
    if (poly.length < 3) continue;
    let cx = 0, cy = 0; for (const p of poly) { cx += p[0]; cy += p[1]; } cx /= poly.length; cy /= poly.length;
    const dist = Math.hypot(cx - x, cy - y);
    sh.push({ poly, cx, cy, x: cx, y: cy, vx: (cx - x) / (dist + 30) * 40 + (rnd() - 0.5) * 30, vy: -20 * rnd(), ang: 0, spin: (rnd() - 0.5) * 6, ph: rnd() * 6.28, fl: 2 + rnd() * 5,
      delay: 0.1 + dist / 900 + rnd() * 0.12, br: 0.8 + rnd() * 0.3, t: 0, al: 1 });
  }
  d.shards = sh; let nv = 0; for (const s of sh) nv += s.poly.length * 3;
  d.sbuf = new Float32Array(nv * 7);
  d.phase = 1; d.pt = 0; d.cr = false;
  d.imp.length = 0; d.nv = 0;
}
function sndCrack(big) {
  const S = G0.snd;
  if (big) { S.sample('spart', { g: 1, vary: 0.06 }); }
  else S.sample('sticla', { g: 0.85, rate: 0.95 + Math.random() * 0.15, vary: 0.06 });
}
function crack(T, x, y, mini) {
  const d = T.data; if (!d.imp || d.phase) return;
  const sc = d.sc;
  if (!mini) {
    let near = 0, wsum = 0; for (const im of d.imp) { if (!im.mini && Math.hypot(im.x - x, im.y - y) < 80 * sc) near++; wsum += im.mini ? 0.34 : 1; }
    if (near >= 2 || wsum >= 4.6) { shatter(T, x, y); sndCrack(true); try { navigator.vibrate && navigator.vibrate([20, 30, 30]); } catch (e) { /* ok */ } return; }
  } else {
    let wsum = 0; for (const im of d.imp) wsum += im.mini ? 0.34 : 1;
    if (wsum >= 4.6) { shatter(T, x, y); sndCrack(true); return; }
  }
  d.imp.push({ x, y, mini, t0: d.time, seg: genImpact(x, y, sc, mini) });
  if (d.imp.length > 9) d.imp.shift();
  d.cr = true; d.last = d.time; rebuildCracks(T);
  if (!mini) { sndCrack(false); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* ok */ } }
}

MZTex.register('sticla', {
  name: 'sticlă',
  sounds: ['sticla', 'spart'],
  palettes: {
    clara:  { name: 'clară',  smoky: 0 },
    fumurie: { name: 'fumurie', smoky: 1 },
  },
  init(G) {
    G0 = G; PP = G.prog(QVS, PFS, ['aP']); PC = G.prog(CVS, CFS, ['aPos', 'aA']); PS = G.prog(SVS, SFS, ['aPos', 'aUV', 'aE']);
    bufC = G.gl.createBuffer(); bufS = G.gl.createBuffer();
  },
  draw(T, rc) {
    const G = G0, gl = G.gl, d = T.data, p = T.pal;
    if (!d.imp) { d.imp = []; d.time = 0; d.phase = 0; d.nv = 0; d.last = -9; d.slide = 1; }
    d.w = rc[2]; d.h = rc[3]; d.sc = Math.max(0.8, Math.min(2, Math.min(rc[2], rc[3]) / 184));
    const c = tileRGB(T, [0.1, 0.63, 0.89]);
    gl.useProgram(PP.p); G.useQuad(); const u = PP.u;
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H); gl.uniform3f(u.uC, c[0], c[1], c[2]);
    gl.uniform1f(u.uSmoky, p.smoky); gl.uniform2f(u.uSz, rc[2], rc[3]);
    const e = 1 - Math.pow(1 - d.slide, 3);
    gl.uniform1f(u.uOff, d.phase === 1 ? -rc[2] - 1 : d.phase === 2 ? -rc[2] * (1 - e) - (e < 1 ? 1 : 0) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (d.nv > 0 && d.phase === 0) {
      gl.useProgram(PC.p); G.attrs(2); gl.bindBuffer(gl.ARRAY_BUFFER, bufC);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
      gl.uniform2f(PC.u.uScreen, G.W, G.H); gl.uniform1f(PC.u.uNow, d.time); gl.uniform1f(PC.u.uSmoky, p.smoky);
      gl.uniform2f(PC.u.uOrg, rc[0], rc[1]);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, d.nv); gl.disable(gl.BLEND);
    }
    if (d.phase === 1 && d.shards) {
      const sb = d.sbuf; let o = 0; const ox = rc[0], oy = rc[1];
      for (const s of d.shards) {
        const n = s.poly.length, ca = Math.cos(s.ang), sa = Math.sin(s.ang), fx = Math.cos(s.ph);
        const sh = s.br * (0.55 + 0.7 * Math.pow(Math.abs(Math.cos(s.ph * 1.0 + s.ang)), 3));
        for (let i = 0; i < n; i++) {
          const a = s.poly[i], b = s.poly[(i + 1) % n];
          for (let k = 0; k < 3; k++) {
            const qx = k === 0 ? s.cx : k === 1 ? a[0] : b[0], qy = k === 0 ? s.cy : k === 1 ? a[1] : b[1];
            const rx = (qx - s.cx) * (0.15 + 0.85 * Math.abs(fx)), ry = qy - s.cy;
            sb[o++] = ox + s.x + rx * ca - ry * sa; sb[o++] = oy + s.y + rx * sa + ry * ca; sb[o++] = qx; sb[o++] = qy; sb[o++] = k === 0 ? 1 : 0; sb[o++] = sh; sb[o++] = s.al;
          }
        }
      }
      gl.useProgram(PS.p); G.attrs(3); gl.bindBuffer(gl.ARRAY_BUFFER, bufS); gl.bufferData(gl.ARRAY_BUFFER, sb.subarray(0, o), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 8); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16);
      gl.uniform2f(PS.u.uScreen, G.W, G.H); gl.uniform3f(PS.u.uC, c[0], c[1], c[2]); gl.uniform1f(PS.u.uSmoky, p.smoky); gl.uniform2f(PS.u.uSz, rc[2], rc[3]);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, o / 7); gl.disable(gl.BLEND);
    }
  },
  step(T, dt) {
    const d = T.data; if (!d.imp) return false;
    d.time += dt;
    if (d.phase === 1) {
      d.pt += dt; let alive = 0;
      for (const s of d.shards) {
        if (d.pt < s.delay) { alive++; continue; }
        s.t += dt; s.vy += 2300 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.ang += s.spin * dt; s.ph += s.fl * dt;
        if (s.y - s.cy < d.h + 60 && s.al > 0) alive++;
      }
      if (d.pt > 0.55 && alive < 1 || d.pt > 1.6) { d.phase = 2; d.slide = 0; d.shards = null; }
      return true;
    }
    if (d.phase === 2) {
      d.slide = Math.min(1, d.slide + dt / 0.5);
      if (d.slide >= 1) d.phase = 0;
      return true;
    }
    return d.time - d.last < 0.5;
  },
  tap(T, x, y) { crack(T, x, y, false); },
  down(T, x, y) { const d = T.data; d.dx = x; d.dy = y; d.dacc = 0; crack(T, x, y, false); },
  move(T, x, y, vx, vy) {
    const d = T.data; if (d.dacc === undefined) return;
    d.dacc += Math.hypot(vx, vy);
    if (d.dacc > 60 * (d.sc || 1)) { d.dacc = 0; crack(T, x, y, true); }
  },
  up() {},
  release(T) { T.data.imp = null; },
});
})();
