'use strict';
// CAM 3D — din modelul 3D (Atelier 3D, .glb) sau dintr-o suprafață z = f(x, y) face program Okuma OSP:
//   • piesă de rotație (simetrică față de o axă) → STRUNG: profilul exact, degroșare LAP G85 + finisare G87 + retezare;
//   • orice altă formă → FREZĂ: relief 3D văzut de sus, degroșare în trepte cu freză cilindro-frontală (hartă de înălțimi
//     dilatată cu raza sculei, adaos 0.3 mm pe pereți) + finisare cu freză sferică (drop-cutter exact pe triunghiuri rasterizate).
// Fără DOM: merge în node (server, fir separat) și în browser. Coordonate model: mm, Z în sus.
(function (G) {
const CNC = G.CNC || (typeof require !== 'undefined' ? require('./nucleu.js') : null);
const CAMS = G.CNCCAM || (typeof require !== 'undefined' ? require('./cam.js') : null);
const C3 = {};
const f3 = v => { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toString(); };
const f1 = v => { const r = Math.round(v * 10) / 10; return (Object.is(r, -0) ? 0 : r).toString(); };

// ---------------------------------------------------------------- GLB → triunghiuri (mm, Z în sus)
C3.dinGLB = function (buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('fișierul nu e GLB');
  let off = 12, J = null, BIN = null;
  while (off < u8.length) {
    const len = dv.getUint32(off, true), tip = dv.getUint32(off + 4, true), d = u8.subarray(off + 8, off + 8 + len);
    if (tip === 0x4E4F534A) J = JSON.parse(new TextDecoder().decode(d)); else if (tip === 0x004E4942) BIN = d;
    off += 8 + len;
  }
  if (!J || !BIN) throw new Error('GLB incomplet');
  const acc = i => {
    const a = J.accessors[i], bv = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const o = (bv.byteOffset || 0) + (a.byteOffset || 0), str = bv.byteStride || 0, out = new Float64Array(a.count * n);
    const sz = { 5126: 4, 5125: 4, 5123: 2, 5121: 1, 5122: 2, 5120: 1 }[a.componentType], step = str || sz * n;
    const v = new DataView(BIN.buffer, BIN.byteOffset, BIN.byteLength);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
      const p = o + k * step + c * sz;
      out[k * n + c] = a.componentType === 5126 ? v.getFloat32(p, true) : a.componentType === 5125 ? v.getUint32(p, true) : a.componentType === 5123 ? v.getUint16(p, true) : a.componentType === 5121 ? v.getUint8(p) : a.componentType === 5122 ? v.getInt16(p, true) : v.getInt8(p);
    }
    return out;
  };
  const mul = (a, b) => { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return r; };
  const trs = n => {
    if (n.matrix) return n.matrix.slice();
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const tri = [];
  const unitate = (J.asset && J.asset.extras && J.asset.extras.sculta_unit === 'mm') ? 1000 : 1000; // glTF e în metri
  const viziteaza = (ni, M) => {
    const n = J.nodes[ni], m = mul(M, trs(n));
    if (n.mesh != null) for (const p of J.meshes[n.mesh].primitives) {
      if (p.mode != null && p.mode !== 4) continue;
      const P = acc(p.attributes.POSITION), idx = p.indices != null ? acc(p.indices) : null, cnt = idx ? idx.length : P.length / 3;
      for (let k = 0; k < cnt; k++) {
        const i = idx ? idx[k] : k, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
        tri.push(X * unitate, -Z * unitate, Y * unitate); // Y-sus (glTF) → Z-sus
      }
    }
    for (const c of n.children || []) viziteaza(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const ni of (J.scenes[J.scene || 0] || { nodes: J.nodes.map((_, i) => i) }).nodes) viziteaza(ni, I);
  return new Float64Array(tri);
};
C3.cutie = function (T) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < T.length; i += 3) for (let c = 0; c < 3; c++) { const v = T[i + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  return { lo, hi, dim: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] };
};
// orientare (ce față a obiectului privește în sus) + scară + mutare: colțul minim în (0, 0, 0)
C3.transforma = function (T, o) {
  const out = new Float64Array(T.length), s = o.scara || 1, ori = o.orientare || 'sus';
  for (let i = 0; i < T.length; i += 3) {
    let x = T[i], y = T[i + 1], z = T[i + 2];
    if (ori === 'fata') { const t = y; y = z; z = -t; }             // fața (−Y) privește în sus
    else if (ori === 'spate') { const t = y; y = -z; z = t; }      // spatele (+Y) în sus
    else if (ori === 'dreapta') { const t = x; x = y; y = z; z = t; }   // +X în sus
    else if (ori === 'stanga') { const t = x; x = -y; y = z; z = -t; }  // −X în sus
    else if (ori === 'jos') { z = -z; y = -y; }
    out[i] = x * s; out[i + 1] = y * s; out[i + 2] = z * s;
  }
  const b = C3.cutie(out);
  for (let i = 0; i < out.length; i += 3) { out[i] -= b.lo[0]; out[i + 1] -= b.lo[1]; out[i + 2] -= b.lo[2]; }
  return out;
};

// ---------------------------------------------------------------- rotație: e piesă de strung?
// pentru fiecare axă: felii perpendiculare; în fiecare felie, raza maximă pe 12 sectoare; simetric dacă sectoarele sunt egale
C3.analizaRotatie = function (T) {
  const b = C3.cutie(T); let cel = null;
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, cu = (b.lo[u] + b.hi[u]) / 2, cv = (b.lo[v] + b.hi[v]) / 2;
    const L = b.dim[ax]; if (L < 1e-6) continue;
    const NB = 80, NS = 12, mx = new Float64Array(NB * NS), prof = new Float64Array(NB);
    const add = (t, pu, pv) => {
      const bi = Math.min(NB - 1, Math.max(0, Math.floor((t - b.lo[ax]) / L * NB)));
      const du = pu - cu, dv = pv - cv, r = Math.hypot(du, dv), si = Math.min(NS - 1, Math.floor((Math.atan2(dv, du) + Math.PI) / (2 * Math.PI) * NS));
      if (r > mx[bi * NS + si]) mx[bi * NS + si] = r; if (r > prof[bi]) prof[bi] = r;
    };
    for (let i = 0; i < T.length; i += 9) {
      // puncte pe triunghi (vârfuri, mijloace de laturi, centru) — destul pentru plase de rotație
      const P = [[T[i], T[i + 1], T[i + 2]], [T[i + 3], T[i + 4], T[i + 5]], [T[i + 6], T[i + 7], T[i + 8]]];
      const pts = [P[0], P[1], P[2]];
      for (const w of [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3], [0.25, 0.75, 0], [0.75, 0.25, 0], [0, 0.25, 0.75], [0, 0.75, 0.25], [0.25, 0, 0.75], [0.75, 0, 0.25]]) pts.push([0, 1, 2].map(c => P[0][c] * w[0] + P[1][c] * w[1] + P[2][c] * w[2]));
      for (const p of pts) add(p[ax], p[u], p[v]);
    }
    let s = 0, n = 0;
    for (let bi = 0; bi < NB; bi++) {
      let lo = Infinity, hi = 0, plin = 0;
      for (let si = 0; si < NS; si++) { const r = mx[bi * NS + si]; if (r > 0) { plin++; if (r < lo) lo = r; if (r > hi) hi = r; } }
      if (hi < 0.5 || plin < 9) { if (hi > 0.5) { n++; } continue; }
      s += lo / hi; n++;
    }
    const scor = n ? s / n : 0;
    if (!cel || scor > cel.scor) cel = { ax, scor, L, Dmax: 2 * Math.max(...prof), cu, cv };
  }
  return cel;
};
// profilul exact (rază max. în felii de 0.2 mm) de-a lungul axei ax, cu triunghiuri tăiate în felii
C3.profilRotatie = function (T, ax, cu, cv, pas) {
  const b = C3.cutie(T), u = (ax + 1) % 3, v = (ax + 2) % 3, L = b.dim[ax], n = Math.max(2, Math.ceil(L / pas) + 1), R = new Float64Array(n);
  const r = p => Math.hypot(p[u] - cu, p[v] - cv);
  for (let i = 0; i < T.length; i += 9) {
    const P = [[T[i], T[i + 1], T[i + 2]], [T[i + 3], T[i + 4], T[i + 5]], [T[i + 6], T[i + 7], T[i + 8]]];
    const t0 = Math.min(P[0][ax], P[1][ax], P[2][ax]), t1 = Math.max(P[0][ax], P[1][ax], P[2][ax]);
    const k0 = Math.max(0, Math.floor((t0 - b.lo[ax]) / pas)), k1 = Math.min(n - 1, Math.ceil((t1 - b.lo[ax]) / pas));
    for (let k = k0; k <= k1; k++) {
      const t = b.lo[ax] + k * pas; let m = 0;
      // intersecția triunghiului cu planul t: puncte pe laturi + vârfuri din plan
      for (let e = 0; e < 3; e++) {
        const A = P[e], B = P[(e + 1) % 3], da = A[ax] - t, db = B[ax] - t;
        if (Math.abs(da) < 1e-9) m = Math.max(m, r(A));
        if (da * db < 0) { const w = da / (da - db); m = Math.max(m, r([A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w, A[2] + (B[2] - A[2]) * w])); }
      }
      if (m > R[k]) R[k] = m;
    }
  }
  return { R, pas, L };
};
// Douglas–Peucker pe (d, z)
function simplifica(P, tol) {
  if (P.length < 3) return P.slice();
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const st = [[0, P.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const A = P[a], B = P[b], dx = B.z - A.z, dy = B.d - A.d, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i].z - A.z) * dy - (P[i].d - A.d) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return P.filter((_, i) => keep[i]);
}
C3.programStrung = function (T, o) {
  const an = o.analiza || C3.analizaRotatie(T);
  const pr = C3.profilRotatie(T, an.ax, an.cu, an.cv, 0.2);
  // capătul cu diametrul mai mic spre față (de obicei mai ușor de prins invers), dar evităm adânciturile spre mandrină
  let R = Array.from(pr.R); const scad = a => { let s = 0; for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1] - 0.05) s += a[i - 1] - a[i]; return s; };
  if (scad(R.slice().reverse()) < scad(R)) R = R.reverse();
  return strungDinPuncte(R.map((r, i) => ({ d: Math.max(0, 2 * r), z: -i * pr.pas })), pr.L, o);
};
function strungDinPuncte(pts, Lp, o) {
  const Dmax = Math.max(...pts.map(p => p.d));
  const D = Math.ceil((Dmax + 2) / 5) * 5, iesire = Math.ceil(Lp + 3 + 3 + 10), Ls = iesire + 30;
  // fața piesei la Z0: primul punct de la diametrul 0 (axa) dacă piesa e plină
  pts = simplifica(pts, 0.03).map(p => ({ d: Math.round(p.d * 1000) / 1000, z: Math.round(p.z * 1000) / 1000 }));
  // fără puncte sub 1 mm diametru la capete (vârfuri ascuțite): începe din axă
  if (pts[0].d < 0.5) pts[0].d = 0;
  const pc = { semif: { D, L: Ls, iesire }, material: o.material || 'aluminiu', profil: pts.map(p => ({ d: p.d, z: p.z })), gaura: null, filet: null, lungime: Math.round(Lp * 100) / 100 };
  const r = CAMS.genereazaStrung(pc);
  const cod = r.cod.replace('O1100 (PIESA GENERATA - ATELIER CNC)', 'O1300 (' + (o.titlu || 'PIESA DIN ATELIER 3D').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()]/g, '').slice(0, 40) + ')');
  return { masina: 'strung', cod, semif: pc.semif, material: pc.material, piesa: pc, scule: r.scule,
    operatii: r.operatii,
    dimensiuni: 'Ø' + f1(Dmax) + ' × ' + f1(Lp) + ' mm (corp de rotație, ' + pts.length + ' puncte de profil)' };
}


