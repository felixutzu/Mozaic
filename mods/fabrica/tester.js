'use strict';
// Fabrica — testerul: deschide aplicația într-un Chromium fără ecran (ca un telefon 412×860), verifică încărcarea
// și aspectul, apoi rulează testele de acceptare scrise de arhitect. Fiecare test pornește pe o pagină curată.
// Un test e corpul unei funcții async care primește T (ajutoare de mai jos). Dacă aruncă o eroare, testul a picat.
// O linie „// --- REÎNCARCĂ ---” în test redeschide aplicația cu datele salvate (verifică persistența).
const V = require('../agent/verifica');

const HELPERS = `(() => {
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const q = s => { try { return document.querySelector(s); } catch { return null; } };
  const byText = s => { const want = String(s).trim().toLowerCase();
    const els = [...document.querySelectorAll('button,[role=button],a,label,summary,li,[onclick],[data-action],option,th,td,span,div')].filter(vis);
    return els.find(e => (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().toLowerCase() === want)
      || els.filter(e => e.matches('button,[role=button],a,[onclick],[data-action]')).find(e => (e.innerText || e.getAttribute('aria-label') || '').trim().toLowerCase().includes(want)); };
  const el = s => { if (s && s.nodeType) return s; const e = q(s) || byText(s); if (!e) throw new Error('nu găsesc elementul „' + s + '”'); return e; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const T = {
    $: s => { const e = q(s); if (!e) throw new Error('nu găsesc elementul ' + s); return e; },
    $$: s => { try { return [...document.querySelectorAll(s)]; } catch { return []; } },
    exists: s => !!q(s),
    visible: s => { const e = q(s); return !!e && vis(e); },
    text: s => (s ? el(s) : document.body).innerText.trim(),
    value: s => el(s).value,
    wait,
    async click(s) { const e = el(s); e.scrollIntoView && e.scrollIntoView({ block: 'center' });
      const o = { bubbles: true, cancelable: true, view: window };
      try { e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new MouseEvent('mousedown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('mouseup', o)); } catch {}
      e.click(); await wait(80); },
    async dblclick(s) { const e = el(s); e.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window })); await wait(80); },
    async type(s, v) { const e = el(s); e.focus && e.focus();
      if (e.isContentEditable) { e.textContent = String(v); e.dispatchEvent(new InputEvent('input', { bubbles: true })); }
      else { const pr = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : e.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        const d = Object.getOwnPropertyDescriptor(pr, 'value'); d && d.set ? d.set.call(e, String(v)) : (e.value = String(v));
        e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
      await wait(50); },
    async key(s, key, mods) { const e = s ? el(s) : (document.activeElement || document.body); const o = Object.assign({ key, bubbles: true, cancelable: true }, mods || {});
      e.dispatchEvent(new KeyboardEvent('keydown', o)); e.dispatchEvent(new KeyboardEvent('keypress', o)); e.dispatchEvent(new KeyboardEvent('keyup', o)); await wait(60); },
    async waitFor(s, ms) { const t0 = Date.now(); ms = ms || 3000;
      for (;;) { let ok = false; try { ok = typeof s === 'function' ? !!(await s()) : !!q(s) || !!byText(s); } catch {} if (ok) return true;
        if (Date.now() - t0 > ms) throw new Error('n-a apărut în ' + ms + ' ms: ' + (typeof s === 'function' ? 'condiția' : s)); await wait(80); } },
    assert(c, msg) { if (!c) throw new Error(msg || 'verificare eșuată'); },
    eq(a, b, msg) { if (String(a) !== String(b)) throw new Error((msg ? msg + ': ' : '') + 'aștept ' + JSON.stringify(b) + ', am ' + JSON.stringify(a)); },
    near(a, b, eps, msg) { if (!(Math.abs(Number(a) - Number(b)) <= (eps || 1e-6))) throw new Error((msg ? msg + ': ' : '') + 'aștept ≈' + b + ', am ' + a); },
    contains(s, t, msg) { const x = T.text(s); if (!x.toLowerCase().includes(String(t).toLowerCase())) throw new Error((msg ? msg + ': ' : '') + 'textul nu conține „' + t + '” (am: „' + x.slice(0, 120) + '”)'); },
    store() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; },
  };
  window.__T = T;
})();`;

