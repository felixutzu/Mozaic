// Joacă cu prietenii: șah, X și 0, țintar și patru în linie, în timp real prin mzLive (două telefoane).
// Gazda (cel care invită) ține starea autoritară și o retrimite la fiecare „join”; mutările se validează la ambii.
// Istoricul pe prieten: /.mozaic/impreuna.json. Meciul în curs (pentru reluare și widget): localStorage.
(() => {
const ID = 'impreuna';
P.users = P.users || P.game;
const live = () => window.mzLive;
const uid = () => (live() && live().me && live().me()) || (window.ME && ME.user) || 'eu';
const myName = () => (window.ME && (ME.name || ME.user)) || 'Eu';
const SAVE = () => 'mz-imp-' + uid();
const HIST = '/.mozaic/impreuna.json';

const GAMES = {
  sah: { name: 'Șah', inv: 'te provoacă la șah', sides: ['albe', 'negre'], ic: '♞', at: 'la șah' },
  xo: { name: 'X și 0', inv: 'te provoacă la X și 0', sides: ['X', '0'], ic: 'X0', at: 'la X și 0' },
  tintar: { name: 'Țintar', inv: 'te provoacă la țintar', sides: ['albe', 'negre'], ic: '◎', at: 'la țintar' },
  c4: { name: 'Patru în linie', inv: 'te provoacă la patru în linie', sides: ['roșu', 'galben'], ic: '●●', at: 'la patru în linie' },
};

document.head.append(h('style', {}, `
.jo-wrap{max-width:720px;margin:0 auto;width:100%}
.jo-sec{font-size:15px;color:var(--sub);text-transform:lowercase;margin:18px 0 6px;letter-spacing:.5px}
.jo-avw{position:relative;flex:none}
.jo-dot{position:absolute;right:-3px;bottom:-3px;width:14px;height:14px;border-radius:50%;background:#555;border:2px solid var(--bg)}
.jo-dot.on{background:#3bd15a}
.jo-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.jo-card{min-height:92px;padding:10px 12px;background:var(--panel);text-align:left;display:flex;flex-direction:column;justify-content:space-between;transition:transform .12s}
.jo-card:active{transform:scale(.97)}
.jo-card b{font-size:34px;font-weight:300;color:var(--accent);line-height:1}
.jo-card span{font-size:17px}
.jo-resume{display:flex;align-items:center;gap:12px;background:var(--accent);color:#fff;padding:12px 14px;margin:6px 0;min-height:56px;width:100%;text-align:left}
.jo-resume b{font-weight:400;font-size:19px;display:block}
.jo-resume span{font-size:14px;opacity:.85}
.jo-g{display:flex;flex-direction:column;align-items:center;flex:1;overflow-y:auto;overflow-x:hidden;padding:30px 0 18px;--bs:max(240px,min(94vw,calc(100vh - 400px),760px))}
.jo-in{width:var(--bs)}
.jo-top{display:flex;align-items:center;gap:8px;min-height:50px;width:var(--bs)}
.jo-top .jo-t{flex:1;min-width:0;font-size:22px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jo-top .jo-t small{color:var(--sub);font-size:15px}
.jo-ib{width:44px;height:44px;display:grid;place-items:center;flex:none;font-size:26px;color:var(--fg)}
.jo-ib:active{color:var(--accent)}
.jo-ib svg{width:24px;height:24px}
.jo-strip{display:flex;align-items:center;gap:8px;width:var(--bs);min-height:46px;position:relative;border-bottom:3px solid transparent;padding:2px 0}
.jo-strip.turn{border-bottom-color:var(--accent)}
.jo-mk{width:22px;height:22px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:600}
.jo-nm{font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46%}
.jo-nm i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#555;margin-left:6px}
.jo-nm i.on{background:#3bd15a}
.jo-sc{font-size:20px;font-weight:200;color:var(--accent);min-width:18px}
.jo-cap{flex:1;min-width:0;font-size:16px;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:clip;opacity:.85;letter-spacing:-1px}
.jo-cap b{font-weight:400;font-size:13px;color:var(--sub);margin-left:4px;letter-spacing:0}
.jo-sp{flex:1}
.jo-clk{font-size:24px;font-weight:200;font-variant-numeric:tabular-nums;min-width:68px;text-align:right}
.jo-clk.low{color:#ff5a5a}
.jo-bub{position:absolute;right:0;top:-34px;font-size:32px;line-height:1;animation:jo-bub 2.6s ease-out forwards;pointer-events:none;z-index:4}
@keyframes jo-bub{0%{transform:translateY(8px) scale(.6);opacity:0}12%{transform:translateY(0) scale(1);opacity:1}80%{opacity:1}100%{transform:translateY(-14px);opacity:0}}
.jo-bw{position:relative;width:var(--bs);height:var(--bs);margin:4px 0;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.jo-status{min-height:38px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;width:var(--bs);margin-top:2px}
.jo-status b{font-weight:300;font-size:22px}
.jo-status b.me{color:var(--accent)}
.jo-status span{font-size:14px;color:var(--sub)}
.jo-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;width:var(--bs);margin:6px 0}
.jo-b{min-height:44px;padding:0 16px;background:var(--panel);font-size:17px;flex:1 1 auto;min-width:92px;transition:transform .12s}
.jo-b:active{transform:scale(.96)}
.jo-b.acc{background:var(--accent);color:#fff}
.jo-b.dng{color:#ff7a7a}
.jo-chat{display:flex;justify-content:space-between;width:var(--bs);gap:2px}
.jo-chat button{width:44px;height:44px;font-size:26px;flex:1 1 44px;max-width:64px}
.jo-chat button:active{transform:scale(.85)}
/* șah */
.jo-ch{display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);width:100%;height:100%}
.jo-sq{position:relative;display:grid;place-items:center;font-size:calc(var(--bs) * .098);line-height:1;overflow:hidden;cursor:pointer}
.jo-sq.l{background:var(--accent) linear-gradient(rgba(255,255,255,.78),rgba(255,255,255,.78))}
.jo-sq.d{background:var(--accent) linear-gradient(rgba(0,0,0,.18),rgba(0,0,0,.18))}
.jo-sq.lm{box-shadow:inset 0 0 0 100px rgba(255,214,0,.42)}
.jo-sq.chk{box-shadow:inset 0 0 0 100px rgba(255,40,40,.55)}
.jo-sq.sel{box-shadow:inset 0 0 0 100px rgba(60,220,90,.55)}
.jo-sq.tg::after{content:'';position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(0,0,0,.38)}
.jo-sq.tg.cp::after{width:86%;height:86%;background:none;border:4px solid rgba(0,0,0,.4)}
.jo-sq::before{position:absolute;left:3px;top:1px;font-size:11px;color:rgba(0,0,0,.55);line-height:1}
.jo-sq[data-rk]::before{content:attr(data-rk)}
.jo-sq[data-fl]::before{content:attr(data-fl);left:auto;right:3px;top:auto;bottom:1px}
.jo-sq[data-rk][data-fl]::before{content:attr(data-rk)}
.jo-pc{position:relative;z-index:1;font-family:"Noto Sans Symbols 2","Segoe UI Symbol","DejaVu Sans",serif}
.jo-pc.w{color:#fff;text-shadow:0 0 2px #000,0 0 2px #000,0 0 3px #000,0 1px 1px #000}
.jo-pc.k{color:#141414;text-shadow:0 0 2px rgba(255,255,255,.75),0 0 1px rgba(255,255,255,.9)}
.jo-promo{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);display:flex;justify-content:center;gap:6px;background:rgba(0,0,0,.88);padding:12px 6px;z-index:5}
.jo-promo button{width:max(56px,calc(var(--bs) * .17));height:max(56px,calc(var(--bs) * .17));background:var(--panel);font-size:calc(var(--bs) * .11)}
.jo-promo button:active{background:var(--accent)}
.jo-promo p{position:absolute;top:-1.6em;left:0;right:0;text-align:center;font-size:14px;color:#fff}
/* X și 0 */
.jo-xo{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:4px;width:100%;height:100%;background:var(--accent)}
.jo-xc{background:var(--bg);display:grid;place-items:center;font-size:calc(var(--bs) * .24);font-weight:200;line-height:1;transition:background .15s}
.jo-xc.x{color:var(--accent)}
.jo-xc.o{color:#fff}
.jo-xc.lm{background:#1c1c1c}
.jo-xc.win{background:var(--accent);color:#fff}
.jo-xc b{font-weight:200;animation:jo-pop .22s ease-out}
@keyframes jo-pop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
/* țintar */
.jo-tm{position:relative;width:100%;height:100%;background:#1a1a1a}
.jo-tm svg.ln{position:absolute;left:7%;top:7%;width:86%;height:86%;overflow:visible}
.jo-tp{position:absolute;width:13%;height:13%;margin:-6.5% 0 0 -6.5%;display:grid;place-items:center}
.jo-tp::before{content:'';width:34%;height:34%;border-radius:50%;background:rgba(255,255,255,.28)}
.jo-tp.tg::before{width:50%;height:50%;background:var(--accent);opacity:.85}
.jo-tp i{position:absolute;width:76%;height:76%;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.jo-tp i.a{background:#f4efe6}
.jo-tp i.b{background:#2b2b2b;box-shadow:0 0 0 2px #888}
.jo-tp.sel i{box-shadow:0 0 0 4px var(--accent)}
.jo-tp.lm i{box-shadow:0 0 0 3px #ffd600}
.jo-tp.rm i{box-shadow:0 0 0 4px #ff4040}
.jo-tp.rm::after{content:'';position:absolute;width:76%;height:76%;border-radius:50%;border:3px dashed #ff4040;animation:jo-pul .8s ease-in-out infinite alternate}
@keyframes jo-pul{from{opacity:.4}to{opacity:1}}
.jo-tmh{display:flex;gap:10px;align-items:center;font-size:14px;color:var(--sub)}
/* patru în linie */
.jo-c4{display:grid;grid-template-columns:repeat(7,1fr);width:100%;height:100%;background:var(--accent);padding:1.5%;gap:0;box-sizing:border-box}
.jo-cl{display:flex;flex-direction:column;cursor:pointer;min-width:0;height:100%}
.jo-cl:active{background:rgba(255,255,255,.15)}
.jo-hl{position:relative;flex:1 1 0;min-height:0}
.jo-hl i{position:absolute;left:7%;right:7%;top:7%;bottom:7%;border-radius:50%;background:#0c0c0c;box-shadow:inset 0 2px 5px rgba(0,0,0,.7)}
.jo-hl i.p1{background:#e0432f;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)}
.jo-hl i.p2{background:#ffd23a;box-shadow:inset 0 -3px 0 rgba(0,0,0,.2)}
.jo-hl i.win{box-shadow:0 0 0 3px #fff,inset 0 -3px 0 rgba(0,0,0,.25)}
.jo-over{position:absolute;inset:0;pointer-events:none}
.jo-conn{padding:40px 10px;text-align:center;color:var(--sub);font-size:18px}
.tile .jo-w{position:absolute;inset:0;padding:10px 12px;display:flex;flex-direction:column;justify-content:flex-start}
.tile .jo-w .mid{font-size:18px;line-height:1.15;margin-top:4px;padding-right:2px}
.tile .jo-wb{position:absolute;right:8px;bottom:8px;height:38px;min-width:38px;padding:0 14px;background:rgba(255,255,255,.2);color:#fff;font-size:15px;display:grid;place-items:center;transition:transform .12s}
.tile .jo-wb:active{transform:scale(.9)}
`));

// ================================================================== motoare de joc (stare JSON, mutări validate)
// ---------- șah
const hashOf = d => { const s = d.b.map(x => x || '.').join('') + d.t + d.c + d.ep; let k = 5381; for (let i = 0; i < s.length; i++) k = ((k << 5) + k + s.charCodeAt(i)) | 0; return k; };
const isW = p => p === p.toUpperCase();
const N8 = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const K8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, W = by === 0;
  const pr = W ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) for (const dc of [-1, 1]) { const cc = c + dc; if (cc >= 0 && cc < 8 && b[pr * 8 + cc] === (W ? 'P' : 'p')) return true; }
  for (const [dr, dc] of N8) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === (W ? 'N' : 'n')) return true; }
  for (const [dr, dc] of K8) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === (W ? 'K' : 'k')) return true; }
  for (const [dr, dc] of K8) {
    const diag = dr !== 0 && dc !== 0; let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const x = b[rr * 8 + cc];
      if (x) { const u = x.toUpperCase(); if ((x === u) === W && (u === 'Q' || (diag ? u === 'B' : u === 'R'))) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}
const inCheck = (b, side) => attacked(b, b.indexOf(side === 0 ? 'K' : 'k'), 1 - side);
function gen(d) {
  const b = d.b, t = d.t, out = [], W = t === 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || isW(p) !== W) continue;
    const u = p.toUpperCase(), r = i >> 3, c = i & 7;
    if (u === 'P') {
      const dir = W ? -1 : 1, sr = W ? 6 : 1, pr = W ? 0 : 7, r1 = r + dir;
      if (r1 < 0 || r1 > 7) continue;
      const add = to => { if ((to >> 3) === pr) for (const q of 'QRBN') out.push({ f: i, t: to, p: q }); else out.push({ f: i, t: to }); };
      if (!b[r1 * 8 + c]) { add(r1 * 8 + c); if (r === sr && !b[(r + 2 * dir) * 8 + c]) out.push({ f: i, t: (r + 2 * dir) * 8 + c }); }
      for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const to = r1 * 8 + cc, x = b[to]; if ((x && isW(x) !== W) || to === d.ep) add(to); }
    } else if (u === 'N' || u === 'K') {
      for (const [dr, dc] of (u === 'N' ? N8 : K8)) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const to = rr * 8 + cc, x = b[to]; if (!x || isW(x) !== W) out.push({ f: i, t: to }); }
      if (u === 'K' && i === (W ? 60 : 4)) {
        const kk = W ? 'K' : 'k', qq = W ? 'Q' : 'q', R = W ? 'R' : 'r';
        if (d.c.includes(kk) && !b[i + 1] && !b[i + 2] && b[i + 3] === R && !attacked(b, i, 1 - t) && !attacked(b, i + 1, 1 - t)) out.push({ f: i, t: i + 2 });
        if (d.c.includes(qq) && !b[i - 1] && !b[i - 2] && !b[i - 3] && b[i - 4] === R && !attacked(b, i, 1 - t) && !attacked(b, i - 1, 1 - t)) out.push({ f: i, t: i - 2 });
      }
    } else {
      for (let k = 0; k < 8; k++) {
        const [dr, dc] = K8[k], diag = dr !== 0 && dc !== 0;
        if (u === 'B' && !diag) continue; if (u === 'R' && diag) continue;
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const to = rr * 8 + cc, x = b[to]; if (!x) out.push({ f: i, t: to }); else { if (isW(x) !== W) out.push({ f: i, t: to }); break; } rr += dr; cc += dc; }
      }
    }
  }
  return out;
}
function applyM(d, m, fast) {
  const b = d.b.slice(), p = b[m.f], t = d.t, u = p.toUpperCase();
  let cap = b[m.t], ep = -1;
  if (u === 'P' && m.t === d.ep && !cap) { const cs = m.t + (t === 0 ? 8 : -8); cap = b[cs]; b[cs] = ''; }
  b[m.t] = m.p ? (t === 0 ? m.p : m.p.toLowerCase()) : p; b[m.f] = '';
  if (u === 'K' && Math.abs((m.t & 7) - (m.f & 7)) === 2) { if (m.t > m.f) { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = ''; } else { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = ''; } }
  if (u === 'P' && Math.abs(m.t - m.f) === 16) ep = (m.t + m.f) / 2;
  let c = d.c;
  if (u === 'K') c = c.replace(t === 0 ? /[KQ]/g : /[kq]/g, '');
  for (const [sq, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) c = c.replace(ch, '');
  const nd = { b, t: 1 - t, c, ep, hm: (u === 'P' || cap) ? 0 : d.hm + 1, fm: d.fm + (t === 1 ? 1 : 0), last: [m.f, m.t], cp: d.cp, ph: d.ph };
  if (!fast) { nd.cp = [d.cp[0].slice(), d.cp[1].slice()]; if (cap) nd.cp[t].push(cap); nd.ph = d.ph.concat(hashOf(nd)); }
  return nd;
}
const legal = d => gen(d).filter(m => !inCheck(applyM(d, m, true).b, d.t));
const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
function evalB(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const u = p.toUpperCase(), w = p === u, r = i >> 3, c = i & 7, cen = (3.5 - Math.abs(c - 3.5)) + (3.5 - Math.abs(r - 3.5));
    let v = VAL[u];
    if (u === 'N' || u === 'B') v += cen * 5; else if (u === 'P') v += (w ? 6 - r : r - 1) * 6 + cen * 2; else if (u === 'Q') v += cen;
    s += w ? v : -v;
  }
  return s;
}
function nega(d, depth, a, bt) {
  const sg = d.t === 0 ? 1 : -1;
  if (depth === 0) return sg * evalB(d.b);
  const mv = gen(d); if (!mv.length) return 0;
  const sc = m => { const x = d.b[m.t]; return x ? VAL[x.toUpperCase()] * 10 - VAL[d.b[m.f].toUpperCase()] : 0; };
  mv.sort((x, y) => sc(y) - sc(x));
  let best = -1e9;
  for (const m of mv) {
    const tg = d.b[m.t]; if (tg && tg.toUpperCase() === 'K') return 20000 + depth;
    const v = -nega(applyM(d, m, true), depth - 1, -bt, -a);
    if (v > best) best = v; if (best > a) a = best; if (a >= bt) break;
  }
  return best;
}
function cpuPick(d, depth) {
  const L = legal(d); if (!L.length) return null;
  let best = null, bv = -1e9;
  for (const m of L) {
    const nd = applyM(d, m, true);
    let v = -nega(nd, depth - 1, -1e9, 1e9);
    if (inCheck(nd.b, nd.t) && !legal(nd).length) v = 30000;
    v += Math.random() * (depth === 1 ? 60 : 6);
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}
const CH = {
  init() {
    const b = Array(64).fill(''), back = 'rnbqkbnr';
    for (let c = 0; c < 8; c++) { b[c] = back[c]; b[8 + c] = 'p'; b[48 + c] = 'P'; b[56 + c] = back[c].toUpperCase(); }
    const d = { b, t: 0, c: 'KQkq', ep: -1, hm: 0, fm: 1, cp: [[], []], last: null, ph: [] };
    d.ph = [hashOf(d)]; return d;
  },
  mv(d, m) {
    const L = legal(d).find(x => x.f === m.f && x.t === m.t && (x.p || '') === (m.p || ''));
    return L ? applyM(d, L) : null;
  },
  res(d) {
    const L = legal(d);
    if (!L.length) return inCheck(d.b, d.t) ? { w: 1 - d.t, why: 'șah-mat' } : { w: -1, why: 'pat' };
    if (d.hm >= 100) return { w: -1, why: 'regula celor 50 de mutări' };
    const last = d.ph[d.ph.length - 1]; if (d.ph.filter(x => x === last).length >= 3) return { w: -1, why: 'aceeași poziție de 3 ori' };
    const ps = d.b.filter(x => x && x.toUpperCase() !== 'K');
    if (!ps.length || (ps.length === 1 && 'NBnb'.includes(ps[0]))) return { w: -1, why: 'material insuficient' };
    return null;
  },
};
const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const glyph = p => GLYPH[p.toUpperCase()] + '︎';

// ---------- X și 0
const XL = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const XO = {
  init: () => ({ b: Array(9).fill(0), t: 0, last: -1, wl: null }),
  mv(d, m) {
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 8 || d.b[m.i]) return null;
    const b = d.b.slice(); b[m.i] = d.t + 1;
    const nd = { b, t: 1 - d.t, last: m.i, wl: null };
    for (const l of XL) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) nd.wl = l;
    return nd;
  },
  res(d) { if (d.wl) return { w: d.b[d.wl[0]] - 1, why: 'trei la rând' }; if (d.b.every(x => x)) return { w: -1, why: 'tabla e plină' }; return null; },
};

