// Scanner — coduri QR și coduri de bare cu camera din spate, din imagini din galerie,
// interpretarea rezultatului (link, Wi‑Fi, contact, e-mail, telefon, SMS, loc, EAN/ISBN, text),
// istoric (în prefs) și generator de coduri QR (window.MZQR din legaturi.js).
// Fără BarcodeDetector se folosește decodorul QR propriu de mai jos (versiunile 1–10, toate nivelurile de corecție).
(() => {
  Object.assign(P, {
    scanner: '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><path d="M6 12h12"/>',
    sc_link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    sc_wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    sc_user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-7 8-7s7 2.5 8 7"/>',
    sc_mail: '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>',
    sc_tel: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    sc_sms: '<path d="M4 4h16v12H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    sc_geo: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    sc_bar: '<path d="M4 5v14M7 5v14M10 5v10M13 5v14M16 5v10M19 5v14M10 18h0M16 18h0"/>',
    sc_book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    sc_txt: '<path d="M5 5h14M12 5v14M9 19h6"/>',
    sc_flash: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    sc_img: '<rect x="3" y="4" width="18" height="16"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>',
    sc_copy: '<rect x="8" y="8" width="13" height="13"/><path d="M16 8V3H3v13h5"/>',
    sc_share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
    sc_qr: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M6 6h1M17 6h1M6 17h1M14 14h3v3M21 14v0M14 21h3M20 17v4M17 17h0"/>',
    sc_pin: '<path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/>',
    sc_more: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
    sc_set: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  });

  // =====================================================================
  // DECODOR QR PROPRIU
  // binarizare adaptivă → pătratele de poziționare → model de aliniere → omografie → grilă →
  // format → demascare → blocuri → Reed–Solomon pe GF(256) → segmente (numeric, alfanumeric, octeți, kanji, ECI)
  // =====================================================================
  const QRD = (() => {
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
    const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
    const div = (a, b) => (a ? EXP[(LOG[a] + 255 - LOG[b]) % 255] : 0);
    const pw = i => EXP[((i % 255) + 255) % 255];

    // corectează blocul pe loc; false dacă sunt prea multe erori
    function rsFix(cw, nsym) {
      const N = cw.length, S = new Array(nsym);
      let bad = false;
      for (let j = 0; j < nsym; j++) { let s = 0; const a = EXP[j]; for (let i = 0; i < N; i++) s = mul(s, a) ^ cw[i]; S[j] = s; if (s) bad = true; }
      if (!bad) return true;
      // Berlekamp–Massey (coeficienți de la gradul 0 în sus)
      let C = [1], B = [1], L = 0, m = 1, b = 1;
      for (let n = 0; n < nsym; n++) {
        let d = S[n];
        for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, S[n - i]);
        if (!d) { m++; continue; }
        const coef = div(d, b), T = C.slice();
        while (C.length < B.length + m) C.push(0);
        for (let i = 0; i < B.length; i++) C[i + m] ^= mul(coef, B[i]);
        if (2 * L <= n) { L = n + 1 - L; B = T; b = d; m = 1; } else m++;
      }
      if (2 * L > nsym) return false;
      // Chien: eroare pe gradul e dacă Λ(α^-e) = 0
      const pos = [];
      for (let e = 0; e < N; e++) {
        const xi = pw(-e); let v = 0;
        for (let i = C.length - 1; i >= 0; i--) v = mul(v, xi) ^ C[i];
        if (!v) pos.push(e);
      }
      if (pos.length !== L) return false;
      // Forney (prima rădăcină a generatorului e α^0): Y = X·Ω(X⁻¹)/Λ'(X⁻¹)
      const Om = new Array(nsym).fill(0);
      for (let i = 0; i < nsym; i++) for (let j = 0; j < C.length && i + j < nsym; j++) Om[i + j] ^= mul(S[i], C[j]);
      for (const e of pos) {
        const xi = pw(-e);
        let om = 0; for (let i = nsym - 1; i >= 0; i--) om = mul(om, xi) ^ Om[i];
        let dl = 0; for (let i = 1; i < C.length; i += 2) dl ^= mul(C[i], pw(-e * (i - 1)));
        if (!dl) return false;
        cw[N - 1 - e] ^= mul(pw(e), div(om, dl));
      }
      for (let j = 0; j < nsym; j++) { let s = 0; const a = EXP[j]; for (let i = 0; i < N; i++) s = mul(s, a) ^ cw[i]; if (s) return false; }
      return true;
    }

    // [corecție/bloc, blocuri grupa 1, octeți date grupa 1, blocuri grupa 2, octeți date grupa 2]
    const TAB = [null,
      { L: [7, 1, 19], M: [10, 1, 16], Q: [13, 1, 13], H: [17, 1, 9] },
      { L: [10, 1, 34], M: [16, 1, 28], Q: [22, 1, 22], H: [28, 1, 16] },
      { L: [15, 1, 55], M: [26, 1, 44], Q: [18, 2, 17], H: [22, 2, 13] },
      { L: [20, 1, 80], M: [18, 2, 32], Q: [26, 2, 24], H: [16, 4, 9] },
      { L: [26, 1, 108], M: [24, 2, 43], Q: [18, 2, 15, 2, 16], H: [22, 2, 11, 2, 12] },
      { L: [18, 2, 68], M: [16, 4, 27], Q: [24, 4, 19], H: [28, 4, 15] },
      { L: [20, 2, 78], M: [18, 4, 31], Q: [18, 2, 14, 4, 15], H: [26, 4, 13, 1, 14] },
      { L: [24, 2, 97], M: [22, 2, 38, 2, 39], Q: [22, 4, 18, 2, 19], H: [26, 4, 14, 2, 15] },
      { L: [30, 2, 116], M: [22, 3, 36, 2, 37], Q: [20, 4, 16, 4, 17], H: [24, 4, 12, 4, 13] },
      { L: [18, 2, 68, 2, 69], M: [26, 4, 43, 1, 44], Q: [24, 6, 19, 2, 20], H: [28, 6, 15, 2, 16] },
    ];
    const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    const MASKS = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
      (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
    ];
    const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const k = Math.floor(v / 7) + 2; r -= (25 * k - 10) * k - 55; if (v >= 7) r -= 36; } return r; };
    const fmtCode = d => { let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; };
    const FMT = Array.from({ length: 32 }, (_, d) => fmtCode(d));
    const pop = x => { let c = 0; while (x) { c += x & 1; x >>>= 1; } return c; };
    const fnCache = {};
    function fnMask(v) {
      if (fnCache[v]) return fnCache[v];
      const n = 17 + 4 * v, fn = new Uint8Array(n * n);
      const box = (x0, y0, w, hh) => { for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < n && y < n) fn[y * n + x] = 1; };
      box(0, 0, 9, 9); box(n - 8, 0, 8, 9); box(0, n - 8, 9, 8);
      box(6, 0, 1, n); box(0, 6, n, 1);
      const al = ALIGN[v], last = al.length - 1;
      for (let i = 0; i <= last; i++) for (let j = 0; j <= last; j++) {
        if ((i === 0 && j === 0) || (i === last && j === 0) || (i === 0 && j === last)) continue;
        box(al[i] - 2, al[j] - 2, 5, 5);
      }
      if (v >= 7) { box(n - 11, 0, 3, 6); box(0, n - 11, 6, 3); }
      return (fnCache[v] = fn);
    }
    const c1 = i => (i <= 5 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8]);
    const c2 = (i, n) => (i < 8 ? [n - 1 - i, 8] : [8, n - 15 + i]);

    // matricea de module (1 = negru) → { text, version, ec } sau null
    function decodeMatrix(M, n) {
      const v = (n - 17) / 4;
      if (!(v >= 1 && v <= 10 && Number.isInteger(v))) return null;
      let f1 = 0, f2 = 0;
      for (let i = 0; i < 15; i++) { let [x, y] = c1(i); f1 |= M[y * n + x] << i; [x, y] = c2(i, n); f2 |= M[y * n + x] << i; }
      let best = -1, bd = 99;
      for (let d = 0; d < 32; d++) { const k = Math.min(pop(FMT[d] ^ f1), pop(FMT[d] ^ f2)); if (k < bd) { bd = k; best = d; } }
      if (bd > 3) return null;
      const lvl = ['M', 'L', 'H', 'Q'][best >> 3], mask = MASKS[best & 7], fn = fnMask(v);
      const total = raw(v) >> 3, cws = new Uint8Array(total);
      let bi = 0;
      for (let right = n - 1; right >= 1 && bi < total * 8; right -= 2) {
        if (right === 6) right = 5;
        const up = ((right + 1) & 2) === 0;
        for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
          const x = right - j, y = up ? n - 1 - vert : vert;
          if (fn[y * n + x] || bi >= total * 8) continue;
          const bit = M[y * n + x] ^ (mask(x, y) ? 1 : 0);
          if (bit) cws[bi >> 3] |= 0x80 >> (bi & 7);
          bi++;
        }
      }
      const [ec, n1, d1, n2 = 0, d2 = 0] = TAB[v][lvl];
      const blocks = [];
      for (let i = 0; i < n1; i++) blocks.push({ d: d1, cw: [] });
      for (let i = 0; i < n2; i++) blocks.push({ d: d2, cw: [] });
      let k = 0;
      for (let i = 0; i < Math.max(d1, d2); i++) for (const b of blocks) if (i < b.d) b.cw.push(cws[k++]);
      for (let i = 0; i < ec; i++) for (const b of blocks) b.cw.push(cws[k++]);
      const data = [];
      for (const b of blocks) { if (!rsFix(b.cw, ec)) return null; for (let i = 0; i < b.d; i++) data.push(b.cw[i]); }
      const text = parseBits(data, v);
      return text == null ? null : { text, version: v, ec: lvl };
    }

    const AN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
    function bytesToText(bytes, eci) {
      const u = Uint8Array.from(bytes);
      if (eci === 26 || eci == null) { try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { /* nu e UTF-8 */ } }
      if (eci === 20) { try { return new TextDecoder('shift_jis').decode(u); } catch { /* lipsă */ } }
      try { return new TextDecoder('windows-1252').decode(u); } catch { return String.fromCharCode(...u); }
    }
    function parseBits(data, v) {
      const nb = data.length * 8;
      let p = 0, out = '', eci = null;
      const read = len => { let r = 0; for (let i = 0; i < len; i++, p++) r = (r << 1) | ((data[p >> 3] >> (7 - (p & 7))) & 1); return r; };
      const big = v >= 10;
      while (p + 4 <= nb) {
        const mode = read(4);
        if (mode === 0) break;
        if (mode === 7) { const b = read(8); eci = (b & 0x80) === 0 ? b : (b & 0xc0) === 0x80 ? ((b & 0x3f) << 8) | read(8) : ((b & 0x1f) << 16) | read(16); continue; }
        if (mode === 3) { read(16); continue; }
        if (mode === 5) continue;
        if (mode === 9) { read(8); continue; }
        if (mode === 1) {
          let c = read(big ? 12 : 10);
          while (c >= 3) { if (p + 10 > nb) return null; out += String(read(10)).padStart(3, '0'); c -= 3; }
          if (c === 2) out += String(read(7)).padStart(2, '0'); else if (c === 1) out += String(read(4));
        } else if (mode === 2) {
          let c = read(big ? 11 : 9);
          while (c >= 2) { if (p + 11 > nb) return null; const x = read(11); out += AN[Math.floor(x / 45)] + AN[x % 45]; c -= 2; }
          if (c === 1) out += AN[read(6)] || '';
        } else if (mode === 4) {
          const c = read(big ? 16 : 8);
          if (p + c * 8 > nb) return null;
          const bytes = []; for (let i = 0; i < c; i++) bytes.push(read(8));
          out += bytesToText(bytes, eci);
        } else if (mode === 8) {
          const c = read(big ? 10 : 8), bytes = [];
          for (let i = 0; i < c; i++) {
            const x = read(13); let w = ((x / 0xc0) | 0) << 8 | (x % 0xc0);
            w += w < 0x1f00 ? 0x8140 : 0xc140; bytes.push(w >> 8, w & 255);
          }
          try { out += new TextDecoder('shift_jis').decode(Uint8Array.from(bytes)); } catch { out += '?'; }
        } else return out || null;
      }
      return out;
    }

    // ---------- binarizare ----------
    function adaptive(g, w, h) {
      const W = w + 1, I = new Uint32Array(W * (h + 1));
      for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
      const r = Math.max(8, Math.round(Math.min(w, h) / 8)), B = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
          const s = I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0];
          const mean = s / ((x1 - x0) * (y1 - y0));
          B[y * w + x] = g[y * w + x] < mean * 0.93 - 3 ? 1 : 0;
        }
      }
      return B;
    }
    function otsu(g, w, h) {
      const hist = new Uint32Array(256);
      for (let i = 0; i < g.length; i++) hist[g[i]]++;
      let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
      let sB = 0, wB = 0, best = 0, t = 128;
      for (let i = 0; i < 256; i++) {
        wB += hist[i]; if (!wB) continue;
        const wF = g.length - wB; if (!wF) break;
        sB += i * hist[i];
        const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
        if (v > best) { best = v; t = i; }
      }
      const B = new Uint8Array(w * h);
      for (let i = 0; i < g.length; i++) B[i] = g[i] <= t ? 1 : 0;
      return B;
    }

    // ---------- pătratele de poziționare (1:1:3:1:1) ----------
    const ratioOk = (s, tol) => {
      const tot = s[0] + s[1] + s[2] + s[3] + s[4];
      if (tot < 7) return 0;
      const m = tot / 7, d = m * tol;
      return Math.abs(s[0] - m) < d && Math.abs(s[1] - m) < d && Math.abs(s[3] - m) < d && Math.abs(s[4] - m) < d && Math.abs(s[2] - 3 * m) < 3 * d ? tot : 0;
    };
    function cross(B, w, h, cx, cy, dx, dy) {
      const at = t => { const x = Math.floor(cx + dx * t), y = Math.floor(cy + dy * t); return x < 0 || y < 0 || x >= w || y >= h ? -1 : B[y * w + x]; };
      if (at(0) !== 1) return null;
      const s = [0, 0, 0, 0, 0], lim = Math.max(w, h);
      let t = 0;
      while (at(t) === 1 && s[2] < lim) { s[2]++; t--; }
      while (at(t) === 0 && s[1] < lim) { s[1]++; t--; }
      while (at(t) === 1 && s[0] < lim) { s[0]++; t--; }
      const a = t + 1;
      t = 1;
      while (at(t) === 1 && s[2] < lim) { s[2]++; t++; }
      while (at(t) === 0 && s[3] < lim) { s[3]++; t++; }
      while (at(t) === 1 && s[4] < lim) { s[4]++; t++; }
      const tot = ratioOk(s, 0.7);
      return tot ? { c: (a + t - 1) / 2, tot } : null;
    }
    function findFinders(B, w, h) {
      const cands = [], st = new Int32Array(w + 1), ln = new Int32Array(w + 1), s = [0, 0, 0, 0, 0];
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let nr = 0, x = 0;
        while (x < w) { const c = B[row + x]; st[nr] = x; while (x < w && B[row + x] === c) x++; ln[nr] = x - st[nr]; nr++; }
        const first = B[row] === 1 ? 0 : 1;
        for (let k = first; k + 4 < nr; k += 2) {
          for (let i = 0; i < 5; i++) s[i] = ln[k + i];
          const tot = ratioOk(s, 0.6);
          if (!tot) continue;
          const cx0 = st[k + 2] + ln[k + 2] / 2;
          const vv = cross(B, w, h, cx0, y + 0.5, 0, 1);
          if (!vv || vv.tot < tot * 0.5 || vv.tot > tot * 2) continue;
          const cy = y + 0.5 + vv.c;
          const hh = cross(B, w, h, cx0, cy, 1, 0);
          if (!hh || hh.tot < vv.tot * 0.5 || hh.tot > vv.tot * 2) continue;
          const cx = cx0 + hh.c;
          const d1 = cross(B, w, h, cx, cy, 1, 1);
          if (!d1) continue;
          const d2 = cross(B, w, h, cx, cy, 1, -1);
          // modulul: cea mai scurtă traversare (orizontal, vertical, diagonale) e cea mai apropiată de axele pătratului
          const ms = Math.min(hh.tot, vv.tot, d1.tot * Math.SQRT2, d2 ? d2.tot * Math.SQRT2 : 1e9) / 7;
          let found = null;
          for (const c of cands) if (Math.abs(c.x - cx) <= Math.max(ms, c.ms) && Math.abs(c.y - cy) <= Math.max(ms, c.ms)) { found = c; break; }
          if (found) {
            const n = found.n;
            found.x = (found.x * n + cx) / (n + 1); found.y = (found.y * n + cy) / (n + 1); found.ms = (found.ms * n + ms) / (n + 1); found.n++;
          } else if (cands.length < 400) cands.push({ x: cx, y: cy, ms, n: 1 });
        }
      }
      return cands;
    }
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    function triples(cands) {
      let c = cands.filter(x => x.n >= 2);
      if (c.length < 3) c = cands.slice();
      c.sort((a, b) => b.n - a.n); c = c.slice(0, 12);
      const out = [];
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) for (let k = j + 1; k < c.length; k++) {
        const P3 = [c[i], c[j], c[k]];
        const msMax = Math.max(P3[0].ms, P3[1].ms, P3[2].ms), msMin = Math.min(P3[0].ms, P3[1].ms, P3[2].ms);
        if (msMax / msMin > 1.6) continue;
        const d = [dist(P3[1], P3[2]), dist(P3[0], P3[2]), dist(P3[0], P3[1])];
        const ti = d.indexOf(Math.max(...d));
        const A = P3[ti], o = P3.filter((_, q) => q !== ti);
        const a = dist(A, o[0]), b = dist(A, o[1]), hyp = d[ti];
        const e1 = Math.abs(a - b) / Math.max(a, b), e2 = Math.abs(hyp * hyp - a * a - b * b) / (hyp * hyp);
        if (e1 > 0.35 || e2 > 0.3) continue;
        const ms = (P3[0].ms + P3[1].ms + P3[2].ms) / 3, dim = (a + b) / 2 / ms + 7;
        if (dim < 17 || dim > 64) continue;
        const cr = (o[0].x - A.x) * (o[1].y - A.y) - (o[0].y - A.y) * (o[1].x - A.x);
        const [TR, BL] = cr > 0 ? [o[0], o[1]] : [o[1], o[0]];
        out.push({ TL: A, TR, BL, ms, dim, score: e1 + e2 + (msMax / msMin - 1) - Math.min(A.n, TR.n, BL.n) * 0.002 });
      }
      return out.sort((x, y) => x.score - y.score).slice(0, 5);
    }

    // omografie din 4 perechi (u,v) → (x,y)
    function homography(pts) {
      const A = [];
      for (const [u, v, x, y] of pts) {
        A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
        A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
      }
      for (let c = 0; c < 8; c++) {
        let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
        if (Math.abs(A[p][c]) < 1e-9) return null;
        [A[c], A[p]] = [A[p], A[c]];
        for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
      }
      const H = A.map((r, i) => r[8] / r[i]);
      return (u, v) => { const d = H[6] * u + H[7] * v + 1; return [(H[0] * u + H[1] * v + H[2]) / d, (H[3] * u + H[4] * v + H[5]) / d]; };
    }
    // ca în ZXing: în jurul poziției estimate căutăm alb–negru–alb (1:1:1) încadrat de negru, confirmat pe verticală
    function alignRuns(B, w, h, est, ms, rad) {
      const R = Math.max(5, Math.round(ms * rad)), x0 = Math.max(0, Math.round(est.x - R)), x1 = Math.min(w - 1, Math.round(est.x + R));
      const y0 = Math.max(0, Math.round(est.y - R)), y1 = Math.min(h - 1, Math.round(est.y + R));
      const okRun = (a, b, c) => { const m = (a + b + c) / 3; return m >= ms * 0.45 && m <= ms * 1.7 && Math.abs(a - m) < m * 0.6 && Math.abs(b - m) < m * 0.6 && Math.abs(c - m) < m * 0.6 ? m : 0; };
      const px = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : B[y * w + x]);
      const cands = [];
      for (let y = y0; y <= y1; y++) {
        const st = [], ln = [], col = [];
        let x = x0;
        while (x <= x1) { const c = B[y * w + x], s0 = x; while (x <= x1 && B[y * w + x] === c) x++; st.push(s0); ln.push(x - s0); col.push(c); }
        for (let k = 1; k + 3 < st.length; k++) {
          if (col[k] !== 0 || col[k - 1] !== 1 || col[k + 3] !== 1) continue;
          const m = okRun(ln[k], ln[k + 1], ln[k + 2]); if (!m) continue;
          const cx = st[k + 1] + ln[k + 1] / 2, X = Math.floor(cx);
          // vertical: negru (centrul), alb, negru în ambele sensuri
          let up = 0, t = y; while (px(X, t) === 1 && up <= m * 2) { up++; t--; }
          let wu = 0; while (px(X, t) === 0 && wu <= m * 2) { wu++; t--; }
          if (px(X, t) !== 1) continue;
          let dn = 0; t = y + 1; while (px(X, t) === 1 && dn <= m * 2) { dn++; t++; }
          let wd = 0; while (px(X, t) === 0 && wd <= m * 2) { wd++; t++; }
          if (px(X, t) !== 1) continue;
          const vm = okRun(wu, up + dn, wd); if (!vm || Math.abs(vm - m) > m * 0.6) continue;
          const cy = y - up + (up + dn) / 2 + 0.5;
          const f = cands.find(c => Math.abs(c.x - cx) <= m && Math.abs(c.y - cy) <= m);
          if (f) { f.x = (f.x * f.n + cx) / (f.n + 1); f.y = (f.y * f.n + cy) / (f.n + 1); f.n++; } else cands.push({ x: cx, y: cy, n: 1 });
        }
      }
      if (!cands.length) return null;
      cands.sort((a, b) => b.n - a.n || Math.hypot(a.x - est.x, a.y - est.y) - Math.hypot(b.x - est.x, b.y - est.y));
      return cands.slice(0, 3);
    }
    function findAlign(B, w, h, est, ux0, uy0, ms) {
      // în perspectivă modulele din colțul de jos-dreapta sunt mai mici sau mai mari: încercăm mai multe scări
      for (const f of [1, 0.85, 1.15, 0.72]) {
        const r = alignAt(B, w, h, est, { x: ux0.x * f, y: ux0.y * f }, { x: uy0.x * f, y: uy0.y * f }, ms);
        if (r) return r;
      }
      return null;
    }
    function alignAt(B, w, h, est, ux, uy, ms) {
      const R = Math.max(4, Math.round(ms * 4));
      const px = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); return X < 0 || Y < 0 || X >= w || Y >= h ? 0 : B[Y * w + X]; };
      let best = -1, sx = 0, sy = 0, cnt = 0;
      for (let y = Math.round(est.y - R); y <= est.y + R; y++) for (let x = Math.round(est.x - R); x <= est.x + R; x++) {
        let sc = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const want = Math.max(Math.abs(i), Math.abs(j)) === 1 ? 0 : 1;
          if (px(x + 0.5 + ux.x * i + uy.x * j, y + 0.5 + ux.y * i + uy.y * j) === want) sc++;
        }
        if (sc > best) { best = sc; sx = x; sy = y; cnt = 1; } else if (sc === best) { sx += x; sy += y; cnt++; }
      }
      return best >= 22 ? { x: sx / cnt + 0.5, y: sy / cnt + 0.5 } : null;
    }
    function sample(B, w, h, map, n) {
      const M = new Uint8Array(n * n);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const [x, y] = map(c + 0.5, r + 0.5), X = Math.floor(x), Y = Math.floor(y);
        M[r * n + c] = X < 0 || Y < 0 || X >= w || Y >= h ? 0 : B[Y * w + X];
      }
      return M;
    }
    const transpose = (M, n) => { const T = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) T[x * n + y] = M[y * n + x]; return T; };
    function tryTriple(B, w, h, t) {
      const { TL, TR, BL, ms } = t;
      const base = Math.round((t.dim - 17) / 4) * 4 + 17;
      for (const n of [base, base + 4, base - 4, base + 8]) {
        if (n < 21 || n > 57) continue;
        const s = n - 7;
        const ux = { x: (TR.x - TL.x) / s, y: (TR.y - TL.y) / s }, uy = { x: (BL.x - TL.x) / s, y: (BL.y - TL.y) / s };
        const corner = [n - 3.5, n - 3.5, TR.x + BL.x - TL.x, TR.y + BL.y - TL.y];
        const tries = [];
        if (n >= 25) {
          const est = { x: TL.x + (ux.x + uy.x) * (n - 10), y: TL.y + (ux.y + uy.y) * (n - 10) };
          // ca ZXing: fereastră tot mai mare (5, 10, 16 module) până găsim candidați
          for (const rad of [5, 10, 16]) {
            const a = alignRuns(B, w, h, est, ms, rad);
            if (a) { for (const al of a) tries.push([n - 6.5, n - 6.5, al.x, al.y]); break; }
          }
          const al = findAlign(B, w, h, est, ux, uy, ms);
          if (al) tries.push([n - 6.5, n - 6.5, al.x, al.y]);
        }
        tries.push(corner);
        // în perspectivă colțul estimat ca paralelogram e decalat: încercăm și vecinii lui (±1,5 module)
        for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, -1], [-1, 0], [1, 0], [0, 1], [-2, -2], [2, 2], [-2, 2], [2, -2]]) {
          const k = 0.75;
          tries.push([n - 3.5, n - 3.5, corner[2] + (ux.x * a + uy.x * b) * k, corner[3] + (ux.y * a + uy.y * b) * k]);
        }
        for (const fourth of tries) {
          const map = homography([[3.5, 3.5, TL.x, TL.y], [n - 3.5, 3.5, TR.x, TR.y], [3.5, n - 3.5, BL.x, BL.y], fourth]);
          if (!map) continue;
          const M = sample(B, w, h, map, n);
          const r = decodeMatrix(M, n) || decodeMatrix(transpose(M, n), n);
          if (r) return Object.assign(r, { pts: [TL, TR, BL] });
        }
      }
      return null;
    }
    function fromBinary(B, w, h) {
      const c = findFinders(B, w, h);
      if (c.length < 3) return null;
      for (const t of triples(c)) { const r = tryTriple(B, w, h, t); if (r) return r; }
      return null;
    }
    // g = tonuri de gri (Uint8Array w×h). mode: 0 adaptiv, 1 Otsu, 'hard' = toate (+ invers)
    function decodeGray(g, w, h, mode = 'hard') {
      if (mode === 0 || mode === 'hard') { const r = fromBinary(adaptive(g, w, h), w, h); if (r) return r; }
      if (mode === 1 || mode === 'hard') { const r = fromBinary(otsu(g, w, h), w, h); if (r) return r; }
      if (mode === 'hard') { const B = adaptive(g, w, h); for (let i = 0; i < B.length; i++) B[i] ^= 1; return fromBinary(B, w, h); }
      return null;
    }
    function gray(img) {
      const d = img.data, g = new Uint8Array(img.width * img.height);
      for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      return g;
    }
    // sursă (canvas, imagine, video, ImageBitmap) → rezultat; max = latura maximă a canvasului de lucru
    let wcv = null;
    function decodeSource(src, sw, sh, max = 480, mode = 'hard') {
      const k = Math.min(1, max / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), hh = Math.max(1, Math.round(sh * k));
      if (!wcv) wcv = document.createElement('canvas');
      if (wcv.width !== w || wcv.height !== hh) { wcv.width = w; wcv.height = hh; }
      const ctx = wcv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(src, 0, 0, w, hh);
      return decodeGray(gray(ctx.getImageData(0, 0, w, hh)), w, hh, mode);
    }
    return { decodeGray, decodeSource, decodeMatrix, gray, rsFix };
  })();
  window.MZQRD = QRD;

  // =====================================================================
  // INTERPRETAREA REZULTATULUI
  // =====================================================================
  const ONE_D = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'codabar', 'itf'];
  const FMT_NAME = { qr_code: 'QR', ean_13: 'EAN-13', ean_8: 'EAN-8', upc_a: 'UPC-A', upc_e: 'UPC-E', code_128: 'Code 128', code_39: 'Code 39', code_93: 'Code 93',
    codabar: 'Codabar', itf: 'ITF', data_matrix: 'Data Matrix', aztec: 'Aztec', pdf417: 'PDF417' };
  const TYPES = {
    url: { n: 'link', i: 'sc_link', c: '#1ba1e2' }, wifi: { n: 'Wi‑Fi', i: 'sc_wifi', c: '#00a300' }, contact: { n: 'contact', i: 'sc_user', c: '#00aba9' },
    email: { n: 'e-mail', i: 'sc_mail', c: '#e3a21a' }, tel: { n: 'telefon', i: 'sc_tel', c: '#2d89ef' }, sms: { n: 'SMS', i: 'sc_sms', c: '#9f00a7' },
    geo: { n: 'loc', i: 'sc_geo', c: '#e51400' }, isbn: { n: 'carte (ISBN)', i: 'sc_book', c: '#825a2c' }, product: { n: 'produs', i: 'sc_bar', c: '#647687' },
    text: { n: 'text', i: 'sc_txt', c: '#7a7a7a' },
  };
  const GS1 = [[0, 139, 'SUA / Canada'], [200, 299, 'uz intern'], [300, 379, 'Franța'], [380, 380, 'Bulgaria'], [383, 383, 'Slovenia'], [385, 385, 'Croația'],
    [400, 440, 'Germania'], [450, 459, 'Japonia'], [460, 469, 'Rusia'], [482, 482, 'Ucraina'], [484, 484, 'Republica Moldova'], [490, 499, 'Japonia'],
    [500, 509, 'Marea Britanie'], [520, 521, 'Grecia'], [528, 528, 'Liban'], [529, 529, 'Cipru'], [535, 535, 'Malta'], [539, 539, 'Irlanda'], [540, 549, 'Belgia / Luxemburg'],
    [560, 560, 'Portugalia'], [569, 569, 'Islanda'], [570, 579, 'Danemarca'], [590, 590, 'Polonia'], [594, 594, 'România'], [599, 599, 'Ungaria'],
    [640, 649, 'Finlanda'], [690, 699, 'China'], [700, 709, 'Norvegia'], [730, 739, 'Suedia'], [760, 769, 'Elveția'], [800, 839, 'Italia'], [840, 849, 'Spania'],
    [858, 858, 'Slovacia'], [859, 859, 'Cehia'], [860, 860, 'Serbia'], [868, 869, 'Turcia'], [870, 879, 'Țările de Jos'], [880, 880, 'Coreea de Sud'],
    [885, 885, 'Thailanda'], [890, 890, 'India'], [900, 919, 'Austria'], [930, 939, 'Australia'], [940, 949, 'Noua Zeelandă'], [977, 977, 'publicație periodică (ISSN)'],
    [978, 979, 'carte (ISBN)']];
  const eanOk = d => { if (!/^\d{8}$|^\d{12,14}$/.test(d)) return false; let s = 0; const L = d.length; for (let i = 0; i < L - 1; i++) s += +d[i] * ((L - 1 - i) % 2 ? 3 : 1); return (10 - s % 10) % 10 === +d[L - 1]; };
  const isbn10Ok = d => { if (!/^\d{9}[\dX]$/i.test(d)) return false; let s = 0; for (let i = 0; i < 10; i++) s += (d[i].toUpperCase() === 'X' ? 10 : +d[i]) * (10 - i); return s % 11 === 0; };
  const isbn10to13 = d => { const b = '978' + d.slice(0, 9); let s = 0; for (let i = 0; i < 12; i++) s += +b[i] * (i % 2 ? 3 : 1); return b + (10 - s % 10) % 10; };
  const splitEsc = (s, sep) => { const out = []; let cur = '', esc = false; for (const ch of s) { if (esc) { cur += ch; esc = false; } else if (ch === '\\') esc = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const qd = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };
  const ud = s => { try { return decodeURIComponent(s); } catch { return s; } };
  const normDate = s => { const m = String(s || '').replace(/[^\d-]/g, '').match(/^(\d{4})-?(\d{2})-?(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
  const emptyContact = () => ({ prenume: '', nume: '', telefon: '', mobil: '', email: '', companie: '', adresa: '', zi_nastere: '', note: '' });

  function qpDecode(s, charset) {
    const bytes = [];
    const t = s.replace(/=\r?\n/g, '');
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.substr(i + 1, 2))) { bytes.push(parseInt(t.substr(i + 1, 2), 16)); i += 2; }
      else bytes.push(t.charCodeAt(i) & 255);
    }
    try { return new TextDecoder(charset || 'utf-8').decode(Uint8Array.from(bytes)); } catch { return t; }
  }
  function parseVCard(t) {
    const c = emptyContact(), notes = [];
    let fn = '';
    const lines = t.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    const un = v => v.replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1');
    for (const line of lines) {
      const i = line.indexOf(':'); if (i < 0) continue;
      const head = line.slice(0, i), params = head.split(';'), key = params[0].replace(/^[^.]*\./, '').toUpperCase(), pr = params.slice(1).join(';').toUpperCase();
      let v = line.slice(i + 1);
      if (/QUOTED-PRINTABLE/.test(pr)) v = qpDecode(v, (pr.match(/CHARSET=([\w-]+)/) || [])[1]);
      if (key === 'N') { const p = splitEsc(v, ';'); c.nume = un(p[0] || '').trim(); c.prenume = un(p[1] || '').trim(); }
      else if (key === 'FN') fn = un(v).trim();
      else if (key === 'TEL') { const n = v.replace(/^tel:/i, '').trim(); if (/CELL|MOBILE/.test(pr) && !c.mobil) c.mobil = n; else if (!c.telefon) c.telefon = n; else if (!c.mobil) c.mobil = n; }
      else if (key === 'EMAIL') { if (!c.email) c.email = v.trim(); }
      else if (key === 'ORG') c.companie = un(splitEsc(v, ';').filter(Boolean).join(', ')).trim();
      else if (key === 'ADR') { if (!c.adresa) c.adresa = splitEsc(v, ';').map(x => un(x).trim()).filter(Boolean).join(', '); }
      else if (key === 'BDAY') c.zi_nastere = normDate(v);
      else if (key === 'NOTE') notes.push(un(v));
      else if (key === 'URL') notes.push('site: ' + un(v));
      else if (key === 'TITLE') notes.push('funcție: ' + un(v));
    }
    if (!c.nume && !c.prenume && fn) { const p = fn.split(/\s+/); c.prenume = p.shift() || ''; c.nume = p.join(' '); }
    c.note = notes.join('\n');
    return c;
  }
  function parseMecard(t) {
    const c = emptyContact(), notes = [];
    for (const part of splitEsc(t.replace(/^MECARD:/i, ''), ';')) {
      const i = part.indexOf(':'); if (i < 0) continue;
      const k = part.slice(0, i).toUpperCase(), v = part.slice(i + 1).trim();
      if (!v) continue;
      if (k === 'N') { const [a, b] = v.split(','); c.nume = (a || '').trim(); c.prenume = (b || '').trim(); }
      else if (k === 'TEL' || k === 'TEL-AV') { if (!c.mobil) c.mobil = v; else if (!c.telefon) c.telefon = v; }
      else if (k === 'EMAIL') { if (!c.email) c.email = v; }
      else if (k === 'ADR') c.adresa = v.replace(/,+/g, ', ').replace(/^[,\s]+|[,\s]+$/g, '');
      else if (k === 'BDAY') c.zi_nastere = normDate(v);
      else if (k === 'ORG') c.companie = v;
      else if (k === 'NOTE') notes.push(v);
      else if (k === 'URL') notes.push('site: ' + v);
      else if (k === 'NICKNAME') notes.push('poreclă: ' + v);
    }
    c.note = notes.join('\n');
    return c;
  }
  const cName = c => [c.prenume, c.nume].filter(Boolean).join(' ');

  // text + format → { type, title, sub, fields: [[etichetă, valoare, copiabil]], ...date }
  function interpret(text, fmt) {
    const raw = String(text == null ? '' : text), t = raw.trim();
    const r = { type: 'text', raw, fmt: fmt || 'qr_code', title: t, sub: '', fields: [] };
    const digits = t.replace(/[\s-]/g, '');
    const isbnTxt = /^ISBN(?:-1[03])?:?\s*/i.test(t) ? t.replace(/^ISBN(?:-1[03])?:?\s*/i, '').replace(/[\s-]/g, '') : '';
    if ((ONE_D.includes(fmt) || /^\d{8}$|^\d{12,13}$/.test(digits)) && /^\d+$/.test(digits) && (eanOk(digits) || ONE_D.includes(fmt)) || isbnTxt) {
      let code = isbnTxt || digits, isbn = '';
      if (isbnTxt && isbn10Ok(code)) isbn = isbn10to13(code.toUpperCase());
      else if (/^97[89]\d{10}$/.test(code) && eanOk(code)) isbn = code;
      if (isbn || isbnTxt) {
        Object.assign(r, { type: 'isbn', isbn: isbn || code, title: 'ISBN ' + (isbn || code), sub: isbn && eanOk(isbn) ? 'cod valid' : 'cifra de control nu se potrivește' });
        r.fields.push(['ISBN-13', isbn || code, 1]);
        if (isbnTxt && code.length === 10) r.fields.push(['ISBN-10', code, 1]);
        return r;
      }
      if (/^\d{8}$|^\d{12,13}$/.test(code)) {
        const ok = eanOk(code), p = +code.padStart(13, '0').slice(0, 3), ctry = (GS1.find(g => p >= g[0] && p <= g[1]) || [])[2];
        Object.assign(r, { type: 'product', code, title: code, sub: (ok ? 'cod valid' : 'cifra de control nu se potrivește') + (ctry ? ' · ' + ctry : '') });
        r.fields.push(['cod', code, 1]);
        if (ctry) r.fields.push(['prefix GS1', ctry]);
        return r;
      }
    }
    if (/^WIFI:/i.test(t)) {
      const o = {};
      for (const part of splitEsc(t.slice(5), ';')) { const i = part.indexOf(':'); if (i > 0) o[part.slice(0, i).toUpperCase()] = part.slice(i + 1); }
      const unq = v => (v && v.length > 1 && v[0] === '"' && v.at(-1) === '"' ? v.slice(1, -1) : v || '');
      const sec = (o.T || '').toUpperCase(), ssid = unq(o.S), pass = unq(o.P);
      Object.assign(r, { type: 'wifi', ssid, pass, sec: sec === 'NOPASS' || !sec && !pass ? 'fără parolă' : sec || 'WPA', hidden: /^true$/i.test(o.H || ''), title: ssid || '(rețea fără nume)' });
      r.sub = 'securitate: ' + r.sec + (r.hidden ? ' · rețea ascunsă' : '');
      r.fields.push(['rețea', ssid, 1]);
      if (pass) r.fields.push(['parolă', pass, 1]);
      return r;
    }
    if (/^BEGIN:VCARD/i.test(t) || /^MECARD:/i.test(t)) {
      const c = /^MECARD:/i.test(t) ? parseMecard(t) : parseVCard(t);
      Object.assign(r, { type: 'contact', contact: c, title: cName(c) || c.companie || '(fără nume)', sub: c.companie && cName(c) ? c.companie : '' });
      for (const [k, n] of [['mobil', 'mobil'], ['telefon', 'telefon'], ['email', 'e-mail'], ['companie', 'companie'], ['adresa', 'adresă'], ['zi_nastere', 'zi de naștere'], ['note', 'note']])
        if (c[k]) r.fields.push([n, c[k], 1]);
      return r;
    }
    let m;
    if ((m = t.match(/^mailto:([^?]*)(?:\?(.*))?$/i)) || (m = t.match(/^MATMSG:/i)) || /^[^\s@:]+@[^\s@]+\.[^\s@]+$/.test(t)) {
      let to = '', sub = '', body = '';
      if (/^MATMSG:/i.test(t)) {
        for (const part of splitEsc(t.slice(7), ';')) { const i = part.indexOf(':'); if (i < 0) continue; const k = part.slice(0, i).toUpperCase(), v = part.slice(i + 1); if (k === 'TO') to = v; else if (k === 'SUB') sub = v; else if (k === 'BODY') body = v; }
      } else if (/^mailto:/i.test(t)) {
        to = qd(m[1] || '');
        for (const kv of (m[2] || '').split('&')) { const [k, v = ''] = kv.split('='); if (/^subject$/i.test(k)) sub = qd(v); else if (/^body$/i.test(k)) body = qd(v); else if (/^to$/i.test(k) && !to) to = qd(v); }
      } else to = t;
      Object.assign(r, { type: 'email', to, subject: sub, body, title: to || '(fără adresă)', sub: sub ? 'subiect: ' + sub : '' });
      r.fields.push(['adresă', to, 1]);
      if (sub) r.fields.push(['subiect', sub, 1]);
      if (body) r.fields.push(['mesaj', body, 1]);
      return r;
    }
    if ((m = t.match(/^tel:(.+)$/i))) {
      const num = ud(m[1]).trim();
      Object.assign(r, { type: 'tel', num, title: num }); r.fields.push(['număr', num, 1]); return r;
    }
    if ((m = t.match(/^(?:smsto|mmsto):([^:]*)(?::([\s\S]*))?$/i)) || (m = t.match(/^sms:([^?;]*)(?:[?;]body=([\s\S]*))?$/i))) {
      const num = ud(m[1] || '').trim(), msg = /^sms:/i.test(t) ? qd(m[2] || '') : (m[2] || '');
      Object.assign(r, { type: 'sms', num, msg, title: num || '(fără număr)', sub: msg ? '„' + msg.slice(0, 80) + '”' : '' });
      r.fields.push(['număr', num, 1]); if (msg) r.fields.push(['mesaj', msg, 1]);
      return r;
    }
    if ((m = t.match(/^geo:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?([^?]*)(?:\?(.*))?$/i))) {
      const lat = +m[1], lon = +m[2];
      let q = ''; for (const kv of (m[5] || '').split('&')) { const [k, v = ''] = kv.split('='); if (/^q$/i.test(k)) q = qd(v); }
      Object.assign(r, { type: 'geo', lat, lon, label: q, title: q || `${lat.toFixed(5)}, ${lon.toFixed(5)}`, sub: q ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : '' });
      r.fields.push(['coordonate', `${lat}, ${lon}`, 1]); if (m[3]) r.fields.push(['altitudine', m[3] + ' m']);
      return r;
    }
    if (/^(https?:\/\/|www\.)\S+$/i.test(t)) {
      const url = /^www\./i.test(t) ? 'https://' + t : t;
      let host = ''; try { host = new URL(url).hostname; } catch { /* link ciudat */ }
      const warn = [];
      if (/^http:/i.test(url)) warn.push('nesecurizat (http)');
      if (/(^|\.)xn--/.test(host)) warn.push('domeniu cu caractere speciale (verifică!)');
      if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) warn.push('adresă IP, nu domeniu');
      Object.assign(r, { type: 'url', url, host, title: host || url, sub: warn.join(' · '), warn: warn.length > 0 });
      r.fields.push(['adresă', url, 1]);
      return r;
    }
    r.title = t.length > 400 ? t.slice(0, 400) + '…' : t || '(gol)';
    r.sub = t.length + (t.length === 1 ? ' caracter' : ' caractere');
    return r;
  }
  window.MZScanner = { interpret };

  // =====================================================================
  // UTILITARE
  // =====================================================================
  const HKEY = 'scanner_hist', MAXH = 100, CPATH = '/.mozaic/contacte.json';
  const hist = () => (Array.isArray(prefs[HKEY]) ? prefs[HKEY] : (prefs[HKEY] = []));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ago = t => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'acum';
    if (s < 3600) return `acum ${Math.floor(s / 60)} min`;
    if (s < 86400) return `acum ${Math.floor(s / 3600)} h`;
    const d = new Date(t); return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear() % 100}`;
  };
  async function copy(text, what = 'copiat') {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* rezerva de mai jos */ }
    if (!ok) {
      const ta = h('textarea', { style: { position: 'fixed', top: '0', left: '0', opacity: '0' } });
      ta.value = text; document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    toast(ok ? what : 'nu am putut copia');
  }
  function addHist(text, fmt) {
    const H = hist(), old = H.findIndex(x => x.text === text);
    const pin = old >= 0 ? !!H[old].pin : false;
    if (old >= 0) H.splice(old, 1);
    const e = { id: uid(), t: Date.now(), text: String(text).slice(0, 4000), fmt: fmt || 'qr_code' };
    if (pin) e.pin = true;
    H.unshift(e);
    while (H.length > MAXH) { const i = H.map(x => !x.pin).lastIndexOf(true); if (i < 0) break; H.splice(i, 1); }
    savePrefs();
    return e;
  }
  let actx = null;
  function beep() {
    if (prefs.scanner_beep === false) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime;
      o.type = 'sine'; o.frequency.value = 1750; g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.13);
    } catch { /* fără sunet */ }
  }

  async function saveContact(c) {
    if (!cName(c) && !c.companie) { toast('Contactul nu are nume.'); return; }
    if (!c.nume && !c.prenume) c = { ...c, prenume: c.companie };
    let list;
    try {
      const r = await fetch(fileUrl(CPATH), { cache: 'no-store' });
      if (r.status === 404) list = [];
      else if (!r.ok) throw new Error('eroare ' + r.status);
      else { const j = await r.json(); list = Array.isArray(j) ? j : []; }
    } catch (e) { toast('Nu am putut citi contactele: ' + e.message); return; }
    const dg = s => String(s || '').replace(/\D/g, '').slice(-9);
    const phones = [c.mobil, c.telefon].map(dg).filter(x => x.length >= 6);
    const dup = list.find(x => (phones.length && [x.mobil, x.telefon].map(dg).some(p => phones.includes(p)))
      || (c.email && x.email && x.email.toLowerCase() === c.email.toLowerCase())
      || (fold(cName(x)) && fold(cName(x)) === fold(cName(c)) && !phones.length && !c.email));
    if (dup && !(await confirmBox('Contact existent', `„${cName(dup) || dup.companie || 'contactul'}” pare să existe deja. Îl adaug totuși?`, 'adaugă'))) return;
    const obj = { id: 'k' + uid(), ...emptyContact(), ...c };
    try {
      await api('/file?path=' + encodeURIComponent(CPATH), { method: 'PUT', body: JSON.stringify([...list, obj]) });
      toast(`${cName(obj)} a fost salvat în contacte`);
    } catch (e) { toast('Nu am putut salva: ' + e.message); }
  }

  const share = async (text, title) => {
    if (!navigator.share) return copy(text, 'partajarea nu e disponibilă — am copiat textul');
    try { await navigator.share({ title: title || 'Cod scanat', text }); } catch { /* anulat */ }
  };
  const openUrl = u => { const w = window.open(u, '_blank', 'noopener'); if (!w) location.href = u; };

  // cardul cu rezultatul (folosit în pagina de scanare și în detaliile din istoric)
  function resultCard(info, extra = {}) {
    const T = TYPES[info.type] || TYPES.text;
    const B = (label, run, acc) => h('button', { class: 'btn sc-b' + (acc ? ' acc' : ''), onclick: run }, label);
    const A = (label, href, acc) => h('a', { class: 'btn sc-b' + (acc ? ' acc' : ''), href, rel: 'noopener' }, label);
    const acts = [];
    switch (info.type) {
      case 'url':
        acts.push(B('deschide', () => openUrl(info.url), true));
        if (APPS.browser) acts.push(B('în browser', () => openApp('browser', { url: info.url })));
        acts.push(B('copiază', () => copy(info.url, 'linkul a fost copiat')));
        break;
      case 'wifi':
        if (info.pass) acts.push(B('copiază parola', () => copy(info.pass, 'parola a fost copiată'), true));
        acts.push(B('copiază rețeaua', () => copy(info.ssid, 'numele rețelei a fost copiat')));
        break;
      case 'contact':
        acts.push(B('salvează contactul', () => saveContact(info.contact), true));
        if (info.contact.mobil || info.contact.telefon) acts.push(A('sună', 'tel:' + (info.contact.mobil || info.contact.telefon).replace(/\s+/g, '')));
        if (info.contact.email) acts.push(A('e-mail', 'mailto:' + info.contact.email));
        break;
      case 'email': {
        const q = [info.subject && 'subject=' + encodeURIComponent(info.subject), info.body && 'body=' + encodeURIComponent(info.body)].filter(Boolean).join('&');
        acts.push(A('scrie', 'mailto:' + info.to + (q ? '?' + q : ''), true), B('copiază adresa', () => copy(info.to, 'adresa a fost copiată')));
        break;
      }
      case 'tel':
        acts.push(A('sună', 'tel:' + info.num.replace(/\s+/g, ''), true), A('SMS', 'sms:' + info.num.replace(/\s+/g, '')),
          B('copiază', () => copy(info.num, 'numărul a fost copiat')),
          B('salvează contact', async () => { const n = await ask('Numele contactului', ''); if (n) { const p = n.split(/\s+/); saveContact({ ...emptyContact(), prenume: p.shift() || '', nume: p.join(' '), mobil: info.num }); } }));
        break;
      case 'sms':
        acts.push(A('trimite', 'sms:' + info.num.replace(/\s+/g, '') + (info.msg ? '?body=' + encodeURIComponent(info.msg) : ''), true));
        if (info.msg) acts.push(B('copiază mesajul', () => copy(info.msg, 'mesajul a fost copiat')));
        acts.push(B('copiază numărul', () => copy(info.num, 'numărul a fost copiat')));
        break;
      case 'geo':
        // Harta din Mozaic nu primește coordonate ca argument → link geo: (deschide aplicația de hărți a telefonului)
        acts.push(A('deschide pe hartă', `geo:${info.lat},${info.lon}?q=${info.lat},${info.lon}${info.label ? '(' + encodeURIComponent(info.label) + ')' : ''}`, true),
          B('copiază coordonatele', () => copy(`${info.lat}, ${info.lon}`, 'coordonatele au fost copiate')));
        break;
      case 'isbn':
        if (APPS.biblioteca) acts.push(B('caută în Bibliotecă', () => openApp('biblioteca', { q: info.isbn }), true));
        acts.push(B('copiază ISBN', () => copy(info.isbn, 'ISBN copiat'), !APPS.biblioteca));
        break;
      case 'product':
        acts.push(B('copiază codul', () => copy(info.code, 'codul a fost copiat'), true));
        break;
      default:
        acts.push(B('copiază', () => copy(info.raw, 'textul a fost copiat'), true), B('partajează', () => share(info.raw)));
    }
    if (extra.again) acts.push(B('scanează din nou', extra.again));
    const sq = h('div', { class: 'sc-sq', style: { background: T.c }, html: ic(T.i, '') });
    const fields = h('div', { class: 'sc-fl' }, info.fields.map(([k, v, cp]) => h('div', { class: 'sc-f' },
      h('span', { class: 'sc-fk' }, k),
      h('span', { class: 'sc-fv' + (k === 'parolă' ? ' sc-pw' : '') }, v),
      cp ? h('button', { class: 'sc-cp', 'aria-label': 'copiază ' + k, html: ic('sc_copy', ''), onclick: () => copy(v, k + ': copiat') }) : null)));
    return h('div', { class: 'sc-card' },
      h('div', { class: 'sc-ch' }, sq, h('div', { class: 'sc-ct' },
        h('div', { class: 'sc-ty', style: { color: T.c } }, T.n + ' · ' + (FMT_NAME[info.fmt] || info.fmt) + (extra.when ? ' · ' + ago(extra.when) : '')),
        h('div', { class: 'sc-tt' + (info.type === 'text' ? ' sc-long' : '') }, info.title),
        info.sub ? h('div', { class: 'sc-su' + (info.warn ? ' sc-warn' : '') }, info.sub) : null)),
      info.type === 'text' || !info.fields.length ? null : fields,
      h('div', { class: 'sc-acts' }, acts));
  }

  // =====================================================================
  // STIL
  // =====================================================================
  document.head.append(h('style', {}, `
