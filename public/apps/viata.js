'use strict';
// Viață — Buget, Obiceiuri, Jurnal. Date pe server (/Documents/Mozaic/*.json) + copie locală.
(() => {

// ---------- Iconițe ----------
Object.assign(P, {
  v_cart: '<path d="M3 4h3l2.5 11h10L21 7H7"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  v_car: '<path d="M4 16v-5l2-5h12l2 5v5M3 16h18M7 16v2M17 16v2"/><circle cx="7.5" cy="13" r=".8"/><circle cx="16.5" cy="13" r=".8"/>',
  v_house: '<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6"/>',
  v_bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  v_game: '<rect x="2" y="7" width="20" height="11"/><path d="M7 10v5M4.5 12.5h5M15 11h.01M18 14h.01"/>',
  v_heart: '<path d="M12 21C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 7-9 13z"/>',
  v_shirt: '<path d="M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
  v_gift: '<rect x="3" y="9" width="18" height="12"/><path d="M12 9v12M2 9h20V6H2zM12 6c-3 0-5-1-4-3s4 0 4 3zm0 0c3 0 5-1 4-3s-4 0-4 3z"/>',
  v_cup: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/>',
  v_book: '<path d="M4 4h7a2 2 0 0 1 1 .5A2 2 0 0 1 13 4h7v15h-7a2 2 0 0 0-1 .5 2 2 0 0 0-1-.5H4zM12 4.5v15"/>',
  v_plane: '<path d="M21 3L3 10l7 3 3 7z"/><path d="M10 13L21 3"/>',
  v_phone: '<rect x="7" y="2" width="10" height="20"/><path d="M11 19h2"/>',
  v_paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5 3-5 5 0 2 2 2 5 1 3 1 5 1 5-1 0-2-2-5-5-5z"/>',
  v_wallet: '<path d="M3 7h16v3M3 7v13h18V10H3zM3 7l12-3v3M16 15h2"/>',
  v_brief: '<rect x="3" y="7" width="18" height="13"/><path d="M9 7V4h6v3M3 13h18"/>',
  v_dots: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
  v_drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  v_run: '<circle cx="14" cy="4" r="2"/><path d="M8 21l3-6-3-3 3-4 3 3h4M11 15l4 2v4"/>',
  v_moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',
  v_sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  v_leaf: '<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15zM5 19l8-8"/>',
  v_dumb: '<path d="M2 12h20M5 7v10M8 5v14M16 5v14M19 7v10"/>',
  v_pill: '<rect x="2" y="9" width="20" height="7" transform="rotate(-35 12 12)"/><path d="M9.5 8.5l6 6"/>',
  v_pen: '<path d="M4 20l1-5L17 3l4 4L9 19zM14 6l4 4"/>',
  v_flame: '<path d="M12 22c-4 0-7-3-7-7 0-3 2-5 3-8 1 2 2 3 3 3 0-3 1-6 3-8 1 4 5 6 5 12 0 4-3 8-7 8z"/>',
  v_chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  v_cal: '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  v_list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  v_smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 10h.01M15.5 10h.01M8 15c1 1.5 2.5 2.2 4 2.2s3-.7 4-2.2"/>',
  v_tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  v_tool: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9z"/>',
  v_music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  v_water: '<path d="M3 15c3-3 6 3 9 0s6 3 9 0M3 9c3-3 6 3 9 0s6 3 9 0"/>',
});

// ---------- Utilitare ----------
const enc = encodeURIComponent;
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const DAYS = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const DS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const money = v => (Math.round(v * 100) / 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 });
const mon0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const dayLong = s => { const d = pd(s); return DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
const COLORS = ['#e51400', '#f0500a', '#e3a21a', '#a4c400', '#00a300', '#00aba9', '#1ba1e2', '#2d89ef', '#6a00ff', '#aa00ff', '#d80073', '#825a2c'];
const rndColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ba1e2';

// ---------- Stocare: server + copie locală, scriere cu întârziere ----------
function mkStore(name, def) {
  const lk = 'viata_' + name, path = '/Documents/Mozaic/' + name + '.json';
  let local = null;
  try { local = JSON.parse(localStorage.getItem(lk)); } catch {}
  const S = { data: local || def(), dirty: false, busy: false, timer: 0, subs: [], loading: false };
  const keep = () => { try { localStorage.setItem(lk, JSON.stringify(S.data)); } catch {} };
  S.save = () => {
    S.data._t = Date.now(); keep(); S.dirty = true;
    clearTimeout(S.timer); S.timer = setTimeout(S.flush, 900);
  };
  S.flush = async () => {
    clearTimeout(S.timer); S.timer = 0;
    if (S.busy || !S.dirty) return;
    S.busy = true; S.dirty = false;
    let ok = true;
    try { await api('/file?path=' + enc(path), { method: 'PUT', body: JSON.stringify(S.data) }); } catch { ok = false; S.dirty = true; }
    S.busy = false;
    if (S.dirty && !S.timer) S.timer = setTimeout(S.flush, ok ? 150 : 6000);
  };
  S.load = async () => {
    if (S.loading) return; S.loading = true;
    try {
      const r = await fetch(fileUrl(path) + '&_=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (S.dirty || S.busy) { /* modificări nesalvate: ale noastre câștigă */ }
        else if ((j._t || 0) > (S.data._t || 0)) { S.data = j; keep(); S.subs.forEach(f => f()); }
        else if ((S.data._t || 0) > (j._t || 0)) { S.dirty = true; S.flush(); }
      } else if (S.data._t) { S.dirty = true; S.flush(); }
    } catch { /* offline: rămâne copia locală */ }
    S.loading = false;
  };
  addEventListener('pagehide', () => { if (S.dirty) S.flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.dirty) S.flush(); });
  return S;
}
function defCats() {
  return [
    { id: 'c1', t: 'c', n: 'Mâncare', i: 'v_cart', c: '#00a300', b: 0 },
    { id: 'c2', t: 'c', n: 'Transport', i: 'v_car', c: '#1ba1e2', b: 0 },
    { id: 'c3', t: 'c', n: 'Casă', i: 'v_house', c: '#e3a21a', b: 0 },
    { id: 'c4', t: 'c', n: 'Facturi', i: 'v_bolt', c: '#f0500a', b: 0 },
    { id: 'c5', t: 'c', n: 'Distracție', i: 'v_game', c: '#aa00ff', b: 0 },
    { id: 'c6', t: 'c', n: 'Sănătate', i: 'v_heart', c: '#e51400', b: 0 },
    { id: 'c7', t: 'c', n: 'Haine', i: 'v_shirt', c: '#d80073', b: 0 },
    { id: 'c8', t: 'c', n: 'Altele', i: 'v_dots', c: '#8a8a8a', b: 0 },
    { id: 'v1', t: 'v', n: 'Salariu', i: 'v_brief', c: '#00aba9', b: 0 },
    { id: 'v2', t: 'v', n: 'Cadou', i: 'v_gift', c: '#a4c400', b: 0 },
    { id: 'v3', t: 'v', n: 'Alte venituri', i: 'v_wallet', c: '#2d89ef', b: 0 },
  ];
}
const BG = mkStore('buget', () => ({ cats: defCats(), tx: [], rec: [] }));
const HB = mkStore('obiceiuri', () => ({ hs: [] }));
const JR = mkStore('jurnal', () => ({ e: {} }));
window.viataStores = { BG, HB, JR };

// ---------- Desen: canvas ----------
const tween = (ms, fn) => {
  const t0 = performance.now(); let id = 0, dead = false;
  const st = n => {
    if (dead) return;
    const p = Math.min(1, (n - t0) / ms); fn(1 - Math.pow(1 - p, 3));
    if (p < 1) id = requestAnimationFrame(st);
  };
  id = requestAnimationFrame(st);
  return () => { dead = true; cancelAnimationFrame(id); };
};
function mkCanvas(hpx) {
  const c = h('canvas', {});
  c.style.width = '100%'; c.style.height = hpx + 'px'; c.style.display = 'block';
  return c;
}
function prep(c) {
  const w = c.clientWidth || c.parentNode?.clientWidth || 320, hh = parseFloat(c.style.height) || 160, d = Math.min(2, devicePixelRatio || 1);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(hh * d)) { c.width = Math.round(w * d); c.height = Math.round(hh * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, hh);
  return { x, w, h: hh };
}
function play(c, ms, fn) { c._stop && c._stop(); c._stop = tween(ms, p => { const o = prep(c); fn(o.x, o.w, o.h, p); }); }

function confetti(srcEl, color) {
  const r = srcEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const cols = [color, '#fff', '#e3a21a', '#1ba1e2', '#d80073', '#a4c400'];
  for (let i = 0; i < 16; i++) {
    const s = 5 + Math.random() * 5, p = h('i', { class: 'vt-conf', style: { left: cx - s / 2 + 'px', top: cy - s / 2 + 'px', width: s + 'px', height: s * (Math.random() > .5 ? 1 : .5) + 'px', background: cols[i % cols.length] } });
    document.body.append(p);
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
    const an = p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 20}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d + 30}px) rotate(720deg)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
    an.onfinish = () => p.remove();
  }
}

