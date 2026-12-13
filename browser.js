'use strict';
// Browser la distanță: un Chromium real pe server, transmis ca imagine pe telefon.
// Telefonul trimite atingeri / scroll / taste; serverul trimite cadre JPEG + starea filelor.
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const STATE = process.env.STATE || '/state';
const DOWNLOADS = path.join(process.env.ROOT || '/data/home', 'Downloads');
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const HOME_URL = 'https://duckduckgo.com/';
const IDLE_MS = 15 * 60 * 1000;

let browser = null, launching = null;
let tabs = [];          // { page, cdp }
let cur = 0;
let client = null;      // ws-ul activ (ultimul conectat preia controlul)
let view = { width: 400, height: 700, dpr: 2, mobile: true };
let casting = null;     // cdp care transmite acum
let idleTimer = null;
const downloads = new Map();

const send = m => { if (client && client.readyState === 1) client.send(JSON.stringify(m)); };

async function launch() {
  if (browser) return browser;
  if (launching) return launching;
  launching = (async () => {
    fs.mkdirSync(path.join(STATE, 'chrome'), { recursive: true });
    fs.mkdirSync(DOWNLOADS, { recursive: true });
    // un container repornit lasă în urmă blocarea profilului; o ștergem
    for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) { try { fs.rmSync(path.join(STATE, 'chrome', f), { force: true }); } catch { /* nu există */ } }
    browser = await puppeteer.launch({
      executablePath: process.env.CHROME || '/usr/bin/chromium',
      userDataDir: path.join(STATE, 'chrome'),
      headless: true,
      defaultViewport: null,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--lang=ro-RO',
             '--disable-features=Translate,MediaRouter', '--autoplay-policy=no-user-gesture-required'],
    });
    browser.on('disconnected', () => { browser = null; tabs = []; casting = null; });
    browser.on('targetcreated', async t => {
      if (t.type() !== 'page') return;
      const opener = t.opener();
      if (!opener) return; // filele create de noi se adaugă separat
      const page = await t.page().catch(() => null);
      if (!page || tabs.some(x => x.page === page)) return;
      await addTab(page);
      await switchTab(tabs.length - 1);
    });
    browser.on('targetchanged', () => pushState());
    const bcdp = await browser.target().createCDPSession();
    await bcdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: DOWNLOADS, eventsEnabled: true }).catch(() => {});
    bcdp.on('Browser.downloadWillBegin', e => { downloads.set(e.guid, e.suggestedFilename); send({ t: 'toast', m: 'se descarcă: ' + e.suggestedFilename }); });
    bcdp.on('Browser.downloadProgress', e => {
      if (e.state !== 'completed') return;
      const name = downloads.get(e.guid) || 'fișier';
      // Chromium salvează cu numele guid; îl redenumim cu numele real
      try {
        let target = path.join(DOWNLOADS, name.replace(/[\/\\]/g, '_'));
        if (fs.existsSync(target)) target = target.replace(/(\.[^.]*)?$/, m => ` (${Date.now() % 10000})${m}`);
        fs.renameSync(path.join(DOWNLOADS, e.guid), target);
      } catch { /* rămâne cu numele guid */ }
      send({ t: 'downloaded', name });
    });
    const pages = await browser.pages();
    for (const p of pages) await addTab(p);
    if (!tabs.length) await addTab(await browser.newPage());
    if (tabs[0].page.url() === 'about:blank') tabs[0].page.goto(HOME_URL).catch(() => {});
    return browser;
  })();
  try { return await launching; } finally { launching = null; }
}

async function addTab(page) {
  const cdp = await page.createCDPSession();
  const tab = { page, cdp };
  tabs.push(tab);
  await page.setUserAgent(view.mobile ? MOBILE_UA : (await browser.userAgent()).replace('HeadlessChrome', 'Chrome'));
  await applyView(tab);
  await cdp.send('Page.enable');
  cdp.on('Page.screencastFrame', async f => {
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    if (casting !== cdp) return;
    const md = f.metadata || {};
    lastMeta = { sx: md.scrollOffsetX || 0, sy: md.scrollOffsetY || 0, ps: md.pageScaleFactor || 1, w: md.deviceWidth, h: md.deviceHeight };
    if (client && client.readyState === 1 && client.bufferedAmount < 1.5e6) client.send(frame('f', lastMeta, Buffer.from(f.data, 'base64')));
    scheduleCrisp();
  });
  page.on('framenavigated', fr => { if (fr === page.mainFrame()) pushState(); });
  page.on('load', pushState);
  page.on('domcontentloaded', pushState);
  page.on('close', () => {
    const i = tabs.indexOf(tab);
    if (i < 0) return;
    tabs.splice(i, 1);
    if (!tabs.length) { browser?.newPage().then(async p => { await addTab(p); await switchTab(0); p.goto(HOME_URL).catch(() => {}); }).catch(e => console.warn('browser: filă nouă eșuată', e.message)); return; }
    if (cur >= tabs.length) cur = tabs.length - 1;
    if (casting === cdp) { casting = null; startCast(); }
    pushState();
  });
  page.on('dialog', d => d.dismiss().catch(() => {}));
  return tab;
}

