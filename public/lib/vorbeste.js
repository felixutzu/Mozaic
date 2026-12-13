'use strict';
// Conversație vocală cu asistentul, fără mâini: ascultă → înțelege → face → răspunde cu voce → ascultă din nou.
// Recunoaștere: motorul telefonului (rapid) sau whisper pe server (privat, cu detecția liniștii).
// Voce: Piper pe server, propoziție cu propoziție, cât timp asistentul încă scrie.
(() => {
  const CSS = `
.vz{position:fixed;inset:0;z-index:9500;background:radial-gradient(120% 80% at 50% 35%,#1d1f2e 0%,#07070b 70%);color:#fff;display:flex;flex-direction:column;align-items:center;font-family:inherit;animation:vzIn .25s ease-out;user-select:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
@keyframes vzIn{from{opacity:0;transform:scale(1.03)}}
.vz-top{width:100%;display:flex;align-items:center;gap:6px;padding:10px 12px}
.vz-top .t{flex:1;font-size:15px;opacity:.7;text-transform:lowercase;letter-spacing:.02em}
.vz-top button{background:none;border:0;color:#fff;width:44px;height:44px;display:grid;place-items:center;opacity:.85}
.vz-top button svg{width:22px;height:22px}
.vz-mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;padding:0 24px;gap:28px;min-height:0}
.vz-orb{--a:var(--accent,#1ba1e2);--s:1;width:190px;height:190px;border-radius:50%;position:relative;cursor:pointer;flex:none;transform:scale(var(--s));transition:transform .09s linear;
  background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.55),transparent 38%),radial-gradient(circle at 50% 55%,var(--a),color-mix(in srgb,var(--a) 35%,#000) 70%);
  box-shadow:0 0 60px color-mix(in srgb,var(--a) 55%,transparent),inset 0 -12px 40px rgba(0,0,0,.35)}
.vz-orb::before,.vz-orb::after{content:'';position:absolute;inset:-14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--a) 60%,transparent);opacity:0}
.vz[data-st=asculta] .vz-orb::before{animation:vzRing 1.6s ease-out infinite}
.vz[data-st=asculta] .vz-orb::after{animation:vzRing 1.6s .8s ease-out infinite}
@keyframes vzRing{0%{transform:scale(.92);opacity:.8}100%{transform:scale(1.35);opacity:0}}
.vz[data-st=gandeste] .vz-orb{animation:vzThink 1.4s ease-in-out infinite}
@keyframes vzThink{0%,100%{filter:brightness(.8) hue-rotate(0deg)}50%{filter:brightness(1.15) hue-rotate(25deg)}}
.vz[data-st=pauza] .vz-orb{filter:grayscale(.7) brightness(.6)}
.vz-st{font-size:15px;opacity:.65;min-height:20px;text-align:center}
.vz-you{font-size:19px;font-weight:300;opacity:.75;text-align:center;max-width:560px;min-height:26px}
.vz-say{font-size:23px;font-weight:300;line-height:1.35;text-align:center;max-width:600px;max-height:34vh;overflow:auto;scrollbar-width:none}
.vz-steps{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:560px}
.vz-steps span{font-size:12.5px;padding:4px 9px;border:1px solid rgba(255,255,255,.18);border-radius:14px;opacity:.75}
.vz-steps span.run{border-color:var(--accent,#1ba1e2);opacity:1}
.vz-conf{display:flex;gap:10px}
.vz-conf button{min-width:96px;height:48px;border:0;font-size:17px;border-radius:24px;background:rgba(255,255,255,.12);color:#fff}
.vz-conf button.da{background:var(--accent,#1ba1e2)}
.vz-bot{display:flex;gap:22px;align-items:center;justify-content:center;padding:18px 0 26px}
.vz-bot button{width:58px;height:58px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;display:grid;place-items:center}
.vz-bot button svg{width:26px;height:26px}
.vz-bot button.end{background:#e51400}.vz-bot button.end svg{transform:rotate(135deg)}
.vz-bot button.off{background:rgba(255,255,255,.28)}
.vz-hint{font-size:12.5px;opacity:.45;text-align:center;padding:0 20px 6px}
.vz-tx{display:contents}
.vz.vz-c{inset:auto 0 0 0;height:110px;background:rgba(10,10,16,.95);box-shadow:0 -6px 24px rgba(0,0,0,.5);border-top:2px solid var(--accent,#1ba1e2);padding:0 0 env(safe-area-inset-bottom);animation:none;flex-direction:row}
.vz-c .vz-top,.vz-c .vz-hint,.vz-c .vz-bot,.vz-c .vz-you,.vz-c .vz-steps{display:none}
.vz-c .vz-mid{flex-direction:row;justify-content:flex-start;padding:0 14px;gap:14px;width:100%;align-items:center}
.vz-c .vz-orb{width:58px;height:58px;box-shadow:0 0 18px color-mix(in srgb,var(--a) 55%,transparent)}
.vz-c .vz-orb::before,.vz-c .vz-orb::after{inset:-6px}
.vz-c .vz-tx{display:flex;flex-direction:column;justify-content:center;gap:4px;flex:1;min-width:0;height:100%}
.vz-c .vz-st{font-size:12.5px;min-height:0;text-align:left}
.vz-c .vz-say{font-size:15px;line-height:1.3;text-align:left;max-height:60px;max-width:none;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}
.vz-c .vz-conf button{min-width:72px;height:38px;font-size:15px}
.vz-set{position:absolute;inset:0;z-index:5;background:#0b0b11;overflow:auto;padding:48px 18px 90px;display:flex;flex-direction:column;gap:2px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.vz-set h3{font-size:26px;font-weight:300;margin:0 0 6px}
.vz-set h4{font-size:12.5px;font-weight:400;text-transform:lowercase;letter-spacing:.06em;opacity:.55;margin:14px 0 2px}
.vz-set .r{display:flex;align-items:center;gap:8px;min-height:44px;padding:2px 0;font-size:17px;font-weight:300;cursor:pointer}
.vz-set .r .n{flex:1;min-width:0}.vz-set .r small{display:block;font-size:12.5px;opacity:.55}
.vz-set .r.on .n{color:var(--accent,#1ba1e2)}
.vz-set .r.on .n::before{content:'✓ '}
.vz-set .r button{flex:none;width:44px;height:44px;border:0;background:none;color:#fff;font-size:18px;opacity:.85}
.vz-set input[type=range]{width:100%;accent-color:var(--accent,#1ba1e2);height:36px}
.vz-set .ok{position:fixed;left:0;right:0;bottom:0;height:64px;border:0;background:var(--accent,#1ba1e2);color:#fff;font-size:18px;z-index:6;padding-bottom:env(safe-area-inset-bottom)}`;

  P.casti = P.casti || '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1"/><rect x="17" y="14" width="4" height="7" rx="1"/>';
  P.micoff = P.micoff || '<path d="M9 9v2a3 3 0 0 0 5 2.2M15 10V5a3 3 0 0 0-6 0"/><path d="M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/>';
  P.tel = P.tel || '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>';
  P.tastatura = P.tastatura || '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // prefs.vocea: motor ('gemini'|'telefon'|'piper' = vocea), nume (voce Gemini), vocTel (voce de sistem ro-RO), viteza (0.8–1.3);
  // ascultare ('auto' = telefonul | 'server'), privat, precis, continuu. Vechiul „motor: server/auto” (recunoaștere) s-a mutat în „ascultare”.
  const cfg = () => {
    const c = Object.assign({ continuu: true }, prefs.vocea || {});
    if (c.motor === 'server' || c.motor === 'auto') { c.ascultare = c.ascultare || c.motor; c.motor = undefined; }
    c.ascultare = c.ascultare || 'auto';
    return c;
  };
  const setCfg = o => { const c = cfg(); prefs.vocea = Object.assign(c, o); if (!prefs.vocea.motor) delete prefs.vocea.motor; savePrefs(); };

  // text pentru rostire: fără markdown, cod, linkuri, emoji
  const speakable = t => String(t).replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ').replace(/^#+\s*/gm, '').replace(/[*_~>|]/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim();

  let V = null; // sesiunea curentă

  async function open(opt = {}) {
    if (V) return;
    if (!document.getElementById('vz-css')) document.head.append(h('style', { id: 'vz-css' }, CSS));
    const A = window.MZAsist;
    const st = await A.status();
    if (!st?.ready) { toast('pune întâi o cheie AI în Asistent'); openApp('asistent'); return; }
    window.MZQuick && document.querySelector('.aq-ov')?.click();
    const orb = h('div', { class: 'vz-orb', role: 'button', 'aria-label': 'vorbește' });
    const stEl = h('div', { class: 'vz-st' }), you = h('div', { class: 'vz-you' }), say = h('div', { class: 'vz-say' }), steps = h('div', { class: 'vz-steps' }), conf = h('div', { class: 'vz-conf' });
    const micBtn = h('button', { 'aria-label': 'microfon', html: ic('mic', '') });
    const root = h('div', { class: 'vz', 'data-st': 'pauza' },
      h('div', { class: 'vz-top' }, h('div', { class: 't' }, 'conversație vocală'),
        h('button', { 'aria-label': 'setări voce', onclick: () => settings(), html: ic('gear', '') }),
        h('button', { 'aria-label': 'închide', onclick: () => close(), html: ic('x', '') })),
      h('div', { class: 'vz-mid' }, orb, h('div', { class: 'vz-tx', onclick: () => { if (V?.root.classList.contains('vz-c') && !V.pendingConfirm) compact(false); } }, stEl, you, steps, say, conf)),
      h('div', { class: 'vz-hint' }, 'Atinge globul ca să vorbești sau să-l întrerupi. Spune „gata” ca să închei.'),
      h('div', { class: 'vz-bot' },
        h('button', { 'aria-label': 'scrie', onclick: () => { const id = V?.conv?.id; close(); openApp('asistent', id ? { conv: id } : undefined); }, html: ic('tastatura', '') }),
        h('button', { class: 'end', 'aria-label': 'închide', onclick: () => close(), html: ic('tel', '') }),
        micBtn));
    document.body.append(root);
    pushStack?.(root, () => close());
    V = { onClose: opt.onClose, root, orb, stEl, you, say, steps, conf, micBtn, conv: opt.conv || null, gen: 0, ltok: 0, audio: new Audio(), queue: [], muted: false, busy: false, misses: 0, pendingConfirm: null, fetching: null };
    V.audio.preload = 'auto';
    // deblocăm redarea audio în gestul utilizatorului
    V.audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; V.audio.play().catch(() => {});
    try { V.wake = await navigator.wakeLock?.request('screen'); } catch {}
    orb.addEventListener('click', () => tapOrb());
    micBtn.addEventListener('click', () => { V.muted = !V.muted; micBtn.classList.toggle('off', V.muted); micBtn.innerHTML = ic(V.muted ? 'micoff' : 'mic', ''); if (V.muted) { stopListen(); state('pauza', 'microfon oprit — atinge globul ca să vorbești'); } else if (V.st === 'pauza') listen(); });
    incarcaVoci().then(() => V && warm());
    if (opt.text) send(opt.text); else listen();
  }

  function state(s, label) { if (!V) return; V.st = s; V.root.dataset.st = s; V.stEl.textContent = label ?? ({ asculta: 'te ascult…', gandeste: 'mă gândesc…', vorbeste: '', pauza: 'atinge globul ca să vorbești' })[s]; if (s !== 'asculta') V.orb.style.setProperty('--s', 1); }

  function close() {
    if (!V) return;
    const v = V; V = null;
    v.gen++; stopListen(v); try { v.audio.pause(); } catch {} try { speechSynthesis.cancel(); } catch {} v.ctl?.abort();
    try { v.wake?.release(); } catch {}
    popStack?.(v.root); v.root.remove(); try { v.onClose?.(); } catch {}
    if (v.busy) toast('asistentul termină pe server — găsești răspunsul în conversație', 3000);
  }

  function tapOrb() {
    if (!V) return;
    vibrate?.(12);
    if (V.st === 'vorbeste') { interrupt(); listen(); return; }
    if (V.st === 'asculta') { stopListen(); state('pauza'); return; }
    if (V.st === 'gandeste') { interrupt(); listen(); return; }
    V.muted = false; V.micBtn.classList.remove('off'); V.micBtn.innerHTML = ic('mic', '');
    listen();
  }
  // oprește vorbirea (și răspunsul care încă se scrie) — „barge-in”
  function interrupt() {
    if (!V) return;
    V.gen++; V.queue = []; try { V.audio.pause(); } catch {} try { speechSynthesis.cancel(); } catch {} V.stopPlay?.(); V.onDrain = null;
    if (V.busy && V.conv) { api('/asistent/stop', { json: { conv: V.conv.id } }).catch(() => {}); }
  }

  // ---------- ascultare ----------
  function stopListen(v = V) {
    if (!v) return;
    v.ltok++;
    try { v.rec?.abort?.(); } catch {} v.rec = null;
    const mr = v.mr; v.mr = null; // înregistrarea oprită de noi se aruncă (onstop vede că nu mai e cea curentă)
    try { mr && mr.state !== 'inactive' && mr.stop(); } catch {}
    v.vadStop?.();
  }
  function listen() {
    if (!V || V.muted) return;
    if (V.st === 'asculta' && (V.rec || V.mr) && !V.relisten) return; // deja ascultă (evită pornirea dublă)
    stopListen();
    V.you.textContent = '';
    const useServer = cfg().ascultare === 'server' || !SR;
    state('asculta');
    if (useServer) listenServer(V.ltok); else listenPhone();
  }
  function heard(text) {
    if (!V) return;
    text = String(text || '').trim();
    if (!text) { if (++V.misses >= 2) { state('pauza', 'n-am auzit nimic — atinge globul ca să vorbești'); V.misses = 0; } else listen(); return; }
    V.misses = 0;
    const aprobat = window.MZActions?.raspuns(text);
    if (/^(gata|stop|pa|la revedere|mulțumesc,? gata|închide)[.!]*$/i.test(text)) { V.say.textContent = 'Bine, pa!'; speakNow('Bine, pa!').then(() => close()); return; }
    if (V.pendingConfirm) {
      V.pendingConfirm(aprobat === true);
      return;
    }
    send(text);
  }
  function listenPhone() {
    const r = new SR(); V.rec = r; r.lang = 'ro-RO'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let fin = '', got = false;
    r.onresult = e => { let t = ''; fin = ''; for (const x of e.results) { t += x[0].transcript; if (x.isFinal) fin += x[0].transcript; } if (V) { V.you.textContent = t; V.orb.style.setProperty('--s', 1.06); } got = true; };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('microfonul nu e permis'); V && state('pauza', 'permite microfonul și atinge globul'); r._dead = true; } else if (e.error === 'network') { setCfg({ ascultare: 'server' }); toast('recunoașterea telefonului nu merge — trec pe server'); r._dead = true; V && listen(); } };
    r.onend = () => { if (!V || V.rec !== r || r._dead) return; V.rec = null; heard(fin || (got ? V.you.textContent : '')); };
    try { r.start(); } catch { setCfg({ ascultare: 'server' }); listenServer(V.ltok); }
  }
  // înregistrare cu detectarea liniștii, transcrisă pe server
  async function listenServer(tok) {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { toast('microfonul nu e permis'); state('pauza', 'permite microfonul și atinge globul'); return; }
    if (!V || V.ltok !== tok) { stream.getTracks().forEach(t => t.stop()); return; }
    const ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaStreamSource(stream); const an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const data = new Uint8Array(an.fftSize);
    const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(m => window.MediaRecorder?.isTypeSupported?.(m)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : {}); const chunks = [];
    V.mr = mr;
    let speaking = false, lastVoice = 0, t0 = performance.now(), raf = 0, noise = 0.012;
    const stopAll = () => { cancelAnimationFrame(raf); try { stream.getTracks().forEach(t => t.stop()); } catch {} ac.close().catch(() => {}); };
    V.vadStop = () => { cancelAnimationFrame(raf); };
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      stopAll();
      if (!V || V.mr !== mr) return; V.mr = null;
      if (!speaking) return heard('');
      state('gandeste', 'transcriu…');
      try {
        const r = await fetch('/api/voce/asculta?' + (cfg().privat ? 'privat=1' + (cfg().precis ? '&model=small' : '') : ''), { method: 'POST', headers: { 'x-mozaic': '1', 'content-type': mime || 'audio/webm' }, body: new Blob(chunks, { type: mime || 'audio/webm' }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
        if (V) { V.you.textContent = j.text; heard(j.text); }
      } catch (e) { toast('transcrierea nu a mers: ' + e.message); V && state('pauza'); }
    };
    mr.start(250);
    const loop = () => {
      if (!V || V.mr !== mr) return stopAll();
      an.getByteTimeDomainData(data);
      let sum = 0; for (const v of data) { const x = (v - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / data.length), now = performance.now();
      if (!speaking) noise = noise * 0.95 + Math.min(rms, 0.05) * 0.05; // nivelul zgomotului de fond
      const voice = rms > Math.max(0.02, noise * 2.6);
      V.orb.style.setProperty('--s', (1 + Math.min(0.18, rms * 2.2)).toFixed(3));
      if (voice) { speaking = true; lastVoice = now; }
      const silence = speaking && now - lastVoice > 1100, tooLong = now - t0 > 20000, nothing = !speaking && now - t0 > 7000;
      if (silence || tooLong || nothing) { try { mr.stop(); } catch {} return; }
      raf = requestAnimationFrame(loop);
    };
    loop();
  }

  // ---------- vorbire ----------
  // Trei motoare: gemini (natural, pe server, cu cache), telefon (instant, vocea de sistem), piper (offline, pe server).
  // Orice eroare / limită pe server → vocea telefonului pentru acea frază.
  const ACK_Q = ['O secundă.', 'Mă uit.', 'Stai să văd.'], ACK_C = ['Bine.', 'Sigur.', 'Mă ocup.'], STILL = 'Încă lucrez la asta.';
  const FILL = { cauta_web: 'Caut pe internet.', citeste_pagina: 'Citesc pagina.', subagent: 'Trimit câțiva ajutori să caute.', creeaza_aplicatie: 'Construiesc aplicația, durează puțin.', editeaza_aplicatie: 'Fac modificările.', verifica_aplicatie: 'O verific.', ruleaza_cod: 'Fac calculele.', cauta_fisiere: 'Mă uit în fișiere.', citeste_fisier: 'Citesc fișierul.', agenda: 'Mă uit în agendă.' };
  const clampV = x => Math.min(1.3, Math.max(0.8, +x || 1));
  let VOCI = null, vociP = null, gemOff = 0; // vocile de pe server; gemOff = până când nu mai încercăm Gemini (răcit)
  function incarcaVoci(force) {
    if (VOCI && !force) return Promise.resolve(VOCI);
    return vociP ||= fetch('/api/voce/voci', { headers: { 'x-mozaic': '1' } }).then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => { vociP = null; if (j) { VOCI = j; if (j.gemini?.disponibil) gemOff = 0; } return VOCI; });
  }
  // implicit: vocea neurală a telefonului (instant, nelimitată). Gemini gratuit are ~10 fraze/zi → doar dacă e ales în setări (cheie cu plată).
  const motorImplicit = () => 'telefon';
  // configurația vocii (ce se rostește), cu implicite
  function vo(over) {
    const c = cfg();
    const o = Object.assign({ motor: c.motor || motorImplicit(), nume: c.nume || 'Charon', viteza: clampV(c.viteza || 1), vocTel: c.vocTel || '' }, over || {});
    return o;
  }
  const vkey = v => v.motor === 'gemini' ? 'g|' + v.nume + '|' + v.viteza : v.motor === 'piper' ? 'p' : 't';
  const ready = new Map(); // `${vkey}\n${text}` → url blob (frazele de confirmare, păstrate cât timp vocea nu se schimbă)
  const rk = (v, t) => vkey(v) + '\n' + t;
  function clearReady() { for (const u of ready.values()) try { URL.revokeObjectURL(u); } catch {} ready.clear(); }

  // sunet pentru o frază: url (blob) sau null = „folosește vocea telefonului”
  async function ttsFetch(text, v, extra) {
    if (v.motor === 'telefon') return null;
    if (v.motor === 'gemini' && Date.now() < gemOff) return null;
    const voce = v.motor === 'gemini' ? Object.assign({ motor: 'gemini', nume: v.nume, viteza: v.viteza }, extra) : { motor: 'piper' };
    let r;
    try { r = await fetch('/api/voce/rostire', { method: 'POST', headers: { 'x-mozaic': '1', 'content-type': 'application/json' }, body: JSON.stringify({ text, voce }) }); }
    catch { return null; }
    if (r.status === 503) {
      const j = await r.json().catch(() => ({}));
      if (v.motor === 'gemini' && j.fallback && /răcit|limit|cheie/i.test(j.motiv || '')) { gemOff = Date.now() + 45e3; if (/cheie/.test(j.motiv)) incarcaVoci(true); }
      return null;
    }
    if (!r.ok) return null;
    return URL.createObjectURL(await r.blob());
  }
  // pregătirea frazelor de confirmare în vocea aleasă; Gemini are limită mică (3/min, 10/zi pe planul gratuit) → întâi doar din cache-ul serverului, apoi rar
  let warmTok = 0;
  const ackList = () => [...ACK_Q, ...ACK_C];
  async function warm() {
    const tok = ++warmTok, v = vo();
    if (v.motor === 'telefon') return;
    const idle = async () => { while (V && warmTok === tok && (V.playing || V.queue.length || V.st === 'gandeste' || V.st === 'asculta')) await new Promise(r => setTimeout(r, 400)); return V && warmTok === tok; };
    // 1) din cache-ul serverului (gratis, fără cotă)
    for (const t of ackList()) {
      if (!V || warmTok !== tok) return;
      if (ready.has(rk(v, t))) continue;
      const u = await ttsFetch(t, v, { doarCache: true }); if (warmTok !== tok) { u && URL.revokeObjectURL(u); return; }
      if (u) ready.set(rk(v, t), u);
    }
    // 2) ce lipsește: o frază pe rând; Gemini doar la ≥ 22 s distanță și doar cât timp e liniște
    for (const t of ackList()) {
      if (!(await idle())) return;
      await new Promise(r => setTimeout(r, 3000)); if (!(await idle())) return; // liniște de 3 s, să nu consumăm cota în timpul unui răspuns
      if (ready.has(rk(v, t))) continue;
      const u = await ttsFetch(t, v, { usor: true }); if (warmTok !== tok) { u && URL.revokeObjectURL(u); return; }
      if (u) ready.set(rk(v, t), u); else if (v.motor === 'gemini') return; // limită/răcire: ne oprim, reîncercăm la următoarea deschidere
      await new Promise(r => setTimeout(r, v.motor === 'gemini' ? 22000 : 250));
    }
  }
  function phoneVoiceObj(name) {
    const vs = speechSynthesis.getVoices?.() || [];
    return vs.find(x => x.name === name) || vs.find(x => /^ro/i.test(x.lang)) || null;
  }
  const phoneVoices = () => ('speechSynthesis' in window ? (speechSynthesis.getVoices() || []).filter(x => /^ro([-_]|$)/i.test(x.lang)) : []);
  if ('speechSynthesis' in window) { try { speechSynthesis.addEventListener('voiceschanged', () => { try { V?.onVoices?.(); } catch {} }); } catch {} }
  function phoneVoice(text, gen, v = vo()) {
    return new Promise(res => {
      if (!('speechSynthesis' in window)) return res();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ro-RO'; u.rate = v.motor === 'piper' ? 1 : clampV(v.viteza);
      const pv = phoneVoiceObj(v.vocTel); if (pv) u.voice = pv;
      let done = false;
      const fin = () => { if (done) return; done = true; clearInterval(iv); clearTimeout(wd); res(); };
      u.onend = u.onerror = fin;
      const iv = setInterval(() => { if (gen != null && (!V || V.gen !== gen)) { speechSynthesis.cancel(); fin(); } }, 200);
      const wd = setTimeout(() => { speechSynthesis.cancel(); fin(); }, 4000 + text.length * 110 / u.rate); // Chrome pe Android uneori nu mai trimite „end”
      try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { fin(); }
    });
  }
  // probă independentă de conversație (setări)
  let probaAudio = null;
  async function proba(text, over) {
    const v = vo(over);
    try { speechSynthesis.cancel(); } catch {} try { probaAudio?.pause(); } catch {}
    const u = await ttsFetch(text, v, {});
    if (!u) return phoneVoice(text, null, v);
    const a = probaAudio = V?.audio || new Audio(); a.src = u; a.playbackRate = v.motor === 'piper' ? v.viteza : 1;
    await new Promise(res => { a.onended = a.onerror = a.onpause = res; a.play().catch(res); });
    URL.revokeObjectURL(u);
  }

  // coadă de propoziții. Sunetul se cere pe rând (o cerere în zbor): ce se adună între timp se unește într-o singură cerere (mai puține cereri, fără pauze)
  function enqueue(sentence, opt = {}) {
    if (!V) return;
    const text = speakable(sentence); if (!/[\p{L}\p{N}]/u.test(text)) return;
    const it = { text, gen: V.gen, p: null, ...opt };
    if (opt.front) V.queue.unshift(it); else V.queue.push(it);
    kick(); if (!V.playing) play();
  }
  function kick() {
    if (!V || V.fetching) return;
    const v = vo();
    const it = V.queue.find(x => !x.p && x.gen === V.gen); if (!it) return;
    if (v.motor === 'telefon') { it.p = Promise.resolve(null); return kick(); }
    // unește propozițiile următoare care așteaptă (maxim ~320 de caractere)
    const i0 = V.queue.indexOf(it);
    while (V.queue[i0 + 1] && !V.queue[i0 + 1].p && !V.queue[i0 + 1].ack && V.queue[i0 + 1].gen === it.gen && it.text.length + V.queue[i0 + 1].text.length < 320 && !it.ack) it.text += ' ' + V.queue.splice(i0 + 1, 1)[0].text;
    const vv = V;
    it.p = ttsFetch(it.text, v).catch(() => null);
    vv.fetching = it.p.then(() => { if (V === vv) { V.fetching = null; kick(); } });
  }
  async function play() {
    if (!V || V.playing) return;
    V.playing = true;
    try {
      while (V && V.queue.length) {
        const it = V.queue[0];
        if (it.gen !== V.gen) { V.queue.shift(); continue; }
        for (let n = 0; !it.p && V && n < 6; n++) { if (V.fetching) await V.fetching; else kick(); }
        if (!V) return;
        if (!it.p) it.p = Promise.resolve(null);
        if (V.st !== 'vorbeste') state('vorbeste');
        const u = await it.p; const kept = !!it.keepUrl;
        if (!V) return;
        if (V.queue[0] === it) V.queue.shift(); else { const k = V.queue.indexOf(it); if (k >= 0) V.queue.splice(k, 1); }
        if (it.gen !== V.gen) { if (u && !kept) URL.revokeObjectURL(u); continue; }
        const url = it.ackUrl || u;
        if (!url) { await phoneVoice(it.text, it.gen); continue; }
        const v = vo(), a = V.audio;
        a.src = url; a.playbackRate = v.motor === 'piper' ? v.viteza : 1;
        const ana = pulse(a);
        // „pause” (întrerupere) încheie și el așteptarea, altfel coada ar rămâne blocată
        await new Promise(res => { V.stopPlay = res; a.onended = a.onerror = a.onpause = res; a.play().catch(res); });
        a.onended = a.onerror = a.onpause = null; V && (V.stopPlay = null);
        ana?.(); if (!it.ackUrl) URL.revokeObjectURL(u);
      }
    } finally { if (V) { V.playing = false; if (V.busy && !V.queue.length && V.st === 'vorbeste') state('gandeste'); V.onDrain?.(); } }
  }
  // globul pulsează după volumul vocii
  let actx = null; const srcs = new WeakMap();
  function pulse(audio) {
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      let n = srcs.get(audio);
      if (!n) { const s = actx.createMediaElementSource(audio); const an = actx.createAnalyser(); an.fftSize = 512; s.connect(an); an.connect(actx.destination); n = { an, d: new Uint8Array(512) }; srcs.set(audio, n); }
      let raf = 0; const loop = () => { if (!V) return; n.an.getByteTimeDomainData(n.d); let m = 0; for (const v of n.d) m = Math.max(m, Math.abs(v - 128)); V.orb.style.setProperty('--s', (1 + m / 128 * 0.22).toFixed(3)); raf = requestAnimationFrame(loop); };
      loop(); return () => { cancelAnimationFrame(raf); V?.orb.style.setProperty('--s', 1); };
    } catch { return null; }
  }
  async function speakNow(t) { if (!V) return; V.gen++; V.queue = []; enqueue(t); await new Promise(r => { const c = () => { if (!V || (!V.playing && !V.queue.length)) r(); else setTimeout(c, 150); }; setTimeout(c, 200); }); }
  // confirmare instant: din fraza pregătită în vocea aleasă, altfel pe loc cu vocea telefonului (fără să așteptăm serverul)
  function ack(text, gen) {
    const pick = l => l[Math.floor(Math.random() * l.length)];
    const isQ = /\?\s*$|^(ce|cât|cat|câte|cine|când|cand|unde|cum|de ce|care|oare|e |este |există|exista|ai |știi|stii)\b/i.test(text.trim());
    const phrase = pick(isQ ? ACK_Q : ACK_C), v = vo();
    const u = ready.get(rk(v, phrase));
    V.queue.push({ text: phrase, gen, ack: true, p: Promise.resolve(null), ackUrl: u || null, keepUrl: !!u });
    if (!V.playing) play();
  }

  // ---------- trimitere la asistent ----------
  async function send(text) {
    if (!V) return;
    const A = window.MZAsist, S = A.S;
    V.you.textContent = text; V.say.textContent = ''; V.steps.replaceChildren(); V.conf.replaceChildren();
    state('gandeste');
    const gen = ++V.gen; V.queue = []; V.fetching = null; V.onDrain = null;
    const fast = window.MZFast?.(text);
    if (!fast) ack(text, gen); // confirmare sub 300 ms, înainte de orice așteptare
    if (!S.indexLoaded) await A.loadIndex().catch(() => {});
    if (!V.conv) { const st = await A.status(); V.conv = { id: 'c-' + A.uid(), title: '🎙 ' + text.replace(/\s+/g, ' ').slice(0, 44), model: st.model, created: Date.now(), updated: Date.now(), messages: [] }; }
    const c = V.conv;
    c.messages.push({ role: 'user', text, voce: true });
    await A.saveConv(c);
    if (!V || V.gen !== gen) return;
    // după ce termină de vorbit, ascultăm din nou
    const finish = () => {
      const after = () => { if (!V || V.gen !== gen) return; V.onDrain = null; compact(false); if (cfg().continuu && !V.muted) setTimeout(() => V && V.gen === gen && !V.playing && listen(), 250); else state('pauza'); };
      if (!V.playing && !V.queue.length) after(); else V.onDrain = () => { if (!V.queue.length) after(); };
    };
    // comenzi simple: direct pe telefon, fără model AI (sub o secundă)
    if (fast) {
      V.steps.append(h('span', {}, '⚡ ' + fast.label));
      let out; try { out = await fast.run(); } catch (e) { out = 'Eroare: ' + e.message; }
      if (!V || V.gen !== gen) return;
      out = String(out || 'Gata.').replace(/^Eroare: /, 'Nu am putut: ');
      V.say.textContent = out; enqueue(out);
      c.messages.push({ role: 'assistant', text: out, steps: [{ label: fast.label, ok: !/^Nu am putut/.test(out) }], model: 'rapid' });
      A.saveConv(c).catch(() => {});
      return finish();
    }
    let buf = '', said = '', final = null, err = null;
    // confirmare instantanee dacă modelul nu a început să vorbească repede
    const quiet = () => V && V.gen === gen && !said.trim() && !V.playing && !V.queue.length;
    const tA = 0;
    const tS = setTimeout(() => quiet() && enqueue(STILL), 14000);
    const filled = new Set(); let firstSent = false;
    const flush = all => { // trimite la rostire propozițiile complete
      const re = /^[\s\S]*?[.!?…:;](?=\s|$)|^[\s\S]+?\n/;
      for (;;) {
        let m = buf.match(re);
        // prima propoziție: dacă e lungă, o tăiem la prima virgulă după ~40 de caractere, ca vocea să înceapă mai repede
        if (!firstSent && (!m || m[0].length > 90)) { const c = buf.match(/^[\s\S]{40,}?[,;:](?=\s)/); if (c && (!m || c[0].length < m[0].length)) m = c; }
        if (m && m[0].trim()) firstSent = true; if (!m || (!all && m[0].trim().split(/\s+/).length < 3 && buf.length < 60 && !/\n/.test(m[0]))) break; const s = m[0]; buf = buf.slice(s.length); if (s.trim()) enqueue(s); }
      if (all && buf.trim()) { enqueue(buf); buf = ''; }
    };
    const stepMap = {};
    const ctl = V.ctl = new AbortController(); V.busy = true;
    try {
      const r = await fetch('/api/asistent/chat', { method: 'POST', signal: ctl.signal, headers: { 'x-mozaic': '1', 'content-type': 'application/json' }, body: JSON.stringify({
        conv: c.id, title: c.title, model: c.model, voce: true, messages: A.toApi(c.messages), actions: window.MZActions?.list() || [], apps: A.apps(),
        context: (() => { const x = window.MZActions?.context(false); return x?.app ? { app: x.app } : null; })() }) });
      if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} throw new Error(j.error || 'eroare ' + r.status); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let sb = '';
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        sb += dec.decode(value, { stream: true }); let i;
        while ((i = sb.indexOf('\n\n')) >= 0) {
          const line = sb.slice(0, i).split('\n').find(l => l.startsWith('data:')); sb = sb.slice(i + 2); if (!line) continue;
          let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
          if (!V) continue;
          if (j.t === 'text') { said += j.text; if (V.gen === gen) { V.say.textContent = speakable(said); buf += j.text; flush(false); } }
          else if (j.t === 'tool') { const sp = h('span', { class: 'run' }, j.label); stepMap[j.id] = sp; V.steps.append(sp); const f = FILL[j.name]; if (f && !filled.has(f) && V.gen === gen && !V.queue.length) { filled.add(f); enqueue(f); } }
          else if (j.t === 'tool_done') stepMap[j.id]?.classList.remove('run');
          else if (j.t === 'call') window.MZActions?.handle(j);
          else if (j.t === 'action') { const a = j.action; if (a.type === 'app') window.MZCreatii?.created(a.id, a.nou); else if (a.type === 'look') { if (a.tema) { prefs.light = a.tema === 'luminoasa'; savePrefs(); applyPrefs?.(); } } }
          else if (j.t === 'background') { toast('lucrare pornită în fundal: ' + j.title + ' — te anunț când e gata', 3500); window.MZAsist?.S && (window.MZAsist.S.index[j.conv] = { title: j.title, updated: Date.now(), n: 1, last: 'lucrează…' }); }
          else if (j.t === 'confirm') askConfirm(j);
          else if (j.t === 'error') err = j.message;
          else if (j.t === 'done') final = j.saved ? j.message : null;
        }
      }
    } catch (e) { if (e.name !== 'AbortError') err = e.message; }
    clearTimeout(tA); clearTimeout(tS);
    if (!V) return;
    V.busy = false; V.ctl = null;
    if (final) { c.messages.push(final); S.index[c.id] = { title: c.title, updated: Date.now(), n: c.messages.length, last: A.lastText(c) }; }
    if (V.gen !== gen) return; // întrerupt
    if (err && !said) { V.say.textContent = err; enqueue('Ceva n-a mers. ' + err.split('(')[0]); }
    flush(true);
    finish();
  }

  function askConfirm(j) {
    if (!V) return;
    const answer = ok => { V && (V.pendingConfirm = null, V.conf.replaceChildren()); api('/asistent/confirm', { json: { id: j.id, ok } }).catch(() => {}); if (V) state('gandeste'); };
    V.conf.replaceChildren(h('button', { class: 'da', onclick: () => answer(true) }, 'da'), h('button', { onclick: () => answer(false) }, 'nu'));
    V.pendingConfirm = answer; compact(false);
    V.say.textContent = j.text;
    enqueue(j.text.replace(/\?*$/, '?') + ' Spune da sau nu.');
    V.onDrain = () => { if (V?.pendingConfirm) listen(); };
  }

  // ---------- compact ----------
  // bară jos (~110 px): globul mic + textul, ca să se vadă aplicația dedesubt cât asistentul apasă butoane
  function compact(on) {
    if (!V) return;
    V.root.classList.toggle('vz-c', !!on);
    V.compact = !!on;
  }

  // ---------- setări ----------
  function settings() {
    if (!V || V.root.querySelector('.vz-set')) return;
    const root = V.root;
    const box = h('div', { class: 'vz-set' });
    const close = () => { box.remove(); if (V) V.onVoices = null; };
    const redo = () => { const y = box.scrollTop; build(); box.scrollTop = y; };
    const row = (on, nume, sub, onTap, play) => h('div', { class: 'r' + (on ? ' on' : ''), onclick: onTap },
      h('div', { class: 'n' }, nume, sub ? h('small', {}, sub) : null),
      play ? h('button', { 'aria-label': 'ascultă', onclick: e => { e.stopPropagation(); play(); } }, '▶') : null);
    const aplica = o => { const vechi = vkey(vo()); setCfg(o); if (vkey(vo()) !== vechi) { clearReady(); warm(); } redo(); };
    function build() {
      const c = cfg(), v = vo(), gem = VOCI?.gemini;
      box.replaceChildren(h('h3', {}, 'voce'));
      box.append(h('h4', {}, 'cum vorbește asistentul'));
      box.append(row(v.motor === 'gemini', 'natural · Gemini', gem?.disponibil ? 'cea mai bună; în română, la cerere' : 'indisponibil acum (cheie lipsă sau limită atinsă) — se folosește telefonul', () => aplica({ motor: 'gemini' })));
      box.append(row(v.motor === 'telefon', 'instant · telefonul', 'vocea de sistem, fără așteptare', () => aplica({ motor: 'telefon' })));
      box.append(row(v.motor === 'piper', 'offline · Piper', 'pe server, fără internet', () => aplica({ motor: 'piper' })));
      if (v.motor === 'gemini' && gem?.voci?.length) {
        box.append(h('h4', {}, 'voce Gemini'));
        for (const g of gem.voci) box.append(row(v.nume === g.nume, g.nume, g.descriere, () => aplica({ nume: g.nume }), () => proba('Salut! Așa sună vocea mea.', { motor: 'gemini', nume: g.nume })));
      }
      const tel = phoneVoices();
      box.append(h('h4', {}, 'voce de pe telefon' + (v.motor === 'gemini' ? ' (când Gemini nu răspunde)' : '')));
      if (!tel.length) box.append(h('div', { class: 'r' }, h('div', { class: 'n' }, 'nicio voce ro-RO găsită', h('small', {}, 'se folosește vocea implicită a telefonului'))));
      for (const t of tel) box.append(row(v.vocTel === t.name || (!v.vocTel && t === tel[0]), t.name, t.lang + (t.localService ? ' · locală' : ' · online'), () => aplica({ motor: 'telefon', vocTel: t.name }), () => proba('Salut! Așa sună vocea mea.', { motor: 'telefon', vocTel: t.name })));
      const lab = h('div', { class: 'r' }, 'viteza: ' + v.viteza.toFixed(2).replace('.', ','));
      const rg = h('input', { type: 'range', min: 0.8, max: 1.3, step: 0.05, value: v.viteza });
      rg.addEventListener('input', () => { lab.textContent = 'viteza: ' + (+rg.value).toFixed(2).replace('.', ','); });
      rg.addEventListener('change', () => aplica({ viteza: clampV(rg.value) }));
      box.append(h('h4', {}, 'viteză'), lab, rg);
      box.append(h('h4', {}, 'ascultare'));
      box.append(row(c.ascultare !== 'server', 'recunoaștere pe telefon (rapidă)' + (SR ? '' : ' — indisponibilă aici'), null, () => { SR && setCfg({ ascultare: 'auto' }); redo(); }));
      box.append(row(c.ascultare === 'server', 'recunoaștere pe server', 'Groq: rapidă și precisă; sau privată, locală', () => { setCfg({ ascultare: 'server' }); redo(); }));
      box.append(row(c.privat, 'pe server: doar privat', 'whisper local, fără Groq', () => { setCfg({ privat: !c.privat }); redo(); }));
      box.append(row(c.precis, 'whisper local precis', '≈10 s în loc de 3 s', () => { setCfg({ precis: !c.precis }); redo(); }));
      box.append(row(c.continuu, 'ascultă din nou automat după răspuns', null, () => { setCfg({ continuu: !c.continuu }); redo(); }));
      box.append(h('button', { class: 'ok', onclick: close }, 'gata'));
    }
    V.onVoices = () => { if (box.isConnected) redo(); };
    build(); root.append(box);
    incarcaVoci(true).then(() => box.isConnected && redo());
  }

  // ---------- API pentru alte module ----------
  const NUME_MOTOR = { gemini: 'Gemini (natural)', telefon: 'vocea telefonului', piper: 'Piper (offline)' };
  async function vociDisponibile() {
    await incarcaVoci();
    const v = vo();
    return { curent: { motor: v.motor, nume: v.nume, viteza: v.viteza, vocTel: v.vocTel }, motoare: ['gemini', 'telefon', 'piper'],
      gemini: { disponibil: !!VOCI?.gemini?.disponibil, voci: VOCI?.gemini?.voci || [] }, telefon: phoneVoices().map(x => x.name), piper: VOCI?.piper?.voci || [] };
  }
  // aplică {motor?, nume?, viteza?, vocTel?}, întoarce textul de confirmare
  async function setVoce(o = {}) {
    await incarcaVoci();
    const g = VOCI?.gemini?.voci || [], upd = {};
    if (o.motor != null) { if (!Object.hasOwn(NUME_MOTOR, o.motor)) return 'Nu cunosc motorul „' + o.motor + '”. Alege: gemini, telefon sau piper.'; upd.motor = o.motor; }
    if (o.nume != null) { const f = g.find(x => x.nume.toLowerCase() === String(o.nume).toLowerCase()); if (!f) return 'Nu am vocea „' + o.nume + '”. Vocile Gemini: ' + g.map(x => x.nume).join(', ') + '.'; upd.nume = f.nume; if (!upd.motor) upd.motor = 'gemini'; }
    if (o.vocTel != null) {
      if (o.vocTel && !phoneVoices().some(x => x.name === o.vocTel)) return 'Nu găsesc această voce românească pe telefon.';
      upd.vocTel = o.vocTel;
      upd.motor ||= 'telefon';
    }
    if (!Object.keys(upd).length && o.viteza == null) return 'Ce voce dorești?';
    if (o.viteza != null) upd.viteza = clampV(o.viteza);
    const vechi = vkey(vo()); setCfg(upd);
    if (vkey(vo()) !== vechi) { clearReady(); if (V) warm(); }
    const v = vo(), d = g.find(x => x.nume === v.nume);
    return 'Am setat vocea: ' + NUME_MOTOR[v.motor] + (v.motor === 'gemini' ? ', ' + v.nume + (d ? ' (' + d.descriere + ')' : '') + (VOCI?.gemini?.disponibil ? '' : ' — momentan indisponibilă, vorbesc cu vocea telefonului') : '') + ', viteza ' + v.viteza.toFixed(2).replace('.', ',') + '.';
  }

  window.MZVoce = { open, close: () => close(), setVoce, voci: vociDisponibile, compact };
  // acțiuni pe telefon pentru asistent: își poate schimba singur vocea
  if (window.MZActions?.add) {
    window.MZActions.add('voci', 'Lista vocilor disponibile pentru modul vocal (motoare: telefon = vocea telefonului, instant; gemini = naturală, limitată; piper = offline) și vocea curentă.', {},
      async () => JSON.stringify(await vociDisponibile()).slice(0, 2500));
    window.MZActions.add('seteaza_vocea', 'Schimbă vocea asistentului în modul vocal. motor: telefon|gemini|piper; nume: vocea Gemini (ex. Charon); vocTel: numele exact al unei voci de telefon din `voci`; viteza 0.8–1.3.',
      { motor: { type: 'string' }, nume: { type: 'string' }, vocTel: { type: 'string' }, viteza: { type: 'number' } },
      async a => String(await setVoce(a) || 'Am schimbat vocea.'));
  }
  // în paleta de comenzi
  (window.MZ_ACTIONS ||= []).push({ k: 'vorbește voce conversație asistent', icon: 'casti', t1: 'vorbește cu asistentul', t2: 'conversație vocală', run: () => open() });
})();
