(() => {
'use strict';
// Mozaic — aplicațiile „legături”: Buzunar (clipboard comun), Partajare (linkuri, cutii de primire, cod QR), Tunel (servicii de pe gazdă).
// Un singur fișier, în IIFE. Folosește doar globalele din app.js.

Object.assign(P, {
  clip: '<rect x="5" y="4" width="14" height="18"/><path d="M9 2h6v4H9zM9 12h6M9 16h6"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  tunnel: '<path d="M8 5H4v14h4M16 5h4v14h-4"/><path d="M8 12h8M13 9l3 3-3 3"/>',
  paste: '<rect x="5" y="4" width="14" height="18"/><path d="M9 2h6v4H9zM12 10v7M9 14l3 3 3-3"/>',
  copy: '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 17v4h-4M14 20h2"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>',
  scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>',
});

const MY = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) ? 'telefon' : 'calculator';
const CLIP_DIR = '/.mozaic/clip';
const dots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const zileTxt = n => (n === 1 ? 'zi' : 'zile');
const isImg = it => !!it.file && kindOf(baseName(it.file)) === 'image';
const linkIn = text => ((text || '').match(/https?:\/\/[^\s]+/) || [null])[0];

// ---------- Stil ----------
document.head.append(h('style', {}, `
.dots{display:flex;justify-content:center;gap:12px;padding:28px 0}
.dots i{width:12px;height:12px;background:var(--accent);animation:lgDot 1.2s ease-in-out infinite}
.dots i:nth-child(2){animation-delay:.12s}.dots i:nth-child(3){animation-delay:.24s}
.dots i:nth-child(4){animation-delay:.36s}.dots i:nth-child(5){animation-delay:.48s}
@keyframes lgDot{0%,100%{transform:translateY(0);opacity:.25}40%{transform:translateY(-14px);opacity:1}}
.lg-ta{width:100%;min-height:132px;resize:none;font-size:20px;font-weight:300;line-height:1.35;padding:14px;border:1px solid rgba(255,255,255,.3);border-radius:3px;outline:none;background:rgba(255,255,255,.07);color:var(--fg);margin-top:6px}
.lg-ta:focus{box-shadow:inset 0 0 0 3px var(--accent)}
.lg-rb{display:flex;justify-content:space-between;margin:14px 0 4px}
.lg-rb-b{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:64px;min-height:44px;padding:0 2px}
.lg-rb-b .round{width:58px;height:58px;transition:background .2s,transform .15s}
.lg-rb-b .round svg{width:24px;height:24px}
.lg-rb-b:active .round{transform:scale(.9);background:var(--accent);border-color:var(--accent);color:#fff}
.lg-rb-l{font-size:13px;text-transform:lowercase;color:var(--sub)}
.lg-list,.lg-stack{display:grid;gap:8px;padding-bottom:24px;align-content:start}
.lg-card{position:relative;display:block;width:100%;text-align:left;background:var(--panel);border-left:6px solid var(--accent);padding:12px 14px 10px;min-height:64px;touch-action:manipulation}
.lg-card .lg-txt{font-size:18px;font-weight:300;line-height:1.3;white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.lg-card .lg-img{display:block;width:100%;max-height:260px;object-fit:cover;background:#111}
.lg-meta{display:flex;justify-content:space-between;gap:10px;margin-top:8px;font-size:13px;color:var(--sub)}
.lg-flt{position:absolute;right:10px;top:10px;background:var(--accent);color:#fff;padding:6px 12px;font-size:16px;white-space:nowrap;pointer-events:none;z-index:2}
.tile .lg-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s}
.tile .lg-wb:active{transform:scale(.88)}.tile .lg-wb svg{width:20px;height:20px}
.tile .lg-wr{display:flex;align-items:center;gap:8px;min-height:44px;width:100%;text-align:left;color:#fff;font-size:15px;font-weight:300;transition:transform .12s;overflow:hidden;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.18)}
.tile .lg-wr:active{transform:scale(.97)}.tile .lg-wr:last-child{border-bottom:0}
.tile .lg-wr span{flex:1;overflow:hidden;text-overflow:ellipsis}.tile .lg-wr em{font-style:normal;font-size:12px;opacity:.85;flex:none}
.tile .lg-ws{display:flex;flex-direction:column;gap:2px;justify-content:center;min-height:50px;padding:4px 6px;background:rgba(255,255,255,.14);color:#fff;text-align:left;min-width:0;transition:transform .12s}
.tile .lg-ws:active{transform:scale(.94)}.tile .lg-ws b{display:block;max-width:100%;font-weight:400;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tile .lg-ws small{font-size:11px;opacity:.85}
.tile .lg-ws i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;background:#9aa}.tile .lg-ws i.ok{background:#7CFC00}.tile .lg-ws i.bad{background:#ff4d4d}
.lg-fchips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
.lg-fchips button{flex:none;min-height:40px;padding:0 14px;background:var(--panel);color:var(--fg);font-size:15px}.lg-fchips button.on{background:var(--accent);color:#fff}
.lg-host{font-size:12px;color:var(--accent);margin-bottom:4px}
.lg-pin{color:#f09609;font-size:12px}
.lg-tile-txt{align-self:stretch;padding:12px 12px 28px;font-size:16px;font-weight:300;line-height:1.3;text-align:left}
.lg-big{font-size:30px;font-weight:300;line-height:1.1;word-break:break-all}
.lg-big-btn{min-height:60px;font-size:20px;font-weight:400}
.lg-lk{background:var(--panel);padding:16px 16px 14px;display:grid;gap:8px}
.lg-exp{font-size:14px}
.lg-bar{height:6px;background:var(--line);margin:4px 0 2px}
.lg-bar i{display:block;height:100%;background:var(--accent);transition:width .9s cubic-bezier(.2,.8,.2,1)}
.lg-num{font-weight:400;color:var(--fg)}
.lg-row{display:flex;gap:6px;margin-top:4px}
.lg-btn{flex:1;min-height:48px;min-width:0;border:2px solid var(--fg);display:flex;align-items:center;justify-content:center;gap:8px;font-size:16px;padding:0 8px;transition:background .2s,border-color .2s}
.lg-btn svg{width:20px;height:20px;flex:none}
.lg-btn:active,.lg-btn.acc{background:var(--accent);border-color:var(--accent);color:#fff}
.lg-types{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.lg-type{min-height:150px;background:var(--panel);color:var(--fg);padding:16px 14px;display:flex;flex-direction:column;justify-content:space-between;text-align:left;transition:background .3s,color .3s,transform .25s cubic-bezier(.2,.8,.2,1)}
.lg-type:active{transform:scale(.96)}
.lg-type.on{background:var(--accent);color:#fff}
.lg-type svg{width:38px;height:38px}
.lg-tt{font-size:22px;font-weight:300;line-height:1.1}
.lg-td{font-size:13px;opacity:.8;margin-top:4px}
.lg-path{width:100%;min-height:56px;background:var(--panel);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;font-size:19px;word-break:break-all}
.lg-path svg{width:24px;height:24px;flex:none}
.lg-pv{flex:1;min-width:0}
.lg-chips{display:flex;flex-wrap:wrap;gap:6px}
.lg-chip{min-height:44px;min-width:44px;padding:0 14px;border:2px solid var(--line);font-size:16px;transition:background .2s,border-color .2s}
.lg-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.lg-sec{display:grid;gap:6px}
.lg-pick{max-height:52vh;overflow-y:auto;display:grid;gap:2px}
.lg-success{display:grid;justify-items:center;gap:12px;padding-top:8px;text-align:center}
.lg-okw svg{width:120px;height:120px}
.lg-okw path{fill:none;stroke:var(--accent);stroke-width:2.2;stroke-linecap:square;stroke-dasharray:26;stroke-dashoffset:26;animation:lgDraw .8s .2s cubic-bezier(.6,0,.3,1) forwards}
@keyframes lgDraw{to{stroke-dashoffset:0}}
.lg-qr{display:block;width:100%;max-width:360px;height:auto;aspect-ratio:1;image-rendering:pixelated;margin:0 auto}
.lg-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-bottom:24px}
.lg-srv{position:relative;aspect-ratio:1;color:#fff;padding:12px;display:flex;flex-direction:column;justify-content:flex-end;text-align:left;overflow:hidden;touch-action:manipulation}
.lg-srv .nm{font-size:24px;font-weight:300;line-height:1.1;word-break:break-word;text-transform:lowercase}
.lg-srv .pt{font-size:13px;opacity:.9;margin-top:4px}
.lg-srv .ti{position:absolute;left:12px;top:12px;opacity:.9}.lg-srv .ti svg{width:34px;height:34px;display:block}
.lg-srv .sx{position:absolute;right:42px;top:14px;font-size:12px;opacity:.9;text-transform:uppercase;letter-spacing:.5px}
.lg-srv::after{content:'';position:absolute;right:-30px;bottom:-30px;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.1)}
.lg-srv.add{background:transparent!important;border:2px dashed var(--line);color:var(--sub);align-items:center;justify-content:center}
.lg-srv.add::after{display:none}.lg-srv.add svg{width:44px;height:44px;position:static;opacity:1}
.lg-hint{background:var(--panel);padding:14px;margin:12px 0 0;font-size:14px;color:var(--sub);line-height:1.4;animation:fxIn .5s backwards}
.lg-hint b{color:var(--fg);font-weight:400}
.lg-st{position:absolute;right:12px;top:12px;width:22px;height:22px;border-radius:50%;background:#888}
.lg-st.ok{background:#3ddc6e;animation:lgPulse 1.6s infinite}
.lg-st.bad{background:#ff4d4d}
.lg-st.wait{background:#9a9a9a;animation:lgBlink 1s infinite alternate}
@keyframes lgPulse{0%{box-shadow:0 0 0 0 rgba(61,220,110,.75)}70%,100%{box-shadow:0 0 0 14px rgba(61,220,110,0)}}
@keyframes lgBlink{to{opacity:.25}}
.lg-count{font-size:20px;font-weight:300;margin:4px 0 12px}
.lg-scanbox{background:var(--panel);padding:12px 14px;margin-bottom:12px;display:grid;gap:2px}
.lg-scan-h{display:flex;justify-content:space-between;align-items:center;font-size:18px;padding-bottom:6px}
.lg-scan-row{display:flex;justify-content:space-between;align-items:center;min-height:52px;border-top:1px solid var(--line);font-size:18px;gap:8px}
.lg-scan-row.hit .lg-port{color:var(--accent)}
.lg-port{font-weight:400;font-variant-numeric:tabular-nums}
.lg-bar-app .ab .round{width:48px;height:48px}
.lg-bar-app .ab{width:72px}
`));

// ---------- Animații (fallback dacă app.js nu are anim) ----------
const animLocal = {
  stagger(root, step = 45) {
    [...root.children].forEach((c, i) => {
      c.animate?.([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: Math.min(i, 14) * step, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    });
  },
  pop(el) {
    el.animate?.([{ opacity: 0, transform: 'translateY(-34px) scale(.9)' }, { opacity: 1, transform: 'translateY(4px) scale(1.02)', offset: .7 }, { transform: 'none' }],
      { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
  },
  shake(el) {
    el.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(0)' }], { duration: 360 });
  },
  pulse(el) {
    el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 420 });
  },
  count(el, from, to, ms = 700, fmt = v => String(Math.round(v))) {
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },
};
const anim = window.anim || animLocal;

// ---------- Copiere (cu rezervă pentru browsere vechi) ----------
async function lgCopy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* rezerva de mai jos */ }
  const ta = h('textarea', { style: { position: 'fixed', top: '0', left: '0', opacity: '0' } });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

// ---------- Generator QR propriu (versiunile 1–10, corecție M, mod byte) ----------
const QR = (() => {
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // coduri de corecție per bloc (M)
  const BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];            // numărul de blocuri (M)
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x, y) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
  ];
  // numărul de module de date pentru versiunea v
  const raw = v => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const k = Math.floor(v / 7) + 2; r -= (25 * k - 10) * k - 55; if (v >= 7) r -= 36; }
    return r;
  };
  const genPoly = deg => {
    let g = [1];
    for (let i = 0; i < deg; i++) {
      const ng = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
      g = ng;
    }
    return g;
  };
  const rs = (data, deg) => {
    const g = genPoly(deg), r = new Array(deg).fill(0);
    for (const b of data) {
      const f = b ^ r[0];
      r.shift(); r.push(0);
      for (let i = 0; i < deg; i++) r[i] ^= mul(g[i + 1], f);
    }
    return r;
  };
  const fmt = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((m << 10) | r) ^ 0x5412; };
  const verBits = v => { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); return (v << 12) | r; };
  const penalty = (m, n) => {
    let p = 0;
    const line = new Uint8Array(n);
    const zeros = (a, b) => { for (let q = a; q < b; q++) if (line[q]) return false; return true; };
    const scan = () => {
      let run = 1;
      for (let k = 1; k <= n; k++) {
        if (k < n && line[k] === line[k - 1]) run++;
        else { if (run >= 5) p += run - 2; run = 1; }
      }
      for (let k = 0; k + 7 <= n; k++) {
        if (line[k] && !line[k + 1] && line[k + 2] && line[k + 3] && line[k + 4] && !line[k + 5] && line[k + 6]) {
          if ((k >= 4 && zeros(k - 4, k)) || (k + 11 <= n && zeros(k + 7, k + 11))) p += 40;
        }
      }
    };
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) line[j] = m[i * n + j]; scan(); }
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) line[i] = m[i * n + j]; scan(); }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
      const v = m[y * n + x];
      if (v === m[y * n + x + 1] && v === m[(y + 1) * n + x] && v === m[(y + 1) * n + x + 1]) p += 3;
    }
    let dark = 0;
    for (let i = 0; i < n * n; i++) dark += m[i];
    p += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
    return p;
  };

  // returnează { n, m } (m = Uint8Array, 1 = negru) sau null dacă textul nu încape în versiunea 10
  function encode(text, forceMask) {
    const data = new TextEncoder().encode(text);
    let v = 1;
    for (; v <= 10; v++) {
      const cap = Math.floor(raw(v) / 8) - BLK[v] * ECC[v];
      if (4 + (v < 10 ? 8 : 16) + data.length * 8 <= cap * 8) break;
    }
    if (v > 10) return null;
    const total = Math.floor(raw(v) / 8), nb = BLK[v], ec = ECC[v], cap = total - nb * ec, capBits = cap * 8;

    // date: mod, lungime, octeți, terminator, umplutură
    const bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4);
    put(data.length, v < 10 ? 8 : 16);
    for (const b of data) put(b, 8);
    put(0, Math.min(4, capBits - bits.length));
    while (bits.length % 8) bits.push(0);
    for (let pad = 0xec; bits.length < capBits; pad = pad === 0xec ? 0x11 : 0xec) put(pad, 8);
    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; dataCw.push(b); }

    // blocuri + corecție Reed–Solomon + intercalare
    const shortLen = Math.floor(total / nb), numShort = nb - (total % nb);
    const blocks = [];
    let k = 0;
    for (let i = 0; i < nb; i++) {
      const dl = shortLen - ec + (i < numShort ? 0 : 1);
      const d = dataCw.slice(k, k + dl);
      k += dl;
      blocks.push({ d, e: rs(d, ec) });
    }
    const cw = [];
    for (let i = 0; i <= shortLen - ec; i++) for (const b of blocks) if (i < b.d.length) cw.push(b.d[i]);
    for (let i = 0; i < ec; i++) for (const b of blocks) cw.push(b.e[i]);

    // structura matricei
    const n = 17 + 4 * v;
    const base = new Uint8Array(n * n), fn = new Uint8Array(n * n);
    const setF = (x, y, d) => { const i = y * n + x; fn[i] = 1; base[i] = d ? 1 : 0; };
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        setF(x, y, d !== 2 && d !== 4);
      }
    };
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    for (let i = 8; i < n - 8; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    const al = ALIGN[v], last = al.length - 1;
    for (let i = 0; i <= last; i++) for (let j = 0; j <= last; j++) {
      if ((i === 0 && j === 0) || (i === last && j === 0) || (i === 0 && j === last)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const c1 = i => (i <= 5 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8]);
    const c2 = i => (i < 8 ? [n - 1 - i, 8] : [8, n - 15 + i]);
    for (let i = 0; i < 15; i++) { setF(...c1(i), false); setF(...c2(i), false); }
    setF(8, n - 8, true);
    if (v >= 7) {
      const vb = verBits(v);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1, a = n - 11 + (i % 3), b = Math.floor(i / 3);
        setF(a, b, bit); setF(b, a, bit);
      }
    }
    // plasarea biților de date (în zigzag, de jos în sus și invers)
    let bi = 0;
    const totalBits = cw.length * 8;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert;
        if (!fn[y * n + x] && bi < totalBits) { base[y * n + x] = (cw[bi >>> 3] >>> (7 - (bi & 7))) & 1; bi++; }
      }
    }
    // alegerea măștii cu penalitatea cea mai mică
    let best = null, bestP = Infinity;
    for (let m = 0; m < 8; m++) {
      if (forceMask !== undefined && m !== forceMask) continue;
      const out = base.slice();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y * n + x] && MASKS[m](x, y)) out[y * n + x] ^= 1;
      const f = fmt(m);
      for (let i = 0; i < 15; i++) {
        let [x, y] = c1(i); out[y * n + x] = (f >> i) & 1;
        [x, y] = c2(i); out[y * n + x] = (f >> i) & 1;
      }
      const p = forceMask !== undefined ? 0 : penalty(out, n);
      if (p < bestP) { bestP = p; best = out; }
    }
    return { n, m: best, version: v, fn };
  }

  // desenează codul pe un canvas (alb cu negru, zonă liniștită de 4 module)
  function draw(canvas, text) {
    const q = encode(text);
    if (!q) return false;
    const { n, m } = q, quiet = 4, s = n + quiet * 2, k = Math.max(1, Math.floor(560 / s));
    canvas.width = s * k; canvas.height = s * k;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s * k, s * k);
    ctx.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y * n + x]) ctx.fillRect((x + quiet) * k, (y + quiet) * k, k, k);
    return true;
  }
  return { encode, draw, _rs: rs, _fmt: fmt, _ver: verBits };
})();
window.MZQR = QR; // folosit și de Scanner

