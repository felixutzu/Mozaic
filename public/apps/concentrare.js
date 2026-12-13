// Concentrare — pomodoro și mod „flux”, sarcina curentă (din /.mozaic/sarcini.json sau liberă),
// sunete ambientale sintetizate (WebAudio, buffere de zgomot generate o dată și puse în buclă), ecran calm, statistici.
// Jurnal: /.mozaic/concentrare.json (+ cache în localStorage). Starea cronometrului: localStorage (supraviețuiește reîncărcării).
(() => {
  Object.assign(P, {
    co_focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5M12 2.5V5"/><path d="M18.5 5.5l1.5-1.5"/>',
    co_skip: '<path d="M5 5l9 7-9 7z"/><path d="M18 5v14"/>',
    co_stop: '<rect x="6" y="6" width="12" height="12"/>',
    co_moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    co_wave: '<path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/><path d="M2 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" opacity=".5"/><path d="M2 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0" opacity=".5"/>',
    co_mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
    co_snd: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    co_chk: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    co_rain: '<path d="M7 14a4 4 0 0 1 .6-7.95A5.5 5.5 0 0 1 18 8a3.5 3.5 0 0 1-1 6.9H7z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    co_fire: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
    co_cup: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3"/>',
    co_noise: '<path d="M3 12h2l1-5 2 10 2-12 2 14 2-10 2 6 1-3h4"/>',
    co_list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  });

  // ---------- utilitare ----------
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dayOf = ts => iso(new Date(ts));
  const mmss = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') : m + ':' + String(s % 60).padStart(2, '0'); };
  const minTxt = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
  const MON = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const ZI = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S'];
  const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

  // ---------- jurnalul (server + cache local) ----------
  const PATH = '/.mozaic/concentrare.json', LK = 'mz-cache-concentrare';
  const J = { data: null, loaded: 0, loading: null, subs: [] };
  const jdef = () => ({ v: 1, log: [] });
  try { const c = JSON.parse(localStorage.getItem(LK) || 'null'); if (c && typeof c === 'object') J.data = Object.assign(jdef(), c); } catch { /* cache stricat */ }
  J.get = () => J.data || (J.data = jdef());
  const jcache = () => { try { localStorage.setItem(LK, JSON.stringify(J.data)); } catch { /* plin */ } };
  J.load = force => {
    if (!force && J.loaded && Date.now() - J.loaded < 30000) return Promise.resolve(J.get());
    if (J.loading) return J.loading;
    J.loading = (async () => {
      try {
        const r = await fetch(fileUrl(PATH) + '&_=' + Date.now(), { cache: 'no-store' });
        if (r.ok) {
          const j = await r.json();
          if (j && typeof j === 'object' && (!J.data || !J.data._t || (j._t || 0) >= J.data._t)) { J.data = Object.assign(jdef(), j); jcache(); J.subs.forEach(f => f()); }
          else if (J.data && J.data._t > (j?._t || 0)) J.save();
        } else if (r.status === 404 && J.data && J.data._t) J.save();
      } catch { /* fără rețea: rămâne cache-ul */ }
      J.loaded = Date.now(); J.loading = null; return J.get();
    })();
    return J.loading;
  };
  let jt = 0, jbusy = false;
  async function jflush() {
    if (jbusy) { jt = setTimeout(jflush, 600); return; }
    jbusy = true; jt = 0;
    try {
      await api('/mkdir', { json: { path: '/.mozaic' } }).catch(() => {});
      await api('/file?path=' + encodeURIComponent(PATH), { method: 'PUT', body: JSON.stringify(J.data) });
    } catch { toast('Nu s-a putut salva jurnalul'); }
    jbusy = false;
  }
  J.save = () => { J.get()._t = Date.now(); jcache(); J.subs.forEach(f => f()); clearTimeout(jt); jt = setTimeout(jflush, 500); };
  addEventListener('pagehide', () => { if (jt) { clearTimeout(jt); jflush(); } });

  // statistici din jurnal
  const sumSec = (from, to = Infinity) => J.get().log.reduce((a, e) => a + (e.ts >= from && e.ts < to ? e.sec : 0), 0);
  const pomToday = () => { const t0 = todayStart(); return J.get().log.filter(e => e.ts >= t0 && e.k === 'p' && e.full).length; };
  function lastDays(n) {
    const out = [], t0 = todayStart();
    for (let i = n - 1; i >= 0; i--) { const a = new Date(t0); a.setDate(a.getDate() - i); const b = new Date(a); b.setDate(b.getDate() + 1); out.push({ d: a, min: sumSec(a.getTime(), b.getTime()) / 60 }); }
    return out;
  }
  function streak() {
    const days = new Set(J.get().log.filter(e => e.sec >= 60).map(e => e.day));
    const d = new Date(); d.setHours(12, 0, 0, 0);
    if (!days.has(iso(d))) d.setDate(d.getDate() - 1);
    let n = 0; while (days.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ---------- setări ----------
  const SET = () => (prefs.concentrare_set = Object.assign({
    work: 25, short: 5, long: 15, every: 4, goal: 100,
    autoBreak: true, autoWork: false, snd: true, vib: true, wake: false, ambBreak: true,
    amb: false, vol: 0.7, mix: { ploaie: 0.6, maro: 0.35 },
  }, prefs.concentrare_set || {}));

  // ---------- starea cronometrului (persistentă) ----------
  // mode: 'pomo' | 'flux'; ph: 'work' | 'short' | 'long'; on: a pornit; t0: începutul fazei (corectat cu pauzele); pausedAt; n: pomodoro-uri în ciclu
  // seg: secunda din fază de la care a început sarcina curentă (schimbarea sarcinii în mijlocul fazei împarte timpul corect)
  const RK = 'mz-concentrare-run';
  let S = { mode: 'pomo', ph: 'work', on: false, t0: 0, pausedAt: 0, n: 0, task: null, seg: 0 };
  try { const c = JSON.parse(localStorage.getItem(RK) || 'null'); if (c && typeof c === 'object') S = Object.assign(S, c); } catch { /* stricat */ }
  const saveS = () => { try { localStorage.setItem(RK, JSON.stringify(S)); } catch { /* plin */ } };
  const isBreak = ph => ph === 'short' || ph === 'long';
  const phDur = (ph = S.ph) => (S.mode === 'flux' ? 0 : Math.max(1, +SET()[ph] || 1) * 60);
  const elapsed = (now = Date.now()) => (S.on ? ((S.pausedAt || now) - S.t0) / 1000 : 0);
  const running = () => S.on && !S.pausedAt;
  const PHN = { work: 'concentrare', short: 'pauză scurtă', long: 'pauză lungă' };
  const phName = () => (S.mode === 'flux' ? 'flux' : PHN[S.ph]);

  // ---------- sunet scurt, vibrație, ecran aprins ----------
  let AC = null;
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume().catch(() => {}); } catch { AC = null; } return AC; };
  function tone(f, d = .15, v = .22, at = 0) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .03);
  }
  function cue(kind) {
    const s = SET();
    if (s.snd) {
      if (kind === 'break') { tone(784, .25); tone(988, .25, .22, .2); tone(1175, .45, .2, .4); }
      else if (kind === 'work') { tone(1175, .2); tone(880, .35, .22, .18); }
      else tone(660, .12, .18);
    }
    if (s.vib) vibrate(kind === 'break' ? [120, 80, 120, 80, 240] : kind === 'work' ? [200, 100, 200] : 30);
  }
  const WL = { s: null, want: false };
  async function wakeOn() {
    WL.want = true;
    try { if (!WL.s && navigator.wakeLock && document.visibilityState === 'visible') { WL.s = await navigator.wakeLock.request('screen'); WL.s.addEventListener('release', () => { WL.s = null; }); } } catch { /* refuzat */ }
  }
  function wakeOff() { WL.want = false; try { WL.s?.release(); } catch { /* eliberat */ } WL.s = null; }
  const wakeSync = () => { if (running() && SET().wake) wakeOn(); else if (WL.want) wakeOff(); };

  // =====================================================================
  // SUNETE AMBIENTALE — puține noduri; zgomotele și evenimentele (picături, pocnituri, clinchete) sunt „coapte” în buffere
  // =====================================================================
  const AMB = { ctx: null, master: null, buf: {}, ch: {} };
  function actx() {
    if (!AMB.ctx) {
      const c = ac(); if (!c) return null;
      AMB.ctx = c; AMB.master = c.createGain(); AMB.master.gain.value = SET().vol; AMB.master.connect(c.destination);
    }
    if (AMB.ctx.state === 'suspended') AMB.ctx.resume().catch(() => {});
    return AMB.ctx;
  }
  // buffer care se repetă fără cusătură: se generează n+F eșantioane, iar ultimele F se suprapun lin peste început
  function seamless(c, sec, gen) {
    const n = Math.round(c.sampleRate * sec), F = Math.round(c.sampleRate * .25);
    const a = new Float32Array(n + F); gen(a, c.sampleRate);
    const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i < F ? a[i] * (i / F) + a[n + i] * (1 - i / F) : a[i];
    return b;
  }
  function noiseBuf(tip) {
    if (AMB.buf[tip]) return AMB.buf[tip];
    const c = AMB.ctx;
    const gens = {
      alb: a => { for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * .5; },
      roz: a => {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < a.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
          b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
          a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
        }
      },
      maro: a => { let l = 0; for (let i = 0; i < a.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; a[i] = l * 3.5; } },
      // picături: sinusoide scurte care coboară, la întâmplare
      picaturi: (a, sr) => {
        for (let k = 0; k < 170; k++) {
          const at = Math.floor(Math.random() * (a.length - sr * .1)), f = 1800 + Math.random() * 3200, len = Math.floor(sr * (.015 + Math.random() * .035)), A = .03 + Math.random() * .09;
          for (let i = 0; i < len; i++) { const t = i / sr; a[at + i] += Math.sin(2 * Math.PI * f * (1 - .4 * i / len) * t) * A * Math.exp(-i / len * 5); }
        }
      },
      // pocnituri de foc: rafale de zgomot foarte scurte, cu derivata (le face „sticloase”)
      pocnituri: (a, sr) => {
        const one = (at, len, A) => { let p = 0; for (let i = 0; i < len && at + i < a.length; i++) { const w = Math.random() * 2 - 1; a[at + i] += (w - p) * A * Math.exp(-i / len * 6); p = w; } };
        for (let k = 0; k < 60; k++) one(Math.floor(Math.random() * a.length * .97), Math.floor(sr * (.002 + Math.random() * .02)), .15 + Math.random() * .45);
        for (let k = 0; k < 5; k++) { const at = Math.floor(Math.random() * a.length * .9); for (let j = 0; j < 4; j++) one(at + Math.floor(Math.random() * sr * .08), Math.floor(sr * .01), .5 + Math.random() * .3); }
      },
      // cafenea: clinchete rare de ceșcuțe
      clinchete: (a, sr) => {
        for (let k = 0; k < 7; k++) {
          const at = Math.floor(Math.random() * (a.length - sr * .7)), f = 2400 + Math.random() * 1800, len = Math.floor(sr * .6), A = .025 + Math.random() * .03;
          for (let i = 0; i < len; i++) { const t = i / sr, e = Math.exp(-t * 9); a[at + i] += (Math.sin(2 * Math.PI * f * t) + .5 * Math.sin(2 * Math.PI * f * 2.76 * t)) * A * e; }
        }
      },
    };
    const sec = { alb: 6, roz: 8, maro: 8, picaturi: 7, pocnituri: 9, clinchete: 13 }[tip];
    return (AMB.buf[tip] = seamless(c, sec, gens[tip]));
  }
  const SND = {
    ploaie: { n: 'ploaie', ico: 'co_rain' },
    alb: { n: 'zgomot alb', ico: 'co_noise' },
    roz: { n: 'zgomot roz', ico: 'co_noise' },
    maro: { n: 'zgomot maro', ico: 'co_noise' },
    foc: { n: 'foc', ico: 'co_fire' },
    valuri: { n: 'valuri', ico: 'co_wave' },
    cafenea: { n: 'cafenea', ico: 'co_cup' },
  };
  // lanțul unui sunet: surse în buclă → filtre → câștigul canalului → master
  function buildCh(k) {
    const c = AMB.ctx, g = c.createGain(), nodes = [];
    g.gain.value = 0; g.connect(AMB.master);
    const loop = (tip, vol, filt, off = Math.random() * 4) => {
      const s = c.createBufferSource(); s.buffer = noiseBuf(tip); s.loop = true;
      const gg = c.createGain(); gg.gain.value = vol;
      let cur = s;
      if (filt) { const f = c.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1]; if (filt[2]) f.Q.value = filt[2]; cur.connect(f); cur = f; nodes.push(f); }
      cur.connect(gg); gg.connect(g); s.start(0, off % (s.buffer.duration - .1));
      nodes.push(s, gg); return gg;
    };
    const lfo = (hz, depth, param) => { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = hz; og.gain.value = depth; o.connect(og); og.connect(param); o.start(); nodes.push(o, og); };
    if (k === 'ploaie') { loop('roz', .55, ['lowpass', 2200, .7]); loop('picaturi', .9); }
    else if (k === 'alb') loop('alb', .35);
    else if (k === 'roz') loop('roz', .8);
    else if (k === 'maro') loop('maro', .9);
    else if (k === 'foc') { loop('maro', .8, ['lowpass', 650]); loop('pocnituri', .7, ['highpass', 900]); }
    else if (k === 'valuri') { const w = loop('roz', .42, ['lowpass', 850, .5]); lfo(.085, .34, w.gain); loop('maro', .3, ['lowpass', 320]); }
    else if (k === 'cafenea') { const m = loop('roz', .55, ['bandpass', 420, .7]); lfo(.23, .18, m.gain); loop('maro', .35, ['lowpass', 260]); loop('clinchete', .8); }
    return { g, nodes, stopT: 0 };
  }
  function chStop(ch) { for (const n of ch.nodes) { try { n.stop?.(); } catch { /* deja oprit */ } try { n.disconnect(); } catch { /* deconectat */ } } try { ch.g.disconnect(); } catch { /* deconectat */ } }
  // aduce sunetele la starea dorită, cu tranziții line (fără să refacă lanțurile care merg deja)
  function ambSync() {
    const s = SET();
    const want = s.amb && !(s.ambBreak && (isBreak(S.ph) && S.mode === 'pomo' || (S.on && S.pausedAt)));
    if (!want && !AMB.ctx) return;
    const c = want ? actx() : AMB.ctx; if (!c) return;
    const t = c.currentTime;
    AMB.master.gain.setTargetAtTime(s.vol, t, .15);
    for (const k of Object.keys(SND)) {
      const v = want ? +(s.mix[k] || 0) : 0;
      let ch = AMB.ch[k];
      if (v > 0 && !ch) ch = AMB.ch[k] = buildCh(k);
      if (!ch) continue;
      clearTimeout(ch.stopT); ch.stopT = 0;
      ch.g.gain.cancelScheduledValues(t); ch.g.gain.setValueAtTime(ch.g.gain.value, t);
      ch.g.gain.setTargetAtTime(v, t, v > 0 ? .7 : .5);
      if (v === 0) ch.stopT = setTimeout(() => { if (AMB.ch[k] === ch) { chStop(ch); delete AMB.ch[k]; } }, 3000);
    }
    st0?.ambUi?.();
  }
  const ambPlaying = () => Object.keys(AMB.ch).some(k => AMB.ch[k] && !AMB.ch[k].stopT);
  function ambKill() { for (const k of Object.keys(AMB.ch)) { clearTimeout(AMB.ch[k].stopT); chStop(AMB.ch[k]); delete AMB.ch[k]; } }

  // =====================================================================
  // MOTORUL — după Date.now(); recuperează fazele trecute cât pagina a stat în fundal
  // =====================================================================
  let iv = 0, endT = 0, st0 = null;
  function schedule() {
    clearInterval(iv); clearTimeout(endT); iv = 0; endT = 0;
    if (!running()) return;
    iv = setInterval(tick, 1000);
    if (S.mode === 'pomo') endT = setTimeout(tick, Math.max(50, (S.t0 + phDur() * 1000) - Date.now() + 30));
  }
  // trece în jurnal segmentul curent (de la S.seg până la `upTo` secunde din fază)
  function logWork(upTo, full) {
    const sec = upTo - (S.seg || 0), start = S.t0 + (S.seg || 0) * 1000;
    S.seg = 0;
    if (sec < 60 && !full) return 0;
    const d = J.get();
    d.log.push({ ts: start, day: dayOf(start), sec: Math.round(sec), k: S.mode === 'flux' ? 'f' : 'p', full: full ? 1 : 0, t: S.task?.t || '', ...(S.task?.id ? { id: S.task.id } : {}) });
    if (d.log.length > 5000) d.log = d.log.slice(-5000);
    J.save();
    return sec;
  }
  function tick() {
    if (!running() || S.mode !== 'pomo') { paint(); return; }
    const now = Date.now();
    let ended = null, changed = false, endedAt = 0;
    while (S.on && !S.pausedAt && now >= S.t0 + phDur() * 1000) {
      const endAt = S.t0 + phDur() * 1000, was = S.ph;
      if (was === 'work') { logWork(phDur(), true); S.n++; S.ph = S.n % Math.max(1, SET().every) === 0 ? 'long' : 'short'; }
      else { S.ph = 'work'; if (was === 'long') S.n = 0; }
      ended = was; changed = true; endedAt = endAt; S.seg = 0;
      const auto = S.ph === 'work' ? SET().autoWork : SET().autoBreak;
      if (auto) S.t0 = endAt; else { S.on = false; S.t0 = 0; }
    }
    if (changed) {
      saveS();
      const late = now - endedAt > 60000;    // faza s-a terminat demult (pagina a stat în fundal): fără sunet întârziat
      if (!late) cue(ended === 'work' ? 'break' : 'work');
      if (document.hidden || !st0?.vis) {
        notify(ended === 'work' ? 'Pomodoro terminat' : 'Pauza s-a terminat',
          ended === 'work' ? (S.on ? 'A început ' + PHN[S.ph] + '.' : 'E timpul pentru ' + PHN[S.ph] + '.') + (pomToday() ? ' Azi: ' + pomToday() + ' pomodoro.' : '')
            : (S.on ? 'Înapoi la lucru' : 'Pornește următorul pomodoro') + (S.task?.t ? ': ' + S.task.t : '.'));
      }
      ambSync(); wakeSync(); schedule(); paintAll(); tilesNow();
      return;
    }
    paint();
  }
  function start() {
    ac();   // deblochează sunetul în gestul utilizatorului
    const now = Date.now();
    if (S.on && S.pausedAt) { S.t0 += now - S.pausedAt; S.pausedAt = 0; }
    else if (!S.on) { S.on = true; S.t0 = now; S.pausedAt = 0; S.seg = 0; }
    saveS(); ambSync(); wakeSync(); schedule(); paintAll(); tilesNow();
  }
  function pause() {
    if (!running()) return;
    S.pausedAt = Date.now(); saveS(); ambSync(); wakeSync(); schedule(); paintAll(); tilesNow();
  }
  // oprește faza curentă: lucrul făcut (≥ 1 min) se trece în jurnal
  function stop() {
    if (S.on && (S.mode === 'flux' || S.ph === 'work')) {
      const sec = logWork(elapsed(), false);
      if (sec) toast(minTxt(sec / 60) + ' trecute în jurnal');
    }
    S.on = false; S.t0 = 0; S.pausedAt = 0; S.seg = 0;
    if (S.mode === 'pomo' && isBreak(S.ph)) { if (S.ph === 'long') S.n = 0; S.ph = 'work'; }
    saveS(); ambSync(); wakeSync(); schedule(); paintAll(); tilesNow();
  }
  // sari la faza următoare (lucrul parțial ≥ 1 min se trece în jurnal, fără să numere ca pomodoro)
  function skip() {
    if (S.mode !== 'pomo') return;
    const wasOn = S.on && !S.pausedAt;
    if (S.on && S.ph === 'work') logWork(elapsed(), false);
    if (S.ph === 'work') S.ph = (S.n + 1) % Math.max(1, SET().every) === 0 ? 'long' : 'short';
    else { if (S.ph === 'long') S.n = 0; S.ph = 'work'; }
    S.on = wasOn; S.t0 = Date.now(); S.pausedAt = 0; S.seg = 0;
    saveS(); ambSync(); wakeSync(); schedule(); paintAll(); tilesNow();
  }
  function setMode(m) {
    if (S.mode === m) return;
    if (S.on) { toast('Oprește întâi cronometrul'); return; }
    S.mode = m; S.ph = 'work'; saveS(); ambSync(); paintAll(); tilesNow();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (WL.want) wakeOn();
    if (S.on) tick();    // recuperează imediat timpul petrecut în fundal
  });

  // =====================================================================
  // SARCINI (/.mozaic/sarcini.json) — doar citire; „gata” rescrie lista păstrând toate câmpurile
  // =====================================================================
  const SK = '/.mozaic/sarcini.json', SKL = 'mz-cache-concentrare-sarcini';
  let SAR = null;
  try { SAR = JSON.parse(localStorage.getItem(SKL) || 'null'); } catch { SAR = null; }
  async function readTasks() {
    const r = await fetch(fileUrl(SK) + '&_=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) return [];
    if (!r.ok) throw new Error('sarcinile nu s-au putut citi');
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('format necunoscut');
    return j;
  }
  async function loadTasks() {
    try { const l = await readTasks(); SAR = l.filter(t => t && !t.gata).map(t => ({ id: t.id, titlu: t.titlu, prioritate: t.prioritate, termen: t.termen, categorie: t.categorie })); try { localStorage.setItem(SKL, JSON.stringify(SAR)); } catch { /* plin */ } } catch { /* rămâne cache-ul */ }
    return SAR || [];
  }
  async function markDone() {
    const tk = S.task; if (!tk?.id) return;
    if (!await confirmBox('Sarcină terminată?', '„' + tk.t + '” se bifează ca finalizată în Sarcini.', 'gata')) return;
    try {
      const list = await readTasks();     // citire proaspătă: nu pierdem ce s-a schimbat între timp
      const it = list.find(x => x && x.id === tk.id);
      if (!it) { toast('Sarcina nu mai există în listă'); return; }
      if (!it.gata) {
        it.gata = true;
        await api('/file?path=' + encodeURIComponent(SK), { method: 'PUT', body: JSON.stringify(list) });
      }
      splitSeg();
      S.task = null; saveS();
      SAR = (SAR || []).filter(x => x.id !== tk.id); try { localStorage.setItem(SKL, JSON.stringify(SAR)); } catch { /* plin */ }
      toast('Bifată: ' + tk.t); paintAll(); tilesNow();
    } catch (e) { toast('Nu s-a putut salva: ' + e.message); }
  }
  // sarcina se schimbă în mijlocul lucrului: timpul de până acum (≥ 1 min) rămâne la sarcina veche; faza merge mai departe
  function splitSeg() {
    if (!S.on || (S.mode === 'pomo' && S.ph !== 'work')) return;
    const el = elapsed();
    if (el - (S.seg || 0) >= 60) { logWork(el, false); S.seg = el; }
  }
  const PRI = { mare: 0, 'normală': 1, 'mică': 2 };
  function pickTask() {
    dialog((box, close) => {
      const list = h('div', { class: 'co-pick' });
      const inp = h('input', { class: 'field', placeholder: 'scrie o sarcină liberă…', value: S.task && !S.task.id ? S.task.t : '' });
      const choose = t => { if ((S.task?.t || '') !== (t?.t || '')) splitSeg(); S.task = t; saveS(); close(); paintAll(); tilesNow(); };
      const useFree = () => { const v = inp.value.trim(); if (!v) { anim.shake(inp); return; } choose({ t: v.slice(0, 120) }); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') useFree(); });
      const row = (t1, t2, on, run, cls = '') => h('button', { class: 'co-pr' + (on ? ' on' : '') + cls, onclick: run }, h('span', { class: 't1' }, t1), t2 ? h('span', { class: 't2' }, t2) : null);
      const fill = tasks => {
        const today = iso(new Date());
        const act = [...tasks].sort((a, b) => (PRI[a.prioritate] ?? 1) - (PRI[b.prioritate] ?? 1) || ((a.termen || '9') < (b.termen || '9') ? -1 : 1));
        const free = [...new Set(J.get().log.slice(-300).reverse().filter(e => e.t && !e.id).map(e => e.t))].slice(0, 6);
        list.replaceChildren(
          row('fără sarcină', '', !S.task, () => choose(null)),
          h('div', { class: 'co-h' }, 'din Sarcini' + (act.length ? ' · ' + act.length : '')),
          ...(act.length ? act.map(t => row(t.titlu, [t.prioritate === 'mare' ? 'prioritate mare' : '', t.termen ? (t.termen < today ? 'întârziată · ' : t.termen === today ? 'azi · ' : '') + t.termen.slice(8, 10) + '.' + t.termen.slice(5, 7) : '', t.categorie || ''].filter(Boolean).join(' · '), S.task?.id === t.id, () => choose({ t: t.titlu, id: t.id }), t.prioritate === 'mare' ? ' hi' : '')) : [h('div', { class: 'co-empty' }, 'Nicio sarcină activă.')]),
          ...(free.length ? [h('div', { class: 'co-h' }, 'recente, libere'), ...free.map(t => row(t, '', S.task && !S.task.id && S.task.t === t, () => choose({ t })))] : []));
      };
      box.append(h('h3', {}, 'la ce lucrezi?'), h('div', { class: 'co-free' }, inp, h('button', { class: 'btn acc', onclick: useFree }, 'ok')), list);
      fill(SAR || []);
      if (!SAR) list.prepend(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      loadTasks().then(t => { if (list.isConnected) fill(t); });
    });
  }

  // =====================================================================
  // CSS
  // =====================================================================
  document.head.append(h('style', {}, `
.co-now { min-height: 100%; display: flex; flex-direction: column; gap: 6px; box-sizing: border-box; padding-bottom: 6px; }
.co-top { display: flex; gap: 6px; align-items: center; }
.co-chips { display: flex; gap: 4px; }
.co-chips button { min-height: 36px; padding: 0 12px; border: 1.5px solid var(--line); color: inherit; font-size: 13.5px; }
.co-chips button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.co-top .ph { margin-left: auto; font-size: 12px; color: var(--sub); text-align: right; line-height: 1.2; }
.co-top .ph b { display: block; color: var(--accent); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; font-size: 11.5px; }
.co-now.brk .co-top .ph b { color: var(--fg); }
.co-task { display: flex; align-items: center; gap: 4px; min-height: 48px; background: var(--panel); border-left: 3px solid var(--accent); }
.co-task .sel { flex: 1; min-width: 0; text-align: left; color: inherit; padding: 4px 10px; min-height: 48px; display: flex; flex-direction: column; justify-content: center; }
.co-task .l { font-size: 11px; color: var(--sub); }
.co-task .v { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.co-task .v.none { color: var(--sub); font-style: italic; }
.co-task .ok { width: 48px; height: 48px; flex: none; display: grid; place-items: center; color: var(--accent); }
.co-task .ok svg { width: 24px; height: 24px; stroke-width: 2.4; }
.co-ringw { position: relative; flex: 1; min-height: 190px; display: grid; place-items: center; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.co-ringw svg { width: min(94vw, 56vh, 460px); height: auto; transform: rotate(-90deg); display: block; }
.co-ringw circle { fill: none; stroke-width: 3; }
.co-ringw .bg { stroke: var(--line); }
.co-ringw .fg { stroke: var(--accent); }
.co-now.brk .co-ringw .fg { stroke: var(--fg); opacity: .7; }
.co-ringw .tm { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; }
.co-ringw .tm b { font-size: min(100px, 24vw); font-weight: 200; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.co-ringw .tm span { font-size: 12px; color: var(--sub); margin-top: 6px; }
.co-now.paused .co-ringw .tm b { opacity: .45; }
.co-dots { display: flex; justify-content: center; gap: 6px; min-height: 8px; }
.co-dots i { width: 8px; height: 8px; border: 1.5px solid var(--sub); box-sizing: border-box; }
.co-dots i.on { background: var(--accent); border-color: var(--accent); }
.co-ctl { display: flex; justify-content: center; align-items: center; gap: 26px; }
.co-ctl button { width: 56px; height: 56px; border: 2px solid var(--fg); border-radius: 50%; display: grid; place-items: center; color: var(--fg); transition: transform .1s; }
.co-ctl button.main { width: 76px; height: 76px; background: var(--accent); border-color: var(--accent); color: #fff; }
.co-ctl button:active { transform: scale(.92); }
.co-ctl button:disabled { opacity: .3; }
.co-ctl svg { width: 24px; height: 24px; }
.co-day { display: grid; gap: 3px; font-size: 12px; color: var(--sub); }
.co-day .r { display: flex; justify-content: space-between; gap: 8px; }
.co-day .r b { color: var(--fg); font-weight: 400; }
.co-bar { height: 4px; background: var(--line); overflow: hidden; }
.co-bar i { display: block; height: 100%; background: var(--accent); transform-origin: left; transition: transform .5s cubic-bezier(.2,.8,.2,1); }
.co-qa { display: flex; gap: 6px; }
.co-qa button { flex: 1; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px; border: 1.5px solid var(--line); color: inherit; font-size: 13px; min-width: 0; }
.co-qa button svg { width: 18px; height: 18px; flex: none; }
.co-qa button.on { border-color: var(--accent); color: var(--accent); }
.co-qa button span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* sunete */
.co-h { font-size: 12px; opacity: .6; margin: 10px 0 4px; text-transform: lowercase; letter-spacing: .03em; }
.co-sn { display: grid; gap: 2px; }
.co-sr { display: grid; grid-template-columns: 44px 1fr 42px; align-items: center; gap: 8px; min-height: 48px; }
.co-sr .sq { width: 44px; height: 44px; display: grid; place-items: center; border: 1.5px solid var(--line); color: inherit; }
.co-sr .sq svg { width: 22px; height: 22px; }
.co-sr.on .sq { background: var(--accent); border-color: var(--accent); color: #fff; }
.co-sr .nm { font-size: 14px; display: grid; gap: 0; }
.co-sr .nm small { font-size: 11px; color: var(--sub); }
.co-sr .pc { font-size: 12px; color: var(--sub); text-align: right; font-variant-numeric: tabular-nums; }
.co-rng { width: 100%; height: 28px; margin: 0; accent-color: var(--accent); }
.co-mst { display: grid; grid-template-columns: auto 1fr 42px; gap: 10px; align-items: center; min-height: 44px; }
.co-mst > span:first-child { font-size: 14px; }
.co-pre { display: flex; flex-wrap: wrap; gap: 6px; }
.co-pre button { min-height: 40px; padding: 0 12px; border: 1.5px solid var(--line); color: inherit; font-size: 13.5px; }
.co-pre button:active { background: var(--accent); color: #fff; }
.co-tg { display: flex; align-items: center; gap: 12px; min-height: 46px; width: 100%; text-align: left; color: inherit; }
.co-tg span { flex: 1; font-size: 14.5px; }
.co-tg span small { display: block; font-size: 11.5px; color: var(--sub); }
.co-big { width: 100%; min-height: 50px; font-size: 16px; display: flex; align-items: center; justify-content: center; gap: 8px; }
.co-big svg { width: 20px; height: 20px; }
/* statistici */
.co-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.co-card { background: var(--panel); padding: 7px 9px; border-left: 3px solid var(--accent); min-width: 0; }
.co-card .v { font-size: 25px; font-weight: 200; line-height: 1.1; white-space: nowrap; }
.co-card .v small { font-size: 11.5px; opacity: .7; margin-left: 3px; }
.co-card .l { font-size: 11px; opacity: .65; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.co-goal { background: var(--panel); padding: 8px 10px; margin-top: 6px; display: grid; gap: 5px; }
.co-goal .r { display: flex; justify-content: space-between; align-items: center; font-size: 13px; gap: 8px; }
.co-goal .r button { color: var(--accent); font-size: 13px; min-height: 36px; padding: 0 4px; }
.co-chart { background: var(--panel); padding: 8px 8px 2px; }
.co-chart svg { display: block; width: 100%; height: auto; }
.co-chart text { fill: var(--sub); font-size: 9px; }
.co-chart rect.b { fill: var(--accent); transform-origin: 50% 100%; transform-box: fill-box; animation: co-grow .5s cubic-bezier(.2,.8,.2,1) both; }
.co-chart line { stroke: var(--fg); stroke-dasharray: 3 3; opacity: .45; }
@keyframes co-grow { from { transform: scaleY(0); } }
.co-top5 { display: grid; gap: 4px; }
.co-t5 { display: grid; grid-template-columns: 1fr auto; gap: 1px 10px; font-size: 13.5px; }
.co-t5 span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.co-t5 span:nth-child(2) { color: var(--sub); font-size: 12px; }
.co-t5 .co-bar { grid-column: 1 / -1; height: 3px; }
.co-log div { display: flex; gap: 8px; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
.co-log div span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.co-log div span:last-child { white-space: nowrap; color: var(--sub); }
.co-empty { font-size: 13px; color: var(--sub); padding: 8px 0; }
/* alegerea sarcinii */
.co-free { display: flex; gap: 6px; margin-bottom: 6px; }
.co-free .field { flex: 1; min-width: 0; min-height: 44px; box-sizing: border-box; }
.co-free .btn { min-width: 56px; }
.co-pick { max-height: 52vh; overflow-y: auto; display: grid; gap: 2px; margin: 0 -4px; padding: 0 4px; }
.co-pr { display: flex; flex-direction: column; justify-content: center; text-align: left; min-height: 46px; padding: 3px 10px; color: inherit; border-left: 3px solid transparent; }
.co-pr.on { border-left-color: var(--accent); background: var(--panel); }
.co-pr.hi .t1::before { content: '! '; color: #e81123; font-weight: 700; }
.co-pr .t1 { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.co-pr .t2 { font-size: 11.5px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.co-pr:active { opacity: .6; }
/* setări */
.co-set { display: grid; gap: 2px; max-height: 66vh; overflow-y: auto; margin: 0 -4px; padding: 0 4px; }
.co-step { display: flex; align-items: center; gap: 6px; min-height: 46px; }
.co-step > span { flex: 1; font-size: 14.5px; }
.co-step button { width: 44px; height: 44px; border: 1.5px solid var(--line); color: inherit; font-size: 20px; line-height: 1; }
.co-step b { min-width: 58px; text-align: center; font-weight: 400; font-size: 15px; font-variant-numeric: tabular-nums; }
/* ecran calm (OLED) */
.co-calm { position: absolute; inset: 0; z-index: 30; background: #000; color: #8a8a8a; display: grid; place-items: center; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.co-calm .in { text-align: center; transition: transform 1.2s ease; }
.co-calm b { display: block; font-size: 92px; font-weight: 200; line-height: 1; font-variant-numeric: tabular-nums; }
.co-calm span { display: block; font-size: 12px; color: #4a4a4a; margin-top: 10px; letter-spacing: .05em; }
.co-calm.paused b { opacity: .45; }
/* plăci */
.tile .co-w { position: absolute; inset: 0; padding: 8px 10px 26px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px; text-align: left; overflow: hidden; }
.tile .co-w .big { font-size: 40px; font-variant-numeric: tabular-nums; line-height: 1.05; }
.tile .co-w .tt { font-size: calc(var(--t-big, 44px) * .9); font-weight: 300; line-height: 1.05; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tile .co-w .big small { font-size: 13px; margin-left: 4px; font-weight: 400; }
.tile .co-w .sp { flex: 1; min-height: 0; }
.tile .co-w .tsk { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .92; }
.tile .co-w .bar { margin-top: 3px; }
.tile .co-w .row { display: flex; gap: 12px; align-items: flex-end; flex: 1; min-height: 0; }
.tile .co-w .row > div:first-child { flex: none; }
.tile .co-w .bars { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; }
.tile .co-w .bars .dl { display: flex; justify-content: space-between; font-size: 10px; opacity: .8; padding: 0 2px; }
`));

  // =====================================================================
  // INTERFAȚA
  // =====================================================================
  const RC = 2 * Math.PI * 56;
  function buildNow(st) {
    const q = s => st.now.querySelector(s);
    st.now = h('div', { class: 'co-now' },
      h('div', { class: 'co-top' },
        h('div', { class: 'co-chips' },
          h('button', { class: 'm-pomo', onclick: () => setMode('pomo') }, 'pomodoro'),
          h('button', { class: 'm-flux', onclick: () => setMode('flux') }, 'flux')),
        h('div', { class: 'ph' }, h('b', {}), h('span', {}))),
      h('div', { class: 'co-task' },
        h('button', { class: 'sel', onclick: pickTask }, h('span', { class: 'l' }, 'sarcina curentă'), h('span', { class: 'v' })),
        h('button', { class: 'ok', 'aria-label': 'marchează sarcina ca gata', html: ic('co_chk', ''), onclick: markDone })),
      h('div', { class: 'co-ringw', title: 'atingere lungă: ecran calm' },
        h('div', { style: { display: 'contents' }, html: `<svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="56"/><circle class="fg" cx="60" cy="60" r="56" stroke-dasharray="${RC.toFixed(2)}" stroke-dashoffset="${RC.toFixed(2)}"/></svg>` }),
        h('div', { class: 'tm' }, h('b', {}, ''), h('span', {}, ''))),
      h('div', { class: 'co-dots' }),
      h('div', { class: 'co-ctl' },
        h('button', { class: 'c-stop', 'aria-label': 'oprește', html: ic('co_stop', ''), onclick: () => stop() }),
        h('button', { class: 'main c-go', 'aria-label': 'pornește', html: ic('play', ''), onclick: () => (running() ? pause() : start()) }),
        h('button', { class: 'c-skip', 'aria-label': 'sari la faza următoare', html: ic('co_skip', ''), onclick: () => skip() })),
      h('div', { class: 'co-day' },
        h('div', { class: 'r' }, h('span', { class: 'a' }), h('span', { class: 'g' })),
        h('div', { class: 'co-bar' }, h('i'))),
      h('div', { class: 'co-qa' },
        h('button', { class: 'q-amb', onclick: () => { const s = SET(); s.amb = !s.amb; savePrefs(); ambSync(); } }, h('span', { html: ic('co_snd', '') }), h('span', { class: 'tx' }, 'sunete')),
        h('button', { class: 'q-calm', onclick: () => calm(st) }, h('span', { html: ic('co_moon', '') }), h('span', {}, 'ecran calm')),
        h('button', { class: 'q-wake', onclick: () => { const s = SET(); s.wake = !s.wake; savePrefs(); wakeSync(); paintAll(); toast(s.wake ? 'ecranul rămâne aprins cât rulează' : 'ecranul se poate stinge'); } }, h('span', { html: ic('sun2', '') }), h('span', {}, 'aprins'))));
    st.u = { pomo: q('.m-pomo'), flux: q('.m-flux'), phB: q('.ph b'), phS: q('.ph span'), taskV: q('.co-task .v'), ok: q('.co-task .ok'), fg: q('.fg'), tb: q('.tm b'), ts: q('.tm span'), dots: q('.co-dots'), go: q('.c-go'), stop: q('.c-stop'), skip: q('.c-skip'), dA: q('.co-day .a'), dG: q('.co-day .g'), dBar: q('.co-day .co-bar i'), amb: q('.q-amb'), ambTx: q('.q-amb .tx'), wake: q('.q-wake'), ring: q('.co-ringw') };
    longPress(st.u.ring, () => { vibrate(20); calm(st); });
    st.ambUi = () => {
      const on = SET().amb, mixN = Object.keys(SND).filter(k => SET().mix[k] > 0);
      st.u.amb.classList.toggle('on', on);
      st.u.amb.firstChild.innerHTML = ic(on ? 'co_snd' : 'co_mute', '');
      st.u.ambTx.textContent = on ? (mixN.length ? mixN.map(k => SND[k].n.replace('zgomot ', '')).join(' + ') : 'fără sunete') : 'sunete';
      st.snd?.querySelector('.co-master')?.classList.toggle('on', on);
      const mb = st.snd?.querySelector('.co-big'); if (mb) mb.lastChild.textContent = on ? 'oprește sunetele' : 'pornește sunetele';
    };
    return st.now;
  }
  // inelul: o singură tranziție CSS pe toată faza, nu o actualizare la fiecare secundă
  function ringTo(st) {
    const fg = st.u.fg, dur = S.mode === 'flux' ? 3600 : phDur();
    let el = elapsed(); if (S.mode === 'flux') el %= 3600;
    fg.style.transition = 'none';
    const f = S.on ? Math.min(1, el / dur) : 0;
    fg.style.strokeDashoffset = (RC * (1 - f)).toFixed(2);
    if (!running() || f >= 1 || !st.vis) return;
    fg.getBoundingClientRect();
    fg.style.transition = `stroke-dashoffset ${(dur - el).toFixed(2)}s linear`;
    fg.style.strokeDashoffset = '0';
  }
  const timeTxt = () => (S.mode === 'flux' ? mmss(elapsed()) : mmss(S.on ? Math.ceil(phDur() - elapsed() - 1e-6) : phDur()));
  // pictare ieftină: doar textele care se schimbă (la fiecare secundă)
  function paint() {
    const st = st0;
    if (st?.vis && st.u) {
      const t = timeTxt();
      if (st.u.tb.textContent !== t) st.u.tb.textContent = t;
    }
    if (st?.calmEl) { const t = timeTxt(); const b = st.calmEl.querySelector('b'); if (b.textContent !== t) b.textContent = t; }
  }
  // pictare completă (la schimbarea stării)
  function paintAll() {
    const st = st0; if (!st?.u || !st.vis) { paint(); return; }
    const u = st.u, s = SET(), brk = S.mode === 'pomo' && isBreak(S.ph);
    st.now.classList.toggle('brk', brk); st.now.classList.toggle('paused', !!(S.on && S.pausedAt));
    u.pomo.classList.toggle('on', S.mode === 'pomo'); u.flux.classList.toggle('on', S.mode === 'flux');
    u.phB.textContent = phName();
    u.phS.textContent = S.mode === 'flux' ? 'fără limită' : `${s.work}/${s.short}/${s.long} min`;
    u.taskV.textContent = S.task?.t || 'atinge ca să alegi';
    u.taskV.classList.toggle('none', !S.task);
    u.ok.style.visibility = S.task?.id ? 'visible' : 'hidden';
    u.tb.textContent = timeTxt();
    u.ts.textContent = !S.on ? (S.mode === 'flux' ? 'cronometru crescător' : brk ? 'apasă ▶ pentru pauză' : 'gata de start') : S.pausedAt ? 'în pauză' : S.mode === 'flux' ? 'în flux' : 'se termină la ' + new Date(S.t0 + phDur() * 1000).toTimeString().slice(0, 5);
    const ev = Math.max(1, s.every), inC = S.n % ev;
    u.dots.replaceChildren(...(S.mode === 'pomo' ? Array.from({ length: ev }, (_, i) => h('i', { class: i < inC || (S.ph === 'long' && S.n && inC === 0) ? 'on' : '' })) : []));
    u.go.innerHTML = ic(running() ? 'pause' : 'play', ''); u.go.setAttribute('aria-label', running() ? 'pauză' : 'pornește');
    u.stop.disabled = !S.on; u.skip.disabled = S.mode !== 'pomo';
    const min = sumSec(todayStart()) / 60 + (S.on && (S.mode === 'flux' || S.ph === 'work') ? elapsed() / 60 : 0), pt = pomToday();
    u.dA.innerHTML = `azi <b>${pt}</b> pomodoro · <b>${minTxt(min)}</b>`;
    u.dG.textContent = `obiectiv ${minTxt(s.goal)}` + (min >= s.goal ? ' ✓' : '');
    u.dBar.style.transform = `scaleX(${Math.min(1, min / Math.max(1, s.goal)).toFixed(3)})`;
    u.wake.classList.toggle('on', !!s.wake);
    st.ambUi();
    ringTo(st);
    if (st.calmEl) { st.calmEl.classList.toggle('paused', !!(S.on && S.pausedAt)); st.calmEl.querySelector('span').textContent = phName() + (S.on && S.pausedAt ? ' · în pauză' : ''); }
    paint();
  }

  // ecran calm: doar timpul, negru (OLED); se mută puțin în fiecare minut ca să nu „ardă” pixelii
  function calm(st) {
    if (st.calmEl) return;
    const el = h('div', { class: 'co-calm', onclick: () => close() }, h('div', { class: 'in' }, h('b', {}, timeTxt()), h('span', {}, phName())));
    const close = () => { if (!st.calmEl) return; clearInterval(st.calmMv); st.calmEl = null; popStack(el); el.remove(); };
    st.calmEl = el; st.el.append(el);
    pushStack(el, () => { clearInterval(st.calmMv); st.calmEl = null; el.remove(); });
    const inn = el.firstChild;
    st.calmMv = setInterval(() => { inn.style.transform = `translate(${(Math.random() * 40 - 20).toFixed(0)}px, ${(Math.random() * 80 - 40).toFixed(0)}px)`; }, 60000);
    if (SET().wake && running()) wakeOn();
    paintAll();
  }

  function buildSnd(st) {
    const box = h('div', { style: { paddingBottom: '20px' } });
    const s = SET();
    const pct = v => Math.round(v * 100) + '%';
    const master = h('input', { type: 'range', class: 'co-rng', min: 0, max: 1, step: .01, value: s.vol, 'aria-label': 'volum general' });
    const mpc = h('span', { class: 'pc', style: { fontSize: '12px', color: 'var(--sub)', textAlign: 'right' } }, pct(s.vol));
    master.oninput = () => { s.vol = +master.value; mpc.textContent = pct(s.vol); if (AMB.master) AMB.master.gain.setTargetAtTime(s.vol, AMB.ctx.currentTime, .08); };
    master.onchange = () => savePrefs();
    const rows = h('div', { class: 'co-sn' });
    const paintRows = () => rows.replaceChildren(...Object.keys(SND).map(k => {
      const v = +(s.mix[k] || 0), last = { v: v || .5 };
      const pc = h('span', { class: 'pc' }, v ? pct(v) : 'oprit');
      const r = h('div', { class: 'co-sr' + (v ? ' on' : '') });
      const rng = h('input', { type: 'range', class: 'co-rng', min: 0, max: 1, step: .01, value: v, 'aria-label': 'volum ' + SND[k].n });
      const setV = nv => { s.mix[k] = nv; if (!nv) delete s.mix[k]; else last.v = nv; pc.textContent = nv ? pct(nv) : 'oprit'; r.classList.toggle('on', nv > 0); };
      rng.oninput = () => { setV(+rng.value); if (!s.amb && +rng.value > 0) s.amb = true; ambSync(); };
      rng.onchange = () => savePrefs();
      r.append(h('button', { class: 'sq', 'aria-label': SND[k].n, html: ic(SND[k].ico, ''), onclick: () => { const nv = s.mix[k] > 0 ? 0 : last.v; setV(nv); rng.value = nv; if (nv && !s.amb) s.amb = true; savePrefs(); ambSync(); } }),
        h('div', { class: 'nm' }, h('span', {}, SND[k].n), rng), pc);
      return r;
    }));
    paintRows();
    const PRE = [['ploaie și maro', { ploaie: .6, maro: .35 }], ['cafenea ploioasă', { cafenea: .7, ploaie: .3 }], ['cabană', { foc: .7, ploaie: .35 }], ['mare', { valuri: .8 }], ['doar zgomot roz', { roz: .6 }]];
    const tg = (key, t1, t2) => { const t = h('div', { class: 'toggle' + (s[key] ? ' on' : '') }, h('i')); return h('button', { class: 'co-tg', onclick: () => { s[key] = !s[key]; t.classList.toggle('on', s[key]); savePrefs(); ambSync(); } }, h('span', {}, t1, t2 ? h('small', {}, t2) : null), t); };
    box.append(
      h('button', { class: 'btn acc co-big', onclick: () => { s.amb = !s.amb; savePrefs(); ambSync(); } }, h('span', { html: ic('co_snd', '') }), h('span', {}, '')),
      h('div', { class: 'co-h' }, 'amestec'), rows,
      h('div', { class: 'co-mst' }, h('span', {}, 'volum general'), master, mpc),
      h('div', { class: 'co-h' }, 'rapid'),
      h('div', { class: 'co-pre' }, ...PRE.map(([n, m]) => h('button', { onclick: () => { s.mix = { ...m }; s.amb = true; savePrefs(); paintRows(); ambSync(); } }, n))),
      h('div', { class: 'co-h' }, 'comportament'),
      tg('ambBreak', 'tac în pauze', 'se opresc lin în pauze și când oprești cronometrul'));
    st.snd = box;
    return box;
  }

  function paintStats(st) {
    const box = st.stats, s = SET(), log = J.get().log, t0 = todayStart();
    box.replaceChildren();
    const minToday = sumSec(t0) / 60, pt = pomToday(), sk = streak();
    box.append(h('div', { class: 'co-cards' },
      h('div', { class: 'co-card' }, h('div', { class: 'v' }, String(pt)), h('div', { class: 'l' }, 'pomodoro azi')),
      h('div', { class: 'co-card' }, h('div', { class: 'v' }, String(Math.round(minToday)), h('small', {}, 'min')), h('div', { class: 'l' }, 'concentrare azi')),
      h('div', { class: 'co-card' }, h('div', { class: 'v' }, String(sk), h('small', {}, sk === 1 ? 'zi' : 'zile')), h('div', { class: 'l' }, 'seria la rând'))));
    const bar = h('i', { style: { transform: 'scaleX(0)' } });
    box.append(h('div', { class: 'co-goal' },
      h('div', { class: 'r' }, h('span', {}, `obiectiv zilnic: ${minTxt(Math.min(minToday, s.goal))} din ${minTxt(s.goal)}` + (minToday >= s.goal ? ' ✓' : '')),
        h('button', { onclick: () => goalDlg(st) }, 'schimbă')),
      h('div', { class: 'co-bar' }, bar)));
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transform = `scaleX(${Math.min(1, minToday / Math.max(1, s.goal)).toFixed(3)})`; }));
    // 14 zile
    const D = lastDays(14), mx = Math.max(s.goal, 30, ...D.map(x => x.min)), W = 300, bw = W / 14, H = 92;
    let svg = `<svg viewBox="0 0 ${W} ${H + 24}">`;
    const gy = (H - s.goal / mx * (H - 12)).toFixed(1);
    D.forEach((x, i) => {
      const bh = x.min >= .5 ? Math.max(2, x.min / mx * (H - 12)) : 1, xx = i * bw + 3;
      svg += `<rect class="b" x="${xx.toFixed(1)}" y="${(H - bh).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${bh.toFixed(1)}" style="animation-delay:${i * 25}ms${x.min >= s.goal ? '' : x.min >= .5 ? ';opacity:.7' : ';opacity:.3'}"/>`;
      if (x.min >= 1) svg += `<text x="${(xx + (bw - 6) / 2).toFixed(1)}" y="${(H - bh - 3).toFixed(1)}" text-anchor="middle">${Math.round(x.min)}</text>`;
      svg += `<text x="${(xx + (bw - 6) / 2).toFixed(1)}" y="${H + 11}" text-anchor="middle">${ZI[x.d.getDay()]}</text>`;
      if (i % 2 === 1 || i === 13) svg += `<text x="${(xx + (bw - 6) / 2).toFixed(1)}" y="${H + 22}" text-anchor="middle">${i === 13 ? 'azi' : x.d.getDate()}</text>`;
    });
    svg += `<line x1="0" x2="${W}" y1="${gy}" y2="${gy}"/></svg>`;
    const tot14 = D.reduce((a, x) => a + x.min, 0);
    box.append(h('div', { class: 'co-h' }, `minute pe zi · ultimele 14 · ${minTxt(tot14)} în total · linia = obiectivul`), h('div', { class: 'co-chart', html: svg }));
    // pe sarcini (30 de zile)
    const since = t0 - 29 * 86400000, by = new Map();
    for (const e of log) if (e.ts >= since) { const k = e.t || '(fără sarcină)'; by.set(k, (by.get(k) || 0) + e.sec); }
    const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), tmx = top[0]?.[1] || 1;
    box.append(h('div', { class: 'co-h' }, 'pe sarcini · top 5, ultimele 30 de zile'));
    if (!top.length) box.append(h('div', { class: 'co-empty' }, 'Încă nimic. Pornește un pomodoro și alege sarcina la care lucrezi.'));
    else {
      const l = h('div', { class: 'co-top5' }, ...top.map(([t, sec]) => h('div', { class: 'co-t5' }, h('span', {}, t), h('span', {}, minTxt(sec / 60)), h('div', { class: 'co-bar' }, h('i', { style: { transform: `scaleX(${(sec / tmx).toFixed(3)})` } })))));
      box.append(l); anim.stagger(l);
    }
    box.append(h('div', { class: 'co-h' }, 'jurnal'));
    if (!log.length) box.append(h('div', { class: 'co-empty' }, 'Sesiunile terminate apar aici.'));
    else box.append(h('div', { class: 'co-log' }, ...log.slice(-40).reverse().map(e => {
      const d = new Date(e.ts);
      return h('div', {}, h('span', {}, (e.k === 'f' ? 'flux' : e.full ? 'pomodoro' : 'parțial') + (e.t ? ' · ' + e.t : '')),
        h('span', {}, (e.ts >= t0 ? 'azi' : d.getDate() + ' ' + MON[d.getMonth()]) + ' ' + d.toTimeString().slice(0, 5) + ' · ' + minTxt(e.sec / 60)));
    })));
  }
  function goalDlg(st) {
    dialog((box, close) => {
      const s = SET(); let g = s.goal;
      const b = h('b', {}, minTxt(g));
      const chg = d => { g = Math.max(15, Math.min(720, g + d)); b.textContent = minTxt(g); };
      box.append(h('h3', {}, 'obiectiv zilnic'),
        h('div', { class: 'co-step' }, h('span', {}, 'minute de concentrare'), h('button', { onclick: () => chg(-25) }, '−'), b, h('button', { onclick: () => chg(25) }, '+')),
        h('div', { class: 'sub', style: { fontSize: '12px' } }, 'în pași de 25 min (un pomodoro)'),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => { s.goal = g; savePrefs(); close(); paintStats(st); paintAll(); tilesNow(); } }, 'salvează'), h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }
  function settings(st) {
    dialog((box, close) => {
      const s = SET();
      const step = (key, txt, min, max, d, unit = 'min') => {
        const b = h('b', {}, s[key] + (unit ? ' ' + unit : ''));
        const chg = k => { s[key] = Math.max(min, Math.min(max, s[key] + k)); b.textContent = s[key] + (unit ? ' ' + unit : ''); savePrefs(); if (!S.on) paintAll(); };
        return h('div', { class: 'co-step' }, h('span', {}, txt), h('button', { 'aria-label': 'mai puțin', onclick: () => chg(-d) }, '−'), b, h('button', { 'aria-label': 'mai mult', onclick: () => chg(d) }, '+'));
      };
      const tg = (key, t1, t2) => { const t = h('div', { class: 'toggle' + (s[key] ? ' on' : '') }, h('i')); return h('button', { class: 'co-tg', onclick: () => { s[key] = !s[key]; t.classList.toggle('on', s[key]); savePrefs(); if (key === 'snd' && s[key]) cue('work'); if (key === 'wake') wakeSync(); if (key === 'ambBreak') ambSync(); } }, h('span', {}, t1, t2 ? h('small', {}, t2) : null), t); };
      box.append(h('h3', {}, 'setări'), h('div', { class: 'co-set' },
        step('work', 'lucru', 5, 120, 5), step('short', 'pauză scurtă', 1, 30, 1), step('long', 'pauză lungă', 5, 60, 5), step('every', 'pauză lungă după', 2, 8, 1, 'pom.'),
        tg('autoBreak', 'pauza pornește singură'), tg('autoWork', 'lucrul pornește singur după pauză'),
        tg('snd', 'sunet la sfârșitul fazei'), tg('vib', 'vibrație'),
        tg('wake', 'ecranul rămâne aprins', 'cât rulează cronometrul'),
        tg('ambBreak', 'sunetele ambientale tac în pauze')),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => { close(); paintAll(); schedule(); } }, 'gata')));
    });
  }

  // =====================================================================
  // PLĂCI — 1 s doar cât rulează și doar dacă placa e în pagină și ecranul de start se vede
  // =====================================================================
  const TILES = new Set();
  function tilesNow() { for (const L of TILES) { if (!L.tile.isConnected) { TILES.delete(L); clearInterval(L._coIv); continue; } drawTile(L); } }
  function tileTimer(L) {
    if (!running()) { clearInterval(L._coIv); L._coIv = 0; return; }
    if (L._coIv) return;
    L._coIv = setInterval(() => {
      if (!L.tile.isConnected || !running()) { clearInterval(L._coIv); L._coIv = 0; if (L.tile.isConnected) drawTile(L); return; }
      if (window.MZAnim?.startVisible && !window.MZAnim.startVisible()) return;
      if (S.mode === 'pomo' && Date.now() >= S.t0 + phDur() * 1000) { tick(); return; }
      const t = timeTxt();
      if (L._coT && L._coT.textContent !== t) L._coT.textContent = t;
      const b = L.tile.querySelector('.badge'); if (b && L.size === 's') { const m = String(Math.ceil((S.mode === 'flux' ? elapsed() : phDur() - elapsed()) / 60)); if (b.textContent !== m) b.textContent = m; }
    }, 1000);
  }
  function miniBars(vals, w, hgt) {
    const mx = Math.max(1, ...vals), bw = w / vals.length;
    return `<svg viewBox="0 0 ${w} ${hgt}" width="100%" height="${hgt}" preserveAspectRatio="none">` + vals.map((v, i) => {
      const bh = v >= .5 ? Math.max(3, v / mx * (hgt - 2)) : 1.5;
      return `<rect x="${(i * bw + bw * .15).toFixed(1)}" y="${(hgt - bh).toFixed(1)}" width="${(bw * .7).toFixed(1)}" height="${bh.toFixed(1)}" fill="#fff" opacity="${v >= .5 ? 1 : .35}"/>`;
    }).join('') + '</svg>';
  }
  function drawTile(L) {
    const s = SET(), b = L.tile.querySelector('.badge'), act = S.on;
    const minToday = sumSec(todayStart()) / 60, pt = pomToday(), f = Math.min(1, minToday / Math.max(1, s.goal));
    L._coT = null;
    if (L.size === 's') {
      L.hasBack = false;
      if (b) b.textContent = act ? String(Math.ceil((S.mode === 'flux' ? elapsed() : phDur() - elapsed()) / 60)) : (pt || '');
      L.front.innerHTML = ''; tileTimer(L); return;
    }
    if (b) b.textContent = '';
    const w = h('div', { class: 'co-w' });
    const goalBar = h('div', { class: 'bar' }, h('i', { style: { width: (f * 100).toFixed(1) + '%' } }));
    if (act) {
      const tt = h('div', { class: 'tt' }, timeTxt());   // nu „.big”: sistemul ar derula cifrele în fiecare secundă
      L._coT = tt;
      w.append(h('div', { class: 'small' }, phName() + (S.pausedAt ? ' · în pauză' : '')), tt,
        S.task?.t ? h('div', { class: 'tsk' }, S.task.t) : null, h('div', { class: 'sp' }),
        h('div', { class: 'small' }, `azi ${pt} pomodoro · ${Math.round(minToday)}/${s.goal} min`), goalBar);
    } else if (L.size === 'w') {
      const D = lastDays(7);
      w.append(h('div', { class: 'small' }, 'concentrare'),
        h('div', { class: 'row' },
          h('div', {}, h('div', { class: 'big' }, String(Math.round(minToday)), h('small', {}, `/ ${s.goal} min`)), h('div', { class: 'small' }, `azi ${pt} pomodoro · seria ${streak()}`)),
          h('div', { class: 'bars' }, h('div', { html: miniBars(D.map(x => x.min), 140, 52) }), h('div', { class: 'dl' }, ...D.map(x => h('span', {}, ZI[x.d.getDay()]))))),
        goalBar);
    } else {
      w.append(h('div', { class: 'small' }, 'concentrare'), h('div', { class: 'sp' }),
        h('div', { class: 'big' }, String(pt), h('small', {}, 'pomodoro')),
        h('div', { class: 'small' }, `${Math.round(minToday)} din ${s.goal} min azi`), goalBar);
    }
    L.front.innerHTML = ''; L.front.append(w);
    const last = J.get().log[J.get().log.length - 1];
    L.hasBack = !act && !!last;
    if (L.hasBack) {
      L.back.innerHTML = '';
      L.back.append(h('div', { class: 'co-w' }, h('div', { class: 'small' }, 'ultima sesiune'), h('div', { class: 'mid', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, last.t || (last.k === 'f' ? 'flux' : 'pomodoro')),
        h('div', { class: 'small' }, (last.ts >= todayStart() ? 'azi ' : dayOf(last.ts).slice(8, 10) + '.' + dayOf(last.ts).slice(5, 7) + ' ') + new Date(last.ts).toTimeString().slice(0, 5) + ' · ' + minTxt(last.sec / 60)),
        h('div', { class: 'sp' }), h('div', { class: 'small' }, `seria: ${streak()} ${streak() === 1 ? 'zi' : 'zile'}`)));
    }
    tileTimer(L);
  }

  register({
    id: 'concentrare', name: 'Concentrare', icon: 'co_focus', color: '#b5342c',
    build(el, st) {
      st0 = st; st.el = el;
      st.stats = h('div', { style: { paddingBottom: '20px' } });
      el.append(pivot('CONCENTRARE', [
        { title: 'acum', el: buildNow(st) },
        { title: 'sunete', el: buildSnd(st) },
        { title: 'statistici', el: st.stats, onShow: () => paintStats(st) },
      ]), appbar([
        { icon: 'co_list', label: 'alege sarcina', run: pickTask },
        { icon: 'co_moon', label: 'ecran calm', run: () => calm(st) },
        { icon: 'gear', label: 'setări', run: () => settings(st) },
      ]));
      J.subs.push(() => { if (st.vis) { paintAll(); paintStats(st); } });
    },
    show(el, st) {
      st.vis = true;
      if (S.on) tick();
      paintAll(); paintStats(st); schedule();
      J.load(); loadTasks();
    },
    hide(el, st) {
      st.vis = false;    // cronometrul (și sunetele) merg mai departe; doar inelul nu se mai animă
      if (st.u) st.u.fg.style.transition = 'none';
    },
    kill(st) {
      stop(); clearInterval(iv); clearTimeout(endT); wakeOff(); ambKill();
      if (st?.calmEl) { clearInterval(st.calmMv); st.calmEl.remove(); st.calmEl = null; }
      st0 = null;
    },
    live(L) {
      if (!TILES.has(L)) TILES.add(L);
      if (S.on) { if (running() && S.mode === 'pomo' && Date.now() >= S.t0 + phDur() * 1000) tick(); if (!iv && running()) schedule(); }
      drawTile(L);
      if (!L._coSub) { L._coSub = 1; J.subs.push(() => { if (L.tile.isConnected) drawTile(L); }); }
      if (Date.now() - J.loaded > 300000) J.load(true);   // placa: rețea cel mult o dată la 5 minute
    },
  });
  // după reîncărcarea paginii, un cronometru pornit merge mai departe
  if (running()) setTimeout(() => { tick(); schedule(); }, 500);
})();
