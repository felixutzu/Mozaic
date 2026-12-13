'use strict';
// Căutarea din „Găsește”: normalizare, stemming românesc ușor, BM25 pe câmpuri, prefix pe ultimul cuvânt.
// Pur (fără fișiere, fără rețea) ca să poată fi testat simplu.

const MAP = { 'ă': 'a', 'â': 'a', 'î': 'i', 'ș': 's', 'ş': 's', 'ț': 't', 'ţ': 't', 'á': 'a', 'à': 'a', 'é': 'e', 'è': 'e', 'í': 'i', 'ó': 'o', 'ö': 'o', 'ü': 'u', 'ú': 'u' };
const normalizeaza = s => String(s || '').toLowerCase().replace(/[ăâîșşțţáàéèíóöüú]/g, c => MAP[c]);   // 1 caracter → 1 caracter (păstrează pozițiile)

const STOP = new Set(['de', 'la', 'cu', 'si', 'in', 'pe', 'un', 'o', 'al', 'ai', 'ale', 'din', 'pentru', 'care', 'ce', 'am', 'mi', 'mea', 'imi', 'sa', 'se', 'nu', 'ca', 'fi', 'cu', 'din', 'ma', 'ti', 'fost', 'este', 'sunt', 'despre', 'unde', 'cand', 'cum', 'mele', 'meu', 'lui', 'ei', 'le', 'va', 'au', 'ar', 'dar', 'sau', 'tot', 'mai', 'fara', 'spre']);
// -urile/-uri/-ului lipsesc intenționat: taie «facturi» în «fact»; -ului se obține în două treceri (-i, -ul)
const SUFIXE = ['elor', 'ilor', 'ele', 'ul', 'ua', 'ii', 'le', 'ea', 'ei', 'a', 'e', 'i'];

function stem(t) {
  if (/\d/.test(t)) return t;
  for (let pas = 0; pas < 2; pas++) {
    let taiat = false;
    for (const s of SUFIXE) {
      if (t.length - s.length >= 3 && t.endsWith(s)) { t = t.slice(0, -s.length); taiat = true; break; }
    }
    if (!taiat) break;
  }
  return t;
}

