'use strict';
// Uneltele Asistentului: ce poate face efectiv în Mozaic (citește fișiere, agenda, starea serverului, memorie…).
// Fiecare unealtă: { name, desc, params (JSON Schema), admin?, client?, confirm?(args)→text, run(args, env)→string|obiect }
// env = { ctx, user, attach(path), confirm(text)→Promise<bool>, action(obj), apps:[{id,name}] }
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const V = require('./verifica');
const { ruleaza } = require('./ruleaza');
const WEB = require('./web');
const R = require('./rutine');
const AF = require('./afaceri');
const scrieSigur = require('./scrie');

// creează sau modifică o rutină (validată); întoarce rutina
function saveRoutine(ctx, user, a) {
  const cand = R.normCand(a.cand || a);
  const instr = String(a.instructiuni || '').trim();
  if (instr.length < 5) throw new Error('scrie ce trebuie să facă rutina');
  let out;
  R.update(ctx, user, l => {
    if (!a.id && l.length >= 30 && !l.some(x => x.nume === str(a.nume || 'rutină', 50) && JSON.stringify(x.cand) === JSON.stringify(cand))) throw new Error('ai deja 30 de rutine');
    let r = a.id ? l.find(x => x.id === a.id) : null;
    if (a.id && !r) throw new Error('nu există rutina ' + a.id);
    // aceeași rutină (nume + moment) pentru același utilizator: o actualizăm, nu o dublăm
    if (!r) r = l.find(x => x.nume === str(a.nume || 'rutină', 50) && JSON.stringify(x.cand) === JSON.stringify(cand)) || null;
    if (!r) { r = { id: crypto.randomBytes(4).toString('hex'), creat: Date.now(), stare: {} }; l.push(r); }
    const same = JSON.stringify(r.cand) === JSON.stringify(cand);
    Object.assign(r, { nume: str(a.nume || r.nume || 'rutină', 50), cand, instructiuni: instr.slice(0, 4000), notifica: a.notifica === 'important' ? 'important' : 'mereu', activ: a.activ !== false, ...(a.gratuit !== undefined ? { gratuit: !!a.gratuit } : {}) });
    if (!same) r.stare = {};
    out = r; return l;
  });
  return out;
}

const LUNI = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const gb = b => (b / 1073741824).toFixed(1).replace('.', ',') + ' GB';
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowRo = () => new Date(new Date().toLocaleString('en-US', { timeZone: process.env.TZ || 'Europe/Bucharest' }));
const str = (v, n = 400) => String(v == null ? '' : v).slice(0, n);

function readJson(f, def) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } }
function gazda(ctx) {
  const g = readJson(path.join(ctx.STATE, 'gazda.json'), null);
  return g && Date.now() - g.t < 30000 ? g : null;
}

// ---------- memorie (per utilizator) ----------
const memFile = (ctx, user) => path.join(ctx.STATE, 'asistent-memorie-' + String(user || 'eu').replace(/[^\w-]/g, '_') + '.json');
const memLoad = (ctx, user) => readJson(memFile(ctx, user), []);
const memSave = (ctx, user, list) => scrieSigur(memFile(ctx, user), JSON.stringify(list.slice(-60)), { mode: 0o600 });

// expresii matematice sigure: doar cifre, operatori, paranteze și câteva funcții
function calc(expr) {
  const e = String(expr).toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**').replace(/(\d+(?:\.\d+)?)\s*%\s*(?:din|of)\s*/g, '($1/100)*').replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)').replace(/\b(plus)\b/g, '+').replace(/\b(minus)\b/g, '-').replace(/\bori\b/g, '*');
  if (e.length > 200 || /[^\d\s.+\-*/(),]/.test(e.replace(/\b(sqrt|abs|round|floor|ceil|log|ln|sin|cos|tan|pi|e|min|max|pow)\b/g, ''))) throw new Error('expresie nepermisă');
  const M = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, log: Math.log10, ln: Math.log, sin: Math.sin, cos: Math.cos, tan: Math.tan, pi: Math.PI, e: Math.E, min: Math.min, max: Math.max, pow: Math.pow };
  // eslint-disable-next-line no-new-func
  const v = Function(...Object.keys(M), '"use strict";return (' + e + ')')(...Object.values(M));
  if (typeof v !== 'number' || !isFinite(v)) throw new Error('rezultat invalid');
  return +v.toPrecision(12);
}

// căutare după nume în dosarul utilizatorului (fără dosare ascunse), limitată
async function findFiles(root, q, limit = 25) {
  const out = [], words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const queue = [root]; let seen = 0;
  while (queue.length && out.length < limit && seen < 20000) {
    const dir = queue.shift();
    let items; try { items = await fsp.readdir(dir, { withFileTypes: true }); } catch { continue; }
    for (const it of items) {
      if (it.name.startsWith('.') || it.name === 'node_modules') continue;
      seen++;
      const full = path.join(dir, it.name);
      if (words.every(w => it.name.toLowerCase().includes(w))) out.push({ full, dir: it.isDirectory() });
      if (it.isDirectory()) queue.push(full);
      if (out.length >= limit) break;
    }
  }
  return out;
}