// ---------------------------------------------------------------- freză: hartă de înălțimi și trasee
// rasterizare de sus: pentru fiecare celulă, cea mai înaltă suprafață a modelului (z-buffer)
C3.harta = function (T, L, W, g) {
  const nx = Math.ceil(L / g) + 1, ny = Math.ceil(W / g) + 1, Hm = new Float32Array(nx * ny).fill(-Infinity);
  for (let i = 0; i < T.length; i += 9) {
    const x0 = T[i], y0 = T[i + 1], z0 = T[i + 2], x1 = T[i + 3], y1 = T[i + 4], z1 = T[i + 5], x2 = T[i + 6], y2 = T[i + 7], z2 = T[i + 8];
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    const i0 = Math.max(0, Math.floor(Math.min(x0, x1, x2) / g)), i1 = Math.min(nx - 1, Math.ceil(Math.max(x0, x1, x2) / g));
    const j0 = Math.max(0, Math.floor(Math.min(y0, y1, y2) / g)), j1 = Math.min(ny - 1, Math.ceil(Math.max(y0, y1, y2) / g));
    if (Math.abs(den) < 1e-12) { // triunghi vertical: muchiile contează (pereți)
      for (const [ax, ay, az, bx, by, bz] of [[x0, y0, z0, x1, y1, z1], [x1, y1, z1, x2, y2, z2], [x2, y2, z2, x0, y0, z0]]) {
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (g * 0.5)));
        for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, I = Math.round(x / g), J = Math.round(y / g); if (I >= 0 && J >= 0 && I < nx && J < ny && z > Hm[J * nx + I]) Hm[J * nx + I] = z; }
      }
      continue;
    }
    for (let j = j0; j <= j1; j++) {
      const y = j * g;
      for (let ii = i0; ii <= i1; ii++) {
        const x = ii * g;
        const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den, b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const z = a * z0 + b * z1 + c * z2;
        if (z > Hm[j * nx + ii]) Hm[j * nx + ii] = z;
      }
    }
  }
  return { nx, ny, g, h: Hm };
};
// dilatare cu discul sculei: flat → max(h); ball → max(h + sqrt(R²-d²) - R)
function offset(S, nx, ny, g, R, bila, adaos) {
  const out = new Float32Array(nx * ny), r = Math.ceil(R / g), dk = [];
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const d = Math.hypot(di, dj) * g; if (d <= R + 1e-9) dk.push([di, dj, bila ? Math.sqrt(Math.max(0, R * R - d * d)) - R : 0]); }
  // rânduri: max pe fiecare linie întâi (pentru flat e separabil pe cercuri, dar păstrăm exactitatea)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let m = -Infinity;
    for (let k = 0; k < dk.length; k++) {
      const I = i + dk[k][0], J = j + dk[k][1]; if (I < 0 || J < 0 || I >= nx || J >= ny) continue;
      const v = S[J * nx + I] + dk[k][2] + (adaos ? adaos[J * nx + I] : 0); if (v > m) m = v;
    }
    out[j * nx + i] = m;
  }
  return out;
}
function maxPatrat(Z, nx, ny, r) {
  const A = new Float32Array(nx * ny), B = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let m = -Infinity; for (let k = Math.max(0, i - r); k <= Math.min(nx - 1, i + r); k++) { const v = Z[j * nx + k]; if (v > m) m = v; } A[j * nx + i] = m; }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { let m = -Infinity; for (let k = Math.max(0, j - r); k <= Math.min(ny - 1, j + r); k++) { const v = A[k * nx + i]; if (v > m) m = v; } B[j * nx + i] = m; }
  return B;
}
// regimuri după material și sculă
function regim(material, D, z, tip) {
  const mat = (CNC && CNC.MATERIALE[material]) || { vc: [150, 300] };
  const vc = (mat.vc[0] * 0.5 + mat.vc[1] * 0.5) * (tip === 'finisare' ? 1.1 : 0.9);
  const S = Math.round(Math.min(12000, vc * 1000 / (Math.PI * D)) / 50) * 50;
  const fz = { aluminiu: 0.05, plastic: 0.08, alama: 0.04, otel: 0.03, inox: 0.022 }[material] || 0.035;
  const F = Math.round(Math.min(3000, fz * z * S * (tip === 'finisare' ? 1.4 : 1)) / 10) * 10;
  return { S, F, Fp: Math.max(60, Math.round(F / 3 / 10) * 10) };
}
// linia de puncte (x, z) → puncte simplificate (toleranță tol)
function simplificaXZ(P, tol) {
  if (P.length < 3) return P;
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1; const A = P[a], B = P[b], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - A[0]) * dz - (P[i][1] - A[1]) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return P.filter((_, i) => keep[i]);
}
// T: triunghiuri deja orientate (Z în sus, colțul minim în 0); o: { material, marimeMax, inaltimeMax, titlu }
C3.programFreza = function (T, o) {
  const b0 = C3.cutie(T);
  const material = o.material || 'aluminiu';
  const marg = o.margine != null ? o.margine : 6;
  const Lm = b0.dim[0], Wm = b0.dim[1], Hm = b0.dim[2];
  // semifabricatul: modelul + margini, o placă de bază de 10 mm sub el (fălcile prind 8 mm din ea), 0.5 mm de planat deasupra
  const baza = o.baza != null ? o.baza : 10, sus = 0.5;
  const L = Math.ceil(Lm + 2 * marg), W = Math.ceil(Wm + 2 * marg), H = Math.ceil(Hm + sus + baza);
  const zb = -(Hm + sus); // nivelul plăcii de bază (podeaua din jurul modelului)
  // rezoluție: ~250k celule
  const g = Math.max(0.25, Math.round(Math.sqrt(L * W / 250000) * 20) / 20);
  // modelul în coordonatele mașinii: X0 stânga, Y0 la mijloc, Z0 sus
  const Tm = new Float64Array(T.length);
  for (let i = 0; i < T.length; i += 3) { Tm[i] = T[i] + marg; Tm[i + 1] = T[i + 1] + marg; Tm[i + 2] = T[i + 2] + zb; }
  const hr = C3.harta(Tm, L, W, g), nx = hr.nx, ny = hr.ny;
  const S = new Float32Array(nx * ny), adaos = new Float32Array(nx * ny);
  for (let q = 0; q < S.length; q++) { const v = hr.h[q]; S[q] = v > zb ? v : zb; adaos[q] = v > zb + 0.01 ? 0.3 : 0; }
  // sculele: degroșare după înălțime, finisare sferică
  const Dr = Hm <= 40 ? 10 : Hm <= 70 ? 16 : 20, Rr = Dr / 2, zr = Dr <= 10 ? 3 : 4;
  const Df = Hm <= 30 ? 6 : Hm <= 50 ? 8 : 10, Rf = Df / 2;
  const Zr = offset(S, nx, ny, g, Rr, false, adaos), Zf = offset(S, nx, ny, g, Rf, true, null);
  // ce poate rămâne după degroșare între linii (creste lângă pereți): Zr dilatat încă o dată cu raza → înălțimea sigură de trecere
  // + raza sculei care trece pe deasupra → maxim pe pătrat (mai larg decât discul, deci sigur), separabil și rapid
  const Zs = maxPatrat(Zr, nx, ny, Math.ceil(2 * Rr / g) + 1), Zsf = maxPatrat(Zr, nx, ny, Math.ceil((Rr + Rf) / g) + 1);
  const rR = regim(material, Dr, zr, 'degrosare'), rF = regim(material, Df, 2, 'finisare'), rP = regim(material, 50, 5, 'degrosare');
  const sigur = 5, L_ = [];
  const titlu = (o.titlu || 'RELIEF 3D').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()]/g, '').slice(0, 40);
  L_.push('O2300 (' + titlu + ')', '(SEMIFABRICAT ' + L + ' X ' + W + ' X ' + H + ' ' + material.toUpperCase() + ', IN MENGHINA)', '(ORIGINE: X0 STANGA, Y0 MIJLOC, Z0 SUS)', 'G15 H1', 'G90 G17');
  // 1. planare 0.5 mm cu freza frontală
  L_.push('N1 (PLANARE)', 'T1 M06 (FREZA FRONTALA D50)', 'G56 H1', 'S' + rP.S + ' M03', 'G00 X-30 Y' + f3(-W / 2 + 15) + ' Z' + sigur + ' M08', 'G01 Z' + f3(-sus) + ' F' + rP.Fp);
  for (let y = -W / 2 + 15, k = 0; y < W / 2 + 15; y += 35, k++) { L_.push('G01 Y' + f3(y) + ' F' + rP.F, 'X' + f3(k % 2 ? -30 : L + 30)); }
  L_.push('G00 Z' + sigur);
  // 2. degroșare în trepte
  const ap = Math.min(Dr * 0.3, material === 'otel' || material === 'inox' ? 1.5 : 2.5), ae = Dr * 0.55;
  L_.push('N2 (DEGROSARE IN TREPTE, ADAOS 0.3)', 'T2 M06 (FREZA D' + Dr + ')', 'G56 H2', 'S' + rR.S + ' M03', 'G00 X-' + (Rr + 3) + ' Y0 Z' + sigur + ' M08');
  const niveluri = []; for (let z = -sus - ap; z > zb + 1e-6; z -= ap) niveluri.push(z); niveluri.push(zb);
  // liniile pe Y: de la marginea semifabricatului (scula iese puțin în aer) + câte o linie lipită de model pe fiecare parte,
  // altfel banda de margine (mai îngustă decât freza) rămâne netăiată lângă pereții exteriori
  const yLin = []; { const y0 = -W / 2 - Rr * 0.4, y1 = W / 2 + Rr * 0.4, n = Math.max(1, Math.ceil((y1 - y0) / ae)); for (let k = 0; k <= n; k++) yLin.push(y0 + (y1 - y0) * k / n);
    const yb = Wm / 2 + 0.35 + Rr; if (yb < W / 2 + Rr * 0.4) yLin.push(-yb, yb); yLin.sort((a, b) => a - b); }
  const iX = x => Math.round(Math.min(Math.max(x, 0), L) / g), jY = y => Math.round(Math.min(Math.max(y + W / 2, 0), W) / g);
  const zLa = (Z, x, y) => Z[jY(y) * nx + iX(x)];
  let zCur = sigur;
  const pozCur = { x: -(Rr + 3), y: 0 };
  const retrage = z => { if (zCur < z - 1e-6) { L_.push('G00 Z' + f3(z)); zCur = z; } };
  let prev = -sus;
  for (const zl of niveluri) {
    let dir = 1;
    for (const y of yLin) {
      // probe pe X: tool centru de la -R*0.6 la L+R*0.6
      const xs = []; for (let x = -Rr * 0.6; x <= L + Rr * 0.6 + 1e-6; x += g) xs.push(x);
      if (dir < 0) xs.reverse();
      const z = xs.map(x => Math.max(zl, zLa(Zr, x, y)));
      // tronsoane unde e de tăiat (sub nivelul anterior)
      let k = 0;
      while (k < xs.length) {
        while (k < xs.length && z[k] >= prev - 0.01) k++;
        if (k >= xs.length) break;
        let e = k; while (e < xs.length && z[e] < prev - 0.01) e++;
        const pts = []; for (let q = Math.max(0, k - 1); q < Math.min(xs.length, e + 1); q++) pts.push([xs[q], Math.max(z[q], zl)]);
        const sp = simplificaXZ(pts, 0.05);
        // apropiere: peste tot ce e între poziția curentă și start, la max(înălțime traversată)+1
        const x0 = sp[0][0];
        let hTrav = -Infinity; { const a = Math.min(pozCur.x, x0), bb = Math.max(pozCur.x, x0), ya = Math.min(pozCur.y, y), yb = Math.max(pozCur.y, y); for (let xx = a; xx <= bb + 1e-6; xx += g) for (let yy = ya; yy <= yb + 1e-6; yy += g) hTrav = Math.max(hTrav, zLa(Zs, xx, yy)); }
        const zTrav = Math.min(sigur, Math.max(hTrav, prev, sp[0][1]) + 1);
        if (zCur < zTrav - 1e-6) retrage(zTrav);
        L_.push('G00 X' + f3(x0) + ' Y' + f3(y)); if (zCur > zTrav + 1e-6) { L_.push('G00 Z' + f3(zTrav)); zCur = zTrav; }
        L_.push('G01 Z' + f3(sp[0][1]) + ' F' + rR.Fp);
        let first = true;
        for (const [x, zz] of sp.slice(1)) { L_.push('X' + f3(x) + ' Z' + f3(zz) + (first ? ' F' + rR.F : '')); first = false; }
        zCur = sp[sp.length - 1][1]; pozCur.x = sp[sp.length - 1][0]; pozCur.y = y;
        k = e;
      }
      dir = -dir;
    }
    prev = zl;
  }
  retrage(sigur);
  // 3. finisare cu freza sferică, linii pe X, doar unde e modelul
  const pasY = Math.max(0.35, Math.min(1.2, Df * 0.12, Math.sqrt(4 * 0.02 * Rf) * 1.6));
  L_.push('G00 Z' + sigur, 'N3 (FINISARE 3D FREZA SFERICA)', 'T6 M06 (FREZA SFERICA D' + Df + ')', 'G56 H6', 'S' + rF.S + ' M03', 'G00 X-' + (Rf + 2) + ' Y0 Z' + sigur + ' M08');
  zCur = sigur;
  let nLinii = 0; const yF = []; { const ya = -Wm / 2 - Rf + 0.05 + (marg - (W - Wm) / 2), yb = Wm / 2 + Rf - 0.05, n = Math.max(1, Math.ceil((yb - ya) / pasY)); for (let k = 0; k <= n; k++) yF.push(ya + (yb - ya) * k / n); }
  let dir = 1;
  const areModel = (x, y) => zLa(Zf, x, y) > zb + 0.005;
  for (const y of yF) {
    const xs = []; for (let x = marg - Rf; x <= marg + Lm + Rf + 1e-6; x += g) xs.push(x);
    if (dir < 0) xs.reverse();
    let k = 0;
    while (k < xs.length) {
      while (k < xs.length && !areModel(xs[k], y)) k++;
      if (k >= xs.length) break;
      let e = k; while (e < xs.length && areModel(xs[e], y)) e++;
      const pts = []; for (let q = Math.max(0, k - 2); q < Math.min(xs.length, e + 2); q++) pts.push([xs[q], zLa(Zf, xs[q], y)]);
      const sp = simplificaXZ(pts, 0.015);
      // peste ce a rămas după degroșare (Zr acoperă și văile prea înguste pentru freza mare)
      let hTrav = -Infinity; { const a = Math.min(pozCur.x, sp[0][0]), bb = Math.max(pozCur.x, sp[0][0]), ya = Math.min(pozCur.y, y), yb = Math.max(pozCur.y, y); for (let xx = a; xx <= bb + 1e-6; xx += g) for (let yy = ya; yy <= yb + 1e-6; yy += g) hTrav = Math.max(hTrav, zLa(Zf, xx, yy), zLa(Zsf, xx, yy)); }
      const zTrav = Math.min(sigur, Math.max(hTrav, sp[0][1]) + 1);
      if (zCur < zTrav - 1e-6) { L_.push('G00 Z' + f3(zTrav)); zCur = zTrav; }
      L_.push('G00 X' + f3(sp[0][0]) + ' Y' + f3(y)); if (zCur > zTrav + 1e-6) { L_.push('G00 Z' + f3(zTrav)); zCur = zTrav; }
      L_.push('G01 Z' + f3(sp[0][1]) + ' F' + rF.Fp);
      let first = true;
      for (const [x, zz] of sp.slice(1)) { L_.push('X' + f3(x) + ' Z' + f3(zz) + (first ? ' F' + rF.F : '')); first = false; }
      zCur = sp[sp.length - 1][1]; pozCur.x = sp[sp.length - 1][0]; pozCur.y = y; nLinii++;
      k = e;
    }
    dir = -dir;
  }
  // 4. finisare de rest cu freza sferică Ø3: unde bila mare nu încape (văi înguste, colțuri interioare)
  // M = ce lasă bila Df (anvelopa ei); Mt / Z3 = vârful bilei Ø3 pe materialul rămas / pe model; unde Mt > Z3 a rămas material
  const R3 = 1.5, rest = { linii: 0, treceri: 0, max: 0 };
  if (Rf > R3 + 0.2 && o.rest !== false) {
    const M = new Float32Array(nx * ny), rr = Math.ceil(Rf / g), dk = [];
    for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) { const d = Math.hypot(di, dj) * g; if (d <= Rf) dk.push(di, dj, Rf - Math.sqrt(Rf * Rf - d * d)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let m = Infinity;
      for (let k = 0; k < dk.length; k += 3) { const I = i + dk[k], J = j + dk[k + 1]; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const v = Zf[J * nx + I] + dk[k + 2]; if (v < m) m = v; }
      M[j * nx + i] = Math.max(S[j * nx + i], m);
    }
    const Z3 = offset(S, nx, ny, g, R3, true, null), Mt = offset(M, nx, ny, g, R3, true, null);
    const lipsa = q => Mt[q] - Z3[q] > 0.04;
    let nRest = 0; for (let q = 0; q < Z3.length; q++) if (lipsa(q)) { nRest++; rest.max = Math.max(rest.max, Mt[q] - Z3[q]); }
    if (nRest * g * g > 1) {
      const ap3 = material === 'otel' || material === 'inox' ? 0.3 : 0.8, r3 = regim(material, 3, 2, 'finisare'), pas3 = 0.3;
      L_.push('G00 Z' + sigur, 'N4 (FINISARE DE REST FREZA SFERICA D3)', 'T7 M06 (FREZA SFERICA D3)', 'G56 H7', 'S' + r3.S + ' M03', 'G00 X-3 Y0 Z' + sigur + ' M08');
      zCur = sigur;
      const lipsaXY = (x, y) => { const i = iX(x), j = jY(y); for (let dj = -1; dj <= 1; dj++) for (let di = -2; di <= 2; di++) { const I = i + di, J = j + dj; if (I >= 0 && J >= 0 && I < nx && J < ny && lipsa(J * nx + I)) return true; } return false; };
      // întâi planul (linii → tronsoane → câte treceri), apoi bugetul: dacă iese prea mult, rărim liniile (pas mai mare)
      // o sculă Ø3 reală curăță colțuri și văi, nu fante adânci: cel mult maxRest mm sub ce a rămas
      const maxRest = 4, plan = [];
      for (let y = -W / 2 + g; y <= W / 2 - g + 1e-6; y += pas3) {
        const xs = []; for (let x = 0; x <= L + 1e-6; x += g) xs.push(x);
        const segs = []; let k = 0;
        while (k < xs.length) {
          while (k < xs.length && !lipsaXY(xs[k], y)) k++;
          if (k >= xs.length) break;
          let e = k; while (e < xs.length && lipsaXY(xs[e], y)) e++;
          const seg = xs.slice(Math.max(0, k - 1), Math.min(xs.length, e + 1));
          const zz = seg.map(x => zLa(Z3, x, y)), zm = seg.map(x => zLa(Mt, x, y));
          let ad = 0; for (let q = 0; q < seg.length; q++) ad = Math.max(ad, zm[q] - zz[q]);
          segs.push({ seg, zz, zm, nT: Math.max(1, Math.ceil(Math.min(ad, maxRest) / ap3 - 1e-6)) });
          k = e;
        }
        if (segs.length) plan.push({ y, segs });
      }
      const tot = plan.reduce((a, l) => a + l.segs.reduce((b, q) => b + q.nT, 0), 0), rar = Math.min(3, Math.max(1, Math.ceil(tot / 800)));
      rest.pas = pas3 * rar; rest.curatat = Math.min(rest.max, maxRest);
      let dir3 = 1;
      plan.forEach((l, li) => {
        if (li % rar) return;
        const y = l.y, segs = dir3 < 0 ? l.segs.slice().reverse() : l.segs;
        for (const q of segs) {
          const ord = dir3 < 0 ? q.seg.map((_, i) => q.seg.length - 1 - i) : q.seg.map((_, i) => i);
          for (let t = 1; t <= q.nT; t++) {
            const sp = simplificaXZ(ord.map(i => [q.seg[i], Math.max(q.zz[i], q.zm[i] - Math.min(t * ap3, maxRest))]), 0.01);
            let hTrav = -Infinity; { const a = Math.min(pozCur.x, sp[0][0]), bb = Math.max(pozCur.x, sp[0][0]), ya = Math.min(pozCur.y, y), yb = Math.max(pozCur.y, y); for (let xx = a; xx <= bb + 1e-6; xx += g) for (let yy = ya; yy <= yb + 1e-6; yy += g) hTrav = Math.max(hTrav, zLa(Mt, xx, yy)); }
            const zTrav = Math.min(sigur, Math.max(hTrav, sp[0][1]) + 1);
            if (zCur < zTrav - 1e-6) { L_.push('G00 Z' + f3(zTrav)); zCur = zTrav; }
            L_.push('G00 X' + f3(sp[0][0]) + ' Y' + f3(y)); if (zCur > zTrav + 1e-6) { L_.push('G00 Z' + f3(zTrav)); zCur = zTrav; }
            L_.push('G01 Z' + f3(sp[0][1]) + ' F' + r3.Fp);
            let first = true;
            for (const [x, z] of sp.slice(1)) { L_.push('X' + f3(x) + ' Z' + f3(z) + (first ? ' F' + r3.F : '')); first = false; }
            zCur = sp[sp.length - 1][1]; pozCur.x = sp[sp.length - 1][0]; pozCur.y = y; rest.treceri++;
            if (t < q.nT) { L_.push('G00 Z' + f3(Math.min(sigur, zCur + 1))); zCur = Math.min(sigur, zCur + 1); }
          }
        }
        rest.linii++; dir3 = -dir3;
      });
    }
  }
  L_.push('G00 Z50 M09', 'M05', 'G00 X0 Y0 Z100', 'M30');
  const scule = [
    { n: 1, tip: 'plat', nume: 'Freză frontală Ø50', D: 50, Lc: 8, L: 70, z: 5, culoare: '#d9d9d9' },
    { n: 2, tip: 'plat', nume: 'Freză cilindro-frontală Ø' + Dr, D: Dr, Lc: Math.ceil(Hm + sus + 4), L: Math.ceil(Hm + sus + 4) + 45, z: zr, culoare: '#e8b84a' },
    { n: 6, tip: 'sferic', nume: 'Freză sferică Ø' + Df, D: Df, Lc: Math.ceil(Hm + sus + 4), L: Math.ceil(Hm + sus + 4) + 45, z: 2, culoare: '#c7a2d9' },
  ];
  if (rest.treceri) scule.push({ n: 7, tip: 'sferic', nume: 'Freză sferică Ø3 (gât lung)', D: 3, Lc: Math.ceil(Hm + sus + 4), L: Math.ceil(Hm + sus + 4) + 45, z: 2, culoare: '#d9b8e6' });
  return { masina: 'freza', cod: L_.join('\n') + '\n', semif: { forma: 'bloc', L, W, H, prindere: 'menghina', strangere: Math.max(4, baza - 2) }, material, scule,
    operatii: ['Planare 0,5 mm — T1 freză frontală Ø50', 'Degroșare în ' + niveluri.length + ' trepte de ' + f1(ap) + ' mm, adaos 0,3 mm — T2 freză Ø' + Dr, 'Finisare 3D, ' + nLinii + ' treceri la ' + f3(pasY) + ' mm — T6 freză sferică Ø' + Df].concat(rest.treceri ? ['Finisare de rest (unde Ø' + Df + ' nu încape), ' + rest.treceri + ' treceri la ' + f3(rest.pas) + ' mm — T7 freză sferică Ø3' + (rest.max > rest.curatat + 0.5 ? ' (fantele mai adânci de ' + f1(rest.curatat) + ' mm rămân: nici Ø3 nu ajunge la fund)' : '')] : []),
    dimensiuni: 'relief ' + f1(Lm) + ' × ' + f1(Wm) + ' × ' + f1(Hm) + ' mm pe o placă de ' + L + ' × ' + W + ' × ' + baza + ' mm',
    info: { g, niveluri: niveluri.length, liniiFinisare: nLinii, pasY, rest } };
};