// cuvinte (≥ 2 litere), normalizate, fără cuvinte de legătură, cu stemming
function tokeni(text, { pastreazaStop = false } = {}) {
  const out = [];
  for (const w of normalizeaza(text).split(/[^a-z0-9]+/)) {
    if (w.length < 2) continue;
    if (!pastreazaStop && STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}

const PONDERI = { nume: 3, etichete: 3, rezumat: 2, descriere: 2, text: 1, dir: 1 };
const K1 = 1.2, B = 0.75;

function campuri(cale, f) {
  const i = cale.lastIndexOf('/');
  const nume = (i >= 0 ? cale.slice(i + 1) : cale).replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ');
  return {
    nume,
    dir: i >= 0 ? cale.slice(0, i).replace(/[_\-.\/]+/g, ' ') : '',
    etichete: (f.etichete || []).join(' '),
    rezumat: f.rezumat || '',
    descriere: f.descriere || '',
    text: f.text || '',
  };
}

class Index {
  constructor() { this.chei = []; this.fisiere = {}; this.termeni = new Map(); this.lung = []; this.medie = 1; this.sorted = null; }

  construieste(fisiere) {
    this.fisiere = fisiere || {};
    this.chei = Object.keys(this.fisiere);
    this.termeni = new Map(); this.lung = []; this.sorted = null;
    let total = 0;
    this.chei.forEach((cale, id) => {
      const cm = campuri(cale, this.fisiere[cale]);
      let dl = 0;
      for (const [camp, val] of Object.entries(cm)) {
        if (!val) continue;
        const w = PONDERI[camp];
        for (const t of tokeni(val)) {
          let m = this.termeni.get(t); if (!m) this.termeni.set(t, m = new Map());
          m.set(id, (m.get(id) || 0) + w);
          dl += w;
        }
      }
      this.lung[id] = dl; total += dl;
    });
    this.medie = this.chei.length ? Math.max(1, total / this.chei.length) : 1;
    return this;
  }

  _idf(n) { return Math.log(1 + (this.chei.length - n + 0.5) / (n + 0.5)); }

  // scor BM25 pe o listă de cuvinte brute; ultimul cuvânt primește și potrivire pe prefix. → Map(id → scor)
  scoruri(cuvinte, { prefix = true } = {}) {
    const sc = new Map();
    const adauga = (m, factor) => {
      const idf = this._idf(m.size);
      for (const [id, tf] of m) {
        const nrm = tf * (K1 + 1) / (tf + K1 * (1 - B + B * this.lung[id] / this.medie));
        sc.set(id, (sc.get(id) || 0) + idf * nrm * factor);
      }
    };
    const toate = cuvinte.map(c => normalizeaza(c).replace(/[^a-z0-9]+/g, '')).filter(c => c.length >= 2 && !STOP.has(c));
    toate.forEach((brut, i) => {
      const s = stem(brut);
      const exact = this.termeni.get(s);
      if (exact) adauga(exact, 1);
      if (prefix && i === toate.length - 1 && brut.length >= 3) {
        if (!this.sorted) this.sorted = [...this.termeni.keys()].sort();
        for (const t of this.sorted) {
          if (t !== s && t.startsWith(s) && t.length - s.length <= 6) adauga(this.termeni.get(t), 0.5);
        }
      }
    });
    return sc;
  }
}

function fragment(f, cuvinte) {
  const surse = [f.rezumat, f.descriere, f.text].filter(Boolean);
  const stems = cuvinte.map(c => stem(normalizeaza(c).replace(/[^a-z0-9]+/g, ''))).filter(c => c.length >= 3);
  for (const src of surse) {
    const n = normalizeaza(src);
    let poz = -1;
    for (const s of stems) { const p = n.indexOf(s); if (p >= 0 && (poz < 0 || p < poz)) poz = p; }
    if (poz >= 0) {
      const de = Math.max(0, poz - 70);
      return (de > 0 ? '…' : '') + src.slice(de, de + 190).replace(/\s+/g, ' ').trim();
    }
  }
  const prim = surse[0] || '';
  return prim.slice(0, 200).replace(/\s+/g, ' ').trim();
}

// q: întrebarea; extinse: cuvinte suplimentare (din model); tip: toate|doc|poza; perioada: {de, pana} pe `data`
function cauta(index, q, { extinse = [], tip = 'toate', perioada = null, n = 30 } = {}) {
  const orig = String(q || '').split(/\s+/).filter(Boolean);
  const total = new Map();
  for (const [id, s] of index.scoruri(orig)) total.set(id, s);
  if (extinse.length) for (const [id, s] of index.scoruri(extinse, { prefix: false })) total.set(id, (total.get(id) || 0) + 0.5 * s);
  const rez = [];
  for (const [id, scor] of total) {
    const cale = index.chei[id], f = index.fisiere[cale];
    if (tip !== 'toate' && f.tip !== tip) continue;
    if (perioada) {
      const d = String(f.data || '').slice(0, 10);
      if (perioada.de && d < perioada.de) continue;
      if (perioada.pana && d > perioada.pana) continue;
    }
    rez.push({
      cale, nume: cale.slice(cale.lastIndexOf('/') + 1), tip: f.tip, scor: Math.round(scor * 100) / 100,
      fragment: fragment(f, [...orig, ...extinse]), rezumat: f.rezumat || '', descriere: f.descriere || '',
      etichete: f.etichete || [], data: f.data || null, size: f.size || 0,
    });
  }
  rez.sort((a, b) => b.scor - a.scor || String(b.data).localeCompare(String(a.data)));
  return rez.slice(0, n);
}

module.exports = { normalizeaza, stem, tokeni, Index, cauta, fragment };
