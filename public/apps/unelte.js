'use strict';
// Unelte pentru Mozaic (stil Metro): Paznic, Automatizări, Spațiu.
// Fișier unic, totul în IIFE. Folosește globalele din app.js: h, ic, P, register, appHead,
// pivot, appbar, layer, toast, sheet, confirmBox, longPress, openApp, openFile, api, prefs, savePrefs.
(() => {
  const MIN = 60000, DAY = 86400000;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const pad = n => String(n).padStart(2, '0');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const LUNI3 = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const baseName = p => String(p).split('/').filter(Boolean).pop() || '/';
  const parentOf = p => p.replace(/\/[^/]+\/?$/, '') || '/';
  const joinP = (a, b) => (a.endsWith('/') ? a : a + '/') + b;
  const hmTxt = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const dtTxt = t => { const d = new Date(t); return `${d.getDate()} ${LUNI3[d.getMonth()]}, ${hmTxt(t)}`; };
  const rel = t => {
    const m = Math.round((Date.now() - t) / MIN);
    if (m < 1) return 'chiar acum';
    if (m < 60) return `acum ${m} min`;
    const hh = Math.round(m / 60);
    if (hh < 24) return `acum ${hh} h`;
    const d = Math.round(hh / 24);
    return `acum ${d} ${d === 1 ? 'zi' : 'zile'}`;
  };
  const fmtEvery = m => {
    if (!m) return '–';
    if (m % 1440 === 0) return m === 1440 ? '1 zi' : `${m / 1440} zile`;
    if (m % 60 === 0) return `${m / 60} h`;
    return `${m} min`;
  };
  const fmtB = b => {
    if (b == null || isNaN(b)) return '–';
    const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    const s = i ? (b < 10 ? b.toFixed(1) : String(Math.round(b))) : String(Math.round(b));
    return s.replace('.', ',') + ' ' + u[i];
  };
  const pzHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u || ''; } };
  const dotsEl = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
  const SVG = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };

  // Animații (dacă există deja un anim global, îl folosim; altfel una locală, aceeași interfață).
  const anim = (typeof window.anim === 'object' && window.anim) || (() => {
    const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    return {
      stagger(box, step = 60) {
        [...box.children].forEach((c, i) => {
          c.classList.remove('un-in'); void c.offsetWidth;
          c.style.animationDelay = Math.min(i, 12) * step + 'ms';
          c.classList.add('un-in');
        });
      },
      pop: el => restart(el, 'un-pop'),
      shake: el => restart(el, 'un-shake'),
      pulse: el => restart(el, 'un-pulse'),
      count(el, from, to, ms = 900, fmt = v => String(Math.round(v))) {
        const id = el._cnt = (el._cnt || 0) + 1;
        const t0 = performance.now();
        const step = now => {
          if (el._cnt !== id) return;
          const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
          el.textContent = fmt(from + (to - from) * e);
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
    };
  })();

  // Iconițe proprii (aplicațiile noi folosesc P.eye, P.robot, P.pie).
  P.robot = '<rect x="5" y="8" width="14" height="11"/><path d="M12 8V4M9 4h6M3 12v4M21 12v4M9 17h6"/><circle cx="9.5" cy="13" r="1.2" fill="currentColor"/><circle cx="14.5" cy="13" r="1.2" fill="currentColor"/>';
  P.pie = '<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>';

  const WCSS = `
.tile .un-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s}
.tile .un-wb:active{transform:scale(.88)}.tile .un-wb svg{width:20px;height:20px}
.tile .un-wr{display:flex;align-items:center;gap:6px;min-height:44px;width:100%;text-align:left;color:#fff;font-size:15px;font-weight:300;overflow:hidden;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.18)}
.tile .un-wr:last-child{border-bottom:0}.tile .un-wr>span{flex:1;overflow:hidden;text-overflow:ellipsis;min-width:0}.tile .un-wr em{font-style:normal;font-size:12px;opacity:.85;flex:none}
.tile .un-wr i.d{width:9px;height:9px;border-radius:50%;background:#9aa;flex:none}.tile .un-wr i.d.ok{background:#7CFC00}.tile .un-wr i.d.bad{background:#ff4d4d}.tile .un-wr i.d.ch{background:#ffd23f}
.tile .un-hd{display:flex;align-items:center;justify-content:space-between;min-height:40px;padding-left:2px;font-size:13px}
.un-sum{font-size:15px;color:var(--accent);margin:0 0 10px}
`;
  document.head.append(h('style', {}, WCSS));
  const faceCss = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  const CSS = `
.un-in { animation: unIn .5s cubic-bezier(.2,.8,.2,1) both; }
@keyframes unIn { from { opacity: 0; transform: translateX(36px); } }
.un-pop { animation: unPop .42s cubic-bezier(.2,.8,.2,1); }
@keyframes unPop { from { opacity: .2; transform: scale(.86); } }
.un-shake { animation: unShake .42s linear; }
@keyframes unShake { 20% { transform: translateX(-9px); } 40% { transform: translateX(9px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
.un-pulse { animation: unPulse .6s ease-out; }
@keyframes unPulse { 40% { transform: scale(1.07); } }
.un-blink { transform-box: fill-box; transform-origin: center; animation: unBlink .9s infinite; }
@keyframes unBlink { 0%, 46%, 54%, 100% { transform: scaleY(1); } 50% { transform: scaleY(.08); } }
@keyframes unSpin { to { transform: rotate(360deg); } }
.dots { display: flex; gap: 10px; align-items: center; height: 44px; padding: 12px 0; }
.dots i { width: 12px; height: 12px; background: var(--accent); display: block; animation: unDot 1s infinite ease-in-out; }
.dots i:nth-child(2) { animation-delay: .12s; } .dots i:nth-child(3) { animation-delay: .24s; }
.dots i:nth-child(4) { animation-delay: .36s; } .dots i:nth-child(5) { animation-delay: .48s; }
@keyframes unDot { 0%, 100% { transform: translateY(0); opacity: .25; } 50% { transform: translateY(-12px); opacity: 1; } }
.un-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 48px; padding: 10px 18px; border: 2px solid var(--fg); font-size: 18px; text-transform: lowercase; transition: transform .15s, background .2s; }
.un-btn svg { width: 20px; height: 20px; flex: none; }
.un-btn.wide { display: flex; width: 100%; margin-top: 8px; }
.un-btn.acc { background: var(--accent); border-color: var(--accent); color: #fff; }
.un-btn:active { transform: scale(.97); opacity: .75; }
.un-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.un-chip { min-height: 44px; padding: 0 14px; border: 2px solid var(--line); font-size: 16px; text-transform: lowercase; transition: background .2s, border-color .2s; }
.un-chip.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.un-chip:active { transform: scale(.95); }
.un-lab { display: grid; gap: 6px; font-size: 14px; color: var(--sub); margin-top: 12px; }
.un-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; font-size: 18px; text-align: left; margin-top: 12px; }
.un-kv { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; font-size: 16px; line-height: 1.3; }
.un-kv b { font-weight: 400; color: var(--sub); }
.un-kv span { min-width: 0; overflow-wrap: anywhere; }
.un-kv.pz { grid-template-columns: auto 1fr; }
.un-pre { font-family: ui-monospace, Consolas, monospace; font-size: 14px; white-space: pre-wrap; word-break: break-word; line-height: 1.45; background: var(--panel); padding: 12px; margin: 0; max-height: 40vh; overflow: auto; }

/* Paznic */
.pz-card { position: relative; display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; background: var(--panel); padding: 16px 16px 16px 18px; margin-bottom: 12px; border-left: 4px solid #e51400; transition: transform .2s; }
.pz-card:active { transform: scale(.98); }
.pz-tx { flex: 1; min-width: 0; }
.pz-name { font-size: 30px; font-weight: 300; line-height: 1.1; text-transform: lowercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pz-dom { font-size: 14px; color: var(--sub); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pz-meta { font-size: 14px; margin-top: 8px; }
.pz-side { flex: none; display: grid; justify-items: center; gap: 2px; width: 64px; }
.pz-ring { width: 52px; height: 52px; }
.pz-rt { stroke: var(--line); stroke-width: 3; fill: none; }
.pz-rv { stroke: #e51400; stroke-width: 3; fill: none; transition: stroke-dashoffset 1s linear; }
.pz-left { font-size: 12px; color: var(--sub); text-align: center; line-height: 1.2; }
.pz-dot { position: absolute; top: 12px; right: 12px; width: 10px; height: 10px; border-radius: 50%; background: #e51400; animation: pzPulse 1.3s infinite; }
@keyframes pzPulse { 0% { box-shadow: 0 0 0 0 rgba(229,20,0,.8); } 100% { box-shadow: 0 0 0 12px rgba(229,20,0,0); } }
.pz-feed .sq { background: #e51400; }
.pz-ln { font-family: ui-monospace, Consolas, monospace; font-size: 15px; padding: 8px 10px; margin-bottom: 4px; border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); word-break: break-word; animation: unIn .5s cubic-bezier(.2,.8,.2,1) both, pzHl 1.8s ease-out both; }
@keyframes pzHl { from { background: color-mix(in srgb, var(--accent) 80%, transparent); } }
.pz-tl { border-left: 2px solid var(--line); margin: 4px 0 0 8px; padding-left: 18px; }
.pz-tn { position: relative; display: block; width: 100%; text-align: left; padding: 10px 0 12px; min-height: 44px; }
.pz-tn::before { content: ''; position: absolute; left: -23px; top: 16px; width: 12px; height: 12px; background: var(--accent); }
.pz-tdate { font-size: 14px; color: var(--sub); }
.pz-tfirst { font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pz-tall { display: none; margin-top: 6px; }
.pz-tn.open .pz-tall { display: block; }
.pz-tall div { font-family: ui-monospace, Consolas, monospace; font-size: 14px; padding: 2px 0; color: var(--sub); word-break: break-word; }
.pz-live-eye svg { width: 56px; height: 56px; transform-box: fill-box; transform-origin: center; animation: unBlink 3.6s infinite; }

/* Automatizări */
.au-card { display: flex; align-items: center; gap: 14px; background: var(--panel); padding: 14px 14px 14px 16px; margin-bottom: 12px; border-left: 4px solid #6a00ff; cursor: pointer; }
.au-tx { flex: 1; min-width: 0; }
.au-name { font-size: 22px; font-weight: 300; line-height: 1.15; text-transform: lowercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.au-sched { font-size: 14px; color: var(--sub); margin-top: 2px; }
.au-last { font-size: 14px; display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.au-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; flex: none; }
.au-dot.ok { background: #60d13d; } .au-dot.bad { background: #e51400; } .au-dot.none { background: var(--line); }
.round.au-play { width: 52px; height: 52px; flex: none; border-color: #6a00ff; }
.round.au-play.au-busy { background: #6a00ff; border-color: #6a00ff; color: #fff; }
.au-ring { animation: unSpin .8s linear infinite; transform-origin: 50% 50%; }
.au-term { background: #000; color: #41e041; font-family: ui-monospace, Consolas, monospace; padding: 12px; margin-bottom: 14px; border: 1px solid #1f3a1f; }
.au-th { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 13px; color: #8fd98f; margin-bottom: 8px; min-height: 44px; }
.au-th span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.au-bad { color: #ff7a6b; }
.au-x { min-width: 44px; min-height: 44px; display: grid; place-items: center; color: #41e041; flex: none; }
.au-x svg { width: 18px; height: 18px; }
.au-out { white-space: pre-wrap; word-break: break-all; font-size: 14px; line-height: 1.45; margin: 0; max-height: 46vh; overflow: auto; color: #41e041; font-family: inherit; }
.au-full { max-height: none; }
.au-why { color: #ff7a6b; font-size: 13px; margin-bottom: 6px; }
.au-caret { display: inline-block; width: 8px; height: 15px; background: #41e041; vertical-align: -2px; animation: unBlink .8s steps(1) infinite; }
.au-tpls { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.au-tpl { display: flex; flex-direction: column; justify-content: space-between; gap: 10px; min-height: 104px; padding: 12px; color: #fff; text-align: left; font-size: 16px; line-height: 1.2; text-transform: lowercase; transition: transform .2s, outline-color .2s; outline: 3px solid transparent; outline-offset: 2px; }
.au-tpl svg { width: 28px; height: 28px; }
.au-tpl.sel { outline-color: var(--fg); }
.au-tpl:active { transform: scale(.95); }
.au-opt { display: block; width: 100%; min-height: 56px; padding: 12px 16px; border: 2px solid var(--line); font-size: 19px; text-align: left; text-transform: lowercase; transition: background .2s, border-color .2s; }
.au-opt.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.au-opt:active { transform: scale(.98); }
.au-days { display: flex; gap: 6px; margin-top: 8px; }
.au-day { flex: 1; min-height: 48px; border: 2px solid var(--line); font-size: 17px; }
.au-day.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.au-wiz { flex: 1; min-height: 0; overflow: hidden; position: relative; }
.au-track { display: flex; width: 300%; height: 100%; transition: transform .5s cubic-bezier(.2,.8,.2,1); }
.au-scr { flex: 0 0 33.3333%; height: 100%; overflow-y: auto; padding: 8px 20px 20px; display: grid; gap: 12px; align-content: start; overscroll-behavior: contain; }
.au-scr.enter { animation: auTurn .5s cubic-bezier(.2,.8,.2,1); }
@keyframes auTurn { from { transform: perspective(900px) rotateY(var(--ry, 28deg)); opacity: .3; } }
.au-steps { display: flex; gap: 8px; align-items: center; }
.au-steps i { width: 14px; height: 14px; border: 2px solid var(--fg); transition: background .3s; }
.au-steps i.on { background: var(--accent); border-color: var(--accent); }
.au-nav { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 20px 14px; }
.au-nav .btn { min-height: 48px; min-width: 110px; justify-self: auto; }
.au-ta { font-family: ui-monospace, Consolas, monospace; font-size: 15px; min-height: 120px; resize: vertical; }

/* Spațiu */
.sp-donut { position: relative; width: 220px; height: 220px; margin: 8px auto 0; }
.sp-svg { width: 220px; height: 220px; display: block; }
.sp-c { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; text-align: center; }
.sp-pct { font-size: 52px; font-weight: 200; line-height: 1; font-variant-numeric: tabular-nums; }
.sp-info { margin-top: 14px; font-size: 16px; line-height: 1.4; }
.sp-hint { font-size: 13px; margin-top: 4px; }
.sp-map { position: relative; height: 360px; margin-top: 14px; background: var(--panel); overflow: hidden; }
.sp-tile { position: absolute; overflow: hidden; text-align: left; color: #fff; padding: 6px 7px; font-size: 13px; line-height: 1.2; animation: unPop .45s both; }
.sp-tile b { display: block; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-tile small { opacity: .8; }
.sp-zoom { position: absolute; z-index: 9; overflow: hidden; color: #fff; background: #008a00; transition: left .45s cubic-bezier(.2,.8,.2,1), top .45s cubic-bezier(.2,.8,.2,1), width .45s cubic-bezier(.2,.8,.2,1), height .45s cubic-bezier(.2,.8,.2,1), opacity .3s; }
.sp-zoom.sp-out { inset: 0; animation: spOut .4s cubic-bezier(.2,.8,.2,1); }
@keyframes spOut { from { transform: scale(1.25); opacity: 0; } }
.sp-zt { font-size: 40px; font-weight: 300; text-transform: lowercase; padding: 26px 20px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-zoom .dots { padding: 16px 20px; }
.sp-big-row { display: block; width: 100%; text-align: left; padding: 12px 0 14px; border-bottom: 1px solid var(--line); min-height: 44px; }
.sp-bh { display: flex; justify-content: space-between; gap: 12px; font-size: 19px; }
.sp-bh span:first-child { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-bh span:last-child { flex: none; font-size: 15px; color: var(--sub); }
.sp-bp { font-size: 13px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 2px 0 8px; }
.sp-bar { display: block; height: 8px; background: var(--panel); }
.sp-bar i { display: block; height: 100%; width: 0; background: #00a300; transition: width .9s cubic-bezier(.2,.8,.2,1); }
.sp-trash { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 18px; font-size: 16px; flex-wrap: wrap; }
.sp-live-ring { width: 60%; max-width: 96px; aspect-ratio: 1; }
`;
  document.head.append(h('style', {}, CSS));

  // =====================================================================
  // 1) PAZNIC
  // =====================================================================
  const PZ_EVERY = [[15, '15 min'], [60, '1 h'], [180, '3 h'], [720, '12 h'], [1440, '1 zi']];
  const PZ_TPL = [
    { name: 'preț produs', match: 'lei' },
    { name: 'anunț nou', match: '' },
    { name: 'rezultate examen', match: 'rezultate' },
    { name: 'bilete concert', match: 'bilete' },
  ];
  const PZ_C = 2 * Math.PI * 20;

  const pzBody = it => ({ id: it.id, name: it.name, url: it.url, match: it.match || '', every: it.every, render: !!it.render, on: it.on !== false });
  const pzGo = (st, i) => st.pv?.querySelectorAll('.pv-heads button')[i]?.click();
  const pzLeftTxt = ms => {
    const m = Math.ceil(ms / MIN);
    if (m <= 0) return 'puțin';
    if (m < 60) return `${m} min`;
    return `${Math.round(m / 60)} h`;
  };
  function pzStatus(it) {
    if (it.checking) return 'se verifică…';
    const pre = it.on === false ? 'în pauză · ' : '';
    if (it.error) return pre + 'eroare: ' + it.error;
    if (!it.lastCheck) return pre + 'neverificată';
    return pre + `verificat ${rel(it.lastCheck)}`;
  }

  async function pzLoad(st, quiet) {
    if (!st.items && !quiet) st.pgList.replaceChildren(dotsEl());
    try { st.items = (await api('/watch')).items || []; }
    catch (e) { if (!quiet) toast(e.message); st.items = st.items || []; }
    const sig = JSON.stringify(st.items.map(i => [i.id, i.lastCheck, i.changedAt, i.on, i.checking, (i.history || []).length, i.name]));
    if (sig !== st.sig) { st.sig = sig; pzRenderList(st); pzRenderFeed(st); }
    st.detailDraw?.();
  }

  function pzCard(it, st) {
    const rv = SVG('circle', { cx: 24, cy: 24, r: 20, class: 'pz-rv', 'stroke-dasharray': PZ_C.toFixed(2), 'stroke-dashoffset': PZ_C.toFixed(2), transform: 'rotate(-90 24 24)' });
    const ring = SVG('svg', { viewBox: '0 0 48 48', class: 'pz-ring' }, SVG('circle', { cx: 24, cy: 24, r: 20, class: 'pz-rt' }), rv);
    const left = h('div', { class: 'pz-left' });
    const meta = h('div', { class: 'pz-meta' }, pzStatus(it));
    const hot = !!it.changedAt && Date.now() - it.changedAt < DAY;
    const card = h('button', { class: 'pz-card', onclick: () => pzDetail(st, it.id) },
      h('div', { class: 'pz-tx' },
        h('div', { class: 'pz-name' }, it.name || pzHost(it.url)),
        h('div', { class: 'pz-dom' }, pzHost(it.url)),
        meta),
      h('div', { class: 'pz-side' }, ring, left),
      hot ? h('i', { class: 'pz-dot' }) : null);
    st.cards.set(it.id, { rv, left, meta });
    return card;
  }

  function pzTick(st) {
    const now = Date.now();
    for (const [id, c] of st.cards) {
      const it = (st.items || []).find(x => x.id === id);
      if (!it) continue;
      const total = (it.every || 60) * MIN;
      const next = (it.lastCheck || 0) + total;
      const frac = it.on === false ? 0 : it.lastCheck ? Math.min(1, Math.max(0, (next - now) / total)) : 1;
      c.rv.style.strokeDashoffset = (PZ_C * (1 - frac)).toFixed(2);
      c.left.textContent = it.on === false ? 'pauză' : frac > 0 ? 'peste ' + pzLeftTxt(next - now) : 'acum';
      c.meta.textContent = pzStatus(it);
    }
  }

  function pzRenderList(st) {
    const box = st.pgList;
    box.replaceChildren();
    st.cards = new Map();
    if (!st.items.length) {
      box.append(emptyState({ icon: 'eye', color: '#e51400', title: 'paznicul veghează pentru tine',
        text: 'dă-i o pagină web și te anunță în clipa în care se schimbă ceva: un preț, un anunț, un rezultat.',
        action: { label: 'urmărește o pagină', run: () => pzGo(st, 2) } }),
      h('div', { class: 'pz-ideas' },
        ...[['preț produs', 'tag', 'află când scade prețul'], ['anunț nou', 'bell', 'primești alertă la fiecare anunț'], ['rezultate examen', 'check', 'vezi imediat când apar'], ['bilete concert', 'ticket', 'prinde biletele la timp']].map(([t, i, d], k) =>
          h('button', { class: 'item', onclick: () => { pzGo(st, 2); const tp = PZ_TPL.find(x => x.name === t); const f = st.pgForm.querySelectorAll('input.field'); if (tp && f[0]) { f[0].value = tp.name; if (f[2]) f[2].value = tp.match; } } },
            h('span', { class: 'sq', style: { background: ['#e51400', '#1ba1e2', '#00a300', '#6a00ff'][k] }, html: ic(P[i] ? i : 'eye', '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, t), h('div', { class: 't2' }, d))))));
      anim.stagger(box.querySelector('.pz-ideas'));
      return;
    }
    for (const it of st.items) box.append(pzCard(it, st));
    anim.stagger(box);
    setTimeout(() => pzTick(st), 60);
  }

  function pzRenderFeed(st) {
    const box = st.pgFeed;
    box.replaceChildren();
    const rows = [];
    for (const it of st.items) for (const e of it.history || []) rows.push({ it, e });
    rows.sort((a, b) => b.e.t - a.e.t);
    if (!rows.length) { box.append(emptyState({ icon: 'bell', color: '#1ba1e2', title: 'liniște deocamdată', text: 'când o pagină urmărită se schimbă, vezi aici exact ce s-a modificat.' })); return; }
    for (const { it, e } of rows.slice(0, 80)) {
      const first = (e.diff || '').split('\n')[0] || '(fără text)';
      box.append(h('button', { class: 'item pz-feed', onclick: () => pzDetail(st, it.id) },
        h('span', { class: 'sq', html: ic('eye', '') }),
        h('span', { class: 'tx' },
          h('div', { class: 't1' }, it.name || pzHost(it.url)),
          h('div', { class: 't2' }, first + ' · ' + dtTxt(e.t)))));
    }
    anim.stagger(box);
  }

  function pzSeen() { prefs.paznicSeen = Date.now(); savePrefs(); }

  async function pzSave(body) { return api('/watch/save', { json: body }); }
  async function pzToggle(st, it) {
    try { await pzSave({ ...pzBody(it), on: it.on === false }); toast(it.on === false ? 'paznicul a reluat' : 'în pauză'); }
    catch (e) { toast(e.message); }
    pzLoad(st, true);
  }

  async function pzCheck(st, id, ico) {
    if (st.busy) return;
    st.busy = id;
    ico?.classList.add('un-blink');
    try {
      await api('/watch/check', { json: { id } });
      for (let i = 0; i < 40; i++) {
        await pzLoad(st, true);
        const it = (st.items || []).find(x => x.id === id);
        if (!it || !it.checking) break;
        await sleep(1200);
      }
      toast('verificată');
    } catch (e) { toast(e.message); }
    finally { st.busy = null; ico?.classList.remove('un-blink'); st.detailDraw?.(); }
  }

  async function pzSeesText(it) {
    try {
      const { text } = await api('/watch/text?id=' + encodeURIComponent(it.id));
      layer((le, close) => le.append(
        appHead('paznic', 'ce vede'),
        h('div', { class: 'app-body' }, h('pre', { class: 'un-pre' }, text || '(gol)')),
        appbar([{ icon: 'back', label: 'înapoi', run: close }])));
    } catch (e) { toast(e.message); }
  }

  function pzTlItem(e) {
    const lines = (e.diff || '').split('\n').filter(Boolean);
    const node = h('button', { class: 'pz-tn', onclick: () => node.classList.toggle('open') },
      h('div', { class: 'pz-tdate' }, dtTxt(e.t)),
      h('div', { class: 'pz-tfirst' }, lines[0] || '(fără text)'),
      h('div', { class: 'pz-tall' }, lines.map(l => h('div', {}, l))));
    return node;
  }

  function pzDetail(st, id) {
    layer((el, close) => {
      const draw = () => {
        const it = (st.items || []).find(x => x.id === id);
        if (!it) { close(); return; }
        const head = appHead('paznic', it.name || pzHost(it.url));
        const body = h('div', { class: 'app-body' });
        const hist = it.history || [];
        const lines = (it.diff || '').split('\n').filter(Boolean);
        body.append(
          h('div', { class: 'un-kv' },
            h('b', {}, 'domeniu'), h('span', {}, pzHost(it.url)),
            h('b', {}, 'stare'), h('span', {}, pzStatus(it)),
            h('b', {}, 'verifică'), h('span', {}, `la fiecare ${fmtEvery(it.every)}${it.render ? ', cu javascript' : ''}`),
            h('b', {}, 'cuvânt'), h('span', {}, it.match || 'toată pagina')),
          h('button', { class: 'un-btn wide', onclick: () => window.open(it.url, '_blank', 'noopener') }, 'deschide pagina'),
          h('h4', {}, 'ce s-a schimbat'),
          lines.length
            ? h('div', {}, lines.map((l, i) => h('div', { class: 'pz-ln', style: { animationDelay: `${i * 160}ms, ${i * 160}ms` } }, l)))
            : h('div', { class: 'sub' }, it.error ? `eroare: ${it.error}` : 'nicio schimbare până acum.'),
          h('h4', {}, 'istoric'),
          hist.length ? h('div', { class: 'pz-tl' }, hist.map(pzTlItem)) : h('div', { class: 'sub' }, 'încă nu există istoric.'));
        const verB = { icon: 'eye', label: 'verifică', run: () => pzCheck(st, it.id, verB.el?.querySelector('svg')) };
        const seeB = { icon: 'file', label: 'paznicul', run: () => pzSeesText(it) };
        const pauB = { icon: it.on === false ? 'play' : 'pause', label: it.on === false ? 'pornește' : 'pauză', run: () => pzToggle(st, it) };
        const delB = {
          icon: 'trash', label: 'șterge', run: async () => {
            if (!(await confirmBox('Șterge pagina', `Oprești urmărirea „${it.name || pzHost(it.url)}” și ștergi istoricul?`, 'șterge'))) return;
            try { await api('/watch/delete', { json: { id: it.id } }); close(); toast('pagina a fost ștearsă'); pzLoad(st, true); }
            catch (e) { toast(e.message); }
          },
        };
        const bar = appbar([verB, seeB, pauB, delB]);
        if (st.busy === it.id) verB.el?.querySelector('svg')?.classList.add('un-blink');
        el.replaceChildren(head.el, body, bar);
        anim.stagger(body, 90);
      };
      el._onclose = () => { if (st.detailDraw === draw) st.detailDraw = null; };
      st.detailDraw = draw;
      draw();
    });
  }

  function pzForm(st) {
    const f = { every: 60, render: false };
    const name = h('input', { class: 'field', placeholder: 'ex. preț telefon', spellcheck: 'false' });
    const url = h('input', { class: 'field', type: 'url', placeholder: 'https://', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' });
    const match = h('input', { class: 'field', placeholder: 'ex. lei', spellcheck: 'false', autocapitalize: 'none' });
    const everyChips = PZ_EVERY.map(([m, l]) => h('button', { class: 'un-chip', onclick: () => { f.every = m; markEvery(); } }, l));
    const markEvery = () => everyChips.forEach((b, i) => b.classList.toggle('on', PZ_EVERY[i][0] === f.every));
    const tplChips = PZ_TPL.map(tp => h('button', { class: 'un-chip', onclick: () => {
      name.value = tp.name; match.value = tp.match; anim.pulse(name); anim.pulse(match);
    } }, tp.name));
    const tg = h('span', { class: 'toggle' }, h('i'));
    const tgRow = h('button', { class: 'un-row', role: 'switch', onclick: () => { f.render = !f.render; tg.classList.toggle('on', f.render); } },
      h('span', {}, 'pagina are nevoie de javascript'), tg);
    const save = async () => {
      const u = url.value.trim();
      if (!/^https?:\/\/\S+$/i.test(u)) { anim.shake(url); toast('adresa trebuie să înceapă cu http:// sau https://'); return; }
      try {
        await pzSave({ name: name.value.trim() || pzHost(u), url: u, match: match.value.trim(), every: f.every, render: f.render, on: true });
        name.value = ''; url.value = ''; match.value = ''; f.render = false; tg.classList.remove('on'); f.every = 60; markEvery();
        toast('paznicul a pornit');
        await pzLoad(st, true);
        pzGo(st, 0);
      } catch (e) { toast(e.message); }
    };
    markEvery();
    return h('div', {},
      h('label', { class: 'un-lab' }, 'nume', name),
      h('label', { class: 'un-lab' }, 'adresă', url),
      h('label', { class: 'un-lab' }, 'cuvânt-cheie (opțional, doar textul din jurul lui se urmărește)', match),
      h('div', { class: 'un-lab' }, 'verifică la fiecare', h('div', { class: 'un-chips' }, everyChips)),
      tgRow,
      h('div', { class: 'un-lab' }, 'șabloane rapide', h('div', { class: 'un-chips' }, tplChips)),
      h('button', { class: 'un-btn acc wide', onclick: save }, 'pornește paznicul'));
  }

  register({
    id: 'paznic', name: 'Paznic', icon: 'eye', color: '#e51400',
    build(el, st) {
      st.cards = new Map();
      st.pgList = h('div', {}); st.pgFeed = h('div', {}); st.pgForm = h('div', {});
      st.pgForm.append(pzForm(st));
      st.pv = pivot('paznic', [
        { title: 'pagini', el: st.pgList },
        { title: 'schimbări', el: st.pgFeed, onShow: () => pzSeen(st) },
        { title: 'nou', el: st.pgForm },
      ]);
      el.append(st.pv, appbar([
        { icon: 'refresh', label: 'reîncarcă', run: () => pzLoad(st) },
        { icon: 'plus', label: 'nou', run: () => pzGo(st, 2) },
      ]));
    },
    show(el, st) {
      pzLoad(st);
      clearInterval(st.tick); clearInterval(st.poll);
      st.tick = setInterval(() => pzTick(st), 1000);
      st.poll = setInterval(() => pzLoad(st, true), 30000);
    },
    hide(el, st) { clearInterval(st.tick); clearInterval(st.poll); },
    kill(st) { clearInterval(st.tick); clearInterval(st.poll); },
    live: pzTile,
  });

  const pzKnown = new Map();
  async function pzTile(L) {
    let items;
    try { items = (await api('/watch')).items || []; } catch { return; }
    const first = !pzKnown.size;
    for (const it of items) {
      if (!first && (it.changedAt || 0) > (pzKnown.get(it.id) || 0)) notify('Pagină schimbată', it.name || pzHost(it.url));
      pzKnown.set(it.id, it.changedAt || 0);
    }
    const seen = prefs.paznicSeen || 0;
    const sod = new Date(); sod.setHours(0, 0, 0, 0);
    const today = items.filter(it => (it.changedAt || 0) >= sod.getTime()).length;
    const unread = items.reduce((n, it) => n + (it.history || []).filter(e => e.t > seen).length, 0);
    const badge = L.tile.querySelector('.badge');
    if (badge) badge.textContent = unread ? String(unread) : '';
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; L.front.replaceChildren(today ? h('div', { class: 'big' }, String(today)) : h('div', { class: 'pz-live-eye', html: ic('eye', '') })); return; }
    const w = L.size === 'w';
    const chk = h('button', { class: 'un-wb', 'aria-label': 'verifică toate paginile acum', html: ic('refresh', ''), onclick: async e => {
      e.stopPropagation(); vibrate(10); chk.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 700 });
      try { for (const it of items.filter(x => x.on !== false)) await api('/watch/check', { json: { id: it.id } }); toast('se verifică ' + items.filter(x => x.on !== false).length + ' pagini'); } catch (err) { toast(err.message); }
      setTimeout(() => pzTile(L), 3000);
    } });
    const rows = items.slice().sort((a, b) => (b.changedAt || 0) - (a.changedAt || 0)).slice(0, w ? 3 : 2).map(it => h('button', { class: 'un-wr', 'aria-label': 'deschide ' + (it.name || ''), onclick: e => { e.stopPropagation(); vibrate(10); openApp('paznic'); } },
      h('i', { class: 'd ' + (it.error ? 'bad' : (it.changedAt || 0) >= sod.getTime() ? 'ch' : 'ok') }), h('span', {}, it.name || pzHost(it.url)),
      h('em', {}, it.changedAt ? 'schimbat ' + rel(it.changedAt) : it.lastCheck ? rel(it.lastCheck) : '')));
    L.front.style.cssText = faceCss;
    L.front.replaceChildren(h('div', { class: 'un-hd' }, h('span', {}, items.length ? (today ? `${today} schimbate azi` : `${items.length} pagini urmărite`) : 'nicio pagină urmărită'), chk), ...rows);
  }

  // =====================================================================
  // 2) AUTOMATIZĂRI
  // =====================================================================
  const AU_NONE = () => [false, false, false, false, false, false, false];
  const dz = (...idx) => AU_NONE().map((_, i) => idx.includes(i));
  const AU_KINDS = [['manual', 'manual, la cerere'], ['every', 'la fiecare N minute'], ['daily', 'zilnic la o oră'], ['weekly', 'în anumite zile la o oră']];
  const AU_NOTIFY = [['always', 'întotdeauna'], ['error', 'doar la eroare'], ['never', 'niciodată']];
  const AU_TPL = [
    { name: 'Raport spațiu pe disc', icon: 'gauge', color: '#1ba1e2', kind: 'daily', at: '09:00', notify: 'always',
      cmd: 'df -h /data/home && du -sh ~/* 2>/dev/null | sort -h | tail -5' },
    { name: 'Curățare Downloads vechi', icon: 'trash', color: '#e51400', kind: 'weekly', at: '03:00', days: dz(6), notify: 'always',
      cmd: 'find ~/Downloads -type f -mtime +30 -delete -print' },
    { name: 'Arhivă zilnică documente', icon: 'save', color: '#e3a21a', kind: 'daily', at: '02:30', notify: 'error',
      cmd: 'mkdir -p ~/Arhive && tar czf ~/Arhive/documente-$(date +%F).tgz -C ~ Documents Notițe 2>/dev/null; ls -t ~/Arhive/*.tgz | tail -n +8 | xargs -r rm; echo gata' },
    { name: 'Verifică dacă site-ul e pornit', icon: 'eye', color: '#00a300', kind: 'every', every: 15, notify: 'error',
      cmd: "curl -fsS -o /dev/null -w '%{http_code}' https://exemplu.ro || exit 1" },
    { name: 'Curs euro BNR', icon: 'calc', color: '#6a00ff', kind: 'daily', at: '13:30', notify: 'always',
      cmd: `curl -s https://www.bnr.ro/nbrfxrates.xml | grep -o 'currency="EUR">[^<]*' | cut -d'>' -f2` },
    { name: 'Descarcă playlist nou', icon: 'music', color: '#d24726', kind: 'daily', at: '06:00', notify: 'error',
      cmd: `yt-dlp -x --audio-format mp3 -P ~/Music --download-archive ~/.mozaic/yt-arhiva.txt 'URL_PLAYLIST'` },
  ];
  const AU_NOTIFY_TXT = { always: 'întotdeauna', error: 'doar la eroare', never: 'niciodată' };

  const auLast = t => (t.runs || []).reduce((a, b) => (!a || b.t > a.t ? b : a), null);
  const auDur = ms => (ms == null ? '–' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
  const auPayload = t => ({
    id: t.id, name: t.name, cmd: t.cmd, kind: t.kind || 'manual', every: t.every || 60, at: t.at || '08:00',
    days: (t.days || AU_NONE()).slice(), notify: t.notify || 'always', on: t.on !== false,
  });
  function auSchedule(t) {
    if (t.kind === 'every') return 'la fiecare ' + fmtEvery(t.every);
    if (t.kind === 'daily') return 'în fiecare zi la ' + t.at;
    if (t.kind === 'weekly') {
      const zile = DAYS.filter((_, i) => t.days && t.days[i]).join(' ');
      return 'în ' + (zile || '–') + ' la ' + t.at;
    }
    return 'manual, la cerere';
  }

  function auSpin(btn, on) {
    if (on) {
      btn.classList.add('au-busy');
      btn.replaceChildren(SVG('svg', { viewBox: '0 0 24 24', class: 'au-ring' },
        SVG('circle', { cx: 12, cy: 12, r: 9, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-dasharray': '44 14' })));
    } else {
      btn.classList.remove('au-busy');
      btn.innerHTML = ic('play', '');
    }
  }

  // Scrie ieșirea caracter cu caracter, în panou tip terminal.
  function typeOut(pre, text) {
    const tok = pre._tok = (pre._tok || 0) + 1;
    const node = document.createTextNode('');
    const caret = h('i', { class: 'au-caret' });
    pre.replaceChildren(node, caret);
    const chunk = Math.max(1, Math.ceil(text.length / 80));
    let i = 0;
    const step = () => {
      if (pre._tok !== tok) return;
      node.data += text.slice(i, i + chunk);
      i += chunk;
      if (i < text.length) setTimeout(step, 16);
      else caret.remove();
    };
    step();
  }

  function auShowOut(st, name, run) {
    const ok = run.code === 0;
    const pre = h('pre', { class: 'au-out' });
    const box = st.termBox;
    box.replaceChildren(h('div', { class: 'au-term' },
      h('div', { class: 'au-th' },
        h('span', {}, name),
        h('span', { class: ok ? '' : 'au-bad' }, `${ok ? 'ok' : 'eșuat (cod ' + (run.code ?? '?') + ')'} · ${auDur(run.ms)}`),
        h('button', { class: 'au-x', 'aria-label': 'închide', html: ic('x', ''), onclick: () => box.replaceChildren() })),
      pre));
    anim.pop(box.firstChild);
    typeOut(pre, run.out || '(fără ieșire)');
  }

  async function auLoad(st, quiet) {
    if (!st.items && !quiet) st.list.replaceChildren(dotsEl());
    try { st.items = (await api('/tasks')).items || []; }
    catch (e) { if (!quiet) toast(e.message); st.items = st.items || []; }
    auRender(st);
    st.detailDraw?.();
  }

  function auRender(st) {
    const box = st.list;
    box.replaceChildren();
    if (!st.items.length) {
      box.append(emptyState({ icon: 'robot', color: '#6a00ff', title: 'nicio automatizare încă',
        text: 'programează comenzi care rulează singure: rapoarte, arhive, verificări. alege un șablon și gata.',
        action: { label: 'creează una', run: () => auWizard(st, null) } }),
      h('div', { class: 'au-ideas' }, ...AU_TPL.slice(0, 4).map(tp =>
        h('button', { class: 'item', onclick: () => auWizard(st, null, tp) },
          h('span', { class: 'sq', style: { background: tp.color }, html: ic(tp.icon, '') }),
          h('span', { class: 'tx' }, h('div', { class: 't1' }, tp.name), h('div', { class: 't2' }, auSchedule(tp)))))));
      anim.stagger(box.querySelector('.au-ideas'));
      return;
    }
    for (const t of st.items) box.append(auCard(t, st));
    anim.stagger(box);
  }

  function auCard(t, st) {
    const last = auLast(t);
    const ok = last ? last.code === 0 : null;
    const play = h('button', { class: 'round au-play', 'aria-label': 'rulează acum', html: ic('play', ''),
      onclick: e => { e.stopPropagation(); auRun(st, t.id, play); } });
    if (st.running.has(t.id)) auSpin(play, true);
    return h('div', { class: 'au-card', onclick: () => auDetail(st, t.id) },
      h('div', { class: 'au-tx' },
        h('div', { class: 'au-name' }, t.name || 'fără nume'),
        h('div', { class: 'au-sched' }, auSchedule(t)),
        h('div', { class: 'au-last' },
          h('i', { class: 'au-dot ' + (ok === null ? 'none' : ok ? 'ok' : 'bad') }),
          last ? `${ok ? 'ok' : 'eșuat'} · ${rel(last.t)}` : 'nerulată')),
      play);
  }

  async function auRun(st, id, btn) {
    if (st.running.has(id)) return;
    const t0 = (st.items || []).find(x => x.id === id);
    if (!t0) return;
    const prevT = (auLast(t0) || {}).t || 0;
    st.running.add(id);
    if (btn) auSpin(btn, true);
    let run = null, name = t0.name;
    try {
      await api('/tasks/run', { json: { id } });
      for (let i = 0; i < 150 && !run; i++) {
        await sleep(1200);
        const items = (await api('/tasks')).items || [];
        const item = items.find(x => x.id === id);
        const l = item && auLast(item);
        if (item && l && l.t !== prevT && !item.running) { run = l; name = item.name; }
      }
      if (!run) toast('rularea durează mai mult decât de obicei');
    } catch (e) { toast(e.message); }
    st.running.delete(id);
    if (btn) auSpin(btn, false);
    await auLoad(st, true);
    if (run) auShowOut(st, name, run);
  }

  function auFullOut(t, r) {
    layer((le, close) => {
      const ok = r.code === 0;
      le.append(
        appHead('ieșire', t.name || 'sarcină'),
        h('div', { class: 'app-body' },
          h('div', { class: 'au-term' },
            h('div', { class: 'au-th' }, h('span', {}, dtTxt(r.t)),
              h('span', { class: ok ? '' : 'au-bad' }, `${ok ? 'ok' : 'eșuat'} · cod ${r.code ?? '?'} · ${auDur(r.ms)}`)),
            r.why ? h('div', { class: 'au-why' }, r.why) : null,
            h('pre', { class: 'au-out au-full' }, r.out || '(fără ieșire)'))),
        appbar([{ icon: 'back', label: 'înapoi', run: close }]));
    });
  }

  function auDetail(st, id) {
    layer((el, close) => {
      const draw = () => {
        const t = (st.items || []).find(x => x.id === id);
        if (!t) { close(); return; }
        const runs = [...(t.runs || [])].sort((a, b) => b.t - a.t);
        const runsBox = h('div', {});
        if (!runs.length) runsBox.append(h('div', { class: 'empty' }, 'nicio rulare încă.'));
        for (const r of runs) {
          const ok = r.code === 0;
          runsBox.append(h('button', { class: 'item', onclick: () => auFullOut(t, r) },
            h('span', { class: 'sq', style: { background: ok ? '#60a917' : '#e51400' }, html: ic(ok ? 'tasks' : 'x', '') }),
            h('span', { class: 'tx' },
              h('div', { class: 't1' }, dtTxt(r.t)),
              h('div', { class: 't2' }, `${auDur(r.ms)} · cod ${r.code ?? '?'}`))));
        }
        const head = appHead('automatizări', t.name || 'sarcină');
        const body = h('div', { class: 'app-body' },
          h('div', { class: 'un-kv' },
            h('b', {}, 'când'), h('span', {}, auSchedule(t)),
            h('b', {}, 'notificare'), h('span', {}, AU_NOTIFY_TXT[t.notify] || '–')),
          h('h4', {}, 'comandă'),
          h('pre', { class: 'un-pre' }, t.cmd || '(goală)'),
          h('h4', {}, 'istoric'),
          runsBox);
        const runB = { icon: 'play', label: 'rulează', run: () => auRun(st, t.id, runB.el?.querySelector('.round')) };
        const edB = { icon: 'edit', label: 'editează', run: () => auWizard(st, t) };
        const delB = {
          icon: 'trash', label: 'șterge', run: async () => {
            if (!(await confirmBox('Șterge sarcina', `Ștergi „${t.name}” și istoricul?`, 'șterge'))) return;
            try { await api('/tasks/delete', { json: { id: t.id } }); close(); toast('sarcina a fost ștearsă'); auLoad(st, true); }
            catch (e) { toast(e.message); }
          },
        };
        const bar = appbar([runB, edB, delB]);
        if (st.running.has(t.id)) auSpin(runB.el?.querySelector('.round') || document.createElement('i'), true);
        el.replaceChildren(head.el, body, bar);
        anim.stagger(runsBox, 50);
      };
      el._onclose = () => { if (st.detailDraw === draw) st.detailDraw = null; };
      st.detailDraw = draw;
      draw();
    });
  }

  // Asistentul de creare (3 ecrane, cu tranziție de tip turnstile).
  function auWizard(st, edit, preset) {
    layer((el, close) => {
      const d = edit ? auPayload(edit) : { name: '', cmd: '', kind: 'manual', every: 60, at: '08:00', days: AU_NONE(), notify: 'always', on: true };
      let cur = 0;
      const head = appHead('automatizări', edit ? 'editează' : 'sarcină nouă');

      // Ecranul 1: ce să facă
      const cmdTa = h('textarea', { class: 'field au-ta', rows: 5, spellcheck: 'false', autocapitalize: 'none', placeholder: 'ex. df -h' });
      cmdTa.value = d.cmd;
      const tplBtns = [];
      const pick = tp => {
        tplBtns.forEach(x => x.b.classList.toggle('sel', x.tp === tp));
        if (tp) {
          Object.assign(d, { name: tp.name, cmd: tp.cmd, kind: tp.kind, at: tp.at || d.at, every: tp.every || d.every, days: tp.days ? tp.days.slice() : AU_NONE(), notify: tp.notify });
        } else {
          d.cmd = ''; d.name = '';
        }
        cmdTa.value = d.cmd;
        renderWhen();
        if (!tp) cmdTa.focus();
      };
      for (const tp of AU_TPL) {
        const b = h('button', { class: 'au-tpl', style: { background: tp.color }, onclick: () => pick(tp) },
          h('span', { html: ic(tp.icon, '') }), h('b', { style: { fontWeight: '400' } }, tp.name));
        tplBtns.push({ b, tp });
      }
      const own = h('button', { class: 'au-tpl', style: { background: '#525252' }, onclick: () => pick(null) },
        h('span', { html: ic('term', '') }), h('b', { style: { fontWeight: '400' } }, 'comandă proprie'));
      tplBtns.push({ b: own, tp: null });
      if (preset) setTimeout(() => pick(preset), 0);
      const scr1 = h('div', { class: 'au-scr' },
        h('div', { class: 'un-lab', style: { marginTop: '0' } }, 'alege un șablon sau scrie o comandă'),
        h('div', { class: 'au-tpls' }, tplBtns.map(x => x.b)),
        h('label', { class: 'un-lab' }, 'comandă (rulează în containerul Mozaic)', cmdTa));

      // Ecranul 2: când
      const whenBox = h('div', {});
      const kindBtns = AU_KINDS.map(([k, l]) => h('button', { class: 'au-opt', onclick: () => { d.kind = k; renderWhen(); } }, l));
      const renderWhen = () => {
        kindBtns.forEach((b, i) => b.classList.toggle('on', AU_KINDS[i][0] === d.kind));
        whenBox.replaceChildren();
        if (d.kind === 'every') {
          const inp = h('input', { class: 'field', type: 'number', min: '1', inputmode: 'numeric', value: String(d.every),
            oninput: e => { d.every = Number(e.target.value); } });
          whenBox.append(h('label', { class: 'un-lab' }, 'la fiecare (minute)', inp));
        }
        if (d.kind === 'daily' || d.kind === 'weekly') {
          const inp = h('input', { class: 'field', type: 'time', value: d.at, oninput: e => { d.at = e.target.value; } });
          whenBox.append(h('label', { class: 'un-lab' }, 'ora', inp));
        }
        if (d.kind === 'weekly') {
          whenBox.append(h('div', { class: 'un-lab' }, 'zilele',
            h('div', { class: 'au-days' }, DAYS.map((ch, i) => {
              const b = h('button', { class: 'au-day' + (d.days[i] ? ' on' : ''), onclick: () => { d.days[i] = !d.days[i]; b.classList.toggle('on', d.days[i]); } }, ch);
              return b;
            }))));
        }
      };
      const scr2 = h('div', { class: 'au-scr' },
        h('div', { class: 'un-lab', style: { marginTop: '0' } }, 'când pornește'),
        kindBtns, whenBox);

      // Ecranul 3: notificare și nume
      const nameIn = h('input', { class: 'field', spellcheck: 'false', placeholder: 'ex. raport disc', oninput: e => { d.name = e.target.value; } });
      nameIn.value = d.name;
      const notBtns = AU_NOTIFY.map(([k, l]) => h('button', { class: 'au-opt', onclick: () => { d.notify = k; markNot(); } }, l));
      const markNot = () => notBtns.forEach((b, i) => b.classList.toggle('on', AU_NOTIFY[i][0] === d.notify));
      const scr3 = h('div', { class: 'au-scr' },
        h('label', { class: 'un-lab', style: { marginTop: '0' } }, 'nume', nameIn),
        h('div', { class: 'un-lab' }, 'notificare'),
        notBtns);

      const scr = [scr1, scr2, scr3];
      const track = h('div', { class: 'au-track' }, ...scr);
      const wiz = h('div', { class: 'au-wiz' }, track);

      const save = async () => {
        if (!d.name.trim()) { anim.shake(nameIn); toast('dă-i un nume sarcinii'); return; }
        const body = {
          id: edit ? edit.id : undefined, name: d.name.trim(), cmd: d.cmd.trim(), kind: d.kind,
          every: Number(d.every) || 60, at: d.at, days: d.days, notify: d.notify, on: edit ? edit.on !== false : true,
        };
        try {
          await api('/tasks/save', { json: body });
          toast('sarcina e salvată');
          await auLoad(st, true);
          close();
        } catch (e) { toast(e.message); }
      };

      const go = (i, dir = 1) => {
        cur = i;
        track.style.transform = `translateX(${-i * 100 / 3}%)`;
        const s = scr[i];
        s.style.setProperty('--ry', dir > 0 ? '28deg' : '-28deg');
        s.classList.remove('enter'); void s.offsetWidth; s.classList.add('enter');
        setTimeout(() => s.classList.remove('enter'), 520);
        steps.querySelectorAll('i').forEach((x, k) => x.classList.toggle('on', k === i));
        back.style.visibility = i === 0 ? 'hidden' : 'visible';
        next.textContent = i === 2 ? (edit ? 'salvează' : 'creează') : 'înainte';
      };
      const fwd = () => {
        if (cur === 0) {
          d.cmd = cmdTa.value.trim();
          if (!d.cmd) { anim.shake(cmdTa); toast('scrie o comandă sau alege un șablon'); return; }
          return go(1, 1);
        }
        if (cur === 1) {
          if (d.kind === 'every' && !(Number(d.every) >= 1)) { toast('intervalul trebuie să fie de cel puțin un minut'); return; }
          if (d.kind === 'daily' || d.kind === 'weekly') {
            if (!d.at) { toast('alege ora'); return; }
          }
          if (d.kind === 'weekly' && !d.days.some(Boolean)) { toast('alege cel puțin o zi'); return; }
          return go(2, 1);
        }
        return save();
      };
      const steps = h('div', { class: 'au-steps' }, [0, 1, 2].map(() => h('i')));
      const back = h('button', { class: 'btn', onclick: () => go(Math.max(0, cur - 1), -1) }, 'înapoi');
      const next = h('button', { class: 'btn acc', onclick: fwd }, 'înainte');
      const nav = h('div', { class: 'au-nav' }, back, steps, next);

      el.append(head.el, wiz, nav);
      markNot(); renderWhen(); go(0);
    });
  }

  register({
    id: 'automatizari', name: 'Automatizări', icon: 'robot', color: '#6a00ff',
    build(el, st) {
      st.running = new Set();
      st.termBox = h('div', {});
      st.list = h('div', {});
      el.append(
        appHead('automatizări', 'sarcini').el,
        h('div', { class: 'app-body' }, st.termBox, st.list),
        appbar([
          { icon: 'plus', label: 'nouă', run: () => auWizard(st, null) },
          { icon: 'refresh', label: 'reîncarcă', run: () => auLoad(st) },
        ]));
    },
    show(el, st) {
      auLoad(st);
      clearInterval(st.timer);
      st.timer = setInterval(() => { if (!st.running.size) auLoad(st, true); }, 20000);
    },
    hide(el, st) { clearInterval(st.timer); },
    kill(st) { clearInterval(st.timer); },
    live: auTile,
  });

  async function auTile(L) {
    let items;
    try { items = (await api('/tasks')).items || []; } catch { return; }
    const fails = items.filter(it => { const l = auLast(it); return l && l.code !== 0; }).length;
    const badge = L.tile.querySelector('.badge');
    if (badge) { badge.textContent = fails ? String(fails) : ''; badge.style.cssText = fails ? 'background:#e51400;color:#fff;padding:0 6px;line-height:22px;right:6px;bottom:6px' : ''; }
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; L.front.replaceChildren(h('div', { class: 'big' }, String(items.length))); return; }
    const w = L.size === 'w';
    const rows = items.slice().sort((a, b) => ((auLast(b) || {}).t || 0) - ((auLast(a) || {}).t || 0)).slice(0, w ? 3 : 2).map(t => {
      const l = auLast(t), ok = l ? l.code === 0 : null;
      const play = h('button', { class: 'un-wb', style: { width: '36px', height: '36px' }, 'aria-label': 'rulează ' + (t.name || ''), html: ic('play', ''), onclick: async e => {
        e.stopPropagation(); vibrate(12);
        play.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 300 });
        try { await api('/tasks/run', { json: { id: t.id } }); toast('„' + (t.name || 'automatizarea') + '” a pornit'); } catch (err) { toast(err.message); }
        setTimeout(() => auTile(L), 4000);
      } });
      return h('div', { class: 'un-wr', style: { gap: '8px' } }, h('i', { class: 'd ' + (ok === null ? '' : ok ? 'ok' : 'bad') }), h('span', {}, t.name || 'fără nume'), h('em', {}, l ? rel(l.t) : 'nerulată'), play);
    });
    L.front.style.cssText = faceCss;
    L.front.replaceChildren(h('div', { class: 'un-hd', style: { minHeight: '30px' } }, h('span', {}, items.length ? `${items.length} ${items.length === 1 ? 'automatizare' : 'automatizări'}` + (fails ? ` · ${fails} eșuate` : '') : 'nicio automatizare')), ...rows);
  }

  // =====================================================================
  // 3) SPAȚIU
  // =====================================================================
  const spColor = (i, dir) => dir
    ? `color-mix(in srgb, #00a300 ${100 - ((i * 11) % 52)}%, #000)`
    : `color-mix(in srgb, #7a7a7a ${100 - ((i * 17) % 60)}%, #000)`;

  // Algoritm squarified (dreptunghiuri proporționale cu mărimea).
  function spWorst(row, side) {
    const s = row.reduce((a, n) => a + n.v, 0);
    const mx = Math.max(...row.map(n => n.v)), mn = Math.min(...row.map(n => n.v));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  }
  function spSquarify(nodes, x, y, w, h0) {
    const out = [];
    let rest = nodes.slice();
    while (rest.length && w > 0 && h0 > 0) {
      const side = Math.min(w, h0);
      const row = [rest[0]];
      let i = 1;
      while (i < rest.length && spWorst([...row, rest[i]], side) <= spWorst(row, side)) { row.push(rest[i]); i++; }
      const area = row.reduce((s, n) => s + n.v, 0);
      if (w >= h0) {
        const cw = area / h0;
        let yy = y;
        for (const n of row) { const hh = n.v / cw; out.push({ n, x, y: yy, w: cw, h: hh }); yy += hh; }
        x += cw; w -= cw;
      } else {
        const rh = area / w;
        let xx = x;
        for (const n of row) { const ww = n.v / rh; out.push({ n, x: xx, y, w: ww, h: rh }); xx += ww; }
        y += rh; h0 -= rh;
      }
      rest = rest.slice(row.length);
    }
    return out;
  }

  function spDonut(pct) {
    const R = 92, C = 2 * Math.PI * R;
    const arc = SVG('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: '#00a300', 'stroke-width': 22,
      'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': C.toFixed(2), transform: 'rotate(-90 110 110)' });
    arc.style.transition = 'stroke-dashoffset 1.3s cubic-bezier(.2,.8,.2,1)';
    const svg = SVG('svg', { viewBox: '0 0 220 220', class: 'sp-svg' },
      SVG('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: '#262626', 'stroke-width': 22 }), arc);
    const pctEl = h('div', { class: 'sp-pct' }, '0%');
    const el = h('div', { class: 'sp-donut' }, svg, h('div', { class: 'sp-c' }, pctEl, h('div', { class: 'sub', style: { fontSize: '14px' } }, 'folosit')));
    requestAnimationFrame(() => requestAnimationFrame(() => { arc.style.strokeDashoffset = (C * (1 - pct)).toFixed(2); }));
    anim.count(pctEl, 0, Math.round(pct * 100), 1300, v => Math.round(v) + '%');
    return el;
  }

  function spTreemap(st, items, box) {
    const list = items.filter(x => x.size > 0).sort((a, b) => b.size - a.size);
    if (!list.length) { box.append(h('div', { class: 'empty', style: { padding: '40px 20px' } }, 'dosarul e gol')); return; }
    const W = box.clientWidth || 340, H = box.clientHeight || 360;
    const tot = list.reduce((s, x) => s + x.size, 0);
    const nodes = list.map(x => ({ x, v: (x.size / tot) * W * H }));
    spSquarify(nodes, 0, 0, W, H).forEach((r, i) => {
      const it = r.n.x;
      const full = joinP(st.path, it.name);
      const tile = h('button', {
        class: 'sp-tile',
        style: { left: r.x + 1 + 'px', top: r.y + 1 + 'px', width: Math.max(0, r.w - 2) + 'px', height: Math.max(0, r.h - 2) + 'px',
          background: spColor(i, it.dir), animationDelay: Math.min(i, 20) * 25 + 'ms' },
        onclick: () => (it.dir ? spZoomIn(st, tile, it.name, full) : openFile(full, { name: it.name, size: it.size })),
      });
      if (r.w > 56 && r.h > 34) tile.append(h('b', {}, it.name), h('small', {}, fmtB(it.size)));
      box.append(tile);
    });
  }

  function spBigList(st, d) {
    const big = (d.big || []).slice(0, 40);
    const max = big.length ? (big[0].size || 1) : 1;
    const bars = [];
    const list = h('div', {});
    if (!big.length) list.append(h('div', { class: 'empty' }, 'niciun fișier mare de arătat.'));
    for (const b of big) {
      const bar = h('i', {});
      bars.push([bar, Math.max(2, (b.size / max) * 100)]);
      const row = h('button', { class: 'sp-big-row', onclick: () => openFile(b.path, { name: baseName(b.path), size: b.size }) },
        h('div', { class: 'sp-bh' }, h('span', {}, baseName(b.path)), h('span', {}, fmtB(b.size))),
        h('div', { class: 'sp-bp' }, b.path),
        h('span', { class: 'sp-bar', style: { display: 'block' } }, bar));
      longPress(row, () => spSheet(st, b));
      list.append(row);
    }
    st.bigBody.replaceChildren(
      h('div', {}, list,
        h('div', { class: 'sp-trash' },
          h('span', {}, `coșul ocupă ${fmtB(d.trash)}`),
          h('button', { class: 'un-btn', onclick: () => (APPS.cos ? openApp('cos') : toast('nu există aplicația coș')) }, 'deschide coșul'))));
    anim.stagger(list);
    requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach(([bar, w]) => { bar.style.width = w + '%'; })));
  }

  function spSheet(st, b) {
    const name = baseName(b.path);
    sheet(name, [
      { label: 'deschide', run: () => openFile(b.path, { name, size: b.size }) },
      { label: 'arată în Fișiere', run: () => openApp('fisiere', parentOf(b.path)) },
      {
        label: 'mută în coș', danger: true, run: async () => {
          if (!(await confirmBox('Mută în coș', `Muți „${name}” în coș?`, 'mută'))) return;
          try { await api('/delete', { json: { path: b.path } }); toast('mutat în coș'); spLoad(st, st.path); }
          catch (e) { toast(e.message); }
        },
      },
    ]);
  }

  function spRender(st, d) {
    const disk = d.disk || {};
    const total = disk.total || 0, free = disk.free || 0;
    const pct = total ? Math.max(0, Math.min(1, (total - free) / total)) : 0;
    const map = h('div', { class: 'sp-map' });
    st.nowBody.replaceChildren(
      spDonut(pct),
      h('div', { class: 'sp-info' },
        h('div', {}, `dosarul „${baseName(st.path)}” ocupă ${fmtB(d.total)}`),
        h('div', { class: 'sub' }, `liber ${fmtB(free)} din ${fmtB(total)}`),
        d.partial ? h('div', { class: 'sub' }, 'lista e incompletă (prea multe fișiere)') : null),
      h('div', { class: 'sub sp-hint' }, 'atinge un dosar ca să intri în el'),
      map);
    spTreemap(st, d.items || [], map);
    spBigList(st, d);
  }

  async function spLoad(st, path) {
    const my = st.seq = (st.seq || 0) + 1;
    if (!st.data) st.nowBody.replaceChildren(dotsEl());
    let d;
    try { d = await api('/du?path=' + encodeURIComponent(path)); }
    catch (e) { toast(e.message); return null; }
    if (my !== st.seq) return null;
    st.path = path;
    st.data = d;
    spRender(st, d);
    return d;
  }

  function spFadeOut(ov) {
    ov.style.opacity = '0';
    setTimeout(() => ov.remove(), 320);
  }

  // Zoom în: dreptunghiul dosarului crește până acoperă tot ecranul, apoi se încarcă conținutul.
  function spZoomIn(st, tile, name, target) {
    const base = st.el.getBoundingClientRect();
    const r = tile.getBoundingClientRect();
    const ov = h('div', { class: 'sp-zoom', style: { left: r.left - base.left + 'px', top: r.top - base.top + 'px', width: r.width + 'px', height: r.height + 'px', background: tile.style.background } },
      h('div', { class: 'sp-zt' }, name));
    st.el.append(ov);
    void ov.offsetWidth;
    Object.assign(ov.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
    setTimeout(async () => {
      ov.append(dotsEl());
      const d = await spLoad(st, target);
      if (d) spFadeOut(ov); else ov.remove();
    }, 460);
  }

  // Zoom ieșire: overlay care apare și se micșorează, apoi se încarcă dosarul părinte.
  function spUp(st) {
    if (st.path === '/') { toast('ești deja în rădăcină'); return; }
    const parent = parentOf(st.path);
    const ov = h('div', { class: 'sp-zoom sp-out' }, h('div', { class: 'sp-zt' }, baseName(st.path)), dotsEl());
    st.el.append(ov);
    spLoad(st, parent).then(d => { if (d) spFadeOut(ov); else ov.remove(); });
  }

  function spRing(pct) {
    const R = 27, C = 2 * Math.PI * R;
    return SVG('svg', { viewBox: '0 0 64 64', class: 'sp-live-ring' },
      SVG('circle', { cx: 32, cy: 32, r: R, fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.3', 'stroke-width': 6 }),
      SVG('circle', { cx: 32, cy: 32, r: R, fill: 'none', stroke: 'currentColor', 'stroke-width': 6,
        'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': (C * (1 - pct / 100)).toFixed(2), transform: 'rotate(-90 32 32)' }),
      SVG('text', { x: 32, y: 38, 'text-anchor': 'middle', 'font-size': 15, fill: 'currentColor' }, pct + '%'));
  }

  register({
    id: 'spatiu', name: 'Spațiu', icon: 'pie', color: '#008a00',
    build(el, st) {
      st.el = el;
      st.path = '/';
      st.nowBody = h('div', {});
      st.bigBody = h('div', {});
      st.pv = pivot('spațiu', [
        { title: 'acum', el: st.nowBody },
        { title: 'cei mai mari', el: st.bigBody },
      ]);
      el.append(st.pv, appbar([
        { icon: 'back', label: 'înapoi', run: () => spUp(st) },
        { icon: 'home', label: 'acasă', run: () => spLoad(st, '/') },
        { icon: 'refresh', label: 'reîncarcă', run: () => spLoad(st, st.path) },
      ]));
    },
    show(el, st) { spLoad(st, st.path || '/'); },
    live: spTile,
  });

  const spCache = { t: 0, d: null };
  async function spTile(L, force) {
    let d;
    try {
      if (force || !spCache.d || Date.now() - spCache.t > 300000) { spCache.d = await api('/du?path=/'); spCache.t = Date.now(); }
      d = spCache.d;
    } catch { return; }
    const disk = d.disk || {}, total = disk.total || 0, free = disk.free || 0;
    const pct = total ? Math.round((free / total) * 100) : 0;
    if (total && pct < 10 && prefs.spatiuAlert !== new Date().toDateString()) { prefs.spatiuAlert = new Date().toDateString(); savePrefs(); notify('Spațiu pe disc aproape plin', `Mai sunt ${fmtB(free)} liberi (${pct}%).`); }
    L.hasBack = false; L.tile.classList.remove('flip');
    L.tile.querySelector('.badge').textContent = '';
    if (L.size === 's') { L.front.style.cssText = ''; L.front.replaceChildren(spRing(pct)); return; }
    const rf = h('button', { class: 'un-wb', 'aria-label': 'măsoară din nou', html: ic('refresh', ''), onclick: e => { e.stopPropagation(); vibrate(10); rf.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600 }); spTile(L, true); } });
    const w = L.size === 'w';
    const top = (d.items || d.children || []).slice().sort((a, b) => (b.size || 0) - (a.size || 0)).slice(0, w ? 3 : 0);
    L.front.style.cssText = faceCss;
    L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flex: 1 } },
      h('div', { style: { width: w ? '84px' : '72px', flex: 'none' } }, spRing(pct)),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'big', style: { fontSize: w ? '34px' : '28px', whiteSpace: 'nowrap' } }, fmtB(free)),
        h('div', { class: 'small' }, `liberi · ${fmtB(total)}`),
        ...top.map(t => h('div', { class: 'small', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, (t.name || baseName(t.path || '')) + ' · ' + fmtB(t.size || 0)))),
      rf));
  }
})();
