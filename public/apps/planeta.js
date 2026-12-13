'use strict';
// Planeta — trei aplicații: Cripto (prețuri, portofoliu, alerte), Glob (glob 3D cu zi/noapte, cutremure,
// Stația Spațială, ceasuri mondiale) și Vremea spațială (NOAA SWPC, imagini SDO).
// Fiecare are un rezumat pentru „centrul de comandă” (window.MZ_RAPORT), cu cache de 5 minute.
(() => {
const anim = window.anim;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad2 = n => String(n).padStart(2, '0');

// ---------- Iconițe ----------
P.chart = P.chart || '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/><path d="M15 7h4v4"/>';
P.globe2 = P.globe2 || '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>';
P.sun3 = P.sun3 || '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>';
P.moon = P.moon || '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';

// ---------- Stiluri ----------
document.head.append(h('style', {}, `
.pl-err{padding:20px 0;display:grid;gap:10px;justify-items:start}
.pl-err-t{font-size:26px;font-weight:300;line-height:1.15}
.pl-err .sub{font-size:16px;line-height:1.4;color:var(--sub)}
.pl-note{font-size:14px;color:var(--sub);line-height:1.45;margin:6px 0 12px}
.pl-sec{font-size:13px;color:var(--sub);margin:18px 0 6px;letter-spacing:.3px}
.pl-up{color:#7ad37a}.pl-dn{color:#ff6b6b}
.pl-draw{stroke-dasharray:1 1;stroke-dashoffset:0}
/* cripto */
.cr-row,.cr-prow,.cr-arow{display:flex;align-items:center;gap:12px;padding:10px 0;width:100%;text-align:left;border-bottom:1px solid var(--line)}
.cr-ico{flex:none;width:42px;height:42px;display:grid;place-items:center}
.cr-ico img{width:38px;height:38px;object-fit:contain}
.cr-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.cr-nm{font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-nm small{font-size:12px;color:var(--sub)}
.cr-pr{font-size:14px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-pr small{font-size:13px}
.cr-mid{flex:none;width:84px;height:36px}
.cr-spark{width:100%;height:36px;display:block;overflow:visible}
.cr-pc{flex:none;min-width:72px;text-align:right;font-size:15px}
.cr-pc i{font-style:normal;font-size:11px;margin-right:3px}
.cr-plab{font-size:13px;color:var(--sub);margin-top:8px}
.cr-dpr{font-size:50px;font-weight:200;line-height:1.05;white-space:nowrap}
.cr-dlei{font-size:16px;color:var(--sub);margin-top:4px}
.cr-gain,.cr-dpc{font-size:15px;margin:8px 0 6px}
.cr-chips{display:flex;gap:6px;margin:12px 0;overflow-x:auto;scrollbar-width:none}
.cr-flt{margin-bottom:6px}
.cr-flt .field{width:100%;margin-bottom:8px;box-sizing:border-box}
.cr-chip{flex:none;min-height:44px;padding:0 14px;border:2px solid var(--line);font-size:14px}
.cr-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.cr-plotw{height:220px;position:relative}
.cr-plot{position:relative;height:210px;touch-action:pan-y;user-select:none}
.cr-plot svg{width:100%;height:100%;display:block;overflow:visible}
.cr-cur{position:absolute;top:0;bottom:0;width:1px;background:var(--fg);opacity:.55;display:none;pointer-events:none}
.cr-tip{position:absolute;top:0;transform:translateX(-50%);background:var(--panel);padding:4px 9px;font-size:13px;display:none;white-space:nowrap;pointer-events:none}
.cr-min{font-size:12px;color:var(--sub);margin-top:4px}
.cr-grid{display:grid;gap:10px;margin:16px 0}
.cr-kv{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding-bottom:8px;font-size:15px}
.cr-kv span{color:var(--sub)}
.cr-dhead{display:flex;align-items:center;gap:12px;margin-bottom:10px}
.cr-dhead img{width:46px;height:46px}
.cr-hn{font-size:24px;font-weight:300}
.cr-hs{font-size:13px;color:var(--sub)}
.cr-donut{width:150px;height:150px;margin:10px 0 16px;position:relative}
.cr-donut svg{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.cr-ring{fill:none;stroke:var(--panel);stroke-width:16}
.cr-seg{fill:none;stroke-width:16;transition:stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)}
.cr-pw .btn{margin-top:10px}
.cr-on{background:#7ad37a !important;color:#000 !important}
/* glob */
.gl-stage{position:relative;overflow:hidden;background:#000;margin:-10px -20px -20px;height:calc(100% + 30px)}
.gl-cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}
.gl-chips{position:absolute;left:12px;right:12px;top:12px;display:flex;gap:6px;flex-wrap:wrap;z-index:2}
.gl-chip{padding:8px 11px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.3);font-size:13px;color:#fff}
.gl-chip.on{background:var(--accent);border-color:var(--accent)}
.gl-msg{position:absolute;left:14px;right:14px;bottom:14px;z-index:3;color:#fff;font-size:14px;display:grid;gap:8px;justify-items:start}
.gl-mt{text-shadow:0 1px 4px #000}
.gl-clocks{padding:0 0 10px}
.gl-card{display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
.gl-face-w{width:84px;height:84px;flex:none}
.gl-face-w svg{width:100%;height:100%;display:block}
.gl-dial{fill:var(--panel);stroke:var(--line);stroke-width:1.5}
.gl-t{stroke:var(--fg);stroke-width:1.6;opacity:.45}
.gl-T{stroke:var(--fg);stroke-width:3;opacity:.9}
.gl-h line{stroke:var(--fg);stroke-linecap:round}
.gl-hh line{stroke-width:4.5}
.gl-mm line{stroke-width:3}
.gl-ss line{stroke:var(--accent);stroke-width:1.2}
.gl-ci{flex:1;min-width:0;display:grid;gap:2px}
.gl-dig{font-size:30px;font-weight:200;font-variant-numeric:tabular-nums;line-height:1.1}
.gl-dif{font-size:13px;color:var(--sub)}
.gl-ico svg{width:20px;height:20px;color:var(--accent)}
.gl-on .t2{color:var(--accent)}
/* soare */
.sv-car{position:relative;height:300px;overflow:hidden;background:#000;margin:-10px -20px 0}
.sv-slide{position:absolute;inset:0;opacity:0;transition:opacity .9s ease}
.sv-slide.on{opacity:1}
.sv-slide img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.35);animation:svSpin 240s linear infinite}
@keyframes svSpin{from{transform:scale(1.35) rotate(0)}to{transform:scale(1.35) rotate(360deg)}}
.sv-halo{position:absolute;inset:-30%;background:radial-gradient(circle,rgba(255,200,90,.38),rgba(255,160,40,.08) 35%,transparent 62%);mix-blend-mode:screen;animation:svHalo 5s ease-in-out infinite alternate;pointer-events:none}
@keyframes svHalo{from{opacity:.45;transform:scale(.92)}to{opacity:1;transform:scale(1.06)}}
.sv-bot{position:absolute;left:0;right:0;bottom:0;padding:50px 20px 16px;background:linear-gradient(transparent,rgba(0,0,0,.85));color:#fff;z-index:2}
.sv-cap b{display:block;font-size:22px;font-weight:300;margin-bottom:4px}
.sv-cap span{font-size:13px;line-height:1.4;opacity:.9}
.sv-dots{display:flex;gap:8px;margin-top:10px}
.sv-dot{width:22px;height:6px;background:rgba(255,255,255,.35);transition:background .3s,width .3s}
.sv-dot.on{background:#fff;width:40px}
.sv-pg{padding-bottom:10px}
.sv-kpr{display:flex;align-items:flex-end;gap:14px;margin-top:14px}
.sv-big{font-size:64px;font-weight:200;line-height:1;font-variant-numeric:tabular-nums}
.sv-kpg{font-size:17px;padding-bottom:6px}
.sv-txt{font-size:15px;line-height:1.5;color:var(--sub);margin:8px 0}
.sv-bars{display:flex;align-items:flex-end;gap:3px;height:130px;margin:8px 0 6px}
.sv-bars i{flex:1;height:var(--h);background:var(--c);transform:scaleY(0);transform-origin:50% 100%;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
.sv-bars.in i{transform:none}
.sv-line{height:110px;margin-bottom:6px}
.sv-line svg{width:100%;height:100%;display:block;overflow:visible}
.sv-aur img{width:100%;display:block;background:#000}
.sv-tk{position:absolute;left:8px;top:8px;padding:3px 8px;font-size:13px;color:#000;z-index:1}
.sv-lf{position:absolute;inset:0}
.sv-lf .photo{background-color:#000}
`));

// ---------- Utilitare comune ----------
function plMesaj(e) { return (e && e.message && !/fetch|network|Load failed|Failed to/i.test(e.message)) ? e.message : 'Verifică conexiunea la internet.'; }
function plErr(e, retry) {
  return h('div', { class: 'pl-err' },
    h('div', { class: 'pl-err-t' }, 'Nu am putut încărca.'),
    h('div', { class: 'sub' }, plMesaj(e)),
    h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou'));
}
// Desenează liniile (pathLength="1") din zona dată, animat, de la stânga la dreapta
function plDeseneaza(root) {
  const cai = [...root.querySelectorAll('.pl-draw')];
  for (const p of cai) { p.style.transition = 'none'; p.style.strokeDasharray = '1 1'; p.style.strokeDashoffset = '1'; }
  requestAnimationFrame(() => requestAnimationFrame(() => cai.forEach((p, i) => {
    p.style.transition = `stroke-dashoffset 1.3s cubic-bezier(.4,0,.2,1) ${Math.min(i, 20) * 40}ms`;
    p.style.strokeDashoffset = '0';
  })));
}
function plLinie(vals, col, cls = '') {
  const pts = (vals || []).filter(v => v != null && isFinite(v));
  if (pts.length < 2) return '';
  const min = Math.min(...pts), max = Math.max(...pts), sp = max - min || 1;
  const d = pts.map((v, i) => (i ? 'L' : 'M') + (i / (pts.length - 1) * 100).toFixed(2) + ',' + (38 - (v - min) / sp * 34).toFixed(2)).join('');
  return `<svg class="${cls}" viewBox="0 0 100 40" preserveAspectRatio="none"><path class="pl-draw" pathLength="1" d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function raportCache(fn) {
  let c = null;
  return async () => {
    if (c && Date.now() - c.t < 300000) return c.v;
    const v = await fn();
    c = { t: Date.now(), v };
    return v;
  };
}
window.MZ_RAPORT = window.MZ_RAPORT || {};

// Cache în memorie: dacă sursa nu răspunde (sau limitează cererile) rămâne valoarea veche, marcată „stale”
const memoCache = new Map();
async function memo(key, ttl, fn) {
  const c = memoCache.get(key);
  if (c && Date.now() - c.t < ttl) return c.v;
  try {
    const v = await fn();
    memoCache.set(key, { t: Date.now(), v, stale: false });
    return v;
  } catch (e) {
    if (c) { c.stale = true; c.t = Date.now(); return c.v; }
    throw e;
  }
}
const isStale = key => !!(memoCache.get(key) && memoCache.get(key).stale);
function forteaza(key) { const c = memoCache.get(key); if (c) c.t = 0; }

// Text de la o sursă: direct din browser; dacă CORS sau rețeaua eșuează, prin /fetch al serverului
const LIMITA = 'Prea multe cereri către sursa de date. Încearcă din nou peste câteva minute.';
async function getText(url, prinServer) {
  let r = null;
  if (!prinServer) { try { r = await fetch(url, { cache: 'no-store' }); } catch { r = null; } }
  if (r) {
    if (r.status === 429) throw new Error(LIMITA);
    if (!r.ok) throw new Error('sursa a răspuns cu eroarea ' + r.status + '.');
    return r.text();
  }
  const j = await api('/fetch?url=' + encodeURIComponent(url));
  if (j.status === 429) throw new Error(LIMITA);
  if (j.status && j.status >= 400) throw new Error('sursa a răspuns cu eroarea ' + j.status + '.');
  return j.text || '';
}
const getJSON = async url => {
  const txt = await getText(url);
  try { return JSON.parse(txt); } catch { throw new Error('răspuns neașteptat de la sursă.'); }
};
const rowsNoi = j => (Array.isArray(j) ? (Array.isArray(j[0]) ? j.slice(1) : j.map(o => (o && typeof o === 'object' ? Object.values(o) : o))) : []); // NOAA: tabel vechi (antet + rânduri) sau listă de obiecte
const parseTs = s => Date.parse(String(s).replace(' ', 'T') + 'Z');
const vec3 = (la, lo) => { const a = la * Math.PI / 180, b = lo * Math.PI / 180, c = Math.cos(a); return [c * Math.cos(b), c * Math.sin(b), Math.sin(a)]; };

// =====================================================================
// CRIPTO
// =====================================================================
const CR_PIATA = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&order=market_cap_desc&per_page=50&sparkline=true&price_change_percentage=1h,24h,7d';
const CR_FX = 'https://api.frankfurter.app/latest?from=EUR&to=RON';
const CR_CULORI = ['#f7931a', '#627eea', '#26a17b', '#2775ca', '#f3ba2f', '#8a2be2', '#00b4d8', '#e84142', '#4fc3a1', '#ff6b9a'];
const CR = { st: null, gid: 0 };

const crPiata = () => memo('cr-piata', 120000, async () => {
  const arr = await getJSON(CR_PIATA);
  if (!Array.isArray(arr)) throw new Error('răspuns neașteptat de la piață.');
  return arr;
});
const crCurs = () => memo('cr-curs', 3600000, async () => {
  const j = await getJSON(CR_FX);
  const v = j && j.rates && j.rates.RON;
  if (!v) throw new Error('cursul nu e disponibil.');
  return v;
});
const crGrafic = (id, zile) => memo('cr-g-' + id + '-' + zile, 300000, async () => {
  const j = await getJSON(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart?vs_currency=eur&days=${zile}`);
  if (!j || !Array.isArray(j.prices)) throw new Error('graficul nu e disponibil.');
  return j.prices;
});

const eurF = v => (v == null || !isFinite(v)) ? '—' : new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 6 : 2 }).format(v);
const leiF = v => (v == null || !isFinite(v)) ? '' : new Intl.NumberFormat('ro-RO', { maximumFractionDigits: v < 1 ? 3 : 0 }).format(v) + ' lei';
const compF = v => v == null ? '—' : new Intl.NumberFormat('ro-RO', { notation: 'compact', maximumFractionDigits: 2 }).format(v);
const pctF = v => (v == null || !isFinite(v)) ? '—' : (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',') + '%';
const ch24 = c => c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h ?? 0;