// =====================================================================
// BUZUNAR
// =====================================================================
function bzBuild(el, st) {
  st.items = []; st.gen = 0; st.since = 0;
  const head = appHead('buzunar', 'tot ce copiezi');
  st.ta = h('textarea', { class: 'field lg-ta', rows: '4', placeholder: 'scrie sau lipește aici…', spellcheck: 'false' });
  st.fileIn = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
  st.camIn = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  for (const inp of [st.fileIn, st.camIn]) inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (f) bzImage(st, f); };
  const rb = (icon, label, run) => h('button', { class: 'lg-rb-b', 'aria-label': label, onclick: run },
    h('span', { class: 'round', html: ic(icon, '') }), h('span', { class: 'lg-rb-l' }, label));
  st.list = h('div', { class: 'lg-list' });
  st.flt = 'tot'; st.q = '';
  st.fbox = h('div', { class: 'lg-fchips' });
  st.search = h('input', { class: 'field', type: 'search', placeholder: 'caută în buzunar…', autocomplete: 'off', style: { marginBottom: '8px' } });
  st.search.oninput = () => { st.q = st.search.value.trim().toLowerCase(); bzRender(st); };
  el.append(head.el, h('div', { class: 'app-body' },
    st.ta,
    h('div', { class: 'lg-rb' },
      rb('paste', 'lipește', () => bzPaste(st)),
      rb('up', 'trimite', () => bzSend(st)),
      rb('image', 'imagine', () => st.fileIn.click()),
      rb('camera', 'cameră', () => st.camIn.click())),
    st.search, st.fbox, st.list), st.fileIn, st.camIn,
    appbar([{ icon: 'trash', label: 'curăță', run: () => bzClear(st) }]));
}

