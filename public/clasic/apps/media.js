/* Mozaic Clasic — aplicațiile „Media Player” și „Imagini și video” (design propriu). */
(() => {
'use strict';
const { h } = WM;

// ---------- utilitare comune ----------
const baseName = p => p.split('/').filter(Boolean).pop() || '';
const dirName = d => (!d || d === '/') ? 'Rădăcină' : baseName(d);
const noExt = n => n.replace(/\.[^.]+$/, '');
const mmss = s => { s = isFinite(s) && s > 0 ? Math.floor(s) : 0; return Math.floor(s / 60) + ':' + WM.pad(s % 60); };
const byName = (a, b) => a.name.localeCompare(b.name, 'ro', { numeric: true });

const PLAY_SVG = '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M6.5 3.5l10 6.5-10 6.5z" fill="#0a1f4a"/></svg>';
const PAUSE_SVG = '<svg viewBox="0 0 20 20" width="18" height="18"><rect x="5" y="3.5" width="4" height="13" fill="#0a1f4a"/><rect x="11" y="3.5" width="4" height="13" fill="#0a1f4a"/></svg>';
const PREV_SVG = '<svg viewBox="0 0 20 20" width="14" height="14"><rect x="3" y="4" width="2.6" height="12" fill="#0a1f4a"/><path d="M17 4L7 10l10 6z" fill="#0a1f4a"/></svg>';
const NEXT_SVG = '<svg viewBox="0 0 20 20" width="14" height="14"><path d="M3 4l10 6-10 6z" fill="#0a1f4a"/><rect x="14.4" y="4" width="2.6" height="12" fill="#0a1f4a"/></svg>';
const NOTE_SVG = '<svg viewBox="0 0 64 64"><ellipse cx="22" cy="46" rx="8" ry="6" fill="#eaf3ff" transform="rotate(-20 22 46)"/><ellipse cx="44" cy="40" rx="8" ry="6" fill="#eaf3ff" transform="rotate(-20 44 40)"/><rect x="27" y="14" width="3.5" height="32" fill="#eaf3ff"/><rect x="49" y="8" width="3.5" height="32" fill="#eaf3ff"/><path d="M27 14l25.5-6.5v7L27 21z" fill="#eaf3ff"/></svg>';
const SPK_SVG = '<svg viewBox="0 0 16 16" width="12" height="12"><path d="M2 6h3l4-3v10l-4-3H2z" fill="#d6e6ff"/><path d="M11 5.5q2 2.5 0 5" stroke="#d6e6ff" stroke-width="1.4" fill="none"/></svg>';
const CAM_SVG = '<svg viewBox="0 0 32 32" width="32" height="32"><rect x="3" y="9" width="26" height="17" rx="2" fill="#5b6b80" stroke="#1b2a3a" stroke-width=".8"/><rect x="11" y="6" width="10" height="4" fill="#3b4656"/><circle cx="16" cy="17.5" r="5.5" fill="#cfe3ff" stroke="#1b2a3a" stroke-width=".8"/><circle cx="16" cy="17.5" r="2.4" fill="#2a5fd0"/></svg>';
const TRI_SVG = '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M3 1.5v9l8-4.5z" fill="#fff"/></svg>';

const MEDIA_CSS = `
.mdp-scr{position:absolute;inset:0;display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto}
.mdp-play{background:linear-gradient(180deg,#010308 0%,#0a1c44 50%,#03081a 100%);color:#fff}
.mdp-play::before{content:"";position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,0));pointer-events:none}
.mdp-top{position:relative;display:flex;gap:9px;padding:9px 9px 0}
.mdp-cov{position:relative;width:96px;height:96px;flex:none;display:grid;place-items:center;border:1px solid #6f8fc4;background:linear-gradient(160deg,#4a7fd0 0%,#17397a 55%,#071634 100%);box-shadow:0 2px 6px rgba(0,0,0,.75),inset 0 0 0 1px rgba(255,255,255,.12);overflow:hidden}
.mdp-cov::after{content:"";position:absolute;left:0;right:0;top:0;height:50%;background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0))}
.mdp-cov svg{position:relative;z-index:1;width:60px;height:60px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.mdp-inf{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-top:4px}
.mdp-tt{height:18px;overflow:hidden;white-space:nowrap;font-weight:bold;font-size:12.5px;text-shadow:0 1px 2px #000}
.mdp-tt>span{display:inline-block;padding-right:28px}
.mdp-tt.run>span{animation:mdpMq 9s linear infinite}
@keyframes mdpMq{0%,18%{transform:translateX(0)}82%,100%{transform:translateX(var(--dx,0px))}}
.mdp-al{font-size:10.5px;color:#9fc0f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mdp-tm{font-size:11px;color:#d6e6ff;font-variant-numeric:tabular-nums}
.mdp-vis{display:block;width:226px;height:40px;margin:8px auto 0;background:rgba(0,0,0,.5);border:1px solid #213f7a;box-shadow:inset 0 0 8px #000}
.mdp-pg{position:relative;height:20px;margin:4px 7px 0;touch-action:none;cursor:pointer}
.mdp-pg .tr{position:absolute;left:0;right:0;top:7px;height:6px;border:1px solid #3c5b8f;border-radius:3px;background:#070d1e;overflow:hidden;box-shadow:inset 0 1px 2px #000}
.mdp-pg .fl{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(180deg,#d4ecff,#4a9bf0 50%,#1d5fb8)}
.mdp-pg .kn{position:absolute;top:3px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:radial-gradient(circle at 50% 30%,#fff,#a9c3ea 70%);border:1px solid #1d3a6e;box-shadow:0 1px 3px #000}
.mdp-ctl{display:flex;justify-content:center;align-items:center;gap:16px;margin-top:8px}
.mdp-rb{position:relative;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;padding:0;overflow:hidden;border:1px solid #0a1a3d;background:radial-gradient(ellipse at 50% 15%,#ffffff 0%,#cfe0f6 28%,#6f93c9 62%,#1f3f7a 100%);box-shadow:inset 0 -3px 5px rgba(0,0,0,.35),0 2px 4px rgba(0,0,0,.7)}
.mdp-rb.big{width:50px;height:50px}
.mdp-rb::after{content:"";position:absolute;left:5px;right:5px;top:3px;height:45%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.9),rgba(255,255,255,.1));pointer-events:none}
.mdp-rb svg{position:relative;z-index:1}
.mdp-rb:active{box-shadow:inset 0 2px 5px rgba(0,0,0,.5)}
.mdp-vr{display:flex;align-items:center;gap:6px;margin:6px 12px 0;color:#d6e6ff}
.mdp-vr svg{flex:none}
.mdp-vr input{flex:1;height:22px;accent-color:#5aa0ff;margin:0}
.mdp-tg{display:flex;justify-content:center;gap:8px;margin:6px 0 8px}
.mdp-tg button{height:22px;min-width:84px;padding:0 8px;border-radius:11px;border:1px solid #3c5b8f;background:linear-gradient(180deg,#22345c,#0a1426);color:#9fc0f0;font-size:10.5px}
.mdp-tg button.on{background:linear-gradient(180deg,#a9d4ff,#2b6fd0 55%,#1b4fa6);color:#fff;border-color:#0b2f7a;text-shadow:0 1px 1px #000}
.mdp-libscr{background:#fff;color:#000}
`;

const IMG_CSS = `
.imd-gscr{position:absolute;inset:0;display:flex;flex-direction:column;background:#fff}
.imd-bar{flex:none;padding:4px 5px;border-bottom:1px solid #9db3d9}
.imd-bar .fld{height:24px}
.imd-grid{display:grid;grid-template-columns:repeat(3,74px);gap:4px;padding:5px;justify-content:center}
.imd-c{position:relative;width:74px;height:74px;padding:0;overflow:hidden;border:1px solid #7a7a7a;background:#e6e6e6;display:flex;align-items:center;justify-content:center;cursor:pointer}
.imd-c img,.imd-c video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.imd-c:active{outline:2px solid #316ac5;outline-offset:-2px}
.imd-cam{flex-direction:column;gap:3px;background:linear-gradient(180deg,#ffffff,#dcdcdc);font-size:10px;color:#000}
.imd-c .pl{position:absolute;right:3px;bottom:3px;width:18px;height:18px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center}
.imd-empty{grid-column:1/-1;color:#777;text-align:center;padding:14px 8px}
.imd-view{position:absolute;inset:0;background:#000;display:none;overflow:hidden}
.imd-view.on{display:block}
.imd-stage{position:absolute;inset:0;overflow:hidden;touch-action:none}
.imd-stage img{position:absolute;left:50%;top:50%;user-select:none;-webkit-user-drag:none;pointer-events:none}
.imd-stage video{position:absolute;inset:0;width:100%;height:100%;background:#000}
.imd-cnt{position:absolute;left:4px;top:4px;z-index:2;font-size:10px;color:#fff;background:rgba(0,0,0,.5);padding:1px 4px;pointer-events:none}
`;

document.head.append(h('style', {}, MEDIA_CSS + IMG_CSS));

// =====================================================================
//  MEDIA PLAYER
// =====================================================================
const A = new Audio();          // un singur element audio: continuă să cânte când aplicația e ascunsă
const MP = {
  queue: [], idx: -1, cur: null, lib: [],
  screen: 'play', r: null, U: {}, drag: false,
  shuffle: !!WM.prefs['media.shuffle'], repeat: !!WM.prefs['media.repeat'],
  ctx: null, an: null, bins: null, raf: 0, visOn: false,
};

const mk = (path, size, mtime) => ({ path, size: size ?? null, mtime: mtime ?? null, title: noExt(baseName(path)), dir: WM.parentOf(path) });

async function loadLib() {
  try {
    const j = await WM.api('/find?kind=audio');
    MP.lib = (j.items || []).map(i => mk(i.path, i.size, i.mtime)).sort((a, b) => a.title.localeCompare(b.title, 'ro', { numeric: true }));
  } catch { MP.lib = MP.lib || []; }
}

// graful audio: createMediaElementSource se apelează o singură dată
function graph() {
  if (MP.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const src = ctx.createMediaElementSource(A);
    const an = ctx.createAnalyser();
    an.fftSize = 64; an.smoothingTimeConstant = .7;
    src.connect(an); an.connect(ctx.destination);
    Object.assign(MP, { ctx, an, bins: new Uint8Array(an.frequencyBinCount) });
    return true;
  } catch (e) { console.warn('Vizualizator indisponibil', e); return false; }
}

function playCur() {
  graph();
  MP.ctx?.resume().catch(() => {});
  A.play().catch(e => { if (e.name !== 'AbortError') WM.bubble('Redare', 'Nu pot porni redarea. Atinge din nou Redare.', { icon: 'warn' }); });
}

function loadTrack(i) {
  if (i < 0 || i >= MP.queue.length) return;
  MP.idx = i; MP.cur = MP.queue[i];
  A.src = WM.fileUrl(MP.cur.path);
  playCur();
  updateUI(); msSession(); refreshToday();
}

function playAll(list, i) { MP.queue = list.slice(); loadTrack(i); }

function step(dir) {
  const n = MP.queue.length; if (!n) return;
  let i;
  if (MP.shuffle && n > 1) { do { i = Math.floor(Math.random() * n); } while (i === MP.idx); }
  else {
    i = MP.idx + dir;
    if (i >= n || i < 0) {
      if (!MP.repeat) {
        if (dir < 0) i = 0;
        else { A.pause(); A.currentTime = 0; return; }
      } else i = (i + n) % n;
    }
  }
  loadTrack(i);
}

function prev() { if (A.currentTime > 3) A.currentTime = 0; else step(-1); }

async function togglePlay() {
  if (!MP.cur) {
    if (MP.queue.length) return loadTrack(0);
    if (!MP.lib.length) await loadLib();
    if (!MP.lib.length) return WM.bubble('Redare', 'Nu există melodii pe telefon.', { icon: 'info', timeout: 4000 });
    return playAll(MP.lib, 0);
  }
  if (A.paused) playCur(); else A.pause();
}

function toggle(k) { MP[k] = !MP[k]; WM.prefs['media.' + k] = MP[k]; WM.savePrefs(); updateUI(); }

function addQ(t) {
  MP.queue.push(t);
  WM.bubble('Coadă de redare', `Adăugat: ${t.title}`, { icon: 'audio', timeout: 3000 });
  if (MP.screen === 'lib') renderLib();
}

function removeQ(i) {
  MP.queue.splice(i, 1);
  MP.idx = MP.queue.indexOf(MP.cur);
  renderLib();
}

function props(t) {
  if (!t) return;
  WM.bubble(t.title, [WM.size(t.size), t.mtime ? WM.shortDate(t.mtime) : '', dirName(t.dir)].filter(Boolean).join(' · '), { icon: 'audio', timeout: 6000 });
}

async function openPath(path) {
  const dir = WM.parentOf(path);
  let list = [];
  try {
    const j = await WM.api('/ls?path=' + encodeURIComponent(dir));
    list = (j.items || []).filter(x => !x.dir && WM.MIMEK(x.name) === 'audio')
      .sort(byName).map(x => mk(WM.joinPath(dir, x.name), x.size, x.mtime));
  } catch { /* folderul nu poate fi citit: redăm doar fișierul */ }
  let i = list.findIndex(t => t.path === path);
  if (i < 0) { list = [mk(path, null, null)]; i = 0; }
  MP.screen = 'play';
  playAll(list, i);
}

// ---------- interfață ----------
function setMarquee(text) {
  const U = MP.U, sp = U.ttS, box = U.tt;
  sp.textContent = text;
  box.classList.remove('run'); sp.style.removeProperty('--dx');
  requestAnimationFrame(() => {
    const over = sp.scrollWidth - box.clientWidth;
    if (over > 2) { sp.style.setProperty('--dx', (-over - 4) + 'px'); box.classList.add('run'); }
  });
}

function updateProgress(p) {
  const U = MP.U; if (!U.pgF) return;
  const d = A.duration;
  if (p == null) p = isFinite(d) && d > 0 ? A.currentTime / d : 0;
  p = Math.min(1, Math.max(0, p));
  U.pgF.style.width = (p * 100) + '%';
  U.pgK.style.left = (p * 100) + '%';
}

function updateTime() {
  const U = MP.U; if (!U.tm) return;
  const d = A.duration;
  U.tm.textContent = mmss(A.currentTime) + ' / ' + (isFinite(d) && d > 0 ? mmss(d) : '0:00');
}

function updateUI() {
  const U = MP.U; if (!U.tt) return;
  const text = MP.cur ? MP.cur.title : 'Nimic în redare';
  if (U.ttS.textContent !== text) setMarquee(text);
  U.al.textContent = MP.cur ? dirName(MP.cur.dir) : '';
  U.pb.innerHTML = A.paused ? PLAY_SVG : PAUSE_SVG;
  U.sh.classList.toggle('on', MP.shuffle);
  U.rp.classList.toggle('on', MP.repeat);
  U.vol.value = Math.round(A.volume * 100);
  updateProgress(); updateTime();
}

function showScreen(name) {
  MP.screen = name;
  const U = MP.U; if (!U.play) return;
  U.play.classList.toggle('hidden', name !== 'play');
  U.lib.classList.toggle('hidden', name !== 'lib');
  if (name === 'lib') renderLib();
  applySoft();
}

function playMenu() {
  return [
    { label: 'Bibliotecă', run: () => showScreen('lib') },
    '-',
    { label: 'Amestecare', checked: MP.shuffle, run: () => toggle('shuffle') },
    { label: 'Repetare', checked: MP.repeat, run: () => toggle('repeat') },
    '-',
    { label: 'Adăugare la coadă', disabled: !MP.cur, run: () => MP.cur && addQ(MP.cur) },
    { label: 'Proprietăți', disabled: !MP.cur, run: () => props(MP.cur) },
  ];
}

function libMenu() {
  return [
    { label: 'Redare', run: () => showScreen('play') },
    '-',
    { label: 'Amestecare', checked: MP.shuffle, run: () => toggle('shuffle') },
    { label: 'Repetare', checked: MP.repeat, run: () => toggle('repeat') },
    '-',
    { label: 'Actualizează', run: async () => { await loadLib(); renderLib(); } },
  ];
}

function applySoft() {
  const r = MP.r; if (!r) return;
  if (MP.screen === 'play') {
    WM.setTitle(r, 'Redare în curs');
    WM.soft(r, { label: 'Bibliotecă', run: () => showScreen('lib') }, { label: 'Meniu', menu: playMenu });
    WM.setOk(r, 'x');
  } else {
    WM.setTitle(r, 'Bibliotecă');
    WM.soft(r, { label: 'Redare', run: () => showScreen('play') }, { label: 'Meniu', menu: libMenu });
    WM.setOk(r, 'ok');
  }
}

function trackMenu(t, list, i) {
  return [
    { label: 'Redare', run: () => { playAll(list, i); showScreen('play'); } },
    { label: 'Adăugare la coadă', run: () => addQ(t) },
    '-',
    { label: 'Proprietăți', run: () => props(t) },
  ];
}

function queueMenu(i) {
  return [
    { label: 'Redare', run: () => { loadTrack(i); showScreen('play'); } },
    { label: 'Elimină din coadă', run: () => removeQ(i) },
  ];
}

function trackRow(t, list, i) {
  return {
    icon: 'audio', t1: t.title, t2: dirName(t.dir),
    onclick: () => { playAll(list, i); showScreen('play'); },
    hold: () => trackMenu(t, list, i),
  };
}

function renderLib() {
  const L = MP.U.lib; if (!L) return;
  const items = [{ group: 'Toată muzica' }];
  if (!MP.lib.length) items.push({ icon: 'audio', t1: 'Nicio melodie găsită', t2: 'Adaugă fișiere audio' });
  MP.lib.forEach((t, i) => items.push(trackRow(t, MP.lib, i)));

  const dirs = new Map();
  for (const t of MP.lib) dirs.set(t.dir, (dirs.get(t.dir) || 0) + 1);
  items.push({ group: 'Dosare' });
  if (!dirs.size) items.push({ icon: 'folder', t1: 'Niciun dosar', t2: '' });
  [...dirs.keys()].sort((a, b) => dirName(a).localeCompare(dirName(b), 'ro')).forEach(d => {
    items.push({ icon: 'folder', t1: dirName(d), t2: d, r: String(dirs.get(d)),
      onclick: () => { playAll(MP.lib.filter(t => t.dir === d), 0); showScreen('play'); } });
  });

  items.push({ group: 'Coadă de redare' });
  if (!MP.queue.length) items.push({ icon: 'audio', t1: 'Coada este goală', t2: 'Adaugă melodii din meniu' });
  MP.queue.forEach((t, i) => items.push({
    icon: 'audio', t1: t.title, t2: i === MP.idx ? 'acum' : dirName(t.dir), r: String(i + 1),
    onclick: () => { playAll(MP.queue, i); showScreen('play'); },
    hold: () => queueMenu(i),
  }));

  L.innerHTML = '';
  L.append(WM.list(items));
}

// ---------- vizualizator ----------
function drawVis() {
  const cv = MP.U.cv; if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const live = !!MP.an && !A.paused;
  if (live) MP.an.getByteFrequencyData(MP.bins);
  const n = 20, gap = 4, bw = (W - gap * (n - 1)) / n;
  const grad = g.createLinearGradient(0, H, 0, 0);
  grad.addColorStop(0, '#1d4ea8'); grad.addColorStop(.6, '#5aa0ff'); grad.addColorStop(1, '#d7ebff');
  g.fillStyle = grad;
  for (let i = 0; i < n; i++) {
    const v = live ? MP.bins[1 + i] / 255 : 0;
    const bh = Math.max(4, v * H);
    g.fillRect(i * (bw + gap), H - bh, bw, bh);
  }
}
function visTick() {
  drawVis();
  MP.raf = (MP.visOn && !A.paused) ? requestAnimationFrame(visTick) : 0;
}
function startVis() { if (MP.visOn && !MP.raf && !A.paused) MP.raf = requestAnimationFrame(visTick); }
function stopVis() { MP.visOn = false; if (MP.raf) cancelAnimationFrame(MP.raf); MP.raf = 0; }

// ---------- Media Session (ecranul blocat) ----------
function msSession() {
  const ms = navigator.mediaSession; if (!ms) return;
  const t = MP.cur;
  try {
    if (t && typeof MediaMetadata !== 'undefined') ms.metadata = new MediaMetadata({ title: t.title, artist: 'Mozaic Clasic', album: dirName(t.dir) });
    ms.playbackState = !t ? 'none' : (A.paused ? 'paused' : 'playing');
  } catch { /* neacceptat de platformă */ }
}

function refreshToday() { Promise.resolve(WM.renderToday()).catch(() => {}); }

function onState() {
  updateUI();
  if (MP.visOn) { if (A.paused) drawVis(); else startVis(); }
  msSession(); refreshToday();
}

A.preload = 'auto';
A.volume = (WM.prefs['media.vol'] ?? 80) / 100;
A.addEventListener('timeupdate', () => {
  if (!MP.drag) updateProgress();
  updateTime();
  if (isFinite(A.duration) && A.duration > 0) { try { navigator.mediaSession?.setPositionState({ duration: A.duration, playbackRate: A.playbackRate, position: Math.min(A.currentTime, A.duration) }); } catch { /* opțional */ } }
});
A.addEventListener('loadedmetadata', () => { updateTime(); updateProgress(); msSession(); });
A.addEventListener('durationchange', updateTime);
A.addEventListener('play', onState);
A.addEventListener('pause', onState);
A.addEventListener('ended', () => step(1));
A.addEventListener('error', () => { if (MP.cur) WM.bubble('Redare', `Nu se poate reda „${MP.cur.title}”.`, { icon: 'warn' }); });

if (navigator.mediaSession) {
  const on = (action, fn) => { try { navigator.mediaSession.setActionHandler(action, fn); } catch { /* neacceptat */ } };
  on('play', () => playCur());
  on('pause', () => A.pause());
  on('previoustrack', () => step(-1));
  on('nexttrack', () => step(1));
  on('seekto', d => { if (d.seekTime != null) A.currentTime = d.seekTime; });
}

function buildMedia(win) {
  const U = MP.U;
  U.tt = h('div', { class: 'mdp-tt' });
  U.ttS = h('span', {});
  U.tt.append(U.ttS);
  U.al = h('div', { class: 'mdp-al' });
  U.tm = h('div', { class: 'mdp-tm' }, '0:00 / 0:00');
  U.cv = h('canvas', { class: 'mdp-vis', width: 452, height: 80 });

  U.pgF = h('i', { class: 'fl' });
  U.pgK = h('i', { class: 'kn' });
  U.pg = h('div', { class: 'mdp-pg' }, h('div', { class: 'tr' }, U.pgF), U.pgK);
  const scrub = (e, commit) => {
    const r = U.pg.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    updateProgress(p);
    if (commit && isFinite(A.duration) && A.duration > 0) A.currentTime = p * A.duration;
  };
  U.pg.addEventListener('pointerdown', e => { U.pg.setPointerCapture(e.pointerId); MP.drag = true; scrub(e, false); });
  U.pg.addEventListener('pointermove', e => { if (MP.drag) scrub(e, false); });
  const endDrag = e => { if (!MP.drag) return; MP.drag = false; scrub(e, true); };
  U.pg.addEventListener('pointerup', endDrag);
  U.pg.addEventListener('pointercancel', () => { MP.drag = false; updateProgress(); });

  U.pb = h('button', { class: 'mdp-rb big', title: 'Redare / pauză', onclick: () => togglePlay() });
  U.pv = h('button', { class: 'mdp-rb', title: 'Anterior', html: PREV_SVG, onclick: prev });
  U.nx = h('button', { class: 'mdp-rb', title: 'Următor', html: NEXT_SVG, onclick: () => step(1) });

  U.vol = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Volum',
    oninput: e => { A.volume = e.target.value / 100; },
    onchange: () => { WM.prefs['media.vol'] = Math.round(A.volume * 100); WM.savePrefs(); } });

  U.sh = h('button', { onclick: () => toggle('shuffle') }, 'Amestecare');
  U.rp = h('button', { onclick: () => toggle('repeat') }, 'Repetare');

  const top = h('div', { class: 'mdp-top' },
    h('div', { class: 'mdp-cov', html: NOTE_SVG }),
    h('div', { class: 'mdp-inf' }, U.tt, U.al, U.tm));

  U.play = h('div', { class: 'mdp-scr mdp-play' },
    top, U.cv, U.pg,
    h('div', { class: 'mdp-ctl' }, U.pv, U.pb, U.nx),
    h('div', { class: 'mdp-vr' }, h('span', { html: SPK_SVG }), U.vol),
    h('div', { class: 'mdp-tg' }, U.sh, U.rp));

  U.lib = h('div', { class: 'mdp-scr mdp-libscr' });
  win.append(U.play, U.lib);
}

