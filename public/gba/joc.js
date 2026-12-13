// Ludoteca GBA — pagina jocului. Emulatorul e mGBA (MPL-2.0) compilat în WebAssembly (vendor/mgba).
// Jocul vine de pe server (și stă în telefon doar cât e printre ultimele jucate); salvarea din joc, locurile de
// salvare rapidă și „continuă de unde ai rămas” se trimit pe server, deci se pot relua de pe orice dispozitiv.
import mGBA from '/vendor/mgba/mgba.wrapper.js';
import { Comenzi } from './comenzi.js';

const q = new URLSearchParams(location.search);
const JOC = q.get('joc') || '';
const BAZA = JOC.replace(/\.gba$/i, '');
const DIR = '/Jocuri/GBA';
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NUME = BAZA.replace(/[_.]+/g, ' ').replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim() || BAZA;
document.title = NUME + ' · Ludoteca';
try { const a = JSON.parse(localStorage.getItem('mozaic') || '{}').accent; if (a) document.documentElement.style.setProperty('--acc', a); } catch { /* implicit */ }

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (k === 'style') Object.assign(e.style, v); else if (v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}
let tStare = 0, tLed = 0;
function stare(t, ms = 1800) { const s = $('stare'); s.textContent = t; s.classList.add('vede'); clearTimeout(tStare); tStare = setTimeout(() => s.classList.remove('vede'), ms); }
// beculețul de sub ecran: verde cât timp o salvare a ajuns pe server, roșu dacă n-a ajuns
function led(ok) { const l = $('led'); l.className = ok ? 'ok' : 'rau'; clearTimeout(tLed); if (ok) tLed = setTimeout(() => { l.className = ''; }, 1200); }
$('nume').textContent = NUME;
$('titluDecor').textContent = NUME;
const cand = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- server ----------
class Expirat extends Error {}
const urlSal = tip => '/api/gba/salvare?joc=' + encodeURIComponent(JOC) + '&tip=' + tip;
async function ia(tip) {
  const r = await fetch(urlSal(tip), { cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Expirat();
  if (!r.ok) throw new Error('eroare ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}
async function pune(tip, data) {
  const r = await fetch(urlSal(tip), { method: 'PUT', headers: { 'x-mozaic': '1' }, body: data });
  if (r.status === 401) throw new Expirat();
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'eroare ' + r.status);
}
async function infoJoc() {
  const r = await fetch('/api/gba/lista', { cache: 'no-store' });
  if (r.status === 401) throw new Expirat();
  const j = await r.json();
  return j.jocuri.find(g => g.id === JOC) || null;
}

// ---------- jocul în telefon: Cache Storage, doar ultimele jucate (max 6 jocuri / 256 MB) ----------
const CACHE = 'ludoteca-gba-v1', META = 'ludoteca-gba-cache', LIM = { n: 6, b: 256 << 20 };
const meta = () => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
async function descarca(info, progres) {
  const v = Math.round(info.t), cheie = '/ludoteca/' + encodeURIComponent(JOC) + '?v=' + v;
  const c = self.caches ? await caches.open(CACHE).catch(() => null) : null;
  const m = meta();
  if (c) {
    const hit = await c.match(cheie);
    if (hit) { m[JOC] = { t: Date.now(), marime: info.marime, cheie }; localStorage.setItem(META, JSON.stringify(m)); return new Uint8Array(await hit.arrayBuffer()); }
  }
  const r = await fetch('/api/file?path=' + encodeURIComponent(DIR + '/' + JOC));
  if (r.status === 401) throw new Expirat();
  if (!r.ok) throw new Error('nu găsesc jocul pe server (' + r.status + ')');
  const tot = +r.headers.get('content-length') || info.marime || 0;
  const rd = r.body.getReader(), buc = [];
  let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; buc.push(value); n += value.length; progres(n, tot); }
  const rom = new Uint8Array(n); let o = 0; for (const b of buc) { rom.set(b, o); o += b.length; }
  if (c) {
    try {
      if (m[JOC] && m[JOC].cheie !== cheie) await c.delete(m[JOC].cheie);
      await c.put(cheie, new Response(rom, { headers: { 'Content-Type': 'application/octet-stream' } }));
      m[JOC] = { t: Date.now(), marime: n, cheie };
      // cele mai vechi ies din telefon (rămân pe server)
      const ord = Object.entries(m).sort((a, b) => b[1].t - a[1].t);
      let b = 0;
      for (const [i, [id, x]] of ord.entries()) { b += x.marime || 0; if (i >= LIM.n || (i > 0 && b > LIM.b)) { await c.delete(x.cheie); delete m[id]; } }
      localStorage.setItem(META, JSON.stringify(m));
    } catch { /* telefonul n-are loc: jocul merge oricum, doar nu rămâne în cache */ }
  }
  return rom;
}

// ---------- emulatorul ----------
let M = null, Pth = null, FS = null, meniuDeschis = false, rapid = false, pornit = false;
const exista = p => { try { return FS.analyzePath(p).exists; } catch { return false; } };
const mtime = p => { try { return +FS.stat(p).mtime; } catch { return 0; } };
const golesteDosar = d => { try { for (const n of FS.readdir(d)) if (n !== '.' && n !== '..') { try { FS.unlink(d + '/' + n); } catch { /* dosar */ } } } catch { /* lipsește */ } };
// așteaptă un fișier nou scris de emulator într-un dosar (mGBA scrie din firul lui)
async function fisierNou(dir, dupa, filtru, ms = 2500) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      const f = FS.readdir(dir).filter(n => n !== '.' && n !== '..' && filtru(n)).map(n => dir + '/' + n).filter(p => mtime(p) >= dupa).sort((a, b) => mtime(b) - mtime(a))[0];
      if (f) {
        // mGBA scrie din firul lui: așteptăm până când mărimea nu se mai schimbă
        let a = -1;
        for (let i = 0; i < 20; i++) { const b = FS.stat(f).size; if (b > 0 && b === a) return f; a = b; await sleep(70); }
        return f;
      }
    } catch { /* încă nu există */ }
    await sleep(80);
  }
  return null;
}
async function poza() {
  const t = Date.now() - 1000;
  try { M.screenshot('mz-' + Date.now() + '.png'); } catch { return null; }
  const f = await fisierNou(Pth.screenshotsPath, t, n => /\.png$/i.test(n), 1500);
  if (!f) return null;
  const d = FS.readFile(f); try { FS.unlink(f); } catch { /* ok */ }
  return d;
}