// ---------- patru în linie
const C4 = {
  init: () => ({ b: Array(42).fill(0), t: 0, last: -1, wl: null }),
  mv(d, m) {
    const c = m.c; if (!Number.isInteger(c) || c < 0 || c > 6) return null;
    let r = 5; while (r >= 0 && d.b[r * 7 + c]) r--; if (r < 0) return null;
    const b = d.b.slice(), v = d.t + 1; b[r * 7 + c] = v;
    const nd = { b, t: 1 - d.t, last: r * 7 + c, wl: null };
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = [r * 7 + c];
      for (const sg of [1, -1]) { let rr = r + dr * sg, cc = c + dc * sg; while (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 && b[rr * 7 + cc] === v) { cells.push(rr * 7 + cc); rr += dr * sg; cc += dc * sg; } }
      if (cells.length >= 4) { nd.wl = cells; break; }
    }
    return nd;
  },
  res(d) { if (d.wl) return { w: d.b[d.wl[0]] - 1, why: 'patru în linie' }; if (d.b.every(x => x)) return { w: -1, why: 'tabla e plină' }; return null; },
};

// ---------- țintar (Nine Men's Morris)
const NA = [], NM = [];
for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const a = k * 8 + i; NA[a] = [k * 8 + (i + 1) % 8, k * 8 + (i + 7) % 8]; if (i % 2) { if (k > 0) NA[a].push(a - 8); if (k < 2) NA[a].push(a + 8); } }
for (let k = 0; k < 3; k++) for (const s of [0, 2, 4, 6]) NM.push([k * 8 + s, k * 8 + (s + 1) % 8, k * 8 + (s + 2) % 8]);
for (const i of [1, 3, 5, 7]) NM.push([i, 8 + i, 16 + i]);
const inMill = (b, i, v) => NM.some(l => l.includes(i) && l.every(x => b[x] === v));
const tCnt = (d, v) => d.b.filter(x => x === v).length;
function tCanMove(d, t) {
  const v = t + 1, own = tCnt(d, v), fly = own === 3;
  for (let i = 0; i < 24; i++) if (d.b[i] === v && (fly ? d.b.includes(0) : NA[i].some(j => !d.b[j]))) return true;
  return false;
}
const TM = {
  init: () => ({ b: Array(24).fill(0), t: 0, h: [9, 9], rm: false, last: null, hm: 0 }),
  mv(d, m) {
    const t = d.t, me = t + 1, op = 2 - t, b = d.b.slice(), nd = { ...d, b, h: d.h.slice() };
    if (d.rm) {
      if (m.k !== 'x' || b[m.at] !== op) return null;
      const free = b.map((x, i) => x === op && !inMill(b, i, op) ? i : -1).filter(i => i >= 0);
      if (free.length && inMill(b, m.at, op)) return null;
      b[m.at] = 0; nd.rm = false; nd.t = 1 - t; nd.hm = 0; nd.last = [-1, m.at, 1]; return nd;
    }
    let to;
    if (d.h[t] > 0) {
      if (m.k !== 'p' || !(m.to >= 0 && m.to < 24) || b[m.to]) return null;
      b[m.to] = me; nd.h[t]--; to = m.to; nd.last = [-1, to, 0];
    } else {
      if (m.k !== 'm' || !(m.f >= 0 && m.f < 24 && m.to >= 0 && m.to < 24) || b[m.f] !== me || b[m.to]) return null;
      if (tCnt(d, me) !== 3 && !NA[m.f].includes(m.to)) return null;
      b[m.f] = 0; b[m.to] = me; to = m.to; nd.last = [m.f, to, 0];
    }
    nd.hm = (d.h[0] + d.h[1] === 0) ? d.hm + 1 : 0;
    if (inMill(b, to, me) && b.some(x => x === op)) nd.rm = true; else nd.t = 1 - t;
    return nd;
  },
  res(d) {
    if (d.rm) return null;
    const t = d.t;
    if (tCnt(d, t + 1) + d.h[t] < 3) return { w: 1 - t, why: 'a rămas cu două piese' };
    if (d.h[t] === 0 && !tCanMove(d, t)) return { w: 1 - t, why: 'nu mai are mutări' };
    if (d.hm >= 60) return { w: -1, why: 'fără progres' };
    return null;
  },
};
const ENG = { sah: CH, xo: XO, c4: C4, tintar: TM };

