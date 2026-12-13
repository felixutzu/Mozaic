// Șah — partidă completă contra calculatorului (motor propriu alpha-beta într-un Web Worker) sau doi jucători pe același telefon.
// Notație românească: R rege, D damă, T turn, N nebun, C cal. Partida curentă și statisticile stau în prefs (sah, sah_st).
// Desenele pieselor urmează piesele „Cburnett” (Wikimedia, CC BY-SA 3.0).
(() => {
  // ======================= MOTORUL (fără nimic din afară: rulează și în Worker) =======================
  function SahCore() {
    const PV = [0, 100, 320, 330, 500, 900, 0], PH = [0, 0, 1, 1, 2, 4, 0];
    const KN = [33, 31, 18, 14, -33, -31, -18, -14], KG = [1, -1, 16, -16, 17, 15, -17, -15], BD = [17, 15, -17, -15], RD = [1, -1, 16, -16];
    const INF = 32000, MATE = 30000, MAXP = 4096;
    const b = new Int8Array(128), S64 = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) S64.push(r * 16 + f);
    let side = 0, castle = 0, ep = -1, half = 0, moveNo = 1, lo = 0, hi = 0, gp = 0;
    const ksq = [4, 116];
    const sMove = new Int32Array(MAXP), sCap = new Int8Array(MAXP), sCastle = new Int8Array(MAXP), sEp = new Int16Array(MAXP), sHalf = new Int16Array(MAXP), sLo = new Int32Array(MAXP), sHi = new Int32Array(MAXP);
    const pLo = new Int32Array(MAXP + 1), pHi = new Int32Array(MAXP + 1);
    // Zobrist (determinist)
    let seed = 0x2545F491;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
    const zL = new Int32Array(16 * 128), zH = new Int32Array(16 * 128), zCL = new Int32Array(16), zCH = new Int32Array(16), zEL = new Int32Array(128), zEH = new Int32Array(128);
    for (let i = 0; i < zL.length; i++) { zL[i] = rnd(); zH[i] = rnd(); }
    for (let i = 0; i < 16; i++) { zCL[i] = rnd(); zCH[i] = rnd(); }
    for (let i = 0; i < 128; i++) { zEL[i] = rnd(); zEH[i] = rnd(); }
    const zSL = rnd(), zSH = rnd();
    const cm = new Int8Array(128).fill(15);
    cm[0] = 13; cm[7] = 14; cm[4] = 12; cm[112] = 7; cm[119] = 11; cm[116] = 3;
    const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
    const sqOf = n => (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97);

    // tabele piesă-pătrat (din perspectiva albului, a8 primul)
    const T = {
      1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
      2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
      3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
      4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
      5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
      6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    };
    const KE = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
    const PADV = [0, 0, 8, 16, 30, 50, 80, 0];
    const MG = [], EG = [];
    for (let t = 1; t <= 6; t++) {
      MG[t] = new Int16Array(64); EG[t] = new Int16Array(64);
      for (let i = 0; i < 64; i++) {
        MG[t][i] = PV[t] + T[t][i];
        EG[t][i] = PV[t] + (t === 6 ? KE[i] : t === 1 ? (T[1][i] >> 1) + PADV[7 - (i >> 3)] + 20 : T[t][i]);
      }
    }

    function hashAll() {
      lo = 0; hi = 0;
      for (const s of S64) if (b[s]) { lo ^= zL[b[s] * 128 + s]; hi ^= zH[b[s] * 128 + s]; }
      if (side) { lo ^= zSL; hi ^= zSH; }
      lo ^= zCL[castle]; hi ^= zCH[castle];
      if (ep >= 0) { lo ^= zEL[ep]; hi ^= zEH[ep]; }
    }
    function setFen(fen) {
      b.fill(0);
      const p = String(fen).trim().split(/\s+/), rows = p[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        for (const ch of rows[r] || '') {
          if (ch >= '1' && ch <= '8') { f += +ch; continue; }
          const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1, s = (7 - r) * 16 + f;
          if (t && f < 8) { const c = ch === ch.toLowerCase() ? 1 : 0; b[s] = t | c << 3; if (t === 6) ksq[c] = s; }
          f++;
        }
      }
      side = p[1] === 'b' ? 1 : 0;
      const c = p[2] || '-';
      castle = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      ep = p[3] && p[3] !== '-' ? sqOf(p[3]) : -1;
      half = +p[4] || 0; moveNo = +p[5] || 1; gp = 0;
      hashAll(); pLo[0] = lo; pHi[0] = hi;
    }
    function fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          const ch = 'pnbrqk'[(p & 7) - 1];
          s += p & 8 ? ch : ch.toUpperCase();
        }
        if (e) s += e;
        if (r) s += '/';
      }
      const c = (castle & 1 ? 'K' : '') + (castle & 2 ? 'Q' : '') + (castle & 4 ? 'k' : '') + (castle & 8 ? 'q' : '');
      return s + ' ' + (side ? 'b' : 'w') + ' ' + (c || '-') + ' ' + (ep >= 0 ? sqName(ep) : '-') + ' ' + half + ' ' + moveNo;
    }

    function attacked(sq, by) {
      if (by === 0) {
        if (!((sq - 15) & 0x88) && b[sq - 15] === 1) return true;
        if (!((sq - 17) & 0x88) && b[sq - 17] === 1) return true;
      } else {
        if (!((sq + 15) & 0x88) && b[sq + 15] === 9) return true;
        if (!((sq + 17) & 0x88) && b[sq + 17] === 9) return true;
      }
      const o = by << 3, nk = 2 | o, kk = 6 | o, bb = 3 | o, rr = 4 | o, qq = 5 | o;
      for (let i = 0; i < 8; i++) { const t = sq + KN[i]; if (!(t & 0x88) && b[t] === nk) return true; }
      for (let i = 0; i < 8; i++) { const t = sq + KG[i]; if (!(t & 0x88) && b[t] === kk) return true; }
      for (let i = 0; i < 4; i++) {
        const d = BD[i]; let t = sq + d;
        while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === bb || p === qq) return true; break; } t += d; }
      }
      for (let i = 0; i < 4; i++) {
        const d = RD[i]; let t = sq + d;
        while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === rr || p === qq) return true; break; } t += d; }
      }
      return false;
    }
    // mutare: from | to<<7 | promo<<14 | flag<<17 (1 captură, 2 en passant, 4 rocadă, 8 doi pași)
    function promo(list, n, fr, to, fl, capsOnly) {
      list[n++] = fr | to << 7 | 5 << 14 | fl << 17;
      if (!capsOnly) for (let t = 4; t >= 2; t--) list[n++] = fr | to << 7 | t << 14 | fl << 17;
      return n;
    }
    function gen(list, capsOnly) {
      let n = 0;
      const us = side, them = us ^ 1;
      for (let i = 0; i < 64; i++) {
        const sq = S64[i], p = b[sq];
        if (!p || (p >> 3) !== us) continue;
        const t = p & 7;
        if (t === 1) {
          const dir = us ? -16 : 16, last = us ? 0 : 7, start = us ? 6 : 1, to = sq + dir;
          if (!(to & 0x88) && !b[to]) {
            if ((to >> 4) === last) n = promo(list, n, sq, to, 0, capsOnly);
            else if (!capsOnly) {
              list[n++] = sq | to << 7;
              if ((sq >> 4) === start && !b[to + dir]) list[n++] = sq | (to + dir) << 7 | 8 << 17;
            }
          }
          for (let k = 0; k < 2; k++) {
            const c = sq + dir + (k ? 1 : -1);
            if (c & 0x88) continue;
            const q = b[c];
            if (q && (q >> 3) === them) { if ((c >> 4) === last) n = promo(list, n, sq, c, 1, capsOnly); else list[n++] = sq | c << 7 | 1 << 17; }
            else if (c === ep && !q) list[n++] = sq | c << 7 | 3 << 17;
          }
        } else if (t === 2 || t === 6) {
          const D = t === 2 ? KN : KG;
          for (let k = 0; k < 8; k++) {
            const to = sq + D[k];
            if (to & 0x88) continue;
            const q = b[to];
            if (!q) { if (!capsOnly) list[n++] = sq | to << 7; }
            else if ((q >> 3) === them) list[n++] = sq | to << 7 | 1 << 17;
          }
          if (t === 6 && !capsOnly) {
            if (us === 0 && sq === 4) {
              if ((castle & 1) && !b[5] && !b[6] && b[7] === 4 && !attacked(4, 1) && !attacked(5, 1) && !attacked(6, 1)) list[n++] = 4 | 6 << 7 | 4 << 17;
              if ((castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === 4 && !attacked(4, 1) && !attacked(3, 1) && !attacked(2, 1)) list[n++] = 4 | 2 << 7 | 4 << 17;
            } else if (us === 1 && sq === 116) {
              if ((castle & 4) && !b[117] && !b[118] && b[119] === 12 && !attacked(116, 0) && !attacked(117, 0) && !attacked(118, 0)) list[n++] = 116 | 118 << 7 | 4 << 17;
              if ((castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === 12 && !attacked(116, 0) && !attacked(115, 0) && !attacked(114, 0)) list[n++] = 116 | 114 << 7 | 4 << 17;
            }
          }
        } else {
          const D = t === 3 ? BD : t === 4 ? RD : KG, nd = D.length;
          for (let k = 0; k < nd; k++) {
            const d = D[k]; let to = sq + d;
            while (!(to & 0x88)) {
              const q = b[to];
              if (!q) { if (!capsOnly) list[n++] = sq | to << 7; }
              else { if ((q >> 3) === them) list[n++] = sq | to << 7 | 1 << 17; break; }
              to += d;
            }
          }
        }
      }
      return n;
    }
    function make(m) {
      const fr = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17;
      const pc = b[fr];
      let cap = b[to];
      sMove[gp] = m; sCastle[gp] = castle; sEp[gp] = ep; sHalf[gp] = half; sLo[gp] = lo; sHi[gp] = hi;
      lo ^= zL[pc * 128 + fr]; hi ^= zH[pc * 128 + fr];
      if (fl & 2) {
        const cs = to + (side ? 16 : -16);
        cap = b[cs]; b[cs] = 0; lo ^= zL[cap * 128 + cs]; hi ^= zH[cap * 128 + cs];
      } else if (cap) { lo ^= zL[cap * 128 + to]; hi ^= zH[cap * 128 + to]; }
      sCap[gp] = cap;
      const np = pr ? (pr | side << 3) : pc;
      b[to] = np; b[fr] = 0;
      lo ^= zL[np * 128 + to]; hi ^= zH[np * 128 + to];
      if (fl & 4) {
        const rf = to > fr ? fr + 3 : fr - 4, rt = to > fr ? fr + 1 : fr - 1, rp = b[rf];
        b[rt] = rp; b[rf] = 0;
        lo ^= zL[rp * 128 + rf] ^ zL[rp * 128 + rt]; hi ^= zH[rp * 128 + rf] ^ zH[rp * 128 + rt];
      }
      if ((pc & 7) === 6) ksq[side] = to;
      lo ^= zCL[castle]; hi ^= zCH[castle];
      castle &= cm[fr] & cm[to];
      lo ^= zCL[castle]; hi ^= zCH[castle];
      if (ep >= 0) { lo ^= zEL[ep]; hi ^= zEH[ep]; }
      ep = (fl & 8) ? (fr + to) >> 1 : -1;
      if (ep >= 0) { lo ^= zEL[ep]; hi ^= zEH[ep]; }
      half = ((pc & 7) === 1 || cap) ? 0 : half + 1;
      if (side) moveNo++;
      side ^= 1; lo ^= zSL; hi ^= zSH;
      gp++; pLo[gp] = lo; pHi[gp] = hi;
      if (attacked(ksq[side ^ 1], side)) { unmake(); return false; }
      return true;
    }
    function unmake() {
      gp--;
      const m = sMove[gp], fr = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17;
      side ^= 1;
      if (side) moveNo--;
      const pc = pr ? (1 | side << 3) : b[to], cap = sCap[gp];
      b[fr] = pc;
      if (fl & 2) { b[to] = 0; b[to + (side ? 16 : -16)] = cap; } else b[to] = cap;
      if (fl & 4) {
        if (to > fr) { b[fr + 3] = b[fr + 1]; b[fr + 1] = 0; } else { b[fr - 4] = b[fr - 1]; b[fr - 1] = 0; }
      }
      if ((pc & 7) === 6) ksq[side] = fr;
      castle = sCastle[gp]; ep = sEp[gp]; half = sHalf[gp]; lo = sLo[gp]; hi = sHi[gp];
    }
    function makeNull() {
      sMove[gp] = 0; sCap[gp] = 0; sCastle[gp] = castle; sEp[gp] = ep; sHalf[gp] = half; sLo[gp] = lo; sHi[gp] = hi;
      if (ep >= 0) { lo ^= zEL[ep]; hi ^= zEH[ep]; }
      ep = -1; half = 0; side ^= 1; lo ^= zSL; hi ^= zSH;
      gp++; pLo[gp] = lo; pHi[gp] = hi;
    }
    function unmakeNull() { gp--; side ^= 1; castle = sCastle[gp]; ep = sEp[gp]; half = sHalf[gp]; lo = sLo[gp]; hi = sHi[gp]; }
    const inCheck = () => attacked(ksq[side], side ^ 1);
    function legal() {
      const buf = new Int32Array(320), n = gen(buf, false), out = [];
      for (let i = 0; i < n; i++) if (make(buf[i])) { unmake(); out.push(buf[i]); }
      return out;
    }
    const uci = m => sqName(m & 127) + sqName((m >> 7) & 127) + ['', '', 'n', 'b', 'r', 'q'][(m >> 14) & 7];
    function fromUci(u) { for (const m of legal()) if (uci(m) === u) return m; return 0; }
    function isRep() {
      for (let k = gp - 2, lim = gp - half; k >= lim && k >= 0; k -= 2) if (pLo[k] === lo && pHi[k] === hi) return true;
      return false;
    }
    function repCount() {
      let c = 0;
      for (let k = gp, lim = gp - half; k >= lim && k >= 0; k -= 2) if (pLo[k] === lo && pHi[k] === hi) c++;
      return c;
    }
    function insufficient() {
      let minors = 0, kn = 0; const bc = [0, 0];
      for (const s of S64) {
        const t = b[s] & 7;
        if (t === 1 || t === 4 || t === 5) return false;
        if (t === 2) { minors++; kn++; }
        else if (t === 3) { minors++; bc[((s >> 4) + (s & 7)) & 1] = 1; }
      }
      return minors <= 1 || (!kn && !(bc[0] && bc[1]));
    }
    const RO = ['', '', 'C', 'N', 'T', 'D', 'R'];
    function san(m, lst) {
      lst = lst || legal();
      const fr = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17, p = b[fr], t = p & 7;
      let s;
      if (fl & 4) s = to > fr ? 'O-O' : 'O-O-O';
      else if (t === 1) {
        s = (fl & 1 ? 'abcdefgh'[fr & 7] + 'x' : '') + sqName(to) + (pr ? '=' + RO[pr] : '');
      } else {
        s = RO[t];
        const amb = lst.filter(x => x !== m && ((x >> 7) & 127) === to && b[x & 127] === p);
        if (amb.length) {
          const sf = amb.some(x => ((x & 127) & 7) === (fr & 7)), sr = amb.some(x => ((x & 127) >> 4) === (fr >> 4));
          s += !sf ? 'abcdefgh'[fr & 7] : !sr ? String((fr >> 4) + 1) : sqName(fr);
        }
        s += (fl & 1 ? 'x' : '') + sqName(to);
      }
      if (make(m)) { if (inCheck()) s += legal().length ? '+' : '#'; unmake(); }
      return s;
    }
    function status() {
      const l = legal();
      if (!l.length) return inCheck() ? { over: 1, res: side ? '1-0' : '0-1', why: 'șah-mat' } : { over: 1, res: '½-½', why: 'pat' };
      if (half >= 100) return { over: 1, res: '½-½', why: 'regula celor 50 de mutări' };
      if (repCount() >= 3) return { over: 1, res: '½-½', why: 'repetiție de trei ori' };
      if (insufficient()) return { over: 1, res: '½-½', why: 'material insuficient' };
      return { over: 0, check: inCheck() };
    }
    function load(f, moves) {
      setFen(f || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
      let k = 0;
      for (const u of moves || []) { const m = fromUci(u); if (!m || !make(m)) break; k++; }
      return k;
    }

    // ---------- evaluare ----------
    function evaluate() {
      let mg = 0, eg = 0, ph = 0, bw = 0, bb = 0;
      for (let i = 0; i < 64; i++) {
        const s = S64[i], p = b[s];
        if (!p) continue;
        const t = p & 7;
        ph += PH[t];
        if (p & 8) { const x = (s >> 4) * 8 + (s & 7); mg -= MG[t][x]; eg -= EG[t][x]; if (t === 3) bb++; }
        else { const x = (7 - (s >> 4)) * 8 + (s & 7); mg += MG[t][x]; eg += EG[t][x]; if (t === 3) bw++; }
      }
      if (bw > 1) { mg += 30; eg += 45; }
      if (bb > 1) { mg -= 30; eg -= 45; }
      if (ph > 24) ph = 24;
      let sc = ((mg * ph + eg * (24 - ph)) / 24) | 0;
      if (ph <= 6 && (sc > 250 || sc < -250)) {
        // final: împinge regele care pierde spre margine și apropie regele care câștigă
        const w = sc > 0 ? 0 : 1, lk = ksq[w ^ 1], wk = ksq[w], lf = lk & 7, lr = lk >> 4;
        const cd = Math.max(3 - lf, lf - 4) + Math.max(3 - lr, lr - 4);
        const kd = Math.abs((wk & 7) - lf) + Math.abs((wk >> 4) - lr);
        const mu = cd * 12 + (14 - kd) * 5;
        sc += w ? -mu : mu;
      }
      return (side ? -sc : sc) + 8;
    }
    function nonPawn(c) {
      for (let i = 0; i < 64; i++) { const p = b[S64[i]]; if (p && (p >> 3) === c) { const t = p & 7; if (t > 1 && t < 6) return true; } }
      return false;
    }

    // ---------- căutare ----------
    const TB = 19, TN = 1 << TB, TM = TN - 1;
    let tLo = null, tHi, tMv, tSc, tDp, tFl;
    function allocTT() {
      if (tLo) return;
      tLo = new Int32Array(TN); tHi = new Int32Array(TN); tMv = new Int32Array(TN); tSc = new Int16Array(TN); tDp = new Int8Array(TN); tFl = new Int8Array(TN);
    }
    const killers = new Int32Array(256), histT = new Int32Array(16 * 128), MLs = [], MSs = [];
    const ML = p => MLs[p] || (MLs[p] = new Int32Array(320)), MS = p => MSs[p] || (MSs[p] = new Int32Array(320));
    let nodes = 0, stopT = 0, stopped = false;
    const now = () => (typeof performance !== 'undefined' ? performance : Date).now();
    function scoreMoves(list, n, sc, ply, ttm) {
      for (let i = 0; i < n; i++) {
        const m = list[i];
        if (m === ttm) { sc[i] = 3000000; continue; }
        const fl = m >>> 17, pr = (m >> 14) & 7;
        if (fl & 1) sc[i] = 1000000 + ((fl & 2) ? 1 : (b[(m >> 7) & 127] & 7)) * 16 - (b[m & 127] & 7) + (pr === 5 ? 500 : 0);
        else if (pr) sc[i] = pr === 5 ? 950000 : 10;
        else if (m === killers[ply * 2]) sc[i] = 900000;
        else if (m === killers[ply * 2 + 1]) sc[i] = 890000;
        else sc[i] = histT[b[m & 127] * 128 + ((m >> 7) & 127)];
      }
    }
    function pick(list, sc, i, n) {
      let bi = i;
      for (let j = i + 1; j < n; j++) if (sc[j] > sc[bi]) bi = j;
      if (bi !== i) { const a = list[i]; list[i] = list[bi]; list[bi] = a; const s = sc[i]; sc[i] = sc[bi]; sc[bi] = s; }
      return list[i];
    }
    function qs(alpha, beta, ply) {
      if ((++nodes & 2047) === 0 && now() > stopT) stopped = true;
      if (stopped) return 0;
      const stand = evaluate();
      if (stand >= beta) return stand;
      if (ply >= 100) return stand;
      if (stand > alpha) alpha = stand;
      const list = ML(ply), sc = MS(ply), n = gen(list, true);
      scoreMoves(list, n, sc, ply, 0);
      for (let i = 0; i < n; i++) {
        const m = pick(list, sc, i, n), fl = m >>> 17;
        if (!((m >> 14) & 7) && !(fl & 2) && stand + PV[b[(m >> 7) & 127] & 7] + 200 < alpha) continue;
        if (!make(m)) continue;
        const s = -qs(-beta, -alpha, ply + 1);
        unmake();
        if (stopped) return 0;
        if (s > alpha) { alpha = s; if (s >= beta) return s; }
      }
      return alpha;
    }
    function search(depth, alpha, beta, ply, nullOk) {
      if ((++nodes & 2047) === 0 && now() > stopT) stopped = true;
      if (stopped) return 0;
      if (ply && (half >= 100 || isRep())) return 0;
      if (ply >= 100) return evaluate();
      const chk = attacked(ksq[side], side ^ 1);
      if (chk) depth++;
      if (depth <= 0) return qs(alpha, beta, ply);
      // distanța până la mat
      if (alpha < -MATE + ply) alpha = -MATE + ply;
      if (beta > MATE - ply - 1) beta = MATE - ply - 1;
      if (alpha >= beta) return alpha;
      const ti = lo & TM;
      let ttm = 0;
      if (tHi[ti] === hi && tLo[ti] === lo) {
        ttm = tMv[ti];
        if (tDp[ti] >= depth) {
          let s = tSc[ti];
          if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply;
          const f = tFl[ti];
          if (f === 0 || (f === 1 && s >= beta) || (f === 2 && s <= alpha)) return s;
        }
      }
      const pv = beta - alpha > 1;
      if (nullOk && !chk && !pv && depth >= 3 && nonPawn(side) && evaluate() >= beta) {
        makeNull();
        const s = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
        unmakeNull();
        if (stopped) return 0;
        if (s >= beta) return beta;
      }
      const list = ML(ply), sc = MS(ply), n = gen(list, false);
      scoreMoves(list, n, sc, ply, ttm);
      let best = -INF, bm = 0, legalN = 0;
      const a0 = alpha;
      for (let i = 0; i < n; i++) {
        const m = pick(list, sc, i, n);
        if (!make(m)) continue;
        legalN++;
        const quiet = !((m >>> 17) & 1) && !((m >> 14) & 7);
        let s;
        if (legalN === 1) s = -search(depth - 1, -beta, -alpha, ply + 1, true);
        else {
          let r = 0;
          if (depth >= 3 && legalN > 3 && quiet && !chk && m !== killers[ply * 2] && m !== killers[ply * 2 + 1] && !attacked(ksq[side], side ^ 1)) r = legalN > 9 && depth > 4 ? 2 : 1;
          s = -search(depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
          if (r && s > alpha && !stopped) s = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && s < beta && !stopped) s = -search(depth - 1, -beta, -alpha, ply + 1, true);
        }
        unmake();
        if (stopped) return 0;
        if (s > best) {
          best = s; bm = m;
          if (s > alpha) {
            alpha = s;
            if (s >= beta) {
              if (quiet) {
                if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
                const k = b[m & 127] * 128 + ((m >> 7) & 127);
                histT[k] += depth * depth;
                if (histT[k] > 500000) for (let j = 0; j < histT.length; j++) histT[j] >>= 1;
              }
              break;
            }
          }
        }
      }
      if (!legalN) return chk ? -MATE + ply : 0;
      let ss = best;
      if (ss > MATE - 200) ss += ply; else if (ss < -MATE + 200) ss -= ply;
      tLo[ti] = lo; tHi[ti] = hi; tMv[ti] = bm; tSc[ti] = ss; tDp[ti] = depth; tFl[ti] = best >= beta ? 1 : best > a0 ? 0 : 2;
      return best;
    }
    // niveluri: adâncime maximă, timp (ms), zgomot la alegere (cp), probabilitatea unei mutări la întâmplare
    const LV = [null, { d: 1, ms: 300, noise: 170, rand: 0.1 }, { d: 2, ms: 700, noise: 50 }, { d: 5, ms: 1500, mix: 1 }, { d: 64, ms: 3500, mix: 1 }];
    function think(level, cap) {
      const L = LV[level] || LV[3], lim = Math.min(L.ms, cap || 1e9);
      allocTT();
      const root = legal();
      if (!root.length) return { move: null, score: 0, depth: 0, nodes: 0 };
      if (root.length === 1) return { move: uci(root[0]), score: 0, depth: 0, nodes: 0 };
      if (L.rand && Math.random() < L.rand) return { move: uci(root[Math.random() * root.length | 0]), score: 0, depth: 0, nodes: 0 };
      nodes = 0; stopped = false; killers.fill(0); histT.fill(0);
      const t0 = now(); stopT = t0 + lim;
      if (L.mix && gp < 12) for (let i = root.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; const a = root[i]; root[i] = root[j]; root[j] = a; }
      const sc0 = MS(0); scoreMoves(root, root.length, sc0, 0, 0);
      const ord = root.map((m, i) => [m, sc0[i]]).sort((a, c) => c[1] - a[1]);
      for (let i = 0; i < root.length; i++) root[i] = ord[i][0];
      const sc = new Array(root.length).fill(-INF);
      let bestM = root[0], bestS = -INF, depth = 0;
      for (let d = 1; d <= L.d; d++) {
        let alpha = -INF, cb = 0, cs = -INF;
        for (let i = 0; i < root.length; i++) {
          const m = root[i];
          make(m);
          let s;
          if (L.noise || i === 0) s = -search(d - 1, -INF, INF, 1, true);
          else {
            s = -search(d - 1, -alpha - 1, -alpha, 1, true);
            if (!stopped && s > alpha) s = -search(d - 1, -INF, -alpha, 1, true);
          }
          unmake();
          if (stopped) break;
          sc[i] = s;
          if (s > cs) { cs = s; cb = m; }
          if (s > alpha) alpha = s;
        }
        if (cb) { bestM = cb; bestS = cs; }
        if (stopped) break;
        depth = d;
        const k = root.indexOf(bestM);
        root.splice(k, 1); root.unshift(bestM);
        const s0 = sc.splice(k, 1)[0]; sc.unshift(s0);
        if (bestS > MATE - 100) break;
        if (now() - t0 > lim * 0.5) break;
      }
      if (L.noise) {
        let bv = -Infinity;
        for (let i = 0; i < root.length; i++) {
          if (sc[i] <= -INF) continue;
          const v = sc[i] + (Math.random() * 2 - 1) * L.noise;
          if (v > bv) { bv = v; bestM = root[i]; bestS = sc[i]; }
        }
      }
      return { move: uci(bestM), score: bestS, depth, nodes };
    }
    function perft(d) {
      if (!d) return 1;
      const buf = new Int32Array(320), n = gen(buf, false);
      let c = 0;
      for (let i = 0; i < n; i++) { if (!make(buf[i])) continue; c += perft(d - 1); unmake(); }
      return c;
    }
    return {
      setFen, fen, load, legal, make, unmake, uci, fromUci, san, status, inCheck, think, perft, sqName, repCount,
      at: s => b[s], side: () => side, half: () => half, moveNo: () => moveNo, king: c => ksq[c], ply: () => gp,
      last: () => (gp ? sMove[gp - 1] : 0),
    };
  }
  // ---- sfârșit motor ----
  function sahWorker() {
    const E = SahCore();
    onmessage = e => {
      const q = e.data;
      E.load(q.fen, q.moves);
      const r = E.think(q.level, q.cap);
      postMessage(Object.assign({ id: q.id }, r));
    };
  }

  // ======================= motorul în fundal (Worker din Blob, cu rezervă pe firul principal) =======================
  const ENG = { w: null, url: null, broken: false, busy: 0, cb: null, id: 0, q: null, local: null };
  function engDone(d) {
    if (d.id !== ENG.id) return;
    ENG.busy = 0; ENG.q = null;
    const cb = ENG.cb; ENG.cb = null;
    if (cb) cb(d);
  }
  function engLocal(q) {
    setTimeout(() => {
      if (q.id !== ENG.id) return;
      let r;
      try { const E = ENG.local || (ENG.local = SahCore()); E.load(q.fen, q.moves); r = E.think(q.level, Math.min(q.cap || 1e9, 900)); }
      catch { r = { move: null }; }
      engDone(Object.assign({ id: q.id }, r));
    }, 40);
  }
  function engWorker() {
    if (ENG.w || ENG.broken) return ENG.w;
    try {
      if (!ENG.url) ENG.url = URL.createObjectURL(new Blob([SahCore.toString() + '\n(' + sahWorker.toString() + ')();'], { type: 'text/javascript' }));
      const w = new Worker(ENG.url);
      w.onmessage = e => engDone(e.data);
      w.onerror = e => {
        try { e.preventDefault(); } catch { /* */ }
        ENG.broken = true; ENG.w = null;
        try { w.terminate(); } catch { /* */ }
        if (ENG.busy && ENG.q) engLocal(ENG.q);
      };
      ENG.w = w;
    } catch { ENG.broken = true; ENG.w = null; }
    return ENG.w;
  }
  function engAsk(req, cb) {
    engCancel();
    const q = Object.assign({}, req, { id: ++ENG.id });
    ENG.cb = cb; ENG.busy = 1; ENG.q = q;
    const w = engWorker();
    if (w) { try { w.postMessage(q); return; } catch { ENG.broken = true; } }
    engLocal(q);
  }
  function engCancel() {
    ENG.id++; ENG.cb = null; ENG.q = null;
    if (ENG.busy && ENG.w) { try { ENG.w.terminate(); } catch { /* */ } ENG.w = null; }
    ENG.busy = 0;
  }

  // ======================= desenul pieselor =======================
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const LVN = ['', 'începător', 'mediu', 'avansat', 'puternic'];
  const PNAME = ['', 'pion', 'cal', 'nebun', 'turn', 'damă', 'rege'];
  const PVAL = [0, 1, 3, 3, 5, 9, 0];
  // deschideri (cea mai lungă potrivire a începutului partidei)
  const OPEN = [
    ['e2e4', 'deschiderea pionului regelui'], ['e2e4 e7e5', 'partidă deschisă'], ['e2e4 e7e5 g1f3 b8c6 f1b5', 'partida spaniolă'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4', 'partida italiană'], ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'apărarea celor doi cai'], ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'giuoco piano'],
    ['e2e4 e7e5 g1f3 b8c6 d2d4', 'partida scoțiană'], ['e2e4 e7e5 g1f3 g8f6', 'apărarea rusă (Petrov)'], ['e2e4 e7e5 g1f3 d7d6', 'apărarea Philidor'],
    ['e2e4 e7e5 f2f4', 'gambitul regelui'], ['e2e4 e7e5 b1c3', 'partida vieneză'], ['e2e4 e7e5 f1c4', 'deschiderea nebunului'], ['e2e4 e7e5 d1h5', 'atacul damei (Parham)'],
    ['e2e4 c7c5', 'apărarea siciliană'], ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'siciliana, varianta Najdorf'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6', 'siciliana, varianta dragonului'], ['e2e4 c7c5 b1c3', 'siciliana închisă'], ['e2e4 c7c5 c2c3', 'siciliana Alapin'],
    ['e2e4 e7e6', 'apărarea franceză'], ['e2e4 c7c6', 'apărarea Caro-Kann'], ['e2e4 d7d5', 'apărarea scandinavă'], ['e2e4 g8f6', 'apărarea Alehin'],
    ['e2e4 d7d6', 'apărarea Pirc'], ['e2e4 g7g6', 'apărarea modernă'], ['e2e4 b8c6', 'apărarea Nimzowitsch'],
    ['d2d4', 'deschiderea pionului damei'], ['d2d4 d7d5 c2c4', 'gambitul damei'], ['d2d4 d7d5 c2c4 d5c4', 'gambitul damei acceptat'],
    ['d2d4 d7d5 c2c4 e7e6', 'gambitul damei refuzat'], ['d2d4 d7d5 c2c4 c7c6', 'apărarea slavă'], ['d2d4 d7d5 c1f4', 'sistemul Londra'], ['d2d4 g8f6 c1f4', 'sistemul Londra'],
    ['d2d4 g8f6', 'apărări indiene'], ['d2d4 g8f6 c2c4 g7g6', 'apărarea est-indiană'], ['d2d4 g8f6 c2c4 g7g6 b1c3 d7d5', 'apărarea Grünfeld'],
    ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'apărarea nimzo-indiană'], ['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6', 'apărarea indiană a damei'], ['d2d4 g8f6 c2c4 c7c5', 'apărarea Benoni'],
    ['d2d4 f7f5', 'apărarea olandeză'], ['c2c4', 'deschiderea engleză'], ['g1f3', 'deschiderea Réti'], ['f2f4', 'deschiderea Bird'], ['b2b3', 'deschiderea Larsen'],
  ];
  function opening() {
    const line = G.mv.slice(0, 12).join(' ');
    let best = '';
    for (const [k, n] of OPEN) if ((line === k || line.startsWith(k + ' ')) && k.length > best.length) { best = k; U.opN = n; }
    return best ? U.opN : '';
  }
  Object.assign(P, {
    sah: '<path d="M6 21h12"/><path d="M8 21c0-3.6 3.6-4.6 3.6-8.2L8.7 14 6.4 12.2l3.7-5.3.9-2 1.5 1.7c3.4.8 5.5 4.2 5.5 9V21"/><circle cx="11.6" cy="9.3" r=".5"/>',
    sah_undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    sah_flip: '<path d="M7 20V4M4 7l3-3 3 3M17 4v16M14 17l3 3 3-3"/>',
    sah_hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  });
  // pre: linii desenate cu culoarea conturului; body: forme pline; line: detalii interioare; dot: puncte pline; bx: lumini doar pe piesele negre
  const PD = {
    1: { body: ['M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03C15.41 27.09 11 31.58 11 39.5h23c0-7.92-4.41-12.41-7.41-13.47C28.06 24.84 29 23.03 29 21c0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z'] },
    2: {
      body: ['M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21', 'M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3'],
      dot: ['M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z', 'M14.93 15.75a.5 1.5 30 1 1-.87-.5.5 1.5 30 1 1 .87.5z'],
      bx: ['M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z'],
    },
    3: {
      body: ['M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z', 'M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z', 'M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z'],
      line: ['M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5'],
    },
    4: {
      body: ['M9 39h27v-3H9v3z', 'M12 36v-4h21v4H12z', 'M11 14V9h4v2h5V9h5v2h5V9h4v5', 'M34 14l-3 3H14l-3-3', 'M31 17v12.5H14V17', 'M31 29.5l1.5 2.5h-20l1.5-2.5'],
      line: ['M11 14h23', 'M14 17h17', 'M14 29.5h17'],
    },
    5: {
      body: ['M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
        'M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z',
        'M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z'],
      line: ['M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0'],
    },
    6: {
      pre: ['M22.5 11.63V6M20 8h5'],
      body: ['M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5', 'M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7'],
      line: ['M12.5 30c5.5-3 14.5-3 20 0m-20 3.5c5.5-3 14.5-3 20 0m-20 3.5c5.5-3 14.5-3 20 0'],
    },
  };
  const svgC = {};
  function pieceSvg(p) {
    if (svgC[p]) return svgC[p];
    const D = PD[p & 7], blk = p & 8;
    const F = blk ? '#191919' : '#fbfbf8', S = blk ? '#000' : '#151515', LC = blk ? '#dcdcdc' : '#151515';
    const pa = (arr, attrs) => (arr || []).map(d => `<path d="${d}" ${attrs}/>`).join('');
    const shape = (f, s, sh) => pa(D.pre, `fill="none" stroke="${s}"`) + pa(D.body, `fill="${f}" stroke="${s}"`) + (sh ? '' : pa(D.dot, `fill="${s}" stroke="${s}"`));
    return (svgC[p] = `<svg viewBox="0 0 45 45" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">`
      + `<g transform="translate(.7 1.6)" opacity=".26">${shape('#000', '#000', 1)}</g>`
      + shape(F, S) + (blk ? pa(D.bx, 'fill="#dcdcdc" stroke="none"') : '')
      + pa(D.line, `fill="none" stroke="${LC}" stroke-width="${blk ? 1.1 : 1.5}"`) + '</svg>');
  }
  const p2d = {};
  function drawPiece(x, p, s) {
    if (typeof Path2D === 'undefined') return;
    const D = PD[p & 7], blk = p & 8;
    const ps = p2d[p & 7] || (p2d[p & 7] = { pre: (D.pre || []).map(d => new Path2D(d)), body: D.body.map(d => new Path2D(d)) });
    x.save(); x.scale(s / 45, s / 45);
    x.lineWidth = 1.6; x.lineJoin = 'round'; x.lineCap = 'round';
    x.fillStyle = blk ? '#191919' : '#fbfbf8'; x.strokeStyle = blk ? '#000' : '#151515';
    for (const q of ps.pre) x.stroke(q);
    for (const q of ps.body) { x.fill(q); x.stroke(q); }
    x.restore();
  }

  // ======================= starea partidei =======================
  const R = SahCore();
  let G = null, SAN = [], U = null, saveT = 0, aiTok = 0;
  const defG = () => ({ mode: 'ai', lv: 2, hu: 0, mv: [], fl: false, af: false, res: null, cnt: 0 });
  function replay() {
    R.setFen(START); SAN = [];
    const ok = [];
    for (const u of G.mv) { const m = R.fromUci(u); if (!m) break; SAN.push(R.san(m)); R.make(m); ok.push(u); }
    G.mv = ok;
  }
  // întoarce true dacă partida a fost (re)citită din prefs (prima dată sau după ce preferințele au venit de pe server)
  function loadG() {
    if (G && prefs.sah === G) return false;
    if (G && U) { aiTok++; engCancel(); U.think = false; U.hinting = false; }
    const s = prefs.sah;
    G = Object.assign(defG(), s && typeof s === 'object' ? s : {});
    if (!Array.isArray(G.mv)) G.mv = [];
    G.lv = Math.min(4, Math.max(1, G.lv | 0 || 2));
    prefs.sah = G;
    replay();
    return true;
  }
  function save() {
    prefs.sah = G;
    clearTimeout(saveT);
    saveT = setTimeout(() => { saveT = 0; savePrefs(); }, 800);
  }
  const statsOf = lv => { const s = prefs.sah_st || (prefs.sah_st = {}); return s[lv] || (s[lv] = [0, 0, 0]); };
  function resText(short) {
    const r = G.res;
    if (!r) return '';
    if (r.r === '½-½') return short ? 'remiză' : 'remiză · ' + r.w;
    const wWin = r.r === '1-0';
    const t = G.mode === 'ai' ? (wWin === (G.hu === 0) ? 'ai câștigat' : 'ai pierdut') : 'câștigă ' + (wWin ? 'albul' : 'negrul');
    return short ? t : t + ' · ' + r.w;
  }
  function finish(s) {
    G.res = { r: s.res, w: s.why };
    if (G.mode === 'ai' && !G.cnt) {
      G.cnt = 1;
      const st = statsOf(G.lv);
      st[s.res === '½-½' ? 2 : (s.res === '1-0') === (G.hu === 0) ? 0 : 1]++;
    }
  }

  // ======================= CSS =======================
  document.head.append(h('style', {}, `
.sah-top { flex: none; padding: 30px 14px 0; display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.sah-top .app-name { flex: none; }
.sah-st { flex: 1; min-width: 0; font-size: 15px; font-weight: 300; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sah-st.acc { color: var(--accent); opacity: 1; }
.sah-bar { flex: none; display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px; font-size: 13px; min-width: 0; }
.sah-bar .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: none; max-width: 48%; opacity: .75; }
.sah-bar .nm.on { opacity: 1; font-weight: 600; }
.sah-bar .nm.on::before { content: ''; display: inline-block; width: 7px; height: 7px; background: var(--accent); margin-right: 6px; vertical-align: 1px; }
.sah-cap { flex: 1; min-width: 0; display: flex; align-items: center; overflow: hidden; height: 100%; }
.sah-cap svg { width: 18px; height: 18px; flex: none; margin-right: -6px; }
.sah-cap svg.g { margin-left: 4px; }
.sah-adv { font-size: 12px; opacity: .7; margin-left: 9px; flex: none; }
.sah-thk { display: flex; gap: 3px; flex: none; }
.sah-thk i { width: 5px; height: 5px; background: var(--accent); animation: sah-blink 1s infinite both; }
.sah-thk i:nth-child(2) { animation-delay: .15s; } .sah-thk i:nth-child(3) { animation-delay: .3s; }
@keyframes sah-blink { 0%, 100% { opacity: .2; transform: scale(.7); } 50% { opacity: 1; transform: none; } }
.sah-bw { flex: none; padding: 0 10px; display: flex; justify-content: center; }
.sah-b { position: relative; width: min(100%, calc(100dvh - 300px)); min-width: 240px; aspect-ratio: 1; touch-action: none; user-select: none; -webkit-user-select: none;
  --sah-l: color-mix(in srgb, var(--accent) 12%, #efebe3); --sah-d: color-mix(in srgb, var(--accent) 50%, #a39d94);
  background: repeating-conic-gradient(var(--sah-d) 0 25%, var(--sah-l) 0 50%) 0 0 / 25% 25%; contain: layout paint; -webkit-tap-highlight-color: transparent; }
.sah-sq { position: absolute; left: 0; top: 0; width: 12.5%; height: 12.5%; pointer-events: none; }
.sah-pc { z-index: 4; will-change: transform; }
.sah-pc svg { width: 100%; height: 100%; display: block; transition: transform .12s; }
.sah-pc.drag { z-index: 30; }
.sah-pc.drag svg { transform: scale(1.3) translateY(-12%); }
.sah-lm { background: var(--accent); opacity: .38; z-index: 1; }
.sah-sel { background: var(--accent); opacity: .6; z-index: 1; }
.sah-ov { box-shadow: inset 0 0 0 3px rgba(255,255,255,.85); z-index: 2; }
.sah-ck { background: radial-gradient(circle, rgba(255,30,20,.95) 0, rgba(255,30,20,.55) 38%, rgba(255,30,20,0) 72%); z-index: 2; }
.sah-hn { box-shadow: inset 0 0 0 4px var(--accent), inset 0 0 0 6px rgba(255,255,255,.8); z-index: 3; }
.sah-dot::after { content: ''; position: absolute; inset: 37%; border-radius: 50%; background: rgba(20,20,20,.3); }
.sah-ring::after { content: ''; position: absolute; inset: 3%; border-radius: 50%; box-shadow: inset 0 0 0 4px rgba(20,20,20,.32); }
.sah-dots .sah-sq { z-index: 5; }
.sah-co { position: absolute; font-size: 9.5px; font-weight: 700; pointer-events: none; z-index: 1; line-height: 1; }
.sah-over { position: absolute; left: 9%; right: 9%; top: 34%; z-index: 40; background: var(--panel); color: var(--fg); padding: 12px 14px 10px; text-align: center; box-shadow: 0 8px 28px rgba(0,0,0,.5); border-top: 3px solid var(--accent); animation: sah-in .28s cubic-bezier(.2,.8,.2,1) both; }
.sah-over .t { font-size: 22px; font-weight: 300; }
.sah-over .w { font-size: 13px; opacity: .7; margin: 2px 0 8px; }
.sah-over .row { display: flex; gap: 8px; justify-content: center; }
.sah-over .btn { min-height: 40px; }
@keyframes sah-in { from { opacity: 0; transform: translateY(10px) scale(.96); } }
.sah-mv { flex: 1; min-height: 44px; overflow-y: auto; padding: 4px 12px; font-size: 13.5px; line-height: 1.55; display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); align-content: start; gap: 0 6px; overscroll-behavior: contain; font-variant-numeric: tabular-nums; }
.sah-mv div { display: flex; white-space: nowrap; overflow: hidden; }
.sah-mv span { padding: 0 3px; }
.sah-mv .n { opacity: .5; width: 26px; flex: none; text-align: right; padding: 0 3px 0 0; }
.sah-mv span:not(.n) { min-width: 38px; }
.sah-mv .cur { background: var(--accent); color: #fff; }
.sah-mv .e { opacity: .5; font-style: italic; }
.sah-foot { flex: none; padding: 2px 12px 6px; font-size: 12px; border-bottom: 1px solid var(--line); display: grid; gap: 4px; }
.sah-foot .r1 { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.sah-foot .r1 > span { opacity: .7; }
.sah-ev { flex: 1; height: 6px; background: #1d1d1d; position: relative; overflow: hidden; outline: 1px solid var(--line); }
.sah-ev i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: #f2f2ee; transform-origin: left; transition: transform .5s cubic-bezier(.2,.8,.2,1); }
.sah-lv { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.sah-lv div { background: rgba(128,128,128,.12); padding: 3px 6px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sah-lv div.on { box-shadow: inset 0 -2px 0 var(--accent); }
.sah-lv b { font-weight: 400; display: block; font-size: 11px; opacity: .65; }
.sah-dlg { display: grid; gap: 6px; }
.sah-dlg label { font-size: 12px; opacity: .65; margin-top: 4px; }
.sah-seg { display: flex; gap: 4px; }
.sah-seg button { flex: 1; min-height: 44px; background: rgba(128,128,128,.16); color: inherit; font-size: 14px; padding: 0 4px; transition: background .15s, transform .1s; }
.sah-seg button:active { transform: scale(.96); }
.sah-seg button.on { background: var(--accent); color: #fff; }
.sah-tg { display: flex; align-items: center; gap: 12px; min-height: 44px; width: 100%; text-align: left; color: inherit; }
.sah-tg span { flex: 1; font-size: 14px; }
.sah-note { font-size: 12px; opacity: .7; margin: 4px 0 0; }
.sah-promo { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0 4px; }
.sah-promo button { aspect-ratio: 1; min-height: 56px; background: color-mix(in srgb, var(--accent) 12%, #efebe3); padding: 4px; transition: transform .1s; }
.sah-promo button:active { transform: scale(.92); }
.sah-promo svg { width: 100%; height: 100%; display: block; }
.tile .sah-tm { position: absolute; inset: 0; padding: 6px 6px 26px; box-sizing: border-box; display: flex; justify-content: center; }
.tile .sah-tw { position: absolute; inset: 0; padding: 6px; box-sizing: border-box; display: flex; gap: 10px; text-align: left; }
.tile .sah-tw .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; padding-top: 2px; }
.tile .sah-tw .tx div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .sah-tw canvas, .tile .sah-tm canvas { flex: none; height: 100%; width: auto; aspect-ratio: 1; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
.tile .sah-ts { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 100%; }
.tile .sah-ts svg { width: 46%; height: 46%; }
.tile .sah-ts .small { font-size: 11px; }
.tile .sah-bk { display: flex; flex-direction: column; gap: 2px; height: 100%; justify-content: flex-end; }
`));

  // ======================= tabla =======================
  const S64 = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) S64.push(r * 16 + f);
  const flipped = () => !!G.fl;
  const pos = sq => { const f = sq & 7, r = sq >> 4; return flipped() ? [7 - f, r] : [f, 7 - r]; };
  function place(e, sq) { const [c, r] = pos(sq); e.style.transform = `translate(${c * 100}%, ${r * 100}%)`; }
  function show1(e, sq) { if (sq < 0) { e.hidden = true; return; } e.hidden = false; place(e, sq); }
  function sqAt(x, y) {
    const r = U.b.getBoundingClientRect();
    const c = Math.floor((x - r.left) / r.width * 8), w = Math.floor((y - r.top) / r.height * 8);
    if (c < 0 || c > 7 || w < 0 || w > 7) return -1;
    return flipped() ? w * 16 + (7 - c) : (7 - w) * 16 + c;
  }
  function renderAll() {
    U.pcs.textContent = '';
    U.els = new Array(128).fill(null);
    for (const sq of S64) {
      const p = R.at(sq);
      if (!p) continue;
      const e = h('div', { class: 'sah-sq sah-pc', html: pieceSvg(p) });
      place(e, sq); U.pcs.append(e); U.els[sq] = e;
    }
    coords();
  }
  function coords() {
    U.co.textContent = '';
    const fl = flipped();
    for (let i = 0; i < 8; i++) {
      // litera fișierului pe rândul de jos (colț dreapta-jos), cifra pe coloana din stânga (colț stânga-sus)
      const file = fl ? 7 - i : i, rank = fl ? i + 1 : 8 - i;
      const fsq = fl ? 7 * 16 + file : file, rsq = (rank - 1) * 16 + (fl ? 7 : 0);
      const light = s => (((s >> 4) + (s & 7)) & 1) === 1;
      U.co.append(
        h('div', { class: 'sah-co', style: { left: `calc(${(i + 1) * 12.5}% - 9px)`, bottom: '2px', color: light(fsq) ? 'var(--sah-d)' : 'var(--sah-l)' } }, 'abcdefgh'[file]),
        h('div', { class: 'sah-co', style: { left: '2px', top: `calc(${i * 12.5}% + 2px)`, color: light(rsq) ? 'var(--sah-d)' : 'var(--sah-l)' } }, String(rank)));
    }
  }
  function marks() {
    const lm = R.last();
    show1(U.lf, lm ? lm & 127 : -1); show1(U.lt, lm ? (lm >> 7) & 127 : -1);
    show1(U.ck, R.inCheck() ? R.king(R.side()) : -1);
  }
  const canMove = () => !G.res && !U.think && (G.mode === '2p' || R.side() === G.hu);
  const targets = fr => U.legal.filter(m => (m & 127) === fr).map(m => (m >> 7) & 127);
  function select(sq) {
    U.sel = sq; show1(U.sl, sq); U.dots.textContent = ''; show1(U.ov, -1);
    if (sq < 0) return;
    const seen = new Set();
    for (const t of targets(sq)) {
      if (seen.has(t)) continue; seen.add(t);
      const e = h('div', { class: 'sah-sq ' + (R.at(t) || (U.legal.some(m => (m & 127) === sq && ((m >> 7) & 127) === t && (m >>> 17) & 2)) ? 'sah-ring' : 'sah-dot') });
      place(e, t); U.dots.append(e);
    }
  }
  function hideHint() { clearTimeout(U.hintT); show1(U.h1, -1); show1(U.h2, -1); }
  function snapBack(sq) {
    const e = U.els[sq];
    if (!e) return;
    e.classList.remove('drag');
    e.style.transition = 'transform .16s cubic-bezier(.2,.8,.2,1)';
    place(e, sq);
  }
  function animateMove(m) {
    const fr = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17;
    const e = U.els[fr];
    const cs = (fl & 2) ? to + (R.side() ? 16 : -16) : (fl & 1) ? to : -1;
    const ce = cs >= 0 ? U.els[cs] : null;
    R.make(m);
    const tr = 'transform .2s cubic-bezier(.2,.8,.2,1)';
    if (ce) { U.els[cs] = null; ce.style.transition = 'opacity .18s'; ce.style.opacity = '0'; setTimeout(() => ce.remove(), 200); }
    U.els[fr] = null; U.els[to] = e;
    if (e) {
      e.classList.remove('drag');
      e.style.transition = tr; e.style.zIndex = '20';
      place(e, to);
      setTimeout(() => { e.style.zIndex = ''; }, 220);
      if (pr) e.innerHTML = pieceSvg(R.at(to));
    }
    if (fl & 4) {
      const rf = to > fr ? fr + 3 : fr - 4, rt = to > fr ? fr + 1 : fr - 1, re = U.els[rf];
      U.els[rf] = null; U.els[rt] = re;
      if (re) { re.style.transition = tr; place(re, rt); }
    }
  }
  function setFlip(v) {
    G.fl = !!v;
    const tr = 'transform .3s cubic-bezier(.2,.8,.2,1)';
    for (const sq of S64) { const e = U.els[sq]; if (e) { e.style.transition = tr; place(e, sq); } }
    for (const e of U.dots.children) e.remove();
    select(U.sel); marks(); coords(); bars();
    if (U.h1Sq >= 0 && !U.h1.hidden) { place(U.h1, U.h1Sq); place(U.h2, U.h2Sq); }
    save();
  }

  // ======================= informații =======================
  const mini = p => `<svg viewBox="0 0 45 45">${pieceSvg(p).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  function bars() {
    const cnt = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
    for (const sq of S64) { const p = R.at(sq); if (p) cnt[p >> 3][p & 7]++; }
    const mat = [0, 1].map(c => cnt[c].reduce((a, n, t) => a + n * PVAL[t], 0));
    const init = [0, 8, 2, 2, 2, 1, 0];
    const top = flipped() ? 0 : 1;
    for (const [bar, c] of [[U.top, top], [U.bot, top ^ 1]]) {
      const name = G.mode === 'ai' ? (c === G.hu ? 'tu' : 'calculator · ' + LVN[G.lv]) : (c ? 'negrul' : 'albul');
      const o = c ^ 1;
      let caps = '';
      for (const t of [5, 4, 3, 2, 1]) {
        const k = Math.max(0, init[t] - cnt[o][t]);
        for (let i = 0; i < k; i++) caps += (i === 0 && caps ? mini(t | o << 3).replace('<svg', '<svg class="g"') : mini(t | o << 3));
      }
      const adv = mat[c] - mat[o];
      const on = !G.res && R.side() === c;
      const key = name + '|' + on + '|' + caps.length + '|' + adv + '|' + (on && U.think);
      if (bar._k === key) continue;
      bar._k = key;
      bar.innerHTML = `<span class="nm${on ? ' on' : ''}">${name}</span><span class="sah-cap">${caps}${adv > 0 ? `<span class="sah-adv">+${adv}</span>` : ''}</span>`
        + (on && U.think ? '<span class="sah-thk"><i></i><i></i><i></i></span>' : '');
    }
  }
  function statusLine() {
    let t, acc = false;
    const chk = R.inCheck();
    if (G.res) { t = resText(); acc = true; }
    else if (U.hinting) t = 'caut un indiciu…';
    else if (G.mode === 'ai') { if (R.side() === G.hu) { t = 'rândul tău' + (chk ? ' · șah!' : ''); acc = true; } else t = 'calculatorul se gândește…'; }
    else { t = 'mută ' + (R.side() ? 'negrul' : 'albul') + (chk ? ' · șah!' : ''); acc = chk; }
    U.st.textContent = t; U.st.classList.toggle('acc', acc);
  }
  function movesList() {
    let s = '';
    const cell = i => i < SAN.length ? `<span class="${i === SAN.length - 1 ? 'cur' : ''}">${SAN[i]}</span>` : '';
    for (let i = 0; i < SAN.length; i += 2) s += `<div><span class="n">${(i >> 1) + 1}.</span>${cell(i)}${cell(i + 1)}</div>`;
    if (G.res) s += `<div><span class="n">${G.res.r}</span></div>`;
    U.mv.innerHTML = s || '<div class="e" style="grid-column:1/-1;white-space:normal">mutările apar aici · atinge o piesă și apoi destinația, sau trage piesa cu degetul</div>';
    U.mv.scrollTop = U.mv.scrollHeight;
  }
  function foot() {
    const ev = U.ev && U.ev.n === G.mv.length ? U.ev : U.ev && Math.abs(U.ev.n - G.mv.length) <= 1 ? U.ev : null;
    let et = '—', fr = .5;
    if (ev) {
      const s = ev.s;
      if (Math.abs(s) > 29000) { const n = Math.ceil((30000 - Math.abs(s)) / 2); et = (s > 0 ? 'albul' : 'negrul') + ' dă mat în ' + n; fr = s > 0 ? 1 : 0; }
      else { et = (s > 0 ? '+' : s < 0 ? '−' : '') + (Math.abs(s) / 100).toFixed(1).replace('.', ',') + (ev.d ? ' · adâncime ' + ev.d : ''); fr = 1 / (1 + Math.exp(-s / 250)); }
    }
    let lv = '';
    for (let i = 1; i <= 4; i++) {
      const s = statsOf(i);
      lv += `<div class="${G.mode === 'ai' && G.lv === i ? 'on' : ''}"><b>${LVN[i]}</b>${s[0]}v · ${s[1]}î · ${s[2]}r</div>`;
    }
    const op = opening();
    U.ft.innerHTML = `<div class="r1"><span>${op ? 'deschidere: ' + op : G.mv.length ? 'deschidere necunoscută' : 'poziția inițială'}</span></div><div class="r1"><span>evaluare</span><div class="sah-ev"><i style="transform:scaleX(${fr.toFixed(3)})"></i></div><span>${et}</span><span>mutarea ${R.moveNo()}</span></div>`
      + `<div class="sah-lv">${lv}</div>`;
  }
  function overlay() {
    U.over.textContent = '';
    if (!G.res || U.overHidden) { U.over.hidden = true; return; }
    U.over.hidden = false;
    U.over.append(h('div', { class: 't' }, resText(true)), h('div', { class: 'w' }, G.res.w + ' · ' + G.res.r),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: e => { e.stopPropagation(); newGameDialog(); } }, 'joc nou'),
        h('button', { class: 'btn', onclick: e => { e.stopPropagation(); U.overHidden = true; overlay(); } }, 'vezi tabla')));
  }
  function refresh() {
    if (!U) return;
    U.legal = G.res ? [] : R.legal();
    marks(); bars(); statusLine(); movesList(); foot(); overlay();
  }

  // ======================= mutări =======================
  function doMove(m) {
    select(-1); hideHint();
    if (U.hinting) { engCancel(); U.hinting = false; }
    const s = R.san(m, U.legal);
    G.mv.push(R.uci(m)); SAN.push(s);
    animateMove(m);
    vibrate(6);
    const stt = R.status();
    if (stt.over) { finish(stt); U.overHidden = false; vibrate([20, 60, 20]); }
    refresh();
    save();
    if (G.res) return;
    if (G.mode === 'ai' && R.side() !== G.hu) aiGo();
    else if (G.mode === '2p' && G.af) setTimeout(() => { if (U && !G.res) setFlip(R.side() === 1); }, 260);
  }
  async function tryMove(fr, to) {
    const c = U.legal.filter(m => (m & 127) === fr && ((m >> 7) & 127) === to);
    if (!c.length) { snapBack(fr); return false; }
    let m = c[0];
    if (c.length > 1) {
      const e = U.els[fr];
      if (e) { e.classList.remove('drag'); e.style.transition = 'transform .12s'; place(e, to); }
      const t = await askPromo(R.side());
      if (!t || !canMove()) { snapBack(fr); select(-1); return false; }
      m = c.find(x => ((x >> 14) & 7) === t) || c[0];
    }
    doMove(m);
    return true;
  }
  function askPromo(color) {
    return dialog((box, close) => {
      box.append(h('h3', {}, 'promovează pionul în'),
        h('div', { class: 'sah-promo' }, ...[5, 4, 3, 2].map(t => h('button', { 'aria-label': PNAME[t], title: PNAME[t], html: pieceSvg(t | color << 3), onclick: () => close(t) }))),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    });
  }
  function aiGo() {
    if (!U || G.res || G.mode !== 'ai' || R.side() === G.hu) return;
    U.think = true; statusLine(); bars();
    const tok = ++aiTok, t0 = Date.now(), n = G.mv.length;
    engAsk({ fen: START, moves: G.mv.slice(), level: G.lv, cap: 0 }, r => {
      setTimeout(() => {
        if (tok !== aiTok || !U) return;
        U.think = false;
        if (G.mv.length === n && r.move) U.ev = { s: R.side() ? -r.score : r.score, d: r.depth, n: n + 1 };
        const m = G.mv.length === n && r.move ? R.fromUci(r.move) : 0;
        if (m) doMove(m); else refresh();
      }, Math.max(0, 420 - (Date.now() - t0)));
    });
  }
  function stopAi() { aiTok++; engCancel(); if (U) { U.think = false; U.hinting = false; } }
  function undo() {
    if (!G.mv.length) { toast('nu există mutări de anulat'); return; }
    stopAi(); hideHint(); select(-1);
    let n = 1;
    if (G.mode === 'ai') n = Math.min(G.mv.length, R.side() === G.hu ? 2 : 1);
    for (let i = 0; i < n; i++) { R.unmake(); G.mv.pop(); SAN.pop(); }
    G.res = null; U.overHidden = false;
    renderAll(); refresh(); save();
    if (G.mode === 'ai' && R.side() !== G.hu) aiGo();
  }
  function hint() {
    if (G.res) { toast('partida s-a terminat'); return; }
    if (!canMove()) { toast('așteaptă mutarea calculatorului'); return; }
    hideHint();
    U.hinting = true; statusLine();
    const n = G.mv.length;
    engAsk({ fen: START, moves: G.mv.slice(), level: 4, cap: 1200 }, r => {
      U.hinting = false; statusLine();
      if (G.mv.length !== n || !r.move) return;
      const m = R.fromUci(r.move);
      if (!m) return;
      U.ev = { s: R.side() ? -r.score : r.score, d: r.depth, n }; foot();
      U.h1Sq = m & 127; U.h2Sq = (m >> 7) & 127;
      show1(U.h1, U.h1Sq); show1(U.h2, U.h2Sq);
      toast('indiciu: ' + R.san(m, U.legal));
      U.hintT = setTimeout(hideHint, 5000);
    });
  }
  function newGame(o) {
    stopAi(); hideHint();
    G = Object.assign(defG(), o);
    G.fl = G.mode === 'ai' ? G.hu === 1 : false;
    prefs.sah = G;
    replay();
    if (U) { U.overHidden = false; select(-1); renderAll(); refresh(); }
    save();
    if (G.mode === 'ai' && G.hu === 1) aiGo();
  }
  function newGameDialog() {
    let mode = G.mode, lv = G.lv, col = G.mode === 'ai' ? (G.hu ? 'b' : 'w') : 'w', af = !!G.af;
    const going = G.mode === 'ai' && !G.res && G.mv.length >= 4;
    dialog((box, close) => {
      const seg = (items, cur, set) => {
        const w = h('div', { class: 'sah-seg' });
        const draw = () => { w.textContent = ''; for (const [v, t] of items) w.append(h('button', { class: v === cur() ? 'on' : '', onclick: () => { set(v); draw(); upd(); } }, t)); };
        draw(); return w;
      };
      const sLv = h('div', { class: 'sah-note' });
      const tg = h('div', { class: 'toggle' + (af ? ' on' : '') }, h('i'));
      const aiBox = h('div', { class: 'sah-dlg' },
        h('label', {}, 'nivel'), seg([[1, 'începător'], [2, 'mediu'], [3, 'avansat'], [4, 'puternic']], () => lv, v => { lv = v; }), sLv,
        h('label', {}, 'joci cu'), seg([['w', 'albele'], ['b', 'negrele'], ['r', 'la întâmplare']], () => col, v => { col = v; }));
      const pBox = h('div', { class: 'sah-dlg' }, h('button', { class: 'sah-tg', onclick: () => { af = !af; tg.classList.toggle('on', af); } }, h('span', {}, 'întoarce tabla după fiecare mutare'), tg));
      const upd = () => {
        aiBox.hidden = mode !== 'ai'; pBox.hidden = mode !== '2p';
        const s = statsOf(lv); sLv.textContent = `${s[0]} victorii · ${s[1]} înfrângeri · ${s[2]} remize la acest nivel`;
      };
      box.append(h('h3', {}, 'joc nou'), h('div', { class: 'sah-dlg' },
        h('label', {}, 'adversar'), seg([['ai', 'calculatorul'], ['2p', '2 jucători']], () => mode, v => { mode = v; }), aiBox, pBox,
        going ? h('p', { class: 'sah-note' }, 'Partida în curs contra calculatorului se va număra ca pierdută.') : ''),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            if (going) { finish({ res: G.hu ? '1-0' : '0-1', why: 'abandon' }); }
            close();
            newGame({ mode, lv, hu: col === 'r' ? (Math.random() < .5 ? 0 : 1) : col === 'b' ? 1 : 0, af });
          } }, 'începe'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
      upd();
    });
  }

  // ======================= atingere și tragere =======================
  function bindBoard() {
    const B = U.b;
    let d = null;
    B.addEventListener('pointerdown', e => {
      if (e.button > 0 || d) return;
      const sq = sqAt(e.clientX, e.clientY);
      if (sq < 0) return;
      if (!U.over.hidden && G.res) return;
      if (!canMove()) { if (G.mode === 'ai' && !G.res) toast('calculatorul se gândește…'); return; }
      const p = R.at(sq), mine = p && (p >> 3) === R.side();
      if (U.sel >= 0 && !mine) {
        if (targets(U.sel).includes(sq)) { const fr = U.sel; tryMove(fr, sq); }
        else select(-1);
        return;
      }
      if (!mine) return;
      e.preventDefault();
      const was = U.sel === sq;
      select(sq); hideHint();
      d = { sq, x0: e.clientX, y0: e.clientY, on: false, was, id: e.pointerId, ov: -1 };
      try { B.setPointerCapture(e.pointerId); } catch { /* */ }
    });
    B.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id) return;
      const el = U.els[d.sq];
      if (!el) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
        d.on = true; el.style.transition = 'none'; el.classList.add('drag');
      }
      const r = B.getBoundingClientRect(), s = r.width / 8;
      el.style.transform = `translate(${e.clientX - r.left - s / 2}px, ${e.clientY - r.top - s / 2}px)`;
      const o = sqAt(e.clientX, e.clientY), ok = o >= 0 && o !== d.sq && targets(d.sq).includes(o) ? o : -1;
      if (ok !== d.ov) { d.ov = ok; show1(U.ov, ok); }
    });
    const end = (e, cancel) => {
      if (!d || e.pointerId !== d.id) return;
      const dd = d; d = null;
      show1(U.ov, -1);
      if (dd.on) {
        const to = cancel ? -1 : sqAt(e.clientX, e.clientY);
        if (to >= 0 && to !== dd.sq && targets(dd.sq).includes(to)) tryMove(dd.sq, to);
        else snapBack(dd.sq);
      } else if (dd.was) select(-1);
    };
    B.addEventListener('pointerup', e => end(e, false));
    B.addEventListener('pointercancel', e => end(e, true));
  }

  // ======================= placa vie =======================
  function drawMini(cv, px) {
    const k = Math.min(2, window.devicePixelRatio || 1), sz = Math.max(64, Math.min(480, Math.round(px * k)));
    cv.width = cv.height = sz;
    const x = cv.getContext('2d');
    px = sz;
    const s = px / 8, fl = !!G.fl, lm = R.last(), ls = lm ? [lm & 127, (lm >> 7) & 127] : [];
    for (const sq of S64) {
      const f = sq & 7, r = sq >> 4, c = fl ? 7 - f : f, w = fl ? r : 7 - r;
      x.fillStyle = ((r + f) & 1) ? '#ece4d4' : '#a58a6c';
      x.fillRect(c * s, w * s, s, s);
      if (ls.includes(sq)) { x.fillStyle = 'rgba(255,214,0,.45)'; x.fillRect(c * s, w * s, s, s); }
      const p = R.at(sq);
      if (p) { x.save(); x.translate(c * s, w * s); drawPiece(x, p, s); x.restore(); }
    }
  }
  function liveTile(L) {
    if (loadG() && U && U.vis) { renderAll(); refresh(); }
    const my = !G.res && G.mv.length > 0 && G.mode === 'ai' && R.side() === G.hu;
    const badge = L.tile.querySelector('.badge');
    if (badge) badge.textContent = my ? '1' : '';
    const turn = G.res ? resText(true) : G.mode === 'ai' ? (R.side() === G.hu ? 'rândul tău' : 'gândește…') : 'mută ' + (R.side() ? 'negrul' : 'albul');
    const lastSan = SAN.length ? `${(SAN.length + 1) >> 1}.${SAN.length & 1 ? '' : '..'} ${SAN[SAN.length - 1]}` : 'partidă nouă';
    const st = statsOf(G.lv);
    if (L.size === 's') {
      L.hasBack = false;
      const k = 's' + my;
      if (L._k === k) return;
      L._k = k;
      L.front.innerHTML = '';
      L.front.append(h('div', { class: 'sah-ts' }, h('span', { html: ic('sah', 'ic') }), my ? h('div', { class: 'small' }, 'rândul tău') : ''));
      return;
    }
    const H = Math.round(L.tile.getBoundingClientRect().height) || 150, W = H;
    const k = L.size + R.fen() + G.fl + W + 'x' + H + G.lv + (G.res ? G.res.r : '') + st.join();
    if (L._k === k) return;
    L._k = k;
    const cv = h('canvas', {});
    if (L.size === 'm') {
      L.hasBack = true;
      drawMini(cv, H - 30);
      L.front.innerHTML = ''; L.front.append(h('div', { class: 'sah-tm' }, cv));
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'sah-bk' },
        h('div', { class: 'mid' }, turn), h('div', { class: 'small' }, 'ultima: ' + lastSan),
        h('div', { class: 'small' }, G.mode === 'ai' ? `${LVN[G.lv]} · ${st[0]}v ${st[1]}î ${st[2]}r` : 'doi jucători')));
    } else {
      L.hasBack = false;
      drawMini(cv, H - 10);
      L.front.innerHTML = '';
      L.front.append(h('div', { class: 'sah-tw' }, cv, h('div', { class: 'tx' },
        h('div', { class: 'mid' }, turn),
        h('div', { class: 'small' }, 'ultima: ' + lastSan),
        h('div', { class: 'small' }, G.mode === 'ai' ? 'contra: ' + LVN[G.lv] : 'doi jucători'),
        G.mode === 'ai' ? h('div', { class: 'small' }, `${st[0]} victorii · ${st[1]} înfr. · ${st[2]} rem.`) : '')));
    }
  }

  // ======================= aplicația =======================
  register({
    id: 'sah', name: 'Șah', icon: 'sah', color: '#3d6b52',
    build(el, st) {
      loadG();
      const sq = c => h('div', { class: 'sah-sq ' + c, hidden: '' });
      U = st;
      Object.assign(st, { sel: -1, think: false, hinting: false, legal: [], els: [], h1Sq: -1, h2Sq: -1 });
      st.st = h('div', { class: 'sah-st' });
      st.top = h('div', { class: 'sah-bar' }); st.bot = h('div', { class: 'sah-bar' });
      st.lf = sq('sah-lm'); st.lt = sq('sah-lm'); st.sl = sq('sah-sel'); st.ck = sq('sah-ck'); st.ov = sq('sah-ov');
      st.h1 = sq('sah-hn'); st.h2 = sq('sah-hn');
      st.co = h('div', {}); st.dots = h('div', { class: 'sah-dots' }); st.pcs = h('div', {});
      st.over = h('div', { class: 'sah-over', hidden: '' });
      st.b = h('div', { class: 'sah-b' }, st.lf, st.lt, st.sl, st.ck, st.ov, st.co, st.h1, st.h2, st.pcs, st.dots, st.over);
      st.mv = h('div', { class: 'sah-mv' });
      st.ft = h('div', { class: 'sah-foot' });
      el.append(
        h('div', { class: 'sah-top' }, h('div', { class: 'app-name' }, 'ȘAH'), st.st),
        st.top, h('div', { class: 'sah-bw' }, st.b), st.bot, st.ft, st.mv,
        appbar([
          { icon: 'sah_undo', label: 'anulează', run: undo },
          { icon: 'sah_hint', label: 'indiciu', run: hint },
          { icon: 'sah_flip', label: 'întoarce', run: () => setFlip(!G.fl) },
          { icon: 'plus', label: 'joc nou', run: newGameDialog },
        ]));
      bindBoard();
      renderAll();
    },
    show(el, st) {
      st.vis = true;
      loadG(); select(-1);
      renderAll(); refresh();
      if (G.mode === 'ai' && !G.res && R.side() !== G.hu && !(ENG.busy && st.think)) aiGo();
    },
    hide(el, st) { st.vis = false; hideHint(); },
    kill(st) { stopAi(); if (saveT) { clearTimeout(saveT); saveT = 0; savePrefs(); } U = null; },
    live: liveTile,
  });
})();