document.head.append(h('style', {}, `
.vt-conf{position:fixed;z-index:200;pointer-events:none}
.vt-card{background:var(--panel);padding:14px 16px;margin-bottom:12px}
.vt-card h4{margin:0 0 10px;font-weight:300;font-size:15px;color:var(--sub);text-transform:lowercase;letter-spacing:.5px}
.vt-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.vt-nav b{font-size:20px;font-weight:300}
.vt-nav button{width:48px;height:44px;background:none;border:0;color:var(--fg);font-size:26px;font-weight:200}
.vt-hero{padding:6px 0 12px}
.vt-hero .big{font-size:56px;font-weight:200;line-height:1;letter-spacing:-1px}
.vt-hero .big small{font-size:20px;color:var(--sub);margin-left:6px}
.vt-hero .lab{color:var(--sub);font-size:14px;margin-bottom:4px}
.vt-bar{height:8px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:10px}
.vt-bar i{display:block;height:100%;width:100%;transform-origin:0 50%;transform:scaleX(0);transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.vt-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px}
.vt-chip{flex:none;min-height:40px;padding:0 14px;background:var(--panel);border:0;color:var(--fg);font-size:15px;display:flex;align-items:center;gap:6px;transition:background .2s,transform .15s}
.vt-chip.on{background:var(--accent);color:#fff}
.vt-ringbox{position:relative}
.vt-ringc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
.vt-ringc b{font-size:30px;font-weight:200}.vt-ringc span{font-size:12px;color:var(--sub)}
.vt-leg{display:flex;align-items:center;gap:10px;min-height:34px;font-size:15px}
.vt-leg i{width:12px;height:12px;flex:none}
.vt-leg span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-leg em{font-style:normal;color:var(--sub);font-size:14px}
.vt-sq{width:42px;height:42px;flex:none;display:grid;place-items:center;color:#fff}
.vt-sq svg{width:22px;height:22px}
.vt-brow{display:flex;align-items:center;gap:12px;padding:8px 0}
.vt-brow .m{flex:1;min-width:0}
.vt-brow .r{display:flex;justify-content:space-between;font-size:15px;margin-bottom:5px;gap:8px}
.vt-brow .r em{font-style:normal;color:var(--sub);font-size:13px;white-space:nowrap}
.vt-day{padding:14px 0 4px;display:flex;justify-content:space-between;font-size:14px;color:var(--sub)}
.vt-tx{display:flex;align-items:center;gap:12px;min-height:56px;padding:6px 0}
.vt-tx .m{flex:1;min-width:0}.vt-tx .m div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-tx .m small{color:var(--sub);font-size:13px}
.vt-tx .a{font-size:19px;font-weight:300;white-space:nowrap}
.vt-pos{color:#7fd35a}
.vt-lay{background:var(--bg);overflow-y:auto}
.vt-seg{display:flex;margin:0 20px 6px}
.vt-seg button{flex:1;min-height:44px;border:0;background:var(--panel);color:var(--sub);font-size:16px;transition:background .25s,color .25s}
.vt-seg button.on{background:var(--accent);color:#fff}
.vt-amt{padding:6px 20px;font-size:62px;font-weight:200;text-align:right;line-height:1.1;white-space:nowrap;overflow:hidden}
.vt-amt small{font-size:22px;color:var(--sub);margin-left:6px}
.vt-cats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:4px 20px;overflow-y:auto;flex:1;min-height:140px;align-content:start}
.vt-cat{border:0;background:var(--panel);color:var(--fg);min-height:68px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:12px;padding:4px;transition:transform .15s,background .2s;position:relative}
.vt-cat .vt-sq{width:34px;height:34px}.vt-cat .vt-sq svg{width:19px;height:19px}
.vt-cat.on{transform:scale(1.05);outline:2px solid #fff;z-index:1}
.vt-cat span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-row2{display:flex;gap:8px;padding:6px 20px;align-items:center}
.vt-row2 .field{flex:1;min-width:0}
.vt-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:6px 20px}
.vt-pad button{min-height:46px;border:0;background:var(--panel);color:var(--fg);font-size:26px;font-weight:300;transition:transform .1s,background .15s;display:grid;place-items:center}
.vt-pad button:active{transform:scale(.94);background:var(--accent)}
.vt-pad svg{width:26px;height:26px}
.vt-save{margin:4px 20px 12px;min-height:52px;font-size:18px}
.vt-pick{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:8px 0}
.vt-pick button{min-height:44px;border:0;background:var(--panel);color:var(--fg);display:grid;place-items:center}
.vt-pick button.on{outline:2px solid #fff}
.vt-pick svg{width:22px;height:22px}
.vt-ed{padding:16px;max-height:86vh;overflow-y:auto}
.vt-ed h3{margin:0 0 10px;font-weight:300;font-size:24px}
.vt-ed label{display:block;color:var(--sub);font-size:13px;margin:12px 0 4px}
.vt-ed .vt-act{display:flex;gap:8px;margin-top:16px}.vt-ed .vt-act .btn{flex:1;min-height:46px}
.vt-day-ring{display:flex;align-items:center;gap:18px;padding:6px 0 14px}
.vt-day-ring .t{font-size:22px;font-weight:300;line-height:1.2}.vt-day-ring .t small{display:block;font-size:14px;color:var(--sub);margin-top:4px}
.vt-hab{display:flex;align-items:center;gap:14px;background:var(--panel);padding:10px 8px 10px 12px;margin-bottom:8px;min-height:72px;position:relative}
.vt-hab .m{flex:1;min-width:0}.vt-hab .m b{display:block;font-weight:300;font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-hab .m small{color:var(--sub);font-size:13px;display:flex;align-items:center;gap:5px}
.vt-hab .m small svg{width:14px;height:14px}
.vt-hab .dots7{display:flex;gap:3px;margin-top:5px}.vt-hab .dots7 i{width:9px;height:9px;background:rgba(255,255,255,.14)}
.vt-hab .more{width:44px;height:48px;background:none;border:0;color:var(--sub);flex:none}
.vt-hab .more svg{width:20px;height:20px}
.vt-rg{position:relative;width:58px;height:58px;flex:none;border:0;background:none;padding:0;color:var(--fg)}
.vt-rg svg.r{width:58px;height:58px;transform:rotate(-90deg)}
.vt-rg circle{fill:none;stroke-width:5}
.vt-rg circle.v{transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)}
.vt-rg .ci{position:absolute;inset:0;display:grid;place-items:center}
.vt-rg .ci svg{width:24px;height:24px}
.vt-hab.done .m b{opacity:.7}
.vt-heat{overflow-x:auto;padding-bottom:6px}
.vt-stat{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}
.vt-stat div{background:rgba(255,255,255,.06);padding:8px 6px;text-align:center}
.vt-stat b{display:block;font-size:24px;font-weight:200}.vt-stat span{font-size:11px;color:var(--sub)}
.vt-face{width:100%;height:100%}
.vt-moods{display:flex;gap:6px;justify-content:space-between;margin:6px 0 14px}
.vt-mood{flex:1;aspect-ratio:1;max-width:68px;min-height:54px;border:0;background:var(--panel);padding:8px;color:var(--sub);transition:transform .25s cubic-bezier(.2,1.6,.4,1),background .25s,color .25s}
.vt-mood.on{transform:scale(1.14);color:#111;z-index:1}
.vt-q{padding:14px 16px;margin-bottom:12px;background:var(--panel);border-left:4px solid var(--accent);font-size:18px;font-weight:300;line-height:1.35}
.vt-q small{display:flex;justify-content:space-between;align-items:center;color:var(--sub);font-size:12px;margin-bottom:6px}
.vt-q button{background:none;border:0;color:var(--accent);font-size:13px;min-height:36px;padding:0 4px}
.vt-ta{min-height:180px;resize:none;line-height:1.5;font-size:17px}
.vt-w{display:inline-flex;gap:6px;align-items:center;color:var(--sub);font-size:14px}
.vt-ph{position:relative;margin-top:10px}
.vt-ph img{width:100%;max-height:300px;object-fit:cover;display:block}
.vt-ph button{position:absolute;right:6px;top:6px;width:44px;height:44px;background:rgba(0,0,0,.55);border:0;color:#fff;display:grid;place-items:center}
.vt-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.vt-cal .h{text-align:center;font-size:12px;color:var(--sub);padding:4px 0}
.vt-cal button{aspect-ratio:1;border:0;background:rgba(255,255,255,.07);color:var(--fg);font-size:14px;padding:0;position:relative;transition:transform .15s}
.vt-cal button.e{color:#111;font-weight:400}
.vt-cal button.t{outline:2px solid var(--accent)}
.vt-cal button.f{opacity:.3}
.vt-cal button.z{background:none;pointer-events:none}
.vt-cal button:active{transform:scale(.9)}
.vt-dist{display:flex;height:10px;margin-top:8px;overflow:hidden}.vt-dist i{display:block;transition:flex .6s}
.vt-ago{background:var(--panel);padding:14px 16px;margin-bottom:12px;display:flex;gap:12px;align-items:flex-start}
.vt-ago .fc{width:46px;height:46px;flex:none;padding:6px}
.vt-ago p{margin:2px 0 0;font-size:15px;line-height:1.4;color:var(--fg);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.vt-ago small{color:var(--sub)}
.vt-res{display:flex;gap:12px;align-items:center;padding:10px 0;min-height:60px;border-bottom:1px solid rgba(255,255,255,.07)}
.vt-res .fc{width:44px;height:44px;flex:none;padding:6px}
.vt-res .m{flex:1;min-width:0}.vt-res .m b{font-weight:300;font-size:15px;display:block}.vt-res .m span{font-size:14px;color:var(--sub);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tile .vt-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s,background .2s;position:relative}
.tile .vt-wb:active{transform:scale(.88)}.tile .vt-wb svg{width:20px;height:20px}.tile .vt-wb.on{background:#fff}
.tile .vt-wb.on svg{color:var(--accent)}
.tile .vt-wc{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;color:#fff;font-size:10px}
.tile .vt-wc span{max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.9}
.tile .vt-wcw{width:38px;height:38px}.tile .vt-wcw .vt-face{width:100%;height:100%}
.vt-rec{display:flex;align-items:center;gap:12px;min-height:56px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.07)}
.vt-rec .m{flex:1;min-width:0}.vt-rec .m div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vt-rec .m small{color:var(--sub);font-size:13px}
.vt-fc{font-size:13px;color:var(--sub);margin-top:8px}
.vt-t{position:absolute;inset:0;padding:12px 12px 10px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
.vt-t .big{font-size:36px;font-weight:200;line-height:1}
.vt-t .sm{font-size:13px;opacity:.85}
.vt-t .bar{margin-top:6px;height:5px;background:rgba(255,255,255,.3)}.vt-t .bar i{display:block;height:100%;background:#fff}
.vt-t .face{width:44px;height:44px;margin-bottom:4px}
.vt-t svg.tr{width:78px;height:78px;transform:rotate(-90deg);margin-bottom:6px}
.vt-t svg.tr circle{fill:none;stroke-width:6}
`));

// ---------- Fețe (stări) ----------
const MOODS = [
  { n: 'groaznic', c: '#e5484d', m: 'M12 29 Q20 21 28 29' },
  { n: 'prost', c: '#f0883a', m: 'M12 28 Q20 24 28 28' },
  { n: 'așa și așa', c: '#e3c21a', m: 'M12 27 L28 27' },
  { n: 'bine', c: '#8ad04a', m: 'M12 25 Q20 31 28 25' },
  { n: 'minunat', c: '#27b5c9', m: 'M11 24 Q20 36 29 24 Z' },
];
const face = (k, stroke) => { const s = stroke || 'currentColor'; return `<svg class="vt-face" viewBox="0 0 40 40" fill="none" stroke="${s}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="17"/><circle cx="14" cy="16" r="1.4" fill="${s}"/><circle cx="26" cy="16" r="1.4" fill="${s}"/><path d="${MOODS[k - 1].m}"${k === 5 ? ' fill="' + s + '" fill-opacity=".25"' : ''}/></svg>`; };
const goPage = (st, i) => st.pv.querySelector('.pv-pages').go(i);

// =====================================================================
// 1. BUGET
// =====================================================================
const bgCat = id => BG.data.cats.find(c => c.id === id) || { id: 'x', t: 'c', n: 'Altele', i: 'v_dots', c: '#8a8a8a', b: 0 };
const bgMonthTx = (y, m) => BG.data.tx.filter(t => t.d.startsWith(y + '-' + pad(m + 1)));
const sumC = a => a.filter(t => t.t === 'c').reduce((s, t) => s + t.a, 0);
const sumV = a => a.filter(t => t.t === 'v').reduce((s, t) => s + t.a, 0);
const bgBudget = () => BG.data.cats.filter(c => c.t === 'c').reduce((s, c) => s + (c.b || 0), 0);
const sqIcon = c => h('div', { class: 'vt-sq', style: { background: c.c }, html: ic(c.i, '') });

function bgOverview() {
  const n = new Date(), tx = bgMonthTx(n.getFullYear(), n.getMonth());
  const sp = sumC(tx), inc = sumV(tx), bud = bgBudget();
  return { sp, inc, bud, rem: bud > 0 ? bud - sp : inc - sp, tx, todaySp: sumC(tx.filter(t => t.d === today())) };
}