async function bzPaste(st) {
  try {
    const t = await navigator.clipboard.readText();
    if (!t) return toast('clipboard-ul e gol');
    st.ta.value = t;
    anim.pulse(st.ta);
  } catch (e) {
    st.ta.focus();
    toast('apasă lung în câmp și alege „lipește”');
  }
}

async function bzSend(st) {
  const text = st.ta.value.trim();
  if (!text) return anim.shake(st.ta);
  try {
    const r = await api('/clip/add', { json: { text, from: MY } });
    st.ta.value = '';
    const it = r && (r.item || (r.id ? r : null));
    if (it) bzAdd(st, it);
  } catch (e) {
    anim.shake(st.ta);
    toast(e.message);
  }
}

async function bzImage(st, file) {
  const name = Date.now() + '-' + file.name.replace(/[^\w.-]+/g, '_');
  try {
    await api('/mkdir', { json: { path: CLIP_DIR } }).catch(() => {});
    await uploadFiles([new File([file], name, { type: file.type })], CLIP_DIR);
    const r = await api('/clip/add', { json: { file: CLIP_DIR + '/' + name, from: MY } });
    const it = r && (r.item || (r.id ? r : null));
    if (it) bzAdd(st, it);
  } catch (e) { toast(e.message); }
}

async function bzLoad(st) {
  if (!st.items.length) { st.list.innerHTML = ''; st.list.append(dots()); }
  const r = await api('/clip');
  st.items = (r.items || []).slice().sort((a, b) => b.t - a.t);
  st.since = st.items.length ? Math.max(st.since || 0, st.items[0].t) : st.since;
  bzRender(st);
}

