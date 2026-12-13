'use strict';
// Atelier CNC — nucleul: interpretorul de G-code în dialect Okuma OSP (strung 2 axe și centru de frezare cu 4 axe),
// modelele de material (profil de rotație pentru strung, voxeli pentru freză), simulatorul în timp și verificările.
// Fără DOM și fără Three.js: merge și în node (teste). Expune CNC pe window / module.exports.
(function (G) {
const CNC = {};
const RAD = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const r3 = v => Math.round(v * 1000) / 1000;

// ======================================================================== mașini
CNC.MASINI = {
  strung: {
    tip: 'strung', nume: 'Strung CNC 2 axe', dialect: 'Okuma OSP (strung)',
    axe: ['X', 'Z'], cursa: { X: [-5, 420], Z: [-260, 320] }, rapid: { X: 20000, Z: 24000 },
    rpmMax: 4500, putere: 15, schimbScula: 0.8, acasa: { x: 200, z: 150 },
  },
  freza: {
    tip: 'freza', nume: 'Centru de frezare 4 axe', dialect: 'Okuma OSP (freză)',
    axe: ['X', 'Y', 'Z', 'A'], cursa: { X: [-60, 560], Y: [-210, 210], Z: [-160, 300] }, rapid: { X: 36000, Y: 36000, Z: 32000, A: 36000 },
    rpmMax: 12000, putere: 11, schimbScula: 2.4, acasa: { x: 0, y: 0, z: 250, a: 0 },
  },
};

// date de atelier: kc (kN/mm²), vc recomandat (m/min) pentru plăcuțe din carbură; Taylor vc·T^n = C (T în minute) → viața muchiei;
// afanare = de câte ori ocupă șpanul mai mult decât metalul scos (șpan rupt); fRupe = avansul (mm/rot) sub care șpanul nu se mai rupe
// și iese lung, încâlcit (volumul crește ×2.5); forma = cum arată așchia; metal / rug = aspectul suprafeței
CNC.MATERIALE = {
  otel: { nume: 'Oțel C45', kc: 2.4, vc: [120, 260], culoare: '#9aa3ab', aschie: '#7d8a99', densitate: 7.85, afanare: 12, fRupe: 0.15, taylor: [420, 0.25], forma: 'c', metal: 0.75, rug: 0.34 },
  inox: { nume: 'Inox 304', kc: 3.2, vc: [80, 180], culoare: '#b9c0c6', aschie: '#9aa1a8', densitate: 7.9, afanare: 18, fRupe: 0.2, taylor: [300, 0.22], forma: 'spirala', metal: 0.85, rug: 0.24 },
  aluminiu: { nume: 'Aluminiu 6061', kc: 0.8, vc: [250, 900], culoare: '#d4d8dc', aschie: '#e3e6ea', densitate: 2.7, afanare: 25, fRupe: 0.25, taylor: [3000, 0.35], forma: 'spirala', metal: 0.8, rug: 0.3 },
  alama: { nume: 'Alamă', kc: 1.1, vc: [150, 400], culoare: '#c9a649', aschie: '#e0bd5a', densitate: 8.5, afanare: 5, fRupe: 0, taylor: [1200, 0.3], forma: 'ac', metal: 0.9, rug: 0.28 },
  plastic: { nume: 'POM (plastic)', kc: 0.35, vc: [200, 600], culoare: '#ecebe4', aschie: '#ffffff', densitate: 1.41, afanare: 35, fRupe: 0.4, taylor: [6000, 0.4], forma: 'panglica', metal: 0, rug: 0.55 },
};
// rugozitatea teoretică la strunjire: Ra ≈ f² / (32·rε) (f mm/rot, rε raza vârfului) → µm
CNC.rugozitate = (f, rn) => rn > 0 && f > 0 ? f * f / (32 * rn) * 1000 : 0;
// viața muchiei în minute la viteza vc (Taylor); burghiele, tarozii și cuțitele de filetat țin mai puțin
CNC.viataMuchie = (mat, vc, tipScula) => { const t = mat.taylor || [400, 0.25]; const C = t[0] * (/burghiu|tarod|filet/.test(tipScula || '') ? 0.6 : 1); return vc > 1 ? Math.pow(C / vc, 1 / t[1]) : Infinity; };

// scule implicite — strung: x = vârful imaginar (cuadrantul 3), corpul se întinde spre +X și +Z
CNC.SCULE_STRUNG = [
  { n: 1, tip: 'ext', nume: 'Cuțit degroșare CNMG 80°', rn: 0.8, k2: 5, culoare: '#e8b84a' },
  { n: 2, tip: 'ext', nume: 'Cuțit finisare CNMG 80° r0.4', rn: 0.4, k2: 5, culoare: '#f0d488' },
  { n: 3, tip: 'ext', nume: 'Cuțit finisare VNMG 35°', rn: 0.4, k2: 52, culoare: '#d8d8d8' },
  { n: 4, tip: 'ext', nume: 'Cuțit copiere DNMG 55°', rn: 0.4, k2: 32, culoare: '#bfc9d4' },
  { n: 5, tip: 'burghiu', nume: 'Burghiu Ø12', d: 12, culoare: '#c9b27a' },
  { n: 6, tip: 'int', nume: 'Bară de alezat Ø16', rn: 0.4, bara: 16, culoare: '#9fb7c9' },
  { n: 7, tip: 'filet', nume: 'Cuțit filetare 60°', p: 1.5, culoare: '#c7a2d9' },
  { n: 8, tip: 'canel', nume: 'Cuțit canelare 2 mm', w: 2, culoare: '#e6a07e' },
  { n: 9, tip: 'canel', nume: 'Cuțit retezare 3 mm', w: 3, culoare: '#e08a6a' },
  { n: 10, tip: 'burghiu', nume: 'Burghiu cu plăcuțe (U-drill) Ø20', d: 20, culoare: '#b8a05e' },
  { n: 11, tip: 'int', nume: 'Bară de alezat Ø10', rn: 0.2, bara: 10, culoare: '#a9c2d4' },
  { n: 12, tip: 'ext', nume: 'Cuțit rotund RCMT R5', rn: 5, k2: 80, culoare: '#d4c08a' },
];
// freză: D diametru, Lc lungime tăietoare, L lungime de la nasul axului, z dinți
// torica: rc raza colțului; gravare: unghi (°) și varf (lățimea vârfului, mm)
CNC.SCULE_FREZA = [
  { n: 1, tip: 'plat', nume: 'Freză frontală Ø50', D: 50, Lc: 8, L: 70, z: 5, culoare: '#d9d9d9' },
  { n: 2, tip: 'plat', nume: 'Freză cilindro-frontală Ø10', D: 10, Lc: 25, L: 75, z: 4, culoare: '#e8b84a' },
  { n: 3, tip: 'tesire', nume: 'Burghiu de centrare 90° Ø10', D: 10, Lc: 6, L: 80, z: 2, culoare: '#cfcfcf' },
  { n: 4, tip: 'burghiu', nume: 'Burghiu Ø8.5', D: 8.5, Lc: 45, L: 110, z: 2, culoare: '#c9b27a' },
  { n: 5, tip: 'tarod', nume: 'Tarod M10×1.5', D: 10, Lc: 25, L: 100, z: 3, pas: 1.5, culoare: '#9fb7c9' },
  { n: 6, tip: 'sferic', nume: 'Freză sferică Ø6', D: 6, Lc: 18, L: 70, z: 2, culoare: '#c7a2d9' },
  { n: 7, tip: 'sferic', nume: 'Freză sferică Ø3', D: 3, Lc: 9, L: 60, z: 2, culoare: '#d9b8e6' },
  { n: 8, tip: 'torica', nume: 'Freză torică Ø12 R1', D: 12, rc: 1, Lc: 24, L: 80, z: 4, culoare: '#a8d0b0' },
  { n: 9, tip: 'plat', nume: 'Freză cilindro-frontală Ø6', D: 6, Lc: 15, L: 65, z: 3, culoare: '#f0cf7a' },
  { n: 10, tip: 'gravare', nume: 'Freză gravare V 60° vârf 0.1', D: 6, unghi: 60, varf: 0.1, Lc: 6, L: 60, z: 1, culoare: '#e0e0a0' },
  { n: 11, tip: 'tesire', nume: 'Freză teșire 90° Ø12', D: 12, Lc: 6, L: 70, z: 3, culoare: '#d6d6d6' },
  { n: 12, tip: 'burghiu', nume: 'Burghiu Ø5', D: 5, Lc: 30, L: 85, z: 2, culoare: '#d1bb84' },
  { n: 13, tip: 'alezor', nume: 'Alezor Ø8 H7', D: 8, Lc: 30, L: 95, z: 6, culoare: '#b0c4d8' },
  { n: 14, tip: 'tarod', nume: 'Tarod M6×1', D: 6, Lc: 15, L: 80, z: 3, pas: 1, culoare: '#a9c0d6' },
  { n: 15, tip: 'torica', nume: 'Freză high-feed Ø25 R2', D: 25, rc: 2, Lc: 6, L: 75, z: 4, culoare: '#8fc0a0' },
  { n: 16, tip: 'sferic', nume: 'Freză sferică Ø10', D: 10, Lc: 25, L: 80, z: 2, culoare: '#b898cc' },
];

// ======================================================================== expresii (VC1, #100, SIN[..] ...)
const FUNC = {
  SIN: x => Math.sin(x * RAD), COS: x => Math.cos(x * RAD), TAN: x => Math.tan(x * RAD),
  ATAN: x => Math.atan(x) / RAD, ASIN: x => Math.asin(x) / RAD, ACOS: x => Math.acos(x) / RAD,
  SQRT: Math.sqrt, ABS: Math.abs, ROUND: Math.round, FIX: Math.trunc, FUP: x => x < 0 ? Math.floor(x) : Math.ceil(x),
};
const CMP = { EQ: (a, b) => Math.abs(a - b) < 1e-9, NE: (a, b) => Math.abs(a - b) >= 1e-9, GT: (a, b) => a > b, GE: (a, b) => a >= b, LT: (a, b) => a < b, LE: (a, b) => a <= b };
function lex(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (/[0-9.]/.test(c)) { const m = /^\d*\.?\d*(E[-+]?\d+)?/.exec(s.slice(i)); t.push({ k: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if (c === '#') { const m = /^#(\d+)/.exec(s.slice(i)); if (!m) throw new Error('variabilă # greșită'); t.push({ k: 'v', v: '#' + m[1] }); i += m[0].length; continue; }
    if (/[A-Z]/.test(c)) { const m = /^[A-Z][A-Z0-9]*/.exec(s.slice(i)); t.push({ k: 'w', v: m[0] }); i += m[0].length; continue; }
    if ('+-*/[]()'.includes(c)) { t.push({ k: c }); i++; continue; }
    throw new Error('caracter neașteptat „' + c + '” în expresie');
  }
  return t;
}
function evalExpr(src, vars) {
  const t = lex(String(src).toUpperCase()); let p = 0;
  const peek = () => t[p], eat = k => { if (t[p] && t[p].k === k) { p++; return true; } return false; };
  function prim() {
    const x = t[p++]; if (!x) throw new Error('expresie incompletă');
    if (x.k === 'n') return x.v;
    if (x.k === '-') return -prim();
    if (x.k === '+') return prim();
    if (x.k === '[' || x.k === '(') { const v = cmp(); if (!eat(']') && !eat(')')) throw new Error('lipsește „]”'); return v; }
    if (x.k === 'v') return vars[x.v] || 0;
    if (x.k === 'w') {
      if (FUNC[x.v]) { if (!(eat('[') || eat('('))) throw new Error(x.v + ' are nevoie de [ ]'); const v = cmp(); if (!eat(']') && !eat(')')) throw new Error('lipsește „]”'); return FUNC[x.v](v); }
      if (/^V/.test(x.v)) return vars[x.v] || 0;
      throw new Error('nume necunoscut „' + x.v + '”');
    }
    throw new Error('expresie greșită');
  }
  function mul() {
    let v = prim();
    for (;;) {
      if (eat('*')) v *= prim(); else if (eat('/')) { const d = prim(); if (d === 0) throw new Error('împărțire la zero'); v /= d; }
      else if (peek() && peek().k === 'w' && peek().v === 'MOD') { p++; const d = prim(); v = v % d; }
      else return v;
    }
  }
  function add() { let v = mul(); for (;;) { if (eat('+')) v += mul(); else if (eat('-')) v -= mul(); else return v; } }
  function cmp() {
    let v = add();
    for (;;) {
      const x = peek(); if (!x || x.k !== 'w') return v;
      if (CMP[x.v]) { p++; v = CMP[x.v](v, add()) ? 1 : 0; }
      else if (x.v === 'AND') { p++; v = (v && add()) ? 1 : 0; }
      else if (x.v === 'OR') { p++; v = (v || add()) ? 1 : 0; }
      else return v;
    }
  }
  const v = cmp();
  if (p < t.length) throw new Error('rest neînțeles în expresie');
  if (!isFinite(v)) throw new Error('rezultat nevalid');
  return v;
}
CNC.evalExpr = evalExpr;

// ======================================================================== parsare
// fiecare linie → bloc { ln, text, com, del, eticheta, o, cuv:[{a, v|e}], atr:{var,e}, cmd }
function parseLinie(raw, ln) {
  const b = { ln, text: raw, cuv: [] };
  let s = raw.replace(/\r/g, '');
  const com = []; s = s.replace(/\(([^)]*)\)?/g, (_, c) => { com.push(c.trim()); return ' '; });
  const sc = s.indexOf(';'); if (sc >= 0) { com.push(s.slice(sc + 1).trim()); s = s.slice(0, sc); }
  if (com.length) b.com = com.join(' · ');
  s = s.trim().toUpperCase();
  if (s === '%' || !s || /^\$[^\s]*%?$/.test(s)) { b.gol = true; if (s[0] === '$') b.fisier = s; return b; }
  if (s[0] === '/') { b.del = true; s = s.slice(1).trim(); }
  let m = /^O([A-Z0-9]+)\s*/.exec(s);
  if (m) { b.o = 'O' + m[1]; s = s.slice(m[0].length); }
  m = /^N\d/.test(s) ? /^N(\d+)\s*/.exec(s) : /^N([A-Z][A-Z0-9]*)(?:\s+|$)/.exec(s);
  if (m) { b.eticheta = 'N' + m[1]; s = s.slice(m[0].length).trim(); }
  if (!s) { if (!b.o && !b.eticheta) b.gol = true; return b; }
  if ((m = /^IF\s*\[(.*)\]\s*(?:GOTO\s*)?N([A-Z0-9]+)\s*$/.exec(s))) { b.cmd = { tip: 'if', e: m[1], spre: 'N' + m[2] }; return b; }
  if ((m = /^GOTO\s*N([A-Z0-9]+)\s*$/.exec(s))) { b.cmd = { tip: 'goto', spre: 'N' + m[1] }; return b; }
  if ((m = /^CALL\s*O([A-Z0-9]+)(?:\s*Q\s*=?\s*([0-9.]+|\[[^\]]*\]))?\s*$/.exec(s))) { b.cmd = { tip: 'call', o: 'O' + m[1], q: m[2] || '1' }; return b; }
  if (/^RTS\s*$/.test(s)) { b.cmd = { tip: 'rts' }; return b; }
  if ((m = /^(VC\d+|#\d+)\s*=\s*(.+)$/.exec(s))) { b.atr = { v: m[1], e: m[2].trim() }; return b; }
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (!/[A-Z]/.test(c)) throw new Error('caracter neașteptat „' + c + '”');
    i++;
    if (c === 'N') { const mm = /^[A-Z0-9]+/.exec(s.slice(i)); if (!mm) throw new Error('N fără nume'); b.cuv.push({ a: 'N', s: 'N' + mm[0] }); i += mm[0].length; continue; }
    if (s[i] === '=') {
      i++; let d = 0, j = i;
      while (j < s.length && !(d === 0 && /\s/.test(s[j]))) { if (s[j] === '[') d++; if (s[j] === ']') d--; j++; }
      b.cuv.push({ a: c, e: s.slice(i, j) }); i = j; continue;
    }
    if (s[i] === '[') {
      let d = 0, j = i;
      do { if (s[j] === '[') d++; if (s[j] === ']') d--; j++; } while (j < s.length && d > 0);
      b.cuv.push({ a: c, e: s.slice(i, j) }); i = j; continue;
    }
    const mm = /^\s*([-+]?(?:\d+\.?\d*|\.\d+))/.exec(s.slice(i));
    if (!mm) throw new Error('adresa ' + c + ' nu are valoare');
    b.cuv.push({ a: c, v: parseFloat(mm[1]), txt: mm[1] }); i += mm[0].length;
  }
  return b;
}
CNC.parse = function (text) {
  const linii = String(text || '').split('\n');
  const blocuri = [], erori = [], etichete = {}, subprog = {}; let cod = false;
  linii.forEach((l, k) => {
    let b;
    try { b = parseLinie(l, k + 1); } catch (e) { b = { ln: k + 1, text: l, gol: true, eroare: e.message }; erori.push({ ln: k + 1, msg: e.message }); }
    const idx = blocuri.length; blocuri.push(b);
    if (b.eticheta && !(b.eticheta in etichete)) etichete[b.eticheta] = idx;
    if (b.o && cod) subprog[b.o] = idx; else if (b.o) b.principal = true;
    if (!b.gol && !b.o) cod = true;
    else if (b.o && (b.cuv.length || b.cmd || b.atr)) cod = true;
  });
  return { blocuri, erori, etichete, subprog };
};

// ======================================================================== geometrie arc
// u,v = coordonatele în plan; cw = G02. Întoarce puncte intermediare (fără start), sau aruncă eroare.
function arcPuncte(s, e, cw, raza, ci, cj) {
  let cx, cy, r;
  if (raza != null) {
    const dx = e[0] - s[0], dy = e[1] - s[1], d = Math.hypot(dx, dy);
    r = Math.abs(raza);
    if (d < 1e-9) throw new Error('arc cu rază dar fără deplasare');
    if (r < d / 2 - 1e-3) throw new Error('raza arcului (' + r + ') e prea mică pentru distanța ' + r3(d));
    const hh = Math.sqrt(Math.max(0, r * r - d * d / 4));
    const mx = (s[0] + e[0]) / 2, my = (s[1] + e[1]) / 2;
    let sg = cw ? -1 : 1; if (raza < 0) sg = -sg;
    cx = mx - sg * hh * dy / d; cy = my + sg * hh * dx / d;
  } else {
    cx = s[0] + (ci || 0); cy = s[1] + (cj || 0); r = Math.hypot(s[0] - cx, s[1] - cy);
    const r2 = Math.hypot(e[0] - cx, e[1] - cy);
    if (Math.abs(r - r2) > Math.max(0.02, r * 0.002)) throw new Error('centrul arcului nu e la aceeași distanță de capete (' + r3(r) + ' / ' + r3(r2) + ')');
  }
  const a0 = Math.atan2(s[1] - cy, s[0] - cx); let a1 = Math.atan2(e[1] - cy, e[0] - cx);
  let sw = a1 - a0;
  if (cw) { while (sw >= -1e-9) sw -= 2 * Math.PI; } else { while (sw <= 1e-9) sw += 2 * Math.PI; }
  if (Math.hypot(e[0] - s[0], e[1] - s[1]) < 1e-6 && raza == null) sw = cw ? -2 * Math.PI : 2 * Math.PI;
  else if (Math.abs(Math.abs(sw) - 2 * Math.PI) < 1e-6) sw = 0;
  if (r > 1e5) throw new Error('raza arcului e prea mare');
  const n = Math.min(1500, Math.max(2, Math.ceil(Math.abs(sw) / (3 * RAD)), Math.ceil(Math.abs(sw) * r / 0.6)));
  const pts = [];
  for (let k = 1; k <= n; k++) { const a = a0 + sw * k / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  pts[pts.length - 1] = [e[0], e[1]];
  return { pts, r, lung: Math.abs(sw) * r };
}

// ======================================================================== interpretor
// Rezultat: { ev:[...], mesaje:[{niv, ln, msg}], scule:Set, final }
// ev: { t:'mutare', tip:'rapid'|'lucru'|'filet', ln, a:{x,z|x,y,z,a}, b:{...}, pts?:[poz...], f (mm/min sau null), fr (mm/rot) , h }
//     { t:'scula', n, ln, dur } { t:'ax', dir, s, css, ln } { t:'racire', on, ln } { t:'pauza', s, ln } { t:'stop', opt, ln } { t:'sfarsit', ln }
CNC.interpreteaza = function (text, tipMasina, opt = {}) {
  const M = CNC.MASINI[tipMasina]; const strung = tipMasina === 'strung';
  const P = CNC.parse(text);
  const mesaje = P.erori.map(e => ({ niv: 'eroare', ln: e.ln, msg: 'Sintaxă: ' + e.msg }));
  const ev = [], scule = new Set();
  const msg = (niv, ln, m) => { if (mesaje.length < 400 && !mesaje.some(x => x.ln === ln && x.msg === m)) mesaje.push({ niv, ln, msg: m }); };
  const vars = Object.assign({}, opt.vars || {});
  const st = {
    poz: strung ? { x: M.acasa.x, z: M.acasa.z } : { x: M.acasa.x, y: M.acasa.y, z: M.acasa.z, a: 0 },
    mod: 0, abs: true, plan: 17, avansRot: strung, css: false, comp: 40, ciclu: null, retur: 98,
    f: 0, s: 0, smax: 0, ax: 0, racire: false, scula: 0, sculaUrm: 0, h: 0, h0: false, lucru: 1, vc: 0, initZ: null,
    fSetat: false, sSetat: false,
  };
  if (opt.start) st.poz = Object.assign({}, st.poz, opt.start);
  if (opt.scula) { st.scula = opt.scula; ev.push({ t: 'scula', n: opt.scula, ln: 0, dur: 0 }); if (opt.h0) { st.h0 = true; st.h = opt.h || opt.scula; } }
  if (opt.ax) { st.ax = opt.ax.dir; st.s = opt.ax.s; st.css = opt.ax.css; st.smax = opt.ax.smax; }
  const BL = P.blocuri;
  // blocurile de definire a profilului (G81/G82 … G80) la strung nu se execută în fluxul normal
  const profilStart = new Set();
  if (strung) BL.forEach((b, k) => { if (b.cuv && b.cuv.some(c => c.a === 'G' && (c.v === 81 || c.v === 82))) profilStart.add(k); });
  const val = (b, c) => c.e != null ? evalExpr(c.e, vars) : c.v;
  const coada = s => { const o = {}; for (const k in s) o[k] = s[k]; return o; };

  const adaugaMutare = (tip, tinta, ln, pts) => {
    const a = coada(st.poz);
    const f = tip === 'rapid' ? null : st.f;
    const e = { t: 'mutare', tip, ln, a, b: coada(tinta), f, avansRot: st.avansRot, h: st.h, h0: st.h0 };
    if (pts && pts.length > 1) e.pts = pts;
    if (tip !== 'rapid') {
      if (!st.ax) msg('avert', ln, 'Avans de lucru cu axul principal oprit (lipsește M03/M04) — dacă scula atinge piesa, se rupe.');
      if (!st.f) msg('eroare', ln, 'Avans F lipsă sau zero la mișcare de lucru.');
    }
    ev.push(e); st.poz = coada(tinta);
  };
  const tintaDin = (vals) => {
    const t = coada(st.poz);
    for (const ax of (strung ? ['X', 'Z'] : ['X', 'Y', 'Z', 'A'])) {
      if (vals[ax] == null) continue;
      const k = ax.toLowerCase();
      t[k] = st.abs ? vals[ax] : t[k] + vals[ax];
    }
    return t;
  };
  // arc în planul activ → listă de poziții complete
  const arc = (cw, tinta, vals, ln) => {
    let ax1, ax2, ax3, ci, cj;
    if (strung) { ax1 = 'z'; ax2 = 'x'; ax3 = null; ci = vals.K; cj = vals.I; }
    else if (st.plan === 17) { ax1 = 'x'; ax2 = 'y'; ax3 = 'z'; ci = vals.I; cj = vals.J; }
    else if (st.plan === 18) { ax1 = 'z'; ax2 = 'x'; ax3 = 'y'; ci = vals.K; cj = vals.I; }
    else { ax1 = 'y'; ax2 = 'z'; ax3 = 'x'; ci = vals.J; cj = vals.K; }
    const sc = strung ? (k, v) => k === 'x' ? v / 2 : v : (k, v) => v; // la strung X e diametru
    const s = [sc(ax1, st.poz[ax1]), sc(ax2, st.poz[ax2])], e = [sc(ax1, tinta[ax1]), sc(ax2, tinta[ax2])];
    const raza = vals.R != null ? vals.R : vals.L != null ? vals.L : null;
    if (raza == null && ci == null && cj == null) throw new Error('arc fără rază (R/L) și fără centru (I/J/K)');
    const r = arcPuncte(s, e, cw, raza, ci, cj);
    const n = r.pts.length;
    const pts = [coada(st.poz)];
    r.pts.forEach((q, k) => {
      const p = coada(tinta);
      p[ax1] = strung && ax1 === 'x' ? q[0] * 2 : q[0];
      p[ax2] = strung && ax2 === 'x' ? q[1] * 2 : q[1];
      if (ax3) p[ax3] = st.poz[ax3] + (tinta[ax3] - st.poz[ax3]) * (k + 1) / n;
      if (!strung) p.a = st.poz.a + (tinta.a - st.poz.a) * (k + 1) / n;
      pts.push(p);
    });
    adaugaMutare('lucru', tinta, ln, pts);
  };

  // ------ profil Okuma LAP (G81 … G80): puncte (raza, z) pornind de la poziția curentă
  const citesteProfil = (et, ln) => {
    const k0 = P.etichete[et];
    if (k0 == null) throw new Error('profilul ' + et + ' nu există');
    const b0 = BL[k0];
    if (!b0.cuv.some(c => c.a === 'G' && (c.v === 81 || c.v === 82))) throw new Error('blocul ' + et + ' trebuie să înceapă cu G81');
    const pts = [], blocuri = [];
    let pz = { x: st.poz.x, z: st.poz.z }, mod = st.mod === 0 || st.mod === 1 ? st.mod : 1, k = k0, fin = null;
    for (; k < BL.length; k++) {
      const b = BL[k]; if (b.gol || b.eroare) continue;
      const v = {}; let gs = [];
      for (const c of b.cuv) { if (c.a === 'G') gs.push(c.v); else if (c.a !== 'N') v[c.a] = val(b, c); }
      if (gs.includes(80) && k > k0) { fin = k; break; }
      for (const g of gs) if (g >= 0 && g <= 3) mod = g;
      if (v.X == null && v.Z == null) continue;
      const t = { x: v.X != null ? v.X : pz.x, z: v.Z != null ? v.Z : pz.z };
      if (mod === 2 || mod === 3) {
        const r = arcPuncte([pz.z, pz.x / 2], [t.z, t.x / 2], mod === 2, v.R != null ? v.R : v.L != null ? v.L : null, v.K, v.I);
        const ptsArc = r.pts.map(q => ({ r: q[1], z: q[0] }));
        pts.push(...ptsArc);
        blocuri.push({ ln: b.ln, tip: 'lucru', pts: [{ x: pz.x, z: pz.z }, ...r.pts.map(q => ({ x: q[1] * 2, z: q[0] }))], b: t, f: v.F });
      } else {
        pts.push({ r: t.x / 2, z: t.z });
        blocuri.push({ ln: b.ln, tip: mod === 0 ? 'rapid' : 'lucru', b: t, f: v.F });
      }
      pz = t;
    }
    if (fin == null) throw new Error('profilul ' + et + ' nu se termină cu G80');
    if (pts.length < 2) throw new Error('profilul ' + et + ' are prea puține puncte');
    return { pts, blocuri, fin, ln: b0.ln };
  };
  // degroșare longitudinală G85: treceri paralele cu Z, apoi o trecere pe contur cu adaosul lăsat
  const ciclu85 = (vals, ln) => {
    const pr = citesteProfil(vals.N, ln);
    const D = vals.D, U = vals.U || 0, W = vals.W || 0;
    if (!(D > 0)) throw new Error('G85 are nevoie de D (adâncimea de așchiere pe trecere, pe rază)');
    if (D < 0.05) throw new Error('G85: D=' + D + ' e prea mic (adâncimea pe trecere, în mm pe rază)');
    if (vals.F) { st.f = vals.F; st.fSetat = true; }
    const s0 = coada(st.poz), rs = s0.x / 2, zs = s0.z;
    const ext = pr.pts[0].r < rs; // profil exterior dacă începe sub poziția de start
    const C = pr.pts.map(p => ({ r: p.r + (ext ? U / 2 : -U / 2), z: p.z + W }));
    const rmin = Math.min(...C.map(p => p.r)), rmax = Math.max(...C.map(p => p.r));
    const zCross = r => {
      for (let i = 0; i < C.length - 1; i++) {
        const a = C[i], b = C[i + 1];
        const trece = ext ? (b.r >= r - 1e-9 && a.r < r) : (b.r <= r + 1e-9 && a.r > r);
        if (trece) { const t = (r - a.r) / ((b.r - a.r) || 1e-9); return a.z + (b.z - a.z) * clamp(t, 0, 1); }
        if (ext ? a.r >= r : a.r <= r) return a.z;
      }
      return C[C.length - 1].z;
    };
    const niv = [];
    if (ext) { for (let r = rs - D; r > rmin + 1e-6; r -= D) niv.push(r); }
    else { for (let r = rs + D; r < rmax - 1e-6; r += D) niv.push(r); }
    const sg = ext ? 1 : -1;
    for (const r of niv) {
      const ze = zCross(r);
      if (ze >= zs - 0.01) continue;
      adaugaMutare('rapid', { x: 2 * r, z: zs }, ln);
      adaugaMutare('lucru', { x: 2 * r, z: ze }, ln);
      adaugaMutare('lucru', { x: 2 * (r + sg * 0.5), z: ze + 0.5 }, ln);
      adaugaMutare('rapid', { x: 2 * (r + sg * 0.5), z: zs }, ln);
    }
    // trecere de semifinisare pe contur (curăță treptele și buzunarele)
    adaugaMutare('rapid', { x: 2 * C[0].r, z: zs }, ln);
    const pts = [coada(st.poz)];
    for (const p of C) pts.push({ x: 2 * p.r, z: p.z });
    const capat = pts[pts.length - 1];
    adaugaMutare('lucru', capat, ln, pts);
    adaugaMutare('rapid', { x: s0.x, z: capat.z }, ln);
    adaugaMutare('rapid', s0, ln);
    if (pts.some((p, i) => i > 1 && ext && p.x < pts[i - 1].x - 0.01)) msg('avert', ln, 'Profilul are o adâncitură (buzunar): în simulator e curățată de o singură trecere pe contur.');
    return pr;
  };
  const ciclu87 = (vals, ln) => {
    const pr = citesteProfil(vals.N, ln);
    if (vals.F) { st.f = vals.F; st.fSetat = true; }
    const s0 = coada(st.poz);
    for (const b of pr.blocuri) {
      if (b.f) { st.f = b.f; st.fSetat = true; }
      if (b.pts) adaugaMutare('lucru', b.b, b.ln, b.pts);
      else adaugaMutare(b.tip, b.b, b.ln);
    }
    adaugaMutare('rapid', { x: s0.x, z: st.poz.z }, ln);
    adaugaMutare('rapid', s0, ln);
    return pr;
  };
  // filetare compusă Okuma G71: X diametrul la fund, Z capătul, H înălțimea filetului, D prima adâncime, F pasul
  const ciclu71 = (vals, ln) => {
    const F = vals.F; if (!(F > 0)) throw new Error('G71 (filetare) are nevoie de F = pasul filetului');
    if (F < 0.2 || F > 12) throw new Error('G71: pasul F' + F + ' nu e realist pentru filetare');
    if (vals.X == null || vals.Z == null) throw new Error('G71 are nevoie de X (diametrul la fundul filetului) și Z (capătul)');
    const s0 = coada(st.poz), H = vals.H || 0.6134 * F, D = vals.D || Math.min(0.35, H / 3);
    const ext = s0.x > vals.X, cresta = ext ? vals.X + 2 * H : vals.X - 2 * H;
    const adanc = []; for (let k = 1; ; k++) { const d = D * Math.sqrt(k); if (d >= H - 1e-6) break; adanc.push(d); if (k > 60) break; }
    adanc.push(H, H);
    const fv = st.f; st.f = F;
    for (const d of adanc) {
      const x = ext ? cresta - 2 * d : cresta + 2 * d;
      adaugaMutare('rapid', { x, z: s0.z }, ln);
      const zf = vals.Z, xf = x + (vals.I ? 2 * vals.I : 0);
      const e0 = ev.length; adaugaMutare('filet', { x: xf, z: zf }, ln); ev[e0].fr = F; ev[e0].avansRot = true;
      const e1 = ev.length; adaugaMutare('filet', { x: s0.x, z: zf }, ln); ev[e1].fr = F; ev[e1].avansRot = true; ev[e1].iesire = true;
      adaugaMutare('rapid', s0, ln);
    }
    st.f = fv;
  };
  // găurire în trepte pe axă la strung (G74 Z D/K F)
  const ciclu74 = (vals, ln) => {
    if (vals.Z == null) throw new Error('G74 are nevoie de Z (adâncimea găurii)');
    if (vals.F) { st.f = vals.F; st.fSetat = true; }
    const s0 = coada(st.poz), q = Math.max(0.2, Math.abs(vals.K || vals.D || 1e9));
    let z = s0.z;
    while (z > vals.Z + 1e-6) {
      const zn = Math.max(vals.Z, z - q);
      if (z < s0.z) adaugaMutare('rapid', { x: s0.x, z: z + 0.5 }, ln);
      adaugaMutare('lucru', { x: s0.x, z: zn }, ln);
      adaugaMutare('rapid', s0, ln);
      z = zn;
    }
  };
  // cicluri fixe la freză (G73 G74 G76 G81–G89)
  const cicluFreza = (g, vals, ln, tintaXY) => {
    const c = st.ciclu;
    if (vals.Z != null) c.Z = st.abs ? vals.Z : c.Z; if (vals.R != null) c.R = vals.R; if (vals.Q != null) c.Q = vals.Q; if (vals.P != null) c.P = vals.P;
    if (c.Z == null || c.R == null) throw new Error('ciclul G' + g + ' are nevoie de Z (fundul găurii) și R (planul de apropiere)');
    if (c.R < c.Z) throw new Error('planul R (' + c.R + ') e sub fundul găurii Z (' + c.Z + ')');
    const z0 = st.initZ != null ? st.initZ : st.poz.z;
    adaugaMutare('rapid', { ...st.poz, x: tintaXY.x, y: tintaXY.y, a: tintaXY.a }, ln);
    if (st.poz.z !== c.R) adaugaMutare('rapid', { ...st.poz, z: c.R }, ln);
    const jos = z => adaugaMutare('lucru', { ...st.poz, z }, ln), sus = z => adaugaMutare('rapid', { ...st.poz, z }, ln);
    if (g === 83 || g === 73) {
      const q = Math.max(0.2, c.Q > 0 ? c.Q : (c.R - c.Z)); let z = c.R;
      while (z > c.Z + 1e-6) {
        const zn = Math.max(c.Z, z - q);
        if (z < c.R && g === 83) adaugaMutare('rapid', { ...st.poz, z: z + 0.5 }, ln);
        jos(zn); z = zn;
        if (z > c.Z + 1e-6) { if (g === 83) sus(c.R); else sus(z + 0.5); }
      }
    } else jos(c.Z);
    if (c.P && (g === 82 || g === 89 || g === 84)) ev.push({ t: 'pauza', s: c.P > 50 ? c.P / 1000 : c.P, ln });
    const ret = st.retur === 98 ? Math.max(z0, c.R) : c.R;
    if (g === 84 || g === 74 || g === 85 || g === 89) adaugaMutare('lucru', { ...st.poz, z: c.R }, ln);
    if (st.poz.z < ret) sus(ret);
    if (g === 84 && st.s && st.f) {
      const sc = CNC.sculaDupaNr('freza', st.scula, opt.scule);
      const pas = st.f / st.s;
      if (sc && sc.pas && Math.abs(pas - sc.pas) > 0.01) msg('avert', ln, 'Tarodare: F/S = ' + r3(pas) + ' mm/rot, dar pasul tarodului e ' + sc.pas + ' (F trebuie să fie ' + r3(sc.pas * st.s) + ').');
    }
  };

  // ------ bucla principală
  let pc = 0; const stiva = []; let pasi = 0, terminat = false, sfLn = null;
  const sari = (et, ln) => { const k = P.etichete[et]; if (k == null) throw new Error('eticheta ' + et + ' nu există'); return k; };
  while (pc < BL.length && !terminat) {
    if (++pasi > 300000) { msg('eroare', BL[pc].ln, 'Programul pare să nu se termine (buclă infinită?) — oprit după 300 000 de blocuri.'); break; }
    const b = BL[pc]; const ln = b.ln; let urm = pc + 1;
    try {
      if (b.o && !b.principal && !stiva.length) { msg('avert', ln, 'Programul principal nu se termină cu M02/M30 înainte de subprogramul ' + b.o + '.'); break; }
      if (b.gol || (b.del && opt.stergereBloc !== false)) { pc = urm; continue; }
      if (strung && profilStart.has(pc)) { // sare peste definirea profilului
        let k = pc + 1; while (k < BL.length && !(BL[k].cuv && BL[k].cuv.some(c => c.a === 'G' && c.v === 80))) k++;
        pc = k + 1; continue;
      }
      if (b.atr) { vars[b.atr.v] = evalExpr(b.atr.e, vars); pc = urm; continue; }
      if (b.cmd) {
        const c = b.cmd;
        if (c.tip === 'goto') urm = sari(c.spre, ln);
        else if (c.tip === 'if') { if (evalExpr(c.e, vars)) urm = sari(c.spre, ln); }
        else if (c.tip === 'call') {
          const k = P.subprog[c.o]; if (k == null) throw new Error('subprogramul ' + c.o + ' nu e în fișier');
          const q = Math.max(1, Math.round(evalExpr(c.q.replace(/^\[|\]$/g, ''), vars)));
          if (stiva.length > 8) throw new Error('prea multe apeluri imbricate');
          stiva.push({ ret: urm, rest: q - 1, start: k + 1 }); urm = k + 1;
        } else if (c.tip === 'rts') {
          const f = stiva[stiva.length - 1]; if (!f) throw new Error('RTS fără CALL');
          if (f.rest > 0) { f.rest--; urm = f.start; } else { stiva.pop(); urm = f.ret; }
        }
        pc = urm; continue;
      }
      if (b.o && !b.principal) { pc = urm; continue; }
      // valori
      const vals = {}; const gs = [], ms = [];
      for (const c of b.cuv) {
        if (c.a === 'G') gs.push(val(b, c)); else if (c.a === 'M') ms.push(val(b, c));
        else if (c.a === 'N') vals.N = c.s;
        else vals[c.a] = val(b, c);
      }
      let mot = null;
      for (const g of gs) {
        if ([0, 1, 2, 3].includes(g)) { mot = g; st.mod = g; if (!strung) st.ciclu = null; }
        else if (g === 33) mot = 33;
        else if (g === 4) mot = 4;
        else if (g === 17 || g === 18 || g === 19) st.plan = g;
        else if (g === 20) msg('avert', ln, 'G20 (inch): simulatorul lucrează în mm.');
        else if (g === 21) { /* mm */ }
        else if (g === 40 || g === 41 || g === 42) { st.comp = g; if (g !== 40) msg('info', ln, 'Compensarea G' + g + ' nu e simulată exact: se urmărește traseul programat.'); }
        else if (g === 90) st.abs = true; else if (g === 91) st.abs = false;
        else if (g === 94) st.avansRot = false; else if (g === 95) st.avansRot = true;
        else if (g === 96) { if (!strung) throw new Error('G96 (viteză constantă) e doar la strung'); st.css = true; }
        else if (g === 97) st.css = false;
        else if (g === 50) { if (vals.S != null) { st.smax = vals.S; vals._sFolosit = true; } if (vals.X != null || vals.Z != null) msg('avert', ln, 'G50 X/Z (decalare de coordonate) e ignorat; folosește originea piesei.'); }
        else if (g === 13 || g === 14) { /* turela sus/jos */ }
        else if (g === 15) { st.lucru = vals.H || 1; vals._h = true; }
        else if (g >= 54 && g <= 59 && g !== 56) st.lucru = g - 53;
        else if (g === 56 || g === 43) { st.h = vals.H != null ? vals.H : st.scula; st.h0 = true; vals._h = true; if (strung) msg('avert', ln, 'G56 e pentru freză.'); }
        else if (g === 49) { st.h = 0; st.h0 = false; }
        else if (g === 98 || g === 99) st.retur = g;
        else if (g === 80) { if (!strung) st.ciclu = null; }
        else if (strung && (g === 85 || g === 87 || g === 71 || g === 74 || g === 81 || g === 82)) mot = g;
        else if (strung && (g === 86 || g === 88 || g === 72 || g === 73 || g === 75 || g === 76)) throw new Error('ciclul G' + g + ' nu e încă în simulator (sunt: G85, G87, G71, G74)');
        else if (!strung && [73, 74, 76, 81, 82, 83, 84, 85, 86, 87, 88, 89].includes(g)) { st.ciclu = { g, Z: null, R: null, Q: 0, P: 0 }; st.initZ = st.poz.z; mot = 'ciclu'; }
        else if (g === 28 || g === 30) mot = 28;
        else throw new Error('G' + g + ' nu e cunoscut de simulator');
      }
      if (vals.F != null && mot !== 71 && mot !== 4) { st.f = vals.F; st.fSetat = true; }
      if (vals.S != null && !vals._sFolosit) {
        st.s = vals.S; st.sSetat = true;
        if (st.ax) ev.push({ t: 'ax', dir: st.ax, s: st.s, css: st.css, smax: st.smax, ln });
      }
      // M înainte de mișcare
      for (const m of ms) {
        if (m === 3 || m === 4) {
          if (!st.s) msg('eroare', ln, 'M0' + m + ' fără turație S.');
          st.ax = m === 3 ? 1 : -1; ev.push({ t: 'ax', dir: st.ax, s: st.s, css: st.css, smax: st.smax, ln });
          if (strung && st.css && !st.smax) msg('avert', ln, 'G96 fără limită de turație G50 S… — la diametre mici axul poate ajunge la maxim.');
        } else if (m === 8) { st.racire = true; ev.push({ t: 'racire', on: true, ln }); }
        else if (m === 6) {
          if (strung) msg('info', ln, 'La strung, scula se schimbă direct cu T (ex. T0101); M06 e ignorat.');
          else {
            const n = vals.T != null ? vals.T : st.sculaUrm;
            if (!n) throw new Error('M06 fără sculă selectată (T…)');
            if (st.ax) { ev.push({ t: 'ax', dir: 0, s: 0, ln }); st.ax = 0; }
            st.scula = n; scule.add(n); st.h0 = false; st.h = 0;
            ev.push({ t: 'scula', n, ln, dur: M.schimbScula });
            if (!CNC.sculaDupaNr('freza', n, opt.scule)) msg('eroare', ln, 'Scula T' + n + ' nu există în magazie.');
          }
        }
      }
      if (vals.T != null) {
        if (strung) {
          const ts = String(b.cuv.find(c => c.a === 'T').txt || Math.round(vals.T)).replace(/\D/g, '').padStart(4, '0');
          const n = ts.length >= 6 ? parseInt(ts.slice(2, 4), 10) : parseInt(ts.slice(-2), 10), cor = parseInt(ts.slice(0, 2), 10);
          if (st.ax && mot == null && !(vals.X != null || vals.Z != null)) { /* schimbare cu axul pornit: ok pe Okuma */ }
          st.scula = n; scule.add(n);
          ev.push({ t: 'scula', n, ln, dur: M.schimbScula, cor });
          if (!CNC.sculaDupaNr('strung', n, opt.scule)) msg('eroare', ln, 'Scula ' + n + ' nu e montată în turelă.');
          if (!cor) msg('avert', ln, 'T' + ts + ': corectorul 00 — scula nu are corecție de uzură/lungime.');
        } else st.sculaUrm = vals.T;
      }
      const areAxe = strung ? (vals.X != null || vals.Z != null) : (vals.X != null || vals.Y != null || vals.Z != null || vals.A != null);
      if (mot == null && areAxe) mot = (!strung && st.ciclu) ? 'ciclu' : st.mod;
      if (mot === 4) { const s = vals.F != null ? vals.F : vals.U != null ? vals.U : vals.X != null ? vals.X : vals.P != null ? vals.P / 1000 : 0; ev.push({ t: 'pauza', s, ln }); }
      else if (mot === 28) { const t = coada(st.poz); if (strung) { t.x = M.acasa.x; t.z = M.acasa.z; } else t.z = M.acasa.z; adaugaMutare('rapid', t, ln); }
      else if (mot === 0 || mot === 1) { if (areAxe) adaugaMutare(mot === 0 ? 'rapid' : 'lucru', tintaDin(vals), ln); }
      else if (mot === 2 || mot === 3) { if (areAxe) arc(mot === 2, tintaDin(vals), vals, ln); }
      else if (mot === 33) { const e0 = ev.length; adaugaMutare('filet', tintaDin(vals), ln); ev[e0].fr = vals.F || st.f; ev[e0].avansRot = true; }
      else if (mot === 85) ciclu85(vals, ln);
      else if (mot === 87) ciclu87(vals, ln);
      else if (mot === 71) ciclu71(vals, ln);
      else if (mot === 74) ciclu74(vals, ln);
      else if (mot === 'ciclu' && st.ciclu) {
        const t = tintaDin({ X: vals.X, Y: vals.Y, A: vals.A });
        if (vals.X != null || vals.Y != null || vals.A != null || gs.some(g => g >= 73 && g <= 89)) cicluFreza(st.ciclu.g, vals, ln, t);
      }
      // M după mișcare
      for (const m of ms) {
        if (m === 5) { st.ax = 0; ev.push({ t: 'ax', dir: 0, s: 0, ln }); }
        else if (m === 9) { st.racire = false; ev.push({ t: 'racire', on: false, ln }); }
        else if (m === 0 || m === 1) ev.push({ t: 'stop', opt: m === 1, ln });
        else if (m === 2 || m === 30) { terminat = true; sfLn = ln; }
        else if (m === 98) {
          const k = P.subprog['O' + Math.round(vals.P)]; if (k == null) throw new Error('subprogramul O' + vals.P + ' nu e în fișier');
          stiva.push({ ret: urm, rest: Math.max(1, vals.L || 1) - 1, start: k + 1 }); urm = k + 1;
        } else if (m === 99) {
          const f = stiva[stiva.length - 1]; if (!f) throw new Error('M99 fără M98');
          if (f.rest > 0) { f.rest--; urm = f.start; } else { stiva.pop(); urm = f.ret; }
        } else if (![3, 4, 6, 8].includes(m) && !(m >= 10 && m <= 199)) msg('info', ln, 'M' + m + ' e ignorat de simulator.');
      }
    } catch (e) {
      msg('eroare', ln, e.message);
      ev.push({ t: 'alarma', ln, msg: e.message });
      break;
    }
    pc = urm;
  }
  if (terminat) ev.push({ t: 'sfarsit', ln: sfLn });
  else if (!mesaje.some(m => m.niv === 'eroare')) msg('avert', BL.length, 'Programul nu se termină cu M02 sau M30.');
  if (st.ax) msg('info', sfLn || BL.length, 'Axul principal rămâne pornit la sfârșit (lipsește M05).');
  if (![...ev].some(e => e.t === 'racire' && e.on) && ev.some(e => e.t === 'mutare' && e.tip !== 'rapid')) msg('info', 1, 'Emulsia nu e pornită nicăieri (M08) — sculele se încălzesc mai tare.');
  // verificări pe freză: compensarea lungimii după fiecare schimbare de sculă
  if (!strung) {
    let sc = 0, avertizat = new Set();
    for (const e of ev) {
      if (e.t === 'scula') sc = e.n;
      if (e.t === 'mutare' && sc && !e.h0 && !avertizat.has(sc) && e.b.z < 50) { avertizat.add(sc); msg('eroare', e.ln, 'Scula T' + sc + ' coboară fără compensare de lungime (G56 H' + sc + ') — vârful ajunge mai jos cu lungimea sculei!'); }
      if (e.t === 'mutare' && sc && e.h0 && e.h !== sc && !avertizat.has('h' + sc)) { avertizat.add('h' + sc); msg('avert', e.ln, 'Scula T' + sc + ' folosește corectorul H' + e.h + ' (al altei scule).'); }
    }
  }
  // limite de cursă
  for (const e of ev) {
    if (e.t !== 'mutare') continue;
    for (const ax of M.axe) {
      if (ax === 'A') continue;
      const k = ax.toLowerCase(), [lo, hi] = M.cursa[ax], v = e.b[k];
      if (v < lo || v > hi) { msg('eroare', e.ln, 'Depășire de cursă pe ' + ax + ': ' + r3(v) + ' (limite ' + lo + ' … ' + hi + ').'); e.cursa = ax; break; }
    }
  }
  return { ev, mesaje, scule: [...scule], vars, blocuri: BL, terminat };
};

CNC.sculaDupaNr = (tip, n, lista) => (lista || (tip === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA)).find(s => s.n === n) || null;

// ======================================================================== sculele se pun singure
// Citește programul: ce scule cere (T…), ce face fiecare (cicluri, comentarii ca „(BURGHIU D6.8)”, „(TAROD M8)”,
// „(FREZA D12)”, cât de adânc coboară) și montează / potrivește sculele în turelă sau magazie.
// Întoarce { scule, schimbari: [text], ok } — lista nouă (copie), fără să atingă lista primită.
const PAS_METRIC = { 2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 24: 3 };
const fara = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const CULORI = { ext: '#e8b84a', int: '#9fb7c9', burghiu: '#c9b27a', filet: '#c7a2d9', canel: '#e08a6a', plat: '#e8b84a', sferic: '#c7a2d9', tesire: '#cfcfcf', tarod: '#9fb7c9', torica: '#a8d0b0', gravare: '#e0e0a0', alezor: '#b0c4d8' };
function dinComentariu(com, strung) {
  const c = fara(com); if (!c) return null;
  const nr = re => { const m = re.exec(c); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const d = nr(/\b(\d+(?:[.,]\d+)?)\b/);
  const dD = nr(/(?:Ø|\bD|\bFI|DIA\.?|DIAMETRU)\s*=?\s*(\d+(?:[.,]\d+)?)/);
  const mFilet = /\bM(\d+(?:[.,]\d+)?)(?:\s*[X×]\s*(\d+(?:[.,]\d+)?))?/.exec(c);
  const o = {};
  if (strung) {
    if (/FILET|THREAD/.test(c)) { o.tip = 'filet'; const p = nr(/(?:PAS|P|X)\s*=?\s*(\d+(?:[.,]\d+)?)\s*\)?$/) || (mFilet && mFilet[2] ? parseFloat(mFilet[2].replace(',', '.')) : null); if (p && p < 8) o.p = p; else if (mFilet && PAS_METRIC[+mFilet[1]]) o.p = PAS_METRIC[+mFilet[1]]; }
    else if (/RETEZ|CANEL|CANAL|GROOV|PARTING|CUT.?OFF|DEBIT|SEPAR/.test(c)) { o.tip = 'canel'; if (/CANEL|CANAL|GROOV/.test(c) && !/RETEZ|PARTING|CUT.?OFF/.test(c)) o.canelare = true; const w = nr(/(\d+(?:[.,]\d+)?)\s*MM/) || nr(/\bW\s*=?\s*(\d+(?:[.,]\d+)?)/); if (w && w <= 8) o.w = w; }
    else if (/ALEZ|BORING|INTERIOR|\bINT\b/.test(c)) { o.tip = 'int'; if (dD && dD >= 6) o.bara = Math.min(40, dD); }
    else if (/BURGHI|DRILL|GAURI|CENTRU|CENTRARE|SPOT/.test(c)) { o.tip = 'burghiu'; if (dD) o.d = dD; else if (d && d < 60) o.d = d; }
    else if (/RCMT|ROTUND|ROUND|BUTON/.test(c)) { o.tip = 'ext'; o.rn = 5; o.k2 = 80; }
    else if (/DNMG|\b55\s*(°|GR)/.test(c)) { o.tip = 'ext'; o.rn = 0.4; o.k2 = 32; }
    else if (/VNMG|\b35\s*(°|GR)/.test(c)) { o.tip = 'ext'; o.rn = 0.4; o.k2 = 52; }
    else if (/CNMG/.test(c)) { o.tip = 'ext'; o.k2 = 5; const r = nr(/\bR\s*(\d+(?:[.,]\d+)?)/); o.rn = r && r <= 2 ? r : /FINIS|FINISH/.test(c) ? 0.4 : 0.8; }
    else if (/FINIS|FINISH/.test(c)) { o.tip = 'ext'; o.fin = true; }
    else if (/DEGRO|ROUGH|CNMG|PLAN|FATA|FACE|EXTERIOR|STRUNJ/.test(c)) o.tip = 'ext';
  } else {
    if (/TAROD|\bTAP\b|FILET/.test(c)) { o.tip = 'tarod'; if (mFilet) { o.D = parseFloat(mFilet[1].replace(',', '.')); o.pas = mFilet[2] ? parseFloat(mFilet[2].replace(',', '.')) : PAS_METRIC[o.D] || 1; } }
    else if (/ALEZOR|REAMER/.test(c)) { o.tip = 'alezor'; if (dD) o.D = dD; }
    else if (/GRAVARE V|V-?BIT|\bV ?60|\bV ?90/.test(c)) { o.tip = 'gravare'; const u = nr(/\bV ?(\d+)/); if (u && u >= 20 && u <= 120) o.unghi = u; }
    else if (/CENTR|SPOT|TESI|CHAMF|GRAV|ENGRAV|POINT/.test(c)) { o.tip = 'tesire'; if (dD) o.D = dD; }
    else if (/TORIC|BULL|HIGH.?FEED|AVANS MARE/.test(c)) { o.tip = 'torica'; if (dD) o.D = dD; const r = nr(/\bR\s*=?\s*(\d+(?:[.,]\d+)?)/); if (r && r < 10) o.rc = r; }
    else if (/BURGHI|DRILL|GAURI/.test(c)) { o.tip = 'burghiu'; if (dD) o.D = dD; }
    else if (/SFER|BALL|BILA|RAZA/.test(c)) { o.tip = 'sferic'; if (dD) o.D = dD; }
    else if (/FREZ|MILL|CONTUR|BUZUNAR|POCKET|PLAN|FACE|DEGRO|FINIS|CANAL|SLOT/.test(c)) { o.tip = 'plat'; if (dD) o.D = dD; if (/PLAN|FACE/.test(c)) o.plan = true; }
  }
  return Object.keys(o).length ? o : null;
}
CNC.sculeAutomat = function (text, tip, lista) {
  const strung = tip === 'strung';
  const scule = JSON.parse(JSON.stringify(lista || (strung ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA)));
  const linii = String(text || '').split('\n');
  const info = {}; // n → { com, cicluri:Set, pasF, adanc, raza, radial, axial }
  const I = n => info[n] || (info[n] = { com: [], cicluri: new Set(), adanc: 0, xMin: 1e9, xMax: -1e9, axial: 0, alt: 0 });
  let cur = 0, urm = 0, comAnt = '', s = 0;
  linii.forEach(l0 => {
    const coms = []; const l = l0.replace(/\(([^)]*)\)?/g, (_, c) => { coms.push(c); return ' '; }).replace(/;.*$/, '').toUpperCase();
    const com = coms.join(' ');
    const sv = /\bS(\d+(?:\.\d+)?)/.exec(l); if (sv) s = +sv[1];
    let m;
    if (strung && (m = /\bT(\d{2,6})\b/.exec(l))) {
      const ts = m[1].padStart(4, '0'); cur = ts.length >= 6 ? parseInt(ts.slice(2, 4), 10) : parseInt(ts.slice(-2), 10);
      if (cur) I(cur).com.push(com || comAnt);
    } else if (!strung) {
      if ((m = /\bT(\d{1,3})\b/.exec(l))) { urm = +m[1]; I(urm).com.push(com || comAnt); }
      if (/\bM0?6\b/.test(l) && urm) cur = urm;
    }
    if (cur) {
      for (const g of l.match(/\bG\d+/g) || []) { const v = parseInt(g.slice(1), 10); if ([71, 74, 76, 32, 33, 92, 81, 82, 83, 73, 84, 85, 86, 89].includes(v)) I(cur).cicluri.add(v); }
      if (!strung && /\bG84\b/.test(l)) { const f = /\bF(\d+(?:\.\d+)?)/.exec(l); if (f && s) I(cur).pasF = +f[1] / s; }
      if (strung && /\bG71\b|\bG76\b|\bG32\b|\bG33\b|\bG92\b/.test(l)) { const f = /\bF(\d+(?:\.\d+)?)/.exec(l); if (f && +f[1] < 8) I(cur).pasF = +f[1]; }
    }
    const codL = l.replace(/^\s*N\w+\s*/, '').trim();
    comAnt = !codL ? (com || comAnt) : '';
  });
  // adâncimi și forme de mișcare din simulare (cu orice sculă acceptată)
  let rez = null; try { rez = CNC.interpreteaza(text, tip, { scule: [] }); } catch { /* program stricat: doar textul */ }
  if (rez) {
    let sc = 0;
    for (const e of rez.ev) {
      if (e.t === 'scula') { sc = e.n; continue; }
      if (e.t !== 'mutare' || e.tip === 'rapid' || !sc) continue;
      const q = I(sc), pts = e.pts || [e.a, e.b];
      for (const p of [e.a, ...pts]) {
        if (strung) { q.xMin = Math.min(q.xMin, Math.abs(p.x)); q.xMax = Math.max(q.xMax, Math.abs(p.x)); }
        else q.adanc = Math.max(q.adanc, -(p.z || 0));
      }
      if (strung) { if (Math.abs(e.b.x - e.a.x) < 0.01 && Math.abs(e.a.x) < 0.05 && e.b.z < e.a.z) q.axial++; else q.alt++; if (e.b.z < -3 && Math.abs(e.b.x) <= 1.5 && Math.abs(e.b.z - e.a.z) < 0.01) q.retez = true; }
    }
  }
  const schimbari = [];
  const f = v => String(Math.round(v * 100) / 100);
  const nume = o => {
    if (strung) return o.tip === 'burghiu' ? (o.d >= 16 ? 'Burghiu cu plăcuțe (U-drill) Ø' : 'Burghiu Ø') + f(o.d) : o.tip === 'filet' ? 'Cuțit filetare 60° p' + f(o.p) : o.tip === 'canel' ? (o.canelare ? 'Cuțit canelare ' : 'Cuțit retezare ') + f(o.w) + ' mm' : o.tip === 'int' ? 'Bară de alezat Ø' + f(o.bara) : o.rn >= 2 ? 'Cuțit rotund RCMT R' + f(o.rn) : o.k2 === 32 ? 'Cuțit copiere DNMG 55°' : o.k2 >= 45 || o.fin ? 'Cuțit finisare VNMG 35°' : o.rn <= 0.4 ? 'Cuțit finisare CNMG 80° r0.4' : 'Cuțit degroșare CNMG 80°';
    if (o.tip === 'torica') return (o.D >= 20 && (o.rc || 1) >= 1.5 ? 'Freză high-feed Ø' : 'Freză torică Ø') + f(o.D) + ' R' + f(o.rc || 1);
    if (o.tip === 'gravare') return 'Freză gravare V ' + f(o.unghi || 60) + '° vârf ' + f(o.varf || 0.1);
    if (o.tip === 'alezor') return 'Alezor Ø' + f(o.D) + ' H7';
    return o.tip === 'tarod' ? 'Tarod M' + f(o.D) + '×' + f(o.pas) : o.tip === 'burghiu' ? 'Burghiu Ø' + f(o.D) : o.tip === 'tesire' ? 'Burghiu de centrare 90° Ø' + f(o.D) : o.tip === 'sferic' ? 'Freză sferică Ø' + f(o.D) : o.D >= 32 ? 'Freză frontală Ø' + f(o.D) : 'Freză cilindro-frontală Ø' + f(o.D);
  };
  for (const n of Object.keys(info).map(Number).filter(n => n > 0).sort((a, b) => a - b)) {
    if (strung && n > 12) { schimbari.push('T' + n + ': turela are doar 12 posturi — scula nu poate fi montată.'); continue; }
    const q = info[n], k = q.com.map(c => dinComentariu(c, strung)).filter(Boolean).reduce((a, b) => Object.assign(a, b), {});
    // ce reiese din mișcări și cicluri
    let t = k.tip;
    if (strung) {
      if (!t) t = [...q.cicluri].some(g => [71, 76, 32, 33, 92].includes(g)) ? 'filet' : q.cicluri.has(74) || (q.axial && !q.alt) ? 'burghiu' : q.retez ? 'canel' : 'ext';
    } else if (!t) t = q.cicluri.has(84) ? 'tarod' : [81, 82, 83, 73].some(g => q.cicluri.has(g)) ? 'burghiu' : [85, 86, 89].some(g => q.cicluri.has(g)) ? 'burghiu' : 'plat';
    const ex = scule.find(x => x.n === n);
    // fără comentariu: păstrăm scula montată dacă face același fel de lucru (o torică / sferică tot frezează)
    if (!k.tip && ex) { const grupe = strung ? [['ext']] : [['plat', 'sferic', 'torica', 'gravare', 'tesire', 'alezor'], ['burghiu', 'alezor', 'tesire']]; if (grupe.some(g => g.includes(t) && g.includes(ex.tip))) t = ex.tip; }
    const nou = { n, tip: t };
    if (strung) {
      if (t === 'burghiu') nou.d = k.d || (ex && ex.tip === 'burghiu' ? ex.d : 10);
      if (t === 'filet') nou.p = k.p || q.pasF || (ex && ex.p) || 1.5;
      if (t === 'canel') { nou.w = k.w || (ex && ex.w) || 3; nou.canelare = k.canelare || (ex && /canelare/i.test(ex.nume || '')); }
      if (t === 'int') { nou.rn = 0.4; nou.bara = k.bara || (ex && ex.bara) || Math.max(8, Math.min(32, Math.floor((q.xMin < 1e8 ? q.xMin : 20) * 0.6))); }
      if (t === 'ext') { nou.rn = k.rn || (k.fin ? 0.4 : 0.8); nou.k2 = k.k2 != null ? k.k2 : k.fin ? 52 : 5; nou.fin = k.fin; }
    } else {
      const D0 = ex && ex.tip === t ? ex.D : null;
      if (t === 'tarod') { nou.D = k.D || (ex && ex.tip === 'tarod' ? ex.D : 10); nou.pas = k.pas || (q.pasF ? Math.round(q.pasF * 100) / 100 : PAS_METRIC[nou.D] || 1.5); }
      else nou.D = k.D || D0 || (t === 'burghiu' ? 8.5 : t === 'tesire' ? 10 : t === 'sferic' ? 6 : t === 'gravare' ? 6 : t === 'alezor' ? 8 : t === 'torica' ? 12 : k.plan ? 50 : 10);
      if (t === 'torica') nou.rc = k.rc || (ex && ex.tip === 'torica' ? ex.rc : 1);
      if (t === 'gravare') { nou.unghi = k.unghi || (ex && ex.unghi) || 60; nou.varf = (ex && ex.varf) || 0.1; }
      // lungimea de tăiere trebuie să acopere adâncimea (altfel coada atinge piesa); limite de sculă reală
      const lim = t === 'burghiu' ? 12 : t === 'tarod' ? 4 : t === 'tesire' || t === 'gravare' ? 1 : t === 'sferic' ? 6 : t === 'alezor' ? 5 : t === 'torica' ? (nou.D >= 20 ? 0.3 : 3) : nou.D >= 32 ? 0.3 : 5;
      const lcEx = ex && ex.tip === t && ex.D === nou.D ? ex.Lc : null;
      const nevoie = Math.ceil(q.adanc + 3);
      nou.Lc = Math.max(lcEx || 0, t === 'tesire' || t === 'gravare' ? 6 : 0, Math.min(nevoie, Math.max(6, Math.round(nou.D * lim))));
      if (!lcEx) nou.Lc = Math.max(nou.Lc, Math.round(nou.D * Math.min(lim, t === 'burghiu' ? 5 : 2.5)));
      if (q.adanc + 1 > nou.Lc && t !== 'tesire' && t !== 'gravare') schimbari.push('T' + n + ': coboară ' + f(q.adanc) + ' mm, mai mult decât poate o ' + nume(nou).toLowerCase() + ' reală (tăiș max. ' + nou.Lc + ' mm) — folosește o sculă mai groasă sau mai puțin adânc.');
      nou.L = Math.max(ex && ex.tip === t ? ex.L : 0, nou.Lc + 45, 70);
      nou.z = t === 'gravare' ? 1 : t === 'alezor' ? 6 : t === 'burghiu' || t === 'tesire' ? 2 : t === 'tarod' ? 3 : nou.D >= 32 ? 5 : nou.D <= 6 ? 2 : 4;
    }
    nou.nume = nume(nou); nou.culoare = CULORI[t] || '#d8d8d8'; delete nou.fin; delete nou.canelare; delete k.plan;
    if (!ex) { scule.push(nou); schimbari.push('T' + n + ' montată: ' + nou.nume + (k.tip ? ' (din comentariul programului)' : ' (după ce face în program)')); continue; }
    // scula există: o potrivim doar dacă nu se potrivește cu ce face programul
    const dif = [];
    if (ex.tip !== t) dif.push(ex.nume + ' → ' + nou.nume);
    else if (strung) {
      if (t === 'burghiu' && k.d && Math.abs(ex.d - k.d) > 0.01) dif.push('Ø' + ex.d + ' → Ø' + k.d);
      if (t === 'filet' && nou.p && Math.abs((ex.p || 0) - nou.p) > 0.01) dif.push('pas ' + ex.p + ' → ' + nou.p);
      if (t === 'canel' && k.w && Math.abs(ex.w - k.w) > 0.01) dif.push('lățime ' + ex.w + ' → ' + k.w);
      if (t === 'ext' && k.k2 != null && (Math.abs((ex.k2 != null ? ex.k2 : 5) - k.k2) > 1 || Math.abs((ex.rn || 0.8) - k.rn) > 0.01)) dif.push(ex.nume + ' → ' + nou.nume);
    } else {
      if (k.D && Math.abs(ex.D - k.D) > 0.01) dif.push('Ø' + ex.D + ' → Ø' + k.D);
      if (t === 'tarod' && nou.pas && Math.abs((ex.pas || 0) - nou.pas) > 0.01) dif.push('pas ' + ex.pas + ' → ' + nou.pas);
      if (q.adanc + 1 > ex.Lc && nou.Lc > ex.Lc) dif.push('tăiș ' + ex.Lc + ' → ' + nou.Lc + ' mm (coboară ' + f(q.adanc) + ' mm)');
    }
    if (!dif.length) continue;
    const k2 = scule.indexOf(ex);
    if (ex.tip === t) {
      // păstrăm ce a reglat omul, schimbăm doar ce trebuie
      const p = { ...ex };
      if (strung) { if (t === 'burghiu' && k.d) p.d = k.d; if (t === 'filet') p.p = nou.p; if (t === 'canel' && k.w) p.w = k.w; if (t === 'ext' && k.k2 != null) { p.k2 = k.k2; p.rn = k.rn; p.nume = nou.nume; } }
      else { if (k.D) p.D = k.D; if (t === 'tarod') p.pas = nou.pas; p.Lc = Math.max(ex.Lc || 0, nou.Lc); p.L = Math.max(ex.L || 0, p.Lc + 45); }
      p.nume = t === 'ext' && strung && k.k2 != null ? nou.nume : k.D || k.d || (t === 'tarod' && ex.pas !== nou.pas) || (t === 'canel' && k.w) ? nume({ ...nou, ...p, fin: /VNMG|35/.test(ex.nume), canelare: /canelare/i.test(ex.nume || '') }) : ex.nume;
      scule[k2] = p;
    } else scule[k2] = nou;
    schimbari.push('T' + n + ' potrivită: ' + dif.join(', '));
  }
  scule.sort((a, b) => a.n - b.n);
  return { scule, schimbari, ok: !schimbari.some(s => /nu poate|mai mult decât/.test(s)) };
};

// ======================================================================== timp și analiză
CNC.durata = function (e, tip, starea) {
  const M = CNC.MASINI[tip];
  if (e.t === 'scula') return e.dur;
  if (e.t === 'pauza') return e.s || 0;
  if (e.t === 'ax') return e.dir ? 0.8 : 0.5;
  if (e.t !== 'mutare') return 0;
  const a = e.a, b = e.b;
  if (e.tip === 'rapid') {
    let t = 0;
    for (const ax of M.axe) { const k = ax.toLowerCase(); const d = Math.abs((b[k] || 0) - (a[k] || 0)) / (tip === 'strung' && k === 'x' ? 2 : 1); t = Math.max(t, d / M.rapid[ax] * 60); }
    return t + 0.05;
  }
  const L = CNC.lungime(e, tip);
  let f = e.f || 1;
  if (e.avansRot || e.fr) {
    const rpm = Math.max(1, starea ? starea.rpm(e) : 500);
    f = (e.fr || e.f || 0.1) * rpm;
  }
  if (tip === 'freza' && L.lin < 1e-6) return Math.abs((b.a || 0) - (a.a || 0)) / Math.max(1, f) * 60;
  return L.lin / Math.max(1, f) * 60;
};
CNC.lungime = function (e, tip) {
  const pts = e.pts || [e.a, e.b]; let lin = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    if (tip === 'strung') lin += Math.hypot((q.x - p.x) / 2, q.z - p.z);
    else lin += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  }
  return { lin };
};
// turația efectivă pentru un eveniment (CSS la strung) — starea axului ținută în paralel
CNC.rpmStare = function (tip) {
  const M = CNC.MASINI[tip];
  const s = { dir: 0, s: 0, css: false, smax: 0 };
  s.aplica = e => { if (e.t === 'ax') { s.dir = e.dir; s.s = e.s; s.css = e.css; s.smax = e.smax; } };
  s.rpmLaD = D => {
    if (!s.dir) return 0;
    let n = s.css ? 1000 * s.s / (Math.PI * Math.max(D, 2)) : s.s;
    const lim = Math.min(M.rpmMax, s.css && s.smax ? s.smax : M.rpmMax);
    return clamp(n, 0, lim);
  };
  s.rpm = e => { if (tip !== 'strung' || !s.css) return s.rpmLaD(0); const D = (Math.abs(e.a.x) + Math.abs(e.b.x)) / 2; return s.rpmLaD(D); };
  return s;
};
CNC.analiza = function (rez, tip, scule) {
  const rs = CNC.rpmStare(tip); let tot = 0, taiere = 0, rapid = 0, sc = 0;
  const pe = {}; const lim = {};
  for (const e of rez.ev) {
    rs.aplica(e);
    const d = CNC.durata(e, tip, rs); tot += d;
    if (e.t === 'scula') sc = e.n;
    if (e.t === 'mutare') {
      if (e.tip === 'rapid') rapid += d; else { taiere += d; pe[sc] = (pe[sc] || 0) + d; }
      for (const k of (tip === 'strung' ? ['x', 'z'] : ['x', 'y', 'z', 'a'])) {
        const v = e.b[k]; if (!lim[k]) lim[k] = [v, v]; else { lim[k][0] = Math.min(lim[k][0], v); lim[k][1] = Math.max(lim[k][1], v); }
      }
    }
  }
  const lista = rez.scule.map(n => ({ n, scula: CNC.sculaDupaNr(tip, n, scule), timp: pe[n] || 0 }));
  return { total: tot, taiere, rapid, scule: lista, limite: lim, blocuri: rez.blocuri.filter(b => !b.gol).length };
};
CNC.fmtTimp = s => { s = Math.round(s); const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? h + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m ? m + ' min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s'; };

// ======================================================================== material: strung (profil de rotație)
class MaterialStrung {
  constructor(o) {
    this.D = o.D; this.L = o.L; this.iesire = o.iesire; this.fata = o.fata != null ? o.fata : 1; this.gaura = o.gaura || 0;
    this.zMax = this.fata; this.zMin = this.fata - this.L; this.dz = Math.max(0.05, this.L / 4000);
    this.n = Math.ceil(this.L / this.dz) + 1;
    this.ext = new Float32Array(this.n).fill(this.D / 2);
    this.int = new Float32Array(this.n).fill(this.gaura / 2);
    this.desprins = null; this.versiune = 0; this.mandrina = { fata: -this.iesire, falci: this.D / 2 + 22, corp: 105 };
  }
  z(i) { return this.zMax - i * this.dz; }
  idx(z) { return Math.round((this.zMax - z) / this.dz); }
  // taie cu scula în vârful (r, z) (r = rază); întoarce volumul (mm3) scos
  taie(sc, r, z) {
    let vol = 0; const dz = this.dz, E = this.ext, I = this.int;
    const set = (i, rr, interior) => {
      if (i < 0 || i >= this.n) return;
      if (interior) { if (rr > I[i] && E[i] > I[i]) { const nr = Math.min(rr, E[i]); vol += Math.PI * (nr * nr - I[i] * I[i]) * dz; I[i] = nr; } }
      else if (rr < E[i] && E[i] > I[i]) { const nr = Math.max(rr, I[i], 0); vol += Math.PI * (E[i] * E[i] - nr * nr) * dz; E[i] = nr; }
    };
    if (sc.tip === 'ext' || sc.tip === 'int') {
      // vârful = cerc de rază rn; spre +Z urmează tăișul secundar, ridicat cu unghiul k2 (CNMG ≈ 5°, VNMG 35° ≈ 52°)
      const rn = Math.max(0.05, sc.rn || 0.4), zc = z + rn, int = sc.tip === 'int', rc = int ? r - rn : r + rn;
      const k2 = sc.k2 != null ? sc.k2 : (/VNMG|35°|DNMG/i.test(sc.nume || '') ? 52 : 5), tg = Math.tan(clamp(k2, 0, 80) * RAD);
      const i0 = this.idx(zc + rn + 10), i1 = this.idx(zc - rn);
      for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) {
        const zi = this.z(i), d = zi - zc;
        let rr;
        if (Math.abs(d) <= rn) { const q = Math.sqrt(rn * rn - d * d); rr = int ? rc + q : rc - q; }
        else if (d > 0) rr = int ? rc - (d - rn) * tg : rc + (d - rn) * tg; else continue;
        set(i, rr, int);
      }
    } else if (sc.tip === 'canel') {
      const w = sc.w || 3, i0 = this.idx(z + w), i1 = this.idx(z);
      for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) set(i, r, false);
    } else if (sc.tip === 'filet') {
      const p = (sc.p || 1.5) * 0.55, i0 = this.idx(z + p), i1 = this.idx(z - p);
      for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) set(i, r + Math.abs(this.z(i) - z) * 1.732, false);
    } else if (sc.tip === 'burghiu') {
      const R = (sc.d || 10) / 2, i1 = this.idx(z);
      for (let i = 0; i <= Math.min(this.n - 1, i1); i++) { const h = this.z(i) - z; if (h < 0) continue; set(i, Math.min(R, h * 1.664), true); }
    }
    if (vol > 0) { this.versiune++; this.verificaDesprindere(); }
    return vol;
  }
  verificaDesprindere() {
    if (this.desprins) return;
    const prinsI = this.idx(this.mandrina.fata);
    for (let i = Math.min(prinsI, this.n - 1); i >= 0; i--) {
      if (this.ext[i] - this.int[i] < 0.01) {
        let vol = 0, lung = 0;
        for (let k = 0; k < i; k++) { const a = this.ext[k], b = this.int[k]; if (a - b > 0.01) { vol += Math.PI * (a * a - b * b) * this.dz; lung += this.dz; } }
        if (vol > 60 && lung > 2) { this.desprins = { i, z: this.z(i) }; this.versiune++; }
        return;
      }
    }
  }
  // coliziune vârf sculă cu mandrina / fălcile
  coliziune(r, z) {
    const m = this.mandrina;
    const unde = ' (vârful la X' + r3(2 * r) + ' Z' + r3(z) + '; fălcile încep la Z' + r3(m.fata) + ', piesa iese ' + r3(this.iesire) + ' mm din mandrină)';
    if (z < m.fata && z > m.fata - 25 && r < m.falci) return 'Coliziune cu fălcile mandrinei' + unde;
    if (z <= m.fata - 25 && r < m.corp) return 'Coliziune cu corpul mandrinei' + unde;
    return null;
  }
}
CNC.MaterialStrung = MaterialStrung;

// ======================================================================== material: freză (voxeli)
class MaterialFreza {
  constructor(o) {
    this.forma = o.forma || 'bloc'; this.L = o.L; this.W = o.W; this.H = o.H; this.D = o.D || 0;
    if (this.forma === 'cilindru') { this.W = this.H = this.D; }
    this.zA = -this.H / 2; // axa A trece prin centrul semifabricatului
    this.prindere = o.prindere || (this.forma === 'cilindru' ? 'axaA' : 'menghina');
    // cât din înălțime țin fălcile menghinei (mm); implicit 55%
    this.strangere = o.strangere > 0 ? Math.min(this.H, o.strangere) : this.H * 0.55;
    const V = this.L * this.W * this.H, max = o.maxCelule || 1200000;
    this.res = Math.max(o.resMin || 0.35, Math.cbrt(V / max));
    const res = this.res;
    this.nx = Math.ceil(this.L / res); this.ny = Math.ceil(this.W / res); this.nz = Math.ceil(this.H / res);
    this.ox = 0; this.oy = -this.W / 2; this.oz = -this.H;
    this.v = new Uint8Array(this.nx * this.ny * this.nz);
    const cy = this.ny / 2, cz = this.nz / 2, R = this.D / 2 / res;
    // doar celulele cu centrul în semifabricat (grila e rotunjită în sus: ultimul rând ar ieși în afara blocului)
    const inX = Math.min(this.nx, Math.ceil(this.L / res - 0.5)), inY = Math.min(this.ny, Math.ceil(this.W / res - 0.5)), inZ = Math.min(this.nz, Math.ceil(this.H / res - 0.5));
    // profil de rotație (piesa adusă de pe strung, OP10 → OP20): rază exterioară / interioară pe X
    const pr = this.forma === 'cilindru' && o.profil && o.profil.re && o.profil.re.length ? o.profil : null;
    let rx = null, rix = null;
    if (pr) { this.profil = pr; rx = new Float32Array(this.nx); rix = new Float32Array(this.nx); for (let i = 0; i < this.nx; i++) { const q = Math.min(pr.re.length - 1, Math.floor((i + 0.5) * res / pr.dx)); rx[i] = (pr.re[q] || 0) / res; rix[i] = ((pr.ri && pr.ri[q]) || 0) / res; } }
    for (let k = 0; k < inZ; k++) for (let j = 0; j < inY; j++) {
      const d2 = (j + 0.5 - cy) ** 2 + (k + 0.5 - cz) ** 2;
      const in_ = this.forma !== 'cilindru' || d2 <= R * R;
      if (!in_) continue;
      const b = (k * this.ny + j) * this.nx;
      if (!rx) { this.v.fill(1, b, b + inX); continue; }
      for (let i = 0; i < inX; i++) if (d2 <= rx[i] * rx[i] && d2 >= rix[i] * rix[i]) this.v[b + i] = 1;
    }
    this.CH = 16; this.murdare = new Set(); this.versiune = 0;
    this.cnx = Math.ceil(this.nx / this.CH); this.cny = Math.ceil(this.ny / this.CH); this.cnz = Math.ceil(this.nz / this.CH);
    for (let i = 0; i < this.cnx * this.cny * this.cnz; i++) this.murdare.add(i);
  }
  plin(i, j, k) { return i >= 0 && j >= 0 && k >= 0 && i < this.nx && j < this.ny && k < this.nz && this.v[(k * this.ny + j) * this.nx + i] === 1; }
  // punct din sistemul piesei (fără rotație A) ↔ poziție de lucru, A în grade
  inPiesa(p, a) {
    const c = Math.cos(-a * RAD), s = Math.sin(-a * RAD), y = p.y, z = p.z - this.zA;
    return { x: p.x, y: y * c - z * s, z: y * s + z * c + this.zA };
  }
  // scoate materialul ocupat de sculă: vârful t (sistemul piesei), direcția axei sculei ax (spre ax principal)
  // întoarce { vol, coada } (coada: voxeli atinși de coadă/port-sculă, fără a-i scoate)
  // cutia unui cilindru de-a lungul axei ax, de la vârf+L0 la vârf+L1, rază Rr → indici [i0,i1,j0,j1,k0,k1] sau null
  cutie(t, ax, L0, L1, Rr) {
    const res = this.res, o = [this.ox, this.oy, this.oz], n = [this.nx, this.ny, this.nz], c = ['x', 'y', 'z'], r = [];
    for (let q = 0; q < 3; q++) {
      const a = t[c[q]] + ax[c[q]] * L0, b = t[c[q]] + ax[c[q]] * L1, e = Rr * Math.sqrt(Math.max(0, 1 - ax[c[q]] * ax[c[q]])) + res;
      const lo = Math.max(0, Math.floor((Math.min(a, b) - e - o[q]) / res)), hi = Math.min(n[q] - 1, Math.ceil((Math.max(a, b) + e - o[q]) / res));
      if (lo > hi) return null; r.push(lo, hi);
    }
    return r;
  }
  marcheaza(i, j, k) {
    const CH = this.CH;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const x = Math.floor((i - a) / CH), y = Math.floor((j - b) / CH), z = Math.floor((k - c) / CH);
      if (x >= 0 && y >= 0 && z >= 0) this.murdare.add((z * this.cny + y) * this.cnx + x);
    }
  }
  // scoate materialul ocupat de sculă: vârful t (sistemul piesei), direcția axei sculei ax (spre axul principal)
  // întoarce { vol, coada } (coada: voxeli atinși de coada sculei / port-sculă, fără a-i scoate)
  taie(sc, t, ax, cuCoada) {
    const res = this.res, R = sc.D / 2, Lc = sc.Lc || 20, v = this.v, nx = this.nx, ny = this.ny, CH = this.CH, tip = sc.tip;
    const tg = tip === 'tesire' ? 1 : 1.664, tgV = Math.tan((sc.unghi || 60) / 2 * Math.PI / 180);
    let n = 0, coada = 0;
    const bb = this.cutie(t, ax, -res, Lc, R);
    if (bb) {
      const [i0, i1, j0, j1, k0, k1] = bb;
      for (let k = k0; k <= k1; k++) {
        const pz = this.oz + (k + 0.5) * res - t.z;
        for (let j = j0; j <= j1; j++) {
          const py = this.oy + (j + 0.5) * res - t.y, base = (k * ny + j) * nx;
          for (let i = i0; i <= i1; i++) {
            if (v[base + i] !== 1) continue;
            const px = this.ox + (i + 0.5) * res - t.x;
            const al = px * ax.x + py * ax.y + pz * ax.z;
            if (al < -res * 0.5 || al > Lc) continue;
            const qx = px - al * ax.x, qy = py - al * ax.y, qz = pz - al * ax.z, rad = Math.sqrt(qx * qx + qy * qy + qz * qz);
            let inS;
            if (tip === 'sferic') inS = al >= R ? rad <= R : (rad * rad + (al - R) * (al - R) <= R * R);
            else if (tip === 'burghiu' || tip === 'tesire') inS = rad <= Math.min(R, Math.max(0, al) * tg + res * 0.5);
            else if (tip === 'torica') { const rc = Math.min(R, sc.rc || 1); inS = al >= rc ? rad <= R : rad <= R - rc + Math.sqrt(Math.max(0, rc * rc - (rc - al) * (rc - al))) + res * 0.3; }
            else if (tip === 'gravare') inS = rad <= Math.min(R, (sc.varf || 0.1) / 2 + Math.max(0, al) * tgV + res * 0.5);
            else if (tip === 'tarod') inS = rad <= Math.min(R, Math.max(0, al) * 1.664 + R * 0.6);
            else inS = rad <= R;
            if (!inS) continue;
            v[base + i] = 0; n++;
            if (i % CH === 0 || j % CH === 0 || k % CH === 0) this.marcheaza(i, j, k);
            else this.murdare.add(((k / CH | 0) * this.cny + (j / CH | 0)) * this.cnx + (i / CH | 0));
          }
        }
      }
    }
    if (cuCoada) {
      const Rh = Math.max(R + 4, 16), b2 = this.cutie(t, ax, Lc + 0.5, Lc + 40, Rh);
      if (b2) {
        const [i0, i1, j0, j1, k0, k1] = b2;
        for (let k = k0; k <= k1 && coada < 4; k++) for (let j = j0; j <= j1 && coada < 4; j++) {
          const base = (k * ny + j) * nx, pz = this.oz + (k + 0.5) * res - t.z, py = this.oy + (j + 0.5) * res - t.y;
          for (let i = i0; i <= i1; i++) {
            if (v[base + i] !== 1) continue;
            const px = this.ox + (i + 0.5) * res - t.x, al = px * ax.x + py * ax.y + pz * ax.z;
            if (al <= Lc || al > Lc + 40) continue;
            const rad = Math.hypot(px - al * ax.x, py - al * ax.y, pz - al * ax.z);
            if (rad <= (al > Lc + 12 ? Rh : R) - res * 0.5) { if (++coada >= 4) break; }
          }
        }
      }
    }
    if (n) this.versiune++;
    return { vol: n * res * res * res, coada };
  }
  // suprafață netezită (naive surface nets) pentru o bucată; întoarce poziții, normale, indici (coord. piesă, mm)
  plasa(ci) {
    const CH = this.CH, cx = ci % this.cnx, cy = Math.floor(ci / this.cnx) % this.cny, cz = Math.floor(ci / (this.cnx * this.cny));
    const x0 = cx * CH - 1, y0 = cy * CH - 1, z0 = cz * CH - 1;
    const x1 = Math.min(this.nx, (cx + 1) * CH), y1 = Math.min(this.ny, (cy + 1) * CH), z1 = Math.min(this.nz, (cz + 1) * CH);
    const sx = x1 - x0 + 1, sy = y1 - y0 + 1; const idxV = new Int32Array(sx * sy * (z1 - z0 + 1)).fill(-1);
    const pos = [], nor = [], ind = []; const res = this.res;
    const S = (i, j, k) => this.plin(i, j, k) ? 1 : 0;
    // celula (i,j,k) are colțurile în centrele voxelilor i..i+1, j..j+1, k..k+1
    for (let k = z0; k < z1; k++) for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const c = [S(i, j, k), S(i + 1, j, k), S(i, j + 1, k), S(i + 1, j + 1, k), S(i, j, k + 1), S(i + 1, j, k + 1), S(i, j + 1, k + 1), S(i + 1, j + 1, k + 1)];
      const s = c[0] + c[1] + c[2] + c[3] + c[4] + c[5] + c[6] + c[7];
      if (s === 0 || s === 8) continue;
      let ax = 0, ay = 0, az = 0, ne = 0;
      const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      for (const [a, b] of E) {
        if (c[a] === c[b]) continue;
        ax += ((a & 1) + (b & 1)) / 2; ay += (((a >> 1) & 1) + ((b >> 1) & 1)) / 2; az += (((a >> 2) & 1) + ((b >> 2) & 1)) / 2; ne++;
      }
      const gx = (c[1] + c[3] + c[5] + c[7]) - (c[0] + c[2] + c[4] + c[6]);
      const gy = (c[2] + c[3] + c[6] + c[7]) - (c[0] + c[1] + c[4] + c[5]);
      const gz = (c[4] + c[5] + c[6] + c[7]) - (c[0] + c[1] + c[2] + c[3]);
      const gl = Math.hypot(gx, gy, gz) || 1;
      idxV[((k - z0) * sy + (j - y0)) * sx + (i - x0)] = pos.length / 3;
      pos.push(this.ox + (i + 0.5 + ax / ne) * res, this.oy + (j + 0.5 + ay / ne) * res, this.oz + (k + 0.5 + az / ne) * res);
      nor.push(-gx / gl, -gy / gl, -gz / gl);
    }
    const V = (i, j, k) => (i < x0 || j < y0 || k < z0 || i >= x1 || j >= y1 || k >= z1) ? -1 : idxV[((k - z0) * sy + (j - y0)) * sx + (i - x0)];
    // fețe: pentru fiecare muchie dintre doi voxeli cu stări diferite, un patrulater din cele 4 celule din jur
    const xa = cx * CH, ya = cy * CH, za = cz * CH, xb = Math.min(this.nx, xa + CH), yb = Math.min(this.ny, ya + CH), zb = Math.min(this.nz, za + CH);
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d); };
    for (let k = za - (za === 0 ? 1 : 0); k < zb; k++) for (let j = ya - (ya === 0 ? 1 : 0); j < yb; j++) for (let i = xa - (xa === 0 ? 1 : 0); i < xb; i++) {
      const s0 = S(i, j, k);
      if (i >= xa || xa === 0) { const s1 = S(i + 1, j, k); if (s0 !== s1 && j > y0 && k > z0) quad(V(i, j - 1, k - 1), V(i, j, k - 1), V(i, j, k), V(i, j - 1, k), s1 === 1); }
      if (j >= ya || ya === 0) { const s1 = S(i, j + 1, k); if (s0 !== s1 && i > x0 && k > z0) quad(V(i - 1, j, k - 1), V(i - 1, j, k), V(i, j, k), V(i, j, k - 1), s1 === 1); }
      if (k >= za || za === 0) { const s1 = S(i, j, k + 1); if (s0 !== s1 && i > x0 && j > y0) quad(V(i - 1, j - 1, k), V(i, j - 1, k), V(i, j, k), V(i - 1, j, k), s1 === 1); }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), ind: pos.length / 3 > 65535 ? new Uint32Array(ind) : new Uint16Array(ind) };
  }
  // dispozitivul de prindere: menghina (bloc) sau mandrina + păpușa axei A (cilindru / 4 axe)
  coliziune(tp, R, p) {
    if (this.prindere === 'menghina') {
      const sus = -this.H + this.strangere, ext = this.W / 2;
      if (p.z < sus && Math.abs(p.y) + R > ext + 0.2 && Math.abs(p.y) - R < ext + 22 && p.x + R > this.L / 2 - 75 && p.x - R < this.L / 2 + 75) return 'Coliziune cu fălcile menghinei';
      if (p.z < -this.H - 0.5) return 'Coliziune cu menghina (sub piesă)';
      return null;
    }
    if (p.x - R < -6 && Math.hypot(p.y, p.z - this.zA) < 62) return 'Coliziune cu mandrina axei A';
    return null;
  }
  volum() { let n = 0; for (let i = 0; i < this.v.length; i++) n += this.v[i]; return n * this.res ** 3; }
}
CNC.MaterialFreza = MaterialFreza;