// tranzacții recurente (chirie, abonamente): se adaugă singure în ziua lor
function bgApplyRec() {
  const rec = BG.data.rec || []; if (!rec.length) return;
  const n = new Date(), tk = today(); let ch = false;
  for (const r of rec) {
    let [y, m] = (r.last || r.since || tk.slice(0, 7)).split('-').map(Number);
    if (!r.last) { m--; if (m < 1) { m = 12; y--; } }
    for (let i = 0; i < 36; i++) {
      m++; if (m > 12) { m = 1; y++; }
      if (y > n.getFullYear() || (y === n.getFullYear() && m > n.getMonth() + 1)) break;
      const dim = new Date(y, m, 0).getDate(), d = y + '-' + pad(m) + '-' + pad(Math.min(r.day, dim));
      if (d > tk) break;
      if (!BG.data.tx.some(t => t.rid === r.id && t.d === d)) { BG.data.tx.push({ id: uid(), t: r.t, a: r.a, cat: r.cat, d, n: r.n || '', ts: Date.now(), rid: r.id }); ch = true; }
      r.last = y + '-' + pad(m); ch = true;
    }
  }
  if (ch) BG.save();
}
// alertă când o categorie trece de 90% / 100% din buget
function bgCheck(catId, added) {
  const c = bgCat(catId); if (!c.b || c.t !== 'c') return;
  const n = new Date(), spent = sumC(bgMonthTx(n.getFullYear(), n.getMonth()).filter(t => t.cat === catId)), before = spent - added;
  if (before < c.b && spent >= c.b) notify('Buget depășit: ' + c.n, 'Ai cheltuit ' + money(spent) + ' din ' + money(c.b) + ' lei luna asta.');
  else if (before < c.b * .9 && spent >= c.b * .9) notify('Buget aproape epuizat: ' + c.n, 'Ai cheltuit ' + money(spent) + ' din ' + money(c.b) + ' lei (90%).');
}
// adăugare rapidă din placă: „25 cafea” sau doar „25” (categoria se ghicește din text)
async function bgQuick(cat0, onDone) {
  const c0 = cat0 && bgCat(cat0);
  const v = await ask(c0 ? 'Cât ai cheltuit la „' + c0.n + '”? (sumă, opțional notă)' : 'Cheltuială nouă (ex: 25 cafea)', '');
  if (!v) return;
  const m = v.replace(',', '.').match(/(\d+(?:\.\d+)?)/);
  if (!m || !parseFloat(m[1])) return toast('Scrie o sumă, de ex. 25 cafea.');
  const a = parseFloat(m[1]), note = v.replace(m[1].replace('.', ',') , '').replace(m[1], '').trim();
  const fold = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let cat = cat0;
  if (!cat) { const w = fold(v); cat = (BG.data.cats.find(c => c.t === 'c' && w.includes(fold(c.n))) || {}).id; }
  if (!cat) { const last = [...BG.data.tx].reverse().find(t => t.t === 'c'); cat = last ? last.cat : BG.data.cats.find(c => c.t === 'c').id; }
  BG.data.tx.push({ id: uid(), t: 'c', a, cat, d: today(), n: note, ts: Date.now() });
  BG.save(); bgCheck(cat, a); sfx('notify');
  toast('cheltuit ' + money(a) + ' lei · ' + bgCat(cat).n);
  bgRefresh(); onDone && onDone();
}
function bgRec() {
  BG.data.rec = BG.data.rec || [];
  layer((el, close) => {
    const body = h('div', { class: 'app-body' });
    const edit = r0 => dialog((box, cl) => {
      const r = r0 || { id: uid(), t: 'c', a: 0, cat: (BG.data.cats.find(c => c.t === 'c') || {}).id, n: '', day: new Date().getDate(), since: today().slice(0, 7) };
      const a = h('input', { class: 'field', type: 'number', inputmode: 'decimal', value: r.a || '', placeholder: 'sumă (lei)' });
      const n = h('input', { class: 'field', value: r.n || '', placeholder: 'ce este (chirie, abonament…)', maxlength: 40 });
      const dd = h('input', { class: 'field', type: 'number', inputmode: 'numeric', value: r.day, min: 1, max: 31 });
      const cp = h('div', { class: 'vt-chips', style: { flexWrap: 'wrap' } });
      const dc = () => cp.replaceChildren(...BG.data.cats.filter(c => c.t === r.t).map(c => h('button', { class: 'vt-chip' + (r.cat === c.id ? ' on' : ''), onclick: () => { r.cat = c.id; dc(); } }, c.n)));
      const tp = h('div', { class: 'vt-chips' }, [['c', 'cheltuială'], ['v', 'venit']].map(([k, l]) => h('button', { class: 'vt-chip' + (r.t === k ? ' on' : ''), onclick: () => { r.t = k; r.cat = (BG.data.cats.find(c => c.t === k) || {}).id; [...tp.children].forEach((b, i) => b.classList.toggle('on', ['c', 'v'][i] === k)); dc(); } }, l)));
      dc();
      box.append(h('div', { class: 'vt-ed' }, h('h3', {}, r0 ? 'recurentă' : 'recurentă nouă'), tp, h('label', {}, 'sumă'), a, h('label', {}, 'notă'), n, h('label', {}, 'în ziua (din lună)'), dd, h('label', {}, 'categorie'), cp,
        h('div', { class: 'vt-act' },
          r0 ? h('button', { class: 'btn', onclick: () => { BG.data.rec = BG.data.rec.filter(x => x.id !== r.id); BG.save(); cl(true); } }, 'șterge') : null,
          h('button', { class: 'btn acc', onclick: () => {
            const v = parseFloat(a.value); if (!v || v <= 0) return anim.shake(a);
            Object.assign(r, { a: v, n: n.value.trim(), day: Math.max(1, Math.min(31, parseInt(dd.value) || 1)) });
            if (!r0) BG.data.rec.push(r);
            BG.save(); cl(true);
          } }, 'gata'))));
    });
    const draw = () => {
      body.replaceChildren();
      const rec = BG.data.rec || [];
      if (!rec.length) body.append(emptyState({ icon: 'refresh', title: 'nimic recurent', text: 'Chiria, abonamentele sau salariul se adaugă singure în ziua lor, în fiecare lună.', color: '#00a300', action: { label: 'recurentă nouă', run: async () => { if (await edit(null)) { bgApplyRec(); draw(); bgRefresh(); } } } }));
      for (const r of rec) { const c = bgCat(r.cat); body.append(h('div', { class: 'vt-rec', onclick: async () => { if (await edit(r)) { draw(); bgRefresh(); } } }, sqIcon(c), h('div', { class: 'm' }, h('div', {}, r.n || c.n), h('small', {}, 'în ziua ' + r.day + ' · ' + c.n)), h('div', { class: 'a ' + (r.t === 'v' ? 'vt-pos' : '') }, (r.t === 'v' ? '+' : '−') + money(r.a)))); }
      if (rec.length) body.append(h('button', { class: 'btn', style: { marginTop: '12px', minHeight: '46px' }, onclick: async () => { if (await edit(null)) { bgApplyRec(); draw(); bgRefresh(); } } }, '+ recurentă nouă'));
      anim.stagger(body);
    };
    el.append(h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'BUGET'), h('div', { class: 'app-title' }, 'recurente')), body, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    draw();
  }, 'vt-lay');
}

let bgUI = null;
const bgRefresh = () => { if (bgUI) bgUI.render(); };

function bgAdd(ex) {
  layer((el, close) => {
    let type = ex ? ex.t : 'c', s = ex ? String(ex.a).replace('.', ',') : '', cat = ex ? ex.cat : null, date = ex ? ex.d : today();
    const amt = h('div', { class: 'vt-amt' });
    const grid = h('div', { class: 'vt-cats' });
    const seg = h('div', { class: 'vt-seg' });
    const note = h('input', { class: 'field', placeholder: 'notă (opțional)', value: ex ? ex.n || '' : '', maxlength: 60 });
    const chips = h('div', { style: { display: 'flex', gap: '6px' } });
    const dateIn = h('input', { type: 'date', value: date, style: { position: 'absolute', opacity: 0, pointerEvents: 'none', width: '1px', height: '1px' }, onchange: () => { if (dateIn.value) { date = dateIn.value; drawChips(); } } });
    const lastCat = {}; for (const t of BG.data.tx.slice(-30)) lastCat[t.t] = t.cat;
    const drawAmt = () => { amt.replaceChildren(s || '0', h('small', {}, 'lei')); amt.style.opacity = s ? 1 : .5; };
    const drawCats = () => {
      if (!cat || !BG.data.cats.find(c => c.id === cat && c.t === type)) cat = (BG.data.cats.find(c => c.id === lastCat[type] && c.t === type) || BG.data.cats.find(c => c.t === type) || {}).id;
      grid.replaceChildren(...BG.data.cats.filter(c => c.t === type).map(c => h('button', { class: 'vt-cat' + (cat === c.id ? ' on' : ''), onclick: () => { cat = c.id; drawCats(); } }, sqIcon(c), h('span', {}, c.n))));
    };
    const drawSeg = () => seg.replaceChildren(...[['c', 'cheltuială'], ['v', 'venit']].map(([k, l]) => h('button', { class: type === k ? 'on' : '', onclick: () => { type = k; cat = null; drawSeg(); drawCats(); } }, l)));
    const drawChips = () => {
      const t0 = today(), y0 = ymd(addDays(new Date(), -1));
      chips.replaceChildren(...[[t0, 'azi'], [y0, 'ieri']].map(([d, l]) => h('button', { class: 'vt-chip' + (date === d ? ' on' : ''), onclick: () => { date = d; drawChips(); } }, l)),
        h('button', { class: 'vt-chip' + (date !== t0 && date !== y0 ? ' on' : ''), onclick: () => { try { dateIn.showPicker(); } catch { dateIn.click(); } } }, date !== t0 && date !== y0 ? date.split('-').reverse().join('.') : 'altă zi'), dateIn);
    };
    const key = k => {
      if (k === '<') s = s.slice(0, -1);
      else if (k === ',') { if (!s.includes(',')) s = (s || '0') + ','; }
      else { const [i, d] = s.split(','); if (d !== undefined ? d.length < 2 : i.length < 8) s += k; }
      if (/^0\d/.test(s)) s = s.replace(/^0+/, '') || '0';
      drawAmt();
    };
    const keys = h('div', { class: 'vt-pad' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '<'].map(k => h('button', { 'aria-label': k === '<' ? 'șterge' : k, onclick: () => key(k), html: k === '<' ? ic('back', '') : null }, k === '<' ? null : k)));
    const save = () => {
      const a = parseFloat(s.replace(',', '.'));
      if (!a || a <= 0 || !cat) { anim.shake(amt); return; }
      if (ex) Object.assign(ex, { t: type, a, cat, d: date, n: note.value.trim() });
      else BG.data.tx.push({ id: uid(), t: type, a, cat, d: date, n: note.value.trim(), ts: Date.now() });
      BG.save(); sfx('notify'); if (type === 'c' && !ex) bgCheck(cat, a);
      toast((type === 'c' ? 'cheltuit ' : 'încasat ') + money(a) + ' lei · ' + bgCat(cat).n);
      close(); bgRefresh();
    };
    el.append(h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'BUGET'), h('div', { class: 'app-title' }, ex ? 'modifică' : 'adaugă')),
      seg, amt, grid, h('div', { class: 'vt-row2' }, note), h('div', { class: 'vt-row2' }, chips), keys,
      h('button', { class: 'btn acc vt-save', onclick: save }, 'salvează'));
    drawSeg(); drawAmt(); drawCats(); drawChips();
  }, 'vt-lay');
}

function bgCatEdit(c0, type) {
  const c = c0 || { id: uid(), t: type || 'c', n: '', i: 'v_tag', c: rndColor(), b: 0 };
  const icons = ['v_cart', 'v_car', 'v_house', 'v_bolt', 'v_game', 'v_heart', 'v_shirt', 'v_gift', 'v_cup', 'v_book', 'v_plane', 'v_phone', 'v_paw', 'v_wallet', 'v_brief', 'v_music', 'v_tool', 'v_pill', 'v_drop', 'v_tag', 'v_dots', 'v_leaf'];
  return dialog((box, close) => {
    const name = h('input', { class: 'field', value: c.n, placeholder: 'numele categoriei', maxlength: 24 });
    const bud = h('input', { class: 'field', type: 'number', inputmode: 'decimal', value: c.b || '', placeholder: 'buget lunar (lei)' });
    const ip = h('div', { class: 'vt-pick' }), cp = h('div', { class: 'vt-pick' });
    const draw = () => {
      ip.replaceChildren(...icons.map(i => h('button', { class: c.i === i ? 'on' : '', 'aria-label': i, html: ic(i, ''), onclick: () => { c.i = i; draw(); } })));
      cp.replaceChildren(...COLORS.map(k => h('button', { class: c.c === k ? 'on' : '', style: { background: k }, 'aria-label': k, onclick: () => { c.c = k; draw(); } })));
    };
    draw();
    box.append(h('div', { class: 'vt-ed' }, h('h3', {}, c0 ? 'categorie' : 'categorie nouă'), name,
      c.t === 'c' ? [h('label', {}, 'buget lunar (lei)'), bud] : null, h('label', {}, 'iconiță'), ip, h('label', {}, 'culoare'), cp,
      h('div', { class: 'vt-act' },
        c0 ? h('button', { class: 'btn', onclick: async () => { if (await confirmBox('Ștergi categoria?', 'Cheltuielile ei rămân, la „Altele”.', 'șterge')) { BG.data.cats = BG.data.cats.filter(x => x.id !== c.id); BG.save(); close(true); } } }, 'șterge') : null,
        h('button', { class: 'btn acc', onclick: () => {
          if (!name.value.trim()) { anim.shake(name); return; }
          c.n = name.value.trim(); c.b = Math.max(0, parseFloat(bud.value) || 0);
          if (!c0) BG.data.cats.push(c);
          BG.save(); close(true);
        } }, 'gata'))));
  });
}