// salvarea din joc (baterie): trimisă pe server la 1.5 s după ce jocul o schimbă
let tSav = 0, savInCurs = Promise.resolve();
function programeazaSav() { clearTimeout(tSav); tSav = setTimeout(trimiteSav, 1500); }
function trimiteSav() {
  clearTimeout(tSav);
  savInCurs = savInCurs.then(async () => {
    const n = M?.saveName;
    if (!n || !exista(n)) return;
    const d = FS.readFile(n);
    if (!d.length) return;   // jocul nu are salvare pe baterie
    try { await pune('sav', d); led(true); stare('salvat'); } catch (e) { led(false); stare(e instanceof Expirat ? 'sesiune expirată: salvarea nu a ajuns pe server' : 'salvarea nu a ajuns pe server', 4000); }
  });
  return savInCurs;
}
// „continuă de unde ai rămas”: starea automată + o poză, la ieșire, la ascunderea paginii și cel mult o dată pe minut
let capturat = null, tAuto = 0, autoInCurs = null;
async function trimiteAuto(forteaza) {
  if (!pornit) return;
  if (autoInCurs) return autoInCurs;
  autoInCurs = (async () => {
    try {
      if (forteaza) { const p = new Promise(r => { capturat = r; setTimeout(r, 900); }); M.forceAutoSaveState(); await p; capturat = null; }
      const s = M.getAutoSaveState();
      if (!s) return;
      await pune('auto', s.data);
      tAuto = Date.now(); led(true);
      const p = await poza(); if (p) await pune('pauto', p).catch(() => {});
    } catch (e) { led(false); if (e instanceof Expirat) stare('sesiune expirată', 4000); }
  })().finally(() => { autoInCurs = null; });
  return autoInCurs;
}