function crPortValoare(data, port) {
  let v = 0, b = 0;
  for (const [id, q] of Object.entries(port || {})) {
    const c = data.find(x => x.id === id);
    if (!c || !(q > 0)) continue;
    v += q * c.current_price;
    b += q * c.current_price / (1 + ch24(c) / 100);
  }
  return { v, delta: v - b, pct: b ? (v - b) / b * 100 : 0 };
}

function crSpark(vals, up) {
  const pts = (vals || []).filter(v => v != null && isFinite(v));
  if (pts.length < 2) return '';
  const min = Math.min(...pts), max = Math.max(...pts), sp = max - min || 1;
  const d = pts.map((v, i) => (i ? 'L' : 'M') + (i / (pts.length - 1) * 100).toFixed(2) + ',' + (34 - (v - min) / sp * 30).toFixed(2)).join('');
  const col = up ? '#7ad37a' : '#ff6b6b';
  return `<svg class="cr-spark" viewBox="0 0 100 36" preserveAspectRatio="none"><path class="pl-draw" pathLength="1" d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

function crRand(c, curs) {
  const ch = ch24(c), up = ch >= 0;
  const row = h('button', { class: 'item cr-row', onclick: () => crDetalii(c) },
    h('span', { class: 'cr-ico' }, h('img', { src: c.image, alt: '', loading: 'lazy' })),
    h('span', { class: 'cr-tx' },
      h('span', { class: 'cr-nm' }, c.name, h('small', {}, ' ' + c.symbol.toUpperCase())),
      h('span', { class: 'cr-pr' }, eurF(c.current_price) + (curs ? ' · ' + leiF(c.current_price * curs) : ''))),
    h('span', { class: 'cr-mid', html: crSpark(c.sparkline_in_7d && c.sparkline_in_7d.price, up) }),
    h('span', { class: 'cr-pc ' + (up ? 'pl-up' : 'pl-dn'), html: `<i>${up ? '▲' : '▼'}</i>${pctF(ch)}` }));
  longPress(row, () => sheet(c.name, [{ label: crFav().includes(c.id) ? 'scoate de la favorite' : 'adaugă la favorite', run: () => { toast(crComutaFav(c) ? 'Adăugată la favorite.' : 'Scoasă de la favorite.'); if (CR.st) crPiataRender(CR.st, false); } }]));
  return row;
}

const crFav = () => prefs.cripto_fav || [];
function crComutaFav(c) {
  const f = crFav();
  prefs.cripto_fav = f.includes(c.id) ? f.filter(x => x !== c.id) : [...f, c.id];
  savePrefs();
  return prefs.cripto_fav.includes(c.id);
}
function crPiataRender(st, anima) {
  const fav = crFav(), f = st.filtru || 'toate', q = (st.q || '').trim().toLowerCase();
  let l = st.data.slice();
  if (f === 'fav') l = l.filter(c => fav.includes(c.id));
  else if (f === 'up') l = l.filter(c => ch24(c) >= 0).sort((a, b) => ch24(b) - ch24(a));
  else if (f === 'down') l = l.filter(c => ch24(c) < 0).sort((a, b) => ch24(a) - ch24(b));
  else l.sort((a, b) => (fav.includes(b.id) ? 1 : 0) - (fav.includes(a.id) ? 1 : 0));
  if (q) l = l.filter(c => (c.name + ' ' + c.symbol).toLowerCase().includes(q));
  if (!st.barF) {
    st.barF = h('div', { class: 'cr-flt' });
    st.inpF = h('input', { class: 'field', placeholder: 'caută monedă', 'aria-label': 'caută', oninput: e => { st.q = e.target.value; crPiataRender(st, false); } });
    st.barF.append(st.inpF, h('div', { class: 'cr-chips' }));
  }
  const chipsBox = st.barF.querySelector('.cr-chips');
  chipsBox.replaceChildren(...[['toate', 'toate'], ['fav', '★ favorite'], ['up', '▲ urcă'], ['down', '▼ scad']].map(([k, n]) => h('button', {
    class: 'cr-chip' + (f === k ? ' on' : ''), onclick: () => { st.filtru = k; crPiataRender(st, true); } }, n)));
  const rows = l.map(c => { const r = crRand(c, st.curs); if (fav.includes(c.id)) r.querySelector('.cr-nm').append(h('span', { style: { color: '#f7931a' } }, ' ★')); return r; });
  st.piata.replaceChildren(st.barF, ...(rows.length ? rows : [emptyState({ icon: 'chart', title: f === 'fav' ? 'nicio favorită' : 'nimic găsit', text: f === 'fav' ? 'Ține apăsat pe o monedă ca să o adaugi la favorite.' : 'Schimbă filtrul sau căutarea.', color: '#f7931a' })]));
  if (anima) { anim.stagger(st.piata); plDeseneaza(st.piata); }
}

async function crIncarca(st, forta) {
  if (st.busy) return;
  st.busy = true;
  if (forta) forteaza('cr-piata');
  if (!st.data) st.piata.replaceChildren(anim.dots());
  try {
    const [data, curs] = await Promise.all([crPiata(), crCurs().catch(() => null)]);
    const prima = !st.data;
    st.data = data;
    if (curs) st.curs = curs;
    crVerifica(data);
    crPiataRender(st, prima);
    crPortRender(st);
    crAlerteRender(st);
    st.nota.textContent = isStale('cr-piata') ? 'Date de acum câteva minute: sursa a limitat cererile.' : '';
  } catch (e) {
    if (!st.data) st.piata.replaceChildren(plErr(e, () => crIncarca(st, true)));
    else toast(plMesaj(e));
  } finally { st.busy = false; }
}

// Alerte de preț: notificare o singură dată când prețul trece pragul; se rearmează când se întoarce
function crVerifica(data) {
  const al = prefs.cripto_alerte || [];
  let schimbat = false;
  for (const a of al) {
    const c = data.find(x => x.id === a.coin);
    if (!c) continue;
    const ok = a.dir === 'peste' ? c.current_price >= a.prag : c.current_price <= a.prag;
    if (ok && !a.on) {
      a.on = true; schimbat = true;
      notify('Alertă preț · ' + a.sym.toUpperCase(), `${a.name} ${a.dir === 'peste' ? 'a trecut peste' : 'a scăzut sub'} ${eurF(a.prag)} (acum ${eurF(c.current_price)})`);
      window.sfx && window.sfx('notify');
    } else if (!ok && a.on) { a.on = false; schimbat = true; }
  }
  if (schimbat) savePrefs();
}

function crPortRender(st) {
  const box = st.port;
  if (!st.data) { box.replaceChildren(anim.dots()); return; }
  const port = prefs.cripto_port || {};
  const lista = Object.entries(port).filter(([, q]) => q > 0)
    .map(([id, q]) => ({ c: st.data.find(x => x.id === id), q })).filter(x => x.c);
  const t = crPortValoare(st.data, port);
  const totN = h('div', { class: 'cr-dpr' }, eurF(st.prevTot || 0));
  anim.count(totN, st.prevTot || 0, t.v, 900, v => eurF(v));
  st.prevTot = t.v;
  box.replaceChildren(
    h('div', { class: 'cr-plab' }, 'valoarea portofoliului'),
    totN,
    h('div', { class: 'cr-gain ' + (t.delta >= 0 ? 'pl-up' : 'pl-dn') }, `${t.delta >= 0 ? '▲' : '▼'} ${eurF(Math.abs(t.delta))} (${pctF(t.pct)}) în 24 h`),
    crDonut(lista, t.v),
    h('div', { class: 'pl-sec' }, 'deținerile tale'),
    ...(lista.length
      ? lista.map(({ c, q }, i) => h('button', { class: 'item cr-prow', onclick: () => crCantitate(st, c) },
        h('span', { class: 'cr-ico' }, h('img', { src: c.image, alt: '', loading: 'lazy' })),
        h('span', { class: 'cr-tx' },
          h('span', { class: 'cr-nm' }, c.name, h('small', {}, ' ' + c.symbol.toUpperCase())),
          h('span', { class: 'cr-pr' }, `${q.toLocaleString('ro-RO', { maximumFractionDigits: 6 })} × ${eurF(c.current_price)}`)),
        h('span', { class: 'cr-pc', style: { color: CR_CULORI[i % CR_CULORI.length] } }, eurF(q * c.current_price))))
      : [h('div', { class: 'empty' }, 'nimic în portofoliu încă.')]),
    h('div', { class: 'cr-pw' }, h('button', { class: 'btn acc', onclick: () => crAlegeMoneda(st) }, 'adaugă monedă')));
  anim.stagger(box);
}

function crDonut(lista, total) {
  if (!lista.length || !(total > 0)) return h('div');
  const C = 2 * Math.PI * 44;
  let off = 0;
  const segs = lista.map(({ c, q }, i) => {
    const len = q * c.current_price / total * C;
    const s = `<circle class="cr-seg" cx="60" cy="60" r="44" stroke="${CR_CULORI[i % CR_CULORI.length]}" stroke-dasharray="0 ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" data-len="${len.toFixed(2)}"/>`;
    off += len;
    return s;
  });
  const el = h('div', { class: 'cr-donut', html: `<svg viewBox="0 0 120 120"><circle class="cr-ring" cx="60" cy="60" r="44"/>${segs.join('')}</svg>` });
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.cr-seg').forEach(s => {
    s.style.strokeDasharray = `${s.dataset.len} ${C.toFixed(2)}`;
  })));
  return el;
}

async function crCantitate(st, c) {
  const cur = (prefs.cripto_port || {})[c.id] || 0;
  const v = await ask(`cantitate ${c.symbol.toUpperCase()} (0 = scoate din portofoliu)`, String(cur));
  if (v == null) return;
  const q = parseFloat(String(v).replace(',', '.'));
  if (!(q >= 0)) return toast('scrie un număr, ex. 0,5');
  const port = { ...(prefs.cripto_port || {}) };
  if (q > 0) port[c.id] = q; else delete port[c.id];
  prefs.cripto_port = port;
  savePrefs();
  crPortRender(st);
}

function crAlegeMoneda(st) {
  if (!st.data) return toast('prețurile nu sunt încă încărcate.');
  layer((el, close) => {
    const lista = h('div', { class: 'app-body' });
    const cauta = h('input', { class: 'field', placeholder: 'caută monedă', oninput: e => draw(e.target.value) });
    const draw = q => {
      const f = st.data.filter(c => !q || (c.name + c.symbol).toLowerCase().includes(q.trim().toLowerCase()));
      lista.replaceChildren(...f.map(c => h('button', { class: 'item', onclick: async () => {
        const cant = await ask(`cantitate ${c.symbol.toUpperCase()}`, String((prefs.cripto_port || {})[c.id] || ''));
        if (cant == null) return;
        const q2 = parseFloat(String(cant).replace(',', '.'));
        if (!(q2 >= 0)) return toast('scrie un număr, ex. 0,5');
        const port = { ...(prefs.cripto_port || {}) };
        if (q2 > 0) port[c.id] = q2; else delete port[c.id];
        prefs.cripto_port = port; savePrefs();
        crPortRender(st);
        close();
      } },
      h('span', { class: 'sq', html: '' }, h('img', { src: c.image, alt: '' })),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, c.name), h('div', { class: 't2' }, c.symbol.toUpperCase() + ' · ' + eurF(c.current_price))))));
    };
    el.append(appHead('CRIPTO', 'adaugă monedă').el, h('div', { style: { padding: '0 20px' } }, cauta), lista, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    draw('');
  });
}

function crAlerteRender(st) {
  const al = prefs.cripto_alerte || [];
  const data = st.data || [];
  st.alerte.replaceChildren(
    h('div', { class: 'pl-note' }, 'Alerta îți trimite o notificare când prețul trece pragul. Se verifică la fiecare reîmprospătare.'),
    h('button', { class: 'btn acc', onclick: () => crAlertaNoua(st) }, 'adaugă alertă'),
    ...(al.length
      ? al.map((a, i) => {
        const c = data.find(x => x.id === a.coin);
        const acum = c ? c.current_price : null;
        return h('button', { class: 'item cr-arow', onclick: () => sheet(a.name, [{ label: 'șterge', danger: true, run: () => {
          prefs.cripto_alerte = al.filter((_, k) => k !== i); savePrefs(); crAlerteRender(st);
        } }]) },
        h('span', { class: 'sq' + (a.on ? ' cr-on' : ''), html: ic('bell', '') }),
        h('span', { class: 'tx' },
          h('div', { class: 't1' }, `${a.sym.toUpperCase()} ${a.dir} ${eurF(a.prag)}`),
          h('div', { class: 't2' }, a.on ? 'prag atins' : 'acum ' + (acum != null ? eurF(acum) : '—'))));
      })
      : [h('div', { class: 'empty' }, 'nicio alertă.')]));
}

async function crAlertaNoua(st) {
  if (!st.data) return toast('prețurile nu sunt încă încărcate.');
  const sym = String((await ask('monedă (simbol, ex. btc)')) || '').trim().toLowerCase();
  if (!sym) return;
  const c = st.data.find(x => x.symbol.toLowerCase() === sym);
  if (!c) return toast('moneda nu e între primele 50.');
  const dir = String((await ask('„peste” sau „sub”', 'peste')) || '').trim().toLowerCase();
  if (dir !== 'peste' && dir !== 'sub') return toast('scrie „peste” sau „sub”.');
  const prag = parseFloat(String((await ask('prag în €', String(c.current_price))) || '').replace(',', '.'));
  if (!(prag > 0)) return toast('prag invalid.');
  prefs.cripto_alerte = [...(prefs.cripto_alerte || []), { coin: c.id, sym: c.symbol, name: c.name, dir, prag, on: false }];
  savePrefs();
  crAlerteRender(st);
  crVerifica(st.data);
}

// Grafic mare cu cursor: atingi sau tragi cu degetul pe grafic ca să vezi prețul și data
function crGraficRand(plot, pts, zile) {
  const vals = pts.map(p => p[1]);
  const up = vals[vals.length - 1] >= vals[0];
  const col = up ? '#7ad37a' : '#ff6b6b';
  const min = Math.min(...vals), max = Math.max(...vals), sp = max - min || 1;
  const n = pts.length;
  const xy = (v, i) => [(i / (n - 1)) * 400, 200 - (v - min) / sp * 180 - 6];
  const d = pts.map((p, i) => { const [x, y] = xy(p[1], i); return (i ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1); }).join('');
  const gid = 'crg' + (++CR.gid);
  const cur = h('div', { class: 'cr-cur' });
  const tip = h('div', { class: 'cr-tip' });
  const svg = `<svg viewBox="0 0 400 210" preserveAspectRatio="none"><defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".4"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><path d="${d} L400,210 L0,210 Z" fill="url(#${gid})"/><path class="pl-draw" pathLength="1" d="${d}" fill="none" stroke="${col}" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  const wrap = h('div', { class: 'cr-plot', html: svg }, cur, tip);
  plot.replaceChildren(wrap, h('div', { class: 'cr-min' }, `min ${eurF(min)} · max ${eurF(max)}`));
  plDeseneaza(plot);
  const mut = e => {
    const r = wrap.getBoundingClientRect();
    const f = clamp((e.clientX - r.left) / r.width, 0, 1);
    const i = Math.round(f * (n - 1));
    cur.style.left = (i / (n - 1) * 100) + '%';
    cur.style.display = 'block';
    tip.style.display = 'block';
    tip.style.left = clamp(f * 100, 22, 78) + '%';
    tip.textContent = eurF(pts[i][1]) + ' · ' + new Date(pts[i][0]).toLocaleString('ro-RO', zile === 1
      ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'short', year: '2-digit' });
  };
  const fin = () => setTimeout(() => { cur.style.display = 'none'; tip.style.display = 'none'; }, 1200);
  wrap.addEventListener('pointerdown', e => { if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId); mut(e); });
  wrap.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') mut(e); });
  wrap.addEventListener('pointerup', fin);
  wrap.addEventListener('pointercancel', fin);
  wrap.addEventListener('pointerleave', fin);
}