function bgCats() {
  layer((el, close) => {
    const body = h('div', { class: 'app-body' });
    const draw = () => {
      body.replaceChildren();
      for (const [t, lab] of [['c', 'cheltuieli'], ['v', 'venituri']]) {
        body.append(h('h4', { style: { margin: '14px 0 4px', color: 'var(--sub)', fontWeight: 300 } }, lab));
        for (const c of BG.data.cats.filter(x => x.t === t)) {
          body.append(h('div', { class: 'item', onclick: async () => { if (await bgCatEdit(c)) { draw(); bgRefresh(); } } }, h('div', { class: 'sq', style: { background: c.c }, html: ic(c.i) }), h('div', { class: 'tx' }, h('div', { class: 't1' }, c.n), t === 'c' ? h('div', { class: 't2' }, c.b ? 'buget ' + money(c.b) + ' lei / lună' : 'fără buget') : null)));
        }
        body.append(h('button', { class: 'btn', style: { marginTop: '8px', minHeight: '46px' }, onclick: async () => { if (await bgCatEdit(null, t)) { draw(); bgRefresh(); } } }, '+ categorie nouă'));
      }
      anim.stagger(body, '.item');
    };
    el.append(h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'BUGET'), h('div', { class: 'app-title' }, 'categorii')), body, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    draw();
  }, 'vt-lay');
}

async function bgExport() {
  const rows = [['data', 'tip', 'categorie', 'suma (lei)', 'nota']];
  for (const t of [...BG.data.tx].sort((a, b) => a.d.localeCompare(b.d))) rows.push([t.d, t.t === 'c' ? 'cheltuială' : 'venit', bgCat(t.cat).n, String(t.a).replace('.', ','), t.n || '']);
  if (rows.length === 1) { toast('Nu ai nimic de exportat încă.'); return; }
  const csv = '﻿' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const n = new Date(), p = '/Documents/Buget-' + n.getFullYear() + '-' + pad(n.getMonth() + 1) + '.csv';
  try { await api('/file?path=' + enc(p), { method: 'PUT', body: csv }); sfx('notify'); toast('Exportat: ' + p); }
  catch (e) { toast('Nu s-a putut exporta. ' + (e.message || '')); }
}

function bgBuild(el, st) {
  const state = { y: new Date().getFullYear(), m: new Date().getMonth(), q: '' };
  const pageA = h('div'), pageB = h('div'), pageC = h('div');
  const cvDay = mkCanvas(170), cvCum = mkCanvas(180), cvRing = mkCanvas(210);
  let tmr = 0;

  const monthNav = () => h('div', { class: 'vt-nav' },
    h('button', { 'aria-label': 'luna trecută', onclick: () => { state.m--; if (state.m < 0) { state.m = 11; state.y--; } render(); } }, '‹'),
    h('b', {}, MONTHS[state.m] + ' ' + state.y),
    h('button', { 'aria-label': 'luna viitoare', onclick: () => { state.m++; if (state.m > 11) { state.m = 0; state.y++; } render(); } }, '›'));
  const spentBy = tx => { const m = {}; for (const t of tx) if (t.t === 'c') m[t.cat] = (m[t.cat] || 0) + t.a; return Object.entries(m).map(([id, v]) => ({ c: bgCat(id), v })).sort((a, b) => b.v - a.v); };

  function drawRing(parts, tot) {
    play(cvRing, 900, (x, w, hh, p) => {
      const cx = w / 2, cy = hh / 2, R = Math.min(w, hh) / 2 - 22;
      x.lineWidth = 26; x.strokeStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
      let a = -Math.PI / 2; const full = Math.PI * 2 * p;
      for (const s of parts) {
        const len = (s.v / tot) * full; if (len <= 0) continue;
        x.strokeStyle = s.c.c; x.beginPath(); x.arc(cx, cy, R, a, a + Math.max(0.001, len - 0.025)); x.stroke(); a += len;
      }
    });
  }

  function renderA() {
    const tx = bgMonthTx(state.y, state.m), sp = sumC(tx), inc = sumV(tx), bud = bgBudget();
    pageA.replaceChildren(monthNav());
    if (!tx.length) {
      pageA.append(emptyState({ icon: 'v_wallet', title: 'luna asta e curată', text: 'Notează prima cheltuială în două atingeri: sumă și categorie.', color: '#00a300', action: { label: 'adaugă', run: () => bgAdd() } }));
      return;
    }
    const rem = bud > 0 ? bud - sp : inc - sp;
    const num = h('span', {}, '0');
    const bar = h('i', { style: { background: bud > 0 && sp > bud ? '#e5484d' : 'var(--accent)' } });
    pageA.append(h('div', { class: 'vt-hero' }, h('div', { class: 'lab' }, bud > 0 ? (rem >= 0 ? 'mai ai de cheltuit' : 'ai depășit bugetul cu') : 'sold lună (venituri − cheltuieli)'),
      h('div', { class: 'big' }, num, h('small', {}, 'lei')), h('div', { class: 'vt-bar' }, bar),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', color: 'var(--sub)', fontSize: '13px', marginTop: '6px' } }, h('span', {}, 'cheltuit ' + money(sp) + ' lei'), h('span', {}, bud > 0 ? 'buget ' + money(bud) + ' lei' : 'venituri ' + money(inc) + ' lei'))));
    anim.count(num, 0, bud > 0 ? Math.abs(rem) : rem, 900, v => money(v));
    const nw = new Date();
    if (state.y === nw.getFullYear() && state.m === nw.getMonth() && nw.getDate() >= 3 && sp > 0) {
      const dim = new Date(state.y, state.m + 1, 0).getDate(), proj = sp / nw.getDate() * dim;
      pageA.append(h('div', { class: 'vt-fc' }, 'La ritmul de acum ajungi la ~' + money(proj) + ' lei până la sfârșitul lunii' + (bud > 0 ? (proj > bud ? ' (peste buget cu ' + money(proj - bud) + ')' : ' (în buget)') : '') + '.'));
    }
    const frac = bud > 0 ? Math.min(1, sp / bud) : inc > 0 ? Math.min(1, sp / inc) : 1;
    setTimeout(() => { bar.style.transform = 'scaleX(' + frac + ')'; }, 60);

    const parts = spentBy(tx);
    if (parts.length) {
      const ringBox = h('div', { class: 'vt-ringbox' }, cvRing, h('div', { class: 'vt-ringc' }, h('b', {}, money(sp)), h('span', {}, 'lei cheltuiți')));
      const leg = parts.slice(0, 6).map(p => h('div', { class: 'vt-leg' }, h('i', { style: { background: p.c.c } }), h('span', {}, p.c.n), h('em', {}, Math.round(p.v / sp * 100) + '% · ' + money(p.v))));
      pageA.append(h('div', { class: 'vt-card' }, h('h4', {}, 'pe categorii'), ringBox, ...leg));
      requestAnimationFrame(() => drawRing(parts, sp));
    }
    const cs = BG.data.cats.filter(c => c.t === 'c'), spMap = {}; for (const p of parts) spMap[p.c.id] = p.v;
    const rows = cs.filter(c => c.b > 0 || spMap[c.id]).map(c => {
      const s = spMap[c.id] || 0, over = c.b && s > c.b;
      const fill = h('i', { style: { background: over ? '#e5484d' : c.c } });
      setTimeout(() => { fill.style.transform = 'scaleX(' + (c.b ? Math.min(1, s / c.b) : 1) + ')'; }, 80);
      return h('div', { class: 'vt-brow' }, sqIcon(c), h('div', { class: 'm' }, h('div', { class: 'r' }, h('span', {}, c.n), h('em', {}, money(s) + (c.b ? ' / ' + money(c.b) : '') + ' lei')), h('div', { class: 'vt-bar', style: { margin: 0, height: '6px' } }, fill)));
    });
    pageA.append(h('div', { class: 'vt-card' }, h('h4', {}, 'bugete pe categorii'), ...rows,
      !cs.some(c => c.b > 0) ? h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '6px' } }, 'Setează un buget lunar din „categorii” ca să vezi barele.') : null));
    anim.stagger(pageA, '.vt-card');
  }

  function renderB() {
    const q = state.q.trim().toLowerCase();
    const list = [...BG.data.tx].sort((a, b) => b.d.localeCompare(a.d) || b.ts - a.ts).filter(t => {
      if (!q) return t.d.startsWith(state.y + '-' + pad(state.m + 1));
      const c = bgCat(t.cat);
      return (t.n || '').toLowerCase().includes(q) || c.n.toLowerCase().includes(q) || String(t.a).includes(q.replace(',', '.'));
    });
    const box = h('div');
    if (!list.length) box.append(emptyState({ icon: q ? 'search' : 'v_list', title: q ? 'nu am găsit nimic' : 'nicio tranzacție', text: q ? 'Încearcă alt cuvânt sau o sumă.' : 'Luna asta nu ai notat nimic încă.', color: '#1ba1e2', action: q ? null : { label: 'adaugă', run: () => bgAdd() } }));
    let last = '';
    for (const t of list.slice(0, 300)) {
      if (t.d !== last) { last = t.d; const dayTx = list.filter(x => x.d === t.d); const net = sumV(dayTx) - sumC(dayTx); box.append(h('div', { class: 'vt-day' }, h('span', {}, dayLong(t.d)), h('span', {}, (net > 0 ? '+' : '') + money(net) + ' lei'))); }
      const c = bgCat(t.cat);
      box.append(h('div', { class: 'vt-tx', onclick: () => sheet(c.n + ' · ' + money(t.a) + ' lei', [
        { label: 'modifică', run: () => bgAdd(t) },
        { label: 'șterge', danger: true, run: () => { BG.data.tx = BG.data.tx.filter(x => x.id !== t.id); BG.save(); render(); } }]) },
        sqIcon(c), h('div', { class: 'm' }, h('div', {}, c.n), t.n ? h('small', {}, t.n) : null), h('div', { class: 'a ' + (t.t === 'v' ? 'vt-pos' : '') }, (t.t === 'v' ? '+' : '−') + money(t.a))));
    }
    pageB.replaceChildren(
      h('input', { class: 'field', placeholder: 'caută: notă, categorie, sumă…', value: state.q, style: { marginBottom: '4px' }, oninput: e => { state.q = e.target.value; clearTimeout(tmr); tmr = setTimeout(() => { const pos = e.target.selectionStart; renderB(); const f = pageB.querySelector('input'); f.focus(); f.setSelectionRange(pos, pos); }, 250); } }),
      !q ? monthNav() : null, box);
    anim.stagger(box);
  }

  function renderC() {
    const tx = bgMonthTx(state.y, state.m);
    const pm = state.m === 0 ? [state.y - 1, 11] : [state.y, state.m - 1], ptx = bgMonthTx(pm[0], pm[1]);
    const dim = new Date(state.y, state.m + 1, 0).getDate(), pdim = new Date(pm[0], pm[1] + 1, 0).getDate();
    const byDay = Array(dim).fill(0), pday = Array(pdim).fill(0);
    for (const t of tx) if (t.t === 'c') byDay[+t.d.slice(8) - 1] += t.a;
    for (const t of ptx) if (t.t === 'c') pday[+t.d.slice(8) - 1] += t.a;
    const sp = sumC(tx), psp = sumC(ptx);
    pageC.replaceChildren(monthNav());
    if (!tx.length && !ptx.length) { pageC.append(emptyState({ icon: 'v_chart', title: 'grafice în așteptare', text: 'Adaugă câteva cheltuieli și aici apar graficele lunii.', color: '#aa00ff', action: { label: 'adaugă', run: () => bgAdd() } })); return; }
    const isCur = state.y === new Date().getFullYear() && state.m === new Date().getMonth(), todayD = isCur ? new Date().getDate() : 0;
    const diff = psp ? Math.round((sp - psp) / psp * 100) : null;
    pageC.append(h('div', { class: 'vt-card' }, h('h4', {}, 'cheltuieli pe zile'), cvDay,
      h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '6px' } }, 'medie ' + money(sp / (todayD || dim)) + ' lei / zi')));
    pageC.append(h('div', { class: 'vt-card' }, h('h4', {}, 'față de luna trecută (cumulat)'), cvCum,
      h('div', { class: 'vt-leg', style: { marginTop: '6px' } }, h('i', { style: { background: 'var(--accent)' } }), h('span', {}, MONTHS[state.m]), h('em', {}, money(sp) + ' lei')),
      h('div', { class: 'vt-leg' }, h('i', { style: { background: '#888' } }), h('span', {}, MONTHS[pm[1]]), h('em', {}, money(psp) + ' lei')),
      diff !== null ? h('div', { style: { fontSize: '15px', marginTop: '6px', color: diff > 0 ? '#ff7a7a' : '#7fd35a' } }, (diff > 0 ? '▲ ' : '▼ ') + Math.abs(diff) + '% ' + (diff > 0 ? 'mai mult' : 'mai puțin') + ' decât luna trecută') : null));
    const cur = {}, prev = {};
    for (const t of tx) if (t.t === 'c') cur[t.cat] = (cur[t.cat] || 0) + t.a;
    for (const t of ptx) if (t.t === 'c') prev[t.cat] = (prev[t.cat] || 0) + t.a;
    const ids = [...new Set([...Object.keys(cur), ...Object.keys(prev)])].sort((a, b) => (cur[b] || 0) + (prev[b] || 0) - (cur[a] || 0) - (prev[a] || 0)).slice(0, 6);
    const mx = Math.max(1, ...ids.map(i => Math.max(cur[i] || 0, prev[i] || 0)));
    const bar = (v, col) => { const i = h('i', { style: { background: col } }); setTimeout(() => { i.style.transform = 'scaleX(' + v / mx + ')'; }, 100); return h('div', { class: 'vt-bar', style: { margin: '3px 0', height: '7px' } }, i); };
    if (ids.length) pageC.append(h('div', { class: 'vt-card' }, h('h4', {}, 'categorii: luna asta / luna trecută'), ...ids.map(id => { const c = bgCat(id); return h('div', { style: { margin: '8px 0 12px' } }, h('div', { class: 'vt-leg' }, h('i', { style: { background: c.c } }), h('span', {}, c.n), h('em', {}, money(cur[id] || 0) + ' / ' + money(prev[id] || 0))), bar(cur[id] || 0, c.c), bar(prev[id] || 0, 'rgba(255,255,255,.35)')); })));
    anim.stagger(pageC, '.vt-card');
    requestAnimationFrame(() => {
      const acc = accent(), mxD = Math.max(1, ...byDay);
      play(cvDay, 800, (x, w, hh, p) => {
        const bw = w / dim, base = hh - 20, top = 8;
        x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, base + .5); x.lineTo(w, base + .5); x.stroke();
        byDay.forEach((v, i) => { const bh = (base - top) * v / mxD * p; x.fillStyle = (i + 1) === todayD ? '#fff' : acc; x.fillRect(i * bw + 1.5, base - bh, Math.max(2, bw - 3), bh); });
        x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '11px sans-serif'; x.textAlign = 'center';
        for (const d of [1, 5, 10, 15, 20, 25, dim]) x.fillText(d, (d - 1) * bw + bw / 2, hh - 5);
      });
      const cum = a => { let s = 0; return a.map(v => (s += v)); };
      const c1 = cum(byDay).slice(0, todayD || dim), c2 = cum(pday), mxc = Math.max(1, c1[c1.length - 1] || 0, c2[c2.length - 1] || 0);
      play(cvCum, 1000, (x, w, hh, p) => {
        const base = hh - 14, top = 10, n = Math.max(dim, pdim);
        const line = (arr, col, lw) => {
          x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath();
          const upto = Math.max(1, Math.ceil(arr.length * p));
          for (let i = 0; i < upto; i++) { const px = 6 + (w - 12) * i / (n - 1), py = base - (base - top) * arr[i] / mxc; i ? x.lineTo(px, py) : x.moveTo(px, py); }
          x.stroke();
        };
        x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, base + .5); x.lineTo(w, base + .5); x.stroke();
        line(c2, '#888', 2); line(c1, acc, 3);
      });
    });
  }

  function render() { renderA(); renderB(); renderC(); }
  bgUI = { render };
  BG.subs.push(render);
  st.pv = pivot('BUGET', [{ title: 'luna', el: pageA }, { title: 'tranzacții', el: pageB }, { title: 'grafice', el: pageC, onShow: renderC }]);
  st.render = render;
  el.append(st.pv, appbar([
    { icon: 'plus', label: 'adaugă', run: () => bgAdd() },
    { icon: 'v_tag', label: 'categorii', run: bgCats },
    { icon: 'refresh', label: 'recurente', run: bgRec },
    { icon: 'download', label: 'exportă csv', run: bgExport },
  ]));
}

