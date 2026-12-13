// Antrenament (cronometru pe intervale + jurnal) și Respirație (exerciții de respirație ghidate).
// Date: /.mozaic/antrenament.json și /.mozaic/respiratie.json, cu cache în localStorage.
(() => {
  Object.assign(P, {
    an_dumb: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    an_lung: '<path d="M12 3v8M12 11c-1.5 1-3 1.5-4 1.5M12 11c1.5 1 3 1.5 4 1.5"/><path d="M8.5 7C6 7 4 11 4 16c0 2.5 1 4 3 4 2.5 0 3-1.5 3-4V9c0-1-.5-2-1.5-2zM15.5 7C18 7 20 11 20 16c0 2.5-1 4-3 4-2.5 0-3-1.5-3-4V9c0-1 .5-2 1.5-2z"/>',
    an_stop: '<rect x="6" y="6" width="12" height="12"/>',
    an_dup: '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',
    an_down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    an_more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    an_chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    an_flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
  });

  // ---------- utilitare comune ----------
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dayOf = ts => iso(new Date(ts));
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const durTxt = s => { s = Math.round(s); if (s < 60) return s + ' s'; const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const ZI = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S'];
  const dShort = ts => { const d = new Date(ts); return d.getDate() + ' ' + MON[d.getMonth()]; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = o => JSON.parse(JSON.stringify(o));
  const weekStart = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  // seria: zile consecutive cu activitate, terminând azi (sau ieri, dacă azi încă nu)
  function streak(log) {
    const days = new Set(log.map(e => e.day));
    const d = new Date(); d.setHours(12, 0, 0, 0);
    if (!days.has(iso(d))) d.setDate(d.getDate() - 1);
    let n = 0; while (days.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const sumSec = (log, from, to = Infinity) => log.reduce((a, e) => a + (e.ts >= from && e.ts < to ? e.sec : 0), 0);
  const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  // minute pe ultimele n zile (de la cea mai veche la azi)
  function lastDays(log, n) {
    const out = [], t0 = todayStart();
    for (let i = n - 1; i >= 0; i--) { const a = new Date(t0); a.setDate(a.getDate() - i); const b = new Date(a); b.setDate(b.getDate() + 1); out.push({ d: a, sec: sumSec(log, a.getTime(), b.getTime()) }); }
    return out;
  }
  function miniBars(vals, w, hgt, color) {
    const mx = Math.max(1, ...vals), bw = w / vals.length;
    return `<svg viewBox="0 0 ${w} ${hgt}" width="100%" height="${hgt}" preserveAspectRatio="none">` + vals.map((v, i) => {
      const bh = v ? Math.max(3, v / mx * (hgt - 2)) : 1.5;
      return `<rect x="${(i * bw + bw * .15).toFixed(1)}" y="${(hgt - bh).toFixed(1)}" width="${(bw * .7).toFixed(1)}" height="${bh.toFixed(1)}" fill="${color}" opacity="${v ? 1 : .35}"/>`;
    }).join('') + '</svg>';
  }

  // stocare: fișier pe server + cache local (pornire instantanee)
  function store(id, def) {
    const PATH = '/.mozaic/' + id + '.json', LK = 'mz-cache-' + id;
    const S = { data: null, loaded: 0, loading: null, subs: [] };
    try { const c = JSON.parse(localStorage.getItem(LK) || 'null'); if (c && typeof c === 'object') S.data = Object.assign(def(), c); } catch { /* cache stricat */ }
    S.get = () => S.data || (S.data = def());
    S.load = force => {
      if (!force && S.loaded && Date.now() - S.loaded < 30000) return Promise.resolve(S.get());
      if (S.loading) return S.loading;
      S.loading = (async () => {
        try {
          const r = await fetch(fileUrl(PATH) + '&_=' + Date.now(), { cache: 'no-store' });
          if (r.ok) {
            const j = await r.json();
            if (j && typeof j === 'object' && (!S.data || !S.data._t || (j._t || 0) >= S.data._t)) { S.data = Object.assign(def(), j); cache(); S.subs.forEach(f => f()); }
            else if (S.data && S.data._t > (j?._t || 0)) S.save();
          } else if (r.status === 404 && S.data && S.data._t) S.save();
        } catch { /* fără rețea: rămâne cache-ul */ }
        S.loaded = Date.now(); S.loading = null; return S.get();
      })();
      return S.loading;
    };
    const cache = () => { try { localStorage.setItem(LK, JSON.stringify(S.data)); } catch { /* plin */ } };
    let t = 0, busy = false;
    async function flush() {
      if (busy) { t = setTimeout(flush, 600); return; }
      busy = true; t = 0;
      try {
        await api('/mkdir', { json: { path: '/.mozaic' } }).catch(() => {});
        await api('/file?path=' + encodeURIComponent(PATH), { method: 'PUT', body: JSON.stringify(S.data) });
      } catch { toast('Nu s-a putut salva jurnalul'); }
      busy = false;
    }
    S.save = () => { S.get()._t = Date.now(); cache(); S.subs.forEach(f => f()); clearTimeout(t); t = setTimeout(flush, 500); };
    S.flush = () => { if (t) { clearTimeout(t); flush(); } };
    addEventListener('pagehide', S.flush);
    return S;
  }

  // ---------- sunet, voce, vibrație, ecran aprins ----------
  let AC = null;
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch { AC = null; } return AC; };
  function tone(f, d = .12, v = .22, type = 'sine', at = 0) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .03);
  }
  function say(txt) {
    try {
      const s = window.speechSynthesis; if (!s) return;
      s.cancel();
      const u = new SpeechSynthesisUtterance(txt); u.lang = 'ro-RO'; u.rate = 1.05;
      const v = s.getVoices().find(x => /^ro/i.test(x.lang)); if (v) u.voice = v;
      s.speak(u);
    } catch { /* fără voce */ }
  }
  const WL = { s: null, want: false, ticks: new Set() };
  async function wakeOn() {
    WL.want = true;
    try { if (!WL.s && navigator.wakeLock && document.visibilityState === 'visible') { WL.s = await navigator.wakeLock.request('screen'); WL.s.addEventListener('release', () => { WL.s = null; }); } } catch { /* refuzat */ }
  }
  function wakeOff() { WL.want = false; try { WL.s?.release(); } catch { /* deja eliberat */ } WL.s = null; }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (WL.want) wakeOn();
    WL.ticks.forEach(f => f());   // recuperează imediat timpul petrecut în fundal
  });

  // ---------- CSS ----------
  document.head.append(h('style', {}, `
.an-wrap { padding: 2px 16px 80px; box-sizing: border-box; }
.an-h { font-size: 12px; opacity: .6; margin: 10px 0 4px; text-transform: lowercase; letter-spacing: .03em; }
.an-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 2px 16px; }
.an-it { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 3px 0; color: inherit; text-align: left; width: 100%; min-width: 0; }
.an-it .sq { width: 44px; height: 44px; flex: none; display: grid; place-items: center; color: #fff; background: var(--accent); }
.an-it .sq svg { width: 22px; height: 22px; }
.an-it .tx { flex: 1; min-width: 0; }
.an-it .t1 { font-size: 16px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.an-it .t2 { font-size: 12px; opacity: .62; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.an-it .mo { width: 44px; height: 44px; flex: none; display: grid; place-items: center; color: inherit; }
.an-it .mo svg { width: 20px; height: 20px; }
.an-it:active { opacity: .65; }
.an-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: 4px 0 8px; }
.an-card { background: var(--panel); padding: 8px 10px; border-left: 3px solid var(--accent); min-width: 0; }
.an-card .v { font-size: 26px; font-weight: 200; line-height: 1.1; white-space: nowrap; }
.an-card .v small { font-size: 12px; opacity: .7; margin-left: 3px; }
.an-card .l { font-size: 11px; opacity: .65; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.an-chart { background: var(--panel); padding: 8px 8px 2px; }
.an-chart svg { display: block; width: 100%; height: auto; }
.an-chart text { fill: var(--sub); font-size: 9px; }
.an-chart rect.b { fill: var(--accent); transform-origin: 50% 100%; transform-box: fill-box; animation: an-grow .5s cubic-bezier(.2,.8,.2,1) both; }
@keyframes an-grow { from { transform: scaleY(0); } }
.an-log { display: grid; gap: 0; }
.an-log div { display: flex; gap: 8px; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 13.5px; }
.an-log div span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.an-log div span:last-child { white-space: nowrap; opacity: .7; }
.an-log i { font-style: normal; color: var(--sub); font-size: 11.5px; }
.an-empty { font-size: 13px; color: var(--sub); padding: 8px 0; }
/* ecranul de lucru */
.an-run { position: absolute; inset: 0; z-index: 20; background: var(--bg); color: var(--fg); display: flex; flex-direction: column; padding: 44px 18px 22px; box-sizing: border-box; gap: 6px; overflow: hidden; }
.an-run .top { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; gap: 8px; }
.an-run .kind { color: var(--accent); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
.an-run.rest .kind, .an-run.prep .kind { color: var(--sub); }
.an-run .nm { font-size: 38px; font-weight: 300; line-height: 1.1; min-height: 76px; display: flex; align-items: center; overflow: hidden; word-break: break-word; }
.an-run .ringw { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; }
.an-run .ringw svg { width: min(88vw, 48vh, 400px); height: auto; transform: rotate(-90deg); }
.an-run .ringw circle { fill: none; stroke-width: 9; }
.an-run .ringw .bg { stroke: var(--line); }
.an-run .ringw .fg { stroke: var(--accent); stroke-linecap: butt; }
.an-run.rest .ringw .fg, .an-run.prep .ringw .fg { stroke: var(--sub); }
.an-run .tm { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; }
.an-run .tm b { font-size: 100px; font-weight: 200; line-height: 1; font-variant-numeric: tabular-nums; }
.an-run .tm span { font-size: 13px; color: var(--sub); margin-top: 4px; }
.an-run .nx { font-size: 14px; color: var(--sub); display: grid; gap: 1px; min-height: 78px; align-content: end; }
.an-run .nx div { display: flex; justify-content: space-between; gap: 8px; white-space: nowrap; }
.an-run .nx div span:first-child { overflow: hidden; text-overflow: ellipsis; }
.an-run .nx div:first-child { color: var(--fg); font-size: 16px; }
.an-run .nx .h { font-size: 11px; text-transform: lowercase; opacity: .8; }
.an-run .sum .an-chart { margin-top: 6px; color: var(--accent); }
.an-run .pb { height: 3px; background: var(--line); }
.an-run .pb i { display: block; height: 100%; background: var(--accent); transform-origin: left; transform: scaleX(0); transition: transform .4s linear; }
.an-run .ctl { display: flex; justify-content: space-around; align-items: center; padding-top: 8px; }
.an-run .ctl button { width: 64px; height: 64px; border: 2px solid var(--fg); border-radius: 50%; display: grid; place-items: center; color: var(--fg); transition: transform .1s; }
.an-run .ctl button.main { width: 84px; height: 84px; background: var(--accent); border-color: var(--accent); color: #fff; }
.an-run .ctl button:active { transform: scale(.92); }
.an-run .ctl svg { width: 26px; height: 26px; }
.an-run .ctl .lbl { font-size: 11px; }
.an-run.paused .tm b { opacity: .45; }
.an-run .sum { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
.an-run .sum .big { font-size: 46px; font-weight: 200; }
.an-run .sum .row { display: flex; gap: 10px; }
.an-run .sum .row .btn { flex: 1; }
/* editor */
.an-ed { display: grid; gap: 8px; max-height: 66vh; overflow-y: auto; margin: 0 -4px; padding: 0 4px; }
.an-ed label { font-size: 11px; opacity: .65; display: block; margin-bottom: 2px; }
.an-ed .field { width: 100%; box-sizing: border-box; min-height: 44px; }
.an-ed .r2 { display: grid; grid-template-columns: 1fr 90px; gap: 8px; }
.an-st { border-left: 3px solid var(--accent); padding: 4px 0 4px 8px; display: grid; gap: 4px; }
.an-st .l2 { display: flex; gap: 4px; align-items: center; }
.an-st .l2 .field { width: 58px; flex: none; text-align: center; padding-left: 4px; padding-right: 4px; }
.an-st .l2 .ty { min-width: 46px; height: 44px; border: 1.5px solid var(--line); font-size: 13px; color: inherit; flex: none; }
.an-st .l2 .sp { flex: 1; }
.an-st .l2 .ib { width: 44px; height: 44px; display: grid; place-items: center; color: inherit; flex: none; }
.an-st .l2 .ib svg { width: 18px; height: 18px; }
.an-st .l2 small { font-size: 11px; opacity: .6; }
.an-set { display: grid; gap: 4px; }
.an-tg { display: flex; align-items: center; gap: 12px; min-height: 44px; width: 100%; text-align: left; color: inherit; }
.an-tg span { flex: 1; font-size: 15px; }
.an-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.an-chips button { min-height: 40px; min-width: 44px; padding: 0 12px; border: 1.5px solid var(--line); color: inherit; font-size: 14px; }
.an-chips button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
/* respirație */
.rs-wrap { padding: 2px 16px 24px; box-sizing: border-box; }
.rs-tech { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.rs-tech button { text-align: left; padding: 8px 10px; min-height: 58px; background: var(--panel); border-left: 3px solid transparent; color: inherit; transition: transform .1s; }
.rs-tech button.on { border-left-color: var(--accent); }
.rs-tech button:active { transform: scale(.97); }
.rs-tech b { display: block; font-size: 16px; font-weight: 400; }
.rs-tech span { display: block; font-size: 11.5px; opacity: .65; }
.rs-go { width: 100%; margin-top: 10px; min-height: 52px; font-size: 18px; }
.rs-run { position: absolute; inset: 0; z-index: 20; background: var(--bg); color: var(--fg); display: flex; flex-direction: column; align-items: center; padding: 44px 18px 22px; box-sizing: border-box; overflow: hidden; }
.rs-run .top { width: 100%; display: flex; justify-content: space-between; font-size: 13px; color: var(--sub); }
.rs-run .stage { flex: 1; width: 100%; display: grid; place-items: center; position: relative; min-height: 0; }
.rs-run .orb { width: min(80vw, 50vh, 340px); aspect-ratio: 1; border-radius: 50%; background: var(--accent); opacity: .85; transform: scale(.42); will-change: transform; }
.rs-run .ring { position: absolute; width: min(80vw, 50vh, 340px); aspect-ratio: 1; border-radius: 50%; border: 1.5px solid var(--line); box-sizing: border-box; }
.rs-run .lab { position: absolute; display: grid; text-align: center; color: #fff; pointer-events: none; }
.rs-run .lab b { font-size: 30px; font-weight: 300; }
.rs-run .lab span { font-size: 40px; font-weight: 200; font-variant-numeric: tabular-nums; }
.rs-run .info { font-size: 14px; color: var(--sub); margin: 6px 0 12px; }
.rs-run .ctl { display: flex; gap: 40px; }
.rs-run .ctl button { width: 64px; height: 64px; border: 2px solid var(--fg); border-radius: 50%; display: grid; place-items: center; color: var(--fg); }
.rs-run .ctl button.main { width: 76px; height: 76px; background: var(--accent); border-color: var(--accent); color: #fff; }
.rs-run .ctl svg { width: 26px; height: 26px; }
.rs-run .sum { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 10px; width: 100%; }
.rs-run .sum .big { font-size: 46px; font-weight: 200; }
.rs-run .sum .row { display: flex; gap: 10px; }
.rs-run .sum .row .btn { flex: 1; }
/* plăci */
.tile .an-w { position: absolute; inset: 0; padding: 8px 10px 26px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px; text-align: left; overflow: hidden; }
.tile .an-w .big { font-size: 38px; }
.tile .an-w .big small { font-size: 13px; margin-left: 4px; font-weight: 400; }
.tile .an-w .wr { display: flex; gap: 10px; align-items: flex-end; flex: 1; min-height: 0; }
.tile .an-w .wr > div:first-child { flex: none; }
.tile .an-w .bars { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; }
.tile .an-w .bars .dl { display: flex; justify-content: space-between; font-size: 10px; opacity: .8; padding: 0 2px; }
`));

  // =====================================================================
  // ANTRENAMENT
  // =====================================================================
  const AN = store('antrenament', () => ({ v: 1, custom: [], log: [] }));
  const SET = () => (prefs.antrenament_set = Object.assign({ snd: true, voice: false, vib: true, prep: 5 }, prefs.antrenament_set || {}));
  const TPL = [
    { id: 't-tabata', name: 'Tabata 20/10 × 8', c: '#e51400', rounds: 8, steps: [{ n: 'Efort maxim', d: 20, rest: 10 }] },
    { id: 't-hiit', name: 'HIIT 40/20', c: '#f09609', rounds: 3, steps: [{ n: 'Jumping jacks', d: 40, rest: 20 }, { n: 'Genuflexiuni', d: 40, rest: 20 }, { n: 'Flotări', d: 40, rest: 20 }, { n: 'Mountain climbers', d: 40, rest: 20 }, { n: 'Plank', d: 40, rest: 20 }] },
    { id: 't-emom', name: 'EMOM 10 minute', c: '#d80073', rounds: 5, steps: [{ n: 'Genuflexiuni × 15', d: 60, rest: 0 }, { n: 'Flotări × 10', d: 60, rest: 0 }] },
    { id: 't-incalzire', name: 'Încălzire', c: '#00a300', rounds: 1, steps: [{ n: 'Rotiri de brațe', d: 30, rest: 5 }, { n: 'Rotiri de șold', d: 30, rest: 5 }, { n: 'Jumping jacks', d: 45, rest: 10 }, { n: 'Genuflexiuni ușoare', d: 30, rest: 5 }, { n: 'Fandări', d: 40, rest: 5 }, { n: 'Întinderi', d: 40, rest: 0 }] },
    { id: 't-abdomen', name: 'Abdomen 10 minute', c: '#1ba1e2', rounds: 2, steps: [{ n: 'Abdomene scurte', d: 40, rest: 20 }, { n: 'Plank', d: 40, rest: 20 }, { n: 'Bicicletă', d: 40, rest: 20 }, { n: 'Ridicări de picioare', d: 40, rest: 20 }, { n: 'Plank lateral', d: 40, rest: 20 }] },
    { id: 't-flotari', name: 'Flotări progresive', c: '#9f00a7', rounds: 1, steps: [{ n: 'Flotări', r: 5, rest: 30 }, { n: 'Flotări', r: 8, rest: 30 }, { n: 'Flotări', r: 10, rest: 45 }, { n: 'Flotări', r: 12, rest: 45 }, { n: 'Flotări', r: 10, rest: 30 }, { n: 'Flotări', r: 8, rest: 0 }] },
  ];
  const allW = () => TPL.concat(AN.get().custom);
  const findW = id => allW().find(w => w.id === id);
  function phases(w, prep) {
    const out = [], R = Math.max(1, w.rounds | 0), st = w.steps.filter(Boolean);
    if (prep) out.push({ k: 'prep', n: 'Pregătește-te', d: prep, r: 1 });
    for (let r = 1; r <= R; r++) st.forEach((s, i) => {
      out.push({ k: 'work', n: s.n || 'Exercițiu', d: s.r ? 0 : Math.max(1, +s.d || 30), reps: s.r | 0, r });
      if ((+s.rest || 0) > 0 && !(r === R && i === st.length - 1)) out.push({ k: 'rest', n: 'Pauză', d: +s.rest, r });
    });
    return out;
  }
  const pSec = p => p.d || p.reps * 3;
  const estSec = w => phases(w, 0).reduce((a, p) => a + pSec(p), 0);
  const wSub = w => `${w.rounds > 1 ? w.rounds + ' runde · ' : ''}${w.steps.length} ${w.steps.length === 1 ? 'exercițiu' : 'exerciții'} · ~${durTxt(estSec(w))}`;

  // ---------- rularea ----------
  let RUN = null;
  const C = 2 * Math.PI * 54;
  function startWorkout(st, w) {
    if (RUN) return;
    ac();   // deblochează sunetul în gestul utilizatorului
    const set = SET();
    const ph = phases(w, set.prep);
    if (!ph.length) { toast('Antrenamentul nu are pași'); return; }
    const suf = new Array(ph.length + 1).fill(0);
    for (let i = ph.length - 1; i >= 0; i--) suf[i] = suf[i + 1] + pSec(ph[i]);
    const now = Date.now();
    RUN = { st, w, ph, suf, i: 0, t0: now, start: now, pauseTot: 0, pausedAt: 0, lastLeft: null, lastSec: -1, done: 0 };
    const q = s => RUN.ui.el.querySelector(s);
    const ov = h('div', { class: 'an-run' },
      h('div', { class: 'top' }, h('span', { class: 'kind' }), h('span', { class: 'rd' }), h('span', { class: 'tot' })),
      h('div', { class: 'nm' }),
      h('div', { class: 'ringw' },
        h('div', { html: `<svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}"/></svg>`, style: { display: 'contents' } }),
        h('div', { class: 'tm' }, h('b', {}, ''), h('span', {}, ''))),
      h('div', { class: 'nx' }),
      h('div', { class: 'pb' }, h('i')),
      h('div', { class: 'ctl' },
        h('button', { 'aria-label': 'înapoi', class: 'c-prev', html: ic('prev', ''), onclick: () => prevPhase() }),
        h('button', { 'aria-label': 'pauză', class: 'main c-pause', html: ic('pause', ''), onclick: () => togglePause() }),
        h('button', { 'aria-label': 'sari', class: 'c-next', html: ic('next', ''), onclick: () => nextPhase() }),
        h('button', { 'aria-label': 'stop', class: 'c-stop', html: ic('an_stop', ''), onclick: () => askStop() })));
    RUN.ui = { el: ov, kind: null };
    Object.assign(RUN.ui, { kind: q('.kind'), rd: q('.rd'), tot: q('.tot'), nm: q('.nm'), fg: q('.fg'), tb: q('.tm b'), ts: q('.tm span'), nx: q('.nx'), pb: q('.pb i'), pause: q('.c-pause') });
    st.el.append(ov);
    RUN.back = () => { if (!RUN) return; if (!RUN.pausedAt) togglePause(); pushStack(ov, RUN.back); askStop(); };
    pushStack(ov, RUN.back);
    wakeOn();
    enterPhase(true);
    RUN.iv = setInterval(tick, 200);
    WL.ticks.add(tick);
  }
  function cue(kind) {
    const s = SET();
    if (s.snd) {
      if (kind === 'count') tone(660, .09, .2);
      else if (kind === 'go') { tone(990, .16, .25); tone(1320, .2, .22, 'sine', .14); }
      else if (kind === 'rest') tone(520, .25, .2);
      else if (kind === 'end') { tone(784, .16, .25); tone(988, .16, .25, 'sine', .16); tone(1318, .35, .25, 'sine', .32); }
    }
    if (s.vib && kind !== 'count') vibrate(kind === 'end' ? [120, 80, 120, 80, 240] : kind === 'go' ? [90, 60, 90] : 160);
    else if (s.vib) vibrate(25);
  }
  const phEl = () => (Date.now() - RUN.t0) / 1000;
  function ringTo(p, el) {
    const fg = RUN.ui.fg;
    fg.style.transition = 'none';
    if (!p.d) { fg.style.strokeDashoffset = '0'; return; }
    const f = Math.min(1, el / p.d);
    fg.style.strokeDashoffset = (C * (1 - f)).toFixed(2);
    if (RUN.pausedAt || f >= 1) return;
    fg.getBoundingClientRect();   // aplică poziția de pornire înainte de tranziție
    fg.style.transition = `stroke-dashoffset ${(p.d - el).toFixed(2)}s linear`;
    fg.style.strokeDashoffset = '0';
  }
  function enterPhase(live) {
    const R = RUN, p = R.ph[R.i], u = R.ui, rounds = Math.max(1, R.w.rounds | 0);
    u.el.classList.toggle('rest', p.k === 'rest'); u.el.classList.toggle('prep', p.k === 'prep');
    u.kind.textContent = p.k === 'work' ? (p.reps ? 'repetări' : 'efort') : p.k === 'rest' ? 'pauză' : 'start';
    u.rd.textContent = rounds > 1 ? `runda ${p.r}/${rounds}` : `pasul ${R.ph.slice(0, R.i + 1).filter(x => x.k === 'work').length || 1}/${R.ph.filter(x => x.k === 'work').length}`;
    u.nm.textContent = p.n + (p.reps ? ' × ' + p.reps : '');
    const ups = R.ph.slice(R.i + 1).filter(x => x.k === 'work').slice(0, 3), nx = ups[0];
    u.nx.innerHTML = '';
    if (!ups.length) u.nx.append(h('span', { class: 'h' }, 'ultimul pas'));
    else u.nx.append(h('span', { class: 'h' }, 'urmează'), ...ups.map(x => h('div', {}, h('span', {}, x.n + (x.reps ? ' × ' + x.reps : '')), h('span', {}, (x.d ? x.d + ' s' : 'rep.') + (rounds > 1 ? ' · r' + x.r : '')))));
    u.ts.textContent = p.reps ? 'apasă „sari” când termini' : p.k === 'rest' ? 'respiră' : '';
    R.lastLeft = null; R.lastSec = -1;
    ringTo(p, phEl());
    paintTime();
    if (live) {
      cue(p.k === 'rest' ? 'rest' : p.k === 'work' ? 'go' : 'count');
      if (SET().voice) {
        if (p.k === 'work') say(p.n + (p.reps ? ', ' + p.reps + ' repetări' : ', ' + p.d + ' de secunde'));
        else if (p.k === 'rest') say('Pauză' + (nx ? '. Urmează ' + nx.n : ''));
        else say('Pregătește-te. ' + (nx ? nx.n : ''));
      }
    }
  }
  function paintTime() {
    const R = RUN, p = R.ph[R.i], el = phEl();
    const sec = p.d ? Math.ceil(p.d - el - 1e-6) : Math.floor(el);
    if (sec !== R.lastSec) {
      R.lastSec = sec;
      R.ui.tb.textContent = p.d ? (sec >= 60 ? mmss(sec) : String(Math.max(0, sec))) : mmss(sec);
      const left = (p.d ? Math.max(0, p.d - el) : pSec(p)) + R.suf[R.i + 1];
      R.ui.tot.textContent = '−' + mmss(left);
      const tot = R.suf[0] || 1;
      R.ui.pb.style.transform = `scaleX(${Math.min(1, 1 - left / tot).toFixed(4)})`;
    }
  }
  function tick() {
    const R = RUN; if (!R || R.pausedAt || R.ending) return;
    const now = Date.now();
    let p = R.ph[R.i], el = (now - R.t0) / 1000, jumped = 0;
    while (p.d && el >= p.d) {          // după timp real: recuperează și fazele trecute în fundal
      R.t0 += p.d * 1000; jumped++;
      if (p.k === 'work') R.done++;
      if (R.i >= R.ph.length - 1) { R.t0 = now; return finish(true); }
      R.i++; p = R.ph[R.i]; el = (now - R.t0) / 1000;
    }
    if (jumped) { enterPhase(jumped === 1 && el < 2.5); return; }
    if (p.d) {
      const left = Math.ceil(p.d - el - 1e-6);
      if (R.lastLeft != null && left < R.lastLeft && left >= 1 && left <= 3) { cue('count'); if (SET().voice && p.k !== 'work' && left === 3) { /* bipurile ajung */ } }
      R.lastLeft = left;
    }
    paintTime();
  }
  function togglePause() {
    const R = RUN; if (!R) return;
    const now = Date.now();
    if (R.pausedAt) {
      const dt = now - R.pausedAt; R.t0 += dt; R.pauseTot += dt; R.pausedAt = 0;
      wakeOn(); ringTo(R.ph[R.i], phEl());
    } else {
      R.pausedAt = now; ringTo(R.ph[R.i], phEl());
      try { speechSynthesis.cancel(); } catch { /* fără voce */ }
    }
    R.ui.el.classList.toggle('paused', !!R.pausedAt);
    R.ui.pause.innerHTML = ic(R.pausedAt ? 'play' : 'pause', '');
    R.ui.pause.setAttribute('aria-label', R.pausedAt ? 'continuă' : 'pauză');
  }
  function jump(i) {
    const R = RUN; if (!R) return;
    R.i = i; R.t0 = Date.now(); if (R.pausedAt) R.pausedAt = R.t0;
    enterPhase(!R.pausedAt);
  }
  function nextPhase() {
    const R = RUN; if (!R) return;
    if (R.ph[R.i].k === 'work') R.done++;
    if (R.i >= R.ph.length - 1) return finish(true);
    jump(R.i + 1);
  }
  function prevPhase() {
    const R = RUN; if (!R) return;
    jump(phEl() > 3 || R.i === 0 ? R.i : R.i - 1);
  }
  async function askStop() {
    const R = RUN; if (!R || R.asking) return;
    R.asking = true;
    const ok = await confirmBox('Oprești antrenamentul?', 'Timpul făcut până acum se trece în jurnal.', 'oprește');
    R.asking = false;
    if (ok && RUN === R) finish(false);
  }
  function finish(full) {
    const R = RUN; if (!R || R.ending) return;
    R.ending = true;
    clearInterval(R.iv); WL.ticks.delete(tick); wakeOff();
    const now = Date.now();
    const sec = Math.max(0, Math.round((now - R.start - R.pauseTot - (R.pausedAt ? now - R.pausedAt : 0)) / 1000));
    let saved = null;
    if (full || sec >= 10) {
      saved = { ts: R.start, day: dayOf(R.start), w: R.w.id, name: R.w.name, sec, full: full ? 1 : 0, ex: R.done };
      const d = AN.get(); d.log.push(saved); if (d.log.length > 3000) d.log = d.log.slice(-3000);
      AN.save();
    }
    cue('end');
    if (SET().voice) say(full ? 'Gata! Antrenament terminat.' : 'Antrenament oprit.');
    const u = R.ui, d = AN.get();
    u.el.className = 'an-run';
    u.el.innerHTML = '';
    const close = () => { if (RUN !== R) return; RUN = null; popStack(u.el); u.el.remove(); R.st.paint?.(); };
    u.el.append(h('div', { class: 'sum' },
      h('div', { class: 'kind', style: { color: 'var(--accent)' } }, full ? 'antrenament terminat' : 'antrenament oprit'),
      h('div', { style: { fontSize: '28px', fontWeight: 300 } }, R.w.name),
      h('div', { class: 'big' }, mmss(sec)),
      h('div', { class: 'sub' }, `${R.done} ${R.done === 1 ? 'exercițiu făcut' : 'exerciții făcute'}${saved ? ' · salvat în jurnal' : ' · prea scurt pentru jurnal'}`),
      h('div', { class: 'sub' }, `seria: ${streak(d.log)} ${streak(d.log) === 1 ? 'zi' : 'zile'} · săptămâna asta: ${Math.round(sumSec(d.log, weekStart(Date.now())) / 60)} min`),
      h('div', { class: 'an-chart', html: miniBars(lastDays(d.log, 14).map(x => x.sec), 280, 70, 'currentColor') }),
      h('div', { class: 'sub', style: { fontSize: '11px' } }, 'ultimele 14 zile'),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc an-close', onclick: close }, 'închide'),
        h('button', { class: 'btn', onclick: () => { const st = R.st, w = R.w; close(); startWorkout(st, w); } }, 'încă o dată'))));
    RUN.back = close;
    stack.forEach(s => { if (s.el === u.el) s.close = close; });
  }

  // ---------- editorul ----------
  function editor(st, w0, isNew) {
    const w = clone(w0 || { id: uid(), name: '', rounds: 1, steps: [{ n: 'Genuflexiuni', d: 40, rest: 20 }] });
    dialog((box, close) => {
      const nm = h('input', { class: 'field', value: w.name, placeholder: 'numele antrenamentului' });
      const rd = h('input', { class: 'field', type: 'number', min: 1, max: 50, inputmode: 'numeric', value: w.rounds });
      const list = h('div', { style: { display: 'grid', gap: '6px' } });
      const est = h('div', { class: 'sub', style: { fontSize: '12px' } });
      const upd = () => { w.rounds = Math.max(1, Math.min(50, parseInt(rd.value) || 1)); est.textContent = 'durată estimată: ' + durTxt(estSec(w)); };
      rd.oninput = upd;
      const paintSteps = () => {
        list.innerHTML = '';
        w.steps.forEach((s, i) => {
          const n = h('input', { class: 'field', value: s.n, placeholder: 'exercițiu', oninput: () => { s.n = n.value; } });
          const isR = () => !!s.r;
          const val = h('input', { class: 'field', type: 'number', min: 1, inputmode: 'numeric', value: s.r || s.d || 30, 'aria-label': 'durată sau repetări',
            oninput: () => { const v = Math.max(1, parseInt(val.value) || 1); if (isR()) s.r = v; else s.d = v; upd(); } });
          const ty = h('button', { class: 'ty', title: 'secunde sau repetări', onclick: () => {
            const v = Math.max(1, parseInt(val.value) || 1);
            if (isR()) { delete s.r; s.d = v; } else { delete s.d; s.r = v; }
            ty.textContent = isR() ? 'rep.' : 'sec'; upd();
          } }, isR() ? 'rep.' : 'sec');
          const rest = h('input', { class: 'field', type: 'number', min: 0, inputmode: 'numeric', value: s.rest || 0, 'aria-label': 'pauză în secunde',
            oninput: () => { s.rest = Math.max(0, parseInt(rest.value) || 0); upd(); } });
          const mv = (d) => { const j = i + d; if (j < 0 || j >= w.steps.length) return; [w.steps[i], w.steps[j]] = [w.steps[j], w.steps[i]]; paintSteps(); };
          list.append(h('div', { class: 'an-st' }, n,
            h('div', { class: 'l2' }, ty, val, h('small', {}, 'pauză'), rest, h('span', { class: 'sp' }),
              h('button', { class: 'ib', 'aria-label': 'mută în sus', html: ic('up', ''), onclick: () => mv(-1) }),
              h('button', { class: 'ib', 'aria-label': 'mută în jos', html: ic('an_down', ''), onclick: () => mv(1) }),
              h('button', { class: 'ib', 'aria-label': 'duplică pasul', html: ic('an_dup', ''), onclick: () => { w.steps.splice(i + 1, 0, clone(s)); paintSteps(); anim.pop(list.children[i + 1]); } }),
              h('button', { class: 'ib', 'aria-label': 'șterge pasul', html: ic('x', ''), onclick: () => { if (w.steps.length < 2) return toast('Trebuie cel puțin un pas'); w.steps.splice(i, 1); paintSteps(); } }))));
        });
        upd();
      };
      paintSteps();
      box.append(h('h3', {}, isNew ? 'antrenament nou' : 'editează'),
        h('div', { class: 'an-ed' },
          h('div', { class: 'r2' }, h('div', {}, h('label', {}, 'nume'), nm), h('div', {}, h('label', {}, 'runde'), rd)),
          h('label', {}, 'pași (durată în secunde sau repetări, pauză după pas)'), list,
          h('button', { class: 'btn', style: { justifySelf: 'stretch' }, onclick: () => {
            const last = w.steps[w.steps.length - 1];
            w.steps.push(last ? { ...clone(last), n: '' } : { n: '', d: 30, rest: 10 }); paintSteps();
            const f = list.lastChild?.querySelector('input'); f?.focus(); anim.pop(list.lastChild);
          } }, '+ pas'), est),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            w.name = nm.value.trim();
            if (!w.name) { anim.shake(nm); nm.focus(); return; }
            w.steps = w.steps.map(s => ({ ...s, n: (s.n || '').trim() || 'Exercițiu' }));
            const d = AN.get(), i = d.custom.findIndex(x => x.id === w.id);
            if (i >= 0) d.custom[i] = w; else d.custom.push(w);
            AN.save(); close(); st.paint();
          } }, 'salvează'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
      if (isNew && !w.name) setTimeout(() => nm.focus(), 80);
    });
  }
  function settings() {
    dialog((box, close) => {
      const s = SET();
      const tg = (k, txt) => { const t = h('div', { class: 'toggle' + (s[k] ? ' on' : '') }, h('i')); return h('button', { class: 'an-tg', onclick: () => { s[k] = !s[k]; t.classList.toggle('on', s[k]); savePrefs(); if (k === 'voice' && s[k]) say('Vocea e pornită'); if (k === 'snd' && s[k]) cue('go'); } }, h('span', {}, txt), t); };
      const chips = h('div', { class: 'an-chips' }, ...[0, 5, 10, 15].map(v => h('button', { class: s.prep === v ? 'on' : '', onclick: e => { s.prep = v; savePrefs(); [...chips.children].forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, v ? v + ' s' : 'fără')));
      box.append(h('h3', {}, 'setări'), h('div', { class: 'an-set' },
        tg('snd', 'bipuri la 3-2-1 și la schimbare'), tg('voice', 'voce care anunță exercițiul'), tg('vib', 'vibrație'),
        h('div', { class: 'an-h' }, 'pregătire înainte de start'), chips),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => close() }, 'gata')));
    });
  }
  function more(st, w) {
    const own = AN.get().custom.some(x => x.id === w.id);
    const items = [{ label: 'pornește', run: () => startWorkout(st, w) }];
    if (own) items.push({ label: 'editează', run: () => editor(st, w) });
    items.push({ label: own ? 'duplică' : 'copiază și modifică', run: () => {
      const c = clone(w); c.id = uid(); c.name = w.name + (own ? ' (copie)' : ' (al meu)'); delete c.c;
      if (own) { AN.get().custom.push(c); AN.save(); st.paint(); toast('Duplicat'); } else editor(st, c, true);
    } });
    if (own) items.push({ label: 'șterge', danger: true, run: async () => {
      if (!await confirmBox('Ștergi „' + w.name + '”?', 'Jurnalul rămâne neschimbat.', 'șterge')) return;
      const d = AN.get(); d.custom = d.custom.filter(x => x.id !== w.id); AN.save(); st.paint();
    } });
    sheet(w.name, items);
  }

  // ---------- paginile ----------
  function rowW(st, w) {
    return h('div', { class: 'an-it', role: 'button', tabindex: '0', 'data-w': w.id, onclick: () => startWorkout(st, w), onkeydown: e => { if (e.key === 'Enter') startWorkout(st, w); } },
      h('div', { class: 'sq', style: w.c ? { background: w.c } : {}, html: ic(w.steps.some(s => s.r) ? 'an_flame' : 'an_dumb', '') }),
      h('div', { class: 'tx' }, h('div', { class: 't1' }, w.name), h('div', { class: 't2' }, wSub(w))),
      h('button', { class: 'mo', 'aria-label': 'opțiuni ' + w.name, html: ic('an_more', ''), onclick: e => { e.stopPropagation(); more(st, w); } }));
  }
  function paintList(st) {
    const d = AN.get(), box = st.listBox;
    box.innerHTML = '';
    const tl = h('div', { class: 'an-list' }, ...TPL.map(w => rowW(st, w)));
    const cl = h('div', { class: 'an-list' }, ...d.custom.map(w => rowW(st, w)));
    box.append(h('div', { class: 'an-h' }, 'șabloane'), tl, h('div', { class: 'an-h' }, 'ale mele'),
      d.custom.length ? cl : h('div', { class: 'an-empty' }, 'Niciun antrenament propriu. Apasă + ca să faci unul, sau ⋯ pe un șablon ca să-l copiezi.'));
    if (!st.listAnimated) { st.listAnimated = 1; anim.stagger(tl); }
  }
  function paintHist(st) {
    const d = AN.get(), box = st.histBox, log = d.log, now = Date.now(), ws = weekStart(now);
    box.innerHTML = '';
    const sk = streak(log), wk = Math.round(sumSec(log, ws) / 60);
    box.append(h('div', { class: 'an-cards' },
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(sk), h('small', {}, sk === 1 ? 'zi' : 'zile')), h('div', { class: 'l' }, 'seria la rând')),
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(wk), h('small', {}, 'min')), h('div', { class: 'l' }, 'săptămâna asta')),
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(log.filter(e => e.ts >= ws).length), h('small', {}, '/ ' + log.length)), h('div', { class: 'l' }, 'antrenamente'))));
    // 8 săptămâni
    const W = [];
    for (let k = 7; k >= 0; k--) { const a = new Date(ws); a.setDate(a.getDate() - 7 * k); const b = new Date(a); b.setDate(b.getDate() + 7); W.push({ a, min: Math.round(sumSec(log, a.getTime(), b.getTime()) / 60) }); }
    const mx = Math.max(10, ...W.map(x => x.min)), bw = 300 / 8;
    let svg = '<svg viewBox="0 0 300 116">';
    W.forEach((x, i) => {
      const bh = x.min ? Math.max(2, x.min / mx * 84) : 1, xx = i * bw + 6;
      svg += `<rect class="b" x="${xx.toFixed(1)}" y="${(98 - bh).toFixed(1)}" width="${(bw - 12).toFixed(1)}" height="${bh.toFixed(1)}" style="animation-delay:${i * 40}ms${x.min ? '' : ';opacity:.35'}"/>`;
      if (x.min) svg += `<text x="${(xx + (bw - 12) / 2).toFixed(1)}" y="${(94 - bh).toFixed(1)}" text-anchor="middle">${x.min}</text>`;
      svg += `<text x="${(xx + (bw - 12) / 2).toFixed(1)}" y="111" text-anchor="middle">${i === 7 ? 'acum' : x.a.getDate() + ' ' + MON[x.a.getMonth()]}</text>`;
    });
    box.append(h('div', { class: 'an-h' }, 'minute pe săptămână · ultimele 8'), h('div', { class: 'an-chart', html: svg + '</svg>' }));
    box.append(h('div', { class: 'an-h' }, 'jurnal'));
    if (!log.length) box.append(h('div', { class: 'an-empty' }, 'Încă nimic. Fiecare antrenament terminat apare aici.'));
    else {
      const l = h('div', { class: 'an-log' }, ...log.slice(-60).reverse().map(e => h('div', {},
        h('span', {}, e.name, e.full ? '' : h('i', {}, ' · întrerupt')),
        h('span', {}, dShort(e.ts) + ' ' + new Date(e.ts).toTimeString().slice(0, 5) + ' · ' + mmss(e.sec)))));
      box.append(l); anim.stagger(l);
    }
  }

  register({
    id: 'antrenament', name: 'Antrenament', icon: 'an_dumb', color: '#c8401a',
    build(el, st) {
      st.el = el;
      st.listBox = h('div', { class: 'an-wrap' });
      st.histBox = h('div', { class: 'an-wrap' });
      st.paint = () => { paintList(st); if (st.histOn) paintHist(st); };
      el.append(pivot('ANTRENAMENT', [
        { title: 'antrenamente', el: st.listBox, onShow: () => { st.histOn = false; } },
        { title: 'istoric', el: st.histBox, onShow: () => { if (!st.histOn) { st.histOn = true; paintHist(st); } } },
      ]), appbar([
        { icon: 'plus', label: 'antrenament nou', run: () => editor(st, null, true) },
        { icon: 'an_chart', label: 'istoric', run: () => { st.histOn = true; paintHist(st); el.querySelector('.pv-pages')?.go?.(1); } },
        { icon: 'gear', label: 'setări', run: settings },
      ]));
      AN.subs.push(() => { if (st.vis) st.paint(); });
    },
    show(el, st) { st.vis = true; paintList(st); paintHist(st); AN.load(); },
    hide(el, st) { st.vis = false; },
    kill() { if (RUN) { clearInterval(RUN.iv); WL.ticks.delete(tick); wakeOff(); RUN = null; } },
    live(L) {
      const draw = () => {
        const log = AN.get().log, sk = streak(log), wk = Math.round(sumSec(log, weekStart(Date.now())) / 60);
        const b = L.tile.querySelector('.badge'); if (b) b.textContent = sk || '';
        const last = log[log.length - 1];
        L.hasBack = !!last && L.size !== 's';
        if (L.size === 's') return;
        const w = h('div', { class: 'an-w' });
        const head = h('div', {}, h('div', { class: 'big' }, String(sk), h('small', {}, sk === 1 ? 'zi la rând' : 'zile la rând')), h('div', { class: 'small' }, wk + ' min săptămâna asta'));
        if (L.size === 'w') {
          const days = lastDays(log, 7);
          w.append(h('div', { class: 'small' }, 'antrenament'), h('div', { class: 'wr' }, head,
            h('div', { class: 'bars' }, h('div', { html: miniBars(days.map(x => x.sec), 140, 58, '#fff') }),
              h('div', { class: 'dl' }, ...days.map(x => h('span', {}, ZI[x.d.getDay()]))))));
        } else w.append(h('div', { class: 'small' }, 'antrenament'), h('div', { style: { flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', padding: '4px 0' }, html: miniBars(lastDays(log, 7).map(x => x.sec), 100, 34, '#fff') }), head);
        L.front.innerHTML = ''; L.front.append(w);
        if (last) {
          L.back.innerHTML = '';
          L.back.append(h('div', { class: 'an-w' }, h('div', { class: 'small' }, 'ultimul'), h('div', { class: 'mid' }, last.name),
            h('div', { class: 'small' }, dShort(last.ts) + ' · ' + mmss(last.sec) + (last.full ? '' : ' · întrerupt'))));
        }
      };
      if (!L._an) { L._an = 1; AN.subs.push(() => { if (L.tile.isConnected) draw(); }); }
      draw(); AN.load();
    },
  });

  // =====================================================================
  // RESPIRAȚIE
  // =====================================================================
  const RS = store('respiratie', () => ({ v: 1, log: [] }));
  const RSET = () => (prefs.respiratie_set = Object.assign({ tech: '478', min: 3, snd: true }, prefs.respiratie_set || {}));
  const TECH = [
    { id: '478', n: '4-7-8', d: 'pentru somn și liniștire', ph: [['in', 4], ['hold', 7], ['out', 8]] },
    { id: 'box', n: 'în pătrat', d: '4-4-4-4 · concentrare', ph: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
    { id: 'coh', n: 'coerență', d: '5,5 / 5,5 · echilibru', ph: [['in', 5.5], ['out', 5.5]] },
    { id: 'rel', n: 'relaxare', d: '4-6 · calmare rapidă', ph: [['in', 4], ['out', 6]] },
  ];
  const PHN = { in: 'inspiră', hold: 'ține', out: 'expiră' };
  const ORB_MIN = .42;
  let BR = null;
  function startBreath(st) {
    if (BR) return;
    ac();
    const s = RSET(), t = TECH.find(x => x.id === s.tech) || TECH[0];
    const cyc = t.ph.reduce((a, p) => a + p[1], 0);
    const total = Math.max(1, Math.ceil(s.min * 60 / cyc)) * cyc;
    const now = Date.now();
    BR = { st, t, cyc, total, start: now, pauseTot: 0, pausedAt: 0, key: '', lastSec: -1, scale: ORB_MIN };
    const ov = h('div', { class: 'rs-run' },
      h('div', { class: 'top' }, h('span', {}, t.n), h('span', { class: 'rem' })),
      h('div', { class: 'stage' }, h('div', { class: 'ring' }), h('div', { class: 'orb' }), h('div', { class: 'lab' }, h('b', {}), h('span', {}))),
      h('div', { class: 'info' }),
      h('div', { class: 'ctl' },
        h('button', { class: 'main c-pause', 'aria-label': 'pauză', html: ic('pause', ''), onclick: () => breathPause() }),
        h('button', { class: 'c-stop', 'aria-label': 'stop', html: ic('an_stop', ''), onclick: () => breathEnd(false) })));
    const q = x => ov.querySelector(x);
    BR.ui = { el: ov, orb: q('.orb'), ph: q('.lab b'), cnt: q('.lab span'), rem: q('.rem'), info: q('.info'), pause: q('.c-pause') };
    st.el.append(ov);
    BR.back = () => breathEnd(false);
    const onBack = () => { if (!BR) return; const running = !BR.ending; BR.back(); if (running && BR) pushStack(ov, onBack); };
    pushStack(ov, onBack);
    wakeOn();
    BR.iv = setInterval(breathTick, 150);
    WL.ticks.add(breathTick);
    breathTick();
  }
  const brEl = () => (Date.now() - BR.start - BR.pauseTot) / 1000;
  function breathTick() {
    const B = BR; if (!B || B.pausedAt || B.ending) return;
    const e = brEl();
    if (e >= B.total) return breathEnd(true);
    const ci = Math.floor(e / B.cyc); let pos = e - ci * B.cyc, pi = 0;
    while (pi < B.t.ph.length - 1 && pos >= B.t.ph[pi][1]) { pos -= B.t.ph[pi][1]; pi++; }
    const [k, d] = B.t.ph[pi], key = ci + ':' + pi;
    if (key !== B.key) {
      B.key = key;
      const target = k === 'in' ? 1 : k === 'out' ? ORB_MIN : B.scale;
      const left = Math.max(.05, d - pos);
      B.ui.orb.style.transition = `transform ${left.toFixed(2)}s ${k === 'hold' ? 'linear' : 'ease-in-out'}`;
      B.ui.orb.style.transform = `scale(${target})`;
      B.scale = target;
      B.ui.ph.textContent = PHN[k];
      B.ui.info.textContent = `ciclul ${ci + 1} din ${Math.round(B.total / B.cyc)}`;
      if (RSET().snd && pos < .6) tone(k === 'in' ? 392 : k === 'out' ? 294 : 330, .5, .07);
      if (pos < .6) vibrate(12);
    }
    const sec = Math.ceil(d - pos - 1e-6);
    if (sec !== B.lastSec) { B.lastSec = sec; B.ui.cnt.textContent = sec; B.ui.rem.textContent = '−' + mmss(B.total - e); }
  }
  function breathPause() {
    const B = BR; if (!B) return;
    if (B.pausedAt) {
      B.pauseTot += Date.now() - B.pausedAt; B.pausedAt = 0; B.key = ''; wakeOn(); breathTick();
    } else {
      B.pausedAt = Date.now();
      const m = getComputedStyle(B.ui.orb).transform;   // îngheață cercul unde a ajuns
      B.ui.orb.style.transition = 'none'; B.ui.orb.style.transform = m === 'none' ? '' : m;
      const sc = (m.match(/matrix\(([-\d.]+)/) || [])[1]; if (sc) B.scale = +sc;
      B.ui.ph.textContent = 'pauză';
    }
    B.ui.pause.innerHTML = ic(B.pausedAt ? 'play' : 'pause', '');
    B.ui.pause.setAttribute('aria-label', B.pausedAt ? 'continuă' : 'pauză');
  }
  function breathEnd(full) {
    const B = BR; if (!B || B.ending) return;
    B.ending = true;
    clearInterval(B.iv); WL.ticks.delete(breathTick); wakeOff();
    const sec = Math.round(Math.min(B.total, (B.pausedAt ? B.pausedAt - B.start - B.pauseTot : Date.now() - B.start - B.pauseTot) / 1000));
    let saved = false;
    if (full || sec >= 20) {
      const d = RS.get(); d.log.push({ ts: B.start, day: dayOf(B.start), tech: B.t.id, sec, full: full ? 1 : 0 });
      if (d.log.length > 3000) d.log = d.log.slice(-3000);
      RS.save(); saved = true;
    }
    if (RSET().snd) { tone(523, .4, .08); tone(659, .6, .07, 'sine', .25); }
    const d = RS.get(), u = B.ui;
    u.el.innerHTML = '';
    const close = () => { if (BR !== B) return; BR = null; popStack(u.el); u.el.remove(); B.st.paint?.(); };
    B.back = close;
    const tMin = Math.round(sumSec(d.log, todayStart()) / 60), sk = streak(d.log);
    u.el.append(h('div', { class: 'sum' },
      h('div', { style: { color: 'var(--accent)', fontWeight: 600, fontSize: '13px', textTransform: 'uppercase' } }, full ? 'sesiune încheiată' : 'sesiune oprită'),
      h('div', { style: { fontSize: '28px', fontWeight: 300 } }, 'respirație ' + B.t.n),
      h('div', { class: 'big' }, mmss(sec)),
      h('div', { class: 'sub' }, `${Math.floor(sec / B.cyc)} cicluri complete${saved ? ' · salvat în jurnal' : ' · prea scurt pentru jurnal'}`),
      h('div', { class: 'sub' }, `azi: ${tMin} min · seria: ${sk} ${sk === 1 ? 'zi' : 'zile'}`),
      h('div', { class: 'an-chart', style: { color: 'var(--accent)' }, html: miniBars(lastDays(d.log, 14).map(x => x.sec), 280, 70, 'currentColor') }),
      h('div', { class: 'sub', style: { fontSize: '11px' } }, 'ultimele 14 zile'),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc rs-close', onclick: close }, 'închide'),
        h('button', { class: 'btn', onclick: () => { const st = B.st; close(); startBreath(st); } }, 'încă o dată'))));
  }
  function paintBreath(st) {
    const s = RSET(), d = RS.get(), box = st.box;
    box.innerHTML = '';
    const tot = Math.round(sumSec(d.log, 0) / 60), sk = streak(d.log), today = Math.round(sumSec(d.log, todayStart()) / 60);
    box.append(h('div', { class: 'an-cards' },
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(today), h('small', {}, 'min')), h('div', { class: 'l' }, 'azi')),
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(sk), h('small', {}, sk === 1 ? 'zi' : 'zile')), h('div', { class: 'l' }, 'seria')),
      h('div', { class: 'an-card' }, h('div', { class: 'v' }, String(tot), h('small', {}, 'min')), h('div', { class: 'l' }, 'total · ' + new Set(d.log.map(e => e.day)).size + ' zile'))));
    const tech = h('div', { class: 'rs-tech' }, ...TECH.map(t => h('button', { class: s.tech === t.id ? 'on' : '', 'data-t': t.id, onclick: () => { s.tech = t.id; savePrefs(); [...tech.children].forEach(b => b.classList.toggle('on', b.dataset.t === t.id)); } }, h('b', {}, t.n), h('span', {}, t.d))));
    const mins = h('div', { class: 'an-chips' }, ...[1, 3, 5, 10].map(m => h('button', { class: s.min === m ? 'on' : '', onclick: e => { s.min = m; savePrefs(); [...mins.children].forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, m + ' min')));
    const tgl = h('div', { class: 'toggle' + (s.snd ? ' on' : '') }, h('i'));
    box.append(h('div', { class: 'an-h' }, 'tehnica'), tech, h('div', { class: 'an-h' }, 'durata'), mins,
      h('button', { class: 'an-tg', onclick: () => { s.snd = !s.snd; savePrefs(); tgl.classList.toggle('on', s.snd); } }, h('span', {}, 'sunet discret la fiecare fază'), tgl),
      h('button', { class: 'btn acc rs-go', onclick: () => startBreath(st) }, 'începe'));
    box.append(h('div', { class: 'an-h' }, 'ultimele 14 zile'), h('div', { class: 'an-chart', style: { color: 'var(--accent)' }, html: miniBars(lastDays(d.log, 14).map(x => x.sec), 280, 44, 'currentColor') }));
    box.append(h('div', { class: 'an-h' }, 'jurnal'));
    if (!d.log.length) box.append(h('div', { class: 'an-empty' }, 'Sesiunile încheiate apar aici.'));
    else box.append(h('div', { class: 'an-log' }, ...d.log.slice(-15).reverse().map(e => h('div', {},
      h('span', {}, (TECH.find(t => t.id === e.tech) || { n: e.tech }).n, e.full ? '' : h('i', {}, ' · oprită')),
      h('span', {}, dShort(e.ts) + ' ' + new Date(e.ts).toTimeString().slice(0, 5) + ' · ' + mmss(e.sec))))));
    if (!st.anim) { st.anim = 1; anim.stagger(tech); }
  }

  register({
    id: 'respiratie', name: 'Respirație', icon: 'an_lung', color: '#2a7fa8',
    build(el, st) {
      st.el = el;
      st.box = h('div', { class: 'rs-wrap' });
      const hd = appHead('RESPIRAȚIE', 'respiră');
      el.append(hd.el, h('div', { class: 'app-body', style: { padding: 0 } }, st.box));
      st.paint = () => paintBreath(st);
      RS.subs.push(() => { if (st.vis && !BR) st.paint(); });
    },
    show(el, st) { st.vis = true; paintBreath(st); RS.load(); },
    hide(el, st) { st.vis = false; },
    kill() { if (BR) { clearInterval(BR.iv); WL.ticks.delete(breathTick); wakeOff(); BR = null; } },
    live(L) {
      const draw = () => {
        const log = RS.get().log, sk = streak(log), today = Math.round(sumSec(log, todayStart()) / 60);
        const b = L.tile.querySelector('.badge'); if (b) b.textContent = sk || '';
        L.hasBack = false;
        if (L.size === 's') return;
        const w = h('div', { class: 'an-w' });
        const head = h('div', {}, h('div', { class: 'big' }, String(today), h('small', {}, 'min azi')), h('div', { class: 'small' }, `seria: ${sk} ${sk === 1 ? 'zi' : 'zile'}`));
        if (L.size === 'w') {
          const days = lastDays(log, 7);
          w.append(h('div', { class: 'small' }, 'respirație'), h('div', { class: 'wr' }, head,
            h('div', { class: 'bars' }, h('div', { html: miniBars(days.map(x => x.sec), 140, 58, '#fff') }),
              h('div', { class: 'dl' }, ...days.map(x => h('span', {}, ZI[x.d.getDay()]))))));
        } else w.append(h('div', { class: 'small' }, 'respirație'), h('div', { style: { flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', padding: '4px 0' }, html: miniBars(lastDays(log, 7).map(x => x.sec), 100, 34, '#fff') }), head);
        L.front.innerHTML = ''; L.front.append(w);
      };
      if (!L._rs) { L._rs = 1; RS.subs.push(() => { if (L.tile.isConnected) draw(); }); }
      draw(); RS.load();
    },
  });
})();
