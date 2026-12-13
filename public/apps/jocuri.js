// Mozaic — aplicația „Jocuri”: Șarpele, 2048 și Memorie.
// Mecanicile sunt clasice; grafica, iconițele și codul sunt scrise de la zero.
(() => {
  'use strict';

  P.game = '<path d="M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 0 1 2 14v-1a4 4 0 0 1 4-4z"/><path d="M6.5 11v3M5 12.5h3"/><circle cx="16" cy="11.5" r=".9"/><circle cx="18.5" cy="13.5" r=".9"/>';

  const CSS = `
.jg-page{height:100%;display:flex;flex-direction:column;box-sizing:border-box}
.jg-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding:2px 0 10px}
.jg-kv{font-size:14px;color:var(--sub);white-space:nowrap}
.jg-kv b{color:var(--fg);font-size:24px;font-weight:300;margin-left:6px}
.jg-nb{margin-left:auto;min-height:44px;min-width:44px;padding:0 16px;border:2px solid var(--fg);background:transparent;color:var(--fg);font-size:15px;font-weight:600}
.jg-nb:active{background:var(--accent);border-color:var(--accent);color:#fff}
.jg-stage{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.jg-fit{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.jg-ov{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;background:rgba(0,0,0,.72)}
.jg-ov[hidden]{display:none}
.jg-big{font-size:42px;font-weight:200;line-height:1.1}
.jg-small{font-size:16px;color:var(--sub);max-width:320px;line-height:1.4}
.jg-ov button{min-width:180px;min-height:48px;padding:0 22px;border:2px solid var(--accent);background:var(--accent);color:#fff;font-size:17px;font-weight:600}
.jg-ov button+button{background:transparent;color:var(--fg);border-color:var(--fg)}
.jg-pad{flex:none;display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(3,56px);gap:6px;justify-content:center;padding:10px 0 4px;touch-action:none}
.jg-pad *{touch-action:none}
.jg-dir{background:var(--panel);color:var(--fg);border:0;padding:0;display:grid;place-items:center;border-radius:0}
.jg-dir svg{width:28px;height:28px}
.jg-dir:active{background:var(--accent);color:#fff}
canvas.jg-fit{display:block}
.jg-cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:6px}
.jg-cells div{background:var(--panel)}
.jg-board{position:absolute}
.jg-t{position:absolute;left:0;top:0;width:calc((100% - 18px)/4);aspect-ratio:1/1;transition:transform .14s ease-out;pointer-events:none}
.jg-t span{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:600;line-height:1;font-size:calc(var(--cs,80px)*.42)}
.jg-t.d4 span{font-size:calc(var(--cs,80px)*.3)}
.jg-ain{animation:jgIn .16s ease-out}
.jg-apop{animation:jgPop .18s ease-out}
@keyframes jgIn{from{transform:scale(.2);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes jgPop{0%{transform:scale(1)}50%{transform:scale(1.12)}100%{transform:scale(1)}}
.jg-mgrid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:8px;perspective:800px}
.jg-card{position:relative;display:block;width:100%;height:100%;padding:0;border:0;background:none;color:inherit;transform-style:preserve-3d;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.jg-card.up{transform:rotateY(180deg)}
.jg-face{position:absolute;inset:0;display:grid;place-items:center;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.jg-back{background:var(--accent)}
.jg-back::before{content:'';width:34%;height:34%;border:2px solid rgba(255,255,255,.5)}
.jg-front{background:var(--panel);color:var(--accent);transform:rotateY(180deg)}
.jg-card.ok .jg-front{background:var(--accent);color:#fff}
.jg-front svg{width:56%;height:56%}
.jg-bar .jg-nb{margin-left:0}
.jg-bar .jg-nb:first-of-type{margin-left:auto}
.jg-cf{position:absolute;left:50%;top:42%;width:10px;height:10px;z-index:3;pointer-events:none;will-change:transform,opacity}
.tile .jg-wb{flex:1 1 0;min-width:0;height:40px;border:0;background:rgba(255,255,255,.2);color:#fff;font:inherit;font-size:13px;padding:0 4px;transition:transform .12s;touch-action:manipulation}
.tile .jg-wb:active{transform:scale(.9)}
.jg-wrow{display:flex;gap:6px;width:100%;margin-top:auto;padding-bottom:26px;box-sizing:border-box}
.jg-wrec{display:flex;gap:14px;margin-top:6px}
.jg-wrec div{display:flex;flex-direction:column}
.jg-wrec b{font-size:26px;font-weight:200;line-height:1}
.jg-wrec span{font-size:11px;opacity:.8}
`;
  document.head.append(h('style', {}, CSS));

  const KEYDIR = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
  const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const ARROW = {
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
    left: '<path d="M19 12H5M12 5l-7 7 7 7"/>',
    right: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  };
  const MEM_ICONS = [
    '<path d="M12 4 20.5 19h-17z"/>',
    '<circle cx="12" cy="12" r="8"/>',
    '<rect x="4.5" y="4.5" width="15" height="15"/>',
    '<path d="M12 2.5 21.5 12 12 21.5 2.5 12z"/>',
    '<path d="M12 2.5l2.7 6.3 6.8.6-5.2 4.5 1.6 6.7L12 17.1l-5.9 3.5 1.6-6.7-5.2-4.5 6.8-.6z"/>',
    '<path d="M2 9q2.5-3 5 0t5 0 5 0 5 0"/><path d="M2 15q2.5-3 5 0t5 0 5 0 5 0"/>',
    '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    '<path d="M16 3.5a9 9 0 1 0 4.5 13.5 7 7 0 0 1-4.5-13.5z"/>',
  ];

  const svgWrap = inner => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const rnd = n => Math.floor(Math.random() * n);
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const fmtTime = ms => {
    const s = Math.floor(ms / 1000);
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const kv = (label, valueEl) => h('span', { class: 'jg-kv' }, label, valueEl);

  // Confeti scurt (doar transform/opacity, 16 elemente, o singură dată)
  function confetti(host) {
    const cols = ['#fff', cssVar('--accent') || '#1ba1e2', '#ffd400', '#7ed957', '#ff5ca8'];
    for (let i = 0; i < 16; i++) {
      const d = h('i', { class: 'jg-cf', style: { background: cols[i % cols.length] } });
      host.append(d);
      const a = (i / 16) * Math.PI * 2 + Math.random() * .4, r = 90 + Math.random() * 110;
      d.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 70}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
    }
  }

  function showOvIn(ov, big, small, btns) {
    ov.innerHTML = '';
    ov.append(h('div', { class: 'jg-big' }, big), h('div', { class: 'jg-small' }, small));
    for (const b of btns) ov.append(h('button', { onclick: b.fn }, b.label));
    ov.hidden = false;
  }

  // Dimensiunea canvas-ului: celule întregi, încadrat în zonă, pixeli pentru devicePixelRatio.
  function fitCanvas(stage, cv, cols, rows) {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    if (sw < 10 || sh < 10) return null;
    const cell = Math.max(4, Math.floor(Math.min(sw / cols, sh / rows)));
    const dpr = window.devicePixelRatio || 1;
    const w = cell * cols, ht = cell * rows;
    cv.style.width = w + 'px';
    cv.style.height = ht + 'px';
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(ht * dpr);
    return { cell, dpr };
  }

  // Gesturi pe o zonă de joc: oprește propagarea și blochează glisarea paginilor pivotului cât timp degetul e apăsat.
  // once = true: un singur gest de glisare produce o singură mutare (2048).
  function swipeZone(zone, onDir, onTap, once) {
    let id = null, sx = 0, sy = 0, moved = false, fired = false;
    const lock = (box, on) => { if (box) box.style.overflowX = on ? 'hidden' : ''; };
    zone.addEventListener('pointerdown', e => {
      if (id !== null || (e.target.closest && e.target.closest('button'))) return;
      e.stopPropagation();
      id = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false; fired = false;
      zone.setPointerCapture?.(id);
      lock(zone.closest('.pv-pages'), true);
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      e.stopPropagation();
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 20) return;
      moved = true;
      if (!(once && fired)) {
        fired = true;
        onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      }
      sx = e.clientX; sy = e.clientY;
    });
    const end = e => {
      if (e.pointerId !== id) return;
      e.stopPropagation();
      if (e.type === 'pointerup' && !moved && onTap) onTap();
      id = null;
      lock(zone.closest('.pv-pages'), false);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  // ---------- Șarpele ----------
  function snakeGame() {
    const COLS = 18, ROWS = 24;
    const stage = h('div', { class: 'jg-stage' });
    const cv = h('canvas', { class: 'jg-fit' });
    const ctx = cv.getContext('2d');
    const ov = h('div', { class: 'jg-ov', hidden: true });
    stage.append(cv, ov);
    const scoreEl = h('b', {}, '0'), bestEl = h('b', {}, '0');
    const g = { mode: 'idle', body: [], food: null, dir: 'right', q: [], score: 0, acc: 0, last: 0, raf: 0, on: false, geo: null, ro: null };
    const NIV = ['ușor', 'normal', 'greu'], BASE = [210, 165, 125], MINMS = [85, 55, 38];
    const niv = () => (prefs.jocuriSarpeNiv === 0 || prefs.jocuriSarpeNiv === 2 ? prefs.jocuriSarpeNiv : 1);
    const bestKey = () => (niv() === 1 ? 'jocuriSarpe' : 'jocuriSarpeN' + niv());
    const best = () => prefs[bestKey()] || 0;
    const updHud = () => { scoreEl.textContent = g.score; bestEl.textContent = best(); };
    const placeFood = () => {
      let f;
      do {
        f = { x: rnd(COLS), y: rnd(ROWS) };
      } while (g.body.some(p => p.x === f.x && p.y === f.y));
      g.food = f;
    };
    const resetBoard = () => {
      const cx = COLS >> 1, cy = ROWS >> 1;
      g.body = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }];
      g.dir = 'right'; g.q = []; g.score = 0; g.acc = 0;
      placeFood();
    };
    const stepMs = () => Math.max(MINMS[niv()], BASE[niv()] - g.score * 6);
    const draw = () => {
      if (!g.geo) return;
      const { cell, dpr } = g.geo;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = cssVar('--panel') || '#1a1a1a';
      ctx.fillRect(0, 0, COLS * cell, ROWS * cell);
      if (g.food) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(g.food.x * cell + cell * 0.2, g.food.y * cell + cell * 0.2, cell * 0.6, cell * 0.6);
      }
      ctx.fillStyle = cssVar('--accent') || '#1ba1e2';
      for (const p of g.body) ctx.fillRect(p.x * cell + 1, p.y * cell + 1, cell - 2, cell - 2);
    };
    const stopLoop = () => { if (g.raf) cancelAnimationFrame(g.raf); g.raf = 0; };
    const die = () => {
      const s = g.score, prev = best();
      g.mode = 'over';
      stopLoop();
      if (s > prev) { prefs[bestKey()] = s; savePrefs(); }
      updHud(); draw();
      showOvIn(ov, 'sfârșit', `scor ${s}` + (s > 0 && s > prev ? ' · record nou!' : ''), [{ label: 'joc nou', fn: newGame }]);
      if (s > 0 && s > prev) { confetti(stage); vibrate?.(30); }
    };
    const tick = () => {
      if (g.q.length) g.dir = g.q.shift();
      const [dx, dy] = VEC[g.dir];
      const hx = g.body[0].x + dx, hy = g.body[0].y + dy;
      const eat = hx === g.food.x && hy === g.food.y;
      const hit = hx < 0 || hy < 0 || hx >= COLS || hy >= ROWS ||
        g.body.some((p, i) => i < g.body.length - (eat ? 0 : 1) && p.x === hx && p.y === hy);
      if (hit) { die(); return; }
      g.body.unshift({ x: hx, y: hy });
      if (eat) { g.score++; placeFood(); updHud(); } else g.body.pop();
    };
    const frame = t => {
      g.raf = 0;
      if (g.mode !== 'play') return;
      g.acc += Math.min(120, t - g.last);
      g.last = t;
      const ms = stepMs();
      while (g.acc >= ms && g.mode === 'play') { g.acc -= ms; tick(); }
      draw();
      if (g.mode === 'play') g.raf = requestAnimationFrame(frame);
    };
    const startLoop = () => { stopLoop(); g.last = performance.now(); g.acc = 0; g.raf = requestAnimationFrame(frame); };
    const newGame = () => {
      resetBoard(); g.mode = 'play'; ov.hidden = true; updHud(); draw(); startLoop();
    };
    const start = () => {
      if (g.mode === 'play') return;
      if (g.mode === 'pause') { g.mode = 'play'; ov.hidden = true; startLoop(); }
      else newGame();
    };
    const pause = () => {
      if (g.mode !== 'play') return;
      g.mode = 'pause'; stopLoop();
      showOvIn(ov, 'pauză', 'Atinge ecranul ca să continui.', [{ label: 'continuă', fn: start }]);
    };
    const turn = d => {
      if (g.mode === 'over') return;
      if (g.mode !== 'play') start();
      const last = g.q.length ? g.q[g.q.length - 1] : g.dir;
      if (d === last || d === OPP[last] || g.q.length >= 2) return;
      g.q.push(d);
    };
    const tap = () => { if (g.mode !== 'over') start(); };
    const key = k => {
      const d = KEYDIR[k.toLowerCase()];
      if (!d) return false;
      turn(d);
      return true;
    };
    const fit = () => { g.geo = fitCanvas(stage, cv, COLS, ROWS) || g.geo; draw(); };

    // Crucea de butoane pentru telefon
    const pad = h('div', { class: 'jg-pad' });
    const dirBtn = (d, label) => {
      const b = h('button', { class: 'jg-dir', 'aria-label': label, html: svgWrap(ARROW[d]) });
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); turn(d); });
      return b;
    };
    pad.append(h('span'), dirBtn('up', 'sus'), h('span'),
      dirBtn('left', 'stânga'), h('span'), dirBtn('right', 'dreapta'),
      h('span'), dirBtn('down', 'jos'), h('span'));

    const nivBtn = h('button', { class: 'jg-nb', style: { marginLeft: 'auto' } }, '');
    const nivTxt = () => { nivBtn.textContent = 'nivel: ' + NIV[niv()]; };
    nivBtn.onclick = () => { prefs.jocuriSarpeNiv = (niv() + 1) % 3; savePrefs(); nivTxt(); updHud(); if (g.mode === 'play') newGame(); };
    nivTxt();
    const page = h('div', { class: 'jg-page' },
      h('div', { class: 'jg-bar' }, kv('scor', scoreEl), kv('record', bestEl), nivBtn,
        h('button', { class: 'jg-nb', onclick: newGame }, 'joc nou')),
      stage, pad);
    swipeZone(stage, turn, tap);

    resetBoard(); updHud();
    showOvIn(ov, 'Șarpele', 'Glisează pe ecran sau apasă o săgeată ca să începi.', []);
    g.ro = new ResizeObserver(fit);
    g.ro.observe(stage);

    return {
      page,
      key,
      setActive(on) {
        if (on === g.on) return;
        g.on = on;
        if (on) fit(); else pause();
      },
      kill() { stopLoop(); g.ro?.disconnect(); },
    };
  }

  // ---------- 2048 ----------
  function game2048() {
    const stage = h('div', { class: 'jg-stage' });
    const cells = h('div', { class: 'jg-cells' }, ...Array.from({ length: 16 }, () => h('div')));
    const board = h('div', { class: 'jg-board jg-fit' }, cells);
    const ov = h('div', { class: 'jg-ov', hidden: true });
    stage.append(board, ov);
    const scoreEl = h('b', {}, '0'), bestEl = h('b', {}, '0');
    const g = { tiles: [], dying: [], nid: 0, score: 0, mode: 'play', won: false, on: false, ro: null, prev: null };
    const best = () => prefs.jocuri2048 || 0;
    const updHud = () => { scoreEl.textContent = g.score; bestEl.textContent = best(); };
    const fit = () => {
      const side = Math.floor(Math.min(stage.clientWidth, stage.clientHeight));
      if (side < 40) return;
      board.style.width = side + 'px';
      board.style.height = side + 'px';
      board.style.setProperty('--cs', ((side - 18) / 4) + 'px');
    };
    const shade = v => Math.min(100, 20 + Math.round(Math.log2(v)) * 8);
    const place = (el, r, c) => { el.style.transform = `translate(calc(${c} * (100% + 6px)), calc(${r} * (100% + 6px)))`; };
    const render = () => {
      for (const t of g.tiles) {
        if (!t.el) {
          t.el = h('div', { class: 'jg-t' }, h('span'));
          board.append(t.el);
          place(t.el, t.r, t.c);
        }
        const span = t.el.firstChild;
        if (t.isNew) { span.classList.add('jg-ain'); t.isNew = false; }
        span.textContent = t.v;
        t.el.style.background = `color-mix(in srgb, var(--accent) ${shade(t.v)}%, #101010)`;
        t.el.classList.toggle('d4', t.v >= 1000);
        place(t.el, t.r, t.c);
        if (t.pop) {
          span.classList.remove('jg-apop');
          void span.offsetWidth;
          span.classList.add('jg-apop');
          t.pop = false;
        }
      }
      for (const t of g.dying) {
        place(t.el, t.r, t.c);
        setTimeout(() => t.el.remove(), 150);
      }
      g.dying = [];
    };
    // Mută toate plăcile într-o direcție. Întoarce true dacă s-a schimbat ceva.
    const move = dir => {
      const [dx, dy] = VEC[dir];
      const horiz = dx !== 0, rev = dx > 0 || dy > 0;
      const order = [...g.tiles].sort((a, b) => {
        const ka = horiz ? a.c : a.r, kb = horiz ? b.c : b.r;
        return rev ? kb - ka : ka - kb;
      });
      const lines = {};
      let moved = false;
      for (const t of order) {
        const key = horiz ? t.r : t.c;
        const L = lines[key] || (lines[key] = { n: 0, last: null });
        if (L.last && L.last.v === t.v && !L.last.merged) {
          const into = L.last;
          into.v *= 2;
          into.merged = true;
          into.pop = true;
          g.score += into.v;
          t.nr = into.nr; t.nc = into.nc; t.dead = true;
        } else {
          const idx = rev ? 3 - L.n : L.n;
          t.nr = horiz ? t.r : idx;
          t.nc = horiz ? idx : t.c;
          t.merged = false; t.dead = false;
          L.last = t;
          L.n++;
        }
        if (t.nr !== t.r || t.nc !== t.c || t.dead) moved = true;
      }
      if (!moved) return false;
      for (const t of order) { t.r = t.nr; t.c = t.nc; }
      g.dying = order.filter(t => t.dead);
      g.tiles = order.filter(t => !t.dead);
      return true;
    };
    const spawn = () => {
      const free = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        if (!g.tiles.some(t => t.r === r && t.c === c)) free.push([r, c]);
      }
      if (!free.length) return;
      const [r, c] = free[rnd(free.length)];
      g.tiles.push({ id: ++g.nid, v: Math.random() < 0.9 ? 2 : 4, r, c, nr: r, nc: c, isNew: true });
    };
    const canMove = () => {
      if (g.tiles.length < 16) return true;
      const at = {};
      for (const t of g.tiles) at[t.r + ',' + t.c] = t.v;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = at[r + ',' + c];
        if (at[(r + 1) + ',' + c] === v || at[r + ',' + (c + 1)] === v) return true;
      }
      return false;
    };
    const cont = () => { g.mode = 'play'; ov.hidden = true; };
    const newGame = () => {
      for (const t of [...g.tiles, ...g.dying]) t.el?.remove();
      g.tiles = []; g.dying = []; g.score = 0; g.won = false; g.mode = 'play';
      ov.hidden = true;
      spawn(); spawn(); render(); updHud(); g.prev = null; undoBtn.disabled = true;
    };
    const undo = () => {
      if (!g.prev || g.mode === 'won') return;
      for (const t of [...g.tiles, ...g.dying]) t.el?.remove();
      g.tiles = g.prev.t.map(t => ({ id: ++g.nid, v: t.v, r: t.r, c: t.c, nr: t.r, nc: t.c }));
      g.dying = []; g.score = g.prev.s; g.prev = null; g.mode = 'play'; ov.hidden = true;
      render(); updHud(); undoBtn.disabled = true;
    };
    const act = dir => {
      if (g.mode !== 'play') return;
      const snap = { t: g.tiles.map(t => ({ v: t.v, r: t.r, c: t.c })), s: g.score };
      if (!move(dir)) return;
      g.prev = snap; undoBtn.disabled = false;
      spawn();
      render();
      if (g.score > best()) { prefs.jocuri2048 = g.score; savePrefs(); }
      updHud();
      if (!g.won && g.tiles.some(t => t.v >= 2048)) {
        g.won = true; g.mode = 'won';
        showOvIn(ov, '2048!', 'Ai ajuns la 2048. Continui?', [{ label: 'continuă', fn: cont }, { label: 'joc nou', fn: newGame }]);
        confetti(stage); vibrate?.(40);
        return;
      }
      if (!canMove()) {
        g.mode = 'over';
        showOvIn(ov, 'fără mutări', `scor ${g.score}`, [{ label: 'joc nou', fn: newGame }]);
      }
    };
    const key = k => {
      const d = KEYDIR[k.toLowerCase()];
      if (!d) return false;
      act(d);
      return true;
    };
    swipeZone(stage, act, null, true);

    const undoBtn = h('button', { class: 'jg-nb', style: { marginLeft: 'auto' }, onclick: () => undo() }, 'anulează');
    undoBtn.disabled = true;
    const page = h('div', { class: 'jg-page' },
      h('div', { class: 'jg-bar' }, kv('scor', scoreEl), kv('record', bestEl), undoBtn,
        h('button', { class: 'jg-nb', onclick: newGame }, 'joc nou')),
      stage);

    fit();
    newGame();
    g.ro = new ResizeObserver(fit);
    g.ro.observe(stage);

    return {
      page,
      key,
      setActive(on) {
        if (on === g.on) return;
        g.on = on;
        if (on) fit();
      },
      kill() { g.ro?.disconnect(); },
    };
  }

  // ---------- Memorie ----------
  function memoryGame() {
    const stage = h('div', { class: 'jg-stage' });
    const grid = h('div', { class: 'jg-mgrid jg-fit' });
    const ov = h('div', { class: 'jg-ov', hidden: true });
    stage.append(grid, ov);
    const movesEl = h('b', {}, '0'), timeEl = h('b', {}, '00:00'), bestEl = h('b', {}, '-');
    const g = { cards: [], first: null, lock: false, moves: 0, acc: 0, t0: 0, started: false, won: false, on: false, iv: 0, tm: 0, ro: null };
    const best = () => prefs.jocuriMemorie || 0;
    const bestT = () => prefs.jocuriMemorieT || 0;
    const elapsed = () => g.acc + (g.t0 ? performance.now() - g.t0 : 0);
    const updHud = () => { movesEl.textContent = g.moves; bestEl.textContent = best() || '-'; };
    const updTime = () => { timeEl.textContent = fmtTime(elapsed()); };
    const pauseClock = () => { if (g.t0) { g.acc += performance.now() - g.t0; g.t0 = 0; } };
    const resumeClock = () => { if (g.started && !g.won && !g.t0) g.t0 = performance.now(); };
    const fit = () => {
      const side = Math.floor(Math.min(stage.clientWidth, stage.clientHeight));
      if (side < 40) return;
      grid.style.width = side + 'px';
      grid.style.height = side + 'px';
    };
    const flip = (c, up) => { c.up = up; c.el.classList.toggle('up', up); };
    const deal = () => {
      clearTimeout(g.tm);
      grid.innerHTML = '';
      const syms = shuffle([...Array(8).keys(), ...Array(8).keys()]);
      g.cards = syms.map(sym => {
        const c = { sym, up: false, done: false, el: null };
        c.el = h('button', { class: 'jg-card', 'aria-label': 'carte', onclick: () => pick(c) },
          h('span', { class: 'jg-face jg-back' }),
          h('span', { class: 'jg-face jg-front', html: svgWrap(MEM_ICONS[sym]) }));
        grid.append(c.el);
        return c;
      });
    };
    const newGame = () => {
      g.first = null; g.lock = false; g.moves = 0; g.acc = 0; g.t0 = 0; g.started = false; g.won = false;
      ov.hidden = true;
      deal(); fit(); updHud();
      timeEl.textContent = '00:00';
    };
    const win = () => {
      pauseClock();
      g.won = true;
      const m = g.moves, prev = best(), rec = !prev || m < prev;
      if (rec) { prefs.jocuriMemorie = m; savePrefs(); }
      updHud();
      const tm = Math.round(g.acc / 1000), recT = !bestT() || tm < bestT();
      if (recT) { prefs.jocuriMemorieT = tm; savePrefs(); }
      const stars = m <= 11 ? '★★★' : m <= 16 ? '★★☆' : '★☆☆';
      showOvIn(ov, 'Gata! ' + stars, `${m} mutări · ${fmtTime(g.acc)}` + (rec ? ' · record nou!' : recT ? ' · cel mai rapid!' : ''), [{ label: 'joc nou', fn: newGame }]);
      confetti(stage); vibrate?.(30);
    };
    const pick = c => {
      if (g.lock || g.won || c.up || c.done) return;
      if (!g.started) { g.started = true; g.t0 = performance.now(); }
      flip(c, true);
      if (!g.first) { g.first = c; return; }
      const a = g.first;
      g.first = null;
      g.moves++;
      updHud();
      if (a.sym === c.sym) {
        a.done = c.done = true;
        a.el.classList.add('ok');
        c.el.classList.add('ok');
        if (g.cards.every(x => x.done)) win();
      } else {
        g.lock = true;
        g.tm = setTimeout(() => { flip(a, false); flip(c, false); g.lock = false; }, 800);
      }
    };
    swipeZone(stage, () => {}, null);

    const page = h('div', { class: 'jg-page' },
      h('div', { class: 'jg-bar' }, kv('mutări', movesEl), kv('timp', timeEl), kv('record', bestEl),
        h('button', { class: 'jg-nb', onclick: newGame }, 'joc nou')),
      stage);

    newGame();
    g.ro = new ResizeObserver(fit);
    g.ro.observe(stage);

    return {
      page,
      key: () => false,
      setActive(on) {
        if (on === g.on) return;
        g.on = on;
        clearInterval(g.iv); g.iv = 0;
        if (on) { fit(); resumeClock(); updTime(); g.iv = setInterval(updTime, 250); }
        else pauseClock();
      },
      kill() { clearInterval(g.iv); clearTimeout(g.tm); g.ro?.disconnect(); },
    };
  }

  // ---------- Aplicația ----------
  register({
    id: 'jocuri', name: 'Jocuri', icon: 'game', color: '#107c10',
    build(el, st) {
      st.snake = snakeGame();
      st.g2048 = game2048();
      st.mem = memoryGame();
      st.games = [st.snake, st.g2048, st.mem];
      st.vis = false;
      st.cur = 0;
      st.key = e => {
        if (!st.vis) return;
        if (st.games[st.cur].key(e.key)) e.preventDefault();
      };
      el.append(pivot('JOCURI', [
        { title: 'șarpe', el: st.snake.page, onShow: () => syncAll(st) },
        { title: '2048', el: st.g2048.page, onShow: () => syncAll(st) },
        { title: 'memorie', el: st.mem.page, onShow: () => syncAll(st) },
      ]));
      st.box = el.querySelector('.pv-pages');
    },
    show(el, st, arg) {
      st.vis = true;
      if (arg && typeof arg.game === 'number' && st.box) {
        const i = Math.max(0, Math.min(2, arg.game));
        requestAnimationFrame(() => { st.box.scrollTo({ left: i * st.box.clientWidth }); syncAll(st); });
      }
      window.addEventListener('keydown', st.key);
      syncAll(st);
    },
    hide(el, st) {
      st.vis = false;
      window.removeEventListener('keydown', st.key);
      syncAll(st);
    },
    kill(st) {
      window.removeEventListener('keydown', st.key);
      st.vis = false;
      st.games.forEach(g => g.kill());
    },
    live(L) {
      const sa = prefs.jocuriSarpe || 0, g2 = prefs.jocuri2048 || 0, me = prefs.jocuriMemorie || 0;
      const badge = L.tile.querySelector('.badge');
      if (badge) badge.textContent = '';
      L.hasBack = false;
      if (L.size === 's') return;
      L.front.style.cssText = 'align-items:flex-start;justify-content:flex-start;padding:10px 12px 0';
      const go = (i, lbl) => h('button', { class: 'w-btn jg-wb', 'aria-label': lbl, onclick: e => { e.stopPropagation(); vibrate?.(8); openApp('jocuri', { game: i }); } }, lbl);
      const rec = (v, l) => h('div', {}, h('b', {}, v || '–'), h('span', {}, l));
      L.front.replaceChildren(
        h('div', { class: 'small' }, 'jocuri · recorduri'),
        L.size === 'w'
          ? h('div', { class: 'jg-wrec' }, rec(sa, 'șarpe'), rec(g2, '2048'), rec(me, 'memorie'))
          : h('div', { class: 'jg-wrec', style: { gap: '10px' } }, rec(sa, 'șarpe'), rec(g2, '2048')),
        h('div', { class: 'jg-wrow' }, go(0, 'șarpe'), go(1, '2048'), go(2, 'memorie')));
    },
  });

  // Pornește sau oprește fiecare joc după pagina vizibilă și după dacă aplicația e afișată.
  function syncAll(st) {
    if (!st.box) return;
    const w = st.box.clientWidth || 1;
    st.cur = Math.min(st.games.length - 1, Math.max(0, Math.round(st.box.scrollLeft / w)));
    st.games.forEach((g, i) => g.setActive(st.vis && i === st.cur));
  }
})();