register({
  id: 'buget', name: 'Buget', icon: 'v_wallet', color: '#00a300',
  build: bgBuild,
  show(el, st) { bgApplyRec(); st.render(); BG.load().then(() => { bgApplyRec(); bgRefresh(); }); },
  hide() { BG.flush(); },
  live: bgTile,
});

async function bgTile(L, again) {
  if (!L.loaded && !again) { L.loaded = 1; const t0 = BG.data._t; BG.load().then(() => { L.loaded = 0; bgApplyRec(); if (BG.data._t !== t0) bgTile(L, true); }); }
  bgApplyRec();
  const o = bgOverview(), w = L.size === 'w';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; return; }
  const frac = o.bud > 0 ? Math.min(1, o.sp / o.bud) : o.inc > 0 ? Math.min(1, o.sp / o.inc) : 0;
  const add = h('button', { class: 'vt-wb', 'aria-label': 'adaugă cheltuială', html: ic('plus', ''), onclick: e => { e.stopPropagation(); vibrate(10); bgQuick(null, () => bgTile(L)); } });
  // cele mai folosite categorii (ultimele 60 de cheltuieli)
  const cnt = {}; for (const t of BG.data.tx.slice(-60)) if (t.t === 'c') cnt[t.cat] = (cnt[t.cat] || 0) + 1;
  const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, w ? 3 : 0).map(id => bgCat(id));
  const cb = top.map(c => h('button', { class: 'vt-wb', 'aria-label': 'cheltuială ' + c.n, html: ic(c.i, ''), onclick: e => { e.stopPropagation(); vibrate(10); bgQuick(c.id, () => bgTile(L)); } }));
  const rem = o.bud > 0 ? (o.rem >= 0 ? 'ți-au rămas luna asta' : 'peste buget cu') : 'sold luna asta';
  const info = h('div', { style: { flex: 1, minWidth: 0, paddingRight: w ? 0 : '0' } },
    h('div', { class: 'sm', style: { paddingRight: w ? 0 : '44px' } }, rem),
    h('div', { class: 'big', style: { fontSize: w ? '40px' : '30px', whiteSpace: 'nowrap' } }, money(Math.abs(o.rem)) + ' lei'),
    h('div', { class: 'bar' }, h('i', { style: { width: frac * 100 + '%', background: o.bud > 0 && o.sp > o.bud ? '#ff6b6b' : '#fff' } })),
    h('div', { class: 'sm' }, 'azi ' + money(o.todaySp) + ' · lună ' + money(o.sp) + ' lei'));
  L.front.style.cssText = 'text-align:left';
  L.front.replaceChildren(h('div', { class: 'vt-t', style: { flexDirection: w ? 'row' : 'column', alignItems: w ? 'center' : 'stretch', justifyContent: w ? 'space-between' : 'flex-end', gap: '10px', paddingBottom: '26px' } },
    info, w ? h('div', { style: { display: 'flex', gap: '8px', flexDirection: 'column', alignItems: 'center' } }, h('div', { style: { display: 'flex', gap: '8px' } }, ...cb), add)
      : h('div', { style: { position: 'absolute', top: '8px', right: '8px' } }, add)));
}