// suprafață z = f(x, y) (relief din formulă, ex. piramidă) → triunghiuri
C3.dinFunctie = function (fn, Lm, Wm, pas) {
  const nx = Math.max(2, Math.ceil(Lm / pas)), ny = Math.max(2, Math.ceil(Wm / pas)), T = [];
  const z = (i, j) => Math.max(0, +fn(i * Lm / nx, j * Wm / ny - Wm / 2) || 0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x0 = i * Lm / nx, x1 = (i + 1) * Lm / nx, y0 = j * Wm / ny, y1 = (j + 1) * Wm / ny;
    const a = z(i, j), b = z(i + 1, j), c = z(i + 1, j + 1), d = z(i, j + 1);
    T.push(x0, y0, a, x1, y0, b, x1, y1, c, x0, y0, a, x1, y1, c, x0, y1, d);
  }
  T.push(0, 0, 0, Lm, 0, 0, Lm, Wm, 0); // podeaua (cutia să înceapă din 0)
  return new Float64Array(T);
};

// totul într-un pas: alege mașina, scara, programul
// o: { masina: 'auto'|'strung'|'freza', marime (mm, cea mai mare dimensiune), material, orientare, titlu }
C3.planifica = function (T0, o = {}) {
  const b = C3.cutie(T0), mare = Math.max(...b.dim);
  if (!isFinite(mare) || mare <= 0) throw new Error('modelul e gol');
  const an = C3.analizaRotatie(T0);
  const rot = an && an.scor > 0.93;
  let masina = o.masina === 'strung' || o.masina === 'freza' ? o.masina : rot ? 'strung' : 'freza';
  const note = [];
  if (masina === 'strung' && !rot) note.push('Modelul nu e o piesă de rotație (simetrie ' + Math.round((an ? an.scor : 0) * 100) + '%): pe strung iese doar învelișul lui rotit.');
  if (masina === 'strung') {
    const marime = o.marime || Math.min(80, mare);
    // lungimea pe axă ≤ 150, Ø ≤ 120
    let s = marime / mare; if (an.Dmax * s > 120) s = 120 / an.Dmax; if (an.L * s > 150) s = 150 / an.L;
    const Ts = new Float64Array(T0.length); for (let i = 0; i < T0.length; i++) Ts[i] = T0[i] * s;
    const an2 = C3.analizaRotatie(Ts);
    const r = C3.programStrung(Ts, { ...o, analiza: an2 });
    return { ...r, scara: s, simetrie: an.scor, note: [...note, 'Scara ' + f3(s) + ' (modelul avea ' + f1(mare) + ' mm).'] };
  }
  // freză: relief de sus; cea mai mare dimensiune orizontală = marime, înălțimea ≤ 40 mm
  // orientarea: implicit fața cea mai mare în sus (omul culcat cu fața în sus, camionul cu profilul în sus)
  let ori = o.orientare && o.orientare !== 'auto' ? o.orientare : null;
  if (!ori) { const d = b.dim; ori = d[2] <= Math.min(d[0], d[1]) * 1.15 ? 'sus' : d[1] <= d[0] ? 'fata' : 'dreapta'; note.push('Orientare: ' + ({ sus: 'văzut de sus', fata: 'culcat, cu fața în sus', dreapta: 'culcat pe o parte' })[ori] + '.'); }
  let Tor = C3.transforma(T0, { orientare: ori, scara: 1 });
  { const d = C3.cutie(Tor).dim; if (d[1] > d[0] * 1.05) { for (let i = 0; i < Tor.length; i += 3) { const x = Tor[i]; Tor[i] = Tor[i + 1]; Tor[i + 1] = -x; } Tor = C3.transforma(Tor, { orientare: 'sus', scara: 1 }); } }
  const bo = C3.cutie(Tor);
  const marime = o.marime || Math.min(120, Math.max(bo.dim[0], bo.dim[1]));
  let s = marime / Math.max(bo.dim[0], bo.dim[1]);
  if (bo.dim[2] * s > (o.inaltimeMax || 35)) { s = (o.inaltimeMax || 35) / bo.dim[2]; note.push('Am micșorat modelul ca relieful să nu depășească ' + (o.inaltimeMax || 35) + ' mm înălțime.'); }
  const Ts = new Float64Array(Tor.length); for (let i = 0; i < Tor.length; i++) Ts[i] = Tor[i] * s;
  const r = C3.programFreza(Ts, o);
  if (rot) note.push('Modelul e de rotație (' + Math.round(an.scor * 100) + '%): pe strung iese mai bine și mai repede.');
  note.push('Relief 3 axe văzut de sus: părțile ascunse sub altele (scobituri laterale) nu se pot freza din această poziție.');
  return { ...r, scara: s, orientare: ori, simetrie: an ? an.scor : 0, note: [...note, 'Scara ' + f3(s) + ' (modelul avea ' + f1(mare) + ' mm).'] };
};

