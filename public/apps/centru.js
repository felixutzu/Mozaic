'use strict';
// Centrul de comandă: tot serverul și toată lumea Mozaic pe un singur ecran.
//  • acum: indicatoare live (procesor, memorie, disc, rețea), alerte, servicii, rapoarte din aplicații
//  • grafice: istoric 5 min / 15 min / 1 h, cu cursor la atingere
//  • containere: pornește / oprește / repornește, jurnal live, procesele care consumă cel mai mult
//  • rețea: IP public, test de viteză cu ac, DNS, ping TCP, verificare site cu cascadă de timpi
//  • acțiuni: butoane mari pentru tot ce faci des
// Plus „bara de comenzi” (ține apăsat butonul start sau Ctrl+K): scrii orice → aplicații, acțiuni, calcule, adrese.
(() => {
P.hud = P.hud || '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>';
P.box = P.box || '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>';
P.bolt = P.bolt || '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>';
P.wifi = P.wifi || '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>';
P.cmd = P.cmd || '<path d="M4 6l6 6-6 6M12 18h8"/>';

const css = `
.cc { position: absolute; inset: 0; display: flex; flex-direction: column; background: radial-gradient(ellipse at 20% -10%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%), var(--bg); }
.cc-bar { display: flex; align-items: center; gap: 10px; padding: 30px 14px 0; font-size: 12px; color: var(--sub); letter-spacing: .5px; text-transform: uppercase; }
.cc-bar .live { display: inline-flex; align-items: center; gap: 6px; color: #e51400; font-weight: 600; }
.cc-bar .live i { width: 8px; height: 8px; border-radius: 50%; background: #e51400; animation: ccPulse 1.4s infinite; }
@keyframes ccPulse { 50% { opacity: .25; transform: scale(.7); } }
.cc-bar .clk { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--fg); font-size: 14px; }
.cc-cmd { margin: 8px 14px 0; display: flex; align-items: center; gap: 8px; background: var(--panel); padding: 0 10px; height: 44px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); color: var(--sub); font-size: 15px; width: calc(100% - 28px); text-align: left; }
.cc-cmd svg { width: 18px; height: 18px; color: var(--accent); }
.cc .pivot { flex: 1; min-height: 0; }
.cc-gauges { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.cc .pv-page > * { max-width: 1100px; margin-left: auto; margin-right: auto; }
.cc-verd { display: flex; align-items: center; gap: 14px; padding: 14px 16px; margin-bottom: 10px; background: color-mix(in srgb, var(--vc, #60a917) 22%, var(--panel)); border-left: 6px solid var(--vc, #60a917); transition: background .5s, border-color .5s; }
.cc-verd .vi { width: 40px; height: 40px; flex: none; display: grid; place-items: center; background: var(--vc, #60a917); color: #fff; transition: background .5s; }
.cc-verd .vi svg { width: 24px; height: 24px; }
.cc-verd .v1 { font-size: 22px; font-weight: 300; line-height: 1.15; } .cc-verd .v2 { font-size: 13px; color: var(--sub); margin-top: 2px; line-height: 1.35; }
.cc-verd.atentie { --vc: #f0a30a; } .cc-verd.alerta { --vc: #e51400; }
.cc-help { font-size: 12px; color: var(--sub); line-height: 1.4; margin: 8px 0 0; }
.tile .cc-wb { flex: none; min-width: 40px; height: 40px; background: rgba(255,255,255,.2); color: #fff; display: grid; place-items: center; font-size: 14px; padding: 0 10px; transition: transform .12s; }
.tile .cc-wb:active { transform: scale(.9); } .tile .cc-wb svg { width: 20px; height: 20px; }
.tile .cc-mb { height: 6px; background: rgba(255,255,255,.22); } .tile .cc-mb i { display: block; height: 100%; background: #fff; transition: width .6s; }
.cc-g { background: var(--panel); position: relative; aspect-ratio: 1.05; overflow: hidden; }
.cc-g canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.cc-g .lbl { position: absolute; left: 10px; top: 8px; font-size: 12px; color: var(--sub); text-transform: lowercase; }
.cc-g .val { position: absolute; left: 0; right: 0; top: 40%; text-align: center; font-size: 30px; font-weight: 200; font-variant-numeric: tabular-nums; }
.cc-g .det { position: absolute; left: 0; right: 0; top: calc(40% + 38px); text-align: center; font-size: 11px; color: var(--sub); }
.cc-h { font-size: 13px; color: var(--sub); margin: 18px 0 8px; text-transform: lowercase; display: flex; justify-content: space-between; align-items: center; }
.cc-al { display: flex; gap: 10px; align-items: center; padding: 10px; background: var(--panel); margin-bottom: 6px; border-left: 4px solid #60a917; width: 100%; text-align: left; }
.cc-al.atentie { border-color: #f0a30a; } .cc-al.alerta { border-color: #e51400; }
.cc-al .t1 { font-size: 15px; } .cc-al .t2 { font-size: 12px; color: var(--sub); }
.cc-al svg { width: 22px; height: 22px; flex: none; }
.cc-sv { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 6px; }
.cc-sv button { background: var(--panel); padding: 10px 8px; text-align: left; min-height: 64px; position: relative; }
.cc-sv b { display: block; font-weight: 400; font-size: 14px; } .cc-sv small { color: var(--sub); font-size: 11px; }
.cc-dot { width: 10px; height: 10px; border-radius: 50%; background: #888; display: inline-block; position: absolute; right: 8px; top: 10px; }
.cc-dot.on { background: #60e070; box-shadow: 0 0 10px #60e070; animation: ccPulse 2.4s infinite; } .cc-dot.off { background: #e51400; box-shadow: 0 0 10px #e51400; }
.cc-world { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
.cc-world button { background: var(--panel); padding: 10px; text-align: left; min-height: 74px; border-top: 3px solid #60a917; }
.cc-world button.atentie { border-color: #f0a30a; } .cc-world button.alerta { border-color: #e51400; }
.cc-world .v { font-size: 22px; font-weight: 300; } .cc-world .k { font-size: 11px; color: var(--sub); text-transform: lowercase; } .cc-world .d { font-size: 12px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-chart { background: var(--panel); height: 170px; position: relative; margin-bottom: 8px; touch-action: none; }
.cc-chart canvas { width: 100%; height: 100%; display: block; }
.cc-chart .ct { position: absolute; left: 10px; top: 6px; font-size: 12px; color: var(--sub); pointer-events: none; }
.cc-chart .cv { position: absolute; right: 10px; top: 4px; font-size: 18px; font-weight: 300; pointer-events: none; font-variant-numeric: tabular-nums; }
.cc-chips { display: flex; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
.cc-chips button { padding: 7px 12px; border: 1px solid var(--sub); font-size: 13px; }
.cc-chips button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cc-ct { background: var(--panel); padding: 12px; margin-bottom: 8px; position: relative; }
.cc-ct .nm { font-size: 20px; font-weight: 300; display: flex; align-items: center; gap: 8px; }
.cc-ct .nm .cc-dot { position: static; }
.cc-ct .info { font-size: 12px; color: var(--sub); margin: 4px 0 8px; word-break: break-all; }
.cc-ct .bars { display: grid; grid-template-columns: 52px 1fr 60px; gap: 4px 8px; align-items: center; font-size: 12px; }
.cc-ct .bar { height: 6px; background: rgba(128,128,128,.25); } .cc-ct .bar i { display: block; height: 100%; background: var(--accent); width: 0; transition: width .8s cubic-bezier(.2,.8,.2,1); }
.cc-ct .acts { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
.cc-ct .acts button { padding: 8px 12px; background: rgba(128,128,128,.18); font-size: 13px; min-height: 38px; }
.cc-ct .acts button:active { background: var(--accent); }
.cc-ct.busy::after { content: ''; position: absolute; left: 0; bottom: 0; height: 3px; width: 30%; background: var(--accent); animation: ccBusy 1s linear infinite; }
@keyframes ccBusy { from { left: -30%; } to { left: 100%; } }
.cc-pr { display: grid; grid-template-columns: 1fr 52px 70px; gap: 2px 8px; font-size: 13px; font-variant-numeric: tabular-nums; }
.cc-pr span:nth-child(3n+1) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-pr .hd { color: var(--sub); font-size: 11px; }
.cc-log { position: absolute; inset: 0; background: #050805; color: #8f8; font: 12px/1.45 ui-monospace, Menlo, Consolas, monospace; overflow: auto; padding: 70px 10px 70px; white-space: pre-wrap; word-break: break-all; }
.cc-log .err { color: #ff7a6b; } .cc-log mark { background: #ff0; color: #000; }
.cc-loghd { position: absolute; left: 0; right: 0; top: 0; padding: 30px 10px 8px; background: rgba(5,8,5,.92); display: flex; gap: 8px; z-index: 2; }
.cc-loghd input { flex: 1; background: #111; color: #cfc; border: 1px solid #353; padding: 6px 8px; font: inherit; }
.cc-loghd button { color: #8f8; padding: 0 10px; border: 1px solid #353; }
.cc-speed { background: var(--panel); position: relative; height: 220px; }
.cc-speed canvas { width: 100%; height: 100%; }
.cc-speed .sv { position: absolute; left: 0; right: 0; bottom: 34px; text-align: center; font-size: 38px; font-weight: 200; }
.cc-speed .su { position: absolute; left: 0; right: 0; bottom: 14px; text-align: center; font-size: 12px; color: var(--sub); }
.cc-row { display: flex; gap: 6px; margin: 6px 0; }
.cc-row .field { flex: 1; margin: 0; }
.cc-out { background: var(--panel); padding: 10px; font-size: 13px; margin-top: 6px; min-height: 20px; }
.cc-out .k { color: var(--sub); }
.cc-wf { display: grid; grid-template-columns: 70px 1fr 56px; gap: 4px 8px; align-items: center; font-size: 12px; margin-top: 8px; }
.cc-wf .b { height: 10px; position: relative; } .cc-wf .b i { position: absolute; top: 0; bottom: 0; background: var(--accent); transform-origin: left; animation: ccGrow .6s cubic-bezier(.2,.8,.2,1) backwards; }
@keyframes ccGrow { from { transform: scaleX(0); } }
.cc-acts { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.cc-cts { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; align-items: start; } .cc-cts .cc-ct { margin-bottom: 0; }
.cc-acts button { aspect-ratio: 1.6; background: var(--panel); display: flex; flex-direction: column; justify-content: space-between; padding: 10px; text-align: left; font-size: 14px; border-bottom: 3px solid var(--c, var(--accent)); }
.cc-acts button svg { width: 26px; height: 26px; color: var(--c, var(--accent)); }
.cc-acts button:active { background: var(--c, var(--accent)); color: #fff; } .cc-acts button:active svg { color: #fff; }
.cc-note { font-size: 12px; color: var(--sub); background: var(--panel); padding: 10px; border-left: 3px solid #f0a30a; margin: 6px 0; }
/* bara de comenzi */
#cmdk { position: absolute; inset: 0; z-index: 90; background: rgba(0,0,0,.6); backdrop-filter: blur(6px); display: flex; flex-direction: column; padding: 40px 10px 10px; animation: fxIn .25s backwards; }
#cmdk .in { display: flex; align-items: center; gap: 8px; background: var(--bg); border: 2px solid var(--accent); padding: 0 10px; }
#cmdk input { flex: 1; background: transparent; border: 0; color: var(--fg); font-size: 20px; padding: 12px 0; outline: none; font-weight: 300; }
#cmdk .in svg { width: 22px; height: 22px; color: var(--accent); }
#cmdk .res { background: var(--bg); margin-top: 6px; overflow: auto; max-height: 70%; }
#cmdk .res button { display: flex; width: 100%; gap: 12px; align-items: center; padding: 10px 12px; text-align: left; border-bottom: 1px solid rgba(128,128,128,.15); }
#cmdk .res button.sel { background: color-mix(in srgb, var(--accent) 25%, transparent); }
#cmdk .res .ic { width: 34px; height: 34px; display: grid; place-items: center; background: var(--c, var(--accent)); color: #fff; flex: none; }
#cmdk .res .ic svg { width: 20px; height: 20px; }
#cmdk .res .t1 { font-size: 16px; } #cmdk .res .t2 { font-size: 12px; color: var(--sub); }
#cmdk .hint { color: #ddd; font-size: 12px; margin-top: 8px; padding: 0 4px; }
`;
document.head.append(h('style', {}, css));

const fmtB = b => size(b || 0);
const fmtRate = b => { const bits = (b || 0) * 8; return bits > 1e6 ? (bits / 1e6).toFixed(1) + ' Mb/s' : (bits / 1e3).toFixed(0) + ' kb/s'; };
const fmtUp = s => { s = Math.floor(s || 0); const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} z ${hh} h` : hh ? `${hh} h ${m} min` : `${m} min`; };
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ba1e2';
const lerp = (a, b, k) => a + (b - a) * k;
const CC = { hist: [], g: null, raf: 0, visible: false, page: 0, range: 300 };

// ---------- indicatoare rotunde (desenate pe canvas, valoarea curge lin) ----------
function gauge(label) {
  const cv = h('canvas'), val = h('div', { class: 'val' }, '–'), det = h('div', { class: 'det' }, '');
  const el = h('div', { class: 'cc-g' }, cv, h('div', { class: 'lbl' }, label), val, det);
  const G = { el, cv, val, det, cur: 0, target: 0, spark: [], fmt: v => Math.round(v) + '%' };
  G.set = (v, d, spark) => { G.target = Math.max(0, Math.min(100, v)); if (d != null) det.textContent = d; if (spark) G.spark = spark; };
  G.draw = () => {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    G.cur = lerp(G.cur, G.target, 0.12);
    c.clearRect(0, 0, W, H);
    // istoric în fundal
    if (G.spark.length > 1) {
      c.beginPath();
      G.spark.forEach((v, i) => { const x = i / (G.spark.length - 1) * W, y = H - (v / 100) * H * 0.55; i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.lineTo(W, H); c.lineTo(0, H); c.closePath();
      const gr = c.createLinearGradient(0, H * 0.45, 0, H); gr.addColorStop(0, accent() + '55'); gr.addColorStop(1, accent() + '00');
      c.fillStyle = gr; c.fill();
    }
    const cx = W / 2, cy = H * 0.46, R = Math.min(W, H) * 0.34, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    c.lineCap = 'round'; c.lineWidth = 9 * dpr;
    c.strokeStyle = 'rgba(128,128,128,.22)'; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
    const col = G.cur > 85 ? '#e51400' : G.cur > 65 ? '#f0a30a' : accent();
    c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 14 * dpr;
    c.beginPath(); c.arc(cx, cy, R, a0, a0 + (a1 - a0) * G.cur / 100); c.stroke();
    c.shadowBlur = 0;
    // gradații
    c.lineWidth = 1 * dpr; c.strokeStyle = 'rgba(128,128,128,.45)';
    for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R + 9 * dpr), cy + Math.sin(a) * (R + 9 * dpr)); c.lineTo(cx + Math.cos(a) * (R + 14 * dpr), cy + Math.sin(a) * (R + 14 * dpr)); c.stroke(); }
    val.textContent = G.fmt(G.cur);
  };
  return G;
}

// ---------- grafic de linie cu cursor ----------
function chart(title, series, unit) {
  const cv = h('canvas'), cvv = h('div', { class: 'cv' }), el = h('div', { class: 'cc-chart' }, cv, h('div', { class: 'ct' }, title), cvv);
  const C = { el, data: [], cursor: null, max: unit === '%' ? 100 : null, anim: 0 };
  const pos = e => { const r = cv.getBoundingClientRect(); C.cursor = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pos(e); });
  el.addEventListener('pointermove', e => { if (C.cursor != null) pos(e); });
  el.addEventListener('pointerup', () => { C.cursor = null; }); el.addEventListener('pointercancel', () => { C.cursor = null; });
  C.draw = () => {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, pad = 26 * dpr;
    c.clearRect(0, 0, W, H);
    const d = C.data; if (d.length < 2) return;
    C.anim = Math.min(1, C.anim + 0.04);
    const t0 = d[0].t, t1 = d[d.length - 1].t, span = Math.max(t1 - t0, 1);
    let mx = C.max || Math.max(1, ...d.flatMap(p => series.map(s => s.get(p)))) * 1.15;
    c.strokeStyle = 'rgba(128,128,128,.18)'; c.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = pad + (H - pad - 4) * i / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const X = p => (p.t - t0) / span * W, Y = v => H - 4 - (v / mx) * (H - pad - 4);
    for (const s of series) {
      c.beginPath();
      const n = Math.max(2, Math.floor(d.length * C.anim));
      d.slice(0, n).forEach((p, i) => { const x = X(p), y = Y(s.get(p)); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = s.color || accent(); c.lineWidth = 2 * dpr; c.shadowColor = c.strokeStyle; c.shadowBlur = 8 * dpr; c.stroke(); c.shadowBlur = 0;
      c.lineTo(X(d[n - 1]), H); c.lineTo(0, H); c.closePath();
      c.fillStyle = (s.color || accent()) + '22'; c.fill();
    }
    let p = d[d.length - 1];
    if (C.cursor != null) {
      const tt = t0 + C.cursor * span; p = d.reduce((a, b) => Math.abs(b.t - tt) < Math.abs(a.t - tt) ? b : a);
      const x = X(p); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1 * dpr; c.beginPath(); c.moveTo(x, pad); c.lineTo(x, H); c.stroke();
      for (const s of series) { c.fillStyle = s.color || accent(); c.beginPath(); c.arc(x, Y(s.get(p)), 4 * dpr, 0, 7); c.fill(); }
    }
    cvv.textContent = series.map(s => s.fmt(s.get(p))).join(' · ') + (C.cursor != null ? '  ' + hm(new Date(p.t)) : '');
  };
  return C;
}

// ---------- date ----------
async function loadAll() {
  const [g, m] = await Promise.all([api('/gazda').catch(() => null), api('/metrics?since=' + (CC.hist.at(-1)?.t || 0)).catch(() => null)]);
  if (g) CC.g = g;
  if (m) { CC.hist.push(...m.items); if (CC.hist.length > 1200) CC.hist.splice(0, CC.hist.length - 1200); }
  return CC.g;
}
async function alerts() {
  const out = [];
  const [sec, tasks, watch, dl, du] = await Promise.all(['/security', '/tasks', '/watch', '/dl', '/du?path=/'].map(r => api(r).catch(() => null)));
  const day = Date.now() - 864e5;
  if (sec) {
    const bad = (sec.events || []).filter(e => e.t > day && (e.kind === 'fail' || e.kind === 'ssh'));
    if (bad.length) out.push({ lvl: 'alerta', icon: 'shield', t1: `${bad.length} încercări de conectare eșuate`, t2: 'ultimele 24 h · ' + (bad[0].ip || ''), app: 'securitate' });
    out.push({ lvl: 'ok', icon: 'lock', t1: `${(sec.sessions || []).length} dispozitive conectate`, t2: 'securitate', app: 'securitate' });
  }
  if (tasks) for (const t of tasks.items || []) { const r = t.runs?.[0]; if (r && r.code !== 0 && r.t > day) out.push({ lvl: 'atentie', icon: 'robot', t1: `automatizarea „${t.name}” a eșuat`, t2: ago(r.t), app: 'automatizari' }); }
  if (watch) { const ch = (watch.items || []).filter(w => w.changedAt > day); if (ch.length) out.push({ lvl: 'atentie', icon: 'eye', t1: `${ch.length} pagini urmărite s-au schimbat`, t2: ch.map(w => w.name).join(', ').slice(0, 60), app: 'paznic' }); }
  if (dl) { const run = (dl.items || []).filter(x => x.state === 'running'); if (run.length) out.push({ lvl: 'ok', icon: 'download', t1: `${run.length} descărcări în curs`, t2: run[0].name || '', app: 'descarcari' }); }
  const disk = CC.g?.disk || du?.disk;
  if (disk) { const used = 1 - disk.free / disk.total; if (used > 0.85) out.push({ lvl: used > 0.95 ? 'alerta' : 'atentie', icon: 'pie', t1: `discul e plin ${Math.round(used * 100)}%`, t2: fmtB(disk.free) + ' liberi', app: 'spatiu' }); }
  for (const c of CC.g?.containers || []) if (c.managed && c.state !== 'running') out.push({ lvl: 'alerta', icon: 'box', t1: `containerul ${c.name} e oprit`, t2: c.status, run: () => CC.pv?.go?.(2) });
  if (CC.g && !CC.g.agent) out.push({ lvl: 'atentie', icon: 'hud', t1: 'agentul gazdei nu rulează', t2: 'vezi doar containerul Mozaic · rulează activeaza.sh', run: () => toast('pe server: bash /app/activeaza.sh') });
  const ord = { alerta: 0, atentie: 1, ok: 2 };
  return out.sort((a, b) => ord[a.lvl] - ord[b.lvl]);
}
// rapoarte scurte din lume (aplicațiile care expun MZ_RAPORT + câteva proprii)
const RAP_CACHE = {};
async function world() {
  const own = {
    curs: async () => { const r = await fetch('https://api.frankfurter.app/latest?from=EUR&to=RON,USD').then(x => x.json()); return { titlu: 'euro', valoare: r.rates.RON.toFixed(4).replace('.', ',') + ' lei', detaliu: '1 € = ' + r.rates.USD.toFixed(3) + ' $', nivel: 'ok', app: 'bani' }; },
    cutremur: async () => {
      const r = await api('/fetch?url=' + encodeURIComponent('https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=1&minlat=43&maxlat=48.5&minlon=20&maxlon=30.5'));
      const f = JSON.parse(r.text).features[0].properties; const m = +f.mag;
      return { titlu: 'ultimul cutremur ro', valoare: 'M ' + m.toFixed(1), detaliu: ago(Date.parse(f.time)) + ' · ' + (f.flynn_region || '').toLowerCase(), nivel: m >= 4.5 ? 'alerta' : m >= 3.5 ? 'atentie' : 'ok', app: 'cutremure' };
    },
    vreme: async () => {
      const o = prefs.vremeaOras || { name: 'București', lat: 44.4268, lon: 26.1025 };
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${o.lat}&longitude=${o.lon}&current=temperature_2m,wind_speed_10m,precipitation&timezone=auto`).then(x => x.json());
      const c = r.current; return { titlu: 'vremea · ' + o.name.toLowerCase(), valoare: Math.round(c.temperature_2m) + '°', detaliu: `vânt ${Math.round(c.wind_speed_10m)} km/h${c.precipitation ? ' · precipitații' : ''}`, nivel: c.wind_speed_10m > 50 ? 'atentie' : 'ok', app: 'vremea' };
    },
    iss: async () => { const r = await fetch('https://api.wheretheiss.at/v1/satellites/25544').then(x => x.json()); return { titlu: 'stația spațială', valoare: Math.round(r.velocity).toLocaleString('ro-RO') + ' km/h', detaliu: `${r.latitude.toFixed(1)}°, ${r.longitude.toFixed(1)}° · ${Math.round(r.altitude)} km`, nivel: 'ok', app: 'cer' }; },
  };
  const all = { ...own };
  for (const [k, f] of Object.entries(window.MZ_RAPORT || {})) all[k] = async () => ({ ...(await f()), app: k });
  const res = await Promise.all(Object.entries(all).map(async ([k, f]) => {
    const c = RAP_CACHE[k];
    if (c && Date.now() - c.t < 300e3) return c.v;
    try { const v = await Promise.race([f(), new Promise((_, rej) => setTimeout(() => rej(new Error('timp')), 9000))]); RAP_CACHE[k] = { t: Date.now(), v }; return v; } catch { return c?.v || null; }
  }));
  return res.filter(Boolean);
}
const SERVICII = [{ n: 'Tărâm', port: 80, app: 'taram' }, { n: 'Desktop', port: 3001, tls: true, app: 'desktop' }, { n: 'Mozaic', self: true }];