// ---------- aplicații create de asistent: /Documents/Mozaic/aplicatii/<id>/{index.html, app.json, date.json, istoric/} ----------
const APPDIR = '/Documents/Mozaic/aplicatii';
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'aplicatie';
const COLORS = ['#a4c400', '#60a917', '#008a00', '#00aba9', '#1ba1e2', '#0050ef', '#6a00ff', '#aa00ff', '#f472d0', '#d80073', '#a20025', '#e51400', '#fa6800', '#f0a30a', '#e3c800', '#825a2c', '#6d8764', '#647687', '#76608a', '#87794e'];
async function appList(ctx) {
  const root = ctx.resolvePath(APPDIR); let items = [];
  try { items = await fsp.readdir(root, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const i of items) if (i.isDirectory()) { const j = readJson(path.join(root, i.name, 'app.json'), null); if (j) out.push({ ...j, id: i.name }); }
  return out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
}

// salvează o versiune nouă a unei aplicații (cu copie de rezervă în istoric)
async function writeApp(env, id, html, a = {}) {
  const root = env.ctx.resolvePath(APPDIR);
  const dir = path.join(root, id);
  await fsp.mkdir(path.join(dir, 'istoric'), { recursive: true });
  const prev = readJson(path.join(dir, 'app.json'), null);
  if (prev) {
    try { await fsp.copyFile(path.join(dir, 'index.html'), path.join(dir, 'istoric', Date.now() + '.html')); } catch {}
    try { const old = (await fsp.readdir(path.join(dir, 'istoric'))).filter(f => f.endsWith('.html')).sort(); for (const f of old.slice(0, -10)) await fsp.unlink(path.join(dir, 'istoric', f)); } catch {}
  }
  const color = /^#[0-9a-f]{6}$/i.test(a.culoare || '') ? a.culoare : (prev?.culoare || COLORS[Math.floor(Math.random() * COLORS.length)]);
  const meta = { nume: str(a.nume || prev?.nume || id, 40), descriere: str(a.descriere || prev?.descriere || '', 200), culoare: color,
    creat: prev?.creat || Date.now(), updated: Date.now(), versiune: (prev?.versiune || 0) + 1, model: env.model ? env.model() : '' };
  await fsp.writeFile(path.join(dir, 'index.html'), html);
  await fsp.writeFile(path.join(dir, 'app.json'), JSON.stringify(meta));
  env.action({ type: 'app', id, nume: meta.nume, nou: !prev });
  return { prev, meta };
}
// înlocuiri exacte; fiecare text căutat trebuie să apară o singură dată
function applyEdits(src, mods) {
  if (!Array.isArray(mods) || !mods.length) throw new Error('nu ai trimis nicio modificare.');
  let out = src;
  mods.forEach((m, i) => {
    const cauta = String(m.cauta ?? ''), nou = String(m.inlocuieste ?? '');
    if (!cauta) throw new Error(`modificarea ${i + 1}: „cauta” e gol.`);
    const n = out.split(cauta).length - 1;
    if (n === 0) throw new Error(`modificarea ${i + 1}: textul căutat nu există (verifică spațiile și liniile exact ca în cod; citește din nou codul). Început: ${JSON.stringify(cauta.slice(0, 80))}`);
    if (n > 1) throw new Error(`modificarea ${i + 1}: textul căutat apare de ${n} ori — include mai mult context ca să fie unic.`);
    out = out.replace(cauta, () => nou);
  });
  return out;
}

// ---------- skill-uri: pachete de instrucțiuni încărcate la nevoie ----------
// predefinite: mods/agent/skilluri/*.md · ale utilizatorului: /Documents/Mozaic/asistent/skilluri/*.md (au prioritate)
const BUILTIN = path.join(__dirname, 'skilluri');
const SKILLDIR = '/Documents/Mozaic/asistent/skilluri';
function parseSkill(raw, id) {
  const m = String(raw).match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  const meta = {}; let body = raw;
  if (m) { body = m[2]; for (const l of m[1].split('\n')) { const k = l.match(/^(\w+)\s*:\s*(.*)$/); if (k) meta[k[1]] = k[2].trim(); } }
  return { id, nume: meta.nume || id, descriere: meta.descriere || '', activ: meta.activ !== 'nu', body: body.trim() };
}
const offFile = (ctx, user) => path.join(ctx.STATE, 'asistent-skill-off-' + String(user || 'eu').replace(/[^\w-]/g, '_') + '.json');
function skillsOff(ctx, user) { return readJson(offFile(ctx, user), []); }
function setSkillOff(ctx, user, id, off) { const l = new Set(skillsOff(ctx, user)); off ? l.add(id) : l.delete(id); fs.writeFileSync(offFile(ctx, user), JSON.stringify([...l])); }
function listSkills(ctx, user, all) {
  const map = new Map();
  try { for (const f of fs.readdirSync(BUILTIN)) if (f.endsWith('.md')) { const id = f.slice(0, -3); map.set(id, { ...parseSkill(fs.readFileSync(path.join(BUILTIN, f), 'utf8'), id), builtin: true }); } } catch {}
  try { const d = ctx.resolvePath(SKILLDIR); for (const f of fs.readdirSync(d)) if (f.endsWith('.md')) { const id = f.slice(0, -3); map.set(id, { ...parseSkill(fs.readFileSync(path.join(d, f), 'utf8'), id), builtin: false, peste: map.has(id) }); } } catch {}
  const off = new Set(skillsOff(ctx, user));
  const l = [...map.values()].map(x => ({ ...x, activ: x.activ && !off.has(x.id) }));
  return all ? l : l.filter(x => x.activ);
}
function getSkill(ctx, user, id) { return listSkills(ctx, user, true).find(x => x.id === slug(id)) || null; }
function saveSkill(ctx, a) {
  const id = slug(a.id || a.nume);
  const f = ctx.resolvePath(SKILLDIR + '/' + id + '.md');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const one = s => String(s || '').replace(/\s+/g, ' ').trim();
  fs.writeFileSync(f, `---\nnume: ${one(a.nume || id).slice(0, 60)}\ndescriere: ${one(a.descriere).slice(0, 300)}\n---\n${String(a.instructiuni || '').trim()}\n`);
  return id;
}

const TOOLS = [
  {
    name: 'foloseste_skill',
    desc: 'Încarcă instrucțiunile complete ale unui skill din lista SKILL-URI. Folosește-l înainte să lucrezi la ceva ce se potrivește cu descrierea skill-ului.',
    params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    label: a => 'deschid skill-ul ' + str(a.id, 30),
    run(a, env) { const k = getSkill(env.ctx, env.user, a.id); return k ? `# Skill: ${k.nume}\n\n${k.body}` : 'Nu există skill-ul „' + a.id + '”.'; },
  },
  {
    name: 'creeaza_skill',
    desc: 'Creează sau modifică un skill al utilizatorului: un set de instrucțiuni pe care le vei urma de acum înainte pentru un anumit tip de cerere (ex. un stil de răspuns, o rutină, o procedură). Folosește-l când utilizatorul îți cere să înveți să faci ceva într-un anumit fel.',
    params: { type: 'object', properties: {
      id: { type: 'string', description: 'id scurt, ex. "reteta" (același id = modificare)' },
      nume: { type: 'string' },
      descriere: { type: 'string', description: 'când trebuie folosit, într-o propoziție' },
      instructiuni: { type: 'string', description: 'instrucțiunile complete, în Markdown' },
    }, required: ['nume', 'descriere', 'instructiuni'] },
    label: a => 'scriu skill-ul „' + str(a.nume, 40) + '”',
    run(a, env) {
      if (String(a.instructiuni || '').length < 20) return 'Eroare: instrucțiunile sunt prea scurte.';
      const id = saveSkill(env.ctx, a);
      env.action({ type: 'skill', id });
      return `Skill salvat: „${a.nume}” (id ${id}). Utilizatorul îl poate porni și cu /${id}.`;
    },
  },
  {
    name: 'creeaza_aplicatie',
    desc: 'Creează sau actualizează o aplicație Mozaic (apare ca placă pe ecranul de start). Scrie un singur fișier HTML complet, cu CSS și JavaScript incluse. ' +
      'Reguli: design pentru telefon (atingeri mari, min 44px, text lizibil), temă întunecată implicit cu culoarea de accent a aplicației, fără scroll orizontal, funcționează offline. ' +
      'localStorage merge și se salvează automat pe server. Poți încărca biblioteci de pe un CDN (https). Nu are acces la fișierele sau contul utilizatorului. ' +
      'Pentru modificări mici la o aplicație existentă folosește editeaza_aplicatie (mai rapid); rescrie totul aici doar când schimbi mult.',
    params: { type: 'object', properties: {
      id: { type: 'string', description: 'id-ul aplicației existente, doar când o modifici' },
      nume: { type: 'string', description: 'nume scurt, afișat pe placă' },
      descriere: { type: 'string', description: 'o propoziție: ce face' },
      culoare: { type: 'string', description: 'culoarea plăcii, hex (ex. #1ba1e2)' },
      html: { type: 'string', description: 'documentul HTML complet' },
    }, required: ['nume', 'html'] },
    label: a => (a.id ? 'modific aplicația „' : 'creez aplicația „') + str(a.nume || a.id, 40) + '”',
    async run(a, env) {
      let html = String(a.html || '');
      if (html.length < 40) return 'Eroare: HTML-ul lipsește sau e prea scurt.';
      if (html.length > 600000) return 'Eroare: aplicația e prea mare (max 600 KB).';
      if (!/<html|<body|<script|<div/i.test(html)) return 'Eroare: nu pare a fi HTML.';
      const root = env.ctx.resolvePath(APPDIR);
      let id = a.id ? slug(a.id) : slug(a.nume);
      if (!a.id) { let n = id, k = 2; while (fs.existsSync(path.join(root, n))) n = id + '-' + k++; id = n; }
      const { prev, meta } = await writeApp(env, id, html, a);
      return (prev ? 'Am actualizat' : 'Am creat') + ` aplicația „${meta.nume}” (id ${id}, versiunea ${meta.versiune}). E deschisă acum pe ecranul utilizatorului și are placă pe start.` + (V.available() ? ' Acum verific-o cu verifica_aplicatie.' : '');
    },
  },
  {
    name: 'fabrica',
    desc: 'Trimite o aplicație MARE sau complexă la Fabrică (ex. foaie de calcul ca Excel, editor de documente ca Word, aplicație cu multe ecrane): arhitectul o împarte în etape cu teste reale, iar AI-urile o construiesc singure în fundal, ore întregi dacă e nevoie, cu procent și notificări. ' +
      'Folosește-o pentru aplicații serioase; pentru unelte mici și rapide folosește creeaza_aplicatie. Cu „lista: true” arată ce lucrează Fabrica acum.',
    params: { type: 'object', properties: {
      idee: { type: 'string', description: 'ce aplicație să construiască, clar' },
      detalii: { type: 'string', description: 'funcții dorite, cerințe, stil (opțional)' },
      lista: { type: 'boolean', description: 'doar arată proiectele Fabricii și progresul' },
    } },
    admin: true,
    label: a => a.lista ? 'mă uit la Fabrică' : 'trimit la Fabrică: „' + str(a.idee, 40) + '”',
    async run(a, env) {
      const F = env.ctx.bus && env.ctx.bus.fabrica;
      if (!F) return 'Eroare: Fabrica nu e pornită pe server.';
      if (a.lista || !a.idee) {
        const l = F.list();
        return l.length ? l.slice(-12).map(p => `- ${p.titlu}: ${p.stare}, ${p.procent}%${p.etape ? `, etapa ${Math.min(p.etapa + 1, p.etape)}/${p.etape} „${p.etapaTitlu}”` : ''}${p.nota ? ', nota ' + p.nota + '/10' : ''}`).join('\n') : 'Fabrica nu are proiecte încă.';
      }
      const p = F.create({ idee: a.idee, detalii: a.detalii || '' });
      env.action({ type: 'open', id: 'fabrica' });
      return `Am trimis „${p.titlu}” la Fabrică (id ${p.id}). Arhitectul face planul, apoi o construiește etapă cu etapă, cu teste. Utilizatorul primește notificări la 25/50/75%, când e gata sau dacă are nevoie de un AI mai bun; progresul se vede în aplicația Fabrica.`;
    },
  },
  {
    name: 'citeste_aplicatie',
    desc: 'Citește codul HTML al unei aplicații create anterior (ca s-o poți modifica).',
    params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    label: a => 'citesc codul aplicației ' + str(a.id, 30),
    async run(a, env) {
      const f = env.ctx.resolvePath(APPDIR + '/' + slug(a.id) + '/index.html');
      const t = await fsp.readFile(f, 'utf8');
      return env.local && t.length > 6000 ? t.slice(0, 6000) + '\n… (tăiat)' : t;
    },
  },
  {
    name: 'editeaza_aplicatie',
    desc: 'Modifică punctual codul unei aplicații existente: înlocuiește bucăți exacte de text. Fiecare „cauta” trebuie copiat exact din codul actual (citeste_aplicatie) și să apară o singură dată. Mult mai rapid decât rescrierea întregii aplicații.',
    params: { type: 'object', properties: {
      id: { type: 'string' },
      modificari: { type: 'array', items: { type: 'object', properties: { cauta: { type: 'string' }, inlocuieste: { type: 'string' } }, required: ['cauta', 'inlocuieste'] } },
      descriere: { type: 'string', description: 'opțional: descrierea nouă a aplicației' },
    }, required: ['id', 'modificari'] },
    label: a => 'modific aplicația ' + str(a.id, 30) + ' (' + (Array.isArray(a.modificari) ? a.modificari.length : 0) + ' schimbări)',
    async run(a, env) {
      const id = slug(a.id);
      const f = env.ctx.resolvePath(APPDIR + '/' + id + '/index.html');
      const src = await fsp.readFile(f, 'utf8');
      const html = applyEdits(src, a.modificari);
      if (html === src) return 'Nicio schimbare (textul nou e identic).';
      const { meta } = await writeApp(env, id, html, { descriere: a.descriere });
      return `Am modificat „${meta.nume}” (versiunea ${meta.versiune}, ${a.modificari.length} schimbări). Verific-o cu verifica_aplicatie.`;
    },
  },
  {
    name: 'verifica_aplicatie',
    desc: 'Testează o aplicație creată: o deschide într-un browser ca pe un telefon, raportează erorile JavaScript, apasă câteva butoane, verifică dacă e goală sau iese din ecran și face o captură de ecran. Folosește-o DUPĂ fiecare creare sau modificare; dacă găsește probleme, repară și verifică din nou.',
    params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    label: a => 'testez aplicația ' + str(a.id, 30),
    async run(a, env) {
      const id = slug(a.id);
      const dir = env.ctx.resolvePath(APPDIR + '/' + id);
      const html = await fsp.readFile(path.join(dir, 'index.html'), 'utf8');
      const data = readJson(path.join(dir, 'date.json'), {});
      const shotFile = path.join(dir, 'captura.jpg');
      const r = await V.verifica(html, data, { shotFile });
      if (r.image) env.send({ t: 'image', path: APPDIR + '/' + id + '/captura.jpg', v: Date.now() });
      return { text: r.text, image: r.image, mime: 'image/jpeg' };
    },
  },
  {
    name: 'ruleaza_cod',
    desc: 'Rulează cod JavaScript izolat (fără internet, fără acces la fișiere) pentru calcule, statistici, prelucrare de date sau text, conversii, verificat logică. ' +
      'Afișează rezultatele cu console.log(...) (sau ultima expresie e întoarsă). Fișierele cerute în „fisiere” sunt disponibile ca text în FISIERE["nume"]. ' +
      'Ca să creezi un fișier: salveaza("nume.csv", continut) — se pune în Documents/Mozaic/rezultate. Cod sincron, max 8 s.',
    params: { type: 'object', properties: {
      cod: { type: 'string' },
      fisiere: { type: 'array', items: { type: 'string' }, description: 'căi de fișiere text de citit (max 3), ex. /Documents/vanzari.csv' },
    }, required: ['cod'] },
    label: a => 'rulez cod' + (Array.isArray(a.fisiere) && a.fisiere.length ? ' pe ' + a.fisiere.map(x => path.basename(String(x))).join(', ') : ''),
    async run(a, env) {
      const files = {};
      for (const p of (Array.isArray(a.fisiere) ? a.fisiere : []).slice(0, 3)) {
        const f = env.ctx.resolvePath(String(p));
        const st = await fsp.stat(f);
        if (st.size > 3e6) return 'Eroare: ' + path.basename(f) + ' e prea mare (max 3 MB).';
        files[path.basename(f)] = await fsp.readFile(f, 'utf8');
      }
      const r = await ruleaza(String(a.cod || ''), files);
      const out = [r.out.join('\n') || '(nicio ieșire — folosește console.log)'];
      const names = Object.keys(r.files || {});
      if (names.length) {
        const dir = env.ctx.resolvePath('/Documents/Mozaic/rezultate');
        await fsp.mkdir(dir, { recursive: true });
        const saved = [];
        for (const n of names) {
          let name = n.replace(/^\.+/, '') || 'rezultat.txt', k = 2;
          const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
          while (fs.existsSync(path.join(dir, name))) name = base + '-' + k++ + ext;
          await fsp.writeFile(path.join(dir, name), r.files[n]);
          saved.push('/Documents/Mozaic/rezultate/' + name);
        }
        out.push('Fișiere create: ' + saved.join(', '));
      }
      return out.join('\n\n');
    },
  },
  {
    name: 'cauta_web', parallel: true,
    desc: 'Caută pe internet informații actuale: știri, prețuri, vreme, program, sport, documentație, orice nu știi sigur sau s-a putut schimba. Întoarce rezultate cu surse. Apoi poți citi paginile relevante cu citeste_pagina. Citează sursele în răspuns.',
    params: { type: 'object', properties: { q: { type: 'string', description: 'ce cauți, ca într-un motor de căutare' } }, required: ['q'] },
    label: a => 'caut pe internet: ' + str(a.q, 50),
    async run(a, env) { return WEB.cauta(a.q, readJson(path.join(env.ctx.STATE, 'chei.json'), {})); },
  },
  {
    name: 'subagent', parallel: true,
    desc: 'Dă o sarcină separată și bine delimitată unui subagent rapid care lucrează singur (caută pe internet, citește pagini, caută și citește fișiere, calculează, rulează cod) și îți întoarce doar concluzia. Folosește-l ca să cercetezi mai multe lucruri deodată (pune mai multe apeluri subagent în același pas: rulează în paralel), să rezumi pagini sau fișiere lungi, să compari variante. Subagentul NU vede conversația: scrie sarcina complet, cu tot ce trebuie să știe și ce formă să aibă răspunsul.',
    params: { type: 'object', properties: { sarcina: { type: 'string', description: 'ce are de aflat/făcut, complet' }, context: { type: 'string', description: 'informații utile din conversație (opțional)' } }, required: ['sarcina'] },
    label: a => 'subagent: ' + str(a.sarcina, 60),
    async run(a, env) { return env.subagent ? env.subagent(String(a.sarcina || ''), String(a.context || '')) : 'Eroare: subagenții nu sunt disponibili aici.'; },
  },
  {
    name: 'background_task',
    desc: 'Pornește o lucrare care continuă singură în fundal, făcută de un model puternic cu toate uneltele, într-o conversație separată: creează sau modifică aplicații pe telefon, scrie cod, organizează fișiere, creează rutine, cercetări amănunțite, rapoarte. Utilizatorul primește notificare când e gata. Lucrarea NU vede conversația: scrie instrucțiuni complete.',
    params: { type: 'object', properties: { titlu: { type: 'string', description: 'scurt, 2–5 cuvinte' }, instructiuni: { type: 'string' } }, required: ['titlu', 'instructiuni'] },
    label: a => 'pornesc în fundal: ' + str(a.titlu, 40),
    async run(a, env) { if (!env.background) return 'Eroare: nu pot porni lucrări în fundal de aici.'; const i = String(a.instructiuni || '').trim(); if (i.length < 10) return 'Eroare: instrucțiunile sunt prea scurte.'; return env.background(str(a.titlu || 'lucrare', 50), i.slice(0, 8000)); },
  },
  {
    name: 'filme',
    desc: 'Filme și seriale: recomandă titluri reale (verificate) după ce are chef utilizatorul; caută un titlu pe FileList (cauta_torent: variante 4K/1080p/720p, sezoane, mărime, seederi) și îl descarcă pe server (descarca_id); pune/arată lista „vreau să văd”. Recomandările apar și în aplicația Torente → „ce văd?”. Folosește-o pentru orice „la ce să mă uit”, „vreau un film…”, „pune pe listă filmul X”.',
    params: { type: 'object', properties: { cerere: { type: 'string', description: 'ce vrea să vadă, în cuvintele lui (pentru recomandări)' }, adauga: { type: 'string', description: 'titlul de pus pe lista „vreau să văd”' }, lista: { type: 'boolean', description: 'arată lista „vreau să văd”' },
      cauta_torent: { type: 'string', description: 'titlul ORIGINAL (de obicei engleză) de căutat pe FileList: întoarce torentele cu calitate, mărime, seederi și id' }, an: { type: 'number' }, serial: { type: 'boolean' }, sezon: { type: 'number' },
      descarca_id: { type: 'number', description: 'id-ul torentului FileList de descărcat (doar după ce utilizatorul a ales)' } } },
    confirmIf: a => a.descarca_id ? 'Descarc torentul FileList #' + (+a.descarca_id) + '?' : null,
    label: a => a.descarca_id ? 'pornesc descărcarea' : a.cauta_torent ? 'caut pe FileList: ' + str(a.cauta_torent, 40) + (a.sezon ? ' S' + a.sezon : '') : a.adauga ? 'pun pe listă: ' + str(a.adauga, 40) : a.lista ? 'citesc lista de filme' : 'caut filme: ' + str(a.cerere, 40),
    async run(a, env) {
      const T = env.ctx.bus && env.ctx.bus.torente;
      if (!T) return 'Eroare: modulul Torente nu e pornit.';
      const GB = b => (b / 1073741824).toFixed(b > 10737418240 ? 0 : 1) + ' GB';
      if (a.descarca_id) { const r = await T.flDescarca(a.descarca_id); return r.again ? 'Îl avea deja; l-am repornit.' : 'Pornit. Se descarcă pe server; îl vede în Torente → descărcări, apoi în bibliotecă.'; }
      if (a.cauta_torent) {
        if (!T.flCont()) return 'Contul FileList nu e conectat. Spune-i să-l conecteze în Torente → adaugă → „contul FileList” (utilizator + passkey). Până atunci: ' + T.FL(a.cauta_torent, a.an, a.serial ? 'series' : 'movie');
        const r = await T.flCauta({ q: String(a.cauta_torent), an: +a.an || 0, tip: a.serial ? 'series' : 'movie', sezon: +a.sezon || 0 });
        const L = r.results.filter(t => !t.off).slice(0, 8);
        if (!L.length) return 'Nimic pe FileList pentru „' + r.query + '”.';
        return 'FileList „' + r.query + '”:\n' + L.map(t => `• id ${t.id}: ${[t.res, t.src, t.hdr, t.pack ? (t.seasonTo > t.season ? 'S' + t.season + '–S' + t.seasonTo : 'sezonul ' + t.season + ' întreg') : t.episode ? 'S' + t.season + 'E' + t.episode : '', t.ro ? 'subtitrare RO' : '', t.freeleech ? 'freeleech' : ''].filter(Boolean).join(', ')} — ${GB(t.size)}, ${t.seeders} seederi`).join('\n') +
          '\n(Spune-i pe scurt 2–4 variante, numerotate, cu calitatea și mărimea; NU citi id-urile. Descarcă cu descarca_id doar după ce alege. Lista completă: Torente → caută pe FileList.)';
      }
      const fmt = o => `• ${o.titleRo && o.titleRo !== o.title ? o.titleRo + ' (' + o.title + ')' : o.title}${o.year ? ' ' + o.year : ''}, ${o.type === 'series' ? 'serial' : 'film'}${o.have ? ' — îl are deja în bibliotecă' : ''}${o.why ? ': ' + o.why : ''}\n  FileList: ${o.fl}`;
      if (a.adauga) {
        const m = await T.lookup(String(a.adauga).slice(0, 120), 0, '');
        if (!m) return 'Nu am găsit titlul „' + str(a.adauga, 60) + '” (verifică numele).';
        const w = T.wishAdd(m, '');
        return 'Pus pe lista „vreau să văd”: ' + fmt({ ...w, fl: T.FL(w.title, w.year, w.type) });
      }
      if (a.lista || !a.cerere) { const L = T.wishList(); return L.length ? 'Lista „vreau să văd”:\n' + L.map(fmt).join('\n') : 'Lista „vreau să văd” e goală.'; }
      const r = await T.recomanda(String(a.cerere).slice(0, 200));
      if (!r.options.length) return 'Nu am găsit titluri verificate pentru asta.';
      return (r.text ? r.text + '\n' : '') + r.options.map(fmt).join('\n') + '\n(Le vede și în Torente → „ce văd?”, de unde le poate pune pe listă. Dă-i 2–4 variante pe scurt; linkurile FileList doar dacă vrea să descarce.)';
    },
  },
  {
    name: 'citeste_pagina', parallel: true,
    desc: 'Citește textul unei pagini web publice (articol, documentație, rețetă, pagină de produs). Dă adresa completă https://…',
    params: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    label: a => { try { return 'citesc ' + new URL(a.url).hostname.replace(/^www\./, ''); } catch { return 'citesc o pagină'; } },
    async run(a, env) { return WEB.citeste(String(a.url || ''), env.local || env.lean ? 3000 : 20000); },
  },
  {
    name: 'actiune',
    desc: 'Face o acțiune într-o aplicație de pe telefonul utilizatorului (notițe, mesaje, muzică, alarme, browser, voce, ce e pe ecran). Alege numele din lista ACȚIUNI PE TELEFON și dă argumentele cerute.',
    params: { type: 'object', properties: { nume: { type: 'string' }, argumente: { type: 'object' } }, required: ['nume'] },
    label: a => ({ notita: 'scriu o notiță', trimite_mesaj: 'trimit un mesaj', persoane: 'mă uit la persoane', muzica: 'muzică: ' + str(a.argumente?.comanda || '', 20) + (a.argumente?.cauta ? ' ' + str(a.argumente.cauta, 30) : ''), alarma: 'setez alarma ' + str(a.argumente?.ora || '', 6), deschide_pagina: 'deschid pagina', deschide_dosar: 'deschid dosarul', spune: 'citesc cu voce', ecran: 'mă uit la ecran', apasa: 'apăs „' + str(a.argumente?.text || a.argumente?.ref || '', 30) + '”', scrie: 'scriu „' + str(a.argumente?.valoare || '', 30) + '”', deruleaza: 'derulez ' + str(a.argumente?.directie || '', 6), inapoi: 'mă întorc', bifeaza: 'bifez', seteaza_vocea: 'schimb vocea', voci: 'mă uit la voci' })[a.nume] || 'acțiune: ' + str(a.nume, 30),
    async run(a, env) {
      if (!env.call) return 'Eroare: acțiunile pe telefon nu sunt disponibile acum.';
      if (env.phoneActions && !env.phoneActions.includes(a.nume)) return 'Eroare: acțiunea „' + a.nume + '” nu există. Ai: ' + env.phoneActions.join(', ');
      return env.call(String(a.nume || ''), a.argumente && typeof a.argumente === 'object' ? a.argumente : {});
    },
  },
  {
    name: 'creeaza_rutina',
    desc: 'Programează o sarcină pe care o faci SINGUR, fără ca utilizatorul să-ți scrie: la o oră (zilnic / anumite zile), la un interval, o singură dată, sau când se întâmplă ceva (eveniment). ' +
      'La rulare primești instrucțiunile și ai toate uneltele (internet, agendă, server, fișiere, aplicații); rezultatul vine ca notificare. ' +
      'Exemple: „în fiecare dimineață la 8 rezumatul zilei”, „la fiecare oră verifică serverul și anunță-mă doar dacă e o problemă” (notifica=important), „mâine la 18 amintește-mi de…”, „când apare un fișier nou în /Primite spune-mi ce e”. ' +
      'Pentru o simplă alarmă sonoră folosește acțiunea alarma de pe telefon, nu o rutină.',
    params: { type: 'object', properties: {
      id: { type: 'string', description: 'doar când modifici o rutină existentă' },
      nume: { type: 'string' },
      cand: { type: 'object', description: 'tip: zilnic {ora "HH:MM", zile [0-6] opțional, 0=duminică} | interval {minute ≥15} | o_data {la "YYYY-MM-DDTHH:MM" ora României} | eveniment {eveniment: disc (prag %) | dispozitiv_offline (minute) | baterie (prag %) | fisier_nou (dosar)}',
        properties: { tip: { type: 'string', enum: ['zilnic', 'interval', 'o_data', 'eveniment'] }, ora: { type: 'string' }, zile: { type: 'array', items: { type: 'integer' } }, minute: { type: 'integer' }, la: { type: 'string' }, eveniment: { type: 'string', enum: ['disc', 'dispozitiv_offline', 'baterie', 'fisier_nou'] }, prag: { type: 'integer' }, dosar: { type: 'string' } }, required: ['tip'] },
      instructiuni: { type: 'string', description: 'ce faci la fiecare rulare, clar și complet, ca pentru tine' },
      notifica: { type: 'string', enum: ['mereu', 'important'], description: 'important = anunță doar dacă e ceva de raportat (bun pentru verificări dese)' },
    }, required: ['nume', 'cand', 'instructiuni'] },
    label: a => (a.id ? 'modific rutina „' : 'programez rutina „') + str(a.nume, 40) + '”',
    run(a, env) {
      const r = saveRoutine(env.ctx, env.owner, a);
      env.action({ type: 'rutine' });
      return `Rutina „${r.nume}” e programată: ${R.describe(r.cand)}${r.notifica === 'important' ? ', anunță doar când e ceva important' : ''} (id ${r.id}). Utilizatorul o vede în Asistent → setări → rutine.`;
    },
  },
  {
    name: 'rutinele_mele',
    desc: 'Lista rutinelor programate ale utilizatorului, cu ultima rulare.',
    params: { type: 'object', properties: {} },
    label: () => 'mă uit la rutine',
    run(a, env) {
      const l = R.list(env.ctx, env.owner);
      return l.length ? l.map(r => `- ${r.id}: „${r.nume}” — ${R.describe(r.cand)}${r.activ ? '' : ' (OPRITĂ)'}${r.notifica === 'important' ? ', doar important' : ''}\n  face: ${str(r.instructiuni, 160)}${r.ultima ? '\n  ultima: ' + new Date(r.ultima.t).toLocaleString('ro-RO', { timeZone: process.env.TZ || 'Europe/Bucharest' }) + ' — ' + r.ultima.rezumat : ''}`).join('\n') : 'Nicio rutină.';
    },
  },
  {
    name: 'gestioneaza_rutina',
    desc: 'Oprește, pornește, șterge sau rulează acum o rutină existentă (după id din rutinele_mele).',
    params: { type: 'object', properties: { id: { type: 'string' }, actiune: { type: 'string', enum: ['opreste', 'porneste', 'sterge', 'ruleaza_acum'] } }, required: ['id', 'actiune'] },
    label: a => ({ opreste: 'opresc', porneste: 'pornesc', sterge: 'șterg', ruleaza_acum: 'rulez' })[a.actiune] + ' rutina ' + str(a.id, 12),
    confirmIf: a => a.actiune === 'sterge' ? 'Șterg rutina ' + a.id + '?' : null,
    run(a, env) {
      const l = R.list(env.ctx, env.owner); const r = l.find(x => x.id === a.id);
      if (!r) return 'Eroare: nu există rutina ' + a.id + '.';
      if (a.actiune === 'ruleaza_acum') { if (env.routine?.id === r.id) return 'Eroare: rulează deja.'; return env.runRoutine(r.id) ? 'Am pornit rutina „' + r.nume + '”; rezultatul vine ca notificare și în conversația ei.' : 'Eroare: rulează deja.'; }
      R.update(env.ctx, env.owner, x => a.actiune === 'sterge' ? x.filter(y => y.id !== r.id) : (x.forEach(y => { if (y.id === r.id) y.activ = a.actiune === 'porneste'; }), x));
      env.action({ type: 'rutine' });
      return 'Gata: rutina „' + r.nume + '” ' + ({ opreste: 'e oprită', porneste: 'e pornită', sterge: 'e ștearsă' })[a.actiune] + '.';
    },
  },
  {
    name: 'plan',
    desc: 'Arată utilizatorului planul tău pentru o cerere cu mai mulți pași, ca listă de sarcini, și actualizează-l pe parcurs (trimite din nou lista întreagă, cu gata=true la ce ai terminat). Folosește-l la orice cerere care cere 3 sau mai mulți pași.',
    params: { type: 'object', properties: { pasi: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, gata: { type: 'boolean' } }, required: ['text'] } } }, required: ['pasi'] },
    label: a => { const l = Array.isArray(a.pasi) ? a.pasi : []; return 'plan: ' + l.filter(x => x.gata).length + '/' + l.length; },
    silent: true,
    run(a, env) {
      const items = (Array.isArray(a.pasi) ? a.pasi : []).slice(0, 15).map(x => ({ text: str(x.text, 120), gata: !!x.gata }));
      if (!items.length) return 'Eroare: planul e gol.';
      env.send({ t: 'plan', items });
      const next = items.find(x => !x.gata);
      return next ? 'Plan actualizat. Continuă cu: ' + next.text : 'Plan încheiat — toți pașii sunt gata. Dă utilizatorului un rezumat scurt.';
    },
  },
  {
    name: 'afaceri',
    desc: 'Datele de afaceri ale utilizatorului (aplicațiile Clienți, Documente, Radar afaceri; fișiere în /.mozaic/afaceri/*.json — nu le edita direct, folosește asta). Acțiuni: ' +
      'client_cauta (cauta = nume/firmă/telefon; gol = toți); client_adauga (nume, opțional firma, tel, email, oras, stadiu, valoare, bucati, nota); client_nota (cauta, text); ' +
      'client_pas (cauta + text + data AAAA-LL-ZZ = setează următorul pas; facut=true = îl bifează; fără text = îl șterge); pasi_scadenti (pașii clienților scadenți azi sau întârziați; data = alt moment); ' +
      'radar_teme (temele active ale radarului); radar_adauga (tema + puncte noi {titlu, url, de_ce}; dublurile din ultimele 7 zile se sar singure).',
    params: { type: 'object', properties: {
      actiune: { type: 'string', enum: ['client_cauta', 'client_adauga', 'client_nota', 'client_pas', 'pasi_scadenti', 'radar_teme', 'radar_adauga'] },
      cauta: { type: 'string', description: 'client_cauta/nota/pas: cuvinte din nume, firmă, telefon sau email' },
      nume: { type: 'string' }, firma: { type: 'string' }, tel: { type: 'string' }, email: { type: 'string' }, oras: { type: 'string' },
      stadiu: { type: 'string', enum: ['interesat', 'ofertă', 'precomandă', 'client', 'pierdut'] }, valoare: { type: 'number' }, bucati: { type: 'integer' },
      text: { type: 'string', description: 'client_nota: nota; client_pas: ce trebuie făcut' }, nota: { type: 'string', description: 'client_adauga: notă inițială' },
      data: { type: 'string', description: 'AAAA-LL-ZZ' }, facut: { type: 'boolean' },
      tema: { type: 'string', description: 'radar_adauga: textul sau id-ul temei din radar_teme' },
      puncte: { type: 'array', description: 'radar_adauga: 3–5 puncte', items: { type: 'object', properties: { titlu: { type: 'string' }, url: { type: 'string' }, de_ce: { type: 'string', description: 'de ce contează, o frază' } }, required: ['titlu'] } },
    }, required: ['actiune'] },
    label: a => ({ client_cauta: 'caut în clienți', client_adauga: 'adaug un client', client_nota: 'notez la un client', client_pas: 'actualizez pasul unui client', pasi_scadenti: 'mă uit la pașii de făcut', radar_teme: 'mă uit la temele radarului', radar_adauga: 'notez în radar' })[a.actiune] || 'lucrez cu datele de afaceri',
    run(a, env) {
      try {
        const c = env.ctx;
        switch (a.actiune) {
          case 'client_cauta': return AF.clientCauta(c, a.cauta);
          case 'client_adauga': { const x = AF.clientAdauga(c, a); env.action({ type: 'refresh', app: 'clienti' }); return 'Am adăugat clientul ' + x.nume + (x.firma ? ' (' + x.firma + ')' : '') + ', stadiu ' + x.stadiu + '.'; }
          case 'client_nota': { const n = AF.clientNota(c, a.cauta, a.text); env.action({ type: 'refresh', app: 'clienti' }); return 'Notă adăugată la ' + n + '.'; }
          case 'client_pas': { const r = AF.clientPas(c, a.cauta, a.text, a.data, a.facut); env.action({ type: 'refresh', app: 'clienti' }); return r + '.'; }
          case 'pasi_scadenti': {
            const t0 = a.data && AF.validDate(a.data) ? a.data : AF.today();
            const l = AF.pasiScadenti(c, t0);
            return l.length ? `Pași scadenți până la ${t0}:\n` + l.map(x => `- ${x.nume}${x.firma ? ' (' + x.firma + ')' : ''}: ${x.text} — ${x.cand} (${x.t})`).join('\n') : 'Niciun pas scadent până la ' + t0 + '.';
          }
          case 'radar_teme': { const t = AF.radarTeme(c); return t.length ? t.map(x => `- ${x.id}: ${x.text}`).join('\n') : 'Nicio temă activă în radar.'; }
          case 'radar_adauga': {
            const r = AF.radarAdauga(c, a.tema, a.puncte);
            return `Radar „${r.tema}”: ${r.added} puncte adăugate` + (r.skipped ? `, ${r.skipped} sărite (deja notate în ultimele 7 zile)` : '') + '.';
          }
        }
        return 'Eroare: acțiune necunoscută.';
      } catch (e) { return 'Eroare: ' + e.message; }
    },
  },
  {
    name: 'aplicatiile_mele',
    desc: 'Lista aplicațiilor create de asistent pentru utilizator.',
    params: { type: 'object', properties: {} },
    label: () => 'mă uit la aplicațiile tale',
    async run(a, env) {
      const l = await appList(env.ctx);
      return l.length ? l.map(x => `- ${x.id}: ${x.nume}${x.descriere ? ' — ' + x.descriere : ''} (v${x.versiune || 1})`).join('\n') : 'Nicio aplicație creată încă.';
    },
  },
  {
    name: 'gaseste_fisiere', admin: true,
    desc: 'Caută în fișierele utilizatorului după sens: documente (PDF, Word, text), poze descrise și text citit din scanări. Întoarce căile, rezumatele și un fragment. Folosește când utilizatorul caută un document sau o poză („contractul de chirie”, „poze cu mașina la mare”).',
    params: { type: 'object', properties: { intrebare: { type: 'string', description: 'ce se caută, în limbaj natural' } }, required: ['intrebare'] },
    label: a => 'caut „' + String(a.intrebare || '').slice(0, 40) + '”',
    async run(a, env) {
      const c = env.ctx.bus && env.ctx.bus.cautare;
      if (!c) return 'Căutarea în fișiere nu e disponibilă.';
      const r = await c.cauta(String(a.intrebare || ''), { smart: true, n: 8 });
      if (!r.rezultate.length) return 'Nu am găsit nimic potrivit în fișiere.';
      return r.rezultate.map(x => `- ${x.cale} (${x.tip === 'poza' ? 'poză' : 'document'}${x.data ? ', ' + String(x.data).slice(0, 10) : ''})${x.rezumat || x.descriere ? ': ' + (x.rezumat || x.descriere) : x.fragment ? ': ' + x.fragment.slice(0, 120) : ''}`).join('\n');
    },
  },
  {
    name: 'stare_server', admin: true,
    desc: 'Starea serverului Mozaic: procesor, memorie RAM, spațiu pe disc, containere (aplicații care rulează) și ce consumă cel mai mult.',
    params: { type: 'object', properties: {} },
    label: () => 'mă uit la server',
    run(a, env) {
      const g = gazda(env.ctx);
      if (!g) return 'Agentul gazdei nu raportează acum (nu știu starea serverului).';
      const c = (g.containers || []).map(x => `${x.name}: ${x.state === 'running' ? 'pornit' : 'oprit'}${g.stats?.[x.name] ? ' (' + g.stats[x.name].cpu + ' CPU, ' + g.stats[x.name].mem.split(' / ')[0] + ' RAM)' : ''}`);
      const top = (g.procs || []).slice(0, 4).map(p => `${p.cmd} ${p.cpu}% CPU ${Math.round(p.rss / 1048576)} MB`);
      return [`Server ${g.host || ''}: procesor ${Math.round(g.cpu)}% (${g.cores} nuclee), încărcare ${g.load.join(' / ')}`,
        `RAM liber ${gb(g.mem.avail)} din ${gb(g.mem.total)}`,
        g.disk ? `Disc liber ${gb(g.disk.free)} din ${gb(g.disk.total)}` : '',
        `Pornit de ${Math.floor(g.uptime / 86400)} zile`,
        'Containere: ' + c.join('; '),
        'Cele mai mari procese: ' + top.join('; '),
        g.sugestii?.length ? 'Sugestii: ' + g.sugestii.map(s => s.text).join(' ') : ''].filter(Boolean).join('\n');
    },
  },
  {
    name: 'container', admin: true,
    desc: 'Pornește, oprește sau repornește un container (o aplicație de pe server). Cere confirmarea utilizatorului.',
    params: { type: 'object', properties: { actiune: { type: 'string', enum: ['start', 'stop', 'restart'] }, nume: { type: 'string', description: 'numele containerului, ex. llm, taram, desktop' } }, required: ['actiune', 'nume'] },
    label: a => ({ start: 'pornesc', stop: 'opresc', restart: 'repornesc' }[a.actiune] || 'schimb') + ' „' + str(a.nume, 40) + '”',
    confirm: a => ({ start: 'Pornesc', stop: 'Opresc', restart: 'Repornesc' }[a.actiune] + ' containerul „' + str(a.nume, 40) + '”?' + (a.nume === 'mozaic' ? ' Mozaic se va reîncărca.' : '') + (a.nume === 'llm' && a.actiune !== 'start' ? ' Asistentul local se va opri.' : '')),
    run(a, env) {
      if (!['start', 'stop', 'restart'].includes(a.actiune)) return 'Acțiune necunoscută.';
      const g = gazda(env.ctx);
      if (!g) return 'Agentul gazdei nu rulează; nu pot trimite comanda.';
      const c = (g.containers || []).find(x => x.name === a.nume);
      if (!c) return 'Nu există containerul „' + a.nume + '”. Există: ' + (g.containers || []).map(x => x.name).join(', ');
      const dir = path.join(env.ctx.STATE, 'comenzi'); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.json'), JSON.stringify({ action: a.actiune, name: a.nume }));
      return 'Comanda a fost trimisă; agentul gazdei o execută în câteva secunde.';
    },
  },
  {
    name: 'dispozitive', admin: true,
    desc: 'Dispozitivele (telefoane, PC-uri) conectate acum la contul Mozaic din Stup: baterie, memorie, rețea, ce aplicație au deschisă.',
    params: { type: 'object', properties: {} },
    label: () => 'mă uit la dispozitive',
    run(a, env) {
      const db = readJson(path.join(env.ctx.STATE, 'stup.json'), { devices: {} });
      const list = Object.values(db.devices || {}).sort((x, y) => y.t - x.t);
      if (!list.length) return 'Niciun dispozitiv înregistrat încă.';
      return list.slice(0, 12).map(d => {
        const on = Date.now() - d.t < 35000;
        const bits = [d.name || d.model || 'dispozitiv', on ? 'online' : 'văzut acum ' + Math.round((Date.now() - d.t) / 60000) + ' min'];
        if (d.battery) bits.push('baterie ' + Math.round(d.battery.level * 100) + '%' + (d.battery.charging ? ' (se încarcă)' : ''));
        if (d.mem) bits.push(d.mem + ' GB RAM');
        if (d.cores) bits.push(d.cores + ' nuclee');
        if (d.net?.type) bits.push('rețea ' + d.net.type);
        if (on && d.app) bits.push('are deschis: ' + d.app);
        return '- ' + bits.join(', ');
      }).join('\n');
    },
  },
  {
    name: 'agenda',
    desc: 'Evenimentele din calendar și sarcinile nefăcute pentru următoarele zile.',
    params: { type: 'object', properties: { zile: { type: 'integer', description: 'câte zile înainte (implicit 7)' } } },
    label: () => 'mă uit în agendă',
    run(a, env) {
      const zile = Math.max(1, Math.min(60, +a.zile || 7));
      const t0 = nowRo(), today = keyOf(t0), end = keyOf(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + zile));
      const cal = readJson(env.ctx.resolvePath('/.mozaic/calendar.json'), []);
      const sar = readJson(env.ctx.resolvePath('/.mozaic/sarcini.json'), []);
      const ev = (Array.isArray(cal) ? cal : []).filter(e => e.start && e.start.slice(0, 10) >= today && e.start.slice(0, 10) <= end).sort((x, y) => x.start.localeCompare(y.start))
        .slice(0, 30).map(e => `- ${e.start.slice(8, 10)} ${LUNI[+e.start.slice(5, 7) - 1]}${e.toataZiua ? '' : ' ' + e.start.slice(11, 16)}: ${e.titlu}${e.loc ? ' (' + e.loc + ')' : ''}`);
      const ts = (Array.isArray(sar) ? sar : []).filter(s => !s.gata).sort((x, y) => (x.termen || '9').localeCompare(y.termen || '9')).slice(0, 25)
        .map(s => `- ${s.titlu}${s.termen ? ' (termen ' + s.termen + (s.termen < today ? ', ÎNTÂRZIAT' : '') + ')' : ''}${s.prioritate === 'mare' ? ' [prioritate mare]' : ''}`);
      return `Azi e ${today}.\nEvenimente în următoarele ${zile} zile:\n${ev.join('\n') || '(niciunul)'}\nSarcini nefăcute:\n${ts.join('\n') || '(niciuna)'}`;
    },
  },
  {
    name: 'adauga_eveniment',
    desc: 'Adaugă un eveniment în calendar (cu memento).',
    params: { type: 'object', properties: { titlu: { type: 'string' }, start: { type: 'string', description: 'data și ora, format AAAA-LL-ZZTHH:MM' }, durata_min: { type: 'integer' }, loc: { type: 'string' } }, required: ['titlu', 'start'] },
    label: a => 'adaug în calendar „' + str(a.titlu, 40) + '”',
    run(a, env) {
      const m = String(a.start || '').match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
      if (!m) return 'Data nu e în formatul AAAA-LL-ZZTHH:MM.';
      const allDay = !m[2];
      const start = m[1] + 'T' + (allDay ? '00:00' : pad(m[2]) + ':' + m[3]);
      const d = new Date(start); d.setMinutes(d.getMinutes() + (Math.max(5, Math.min(1440, +a.durata_min || 60))));
      const f = env.ctx.resolvePath('/.mozaic/calendar.json');
      const cal = readJson(f, []); const list = Array.isArray(cal) ? cal : [];
      const ev = { id: 'e' + Date.now().toString(36), titlu: str(a.titlu, 120), loc: str(a.loc, 120), start, sfarsit: keyOf(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()), toataZiua: allDay, memento: allDay ? 0 : 15, note: 'adăugat de asistent' };
      list.push(ev); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(list));
      env.action({ type: 'refresh', app: 'calendar' });
      return 'Am adăugat: ' + ev.titlu + ' pe ' + ev.start.replace('T', ' la ') + '.';
    },
  },
  {
    name: 'adauga_sarcina',
    desc: 'Adaugă o sarcină NOUĂ (de făcut) în lista de sarcini. Dacă există deja una asemănătoare, folosește modifica_sarcina în loc (fără dubluri).',
    params: { type: 'object', properties: { titlu: { type: 'string' }, termen: { type: 'string', description: 'AAAA-LL-ZZ, opțional' }, prioritate: { type: 'string', enum: ['mică', 'normală', 'mare'] } }, required: ['titlu'] },
    label: a => 'adaug sarcina „' + str(a.titlu, 40) + '”',
    run(a, env) {
      const f = env.ctx.resolvePath('/.mozaic/sarcini.json');
      const cur = readJson(f, []); const list = Array.isArray(cur) ? cur : [];
      const termen = /^\d{4}-\d{2}-\d{2}$/.test(a.termen || '') ? a.termen : '';
      list.push({ id: 's' + Date.now().toString(36), titlu: str(a.titlu, 160), prioritate: ['mică', 'normală', 'mare'].includes(a.prioritate) ? a.prioritate : 'normală', termen, gata: false, categorie: '', note: 'adăugat de asistent' });
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(list));
      return 'Am adăugat sarcina „' + a.titlu + '”' + (termen ? ' cu termen ' + termen : '') + '.';
    },
  },
  {
    name: 'modifica_sarcina',
    desc: 'Modifică o sarcină existentă din listă: o bifezi ca făcută, îi schimbi termenul, prioritatea sau titlul, ori o ștergi. Folosește-o în loc să adaugi o sarcină nouă când există deja una asemănătoare (nu face dubluri). „cauta” = cuvinte din titlul sarcinii.',
    params: { type: 'object', properties: { cauta: { type: 'string' }, gata: { type: 'boolean' }, termen: { type: 'string', description: 'AAAA-LL-ZZ sau „” ca să-l scoți' }, prioritate: { type: 'string', enum: ['mică', 'normală', 'mare'] }, titlu: { type: 'string' }, sterge: { type: 'boolean' } }, required: ['cauta'] },
    label: a => (a.sterge ? 'șterg sarcina „' : a.gata ? 'bifez sarcina „' : 'modific sarcina „') + str(a.cauta, 40) + '”',
    confirmIf: (a) => a.sterge ? 'Șterg sarcina „' + str(a.cauta, 80) + '”?' : null,
    run(a, env) {
      const f = env.ctx.resolvePath('/.mozaic/sarcini.json');
      const list = (x => Array.isArray(x) ? x : [])(readJson(f, []));
      const nn = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const words = nn(a.cauta).split(/\s+/).filter(w => w.length > 2);
      if (!words.length) return 'Eroare: spune ce sarcină (cuvinte din titlu).';
      const score = t => words.filter(w => nn(t).includes(w)).length;
      const cand = list.map(x => ({ x, s: score(x.titlu) })).filter(o => o.s > 0).sort((p, q) => q.s - p.s || (p.x.gata ? 1 : 0) - (q.x.gata ? 1 : 0));
      if (!cand.length) return 'Nu am găsit nicio sarcină cu „' + a.cauta + '”.';
      const best = cand.filter(o => o.s === cand[0].s);
      if (best.length > 1 && !a.sterge && best.filter(o => !o.x.gata).length > 1) return 'Sunt mai multe sarcini potrivite — fii mai precis: ' + best.map(o => '„' + o.x.titlu + '”' + (o.x.gata ? ' (făcută)' : '')).join(', ');
      const t = (best.find(o => !o.x.gata) || best[0]).x, ch = [];
      if (a.sterge) { list.splice(list.indexOf(t), 1); fs.writeFileSync(f, JSON.stringify(list)); return 'Am șters sarcina „' + t.titlu + '”.'; }
      if (typeof a.gata === 'boolean') { t.gata = a.gata; ch.push(a.gata ? 'bifată ca făcută' : 'redeschisă'); }
      if (typeof a.termen === 'string') { t.termen = /^\d{4}-\d{2}-\d{2}$/.test(a.termen) ? a.termen : ''; ch.push(t.termen ? 'termen ' + t.termen : 'fără termen'); }
      if (['mică', 'normală', 'mare'].includes(a.prioritate)) { t.prioritate = a.prioritate; ch.push('prioritate ' + a.prioritate); }
      if (a.titlu) { t.titlu = str(a.titlu, 160); ch.push('titlu nou'); }
      if (!ch.length) return 'Nu ai spus ce să schimb la „' + t.titlu + '”.';
      fs.writeFileSync(f, JSON.stringify(list));
      return 'Sarcina „' + t.titlu + '”: ' + ch.join(', ') + '.';
    },
  },
  {
    name: 'cauta_fisiere',
    desc: 'Caută fișiere și dosare după nume în fișierele utilizatorului.',
    params: { type: 'object', properties: { text: { type: 'string', description: 'cuvinte din nume' } }, required: ['text'] },
    label: a => 'caut „' + str(a.text, 40) + '”',
    async run(a, env) {
      const q = str(a.text, 80).trim(); if (!q) return 'Ce să caut?';
      const r = await findFiles(env.ctx.resolvePath('/'), q);
      if (!r.length) return 'Nu am găsit nimic cu „' + q + '” în nume.';
      return r.map(x => (x.dir ? '[dosar] ' : '') + env.ctx.relOf(x.full)).join('\n');
    },
  },
  {
    name: 'listeaza_dosar',
    desc: 'Arată ce conține un dosar din fișierele utilizatorului (ex. "/", "/Documents").',
    params: { type: 'object', properties: { cale: { type: 'string' } }, required: ['cale'] },
    label: a => 'deschid dosarul ' + str(a.cale || '/', 50),
    async run(a, env) {
      const dir = env.ctx.resolvePath(a.cale || '/');
      const items = (await fsp.readdir(dir, { withFileTypes: true })).filter(i => !i.name.startsWith('.'));
      const rows = await Promise.all(items.slice(0, 60).map(async i => {
        if (i.isDirectory()) return '[dosar] ' + i.name;
        try { const st = await fsp.stat(path.join(dir, i.name)); return i.name + ' (' + (st.size > 1e6 ? (st.size / 1e6).toFixed(1) + ' MB' : Math.ceil(st.size / 1024) + ' KB') + ')'; } catch { return i.name; }
      }));
      return (rows.join('\n') || '(dosar gol)') + (items.length > 60 ? `\n… și încă ${items.length - 60}` : '');
    },
  },
  {
    name: 'citeste_fisier',
    desc: 'Citește textul unui fișier (txt, md, cod, pdf, docx). Dă calea completă, ex. "/Documents/note.txt".',
    params: { type: 'object', properties: { cale: { type: 'string' } }, required: ['cale'] },
    label: a => 'citesc ' + path.basename(str(a.cale, 200)),
    async run(a, env) {
      const r = await env.attach(String(a.cale || ''));
      if (r.kind === 'image') return 'E o imagine; nu o pot citi ca text.';
      const max = env.local ? 5000 : 40000;
      return (r.text.length > max ? r.text.slice(0, max) + '\n… (fișierul continuă)' : r.text);
    },
  },
  {
    name: 'scrie_fisier',
    desc: 'Salvează un text într-un fișier nou (notițe, liste, ciorne). Dacă fișierul există deja, cere confirmare înainte să-l înlocuiască.',
    params: { type: 'object', properties: { cale: { type: 'string', description: 'ex. "/Documents/lista cumpărături.md"' }, continut: { type: 'string' } }, required: ['cale', 'continut'] },
    label: a => 'scriu ' + path.basename(str(a.cale, 200)),
    async confirmIf(a, env) { try { await fsp.access(env.ctx.resolvePath(a.cale)); return 'Fișierul „' + a.cale + '” există deja. Îl înlocuiesc?'; } catch { return null; } },
    async run(a, env) {
      const f = env.ctx.resolvePath(a.cale);
      if (/\/\./.test(env.ctx.relOf(f))) return 'Nu scriu în dosare ascunse.';
      await fsp.mkdir(path.dirname(f), { recursive: true });
      await fsp.writeFile(f, String(a.continut || ''));
      return 'Salvat în ' + env.ctx.relOf(f) + '.';
    },
  },
  {
    name: 'editeaza_fisier',
    desc: 'Modifică punctual un fișier text existent (notițe, markdown, cod, csv): înlocuiește bucăți exacte de text. Citește-l întâi cu citeste_fisier; fiecare „cauta” trebuie să apară o singură dată.',
    params: { type: 'object', properties: {
      cale: { type: 'string' },
      modificari: { type: 'array', items: { type: 'object', properties: { cauta: { type: 'string' }, inlocuieste: { type: 'string' } }, required: ['cauta', 'inlocuieste'] } },
    }, required: ['cale', 'modificari'] },
    label: a => 'modific ' + path.basename(String(a.cale || '')),
    confirm: a => 'Modific fișierul ' + str(a.cale, 120) + ' (' + (Array.isArray(a.modificari) ? a.modificari.length : 0) + ' schimbări)?',
    async run(a, env) {
      const f = env.ctx.resolvePath(String(a.cale || ''));
      const st = await fsp.stat(f);
      if (st.size > 2e6) return 'Eroare: fișierul e prea mare pentru editare (max 2 MB).';
      const src = await fsp.readFile(f, 'utf8');
      const out = applyEdits(src, a.modificari);
      try { const bk = env.ctx.resolvePath('/Documents/Mozaic/asistent/copii'); await fsp.mkdir(bk, { recursive: true }); await fsp.writeFile(path.join(bk, Date.now() + '-' + path.basename(f)), src); } catch {}
      await fsp.writeFile(f, out);
      return `Am modificat ${a.cale} (${a.modificari.length} schimbări). Versiunea veche e în Documents/Mozaic/asistent/copii.`;
    },
  },
  {
    name: 'memoreaza',
    desc: 'Ține minte permanent un lucru despre utilizator (preferințe, nume, obiceiuri) ca să-l știi și în conversațiile viitoare. Doar fapte spuse de utilizator sau sigure — NU deduce lucruri din titluri de fișiere sau evenimente (ex. nu presupune a cui e o zi de naștere).',
    params: { type: 'object', properties: { fapt: { type: 'string' } }, required: ['fapt'] },
    label: () => 'țin minte',
    run(a, env) {
      const f = str(a.fapt, 300).trim(); if (!f) return 'Nimic de ținut minte.';
      const list = memLoad(env.ctx, env.user);
      if (!list.some(x => x.text.toLowerCase() === f.toLowerCase())) list.push({ t: Date.now(), text: f, sursa: 'manual' });
      memSave(env.ctx, env.user, list); return 'Ținut minte.';
    },
  },
  {
    name: 'uita',
    desc: 'Șterge din memorie lucrurile care conțin textul dat.',
    params: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
    label: () => 'șterg din memorie',
    run(a, env) {
      const q = str(a.text, 200).toLowerCase(); const list = memLoad(env.ctx, env.user);
      const rest = list.filter(x => !x.text.toLowerCase().includes(q));
      memSave(env.ctx, env.user, rest); return `Am uitat ${list.length - rest.length} lucruri.`;
    },
  },
  {
    name: 'calculeaza',
    desc: 'Calculează exact o expresie matematică (ex. "1250*0.19", "sqrt(2)", "15% din 300" → "300*15%").',
    params: { type: 'object', properties: { expresie: { type: 'string' } }, required: ['expresie'] },
    label: a => 'calculez ' + str(a.expresie, 40),
    run(a) { return String(calc(a.expresie)).replace('.', ','); },
  },
  {
    name: 'deschide_aplicatie', client: true,
    desc: 'Deschide o aplicație Mozaic pe ecranul utilizatorului.',
    params: { type: 'object', properties: { id: { type: 'string', description: 'id-ul aplicației din lista APLICAȚII' } }, required: ['id'] },
    label: a => 'deschid ' + str(a.id, 30),
    run(a, env) {
      const app = (env.apps || []).find(x => x.id === a.id) || (env.apps || []).find(x => x.name.toLowerCase() === String(a.id).toLowerCase());
      if (!app) return 'Nu există aplicația „' + a.id + '”.';
      env.action({ type: 'open', id: app.id }); return 'Am deschis ' + app.name + '.';
    },
  },
  {
    name: 'schimba_aspect', client: true,
    desc: 'Schimbă aspectul Mozaic: tema (luminoasa/intunecata) sau stilul (metro/fluent).',
    params: { type: 'object', properties: { tema: { type: 'string', enum: ['luminoasa', 'intunecata'] }, stil: { type: 'string', enum: ['metro', 'fluent'] } } },
    label: () => 'schimb aspectul',
    run(a, env) {
      if (!a.tema && !a.stil) return 'Spune ce să schimb: tema sau stilul.';
      env.action({ type: 'look', tema: a.tema, stil: a.stil }); return 'Gata, am schimbat aspectul.';
    },
  },
];

function toolsFor(isAdmin) { return TOOLS.filter(t => !t.admin || isAdmin); }

// rulează un apel; întoarce text pentru model
async function runTool(t, args, env) {
  try {
    if (t.admin && !env.isAdmin) return 'Doar proprietarul poate folosi asta.';
    const q = t.confirm ? t.confirm(args) : t.confirmIf ? await t.confirmIf(args, env) : null;
    if (q && !(await env.confirm(q))) return 'Utilizatorul a refuzat. Nu am făcut nimic.';
    const r = await t.run(args, env);
    const cap = env.local || env.lean ? 3500 : 30000;
    const trim = s => s.length > cap ? s.slice(0, cap) + '\n… (tăiat)' : s;
    if (r && typeof r === 'object' && typeof r.text === 'string') return { ...r, text: trim(r.text) };
    return trim(typeof r === 'string' ? r : JSON.stringify(r));
  } catch (e) {
    return 'Eroare: ' + (e.code === 'ENOENT' ? 'nu există.' : e.message);
  }
}

module.exports = { saveRoutine, listSkills, getSkill, saveSkill, setSkillOff, SKILLDIR, appList, APPDIR, TOOLS, toolsFor, runTool, memLoad, memSave, gazda };
