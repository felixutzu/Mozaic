// Pasiențe — Klondike (trage 1 sau 3), FreeCell (numere de joc ca în Windows, generator propriu) și Spider (1, 2 sau 4 culori).
// Cărți desenate în CSS, atingere = mutare automată în cel mai bun loc, tragere cu degetul, dublă atingere = la fundație,
// anulare nelimitată, indiciu, terminare automată. Partidele curente stau în prefs.pasiente, statisticile în prefs.pasiente_st.
(() => {
  // ======================= NUCLEUL (fără DOM) =======================
  const KINDS = ['klondike', 'freecell', 'spider'];
  const KN = { klondike: 'Klondike', freecell: 'FreeCell', spider: 'Spider' };
  const COLS = { klondike: 7, freecell: 8, spider: 10 };
  // tipul fiecărei grămezi: S pachet, W deck întors, F fundație, C celulă liberă, T coloană
  const PK = { klondike: 'SWFFFFTTTTTTT', freecell: 'CCCCFFFFTTTTTTTT', spider: 'SFFFFFFFFTTTTTTTTTT' };
  const IDX = {};
  for (const k of KINDS) { IDX[k] = { S: [], W: [], F: [], C: [], T: [] }; [...PK[k]].forEach((t, i) => IDX[k][t].push(i)); }
  const RN = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SG = ['♠︎', '♥︎', '♦︎', '♣︎'];
  const rank = id => id % 13;
  const suit = (G, id) => G.k !== 'spider' ? (id / 13 | 0) : G.ns === 1 ? 0 : G.ns === 2 ? ((id / 13 | 0) % 2) : (id / 13 | 0) % 4;
  const isRed = s => s === 1 || s === 2;
  const total = G => G.k === 'spider' ? 104 : 52;

  function mulberry(a) {
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function shuffle(arr, seed) { const r = mulberry(seed); for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  const rand32 = () => (Math.random() * 2147483647 | 0) + 1;
  // FreeCell: generatorul liniar al jocurilor Microsoft (jocul 1 începe cu J♦ 2♦ 9♥ J♣ 5♦ 7♥ 7♣ 5♥)
  function msDeal(no) {
    let s = no % 2147483648;
    const rnd = () => { s = (s * 214013 + 2531011) % 2147483648; return Math.floor(s / 65536); };
    const c = []; for (let i = 51; i >= 0; i--) c.push(i);
    for (let i = 0; i < 52; i++) { const j = 51 - rnd() % (52 - i); const t = c[i]; c[i] = c[j]; c[j] = t; }
    return c.map(x => [3, 2, 1, 0][x % 4] * 13 + (x >> 2));   // treflă, caro, cupă, pică → indicii noștri
  }
  function empty(k) {
    const n = PK[k].length;
    return { k, p: Array.from({ length: n }, () => []), d: new Array(n).fill(0), h: [], sc: 0, mv: 0, t: 0, won: 0, cnt: 0, dr: 1, ns: 1, seed: 0, no: 0 };
  }
  function deal(k, o = {}) {
    const G = empty(k);
    if (k === 'klondike') {
      G.dr = o.dr === 3 ? 3 : 1; G.seed = o.seed || rand32();
      const deck = shuffle([...Array(52).keys()], G.seed);
      let x = 0;
      for (let r = 0; r < 7; r++) for (let c = r; c < 7; c++) G.p[6 + c].push(deck[x++]);
      for (let c = 0; c < 7; c++) G.d[6 + c] = c;
      G.p[0] = deck.slice(x);
    } else if (k === 'freecell') {
      G.no = Math.max(1, Math.min(2147483647, o.no | 0 || 1 + Math.floor(Math.random() * 1000000)));
      msDeal(G.no).forEach((id, i) => G.p[8 + i % 8].push(id));
    } else {
      G.ns = [1, 2, 4].includes(o.ns) ? o.ns : 1; G.seed = o.seed || rand32(); G.sc = 500;
      const deck = shuffle([...Array(104).keys()], G.seed);
      for (let i = 0; i < 54; i++) G.p[9 + i % 10].push(deck[i]);
      for (let c = 9; c < 19; c++) G.d[c] = G.p[c].length - 1;
      G.p[0] = deck.slice(54);
    }
    return G;
  }
  const clone = G => Object.assign({}, G, { p: G.p.map(a => a.slice()), d: G.d.slice(), h: [] });

  // operații elementare (codate ca un întreg): 0 = mută n cărți păstrând ordinea, 1 = întoarce cartea de sus, 2 = n cărți una câte una (inversează)
  const enc = (t, a, b = 0, n = 0) => t | a << 2 | b << 7 | n << 12;
  function apply(G, op, inv) {
    const t = op & 3, a = op >> 2 & 31, b = op >> 7 & 31, n = op >> 12;
    if (t === 1) { G.d[a] += inv ? 1 : -1; return; }
    const f = inv ? b : a, to = inv ? a : b;
    if (t === 0) { const P = G.p[f]; G.p[to].push(...P.splice(P.length - n, n)); }
    else for (let i = 0; i < n; i++) G.p[to].push(G.p[f].pop());
  }
  function act(G, fn) {
    const ops = [];
    let sd = fn(op => { apply(G, op); ops.push(op); }) || 0;
    if (G.sc + sd < 0) sd = -G.sc;
    G.sc += sd; G.mv++;
    G.h.push([sd, ...ops]);
  }
  function undo(G) {
    const r = G.h.pop();
    if (!r) return false;
    for (let i = r.length - 1; i >= 1; i--) apply(G, r[i], true);
    G.sc -= r[0]; G.mv++;
    return true;
  }
  function flip(G, p, doo) {
    if (PK[G.k][p] !== 'T') return 0;
    const P = G.p[p];
    if (P.length && G.d[p] >= P.length) { doo(enc(1, p)); return 1; }
    return 0;
  }
  function spRun(G, c, doo) {   // Spider: o secvență completă R…A de aceeași culoare pleacă singură
    const P = G.p[c], n = P.length;
    if (n < 13 || n - 13 < G.d[c]) return 0;
    const s0 = suit(G, P[n - 13]);
    for (let j = 0; j < 13; j++) { const id = P[n - 13 + j]; if (rank(id) !== 12 - j || suit(G, id) !== s0) return 0; }
    const f = IDX.spider.F.find(q => !G.p[q].length);
    if (f == null) return 0;
    doo(enc(0, c, f, 13)); flip(G, c, doo);
    return 100;
  }
  function seqOk(G, p, i) {   // cărțile de la i până sus se pot ridica împreună
    const P = G.p[p], ty = PK[G.k][p];
    if (i < 0 || i >= P.length) return false;
    if (ty === 'T') {
      if (i < G.d[p]) return false;
      for (let j = i + 1; j < P.length; j++) {
        const a = P[j - 1], b = P[j];
        if (rank(b) !== rank(a) - 1) return false;
        if (G.k === 'spider' ? suit(G, a) !== suit(G, b) : isRed(suit(G, a)) === isRed(suit(G, b))) return false;
      }
      return true;
    }
    if (ty === 'W' || ty === 'C') return i === P.length - 1;
    if (ty === 'F') return G.k === 'klondike' && i === P.length - 1;
    return false;
  }
  function fcCap(G, dst) {
    let fc = 0, ec = 0;
    for (const c of IDX.freecell.C) if (!G.p[c].length) fc++;
    for (const t of IDX.freecell.T) if (t !== dst && !G.p[t].length) ec++;
    return (fc + 1) * 2 ** ec;
  }
  function canMove(G, s, i, d) {
    if (s === d || !seqOk(G, s, i)) return false;
    const K = PK[G.k], P = G.p[s], n = P.length - i, c = P[i], D = G.p[d], top = D[D.length - 1], ty = K[d];
    if (ty === 'F') {
      if (n !== 1 || G.k === 'spider' || K[s] === 'F') return false;
      return D.length ? suit(G, top) === suit(G, c) && rank(c) === rank(top) + 1 : rank(c) === 0;
    }
    if (ty === 'C') return n === 1 && !D.length && K[s] !== 'C';
    if (ty !== 'T') return false;
    if (G.k === 'freecell' && n > fcCap(G, d)) return false;
    if (!D.length) return G.k !== 'klondike' || rank(c) === 12;
    if (rank(top) !== rank(c) + 1) return false;
    return G.k === 'spider' || isRed(suit(G, top)) !== isRed(suit(G, c));
  }
  function move(G, s, i, d) {
    if (!canMove(G, s, i, d)) return false;
    const n = G.p[s].length - i, K = PK[G.k], ts = K[s], td = K[d];
    act(G, doo => {
      let sd = 0;
      doo(enc(0, s, d, n));
      if (G.k === 'klondike') {
        if (td === 'F') sd += 10;
        else if (ts === 'W') sd += 5;
        else if (ts === 'F') sd -= 15;
        if (flip(G, s, doo)) sd += 5;
      } else if (G.k === 'freecell') {
        if (td === 'F') sd += 10;
      } else {
        sd -= 1; flip(G, s, doo); sd += spRun(G, d, doo);
      }
      return sd;
    });
    return true;
  }
  const canDeal = G => G.k === 'spider' && G.p[0].length > 0 && IDX.spider.T.every(t => G.p[t].length);
  function draw(G) {
    if (G.k === 'klondike') {
      const S = G.p[0], W = G.p[1];
      if (S.length) act(G, doo => { doo(enc(2, 0, 1, Math.min(G.dr, S.length))); });
      else if (W.length) act(G, doo => { doo(enc(2, 1, 0, W.length)); return G.dr === 1 ? -100 : 0; });
      else return false;
      return true;
    }
    if (!canDeal(G)) return false;
    act(G, doo => {
      let sd = -1;
      for (const t of IDX.spider.T) doo(enc(0, 0, t, 1));
      for (const t of IDX.spider.T) sd += spRun(G, t, doo);
      return sd;
    });
    return true;
  }
  const won = G => IDX[G.k].F.reduce((a, f) => a + G.p[f].length, 0) === total(G);
  function fitsSomewhere(G, id) {   // Klondike: o carte din pachet ar avea unde merge?
    for (const f of IDX.klondike.F) { const D = G.p[f], top = D[D.length - 1]; if (D.length ? suit(G, top) === suit(G, id) && rank(id) === rank(top) + 1 : rank(id) === 0) return true; }
    for (const t of IDX.klondike.T) {
      const D = G.p[t], top = D[D.length - 1];
      if (!D.length ? rank(id) === 12 : rank(top) === rank(id) + 1 && isRed(suit(G, top)) !== isRed(suit(G, id))) return true;
    }
    return false;
  }
  function stockUseful(G) {
    let S = G.p[0].slice(), W = G.p[1].slice(), rec = 0;
    for (let g = 0; g < 400; g++) {
      if (S.length) { for (let k = Math.min(G.dr, S.length); k > 0; k--) W.push(S.pop()); }
      else { if (!W.length || ++rec > 1) return false; S = W.reverse(); W = []; continue; }
      if (fitsSomewhere(G, W[W.length - 1])) return true;
    }
    return false;
  }
  // nota unei mutări: > 0 = utilă (pentru indiciu și „nicio mutare”), <= 0 = doar mută cărțile de colo-colo
  function rate(G, s, i, d) {
    const K = PK[G.k], P = G.p[s], c = P[i], D = G.p[d], ts = K[s], td = K[d];
    const under = i > 0 && i - 1 >= G.d[s] && ts === 'T' ? P[i - 1] : null;
    const reveals = ts === 'T' && i > 0 && i === G.d[s];
    if (td === 'F') return 100 - rank(c);
    if (G.k === 'klondike') {
      if (ts === 'F') return 0;
      if (ts === 'W') return 50;
      if (reveals) return 80;
      if (i === 0) return D.length ? 60 : 0;
      return under != null && fitsF(G, under) ? 40 : 0;
    }
    if (G.k === 'freecell') {
      if (td === 'C') return i === 0 ? 2 : 8;
      if (ts === 'C') return D.length ? 50 : 20;
      const parent = under != null && rank(under) === rank(c) + 1 && isRed(suit(G, under)) !== isRed(suit(G, c));
      if (parent) return 0;
      if (!D.length) return i === 0 ? 0 : 30;
      return i === 0 ? 70 : 60;
    }
    const parentOk = under != null && rank(under) === rank(c) + 1, parentSame = parentOk && suit(G, under) === suit(G, c);
    if (!D.length) return reveals ? 30 : (!parentOk && i > 0 ? 15 : 0);
    const destSame = suit(G, D[D.length - 1]) === suit(G, c);
    if (reveals) return destSame ? 90 : 80;
    if (i === 0) return 70;
    if (!parentOk) return destSame ? 60 : 40;
    if (!parentSame) return destSame ? 55 : 0;
    return 0;
  }
  function fitsF(G, id) { for (const f of IDX[G.k].F) { const D = G.p[f], top = D[D.length - 1]; if (D.length ? suit(G, top) === suit(G, id) && rank(id) === rank(top) + 1 : rank(id) === 0) return true; } return false; }
  function moves(G) {
    const out = [], K = PK[G.k], N = K.length;
    for (let s = 0; s < N; s++) {
      const P = G.p[s], t = K[s];
      if (!P.length || t === 'S') continue;
      const lo = t === 'T' ? G.d[s] : P.length - 1;
      for (let i = P.length - 1; i >= lo; i--) {
        if (!seqOk(G, s, i)) break;
        for (let d = 0; d < N; d++) if (canMove(G, s, i, d)) out.push({ s, i, d, pr: rate(G, s, i, d) });
      }
    }
    if (G.k === 'klondike' && (G.p[0].length || G.p[1].length)) out.push({ draw: 1, pr: stockUseful(G) ? 10 : -1 });
    if (canDeal(G)) out.push({ draw: 1, pr: 5 });
    return out;
  }
  // terminare automată: doar spre fundații (plus pachetul la Klondike), pe o copie; întoarce pașii dacă se ajunge la victorie
  function autoPlan(G) {
    if (G.k === 'spider' || G.won) return null;
    if (G.k === 'klondike' && IDX.klondike.T.some(t => G.d[t] > 0)) return null;
    const X = clone(G), steps = [], F = IDX[G.k].F, src = [...IDX[G.k].W, ...IDX[G.k].C, ...IDX[G.k].T];
    for (let g = 0; g < 600 && !won(X); g++) {
      let done = false;
      for (const s of src) {
        const i = X.p[s].length - 1;
        if (i < 0) continue;
        for (const f of F) if (canMove(X, s, i, f)) { move(X, s, i, f); steps.push({ s, i, d: f }); done = true; break; }
        if (done) break;
      }
      if (done) continue;
      if (X.k === 'klondike' && draw(X)) { steps.push({ draw: 1 }); continue; }
      return null;
    }
    return won(X) ? steps : null;
  }
  function valid(G) {
    if (!G || typeof G !== 'object' || !KINDS.includes(G.k) || !Array.isArray(G.p) || G.p.length !== PK[G.k].length || !Array.isArray(G.d)) return false;
    const seen = new Set();
    for (const P of G.p) { if (!Array.isArray(P)) return false; for (const id of P) seen.add(id); }
    if (seen.size !== total(G) || [...seen].some(x => !(x >= 0 && x < total(G)))) return false;
    if (!Array.isArray(G.h)) G.h = [];
    return true;
  }
  const core = { KINDS, PK, IDX, RN, rank, suit, msDeal, empty, deal, clone, canMove, seqOk, move, draw, undo, won, moves, autoPlan, canDeal, fcCap, valid };

  // ======================= STARE, SALVARE, STATISTICI =======================
  let S = null, G = null, U = null, saveT = 0;
  const defS = () => ({ cur: 'klondike', g: {}, o: { dr: 1, ns: 1 } });
  function loadS() {
    if (S && prefs.pasiente === S) return false;
    const s = prefs.pasiente;
    S = Object.assign(defS(), s && typeof s === 'object' ? s : {});
    if (!KINDS.includes(S.cur)) S.cur = 'klondike';
    if (!S.g || typeof S.g !== 'object') S.g = {};
    S.o = Object.assign({ dr: 1, ns: 1 }, S.o);
    for (const k of KINDS) if (S.g[k] && !valid(S.g[k])) S.g[k] = null;
    prefs.pasiente = S;
    G = S.g[S.cur] || (S.g[S.cur] = deal(S.cur, S.o));
    return true;
  }
  function save(now) {
    syncTime();
    prefs.pasiente = S;
    clearTimeout(saveT);
    if (now) { saveT = 0; savePrefs(); return; }
    saveT = setTimeout(() => { saveT = 0; savePrefs(); }, 1200);
  }
  const stOf = k => { const a = prefs.pasiente_st || (prefs.pasiente_st = {}); return a[k] || (a[k] = { p: 0, w: 0, b: 0, s: 0, m: 0 }); };
  const fmt = ms => { const s = Math.floor(ms / 1000); return s >= 3600 ? `${s / 3600 | 0}:${String((s / 60 | 0) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
  const running = () => U && U.vis && G && G.cnt && !G.won;
  function syncTime() { if (U && U.t0) { const n = performance.now(); G.t += n - U.t0; U.t0 = running() ? n : 0; } }
  const elapsed = () => G.t + (U && U.t0 ? performance.now() - U.t0 : 0);
  function clock() {
    if (!U) return;
    syncTime();
    if (running()) { if (!U.t0) U.t0 = performance.now(); if (!U.tick) U.tick = setInterval(status, 1000); }
    else { U.t0 = 0; if (U.tick) { clearInterval(U.tick); U.tick = 0; } }
  }

  // ======================= CSS =======================
  document.head.append(h('style', {}, `
.pas-top { flex: none; padding: 30px 12px 0; display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.pas-top .app-name { flex: none; }
.pas-st { flex: 1; min-width: 0; text-align: right; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; opacity: .85; }
.pas-st .acc { color: var(--accent); font-weight: 600; }
.pas-tabs { flex: none; display: flex; gap: 2px; padding: 0 6px; overflow: hidden; }
.pas-tabs button { height: 44px; padding: 0 6px; font-size: 25px; font-weight: 300; color: var(--sub); text-transform: lowercase; white-space: nowrap; transition: color .15s; }
.pas-tabs button.on { color: var(--fg); }
.pas-b { flex: 1; min-height: 0; position: relative; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; contain: strict; }
.pas-c, .pas-slot { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--ch); border-radius: 3px; box-sizing: border-box; }
.pas-slot { box-shadow: inset 0 0 0 1px var(--line); display: grid; place-items: center; color: var(--sub); font-size: calc(var(--cw) * .42); font-weight: 300; }
.pas-slot.f { box-shadow: inset 0 0 0 1px var(--line); background: rgba(128,128,128,.07); }
.pas-c { background: #fbfaf6; color: #1b1b1b; box-shadow: 0 0 0 1px rgba(0,0,0,.3), 0 1px 2px rgba(0,0,0,.22); will-change: transform; overflow: hidden; }
.pas-c.r { color: #c4122f; }
.pas-an .pas-c { transition: transform .2s cubic-bezier(.2,.8,.2,1); }
.pas-c.pas-dg { transition: none !important; box-shadow: 0 0 0 1px rgba(0,0,0,.3), 0 8px 18px rgba(0,0,0,.45); }
.pas-c b { position: absolute; left: 2px; top: 1px; font-size: var(--fs); line-height: 1; font-weight: 700; letter-spacing: -.05em; white-space: nowrap; }
.pas-c b i { font-style: normal; font-weight: 400; margin-left: 1px; letter-spacing: 0; }
.pas-c s { text-decoration: none; position: absolute; left: 0; right: 0; bottom: 7%; text-align: center; font-size: calc(var(--cw) * .56); line-height: 1; }
.pas-c.fc s { font-size: calc(var(--cw) * .4); font-weight: 700; bottom: 12%; letter-spacing: -.04em; }
.pas-c.fc s i { font-style: normal; font-weight: 400; font-size: .8em; }
.pas-c.fc::before { content: ''; position: absolute; left: 14%; right: 14%; top: 36%; bottom: 6%; box-shadow: inset 0 0 0 1px currentColor; opacity: .35; }
.pas-c.dn { background-color: var(--accent); background-image: repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 1.5px, transparent 1.5px 5px), repeating-linear-gradient(-45deg, rgba(0,0,0,.16) 0 1.5px, transparent 1.5px 5px);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,.7), 0 0 0 1px rgba(0,0,0,.4); }
.pas-c.dn > *, .pas-c.dn::before { visibility: hidden; }
.pas-hl::after { content: ''; position: absolute; inset: 0; box-shadow: inset 0 0 0 3px var(--accent), 0 0 0 2px var(--accent); animation: pas-hl .4s ease-in-out 5 alternate both; pointer-events: none; }
@keyframes pas-hl { from { opacity: 0; } to { opacity: 1; } }
.pas-cv { position: absolute; inset: 0; z-index: 1500; pointer-events: none; }
.pas-over { position: absolute; left: 8%; right: 8%; top: 30%; z-index: 1600; background: var(--panel); color: var(--fg); padding: 12px 14px 12px; text-align: center; box-shadow: 0 8px 28px rgba(0,0,0,.5); border-top: 3px solid var(--accent); animation: pas-in .3s cubic-bezier(.2,.8,.2,1) both; }
.pas-over .t { font-size: 26px; font-weight: 300; }
.pas-over .w { font-size: 13px; opacity: .75; margin: 3px 0 10px; font-variant-numeric: tabular-nums; }
.pas-over .w b { color: var(--accent); font-weight: 600; }
.pas-over .row { display: flex; gap: 8px; justify-content: center; }
.pas-over .btn { min-height: 44px; flex: 1; }
@keyframes pas-in { from { opacity: 0; transform: translateY(10px) scale(.96); } }
.pas-dlg { display: grid; gap: 6px; }
.pas-dlg label { font-size: 12px; opacity: .65; margin-top: 2px; }
.pas-seg { display: flex; gap: 4px; }
.pas-seg button { flex: 1; min-height: 44px; background: rgba(128,128,128,.16); color: inherit; font-size: 14px; padding: 0 4px; transition: background .15s, transform .1s; }
.pas-seg button:active { transform: scale(.96); }
.pas-seg button.on { background: var(--accent); color: #fff; }
.pas-note { font-size: 12px; opacity: .7; margin: 2px 0 0; }
.pas-dlg .field { min-height: 44px; }
.pas-tbl { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.pas-tbl th, .pas-tbl td { padding: 6px 4px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; }
.pas-tbl th { font-weight: 400; opacity: .65; font-size: 12px; }
.pas-tbl td:first-child, .pas-tbl th:first-child { text-align: left; opacity: .75; }
.tile .pas-tm { position: absolute; inset: 0; padding: 6px 6px 26px; box-sizing: border-box; display: flex; justify-content: center; }
.tile .pas-tw { position: absolute; inset: 0; padding: 6px; box-sizing: border-box; display: flex; gap: 10px; text-align: left; }
.tile .pas-tw .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; padding-top: 2px; }
.tile .pas-tw .tx div, .tile .pas-bk div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile .pas-ts { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 100%; }
.tile .pas-ts svg { width: 46%; height: 46%; }
.tile .pas-ts .small { font-size: 11px; }
.tile .pas-bk { display: flex; flex-direction: column; gap: 2px; height: 100%; justify-content: flex-end; }
.tile .pas-bk .g3 { display: grid; grid-template-columns: auto 1fr; gap: 0 8px; font-size: 12px; }
`));
  P.pasiente = '<path d="M9 6.5H5.5A1.5 1.5 0 0 0 4 8v12a1.5 1.5 0 0 0 1.5 1.5h8A1.5 1.5 0 0 0 15 20v-1.5"/><rect x="9" y="3" width="11" height="15.5" rx="1.5"/><path d="M14.5 7.2l-2.1 3.1 2.1 3.1 2.1-3.1z"/>';
  P.pas_undo = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
  P.pas_hint = '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>';
  P.pas_stat = '<path d="M5 20v-8M12 20V5M19 20v-5M3 20.5h18"/>';

  // ======================= MASA: cărți, așezare =======================
  function buildCards() {
    const st = U;
    st.cs.textContent = ''; st.sl.textContent = '';
    st.cards = []; st.where = []; st.pos = []; st.slots = [];
    for (let id = 0; id < total(G); id++) {
      const r = rank(id), s = suit(G, id);
      const e = h('div', { class: 'pas-c' + (isRed(s) ? ' r' : '') + (r >= 10 ? ' fc' : ''), 'data-i': id, html: `<b>${RN[r]}<i>${SG[s]}</i></b><s>${r >= 10 ? RN[r] + '<i>' + SG[s] + '</i>' : SG[s]}</s>` });
      st.cards.push(e); st.cs.append(e);
    }
    const K = PK[G.k];
    for (let p = 0; p < K.length; p++) {
      const t = K[p];
      let e = null;
      if (t === 'T' || t === 'C' || t === 'S') e = h('div', { class: 'pas-slot', 'data-p': p }, t === 'S' && G.k === 'klondike' ? '↻' : '');
      else if (t === 'F' && (G.k !== 'spider' || p === 1)) e = h('div', { class: 'pas-slot f', 'data-p': p }, G.k === 'spider' ? '' : 'A');
      else if (t === 'W') e = h('div', { class: 'pas-slot', 'data-p': p, style: { boxShadow: 'none' } });
      st.slots[p] = e;
      if (e) st.sl.append(e);
    }
    st.gk = '';
  }
  function geom() {
    const B = U.b, bw = B.clientWidth, bh = B.clientHeight;
    if (!bw || !bh) return false;
    const cols = COLS[G.k], gap = cols >= 10 ? 3 : 4, pad = 5;
    let cw = Math.floor((bw - 2 * pad - (cols - 1) * gap) / cols);
    cw = Math.max(20, Math.min(cw, 100, Math.floor((bh - 24) / 1.4 / 3.2)));
    const ch = Math.round(cw * 1.4), fs = Math.max(10, Math.min(18, Math.round(cw * 0.29)));
    const x0 = Math.round((bw - (cols * cw + (cols - 1) * gap)) / 2);
    const X = c => x0 + c * (cw + gap), ty = 4 + ch + 8;
    const sp = [], K = PK[G.k];
    const tops = { klondike: { S: [0], W: [1], F: [3, 4, 5, 6] }, freecell: { C: [0, 1, 2, 3], F: [4, 5, 6, 7] }, spider: { S: [9], F: [0] } }[G.k];
    for (const t of 'SWFC') IDX[G.k][t].forEach((p, j) => {
      if (G.k === 'spider' && t === 'F') sp[p] = { x: X(0) + Math.round(j * cw * 0.3), y: 4 };
      else sp[p] = { x: X(tops[t][j]), y: 4 };
    });
    IDX[G.k].T.forEach((p, j) => { sp[p] = { x: X(j), y: ty }; });
    U.gm = { bw, bh, cols, gap, cw, ch, fs, ty, sp };
    U.gk = G.k + bw + 'x' + bh;
    B.style.setProperty('--cw', cw + 'px'); B.style.setProperty('--ch', ch + 'px'); B.style.setProperty('--fs', fs + 'px');
    for (let p = 0; p < K.length; p++) { const e = U.slots[p]; if (e) e.style.transform = `translate3d(${sp[p].x}px,${sp[p].y}px,0)`; }
    return true;
  }
  function offsets(nd, nu) {
    const { ch, fs, bh, ty } = U.gm, avail = bh - ty - 4;
    let fd = Math.max(4, Math.round(ch * 0.12)), fu = Math.max(fs + 7, Math.round(ch * 0.3));
    const need = () => ch + nd * fd + Math.max(0, nu - 1) * fu;
    if (need() <= avail) return [fd, fu];
    if (nu > 1) fu = Math.max(fs + 4, (avail - ch - nd * fd) / (nu - 1));
    if (need() <= avail) return [fd, fu];
    if (nd) fd = Math.max(2, (avail - ch - Math.max(0, nu - 1) * fu) / nd);
    if (need() <= avail) return [fd, fu];
    if (nu > 1) fu = Math.max(3, (avail - ch - nd * fd) / (nu - 1));
    return [fd, fu];
  }
  function layout(anim) {
    if (!U || !U.cards) return;
    if (U.gk !== G.k + U.b.clientWidth + 'x' + U.b.clientHeight && !geom()) return;
    const { cw, ch, bh, sp } = U.gm, K = PK[G.k], rects = [];
    const moved = [];
    const place = (p, id, x, y, z, up) => {
      const e = U.cards[id];
      x = Math.round(x); y = Math.round(y);
      if (U.where[id] !== p) { if (anim && U.where[id] != null) moved.push(e); U.where[id] = p; }
      const k = x + ',' + y;
      if (e._k !== k) { e._k = k; e.style.transform = `translate3d(${x}px,${y}px,0)`; }
      U.pos[id] = [x, y];
      if (e._z !== z) { e._z = z; e.style.zIndex = z; }
      if (e._up !== up) { e._up = up; e.classList.toggle('dn', !up); }
    };
    for (let p = 0; p < K.length; p++) {
      const t = K[p], P = G.p[p], b = sp[p], n = P.length;
      if (t === 'T') {
        const nd = Math.min(G.d[p], n), [fd, fu] = offsets(nd, n - nd);
        let y = b.y;
        for (let j = 0; j < n; j++) { place(p, P[j], b.x, y, j + 1, j >= nd); y += j < nd ? fd : fu; }
        rects[p] = { x: b.x, y: b.y, w: cw, h: Math.max(ch, bh - b.y) };
      } else if (t === 'S') {
        const ng = Math.ceil(n / 10);
        for (let j = 0; j < n; j++) place(p, P[j], G.k === 'spider' ? b.x - (ng - 1 - (j / 10 | 0)) * 5 : b.x, b.y, j + 1, false);
        rects[p] = { x: b.x, y: b.y, w: cw, h: ch };
      } else if (t === 'W') {
        const vis = G.dr === 3 ? Math.min(3, n) : 1, fan = Math.round(cw * 0.34);
        for (let j = 0; j < n; j++) { const k = n - 1 - j; place(p, P[j], b.x + (k < vis ? (vis - 1 - k) * fan : 0), b.y, j + 1, true); }
        rects[p] = { x: b.x, y: b.y, w: cw + (vis - 1) * fan, h: ch };
      } else {
        for (let j = 0; j < n; j++) place(p, P[j], b.x, b.y, G.k === 'spider' ? 40 - j + p : j + 1, true);
        rects[p] = { x: b.x, y: b.y, w: cw, h: ch };
      }
    }
    U.rects = rects;
    if (anim) {
      U.b.classList.add('pas-an');
      for (const e of moved) { e._z = 400 + (e._z || 0); e.style.zIndex = e._z; }
      clearTimeout(U.anT);
      U.anT = setTimeout(() => { U.anT = 0; if (!U) return; U.b.classList.remove('pas-an'); layout(false); }, 240);
    } else if (!U.anT) U.b.classList.remove('pas-an');
  }

  // ======================= ACȚIUNI =======================
  function status() {
    if (!U) return;
    const n = G.mv, t = `${fmt(elapsed())} · ${n} ${n === 1 ? 'mutare' : 'mutări'} · ${G.sc} p`;
    if (U.sI.textContent !== t) U.sI.textContent = t;
    const f = G.won ? 'câștigat · ' : U.stuck ? 'nicio mutare · ' : '';
    if (U.sF.textContent !== f) U.sF.textContent = f;
    const tag = G.k === 'freecell' ? `#${G.no} · ` : G.k === 'klondike' ? `${G.dr === 3 ? 'câte 3' : 'câte 1'} · ` : `${G.ns} ${G.ns === 1 ? 'culoare' : 'culori'} · `;
    if (U.sT.textContent !== tag) U.sT.textContent = tag;
  }
  const busy = () => !U || U.auto || G.won;
  function after() {
    U.hintI = 0; clearHint();
    if (!G.cnt && G.mv) { G.cnt = 1; stOf(G.k).p++; clock(); }
    layout(true);
    if (won(G)) { victory(); return; }
    if (!U.auto) { const plan = autoPlan(G); if (plan) { runAuto(plan); status(); save(); return; } }
    const st = !moves(G).some(m => m.pr > 0);
    if (st && !U.stuck) toast('nicio mutare — anulează sau începe un joc nou');
    U.stuck = st;
    status(); save();
  }
  function runAuto(plan) {
    U.auto = { plan, i: 0 };
    const step = () => {
      const A = U && U.auto;
      if (!A) return;
      const s = A.plan[A.i++];
      if (s) { if (s.draw) draw(G); else move(G, s.s, s.i, s.d); layout(true); status(); }
      if (A.i < A.plan.length && U.vis) A.tm = setTimeout(step, 85);
      else { finishAuto(); }
    };
    U.auto.tm = setTimeout(step, 120);
  }
  function finishAuto() {
    const A = U && U.auto;
    if (!A) return;
    clearTimeout(A.tm);
    while (A.i < A.plan.length) { const s = A.plan[A.i++]; if (s.draw) draw(G); else move(G, s.s, s.i, s.d); }
    U.auto = null;
    layout(U.vis);
    if (won(G)) victory(); else { status(); save(); }
  }
  function victory() {
    if (G.won) return;
    syncTime(); G.won = 1; clock();
    const s = stOf(G.k);
    s.w++; s.s++; s.m = Math.max(s.m, s.s);
    const rec = !s.b || G.t < s.b;
    if (rec) s.b = Math.round(G.t);
    s.l = Math.round(G.t);
    U.stuck = false;
    status(); save(true);
    showOver(rec);
    if (U.vis) cascade();
  }
  function showOver(rec) {
    const o = U.over;
    o.textContent = '';
    const s = stOf(G.k);
    o.append(h('div', { class: 't' }, 'ai câștigat!'),
      h('div', { class: 'w', html: `${fmt(G.t)} · ${G.mv} mutări · ${G.sc} p${rec ? ' · <b>timp record</b>' : ''}<br>${s.w} din ${s.p} câștigate · seria ${s.s}` }),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: () => newGame(G.k) }, 'joc nou'),
        h('button', { class: 'btn', onclick: statsDialog }, 'statistici')));
    o.hidden = false;
  }
  function newGame(k, o, same) {
    stopCascade();
    if (G && G.cnt && !G.won) stOf(G.k).s = 0;   // partida abandonată rupe seria
    if (U && U.auto) { clearTimeout(U.auto.tm); U.auto = null; }
    const old = S.g[k];
    S.g[k] = same && old ? deal(k, { seed: old.seed, no: old.no, dr: old.dr, ns: old.ns }) : deal(k, Object.assign({}, S.o, o));
    S.cur = k;
    loadCur(true);
    save(true);
  }
  function loadCur(fresh) {
    syncTime();
    G = S.g[S.cur] || (S.g[S.cur] = deal(S.cur, S.o));
    if (!U) return;
    U.t0 = 0;
    stopCascade();
    U.cv.hidden = true; U.cv.width = 0;
    U.over.hidden = true;
    U.tabs.forEach((b, i) => b.classList.toggle('on', KINDS[i] === S.cur));
    U.stuck = false; U.hintI = 0;
    buildCards();
    layout(false);
    if (fresh && U.vis && U.gm) {   // împărțirea: cărțile pleacă din colțul de sus spre locurile lor
      const o = U.gm.sp[IDX[G.k].S[0] ?? 0], t = `translate3d(${o.x}px,${o.y}px,0)`;
      for (const e of U.cards) { e.style.transform = t; e._k = ''; }
      requestAnimationFrame(() => requestAnimationFrame(() => layout(true)));
    }
    if (G.won) showOver(false);
    else { const plan = autoPlan(G); if (plan) runAuto(plan); else U.stuck = !moves(G).some(m => m.pr > 0); }
    clock(); status();
  }
  function switchTo(k) {
    if (k === S.cur || (U && U.auto)) return;
    syncTime();
    S.cur = k; loadCur(); save();
  }
  function doUndo() {
    if (busy()) { if (G.won) toast('partida e câștigată — începe una nouă'); return; }
    if (!undo(G)) { toast('nimic de anulat'); return; }
    U.hintI = 0; clearHint();
    layout(true);
    U.stuck = !moves(G).some(m => m.pr > 0);
    status(); save();
  }
  function clearHint() { if (!U) return; clearTimeout(U.hlT); for (const e of U.b.querySelectorAll('.pas-hl')) e.classList.remove('pas-hl'); }
  function hint() {
    if (busy()) return;
    clearHint();
    const list = moves(G).filter(m => m.pr > 0).sort((a, b) => b.pr - a.pr);
    if (!list.length) { U.stuck = true; status(); toast('nicio mutare — anulează sau începe un joc nou'); return; }
    const m = list[U.hintI++ % list.length], els = [];
    if (m.draw) { const P = G.p[0]; els.push(P.length ? U.cards[P[P.length - 1]] : U.slots[0]); }
    else {
      for (const id of G.p[m.s].slice(m.i)) els.push(U.cards[id]);
      const D = G.p[m.d];
      els.push(D.length ? U.cards[D[D.length - 1]] : U.slots[m.d]);
    }
    for (const e of els) if (e) e.classList.add('pas-hl');
    U.hlT = setTimeout(clearHint, 2000);
  }
  function shake(els) { for (const e of els) e?.animate?.([{ translate: '0 0' }, { translate: '-5px 0' }, { translate: '5px 0' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 260 }); }
  function doDraw() {
    if (busy()) return;
    if (G.k === 'spider' && G.p[0].length && !canDeal(G)) { toast('umple întâi coloanele goale'); shake([U.cards[G.p[0][G.p[0].length - 1]]]); return; }
    if (draw(G)) after();
  }
  // cea mai bună mutare pentru cartea atinsă: fundație întâi, apoi coloană (cele utile întâi), apoi celulă liberă
  function bestMove(p, i) {
    const K = PK[G.k], cand = [];
    for (let d = 0; d < K.length; d++) {
      if (!canMove(G, p, i, d)) continue;
      const t = K[d], D = G.p[d];
      if (t === 'T' && !D.length && i === 0 && K[p] === 'T') continue;   // o coloană întreagă într-o coloană goală: inutil
      const sc = t === 'F' ? 1000 : t === 'T' ? (D.length ? 500 : 200) + rate(G, p, i, d) - Math.abs(d - p) * 0.1 : 100;
      cand.push([sc, d]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    return cand.length ? cand[0][1] : -1;
  }
  function tap(p, i, id) {
    if (busy()) return;
    const t = PK[G.k][p], now = performance.now();
    if (t === 'S') { doDraw(); return; }
    if (i < 0) return;
    const last = U.lastTap; U.lastTap = { id, t: now };
    if (last && last.id === id && now - last.t < 420) {   // dublă atingere: la fundație
      if (i === G.p[p].length - 1) for (const f of IDX[G.k].F) if (canMove(G, p, i, f)) { move(G, p, i, f); after(); return; }
      return;
    }
    if (!seqOk(G, p, i)) { shake(G.p[p].slice(i).map(x => U.cards[x])); return; }
    const d = bestMove(p, i);
    if (d < 0) { shake(G.p[p].slice(i).map(x => U.cards[x])); return; }
    move(G, p, i, d); after();
  }
  function bindBoard() {
    const B = U.b;
    let D = null;
    B.addEventListener('pointerdown', e => {
      if (D || e.button > 0 || busy()) return;
      const ce = e.target.closest('.pas-c'), sl = e.target.closest('.pas-slot');
      let p = -1, i = -1, id = -1;
      if (ce) { id = +ce.dataset.i; p = U.where[id]; i = G.p[p].indexOf(id); }
      else if (sl) p = +sl.dataset.p;
      else return;
      D = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, p, i, id, on: false, dead: false, edge: e.clientX < 16 || e.clientX > innerWidth - 16 };
      try { B.setPointerCapture(e.pointerId); } catch { /* nimic */ }
    });
    B.addEventListener('pointermove', e => {
      if (!D || e.pointerId !== D.pid || D.dead) return;
      const dx = e.clientX - D.x0, dy = e.clientY - D.y0;
      if (!D.on) {
        if (dx * dx + dy * dy < 64) return;
        if (D.edge || D.i < 0 || !seqOk(G, D.p, D.i)) { D.dead = true; return; }
        D.on = true; clearHint();
        D.ids = G.p[D.p].slice(D.i);
        D.els = D.ids.map(x => U.cards[x]);
        D.base = D.ids.map(x => U.pos[x]);
        D.els.forEach((el, k) => { el.classList.add('pas-dg'); el.style.zIndex = 1000 + k; el._z = 1000 + k; });
      }
      for (let k = 0; k < D.els.length; k++) D.els[k].style.transform = `translate3d(${D.base[k][0] + dx}px,${D.base[k][1] + dy}px,0)`;
      D.dx = dx; D.dy = dy;
    });
    const end = (e, cancel) => {
      if (!D || e.pointerId !== D.pid) return;
      const d = D; D = null;
      if (d.on) {
        for (const el of d.els) { el.classList.remove('pas-dg'); el._k = ''; }
        let best = -1, bestA = 0;
        if (!cancel) {
          const { cw, ch } = U.gm, x = d.base[0][0] + d.dx, y = d.base[0][1] + d.dy;
          for (let q = 0; q < PK[G.k].length; q++) {
            const r = U.rects[q];
            if (!r || q === d.p || !canMove(G, d.p, d.i, q)) continue;
            const a = Math.max(0, Math.min(x + cw, r.x + r.w) - Math.max(x, r.x)) * Math.max(0, Math.min(y + ch, r.y + r.h) - Math.max(y, r.y));
            if (a > bestA) { bestA = a; best = q; }
          }
        }
        if (best >= 0) { move(G, d.p, d.i, best); after(); }
        else layout(true);
        return;
      }
      if (!cancel && !d.dead) tap(d.p, d.i, d.id);
    };
    B.addEventListener('pointerup', e => end(e, false));
    B.addEventListener('pointercancel', e => end(e, true));
  }

  // ======================= VICTORIE (canvas, se oprește la ieșire) =======================
  function stopCascade() { if (U && U.raf) { cancelAnimationFrame(U.raf); U.raf = 0; } }
  function cascade() {
    stopCascade();
    const { bw, bh, cw, ch, sp, fs } = U.gm, cv = U.cv, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = bw * dpr; cv.height = bh * dpr; cv.hidden = false;
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, bw, bh);
    const q = [];
    for (let r = 12; r >= 0; r--) for (const f of IDX[G.k].F) for (const id of G.p[f]) if (rank(id) === r) q.push({ id, x: sp[f].x, y: sp[f].y });
    let act = [], qi = 0, fr = 0;
    const t0 = performance.now();
    const drawC = a => {
      x.fillStyle = '#fbfaf6'; x.fillRect(a.x, a.y, cw, ch);
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1; x.strokeRect(a.x + .5, a.y + .5, cw - 1, ch - 1);
      const s = suit(G, a.id);
      x.fillStyle = isRed(s) ? '#c4122f' : '#1b1b1b';
      x.font = `700 ${fs}px sans-serif`; x.textBaseline = 'top'; x.fillText(RN[rank(a.id)] + SG[s][0], a.x + 2, a.y + 2);
      x.font = `${Math.round(cw * .5)}px sans-serif`; x.textBaseline = 'alphabetic'; x.fillText(SG[s][0], a.x + cw * .3, a.y + ch * .88);
    };
    const step = () => {
      U.raf = 0;
      if (!U.vis) return;
      if (fr++ % 6 === 0 && qi < q.length) { const c = q[qi++]; act.push({ id: c.id, x: c.x, y: c.y, vx: (1.6 + Math.random() * 3.6) * (Math.random() < .5 ? -1 : 1), vy: -1 - Math.random() * 5 }); }
      for (const a of act) {
        a.vy += .5; a.x += a.vx; a.y += a.vy;
        if (a.y + ch > bh) { a.y = bh - ch; a.vy *= -.72; }
        drawC(a);
      }
      act = act.filter(a => a.x > -cw && a.x < bw);
      if ((qi < q.length || act.length) && performance.now() - t0 < 12000) U.raf = requestAnimationFrame(step);
    };
    U.raf = requestAnimationFrame(step);
  }

  // ======================= DIALOGURI =======================
  function seg(items, cur, set) {
    const w = h('div', { class: 'pas-seg' });
    const drawS = () => { w.textContent = ''; for (const [v, t] of items) w.append(h('button', { class: v === cur() ? 'on' : '', onclick: () => { set(v); drawS(); } }, t)); };
    drawS(); return w;
  }
  function newDialog() {
    if (U && U.auto) return;
    const k = S.cur, o = Object.assign({}, S.o);
    const going = G.cnt && !G.won;
    let no = String(1 + Math.floor(Math.random() * 1000000));
    dialog((box, close) => {
      const body = h('div', { class: 'pas-dlg' });
      if (k === 'klondike') body.append(h('label', {}, 'din pachet se trag'), seg([[1, 'câte o carte'], [3, 'câte 3 cărți']], () => o.dr, v => { o.dr = v; }));
      if (k === 'spider') body.append(h('label', {}, 'culori'), seg([[1, '1 culoare'], [2, '2 culori'], [4, '4 culori']], () => o.ns, v => { o.ns = v; }));
      if (k === 'freecell') {
        const inp = h('input', { class: 'field', type: 'number', inputmode: 'numeric', min: 1, value: no, oninput: e => { no = e.target.value; } });
        body.append(h('label', {}, 'numărul jocului (același număr = aceeași împărțire)'), inp);
      }
      if (going) body.append(h('p', { class: 'pas-note' }, 'Partida în curs se va număra ca pierdută (seria se rupe).'));
      box.append(h('h3', {}, 'joc nou · ' + KN[k]), body,
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => { close(); S.o.dr = o.dr; S.o.ns = o.ns; newGame(k, { no: +no || 0 }); } }, 'începe'),
          h('button', { class: 'btn', onclick: () => { close(); newGame(k, null, true); } }, 'aceeași împărțire')));
    });
  }
  function statsDialog() {
    dialog((box, close) => {
      const tbl = () => {
        const A = KINDS.map(stOf);
        const row = (t, f) => h('tr', {}, h('td', {}, t), ...A.map(s => h('td', {}, f(s))));
        return h('table', { class: 'pas-tbl' },
          h('tr', {}, h('th', {}, ''), ...KINDS.map(k => h('th', {}, KN[k]))),
          row('jucate', s => String(s.p)),
          row('câștigate', s => s.p ? `${s.w} · ${Math.round(s.w / s.p * 100)}%` : String(s.w)),
          row('cel mai bun timp', s => s.b ? fmt(s.b) : '—'),
          row('seria curentă', s => String(s.s)),
          row('cea mai lungă serie', s => String(s.m)));
      };
      const w = h('div', {}, tbl());
      box.append(h('h3', {}, 'statistici'), w,
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: async () => {
            if (!await confirmBox('ștergi statisticile?', 'Se pun pe zero pentru toate cele trei jocuri.', 'șterge')) return;
            prefs.pasiente_st = {}; savePrefs(); w.textContent = ''; w.append(tbl());
          } }, 'pune pe zero'),
          h('button', { class: 'btn acc', onclick: () => close() }, 'gata')));
    });
  }

  // ======================= PLACA VIE =======================
  function drawMini(cv, w, hh, g, acc) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.width = w + 'px'; cv.style.height = hh + 'px';
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = COLS[g.k], gap = Math.max(1, Math.round(w / 80)), cw = (w - (cols - 1) * gap) / cols, ch = Math.min(cw * 1.4, hh / 3.5);
    const card = (id, cx, cy, up) => {
      x.fillStyle = up ? '#fbfaf6' : acc; x.fillRect(cx, cy, cw, ch);
      x.strokeStyle = up ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.55)'; x.lineWidth = 1; x.strokeRect(cx + .5, cy + .5, cw - 1, ch - 1);
      if (up && id >= 0 && cw >= 11) {
        const s = suit(g, id); x.fillStyle = isRed(s) ? '#c4122f' : '#1b1b1b';
        x.font = `700 ${Math.max(7, Math.round(cw * .42))}px sans-serif`; x.textBaseline = 'top';
        x.fillText(RN[rank(id)], cx + 1.5, cy + 1.5);
      }
    };
    const slot = (cx, cy) => { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.strokeRect(cx + .5, cy + .5, cw - 1, ch - 1); };
    const X = c => c * (cw + gap), K = PK[g.k];
    const topCol = { klondike: { S: [0], W: [1], F: [3, 4, 5, 6] }, freecell: { C: [0, 1, 2, 3], F: [4, 5, 6, 7] }, spider: { S: [cols - 1], F: [0, 1, 2, 3, 4, 5, 6, 7] } }[g.k];
    for (const t of 'SWFC') IDX[g.k][t].forEach((p, j) => {
      const c = topCol[t][j], P = g.p[p];
      if (c == null || c >= cols) return;
      if (g.k === 'spider' && t === 'F' && !P.length) return;
      if (!P.length) { slot(X(c), 0); return; }
      card(t === 'F' && g.k === 'spider' ? P[0] : P[P.length - 1], X(c), 0, t !== 'S');
    });
    const ty = ch + Math.max(2, ch * .12), avail = hh - ty;
    let mx = 0;
    for (const p of IDX[g.k].T) { const n = g.p[p].length, nd = Math.min(g.d[p], n); mx = Math.max(mx, nd * .12 * ch + Math.max(0, n - nd - 1) * .3 * ch); }
    const k = mx > 0 ? Math.min(2.2, (avail - ch) / mx) : 1;
    IDX[g.k].T.forEach((p, j) => {
      const P = g.p[p], n = P.length, nd = Math.min(g.d[p], n);
      if (!n) { slot(X(j), ty); return; }
      const fd = ch * .12 * k, fu = ch * .3 * k;
      let y = ty;
      for (let i = 0; i < n; i++) { card(P[i], X(j), y, i >= nd); y += i < nd ? fd : fu; }
    });
    void K;
  }
  function liveTile(L) {
    if (loadS() && U) { loadCur(); }
    const g = G, s = stOf(g.k), A = KINDS.map(stOf), tw = A.reduce((a, b) => a + b.w, 0), tp = A.reduce((a, b) => a + b.p, 0);
    const badge = L.tile.querySelector('.badge');
    if (badge) badge.textContent = '';
    const going = g.cnt && !g.won;
    const line1 = going ? `${KN[g.k]} · ${fmt(g.t)} · ${g.mv} mutări` : g.won ? `${KN[g.k]} · câștigat în ${fmt(g.t)}` : `${KN[g.k]} · partidă nouă`;
    if (L.size === 's') {
      L.hasBack = false;
      const k = 's' + tw + '/' + tp;
      if (L._k === k) return;
      L._k = k;
      L.front.innerHTML = '';
      L.front.append(h('div', { class: 'pas-ts' }, h('span', { html: ic('pasiente', 'ic') }), tp ? h('div', { class: 'small' }, `${tw}/${tp}`) : ''));
      return;
    }
    const H = Math.round(L.tile.getBoundingClientRect().height) || 150;
    const acc = getComputedStyle(L.tile).getPropertyValue('--accent').trim() || '#2d6a4f';
    const k = L.size + H + g.k + g.mv + g.won + JSON.stringify(A) + acc + Math.round(g.t / 60000);
    if (L._k === k) return;
    L._k = k;
    const cv = h('canvas', {});
    const backRows = h('div', { class: 'g3' }, ...KINDS.flatMap((kk, i) => [h('span', {}, KN[kk]), h('span', {}, `${A[i].w}/${A[i].p}` + (A[i].b ? ` · ${fmt(A[i].b)}` : ''))]));
    L.hasBack = true;
    if (L.size === 'm') {
      drawMini(cv, H - 12, H - 36, g, acc);
      L.front.innerHTML = ''; L.front.append(h('div', { class: 'pas-tm' }, cv));
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'pas-bk' }, h('div', { class: 'mid' }, `${tw}/${tp}`), h('div', { class: 'small' }, 'câștigate / jucate'), backRows));
    } else {
      drawMini(cv, Math.round(H * 1.3), H - 12, g, acc);
      L.front.innerHTML = '';
      L.front.append(h('div', { class: 'pas-tw' }, cv, h('div', { class: 'tx' },
        h('div', { class: 'mid' }, going ? 'partidă în curs' : `${s.w} câștigate`),
        h('div', { class: 'small' }, line1),
        h('div', { class: 'small' }, `${s.w} din ${s.p} câștigate · seria ${s.s}`),
        h('div', { class: 'small' }, s.b ? `record ${fmt(s.b)}` : 'încă fără record'))));
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'pas-bk' }, h('div', { class: 'mid' }, `${tw} victorii din ${tp}`), backRows));
    }
  }

  // ======================= APLICAȚIA =======================
  register({
    id: 'pasiente', name: 'Pasiențe', icon: 'pasiente', color: '#2d6a4f',
    core,
    build(el, st) {
      loadS();
      U = st;
      Object.assign(st, { vis: false, t0: 0, tick: 0, auto: null, raf: 0, hintI: 0, stuck: false, gk: '' });
      st.sT = h('span', {}); st.sF = h('span', { class: 'acc' }); st.sI = h('span', {});
      st.tabs = KINDS.map(k => h('button', { onclick: () => switchTo(k) }, KN[k]));
      st.sl = h('div', {}); st.cs = h('div', {});
      st.cv = h('canvas', { class: 'pas-cv', hidden: '' });
      st.over = h('div', { class: 'pas-over', hidden: '' });
      st.b = h('div', { class: 'pas-b' }, st.sl, st.cs, st.cv, st.over);
      el.append(
        h('div', { class: 'pas-top' }, h('div', { class: 'app-name' }, 'PASIENȚE'), h('div', { class: 'pas-st' }, st.sF, st.sT, st.sI)),
        h('div', { class: 'pas-tabs' }, ...st.tabs),
        st.b,
        appbar([
          { icon: 'pas_undo', label: 'anulează', run: doUndo },
          { icon: 'pas_hint', label: 'indiciu', run: hint },
          { icon: 'plus', label: 'joc nou', run: newDialog },
          { icon: 'pas_stat', label: 'statistici', run: statsDialog },
        ]));
      bindBoard();
      st.ro = new ResizeObserver(() => { if (st.vis && st.cards) layout(false); });
      st.ro.observe(st.b);
      document.addEventListener('keydown', e => {
        if (!U || !U.vis || document.querySelector('.dialog') || e.target.closest?.('input, textarea')) return;
        const k = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); doUndo(); return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (k === 'u' || k === 'backspace') doUndo();
        else if (k === 'h') hint();
        else if (k === 'n') newDialog();
        else if (k === ' ' || k === 'd') { e.preventDefault(); doDraw(); }
        else if (k === '1' || k === '2' || k === '3') switchTo(KINDS[+k - 1]);
      });
      loadCur();
    },
    show(el, st) {
      st.vis = true;
      if (loadS() || !st.cards) loadCur(); else { st.gk = ''; layout(false); }
      if (G.won && st.over.hidden) showOver(false);
      clock(); status();
    },
    hide(el, st) {
      if (st.auto) finishAuto();
      syncTime(); st.vis = false; clock();
      stopCascade(); clearHint();
      if (saveT) save(true);
    },
    kill(st) {
      if (st.auto) finishAuto();
      syncTime(); st.vis = false; clock(); stopCascade();
      st.ro?.disconnect();
      save(true);
      U = null;
    },
    live: liveTile,
  });
})();
