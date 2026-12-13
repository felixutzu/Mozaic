'use strict';
(function (G) {
// Gravură de text pentru freză (Okuma OSP): font de o singură linie (majuscule, cifre, diacritice românești)
// și generatorul de G-code. Literele sunt calculate aici, nu desenate de LLM, ca să iasă corecte.
// Grila unei litere: lățime 0..4 (unele 5), înălțime 0..6 (majuscula); accentele urcă până la 8, virgula de la Ș/Ț coboară la -2.
const F = {
  A: '0,0 0,4 2,6 4,4 4,0|0,3 4,3', B: '0,0 0,6 3,6 4,5 4,4 3,3 0,3|3,3 4,2 4,1 3,0 0,0', C: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1',
  D: '0,0 0,6 2.5,6 4,4.5 4,1.5 2.5,0 0,0', E: '4,6 0,6 0,0 4,0|0,3 3,3', F: '4,6 0,6 0,0|0,3 3,3', G: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2,3',
  H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '1,6 3,6|2,6 2,0|1,0 3,0', J: '1,6 4,6|3,6 3,1 2,0 1,0 0,1', K: '0,0 0,6|4,6 0,2|1.4,3.4 4,0',
  L: '0,6 0,0 4,0', M: '0,0 0,6 2,3 4,6 4,0', N: '0,0 0,6 4,0 4,6', O: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',
  P: '0,0 0,6 3,6 4,5 4,4 3,3 0,3', Q: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|2.5,1.5 4,-0.5', R: '0,0 0,6 3,6 4,5 4,4 3,3 0,3|2,3 4,0',
  S: '4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1', T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', V: '0,6 2,0 4,6',
  W: '0,6 1,0 2,4 3,0 4,6', X: '0,0 4,6|0,6 4,0', Y: '0,6 2,3 4,6|2,3 2,0', Z: '0,6 4,6 0,0 4,0',
  0: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|0.5,0.8 3.5,5.2', 1: '1,5 2,6 2,0|1,0 3,0', 2: '0,5 1,6 3,6 4,5 4,4 0,0 4,0',
  3: '0,5 1,6 3,6 4,5 4,4 3,3 1.5,3|3,3 4,2 4,1 3,0 1,0 0,1', 4: '3,0 3,6 0,2 4,2', 5: '4,6 0,6 0,3.5 3,3.5 4,2.5 4,1 3,0 1,0 0,1',
  6: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2 3,3 0,3', 7: '0,6 4,6 1.5,0', 8: '1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3',
  9: '0,1 1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,4 1,3 4,3',
  '.': '1.8,0 2.2,0 2.2,0.4 1.8,0.4 1.8,0', ',': '2.2,0.4 2.2,0 1.6,-1', '!': '2,6 2,1.8|2,0.4 2,0', '?': '0,5 1,6 3,6 4,5 4,4 2,2.5 2,1.6|2,0.4 2,0',
  '-': '1,3 3,3', '+': '0.5,3 3.5,3|2,1.5 2,4.5', '/': '0,0 4,6', ':': '2,4 2,3.6|2,0.4 2,0', '\'': '2,6 2,4.5', '"': '1.3,6 1.3,4.5|2.7,6 2.7,4.5',
  '(': '3,6 2,5 1.5,3 2,1 3,0', ')': '1,6 2,5 2.5,3 2,1 1,0', '&': '4,0 1,4.5 1,5.5 1.5,6 2.5,6 3,5.5 3,4.5 0,2 0,1 1,0 2,0 4,2.5',
  '#': '1,0 1.6,6|2.6,0 3.2,6|0,2 4,2|0,4 4,4', '=': '0.5,2 3.5,2|0.5,4 3.5,4', '*': '2,1.5 2,4.5|0.7,2.2 3.3,3.8|0.7,3.8 3.3,2.2',
};
const ACCENT = { brev: '1,7.9 1.4,7 2.6,7 3,7.9', circ: '1,6.9 2,7.9 3,6.9', virgula: '2,-0.6 2,-1 1.5,-2' };
const DIACR = { 'Ă': ['A', 'brev'], 'Â': ['A', 'circ'], 'Î': ['I', 'circ'], 'Ș': ['S', 'virgula'], 'Ş': ['S', 'virgula'], 'Ț': ['T', 'virgula'], 'Ţ': ['T', 'virgula'] };
const LAT = 4, SP = 1.6, SPATIU = 3; // lățimea literei, spațiul dintre litere și lățimea unui spațiu (în unități de grilă)
const parsa = s => s.split('|').map(l => l.trim().split(/\s+/).map(p => p.split(',').map(Number)));

// textul → majuscule; diacriticele românești se păstrează; ce nu are literă în font se înlocuiește cu „?”
function normalizeaza(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('ro-RO')
    .replace(/[ÁÀÄ]/g, 'A').replace(/[ÉÈËÊ]/g, 'E').replace(/[ÓÒÖÔ]/g, 'O').replace(/[ÚÙÜÛ]/g, 'U').replace(/[„”“]/g, '"').replace(/[‘’]/g, '\'').replace(/[–—]/g, '-');
}
const cunoscut = c => c === ' ' || F[c] || DIACR[c];
// liniile textului, în unități de grilă: { trasee: [[[x,y],...]], lat, sus, jos }
function traseeText(text) {
  const t = normalizeaza(text);
  const trasee = []; let x = 0, sus = 6, jos = 0, primul = true;
  for (const c0 of t) {
    const c = cunoscut(c0) ? c0 : '?';
    if (c === ' ') { x += SPATIU; continue; }
    if (!primul) x += SP; primul = false;
    const [baza, acc] = DIACR[c] || [c, null];
    for (const l of parsa(F[baza])) trasee.push(l.map(([a, b]) => [a + x, b]));
    if (acc) { for (const l of parsa(ACCENT[acc])) trasee.push(l.map(([a, b]) => [a + x, b])); if (acc === 'virgula') jos = Math.min(jos, -2); else sus = Math.max(sus, 8); }
    for (const l of parsa(F[baza])) for (const [, b] of l) jos = Math.min(jos, b);
    x += LAT;
  }
  return { text: t, trasee, lat: x, sus, jos, necunoscute: [...new Set([...t].filter(c => !cunoscut(c)))] };
}

const n3 = v => { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toFixed(3).replace(/\.?0+$/, '') || '0'; };
const fx = v => { const s = n3(v); return s.includes('.') ? s : s + '.'; }; // Okuma: punct zecimal mereu

// Blocul G-code pentru o gravură, pe freză.
// g: { text, inaltime (mm, a majusculei), x, y (centrul textului, în originea piesei), z (suprafața), adancime, a (unghiul axei A) }
// o: { scula (nr. gravorului), rpm, avans, avansZ, siguranta (Z de deplasare) }
function gcodeGravura(g, o = {}) {
  const tr = traseeText(g.text);
  if (!tr.trasee.length) return { cod: '', eroare: 'textul nu are nicio literă' };
  const k = (g.inaltime || 8) / 6; // mm pe unitatea de grilă
  const cx = g.x - tr.lat * k / 2, cy = g.y - (tr.sus + tr.jos) / 2 * k; // (x, y) = centrul textului, cu tot cu accente
  const z = g.z || 0, zt = z - Math.abs(g.adancime || 0.3), zs = z + (o.siguranta || 2), zr = z + 25;
  const T = o.scula || 3, F_ = o.avans || 500, FZ = o.avansZ || 150;
  const L = [];
  L.push('(GRAVURA "' + tr.text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()"]/g, '') + '" - H' + n3(g.inaltime || 8) + ' ADANCIME ' + n3(Math.abs(g.adancime || 0.3)) + (g.a ? ' PE A' + n3(g.a) : '') + ')');
  L.push('T' + T + ' M06', 'G56 H' + T, 'S' + Math.round(o.rpm || 9000) + ' M03', 'M08');
  L.push('G00 Z' + fx(zr));
  if (g.a != null) L.push('G00 A' + fx(g.a));
  let px = null, py = null, jos = false;
  for (const l of tr.trasee) {
    const p = l.map(([a, b]) => [cx + a * k, cy + b * k]);
    const [x0, y0] = p[0];
    if (!(jos && Math.hypot(x0 - px, y0 - py) < 0.01)) {
      if (jos) L.push('G00 Z' + fx(zs));
      L.push('G00 X' + fx(x0) + ' Y' + fx(y0));
      if (px === null) L.push('G00 Z' + fx(zs));
      L.push('G01 Z' + fx(zt) + ' F' + Math.round(FZ));
      jos = true;
    }
    let primul = true;
    for (const [x, y] of p.slice(1)) { L.push('G01 X' + fx(x) + ' Y' + fx(y) + (primul ? ' F' + Math.round(F_) : '')); primul = false; }
    [px, py] = p[p.length - 1];
  }
  L.push('G00 Z' + fx(zr));
  const lat = tr.lat * k, h0 = tr.jos * k, h1 = tr.sus * k;
  return { cod: L.join('\n'), text: tr.text, latime: lat, cutie: { x0: cx, x1: cx + lat, y0: cy + h0, y1: cy + h1 }, necunoscute: tr.necunoscute };
}

// Program complet de rezervă pentru o placă (bloc) cu gravuri: planarea feței de sus + gravurile.
// p: { L, W, H, material, gravuri: [...], planare: mm }
function programPlaca(p, o = {}) {
  const L = p.L, W = p.W, pl = p.planare != null ? p.planare : 0.3;
  const rpm = { aluminiu: [3200, 9000], alama: [2200, 8000], plastic: [3000, 9000], otel: [1100, 4500], inox: [800, 3200] }[p.material] || [2000, 7000];
  const out = ['O3000 (' + (p.titlu || 'PLACA GRAVATA').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()]/g, '').toUpperCase().slice(0, 40) + ')',
    '(SEMIFABRICAT ' + n3(L) + 'X' + n3(W) + 'X' + n3(p.H) + ' ' + String(p.material || '').toUpperCase() + ')', '(ORIGINE: X0 FATA STANGA, Y0 MIJLOC, Z0 SUS)', 'G15 H1'];
  if (pl > 0) {
    out.push('N1 (PLANARE FATA DE SUS ' + n3(pl) + ')', 'T1 M06', 'G56 H1', 'S' + rpm[0] + ' M03', 'M08');
    const treceri = Math.max(1, Math.ceil(W / 35));
    for (let i = 0; i < treceri; i++) {
      const y = treceri === 1 ? 0 : -W / 2 + 10 + i * (W - 20) / (treceri - 1);
      out.push('G00 X' + fx(L + 30) + ' Y' + fx(y), 'G00 Z' + fx(-pl), 'G01 X' + fx(p.prindere === 'axaA' ? 20 : -30) + ' F1000', 'G00 Z5');
    }
    out.push('G00 Z50');
  }
  let n = 2; const info = [];
  for (const g0 of p.gravuri || []) {
    const g = { ...g0 }; if (g.z == null) g.z = !g.a || Math.abs(g.a) % 360 === 0 ? -pl : 0;
    const r = gcodeGravura(g, { rpm: rpm[1], avans: p.material === 'otel' || p.material === 'inox' ? 250 : 500, ...o });
    if (!r.cod) continue;
    out.push('N' + n++ + ' ' + r.cod.split('\n')[0], ...r.cod.split('\n').slice(1)); info.push(r);
  }
  out.push('G00 Z100 M09', 'G00 A0', 'M05', 'M30');
  return { cod: out.join('\n') + '\n', gravuri: info };
}

const API = { traseeText, gcodeGravura, programPlaca, normalizeaza };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.CNCGravura = API;
})(typeof window !== 'undefined' ? window : globalThis);