// =====================================================================
// 2. OBICEIURI
// =====================================================================
const HICONS = ['v_drop', 'v_run', 'v_dumb', 'v_book', 'v_moon', 'v_sun', 'v_leaf', 'v_pill', 'v_heart', 'v_pen', 'v_music', 'v_cup', 'v_water', 'v_flame', 'v_cart', 'v_house', 'v_phone', 'v_smile'];
const hbWeekCount = (hb, date) => { const m = mon0(date); let n = 0; for (let i = 0; i < 7; i++) if (hb.log[ymd(addDays(m, i))]) n++; return n; };
function hbStreak(hb) {
  if (hb.f === 'w') {
    const g = hb.g || 3; let m = mon0(new Date()), s = 0;
    if (hbWeekCount(hb, m) < g) m = addDays(m, -7);
    while (hbWeekCount(hb, m) >= g && s < 520) { s++; m = addDays(m, -7); }
    return s;
  }
  let d = new Date(); if (!hb.log[ymd(d)]) d = addDays(d, -1);
  let s = 0; while (hb.log[ymd(d)] && s < 4000) { s++; d = addDays(d, -1); }
  return s;
}
function hbBest(hb) {
  const k = Object.keys(hb.log).sort(); let best = 0, run = 0, prev = null;
  for (const d of k) { run = prev && ymd(addDays(pd(prev), 1)) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
function hbRate(hb, days = 30) {
  let n = 0, tot = days; const c = hb.created ? pd(hb.created) : addDays(new Date(), -days);
  for (let i = 0; i < days; i++) { const d = addDays(new Date(), -i); if (ymd(d) < ymd(c)) { tot--; continue; } if (hb.log[ymd(d)]) n++; }
  return tot > 0 ? Math.round(n / tot * 100) : 0;
}
const hbList = () => HB.data.hs.filter(x => !x.arch);
const hbProgress = hb => hb.f === 'w' ? Math.min(1, hbWeekCount(hb, new Date()) / (hb.g || 3)) : (hb.log[today()] ? 1 : 0);
const hbDoneToday = () => hbList().filter(x => x.log[today()]).length;
const hbDayFrac = () => { const l = hbList(); return l.length ? hbDoneToday() / l.length : 0; };
const hbUnit = (hb, n) => hb.f === 'w' ? (n === 1 ? 'săptămână' : 'săptămâni') : (n === 1 ? 'zi' : 'zile');

function ringSvg(frac, color, r = 24, sw = 5, size = 58) {
  const C = 2 * Math.PI * r;
  return `<svg class="r" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="rgba(255,255,255,.14)" style="stroke-width:${sw}px"/><circle class="v" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}" style="stroke-width:${sw}px"/></svg>`;
}
function setRing(host, frac) {
  const c = host.querySelector('circle.v'); if (!c) return;
  c.style.strokeDashoffset = parseFloat(c.getAttribute('stroke-dasharray')) * (1 - frac);
}

function hbEdit(hb0) {
  const hb = hb0 || { id: uid(), n: '', i: 'v_drop', c: rndColor(), f: 'z', g: 3, rem: '', log: {}, created: today() };
  return dialog((box, close) => {
    const name = h('input', { class: 'field', value: hb.n, placeholder: 'ex. Beau apă, Citesc 20 de minute', maxlength: 40 });
    const ip = h('div', { class: 'vt-pick' }), cp = h('div', { class: 'vt-pick' }), fq = h('div', { class: 'vt-seg', style: { margin: 0 } }), goal = h('div');
    const rem = h('input', { class: 'field', type: 'time', value: hb.rem || '' });
    const draw = () => {
      ip.replaceChildren(...HICONS.map(i => h('button', { class: hb.i === i ? 'on' : '', style: hb.i === i ? { color: hb.c } : null, 'aria-label': i, html: ic(i, ''), onclick: () => { hb.i = i; draw(); } })));
      cp.replaceChildren(...COLORS.map(k => h('button', { class: hb.c === k ? 'on' : '', style: { background: k }, 'aria-label': k, onclick: () => { hb.c = k; draw(); } })));
      fq.replaceChildren(...[['z', 'în fiecare zi'], ['w', 'pe săptămână']].map(([k, l]) => h('button', { class: hb.f === k ? 'on' : '', onclick: () => { hb.f = k; draw(); } }, l)));
      goal.replaceChildren(...(hb.f === 'w' ? [h('label', {}, 'de câte ori pe săptămână'), h('div', { class: 'vt-chips' }, ...[1, 2, 3, 4, 5, 6, 7].map(n => h('button', { class: 'vt-chip' + (hb.g === n ? ' on' : ''), style: { minWidth: '44px', justifyContent: 'center' }, onclick: () => { hb.g = n; draw(); } }, String(n))))] : []));
    };
    draw();
    box.append(h('div', { class: 'vt-ed' }, h('h3', {}, hb0 ? 'obicei' : 'obicei nou'), name, h('label', {}, 'frecvență'), fq, goal,
      h('label', {}, 'iconiță'), ip, h('label', {}, 'culoare'), cp, h('label', {}, 'memento zilnic (opțional)'), rem,
      h('div', { class: 'vt-act' },
        hb0 ? h('button', { class: 'btn', onclick: async () => { if (await confirmBox('Ștergi obiceiul?', 'Se pierde și istoricul lui.', 'șterge')) { HB.data.hs = HB.data.hs.filter(x => x.id !== hb.id); HB.save(); close(true); } } }, 'șterge') : null,
        h('button', { class: 'btn acc', onclick: () => {
          if (!name.value.trim()) { anim.shake(name); return; }
          hb.n = name.value.trim(); hb.rem = rem.value || '';
          if (!hb0) HB.data.hs.push(hb);
          HB.save(); close(true);
        } }, 'gata'))));
  });
}

function hbRemind() {
  const now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  prefs.viata_rem = prefs.viata_rem || {};
  let ch = false;
  for (const hb of hbList()) {
    if (!hb.rem || hb.rem > hm || hb.log[today()] || hbProgress(hb) >= 1) continue;
    if (prefs.viata_rem[hb.id] === today()) continue;
    prefs.viata_rem[hb.id] = today(); ch = true;
    notify('Memento: ' + hb.n, 'Nu uita de obiceiul de azi. Bifează-l în Obiceiuri.');
  }
  if (ch) savePrefs();
}

function hbBuild(el, st) {
  const state = { sel: 'all' };
  const pageA = h('div'), pageB = h('div'), pageC = h('div');
  const cvHeat = mkCanvas(7 * 18 + 24);
  const heatBox = h('div', { class: 'vt-heat' }, cvHeat);
  let ringHost = null;
  const toggle = (hb, d) => { if (hb.log[d]) delete hb.log[d]; else hb.log[d] = 1; HB.save(); return !!hb.log[d]; };
  const dayMsg = (dn, n) => dn === n ? 'Zi perfectă! Toate bifate.' : dn === 0 ? 'Hai să începem ziua cu ceva bun.' : 'Încă ' + (n - dn) + ' și ai terminat.';

  function topRing() {
    const l = hbList(), dn = hbDoneToday();
    const host = h('div', { class: 'vt-rg', style: { width: '120px', height: '120px' }, html: ringSvg(hbDayFrac(), 'var(--accent)', 52, 9, 120) });
    host.firstChild.style.cssText = 'width:120px;height:120px;transform:rotate(-90deg)';
    host.append(h('div', { class: 'ci' }, h('div', { style: { textAlign: 'center' } }, h('b', { class: 'cnt', style: { fontSize: '34px', fontWeight: 200 } }, dn + '/' + l.length), h('div', { style: { fontSize: '11px', color: 'var(--sub)' } }, 'azi'))));
    ringHost = host;
    return h('div', { class: 'vt-day-ring' }, host, h('div', { class: 't' }, dayLong(today()), h('small', {}, dayMsg(dn, l.length))));
  }

  function renderA() {
    const l = hbList();
    pageA.replaceChildren();
    if (!l.length) { pageA.append(emptyState({ icon: 'v_flame', title: 'primul obicei', text: 'Alege ceva mic pe care vrei să-l faci zilnic. Bifează-l în fiecare zi și urmărește seria crescând.', color: '#f0500a', action: { label: 'adaugă un obicei', run: add } })); return; }
    pageA.append(topRing());
    const box = h('div');
    for (const hb of l) {
      const g = hb.g || 3, td = !!hb.log[today()];
      const stat = () => { const s = hbStreak(hb); return [s, s + ' ' + hbUnit(hb, s) + (hb.f === 'w' ? ' · ' + hbWeekCount(hb, new Date()) + '/' + g + ' săpt. aceasta' : '')]; };
      const [s0, t0] = stat();
      const rg = h('button', { class: 'vt-rg', 'aria-label': 'bifează ' + hb.n, style: { color: hb.c }, html: ringSvg(hbProgress(hb), hb.c) });
      const ico = h('div', { class: 'ci', html: ic(hb.i, '') }); rg.append(ico);
      const flame = h('span', { html: ic('v_flame', ''), style: { color: s0 ? '#f0883a' : 'var(--sub)', display: 'flex' } }), stTxt = h('span', {}, t0);
      const dots = [6, 5, 4, 3, 2, 1, 0].map(i => h('i', { style: hb.log[ymd(addDays(new Date(), -i))] ? { background: hb.c } : null }));
      const row = h('div', { class: 'vt-hab' + (td ? ' done' : '') }, rg,
        h('div', { class: 'm', onclick: () => { state.sel = hb.id; renderB(); goPage(st, 1); } }, h('b', {}, hb.n), h('small', {}, flame, stTxt), h('div', { class: 'dots7' }, ...dots)),
        h('button', { class: 'more', 'aria-label': 'modifică', html: ic('edit', ''), onclick: async () => { if (await hbEdit(hb)) render(); } }));
      rg.onclick = () => {
        const on = toggle(hb, today());
        setRing(rg, hbProgress(hb)); row.classList.toggle('done', on);
        if (on) { sfx('unlock'); anim.pop(ico); confetti(rg, hb.c); if (hb.f === 'w' && hbProgress(hb) >= 1) toast('Obiectiv săptămânal atins!'); }
        else sfx('close');
        const l2 = hbList(), dn = hbDoneToday();
        setRing(ringHost, hbDayFrac());
        ringHost.querySelector('.cnt').textContent = dn + '/' + l2.length;
        pageA.querySelector('.t small').textContent = dayMsg(dn, l2.length);
        if (on && dn === l2.length) { confetti(ringHost, '#fff'); setTimeout(() => sfx('notify'), 180); }
        const [s2, t2] = stat(); stTxt.textContent = t2; flame.style.color = s2 ? '#f0883a' : 'var(--sub)';
        dots[6].style.background = on ? hb.c : '';
        renderB(); renderC();
      };
      longPress(rg, () => { const y = ymd(addDays(new Date(), -1)); sheet(hb.n, [
        { label: hb.log[y] ? 'debifează ieri' : 'am făcut-o și ieri', run: () => { toggle(hb, y); sfx(hb.log[y] ? 'unlock' : 'close'); render(); } },
        { label: 'vezi harta', run: () => { state.sel = hb.id; renderB(); goPage(st, 1); } }]); });
      box.append(row);
    }
    pageA.append(box); anim.stagger(box);
    if (l.length) pageA.append(h('div', { class: 'sub', style: { fontSize: '12px', textAlign: 'center', margin: '4px 0 12px' } }, 'ține apăsat pe un cerc ca să bifezi și ziua de ieri'));
  }

  function drawHeat() {
    const l = hbList(), map = {}; let max = Math.max(1, l.length), col = null;
    if (state.sel === 'all') { for (const hb of l) for (const d in hb.log) map[d] = (map[d] || 0) + 1; }
    else { const hb = l.find(x => x.id === state.sel); if (hb) { for (const d in hb.log) map[d] = 1; max = 1; col = hb.c; } }
    const cell = 15, step = 18, left = 24, weeks = 53, acc = accent();
    cvHeat.style.width = left + weeks * step + 'px';
    const end = new Date(), start = addDays(mon0(end), -52 * 7), tk = today();
    play(cvHeat, 800, (x, w, hh, p) => {
      x.font = '10px sans-serif'; x.fillStyle = 'rgba(255,255,255,.5)'; x.textAlign = 'left';
      ['L', 'M', 'V'].forEach((t, i) => x.fillText(t, 4, 16 + [0, 2, 4][i] * step + 12));
      let lastM = -1;
      for (let wk = 0; wk < weeks; wk++) {
        const pp = Math.max(0, Math.min(1, p * 1.7 - (wk / weeks) * .7));
        for (let dy = 0; dy < 7; dy++) {
          const d = addDays(start, wk * 7 + dy); if (d > end) continue;
          const key = ymd(d), v = map[key] || 0, px = left + wk * step, py = 16 + dy * step;
          x.globalAlpha = v ? pp * (.35 + .65 * v / max) : pp;
          x.fillStyle = v ? (col || acc) : 'rgba(255,255,255,.08)';
          x.fillRect(px, py, cell, cell);
          if (key === tk) { x.globalAlpha = pp; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(px + .75, py + .75, cell - 1.5, cell - 1.5); }
          x.globalAlpha = 1;
          if (dy === 0 && d.getMonth() !== lastM && d.getDate() <= 7) { lastM = d.getMonth(); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(MONTHS[lastM].slice(0, 3), px, 10); }
        }
      }
    });
  }

  function renderB() {
    const l = hbList();
    pageB.replaceChildren();
    if (!l.length) { pageB.append(emptyState({ icon: 'v_cal', title: 'harta anului', text: 'Fiecare zi bifată colorează un pătrățel. Adaugă un obicei ca să începi harta.', color: '#00aba9', action: { label: 'adaugă un obicei', run: add } })); return; }
    if (state.sel !== 'all' && !l.find(x => x.id === state.sel)) state.sel = 'all';
    pageB.append(h('div', { class: 'vt-chips' }, h('button', { class: 'vt-chip' + (state.sel === 'all' ? ' on' : ''), onclick: () => { state.sel = 'all'; renderB(); } }, 'toate'),
      ...l.map(hb => h('button', { class: 'vt-chip' + (state.sel === hb.id ? ' on' : ''), style: state.sel === hb.id ? { background: hb.c } : null, onclick: () => { state.sel = hb.id; renderB(); } }, h('span', { html: ic(hb.i, ''), style: { display: 'flex', width: '18px' } }), hb.n))));
    const info = h('div', { class: 'sub', style: { fontSize: '13px', margin: '4px 0 0', minHeight: '18px' } }, state.sel === 'all' ? 'Intensitatea = câte obiceiuri ai bifat în ziua respectivă.' : 'Atinge o zi ca să o bifezi sau debifezi.');
    pageB.append(h('div', { class: 'vt-card' }, h('h4', {}, 'ultimul an'), heatBox, info));
    cvHeat.onclick = e => {
      const r = cvHeat.getBoundingClientRect(), wk = Math.floor((e.clientX - r.left - 24) / 18), dy = Math.floor((e.clientY - r.top - 16) / 18);
      if (wk < 0 || wk > 52 || dy < 0 || dy > 6) return;
      const d = addDays(addDays(mon0(new Date()), -52 * 7), wk * 7 + dy); if (d > new Date()) return;
      const key = ymd(d), hb = hbList().find(z => z.id === state.sel);
      if (hb) { toggle(hb, key); sfx(hb.log[key] ? 'unlock' : 'close'); drawHeat(); renderC(); renderA(); info.textContent = dayLong(key) + (hb.log[key] ? ' — bifat' : ' — nebifat'); }
      else info.textContent = dayLong(key) + ': ' + hbList().filter(z => z.log[key]).length + ' din ' + hbList().length + ' obiceiuri';
    };
    requestAnimationFrame(() => { drawHeat(); heatBox.scrollLeft = heatBox.scrollWidth; });
    anim.stagger(pageB, '.vt-card');
  }

  function renderC() {
    const l = hbList();
    pageC.replaceChildren();
    if (!l.length) { pageC.append(emptyState({ icon: 'v_chart', title: 'statistici', text: 'După câteva zile de bifat, aici vezi serii, rate de reușită și recorduri.', color: '#aa00ff', action: { label: 'adaugă un obicei', run: add } })); return; }
    const tot = l.reduce((s, x) => s + Object.keys(x.log).length, 0), best = Math.max(0, ...l.map(hbBest)), cur = Math.max(0, ...l.map(hbStreak));
    pageC.append(h('div', { class: 'vt-card' }, h('h4', {}, 'în total'), h('div', { class: 'vt-stat' },
      h('div', {}, h('b', {}, String(tot)), h('span', {}, 'bifări')), h('div', {}, h('b', {}, String(cur)), h('span', {}, 'serie curentă')), h('div', {}, h('b', {}, String(best)), h('span', {}, 'record serie')))));
    for (const hb of l) {
      const r = hbRate(hb, 30), last14 = [];
      for (let i = 13; i >= 0; i--) last14.push(!!hb.log[ymd(addDays(new Date(), -i))]);
      const fill = h('i', { style: { background: hb.c } }); setTimeout(() => { fill.style.transform = 'scaleX(' + r / 100 + ')'; }, 100);
      pageC.append(h('div', { class: 'vt-card' }, h('div', { class: 'vt-brow', style: { padding: 0 } }, h('div', { class: 'vt-sq', style: { background: hb.c }, html: ic(hb.i, '') }), h('div', { class: 'm' }, h('div', { class: 'r' }, h('span', {}, hb.n), h('em', {}, r + '% în 30 de zile')), h('div', { class: 'vt-bar', style: { margin: 0, height: '6px' } }, fill))),
        h('div', { class: 'vt-stat' }, h('div', {}, h('b', {}, String(hbStreak(hb))), h('span', {}, hb.f === 'w' ? 'săpt. la rând' : 'zile la rând')), h('div', {}, h('b', {}, String(hbBest(hb))), h('span', {}, 'record zile')), h('div', {}, h('b', {}, String(Object.keys(hb.log).length)), h('span', {}, 'total'))),
        h('div', { style: { display: 'flex', gap: '3px', marginTop: '10px' } }, ...last14.map(v => h('i', { style: { flex: 1, height: '14px', background: v ? hb.c : 'rgba(255,255,255,.1)' } })))));
    }
    anim.stagger(pageC, '.vt-card');
  }

  async function add() { if (await hbEdit(null)) render(); }
  function render() { renderA(); renderB(); renderC(); }
  st.render = render; HB.subs.push(render);
  st.pv = pivot('OBICEIURI', [{ title: 'azi', el: pageA }, { title: 'harta', el: pageB, onShow: drawHeat }, { title: 'statistici', el: pageC }]);
  el.append(st.pv, appbar([{ icon: 'plus', label: 'obicei nou', run: add }, { icon: 'bell', label: 'memento', run: () => { hbRemind(); toast('Mementoul vine la ora setată pentru fiecare obicei.'); } }]));
}

register({
  id: 'obiceiuri', name: 'Obiceiuri', icon: 'v_flame', color: '#f0500a',
  build: hbBuild,
  show(el, st) { st.render(); HB.load(); hbRemind(); },
  hide() { HB.flush(); },
  live: hbTile,
});

function hbToggleDay(hb, d) { if (hb.log[d]) delete hb.log[d]; else hb.log[d] = 1; HB.save(); HB.subs.forEach(f => { try { f(); } catch { /* aplicația nu e deschisă */ } }); return !!hb.log[d]; }
async function hbTile(L, again) {
  if (!L.loaded && !again) { L.loaded = 1; const t0 = HB.data._t; HB.load().then(() => { L.loaded = 0; if (HB.data._t !== t0) hbTile(L, true); }); }
  hbRemind();
  const l = hbList(), dn = hbDoneToday(), w = L.size === 'w';
  L.tile.querySelector('.badge').textContent = l.length && dn < l.length ? String(l.length - dn) : '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; return; }
  if (!l.length) { L.front.style.cssText = ''; L.front.replaceChildren(h('div', { class: 'vt-t' }, h('div', { class: 'sm' }, 'obiceiuri'), h('div', { style: { fontSize: '16px', fontWeight: 300 } }, 'alege primul obicei'))); return; }
  const n = w ? 6 : 6, tk = today();
  const btns = l.slice(0, n).map(hb => {
    const on = !!hb.log[tk];
    const b = h('button', { class: 'vt-wb' + (on ? ' on' : ''), 'aria-label': (on ? 'debifează ' : 'bifează ') + hb.n, html: ic(hb.i, ''), style: { width: '44px', height: '44px' }, onclick: e => {
      e.stopPropagation(); vibrate(12);
      const now = hbToggleDay(hb, tk);
      b.classList.toggle('on', now); anim.pop(b);
      const d2 = hbDoneToday();
      L.tile.querySelector('.badge').textContent = d2 < l.length ? String(l.length - d2) : '';
      head.textContent = d2 === l.length ? 'zi perfectă! ' + d2 + '/' + l.length : d2 + ' din ' + l.length + ' azi';
      streak.textContent = '';
    } });
    const st0 = hbStreak(hb);
    return h('div', { class: 'vt-wc' }, b, h('span', {}, hb.n));
  });
  const head = h('div', { style: { fontSize: '14px', opacity: .95 } }, dn === l.length ? 'zi perfectă! ' + dn + '/' + l.length : dn + ' din ' + l.length + ' azi');
  const streak = h('span');
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:8px 8px 26px 10px;text-align:left';
  L.front.replaceChildren(head, h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(' + (w ? 6 : 3) + ',1fr)', gap: '6px 2px', marginTop: '8px', justifyItems: 'center' } }, ...btns));
}

// =====================================================================
// 3. JURNAL
// =====================================================================
const QUESTIONS = [
  'Ce lucru mic ți-a adus azi o bucurie?', 'Pentru ce ești recunoscător azi?', 'Ce ai învățat azi?', 'Cine ți-a făcut ziua mai bună?',
  'Ce te-a surprins azi?', 'Ce ai face diferit dacă ai relua ziua?', 'Care a fost momentul zilei?', 'Ce te-a obosit cel mai tare azi?',
  'Cu ce gând adormi diseară?', 'Ce ai vrea să-ți amintești peste un an din ziua de azi?', 'Ce ai mâncat bun azi?', 'Ce ți-a ieșit azi mai bine decât te așteptai?',
  'Ce te-a îngrijorat și cum a ieșit?', 'Cu cine ai vorbit azi și despre ce?', 'Ce ai terminat azi?', 'Ce ai amânat și de ce?',
  'Ce sunet sau miros ți-a rămas în minte azi?', 'Ce vrei să faci mâine primul lucru?', 'Ce ți-a dat energie azi?', 'Ce te-a enervat și merita?',
  'Ce carte, film sau melodie ți-a ținut companie?', 'Cum te simți în corp acum?', 'Ce ai vrea să-i spui eului tău de acum un an?', 'Ce frumos ai văzut azi?',
  'Cui ai vrea să-i mulțumești?', 'Ce ai făcut azi doar pentru tine?', 'Ce scop ai pentru săptămâna asta?', 'Ce ți-a ieșit prost, dar ai învățat din asta?',
  'Ce te-a făcut să râzi?', 'Ce ai vrea să lași în urmă?', 'Ce visezi cu ochii deschiși în ultima vreme?', 'Cum a fost vremea și cum ți-a schimbat dispoziția?',
];
const qOf = (d, k = 0) => QUESTIONS[(Math.floor((pd(d) - new Date(pd(d).getFullYear(), 0, 0)) / 864e5) + k * 7) % QUESTIONS.length];
const jrE = d => JR.data.e[d];
const WMAP = [[0, 'senin'], [2, 'parțial noros'], [3, 'noros'], [48, 'ceață'], [57, 'burniță'], [67, 'ploaie'], [77, 'ninsoare'], [82, 'averse'], [86, 'ninsoare'], [99, 'furtună']];
const wTxt = c => (WMAP.find(([k]) => c <= k) || [0, ''])[1];
const wIcon = c => c <= 1 ? 'v_sun' : c <= 3 ? 'v_leaf' : c >= 95 ? 'v_bolt' : 'v_drop';
async function jrWeather() {
  const o = prefs.vremeaOras || { name: 'București', lat: 44.4268, lon: 26.1025 };
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + o.lat + '&longitude=' + o.lon + '&current=temperature_2m,weather_code&timezone=auto';
  let j;
  try { const r = await fetch(u); j = await r.json(); } catch { try { j = JSON.parse((await api('/fetch?url=' + enc(u))).text); } catch { return null; } }
  if (!j || !j.current) return null;
  return { t: Math.round(j.current.temperature_2m), c: j.current.weather_code, city: o.name };
}
function shrinkImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('imagine')), 'image/jpeg', .82);
    };
    im.onerror = () => rej(new Error('Imaginea nu poate fi citită.'));
    im.src = url;
  });
}

