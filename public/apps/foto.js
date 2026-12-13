'use strict';
// Foto — editor de poze: decupare, rotire, îndreptare, ajustări, filtre, text.
// Previzualizare pe canvas la rezoluție redusă, randare la rezoluție plină la salvare. Expune window.mzEditPhoto(path).
(() => {

Object.assign(P, {
  ftcrop: '<path d="M7 2v15h15M2 7h15v15"/>',
  ftrot: '<path d="M4 9a8 8 0 1 1 1.500 8M4 4v5h5"/>',
  fttune: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ftfilt: '<circle cx="9" cy="9" r="6"/><circle cx="15" cy="9" r="6"/><circle cx="12" cy="15" r="6"/>',
  fttext: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  ftflipv: '<path d="M3 12h18M8 9l4-5 4 5zM8 15l4 5 4-5z"/>',
  ftfliph: '<path d="M12 3v18M9 8l-5 4 5 4zM15 8l5 4-5 4z"/>',
  ftrotl: '<path d="M4 4v6h6M4 10a8 8 0 1 1 2 6"/>',
  ftrotr: '<path d="M20 4v6h-6M20 10a8 8 0 1 0-2 6"/>',
  ftwand: '<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 12l.7 1.300 1.300.7-1.300.7-.7 1.300-.7-1.300-1.300-.7 1.300-.7z"/>',
});
P.upload = P.upload || '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>';

const IMG_RE = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const baseName = p => p.split('/').pop();
const dirName = p => p.slice(0, p.lastIndexOf('/')) || '/';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// =====================================================================
// FILTRE
// =====================================================================
// fs = saturație, con = contrast, bri = adaos, lift = ridicarea negrului, tint/sh/hi = culori adăugate (peste tot / în umbre / în lumini)
const FILTERS = [
  { id: 'orig', name: 'original' },
  { id: 'viu', name: 'viu', fs: 1.4, con: 1.12 },
  { id: 'apus', name: 'apus', fs: 1.15, con: 1.05, tint: [10, 3, -12], hi: [14, 6, -10] },
  { id: 'gheata', name: 'gheață', fs: 0.95, con: 1.05, tint: [-10, 2, 12], sh: [0, 6, 16] },
  { id: 'alb', name: 'alb-negru', fs: 0, con: 1.2 },
  { id: 'sepia', name: 'sepia', sep: true, con: 1.05 },
  { id: 'retro', name: 'retro', fs: 0.75, lift: 30, con: 0.95, tint: [12, 6, -8], sh: [6, 4, 0] },
  { id: 'dramatic', name: 'dramatic', fs: 0.75, con: 1.4, bri: -8 },
  { id: 'mat', name: 'mat', fs: 0.9, lift: 40, con: 0.88 },
  { id: 'cinema', name: 'cinema', fs: 1.05, con: 1.12, sh: [-14, 6, 18], hi: [20, 6, -18] },
];
function filterLuts(f) {
  if (!f || f.id === 'orig') return null;
  const L = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  const con = f.con ?? 1, bri = f.bri ?? 0, lift = f.lift ?? 0;
  for (let c = 0; c < 3; c++) for (let v = 0; v < 256; v++) {
    const t = v / 255;
    let x = lift + v * (255 - lift) / 255;
    x = (x - 128) * con + 128 + bri;
    if (f.tint) x += f.tint[c];
    if (f.sh) x += f.sh[c] * (1 - t);
    if (f.hi) x += f.hi[c] * t;
    L[c][v] = x;
  }
  return L;
}

// trecere pe pixeli: filtru (cu intensitate) → ajustări → saturație → vignetă. Funcționează și pe loc (src === dst).
function pixPass(data, w, h, A) {
  const f = A.f && A.f.id !== 'orig' ? A.f : null;
  const FL = f ? filterLuts(f) : null;
  const fs = f ? (f.fs ?? 1) : 1, sep = !!(f && f.sep), amt = A.amt ?? 1;
  const { br, co, sa, wa, vi } = A.adj;
  const lu = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  const g = Math.pow(2, -br / 70), cf = 1 + (co > 0 ? co / 80 : co / 110), wv = wa * 0.28;
  const hasU = br || co || wa;
  for (let v = 0; v < 256; v++) {
    let x = 255 * Math.pow(v / 255, g);
    x = (x - 128) * cf + 128;
    lu[0][v] = x + wv; lu[1][v] = x + wv * 0.1; lu[2][v] = x - wv;
  }
  const s = 1 + sa / 100, vg = vi / 100;
  const xx = new Float32Array(w);
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  if (vg) for (let x = 0; x < w; x++) { const d = (x - cx) / cx; xx[x] = d * d / 2; }
  const l0 = lu[0], l1 = lu[1], l2 = lu[2];
  const F0 = FL && FL[0], F1 = FL && FL[1], F2 = FL && FL[2];
  const doSat = s !== 1;
  let i = 0;
  for (let y = 0; y < h; y++) {
    let yy = 0;
    if (vg) { const d = (y - cy) / cy; yy = d * d / 2; }
    for (let x = 0; x < w; x++, i += 4) {
      let r = data[i], gg = data[i + 1], b = data[i + 2];
      if (f) {
        const r0 = r, g0 = gg, b0 = b;
        if (fs !== 1) { const l = 0.299 * r + 0.587 * gg + 0.114 * b; r = l + (r - l) * fs; gg = l + (gg - l) * fs; b = l + (b - l) * fs; }
        if (sep) { const nr = 0.393 * r + 0.769 * gg + 0.189 * b, ng = 0.349 * r + 0.686 * gg + 0.168 * b, nb = 0.272 * r + 0.534 * gg + 0.131 * b; r = nr; gg = ng; b = nb; }
        r = r < 0 ? 0 : r > 255 ? 255 : r; gg = gg < 0 ? 0 : gg > 255 ? 255 : gg; b = b < 0 ? 0 : b > 255 ? 255 : b;
        r = F0[r | 0]; gg = F1[gg | 0]; b = F2[b | 0];
        if (amt < 1) { r = r0 + (r - r0) * amt; gg = g0 + (gg - g0) * amt; b = b0 + (b - b0) * amt; }
      }
      if (hasU) { r = l0[r < 0 ? 0 : r > 255 ? 255 : r | 0]; gg = l1[gg < 0 ? 0 : gg > 255 ? 255 : gg | 0]; b = l2[b < 0 ? 0 : b > 255 ? 255 : b | 0]; }
      if (doSat) { const l = 0.299 * r + 0.587 * gg + 0.114 * b; r = l + (r - l) * s; gg = l + (gg - l) * s; b = l + (b - l) * s; }
      if (vg) {
        const t = xx[x] + yy - 0.18;
        if (t > 0) { const m = 1 - vg * 1.25 * t * t / 0.67; const k = m < 0 ? 0 : m; r *= k; gg *= k; b *= k; }
      }
      data[i] = r; data[i + 1] = gg; data[i + 2] = b; // Uint8ClampedArray rotunjește și limitează
    }
  }
}

// =====================================================================
// STIL
// =====================================================================
document.head.append(h('style', {}, `
.ft-body{padding:6px 16px 24px}
.ft-act{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin:6px 0 20px}
.ft-big{position:relative;height:104px;padding:12px 14px;text-align:left;color:#fff;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
.ft-big svg{position:absolute;right:12px;top:12px;width:34px;height:34px;opacity:.9;transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.ft-big:active svg{transform:scale(1.2) rotate(-8deg)}
.ft-big .a{font-size:22px;font-weight:300}.ft-big .b{font-size:12px;opacity:.85}
.ft-h4{font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin:6px 0 10px}
.ft-last{position:relative;aspect-ratio:16/9;max-height:300px;width:100%;max-width:560px;overflow:hidden;background:#151515;display:block;margin:0 0 6px}
.ft-last img{width:100%;height:100%;object-fit:cover;display:block}
.ft-lx{position:absolute;left:0;right:0;bottom:0;padding:34px 14px 12px;background:linear-gradient(transparent,rgba(0,0,0,.85));display:grid;gap:2px}
.ft-lx .a{font-size:20px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft-lx .b{font-size:12px;opacity:.8}
.ft-lb{display:inline-flex;align-items:center;gap:8px;margin-top:6px;font-size:14px;color:#fff;background:#d80073;padding:8px 12px;width:max-content;min-height:36px}
.ft-lb svg{width:18px;height:18px}
.ft-strip{display:grid;grid-auto-flow:column;grid-auto-columns:76px;gap:4px;overflow-x:auto;scrollbar-width:none}
.ft-strip::-webkit-scrollbar{display:none}
.tile .ft-wb{height:40px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.2);color:#fff;border:0;font-size:14px;transition:transform .15s}
.tile .ft-wb:active{transform:scale(.92)}
.tile .ft-wb svg{width:18px;height:18px}
.ft-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:4px}
.ft-th{position:relative;aspect-ratio:1;background:#151515;overflow:hidden;display:block}
.ft-th img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .4s cubic-bezier(.2,.8,.2,1)}
.ft-th:active img{transform:scale(1.07)}
.ft-th.dir{display:grid;place-items:center;background:var(--accent);color:#fff}
.ft-th.dir svg{width:36px;height:36px}
.ft-th.dir span{position:absolute;left:6px;right:6px;bottom:5px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ft-path{display:flex;align-items:center;gap:8px;margin-bottom:10px;min-height:44px}
.ft-path .t{flex:1;font-size:18px;font-weight:300;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* editor */
.ft-ed{background:#000;color:#fff}
.ft-top{flex:none;display:flex;align-items:center;gap:8px;padding:34px 10px 6px 8px;min-height:56px}
@media (min-width:900px){.ft-top{padding-top:10px}}
.ft-top .nm{flex:1;min-width:0;font-size:15px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ft-top .btn{min-height:44px}
.ft-stage{flex:1;min-height:0;position:relative;overflow:hidden;background:#0b0b0b;touch-action:none}
.ft-box{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);box-shadow:0 4px 24px rgba(0,0,0,.6)}
.ft-box canvas{display:block;width:100%;height:100%}
.ft-grid3{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .2s;background:
  linear-gradient(90deg,transparent 33%,rgba(255,255,255,.45) 33%,rgba(255,255,255,.45) calc(33% + 1px),transparent calc(33% + 1px),transparent 66%,rgba(255,255,255,.45) 66%,rgba(255,255,255,.45) calc(66% + 1px),transparent calc(66% + 1px)),
  linear-gradient(transparent 33%,rgba(255,255,255,.45) 33%,rgba(255,255,255,.45) calc(33% + 1px),transparent calc(33% + 1px),transparent 66%,rgba(255,255,255,.45) 66%,rgba(255,255,255,.45) calc(66% + 1px),transparent calc(66% + 1px))}
.ft-grid3.on{opacity:1}
.ft-crop{position:absolute;inset:0;touch-action:none}
.ft-cr{position:absolute;box-shadow:0 0 0 9999px rgba(0,0,0,.6);outline:1.5px solid #fff;touch-action:none}
.ft-cr::before,.ft-cr::after{content:'';position:absolute;inset:0;pointer-events:none;background:
  linear-gradient(90deg,transparent calc(33.3% - .5px),rgba(255,255,255,.4) calc(33.3% - .5px),rgba(255,255,255,.4) calc(33.3% + .5px),transparent calc(33.3% + .5px),transparent calc(66.6% - .5px),rgba(255,255,255,.4) calc(66.6% - .5px),rgba(255,255,255,.4) calc(66.6% + .5px),transparent calc(66.6% + .5px))}
.ft-cr::after{background:linear-gradient(transparent calc(33.3% - .5px),rgba(255,255,255,.4) calc(33.3% - .5px),rgba(255,255,255,.4) calc(33.3% + .5px),transparent calc(33.3% + .5px),transparent calc(66.6% - .5px),rgba(255,255,255,.4) calc(66.6% - .5px),rgba(255,255,255,.4) calc(66.6% + .5px),transparent calc(66.6% + .5px))}
.ft-hd{position:absolute;width:44px;height:44px;touch-action:none}
.ft-hd::after{content:'';position:absolute;background:#fff}
.ft-hd.c::after{width:22px;height:22px;background:none;border:3px solid #fff}
.ft-hd.tl{left:-22px;top:-22px}.ft-hd.tl::after{left:16px;top:16px;border-right:0;border-bottom:0}
.ft-hd.tr{right:-22px;top:-22px}.ft-hd.tr::after{right:16px;top:16px;border-left:0;border-bottom:0}
.ft-hd.bl{left:-22px;bottom:-22px}.ft-hd.bl::after{left:16px;bottom:16px;border-right:0;border-top:0}
.ft-hd.br{right:-22px;bottom:-22px}.ft-hd.br::after{right:16px;bottom:16px;border-left:0;border-top:0}
.ft-hd.e::after{border:0}
.ft-hd.t{left:50%;top:-22px;margin-left:-22px}.ft-hd.t::after{left:11px;top:19px;width:22px;height:4px}
.ft-hd.b{left:50%;bottom:-22px;margin-left:-22px}.ft-hd.b::after{left:11px;bottom:19px;width:22px;height:4px}
.ft-hd.l{top:50%;left:-22px;margin-top:-22px}.ft-hd.l::after{top:11px;left:19px;width:4px;height:22px}
.ft-hd.r{top:50%;right:-22px;margin-top:-22px}.ft-hd.r::after{top:11px;right:19px;width:4px;height:22px}
.ft-tsel{position:absolute;outline:1.5px dashed var(--accent);pointer-events:none}
.ft-panel{flex:none;background:#111;border-top:1px solid #222}
.ft-tool{min-height:112px;max-height:min(240px,34vh);overflow-y:auto;padding:10px 16px 6px;overscroll-behavior:contain}
.ft-tabs{display:flex;justify-content:space-around;padding:2px 4px calc(4px + env(safe-area-inset-bottom));background:#0a0a0a}
.ft-tabs button{flex:1;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;text-transform:lowercase;opacity:.6;transition:opacity .2s,color .2s;position:relative}
.ft-tabs button svg{width:22px;height:22px;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.ft-tabs button.on{opacity:1;color:var(--accent)}
.ft-tabs button.on svg{transform:translateY(-2px) scale(1.12)}
.ft-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}
.ft-chips::-webkit-scrollbar{display:none}
.ft-chip{flex:none;min-width:64px;height:44px;padding:0 16px;border:1.5px solid #444;font-size:15px;text-transform:lowercase;display:grid;place-items:center;transition:background .15s,border-color .15s}
.ft-chip.on{background:var(--accent);border-color:var(--accent)}
.ft-chip:active{transform:scale(.95)}
.ft-hint{font-size:12px;color:#888;margin-top:2px}
.ft-rowb{display:flex;gap:10px;align-items:center;margin-bottom:6px}
.ft-rb{width:48px;height:48px;border-radius:50%;border:1.5px solid #555;display:grid;place-items:center;flex:none;transition:transform .1s,background .15s}
.ft-rb svg{width:24px;height:24px}
.ft-rb:active{background:var(--accent);border-color:var(--accent);transform:scale(.9)}
.ft-sl{display:grid;grid-template-columns:96px 1fr 44px;align-items:center;gap:8px;min-height:44px}
.ft-sl .l{font-size:14px;color:#ccc;text-transform:lowercase}
.ft-sl .v{font-size:13px;text-align:right;color:var(--accent);font-variant-numeric:tabular-nums}
.ft-sl input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:transparent;margin:0;touch-action:pan-y}
.ft-sl input[type=range]::-webkit-slider-runnable-track{height:3px;background:#555}
.ft-sl input[type=range]::-moz-range-track{height:3px;background:#555}
.ft-sl input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:var(--accent);margin-top:-11.5px;border:0}
.ft-sl input[type=range]::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:var(--accent);border:0}
.ft-fl{display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}
.ft-fl::-webkit-scrollbar{display:none}
.ft-f{flex:none;width:76px;text-align:center;font-size:11px;text-transform:lowercase;color:#bbb}
.ft-f canvas{width:76px;height:76px;display:block;border:2px solid transparent;background:#222;transition:border-color .15s,transform .2s}
.ft-f.on canvas{border-color:var(--accent);transform:translateY(-2px)}
.ft-f.on{color:#fff}
.ft-f span{display:block;margin-top:3px;height:16px}
.ft-sw{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0}
.ft-sw i{width:36px;height:36px;border-radius:50%;border:2px solid #666;display:block;transition:transform .15s}
.ft-sw i.on{border-color:#fff;transform:scale(1.18)}
.ft-busy{position:absolute;inset:0;z-index:30;background:rgba(0,0,0,.7);display:grid;place-items:center;align-content:center;gap:6px;font-size:16px}
@media (min-width:900px){.ft-tool{max-height:none}.ft-ed .ft-panel{display:grid;grid-template-columns:1fr}}
`));

// =====================================================================
// MOTORUL EDITORULUI
// =====================================================================
const SWATCH = ['#ffffff', '#000000', '#e51400', '#fa6800', '#e3c800', '#60a917', '#1ba1e2', '#d80073'];
const RATIOS = [['liber', 0], ['1:1', 1], ['4:3', 4 / 3], ['16:9', 16 / 9], ['3:4', 3 / 4], ['9:16', 9 / 16]];

function slider({ label, min, max, step = 1, val, fmt = v => String(Math.round(v)), oninput, onstart, onend }) {
  const v = h('div', { class: 'v' }, fmt(val));
  const inp = h('input', { type: 'range', min, max, step, value: val });
  inp.addEventListener('input', () => { v.textContent = fmt(+inp.value); oninput(+inp.value); });
  if (onstart) inp.addEventListener('pointerdown', onstart);
  if (onend) for (const ev of ['pointerup', 'pointercancel', 'change']) inp.addEventListener(ev, onend);
  const reset = () => { inp.value = Number(inp.dataset.def ?? 0); inp.dispatchEvent(new Event('input')); onend && onend(); };
  inp.dataset.def = (min < 0 && max > 0) || min === 0 ? 0 : min;
  let lt = 0;
  const lab = h('div', { class: 'l', onclick: () => { const n = Date.now(); if (n - lt < 350) reset(); lt = n; } }, label);
  const el = h('div', { class: 'ft-sl' }, lab, inp, v);
  el.set = x => { inp.value = x; v.textContent = fmt(x); };
  return el;
}

function openEditor({ path, file, name, onSaved }) {
  layer((el, close) => {
    el.classList.add('ft-ed');
    const S = {
      img: null, small: null, sw: 0, sh: 0, rot: 0, fx: false, fy: false, ang: 0,
      crop: { x: 0, y: 0, w: 1, h: 1 }, adj: { br: 0, co: 0, sa: 0, wa: 0, vi: 0 },
      flt: FILTERS[0], amt: 1, texts: [], sel: -1, tab: 'crop', ar: 0, arFlip: false, dirty: false, ratioLabel: 'liber',
    };
    const canvas = h('canvas');
    const cx = canvas.getContext('2d');
    const grid3 = h('div', { class: 'ft-grid3' });
    const cropLayer = h('div', { class: 'ft-crop', style: { display: 'none' } });
    const tsel = h('div', { class: 'ft-tsel', style: { display: 'none' } });
    const box = h('div', { class: 'ft-box' }, canvas, grid3, cropLayer, tsel);
    const stage = h('div', { class: 'ft-stage' }, box);
    const tool = h('div', { class: 'ft-tool' });
    const geo = document.createElement('canvas'); // geometria (decupată, rotită) la rezoluția de previzualizare
    const gx = geo.getContext('2d', { willReadFrequently: true });
    let geoData = null, outData = null;
    let alive = true;

    // ---- geometrie ----
    const dims = () => (S.rot % 2) ? { bw: S.sh, bh: S.sw } : { bw: S.sw, bh: S.sh };
    const zoom = () => { const { bw, bh } = dims(), a = Math.abs(S.ang) * Math.PI / 180; return Math.cos(a) + Math.sin(a) * Math.max(bw / bh, bh / bw); };
    function drawGeo(ctx, src, k, c) {
      const { bw, bh } = dims();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.setTransform(k, 0, 0, k, -c.x * bw * k, -c.y * bh * k);
      ctx.translate(bw / 2, bh / 2);
      ctx.rotate(S.ang * Math.PI / 180);
      const z = zoom(); ctx.scale(z, z);
      ctx.rotate(S.rot * Math.PI / 2);
      ctx.scale(S.fx ? -1 : 1, S.fy ? -1 : 1);
      // src poate fi o versiune redusă: o aducem la dimensiunile originale
      ctx.drawImage(src, -S.sw / 2, -S.sh / 2, S.sw, S.sh);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    const cropNow = () => S.tab === 'crop' ? { x: 0, y: 0, w: 1, h: 1 } : S.crop;
    let PV = 900;
    function renderGeo() {
      if (!S.small || !alive) return;
      const { bw, bh } = dims(), c = cropNow();
      const k = PV / Math.max(bw * c.w, bh * c.h);
      const gw = Math.max(2, Math.round(bw * c.w * k)), gh = Math.max(2, Math.round(bh * c.h * k));
      if (geo.width !== gw || geo.height !== gh) { geo.width = gw; geo.height = gh; }
      const need = Math.max(S.sw, S.sh) * k * 1.25; // pixeli necesari din sursă
      drawGeo(gx, need <= Math.max(S.small.width, S.small.height) ? S.small : S.img, k, c);
      geoData = gx.getImageData(0, 0, gw, gh);
      if (canvas.width !== gw || canvas.height !== gh) { canvas.width = gw; canvas.height = gh; outData = null; fit(); }
      renderPix();
    }
    function renderPix() {
      if (!geoData) return;
      const A = { f: S.flt, amt: S.amt, adj: S.adj };
      const idle = S.flt.id === 'orig' && !S.adj.br && !S.adj.co && !S.adj.sa && !S.adj.wa && !S.adj.vi;
      if (idle) cx.putImageData(geoData, 0, 0);
      else {
        if (!outData || outData.width !== geoData.width || outData.height !== geoData.height) outData = new ImageData(geoData.width, geoData.height);
        outData.data.set(geoData.data);
        pixPass(outData.data, outData.width, outData.height, A);
        cx.putImageData(outData, 0, 0);
      }
      if (S.tab !== 'crop') drawTexts(cx, canvas.width, canvas.height, true);
      updateTsel();
    }
    let pend = 0;
    const req = what => { pend = Math.max(pend, what === 'geo' ? 2 : 1); if (req.t) return; req.t = requestAnimationFrame(() => { req.t = 0; if (!alive) return; const p = pend; pend = 0; if (p === 2) renderGeo(); else renderPix(); }); };

    // ---- text ----
    function drawTexts(ctx, W, H, store) {
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      S.texts.forEach(t => {
        const fs = t.size * H;
        ctx.font = `${t.bold ? '700' : '400'} ${fs}px "Segoe UI", system-ui, sans-serif`;
        const lines = t.t.split('\n'), lh = fs * 1.15;
        let mw = 0;
        lines.forEach((ln, i) => {
          const y = t.y * H + (i - (lines.length - 1) / 2) * lh, x = t.x * W;
          ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.1; ctx.strokeStyle = t.color === '#000000' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.5)';
          ctx.strokeText(ln, x, y); ctx.fillStyle = t.color; ctx.fillText(ln, x, y);
          mw = Math.max(mw, ctx.measureText(ln).width);
        });
        if (store) t.bb = { x: t.x - mw / 2 / W, y: t.y - lines.length * lh / 2 / H, w: mw / W, h: lines.length * lh / H };
      });
      ctx.restore();
    }
    function updateTsel() {
      const t = S.texts[S.sel];
      if (S.tab !== 'text' || !t || !t.bb) { tsel.style.display = 'none'; return; }
      const r = box.getBoundingClientRect(), w = r.width, hh = r.height;
      Object.assign(tsel.style, { display: 'block', left: (t.bb.x * w - 6) + 'px', top: (t.bb.y * hh - 4) + 'px', width: (t.bb.w * w + 12) + 'px', height: (t.bb.h * hh + 8) + 'px' });
    }

    // ---- potrivire în scenă ----
    function fit() {
      const sw = stage.clientWidth, sh = stage.clientHeight;
      if (!sw || !sh || !canvas.width) return;
      const pad = S.tab === 'crop' ? 30 : 12;
      const s = Math.min((sw - pad * 2) / canvas.width, (sh - pad * 2) / canvas.height);
      box.style.width = Math.max(40, canvas.width * s) + 'px'; box.style.height = Math.max(40, canvas.height * s) + 'px';
      PV = clamp(Math.round(Math.max(canvas.width * s, canvas.height * s) * (devicePixelRatio || 1)), 520, 1100);
      positionCrop(); updateTsel();
    }
    const ro = new ResizeObserver(() => { const old = PV; fit(); if (PV !== old) req('geo'); });
    ro.observe(stage);

    // ---- decupare ----
    const cr = h('div', { class: 'ft-cr' });
    const HANDLES = ['tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r'];
    const hds = {};
    for (const n of HANDLES) { hds[n] = h('div', { class: 'ft-hd ' + (n.length === 2 ? 'c ' : 'e ') + n, 'data-h': n }); cr.append(hds[n]); }
    cropLayer.append(cr);
    let C = { ...S.crop };
    const nratio = () => { const { bw, bh } = dims(); const a = S.ar ? (S.arFlip && S.ar !== 1 ? 1 / S.ar : S.ar) : 0; return a ? a * bh / bw : 0; };
    function positionCrop() {
      const w = box.clientWidth, hh = box.clientHeight;
      Object.assign(cr.style, { left: C.x * w + 'px', top: C.y * hh + 'px', width: C.w * w + 'px', height: C.h * hh + 'px' });
      const lock = !!S.ar;
      for (const n of ['t', 'b', 'l', 'r']) hds[n].style.display = lock ? 'none' : '';
    }
    function setRatio(a) {
      if (a && S.ar === a && a !== 1) S.arFlip = !S.arFlip; else { S.ar = a; S.arFlip = false; }
      const nr = nratio();
      if (nr) {
        let w = 1, hh = 1 / nr; if (hh > 1) { hh = 1; w = nr; }
        w *= 0.92; hh *= 0.92;
        C = { x: (1 - w) / 2, y: (1 - hh) / 2, w, h: hh };
      }
      S.dirty = true; positionCrop(); renderTool();
    }
    let drag = null;
    cropLayer.addEventListener('pointerdown', e => {
      const hd = e.target.closest('.ft-hd');
      const r = box.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const inside = px >= C.x && px <= C.x + C.w && py >= C.y && py <= C.y + C.h;
      if (!hd && !inside) return;
      e.preventDefault();
      try { cropLayer.setPointerCapture(e.pointerId); } catch { /* ok */ }
      drag = { id: e.pointerId, mode: hd ? hd.dataset.h : 'move', px, py, C0: { ...C }, r };
    });
    cropLayer.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const r = drag.r;
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const dx = px - drag.px, dy = py - drag.py, c0 = drag.C0, MIN = 0.06;
      let { x, y, w, h: hh } = c0;
      const m = drag.mode, nr = nratio();
      if (m === 'move') { x = clamp(c0.x + dx, 0, 1 - c0.w); y = clamp(c0.y + dy, 0, 1 - c0.h); }
      else if (nr && m.length === 2) {
        const ax = m.includes('l') ? c0.x + c0.w : c0.x, ay = m.includes('t') ? c0.y + c0.h : c0.y;
        const mx = clamp(m.includes('l') ? c0.x + dx : c0.x + c0.w + dx, 0, 1), my = clamp(m.includes('t') ? c0.y + dy : c0.y + c0.h + dy, 0, 1);
        let nw = Math.abs(mx - ax), nh = Math.abs(my - ay);
        if (nw / nr > nh) nh = nw / nr; else nw = nh * nr;
        const maxW = m.includes('l') ? ax : 1 - ax, maxH = m.includes('t') ? ay : 1 - ay;
        const sc = Math.min(1, maxW / nw, maxH / nh); nw *= sc; nh *= sc;
        if (nw < MIN) { nw = MIN; nh = MIN / nr; }
        x = m.includes('l') ? ax - nw : ax; y = m.includes('t') ? ay - nh : ay; w = nw; hh = nh;
      } else {
        if (m.includes('l')) { const nx = clamp(c0.x + dx, 0, c0.x + c0.w - MIN); w = c0.x + c0.w - nx; x = nx; }
        if (m.includes('r')) w = clamp(c0.w + dx, MIN, 1 - c0.x);
        if (m.includes('t')) { const ny = clamp(c0.y + dy, 0, c0.y + c0.h - MIN); hh = c0.y + c0.h - ny; y = ny; }
        if (m.includes('b')) hh = clamp(c0.h + dy, MIN, 1 - c0.y);
      }
      C = { x, y, w, h: hh }; S.dirty = true; positionCrop();
    });
    const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
    cropLayer.addEventListener('pointerup', endDrag); cropLayer.addEventListener('pointercancel', endDrag);

    // ---- text: tragere pe imagine ----
    let tdrag = null;
    box.addEventListener('pointerdown', e => {
      if (S.tab !== 'text' || !S.texts.length) return;
      const r = box.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      let best = -1, bd = 1e9;
      S.texts.forEach((t, i) => {
        const bb = t.bb || { x: t.x, y: t.y, w: 0, h: 0 };
        const dx = Math.max(bb.x - px, 0, px - (bb.x + bb.w)), dy = Math.max(bb.y - py, 0, py - (bb.y + bb.h));
        const d = Math.hypot(dx * r.width, dy * r.height);
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0 || bd > 36) return;
      e.preventDefault();
      S.sel = best; renderTool();
      try { box.setPointerCapture(e.pointerId); } catch { /* ok */ }
      tdrag = { id: e.pointerId, px, py, x0: S.texts[best].x, y0: S.texts[best].y, r };
      updateTsel();
    });
    box.addEventListener('pointermove', e => {
      if (!tdrag || e.pointerId !== tdrag.id) return;
      const t = S.texts[S.sel]; if (!t) return;
      t.x = clamp(tdrag.x0 + (e.clientX - tdrag.r.left) / tdrag.r.width - tdrag.px, 0, 1);
      t.y = clamp(tdrag.y0 + (e.clientY - tdrag.r.top) / tdrag.r.height - tdrag.py, 0, 1);
      S.dirty = true; req('pix');
    });
    const tEnd = e => { if (tdrag && e.pointerId === tdrag.id) tdrag = null; };
    box.addEventListener('pointerup', tEnd); box.addEventListener('pointercancel', tEnd);

    // ---- panou de unelte ----
    const tabsDef = [['crop', 'decupare', 'ftcrop'], ['rot', 'rotire', 'ftrot'], ['adj', 'ajustări', 'fttune'], ['flt', 'filtre', 'ftfilt'], ['text', 'text', 'fttext']];
    const tabsEl = h('div', { class: 'ft-tabs' });
    const tabBtn = {};
    for (const [id, nm, icn] of tabsDef) {
      tabBtn[id] = h('button', { onclick: () => setTab(id), html: ic(icn) + '<span>' + nm + '</span>' });
      tabsEl.append(tabBtn[id]);
    }
    function setTab(id) {
      if (S.tab === 'crop' && id !== 'crop') {
        // aplică decuparea
        S.crop = { ...C };
      }
      const wasCrop = S.tab === 'crop';
      S.tab = id; grid3.classList.remove('on');
      if (id === 'crop') { C = { ...S.crop }; }
      cropLayer.style.display = id === 'crop' ? 'block' : 'none';
      for (const k in tabBtn) tabBtn[k].classList.toggle('on', k === id);
      renderTool();
      if (wasCrop || id === 'crop') { renderGeo(); fit(); } else { req('pix'); }
      positionCrop(); updateTsel();
    }
    function renderTool() {
      const st = tool.scrollTop;
      tool.replaceChildren();
      if (S.tab === 'crop') {
        const chips = h('div', { class: 'ft-chips' });
        for (const [nm, a] of RATIOS) {
          const on = S.ar === a;
          chips.append(h('button', { class: 'ft-chip' + (on ? ' on' : ''), onclick: () => { if (!a) { S.ar = 0; S.arFlip = false; S.dirty = true; positionCrop(); renderTool(); } else setRatio(a); } },
            on && a && a !== 1 && S.arFlip ? (nm.split(':').reverse().join(':')) : nm));
        }
        chips.append(h('button', { class: 'ft-chip', onclick: () => { S.ar = 0; C = { x: 0, y: 0, w: 1, h: 1 }; positionCrop(); renderTool(); } }, 'resetează'));
        tool.append(chips, h('div', { class: 'ft-hint' }, 'trage de colțuri sau mută cadrul · atinge din nou un raport ca să îl întorci'));
      } else if (S.tab === 'rot') {
        const sl = slider({ label: 'îndreptare', min: -30, max: 30, step: 0.5, val: S.ang, fmt: v => (v > 0 ? '+' : '') + v.toFixed(1) + '°',
          oninput: v => { S.ang = v; S.dirty = true; grid3.classList.add('on'); req('geo'); }, onstart: () => grid3.classList.add('on'), onend: () => grid3.classList.remove('on') });
        const rot = d => {
          const c = S.crop;
          S.crop = d > 0 ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } : { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w };
          S.rot = (S.rot + d + 4) % 4; S.dirty = true; req('geo');
        };
        const flip = ax => {
          const c = S.crop;
          const odd = S.rot % 2 === 1;
          if (ax === 'x') { if (odd) S.fy = !S.fy; else S.fx = !S.fx; S.crop = { ...c, x: 1 - c.x - c.w }; }
          else { if (odd) S.fx = !S.fx; else S.fy = !S.fy; S.crop = { ...c, y: 1 - c.y - c.h }; }
          S.dirty = true; req('geo');
        };
        tool.append(h('div', { class: 'ft-rowb' },
          h('button', { class: 'ft-rb', title: 'rotește stânga', onclick: () => rot(-1), html: ic('ftrotl') }),
          h('button', { class: 'ft-rb', title: 'rotește dreapta', onclick: () => rot(1), html: ic('ftrotr') }),
          h('button', { class: 'ft-rb', title: 'oglindă orizontală', onclick: () => flip('x'), html: ic('ftfliph') }),
          h('button', { class: 'ft-rb', title: 'oglindă verticală', onclick: () => flip('y'), html: ic('ftflipv') }),
          h('div', { class: 'ft-hint', style: { flex: 1 } }, '90° / oglindire')), sl);
      } else if (S.tab === 'adj') {
        const defs = [['luminozitate', 'br', -100, 100], ['contrast', 'co', -100, 100], ['saturație', 'sa', -100, 100], ['căldură', 'wa', -100, 100], ['vignetă', 'vi', 0, 100]];
        for (const [lb, k, mn, mx] of defs)
          tool.append(slider({ label: lb, min: mn, max: mx, val: S.adj[k], fmt: v => (v > 0 && mn < 0 ? '+' : '') + Math.round(v), oninput: v => { S.adj[k] = v; S.dirty = true; req('pix'); } }));
        tool.append(h('div', { class: 'ft-hint' }, 'atinge de două ori numele ca să resetezi un cursor'));
      } else if (S.tab === 'flt') {
        const row = h('div', { class: 'ft-fl' });
        const base = document.createElement('canvas'); base.width = base.height = 80;
        const bx = base.getContext('2d', { willReadFrequently: true });
        const sq = Math.min(geo.width, geo.height);
        bx.drawImage(geo, (geo.width - sq) / 2, (geo.height - sq) / 2, sq, sq, 0, 0, 80, 80);
        const bd = bx.getImageData(0, 0, 80, 80);
        for (const f of FILTERS) {
          const c = document.createElement('canvas'); c.width = c.height = 80;
          const d = new ImageData(new Uint8ClampedArray(bd.data), 80, 80);
          pixPass(d.data, 80, 80, { f, amt: 1, adj: { br: 0, co: 0, sa: 0, wa: 0, vi: 0 } });
          c.getContext('2d').putImageData(d, 0, 0);
          const b = h('button', { class: 'ft-f' + (S.flt === f ? ' on' : ''), onclick: () => {
            S.flt = f; S.dirty = true; req('pix');
            row.querySelectorAll('.ft-f').forEach(x => x.classList.toggle('on', x === b));
            amtSl.style.display = f.id === 'orig' ? 'none' : '';
          } }, c, h('span', {}, f.name));
          row.append(b);
        }
        const amtSl = slider({ label: 'intensitate', min: 0, max: 100, val: Math.round(S.amt * 100), oninput: v => { S.amt = v / 100; S.dirty = true; req('pix'); } });
        amtSl.style.display = S.flt.id === 'orig' ? 'none' : '';
        tool.append(row, amtSl);
        const on = row.querySelector('.on'); if (on) setTimeout(() => on.scrollIntoView({ inline: 'center', block: 'nearest' }), 0);
      } else if (S.tab === 'text') {
        const t = S.texts[S.sel];
        const top = h('div', { class: 'ft-rowb' },
          h('button', { class: 'ft-chip on', onclick: async () => {
            const v = await ask('text pe poză', '', 'adaugă');
            if (!v) return;
            S.texts.push({ t: v, x: 0.5, y: 0.5, size: 0.07, color: '#ffffff', bold: true });
            S.sel = S.texts.length - 1; S.dirty = true; renderTool(); req('pix');
          } }, '+ adaugă text'));
        if (t) {
          top.append(
            h('button', { class: 'ft-chip', onclick: async () => { const v = await ask('editează textul', t.t, 'gata'); if (v) { t.t = v; S.dirty = true; req('pix'); } } }, 'editează'),
            h('button', { class: 'ft-chip', onclick: () => { S.texts.splice(S.sel, 1); S.sel = S.texts.length - 1; S.dirty = true; renderTool(); req('pix'); } }, 'șterge'));
        }
        tool.append(top);
        if (t) {
          tool.append(slider({ label: 'mărime', min: 2, max: 25, step: 0.5, val: t.size * 100, fmt: v => Math.round(v) + '', oninput: v => { t.size = v / 100; S.dirty = true; req('pix'); } }));
          const sw = h('div', { class: 'ft-sw' });
          for (const c of SWATCH) { const i = h('i', { class: c === t.color ? 'on' : '', style: { background: c }, onclick: () => { t.color = c; S.dirty = true; sw.querySelectorAll('i').forEach(x => x.classList.toggle('on', x === i)); req('pix'); } }); sw.append(i); }
          tool.append(sw);
        }
        if (S.texts.length > 1) {
          const ch = h('div', { class: 'ft-chips' });
          S.texts.forEach((x, i) => ch.append(h('button', { class: 'ft-chip' + (i === S.sel ? ' on' : ''), onclick: () => { S.sel = i; renderTool(); updateTsel(); } }, x.t.split('\n')[0].slice(0, 12))));
          tool.append(ch);
        }
        tool.append(h('div', { class: 'ft-hint' }, S.texts.length ? 'trage textul pe poză ca să îl muți' : 'adaugă un text, apoi trage-l unde vrei'));
      }
      tool.scrollTop = st;
      anim.stagger && S.tab !== 'flt' && anim.stagger(tool);
    }

    // ---- salvare ----
    const busy = txt => { const b = h('div', { class: 'ft-busy' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')), h('div', {}, txt)); el.append(b); return () => b.remove(); };
    async function exportBlob(type) {
      const { bw, bh } = dims(), c = S.crop;
      let k = 1; const longest = Math.max(bw * c.w, bh * c.h);
      if (longest > 6000) k = 6000 / longest;
      const w = Math.max(2, Math.round(bw * c.w * k)), hh = Math.max(2, Math.round(bh * c.h * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      drawGeo(ctx, S.img, k, c);
      const idle = S.flt.id === 'orig' && !S.adj.br && !S.adj.co && !S.adj.sa && !S.adj.wa && !S.adj.vi;
      if (!idle) { const d = ctx.getImageData(0, 0, w, hh); pixPass(d.data, w, hh, { f: S.flt, amt: S.amt, adj: S.adj }); ctx.putImageData(d, 0, 0); }
      drawTexts(ctx, w, hh, false);
      return await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('nu am putut crea imaginea')), type, 0.92));
    }
    const extType = n => /\.png$/i.test(n) ? ['image/png', 'png'] : /\.webp$/i.test(n) ? ['image/webp', 'webp'] : ['image/jpeg', 'jpg'];
    async function liber(dir, stem, ext) {
      let names = [];
      try { names = (await api('/ls?path=' + encodeURIComponent(dir))).items.map(i => i.name.toLowerCase()); } catch { /* dosar nou */ }
      let n = stem + '-editat.' + ext, i = 2;
      while (names.includes(n.toLowerCase())) n = `${stem}-editat-${i++}.${ext}`;
      return n;
    }
    async function salveaza(inlocuieste) {
      if (S.tab === 'crop') S.crop = { ...C };
      const done = busy('se salvează…');
      try {
        const orig = path || name || 'poza.jpg';
        const [type, ext] = inlocuieste ? extType(baseName(orig)) : (/\.png$/i.test(orig) ? ['image/png', 'png'] : ['image/jpeg', 'jpg']);
        const blob = await exportBlob(type);
        let target;
        if (inlocuieste) target = path;
        else {
          const dir = path ? dirName(path) : '/Pictures';
          const stem = baseName(orig).replace(/\.[^.]+$/, '');
          target = (dir === '/' ? '' : dir) + '/' + await liber(dir, stem, ext);
        }
        await api('/file?path=' + encodeURIComponent(target), { method: 'PUT', body: blob });
        S.dirty = false; done();
        prefs.foto_edit = [{ path: target, t: Date.now() }, ...(prefs.foto_edit || []).filter(x => x.path !== target)].slice(0, 12); savePrefs();
        try { if (typeof live !== 'undefined' && live.foto && APPS.foto) { live.foto._k = null; APPS.foto.live(live.foto); } } catch { /* nimic */ }
        toast(inlocuieste ? 'poza a fost înlocuită' : 'copie salvată: ' + baseName(target));
        onSaved && onSaved(target);
        try { window.dispatchEvent(new CustomEvent('mz-file-changed', { detail: { path: target } })); } catch { /* ok */ }
        if (inlocuieste) close(); else vibrate && vibrate(12);
      } catch (e) {
        done(); toast('nu am putut salva: ' + (e.message || 'eroare'));
      }
    }
    const meniuSalvare = () => {
      if (S.tab === 'crop') S.crop = { ...C };
      const it = [{ label: 'salvează copie' + (path ? ' (' + baseName(path).replace(/\.[^.]+$/, '') + '-editat)' : ''), run: () => salveaza(false) }];
      if (path) it.push({ label: 'înlocuiește originalul', danger: true, run: async () => {
        if (await confirmBox('înlocuiești originalul?', 'poza „' + baseName(path) + '” va fi suprascrisă cu varianta editată. Versiunea veche rămâne în istoricul versiunilor fișierului (dacă n-a fost salvată deja în ultimele 2 minute).', 'înlocuiește')) salveaza(true);
      } });
      sheet('salvează poza', it);
    };
    const inchide = async () => {
      if (S.dirty && !(await confirmBox('renunți la modificări?', 'modificările nesalvate se vor pierde.', 'renunță'))) return;
      close();
    };

    // ---- structura ----
    const nm = h('div', { class: 'nm' }, name || baseName(path || 'poză'));
    el.append(
      h('div', { class: 'ft-top' },
        h('button', { class: 'round', title: 'închide', onclick: inchide, html: ic('x') }), nm,
        h('button', { class: 'btn acc', onclick: meniuSalvare }, 'salvează')),
      stage, h('div', { class: 'ft-panel' }, tool, tabsEl));
    const loading = h('div', { class: 'ft-busy' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')), h('div', {}, 'se deschide poza…'));
    stage.append(loading);
    el._onclose = () => { alive = false; ro.disconnect(); cancelAnimationFrame(req.t); S.img = S.small = geoData = outData = null; };

    // ---- încărcare ----
    (async () => {
      try {
        let blob = file;
        if (!blob) {
          const r = await fetch(fileUrl(path));
          if (!r.ok) throw new Error('nu pot citi poza');
          blob = await r.blob();
        }
        let img;
        try { img = await createImageBitmap(blob); }
        catch {
          img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('formatul pozei nu e acceptat')); i.src = URL.createObjectURL(blob); });
        }
        if (!alive) return;
        S.img = img; S.sw = img.width || img.naturalWidth; S.sh = img.height || img.naturalHeight;
        const sc = Math.min(1, 1800 / Math.max(S.sw, S.sh));
        const sm = document.createElement('canvas'); sm.width = Math.round(S.sw * sc); sm.height = Math.round(S.sh * sc);
        const smx = sm.getContext('2d'); smx.imageSmoothingQuality = 'high'; smx.drawImage(img, 0, 0, sm.width, sm.height);
        S.small = sm;
        loading.remove();
        setTab('crop');
        fit(); renderGeo();
      } catch (e) {
        loading.replaceChildren(emptyState({ icon: 'image', title: 'nu pot deschide poza', text: e.message || 'eroare', action: { label: 'închide', run: () => close() }, color: '#e51400' }));
      }
    })();
  }, 'ft-ed');
}

// =====================================================================
// APLICAȚIA — alegere poză
// =====================================================================
let ST = null;
// „editate de tine”: ultimele poze salvate din editor, cu ultima ca card mare
function editedSection(edit) {
  const l = prefs.foto_edit || [];
  if (!l.length) return [];
  const last = l[0];
  const hero = h('div', { class: 'ft-last', role: 'button', onclick: () => edit(last.path, { name: baseName(last.path) }) },
    h('img', { src: fileUrl(last.path) + (fileUrl(last.path).includes('?') ? '&' : '?') + 'v=' + last.t, alt: '' }),
    h('div', { class: 'ft-lx' }, h('div', { class: 'b' }, 'ultima poză editată · ' + ago(last.t)), h('div', { class: 'a' }, baseName(last.path)),
      h('span', { class: 'ft-lb', html: ic('ftwand', '') + 'editează din nou' })));
  const more = l.slice(1);
  return [h('div', { class: 'ft-h4' }, 'editate de tine'), hero,
    more.length ? h('div', { class: 'ft-strip' }, ...more.map(x => h('button', { class: 'ft-th', 'aria-label': baseName(x.path), onclick: () => edit(x.path, { name: baseName(x.path) }) }, h('img', { src: fileUrl(x.path), loading: 'lazy', decoding: 'async', alt: '' })))) : null];
}
async function recente() {
  const r = await api('/find?kind=image');
  return r.items.filter(i => IMG_RE.test(i.name)).slice(0, 36);
}

function pickFromFolder(start, onPick) {
  layer((el, close) => {
    const body = h('div', { class: 'app-body ft-body' });
    let cur = start;
    const go = async dir => {
      cur = dir;
      body.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      let r;
      try { r = await api('/ls?path=' + encodeURIComponent(dir)); }
      catch (e) { body.replaceChildren(emptyState({ icon: 'folder', title: 'nu pot deschide dosarul', text: e.message, action: { label: 'încearcă din nou', run: () => go(dir) }, color: '#e51400' })); return; }
      const dirs = r.items.filter(i => i.dir), imgs = r.items.filter(i => !i.dir && IMG_RE.test(i.name));
      const up = dir !== '/' ? dirName(dir) : null;
      body.replaceChildren(h('div', { class: 'ft-path' },
        up ? h('button', { class: 'round', onclick: () => go(up), html: ic('up') }) : null,
        h('div', { class: 't' }, dir === '/' ? 'toate fișierele' : baseName(dir))));
      if (!dirs.length && !imgs.length) { body.append(emptyState({ icon: 'image', title: 'nicio poză aici', text: 'Alege alt dosar sau încarcă poze din aplicația Fișiere.', color: '#00a300' })); return; }
      const g = h('div', { class: 'ft-grid' });
      for (const d of dirs) g.append(h('button', { class: 'ft-th dir', onclick: () => go((dir === '/' ? '' : dir) + '/' + d.name), html: ic('folder', '') + '<span></span>' }));
      dirs.forEach((d, i) => { g.children[i].querySelector('span').textContent = d.name; });
      for (const im of imgs) {
        const full = (dir === '/' ? '' : dir) + '/' + im.name;
        g.append(h('button', { class: 'ft-th', onclick: () => { close(); onPick(full, im); } }, h('img', { src: fileUrl(full), loading: 'lazy', decoding: 'async', alt: '' })));
      }
      body.append(g); anim.stagger(g);
    };
    el.append(appHead('FOTO', 'alege o poză').el, body);
    go(cur);
  });
}

register({
  id: 'foto', name: 'Foto', icon: 'ftwand', color: '#d80073',
  build(el, st) {
    ST = st;
    const head = appHead('FOTO', 'foto');
    const body = h('div', { class: 'app-body ft-body' });
    const input = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    input.onchange = () => {
      const f = input.files[0]; input.value = '';
      if (f) openEditor({ file: f, name: f.name, onSaved: () => st.refresh() });
    };
    const edit = (path, it) => openEditor({ path, name: it?.name, onSaved: () => st.refresh() });
    st.edit = edit;
    st.refresh = async () => {
      body.replaceChildren(
        h('div', { class: 'ft-act' },
          h('button', { class: 'ft-big', style: { background: '#d80073' }, onclick: () => pickFromFolder('/Pictures', edit), html: ic('image', '') + '<span class="a">din Pictures</span><span class="b">alege o poză de pe server</span>' }),
          h('button', { class: 'ft-big', style: { background: '#6a00ff' }, onclick: () => input.click(), html: ic('upload', '') + '<span class="a">de pe telefon</span><span class="b">deschide o poză din dispozitiv</span>' })),
        ...editedSection(st.edit),
        h('div', { class: 'ft-h4' }, 'ultimele poze'),
        h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      let list;
      try { list = await recente(); st.list = list; }
      catch (e) {
        body.lastChild.replaceWith(emptyState({ icon: 'image', title: 'nu pot citi pozele', text: e.message || 'eroare de rețea', action: { label: 'încearcă din nou', run: () => st.refresh() }, color: '#e51400' }));
        return;
      }
      if (!list.length) { body.lastChild.replaceWith(emptyState({ icon: 'image', title: 'nicio poză încă', text: 'Încarcă poze în fișierele tale sau alege una de pe telefon, apoi le poți edita aici.', action: { label: 'alege de pe telefon', run: () => input.click() }, color: '#d80073' })); return; }
      const g = h('div', { class: 'ft-grid' });
      for (const im of list) g.append(h('button', { class: 'ft-th', onclick: () => edit(im.path, im) }, h('img', { src: fileUrl(im.path), loading: 'lazy', decoding: 'async', alt: '' })));
      body.lastChild.replaceWith(g); anim.stagger(g);
    };
    el.append(head.el, body, input);
  },
  show(el, st, arg) {
    st.refresh && st.refresh();
    if (arg && arg.edit) { const p = arg.edit; setTimeout(() => st.edit(p, { name: baseName(p) }), 60); }
  },
  async live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    const ed = (prefs.foto_edit || [])[0];
    let list = ST?.list;
    if (!ed && !list) { try { list = await recente(); if (ST) ST.list = list; } catch { return; } }
    const src = ed ? ed.path : list && list.length ? list[(L.idx = L.idx === undefined ? 0 : (L.idx + 1) % Math.min(list.length, 8))].path : null;
    if (!src) { L.front.replaceChildren(h('div', { class: 'mid' }, 'foto'), h('div', { class: 'small' }, 'decupează, filtre, text')); L.hasBack = false; return; }
    const key = (ed ? ed.path + ed.t : src) + '|' + L.size;
    if (L._k === key) return;
    L._k = key;
    const go = e => { e.stopPropagation(); vibrate(12); openApp('foto', { edit: src }); };
    const url = fileUrl(src) + (ed ? (fileUrl(src).includes('?') ? '&' : '?') + 'v=' + ed.t : '');
    L.front.replaceChildren(h('div', {}, h('div', { class: 'photo', style: { backgroundImage: `url("${url}")` } }),
      h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: '26px 10px 26px', background: 'linear-gradient(transparent,rgba(0,0,0,.7))', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px' } },
        h('div', { class: 'small', style: { textShadow: '0 1px 4px #000', minWidth: 0 } }, ed ? 'ultima editată · ' + ago(ed.t) : 'editează'),
        h('button', { class: 'ft-wb', onclick: go, html: ic('ftwand', '') + (L.size === 'w' ? 'editează din nou' : '') }))));
    L.back.replaceChildren(h('div', { class: 'small' }, 'foto'), h('div', { class: 'mid clip' }, 'decupează, filtre, text'));
    L.hasBack = true;
  },
});

window.mzEditPhoto = (path, it) => {
  if (!path) return;
  openApp('foto', { edit: path });
};

})();