// =====================================================================
//  IMAGINI ȘI VIDEO
// =====================================================================
const IM = {
  items: [], list: [], folder: 'all',
  sort: WM.prefs['imagini.sort'] === 'name' ? 'name' : 'date',
  screen: 'grid', vi: 0, timer: 0, rot: 0, z: 1, ox: 0, oy: 0, dx: 0, img: null, r: null, U: {},
};
const CAM_DIR = '/Pictures/Cameră';
const PHONE_DIR = '/Pictures';
let lastTap = 0;

async function loadMedia() {
  const get = async kind => {
    try {
      const j = await WM.api('/find?kind=' + kind);
      return (j.items || []).map(i => ({
        path: i.path, name: i.name || baseName(i.path), size: i.size ?? null, mtime: i.mtime ?? null,
        kind, dir: WM.parentOf(i.path),
      }));
    } catch { return []; }
  };
  const [a, b] = await Promise.all([get('image'), get('video')]);
  IM.items = a.concat(b);
  sortItems();
}

function sortItems() {
  IM.items.sort(IM.sort === 'name' ? byName : (x, y) => (y.mtime || 0) - (x.mtime || 0));
}

const visible = () => IM.folder === 'all' ? IM.items : IM.items.filter(i => i.dir === IM.folder);
const dirsOf = () => [...new Set(IM.items.map(i => i.dir))].sort((a, b) => dirName(a).localeCompare(dirName(b), 'ro'));