function crDetalii(c) {
  const st = CR.st;
  layer((el, close) => {
    let zile = 1, cerere = 0;
    const ch = ch24(c), up = ch >= 0;
    const plot = h('div', { class: 'cr-plotw' });
    const chips = [[1, '24 h'], [7, '7 zile'], [30, '30 zile'], [365, '1 an']].map(([z, t]) => {
      const b = h('button', { class: 'cr-chip' + (z === zile ? ' on' : ''), onclick: () => {
        zile = z;
        chips.forEach(x => x.classList.toggle('on', x._z === z));
        incarca();
      } }, t);
      b._z = z;
      return b;
    });
    async function incarca() {
      const my = ++cerere;
      plot.replaceChildren(anim.dots());
      try {
        const pts = await crGrafic(c.id, zile);
        if (my === cerere) crGraficRand(plot, pts, zile);
      } catch (e) {
        if (my === cerere) plot.replaceChildren(plErr(e, incarca));
      }
    }
    const kv = (k, v) => h('div', { class: 'cr-kv' }, h('span', {}, k), h('b', { style: { fontWeight: '400' } }, v));
    el.append(h('div', { class: 'app-body' },
      h('div', { class: 'cr-dhead' }, h('img', { src: c.image, alt: '' }),
        h('div', {}, h('div', { class: 'cr-hn' }, c.name), h('div', { class: 'cr-hs' }, c.symbol.toUpperCase() + ' · locul #' + (c.market_cap_rank || '—')))),
      h('div', { class: 'cr-dpr' }, eurF(c.current_price)),
      h('div', { class: 'cr-dlei' }, st && st.curs ? leiF(c.current_price * st.curs) : ''),
      h('div', { class: 'cr-dpc ' + (up ? 'pl-up' : 'pl-dn') }, `${up ? '▲' : '▼'} ${pctF(ch)} în 24 h · ${pctF(c.price_change_percentage_7d_in_currency)} în 7 zile`),
      h('div', { class: 'cr-chips' }, ...chips),
      plot,
      h('div', { class: 'cr-grid' },
        kv('capitalizare', '€ ' + compF(c.market_cap)),
        kv('volum 24 h', '€ ' + compF(c.total_volume)),
        kv('maxim istoric', eurF(c.ath)),
        kv('data maximului', c.ath_date ? new Date(c.ath_date).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')),
      h('div', { class: 'pl-note' }, 'Atinge graficul sau trage cu degetul pe el ca să vezi prețul la un moment dat.')),
      appbar([
        { icon: 'back', label: 'înapoi', run: close },
        { icon: 'star', label: 'favorită', run: () => toast(crComutaFav(c) ? 'Adăugată la favorite.' : 'Scoasă de la favorite.') },
        { icon: 'plus', label: 'portofoliu', run: () => (st ? crCantitate(st, c) : toast('așteaptă încărcarea.')) },
      ]));
    incarca();
  });
}

function crPrice(c) { return c ? c.current_price : null; }

register({
  id: 'cripto', name: 'Cripto', icon: 'chart', color: '#f7931a',
  build(el, st) {
    CR.st = st;
    st.curs = null; st.data = null; st.busy = false; st.prevTot = 0;
    st.nota = h('div', { class: 'pl-note' });
    st.piata = h('div');
    st.port = h('div', { class: 'cr-pw' });
    st.alerte = h('div');
    st.pv = pivot('CRIPTO', [
      { title: 'piață', el: h('div', {}, st.nota, st.piata) },
      { title: 'portofoliu', el: st.port, onShow: () => crPortRender(st) },
      { title: 'alerte', el: st.alerte, onShow: () => crAlerteRender(st) },
    ]);
    el.append(st.pv, appbar([{ icon: 'refresh', label: 'reîmprospătează', run: () => crIncarca(st, true) }]));
    crPortRender(st);
    crAlerteRender(st);
  },
  show(el, st) {
    CR.st = st;
    crIncarca(st, false);
    clearInterval(st.t);
    st.t = setInterval(() => crIncarca(st, false), 120000);
  },
  hide(el, st) { clearInterval(st.t); },
  kill(st) { clearInterval(st.t); },
  live(L) {
    return (async () => {
      const data = await crPiata();
      crVerifica(data);
      const btc = data.find(c => c.id === 'bitcoin') || data[0];
      const ch = ch24(btc), up = ch >= 0;
      const port = crPortValoare(data, prefs.cripto_port || {});
      const nAl = (prefs.cripto_alerte || []).filter(a => a.on).length;
      L.tile.querySelector('.badge').textContent = nAl || '';
      if (L.size === 's') {
        L.hasBack = false;
        L.front.replaceChildren(h('div', { class: 'mid ' + (up ? 'pl-up' : 'pl-dn') }, pctF(ch)));
        return;
      }
      const fl = crFav().map(id => data.find(x => x.id === id)).filter(Boolean);
      const lst = fl.length ? fl : [btc];
      L._ci = (L._ci || 0) % lst.length;
      const co = lst[L._ci], cc = ch24(co), cu = cc >= 0;
      const nx = WG.btn('next', 'moneda următoare', () => { L._ci = (L._ci + 1) % lst.length; APPS.cripto.live(L); });
      const rf = WG.btn('refresh', 'actualizează', () => { forteaza('cr-piata'); crPiata().then(() => APPS.cripto.live(L), () => toast('Nu am conexiune.')); });
      L.front.replaceChildren(WG.box(
        WG.row(WG.sp(h('div', { class: 'wg-k' }, co.name + ' · ' + co.symbol.toUpperCase())), L.size === 'w' ? rf : null, L.size === 'w' && lst.length > 1 ? nx : null),
        WG.row(WG.sp(h('div', { class: 'wg-v', style: { fontSize: L.size === 'w' ? '26px' : '20px' } }, eurF(co.current_price)),
          h('div', { style: { fontSize: '15px', color: '#fff' } }, (cu ? '▲ ' : '▼ ') + pctF(cc) + ' · 24 h')),
          L.size === 'w' ? h('div', { style: { width: '96px', height: '40px', flex: 'none', filter: 'brightness(3) saturate(0)' }, html: crSpark(co.sparkline_in_7d && co.sparkline_in_7d.price, cu) }) : null)));
      L.back.replaceChildren(
        h('div', { class: 'small' }, 'portofoliul tău'),
        h('div', { class: 'big' }, port.v ? eurF(port.v) : 'nimic'),
        h('div', { class: 'mid' }, port.v ? `${port.delta >= 0 ? '+' : '−'}${eurF(Math.abs(port.delta))} azi` : 'adaugă monede în aplicație'));
      L.hasBack = L.size === 'm';
    })();
  },
});

window.MZ_RAPORT.cripto = raportCache(async () => {
  const data = await crPiata();
  const btc = data.find(c => c.id === 'bitcoin') || data[0];
  const ch = ch24(btc);
  const port = crPortValoare(data, prefs.cripto_port || {});
  const alerta = (prefs.cripto_alerte || []).some(a => a.on);
  return {
    titlu: 'Cripto',
    valoare: eurF(crPrice(btc)) + ' BTC',
    detaliu: port.v ? `portofoliu ${eurF(port.v)} · BTC ${pctF(ch)}` : `BTC ${pctF(ch)} în 24 h`,
    nivel: alerta || ch <= -7 ? 'alerta' : Math.abs(ch) >= 3 ? 'atentie' : 'ok',
  };
});

// =====================================================================
// GLOB — glob 3D pe canvas, zi/noapte, cutremure, Stația Spațială, ceasuri
// =====================================================================
const GL_CITIES = [
  ['București', 44.43, 26.10, 'Europe/Bucharest'], ['Londra', 51.51, -0.13, 'Europe/London'], ['Paris', 48.86, 2.35, 'Europe/Paris'],
  ['Berlin', 52.52, 13.40, 'Europe/Berlin'], ['Roma', 41.90, 12.50, 'Europe/Rome'], ['Madrid', 40.42, -3.70, 'Europe/Madrid'],
  ['Lisabona', 38.72, -9.14, 'Europe/Lisbon'], ['Viena', 48.21, 16.37, 'Europe/Vienna'], ['Varșovia', 52.23, 21.01, 'Europe/Warsaw'],
  ['Praga', 50.08, 14.44, 'Europe/Prague'], ['Budapesta', 47.50, 19.04, 'Europe/Budapest'], ['Sofia', 42.70, 23.32, 'Europe/Sofia'],
  ['Atena', 37.98, 23.73, 'Europe/Athens'], ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], ['Kiev', 50.45, 30.52, 'Europe/Kyiv'],
  ['Chișinău', 47.01, 28.86, 'Europe/Chisinau'], ['Belgrad', 44.79, 20.45, 'Europe/Belgrade'], ['Stockholm', 59.33, 18.07, 'Europe/Stockholm'],
  ['Oslo', 59.91, 10.75, 'Europe/Oslo'], ['Helsinki', 60.17, 24.94, 'Europe/Helsinki'], ['Moscova', 55.76, 37.62, 'Europe/Moscow'],
  ['Dubai', 25.20, 55.27, 'Asia/Dubai'], ['Cairo', 30.04, 31.24, 'Africa/Cairo'], ['Nairobi', -1.29, 36.82, 'Africa/Nairobi'],
  ['Lagos', 6.52, 3.38, 'Africa/Lagos'], ['Johannesburg', -26.20, 28.05, 'Africa/Johannesburg'], ['Casablanca', 33.57, -7.59, 'Africa/Casablanca'],
  ['New York', 40.71, -74.01, 'America/New_York'], ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], ['Chicago', 41.88, -87.63, 'America/Chicago'],
  ['Toronto', 43.65, -79.38, 'America/Toronto'], ['Ciudad de Mexico', 19.43, -99.13, 'America/Mexico_City'], ['Rio de Janeiro', -22.91, -43.17, 'America/Sao_Paulo'],
  ['Buenos Aires', -34.60, -58.38, 'America/Argentina/Buenos_Aires'], ['Lima', -12.05, -77.04, 'America/Lima'], ['Bogota', 4.71, -74.07, 'America/Bogota'],
  ['Anchorage', 61.22, -149.90, 'America/Anchorage'], ['Honolulu', 21.31, -157.86, 'Pacific/Honolulu'], ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'],
  ['Seul', 37.57, 126.98, 'Asia/Seoul'], ['Beijing', 39.90, 116.40, 'Asia/Shanghai'], ['Shanghai', 31.23, 121.47, 'Asia/Shanghai'],
  ['Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'], ['Singapore', 1.35, 103.82, 'Asia/Singapore'], ['Bangkok', 13.76, 100.50, 'Asia/Bangkok'],
  ['New Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['Karachi', 24.86, 67.01, 'Asia/Karachi'],
  ['Teheran', 35.69, 51.39, 'Asia/Tehran'], ['Tel Aviv', 32.09, 34.78, 'Asia/Jerusalem'], ['Jakarta', -6.21, 106.85, 'Asia/Jakarta'],
  ['Manila', 14.60, 120.98, 'Asia/Manila'], ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Auckland', -36.85, 174.76, 'Pacific/Auckland'],
  ['Perth', -31.95, 115.86, 'Australia/Perth'],
].map(([n, la, lo, tz]) => ({ n, la, lo, tz, v: vec3(la, lo) }));
const GL_IMPLICIT = ['București', 'Londra', 'New York', 'Tokyo'];
const GL_AUTO = 0.05; // rad/s, rotație lentă
const GEO_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson';
const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
const GL = {
  geo: null, quakes: null, iss: null, trail: [], lam: 0.5, phi: 0.35, zoom: 1, vlam: 0, dragging: false,
  on: false, raf: 0, last: 0, S: [1, 0, 0], sunT: 0, cv: null, ctx: null, W: 0, H: 0, R: 100, cx: 0, cy: 0,
  st: null, ora: {}, oraS: -1, nightCv: document.createElement('canvas'), miniLam: 0.5,
};

function glPrecalc(gj) {
  const cols = ['#4d6b52', '#5e6b4d', '#6b5b48', '#4f5f72', '#6a5a66', '#57705e', '#7a6d54', '#5a6470'];
  const out = [];
  for (const f of (gj && gj.features) || []) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const rings = [];
    for (const poly of polys) for (const ring of poly) rings.push(glVec(ring));
    const name = (f.properties && (f.properties.NAME || f.properties.ADMIN)) || '';
    let hs = 0;
    for (const ch of name) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    out.push({ col: cols[hs % cols.length], rings });
  }
  return out;
}
function glVec(ring) {
  const a = new Float32Array(ring.length * 3);
  ring.forEach((p, i) => { const v = vec3(p[1], p[0]); a[3 * i] = v[0]; a[3 * i + 1] = v[1]; a[3 * i + 2] = v[2]; });
  return a;
}
const GRAT = (() => {
  const out = [];
  for (let lo = -180; lo < 180; lo += 30) { const a = []; for (let la = -84; la <= 84; la += 4) a.push([lo, la]); out.push(glVec(a)); }
  for (let la = -60; la <= 60; la += 30) { const a = []; for (let lo = -180; lo <= 180; lo += 4) a.push([lo, la]); out.push(glVec(a)); }
  return out;
})();
const GL_STELE = (() => {
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 170 }, () => [r(), r(), r() * 1.3 + 0.3, r() * 6 + 1, r() * TAU]);
})();

