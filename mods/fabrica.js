'use strict';
// Fabrica — aplicații construite singure de AI-urile gratuite, pe etape, cu teste reale.
//   arhitect  → specificație: fișiere, „contract” (id-uri, date) și etape, fiecare cu teste de acceptare
//   constructor → scrie codul etapei (fișiere întregi sau modificări SEARCH/REPLACE)
//   tester    → Chromium fără ecran: deschide aplicația și rulează testele etapei + ale etapelor trecute
//   critic    → se uită la capturi (model care vede) și cere îmbunătățiri
// Dacă o etapă nu iese după mai multe runde și modele, proiectul trece în „ajutor”: notificare + AJUTOR.md
// pentru Claude. Totul stă pe disc (/Documents/Mozaic/fabrica/<id>/), deci lucrul continuă după repornire.
const fs = require('fs');
const path = require('path');
const scrieSigur = require('./agent/scrie');
const crypto = require('crypto');
const C = require('./fabrica/cod');
const TST = require('./fabrica/tester');
const CAP = require('./fabrica/capcane');
const RET = require('./fabrica/retete');
const AG = require('./fabrica/agent');

const DIR = '/Documents/Mozaic/fabrica';
const APPDIR = '/Documents/Mozaic/aplicatii';
const ARH = ['gemini-flash', 'cerebras', 'nemotron', 'albina', 'kimi', 'openrouter', 'mistral', 'mistral-large'];
// albina (Mac-ul, fără limite) e primul constructor când e conectată; ceilalți intră la rotație sau când Mac-ul doarme
const CONS = ['albina', 'cerebras', 'gemini-flash', 'nemotron', 'kimi', 'openrouter', 'mistral', 'mistral-large'];
const CRIT = ['gemini-flash', 'gemini-lite', 'nemotron', 'kimi', 'openrouter'];
// agentul (constructor cu unelte) are nevoie de modele care știu „function calling”
const AGENT = ['gemini-flash', 'cerebras', 'kimi', 'mistral-large', 'nemotron', 'albina', 'openrouter', 'mistral'];
const PARALEL = 3;             // câte modele încearcă aceeași rundă în paralel; testele aleg varianta cea mai bună
const MAX_ROUNDS = 7;          // runde pe etapă înainte de a cere ajutor
const ACTIVE = ['arhitect', 'lucru', 'final'];

const T_API = `API-ul testelor (obiectul T; codul unui test e corpul unei funcții async):
- await T.click(x)  — x e un selector CSS sau textul vizibil al unui buton/link
- await T.dblclick(x), await T.type(x, valoare) (input/textarea/select/contenteditable; trimite input+change)
- await T.key(x, 'Enter', {ctrlKey:true})  — x poate fi null (elementul activ)
- await T.waitFor(selectorSauFunctie, ms), await T.wait(ms)
- T.$(sel) (aruncă dacă lipsește), T.$$(sel) (listă), T.exists(sel), T.visible(sel), T.text(sel?), T.value(sel), T.store() (localStorage ca obiect; valorile sunt ȘIRURI — folosește JSON.parse(T.store()[cheie]) pentru obiecte)
- T.assert(cond, mesaj), T.eq(a, b, mesaj), T.near(a, b, eps, mesaj), T.contains(sel, text, mesaj)
- o linie exactă „// --- REÎNCARCĂ ---” redeschide aplicația cu datele salvate (pentru testul de persistență)
- confirm()/prompt() se acceptă automat; nu există rețea locală; fiecare test pornește cu localStorage gol.
- CSS-ul și JS-ul sunt puse inline: <link href="css/x.css"> devine <style data-src="css/x.css">, deci sheet.href e null. Ca să găsești o foaie de stil: Array.from(document.styleSheets).find(s => s.ownerNode?.dataset?.src === 'css/x.css').`;

const DESIGN = `Calitate și design (obligatoriu):
- Aplicație pentru telefon (412px lățime), arată bine și pe tabletă/desktop. Fără scroll orizontal al paginii (tabelele mari se derulează în containerul lor).
- Temă întunecată: fundal #0b0b0f–#121218, carduri #1b1b22, text #f2f2f5, secundar #9a9aa8, O singură culoare de accent. Variabile CSS. Colțuri 12–16px.
- Font system-ui. Atingeri mari (min 44px). Stări goale prietenoase. Animații scurte (150–250ms).
- Textul interfeței în română, cu diacritice. Date în format românesc.
- Datele se țin în localStorage (se salvează automat pe server). Validează intrările, confirmă ștergerile.
- JavaScript simplu, fără framework, fără module ES (fișierele se leagă inline într-un singur HTML, în ordinea <script> din index.html). Cod curat, împărțit pe fișiere cu roluri clare.
- Biblioteci externe doar dacă sunt chiar necesare (ex. export .xlsx/.docx), de pe https://cdn.jsdelivr.net sau https://cdnjs.cloudflare.com, cu versiune exactă.`;

