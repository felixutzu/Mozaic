'use strict';
// sh verify.sh — verifică biroul cu fișiere fictive și preferințe izolate.
const { deschide } = require('./comun');
const assert = require('node:assert/strict');
const pauza = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const { browser, page, errs } = await deschide();
  try {
    page.setDefaultTimeout(5000);
    assert.deepEqual(await page.evaluate(() => MZTex.types().map(t => t.id).sort()), ["bule","gheata","squishy","sticla","zapada"]);
    const ecran = async (width, height) => {
      await page.setViewport({ width, height, isMobile: true, hasTouch: true });
      await pauza(300);
    };
    const click = async (selector, options) => {
      if (page.viewport().width < 700 && !options) await page.tap(selector);
      else await page.click(selector, options);
      await pauza(320);
    };
    const captura = async nume => {
      if (process.env.MZ_CAPTURI) await page.screenshot({path:'/out/' + nume + '.jpg',quality:90});
    };
    await ecran(1366,768);
    await page.evaluate(() => {
      const original = window.fetch;
      window.fetch = function(url, opts) {
        const u = new URL(url.url || url,location.href);
        if (u.pathname === '/api/mkdir' || (u.pathname === '/api/file' && opts?.method === 'PUT')) return Promise.resolve(Response.json({}));
        if (u.pathname === '/api/ls' && u.searchParams.get('path') === '/Desktop')
          return Promise.resolve(Response.json({items:[{name:'Proiecte',dir:true},{name:'Idei.txt',dir:false}]}));
        if (decodeURIComponent(u.search).includes('/.mozaic/birou.json')) return Promise.resolve(Response.json({}));
        return original.apply(this, arguments);
      };
      prefs.wallpaper = null;
      birou.set(true);
    });
    await page.waitForSelector('.bz-ic');
    await pauza(800);
    await captura('birou');
    await click('.bz-startbtn');
    await page.waitForSelector('#bz-start.open');
    await pauza(350);
    await captura('start');
    await page.type('.bz-sp-q','notite');
    assert(await page.evaluate(() => [...document.querySelectorAll('#applist .app-row')].some(b=>b.offsetHeight && /notițe/i.test(b.textContent))));
    await page.keyboard.press('Escape');
    await pauza(300);
    const calc = '.bz-tbtn[data-id=calculator]';
    await click(calc);
    await page.waitForSelector('.bz-win.focus .calc');
    await pauza(400);
    assert(await page.evaluate(()=>document.querySelector('.calc .res').clientHeight >= 36));
    await captura('calculator');
    await click(calc,{button:'right'});
    await click('.bz-menu .bz-mi:nth-child(2)');
    await page.waitForSelector('.bz-win.snap-l');
    await click(calc);
    await page.waitForSelector('.bz-win.min');
    await click(calc);
    await page.waitForSelector('.bz-win.focus:not(.min)');
    await click('.bz-win .cl');
    await page.waitForSelector(calc+'.inchis');
    await click(calc,{button:'right'});
    await click('.bz-menu .bz-mi');
    assert.equal(await page.$(calc),null);
    console.log('OK căutare, afișaj calculator, așezare, minimizare, restaurare, desprindere');
    await ecran(412,915);
    await captura('telefon');
    await click('.bz-startbtn');
    await captura('start-telefon');
    await click('.bz-switch');
    await page.waitForSelector('#bz-start.live-mode #tiles',{visible:true});
    await click('.bz-switch');
    await page.type('.bz-sp-q','calculator');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.bz-win.max[data-id=calculator]');
    await click(calc,{button:'right'});
    await click('.bz-menu .bz-mi');
    await click('.bz-win .cl');
    await page.waitForSelector(calc+'.inchis');
    await ecran(360,740);
    await click('.bz-startbtn');
    await page.type('.bz-sp-q','inexistent54321');
    await page.waitForSelector('.fara-rezultate');
    await page.evaluate(()=>birou.set(false));
    assert(await page.evaluate(()=>!document.documentElement.classList.contains('birou') && !document.querySelector('#bz-start #tiles') && [...document.querySelectorAll('#applist .app-row')].every(b=>b.style.display!=='none')));
    assert.deepEqual(errs,[]);
    console.log('OK telefon, plăci live, filtrare, fixare, ieșire în modul standard');
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
