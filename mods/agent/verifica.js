'use strict';
// Verificarea automată a unei aplicații create de asistent: o deschide într-un Chromium fără ecran,
// ca pe un telefon, adună erorile, încearcă butoanele și face o captură. Asistentul își vede astfel munca.
const fs = require('fs');
const path = require('path');

let puppeteer = null;
try { puppeteer = require('puppeteer-core'); } catch { try { puppeteer = require('/app/node_modules/puppeteer-core'); } catch {} }
const CHROME = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium'].find(p => { try { return fs.existsSync(p); } catch { return false; } });

// localStorage în memorie (pagina rulează fără origine reală, ca în telefon)
const SHIM = data => `<script>(function(){var D=${JSON.stringify(data || {}).replace(/</g, '\\u003c')};
function mk(d){var A={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[String(k)]=String(v)},removeItem:function(k){delete d[String(k)]},clear:function(){for(var k in d)delete d[k]},key:function(i){return Object.keys(d)[i]||null}};
return new Proxy(d,{get:function(t,k){if(k==='length')return Object.keys(d).length;if(typeof k==='string'&&A[k])return A[k];return d[k]},set:function(t,k,v){d[k]=String(v);return true}})}
try{Object.defineProperty(window,'localStorage',{value:mk(D),configurable:true})}catch(e){}
try{Object.defineProperty(window,'sessionStorage',{value:mk({}),configurable:true})}catch(e){}
})();</script>`;

function inject(html, data) {
  const s = SHIM(data) + '<meta name="viewport" content="width=device-width,initial-scale=1">';
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + s);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + '<head>' + s + '</head>');
  return s + html;
}

let busy = Promise.resolve();
// o singură verificare odată (memorie)
function verifica(html, data, opt = {}) {
  const run = busy.then(() => doCheck(html, data, opt));
  busy = run.catch(() => {});
  return run;
}