// OP10 → OP20: piesa strunjită devine semifabricatul frezei, prinsă pe axa A de capătul dinspre mandrina strungului
// (dacă a fost retezată: bucata căzută; altfel ce iese din mandrină). X0 = capătul prins, piesa merge spre +X.
CNC.semifDinStrung = function (m, pas) {
  if (!m || !m.ext) return null;
  pas = pas || 0.2;
  let ia = 0, ib = m.desprins ? m.desprins.i - 1 : Math.min(m.n - 1, m.idx(m.mandrina.fata));
  while (ia < ib && m.ext[ia] - m.int[ia] < 0.01) ia++;
  while (ib > ia && m.ext[ib] - m.int[ib] < 0.01) ib--;
  const L = (ib - ia) * m.dz; if (L < 2) return null;
  const n = Math.ceil(L / pas), re = [], ri = [];
  for (let k = 0; k < n; k++) {
    // x de la capătul prins (ib) spre fața piesei (ia); pe fereastră: rază exterioară maximă, interioară minimă (sigur pentru coliziuni)
    const i1 = ib - Math.round(k * pas / m.dz), i0 = Math.max(ia, ib - Math.round((k + 1) * pas / m.dz));
    let e = 0, r = Infinity; for (let i = i0; i <= i1; i++) { e = Math.max(e, m.ext[i]); r = Math.min(r, m.int[i]); }
    re.push(Math.round(e * 100) / 100); ri.push(Math.round((isFinite(r) ? r : 0) * 100) / 100);
  }
  const D = Math.ceil(Math.max(...re) * 2 * 10) / 10;
  return { forma: 'cilindru', L: Math.round(L * 100) / 100, D, prindere: 'axaA', profil: { dx: pas, re, ri }, dinStrung: true };
};