function thumbMenu(it, i) {
  return [
    { label: 'Deschidere', run: () => openView(i) },
    { label: 'Setare ca fundal Azi', disabled: it.kind === 'video', run: () => setWall(it) },
    '-',
    { label: 'Ștergere', run: () => delItem(it) },
  ];
}

function renderGrid() {
  const U = IM.U; if (!U.grid) return;
  const dirs = dirsOf();
  if (IM.folder !== 'all' && !dirs.includes(IM.folder)) IM.folder = 'all';
  U.sel.innerHTML = '';
  U.sel.append(h('option', { value: 'all' }, 'Toate'), ...dirs.map(d => h('option', { value: d }, dirName(d))));
  U.sel.value = IM.folder;

  const list = visible();
  U.grid.innerHTML = '';
  U.grid.append(h('button', { class: 'imd-c imd-cam', title: 'Fă o fotografie sau un videoclip', onclick: camera },
    h('span', { html: CAM_SVG }), h('span', {}, 'Cameră')));
  list.forEach((it, i) => {
    const media = it.kind === 'video'
      ? h('video', { src: WM.fileUrl(it.path) + '#t=0.1', preload: 'metadata', muted: true, playsinline: true })
      : h('img', { src: WM.fileUrl(it.path), loading: 'lazy', alt: '' });
    const cell = h('button', { class: 'imd-c', title: it.name, onclick: () => openView(i) },
      media, it.kind === 'video' ? h('span', { class: 'pl', html: TRI_SVG }) : null);
    WM.hold(cell, (e, p) => WM.ctxMenu(thumbMenu(it, i), p));
    U.grid.append(cell);
  });
  if (!list.length) U.grid.append(h('div', { class: 'imd-empty' }, 'Nu există imagini sau videoclipuri.'));
}

