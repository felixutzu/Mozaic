// Atelier CNC — strung și centru de frezare cu 4 axe, virtuale, pentru programe Okuma OSP.
// Mașina 3D (Three.js local), panou de comandă, editor de cod, editor de piesă (CAM), scule care se încălzesc,
// analiză, fișă de setup și asistent AI (server: /app/mods/cnc.js). Nucleul: apps/cnc/nucleu.js, cam.js, scena.js.
(() => {
  P.cnc = P.cnc || '<circle cx="7" cy="12" r="3.2"/><path d="M10.2 12H20M3 8.5v7M14 9l3-3h3v4"/><path d="M14 15l2 3"/>';
  const V = '?v=31';
  // tava de șpan din mașină (litri → mm³): cât încape până trebuie golită
  const CAP_SPAN = { strung: 40e6, freza: 60e6 };
  let comP = null;
  const incarcaComutator = () => comP || (comP = window.ComutatorAI ? Promise.resolve() : new Promise((ok, nu) => { const sc = document.createElement('script'); sc.src = 'apps/cnc/comutator.js?v=2'; sc.onload = ok; sc.onerror = () => { comP = null; nu(new Error('comutator.js')); }; document.head.append(sc); }));
  const litri = v => (v / 1e6).toFixed(v < 1e6 ? 2 : 1);
  const KEY = 'cnc-stare-v1';
  const CSS = `
  .cnc { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .cnc .app-head { padding-bottom: 0; } .cnc .app-title { font-size: 24px; }
  .cnc-bar { display: flex; gap: 6px; align-items: center; padding: 4px 12px 6px; flex: none; }
  .cnc-seg { display: flex; border: 1px solid var(--line); }
  .cnc-seg button { min-height: 36px; padding: 0 10px; background: none; border: 0; color: var(--sub); font: inherit; font-size: 13px; }
  .cnc-seg button.on { background: var(--accent); color: #fff; }
  .cnc-nume { flex: 1; min-width: 0; font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: right; }
  .cnc-lamp { width: 11px; height: 11px; border-radius: 50%; background: #666; flex: none; box-shadow: 0 0 0 2px rgba(255,255,255,.06); }
  .cnc-lamp.run { background: #2ecc71; box-shadow: 0 0 10px #2ecc71; } .cnc-lamp.pauza { background: #f1c40f; } .cnc-lamp.alarma { background: #e74c3c; animation: cncbl .5s steps(2) infinite; }
  @keyframes cncbl { 50% { opacity: .2; } }
  .cnc-main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .cnc-view { position: relative; height: 40vh; min-height: 210px; flex: none; background: #16191d; overflow: hidden; touch-action: none; transition: height .3s cubic-bezier(.2,.8,.2,1); }
  .cnc-view.mare { height: 68vh; }
  .cnc-view canvas { display: block; }
  .cnc-dro { position: absolute; left: 8px; top: 8px; font: 600 12px/1.35 ui-monospace, Consolas, monospace; color: #e8f1ff; background: rgba(8,16,28,.62); padding: 5px 7px; pointer-events: none; min-width: 112px; }
  .cnc-dro b { color: #7fd1ff; font-weight: 600; display: inline-block; width: 14px; } .cnc-dro .s { color: #a9b8c8; font-weight: 400; font-size: 11px; }
  .cnc-vbtn { position: absolute; right: 6px; top: 6px; display: flex; flex-direction: column; gap: 4px; }
  .cnc-vbtn button, .cnc-viteza button { width: 40px; height: 40px; border: 0; background: rgba(8,16,28,.6); color: #fff; font: inherit; font-size: 12px; display: flex; align-items: center; justify-content: center; padding: 0; }
  .cnc-vbtn button.on { background: var(--accent); }
  .cnc-vbtn svg { width: 20px; height: 20px; }
  .cnc-viteza { position: absolute; left: 6px; bottom: 6px; display: flex; gap: 3px; }
  .cnc-viteza button { width: 38px; height: 32px; font-weight: 600; } .cnc-viteza button.on { background: var(--accent); }
  .cnc-alarma { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(192,57,43,.93); color: #fff; font-size: 13px; padding: 8px 12px 8px 12px; transform: translateY(105%); transition: transform .3s cubic-bezier(.2,.8,.2,1); }
  .cnc-alarma.on { transform: none; } .cnc-alarma.galben { background: rgba(200,150,20,.95); color: #111; }
  .cnc-flash { position: absolute; inset: 0; background: #e74c3c; opacity: 0; pointer-events: none; transition: opacity .5s; }
  .cnc-incarca { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--sub); font-size: 13px; }
  .cnc-tabs { display: flex; overflow-x: auto; flex: none; border-bottom: 1px solid var(--line); scrollbar-width: none; }
  .cnc-tabs::-webkit-scrollbar { display: none; }
  .cnc-tabs button { flex: none; min-height: 42px; padding: 0 12px; background: none; border: 0; border-bottom: 2px solid transparent; color: var(--sub); font: inherit; font-size: 14px; }
  .cnc-tabs button.on { color: var(--fg); border-bottom-color: var(--accent); }
  .cnc-pane { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 12px 24px; overscroll-behavior: contain; }
  .cnc-pane > * + * { margin-top: 8px; }
  .cnc-osp { background: #0a1726; border: 1px solid #1e3550; color: #d7e7ff; font: 12px/1.45 ui-monospace, Consolas, monospace; padding: 8px 10px; }
  .cnc-osp .h { display: flex; justify-content: space-between; color: #8fb3d9; font-size: 11px; letter-spacing: .04em; }
  .cnc-osp .poz { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0 12px; margin: 4px 0; }
  .cnc-osp .poz div { font-size: 21px; font-weight: 600; color: #fff; letter-spacing: .02em; } .cnc-osp .poz i { font-style: normal; color: #7fd1ff; margin-right: 6px; font-size: 15px; }
  .cnc-osp .r { display: flex; justify-content: space-between; gap: 8px; color: #b9cde4; flex-wrap: wrap; }
  .cnc-osp .bl { color: #ffe08a; white-space: pre; overflow: hidden; text-overflow: ellipsis; margin-top: 3px; border-top: 1px solid #1e3550; padding-top: 3px; }
  .cnc-osp .bl .u { color: #6f87a3; }
  .cnc-bars { display: grid; grid-template-columns: auto 1fr auto; gap: 2px 8px; align-items: center; margin-top: 4px; }
  .cnc-bars .b { height: 7px; background: #13263b; position: relative; overflow: hidden; } .cnc-bars .b i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: #2ecc71; transition: width .25s; }
  .cnc-ctrl { display: grid; grid-template-columns: 1fr 1fr 1fr 64px; gap: 6px; }
  .cnc-ctrl button { min-height: 54px; border: 0; font: inherit; font-weight: 700; font-size: 12.5px; letter-spacing: .03em; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
  .cnc-ctrl button span { font-size: 18px; line-height: 1; }
  .cnc-start { background: #1e8e4e; } .cnc-start:active { background: #2ecc71; }
  .cnc-hold { background: #c9961a; color: #111 !important; } .cnc-reset { background: #4a5560; }
  .cnc-estop { background: radial-gradient(circle at 40% 35%, #ff5a4a, #a01d12 70%); border-radius: 50% !important; width: 64px; height: 64px; min-height: 64px !important; border: 4px solid #e6c229 !important; font-size: 10px !important; }
  .cnc-tog { display: flex; flex-wrap: wrap; gap: 5px; }
  .cnc-tog button, .cnc-btn { min-height: 40px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); font: inherit; font-size: 13px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .cnc-tog button.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 30%, transparent); }
  .cnc-btn.acc { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .cnc-btn:disabled { opacity: .5; }
  .cnc-ov { display: grid; grid-template-columns: 70px 40px 1fr 40px; gap: 4px; align-items: center; font-size: 13px; }
  .cnc-ov button { height: 36px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); font-size: 18px; }
  .cnc-ov .v { text-align: center; font: 600 15px ui-monospace, Consolas, monospace; }
  .cnc-sec { font-size: 11px; letter-spacing: .09em; text-transform: uppercase; color: var(--sub); margin-top: 12px !important; }
  .cnc-row { display: flex; gap: 6px; align-items: center; } .cnc-row > .f { flex: 1; min-width: 0; }
  .cnc-in { min-height: 38px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); font: inherit; font-size: 13px; padding: 0 8px; width: 100%; box-sizing: border-box; }
  .cnc-ed { position: relative; height: 52vh; min-height: 260px; border: 1px solid var(--line); background: #0d1117; display: flex; overflow: hidden; }
  .cnc-nr { margin: 0; padding: 6px 6px 40px 4px; width: 34px; flex: none; text-align: right; color: #4b5866; font: 12.5px/18px ui-monospace, Consolas, monospace; overflow: hidden; background: #0a0d12; user-select: none; }
  .cnc-nr .e { color: #ff6b5e; font-weight: 700; } .cnc-nr .w { color: #f1c40f; }
  .cnc-edw { position: relative; flex: 1; min-width: 0; }
  .cnc-hl, .cnc-ta { position: absolute; inset: 0; margin: 0; padding: 6px 8px 40px; font: 12.5px/18px ui-monospace, Consolas, monospace; white-space: pre; overflow: auto; tab-size: 4; box-sizing: border-box; border: 0; }
  .cnc-hl { color: #c9d1d9; pointer-events: none; overflow: hidden; }
  .cnc-ta { background: transparent; color: transparent; caret-color: #fff; resize: none; outline: none; -webkit-text-fill-color: transparent; }
  .cnc-ta::selection { background: rgba(80,140,255,.35); -webkit-text-fill-color: transparent; }
  .cnc-hl .c { color: #6a7d8f; font-style: italic; } .cnc-hl .g { color: #ff9e64; } .cnc-hl .m { color: #f7768e; } .cnc-hl .t { color: #e0af68; font-weight: 700; }
  .cnc-hl .n { color: #7aa2f7; } .cnc-hl .a { color: #9ece6a; } .cnc-hl .v { color: #bb9af7; } .cnc-hl .k { color: #2ac3de; font-weight: 700; } .cnc-hl .o { color: #73daca; font-weight: 700; }
  .cnc-cur { position: absolute; left: 0; right: 0; height: 18px; background: rgba(255,224,138,.13); border-left: 3px solid #ffe08a; pointer-events: none; display: none; }
  .cnc-msgs { display: flex; flex-direction: column; gap: 3px; }
  .cnc-msg { display: flex; gap: 8px; align-items: baseline; font-size: 12.5px; padding: 6px 8px; background: var(--panel); border-left: 3px solid #888; min-height: 30px; }
  .cnc-msg.eroare { border-color: #e74c3c; } .cnc-msg.avert { border-color: #f1c40f; } .cnc-msg.info { border-color: #3498db; } .cnc-msg.ok { border-color: #2ecc71; }
  .cnc-msg .l { font: 600 11px ui-monospace, monospace; color: var(--sub); flex: none; min-width: 28px; }
  .cnc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; }
  .cnc-f { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: var(--sub); }
  .cnc-svg { width: 100%; background: #0d1117; border: 1px solid var(--line); display: block; }
  .cnc-tab { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .cnc-tab td, .cnc-tab th { padding: 5px 4px; border-bottom: 1px solid var(--line); text-align: left; }
  .cnc-tab th { color: var(--sub); font-weight: 400; font-size: 11px; }
  .cnc-tab input, .cnc-tab select { min-height: 34px; width: 100%; box-sizing: border-box; border: 1px solid var(--line); background: var(--panel); color: var(--fg); font: inherit; font-size: 12.5px; padding: 0 4px; }
  .cnc-sc { background: var(--panel); border: 1px solid var(--line); padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .cnc-sc.on { border-color: var(--accent); }
  .cnc-flux { display: flex; flex-direction: column; gap: 4px; }
  .cnc-flux .sag { font-size: 12px; color: var(--sub); padding: 2px 0 2px 22px; }
  .cnc-fl { display: flex; gap: 10px; align-items: center; background: var(--panel); border: 1px solid var(--line); border-left: 3px solid #666; padding: 8px; }
  .cnc-fl .n { font: 700 13px ui-monospace, monospace; color: var(--accent); width: 40px; flex: none; }
  .cnc-fl .d { display: flex; flex-direction: column; gap: 1px; font-size: 12.5px; } .cnc-fl .d span { color: var(--sub); } .cnc-fl .d .s { font-size: 12px; }
  .cnc-fl.acum { border-left-color: var(--accent); } .cnc-fl.gata { border-left-color: #2ecc71; } .cnc-fl.gata .d .s { color: #2ecc71; }
  .cnc-fluxtr { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; background: rgba(10,12,14,.82); color: #fff; opacity: 0; pointer-events: none; transition: opacity .45s; z-index: 5; }
  .cnc-fluxtr.on { opacity: 1; }
  .cnc-fluxtr .c { display: flex; align-items: center; gap: 14px; } .cnc-fluxtr .op { display: flex; flex-direction: column; align-items: center; }
  .cnc-fluxtr .op b { font: 700 18px ui-monospace, monospace; } .cnc-fluxtr .op span { font-size: 12px; opacity: .75; }
  .cnc-fluxtr .sag { font-size: 26px; color: var(--accent); animation: cncSag .9s infinite; } @keyframes cncSag { 50% { transform: translateX(6px); } }
  .cnc-fluxtr svg { width: 240px; height: 80px; } .cnc-fluxtr .sub { font-size: 12px; opacity: .8; }
  .cnc-sc .hd { display: flex; align-items: center; gap: 8px; } .cnc-sc .hd b { font: 700 13px ui-monospace, monospace; color: var(--accent); }
  .cnc-temp { height: 6px; background: #222; position: relative; } .cnc-temp i { position: absolute; left: 0; top: 0; bottom: 0; transition: width .3s; }
  .cnc-kpi { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .cnc-kpi div { background: var(--panel); border: 1px solid var(--line); padding: 8px; } .cnc-kpi b { display: block; font-size: 18px; font-weight: 600; } .cnc-kpi span { font-size: 11px; color: var(--sub); }
  .cnc-ai { font-size: 13.5px; line-height: 1.5; background: var(--panel); border: 1px solid var(--line); padding: 10px; word-break: break-word; }
  .cnc-ai pre { background: #0d1117; padding: 8px; overflow: auto; font: 12px/1.45 ui-monospace, monospace; max-height: 340px; margin: 6px 0; }
  .cnc-ai h3, .cnc-ai h4 { margin: 8px 0 4px; font-size: 14px; } .cnc-ai ul { margin: 4px 0; padding-left: 20px; } .cnc-ai p { margin: 5px 0; }
  .cnc-ai code { background: #0d1117; padding: 0 3px; font-size: 12px; }
  .cnc-pasi { font-size: 12.5px; color: var(--sub); display: flex; flex-direction: column; gap: 2px; } .cnc-pasi .ok { color: #2ecc71; } .cnc-pasi .bad { color: #e74c3c; } .cnc-pasi .w { color: #f1c40f; }
  .cnc-pasi .viu { color: var(--fg); display: flex; align-items: center; gap: 7px; }
  .cnc-spin { width: 12px; height: 12px; border: 2px solid var(--line); border-top-color: var(--accent); border-radius: 50%; animation: cncsp .8s linear infinite; flex: none; }
  @keyframes cncsp { to { transform: rotate(360deg); } }
  .cnc-aist:empty { display: none; } .cnc-aist { background: var(--panel); border: 1px solid var(--line); padding: 8px; }
  .cnc-airez { display: flex; flex-direction: column; gap: 6px; }
  .cnc-dif { background: #0d1117; margin: 0; padding: 6px 8px; font: 11.5px/1.45 ui-monospace, Consolas, monospace; max-height: 320px; overflow: auto; white-space: pre; }
  .cnc-dif .p { color: #7ee787; background: rgba(46,160,67,.15); } .cnc-dif .m { color: #ff7b72; background: rgba(248,81,73,.13); text-decoration: line-through; text-decoration-color: rgba(255,123,114,.5); } .cnc-dif .sep { color: #4b5866; }
  .cnc-3d { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; } .cnc-3d::-webkit-scrollbar { display: none; }
  .cnc-3dob { flex: none; width: 96px; display: flex; flex-direction: column; gap: 3px; background: var(--panel); border: 1px solid var(--line); color: var(--fg); font: inherit; font-size: 11px; padding: 3px; text-align: left; }
  .cnc-3dob img { width: 100%; height: 72px; object-fit: cover; background: #fff; display: block; } .cnc-3dob span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.25; }
  .cnc-tabs button.nou::after { content: ''; display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); margin-left: 5px; vertical-align: 2px; }
  @media (min-width: 900px) {
    .cnc-main { flex-direction: row; } .cnc-view, .cnc-view.mare { height: auto; flex: 1.35; min-height: 0; }
    .cnc-side { flex: 1; min-width: 380px; max-width: 560px; display: flex; flex-direction: column; min-height: 0; border-left: 1px solid var(--line); }
    .cnc-ed { height: calc(100vh - 330px); }
  }
  @media (max-width: 899px) { .cnc-side { display: flex; flex-direction: column; flex: 1; min-height: 0; } }
  `;
  if (!document.getElementById('cnc-css')) document.head.append(h('style', { id: 'cnc-css' }, CSS));

  // ------------------------------------------------------------------ încărcare nucleu, CAM, scenă
  let gata = null;
  const script = src => new Promise((ok, nu) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => nu(new Error('nu s-a încărcat ' + src)); document.head.append(s); });
  const incarca = () => gata || (gata = (async () => {
    if (!window.CNC) await script('apps/cnc/nucleu.js' + V);
    if (!window.CNCCAM) await script('apps/cnc/cam.js' + V);
    const sc = await import(new URL('apps/cnc/scena.js' + V, document.baseURI).href);
    return sc;
  })().catch(e => { gata = null; throw e; }));

  // ------------------------------------------------------------------ stare salvată
  const citeste = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { return {}; } };
  const scrie = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* plin */ } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f3 = v => (v == null || !isFinite(v)) ? '—' : (Math.round(v * 1000) / 1000).toFixed(3);
  const nr = (v, d = 0) => isFinite(v) ? (+v).toFixed(d) : '—';

  // ------------------------------------------------------------------ sunet (WebAudio, sintetizat)
  class Sunet {
    constructor() {
      const C = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.m = C.createGain(); this.m.gain.value = 0.55; this.m.connect(C.destination);
      const zg = () => { const b = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = C.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
      this.ax = C.createOscillator(); this.ax.type = 'sawtooth'; this.ax2 = C.createOscillator(); this.ax2.type = 'triangle';
      const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; this.axG = C.createGain(); this.axG.gain.value = 0;
      this.ax.connect(lp); this.ax2.connect(lp); lp.connect(this.axG); this.axG.connect(this.m); this.ax.start(); this.ax2.start();
      this.tai = C.createBiquadFilter(); this.tai.type = 'bandpass'; this.tai.Q.value = 3; this.taiG = C.createGain(); this.taiG.gain.value = 0;
      zg().connect(this.tai); this.tai.connect(this.taiG); this.taiG.connect(this.m);
      const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; this.emG = C.createGain(); this.emG.gain.value = 0;
      zg().connect(hp); hp.connect(this.emG); this.emG.connect(this.m);
      this.sv = C.createOscillator(); this.sv.type = 'sine'; this.svG = C.createGain(); this.svG.gain.value = 0; this.sv.connect(this.svG); this.svG.connect(this.m); this.sv.start();
      this.al = C.createOscillator(); this.al.type = 'square'; this.al.frequency.value = 880; this.alG = C.createGain(); this.alG.gain.value = 0; this.al.connect(this.alG); this.alG.connect(this.m); this.al.start();
      this.pornit = true;
    }
    set(p, v, k = 0.08) { p.setTargetAtTime(v, this.c.currentTime, k); }
    update(sim, viteza) {
      if (!this.pornit || !sim) return;
      const rpm = sim.rpm || 0, on = rpm > 1;
      this.set(this.ax.frequency, 38 + rpm * 0.035); this.set(this.ax2.frequency, 76 + rpm * 0.07);
      this.set(this.axG.gain, on ? 0.07 + Math.min(0.08, rpm / 60000) : 0, 0.25);
      const mrr = sim.stare === 'ruleaza' ? sim.mrrMed : 0;
      this.set(this.tai.frequency, 900 + Math.min(3000, rpm * 0.6)); this.set(this.taiG.gain, Math.min(0.32, mrr / 2500) * (viteza > 20 ? 0.6 : 1), 0.05);
      this.set(this.emG.gain, sim.racire && sim.stare !== 'alarma' ? 0.045 : 0, 0.2);
      const e = sim.ev[sim.i], rapid = sim.stare === 'ruleaza' && e && e.t === 'mutare' && e.tip === 'rapid';
      this.set(this.sv.frequency, 420 + (rapid ? 260 : 0)); this.set(this.svG.gain, rapid ? 0.02 : sim.stare === 'ruleaza' && e && e.t === 'mutare' ? 0.006 : 0, 0.05);
      this.set(this.alG.gain, sim.stare === 'alarma' ? (Math.sin(performance.now() / 120) > 0 ? 0.05 : 0) : 0, 0.01);
    }
    bip(fr = 1200, d = 0.07) { const o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.value = fr; g.gain.value = 0.08; o.connect(g); g.connect(this.m); o.start(); g.gain.setTargetAtTime(0, this.c.currentTime + d * 0.6, 0.02); o.stop(this.c.currentTime + d + 0.1); }
    taciturn() { this.pornit = false; for (const g of [this.axG, this.taiG, this.emG, this.svG, this.alG]) g.gain.value = 0; }
    reia() { this.pornit = true; this.c.resume?.(); }
  }

  // ------------------------------------------------------------------ evidențiere sintaxă
  function evidentiaza(text, marc) {
    return text.split('\n').map((l, i) => {
      let s = esc(l);
      s = s.replace(/(\([^)]*\)?|;.*$)|\b(IF|GOTO|CALL|RTS)\b|^(\s*\/?\s*O[A-Z0-9]+)|^(\s*N[A-Z0-9]+)|\b(VC\d+|#\d+)|\b(G\d+(?:\.\d+)?)|\b(M\d+)|\b(T\d+)|\b([XYZAIJKRLFSDQUWHBPEN])(?==|\[|[-+]?\d|\.)/gi, (m, c, k, o, n, v, g, mm, t, a) =>
        c ? '<span class="c">' + c + '</span>' : k ? '<span class="k">' + k + '</span>' : o ? '<span class="o">' + o + '</span>' : n ? '<span class="n">' + n + '</span>' : v ? '<span class="v">' + v + '</span>' : g ? '<span class="g">' + g + '</span>' : mm ? '<span class="m">' + mm + '</span>' : t ? '<span class="t">' + t + '</span>' : '<span class="a">' + a + '</span>');
      void marc; void i;
      return s;
    }).join('\n') + '\n';
  }
  // markdown simplu și sigur (fără HTML din răspuns)
  function md(text, laCod) {
    const out = h('div', { class: 'cnc-ai' });
    const parti = String(text).split(/```[a-z]*\n?/i);
    parti.forEach((p, k) => {
      if (k % 2) {
        const cod = p.replace(/\n$/, '');
        const pre = h('pre', {}, cod);
        out.append(pre);
        if (laCod) out.append(h('div', { class: 'cnc-row' }, h('button', { class: 'cnc-btn acc', onclick: () => laCod(cod) }, 'Pune în editor'), h('button', { class: 'cnc-btn', onclick: () => navigator.clipboard?.writeText(cod).then(() => toast('Copiat')) }, 'Copiază')));
        return;
      }
      let html = '', inList = false;
      for (const l0 of p.split('\n')) {
        let l = esc(l0).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
        const li = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
        if (li) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + li[1] + '</li>'; continue; }
        if (inList) { html += '</ul>'; inList = false; }
        const hd = /^#{1,4}\s*(.*)$/.exec(l);
        if (hd) html += '<h4>' + hd[1] + '</h4>'; else if (l.trim()) html += '<p>' + l + '</p>';
      }
      if (inList) html += '</ul>';
      out.append(h('div', { html }));
    });
    return out;
  }

  register({
    id: 'cnc', name: 'Atelier CNC', icon: 'cnc', color: '#d35400',
    build(el, st) {
      el.classList.add('cnc');
      const S = st.S = Object.assign({ masina: 'strung', prog: {}, semif: {}, material: {}, scule: {}, piesa: {}, salvate: [], viteza: 5, sunet: true, traseu: true, ov: { f: 100, r: 100, s: 100 }, span: {}, uzuraS: {} }, citeste());
      S.span = S.span || {}; S.uzuraS = S.uzuraS || {};
      const salveaza = () => scrie(S);
      st.salveaza = salveaza;
      // ---------- șpanul din tavă (volum afânat, mm³) și uzura sculelor: se adună de la o piesă la alta
      const spanCur = () => S.span[tip()] || (S.span[tip()] = { V: 0, piese: 0, perPiesa: 0, timpPiesa: 0 });
      st.spanCur = spanCur;
      function golesteSpan() {
        const sp = spanCur(), L = litri(sp.V);
        Object.assign(sp, { V: 0, piese: 0, av80: false, av100: false }); st.scena?.golesteSpan(); salveaza();
        if (st.sim && st.sim.stare === 'alarma' && /șpan/.test(st.sim.alarma?.msg || '')) resetare();
        arataAlarma(null); toast(L > 0 ? '🗑 Am golit ' + L + ' L de șpan' : 'Tava era goală'); navigator.vibrate?.(20);
      }
      function placuteNoi() { const u = S.uzuraS[tip()] || {}; for (const k of Object.keys(u)) u[k] = 0; if (st.sim) st.sim.avert = st.sim.avert.filter(a => !/^uzura/.test(a)); salveaza(); toast('🔧 Plăcuțe noi pe toate sculele'); }
      st.golesteSpan = golesteSpan; st.placuteNoi = placuteNoi;
      const hd = appHead('ATELIER CNC', 'mașini virtuale');
      // ---------- bara de sus
      const bStr = h('button', { onclick: () => schimbaMasina('strung') }, 'Strung'), bFr = h('button', { onclick: () => schimbaMasina('freza') }, 'Freză 4 axe');
      const lamp = h('span', { class: 'cnc-lamp' }), numeP = h('div', { class: 'cnc-nume' });
      const bar = h('div', { class: 'cnc-bar' }, h('div', { class: 'cnc-seg' }, bStr, bFr), numeP, lamp);
      // ---------- vederea 3D
      const dro = h('div', { class: 'cnc-dro' });
      const alarma = h('div', { class: 'cnc-alarma' }), flash = h('div', { class: 'cnc-flash' });
      const inc = h('div', { class: 'cnc-incarca' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')), h('div', {}, 'se pregătește atelierul…'));
      const vb = (icon, titlu, run) => { const b = h('button', { 'aria-label': titlu, title: titlu, html: icon, onclick: run }); return b; };
      const ICO = {
        vedere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
        traseu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 18c4 0 4-12 9-12s5 12 9 12" stroke-dasharray="3 2"/></svg>',
        sunet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/></svg>',
        mare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
        usa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="3" width="14" height="18"/><path d="M8 6h8v8H8z"/></svg>',
      };
      const VEDERI = [['general', 'Exterior'], ['interior', 'Interior'], ['aproape', 'Aproape'], ['piesa', 'Piesa'], ['sus', 'De sus'], ['scula', 'Urmărește scula']];
      const bVed = vb(ICO.vedere, 'vedere', () => { const k = (VEDERI.findIndex(v => v[0] === st.vedere) + 1) % VEDERI.length; seteazaVedere(VEDERI[k][0]); toast('Vedere: ' + VEDERI[k][1]); });
      const bTr = vb(ICO.traseu, 'traseul sculei', () => { S.traseu = !S.traseu; bTr.classList.toggle('on', S.traseu); salveaza(); st.scena?.traseu(st.sim?.rez.ev, S.traseu); });
      const bSn = vb(ICO.sunet, 'sunet', () => { S.sunet = !S.sunet; bSn.classList.toggle('on', S.sunet); salveaza(); if (S.sunet) porniSunet(); else st.sunet?.taciturn(); });
      const bMare = vb(ICO.mare, 'mărește', () => { view.classList.toggle('mare'); setTimeout(() => st.scena?.dimensiune(), 320); });
      const bUsa = vb(ICO.usa, 'ușa', () => comutaUsa());
      bTr.classList.toggle('on', S.traseu); bSn.classList.toggle('on', S.sunet);
      const VIT = [1, 2, 5, 20, 100];
      const vitBtns = VIT.map(v => h('button', { onclick: () => { S.viteza = v; salveaza(); marcheazaViteza(); } }, v + '×'));
      const marcheazaViteza = () => vitBtns.forEach((b, k) => b.classList.toggle('on', VIT[k] === S.viteza));
      marcheazaViteza();
      const view = h('div', { class: 'cnc-view' }, inc, dro, h('div', { class: 'cnc-vbtn' }, bVed, bTr, bSn, bUsa, bMare), h('div', { class: 'cnc-viteza' }, ...vitBtns), alarma, flash);
      // ---------- file
      const TABURI = [['panou', 'Panou'], ['program', 'Program'], ['piesa', 'Piesă'], ['flux', 'Flux'], ['scule', 'Scule'], ['analiza', 'Analiză'], ['ai', 'AI']];
      const pane = h('div', { class: 'cnc-pane' });
      const tabBtns = TABURI.map(([id, t]) => h('button', { onclick: () => arataTab(id) }, t));
      const side = h('div', { class: 'cnc-side' }, h('div', { class: 'cnc-tabs' }, ...tabBtns), pane);
      el.append(hd.el, bar, h('div', { class: 'cnc-main' }, view, side));
      Object.assign(st, { view, dro, alarma, flash, inc, pane, lamp, numeP, vedere: 'interior', usa: false, lumina: true, tab: 'panou', ultimLn: 0 });

      // ================================================================== helpers mașină
      const tip = () => S.masina;
      const prog = () => S.prog[tip()] || (S.prog[tip()] = (() => { const ex = CNC.EXEMPLE.find(e => e.tip === tip()); return { nume: ex.nume, cod: ex.cod }; })());
      const semif = () => S.semif[tip()] || (S.semif[tip()] = { ...CNC.EXEMPLE.find(e => e.tip === tip()).semif });
      const material = () => S.material[tip()] || (S.material[tip()] = CNC.EXEMPLE.find(e => e.tip === tip()).material);
      const scule = () => S.scule[tip()] || (S.scule[tip()] = JSON.parse(JSON.stringify(tip() === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA)));
      const piesa = () => S.piesa[tip()] || (S.piesa[tip()] = tip() === 'strung' ? CNCCAM.strungImplicit() : CNCCAM.frezaImplicit());
      Object.assign(st, { tip, prog, semif, material, scule, piesa });
      const matNou = () => tip() === 'strung' ? new CNC.MaterialStrung({ ...semif(), fata: 1 }) : new CNC.MaterialFreza({ ...semif(), maxCelule: (navigator.hardwareConcurrency || 4) >= 8 ? 1300000 : 900000 });
      const cfgScena = () => { const m = CNC.MATERIALE[material()] || CNC.MATERIALE.otel; return { semif: semif(), scule: scule(), culoare: m.culoare, aschie: m.aschie, material: material() }; };
      st.matNou = matNou;

      const seteazaVedere = v => { st.vedere = v; st.scena?.vedere(v); };
      const comutaUsa = () => {
        st.usa = !st.usa; st.scena?.usa(st.usa); bUsa.classList.toggle('on', st.usa); st.sunet?.bip(st.usa ? 500 : 700, 0.12);
        if (st.usa && st.sim && st.sim.stare === 'ruleaza') { st.sim.stare = 'pauza'; st.sim.motiv = 'ușa deschisă'; st.sim.dir = 0; arataAlarma('Ușa s-a deschis în timpul ciclului — mașina s-a oprit (interblocare). Închide ușa și apasă CYCLE START.', true); }
        st.randeazaPanou?.();
      };
      st.comutaUsa = comutaUsa;
      function arataAlarma(msg, galben) {
        if (!msg) { alarma.classList.remove('on'); return; }
        alarma.textContent = msg; alarma.classList.toggle('galben', !!galben); alarma.classList.add('on');
      }
      st.arataAlarma = arataAlarma;
      const porniSunet = () => {
        if (!S.sunet) return;
        try { if (!st.sunet) st.sunet = new Sunet(); else st.sunet.reia(); } catch { /* fără audio */ }
      };
      st.porniSunet = porniSunet;

      // ================================================================== simulatorul
      st.cfgOpt = () => ({ scule: scule() });
      // sculele se pun singure: ce cere programul (T…, comentarii, cicluri, adâncimi) se montează / se potrivește
      function sculeAuto() {
        const p = prog(), cheie = tip() + '|' + p.cod.length + '|' + p.cod.slice(0, 200) + p.cod.slice(-200);
        if (S.sculeAuto === false || st.codAuto === cheie) return;
        st.codAuto = cheie;
        let a; try { a = CNC.sculeAutomat(p.cod, tip(), scule()); } catch { return; }
        if (!a.schimbari.length) return;
        const montate = a.schimbari.filter(x => !/nu poate|mai mult decât/.test(x));
        if (montate.length) {
          S.scule[tip()] = a.scule; salveaza();
          if (st.scena) { st.scena.masina(tip(), cfgScena()); if (st.mat) st.scena.material(st.mat); }
        }
        toast('🔧 ' + a.schimbari.slice(0, 2).join(' · ') + (a.schimbari.length > 2 ? ' · +' + (a.schimbari.length - 2) : ''), 4000);
        st.sculeMesaje = a.schimbari;
      }
      st.sculeAuto = sculeAuto;
      function simNou(o = {}) {
        sculeAuto();
        const p = prog();
        const rez = CNC.interpreteaza(p.cod, tip(), st.cfgOpt());
        if (o.materialNou || !st.mat) { st.mat = matNou(); st.scena?.material(st.mat); }
        const sim = new CNC.Simulator(tip(), rez, { scule: scule(), material: material(), matObj: st.mat });
        if (st.sim && st.sim.tip === tip()) sim.temp = st.sim.temp;
        sim.uzura = S.uzuraS[tip()] || (S.uzuraS[tip()] = {}); // uzura muchiilor se păstrează de la o piesă la alta, până pui plăcuțe noi
        sim.ovF = S.ov.f / 100; sim.ovR = S.ov.r / 100; sim.ovS = S.ov.s / 100; sim.blocUnic = !!st.blocUnic; sim.stopOpt = st.stopOpt !== false;
        st.sim = sim; st.codSim = p.cod; st.alarmaVazuta = null; st.terminatVazut = false;
        st.scena?.traseu(rez.ev, S.traseu);
        st.analizaRapida = CNC.analiza(rez, tip(), scule());
        st.marcheazaMesaje?.(rez.mesaje);
        arataAlarma(null);
        return sim;
      }
      st.simNou = simNou;
      function cycleStart() {
        porniSunet();
        if (st.usa) { arataAlarma('Ușa e deschisă — închide ușa ca să pornești ciclul.', true); st.sunet?.bip(300, 0.25); anim.shake?.(view); return; }
        const s = st.sim;
        if (s && s.stare === 'alarma') { toast('Apasă RESET după alarmă.'); return; }
        if (s && s.stare === 'pauza' && st.codSim === prog().cod) { s.stare = 'ruleaza'; arataAlarma(null); st.sunet?.bip(); return; }
        if (spanCur().V >= CAP_SPAN[tip()]) { arataAlarma('Tava de șpan e plină (' + litri(spanCur().V) + ' L) — golește-o din panou: „Golește șpanul”.', true); st.sunet?.bip(300, 0.25); return; }
        let materialNou = false;
        if (s && s.terminat) { materialNou = true; toast('Semifabricat nou prins în ' + (tip() === 'strung' ? 'mandrină' : 'dispozitiv')); }
        const sim = simNou({ materialNou });
        sim.stare = 'ruleaza'; st.sunet?.bip();
      }
      function feedHold() { const s = st.sim; if (s && s.stare === 'ruleaza') { s.stare = 'pauza'; s.motiv = 'FEED HOLD'; st.sunet?.bip(600); } }
      function resetare() { const s = st.sim; const t = s ? { temp: s.temp } : null; simNou(); if (t) Object.assign(st.sim, t); st.sunet?.bip(900); toast('RESET — programul revine la început, sculele în poziția de referință.'); }
      function urgenta() { const s = st.sim; porniSunet(); if (s) { s.alarm('OPRIRE DE URGENȚĂ apăsată', false); s.i = s.ev.length; } st.sunet?.bip(250, 0.3); }
      function piesaNoua() { simNou({ materialNou: true }); toast('Semifabricat nou'); }
      function instant() {
        if (!st.sim || st.sim.terminat || st.sim.stare === 'alarma' || st.codSim !== prog().cod) simNou({ materialNou: !!(st.sim && st.sim.terminat) });
        const t0 = performance.now(); st.sim.ruleazaTot(12);
        if (st.sim.stare === 'ruleaza') { st.sim.stare = 'pauza'; toast('Simularea a fost oprită după 12 s de calcul.'); }
        st.sim.mrrMed = 0; toast('Rezultat calculat în ' + Math.round(performance.now() - t0) + ' ms');
      }
      Object.assign(st, { cycleStart, feedHold, resetare, urgenta, piesaNoua, instant });

      // ================================================================== file
      const RAND = {};
      function arataTab(id) {
        st.tab = id; tabBtns.forEach((b, k) => b.classList.toggle('on', TABURI[k][0] === id));
        pane.replaceChildren(); pane.scrollTop = 0;
        RAND[id](pane);
        anim.stagger?.(pane);
      }
      st.arataTab = arataTab;

      // ----- PANOU
      RAND.panou = p => {
        const osp = h('div', { class: 'cnc-osp' });
        const bs = h('button', { class: 'cnc-start', onclick: cycleStart }, h('span', {}, '▶'), 'CYCLE START');
        const bh = h('button', { class: 'cnc-hold', onclick: feedHold }, h('span', {}, '❚❚'), 'FEED HOLD');
        const br = h('button', { class: 'cnc-reset', onclick: resetare }, h('span', {}, '↺'), 'RESET');
        const be = h('button', { class: 'cnc-estop', onclick: urgenta, 'aria-label': 'oprire de urgență' }, 'STOP');
        const tog = (lbl, get, set) => { const b = h('button', { onclick: () => { set(!get()); b.classList.toggle('on', get()); } }, lbl); b.classList.toggle('on', get()); return b; };
        const bBloc = tog('Bloc cu bloc', () => !!st.blocUnic, v => { st.blocUnic = v; if (st.sim) st.sim.blocUnic = v; });
        const bM01 = tog('Oprire M01', () => st.stopOpt !== false, v => { st.stopOpt = v; if (st.sim) st.sim.stopOpt = v; });
        const bUsaP = h('button', { onclick: comutaUsa }, st.usa ? 'Închide ușa' : 'Deschide ușa');
        const bLum = tog('Lumină', () => st.lumina, v => { st.lumina = v; st.scena?.lumina(v); });
        const bEm = tog('Emulsie manual', () => !!(st.sim && st.sim.racire), v => { if (st.sim) st.sim.racire = v; });
        const ov = (lbl, k, pas, min, max) => {
          const v = h('div', { class: 'v' }, S.ov[k] + '%');
          const set = x => { S.ov[k] = Math.max(min, Math.min(max, x)); v.textContent = S.ov[k] + '%'; if (st.sim) { st.sim.ovF = S.ov.f / 100; st.sim.ovR = S.ov.r / 100; st.sim.ovS = S.ov.s / 100; } salveaza(); };
          return h('div', { class: 'cnc-ov' }, h('span', {}, lbl), h('button', { onclick: () => set(S.ov[k] - pas) }, '−'), v, h('button', { onclick: () => set(S.ov[k] + pas) }, '+'));
        };
        const mdi = h('input', { class: 'cnc-in', placeholder: tip() === 'strung' ? 'MDI, ex. G00 X60 Z10' : 'MDI, ex. G00 Z50 A90', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', onkeydown: e => { if (e.key === 'Enter') ruleazaMDI(mdi.value); } });
        const axe = tip() === 'strung' ? ['X', 'Z'] : ['X', 'Y', 'Z', 'A'];
        st.jogAx = axe.includes(st.jogAx) ? st.jogAx : axe[axe.length - 1]; st.jogPas = st.jogPas || 1;
        const axBtns = axe.map(a => { const b = h('button', { onclick: () => { st.jogAx = a; axBtns.forEach(x => x.classList.toggle('on', x === b)); } }, a); b.classList.toggle('on', a === st.jogAx); return b; });
        const pasBtns = [0.1, 1, 10].map(v => { const b = h('button', { onclick: () => { st.jogPas = v; pasBtns.forEach(x => x.classList.toggle('on', x === b)); } }, v + (tip() === 'freza' && st.jogAx === 'A' ? '°' : '')); b.classList.toggle('on', v === st.jogPas); return b; });
        p.append(osp,
          h('div', { class: 'cnc-ctrl' }, bs, bh, br, be),
          h('div', { class: 'cnc-tog' }, bBloc, bM01, bUsaP, bEm, bLum),
          h('div', { class: 'cnc-tog' }, h('button', { onclick: () => st.golesteSpan() }, '🗑 Golește șpanul'), h('button', { onclick: () => st.placuteNoi() }, '🔧 Plăcuțe noi')),
          h('div', { class: 'cnc-sec' }, 'override'),
          ov('Avans', 'f', 10, 0, 200), ov('Rapid', 'r', 25, 25, 100), ov('Turație', 's', 10, 50, 120),
          h('div', { class: 'cnc-sec' }, 'semifabricat și rezultat'),
          h('div', { class: 'cnc-tog' }, h('button', { onclick: piesaNoua }, 'Semifabricat nou'), h('button', { onclick: instant }, '⚡ Rezultat instant'), h('button', { onclick: () => { st.arataTab('analiza'); } }, 'Analiză')),
          h('div', { class: 'cnc-sec' }, 'MDI și JOG (mod manual)'),
          h('div', { class: 'cnc-row' }, h('div', { class: 'f' }, mdi), h('button', { class: 'cnc-btn acc', onclick: () => ruleazaMDI(mdi.value) }, 'Execută')),
          h('div', { class: 'cnc-row' }, h('div', { class: 'cnc-tog' }, ...axBtns), h('div', { class: 'cnc-tog' }, ...pasBtns)),
          h('div', { class: 'cnc-row' }, h('button', { class: 'cnc-btn f', onclick: () => jog(-1) }, '− ' + 'JOG'), h('button', { class: 'cnc-btn f', onclick: () => jog(1) }, 'JOG +')),
        );
        st.osp = osp; st.bUsaP = bUsaP; randeazaOsp(true);
      };
      st.randOsp = () => randeazaOsp();
      st.randeazaPanou = () => { if (st.tab === 'panou' && st.bUsaP) st.bUsaP.textContent = st.usa ? 'Închide ușa' : 'Deschide ușa'; };
      function ruleazaMDI(text, tacut) {
        text = String(text || '').trim(); if (!text) return;
        porniSunet();
        if (st.usa && /M0?[34]/i.test(text)) { arataAlarma('Ușa e deschisă — axul nu pornește.', true); return; }
        const s = st.sim;
        if (s && s.stare === 'ruleaza') { toast('Mașina e în ciclu — apasă FEED HOLD sau RESET.'); return; }
        if (s && s.stare === 'alarma') { toast('Apasă RESET după alarmă.'); return; }
        const opt = { scule: scule(), start: s ? { ...s.poz } : null, scula: s ? s.scula : 0, h0: true, ax: s && s.dir ? { dir: s.dir, s: s.rs.s, css: s.rs.css, smax: s.rs.smax } : null };
        const rez = CNC.interpreteaza(text + '\nM30', tip(), opt);
        const er = rez.mesaje.find(m => m.niv === 'eroare'); if (er) { toast('MDI: ' + er.msg); return; }
        const sim = new CNC.Simulator(tip(), rez, { scule: scule(), material: material(), matObj: st.mat });
        if (s) { sim.poz = { ...s.poz }; sim.temp = s.temp; sim.uzura = s.uzura; sim.racire = s.racire; sim.scula = s.scula; sim.dir = s.dir; sim.rs = s.rs; }
        sim.ovF = S.ov.f / 100; sim.ovR = S.ov.r / 100; sim.ovS = S.ov.s / 100; sim.mdi = true;
        st.sim = sim; st.codSim = null; sim.stare = 'ruleaza';
        if (!tacut) st.sunet?.bip();
      }
      function jog(sg) {
        const a = st.jogAx, d = st.jogPas * sg, f = a === 'A' ? 3600 : 2000;
        const cod = tip() === 'strung' ? 'G94 G91 G01 ' + a + (a === 'X' ? d * 2 : d) + ' F' + f : 'G91 G01 ' + a + d + ' F' + f;
        ruleazaMDI(cod, true);
      }
      function randeazaOsp(tot) {
        const s = st.sim, o = st.osp; if (!o || !o.isConnected) return;
        const p = s ? s.poz : null, M = CNC.MASINI[tip()];
        const linii = prog().cod.split('\n');
        const ln = s ? s.ln : 0;
        const e = s ? s.ev[Math.min(s.i, s.ev.length - 1)] : null;
        const sc = s ? s.scl() : null, T = s && s.scula ? (s.temp[s.scula] || 22) : 22, uz = s && s.scula ? (s.uzura[s.scula] || 0) : 0;
        const stare = !s ? 'GATA' : s.stare === 'ruleaza' ? (s.mdi ? 'MDI' : 'AUTO') + ' · RULEAZĂ' : s.stare === 'pauza' ? 'OPRIT · ' + (s.motiv || '').toUpperCase() : s.stare === 'alarma' ? 'ALARMĂ' : s.terminat ? 'PROGRAM TERMINAT' : 'GATA DE PORNIRE';
        const avans = e && e.t === 'mutare' && e.tip !== 'rapid' ? (e.fr ? 'F ' + e.fr + ' mm/rot (filet)' : e.avansRot ? 'F ' + e.f + ' mm/rot' : 'F ' + e.f + ' mm/min') : e && e.t === 'mutare' ? 'RAPID ' + S.ov.r + '%' : 'F —';
        const pozs = tip() === 'strung' ? [['X', p && p.x], ['Z', p && p.z]] : [['X', p && p.x], ['Y', p && p.y], ['Z', p && p.z], ['A', p && p.a]];
        const est = st.analizaRapida ? CNC.fmtTimp(st.analizaRapida.total) : '—';
        o.innerHTML = '<div class="h"><span>' + esc(M.dialect.toUpperCase()) + '</span><span>' + esc(stare) + '</span></div>' +
          '<div class="h"><span>' + esc((prog().nume || '').slice(0, 34)) + '</span><span>N ' + (ln || '—') + '</span></div>' +
          '<div class="poz">' + pozs.map(([a, v]) => '<div><i>' + a + '</i>' + f3(v) + '</div>').join('') + '</div>' +
          '<div class="r"><span>S ' + nr(s ? s.rpm : 0) + ' rot/min' + (s && s.rs.css ? ' (G96 ' + s.rs.s + ' m/min)' : '') + '</span><span>' + esc(avans) + '</span></div>' +
          '<div class="r"><span>T' + String(s ? s.scula : 0).padStart(2, '0') + ' ' + esc(sc ? sc.nume : '—') + '</span><span>' + (s && s.racire ? 'EMULSIE ●' : 'emulsie ○') + ' · ' + (st.usa ? 'UȘĂ DESCHISĂ' : 'ușă închisă') + '</span></div>' +
          '<div class="cnc-bars"><span>Sarcină ax</span><div class="b"><i style="width:' + Math.min(100, s ? s.sarcina : 0) + '%;background:' + ((s && s.sarcina > 90) ? '#e74c3c' : '#2ecc71') + '"></i></div><span>' + nr(s ? s.sarcina : 0) + '%</span>' +
          '<span>Temp. sculă</span><div class="b"><i style="width:' + Math.min(100, (T - 22) / 8) + '%;background:' + (T > 600 ? '#e74c3c' : T > 350 ? '#e67e22' : '#f1c40f') + '"></i></div><span>' + nr(T) + ' °C</span>' +
          '<span>Uzură</span><div class="b"><i style="width:' + Math.min(100, uz) + '%;background:#9b59b6"></i></div><span>' + nr(uz) + '%</span></div>' +
          (() => { const sp = spanCur(), cap = CAP_SPAN[tip()], fr = sp.V / cap, rest = sp.perPiesa > 0 ? Math.max(0, Math.floor((cap - sp.V) / sp.perPiesa)) : null;
            const ra = s && s.raFin ? 'Ra ' + s.raFin.toFixed(s.raFin < 1 ? 2 : 1) + ' µm' : '';
            return '<div class="cnc-bars"><span>Șpan tavă</span><div class="b"><i style="width:' + Math.min(100, fr * 100) + '%;background:' + (fr >= 1 ? '#e74c3c' : fr >= 0.8 ? '#e67e22' : '#7f8c8d') + '"></i></div><span>' + Math.round(fr * 100) + '%</span></div>' +
              '<div class="r"><span>' + litri(sp.V) + ' / ' + litri(cap) + ' L' + (rest != null ? ' · golește după ~' + rest + (rest === 1 ? ' piesă' : ' piese') + (sp.timpPiesa ? ' (' + CNC.fmtTimp(rest * (sp.timpPiesa + 20)) + ')' : '') : '') + '</span><span>' + ra + '</span></div>'; })() +
          '<div class="r" style="margin-top:3px"><span>Timp ciclu ' + CNC.fmtTimp(s ? s.timp : 0) + ' / ' + est + '</span><span>' + (s ? Math.round(s.volTot / 1000) : 0) + ' cm³ scoși</span></div>' +
          '<div class="bl">' + (ln ? '<span class="u">' + String(ln).padStart(4) + ' </span>' + esc((linii[ln - 1] || '').slice(0, 60)) : '—') + '</div>';
        void tot;
      }

      // ----- PROGRAM (editor)
      RAND.program = p => {
        const nrs = h('pre', { class: 'cnc-nr' }), hl = h('pre', { class: 'cnc-hl', 'aria-hidden': 'true' }), cur = h('div', { class: 'cnc-cur' });
        const ta = h('textarea', { class: 'cnc-ta', spellcheck: 'false', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', wrap: 'off' });
        ta.value = prog().cod;
        const ed = h('div', { class: 'cnc-ed' }, nrs, h('div', { class: 'cnc-edw' }, hl, cur, ta));
        const msgs = h('div', { class: 'cnc-msgs' });
        let marc = {};
        const rand = () => {
          hl.innerHTML = evidentiaza(ta.value);
          const n = ta.value.split('\n').length;
          let s = ''; for (let i = 1; i <= n; i++) s += (marc[i] ? '<span class="' + marc[i] + '">' + i + '</span>' : i) + '\n';
          nrs.innerHTML = s; sync();
        };
        const sync = () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; nrs.scrollTop = ta.scrollTop; pozCur(); };
        const pozCur = () => { const ln = st.sim && st.codSim === ta.value ? st.sim.ln : 0; if (!ln) { cur.style.display = 'none'; return; } cur.style.display = 'block'; cur.style.top = (6 + (ln - 1) * 18 - ta.scrollTop) + 'px'; };
        st.pozCur = () => { if (ta.isConnected) pozCur(); };
        let tm;
        ta.oninput = () => { prog().cod = ta.value; clearTimeout(tm); tm = setTimeout(() => { rand(); salveaza(); }, 120); };
        ta.onscroll = sync;
        const mergiLa = ln => {
          const L = ta.value.split('\n'); let poz = 0; for (let i = 0; i < ln - 1 && i < L.length; i++) poz += L[i].length + 1;
          ta.focus({ preventScroll: true }); ta.setSelectionRange(poz, poz + (L[ln - 1] || '').length);
          ta.scrollTop = Math.max(0, (ln - 4) * 18); sync();
        };
        st.mergiLa = mergiLa;
        const verifica = () => {
          const rez = CNC.interpreteaza(ta.value, tip(), st.cfgOpt());
          st.marcheazaMesaje(rez.mesaje);
          const a = CNC.analiza(rez, tip(), scule());
          if (!rez.mesaje.some(m => m.niv === 'eroare')) msgs.prepend(h('div', { class: 'cnc-msg ok' }, h('span', { class: 'l' }, 'OK'), h('span', {}, 'Fără erori de program · timp estimat ' + CNC.fmtTimp(a.total) + ' · ' + a.scule.length + ' scule. Coliziunile se văd la rulare sau în Analiză.')));
        };
        st.marcheazaMesaje = mesaje => {
          marc = {}; for (const m of mesaje) if (m.ln) marc[m.ln] = m.niv === 'eroare' ? 'e' : (marc[m.ln] || (m.niv === 'avert' ? 'w' : ''));
          msgs.replaceChildren(...mesaje.slice(0, 60).map(m => h('div', { class: 'cnc-msg ' + m.niv, onclick: () => mergiLa(m.ln) }, h('span', { class: 'l' }, 'L' + m.ln), h('span', {}, m.msg))));
          if (ta.isConnected) rand();
        };
        const deschide = () => {
          const ex = CNC.EXEMPLE.map(e => ({ label: (e.tip === 'strung' ? 'Strung · ' : 'Freză · ') + e.nume, run: () => incarcaExemplu(e) }));
          const sv = S.salvate.filter(x => x.tip === tip()).map((x, k) => ({ label: '★ ' + x.nume, run: () => { prog().nume = x.nume; prog().cod = x.cod; ta.value = x.cod; rand(); salveaza(); st.actualizeazaNume(); simNou(); } }));
          sheet('Deschide program', [...sv, ...ex, { label: 'Din fișier (.MIN, .NC, .TXT)…', run: () => fisier.click() }]);
        };
        const fisier = h('input', { type: 'file', accept: '.min,.MIN,.ssb,.SSB,.nc,.NC,.txt,.TXT,.mpf,.eia,.tap,.gcode', style: { display: 'none' }, onchange: async () => {
          const fl = fisier.files[0]; if (!fl) return; const t = await fl.text();
          prog().nume = fl.name; prog().cod = t.replace(/\r\n/g, '\n'); ta.value = prog().cod; rand(); salveaza(); st.actualizeazaNume(); simNou(); verifica(); toast('Încărcat ' + fl.name);
        } });
        const salveazaProg = async () => {
          const n = await ask('Numele programului', prog().nume || 'O1000'); if (!n) return;
          prog().nume = n; const k = S.salvate.findIndex(x => x.nume === n && x.tip === tip());
          const o = { nume: n, tip: tip(), cod: ta.value, t: Date.now() }; if (k >= 0) S.salvate[k] = o; else S.salvate.unshift(o);
          S.salvate = S.salvate.slice(0, 40); salveaza(); st.actualizeazaNume(); toast('Salvat în Atelier CNC');
        };
        const descarca = () => {
          const nume = (prog().nume || 'PROGRAM').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 30) + '.MIN';
          const a = h('a', { href: URL.createObjectURL(new Blob([ta.value.replace(/\n/g, '\r\n')], { type: 'text/plain' })), download: nume }); document.body.append(a); a.click(); a.remove();
        };
        const nou = async () => { if (!(await confirmBox('Program nou', 'Ștergi codul din editor?', 'da'))) return; prog().nume = 'O1000'; ta.value = prog().cod = tip() === 'strung' ? 'O1000 (PROGRAM NOU)\nG50 S3000\nT010101\nG96 S200 M03\nG00 X54 Z2 M08\n\nG00 X200 Z150 M09\nM05\nM30\n' : 'O2000 (PROGRAM NOU)\nG15 H1\nT2 M06\nG56 H2\nS6000 M03\nG00 X0 Y0 Z50 M08\n\nG00 Z100 M09\nM05\nM30\n'; rand(); salveaza(); st.actualizeazaNume(); };
        p.append(h('div', { class: 'cnc-tog' }, h('button', { onclick: deschide }, 'Deschide'), h('button', { onclick: nou }, 'Nou'), h('button', { onclick: salveazaProg }, 'Salvează'), h('button', { onclick: descarca }, '.MIN'), h('button', { class: 'on', onclick: verifica }, 'Verifică'), h('button', { onclick: () => { simNou(); arataTab('panou'); toast('Program încărcat în mașină — apasă CYCLE START'); } }, 'În mașină')), ed, fisier, msgs);
        rand(); if (st.sim) st.marcheazaMesaje(st.sim.rez.mesaje);
      };
      const incarcaExemplu = e => {
        if (e.tip !== tip()) schimbaMasina(e.tip, true);
        prog().nume = e.nume; prog().cod = e.cod; S.semif[tip()] = { ...e.semif }; S.material[tip()] = e.material; salveaza();
        st.scena?.masina(tip(), cfgScena()); st.mat = null; simNou({ materialNou: true }); st.actualizeazaNume();
        st.scena?.tinta(null); st.tintaActiva = false; arataTab(st.tab);
        toast('Exemplu: ' + e.nume);
      };
      st.incarcaExemplu = incarcaExemplu;

      // ----- FLUX: aceeași piesă trece prin mașini (OP10 strung → OP20 freză 4 axe, prinsă pe axa A)
      const fluxCurent = () => ({ id: 'curent', nume: 'Programele mele (strung → freză)', descriere: 'Programul din strung, apoi programul din freză; piesa strunjită devine semifabricatul frezei.', material: S.material.strung || 'otel',
        pasi: [{ op: 'OP10', tip: 'strung', nume: (S.prog.strung || {}).nume }, { op: 'OP20', tip: 'freza', nume: (S.prog.freza || {}).nume }] });
      const fluxDef = () => S.flux && (S.flux.id === 'curent' ? fluxCurent() : CNC.FLUXURI.find(f => f.id === S.flux.id));
      const profilSVG = sf => {
        const re = sf.profil.re, n = re.length, W = 240, H = 80, sc = Math.min((W - 10) / sf.L, (H - 10) / sf.D), x0 = (W - sf.L * sc) / 2, yc = H / 2;
        let sus = '', jos = '';
        for (let k = 0; k < n; k += Math.max(1, Math.floor(n / 120))) { const x = x0 + k * sf.profil.dx * sc, r = re[k] * sc; sus += (sus ? 'L' : 'M') + x.toFixed(1) + ' ' + (yc - r).toFixed(1); jos = 'L' + x.toFixed(1) + ' ' + (yc + r).toFixed(1) + jos; }
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        svg.innerHTML = '<path d="' + sus + jos + 'Z" fill="' + ((CNC.MATERIALE[material()] || {}).culoare || '#bbb') + '" stroke="#fff" stroke-width="1"/><line x1="' + (x0 - 6) + '" y1="' + yc + '" x2="' + (W - x0 + 6) + '" y2="' + yc + '" stroke="#e67e22" stroke-dasharray="4 3"/>';
        return svg;
      };
      function incarcaFlux(fx) {
        if (st.sim && st.sim.stare === 'ruleaza') { toast('Oprește mai întâi ciclul.'); return; }
        S.flux = { id: fx.id, pas: 0, gata: [false, false], timp: [0, 0] };
        const p0 = fx.pasi[0];
        if (p0.cod) { S.prog.strung = { nume: p0.nume, cod: p0.cod }; S.semif.strung = { ...p0.semif }; S.material.strung = fx.material; }
        salveaza();
        schimbaMasina('strung', true); arataTab('flux');
        toast('Flux: ' + fx.nume + ' — OP10 e pe strung, apasă CYCLE START', 4000);
      }
      const asteapta = ms => new Promise(r => setTimeout(r, ms));
      async function transferFlux() {
        if (st.fluxTr) return;
        if (st.sim && st.sim.stare === 'ruleaza') { toast('Oprește mai întâi ciclul.'); return; }
        if (tip() !== 'strung' || !st.mat) { toast('Transferul pornește de pe strung, după OP10.'); return; }
        const sf = CNC.semifDinStrung(st.mat);
        if (!sf) { toast('Pe strung nu e nicio piesă de transferat.'); return; }
        if (!S.flux) S.flux = { id: 'curent', pas: 0, gata: [false, false], timp: [0, 0] };
        const fx = fluxDef(), p2 = fx.pasi[1], mat0 = material();
        st.fluxTr = true;
        const ov = h('div', { class: 'cnc-fluxtr' },
          h('div', { class: 'c' }, h('div', { class: 'op' }, h('b', {}, 'OP10 ✓'), h('span', {}, 'strung')), h('div', { class: 'sag' }, '→'), h('div', { class: 'op' }, h('b', {}, 'OP20'), h('span', {}, 'freză 4 axe · axa A'))),
          profilSVG(sf), h('div', { class: 'sub' }, 'Ø' + sf.D + ' × ' + sf.L + ' mm · ' + ((CNC.MATERIALE[mat0] || {}).nume || '')));
        view.append(ov);
        try {
          st.scena?.usa(true); st.scena?.vedere('piesa'); await asteapta(500);
          st.scena?.scoatePiesa(1.4); await asteapta(1100);
          ov.classList.add('on'); await asteapta(900);
          if (p2.cod) S.prog.freza = { nume: p2.nume, cod: p2.cod };
          S.semif.freza = sf; S.material.freza = mat0; S.flux.pas = 1; S.flux.gata[0] = true; salveaza();
          st.sim = null; schimbaMasina('freza', true);
          st.scena?.usa(true); st.scena?.vedere('general', true); st.scena?.aducePiesa(1.6);
          await asteapta(350); ov.classList.remove('on');
          await asteapta(1300); st.scena?.vedere('piesa'); await asteapta(600); st.scena?.usa(false);
        } finally { setTimeout(() => ov.remove(), 600); st.fluxTr = false; }
        arataTab(st.tab);
        toast('OP20: piesa e prinsă pe axa A a frezei — apasă CYCLE START', 4000);
      }
      st.transferFlux = transferFlux;
      RAND.flux = p => {
        const fx = fluxDef();
        const card = (pas, k) => {
          const stare = !S.flux ? '' : S.flux.gata[k] ? 'gata' : S.flux.pas === k ? 'acum' : 'asteapta';
          return h('div', { class: 'cnc-fl ' + stare }, h('div', { class: 'n' }, pas.op),
            h('div', { class: 'd' }, h('b', {}, pas.tip === 'strung' ? 'Strung CNC' : 'Freză 4 axe (axa A)'), h('span', {}, pas.nume || '—'),
              h('span', { class: 's' }, stare === 'gata' ? '✓ gata' + (S.flux.timp[k] ? ' · ' + CNC.fmtTimp(S.flux.timp[k]) : '') : stare === 'acum' ? '▶ acum pe mașină' : stare === 'asteapta' ? 'așteaptă piesa' : '')));
        };
        p.append(h('div', { class: 'sub', style: { fontSize: '12.5px' } }, 'Un flux duce aceeași piesă prin mai multe mașini: OP10 pe strung, apoi piesa strunjită e prinsă pe axa A a frezei pentru OP20 (plate, găuri transversale, gravuri). Când OP10 se termină, piesa trece singură pe freză.'));
        for (const f of [...CNC.FLUXURI, fluxCurent()]) {
          const act = S.flux && S.flux.id === f.id;
          p.append(h('div', { class: 'cnc-sc' + (act ? ' on' : '') }, h('div', { class: 'hd' }, h('b', {}, f.id === 'curent' ? '⚙' : '★'), h('span', { style: { flex: 1, fontWeight: 600 } }, f.nume),
            h('button', { class: 'cnc-btn acc', style: { minHeight: '36px' }, onclick: () => incarcaFlux(f) }, act ? 'Reia' : 'Încarcă')), h('div', { class: 'sub', style: { fontSize: '12px' } }, f.descriere || '')));
        }
        if (fx) {
          p.append(h('div', { class: 'cnc-sec' }, 'flux activ · ' + fx.nume), h('div', { class: 'cnc-flux' }, card(fx.pasi[0], 0), h('div', { class: 'sag' }, '↓ piesa iese din strung și se prinde pe axa A'), card(fx.pasi[1], 1)),
            h('div', { class: 'cnc-tog' }, h('button', { class: 'cnc-fluxbtn', onclick: () => transferFlux() }, '→ Transferă piesa pe freză'),
              h('button', { onclick: () => { S.flux = null; salveaza(); arataTab('flux'); toast('Flux oprit'); } }, 'Oprește fluxul')));
        }
      };
      // programul trimis din Atelier 3D → Program CNC (localStorage, o singură dată)
      st.preiaDeLaAtelier = () => {
        let e = null; try { e = JSON.parse(localStorage.getItem('cnc-de-la-atelier') || 'null'); localStorage.removeItem('cnc-de-la-atelier'); } catch { /* nimic */ }
        if (!e || !e.cod || !CNC.MASINI[e.tip]) return;
        if (st.sim && st.sim.stare === 'ruleaza') st.sim.stare = 'pauza';
        if (Array.isArray(e.scule) && e.scule.length) S.scule[e.tip] = e.scule;
        st.codAuto = null; incarcaExemplu(e); arataTab('panou');
      };

      // ----- PIESĂ (CAM)
      RAND.piesa = p => {
        const pc = piesa(); const sf = semif();
        const camp = (lbl, val, set, o = {}) => h('label', { class: 'cnc-f' }, lbl, h('input', { class: 'cnc-in', type: o.text ? 'text' : 'number', step: 'any', inputmode: o.text ? 'text' : 'decimal', value: val, onchange: e => set(o.text ? e.target.value : parseFloat(e.target.value)) }));
        const selMat = h('select', { class: 'cnc-in', onchange: e => { S.material[tip()] = e.target.value; pc.material = e.target.value; salveaza(); aplicaSemif(); } }, ...Object.entries(CNC.MATERIALE).map(([k, m]) => h('option', { value: k, selected: k === material() ? '' : null }, m.nume)));
        const prev = h('div', {});
        const aplicaSemif = () => { pc.semif = { ...semif() }; salveaza(); st.scena?.masina(tip(), cfgScena()); st.mat = null; simNou({ materialNou: true }); desen(); };
        const sec = t => h('div', { class: 'cnc-sec' }, t);
        // obiectele din Atelier 3D → program CNC (CAM 3D pe server, verificat în simulator)
        const din3d = h('div', { class: 'cnc-3d' }, h('div', { class: 'sub', style: { fontSize: '12px' } }, 'se încarcă…'));
        p.append(sec('din Atelier 3D → program'), din3d);
        api('/atelier3d/istoric').then(({ obiecte }) => {
          if (!obiecte || !obiecte.length) { din3d.replaceChildren(h('div', { class: 'sub', style: { fontSize: '12px' } }, 'Fă un obiect în Atelier 3D și apare aici, gata de prelucrat.')); return; }
          din3d.replaceChildren(...obiecte.slice(0, 20).map(o => h('button', { class: 'cnc-3dob', onclick: () => sheet(o.cerere.slice(0, 60), [
            { label: 'Automat (strung dacă e piesă de rotație)', run: () => fa3d(o, 'auto') },
            { label: 'Pe strung (profilul rotit)', run: () => fa3d(o, 'strung') },
            { label: 'Pe freză (relief 3D)', run: () => fa3d(o, 'freza') },
          ]) }, h('img', { src: '/api/atelier3d/fisier?id=' + o.id + '&fmt=png', loading: 'lazy', alt: '' }), h('span', {}, o.cerere))));
        }).catch(() => din3d.replaceChildren(h('div', { class: 'sub', style: { fontSize: '12px' } }, 'Atelier 3D nu e disponibil.')));
        async function fa3d(o, masina) {
          const t = toast('CAM 3D: calculez traseele și verific în simulator…', 60000);
          try {
            const r = await api('/atelier3d/cnc', { json: { id: o.id, masina, material: material() } });
            if (r.error) throw new Error(r.error);
            const d = r.doc;
            if (st.sim && st.sim.stare === 'ruleaza') st.sim.stare = 'pauza';
            if (Array.isArray(d.sculeMasina)) S.scule[d.masina] = d.sculeMasina;
            st.codAuto = null;
            incarcaExemplu({ tip: d.masina, nume: d.titlu, cod: d.cod, semif: d.semif, material: d.material });
            toast((d.verificare.ok ? '✔ ' : '⚠ ') + (d.masina === 'strung' ? 'Strung' : 'Freză') + ' · ' + d.dimensiuni + ' · ' + CNC.fmtTimp(d.verificare.timp) + ' — apasă CYCLE START', 5000);
            arataTab('panou');
          } catch (e) { toast('Nu a mers: ' + e.message, 4000); }
          void t;
        }
        if (tip() === 'strung') {
          p.append(sec('semifabricat'), h('div', { class: 'cnc-grid' },
            camp('Diametru Ø', sf.D, v => { sf.D = v; aplicaSemif(); }), camp('Lungime', sf.L, v => { sf.L = v; aplicaSemif(); }), camp('Ieșire din fălci', sf.iesire, v => { sf.iesire = v; aplicaSemif(); }), h('label', { class: 'cnc-f' }, 'Material', selMat)));
          const tab = h('table', { class: 'cnc-tab' });
          const randTab = () => {
            tab.replaceChildren(h('tr', {}, h('th', {}, '#'), h('th', {}, 'Ø diametru'), h('th', {}, 'Z'), h('th', {}, 'teșitură'), h('th', {}, '')));
            pc.profil.forEach((q, k) => {
              const inp = (key, v) => h('input', { type: 'number', step: 'any', inputmode: 'decimal', value: v != null ? v : '', onchange: e => { const x = parseFloat(e.target.value); q[key] = isFinite(x) ? x : (key === 'c' ? 0 : q[key]); salveaza(); desen(); } });
              tab.append(h('tr', {}, h('td', {}, k + 1), h('td', {}, inp('d', q.d)), h('td', {}, inp('z', q.z)), h('td', {}, inp('c', q.c || '')), h('td', {}, h('button', { class: 'cnc-btn', style: { minHeight: '34px', padding: '0 8px' }, onclick: () => { pc.profil.splice(k, 1); salveaza(); randTab(); desen(); } }, '×'))));
            });
          };
          randTab();
          const g = pc.gaura || { d: 0, adanc: 0 }, ft = pc.filet || { d: 0, pas: 0, lung: 0 };
          p.append(sec('profilul piesei (de la față spre mandrină)'), prev, tab,
            h('div', { class: 'cnc-tog' }, h('button', { onclick: () => { const u = pc.profil[pc.profil.length - 1] || { d: 20, z: 0 }; pc.profil.push({ d: u.d, z: u.z - 10 }); salveaza(); randTab(); desen(); } }, '+ Punct'), h('button', { onclick: async () => { if (await confirmBox('Profil implicit', 'Revii la piesa exemplu?', 'da')) { S.piesa.strung = CNCCAM.strungImplicit(); salveaza(); arataTab('piesa'); } } }, 'Exemplu')),
            sec('operații'), h('div', { class: 'cnc-grid' },
              camp('Lungime piesă (retezare)', pc.lungime || 0, v => { pc.lungime = v; salveaza(); desen(); }),
              camp('Gaură Ø (0 = fără)', g.d, v => { pc.gaura = { ...g, d: v }; salveaza(); desen(); }), camp('Gaură adâncime', g.adanc, v => { pc.gaura = { ...(pc.gaura || g), adanc: v }; salveaza(); desen(); }),
              camp('Filet Ø nominal (0 = fără)', ft.d, v => { pc.filet = { ...(pc.filet || ft), d: v }; salveaza(); desen(); }), camp('Filet pas', ft.pas, v => { pc.filet = { ...(pc.filet || ft), pas: v }; salveaza(); }), camp('Filet lungime', ft.lung, v => { pc.filet = { ...(pc.filet || ft), lung: v }; salveaza(); desen(); })));
        } else {
          const cil = sf.forma === 'cilindru';
          const selF = h('select', { class: 'cnc-in', onchange: e => { sf.forma = e.target.value; if (sf.forma === 'cilindru' && !sf.D) sf.D = 50; aplicaSemif(); arataTab('piesa'); } }, h('option', { value: 'bloc', selected: !cil ? '' : null }, 'Bloc (menghină)'), h('option', { value: 'cilindru', selected: cil ? '' : null }, 'Cilindru (axa A)'));
          p.append(sec('semifabricat'), h('div', { class: 'cnc-grid' }, h('label', { class: 'cnc-f' }, 'Formă', selF), camp('Lungime X', sf.L, v => { sf.L = v; aplicaSemif(); }),
            ...(cil ? [camp('Diametru', sf.D, v => { sf.D = v; aplicaSemif(); })] : [camp('Lățime Y', sf.W, v => { sf.W = v; aplicaSemif(); }), camp('Înălțime Z', sf.H, v => { sf.H = v; aplicaSemif(); })]),
            h('label', { class: 'cnc-f' }, 'Material', selMat)));
          const lista = h('div', { class: 'cnc-msgs' });
          const randOp = () => {
            lista.replaceChildren(...pc.op.map((o, k) => {
              const def = CNCCAM.OP_FREZA[o.tip];
              const campuri = def.campuri.map(([key, lbl, implicit]) => typeof implicit === 'boolean'
                ? h('label', { class: 'cnc-f' }, lbl, h('input', { type: 'checkbox', checked: o[key] ? '' : null, onchange: e => { o[key] = e.target.checked; salveaza(); } }))
                : camp(lbl, o[key] != null ? o[key] : implicit, v => { o[key] = v; salveaza(); desen(); }, { text: typeof implicit === 'string' }));
              return h('div', { class: 'cnc-sc' }, h('div', { class: 'hd' }, h('b', {}, String(k + 1)), h('span', { style: { flex: 1 } }, def.nume),
                h('button', { class: 'cnc-btn', style: { minHeight: '34px' }, onclick: () => { if (k) { [pc.op[k - 1], pc.op[k]] = [pc.op[k], pc.op[k - 1]]; salveaza(); randOp(); desen(); } } }, '↑'),
                h('button', { class: 'cnc-btn', style: { minHeight: '34px' }, onclick: () => { pc.op.splice(k, 1); salveaza(); randOp(); desen(); } }, '×')), h('div', { class: 'cnc-grid' }, ...campuri));
            }));
          };
          randOp();
          p.append(sec('vedere de sus'), prev, sec('operații (în ordine)'), lista,
            h('div', { class: 'cnc-tog' }, ...Object.entries(CNCCAM.OP_FREZA).map(([k, d]) => h('button', { onclick: () => { const o = { tip: k }; d.campuri.forEach(([key, , v]) => { o[key] = v; }); pc.op.push(o); salveaza(); randOp(); desen(); } }, '+ ' + d.nume))));
        }
        const verif = h('div', { class: 'cnc-msgs' });
        p.append(h('div', { class: 'cnc-row', style: { marginTop: '12px' } }, h('button', { class: 'cnc-btn acc f', onclick: genereaza }, 'Generează programul'), tip() === 'strung' ? h('button', { class: 'cnc-btn', onclick: () => { st.scena?.tinta(CNCCAM.tintaStrung(pc)); st.tintaActiva = true; toast('Ținta (verde) e afișată pe piesă'); } }, 'Arată ținta') : ''), verif);
        function desen() {
          pc.semif = { ...semif() };
          if (tip() === 'strung') {
            const W = 360, H = 150, D = sf.D, L = Math.min(sf.L, sf.iesire + 5), kx = (W - 30) / (L + 4), ky = (H - 20) / (D * 1.15), k = Math.min(kx, ky);
            const X = z => W - 14 + z * k, Y = r => H / 2 - r * k;
            const cont = CNCCAM.conturStrung(pc);
            const sus = cont.map(q => X(q.z).toFixed(1) + ',' + Y(q.d / 2).toFixed(1)).join(' '), jos = cont.map(q => X(q.z).toFixed(1) + ',' + Y(-q.d / 2).toFixed(1)).reverse().join(' ');
            let extra = '';
            if (pc.gaura && pc.gaura.d > 0) extra += '<rect x="' + X(-pc.gaura.adanc) + '" y="' + Y(pc.gaura.d / 2) + '" width="' + pc.gaura.adanc * k + '" height="' + pc.gaura.d * k + '" fill="#0d1117" stroke="#e67e22" stroke-dasharray="3 2"/>';
            if (pc.filet && pc.filet.d > 0 && pc.filet.lung > 0) for (let z = 0; z > -pc.filet.lung; z -= Math.max(0.8, pc.filet.pas)) extra += '<line x1="' + X(z) + '" y1="' + Y(pc.filet.d / 2) + '" x2="' + X(z - pc.filet.pas / 2) + '" y2="' + Y(pc.filet.d / 2 - 0.6) + '" stroke="#c58cff"/>';
            if (pc.lungime) extra += '<line x1="' + X(-pc.lungime) + '" y1="4" x2="' + X(-pc.lungime) + '" y2="' + (H - 4) + '" stroke="#e74c3c" stroke-dasharray="4 3"/>';
            prev.innerHTML = '<svg class="cnc-svg" viewBox="0 0 ' + W + ' ' + H + '"><rect x="' + X(-L) + '" y="' + Y(D / 2) + '" width="' + (L + 1) * k + '" height="' + D * k + '" fill="#2a3038" stroke="#556"/>' +
              '<polygon points="' + sus + ' ' + jos + '" fill="#8d949b" stroke="#fff" stroke-width="1"/>' + extra +
              '<line x1="4" y1="' + H / 2 + '" x2="' + (W - 4) + '" y2="' + H / 2 + '" stroke="#3ddc84" stroke-dasharray="8 3 2 3"/><rect x="0" y="' + Y(D / 2 + 14) + '" width="' + X(-sf.iesire) + '" height="' + (D + 28) * k + '" fill="#4a4f55"/></svg>';
            verif.replaceChildren(...CNCCAM.verificaStrung(pc).map(m => h('div', { class: 'cnc-msg avert' }, h('span', {}, m))));
          } else {
            const cil = sf.forma === 'cilindru', Wy = cil ? sf.D : sf.W, W = 360, H = Math.round(Math.min(220, 360 * Wy / sf.L + 20)), k = Math.min((W - 20) / sf.L, (H - 20) / Wy);
            const X = x => 10 + x * k, Y = y => H / 2 - y * k;
            let s = '<svg class="cnc-svg" viewBox="0 0 ' + W + ' ' + H + '"><rect x="' + X(0) + '" y="' + Y(Wy / 2) + '" width="' + sf.L * k + '" height="' + Wy * k + '" fill="#2a3038" stroke="#8d949b"/>';
            for (const o of pc.op) {
              if (o.tip === 'buzunar') s += '<rect x="' + X(o.x - o.l / 2) + '" y="' + Y(o.y + o.w / 2) + '" width="' + o.l * k + '" height="' + o.w * k + '" fill="#111" stroke="#36c5f0"/>';
              if (o.tip === 'canal') s += '<line x1="' + X(o.x1) + '" y1="' + Y(o.y1) + '" x2="' + X(o.x2) + '" y2="' + Y(o.y2) + '" stroke="#36c5f0" stroke-width="' + 10 * k + '" stroke-linecap="round" opacity=".8"/>';
              if (o.tip === 'gauri') String(o.puncte || '').split(';').map(q => q.split(',').map(Number)).filter(q => q.length === 2 && q.every(isFinite)).forEach(q => { s += '<circle cx="' + X(q[0]) + '" cy="' + Y(q[1]) + '" r="' + (o.d / 2 * k) + '" fill="#111" stroke="#e67e22"/>'; });
              if (o.tip === 'poligon') s += '<rect x="' + X(o.x0) + '" y="' + Y(o.cheie / 2) + '" width="' + (o.x1 - o.x0) * k + '" height="' + o.cheie * k + '" fill="none" stroke="#c58cff" stroke-dasharray="4 3"/><text x="' + X((+o.x0 + +o.x1) / 2) + '" y="' + (H / 2 + 4) + '" fill="#c58cff" font-size="11" text-anchor="middle">' + o.n + ' fețe</text>';
              if (o.tip === 'radiale') s += '<line x1="' + X(o.x) + '" y1="6" x2="' + X(o.x) + '" y2="' + (H - 6) + '" stroke="#e67e22" stroke-dasharray="3 3"/>';
            }
            prev.innerHTML = s + '</svg>';
            verif.replaceChildren();
          }
        }
        desen();
        async function genereaza() {
          const r = tip() === 'strung' ? CNCCAM.genereazaStrung(pc) : CNCCAM.genereazaFreza(pc);
          if (!(await confirmBox('Generează programul', 'Programul din editor va fi înlocuit cu cel generat din piesă.', 'generează'))) return;
          const sc = scule();
          for (const [n, o] of Object.entries(r.scule)) { const k = sc.findIndex(s => s.n === +n), d = (tip() === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA).find(s => s.n === +n); if (k >= 0) sc[k] = { ...sc[k], ...o }; else { sc.push({ ...(d || {}), ...o, n: +n }); sc.sort((a, b) => a.n - b.n); } }
          prog().nume = 'Piesă generată'; prog().cod = r.cod; salveaza();
          st.scena?.masina(tip(), cfgScena()); st.mat = null; simNou({ materialNou: true }); st.actualizeazaNume();
          if (tip() === 'strung') { st.scena?.tinta(CNCCAM.tintaStrung(pc)); st.tintaActiva = true; }
          toast('Program generat — ' + CNC.fmtTimp(st.analizaRapida.total) + ' estimat'); arataTab('program');
        }
      };

      // ----- SCULE
      RAND.scule = p => {
        const lista = h('div', { class: 'cnc-msgs' });
        const TIPURI = tip() === 'strung' ? { ext: 'Exterior', int: 'Interior (alezat)', burghiu: 'Burghiu', filet: 'Filetare', canel: 'Canelare/retezare' } : { plat: 'Freză cilindro-frontală', sferic: 'Freză sferică', burghiu: 'Burghiu', tesire: 'Centrare/teșire 90°', tarod: 'Tarod', torica: 'Freză torică / high-feed', gravare: 'Freză gravare V', alezor: 'Alezor' };
        const CAMPURI = tip() === 'strung' ? { ext: [['rn', 'rază vârf'], ['k2', 'unghi tăiș 2']], int: [['rn', 'rază vârf'], ['bara', 'Ø bară']], burghiu: [['d', 'Ø']], filet: [['p', 'pas']], canel: [['w', 'lățime']] }
          : { plat: [['D', 'Ø'], ['Lc', 'lung. tăiș'], ['L', 'lungime'], ['z', 'dinți']], sferic: [['D', 'Ø'], ['Lc', 'lung. tăiș'], ['L', 'lungime']], burghiu: [['D', 'Ø'], ['Lc', 'lung. tăiș'], ['L', 'lungime']], tesire: [['D', 'Ø'], ['L', 'lungime']], tarod: [['D', 'Ø'], ['pas', 'pas'], ['L', 'lungime']], torica: [['D', 'Ø'], ['rc', 'rază colț'], ['Lc', 'lung. tăiș'], ['L', 'lungime']], gravare: [['unghi', 'unghi °'], ['varf', 'vârf'], ['D', 'Ø coadă'], ['L', 'lungime']], alezor: [['D', 'Ø'], ['Lc', 'lung. tăiș'], ['L', 'lungime']] };
        const schimbat = () => { salveaza(); clearTimeout(st.tmSc); st.tmSc = setTimeout(() => { st.scena?.masina(tip(), cfgScena()); st.scena?.material(st.mat); if (st.sim) st.sim.cfg.scule = scule(); }, 400); };
        const rand = () => {
          lista.replaceChildren(...scule().map((s, k) => {
            const T = st.sim ? (st.sim.temp[s.n] || 22) : 22, uz = st.sim ? (st.sim.uzura[s.n] || 0) : 0;
            const selT = h('select', { class: 'cnc-in', onchange: e => { s.tip = e.target.value; schimbat(); rand(); } }, ...Object.entries(TIPURI).map(([v, t]) => h('option', { value: v, selected: v === s.tip ? '' : null }, t)));
            const fld = (key, lbl) => h('label', { class: 'cnc-f' }, lbl, h('input', { class: 'cnc-in', type: 'number', step: 'any', inputmode: 'decimal', value: s[key] != null ? s[key] : '', onchange: e => { s[key] = parseFloat(e.target.value); schimbat(); } }));
            return h('div', { class: 'cnc-sc' },
              h('div', { class: 'hd' }, h('b', {}, (tip() === 'strung' ? 'T' + String(s.n).padStart(2, '0') : 'T' + s.n)), h('input', { class: 'cnc-in', style: { flex: 1 }, value: s.nume, onchange: e => { s.nume = e.target.value; schimbat(); } }),
                h('button', { class: 'cnc-btn', style: { minHeight: '38px' }, onclick: async () => { if (await confirmBox('Scoate scula', 'Scoți ' + s.nume + '?', 'scoate')) { scule().splice(k, 1); schimbat(); rand(); } } }, '×')),
              h('div', { class: 'cnc-grid' }, h('label', { class: 'cnc-f' }, 'tip', selT), ...(CAMPURI[s.tip] || []).map(([a, b]) => fld(a, b))),
              h('div', { class: 'cnc-row', style: { fontSize: '12px', color: 'var(--sub)' } }, h('span', { style: { width: '110px' } }, Math.round(T) + ' °C · uzură ' + Math.round(uz) + '%'),
                h('div', { class: 'f cnc-temp' }, h('i', { style: { width: Math.min(100, (T - 22) / 8) + '%', background: T > 600 ? '#e74c3c' : T > 350 ? '#e67e22' : '#f1c40f' } })),
                h('button', { class: 'cnc-btn', style: { minHeight: '34px' }, onclick: () => { if (st.sim) { st.sim.uzura[s.n] = 0; st.sim.temp[s.n] = 22; } toast('Plăcuță / sculă nouă montată pe T' + s.n); rand(); } }, 'Plăcuță nouă')));
          }));
        };
        rand(); st.randScule = () => { if (lista.isConnected) rand(); };
        p.append(h('div', { class: 'sub', style: { fontSize: '12.5px' } }, tip() === 'strung' ? 'Turela are 12 posturi. Numărul sculei = postul (T0303 → postul 3). Vârful programat e vârful imaginar al cuțitului.' : 'Magazia are 20 de locuri. Lungimea sculei se compensează cu G56 H<nr>. Fără G56, vârful coboară mai jos cu lungimea sculei.'),
          lista, h('div', { class: 'cnc-tog' }, h('button', { onclick: () => { const n = Math.max(0, ...scule().map(s => s.n)) + 1; if (tip() === 'strung' && n > 12) return toast('Turela are 12 posturi'); scule().push(tip() === 'strung' ? { n, tip: 'ext', nume: 'Cuțit nou', rn: 0.4, culoare: '#d8d8d8' } : { n, tip: 'plat', nume: 'Freză nouă Ø8', D: 8, Lc: 20, L: 70, z: 3, culoare: '#e8b84a' }); schimbat(); rand(); } }, '+ Sculă'),
            h('button', { onclick: async () => { if (await confirmBox('Scule implicite', 'Revii la setul de scule implicit?', 'da')) { delete S.scule[tip()]; schimbat(); rand(); } } }, 'Set implicit'),
            h('button', { onclick: () => { const sc = scule(), def = tip() === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA; let k = 0; for (const d of def) if (!sc.some(s => s.n === d.n)) { sc.push(JSON.parse(JSON.stringify(d))); k++; } sc.sort((a, b) => a.n - b.n); schimbat(); rand(); toast(k ? k + ' scule adăugate din bibliotecă' : 'Biblioteca e deja completă'); } }, 'Completează biblioteca'),
            h('button', { onclick: () => { st.codAuto = null; const s0 = S.sculeAuto; S.sculeAuto = true; sculeAuto(); S.sculeAuto = s0; if (!st.sculeMesaje || !st.sculeMesaje.length) toast('Sculele se potrivesc deja cu programul.'); st.sculeMesaje = null; rand(); simNou(); } }, 'Montează după program')),
          (() => { const b = h('button', { onclick: () => { S.sculeAuto = S.sculeAuto === false; salveaza(); b.classList.toggle('on', S.sculeAuto !== false); b.textContent = 'Scule automate: ' + (S.sculeAuto !== false ? 'pornit' : 'oprit'); if (S.sculeAuto !== false) { st.codAuto = null; simNou(); rand(); } } }, 'Scule automate: ' + (S.sculeAuto !== false ? 'pornit' : 'oprit')); b.classList.toggle('on', S.sculeAuto !== false); return h('div', { class: 'cnc-tog' }, b); })(),
          h('div', { class: 'sub', style: { fontSize: '12px' } }, 'Cu „Scule automate”, mașina citește programul (T…, comentarii ca „(BURGHIU D6.8)”, „(TAROD M8)”, „(FREZA D12)”, ciclurile și adâncimile) și montează singură sculele potrivite.'));
      };

      // ----- ANALIZĂ
      RAND.analiza = p => {
        const out = h('div', {});
        const run = () => {
          out.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
          setTimeout(() => {
            const t0 = performance.now();
            const rez = CNC.interpreteaza(prog().cod, tip(), st.cfgOpt());
            const a = CNC.analiza(rez, tip(), scule());
            const m = matNou(); const sim = new CNC.Simulator(tip(), rez, { scule: scule(), material: material(), matObj: m });
            sim.ruleazaTot(15);
            const tMax = Math.max(22, ...Object.values(sim.temp));
            const mesaje = [...rez.mesaje];
            if (sim.alarma) mesaje.unshift({ niv: 'eroare', ln: sim.alarma.ln, msg: 'Simulare: ' + sim.alarma.msg });
            for (const w of sim.avert) if (w.startsWith('cald')) mesaje.push({ niv: 'avert', ln: 0, msg: 'Scula T' + w.slice(4) + ' trece de 620 °C în simulare — pornește emulsia sau scade turația/avansul.' });
            let conf = null;
            if (tip() === 'strung' && st.tintaActiva && !sim.alarma) conf = CNCCAM.comparaStrung(piesa(), m);
            const kpi = h('div', { class: 'cnc-kpi' },
              h('div', {}, h('b', {}, CNC.fmtTimp(a.total)), h('span', {}, 'timp de ciclu')), h('div', {}, h('b', {}, CNC.fmtTimp(a.taiere)), h('span', {}, 'așchiere')), h('div', {}, h('b', {}, CNC.fmtTimp(a.rapid)), h('span', {}, 'rapide + schimbări')),
              h('div', {}, h('b', {}, a.scule.length), h('span', {}, 'scule')), h('div', {}, h('b', {}, Math.round(sim.volTot / 1000) + ' cm³'), h('span', {}, 'material scos')), h('div', {}, h('b', {}, Math.round(tMax) + ' °C'), h('span', {}, 'temperatură max.')));
            const verdict = sim.alarma ? h('div', { class: 'cnc-msg eroare' }, h('span', { class: 'l' }, 'L' + sim.alarma.ln), h('span', {}, '✖ ' + sim.alarma.msg)) : sim.terminat ? h('div', { class: 'cnc-msg ok' }, h('span', { class: 'l' }, 'OK'), h('span', {}, '✔ Programul rulează până la capăt fără coliziuni în simulator.')) : h('div', { class: 'cnc-msg avert' }, h('span', {}, 'Simularea nu s-a terminat (M00/M01 sau calcul prea lung).'));
            const tScule = h('table', { class: 'cnc-tab' }, h('tr', {}, h('th', {}, 'T'), h('th', {}, 'sculă'), h('th', {}, 'timp'), h('th', {}, 'temp.')),
              ...a.scule.map(x => h('tr', {}, h('td', {}, x.n), h('td', {}, x.scula ? x.scula.nume : '⚠ lipsește'), h('td', {}, CNC.fmtTimp(x.timp)), h('td', {}, Math.round(sim.temp[x.n] || 22) + ' °C'))));
            const lim = h('table', { class: 'cnc-tab' }, h('tr', {}, h('th', {}, 'axa'), h('th', {}, 'minim'), h('th', {}, 'maxim')), ...Object.entries(a.limite).map(([k, v]) => h('tr', {}, h('td', {}, k.toUpperCase()), h('td', {}, f3(v[0])), h('td', {}, f3(v[1])))));
            const el2 = [verdict, kpi];
            if (conf) {
              const ok = Math.abs(conf.max) < 0.06;
              el2.push(h('div', { class: 'cnc-msg ' + (ok ? 'ok' : 'avert') }, h('span', { class: 'l' }, 'Ø'), h('span', {}, ok ? '✔ Piesa iese conform desenului pe diametre (abatere max. ' + Math.abs(conf.max).toFixed(3) + ' mm).' : 'Abatere de ' + conf.max.toFixed(3) + ' mm pe diametru la Z' + conf.la.toFixed(2) + (conf.max > 0 ? ' (material rămas — finisarea nu ajunge pe cotă).' : ' (s-a tăiat prea mult).'))));
              if (Math.abs(conf.maxColt) > 0.06) el2.push(h('div', { class: 'cnc-msg info' }, h('span', { class: 'l' }, '◢'), h('span', {}, 'Pe teșituri/raze abaterea e ' + Math.abs(conf.maxColt).toFixed(2) + ' mm la Z' + conf.laColt.toFixed(1) + ': vârful cuțitului are rază și programul nu folosește compensarea G41/G42.')));
            }
            el2.push(h('div', { class: 'cnc-sec' }, 'scule'), tScule, h('div', { class: 'cnc-sec' }, 'curse folosite (coordonate piesă)'), lim,
              h('div', { class: 'cnc-sec' }, 'mesaje (' + mesaje.length + ')'), h('div', { class: 'cnc-msgs' }, ...mesaje.slice(0, 80).map(x => h('div', { class: 'cnc-msg ' + x.niv, onclick: () => { if (x.ln) { arataTab('program'); setTimeout(() => st.mergiLa?.(x.ln), 50); } } }, h('span', { class: 'l' }, x.ln ? 'L' + x.ln : '—'), h('span', {}, x.msg)))),
              h('div', { class: 'cnc-row' }, h('button', { class: 'cnc-btn f', onclick: () => fisaSetup(a, sim) }, 'Fișă de setup (tipărire)'), h('button', { class: 'cnc-btn f', onclick: () => { st.aiPreg = { scop: 'verifica', mesaje: mesaje.map(x => 'L' + x.ln + ': ' + x.msg) }; arataTab('ai'); } }, 'Cere părerea AI')),
              h('div', { class: 'sub', style: { fontSize: '11.5px' } }, 'Calculat în ' + Math.round(performance.now() - t0) + ' ms. Simularea ajută la verificare, dar prima piesă se face tot cu atenție la mașină (rulare în gol / bloc cu bloc).'));
            out.replaceChildren(...el2); anim.stagger?.(out);
            st.ultimaAnaliza = { timp: a.total, nume: prog().nume, t: Date.now() };
            S.ultima = st.ultimaAnaliza; salveaza();
          }, 30);
        };
        p.append(h('button', { class: 'cnc-btn acc', style: { width: '100%' }, onclick: run }, 'Analizează programul'), out);
        run();
      };
      function fisaSetup(a, sim) {
        const img = st.scena ? st.scena.capturaPNG() : '';
        const sf = semif(), m = CNC.MATERIALE[material()];
        const html = '<!doctype html><meta charset="utf-8"><title>Fișă de setup</title><style>body{font:13px system-ui;margin:24px;color:#111}h1{font-size:20px;margin:0}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #999;padding:4px 6px;text-align:left}pre{font:11px ui-monospace,monospace;column-count:2;border:1px solid #ccc;padding:6px}img{max-width:100%;border:1px solid #ccc}.k{display:flex;gap:24px;flex-wrap:wrap}</style>' +
          '<h1>Fișă de setup — ' + esc(prog().nume || '') + '</h1><p>' + esc(CNC.MASINI[tip()].nume) + ' · ' + esc(CNC.MASINI[tip()].dialect) + ' · ' + new Date().toLocaleString('ro-RO') + '</p>' +
          '<div class="k"><div><b>Material:</b> ' + esc(m.nume) + '</div><div><b>Semifabricat:</b> ' + (tip() === 'strung' ? 'Ø' + sf.D + ' × ' + sf.L + ' mm, ieșire din fălci ' + sf.iesire + ' mm' : sf.forma === 'cilindru' ? 'Ø' + sf.D + ' × ' + sf.L + ' mm în mandrina axei A' : sf.L + ' × ' + sf.W + ' × ' + sf.H + ' mm în menghină') + '</div>' +
          '<div><b>Origine:</b> ' + (tip() === 'strung' ? 'Z0 pe fața frontală, X0 pe axă' : 'X0 fața stângă, Y0 mijloc, Z0 fața de sus (G15 H1)') + '</div><div><b>Timp de ciclu:</b> ' + CNC.fmtTimp(a.total) + '</div></div>' +
          (img ? '<p><img src="' + img + '"></p>' : '') +
          '<table><tr><th>Sculă</th><th>Denumire</th><th>Dimensiuni</th><th>Timp lucru</th><th>Verificat</th></tr>' + a.scule.map(x => '<tr><td>T' + x.n + '</td><td>' + esc(x.scula ? x.scula.nume : 'LIPSEȘTE') + '</td><td>' + esc(x.scula ? Object.entries(x.scula).filter(([k]) => ['rn', 'd', 'w', 'p', 'D', 'Lc', 'L', 'bara'].includes(k)).map(([k, v]) => k + '=' + v).join(' ') : '') + '</td><td>' + CNC.fmtTimp(x.timp) + '</td><td>☐</td></tr>').join('') + '</table>' +
          '<p><b>Rezultat simulare:</b> ' + esc(sim.alarma ? 'ALARMĂ: ' + sim.alarma.msg : 'fără coliziuni') + '</p><pre>' + esc(prog().cod) + '</pre>';
        const w = window.open('', '_blank'); if (!w) { toast('Permite ferestrele noi ca să vezi fișa.'); return; }
        w.document.write(html); w.document.close(); setTimeout(() => w.print?.(), 600);
      }

      // ----- AI (lucrările rulează pe server; fila doar le arată — se pot lăsa și relua oricând)
      const SCOPURI = [['explica', 'Explică'], ['verifica', 'Verifică'], ['optimizeaza', 'Optimizează'], ['genereaza', 'Generează'], ['intreaba', 'Întreabă']];
      const numeScop = k => (SCOPURI.find(x => x[0] === k) || [k, k])[1];
      const aiPune = (j) => { st.aiStare = j; st.randAI?.(); };
      // urmărirea lucrării curente (independentă de filă); id-ul stă în localStorage → supraviețuiește și repornirii aplicației
      function aiUrmareste() {
        if (st.aiPoll || !S.aiJob) return;
        let erori = 0;
        const pas = async () => {
          if (!S.aiJob) { st.aiPoll = null; return; }
          try {
            const j = await api('/cnc/job?id=' + S.aiJob.id); erori = 0;
            aiPune(j);
            if (j.gata) {
              st.aiPoll = null; const sc = S.aiJob.scop; S.aiJob = null; S.aiUltimId = j.id; salveaza();
              if (j.rez && j.rez.scop === 'intreaba') st.aiIstoric = [...(st.aiIstoric || []), { role: 'user', content: j.rez.cerere }, { role: 'assistant', content: j.rez.text }].slice(-8);
              const msg = j.eroare ? 'Asistentul: ' + j.eroare : 'Asistentul a terminat: ' + numeScop(sc) + (j.rez && j.rez.economie ? ' (−' + j.rez.economie.procent + '%)' : j.rez && j.rez.verificare ? (j.rez.verificare.ok ? ' ✔' : ' ⚠') : '');
              if (st.tab !== 'ai') { toast(msg, 3500); tabBtns[TABURI.findIndex(t => t[0] === 'ai')].classList.add('nou'); navigator.vibrate?.(30); }
              return;
            }
          } catch (e) {
            if (/necunoscut/.test(e.message)) { S.aiJob = null; salveaza(); st.aiPoll = null; aiPune({ gata: true, eroare: e.message, pasi: [] }); return; }
            if (++erori > 60) { st.aiPoll = null; aiPune({ ...(st.aiStare || {}), eroare: 'nu mai ajung la server: ' + e.message, gata: true }); return; }
          }
          st.aiPoll = setTimeout(pas, document.hidden ? 4000 : 1300);
        };
        st.aiPoll = setTimeout(pas, 50);
      }
      st.aiUrmareste = aiUrmareste;
      // diferențe pe linii (LCS) între programul din editor și cel propus
      function diferente(a, b) {
        const A = a.replace(/\s+$/, '').split('\n'), B = b.replace(/\s+$/, '').split('\n');
        if (A.length * B.length > 4e6) return null;
        const n = A.length, m = B.length, L = new Uint16Array((n + 1) * (m + 1));
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * (m + 1) + j] = A[i].trim() === B[j].trim() ? L[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(L[(i + 1) * (m + 1) + j], L[i * (m + 1) + j + 1]);
        const out = []; let i = 0, j = 0;
        while (i < n || j < m) {
          if (i < n && j < m && A[i].trim() === B[j].trim()) { out.push([' ', B[j], j + 1]); i++; j++; }
          else if (j < m && (i >= n || L[i * (m + 1) + j + 1] >= L[(i + 1) * (m + 1) + j])) { out.push(['+', B[j], j + 1]); j++; }
          else { out.push(['-', A[i], 0]); i++; }
        }
        return out;
      }
      function aplicaRez(rez, cod) {
        if (rez.tip && rez.tip !== tip()) schimbaMasina(rez.tip, true);
        prog().cod = cod.endsWith('\n') ? cod : cod + '\n'; prog().nume = rez.scop === 'optimizeaza' ? (prog().nume || 'Program').replace(/ · optimizat$/, '') + ' · optimizat' : 'Program de la AI';
        if (Array.isArray(rez.scule) && rez.scule.length) S.scule[tip()] = rez.scule;
        if (rez.scop === 'genereaza' && rez.semif) { S.semif[tip()] = { ...rez.semif }; if (rez.material) S.material[tip()] = rez.material; }
        salveaza(); st.codAuto = null;
        st.scena?.masina(tip(), cfgScena()); st.mat = null; simNou({ materialNou: true }); st.actualizeazaNume();
        st.scena?.tinta(null); st.tintaActiva = false;
        toast('Programul e în editor și în mașină — apasă CYCLE START'); arataTab('panou');
      }
      RAND.ai = p => {
        tabBtns[TABURI.findIndex(t => t[0] === 'ai')].classList.remove('nou');
        st.aiScop = (st.aiPreg && st.aiPreg.scop) || st.aiScop || 'optimizeaza';
        const ta = h('textarea', { class: 'cnc-in', rows: 2, style: { padding: '6px 8px', minHeight: '40px', resize: 'vertical' } });
        if (st.aiText) ta.value = st.aiText;
        ta.oninput = () => { st.aiText = ta.value; };
        const btns = SCOPURI.map(([k, t]) => h('button', { onclick: () => alege(k) }, t));
        // modelul AI se alege din comutatorul plutitor (bulina de pe margine)
        const go = h('button', { class: 'cnc-btn acc', style: { flex: 1 }, onclick: () => trimite() }, 'Trimite');
        const stop = h('button', { class: 'cnc-btn', style: { display: 'none' }, onclick: async () => { if (S.aiJob) { await api('/cnc/opreste', { json: { id: S.aiJob.id } }).catch(() => {}); toast('Oprit'); } } }, 'Oprește');
        const nota = h('div', { class: 'sub', style: { fontSize: '12px' } });
        const stare = h('div', { class: 'cnc-aist' }), out = h('div', {}), ist = h('div', {});
        const NOTE = {
          explica: 'Explică programul din editor, pe operații, cu regimurile de așchiere.',
          verifica: 'Rulează programul în simulator, apoi AI-ul caută greșeli și riscuri. Corectura propusă e verificată din nou în simulator.',
          optimizeaza: 'Caută un program mai rapid. Acceptă doar variante care fac EXACT aceeași piesă (comparată în simulator) și chiar scad timpul.',
          genereaza: 'Descrie piesa în cuvinte. Merge și cu forme 3D („o piramidă”, „un pion de șah”, „o figurină”) — atunci lucrează și Atelier 3D.',
          intreaba: 'Întreabă orice despre program sau despre Okuma. AI-ul vede programul, sculele și raportul simulatorului.',
        };
        const alege = k => {
          st.aiScop = k; btns.forEach((b, i) => b.classList.toggle('on', SCOPURI[i][0] === k));
          ta.style.display = ''; ta.rows = k === 'genereaza' || k === 'intreaba' ? 3 : 1; ta.style.minHeight = k === 'genereaza' || k === 'intreaba' ? '64px' : '38px';
          ta.placeholder = k === 'genereaza' ? (tip() === 'strung' ? 'ex. „bolț Ø30 lung de 60 cu filet M16 pe 20 mm, din oțel” sau „un pion de șah din alamă”' : 'ex. „placă 100×60×20 cu buzunar 40×30 adânc 5 și 4 găuri M6” sau „o piramidă de 60 mm”')
            : k === 'intreaba' ? 'Întrebarea ta…' : 'Ce să urmărească (opțional), ex. „nu schimba scula de finisare”';
          nota.textContent = NOTE[k];
        };
        alege(st.aiScop);
        p.append(h('div', { class: 'cnc-tog' }, ...btns), nota, ta, h('div', { class: 'cnc-row' }, go, stop), stare, out, ist);
        // istoricul conversației (Întreabă)
        const randStare = () => {
          const j = st.aiStare, lucreaza = !!S.aiJob;
          go.disabled = lucreaza; go.textContent = lucreaza ? 'Lucrează…' : 'Trimite'; stop.style.display = lucreaza ? '' : 'none';
          if (!j) { stare.replaceChildren(); return; }
          const pasi = h('div', { class: 'cnc-pasi' }, ...(j.pasi || []).map(x => h('div', { class: x.cls === 'w' ? 'w' : x.cls || '' }, x.t)));
          if (!j.gata) pasi.append(h('div', { class: 'viu' }, h('span', { class: 'cnc-spin' }), (j.mesaj || 'Lucrează…') + ' · ' + (j.s || 0) + ' s'));
          if (j.eroare) pasi.append(h('div', { class: 'bad' }, 'Nu a mers: ' + j.eroare));
          stare.replaceChildren(pasi);
          if (j.gata && j.rez && st.aiRandat !== j.id) { st.aiRandat = j.id; out.replaceChildren(rezultat(j.rez)); anim.pop?.(out); }
          if (!j.gata && st.aiRandat) { st.aiRandat = null; out.replaceChildren(); }
        };
        st.randAI = () => { if (stare.isConnected) randStare(); };
        function rezultat(rez) {
          const box = h('div', { class: 'cnc-airez' });
          const v = rez.verificare;
          if (rez.economie) box.append(h('div', { class: 'cnc-kpi' },
            h('div', {}, h('b', {}, CNC.fmtTimp(rez.economie.inainte)), h('span', {}, 'înainte')),
            h('div', {}, h('b', { style: { color: '#2ecc71' } }, CNC.fmtTimp(rez.economie.dupa)), h('span', {}, 'după')),
            h('div', {}, h('b', { style: { color: '#2ecc71' } }, '−' + rez.economie.procent + '%'), h('span', {}, 'timp de ciclu'))));
          if (rez.esec) box.append(h('div', { class: 'cnc-msg avert' }, h('span', { class: 'l' }, '!'), h('span', {}, rez.esec)));
          if (v) {
            box.append(h('div', { class: 'cnc-msg ' + (v.ok ? 'ok' : 'eroare') }, h('span', { class: 'l' }, v.ok ? '✔' : '✖'),
              h('span', {}, v.ok ? 'Verificat în simulator: rulează până la capăt fără alarme · ' + CNC.fmtTimp(v.timp) + (v.comp ? ' · ' + v.comp.text : '') : 'Simulatorul: ' + (v.pr || []).slice(0, 2).join(' · '))));
            if (v.schimbari && v.schimbari.length) box.append(h('div', { class: 'cnc-msg info' }, h('span', { class: 'l' }, '🔧'), h('span', {}, 'Scule montate automat: ' + v.schimbari.join(' · '))));
          }
          box.append(md(rez.cod ? String(rez.text || '').replace(/```[a-z]*[^\S\n]*\n[\s\S]*?(?:```|$)/gi, '\n(programul complet e mai jos)\n') : rez.text || '', null));
          if (rez.cod) {
            const cod = rez.cod;
            const dif = rez.codInitial && rez.scop !== 'genereaza' ? diferente(rez.codInitial, cod) : null;
            const nPlus = dif ? dif.filter(d => d[0] === '+').length : 0, nMinus = dif ? dif.filter(d => d[0] === '-').length : 0;
            const vedere = h('pre', { class: 'cnc-dif' });
            const arata = tot => {
              if (!dif || tot) { vedere.textContent = cod; return; }
              // doar zonele schimbate, cu 1 rând de context
              const ok = new Set(); dif.forEach((d, i) => { if (d[0] !== ' ') for (let k = i - 1; k <= i + 1; k++) ok.add(k); });
              const fr = []; let ult = -2;
              dif.forEach((d, i) => { if (!ok.has(i)) return; if (i > ult + 1) fr.push(h('div', { class: 'sep' }, '⋯')); ult = i; fr.push(h('div', { class: d[0] === '+' ? 'p' : d[0] === '-' ? 'm' : '' }, (d[0] === ' ' ? '  ' : d[0] + ' ') + d[1])); });
              vedere.replaceChildren(...(fr.length ? fr : [h('div', {}, 'Codul e identic cu cel din editor.')]));
            };
            arata(false);
            const bTot = h('button', { onclick: () => { st.aiTot = !st.aiTot; arata(st.aiTot); bTot.textContent = st.aiTot ? 'Doar diferențele' : 'Tot codul'; } }, dif ? 'Tot codul' : 'Cod');
            box.append(h('div', { class: 'cnc-sec' }, dif ? 'Ce se schimbă: +' + nPlus + ' / −' + nMinus + ' rânduri' : 'Programul (' + cod.split('\n').length + ' rânduri)'), vedere,
              h('div', { class: 'cnc-tog' },
                h('button', { class: 'on', onclick: () => aplicaRez(rez, cod) }, v && v.ok ? 'Pune în mașină' : 'Pune în mașină oricum'),
                h('button', { onclick: () => navigator.clipboard?.writeText(cod).then(() => toast('Copiat')) }, 'Copiază'),
                ...(dif ? [bTot] : []),
                ...(rez.proiect ? [h('button', { onclick: () => window.open('/api/cncp/fisier?id=' + rez.proiect + '&fmt=html', '_blank') }, 'Fișa de lucru')] : [])));
          }
          box.append(h('div', { class: 'sub', style: { fontSize: '11.5px', marginTop: '6px' } }, numeScop(rez.scop) + (rez.model ? ' · ' + rez.model : '') + (rez.tip ? ' · ' + (rez.tip === 'strung' ? 'strung' : 'freză') : '')));
          return box;
        }
        // lucrările recente
        const randIstoric = async () => {
          try {
            const { lista } = await api('/cnc/istoric'); if (!lista.length || !ist.isConnected) return;
            ist.replaceChildren(h('div', { class: 'cnc-sec' }, 'Lucrări recente'), h('div', { class: 'cnc-msgs' }, ...lista.slice(0, 12).map(x => h('div', { class: 'cnc-msg ' + (x.eroare ? 'eroare' : x.ok ? 'ok' : 'info'), onclick: async () => {
              const j = await api('/cnc/job?id=' + x.id).catch(e => toast(e.message)); if (!j) return; st.aiRandat = null; aiPune(j); pane.scrollTop = 0;
            } }, h('span', { class: 'l' }, x.tip === 'freza' ? 'FR' : 'ST'), h('span', {}, numeScop(x.scop) + (x.titlu && x.titlu !== numeScop(x.scop) ? ': ' + x.titlu : '') + (x.economie ? ' · −' + x.economie + '%' : '') + ' · ' + new Date(x.t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))))));
          } catch { /* fără istoric */ }
        };
        randIstoric();
        // ultima lucrare terminată, dacă nu e una în curs
        if (!st.aiStare && S.aiUltimId) api('/cnc/job?id=' + S.aiUltimId).then(j => { if (!st.aiStare) aiPune(j); }).catch(() => {});
        randStare();
        aiUrmareste();
        if (st.aiPreg) { const pr = st.aiPreg; st.aiPreg = null; setTimeout(() => trimite(pr.mesaje), 50); }
        async function trimite(mesaje) {
          if (S.aiJob) return;
          const scop = st.aiScop, cerere = ta.value.trim();
          if ((scop === 'genereaza' || scop === 'intreaba') && !cerere) { anim.shake?.(ta); ta.focus(); return; }
          if (scop !== 'genereaza' && !prog().cod.trim()) { toast('Editorul e gol.'); return; }
          const corp = { scop, masina: tip(), semif: semif(), material: material(), scule: scule(), cerere, cod: scop === 'genereaza' ? '' : prog().cod, mesaje: mesaje || [], istoric: scop === 'intreaba' ? st.aiIstoric || [] : [], model: 'auto' };
          go.disabled = true; out.replaceChildren(); st.aiRandat = null;
          try {
            const { job } = await api('/cnc/ai', { json: corp });
            S.aiJob = { id: job, scop }; salveaza();
            aiPune({ id: job, gata: false, pasi: [], mesaj: 'Pornesc…', s: 0 });
            aiUrmareste();
            if (scop === 'intreaba') { ta.value = ''; st.aiText = ''; }
          } catch (e) { go.disabled = false; aiPune({ gata: true, eroare: e.message, pasi: [] }); }
        }
      };

      // ================================================================== mașina: schimbare
      st.actualizeazaNume = () => { numeP.textContent = (prog().nume || '') + ' · ' + (CNC.MATERIALE[material()] || {}).nume; hd.title.textContent = tip() === 'strung' ? 'strung virtual' : 'freză 4 axe'; };
      function schimbaMasina(t, fara) {
        if (st.sim && st.sim.stare === 'ruleaza') { toast('Oprește mai întâi ciclul.'); return; }
        S.masina = t; salveaza();
        bStr.classList.toggle('on', t === 'strung'); bFr.classList.toggle('on', t === 'freza');
        if (!window.CNC) return;
        st.scena?.masina(t, cfgScena()); st.mat = null; st.sim = null; simNou({ materialNou: true });
        st.scena?.tinta(null); st.tintaActiva = false; st.actualizeazaNume();
        if (!fara) arataTab(st.tab);
      }
      bStr.classList.toggle('on', S.masina === 'strung'); bFr.classList.toggle('on', S.masina === 'freza');

      // ================================================================== pornire
      incarca().then(Scena => {
        st.scena = Scena.creeaza(view);
        view.insertBefore(st.scena.renderer.domElement, dro);
        st.scena.renderer.domElement.addEventListener('pointerdown', () => { st.atins = performance.now(); });
        st.scena.ctl.addEventListener('change', () => { st.atins = performance.now(); });
        inc.remove();
        st.scena.vedere('general', true);
        st.scena.masina(tip(), cfgScena());
        st.scena.vedere('general', true);
        st.scena.lumina(true);
        setTimeout(() => seteazaVedere(st.vedere), 1300);
        simNou({ materialNou: true });
        st.actualizeazaNume();
        arataTab(st.tab);
        st.ro = new ResizeObserver(() => st.scena?.dimensiune()); st.ro.observe(view);
        if (st.vizibil) porneste(st);
        st.preiaDeLaAtelier();
        st.aiUrmareste?.();
      }).catch(e => { inc.replaceChildren(h('div', {}, 'Nu s-a putut porni scena 3D: ' + e.message)); });
    },
    show(el, st) { st.vizibil = true; incarcaComutator().then(() => window.ComutatorAI.arata('cnc')).catch(() => {}); if (st.scena) { porneste(st); st.preiaDeLaAtelier?.(); st.aiUrmareste?.(); } },
    hide(el, st) { window.ComutatorAI?.ascunde('cnc'); st.vizibil = false; cancelAnimationFrame(st.raf); st.raf = 0; st.sunet?.taciturn(); if (st.sim && st.sim.stare === 'ruleaza') { st.sim.stare = 'pauza'; st.sim.motiv = 'aplicația ascunsă'; } },
    kill(st) { cancelAnimationFrame(st.raf); st.ro?.disconnect(); st.scena?.distruge(); try { st.sunet?.c.close(); } catch { /* nimic */ } },
    live(L) {
      const s = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();
      const u = s.ultima;
      if (L.size === 's') return;
      L.front.innerHTML = '';
      L.front.append(h('div', { class: 'small', style: { position: 'absolute', left: '10px', bottom: '28px', right: '10px', opacity: 0.9 } }, (s.masina === 'freza' ? 'Freză 4 axe' : 'Strung') + ' · Okuma OSP'),
        h('div', { class: 'mid', style: { position: 'absolute', left: '10px', top: '10px' }, html: ic('cnc', 'ic') }));
      if (u) { L.back.innerHTML = ''; L.back.append(h('div', { class: 'small', style: { padding: '10px' } }, 'Ultima analiză'), h('div', { class: 'big', style: { padding: '0 10px' } }, CNC_fmt(u.timp)), h('div', { class: 'small clip', style: { padding: '0 10px' } }, u.nume || '')); L.hasBack = true; }
    },
  });
  const CNC_fmt = s => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? m + ' min ' + String(s % 60).padStart(2, '0') : s + ' s'; };

  // ------------------------------------------------------------------ bucla de animație
  function porneste(st) {
    if (st.raf) return;
    let last = performance.now(), cadre = 0, factor = 1, tUi = 0, tLin = 0;
    const bucla = t => {
      if (!st.vizibil) { st.raf = 0; return; }
      st.raf = requestAnimationFrame(bucla);
      const dt = Math.min(0.05, (t - last) / 1000); last = t; cadre++;
      const s = st.sim; const S = st.S;
      if (s) {
        if (s.stare === 'ruleaza') {
          const t0 = performance.now();
          s.pas(dt * S.viteza * factor);
          const ms = performance.now() - t0;
          if (ms > 20) factor = Math.max(0.03, factor * 0.75); else if (ms < 7 && factor < 1) factor = Math.min(1, factor * 1.12);
        } else s.pas(dt);
        // șpanul nou căzut în tavă
        if (st.spanSim !== s) { st.spanSim = s; st.spanUlt = s.spanVol || 0; }
        if (s.spanVol > st.spanUlt) {
          const sp = st.spanCur(), cap = CAP_SPAN[st.tip()]; sp.V += s.spanVol - st.spanUlt; st.spanUlt = s.spanVol;
          if (sp.V >= cap * 0.8 && !sp.av80) { sp.av80 = true; toast('Tava de șpan e 80% plină — golește-o curând.', 4000); st.salveaza(); }
          if (sp.V >= cap && !sp.av100) { sp.av100 = true; toast('Tava de șpan e plină! Termină piesa și golește-o — ciclul următor nu mai pornește.', 5000); st.salveaza(); }
          if (t - (st.spanSalvat || 0) > 10000) { st.spanSalvat = t; st.salveaza(); }
        }
        // evenimente
        if (s.stare === 'alarma' && st.alarmaVazuta !== s.alarma) {
          st.alarmaVazuta = s.alarma;
          st.arataAlarma('ALARMĂ' + (s.alarma.ln ? ' · linia ' + s.alarma.ln : '') + ': ' + s.alarma.msg + ' — apasă RESET.');
          if (s.alarma.crash) { st.scena.scutura(); st.flash.style.transition = 'none'; st.flash.style.opacity = '0.45'; requestAnimationFrame(() => { st.flash.style.transition = 'opacity .8s'; st.flash.style.opacity = '0'; }); navigator.vibrate?.([80, 40, 160]); }
        }
        if (s.avertNou) { toast(s.avertNou); s.avertNou = null; }
        if (s.terminat && !st.terminatVazut) {
          st.terminatVazut = true;
          if (!s.mdi) {
            toast('Program terminat · timp de ciclu ' + CNC.fmtTimp(s.timp));
            if (st.tip() === 'strung' && st.tintaActiva) { const c = CNCCAM.comparaStrung(st.piesa(), s.mat); if (c) setTimeout(() => toast(Math.abs(c.max) < 0.06 ? '✔ Piesa e pe cote (abatere ' + Math.abs(c.max).toFixed(3) + ' mm)' : 'Abatere ' + c.max.toFixed(2) + ' mm la Z' + c.la.toFixed(1)), 1800); }
            S.ultima = { timp: s.timp, nume: st.prog().nume, t: Date.now() };
            { const sp = st.spanCur(); sp.piese++; sp.perPiesa = s.spanVol; sp.timpPiesa = s.timp; }
            // flux: OP10 gata → piesa trece singură pe freză; OP20 gata → fluxul e complet
            if (S.flux && !st.fluxTr) {
              const k = st.tip() === 'strung' ? 0 : 1;
              if (S.flux.pas === k) {
                S.flux.gata[k] = true; S.flux.timp[k] = s.timp;
                if (k === 0) { setTimeout(() => toast('OP10 gata — piesa trece pe freza 4 axe…', 2500), 900); setTimeout(() => { if (S.flux && S.flux.pas === 0 && st.tip() === 'strung' && !(st.sim && st.sim.stare === 'ruleaza')) st.transferFlux(); }, 2600); }
                else setTimeout(() => toast('✔ Flux terminat: OP10 + OP20 · ' + CNC.fmtTimp(S.flux.timp[0] + S.flux.timp[1]) + ' de prelucrare', 5000), 900);
                if (st.tab === 'flux') st.arataTab('flux');
              }
            }
            st.salveaza();
          }
        }
        st.lamp.className = 'cnc-lamp' + (s.stare === 'ruleaza' ? ' run' : s.stare === 'pauza' ? ' pauza' : s.stare === 'alarma' ? ' alarma' : '');
        if (s.stare === 'pauza' && s.motiv === 'bloc cu bloc' && !st.blocAfisat) { st.blocAfisat = true; } else if (s.stare !== 'pauza') st.blocAfisat = false;
      }
      // randare (mai rar când nu se întâmplă nimic)
      const activ = (s && (s.stare === 'ruleaza' || s.racire || s.rpm > 0)) || st.fluxTr || st.scena?.animatie?.() || performance.now() - (st.atins || 0) < 2500 || cadre < 90 || (s && s.mat && s.mat.murdare && s.mat.murdare.size);
      if (st.spanCur && st.scena.span) st.scena.span(st.spanCur().V);
      if (activ || cadre % 6 === 0) st.scena.cadru(activ ? dt : dt * 6, s);
      // interfață ~10 Hz
      if (t - tUi > 100) {
        tUi = t;
        if (s) {
          const p = s.poz;
          st.dro.innerHTML = (st.tip() === 'strung' ? '<b>X</b>' + f3(p.x) + '<br><b>Z</b>' + f3(p.z) : '<b>X</b>' + f3(p.x) + '<br><b>Y</b>' + f3(p.y) + '<br><b>Z</b>' + f3(p.z) + '<br><b>A</b>' + f3(p.a)) +
            '<div class="s">S ' + Math.round(s.rpm) + ' · T' + s.scula + (s.racire ? ' · ❄' : '') + (factor < 0.99 && s.stare === 'ruleaza' ? ' · ' + Math.round(S.viteza * factor) + '×' : '') + '</div>';
          randeazaOspGlobal(st);
          if (s.ln !== st.ultimLn || t - tLin > 1000) { st.ultimLn = s.ln; tLin = t; st.pozCur?.(); }
          if (st.tab === 'scule' && t % 1000 < 110) st.randScule?.();
        }
        if (S.sunet && st.sunet) st.sunet.update(s, S.viteza);
      }
    };
    st.raf = requestAnimationFrame(bucla);
  }
  // panoul OSP e randat din build (închidere); îl expunem printr-o referință pusă pe st
  function randeazaOspGlobal(st) { if (st.tab === 'panou' && st.osp && st.osp.isConnected) st.randOsp?.(); }
})();
