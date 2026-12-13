'use strict';
// Găsește: organizarea pozelor — momente (pe zile/luni), duplicate (dHash) și poze neclare (claritate).
const PRAG_NECLAR = 100;   // calibrat: poze reale 153..3600, aceeași poză cu blur sigma 8 = 95
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

const poza = (c, f) => ({ cale: c, nume: c.slice(c.lastIndexOf('/') + 1), descriere: f.descriere || '', etichete: f.etichete || [], data: f.data || null });
const pozele = fisiere => Object.entries(fisiere).filter(([, f]) => f.tip === 'poza');

function momente(fisiere) {
  const zile = new Map();
  for (const [c, f] of pozele(fisiere)) {
    const z = String(f.data || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(z)) continue;
    if (!zile.has(z)) zile.set(z, []);
    zile.get(z).push(poza(c, f));
  }
  const grupe = new Map();   // cheie (zi sau lună) → { cheie, titlu, poze }
  for (const [z, ps] of zile) {
    const [a, l, d] = z.split('-');
    const luna = LUNI[+l - 1];
    const zi = ps.length >= 3;
    const cheie = zi ? z : a + '-' + l;
    if (!grupe.has(cheie)) grupe.set(cheie, { cheie, titlu: zi ? `${+d} ${luna} ${a}` : `${luna} ${a}`, poze: [] });
    grupe.get(cheie).poze.push(...ps);
  }
  const out = [...grupe.values()];
  for (const g of out) g.poze.sort((x, y) => String(y.data).localeCompare(String(x.data)));
  out.sort((x, y) => String(y.poze[0].data).localeCompare(String(x.poze[0].data)));
  return out.map(({ titlu, poze }) => ({ titlu, poze }));
}

const BITI = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
function hamming(a, b) { let d = 0; for (let i = 0; i < 16; i++) d += BITI[parseInt(a[i], 16) ^ parseInt(b[i], 16)]; return d; }
const pop = h => { let n = 0; for (let i = 0; i < 16; i++) n += BITI[parseInt(h[i], 16)]; return n; };

function duplicate(fisiere) {
  // fără imagini aproape uniforme (toate bitii egali): s-ar potrivi cu orice
  const l = pozele(fisiere).filter(([, f]) => typeof f.dhash === 'string' && f.dhash.length === 16 && pop(f.dhash) >= 6 && pop(f.dhash) <= 58);
  const p = l.map((_, i) => i);
  const rad = i => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (hamming(l[i][1].dhash, l[j][1].dhash) <= 6) p[rad(i)] = rad(j);
  }
  const g = new Map();
  l.forEach((e, i) => { const r = rad(i); if (!g.has(r)) g.set(r, []); g.get(r).push(e); });
  const out = [];
  for (const m of g.values()) {
    if (m.length < 2) continue;
    m.sort((a, b) => b[1].size - a[1].size || String(b[1].data).localeCompare(String(a[1].data)));
    out.push({ poze: m.map(([c, f]) => ({ ...poza(c, f), size: f.size })) });
  }
  out.sort((a, b) => b.poze.length - a.poze.length);
  return out;
}

function neclare(fisiere, prag = PRAG_NECLAR) {
  return pozele(fisiere).filter(([, f]) => typeof f.claritate === 'number' && f.claritate < prag)
    .sort((a, b) => a[1].claritate - b[1].claritate).map(([c, f]) => ({ ...poza(c, f), claritate: f.claritate }));
}

module.exports = { momente, duplicate, neclare, PRAG_NECLAR };