const glGeo = () => memo('gl-geo', 864e5, async () => glPrecalc(JSON.parse(await getText(GEO_URL, true))));
const glCutremure = () => memo('gl-cutr', 300000, async () => {
  const j = await getJSON(USGS_URL);
  return ((j && j.features) || []).filter(f => f.geometry && f.geometry.coordinates).map(f => {
    const lo = f.geometry.coordinates[0], la = f.geometry.coordinates[1];
    return { lat: la, lon: lo, mag: +(f.properties.mag || 0), place: f.properties.place || 'locație necunoscută', t: f.properties.time, v: vec3(la, lo), ph: Math.random() };
  });
});

// Poziția Soarelui (vector unitar în coordonate lumii), din efemeride simple
function glSoare(d) {
  const days = (d.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const L = (280.46 + 0.9856474 * days) % 360;
  const g = ((357.528 + 0.9856003 * days) % 360) * Math.PI / 180;
  const lamE = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI / 180;
  const eps = (23.439 - 0.0000004 * days) * Math.PI / 180;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lamE));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lamE), Math.cos(lamE));
  const gmst = ((280.46061837 + 360.98564736629 * days) % 360) * Math.PI / 180;
  const lon = ra - gmst;
  return [Math.cos(dec) * Math.cos(lon), Math.cos(dec) * Math.sin(lon), Math.sin(dec)];
}