let jrUI = null;
function jrEditor(date) {
  const box = h('div');
  const isToday = date === today();
  let qk = 0, tm = 0;
  const e0 = jrE(date);
  const get = () => (JR.data.e[date] = JR.data.e[date] || { m: 0, t: '', ts: Date.now() });
  const persist = () => {
    const x = get();
    if (!x.m && !x.t && !x.p) delete JR.data.e[date];
    else if (isToday && !x.w && !x.wTried) { x.wTried = 1; jrWeather().then(w => { if (w) { get().w = w; JR.save(); drawW(); } }); }
    JR.save(); jrUI && jrUI.refresh();
  };
  const moods = h('div', { class: 'vt-moods' });
  const drawMoods = () => {
    const cur = (jrE(date) || {}).m || 0;
    moods.replaceChildren(...MOODS.map((m, i) => h('button', { class: 'vt-mood' + (cur === i + 1 ? ' on' : ''), style: cur === i + 1 ? { background: m.c } : null, 'aria-label': m.n, html: face(i + 1), onclick: () => { const x = get(); x.m = x.m === i + 1 ? 0 : i + 1; sfx(x.m ? 'unlock' : 'close'); persist(); drawMoods(); if (x.m) anim.pop(moods.children[i]); } })));
    moodLab.textContent = cur ? MOODS[cur - 1].n : 'cum te simți?';
  };
  const moodLab = h('div', { class: 'sub', style: { textAlign: 'center', fontSize: '13px', marginTop: '-8px', marginBottom: '12px' } });
  const wEl = h('span', { class: 'vt-w' });
  const drawW = () => { const w = (jrE(date) || {}).w; wEl.replaceChildren(); if (w) wEl.append(h('span', { html: ic(wIcon(w.c), ''), style: { display: 'flex', width: '18px' } }), w.t + '° · ' + wTxt(w.c) + ' · ' + w.city); };
  const qBox = h('div', { class: 'vt-q' });
  const drawQ = () => { qBox.replaceChildren(h('small', {}, h('span', {}, isToday ? 'întrebarea zilei' : 'o întrebare'), h('button', { onclick: () => { qk++; drawQ(); } }, 'altă întrebare')), qOf(date, qk)); };
  const ta = h('textarea', { class: 'field vt-ta', style: { minHeight: '180px', height: '180px' }, placeholder: 'Scrie liber, doar pentru tine…', oninput: () => { clearTimeout(tm); tm = setTimeout(() => { get().t = ta.value; persist(); }, 450); }, onblur: () => box.flush() });
  ta.value = (e0 && e0.t) || '';
  const ph = h('div');
  const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async () => {
    const f = file.files[0]; if (!f) return;
    try {
      toast('Se încarcă poza…');
      const b = await shrinkImage(f), p = '/Pictures/Jurnal/jurnal-' + date + '-' + Date.now().toString(36) + '.jpg';
      await api('/file?path=' + enc(p), { method: 'PUT', body: b });
      get().p = p; persist(); drawPh(); toast('Poza a fost adăugată.');
    } catch (er) { toast('Nu am putut urca poza. ' + (er.message || '')); }
    file.value = '';
  } });
  const drawPh = () => {
    const p = (jrE(date) || {}).p;
    ph.replaceChildren(p
      ? h('div', { class: 'vt-ph' }, h('img', { src: fileUrl(p), alt: 'fotografia zilei', onclick: () => openFile(p) }), h('button', { 'aria-label': 'scoate poza', html: ic('x', ''), onclick: () => { get().p = null; persist(); drawPh(); } }))
      : h('button', { class: 'btn', style: { marginTop: '10px', minHeight: '46px', width: '100%' }, onclick: () => file.click() }, '+ adaugă o fotografie'));
  };
  box.append(h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', margin: '0 0 12px' } }, h('div', { style: { fontSize: '20px', fontWeight: 300 } }, dayLong(date)), wEl), moods, moodLab, qBox, ta, ph, file);
  drawMoods(); drawW(); drawQ(); drawPh();
  box.flush = () => { clearTimeout(tm); const cur = (jrE(date) || {}).t || ''; if (ta.value !== cur) { get().t = ta.value; persist(); } };
  return box;
}
function jrOpen(date) {
  layer((el, close) => {
    const ed = jrEditor(date);
    el._onclose = () => ed.flush();
    el.append(h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'JURNAL'), h('div', { class: 'app-title' }, pd(date).getDate() + ' ' + MONTHS[pd(date).getMonth()])), h('div', { class: 'app-body' }, ed), appbar([{ icon: 'back', label: 'înapoi', run: close }]));
  }, 'vt-lay');
}