async function applyView(tab) {
  await tab.page.setViewport({ width: view.width, height: view.height, deviceScaleFactor: view.dpr, isMobile: view.mobile, hasTouch: true }).catch(() => {});
}

// Cadru binar: [1 octet tip][2 octeți lungime antet][antet JSON][JPEG]
let lastMeta = { sx: 0, sy: 0, ps: 1 };
function frame(kind, meta, jpeg) {
  const head = Buffer.from(JSON.stringify({ k: kind, ...meta }));
  const b = Buffer.alloc(3 + head.length);
  b[0] = 1; b.writeUInt16BE(head.length, 1); head.copy(b, 3);
  return Buffer.concat([b, jpeg]);
}
// Cât timp pagina se mișcă trimitem cadre mici și rapide; când se oprește, o imagine clară la rezoluție completă.
let crispT = 0, lastInput = 0;
function scheduleCrisp() {
  clearTimeout(crispT);
  crispT = setTimeout(sendCrisp, 160);
}
async function sendCrisp() {
  const tab = tabs[cur];
  if (!tab || !client || client.readyState !== 1 || casting !== tab.cdp) return;
  if (Date.now() - lastInput < 250) return scheduleCrisp();
  try {
    const r = await tab.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: false });
    if (client && client.readyState === 1) client.send(frame('s', lastMeta, Buffer.from(r.data, 'base64')));
  } catch { /* pagina se schimbă chiar acum */ }
}
async function startCast() {
  const tab = tabs[cur];
  if (!tab) return;
  if (casting && casting !== tab.cdp) await casting.send('Page.stopScreencast').catch(() => {});
  casting = tab.cdp;
  // fluxul rapid: la rezoluția CSS (de 2-4 ori mai puțini octeți decât la rezoluție retina)
  await tab.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 78,
    maxWidth: Math.round(view.width * Math.min(view.dpr, 2)), maxHeight: Math.round(view.height * Math.min(view.dpr, 2)), everyNthFrame: 1 }).catch(() => {});
  scheduleCrisp();
}
async function stopCast() { if (casting) await casting.send('Page.stopScreencast').catch(() => {}); casting = null; }

async function switchTab(i) {
  if (!tabs[i]) return;
  cur = i;
  await tabs[i].page.bringToFront().catch(() => {});
  await applyView(tabs[i]);
  await startCast();
  pushState();
}

let stateT = 0;
function pushState() {
  clearTimeout(stateT);
  stateT = setTimeout(async () => {
    const list = await Promise.all(tabs.map(async t => ({ url: t.page.url(), title: await t.page.title().catch(() => '') })));
    send({ t: 'state', tabs: list, cur });
  }, 80);
}

function normalizeUrl(s) {
  s = String(s || '').trim();
  if (!s) return HOME_URL;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || s.startsWith('about:')) return s;
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(s) || /^localhost(:\d+)?/.test(s)) return 'https://' + s;
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(s);
}

const KEYS = {
  Enter: [13, '\r'], Backspace: [8], Tab: [9, '\t'], Escape: [27], Delete: [46],
  ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], Home: [36], End: [35], PageUp: [33], PageDown: [34],
};