// ================================================================== joc: stare comună
function newGame(game, pl, names, opts = {}) {
  const g = { game, pl, names, sc: {}, rd: 1, n: 0, status: 'play', res: null, opts, d: ENG[game].init(), clk: null };
  g.sc[pl[0]] = 0; g.sc[pl[1]] = 0;
  if (game === 'sah' && opts.min) g.clk = { left: [opts.min * 60000, opts.min * 60000], ts: Date.now() };
  return g;
}
const nm = (g, i) => g.names[g.pl[i]] || '?';
const fmtT = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const leftOf = (g, s) => { const c = g.clk; if (!c) return 0; return c.left[s] - (g.status === 'play' && g.d.t === s ? Date.now() - c.ts : 0); };

function loadSaved() { try { const m = JSON.parse(localStorage.getItem(SAVE())); if (m && m.g && Date.now() - m.ts < 12 * 3600e3) return m; } catch { /* nimic */ } return null; }
function persist(st) {
  if (!st.g || st.g.status === 'wait') return;
  try { localStorage.setItem(SAVE(), JSON.stringify({ room: st.room, host: st.host, mode: st.mode, opp: st.opp, cpu: st.cpuLevel, g: st.g, ts: Date.now() })); } catch { /* plin */ }
}
const clearSaved = () => { try { localStorage.removeItem(SAVE()); } catch { /* nimic */ } };