function gridMenu() {
  return [
    { label: 'Încărcare din telefon', run: uploadPhone },
    { label: 'Prezentare', run: presentFromGrid },
    '-',
    { label: 'Sortare după dată', checked: IM.sort === 'date', run: () => setSort('date') },
    { label: 'Sortare după nume', checked: IM.sort === 'name', run: () => setSort('name') },
    '-',
    { label: 'Ștergere', run: () => WM.bubble('Ștergere', 'Ține apăsat pe o miniatură și alege „Ștergere”.', { icon: 'info', timeout: 6000 }) },
  ];
}

function viewMenu() {
  const it = IM.list[IM.vi], v = !it || it.kind === 'video';
  return [
    { label: 'Prezentare', checked: !!IM.timer, run: toggleShow },
    { label: 'Rotire', disabled: v, run: () => { IM.rot = (IM.rot + 90) % 360; fitImg(); } },
    { label: 'Setare ca fundal Azi', disabled: v, run: () => setWall(it) },
    { label: 'Descărcare', run: () => download(it) },
    { label: 'Ștergere', run: () => delItem(it) },
    { label: 'Proprietăți', run: () => props(it) },
  ];
}

function setScreen(s) {
  if (s !== 'view') stopShow();
  IM.screen = s;
  const U = IM.U, r = IM.r;
  U.gscr.classList.toggle('hidden', s !== 'grid');
  U.view.classList.toggle('on', s === 'view');
  if (s === 'view') {
    WM.setOk(r, 'ok');
    WM.soft(r, { label: 'Înapoi', run: () => setScreen('grid') }, { label: 'Meniu', menu: viewMenu });
  } else {
    WM.setTitle(r, 'Imagini și video');
    WM.setOk(r, 'x');
    WM.soft(r, { label: 'Cameră', run: camera }, { label: 'Meniu', menu: gridMenu });
    renderGrid();
  }
}