// paznic pus în pagină: un <form> trimis fără preventDefault ar reîncărca pagina; îl oprim și raportăm
const GUARD = `<script>(function(){addEventListener('submit',function(e){if(!e.defaultPrevented){e.preventDefault();console.error('formularul a fost trimis fără e.preventDefault(): într-un telefon real pagina s-ar reîncărca și datele introduse s-ar pierde. Adaugă e.preventDefault() în handlerul submit.')}});
addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(a&&!e.defaultPrevented&&!a.hasAttribute('download')&&!/^(#|javascript:|blob:|data:)/.test(a.getAttribute('href')||'')&&a.target!=='_blank'){e.preventDefault();console.error('un link <a href> ar fi părăsit aplicația: folosește butoane sau href="#" cu preventDefault.')}});})();</script>`;
const guard = html => /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + GUARD) : GUARD + html;
const RELOAD = /^\s*\/\/\s*---\s*RE[ÎI]NCARC[ĂA]\s*---\s*$/mi;
// orice pas al browserului are o limită: o aplicație cu o buclă infinită nu trebuie să blocheze Fabrica
const to = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('s-a blocat: ' + what)), ms); })]).finally(() => clearTimeout(t)); };
let busy = Promise.resolve();
function run(html, tests, opt) {
  const state = { b: null };
  const lim = 90000 + tests.length * 30000;
  const r = busy.then(() => to(doRun(html, tests, opt || {}, state), lim, 'testarea întreagă').catch(e => {
    try { state.b && state.b.process() && state.b.process().kill('SIGKILL'); } catch {}
    return { error: 'Testarea s-a blocat (' + e.message + '). Probabil codul are o buclă infinită sau blochează pagina; verifică buclele while/for și recursiile.' };
  }));
  busy = r.catch(() => {});
  return r;
}

