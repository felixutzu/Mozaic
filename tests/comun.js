'use strict';
// Comun pentru teste: pornește Chromium (telefon 412×915), servește public/ de pe disc peste serverul Mozaic pornit,
// se autentifică și deblochează. Preferințele NU se salvează pe server.
const fs = require('fs'), path = require('path');
const PUB = process.env.MZ_PUB || path.join(__dirname, '..', 'public');
const BASE = process.env.MZ_URL || 'https://localhost';
const USER = process.env.MZ_USER || 'admin';
const PASS = process.env.MZ_PASS;
async function deschide(opt = {}) {
  if (!PASS) throw new Error('lipsește MZ_PASS (vezi tests/check.sh)');
  const puppeteer = require('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--ignore-certificate-errors', '--lang=ro-RO', ...(opt.args || [])] });
  const page = await browser.newPage();
  await page.emulate({ viewport: { width: 412, height: 915, deviceScaleFactor: opt.dpr || 1, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36' });
  const origin = new URL(BASE).origin;
  await page.setRequestInterception(true);
  // fișierele statice de pe disc; restul (api, fetch) merg la server. Preferințele nu se salvează.
  page.on('request', req => {
    const u = new URL(req.url());
    if (u.origin !== origin) return req.continue();
    if (u.pathname === '/api/prefs' && req.method() !== 'GET') return req.respond({ status: 200, contentType: 'application/json', body: '{}' });
    if (u.pathname === '/sw.js') return req.respond({ status: 404, body: '' });
    if (/^\/(api|fetch|f|raw|thumb|ws)\b/.test(u.pathname)) return req.continue();
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(PUB, p);
    if (f.startsWith(PUB) && fs.existsSync(f) && fs.statSync(f).isFile()) {
      const ct = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }[path.extname(f).toLowerCase()] || 'application/octet-stream';
      return req.respond({ status: 200, contentType: ct, body: fs.readFileSync(f), headers: { 'cache-control': 'no-store' } });
    }
    return req.continue();
  });
  // a doua barieră: în pagină, orice PUT pe /api/prefs (inclusiv keepalive la închidere) se oprește aici
  await page.evaluateOnNewDocument(() => {
    const f = window.fetch;
    window.fetch = function (u, o) {
      if (String(u?.url || u).includes('/api/prefs') && o && String(o.method).toUpperCase() === 'PUT') return Promise.resolve(new Response('{}', { headers: { 'content-type': 'application/json' } }));
      return f.apply(this, arguments);
    };
  });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'load' });
  const ok = await page.evaluate(async (user, pass) => (await fetch('/api/login', { method: 'POST', headers: { 'x-mozaic': '1', 'content-type': 'application/json' }, body: JSON.stringify({ user, pass }) })).ok, USER, PASS);
  if (!ok) throw new Error('login eșuat');
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => tryUnlock());
  await page.waitForFunction(() => typeof unlocked !== 'undefined' && unlocked, { timeout: 15000 });
  // testele nu au voie să scrie preferințele utilizatorului: la închidere, „pagehide” trimite o cerere keepalive
  // care scapă de interceptare și suprascria plăcile reale cu cele din test
  await page.evaluate(() => { prefsSynced = false; clearTimeout(prefsT); prefsT = 0; });
  const close = browser.close.bind(browser);
  browser.close = async () => { try { await page.evaluate(() => { prefsSynced = false; prefsT = 0; }); } catch { /* deja închisă */ } return close(); };
  await new Promise(r => setTimeout(r, 800));
  return { browser, page, errs };
}
module.exports = { deschide, BASE };