// ---------- comandă către gazdă ----------
async function hostCmd(action, name, card) {
  const VERB = { start: 'pornesc', stop: 'opresc', restart: 'repornesc', logs: 'citesc jurnalul' };
  if ((action === 'stop' || action === 'restart') && !(await confirmBox(`${action === 'stop' ? 'oprești' : 'repornești'} ${name}?`, name === 'mozaic' ? 'Mozaic se va reconecta singur în câteva secunde.' : 'Serviciul nu va răspunde câteva secunde.'))) return null;
  card?.classList.add('busy');
  try {
    const r = await api('/gazda/cmd', { json: { action, name } });
    toast(`${VERB[action]} ${name}…`);
    for (let i = 0; i < 40; i++) {
      await new Promise(res => setTimeout(res, 1500));
      const g = await api('/gazda').catch(() => null);
      const done = g?.commands?.find(c => c.id === r.id);
      if (done) { card?.classList.remove('busy'); if (!done.ok) toast('eșuat: ' + done.msg); else if (action !== 'logs') { toast(`${name}: gata`); sfx?.('notify'); } CC.g = g; return done; }
    }
    toast('agentul nu a răspuns încă');
  } catch (e) { toast(e.message || 'eroare'); }
  card?.classList.remove('busy');
  return null;
}
async function showLog(name) {
  const box = h('div', { class: 'cc-log' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
  const q = h('input', { placeholder: 'filtrează…', spellcheck: 'false' });
  let text = '', follow = true;
  const render = () => {
    const f = q.value.trim().toLowerCase();
    box.replaceChildren(...text.split('\n').filter(l => !f || l.toLowerCase().includes(f)).slice(-1500).map(l => {
      const d = h('div', { class: /error|eroare|fail|exception|warn/i.test(l) ? 'err' : '' }, l);
      return d;
    }));
    if (follow) box.scrollTop = box.scrollHeight;
  };
  q.addEventListener('input', render);
  box.addEventListener('scroll', () => { follow = box.scrollTop + box.clientHeight > box.scrollHeight - 30; });
  const load = async () => {
    const done = await hostCmd('logs', name);
    if (!done) { box.replaceChildren(h('div', {}, 'jurnalul nu se poate citi (agentul gazdei rulează?)')); return; }
    try { text = (await api('/gazda/jurnal?name=' + name)).text; render(); } catch (e) { box.textContent = e.message; }
  };
  layer((el, close) => {
    el.append(box, h('div', { class: 'cc-loghd' }, q, h('button', { onclick: load }, '↻'), h('button', { onclick: close }, '×')));
    load();
  });
}

// ---------- bara de comenzi ----------
function evalMath(s) {
  if (!/^[\d\s.,+\-*/()%^]+$/.test(s) || !/\d/.test(s) || !/[+\-*/^%]/.test(s)) return null;
  try { const v = Function('"use strict";return (' + s.replace(/,/g, '.').replace(/\^/g, '**') + ')')(); return Number.isFinite(v) ? v : null; } catch { return null; }
}
function cmdItems(q) {
  const items = [];
  const t = q.trim(), lo = t.toLowerCase();
  const m = evalMath(t);
  if (m != null) items.push({ icon: 'calc', c: '#6a00ff', t1: '= ' + (+m.toFixed(10)).toLocaleString('ro-RO', { maximumFractionDigits: 10 }), t2: 'copiază rezultatul', run: () => navigator.clipboard?.writeText(String(m)).then(() => toast('copiat')) });
  const conv = /^([\d.,]+)\s*(eur|euro|€|usd|\$|ron|lei|gbp|chf)\s*(?:in|în|to|->)?\s*(eur|euro|€|usd|\$|ron|lei|gbp|chf)?$/i.exec(t);
  if (conv) items.push({ icon: 'coin', c: '#e3a21a', t1: `convertește ${conv[1]} ${conv[2]}`, t2: 'deschide în Bani', run: () => openApp('bani') });
  if (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t) && !/\s/.test(t)) items.push({ icon: 'globe', c: '#0078d7', t1: 'deschide ' + t, t2: 'browser', run: () => openApp('browser', /^https?:/.test(t) ? t : 'https://' + t) });
  const acts = [
    { k: 'blochează ecranul lock', icon: 'lock', t1: 'blochează ecranul', run: () => { goHome(); lockScreen(false); } },
    { k: 'temă deschisă închisă light dark', icon: 'sun2', t1: prefs.light ? 'temă închisă' : 'temă deschisă', run: () => { prefs.light = !prefs.light; savePrefs(); } },
    { k: 'ecran complet fullscreen', icon: 'expand', t1: 'ecran complet', run: () => toggleFull() },
    { k: 'sunete pornește oprește sfx', icon: 'bell', t1: prefs.sunete === false ? 'pornește sunetele' : 'oprește sunetele', run: () => { prefs.sunete = prefs.sunete === false; savePrefs(); toast(prefs.sunete ? 'sunete pornite' : 'sunete oprite'); } },
    ...['taram', 'desktop', 'mozaic'].flatMap(n => [
      { k: `repornește restart ${n}`, icon: 'refresh', t1: `repornește ${n}`, t2: 'container pe server', run: () => hostCmd('restart', n) },
      { k: `jurnal log ${n}`, icon: 'term', t1: `jurnalul ${n}`, t2: 'ultimele 300 de linii', run: () => showLog(n) },
    ]),
    { k: 'test viteză speed internet', icon: 'wifi', t1: 'test de viteză', t2: 'centrul de comandă › rețea', run: () => { openApp('centru', { page: 3, speed: true }); } },
    { k: 'golește coșul trash', icon: 'trash', t1: 'golește coșul', run: async () => { if (await confirmBox('golești coșul?', 'fișierele se șterg definitiv')) { await api('/trash/delete', { json: { all: true } }); toast('coș golit'); } } },
    { k: 'deconectează celelalte dispozitive sesiuni', icon: 'logout', t1: 'deconectează celelalte dispozitive', run: async () => { if (await confirmBox('deconectezi celelalte dispozitive?', 'rămâi conectat doar aici')) { await api('/sessions/revoke', { json: { all: true } }); toast('gata'); } } },
  ];
  for (const a of window.MZ_ACTIONS || []) acts.push({ ...a, t1: a.t1 });
  const score = (hay, needle) => { hay = hay.toLowerCase(); if (!needle) return 1; if (hay.startsWith(needle)) return 3; if (hay.includes(needle)) return 2; let i = 0; for (const ch of hay) if (ch === needle[i]) i++; return i === needle.length ? 1 : 0; };
  // asistentul: o propoziție sau o întrebare merge direct la el (primul în listă)
  const asist = window.MZQuick && t ? { icon: 'spark', c: '#6a00ff', t1: 'întreabă asistentul: „' + (t.length > 60 ? t.slice(0, 60) + '…' : t) + '”', t2: 'face lucruri pentru tine: notițe, alarme, muzică, aplicații, internet', run: () => window.MZQuick(t) } : null;
  const sentence = asist && m == null && (t.split(/\s+/).length >= 3 || /\?$/.test(t));
  if (sentence) items.push(asist);
  const apps = Object.values(APPS).filter(a => !a.hidden).map(a => ({ s: score(a.name + ' ' + a.id, lo), a })).filter(x => x.s).sort((a, b) => b.s - a.s).slice(0, lo ? 8 : 0);
  for (const { a } of apps) items.push({ icon: a.icon, c: a.color, t1: a.name, t2: 'aplicație', run: () => openApp(a.id) });
  for (const a of acts) if (lo && score(a.k + ' ' + a.t1, lo)) items.push({ ...a, c: '#647687', t2: a.t2 || 'acțiune' });
  if (lo && APPS.radio && /^radio\s+\S/.test(lo)) items.push({ icon: 'music', c: '#d80073', t1: 'radio: ' + t.slice(6), t2: 'caută postul', run: () => openApp('radio') });
  if (asist && !sentence) items.push(asist);
  if (lo) {
    items.push({ icon: 'search', c: '#0078d7', t1: `caută „${t}” pe web`, t2: 'browser', run: () => openApp('browser', 'https://www.bing.com/search?q=' + encodeURIComponent(t)) });
    if (APPS.wiki) items.push({ icon: 'book', c: '#555', t1: `„${t}” pe Wikipedia`, t2: 'wikipedia', run: () => openApp('browser', 'https://ro.m.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(t)) });
    if (APPS.dex && /^\S+$/.test(t)) items.push({ icon: 'book', c: '#1b58b8', t1: `definiția „${t}”`, t2: 'dexonline', run: () => openApp('browser', 'https://dexonline.ro/definitie/' + encodeURIComponent(t)) });
    if (APPS.harta) items.push({ icon: 'search', c: '#00a300', t1: `„${t}” pe hartă`, t2: 'hartă', run: () => openApp('harta', { q: t }) });
  } else {
    if (window.MZQuick) items.push({ icon: 'spark', c: '#6a00ff', t1: 'asistent', t2: 'scrie mai sus ce vrei sau apasă aici (Ctrl+Spațiu)', run: () => window.MZQuick() });
    for (const a of acts.slice(0, 4)) items.push({ ...a, c: '#647687', t2: 'acțiune' });
  }
  return items.slice(0, 14);
}
function openCmd() {
  if (!unlocked || $('#cmdk')) return;
  const inp = h('input', { placeholder: 'scrie orice: aplicație, acțiune, calcul, adresă…', spellcheck: 'false', autocapitalize: 'none', autocomplete: 'off', enterkeyhint: 'go' });
  const res = h('div', { class: 'res' });
  let items = [], sel = 0;
  const box = h('div', { id: 'cmdk', onclick: e => { if (e.target === box) close(); } },
    h('div', { class: 'in', html: ic('cmd', '') }), res, h('div', { class: 'hint' }, 'ex: „radar”, „12*7,5”, „digi24.ro”, „temă” — sau o propoziție pentru asistent: „pune o alarmă la 7”'));
  box.querySelector('.in').append(inp);
  const close = () => { box.remove(); popStack(box); };
  pushStack(box, () => box.remove());
  const render = () => {
    items = cmdItems(inp.value); sel = Math.min(sel, items.length - 1); if (sel < 0) sel = 0;
    res.replaceChildren(...items.map((it, i) => h('button', { class: i === sel ? 'sel' : '', onclick: () => { close(); it.run(); } },
      h('span', { class: 'ic', style: { '--c': it.c || 'var(--accent)' }, html: ic(it.icon, '') }),
      h('span', {}, h('div', { class: 't1' }, it.t1), h('div', { class: 't2' }, it.t2 || '')))));
  };
  inp.addEventListener('input', () => { sel = 0; render(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { const it = items[sel]; if (it) { close(); it.run(); } }
    else if (e.key === 'Escape') close();
  });
  $('#device').append(box);
  render(); setTimeout(() => inp.focus(), 30);
  vibrate(10);
}
window.openCmd = openCmd;
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); } });
setTimeout(() => { const hb = $('#nv-home'); if (hb) longPress(hb, () => openCmd()); }, 0);

// ---------- aplicația ----------
register({
  id: 'centru', name: 'Centru de comandă', icon: 'hud', color: '#1f1f1f',
  build(el, st) {
    const clk = h('span', { class: 'clk' });
    const agentLbl = h('span', {});
    const G = { cpu: gauge('procesor'), mem: gauge('memorie'), disk: gauge('disc'), net: gauge('rețea') };
    G.net.fmt = () => fmtRate((CC.g?.net?.rxRate || CC.hist.at(-1)?.rx || 0) + (CC.g?.net?.txRate || CC.hist.at(-1)?.tx || 0));
    const alBox = h('div'), svBox = h('div', { class: 'cc-sv' }), wBox = h('div', { class: 'cc-world' }, anim.dots());
    const verd = h('div', { class: 'cc-verd' }, h('span', { class: 'vi', html: ic('shield', '') }), h('div', {}, h('div', { class: 'v1' }, 'verific serverul…'), h('div', { class: 'v2' }, '')));
    const helpTxt = h('div', { class: 'cc-help' }, 'Cum citești: procesorul arată cât de ocupat e serverul chiar acum, memoria cât din RAM e folosită, discul cât loc a rămas, rețeaua cât trafic trece. Sub 65% e liniște; peste 85% inelul devine roșu.');
    st.setVerdict = list => {
      const g = CC.g; const worst = list.find(a => a.lvl !== 'ok');
      const lvl = worst?.lvl || 'ok';
      verd.className = 'cc-verd ' + lvl;
      verd.querySelector('.vi').innerHTML = ic(lvl === 'ok' ? 'shield' : 'bolt', '');
      const v1 = verd.querySelector('.v1'), v2 = verd.querySelector('.v2');
      if (worst) { v1.textContent = lvl === 'alerta' ? 'ceva nu e în regulă' : 'merge, dar are nevoie de atenție'; v2.textContent = worst.t1 + (worst.t2 ? ' · ' + worst.t2 : ''); }
      else {
        const busy = g && g.cpu > 85 ? ' Serverul e foarte ocupat chiar acum.' : '';
        v1.textContent = 'totul merge bine';
        v2.textContent = g ? `procesor ${Math.round(g.cpu)}% · memorie ${Math.round((1 - g.mem.avail / g.mem.total) * 100)}%${g.disk ? ' · disc ' + fmtB(g.disk.free) + ' liber' : ''}.` + busy : 'nicio alertă.';
      }
      if (st._lvl !== lvl) { st._lvl = lvl; anim.pop?.(verd); }
    };
    const pAcum = h('div', {}, verd, h('div', { class: 'cc-gauges' }, Object.values(G).map(g => g.el)),
      h('div', { class: 'cc-h' }, h('span', {}, 'alerte și stare')), alBox,
      h('div', { class: 'cc-h' }, h('span', {}, 'servicii')), svBox,
      h('div', { class: 'cc-h' }, h('span', {}, 'lumea, acum')), wBox,
      APPS.procese ? h('button', { class: 'btn', style: { width: '100%', marginTop: '14px' }, onclick: () => openApp('procese') }, 'vezi ce programe rulează (Activități) ›') : null,
      helpTxt);
    // grafice
    const ch = {
      cpu: chart('procesor', [{ get: p => p.cpu, fmt: v => Math.round(v) + '%' }], '%'),
      mem: chart('memorie', [{ get: p => p.mem * 100, fmt: v => Math.round(v) + '%', color: '#a05bff' }], '%'),
      net: chart('rețea · ↓ primit  ↑ trimis', [{ get: p => p.rx, fmt: v => '↓' + fmtRate(v), color: '#00c0ff' }, { get: p => p.tx, fmt: v => '↑' + fmtRate(v), color: '#ff9a00' }]),
      load: chart('încărcare (load)', [{ get: p => p.load, fmt: v => v.toFixed(2), color: '#60e070' }]),
    };
    const rng = h('div', { class: 'cc-chips' }, [[300, '5 min'], [900, '15 min'], [3600, '1 oră']].map(([s, l]) =>
      h('button', { class: CC.range === s ? 'on' : '', onclick: e => { CC.range = s; rng.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); for (const c of Object.values(ch)) c.anim = 0; } }, l)));
    const srcLbl = h('div', { class: 'cc-note', style: { display: 'none' } });
    const pGraf = h('div', {}, rng, srcLbl, Object.values(ch).map(c => c.el));
    // containere
    const ctBox = h('div', {}, anim.dots()), prBox = h('div');
    const pCont = h('div', {}, ctBox, h('div', { class: 'cc-h' }, h('span', {}, 'procese (gazdă)')), prBox);
    // rețea
    const ipBox = h('div', { class: 'cc-out' }, '…');
    const spCv = h('canvas'), spV = h('div', { class: 'sv' }, '—'), spU = h('div', { class: 'su' }, 'viteza serverului spre internet');
    const spBox = h('div', { class: 'cc-speed' }, spCv, spV, spU);
    const spBtn = h('button', { class: 'btn acc', style: { width: '100%', marginTop: '6px' }, onclick: () => speedTest() }, 'pornește testul de viteză');
    const dnsIn = h('input', { class: 'field', placeholder: 'domeniu, ex. digi24.ro', autocapitalize: 'none' }), dnsOut = h('div', { class: 'cc-out' });
    const tcpIn = h('input', { class: 'field', placeholder: 'gazdă:port, ex. google.com:443', autocapitalize: 'none' }), tcpOut = h('div', { class: 'cc-out' });
    const httpIn = h('input', { class: 'field', placeholder: 'https://site.ro', autocapitalize: 'none', type: 'url' }), httpOut = h('div', { class: 'cc-out' });
    const pNet = h('div', {},
      h('div', { class: 'cc-h' }, h('span', {}, 'ip public al serverului')), ipBox,
      h('div', { class: 'cc-h' }, h('span', {}, 'test de viteză')), spBox, spBtn,
      h('div', { class: 'cc-h' }, h('span', {}, 'verifică un site')), h('div', { class: 'cc-row' }, httpIn, h('button', { class: 'btn acc', onclick: () => httpCheck() }, 'verifică')), httpOut,
      h('div', { class: 'cc-h' }, h('span', {}, 'dns')), h('div', { class: 'cc-row' }, dnsIn, h('button', { class: 'btn acc', onclick: () => dnsCheck() }, 'caută')), dnsOut,
      h('div', { class: 'cc-h' }, h('span', {}, 'ping (tcp)')), h('div', { class: 'cc-row' }, tcpIn, h('button', { class: 'btn acc', onclick: () => tcpCheck() }, 'ping')), tcpOut);
    for (const [i, f] of [[httpIn, () => httpCheck()], [dnsIn, () => dnsCheck()], [tcpIn, () => tcpCheck()]]) i.addEventListener('keydown', e => { if (e.key === 'Enter') f(); });
    // acțiuni
    const actBox = h('div', { class: 'cc-acts' });
    const taskBox = h('div');
    const pAct = h('div', {}, actBox, h('div', { class: 'cc-h' }, h('span', {}, 'automatizări — rulează acum')), taskBox);

    // paznicul de noapte: rapoartele de dimineață (rezumate de LLM-ul local)
    const pazBox = h('div'), pazAcum = h('div', { class: 'cc-out', style: { whiteSpace: 'pre-wrap', fontSize: '12px' } });
    const pazBtn = h('button', { class: 'btn acc', onclick: async () => {
      pazBtn.disabled = true; const t = toast('paznicul scrie raportul… (LLM-ul local, ~1 minut)', 120000);
      try { await api('/paznic/acum', { json: {} }); t?.remove?.(); toast('raport gata'); } catch (e) { t?.remove?.(); toast(e.message); }
      pazBtn.disabled = false; st.renderPaz();
    } }, 'fă raportul acum');
    const pPaz = h('div', {}, h('div', { class: 'cc-h' }, h('span', {}, 'raport în fiecare dimineață la 7')), pazBtn, pazBox,
      h('div', { class: 'cc-h' }, h('span', {}, 'adunat de la ultimul raport')), pazAcum);
    st.renderPaz = async () => {
      let r; try { r = await api('/paznic'); } catch (e) { pazBox.textContent = e.message; return; }
      pazAcum.textContent = r.acum;
      pazBox.replaceChildren(...(r.rapoarte.length ? r.rapoarte : [null]).map(x => x ? h('div', { class: 'cc-out', style: { whiteSpace: 'pre-wrap' } },
        h('div', { class: 'k' }, new Date(x.t).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + x.motiv + (x.model ? ' · rezumat local' : '')), x.text)
        : h('div', { class: 'cc-out' }, 'niciun raport încă — primul vine mâine dimineață')));
    };

    const pv = pivot('CENTRU DE COMANDĂ', [
      { title: 'acum', el: pAcum }, { title: 'grafice', el: pGraf }, { title: 'containere', el: pCont }, { title: 'rețea', el: pNet }, { title: 'acțiuni', el: pAct }, { title: 'paznic', el: pPaz },
    ]);
    pv.go = i => { const box = pv.querySelector('.pv-pages'); box?.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' }); };
    st.pv = CC.pv = pv;
    const root = h('div', { class: 'cc' },
      h('div', { class: 'cc-bar' }, h('span', { class: 'live' }, h('i'), 'live'), agentLbl, clk),
      h('button', { class: 'cc-cmd', onclick: openCmd, html: ic('cmd', '') }, 'comandă… (sau ține apăsat start)'),
      pv);
    el.append(root);

    // ---- randare ----
    const pageIdx = () => { const heads = [...root.querySelectorAll('.pv-heads > *, .pivot-heads > *')]; const i = heads.findIndex(x => x.classList.contains('on') || x.classList.contains('cur')); return i < 0 ? 0 : i; };
    st.renderAcum = async () => {
      const g = CC.g; if (!g) return;
      agentLbl.textContent = (g.agent ? g.host + ' · ' : 'doar container · ') + 'pornit de ' + fmtUp(g.uptime);
      const hs = CC.hist.slice(-60);
      G.cpu.set(g.cpu, `${g.cores} nuclee · load ${(g.load || [0])[0].toFixed(2)}`, hs.map(p => p.cpu));
      const mu = 1 - g.mem.avail / g.mem.total; G.mem.set(mu * 100, `${fmtB(g.mem.total - g.mem.avail)} din ${fmtB(g.mem.total)}`, hs.map(p => p.mem * 100));
      if (g.disk) G.disk.set((1 - g.disk.free / g.disk.total) * 100, `${fmtB(g.disk.free)} liberi`);
      else { const s = await api('/sys').catch(() => null); if (s?.disk) G.disk.set((1 - s.disk.free / s.disk.total) * 100, `${fmtB(s.disk.free)} liberi`); }
      const last = CC.hist.at(-1) || {}, mxNet = Math.max(1, ...hs.map(p => p.rx + p.tx));
      G.net.set(Math.min(100, ((last.rx || 0) + (last.tx || 0)) / mxNet * 100), `↓ ${fmtRate(last.rx)} · ↑ ${fmtRate(last.tx)}`, hs.map(p => (p.rx + p.tx) / mxNet * 100));
    };
    st.renderAlerts = async () => {
      const list = await alerts();
      alBox.replaceChildren(...list.map(a => h('button', { class: 'cc-al ' + a.lvl, onclick: () => a.run ? a.run() : a.app && APPS[a.app] ? openApp(a.app) : null },
        h('span', { html: ic(a.icon, '') }), h('span', {}, h('div', { class: 't1' }, a.t1), h('div', { class: 't2' }, a.t2 || '')))));
      st.setVerdict(list);
      if (!list.length) alBox.replaceChildren(h('div', { class: 'cc-al' }, h('span', { html: ic('shield', '') }), h('div', { class: 't1' }, 'totul e în regulă')));
      anim.stagger(alBox);
      // servicii
      const probes = await Promise.all(SERVICII.map(s => s.self ? Promise.resolve({ status: 200 }) : api(`/tunnels/probe?port=${s.port}&tls=${s.tls ? 1 : 0}`).catch(() => ({ status: 0 }))));
      svBox.replaceChildren(...SERVICII.map((s, i) => {
        const ok = probes[i].status > 0 && probes[i].status < 500;
        const cont = (CC.g?.containers || []).find(c => c.name === (s.self ? 'mozaic' : s.app));
        return h('button', { onclick: () => s.app && openApp(s.app) }, h('span', { class: 'cc-dot ' + (ok ? 'on' : 'off') }), h('b', {}, s.n), h('small', {}, (ok ? 'răspunde' : 'nu răspunde') + (cont ? ' · ' + (cont.status || '').toLowerCase().replace('up ', 'de ') : '')));
      }));
    };
    st.renderWorld = async () => {
      const w = await world();
      wBox.replaceChildren(...w.map(r => h('button', { class: r.nivel || 'ok', onclick: () => r.app && APPS[r.app] && openApp(r.app) },
        h('div', { class: 'k' }, r.titlu), h('div', { class: 'v' }, r.valoare), h('div', { class: 'd' }, r.detaliu || ''))));
      anim.stagger(wBox);
    };
    st.renderCont = () => {
      const g = CC.g;
      if (!g?.agent) {
        ctBox.className = '';
        ctBox.replaceChildren(h('div', { class: 'cc-note' }, 'Agentul gazdei nu rulează, așa că nu văd containerele. Pe server, o singură dată: bash /app/activeaza.sh — apoi aici apar Tărâm, Desktop și Mozaic cu butoane de pornire, oprire, repornire și jurnal.'));
        prBox.replaceChildren(); return;
      }
      const pct = s => parseFloat(String(s || '0').replace('%', '')) || 0;
      ctBox.className = 'cc-cts';
      ctBox.replaceChildren(...g.containers.map(c => {
        const s = g.stats?.[c.name];
        const card = h('div', { class: 'cc-ct' },
          h('div', { class: 'nm' }, h('span', { class: 'cc-dot ' + (c.state === 'running' ? 'on' : 'off') }), c.name),
          h('div', { class: 'info' }, `${c.image} · ${c.status}${c.ports ? ' · ' + c.ports.replace(/0\.0\.0\.0:|\[::\]:/g, '').split(',').slice(0, 2).join(',') : ''}`),
          s ? h('div', { class: 'bars' },
            h('span', {}, 'procesor'), h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, pct(s.cpu)) + '%' } })), h('span', {}, s.cpu),
            h('span', {}, 'memorie'), h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, pct(s.memPct)) + '%', background: '#a05bff' } })), h('span', {}, (s.mem || '').split(' /')[0]),
            h('span', {}, 'rețea'), h('span', { style: { gridColumn: 'span 2', color: 'var(--sub)' } }, s.net)) : null,
          c.managed ? h('div', { class: 'acts' },
            c.state === 'running' ? h('button', { onclick: () => hostCmd('restart', c.name, card).then(() => st.refresh()) }, '↻ repornește') : h('button', { onclick: () => hostCmd('start', c.name, card).then(() => st.refresh()) }, '▶ pornește'),
            c.state === 'running' && c.name !== 'mozaic' ? h('button', { onclick: () => hostCmd('stop', c.name, card).then(() => st.refresh()) }, '■ oprește') : null,
            h('button', { onclick: () => showLog(c.name) }, '≡ jurnal')) : h('div', { class: 'info' }, 'necontrolat din Mozaic'));
        return card;
      }));
      anim.stagger(ctBox);
      prBox.replaceChildren(h('div', { class: 'cc-pr' }, h('span', { class: 'hd' }, 'proces'), h('span', { class: 'hd' }, 'cpu %'), h('span', { class: 'hd' }, 'memorie'),
        ...(g.procs || []).flatMap(p => [h('span', {}, p.cmd), h('span', {}, p.cpu.toFixed(1)), h('span', {}, fmtB(p.rss))])));
    };
    st.renderActs = async () => {
      const A = [
        { icon: 'refresh', c: '#3a7d2c', t: 'repornește Tărâm', run: () => hostCmd('restart', 'taram') },
        { icon: 'refresh', c: '#0f6e8c', t: 'repornește Desktop', run: () => hostCmd('restart', 'desktop') },
        { icon: 'term', c: '#555', t: 'jurnal Tărâm', run: () => showLog('taram') },
        { icon: 'wifi', c: '#1ba1e2', t: 'test de viteză', run: () => { pv.go?.(3); setTimeout(speedTest, 400); } },
        { icon: 'lock', c: '#e51400', t: 'blochează ecranul', run: () => { goHome(); lockScreen(false); } },
        { icon: 'logout', c: '#a20025', t: 'deconectează alte dispozitive', run: async () => { if (await confirmBox('deconectezi celelalte dispozitive?', 'rămâi conectat doar aici')) { await api('/sessions/revoke', { json: { all: true } }); toast('gata'); st.renderAlerts(); } } },
        { icon: 'trash', c: '#825a2c', t: 'golește coșul', run: async () => { if (await confirmBox('golești coșul?', 'fișierele se șterg definitiv')) { await api('/trash/delete', { json: { all: true } }); toast('coș golit'); } } },
        { icon: 'download', c: '#0050ef', t: 'descarcă un link', run: async () => { const u = await ask('link de descărcat'); if (u) openApp('descarcari', { url: u }); } },
        { icon: 'cmd', c: '#6a00ff', t: 'bara de comenzi', run: openCmd },
        { icon: 'expand', c: '#647687', t: 'ecran complet', run: () => toggleFull() },
      ];
      actBox.replaceChildren(...A.map(a => h('button', { style: { '--c': a.c }, onclick: a.run }, h('span', { html: ic(a.icon, '') }), a.t)));
      anim.stagger(actBox);
      const t = await api('/tasks').catch(() => ({ items: [] }));
      taskBox.replaceChildren(...(t.items || []).map(x => h('button', { class: 'item', style: { width: '100%', textAlign: 'left' }, onclick: async () => { await api('/tasks/run', { json: { id: x.id } }); toast('rulează: ' + x.name); } },
        h('div', { class: 'tx' }, h('div', { class: 't1' }, '▶ ' + x.name), h('div', { class: 't2' }, x.last ? 'ultima rulare ' + ago(x.last) : 'nerulată')))));
      if (!t.items?.length) taskBox.replaceChildren(h('div', { class: 'cc-note' }, 'nicio automatizare încă — fă una în aplicația Automatizări.'));
    };
    // ---- rețea ----
    let spVal = 0, spTarget = 0;
    function drawSpeed() {
      const r = spCv.getBoundingClientRect(); if (!r.width) return;
      const dpr = devicePixelRatio || 1;
      if (spCv.width !== Math.round(r.width * dpr)) { spCv.width = Math.round(r.width * dpr); spCv.height = Math.round(r.height * dpr); }
      const c = spCv.getContext('2d'), W = spCv.width, H = spCv.height;
      spVal = lerp(spVal, spTarget, 0.08);
      c.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.62, R = Math.min(W * 0.4, H * 0.5), a0 = Math.PI, a1 = Math.PI * 2;
      const scale = v => Math.min(1, Math.log10(1 + v) / Math.log10(1001)); // 0..1000 Mb/s, logaritmic
      c.lineCap = 'round'; c.lineWidth = 14 * dpr; c.strokeStyle = 'rgba(128,128,128,.2)'; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
      const gr = c.createLinearGradient(cx - R, 0, cx + R, 0); gr.addColorStop(0, '#00c0ff'); gr.addColorStop(.6, accent()); gr.addColorStop(1, '#ff3b8d');
      c.strokeStyle = gr; c.shadowColor = accent(); c.shadowBlur = 16 * dpr; c.beginPath(); c.arc(cx, cy, R, a0, a0 + Math.PI * scale(spVal)); c.stroke(); c.shadowBlur = 0;
      c.fillStyle = 'rgba(160,160,160,.8)'; c.font = `${10 * dpr}px sans-serif`; c.textAlign = 'center';
      for (const v of [0, 10, 50, 100, 250, 500, 1000]) { const a = a0 + Math.PI * scale(v); c.fillText(v, cx + Math.cos(a) * (R + 18 * dpr), cy + Math.sin(a) * (R + 18 * dpr) + 4); }
      const a = a0 + Math.PI * scale(spVal);
      c.strokeStyle = '#fff'; c.lineWidth = 3 * dpr; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 6 * dpr, 0, 7); c.fill();
    }
    st.drawSpeed = drawSpeed;
    let speeding = false;
    async function speedTest() {
      if (speeding) return; speeding = true; spBtn.disabled = true;
      spU.textContent = 'măsor descărcarea… (~10 s)'; spV.textContent = '…';
      let fake = 0; const tick = setInterval(() => { fake = fake * 0.9 + (50 + Math.random() * 300) * 0.1; spTarget = fake; }, 200); // acul „caută” cât așteptăm
      try {
        const r = await api('/net/speed?mb=25');
        clearInterval(tick); spTarget = r.down;
        anim.count(spV, 0, r.down, 1200, v => v.toFixed(0) + ' Mb/s');
        spU.textContent = `↓ ${r.down.toFixed(0)} Mb/s · ↑ ${r.up ? r.up.toFixed(0) + ' Mb/s' : '—'} · latență ${r.latency.length ? Math.round(Math.min(...r.latency)) + ' ms' : '—'}`;
        sfx?.('notify');
      } catch (e) { clearInterval(tick); spTarget = 0; spV.textContent = '—'; spU.textContent = 'testul a eșuat: ' + (e.message || ''); }
      speeding = false; spBtn.disabled = false;
    }
    st.speedTest = speedTest;
    const kv = (k, v) => h('div', {}, h('span', { class: 'k' }, k + ': '), v);
    async function dnsCheck() {
      const hst = dnsIn.value.trim().replace(/^https?:\/\//, '').split('/')[0]; if (!hst) return anim.shake(dnsIn);
      dnsOut.replaceChildren(anim.dots());
      try {
        const r = await api('/net/dns?host=' + encodeURIComponent(hst));
        const rows = Object.entries(r.records).map(([k, v]) => kv(k, v.map(x => typeof x === 'object' ? (x.exchange ? `${x.exchange} (${x.priority})` : Array.isArray(x) ? x.join('') : JSON.stringify(x)) : x).join(', ')));
        if (r.reverse) rows.push(kv('PTR', r.reverse.join(', ')));
        dnsOut.replaceChildren(...(rows.length ? rows : [h('div', {}, 'nicio înregistrare')])); anim.stagger(dnsOut);
      } catch (e) { dnsOut.textContent = e.message; }
    }
    async function tcpCheck() {
      const [hst, port = '443'] = tcpIn.value.trim().replace(/^https?:\/\//, '').split('/')[0].split(':'); if (!hst) return anim.shake(tcpIn);
      tcpOut.replaceChildren(anim.dots());
      try {
        const r = await api(`/net/tcp?host=${encodeURIComponent(hst)}&port=${+port || 443}`);
        const ok = r.times.filter(x => x != null);
        tcpOut.replaceChildren(...r.times.map((t, i) => kv('#' + (i + 1), t == null ? 'fără răspuns' : t.toFixed(1) + ' ms')),
          h('div', { style: { marginTop: '6px' } }, ok.length ? `min ${Math.min(...ok).toFixed(1)} · medie ${(ok.reduce((a, b) => a + b, 0) / ok.length).toFixed(1)} ms` : 'portul nu răspunde'));
        anim.stagger(tcpOut);
      } catch (e) { tcpOut.textContent = e.message; }
    }
    async function httpCheck() {
      let u = httpIn.value.trim(); if (!u) return anim.shake(httpIn); if (!/^https?:\/\//.test(u)) u = 'https://' + u;
      httpOut.replaceChildren(anim.dots());
      try {
        const r = await api('/net/http?url=' + encodeURIComponent(u));
        if (!r.ok) { httpOut.replaceChildren(h('div', { style: { color: '#e51400' } }, 'eroare: ' + r.error)); return; }
        const tot = Math.max(r.total, 1);
        const step = (n, a, b, col) => [h('span', {}, n), h('div', { class: 'b' }, h('i', { style: { left: (a / tot * 100) + '%', width: Math.max(1, (b - a) / tot * 100) + '%', background: col } })), h('span', {}, Math.round(b - a) + ' ms')];
        const d = r.dns || 0, c = r.connect || d, t = r.tls || c, f = r.ttfb || t;
        httpOut.replaceChildren(
          h('div', { style: { fontSize: '22px', fontWeight: 300, color: r.status < 400 ? '#60e070' : '#e51400' } }, `${r.status} · ${r.total} ms`),
          kv('server', `${r.server || '—'} · ${r.ip}`), r.location ? kv('redirecționează', r.location) : null,
          r.cert ? kv('certificat', `${r.cert.issuer || ''} · expiră în ${r.cert.days} zile`) : null,
          h('div', { class: 'cc-wf' }, ...step('dns', 0, d, '#00c0ff'), ...step('conectare', d, c, '#60e070'), ...(r.tls ? step('tls', c, t, '#a05bff') : []), ...step('primul octet', t, f, '#f0a30a'), ...step('descărcare', f, r.total, '#ff3b8d')));
      } catch (e) { httpOut.textContent = e.message; }
    }
    st.loadIp = async () => {
      try { const r = await api('/net/ip'); ipBox.replaceChildren(h('div', { style: { fontSize: '22px', fontWeight: 300 } }, r.ip), kv('locație', [r.city, r.region, r.country].filter(Boolean).join(', ')), kv('rețea', r.org || '—')); }
      catch { ipBox.textContent = 'nu pot afla ip-ul public'; }
    };

    // ---- bucle ----
    st.refresh = async () => {
      await loadAll();
      st.renderAcum();
      const pg = pageIdx();
      if (pg === 2) st.renderCont();
      const cut = Date.now() - CC.range * 1000;
      for (const c of Object.values(ch)) c.data = CC.hist.filter(p => p.t >= cut);
      srcLbl.style.display = CC.hist.at(-1)?.src === 'container' ? '' : 'none';
      srcLbl.textContent = 'graficele arată doar containerul Mozaic până pornește agentul gazdei (activeaza.sh).';
    };
    st.frame = () => {
      if (!CC.visible) return;
      const pg = pageIdx();
      if (pg === 0) Object.values(G).forEach(g => g.draw());
      else if (pg === 1) Object.values(ch).forEach(c => c.draw());
      else if (pg === 3) drawSpeed();
      const d = new Date(); clk.textContent = hm(d) + ':' + pad(d.getSeconds());
      CC.raf = requestAnimationFrame(st.frame);
    };
    let lastPg = -1;
    st.pageWatch = setInterval(() => {
      if (!CC.visible) return;
      const pg = pageIdx();
      if (pg !== lastPg) {
        lastPg = pg;
        if (pg === 2) st.renderCont();
        if (pg === 3 && !st.ipDone) { st.ipDone = true; st.loadIp(); }
        if (pg === 4) st.renderActs();
        if (pg === 5) st.renderPaz();
        if (pg === 1) for (const c of Object.values(ch)) c.anim = 0;
      }
    }, 300);
  },
  async show(el, st, arg) {
    CC.visible = true;
    await st.refresh();
    st.renderAlerts(); st.renderWorld(); st.renderActs();
    clearInterval(st.t1); clearInterval(st.t2);
    st.t1 = setInterval(() => st.refresh(), 3000);
    st.t2 = setInterval(() => { st.renderAlerts(); st.renderWorld(); }, 60000);
    cancelAnimationFrame(CC.raf); CC.raf = requestAnimationFrame(st.frame);
    if (arg?.page != null) setTimeout(() => { st.pv.go?.(arg.page); if (arg.speed) setTimeout(() => st.speedTest(), 500); }, 350);
  },
  hide(el, st) { CC.visible = false; clearInterval(st.t1); clearInterval(st.t2); cancelAnimationFrame(CC.raf); },
  async live(L) {
    try { await loadAll(); } catch { return; }
    const g = CC.g; if (!g) return;
    const mu = Math.round((1 - g.mem.avail / g.mem.total) * 100);
    const du = g.disk ? Math.round((1 - g.disk.free / g.disk.total) * 100) : null;
    const down = (g.containers || []).filter(c => c.managed && c.state !== 'running');
    const lvl = down.length || g.cpu > 90 || mu > 92 ? 'alerta' : g.cpu > 75 || mu > 80 || (du || 0) > 88 ? 'atentie' : 'ok';
    const verdict = down.length ? down.map(c => c.name).join(', ') + ' oprit' : lvl === 'ok' ? 'totul merge bine' : lvl === 'atentie' ? 'e cam încărcat' : 'serverul e la limită';
    L.tile.style.setProperty('--tc', lvl === 'alerta' ? '#a8200f' : lvl === 'atentie' ? '#9a6a00' : '#1f1f1f');
    const bar = (lbl, v) => h('div', { style: { fontSize: '11px', opacity: .9 } }, h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', {}, lbl), h('span', {}, v + '%')), h('div', { class: 'cc-mb' }, h('i', { style: { width: v + '%' } })));
    const rf = h('button', { class: 'cc-wb', 'aria-label': 'reîmprospătează', onclick: async e => { e.stopPropagation(); vibrate(); toast('reîmprospătez…'); try { await APPS.centru.live(L); toast('gata'); } catch { toast('nu pot citi serverul'); } }, html: ic('refresh', '') });
    const sp = h('button', { class: 'cc-wb', onclick: async e => { e.stopPropagation(); vibrate(); const t = toast('măsor viteza internetului… (~10 s)', 30000); try { const r = await api('/net/speed?mb=10'); t.remove?.(); toast('internet: ↓ ' + r.down.toFixed(0) + ' Mb/s' + (r.up ? ' · ↑ ' + r.up.toFixed(0) : ''), 5000); } catch { t.remove?.(); toast('testul de viteză a eșuat'); } } }, 'viteză');
    L.hasBack = false;
    L.front.innerHTML = '';
    L.front.append(h('div', { style: { position: 'absolute', inset: 0, padding: '10px 10px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch', textAlign: 'left' } },
      h('div', { class: 'small' }, (g.agent ? 'server' : 'mozaic') + ' · ' + verdict),
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-end', justifyContent: L.size === 's' ? 'center' : 'flex-start' } },
        h('div', { style: { fontSize: L.size === 'w' ? '38px' : '32px', fontWeight: 200, lineHeight: 1 } }, Math.round(g.cpu) + '%'),
        L.size === 's' ? null : h('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' } }, bar('memorie', mu), du != null && L.size === 'w' ? bar('disc', du) : null)),
      L.size === 's' ? null : h('div', { style: { display: 'flex', gap: '6px' } }, rf, L.size === 'w' ? sp : null)));
    const b = L.tile?.querySelector?.('.badge'); if (b) b.textContent = down.length || '';
  },
});
// link „/#paznic” (din notificarea de dimineață) → Centrul de comandă, pagina paznic
const deepPaz = u => { if (!/#paznic\b/.test(String(u || ''))) return false; const go = () => window.ME ? openApp('centru', { page: 5 }) : setTimeout(go, 600); go(); return true; };
if (deepPaz(location.hash)) history.replaceState(null, '', location.pathname + location.search);
addEventListener('hashchange', () => { if (deepPaz(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.t === 'open') deepPaz(e.data.url); });
})();