async function jrExport() {
  const ents = Object.entries(JR.data.e).sort((a, b) => a[0].localeCompare(b[0]));
  if (!ents.length) return toast('Jurnalul e gol: nu e nimic de exportat.');
  const md = '# Jurnal\n\n' + ents.map(([d, e]) => '## ' + dayLong(d) + (e.m ? ' · ' + MOODS[e.m - 1].n : '') + '\n\n' + (e.t || '') + (e.p ? '\n\n![](' + e.p + ')' : '') + '\n').join('\n');
  try { await api('/file?path=' + enc('/Documents/Jurnal.md'), { method: 'PUT', body: md }); sfx('notify'); toast('Exportat: /Documents/Jurnal.md (' + ents.length + ' intrări)'); }
  catch (e) { toast('Nu s-a putut exporta. ' + (e.message || '')); }
}

function jrBuild(el, st) {
  const pageA = h('div'), pageB = h('div'), pageC = h('div');
  const state = { y: new Date().getFullYear(), m: new Date().getMonth(), q: '', mood: 0 };
  let edA = null, tmr = 0;
  const renderA = () => { edA && edA.flush(); edA = jrEditor(today()); pageA.replaceChildren(edA); };
  const monthNav = () => h('div', { class: 'vt-nav' },
    h('button', { 'aria-label': 'luna trecută', onclick: () => { state.m--; if (state.m < 0) { state.m = 11; state.y--; } renderB(); } }, '‹'),
    h('b', {}, MONTHS[state.m] + ' ' + state.y),
    h('button', { 'aria-label': 'luna viitoare', onclick: () => { state.m++; if (state.m > 11) { state.m = 0; state.y++; } renderB(); } }, '›'));
  function renderB() {
    pageB.replaceChildren(monthNav());
    const grid = h('div', { class: 'vt-cal' }, ...DS.slice(1).concat(DS[0]).map(d => h('div', { class: 'h' }, d)));
    const first = new Date(state.y, state.m, 1), off = (first.getDay() + 6) % 7, dim = new Date(state.y, state.m + 1, 0).getDate();
    for (let i = 0; i < off; i++) grid.append(h('button', { class: 'z', 'aria-hidden': 'true' }));
    const cnt = [0, 0, 0, 0, 0, 0]; let n = 0;
    for (let d = 1; d <= dim; d++) {
      const key = state.y + '-' + pad(state.m + 1) + '-' + pad(d), e = jrE(key), fut = key > today();
      if (e) { n++; cnt[e.m || 0]++; }
      const mc = e && e.m ? MOODS[e.m - 1].c : null;
      grid.append(h('button', { class: (e ? 'e ' : '') + (key === today() ? 't ' : '') + (fut ? 'f' : ''), style: mc ? { background: mc } : e ? { background: '#888' } : null, 'aria-label': dayLong(key), onclick: () => { if (fut) { toast('Ziua asta n-a venit încă.'); return; } jrOpen(key); } }, String(d)));
    }
    pageB.append(h('div', { class: 'vt-card' }, grid));
    const ago = (() => { const d = pd(today()); d.setFullYear(d.getFullYear() - 1); return ymd(d); })(), ea = jrE(ago);
    pageB.append(ea
      ? h('div', { class: 'vt-ago', onclick: () => jrOpen(ago) }, ea.m ? h('div', { class: 'fc', style: { color: MOODS[ea.m - 1].c }, html: face(ea.m) }) : null, h('div', {}, h('small', {}, 'acum un an · ' + dayLong(ago)), h('p', {}, ea.t || '(fără text)')))
      : h('div', { class: 'vt-ago' }, h('div', { class: 'fc', style: { color: 'var(--sub)' }, html: ic('v_cal', '') }), h('div', {}, h('small', {}, 'acum un an'), h('p', { style: { color: 'var(--sub)' } }, 'Nu ai scris în ziua asta anul trecut. Ce scrii azi vei regăsi aici peste un an.'))));
    {
      const all = Object.entries(JR.data.e); let words = 0; for (const [, e] of all) words += (e.t || '').trim().split(/\s+/).filter(Boolean).length;
      let best = 0, run = 0, prev = null; for (const k of all.map(x => x[0]).sort()) { run = prev && ymd(addDays(pd(prev), 1)) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; }
      let cur = 0, dd = pd(JR.data.e[today()] ? today() : ymd(addDays(new Date(), -1))); while (JR.data.e[ymd(dd)]) { cur++; dd = addDays(dd, -1); }
      if (all.length) pageB.append(h('div', { class: 'vt-card' }, h('h4', {}, 'în total'), h('div', { class: 'vt-stat' },
        h('div', {}, h('b', {}, String(all.length)), h('span', {}, 'intrări')), h('div', {}, h('b', {}, String(cur)), h('span', {}, 'zile la rând')), h('div', {}, h('b', {}, String(words)), h('span', {}, 'cuvinte'))),
        h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '8px' } }, 'cea mai lungă serie: ' + best + (best === 1 ? ' zi' : ' zile'))));
    }
    if (n) {
      pageB.append(h('div', { class: 'vt-card' }, h('h4', {}, n + (n === 1 ? ' intrare în ' : ' intrări în ') + MONTHS[state.m]),
        h('div', { class: 'vt-dist' }, ...[1, 2, 3, 4, 5].map(k => h('i', { style: { flex: String(cnt[k] || 0), background: MOODS[k - 1].c } })))));
    } else pageB.append(emptyState({ icon: 'v_pen', title: 'o lună goală', text: 'Încă nu ai scris nimic în ' + MONTHS[state.m] + '. O singură propoziție pe zi ajunge.', color: '#d80073', action: { label: 'scrie azi', run: () => goPage(st, 0) } }));
    anim.stagger(grid, 'button');
  }
  function renderC() {
    const q = state.q.trim().toLowerCase();
    const all = Object.entries(JR.data.e).sort((a, b) => b[0].localeCompare(a[0])).filter(([d, e]) => (!state.mood || e.m === state.mood) && (!q || (e.t || '').toLowerCase().includes(q) || dayLong(d).includes(q)));
    pageC.replaceChildren(h('input', { class: 'field', placeholder: 'caută în jurnal…', value: state.q, oninput: e => { state.q = e.target.value; clearTimeout(tmr); tmr = setTimeout(() => { const pos = e.target.selectionStart; renderC(); const f = pageC.querySelector('input'); f.focus(); f.setSelectionRange(pos, pos); }, 250); } }),
      h('div', { class: 'vt-chips', style: { marginTop: '8px' } }, h('button', { class: 'vt-chip' + (!state.mood ? ' on' : ''), onclick: () => { state.mood = 0; renderC(); } }, 'toate'),
        ...MOODS.map((m, i) => h('button', { class: 'vt-chip' + (state.mood === i + 1 ? ' on' : ''), style: state.mood === i + 1 ? { background: m.c, color: '#111' } : null, 'aria-label': m.n, onclick: () => { state.mood = state.mood === i + 1 ? 0 : i + 1; renderC(); } }, h('span', { html: face(i + 1), style: { display: 'flex', width: '22px', height: '22px' } })))));
    const box = h('div');
    if (!all.length) box.append(emptyState({ icon: q || state.mood ? 'search' : 'v_pen', title: q || state.mood ? 'nimic găsit' : 'jurnalul e gol', text: q || state.mood ? 'Nicio intrare nu se potrivește.' : 'Prima intrare e o propoziție despre azi.', color: '#d80073', action: q || state.mood ? null : { label: 'scrie azi', run: () => goPage(st, 0) } }));
    for (const [d, e] of all.slice(0, 200)) box.append(h('div', { class: 'vt-res', onclick: () => jrOpen(d) }, e.m ? h('div', { class: 'fc', style: { color: MOODS[e.m - 1].c }, html: face(e.m) }) : h('div', { class: 'fc', style: { color: 'var(--sub)' }, html: ic('v_pen', '') }), h('div', { class: 'm' }, h('b', {}, dayLong(d) + ' ' + d.slice(0, 4)), h('span', {}, e.t || (e.p ? 'fotografie' : '—')))));
    pageC.append(box); anim.stagger(box);
  }
  let rt = 0;
  jrUI = { refresh() { clearTimeout(rt); rt = setTimeout(() => { renderB(); if (!pageC.contains(document.activeElement)) renderC(); }, 400); } };
  st.full = () => { renderA(); renderB(); renderC(); };
  JR.subs.push(st.full);
  st.pv = pivot('JURNAL', [{ title: 'azi', el: pageA }, { title: 'calendar', el: pageB, onShow: renderB }, { title: 'căutare', el: pageC, onShow: renderC }]);
  st.flush = () => edA && edA.flush();
  el.append(st.pv, appbar([{ icon: 'v_pen', label: 'azi', run: () => goPage(st, 0) }, { icon: 'v_cal', label: 'calendar', run: () => goPage(st, 1) }, { icon: 'search', label: 'caută', run: () => goPage(st, 2) }, { icon: 'download', label: 'exportă', run: jrExport }]));
}

register({
  id: 'jurnal', name: 'Jurnal', icon: 'v_pen', color: '#d80073',
  build: jrBuild,
  show(el, st) { st.full(); JR.load(); },
  hide(el, st) { st.flush && st.flush(); JR.flush(); },
  live: jrTile,
});

async function jrTile(L, again) {
  if (!L.loaded && !again) { L.loaded = 1; const t0 = JR.data._t; JR.load().then(() => { L.loaded = 0; if (JR.data._t !== t0) jrTile(L, true); }); }
  const keys = Object.keys(JR.data.e).sort(), tk = today();
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; return; }
  const w = L.size === 'w', x = JR.data.e[tk];
  let streak = 0, d = pd(x ? tk : ymd(addDays(new Date(), -1)));
  while (JR.data.e[ymd(d)]) { streak++; d = addDays(d, -1); }
  L.tile.querySelector('.badge').textContent = streak > 1 ? String(streak) : '';
  const faces = MOODS.map((m, i) => {
    const on = x && x.m === i + 1;
    const b = h('button', { class: 'vt-wb vt-wcw' + (on ? ' on' : ''), 'aria-label': 'azi mă simt ' + m.n, style: { width: '44px', height: '44px', color: on ? m.c : '#fff', padding: '3px' }, html: face(i + 1, on ? m.c : '#fff'), onclick: e => {
      e.stopPropagation(); vibrate(12);
      const en = (JR.data.e[tk] = JR.data.e[tk] || { m: 0, t: '', ts: Date.now() });
      en.m = en.m === i + 1 ? 0 : i + 1;
      if (!en.m && !en.t && !en.p) delete JR.data.e[tk];
      JR.save(); JR.subs.forEach(f => { try { f(); } catch { /* nu e deschis */ } });
      anim.pop(b); jrTile(L);
    } });
    return b;
  });
  const txt = x && x.t ? h('div', { class: 'clip', style: { fontSize: '14px', fontWeight: 300, WebkitLineClamp: w ? 2 : 3 } }, x.t)
    : h('div', { style: { fontSize: w ? '15px' : '14px', fontWeight: 300, lineHeight: 1.25, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: w ? 2 : 3, overflow: 'hidden' } }, qOf(tk));
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:8px 10px 26px 12px;text-align:left';
  L.front.replaceChildren(...[h('div', { style: { fontSize: '12px', opacity: .85, marginBottom: '2px' } }, x ? (x.m ? 'azi te simți ' + MOODS[x.m - 1].n : 'azi ai scris') : 'cum te simți azi?'), w ? txt : null,
    h('div', { style: { display: w ? 'flex' : 'grid', gridTemplateColumns: 'repeat(3,1fr)', justifyContent: 'space-between', justifyItems: 'center', gap: '2px', marginTop: 'auto' } }, ...faces)].filter(Boolean));
  if (!w) faces.forEach(b => { b.style.width = '42px'; b.style.height = '42px'; });
}

})();