function glBaza(lam, phi) {
  const sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(phi), cp = Math.cos(phi);
  return { e: [-sl, cl, 0], n: [-sp * cl, -sp * sl, cp], c: [cp * cl, cp * sl, sp] };
}
function glVista(B, v) {
  const e = B.e, n = B.n, c = B.c;
  return [v[0] * e[0] + v[1] * e[1] + v[2] * e[2], v[0] * n[0] + v[1] * n[1] + v[2] * n[2], v[0] * c[0] + v[1] * c[1] + v[2] * c[2]];
}
// Un contur: părțile din spatele globului sunt proiectate pe margine, ca să nu apară oglindite
function glRing(path, v, B, cx, cy, R) {
  const N = v.length / 3;
  const xs = new Float32Array(N), ys = new Float32Array(N);
  let vizibil = false;
  for (let k = 0; k < N; k++) {
    const [X, Y, Z] = glVista(B, [v[3 * k], v[3 * k + 1], v[3 * k + 2]]);
    if (Z >= 0) { vizibil = true; xs[k] = cx + R * X; ys[k] = cy - R * Y; }
    else { const L = Math.hypot(X, Y) || 1e-6; xs[k] = cx + R * X / L; ys[k] = cy - R * Y / L; }
  }
  if (!vizibil || !N) return;
  path.moveTo(xs[0], ys[0]);
  for (let k = 1; k < N; k++) path.lineTo(xs[k], ys[k]);
  path.closePath();
}
function glLinie(ctx, v, B, cx, cy, R) {
  ctx.beginPath();
  let pen = false;
  for (let k = 0; k < v.length / 3; k++) {
    const [X, Y, Z] = glVista(B, [v[3 * k], v[3 * k + 1], v[3 * k + 2]]);
    if (Z < 0) { pen = false; continue; }
    if (pen) ctx.lineTo(cx + R * X, cy - R * Y); else { ctx.moveTo(cx + R * X, cy - R * Y); pen = true; }
  }
  ctx.stroke();
}

// Noaptea: o mască pe pixeli, cu tranziție moale la linia zi/noapte
function glNoapte(ctx, cx, cy, R, B, S) {
  const N = Math.max(48, Math.min(180, Math.round(R / 1.6)));
  const cv = GL.nightCv;
  cv.width = N; cv.height = N;
  const c2 = cv.getContext('2d');
  const img = c2.createImageData(N, N);
  const d = img.data;
  const sX = glVista(B, S);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const px = (i + 0.5) / N * 2 - 1, py = 1 - (j + 0.5) / N * 2;
      const r2 = px * px + py * py;
      if (r2 > 1) continue;
      const pz = Math.sqrt(1 - r2);
      const dd = px * sX[0] + py * sX[1] + pz * sX[2];
      const t = clamp((0.06 - dd) / 0.12, 0, 1);
      const a = t * t * (3 - 2 * t);
      const o = (j * N + i) * 4;
      d[o] = 2; d[o + 1] = 6; d[o + 2] = 18; d[o + 3] = a * 175;
    }
  }
  c2.putImageData(img, 0, 0);
  ctx.drawImage(cv, cx - R, cy - R, 2 * R, 2 * R);
}

function glLumini(ctx, cx, cy, R, B, S, t) {
  ctx.fillStyle = '#ffd77a';
  for (let i = 0; i < GL_CITIES.length; i++) {
    const c = GL_CITIES[i];
    if (c.v[0] * S[0] + c.v[1] * S[1] + c.v[2] * S[2] > -0.03) continue;
    const [X, Y, Z] = glVista(B, c.v);
    if (Z < 0.02) continue;
    ctx.globalAlpha = 0.5 + 0.45 * Math.sin(t * 2.3 + i * 1.7);
    ctx.beginPath();
    ctx.arc(cx + X * R, cy - Y * R, Math.max(0.9, R / 190), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function glOraseNume() { return prefs.glob_orase || GL_IMPLICIT; }
function glHM(tz, d) { try { return new Intl.DateTimeFormat('ro-RO', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d); } catch { return ''; } }
function glOraTick() {
  const d = new Date();
  const sec = Math.floor(d.getTime() / 1000);
  if (sec === GL.oraS) return;
  GL.oraS = sec;
  for (const n of glOraseNume()) {
    const c = GL_CITIES.find(x => x.n === n);
    if (c) GL.ora[n] = glHM(c.tz, d);
  }
}

function glStraturi(ctx, cx, cy, R, B, t) {
  const s = prefs.glob_straturi || {};
  if (s.cutremure !== false && GL.quakes) {
    for (const q of GL.quakes) {
      const [X, Y, Z] = glVista(B, q.v);
      if (Z < 0.02) continue;
      const x = cx + X * R, y = cy - Y * R;
      const col = q.mag >= 6 ? '#ff3b8d' : q.mag >= 5 ? '#ff6b3b' : q.mag >= 4 ? '#ffb13b' : '#ffe27a';
      const base = 1.6 + Math.max(0, q.mag) * 0.9;
      const ph = (t * 0.45 + q.ph) % 1;
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.globalAlpha = (1 - ph) * 0.9;
      ctx.beginPath(); ctx.arc(x, y, base + ph * base * 3, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, base, 0, TAU); ctx.fill();
    }
  }
  if (s.iss !== false && GL.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]);
    ctx.beginPath();
    let pen = false;
    for (const p of GL.trail) {
      const [X, Y, Z] = glVista(B, p.v);
      if (Z < 0) { pen = false; continue; }
      if (pen) ctx.lineTo(cx + X * R, cy - Y * R); else { ctx.moveTo(cx + X * R, cy - Y * R); pen = true; }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (GL.iss) {
      const [X, Y, Z] = glVista(B, GL.iss.v);
      if (Z > 0) {
        const x = cx + X * R, y = cy - Y * R;
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
        ctx.font = '600 11px sans-serif'; ctx.fillText('ISS', x + 8, y - 6);
      }
    }
  }
  if (s.ore !== false) {
    ctx.font = '600 12px sans-serif';
    for (const n of glOraseNume()) {
      const c = GL_CITIES.find(x => x.n === n);
      if (!c) continue;
      const [X, Y, Z] = glVista(B, c.v);
      if (Z < 0.12) continue;
      const x = cx + X * R, y = cy - Y * R;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
      const txt = `${n} ${GL.ora[n] || ''}`;
      const w = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x + 6, y - 16, w + 10, 18);
      ctx.fillStyle = '#fff'; ctx.fillText(txt, x + 11, y - 3);
    }
  }
}

// Desenează globul (și versiunea mică din placă): ocean, uscat, grilă, noapte, straturi
function glPinta(ctx, W, H, o) {
  const { cx, cy, R, full, t } = o;
  const B = glBaza(o.lam, o.phi);
  const S = GL.S;
  const ag = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.16);
  ag.addColorStop(0, 'rgba(110,180,255,.42)'); ag.addColorStop(0.5, 'rgba(70,130,230,.12)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, TAU); ctx.fill();
  const og = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
  og.addColorStop(0, '#2a5f93'); og.addColorStop(0.55, '#0f2c4e'); og.addColorStop(1, '#030914');
  ctx.fillStyle = og; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  ctx.strokeStyle = 'rgba(170,205,255,.13)'; ctx.lineWidth = 0.7;
  for (const v of GRAT) glLinie(ctx, v, B, cx, cy, R);
  if (GL.geo) {
    for (const f of GL.geo) {
      const p = new Path2D();
      for (const r of f.rings) glRing(p, r, B, cx, cy, R);
      ctx.fillStyle = f.col; ctx.fill(p, 'evenodd');
      ctx.strokeStyle = 'rgba(6,12,20,.55)'; ctx.lineWidth = Math.max(0.4, R / 400); ctx.stroke(p);
    }
  }
  glNoapte(ctx, cx, cy, R, B, S);
  if (full) {
    glLumini(ctx, cx, cy, R, B, S, t);
    glStraturi(ctx, cx, cy, R, B, t);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,200,255,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
}

function glStelute(ctx, W, H, t) {
  ctx.fillStyle = '#fff';
  for (const [x, y, s, f, p] of GL_STELE) {
    ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * f + p));
    ctx.fillRect(x * W, y * H, s, s);
  }
  ctx.globalAlpha = 1;
}

