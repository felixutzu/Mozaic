'use strict';
// Aplicația Ceas (ceas, alarme, cronometru, temporizator) pentru Mozaic.
(function () {
  const ALARM_MS = 5 * 60000;                       // amânare: 5 minute
  const DAYS = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
  const ORDER = [1, 2, 3, 4, 5, 6, 0];              // valorile getDay() în ordinea L M M J V S D
  const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const CITIES0 = [
    { n: 'București', tz: 'Europe/Bucharest' },
    { n: 'Londra', tz: 'Europe/London' },
    { n: 'New York', tz: 'America/New_York' },
  ];
  const ALLC = [
    ['Reykjavik', 'Atlantic/Reykjavik'], ['Lisabona', 'Europe/Lisbon'], ['Paris', 'Europe/Paris'], ['Berlin', 'Europe/Berlin'], ['Roma', 'Europe/Rome'],
    ['Atena', 'Europe/Athens'], ['Chișinău', 'Europe/Chisinau'], ['Istanbul', 'Europe/Istanbul'], ['Moscova', 'Europe/Moscow'], ['Dubai', 'Asia/Dubai'],
    ['Mumbai', 'Asia/Kolkata'], ['Bangkok', 'Asia/Bangkok'], ['Singapore', 'Asia/Singapore'], ['Beijing', 'Asia/Shanghai'], ['Tokyo', 'Asia/Tokyo'],
    ['Sydney', 'Australia/Sydney'], ['Auckland', 'Pacific/Auckland'], ['Honolulu', 'Pacific/Honolulu'], ['Los Angeles', 'America/Los_Angeles'],
    ['Chicago', 'America/Chicago'], ['Toronto', 'America/Toronto'], ['São Paulo', 'America/Sao_Paulo'], ['Cairo', 'Africa/Cairo'], ['Johannesburg', 'Africa/Johannesburg'],
  ].map(([n, tz]) => ({ n, tz }));
  const cities = () => (Array.isArray(prefs.ceasOrase) && prefs.ceasOrase.length ? prefs.ceasOrase : CITIES0);
  const fmtCity = new Map();
  const cityTime = (c, d) => {
    let f = fmtCity.get(c.tz);
    if (!f) { try { f = new Intl.DateTimeFormat('ro-RO', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hour12: false }); } catch { f = new Intl.DateTimeFormat('ro-RO', { hour: '2-digit', minute: '2-digit', hour12: false }); } fmtCity.set(c.tz, f); }
    return f.format(d);
  };
  const tzOff = (tz, d) => {   // diferența față de ora locală, în ore
    try {
      const p = z => { const x = new Date(d.toLocaleString('en-US', { timeZone: z })); return x.getTime(); };
      const diff = Math.round((p(tz) - new Date(d.toLocaleString('en-US')).getTime()) / 60000);
      return diff;
    } catch { return 0; }
  };
  const RING_C = 2 * Math.PI * 108;                 // lungimea cercului de progres (r=108)

  if (!P.flag) P.flag = '<path d="M5 22V3M5 4h12l-2 4 2 4H5"/>';

  const CSS = `
.ceas-page{display:flex;flex-direction:column;gap:14px;padding-bottom:12px}
.ceas-clk{display:flex;align-items:baseline;font-size:min(96px,24vw);font-weight:200;line-height:1;letter-spacing:-2px;white-space:nowrap;margin-top:8px;font-variant-numeric:tabular-nums}
.ceas-sec{font-size:min(36px,9vw);font-weight:200;color:var(--sub);letter-spacing:0;margin-left:6px}
.ceas-date{font-size:22px;font-weight:300}
.ceas-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px}
.ceas-tl{flex:1 1 280px;min-width:0}
.ceas-face{width:min(52vw,210px);flex:none;margin:6px auto 0}
.ceas-face line{transition:none}
.ceas-addc{min-height:52px;color:var(--accent);font-size:17px;text-align:left;padding:0}
.ceas-lap.best{color:#6fd36f}.ceas-lap.worst{color:#ff7a6b}
.ceas-nx{display:flex;align-items:center;gap:12px;background:var(--panel);padding:12px 14px;font-size:16px}
.ceas-nx svg{width:26px;height:26px;color:var(--accent);flex:none}.ceas-nx b{font-weight:400;font-size:20px;display:block}.ceas-nx small{color:var(--sub);font-size:13px}
.ceas-more{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.ceas-more button{min-height:44px;padding:0 16px;background:var(--panel);font-size:16px}.ceas-more button:active{background:var(--accent);color:#fff}
.ceas-city{display:flex;justify-content:space-between;align-items:center;min-height:56px;border-bottom:1px solid var(--line)}
.ceas-cn{font-size:19px}
.ceas-cd{font-size:13px}
.ceas-ct{font-size:36px;font-weight:200;font-variant-numeric:tabular-nums}
.ceas-swt{display:flex;align-items:baseline;justify-content:center;font-size:min(88px,21vw);font-weight:200;line-height:1;white-space:nowrap;margin-top:20px;font-variant-numeric:tabular-nums}
.ceas-cs{font-size:min(34px,8vw);color:var(--sub);margin-left:6px}
.ceas-ctl{display:flex;justify-content:center;align-items:center;gap:22px;margin:14px 0}
.ceas-xl{width:96px;height:96px}
.ceas-xl svg{width:36px;height:36px}
.ceas-md{width:60px;height:60px}
.ceas-md svg{width:24px;height:24px}
.ceas-lap{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);font-size:18px;font-variant-numeric:tabular-nums}
.ceas-row{cursor:pointer;-webkit-touch-callout:none}
.ceas-row.ceas-off .ceas-ora,.ceas-row.ceas-off .t2{opacity:.45}
.ceas-ora{font-size:44px;font-weight:200;line-height:1.05}
.ceas-tgw{min-width:56px;min-height:44px;display:grid;place-items:center;flex:none}
.ceas-dwrap{position:relative;width:min(72vw,280px);aspect-ratio:1;margin:8px auto 0}
.ceas-dial{width:100%;height:100%;display:block}
.ceas-track{fill:none;stroke:var(--panel);stroke-width:10}
.ceas-prog{fill:none;stroke:var(--accent);stroke-width:10}
.ceas-dnum{position:absolute;inset:0;display:grid;place-items:center;font-size:56px;font-weight:200;font-variant-numeric:tabular-nums}
.ceas-presets{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.ceas-plate{min-height:56px;background:var(--panel);font-size:24px;font-weight:300;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1}
.ceas-plate span{font-size:12px;color:var(--sub)}
.ceas-plate:active{background:var(--accent);color:#fff}
.ceas-picker{display:flex;justify-content:center;align-items:center;gap:26px}
.ceas-col{display:flex;flex-direction:column;align-items:center;gap:6px}
.ceas-step{width:72px;height:48px;background:var(--bg);font-size:30px;font-weight:300;display:grid;place-items:center}
.ceas-step:active{background:var(--accent);color:#fff}
.ceas-pv{font-size:48px;font-weight:200;line-height:1;min-width:80px;text-align:center;font-variant-numeric:tabular-nums}
.ceas-ov{position:absolute;inset:0;z-index:65;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;animation:fade .15s}
.ceas-box{width:100%;max-height:100%;overflow-y:auto;background:var(--panel);padding:26px 20px calc(20px + var(--safe-b));display:grid;gap:16px;animation:drop .25s cubic-bezier(.2,.8,.2,1)}
.ceas-h{font-size:24px;font-weight:400}
.ceas-time{display:flex;justify-content:center;align-items:center;gap:6px}
.ceas-n{font-size:84px;font-weight:200;line-height:1;width:112px;text-align:center;font-variant-numeric:tabular-nums}
.ceas-colon{font-size:72px;font-weight:200;line-height:1;margin-top:-10px}
.ceas-days{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.ceas-day{height:48px;border:2px solid var(--line);font-size:18px;font-weight:400}
.ceas-day.on{background:var(--accent);border-color:var(--accent);color:#fff}
.ceas-acts{display:flex;gap:10px}
.ceas-acts .btn{flex:1}
.ceas-ring{position:fixed;inset:0;z-index:9999;background:var(--accent);color:#fff;display:flex;flex-direction:column;justify-content:space-between;padding:calc(40px + var(--safe-b)) 24px calc(28px + var(--safe-b));animation:fade .2s}
.ceas-ring-k{font-size:20px;font-weight:400}
.ceas-ring-t{font-size:min(104px,28vw);font-weight:200;line-height:1;margin-top:12px;font-variant-numeric:tabular-nums}
.ceas-ring-l{font-size:28px;font-weight:300;margin-top:12px;word-break:break-word}
.ceas-ring-btns{display:grid;gap:14px}
.ceas-big{min-height:80px;border:3px solid #fff;font-size:26px;font-weight:400;color:#fff}
.ceas-big.solid{background:#fff;color:var(--accent)}
.ceas-big:active{opacity:.7}
.tile .ceas-wb{width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s,background .2s}
.tile .ceas-wb:active{transform:scale(.9)}.tile .ceas-wb.on{background:#fff;color:var(--accent)}
.tile .ceas-wb svg{width:20px;height:20px}
.tile .ceas-wr{display:flex;align-items:center;gap:10px}
.tile .ceas-wr small{font-size:12px;opacity:.9;font-variant-numeric:tabular-nums;min-width:52px}
`;

  // stare globală (aplicația e unică; timerele trăiesc și când aplicația e ascunsă)
  const sw = { acc: 0, t0: 0, running: false, laps: [] };
  const tm = { total: 300000, remaining: 300000, running: false, endAt: 0 };
  const view = {};                 // elementele de pe ecran (se golesc la kill)
  const snoozes = [];              // { at, item }
  let visible = false, raf = 0, clockT = 0;

  // ---------- utilitare ----------
  const alarms = () => { if (!Array.isArray(prefs.ceasAlarme)) prefs.ceasAlarme = []; return prefs.ceasAlarme; };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmtSw = ms => ({ main: pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60), cs: '.' + pad(Math.floor(ms / 10) % 100) });
  const fmtStr = ms => { const f = fmtSw(ms); return f.main + f.cs; };
  const tmLeft = () => (tm.running ? Math.max(0, tm.endAt - Date.now()) : tm.remaining);
  const fmtTm = ms => { const s = Math.ceil(ms / 1000); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
  const swNow = () => (sw.running ? sw.acc + (performance.now() - sw.t0) : sw.acc);
  function zileText(z) {
    if (!z.length) return 'o singură dată';
    if (z.length === 7) return 'zilnic';
    if (z.length === 5 && [1, 2, 3, 4, 5].every(d => z.includes(d))) return 'în zilele lucrătoare';
    return ORDER.map((d, i) => (z.includes(d) ? LETTERS[i] : '')).filter(Boolean).join(' ');
  }
  function injectCss() {
    if (!document.getElementById('ceas-css')) document.head.append(h('style', { id: 'ceas-css' }, CSS));
  }
  // apăsare lungă (500 ms sau contextmenu)
  function hold(el, cb) {
    let t = 0, x = 0, y = 0, fired = false;
    el.addEventListener('pointerdown', e => {
      fired = false; x = e.clientX; y = e.clientY;
      clearTimeout(t);
      t = setTimeout(() => { t = 0; fired = true; cb(); }, 500);
    });
    el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) { clearTimeout(t); t = 0; } });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { clearTimeout(t); t = 0; });
    el.addEventListener('click', e => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }, true);
    el.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(t); t = 0; cb(); });
  }

  // ---------- sunet și ecranul de alarmă ----------
  let actx = null;
  function ctxAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  addEventListener('pointerdown', ctxAudio, { once: true });   // deblochează sunetul la prima atingere
  addEventListener('keydown', ctxAudio, { once: true });
  function beep(f = 880, d = 0.3) {
    const c = ctxAudio(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    const t = c.currentTime;
    o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + d + 0.05);
  }
  let ringing = null, ringOv = null, ringBeep = 0;
  const ringQ = [];
  let ringN = 0;
  function beepOnce() {
    ringN++;
    if (ringing && ringing.melodie) {   // melodie blândă, cu volum crescător
      const g = Math.min(1, 0.3 + ringN * 0.05);
      [659, 784, 988, 784].forEach((f, i) => setTimeout(() => beep(f, 0.22 * g + 0.08), i * 210));
      return;
    }
    beep(880, 0.3);
    setTimeout(() => beep(660, 0.3), 380);
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
  }
  function ringScreen(item) {
    return h('div', { class: 'ceas-ring' },
      h('div', {},
        h('div', { class: 'ceas-ring-k' }, item.titlu),
        h('div', { class: 'ceas-ring-t' }, hm(new Date())),
        h('div', { class: 'ceas-ring-l' }, item.label)),
      h('div', { class: 'ceas-ring-btns' },
        h('button', { class: 'ceas-big', onclick: () => { const s = item.snooze; stopRing(); s?.(); } }, item.titlu === 'Temporizator' ? 'încă 5 minute' : 'amână 5 min'),
        h('button', { class: 'ceas-big solid', onclick: () => stopRing() }, 'oprește')));
  }
  function nextRing() {
    ringing = ringQ.shift() || null;
    if (!ringing) return;
    if (typeof notify === 'function') notify(ringing.titlu, ringing.label);
    ringN = 0;
    ringOv = ringScreen(ringing);
    document.body.append(ringOv);
    beepOnce();
    ringBeep = setInterval(beepOnce, 900);
  }
  function ring(item) { ringQ.push(item); if (!ringing) nextRing(); }
  function stopRing() {
    clearInterval(ringBeep); ringBeep = 0;
    ringOv?.remove(); ringOv = null; ringing = null;
    nextRing();
  }

  // ---------- alarme ----------
  function checkAlarms(now) {
    let changed = false;
    for (const a of alarms()) {
      if (!a.activ || a.ora !== hm(now)) continue;
      if (a.zile.length && !a.zile.includes(now.getDay())) continue;
      if (!a.zile.length) { a.activ = false; changed = true; }   // o singură dată: se dezactivează
      const item = { titlu: 'Alarmă', label: a.eticheta || 'alarmă', melodie: a.sunet === 'melodie' };
      item.snooze = () => snoozes.push({ at: Date.now() + ALARM_MS, item });
      ring(item);
    }
    if (changed) savePrefs();
  }
  function nextAlarm(now, rel) {
    let best = null;
    for (const a of alarms()) {
      if (!a.activ) continue;
      const [hh, mm] = a.ora.split(':').map(Number);
      for (let k = 0; k <= 7; k++) {
        const c = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hh, mm);
        if (c <= now || (a.zile.length && !a.zile.includes(c.getDay()))) continue;
        if (!best || c < best.c) best = { c, ora: a.ora, eticheta: a.eticheta };
        break;
      }
    }
    if (!best) return null;
    const mins = Math.round((best.c - now) / 60000), r = mins >= 1440 ? `peste ${Math.floor(mins / 1440)} z ${Math.floor(mins % 1440 / 60)} h` : mins >= 60 ? `peste ${Math.floor(mins / 60)} h ${mins % 60} min` : `peste ${Math.max(1, mins)} min`;
    return { zi: ZILE[best.c.getDay()], ora: best.ora, eticheta: best.eticheta, rel: r, mins };
  }

  // ---------- cronometru ----------
  function swStart() { if (sw.running) return; sw.running = true; sw.t0 = performance.now(); swRefresh(); loop(); }
  function swPause() { sw.acc = swNow(); sw.running = false; swRefresh(); }
  function swLap() {
    if (!sw.running) return;
    const t = swNow(), prev = sw.laps[0]?.t || 0;
    sw.laps.unshift({ n: sw.laps.length + 1, t, split: t - prev });
    lapsPaint();
  }
  function swReset() { sw.running = false; sw.acc = 0; sw.laps = []; swRefresh(); lapsPaint(); }
  function swPaint() {
    const s = view.sw; if (!s) return;
    const f = fmtSw(swNow());
    s.main.textContent = f.main; s.cs.textContent = f.cs;
  }
  function swUi() {
    const s = view.sw; if (!s) return;
    s.btn.innerHTML = ic(sw.running ? 'pause' : 'play', '');
    s.btn.setAttribute('aria-label', sw.running ? 'pauză' : 'start');
    s.lap.style.opacity = sw.running ? '1' : '.35';
  }
  function swRefresh() { swPaint(); swUi(); }
  function lapsPaint() {
    const s = view.sw; if (!s) return;
    const sp = sw.laps.map(l => l.split), mn = Math.min(...sp), mx = Math.max(...sp);
    s.laps.replaceChildren(...sw.laps.map(l => h('div', { class: 'ceas-lap' + (sw.laps.length > 2 ? (l.split === mn ? ' best' : l.split === mx ? ' worst' : '') : '') },
      h('span', {}, 'tur ' + l.n), h('span', { class: 'sub' }, fmtStr(l.split)), h('span', {}, fmtStr(l.t)))));
  }

  // ---------- temporizator (bazat pe Date.now, rulează și cu aplicația ascunsă) ----------
  const tmSave = () => { prefs.ceasTm = tm.running ? { endAt: tm.endAt, total: tm.total } : null; savePrefs(); };
  function tmAdd(ms) {
    if (tm.running) { tm.endAt += ms; tm.total += ms; tmSave(); tmRefresh(); } else { tm.total += ms; tm.remaining += ms; tmRefresh(); }
  }
  function tmStart() {
    if (tm.running) return;
    if (tm.remaining <= 0) tm.remaining = tm.total;
    if (tm.remaining <= 0) { toast('alege mai întâi o durată'); return; }
    tm.running = true; tm.endAt = Date.now() + tm.remaining;
    tmSave(); tmRefresh(); loop();
  }
  function tmPause() { tm.remaining = tmLeft(); tm.running = false; tmSave(); tmRefresh(); }
  function tmReset() { tm.running = false; tm.remaining = tm.total; tmSave(); tmRefresh(); }
  function tmSet(ms) { if (tm.running) return; tm.total = ms; tm.remaining = ms; tmRefresh(); }
  function tmAdj(which, d) {
    if (tm.running) return;
    let m = Math.floor(tm.total / 60000), s = Math.floor(tm.total / 1000) % 60;
    if (which === 'm') m = Math.min(99, Math.max(0, m + d)); else s = (s + d + 60) % 60;
    tmSet(m * 60000 + s * 1000);
  }
  function tmDone() {
    tm.running = false; tm.remaining = 0; tmSave(); tmRefresh();
    ring({ titlu: 'Temporizator', label: 'temporizatorul s-a terminat', snooze: () => { tm.total = ALARM_MS; tm.remaining = ALARM_MS; tmStart(); } });
  }
  // pentru asistent / voce: pornește temporizatorul fără să deschidă aplicația
  window.MZCeasTimer = {
    startLiber(ms) {
      if (tm.running || (tm.remaining > 0 && tm.remaining !== tm.total) || prefs.ceasTm?.endAt > Date.now()) return false;
      tmSet(ms); tmStart(); return true;
    },
    start(ms) { if (tm.running) tmReset(); tmSet(ms); tmStart(); }, stop() { tmReset(); }, left: () => (tm.running ? tmLeft() : 0) };
  function tmPaint() {
    const t = view.tm; if (!t) return;
    const left = tmLeft();
    t.num.textContent = fmtTm(left);
    t.prog.setAttribute('stroke-dashoffset', String(tm.total > 0 ? RING_C * (1 - Math.min(1, left / tm.total)) : RING_C));
  }
  function tmUi() {
    const t = view.tm; if (!t) return;
    t.btn.innerHTML = ic(tm.running ? 'pause' : 'play', '');
    t.btn.setAttribute('aria-label', tm.running ? 'pauză' : 'start');
    t.edit.forEach(e => (e.style.display = tm.running ? 'none' : ''));
    t.pm.textContent = pad(Math.floor(tm.total / 60000));
    t.ps.textContent = pad(Math.floor(tm.total / 1000) % 60);
  }
  function tmRefresh() { tmPaint(); tmUi(); }

  // o singură buclă rAF, doar cât aplicația e vizibilă
  function loop() { if (!raf && visible && (tm.running || sw.running)) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (!visible) return;
    if (sw.running) swPaint();
    if (tm.running) { if (tmLeft() <= 0) tmDone(); else tmPaint(); }
    loop();
  }

  // ---------- ceas ----------
  function paintClock() {
    const c = view.clock; if (!c) return;
    const d = new Date();
    c.hm.textContent = hm(d);
    c.s.textContent = ':' + pad(d.getSeconds());
    c.date.textContent = `${ZILE[d.getDay()]}, ${d.getDate()} ${LUNI[d.getMonth()]} ${d.getFullYear()}`;
    if (c.hh) {
      const sec = d.getSeconds(), mi = d.getMinutes() + sec / 60, ho = (d.getHours() % 12) + mi / 60;
      c.hh.setAttribute('transform', `rotate(${ho * 30} 100 100)`);
      c.mh.setAttribute('transform', `rotate(${mi * 6} 100 100)`);
      c.sh.setAttribute('transform', `rotate(${sec * 6} 100 100)`);
    }
    const here = d.toLocaleDateString('en-CA');
    const list = cities();
    if (c.cities.length !== list.length) return paintCities();
    c.cities.forEach((r, i) => {
      r.t.textContent = cityTime(list[i], d);
      let there = here; try { there = d.toLocaleDateString('en-CA', { timeZone: list[i].tz }); } catch { /* fus necunoscut */ }
      const off = tzOff(list[i].tz, d), oh = off / 60;
      r.d.textContent = (there < here ? 'ieri' : there > here ? 'mâine' : 'azi') + (off ? ` · ${oh > 0 ? '+' : '−'}${Math.abs(oh) % 1 ? Math.abs(oh).toFixed(1) : Math.abs(oh)} h` : ' · ora ta');
    });
  }
  function paintCities() {
    const c = view.clock; if (!c) return;
    c.cities = cities().map((x, i) => ({ n: h('div', { class: 'ceas-cn' }, x.n), d: h('div', { class: 'sub ceas-cd' }), t: h('div', { class: 'ceas-ct' }), x }));
    c.box.replaceChildren(...c.cities.map(r => {
      const row = h('div', { class: 'ceas-city' }, h('div', {}, r.n, r.d), r.t);
      hold(row, () => sheet(r.x.n, [{ label: 'elimină orașul', danger: true, run: () => { prefs.ceasOrase = cities().filter(y => y.tz !== r.x.tz || y.n !== r.x.n); savePrefs(); paintCities(); paintClock(); } }]));
      return row;
    }), h('button', { class: 'ceas-addc', onclick: addCity }, '+ adaugă un oraș'));
    anim.stagger(c.box);
    paintClock();
  }
  function addCity() {
    const have = new Set(cities().map(x => x.tz));
    sheet('adaugă un oraș', ALLC.filter(x => !have.has(x.tz)).map(x => ({ label: x.n, run: () => { prefs.ceasOrase = [...cities(), x]; savePrefs(); paintCities(); } })));
  }

  // ---------- lista de alarme ----------
  function alarmsPaint() {
    const page = view.alist; if (!page) return;
    const list = alarms().slice().sort((a, b) => a.ora.localeCompare(b.ora));
    const nx = nextAlarm(new Date(), true);
    const head = nx ? h('div', { class: 'ceas-nx' }, h('span', { html: ic('clock', '') }), h('div', {}, h('b', {}, 'sună ' + nx.rel), h('small', {}, `${nx.zi} la ${nx.ora}${nx.eticheta ? ' · ' + nx.eticheta : ''}`))) : null;
    page.replaceChildren(...(list.length
      ? [head, ...list.map(alarmRow)].filter(Boolean)
      : [emptyState({ icon: 'clock', title: 'nicio alarmă', text: 'Apasă „adaugă” ca să creezi una: sună chiar și cu aplicația în fundal, cât timp fereastra rămâne deschisă.', action: { label: 'alarmă nouă', run: () => openEditor(null) } })]));
    anim.stagger(page);
  }
  function alarmRow(a) {
    const tgl = h('span', { class: 'toggle' + (a.activ ? ' on' : '') }, h('i'));
    const tg = h('button', {
      class: 'ceas-tgw', 'aria-label': 'activă', 'aria-pressed': String(!!a.activ),
      onpointerdown: e => e.stopPropagation(),
      onclick: e => {
        e.stopPropagation();
        a.activ = !a.activ; savePrefs();
        tgl.classList.toggle('on', a.activ);
        tg.setAttribute('aria-pressed', String(a.activ));
        row.classList.toggle('ceas-off', !a.activ);
      },
    }, tgl);
    const row = h('div', { class: 'item ceas-row' + (a.activ ? '' : ' ceas-off'), onclick: () => openEditor(a) },
      h('div', { class: 'tx' },
        h('div', { class: 'ceas-ora' }, a.ora),
        h('div', { class: 't2' }, [zileText(a.zile), a.eticheta].filter(Boolean).join(' · '))),
      tg);
    hold(row, () => sheet(a.eticheta || a.ora, [
      { label: 'editează', run: () => openEditor(a) },
      {
        label: 'șterge', danger: true, run: async () => {
          if (await confirmBox('șterge alarma?', `${a.ora} · ${zileText(a.zile)}`, 'șterge')) {
            prefs.ceasAlarme = alarms().filter(x => x.id !== a.id);
            savePrefs(); alarmsPaint();
          }
        },
      },
    ]));
    return row;
  }
  function openEditor(a) {
    const isNew = !a;
    const zile = a ? [...a.zile] : [];
    let hh = a ? +a.ora.slice(0, 2) : 7, mm = a ? +a.ora.slice(3, 5) : 0;
    const hN = h('div', { class: 'ceas-n' }), mN = h('div', { class: 'ceas-n' });
    const info = h('div', { class: 'sub' });
    const inp = h('input', { class: 'field', maxlength: '30', placeholder: 'etichetă (opțional)', value: a ? a.eticheta || '' : '' });
    let sunet = a?.sunet === 'melodie' ? 'melodie' : 'bip';
    const sn = h('div', { class: 'ceas-more' }, ['bip', 'melodie'].map(k => h('button', { class: 'ceas-sn', style: { background: k === sunet ? 'var(--accent)' : '', color: k === sunet ? '#fff' : '' }, onclick: e => {
      sunet = k; [...sn.children].forEach(b => { const on = b.textContent === k; b.style.background = on ? 'var(--accent)' : ''; b.style.color = on ? '#fff' : ''; });
      if (k === 'melodie') [659, 784, 988].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 200)); else beep(880, 0.25);
    } }, 'sunet: ' + k)));
    const paint = () => {
      hN.textContent = pad(hh); mN.textContent = pad(mm);
      days.forEach((b, i) => b.classList.toggle('on', zile.includes(ORDER[i])));
      info.textContent = zileText(zile);
    };
    const step = (w, d) => { if (w === 'h') hh = (hh + d + 24) % 24; else mm = (mm + d + 60) % 60; paint(); };
    const stepCol = (fn, valEl, unit) => h('div', { class: 'ceas-col' },
      h('button', { class: 'ceas-step', 'aria-label': 'mai mult', onclick: () => fn(1) }, '+'),
      valEl, h('span', { class: 'sub' }, unit),
      h('button', { class: 'ceas-step', 'aria-label': 'mai puțin', onclick: () => fn(-1) }, '−'));
    const days = ORDER.map((v, i) => h('button', {
      class: 'ceas-day', 'aria-label': DAYS[i],
      onclick: () => {
        const k = zile.indexOf(v);
        if (k >= 0) zile.splice(k, 1); else zile.push(v);
        zile.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
        paint();
      },
    }, LETTERS[i]));
    const close = () => { ov.remove(); popStack(ov); };
    const save = () => {
      const rec = { id: isNew ? newId() : a.id, ora: pad(hh) + ':' + pad(mm), zile: [...zile], eticheta: inp.value.trim(), activ: true, sunet };
      const list = alarms();
      const i = list.findIndex(x => x.id === rec.id);
      if (i >= 0) list[i] = rec; else list.push(rec);
      savePrefs(); alarmsPaint(); close();
    };
    const ov = h('div', { class: 'ceas-ov', onclick: e => { if (e.target === ov) close(); } },
      h('div', { class: 'ceas-box' },
        h('h3', { class: 'ceas-h' }, isNew ? 'alarmă nouă' : 'editează alarma'),
        h('div', { class: 'ceas-time' },
          stepCol(d => step('h', d), hN, 'oră'),
          h('div', { class: 'ceas-colon' }, ':'),
          stepCol(d => step('m', d), mN, 'minut')),
        h('div', { class: 'ceas-days' }, days),
        info, inp, sn,
        h('div', { class: 'ceas-acts' },
          h('button', { class: 'btn acc', onclick: save }, 'salvează'),
          h('button', { class: 'btn', onclick: close }, 'anulează'))));
    paint();
    pushStack(ov, () => ov.remove());
    document.getElementById('device').append(ov);
  }

  try {   // reia temporizatorul după reîncărcare
    const sv = prefs.ceasTm;
    if (sv && sv.endAt) {
      tm.total = sv.total || tm.total;
      if (sv.endAt > Date.now()) { tm.running = true; tm.endAt = sv.endAt; tm.remaining = sv.endAt - Date.now(); }
      else if (Date.now() - sv.endAt < 120000) { tm.remaining = 0; setTimeout(() => tmDone(), 1500); }
      else prefs.ceasTm = null;
    }
  } catch { /* fără stare salvată */ }

  // ---------- verificări globale (pornite la încărcarea fișierului) ----------
  let lastKey = '';
  setInterval(() => {
    const now = new Date();
    const key = now.toDateString() + ' ' + hm(now);
    if (key !== lastKey) { lastKey = key; checkAlarms(now); }   // o singură dată pe minut
    const t = Date.now();
    for (let i = snoozes.length - 1; i >= 0; i--) {
      if (snoozes[i].at <= t) { ring(snoozes[i].item); snoozes.splice(i, 1); }
    }
    if (tm.running && tmLeft() <= 0) tmDone();
  }, 1000);

  // ---------- aplicația ----------
  function paintAll() { paintClock(); alarmsPaint(); lapsPaint(); swRefresh(); tmRefresh(); }

  register({
    id: 'ceas', name: 'Ceas', icon: 'clock',
    build(el) {
      injectCss();

      // pagina Ceas
      const hmEl = h('span'), sEl = h('span', { class: 'ceas-sec' }), dateEl = h('div', { class: 'ceas-date' });
      const face = document.createElement('template');
      let tk = '';
      for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 91 : 85; tk += `<line x1="${(100 + r1 * Math.sin(a)).toFixed(1)}" y1="${(100 - r1 * Math.cos(a)).toFixed(1)}" x2="${(100 + 95 * Math.sin(a)).toFixed(1)}" y2="${(100 - 95 * Math.cos(a)).toFixed(1)}" stroke="${i % 5 ? '#555' : '#ddd'}" stroke-width="${i % 5 ? 1 : 2.4}"/>`; }
      face.innerHTML = `<svg class="ceas-face" viewBox="0 0 200 200">${tk}<line class="hh" x1="100" y1="100" x2="100" y2="58" stroke="#fff" stroke-width="5" stroke-linecap="round"/><line class="mh" x1="100" y1="100" x2="100" y2="34" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><line class="sh" x1="100" y1="112" x2="100" y2="24" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/><circle cx="100" cy="100" r="5" fill="var(--accent)"/></svg>`;
      const faceEl = face.content.firstChild;
      const cbox = h('div', { class: 'ceas-cities' });
      view.clock = { hm: hmEl, s: sEl, date: dateEl, cities: [], box: cbox, hh: faceEl.querySelector('.hh'), mh: faceEl.querySelector('.mh'), sh: faceEl.querySelector('.sh') };
      const pClock = h('div', { class: 'ceas-page ceas-pc' },
        h('div', { class: 'ceas-top' }, h('div', { class: 'ceas-tl' }, h('div', { class: 'ceas-clk' }, hmEl, sEl), dateEl), faceEl),
        cbox);
      paintCities();

      // pagina Alarme
      const pAlarm = h('div', { class: 'ceas-page' });
      view.alist = pAlarm;

      // pagina Cronometru
      const swMain = h('span'), swCs = h('span', { class: 'ceas-cs' });
      const swBtn = h('button', { class: 'round ceas-xl', onclick: () => (sw.running ? swPause() : swStart()) });
      const swLapB = h('button', { class: 'round ceas-md', 'aria-label': 'tur', html: ic('flag', ''), onclick: () => swLap() });
      const swResetB = h('button', { class: 'round ceas-md', 'aria-label': 'resetare', html: ic('refresh', ''), onclick: () => swReset() });
      const laps = h('div', { class: 'ceas-laps' });
      view.sw = { main: swMain, cs: swCs, btn: swBtn, lap: swLapB, laps };
      const pSw = h('div', { class: 'ceas-page' },
        h('div', { class: 'ceas-swt' }, swMain, swCs),
        h('div', { class: 'ceas-ctl' }, swResetB, swBtn, swLapB),
        laps);

      // pagina Temporizator
      const tNum = h('div', { class: 'ceas-dnum' });
      const dial = document.createElement('template');
      dial.innerHTML = `<svg class="ceas-dial" viewBox="0 0 240 240"><circle cx="120" cy="120" r="108" class="ceas-track"/><circle class="ceas-prog" cx="120" cy="120" r="108" transform="rotate(-90 120 120)" stroke-dasharray="${RING_C}" stroke-dashoffset="0"/></svg>`;
      const dialEl = dial.content.firstChild;
      const pm = h('div', { class: 'ceas-pv' }), ps = h('div', { class: 'ceas-pv' });
      const pickCol = (which, valEl, unit) => h('div', { class: 'ceas-col' },
        h('button', { class: 'ceas-step', 'aria-label': 'mai mult', onclick: () => tmAdj(which, 1) }, '+'),
        valEl, h('span', { class: 'sub' }, unit),
        h('button', { class: 'ceas-step', 'aria-label': 'mai puțin', onclick: () => tmAdj(which, -1) }, '−'));
      const picker = h('div', { class: 'ceas-picker' }, pickCol('m', pm, 'minute'), h('div', { class: 'ceas-pv' }, ':'), pickCol('s', ps, 'secunde'));
      const presets = h('div', { class: 'ceas-presets' }, [1, 3, 5, 10, 15, 30].map(m =>
        h('button', { class: 'ceas-plate', onclick: () => tmSet(m * 60000) }, String(m), h('span', {}, 'min'))));
      const tStart = h('button', { class: 'round ceas-xl', onclick: () => (tm.running ? tmPause() : tmStart()) });
      const tReset = h('button', { class: 'round ceas-md', 'aria-label': 'resetare', html: ic('refresh', ''), onclick: () => tmReset() });
      view.tm = { num: tNum, prog: dialEl.querySelector('.ceas-prog'), btn: tStart, pm, ps, edit: [presets, picker] };
      const pTm = h('div', { class: 'ceas-page' },
        h('div', { class: 'ceas-dwrap' }, dialEl, tNum),
        h('div', { class: 'ceas-ctl' }, tReset, tStart),
        h('div', { class: 'ceas-more' }, [['+1 min', 60000], ['+5 min', 300000]].map(([t, v]) => h('button', { onclick: () => tmAdd(v) }, t))),
        presets, picker);

      // bara de jos: „adaugă” doar pe pagina Alarme
      const bar = h('div', {});
      const barFor = kind => {
        bar.replaceChildren();
        if (kind === 'alarme') bar.append(appbar([{ icon: 'plus', label: 'adaugă', run: () => openEditor(null) }]));
      };

      el.append(pivot('CEAS', [
        { title: 'ceas', el: pClock, onShow: () => barFor('') },
        { title: 'alarme', el: pAlarm, onShow: () => barFor('alarme') },
        { title: 'cronometru', el: pSw, onShow: () => barFor('') },
        { title: 'temporizator', el: pTm, onShow: () => barFor('') },
      ]), bar);

      if (!clockT) clockT = setInterval(paintClock, 1000);
      paintAll();
    },

    show(el, st, arg) {
      visible = true;
      paintAll();
      const i = ['ceas', 'alarme', 'cronometru', 'temporizator'].indexOf(arg);
      const box = el.querySelector('.pv-pages');
      if (i > 0 && box) box.scrollTo({ left: i * box.clientWidth });
      loop();
    },

    hide() {
      visible = false;
      cancelAnimationFrame(raf); raf = 0;
    },

    kill() {
      visible = false;
      cancelAnimationFrame(raf); raf = 0;
      clearInterval(clockT); clockT = 0;
      for (const k of Object.keys(view)) delete view[k];
    },

    live(L) {
      injectCss();
      const w = L.size === 'w', sm = L.size === 's';
      L.hasBack = false;
      L.tile.querySelector('.lbl').textContent = '';
      if (sm) {
        L.front.innerHTML = ''; L.front.style.cssText = '';
        L.front.append(h('div', { style: { fontSize: '17px', fontWeight: 300 } }, hm(new Date())));
        L.hourEl = L.front.firstChild; L.secEl = null; L.upd = null;
      } else {
        L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:10px 12px 8px 14px;text-align:left';
        const hourEl = h('div', { style: { fontSize: (w ? 54 : 44) + 'px', fontWeight: 200, lineHeight: 1 } }, hm(new Date()));
        const secEl = h('span', { style: { fontSize: w ? '24px' : '18px', opacity: .75, marginLeft: '4px' } }, '');
        hourEl.append(secEl);
        const dateEl = h('div', { style: { fontSize: '15px', marginTop: '4px' } }, `${ZILE[new Date().getDay()]}, ${new Date().getDate()} ${LUNI[new Date().getMonth()]}`);
        const nx = nextAlarm(new Date(), true);
        const info = h('div', { class: 'small', style: { marginTop: '6px' } }, nx ? `alarmă ${nx.rel}` : '');
        const left = h('div', { style: { flex: 1, minWidth: 0 } }, hourEl, dateEl, w ? info : null);
        const swS = h('small', {}, ''), tmS = h('small', {}, '');
        const swB = h('button', { class: 'ceas-wb', 'aria-label': 'cronometru', onclick: e => { e.stopPropagation(); vibrate(10); sw.running ? swPause() : swStart(); upd(); } });
        const swR = h('button', { class: 'ceas-wb', 'aria-label': 'resetare cronometru', style: { width: '34px', height: '34px' }, html: ic('refresh', ''), onclick: e => { e.stopPropagation(); swReset(); upd(); } });
        const tmB = h('button', { class: 'ceas-wb', 'aria-label': 'temporizator 5 minute', onclick: e => {
          e.stopPropagation(); vibrate(10);
          if (tm.running) tmPause(); else { if (tm.remaining <= 0 || tm.remaining === tm.total && tm.total < 1000) tmSet(300000); tmStart(); }
          upd();
        } });
        const tmM = h('button', { class: 'ceas-wb', 'aria-label': 'adaugă un minut', style: { width: '34px', height: '34px', fontSize: '12px' }, onclick: e => { e.stopPropagation(); if (!tm.running && tm.remaining <= 0) tmSet(60000); else tmAdd(60000); upd(); } }, '+1');
        const col = (a, b, s) => h('div', { class: 'ceas-wr' }, a, b, s);
        const right = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', justifyContent: 'center' } },
          w ? col(swS, swR, swB) : null, col(tmS, tmM, tmB));
        if (!w) { right.style.alignItems = 'flex-start'; right.style.marginTop = 'auto'; swB.style.display = 'none'; }
        L.front.innerHTML = '';
        L.front.append(h('div', { style: { display: 'flex', flex: 1, gap: '8px', alignItems: w ? 'center' : 'stretch', flexDirection: w ? 'row' : 'column' } }, left, right));
        const upd = () => {
          swB.innerHTML = ic(sw.running ? 'pause' : 'play', ''); swB.classList.toggle('on', sw.running);
          swS.textContent = sw.running || sw.acc ? fmtSw(swNow()).main : 'cron.';
          swR.style.visibility = sw.acc || sw.running ? '' : 'hidden';
          tmB.innerHTML = ic(tm.running ? 'pause' : 'play', ''); tmB.classList.toggle('on', tm.running);
          tmS.textContent = tm.running || tm.remaining !== tm.total ? fmtTm(tmLeft()) : 'timer';
          if (!w) tmS.style.display = '';
        };
        L.upd = upd; upd();
        L.hourEl = hourEl; L.secEl = secEl;
      }
      if (!L.tickT) L.tickT = setInterval(() => {
        if (!L.tile.isConnected) { clearInterval(L.tickT); L.tickT = 0; return; }
        if (document.hidden || (typeof current !== 'undefined' && current)) return;
        const d = new Date();
        if (L.secEl) { L.hourEl.firstChild.textContent = hm(d); L.secEl.textContent = w ? ':' + pad(d.getSeconds()) : ''; }
        else if (L.hourEl) L.hourEl.textContent = hm(d);
        L.upd?.();
      }, 1000);
    },
  });
})();
