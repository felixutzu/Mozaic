'use strict';
// sh tests/check.sh — fișiere fictive în memorie, fără scrieri în agenda utilizatorului.
const { deschide } = require('./comun');
const assert = require('node:assert/strict');
const pauza = ms => new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  const { browser, page:p, errs } = await deschide();
  try {
    p.setDefaultTimeout(5000);
    const shot = async n=>{ if (process.env.MZ_CAPTURI) await p.screenshot({path:'/out/azi-'+n+'.jpg',quality:90}); };
    const click = async s=>{await p.click(s); await pauza(300);};
    await p.setViewport({width:1366,height:768,isMobile:true,hasTouch:true});
    await p.evaluate(()=>{
      const now = new Date(2026,11,14,9,10);

      Date.now = () => +now;
      const Native = Date;
      window.Date = class extends Native {constructor(...a){super(...(a.length ? a : [now.getTime()]));}};
      const a = window.__azi = { writes:0, lista:[
        {id:'a',titlu:'Pregătește oferta',termen:'2026-12-13',prioritate:'mare',gata:false},
        {id:'b',titlu:'Verifică schița 10 min',termen:'2026-12-14',gata:false},
        {id:'c',titlu:'Trimite devizul',termen:'2026-12-15',gata:false}],
        cal:[{titlu:'Revizuire proiect', start:'2026-12-07T09:30',sfarsit:'2026-12-07T10:00',repeta:'saptamanal'},
             {titlu:'Discuție cu echipa', start:'2026-12-14T11:00',sfarsit:'2026-12-14T11:45'}]};
      const f=window.fetch;
      window.fetch = function(url,opts) {
        const u=new URL(url.url||url,location.href),path=u.searchParams.get('path');
        if (u.pathname==='/api/file' && path==='/.mozaic/sarcini.json') {
          if (opts?.method==='PUT') {a.lista=JSON.parse(opts.body); a.writes++;return Promise.resolve(Response.json({}));}
          return Promise.resolve(Response.json(a.lista));
        }
        if (path==='/.mozaic/calendar.json') {
          if(opts?.method==='PUT') { a.cal=JSON.parse(opts.body); a.calendarWrites=(a.calendarWrites||0)+1; return Promise.resolve(Response.json({})); }
          return Promise.resolve(Response.json(a.cal));
        }
        if (u.pathname==='/api/ls' && path==='/Desktop') return Promise.resolve(Response.json({items:[{name:'Proiecte',dir:true}]}));
        if (u.pathname==='/api/mkdir'||u.pathname==='/api/file' && opts?.method==='PUT'||path==='/.mozaic/birou.json') return Promise.resolve(Response.json({}));
        return f.apply(this,arguments);
      };
      prefs.wallpaper=null;
      prefs.ceasTm=null;
      birou.set(true);
    });
    assert.deepEqual(errs,[]);
    await p.waitForSelector('.ba-start',{visible:true});
    await pauza(600);
    await shot('birou');
    assert.match(await p.$eval('.ba-pas',e=>e.innerText),/schița/);
    const test=await p.evaluate(()=>{
      const {lista,cal}=__azi;
      const plan=(c,t)=>MZAgenda.planAzi(c,lista,new Date(t));
      const extra={titlu:'Conflict',start:'2026-12-14T09:40',sfarsit:'2026-12-14T10:20'};
      const ocupat=plan([...cal,extra],'2026-12-14T09:45');
      return [ocupat.conflict.length,new Date(ocupat.pas.start).getMinutes(),ocupat.pas.acum,
        plan([],'2026-12-14T09:00').pas.t.id,
        plan([{...extra,toataZiua:true}],'2026-12-14T09:45').pas.acum,
        plan(cal,'2026-12-14T23:59').pas===null,
        plan(cal,'2026-12-14T09:16').pas.acum];
    });
    assert.deepEqual(test,[2,20,false,'a',true,true,false]);
    console.log('OK recurență, durată, rezervă, priorități, suprapunere, toată ziua, miezul nopții');
    await click('.ba-programare');
    await p.type('.ba-form input:first-of-type','Plan de lucru');
    await p.waitForSelector('.ba-sugestie:not([hidden])');
    assert.equal(await p.$eval('.ba-sugestie',b=>b.textContent),'Mută la 10:00');
    await shot('conflict');
    await click('.ba-sugestie');
    await p.waitForSelector('.ba-form .acc:enabled');
    await p.evaluate(()=>__azi.cal.push({start:'2026-12-14T10:00',sfarsit:'2026-12-14T10:15',titlu:'Adăugat între timp'}));
    await click('.ba-form .acc');
    assert.equal(await p.evaluate(()=>__azi.calendarWrites||0),0);
    assert.equal(await p.$eval('.ba-sugestie',b=>b.textContent),'Mută la 10:15');
    await click('.ba-sugestie'); await click('.ba-form .acc');
    assert(await p.evaluate(()=>__azi.calendarWrites===1 && __azi.cal.at(-1).start==='2026-12-14T10:15'));
    console.log('OK propunere oră liberă, reverificare la salvare, programare');
    await click('.ba-start');
    assert(await p.evaluate(()=>MZCeasTimer.left()===600000 && !MZCeasTimer.startLiber(1200000)));
    assert.match(await p.$eval('.ba-pas',e=>e.innerText),/În lucru/);
    await click('.ba-duo'); await pauza(500);
    assert.equal(await p.$$eval('.bz-win.snap-l,.bz-win.snap-r',e=>e.length),2);
    assert(await p.evaluate(()=>document.querySelector('.snap-r').getBoundingClientRect().right<=document.querySelector('#bz-azi').getBoundingClientRect().left));
    await p.evaluate(()=>{goHome();MZCeasTimer.stop()}); await pauza(450);
    console.log('OK temporizator protejat și ferestre alăturate');
    await click('.ba-add');
    await p.type('.dialog input','Test mâine ! #lucru');
    await click('.dialog .acc');
    assert(await p.evaluate(()=>__azi.lista.some(t=>t.titlu==='Test'&&t.termen==='2026-12-15'&&t.prioritate==='mare'&&t.categorie==='lucru')));
    await p.evaluate(()=>{__azi.lista[0].titlu='Modificată de alt dispozitiv'});
    await click('.ba-bifa');
    assert.equal(await p.evaluate(()=>__azi.writes),1);
    await click('.ba-bifa');
    assert(await p.evaluate(()=>__azi.writes===2 && __azi.lista[0].gata && __azi.lista.length===4));
    await click('.ba-undo');
    assert(await p.evaluate(()=>__azi.writes===3 && !__azi.lista[0].gata && __azi.lista[0].titlu==='Modificată de alt dispozitiv'));
    console.log('OK adăugare, schimbare detectată, finalizare și anulare');
    await p.evaluate(()=>{__azi.lista[0].titlu='Pregătește oferta';__azi.cal[2].titlu='Verificare buget';});
    await click('.ba-reload');
    await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true});await pauza(500);
    if(await p.$('#bz-azi[hidden]')) await p.tap('.bz-azi-btn');
    await p.waitForSelector('.ba-pas',{visible:true});
    await pauza(3000); await shot('mobil');
    await p.tap('.ba-close');await pauza(200);
    await p.tap('.bz-azi-btn');await p.waitForSelector('.ba-pas',{visible:true});
    await p.evaluate(()=>{__azi.lista={invalid:true};});
    await click('.ba-reload');
    await p.waitForSelector('.ba-incarca');
    assert.equal(await p.evaluate(()=>__azi.writes),3);
    await p.evaluate(()=>birou.set(false));
    assert(await p.evaluate(()=>!document.querySelector('#bz-azi').textContent));
    assert.deepEqual(errs,[]);
    console.log('OK telefon și dezactivare');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
