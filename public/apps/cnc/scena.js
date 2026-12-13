// Atelier CNC — scena 3D (modul ES, Three.js local din /vendor/three). Strung cu turelă și mandrină, centru de frezare
// cu masă mobilă, menghină sau masă rotativă (axa A), magazie de scule, ușă glisantă, emulsie, șpan, scule care se înroșesc.
// Unități: mm. Strung: X lume = Z mașină, raza sculei pe direcția U (pat înclinat). Freză: X=X, Y lume = Z, Z lume = −Y.
import * as THREE from '../../vendor/three/three.module.min.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';

const U = new THREE.Vector3(0, 0.6, -0.8); // direcția razei la strung (turela e în spate, sus)
const TAN = new THREE.Vector3(0, 0.8, 0.6); // direcția în care zboară așchiile (tangent la rotație)
const col = c => new THREE.Color(c);
const mStd = (c, o = {}) => new THREE.MeshStandardMaterial({ color: col(c), roughness: o.r != null ? o.r : 0.55, metalness: o.m != null ? o.m : 0.25, ...o.x });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
const MAT = {
  vopsea: mStd('#d9dcd6', { r: 0.6, m: 0.1 }), vopseaInchisa: mStd('#3b4046', { r: 0.7, m: 0.2 }), verde: mStd('#4f7d62', { r: 0.6, m: 0.15 }),
  otel: mStd('#8d949b', { r: 0.35, m: 0.75 }), otelInchis: mStd('#4a4f55', { r: 0.4, m: 0.7 }), negru: mStd('#1c1f22', { r: 0.8, m: 0.2 }),
  tava: mStd('#2a2e33', { r: 0.9, m: 0.3 }), geam: new THREE.MeshPhysicalMaterial({ color: col('#9fc3d8'), transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
  galben: mStd('#e3b23c', { r: 0.5, m: 0.2 }), rosu: mStd('#c0392b', { r: 0.5 }),
};
// culoarea sculei după temperatură (paie → maro → roșu închis → portocaliu → galben)
function culoareTemp(T, baza) {
  const c = col(baza), e = new THREE.Color(0, 0, 0);
  if (T < 180) return { c, e };
  if (T < 400) { const t = (T - 180) / 220; c.lerp(col('#8a5a2b'), t); return { c, e }; }
  const t = Math.min(1, (T - 400) / 500);
  c.lerp(col('#3a1608'), 0.6);
  e.copy(col('#ff2a00')).lerp(col('#ffb347'), Math.max(0, (T - 700) / 400)).multiplyScalar(0.25 + t * 1.6);
  return { c, e };
}

// simplificare de profil (puncte în ordine), toleranță în mm
function simplifica(p, tol) {
  if (p.length < 3) return p;
  const out = [p[0]]; let a = 0;
  for (let i = 2; i < p.length; i++) {
    const A = p[a], B = p[i], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
    let ok = true;
    for (let k = a + 1; k < i; k++) { const d = Math.abs((p[k][0] - A[0]) * dy - (p[k][1] - A[1]) * dx) / L; if (d > tol) { ok = false; break; } }
    if (!ok) { out.push(p[i - 1]); a = i - 1; }
  }
  out.push(p[p.length - 1]);
  return out;
}
// corp de rotație în jurul axei X (lume) din drumul închis [z, r]; normale pe segment (muchii vii)
function revolutie(drum, seg = 48) {
  const pos = [], nor = [], ind = [];
  const cs = [], sn = []; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; cs.push(Math.cos(a)); sn.push(Math.sin(a)); }
  for (let i = 0; i < drum.length - 1; i++) {
    const [z0, r0] = drum[i], [z1, r1] = drum[i + 1];
    if (r0 < 1e-3 && r1 < 1e-3) continue;
    const dz = z1 - z0, dr = r1 - r0, L = Math.hypot(dz, dr); if (L < 1e-6) continue;
    const nz = dr / L, nr = -dz / L, b = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      pos.push(z0, r0 * cs[j], r0 * sn[j]); nor.push(nz, nr * cs[j], nr * sn[j]);
      pos.push(z1, r1 * cs[j], r1 * sn[j]); nor.push(nz, nr * cs[j], nr * sn[j]);
    }
    for (let j = 0; j < seg; j++) { const a0 = b + 2 * j, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3; ind.push(a0, b0, a1, a1, b0, b1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ind, 1) : new THREE.Uint16BufferAttribute(ind, 1));
  return g;
}
// drumul închis al piesei de strung între indicii [ia, ib]
function drumStrung(m, ia, ib) {
  while (ia <= ib && m.ext[ia] - m.int[ia] < 0.01) ia++;
  while (ib >= ia && m.ext[ib] - m.int[ib] < 0.01) ib--;
  if (ib - ia < 1) return null;
  const ext = [], int = [];
  for (let i = ia; i <= ib; i++) { ext.push([m.z(i), Math.max(m.ext[i], m.int[i])]); int.push([m.z(i), m.int[i]]); }
  const e = simplifica(ext, 0.008), n = simplifica(int, 0.008);
  const d = [[e[0][0], n[0][1]], ...e, [e[e.length - 1][0], n[n.length - 1][1]]];
  for (let k = n.length - 1; k >= 0; k--) d.push(n[k]);
  d.push([e[0][0], n[0][1]]);
  return d;
}

export function creeaza(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = col('#16191d'); scene.fog = new THREE.Fog(0x16191d, 2600, 6000);
  const camera = new THREE.PerspectiveCamera(42, 1, 5, 20000);
  const ctl = new OrbitControls(camera, renderer.domElement); ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.maxDistance = 4500; ctl.minDistance = 40;
  scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x30343a, 1.1));
  const soare = new THREE.DirectionalLight(0xffffff, 1.6); soare.position.set(400, 900, 700); scene.add(soare);
  const lumina = new THREE.PointLight(0xfff1dc, 1.4, 1600, 1.2); lumina.position.set(100, 330, 120); scene.add(lumina);
  const S = { tip: null, rad: new THREE.Group(), vedere: 'general', usa: 0, usaTinta: 0, unghi: 0, turela: 0, turelaTinta: 0, curScula: -1, cad: [], piese: [], traseu: null, tinta: null, schimb: 0, scutura: 0, v: -1 };
  scene.add(S.rad);

  // ------------------------------------------------------------------ particule: emulsie și șpan
  const NE = 900, eGeo = new THREE.BufferGeometry(), ePos = new Float32Array(NE * 3), eVel = new Float32Array(NE * 3), eViata = new Float32Array(NE);
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const emulsie = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0xcfe9ff, size: 3.2, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }));
  emulsie.frustumCulled = false; scene.add(emulsie);
  for (let i = 0; i < NE; i++) ePos[i * 3 + 1] = -1e5;
  let eUrm = 0;
  const NA = 420, aGeo = new THREE.TorusGeometry(2.2, 0.45, 3, 7, Math.PI * 1.4);
  const aMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.8, roughness: 0.35 });
  const aschii = new THREE.InstancedMesh(aGeo, aMat, NA); aschii.instanceMatrix.setUsage(THREE.DynamicDrawUsage); aschii.frustumCulled = false;
  aschii.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NA * 3).fill(1), 3);
  scene.add(aschii);
  const A = Array.from({ length: NA }, () => ({ p: new THREE.Vector3(0, -1e5, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), jos: true, s: 1 }));
  let aUrm = 0, aAcum = 0;
  const dm = new THREE.Object3D();

  // ------------------------------------------------------------------ forma așchiei după material și avans
  class Elice extends THREE.Curve { constructor(r, pas, ture) { super(); this.r = r; this.pas = pas; this.ture = ture; }
    getPoint(t, o = new THREE.Vector3()) { const a = t * this.ture * Math.PI * 2; return o.set(Math.cos(a) * this.r, (t - 0.5) * this.pas * this.ture, Math.sin(a) * this.r); } }
  const GEO_ASCHIE = {
    c: aGeo,                                                                     // oțel: „6” și „9”, rupte de spărgător
    spirala: new THREE.TubeGeometry(new Elice(2.4, 2.2, 3), 30, 0.38, 3),        // aluminiu, inox, avans mic: spirale lungi
    ac: new THREE.TorusGeometry(1.3, 0.42, 3, 4, Math.PI * 0.7),                // alamă: fărâme scurte
    panglica: new THREE.TubeGeometry(new Elice(3.8, 4.5, 2.5), 30, 0.3, 3),      // plastic: panglici
  };
  let formaZbor = 'c';
  // ------------------------------------------------------------------ șpanul care rămâne: grămada din tavă + așchiile așezate pe ea
  // Volumul grămezii e cel real (metalul scos × afânarea, adunat de aplicație între cicluri); forma urmează locurile unde au căzut așchiile.
  const GX = 44, GZ = 32, NS = 2600;
  const gram = { cnt: new Float32Array(GX * GZ), h: new Float32Array(GX * GZ), V: 0, tot: 0, mesh: null, b: null, y: 0, par: null, sale: false, t: 0, cx: null, cz: null, pe: 0, pe0: 0 };
  const vLoc = new THREE.Vector3();
  // coordonatele locale ale grămezii: la strung tava e fixă; la freză grămada stă pe masa care se mișcă
  const local = p => { vLoc.copy(p); if (gram.par && gram.par !== scene) vLoc.sub(gram.par.position); return vLoc; };
  const gMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.65, roughness: 0.5, flatShading: true });
  const asezate = {}; // forma → { mesh, n }
  const aleator = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function gramadaNoua(b, y, par) {
    if (gram.mesh) { gram.mesh.parent?.remove(gram.mesh); gram.mesh.geometry.dispose(); }
    for (const k of Object.keys(asezate)) { asezate[k].n = 0; asezate[k].mesh.count = 0; asezate[k].mesh.parent?.remove(asezate[k].mesh); par.add(asezate[k].mesh); }
    gram.cnt.fill(0); gram.h.fill(0); gram.tot = 0; gram.cx = gram.cz = null; gram.b = b; gram.y = y; gram.par = par; gram.pe = gram.pe0 = 0;
    const geo = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0, GX - 1, GZ - 1); geo.rotateX(-Math.PI / 2);
    gram.mesh = new THREE.Mesh(geo, gMat); gram.mesh.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2); gram.mesh.frustumCulled = false; gram.mesh.renderOrder = 1;
    par.add(gram.mesh); gram.sale = true;
  }
  const celula = (x, z) => { const b = gram.b; if (!b) return -1;
    const i = Math.round((x - b.x0) / (b.x1 - b.x0) * (GX - 1)), j = Math.round((z - b.z0) / (b.z1 - b.z0) * (GZ - 1));
    return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : j * GX + i; };
  const inaltimeLa = (x, z) => { const c = celula(x, z); return c < 0 ? 0 : gram.h[c]; };
  function refaGramada() {
    const b = gram.b; if (!b || !gram.mesh) return;
    const dx = (b.x1 - b.x0) / (GX - 1), dz = (b.z1 - b.z0) / (GZ - 1);
    let w = new Float32Array(gram.cnt);
    if (gram.tot < 20) { // puține date: o grămadă în jurul locului unde cad de obicei
      const cx = gram.cx != null ? gram.cx : (b.x0 + b.x1) / 2, cz = gram.cz != null ? gram.cz : (b.z0 + b.z1) / 2, sx = (b.x1 - b.x0) * 0.13, sz = (b.z1 - b.z0) * 0.15;
      for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = b.x0 + i * dx, z = b.z0 + j * dz; w[j * GX + i] += Math.exp(-((x - cx) ** 2) / (2 * sx * sx) - ((z - cz) ** 2) / (2 * sz * sz)) * 3; }
    }
    // locurile de cădere, netezite puțin, apoi ascuțite: șpanul se strânge într-un morman unde cade cel mai des
    for (let k = 0; k < 2; k++) { const o = new Float32Array(w.length);
      for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { let su = 0, n = 0; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const ii = i + a2, jj = j + b2; if (ii >= 0 && jj >= 0 && ii < GX && jj < GZ) { su += w[jj * GX + ii]; n++; } } o[j * GX + i] = su / n; }
      w = o; }
    let mx = 0; for (let q = 0; q < w.length; q++) mx = Math.max(mx, w[q]);
    if (mx > 0) for (let q = 0; q < w.length; q++) w[q] = Math.pow(w[q] / mx, 3);
    let su = 0; for (let q = 0; q < w.length; q++) su += w[q];
    const ar = dx * dz, H = gram.h;
    // la freză pe masă rămâne doar o parte (cel mult ~1.5 L, cât lasă operatorul înainte să sufle masa); restul a ajuns prin jgheab în coș
    const Vg = S.tip === 'freza' ? Math.min(1.5e6, gram.V * Math.min(0.25, gram.pe0 > 30 ? gram.pe / gram.pe0 : 0.15)) : gram.V;
    for (let q = 0; q < w.length; q++) H[q] = su > 0 ? w[q] / su * Vg / ar : 0;
    // unghiul de taluz (~45°): o coloană nu poate sta mult mai sus decât vecinii; surplusul curge în jur
    for (let k = 0; k < 28; k++) for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const q = j * GX + i; for (const [a2, b2] of [[1, 0], [0, 1]]) { const ii = i + a2, jj = j + b2; if (ii >= GX || jj >= GZ) continue;
        const r = jj * GX + ii, d = H[q] - H[r], lim = (a2 ? dx : dz) * 0.9; if (Math.abs(d) > lim) { const m = (Math.abs(d) - lim) / 2 * Math.sign(d); H[q] -= m; H[r] += m; } }
    }
    const pos = gram.mesh.geometry.attributes.position;
    for (let q = 0; q < H.length; q++) { const h = H[q]; pos.setY(q, h > 0.8 ? gram.y + h + (aleator(q) - 0.5) * Math.min(h * 0.3, 5) : gram.y - 6); }
    pos.needsUpdate = true; gram.mesh.geometry.computeVertexNormals(); gram.sale = false;
  }
  function aseaza(forma, p, r, sc, c) {
    let a = asezate[forma];
    if (!a) { const m = new THREE.InstancedMesh(GEO_ASCHIE[forma] || aGeo, aMat, NS); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3).fill(1), 3); m.frustumCulled = false; m.count = 0; (gram.par || scene).add(m); a = asezate[forma] = { mesh: m, n: 0 }; }
    const k = a.n % NS; a.n++;
    dm.position.copy(p); dm.rotation.copy(r); dm.scale.setScalar(sc); dm.updateMatrix(); a.mesh.setMatrixAt(k, dm.matrix);
    a.mesh.instanceColor.setXYZ(k, c[0], c[1], c[2]); a.mesh.count = Math.min(a.n, NS);
    a.mesh.instanceMatrix.needsUpdate = true; a.mesh.instanceColor.needsUpdate = true;
  }
  // după o repornire: grămada salvată se umple cu așchii așezate pe suprafața ei, ca să nu pară o pată netedă
  function presaraPeGramada(forma) {
    const b = gram.b; if (!b || gram.V <= 0) return;
    const n = Math.min(NS, Math.round(Math.sqrt(gram.V / 1000) * 60)); let maxH = 0; for (const v of gram.h) maxH = Math.max(maxH, v); if (maxH < 0.5) return;
    const e = new THREE.Euler(), p = new THREE.Vector3();
    for (let k = 0, t = 0; k < n && t < n * 30; t++) {
      const i = Math.floor(aleator(t * 3 + 1) * GX), j = Math.floor(aleator(t * 3 + 2) * GZ), h = gram.h[j * GX + i];
      if (h < 0.5 || aleator(t * 3 + 3) > h / maxH + 0.05) continue;
      p.set(b.x0 + (i + aleator(t) - 0.5) * (b.x1 - b.x0) / (GX - 1), gram.y + h * (0.85 + aleator(t + 7) * 0.2), b.z0 + (j + aleator(t + 5) - 0.5) * (b.z1 - b.z0) / (GZ - 1));
      e.set(aleator(t + 11) * 6.3, aleator(t + 13) * 6.3, aleator(t + 17) * 6.3); aseaza(forma, p, e, 0.6 + aleator(t + 19) * 0.9, [1, 1, 1]); k++;
    }
  }

  // ------------------------------------------------------------------ carcasa comună
  function carcasa(x0, x1, y0, y1, z0, z1, usaX0, usaX1) {
    const g = new THREE.Group();
    const p = (w, h, d, x, y, z, m) => { const b = box(w, h, d, m); b.position.set(x, y, z); g.add(b); return b; };
    p(x1 - x0, 20, z1 - z0, (x0 + x1) / 2, y0 - 10, (z0 + z1) / 2, MAT.tava);
    S.tavaB = { x0: x0 + 15, x1: x1 - 15, z0: z0 + 15, z1: z1 - 15 }; S.tavaY = y0;
    p(x1 - x0, y1 - y0, 12, (x0 + x1) / 2, (y0 + y1) / 2, z0 - 6, MAT.vopsea);
    p(12, y1 - y0, z1 - z0, x0 - 6, (y0 + y1) / 2, (z0 + z1) / 2, MAT.vopsea);
    p(12, y1 - y0, z1 - z0, x1 + 6, (y0 + y1) / 2, (z0 + z1) / 2, MAT.vopsea);
    const acop = p(x1 - x0, 12, z1 - z0, (x0 + x1) / 2, y1 + 6, (z0 + z1) / 2, MAT.vopsea); acop.material = MAT.vopsea;
    // fața: rame fixe și ușa glisantă cu geam
    const h = y1 - y0;
    p(usaX0 - x0, h, 14, (x0 + usaX0) / 2, (y0 + y1) / 2, z1 + 7, MAT.vopsea).material = MAT.vopsea;
    p(x1 - usaX1, h * 0.25, 14, (usaX1 + x1) / 2, y0 + h * 0.125, z1 + 7, MAT.vopsea);
    p(x1 - usaX1, h * 0.1, 14, (usaX1 + x1) / 2, y1 - h * 0.05, z1 + 7, MAT.vopsea);
    const usa = new THREE.Group(), w = usaX1 - usaX0;
    const rama = (ww, hh, x, y) => { const b = box(ww, hh, 18, MAT.vopseaInchisa); b.position.set(x, y, 0); usa.add(b); };
    rama(w, 60, 0, -h / 2 + 30); rama(w, 70, 0, h / 2 - 35); rama(40, h, -w / 2 + 20, 0); rama(40, h, w / 2 - 20, 0);
    const geam = box(w - 80, h - 130, 6, MAT.geam); geam.position.set(0, -5, 0); usa.add(geam);
    const maner = box(16, 160, 30, MAT.otel); maner.position.set(-w / 2 + 60, 0, 22); usa.add(maner);
    const banda = box(w - 80, 10, 20, MAT.galben); banda.position.set(0, -h / 2 + 64, 2); usa.add(banda);
    usa.position.set((usaX0 + usaX1) / 2, (y0 + y1) / 2, z1 + 24);
    g.add(usa);
    S.usaObj = usa; S.usaX = usa.position.x; S.usaW = w;
    // girofar (semnalizator) pe acoperiș
    const tur = new THREE.Group(); tur.position.set(x1 - 60, y1 + 12, z1 - 60);
    const culori = ['#27ae60', '#f1c40f', '#e74c3c'];
    S.girofar = culori.map((c, k) => { const m = new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: 0.05, roughness: 0.4 }); const b = cyl(14, 14, 26, m, 16); b.position.y = 20 + k * 28; tur.add(b); return m; });
    const st = cyl(5, 5, 20, MAT.negru, 8); st.position.y = 8; tur.add(st);
    g.add(tur);
    return g;
  }

  // ------------------------------------------------------------------ strung
  function construiesteStrung(cfg) {
    const g = S.rad, sf = cfg.semif, R = sf.D / 2, ies = sf.iesire;
    const fata = -ies;
    // păpușa fixă
    const pap = box(260, 380, 360, MAT.vopsea); pap.position.set(fata - 25 - 120 - 130, 0, -40); g.add(pap);
    const fr = box(40, 300, 300, MAT.vopseaInchisa); fr.position.set(fata - 25 - 120 - 10, 0, -40); g.add(fr);
    // batiul înclinat și tava de șpan
    const bati = box(1100, 40, 520, MAT.vopseaInchisa); bati.position.set(150, -150, -320); bati.rotation.x = -0.65; g.add(bati);
    const sina1 = box(900, 18, 26, MAT.otel); sina1.position.set(200, -40, -230); sina1.rotation.x = -0.65; g.add(sina1);
    const sina2 = box(900, 18, 26, MAT.otel); sina2.position.set(200, 60, -380); sina2.rotation.x = -0.65; g.add(sina2);
    // axul cu mandrina (se rotește)
    const ax = new THREE.Group(); g.add(ax); S.ax = ax;
    const corp = cyl(105, 105, 110, MAT.otelInchis, 48); corp.rotation.z = Math.PI / 2; corp.position.x = fata - 25 - 55; ax.add(corp);
    const inel = cyl(80, 98, 8, MAT.otel, 48); inel.rotation.z = Math.PI / 2; inel.position.x = fata - 25 - 1; ax.add(inel);
    for (let k = 0; k < 3; k++) {
      const fal = new THREE.Group(); fal.rotation.x = k * Math.PI * 2 / 3;
      const f1 = box(25, 26, 30, MAT.otel); f1.position.set(fata - 12.5, R + 13, 0); fal.add(f1);
      const f2 = box(25, 40, 34, MAT.otelInchis); f2.position.set(fata - 12.5, R + 26 + 20, 0); fal.add(f2);
      const sur = cyl(4, 4, 6, MAT.negru, 8); sur.rotation.z = Math.PI / 2; sur.position.set(fata + 1, R + 52, 0); fal.add(sur);
      ax.add(fal);
    }
    const marcaj = box(4, 60, 8, MAT.galben); marcaj.position.set(fata - 25 + 1, 70, 0); ax.add(marcaj);
    // piesa
    const pm = mStd(cfg.culoare, { r: 0.32, m: 0.72 });
    S.piesaMat = pm; S.piesa = new THREE.Mesh(new THREE.BufferGeometry(), pm); ax.add(S.piesa);
    // turela
    const tur = new THREE.Group(); g.add(tur); S.tur = tur;
    const disc = cyl(130, 130, 90, MAT.vopsea, 12); disc.rotation.z = Math.PI / 2; tur.add(disc);
    const cap = cyl(70, 90, 60, MAT.vopseaInchisa, 24); cap.rotation.z = Math.PI / 2; cap.position.x = 75; tur.add(cap);
    const sanie = box(260, 200, 120, MAT.vopseaInchisa); sanie.position.set(150, 0, 0); tur.add(sanie);
    S.stTur = {};
    for (let k = 0; k < 12; k++) {
      const phi = k * Math.PI * 2 / 12, d = new THREE.Vector3(0, Math.cos(phi), Math.sin(phi));
      const sl = box(50, 18, 46, MAT.otelInchis); sl.position.copy(d.clone().multiplyScalar(131)); sl.lookAt(sl.position.clone().multiplyScalar(2)); tur.add(sl);
      const sc = cfg.scule.find(s => s.n === k + 1);
      if (!sc) continue;
      const grup = new THREE.Group(); tur.add(grup);
      const mt = mStd(sc.culoare || '#e8b84a', { r: 0.35, m: 0.6 });
      let varf;
      if (sc.tip === 'burghiu' || sc.tip === 'int') {
        const L = sc.tip === 'burghiu' ? 110 : 120, r = sc.tip === 'burghiu' ? (sc.d || 10) / 2 : (sc.bara || 16) / 2;
        const bloc = box(70, 60, 60, MAT.otelInchis); bloc.position.copy(d.clone().multiplyScalar(150)); bloc.position.x = -40; grup.add(bloc);
        const t = cyl(r, r, L, sc.tip === 'burghiu' ? mt : MAT.otel, 16); t.rotation.z = Math.PI / 2; t.position.copy(d.clone().multiplyScalar(150)); t.position.x = -75 - L / 2; grup.add(t);
        if (sc.tip === 'burghiu') { const v = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.6, 16), mt); v.rotation.z = Math.PI / 2; v.position.copy(d.clone().multiplyScalar(150)); v.position.x = -75 - L - r * 0.3; grup.add(v); }
        else { const pl = box(5, 5, 5, mt); pl.position.copy(d.clone().multiplyScalar(150 - r)); pl.position.x = -75 - L; grup.add(pl); }
        varf = d.clone().multiplyScalar(150 - (sc.tip === 'int' ? r + 2 : 0)); varf.x = -75 - L - (sc.tip === 'burghiu' ? r * 0.6 : 2);
        S.stTur[sc.n] = { varf, mat: mt, axial: true, baza: sc.culoare || '#e8b84a' };
      } else {
        const cor = box(22, 70, 22, MAT.otelInchis); cor.position.copy(d.clone().multiplyScalar(160)); cor.lookAt(new THREE.Vector3(0, 0, 0)); grup.add(cor);
        // plăcuța: canelare = lamă, rotundă (rn mare) = disc, DNMG 55° / VNMG 35° = romb mai ascuțit, CNMG 80° = romb lat
        const rnD = sc.tip === 'ext' && (sc.rn || 0) >= 2, rom = sc.tip === 'ext' && sc.k2 >= 30 ? 0.62 : 1;
        const ins = sc.tip === 'canel' ? box(sc.w || 3, 26, 14, mt) : rnD ? new THREE.Mesh(new THREE.CylinderGeometry(sc.rn * 1.25, sc.rn * 1.25, 4, 24), mt) : new THREE.Mesh(new THREE.ConeGeometry(9, 4, sc.tip === 'filet' ? 3 : 4), mt);
        if (rom !== 1) ins.scale.set(rom, 1, 1);
        ins.position.copy(d.clone().multiplyScalar(197)); ins.position.x = sc.tip === 'canel' ? (sc.w || 3) / 2 : 6;
        ins.lookAt(ins.position.clone().add(d)); grup.add(ins);
        varf = d.clone().multiplyScalar(208);
        S.stTur[sc.n] = { varf, mat: mt, axial: false, baza: sc.culoare || '#e8b84a' };
      }
    }
    // duză de emulsie
    S.duza = cyl(5, 8, 60, mStd('#2f6fb3'), 10); g.add(S.duza);
    // carcasa
    g.add(carcasa(fata - 420, 560, -280, 430, -560, 330, -150, 420));
    S.podea = -278; // fundul tăvii (2 mm deasupra tablei)
    // vederi
    S.vederi = {
      general: [new THREE.Vector3(900, 700, 2000), new THREE.Vector3(20, 60, -120)],
      interior: [new THREE.Vector3(170, 260, 640), new THREE.Vector3(-30, 10, -50)],
      aproape: [new THREE.Vector3(60, 120, 260), new THREE.Vector3(-20, 0, 0)],
      sus: [new THREE.Vector3(-10, 390, 90), new THREE.Vector3(-30, 0, -20)],
      scula: null,
    };
  }
  // poziția vârfului la strung (lume)
  const varfStrung = (x, z) => new THREE.Vector3(z, 0, 0).addScaledVector(U, x / 2);

  // ------------------------------------------------------------------ freză
  function construiesteFreza(cfg) {
    const g = S.rad, sf = cfg.semif, cil = sf.forma === 'cilindru', H = cil ? sf.D : sf.H, W = cil ? sf.D : sf.W, L = sf.L, zA = -H / 2;
    const meng = (sf.prindere || (cil ? 'axaA' : 'menghina')) === 'menghina';
    // batiul și coloana (fixe)
    const baza = box(1500, 300, 1100, MAT.vopseaInchisa); baza.position.set(200, -700, -200); g.add(baza);
    const col_ = box(520, 1500, 420, MAT.vopsea); col_.position.set(0, 100, -720); g.add(col_);
    // masa (mobilă X și Y), în sistemul piesei: z piesă = y lume
    const masa = new THREE.Group(); g.add(masa); S.masa = masa;
    const wf = new THREE.Group(); wf.rotation.x = -Math.PI / 2; masa.add(wf); S.wf = wf;
    const sus = meng ? -H - 70 : zA - 150;
    S.susMasa = sus; S.masaB = { x0: L / 2 - 490, x1: L / 2 + 490, z0: -250, z1: 250 };
    const tm = box(1000, 520, 60, MAT.otelInchis); tm.position.set(L / 2, 0, sus - 30); wf.add(tm);
    for (let k = -2; k <= 2; k++) { const c = box(1000, 16, 4, MAT.negru); c.position.set(L / 2, k * 100, sus + 0.5); wf.add(c); }
    const sa = box(600, 600, 120, MAT.vopseaInchisa); sa.position.set(L / 2, 0, sus - 120); wf.add(sa);
    if (meng) {
      const bz = box(Math.max(200, L + 40), W + 120, 50, MAT.verde); bz.position.set(L / 2, 0, -H - 45); wf.add(bz);
      const jh = (sf.strangere > 0 ? Math.min(H, sf.strangere) : H * 0.55) + 20;
      for (const sg of [-1, 1]) {
        const j = box(150, 22, jh, MAT.otel); j.position.set(L / 2, sg * (W / 2 + 11), -H - 20 + jh / 2); wf.add(j);
        const jb = box(150, 40, 50, MAT.verde); jb.position.set(L / 2, sg * (W / 2 + 42), -H - 20 + 25); wf.add(jb);
      }
      const sur = cyl(10, 10, 120, MAT.otel, 12); sur.rotation.x = Math.PI / 2; sur.position.set(L / 2, W / 2 + 120, -H + 5); sur.rotation.z = 0; wf.add(sur);
    } else {
      const corp = box(120, 220, zA - sus + 110, MAT.verde); corp.position.set(-80, 0, (sus + zA + 110) / 2); wf.add(corp);
      const tail = box(70, 120, zA - sus + 30, MAT.verde); tail.position.set(L + 90, 0, (sus + zA + 30) / 2); wf.add(tail);
      const varfP = new THREE.Mesh(new THREE.ConeGeometry(12, 40, 16), MAT.otel); varfP.rotation.z = Math.PI / 2; varfP.position.set(L + 35, 0, zA); wf.add(varfP);
      const pin = cyl(16, 16, 60, MAT.otel, 16); pin.rotation.z = Math.PI / 2; pin.position.set(L + 70, 0, zA); wf.add(pin);
    }
    // axa A: grupul rotit în jurul axei X, la înălțimea zA
    const rotA = new THREE.Group(); rotA.position.set(0, 0, zA); wf.add(rotA); S.rotA = rotA;
    const off = new THREE.Group(); off.position.set(0, 0, -zA); rotA.add(off); S.piesaGrup = off;
    if (!meng) {
      const mand = cyl(60, 60, 40, MAT.otelInchis, 36); mand.rotation.z = Math.PI / 2; mand.position.set(-26, 0, zA); off.add(mand);
      for (let k = 0; k < 3; k++) { const f = new THREE.Group(); f.position.set(0, 0, zA); f.rotation.x = k * Math.PI * 2 / 3; const fb = box(16, 18, 20, MAT.otel); fb.position.set(1, 0, H / 2 + 9); f.add(fb); off.add(f); }
    }
    S.piesaMat = mStd(cfg.culoare, { r: 0.38, m: 0.6, x: { side: THREE.FrontSide } });
    S.bucati = new Map();
    // capul axului (mobil pe Z) — atârnă de vârful sculei
    const cap = new THREE.Group(); g.add(cap); S.cap = cap;
    const cb = box(300, 420, 360, MAT.vopsea); cb.position.set(0, 330, -120); cap.add(cb);
    const nas = cyl(62, 62, 80, MAT.otelInchis, 32); nas.position.set(0, 80, 0); cap.add(nas);
    S.duza = cyl(4, 6, 70, mStd('#2f6fb3'), 10); S.duza.position.set(60, 40, 50); S.duza.rotation.z = 0.6; S.duza.rotation.x = 0.5; cap.add(S.duza);
    const sculaG = new THREE.Group(); cap.add(sculaG); S.sculaG = sculaG; // origine = linia de referință (nasul axului)
    // magazia de scule
    const mag = new THREE.Group(); mag.position.set(-520, 420, -560); g.add(mag); S.mag = mag;
    const disc = cyl(220, 220, 30, MAT.vopseaInchisa, 48); disc.rotation.x = Math.PI / 2; mag.add(disc);
    S.magBuz = [];
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * Math.PI * 2, s = cyl(18, 24, 50, MAT.otel, 12); s.position.set(Math.cos(a) * 190, Math.sin(a) * 190, 30); s.rotation.x = Math.PI / 2; mag.add(s);
      S.magBuz.push(s);
    }
    g.add(carcasa(-600, 900, -560, 900, -900, 520, -150, 650));
    S.podea = sus;
    S.vederi = {
      general: [new THREE.Vector3(1100, 950, 2500), new THREE.Vector3(150, 50, -200)],
      interior: [new THREE.Vector3(320, 260, 720), new THREE.Vector3(10, -30, -20)],
      aproape: [new THREE.Vector3(160, 120, 300), new THREE.Vector3(0, -20, 0)],
      sus: [new THREE.Vector3(0, 720, 160), new THREE.Vector3(0, -40, 0)],
      scula: null,
    };
  }
  function sculaFreza(sc) {
    const g = S.sculaG; while (g.children.length) g.remove(g.children[0]);
    S.sculaAct = null;
    if (!sc) return;
    const L = sc.L || 80, Lc = sc.Lc || 20, R = (sc.D || 10) / 2;
    const port = new THREE.Group(); g.add(port);
    const con = cyl(22, 32, 45, MAT.otelInchis, 24); con.position.y = 22; port.add(con);
    const fl = cyl(36, 36, 14, MAT.otel, 24); fl.position.y = -5; port.add(fl);
    const corp = cyl(20, 24, 40, MAT.otelInchis, 24); corp.position.y = -32; port.add(corp);
    const cz = -52, coadaL = Math.max(2, L + cz - Lc);
    const coada = cyl(Math.min(R, 10), Math.min(R, 10), coadaL, MAT.otel, 16); coada.position.y = cz - coadaL / 2; g.add(coada);
    const mt = mStd(sc.culoare || '#d9d9d9', { r: 0.3, m: 0.75 });
    const rot = new THREE.Group(); rot.position.y = -L; g.add(rot); S.rotScula = rot;
    let tais;
    if (sc.tip === 'sferic') { tais = cyl(R, R, Lc - R, mt, 20); tais.position.y = R + (Lc - R) / 2; const sf = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 10), mt); sf.position.y = R; rot.add(sf); }
    else if (sc.tip === 'torica') { const rc = Math.min(R * 0.9, sc.rc || 1); tais = cyl(R, R, Lc - rc, mt, 24); tais.position.y = rc + (Lc - rc) / 2; const tor = new THREE.Mesh(new THREE.TorusGeometry(R - rc, rc, 8, 24), mt); tor.rotation.x = Math.PI / 2; tor.position.y = rc; rot.add(tor); const fund = cyl(R - rc, R - rc, 0.2, mt, 24); fund.position.y = 0.1; rot.add(fund); }
    else if (sc.tip === 'gravare') { const h = Math.max(0.5, (R - (sc.varf || 0.1) / 2) / Math.tan((sc.unghi || 60) / 2 * Math.PI / 180)); tais = cyl(R, R, Math.max(1, Lc - h), mt, 20); tais.position.y = h + Math.max(1, Lc - h) / 2; const v = cyl(R, Math.max(0.05, (sc.varf || 0.1) / 2), h, mt, 20); v.position.y = h / 2; rot.add(v); }
    else if (sc.tip === 'burghiu' || sc.tip === 'tesire') { tais = cyl(R, R, Lc - R * 0.6, mt, 20); tais.position.y = R * 0.6 + (Lc - R * 0.6) / 2; const v = new THREE.Mesh(new THREE.ConeGeometry(R, R * (sc.tip === 'tesire' ? 1 : 0.6), 20), mt); v.rotation.x = Math.PI; v.position.y = R * (sc.tip === 'tesire' ? 0.5 : 0.3); rot.add(v); }
    else { tais = cyl(R, R, Lc, mt, 24); tais.position.y = Lc / 2; }
    rot.add(tais);
    // canale elicoidale sugerate (se văd când scula se rotește)
    for (let k = 0; k < Math.min(4, sc.z || 2); k++) { const c = box(Math.max(0.8, R * 0.18), Lc * 0.95, Math.max(0.8, R * 0.3), MAT.negru); const a = k / Math.min(4, sc.z || 2) * Math.PI * 2; c.position.set(Math.cos(a) * R * 0.92, Lc / 2, Math.sin(a) * R * 0.92); c.rotation.y = -a; c.rotation.z = 0.35; rot.add(c); }
    S.sculaAct = { mat: mt, baza: sc.culoare || '#d9d9d9', L };
  }

  // centrul piesei în lume (la freză masa se mișcă și se rotește pe A) și mărimea ei
  function centruPiesa() {
    const sf = S.cfg ? S.cfg.semif : { L: 100, iesire: 60, H: 30, D: 50 };
    if (S.tip === 'strung') {
      const p = S.piese[0];
      if (p) return p.mesh.position.clone().add(new THREE.Vector3(p.zmid, 0, 0));
      return new THREE.Vector3(-Math.min(sf.L, sf.iesire) / 2, 0, 0);
    }
    const cil = sf.forma === 'cilindru', H = cil ? sf.D : sf.H;
    S.rad.updateMatrixWorld(true);
    return S.piesaGrup.localToWorld(new THREE.Vector3(sf.L / 2, 0, -H / 2));
  }
  function marimePiesa() { const sf = S.cfg ? S.cfg.semif : {}; return S.tip === 'strung' ? Math.max(60, Math.min(sf.L, sf.iesire) * 1.4) : Math.max(80, sf.L * 1.15); }
  // ------------------------------------------------------------------ API
  function goleste() {
    while (S.rad.children.length) { const o = S.rad.children[0]; S.rad.remove(o); o.traverse?.(x => { x.geometry?.dispose?.(); }); }
    for (const p of S.piese) scene.remove(p.mesh); S.piese = [];
    for (const m of S.extra || []) { scene.remove(m); m.geometry.dispose(); } S.extra = []; S.anim = null;
    S.traseu = null; S.tinta = null; S.bucati = null; S.v = -1; S.curScula = -1;
  }
  const api = {
    renderer, scene, camera, ctl,
    masina(tip, cfg) {
      goleste(); S.tip = tip; S.cfg = cfg;
      if (tip === 'strung') construiesteStrung(cfg); else construiesteFreza(cfg);
      aMat.color.set(cfg.aschie || '#9aa3ab'); gMat.color.set(cfg.aschie || '#9aa3ab');
      { const md = globalThis.CNC && CNC.MATERIALE[cfg.material]; formaZbor = (md && md.forma) || 'c'; aschii.geometry = GEO_ASCHIE[formaZbor] || aGeo;
        if (md && S.piesaMat) { S.piesaMat.metalness = md.metal; S.piesaMat.roughness = md.rug; S.rugBaza = md.rug; } }
      if (tip === 'freza') gramadaNoua(S.masaB, S.susMasa, S.masa); else gramadaNoua(S.tavaB, S.podea, scene);
      gram.presarat = false;
      api.vedere(S.vedere, true);
      for (let i = 0; i < NA; i++) { A[i].p.set(0, -1e5, 0); A[i].jos = true; }
      for (let i = 0; i < NE; i++) ePos[i * 3 + 1] = -1e5;
    },
    material(m) { S.mat = m; S.v = -1; if (S.piesa) S.piesa.visible = true; if (S.bucati) { for (const b of S.bucati.values()) { S.piesaGrup.remove(b); b.geometry.dispose(); } S.bucati.clear(); } for (const p of S.piese) scene.remove(p.mesh); S.piese = []; },
    vedere(n, imediat) {
      S.vedere = n; const v = S.vederi && S.vederi[n];
      if (n === 'scula') return;
      if (n === 'piesa') { const c = centruPiesa(), d = marimePiesa(); S.cam = { poz: c.clone().add(S.tip === 'strung' ? new THREE.Vector3(d * 0.15, d * 0.55, d * 1.05) : new THREE.Vector3(d * 0.08, d * 0.62, d * 0.8)), tinta: c, t: imediat ? 1 : 0 }; if (imediat) { camera.position.copy(S.cam.poz); ctl.target.copy(c); } return; }
      if (!v) return;
      S.cam = { poz: v[0].clone(), tinta: v[1].clone(), t: imediat ? 1 : 0 };
      if (imediat) { camera.position.copy(v[0]); ctl.target.copy(v[1]); }
    },
    usa(deschisa) { S.usaTinta = deschisa ? 1 : 0; },
    // flux: scoate piesa strunjită (bucata retezată din tavă sau piesa din mandrină) și o duce afară prin ușă
    scoatePiesa(dur = 1.4) {
      if (S.tip !== 'strung') return;
      let m;
      if (S.piese.length) { m = S.piese[0].mesh; S.piese.shift(); }
      else if (S.piesa && S.piesa.geometry.attributes.position) {
        S.piesa.updateWorldMatrix(true, false);
        m = new THREE.Mesh(S.piesa.geometry.clone(), S.piesaMat); m.applyMatrix4(S.piesa.matrixWorld); scene.add(m); S.piesa.visible = false;
      }
      if (!m) return;
      S.extra.push(m);
      const p0 = m.position.clone();
      S.anim = { fel: 'iese', m, t: 0, dur, p0, c: p0.clone().add(new THREE.Vector3(80, 320, 40)), p1: p0.clone().add(new THREE.Vector3(160, 380, 520)), r0: m.rotation.y };
    },
    // flux: piesa vine de sus, din fața mașinii, și se așază în mandrina axei A (se rotește puțin până la A0)
    aducePiesa(dur = 1.6) {
      if (S.tip !== 'freza' || !S.piesaGrup) return;
      S.piesaGrup.updateWorldMatrix(true, false);
      const o = new THREE.Vector3().setFromMatrixPosition(S.piesaGrup.matrixWorld);
      const off = S.piesaGrup.worldToLocal(o.clone().add(new THREE.Vector3(0, 260, 380))).sub(S.piesaGrup.worldToLocal(o.clone()));
      S.anim = { fel: 'intra', t: 0, dur, off };
    },
    animatie() { return !!S.anim; },
    lumina(on) { lumina.intensity = on ? 1.4 : 0.15; },
    scutura() { S.scutura = 0.45; },
    traseu(ev, vizibil) {
      if (S.traseu) { (S.traseu.parent || scene).remove(S.traseu); S.traseu.geometry.dispose(); S.traseu = null; }
      if (!vizibil || !ev) return;
      const p = [], c = [], cr = col('#ff7a45'), cl = col('#36c5f0'), cf = col('#c58cff');
      const pune = (a, b, cc) => {
        if (S.tip === 'strung') { const A_ = varfStrung(a.x, a.z), B = varfStrung(b.x, b.z); p.push(A_.x, A_.y, A_.z, B.x, B.y, B.z); }
        else p.push(a.x, a.y, a.z, b.x, b.y, b.z);
        c.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
      };
      for (const e of ev) {
        if (e.t !== 'mutare') continue;
        const cc = e.tip === 'rapid' ? cr : e.tip === 'filet' ? cf : cl;
        const pts = e.pts || [e.a, e.b];
        for (let i = 1; i < pts.length; i++) pune(pts[i - 1], pts[i], cc);
        if (p.length > 600000) break;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthTest: true }));
      S.traseu = l; (S.tip === 'strung' ? S.rad : S.wf).add(l);
    },
    tinta(drum) {
      if (S.tinta) { S.ax?.remove(S.tinta); S.tinta.geometry.dispose(); S.tinta = null; }
      if (!drum || S.tip !== 'strung') return;
      const d = [[drum[0].z, 0], ...drum.map(p => [p.z, p.r]), [drum[drum.length - 1].z, 0]];
      S.tinta = new THREE.Mesh(revolutie(d, 40), new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.16, depthWrite: false, wireframe: false }));
      S.tinta.renderOrder = 2; S.ax.add(S.tinta);
    },
    dimensiune() {
      const w = container.clientWidth || 300, h = container.clientHeight || 200;
      renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = w / h; camera.updateProjectionMatrix();
    },
    // dt real (s), sim = simulatorul, viz = { vitezaSim }
    cadru(dt, sim, viz = {}) {
      if (!S.tip) return;
      const t = performance.now() / 1000;
      // ușa
      S.usa += (S.usaTinta - S.usa) * Math.min(1, dt * 4);
      if (S.usaObj) S.usaObj.position.x = S.usaX + S.usa * (S.usaW * 0.92);
      // girofar
      if (S.girofar && sim) {
        const st = sim.stare, cl = (st === 'alarma') ? 2 : (st === 'pauza' ? 1 : (st === 'ruleaza' ? 0 : -1));
        S.girofar.forEach((m, k) => { m.emissiveIntensity = k === cl ? (k === 2 ? (Math.sin(t * 10) > 0 ? 2.2 : 0.3) : 1.8) : 0.05; });
      }
      const mat = sim && sim.mat;
      const sc = sim ? sim.scl() : null;
      const T = sim && sim.scula ? (sim.temp[sim.scula] || 22) : 22;
      let varf = new THREE.Vector3(), dirEmul = new THREE.Vector3();
      if (S.tip === 'strung') {
        // rotația axului (vizual limitat ca să nu „stroboscopeze”)
        const rpm = sim ? sim.rpm * (sim.dir || 1) : 0, rv = Math.sign(rpm) * Math.min(Math.abs(rpm), 220) * (0.4 + 0.6 * Math.min(1, Math.abs(rpm) / 1500));
        S.unghi += rv / 60 * Math.PI * 2 * dt; S.ax.rotation.x = S.unghi;
        // piesa
        if (mat && mat.versiune !== S.v && (t - (S.tv || 0) > 0.08 || S.v < 0)) {
          S.v = mat.versiune; S.tv = t;
          const ib = mat.n - 1, ia = mat.desprins ? mat.desprins.i : 0;
          const d = drumStrung(mat, ia, ib);
          S.piesa.geometry.dispose(); S.piesa.geometry = d ? revolutie(d, 48) : new THREE.BufferGeometry();
          if (mat.desprins && !S.piese.length) {
            const d2 = drumStrung(mat, 0, mat.desprins.i - 1);
            if (d2) {
              const m = new THREE.Mesh(revolutie(d2, 40), S.piesaMat); scene.add(m);
              m.rotation.x = S.unghi; S.piese.push({ mesh: m, v: new THREE.Vector3(0, -30, 260), w: rv / 60 * Math.PI * 2, jos: false, r: Math.max(...d2.map(p => p[1])), zmid: (Math.max(...d2.map(p => p[0])) + Math.min(...d2.map(p => p[0]))) / 2 });
            }
          }
        }
        const x = sim ? sim.poz.x : 200, z = sim ? sim.poz.z : 150;
        varf = varfStrung(x, z);
        // turela: indexare + poziție
        if (sim && sim.scula !== S.curScula) { S.curScula = sim.scula; const phi = (sim.scula - 1) * Math.PI * 2 / 12; S.turelaTinta = Math.atan2(-U.z, -U.y) - phi; const d0 = ((S.turelaTinta - S.turela) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; S.turelaTinta = S.turela + d0; }
        S.turela += (S.turelaTinta - S.turela) * Math.min(1, dt * 7);
        S.tur.rotation.x = S.turela;
        const st = S.stTur[sim ? sim.scula : 0];
        if (st) { const vv = st.varf.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), S.turela); S.tur.position.copy(varf).sub(vv); }
        else S.tur.position.copy(varf).addScaledVector(U, 210);
        // culoarea după temperatură
        for (const [n, o] of Object.entries(S.stTur)) { const k = culoareTemp(sim ? (sim.temp[n] || 22) : 22, o.baza); o.mat.color.copy(k.c); o.mat.emissive.copy(k.e); }
        S.duza.position.copy(varf).addScaledVector(U, 95).add(new THREE.Vector3(40, 0, 0)); S.duza.lookAt(varf); S.duza.rotateX(Math.PI / 2);
        dirEmul.copy(varf).sub(S.duza.position).normalize();
        // piesele retezate cad în tavă
        for (const p of S.piese) {
          if (p.jos) continue;
          p.v.y -= 2600 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.x += p.w * dt; p.w *= 0.98;
          if (p.mesh.position.y < S.podea + p.r) { p.mesh.position.y = S.podea + p.r; p.v.multiplyScalar(0.3); p.v.y = Math.abs(p.v.y) < 60 ? 0 : -p.v.y * 0.3; if (!p.v.y && p.v.length() < 20) p.jos = true; }
        }
      } else {
        const p = sim ? sim.poz : { x: 0, y: 0, z: 250, a: 0 };
        const vt = sim ? sim.varf(p, sim.ev[Math.min(sim.i, sim.ev.length - 1)]) : p;
        S.masa.position.set(-p.x, 0, p.y);
        S.rotA.rotation.x = (p.a || 0) * Math.PI / 180;
        if (sim && sim.scula !== S.curScula) { S.curScula = sim.scula; sculaFreza(sc); S.schimb = 1; }
        const Lact = S.sculaAct ? S.sculaAct.L : 0;
        // capul: vârful sculei la vt.z (cu sau fără compensare)
        S.cap.position.set(0, (vt.z != null ? vt.z : p.z) + Lact, 0);
        if (S.schimb > 0) { S.schimb = Math.max(0, S.schimb - dt * 2.5); S.sculaG.scale.set(1, 1 - Math.sin(S.schimb * Math.PI) * 0.6, 1); }
        if (S.rotScula && sim) S.rotScula.rotation.y += Math.min(sim.rpm, 600) / 60 * Math.PI * 2 * dt * (sim.dir || 1);
        if (S.sculaAct) { const k = culoareTemp(T, S.sculaAct.baza); S.sculaAct.mat.color.copy(k.c); S.sculaAct.mat.emissive.copy(k.e); }
        if (S.mag) { S.mag.rotation.z += (((sim ? sim.scula : 0) * -Math.PI * 2 / 20) - S.mag.rotation.z) * Math.min(1, dt * 3); S.magBuz.forEach((b, k) => { b.visible = !(sim && k === sim.scula); }); }
        varf.set(0, vt.z != null ? vt.z : p.z, 0);
        dirEmul.set(-0.6, -0.7, -0.5).normalize();
        // bucățile de voxeli murdare → plasă nouă (cu buget de timp)
        if (mat && mat.murdare && mat.murdare.size) {
          const t0 = performance.now(), buget = S.v < 0 ? 40 : 10;
          for (const ci of mat.murdare) {
            if (performance.now() - t0 > buget) break;
            mat.murdare.delete(ci);
            const r = mat.plasa(ci); let m = S.bucati.get(ci);
            if (!r.ind.length) { if (m) { S.piesaGrup.remove(m); m.geometry.dispose(); S.bucati.delete(ci); } continue; }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3)); g.setIndex(new THREE.BufferAttribute(r.ind, 1));
            if (m) { m.geometry.dispose(); m.geometry = g; } else { m = new THREE.Mesh(g, S.piesaMat); S.piesaGrup.add(m); S.bucati.set(ci, m); }
          }
          if (!mat.murdare.size) S.v = 1;
        }
      }
      // ---- emulsie
      const racire = sim && sim.racire && sim.stare !== 'alarma';
      if (racire) {
        const n = Math.min(60, Math.ceil(dt * 900)), o = S.tip === 'strung' ? S.duza.position : new THREE.Vector3(55, varf.y + 70, 45);
        for (let k = 0; k < n; k++) {
          const i = eUrm; eUrm = (eUrm + 1) % NE;
          ePos[i * 3] = o.x; ePos[i * 3 + 1] = o.y; ePos[i * 3 + 2] = o.z;
          const d = S.tip === 'strung' ? dirEmul : new THREE.Vector3().copy(varf).sub(o).normalize();
          const sp = 900 + Math.random() * 300;
          eVel[i * 3] = d.x * sp + (Math.random() - 0.5) * 120; eVel[i * 3 + 1] = d.y * sp + (Math.random() - 0.5) * 120; eVel[i * 3 + 2] = d.z * sp + (Math.random() - 0.5) * 120;
          eViata[i] = 1.4;
        }
      }
      let viu = false;
      for (let i = 0; i < NE; i++) {
        if (eViata[i] <= 0) continue; viu = true;
        eViata[i] -= dt; eVel[i * 3 + 1] -= 3000 * dt;
        let x = ePos[i * 3] + eVel[i * 3] * dt, y = ePos[i * 3 + 1] + eVel[i * 3 + 1] * dt, z = ePos[i * 3 + 2] + eVel[i * 3 + 2] * dt;
        // stropii loviți de sculă/piesă se împrăștie
        if (Math.abs(x - varf.x) < 25 && Math.abs(y - varf.y) < 25 && Math.abs(z - varf.z) < 25 && eVel[i * 3 + 1] < 0) { eVel[i * 3] = (Math.random() - 0.5) * 900; eVel[i * 3 + 1] = Math.random() * 300; eVel[i * 3 + 2] = (Math.random() - 0.2) * 700; }
        if (y < S.podea + 3) { y = S.podea + 3; eVel[i * 3 + 1] = 0; eVel[i * 3] *= 0.5; eVel[i * 3 + 2] *= 0.5; eViata[i] = Math.min(eViata[i], 0.25); }
        if (eViata[i] <= 0) y = -1e5;
        ePos[i * 3] = x; ePos[i * 3 + 1] = y; ePos[i * 3 + 2] = z;
      }
      if (viu || racire) eGeo.attributes.position.needsUpdate = true;
      // ---- șpan
      const mrr = sim && sim.stare === 'ruleaza' ? sim.mrrMed : 0;
      if (sim && sim.formaSpan && sim.formaSpan !== formaZbor && GEO_ASCHIE[sim.formaSpan]) { formaZbor = sim.formaSpan; aschii.geometry = GEO_ASCHIE[formaZbor]; }
      // suprafața piesei: mai lucioasă când finisarea e fină (Ra mic), mată când e aspră
      if (S.tip === 'strung' && S.piesaMat && sim && sim.raFin > 0) S.piesaMat.roughness = Math.min(0.75, Math.max(0.1, (S.rugBaza || 0.34) * 0.45 + sim.raFin / 9));
      aAcum += Math.min(80, mrr / 25 + (mrr > 1 ? 4 : 0)) * dt;
      const cald = T > 300 ? col('#5a6f9c').lerp(col('#b08a3c'), Math.min(1, (T - 300) / 300)) : null;
      while (aAcum >= 1) {
        aAcum -= 1; const a = A[aUrm]; aUrm = (aUrm + 1) % NA;
        a.p.copy(varf); a.jos = false; a.s = 0.6 + Math.random() * 0.9;
        const d = S.tip === 'strung' ? TAN.clone().multiplyScalar(500 + Math.random() * 500).add(new THREE.Vector3((Math.random() - 0.3) * 300, Math.random() * 200, (Math.random() - 0.5) * 200))
          : new THREE.Vector3((Math.random() - 0.5) * 900, 150 + Math.random() * 500, (Math.random() - 0.5) * 900);
        a.v.copy(d); a.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
        aschii.instanceColor.setXYZ((aUrm + NA - 1) % NA, ...(cald && S.cfg && S.cfg.material !== 'aluminiu' && S.cfg.material !== 'plastic' ? [cald.r / aMat.color.r, cald.g / aMat.color.g, cald.b / aMat.color.b] : [1, 1, 1]));
        aschii.instanceColor.needsUpdate = true;
      }
      let misc = false;
      for (let i = 0; i < NA; i++) {
        const a = A[i];
        if (!a.jos) {
          misc = true; a.v.y -= 2400 * dt; a.p.addScaledVector(a.v, dt); a.r.x += a.w.x * dt; a.r.y += a.w.y * dt; a.r.z += a.w.z * dt;
          const lp = local(a.p), c = celula(lp.x, lp.z), oy = gram.par && gram.par !== scene ? gram.par.position.y : 0;
          if (c >= 0 && a.p.y < gram.y + oy + 2 + gram.h[c]) {
            // a căzut în tavă / pe masă: rămâne acolo (o așchie așezată + un pic din forma grămezii), nu dispare
            gram.cnt[c] += 1; gram.tot++; gram.pe++; gram.pe0++;
            gram.cx = gram.cx == null ? lp.x : gram.cx * 0.98 + lp.x * 0.02; gram.cz = gram.cz == null ? lp.z : gram.cz * 0.98 + lp.z * 0.02;
            lp.y = gram.y + 1.5 + gram.h[c]; aseaza(formaZbor, lp, a.r, a.s, [aschii.instanceColor.getX(i), aschii.instanceColor.getY(i), aschii.instanceColor.getZ(i)]);
            a.p.y = -1e5; a.v.set(0, 0, 0); a.jos = true;
          } else if (c < 0 && a.p.y < (S.tip === 'freza' ? (S.tavaY != null ? S.tavaY : S.podea) : S.podea) + 2) {
            // pe lângă masă: cade în jgheabul de șpan (de acolo îl duce transportorul în coș)
            gram.pe0++; a.p.y = -1e5; a.v.set(0, 0, 0); a.jos = true;
          }
          if (racire && a.p.y > S.podea + 3) a.v.y -= 800 * dt;
        }
        dm.position.copy(a.p); dm.rotation.copy(a.r); dm.scale.setScalar(a.s); dm.updateMatrix(); aschii.setMatrixAt(i, dm.matrix);
      }
      if (misc || aAcum) aschii.instanceMatrix.needsUpdate = true;
      gram.t += dt;
      if (gram.sale && gram.t > 0.35) { gram.t = 0; refaGramada(); if (!gram.presarat && gram.V > 0) { gram.presarat = true; if (!Object.values(asezate).some(x => x.n)) presaraPeGramada(formaZbor); } }
      // ---- camera
      if (S.cam && S.cam.t < 1) { S.cam.t = Math.min(1, S.cam.t + dt * 2.2); const k = 1 - Math.pow(1 - S.cam.t, 3); camera.position.lerp(S.cam.poz, k * 0.35 + 0.05); ctl.target.lerp(S.cam.tinta, k * 0.35 + 0.05); if (S.cam.t >= 1) { camera.position.copy(S.cam.poz); ctl.target.copy(S.cam.tinta); } }
      if (S.cap) S.cap.visible = S.vedere !== 'piesa';
      if (S.vedere === 'piesa' && (!S.cam || S.cam.t >= 1)) { const c = centruPiesa(), off = camera.position.clone().sub(ctl.target); ctl.target.lerp(c, Math.min(1, dt * 6)); camera.position.copy(ctl.target).add(off); }
      if (S.vedere === 'scula') { const off = camera.position.clone().sub(ctl.target); ctl.target.lerp(varf, Math.min(1, dt * 6)); camera.position.copy(ctl.target).add(off); }
      ctl.update();
      if (S.scutura > 0) { S.scutura -= dt; const k = S.scutura * 14; camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; }
      // flux OP10 → OP20: piesa iese din strung / intră pe axa A a frezei
      if (S.anim) {
        const a = S.anim; if (!a.t0) a.t0 = performance.now(); const u = Math.min(1, (performance.now() - a.t0) / 1000 / a.dur), e = u * u * (3 - 2 * u);
        if (a.fel === 'iese') {
          const q0 = a.p0, q1 = a.p1, c = a.c, w = 1 - e;
          a.m.position.set(w * w * q0.x + 2 * w * e * c.x + e * e * q1.x, w * w * q0.y + 2 * w * e * c.y + e * e * q1.y, w * w * q0.z + 2 * w * e * c.z + e * e * q1.z);
          a.m.rotation.y = a.r0 + e * 0.9; a.m.scale.setScalar(1 - 0.25 * Math.max(0, (u - 0.6) / 0.4));
          if (u >= 1) { a.m.visible = false; S.anim = null; }
        } else if (a.fel === 'intra' && S.bucati) {
          for (const b of S.bucati.values()) b.position.copy(a.off).multiplyScalar(1 - e);
          if (S.rotA) S.rotA.rotation.x = (1 - e) * 1.2;
          if (u >= 1) { for (const b of S.bucati.values()) b.position.set(0, 0, 0); S.anim = null; }
        }
      }
      renderer.render(scene, camera);
    },
    // volumul de șpan din tavă (mm³ afânați), ținut de aplicație între cicluri și sesiuni
    span(V) { V = Math.max(0, +V || 0); if (Math.abs(V - gram.V) > Math.max(1, gram.V * 0.002)) { gram.V = V; gram.sale = true; } },
    golesteSpan() { gram.V = 0; gram.cnt.fill(0); gram.tot = 0; for (const k of Object.keys(asezate)) { asezate[k].n = 0; asezate[k].mesh.count = 0; } gram.presarat = true; refaGramada(); },
    capturaPNG() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    distruge() { goleste(); renderer.dispose(); renderer.domElement.remove(); ctl.dispose(); },
  };
  api.dimensiune();
  return api;
}