function openView(i) {
  IM.list = visible();
  if (!IM.list[i]) return;
  IM.vi = i;
  setScreen('view');
  showItem();
}

function showItem() {
  const it = IM.list[IM.vi]; if (!it) return;
  const U = IM.U;
  IM.rot = 0; IM.z = 1; IM.ox = 0; IM.oy = 0; IM.dx = 0; IM.img = null;
  U.stage.innerHTML = '';
  if (it.kind === 'video') {
    U.stage.append(h('video', { src: WM.fileUrl(it.path), controls: true, playsinline: true, preload: 'metadata' }));
  } else {
    const im = h('img', { src: WM.fileUrl(it.path), draggable: 'false', alt: '' });
    im.addEventListener('load', fitImg);
    U.stage.append(im);
    IM.img = im;
    fitImg();
  }
  U.cnt.textContent = `${IM.vi + 1} / ${IM.list.length}`;
  WM.setTitle(IM.r, it.name);
}

function fitImg() {
  const im = IM.img; if (!im) return;
  const W = IM.U.stage.clientWidth, H = IM.U.stage.clientHeight;
  const quarter = IM.rot % 180 !== 0;
  im.style.maxWidth = (quarter ? H : W) + 'px';
  im.style.maxHeight = (quarter ? W : H) + 'px';
  applyTransform();
}