// ------------------------------------------------------------ istoric
async function loadHist(st) {
  try { const r = await fetch(fileUrl(HIST), { cache: 'no-store' }); st.hist = r.ok ? await r.json() : { h: {} }; } catch { st.hist = { h: {} }; }
  st.hist.h ||= {};
}
function record(st, w) {
  const g = st.g; if (st.mode !== 'online' || !st.opp) return;
  const key = st.room + ':' + g.rd; if (st.recd === key) return; st.recd = key;
  const mine = g.pl.indexOf(uid()); if (mine < 0) return;
  const H = st.hist ||= { h: {} };
  const e = H.h[st.opp.id] ||= { name: st.opp.name, g: {} };
  e.name = st.opp.name; e.t = Date.now();
  const x = e.g[g.game] ||= { w: 0, l: 0, d: 0 };
  const k = w < 0 ? 'd' : w === mine ? 'w' : 'l'; x[k]++; e.last = { game: g.game, r: k, t: Date.now() };
  api('/file?path=' + encodeURIComponent(HIST), { method: 'PUT', body: JSON.stringify(H) }).catch(() => {});
}
const tot = (e, k) => e ? Object.values(e.g || {}).reduce((a, x) => a + (x[k] || 0), 0) : 0;

// ================================================================== aplicația
register({
  id: ID, name: 'Joacă cu prietenii', icon: 'users', color: '#c0392b',

  build(el, st) {
    st.el = el; st.view = 'home'; st.vis = false; st.hist = { h: {} }; st.bub = null;
    st.body = h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } });
    el.append(st.body);
    loadHist(st).then(() => st.view === 'home' && render(st));
    const L = live();
    st.offs = [];
    if (L) st.offs.push(
      L.on('live', ev => onLive(st, ev)),
      L.on('hello', () => rejoin(st)),
      L.on('presence', () => { if (st.vis) render(st); }),
      L.on('list', () => { if (st.vis && st.view === 'home') render(st); }));
    st.tk = setInterval(() => tick(st), 500);
    render(st);
  },
  show(el, st, arg) {
    st.vis = true; live()?.refresh?.();
    if (arg && arg.join) startGuest(st, arg.join, arg.from);
    else if (arg && arg.resume) resume(st);
    else if (!st.g) { const m = loadSaved(); st.saved = m; }
    render(st);
  },
  hide(el, st) { st.vis = false; },
  kill(st) { st.offs?.forEach(f => f()); clearInterval(st.tk); clearTimeout(st.cpuT); if (st.room && st.mode === 'online') live()?.leave(st.room); },

  live(L) {
    L.hasBack = false;
    const m = loadSaved(), me = uid();
    const people = live()?.people?.() || [];
    const online = people.filter(p => p.online).length;
    const playing = m && m.g.status === 'play';
    const mine = playing && m.mode !== 'local' && m.g.pl[m.g.d.t] === me;
    const b = L.tile.querySelector('.badge'); if (b) b.textContent = mine ? '1' : '';
    if (L.size === 's') return;
    L.front.style.position = 'relative';
    const gm = playing && GAMES[m.g.game];
    let txt, btn, sub;
    if (gm) {
      const opp = m.mode === 'online' ? (m.opp?.name || '').split(' ')[0] : m.mode === 'cpu' ? 'calculator' : 'același telefon';
      txt = mine ? `rândul tău ${gm.at} cu ${opp}` : m.mode === 'local' ? `meci ${gm.at}, pe același telefon` : `${gm.name}: rândul lui ${opp}`;
      sub = m.mode === 'online' ? 'meci în curs' : 'joc în curs';
      btn = h('button', { class: 'w-btn jo-wb', 'aria-label': 'continuă meciul', onclick: e => { e.stopPropagation(); vibrate?.(10); openApp(ID, { resume: true }); } }, 'continuă');
    } else {
      txt = online ? (online === 1 ? '1 prieten online' : online + ' prieteni online') : 'șah, X și 0, țintar…';
      sub = 'joacă cu prietenii';
      btn = h('button', { class: 'w-btn jo-wb', 'aria-label': 'provoacă un prieten', onclick: e => { e.stopPropagation(); vibrate?.(10); openApp(ID); } }, 'provoacă un prieten');
    }
    L.front.replaceChildren(h('div', { class: 'jo-w' }, h('div', { class: 'small' }, sub), h('div', { class: 'mid clip' }, txt), btn));
  },
});

