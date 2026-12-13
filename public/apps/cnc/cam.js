'use strict';
// Atelier CNC — generatorul de programe (CAM simplu): din desenul piesei (profil de strung sau operații de frezare)
// scrie un program Okuma OSP pe care simulatorul îl poate rula. Fără DOM.
(function (G) {
const CNC = G.CNC || (typeof require !== 'undefined' ? require('./nucleu.js') : null);
const f = v => { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toString(); };
const CAM = {};

// ---------------------------------------------------------------- strung
// piesa: { semif:{D,L,iesire}, material, profil:[{d,z,c}], gaura:{d,adanc}|null, filet:{d,pas,lung}|null, lungime }
CAM.strungImplicit = () => ({
  semif: { D: 50, L: 110, iesire: 85 }, material: 'otel', lungime: 75,
  profil: [{ d: 20, z: 0, c: 1 }, { d: 20, z: -25 }, { d: 30, z: -25, c: 1 }, { d: 30, z: -50 }, { d: 40, z: -50, c: 0.5 }, { d: 40, z: -65 }, { d: 46, z: -65, c: 1 }, { d: 46, z: -75 }],
  gaura: null, filet: { d: 20, pas: 1.5, lung: 22 },
});
// punctele de contur (diametru, z) cu teșituri, de la fața piesei spre mandrină
CAM.conturStrung = function (pc) {
  const P = pc.profil.filter(p => isFinite(p.d) && isFinite(p.z));
  const out = [];
  P.forEach((p, i) => {
    const c = +p.c || 0;
    if (c <= 0) { out.push({ d: p.d, z: p.z }); return; }
    const prev = i === 0 ? { d: Math.max(0, p.d - 4 * c), z: p.z } : P[i - 1], next = P[i + 1];
    if (!next) { out.push({ d: p.d, z: p.z }); return; }
    // retrage colțul cu c pe segmentul de intrare și pe cel de ieșire (pe rază / pe z)
    const v1 = { r: (prev.d - p.d) / 2, z: prev.z - p.z }, v2 = { r: (next.d - p.d) / 2, z: next.z - p.z };
    const n1 = Math.hypot(v1.r, v1.z) || 1, n2 = Math.hypot(v2.r, v2.z) || 1;
    out.push({ d: p.d + 2 * v1.r / n1 * c, z: p.z + v1.z / n1 * c });
    out.push({ d: p.d + 2 * v2.r / n2 * c, z: p.z + v2.z / n2 * c });
  });
  return out;
};
CAM.verificaStrung = function (pc) {
  const m = []; const P = pc.profil;
  if (P.length < 2) m.push('Profilul are nevoie de cel puțin două puncte.');
  for (let i = 1; i < P.length; i++) {
    if (P[i].z > P[i - 1].z + 1e-9) m.push('Punctul ' + (i + 1) + ': Z trebuie să scadă spre mandrină.');
    if (P[i].d < P[i - 1].d - 1e-9) m.push('Punctul ' + (i + 1) + ': diametrul scade (degajare) — degroșarea o curăță într-o singură trecere.');
  }
  const dmax = Math.max(...P.map(p => p.d));
  if (dmax > pc.semif.D) m.push('Diametrul maxim (' + dmax + ') e mai mare decât semifabricatul (' + pc.semif.D + ').');
  const zmin = Math.min(...P.map(p => p.z));
  if (-zmin > pc.semif.iesire - 8) m.push('Piesa intră în mandrină: profilul ajunge la Z' + zmin + ', dar ieșirea din fălci e ' + pc.semif.iesire + ' mm.');
  if (pc.lungime && pc.lungime + 3 > pc.semif.iesire - 5) m.push('Retezarea la ' + pc.lungime + ' mm e prea aproape de fălci.');
  return m;
};
// ---- urma exactă a unei plăcuțe pe profil (drop-cutter pe strung): vârful = cerc de rază rn, spre față tăișul secundar ridicat
// cu unghiul k2 (CNMG ≈ 5°, DNMG ≈ 32°, VNMG ≈ 52°), spre mandrină tăișul principal (κr ≈ 93–95°, practic vertical).
// Întoarce, pentru fiecare z, raza minimă a centrului vârfului fără să taie în piesă, și suprafața pe care o lasă scula.
const H_ESANT = 0.05;
function esantioneaza(cont) {
  const z0 = 0, z1 = Math.min(...cont.map(p => p.z)), n = Math.max(2, Math.round((z0 - z1) / H_ESANT) + 1), R = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const z = z0 - i * H_ESANT; let r = 0, gas = false;
    for (let k = 0; k < cont.length - 1; k++) {
      const a = cont[k], b = cont[k + 1], za = Math.max(a.z, b.z), zb = Math.min(a.z, b.z);
      if (z > za + 1e-9 || z < zb - 1e-9) continue;
      const v = Math.abs(a.z - b.z) < 1e-9 ? Math.max(a.d, b.d) / 2 : (a.d + (b.d - a.d) * (z - a.z) / (b.z - a.z)) / 2;
      if (!gas || v > r) r = v; gas = true;
    }
    R[i] = r;
  }
  return { R, n, h: H_ESANT };
}
function urmaPlacuta(E, rn, k2, lung) {
  const { R, n, h } = E, tg = Math.tan(Math.min(80, Math.max(0, k2)) * Math.PI / 180), Lm = lung || 12;
  const w0 = Math.ceil(rn / h), w1 = Math.ceil((rn + Lm) / h);
  // centrele: de la z = +rn (fața) până la capătul profilului
  const c0 = -w0, C = new Float64Array(n + w0);
  for (let c = c0; c < n; c++) {
    let m = -Infinity;
    for (let i = Math.max(0, c - w1); i <= Math.min(n - 1, c + w0); i++) {
      const d = (c - i) * h; // > 0: punctul i e spre față (z mai mare) față de centru
      let v;
      if (Math.abs(d) <= rn) v = R[i] + Math.sqrt(rn * rn - d * d);
      else if (d > rn) v = R[i] - (d - rn) * tg;
      else continue;
      if (v > m) m = v;
    }
    C[c - c0] = m === -Infinity ? rn : m;
  }
  const centru = c => C[c - c0];
  // suprafața lăsată (cel mai jos punct al sculei în fiecare rând, peste toate pozițiile)
  const S = new Float64Array(n).fill(Infinity);
  for (let c = c0; c < n; c++) {
    const rc = centru(c);
    for (let i = Math.max(0, c - w1); i <= Math.min(n - 1, c + w0); i++) {
      const d = (c - i) * h; let v;
      if (Math.abs(d) <= rn) v = rc - Math.sqrt(rn * rn - d * d); else if (d > rn) v = rc + (d - rn) * tg; else continue;
      if (v < S[i]) S[i] = v;
    }
  }
  return { centru, c0, n, h, rn, S };
}
// calea vârfului imaginar (X diametru, Z) pentru centrele dintre ca..cb, simplificată
function caleVarf(U, ca, cb, raza) {
  const P = []; for (let c = ca; c <= cb; c++) { const rc = raza ? raza(c) : U.centru(c); P.push([Math.max(-0.8, rc - U.rn), -c * U.h - U.rn]); }
  const out = [P[0]], tol = 0.004;
  const dp = (a, b) => { let k = -1, m = tol; const [ra, za] = P[a], [rb, zb] = P[b], L = Math.hypot(rb - ra, zb - za) || 1e-9;
    for (let i = a + 1; i < b; i++) { const e = Math.abs((rb - ra) * (za - P[i][1]) - (ra - P[i][0]) * (zb - za)) / L; if (e > m) { m = e; k = i; } }
    if (k < 0) out.push(P[b]); else { dp(a, k); dp(k, b); } };
  if (P.length > 1) dp(0, P.length - 1);
  return out.map(([r, z]) => ({ x: 2 * r, z }));
}
CAM.genereazaStrung = function (pc) {
  const D = pc.semif.D, cont = CAM.conturStrung(pc), L = [], op = [];
  const mat = (CNC && CNC.MATERIALE[pc.material]) || { nume: pc.material, vc: [150, 250] };
  const vcR = Math.round(mat.vc[0] * 0.6 + mat.vc[1] * 0.4), vcF = Math.round(mat.vc[0] * 0.3 + mat.vc[1] * 0.7);
  const xs = D + 4, dmax = Math.max(...cont.map(p => p.d)), greu = pc.material === 'otel' || pc.material === 'inox';
  const zFin = pc.lungime > 0 ? -pc.lungime - 0.5 : Math.min(...cont.map(p => p.z));
  // urmele plăcuțelor: CNMG 80° (degroșare), VNMG 35° (gâturi și finisare), apoi ce rămâne → cuțit de canelare
  const E = esantioneaza(cont);
  const UC = urmaPlacuta(E, 0.8, 5), UV = urmaPlacuta(E, 0.4, 52);
  const cEnd = Math.min(E.n - 1, Math.round(-zFin / E.h));
  L.push('O1100 (PIESA GENERATA - ATELIER CNC)');
  L.push('(SEMIFABRICAT ' + (mat.nume || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + ' D' + f(D) + ' X ' + f(pc.semif.L) + ', IESIRE ' + f(pc.semif.iesire) + ')');
  L.push('G50 S3000');
  // 1. planare + degroșare LAP pe urma CNMG (nu intră în gâturi unde ar tăia în profil)
  L.push('N1 (PLANARE SI DEGROSARE - CNMG 80 GRADE)', 'T010101', 'G96 S' + vcR + ' M03', 'G00 X' + f(xs) + ' Z0 M08', 'G01 X-1.6 F0.2', 'G00 Z2', 'X' + f(xs));
  L.push('G85 NPR1 D' + (greu ? '1.5' : '2') + ' F0.25 U0.4 W0.1');
  const cc = caleVarf(UC, UC.c0, cEnd);
  L.push('NPR1 G81', 'G00 X' + f(Math.max(0, cc[0].x)), 'G01 Z' + f(Math.min(0, cc[0].z)));
  for (let i = 1; i < cc.length; i++) { const a = cc[i - 1], b = cc[i], q = []; if (Math.abs(b.x - a.x) > 1e-6) q.push('X' + f(b.x)); if (Math.abs(b.z - a.z) > 1e-6) q.push('Z' + f(b.z)); if (q.length) L.push(q.join(' ')); }
  L.push('X' + f(Math.max(dmax, D) + 2), 'G80', 'G00 X200 Z150');
  op.push('Planare și degroșare LAP (G85) — T01 CNMG 80°');
  // 2. VNMG 35°: întâi treceri de semi-degroșare în gâturile unde CNMG nu a putut coborî, apoi finisarea compensată pe tot profilul
  const ap = greu ? 1.2 : 2, vale = c => UV.centru(c) < UC.centru(c) - 0.6;
  const treceri = [];
  for (let k = 1; k < 40; k++) {
    const niv = c => Math.max(UV.centru(c) + 0.2, UC.centru(c) - k * ap), ant = c => k === 1 ? UC.centru(c) + 0.2 : Math.max(UV.centru(c) + 0.2, UC.centru(c) - (k - 1) * ap);
    let c = UV.c0, gasit = false;
    while (c <= cEnd) {
      while (c <= cEnd && !(vale(c) && niv(c) < ant(c) - 0.01)) c++;
      if (c > cEnd) break;
      let e = c; while (e <= cEnd && vale(e) && niv(e) < ant(e) - 0.01) e++;
      const a = Math.max(UV.c0, c - 3), b = Math.min(cEnd, e + 2);
      let sus = 0; for (let q = a; q <= b; q++) sus = Math.max(sus, UC.centru(q) + 0.2);
      treceri.push({ cale: caleVarf(UV, a, b, niv), sus: 2 * (sus + 1) }); gasit = true; c = e + 1;
    }
    if (!gasit) break;
  }
  L.push('N2 (FINISARE - VNMG 35 GRADE, RAZA COMPENSATA)', 'T030303', 'G96 S' + vcF + ' M03');
  if (treceri.length) {
    L.push('(SEMIDEGROSARE GATURI)');
    for (const t of treceri) {
      // deplasările în gol: întâi ies deasupra semifabricatului, apoi mă mut pe Z, apoi cobor (nu tai prin piesă cu G00)
      const p0 = t.cale[0]; L.push('G00 X' + f(xs), 'Z' + f(p0.z + 1), 'X' + f(t.sus), 'G01 X' + f(p0.x) + ' Z' + f(p0.z) + ' F0.15');
      for (const p of t.cale.slice(1)) L.push('X' + f(p.x) + ' Z' + f(p.z));
      L.push('G00 X' + f(t.sus));
    }
    op.push('Semi-degroșare în ' + treceri.length + ' treceri în gâturi — T03 VNMG 35°');
  }
  const cv = caleVarf(UV, UV.c0, cEnd);
  L.push('G00 X' + f(xs) + ' Z2', 'G00 X' + f(Math.max(0, cv[0].x)) + ' Z' + f(cv[0].z + 1), 'G01 Z' + f(cv[0].z) + ' F0.1');
  for (let i = 1; i < cv.length; i++) { const a = cv[i - 1], b = cv[i], q = []; if (Math.abs(b.x - a.x) > 1e-6) q.push('X' + f(b.x)); if (Math.abs(b.z - a.z) > 1e-6) q.push('Z' + f(b.z)); if (q.length) L.push(q.join(' ')); }
  L.push('G01 X' + f(Math.max(dmax, D) + 2) + ' F0.3', 'G00 X200 Z150');
  op.push('Finisare profil cu raza vârfului compensată — T03 VNMG 35°');
  // 3. ce nu ajunge nici VNMG (canale înguste, pereți spre față mai abrupți de 52°) → cuțit de canelare 2 mm, pătrunderi pe rând
  const W = 2, nw = Math.round(W / E.h), zone = [];
  { let i = 0; const lipsa = q => q <= cEnd && UV.S[q] - E.R[q] > 0.05;
    while (i <= cEnd) { while (i <= cEnd && !lipsa(i)) i++; if (i > cEnd) break; let e = i; while (e <= cEnd && lipsa(e)) e++; if (e - i >= 3) zone.push([i, e - 1]); i = e; } }
  const patrunderi = [];
  for (const [ia, ib] of zone) {
    // referința cuțitului = colțul dinspre mandrină; acoperă [z, z + W]; adâncimea = cel mai înalt punct al piesei sub lamă
    const pas = 2, refs = []; // din 0.1 în 0.1 mm: muchia lamei urmărește pereții abrupți
    // lama se pune cu oricare margine pe zona rămasă: muchia dinspre față pe pereții care coboară spre mandrină și invers
    for (let r = Math.min(E.n - 1 + nw, ib + nw); r >= ia; r -= pas) refs.push(r);
    for (const r of [...new Set(refs)]) {
      const i0 = Math.max(0, r - nw), i1 = Math.min(E.n - 1, r);
      let rr = 0, sus = 0; for (let q = i0; q <= i1; q++) { rr = Math.max(rr, E.R[q]); sus = Math.max(sus, UV.S[q]); }
      if (rr >= sus - 0.03) continue;
      patrunderi.push({ z: -r * E.h, x: 2 * rr, zona: zone.indexOf(zone.find(q => q[0] === ia && q[1] === ib)) });
    }
  }
  // lama poate ieși peste capătul piesei (spre mandrină): acolo e încă semifabricatul brut, care se retează la sfârșit
  const susZona = zone.map(([ia, ib]) => { let m = 0; for (let q = Math.max(0, ia - nw - 2); q <= Math.min(E.n - 1, ib + nw + 2); q++) m = Math.max(m, UV.S[q], E.R[q]); if (ib + nw + 2 > E.n - 1) m = Math.max(m, D / 2); return 2 * m + 2; });
  if (patrunderi.length) {
    L.push('N3 (CANELARE DETALII - CUTIT CANELARE 2 MM)', 'T080808', 'G96 S' + Math.round(mat.vc[0] * 0.6) + ' M03');
    let zc = -1;
    for (const p of patrunderi) {
      const sus = susZona[p.zona];
      if (p.zona !== zc) { L.push('G00 X' + f(xs), 'Z' + f(p.z), 'X' + f(sus)); zc = p.zona; } else L.push('G00 Z' + f(p.z));
      L.push('G01 X' + f(p.x) + ' F0.05', 'G00 X' + f(sus));
    }
    L.push('G00 X200 Z150');
    op.push('Detalii: ' + zone.length + (zone.length === 1 ? ' canal îngust' : ' canale înguste') + ', ' + patrunderi.length + ' pătrunderi — T08 cuțit de canelare 2 mm');
  }
  if (pc.gaura && pc.gaura.d > 0 && pc.gaura.adanc > 0) {
    const n = Math.round(Math.min(2500, 1000 * mat.vc[0] * 0.25 / (Math.PI * pc.gaura.d)));
    L.push('N4 (GAURIRE D' + f(pc.gaura.d) + ')', 'T050505', 'G97 S' + n + ' M03', 'G00 X0 Z5', 'G74 Z' + f(-pc.gaura.adanc) + ' K' + f(Math.max(3, pc.gaura.d * 0.8)) + ' F0.12', 'G00 Z50', 'X200 Z150');
    op.push('Găurire Ø' + f(pc.gaura.d) + ' — T05');
  }
  if (pc.filet && pc.filet.d > 0 && pc.filet.pas > 0 && pc.filet.lung > 0) {
    const H = 0.6134 * pc.filet.pas, n = Math.round(Math.min(1500, 1000 * mat.vc[0] * 0.5 / (Math.PI * pc.filet.d)));
    L.push('N5 (FILETARE M' + f(pc.filet.d) + 'X' + f(pc.filet.pas) + ')', 'T070707', 'G97 S' + n + ' M03', 'G00 X' + f(pc.filet.d + 4) + ' Z' + f(3 * pc.filet.pas + 1),
      'G71 X' + f(pc.filet.d - 2 * H) + ' Z' + f(-pc.filet.lung) + ' B60 D' + f(Math.min(0.35, H / 3)) + ' H' + f(H) + ' F' + f(pc.filet.pas), 'G00 X200 Z150');
    op.push('Filetare M' + f(pc.filet.d) + '×' + f(pc.filet.pas) + ' — T07');
  }
  if (pc.lungime > 0) {
    L.push('N6 (RETEZARE LA ' + f(pc.lungime) + ')', 'T090909', 'G96 S' + Math.round(mat.vc[0] * 0.7) + ' M03', 'G00 X' + f(xs) + ' Z' + f(-pc.lungime - 3), 'G01 X-1 F0.08', 'G00 X' + f(xs), 'G00 X200 Z150');
    op.push('Retezare la ' + f(pc.lungime) + ' mm — T09 3 mm');
  }
  L.push('M09', 'M05', 'M30');
  const scule = {};
  if (pc.gaura && pc.gaura.d > 0) scule[5] = { d: pc.gaura.d, nume: 'Burghiu Ø' + f(pc.gaura.d) };
  if (pc.filet && pc.filet.pas > 0) scule[7] = { p: pc.filet.pas };
  if (patrunderi.length) scule[8] = { tip: 'canel', w: W, nume: 'Cuțit canelare 2 mm' };
  return { cod: L.join('\n') + '\n', scule, operatii: op };
};
// profilul-țintă (rază, z) pentru comparația cu piesa simulată
CAM.tintaStrung = function (pc) { return CAM.conturStrung(pc).map(p => ({ r: p.d / 2, z: p.z })); };
CAM.comparaStrung = function (pc, mat) {
  const T = CAM.tintaStrung(pc); if (T.length < 2 || !mat) return null;
  const rLa = z => {
    for (let i = 0; i < T.length - 1; i++) {
      const a = T[i], b = T[i + 1];
      if (z <= a.z + 1e-9 && z >= b.z - 1e-9) { if (Math.abs(a.z - b.z) < 1e-9) return null; return a.r + (b.r - a.r) * (z - a.z) / (b.z - a.z); }
    }
    return null;
  };
  let max = 0, la = null, maxC = 0, laC = null, peste = 0, sub = 0;
  const z0 = T[0].z, z1 = Math.max(T[T.length - 1].z, -(pc.lungime || 1e9));
  const filetZ = pc.filet && pc.filet.lung ? -pc.filet.lung - 2 : 1;
  const colturi = T.map(p => p.z);
  for (let z = z0 - 0.3; z > z1 + 0.3; z -= 0.25) {
    if (z > filetZ && pc.filet) continue; // zona filetată se judecă separat
    const rt = rLa(z); if (rt == null) continue;
    const i = mat.idx(z); if (i < 0 || i >= mat.n) continue;
    const d = mat.ext[i] - rt;
    const langaColt = colturi.some(c => Math.abs(c - z) < 1.3);
    if (langaColt) { if (Math.abs(d) > Math.abs(maxC)) { maxC = d; laC = z; } continue; }
    if (Math.abs(d) > Math.abs(max)) { max = d; la = z; }
    if (d > 0.05) peste++; if (d < -0.05) sub++;
  }
  return { max: max * 2, la, maxColt: maxC * 2, laColt: laC, peste, sub };
};

// ---------------------------------------------------------------- freză
// piesa: { semif:{forma,L,W,H|D}, material, op:[{tip:'planare'|'buzunar'|'gauri'|'canal'|'poligon'|'radiale', ...}] }
CAM.frezaImplicit = () => ({
  semif: { forma: 'bloc', L: 120, W: 80, H: 30 }, material: 'aluminiu',
  op: [
    { tip: 'planare', adanc: 1 },
    { tip: 'buzunar', x: 60, y: 0, l: 60, w: 40, adanc: 8 },
    { tip: 'gauri', puncte: '15,-25; 105,-25; 105,25; 15,25', d: 8.5, adanc: 24, tarod: false },
  ],
});
CAM.OP_FREZA = {
  planare: { nume: 'Planare', campuri: [['adanc', 'adâncime', 1]] },
  buzunar: { nume: 'Buzunar dreptunghiular', campuri: [['x', 'centru X', 60], ['y', 'centru Y', 0], ['l', 'lungime (X)', 40], ['w', 'lățime (Y)', 30], ['adanc', 'adâncime', 6]] },
  gauri: { nume: 'Găuri', campuri: [['puncte', 'puncte „x,y; x,y”', '20,0; 40,0'], ['d', 'diametru', 8.5], ['adanc', 'adâncime', 20], ['tarod', 'filetează M10 (tarod)', false]] },
  canal: { nume: 'Canal (pană)', campuri: [['x1', 'X start', 20], ['y1', 'Y start', 0], ['x2', 'X capăt', 80], ['y2', 'Y capăt', 0], ['adanc', 'adâncime', 4]] },
  poligon: { nume: 'Poligon pe axa A', campuri: [['n', 'număr de fețe', 6], ['cheie', 'deschiderea cheii', 36], ['x0', 'de la X', 20], ['x1', 'până la X', 100]] },
  radiale: { nume: 'Găuri radiale pe axa A', campuri: [['n', 'număr de găuri', 4], ['x', 'la X', 60], ['adanc', 'adâncime de la suprafață', 12]] },
};
CAM.genereazaFreza = function (pc) {
  const S = pc.semif, cil = S.forma === 'cilindru', W = cil ? S.D : S.W, H = cil ? S.D : S.H, Lx = S.L;
  const mat = (CNC && CNC.MATERIALE[pc.material]) || { nume: pc.material, vc: [150, 300] };
  const alu = pc.material === 'aluminiu' || pc.material === 'plastic';
  const rpm = (D, k = 1) => Math.round(Math.min(12000, 1000 * (mat.vc[0] * 0.5 + mat.vc[1] * 0.5) * k / (Math.PI * D)));
  const L = [], scule = {}; let sc = 0;
  const schimba = (n, s, cm) => { if (sc === n) return; if (sc) L.push('G00 Z100'); sc = n; L.push('T' + n + ' M06' + (cm ? ' (' + cm + ')' : ''), 'G56 H' + n, 'S' + s + ' M03', 'M08'); };
  L.push('O2100 (PIESA GENERATA - ATELIER CNC)');
  L.push('(' + (cil ? 'CILINDRU D' + f(S.D) + ' L' + f(Lx) : 'BLOC ' + f(Lx) + 'X' + f(W) + 'X' + f(H)) + ' - ORIGINE X0 FATA STANGA, Y0 MIJLOC, Z0 SUS)');
  L.push('G15 H1');
  pc.op.forEach((o, k) => {
    const nr = 'N' + (k + 1);
    if (o.tip === 'planare') {
      schimba(1, rpm(50, 0.9), 'FREZA FRONTALA D50');
      const a = +o.adanc || 1, pas = 35; L.push(nr + ' (PLANARE ' + f(a) + ' MM)');
      let y = -W / 2 + 15, dir = 1; L.push('G00 X' + f(-30) + ' Y' + f(y) + ' Z5', 'G00 Z' + f(-a));
      for (;;) {
        L.push('G01 X' + f(dir > 0 ? Lx + 30 : -30) + ' F' + (alu ? 1200 : 500));
        if (y >= W / 2 - 15) break;
        y = Math.min(W / 2 - 15, y + pas); dir = -dir; L.push('G01 Y' + f(y));
      }
      L.push('G00 Z20');
    } else if (o.tip === 'buzunar') {
      schimba(2, rpm(10), 'FREZA D10');
      const R = 5, x0 = o.x - o.l / 2 + R, x1 = o.x + o.l / 2 - R, y0 = o.y - o.w / 2 + R, y1 = o.y + o.w / 2 - R;
      if (x1 < x0 || y1 < y0) { L.push('(BUZUNAR PREA MIC PENTRU FREZA D10 - SARIT)'); return; }
      L.push(nr + ' (BUZUNAR ' + f(o.l) + 'X' + f(o.w) + ' ADANC ' + f(o.adanc) + ')', 'G00 X' + f(o.x) + ' Y' + f(o.y) + ' Z5');
      const tr = Math.max(1, Math.ceil(o.adanc / (alu ? 4 : 2.5)));
      for (let t = 1; t <= tr; t++) {
        const z = -o.adanc * t / tr;
        L.push('G01 X' + f(o.x) + ' Y' + f(o.y) + ' F' + (alu ? 1500 : 400), 'G01 Z' + f(z) + ' F' + (alu ? 300 : 80), 'G01 X' + f(x0) + ' Y' + f(y0) + ' F' + (alu ? 1500 : 400));
        let y = y0, dir = 1;
        for (;;) { L.push('X' + f(dir > 0 ? x1 : x0)); if (y >= y1 - 1e-6) break; y = Math.min(y1, y + 7); dir = -dir; L.push('Y' + f(y)); }
        L.push('X' + f(x1) + ' Y' + f(y1), 'Y' + f(y0), 'X' + f(x0), 'Y' + f(y1), 'X' + f(x1));
      }
      L.push('G00 Z20');
    } else if (o.tip === 'canal') {
      schimba(2, rpm(10), 'FREZA D10');
      L.push(nr + ' (CANAL ADANC ' + f(o.adanc) + ')', 'G00 X' + f(o.x1) + ' Y' + f(o.y1) + ' Z5');
      const tr = Math.max(1, Math.ceil(o.adanc / (alu ? 2 : 1))); let la = 1;
      for (let t = 1; t <= tr; t++) {
        const z = -o.adanc * t / tr; L.push('G01 Z' + f(z) + ' F' + (alu ? 200 : 60));
        L.push('G01 X' + f(la ? o.x2 : o.x1) + ' Y' + f(la ? o.y2 : o.y1) + ' F' + (alu ? 800 : 250)); la = 1 - la;
      }
      L.push('G00 Z20');
    } else if (o.tip === 'gauri') {
      const pts = String(o.puncte || '').split(';').map(s => s.split(',').map(Number)).filter(p => p.length === 2 && p.every(isFinite));
      if (!pts.length) return;
      scule[4] = { D: +o.d, nume: 'Burghiu Ø' + f(+o.d), Lc: Math.max(45, +o.adanc + 10), L: Math.max(110, +o.adanc + 70) };
      L.push(nr + ' (GAURI D' + f(o.d) + ' X' + pts.length + ')');
      schimba(3, rpm(10, 0.5), 'BURGHIU CENTRARE');
      L.push('G00 X' + f(pts[0][0]) + ' Y' + f(pts[0][1]) + ' Z20', 'G81 Z-2.5 R3 F' + (alu ? 300 : 100));
      pts.slice(1).forEach(p => L.push('X' + f(p[0]) + ' Y' + f(p[1])));
      L.push('G80');
      schimba(4, rpm(+o.d, 0.35), 'BURGHIU D' + f(o.d));
      L.push('G00 X' + f(pts[0][0]) + ' Y' + f(pts[0][1]) + ' Z20', 'G83 Z' + f(-o.adanc) + ' R3 Q' + f(Math.max(2, o.d * 0.7)) + ' F' + (alu ? 300 : 90));
      pts.slice(1).forEach(p => L.push('X' + f(p[0]) + ' Y' + f(p[1])));
      L.push('G80');
      if (o.tarod) {
        const n = 400; schimba(5, n, 'TAROD M10X1.5');
        L.push('G00 X' + f(pts[0][0]) + ' Y' + f(pts[0][1]) + ' Z20', 'G84 Z' + f(-Math.max(5, o.adanc - 5)) + ' R5 F' + f(n * 1.5));
        pts.slice(1).forEach(p => L.push('X' + f(p[0]) + ' Y' + f(p[1])));
        L.push('G80');
      }
      L.push('G00 Z20');
    } else if (o.tip === 'poligon') {
      schimba(2, rpm(10, 0.8), 'FREZA D10');
      const R = (cil ? S.D : Math.min(W, H)) / 2, s = +o.cheie / 2, zf = -R + s;
      if (s >= R) { L.push('(POLIGON MAI MARE DECAT SEMIFABRICATUL - SARIT)'); return; }
      const coarda = Math.sqrt(R * R - s * s) + 5, pas = 8, tr = Math.max(1, Math.ceil((R - s) / 3));
      L.push(nr + ' (POLIGON ' + o.n + ' FETE, CHEIE ' + f(o.cheie) + ')', 'VC1=0');
      L.push('NPO' + k + ' G00 Z15', 'G00 A=VC1');
      for (let t = 1; t <= tr; t++) {
        const z = (R - s) * -t / tr;
        for (let y = -coarda; y <= coarda + 1e-6; y += pas) L.push('G00 X' + f(+o.x1 + 10) + ' Y' + f(y), 'G00 Z' + f(z), 'G01 X' + f(+o.x0 + 5) + ' F' + (alu ? 900 : 300), 'G00 Z5');
      }
      L.push('VC1=VC1+' + f(360 / o.n), 'IF [VC1 LT 359.9] NPO' + k, 'G00 Z30 A0');
      void zf;
    } else if (o.tip === 'radiale') {
      const R = (cil ? S.D : H) / 2; scule[4] = scule[4] || { D: 8.5 };
      schimba(4, rpm(8.5, 0.35), 'BURGHIU');
      L.push(nr + ' (GAURI RADIALE X' + o.n + ')');
      for (let i = 0; i < o.n; i++) {
        L.push('G00 Z30', 'G00 A' + f(360 * i / o.n), 'G00 X' + f(o.x) + ' Y0', 'G83 Z' + f(-o.adanc) + ' R3 Q4 F' + (alu ? 250 : 80), 'G80');
      }
      L.push('G00 Z30 A0');
      void R;
    }
  });
  L.push('G00 Z100 M09', 'M05', 'M30');
  return { cod: L.join('\n') + '\n', scule };
};

if (typeof module !== 'undefined' && module.exports) module.exports = CAM;
else G.CNCCAM = CAM;
})(typeof window !== 'undefined' ? window : globalThis);