function applyTransform() {
  const im = IM.img; if (!im) return;
  im.style.transform = `translate(-50%,-50%) translate(${IM.ox + IM.dx}px,${IM.oy}px) rotate(${IM.rot}deg) scale(${IM.z})`;
}

function navi(d) {
  const j = IM.vi + d;
  if (j < 0 || j >= IM.list.length) return;
  IM.vi = j; showItem();
}

// prezentare: avansează la următoarea imagine la 3 secunde
function startShow() {
  if (IM.timer) return;
  if (!IM.list.some(i => i.kind === 'image')) { WM.bubble('Prezentare', 'Nu există imagini.', { icon: 'image', timeout: 3000 }); return; }
  IM.timer = setInterval(() => {
    const n = IM.list.length;
    for (let k = 1; k <= n; k++) {
      const j = (IM.vi + k) % n;
      if (IM.list[j].kind === 'image') { IM.vi = j; showItem(); return; }
    }
  }, 3000);
}
function stopShow() { if (IM.timer) clearInterval(IM.timer); IM.timer = 0; }
function toggleShow() { if (IM.timer) stopShow(); else startShow(); }

function presentFromGrid() {
  IM.list = visible();
  const i = IM.list.findIndex(x => x.kind === 'image');
  if (i < 0) { WM.bubble('Prezentare', 'Nu există imagini.', { icon: 'image', timeout: 3000 }); return; }
  openView(i); startShow();
}