async function doCheck(html, data, { shotFile, clicks = 6 } = {}) {
  if (!puppeteer || !CHROME) return { ok: false, text: 'Verificarea nu e disponibilă pe acest server (lipsește browserul).' };
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--mute-audio', '--js-flags=--max-old-space-size=256'] });
  const errs = [], warn = [], failed = [];
  const t0 = Date.now();
  try {
    const pg = await b.newPage();
    await pg.setViewport({ width: 412, height: 860, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    // doar https/data/blob: aplicația nu are voie spre rețeaua locală
    await pg.setRequestInterception(true);
    pg.on('request', r => { const u = r.url(); if (/^(https:|data:|blob:|about:)/.test(u)) r.continue(); else { failed.push('blocat: ' + u.slice(0, 80)); r.abort(); } });
    pg.on('requestfailed', r => { const u = r.url(); if (/^https:/.test(u)) failed.push('nu s-a încărcat: ' + u.slice(0, 100)); });
    pg.on('pageerror', e => errs.push(String(e.message || e).split('\n')[0].slice(0, 220)));
    pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
    pg.on('dialog', d => { warn.push('dialog ' + d.type() + ': ' + d.message().slice(0, 60)); d.dismiss().catch(() => {}); });
    try { await pg.setContent(inject(html, data), { waitUntil: 'networkidle2', timeout: 15000 }); }
    catch (e) { warn.push('încărcarea a durat peste 15 s'); }
    await new Promise(r => setTimeout(r, 1200));
    const info = await pg.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
      const all = [...document.querySelectorAll('button,[role=button],a[href],input,select,textarea,[onclick]')].filter(vis);
      const small = all.filter(e => { const r = e.getBoundingClientRect(); return (r.width < 32 || r.height < 32) && e.type !== 'checkbox' && e.type !== 'radio'; });
      const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        title: document.title, text: text.slice(0, 400), textLen: text.length,
        buttons: all.filter(e => e.matches('button,[role=button],[onclick]')).length,
        inputs: all.filter(e => e.matches('input,select,textarea')).length,
        canvas: [...document.querySelectorAll('canvas')].filter(vis).map(c => c.width + 'x' + c.height),
        small: small.slice(0, 5).map(e => (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20)),
        cut: all.filter(e => { const r = e.getBoundingClientRect(); return r.right > 416 || r.left < -4; }).slice(0, 5).map(e => (e.innerText || e.getAttribute('aria-label') || e.placeholder || e.tagName).trim().slice(0, 20)),
        overflowX: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0) > 414 || innerWidth > 414,
        height: document.documentElement.scrollHeight,
        bg: getComputedStyle(document.body).backgroundColor,
      };
    });
    if (shotFile) { try { await pg.screenshot({ path: shotFile, type: 'jpeg', quality: 70 }); } catch {} }
    const shot = shotFile && fs.existsSync(shotFile) ? fs.readFileSync(shotFile).toString('base64') : null;
    // încercăm câteva butoane, ca un utilizator
    const before = errs.length;
    let tried = [];
    if (clicks) {
      tried = await pg.evaluate(n => {
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.top < innerHeight && r.bottom > 0; };
        return [...document.querySelectorAll('button,[role=button],[onclick]')].filter(vis).slice(0, n).map((e, i) => { e.setAttribute('data-mzv', i); return (e.innerText || e.getAttribute('aria-label') || '?').trim().slice(0, 18); });
      }, clicks);
      for (let i = 0; i < tried.length; i++) {
        try { await pg.tap('[data-mzv="' + i + '"]'); } catch {}
        await new Promise(r => setTimeout(r, 250));
      }
      await new Promise(r => setTimeout(r, 400));
    }
    const clickErrs = errs.slice(before);
    const out = [];
    out.push(`Am deschis aplicația ca pe un telefon (412×860) în ${((Date.now() - t0) / 1000).toFixed(1)} s.`);
    out.push(`Titlu: ${info.title || '(fără)'} · ${info.buttons} butoane · ${info.inputs} câmpuri${info.canvas.length ? ' · canvas ' + info.canvas.join(', ') : ''} · înălțime ${info.height}px.`);
    out.push(info.textLen ? 'Text vizibil: „' + info.text + (info.textLen > 400 ? '…' : '') + '”' : (info.canvas.length ? 'Fără text (doar canvas).' : 'ATENȚIE: pagina pare goală — nu e niciun text vizibil.'));
    const pre = errs.slice(0, before);
    out.push(pre.length ? 'ERORI LA ÎNCĂRCARE:\n- ' + [...new Set(pre)].slice(0, 8).join('\n- ') : 'Nicio eroare la încărcare.');
    if (tried.length) out.push(`Am apăsat ${tried.length} butoane (${tried.join(', ')}): ` + (clickErrs.length ? 'ERORI:\n- ' + [...new Set(clickErrs)].slice(0, 8).join('\n- ') : 'fără erori.'));
    if (failed.length) out.push('Resurse:\n- ' + [...new Set(failed)].slice(0, 5).join('\n- '));
    if (info.overflowX) out.push('PROBLEMĂ: pagina e mai lată decât ecranul (scroll orizontal).');
    if (info.cut.length) out.push('PROBLEMĂ: elemente tăiate la marginea ecranului (nu încap pe 412px): ' + info.cut.join(', '));
    if (info.small.length) out.push('Butoane prea mici pentru deget (<32px): ' + info.small.join(', '));
    if (warn.length) out.push('Note: ' + warn.slice(0, 4).join('; '));
    const bad = errs.length || info.overflowX || info.cut.length || (!info.textLen && !info.canvas.length);
    out.push(bad ? 'CONCLUZIE: are probleme — repară-le și verifică din nou.' : 'CONCLUZIE: arată funcțional.' + (shot ? ' Uită-te și la captură.' : ''));
    return { ok: !bad, text: out.join('\n'), image: shot };
  } finally { await b.close().catch(() => {}); }
}

module.exports = { verifica, inject, puppeteer, CHROME, available: () => !!(puppeteer && CHROME) };