// ======================================================================== simulatorul (timp real)
// Starea mașinii în timp: poziție, ax, răcire, sculă, temperatură, sarcină, alarme. Taie materialul pe parcurs.
class Simulator {
  constructor(tip, rez, cfg) {
    this.tip = tip; this.M = CNC.MASINI[tip]; this.rez = rez; this.cfg = cfg; // cfg: { scule, material, semif, mat (obiect material) }
    this.mat = cfg.matObj; this.ev = rez.ev; this.i = 0; this.u = 0;
    this.poz = Object.assign({}, tip === 'strung' ? { x: this.M.acasa.x, z: this.M.acasa.z } : { ...this.M.acasa });
    this.rs = CNC.rpmStare(tip); this.rpm = 0; this.dir = 0; this.racire = false; this.scula = 0;
    this.temp = {}; this.uzura = {}; this.sarcina = 0; this.mrr = 0; this.timp = 0; this.stare = 'gata'; this.alarma = null; this.ln = 0;
    this.ovF = 1; this.ovR = 1; this.ovS = 1; this.blocUnic = false; this.stopOpt = true; this.volTot = 0; this.avert = []; this.oprireLn = null;
    this.mrrMed = 0; this.f = 0; this.inLucru = false; this.cursa = 0;
    // șpanul (volum afânat, mm³), forma lui acum; rugozitatea (µm) la ultima trecere a fiecărei scule de strunjit și la ultima trecere pe contur
    this.spanVol = 0; this.formaSpan = null; this.spanLung = {}; this.ra = 0; this.raFin = 0; this.raScula = {}; this.vc = 0;
  }
  scl() { return CNC.sculaDupaNr(this.tip, this.scula, this.cfg.scule); }
  // vârful real al sculei la freză (compensarea lungimii)
  varf(p, e) {
    if (this.tip !== 'freza') return p;
    const sc = this.scl(); if (!sc) return p;
    let dz = 0;
    if (!e || !e.h0) dz = -sc.L; else if (e.h !== this.scula) { const sh = CNC.sculaDupaNr('freza', e.h, this.cfg.scule); dz = (sh ? sh.L : 0) - sc.L; }
    return { ...p, z: p.z + dz };
  }
  durataEv(e) {
    const d = CNC.durata(e, this.tip, this.rs);
    if (e.t !== 'mutare') return d / (e.t === 'pauza' ? 1 : 1);
    if (e.tip === 'rapid') return d / Math.max(0.05, this.ovR);
    if (e.tip === 'filet') return d / Math.max(0.05, this.ovS);
    return d / Math.max(0.01, this.ovF * (e.avansRot ? this.ovS : 1));
  }
  pozLa(e, u) {
    const pts = e.pts;
    if (!pts) { const r = {}; for (const k in e.b) r[k] = e.a[k] + (e.b[k] - e.a[k]) * u; return r; }
    // parcurgere proporțională cu lungimea (segmentele unui contur au lungimi foarte diferite)
    if (!e._cum) {
      const c = [0], st = this.tip === 'strung';
      for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; c.push(c[i - 1] + (st ? Math.hypot((q.x - p.x) / 2, q.z - p.z) : Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z, ((q.a || 0) - (p.a || 0)) * 0.3))); }
      e._cum = c;
    }
    const c = e._cum, n = pts.length - 1, L = c[n] || 1, tinta = u * L;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= tinta) lo = m; else hi = m; }
    const a = pts[lo], b = pts[lo + 1] || pts[lo], seg = c[lo + 1] - c[lo], t = seg > 1e-12 ? (tinta - c[lo]) / seg : 1, r = {};
    for (const q in b) r[q] = a[q] + (b[q] - a[q]) * t;
    return r;
  }
  // punctele traseului între parametrii u0 și u1 (capetele + vârfurile dintre ele)
  puncteIntre(e, u0, u1, p0, p1) {
    if (!e._cum) this.pozLa(e, 0);
    const c = e._cum, n = c.length - 1, L = c[n] || 1, out = [p0];
    let lo = 0, hi = n; const t0 = u0 * L; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= t0) lo = m; else hi = m; }
    for (let k = lo + 1; k < n && c[k] < u1 * L - 1e-9; k++) if (c[k] > t0 + 1e-9) out.push(e.pts[k]);
    out.push(p1);
    return out;
  }
  alarm(msg, crash) { this.alarma = { msg, crash, ln: this.ln }; this.stare = 'alarma'; this.rpm = 0; this.dir = 0; }
  // taie de la p0 la p1 (poziții program); întoarce volumul
  taieSegment(p0, p1, e) {
    const sc = this.scl(); if (!sc || !this.mat) return 0;
    let vol = 0;
    if (this.tip === 'strung' && e.tip === 'filet') {
      const pas = Math.max(0.2, e.fr || sc.p || 1.5), z0 = e.a.z, za = Math.min(p0.z, p1.z), zb = Math.max(p0.z, p1.z);
      const sct = { ...sc, p: pas };
      for (let k = Math.ceil((za - z0) / pas - 1e-9); k * pas + z0 <= zb + 1e-9; k++) {
        const z = z0 + k * pas, t = Math.abs(p1.z - p0.z) > 1e-9 ? (z - p0.z) / (p1.z - p0.z) : 1;
        vol += this.mat.taie(sct, (p0.x + (p1.x - p0.x) * t) / 2, z);
      }
      return vol;
    }
    if (this.tip === 'strung') {
      const L = Math.hypot((p1.x - p0.x) / 2, p1.z - p0.z), n = Math.max(1, Math.ceil(L / (this.mat.dz * 2)));
      for (let k = 1; k <= n; k++) {
        const t = k / n, r = (p0.x + (p1.x - p0.x) * t) / 2, z = p0.z + (p1.z - p0.z) * t;
        const col = sc.tip === 'burghiu' ? this.mat.coliziune(sc.d / 2, z) : this.mat.coliziune(Math.max(0, r), z);
        if (col) { this.alarm(col + ' (scula T' + this.scula + ')', true); return vol; }
        vol += this.mat.taie(sc, r, z);
      }
      return vol;
    }
    const q0 = this.varf(p0, e), q1 = this.varf(p1, e), m = this.mat;
    const L = Math.hypot(q1.x - q0.x, q1.y - q0.y, q1.z - q0.z), da = Math.abs((q1.a || 0) - (q0.a || 0)) * RAD * (m.H / 2 + 5);
    const n = Math.max(1, Math.ceil(Math.max(L, da) / (m.res * 0.6)));
    for (let k = 1; k <= n; k++) {
      const t = k / n, p = { x: q0.x + (q1.x - q0.x) * t, y: q0.y + (q1.y - q0.y) * t, z: q0.z + (q1.z - q0.z) * t }, a = (q0.a || 0) + ((q1.a || 0) - (q0.a || 0)) * t;
      const tp = m.inPiesa(p, a), c = Math.cos(-a * RAD), s = Math.sin(-a * RAD);
      const ax = { x: 0, y: -s, z: c };
      const r = m.taie(sc, tp, ax, k % 3 === 0 || k === n); vol += r.vol;
      if (r.coada > 3) { this.alarm('Coliziune: port-scula / coada sculei T' + this.scula + ' atinge piesa (lungimea tăietoare e ' + (sc.Lc || '?') + ' mm)', true); return vol; }
      // masa și dispozitivul (mandrina axei A la X<-5 și masa la Z mult sub piesă)
      const col = m.coliziune(tp, sc.D / 2, p);
      if (col) { this.alarm(col + ' (scula T' + this.scula + ')', true); return vol; }
      if (p.z < m.zA - 95) { this.alarm('Coliziune cu masa mașinii (Z ' + r3(p.z) + ')', true); return vol; }
    }
    return vol;
  }
  pas(dt) {
    if (this.stare !== 'ruleaza') { this.racesteSculele(dt, 0); return; }
    let buget = dt, volCadru = 0;
    while (buget > 1e-6 && this.stare === 'ruleaza') {
      const e = this.ev[this.i];
      if (!e) { this.stare = 'gata'; this.terminat = true; break; }
      if (e.ln) {
        if (this.blocUnic && this.ln && e.ln !== this.ln && this.u === 0 && this.oprireLn !== e.ln) { this.oprireLn = e.ln; this.stare = 'pauza'; this.motiv = 'bloc cu bloc'; break; }
        this.ln = e.ln;
      }
      if (e.t === 'alarma') { this.alarm(e.msg, false); break; }
      if (e.t === 'sfarsit') { this.i++; this.stare = 'gata'; this.terminat = true; this.dir = 0; this.rpm = 0; this.racire = false; break; }
      if (e.t === 'ax') { this.rs.aplica(e); this.dir = e.dir; }
      if (e.t === 'racire') this.racire = e.on;
      if (e.t === 'stop') { this.i++; if (!e.opt || this.stopOpt) { this.stare = 'pauza'; this.motiv = e.opt ? 'M01 oprire opțională' : 'M00 oprire program'; this.dir = 0; break; } continue; }
      if (e.t === 'scula') { if (this.u === 0) { this.scula = e.n; } }
      const D = this.durataEv(e);
      if (e.t !== 'mutare' || D <= 1e-6) {
        const rest = D * (1 - this.u);
        if (rest > buget) { this.u += buget / Math.max(D, 1e-9); this.timp += buget; buget = 0; break; }
        buget -= rest; this.timp += rest; this.i++; this.u = 0; this.oprireLn = null; continue;
      }
      const rest = D * (1 - this.u), luat = Math.min(rest, buget);
      const u1 = luat >= rest - 1e-9 ? 1 : this.u + luat / D;
      const p0 = this.pozLa(e, this.u), p1 = this.pozLa(e, u1);
      this.f = e.tip === 'rapid' ? 0 : 1;
      // pe un contur (profil, arc) tăierea urmează vârfurile traseului, nu coarda dintre cele două poziții ale cadrului
      let vol = 0;
      if (e.pts && e.pts.length > 2) { const P = this.puncteIntre(e, this.u, u1, p0, p1); for (let q = 1; q < P.length && this.stare !== 'alarma'; q++) vol += this.taieSegment(P[q - 1], P[q], e); }
      else vol = this.taieSegment(p0, p1, e);
      if (this.stare === 'alarma') { this.poz = p1; break; }
      if (vol > 0.5 && !this.dir) { this.alarm('Scula T' + this.scula + ' a atins piesa cu axul principal oprit — ruptură de sculă!', true); this.poz = p1; break; }
      if (e.tip === 'rapid' && vol > 2) { this.alarm('Coliziune: avans RAPID (G00) în material cu scula T' + this.scula + '!', true); this.poz = p1; break; }
      volCadru += vol; this.volTot += vol;
      if (vol > 0) this.notaAschiere(vol, e);
      this.poz = p1; this.u = u1; this.timp += luat; buget -= luat;
      if (u1 >= 1) { this.i++; this.u = 0; this.oprireLn = null; }
    }
    // turația curentă
    const D = this.tip === 'strung' ? Math.abs(this.poz.x) : 0;
    this.rpm = this.stare === 'alarma' ? 0 : this.rs.rpmLaD(D) * this.ovS * (this.dir ? 1 : 0);
    { const sc = this.scl(); const Dv = this.tip === 'strung' ? D : sc && sc.D ? sc.D : 0; this.vc = Math.PI * Dv * this.rpm / 1000; }
    const mrr = dt > 0 ? volCadru / dt : 0;
    this.mrr = mrr; this.mrrMed = this.mrrMed * 0.85 + mrr * 0.15;
    this.racesteSculele(dt, mrr);
  }
  // ce se întâmplă cu așchia: volumul afânat din tavă, forma ei, rugozitatea suprafeței
  notaAschiere(vol, e) {
    const mat = CNC.MATERIALE[this.cfg.material] || CNC.MATERIALE.otel, sc = this.scl() || {};
    let fRev = 0, lung = false;
    if (this.tip === 'strung') {
      fRev = e.fr ? 0 : e.avansRot ? e.f * this.ovF : this.rpm > 1 ? e.f * this.ovF / this.rpm : 0;
      lung = mat.fRupe > 0 && fRev > 0 && fRev < mat.fRupe && sc.tip !== 'burghiu' && sc.tip !== 'filet';
      if (sc.rn > 0 && fRev > 0) {
        let ra = CNC.rugozitate(fRev, sc.rn) * (1 + Math.min(1.5, (this.uzura[this.scula] || 0) / 100) * 0.8);
        if (this.cfg.material === 'aluminiu' && this.vc > 0 && this.vc < 150) ra *= 1.6; // tăiș depus la viteză mică
        ra = Math.max(0.2, ra); this.ra = ra; this.raScula[this.scula] = ra; this.raFin = ra;
      }
    } else {
      const fz = this.rpm > 1 ? e.f * this.ovF / this.rpm / Math.max(1, sc.z || 2) : 0;
      lung = this.cfg.material !== 'alama' && fz > 0 && fz < 0.02;
    }
    this.spanVol += vol * (mat.afanare || 10) * (lung ? 2.5 : 1);
    this.formaSpan = lung ? (mat.forma === 'panglica' ? 'panglica' : 'spirala') : mat.forma || 'c';
    if (lung && this.stare === 'ruleaza') {
      const k = this.scula; this.spanLung[k] = (this.spanLung[k] || 0) + vol;
      if (this.spanLung[k] > 3000 && !this.avert.includes('span' + k)) {
        this.avert.push('span' + k);
        this.avertNou = 'Șpan lung la T' + k + (this.tip === 'strung' ? ' (avans ' + fRev.toFixed(2) + ' < ' + mat.fRupe + ' mm/rot)' : '') + ': nu se rupe și se încâlcește pe piesă — mărește avansul sau folosește plăcuță cu spărgător de șpan.';
      }
    }
  }
  racesteSculele(dt, mrr) {
    const mat = CNC.MATERIALE[this.cfg.material] || CNC.MATERIALE.otel;
    const P = mrr * mat.kc; // W
    this.sarcina = this.sarcina * 0.8 + (P / (this.M.putere * 1000) * 100) * 0.2;
    if (this.stare === 'ruleaza' && this.sarcina > (this.sarcinaMax || 0)) this.sarcinaMax = this.sarcina;
    if (this.stare === 'ruleaza' && this.sarcina > 135) this.alarm('Suprasarcină ax principal (' + Math.round(this.sarcina) + '%) — așchiere prea adâncă sau avans prea mare.', true);
    for (const k of Object.keys(this.temp).concat(this.scula ? [String(this.scula)] : [])) {
      let T = this.temp[k] != null ? this.temp[k] : 22;
      const activ = String(this.scula) === k;
      const rac = this.racire && activ ? 0.9 : 0.15;
      const caldura = activ ? P * 0.022 : 0;
      T += (caldura - (T - 22) * rac) * Math.min(dt, 0.5);
      this.temp[k] = clamp(T, 22, 1100);
      if (T > 450) this.uzura[k] = (this.uzura[k] || 0) + (T - 450) / 400 * dt * 0.6;
      // uzura normală (Taylor): cât timp scula așchiază, muchia își consumă viața după viteza de așchiere
      if (activ && mrr > 0.5 && this.vc > 1) { const sc = this.scl() || {}; this.uzura[k] = (this.uzura[k] || 0) + dt / 60 / CNC.viataMuchie(mat, this.vc, sc.tip) * 100; }
      if (activ && this.stare === 'ruleaza') {
        if (T > 620 && !this.avert.includes('cald' + k)) { this.avert.push('cald' + k); this.avertNou = 'Scula T' + k + ' e supraîncălzită (' + Math.round(T) + ' °C) — pornește emulsia (M08) sau scade turația.'; }
        if ((this.uzura[k] || 0) >= 100 && T > 450) this.alarm('Scula T' + k + ' s-a uzat complet (supraîncălzire prelungită).', true);
        else if ((this.uzura[k] || 0) >= 80 && !this.avert.includes('uzura' + k)) { this.avert.push('uzura' + k); this.avertNou = 'Muchia sculei T' + k + ' e uzată ' + Math.round(this.uzura[k]) + '% — pregătește o plăcuță nouă (suprafața iese tot mai aspră).'; }
      }
    }
  }
  // rulează tot fără animație (pentru „rezultat instant” și analiză)
  ruleazaTot(maxSec = 6) {
    const t0 = Date.now(); this.stare = 'ruleaza'; this.blocUnic = false; this.stopOpt = false;
    while (this.stare === 'ruleaza' && Date.now() - t0 < maxSec * 1000) this.pas(0.5);
    return this.stare;
  }
}
CNC.Simulator = Simulator;