// formulă sigură z = f(x, y): doar numere, x, y, L, W, operatori și funcții matematice din listă
C3.functie = function (expr, L, W) {
  const FN = ['abs', 'min', 'max', 'sqrt', 'sin', 'cos', 'tan', 'atan', 'atan2', 'pow', 'exp', 'log', 'floor', 'ceil', 'round', 'hypot', 'sign'];
  const src = String(expr || '').replace(/^\s*(?:[zZ]\s*(?:\(\s*x\s*,\s*y\s*\))?|f\s*\(\s*x\s*,\s*y\s*\))\s*=\s*/, '').replace(/\*\*/g, '^').replace(/;\s*$/, '').slice(0, 600);
  let js = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    let m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(src.slice(i));
    if (m) { js += m[0]; i += m[0].length; continue; }
    if (/^Math\./.test(src.slice(i))) { i += 5; continue; }
    m = /^[a-z_][a-z0-9_]*/i.exec(src.slice(i));
    if (m) {
      const w = m[0].replace(/^Math_?/i, ''), lw = w.toLowerCase(); i += m[0].length;
      if (lw === 'x' || lw === 'y') js += lw; else if (w === 'L' || w === 'W') js += w; else if (lw === 'pi') js += 'Math.PI';
      else if (FN.includes(lw)) js += 'Math.' + lw; else if (lw === 'clamp') js += '((v,a,b)=>Math.min(b,Math.max(a,v)))';
      else throw new Error('nume necunoscut în formulă: ' + m[0]);
      continue;
    }
    if ('+-*/(),'.includes(c)) { js += c; i++; continue; }
    if (c === '^') { js += '**'; i++; continue; }
    if (c === '?' || c === ':' || c === '<' || c === '>' || c === '=' || c === '&' || c === '|') { js += c; i++; continue; }
    throw new Error('caracter neașteptat în formulă: ' + c);
  }
  js = js.replace(/Math\.Math\./g, 'Math.');
  // eslint-disable-next-line no-new-func
  const f = new Function('x', 'y', 'L', 'W', 'return (' + js + ');');
  const t = f(L / 2, 0, L, W); if (typeof t !== 'number') throw new Error('formula nu dă un număr');
  return (x, y) => { const v = f(x, y, L, W); return isFinite(v) ? v : 0; };
};
// în node (fir separat): din fișier .glb sau din formulă → program
C3.dinFisier = function (cale, o) { return C3.planifica(C3.dinGLB(require('fs').readFileSync(cale)), o || {}); };
C3.dinFormula = function (expr, L, W, o) {
  let fn = C3.functie(expr, L, W);
  // dacă formula e scrisă „în jos” (Z0 sus, valori negative), o întoarcem: vrem înălțimea deasupra bazei
  { let mx = -Infinity, mn = Infinity; for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const v = fn(L * i / 20, W * (j / 20 - 0.5)); if (v > mx) mx = v; if (v < mn) mn = v; }
    if (mx <= 0.05 && mn < -0.05) { const f0 = fn; fn = (x, y) => -f0(x, y); } }
  const T = C3.dinFunctie(fn, L, W, Math.max(0.4, Math.min(L, W) / 150));
  const b = C3.cutie(T); if (b.dim[2] < 0.05) throw new Error('formula dă o suprafață plată');
  return C3.programFreza(T, o || {});
};