function setSort(s) {
  IM.sort = s; WM.prefs['imagini.sort'] = s; WM.savePrefs();
  sortItems(); renderGrid();
}

async function reload() {
  await loadMedia();
  if (IM.screen === 'grid') renderGrid();
}

// fotografiere/filmare cu camera telefonului (capture) — pickFiles se apelează direct din gest
async function camera() {
  const f = await WM.pickFiles({ accept: 'image/*,video/*', capture: true });
  if (f.length) { await WM.uploadFiles(f, CAM_DIR); await reload(); }
}
async function uploadPhone() {
  const f = await WM.pickFiles({ accept: 'image/*,video/*' });
  if (f.length) { await WM.uploadFiles(f, PHONE_DIR); await reload(); }
}

function setWall(it) {
  if (!it || it.kind !== 'image') return;
  WM.prefs.wallpaper = it.path; WM.savePrefs();
  WM.bubble('Fundal', 'Ecranul Azi are acum această imagine.', { icon: 'image', timeout: 3000 });
}

function download(it) {
  if (!it) return;
  const a = h('a', { href: WM.fileUrl(it.path, true), download: it.name });
  document.body.append(a); a.click(); a.remove();
}

function props(it) {
  if (!it) return;
  WM.bubble(it.name, [WM.size(it.size), it.mtime ? WM.shortDate(it.mtime) : '', dirName(it.dir)].filter(Boolean).join(' · '),
    { icon: it.kind === 'video' ? 'video' : 'image', timeout: 6000 });
}