async function porneste() {
  const t = $('iTitlu'), sub = $('iSub'), bara = $('iBara');
  t.textContent = NUME;
  if (!JOC) return eroare('niciun joc ales');
  if (!self.crossOriginIsolated) return eroare('pagina nu e „izolată”, iar emulatorul are nevoie de asta. Actualizează serverul Mozaic.');
  try {
    sub.textContent = 'caut jocul…';
    const info = await infoJoc();
    if (!info) return eroare('jocul nu mai e în bibliotecă');
    sub.textContent = 'descarc jocul…';
    const [rom] = await Promise.all([
      descarca(info, (n, tot) => { bara.style.width = (tot ? Math.min(100, n / tot * 100) : 50) + '%'; sub.textContent = 'descarc jocul… ' + (n / 1048576).toFixed(1) + (tot ? ' / ' + (tot / 1048576).toFixed(1) : '') + ' MB'; }),
      (async () => { M = await mGBA({ canvas: $('canvas') }); await M.FSInit(); })(),
    ]);
    bara.style.width = '100%';
    sub.textContent = 'pornesc…';
    FS = M.FS; Pth = M.filePaths();
    const setari = { restoreAutoSaveStateOnLoad: false, autoSaveStateEnable: true, autoSaveStateTimerIntervalSeconds: 30, rewindEnable: false };
    M.setCoreSettings(setari);
    // în emulator ținem doar jocul de acum: telefonul nu adună copii ale jocurilor în IndexedDB
    golesteDosar(Pth.gamePath);
    const cale = Pth.gamePath + '/' + JOC;
    FS.writeFile(cale, rom);
    const sav = await ia('sav');
    const caleSav = Pth.savePath + '/' + BAZA + '.sav';
    if (sav) FS.writeFile(caleSav, sav);
    M.addCoreCallbacks({
      saveDataUpdatedCallback: programeazaSav,
      autoSaveStateCapturedCallback: () => { if (capturat) capturat(); else if (Date.now() - tAuto > 60000) trimiteAuto(false); },
      coreCrashedCallback: () => eroare('emulatorul s-a oprit (jocul poate fi stricat sau nu e un joc GBA)'),
    });
    if (!M.loadGame(cale)) return eroare('nu pot porni jocul: fișierul nu pare un joc GBA bun');
    M.setCoreSettings(setari);
    pornit = true;
    // dacă salvarea era doar în telefon (n-a ajuns pe server data trecută), o trimitem acum
    if (!sav && M.saveName && exista(M.saveName)) trimiteSav();
    const auto = q.get('nou') === '1' ? null : await ia('auto');
    if (auto) {
      await M.uploadAutoSaveState(M.autoSaveStateName, auto);
      if (M.loadAutoSaveState()) stare('continui de unde ai rămas', 2500);
    }
    $('incarcare').classList.add('gata');
    try { FS.syncfs(false, () => {}); } catch { /* ok */ }
  } catch (e) {
    console.error(e);
    eroare(e instanceof Expirat ? 'sesiunea Mozaic a expirat. Deschide Mozaic, intră din nou și pornește jocul de acolo.' : (e.message || String(e)));
  }
}
function eroare(text) {
  const box = $('incarcare'); box.classList.remove('gata');
  $('iTitlu').textContent = 'nu merge';
  $('iSub').textContent = text;
  $('iBara').style.width = '0';
  if (!box.querySelector('.btn')) box.append(h('button', { class: 'btn acc', onclick: iesi }, 'înapoi în bibliotecă'));
}