const bzPins = () => (Array.isArray(prefs.buzunarPin) ? prefs.buzunarPin : []);
async function bzClear(st) {
  const old = st.items.filter(x => !bzPins().includes(x.id));
  if (!old.length) return toast('nimic de curățat (elementele fixate rămân)');
  if (!(await confirmBox('Curățare', `Ștergi ${old.length} ${old.length === 1 ? 'element' : 'elemente'}? Cele fixate rămân.`, 'șterge'))) return;
  for (const it of old) { try { await api('/clip/delete', { json: { id: it.id } }); } catch { /* continuă */ } }
  st.items = st.items.filter(x => bzPins().includes(x.id));
  bzRender(st); toast('buzunar curățat');
}
const bzKind = it => (isImg(it) ? 'imagini' : linkIn(it.text) ? 'linkuri' : 'text');
function bzRender(st) {
  st.list.innerHTML = '';
  if (st.fbox) {
    st.fbox.replaceChildren(...['tot', 'text', 'linkuri', 'imagini'].map(k => h('button', { class: st.flt === k ? 'on' : '', onclick: () => { st.flt = k; bzRender(st); } }, k)));
    st.fbox.style.display = st.items.length ? '' : 'none'; st.search.style.display = st.items.length ? '' : 'none';
  }
  let shown = st.items.filter(it => (st.flt === 'tot' || bzKind(it) === st.flt) && (!st.q || (it.text || '').toLowerCase().includes(st.q)));
  shown = [...shown.filter(it => bzPins().includes(it.id)), ...shown.filter(it => !bzPins().includes(it.id))];
  if (st.items.length && !shown.length) { st.list.append(emptyState({ icon: 'search', color: '#f09609', title: 'nimic găsit', text: 'Încearcă alt cuvânt sau alt filtru.' })); return; }
  if (!st.items.length) {
    st.list.append(emptyState({ icon: 'clip', color: '#f09609', title: 'buzunarul e gol', text: 'Scrie sau lipește ceva mai sus: apare instant pe toate dispozitivele tale, telefon și calculator.',
      action: { label: 'lipește din clipboard', run: () => bzPaste(st) } }));
    return;
  }
  for (const it of shown.slice(0, 200)) st.list.append(bzCard(st, it));
  anim.stagger(st.list);
}

function bzAdd(st, it) {
  if (!it || !it.id || st.items.some(x => x.id === it.id)) return;
  st.items.unshift(it);
  st.since = Math.max(st.since || 0, it.t || 0);
  st.list.querySelector('.es')?.remove();
  const c = bzCard(st, it);
  st.list.prepend(c);
  anim.pop(c);
  if (it.from !== MY) vibrate([30, 60, 30]);
}

async function bzPoll(st, gen) {
  while (st.gen === gen) {
    const t0 = Date.now();
    try {
      const r = await api('/clip/wait?since=' + (st.since || 0));
      if (st.gen !== gen) return;
      if (r.item) bzAdd(st, r.item);
      else if (Date.now() - t0 < 1000) await sleep(1500);
    } catch (e) {
      if (st.gen !== gen || e.message === 'Sesiunea a expirat.') return;
      await sleep(3000);
    }
  }
}

function bzCard(st, it) {
  const img = isImg(it);
  const dev = it.from === 'telefon' ? 'telefon' : 'calculator';
  const card = h('div', { class: 'lg-card', style: { borderLeftColor: dev === 'telefon' ? 'var(--accent)' : '#f09609' } },
    (() => { const lk = !img && linkIn(it.text); let host = ''; try { host = lk ? new URL(lk).hostname.replace(/^www\./, '') : ''; } catch { /* link invalid */ } return host ? h('div', { class: 'lg-host' }, '↗ ' + host) : null; })(),
    img ? h('img', { class: 'lg-img', src: fileUrl(it.file), alt: '', loading: 'lazy' }) : h('div', { class: 'lg-txt' }, it.text || ''),
    h('div', { class: 'lg-meta' }, h('span', {}, (bzPins().includes(it.id) ? '★ fixat · ' : '') + hm(new Date(it.t)) + ' · ' + ago(it.t)), h('span', {}, dev === 'telefon' ? 'de pe telefon' : 'de pe calculator')));
  card.onclick = () => bzTap(st, card, it);
  longPress(card, () => bzSheet(st, card, it));
  return card;
}

async function bzCopy(it) {
  if (isImg(it)) {
    try {
      const blob = await (await fetch(fileUrl(it.file))).blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]);
      return true;
    } catch (e) { return lgCopy(location.origin + fileUrl(it.file)); }
  }
  return lgCopy(it.text || '');
}

async function bzTap(st, card, it) {
  const ok = await bzCopy(it);
  card.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px) scale(1.02)' }, { transform: 'translateY(0)' }],
    { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const f = h('div', { class: 'lg-flt' }, ok ? 'copiat ✓' : 'nu s-a copiat');
  card.append(f);
  const a = f.animate?.([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-54px)', opacity: 1, offset: .6 }, { transform: 'translateY(-92px)', opacity: 0 }],
    { duration: 1100, easing: 'ease-out', fill: 'forwards' });
  if (a) a.onfinish = () => f.remove(); else setTimeout(() => f.remove(), 1100);
}

async function bzShare(it) {
  try {
    if (isImg(it) && navigator.canShare) {
      const blob = await (await fetch(fileUrl(it.file))).blob();
      const f = new File([blob], baseName(it.file), { type: blob.type });
      if (navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] });
    }
    if (navigator.share) return await navigator.share(isImg(it) ? { url: location.origin + fileUrl(it.file) } : { text: it.text || '' });
    if (await lgCopy(it.text || '')) toast('partajarea nu e disponibilă; copiat');
  } catch (e) { /* anulat de utilizator */ }
}