async function delItem(it) {
  if (!it) return;
  const k = await WM.msgbox('Ștergere', `Ștergi „${it.name}”?`, ['Da', 'Nu'], 'question');
  if (k !== 0) return;
  try { await WM.api('/delete', { json: { path: it.path } }); }
  catch { WM.msgbox('Eroare', 'Nu s-a putut șterge fișierul.', ['ok'], 'warn'); return; }
  IM.items = IM.items.filter(x => x.path !== it.path);
  IM.list = IM.list.filter(x => x.path !== it.path);
  if (IM.screen === 'view') {
    if (!IM.list.length) { setScreen('grid'); return; }
    IM.vi = Math.min(IM.vi, IM.list.length - 1);
    showItem();
  } else renderGrid();
}

// =====================================================================
//  ÎNREGISTRARE
// =====================================================================
WM.register({
  id: 'media',
  name: 'Media Player',
  icon: 'media',
  todayOrder: 35,
  build(win, st, r) {
    MP.r = r;
    buildMedia(win);
    showScreen('play');
  },
  show(win, st, arg, r) {
    MP.r = r; MP.visOn = true;
    if (A.paused) drawVis(); else startVis();
    const afterLoad = () => { if (MP.screen === 'lib') renderLib(); };
    loadLib().then(afterLoad);
    if (arg && arg.path) { openPath(arg.path).then(() => showScreen('play')); return; }
    showScreen(MP.screen);
  },
  hide() {
    // nu oprim redarea: doar vizualizatorul
    stopVis();
  },
  kill() { stopVis(); },
  onOk() {
    if (MP.screen === 'lib') showScreen('play');
    else WM.close();
  },
  today: async () => {
    const t = MP.cur; if (!t) return null;
    return {
      icon: 'media',
      t1: '♪ ' + t.title,
      t2: A.paused ? 'în pauză' : 'în redare',
      open: () => WM.open('media'),
    };
  },
});

WM.register({
  id: 'imagini',
  name: 'Imagini și video',
  icon: 'image',
  build(win, st, r) {
    IM.r = r;
    const U = IM.U;
    U.sel = h('select', { class: 'fld', 'aria-label': 'Dosar', onchange: e => { IM.folder = e.target.value; renderGrid(); } });
    U.grid = h('div', { class: 'imd-grid' });
    U.gscr = h('div', { class: 'imd-gscr' }, h('div', { class: 'imd-bar' }, U.sel), h('div', { class: 'body' }, U.grid));

    U.stage = h('div', { class: 'imd-stage' });
    U.cnt = h('div', { class: 'imd-cnt' });
    U.view = h('div', { class: 'imd-view' }, U.stage, U.cnt);
    win.append(U.gscr, U.view);

    // gesturi în vizualizator: glisare (următoarea/anterioara), atingere dublă (2x), tragere când e mărit
    let gs = null;
    U.stage.addEventListener('pointerdown', e => {
      const it = IM.list[IM.vi];
      if (!it || it.kind === 'video') return;
      U.stage.setPointerCapture(e.pointerId);
      gs = { x: e.clientX, y: e.clientY, ox: IM.ox, oy: IM.oy, moved: 0 };
    });
    U.stage.addEventListener('pointermove', e => {
      if (!gs) return;
      const dx = e.clientX - gs.x, dy = e.clientY - gs.y;
      gs.moved = Math.max(gs.moved, Math.hypot(dx, dy));
      if (IM.z > 1) { IM.ox = gs.ox + dx; IM.oy = gs.oy + dy; }
      else IM.dx = dx;
      applyTransform();
    });
    const up = e => {
      if (!gs) return;
      const g = gs; gs = null;
      const dx = e.clientX - g.x;
      if (IM.z === 1 && Math.abs(dx) > 50 && g.moved > 30) { IM.dx = 0; navi(dx < 0 ? 1 : -1); return; }
      IM.dx = 0; applyTransform();
      if (g.moved < 10) {
        const now = Date.now();
        if (now - lastTap < 320) {
          lastTap = 0;
          IM.z = IM.z > 1 ? 1 : 2;
          if (IM.z === 1) { IM.ox = 0; IM.oy = 0; }
          applyTransform();
        } else lastTap = now;
      }
    };
    U.stage.addEventListener('pointerup', up);
    U.stage.addEventListener('pointercancel', () => { gs = null; IM.dx = 0; applyTransform(); });

    setScreen('grid');
  },
  show(win, st, arg, r) {
    IM.r = r;
    loadMedia().then(() => {
      if (arg && arg.path) {
        IM.folder = 'all';
        IM.list = visible();
        const i = IM.list.findIndex(x => x.path === arg.path);
        if (i >= 0) openView(i); else setScreen('grid');
        return;
      }
      if (IM.screen === 'grid') renderGrid();
    });
  },
  hide() {
    stopShow();
    IM.U.stage?.querySelector('video')?.pause();
  },
  kill() { stopShow(); },
  onOk() {
    if (IM.screen === 'view') setScreen('grid');
    else WM.close();
  },
});

})();