// ======================================================================== exemple
// fluxuri de lucru: aceeași piesă trece prin mai multe mașini (OP10 strung → OP20 freză 4 axe)
// OP20 primește piesa strunjită (CNC.semifDinStrung); semif de la OP20 e doar rezerva dacă OP10 n-a rulat
CNC.FLUXURI = [
  { id: 'ax-plate', nume: 'Ax cu plate, gaură transversală și gravură', material: 'aluminiu',
    descriere: 'OP10 pe strung: planare, degroșare, finisare, canal de degajare și retezare. OP20 pe freza 4 axe: piesa e prinsă pe axa A, două plate la 180°, gaură transversală Ø5 și gravura „CNC” pe plată.',
    pasi: [
      { op: 'OP10', tip: 'strung', nume: 'OP10 · Ax Ø36/Ø24 strunjit', semif: { D: 40, L: 110, iesire: 85 }, cod:
`O1101 (OP10 AX CU PLATE - STRUNJIRE)
(SEMIFABRICAT ALUMINIU D40 X 110, IESIRE 85)
(URMEAZA OP20 PE FREZA 4 AXE)
G50 S3500
N1 (PLANARE + DEGROSARE - T01 CNMG 80 R0.8)
T010101
G96 S350 M03
G00 X44 Z0 M08
G01 X-1.6 F0.2
G00 Z2
X44
G85 NAT1 D2 F0.25 U0.4 W0.1
NAT1 G81
G00 X20
G01 X24 Z-2
Z-25
X32
X36 Z-27
Z-76
X42
G80
G00 X200 Z150
N2 (FINISARE - T02 CNMG R0.4)
T020202
G96 S420 M03
G00 X44 Z2
G87 NAT1 F0.08
G00 X200 Z150
N3 (CANAL DEGAJARE 2 MM - T08)
T080808
G96 S220 M03
G00 X28 Z-24.9
G01 X21 F0.05
G00 X28
G00 X200 Z150
N4 (RETEZARE LA 75 - T09)
T090909
G96 S180 M03
G00 X44 Z-78
G01 X-1 F0.06
G00 X44
G00 X200 Z150 M09
M05
M30
` },
      { op: 'OP20', tip: 'freza', nume: 'OP20 · Plate, gaură, gravură (axa A)', semif: { forma: 'cilindru', L: 75, D: 36, prindere: 'axaA' }, cod:
`O2101 (OP20 AX CU PLATE - FREZARE 4 AXE)
(PIESA DIN OP10 PRINSA PE AXA A)
(ORIGINE: X0 CAPATUL PRINS, Y0 PE AXA, Z0 SUS PE D36)
G15 H1
N1 (DOUA PLATE LA 180 GRADE - T02 FREZA D10)
T2 M06
G56 H2
S9000 M03
M08
VC1=0
NPLAT G00 Z20
G00 A=VC1
G00 X40 Y-17 Z5
G00 Z-3
G01 Y-6 F900
X17 F1500
Y0
X40
Y6
X17
Y17
G00 Z20
VC1=VC1+180
IF [VC1 LT 360] NPLAT
N2 (CENTRARE PENTRU GAURA TRANSVERSALA - T03)
T3 M06
G56 H3
S6000 M03
G00 A90
G00 X63 Y0 Z10
G81 Z-7.5 R-4 F300
G80
G00 Z20
N3 (GAURA TRANSVERSALA D5 - BURGHIU T12)
T12 M06
G56 H12
S7000 M03
G00 X63 Y0 Z10
G83 Z-32.5 R-4 Q3 F400
G80
G00 Z20
N4 (GRAVURA CNC PE PLATA - T10 GRAVARE V60)
T10 M06
G56 H10
S12000 M03
G00 A0
G00 X24 Y3 Z5
G01 Z-3.3 F200
X20 F600
Y-3
X24
G00 Z-1
G00 X26 Y-3
G01 Z-3.3 F200
Y3 F600
X30 Y-3
Y3
G00 Z-1
G00 X36 Y3
G01 Z-3.3 F200
X32 F600
Y-3
X36
G00 Z20 M09
M05
G00 Z100 A0
M30
` },
    ] },
];

