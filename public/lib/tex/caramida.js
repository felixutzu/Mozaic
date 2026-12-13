/* textură: cărămidă reală (imagine + hartă de normale, lumină din stânga-sus).
   Grila de spargere e măsurată pe imaginea caramida.webp (16 rânduri; rândurile pare au 4 cărămizi lungi, cele impare 8–9 scurte).
   Cărămida atinsă se sparge: gaură adâncă cu marginea ruptă, cioburi texturate din imagine, praf de mortar; revine după ~5 s. */
(function () {
'use strict';
let BR = null, SH = null, shBuf = null, G0 = null, nzTex = null, vbuf = null;
// rânduri: [y0, y1, [x0,x1, x0,x1, ...]] în pixeli de imagine (1024×1024); x poate depăși 0..1024 (cărămidă peste margine)
const ROWS = [
  [3,65,[5,256,264,511,518,765,774,1021]],
  [68,128,[-52,51,59,197,206,306,315,453,461,562,571,711,718,820,827,964]],
  [132,193,[7,252,262,510,517,765,774,1024]],
  [196,257,[55,200,208,308,315,451,458,562,570,708,717,819,826,960,967,1072]],
  [260,322,[6,255,264,509,518,767,774,1021]],
  [324,385,[63,197,205,308,317,452,460,566,575,710,719,818,827,961,967,1078]],
  [388,450,[6,256,264,509,518,766,776,1022]],
  [453,513,[59,200,208,307,316,451,459,564,574,712,720,816,824,961,968,1074]],
  [517,578,[5,252,262,509,519,766,775,1024]],
  [580,641,[-51,49,58,198,204,306,314,451,459,561,571,709,717,816,825,965]],
  [644,705,[6,253,261,509,518,764,773,1022]],
  [708,768,[59,198,205,307,317,451,459,561,568,712,718,819,827,962,970,1075]],
  [772,834,[7,254,264,510,519,766,776,1024]],
  [836,897,[-88,95,102,202,210,306,313,411,419,607,614,713,721,819,827,929]],
  [900,962,[7,255,263,510,520,768,775,1024]],
  [964,1024,[-56,97,104,203,209,306,311,451,458,610,616,713,720,817,824,961]]
];
const IMG = 1024, S = 0.42, INV = 1 / S, NB = 5;   // S = pixeli ecran pe pixel de imagine (cărămidă scurtă ≈ 42–58 px)
const T_OPEN = 3.6, T_GROW = 1.7;

const VS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
attribute vec2 aP; uniform vec4 uRect; uniform vec2 uScreen; uniform float uInv; varying vec2 vUv;
void main(){ vUv = aP * uRect.zw * uInv / 1024.0; vec2 px = uRect.xy + aP * uRect.zw; gl_Position = vec4(px / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uImg, uNrm, uNz; uniform float uYel; uniform vec4 uB[${NB * 2}];
varying vec2 vUv;
float lumi(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
void main(){
  vec2 uv = vUv, p = uv * 1024.0;
  vec3 alb = texture2D(uImg, uv).rgb;
  vec3 N = texture2D(uNrm, uv).xyz * 2.0 - 1.0; N.y = -N.y;
  vec3 L = normalize(vec3(-0.55, -0.62, 0.56));
  float br = smoothstep(0.05, 0.22, alb.r - alb.b);          // 1 = cărămidă, 0 = mortar
  vec3 col = alb;
  if (uYel > 0.5) {
    float l = lumi(alb);
    vec3 yb = vec3(1.0, 0.80, 0.46) * (l * 1.75) + vec3(0.02, 0.012, 0.0);
    vec3 mo = alb * vec3(0.78, 0.74, 0.68);
    col = mix(mo, mix(alb * vec3(1.0, 0.95, 0.8), yb, 0.93), br);
  }
  float lit = clamp(dot(normalize(N), L) / L.z, 0.0, 1.8);
  col *= 0.38 + 0.62 * lit;
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  col += br * pow(max(dot(normalize(N), H), 0.0), 36.0) * 0.07;
  // umbră de contact în mortar (de sub marginea cărămizii de deasupra/din stânga) și ocluzie în rost
  float up = smoothstep(0.05, 0.22, texture2D(uImg, uv - vec2(0.0016, 0.0024)).r - texture2D(uImg, uv - vec2(0.0016, 0.0024)).b);
  col *= 1.0 - (1.0 - br) * (0.20 + 0.28 * up);
  float vig = 1.0;
  // găuri (cărămizi sparte)
  vec3 hcol = col; float hm = 0.0;
  for (int i = 0; i < ${NB}; i++) {
    vec4 g = uB[i * 2], s = uB[i * 2 + 1];
    if (s.x < 0.0) continue;
    vec2 d = p - g.xy; d -= 1024.0 * floor(d / 1024.0 + 0.5);
    vec2 hs = g.zw + vec2(2.5);
    vec2 q = abs(d) - hs;
    float nz = texture2D(uNz, p / 300.0 + s.z).r * 0.6 + texture2D(uNz, p / 90.0 + s.z * 3.0).g * 0.4;
    float sd = max(q.x, q.y) + (nz - 0.5) * 11.0;
    float gr = s.y;                                  // 0 = deschisă, 0..1 = crește la loc
    if (sd > 7.0) continue;
    float kk = gr * gr * (3.0 - 2.0 * gr);
    vec2 gq = abs(d) - g.zw * kk;
    float gs = max(gq.x, gq.y);
    float inside = smoothstep(0.7, -0.7, sd);
    vec2 dl = d + hs;                                 // distanța de la marginea stânga/sus
    vec2 dr = hs * 2.0 - dl;                          // de la dreapta/jos
    float lump = texture2D(uNz, p / 150.0 + s.z).b, fine = texture2D(uNz, p / 70.0 + s.z).a;
    vec3 fl = mix(vec3(0.20, 0.12, 0.09), vec3(0.46, 0.31, 0.22), lump * 0.85 + fine * 0.15);
    fl = mix(fl, vec3(lumi(fl)) * vec3(1.5, 1.2, 0.72), uYel);
    float shadeTL = 1.0 - clamp(0.9 * exp(-dl.x / 11.0) + 0.9 * exp(-dl.y / 10.0), 0.0, 1.0);
    fl *= 0.2 + 0.8 * shadeTL;
    float wall = clamp(exp(-dr.x / 3.6) + exp(-dr.y / 3.4), 0.0, 1.0);
    fl = mix(fl, mix(vec3(0.80, 0.50, 0.34), vec3(0.85, 0.68, 0.40), uYel) * (0.75 + 0.35 * fine), wall * 0.7);
    float rough = lump;
    vec3 hc = fl;
    float gm = smoothstep(1.2, -1.2, gs - 2.0 * (1.0 - kk));
    float gedge = clamp((gs + 4.0) / 4.0, 0.0, 1.0);
    vec3 nb = col * (1.0 - 0.5 * gedge * (1.0 - kk) * (0.4 + 0.6 * step(0.0, d.x + d.y)));
    nb += vec3(0.1) * (1.0 - gedge) * (1.0 - kk) * 0.5;
    hc = mix(hc, nb, gm * step(0.0, gr));
    // marginea ruptă (lumină proaspătă, mărunțișuri)
    float rim = smoothstep(2.6, 0.0, sd) * (1.0 - inside) * (1.0 - smoothstep(0.0, 1.0, gr * 1.2));
    hc = mix(hc, col * 0.55 + vec3(0.22, 0.15, 0.1) * (0.5 + rough), rim * 0.0);
    float fade = 1.0 - smoothstep(0.93, 1.0, gr);
    float m = inside * fade;
    float ro = smoothstep(1.4, -0.2, sd - 1.6) * (1.0 - inside) * fade;   // buza ruptă: mortar/cărămidă proaspătă, mai deschis
    hcol = mix(hcol, col * 0.8 + vec3(0.28, 0.2, 0.15) * (0.55 + 0.7 * rough) * 0.55, ro * 0.85);
    hcol *= 1.0 - 0.32 * smoothstep(9.0, 0.5, sd) * (1.0 - inside) * (1.0 - smoothstep(0.85, 1.0, gr));
    hcol = mix(hcol, hc, m);
  }
  gl_FragColor = vec4(hcol, 1.0);
}`;
const SVS = `attribute vec2 aPos; attribute vec2 aUv; attribute vec4 aA; uniform vec2 uScreen; varying vec2 vUv; varying vec4 vA;
void main(){ vUv = aUv; vA = aA; gl_Position = vec4(aPos / uScreen * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0; }`;
const SFS = `precision mediump float; uniform sampler2D uImg; uniform vec3 uDust; uniform float uYel; varying vec2 vUv; varying vec4 vA;
void main(){
  if (vA.z > 0.5) { gl_FragColor = vec4(uDust * vA.y * 0.9, vA.y); return; }
  vec3 c = texture2D(uImg, vUv).rgb;
  if (uYel > 0.5) { float l = dot(c, vec3(.3,.59,.11)); c = mix(c, vec3(1.0, 0.8, 0.46) * l * 1.75, 0.93 * smoothstep(0.05, 0.22, c.r - c.b)); }
  c = c * vA.x + vec3(0.12, 0.09, 0.07) * vA.w;
  gl_FragColor = vec4(c * vA.y, vA.y);
}`;
const MAXS = 40, VPS = 18;        // cioburi × vârfuri (max 6 triunghiuri)
const FPV = 8;                    // flotanți pe vârf: pos2 uv2 aux4
let nV = 0;

function findBrick(px, py) {      // px,py în pixeli de imagine -> {r,i,cx,cy,hw,hh}
  py = ((py % IMG) + IMG) % IMG; px = ((px % IMG) + IMG) % IMG;
  let r = 0, bd = 1e9;
  for (let k = 0; k < ROWS.length; k++) { const c = (ROWS[k][0] + ROWS[k][1]) / 2, dd = Math.abs(c - py); if (dd < bd) { bd = dd; r = k; } }
  const R = ROWS[r], xs = R[2]; let best = 0, bx = 1e9, bc = 0;
  for (let i = 0; i < xs.length; i += 2) for (let s = -1; s <= 1; s++) {
    const x0 = xs[i] + s * IMG, x1 = xs[i + 1] + s * IMG, c = (x0 + x1) / 2, dd = px >= x0 && px <= x1 ? 0 : Math.min(Math.abs(px - x0), Math.abs(px - x1));
    if (dd < bx - 1e-6 || (dd === bx && Math.abs(px - c) < Math.abs(px - bc))) { bx = dd; best = i; bc = c; }
  }
  const x0 = xs[best], x1 = xs[best + 1], wrapC = ((bc % IMG) + IMG) % IMG;
  return { r, id: r * 100 + (((x0 % IMG) + IMG) % IMG >> 3), cx: wrapC, cy: (R[0] + R[1]) / 2, hw: (x1 - x0) / 2 - 2, hh: (R[1] - R[0]) / 2 - 3 };
}
function rnd(a, b) { return a + Math.random() * (b - a); }
function addShard(d, o) { if (d.shards.length >= MAXS) d.shards.shift(); d.shards.push(o); }

function breakBrick(T, x, y) {
  const d = T.data, b = findBrick(x * INV, y * INV);
  if (d.brk.some(k => k.id === b.id)) return false;
  if (d.brk.length >= NB) d.brk.shift();
  d.brk.push({ id: b.id, cx: b.cx, cy: b.cy, hw: b.hw, hh: b.hh, t: 0, seed: Math.random() * 5 });
  // centrul cărămizii pe ecran (cărămida poate fi tăiată de margine: raportăm la pixelul atins)
  const wr = v => v - IMG * Math.round(v / IMG), sx = x + wr(b.cx - x * INV) * S, sy = y + wr(b.cy - y * INV) * S;
  const bw = b.hw * 2 * S, bh = b.hh * 2 * S;
  for (let i = 0; i < 11; i++) {
    const big = i < 5, ox = rnd(-0.45, 0.45) * bw, oy = rnd(-0.4, 0.4) * bh, px = sx + ox, py = sy + oy, dx = px - x, dy = py - y, dl = Math.hypot(dx, dy) || 1;
    addShard(d, { x: px, y: py, u: ((b.cx + ox * INV) % IMG + IMG) % IMG, v: ((b.cy + oy * INV) % IMG + IMG) % IMG,
      vx: dx / dl * rnd(70, 230) + rnd(-80, 80), vy: rnd(-380, -110), a: rnd(0, 6.3), va: rnd(-16, 16), tp: rnd(0, 6.3), vt: rnd(-9, 9),
      s: big ? rnd(7, 13) : rnd(2.5, 5), life: rnd(1.0, 1.6), n: big ? 5 + (Math.random() * 2 | 0) : 4, seed: Math.random() * 6.3, dust: false });
  }
  for (let i = 0; i < 6; i++) addShard(d, { x: sx + rnd(-0.4, 0.4) * bw, y: sy + rnd(-0.3, 0.3) * bh, u: 0, v: 0, vx: rnd(-40, 40), vy: rnd(-45, -8), a: 0, va: 0, tp: 0, vt: 0, s: rnd(7, 12), life: rnd(0.7, 1.1), life0: 1, n: 7, seed: 0, dust: true });
  const S2 = G0.snd;
  if (S2.sample('caramida', { g: 0.9 })) S2.sample('cioburi', { g: 0.5, delay: 0.12, vary: 0.15 }); else S2.synth.brick();
  try { navigator.vibrate && navigator.vibrate(18); } catch (e) { /* ok */ }
  return true;
}
MZTex.register('caramida', {
  name: 'cărămidă',
  sounds: ['caramida', 'cioburi'],
  palettes: {
    rosu:   { name: 'roșie',   yel: 0, dust: [.72, .70, .66] },
    galben: { name: 'galbenă', yel: 1, dust: [.70, .64, .52] },
  },
  init(G) {
    G0 = G; const gl = G.gl;
    BR = G.prog(VS, FS, ['aP']); SH = G.prog(SVS, SFS, ['aPos', 'aUv', 'aA']);
    shBuf = gl.createBuffer(); vbuf = new Float32Array(MAXS * VPS * FPV);
    gl.bindBuffer(gl.ARRAY_BUFFER, shBuf); gl.bufferData(gl.ARRAY_BUFFER, vbuf.byteLength, gl.DYNAMIC_DRAW);
    // zgomot neted (64×64, filtrat liniar) pentru marginile rupte
    const N = 64, dd = new Uint8Array(N * N * 4); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 256 | 0;
    nzTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, nzTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, dd);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  },
  draw(T, rc) {
    const G = G0, gl = G.gl, p = T.pal, d = T.data;
    if (!d.brk) { d.brk = []; d.shards = []; d.ub = new Float32Array(NB * 8); }
    const img = G.img('caramida'), nrm = G.img('caramida', 'n');
    if (!img || !nrm) {   // cât se încarcă: culoare plată de cărămidă
      gl.clearColor(p.yel ? 0.62 : 0.5, p.yel ? 0.5 : 0.24, p.yel ? 0.3 : 0.16, 1); gl.clear(gl.COLOR_BUFFER_BIT); return;
    }
    const u = BR.u;
    gl.useProgram(BR.p); G.useQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, img); gl.uniform1i(u.uImg, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nrm); gl.uniform1i(u.uNrm, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, nzTex); gl.uniform1i(u.uNz, 2);
    gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform2f(u.uScreen, G.W, G.H);
    gl.uniform1f(u.uInv, INV); gl.uniform1f(u.uYel, p.yel);
    const ub = d.ub; ub.fill(-1);
    for (let i = 0; i < d.brk.length; i++) {
      const b = d.brk[i], o = i * 8; ub[o] = b.cx; ub[o + 1] = b.cy; ub[o + 2] = b.hw; ub[o + 3] = b.hh;
      ub[o + 4] = 0; ub[o + 5] = b.t < T_OPEN ? 0 : Math.min(1, (b.t - T_OPEN) / T_GROW); ub[o + 6] = b.seed; ub[o + 7] = 0;
    }
    for (let i = d.brk.length; i < NB; i++) ub[i * 8 + 4] = -1;
    gl.uniform4fv(u.uB, ub);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    const sh = d.shards; if (!sh.length) return;
    // cioburi (poligoane cu textura cărămizii) și praf
    let o = 0; const OX = rc[0], OY = rc[1];
    for (let k = 0; k < sh.length; k++) {
      const s = sh[k], n = s.n;
      if (s.dust) {
        const al = Math.max(0, s.life / (s.life0 || 1)) * 0.0 + Math.max(0, Math.min(1, s.life / 0.9)) * 0.34;
        for (let j = 0; j < n; j++) {
          const a1 = j / n * 6.283, a2 = (j + 1) / n * 6.283;
          vbuf[o++] = OX + s.x; vbuf[o++] = OY + s.y; vbuf[o++] = 0; vbuf[o++] = 0; vbuf[o++] = 1; vbuf[o++] = al; vbuf[o++] = 1; vbuf[o++] = 0;
          vbuf[o++] = OX + s.x + Math.cos(a1) * s.s; vbuf[o++] = OY + s.y + Math.sin(a1) * s.s; vbuf[o++] = 0; vbuf[o++] = 0; vbuf[o++] = 1; vbuf[o++] = 0; vbuf[o++] = 1; vbuf[o++] = 0;
          vbuf[o++] = OX + s.x + Math.cos(a2) * s.s; vbuf[o++] = OY + s.y + Math.sin(a2) * s.s; vbuf[o++] = 0; vbuf[o++] = 0; vbuf[o++] = 1; vbuf[o++] = 0; vbuf[o++] = 1; vbuf[o++] = 0;
        }
        continue;
      }
      const al = Math.min(1, s.life * 3), cs = Math.cos(s.tp), ca = Math.cos(s.a), sa = Math.sin(s.a);
      const shade = 0.72 + 0.38 * (0.5 + 0.5 * Math.sin(s.a * 1 + s.tp * 0.5 + 0.6)) * (0.5 + 0.5 * Math.abs(cs)), rim = 0.18 * (1 - Math.abs(cs));
      for (let j = 0; j < n; j++) {
        const j2 = (j + 1) % n, r1 = s.s * (0.75 + 0.45 * Math.sin(s.seed + j * 2.3)), r2 = s.s * (0.75 + 0.45 * Math.sin(s.seed + j2 * 2.3));
        const l1x = Math.cos(j / n * 6.283) * r1, l1y = Math.sin(j / n * 6.283) * r1 * 0.7, l2x = Math.cos(j2 / n * 6.283) * r2, l2y = Math.sin(j2 / n * 6.283) * r2 * 0.7;
        const ex = [0, l1x, l2x], ey = [0, l1y, l2y];
        for (let v = 0; v < 3; v++) {
          const lx = ex[v], ly = ey[v], fx = lx * cs;
          vbuf[o++] = OX + s.x + fx * ca - ly * sa; vbuf[o++] = OY + s.y + fx * sa + ly * ca;
          vbuf[o++] = (s.u + lx * INV) / 1024; vbuf[o++] = (s.v + ly * INV) / 1024;
          vbuf[o++] = shade * (v === 0 ? 1 : 0.92); vbuf[o++] = al; vbuf[o++] = 0; vbuf[o++] = rim;
        }
      }
    }
    nV = o / FPV;
    if (!nV) return;
    gl.useProgram(SH.p); gl.bindBuffer(gl.ARRAY_BUFFER, shBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vbuf);
    G.attrs(3); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, img); gl.uniform1i(SH.u.uImg, 0);
    gl.uniform2f(SH.u.uScreen, G.W, G.H); gl.uniform3fv(SH.u.uDust, p.dust); gl.uniform1f(SH.u.uYel, p.yel);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, nV);
    gl.disable(gl.BLEND);
  },
  tap(T, x, y) { if (T.data.brk) breakBrick(T, x, y); },
  down(T, x, y) { if (T.data.brk) breakBrick(T, x, y); },
  move(T, x, y) { if (T.data.brk) breakBrick(T, x, y); },
  up() {},
  step(T, dt) {
    const d = T.data; if (!d.brk) return false;
    for (let i = 0; i < d.brk.length; i++) d.brk[i].t += dt;
    if (d.brk.length && d.brk[0].t > T_OPEN + T_GROW + 0.05) d.brk = d.brk.filter(b => b.t < T_OPEN + T_GROW + 0.05);
    const sh = d.shards;
    for (let i = 0; i < sh.length; i++) {
      const s = sh[i]; s.life -= dt;
      if (s.dust) { s.vy -= 6 * dt; s.vx *= 0.97; s.s += 20 * dt; }
      else { s.vy += 1500 * dt; s.vx *= 0.995; s.a += s.va * dt; s.tp += s.vt * dt; }
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    let w = 0; for (let i = 0; i < sh.length; i++) if (sh[i].life > 0) sh[w++] = sh[i];
    sh.length = w;
    return d.brk.length > 0 || sh.length > 0;
  },
  release() {},
});
})();