// ---------- comenzi (public/gba/comenzi.js) ----------
let audioPornit = false, ecranPornit = null;
async function tineEcranul() { try { if (!ecranPornit && !document.hidden) ecranPornit = await navigator.wakeLock?.request('screen'); ecranPornit?.addEventListener?.('release', () => { ecranPornit = null; }); } catch { /* nu se poate */ } }
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const CMD = Comenzi({
  apasa: b => { try { M.buttonPress(b); } catch { /* ok */ } },
  elibereaza: b => { try { M.buttonUnpress(b); } catch { /* ok */ } },
  activ: () => pornit && !meniuDeschis,
  laMeniu: () => meniuDeschis ? inchideMeniu() : deschideMeniu(),
  mesaj: t => stare(t, 2500),
  primaAtingere: () => {
    if (!audioPornit && M?.SDL2?.audioContext) { M.SDL2.audioContext.resume?.(); audioPornit = true; }
    tineEcranul();
    // în browser (nu ca aplicație instalată) cerem tot ecranul, ca să nu mai fie bara de adrese
    if (!standalone && !document.fullscreenElement && pornit && !iesire) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  },
});
document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); meniuDeschis ? inchideMeniu() : deschideMeniu(); }
  if (!audioPornit && M?.SDL2?.audioContext) { M.SDL2.audioContext.resume?.(); audioPornit = true; }
});
// ⏩: atingere = pornește/oprește viteza ×3; ținut apăsat = rapid doar cât ții
const bR = $('bRapid');
let tR = 0, tinut = false;
const setRapid = on => { rapid = on; bR.classList.toggle('activ', on); try { M.setFastForwardMultiplier(on ? 3 : 1); } catch { /* ok */ } };
bR.addEventListener('pointerdown', e => { e.preventDefault(); tinut = false; tR = setTimeout(() => { tinut = true; setRapid(true); navigator.vibrate?.(10); }, 280); });
bR.addEventListener('pointerup', () => { clearTimeout(tR); if (tinut) setRapid(false); else { setRapid(!rapid); stare(rapid ? 'viteză ×3' : 'viteză normală'); } });
bR.addEventListener('pointercancel', () => { clearTimeout(tR); if (tinut) setRapid(false); });
$('bMeniu').onclick = () => deschideMeniu();

// ---------- meniul ----------
async function deschideMeniu() {
  if (!pornit || meniuDeschis) return;
  meniuDeschis = true; CMD.elibereazaTot();
  try { M.pauseGame(); } catch { /* ok */ }
  const m = $('meniu'); m.hidden = false;
  const sloturi = h('div', { class: 'sloturi' });
  const sunet = () => { try { return M.getVolume() > 0; } catch { return true; } };
  const bSunet = h('button', { class: 'btn' }, sunet() ? 'sunet: pornit' : 'sunet: oprit');
  bSunet.onclick = () => { try { M.setVolume(sunet() ? 0 : 100); } catch { /* ok */ } bSunet.textContent = sunet() ? 'sunet: pornit' : 'sunet: oprit'; localStorage.setItem('ludoteca-volum', sunet() ? '100' : '0'); };
  m.replaceChildren(h('div', { class: 'm' },
    h('h1', {}, NUME), h('div', { class: 'sub' }, 'jocul e pe pauză'),
    h('div', { class: 'rand', style: { marginTop: '16px' } },
      h('button', { class: 'btn acc', onclick: inchideMeniu }, 'continuă'),
      h('button', { class: 'btn', onclick: iesi }, 'ieși în bibliotecă')),
    h('h2', {}, 'salvări rapide'),
    h('div', { class: 'sub', style: { margin: '-4px 0 10px' } }, 'Salvează oricând, exact în momentul ăsta. Stau pe server, le găsești și de pe alt dispozitiv.'),
    sloturi,
    h('h2', {}, 'controale'),
    CMD.panou(h),
    h('h2', {}, 'altele'),
    h('div', { class: 'rand' }, bSunet,
      h('button', { class: 'btn', onclick: async () => { if (!confirm('Repornești jocul? Ce n-ai salvat se pierde.')) return; try { M.quickReload(); } catch { /* ok */ } inchideMeniu(); } }, 'repornește jocul')),
    h('div', { class: 'sub', style: { marginTop: '18px' } }, 'Salvarea din joc se trimite singură pe server (beculețul de sub ecran se aprinde verde). La ieșire se păstrează și locul exact unde ai rămas. ⏩ atins = viteză ×3, ținut = rapid cât ții. Controller: se ascund butoanele de pe ecran; Home sau Select+Start = meniu. Tastatură: săgeți, X = A, Z = B, A = L, S = R, Enter = Start, Backspace = Select, Esc = meniu.')));
  let info = null;
  try { info = await infoJoc(); } catch { /* fără rețea: sloturile apar goale */ }
  const sl = info?.salvari?.sloturi || {};
  for (let n = 1; n <= 4; n++) {
    const s = sl[n] || {};
    const pz = h('div', { class: 'poza' }, s.t ? '' : String(n));
    if (s.poza) pz.style.backgroundImage = `url(${urlSal('png' + n)}&_=${s.poza})`;
    const tt = h('div', { class: 't' }, s.t ? 'locul ' + n + ' · ' + cand(s.t) : 'locul ' + n + ' · gol');
    const bInc = h('button', { class: 'btn', onclick: () => incarcaLoc(n) }, 'încarcă');
    if (!s.t) bInc.disabled = true, bInc.style.opacity = '.4';
    sloturi.append(h('div', { class: 'slot' }, pz, tt, h('div', { class: 'rand' },
      h('button', { class: 'btn', onclick: async ev => {
        if (s.t && !confirm('Scrii peste salvarea din locul ' + n + '?')) return;
        ev.target.textContent = '…';
        const ok = await salveazaLoc(n);
        ev.target.textContent = 'salvează';
        if (ok) { inchideMeniu(); stare('salvat în locul ' + n); }
      } }, 'salvează'), bInc)));
  }
}
function inchideMeniu() {
  meniuDeschis = false; $('meniu').hidden = true;
  try { M.resumeGame(); } catch { /* ok */ }
}
async function salveazaLoc(n) {
  const t = Date.now() - 1000;
  try {
    if (!M.saveState(n)) throw new Error('emulatorul nu a putut salva');
    const f = await fisierNou(Pth.saveStatePath, t, x => x.endsWith('.ss' + n));
    if (!f) throw new Error('nu găsesc salvarea făcută');
    await pune('ss' + n, FS.readFile(f));
    try { M.resumeGame(); await sleep(50); M.pauseGame(); } catch { /* ok */ }
    const p = await poza(); if (p) await pune('png' + n, p).catch(() => {});
    return true;
  } catch (e) { alert(e instanceof Expirat ? 'Sesiunea Mozaic a expirat; salvarea nu a ajuns pe server.' : 'Nu am putut salva: ' + e.message); return false; }
}
async function incarcaLoc(n) {
  try {
    const d = await ia('ss' + n);
    if (!d) throw new Error('locul e gol');
    FS.writeFile(Pth.saveStatePath + '/' + BAZA + '.ss' + n, d);
    if (!M.loadState(n)) throw new Error('salvarea nu se potrivește cu jocul');
    inchideMeniu(); stare('am încărcat locul ' + n);
  } catch (e) { alert('Nu am putut încărca: ' + e.message); }
}