async function doRun(html, tests, { shotTests = [] } = {}, state = {}) {
  if (!V.available()) return { error: 'Testarea nu e disponibilă (lipsește Chromium).' };
  const launch = async () => { b = state.b = await to(V.puppeteer.launch({ executablePath: V.CHROME, headless: true, protocolTimeout: 60000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--mute-audio', '--js-flags=--max-old-space-size=384'] }), 30000, 'pornirea browserului'); };
  const kill = async () => { const old = b; b = null; if (old) await to(old.close(), 8000, 'închidere').catch(() => { try { old.process() && old.process().kill('SIGKILL'); } catch {} }); };
  let b = null;
  await launch();
  const res = { load: null, tests: [], shots: [] };
  const open = async (data, errs) => {
    if (!b) await launch();
    // dacă browserul s-a agățat (ex. după o navigare oprită), îl repornim și mai încercăm o dată
    let pg;
    try { pg = await to(b.newPage(), 20000, 'pagină nouă'); }
    catch (e) { await kill(); await launch(); pg = await to(b.newPage(), 20000, 'pagină nouă'); }
    await to(pg.setViewport({ width: 412, height: 860, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), 10000, 'viewport');
    await to(pg.setRequestInterception(true), 10000, 'rețea');
    // aplicația nu are voie să navigheze (ex. <form> fără preventDefault): oprim navigarea și o raportăm
    pg.on('request', r => { const u = r.url();
      if (r.isNavigationRequest() && r.frame() === pg.mainFrame()) { errs.push('aplicația a încercat să încarce altă pagină (' + u.slice(0, 60) + '): un <form> fără e.preventDefault() la submit sau un link <a href>. Pagina trebuie să rămână aceeași.'); return r.abort().catch(() => {}); }
      if (/^(https:|data:|blob:|about:)/.test(u)) r.continue().catch(() => {}); else r.abort().catch(() => {}); });
    pg.on('pageerror', e => errs.push(String(e.message || e).split('\n')[0].slice(0, 220)));
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
    pg.on('dialog', d => { (d.type() === 'confirm' || d.type() === 'prompt') ? d.accept(d.type() === 'prompt' ? (d.defaultValue() || 'test') : undefined).catch(() => {}) : d.dismiss().catch(() => {}); });
    try { await to(pg.setContent(guard(V.inject(html, data || {})), { waitUntil: 'networkidle2', timeout: 20000 }), 25000, 'încărcare'); } catch { errs.push('încărcarea a durat peste 20 s'); }
    await to(pg.evaluate(HELPERS), 10000, 'ajutoare').catch(() => { errs.push('pagina nu răspunde după încărcare (buclă infinită?)'); });
    await new Promise(r => setTimeout(r, 500));
    return pg;
  };
  try {
    // 1. încărcarea și aspectul
    const errs = [];
    const pg = await open({}, errs);
    const info = await to(pg.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const all = [...document.querySelectorAll('button,[role=button],a[href],input,select,textarea')].filter(vis);
      const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
      return { title: document.title, textLen: text.length, text: text.slice(0, 300), buttons: all.length,
        overflowX: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0) > 416,
        small: all.filter(e => { const r = e.getBoundingClientRect(); return (r.width < 28 || r.height < 28) && e.type !== 'checkbox' && e.type !== 'radio'; }).slice(0, 5).map(e => (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20)),
        canvas: document.querySelectorAll('canvas').length };
    }), 10000, 'citirea paginii').catch(() => ({ title: '', textLen: 0, text: '', buttons: 0, overflowX: false, small: [], canvas: 0, hung: true }));
    if (info.hung) errs.push('pagina nu răspunde (buclă infinită sau blocaj la pornire)');
    const shot = info.hung ? null : await to(pg.screenshot({ type: 'jpeg', quality: 70 }), 15000, 'captură').catch(() => null);
    if (shot) res.shots.push({ label: 'la deschidere', b64: Buffer.from(shot).toString('base64') });
    await to(pg.close(), 5000, 'închidere').catch(() => {});
    res.load = { errors: [...new Set(errs)].slice(0, 8), ...info, blank: !info.textLen && !info.canvas };

    // 2. testele, fiecare pe o pagină curată
    for (const t of tests) {
      const terr = [], t0 = Date.now();
      let ok = true, msg = '', val;
      let page = null;
      try {
        const phases = String(t.cod || '').split(RELOAD);
        let data = {};
        for (let i = 0; i < phases.length; i++) {
          if (page) { data = await to(page.evaluate(() => window.__T.store()), 8000, 'date').catch(() => data); await to(page.close(), 5000, 'închidere').catch(() => {}); }
          page = await open(data, terr);
          const before = terr.length;
          const r = await Promise.race([
            page.evaluate(async code => { try { const F = Object.getPrototypeOf(async function () {}).constructor; const v = await new F('T', code)(window.__T); let val; try { val = v === undefined ? undefined : JSON.stringify(v); } catch { val = String(v); } return { ok: true, val: val && val.slice(0, 6000) }; } catch (e) { return { ok: false, msg: String(e && e.message || e).slice(0, 300) }; } }, phases[i]),
            new Promise(r => setTimeout(() => r({ ok: false, msg: 'testul a durat peste 15 s' }), 15000)),
          ]).catch(e => ({ ok: false, msg: 'eroare la rulare: ' + String(e.message || e).slice(0, 200) }));
          if (r.val !== undefined) val = r.val;
          if (!r.ok) { ok = false; msg = (phases.length > 1 ? `(partea ${i + 1}) ` : '') + r.msg; break; }
          if (terr.length > before) { ok = false; msg = 'eroare JavaScript în timpul testului: ' + terr[before]; break; }
        }
      } catch (e) { ok = false; msg = String(e.message || e).slice(0, 200); }
      if (/Execution context was destroyed|navigation/i.test(msg)) msg = 'pagina s-a reîncărcat în timpul testului: probabil un <form> fără e.preventDefault() la submit sau un link <a href>';
      // browserul agățat: îl repornim pentru testele următoare
      if (/s-a blocat/.test(msg)) { await kill(); }
      if (page && ok && shotTests.includes(t.id)) { const s = await to(page.screenshot({ type: 'jpeg', quality: 70 }), 15000, 'captură').catch(() => null); if (s) res.shots.push({ label: 'după testul „' + t.nume + '”', b64: Buffer.from(s).toString('base64') }); }
      if (page && b) await to(page.close(), 5000, 'închidere').catch(() => {});
      res.tests.push({ id: t.id, etapa: t.etapa, nume: t.nume, ok, msg, val, ms: Date.now() - t0, errors: [...new Set(terr)].slice(0, 3) });
    }
  } finally { await kill(); }
  res.passed = res.tests.filter(t => t.ok).length;
  res.loadOk = !res.load.errors.length && !res.load.blank && !res.load.overflowX;
  res.shots = res.shots.slice(-3);
  return res;
}

// raportul pentru constructor, scurt și clar
function report(r, etapaId) {
  if (r.error) return r.error;
  const L = r.load, out = [];
  out.push(L.errors.length ? 'ERORI LA DESCHIDERE:\n- ' + L.errors.join('\n- ') : 'Se deschide fără erori.');
  if (L.blank) out.push('PROBLEMĂ: pagina e goală (niciun text vizibil).');
  if (L.overflowX) out.push('PROBLEMĂ: pagina e mai lată decât ecranul telefonului (scroll orizontal la 412px).');
  if (L.small.length) out.push('Butoane prea mici pentru deget: ' + L.small.join(', '));
  const mine = r.tests.filter(t => t.etapa === etapaId), old = r.tests.filter(t => t.etapa !== etapaId);
  const fmt = t => `- [${t.ok ? 'TRECUT' : 'PICAT'}] ${t.id} „${t.nume}”${t.ok ? '' : ': ' + t.msg}${!t.ok && t.errors.length > 0 && !/eroare JavaScript/.test(t.msg) ? ' (erori: ' + t.errors.join('; ') + ')' : ''}`;
  if (mine.length) out.push('TESTELE ETAPEI CURENTE:\n' + mine.map(fmt).join('\n'));
  const oldBad = old.filter(t => !t.ok);
  if (old.length) out.push(oldBad.length ? 'REGRESII (teste din etapele trecute care au picat acum):\n' + oldBad.map(fmt).join('\n') : `Testele etapelor trecute: toate ${old.length} trec.`);
  return out.join('\n\n');
}

module.exports = { run, report };
