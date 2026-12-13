// Mozaic — „Jocuri 2”: Sudoku, Știi? (întrebări de cultură generală) și Cuvântul zilei.
// Trei aplicații într-un singur fișier. Mecanicile sunt clasice; grafica și codul sunt scrise de la zero.
(() => {
  'use strict';

  P.j2sudoku = '<rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/><path d="M5.2 6.6h2M11 11.4l1 1 1-1M16.8 17.4h2" stroke-width="1.4"/>';
  P.j2quiz = '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-.9.5-1.5 1.1-1.5 2.2M12 17.2v.3"/>';
  P.j2word = '<rect x="2.5" y="8" width="5" height="8"/><rect x="9.5" y="8" width="5" height="8"/><rect x="16.5" y="8" width="5" height="8"/><path d="M4.2 12h1.6M11.2 12h1.6M18.2 12h1.6" stroke-width="1.4"/>';
  P.j2undo = '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>';
  P.j2pencil = '<path d="M4 20l1-5L16.5 3.5a2 2 0 0 1 3 3L8 18z"/><path d="M14.5 5.5l3 3"/>';
  P.j2erase = '<path d="M20 20H9L3.5 14.5a2 2 0 0 1 0-2.8l8-8a2 2 0 0 1 2.8 0l6 6a2 2 0 0 1 0 2.8L12 19"/>';
  P.j2bulb = '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.2 1 2.1h5c0-.9.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>';
  P.j2check = '<path d="M4 12.5l5 5L20 6.5"/>';
  P.j2stat = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
  P.j2share = '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>';

  const CSS = `
.tile .j2-wb{flex:1 1 0;min-width:0;min-height:34px;border:0;background:rgba(255,255,255,.2);color:#fff;font:inherit;font-size:13px;padding:2px 6px;text-align:left;line-height:1.2;transition:transform .12s,background .2s;touch-action:manipulation}
.tile .j2-wb:active{transform:scale(.93)}
.tile .j2-wb.ok{background:#2e9e45}
.tile .j2-wb.no{background:#c0392b}
.tile .j2-wb.dim{opacity:.45}
.j2-wr{display:flex;gap:6px;width:100%;margin-top:auto;padding-bottom:26px;box-sizing:border-box}
.j2-wg{display:grid;grid-template-columns:1fr 1fr;gap:5px;width:100%;margin-top:auto;padding-bottom:24px;box-sizing:border-box}
.j2q-do{display:grid;gap:8px;margin-top:10px}
.j2q-do button{min-height:48px;padding:8px 14px;border:0;background:var(--panel);color:var(--fg);text-align:left;font:inherit;font-size:16px;transition:transform .12s,background .25s}
.j2q-do button:active{transform:scale(.98)}
.j2q-do button.ok{background:#2e9e45;color:#fff}
.j2q-do button.no{background:#c0392b;color:#fff}
.j2-h .app-head{padding-top:26px}
.j2-h .app-title{font-size:38px}
.j2-sub{font-size:13px;color:var(--sub);margin:-2px 0 0 0}
.j2-root{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.j2-ov{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;animation:j2fade .3s ease-out}
.j2-ov[hidden]{display:none}
@keyframes j2fade{from{opacity:0}}
.j2-ov .j2-t{font-size:40px;font-weight:200;line-height:1.1}
.j2-ov .j2-s{color:var(--sub);font-size:15px;line-height:1.4;max-width:320px}
.j2-btn{min-height:50px;min-width:170px;padding:0 22px;border:0;background:var(--accent);color:#fff;font-size:17px;font-weight:600;transition:transform .12s}
.j2-btn:active{transform:scale(.96)}
.j2-btn.o{background:transparent;border:2px solid var(--fg);color:var(--fg)}
.j2-conf{position:absolute;left:0;top:0;width:9px;height:14px;pointer-events:none;z-index:30;will-change:transform}
/* ---------- sudoku ---------- */
.j2sd-hud{flex:none;display:flex;align-items:baseline;gap:14px;padding:0 10px 6px;font-size:14px;color:var(--sub)}
.j2sd-hud b{color:var(--fg);font-weight:300;font-size:28px;font-variant-numeric:tabular-nums}
.j2sd-hud .r{margin-left:auto}
.j2sd-wrap{flex:none;display:flex;justify-content:center;padding:0 8px}
.j2sd{width:min(100%,50vh);aspect-ratio:1/1;display:grid;grid-template-columns:repeat(9,1fr);grid-template-rows:repeat(9,1fr);gap:0;background:#101010;border:2px solid rgba(255,255,255,.6);touch-action:manipulation;-webkit-user-select:none;user-select:none}
.j2sd-c{position:relative;box-sizing:border-box;border-right:1px solid rgba(255,255,255,.16);border-bottom:1px solid rgba(255,255,255,.16);background:#101010;display:grid;place-items:center;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}
.j2sd-c.alt{background:#1b1b1b}
.j2sd-c.br{border-right:2px solid rgba(255,255,255,.6)}
.j2sd-c.bb{border-bottom:2px solid rgba(255,255,255,.6)}
.j2sd-c::after{content:'';position:absolute;inset:0;background:var(--accent);opacity:0;transition:opacity .15s;pointer-events:none}
.j2sd-c.hl::after{opacity:.2}
.j2sd-c.same::after{opacity:.5}
.j2sd-c.sel::after{opacity:1}
.j2sd-v{position:relative;z-index:1;font-size:min(7.2vw,3.7vh);font-weight:300;line-height:1;color:var(--accent);filter:brightness(1.5)}
.j2sd-c.giv .j2sd-v{color:var(--fg);font-weight:500;filter:none}
.j2sd-c.sel .j2sd-v,.j2sd-c.same .j2sd-v{color:#fff;filter:none}
.j2sd-c.err .j2sd-v{color:#ff5d5d;filter:none}
.j2sd-c.bad{animation:j2bad .5s}
.j2sd-c.bad .j2sd-v{color:#ff5d5d;filter:none}
@keyframes j2bad{0%,100%{transform:none}20%,60%{transform:translateX(-3px)}40%,80%{transform:translateX(3px)}}
.j2sd-n{position:absolute;inset:1px;z-index:1;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);pointer-events:none}
.j2sd-n i{font-style:normal;font-size:min(2.7vw,1.4vh);line-height:1;display:grid;place-items:center;color:var(--sub)}
.j2sd-c.sel .j2sd-n i,.j2sd-c.same .j2sd-n i{color:#fff}
.j2sd-c.pop .j2sd-v{animation:j2pop .22s cubic-bezier(.2,1.6,.4,1)}
@keyframes j2pop{from{transform:scale(.3);opacity:0}}
.j2sd-c.w{animation:j2wave .65s ease-out backwards;animation-delay:var(--d,0ms)}
@keyframes j2wave{0%{transform:scale(1)}35%{transform:scale(1.22);background:var(--accent);z-index:3}100%{transform:scale(1)}}
.j2sd-tools{flex:none;display:flex;gap:6px;padding:8px 8px 0}
.j2sd-tools button{flex:1;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:0;background:var(--panel);color:var(--fg);font-size:11px;padding:2px 0;transition:background .15s,transform .1s}
.j2sd-tools button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.j2sd-tools button:active{transform:scale(.94)}
.j2sd-tools button.on{background:var(--accent);color:#fff}
.j2sd-pad{flex:none;display:grid;grid-template-columns:repeat(9,1fr);gap:3px;padding:6px 8px 8px}
.j2sd-pad button{position:relative;height:64px;border:0;background:var(--panel);color:var(--fg);font-size:28px;font-weight:300;padding:0;transition:transform .1s,opacity .2s,background .15s}
.j2sd-pad button:active{transform:scale(.9);background:var(--accent);color:#fff}
.j2sd-pad button small{position:absolute;right:3px;bottom:2px;font-size:10px;color:var(--sub);line-height:1}
.j2sd-pad button.full{opacity:.25}
.j2sd-pad.pen button{color:var(--accent);filter:brightness(1.4)}
/* ---------- quiz ---------- */
.j2q{position:absolute;inset:0;display:flex;flex-direction:column;padding:0 18px 16px;overflow-y:auto;overflow-x:hidden}
.j2q-hero{display:flex;align-items:center;gap:16px;margin:4px 0 14px}
.j2q-big{flex:none;width:96px;height:96px;background:var(--accent);display:grid;place-items:center;font-size:64px;font-weight:200;color:#fff;animation:j2float 3.6s ease-in-out infinite}
@keyframes j2float{50%{transform:translateY(-6px) rotate(-4deg)}}
.j2q-st{font-size:14px;color:var(--sub);line-height:1.5}
.j2q-st b{color:var(--fg);font-weight:300;font-size:26px;margin-right:4px}
.j2q-go{min-height:64px;border:0;background:var(--accent);color:#fff;font-size:22px;font-weight:300;text-align:left;padding:0 18px;display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;transition:transform .12s}
.j2q-go:active{transform:scale(.97)}
.j2q-go small{font-size:13px;opacity:.85}
.j2q-go.o{background:var(--panel)}
.j2q-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.j2q-chip{min-height:44px;padding:0 14px;border:2px solid var(--line,#444);background:transparent;color:var(--fg);font-size:14px;transition:background .15s,border-color .15s}
.j2q-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.j2q-lbl{font-size:13px;color:var(--sub);margin-top:14px}
.j2q-top{flex:none;display:flex;align-items:center;gap:14px;margin-bottom:10px}
.j2q-ring{position:relative;flex:none;width:68px;height:68px}
.j2q-ring svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.j2q-ring circle{fill:none;stroke-width:6}
.j2q-ring .bg{stroke:rgba(255,255,255,.14)}
.j2q-ring .fg{stroke:var(--accent);stroke-dasharray:176;stroke-dashoffset:0;stroke-linecap:butt;animation:j2ring linear forwards}
.j2q-ring.low .fg{stroke:#ff5d5d}
@keyframes j2ring{to{stroke-dashoffset:176}}
.j2q-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:24px;font-weight:300}
.j2q-info{flex:1;font-size:14px;color:var(--sub);line-height:1.35}
.j2q-info b{color:var(--fg);font-size:26px;font-weight:300}
.j2q-streak{color:#ffb020;font-weight:600}
.j2q-cat{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);filter:brightness(1.4);font-weight:600}
.j2q-q{font-size:22px;font-weight:300;line-height:1.28;margin:4px 0 14px;min-height:84px;animation:j2qin .35s cubic-bezier(.2,.9,.3,1)}
@keyframes j2qin{from{opacity:0;transform:translateX(30px)}}
.j2q-a{display:flex;flex-direction:column;gap:8px}
.j2q-o{position:relative;min-height:58px;display:flex;align-items:center;gap:12px;padding:6px 14px;border:0;background:var(--panel);color:var(--fg);font-size:17px;text-align:left;line-height:1.2;animation:j2qin .35s cubic-bezier(.2,.9,.3,1) backwards;transition:background .2s,transform .12s,opacity .25s}
.j2q-o:active{transform:scale(.98)}
.j2q-o i{flex:none;width:28px;height:28px;display:grid;place-items:center;border:2px solid rgba(255,255,255,.35);font-style:normal;font-size:13px;font-weight:600}
.j2q-o.ok{background:#2e9e45;color:#fff;animation:j2ok .5s}
.j2q-o.no{background:#d63d3d;color:#fff;animation:j2bad .5s}
.j2q-o.dim{opacity:.45}
@keyframes j2ok{40%{transform:scale(1.04)}}
.j2q-ex{margin-top:12px;padding:12px 14px;background:rgba(255,255,255,.07);border-left:4px solid var(--accent);font-size:15px;line-height:1.4;animation:j2qin .3s ease-out}
.j2q-ex b{display:block;font-size:13px;font-weight:600;margin-bottom:2px}
.j2q-next{margin-top:12px;min-height:54px;border:0;background:var(--accent);color:#fff;font-size:18px;font-weight:600;animation:j2qin .3s ease-out}
.j2q-pts{position:absolute;right:18px;top:96px;font-size:26px;font-weight:600;color:#7be08f;pointer-events:none;z-index:5}
.j2q-day{display:block;width:100%;text-align:left;border:0;background:var(--panel);color:var(--fg);padding:12px 14px;font-size:16px;line-height:1.3}
.j2q-day small{display:block;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--sub);margin-bottom:4px}
/* duel */
.j2d{position:absolute;inset:0;display:flex;flex-direction:column}
.j2d-half{flex:1;min-height:0;display:flex;flex-direction:column;padding:8px 12px 6px;background:var(--bg);overflow:hidden}
.j2d-half.rot{transform:rotate(180deg);background:#0d0d0d;padding-bottom:34px}
.j2d-sc{flex:none;display:flex;justify-content:space-between;font-size:13px;color:var(--sub)}
.j2d-sc b{color:var(--fg);font-weight:300;font-size:20px}
.j2d-q{flex:none;font-size:17px;font-weight:300;line-height:1.22;margin:2px 0 6px;min-height:42px;max-height:84px;overflow:hidden}
.j2d-a{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:6px}
.j2d-a button{border:0;background:var(--panel);color:var(--fg);font-size:15px;line-height:1.15;padding:4px 8px;min-height:50px;transition:background .2s,opacity .25s,transform .1s;overflow:hidden}
.j2d-a button:active{transform:scale(.97)}
.j2d-a button.mine{background:var(--accent);color:#fff}
.j2d-a button.ok{background:#2e9e45;color:#fff}
.j2d-a button.no{background:#d63d3d;color:#fff}
.j2d-a button.lock{opacity:.5}
.j2d-ex{flex:none;font-size:12px;color:var(--sub);line-height:1.3;height:32px;overflow:hidden;margin-top:4px}
.j2d-mid{flex:none;height:58px;background:#000;display:flex;align-items:center;gap:10px;padding:0 12px;border-top:1px solid #333;border-bottom:1px solid #333;position:relative}
.j2d-bar{position:absolute;left:0;top:0;height:4px;width:100%;background:var(--accent);transform-origin:0 0;animation:j2bar linear forwards}
@keyframes j2bar{to{transform:scaleX(0)}}
.j2d-mid span{flex:1;text-align:center;font-size:14px;color:var(--sub)}
.j2d-mid button{min-height:44px;padding:0 16px;border:0;background:var(--accent);color:#fff;font-size:16px;font-weight:600}
.j2d-mid .x{background:transparent;border:2px solid #666;color:var(--fg);min-width:44px;padding:0}
/* ---------- cuvânt ---------- */
.j2w-board{flex:none;display:flex;flex-direction:column;gap:6px;align-items:center;margin:4px 0 6px}
.j2w-row{display:flex;gap:6px}
.j2w-t{width:max(30px,min(52px,13.5vw,calc((100dvh - 470px) / 6 - 6px)));height:max(30px,min(52px,13.5vw,calc((100dvh - 470px) / 6 - 6px)));display:grid;place-items:center;border:2px solid #3d3d3d;font-size:28px;font-weight:600;text-transform:uppercase;color:var(--fg);will-change:transform}
.j2w-t.f{border-color:#8a8a8a}
.j2w-t.c{background:#3a9d4c;border-color:#3a9d4c;color:#fff}
.j2w-t.p{background:#c99a1e;border-color:#c99a1e;color:#fff}
.j2w-t.a{background:#2c2c2c;border-color:#2c2c2c;color:#aaa}
.j2w-row.shake{animation:j2bad .5s}
.j2w-note{flex:none;text-align:center;font-size:12px;color:var(--sub);margin-bottom:4px;min-height:16px}
.j2w-kb{flex:none;display:flex;flex-direction:column;gap:6px;padding:0 4px 8px;margin-top:auto}
.j2w-kr{display:flex;gap:4px;justify-content:center}
.j2w-k{flex:1;max-width:44px;min-width:0;height:max(40px,min(54px,6.6dvh));border:0;background:#3a3a3a;color:var(--fg);font-size:17px;font-weight:600;text-transform:uppercase;padding:0;transition:background .3s,transform .1s}
.j2w-k:active{transform:scale(.9)}
.j2w-k.dia{background:#2e2e2e}
.j2w-k.w{flex:1.7;max-width:64px;font-size:14px}
.j2w-k.c{background:#3a9d4c;color:#fff}.j2w-k.p{background:#c99a1e;color:#fff}.j2w-k.a{background:#1d1d1d;color:#666}
.j2w-k svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8}
.j2w-bars{width:100%;max-width:300px;display:flex;flex-direction:column;gap:5px;text-align:left}
.j2w-bar{display:flex;align-items:center;gap:8px;font-size:13px}
.j2w-bar i{display:block;height:20px;min-width:22px;background:#555;color:#fff;font-style:normal;text-align:right;padding:0 6px;line-height:20px;transform-origin:0 0;animation:j2grow .7s cubic-bezier(.2,.9,.3,1) backwards}
.j2w-bar i.me{background:#3a9d4c}
@keyframes j2grow{from{transform:scaleX(0)}}
.j2w-nums{display:flex;gap:18px;justify-content:center}
.j2w-nums div{font-size:12px;color:var(--sub)}
.j2w-nums b{display:block;font-size:34px;font-weight:200;color:var(--fg)}
.j2w-mini{display:grid;gap:3px}
.j2w-mini i{display:block;aspect-ratio:1/1;background:rgba(255,255,255,.18)}
.j2w-mini i.c{background:#3a9d4c}.j2w-mini i.p{background:#c99a1e}.j2w-mini i.a{background:rgba(0,0,0,.45)}
`;
  document.head.append(h('style', {}, CSS));

  // ---------- unelte comune ----------
  const pad2 = n => String(n).padStart(2, '0');
  const fmtT = s => pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Întrebarea zilei cu răspunsuri amestecate determinist; răspunsul se păstrează în prefs.quizZi
  const quizZi = () => {
    const d = dayNum(), qd = BANK[(d * 37) % BANK.length];
    const ord = [0, 1, 2, 3];
    let sd = d * 2654435761 % 4294967296;
    for (let i = 3; i > 0; i--) { sd = (sd * 1103515245 + 12345) % 2147483648; const j = sd % (i + 1); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    const z = prefs.quizZi && prefs.quizZi.d === d ? prefs.quizZi : null;
    return { qd, ord, z, d };
  };
  const quizRaspunde = k => {
    const { d, z } = quizZi();
    if (z) return z;
    const ok = k === 0;
    const prev = prefs.quizZi;
    const serie = ok ? ((prev && prev.d === d - 1 && prev.ok ? prev.serie : (prefs.quizZiSerie && prefs.quizZiSerie.l === d - 1 ? prefs.quizZiSerie.n : 0)) + 1) : 0;
    prefs.quizZi = { d, k, ok, serie };
    if (ok) prefs.quizZiSerie = { l: d, n: serie };
    savePrefs();
    return prefs.quizZi;
  };
  const dayNum = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const svg = (p, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}">${p}</svg>`;
  const COL = ['#ff5d5d', '#ffb020', '#7be08f', '#4cc2ff', '#c77dff', '#ffffff'];
  function confetti(host, n = 40) {
    const r = host.getBoundingClientRect();
    const cx = r.width / 2, cy = r.height * 0.4;
    for (let i = 0; i < n; i++) {
      const el = h('span', { class: 'j2-conf', style: { background: COL[i % COL.length] } });
      host.append(el);
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 120;
      const an = el.animate([
        { transform: `translate(${cx}px,${cy}px) rotate(0)`, opacity: 1 },
        { transform: `translate(${cx + dx}px,${cy + dy}px) rotate(${rnd(720)}deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${cx + dx * 1.2}px,${cy + dy + 260}px) rotate(${rnd(900)}deg)`, opacity: 0 },
      ], { duration: 1400 + rnd(700), easing: 'cubic-bezier(.2,.7,.4,1)' });
      an.onfinish = () => el.remove();
    }
  }
  const keyOn = (st, fn) => {
    st.key = e => { if (st.vis && !e.ctrlKey && !e.metaKey && !e.altKey && fn(e)) e.preventDefault(); };
  };

  // =====================================================================
  // SUDOKU
  // =====================================================================
  const POP = new Uint8Array(512);
  for (let i = 1; i < 512; i++) POP[i] = POP[i >> 1] + (i & 1);
  const RW = i => (i / 9) | 0, CL = i => i % 9, BX = i => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);
  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const s = [];
    for (let j = 0; j < 81; j++) if (j !== i && (RW(j) === RW(i) || CL(j) === CL(i) || BX(j) === BX(i))) s.push(j);
    PEERS.push(s);
  }
  // Numără soluțiile (până la `limit`) cu MRV pe măști de biți. `random` amestecă ordinea cifrelor (pentru generare).
  function solve(g, limit, random) {
    const rows = new Array(9).fill(0), cols = new Array(9).fill(0), bxs = new Array(9).fill(0);
    const a = g.slice();
    for (let i = 0; i < 81; i++) if (a[i]) {
      const b = 1 << (a[i] - 1);
      if ((rows[RW(i)] | cols[CL(i)] | bxs[BX(i)]) & b) return { n: 0, sol: null };
      rows[RW(i)] |= b; cols[CL(i)] |= b; bxs[BX(i)] |= b;
    }
    let n = 0, sol = null;
    const rec = () => {
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!a[i]) {
        const m = ~(rows[RW(i)] | cols[CL(i)] | bxs[BX(i)]) & 511, c = POP[m];
        if (c < bc) { bc = c; best = i; bm = m; if (c <= 1) break; }
      }
      if (best < 0) { n++; if (!sol) sol = a.slice(); return n >= limit; }
      if (bc === 0) return false;
      const ds = [];
      for (let d = 0; d < 9; d++) if (bm & (1 << d)) ds.push(d);
      if (random) shuffle(ds);
      const r = RW(best), c = CL(best), b = BX(best);
      for (const d of ds) {
        const bit = 1 << d;
        a[best] = d + 1; rows[r] |= bit; cols[c] |= bit; bxs[b] |= bit;
        if (rec()) return true;
        a[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; bxs[b] &= ~bit;
      }
      return false;
    };
    rec();
    return { n, sol };
  }
  const DIFFS = [
    { n: 'ușor', clues: 40 }, { n: 'mediu', clues: 34 }, { n: 'greu', clues: 29 }, { n: 'expert', clues: 25 },
  ];
  function genPuzzle(diff) {
    const sol = solve(new Array(81).fill(0), 1, true).sol;
    const p = sol.slice();
    let clues = 81;
    const t0 = performance.now();
    for (const i of shuffle([...Array(81).keys()])) {
      if (clues <= DIFFS[diff].clues || performance.now() - t0 > 1400) break;
      const v = p[i];
      p[i] = 0;
      if (solve(p, 2).n !== 1) p[i] = v; else clues--;
    }
    return { sol, giv: p };
  }

  function sudokuApp() {
    const S = { diff: 1, sol: [], giv: [], val: [], nt: [], hist: [], sel: -1, pencil: false, secs: 0, hints: 0, done: false };
    const cells = [], vis = { on: false };
    let tick = 0, ovEl, hudT, hudD, hudH, padBtns = [], toolPen, boardEl, padEl, rootEl, busy = false;

    const save = () => {
      prefs.sudokuSave = { d: S.diff, s: S.sol.join(''), g: S.giv.join(''), v: S.val.join(''), n: S.nt.slice(), t: S.secs, h: S.hints, done: S.done };
      savePrefs();
    };
    const load = () => {
      const s = prefs.sudokuSave;
      if (!s || !s.s || s.s.length !== 81) return false;
      S.diff = s.d; S.sol = [...s.s].map(Number); S.giv = [...s.g].map(Number); S.val = [...s.v].map(Number);
      S.nt = s.n.slice(); S.secs = s.t || 0; S.hints = s.h || 0; S.done = !!s.done; S.hist = []; S.sel = -1;
      return true;
    };
    const conflict = i => {
      const v = S.val[i];
      if (!v) return false;
      return PEERS[i].some(j => S.val[j] === v);
    };
    const paint = () => {
      const sv = S.sel >= 0 ? S.val[S.sel] : 0;
      for (let i = 0; i < 81; i++) {
        const c = cells[i], v = S.val[i];
        let cls = 'j2sd-c' + ((BX(i) % 2) ? ' alt' : '') + (CL(i) % 3 === 2 && CL(i) < 8 ? ' br' : '') + (RW(i) % 3 === 2 && RW(i) < 8 ? ' bb' : '');
        if (S.giv[i]) cls += ' giv';
        if (S.sel >= 0) {
          if (i === S.sel) cls += ' sel';
          else if (sv && v === sv) cls += ' same';
          else if (PEERS[S.sel].includes(i)) cls += ' hl';
        }
        if (conflict(i)) cls += ' err';
        if (c._bad) cls += ' bad';
        c.className = cls;
        if (c._v !== v) { c.v.textContent = v || ''; c._v = v; }
        const nm = v ? 0 : S.nt[i];
        if (c._n !== nm) {
          c._n = nm;
          c.n.innerHTML = nm ? [...Array(9).keys()].map(d => `<i>${nm & (1 << d) ? d + 1 : ''}</i>`).join('') : '';
        }
      }
      const cnt = new Array(10).fill(0);
      S.val.forEach(v => { if (v) cnt[v]++; });
      padBtns.forEach((b, k) => { const left = 9 - cnt[k + 1]; b.s.textContent = left > 0 ? left : ''; b.b.classList.toggle('full', left <= 0); });
      hudD.textContent = DIFFS[S.diff].n;
      hudH.textContent = S.hints;
      hudT.textContent = fmtT(S.secs);
      padEl.classList.toggle('pen', S.pencil);
      toolPen.classList.toggle('on', S.pencil);
    };
    const popCell = i => { const c = cells[i]; c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 260); };
    const wave = (idx, step = 45) => {
      idx.forEach((i, k) => {
        const c = cells[i];
        c.style.setProperty('--d', k * step + 'ms');
        c.classList.remove('w'); void c.offsetWidth; c.classList.add('w');
        setTimeout(() => c.classList.remove('w'), 650 + k * step);
      });
    };
    const house = (type, i) => {
      const r = RW(i), c = CL(i), b = BX(i), out = [];
      for (let j = 0; j < 81; j++) if ((type === 0 && RW(j) === r) || (type === 1 && CL(j) === c) || (type === 2 && BX(j) === b)) out.push(j);
      return out;
    };
    const houseOk = idx => { const s = new Set(idx.map(j => S.val[j])); return !s.has(0) && s.size === 9 && idx.every(j => S.val[j] === S.sol[j]); };
    const afterPlace = i => {
      popCell(i);
      let waved = false;
      for (let t = 0; t < 3; t++) {
        const hs = house(t, i);
        if (houseOk(hs)) {
          const start = hs.indexOf(i);
          wave(hs.slice().sort((a, b) => Math.abs(hs.indexOf(a) - start) - Math.abs(hs.indexOf(b) - start)));
          waved = true;
        }
      }
      if (waved) { sfx('notify'); vibrate(15); }
      if (S.val.every((v, k) => v === S.sol[k])) win();
    };
    const win = () => {
      S.done = true; S.sel = -1; paint(); save();
      const bests = prefs.sudokuBest || (prefs.sudokuBest = {});
      const prev = bests[S.diff], rec = !prev || S.secs < prev;
      if (rec) bests[S.diff] = S.secs;
      prefs.sudokuWins = (prefs.sudokuWins || 0) + 1;
      savePrefs();
      wave([...Array(81).keys()].sort((a, b) => (RW(a) + CL(a)) - (RW(b) + CL(b))), 22);
      sfx('unlock'); vibrate([30, 40, 30, 40, 80]);
      setTimeout(() => {
        ovEl.replaceChildren(
          h('div', { class: 'j2-t' }, 'rezolvat!'),
          h('div', { class: 'j2-s' }, `${DIFFS[S.diff].n} · ${fmtT(S.secs)}` + (S.hints ? ` · ${S.hints} indicii` : '') + (rec ? ' · timp record!' : (prev ? ` · cel mai bun: ${fmtT(prev)}` : ''))),
          h('button', { class: 'j2-btn', onclick: () => chooseDiff(true) }, 'joc nou'),
          h('button', { class: 'j2-btn o', onclick: () => { ovEl.hidden = true; } }, 'vezi tabla'));
        ovEl.hidden = false;
        confetti(ovEl, 50);
      }, 1500);
    };
    const select = i => { S.sel = i; paint(); };
    const setDigit = d => {
      const i = S.sel;
      if (i < 0 || S.giv[i] || S.done) { if (i < 0) toast('alege întâi o căsuță'); return; }
      if (S.pencil) {
        if (S.val[i]) return;
        S.hist.push({ i, v: 0, n: S.nt[i], p: [] });
        S.nt[i] ^= 1 << (d - 1);
        paint(); save();
        return;
      }
      if (S.val[i] === d) { eraseCell(); return; }
      const ent = { i, v: S.val[i], n: S.nt[i], p: [] };
      for (const j of PEERS[i]) if (S.nt[j] & (1 << (d - 1))) { ent.p.push([j, S.nt[j]]); S.nt[j] &= ~(1 << (d - 1)); }
      S.val[i] = d; S.nt[i] = 0;
      S.hist.push(ent);
      paint(); save();
      afterPlace(i);
    };
    const eraseCell = () => {
      const i = S.sel;
      if (i < 0 || S.giv[i] || S.done) return;
      if (!S.val[i] && !S.nt[i]) return;
      S.hist.push({ i, v: S.val[i], n: S.nt[i], p: [] });
      S.val[i] = 0; S.nt[i] = 0;
      paint(); save();
    };
    const undo = () => {
      const e = S.hist.pop();
      if (!e || S.done) { toast('nimic de anulat'); return; }
      S.val[e.i] = e.v; S.nt[e.i] = e.n;
      e.p.forEach(([j, n]) => { S.nt[j] = n; });
      S.sel = e.i; paint(); save();
    };
    const hint = () => {
      if (S.done) return;
      let i = S.sel;
      if (i < 0 || S.giv[i] || S.val[i] === S.sol[i]) {
        const cand = [];
        for (let k = 0; k < 81; k++) if (S.val[k] !== S.sol[k]) cand.push(k);
        if (!cand.length) return;
        i = cand[rnd(cand.length)];
      }
      S.hist.push({ i, v: S.val[i], n: S.nt[i], p: [] });
      S.val[i] = S.sol[i]; S.nt[i] = 0; S.hints++; S.sel = i;
      for (const j of PEERS[i]) S.nt[j] &= ~(1 << (S.sol[i] - 1));
      paint(); save(); sfx('open');
      afterPlace(i);
    };
    const check = () => {
      if (S.done) return;
      const bad = [];
      for (let i = 0; i < 81; i++) if (S.val[i] && S.val[i] !== S.sol[i]) bad.push(i);
      if (!bad.length) {
        const left = S.val.filter(v => !v).length;
        toast(left ? 'până acum totul e corect' : 'totul e corect');
        sfx('notify');
        return;
      }
      bad.forEach(i => { cells[i]._bad = true; });
      paint(); vibrate([20, 30, 20]); sfx('close');
      toast(bad.length === 1 ? 'o cifră e greșită' : bad.length + ' cifre sunt greșite');
      setTimeout(() => { bad.forEach(i => { cells[i]._bad = false; }); paint(); }, 1800);
    };
    const newGame = diff => {
      if (busy) return;
      busy = true;
      ovEl.replaceChildren(h('div', { class: 'j2-t' }, 'se generează…'), anim.dots());
      ovEl.hidden = false;
      setTimeout(() => {
        const g = genPuzzle(diff);
        S.diff = diff; S.sol = g.sol; S.giv = g.giv.slice(); S.val = g.giv.slice();
        S.nt = new Array(81).fill(0); S.hist = []; S.sel = -1; S.secs = 0; S.hints = 0; S.done = false; S.pencil = false;
        paint(); save();
        ovEl.hidden = true; busy = false;
        wave([...Array(81).keys()], 8);
      }, 60);
    };
    const chooseDiff = force => {
      const go = () => sheet('dificultate', DIFFS.map((d, k) => ({ label: `${d.n} · ${d.clues} indicii` + (prefs.sudokuBest?.[k] ? ` · record ${fmtT(prefs.sudokuBest[k])}` : ''), run: () => newGame(k) })));
      const started = !S.done && S.val.some((v, i) => v && !S.giv[i]);
      if (!force && started) confirmBox('joc nou?', 'Jocul curent se pierde.', 'da').then(ok => { if (ok) go(); });
      else go();
    };
    const move = (dx, dy) => {
      let i = S.sel < 0 ? 40 : S.sel;
      const r = Math.min(8, Math.max(0, RW(i) + dy)), c = Math.min(8, Math.max(0, CL(i) + dx));
      select(r * 9 + c);
    };
    const onKey = e => {
      const k = e.key;
      if (/^[1-9]$/.test(k)) { setDigit(+k); return true; }
      if (k === 'Backspace' || k === 'Delete' || k === '0') { eraseCell(); return true; }
      if (k === 'ArrowUp') { move(0, -1); return true; }
      if (k === 'ArrowDown') { move(0, 1); return true; }
      if (k === 'ArrowLeft') { move(-1, 0); return true; }
      if (k === 'ArrowRight') { move(1, 0); return true; }
      if (k === 'n' || k === 'N') { S.pencil = !S.pencil; paint(); return true; }
      if ((k === 'z' || k === 'Z')) { undo(); return true; }
      return false;
    };

    const build = el => {
      el.classList.add('j2-h');
      const hd = appHead('JOCURI', 'sudoku');
      hudD = h('span', {}, ''); hudT = h('b', {}, '00:00'); hudH = h('b', { style: { fontSize: '20px' } }, '0');
      const hud = h('div', { class: 'j2sd-hud' }, hudT, hudD, h('span', { class: 'r' }, 'indicii '), hudH);
      hud.querySelector('.r').append(hudH);
      boardEl = h('div', { class: 'j2sd' });
      for (let i = 0; i < 81; i++) {
        const v = h('span', { class: 'j2sd-v' }), n = h('span', { class: 'j2sd-n' });
        const c = h('div', { class: 'j2sd-c', onpointerdown: e => { e.preventDefault(); select(i); } }, n, v);
        c.v = v; c.n = n; c._v = -1; c._n = -1; c._bad = false;
        cells.push(c); boardEl.append(c);
      }
      const mkTool = (icon, label, run) => h('button', { onclick: run, html: svg(P[icon]) + `<span>${label}</span>` });
      toolPen = mkTool('j2pencil', 'creion', () => { S.pencil = !S.pencil; paint(); });
      const tools = h('div', { class: 'j2sd-tools' },
        mkTool('j2undo', 'anulează', undo), toolPen, mkTool('j2erase', 'șterge', eraseCell), mkTool('j2bulb', 'indiciu', hint));
      padEl = h('div', { class: 'j2sd-pad' });
      for (let d = 1; d <= 9; d++) {
        const s = h('small', {}, '');
        const b = h('button', { onclick: () => setDigit(d), 'aria-label': 'cifra ' + d }, String(d), s);
        padBtns.push({ b, s }); padEl.append(b);
      }
      ovEl = h('div', { class: 'j2-ov', hidden: true });
      rootEl = h('div', { class: 'j2-root', style: { overflowY: 'auto' } }, hud, h('div', { class: 'j2sd-wrap' }, boardEl), tools, padEl, ovEl);
      el.append(hd.el, rootEl, appbar([
        { icon: 'refresh', label: 'joc nou', run: () => chooseDiff(false) },
        { icon: 'j2check', label: 'verifică', run: check },
        { icon: 'gauge', label: 'statistici', run: () => {
          const b = prefs.sudokuBest || {};
          sheet('statistici', [
            { label: `jocuri câștigate: ${prefs.sudokuWins || 0}` },
            ...DIFFS.map((d, k) => ({ label: `${d.n}: ${b[k] ? 'record ' + fmtT(b[k]) : '—'}` })),
          ]);
        } },
      ]));
      if (!load()) { for (let i = 0; i < 81; i++) { S.val[i] = 0; S.giv[i] = 0; S.sol[i] = 0; S.nt[i] = 0; } paint(); newGame(1); }
      else { paint(); if (S.done) { S.done = true; } }
    };
    return {
      build,
      show() {
        vis.on = true; window.addEventListener('keydown', st0.key);
        clearInterval(tick);
        tick = setInterval(() => { if (!S.done && !busy && S.sol[0]) { S.secs++; hudT.textContent = fmtT(S.secs); if (S.secs % 5 === 0) save(); } }, 1000);
        if (S.sol[0] && !S.done) wave([...Array(81).keys()], 6);
      },
      hide() { vis.on = false; window.removeEventListener('keydown', st0.key); clearInterval(tick); if (S.sol[0]) save(); },
      kill() { clearInterval(tick); window.removeEventListener('keydown', st0.key); },
      onKey,
      get S() { return S; },
    };
  }
  const st0 = {};
  register({
    id: 'sudoku', name: 'Sudoku', icon: 'j2sudoku', color: '#0050ef',
    build(el, st) { st.g = sudokuApp(); st0.key = e => { if (st.vis && !e.ctrlKey && !e.metaKey && !e.altKey && st.g.onKey(e)) e.preventDefault(); }; st.g.build(el); },
    show(el, st) { st.vis = true; st.g.show(); },
    hide(el, st) { st.vis = false; st.g.hide(); },
    kill(st) { st.g?.kill(); },
    live(L) {
      const s = prefs.sudokuSave;
      L.tile.querySelector('.badge') && (L.tile.querySelector('.badge').textContent = '');
      if (!s || !s.s) {
        L.hasBack = false;
        if (L.size === 's') return;
        L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:12px 14px 0';
        L.front.replaceChildren(h('div', { class: 'mid' }, 'sudoku'), h('div', { class: 'small' }, '4 niveluri · note · indicii'),
          h('div', { class: 'j2-wr' }, h('button', { class: 'w-btn j2-wb', style: { textAlign: 'center' }, onclick: e => { e.stopPropagation(); vibrate?.(8); openApp('sudoku'); } }, 'joc nou')));
        return;
      }
      let tot = 0, fill = 0;
      for (let i = 0; i < 81; i++) if (s.g[i] === '0') { tot++; if (s.v[i] !== '0') fill++; }
      const pct = tot ? Math.round(fill / tot * 100) : 100;
      if (L.size === 's') { L.hasBack = false; return; }
      L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:12px 14px 0';
      L.back.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0';
      if (s.done) {
        L.front.replaceChildren(h('div', { class: 'mid' }, 'sudoku'), h('div', { class: 'big' }, '✓'), h('div', { class: 'small' }, `rezolvat · ${fmtT(s.t)}`));
      } else {
        L.front.replaceChildren(h('div', { class: 'mid' }, 'sudoku în curs'), h('div', { class: 'big' }, pct + '%'), h('div', { class: 'small' }, `${DIFFS[s.d].n} · ${fmtT(s.t)}`),
          h('div', { class: 'bar' }, h('i', { style: { width: pct + '%' } })));
      }
      const g = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(9,1fr)', gap: '1px', width: L.size === 'w' ? '86px' : '78%', maxWidth: '110px' } });
      for (let i = 0; i < 81; i++) g.append(h('i', { style: { display: 'block', aspectRatio: '1/1', background: s.g[i] !== '0' ? '#fff' : s.v[i] !== '0' ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.14)' } }));
      L.back.replaceChildren(g);
      L.hasBack = true;
      L.front.append(h('div', { class: 'j2-wr' }, h('button', { class: 'w-btn j2-wb', style: { textAlign: 'center' }, onclick: e => { e.stopPropagation(); vibrate?.(8); openApp('sudoku'); } }, s.done ? 'joc nou' : 'continuă')));
    },
  });

  // =====================================================================
  // ȘTII? — banca de întrebări (răspunsul corect e primul; ordinea se amestecă la joc)
  // =====================================================================
  const CATS = { isr: 'istoria României', geo: 'geografia României', lum: 'lumea', sti: 'știință', lit: 'literatură', spo: 'sport', nat: 'natură', fil: 'cinema' };
  const BANK = [];
  const Q = (c, q, a, b, d, e, x) => BANK.push({ c, q, o: [a, b, d, e], x });
  // --- istoria României ---
  Q('isr', 'Cine a realizat în 1600 prima unire a Țării Românești, Moldovei și Transilvaniei?', 'Mihai Viteazul', 'Ștefan cel Mare', 'Vlad Țepeș', 'Mircea cel Bătrân', 'Mihai Viteazul a stăpânit cele trei țări doar câteva luni, dar gestul a rămas simbol al unității.');
  Q('isr', 'În ce an s-a făcut Unirea Principatelor Române sub Alexandru Ioan Cuza?', '1859', '1821', '1877', '1918', 'Cuza a fost ales domn atât în Moldova (5 ianuarie), cât și în Țara Românească (24 ianuarie 1859).');
  Q('isr', 'Cine a fost primul rege al României?', 'Carol I', 'Ferdinand I', 'Carol al II-lea', 'Alexandru Ioan Cuza', 'Carol I a fost încoronat rege în 1881 și a domnit până în 1914.');
  Q('isr', 'În ce an a fost proclamată independența de stat a României?', '1877', '1859', '1866', '1918', 'Independența a fost proclamată în Parlament la 9 mai 1877 și câștigată pe câmpul de luptă în războiul de la 1877–1878.');
  Q('isr', 'În ce oraș s-a proclamat Unirea Transilvaniei cu România la 1 Decembrie 1918?', 'Alba Iulia', 'Cluj', 'Sibiu', 'Brașov', 'Marea Adunare Națională de la Alba Iulia a votat unirea; de aceea ziua națională a României e 1 Decembrie.');
  Q('isr', 'Ce domnitor a purtat porecla „Țepeș”?', 'Vlad al III-lea', 'Mircea cel Bătrân', 'Radu cel Frumos', 'Neagoe Basarab', 'Vlad al III-lea, fiul lui Vlad Dracul, era numit Țepeș după felul în care își pedepsea dușmanii.');
  Q('isr', 'Pe cine a învins Ștefan cel Mare la Vaslui, în 1475?', 'Oastea otomană', 'Oastea poloneză', 'Oastea maghiară', 'Tătarii', 'La Podul Înalt, lângă Vaslui, Ștefan a obținut una dintre cele mai mari victorii creștine asupra otomanilor.');
  Q('isr', 'În ce an a început Revoluția Română care a pus capăt regimului comunist?', '1989', '1977', '1985', '1991', 'Revoluția a început la Timișoara în decembrie 1989 și s-a extins în toată țara.');
  Q('isr', 'În ce oraș au început evenimentele Revoluției din decembrie 1989?', 'Timișoara', 'București', 'Cluj', 'Iași', 'Pornind de la sprijinul pentru pastorul László Tőkés, protestele din Timișoara au aprins revoluția.');
  Q('isr', 'Cine a fost conducătorul comunist al României între 1965 și 1989?', 'Nicolae Ceaușescu', 'Gheorghe Gheorghiu-Dej', 'Ion Antonescu', 'Petru Groza', 'Nicolae Ceaușescu a fost înlăturat de la putere în decembrie 1989.');
  Q('isr', 'Cine a condus revoluția din 1821 în Țara Românească?', 'Tudor Vladimirescu', 'Avram Iancu', 'Horea', 'Nicolae Bălcescu', 'Tudor Vladimirescu a condus ridicarea pandurilor, un prim pas spre încheierea domniilor fanariote.');
  Q('isr', 'În ce an a devenit România membră a NATO?', '2004', '1999', '2007', '2012', 'România a aderat la NATO în martie 2004.');
  Q('isr', 'În ce an a intrat România în Uniunea Europeană?', '2007', '2004', '2000', '2010', 'România și Bulgaria au aderat la UE la 1 ianuarie 2007.');
  Q('isr', 'Ce eveniment din 23 august 1944 a schimbat soarta României în război?', 'Ieșirea din alianța cu Germania', 'Intrarea în război alături de Axă', 'Semnarea Trianonului', 'Abdicarea lui Carol al II-lea', 'Regele Mihai l-a arestat pe Ion Antonescu, iar România s-a alăturat Aliaților.');
  Q('isr', 'Care a fost capitala Țării Românești pe vremea lui Vlad Țepeș?', 'Târgoviște', 'Brașov', 'Craiova', 'Ploiești', 'Târgoviște a fost reședință domnească multe decenii; Turnul Chindiei se mai vede și azi.');
  Q('isr', 'Regina Maria a României a fost nepoata cărei regine?', 'Victoria a Marii Britanii', 'Elisabeta a II-a', 'Maria Tereza', 'Ecaterina cea Mare', 'Maria de Edinburgh era nepoata reginei Victoria și soția regelui Ferdinand I.');
  Q('isr', 'Cine era regele României la Marea Unire din 1918?', 'Ferdinand I', 'Carol I', 'Mihai I', 'Carol al II-lea', 'Ferdinand a fost numit „Întregitorul”, iar în 1922 a fost încoronat la Alba Iulia.');
  Q('isr', 'Cum se numea regele dac învins de împăratul Traian?', 'Decebal', 'Burebista', 'Oroles', 'Dromichaites', 'Decebal s-a sinucis în 106 d.Hr., iar Dacia a devenit provincie romană.');
  Q('isr', 'Ce monument din Roma înfățișează războaiele dacice?', 'Columna lui Traian', 'Colosseumul', 'Panteonul', 'Arcul lui Constantin', 'Scenele sculptate pe columnă sunt o sursă de informații despre daci.');
  Q('isr', 'În ce an a intrat România în Primul Război Mondial?', '1916', '1914', '1918', '1920', 'România a declarat război Austro-Ungariei în august 1916, de partea Antantei.');
  Q('isr', 'La ce bătălie din 1917 se leagă expresia „Pe aici nu se trece!”?', 'Mărășești', 'Podul Înalt', 'Călugăreni', 'Posada', 'În vara anului 1917, armata română a oprit ofensiva germană la Mărășești.');
  Q('isr', 'Cine a scris „Descriptio Moldaviae”, o descriere a Moldovei?', 'Dimitrie Cantemir', 'Miron Costin', 'Grigore Ureche', 'Ion Neculce', 'Dimitrie Cantemir a fost domnitor al Moldovei și om de știință, membru al Academiei din Berlin.');
  Q('isr', 'Ce domnitor este asociat cu stilul „brâncovenesc” din arhitectură?', 'Constantin Brâncoveanu', 'Matei Basarab', 'Vasile Lupu', 'Șerban Cantacuzino', 'Brâncoveanu a domnit între 1688 și 1714, când a fost executat la Istanbul.');
  Q('isr', 'Ce conducători au condus răscoala țăranilor români din Transilvania din 1784?', 'Horea, Cloșca și Crișan', 'Avram Iancu și Axente Sever', 'Gelu și Glad', 'Mircea și Vlad', 'Răscoala lui Horea a cerut drepturi pentru iobagii români din Munții Apuseni.');
  Q('isr', 'Cum este numit Avram Iancu, conducător în Revoluția de la 1848?', 'Crăișorul Munților', 'Regele Moților', 'Vulturul Carpaților', 'Domnul Țării', 'Avram Iancu a condus moții în Munții Apuseni în timpul revoluției din Transilvania.');
  Q('isr', 'Unde a învins Mihai Viteazul oastea otomană în 1595?', 'Călugăreni', 'Rovine', 'Vaslui', 'Putna', 'Bătălia de la Călugăreni (23 august 1595) a fost una dintre marile victorii ale lui Mihai Viteazul.');
  Q('isr', 'Ce domnitor al Moldovei a domnit aproape 47 de ani, între 1457 și 1504?', 'Ștefan cel Mare', 'Alexandru cel Bun', 'Petru Rareș', 'Vasile Lupu', 'Ștefan a fost canonizat de Biserica Ortodoxă și a ridicat zeci de biserici și mănăstiri.');
  Q('isr', 'Cine a fost învins de Mircea cel Bătrân la Rovine în 1394?', 'Sultanul Baiazid I', 'Regele Sigismund', 'Hanul Tătar', 'Împăratul Carol Quintul', 'Bătălia de la Rovine a oprit pentru o vreme înaintarea otomană spre nord.');
  Q('isr', 'Ce mănăstire din Bucovina e supranumită „Capela Sixtină a Estului”?', 'Voroneț', 'Putna', 'Sucevița', 'Agapia', 'Voroneț e celebră pentru albastrul de Voroneț și scena Judecății de Apoi pictată pe fațadă.');
  Q('isr', 'În ce an a fost fondată cea mai veche universitate modernă din România, la Iași?', '1860', '1700', '1900', '1948', 'Universitatea din Iași a fost inaugurată în 1860, în timpul domniei lui Cuza.');
  Q('isr', 'În ce oraș se află sediul Guvernului României, în Piața Victoriei?', 'București', 'Cluj-Napoca', 'Iași', 'Timișoara', 'Palatul Victoria, construit în prima jumătate a secolului XX, adăpostește Guvernul României.');
  // --- geografia României ---
  Q('geo', 'Care este cel mai înalt vârf din România?', 'Moldoveanu', 'Omu', 'Negoiu', 'Parâng', 'Vârful Moldoveanu din Munții Făgăraș are 2544 m.');
  Q('geo', 'În ce mare se varsă Dunărea, pe teritoriul României?', 'Marea Neagră', 'Marea Adriatică', 'Marea Mediterană', 'Marea Baltică', 'Delta Dunării e formată în apropiere de Tulcea și e rezervație a biosferei.');
  Q('geo', 'Cu câte țări se învecinează România?', '5', '3', '4', '6', 'România se învecinează cu Ucraina, Republica Moldova, Bulgaria, Serbia și Ungaria.');
  Q('geo', 'Ce râu străbate București?', 'Dâmbovița', 'Olt', 'Mureș', 'Siret', 'Dâmbovița traversează capitala, iar în trecut orașul a fost numit „Micul Paris”.');
  Q('geo', 'Ce șosea montană celebră traversează Munții Făgăraș?', 'Transfăgărășanul', 'Transalpina', 'Transrarăului', 'Valea Oltului', 'Transfăgărășanul a fost construit în anii ’70 și urcă până la 2042 m.');
  Q('geo', 'În ce oraș se află Palatul Culturii?', 'Iași', 'Cluj-Napoca', 'Oradea', 'Sibiu', 'Palatul Culturii din Iași, inaugurat în 1925, e în stil neogotic.');
  Q('geo', 'În ce oraș se află Castelul Peleș?', 'Sinaia', 'Brașov', 'Predeal', 'Bran', 'Peleșul a fost reședința de vară a regelui Carol I.');
  Q('geo', 'Ce castel din Brașov este asociat cu legenda lui Dracula?', 'Bran', 'Corvin', 'Peleș', 'Râșnov', 'Castelul Bran e vizitat de mii de turiști atrași de legenda lui Dracula.');
  Q('geo', 'Cum se numește moneda României?', 'Leul', 'Euro', 'Forintul', 'Dinarul', 'Un leu are 100 de bani; moneda a fost denominată în 2005.');
  Q('geo', 'În ce județ se află Salina Turda?', 'Cluj', 'Alba', 'Mureș', 'Sibiu', 'Mina de sare Turda a fost amenajată ca parc subteran, cu roată panoramică și barcă.');
  Q('geo', 'Ce oraș din județul Mureș, cu Turnul cu Ceas, are centrul istoric în patrimoniul UNESCO?', 'Sighișoara', 'Făgăraș', 'Alba Iulia', 'Mediaș', 'Centrul istoric al Sighișoarei e în patrimoniul UNESCO din 1999.');
  Q('geo', 'Unde se află „Cimitirul Vesel”, cu cruci colorate și versuri umoristice?', 'Săpânța', 'Sighet', 'Vișeu', 'Baia Mare', 'Crucile pictate de Stan Ioan Pătraș din Săpânța, Maramureș, sunt vizitate din toată lumea.');
  Q('geo', 'Ce lanț muntos înconjoară Transilvania, străbătând țara în formă de arc?', 'Carpații', 'Alpii', 'Pirineii', 'Balcanii', 'Carpații Meridionali, Orientali și Occidentali formează o buclă prin centrul țării.');
  Q('geo', 'Care e cel mai mare lac natural din România, un complex lagunar?', 'Razim', 'Roșu', 'Sfânta Ana', 'Techirghiol', 'Complexul Razim–Sinoe se află în sudul Deltei Dunării.');
  Q('geo', 'Ce oraș a fost primul din Europa continentală cu iluminat stradal electric (1884)?', 'Timișoara', 'Arad', 'Sibiu', 'Craiova', 'Evenimentul din 1884 a făcut din Timișoara un pionier european al electrificării.');
  Q('geo', 'Care e cel mai important port al României la Marea Neagră?', 'Constanța', 'Galați', 'Mangalia', 'Tulcea', 'Portul Constanța este unul dintre cele mai mari porturi din bazinul Mării Negre.');
  Q('geo', 'Ce zonă geografică se află între Dunăre și Marea Neagră?', 'Dobrogea', 'Bărăgan', 'Banat', 'Oltenia', 'Dobrogea e o regiune cu istorie veche, populată încă din vremea grecilor.');
  Q('geo', 'În ce lanț muntos se află Vârful Omu, cu cea mai înaltă stație meteo din țară?', 'Bucegi', 'Retezat', 'Rodna', 'Ceahlău', 'Vârful Omu (2505 m) din Bucegi are una dintre cele mai înalte cabane din România.');
  Q('geo', 'Ce peșteră din Apuseni adăpostește un ghețar subteran?', 'Scărișoara', 'Peștera Urșilor', 'Peștera Muierii', 'Peștera Ialomiței', 'Gheața din Scărișoara are mii de ani și e una dintre cele mai mari peșteri-ghețar din Europa.');
  Q('geo', 'În ce județ se află Lacul Roșu, format în 1837 printr-o alunecare de teren?', 'Harghita', 'Brașov', 'Covasna', 'Suceava', 'Prăbușirea unui versant a barat valea unui pârâu, iar apa a format lacul, aproape de Cheile Bicazului.');
  Q('geo', 'Ce râu străbate Cluj-Napoca?', 'Someșul Mic', 'Mureșul', 'Crișul', 'Argeșul', 'Someșul Mic izvorăște din Apuseni și curge prin Cluj.');
  Q('geo', 'Ce câmpie se întinde în sud-estul țării?', 'Bărăganul', 'Câmpia Tisei', 'Câmpia Transilvaniei', 'Câmpia Moldovei', 'Bărăganul e una dintre cele mai productive zone agricole din România.');
  Q('geo', 'Ce oraș din Transilvania a fost numit Hermannstadt de sași?', 'Sibiu', 'Brașov', 'Sighișoara', 'Mediaș', 'Sibiu a fost Capitală Culturală Europeană în 2007.');
  Q('geo', 'Cum se numește celebra stațiune de pe litoral aflată lângă Constanța?', 'Mamaia', 'Vama Veche', 'Eforie', 'Neptun', 'Mamaia e cea mai cunoscută stațiune de pe litoralul românesc.');
  Q('geo', 'Ce clădire din București e considerată, ca suprafață, a doua clădire administrativă din lume după Pentagon?', 'Palatul Parlamentului', 'Casa Presei Libere', 'Ateneul Român', 'Palatul Victoria', 'Palatul Parlamentului a fost construit în perioada comunistă și are mii de încăperi.');
  Q('geo', 'Unde se află vulcanii noroioși, un fenomen natural rar?', 'Buzău', 'Hunedoara', 'Mehedinți', 'Maramureș', 'Vulcanii noroioși de la Berca emit gaze și noroi rece.');
  // --- lume (istorie și geografie) ---
  Q('lum', 'Care este capitala Australiei?', 'Canberra', 'Sydney', 'Melbourne', 'Perth', 'Canberra a fost aleasă drept compromis între Sydney și Melbourne.');
  Q('lum', 'Care este capitala Canadei?', 'Ottawa', 'Toronto', 'Montréal', 'Vancouver', 'Ottawa se află în provincia Ontario, pe malul râului Ottawa.');
  Q('lum', 'Care este capitala Braziliei?', 'Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador', 'Brasília a fost construită în anii ’50 și inaugurată în 1960.');
  Q('lum', 'Care este capitala Turciei?', 'Ankara', 'Istanbul', 'Izmir', 'Antalya', 'Istanbulul e cel mai mare oraș, dar capitala e Ankara din 1923.');
  Q('lum', 'Care este capitala Elveției?', 'Berna', 'Zürich', 'Geneva', 'Basel', 'Berna e sediul guvernului federal elvețian.');
  Q('lum', 'Care este capitala Egiptului?', 'Cairo', 'Alexandria', 'Luxor', 'Giza', 'Cairo se află pe Nil, aproape de piramidele din Giza.');
  Q('lum', 'Care este capitala Japoniei?', 'Tokyo', 'Kyoto', 'Osaka', 'Hiroshima', 'Tokyo a fost numită Edo până în 1868.');
  Q('lum', 'Care este capitala Portugaliei?', 'Lisabona', 'Porto', 'Madrid', 'Faro', 'Lisabona e așezată pe estuarul râului Tejo.');
  Q('lum', 'Care este capitala Poloniei?', 'Varșovia', 'Cracovia', 'Gdańsk', 'Poznań', 'Varșovia a fost reconstruită după distrugerile din cel de-al Doilea Război Mondial.');
  Q('lum', 'Care este capitala Argentinei?', 'Buenos Aires', 'Santiago', 'Montevideo', 'Lima', 'Buenos Aires e orașul tangoului.');
  Q('lum', 'Care este capitala Kenyei?', 'Nairobi', 'Mombasa', 'Addis Abeba', 'Kampala', 'Nairobi are un parc național chiar lângă oraș.');
  Q('lum', 'Care este capitala Norvegiei?', 'Oslo', 'Bergen', 'Stockholm', 'Helsinki', 'Oslo e situat la capătul unui fiord.');
  Q('lum', 'Care este cel mai mare ocean?', 'Pacificul', 'Atlanticul', 'Indian', 'Arctic', 'Oceanul Pacific acoperă aproape o treime din suprafața Pământului.');
  Q('lum', 'Care este cel mai înalt munte din lume?', 'Everest', 'K2', 'Mont Blanc', 'Kilimanjaro', 'Everestul din Himalaya are 8849 m.');
  Q('lum', 'Care este cel mai mare deșert cald din lume?', 'Sahara', 'Gobi', 'Kalahari', 'Atacama', 'Sahara acoperă mare parte din nordul Africii.');
  Q('lum', 'Care este cel mai întins continent?', 'Asia', 'Africa', 'America de Nord', 'Europa', 'Asia are peste 44 de milioane de km².');
  Q('lum', 'Care e cea mai întinsă țară din lume ca suprafață?', 'Rusia', 'Canada', 'China', 'SUA', 'Rusia se întinde pe 11 fusuri orare.');
  Q('lum', 'Care e cea mai mică țară din lume?', 'Vatican', 'Monaco', 'San Marino', 'Liechtenstein', 'Vaticanul are sub 1 km² și e înconjurat de Roma.');
  Q('lum', 'Ce țară are forma unei cizme?', 'Italia', 'Grecia', 'Spania', 'Croația', 'Peninsula Italică seamănă cu o cizmă care lovește Sicilia.');
  Q('lum', 'Pe ce râu se află orașul Cairo?', 'Nil', 'Tigru', 'Eufrat', 'Congo', 'Egiptul antic a trăit din inundațiile Nilului.');
  Q('lum', 'Pe ce continent se află Egiptul?', 'Africa', 'Asia', 'Europa', 'America de Sud', 'Egiptul are și Peninsula Sinai, care ține de Asia.');
  Q('lum', 'Cine a fost primul om care a pășit pe Lună, în 1969?', 'Neil Armstrong', 'Buzz Aldrin', 'Iuri Gagarin', 'John Glenn', 'La Apollo 11, Armstrong a coborât primul din modulul lunar.');
  Q('lum', 'În ce an a căzut Zidul Berlinului?', '1989', '1961', '1975', '1991', 'Zidul căzut la 9 noiembrie 1989 a deschis drumul reunificării Germaniei.');
  Q('lum', 'În ce an s-a încheiat Al Doilea Război Mondial?', '1945', '1939', '1918', '1950', 'Războiul s-a încheiat în Europa în mai 1945 și în Asia în septembrie 1945.');
  Q('lum', 'În ce an a început Revoluția Franceză?', '1789', '1776', '1815', '1848', 'Căderea Bastiliei, la 14 iulie 1789, e simbolul ei.');
  Q('lum', 'În ce an a ajuns Cristofor Columb în America?', '1492', '1453', '1517', '1600', 'Columb a debarcat în insulele Bahamas la 12 octombrie 1492.');
  Q('lum', 'În ce an s-a scufundat Titanicul?', '1912', '1905', '1920', '1898', 'Titanicul s-a ciocnit de un aisberg în noaptea de 14 spre 15 aprilie 1912.');
  Q('lum', 'Unde se află piramidele de la Giza?', 'Egipt', 'Mexic', 'Peru', 'Sudan', 'Piramida lui Keops e cea mai mare dintre ele.');
  Q('lum', 'În ce țară se află Marele Zid?', 'China', 'India', 'Japonia', 'Mongolia', 'Marele Zid Chinezesc a fost construit și refăcut de-a lungul a sute de ani.');
  Q('lum', 'Cum se numea cetatea incașă din Anzi, vizitată azi de turiști?', 'Machu Picchu', 'Chichén Itzá', 'Angkor', 'Petra', 'Machu Picchu e în Peru, la aproape 2400 m altitudine.');
  Q('lum', 'În ce oraș se află Turnul Eiffel?', 'Paris', 'Londra', 'Roma', 'Bruxelles', 'Turnul a fost construit pentru Expoziția Universală din 1889.');
  Q('lum', 'În ce țară se află Taj Mahal?', 'India', 'Pakistan', 'Iran', 'Turcia', 'Taj Mahal, din Agra, e un mausoleu din marmură albă.');
  Q('lum', 'Ce strâmtoare desparte Europa de Asia la Istanbul?', 'Bosfor', 'Gibraltar', 'Dardanele', 'Manica', 'Bosforul leagă Marea Neagră de Marea Marmara.');
  Q('lum', 'Ce țară are Muntele Fuji ca simbol?', 'Japonia', 'Coreea', 'China', 'Thailanda', 'Fuji e un vulcan activ, dar a erupt ultima dată în 1707.');
  Q('lum', 'Ce oraș e celebru pentru clădirea Operei cu acoperiș în formă de pânze?', 'Sydney', 'Auckland', 'Melbourne', 'Singapore', 'Opera din Sydney a fost deschisă în 1973.');
  Q('lum', 'Cine a inventat tiparul cu litere mobile în Europa, în secolul al XV-lea?', 'Johannes Gutenberg', 'Leonardo da Vinci', 'Galileo Galilei', 'Isaac Newton', 'Biblia lui Gutenberg e prima carte importantă tipărită cu litere mobile în Europa.');
  Q('lum', 'Ce lider a condus mișcarea nonviolentă pentru independența Indiei?', 'Mahatma Gandhi', 'Nelson Mandela', 'Jawaharlal Nehru', 'Martin Luther King', 'India și-a câștigat independența de Marea Britanie în 1947.');
  Q('lum', 'În ce an a fost adoptată Declarația de Independență a SUA?', '1776', '1812', '1865', '1620', 'Declarația a fost adoptată la 4 iulie 1776.');
  Q('lum', 'Ce frați au făcut primul zbor cu avion cu motor, în 1903?', 'Frații Wright', 'Frații Montgolfier', 'Frații Lumière', 'Frații Grimm', 'Zborul a avut loc la Kitty Hawk, în Carolina de Nord.');
  Q('lum', 'Ce organizație internațională a fost fondată în 1945 pentru pace?', 'ONU', 'UE', 'NATO', 'OPEC', 'Organizația Națiunilor Unite a fost înființată după al Doilea Război Mondial.');
  Q('lum', 'Ce oraș a fost distrus de erupția Vezuviului în anul 79?', 'Pompei', 'Roma', 'Atena', 'Cartagina', 'Cenușa a conservat Pompeiul aproape intact.');
  Q('lum', 'Ce comandant francez a pierdut bătălia de la Waterloo, în 1815?', 'Napoleon Bonaparte', 'Ludovic al XIV-lea', 'Charles de Gaulle', 'Robespierre', 'După Waterloo, Napoleon a fost exilat pe insula Sfânta Elena.');
  Q('lum', 'În ce an a căzut Imperiul Roman de Apus?', '476', '1453', '1066', '800', 'Ultimul împărat de Apus, Romulus Augustulus, a fost detronat în 476.');
  Q('lum', 'Care este cea mai populată țară din lume, începând cu 2023?', 'India', 'China', 'SUA', 'Indonezia', 'India a depășit China ca număr de locuitori în 2023.');
  // --- știință ---
  Q('sti', 'Care este simbolul chimic al aurului?', 'Au', 'Ag', 'Fe', 'Go', 'Au vine din latinescul aurum.');
  Q('sti', 'Care este simbolul chimic al fierului?', 'Fe', 'Fi', 'F', 'Ir', 'Fe vine din latinescul ferrum.');
  Q('sti', 'Care este simbolul chimic al sodiului?', 'Na', 'So', 'S', 'Sd', 'Na vine din latinescul natrium.');
  Q('sti', 'Care este formula chimică a apei?', 'H₂O', 'CO₂', 'O₂', 'NaCl', 'O moleculă de apă are doi atomi de hidrogen și unul de oxigen.');
  Q('sti', 'Care este planeta roșie a Sistemului Solar?', 'Marte', 'Venus', 'Jupiter', 'Mercur', 'Culoarea vine de la oxidul de fier din solul marțian.');
  Q('sti', 'Care este cea mai mare planetă din Sistemul Solar?', 'Jupiter', 'Saturn', 'Neptun', 'Pământ', 'Jupiter are o masă de peste două ori mai mare decât a tuturor celorlalte planete la un loc.');
  Q('sti', 'Care este cea mai apropiată planetă de Soare?', 'Mercur', 'Venus', 'Marte', 'Pământ', 'Mercur face o rotație în jurul Soarelui în 88 de zile.');
  Q('sti', 'Câte planete are Sistemul Solar?', '8', '7', '9', '10', 'Pluto a fost reclasificat în 2006 ca planetă pitică.');
  Q('sti', 'Care planetă e cunoscută pentru inelele sale spectaculoase?', 'Saturn', 'Uranus', 'Marte', 'Venus', 'Inelele lui Saturn sunt făcute din gheață și bucăți de rocă.');
  Q('sti', 'Ce gaz formează cea mai mare parte din atmosfera Pământului?', 'Azotul', 'Oxigenul', 'Dioxidul de carbon', 'Hidrogenul', 'Azotul reprezintă aproximativ 78% din aer.');
  Q('sti', 'Câte oase are corpul unui om adult?', '206', '106', '306', '256', 'Un nou-născut are mai multe oase, dar unele se sudează cu timpul.');
  Q('sti', 'Care este cel mai mare organ al corpului uman?', 'Pielea', 'Ficatul', 'Plămânii', 'Intestinul', 'Pielea acoperă în jur de 2 m² la un adult.');
  Q('sti', 'Câte camere are inima umană?', '4', '2', '3', '6', 'Două atrii și doi ventriculi.');
  Q('sti', 'Ce vitamină produce corpul când pielea primește lumina soarelui?', 'D', 'C', 'A', 'B12', 'Vitamina D ajută la fixarea calciului în oase.');
  Q('sti', 'Câți cromozomi are o celulă umană obișnuită?', '46', '23', '48', '64', 'Avem 23 de perechi de cromozomi.');
  Q('sti', 'Cine a descoperit penicilina?', 'Alexander Fleming', 'Louis Pasteur', 'Robert Koch', 'Marie Curie', 'Fleming a observat în 1928 că un mucegai oprea dezvoltarea bacteriilor.');
  Q('sti', 'Cine a formulat legea atracției universale, după legenda cu mărul?', 'Isaac Newton', 'Albert Einstein', 'Galileo Galilei', 'Nikola Tesla', 'Newton a publicat legea gravitației în „Principia” (1687).');
  Q('sti', 'Cine a dezvoltat teoria relativității?', 'Albert Einstein', 'Niels Bohr', 'Stephen Hawking', 'Max Planck', 'Einstein a publicat teoria relativității restrânse în 1905.');
  Q('sti', 'Ce om de știință a creat tabelul periodic al elementelor în 1869?', 'Dmitri Mendeleev', 'Marie Curie', 'Antoine Lavoisier', 'Ernest Rutherford', 'Mendeleev a lăsat locuri libere pentru elemente încă nedescoperite.');
  Q('sti', 'Cine a descoperit radiul, împreună cu soțul ei?', 'Marie Curie', 'Rosalind Franklin', 'Ada Lovelace', 'Lise Meitner', 'Marie Curie a primit două premii Nobel, la fizică și la chimie.');
  Q('sti', 'Cine a fost primul om în spațiu, în 1961?', 'Iuri Gagarin', 'Neil Armstrong', 'Alan Shepard', 'Valentina Tereșkova', 'Gagarin a făcut o orbită în jurul Pământului, la bordul navei Vostok 1.');
  Q('sti', 'Cu ce unitate se măsoară forța?', 'Newton', 'Joule', 'Watt', 'Pascal', 'Un newton e forța care dă unui kilogram o accelerație de 1 m/s².');
  Q('sti', 'Cu ce unitate se măsoară frecvența?', 'Hertz', 'Volt', 'Amper', 'Ohm', 'Un hertz înseamnă o oscilație pe secundă.');
  Q('sti', 'Cât este aproximativ viteza luminii în vid?', '300 000 km/s', '30 000 km/s', '3 000 km/s', '3 000 000 km/s', 'Lumina Soarelui ajunge la noi în aproximativ 8 minute.');
  Q('sti', 'Care este cel mai dur mineral natural?', 'Diamantul', 'Cuarțul', 'Oțelul', 'Granitul', 'Diamantul are duritatea 10 pe scara Mohs.');
  Q('sti', 'Care este cel mai ușor element chimic?', 'Hidrogenul', 'Heliul', 'Litiul', 'Oxigenul', 'Hidrogenul e și cel mai răspândit element din Univers.');
  Q('sti', 'Ce particulă a atomului are sarcină electrică negativă?', 'Electronul', 'Protonul', 'Neutronul', 'Fotonul', 'Electronii se rotesc în jurul nucleului.');
  Q('sti', 'Ce gaz absorb plantele din aer pentru fotosinteză?', 'Dioxid de carbon', 'Oxigen', 'Azot', 'Heliu', 'În fotosinteză, plantele produc glucoză și eliberează oxigen.');
  Q('sti', 'La ce temperatură fierbe apa la nivelul mării?', '100 °C', '90 °C', '120 °C', '212 °C', 'Pe munte, unde presiunea e mai mică, apa fierbe la o temperatură mai joasă.');
  Q('sti', 'Câte culori principale are curcubeul?', '7', '5', '6', '8', 'Roșu, portocaliu, galben, verde, albastru, indigo, violet.');
  Q('sti', 'Câți biți are un octet?', '8', '4', '16', '10', 'Un octet (byte) are 8 biți.');
  Q('sti', 'Ce se întâmplă cu sunetul în vid?', 'Nu se propagă', 'Se aude mai tare', 'Își schimbă culoarea', 'Se aude la fel', 'Sunetul are nevoie de un mediu, ca aerul sau apa.');
  Q('sti', 'Ce pionier român al aviației a decolat în 1906, lângă Paris, cu un aparat propriu, fără catapultă?', 'Traian Vuia', 'Aurel Vlaicu', 'Henri Coandă', 'Hermann Oberth', 'Traian Vuia a decolat cu un aparat fără catapultă sau rampă, în martie 1906.');
  Q('sti', 'Ce cercetător român a primit Premiul Nobel pentru Medicină în 1974?', 'George Emil Palade', 'Victor Babeș', 'Ana Aslan', 'Nicolae Paulescu', 'Palade a studiat structura celulei și rolul ribozomilor.');
  Q('sti', 'Care român e considerat pionier al aviației cu reacție, prin efectul care îi poartă numele?', 'Henri Coandă', 'Aurel Vlaicu', 'Traian Vuia', 'Petrache Poenaru', 'Efectul Coandă descrie tendința unui jet de a se lipi de o suprafață curbă.');
  Q('sti', 'Ce savant român a izolat în 1921 pancreina, un extract pancreatic cu efect antidiabetic?', 'Nicolae Paulescu', 'Gheorghe Marinescu', 'Ion Cantacuzino', 'Constantin Levaditi', 'Nicolae Paulescu e considerat unul dintre pionierii cercetării diabetului.');
  Q('sti', 'Ce pionier român al aviației a construit avioanele „Vlaicu I” și „Vlaicu II”?', 'Aurel Vlaicu', 'Traian Vuia', 'Henri Coandă', 'Petrache Poenaru', 'Aurel Vlaicu a murit în 1913, într-un accident aviatic.');
  Q('sti', 'Ce eclipsă are loc când Luna trece între Soare și Pământ?', 'Eclipsă de Soare', 'Eclipsă de Lună', 'Solstițiu', 'Echinocțiu', 'Umbra Lunii cade atunci pe o zonă mică a Pământului.');
  Q('sti', 'Ce instrument folosea Galileo Galilei pentru a observa sateliții lui Jupiter?', 'Luneta', 'Microscopul', 'Sextantul', 'Barometrul', 'În 1610 a descoperit patru dintre sateliții lui Jupiter.');
  Q('sti', 'Ce metal e lichid la temperatura camerei?', 'Mercurul', 'Plumbul', 'Staniul', 'Zincul', 'Mercurul se folosea la termometrele clasice.');
  Q('sti', 'Ce organ pompează sângele în tot corpul?', 'Inima', 'Ficatul', 'Rinichiul', 'Stomacul', 'Inima bate de aproximativ 100 000 de ori pe zi.');
  // --- literatură ---
  Q('lit', 'Cine a scris poemul „Luceafărul”?', 'Mihai Eminescu', 'George Coșbuc', 'Lucian Blaga', 'Tudor Arghezi', 'Luceafărul a fost publicat în 1883, în almanahul „România Jună”, la Viena.');
  Q('lit', 'Cine a scris „Amintiri din copilărie”?', 'Ion Creangă', 'Ioan Slavici', 'Mihail Sadoveanu', 'Petre Ispirescu', 'Ion Creangă își povestește copilăria petrecută la Humulești.');
  Q('lit', 'Cine este autorul piesei „O scrisoare pierdută”?', 'I. L. Caragiale', 'Vasile Alecsandri', 'Camil Petrescu', 'Mihail Sebastian', 'Piesa satirizează lumea politică a micii burghezii, cu Nae Cațavencu și Zaharia Trahanache.');
  Q('lit', 'Cine a scris romanul „Ion”?', 'Liviu Rebreanu', 'Marin Preda', 'Mircea Eliade', 'George Călinescu', 'Romanul „Ion” (1920) e considerat primul roman modern românesc.');
  Q('lit', 'Cine a scris romanul „Baltagul”?', 'Mihail Sadoveanu', 'Liviu Rebreanu', 'Ionel Teodoreanu', 'Cezar Petrescu', 'Vitoria Lipan își caută soțul dispărut în munți.');
  Q('lit', 'Cine a scris romanul „Moromeții”?', 'Marin Preda', 'Mihail Sadoveanu', 'Eugen Barbu', 'Zaharia Stancu', 'Romanul urmărește viața familiei lui Ilie Moromete.');
  Q('lit', 'Cine a scris „Povestea lui Harap-Alb”?', 'Ion Creangă', 'Petre Ispirescu', 'Ioan Slavici', 'Mihai Eminescu', 'Povestea apare în 1877 și este un basm cult.');
  Q('lit', 'Cine a scris „Moara cu noroc”?', 'Ioan Slavici', 'Ion Creangă', 'Liviu Rebreanu', 'Duiliu Zamfirescu', 'Nuvela urmărește căderea morală a lui Ghiță, cârciumar.');
  Q('lit', 'Cine a scris „Pădurea spânzuraților”?', 'Liviu Rebreanu', 'Camil Petrescu', 'Mircea Eliade', 'Marin Preda', 'Romanul e inspirat de soarta fratelui scriitorului, Emil Rebreanu.');
  Q('lit', 'Cine a scris romanul „Maitreyi”?', 'Mircea Eliade', 'Mihail Sebastian', 'Emil Cioran', 'Mateiu Caragiale', 'Maitreyi e inspirat din experiența lui Eliade în India.');
  Q('lit', 'Cine a scris volumul „Flori de mucegai”?', 'Tudor Arghezi', 'George Bacovia', 'Ion Barbu', 'Ștefan Augustin Doinaș', 'Arghezi a publicat „Flori de mucegai” în 1931.');
  Q('lit', 'Cine a scris volumul de poezii „Plumb”?', 'George Bacovia', 'Lucian Blaga', 'Ion Pillat', 'Octavian Goga', 'Bacovia e poetul simbolist al plumbului și al ploii.');
  Q('lit', 'Cine a scris drama „Meșterul Manole”?', 'Lucian Blaga', 'Vasile Alecsandri', 'Ion Barbu', 'Camil Petrescu', 'Piesa preia legenda zidirii mănăstirii de la Curtea de Argeș.');
  Q('lit', 'Cine a scris „Ultima noapte de dragoste, întâia noapte de război”?', 'Camil Petrescu', 'Mihail Sebastian', 'Anton Holban', 'Hortensia Papadat-Bengescu', 'Romanul e un exemplu de proză modernă analitică.');
  Q('lit', 'Cine a scris piesa „Cântăreața cheală”?', 'Eugen Ionescu', 'I. L. Caragiale', 'Mihail Sebastian', 'Marin Sorescu', 'Eugen Ionescu (Ionesco) e unul dintre fondatorii teatrului absurdului.');
  Q('lit', 'Cine a scris poemul „Nunta Zamfirei”?', 'George Coșbuc', 'Mihai Eminescu', 'Octavian Goga', 'Vasile Alecsandri', 'Coșbuc e numit și „poetul țărănimii”.');
  Q('lit', 'Cine a scris romanul „De două mii de ani”?', 'Mihail Sebastian', 'Mircea Eliade', 'Camil Petrescu', 'Emil Cioran', 'Cartea a apărut în 1934, cu prefață de Nae Ionescu.');
  Q('lit', 'Cine a scris versurile imnului național „Deșteaptă-te, române!”?', 'Andrei Mureșanu', 'Vasile Alecsandri', 'Mihai Eminescu', 'Nicolae Bălcescu', 'Poezia a fost scrisă în 1848, iar muzica e de Anton Pann.');
  Q('lit', 'Ce scriitor român de origine a primit Premiul Nobel pentru Literatură în 2009?', 'Herta Müller', 'Ana Blandiana', 'Mircea Cărtărescu', 'Norman Manea', 'Herta Müller, născută în Banat, scrie în limba germană.');
  Q('lit', 'Cine a scris trilogia „Orbitor”?', 'Mircea Cărtărescu', 'Nichita Stănescu', 'Norman Manea', 'Gabriel Liiceanu', 'Cărtărescu e unul dintre cei mai traduși scriitori români contemporani.');
  Q('lit', 'Ce baladă populară românească e despre o oaie care își anunță stăpânul că va fi ucis?', 'Miorița', 'Mănăstirea Argeșului', 'Toma Alimoș', 'Corbea', 'Balada Miorița a fost culeasă de Alecu Russo.');
  Q('lit', 'Cine a scris romanul „Craii de Curtea-Veche”?', 'Mateiu Caragiale', 'I. L. Caragiale', 'Ionel Teodoreanu', 'Liviu Rebreanu', 'Mateiu, fiul lui I. L. Caragiale, a lucrat la roman zeci de ani.');
  Q('lit', 'Cine a scris nuvela „Alexandru Lăpușneanu”?', 'Costache Negruzzi', 'Alexandru Odobescu', 'Ion Neculce', 'Nicolae Filimon', 'Nuvela e despre domnitorul Moldovei, cunoscut pentru cruzimea sa.');
  Q('lit', 'Cine a scris „Hamlet”?', 'William Shakespeare', 'Charles Dickens', 'Molière', 'Goethe', 'Hamlet, prinț al Danemarcei, a fost scrisă în jurul anului 1600.');
  Q('lit', 'Cine a scris „Don Quijote”?', 'Miguel de Cervantes', 'Lope de Vega', 'Dante', 'Victor Hugo', 'Romanul din 1605 e adesea considerat primul roman modern.');
  Q('lit', 'Cine a scris „Micul Prinț”?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Albert Camus', 'Victor Hugo', 'Micul Prinț a apărut în 1943 și a fost tradus în sute de limbi.');
  Q('lit', 'Cine a scris „Ocolul Pământului în optzeci de zile”?', 'Jules Verne', 'H. G. Wells', 'Mark Twain', 'Alexandre Dumas', 'Eroul, Phileas Fogg, pariază că poate ocoli lumea în 80 de zile.');
  Q('lit', 'Cine a scris romanul „Crimă și pedeapsă”?', 'Fiodor Dostoievski', 'Lev Tolstoi', 'Anton Cehov', 'Nikolai Gogol', 'Personajul principal este Raskolnikov.');
  Q('lit', 'Cine a scris „Divina Comedie”?', 'Dante Alighieri', 'Boccaccio', 'Petrarca', 'Machiavelli', 'Poemul are trei părți: Infernul, Purgatoriul și Paradisul.');
  Q('lit', 'Cine a scris romanul „1984”?', 'George Orwell', 'Aldous Huxley', 'Ray Bradbury', 'Franz Kafka', 'Romanul descrie un regim totalitar, cu „Big Brother”.');
  Q('lit', 'Cine a scris romanul „Dracula”, publicat în 1897?', 'Bram Stoker', 'Mary Shelley', 'Edgar Allan Poe', 'Oscar Wilde', 'Stoker a ales Transilvania pentru castelul contelui.');
  Q('lit', 'Cine a scris seria „Harry Potter”?', 'J. K. Rowling', 'J. R. R. Tolkien', 'C. S. Lewis', 'Roald Dahl', 'Primul volum a apărut în 1997.');
  Q('lit', 'Care epopee greacă îl are ca erou pe Ulise?', 'Odiseea', 'Iliada', 'Eneida', 'Argonauticele', 'Odiseea e atribuită lui Homer și povestește drumul de întoarcere al lui Ulise spre Itaca.');
  // --- sport ---
  Q('spo', 'Ce gimnastă română a primit prima notă de 10 din istoria olimpică, în 1976?', 'Nadia Comăneci', 'Simona Amânar', 'Cătălina Ponor', 'Lavinia Miloșovici', 'Nadia Comăneci a obținut nota 10 la paralele asimetrice, la Montréal, la 14 ani.');
  Q('spo', 'Câți jucători are o echipă de fotbal pe teren?', '11', '9', '10', '12', 'Zece jucători de câmp și un portar.');
  Q('spo', 'Câți jucători are o echipă de baschet pe teren?', '5', '6', '7', '11', 'La baschet, fiecare echipă are cinci jucători pe teren.');
  Q('spo', 'Câți jucători are o echipă de volei pe teren?', '6', '5', '7', '9', 'Echipa are șase jucători, care se rotesc la serviciu.');
  Q('spo', 'La ce sport se joacă „Roland Garros”?', 'Tenis', 'Golf', 'Șah', 'Ciclism', 'Roland Garros se joacă pe zgură, la Paris.');
  Q('spo', 'Pe ce suprafață se joacă turneul de tenis de la Wimbledon?', 'Iarbă', 'Zgură', 'Beton', 'Covor', 'Wimbledon e cel mai vechi turneu de tenis din lume.');
  Q('spo', 'Care jucătoare română a câștigat Wimbledon în 2019?', 'Simona Halep', 'Irina Begu', 'Sorana Cîrstea', 'Monica Niculescu', 'Halep a învins-o în finală pe Serena Williams.');
  Q('spo', 'Ce jucător român de tenis a câștigat US Open în 1972?', 'Ilie Năstase', 'Ion Țiriac', 'Adrian Mannarino', 'Victor Hănescu', 'Năstase a fost și lider mondial în clasamentul ATP în 1973.');
  Q('spo', 'Cine a primit porecla „Regele” în fotbalul românesc?', 'Gheorghe Hagi', 'Gheorghe Popescu', 'Adrian Mutu', 'Dorinel Munteanu', 'Hagi a jucat la Real Madrid, Barcelona și Galatasaray.');
  Q('spo', 'Ce portar a apărat patru penalty-uri în finala Cupei Campionilor Europeni din 1986?', 'Helmuth Duckadam', 'Silviu Lung', 'Bogdan Stelea', 'Florin Prunea', 'Steaua București a învins Barcelona la penalty, la Sevilla.');
  Q('spo', 'Cu ce echipă a câștigat Steaua București Cupa Campionilor Europeni în 1986?', 'FC Barcelona', 'Real Madrid', 'Bayern München', 'Benfica', 'A fost prima echipă din Europa de Est care a câștigat trofeul.');
  Q('spo', 'Pe cine a învins România cu 3–2 în optimile Cupei Mondiale din 1994?', 'Argentina', 'Brazilia', 'Suedia', 'Columbia', 'Ilie Dumitrescu și Gheorghe Hagi au marcat în meciul de la Pasadena.');
  Q('spo', 'Cât durează un meci de fotbal fără prelungiri?', '90 de minute', '60 de minute', '80 de minute', '120 de minute', 'Două reprize de câte 45 de minute, plus prelungiri.');
  Q('spo', 'Cât are o probă de maraton?', '42,195 km', '21 km', '50 km', '30 km', 'Distanța vine de la cursa din Olimpiada de la Londra din 1908.');
  Q('spo', 'La fiecare câți ani au loc Jocurile Olimpice de vară?', '4', '2', '3', '5', 'Primele Jocuri moderne au avut loc la Atena, în 1896.');
  Q('spo', 'Câte inele are simbolul olimpic?', '5', '4', '6', '7', 'Cele cinci inele simbolizează cele cinci continente.');
  Q('spo', 'Ce sportiv a doborât recordul mondial la 100 m cu 9,58 secunde?', 'Usain Bolt', 'Carl Lewis', 'Justin Gatlin', 'Tyson Gay', 'Bolt a stabilit recordul la Berlin, în 2009.');
  Q('spo', 'Ce înotător are cele mai multe medalii olimpice din istorie?', 'Michael Phelps', 'Mark Spitz', 'Ian Thorpe', 'Ryan Lochte', 'Phelps a câștigat 23 de medalii de aur.');
  Q('spo', 'Ce țară a câștigat Cupa Mondială de fotbal din Qatar, în 2022?', 'Argentina', 'Franța', 'Brazilia', 'Croația', 'Argentina a învins Franța la penalty, în finala din 2022.');
  Q('spo', 'Ce țară a câștigat Cupa Mondială de fotbal din 2018?', 'Franța', 'Croația', 'Belgia', 'Germania', 'Franța a învins Croația cu 4–2.');
  Q('spo', 'Câte titluri mondiale de Formula 1 a câștigat Michael Schumacher?', '7', '5', '4', '9', 'Hamilton a egalat apoi recordul de 7 titluri.');
  Q('spo', 'La ce sport e celebru Ivan Patzaichin, născut în Delta Dunării?', 'Canoe', 'Înot', 'Ciclism', 'Box', 'Patzaichin e unul dintre cei mai medaliați sportivi români la Jocurile Olimpice.');
  Q('spo', 'La ce sport a câștigat România medalii cu Elisabeta Lipă?', 'Canotaj', 'Atletism', 'Tir', 'Scrimă', 'Elisabeta Lipă e una dintre cele mai medaliate sportive române la canotaj.');
  Q('spo', 'La ce probă a câștigat Gabriela Szabo aurul olimpic la Sydney, în 2000?', '5000 m', '100 m', 'Săritura în lungime', 'Maraton', 'Gabriela Szabo a fost una dintre cele mai bune fondiste din lume.');
  Q('spo', 'Câți jucători de câmp are o echipă de handbal, plus portarul?', '6', '5', '7', '9', 'Un total de șapte jucători, inclusiv portarul.');
  Q('spo', 'Câte pătrate are tabla de șah?', '64', '49', '81', '100', 'Tabla are 8 rânduri și 8 coloane.');
  Q('spo', 'Câte piese are fiecare jucător la începutul unei partide de șah?', '16', '8', '12', '32', 'Opt pioni și opt piese.');
  Q('spo', 'Ce culoare are tricoul liderului la Turul Franței?', 'Galben', 'Roșu', 'Verde', 'Albastru', 'Tricoul galben simbolizează liderul clasamentului general.');
  Q('spo', 'Cu ce echipă a câștigat Michael Jordan șase titluri NBA?', 'Chicago Bulls', 'Los Angeles Lakers', 'Boston Celtics', 'Miami Heat', 'Jordan a câștigat două serii de trei titluri consecutive, în anii ’90.');
  Q('spo', 'Ce baschetbalist român de 2,31 m a jucat în NBA?', 'Gheorghe Mureșan', 'Virgil Stănescu', 'Mihai Silvășan', 'Andrei Gheorghe', 'Mureșan a jucat pentru Washington Bullets și a fost ales cel mai ameliorat jucător în 1996.');
  Q('spo', 'Care boxer a fost numit „The Greatest”?', 'Muhammad Ali', 'Mike Tyson', 'Joe Frazier', 'Rocky Marciano', 'Ali a câștigat titlul mondial la categoria grea de trei ori.');
  Q('spo', 'Ce fotbalist argentinian a marcat celebrul gol „Mâna lui Dumnezeu”?', 'Diego Maradona', 'Lionel Messi', 'Gabriel Batistuta', 'Mario Kempes', 'Meciul Argentina–Anglia a avut loc la Mexic ’86.');
  // --- natură ---
  Q('nat', 'Care este cel mai rapid animal terestru?', 'Ghepardul', 'Leul', 'Antilopa', 'Calul', 'Ghepardul poate atinge peste 100 km/h pe distanțe scurte.');
  Q('nat', 'Care este cel mai mare animal de pe planetă?', 'Balena albastră', 'Elefantul african', 'Rechinul-balenă', 'Girafa', 'Balena albastră poate trece de 25 m lungime.');
  Q('nat', 'Care este cel mai înalt animal terestru?', 'Girafa', 'Elefantul', 'Struțul', 'Calul', 'Girafa poate atinge aproape 6 m înălțime.');
  Q('nat', 'Care este cea mai mare pasăre?', 'Struțul', 'Condorul', 'Pelicanul', 'Albatrosul', 'Struțul nu zboară, dar aleargă cu până la 70 km/h.');
  Q('nat', 'Câte picioare are un păianjen?', '8', '6', '10', '4', 'Păianjenii sunt arahnide, nu insecte.');
  Q('nat', 'Câte picioare are o insectă?', '6', '8', '4', '10', 'Insectele au corpul împărțit în cap, torace și abdomen.');
  Q('nat', 'Ce mamifer poate zbura?', 'Liliacul', 'Veverița zburătoare', 'Pinguinul', 'Struțul', 'Liliacii sunt singurele mamifere cu zbor adevărat.');
  Q('nat', 'Ce animal se hrănește în principal cu bambus?', 'Panda', 'Koala', 'Cangurul', 'Lenevosul', 'Un panda mănâncă zeci de kilograme de bambus pe zi.');
  Q('nat', 'Ce mănâncă koala?', 'Eucalipt', 'Bambus', 'Iarbă', 'Fructe', 'Koala trăiește în Australia și doarme mult.');
  Q('nat', 'Câte inimi are o caracatiță?', '3', '1', '2', '8', 'Două pompează sânge la branhii, una spre restul corpului.');
  Q('nat', 'Cu ce respiră peștii?', 'Branhii', 'Plămâni', 'Piele', 'Aripioare', 'Branhiile scot oxigenul dizolvat în apă.');
  Q('nat', 'Care animal își schimbă culoarea pielii pentru camuflaj și comunicare?', 'Cameleonul', 'Elefantul', 'Ursul', 'Broasca țestoasă', 'Culoarea se schimbă și în funcție de dispoziție sau temperatură.');
  Q('nat', 'Pe ce continent trăiește pinguinul imperial?', 'Antarctica', 'Europa', 'Asia', 'America de Nord', 'Pinguinii imperiali cresc puii în plină iarnă antarctică.');
  Q('nat', 'Care este cel mai mare carnivor terestru?', 'Ursul polar', 'Leul', 'Tigrul', 'Ursul brun', 'Ursul polar poate cântări peste 500 kg.');
  Q('nat', 'Care mamifer carnivor mare trăiește în Carpați?', 'Ursul brun', 'Leul', 'Tigrul', 'Hiena', 'Carpații adăpostesc o mare populație de urs brun, lup și râs.');
  Q('nat', 'Ce pasăre mare cu cioc lung și sac face cuib în Delta Dunării?', 'Pelicanul', 'Cocorul', 'Papagalul', 'Pinguinul', 'În Delta Dunării trăiesc pelicani comuni și pelicani creți.');
  Q('nat', 'Ce animal e emblema Moldovei, pe stemă?', 'Zimbrul', 'Lupul', 'Ursul', 'Vulturul', 'Capul de bour (zimbru) apare pe stema Moldovei.');
  Q('nat', 'Ce pasăre albă cu picioare lungi e simbol al primăverii, în multe sate românești?', 'Barza', 'Rața', 'Gâsca', 'Porumbelul', 'Barza albă migrează iarna în Africa.');
  Q('nat', 'Care floare rară de munte e simbol al Alpilor și al Carpaților?', 'Floarea-de-colț', 'Lalea', 'Trandafirul', 'Lăcrămioara', 'Floarea-de-colț (Leontopodium) e protejată.');
  Q('nat', 'Care copac e simbol al forței în tradiția românească?', 'Stejarul', 'Plopul', 'Salcia', 'Mesteacănul', 'Stejarul pedunculat trăiește sute de ani.');
  Q('nat', 'Care e cel mai înalt tip de copac din lume?', 'Sequoia', 'Stejarul', 'Bradul', 'Platanul', 'Unele sequoia trec de 100 m înălțime.');
  Q('nat', 'Pe ce continent trăiesc cangurii în stare sălbatică?', 'Australia', 'Africa', 'America de Sud', 'Asia', 'Cangurii sunt marsupiale, cu pui crescuți în marsupiu.');
  Q('nat', 'Unde se află cea mai mare formațiune de corali din lume?', 'Australia', 'Maldive', 'Mexic', 'Egipt', 'Marea Barieră de Corali se vede și din spațiu.');
  Q('nat', 'Pe ce arhipelag a studiat Charles Darwin broaștele țestoase și cintezoii?', 'Galápagos', 'Hawaii', 'Canare', 'Azore', 'Observațiile din Galápagos l-au ajutat să formuleze teoria evoluției.');
  Q('nat', 'Cu ce se hrănesc albinele pentru a face miere?', 'Nectar', 'Frunze', 'Semințe', 'Rădăcini', 'Albinele transformă nectarul în miere și polenizează plantele.');
  Q('nat', 'Cu ce scară se măsoară magnitudinea cutremurelor, în mod tradițional?', 'Richter', 'Beaufort', 'Celsius', 'Mohs', 'Scara Richter e logaritmică.');
  Q('nat', 'Ce fenomen luminos apare la poli, în ceruri?', 'Aurora polară', 'Curcubeul', 'Fulgerul', 'Eclipsa', 'Particulele solare lovesc atmosfera și o fac să lumineze.');
  Q('nat', 'Care vulcan din Sicilia e unul dintre cei mai activi din Europa?', 'Etna', 'Vezuviu', 'Stromboli', 'Olimp', 'Etna erupe frecvent.');
  Q('nat', 'Pe ce continent se află Pădurea Amazoniană, supranumită „plămânul verde” al planetei?', 'America de Sud', 'Africa', 'Europa', 'Asia', 'Amazonul adăpostește milioane de specii și o mare parte din pădurea tropicală a lumii.');
  Q('nat', 'Care este cel mai mare animal terestru?', 'Elefantul african', 'Rinocerul', 'Hipopotamul', 'Girafa', 'Elefantul african poate cântări peste 6 tone.');
  // --- cinema ---
  Q('fil', 'Cine a regizat filmul „Titanic” (1997)?', 'James Cameron', 'Steven Spielberg', 'Ridley Scott', 'Christopher Nolan', 'Titanic a câștigat 11 premii Oscar.');
  Q('fil', 'Câte premii Oscar a câștigat filmul „Titanic”?', '11', '5', '8', '14', 'A egalat recordul lui „Ben-Hur”.');
  Q('fil', 'Cine a regizat „Parcul Jurassic” (1993)?', 'Steven Spielberg', 'George Lucas', 'James Cameron', 'Tim Burton', 'Spielberg a regizat și „Jaws” și „E.T.”.');
  Q('fil', 'Cine a creat universul „Războiul stelelor” (Star Wars)?', 'George Lucas', 'Steven Spielberg', 'Stanley Kubrick', 'Ridley Scott', 'Primul film a apărut în 1977.');
  Q('fil', 'Cine a regizat trilogia „Stăpânul Inelelor”?', 'Peter Jackson', 'Sam Raimi', 'Christopher Nolan', 'Guillermo del Toro', 'Filmele sunt după cărțile lui J. R. R. Tolkien.');
  Q('fil', 'Ce film românesc a câștigat Palme d’Or la Cannes în 2007?', '4 luni, 3 săptămâni și 2 zile', 'Moromeții', 'Dacii', 'Filantropica', 'Filmul a fost regizat de Cristian Mungiu.');
  Q('fil', 'Cine a regizat „4 luni, 3 săptămâni și 2 zile”?', 'Cristian Mungiu', 'Cristi Puiu', 'Corneliu Porumboiu', 'Radu Jude', 'Mungiu a mai câștigat premiul pentru scenariu la Cannes cu „După dealuri”.');
  Q('fil', 'Ce regizor a făcut filmul „Dacii” (1967)?', 'Sergiu Nicolaescu', 'Lucian Pintilie', 'Mircea Daneliuc', 'Dinu Cocea', 'Filmul a fost una dintre cele mai mari superproducții istorice românești.');
  Q('fil', 'Ce actor a interpretat rolul lui Mihai Viteazul în filmul din 1971?', 'Amza Pellea', 'Florin Piersic', 'Ion Dichiseanu', 'Toma Caragiu', 'Filmul „Mihai Viteazul” a fost regizat de Sergiu Nicolaescu.');
  Q('fil', 'Ce film românesc a câștigat Ursul de Aur la Berlin în 2013?', 'Poziția copilului', 'Aferim!', 'Moartea domnului Lăzărescu', 'Hârtia va fi albastră', 'Filmul lui Călin Peter Netzer a avut-o în rolul principal pe Luminița Gheorghiu.');
  Q('fil', 'Ce film al lui Radu Jude a câștigat Ursul de Aur la Berlin în 2021?', 'Babardeala cu bucluc sau porno balamuc', 'Aferim!', 'Poziția copilului', 'Nu mă atinge-mă', 'Filmul i-a adus lui Radu Jude Ursul de Aur; „Aferim!” a primit în 2015 Ursul de Argint pentru regie.');
  Q('fil', 'Cine a regizat „Moartea domnului Lăzărescu” (2005)?', 'Cristi Puiu', 'Cristian Mungiu', 'Radu Muntean', 'Corneliu Porumboiu', 'Filmul a deschis „Noul Val” al cinemaului românesc.');
  Q('fil', 'Cine a regizat „Pădurea spânzuraților” (1965), premiat la Cannes pentru regie?', 'Liviu Ciulei', 'Lucian Pintilie', 'Victor Iliu', 'Mircea Mureșan', 'Ciulei a primit premiul pentru regie la Cannes în 1965.');
  Q('fil', 'Cine a creat personajul Mickey Mouse?', 'Walt Disney', 'Chuck Jones', 'Hayao Miyazaki', 'Tex Avery', 'Mickey a apărut în 1928, în „Steamboat Willie”.');
  Q('fil', 'Cum se numește leul din „Regele Leu”?', 'Simba', 'Mufasa', 'Scar', 'Nala', 'Simba e fiul lui Mufasa.');
  Q('fil', 'Ce studio a făcut „Toy Story”, primul lungmetraj integral în grafică pe calculator?', 'Pixar', 'DreamWorks', 'Illumination', 'Blue Sky', 'Toy Story a apărut în 1995.');
  Q('fil', 'Care film de animație cu ogrul verde e produs de DreamWorks?', 'Shrek', 'Moana', 'Ratatouille', 'Cars', 'Primul Shrek a apărut în 2001.');
  Q('fil', 'Ce regizor japonez a creat „Călătoria lui Chihiro”?', 'Hayao Miyazaki', 'Akira Kurosawa', 'Isao Takahata', 'Satoshi Kon', 'Filmul a câștigat Oscarul pentru film de animație în 2003.');
  Q('fil', 'Cine a jucat rolul lui Forrest Gump?', 'Tom Hanks', 'Brad Pitt', 'Tom Cruise', 'Robin Williams', 'Filmul a câștigat 6 premii Oscar.');
  Q('fil', 'Cine a regizat „2001: O odisee spațială”?', 'Stanley Kubrick', 'Alfred Hitchcock', 'Steven Spielberg', 'George Lucas', 'Filmul a apărut în 1968.');
  Q('fil', 'Cine a regizat „Psycho” și „Păsările”?', 'Alfred Hitchcock', 'Orson Welles', 'Francis Ford Coppola', 'Billy Wilder', 'Hitchcock e numit „maestrul suspansului”.');
  Q('fil', 'Cine a regizat „Începutul” (Inception), din 2010?', 'Christopher Nolan', 'Quentin Tarantino', 'Denis Villeneuve', 'David Fincher', 'Filmul explorează visele din vise.');
  Q('fil', 'Cine a jucat rolul lui Neo în „Matrix”?', 'Keanu Reeves', 'Will Smith', 'Brad Pitt', 'Johnny Depp', 'Matrix a apărut în 1999.');
  Q('fil', 'Cine a jucat în rolul principal al filmelor mute cu personajul „Vagabondul”?', 'Charlie Chaplin', 'Buster Keaton', 'Harold Lloyd', 'Stan Laurel', 'Chaplin a fost și regizor și compozitor.');
  Q('fil', 'Ce actor născut în Banat a jucat Tarzan în filme celebre?', 'Johnny Weissmuller', 'Clark Gable', 'Errol Flynn', 'Charlton Heston', 'Weissmuller s-a născut în 1904 în Freidorf, azi parte din Timișoara, și a fost campion olimpic la înot.');
  Q('fil', 'Ce premiu primește câștigătorul principal al Festivalului de la Cannes?', 'Palme d’Or', 'Leul de Aur', 'Ursul de Aur', 'Globul de Aur', 'Palma de Aur e premiul cel mai prestigios de la Cannes.');
  Q('fil', 'În ce oraș se află celebrul cartier al filmului american, Hollywood?', 'Los Angeles', 'New York', 'San Francisco', 'Las Vegas', 'Hollywood e un cartier din Los Angeles.');
  Q('fil', 'Ce film din 1922 al lui F. W. Murnau e o adaptare neoficială după „Dracula”?', 'Nosferatu', 'Metropolis', 'Frankenstein', 'Cabinetul doctorului Caligari', 'Murnau a schimbat numele personajelor, dar Stoker a dat în judecată.');
  Q('fil', 'Cine a interpretat-o pe Elsa în filmul de animație „Frozen”, în versiunea originală, prin voce?', 'Idina Menzel', 'Kristen Bell', 'Demi Lovato', 'Zendaya', 'Piesa „Let It Go” a câștigat Oscarul.');
  Q('fil', 'Ce film cu Russell Crowe a câștigat Oscarul pentru cel mai bun film în 2001?', 'Gladiatorul', 'Troia', 'Cavalerul Întunecat', 'Sfârșitul Imperiului', 'Gladiatorul (2000) a fost regizat de Ridley Scott.');

  // =====================================================================
  // ȘTII? — jocul
  // =====================================================================
  const TIME = 15000;
  const LET = ['A', 'B', 'C', 'D'];
  const seenList = () => prefs.quizSeen || [];
  function pickRound(cat) {
    const pool = BANK.map((_, i) => i).filter(i => cat === '*' || BANK[i].c === cat);
    let fresh = pool.filter(i => !seenList().includes(i));
    if (fresh.length < 10) { prefs.quizSeen = seenList().filter(i => !pool.includes(i)); fresh = pool; }
    const take = shuffle(fresh.slice()).slice(0, 10);
    prefs.quizSeen = seenList().concat(take).slice(-150);
    savePrefs();
    return take.map(i => {
      const b = BANK[i];
      return { b, opts: shuffle(b.o.map((t, k) => ({ t, ok: k === 0 }))) };
    });
  }
  const points = rem => 100 + Math.round(50 * Math.max(0, rem) / TIME);

  function quizApp() {
    let root, hd, elRef, timer = 0, left = 0, deadline = 0, running = false, onEnd = null, onTick = null, ringEl = null;
    let S = null, cat = '*', vis = false;

    // ----- cronometru comun (cu pauză) -----
    const stopTimer = () => { clearInterval(timer); timer = 0; running = false; };
    const startTimer = (ms, tick, end) => {
      stopTimer();
      left = ms; onTick = tick; onEnd = end; resume();
    };
    const resume = () => {
      if (!onEnd || running) return;
      running = true;
      deadline = performance.now() + left;
      ringEl?.style && (ringEl.style.animationPlayState = 'running');
      document.querySelectorAll('.j2q-ring .fg,.j2d-bar').forEach(e => { e.style.animationPlayState = 'running'; });
      timer = setInterval(() => {
        left = Math.max(0, deadline - performance.now());
        onTick && onTick(left);
        if (left <= 0) { const f = onEnd; stopTimer(); onEnd = null; f && f(); }
      }, 150);
    };
    const pause = () => {
      if (!running) return;
      left = Math.max(0, deadline - performance.now());
      clearInterval(timer); timer = 0; running = false;
      document.querySelectorAll('.j2q-ring .fg,.j2d-bar').forEach(e => { e.style.animationPlayState = 'paused'; });
    };
    const killTimer = () => { stopTimer(); onEnd = null; };

    const setDuel = on => { hd.el.style.display = on ? 'none' : ''; };

    const dayCard = () => {
      const { qd, ord, z } = quizZi();
      const ans = h('div', { class: 'j2q-ex', style: { display: z ? 'block' : 'none' } }, h('b', {}, qd.o[0]), qd.x);
      const opts = h('div', { class: 'j2q-do' });
      const paint = zz => opts.querySelectorAll('button').forEach((b, n) => {
        const k = ord[n];
        b.classList.toggle('ok', !!zz && k === 0);
        b.classList.toggle('no', !!zz && k === zz.k && k !== 0);
        b.disabled = !!zz;
      });
      ord.forEach(k => opts.append(h('button', { onclick: () => { const r = quizRaspunde(k); paint(r); ans.style.display = 'block'; anim.pop(ans); vibrate?.(r.ok ? 15 : 40); if (!r.ok) anim.shake(opts); } }, qd.o[k])));
      paint(z);
      const ser = prefs.quizZiSerie && prefs.quizZiSerie.l >= dayNum() - 1 ? prefs.quizZiSerie.n : 0;
      return h('div', { style: { marginTop: '18px' } },
        h('div', { class: 'j2q-day', style: { cursor: 'default' } }, h('small', {}, 'întrebarea zilei · ' + CATS[qd.c] + (ser ? ' · ' + ser + ' zile la rând' : '')), h('div', {}, qd.q)),
        opts, ans);
    };
    // ----- meniu -----
    const menu = () => {
      killTimer(); setDuel(false); S = null;
      hd.title.textContent = 'știi?';
      const best = prefs.quizBest || 0, bs = prefs.quizStreak || 0;
      const bestEl = h('b', {}, '0');
      anim.count(bestEl, 0, best, 900);
      const chips = h('div', { class: 'j2q-chips' });
      [['*', 'toate']].concat(Object.entries(CATS)).forEach(([k, l]) => {
        chips.append(h('button', { class: 'j2q-chip' + (cat === k ? ' on' : ''), onclick: e => {
          cat = k; chips.querySelectorAll('.j2q-chip').forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on');
        } }, l));
      });
      const page = h('div', { class: 'j2q' },
        h('div', { class: 'j2q-hero' },
          h('div', { class: 'j2q-big' }, '?'),
          h('div', { class: 'j2q-st' }, h('div', {}, bestEl, 'puncte · scor maxim'), h('div', {}, h('b', { style: { fontSize: '20px' } }, String(bs)), 'serie maximă'), h('div', {}, `${BANK.length} întrebări în bancă`))),
        h('button', { class: 'j2q-go', onclick: startSolo }, h('span', {}, 'rundă de 10'), h('small', {}, 'solo · 15 s / întrebare')),
        h('button', { class: 'j2q-go o', onclick: startDuel }, h('span', {}, 'duel'), h('small', {}, '2 jucători · același telefon')),
        h('div', { class: 'j2q-lbl' }, 'categorie'), chips, dayCard());
      root.replaceChildren(page);
      anim.stagger(page);
    };

    // ----- solo -----
    const startSolo = () => {
      S = { mode: 'solo', qs: pickRound(cat), i: 0, score: 0, streak: 0, bestStreak: 0, right: 0, done: false };
      hd.title.textContent = 'știi?';
      soloQ();
    };
    const soloQ = () => {
      const q = S.qs[S.i];
      S.answered = false;
      const info = h('div', { class: 'j2q-info' }, h('div', {}, `întrebarea ${S.i + 1} din 10`), h('div', {}, h('b', {}, String(S.score)), ' puncte'),
        h('div', { class: 'j2q-streak' }, S.streak > 1 ? `serie: ${S.streak} la rând` : ''));
      const secs = h('b', {}, '15');
      const ring = h('div', { class: 'j2q-ring' });
      ring.innerHTML = '<svg viewBox="0 0 68 68"><circle class="bg" cx="34" cy="34" r="28"/><circle class="fg" cx="34" cy="34" r="28" style="animation-duration:' + TIME + 'ms"/></svg>';
      ring.append(secs);
      ringEl = ring.querySelector('.fg');
      const page = h('div', { class: 'j2q' });
      const opts = h('div', { class: 'j2q-a' });
      q.opts.forEach((o, k) => {
        const b = h('button', { class: 'j2q-o', style: { animationDelay: 80 + k * 70 + 'ms' }, onclick: () => soloAnswer(k) }, h('i', {}, LET[k]), h('span', {}, o.t));
        o.el = b; opts.append(b);
      });
      page.append(h('div', { class: 'j2q-top' }, ring, info),
        h('div', { class: 'j2q-cat' }, CATS[q.b.c]), h('div', { class: 'j2q-q' }, q.b.q), opts);
      root.replaceChildren(page);
      S.page = page; S.info = info; S.ring = ring; S.secs = secs;
      startTimer(TIME, l => {
        secs.textContent = Math.ceil(l / 1000);
        ring.classList.toggle('low', l <= 5000);
      }, () => soloAnswer(-1));
    };
    const soloAnswer = k => {
      if (S.answered) return;
      S.answered = true;
      const q = S.qs[S.i], rem = left;
      stopTimer(); onEnd = null;
      S.ring.querySelector('.fg').style.animationPlayState = 'paused';
      const ok = k >= 0 && q.opts[k].ok;
      let gain = 0;
      if (ok) {
        S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); S.right++;
        gain = points(rem) + Math.min(S.streak - 1, 5) * 10;
        const from = S.score; S.score += gain;
        const sc = S.info.querySelector('b');
        anim.count(sc, from, S.score, 600);
        const f = h('div', { class: 'j2q-pts' }, '+' + gain);
        S.page.append(f);
        f.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(-46px)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => f.remove();
        sfx('notify'); vibrate(15);
      } else {
        S.streak = 0;
        sfx('close');
        S.info.querySelector('.j2q-streak').textContent = '';
        if (k >= 0) anim.shake(q.opts[k].el);
      }
      if (k >= 0 && ok && S.streak > 1) S.info.querySelector('.j2q-streak').textContent = `serie: ${S.streak} la rând`;
      q.opts.forEach((o, j) => {
        o.el.disabled = true;
        o.el.classList.add(o.ok ? 'ok' : (j === k ? 'no' : 'dim'));
      });
      const last = S.i >= 9;
      S.page.append(
        h('div', { class: 'j2q-ex' }, h('b', {}, k < 0 ? 'timpul a expirat' : ok ? 'corect!' : 'nu chiar'), q.b.x),
        h('button', { class: 'j2q-next', onclick: () => { if (last) soloEnd(); else { S.i++; soloQ(); } } }, last ? 'vezi rezultatul' : 'următoarea'));
      S.page.scrollTo?.({ top: S.page.scrollHeight, behavior: 'smooth' });
    };
    const soloEnd = () => {
      killTimer();
      const rec = S.score > (prefs.quizBest || 0);
      if (rec) prefs.quizBest = S.score;
      if (S.bestStreak > (prefs.quizStreak || 0)) prefs.quizStreak = S.bestStreak;
      prefs.quizPlayed = (prefs.quizPlayed || 0) + 1;
      savePrefs();
      const big = h('div', { class: 'j2-t', style: { fontSize: '72px' } }, '0');
      const med = S.right >= 9 ? 'genial!' : S.right >= 7 ? 'excelent!' : S.right >= 5 ? 'bine!' : 'mai încearcă o dată';
      const page = h('div', { class: 'j2q', style: { alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '10px' } },
        h('div', { class: 'j2-s' }, med),
        big, h('div', { class: 'j2-s' }, 'puncte'),
        h('div', { class: 'j2-s' }, `${S.right} din 10 corecte · serie maximă ${S.bestStreak}`),
        rec ? h('div', { class: 'j2q-streak', style: { fontSize: '20px' } }, 'scor maxim nou!') : h('div', { class: 'j2-s' }, `scor maxim: ${prefs.quizBest || 0}`),
        h('button', { class: 'j2-btn', style: { marginTop: '14px' }, onclick: startSolo }, 'încă o rundă'),
        h('button', { class: 'j2-btn o', onclick: menu }, 'meniu'));
      root.replaceChildren(page);
      anim.count(big, 0, S.score, 1100);
      if (rec || S.right >= 8) { sfx('unlock'); setTimeout(() => confetti(root, 46), 300); }
    };

    // ----- duel -----
    const startDuel = () => {
      S = { mode: 'duel', qs: pickRound(cat), i: 0, sc: [0, 0], right: [0, 0] };
      setDuel(true);
      duelQ();
    };
    const half = p => {
      const q = S.qs[S.i];
      const scEl = h('b', {}, String(S.sc[p]));
      const qEl = h('div', { class: 'j2d-q' }, q.b.q);
      const grid = h('div', { class: 'j2d-a' });
      const btns = q.opts.map((o, k) => h('button', { onclick: () => duelPick(p, k) }, o.t));
      btns.forEach(b => grid.append(b));
      const ex = h('div', { class: 'j2d-ex' });
      const el = h('div', { class: 'j2d-half' + (p === 1 ? ' rot' : '') },
        h('div', { class: 'j2d-sc' }, h('span', {}, `jucător ${p + 1} · ${S.i + 1}/10`), h('span', {}, scEl, ' p')), qEl, grid, ex);
      return { el, scEl, btns, ex };
    };
    const duelQ = () => {
      S.ans = [null, null]; S.rem = [0, 0]; S.revealed = false;
      S.h = [half(0), half(1)];
      const bar = h('div', { class: 'j2d-bar', style: { animationDuration: TIME + 'ms' } });
      const msg = h('span', {}, 'răspundeți amândoi');
      const quit = h('button', { class: 'x', 'aria-label': 'ieși', onclick: async () => { pause(); const ok = await confirmBox('ieși din duel?', 'Scorul se pierde.', 'ieși'); if (ok) menu(); else resume(); }, html: ic('x', '') });
      quit.querySelector('svg')?.setAttribute('style', 'width:20px;height:20px');
      S.msg = msg;
      S.mid = h('div', { class: 'j2d-mid' }, bar, quit, msg);
      root.replaceChildren(h('div', { class: 'j2d' }, S.h[1].el, S.mid, S.h[0].el));
      startTimer(TIME, null, () => duelReveal());
    };
    const duelPick = (p, k) => {
      if (S.revealed || S.ans[p] !== null) return;
      S.ans[p] = k; S.rem[p] = left;
      S.h[p].btns.forEach((b, j) => { b.classList.add(j === k ? 'mine' : 'lock'); });
      sfx('tap'); vibrate(10);
      S.msg.textContent = `jucătorul ${p === 0 ? 2 : 1} mai are de răspuns`;
      if (S.ans[0] !== null && S.ans[1] !== null) duelReveal();
    };
    const duelReveal = () => {
      if (S.revealed) return;
      S.revealed = true; stopTimer(); onEnd = null;
      S.mid.querySelector('.j2d-bar').style.animationPlayState = 'paused';
      const q = S.qs[S.i];
      const exTxt = q.b.x;
      for (let p = 0; p < 2; p++) {
        const k = S.ans[p], ok = k !== null && q.opts[k].ok;
        if (ok) { S.sc[p] += points(S.rem[p]); S.right[p]++; anim.count(S.h[p].scEl, S.sc[p] - points(S.rem[p]), S.sc[p], 500); }
        S.h[p].btns.forEach((b, j) => {
          b.disabled = true;
          b.classList.remove('mine', 'lock');
          b.classList.add(q.opts[j].ok ? 'ok' : (j === k ? 'no' : 'lock'));
        });
        S.h[p].ex.textContent = (k === null ? 'timp expirat. ' : ok ? 'corect! ' : 'greșit. ') + exTxt;
      }
      sfx('notify');
      const last = S.i >= 9;
      S.msg.remove();
      S.mid.append(h('button', { style: { flex: 1 }, onclick: () => { if (last) duelEnd(); else { S.i++; duelQ(); } } }, last ? 'rezultat' : 'continuă'));
    };
    const duelEnd = () => {
      killTimer();
      const [a, b] = S.sc;
      const msgFor = p => a === b ? 'egalitate!' : ((p === 0) === (a > b) ? 'ai câștigat!' : 'ai pierdut');
      const halfEnd = p => h('div', { class: 'j2d-half' + (p === 1 ? ' rot' : ''), style: { alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '4px' } },
        h('div', { class: 'j2-t' }, msgFor(p)),
        h('div', { class: 'j2-s' }, `jucător ${p + 1}: ${S.sc[p]} puncte · ${S.right[p]}/10 corecte`));
      const mid = h('div', { class: 'j2d-mid', style: { justifyContent: 'center', gap: '12px' } },
        h('button', { onclick: startDuel }, 'revanșă'), h('button', { class: 'x', style: { padding: '0 16px', width: 'auto' }, onclick: menu }, 'meniu'));
      root.replaceChildren(h('div', { class: 'j2d' }, halfEnd(1), mid, halfEnd(0)));
      sfx('unlock'); setTimeout(() => confetti(root, 40), 200);
    };

    return {
      build(el) {
        elRef = el; el.classList.add('j2-h');
        hd = appHead('JOCURI', 'știi?');
        root = h('div', { class: 'j2-root' });
        el.append(hd.el, root);
        menu();
      },
      show() { vis = true; resume(); },
      hide() { vis = false; pause(); },
      kill() { killTimer(); },
    };
  }
  register({
    id: 'quiz', name: 'Știi?', icon: 'j2quiz', color: '#d80073',
    build(el, st) { st.g = quizApp(); st.g.build(el); },
    show(el, st) { st.g.show(); },
    hide(el, st) { st.g.hide(); },
    kill(st) { st.g?.kill(); },
    live(L) {
      const { qd, ord, z } = quizZi();
      const best = prefs.quizBest || 0;
      const badge = L.tile.querySelector('.badge');
      if (badge) badge.textContent = z ? '' : '?';
      if (L.size === 's') { L.hasBack = false; return; }
      L.hasBack = false;
      L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0;text-align:left';
      const opts = ord.map(k => {
        const b = h('button', { class: 'w-btn j2-wb', onclick: e => {
          e.stopPropagation();
          if (quizZi().z) { openApp('quiz'); return; }
          const r = quizRaspunde(k); vibrate?.(r.ok ? 15 : 40);
          anim.pop?.(L.front);
          APPS.quiz.live(L);
        } }, qd.o[k]);
        if (z) { if (k === 0) b.classList.add('ok'); else if (k === z.k) b.classList.add('no'); else b.classList.add('dim'); }
        return b;
      });
      const head = h('div', { class: 'small' }, z ? (z.ok ? 'corect! · ' : 'răspuns: ' + qd.o[0] + ' · ') + (prefs.quizZiSerie?.n ? prefs.quizZiSerie.n + ' zile la rând' : 'revino mâine') : 'întrebarea zilei · ' + CATS[qd.c]);
      if (L.size === 'w') {
        L.front.replaceChildren(head, h('div', { class: 'small clip', style: { marginTop: '2px', fontSize: '14px', opacity: 1, color: '#fff' } }, qd.q), h('div', { class: 'j2-wg' }, ...opts));
      } else {
        L.front.replaceChildren(head, h('div', { class: 'small clip', style: { marginTop: '2px', color: '#fff', maxHeight: '58px', overflow: 'hidden' } }, qd.q),
          h('div', { class: 'j2-wr' }, h('button', { class: 'w-btn j2-wb', style: { textAlign: 'center' }, onclick: e => { e.stopPropagation(); openApp('quiz'); } }, z ? 'rundă de 10 · record ' + best : 'răspunde în aplicație')));
      }
    },
  });

  // =====================================================================
  // CUVÂNTUL ZILEI
  // =====================================================================
  // Cuvintele-răspuns (comune, de 5 litere; ă â î ș ț sunt câte o literă).
  const ANS_RAW = `
arbuz butuc cadru cimbru coadă faptă floră fraudă hamal lalea liană lipsă mamut metru mizeră mărar palmă pânză petec poală ponei punct recif ruină sabie sacou salon salut scrum silvă stâlp suită tenis tipic topor vestă vânat arcuș bluză brici cazan capac coajă cosaș hamac harpă magie mască omidă pensă polen poștă săpun scule spumă șosea pisoi gâște album atlas radar arțar paște brazi acasă afară aduce agent ajuta alege altar apare arici ardei aripă autor avion avere baltă bancă barbă barcă bivol bombă botez bufet bunic caiet canal capră carte cărți cățel ceapă cheie cifră clasă clipă cocoș colac covor cuier cuțit câine cântă cireș cizmă cămin deget dinte dosar dragă drept dulap dulce efort ecran elice epocă faină fermă fiară fiică firmă foaie forță frate frică fruct gazon geană ghici glumă grâne gripă hartă hrană iarbă iarnă iubit joacă lacăt lapte lemne limbă linie luptă mălai mâine minte minge miros mulți munte muzeu nepot nisip nuntă oaste ocean ospăț pahar palat panou papuc parcă parte pește pistă plajă plasă plută popor potop primă prunc păsări regat rețea roată robot sanie scară scenă sirop soare strat sunet șarpe tablă tavan tânăr teamă timid tipar tufiș turmă umbră unghi urcuș uscat uzină vecin viață vițel vidră vulpe zahăr zebră
merge pleca vedea lucra scrie cânta dormi crede ajuta caută poate vorbi mânca gusta coace spăla zbura porni intra simți primi oferi număr veche scurt adânc înalt scund moale aspru neted curat negru verde sărat leneș vesel trist isteț prost rapid sigur liber bogat sărac tăcut blând aprig luni marți seara codru gârlă izvor ceață tunet gâscă curcă muscă barză găină mierlă tigru panda koala lemur morsă pâine miere piper varză roșie prună alună carne salam șuncă ficat paste făină aluat cafea cacao țuică pizza sushi scaun birou lampă pernă ceaun funie haină șapcă fular fustă curea unchi soție copil băiat coleg medic pilot prinț zidar actor clovn șofer piept spate burtă talie talpă piele sânge inimă obraz curaj furie titlu țintă minut vreme secol noroc muncă salar piață colet operă balet sport cursă hotel liceu tunel curte uzină stână moară vapor volan frână cablu priză tastă radio laser motor mouse
`;
  // Alte cuvinte valide (forme, plural, cuvinte uzuale) acceptate ca încercări.
  const EXTRA_RAW = `
mergi pleci vreți putem facem vedem zicem spune spuse venim aveți mâini ochii femei copii bănci bărci bombe câini pești mese case fete ouăle păsări păduri aceea acela acest toate altul multe puțin mereu numai acolo către între lângă peste decât chiar cumva poate nimic totul doamne acasă ziua ziare zilei iubim iubit iubiți ieșit iesit intră aflat afla alții alții altfel aproape arată aduse adusă aduci aducă acolo acuma adică după ajung ajuns alerg alerga apele apoi arbor ardeți armată armele arată artei asupra atâta atent atenți atunci august aurie auriu aveam avere avere băieți băiat bagaj balon bărbat bateți bătrân bunul bunei buzele câmpii cântec cânți căutat cărări cărți celor cerul ceilalți cenușă centru ceruri cetate chemat chiar cină cinci cinste cinema ciocan ciuma ciupit clasă clădit clinic codrii colțul comună conduc conține copaci copile coroană corpul costă creat crezi crimă criză cumpăr cuvinte dacă dansul dealul decor delta denta deseori destul deșert dintre diviz domni dorit dorință douăzeci dreapta drumul duminică durere ecran efecte elevii elevul emoții erori excursie exista falcă familie fapte fecior fetei fiind fiica fiind final floare focul foarte formă frații frații frumoasă fuge fugit fundal furat gazde gânduri ghiaț giant glasul grabă gradul grele grupuri hainei halat harta herghelie hrană iarna ideea ierni imagini impact încet îndată îngrijit înțeles întors învins învață iubește jocuri joaca județ lacuri lângă lemnul liber lunga lumea lumină lungă luptat lupul mamei marea marele mărul mărgele mașini mândră mediu mijloc mintea minunat mișcare moarte mulțime munții muntele nașul natura neamul nevoie nimeni nouăzeci obiect oamenii ochiul orașe ordine ordin ostași pădure parcul pașii pământ pasul patru păstor peșteri peisaj pentru pierdut piesele planul planta poartă poarta pomii poporul porcul portul poveste primul prieten prima primii privit probă puncte pământul putere putea puteri râurile raport rămâne rând regele regina regula repede riscul românesc ruga sacul satul sărbătoare scopul scrisul secret semne sensul serios seară singur sfânt simplu simțit sistem soarele sufletul sunete surori tabăra tatăl tânără târziu teatru terasă țările timpul tinerii titlul toamna trecut treime trebuie tren trimis trupul tuturor ultima uimit urmat valea vârsta veșnic vestit viața vicleșug vinul vocea vorbit vremea zborul zgomot
abur acvariu album alarmă ardoare arest arhiv atlas bagaj balon banan barem bască bazin bloca bluză bolta bonbo borna botez brigă brișcă bronz brumă buche budincă bulgăr bunget burete busolă butoi cadou calcar calul camioane cantă capac carat casca cazan cădea cărare cățea cărbuni ceară cerul cerne cetină chibrit chitară cinci cioban ciudă clădi clopot cleme coasă cobra cojoc colină comoară condur copac cordon corabie cosmos costum cotlet crăpa creion cripta crize crucea cuiul cumpăra curte cușcă dalta dansa daună deșert depozit devize dispun dolar doină dorul drojdie duhul durere dușman ecou emisfer epavă exact fagur falcă fanion farfurie fașă feliu ferig fetiță fibră figură filtru finul flacără flaut flori fluid foame fonta formă fosfor frază frecvent frunză fugit fulger funcție furcă gaură gărgăriță gemă geniu ghete giuvaer glonț gnom goană gondolă grajd gratie greier grindă grădină gumă hamac harpă hârtie hotar hram iepure icoană insulă iscusit izmană jgheab joben joc jucă junghi labă lacrimă laptele lavă leagăn lectură lemn leoaică leucă levier lichid licurici lingou liniște livadă locuință lotcă lună lupă lustră mac macara magnet mantie marmură mască mătase mazăre melci metal meșter minus miraj mobila model mohor molid monedă morcov mormânt moșie mugur munci muscat nailon nasture natură nave neon nufăr nuci oală oase obicei ocară odaie ogiv oglinda olar omidă orbită orhidee orez ouate pagină pajură palmă pană pantă paradă parfum pască păpădie pătrat pârjol pensulă perdea perete petală piatra picior piesă pilă pion pivot plapumă platou plumb poală pomul porumb poștă prag praf prisos pupăză pustiu puzzle racheta radar ramură rază rățoi recoltă relief rezemat rețetă rodie rouă rucsac rufe ruină sabie sacoșă salcie sală sapă sarcină satelit sfeșnic sfeclă șanț șatră scoică scrum seceră semnal seringă silabă sinteză soartă solzi sondă sorbi spadă splină stânca stejar stindard stufăriș stup sticlă suflă sulfat șuier șuviță tablou talent tamburină tapet tavă tămâie târâtoare teacă telegraf tăiță tinichea tiparniță tobă tolbă topor tornadă trambulină trandafir trasor trifoi tulpină tunica ținut țărm țesătură țurțur ulcică umăr urzică vadră valiză vătrai vânător velă ventil verigă verso vestă viscol vizor vlagă vopsea vrabie zarvă zăpadă zăvor zbucium zeamă zvon
mamă tată pâine ploaie vânt soare luna lunii stele steaua cerul norii norul unelte vremea vreme poeți poeta poezie cărțile mâinile dealuri valea munții fluviu fluvii cetăți copaci frunze flori fructe legume
`;
  const norm = s => s.toLowerCase().replace(/[ăâ]/g, 'a').replace(/î/g, 'i').replace(/[șş]/g, 's').replace(/[țţ]/g, 't');
  const five = w => [...w].length === 5 && /^[a-zăâîșțşţ]+$/.test(w);
  const ANS = [...new Set(ANS_RAW.split(/\s+/).filter(five))];
  const VALID = new Set(ANS.map(norm));
  EXTRA_RAW.split(/\s+/).filter(five).forEach(w => VALID.add(norm(w)));
  // ordine zilnică fixă (amestecată cu un generator cu sămânță)
  const DAILY = (() => {
    let t = 20261203;
    const rand = () => { t |= 0; t = t + 0x6D2B79F5 | 0; let r = Math.imul(t ^ t >>> 15, 1 | t); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
    const a = ANS.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  const dailyWord = () => DAILY[dayNum() % DAILY.length];
  const PUZ0 = 20453;
  const evalGuess = (g, t) => {
    const a = [...norm(g)], b = [...norm(t)], r = new Array(5).fill('a'), used = new Array(5).fill(false);
    for (let i = 0; i < 5; i++) if (a[i] === b[i]) { r[i] = 'c'; used[i] = true; }
    for (let i = 0; i < 5; i++) if (r[i] !== 'c') {
      const j = b.findIndex((x, k) => !used[k] && x === a[i]);
      if (j >= 0) { r[i] = 'p'; used[j] = true; }
    }
    return r;
  };
  const EMO = { c: '🟩', p: '🟨', a: '⬛' };
  const KB = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['#enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '#back'],
    ['ă', 'â', 'î', 'ș', 'ț'],
  ];
  const stats0 = () => ({ p: 0, w: 0, s: 0, bs: 0, d: [0, 0, 0, 0, 0, 0], last: 0 });

  function wordApp() {
    let W, rowsEl = [], keyEls = {}, boardEl, ovEl, noteEl, hd, locked = false, cd = 0, keyH, root;
    const stats = () => prefs.cuvantSt || (prefs.cuvantSt = stats0());
    const fresh = mode => ({ mode, target: mode === 'daily' ? dailyWord() : ANS[rnd(ANS.length)], guesses: [], cur: '', done: false, won: false, counted: false });
    const saveDaily = () => {
      if (W.mode !== 'daily') return;
      prefs.cuvant = { day: dayNum(), g: W.guesses, done: W.done, won: W.won, counted: W.counted };
      savePrefs();
    };
    const loadDaily = () => {
      W = fresh('daily');
      const s = prefs.cuvant;
      if (s && s.day === dayNum()) { W.guesses = s.g.slice(); W.done = !!s.done; W.won = !!s.won; W.counted = !!s.counted; }
    };
    const baseState = () => {
      const m = {};
      W.guesses.forEach(g => { const st = evalGuess(g, W.target); [...norm(g)].forEach((ch, i) => { const o = m[ch], n = st[i]; if (!o || (o === 'a' && n !== 'a') || (o === 'p' && n === 'c')) m[ch] = n; }); });
      return m;
    };
    const paintKeys = () => {
      const m = baseState();
      Object.entries(keyEls).forEach(([k, b]) => {
        const st = m[norm(k)];
        b.className = 'j2w-k' + (b.dataset.w ? ' w' : '') + ('ăâîșț'.includes(k) ? ' dia' : '') + (st ? ' ' + st : '');
      });
    };
    const tileEl = (r, c) => rowsEl[r].children[c];
    const applyRow = (r, instant, cb) => {
      const g = W.guesses[r], st = evalGuess(g, W.target), tg = [...W.target];
      const chars = [...g];
      chars.forEach((ch, i) => {
        const t = tileEl(r, i);
        const done = () => { t.className = 'j2w-t ' + st[i]; t.textContent = st[i] === 'c' ? tg[i] : ch; };
        if (instant) { done(); return; }
        setTimeout(() => {
          const a = t.animate([{ transform: 'perspective(300px) rotateX(0)' }, { transform: 'perspective(300px) rotateX(90deg)' }], { duration: 190, easing: 'ease-in' });
          a.onfinish = () => { done(); t.animate([{ transform: 'perspective(300px) rotateX(90deg)' }, { transform: 'perspective(300px) rotateX(0)' }], { duration: 190, easing: 'ease-out' }); };
        }, i * 250);
      });
      if (!instant) setTimeout(() => cb && cb(), 4 * 250 + 400); else cb && cb();
    };
    const drawBoard = () => {
      boardEl.replaceChildren(); rowsEl = [];
      for (let r = 0; r < 6; r++) {
        const row = h('div', { class: 'j2w-row' });
        for (let c = 0; c < 5; c++) row.append(h('div', { class: 'j2w-t' }));
        rowsEl.push(row); boardEl.append(row);
      }
      W.guesses.forEach((_, r) => applyRow(r, true));
      if (!W.done) [...W.cur].forEach((ch, i) => { const t = tileEl(W.guesses.length, i); t.textContent = ch; t.classList.add('f'); });
      paintKeys();
      noteEl.textContent = W.mode === 'daily' ? `cuvântul zilei #${dayNum() - PUZ0}` : 'joc liber · cuvânt la întâmplare';
    };
    const pressKey = k => {
      if (locked || W.done) return;
      const r = W.guesses.length;
      if (k === '#back') {
        if (!W.cur) return;
        const chars = [...W.cur]; chars.pop(); W.cur = chars.join('');
        const t = tileEl(r, [...W.cur].length); t.textContent = ''; t.classList.remove('f');
        return;
      }
      if (k === '#enter') { submit(); return; }
      if ([...W.cur].length >= 5) return;
      W.cur += k;
      const t = tileEl(r, [...W.cur].length - 1);
      t.textContent = k; t.classList.add('f');
      t.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 110 });
    };
    const submit = () => {
      const r = W.guesses.length;
      if ([...W.cur].length < 5) { anim.shake(rowsEl[r]); toast('cuvântul are 5 litere'); return; }
      if (!VALID.has(norm(W.cur))) { anim.shake(rowsEl[r]); toast('nu e în lista de cuvinte'); sfx('close'); return; }
      W.guesses.push(W.cur); W.cur = '';
      locked = true; saveDaily();
      sfx('open');
      applyRow(r, false, () => {
        paintKeys();
        const won = norm(W.guesses[r]) === norm(W.target);
        if (won || W.guesses.length >= 6) { W.done = true; W.won = won; finish(r); }
        locked = false; saveDaily();
      });
    };
    const finish = r => {
      if (W.mode === 'daily' && !W.counted) {
        const s = stats();
        s.p++;
        if (W.won) { s.w++; s.s = (s.last === dayNum() - 1) ? s.s + 1 : 1; s.bs = Math.max(s.bs, s.s); s.d[r]++; s.last = dayNum(); }
        else s.s = 0;
        W.counted = true; savePrefs();
      }
      if (W.won) {
        [...Array(5).keys()].forEach(i => { const t = tileEl(r, i); setTimeout(() => t.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px)' }, { transform: 'translateY(0)' }], { duration: 450, easing: 'ease-out' }), i * 90); });
        toast(['genial!', 'extraordinar!', 'excelent!', 'foarte bine!', 'bravo!', 'ai reușit la limită!'][r], 2000);
        sfx('unlock'); vibrate([30, 40, 30]);
        setTimeout(() => confetti(root, 44), 500);
      } else {
        toast(`cuvântul era: ${W.target.toUpperCase()}`, 3500);
        sfx('close');
      }
      setTimeout(showStats, W.won ? 2100 : 1600);
    };
    const shareText = () => {
      const n = W.won ? W.guesses.length : 'X';
      const head = W.mode === 'daily' ? `Cuvântul zilei #${dayNum() - PUZ0} ${n}/6` : `Cuvânt liber ${n}/6`;
      return head + '\n\n' + W.guesses.map(g => evalGuess(g, W.target).map(c => EMO[c]).join('')).join('\n');
    };
    const share = async () => {
      const text = shareText();
      try {
        if (navigator.share) { await navigator.share({ text }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('rezultatul e copiat'); }
      catch { toast(text.split('\n').slice(0, 1).join('')); }
    };
    const untilNext = () => {
      const n = new Date(); const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
      const s = Math.max(0, Math.floor((t - n) / 1000));
      return `${pad2(Math.floor(s / 3600))}:${pad2(Math.floor(s % 3600 / 60))}:${pad2(s % 60)}`;
    };
    const closeOv = () => { clearInterval(cd); ovEl.hidden = true; };
    const showStats = () => {
      const s = stats();
      const mx = Math.max(1, ...s.d);
      const myRow = W.done && W.won && W.mode === 'daily' ? W.guesses.length - 1 : -1;
      const bars = h('div', { class: 'j2w-bars' }, ...s.d.map((v, i) => h('div', { class: 'j2w-bar' }, h('span', {}, String(i + 1)),
        h('i', { class: i === myRow ? 'me' : '', style: { width: Math.max(8, v / mx * 100) + '%', animationDelay: i * 70 + 'ms' } }, String(v)))));
      const kids = [
        h('div', { class: 'j2-t', style: { fontSize: '30px' } }, 'statistici'),
        h('div', { class: 'j2w-nums' },
          h('div', {}, h('b', {}, String(s.p)), 'jucate'), h('div', {}, h('b', {}, s.p ? Math.round(s.w / s.p * 100) + '%' : '0%'), 'câștigate'),
          h('div', {}, h('b', {}, String(s.s)), 'serie'), h('div', {}, h('b', {}, String(s.bs)), 'maximă')),
        bars];
      if (W.done) {
        kids.push(h('div', { class: 'j2-s' }, W.won ? `rezolvat în ${W.guesses.length} din 6` : `cuvântul era ${W.target.toUpperCase()}`));
        kids.push(h('button', { class: 'j2-btn', onclick: share, html: svg(P.j2share, '') .replace('<svg', '<svg style="width:18px;height:18px;display:inline-block;vertical-align:-3px;margin-right:8px;fill:none;stroke:currentColor;stroke-width:1.8"') + 'trimite rezultatul' }));
      }
      const cdEl = h('div', { class: 'j2-s' }, W.mode === 'daily' && W.done ? 'următorul cuvânt peste ' + untilNext() : '');
      kids.push(cdEl);
      kids.push(h('div', { style: { display: 'flex', gap: '10px' } },
        h('button', { class: 'j2-btn o', style: { minWidth: '120px' }, onclick: closeOv }, 'închide'),
        W.done ? h('button', { class: 'j2-btn o', style: { minWidth: '120px' }, onclick: () => { closeOv(); free(); } }, 'alt cuvânt') : null));
      ovEl.replaceChildren(...kids);
      ovEl.hidden = false;
      clearInterval(cd);
      if (W.mode === 'daily' && W.done) cd = setInterval(() => { cdEl.textContent = 'următorul cuvânt peste ' + untilNext(); }, 1000);
    };
    const showHelp = () => {
      ovEl.replaceChildren(
        h('div', { class: 'j2-t', style: { fontSize: '30px' } }, 'cum se joacă'),
        h('div', { class: 'j2-s' }, 'Ghicește cuvântul de 5 litere în 6 încercări. După fiecare încercare, literele se colorează:'),
        h('div', { class: 'j2w-row' }, ...['c', 'p', 'a'].map((c, i) => h('div', { class: 'j2w-t ' + c }, 'ABC'[i]))),
        h('div', { class: 'j2-s' }, 'verde: litera e la locul ei · galben: e în cuvânt, dar în alt loc · gri: nu e în cuvânt'),
        h('div', { class: 'j2-s' }, 'Diacriticele ă â î ș ț au taste proprii, dar se potrivesc cu litera de bază (ă = â = a, î = i, ș = s, ț = t). Poți scrie și fără ele; litera corectă apare apoi cu diacritica ei. Fiecare încercare trebuie să fie un cuvânt din listă. Un cuvânt nou apare în fiecare zi.'),
        h('button', { class: 'j2-btn', onclick: closeOv }, 'am înțeles'));
      ovEl.hidden = false;
    };
    const free = () => { W = fresh('free'); locked = false; drawBoard(); };
    const daily = () => { loadDaily(); locked = false; drawBoard(); };
    const onKey = e => {
      if (!ovEl.hidden) { if (e.key === 'Escape') { closeOv(); return true; } return false; }
      if (e.key === 'Enter') { pressKey('#enter'); return true; }
      if (e.key === 'Backspace') { pressKey('#back'); return true; }
      if (e.key.length === 1 && /[a-zăâîșțşţ]/i.test(e.key)) { pressKey(e.key.toLowerCase().replace('ş', 'ș').replace('ţ', 'ț')); return true; }
      return false;
    };
    return {
      onKey,
      build(el) {
        el.classList.add('j2-h');
        hd = appHead('JOCURI', 'cuvântul zilei');
        boardEl = h('div', { class: 'j2w-board' });
        noteEl = h('div', { class: 'j2w-note' });
        const kb = h('div', { class: 'j2w-kb' });
        KB.forEach(row => {
          const r = h('div', { class: 'j2w-kr' });
          row.forEach(k => {
            let b;
            if (k === '#enter') b = h('button', { class: 'j2w-k w', 'data-w': '1', onclick: () => pressKey(k) }, 'enter');
            else if (k === '#back') b = h('button', { class: 'j2w-k w', 'data-w': '1', 'aria-label': 'șterge', onclick: () => pressKey(k), html: '<svg viewBox="0 0 24 24"><path d="M20 5H9l-6 7 6 7h11z"/><path d="M12 9l5 6M17 9l-5 6"/></svg>' });
            else { b = h('button', { class: 'j2w-k' + ('ăâîșț'.includes(k) ? ' dia' : ''), style: 'ăâîșț'.includes(k) ? { maxWidth: '56px', height: '46px' } : null, onclick: () => pressKey(k) }, k); keyEls[k] = b; }
            r.append(b);
          });
          kb.append(r);
        });
        ovEl = h('div', { class: 'j2-ov', hidden: true });
        root = h('div', { class: 'j2-root' }, boardEl, noteEl, kb, ovEl);
        el.append(hd.el, root, appbar([
          { icon: 'j2stat', label: 'statistici', run: showStats },
          { icon: 'refresh', label: 'alt cuvânt', run: () => { if (W.mode === 'daily' && !W.done && W.guesses.length) toast('termină întâi cuvântul zilei'); else if (W.mode === 'daily') free(); else daily(); } },
          { icon: 'info', label: 'cum se joacă', run: showHelp },
        ]));
        daily();
        if (!prefs.cuvantHelp) { prefs.cuvantHelp = 1; savePrefs(); setTimeout(showHelp, 400); }
        else if (W.done && W.mode === 'daily') setTimeout(showStats, 300);
      },
      show() {
        // dacă s-a schimbat ziua cât aplicația a fost deschisă
        if (W.mode === 'daily' && prefs.cuvant && prefs.cuvant.day !== dayNum() && W.done) daily();
      },
      hide() { clearInterval(cd); },
      kill() { clearInterval(cd); },
    };
  }
  register({
    id: 'cuvant', name: 'Cuvântul zilei', icon: 'j2word', color: '#3a9d4c',
    build(el, st) { st.g = wordApp(); st.keyH = e => { if (st.vis && !e.ctrlKey && !e.metaKey && !e.altKey && st.g.onKey(e)) e.preventDefault(); }; st.g.build(el); },
    show(el, st) { st.vis = true; window.addEventListener('keydown', st.keyH); st.g.show(); },
    hide(el, st) { st.vis = false; window.removeEventListener('keydown', st.keyH); st.g.hide(); },
    kill(st) { window.removeEventListener('keydown', st.keyH); st.g?.kill(); },
    live(L) {
      const s = prefs.cuvant, today = s && s.day === dayNum();
      const target = dailyWord();
      const rows = today ? s.g.map(g => evalGuess(g, target)) : [];
      const st = prefs.cuvantSt;
      if (L.size === 's') { L.hasBack = false; return; }
      L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:12px 14px 0';
      L.back.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:12px 14px 0';
      const mini = h('div', { class: 'j2w-mini', style: { gridTemplateColumns: 'repeat(5,1fr)', width: L.size === 'w' ? '90px' : '70px', marginTop: '6px' } });
      const n = Math.max(rows.length, 1);
      for (let r = 0; r < n; r++) for (let c = 0; c < 5; c++) mini.append(h('i', { class: rows[r] ? rows[r][c] : '' }));
      const done = today && s.done;
      const title = !today ? 'cuvântul zilei' : done ? (s.won ? `rezolvat · ${s.g.length}/6` : 'cuvântul de azi: ratat') : `în curs · ${s.g.length}/6`;
      L.front.replaceChildren(h('div', { class: 'small' }, title), mini);
      L.back.replaceChildren(h('div', { class: 'small' }, !today ? 'te așteaptă azi' : done ? 'revino mâine' : 'continuă'),
        h('div', { class: 'mid' }, st && st.s ? `serie: ${st.s} zile` : '5 litere · 6 încercări'),
        h('div', { class: 'small' }, st && st.p ? `${st.w} din ${st.p} câștigate` : ''));
      L.hasBack = true;
      const w = target.toUpperCase(), ind = prefs.cuvantInd === dayNum();
      const hint = done ? w : ind ? w[0] + ' _ _ _ _'.replace(/_/g, '·') : '';
      const btns = h('div', { class: 'j2-wr', style: { marginTop: 'auto' } },
        !done && !ind ? h('button', { class: 'w-btn j2-wb', style: { textAlign: 'center' }, onclick: e => { e.stopPropagation(); prefs.cuvantInd = dayNum(); savePrefs(); APPS.cuvant.live(L); vibrate?.(10); } }, 'indiciu') : null,
        h('button', { class: 'w-btn j2-wb', style: { textAlign: 'center' }, onclick: e => { e.stopPropagation(); openApp('cuvant'); } }, done ? 'joc liber' : 'joacă'));
      if (hint) L.front.append(h('div', { class: 'mid', style: { letterSpacing: '3px', marginTop: '4px' } }, done ? (s.won ? 'cuvânt: ' : 'cuvântul era: ') + w : 'începe cu ' + w[0]));
      L.front.append(btns);
    },
  });
})();