CNC.EXEMPLE = [
  { id: 'arbore', tip: 'strung', nume: 'Arbore în trepte cu filet M20', semif: { D: 50, L: 110, iesire: 85 }, material: 'otel', cod:
`O1001 (ARBORE IN TREPTE CU FILET M20X1.5)
(SEMIFABRICAT OTEL C45 D50 X 110, IESIRE 85)
G50 S3000
N1 (PLANARE + DEGROSARE)
T010101
G96 S200 M03
G00 X54 Z0 M08
G01 X-1.6 F0.2
G00 Z2
X54
G85 NAT1 D2.5 F0.28 U0.4 W0.1
NAT1 G81
G00 X14
G01 X20 Z-1
Z-25
X26
X30 Z-27
Z-45
G02 X40 Z-50 L5
G01 Z-62
X46 Z-65
Z-75
X52
G80
G00 X200 Z150 M09
N2 (FINISARE)
T030303
G96 S250 M03
G00 X54 Z2 M08
G87 NAT1 F0.1
G00 X200 Z150
N3 (FILETARE M20X1.5)
T070707
G97 S900 M03
G00 X24 Z5
G71 X18.16 Z-22 B60 D0.35 H0.92 F1.5
G00 X200 Z150
N4 (RETEZARE)
T090909
G96 S120 M03
G00 X54 Z-78
G01 X-1 F0.08
G00 X54
G00 X200 Z150 M09
M05
M30
` },
  { id: 'bucsa', tip: 'strung', nume: 'Bucșă găurită și alezată', semif: { D: 60, L: 70, iesire: 50 }, material: 'alama', cod:
`O1002 (BUCSA ALAMA)
G50 S2500
N1 T010101 (PLANARE)
G96 S220 M03
G00 X64 Z0 M08
G01 X-1.6 F0.15
G00 Z2
X64
G01 X56 F0.25
Z-40
G00 X64 Z2
N2 T050505 (BURGHIU D12)
G97 S1100 M03
G00 X0 Z5
G74 Z-45 K8 F0.12
G00 X0 Z50
X200 Z150
N3 T060606 (ALEZARE INTERIOARA)
G96 S160 M03
G00 X12 Z2
G01 X18 F0.15
Z-30
X16
G00 Z2
X21
G01 Z-20 F0.12
X19
G00 Z5
X200 Z150 M09
M05
M30
` },
  { id: 'placa', tip: 'freza', nume: 'Placă cu buzunar și găuri', semif: { forma: 'bloc', L: 120, W: 80, H: 30 }, material: 'aluminiu', cod:
`O2001 (PLACA ALUMINIU 120X80X30)
(ORIGINE: X0 FATA STANGA, Y0 MIJLOC, Z0 FATA DE SUS)
G15 H1
N1 (PLANARE)
T1 M06
G56 H1
S3000 M03
G00 X-30 Y-20 Z20 M08
Z-1
G01 X150 F1200
G00 Y20
G01 X-30
G00 Z50
N2 (BUZUNAR 60X40 ADANC 8)
T2 M06
G56 H2
S8000 M03
G00 X60 Y0 Z5
VC1=-3
NBUZ G01 Z=VC1 F300
G01 X35 Y-15 F1500
X85
Y-7.5
X35
Y0
X85
Y7.5
X35
Y15
X85
Y-15
X35
Y15
X60 Y0
VC1=VC1-3
IF [VC1 GE -9] NBUZ
G00 Z50
N3 (GAURI 4X D8.5)
T4 M06
G56 H4
S2500 M03
G00 X15 Y-25 Z20
G83 Z-24 R3 Q6 F250
X105
Y25
X15
G80
G00 Z100 M09
M05
M30
` },
  { id: 'hexagon', tip: 'freza', nume: 'Hexagon pe axa a 4-a', semif: { forma: 'cilindru', L: 100, D: 50 }, material: 'otel', cod:
`O2002 (HEXAGON CHEIE 36 PE AXA A)
(SEMIFABRICAT D50 L100, ORIGINE Z0 SUS PE CILINDRU)
G15 H1
T2 M06
G56 H2
S2600 M03
M08
VC1=0
NFATA G00 Z30
G00 A=VC1
VC2=-16
NTREC G00 X110 Y=VC2 Z5
G00 Z-7
G01 X20 F400
G00 Z5
VC2=VC2+8
IF [VC2 LE 17] NTREC
VC1=VC1+60
IF [VC1 LT 360] NFATA
G00 Z100 A0 M09
M05
M30
` },
  { id: 'razvan', tip: 'freza', nume: 'Placă „RĂZVAN” gravată pe 4 axe', semif: { forma: 'bloc', L: 140, W: 50, H: 20, prindere: 'axaA' }, material: 'aluminiu', cod:
`O2010 (PLACA RAZVAN - GRAVURA PE 4 AXE)
(BLOC ALUMINIU 140X50X20 PRINS PE AXA A)
(ORIGINE: X0 FATA STANGA, Y0 MIJLOC, Z0 SUS)
G15 H1
N1 (PLANARE FATA DE SUS 0.5)
T1 M06
G56 H1
S3200 M03
M08
G00 X170 Y-12 Z10
G00 Z-0.5
G01 X32 F1000
G00 Z10
G00 X170 Y12
G00 Z-0.5
G01 X32 F1000
G00 Z20
N2 (GRAVURA RAZVAN)
T3 M06
G56 H3
S9000 M03
M08
G00 X15 Y-13 Z10
G00 Z2
G00 X13.0 Y-13.0
G01 Z-1.2 F150
X13.0 Y11.0 F450
X24.0 Y11.0 F450
X28.0 Y7.0 F450
X28.0 Y3.0 F450
X24.0 Y-1.0 F450
X13.0 Y-1.0 F450
G00 Z2
G00 X21.0 Y-1.0
G01 Z-1.2 F150
X28.0 Y-13.0 F450
G00 Z2
G00 X33.0 Y-13.0
G01 Z-1.2 F150
X40.5 Y11.0 F450
X48.0 Y-13.0 F450
G00 Z2
G00 X36.2 Y-3.0
G01 Z-1.2 F150
X44.8 Y-3.0 F450
G00 Z2
G00 X37.0 Y17.0
G01 Z-1.2 F150
X38.5 Y15.0 F450
X40.5 Y14.3 F450
X42.5 Y15.0 F450
X44.0 Y17.0 F450
G00 Z2
G00 X53.0 Y11.0
G01 Z-1.2 F150
X68.0 Y11.0 F450
X53.0 Y-13.0 F450
X68.0 Y-13.0 F450
G00 Z2
G00 X73.0 Y11.0
G01 Z-1.2 F150
X80.5 Y-13.0 F450
X88.0 Y11.0 F450
G00 Z2
G00 X93.0 Y-13.0
G01 Z-1.2 F150
X100.5 Y11.0 F450
X108.0 Y-13.0 F450
G00 Z2
G00 X96.2 Y-3.0
G01 Z-1.2 F150
X104.8 Y-3.0 F450
G00 Z2
G00 X113.0 Y-13.0
G01 Z-1.2 F150
X113.0 Y11.0 F450
X128.0 Y-13.0 F450
X128.0 Y11.0 F450
G00 Z2
G00 Z40
N3 (INTOARCERE PE AXA A - FATA A DOUA)
G00 A180
G00 Z2
G00 X18 Y-20
G01 Z-0.8 F150
X132 Y-20 F450
X132 Y20 F450
X18 Y20 F450
X18 Y-20 F450
G00 Z2
G00 X62.0 Y8.0
G01 Z-1.0 F150
X58.0 Y12.0 F450
X51.0 Y12.0 F450
X47.0 Y8.0 F450
X47.0 Y-8.0 F450
X51.0 Y-12.0 F450
X58.0 Y-12.0 F450
X62.0 Y-8.0 F450
G00 Z2
G00 X67.0 Y-12.0
G01 Z-1.0 F150
X67.0 Y12.0 F450
X82.0 Y-12.0 F450
X82.0 Y12.0 F450
G00 Z2
G00 X102.0 Y8.0
G01 Z-1.0 F150
X98.0 Y12.0 F450
X91.0 Y12.0 F450
X87.0 Y8.0 F450
X87.0 Y-8.0 F450
X91.0 Y-12.0 F450
X98.0 Y-12.0 F450
X102.0 Y-8.0 F450
G00 Z2
G00 Z40
G00 A0
G00 Z100 M09
M05
M30
` },
  { id: 'trofeu', tip: 'strung', nume: 'Trofeu comic (cadou de atelier)', semif: { D: 50, L: 140, iesire: 120 }, material: 'alama', cod:
`O1013 (TROFEU COMIC - CADOU DE ATELIER)
(SEMIFABRICAT ALAMA D50 X 140, IESIRE 120)
G50 S3000
N1 (PLANARE + DEGROSARE CNMG)
T010101
G96 S220 M03
G00 X54 Z0 M08
G01 X-1.6 F0.2
G00 Z2
X54
G85 NTR1 D2 F0.25 U0.6 W0.1
NTR1 G81
G00 X0
G01 Z0
G03 X30 Z-15 L15
G01 X34 Z-26
Z-84
X44 Z-92
Z-100
X48 Z-102
Z-112
X52
G80
G00 X200 Z150
N2 (PROFILARE GULER + FINISARE VNMG 35)
T030303
G96 S260 M03
G00 X54 Z2 M08
G85 NTR2 D1.5 F0.15 U0.2 W0.05
NTR2 G81
G00 X0
G01 Z0
G03 X30 Z-15 L15
G01 X34 Z-26
X27 Z-30
X28 Z-80
G02 X44 Z-92 L12
G01 Z-100
X48 Z-102
Z-112
X52
G80
G87 NTR2 F0.08
G00 X200 Z150
N3 (RETEZARE LA 108)
T090909
G96 S130 M03
G00 X54 Z-111
G01 X-1 F0.06
G00 X54
G00 X200 Z150 M09
M05
M30
` },
  { id: 'greseli', tip: 'strung', nume: 'Program cu greșeli (demo coliziune)', semif: { D: 40, L: 80, iesire: 60 }, material: 'otel', cod:
`O1099 (PROGRAM CU GRESELI - VEZI CE PRINDE SIMULATORUL)
T010101
G96 S180 M03
(LIPSESTE G50 S - LIMITA DE TURATIE)
G00 X44 Z2
G01 X36 F0.25
Z-30
G00 X30
G00 Z-10 (RAPID IN MATERIAL!)
M30
` },
];

if (typeof module !== 'undefined' && module.exports) module.exports = CNC;
else G.CNC = CNC;
})(typeof window !== 'undefined' ? window : globalThis);
