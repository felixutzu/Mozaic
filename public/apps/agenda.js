'use strict';
// Mozaic — aplicațiile Calendar, Sarcini și Oameni. Datele sunt comune cu Mozaic Clasic
// (/.mozaic/calendar.json, sarcini.json, contacte.json), în același format.
(() => {
  // ---------- iconițe lipsă ----------
  P.cal = P.cal || '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>';
  P.check = P.check || '<rect x="3" y="3" width="18" height="18"/><path d="M7 12.5l3.5 3.5L17 8.5" stroke-linecap="round"/>';
  P.people = P.people || '<circle cx="8.5" cy="8" r="3.5"/><path d="M2.5 20.5c0-3.6 2.7-6.5 6-6.5s6 2.9 6 6.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.2c3.4.1 5.5 2.7 5.5 6.3"/>';
  P.star = P.star || '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z"/>';
  P.call = P.call || '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>';
  P.az = P.az || '<path d="M3 19l4.5-14L12 19M4.8 14h6.4M15 5h6l-6 14h6"/>';

  // ---------- animații (nucleul nu le are încă; dacă apar global, le folosim pe ale lor) ----------
  const anim = window.anim || {
    stagger(root, step = 38) {
      [...root.children].forEach((c, i) => c.animate(
        [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: Math.min(i, 14) * step, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    },
    pop(el) { el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' }); },
    shake(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 300 }); },
    pulse(el) { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 400 }); },
    count(el, from, to, ms = 700, fmt = v => String(Math.round(v))) {
      const t0 = performance.now();
      const f = now => {
        const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    },
  };

  document.head.append(h('style', {}, `
.dots{display:flex;gap:10px;justify-content:center;align-items:center;height:44px;margin-top:28px}
.dots i{width:9px;height:9px;background:var(--accent);display:block;animation:dotsRun 1.3s infinite cubic-bezier(.5,0,.5,1) both}
.dots i:nth-child(2){animation-delay:.12s}.dots i:nth-child(3){animation-delay:.24s}.dots i:nth-child(4){animation-delay:.36s}.dots i:nth-child(5){animation-delay:.48s}
@keyframes dotsRun{0%,100%{transform:translateY(0);opacity:.25}40%{transform:translateY(-14px);opacity:1}}
.app-cnt{font-size:17px;color:var(--accent);margin:0 0 12px}
.fm-lb{display:grid;gap:6px;font-size:14px;color:var(--sub);margin-bottom:16px}
.fm-row{display:flex;align-items:center;gap:14px;font-size:18px;min-height:44px;margin-bottom:16px}
.fm-chips{display:flex;flex-wrap:wrap;gap:8px}
.fm-chip{padding:9px 12px;border:2px solid var(--fg);font-size:15px;color:var(--fg)}
.fm-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
/* Calendar */
.cal-day{font-size:52px;font-weight:200;line-height:1;text-transform:lowercase;margin-top:6px}
.cal-date{font-size:17px;color:var(--sub);margin:4px 0 8px}
.cal-allday{display:block;width:100%;text-align:left;color:#fff;padding:9px 10px;margin:0 0 6px;font-size:16px;font-weight:300}
.cal-tl{position:relative;margin-top:8px}
.cal-hr{position:absolute;left:0;right:0;border-top:1px solid var(--line);font-size:12px;color:var(--sub)}
.cal-hr span{position:absolute;top:-9px;left:0;background:var(--bg);padding-right:6px}
.cal-evs{position:absolute;left:52px;right:4px;top:0;bottom:0}
.cal-ev{position:absolute;color:#fff;padding:4px 7px;overflow:hidden;font-size:15px;font-weight:300;line-height:1.2;border:0;text-align:left;box-sizing:border-box}
.cal-ev small{display:block;font-size:12px;opacity:.9}
.cal-now{position:absolute;left:44px;right:0;height:2px;background:#e81123;z-index:2;transition:top .6s}
.cal-now::before{content:'';position:absolute;left:-5px;top:-4px;width:10px;height:10px;border-radius:50%;background:#e81123}
.cal-gh{display:flex;align-items:baseline;gap:10px;margin:22px 0 6px;font-size:34px;font-weight:200}
.cal-gh span{font-size:15px;color:var(--sub)}
.cal-mt{display:flex;align-items:center;justify-content:space-between;margin-top:6px}
.cal-mt b{font-size:34px;font-weight:200;text-transform:lowercase}
.cal-mt span{display:flex;gap:4px}
.cal-nb{width:44px;height:44px;display:grid;place-items:center}
.cal-nb svg{width:20px;height:20px}
.cal-wd{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:12px;color:var(--sub);margin:10px 0 4px}
.cal-mw{position:relative;height:312px;overflow:hidden;touch-action:pan-y}
.cal-mg{position:absolute;left:0;right:0;top:0;height:312px;display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:52px}
.cal-d{display:flex;flex-direction:column;align-items:center;padding-top:4px;background:none;border:0;color:var(--fg);font:inherit;font-size:16px;font-weight:300;min-width:0}
.cal-d.out{opacity:.35}
.cal-d .n{width:34px;height:34px;line-height:34px;text-align:center;border-radius:50%}
.cal-d.today .n{box-shadow:inset 0 0 0 2px var(--accent);color:var(--accent)}
.cal-d.sel .n{background:var(--accent);color:#fff;box-shadow:none}
.cal-pts{display:flex;gap:3px;height:6px;margin-top:2px}
.cal-pts i{width:5px;height:5px;display:block}
.cal-dls{margin-top:10px;border-top:1px solid var(--line)}
.cal-hol{display:inline-block;margin:0 0 8px;padding:5px 10px;background:#e81123;color:#fff;font-size:14px;font-weight:300;animation:calPop .5s cubic-bezier(.2,1.5,.4,1) backwards}
@keyframes calPop{from{opacity:0;transform:scale(.7)}}
.cal-wk{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:6px 0 12px}
.cal-wk button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0 6px;min-height:58px;background:var(--panel);color:var(--fg);border:0;font:inherit;transition:transform .15s}
.cal-wk button:active{transform:scale(.93)}
.cal-wk small{font-size:11px;color:var(--sub);text-transform:uppercase}
.cal-wk b{font-size:19px;font-weight:300}
.cal-wk .today{background:var(--accent)}.cal-wk .today small{color:#fff}
.cal-wk .hol b{color:#ff6b6b}.cal-wk .today.hol b{color:#fff}
.cal-wk .pt{display:flex;gap:2px;height:5px}.cal-wk .pt i{width:5px;height:5px;display:block}
.cal-next{display:flex;align-items:center;gap:14px;width:100%;text-align:left;color:#fff;padding:14px;margin:0 0 10px;border:0;animation:fxIn .5s backwards}
.cal-next .tm{font-size:34px;font-weight:200;line-height:1}
.cal-next .tx{min-width:0;flex:1}.cal-next .tt{font-size:19px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal-next small{display:block;font-size:13px;opacity:.85;margin-top:2px}
.cal-free{display:flex;align-items:center;gap:12px;background:var(--panel);padding:10px 12px;margin:0 0 10px;animation:fxIn .5s backwards}.cal-free svg{width:30px;height:30px;color:#d24726;flex:none}.cal-free div{flex:1;min-width:0}.cal-free b{display:block;font-weight:400;font-size:18px}.cal-free small{color:var(--sub);font-size:14px}.cal-free .btn{min-height:44px;padding:0 14px}
.cal-es .es{padding:10px 10px 6px}.cal-es .es-ic{width:72px;height:72px}.cal-es .es-ic svg{width:34px;height:34px}.cal-es .es-t{font-size:22px}
.cal-past{position:absolute;left:0;right:0;top:0;background:rgba(0,0,0,.38);pointer-events:none;z-index:1}
.cal-hr.cur span{color:#e81123;font-weight:600}
.cal-d.hol .n{color:#ff6b6b}
.cal-d.today.hol .n{color:var(--accent)}
.cal-d.sel.hol .n{color:#fff}
.cal-quick{margin:2px 0 6px}
.cal-wgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:8px;margin-top:10px}
.cal-wd1{background:var(--panel);padding:6px 8px 8px;min-height:64px}
.cal-wd1.today{box-shadow:inset 3px 0 0 var(--accent)}.cal-wd1.past{opacity:.6}
.cal-wh{display:flex;align-items:baseline;gap:8px;width:100%;min-height:36px;text-align:left;color:var(--fg)}
.cal-wh b{font-size:28px;font-weight:200}.cal-wh span{font-size:14px;color:var(--sub);text-transform:capitalize;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal-wd1.today .cal-wh b{color:var(--accent)}.cal-wn{font-style:normal;font-size:13px;color:var(--sub)}
.cal-wc{display:block;width:100%;text-align:left;border-left:4px solid var(--accent);background:rgba(255,255,255,.05);padding:7px 9px;margin:4px 0 0;font-size:16px;font-weight:300;min-height:44px;color:var(--fg)}
.cal-wc small{display:block;font-size:12px;color:var(--sub)}
.cal-wf{font-size:13px;color:var(--sub);padding:2px 0 0}
.tile .cal-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s}
.tile .cal-wb:active{transform:scale(.9)}.tile .cal-wb svg{width:20px;height:20px}
.tile .cal-wr{display:flex;align-items:baseline;gap:8px;font-size:15px;line-height:1.3;min-height:22px;white-space:nowrap;overflow:hidden}
.tile .cal-wr b{font-weight:300;font-size:15px;min-width:42px;font-variant-numeric:tabular-nums}.tile .cal-wr span{overflow:hidden;text-overflow:ellipsis}
.cal-hd{display:flex;align-items:center;gap:10px;padding:12px 4px 4px;font-size:15px;color:#ff8a8a}
.cal-hd i{width:8px;height:8px;background:#e81123;display:block;flex:none}
.sar-prog{height:6px;background:var(--panel);margin:2px 0 14px;overflow:hidden}
.sar-prog i{display:block;height:100%;width:100%;background:var(--accent);transform-origin:0 50%;transform:scaleX(0);transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.sar-gh{display:flex;align-items:center;gap:8px;margin:18px 0 2px;font-size:15px;text-transform:uppercase;letter-spacing:1px;animation:fxIn .45s backwards}
.sar-gh i{width:10px;height:10px;display:block}.sar-gh span{color:var(--sub);margin-left:auto;letter-spacing:0}
.sar-due{padding:4px 8px;background:var(--panel);font-size:13px}
.sar-due.late{background:#e81123;color:#fff}.sar-due.today{background:#fa6800;color:#fff}.sar-due.soon{background:var(--accent);color:#fff}
.sar-stats{display:flex;gap:8px;margin-bottom:6px}
.sar-stats div{flex:1;background:var(--panel);padding:10px;font-size:13px;color:var(--sub)}.sar-stats b{display:block;font-size:28px;font-weight:200;color:var(--fg)}
.oam-bd{display:flex;align-items:center;gap:12px;padding:10px 12px;margin:0 0 12px;background:var(--panel);animation:fxIn .5s backwards;font-size:15px;width:100%;text-align:left;color:var(--fg);border:0}
.oam-bd svg{width:26px;height:26px;color:#fa6800;flex:none}.oam-bd b{font-weight:400}.oam-bd small{display:block;color:var(--sub);font-size:13px}
/* Sarcini */
.sar-quick{margin-bottom:12px}
.tile .sar-wr{display:flex;align-items:center;gap:10px;min-height:44px;width:100%;text-align:left;color:#fff;font-size:16px;font-weight:300;transition:transform .12s;overflow:hidden;white-space:nowrap}
.tile .sar-wr:active{transform:scale(.97)}
.tile .sar-wr i{flex:none;width:28px;height:28px;border:2px solid #fff;border-radius:50%;display:grid;place-items:center;transition:background .25s;margin-left:2px}
.tile .sar-wr i svg{width:18px;height:18px;opacity:0;transition:opacity .2s}
.tile .sar-wr.on i{background:#fff;color:var(--accent)}.tile .sar-wr.on i svg{opacity:1}
.tile .sar-wr.on span{text-decoration:line-through;opacity:.7}
.tile .sar-wr span{overflow:hidden;text-overflow:ellipsis;flex:1}.tile .sar-wr em{font-style:normal;background:#e81123;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:12px;flex:none}
.sar-row{display:flex;align-items:center;gap:14px;padding:9px 0;border-bottom:1px solid var(--line);touch-action:pan-y;background:var(--bg);position:relative}
.sar-cb{flex:none;width:48px;height:48px;border:2px solid var(--fg);border-radius:50%;display:grid;place-items:center;color:#fff;transition:background .3s,border-color .3s}
.sar-cb svg{width:26px;height:26px}
.sar-cb path{stroke-dasharray:24;stroke-dashoffset:24;transition:stroke-dashoffset .4s .15s}
.sar-cb.on{background:var(--accent);border-color:var(--accent)}
.sar-cb.on path{stroke-dashoffset:0}
.sar-tx{flex:1;min-width:0}
.sar-t1{font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sar-tt{position:relative;display:inline-block;max-width:calc(100% - 18px);overflow:hidden;text-overflow:ellipsis;vertical-align:bottom;transition:color .3s}
.sar-tt i{position:absolute;left:0;right:0;top:56%;height:2px;background:var(--fg);transform:scaleX(0);transform-origin:0 50%;transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.sar-row.on .sar-tt i{transform:scaleX(1)}
.sar-row.on .sar-tt{color:var(--sub)}
.sar-pri{color:#e81123;font-weight:600;margin-right:6px}
.sar-due{font-size:14px;color:var(--sub);flex:none}
/* Oameni */
.oam-favs{display:flex;gap:6px;overflow-x:auto;margin:0 -2px 8px;padding:2px;scrollbar-width:none}
.oam-fv{flex:none;width:68px;display:flex;flex-direction:column;align-items:center;gap:4px;color:var(--fg);font-size:12px;min-height:44px}
.oam-fv span{max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.oam-rw{display:flex;align-items:center}.oam-rw .item{flex:1;min-width:0}
.oam-call{flex:none;width:48px;height:48px;display:grid;place-items:center;color:var(--accent)}.oam-call svg{width:24px;height:24px}.oam-call:active{transform:scale(.85)}
.tile .oam-fw{text-decoration:none;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;min-width:0;flex:1}
.tile .oam-fw .oam-av{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.22)!important;font-size:18px;transition:transform .12s}
.tile .oam-fw:active .oam-av{transform:scale(.9)}
.tile .oam-fw span{font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.oam-sep{display:flex;align-items:center;justify-content:center;width:52px;height:52px;color:#fff;font-size:30px;font-weight:300;margin:18px 0 6px;text-transform:uppercase}
.oam-av{flex:none;width:48px;height:48px;display:grid;place-items:center;color:#fff;font-size:17px;font-weight:300;text-transform:uppercase}
.oam-av.xl{width:132px;height:132px;font-size:56px;font-weight:200}
.oam-c .tx{min-width:0}
.oam-nm{font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oam-jg{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.oam-jg button{aspect-ratio:1;font-size:26px;font-weight:300;color:#fff;display:grid;place-items:center;background:var(--accent)}
.oam-jg button.dis{background:var(--panel);color:var(--sub)}
.oam-name{font-size:46px;font-weight:200;line-height:1.1;margin:16px 0 4px;word-break:break-word}
.oam-act{display:block;padding:12px 0;border-bottom:1px solid var(--line);font-size:24px;font-weight:300;color:var(--fg);text-decoration:none}
.oam-act span{display:block;font-size:14px;color:var(--sub);margin-top:2px;word-break:break-word}
.oam-act.dis{opacity:.35}
.oam-act:active{color:var(--accent)}
.oam-note{margin-top:18px;color:var(--sub);white-space:pre-wrap}
.oam-mos{width:100%;height:100%;box-sizing:border-box;padding:6px;display:grid;gap:4px}
.oam-ms{display:grid;place-items:center;color:#fff;font-weight:300;font-size:22px;text-transform:uppercase;min-width:0;min-height:0;overflow:hidden}
`));

  // ---------- utilitare comune ----------
  const dots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fm = (text, ...ctl) => h('label', { class: 'fm-lb' }, text, ...ctl);
  const PAL = ['#d24726', '#2d89ef', '#00aba9', '#7e3878', '#603cba', '#00a300', '#e3a21a', '#fa6800', '#2b5797', '#c0392b'];
  const hashOf = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const colorOf = s => PAL[hashOf(s) % PAL.length];
  const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => keyOf(new Date());
  const sod = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const parseDT = s => {
    const [dk, tm = '00:00'] = String(s).split('T');
    const [y, m, d] = dk.split('-').map(Number);
    const [hh, mi] = tm.split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mi || 0);
  };
  const minsOf = s => { const [hh, mi] = String(s).slice(11, 16).split(':').map(Number); return (hh || 0) * 60 + (mi || 0); };
  const dayKey = s => String(s).slice(0, 10);
  const dmy = d => `${d.getDate()} ${LUNI[d.getMonth()]}`;
  const dayLabel = d => `${ZILE[d.getDay()]}, ${dmy(d)}`;

  // date în /.mozaic (format comun cu Mozaic Clasic)
  const cache = {};
  async function readList(path) {
    const r = await fetch(fileUrl(path), { cache: 'no-store' });
    if (r.status === 404) return [];
    if (!r.ok) throw new Error('eroare ' + r.status);
    const j = await r.json();
    if (!Array.isArray(j)) throw Error('Format de agendă invalid');
    return j;
  }
  async function fetchList(path, fresh) {
    const c = cache[path];
    if (!fresh && c && Date.now() - c.t < 12000) return c.v;
    const v = await readList(path);
    cache[path] = { v, t: Date.now() };
    return v;
  }
  async function writeList(path, list) {
    await api('/file?path=' + encodeURIComponent(path), { method: 'PUT', body: JSON.stringify(list) });
    cache[path] = { v: list, t: Date.now() };
    if (path === CAL.path || path === SAR.path) window.dispatchEvent(new Event('mz-agenda'));
  }
  // st.ok = citirea a reușit; dacă nu, nu se mai scrie nimic (ca să nu se piardă date)
  async function load(st) {
    try { st.data = await fetchList(st.path, true); st.ok = true; }
    catch (e) { st.ok = false; if (!st.data) st.data = []; toast('Nu s-au putut citi datele: ' + e.message); }
  }
  async function store(st, list) {
    if (!st.ok) { toast('Datele nu s-au citit; nu se pot salva.'); return false; }
    try { await writeList(st.path, list); st.data = list; return true; }
    catch (e) { toast('Nu s-a putut salva: ' + e.message); return false; }
  }
  // formular pe tot ecranul: form(close) întoarce { nodes, save }
  function openLayer(app, title, form) {
    layer((el, close) => {
      const f = form(close);
      el.append(appHead(app, title).el, h('div', { class: 'app-body' }, f.nodes), appbar([
        { icon: 'save', label: 'salvează', run: f.save },
        { icon: 'x', label: 'anulează', run: close },
      ]));
    });
  }
  function swipeRight(el, onDone) {
    let x0 = null, y0 = 0, dx = 0, drag = false;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.sar-cb')) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; });
    el.addEventListener('pointermove', e => {
      if (x0 == null) return;
      dx = e.clientX - x0;
      if (!drag && dx > 14 && dx > Math.abs(e.clientY - y0) * 1.5) drag = true;
      if (drag) { el.style.transition = 'none'; el.style.transform = `translateX(${Math.min(dx, 170)}px)`; }
    });
    const end = () => {
      if (x0 == null) return;
      const big = drag && dx > 120;
      x0 = null; drag = false;
      el.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
      el.style.transform = '';
      if (big) onDone();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { x0 = null; drag = false; el.style.transition = 'transform .25s'; el.style.transform = ''; });
  }

  // ---------- sărbători legale românești ----------
  const holCache = {};
  function holidays(y) {
    if (holCache[y]) return holCache[y];
    const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    const mo = Math.floor((d + e + 114) / 31), da = ((d + e + 114) % 31) + 1;
    const pasti = new Date(y, mo - 1, da + 13); // Paștele ortodox (calendar iulian + 13 zile)
    const M = {};
    const put = (dt, n) => { M[keyOf(dt)] = n; };
    [['01-01', 'Anul Nou'], ['01-02', 'Anul Nou'], ['01-06', 'Boboteaza'], ['01-07', 'Sf. Ioan Botezătorul'], ['01-24', 'Ziua Unirii'],
      ['05-01', 'Ziua Muncii'], ['06-01', 'Ziua Copilului'], ['08-15', 'Adormirea Maicii Domnului'], ['11-30', 'Sf. Andrei'],
      ['12-01', 'Ziua Națională'], ['12-25', 'Crăciunul'], ['12-26', 'Crăciunul']].forEach(([k, n]) => { M[`${y}-${k}`] = n; });
    put(addDays(pasti, -2), 'Vinerea Mare'); put(pasti, 'Paștele'); put(addDays(pasti, 1), 'Paștele (a doua zi)');
    put(addDays(pasti, 49), 'Rusaliile'); put(addDays(pasti, 50), 'Rusaliile (a doua zi)');
    return (holCache[y] = M);
  }
  const holOf = k => holidays(+k.slice(0, 4))[k] || '';

  // =====================================================================
  // CALENDAR
  // =====================================================================
  const CAL = { path: '/.mozaic/calendar.json', color: '#d24726' };
  const HH = 48; // pixeli pe oră, în vederea „azi”
  const MEM = [['0', 'fără'], ['5', '5 min'], ['15', '15 min'], ['30', '30 min'], ['60', '1 oră'], ['1440', '1 zi']];
  const CAL_WD = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const evEnd = ev => ev.sfarsit || ev.start;
  const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
  const REP = [['', 'nu se repetă'], ['zilnic', 'zilnic'], ['lucratoare', 'luni–vineri'], ['saptamanal', 'săptămânal'], ['lunar', 'lunar'], ['anual', 'anual']];
  const repLabel = v => (REP.find(r => r[0] === v) || REP[0])[1];
  const dayDiff = (a, b) => Math.round((parseDT(b) - parseDT(a)) / 86400000);
  // un eveniment care se repetă apare în ziua k? (doar pentru evenimente de o singură zi)
  function recurs(ev, k) {
    const r = ev.repeta, s0 = dayKey(ev.start);
    if (!r || k < s0 || dayKey(evEnd(ev)) !== s0) return false;
    if (ev.repetaPanaLa && k > ev.repetaPanaLa) return false;
    const a = parseDT(s0), b = parseDT(k);
    if (r === 'zilnic') return true;
    if (r === 'lucratoare') return b.getDay() > 0 && b.getDay() < 6;
    if (r === 'saptamanal') return dayDiff(s0, k) % 7 === 0;
    if (r === 'lunar') return b.getDate() === Math.min(a.getDate(), new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate());
    if (r === 'anual') return b.getMonth() === a.getMonth() && b.getDate() === a.getDate();
    return false;
  }
  const occ = (ev, k) => ({ ...ev, start: k + ev.start.slice(10), sfarsit: k + evEnd(ev).slice(10), _occ: true });
  function eventsOn(list, k) {
    const out = [];
    for (const ev of list) {
      if (dayKey(ev.start) <= k && k <= dayKey(evEnd(ev))) out.push(ev);
      else if (ev.repeta && recurs(ev, k)) out.push(occ(ev, k));
    }
    return out.sort(byStart);
  }
  // următoarele n evenimente (de acum încolo), cu repetări
  function upcoming(list, n, days = 45) {
    const now = new Date(), out = [];
    for (let i = 0; i < days && out.length < n; i++) {
      for (const ev of eventsOn(list, keyOf(addDays(now, i)))) if (parseDT(evEnd(ev)) > now) out.push(ev);
    }
    return out.slice(0, n);
  }
  // „dentist mâine la 15:30”, „raport vineri”, „ziua lui Ion 12.03” -> { titlu, day, time }
  const DAYW = { azi: 0, 'mâine': 1, maine: 1, 'poimâine': 2, poimaine: 2 };
  const WDN = { duminica: 0, 'duminică': 0, luni: 1, marti: 2, 'marți': 2, miercuri: 3, joi: 4, vineri: 5, sambata: 6, 'sâmbătă': 6, 'sâmbata': 6 };
  function parseQuick(text) {
    let t = ' ' + text.trim() + ' ', day = '', time = '', pri = '', cat = '';
    const base = sod(new Date());
    let m;
    if ((m = t.match(/\s#([^\s#!]+)/))) { cat = m[1]; t = t.replace(m[0], ' '); }
    if ((m = t.match(/\s!+(?=\s)/))) { pri = 'mare'; t = t.replace(m[0], ' '); }
    if ((m = t.match(/\s(?:la|ora)?\s*(\d{1,2}):(\d{2})(?=\s)/i)) && +m[1] < 24 && +m[2] < 60) { time = pad(+m[1]) + ':' + m[2]; t = t.replace(m[0], ' '); }
    else if ((m = t.match(/\s(?:la|ora)\s+(\d{1,2})[.:](\d{2})(?=\s)/i)) && +m[1] < 24 && +m[2] < 60) { time = pad(+m[1]) + ':' + m[2]; t = t.replace(m[0], ' '); }
    else if ((m = t.match(/\s(?:la|ora)\s+(\d{1,2})(?:\s*(?:h|fix))?(?=\s)/i)) && +m[1] < 24) { time = pad(+m[1]) + ':00'; t = t.replace(m[0], ' '); }
    if ((m = t.match(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=\s)/))) {
      let y = m[3] ? +m[3] : base.getFullYear(); if (y < 100) y += 2000;
      let d = new Date(y, +m[2] - 1, +m[1]);
      if (!m[3] && d < base) d = new Date(y + 1, +m[2] - 1, +m[1]);
      day = keyOf(d); t = t.replace(m[0], ' ');
    } else {
      const w = t.toLowerCase().match(/\s(azi|mâine|maine|poimâine|poimaine|luni|marți|marti|miercuri|joi|vineri|sâmbătă|sâmbata|sambata|duminică|duminica)(?=\s)/);
      if (w) {
        const k = w[1];
        if (k in DAYW) day = keyOf(addDays(base, DAYW[k]));
        else { let n = (WDN[k] - base.getDay() + 7) % 7; if (n === 0) n = 7; day = keyOf(addDays(base, n)); }
        t = t.slice(0, w.index) + ' ' + t.slice(w.index + w[0].length);
      }
    }
    return { titlu: t.replace(/\s+/g, ' ').trim(), day, time, pri, cat };
  }
  async function addQuickEvent(text) {
    const q = parseQuick(text);
    if (!q.titlu) { toast('Scrie un titlu.'); return null; }
    const day = q.day || todayKey();
    let start, sfarsit;
    if (q.time) { const e = new Date(parseDT(day + 'T' + q.time).getTime() + 3600000); start = `${day}T${q.time}`; sfarsit = `${keyOf(e)}T${hm(e)}`; }
    else { start = `${day}T00:00`; sfarsit = `${day}T23:59`; }
    const ev = { id: newId('c'), titlu: q.titlu, loc: '', start, sfarsit, toataZiua: !q.time, memento: q.time ? 15 : 0, note: '' };
    const list = await fetchList(CAL.path, true);
    await writeList(CAL.path, [...list, ev]);
    toast(`${q.titlu} · ${dayLabel(parseDT(day))}${q.time ? ' ' + q.time : ''}`);
    return ev;
  }

  const monthTitle = c => `${LUNI[c.getMonth()]} ${c.getFullYear()}`;

  function stopNow(st) { clearInterval(st.timer); st.timer = 0; }
  function placeNow(st) {
    if (!st.nowEl) return;
    const d = new Date();
    const y = ((d.getHours() * 60 + d.getMinutes()) / 60 - (st.h0 || 0)) * HH;
    st.nowEl.style.top = y + 'px';
    if (st.pastEl) st.pastEl.style.height = y + 'px';
  }
  function detail(st, ev) {
    dialog((box, close) => {
      const when = ev.toataZiua ? 'toată ziua' : `${hm(parseDT(ev.start))}–${hm(parseDT(evEnd(ev)))}`;
      box.append(h('h3', {}, ev.titlu),
        h('p', {}, dayLabel(parseDT(ev.start)) + ' · ' + when),
        ev.loc ? h('p', {}, ev.loc) : null,
        ev.repeta ? h('p', { class: 'sub' }, 'se repetă: ' + repLabel(ev.repeta) + (ev.repetaPanaLa ? ' până pe ' + ev.repetaPanaLa.split('-').reverse().join('.') : '')) : null,
        ev.note ? h('p', {}, ev.note) : null,
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => { close(); openEvent(st, st.data.find(x => x.id === ev.id) || ev); } }, ev.repeta ? 'editează seria' : 'editează'),
          h('button', { class: 'btn', style: { color: '#ff5a5a' }, onclick: () => { close(); delEvent(st, ev); } }, 'șterge')));
    });
  }
  async function delEvent(st, ev) {
    if (!(await confirmBox('Ștergere', ev.repeta ? `Ștergeți „${ev.titlu}” (toată seria)?` : `Ștergeți „${ev.titlu}”?`, 'șterge'))) return;
    if (await store(st, st.data.filter(x => x.id !== ev.id))) { toast('programare ștearsă'); paintAll(st); }
  }
  function evItem(st, ev) {
    return h('button', { class: 'item', onclick: () => detail(st, ev) },
      h('div', { class: 'sq', style: { background: colorOf(ev.id) } }, ev.toataZiua ? 'zi' : hm(parseDT(ev.start))),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, ev.titlu),
        h('div', { class: 't2' }, [ev.toataZiua ? 'toată ziua' : '', ev.loc || '', ev.repeta ? '↻ ' + repLabel(ev.repeta) : ''].filter(Boolean).join(' · '))));
  }

  // vederea „azi”: axă orară 0–24, cu linia „acum”
  function paintAzi(st) {
    const box = st.pA;
    stopNow(st);
    box.replaceChildren();
    if (!st.data) return box.append(dots());
    const now = new Date(), k = keyOf(now), evs = eventsOn(st.data, k);
    const cnt = h('span', {}, '0');
    const qi = h('input', { class: 'field cal-quick', placeholder: 'adaugă rapid: dentist mâine la 15:30', autocomplete: 'off', enterkeyhint: 'done' });
    qi.addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const v = qi.value.trim(); if (!v) return anim.shake(qi);
      const ev = await addQuickEvent(v);
      if (ev) { st.data = await fetchList(CAL.path, true); paintAll(st); }
    });
    const hol = holOf(k);
    box.append(qi,
      h('div', { class: 'cal-day' }, ZILE[now.getDay()]),
      h('div', { class: 'cal-date' }, `${now.getDate()} ${LUNI[now.getMonth()]} ${now.getFullYear()}`),
      ...(hol ? [h('div', { class: 'cal-hol' }, 'sărbătoare legală · ' + hol)] : []));
    // săptămâna curentă
    const mon = addDays(sod(now), -((now.getDay() + 6) % 7));
    const wk = h('div', { class: 'cal-wk' }, Array.from({ length: 7 }, (_, i) => {
      const d = addDays(mon, i), dk = keyOf(d), es = eventsOn(st.data, dk);
      return h('button', { class: (dk === k ? 'today ' : '') + (holOf(dk) ? 'hol' : ''), 'aria-label': dayLabel(d),
        onclick: () => { st.selKey = dk; st.cur = new Date(d.getFullYear(), d.getMonth(), 1); st.pv?.querySelector('.pv-pages')?.go(3); paintLuna(st); } },
      h('small', {}, CAL_WD[i]), h('b', {}, String(d.getDate())),
      h('span', { class: 'pt' }, es.slice(0, 3).map(ev => h('i', { style: { background: dk === k ? '#fff' : colorOf(ev.id) } }))));
    }));
    box.append(wk);
    anim.stagger(wk);
    box.append(h('div', { class: 'app-cnt' }, cnt, evs.length === 1 ? ' programare azi' : ' programări azi'));
    anim.count(cnt, 0, evs.length, 600);
    const nowM = now.getHours() * 60 + now.getMinutes();
    const nxt = evs.filter(ev => !ev.toataZiua && minsOf(ev.start) >= nowM).sort(byStart)[0];
    if (nxt) {
      const dm = minsOf(nxt.start) - nowM;
      box.append(h('button', { class: 'cal-next', style: { background: colorOf(nxt.id) }, onclick: () => detail(st, nxt) },
        h('div', { class: 'tm' }, hm(parseDT(nxt.start))),
        h('div', { class: 'tx' }, h('div', { class: 'tt' }, nxt.titlu),
          h('small', {}, (dm < 60 ? `peste ${dm} min` : `peste ${Math.floor(dm / 60)} h ${dm % 60 ? dm % 60 + ' min' : ''}`) + (nxt.loc ? ' · ' + nxt.loc : '')))));
    } else if (!evs.length) {
      box.append(h('div', { class: 'cal-free' }, h('span', { html: ic('cal', '') }),
        h('div', {}, h('b', {}, 'zi liberă'), h('small', {}, hol ? 'Azi este ' + hol + '.' : 'Nicio programare azi.')),
        h('button', { class: 'btn acc', onclick: () => openEvent(st, null) }, 'adaugă')));
    }
    const allDay = evs.filter(ev => ev.toataZiua);
    if (allDay.length) {
      const ad = h('div', {}, allDay.map(ev => h('button', { class: 'cal-allday', style: { background: colorOf(ev.id) }, onclick: () => detail(st, ev) }, ev.titlu)));
      box.append(ad);
      anim.stagger(ad);
    }
    const first = evs.filter(ev => !ev.toataZiua).map(ev => (dayKey(ev.start) < k ? 0 : Math.floor(minsOf(ev.start) / 60)));
    const h0 = st.h0 = Math.min(Math.max(7, Math.min(now.getHours() - 1, 17)), ...first);   // axa pornește puțin înainte de „acum”, iar antetul rămâne vizibil
    const tl = h('div', { class: 'cal-tl', style: { height: (24 - h0) * HH + 'px' } });
    for (let hr = h0; hr < 24; hr++) tl.append(h('div', { class: 'cal-hr' + (hr === now.getHours() ? ' cur' : ''), style: { top: (hr - h0) * HH + 'px' } }, h('span', {}, pad(hr))));
    tl.append(st.pastEl = h('div', { class: 'cal-past', style: { left: '44px' } }));
    const layer2 = h('div', { class: 'cal-evs' });
    const timed = evs.filter(ev => !ev.toataZiua).map(ev => {
      const s = dayKey(ev.start) < k ? 0 : minsOf(ev.start);
      const e = dayKey(evEnd(ev)) > k ? 1440 : Math.max(minsOf(evEnd(ev)), s + 30);
      return { ev, s, e: Math.min(e, 1440) };
    }).sort((a, b) => a.s - b.s);
    const ends = []; // coloane pentru evenimentele care se suprapun
    for (const b of timed) {
      let c = ends.findIndex(x => x <= b.s);
      if (c < 0) { c = ends.length; ends.push(b.e); } else ends[c] = b.e;
      b.col = c;
    }
    const W = 100 / Math.max(1, ends.length);
    for (const b of timed) {
      layer2.append(h('button', {
        class: 'cal-ev',
        style: { top: (b.s / 60 - h0) * HH + 'px', height: Math.max((b.e - b.s) / 60 * HH - 2, 24) + 'px', left: `calc(${b.col * W}% + 2px)`, width: `calc(${W}% - 4px)`, background: colorOf(b.ev.id) },
        onclick: () => detail(st, b.ev),
      }, h('small', {}, `${hm(parseDT(b.ev.start))}–${hm(parseDT(evEnd(b.ev)))}`), b.ev.titlu, b.ev.loc ? h('small', {}, b.ev.loc) : null));
    }
    tl.append(layer2);
    st.nowEl = h('div', { class: 'cal-now' });
    tl.append(st.nowEl);
    box.append(tl);
    placeNow(st);
    st.timer = setInterval(() => placeNow(st), 20000);
    if (st.scrollNow && false) {
      st.scrollNow = false;
      const d = new Date();
      const pg = box.closest('.pv-page');
      if (pg) requestAnimationFrame(() => {
        const nowTop = tl.getBoundingClientRect().top - pg.getBoundingClientRect().top + pg.scrollTop + ((d.getHours() * 60 + d.getMinutes()) / 60 - h0) * HH;
        pg.scrollTo({ top: Math.max(0, nowTop - pg.clientHeight + 110) });
      });
    }
  }

  // vederea „agendă”: următoarele 30 de zile
  function paintAgenda(st) {
    const box = st.pG;
    box.replaceChildren();
    if (!st.data) return box.append(dots());
    const start = sod(new Date());
    let any = false;
    for (let i = 0; i < 30; i++) {
      const d = addDays(start, i), evs = eventsOn(st.data, keyOf(d)), hl = holOf(keyOf(d));
      if (!evs.length && !hl) continue;
      any = true;
      box.append(h('div', { class: 'cal-gh' }, i === 0 ? 'azi' : ZILE[d.getDay()], h('span', {}, dmy(d))));
      if (hl) box.append(h('div', { class: 'cal-hd' }, h('i'), hl + ' · liber'));
      for (const ev of evs) box.append(evItem(st, ev));
    }
    if (!any) box.append(emptyState({ icon: 'cal', title: 'agenda e goală', color: '#d24726', text: 'Nicio programare în următoarele 30 de zile.', action: { label: 'programare nouă', run: () => openEvent(st, null) } }));
    anim.stagger(box);
  }

  // vederea „lună”: grilă, glisare stânga/dreapta, lista zilei dedesubt
  function monthGrid(st, c) {
    const m = c.getMonth(), first = new Date(c.getFullYear(), m, 1);
    const start = addDays(first, -((first.getDay() + 6) % 7)), today = todayKey();
    const g = h('div', { class: 'cal-mg' });
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i), k = keyOf(d), evs = eventsOn(st.data, k);
      const cls = 'cal-d' + (d.getMonth() !== m ? ' out' : '') + (k === today ? ' today' : '') + (k === st.selKey ? ' sel' : '') + (holOf(k) ? ' hol' : '');
      g.append(h('button', { class: cls, 'data-k': k, onclick: () => { if (Date.now() - st.swAt < 350) return; pickDay(st, k); } },
        h('span', { class: 'n' }, String(d.getDate())),
        h('span', { class: 'cal-pts' }, evs.slice(0, 3).map(ev => h('i', { style: { background: colorOf(ev.id) } })))));
    }
    return g;
  }
  function pickDay(st, k) {
    const d = parseDT(k);
    if (d.getMonth() !== st.cur.getMonth() || d.getFullYear() !== st.cur.getFullYear()) {
      st.cur = new Date(d.getFullYear(), d.getMonth(), 1);
      st.selKey = k;
      return paintLuna(st);
    }
    st.selKey = k;
    st.grid?.querySelectorAll('.cal-d').forEach(b => b.classList.toggle('sel', b.dataset.k === k));
    paintDayList(st);
  }
  function swipe(st, dir) {
    if (!st.data) return;
    const old = st.grid, w = st.mw.clientWidth || 300;
    const c = new Date(st.cur.getFullYear(), st.cur.getMonth() + dir, 1);
    const dim = new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate();
    st.cur = c;
    st.selKey = keyOf(new Date(c.getFullYear(), c.getMonth(), Math.min(parseDT(st.selKey).getDate(), dim)));
    const g = monthGrid(st, c);
    st.grid = g;
    st.mw.append(g);
    const opt = { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' };
    g.animate([{ transform: `translateX(${dir * w}px)` }, { transform: 'translateX(0)' }], opt);
    if (old) old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * w}px)` }], opt).onfinish = () => old.remove();
    st.mTitle.textContent = monthTitle(c);
    paintDayList(st);
  }
  function paintLuna(st) {
    if (!st.data) { st.mw.replaceChildren(dots()); st.dls.replaceChildren(); return; }
    st.mTitle.textContent = monthTitle(st.cur);
    st.grid = monthGrid(st, st.cur);
    st.mw.replaceChildren(st.grid);
    paintDayList(st);
  }
  function paintDayList(st) {
    const box = st.dls;
    box.replaceChildren();
    if (!st.data) return;
    const d = parseDT(st.selKey), evs = eventsOn(st.data, st.selKey);
    box.append(h('div', { class: 'cal-gh' }, ZILE[d.getDay()], h('span', {}, dmy(d))));
    const hl = holOf(st.selKey);
    if (hl) box.append(h('div', { class: 'cal-hd' }, h('i'), hl + ' · zi liberă'));
    if (!evs.length) box.append(h('div', { class: 'empty', style: { padding: '18px 4px' } }, 'nicio programare în această zi · ',
      h('span', { class: 'acc', style: { padding: '10px 0', display: 'inline-block' }, onclick: () => openEvent(st, null) }, 'adaugă')));
    else box.append(...evs.map(ev => evItem(st, ev)));
    anim.stagger(box);
  }
  function paintSapt(st) {
    const box = st.pW;
    box.replaceChildren();
    if (!st.data) return box.append(dots());
    const mon = st.wk, today = todayKey();
    const end = addDays(mon, 6);
    const ttl = mon.getMonth() === end.getMonth() ? `${mon.getDate()}–${end.getDate()} ${LUNI[end.getMonth()]}` : `${dmy(mon)} – ${dmy(end)}`;
    const nav = d => { st.wk = addDays(st.wk, d * 7); paintSapt(st); };
    box.append(h('div', { class: 'cal-mt' }, h('b', { style: { fontSize: '24px' } }, ttl), h('span', {},
      h('button', { class: 'cal-nb', 'aria-label': 'săptămâna anterioară', html: ic('back', ''), onclick: () => nav(-1) }),
      h('button', { class: 'cal-nb', 'aria-label': 'săptămâna următoare', html: ic('fwd', ''), onclick: () => nav(1) }))));
    const grid = h('div', { class: 'cal-wgrid' });
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), k = keyOf(d), evs = eventsOn(st.data, k), hl = holOf(k);
      total += evs.length;
      grid.append(h('div', { class: 'cal-wd1' + (k === today ? ' today' : '') + (k < today ? ' past' : '') },
        h('button', { class: 'cal-wh', onclick: () => { st.selKey = k; st.cur = new Date(d.getFullYear(), d.getMonth(), 1); st.pv?.querySelector('.pv-pages')?.go(3); paintLuna(st); } },
          h('b', {}, String(d.getDate())), h('span', {}, ZILE[d.getDay()] + (hl ? ' · ' + hl : '')),
          h('i', { class: 'cal-wn' }, evs.length ? String(evs.length) : '')),
        ...evs.map(ev => h('button', { class: 'cal-wc', style: { borderLeftColor: colorOf(ev.id) }, onclick: () => detail(st, ev) },
          h('small', {}, ev.toataZiua ? 'toată ziua' : hm(parseDT(ev.start))), ev.titlu)),
        !evs.length ? h('div', { class: 'cal-wf' }, 'liber') : null));
    }
    box.append(grid);
    if (!total) box.append(h('div', { class: 'sub', style: { padding: '8px 2px' } }, 'Nicio programare în această săptămână.'));
    anim.stagger(grid);
  }
  function paintAll(st) { paintAzi(st); paintAgenda(st); paintSapt(st); paintLuna(st); }

  // formular de programare (pe tot ecranul)
  function openEvent(st, ev) {
    if (!st.data) return toast('Se încarcă…');
    const day = st.selKey || todayKey();
    const b = ev || { titlu: '', loc: '', start: `${day}T09:00`, sfarsit: `${day}T10:00`, toataZiua: false, memento: 15, note: '' };
    openLayer('calendar', ev ? 'editare' : 'nou', close => {
      const titlu = h('input', { class: 'field', value: b.titlu, placeholder: 'titlu' });
      const loc = h('input', { class: 'field', value: b.loc || '', placeholder: 'loc' });
      const dA = h('input', { class: 'field', type: 'date', value: b.start.slice(0, 10) });
      const dB = h('input', { class: 'field', type: 'date', value: evEnd(b).slice(0, 10) });
      const tA = h('input', { class: 'field', type: 'time', value: b.start.slice(11, 16) });
      const tB = h('input', { class: 'field', type: 'time', value: evEnd(b).slice(11, 16) });
      const allOn = { v: !!b.toataZiua };
      const timeRow = h('div', { class: allOn.v ? 'hidden' : '' }, fm('Ora de început', tA), fm('Ora de sfârșit', tB));
      const tog = h('div', { class: 'toggle' + (allOn.v ? ' on' : ''), onclick: () => {
        allOn.v = !allOn.v; tog.classList.toggle('on', allOn.v); timeRow.classList.toggle('hidden', allOn.v);
      } }, h('i'));
      let mem = String(b.memento ?? 15);
      const chips = h('div', { class: 'fm-chips' });
      const paintChips = () => chips.replaceChildren(...MEM.map(([v, t]) =>
        h('button', { class: 'fm-chip' + (v === mem ? ' on' : ''), onclick: () => { mem = v; paintChips(); } }, t)));
      paintChips();
      let rep = b.repeta || '';
      const rchips = h('div', { class: 'fm-chips' });
      const until = h('input', { class: 'field', type: 'date', value: b.repetaPanaLa || '' });
      const untilL = fm('Se repetă până pe (opțional)', until);
      const paintR = () => {
        rchips.replaceChildren(...REP.map(([v, t]) => h('button', { class: 'fm-chip' + (v === rep ? ' on' : ''), onclick: () => { rep = v; paintR(); } }, t)));
        untilL.classList.toggle('hidden', !rep);
      };
      paintR();
      const note = h('textarea', { class: 'field', rows: '3' });
      note.value = b.note || '';
      const save = async () => {
        const t = titlu.value.trim();
        if (!t) { anim.shake(titlu); return toast('Introduceți un titlu.'); }
        if (!dA.value || !dB.value || (!allOn.v && (!tA.value || !tB.value))) return toast('Completați datele și orele.');
        const start = allOn.v ? `${dA.value}T00:00` : `${dA.value}T${tA.value}`;
        const sfarsit = allOn.v ? `${dB.value}T23:59` : `${dB.value}T${tB.value}`;
        if (sfarsit < start) return toast('Sfârșitul este înainte de început.');
        const obj = { id: ev ? ev.id : newId('c'), titlu: t, loc: loc.value.trim(), start, sfarsit, toataZiua: allOn.v, memento: Number(mem), note: note.value.trim() };
        if (rep && dA.value === dB.value) { obj.repeta = rep; if (until.value) obj.repetaPanaLa = until.value; }
        else if (rep) toast('Evenimentele pe mai multe zile nu se repetă.');
        const list = ev ? st.data.map(x => (x.id === ev.id ? obj : x)) : [...st.data, obj];
        if (await store(st, list)) { close(); paintAll(st); }
      };
      return {
        nodes: [fm('Titlu', titlu), fm('Loc', loc), fm('Data', dA), fm('Data de sfârșit', dB),
          h('div', { class: 'fm-row' }, tog, h('span', {}, 'toată ziua')), timeRow,
          fm('Memento', chips), fm('Repetare', rchips), untilL, fm('Note', note)],
        save,
      };
    });
  }

  function calMoveNow(st) { st.wk = addDays(sod(new Date()), -((new Date().getDay() + 6) % 7)); st.scrollNow = true; st.cur = sod(new Date()); st.selKey = todayKey(); paintAll(st); }

  register({
    id: 'calendar', name: 'Calendar', icon: 'cal', color: CAL.color,
    build(el, st) {
      Object.assign(st, { path: CAL.path, data: null, ok: false, cur: sod(new Date()), selKey: todayKey(), timer: 0, scrollNow: true, swAt: 0, x0: null });
      st.pA = h('div', {});
      st.pG = h('div', {});
      st.pM = h('div', {});
      st.pW = h('div', {});
      st.wk = addDays(sod(new Date()), -((new Date().getDay() + 6) % 7));
      st.mTitle = h('b', {});
      st.mw = h('div', { class: 'cal-mw' });
      st.dls = h('div', { class: 'cal-dls' });
      st.mw.addEventListener('pointerdown', e => { st.x0 = e.clientX; st.y0 = e.clientY; st.mv = false; });
      st.mw.addEventListener('pointermove', e => { if (st.x0 != null && Math.abs(e.clientX - st.x0) > 12) st.mv = true; });
      st.mw.addEventListener('pointerup', e => {
        if (st.x0 == null) return;
        const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
        st.x0 = null;
        if (st.mv) st.swAt = Date.now();
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) swipe(st, dx < 0 ? 1 : -1);
      });
      st.mw.addEventListener('pointercancel', () => { st.x0 = null; });
      st.pM.append(
        h('div', { class: 'cal-mt' }, st.mTitle, h('span', {},
          h('button', { class: 'cal-nb', 'aria-label': 'luna anterioară', html: ic('back', ''), onclick: () => swipe(st, -1) }),
          h('button', { class: 'cal-nb', 'aria-label': 'luna următoare', html: ic('fwd', ''), onclick: () => swipe(st, 1) }))),
        h('div', { class: 'cal-wd' }, CAL_WD.map(d => h('span', {}, d))),
        st.mw, st.dls);
      el.append(st.pv = pivot('calendar', [
        { title: 'azi', el: st.pA, onShow: () => paintAzi(st) },
        { title: 'agendă', el: st.pG, onShow: () => paintAgenda(st) },
        { title: 'săptămână', el: st.pW, onShow: () => paintSapt(st) },
        { title: 'lună', el: st.pM, onShow: () => paintLuna(st) },
      ]), appbar([
        { icon: 'plus', label: 'adaugă', run: () => openEvent(st, null) },
        { icon: 'clock', label: 'azi', run: () => calMoveNow(st) },
      ]));
    },
    show(el, st) {
      st.scrollNow = true;
      if (!st.data) paintAll(st);
      load(st).then(() => paintAll(st));
    },
    hide(el, st) { stopNow(st); },
    kill(st) { stopNow(st); },
    live: calTile,
  });

  async function calTile(L) {
    const list = await fetchList(CAL.path);
    const now = new Date(), k = keyOf(now), evs = eventsOn(list, k);
    L.tile.querySelector('.badge').textContent = evs.length ? String(evs.length) : '';
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('cal'); return; }
    const w = L.size === 'w', n = w ? 3 : 2;
    const ups = upcoming(list, n);
    L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:8px 10px 26px 12px;text-align:left';
    const head = h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '8px', flex: 'none' } },
      h('div', { style: { fontSize: (w ? 40 : 38) + 'px', fontWeight: 200, lineHeight: 1 } }, String(now.getDate())),
      h('div', { style: { fontSize: '14px', lineHeight: 1.2, opacity: .95 } }, ZILE[now.getDay()], h('br'), LUNI[now.getMonth()]));
    const add = h('button', { class: 'cal-wb', 'aria-label': 'programare rapidă', html: ic('plus', ''), style: { position: 'absolute', top: '8px', right: '8px' },
      onclick: async e => {
        e.stopPropagation(); vibrate(10);
        const v = await ask('Programare nouă (ex: dentist mâine la 15:30)', '');
        if (!v) return;
        try { if (await addQuickEvent(v)) calTile(L); } catch (err) { toast('Nu s-a putut salva: ' + err.message); }
      } });
    const rows = ups.length ? ups.map(ev => {
      const same = dayKey(ev.start) === k, t = ev.toataZiua ? 'zi' : hm(parseDT(ev.start));
      return h('div', { class: 'cal-wr' }, h('b', {}, (same ? '' : ZILE[parseDT(ev.start).getDay()].slice(0, 3) + ' ') + t), h('span', {}, ev.titlu));
    }) : [h('div', { class: 'cal-wr', style: { opacity: .85 } }, 'nicio programare în curând')];
    L.front.replaceChildren(head, h('div', { style: { marginTop: '8px', display: 'grid', gap: '2px' } }, ...rows), add);
  }

  // memento: notificare înainte de începutul programărilor (verificare la 30 s, cât timp pagina e deschisă)
  const fired = (() => { try { return JSON.parse(localStorage.getItem('calFired') || '{}'); } catch { return {}; } })();
  async function calRemind() {
    if (document.hidden && !('Notification' in window)) return;
    let list; try { list = await fetchList(CAL.path); } catch { return; }
    const now = Date.now(); let ch = false;
    for (const dk of [keyOf(new Date(now - 86400000)), todayKey(), keyOf(new Date(now + 86400000))]) {
      for (const ev of eventsOn(list, dk)) {
        if (ev.toataZiua || !ev.memento) continue;
        const st0 = parseDT(ev.start).getTime(), key = ev.id + '|' + ev.start;
        if (fired[key] || now < st0 - ev.memento * 60000 || now > st0 + 5 * 60000) continue;
        fired[key] = now; ch = true;
        const dm = Math.round((st0 - now) / 60000);
        notify(ev.titlu, (dm > 0 ? `începe peste ${dm} min` : 'începe acum') + (ev.loc ? ' · ' + ev.loc : ''));
      }
    }
    if (ch) { for (const k of Object.keys(fired)) if (now - fired[k] > 3 * 86400000) delete fired[k]; try { localStorage.setItem('calFired', JSON.stringify(fired)); } catch { /* spațiu */ } }
  }
  setTimeout(calRemind, 5000); setInterval(calRemind, 30000);

  // =====================================================================
  // SARCINI
  // =====================================================================
  const SAR = { path: '/.mozaic/sarcini.json', color: '#2d89ef' };
  const PRI = { mare: 0, 'normală': 1, 'mică': 2 };
  const PRIS = ['mare', 'normală', 'mică'];
  const tk = t => t.termen || '9999-12-31';
  const urgent = (a, b) => (PRI[a.prioritate] ?? 1) - (PRI[b.prioritate] ?? 1) || (tk(a) < tk(b) ? -1 : tk(a) > tk(b) ? 1 : 0);
  const fmtDue = s => `${s.slice(8, 10)}.${s.slice(5, 7)}`;
  const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  
  const dueInfo = (t, today) => {
    if (!t.termen) return null;
    const n = Math.round((parseDT(t.termen) - parseDT(today)) / 86400000);
    if (t.gata) return { txt: fmtDue(t.termen), cls: '' };
    if (n < 0) return { txt: n === -1 ? 'ieri' : `acum ${-n} zile`, cls: 'late' };
    if (n === 0) return { txt: 'azi', cls: 'today' };
    if (n === 1) return { txt: 'mâine', cls: 'soon' };
    return { txt: n < 7 ? `peste ${n} zile` : fmtDue(t.termen), cls: n < 4 ? 'soon' : '' };
  };
  // Planificare locală. Nu rezervă timp în calendar și nu bifează nimic automat.
  function planAzi(lista, sarcini, now = new Date()) {
    const azi = keyOf(now), maine = addDays(now, 1);
    const minut = 60000, inceput = +now, limita = +maine;
    const evs = eventsOn(lista, azi);
    const zile = evs.filter(e => e.toataZiua);
    const ore = evs.filter(e => !e.toataZiua).map(e => {
      const start = +parseDT(e.start), end = +parseDT(evEnd(e));
      return { start, end: end > start ? end : start + 30 * minut, titlu: e.titlu, loc: e.loc };
    }).filter(e => e.end > inceput);
    // Ferestre libere între reuniunile de intervale ocupate. Păstrăm cinci minute pentru tranziție.
    let cursor = inceput, conflict = null, anterior;
    const locuri = [];
    for (const e of ore) {
      if (anterior && e.start < anterior.end && !conflict) conflict = [anterior.titlu, e.titlu];
      if (!anterior || anterior.end < e.end) anterior = e;
      if (cursor < e.start - 5 * minut) locuri.push([cursor, e.start - 5 * minut]);
      cursor = Math.max(cursor, e.end);
    }
    if (cursor < limita) locuri.push([cursor, limita]);
    const rang = t => !t.termen ? 3 : t.termen < azi ? 0 : t.termen === azi ? 1 : 2;
    const active = sarcini.filter(t => !t.gata).sort((a,b) => rang(a)-rang(b) || urgent(a,b));
    const lucrari = active.map(t => {
      const durata = String(t.titlu).match(/(?:^|\s)(\d{1,3})\s*min(?:ute)?\b/i);
      const minute = Number(durata?.[1]) || 25;
      const nume = durata ? t.titlu.replace(durata[0],'').trim() || t.titlu : t.titlu;
      const motiv = [t.termen && t.termen < azi ? 'restantă' : t.termen ? 'termen ' + dueInfo(t, azi)?.txt : '',
        t.prioritate === 'mare' && 'prioritate mare', !durata && 'interval propus'].filter(Boolean).join(' · ');
      return { t, minute, motiv, nume };
    });
    let pas = null;
    for (const [start, end] of locuri) {
      const candidat = lucrari.find(x => x.minute * minut <= end - start);
      if (candidat) {
        pas = { ...candidat, start, acum: start === inceput, end: start + candidat.minute * minut };
        break;
      }
    }
    return { ore, zile, conflict, pas, lucrari, liberAcum: locuri[0]?.[0] === inceput ? Math.floor((locuri[0][1] - inceput) / minut) : 0, restante: active.filter(t => rang(t) === 0).length };
  }

  // Refolosim stocarea agendei. Nu scriem o listă citită de pe o placă veche.
  async function modificaDinBirou(modifica) {
    const salveaza = async () => {
      const lista = await fetchList(SAR.path, true);
      const nou = modifica(lista);
      await writeList(SAR.path, nou);
      const st = running.get('sarcini')?.state;
      if (st?.pages) { st.data = nou; st.ok = true; paintSar(st, false); }
    };
    return navigator.locks ? navigator.locks.request('mozaic-sarcini', salveaza) : salveaza();
  }
  // Propunerea nu rezervă nimic. La salvare recitim calendarul și verificăm din nou.
  function verificaInterval(lista, zi, ora, minute) {
    const start = parseDT(zi+'T'+ora), durata = minute * 60000;
    if (!zi || !ora || !Number.isFinite(+start) || keyOf(start)!==zi || hm(start)!==ora ||
        !Number.isInteger(minute) || minute<5 || minute>480) throw Error('Verifică ziua, ora și durata.');
    const evenimente = eventsOn(lista,zi).filter(e=>!e.toataZiua);
    let liber = Math.max(+start, Math.ceil(Date.now()/300000)*300000);
    let conflict;
    for (const e of evenimente) {
      const de = +parseDT(e.start), pana = +parseDT(evEnd(e));
      const capat = pana > de ? pana : de + 1800000;
      if (de < +start + durata && capat > +start) conflict ||= e.titlu || 'eveniment';
      if (de < liber + durata && capat > liber) liber = capat;
    }
    const ziUrmatoare = +addDays(sod(start),1);
    const eroare = +start < Date.now() ? 'Ora aleasă a trecut.' :
      +start + durata > ziUrmatoare ? 'Intervalul depășește ziua.' :
      conflict ? 'Se suprapune cu „' + conflict + '”.' : '';
    return { eroare, propunere: eroare && liber + durata <= ziUrmatoare ? hm(new Date(liber)) : '',
      sfarsit: new Date(+start + durata) };
  }
  async function programareBirou({ titlu, zi, ora, minute }, salveaza) {
    const lista = await fetchList(CAL.path, true);
    const rez = verificaInterval(lista,zi,ora,minute);
    if (!salveaza || rez.eroare) return rez;
    if (!titlu.trim()) throw Error('Scrie un titlu.');
    const ev = { id:newId('c'), titlu:titlu.trim(), start:zi+'T'+ora,
      sfarsit:keyOf(rez.sfarsit)+'T'+hm(rez.sfarsit), loc:'', note:'', toataZiua:false, memento:15 };
    const nou = [...lista, ev];
    await writeList(CAL.path,nou);
    const st = running.get('calendar')?.state;
    if (st?.data) { st.data = nou; paintAll(st); }
    return rez;
  }

  window.MZAgenda = {
    programare(date, scrie = false) {
      const fn = () => programareBirou(date,scrie);
      return scrie && navigator.locks ? navigator.locks.request('mozaic-calendar',fn) : fn();
    },
    planAzi,
    async citeste(fresh = false) {
      const [cal, sar] = await Promise.all([fetchList(CAL.path, fresh), fetchList(SAR.path, fresh)]);
      return planAzi(cal, sar);
    },
    adauga(text) {
      const q = parseQuick(text);
      if (!q.titlu) throw Error('Scrie și titlul sarcinii.');
      if (q.time) throw Error('Pentru o oră exactă folosește Calendar.');
      return modificaDinBirou(lista => {
        if (lista.some(t => !t.gata && t.titlu === q.titlu && (t.termen || '') === q.day && (t.categorie || '') === q.cat))
          throw Error('Această sarcină este deja în listă.');
        return [...lista, { id:newId('s'), titlu:q.titlu, prioritate:q.pri || 'normală', termen:q.day, categorie:q.cat, gata:false, note:'' }];
      });
    },
    bifeaza(original, gata) {
      return modificaDinBirou(lista => {
        const match = lista.filter(t => t.id && t.id === original.id);
        if (match.length !== 1 || JSON.stringify(match[0]) !== JSON.stringify(original) || !!original.gata === gata)
          throw Error('Sarcina s-a schimbat. Verifică lista actualizată.');
        if (gata && original.sub?.some(s => !s.gata)) throw Error('Mai ai pași nebifați în Sarcini.');
        return lista.map(t => t === match[0] ? {...t, gata} : t);
      });
    },
  };

  function sarEmpty(st, key) {
    const E = {
      active: { icon: 'check', title: 'totul e făcut', text: 'Nicio sarcină de făcut. Scrie una sus sau apasă +, ca să nu uiți nimic.', action: { label: 'sarcină nouă', run: () => openSar(st, null) } },
      azi: { icon: 'cal', title: 'ziua e liberă', text: 'Nimic scadent azi sau întârziat. Sarcinile cu termen apar aici.' },
      fin: { icon: 'check', title: 'încă nimic bifat', text: 'Sarcinile terminate se strâng aici, ca să vezi cât ai făcut.' },
    }[key];
    return emptyState({ ...E, color: '#2d89ef' });
  }

  function paintSar(st, animate = true) {
    const today = todayKey();
    const lists = st.data ? {
      active: st.data.filter(t => !t.gata).sort(urgent),
      azi: st.data.filter(t => !t.gata && t.termen && t.termen <= today).sort((a, b) => tk(a) < tk(b) ? -1 : tk(a) > tk(b) ? 1 : 0),
      fin: st.data.filter(t => t.gata),
    } : null;
    for (const key of Object.keys(st.pages)) {
      const box = st.pages[key];
      box.replaceChildren();
      if (!lists) { box.append(dots()); continue; }
      let items = lists[key];
      if (key === 'active') {
        const cats = [...new Set(st.data.filter(t => !t.gata && t.categorie).map(t => t.categorie))];
        if (st.cat && !cats.includes(st.cat)) st.cat = '';
        if (cats.length) box.append(h('div', { class: 'fm-chips', style: { marginBottom: '10px' } }, ['', ...cats].map(c =>
          h('button', { class: 'fm-chip' + ((st.cat || '') === c ? ' on' : ''), onclick: () => { st.cat = c; paintSar(st, false); } }, c || 'toate'))));
        if (st.cat) items = items.filter(t => t.categorie === st.cat);
        const total = st.data.length, done = lists.fin.length;
        const cnt = h('span', {}, '0');
        box.append(h('div', { class: 'app-cnt' }, cnt, ' de făcut' + (total ? ` · ${done} din ${total} gata` : '')));
        if (total) {
          const bar = h('i');
          box.append(h('div', { class: 'sar-prog' }, bar));
          requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transform = `scaleX(${done / total})`; }));
        }
        if (animate) anim.count(cnt, 0, items.length, 500); else cnt.textContent = String(items.length);
        const G = [['întârziate', '#e81123', t => t.termen && t.termen < today], ['azi', '#fa6800', t => t.termen === today],
          ['în curând', '#2d89ef', t => t.termen && t.termen > today], ['fără termen', '#7a7a7a', t => !t.termen]];
        if (!items.length) box.append(sarEmpty(st, key));
        const seen = new Set();
        for (const [name, col, f] of G) {
          const g = items.filter(t => !seen.has(t.id) && f(t));
          g.forEach(t => seen.add(t.id));
          if (!g.length) continue;
          box.append(h('div', { class: 'sar-gh', style: { color: col } }, h('i', { style: { background: col } }), name, h('span', {}, String(g.length))));
          for (const t of g) box.append(sarRow(st, t, today));
        }
      } else {
        if (key === 'fin' && items.length) box.append(h('div', { class: 'app-cnt' }, `${items.length} finalizate · `,
          h('span', { class: 'acc', style: { padding: '12px 0', display: 'inline-block' }, onclick: async () => {
            if (await confirmBox('Curățare', `Ștergeți cele ${items.length} sarcini finalizate?`, 'șterge') && await store(st, st.data.filter(x => !x.gata))) paintSar(st, false);
          } }, 'șterge-le')));
        if (!items.length) box.append(sarEmpty(st, key));
        for (const t of items) box.append(sarRow(st, t, today));
      }
      if (animate) anim.stagger(box);
    }
  }

  function sarRow(st, t, today = todayKey()) {
    const di = dueInfo(t, today);
    const cb = h('button', { class: 'sar-cb' + (t.gata ? ' on' : ''), 'aria-label': t.gata ? 'redeschide' : 'finalizează', html: TICK,
      onclick: e => { e.stopPropagation(); flip(st, t, row); } });
    const row = h('div', { class: 'sar-row' + (t.gata ? ' on' : ''), 'data-id': t.id }, cb,
      h('div', { class: 'sar-tx' },
        h('div', { class: 'sar-t1' }, !t.gata && t.prioritate === 'mare' ? h('span', { class: 'sar-pri' }, '!') : null,
          h('span', { class: 'sar-tt' }, h('span', {}, t.titlu), h('i'))),
        (t.categorie || (t.sub && t.sub.length)) ? h('div', { class: 't2' }, [t.categorie, t.sub && t.sub.length ? `☑ ${t.sub.filter(x => x.gata).length}/${t.sub.length}` : ''].filter(Boolean).join(' · ')) : null),
      di ? h('span', { class: 'sar-due ' + di.cls }, di.txt) : null);
    row.addEventListener('click', e => { if (!e.target.closest('.sar-cb') && !row.dataset.busy) openSar(st, t); });
    if (!t.gata && t.prioritate === 'mare') row.style.boxShadow = 'inset 3px 0 0 #e81123';
    else if (!t.gata && t.prioritate === 'mică') row.style.opacity = '.8';
    swipeRight(row, () => flip(st, t, row));
    longPress(row, () => sheet(t.titlu, [
      { label: 'editează', run: () => openSar(st, t) },
      { label: 'prioritate: ' + t.prioritate, run: () => cyclePri(st, t) },
      { label: 'șterge', danger: true, run: () => delSar(st, t) },
    ]));
    return row;
  }

  // bifare: cercul se umple, bifa și linia se desenează, apoi rândul alunecă la „finalizate”
  async function flip(st, t, row) {
    if (row.dataset.busy) return;
    row.dataset.busy = '1';
    const done = !t.gata;
    row.classList.toggle('on', done);
    row.querySelector('.sar-cb').classList.toggle('on', done);
    vibrate(10);
    await wait(560);
    if (done) {
      row.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(46px)' }], { duration: 340, easing: 'ease-in', fill: 'forwards' });
      await wait(330);
    }
    await store(st, st.data.map(x => (x.id === t.id ? { ...x, gata: done } : x)));
    paintSar(st, false);
  }
  async function cyclePri(st, t) {
    const p = PRIS[(PRIS.indexOf(t.prioritate) + 1) % PRIS.length];
    if (await store(st, st.data.map(x => (x.id === t.id ? { ...x, prioritate: p } : x)))) paintSar(st, false);
  }
  async function delSar(st, t) {
    if (!(await confirmBox('Ștergere', `Ștergeți „${t.titlu}”?`, 'șterge'))) return;
    if (await store(st, st.data.filter(x => x.id !== t.id))) paintSar(st, false);
  }
  async function addQuick(st, inp) {
    const raw = inp.value.trim();
    if (!raw) return anim.shake(inp);
    const q = parseQuick(raw);
    const titlu = q.titlu || raw;
    const t = { id: newId('s'), titlu, prioritate: q.pri || 'normală', termen: q.day || '', gata: false, categorie: q.cat || '', note: '' };
    if (!(await store(st, [...st.data, t]))) return;
    inp.value = '';
    paintSar(st, false);
    const r = st.pages.active.querySelector(`[data-id="${t.id}"]`);
    if (r) anim.pop(r);
  }

  function openSar(st, t) {
    if (!st.data) return toast('Se încarcă…');
    const b = t || { titlu: '', prioritate: 'normală', termen: '', gata: false, categorie: '', note: '' };
    openLayer('sarcini', t ? 'editare' : 'nouă', close => {
      const titlu = h('input', { class: 'field', value: b.titlu, placeholder: 'ce de făcut?' });
      let pri = b.prioritate || 'normală';
      const chips = h('div', { class: 'fm-chips' });
      const paintChips = () => chips.replaceChildren(...PRIS.map(p =>
        h('button', { class: 'fm-chip' + (p === pri ? ' on' : ''), onclick: () => { pri = p; paintChips(); } }, p)));
      paintChips();
      const termen = h('input', { class: 'field', type: 'date', value: b.termen || '' });
      const cat = h('input', { class: 'field', value: b.categorie || '', placeholder: 'listă, proiect…' });
      const subs = (b.sub || []).map(x => ({ ...x }));
      const subBox = h('div', {});
      const paintSub = () => {
        subBox.replaceChildren(...subs.map((x, i) => {
          const ck = h('button', { class: 'sar-cb' + (x.gata ? ' on' : ''), style: { width: '40px', height: '40px' }, html: TICK, onclick: () => { x.gata = !x.gata; ck.classList.toggle('on', x.gata); } });
          const inp = h('input', { class: 'field', value: x.t, placeholder: 'subsarcină', style: { flex: 1 }, oninput: () => { x.t = inp.value; } });
          return h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' } }, ck, inp,
            h('button', { class: 'cal-nb', 'aria-label': 'șterge subsarcina', html: ic('x', ''), onclick: () => { subs.splice(i, 1); paintSub(); } }));
        }), h('button', { class: 'btn', style: { minHeight: '44px' }, onclick: () => { subs.push({ t: '', gata: false }); paintSub(); subBox.querySelectorAll('input')[subs.length - 1]?.focus(); } }, '+ subsarcină'));
      };
      paintSub();
      const note = h('textarea', { class: 'field', rows: '3' });
      note.value = b.note || '';
      const gata = { v: !!b.gata };
      const tog = h('div', { class: 'toggle' + (gata.v ? ' on' : ''), onclick: () => { gata.v = !gata.v; tog.classList.toggle('on', gata.v); } }, h('i'));
      const save = async () => {
        const tt = titlu.value.trim();
        if (!tt) { anim.shake(titlu); return toast('Introduceți un titlu.'); }
        const obj = { id: t ? t.id : newId('s'), titlu: tt, prioritate: pri, termen: termen.value, gata: gata.v, categorie: cat.value.trim(), note: note.value.trim() };
        const sb = subs.filter(x => x.t.trim()).map(x => ({ t: x.t.trim(), gata: !!x.gata }));
        if (sb.length) obj.sub = sb;
        const list = t ? st.data.map(x => (x.id === t.id ? obj : x)) : [...st.data, obj];
        if (await store(st, list)) { close(); paintSar(st); }
      };
      return {
        nodes: [fm('Titlu', titlu), fm('Prioritate', chips), fm('Termen', termen), fm('Categorie', cat),
          fm('Subsarcini', subBox), h('div', { class: 'fm-row' }, tog, h('span', {}, 'finalizată')), fm('Note', note)],
        save,
      };
    });
  }

  register({
    id: 'sarcini', name: 'Sarcini', icon: 'check', color: SAR.color,
    build(el, st) {
      Object.assign(st, { path: SAR.path, data: null, ok: false });
      const quick = h('input', { class: 'field sar-quick', placeholder: 'adaugă rapid: !sună banca mâine #casă', autocomplete: 'off', enterkeyhint: 'done' });
      quick.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addQuick(st, quick); } });
      st.pages = { active: h('div', {}), azi: h('div', {}), fin: h('div', {}) };
      el.append(pivot('sarcini', [
        { title: 'active', el: h('div', {}, quick, st.pages.active), onShow: () => paintSar(st) },
        { title: 'azi', el: st.pages.azi, onShow: () => paintSar(st) },
        { title: 'finalizate', el: st.pages.fin, onShow: () => paintSar(st) },
      ]), appbar([{ icon: 'plus', label: 'adaugă', run: () => openSar(st, null) }]));
    },
    show(el, st) {
      if (!st.data) paintSar(st);
      load(st).then(() => paintSar(st));
    },
    live: sarTile,
  });

  async function sarToggle(id) {
    const list = await fetchList(SAR.path, true);
    const t = list.find(x => x.id === id);
    if (t) { t.gata = !t.gata; if (t.sub) t.sub.forEach(x => { x.gata = t.gata; }); await writeList(SAR.path, list); }
  }
  async function sarTile(L) {
    const list = await fetchList(SAR.path);
    const act = list.filter(t => !t.gata).sort(urgent);
    L.tile.querySelector('.badge').textContent = act.length ? String(act.length) : '';
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('check'); return; }
    const w = L.size === 'w', n = w ? 3 : 2, today = todayKey();
    L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 8px;text-align:left';
    const rows = act.slice(0, n).map(t => {
      const late = t.termen && t.termen < today;
      const b = h('button', { class: 'sar-wr', 'aria-label': 'finalizează: ' + t.titlu, onclick: async e => {
        e.stopPropagation(); vibrate(12);
        b.classList.add('on');
        try { await sarToggle(t.id); } catch (err) { toast('Nu s-a salvat: ' + err.message); }
        setTimeout(() => sarTile(L), 450);
      } }, h('i', { html: TICK }), h('span', {}, t.titlu), late ? h('em', {}, '!') : null);
      return b;
    });
    L.front.replaceChildren(
      h('div', { style: { fontSize: '13px', opacity: .9, padding: '0 4px 2px', flex: 'none' } }, act.length ? `de făcut · ${act.length}` : 'sarcini'),
      ...(rows.length ? rows : [h('div', { class: 'mid', style: { padding: '10px 4px' } }, 'totul e făcut ✓')]));
  }

  // =====================================================================
  // OAMENI (contacte)
  // =====================================================================
  const CON = { path: '/.mozaic/contacte.json' };
  const ALPHA = ['A', 'Ă', 'Â', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'Î', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'Ș', 'T', 'Ț', 'U', 'V', 'W', 'X', 'Y', 'Z', '#'];
  const rawName = c => [c.prenume, c.nume].filter(Boolean).join(' ');
  const fullName = c => rawName(c) || '(fără nume)';
  const sortName = c => [c.nume, c.prenume].filter(Boolean).join(' ') || '(fără nume)';
  const initials = c => ((c.prenume || c.nume || '?')[0] + (c.prenume && c.nume ? c.nume[0] : '')).toUpperCase();
  const letterOf = s => {
    let c = String(s || '').trim().charAt(0).toUpperCase();
    c = { 'Ş': 'Ș', 'Ţ': 'Ț' }[c] || c;
    return ALPHA.includes(c) ? c : '#';
  };
  const daysUntil = s => {
    const [, m, d] = String(s).split('-').map(Number);
    if (!m || !d) return NaN;
    const t = sod(new Date());
    let n = new Date(t.getFullYear(), m - 1, d);
    if (n < t) n = new Date(t.getFullYear() + 1, m - 1, d);
    return Math.round((n - t) / 86400000);
  };
  const bdText = n => (isNaN(n) ? '' : n === 0 ? 'azi' : n === 1 ? 'mâine' : `peste ${n} zile`);
  const fmtBday = s => { const [, m, d] = String(s).split('-').map(Number); return `${d} ${LUNI[m - 1]}`; };
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const searchText = c => fold([fullName(c), c.telefon, c.mobil, c.email, c.companie].filter(Boolean).join(' ') + ' ' + String(c.telefon || '') .replace(/\s/g, '') + ' ' + String(c.mobil || '').replace(/\s/g, ''));

  // vCard: export și import (fără biblioteci)
  const vEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const vUnesc = s => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  function toVcf(list) {
    return list.map(c => ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(c.nume)};${vEsc(c.prenume)};;;`, `FN:${vEsc(rawName(c))}`,
      c.telefon && `TEL;TYPE=VOICE:${c.telefon}`, c.mobil && `TEL;TYPE=CELL:${c.mobil}`, c.email && `EMAIL:${c.email}`,
      c.companie && `ORG:${vEsc(c.companie)}`, c.adresa && `ADR:;;${vEsc(c.adresa)};;;;`,
      c.zi_nastere && `BDAY:${c.zi_nastere}`, c.note && `NOTE:${vEsc(c.note)}`, 'END:VCARD'].filter(Boolean).join('\r\n')).join('\r\n');
  }
  function parseVcf(text) {
    const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    const out = [];
    let c = null;
    const finish = x => {
      if (!x.nume && !x.prenume && x._fn) { const p = x._fn.split(' '); x.prenume = p.shift() || ''; x.nume = p.join(' '); }
      delete x._fn;
      if (x.nume || x.prenume) out.push(x);
    };
    for (const line of lines) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(';');
      const k = name.toUpperCase(), v = line.slice(i + 1), pr = params.join(';').toUpperCase();
      if (k === 'BEGIN' && v.toUpperCase() === 'VCARD') { c = { prenume: '', nume: '', telefon: '', mobil: '', email: '', companie: '', adresa: '', zi_nastere: '', note: '', _fn: '' }; continue; }
      if (!c) continue;
      if (k === 'END') { finish(c); c = null; continue; }
      if (k === 'N') { const p = v.split(';'); c.nume = vUnesc(p[0]); c.prenume = vUnesc(p[1]); }
      else if (k === 'FN') c._fn = vUnesc(v);
      else if (k === 'TEL') { if (/CELL|MOBILE/.test(pr)) { if (!c.mobil) c.mobil = v; } else if (!c.telefon) c.telefon = v; }
      else if (k === 'EMAIL') { if (!c.email) c.email = v; }
      else if (k === 'ORG') { if (!c.companie) c.companie = vUnesc(v.split(';')[0]); }
      else if (k === 'ADR') { if (!c.adresa) c.adresa = vUnesc(v.split(';').filter(Boolean).join(', ')); }
      else if (k === 'BDAY') { const b = v.replace(/-/g, ''); if (/^\d{8}$/.test(b)) c.zi_nastere = `${b.slice(0, 4)}-${b.slice(4, 6)}-${b.slice(6, 8)}`; }
      else if (k === 'NOTE') { if (!c.note) c.note = vUnesc(v); }
    }
    return out;
  }
  function exportVcf(st) {
    if (!st.ok || !st.data.length) return toast('Nu există contacte de exportat.');
    const url = URL.createObjectURL(new Blob([toVcf(st.data)], { type: 'text/vcard' }));
    h('a', { href: url, download: 'contacte.vcf' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`${st.data.length} contacte în contacte.vcf`);
  }
  function importVcf(st) {
    const inp = h('input', { type: 'file', accept: '.vcf,text/vcard', style: { display: 'none' } });
    inp.addEventListener('change', async () => {
      const f = inp.files[0];
      inp.remove();
      if (!f) return;
      try {
        const added = parseVcf(await f.text());
        if (!added.length) return toast('Niciun contact în fișier.');
        if (await store(st, [...st.data, ...added.map(c => ({ id: newId('k'), ...c }))])) {
          toast(`${added.length} contacte importate`);
          paintList(st);
        }
      } catch { toast('Fișier .vcf nevalid.'); }
    });
    document.body.append(inp);
    inp.click();
  }

  // lista alfabetică: pătrate cu litere ca separatoare, căutare
  function paintList(st) {
    const box = st.list;
    box.replaceChildren();
    if (!st.data) return box.append(dots());
    const q = st.q;
    box.append(h('div', { class: 'app-cnt' }, h('span', {}, String(st.data.length)), st.data.length === 1 ? ' contact' : ' contacte'));
    const cs = st.data.filter(c => !q || searchText(c).includes(q)).sort((a, b) => sortName(a).localeCompare(sortName(b), 'ro'));
    const favs = st.data.filter(c => c.fav).sort((a, b) => sortName(a).localeCompare(sortName(b), 'ro'));
    if (!q && favs.length) box.append(h('div', { class: 'oam-favs' }, favs.map(c => h('button', { class: 'oam-fv', onclick: () => openProfile(st, c) },
      h('div', { class: 'oam-av', style: { background: colorOf(sortName(c)) } }, initials(c)), h('span', {}, c.prenume || c.nume || '')))));
    if (!q) {
      const bds = st.data.filter(c => c.zi_nastere).map(c => ({ c, n: daysUntil(c.zi_nastere) })).filter(x => x.n <= 30).sort((x, y) => x.n - y.n);
      for (const bd of bds.slice(0, 3)) box.append(h('button', { class: 'oam-bd', onclick: () => openProfile(st, bd.c) }, h('span', { html: ic('cal', '') }),
        h('div', {}, h('b', {}, fullName(bd.c)), h('small', {}, 'zi de naștere ' + bdText(bd.n) + ' · ' + fmtBday(bd.c.zi_nastere)))));
    }
    if (false) {
      const bd = st.data.filter(c => c.zi_nastere).map(c => ({ c, n: daysUntil(c.zi_nastere) })).filter(x => x.n <= 30).sort((x, y) => x.n - y.n)[0];
      if (bd) box.append(h('button', { class: 'oam-bd', onclick: () => openProfile(st, bd.c) }, h('span', { html: ic('cal', '') }),
        h('div', {}, h('b', {}, fullName(bd.c)), h('small', {}, 'zi de naștere ' + bdText(bd.n) + ' · ' + fmtBday(bd.c.zi_nastere)))));
    }
    if (!cs.length) {
      box.append(st.data.length ? emptyState({ icon: 'people', title: 'niciun rezultat', text: 'Încearcă alt nume, număr sau companie.', color: '#00aba9' })
        : emptyState({ icon: 'people', title: 'niciun contact încă', text: 'Adaugă oamenii la care ții sau importă un fișier .vcf din telefon.', color: '#00aba9',
          action: { label: 'contact nou', run: () => openContact(st, null) } }));
      if (!st.data.length) box.append(h('div', { style: { textAlign: 'center' } }, h('button', { class: 'btn', onclick: () => importVcf(st) }, 'importă .vcf')));
      anim.stagger(box);
      return;
    }
    let cur = '';
    for (const c of cs) {
      const L = letterOf(sortName(c));
      if (L !== cur) {
        cur = L;
        box.append(h('button', { class: 'oam-sep', 'data-l': L, style: { background: colorOf(L) }, onclick: () => openJump(st) }, L));
      }
      const tel = (c.mobil || c.telefon || '').replace(/\s+/g, '');
      box.append(h('div', { class: 'oam-rw' }, h('button', { class: 'item oam-c', onclick: () => openProfile(st, c) },
        h('div', { class: 'oam-av', style: { background: colorOf(sortName(c)) } }, initials(c)),
        h('div', { class: 'tx' }, h('div', { class: 'oam-nm' }, (c.fav ? '★ ' : '') + fullName(c)),
          h('div', { class: 't2' }, c.mobil || c.telefon || c.email || c.companie || ''))),
        tel ? h('a', { class: 'oam-call', href: 'tel:' + tel, 'aria-label': 'sună ' + fullName(c), html: ic('call', '') }) : null));
    }
    anim.stagger(box);
  }

  // grila de salt: toate literele; cele fără contacte sunt gri
  function openJump(st) {
    if (!st.data) return;
    layer((el, close) => {
      const have = new Set(st.data.map(c => letterOf(sortName(c))));
      const grid = h('div', { class: 'oam-jg' }, ALPHA.map(L => h('button', {
        class: have.has(L) ? '' : 'dis',
        style: have.has(L) ? { background: colorOf(L) } : null,
        onclick: () => { close(); if (have.has(L)) jumpTo(st, L); },
      }, L)));
      el.append(appHead('oameni', 'litere').el, h('div', { class: 'app-body' }, grid),
        appbar([{ icon: 'x', label: 'închide', run: close }]));
      [...grid.children].forEach((b, i) => b.animate(
        [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 320, delay: i * 12, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    });
  }
  function jumpTo(st, L) {
    const sep = [...st.list.querySelectorAll('.oam-sep')].find(x => x.dataset.l === L);
    // antetul rămâne vizibil la deschidere
  }

  function setSquare(sq, c, flip) {
    const apply = () => { sq.style.background = colorOf(sortName(c)); sq.textContent = initials(c); };
    if (!flip) return apply();
    sq.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], { duration: 280, easing: 'ease-in' }).onfinish = () => {
      apply();
      sq.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0deg)' }], { duration: 280, easing: 'ease-out' });
    };
  }

  function openContact(st, c) {
    if (!st.data) return toast('Se încarcă…');
    const b = c || {};
    openLayer('oameni', c ? 'editare' : 'nou', close => {
      const F = {};
      const fields = [['prenume', 'Prenume'], ['nume', 'Nume'], ['telefon', 'Telefon', 'tel'], ['mobil', 'Mobil', 'tel'],
        ['email', 'E-mail', 'email'], ['companie', 'Companie'], ['adresa', 'Adresă'], ['zi_nastere', 'Zi de naștere', 'date']];
      const nodes = fields.map(([k, label, type]) => {
        F[k] = h('input', { class: 'field', type: { tel: 'tel', email: 'email', date: 'date' }[type] || 'text', value: b[k] || '', autocomplete: 'off' });
        return fm(label, F[k]);
      });
      F.note = h('textarea', { class: 'field', rows: '3' });
      F.note.value = b.note || '';
      nodes.push(fm('Note', F.note));
      const save = async () => {
        const v = {};
        for (const k of Object.keys(F)) v[k] = F[k].value.trim();
        if (!v.nume && !v.prenume) { anim.shake(F.nume); return toast('Introduceți cel puțin numele sau prenumele.'); }
        const obj = { id: c ? c.id : newId('k'), ...v };
        if (c && c.fav) obj.fav = true;
        const list = c ? st.data.map(x => (x.id === c.id ? obj : x)) : [...st.data, obj];
        if (await store(st, list)) { close(); paintList(st); }
      };
      return { nodes, save };
    });
  }

  // profil pe tot ecranul: sună, mesaj, e-mail, hartă, zi de naștere
  function openProfile(st, c) {
    layer((el, close) => {
      const tel = c.mobil || c.telefon;
      const telClean = tel ? tel.replace(/\s+/g, '') : '';
      const bd = c.zi_nastere ? daysUntil(c.zi_nastere) : NaN;
      const act = (label, val, href, ext) => {
        const attrs = { class: 'oam-act', href };
        if (ext) Object.assign(attrs, { target: '_blank', rel: 'noopener' });
        return val && href
          ? h('a', attrs, h('div', {}, label), h('span', {}, val))
          : h('div', { class: 'oam-act dis' }, h('div', {}, label), h('span', {}, val || 'nu există'));
      };
      const body = h('div', { class: 'app-body' },
        h('div', { class: 'oam-av xl', style: { background: colorOf(sortName(c)) } }, initials(c)),
        h('div', { class: 'oam-name' }, fullName(c)),
        c.companie ? h('div', { class: 'sub' }, c.companie) : null,
        h('div', { style: { marginTop: '14px' } },
          act('sună', tel, telClean && 'tel:' + telClean),
          act('mesaj', tel, telClean && 'sms:' + telClean),
          act('e-mail', c.email, c.email && 'mailto:' + c.email),
          act('hartă', c.adresa, c.adresa && 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(c.adresa), true),
          h('div', { class: 'oam-act' + (c.zi_nastere ? '' : ' dis') }, h('div', {}, 'zi de naștere'),
            h('span', {}, c.zi_nastere ? `${fmtBday(c.zi_nastere)} · ${bdText(bd)}` : 'nu există'))),
        c.note ? h('p', { class: 'oam-note' }, c.note) : null);
      el.append(appHead('oameni', 'profil').el, body, appbar([
        { icon: 'edit', label: 'editează', run: () => { close(); openContact(st, c); } },
        { icon: 'star', label: c.fav ? 'scoate din favorite' : 'favorit', run: async () => {
          if (await store(st, st.data.map(x => (x.id === c.id ? { ...x, fav: !c.fav } : x)))) { toast(c.fav ? 'scos din favorite' : 'adăugat la favorite'); close(); paintList(st); }
        } },
        { icon: 'trash', label: 'șterge', run: async () => {
          if (!(await confirmBox('Ștergere', `Ștergeți „${fullName(c)}”?`, 'șterge'))) return;
          if (await store(st, st.data.filter(x => x.id !== c.id))) { close(); paintList(st); }
        } },
        { icon: 'x', label: 'închide', run: close },
      ]));
    });
  }

  register({
    id: 'oameni', name: 'Oameni', icon: 'people', color: '#00aba9',
    build(el, st) {
      Object.assign(st, { path: CON.path, data: null, ok: false, q: '' });
      const search = h('input', { class: 'field', type: 'search', placeholder: 'caută…', spellcheck: 'false', autocomplete: 'off', style: { marginBottom: '12px' } });
      search.addEventListener('input', () => { st.q = fold(search.value.trim()); paintList(st); });
      st.list = h('div', {});
      el.append(appHead('oameni', 'contacte').el,
        h('div', { class: 'app-body' }, search, st.list),
        appbar([
          { icon: 'plus', label: 'adaugă', run: () => openContact(st, null) },
          { icon: 'az', label: 'litere', run: () => openJump(st) },
          { icon: 'gear', label: 'import / export', run: () => sheet('contacte', [
            { label: 'exportă (.vcf)', run: () => exportVcf(st) },
            { label: 'importă (.vcf)…', run: () => importVcf(st) },
          ]) },
        ]));
    },
    show(el, st) {
      if (!st.data) paintList(st);
      load(st).then(() => paintList(st));
    },
    async live(L) {
      const list = await fetchList(CON.path);
      if (L.size === 's' || !list.length) {
        L.front.innerHTML = ic('people');
        L.sig = '';
        L.tile.querySelector('.lbl').textContent = 'oameni';
        L.tile.querySelector('.badge').textContent = String(list.length);
        L.back.replaceChildren();
        L.hasBack = false;
        L.tile.classList.remove('flip');
        return;
      }
      L.tile.querySelector('.badge').textContent = String(list.length);
      L.tile.querySelector('.lbl').textContent = '';
      L.front.style.cssText = '';
      const favT = list.filter(c => (c.mobil || c.telefon) && c.fav);
      if (favT.length) {
        const nf = L.size === 'w' ? 4 : 2;
        L.sig = 'fav'; L.squares = null;
        L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:10px 6px 28px;text-align:center';
        L.front.replaceChildren(h('div', { style: { fontSize: '13px', opacity: .9, padding: '0 6px 8px', textAlign: 'left' } }, 'sună rapid'),
          h('div', { style: { display: 'flex', gap: '4px', justifyContent: 'space-around' } }, favT.slice(0, nf).map(c => h('a', { class: 'oam-fw', href: 'tel:' + (c.mobil || c.telefon).replace(/\s+/g, ''), 'aria-label': 'sună ' + fullName(c), onclick: e => { e.stopPropagation(); vibrate(10); } },
            h('div', { class: 'oam-av' }, initials(c)), h('span', {}, c.prenume || c.nume || '')))));
        L.hasBack = false; L.tile.classList.remove('flip');
        return;
      }
      const cols = L.size === 'w' ? 4 : 2, slots = L.size === 'w' ? 8 : 4;
      const sig = `${cols}:${slots}`;
      if (L.sig !== sig || !L.squares) {
        L.sig = sig;
        const shuffled = list.slice().sort(() => Math.random() - 0.5);
        const grid = h('div', { class: 'oam-mos', style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${slots / cols}, 1fr)` } },
          Array.from({ length: slots }, () => h('div', { class: 'oam-ms', style: { fontSize: L.size === 'w' ? '20px' : '26px' } })));
        L.front.replaceChildren(grid);
        L.squares = [...grid.children];
        L.squares.forEach((sq, i) => setSquare(sq, shuffled[i % shuffled.length], false));
        anim.stagger(grid, 60);
      } else {
        // o pătrățică se întoarce, cu alt contact
        const i = Math.random() * L.squares.length | 0;
        setSquare(L.squares[i], list[Math.random() * list.length | 0], true);
      }
      const bd = list.filter(c => c.zi_nastere).map(c => ({ c, n: daysUntil(c.zi_nastere) }))
        .filter(x => !isNaN(x.n)).sort((a, b) => a.n - b.n)[0];
      L.back.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:12px 14px 0';
      L.back.replaceChildren(...(bd
        ? [h('div', { class: 'small' }, 'următoarea zi de naștere'), h('div', { class: 'mid clip' }, fullName(bd.c)),
          h('div', { class: 'small' }, bdText(bd.n))]
        : [h('div', { class: 'small' }, 'nicio zi de naștere salvată')]));
      L.hasBack = !!bd;
      if (!bd) L.tile.classList.remove('flip');
    },
  });
})();
