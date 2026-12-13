'use strict';
// Forja — descoperă proiecte noi (GitHub, Show HN, lobste.rs, Hugging Face…), cu o notă explicabilă.
// Cochilia: register, pivot, încărcarea leneșă a paginilor, placa vie, helperii comuni (window.Forja).
(() => {
  const F = window.Forja = {};
  window.ForjaPagini = window.ForjaPagini || {};

  const PAGINI = [
    { id: 'noutati', titlu: 'noutăți', gata: true },
    { id: 'clasament', titlu: 'clasament', gata: true },
    { id: 'idei', titlu: 'idei', gata: true },
    { id: 'vitrina', titlu: 'vitrina', gata: true },
    { id: 'laborator', titlu: 'laborator', gata: true, text: 'Încerci un proiect găsit într-un spațiu izolat, pe serverul tău.' },
    { id: 'urmarite', titlu: 'urmărite', gata: true, text: 'Categoriile și depozitele pe care le urmărești, cu alerte.' },
  ];
  const COMP = [
    ['impuls', 'Impuls', 30, 'cât de repede câștigă stele, raportat la mărime'],
    ['sanatate', 'Sănătate', 20, 'activitate recentă, release-uri, probleme deschise'],
    ['calitate', 'Calitate', 15, 'licență, README, teste, CI, documentație'],
    ['server', 'Potrivire server', 15, 'Docker, amd64, RAM și lipsa cerinței de GPU'],
    ['mine', 'Gustul tău', 20, 'cât seamănă cu ce ai apreciat sau salvat'],
  ];
  const REACTII = { apreciez: 'apreciat', salvez: 'salvat', resping: 'respins', instalez: 'instalat' };
  const $d = () => document.querySelector('#device');
  const nivelAnim = () => document.documentElement.dataset.anim || 'complete';

  // ---------- CSS (un singur <style>; paginile adaugă prin F.css) ----------
  const styleEl = document.createElement('style');
  styleEl.id = 'forja-css';
  document.head.append(styleEl);
  F.css = text => { styleEl.append(document.createTextNode('\n' + text)); };
  F.css(`
.forja-pg { display: grid; gap: 10px; align-content: start; padding-top: 4px; }
.forja-bar { display: flex; align-items: center; gap: 12px; min-height: 44px; }
.forja-bar .forja-ult { flex: 1; min-width: 0; font-size: 13px; color: var(--sub); line-height: 1.35; }
.forja-bar .forja-ult b { display: block; color: var(--fg); font-size: 15px; font-weight: 600; }
.forja-btn { min-height: 44px; min-width: 44px; padding: 0 16px; border: 1.5px solid var(--fg); background: none; color: var(--fg); font-size: 15px; font-weight: 600; flex: none; transition: transform .1s; }
.forja-btn:active { transform: scale(.96); }
.forja-btn.acc { background: var(--accent); border-color: var(--accent); color: #000; }
.forja-btn[disabled] { opacity: .5; }
.forja-cips { display: flex; flex-wrap: wrap; gap: 8px; }
.forja-cip { min-height: 44px; padding: 0 14px; border: 1.5px solid var(--line); background: none; color: var(--fg); font-size: 15px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.forja-cip.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 24%, transparent); }
.forja-card { display: flex; align-items: center; gap: 10px; padding: 10px 0; min-height: 68px; border-bottom: 1px solid var(--line); -webkit-tap-highlight-color: transparent; }
.forja-card:active { opacity: .65; }
.forja-card.resp { opacity: .5; }
.forja-rang { flex: none; width: 32px; text-align: center; font-size: 26px; font-weight: 300; color: var(--sub); }
.forja-rang.top { color: var(--accent); font-weight: 600; }
.forja-cb { flex: 1; min-width: 0; }
.forja-cn { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.forja-cn b { font-size: 17px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.forja-cn span { color: var(--sub); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.forja-nou { font-style: normal; font-size: 11px; font-weight: 700; color: #000; background: var(--accent); padding: 1px 6px; text-transform: uppercase; flex: none; }
.forja-cd { font-size: 14px; color: var(--sub); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 2px; }
.forja-cm { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 13px; color: var(--sub); margin-top: 4px; }
.forja-cm .v7 { color: var(--accent); font-weight: 600; }
.forja-nota { flex: none; min-width: 44px; min-height: 44px; display: grid; place-items: center; border: 0; padding: 0; background: none; color: var(--fg); }
.forja-nota span { width: 40px; height: 40px; display: grid; place-items: center; font-size: 17px; font-weight: 700; border: 2px solid var(--accent); }
.forja-nota.hi span { background: #1e8a47; border-color: #1e8a47; color: #fff; }
.forja-nota.mid span { background: #f0b400; border-color: #f0b400; color: #1a1a1a; }
.forja-nota.lo span { background: #c93a3a; border-color: #c93a3a; color: #fff; }
.forja-nota.nul span { background: none; border-color: var(--line); color: var(--sub); }
.forja-nota.pop span { animation: forja-pop .4s cubic-bezier(.2,1.6,.4,1); }
.forja-rx { display: inline-block; }
.forja-gr { color: var(--accent); display: block; }
.forja-shbg { position: absolute; inset: 0; z-index: 60; background: rgba(0,0,0,.6); display: flex; align-items: flex-end; animation: forja-fade .18s; }
.forja-sh { width: 100%; max-height: 86%; overflow-y: auto; overscroll-behavior: contain; background: var(--bg); color: var(--fg); border-top: 2px solid var(--accent); padding: 8px 20px 28px; animation: forja-up .26s cubic-bezier(.2,.9,.25,1); }
.forja-shbg.out { animation: forja-fadeout .2s forwards; pointer-events: none; }
.forja-shbg.out .forja-sh { animation: forja-down .2s cubic-bezier(.4,0,1,1) forwards; }
.forja-grab { width: 44px; height: 4px; background: var(--line); margin: 4px auto 6px; }
.forja-sth { display: flex; align-items: center; gap: 8px; min-height: 44px; }
.forja-sth h3 { flex: 1; margin: 0; font-size: 20px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.forja-x { flex: none; width: 44px; height: 44px; border: 0; background: none; color: var(--sub); font-size: 26px; }
.forja-sb { display: grid; gap: 12px; }
.forja-opt { min-height: 48px; text-align: left; padding: 0 4px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--fg); font-size: 17px; display: flex; align-items: center; justify-content: space-between; width: 100%; }
.forja-opt.on { color: var(--accent); font-weight: 600; }
.forja-opt small { color: var(--sub); font-size: 13px; }
.forja-comp { display: grid; gap: 4px; }
.forja-comp.lipsa { opacity: .45; }
.forja-ch { display: flex; align-items: baseline; gap: 8px; }
.forja-ch b { flex: 1; font-size: 16px; font-weight: 600; }
.forja-ch span { font-size: 13px; color: var(--sub); }
.forja-ch em { font-style: normal; font-size: 16px; font-weight: 700; min-width: 54px; text-align: right; }
.forja-trk { height: 10px; background: var(--line); overflow: hidden; }
.forja-fill { height: 100%; width: 100%; background: var(--accent); transform-origin: left; animation: forja-grow .55s cubic-bezier(.2,.9,.25,1) both; }
.forja-mot { font-size: 13px; color: var(--sub); line-height: 1.4; }
.forja-note { font-size: 13px; color: var(--sub); line-height: 1.45; }
.forja-big { display: flex; align-items: center; gap: 12px; }
.forja-big .forja-nota span { width: 56px; height: 56px; font-size: 24px; }
.forja-rez { font-size: 16px; line-height: 1.5; }
.forja-chips { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 14px; color: var(--sub); }
.forja-chips b { color: var(--fg); font-weight: 600; }
.forja-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.forja-acts .forja-btn.on { background: var(--accent); border-color: var(--accent); color: #000; }
.forja-axe { display: flex; justify-content: space-between; font-size: 12px; color: var(--sub); }
.forja-mai { min-height: 44px; }
.forja-dots { position: relative; height: 24px; margin: 8px 0 8px 14px; }
@keyframes forja-up { from { transform: translateY(100%); } }
@keyframes forja-fade { from { opacity: 0; } }
@keyframes forja-fadeout { to { opacity: 0; } }
@keyframes forja-down { to { transform: translateY(100%); } }
@keyframes forja-pop { 0% { transform: scale(1); } 45% { transform: scale(1.22); } 100% { transform: scale(1); } }
@keyframes forja-grow { from { transform: scaleX(0); } }
:root[data-anim="reduse"] .forja-sh { animation-name: forja-fade; }
:root[data-anim="oprite"] .forja-sh, :root[data-anim="oprite"] .forja-shbg, :root[data-anim="oprite"] .forja-fill,
:root[data-anim="reduse"] .forja-fill, :root[data-anim="oprite"] .forja-nota.pop span { animation: none; }
:root[data-anim="reduse"] .forja-shbg.out .forja-sh { animation-name: forja-fadeout; }
.forja-l1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.forja-tile { display: grid; gap: 4px; align-content: center; width: 100%; min-width: 0; text-align: left; }
.forja-tile .forja-gr { color: #fff; opacity: .95; }
.forja-tn { display: grid; place-items: center; flex: none; font-weight: 600; line-height: 1; border: 2px solid rgba(255,255,255,.9); }
.forja-tn.hi { background: #1e8a47; color: #fff; }
.forja-tn.mid { background: #f0b400; color: #1a1a1a; }
.forja-tn.lo { background: #c93a3a; color: #fff; }
.forja-tn.nul { background: rgba(0,0,0,.25); color: #fff; }
.forja-tn.g { width: 32px; height: 32px; font-size: 17px; }
.forja-tn.m { width: 36px; height: 36px; font-size: 18px; }
.forja-tr { display: flex; align-items: center; gap: 8px; min-width: 0; }
.forja-ev { display: flex; gap: 6px; align-items: baseline; min-width: 0; }
.forja-ev i { font-style: normal; font-size: 10px; font-weight: 700; text-transform: uppercase; background: rgba(0,0,0,.28); padding: 0 4px; flex: none; }
`);

  // ---------- formatări ----------
  const ro = (n, max = 1) => Number(n).toLocaleString('ro-RO', { maximumFractionDigits: max });
  F.stele = n => (n >= 1000 ? ro(n / 1000, n >= 10000 ? 0 : 1) + ' k' : String(n || 0));
  F.v7 = v => (v == null ? '' : '+' + ro(v, v < 10 ? 1 : 0) + '/zi');
  F.acum = t => {
    if (!t) return 'încă niciodată';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'chiar acum';
    if (s < 3600) return 'acum ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'acum ' + Math.round(s / 3600) + ' h';
    if (s < 172800) return 'ieri';
    return 'acum ' + Math.round(s / 86400) + ' zile';
  };
  const tier = t => (t >= 75 ? 'hi' : t >= 55 ? 'mid' : 'lo');
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- „necitite”: ultima vizită ----------
  F.citite = () => { const v = +localStorage.getItem('forja-citite'); return v || (Date.now() - 3 * 86400000); };
  F.marcheazaCitit = () => {
    const t = Date.now();
    try { localStorage.setItem('forja-citite', String(t)); } catch { /* fără stocare */ }
    F.api('/forja/citit', { json: { t } }).catch(() => { /* doar proprietarul poate scrie */ });
  };

  // ---------- date false (modul de dezvoltare sau serverul încă neintegrat) ----------
  let falsP = null, D = null;
  const incarcaFals = () => falsP || (falsP = new Promise((ok, nu) => {
    if (window.FORJA_FALS_DATA) return ok(window.FORJA_FALS_DATA);
    const s = document.createElement('script');
    s.src = 'apps/forja/fals.js';
    s.onload = () => (window.FORJA_FALS_DATA ? ok(window.FORJA_FALS_DATA) : nu(new Error('Date false lipsă.')));
    s.onerror = () => nu(new Error('Nu pot încărca datele false.'));
    document.head.append(s);
  }));
  const scurt = p => { const { forkuri, issuesDeschise, creat, ultimPush, arhivat, homepage, topicuri, detalii, ...r } = p; return r; };
  async function falsApi(path, opt) {
    if (!D) {
      D = await incarcaFals();
      if (!D._m) { const dt = Date.now() - D.ref; for (const p of D.proiecte) p.gasit += dt; D.stare.ultimaColectare += dt; D._m = 1; }
    }
    await new Promise(r => setTimeout(r, 90));
    const u = new URL(path, 'http://x'), q = u.searchParams, r = u.pathname.replace(/^\/forja/, '');
    const nr = (k, d) => Math.max(1, +q.get(k) || d);
    if (r === '/stare') {
      const f = D.proiecte.find(p => p.cheie === D.stare.fierbinte) || D.proiecte[0];
      return clone({ ...D.stare, fierbinte: scurt(f), noi: D.proiecte.filter(p => p.gasit > F.citite()).length, serie: f.serie, citite: F.citite() });
    }
    if (r === '/noutati') {
      const de = +q.get('de') || Infinity, cat = q.get('cat'), qq = (q.get('q') || '').toLowerCase(), lb = q.get('limbaj'), li = q.get('licenta');
      let L = D.proiecte.filter(p => p.gasit < de && (!cat || p.categorii.includes(cat)) && (!lb || p.limbaj === lb) && (!li || p.licenta === li)
        && (!q.get('server') || (!p.nota.lipsa.includes('server') && p.nota.componente.server.v >= 60))
        && (!qq || (p.nume + ' ' + p.descriere + ' ' + (p.rezumat || '') + ' ' + p.topicuri.join(' ')).toLowerCase().includes(qq)));
      L.sort((a, b) => b.gasit - a.gasit);
      const lim = nr('limit', 50); L = L.slice(0, lim);
      return clone({ lista: L.map(scurt), urm: L.length ? L[L.length - 1].gasit : null });
    }
    if (r === '/clasament') {
      const per = q.get('perioada') || 'azi', cat = q.get('cat'), ore = { azi: 24, saptamana: 168, luna: 720 }[per];
      let L = D.proiecte.filter(p => !cat || p.categorii.includes(cat));
      if (ore) L = L.filter(p => p.gasit > Date.now() - ore * 3600000);
      if (per === 'bijuterii') L = L.filter(p => p.stele < 500 && p.nota.total >= 60);
      L.sort((a, b) => (per === 'urcare' ? b.nota.componente.impuls.v - a.nota.componente.impuls.v : b.nota.total - a.nota.total));
      return clone({ lista: L.slice(0, nr('limit', 50)).map(scurt) });
    }
    if (r === '/proiect') { const p = D.proiecte.find(x => x.cheie === q.get('cheie')); if (!p) throw new Error('Proiect necunoscut.'); return clone({ p, serie: p.serie }); }
    if (r === '/categorii') return clone({ categorii: D.categorii });
    if (r === '/cauta') { const qq = (q.get('q') || '').toLowerCase(); return clone({ lista: D.proiecte.filter(p => (p.nume + p.descriere + (p.rezumat || '')).toLowerCase().includes(qq)).map(scurt) }); }
    if (r === '/reactie') { const p = D.proiecte.find(x => x.cheie === opt.json?.cheie); if (p && opt.json.reactie !== 'deschis') p.reactie = opt.json.reactie; return { ok: true, nota: p?.nota }; }
    if (r === '/citit' || r === '/pref' || r === '/categorii') return { ok: true };
    if (r === '/colecteaza') { D.stare.ultimaColectare = Date.now(); return { ok: true }; }
    throw new Error('Eroare 404');
  }
  // F.api: serverul real; datele false doar dacă window.FORJA_FALS e setat (altfel eroarea ajunge la apelant)
  F.api = async (path, opt = {}) => {
    if (window.FORJA_FALS) return falsApi(path, opt);
    return api(path, opt);
  };

  // ---------- stare în cache (pentru placa vie) ----------
  F.stare = null; F.stareT = 0;
  const Ls = new Set();
  F.reimprospata = async () => {
    try { F.stare = await F.api('/forja/stare'); F.stareT = Date.now(); for (const L of Ls) draw(L); } catch (e) { F.eroareStare = e.message; }
    return F.stare;
  };
  let timer = 0;
  const pornesteTimer = () => {
    if (timer) return; timer = 1;
    const pas = () => { if (!window.ME) return void setTimeout(pas, 2000); F.reimprospata().then(() => { timer = setInterval(() => { if (!document.hidden) F.reimprospata(); }, 300000); }); };
    setTimeout(pas, 2500);
  };

  // ---------- categorii ----------
  let catP = null;
  F.categorii = () => catP || (catP = F.api('/forja/categorii').then(j => j.categorii || []).catch(() => { catP = null; return []; }));
  F.reactii = {};

  // ---------- grafic ----------
  F.grafic = (serie, { w = 120, h = 36, fill = true, fluid = false } = {}) => {
    const v = (serie || []).map(x => x[1]);
    const box = document.createElement('div');
    if (v.length < 2) { box.style.height = h + 'px'; return box; }
    const mn = Math.min(...v), mx = Math.max(...v), span = Math.max(1, mx - mn), pd = 2;
    const pts = v.map((y, i) => [(i / (v.length - 1)) * w, pd + (1 - (y - mn) / span) * (h - 2 * pd)]);
    const ln = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    box.innerHTML = `<svg class="forja-gr" viewBox="0 0 ${w} ${h}" ${fluid ? 'width="100%" preserveAspectRatio="none" style="height:' + h + 'px"' : `width="${w}" height="${h}"`} aria-hidden="true">`
      + (fill ? `<polygon points="0,${h} ${ln} ${w},${h}" fill="currentColor" opacity=".16"/>` : '')
      + `<polyline points="${ln}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
    const s = box.firstChild; s.style.display = 'block'; return s;
  };

  // ---------- foaia de jos ----------
  F.foaie = titlu => {
    let inchis = false;
    const body = h('div', { class: 'forja-sb' });
    const x = h('button', { class: 'forja-x', 'aria-label': 'închide', onclick: () => close() }, '×');
    const tt = h('h3', {}, titlu || '');
    const box = h('div', { class: 'forja-sh' }, h('div', { class: 'forja-grab' }), h('div', { class: 'forja-sth' }, tt, x), body);
    const bg = h('div', { class: 'forja-shbg', onclick: e => { if (e.target === bg) close(); } }, box);
    const close = () => {
      if (inchis) return; inchis = true; popStack(bg);
      if (nivelAnim() === 'oprite') return bg.remove();
      bg.classList.add('out'); setTimeout(() => bg.remove(), 220);
    };
    pushStack(bg, () => { inchis = true; bg.remove(); });
    $d().append(bg);
    return { el: bg, box, body, close, titlu: t => { tt.textContent = t; } };
  };

  // ---------- nota ----------
  F.nota = p => {
    const t = p.nota?.total;
    return h('button', { class: 'forja-nota ' + (t == null ? 'nul' : tier(t)), 'aria-label': 'Nota Forja ' + (t ?? 'necunoscută') + ', explică', onclick: e => { e.stopPropagation(); F.explica(p); } },
      h('span', {}, t == null ? '–' : String(t)));
  };
  F.explica = async p => {
    const f = F.foaie(p ? 'Nota Forja' : 'Cum se calculează nota');
    let nota = p?.nota;
    const completa = n => n && Object.values(n.componente || {}).every(c => c.motiv != null);
    if (p && !completa(nota)) {
      f.body.append(window.anim.dots());
      try { const j = await F.api('/forja/proiect?cheie=' + encodeURIComponent(p.cheie)); nota = j.p.nota; } catch (e) { f.body.replaceChildren(h('div', { class: 'forja-note' }, e.message)); return; }
      f.body.replaceChildren();
    }
    const lipsa = new Set(nota?.lipsa || []);
    const numara = (el, spre, ms) => { if (nivelAnim() === 'oprite' || !window.anim?.count) { el.textContent = String(spre); return; } el.textContent = '0'; window.anim.count(el, 0, spre, nivelAnim() === 'reduse' ? 250 : ms, v => String(Math.round(v))); };
    const spTot = h('span', {}, String(nota?.total ?? ''));
    if (nota) f.body.append(h('div', { class: 'forja-big' }, h('div', { class: 'forja-nota ' + tier(nota.total) }, spTot),
      h('div', {}, h('div', { style: { fontWeight: 600, fontSize: '18px' } }, p.nume), h('div', { class: 'forja-note' }, 'din 100, media ponderată a componentelor cu date'))));
    COMP.forEach(([id, nume, pondere, deschis], i) => {
      const c = nota?.componente?.[id], lip = nota ? lipsa.has(id) || !c : false;
      const v = c && !lip ? c.v : 0;
      const em = nota ? h('em', {}, lip ? 'fără date' : String(v)) : null;
      if (em && !lip) numara(em, v, 600 + i * 60);
      f.body.append(h('div', { class: 'forja-comp' + (lip ? ' lipsa' : '') },
        h('div', { class: 'forja-ch' }, h('b', {}, nume), h('span', {}, 'pondere ' + pondere + '%'), em),
        nota ? h('div', { class: 'forja-trk' }, h('div', { class: 'forja-fill', style: { transform: `scaleX(${v / 100})`, animationDelay: (i * 60) + 'ms' } })) : null,
        h('div', { class: 'forja-mot' }, nota ? (lip ? 'Nu avem încă datele pentru această componentă; ponderea ei se împarte la celelalte.' : c.motiv || '') : deschis.charAt(0).toUpperCase() + deschis.slice(1) + '.')));
    });
    if (nota) numara(spTot, nota.total, 700);
    f.body.append(h('div', { class: 'forja-note' }, 'Componentele fără date nu scad nota: ponderile se redistribuie pe cele rămase. „Gustul tău” se învață din ce apreciezi, salvezi sau respingi.'));
  };

  // ---------- reacții ----------
  F.reactie = async (cheie, r) => {
    if (F.reactii[cheie] === r) r = null;
    try {
      const j = await F.api('/forja/reactie', { json: { cheie, reactie: r } });
      F.reactii[cheie] = r;
      document.querySelectorAll('.forja-card').forEach(c => { if (c.dataset.k === cheie) c._rx?.(r, true); });
      toast(r ? { apreciez: 'apreciat', salvez: 'salvat în lista ta', resping: 'respins — nu ți-l mai arăt sus', instalez: 'marcat ca instalat' }[r] : 'reacția a fost scoasă');
      vibrate?.(12);
      return { reactie: r, nota: j.nota };
    } catch (e) { toast(e.message); return null; }
  };

  // ---------- card ----------
  // GitHub: ★ stele; altfel sursa proiectului (HN ▲ puncte, HF ♥ like-uri, Docker Hub ⬇ descărcări); fără „★ 0” unde nu există
  F.sursa = p => {
    const k = String(p.cheie || '');
    if (k.startsWith('gh:')) return h('span', {}, '★ ' + F.stele(p.stele));
    if (k.startsWith('hf:')) return h('span', {}, 'HF ♥ ' + F.stele(p.stele));
    if (k.startsWith('dh:')) return h('span', {}, 'Docker Hub' + (p.pulls ? ' ⬇ ' + F.stele(p.pulls) : p.stele ? ' ★ ' + F.stele(p.stele) : ''));
    if (p.hn && p.hn.puncte != null) return h('span', {}, 'HN ▲ ' + F.stele(p.hn.puncte));
    const sr = (p.surse && p.surse[0]) || k.split(':')[0];
    return h('span', {}, sr === 'hn' ? 'HN' : sr === 'lobsters' ? 'lobste.rs' : sr || 'altă sursă');
  };

  F.card = (p, opt = {}) => {
    if (p.reactie != null) F.reactii[p.cheie] = p.reactie;
    const rx = h('span', { class: 'forja-rx' });
    const el = h('div', { class: 'forja-card', role: 'button', tabindex: '0', 'data-k': p.cheie, onclick: () => F.detalii(p.cheie), onkeydown: e => { if (e.key === 'Enter') F.detalii(p.cheie); } },
      opt.rang != null ? h('div', { class: 'forja-rang' + (opt.rang <= 3 ? ' top' : '') }, opt.rang) : null,
      h('div', { class: 'forja-cb' },
        h('div', { class: 'forja-cn' }, h('b', {}, p.nume), p.owner ? h('span', {}, p.owner) : null, opt.nou ? h('i', { class: 'forja-nou' }, 'nou') : null),
        h('div', { class: 'forja-cd' }, p.rezumat || p.descriere || ''),
        h('div', { class: 'forja-cm' }, p.limbaj ? h('span', {}, p.limbaj) : null, F.sursa(p),
          p.v7 != null ? h('span', { class: 'v7' }, F.v7(p.v7)) : null,
          p.serie && p.serie.length > 2 ? F.grafic(p.serie.slice(-14), { w: 56, h: 18, fill: false }) : null, rx)),
      F.nota(p));
    el._rx = (r, anima) => { rx.textContent = r ? REACTII[r] || '' : ''; el.classList.toggle('resp', r === 'resping'); if (anima && r && nivelAnim() !== 'oprite') window.anim.pop(rx); };
    el._rx(F.reactii[p.cheie]);
    return el;
  };

  // ---------- filtre ----------
  const LIMBAJE = ['Python', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'C++', 'Kotlin', 'Swift', 'Java', 'Shell'];
  const LICENTE = ['MIT', 'Apache-2.0', 'GPL-3.0', 'AGPL-3.0', 'BSD-3-Clause', 'MPL-2.0'];
  F.filtre = (el, onChange, opt = {}) => {
    const s = { cat: '', limbaj: '', licenta: '', server: false };
    const doar = opt.doar || ['cat', 'limbaj', 'licenta', 'server'];
    const cips = {};
    const cip = (k, eticheta, alege) => {
      const b = h('button', { class: 'forja-cip', onclick: alege }, eticheta);
      cips[k] = { b, eticheta }; return b;
    };
    const arata = () => {
      for (const [k, c] of Object.entries(cips)) {
        const val = k === 'cat' ? (s.catNume || '') : k === 'server' ? '' : s[k];
        const on = k === 'server' ? s.server : !!s[k];
        c.b.classList.toggle('on', on); c.b.textContent = k === 'server' || !on ? c.eticheta : c.eticheta + ': ' + val;
      }
    };
    const optiuni = (titlu, lista, cur, set) => {
      const f = F.foaie(titlu);
      const rand = (val, txt, mic) => f.body.append(h('button', { class: 'forja-opt' + (cur === val ? ' on' : ''), onclick: () => { f.close(); set(val, txt); arata(); onChange(s); } }, txt, mic ? h('small', {}, mic) : null));
      rand('', 'toate', null);
      for (const x of lista) rand(x.id ?? x, x.nume ?? x, x.n != null ? String(x.n) : null);
    };
    const kids = [];
    if (doar.includes('cat')) kids.push(cip('cat', 'categorie', async () => { const L = (await F.categorii()).filter(c => !c.ascunsa); optiuni('Categorie', L, s.cat, (v, t) => { s.cat = v; s.catNume = v ? t : ''; }); }));
    if (doar.includes('limbaj')) kids.push(cip('limbaj', 'limbaj', () => optiuni('Limbaj', LIMBAJE, s.limbaj, v => { s.limbaj = v; })));
    if (doar.includes('licenta')) kids.push(cip('licenta', 'licență', () => optiuni('Licență', LICENTE, s.licenta, v => { s.licenta = v; })));
    if (doar.includes('server')) kids.push(cip('server', 'merge pe serverul meu', () => { s.server = !s.server; arata(); onChange(s); }));
    el.append(h('div', { class: 'forja-cips' }, kids));
    arata();
    return { get: () => ({ ...s }), reset() { s.cat = s.limbaj = s.licenta = ''; s.catNume = ''; s.server = false; arata(); } };
  };

  // ---------- detalii ----------
  F.detalii = async cheie => {
    const f = F.foaie('');
    f.body.append(window.anim.dots());
    let j;
    try { j = await F.api('/forja/proiect?cheie=' + encodeURIComponent(cheie)); } catch (e) { f.close(); toast(e.message); return; }
    const p = j.p, serie = j.serie || p.serie || [];
    f.titlu(p.nume);
    if (p.reactie != null) F.reactii[p.cheie] = p.reactie;
    F.api('/forja/reactie', { json: { cheie: p.cheie, reactie: 'deschis' } }).catch(() => { /* doar proprietarul învață */ });
    const d = p.detalii;
    const b = [
      h('div', { class: 'forja-big' }, F.nota(p), h('div', {}, h('div', { style: { fontWeight: 600 } }, p.owner + '/' + p.nume),
        h('div', { class: 'forja-note' }, 'atinge nota ca să vezi de ce'))),
      h('div', { class: 'forja-rez' }, p.rezumat || p.descriere || 'Fără descriere.'),
    ];
    if (p.rezumat && p.descriere) b.push(h('div', { class: 'forja-note' }, 'Originalul: ' + p.descriere));
    const chips = [['★', F.stele(p.stele)], [null, p.v7 != null ? F.v7(p.v7) : null], ['limbaj', p.limbaj], ['licență', p.licenta || 'fără'], ['fork-uri', p.forkuri != null ? F.stele(p.forkuri) : null],
      ['probleme', p.issuesDeschise], ['ultimul push', p.ultimPush ? F.acum(Date.parse(p.ultimPush)) : null]].filter(c => c[1] != null && c[1] !== '');
    b.push(h('div', { class: 'forja-chips' }, chips.map(c => h('span', {}, c[0] ? c[0] + ' ' : '', h('b', {}, String(c[1]))))));
    if (serie.length > 1) b.push(h('div', {}, h('div', { class: 'forja-note', style: { marginBottom: '4px' } }, 'Stele în ultimele ' + serie.length + ' zile'), F.grafic(serie, { w: 320, h: 90, fluid: true }),
      h('div', { class: 'forja-axe' }, h('span', {}, F.stele(serie[0][1])), h('span', {}, F.stele(serie[serie.length - 1][1])))));
    if (d) b.push(h('div', { class: 'forja-chips' }, [d.areDockerfile || d.areCompose ? 'Docker' : 'fără Docker', d.areTeste ? 'teste' : 'fără teste', d.areCI ? 'CI' : 'fără CI', d.cereGPU ? 'cere GPU' : 'fără GPU', d.ramEstimatMB ? '~' + d.ramEstimatMB + ' MB RAM' : null].filter(Boolean).map(t => h('span', {}, t))));
    else b.push(h('div', { class: 'forja-note' }, 'Analiza adâncă (Docker, teste, release-uri) rulează în fundal; revino peste puțin.'));
    const butoane = {};
    const marca = () => { for (const [r, bt] of Object.entries(butoane)) bt.classList.toggle('on', F.reactii[p.cheie] === r); };
    const rb = (r, txt) => { const bt = h('button', { class: 'forja-btn', onclick: async () => { const x = await F.reactie(p.cheie, r); if (x) { marca(); window.anim.pop(bt); } } }, txt); butoane[r] = bt; return bt; };
    b.push(h('div', { class: 'forja-acts' }, rb('apreciez', 'Apreciez'), rb('salvez', 'Salvez'), rb('resping', 'Resping'),
      h('button', { class: 'forja-btn acc', onclick: () => { f.close(); openApp('browser', p.url); } }, 'Deschide în browser')));
    marca();
    f.body.replaceChildren(...b);
  };

  // ---------- încărcarea leneșă a paginilor ----------
  const scripturi = {};
  const incarca = id => {
    if (window.ForjaPagini[id]) return Promise.resolve(window.ForjaPagini[id]);
    return scripturi[id] || (scripturi[id] = new Promise((ok, nu) => {
      const s = document.createElement('script');
      s.src = 'apps/forja/' + id + '.js';
      s.onload = () => (window.ForjaPagini[id] ? ok(window.ForjaPagini[id]) : nu(new Error('Pagina „' + id + '” nu s-a înregistrat.')));
      s.onerror = () => nu(new Error('Nu pot încărca pagina „' + id + '”.'));
      document.head.append(s);
    }).catch(e => { delete scripturi[id]; throw e; }));
  };
  const paginaCurenta = st => { const b = st.pv.querySelector('.pv-pages'); return b.clientWidth ? Math.max(0, Math.min(PAGINI.length - 1, Math.round(b.scrollLeft / b.clientWidth))) : 0; };
  const activeaza = (st, i) => {
    if (st.cur === i) return; st.cur = i;
    const p = st.pg[i]; if (!p.gata) return;
    incarca(p.id).then(m => {
      if (!p.construita) { p.construita = true; p.el.replaceChildren(); m.build(p.el, F); }
      if (st.cur === i && st.vis !== false) m.show?.(p.el, F);
    }).catch(e => {
      p.el.replaceChildren(emptyState({ icon: 'refresh', title: 'nu s-a încărcat', text: e.message, color: '#e8590c', action: { label: 'încearcă din nou', run: () => { st.cur = null; activeaza(st, i); } } }));
    });
  };

  // ---------- deep link #forja=<cheie> ----------
  const deep = u => {
    const m = String(u || '').match(/#forja=([^&]+)/); if (!m) return false;
    let cheie = m[1]; try { cheie = decodeURIComponent(cheie); } catch { /* rămâne cum e */ }
    const go = () => (window.ME ? openApp('forja', { cheie }) : setTimeout(go, 600)); go(); return true;
  };
  if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.t === 'open') deep(e.data.url); });

  // ---------- placa vie ----------
  function draw(L) {
    if (!L.tile.isConnected) { Ls.delete(L); return; }
    const S = F.stare, f = S?.fierbinte, badge = L.tile.querySelector('.badge');
    if (badge) badge.textContent = S?.noi || '';
    const lab = S?.laborator;
    const sig = [L.size, f?.cheie, f?.nota?.total, f?.rezumat, S?.noi, lab?.rulează, lab?.ramMB, f?.v7, !!S, (S?.evenimente || []).slice(-2).map(e => e.t).join(',')].join('|');
    if (L._k === sig) return; L._k = sig;
    if (!S || !f) {
      L.front.replaceChildren(h('div', { class: 'small' }, 'Forja'), h('div', { class: 'mid' }, S ? 'nimic fierbinte' : 'se încarcă…')); L.hasBack = false; return;
    }
    const t = f.nota?.total, tn = (cls) => h('div', { class: 'forja-tn ' + cls + ' ' + (t == null ? 'nul' : tier(t)) }, t == null ? '–' : String(t));
    const nrul = lab?.rulează || 0;
    const labTxt = nrul ? nrul + ' rulează · ' + ro(lab?.ramMB || 0, 0) + ' MB RAM' : 'Laboratorul e liniștit';
    if (L.size === 's') {
      L.front.replaceChildren(h('div', { class: 'forja-tile', style: { justifyItems: 'center', textAlign: 'center', gap: '1px' } }, tn('g')));
      L.hasBack = false; return;
    }
    const lat = L.size === 'w';
    const spark = F.grafic(S.serie?.length > 1 ? S.serie : f.serie, { w: lat ? 150 : 70, h: lat ? 28 : 22, fill: false });
    if (!lat) {
      L.front.replaceChildren(h('div', { class: 'forja-tile' },
        h('div', { class: 'mid forja-l1' }, f.nume),
        h('div', { class: 'forja-tr' }, tn('m'), h('div', { style: { minWidth: 0 } }, spark, f.v7 != null ? h('div', { class: 'small forja-l1' }, F.v7(f.v7)) : null))));
      L.back.replaceChildren(h('div', { class: 'forja-tile' }, h('div', { class: 'small' }, 'laborator'), h('div', { class: 'mid' }, labTxt)));
      L.hasBack = true; return;
    }
    L.front.replaceChildren(h('div', { class: 'forja-tile' },
      h('div', { class: 'forja-tr' }, h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, 'fierbinte acum'), h('div', { class: 'mid forja-l1' }, f.nume)), tn('m')),
      h('div', { class: 'small forja-l1' }, f.rezumat || f.descriere || ''),
      h('div', { class: 'forja-tr' }, spark, f.v7 != null ? h('span', { class: 'small', style: { flex: 'none' } }, F.v7(f.v7)) : null)));
    const evs = (S.evenimente || []).filter(e => ['nou', 'alerta', 'test'].includes(e.tip)).slice(-2).reverse();
    L.back.replaceChildren(h('div', { class: 'forja-tile' },
      ...(evs.length ? evs.map(e => h('div', { class: 'forja-ev small' }, h('i', {}, e.tip), h('span', { class: 'forja-l1' }, e.text || ''))) : [h('div', { class: 'small' }, 'niciun eveniment recent')]),
      h('div', { class: 'small forja-l1', style: { opacity: .8 } }, labTxt)));
    L.hasBack = true;
  }

  async function colecteazaAcum() {
    try { await F.api('/forja/colecteaza', { json: {} }); toast('colectarea a pornit'); setTimeout(F.reimprospata, 6000); } catch (e) { toast(e.message); }
  }

  register({
    id: 'forja', name: 'Forja', icon: 'forja', color: '#e8590c',
    build(el, st) {
      st.pg = PAGINI.map(p => ({
        ...p, el: h('div', { class: 'forja-pg' }, p.gata ? h('div', { style: { marginTop: '12px' } }, window.anim.dots())
          : emptyState({ icon: 'forja', title: 'În curând', text: p.text, color: '#e8590c' })),
      }));
      st.pv = pivot('FORJA', st.pg.map((p, i) => ({ title: p.titlu, el: p.el, onShow: () => activeaza(st, i) })));
      // gesturile pivotului nu pornesc din ≤ 24 px de la margini
      const box = st.pv.querySelector('.pv-pages');
      box.addEventListener('touchstart', e => { const r = box.getBoundingClientRect(), x = e.touches[0].clientX; if (x < r.left + 24 || x > r.right - 24) e.stopImmediatePropagation(); }, { capture: true, passive: true });
      el.append(st.pv, appbar([
        { icon: 'refresh', label: 'colectează', run: colecteazaAcum },
        { icon: 'bzinfo', label: 'despre notă', run: () => F.explica(null) },
      ]));
    },
    show(el, st, arg) {
      st.vis = true; st.cur = null;
      pornesteTimer();
      setTimeout(() => activeaza(st, paginaCurenta(st)), 30);
      if (arg?.cheie) F.detalii(arg.cheie);
    },
    hide(el, st) { st.vis = false; },
    live(L) { Ls.add(L); pornesteTimer(); draw(L); if (!F.stare && !F.cerut && window.ME) { F.cerut = true; return F.reimprospata().finally(() => { F.cerut = false; }); } },
  });
})();