// relief dintr-o hartă de înălțimi (din poza modelului foto): h = { nx, ny, v: [0..1, rând cu rând, de sus], L, W, H } → freză 3 axe
C3.dinHarta = function (h, o) {
  o = o || {};
  const nx = h.nx | 0, ny = h.ny | 0, v = h.v;
  if (!(nx >= 8 && ny >= 8 && nx <= 400 && ny <= 400) || !v || v.length !== nx * ny) throw new Error('harta de înălțimi nu e validă');
  const L = Math.min(200, Math.max(20, +h.L || 100)), W = Math.min(200, Math.max(10, +h.W || L * ny / nx)), H = Math.min(30, Math.max(1, +h.H || 8));
  const at = (i, j) => { i = Math.max(0, Math.min(nx - 1, i)); j = Math.max(0, Math.min(ny - 1, j)); const x = +v[j * nx + i]; return x > 0 ? Math.min(1, x) : 0; };
  // x de la stânga, y de la -W/2 (jos în poză) la +W/2 (sus)
  const fn = (x, y) => { const fx = x / L * (nx - 1), fy = (0.5 - y / W) * (ny - 1), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    return H * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); };
  const T = C3.dinFunctie(fn, L, W, Math.max(0.4, Math.min(L, W) / 150));
  const r = C3.programFreza(T, o);
  return { ...r, simetrie: 0, note: [...(r.note || []), 'Relief din poză: ' + nx + '×' + ny + ' puncte, ' + f1(L) + '×' + f1(W) + ' mm, înalt de ' + f1(H) + ' mm.'] };
};