function glFrame(now) {
  GL.raf = 0;
  if (!GL.on) return;
  const dt = GL.last ? Math.min(0.1, (now - GL.last) / 1000) : 0;
  GL.last = now;
  if (!GL.dragging) {
    GL.lam += (GL.vlam + GL_AUTO) * dt;
    GL.vlam *= Math.exp(-dt * 2.2);
  }
  if (now - GL.sunT > 1000) { GL.sunT = now; GL.S = glSoare(new Date()); }
  if (GL.ctx && GL.W) {
    const { ctx, W, H } = GL;
    ctx.clearRect(0, 0, W, H);
    glStelute(ctx, W, H, now / 1000);
    const R = Math.min(W, H) * 0.44 * GL.zoom;
    GL.R = R; GL.cx = W / 2; GL.cy = H / 2;
    glPinta(ctx, W, H, { cx: GL.cx, cy: GL.cy, R, lam: GL.lam, phi: GL.phi, full: true, t: now / 1000 });
  }
  GL.raf = requestAnimationFrame(glFrame);
}

function glTam() {
  const cv = GL.cv;
  if (!cv || !cv.parentElement) return;
  // clientWidth/Height: mărimea reală, fără transformările din animația de deschidere (care ar turti globul)
  const d = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(20, cv.clientWidth), H = Math.max(20, cv.clientHeight);
  cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  GL.ctx = cv.getContext('2d');
  GL.ctx.setTransform(d, 0, 0, d, 0, 0);
  GL.W = W; GL.H = H;
}

function glTap(x, y) {
  if (!GL.W) return;
  const B = glBaza(GL.lam, GL.phi), R = GL.R;
  let best = null, bd = 18;
  for (const q of GL.quakes || []) {
    const [X, Y, Z] = glVista(B, q.v);
    if (Z < 0) continue;
    const d = Math.hypot(GL.cx + X * R - x, GL.cy - Y * R - y);
    if (d < bd) { bd = d; best = q; }
  }
  if (best) toast(`M${best.mag.toFixed(1)} · ${best.place}`, 3000);
}

function glPointer(cv) {
  const pts = new Map();
  let last = null, moved = 0, t0 = 0, pinch0 = 0, zoom0 = 1;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    GL.dragging = true; GL.vlam = 0; moved = 0;
    t0 = performance.now();
    last = { x: e.clientX, y: e.clientY, t: t0 };
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = GL.zoom;
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0) GL.zoom = clamp(zoom0 * d / pinch0, 0.7, 3.2);
      moved += 99;
      return;
    }
    moved += Math.abs(dx) + Math.abs(dy);
    const k = 1 / Math.max(40, GL.R);
    GL.lam -= dx * k;
    GL.phi = clamp(GL.phi + dy * k, -1.35, 1.35);
    const now = performance.now();
    const dt = Math.max(8, now - last.t) / 1000;
    GL.vlam = clamp(-dx * k / dt, -2, 2);
    last.t = now;
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      GL.dragging = false;
      if (moved < 6 && performance.now() - t0 < 350) {
        const r = cv.getBoundingClientRect();
        glTap(e.clientX - r.left, e.clientY - r.top);
      }
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); GL.zoom = clamp(GL.zoom * Math.exp(-e.deltaY * 0.0015), 0.7, 3.2); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[e.key];
    if (!k) return;
    e.preventDefault();
    GL.lam += k[0]; GL.phi = clamp(GL.phi + k[1], -1.35, 1.35);
  });
}

function glMesaj(st, text, retry) {
  st.msg.replaceChildren(...(text ? [h('div', { class: 'gl-mt' }, text), h('button', { class: 'btn acc', onclick: () => retry() }, 'încearcă din nou')] : []));
}
async function glIncarca(st) {
  glMesaj(st);
  if (!GL.geo) {
    try { GL.geo = await glGeo(); }
    catch (e) { glMesaj(st, 'Harta nu s-a încărcat. ' + plMesaj(e), () => glIncarca(st)); }
  }
  if ((prefs.glob_straturi || {}).cutremure !== false) {
    try { GL.quakes = await glCutremure(); } catch { /* stratul de cutremure nu apare */ }
  }
}
async function glISS() {
  try {
    const j = await getJSON('https://api.wheretheiss.at/v1/satellites/25544');
    const la = +j.latitude, lo = +j.longitude;
    if (!isFinite(la) || !isFinite(lo)) return;
    const p = { v: vec3(la, lo) };
    GL.iss = p;
    GL.trail.push(p);
    if (GL.trail.length > 90) GL.trail.shift();
  } catch { /* Stația Spațială e opțională */ }
}

function glChips(st) {
  const s = prefs.glob_straturi || (prefs.glob_straturi = { cutremure: true, iss: true, ore: true });
  const mk = (k, t) => {
    const b = h('button', { class: 'gl-chip' + (s[k] ? ' on' : ''), onclick: () => {
      s[k] = !s[k];
      savePrefs();
      b.classList.toggle('on', !!s[k]);
      if (k === 'cutremure' && s[k]) glIncarca(st);
      if (k === 'iss' && s[k]) glISS();
    } }, t);
    return b;
  };
  return h('div', { class: 'gl-chips' }, mk('cutremure', 'cutremure 24 h'), mk('iss', 'Stația Spațială'), mk('ore', 'ceasuri mondiale'));
}