async function bzDelete(st, card, it) {
  try { await api('/clip/delete', { json: { id: it.id } }); } catch (e) { return toast(e.message); }
  st.items = st.items.filter(x => x.id !== it.id);
  const a = card.animate?.([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-50px)' }], { duration: 260, fill: 'forwards' });
  (a ? a.finished : Promise.resolve()).catch(() => {}).then(() => { card.remove(); if (!st.items.length) bzRender(st); });
}

function bzSheet(st, card, it) {
  const link = linkIn(it.text);
  const items = [{ label: 'copiază', run: () => bzTap(st, card, it) }];
  if (link) items.push({ label: 'deschide linkul', run: () => window.open(link, '_blank', 'noopener') });
  items.push({ label: bzPins().includes(it.id) ? 'nu mai fixa' : 'fixează sus', run: () => { const p = bzPins(); prefs.buzunarPin = p.includes(it.id) ? p.filter(x => x !== it.id) : [...p, it.id]; savePrefs(); bzRender(st); } });
  items.push({ label: 'trimite', run: () => bzShare(it) });
  items.push({ label: 'șterge', danger: true, run: () => bzDelete(st, card, it) });
  sheet(isImg(it) ? 'imagine' : (it.text || '').slice(0, 60), items);
}

// =====================================================================
// PARTAJARE
// =====================================================================
function ptBuild(el, st) {
  st.links = [];
  st.upd = [];
  st.lk = h('div', { class: 'lg-stack' });
  st.inb = h('div', { class: 'lg-stack' });
  st.nou = h('div', { class: 'lg-stack' });
  ptFormReset(st);
  el.append(pivot('partajare', [
    { title: 'linkuri', el: st.lk },
    { title: 'cutii de primire', el: st.inb },
    { title: 'nou', el: st.nou },
  ]));
}

function ptFormReset(st) {
  st.form = { type: 'download', path: '/', title: '', days: 3, maxMb: 100 };
  st.nou.innerHTML = '';
  ptForm(st);
}

function ptForm(st) {
  const f = st.form;
  const typeBtn = (key, icon, title, desc) => h('button', { class: 'lg-type', onclick: () => { f.type = key; ptPaintForm(st); vibrate(6); } },
    h('span', { html: ic(icon, '') }), h('div', {}, h('div', { class: 'lg-tt' }, title), h('div', { class: 'lg-td' }, desc)));
  st.tDl = typeBtn('download', 'download', 'link de descărcare', 'cine are linkul ia fișierul');
  st.tUp = typeBtn('upload', 'inbox', 'cutie de primire', 'alții îți trimit fișiere');
  st.pathTxt = h('span', {});
  st.pathBtn = h('button', { class: 'lg-path', onclick: async () => {
    const p = await ptPick(f.path);
    if (p) { f.path = p; ptPaintForm(st); anim.pulse(st.pathBtn); }
  } }, h('span', { class: 'lg-pv' }, st.pathTxt), h('span', { html: ic('folder', '') }));
  st.titleIn = h('input', { class: 'field', placeholder: 'titlu (opțional)', maxlength: '80', value: f.title || '' });
  const chips = (list, key) => list.map(([val, label]) => {
    const b = h('button', { class: 'lg-chip', onclick: () => { f[key] = val; ptPaintForm(st); } }, label);
    b._val = val;
    return b;
  });
  st.dayChips = chips([[1, '1 zi'], [3, '3 zile'], [7, '7 zile'], [30, '30 zile'], [0, 'fără']], 'days');
  st.mbChips = chips([[10, '10 MB'], [100, '100 MB'], [1024, '1 GB'], [0, 'fără']], 'maxMb');
  st.mbBox = h('div', { class: 'lg-sec' }, h('h4', {}, 'mărime max'), h('div', { class: 'lg-chips' }, st.mbChips));
  st.go = h('button', { class: 'lg-btn acc lg-big-btn', onclick: () => ptCreate(st) }, 'creează linkul');
  st.nou.append(
    h('h4', {}, 'tip'), h('div', { class: 'lg-types' }, st.tDl, st.tUp),
    h('h4', {}, 'ce'), st.pathBtn,
    h('h4', {}, 'titlu'), st.titleIn,
    h('h4', {}, 'valabilitate'), h('div', { class: 'lg-chips' }, st.dayChips),
    st.mbBox,
    h('div', { style: { height: '14px' } }),
    st.go);
  ptPaintForm(st);
}

function ptPaintForm(st) {
  const f = st.form;
  st.tDl.classList.toggle('on', f.type === 'download');
  st.tUp.classList.toggle('on', f.type === 'upload');
  st.pathTxt.textContent = f.path;
  st.dayChips.forEach(b => b.classList.toggle('on', b._val === f.days));
  st.mbChips.forEach(b => b.classList.toggle('on', b._val === f.maxMb));
  st.mbBox.classList.toggle('hidden', f.type !== 'upload');
  st.go.textContent = f.type === 'upload' ? 'creează cutia' : 'creează linkul';
}

async function ptPick(cur) {
  return dialog((box, close) => {
    let p = cur || '/';
    const crumbs = h('div', { class: 'crumbs' });
    const list = h('div', { class: 'lg-pick' });
    const go = async path => {
      p = path;
      crumbs.innerHTML = '';
      crumbs.append(h('button', { onclick: () => go('/') }, '/'));
      const parts = p.split('/').filter(Boolean);
      parts.forEach((seg, i) => crumbs.append(h('button', { onclick: () => go('/' + parts.slice(0, i + 1).join('/')) }, seg)));
      list.innerHTML = '';
      list.append(dots());
      try {
        const r = await api('/ls?path=' + encodeURIComponent(p));
        const items = (r.items || []).filter(i => !i.name.startsWith('.'))
          .sort((a, b) => (b.dir ? 1 : 0) - (a.dir ? 1 : 0) || a.name.localeCompare(b.name, 'ro'));
        list.innerHTML = '';
        if (p !== '/') list.append(h('button', { class: 'item', onclick: () => go(parentOf(p)) },
          h('span', { class: 'sq alt', html: ic('up', '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, '..'))));
        for (const it of items) {
          const full = joinPath(p, it.name);
          list.append(h('button', { class: 'item', onclick: () => (it.dir ? go(full) : close(full)) },
            h('span', { class: 'sq alt', html: ic(it.dir ? 'folder' : kindIcon(kindOf(it.name, it.mime)), '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name), h('div', { class: 't2' }, it.dir ? 'dosar' : size(it.size)))));
        }
        if (!items.length) list.append(h('div', { class: 'empty' }, 'dosarul e gol'));
        anim.stagger(list);
      } catch (e) {
        list.innerHTML = '';
        list.append(h('div', { class: 'empty' }, e.message));
      }
    };
    box.append(h('h3', {}, 'alege calea'), crumbs, list,
      h('button', { class: 'lg-btn acc', onclick: () => close(p) }, 'alege acest dosar'),
      h('button', { class: 'lg-btn', onclick: () => close(null) }, 'anulează'));
    go(p);
  });
}

async function ptCreate(st) {
  const f = st.form;
  f.title = st.titleIn.value.trim();
  if (!f.path) return anim.shake(st.pathBtn);
  st.go.disabled = true;
  try {
    const r = await api('/links/new', { json: { path: f.path, kind: f.type, days: f.days, title: f.title, maxMb: f.type === 'upload' ? f.maxMb : 0 } });
    const url = location.origin + (r.url && r.url.startsWith('/') ? r.url : '/' + (f.type === 'upload' ? 'u/' : 's/') + r.token);
    ptSuccess(st, url);
    ptLoad(st).catch(() => {});
    if (await lgCopy(url)) toast('link creat și copiat');
  } catch (e) {
    anim.shake(st.go);
    toast(e.message);
    st.go.disabled = false;
  }
}

function ptSuccess(st, url) {
  st.nou.innerHTML = '';
  const cv = h('canvas', { class: 'lg-qr' });
  const ok = QR.draw(cv, url);
  const box = h('div', { class: 'lg-success' },
    h('div', { class: 'lg-okw', html: '<svg viewBox="0 0 24 24"><path d="M4.5 12.5l4.5 4.5L19.5 7"/></svg>' }),
    h('div', { class: 'lg-big' }, 'gata'),
    h('div', { class: 'sub' }, 'linkul e copiat. îl poți trimite acum.'),
    ok ? cv : h('div', { class: 'empty' }, 'linkul e prea lung pentru cod QR'),
    h('div', { class: 'sub', style: { wordBreak: 'break-all', fontSize: '14px' } }, url),
    h('div', { class: 'lg-row', style: { width: '100%' } },
      h('button', { class: 'lg-btn', onclick: () => lgCopy(url).then(v => v && toast('copiat')) }, h('span', { html: ic('copy', '') }), 'copiază'),
      h('button', { class: 'lg-btn', onclick: () => ptShareUrl(url) }, h('span', { html: ic('share', '') }), 'trimite')),
    h('button', { class: 'lg-btn', style: { width: '100%' }, onclick: () => ptFormReset(st) }, 'încă unul'));
  st.nou.append(box);
  anim.stagger(box, 90);
}

async function ptLoad(st) {
  if (!st.links.length) { st.lk.innerHTML = ''; st.lk.append(dots()); }
  const r = await api('/links');
  st.links = (r.items || []).slice().sort((a, b) => b.t - a.t);
  ptRender(st);
}

function ptRender(st) {
  st.upd = [];
  const fill = (box, list, empty) => {
    box.innerHTML = '';
    if (!list.length) { box.append(emptyState({ ...empty, color: '#1ba1e2', action: { label: 'creează unul', run: () => box.closest('.pv-pages').go(2) } })); return; }
    for (const l of list) box.append(ptCard(st, l));
    anim.stagger(box);
  };
  const dead = st.links.filter(l => !l.valid);
  const act = st.links.filter(l => l.valid), hits = st.links.reduce((a, l) => a + (l.hits || 0), 0);
  let sm = null;
  if (st.links.length) {
    sm = h('div', { class: 'sub', style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minHeight: '44px' } },
      `${act.length} active · ${hits} ${hits === 1 ? 'descărcare' : 'descărcări'} în total`,
      dead.length ? h('button', { class: 'lg-chip', style: { minHeight: '40px' }, onclick: async () => {
        if (!(await confirmBox('Curățare', `Ștergi ${dead.length} ${dead.length === 1 ? 'link expirat' : 'linkuri expirate'}?`, 'șterge'))) return;
        for (const l of dead) { try { await api('/links/delete', { json: { token: l.token } }); } catch { /* continuă */ } }
        await ptLoad(st); toast('linkuri expirate șterse');
      } }, `șterge ${dead.length} expirate`) : null);
  }
  fill(st.lk, st.links.filter(l => l.kind !== 'upload'), { icon: 'share', title: 'niciun link încă', text: 'Alege un fișier sau un dosar de pe server și trimite oricui un link de descărcare, cu expirare.' });
  fill(st.inb, st.links.filter(l => l.kind === 'upload'), { icon: 'inbox', title: 'nicio cutie de primire', text: 'Creează o cutie și alții îți pot încărca fișiere fără cont, printr-un link sau cod QR.' });
  if (sm && st.links.some(l => l.kind !== 'upload')) st.lk.prepend(sm);
}

function ptLeft(l) {
  if (!l.valid) return 'inactiv';
  if (!l.exp) return 'fără expirare';
  const ms = l.exp - Date.now();
  if (ms <= 0) return 'expirat';
  const days = Math.round(ms / 864e5);
  if (days >= 1) return `expiră peste ${days} ${zileTxt(days)}`;
  const hrs = Math.round(ms / 36e5);
  return hrs >= 1 ? `expiră peste ${hrs} h` : `expiră peste ${Math.max(1, Math.round(ms / 6e4))} min`;
}

function ptPct(l) {
  if (!l.valid) return 0;
  if (!l.exp) return 100;
  const total = l.exp - l.t;
  return total > 0 ? clamp((l.exp - Date.now()) / total * 100, 0, 100) : 0;
}

function ptUse(l, url) {
  prefs.partajareLast = { token: l.token, name: baseName(l.path || '/') || 'rădăcină', url };
  savePrefs();
}

async function ptCopy(l, url) {
  ptUse(l, url);
  if (await lgCopy(url)) toast('link copiat');
}

async function ptShareUrl(url) {
  if (navigator.share) {
    try { await navigator.share({ url }); } catch (e) { /* anulat */ }
    return;
  }
  if (await lgCopy(url)) toast('partajarea nu e disponibilă; copiat');
}

function ptQR(l, url) {
  ptUse(l, url);
  layer((el, close) => {
    const cv = h('canvas', { class: 'lg-qr' });
    const ok = QR.draw(cv, url);
    el.append(
      h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'cod qr'), h('div', { class: 'app-title' }, 'scanează')),
      h('div', { class: 'app-body', style: { display: 'grid', gap: '14px', alignContent: 'start' } },
        ok ? cv : h('div', { class: 'empty' }, 'linkul e prea lung pentru cod QR'),
        h('div', { class: 'sub', style: { wordBreak: 'break-all', fontSize: '15px' } }, url),
        h('div', { class: 'lg-row' },
          h('button', { class: 'lg-btn', onclick: () => ptCopy(l, url) }, h('span', { html: ic('copy', '') }), 'copiază'),
          h('button', { class: 'lg-btn', onclick: () => ptShareUrl(url) }, h('span', { html: ic('share', '') }), 'trimite')),
        h('button', { class: 'lg-btn acc lg-big-btn', onclick: () => close() }, 'închide')));
  });
}

function ptCard(st, l) {
  const up = l.kind === 'upload';
  const url = location.origin + (up ? '/u/' : '/s/') + l.token;
  const name = baseName(l.path || '/') || 'rădăcină';
  const bar = h('i');
  const exp = h('div', { class: 'sub lg-exp' }, ptLeft(l));
  const num = h('span', { class: 'lg-num' }, '0');
  const card = h('div', { class: 'lg-lk' },
    h('div', { class: 'lg-big' }, name),
    l.title ? h('div', { class: 'sub' }, l.title) : null,
    exp,
    h('div', { class: 'lg-bar' }, bar),
    h('div', { class: 'sub' }, num, up ? ' fișiere primite' : (l.hits === 1 ? ' descărcare' : ' descărcări')),
    h('div', { class: 'lg-row' },
      h('button', { class: 'lg-btn', onclick: () => ptCopy(l, url) }, h('span', { html: ic('copy', '') }), 'copiază'),
      h('button', { class: 'lg-btn', onclick: () => { ptUse(l, url); ptShareUrl(url); } }, h('span', { html: ic('share', '') }), 'trimite'),
      h('button', { class: 'lg-btn', onclick: () => ptQR(l, url) }, h('span', { html: ic('qr', '') }), 'cod QR')));
  const upd = () => { bar.style.width = ptPct(l) + '%'; exp.textContent = ptLeft(l); };
  requestAnimationFrame(upd);
  st.upd.push(upd);
  anim.count(num, 0, l.hits || 0, 800);
  longPress(card, () => sheet(name, [
    { label: 'copiază', run: () => ptCopy(l, url) },
    { label: 'cod QR', run: () => ptQR(l, url) },
    { label: 'trimite', run: () => { ptUse(l, url); ptShareUrl(url); } },
    { label: 'șterge linkul', danger: true, run: async () => {
      if (!(await confirmBox('ștergi linkul?', 'Cine îl are nu mai poate intra.', 'șterge'))) return;
      try { await api('/links/delete', { json: { token: l.token } }); await ptLoad(st); } catch (e) { toast(e.message); }
    } },
  ]));
  return card;
}

function pvGo(el, i) {
  const box = el.querySelector('.pv-pages');
  if (box) setTimeout(() => box.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' }), 60);
}

// =====================================================================
// TUNEL
// =====================================================================
const TN = { items: [], gw: '', status: {}, ms: {}, at: 0, loaded: false };
const TN_COLORS = ['#1ba1e2', '#f09609', '#647687', '#60a917', '#e51400', '#6a00ff', '#00aba9', '#d80073'];
const TN_PORTS = [80, 443, 3000, 3001, 5000, 8000, 8080, 8443, 8888, 9000];
const TN_TLS = p => p === 443 || p === 8443;

// reîncarcă lista și probează porturile cel mult o dată la un minut (dacă nu e forțat)
async function tnRefresh(force) {
  if (!force && Date.now() - TN.at < 60000) return;
  TN.at = Date.now();
  const r = await api('/tunnels');
  TN.items = r.items || [];
  TN.gw = r.gw || '';
  TN.loaded = true;
  await Promise.all(TN.items.map(async it => {
    const was = TN.status[it.port], t0 = performance.now();
    try {
      const p = await api(`/tunnels/probe?port=${it.port}&tls=${it.tls ? 1 : 0}`);
      TN.status[it.port] = p.status || 0;
      TN.ms[it.port] = Math.round(performance.now() - t0);
    } catch (e) { TN.status[it.port] = 0; }
    if (was > 0 && !TN.status[it.port]) notify('Serviciu oprit: ' + (it.name || 'port ' + it.port), 'Nu mai răspunde pe portul ' + it.port + '.');
    else if (was === 0 && TN.status[it.port] > 0) notify('Serviciu pornit: ' + (it.name || 'port ' + it.port), 'Răspunde din nou pe portul ' + it.port + '.');
  }));
}

function tnBuild(el, st) {
  const head = appHead('tunel', 'servicii');
  st.count = h('div', { class: 'lg-count' }, 'se verifică…');
  st.num = h('b', { class: 'lg-num' }, '0');
  st.grid = h('div', { class: 'lg-grid' });
  st.scanBox = h('div', { class: 'lg-scanbox hidden' });
  st.body = h('div', { class: 'app-body' }, st.count, st.scanBox, st.grid);
  const bar = appbar([
    { icon: 'plus', label: 'adaugă', run: () => tnAdd(st) },
    { icon: 'scan', label: 'scanează', run: () => tnScan(st) },
    { icon: 'refresh', label: 'reîncarcă', run: () => tnUpdate(st, true, true) },
  ]);
  bar.classList.add('lg-bar-app');
  el.append(head.el, st.body, bar);
}

async function tnUpdate(st, force, rebuild) {
  try { await tnRefresh(force); } catch (e) {
    if (e.message !== 'Sesiunea a expirat.') toast(e.message);
    return;
  }
  if (rebuild || st.grid.childElementCount !== TN.items.length) tnDraw(st);
  else tnPaint(st);
}

function tnDraw(st) {
  st.grid.innerHTML = '';
  const n = TN.items.length;
  if (!n) {
    st.count.textContent = 'niciun serviciu încă';
    st.grid.append(h('div', { style: { gridColumn: '1 / -1' } }, emptyState({ icon: 'tunnel', color: '#647687', title: 'niciun serviciu încă',
      text: 'Adaugă porturile aplicațiilor de pe calculator și le deschizi de pe telefon, prin tunel.',
      action: { label: 'scanează porturile uzuale', run: () => tnScan(st) } })),
      h('div', { style: { gridColumn: '1 / -1', textAlign: 'center' } }, h('button', { class: 'btn', onclick: () => tnAdd(st) }, 'adaugă manual')));
    return;
  }
  st.count.innerHTML = '';
  st.count.append(st.num, ` din ${n} ${n === 1 ? 'serviciu' : 'servicii'} răspund`);
  TN.items.forEach((it, i) => st.grid.append(tnTile(st, it, i)));
  const plus = h('button', { class: 'lg-srv add', 'aria-label': 'adaugă serviciu', onclick: () => tnAdd(st), html: ic('plus', '') });
  st.grid.append(plus);
  st.grid.append(h('div', { class: 'lg-hint', style: { gridColumn: '1 / -1' } }, h('b', {}, 'Sfat: '), 'ține apăsat o placă ca să o redenumești sau s-o ștergi. Punctul verde pulsează cât timp serviciul răspunde.'));
  anim.stagger(st.grid);
  tnPaint(st);
}

function tnPaint(st) {
  st.grid.querySelectorAll('.lg-st').forEach(s => {
    const v = TN.status[s.dataset.port];
    s.className = 'lg-st ' + (v === undefined ? 'wait' : v > 0 ? 'ok' : 'bad');
    const sx = s.parentNode.querySelector('.sx');
    if (sx) sx.textContent = v === undefined ? 'verific…' : v > 0 ? 'online' : 'oprit';
    const pt = s.parentNode.querySelector('.pt');
    if (pt) { if (!pt.dataset.b) pt.dataset.b = pt.textContent; pt.textContent = pt.dataset.b + (v > 0 && TN.ms[s.dataset.port] ? ' · ' + TN.ms[s.dataset.port] + ' ms' : ''); }
  });
  const up = TN.items.filter(it => TN.status[it.port] > 0).length;
  anim.count(st.num, Number(st.num.textContent) || 0, up, 500);
}

function tnTile(st, it, i) {
  const dot = h('span', { class: 'lg-st wait', 'data-port': it.port });
  const t = h('button', { class: 'lg-srv', style: { background: TN_COLORS[i % TN_COLORS.length] },
    onclick: () => window.open('/p/' + it.port + '/') },
    h('span', { class: 'ti', html: ic('tunnel', '') }), h('span', { class: 'sx' }), dot, h('div', { class: 'nm' }, it.name || ('port ' + it.port)),
    h('div', { class: 'pt' }, 'port ' + it.port + (it.tls ? ' · https' : ' · http')));
  tilt(t);
  longPress(t, () => tnSheet(st, it));
  return t;
}

function tnSheet(st, it) {
  const nm = it.name || ('port ' + it.port);
  sheet(nm, [
    { label: 'deschide', run: () => window.open('/p/' + it.port + '/') },
    { label: 'copiază adresa', run: async () => { toast((await lgCopy(location.origin + '/p/' + it.port + '/')) ? 'adresă copiată' : 'nu s-a copiat'); } },
    { label: 'verifică acum', run: () => tnUpdate(st, true, false) },
    { label: 'redenumește', run: async () => {
      const n = await ask('nume', it.name || '');
      if (n) tnSaveList(st, TN.items.map(x => (x.port === it.port ? { ...x, name: n } : x)));
    } },
    { label: 'șterge', danger: true, run: async () => {
      if (await confirmBox('ștergi serviciul?', `„${nm}” dispare din listă. portul nu se oprește.`, 'șterge')) {
        tnSaveList(st, TN.items.filter(x => x.port !== it.port));
      }
    } },
  ]);
}

async function tnSaveList(st, list) {
  const items = list.map(({ port, name, tls }) => ({ port: +port, name: name || ('port ' + port), tls: !!tls }));
  try { await api('/tunnels/save', { json: { items } }); } catch (e) { toast(e.message); return; }
  TN.at = 0;
  await tnUpdate(st, true, true);
}

async function tnAdd(st, pre) {
  const r = await dialog((box, close) => {
    let tls = !!(pre && pre.tls);
    const port = h('input', { class: 'field', inputmode: 'numeric', placeholder: 'port (ex. 8080)', value: pre ? String(pre.port) : '' });
    const name = h('input', { class: 'field', placeholder: 'nume (ex. aplicația mea)', value: pre ? pre.name : '' });
    const segH = h('button', { class: 'lg-chip' + (tls ? '' : ' on'), onclick: () => { tls = false; segH.classList.add('on'); segS.classList.remove('on'); } }, 'http');
    const segS = h('button', { class: 'lg-chip' + (tls ? ' on' : ''), onclick: () => { tls = true; segS.classList.add('on'); segH.classList.remove('on'); } }, 'https');
    box.append(h('h3', {}, 'serviciu nou'), port, name,
      h('div', { class: 'lg-chips' }, segH, segS),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: () => {
          const p = parseInt(port.value, 10);
          if (!(p > 0 && p < 65536)) return anim.shake(port);
          close({ port: p, name: name.value.trim() || ('port ' + p), tls });
        } }, 'adaugă'),
        h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    setTimeout(() => port.focus(), 60);
  });
  if (!r) return;
  if (TN.items.some(x => x.port === r.port)) return toast('portul e deja pe listă');
  await tnSaveList(st, [...TN.items, r]);
}

function tnScan(st) {
  const box = st.scanBox;
  box.innerHTML = '';
  box.classList.remove('hidden');
  const found = h('b', { class: 'lg-num' }, '0');
  let hits = 0;
  const rows = TN_PORTS.map(p => {
    const state = h('span', { class: 'sub' }, 'se verifică…');
    return { p, row: h('div', { class: 'lg-scan-row' }, h('span', { class: 'lg-port' }, ':' + p), state), state };
  });
  box.append(h('div', { class: 'lg-scan-h' },
    h('span', {}, 'răspund din porturile uzuale: ', found),
    h('button', { class: 'lg-chip', onclick: () => box.classList.add('hidden') }, 'închide')));
  rows.forEach(r => box.append(r.row));
  anim.stagger(box, 30);
  for (const { p, row, state } of rows) {
    api(`/tunnels/probe?port=${p}&tls=${TN_TLS(p) ? 1 : 0}`)
      .then(r => r.status || 0, () => 0)
      .then(s => {
        if (s <= 0) { state.textContent = 'nu răspunde'; return; }
        hits++;
        anim.count(found, hits - 1, hits, 400);
        TN.status[p] = s;
        row.classList.add('hit');
        anim.pop(row);
        state.textContent = 'răspunde';
        if (TN.items.some(x => x.port === p)) {
          state.textContent = 'e deja pe listă';
        } else {
          row.append(h('button', { class: 'lg-chip on', onclick: () => tnAdd(st, { port: p, name: 'port ' + p, tls: TN_TLS(p) }) }, 'adaugă'));
        }
      });
  }
}

// =====================================================================
// Înregistrare aplicații
// =====================================================================
register({
  id: 'buzunar', name: 'Buzunar', icon: 'clip', color: '#f09609',
  build: bzBuild,
  show(el, st) {
    prefs.buzunarSeen = Date.now(); savePrefs();
    const gen = ++st.gen;
    bzLoad(st).then(() => { if (st.gen === gen) bzPoll(st, gen); }, e => toast(e.message));
  },
  hide(el, st) { st.gen++; prefs.buzunarSeen = Date.now(); savePrefs(); },
  kill(st) { st.gen++; },
  live: bzTile,
});

async function bzTile(L) {
  const r = await api('/clip');
  const items = (r.items || []).slice().sort((a, b) => b.t - a.t);
  const seen = prefs.buzunarSeen || 0;
  const n = items.filter(i => i.t > seen).length;
  L.tile.querySelector('.badge').textContent = n || '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('clip'); return; }
  const w = L.size === 'w', k = w ? 3 : 2;
  const paste = h('button', { class: 'lg-wb', 'aria-label': 'lipește din clipboard în buzunar', html: ic('paste', ''), onclick: async e => {
    e.stopPropagation(); vibrate(10);
    try {
      const t = ((await navigator.clipboard.readText()) || '').trim();
      if (!t) return toast('clipboard-ul e gol');
      await api('/clip/add', { json: { text: t, from: MY } });
      toast('adăugat în buzunar'); bzTile(L);
    } catch (err) { toast('lipește din aplicație (clipboard-ul nu e permis)'); }
  } });
  const rows = items.slice(0, k).map(it => h('button', { class: 'lg-wr', 'aria-label': 'copiază', onclick: async e => {
    e.stopPropagation(); vibrate(10);
    toast((await bzCopy(it)) ? 'copiat' : 'nu s-a copiat');
  } }, h('span', {}, isImg(it) ? '▣ imagine' : ((it.text || '').replace(/\s+/g, ' ').trim() || 'element')), h('em', {}, ago(it.t))));
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '40px', paddingLeft: '2px' } },
    h('span', { style: { fontSize: '13px', opacity: .9 } }, items.length ? 'atinge ca să copiezi' : 'buzunarul e gol'), paste),
    ...rows);
}

register({
  id: 'partajare', name: 'Partajare', icon: 'share', color: '#1ba1e2',
  build: ptBuild,
  show(el, st, arg) {
    if (arg && arg.nou) pvGo(el, 2);
    if (arg && arg.path) {
      ptFormReset(st);
      st.form.path = arg.path;
      ptPaintForm(st);
      pvGo(el, 2);
    }
    ptLoad(st).catch(e => toast(e.message));
    clearInterval(st.tick);
    st.tick = setInterval(() => st.upd.forEach(f => f()), 30000);
  },
  hide(el, st) { clearInterval(st.tick); },
  kill(st) { clearInterval(st.tick); },
  live: ptTile,
});

async function ptTile(L) {
  const r = await api('/links');
  const items = (r.items || []).slice().sort((a, b) => b.t - a.t);
  const act = items.filter(l => l.valid && l.kind !== 'upload');
  L.tile.querySelector('.badge').textContent = act.length || '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('share'); return; }
  const w = L.size === 'w', k = w ? 3 : 2;
  const nw = h('button', { class: 'lg-wb', 'aria-label': 'link nou', html: ic('plus', ''), onclick: e => { e.stopPropagation(); vibrate(10); openApp('partajare', { nou: true }); } });
  const rows = act.slice(0, k).map(l => {
    const url = location.origin + '/s/' + l.token;
    return h('button', { class: 'lg-wr', 'aria-label': 'copiază linkul', onclick: async e => {
      e.stopPropagation(); vibrate(10); ptUse(l, url);
      toast((await lgCopy(url)) ? 'link copiat' : 'nu s-a copiat');
    } }, h('span', {}, baseName(l.path || '/') || 'rădăcină'), h('em', {}, (l.hits || 0) + ' ↓'), h('i', { html: ic('copy', ''), style: { width: '20px', height: '20px', display: 'grid' } }));
  });
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '40px', paddingLeft: '2px' } },
    h('span', { style: { fontSize: '13px', opacity: .9 } }, act.length ? (act.length === 1 ? '1 link activ' : act.length + ' linkuri active') : 'niciun link activ'), nw),
    ...rows);
  if (!rows.length) L.front.append(h('div', { class: 'small', style: { margin: '6px 2px 0' } }, 'trimite un fișier cu un link, fără cont'));
}