// ================================================================== rețea
const send = (st, data, to) => { if (st.mode === 'online' && live()) live().send(st.room, data, to).catch(() => {}); };
function hostState(st, to) {
  const g = JSON.parse(JSON.stringify(st.g)), now = Date.now();
  if (g.clk && g.status === 'play') { g.clk.left[g.d.t] -= now - g.clk.ts; g.clk.ts = now; }
  send(st, { t: 'state', g }, to);
}
async function joinRoom(st) {
  try { const r = await live().join(st.room); return r; } catch { return null; }
}
async function rejoin(st) {
  if (st.mode !== 'online' || !st.room) return;
  await joinRoom(st);
  if (st.host) { if (st.g && st.g.status !== 'wait') hostState(st); } else send(st, { t: 'need' });
}
async function startGuest(st, room, from) {
  if (st.room === room && st.g) { st.view = 'game'; render(st); return; }
  leaveRoom(st, true);
  const p = (live()?.people?.() || []).find(x => x.id === from);
  st.mode = 'online'; st.host = false; st.room = room; st.opp = { id: from, name: p ? p.name : from }; st.g = null; st.view = 'game'; st.gone = false; st.sel = null;
  render(st);
  await joinRoom(st);
  let tries = 0;
  const ask = () => { if (st.room !== room || st.g) return; if (tries++ > 6) { st.noHost = true; render(st); return; } send(st, { t: 'need' }); setTimeout(ask, 2500); };
  ask();
}
function resume(st) {
  const m = loadSaved(); if (!m) { st.view = 'home'; return; }
  if (st.g && st.room === m.room) { st.view = 'game'; return; }
  leaveRoom(st, true);
  Object.assign(st, { mode: m.mode, host: m.host, room: m.room, opp: m.opp, g: m.g, cpuLevel: m.cpu, view: 'game', gone: false, sel: null });
  if (st.g.clk && st.g.status === 'play') st.g.clk.ts = Date.now();
  if (st.mode === 'online') rejoin(st);
  cpuMaybe(st);
}
function leaveRoom(st, quiet) {
  clearTimeout(st.cpuT);
  if (st.room && st.mode === 'online') live()?.leave(st.room);
  st.room = null; st.g = null; st.opp = null; st.mode = null; st.sel = null; st.promo = null; st.drawIn = st.drawOut = st.remMe = st.remOpp = false; st.noHost = false;
  if (!quiet) { clearSaved(); st.view = 'home'; st.saved = null; }
}
function onLive(st, ev) {
  if (ev.room !== st.room || st.mode !== 'online') return;
  const d = ev.data || {}, g = st.g;
  switch (d.t) {
    case 'join': st.gone = false;
      if (st.host && g) {
        if (g.status === 'wait' && ev.from === g.pl[1]) { g.status = 'play'; if (g.clk) g.clk.ts = Date.now(); hostState(st); persist(st); }
        else if (g.status !== 'wait') hostState(st, ev.from);
        render(st);
      } else if (!st.host) send(st, { t: 'need' });
      break;
    case 'leave': if (ev.from === st.opp?.id) { st.gone = true; toast(`${st.opp.name} a ieșit din joc`); render(st); vibrate?.(30); } break;
    case 'need': if (st.host && g && g.status !== 'wait') hostState(st, ev.from); break;
    case 'state':
      if (st.host) break;
      st.g = d.g; st.noHost = false; st.gone = false; if (st.g.clk) st.g.clk.ts = Date.now();
      st.sel = null; st.promo = null; st.drawIn = st.drawOut = false;
      if (st.g.status === 'play') { st.remMe = st.remOpp = false; }
      if (st.g.status === 'over') record(st, st.g.res.w);
      persist(st); render(st); if (st.g.status === 'play') cpuMaybe(st); break;
    case 'mv': {
      if (!g || g.status !== 'play') break;
      if (d.n < g.n) break;
      if (d.n > g.n) { send(st, { t: 'need' }); break; }
      const nd = ENG[g.game].mv(g.d, d.m);
      if (!nd) { if (st.host) hostState(st, ev.from); else send(st, { t: 'need' }); break; }
      g.d = nd; g.n++; g.draw = null; st.drawIn = st.drawOut = false;
      if (g.clk && d.clk) { g.clk.left = d.clk; g.clk.ts = Date.now(); }
      st.sel = null; st.promo = null;
      afterMove(st, false); break;
    }
    case 'end': if (g && g.status === 'play') endGame(st, d.w, d.why); break;
    case 'drawo': if (g && g.status === 'play') { st.drawIn = true; vibrate?.(30); render(st); } break;
    case 'drawn': st.drawOut = false; toast(`${st.opp.name} a refuzat remiza`); render(st); break;
    case 'drawy': if (g && g.status === 'play') endGame(st, -1, 'acord'); break;
    case 'rem': st.remOpp = true; if (st.host && st.remMe && g.status === 'over') newRound(st); else render(st); break;
    case 'remy': if (st.host && g && g.status === 'over') newRound(st); break;
    case 'chat': st.bub = { side: 'opp', e: String(d.e).slice(0, 4), ts: Date.now() }; render(st); setTimeout(() => { if (st.bub && Date.now() - st.bub.ts > 2400) { st.bub = null; render(st); } }, 2600); vibrate?.(15); break;
  }
}

// ================================================================== reguli de desfășurare
const canAct = st => { const g = st.g; return !!g && g.status === 'play' && !(st.mode === 'online' && st.gone && false) && (st.mode === 'local' || g.pl[g.d.t] === uid()); };
function play(st, m) {
  const g = st.g; if (!g || g.status !== 'play') return false;
  const nd = ENG[g.game].mv(g.d, m); if (!nd) return false;
  const side = g.d.t, n = g.n;
  if (g.clk) { const now = Date.now(); g.clk.left[side] = Math.max(0, g.clk.left[side] - (now - g.clk.ts)); g.clk.ts = now; }
  g.d = nd; g.n++; g.draw = null; st.sel = null; st.promo = null; st.drawIn = st.drawOut = false;
  if (st.mode === 'online') send(st, { t: 'mv', m, n, clk: g.clk ? g.clk.left : undefined });
  afterMove(st, true); return true;
}
function afterMove(st, mine) {
  const g = st.g, r = ENG[g.game].res(g.d);
  st.lastMine = mine;
  if (r) { endGame(st, r.w, r.why); return; }
  persist(st); render(st);
  if (!mine && st.mode === 'online' && g.pl[g.d.t] === uid()) {
    vibrate?.(20);
    if (!st.vis) notify('Joacă cu prietenii', `${st.opp.name} a mutat ${GAMES[g.game].at} — rândul tău`);
  }
  cpuMaybe(st);
}
function endGame(st, w, why) {
  const g = st.g; if (!g || g.status === 'over') return;
  g.status = 'over'; g.res = { w, why }; g.draw = null; st.sel = null; st.promo = null; st.drawIn = st.drawOut = false;
  if (w >= 0) g.sc[g.pl[w]] = (g.sc[g.pl[w]] || 0) + 1;
  record(st, w); persist(st); render(st);
  vibrate?.(w < 0 ? 30 : st.mode === 'local' || g.pl[w] === uid() ? [40, 40, 80] : 60);
  if (!st.vis && st.mode === 'online') notify('Joacă cu prietenii', w < 0 ? 'remiză' : g.pl[w] === uid() ? 'ai câștigat!' : `${nm(g, w)} a câștigat`);
}
function newRound(st) {
  const g = st.g; g.pl.reverse(); g.rd++; g.n = 0; g.status = 'play'; g.res = null; g.draw = null;
  g.d = ENG[g.game].init();
  if (g.opts.min && g.game === 'sah' && st.mode !== 'cpu') g.clk = { left: [g.opts.min * 60000, g.opts.min * 60000], ts: Date.now() };
  st.remMe = st.remOpp = false; st.sel = null; st.promo = null; st.drawIn = st.drawOut = false;
  if (st.mode === 'online') hostState(st);
  persist(st); render(st); cpuMaybe(st);
}
function cpuMaybe(st) {
  const g = st.g; if (!g || st.mode !== 'cpu' || g.status !== 'play' || g.pl[g.d.t] !== 'cpu') return;
  clearTimeout(st.cpuT);
  st.cpuT = setTimeout(() => {
    if (st.g !== g || g.status !== 'play') return;
    const m = cpuPick(g.d, st.cpuLevel || 2);
    if (m) play(st, m);
  }, 450);
}
function tick(st) {
  if (!st.vis || st.view !== 'game' || !st.g) return;
  const g = st.g;
  if (g.clk && g.status === 'play') {
    st.el.querySelectorAll('.jo-clk').forEach(e => { const r = leftOf(g, +e.dataset.s); e.textContent = fmtT(r); e.classList.toggle('low', r < 30000); });
    const s = g.d.t, r = leftOf(g, s);
    if (r <= 0 && (st.mode === 'local' || g.pl[s] === uid())) { send(st, { t: 'end', w: 1 - s, why: 'timp' }); endGame(st, 1 - s, 'timpul a expirat'); }
    else if (r < -2500 && st.mode === 'online') endGame(st, 1 - s, 'timpul a expirat');
  }
}

// ================================================================== interfața
function render(st) {
  if (!st.body) return;
  if (st.view === 'game' && st.g) renderGame(st);
  else if (st.view === 'game' && !st.g) renderConnecting(st);
  else renderHome(st);
}
function renderConnecting(st) {
  const top = h('div', { class: 'jo-g' }, h('div', { class: 'jo-top' }, h('button', { class: 'jo-ib', 'aria-label': 'înapoi', html: ic('back', ''), onclick: () => { leaveRoom(st); render(st); } }), h('div', { class: 'jo-t' }, 'joc cu ', st.opp ? st.opp.name : '')),
    h('div', { class: 'jo-conn' }, st.noHost ? `${st.opp?.name || 'Gazda'} nu răspunde. Poate a ieșit din joc.` : h('div', {}, 'se conectează…', h('div', { class: 'dots', style: { marginTop: '18px' } }, h('i'), h('i'), h('i'), h('i'), h('i')))),
    st.noHost ? h('button', { class: 'jo-b', onclick: () => { leaveRoom(st); render(st); } }, 'înapoi la listă') : '');
  st.body.replaceChildren(top);
}