// Ceasuri
const tzFmt = {};
function tzParts(tz, d) {
  const f = tzFmt[tz] || (tzFmt[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const o = {};
  for (const p of f.formatToParts(d)) if (p.type !== 'literal') o[p.type] = +p.value;
  return o;
}
function tzOffMin(tz, d) {
  const o = tzParts(tz, d);
  return Math.round((Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - (d.getTime() - d.getMilliseconds())) / 6e4);
}
function glDif(tz, d) {
  const dm = tzOffMin(tz, d) + d.getTimezoneOffset();
  if (dm === 0) return 'aceeași oră ca tine';
  return (dm > 0 ? '+' : '−') + (Math.abs(dm) / 60).toString().replace('.', ',') + ' h față de tine';
}
function glCeas(c) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = i * 30 * Math.PI / 180, r1 = 39, r2 = i % 3 ? 44 : 46;
    return `<line x1="${(50 + r1 * Math.sin(a)).toFixed(2)}" y1="${(50 - r1 * Math.cos(a)).toFixed(2)}" x2="${(50 + r2 * Math.sin(a)).toFixed(2)}" y2="${(50 - r2 * Math.cos(a)).toFixed(2)}" class="${i % 3 ? 'gl-t' : 'gl-T'}"/>`;
  }).join('');
  const svg = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" class="gl-dial"/>${ticks}` +
    `<g class="gl-h gl-hh"><line x1="50" y1="56" x2="50" y2="27"/></g>` +
    `<g class="gl-h gl-mm"><line x1="50" y1="58" x2="50" y2="17"/></g>` +
    `<g class="gl-h gl-ss"><line x1="50" y1="62" x2="50" y2="12"/></g></svg>`;
  const card = h('div', { class: 'gl-card', onclick: () => sheet(c.n, [{ label: 'scoate ceasul', danger: true, run: () => glSterge(c.n) }]) },
    h('div', { class: 'gl-face-w', html: svg }),
    h('div', { class: 'gl-ci' }, h('div', { class: 't1' }, c.n), h('div', { class: 'gl-dig' }), h('div', { class: 'gl-dif' }), h('div', { class: 'gl-ico' })));
  card._c = c;
  card._hh = card.querySelector('.gl-hh');
  card._mm = card.querySelector('.gl-mm');
  card._ss = card.querySelector('.gl-ss');
  card._dig = card.querySelector('.gl-dig');
  card._dif = card.querySelector('.gl-dif');
  card._ico = card.querySelector('.gl-ico');
  return card;
}
function glCeasTick(st) {
  const d = new Date();
  for (const card of st.clockBox.querySelectorAll('.gl-card')) {
    const c = card._c, p = tzParts(c.tz, d);
    card._hh.setAttribute('transform', `rotate(${((p.hour % 12) + p.minute / 60) * 30} 50 50)`);
    card._mm.setAttribute('transform', `rotate(${(p.minute + p.second / 60) * 6} 50 50)`);
    card._ss.setAttribute('transform', `rotate(${p.second * 6} 50 50)`);
    card._dig.textContent = `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
    card._dif.textContent = glDif(c.tz, d);
    const zi = p.hour >= 6 && p.hour < 18;
    const iconita = ic(zi ? 'sun2' : 'moon', '');
    if (card._ico.dataset.z !== String(zi)) { card._ico.innerHTML = iconita; card._ico.dataset.z = String(zi); }
  }
}
function glCeasuri(st) {
  const orase = glOraseNume().map(n => GL_CITIES.find(c => c.n === n)).filter(Boolean);
  st.clockBox.replaceChildren(
    h('button', { class: 'btn acc', onclick: () => glAlege(st) }, 'adaugă oraș'),
    h('div', { class: 'pl-note' }, orase.length ? 'Ora locală în orașele salvate. Atinge un ceas ca să-l scoți.' : 'Niciun oraș salvat.'),
    ...orase.map(glCeas));
  glCeasTick(st);
}
function glSterge(n) {
  const cur = glOraseNume();
  prefs.glob_orase = cur.filter(x => x !== n);
  savePrefs();
  if (GL.st) glCeasuri(GL.st);
}
function glAlege(st) {
  layer((el, close) => {
    const lista = h('div', { class: 'app-body' });
    const cauta = h('input', { class: 'field', placeholder: 'caută oraș', oninput: e => draw(e.target.value) });
    const draw = q => {
      const sel = glOraseNume();
      const f = GL_CITIES.filter(c => !q || c.n.toLowerCase().includes(q.trim().toLowerCase()));
      lista.replaceChildren(...f.map(c => {
        const on = sel.includes(c.n);
        return h('button', { class: 'item' + (on ? ' gl-on' : ''), onclick: () => {
          const cur = glOraseNume();
          let nou;
          if (cur.includes(c.n)) nou = cur.filter(x => x !== c.n);
          else if (cur.length >= 8) return toast('cel mult 8 orașe în ceasuri.');
          else nou = [...cur, c.n];
          prefs.glob_orase = nou;
          savePrefs();
          draw(cauta.value);
          glCeasuri(st);
        } },
        h('span', { class: 'sq', html: ic('globe2', '') }),
        h('span', { class: 'tx' }, h('div', { class: 't1' }, c.n), h('div', { class: 't2' }, (on ? 'în ceasuri · ' : '') + c.tz.replace(/_/g, ' '))));
      }));
    };
    el.append(appHead('GLOB', 'orașe').el, h('div', { style: { padding: '0 20px' } }, cauta), lista, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    draw('');
  });
}

register({
  id: 'glob', name: 'Glob', icon: 'globe2', color: '#0b3d91',
  build(el, st) {
    GL.st = st;
    st.stage = h('div', { class: 'gl-stage' });
    st.cv = h('canvas', { class: 'gl-cv', tabindex: '0', 'aria-label': 'glob 3D, trage cu degetul ca să rotești' });
    new ResizeObserver(() => { if (GL.cv === st.cv || !GL.cv) glTam(); }).observe(st.cv);
    st.msg = h('div', { class: 'gl-msg' });
    st.stage.append(st.cv, glChips(st), st.msg);
    GL.cv = st.cv;
    glPointer(st.cv);
    st.clockBox = h('div', { class: 'gl-clocks' });
    st.pv = pivot('GLOB', [
      { title: 'glob', el: st.stage },
      { title: 'ceasuri', el: st.clockBox, onShow: () => glCeasuri(st) },
    ]);
    el.append(st.pv, appbar([
      { icon: 'plus', label: 'adaugă oraș', run: () => glAlege(st) },
      { icon: 'refresh', label: 'reîmprospătează', run: () => glIncarca(st) },
    ]));
    glCeasuri(st);
  },
  show(el, st) {
    GL.st = st; GL.on = true; GL.last = 0;
    GL.cv = st.cv;
    glTam();
    glIncarca(st);
    cancelAnimationFrame(GL.raf);
    GL.raf = requestAnimationFrame(glFrame);
    clearInterval(st.t1);
    st.t1 = setInterval(() => { glOraTick(); glCeasTick(st); }, 1000);
    clearInterval(st.t2);
    st.t2 = setInterval(glISS, 8000);
    glISS();
    glOraTick();
  },
  hide(el, st) {
    GL.on = false;
    cancelAnimationFrame(GL.raf); GL.raf = 0;
    clearInterval(st.t1); clearInterval(st.t2);
  },
  kill(st) {
    GL.on = false;
    cancelAnimationFrame(GL.raf); GL.raf = 0;
    clearInterval(st.t1); clearInterval(st.t2);
  },
  async live(L) {
    if (L.size === 's') { L.hasBack = false; return; }
    if (!GL.geo) { try { GL.geo = await glGeo(); } catch { /* placa rămâne fără uscat */ } }
    GL.S = glSoare(new Date());
    glOraTick();
    let cv = L.front.querySelector('canvas.gl-mini');
    if (!cv) {
      cv = h('canvas', { class: 'gl-mini', width: 220, height: 220 });
      L._tt = h('div', { class: 'small gl-lt' });
      if (!document.getElementById('gl-lf-css')) document.head.append(h('style', { id: 'gl-lf-css' }, '.tile .gl-lf{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:10px;padding:var(--pad) var(--pad) calc(var(--lz) + 2px)}.tile .gl-mini{height:100%;width:auto;max-width:100%;aspect-ratio:1;flex:none;min-height:0}.tile .gl-lf .gl-lt{flex:1;min-width:0}.tile .gl-lf:has(.gl-lt) .gl-mini{max-width:45%}'));
      L.front.replaceChildren(h('div', { class: 'gl-lf' }, cv, L.size === 'w' ? L._tt : null));
    }
    if (L._tt) L._tt.textContent = glOraseNume().slice(0, 4).map(n => n + ' ' + (GL.ora[n] || glHM((GL_CITIES.find(c => c.n === n) || {}).tz, new Date()))).join(' · ');
    const start = GL.miniLam;
    GL.miniLam += 0.5;
    for (let f = 0; f < 10; f++) {
      setTimeout(() => {
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, 220, 220);
        glPinta(ctx, 220, 220, { cx: 110, cy: 110, R: 96, lam: start + f * 0.05, phi: GL.phi, full: false, t: 0 });
      }, f * 80);
    }
    const ore = glOraseNume().slice(0, 2);
    L.back.replaceChildren(
      h('div', { class: 'small' }, ore[0] || ''),
      h('div', { class: 'big' }, GL.ora[ore[0]] || glHM((GL_CITIES.find(c => c.n === ore[0]) || {}).tz, new Date())),
      h('div', { class: 'small' }, ore[1] || ''),
      h('div', { class: 'mid' }, GL.ora[ore[1]] || glHM((GL_CITIES.find(c => c.n === ore[1]) || {}).tz, new Date())));
    L.hasBack = true;
  },
});

window.MZ_RAPORT.glob = raportCache(async () => {
  let q = [];
  try { q = await glCutremure(); } catch { /* fără date: 0 cutremure */ }
  const zi = q.filter(x => Date.now() - x.t < 864e5);
  const mare = zi.reduce((m, x) => Math.max(m, x.mag), 0);
  return {
    titlu: 'Glob',
    valoare: `${zi.length} cutremure`,
    detaliu: zi.length ? `cel mai mare M${mare.toFixed(1)} în 24 h` : 'niciun cutremur semnificativ în 24 h',
    nivel: mare >= 6 ? 'alerta' : mare >= 5 ? 'atentie' : 'ok',
  };
});

// =====================================================================
// VREMEA SPAȚIALĂ — NOAA SWPC și imagini SDO
// =====================================================================
const SV_KP = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';
const SV_KPF = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
const SV_VANT = 'https://services.swpc.noaa.gov/products/solar-wind/plasma-1-day.json';
const SV_AUR = 'https://services.swpc.noaa.gov/images/animations/ovation/north/latest.jpg';
const SV_SDO = [
  { f: '0193', n: 'corona caldă', d: 'Coroana Soarelui la aproximativ un milion de grade, văzută în ultraviolet. Aici apar cel mai des erupțiile.' },
  { f: '0171', n: 'corona', d: 'Coroana mai liniștită (aproximativ 600 000 de grade). Arată liniile magnetice care ies din Soare.' },
  { f: '0304', n: 'cromosferă', d: 'Stratul de sub coroană, unde gazul fierbinte formează filamente și protuberanțe.' },
  { f: 'HMIIC', n: 'pete solare', d: 'Suprafața vizibilă a Soarelui. Petele întunecate sunt zone cu câmp magnetic foarte puternic.' },
];
const SV_EXPL = {
  kp: 'Indicele Kp măsoară cât de agitat e câmpul magnetic al Pământului, de la 0 la 9. Sub 5 e calm; de la 5 în sus e furtună geomagnetică (G1 la G5).',
  vant: 'Vântul solar e un flux de particule care curge permanent de la Soare. Viteza (km/s) și densitatea (particule pe cm³) arată cât de puternic ajunge la noi.',
  aur: 'Aurora apare când particulele din vânt lovesc atmosfera în zonele polare. De la noi se vede rar, de obicei doar în furtuni puternice.',
};
const SV = { k: NaN, car: null };

const svImg = f => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_${f}.jpg`;
const svCol = k => (k >= 5 ? '#ff6b6b' : k >= 4 ? '#ffd166' : '#7ad37a');
const svG = k => (k >= 9 ? 'G5' : k >= 5 ? 'G' + (Math.min(5, Math.floor(k) - 4)) : 'nu');
function svSanse(k) {
  if (k >= 8) return 'Șanse probabile, dar tot rare la noi. Caută un cer întunecat, spre nord.';
  if (k >= 7) return 'Șanse posibile, dar rare. Dacă vezi un cer verzui spre nord, e aurora.';
  return 'Acum nu e probabil. De la noi, aurora apare de regulă doar când Kp ajunge la 7 sau mai mult.';
}
function svDs(arr, n = 150) {
  if (arr.length <= n) return arr;
  const out = [], pas = arr.length / n;
  for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * pas)]);
  return out;
}

const svKp = () => memo('sv-kp', 600000, async () => rowsNoi(await getJSON(SV_KP))
  .map(r => ({ t: parseTs(r[0]), kp: +r[1] })).filter(x => isFinite(x.t) && isFinite(x.kp)));
const svPrognoza = () => memo('sv-kpf', 3600000, async () => rowsNoi(await getJSON(SV_KPF))
  .map(r => ({ t: parseTs(r[0]), kp: +r[1] })).filter(x => isFinite(x.t) && isFinite(x.kp)));
const svVant = () => memo('sv-vant', 300000, async () => rowsNoi(await getJSON(SV_VANT))
  .map(r => ({ t: parseTs(r[0]), dens: r[1] == null || r[1] === '' ? null : +r[1], viteza: r[2] == null || r[2] === '' ? null : +r[2] }))
  .filter(x => isFinite(x.t)));