register({
  id: 'tunel', name: 'Tunel', icon: 'tunnel', color: '#647687',
  build: tnBuild,
  show(el, st) {
    if (!TN.loaded) { st.grid.innerHTML = ''; st.grid.append(dots()); }
    tnUpdate(st, false, true);
    clearInterval(st.timer);
    st.timer = setInterval(() => tnUpdate(st, true, false), 60000);
  },
  hide(el, st) { clearInterval(st.timer); },
  kill(st) { clearInterval(st.timer); },
  live: tnTileLive,
});

async function tnTileLive(L) {
  await tnRefresh(false);
  const n = TN.items.filter(it => TN.status[it.port] > 0).length;
  L.tile.querySelector('.badge').textContent = TN.items.length ? n + '/' + TN.items.length : '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('tunnel'); return; }
  const w = L.size === 'w', k = w ? 8 : 4;
  const rf = h('button', { class: 'lg-wb', 'aria-label': 'verifică acum', html: ic('refresh', ''), onclick: async e => { e.stopPropagation(); vibrate(10); rf.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600 }); await tnRefresh(true); tnTileLive(L); } });
  const cells = TN.items.slice(0, k).map(it => {
    const v = TN.status[it.port];
    return h('button', { class: 'lg-ws', 'aria-label': 'deschide ' + (it.name || it.port), onclick: e => { e.stopPropagation(); vibrate(10); window.open('/p/' + it.port + '/'); } },
      h('b', {}, h('i', { class: v > 0 ? 'ok' : v === 0 ? 'bad' : '' }), it.name || ('port ' + it.port)),
      h('small', {}, v > 0 ? (TN.ms[it.port] ? TN.ms[it.port] + ' ms' : 'online') : v === 0 ? 'oprit' : '…'));
  });
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 26px 10px;text-align:left';
  L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '40px', paddingLeft: '2px' } },
    h('span', { style: { fontSize: '13px', opacity: .9 } }, TN.items.length ? n + ' din ' + TN.items.length + ' răspund' : 'niciun serviciu'), rf),
    h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(' + (w ? 4 : 2) + ',1fr)', gap: '4px' } }, ...cells));
}

})();