function pickClock(cb) { sheet('ceas', [{ label: 'fără ceas', run: () => cb(0) }, { label: '5 minute pentru fiecare', run: () => cb(5) }, { label: '10 minute pentru fiecare', run: () => cb(10) }]); }
function pickGame(st, fr) {
  if (!fr.online) { toast(`${fr.name.split(' ')[0]} nu e online acum`); return; }
  sheet('joacă cu ' + fr.name.split(' ')[0], Object.keys(GAMES).map(k => ({ label: GAMES[k].name, run: () => k === 'sah' ? pickClock(min => invite(st, fr, k, { min })) : invite(st, fr, k, {}) })));
}
async function invite(st, fr, game, opts) {
  if (!live()) { toast('canalul în timp real nu e disponibil'); return; }
  leaveRoom(st, true);
  const room = `imp:${game}:${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
  const me = uid();
  st.mode = 'online'; st.host = true; st.room = room; st.opp = { id: fr.id, name: fr.name }; st.gone = false;
  st.g = newGame(game, [me, fr.id], { [me]: myName(), [fr.id]: fr.name }, opts); st.g.status = 'wait';
  st.view = 'game'; st.sel = null; render(st);
  try { await live().join(room); await live().invite(fr.id, ID, room, GAMES[game].inv); toast('invitația a fost trimisă'); }
  catch (e) { toast('nu am putut trimite invitația'); }
}
function startLocal(st, game, mode, opts, level) {
  leaveRoom(st, true);
  const me = uid();
  st.mode = mode; st.host = true; st.cpuLevel = level; st.gone = false;
  if (mode === 'cpu') { st.g = newGame(game, [me, 'cpu'], { [me]: myName(), cpu: 'Calculator' }, { ...opts, min: 0 }); if (Math.random() < .5) st.g.pl.reverse(); }
  else st.g = newGame(game, ['l0', 'l1'], { l0: 'Jucătorul 1', l1: 'Jucătorul 2' }, opts);
  st.view = 'game'; st.sel = null; persist(st); render(st); cpuMaybe(st);
}
function pickLocal(st, game) {
  const go = (mode, level) => game === 'sah' && mode === 'local' ? pickClock(min => startLocal(st, game, mode, { min }, level)) : startLocal(st, game, mode, {}, level);
  const items = [{ label: 'pe același telefon, doi jucători', run: () => go('local') }];
  if (game === 'sah') items.push({ label: 'contra calculatorului · ușor', run: () => go('cpu', 1) }, { label: 'contra calculatorului · mediu', run: () => go('cpu', 2) }, { label: 'contra calculatorului · greu', run: () => go('cpu', 3) });
  sheet(GAMES[game].name, items);
}

function renderHome(st) {
  const people = (live()?.people?.() || []).filter(p => p.role !== 'admin' || true);
  const sorted = people.slice().sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
  const head = appHead('JOACĂ CU PRIETENII', 'împreună');
  const body = h('div', { class: 'app-body' });
  const wrap = h('div', { class: 'jo-wrap' });
  const sv = st.g && st.g.status !== 'wait' ? { g: st.g, mode: st.mode, opp: st.opp, live: true } : loadSaved();
  if (sv && sv.g) {
    const gm = GAMES[sv.g.game], over = sv.g.status === 'over';
    const who = sv.mode === 'online' ? sv.opp.name : sv.mode === 'cpu' ? 'calculator' : 'același telefon';
    wrap.append(h('button', { class: 'jo-resume', onclick: () => { if (st.g) { st.view = 'game'; render(st); } else { resume(st); render(st); } } },
      h('div', { html: ic('play', ''), style: { width: '28px' } }), h('div', {}, h('b', {}, (over ? 'rezultat · ' : 'continuă · ') + gm.name), h('span', {}, 'cu ' + who + (sv.mode === 'online' && sv.g.status === 'play' && sv.g.pl[sv.g.d.t] === uid() ? ' · rândul tău' : '')))));
  }
  wrap.append(h('div', { class: 'jo-sec' }, 'prieteni'));
  if (!sorted.length) wrap.append(h('div', { class: 'empty sub', style: { padding: '14px 0' } }, 'Încă nu e nimeni altcineva aici. Cere administratorului să creeze profiluri pentru prieteni (Setări → cont). Între timp poți juca singur mai jos.'));
  const list = h('div', {});
  for (const p of sorted) {
    const e = st.hist.h[p.id], w = tot(e, 'w'), l = tot(e, 'l'), d = tot(e, 'd');
    const sub = !p.online ? 'offline' : 'online · ' + (w + l + d ? `tu ${w} – ${l} el` + (d ? ` · ${d} remize` : '') : 'provoacă-l la un joc');
    list.append(h('button', { class: 'item', style: { minHeight: '60px', opacity: p.online ? 1 : .6 }, onclick: () => pickGame(st, p) },
      h('span', { class: 'jo-avw' }, h('div', { class: 'sq' }, p.name.trim().charAt(0).toUpperCase()), h('i', { class: 'jo-dot' + (p.online ? ' on' : '') })),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, p.name), h('div', { class: 't2' }, sub + (e && e.last && p.online && !(w + l + d) ? '' : '')))));
  }
  wrap.append(list);
  wrap.append(h('div', { class: 'jo-sec' }, 'pe acest telefon'));
  const cards = h('div', { class: 'jo-cards' });
  for (const k of Object.keys(GAMES)) cards.append(h('button', { class: 'jo-card', onclick: () => pickLocal(st, k) }, h('b', {}, GAMES[k].ic), h('span', {}, GAMES[k].name + (k === 'sah' ? ' · cu calculatorul' : ''))));
  wrap.append(cards);
  body.append(wrap);
  st.body.replaceChildren(head.el, body);
  anim?.stagger?.(list);
}

// ------------------------------------------------------------ ecranul de joc
function renderGame(st) {
  const g = st.g, gm = GAMES[g.game], me = uid();
  const mySide = st.mode === 'local' ? (g.status === 'play' ? g.d.t : 0) : Math.max(0, g.pl.indexOf(me));
  const bottom = st.mode === 'local' ? 0 : mySide, topS = 1 - bottom;
  const root = h('div', { class: 'jo-g' });
  const online = st.mode === 'online';
  // antet
  const title = h('div', { class: 'jo-t' }, gm.name.toLowerCase(), h('small', {}, g.rd > 1 || online || st.mode === 'cpu' ? '  ·  runda ' + g.rd : ''));
  root.append(h('div', { class: 'jo-top' },
    h('button', { class: 'jo-ib', 'aria-label': 'înapoi la listă', html: ic('back', ''), onclick: () => { st.view = 'home'; st.saved = null; render(st); } }),
    title,
    h('button', { class: 'jo-ib', 'aria-label': 'ieși din joc', style: { fontSize: '22px' }, onclick: () => exitGame(st) }, '✕')));
  const strip = s => {
    const turn = g.status === 'play' && g.d.t === s;
    const mk = h('span', { class: 'jo-mk', style: s === 0 ? { background: '#f4efe6', color: '#111' } : { background: '#222', color: '#fff', boxShadow: 'inset 0 0 0 1px #888' } }, g.game === 'xo' ? ['X', '0'][s] : g.game === 'c4' ? '' : '');
    if (g.game === 'c4') mk.style.background = s === 0 ? '#e0432f' : '#ffd23a';
    const nmE = h('span', { class: 'jo-nm' }, nm(g, s) + (st.mode === 'online' && g.pl[s] !== me ? '' : ''));
    if (online && g.pl[s] !== me) nmE.append(h('i', { class: st.gone ? '' : 'on' }));
    const el = h('div', { class: 'jo-strip' + (turn ? ' turn' : '') }, mk, nmE, h('span', { class: 'jo-sc' }, String(g.sc[g.pl[s]] || 0)));
    if (g.game === 'sah') {
      const cap = g.d.cp[s].slice().sort((a, b) => VAL[b.toUpperCase()] - VAL[a.toUpperCase()]);
      const mat = g.d.cp[s].reduce((a, p) => a + VAL[p.toUpperCase()], 0) - g.d.cp[1 - s].reduce((a, p) => a + VAL[p.toUpperCase()], 0);
      el.append(h('span', { class: 'jo-cap' }, cap.map(p => glyph(p)).join(''), mat > 0 ? h('b', {}, '+' + Math.round(mat / 100)) : ''));
      if (g.clk) el.append(h('span', { class: 'jo-clk', 'data-s': s }, fmtT(leftOf(g, s))));
    } else if (g.game === 'tintar') {
      const on = g.d.b.filter(x => x === s + 1).length;
      el.append(h('span', { class: 'jo-sp' }), h('span', { class: 'jo-tmh' }, g.d.h[s] > 0 ? `de pus ${g.d.h[s]} · ` : '', `pe tablă ${on}`));
    } else el.append(h('span', { class: 'jo-sp' }));
    if (st.bub && ((st.bub.side === 'opp') === (s === topS))) el.append(h('span', { class: 'jo-bub' }, st.bub.e));
    return el;
  };
  root.append(strip(topS));
  const bw = h('div', { class: 'jo-bw' });
  root.append(bw);
  root.append(strip(bottom));
  boardFor(st, bw, bottom);
  // stare
  const s = statusOf(st);
  root.append(h('div', { class: 'jo-status' }, h('b', { class: s.me ? 'me' : '' }, s.t), s.s ? h('span', {}, s.s) : ''));
  // acțiuni
  const acts = h('div', { class: 'jo-acts' });
  if (g.status === 'wait') acts.append(h('button', { class: 'jo-b', onclick: () => exitGame(st, true) }, 'anulează invitația'), h('button', { class: 'jo-b', onclick: () => { const gm2 = g.game, o = g.opts; leaveRoom(st, true); startLocal(st, gm2, 'local', o); } }, 'joacă local'));
  else if (g.status === 'over') {
    const label = st.remOpp ? 'revanșă (a cerut-o)' : st.remMe ? 'aștept revanșa…' : 'revanșă';
    acts.append(h('button', { class: 'jo-b acc', onclick: () => rematch(st) }, label), h('button', { class: 'jo-b', onclick: () => exitGame(st, true) }, 'ieși'));
  } else {
    if (st.drawIn) acts.append(h('div', { style: { width: '100%', textAlign: 'center', fontSize: '16px' } }, `${nm(g, 1 - bottom)} propune remiză`), h('button', { class: 'jo-b acc', onclick: () => { send(st, { t: 'drawy' }); endGame(st, -1, 'acord'); } }, 'accept'), h('button', { class: 'jo-b', onclick: () => { st.drawIn = false; send(st, { t: 'drawn' }); render(st); } }, 'refuz'));
    else {
      if (st.mode !== 'local' || true) acts.append(h('button', { class: 'jo-b dng', onclick: () => resign(st) }, st.mode === 'local' ? 'termină' : 'abandon'));
      if (g.game === 'sah' && st.mode !== 'local') acts.append(h('button', { class: 'jo-b', onclick: () => offerDraw(st) }, st.drawOut ? 'remiză propusă…' : 'propune remiză'));
    }
  }
  root.append(acts);
  if (online) {
    const ch = h('div', { class: 'jo-chat' });
    for (const e of ['👍', '😄', '😮', '😢', '🔥', '👏', '⏳']) ch.append(h('button', { 'aria-label': 'trimite ' + e, onclick: () => { send(st, { t: 'chat', e }); st.bub = { side: 'me', e, ts: Date.now() }; render(st); setTimeout(() => { if (st.bub && Date.now() - st.bub.ts > 2400) { st.bub = null; render(st); } }, 2600); } }, e));
    root.append(ch);
  }
  st.body.replaceChildren(root);
}
function statusOf(st) {
  const g = st.g, me = uid();
  if (g.status === 'wait') return { t: `aștept ca ${nm(g, 1)} să intre…`, s: 'a primit invitația' };
  if (g.status === 'over') {
    const r = g.res; let t, mine = false;
    if (r.w < 0) t = 'remiză'; else if (st.mode === 'local') t = `a câștigat ${nm(g, r.w)}`; else if (g.pl[r.w] === me) { t = 'ai câștigat!'; mine = true; } else t = `${nm(g, r.w)} a câștigat`;
    return { t, s: r.why, me: mine };
  }
  if (st.gone && st.mode === 'online') return { t: `${st.opp.name} a ieșit din joc`, s: 'poate reveni; ai rămas în cameră' };
  const d = g.d, t = d.t;
  const mine = st.mode === 'local' || g.pl[t] === me;
  let txt = st.mode === 'local' ? `rândul lui ${nm(g, t)}` : mine ? 'rândul tău' : g.pl[t] === 'cpu' ? 'calculatorul se gândește…' : `rândul lui ${nm(g, t)}`, sub = '';
  if (g.game === 'sah' && inCheck(d.b, t)) sub = mine && st.mode !== 'local' ? 'ești în șah!' : 'șah!';
  if (g.game === 'tintar') {
    if (d.rm) { txt = mine && st.mode !== 'local' ? 'moară! scoate o piesă' : st.mode === 'local' ? `${nm(g, t)}: scoate o piesă` : `${nm(g, t)} a făcut moară`; }
    else if (d.h[t] > 0) sub = 'pune o piesă pe un punct'; else sub = tCnt(d, t + 1) === 3 ? 'poți zbura pe orice punct liber' : 'mută o piesă pe un punct vecin';
  }
  return { t: txt, s: sub, me: mine && st.mode !== 'local' };
}
async function exitGame(st, force) {
  const g = st.g;
  if (!force && g && g.status === 'play' && !(await confirmBox('Ieși din joc?', st.mode === 'online' ? `${st.opp.name} va vedea că ai ieșit.` : 'Meciul se încheie.', 'ieși'))) return;
  leaveRoom(st); render(st);
}
async function resign(st) {
  const g = st.g;
  if (!(await confirmBox(st.mode === 'local' ? 'Termini meciul?' : 'Abandonezi?', st.mode === 'local' ? 'Alegi cine a câștigat.' : 'Adversarul câștigă partida.', st.mode === 'local' ? 'termină' : 'abandonez'))) return;
  if (g.status !== 'play') return;
  if (st.mode === 'local') { endGame(st, -1, 'oprit de jucători'); return; }
  const s = Math.max(0, g.pl.indexOf(uid()));
  send(st, { t: 'end', w: 1 - s, why: 'abandon' }); endGame(st, 1 - s, `${nm(g, s)} a abandonat`);
}
function offerDraw(st) {
  const g = st.g; if (g.status !== 'play' || st.drawOut) return;
  if (st.mode === 'cpu') {
    const s = g.pl.indexOf('cpu'), ev = evalB(g.d.b) * (s === 0 ? 1 : -1);
    if (ev <= 40) { toast('calculatorul acceptă remiza'); endGame(st, -1, 'acord'); } else toast('calculatorul refuză remiza');
    return;
  }
  st.drawOut = true; send(st, { t: 'drawo' }); toast('remiza a fost propusă'); render(st);
}
function rematch(st) {
  const g = st.g; if (g.status !== 'over') return;
  if (st.mode !== 'online') { newRound(st); return; }
  if (st.gone) { toast(`${st.opp.name} a ieșit din joc`); return; }
  if (st.remOpp) { if (st.host) newRound(st); else { send(st, { t: 'remy' }); st.remMe = true; render(st); } }
  else if (!st.remMe) { st.remMe = true; send(st, { t: 'rem' }); render(st); }
}

// ------------------------------------------------------------ table
function boardFor(st, bw, bottom) {
  const g = st.g;
  if (g.game === 'sah') boardChess(st, bw, bottom);
  else if (g.game === 'xo') boardXO(st, bw);
  else if (g.game === 'c4') boardC4(st, bw);
  else boardTM(st, bw);
}
const flipOf = (st, bottom) => st.mode !== 'local' && bottom === 1;

function boardChess(st, bw, bottom) {
  const g = st.g, d = g.d, act = canAct(st), flip = flipOf(st, bottom);
  const L = act ? legal(d) : [];
  const tg = st.sel != null ? new Set(L.filter(m => m.f === st.sel).map(m => m.t)) : new Set();
  const ks = inCheck(d.b, d.t) && g.status !== 'wait' ? d.b.indexOf(d.t === 0 ? 'K' : 'k') : -1;
  const grid = h('div', { class: 'jo-ch', onclick: e => {
    const q = e.target.closest('[data-i]'); if (!q || !canAct(st) || st.promo) return;
    const i = +q.dataset.i, dd = st.g.d;
    if (st.sel != null) {
      const mv = legal(dd).filter(m => m.f === st.sel && m.t === i);
      if (mv.length) { if (mv[0].p) { st.promo = { f: st.sel, t: i }; render(st); return; } play(st, { f: st.sel, t: i }); return; }
    }
    const p = dd.b[i];
    st.sel = p && isW(p) === (dd.t === 0) && st.sel !== i ? i : null; render(st);
  } });
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const i = flip ? (7 - r) * 8 + (7 - c) : r * 8 + c, rr = i >> 3, cc = i & 7, p = d.b[i];
    const cls = ['jo-sq', (rr + cc) % 2 ? 'd' : 'l'];
    if (d.last && (d.last[0] === i || d.last[1] === i)) cls.push('lm');
    if (i === ks) cls.push('chk');
    if (st.sel === i) cls.push('sel');
    if (tg.has(i)) cls.push('tg', p ? 'cp' : 'x');
    const sq = h('div', { class: cls.join(' '), 'data-i': i }, p ? h('span', { class: 'jo-pc ' + (isW(p) ? 'w' : 'k') }, glyph(p)) : null);
    if (c === 0) sq.dataset.rk = String(8 - rr);
    if (r === 7) sq.dataset.fl = 'abcdefgh'[cc];
    if (c === 0 && r === 7) sq.dataset.rk = String(8 - rr);
    grid.append(sq);
  }
  bw.append(grid);
  if (st.promo) {
    const pr = h('div', { class: 'jo-promo' }, h('p', {}, 'promovează pionul în…'));
    const mySide = d.t;
    for (const q of 'QRNB') pr.append(h('button', { 'aria-label': q, onclick: () => { const m = { f: st.promo.f, t: st.promo.t, p: q }; st.promo = null; play(st, m); } }, h('span', { class: 'jo-pc ' + (mySide === 0 ? 'w' : 'k') }, glyph(q))));
    bw.append(pr);
  }
}

function boardXO(st, bw) {
  const g = st.g, d = g.d, act = canAct(st);
  const grid = h('div', { class: 'jo-xo' });
  for (let i = 0; i < 9; i++) {
    const v = d.b[i], cls = ['jo-xc', v === 1 ? 'x' : v === 2 ? 'o' : '']; if (d.wl && d.wl.includes(i)) cls.push('win'); else if (d.last === i) cls.push('lm');
    grid.append(h('button', { class: cls.join(' '), 'aria-label': 'căsuța ' + (i + 1), onclick: () => { if (act && !v) play(st, { i }); } }, v ? h('b', {}, v === 1 ? 'X' : '0') : ''));
  }
  bw.append(grid);
}

function boardC4(st, bw) {
  const g = st.g, d = g.d, act = canAct(st);
  const grid = h('div', { class: 'jo-c4' });
  const pend = [];
  for (let c = 0; c < 7; c++) {
    const col = h('div', { class: 'jo-cl', role: 'button', 'aria-label': 'coloana ' + (c + 1), onclick: () => { if (act) play(st, { c }); } });
    for (let r = 0; r < 6; r++) {
      const i = r * 7 + c, v = d.b[i];
      const disc = h('i', { class: (v ? 'p' + v : '') + (d.wl && d.wl.includes(i) ? ' win' : '') });
      if (v && d.last === i && st.animIdx !== g.rd + ':' + g.n) pend.push([disc, r]);
      col.append(h('div', { class: 'jo-hl' }, disc));
    }
    grid.append(col);
  }
  bw.append(grid);
  // animația de cădere pentru ultima piesă (doar transform)
  if (pend.length) {
    st.animIdx = g.rd + ':' + g.n;
    for (const [disc, r] of pend) { try { disc.animate([{ transform: `translateY(${-(r + 1) * 108}%)` }, { transform: 'translateY(0)' }], { duration: 160 + r * 55, easing: 'cubic-bezier(.5,0,.9,.6)' }); } catch { /* vechi */ } }
  }
}

const TX = [0, 3, 6, 6, 6, 3, 0, 0], TY = [0, 0, 0, 3, 6, 6, 6, 3];
function pt(i) { const k = i >> 3, j = i & 7, lo = k, hi = 6 - k; const x = TX[j] === 0 ? lo : TX[j] === 6 ? hi : 3, y = TY[j] === 0 ? lo : TY[j] === 6 ? hi : 3; return [x, y]; }
function boardTM(st, bw, bottom) {
  const g = st.g, d = g.d, act = canAct(st), t = d.t;
  const lines = [0, 1, 2].map(k => `<rect x="${k}" y="${k}" width="${6 - 2 * k}" height="${6 - 2 * k}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".06"/>`).join('')
    + [[3, 0, 3, 2], [3, 4, 3, 6], [0, 3, 2, 3], [4, 3, 6, 3]].map(([a, b, c, e]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${e}" stroke="rgba(255,255,255,.55)" stroke-width=".06"/>`).join('');
  const box = h('div', { class: 'jo-tm' }, h('div', { html: `<svg class="ln" viewBox="0 0 6 6">${lines}</svg>` }));
  const inner = h('div', { style: { position: 'absolute', left: '7%', top: '7%', width: '86%', height: '86%' } });
  box.append(inner);
  const opV = 2 - t;
  const rmSet = new Set();
  if (d.rm && act) { const free = d.b.map((x, i) => x === opV && !inMill(d.b, i, opV) ? i : -1).filter(i => i >= 0); (free.length ? free : d.b.map((x, i) => x === opV ? i : -1).filter(i => i >= 0)).forEach(i => rmSet.add(i)); }
  const tgs = new Set();
  if (act && !d.rm && st.sel != null) { const fly = tCnt(d, t + 1) === 3; d.b.forEach((x, i) => { if (!x && (fly || NA[st.sel].includes(i))) tgs.add(i); }); }
  if (act && !d.rm && d.h[t] > 0) d.b.forEach((x, i) => { if (!x) tgs.add(i); });
  for (let i = 0; i < 24; i++) {
    const [x, y] = pt(i), v = d.b[i], cls = ['jo-tp'];
    if (tgs.has(i)) cls.push('tg'); if (st.sel === i) cls.push('sel'); if (rmSet.has(i)) cls.push('rm');
    if (d.last && (d.last[0] === i || d.last[1] === i) && v) cls.push('lm');
    const p = h('button', { class: cls.join(' '), style: { left: (x / 6 * 100) + '%', top: (y / 6 * 100) + '%' }, 'aria-label': 'punctul ' + (i + 1),
      onclick: () => tmClick(st, i) }, v ? h('i', { class: v === 1 ? 'a' : 'b' }) : '');
    inner.append(p);
  }
  bw.append(box);
}
function tmClick(st, i) {
  const g = st.g, d = g.d; if (!canAct(st)) return;
  const t = d.t, me = t + 1;
  if (d.rm) { if (play(st, { k: 'x', at: i })) return; toast('alege o piesă a adversarului' + (inMillAll(d) ? '' : ' care nu e într-o moară')); return; }
  if (d.h[t] > 0) { if (!play(st, { k: 'p', to: i })) { vibrate?.(10); } return; }
  if (d.b[i] === me) { st.sel = st.sel === i ? null : i; render(st); return; }
  if (st.sel != null && !d.b[i]) { if (!play(st, { k: 'm', f: st.sel, to: i })) { toast('mutare nepermisă: doar pe un punct vecin' + (tCnt(d, me) === 3 ? '' : '')); } return; }
  st.sel = null; render(st);
}
const inMillAll = d => { const op = 2 - d.t; return d.b.every((x, i) => x !== op || inMill(d.b, i, op)); };

})();
