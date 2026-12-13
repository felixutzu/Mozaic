'use strict';
// Internet pentru asistent: căutare și citit pagini.
// Căutare: 1) Google prin Gemini (cu surse) dacă e cheie și cotă, 2) DuckDuckGo printr-un browser real, 3) Wikipedia.
// Citit pagini: doar adrese publice (nu rețeaua locală / serverul), text curat, limitat.
const dns = require('dns').promises;
const net = require('net');

let puppeteer = null;
try { puppeteer = require('puppeteer-core'); } catch { try { puppeteer = require('/app/node_modules/puppeteer-core'); } catch {} }
const fs = require('fs');
const CHROME = ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => { try { return fs.existsSync(p); } catch { return false; } });
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

// ---------- protecție: doar internet public ----------
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return privateIp(x.slice(7));
  return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb');
}
async function publicUrl(u) {
  let url; try { url = new URL(u); } catch { throw new Error('adresă invalidă'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('doar adrese http/https');
  if (url.username || url.password) throw new Error('adresă nepermisă');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^(localhost|.*\.local|.*\.internal|.*\.lan)$/i.test(host)) throw new Error('adresă locală — nepermisă');
  const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map(x => x.address);
  if (!ips.length || ips.some(privateIp)) throw new Error('adresă din rețeaua locală — nepermisă');
  return url;
}

// ---------- browser comun (pornit la nevoie, oprit după 90 s fără folosire) ----------
let br = null, brIdle = null, brQueue = Promise.resolve();
async function browser() {
  clearTimeout(brIdle);
  if (!br || !br.connected) br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--mute-audio', '--disable-blink-features=AutomationControlled'] });
  return br;
}
function release() { clearTimeout(brIdle); brIdle = setTimeout(() => { const b = br; br = null; b && b.close().catch(() => {}); }, 90000); }
function withPage(fn) {
  const run = brQueue.then(async () => {
    const b = await browser(); const pg = await b.newPage();
    try {
      await pg.setUserAgent(UA); await pg.setExtraHTTPHeaders({ 'accept-language': 'ro-RO,ro;q=0.9,en;q=0.8' });
      await pg.setRequestInterception(true);
      pg.on('request', async r => {
        const u = r.url();
        if (/^(data|blob|about):/.test(u)) return r.continue();
        if (['image', 'media', 'font'].includes(r.resourceType())) return r.abort();
        try { await publicUrl(u); r.continue(); } catch { r.abort(); }
      });
      return await fn(pg);
    } finally { await pg.close().catch(() => {}); release(); }
  });
  brQueue = run.catch(() => {});
  return run;
}

// ---------- căutare ----------
async function viaGemini(q, key) {
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Caută pe internet și răspunde factual, cu cifre și date concrete, în română: ' + q }] }], tools: [{ google_search: {} }] }),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json(); const c = j.candidates?.[0];
  const text = (c?.content?.parts || []).map(p => p.text || '').join('').trim();
  const src = (c?.groundingMetadata?.groundingChunks || []).map(x => x.web).filter(Boolean).slice(0, 6);
  if (!text) throw new Error('gemini gol');
  return 'Rezumat din căutarea Google (verifică sursele):\n' + text + (src.length ? '\n\nSurse:\n' + src.map((s, i) => `${i + 1}. ${s.title} — ${s.uri}`).join('\n') : '');
}
async function viaDDG(q) {
  if (!puppeteer || !CHROME) throw new Error('fără browser');
  return withPage(async pg => {
    await pg.goto('https://duckduckgo.com/?kl=ro-ro&q=' + encodeURIComponent(q), { waitUntil: 'domcontentloaded', timeout: 20000 });
    await pg.waitForSelector('article[data-testid=result]', { timeout: 9000 });
    const res = await pg.$$eval('article[data-testid=result]', as => as.slice(0, 8).map(a => {
      const t = a.querySelector('h2 a, a[data-testid=result-title-a]');
      const sn = a.querySelector('[data-result=snippet]') || a.querySelector('div[class*=snippet]');
      return { title: (t?.textContent || '').trim(), url: t?.href || '', snippet: (sn?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
    }));
    const ok = res.filter(x => x.title && /^https?:/.test(x.url) && !/duckduckgo\.com\/y\.js/.test(x.url));
    if (!ok.length) throw new Error('fără rezultate');
    return 'Rezultate căutare (DuckDuckGo):\n' + ok.map((x, i) => `${i + 1}. ${x.title}\n   ${x.url}\n   ${x.snippet}`).join('\n') + '\n\nCitește paginile relevante cu citeste_pagina pentru detalii.';
  });
}
async function viaWiki(q) {
  const out = [];
  for (const lang of ['ro', 'en']) {
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=` + encodeURIComponent(q), { headers: { 'user-agent': 'MozaicAsistent/1.0' }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) continue;
    const j = await r.json();
    for (const s of j.query?.search || []) out.push(`${s.title} — https://${lang}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}\n   ${s.snippet.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"')}`);
    if (out.length) break;
  }
  if (!out.length) throw new Error('nimic');
  return 'Rezultate Wikipedia:\n' + out.map((x, i) => i + 1 + '. ' + x).join('\n');
}
async function cauta(q, keys = {}) {
  q = String(q || '').trim().slice(0, 300);
  if (!q) return 'Eroare: ce să caut?';
  const errs = [];
  if (keys.google) { try { return await viaGemini(q, keys.google); } catch (e) { errs.push(e.message); } }
  try { return await viaDDG(q); } catch (e) { errs.push('ddg: ' + e.message); }
  try { return await viaWiki(q); } catch (e) { errs.push('wiki: ' + e.message); }
  return 'Eroare: căutarea nu a mers acum (' + errs.join('; ') + ').';
}

// ---------- citit o pagină ----------
function htmlToText(html) {
  let s = String(html);
  const title = (s.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  s = s.replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, ' ');
  const main = s.match(/<(article|main)[\s\S]*?<\/\1>/i); if (main && main[0].length > 800) s = main[0];
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<h([1-6])[^>]*>/gi, '\n## ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&(deg|euro|copy|reg|hellip|ndash|mdash|laquo|raquo|bdquo|rdquo|ldquo|rsquo|lsquo|middot|times);/g, (m, k) => ({ deg: '°', euro: '€', copy: '©', reg: '®', hellip: '…', ndash: '–', mdash: '—', laquo: '«', raquo: '»', bdquo: '„', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘', middot: '·', times: '×' })[k])
    .replace(/^[ \t]*•[ \t]*$/gm, '')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  return { title: title.replace(/\s+/g, ' ').trim(), text: s };
}
async function citeste(u, max = 20000) {
  let url = await publicUrl(u);
  let r;
  for (let hop = 0; hop < 5; hop++) { // redirecționări verificate una câte una
    r = await fetch(url, { redirect: 'manual', headers: { 'user-agent': UA, 'accept-language': 'ro-RO,ro;q=0.9,en;q=0.8', accept: 'text/html,application/xhtml+xml,text/plain,application/json;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(20000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = await publicUrl(new URL(r.headers.get('location'), url).href); continue; }
    break;
  }
  const ct = r.headers.get('content-type') || '';
  if (!r.ok) {
    // unele site-uri refuză cererile fără browser: încercăm cu unul real
    if ([401, 403, 429, 503].includes(r.status) && puppeteer && CHROME) {
      const got = await withPage(async pg => { const resp = await pg.goto(url.href, { waitUntil: 'networkidle2', timeout: 25000 }); return { st: resp ? resp.status() : 0, title: await pg.title(), text: await pg.evaluate(() => document.body.innerText) }; }).catch(() => null);
      if (got && got.st < 400 && got.text.length > 200) return `# ${got.title || url.hostname}\n${url.href}\n\n` + (got.text.length > max ? got.text.slice(0, max) + '\n\n… (pagina continuă)' : got.text);
    }
    throw new Error('pagina a răspuns ' + r.status);
  }
  if (!/text|json|xml|html/.test(ct)) throw new Error('nu e o pagină text (' + ct.split(';')[0] + ')');
  const raw = (await r.text()).slice(0, 3e6);
  let { title, text } = /json/.test(ct) ? { title: '', text: raw } : /html|xml/.test(ct) ? htmlToText(raw) : { title: '', text: raw };
  // pagini făcute din JavaScript: le deschidem într-un browser
  if (text.length < 400 && /html/.test(ct) && puppeteer && CHROME) {
    try {
      const got = await withPage(async pg => { await pg.goto(url.href, { waitUntil: 'networkidle2', timeout: 20000 }); return { title: await pg.title(), text: await pg.evaluate(() => document.body.innerText) }; });
      if (got.text.length > text.length) ({ title, text } = got);
    } catch {}
  }
  text = text.replace(/\n{3,}/g, '\n\n');
  return `# ${title || url.hostname}\n${url.href}\n\n` + (text.length > max ? text.slice(0, max) + '\n\n… (pagina continuă; ' + Math.round(text.length / 1000) + 'k caractere în total)' : text);
}

module.exports = { cauta, citeste, publicUrl };