.sc-scan{display:flex;flex-direction:column;gap:8px}
.sc-vf{position:relative;width:100%;height:min(52vh,100vw);background:#000;overflow:hidden;flex:none}
.sc-vf video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sc-fr{position:absolute;left:50%;top:50%;width:62%;aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none}
.sc-fr i{position:absolute;width:26px;height:26px;border:3px solid var(--accent)}
.sc-fr i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.sc-fr i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}
.sc-fr i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.sc-fr i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.sc-ln{position:absolute;left:6%;right:6%;top:0;height:2px;background:var(--accent);box-shadow:0 0 8px var(--accent);opacity:0}
.sc-vf.on:not(.paused) .sc-ln{opacity:.9;animation:scLn 1.8s ease-in-out infinite alternate}
@keyframes scLn{from{transform:translateY(0)}to{transform:translateY(calc(min(52vh,100vw)*.62 - 2px))}}
.sc-vf.hit .sc-fr i{border-color:#fff}
.sc-vf.paused video{opacity:.45}
.sc-msg{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;text-align:center;color:#fff;font-size:14px;line-height:1.4}
.sc-msg[hidden]{display:none}
.sc-vf.nocam{height:auto;background:var(--panel)}.sc-vf.nocam video,.sc-vf.nocam .sc-fr,.sc-vf.nocam .sc-vb{display:none}
.sc-vf.nocam .sc-msg{position:relative;inset:auto;color:var(--fg);padding:14px 16px;flex-direction:row;flex-wrap:wrap;text-align:left;justify-content:flex-start}
.sc-vf.nocam .sc-msg .es-ic{display:none}.sc-vf.nocam .sc-msg>div:nth-child(2){flex:1 1 100%}
.sc-vb{position:absolute;bottom:8px;display:flex;gap:8px}
.sc-vb .round{border-color:#fff;color:#fff;background:rgba(0,0,0,.35)}
.sc-vb .round.on{background:var(--accent);border-color:var(--accent)}
.sc-vb .round[hidden]{display:none}
.sc-ctl{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--sub);min-height:20px}
.sc-ctl[hidden]{display:none}
.sc-ctl .sc-st{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc-zm{display:flex;align-items:center;gap:6px;flex:1}.sc-zm[hidden]{display:none}
.sc-zm input{flex:1;accent-color:var(--accent);height:44px}
.sc-card{border-left:3px solid var(--accent);background:var(--panel);padding:8px 10px;display:flex;flex-direction:column;gap:6px;min-width:0}
.sc-ch{display:flex;gap:10px;align-items:flex-start;min-width:0}
.sc-sq{width:40px;height:40px;flex:none;display:grid;place-items:center;color:#fff}.sc-sq svg{width:22px;height:22px}
.sc-ct{min-width:0;flex:1}
.sc-ty{font-size:12px;text-transform:lowercase}
.sc-tt{font-size:17px;line-height:1.25;overflow-wrap:anywhere;max-height:5em;overflow:hidden}
.sc-tt.sc-long{font-size:14px;max-height:12em;overflow-y:auto;white-space:pre-wrap}
.sc-su{font-size:12px;color:var(--sub)}.sc-su.sc-warn{color:#e3a21a}
.sc-fl{display:flex;flex-direction:column}
.sc-f{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);min-height:36px;font-size:13px}
.sc-fk{width:84px;flex:none;color:var(--sub)}
.sc-fv{flex:1;min-width:0;overflow-wrap:anywhere;white-space:pre-wrap;padding:4px 0}
.sc-pw{font-family:ui-monospace,monospace;font-size:14px}
.sc-cp{width:44px;height:36px;flex:none;display:grid;place-items:center;color:var(--fg)}.sc-cp svg{width:18px;height:18px}
.sc-cp:active{color:var(--accent)}
.sc-acts{display:flex;flex-wrap:wrap;gap:6px}
.sc-b{min-width:0;padding:0 12px;min-height:44px;font-size:14px;display:inline-flex;align-items:center;text-decoration:none;color:inherit}
.sc-b.acc{color:#fff}
.sc-h4{font-size:12px;color:var(--sub);margin:6px 0 0;text-transform:lowercase;font-weight:400}
.sc-row{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:3px 0;text-align:left;border-bottom:1px solid var(--line)}
.sc-row:active{opacity:.55}
.sc-row .sc-sq{width:34px;height:34px}.sc-row .sc-sq svg{width:18px;height:18px}
.sc-rt{flex:1;min-width:0}
.sc-r1{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-r2{font-size:12px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-r2 b{color:var(--accent);font-weight:600}
.sc-rm{width:44px;height:44px;flex:none;display:grid;place-items:center;color:var(--sub)}.sc-rm svg{width:20px;height:20px}
.sc-srch{display:flex;gap:6px;align-items:center;margin-bottom:4px}.sc-srch .field{flex:1;padding:9px 11px}
.sc-cnt{font-size:12px;color:var(--sub);white-space:nowrap}
.sc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.sc-chip{min-height:40px;padding:0 14px;border:1px solid var(--line);font-size:14px;color:var(--fg)}
.sc-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.sc-form{display:grid;grid-template-columns:1fr 1fr;gap:6px}.sc-form[hidden]{display:none}
.sc-form .field{padding:9px 11px;min-width:0;width:100%;box-sizing:border-box}
.sc-form .sc-full{grid-column:1/-1}
.sc-form textarea.field{min-height:76px;resize:vertical;font:inherit}
.sc-tg{display:flex;align-items:center;gap:8px;font-size:14px;min-height:44px}
.sc-sel{display:flex;gap:4px}.sc-sel button{flex:1;min-height:40px;border:1px solid var(--line);font-size:13px;color:var(--fg)}
.sc-sel button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.sc-out{display:flex;gap:12px;align-items:flex-start;margin-top:10px}
.sc-qr{width:min(46vw,210px);aspect-ratio:1;flex:none;background:#fff;display:grid;place-items:center;overflow:hidden}
.sc-qr canvas{width:100%;height:100%;image-rendering:pixelated;display:block}
.sc-qr.off canvas{opacity:.12}
.sc-oi{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.sc-oi .sc-b{justify-content:center;width:100%;box-sizing:border-box}
.sc-info{font-size:12px;color:var(--sub);line-height:1.35;overflow-wrap:anywhere}
.sc-info.bad{color:#e51400}
.tile .sc-w{position:absolute;inset:0;padding:9px 11px 28px;display:flex;flex-direction:column;gap:2px;text-align:left;align-items:stretch;overflow:hidden}
.tile .sc-w .sc-wt{font-size:12px;opacity:.85;display:flex;align-items:center;gap:5px;white-space:nowrap}
.tile .sc-w .sc-wt svg{width:15px;height:15px;flex:none}
.tile .sc-w .sc-wx{font-size:15px;line-height:1.25;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;-webkit-line-clamp:3}
.tile.w .sc-w .sc-wx{-webkit-line-clamp:2;font-size:17px}
.tile .sc-w .sc-wd{font-size:12px;opacity:.85;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;-webkit-line-clamp:2}
.tile.m .sc-w .sc-wx{font-size:17px}
.tile .sc-w .sc-wr{display:flex;gap:10px;min-width:0;flex:1}
.tile .sc-w .sc-wr>div{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px}
.tile .sc-w .sc-wl{font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tile .sc-wq{position:absolute;right:10px;top:9px;height:calc(100% - 35px);width:auto;max-width:40%;background:#fff;image-rendering:pixelated;opacity:.95}
.tile .sc-bq{position:absolute;inset:0;padding:8px 8px 26px;display:flex;gap:10px;align-items:center;justify-content:center}
.tile .sc-bq img{height:100%;width:auto;background:#fff;image-rendering:pixelated;flex:none;min-height:0}
.tile.m .sc-bq>div{display:none}
.tile .sc-bq>div{min-width:0;flex:1;text-align:left;font-size:16px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow-wrap:anywhere}
`));

  // =====================================================================
  // CAMERA ȘI DETECȚIA
  // =====================================================================
  const WANT = ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'codabar', 'itf', 'data_matrix', 'aztec', 'pdf417'];
  let detP = null;
  const getDet = () => detP || (detP = (async () => {
    try {
      if (!('BarcodeDetector' in window)) return null;
      const sup = await window.BarcodeDetector.getSupportedFormats();
      const f = WANT.filter(x => sup.includes(x));
      return f.length ? new window.BarcodeDetector({ formats: f }) : null;
    } catch { return null; }
  })());

  const wanted = st => st.vis && st.page === 0 && !document.hidden;
  function setStatus(st, text, big) {
    st.stEl.textContent = big ? '' : text;
    st.msg.hidden = !big;
    st.vf.classList.toggle('nocam', !!big);
    st.ctl.hidden = !!big;
    if (big) { st.msgT.textContent = text; }
  }
  async function camStart(st) {
    if (st.stream || st.starting || !wanted(st)) return;
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { setStatus(st, 'Camera nu e disponibilă în acest browser. Poți scana un cod dintr-o imagine din galerie.', true); return; }
    const gen = ++st.gen;
    st.starting = true; setStatus(st, 'pornesc camera…');
    try {
      const s = await md.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (gen !== st.gen || !wanted(st)) { s.getTracks().forEach(t => t.stop()); return; }
      st.stream = s; st.track = s.getVideoTracks()[0];
      st.video.srcObject = s;
      try { await st.video.play(); } catch { /* pornește singur */ }
      st.det = await getDet();
      if (gen !== st.gen) return;
      let caps = {}; try { caps = st.track.getCapabilities ? st.track.getCapabilities() : {}; } catch { caps = {}; }
      st.caps = caps; st.torchOn = false;
      st.torchB.hidden = !caps.torch; st.torchB.classList.remove('on');
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        const cur = (st.track.getSettings?.() || {}).zoom || caps.zoom.min;
        Object.assign(st.zoom, { min: caps.zoom.min, max: Math.min(caps.zoom.max, caps.zoom.min * 8), step: caps.zoom.step || 0.1, value: cur });
        st.zoomBox.hidden = false;
      } else st.zoomBox.hidden = true;
      st.vf.classList.add('on');
      setStatus(st, st.det ? 'îndreaptă camera spre un cod QR sau de bare' : 'îndreaptă camera spre un cod QR (decodor propriu)');
      loop(st);
    } catch (e) {
      if (gen !== st.gen) return;
      const n = e && e.name;
      setStatus(st, n === 'NotAllowedError' || n === 'SecurityError' ? 'Accesul la cameră a fost refuzat. Permite camera din setările site-ului sau scanează dintr-o imagine.'
        : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'Nu am găsit nicio cameră pe acest dispozitiv. Poți scana dintr-o imagine din galerie.'
          : n === 'NotReadableError' ? 'Camera e folosită de altă aplicație. Închide-o și încearcă din nou.'
            : 'Camera nu a putut porni' + (n ? ' (' + n + ')' : '') + '. Poți scana dintr-o imagine.', true);
    } finally { if (gen === st.gen) st.starting = false; }
  }
  function camStop(st) {
    st.gen++; st.starting = false;
    clearTimeout(st.loopT); st.loopT = 0;
    if (st.stream) st.stream.getTracks().forEach(t => t.stop());
    st.stream = null; st.track = null; st.torchOn = false;
    if (st.video) { st.video.pause?.(); st.video.srcObject = null; }
    if (st.vf) st.vf.classList.remove('on');
  }
  function loop(st) {
    clearTimeout(st.loopT);
    st.loopT = setTimeout(async () => {
      if (!st.stream) return;
      const v = st.video, t0 = performance.now();
      if (!st.paused && v.readyState >= 2 && v.videoWidth) {
        let r = null;
        try {
          if (st.det) {
            const a = await st.det.detect(v);
            if (a && a.length) r = { text: a[0].rawValue, fmt: a[0].format };
          } else {
            st.fno = (st.fno || 0) + 1;
            const q = QRD.decodeSource(v, v.videoWidth, v.videoHeight, 480, st.fno % 3 === 2 ? 1 : 0);
            if (q) r = { text: q.text, fmt: 'qr_code' };
          }
        } catch (e) { if (st.det) st.det = null; /* detectorul sistemului a căzut → decodorul propriu */ }
        if (r && r.text && st.stream) found(st, r);
      }
      if (st.stream) { st.loopT = 0; loop(st); }
      st.lastCost = performance.now() - t0;
    }, 110);
  }
  function found(st, r) {
    const now = Date.now();
    if (r.text === st.lastText && now - st.lastAt < 3000) return;
    st.lastText = r.text; st.lastAt = now;
    if (prefs.scanner_vib !== false) vibrate([60]);
    beep();
    const e = addHist(r.text, r.fmt);
    st.vf.classList.add('hit'); setTimeout(() => st.vf.classList.remove('hit'), 250);
    showResult(st, e);
    if (!prefs.scanner_cont) { st.paused = true; st.vf.classList.add('paused'); setStatus(st, 'cod găsit · atinge imaginea ca să scanezi din nou'); }
  }
  function resume(st) {
    st.paused = false; st.vf.classList.remove('paused'); st.lastText = '';
    if (st.stream) setStatus(st, 'îndreaptă camera spre un cod');
    else camStart(st);
  }
  function showResult(st, e) {
    st.shown = e.id;
    st.res.replaceChildren(resultCard(interpret(e.text, e.fmt), { again: st.stream && !prefs.scanner_cont ? () => resume(st) : null }));
    anim.pop(st.res.firstChild);
    paintRecent(st);
  }
  async function torch(st) {
    if (!st.track || !(st.caps && st.caps.torch)) { toast(st.track ? 'Lanterna nu e suportată de această cameră.' : 'Pornește întâi camera.'); return; }
    try { await st.track.applyConstraints({ advanced: [{ torch: !st.torchOn }] }); st.torchOn = !st.torchOn; st.torchB.classList.toggle('on', st.torchOn); }
    catch { toast('Nu am putut porni lanterna.'); }
  }
  let zT = 0;
  function setZoom(st, v) {
    clearTimeout(zT);
    zT = setTimeout(() => { if (st.track) st.track.applyConstraints({ advanced: [{ zoom: +v }] }).catch(() => {}); }, 40);
  }

  // scanare din fișier (galerie)
  async function scanFile(st, file) {
    if (!file) return;
    toast('caut coduri în imagine…', 1200);
    let bmp;
    try { bmp = await createImageBitmap(file); }
    catch {
      try {
        const url = URL.createObjectURL(file);
        bmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch { toast('Nu am putut citi imaginea.'); return; }
    }
    const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight;
    let r = null;
    const det = await getDet();
    if (det) { try { const a = await det.detect(bmp); if (a && a.length) r = { text: a[0].rawValue, fmt: a[0].format }; } catch { /* decodorul propriu */ } }
    if (!r) {
      for (const max of [480, 800, 1200]) {
        const q = QRD.decodeSource(bmp, W, H, max, 'hard');
        if (q) { r = { text: q.text, fmt: 'qr_code' }; break; }
        if (Math.max(W, H) <= max) break;
      }
    }
    bmp.close?.();
    if (!r) { toast(det ? 'Nu am găsit niciun cod în imagine.' : 'Nu am găsit niciun cod QR în imagine.'); return; }
    if (prefs.scanner_vib !== false) vibrate([60]);
    beep();
    const e = addHist(r.text, r.fmt);
    if (st.page === 0) showResult(st, e); else { openDetail(st, e); paintRecent(st); }
  }

  // =====================================================================
  // PAGINI
  // =====================================================================
  function rowFor(st, e, opts = {}) {
    const info = interpret(e.text, e.fmt), T = TYPES[info.type] || TYPES.text;
    const row = h('div', { class: 'sc-row', role: 'button', tabindex: '0', onclick: () => openDetail(st, e) },
      h('div', { class: 'sc-sq', style: { background: T.c }, html: ic(T.i, '') }),
      h('div', { class: 'sc-rt' }, h('div', { class: 'sc-r1' }, info.title.split('\n')[0]),
        h('div', { class: 'sc-r2' }, e.pin ? h('b', {}, 'fixat · ') : '', T.n + ' · ' + ago(e.t))),
      opts.menu === false ? null : h('button', { class: 'sc-rm', 'aria-label': 'opțiuni', html: ic('sc_more', ''), onclick: ev => { ev.stopPropagation(); menu(st, e); } }));
    row.addEventListener('keydown', ev => { if (ev.key === 'Enter') openDetail(st, e); });
    if (opts.menu !== false) longPress(row, () => menu(st, e));
    return row;
  }
  function menu(st, e) {
    sheet(interpret(e.text, e.fmt).title.slice(0, 60), [
      { label: e.pin ? 'anulează fixarea' : 'fixează sus', run: () => { if (e.pin) delete e.pin; else e.pin = true; savePrefs(); repaint(st); } },
      { label: 'copiază textul', run: () => copy(e.text) },
      { label: 'arată ca cod QR', run: () => toGen(st, e.text) },
      { label: 'șterge', danger: true, run: () => { const H = hist(), i = H.indexOf(e); if (i >= 0) H.splice(i, 1); savePrefs(); repaint(st); toast('șters din istoric'); } },
    ]);
  }
  function repaint(st) { paintRecent(st); if (st.histPainted) paintHist(st); }
  function openDetail(st, e) {
    layer((el, close) => {
      const info = interpret(e.text, e.fmt);
      el.append(appHead('SCANNER', (TYPES[info.type] || TYPES.text).n).el,
        h('div', { class: 'app-body' }, resultCard(info, { when: e.t }),
          info.type !== 'text' ? h('div', {}, h('h4', { class: 'sc-h4' }, 'conținut brut'), h('div', { class: 'sc-info', style: { whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace,monospace', marginTop: '4px' } }, e.text)) : null),
        appbar([
          { icon: 'sc_copy', label: 'copiază', run: () => copy(e.text) },
          { icon: 'sc_share', label: 'partajează', run: () => share(e.text) },
          { icon: 'sc_qr', label: 'cod QR', run: () => { close(); toGen(st, e.text); } },
          { icon: 'sc_pin', label: e.pin ? 'desfixează' : 'fixează', run: () => { if (e.pin) delete e.pin; else e.pin = true; savePrefs(); repaint(st); toast(e.pin ? 'fixat sus' : 'nu mai e fixat'); } },
          { icon: 'trash', label: 'șterge', run: () => { const H = hist(), i = H.indexOf(e); if (i >= 0) H.splice(i, 1); savePrefs(); repaint(st); close(); } },
        ]));
    });
  }
  function paintRecent(st) {
    const H = hist().slice().sort((a, b) => b.t - a.t).filter(e => e.id !== st.shown).slice(0, 4);
    st.recent.replaceChildren();
    if (!H.length) { st.recent.append(h('div', { class: 'sc-info', style: { padding: '6px 0' } }, 'Codurile scanate apar aici și în pagina „istoric”. Recunosc linkuri, rețele Wi‑Fi, contacte, e-mailuri, numere de telefon, SMS-uri, locuri și coduri de produs (EAN/ISBN).')); return; }
    st.recent.append(h('h4', { class: 'sc-h4' }, 'ultimele scanări'), ...H.map(e => rowFor(st, e, { menu: false })));
  }
  function paintHist(st) {
    st.histPainted = true;
    const q = fold(st.q.value.trim()), all = hist();
    const list = all.filter(e => !q || fold(e.text).includes(q) || fold((TYPES[interpret(e.text, e.fmt).type] || {}).n).includes(q))
      .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.t - a.t);
    st.hcnt.textContent = q ? `${list.length} din ${all.length}` : `${all.length} / ${MAXH}`;
    st.hlist.replaceChildren();
    if (!all.length) { st.hlist.append(emptyState({ icon: 'scanner', title: 'niciun cod încă', text: 'Scanează un cod QR sau de bare cu camera ori dintr-o imagine; ultimele 100 rămân aici.', action: { label: 'scanează', run: () => st.go(0) } })); return; }
    if (!list.length) { st.hlist.append(h('div', { class: 'sc-info', style: { padding: '14px 0' } }, 'Niciun rezultat pentru căutare.')); return; }
    const frag = document.createDocumentFragment();
    for (const e of list) frag.append(rowFor(st, e));
    st.hlist.append(frag);
    anim.stagger(st.hlist);
  }

  // ---------- generator ----------
  const wEsc = s => String(s).replace(/([\\;,:"])/g, '\\$1');
  const vEsc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  function genText(st) {
    const F = st.F, k = st.gtype;
    if (k === 'text') return F.text.value;
    if (k === 'link') { const u = F.url.value.trim(); return !u ? '' : /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u; }
    if (k === 'wifi') {
      const s = F.ssid.value; if (!s) return '';
      const sec = st.wsec;
      return `WIFI:T:${sec};S:${wEsc(s)};` + (sec !== 'nopass' ? `P:${wEsc(F.wpass.value)};` : '') + (st.whid ? 'H:true;' : '') + ';';
    }
    const c = { prenume: F.pren.value.trim(), nume: F.num.value.trim(), tel: F.tel.value.trim(), email: F.mail.value.trim(), org: F.org.value.trim() };
    if (!c.prenume && !c.nume && !c.tel && !c.email) return '';
    return ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(c.nume)};${vEsc(c.prenume)};;;`, `FN:${vEsc([c.prenume, c.nume].filter(Boolean).join(' '))}`,
      c.tel && `TEL;TYPE=CELL:${c.tel}`, c.email && `EMAIL:${c.email}`, c.org && `ORG:${vEsc(c.org)}`, 'END:VCARD'].filter(Boolean).join('\r\n');
  }
  let gT = 0, saveT = 0;
  function redraw(st, now) {
    clearTimeout(gT);
    gT = setTimeout(() => {
      const txt = genText(st), n = new TextEncoder().encode(txt).length;
      st.gtxt = '';
      if (!window.MZQR) { st.qbox.classList.add('off'); st.ginfo.textContent = 'Generatorul QR nu e disponibil în acest profil.'; st.ginfo.className = 'sc-info bad'; return; }
      if (!txt) { st.qbox.classList.add('off'); window.MZQR.draw(st.gcv, 'Mozaic'); st.ginfo.textContent = 'Completează câmpurile; codul se desenează pe loc.'; st.ginfo.className = 'sc-info'; return; }
      const ok = window.MZQR.draw(st.gcv, txt);
      st.qbox.classList.toggle('off', !ok);
      if (!ok) { st.ginfo.textContent = `Prea lung pentru un cod QR: ${n} octeți (maximum aproximativ 213).`; st.ginfo.className = 'sc-info bad'; return; }
      st.gtxt = txt;
      const q = window.MZQR.encode(txt);
      st.ginfo.textContent = `${n} octeți · versiunea ${q ? q.version : '?'} · ${q ? q.n + '×' + q.n : ''} module`; st.ginfo.className = 'sc-info';
      clearTimeout(saveT);
      saveT = setTimeout(() => { if (prefs.scanner_gen !== txt) { prefs.scanner_gen = txt; savePrefs(); } }, 1200);
    }, now ? 0 : 120);
  }
  function setGType(st, k) {
    st.gtype = k;
    for (const [id, b] of Object.entries(st.gchips)) b.classList.toggle('on', id === k);
    for (const [id, f] of Object.entries(st.gforms)) f.hidden = id !== k;
    redraw(st, true);
  }
  function toGen(st, text) {
    st.go(2);
    if (/^WIFI:|^BEGIN:VCARD/i.test(text) || !/^(https?:\/\/|www\.)\S+$/i.test(text)) { st.F.text.value = text; setGType(st, 'text'); }
    else { st.F.url.value = text; setGType(st, 'link'); }
  }
  async function pickContact(st) {
    let list = [];
    try { const r = await fetch(fileUrl(CPATH), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (Array.isArray(j)) list = j; } } catch { /* nimic */ }
    if (!list.length) { toast('Nu ai contacte salvate.'); return; }
    list.sort((a, b) => cName(a).localeCompare(cName(b), 'ro'));
    sheet('alege contactul', list.slice(0, 60).map(c => ({ label: cName(c) || c.companie || '(fără nume)', run: () => {
      Object.assign(st.F, {}); st.F.pren.value = c.prenume || ''; st.F.num.value = c.nume || ''; st.F.tel.value = c.mobil || c.telefon || '';
      st.F.mail.value = c.email || ''; st.F.org.value = c.companie || ''; redraw(st, true);
    } })));
  }
  function genBlob(st) { return new Promise(r => st.gcv.toBlob(r, 'image/png')); }
  async function saveImg(st) {
    if (!st.gtxt) { toast('Nu există încă un cod de salvat.'); return; }
    const b = await genBlob(st); if (!b) return;
    const url = URL.createObjectURL(b), a = h('a', { href: url, download: 'cod-qr-' + new Date().toISOString().slice(0, 10) + '.png', style: { display: 'none' } });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    prefs.scanner_gen = st.gtxt; savePrefs();
    toast('imaginea a fost salvată');
  }
  async function shareImg(st) {
    if (!st.gtxt) { toast('Nu există încă un cod de partajat.'); return; }
    prefs.scanner_gen = st.gtxt; savePrefs();
    const b = await genBlob(st);
    const f = b && new File([b], 'cod-qr.png', { type: 'image/png' });
    try {
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Cod QR' });
      else if (navigator.share) await navigator.share({ title: 'Cod QR', text: st.gtxt });
      else toast('Partajarea nu e disponibilă aici; folosește „salvează imaginea”.');
    } catch { /* anulat */ }
  }
  function buildGen(st) {
    const F = st.F = {};
    const inp = (k, ph, type = 'text', full) => (F[k] = h('input', { class: 'field' + (full ? ' sc-full' : ''), type, placeholder: ph, autocomplete: 'off', spellcheck: 'false', oninput: () => redraw(st) }));
    F.text = h('textarea', { class: 'field sc-full', placeholder: 'scrie textul…', oninput: () => redraw(st) });
    st.wsec = 'WPA'; st.whid = false;
    const secs = h('div', { class: 'sc-sel sc-full' }, [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'fără parolă']].map(([k, n]) =>
      h('button', { class: k === 'WPA' ? 'on' : '', onclick: ev => { st.wsec = k; for (const b of secs.children) b.classList.toggle('on', b === ev.currentTarget); F.wpass.disabled = k === 'nopass'; redraw(st); } }, n)));
    const hid = h('div', { class: 'toggle' }, h('i'));
    st.gforms = {
      text: h('div', { class: 'sc-form' }, F.text),
      link: h('div', { class: 'sc-form' }, inp('url', 'https://exemplu.ro', 'url', true)),
      wifi: h('div', { class: 'sc-form' }, inp('ssid', 'numele rețelei (SSID)', 'text', true), inp('wpass', 'parola', 'text', true), secs,
        h('button', { class: 'sc-tg sc-full', onclick: () => { st.whid = !st.whid; hid.classList.toggle('on', st.whid); redraw(st); } }, hid, 'rețea ascunsă')),
      contact: h('div', { class: 'sc-form' }, inp('pren', 'prenume'), inp('num', 'nume'), inp('tel', 'telefon', 'tel'), inp('mail', 'e-mail', 'email'), inp('org', 'companie', 'text', true),
        h('button', { class: 'btn sc-b sc-full', style: { justifyContent: 'center' }, onclick: () => pickContact(st) }, 'completează din contacte')),
    };
    st.gchips = {};
    const chips = h('div', { class: 'sc-chips' }, [['text', 'text'], ['link', 'link'], ['wifi', 'Wi‑Fi'], ['contact', 'contact']].map(([k, n]) =>
      (st.gchips[k] = h('button', { class: 'sc-chip', onclick: () => setGType(st, k) }, n))));
    st.gcv = h('canvas', { width: 10, height: 10 });
    st.qbox = h('div', { class: 'sc-qr off' }, st.gcv);
    st.ginfo = h('div', { class: 'sc-info' });
    const B = (label, run, acc) => h('button', { class: 'btn sc-b' + (acc ? ' acc' : ''), onclick: run }, label);
    const box = h('div', {}, chips, ...Object.values(st.gforms),
      h('div', { class: 'sc-out' }, st.qbox, h('div', { class: 'sc-oi' },
        B('salvează imaginea', () => saveImg(st), true), B('partajează', () => shareImg(st)),
        B('copiază textul', () => { if (st.gtxt) copy(st.gtxt); else toast('Nu există încă text.'); }), st.ginfo)));
    setGType(st, 'text');
    return box;
  }

  // ---------- placa ----------
  const miniQR = new Map();   // text → dataURL (câteva intrări, ca placa să nu regenereze la fiecare apel)
  function miniUrl(text) {
    if (miniQR.has(text)) return miniQR.get(text);
    const c = document.createElement('canvas');
    const url = window.MZQR && window.MZQR.draw(c, text) ? c.toDataURL('image/png') : '';
    if (miniQR.size > 6) miniQR.delete(miniQR.keys().next().value);
    miniQR.set(text, url);
    return url;
  }
  function live(L) {
    const H = hist(), last = H.length ? H.reduce((a, b) => (b.t > a.t ? b : a)) : null, gen = prefs.scanner_gen;
    const badge = L.tile.querySelector('.badge');
    if (L.size === 's') { if (badge) badge.textContent = ''; L.hasBack = false; return; }
    const sig = [L.size, last && last.id, last && Math.floor((Date.now() - last.t) / 60000), gen].join('|');
    if (L._scSig === sig) return;
    L._scSig = sig;
    if (!last) { L.front.innerHTML = ic('scanner'); }
    else {
      const info = interpret(last.text, last.fmt), T = TYPES[info.type] || TYPES.text;
      const head = h('div', { class: 'sc-wt', html: ic(T.i, '') }, h('span', {}, T.n + ' · ' + ago(last.t)));
      const body = h('div', { class: 'sc-wx' }, info.title.split('\n').slice(0, 3).join(' '));
      const w = h('div', { class: 'sc-w' }, head, body);
      const today = H.filter(e => new Date(e.t).toDateString() === new Date().toDateString()).length;
      const det = info.type === 'url' ? info.url.replace(/^https?:\/\//i, '') : info.type === 'wifi' ? info.sub : info.type === 'contact' ? (info.contact.mobil || info.contact.telefon || info.contact.email || info.sub) : info.sub;
      w.append(h('div', { class: 'sc-wd' }, det || (FMT_NAME[last.fmt] || '')), h('div', { class: 'sc-wl', style: { marginTop: 'auto' } }, `${H.length} în istoric` + (today ? ` · ${today} azi` : '')));
      L.front.innerHTML = '';
      const qu = L.size === 'w' && !ONE_D.includes(last.fmt) ? miniUrl(last.text) : '';
      if (qu) { w.style.right = '42%'; L.front.append(w, h('img', { class: 'sc-wq', src: qu, alt: '' })); } else L.front.append(w);
    }
    const url = gen ? miniUrl(gen) : '';
    L.hasBack = !!url;
    L.back.innerHTML = '';
    if (url) {
      const i = interpret(gen);
      L.back.append(h('div', { class: 'sc-bq' }, h('img', { src: url, alt: 'cod QR' }),
        h('div', {}, h('div', { style: { fontSize: '12px', opacity: '.85' } }, 'ultimul cod generat · ' + (TYPES[i.type] || TYPES.text).n), i.title.slice(0, 120))));
    }
  }

  // =====================================================================
  // ÎNREGISTRARE
  // =====================================================================
  register({
    id: 'scanner', name: 'Scanner', icon: 'scanner', color: '#2b5797',
    build(el, st) {
      Object.assign(st, { gen: 0, page: 0, vis: false, paused: false });
      st.video = h('video', { playsinline: '', muted: '', autoplay: '' });
      st.video.muted = true;
      st.msgT = h('div', {});
      st.file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: () => { const f = st.file.files[0]; st.file.value = ''; scanFile(st, f); } });
      st.msg = h('div', { class: 'sc-msg', hidden: '' }, h('div', { class: 'es-ic', style: { width: '64px', height: '64px', marginBottom: '0' }, html: ic('scanner', '') }), st.msgT,
        h('div', { style: { display: 'flex', gap: '6px' } },
          h('button', { class: 'btn acc sc-b', onclick: ev => { ev.stopPropagation(); st.file.click(); } }, 'din imagine'),
          h('button', { class: 'btn sc-b', onclick: ev => { ev.stopPropagation(); camStop(st); camStart(st); } }, 'reîncearcă')));
      st.torchB = h('button', { class: 'round', 'aria-label': 'lanternă', hidden: '', html: ic('sc_flash', ''), onclick: ev => { ev.stopPropagation(); torch(st); } });
      st.vf = h('div', { class: 'sc-vf', onclick: () => { if (st.paused) resume(st); } }, st.video,
        h('div', { class: 'sc-fr' }, h('i'), h('i'), h('i'), h('i'), h('b', { class: 'sc-ln' })), st.msg,
        h('div', { class: 'sc-vb', style: { right: '8px' } }, st.torchB,
          h('button', { class: 'round', 'aria-label': 'din imagine', html: ic('sc_img', ''), onclick: ev => { ev.stopPropagation(); st.file.click(); } })));
      st.zoom = h('input', { type: 'range', min: 1, max: 2, step: 0.1, value: 1, 'aria-label': 'zoom', oninput: () => setZoom(st, st.zoom.value) });
      st.zoomBox = h('div', { class: 'sc-zm', hidden: '' }, h('span', {}, '1×'), st.zoom, h('span', {}, 'zoom'));
      st.stEl = h('div', { class: 'sc-st' });
      st.res = h('div', {});
      st.recent = h('div', {});
      st.ctl = h('div', { class: 'sc-ctl' }, st.stEl, st.zoomBox);
      const scanPage = h('div', { class: 'sc-scan' }, st.vf, st.ctl, st.res, st.recent, st.file);

      st.q = h('input', { class: 'field', type: 'search', placeholder: 'caută în istoric', oninput: () => paintHist(st) });
      st.hcnt = h('span', { class: 'sc-cnt' });
      st.hlist = h('div', {});
      const histPage = h('div', {}, h('div', { class: 'sc-srch' }, st.q, st.hcnt), st.hlist);
      const genPage = buildGen(st);

      const pv = pivot('SCANNER', [
        { title: 'scanează', el: scanPage },
        { title: 'istoric', el: histPage, onShow: () => paintHist(st) },
        { title: 'generează', el: genPage, onShow: () => redraw(st, true) },
      ]);
      el.append(pv, appbar([
        { icon: 'sc_img', label: 'din imagine', run: () => st.file.click() },
        { icon: 'sc_flash', label: 'lanternă', run: () => torch(st) },
        { icon: 'sc_set', label: 'setări', run: () => settings(st) },
      ]));
      const box = el.querySelector('.pv-pages');
      st.go = i => box.go(i);
      box.addEventListener('scroll', () => {
        const i = Math.round(box.scrollLeft / Math.max(1, box.clientWidth));
        if (i === st.page) return;
        st.page = i;
        if (i === 0) camStart(st); else camStop(st);
      }, { passive: true });
      st.onVis = () => { if (document.hidden) camStop(st); else camStart(st); };
      document.addEventListener('visibilitychange', st.onVis);
      paintRecent(st);
    },
    show(el, st, arg) {
      st.vis = true;
      paintRecent(st);
      if (st.histPainted) paintHist(st);
      if (arg && arg.generate) toGen(st, String(arg.generate));
      else if (arg && arg.history) st.go(1);
      camStart(st);
    },
    hide(el, st) { st.vis = false; camStop(st); },
    kill(st) {
      st.vis = false; camStop(st);
      if (st.onVis) document.removeEventListener('visibilitychange', st.onVis);
    },
    live,
  });
  function settings(st) {
    const yn = v => (v ? 'da' : 'nu');
    sheet('setări scanner', [
      { label: `bip la detectare: ${yn(prefs.scanner_beep !== false)}`, run: () => { prefs.scanner_beep = prefs.scanner_beep === false; savePrefs(); toast('bip: ' + yn(prefs.scanner_beep)); } },
      { label: `vibrație la detectare: ${yn(prefs.scanner_vib !== false)}`, run: () => { prefs.scanner_vib = prefs.scanner_vib === false; savePrefs(); toast('vibrație: ' + yn(prefs.scanner_vib)); } },
      { label: `scanare continuă: ${yn(!!prefs.scanner_cont)}`, run: () => { prefs.scanner_cont = !prefs.scanner_cont; savePrefs(); if (prefs.scanner_cont && st.paused) resume(st); toast('scanare continuă: ' + yn(prefs.scanner_cont)); } },
      { label: 'golește istoricul (păstrează fixatele)', danger: true, run: async () => {
        if (!(await confirmBox('Istoric', 'Ștergi toate scanările nefixate?', 'șterge'))) return;
        prefs[HKEY] = hist().filter(e => e.pin); savePrefs(); repaint(st); toast('istoricul a fost golit');
      } },
    ]);
  }
})();