function svBare(vals) {
  const box = h('div', { class: 'sv-bars' });
  vals.forEach((v, i) => {
    const b = h('i', { title: 'Kp ' + v.kp.toFixed(1) });
    b.style.setProperty('--h', Math.max(4, v.kp / 9 * 100) + '%');
    b.style.setProperty('--c', svCol(v.kp));
    b.style.transitionDelay = i * 35 + 'ms';
    box.append(b);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in')));
  return box;
}

function svCarusel() {
  const slides = SV_SDO.map((s, i) => h('div', { class: 'sv-slide' + (i ? '' : ' on') },
    h('img', { src: svImg(s.f), alt: 'Soarele: ' + s.n, loading: i ? 'lazy' : 'eager' }),
    h('div', { class: 'sv-halo' })));
  const cap = h('div', { class: 'sv-cap' });
  const dots = SV_SDO.map((_, i) => h('button', { class: 'sv-dot' + (i ? '' : ' on'), 'aria-label': 'imaginea ' + (i + 1), onclick: () => go(i) }));
  const cur = { i: 0 };
  const setCap = () => cap.replaceChildren(h('b', {}, SV_SDO[cur.i].n), h('span', {}, SV_SDO[cur.i].d));
  function go(i) {
    cur.i = (i + SV_SDO.length) % SV_SDO.length;
    slides.forEach((s, k) => s.classList.toggle('on', k === cur.i));
    dots.forEach((d, k) => d.classList.toggle('on', k === cur.i));
    setCap();
  }
  setCap();
  const el = h('div', { class: 'sv-car' }, ...slides,
    h('div', { class: 'sv-bot' }, cap, h('div', { class: 'sv-dots' }, ...dots)));
  let x0 = null;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; });
  el.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) go(cur.i + (dx < 0 ? 1 : -1));
  });
  return { el, next: () => go(cur.i + 1) };
}

function svNotifica(k) {
  if (!(k >= (prefs.sv_prag || 7))) return;
  if (Date.now() - (prefs.sv_notif || 0) < 6 * 3600e3) return;
  prefs.sv_notif = Date.now();
  savePrefs();
  notify('Furtună geomagnetică ' + svG(k), `Kp ${k.toFixed(1)}: aurora poate fi vizibilă mai la sud decât de obicei.`);
  window.sfx && window.sfx('notify');
}

function svAcum(st, kp, kpf) {
  const ult = kp[kp.length - 1];
  const k = ult ? ult.kp : NaN;
  SV.k = k;
  const acum = Date.now();
  const viitor = kpf.filter(x => x.t >= acum - 3 * 3600e3).slice(0, 24);
  const numar = h('div', { class: 'sv-big' }, '0');
  anim.count(numar, 0, isFinite(k) ? k : 0, 1000, v => v.toFixed(1).replace('.', ','));
  st.kpBox.replaceChildren(
    h('div', { class: 'sv-kpr' }, numar,
      h('div', { class: 'sv-kpg', style: { color: svCol(k) } }, svG(k) === 'nu' ? 'liniște geomagnetică' : 'furtună ' + svG(k))),
    h('div', { class: 'sv-txt' }, SV_EXPL.kp),
    h('div', { class: 'pl-sec' }, 'ultimele 3 zile (fiecare bară = 3 ore)'),
    svBare(kp.slice(-24)),
    h('div', { class: 'pl-sec' }, 'prognoza pentru următoarele ore'),
    viitor.length ? svBare(viitor) : h('div', { class: 'pl-note' }, 'Prognoza nu e disponibilă acum.'),
    h('div', { class: 'pl-note' }, 'Atenție: Kp 5 sau mai mult înseamnă furtună geomagnetică; poate deranja GPS-ul și rețelele electrice slabe.'));
}

function svVantRand(st, vant) {
  const sp = vant.filter(x => x.viteza != null && isFinite(x.viteza));
  const de = vant.filter(x => x.dens != null && isFinite(x.dens));
  const ultViteza = sp[sp.length - 1], ultDens = de[de.length - 1];
  st.vantBox.replaceChildren(
    h('div', { class: 'sv-kpr' }, h('div', { class: 'sv-big' }, ultViteza ? String(Math.round(ultViteza.viteza)) : '—'),
      h('div', { class: 'sv-kpg' }, 'km/s, viteza')),
    h('div', { class: 'pl-sec' }, 'viteza în ultima zi'),
    h('div', { class: 'sv-line', html: plLinie(svDs(sp).map(x => x.viteza), '#ffd166') }),
    h('div', { class: 'pl-sec' }, ultDens ? `densitate: ${ultDens.dens.toFixed(1).replace('.', ',')} particule/cm³` : 'densitate'),
    h('div', { class: 'sv-line', html: plLinie(svDs(de).map(x => x.dens), '#8fd3ff') }),
    h('div', { class: 'sv-txt' }, SV_EXPL.vant));
  plDeseneaza(st.vantBox);
}

function svAurora(st) {
  const ts = Math.floor(Date.now() / 600000);
  st.aurBox.replaceChildren(
    h('div', { class: 'sv-aur' }, h('img', { src: SV_AUR + '?t=' + ts, alt: 'Harta auroralei boreale, estimare NOAA', loading: 'lazy' })),
    h('div', { class: 'sv-txt' }, SV_EXPL.aur),
    h('div', { class: 'pl-sec' }, 'șanse de aurora din România'),
    h('div', { class: 'sv-txt' }, isFinite(SV.k) ? svSanse(SV.k) : 'Estimarea nu e disponibilă acum.'));
}

async function svIncarca(st, forta) {
  if (st.busy) return;
  st.busy = true;
  if (forta) for (const k of ['sv-kp', 'sv-kpf', 'sv-vant']) forteaza(k);
  const [kp, kpf, vant] = await Promise.allSettled([svKp(), svPrognoza(), svVant()]);
  st.busy = false;
  if (kp.status === 'fulfilled') {
    svAcum(st, kp.value, kpf.status === 'fulfilled' ? kpf.value : []);
    svNotifica(kp.value.length ? kp.value[kp.value.length - 1].kp : NaN);
  } else st.kpBox.replaceChildren(plErr(kp.reason, () => svIncarca(st, true)));
  if (vant.status === 'fulfilled') svVantRand(st, vant.value);
  else st.vantBox.replaceChildren(plErr(vant.reason, () => svIncarca(st, true)));
  svAurora(st);
}

register({
  id: 'soare', name: 'Vremea spațială', icon: 'sun3', color: '#e3a21a',
  build(el, st) {
    st.car = svCarusel();
    st.kpBox = h('div');
    st.vantBox = h('div');
    st.aurBox = h('div');
    st.kpBox.append(anim.dots());
    st.pv = pivot('SPAȚIU', [
      { title: 'acum', el: h('div', {}, st.car.el, st.kpBox) },
      { title: 'vânt solar', el: st.vantBox },
      { title: 'aurora', el: st.aurBox },
    ]);
    el.append(st.pv, appbar([{ icon: 'refresh', label: 'reîmprospătează', run: () => svIncarca(st, true) },
      { icon: 'bell', label: 'alertă furtună', run: () => sheet('anunță-mă când Kp ajunge la', [5, 6, 7, 8].map(v => ({ label: (prefs.sv_prag || 7) === v ? '✓ Kp ' + v : 'Kp ' + v, run: () => { prefs.sv_prag = v; savePrefs(); toast('Te anunț de la Kp ' + v); } })).concat([{ label: 'fără alerte', run: () => { prefs.sv_prag = 99; savePrefs(); } }])) }]));
  },
  show(el, st) {
    svIncarca(st, false);
    clearInterval(st.t1);
    st.t1 = setInterval(() => st.car.next(), 9000);
    clearInterval(st.t2);
    st.t2 = setInterval(() => svIncarca(st, false), 300000);
  },
  hide(el, st) { clearInterval(st.t1); clearInterval(st.t2); },
  kill(st) { clearInterval(st.t1); clearInterval(st.t2); },
  async live(L) {
    const kp = await svKp();
    const ult = kp[kp.length - 1];
    if (!ult) return;
    const k = ult.kp;
    SV.k = k;
    L.tile.dataset.kp = k;   // aurora plăcii (lib/vii.js)
    svNotifica(k);
    if (L.size === 's') {
      L.hasBack = false;
      L.tile.querySelector('.badge').textContent = k >= 5 ? String(Math.floor(k)) : '';
      return;
    }
    const bare = kp.slice(-24);
    L.front.replaceChildren(
      h('div', { class: 'photo', style: { backgroundImage: `url("${svImg('0193')}")` } }),
      L.size === 'w' ? h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: '24px', padding: '14px 10px 4px', background: 'linear-gradient(transparent,rgba(0,0,0,.8))', display: 'flex', alignItems: 'flex-end', gap: '10px' } },
        h('div', { style: { flex: 1 } }, h('div', { class: 'wg-k' }, 'indice Kp · ' + (k >= 5 ? 'furtună geomagnetică' : k >= 4 ? 'agitat' : 'liniștit')),
          h('div', { style: { fontSize: '30px', fontWeight: 300, color: svCol(k) } }, k.toFixed(1))),
        h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '2px', height: '38px' } }, ...bare.map(b => h('i', { style: { display: 'block', width: '5px', height: Math.max(3, b.kp / 9 * 38) + 'px', background: svCol(b.kp) } })))) : null,
      L.size === 'w' ? null : h('div', { class: 'sv-tk', style: { background: svCol(k) } }, 'Kp ' + k.toFixed(1)));
    L.back.replaceChildren(
      h('div', { class: 'small' }, 'furtună geomagnetică:'),
      h('div', { class: 'big' }, svG(k)),
      h('div', { class: 'mid clip' }, k >= 5 ? 'vezi pagina pentru detalii' : 'cerul e liniștit'));
    L.hasBack = L.size === 'm';
    L.tile.querySelector('.badge').textContent = '';
  },
});

window.MZ_RAPORT.soare = raportCache(async () => {
  const kp = await svKp();
  const ult = kp[kp.length - 1];
  const k = ult ? ult.kp : NaN;
  return {
    titlu: 'Vremea spațială',
    valoare: 'Kp ' + (isFinite(k) ? k.toFixed(1).replace('.', ',') : '—'),
    detaliu: k >= 5 ? `furtună geomagnetică ${svG(k)}` : 'fără furtună geomagnetică',
    nivel: k >= 7 ? 'alerta' : k >= 5 ? 'atentie' : 'ok',
  };
});

})();