async function onMessage(m) {
  const tab = tabs[cur];
  if (m.t === 'touch' || m.t === 'mouse' || m.t === 'wheel' || m.t === 'key' || m.t === 'text') lastInput = Date.now();
  switch (m.t) {
    case 'hello': {
      const mobile = m.mobile === undefined ? view.mobile : m.mobile !== false;
      const changed = mobile !== view.mobile;
      view = { width: Math.max(200, Math.min(2000, m.w | 0)), height: Math.max(200, Math.min(3000, m.h | 0)), dpr: Math.max(1, Math.min(2, +m.dpr || 1)), mobile };
      await launch();
      if (changed) for (const t of tabs) await t.page.setUserAgent(mobile ? MOBILE_UA : (await browser.userAgent()).replace('HeadlessChrome', 'Chrome')).catch(() => {});
      for (const t of tabs) await applyView(t);
      await switchTab(Math.min(cur, tabs.length - 1));
      return;
    }
    case 'mode': {
      view.mobile = m.mobile !== false;
      for (const t of tabs) { await t.page.setUserAgent(view.mobile ? MOBILE_UA : (await browser.userAgent()).replace('HeadlessChrome', 'Chrome')).catch(() => {}); await applyView(t); }
      tab?.page.reload().catch(() => {});
      return;
    }
    case 'home': if (tab) tab.page.goto(HOME_URL, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {}); return;
    case 'nav': if (tab) tab.page.goto(normalizeUrl(m.url), { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(e => send({ t: 'toast', m: 'nu se poate deschide: ' + e.message.split('\n')[0] })); return;
    case 'back': tab?.page.goBack({ timeout: 15000 }).catch(() => {}); return;
    case 'fwd': tab?.page.goForward({ timeout: 15000 }).catch(() => {}); return;
    case 'reload': tab?.page.reload({ timeout: 30000 }).catch(() => {}); return;
    case 'stop': tab?.cdp.send('Page.stopLoading').catch(() => {}); return;
    case 'tab': return switchTab(m.i | 0);
    case 'newtab': {
      const p = await browser.newPage();
      await addTab(p); await switchTab(tabs.length - 1);
      p.goto(normalizeUrl(m.url), { timeout: 30000 }).catch(() => {});
      return;
    }
    case 'close': { const t = tabs[m.i | 0]; if (t) await t.page.close().catch(() => {}); return; }
    case 'touch': {
      if (!tab) return;
      const type = { start: 'touchStart', move: 'touchMove', end: 'touchEnd', cancel: 'touchCancel' }[m.type];
      if (!type) return;
      const pts = (m.pts || []).slice(0, 5).map((p, i) => ({ x: +p.x || 0, y: +p.y || 0, id: p.id ?? i, radiusX: 8, radiusY: 8, force: 1 }));
      await tab.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : pts }).catch(() => {});
      if (type === 'touchEnd') setTimeout(checkFocus, 250);
      return;
    }
    case 'mouse': {
      if (!tab) return;
      const type = { down: 'mousePressed', up: 'mouseReleased', move: 'mouseMoved' }[m.type];
      if (!type) return;
      await tab.cdp.send('Input.dispatchMouseEvent', { type, x: +m.x, y: +m.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }).catch(() => {});
      if (type === 'mouseReleased') setTimeout(checkFocus, 250);
      return;
    }
    case 'wheel': tab?.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: +m.x, y: +m.y, deltaX: +m.dx || 0, deltaY: +m.dy || 0 }).catch(() => {}); return;
    case 'text': if (typeof m.s === 'string' && m.s.length < 5000) tab?.cdp.send('Input.insertText', { text: m.s }).catch(() => {}); return;
    case 'key': {
      const k = KEYS[m.key];
      if (!k || !tab) return;
      const base = { key: m.key, code: m.key, windowsVirtualKeyCode: k[0], nativeVirtualKeyCode: k[0] };
      await tab.cdp.send('Input.dispatchKeyEvent', { type: k[1] ? 'keyDown' : 'rawKeyDown', ...base, ...(k[1] ? { text: k[1] } : {}) }).catch(() => {});
      await tab.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }).catch(() => {});
      return;
    }
  }
}

async function checkFocus() {
  const tab = tabs[cur];
  if (!tab) return;
  const editable = await tab.page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return false;
    if (a.isContentEditable) return true;
    if (a.tagName === 'TEXTAREA') return true;
    return a.tagName === 'INPUT' && !/^(button|checkbox|radio|submit|reset|file|image|range|color|hidden)$/i.test(a.type);
  }).catch(() => false);
  send({ t: 'focus', editable });
}

function attach(ws) {
  if (client && client !== ws) { try { client.send(JSON.stringify({ t: 'toast', m: 'browserul a fost deschis pe alt dispozitiv' })); client.close(); } catch { /* deja închis */ } }
  client = ws;
  clearTimeout(idleTimer);
  let chain = Promise.resolve();
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    let m; try { m = JSON.parse(data.toString()); } catch { return; }
    // ordinea contează (atingeri), deci le procesăm pe rând
    chain = chain.then(() => onMessage(m)).catch(e => send({ t: 'toast', m: 'eroare browser: ' + e.message.split('\n')[0] }));
  });
  ws.on('close', async () => {
    if (client !== ws) return;
    client = null;
    await stopCast();
    idleTimer = setTimeout(async () => { if (!client && !bgJobs && browser) { await browser.close().catch(() => {}); browser = null; tabs = []; } }, IDLE_MS);
  });
}