// ---------- ieșire și pauză automată ----------
let iesire = false;
async function iesi() {
  if (iesire) return; iesire = true;
  $('meniu').hidden = true;
  const box = $('incarcare'); box.classList.remove('gata'); $('iTitlu').textContent = 'salvez…'; $('iSub').textContent = ''; box.querySelector('.btn')?.remove();
  if (pornit) { try { M.pauseGame(); } catch { /* ok */ } await Promise.race([Promise.all([trimiteSav(), trimiteAuto(true)]), sleep(6000)]); }
  try { M?.quitGame(); } catch { /* ok */ }
  const ref = document.referrer && new URL(document.referrer).origin === location.origin;
  if (ref && history.length > 1) history.back(); else location.replace('/#ludoteca');
  setTimeout(() => location.replace('/#ludoteca'), 1500);
}
document.addEventListener('visibilitychange', () => {
  if (!pornit || iesire) return;
  if (document.hidden) { CMD.elibereazaTot(); try { M.pauseGame(); } catch { /* ok */ } trimiteSav(); trimiteAuto(true); }
  else { tineEcranul(); if (!meniuDeschis) { try { M.resumeGame(); } catch { /* ok */ } } }
});
addEventListener('pagehide', () => { if (pornit && !iesire) { trimiteSav(); trimiteAuto(true); } });
history.pushState({ joc: 1 }, '');
addEventListener('popstate', () => { if (iesire) return; history.pushState({ joc: 1 }, ''); meniuDeschis ? inchideMeniu() : deschideMeniu(); });

porneste().then(() => { const v = localStorage.getItem('ludoteca-volum'); if (v === '0') try { M.setVolume(0); } catch { /* ok */ } });