// profil de strung dat ca puncte [z de la fața piesei (0) spre mandrină, diametru]; curbele se netezesc (Catmull-Rom)
C3.dinProfil = function (puncte, o) {
  o = o || {};
  let P = (Array.isArray(puncte) ? puncte : []).map(p => Array.isArray(p) ? { z: +p[0], d: +p[1] } : { z: +p.z, d: +(p.d != null ? p.d : p.D) })
    .filter(p => isFinite(p.z) && isFinite(p.d)).map(p => ({ z: Math.abs(p.z), d: Math.max(0, Math.min(150, p.d)) })).sort((a, b) => a.z - b.z);
  for (let i = 1; i < P.length; i++) if (P[i].z - P[i - 1].z < 0.05) P[i].z = P[i - 1].z + 0.05; // umăr drept: două puncte la același z
  if (P.length < 2) throw new Error('profilul are nevoie de cel puțin 2 puncte');
  const z0 = P[0].z; P.forEach(p => { p.z -= z0; });
  const Lp = P[P.length - 1].z; if (Lp < 2 || Lp > 200) throw new Error('lungimea profilului trebuie să fie între 2 și 200 mm');
  if (Math.max(...P.map(p => p.d)) < 1) throw new Error('profilul nu are diametru');
  // netezire: Catmull-Rom pe porțiunile curbe; muchiile drepte (salturi de diametru la același z) rămân
  const out = [], pas = 0.2, neted = o.neted !== false;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], pa = P[i - 1] || a, pb = P[i + 2] || b, n = Math.max(1, Math.ceil((b.z - a.z) / pas));
    for (let k = 0; k < n; k++) {
      const t = k / n; let d;
      if (neted && P.length > 2) { const t2 = t * t, t3 = t2 * t; d = 0.5 * (2 * a.d + (-pa.d + b.d) * t + (2 * pa.d - 5 * a.d + 4 * b.d - pb.d) * t2 + (-pa.d + 3 * a.d - 3 * b.d + pb.d) * t3); d = Math.max(Math.min(d, Math.max(a.d, b.d) * 1.15 + 0.5), 0); }
      else d = a.d + (b.d - a.d) * t;
      out.push({ z: -(a.z + (b.z - a.z) * t), d });
    }
  }
  out.push({ z: -Lp, d: P[P.length - 1].d });
  const r = strungDinPuncte(out, Lp, o);
  return { ...r, note: ['Profil de rotație din ' + P.length + ' puncte, netezit.'], simetrie: 1 };
};

if (typeof module !== 'undefined' && module.exports) module.exports = C3; else G.CNCCAM3D = C3;
})(typeof window !== 'undefined' ? window : globalThis);