// ---------- Pagini în fundal (citește mai târziu, paznic de pagini) ----------
const DESK_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
let bgJobs = 0;
async function withBgPage(fn) {
  const b = await launch();
  bgJobs++;
  const page = await b.newPage();
  try {
    await page.setUserAgent(DESK_UA);
    await page.setViewport({ width: 1100, height: 900 });
    return await fn(page);
  } finally {
    await page.close().catch(() => {});
    bgJobs--;
    // dacă nimeni nu folosește browserul, îl închidem după un timp
    if (!client) { clearTimeout(idleTimer); idleTimer = setTimeout(async () => { if (!client && !bgJobs && browser) { await browser.close().catch(() => {}); browser = null; tabs = []; } }, 5 * 60e3); }
  }
}
function extractReadable() {
  const abs = u => { try { return new URL(u, location.href).href; } catch { return u; } };
  const meta = s => document.querySelector(s)?.content || '';
  const title = (meta('meta[property="og:title"]') || document.title || location.hostname).trim();
  const site = meta('meta[property="og:site_name"]') || location.hostname.replace(/^www\./, '');
  const byline = meta('meta[name="author"]') || meta('meta[property="article:author"]');
  let best = document.querySelector('article');
  if (!best || best.innerText.length < 600) {
    const score = new Map();
    for (const p of document.querySelectorAll('p, pre, li')) {
      const t = p.innerText.trim(); if (t.length < 40) continue;
      const par = p.parentElement; if (!par) continue;
      score.set(par, (score.get(par) || 0) + t.length);
      if (par.parentElement) score.set(par.parentElement, (score.get(par.parentElement) || 0) + t.length / 2);
    }
    let max = 0; for (const [el, s] of score) if (s > max) { max = s; best = el; }
  }
  best = best || document.body;
  const c = best.cloneNode(true);
  c.querySelectorAll('script,style,noscript,iframe,form,nav,aside,footer,button,input,select,textarea,[aria-hidden="true"],[role="navigation"],[class*="share"],[class*="social"],[class*="advert"],[class*="related"],[class*="comment"],[class*="newsletter"],[id*="cookie"],[class*="cookie"]').forEach(e => e.remove());
  c.querySelectorAll('img').forEach(i => { const s = i.getAttribute('data-src') || i.getAttribute('data-lazy-src') || i.currentSrc || i.getAttribute('src'); if (!s || s.startsWith('data:')) i.remove(); else { i.setAttribute('src', abs(s)); i.removeAttribute('srcset'); i.removeAttribute('loading'); } });
  c.querySelectorAll('a[href]').forEach(a => a.setAttribute('href', abs(a.getAttribute('href'))));
  c.querySelectorAll('*').forEach(e => { for (const at of [...e.attributes]) if (!['href', 'src', 'alt', 'colspan', 'rowspan'].includes(at.name)) e.removeAttribute(at.name); });
  const text = c.textContent.replace(/\s+/g, ' ').trim();
  return { title, site, byline, url: location.href, content: c.innerHTML, words: text.split(' ').length, excerpt: text.slice(0, 220) };
}
const escH = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function snapshot(url) {
  return withBgPage(async page => {
    await page.goto(normalizeUrl(url), { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
    // derulăm puțin ca să se încarce imaginile „leneșe”
    await page.evaluate(async () => { for (let i = 0; i < 8; i++) { window.scrollBy(0, 1200); await new Promise(r => setTimeout(r, 150)); } window.scrollTo(0, 0); }).catch(() => {});
    const r = await page.evaluate(extractReadable);
    const saved = new Date().toLocaleString('ro-RO');
    const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(r.title)}</title>
<style>body{font:18px/1.65 Georgia,"Noto Serif",serif;max-width:720px;margin:0 auto;padding:20px 18px 60px;color:#222;background:#fbfaf6}h1{font-size:1.6em;line-height:1.25;margin:.2em 0}
.meta{font:13px/1.4 Tahoma,sans-serif;color:#777;border-bottom:1px solid #ddd;padding-bottom:10px;margin-bottom:18px}.meta a{color:#777}img{max-width:100%;height:auto}pre{white-space:pre-wrap;background:#f0eee8;padding:8px}a{color:#0b4fa8}
@media (prefers-color-scheme:dark){body{background:#151515;color:#ddd}pre{background:#222}a{color:#7fb0ff}}</style></head>
<body><h1>${escH(r.title)}</h1><div class="meta">${escH(r.site)}${r.byline ? ' · ' + escH(r.byline) : ''} · salvat ${escH(saved)}<br><a href="${escH(r.url)}">${escH(r.url)}</a></div>${r.content}</body></html>`;
    let pdf = null;
    const pp = await page.browser().newPage(); // filă curată (pagina originală poate bloca înlocuirea conținutului)
    try {
      await pp.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
      await pp.setContent(html, { waitUntil: 'networkidle0', timeout: 25000 }).catch(() => {});
      pdf = Buffer.from(await pp.pdf({ format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' } }));
    } catch { /* doar HTML */ } finally { await pp.close().catch(() => {}); }
    return { ...r, html, pdf };
  });
}
// textul vizibil al unei pagini randate (pentru site-urile făcute cu JavaScript)
async function render(url) {
  return withBgPage(async page => {
    await page.goto(normalizeUrl(url), { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
    return page.evaluate(() => document.body.innerText.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'));
  });
}

module.exports = { attach, snapshot, render };