module.exports = ctx => {
  const bus = ctx.bus || {};
  const SETF = path.join(ctx.STATE, 'fabrica.json');
  const set = () => { try { return JSON.parse(fs.readFileSync(SETF, 'utf8')); } catch { return { autopilot: false, idei: [] }; } };
  const setSave = s => scrieSigur(SETF, JSON.stringify(s));
  const root = () => ctx.resolvePath(DIR);
  const pdir = id => path.join(root(), id);
  const pfile = id => path.join(pdir(id), 'proiect.json');
  const load = id => { try { return JSON.parse(fs.readFileSync(pfile(id), 'utf8')); } catch { return null; } };
  // utilizatorul poate pune pauză cât lucrează Fabrica: comanda lui (tUser mai nou pe disc) câștigă
  const save = p => {
    fs.mkdirSync(pdir(p.id), { recursive: true });
    const d = load(p.id);
    if (d && (d.tUser || 0) > (p.tUser || 0)) { p.stare = d.stare; p.inainte = d.inainte; p.tUser = d.tUser; p.publicat = d.publicat; }
    p.updated = Date.now(); const tmp = pfile(p.id) + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(p, null, 1)); fs.renameSync(tmp, pfile(p.id));
  };
  const all = () => { let ids = []; try { ids = fs.readdirSync(root()); } catch {} return ids.map(load).filter(Boolean).sort((a, b) => a.creat - b.creat); };
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'aplicatie';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const notify = (p, title, body, tag) => { try { ctx.notify?.(title, body, { kind: 'fabrica', url: '/#fabrica=' + p.id, tag: 'fb-' + p.id + (tag || '') }); } catch {} };

  // ---------- jurnal și progres ----------
  function log(p, m, tip = 'info') { p.jurnal = p.jurnal || []; p.jurnal.push({ t: Date.now(), m: String(m).slice(0, 600), tip }); if (p.jurnal.length > 400) p.jurnal = p.jurnal.slice(-400); console.log('fabrica[' + p.id + ']: ' + String(m).slice(0, 160)); }
  function progress(p) {
    if (p.stare === 'gata') return 100;
    if (!p.spec) return p.stare === 'arhitect' ? 2 : 0;
    const E = p.spec.etape, n = E.length || 1;
    const done = E.filter(e => e.gata || e.sarit).length;
    let v = 5 + 85 * done / n;
    if (p.stare === 'lucru' && E[p.etapa] && !E[p.etapa].gata) v += 85 / n * Math.min(0.8, (p.runda || 0) / (MAX_ROUNDS + 1));
    if (p.stare === 'final') v = 92;
    return Math.min(99, Math.round(v));
  }
  function setProgress(p) {
    p.procent = progress(p);
    p.notificat = p.notificat || [];
    for (const q of [25, 50, 75]) if (p.procent >= q && !p.notificat.includes(q)) {
      p.notificat.push(q);
      const E = p.spec?.etape || [];
      notify(p, `Fabrica: „${p.titlu}” la ${q}%`, `${E.filter(e => e.gata).length} din ${E.length} etape gata. Poți încerca deja versiunea parțială din Fabrica.`, '-p');
    }
  }

  // ---------- lecții (lectii.md, scrise de Claude când deblochează o etapă) ----------
  const LECTII = DIR + '/lectii.md';
  function lessons(text, max = 5) {
    let md = ''; try { md = fs.readFileSync(ctx.resolvePath(LECTII), 'utf8'); } catch { return ''; }
    const t = String(text || '').toLowerCase();
    const secs = md.split(/^## /m).slice(1).map(x => { const [title, ...rest] = x.split('\n'); const body = rest.join('\n');
      const kw = ((body.match(/^cuvinte\s*:\s*(.+)$/mi) || [])[1] || '*').split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
      return { title: title.trim(), kw, text: body.replace(/^cuvinte\s*:.*$/mi, '').trim() }; });
    const hit = secs.filter(x => x.kw.includes('*') || x.kw.some(k => t.includes(k))).slice(0, max);
    return hit.length ? 'LECȚII DIN PROIECTELE TRECUTE (greșeli deja făcute; nu le repeta):\n' + hit.map(x => `- ${x.title}: ${x.text}`).join('\n').slice(0, 3500) : '';
  }

  // ---------- statistici pe modele și clasament ----------
  // runde = încercări, trec = a trecut toată etapa, progres = a ieșit mai bine decât cea mai bună versiune, format = blocuri neaplicate
  const cool = {}; // model → până când îl sărim (ocupat / la limită)
  function statAdd(m, upd) { const s = set(); s.stat = s.stat || {}; const x = s.stat[m] = s.stat[m] || { runde: 0, trec: 0, progres: 0, format: 0 }; for (const k in upd) x[k] = (x[k] || 0) + upd[k]; setSave(s); }
  // prima dată: refac statisticile din jurnalele proiectelor (numele modelelor → id)
  function statSeed() {
    const s = set(); if (s.statSeed) return; const names = {}; for (const m of bus.models?.() || []) names[m.name] = m.id;
    if (!Object.keys(names).length) return;
    s.stat = s.stat || {};
    for (const p of all()) for (const j of p.jurnal || []) { const m = String(j.m).match(/^Runda \d+ \(([^)]+)\): teste/); const id = m && names[m[1]]; if (!id) continue;
      const x = s.stat[id] = s.stat[id] || { runde: 0, trec: 0, progres: 0, format: 0 }; x.runde++; if (/— toate trec/.test(j.m)) x.trec++; if (/probleme de format/.test(j.m)) x.format++; }
    s.statSeed = Date.now(); setSave(s);
  }
  // modelele disponibile acum, cele care reușesc mai des primele (cele fără istoric pornesc cu o șansă medie)
  function rank(base, prefix = '') {
    statSeed();
    const avail = new Set((bus.models?.() || []).map(m => m.id)), health = bus.modelHealth?.() || {}, st = set().stat || {}, now = Date.now();
    const sc = m => { const x = st[prefix + m] || {}; return ((x.trec || 0) * 3 + (x.progres || 0) + 1) / ((x.runde || 0) + 3); };
    return base.filter(m => avail.has(m) && !(cool[m] > now) && !health[m]?.mort).sort((a, b) => sc(b) - sc(a) || base.indexOf(a) - base.indexOf(b));
  }

  // ---------- LLM ----------
  // un singur model, o singură încercare (pentru rundele în paralel); null dacă e ocupat
  async function askOne(p, m, messages) {
    const stopped = () => { const c = load(p.id); return !c || !ACTIVE.includes(c.stare); };
    if (stopped()) throw new Error('oprit');
    const r = await bus.chat({ models: [m], messages, stopped });
    if (r.error === 'oprit') throw new Error('oprit');
    if (r.text) { p.modele = p.modele || {}; p.modele[r.model] = (p.modele[r.model] || 0) + 1; return r; }
    if (r.busy) cool[m] = Date.now() + 10 * 60000;
    return null;
  }
  // așteaptă cât e nevoie când toate modelele sunt la limită (nu contează cât durează)
  async function ask(p, models, messages, what) {
    let wait = 60000, since = 0;
    for (;;) {
      const cur = load(p.id); if (!cur || !ACTIVE.includes(cur.stare)) throw new Error('oprit');
      if (!bus.chat) throw new Error('Asistentul (modulul cu modelele) nu e încărcat');
      const r = await bus.chat({ models, messages, stopped: () => { const c = load(p.id); return !c || !ACTIVE.includes(c.stare); } });
      if (r.text) { p.modele = p.modele || {}; p.modele[r.model] = (p.modele[r.model] || 0) + 1; return r; }
      if (r.error === 'oprit') throw new Error('oprit');
      since = since || Date.now();
      log(p, `${what}: niciun model nu e liber acum (${r.error}). Aștept ${Math.round(wait / 60000)} min.`, 'astept');
      p.asteapta = Date.now() + wait; save(p);
      if (Date.now() - since > 30 * 60000 && !p.anuntatAstept) { p.anuntatAstept = true; notify(p, `Fabrica așteaptă: „${p.titlu}”`, 'Toate modelele gratuite sunt la limită. Continui singur când se eliberează.', '-w'); }
      const until = Date.now() + wait;
      while (Date.now() < until) { await sleep(5000); const c = load(p.id); if (!c || !ACTIVE.includes(c.stare)) throw new Error('oprit'); }
      wait = Math.min(wait * 2, 30 * 60000);
      Object.assign(p, pick(load(p.id))); p.asteapta = 0;
    }
  }
  // câmpurile pe care utilizatorul (sau Claude) le poate schimba pe disc în timpul lucrului
  const pick = c => c ? { stare: c.stare } : {};
  function jsonOf(text) {
    const t = String(text || '').replace(/```[a-z]*\s*/gi, '');
    const a = t.indexOf('{'), a2 = t.indexOf('[');
    const order = a2 >= 0 && (a < 0 || a2 < a) ? [['[', ']'], ['{', '}']] : [['{', '}'], ['[', ']']];
    for (const [o, c] of order) {
      const i = t.indexOf(o), j = t.lastIndexOf(c); if (i < 0 || j <= i) continue;
      const x = t.slice(i, j + 1);
      try { return JSON.parse(x); } catch {}
      try { return JSON.parse(x.replace(/,\s*([}\]])/g, '$1')); } catch {}
    }
    return null;
  }

  // ---------- arhitectul ----------
  const ARH_SYS = `Ești arhitectul Fabricii Mozaic: proiectezi aplicații web complete, de calitate profesională, pe care un alt model (constructorul) le scrie etapă cu etapă, iar un tester automat le verifică cu teste reale.
Răspunzi DOAR cu JSON valid, fără alt text.

${DESIGN}

${T_API}

Formatul răspunsului:
{
 "nume": "nume scurt de aplicație (max 24 caractere)",
 "descriere": "o propoziție",
 "culoare": "#rrggbb",
 "rezumat": "3-6 propoziții: ce face, pentru cine, ecranele principale",
 "contract": "lista elementelor-cheie ale interfeței cu id-uri/selectori EXACȚI (ex. #btn-nou, .rand, [data-cell=A1]) și forma datelor în localStorage. Constructorul e obligat să-l respecte, iar testele îl folosesc.",
 "fisiere": [{"cale": "index.html", "rol": "..."}, {"cale": "css/app.css", "rol": "..."}, {"cale": "js/....js", "rol": "..."}],
 "etape": [{"titlu": "...", "ce": "ce se construiește concret în etapa asta (3-8 propoziții)", "fisiere": ["căi atinse"],
            "teste": [{"nume": "ce verifică", "cod": "await T.click('#btn-nou'); T.eq(T.$$('.rand').length, 1, 'un rând nou');"}]}]
}
Reguli:
- Împarte munca în 4–14 etape, de la schelet la finisaj; fiecare etapă livrează ceva care merge. Prima etapă: index.html, stilul de bază, structura și navigarea. Ultima: finisaj (detalii de design, stări goale, export/import date dacă are sens).
- Pentru aplicații mari (ex. foaie de calcul, editor de documente) fii ambițios dar realist: funcțiile cu adevărat utile, bine făcute.
- FIECARE TEST E INDEPENDENT: pornește de la zero (aplicație proaspătă, localStorage gol). Un test NU vede ce a făcut testul anterior, deci își creează singur datele de care are nevoie (ex. adaugă 2 produse, apoi bifează unul și verifică totalul).
- Fiecare etapă are 1–4 teste deterministe care verifică COMPORTAMENT real (valori calculate, elemente create, date salvate), nu doar existența unui element. Folosește selectorii din contract. Măcar o etapă testează persistența cu „// --- REÎNCARCĂ ---”.
- Testele nu depind de rețea, ora exactă sau animații lungi (folosește T.waitFor dacă e nevoie).
- index.html încarcă fișierele locale cu <link rel="stylesheet" href="css/app.css"> și <script src="js/x.js"></script>.`;

  async function architect(p) {
    log(p, 'Arhitectul proiectează aplicația…', 'etapa'); p.stare = 'arhitect'; setProgress(p); save(p);
    let fb = '';
    for (let k = 0; k < 4; k++) {
      const r = await ask(p, k < 2 ? ARH : ARH.slice(1).concat(ARH[0]), [{ role: 'system', content: ARH_SYS },
        { role: 'user', content: `Ideea: ${p.idee}${p.detalii ? '\n\nDetalii de la utilizator: ' + p.detalii : ''}\n\nProiectează aplicația.${fb}` }], 'arhitect');
      const s = jsonOf(r.text);
      const err = validSpec(s);
      if (!err) {
        s.etape = s.etape.slice(0, 16).map((e, i) => ({ id: 'e' + (i + 1), titlu: String(e.titlu).slice(0, 80), ce: String(e.ce || '').slice(0, 2000), fisiere: (e.fisiere || []).map(String).slice(0, 12),
          teste: (e.teste || []).slice(0, 5).map((t, j) => ({ id: 'e' + (i + 1) + 't' + (j + 1), nume: String(t.nume || 'test').slice(0, 120), cod: String(t.cod || '') })), runde: 0 }));
        p.spec = { nume: String(s.nume).slice(0, 30), descriere: String(s.descriere || '').slice(0, 200), culoare: /^#[0-9a-f]{6}$/i.test(s.culoare) ? s.culoare : '#1ba1e2',
          rezumat: String(s.rezumat || '').slice(0, 2000), contract: String(typeof s.contract === 'string' ? s.contract : JSON.stringify(s.contract, null, 1)).slice(0, 6000),
          fisiere: (s.fisiere || []).slice(0, 30).map(f => ({ cale: String(f.cale || f.path || ''), rol: String(f.rol || '') })), arhitect: r.name, etape: s.etape };
        if (!p.titlu || p.titluAuto) p.titlu = p.spec.nume;
        p.stare = 'lucru'; p.etapa = 0; p.runda = 0;
        log(p, `Plan gata (${r.name}): ${p.spec.etape.length} etape, ${p.spec.etape.reduce((n, e) => n + e.teste.length, 0)} teste. ${p.spec.rezumat.slice(0, 200)}`, 'bun');
        setProgress(p); save(p);
        notify(p, `Fabrica a început „${p.titlu}”`, `${p.spec.etape.length} etape: ${p.spec.etape.map(e => e.titlu).slice(0, 4).join(', ')}${p.spec.etape.length > 4 ? '…' : ''}`, '-s');
        return;
      }
      fb = `\n\nÎncercarea anterioară nu a fost bună: ${err}. Răspunde doar cu JSON valid, în formatul cerut.`;
      log(p, 'Planul nu e valid (' + err + '), îl cer din nou.', 'rau');
    }
    throw new Error('arhitectul nu a reușit să facă un plan valid');
  }
  function validSpec(s) {
    if (!s || typeof s !== 'object') return 'nu e JSON';
    if (!s.nume) return 'lipsește „nume”';
    if (!Array.isArray(s.etape) || s.etape.length < 2) return 'trebuie cel puțin 2 etape';
    for (const [i, e] of s.etape.entries()) {
      if (!e.titlu) return `etapa ${i + 1} nu are titlu`;
      if (!Array.isArray(e.teste) || !e.teste.length) return `etapa ${i + 1} nu are teste`;
      for (const t of e.teste) { if (!t.cod || !/T\./.test(t.cod)) return `un test din etapa ${i + 1} nu folosește T`; try { new (Object.getPrototypeOf(async function () {}).constructor)('T', String(t.cod).replace(/^\s*\/\/\s*---.*$/gm, '')); } catch (x) { return `testul „${t.nume}” are o eroare de sintaxă: ${x.message}`; } }
    }
    return '';
  }

  // ---------- constructorul ----------
  const CONS_SYS = `Ești constructorul Fabricii Mozaic: un programator web excelent. Scrii codul unei aplicații etapă cu etapă; un tester automat rulează teste reale după fiecare răspuns.

${DESIGN}

${T_API}

FORMATUL RĂSPUNSULUI (strict, altfel nu se aplică nimic):
Pentru un fișier nou sau rescris complet:
### FILE: js/exemplu.js
\`\`\`js
...conținutul ÎNTREG al fișierului...
\`\`\`
Pentru modificări într-un fișier existent (preferat pentru fișiere mari), unul sau mai multe blocuri:
### EDIT: js/exemplu.js
<<<<<<< SEARCH
linii copiate EXACT din fișierul actual (destule cât să fie unice)
=======
liniile noi
>>>>>>> REPLACE
Pentru ștergere: ### DELETE: cale
Doar dacă un test e greșit (nu codul tău!) și știi sigur: ### TEST: <id-test> urmat de un bloc \`\`\`js cu codul corectat și o linie „MOTIV: …”.
La final, o linie: NOTĂ: ce ai făcut, pe scurt.
Nu scrie explicații lungi. Respectă contractul (id-uri, date). Nu strica ce merge deja: testele etapelor trecute rulează din nou.
Fiecare fișier cerut de index.html (<script src>, <link href>) TREBUIE să existe după răspunsul tău: dacă e al unei etape viitoare, creează-l acum ca schelet scurt (un comentariu sau un obiect gol). Fără „import”/„export”/type="module": scripturi clasice, legate prin variabile globale.`;

  function consMsg(p, files, extra, brief) {
    const E = p.spec.etape, e = E[p.etapa];
    const big = !brief && C.size(files) > 260000;
    const about = e.titlu + ' ' + e.ce + ' ' + e.teste.map(t => t.nume + ' ' + t.cod).join(' ');
    const ret = RET.pick(about, 3);
    const show = big ? Object.fromEntries(Object.entries(files).filter(([k]) => k === 'index.html' || e.fisiere.includes(k) || /app|main|core|stare|state/.test(k))) : files;
    return [
      `APLICAȚIA: ${p.spec.nume} — ${p.spec.descriere}\n${p.spec.rezumat}`,
      p.detalii ? 'Cerințe de la utilizator: ' + p.detalii : '',
      'CONTRACT (obligatoriu):\n' + p.spec.contract,
      'FIȘIERE PLANIFICATE:\n' + p.spec.fisiere.map(f => `- ${f.cale}: ${f.rol}`).join('\n'),
      'ETAPE:\n' + E.map((x, i) => `${i + 1}. ${x.titlu}${x.gata ? ' ✓' : x.sarit ? ' (sărită)' : i === p.etapa ? '  ← ACUM' : ''}`).join('\n'),
      `ETAPA CURENTĂ (${p.etapa + 1}/${E.length}): ${e.titlu}\n${e.ce}\nFișiere atinse: ${e.fisiere.join(', ') || '(alege tu)'}`,
      'TESTELE ETAPEI (trebuie să treacă):\n' + e.teste.map(t => `[${t.id}] ${t.nume}\n${t.cod}`).join('\n\n'),
      ret.length ? 'REȚETE VERIFICATE (cod care merge în testerul Fabricii; folosește-le și adaptează id-urile/cheile la contract):\n' + RET.format(ret) : '',
      lessons(about),
      brief ? (Object.keys(files).length ? 'FIȘIERELE PROIECTULUI (citește-le cu unealta citeste):\n' + C.tree(files) : 'Nu există cod încă: creează fișierele cu unealta modifica (### FILE).') :
      Object.keys(files).length ? `CODUL ACTUAL (${Object.keys(files).length} fișiere${big ? '; arăt doar fișierele relevante, restul există' : ''}):\n` + (big ? C.tree(files) + '\n\n' : '') +
        Object.entries(show).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n') : 'Nu există cod încă: creează fișierele.',
      extra || '',
    ].filter(Boolean).join('\n\n');
  }

  // aplică un răspuns al constructorului; întoarce { files, errors, note, applied, testChanges }
  function applyAnswer(p, files, text) {
    const pr = C.parse(text);
    const ap = C.apply(files, pr.ops);
    const errors = [...pr.problems, ...ap.errors];
    if (pr.empty) errors.push('Răspunsul nu conține niciun bloc „### FILE:” sau „### EDIT:”.');
    if (pr.truncated) errors.push('Răspunsul tău a fost tăiat. Trimite mai puțin odată: folosește ### EDIT în loc să rescrii fișiere mari.');
    const tc = [];
    const e = p.spec.etape[p.etapa];
    for (const t of ap.tests) {
      const tt = e.teste.find(x => x.id === t.id);
      if (!tt) { errors.push(`### TEST: ${t.id} — poți corecta doar testele etapei curente.`); continue; }
      if ((p.runda || 0) < 2) { errors.push(`### TEST: ${t.id} — repară întâi codul; testele se pot corecta abia de la runda a 3-a, cu motiv.`); continue; }
      if (tt.corectat) { errors.push(`### TEST: ${t.id} — a mai fost corectat o dată; acum trebuie reparat codul.`); continue; }
      if (!/T\./.test(t.code)) { errors.push(`### TEST: ${t.id} — testul nou trebuie să folosească T.`); continue; }
      tc.push({ tt, code: t.code, motiv: t.motiv || '(fără motiv)' });
    }
    return { files: ap.files, errors, note: pr.note, applied: ap.applied, tc };
  }

  async function testAll(p, files, upto, over) {
    const b = C.bundle(files);
    if (b.error) return { r: null, rep: 'EROARE: ' + b.error, pass: false, score: -1 };
    const tests = [];
    p.spec.etape.slice(0, upto + 1).forEach(e => { if (!e.sarit) for (const t of e.teste) tests.push({ ...t, cod: over && over[t.id] != null ? over[t.id] : t.cod, etapa: e.id }); });
    const cur = p.spec.etape[upto];
    const r = await TST.run(b.html, tests, { shotTests: cur ? [cur.teste[cur.teste.length - 1]?.id] : [] });
    if (r.error) return { r, rep: r.error, pass: false, score: -1, html: b.html };
    let rep = TST.report(r, cur?.id);
    if (b.missing.length) rep = 'PROBLEMĂ: index.html cere fișiere care nu există: ' + b.missing.join(', ') + '\n\n' + rep;
    const pass = r.loadOk && !b.missing.length && r.tests.every(t => t.ok);
    // scor pentru „cea mai bună versiune”: testele trecute contează cel mai mult
    // un fișier lipsă blochează etapa, deci cântărește mult (altfel „cea mai bună versiune” ar fi una fără fișiere)
    const score = r.passed * 10 + (r.loadOk ? 5 : 0) - r.load.errors.length - b.missing.length * 15;
    try { if (r.shots.length) fs.writeFileSync(path.join(pdir(p.id), 'captura.jpg'), Buffer.from(r.shots[r.shots.length - 1].b64, 'base64')); } catch {}
    return { r, rep, pass, score, html: b.html };
  }

  // instalează versiunea curentă ca aplicație Mozaic (apare pe start, rulează izolat)
  function install(p, html) {
    const id = p.appId || (p.appId = 'f-' + slug(p.spec?.nume || p.titlu));
    const dir = path.join(ctx.resolvePath(APPDIR), id);
    fs.mkdirSync(path.join(dir, 'istoric'), { recursive: true });
    let prev = null; try { prev = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8')); } catch {}
    if (prev) { try { fs.copyFileSync(path.join(dir, 'index.html'), path.join(dir, 'istoric', Date.now() + '.html')); const old = fs.readdirSync(path.join(dir, 'istoric')).filter(f => f.endsWith('.html')).sort(); for (const f of old.slice(0, -10)) fs.unlinkSync(path.join(dir, 'istoric', f)); } catch {} }
    scrieSigur(path.join(dir, 'index.html'), html);
    scrieSigur(path.join(dir, 'app.json'), JSON.stringify({ nume: p.spec.nume, descriere: p.spec.descriere, culoare: p.spec.culoare, creat: prev?.creat || Date.now(), updated: Date.now(), versiune: (prev?.versiune || 0) + 1, model: 'Fabrica', fabrica: p.id, ciorna: !p.publicat }));
  }
  // ciornă ↔ publicată: doar schimbă app.json (aplicația apare / dispare din lista de aplicații)
  function setPublic(p, on) {
    p.publicat = !!on;
    if (!p.appId) return;
    const f = path.join(ctx.resolvePath(APPDIR), p.appId, 'app.json');
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.ciorna = !on; j.updated = Date.now(); scrieSigur(f, JSON.stringify(j)); } catch {}
  }
  // la pornire: aplicațiile Fabricii nepublicate explicit devin ciorne
  setTimeout(() => { for (const p of all()) if (p.appId && !p.publicat) setPublic(p, false); }, 2000);

  // criticul: privește capturile și dă o notă + ce trebuie îmbunătățit
  async function critic(p, shots, scope) {
    const imgs = (shots || []).slice(-2).map(s => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + s.b64 } }));
    const r = await ask(p, CRIT, [{ role: 'system', content: 'Ești criticul exigent al Fabricii Mozaic: un designer de produs și tester. Judeci o aplicație de telefon după capturi și descriere. Răspunzi DOAR cu JSON: {"nota": 1-10, "bune": "ce e bine, scurt", "probleme": ["max 4 probleme CONCRETE și reparabile: aspect, lizibilitate, aliniere, contrast, lucruri lipsă sau confuze"]}. Nota 8+ = arată și se simte ca o aplicație profesională.' },
      { role: 'user', content: [{ type: 'text', text: `Aplicația: ${p.spec.nume} — ${p.spec.rezumat}\n\n${scope}\n\nCapturi: ${(shots || []).slice(-2).map(s => s.label).join('; ') || '(fără capturi: judecă după descriere)'}` }, ...imgs] }], 'critic');
    const j = jsonOf(r.text) || {};
    return { nota: Math.max(1, Math.min(10, Math.round(+j.nota || 6))), bune: String(j.bune || '').slice(0, 300), probleme: (Array.isArray(j.probleme) ? j.probleme : []).map(String).slice(0, 4), model: r.name };
  }

  // doctorul de teste: alt model verifică dacă testele care tot pică sunt greșite (nu codul) și le corectează
  async function testDoctor(p, files, r) {
    const e = p.spec.etape[p.etapa];
    const bad = (r?.tests || []).filter(t => !t.ok && t.etapa === e.id);
    if (!bad.length) return 0;
    const code = Object.entries(files).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n').slice(0, 200000);
    const q = await ask(p, ARH, [{ role: 'system', content: `Ești doctorul de teste al Fabricii Mozaic. Niște teste de acceptare tot pică. Decizi, imparțial, pentru fiecare: e greșit TESTUL (presupune ceva imposibil sau nespecificat, depinde de alt test, selector care nu e în contract, text exact nerezonabil) sau e greșit CODUL? Corectezi doar testele cu adevărat greșite, păstrând ce verifică ele. Nu slăbi testele ca să treacă un cod prost.\n\n${T_API}\n\n${lessons(e.titlu + ' ' + e.ce)}\n\nRăspunzi DOAR cu JSON: {"teste": [{"id": "...", "cod": "codul corectat", "motiv": "de ce era greșit"}]} (listă goală dacă testele sunt corecte și codul trebuie reparat).` },
      { role: 'user', content: `Etapa: ${e.titlu}\n${e.ce}\n\nContract:\n${p.spec.contract}\n\nTestele care pică:\n${bad.map(t => { const tt = e.teste.find(x => x.id === t.id) || {}; return `[${t.id}] ${t.nume} — PICĂ: ${t.msg}\n${tt.cod}`; }).join('\n\n')}\n\nCodul actual:\n${code}` }], 'doctor');
    const j = jsonOf(q.text) || {};
    let n = 0;
    for (const x of Array.isArray(j.teste) ? j.teste : []) {
      const tt = e.teste.find(t => t.id === x.id);
      if (!tt || !x.cod || !/T\./.test(x.cod) || (tt.doctor || 0) >= 2) continue;
      try { new (Object.getPrototypeOf(async function () {}).constructor)('T', String(x.cod).replace(/^\s*\/\/\s*---.*$/gm, '')); } catch { continue; }
      tt.vechi = tt.cod; tt.cod = String(x.cod); tt.doctor = (tt.doctor || 0) + 1; n++;
      log(p, `Doctorul de teste (${q.name}) a corectat „${tt.nume}”: ${String(x.motiv || '').slice(0, 200)}`, 'atentie');
    }
    if (!n) log(p, `Doctorul de teste (${q.name}): testele sunt corecte, codul trebuie reparat.`, 'info');
    save(p);
    return n;
  }

  // repararea formatului: același model primește erorile exacte și fișierele de acum, trimite doar blocurile lipsă
  async function repairFormat(p, r, a) {
    const bad = a.errors.filter(x => !/^### TEST/.test(x));
    const paths = [...new Set(bad.map(x => (x.match(/^([^\s:]+):/) || [])[1]).filter(f => f && a.files[f] != null))];
    const msg = `Răspunsul tău de mai jos s-a aplicat doar parțial (${a.applied} modificări au mers). Aceste blocuri NU s-au aplicat:\n- ${bad.join('\n- ')}\n\n` +
      (paths.length ? `Conținutul ACTUAL al fișierelor implicate (cu ce s-a aplicat deja):\n${paths.map(k => `--- ${k} ---\n${a.files[k]}`).join('\n\n').slice(0, 120000)}\n\n` : '') +
      `Trimite DOAR blocurile care lipsesc, corectate: în ### EDIT copiază SEARCH exact din textul de mai sus, literă cu literă, sau folosește ### FILE cu fișierul întreg dacă e mai simplu. Fără explicații.\n\nRăspunsul tău anterior:\n${String(r.text).slice(0, 40000)}`;
    const rr = await askOne(p, r.model, [{ role: 'system', content: CONS_SYS }, { role: 'user', content: msg }]).catch(e => { if (e.message === 'oprit') throw e; return null; });
    if (!rr) return a;
    const pr = C.parse(rr.text), ap = C.apply(a.files, pr.ops.filter(o => o.kind !== 'test'));
    const errs = [...pr.problems, ...ap.errors]; if (pr.empty) errs.push('reparația nu conține blocuri');
    log(p, `Format reparat (${r.name}): ${ap.applied} blocuri${errs.length ? ', ' + errs.length + ' tot greșite' : ''}.`, 'info');
    return { ...a, files: ap.files, applied: a.applied + ap.applied, errors: [...a.errors.filter(x => /^### TEST/.test(x)), ...errs] };
  }
  async function evalText(p, files, r) {
    let a = applyAnswer(p, files, r.text);
    const fmt = a.errors.some(x => !/^### TEST/.test(x));
    if (fmt) a = await repairFormat(p, r, a);
    const over = Object.fromEntries(a.tc.map(c => [c.tt.id, c.code]));
    const t = a.applied || a.tc.length ? await testAll(p, a.files, p.etapa, over) : { pass: false, score: -1, rep: '' };
    return { ...t, files: a.files, errors: a.errors, note: a.note, model: r.name, id: r.model, applied: a.applied, tc: a.tc, fmt };
  }

  // agentul: lucrează cu unelte pe o copie; rezultatul intră în concurs cu celelalte variante
  const AGENT_SYS = `Ești constructorul-agent al Fabricii Mozaic: un programator web excelent care lucrează cu unelte, pas cu pas.
Unelte: citeste (fișier, cu numere de linie), cauta (text în proiect), modifica (blocuri ### FILE / ### EDIT), ruleaza_teste, inspecteaza (rulezi JS în aplicație și vezi rezultatul), gata.
Cum lucrezi: 1) citește testele etapei și raportul; 2) citește doar fișierele de care ai nevoie; 3) când nu înțelegi de ce pică un test, folosește inspecteaza ca să vezi pagina reală; 4) modifica; 5) ruleaza_teste; repetă 3–5 până trec toate; 6) gata.
Nu poți schimba testele: dacă un test pare greșit, fă codul să respecte contractul și ce verifică testul. Nu strica testele etapelor trecute.

${DESIGN}

${T_API}

Formatul pentru unealta modifica:
### FILE: js/exemplu.js
\`\`\`js
...conținutul ÎNTREG...
\`\`\`
sau
### EDIT: js/exemplu.js
<<<<<<< SEARCH
linii copiate EXACT din fișier (citește-l întâi)
=======
liniile noi
>>>>>>> REPLACE
Fără „import”/„export”: scripturi clasice, legate prin variabile globale. Fiecare fișier cerut de index.html trebuie să existe.`;
  async function inspectApp(files, cod) {
    const b = C.bundle(files); if (b.error) return 'EROARE: ' + b.error;
    const r = await TST.run(b.html, [{ id: 'inspectie', nume: 'inspecție', cod: String(cod).replace(/^\s*\/\/\s*---.*$/gm, '') }], {});
    if (r.error) return r.error;
    const t = r.tests[0];
    return (r.load.errors.length ? 'Erori la deschidere: ' + r.load.errors.join('; ') + '\n' : '') + (t.ok ? 'Rezultat: ' + (t.val === undefined ? '(nimic; folosește return)' : t.val) : 'Eroare: ' + t.msg);
  }
  async function agentCand(p, files, extra, model, stop) {
    const name = (bus.models?.() || []).find(m => m.id === model)?.name || model;
    const res = await AG.run({ step: bus.step, model, system: AGENT_SYS, task: consMsg(p, files, extra, true), files,
      test: f => testAll(p, f, p.etapa), inspect: inspectApp,
      stopped: () => stop.v || !ACTIVE.includes(load(p.id)?.stare), log: m => log(p, `Agent (${name}): ${m}`, 'info') });
    if (res.error) { if (/ocupat|limit|indisponibil/i.test(res.error)) cool[model] = Date.now() + 10 * 60000; return null; }
    if (stop.v) return null;
    const t = await testAll(p, res.files, p.etapa);
    return { ...t, files: res.files, errors: [], note: res.nota, model: `${name} (agent, ${res.steps} pași)`, id: model, applied: 1, tc: [], agent: true };
  }

  // o rundă: mai multe modele încearcă în paralel (plus agentul, din runda a 2-a); testele aleg varianta cea mai bună
  async function round(p, files, extra, base, opt = {}) {
    const msgs = [{ role: 'system', content: CONS_SYS }, { role: 'user', content: consMsg(p, files, extra) }];
    const ranked = rank(base);
    const n = Math.min(opt.n || PARALEL, ranked.length);
    // cele mai bune n-1 + unul la întâmplare dintre ceilalți (așa aflăm dacă alt model s-a făcut mai bun)
    const picks = ranked.slice(0, Math.max(0, n - 1)); const rest = ranked.slice(picks.length);
    if (rest.length && picks.length < n) picks.push(rest[Math.floor(Math.random() * rest.length)]);
    const stop = { v: false };
    let agentP = null;
    if (opt.agent && bus.step) {
      const am = rank(AGENT, 'agent:').find(m => !picks.includes(m)) || rank(AGENT, 'agent:')[0];
      if (am) agentP = agentCand(p, files, extra, am, stop).catch(e => { if (e.message !== 'oprit') log(p, 'Agentul a căzut: ' + e.message, 'atentie'); return null; });
    }
    const cands = [];
    const answers = (await Promise.all(picks.map(m => askOne(p, m, msgs).catch(e => { if (e.message === 'oprit') { stop.v = true; throw e; } return null; })))).filter(Boolean);
    for (const r of answers) { const c = await evalText(p, files, r); cands.push(c); if (c.pass) break; }
    if (agentP) {
      if (cands.some(c => c.pass)) stop.v = true; // o variantă a trecut deja: agentul se oprește la pasul următor
      else { const c = await agentP; if (c) cands.push(c); }
    }
    // nimeni liber acum: așteptăm (ca înainte) primul model care se eliberează
    if (!cands.length) cands.push(await evalText(p, files, await ask(p, base, msgs, 'constructor')));
    for (const c of cands) statAdd((c.agent ? 'agent:' : '') + c.id, { runde: 1, trec: c.pass ? 1 : 0, progres: opt.baseline != null && c.score > opt.baseline ? 1 : 0, format: c.fmt ? 1 : 0 });
    const best = cands.reduce((a, c) => (c.pass && !a.pass) || (c.pass === a.pass && (c.score > a.score || (c.score === a.score && c.errors.length < a.errors.length))) ? c : a);
    if (cands.length > 1) log(p, `Variante: ${cands.map(c => `${c.model} ${c.r?.tests ? c.r.tests.filter(t => t.ok).length + "/" + c.r.tests.length : c.r?.error ? "blocat" : "–"}${c.pass ? ' ✓' : ''}`).join(' · ')} → aleasă ${best.model}`, 'info');
    for (const c of best.tc || []) { log(p, `Testul „${c.tt.nume}” a fost corectat de constructor. Motiv: ${c.motiv}`, 'atentie'); c.tt.vechi = c.tt.cod; c.tt.cod = c.code; c.tt.corectat = true; }
    return best;
  }

  // verificarea testelor înainte de construcție: capcanele cunoscute se repară singure, restul le judecă un model
  async function verifyTests(p) {
    const e = p.spec.etape[p.etapa];
    if (e.verificat) return; e.verificat = true;
    const flagged = [];
    for (const t of e.teste) {
      const L = CAP.lintTest(t.cod, p.spec.contract);
      const auto = L.probleme.filter(x => x.reparat);
      if (auto.length) { t.vechi = t.vechi || t.cod; t.cod = L.cod; log(p, `Test reparat automat „${t.nume}”: ${auto.map(x => x.msg).join('; ')}`, 'atentie'); }
      const rest = L.probleme.filter(x => !x.reparat);
      if (rest.length) flagged.push({ t, rest });
    }
    save(p);
    if (!flagged.length) return;
    const q = await ask(p, rank(ARH).length ? rank(ARH) : ARH, [{ role: 'system', content: `Ești verificatorul de teste al Fabricii Mozaic. Înainte să se scrie codul unei etape, verifici testele ei. O unealtă automată a găsit posibile probleme. Pentru fiecare test decizi: e chiar greșit (atunci îl corectezi, păstrând ce verifică) sau e în regulă (atunci îl lași). Nu slăbi testele.\n\n${T_API}\n\n${lessons('*')}\n\nRăspunzi DOAR cu JSON: {"teste": [{"id": "...", "cod": "codul corectat", "motiv": "..."}]} (doar testele pe care le schimbi; listă goală dacă toate sunt bune).` },
      { role: 'user', content: `Etapa: ${e.titlu}\n${e.ce}\n\nContract:\n${p.spec.contract}\n\nTestele cu posibile probleme:\n${flagged.map(({ t, rest }) => `[${t.id}] ${t.nume}\nProbleme găsite: ${rest.map(x => x.msg).join('; ')}\n${t.cod}`).join('\n\n')}` }], 'verificare teste');
    const j = jsonOf(q.text) || {};
    for (const x of Array.isArray(j.teste) ? j.teste : []) {
      const t = e.teste.find(y => y.id === x.id);
      if (!t || !x.cod || !/T\./.test(x.cod)) continue;
      try { new (Object.getPrototypeOf(async function () {}).constructor)('T', String(x.cod).replace(/^\s*\/\/\s*---.*$/gm, '')); } catch { continue; }
      t.vechi = t.vechi || t.cod; t.cod = CAP.lintTest(String(x.cod), p.spec.contract).cod;
      log(p, `Verificatorul (${q.name}) a corectat testul „${t.nume}” înainte de construcție: ${String(x.motiv || '').slice(0, 200)}`, 'atentie');
    }
    save(p);
  }

  async function buildStage(p) {
    const E = p.spec.etape, e = E[p.etapa];
    const src = path.join(pdir(p.id), 'src');
    let files = C.readSrc(src);
    let best = { files, score: -Infinity }, last = '', lastReport = null;
    log(p, `Etapa ${p.etapa + 1}/${E.length}: ${e.titlu}`, 'etapa');
    await verifyTests(p);
    // poate e deja gata (ex. după o repornire sau după ce Claude a reparat)
    if (Object.keys(files).length) {
      const t0 = await testAll(p, files, p.etapa);
      if (t0.pass) return finishStage(p, files, t0);
      best = { files, score: t0.score }; last = t0.rep;
    }
    for (p.runda = p.runda || 0; p.runda < MAX_ROUNDS; ) {
      p.runda++; e.runde = (e.runde || 0) + 1;
      setProgress(p); save(p);
      const extra = last ? `RAPORTUL TESTERULUI după runda anterioară:\n${last}\n\nRepară problemele. Nu rescrie ce merge.` : '';
      const res = await round(p, files, extra, CONS, { agent: p.runda >= 2, baseline: best.score });
      Object.assign(p, pick(load(p.id))); if (!ACTIVE.includes(p.stare)) { save(p); return; }
      const errs = res.errors.length ? 'PROBLEME CU RĂSPUNSUL TĂU (nu s-au aplicat):\n- ' + res.errors.join('\n- ') + '\n\n' : '';
      if (res.applied || res.score >= 0) files = res.files;
      lastReport = res.r;
      const passedN = res.r?.tests ? res.r.tests.filter(t => t.ok).length + '/' + res.r.tests.length : res.r?.error ? 'pagina s-a blocat' : '–';
      log(p, `Runda ${p.runda} (${res.model}): teste ${passedN}${res.pass ? ' — toate trec' : ''}${res.note ? '. ' + res.note.slice(0, 160) : ''}${res.errors.length ? ' · ' + res.errors.length + ' probleme de format' : ''}`, res.pass ? 'bun' : 'runda');
      if (res.score > best.score) best = { files, score: res.score };
      if (res.pass) { C.writeSrc(src, files); return finishStage(p, files, res); }
      // fără progres două runde la rând: revin la cea mai bună versiune
      if (res.score < best.score - 10) { files = best.files; log(p, 'Runda a stricat lucruri care mergeau; revin la cea mai bună versiune.', 'atentie'); }
      C.writeSrc(src, files);
      last = errs + (res.rep || '');
      save(p);
      // după câteva runde fără succes, poate testele sunt greșite
      // (rulează la ~3 runde după ultima dată; o rundă fără raport nu-l mai sare de tot)
      if (p.runda >= 2 && (!e.doctorLa || p.runda < e.doctorLa || p.runda - e.doctorLa >= 3) && res.r && !res.r.error && res.r.tests.some(t => !t.ok && t.etapa === e.id)) {
        e.doctorLa = p.runda;
        const fixed = await testDoctor(p, files, res.r);
        if (fixed) { const t2 = await testAll(p, files, p.etapa); if (t2.pass) { C.writeSrc(src, files); return finishStage(p, files, t2); } last = t2.rep || last; if (t2.score > best.score) best = { files, score: t2.score }; }
      }
    }
    // nu a ieșit: întâi se descurcă singură, fără Claude
    files = best.files; C.writeSrc(src, files);
    if (await selfHelp(p, files, last, lastReport)) return;
    p.stare = 'ajutor';
    p.ajutor = { etapa: p.etapa, t: Date.now(), raport: last.slice(0, 4000) };
    const failing = (lastReport?.tests || []).filter(t => !t.ok).map(t => `„${t.nume}”: ${t.msg}`).slice(0, 3).join('; ');
    log(p, `M-am blocat la etapa ${p.etapa + 1} după ${MAX_ROUNDS} runde cu ${Object.keys(p.modele || {}).length} modele. Am nevoie de un AI mai bun.`, 'ajutor');
    writeHelp(p);
    save(p);
    notify(p, `Fabrica are nevoie de ajutor: „${p.titlu}”`, `Etapa ${p.etapa + 1} („${e.titlu}”) nu iese cu modelele gratuite. ${failing.slice(0, 120)} — Deschide Fabrica: poți sări etapa, reîncerca sau cere ajutor.`, '-h');
  }

  // când o etapă nu iese: (1) arhitectul o împarte în pași mai mici, cu teste noi; (2) dacă nici așa, o sare
  // și merge mai departe (cu notificare). Pauză „ajutor” doar dacă nu se poate altfel (prima etapă, prea multe sărite).
  async function selfHelp(p, files, report, lastReport) {
    const E = p.spec.etape, e = E[p.etapa];
    if (!e.dinImpartire && !e.impartita) {
      e.impartita = true; save(p);
      try {
        const sub = await splitStage(p, files, report);
        if (sub) {
          E.splice(p.etapa, 1, ...sub);
          p.runda = 0; p.stare = 'lucru';
          log(p, `Etapa „${e.titlu}” era prea grea: am împărțit-o în ${sub.length} pași mai mici (${sub.map(x => x.titlu).join('; ')}).`, 'atentie');
          setProgress(p); save(p); return true;
        }
      } catch (x) { if (x.message === 'oprit') throw x; log(p, 'Nu am reușit să împart etapa: ' + x.message, 'atentie'); }
    }
    const sarite = E.filter(x => x.sarit).length;
    if (p.etapa > 0 && sarite < 3) {
      const ok = (lastReport?.tests || []).filter(t => t.etapa === e.id && t.ok).length;
      e.sarit = true; e.partial = true;
      log(p, `Sar peste „${e.titlu}” (${ok}/${e.teste.length} teste treceau) și merg mai departe; păstrez codul care merge.`, 'atentie');
      notify(p, `Fabrica a sărit o etapă din „${p.titlu}”`, `„${e.titlu}” nu a ieșit nici după împărțire. Merg mai departe; o poți relua ulterior cu „extinde”.`, '-k');
      p.etapa++; p.runda = 0;
      if (p.etapa >= E.length) p.stare = 'final';
      setProgress(p); save(p); return true;
    }
    return false;
  }

  async function splitStage(p, files, report) {
    const e = p.spec.etape[p.etapa];
    const ord = ARH.slice(1).concat(ARH[0]);
    const r = await ask(p, ord, [{ role: 'system', content: ARH_SYS + '\n\nACUM o etapă nu iese după mai multe runde. Împarte-o în 2–3 etape MAI MICI și mai simple, fiecare cu 1–3 teste simple, sigure și INDEPENDENTE (fiecare test își face singur datele de care are nevoie; pornește de la aplicația goală). Păstrează contractul și ce merge deja. Răspunde DOAR cu JSON {"etape": [etape în același format]}.' },
      { role: 'user', content: `Aplicația: ${p.spec.nume}\n${p.spec.rezumat}\n\nContract:\n${p.spec.contract}\n\nFișiere:\n${C.tree(files)}\n\nEtapa care nu iese: ${e.titlu}\n${e.ce}\n\nTestele ei:\n${e.teste.map(t => `[${t.id}] ${t.nume}\n${t.cod}`).join('\n\n')}\n\nUltimul raport:\n${String(report || '').slice(0, 3000)}` }], 'arhitect');
    const j = jsonOf(r.text);
    if (!j || !Array.isArray(j.etape) || j.etape.length < 2) return null;
    if (validSpec({ nume: 'x', etape: j.etape })) return null;
    return j.etape.slice(0, 3).map((x, i) => {
      const id = e.id + String.fromCharCode(97 + i);
      return { id, titlu: String(x.titlu).slice(0, 80), ce: String(x.ce || '').slice(0, 2000), fisiere: (x.fisiere || []).map(String).slice(0, 12),
        teste: x.teste.slice(0, 3).map((t, q) => ({ id: id + 't' + (q + 1), nume: String(t.nume || 'test').slice(0, 120), cod: String(t.cod) })), runde: 0, dinImpartire: true };
    });
  }

  async function finishStage(p, files, res) {
    const E = p.spec.etape, e = E[p.etapa];
    const src = path.join(pdir(p.id), 'src');
    // criticul, o singură rundă de îmbunătățiri pe etapă (dacă nota e mică)
    if (res.r && res.r.shots.length && !e.criticat) {
      try {
        const cr = await critic(p, res.r.shots, `Tocmai s-a terminat etapa ${p.etapa + 1}/${E.length}: ${e.titlu} — ${e.ce}`);
        e.criticat = true; e.nota = cr.nota;
        log(p, `Criticul (${cr.model}): nota ${cr.nota}/10. ${cr.probleme.length ? 'De reparat: ' + cr.probleme.join(' · ') : cr.bune}`, cr.nota >= 7 ? 'bun' : 'atentie');
        if (cr.nota < 8 && cr.probleme.length) {
          save(p);
          const imp = await round(p, files, `Toate testele trec. Criticul a dat nota ${cr.nota}/10 și cere:\n- ${cr.probleme.join('\n- ')}\nRepară-le fără să strici testele (rulează din nou).`, CONS);
          if (imp.pass) { files = imp.files; res = imp; log(p, `Îmbunătățiri aplicate (${imp.model}).`, 'bun'); }
          else log(p, 'Îmbunătățirile criticului au stricat teste; păstrez versiunea dinainte.', 'atentie');
        }
      } catch (x) { if (x.message === 'oprit') throw x; log(p, 'Criticul nu a putut evalua: ' + x.message, 'atentie'); }
    }
    C.writeSrc(src, files);
    if (res.html || res.r) install(p, C.bundle(files).html);
    e.gata = true; e.terminat = Date.now();
    p.etapa++; p.runda = 0;
    log(p, `Etapa „${e.titlu}” e gata (o poți încerca din Fabrica).`, 'bun');
    if (p.etapa >= E.length) p.stare = 'final';
    setProgress(p); save(p);
  }

  async function finalStage(p) {
    const src = path.join(pdir(p.id), 'src');
    let files = C.readSrc(src);
    const last = p.spec.etape.length - 1;
    log(p, 'Verificarea finală: toate testele + criticul pe toată aplicația.', 'etapa');
    let t = await testAll(p, files, last);
    let cr = null;
    if (t.r && !p.finalLustruit) {
      cr = await critic(p, t.r.shots, 'Aplicația e terminată. Judec-o în întregime, ca un utilizator exigent.');
      log(p, `Criticul final (${cr.model}): nota ${cr.nota}/10. ${cr.probleme.join(' · ')}`, cr.nota >= 8 ? 'bun' : 'atentie');
      p.finalLustruit = true;
      if (cr.nota < 8 && cr.probleme.length) {
        p.etapa = last; save(p);
        const imp = await round(p, files, `Aplicația e terminată și testele trec${t.pass ? '' : ' aproape toate'}. Criticul final a dat ${cr.nota}/10 și cere:\n- ${cr.probleme.join('\n- ')}\nFă finisajul fără să strici nimic.`, CONS);
        if (imp.r && imp.score >= t.score) { files = imp.files; t = imp; log(p, 'Finisaj aplicat.', 'bun'); } else log(p, 'Finisajul a stricat ceva; păstrez versiunea dinainte.', 'atentie');
        p.etapa = p.spec.etape.length;
      }
    }
    C.writeSrc(src, files);
    install(p, C.bundle(files).html);
    p.stare = 'gata'; p.terminat = Date.now(); p.nota = cr ? cr.nota : null;
    const passed = t.r?.tests ? `${t.r.passed}/${t.r.tests.length} teste trec` : '';
    const sar = p.spec.etape.filter(e => e.sarit).length;
    log(p, `GATA.${sar ? ` (${sar} etape sărite)` : ''} ${passed}${p.nota ? ', nota ' + p.nota + '/10' : ''}.`, 'bun');
    setProgress(p); save(p);
    notify(p, `Fabrica a terminat „${p.titlu}”`, `${passed}${p.nota ? ' · nota criticului ' + p.nota + '/10' : ''}. ${sar ? ` · ${sar} etape sărite` : ''}. Încearc-o în Fabrica și apasă „publică” dacă e bună.`, '-d');
  }

  function writeHelp(p) {
    const e = p.spec.etape[p.etapa];
    const abs = pdir(p.id);
    const md = `# Fabrica are nevoie de ajutor: ${p.titlu}

Proiect: \`${abs}\` · surse: \`${abs}/src/\` · stare: \`${abs}/proiect.json\`
Etapa ${p.etapa + 1}/${p.spec.etape.length}: **${e.titlu}** — după ${MAX_ROUNDS} runde, modele încercate: ${Object.keys(p.modele || {}).join(', ')}

## Ce trebuia făcut
${e.ce}

## Testele etapei (în proiect.json → spec.etape[${p.etapa}].teste)
${e.teste.map(t => `### ${t.id} — ${t.nume}\n\`\`\`js\n${t.cod}\n\`\`\``).join('\n\n')}

## Ultimul raport al testerului
\`\`\`
${(p.ajutor?.raport || '').slice(0, 4000)}
\`\`\`

## Contract
${p.spec.contract}

## Cum continui (pentru Claude)
1. Repară codul din \`src/\` (sau un test greșit din proiect.json) până trec testele etapei și cele de dinainte.
2. Rulezi testele cu: \`docker exec mozaic node /app/mods/fabrica/ruleaza-teste.js ${p.id}\` (pe gazdă proiectul e în /data/home${DIR}/${p.id})
3. Pune \`"stare": "lucru"\` și \`"runda": 0\` în proiect.json (sau utilizatorul apasă „continuă” în Fabrica). Fabrica verifică din nou și merge mai departe singură.
4. Scrie lecția, ca modelele gratuite să nu mai repete greșeala: o secțiune nouă în \`/data/home${LECTII}\` (\`## titlu\`, apoi \`cuvinte: a, b\` sau \`cuvinte: *\`, apoi 1–3 rânduri). Dacă a fost un test greșit tipic, adaugă și o capcană în \`/app/mods/fabrica/capcane.js\`; dacă a lipsit o bucată de cod bună, o rețetă în \`retete.js\` (verificată cu \`verifica-retete.js\`).
`;
    fs.writeFileSync(path.join(abs, 'AJUTOR.md'), md);
  }

  // ---------- extinderea unei aplicații terminate ----------
  async function extend(p) {
    log(p, 'Arhitectul planifică extinderea: ' + p.extindere, 'etapa');
    const files = C.readSrc(path.join(pdir(p.id), 'src'));
    let fb = '';
    for (let k = 0; k < 3; k++) {
      const r = await ask(p, ARH, [{ role: 'system', content: ARH_SYS + '\n\nACUM extinzi o aplicație existentă: răspunde DOAR cu JSON {"contract_nou": "contractul complet actualizat", "etape": [etapele NOI, același format]}.' },
        { role: 'user', content: `Aplicația: ${p.spec.nume}\n${p.spec.rezumat}\n\nContract actual:\n${p.spec.contract}\n\nFișiere:\n${C.tree(files)}\n\nEtape făcute: ${p.spec.etape.map(e => e.titlu).join('; ')}\n\nCe vrea utilizatorul acum: ${p.extindere}${fb}` }], 'arhitect');
      const j = jsonOf(r.text);
      const err = j && Array.isArray(j.etape) && j.etape.length ? validSpec({ nume: 'x', etape: j.etape.length > 1 ? j.etape : [...j.etape, j.etape[0]] }) : 'lipsesc etapele';
      if (!err) {
        const n0 = p.spec.etape.length;
        j.etape.slice(0, 10).forEach((e, i) => { const id = 'e' + (n0 + i + 1); p.spec.etape.push({ id, titlu: String(e.titlu).slice(0, 80), ce: String(e.ce || ''), fisiere: (e.fisiere || []).map(String), teste: e.teste.slice(0, 5).map((t, q) => ({ id: id + 't' + (q + 1), nume: String(t.nume || 'test'), cod: String(t.cod) })), runde: 0 }); });
        if (j.contract_nou) p.spec.contract = String(j.contract_nou).slice(0, 8000);
        p.etapa = n0; p.runda = 0; p.extindere = ''; p.stare = 'lucru'; p.finalLustruit = false; p.notificat = [];
        log(p, `Extindere planificată: ${j.etape.length} etape noi.`, 'bun'); setProgress(p); save(p); return;
      }
      fb = '\n\nÎncercarea anterioară: ' + err + '. Doar JSON valid.';
    }
    throw new Error('arhitectul nu a reușit să planifice extinderea');
  }

  // ---------- lucrătorul: un proiect odată ----------
  let running = null;
  async function work(id) {
    for (let guard = 0; guard < 200; guard++) {
      const p = load(id);
      if (!p) return;
      if (p.stare === 'coada') { p.stare = 'arhitect'; save(p); }
      if (!ACTIVE.includes(p.stare)) return;
      p.asteapta = 0;
      if (p.stare === 'arhitect') { if (p.extindere && p.spec) await extend(p); else await architect(p); }
      else if (p.stare === 'lucru') { if (p.etapa >= p.spec.etape.length) { p.stare = 'final'; save(p); } else if (p.spec.etape[p.etapa].sarit || p.spec.etape[p.etapa].gata) { p.etapa++; save(p); } else await buildStage(p); }
      else if (p.stare === 'final') await finalStage(p);
    }
  }
  async function tick() {
    if (running) return;
    let list; try { list = all(); } catch { return; }
    let p = list.find(x => ACTIVE.includes(x.stare)) || list.find(x => x.stare === 'coada');
    if (!p) { const s = set(); if (s.autopilot) p = fromIdea(s, null); }
    if (!p) return;
    running = p.id;
    try { await work(p.id); }
    catch (e) {
      const c = load(p.id);
      if (e.message !== 'oprit') console.error('fabrica', e);
      if (c && e.message !== 'oprit') { log(c, 'Eroare: ' + e.message, 'rau'); c.stare = 'eroare'; c.eroare = e.message; save(c); notify(c, `Fabrica: eroare la „${c.titlu}”`, e.message.slice(0, 160), '-e'); }
    } finally { running = null; }
  }
  setTimeout(() => { tick(); setInterval(tick, 15000); }, 20000);

  function create({ idee, detalii, titlu, sursa }) {
    idee = String(idee || '').trim().slice(0, 3000);
    if (idee.length < 4) throw Object.assign(new Error('Descrie aplicația.'), { code: 400 });
    let id = slug(titlu || idee.split(/[.,:;\n]/)[0]).slice(0, 24); const base = id; let k = 2;
    while (fs.existsSync(pdir(id))) id = base + '-' + k++;
    const p = { id, titlu: String(titlu || idee.split(/[.,:;\n]/)[0]).slice(0, 60), titluAuto: !titlu, idee, detalii: String(detalii || '').slice(0, 3000), creat: Date.now(), stare: 'coada', procent: 0, etapa: 0, runda: 0, jurnal: [], sursa: sursa || 'tu' };
    log(p, 'Adăugat în coadă.', 'info');
    save(p); setTimeout(tick, 500);
    return p;
  }
  function fromIdea(s, i) {
    const list = (s.idei || []).filter(x => !x.facut);
    const it = i == null ? list.sort((a, b) => b.scor - a.scor)[0] : s.idei[i];
    if (!it || it.facut) return null;
    it.facut = true; setSave(s);
    return create({ idee: it.titlu + ': ' + it.ce_face, detalii: [it.detalii, it.insight && 'Insight: ' + it.insight, it.de_ce && 'Pentru business: ' + it.de_ce, it.concurenta && 'Față de concurență: ' + it.concurenta].filter(Boolean).join('\n\n'), titlu: it.titlu, sursa: i == null ? 'pilot automat' : 'idee' });
  }

  // ---------- idei: ce merită construit ----------
  let ideiBusy = false;
  // Două trepte: (1) până la 3 modele propun idei în paralel, după direcția aleasă de utilizator;
  // (2) un „partener de investiții” exigent le cerne: aruncă banalul, păstrează și ascute cele mai bune 8.
  const IDEI_SYS = `Ești un strateg de produs de top (ex-fondator, gândești ca un investitor). Lucrezi pentru fondatorul unui business și pentru Fabrica lui, care construiește singură aplicații web (un HTML, merge pe telefon, date locale; poate folosi API-uri externe și AI dacă ideea o cere).
Sarcina: idei de aplicații pe care fondatorul le va folosi în BUSINESSUL LUI — mai bune decât ce i-ar trece singur prin cap.
Reguli dure:
- INTERZIS banalul: liste de sarcini, notițe, buget personal, obiceiuri, rețete, calendar, CRM simplu, facturi, kanban, timer, jurnal — cu excepția cazului în care unghiul e radical nou și spui exact de ce.
- Fiecare idee pornește de la un INSIGHT neevident despre business, clienți sau piață (ceva ce fondatorul probabil n-a observat).
- Fiecare idee spune concret cum aduce bani, clienți, precomenzi, date sau avantaj competitiv — nu „e util”.
- Numește ce există deja pe piață (produse reale) și de ce varianta asta e mai bună sau diferită.
- Ambițios ca viziune, dar cu un MVP pe care Fabrica îl poate construi acum (primul pas, nu tot produsul).
- Ideile să fie diferite între ele (nu 3 variații ale aceluiași lucru).
- Folosește DETALIILE SPECIFICE ale businessului (mecanismele, regulile, riscurile lui), nu sfaturi generale de marketing care s-ar potrivi oricărei firme.
- NU inventa cifre (procente de conversie, venituri, număr de utilizatori). Dacă o cifră contează, scrie-o ca ipoteză de verificat.
- Totul în română, inclusiv titlurile.
Răspunzi DOAR cu JSON: [{"titlu": "max 6 cuvinte", "ce_face": "2-3 propoziții", "insight": "observația neevidentă de la care pornește", "pentru_business": "cum ajută concret businessul (bani/clienți/date/avantaj)", "concurenta": "ce există deja și de ce asta e mai bună", "mvp": "ce construiește Fabrica acum: ecrane, funcții, date — pentru arhitect", "utilitate": 1-5, "efort": 1-5, "potrivire": 1-5, "bani": 1-5}]`;
  const CERN_SYS = `Ești partenerul de investiții care cerne ideile de aplicații pentru un fondator. Primești idei de la mai mulți strategi.
Arunci: ce e banal, generic, deja rezolvat bine de alții, vag, sau fără legătură clară cu businessul lui și cu direcția cerută. Unești duplicatele. Păstrezi cele mai bune 8 (sau mai puține, dacă nu sunt 8 bune) și le faci mai ascuțite: insight mai clar, beneficiu mai concret, MVP mai precis. Notele 1-5 le dai TU, sever (5 = excepțional, rar). Scoți cifrele inventate (procente, venituri) sau le marchezi ca ipoteze. Arunci ideile care s-ar potrivi oricărei firme, fără legătură cu specificul businessului. Totul în română.
Răspunzi DOAR cu JSON, același format: [{"titlu","ce_face","insight","pentru_business","concurenta","mvp","utilitate","efort","potrivire","bani"}], cele mai bune primele.`;
  async function genIdeas(apps, directie) {
    if (ideiBusy) return; ideiBusy = true;
    const s0 = set(); s0.ideiErr = ''; s0.ideiDirectie = directie; s0.ideiPas = 'strategii propun idei…'; setSave(s0);
    const pas = t => { const s = set(); s.ideiPas = t; setSave(s); };
    try {
      const rd = f => { try { return fs.readFileSync(ctx.resolvePath('/Documents/Mozaic/custom-phone/' + f), 'utf8'); } catch { return ''; } };
      const business = (rd('idee.md').slice(0, 3500) + '\n' + rd('harta.md').slice(0, 1200)).trim();
      const made = all().map(p => p.titlu).join(', ');
      const facute = (set().idei || []).filter(x => x.facut).map(x => x.titlu).join(', ');
      const listOf = t => { const x = jsonOf(t); if (Array.isArray(x)) return x; if (x && typeof x === 'object') return Object.values(x).find(Array.isArray) || null; return null; };
      const ctxTxt = `DIRECȚIA cerută acum de fondator (cea mai importantă): ${directie || '(liberă — alege tu direcțiile cu cel mai mare impact pentru business)'}

Businessul fondatorului:
${business || '(nedescris)'}

Aplicații care există deja în sistemul lui (nu le repeta): ${(apps || []).join(', ').slice(0, 2500)}
Construite deja de Fabrică: ${made || 'nimic'}${facute ? '\nIdei deja folosite: ' + facute : ''}`;
      const messages = [{ role: 'system', content: IDEI_SYS }, { role: 'user', content: ctxTxt + '\n\nPropune 8 idei.' }];
      const live = new Set((bus.models?.() || []).map(m => m.id));
      const pool = ARH.filter(m => !live.size || live.has(m));
      // treapta 1: câte 3 modele deodată; după primul răspuns bun mai așteptăm puțin pe ceilalți (mai multă varietate)
      const props = []; const why = [];
      for (let k = 0; k < pool.length && !props.length; k += 3) {
        await new Promise(done => {
          const batch = pool.slice(k, k + 3); let left = batch.length, grace = null;
          const end = () => { clearTimeout(grace); done(); };
          for (const m of batch) bus.chat({ models: [m], messages }).then(x => {
            const l = x.text ? listOf(x.text) : null;
            if (l && l.length) { props.push({ name: x.name, list: l }); pas(`am idei de la ${props.map(p => p.name).join(', ')}…`); if (!grace) grace = setTimeout(end, 120000); return; }
            why.push(x.text ? `${x.name}: listă invalidă` : `${m}: ${String(x.error || 'fără răspuns').slice(0, 80)}`);
            if (x.text) console.log('fabrica idei: ' + x.name + ' nu a dat o listă validă — ' + x.text.length + ' caractere, sfârșit: ' + JSON.stringify(x.text.slice(-160)));
          }, e => why.push(m + ': ' + e.message)).finally(() => { if (--left === 0) end(); });
        });
      }
      if (!props.length) throw new Error('niciun model nu a dat idei (' + (why.join('; ') || 'niciun model disponibil') + ')');
      // treapta 2: cernerea (dacă nu merge, rămân ideile brute)
      let j = props.flatMap(p => p.list.map(x => ({ ...x, _m: p.name }))), model = props.map(p => p.name).join(' + ');
      pas('partenerul de investiții cerne ideile…');
      const brute = j.map(x => ({ titlu: x.titlu, ce_face: x.ce_face, insight: x.insight, pentru_business: x.pentru_business, concurenta: x.concurenta, mvp: x.mvp || x.detalii }));
      const c = await bus.chat({ models: pool, messages: [{ role: 'system', content: CERN_SYS }, { role: 'user', content: ctxTxt + '\n\nIDEILE PROPUSE:\n' + JSON.stringify(brute).slice(0, 24000) }] });
      const cj = c.text ? listOf(c.text) : null;
      if (cj && cj.length) { j = cj; model += ' · cernut de ' + c.name; }
      else console.log('fabrica idei: cernerea nu a mers (' + (c.error || 'listă invalidă') + '), păstrez ideile brute');
      const n = v => Math.max(1, Math.min(5, Math.round(+v || 3)));
      const S = (v, m) => String(v || '').slice(0, m);
      const s = set();
      const old = (s.idei || []).filter(x => x.facut);
      s.idei = [...old, ...j.slice(0, 12).map(x => { const o = { titlu: S(x.titlu, 70), ce_face: S(x.ce_face, 500), insight: S(x.insight, 400), de_ce: S(x.pentru_business || x.de_ce, 400), concurenta: S(x.concurenta, 400), detalii: S(x.mvp || x.detalii, 1200), utilitate: n(x.utilitate), efort: n(x.efort), potrivire: n(x.potrivire), bani: n(x.bani), model, directie }; o.scor = Math.round((o.utilitate * 2 + o.potrivire * 1.5 + o.bani * 1.5) / (1 + o.efort * 0.3) * 10) / 10; return o; }).filter(x => x.titlu)];
      s.ideiT = Date.now(); s.ideiPas = ''; setSave(s);
    } catch (e) { const s = set(); s.ideiErr = e.message; s.ideiPas = ''; setSave(s); }
    finally { ideiBusy = false; }
  }

  // ---------- API ----------
  const brief = p => ({ id: p.id, titlu: p.titlu, idee: p.idee.slice(0, 200), stare: p.stare, procent: p.procent || 0, etapa: p.etapa, etape: p.spec?.etape.length || 0, runda: p.runda || 0,
    etapaTitlu: p.spec?.etape[Math.min(p.etapa, (p.spec?.etape.length || 1) - 1)]?.titlu || '', culoare: p.spec?.culoare, appId: p.appId, publicat: !!p.publicat, nota: p.nota, creat: p.creat, updated: p.updated, terminat: p.terminat, asteapta: p.asteapta || 0, ultim: (p.jurnal || []).slice(-1)[0] || null, activ: running === p.id });
  if (ctx.bus) ctx.bus.fabrica = { create: a => brief(create(a)), list: () => all().map(brief) };

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/fabrica' && !route.startsWith('/fabrica/')) return false;
      const me = ctx.who() || {};
      if (me.role !== 'admin') return ctx.json(res, 403, { error: 'Doar proprietarul folosește Fabrica.' });
      const r = route.slice(8);
      try {
        if (r === '' && req.method === 'GET') { const s = set(); return ctx.json(res, 200, { proiecte: all().map(brief).reverse(), activ: running, autopilot: !!s.autopilot, modele: (bus.models?.() || []).map(m => m.name), stat: s.stat || {} }); }
        if (r === '/proiect' && req.method === 'GET') {
          const p = load(String(url.searchParams.get('id') || '')); if (!p) return ctx.json(res, 404, { error: 'Nu există.' });
          return ctx.json(res, 200, { ...brief(p), detalii: p.detalii, idee: p.idee, spec: p.spec ? { ...p.spec, etape: p.spec.etape.map(e => ({ id: e.id, titlu: e.titlu, ce: e.ce, gata: !!e.gata, sarit: !!e.sarit, partial: !!e.partial, runde: e.runde || 0, nota: e.nota, teste: e.teste.length })) } : null,
            jurnal: (p.jurnal || []).slice(-150), modele: p.modele || {}, ajutor: p.ajutor || null, eroare: p.eroare || '', captura: fs.existsSync(path.join(pdir(p.id), 'captura.jpg')) ? DIR + '/' + p.id + '/captura.jpg' : '', dosar: DIR + '/' + p.id });
        }
        if (r === '/nou' && req.method === 'POST') { const b = await ctx.bodyJson(req); return ctx.json(res, 200, brief(create(b))); }
        if (r === '/actiune' && req.method === 'POST') {
          const b = await ctx.bodyJson(req); const p = load(String(b.id || '')); if (!p) return ctx.json(res, 404, { error: 'Nu există.' });
          const a = String(b.a || '');
          p.tUser = Date.now();
          if (a === 'pauza') { if (ACTIVE.includes(p.stare) || p.stare === 'coada') { p.inainte = p.stare; p.stare = 'pauza'; log(p, 'Pus pe pauză.'); } }
          else if (a === 'continua') { if (['pauza', 'ajutor', 'eroare'].includes(p.stare)) { const back = p.stare === 'pauza' && p.inainte; p.stare = back || (p.spec ? (p.etapa >= p.spec.etape.length ? 'final' : 'lucru') : 'coada'); if (!back) p.runda = 0; p.eroare = ''; p.ajutor = null; log(p, 'Continuă.'); } }
          else if (a === 'sari') { if (p.spec && p.spec.etape[p.etapa] && ['ajutor', 'pauza', 'eroare'].includes(p.stare)) { p.spec.etape[p.etapa].sarit = true; log(p, `Etapa „${p.spec.etape[p.etapa].titlu}” a fost sărită.`, 'atentie'); p.etapa++; p.runda = 0; p.ajutor = null; p.stare = 'lucru'; } }
          else if (a === 'publica' || a === 'retrage') { if (!p.appId) return ctx.json(res, 409, { error: 'Nu e încă nimic construit.' }); setPublic(p, a === 'publica'); log(p, a === 'publica' ? 'Publicată: apare acum în lista de aplicații.' : 'Retrasă: e din nou ciornă (doar în Fabrica).', 'bun'); }
          else if (a === 'sterge') { if (running === p.id) return ctx.json(res, 409, { error: 'Pune-l întâi pe pauză.' }); if (ctx.toTrash) await ctx.toTrash(pdir(p.id)); else fs.rmSync(pdir(p.id), { recursive: true, force: true }); return ctx.json(res, 200, { ok: true }); }
          else if (a === 'extinde') { const c = String(b.cerere || '').trim(); if (c.length < 4) return ctx.json(res, 400, { error: 'Scrie ce să adauge.' }); if (!p.spec || ACTIVE.includes(p.stare)) return ctx.json(res, 409, { error: 'Se poate extinde doar o aplicație terminată sau oprită.' }); p.extindere = c.slice(0, 2000); p.stare = 'arhitect'; log(p, 'Cerere de extindere: ' + c); }
          else return ctx.json(res, 400, { error: 'Acțiune necunoscută.' });
          setProgress(p); save(p); setTimeout(tick, 300);
          return ctx.json(res, 200, brief(p));
        }
        if (r === '/idei' && req.method === 'GET') { const s = set(); return ctx.json(res, 200, { idei: (s.idei || []).map((x, i) => ({ ...x, i })).sort((a, b) => (!!a.facut - !!b.facut) || b.scor - a.scor), t: s.ideiT || 0, busy: ideiBusy, err: s.ideiErr || '', pas: s.ideiPas || '', directie: s.ideiDirectie || '' }); }
        if (r === '/idei/genereaza' && req.method === 'POST') { const b = await ctx.bodyJson(req); genIdeas(Array.isArray(b.apps) ? b.apps.map(String).slice(0, 150) : [], String(b.directie || '').trim().slice(0, 600)); return ctx.json(res, 200, { ok: true }); }
        if (r === '/idei/fa' && req.method === 'POST') { const b = await ctx.bodyJson(req); const p = fromIdea(set(), +b.i); if (!p) return ctx.json(res, 400, { error: 'Ideea nu mai e disponibilă.' }); return ctx.json(res, 200, brief(p)); }
        if (r === '/setari' && req.method === 'POST') { const b = await ctx.bodyJson(req); const s = set(); if ('autopilot' in b) s.autopilot = !!b.autopilot; setSave(s); return ctx.json(res, 200, { autopilot: s.autopilot }); }
      } catch (e) { return ctx.json(res, e.code === 400 ? 400 : 500, { error: e.message }); }
      return ctx.json(res, 404, { error: 'Necunoscut.' });
    },
  };
};
