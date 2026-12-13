// Documente — oferte, contracte, facturi și prezentări din șabloane, pentru clienții din suita Afaceri.
// Datele: /.mozaic/afaceri/{documente,sabloane}.json (prin lib/afaceri.js). PDF-ul se face pe server (Chromium)
// și se salvează în /Documents/Afaceri/<client>/.
(() => {
  const A = window.Afaceri;
  Object.assign(P, {
    documente: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5"/><path d="M9 12h7M9 15.5h7M9 19h4"/>',
  });
  const TIPURI = { oferta: 'ofertă', contract: 'contract', factura: 'factură', prezentare: 'prezentare' };
  const BUILTIN = new Set(['client.nume', 'client.firma', 'client.tel', 'client.email', 'client.oras', 'data', 'total', 'moneda', 'linii', 'titlu']);
  const LONG = /descriere|puncte|conditii|mentiuni|observatii|detalii|note/;

  // ---------- șabloane implicite ----------
  const SABLOANE = [
    { id: 'oferta', tip: 'oferta', nume: 'Ofertă', linii: true,
      implicit: { produs: 'telefonul personalizat cu asistent AI', termen_livrare: 'conform înțelegerii', valabila_pana: '30 de zile de la data ofertei', conditii: 'Prețurile sunt exprimate în moneda de mai sus.' },
      corp: `# OFERTĂ {{nr}}
Data: {{data}}

**Furnizor:**
{{emitent}}

**Către:**
{{client.nume}}
{{client.firma}}
{{client.oras}}
{{client.email}}
{{client.tel}}

Stimate {{client.nume}},

vă transmitem oferta noastră pentru {{produs}}:

{{linii}}

**Total: {{total}}**

Termen de livrare: {{termen_livrare}}
Valabilitatea ofertei: {{valabila_pana}}
{{conditii}}

Cu stimă,
{{emitent}}` },
    { id: 'contract', tip: 'contract', nume: 'Contract simplu de precomandă', linii: true,
      implicit: { produs: 'telefon personalizat cu asistent AI', avans: 'avansul se achită la semnare', livrare: 'estimată pentru trimestrul următor', conditii: 'Dacă produsul nu poate fi livrat, avansul se returnează integral în 14 zile.' },
      corp: `# CONTRACT DE PRECOMANDĂ {{nr}}
încheiat astăzi, {{data}}

**Între:**
{{emitent}}, în calitate de furnizor,
și
{{client.nume}} {{client.firma}}, {{client.oras}}, tel. {{client.tel}}, email {{client.email}}, în calitate de client.

## 1. Obiectul contractului
Clientul precomandă, iar furnizorul se obligă să livreze: {{produs}}.

{{linii}}

## 2. Preț și plată
Valoarea totală este **{{total}}**. Plata: {{avans}}.

## 3. Livrare
Livrarea este {{livrare}}. Furnizorul anunță clientul cu cel puțin 7 zile înainte.

## 4. Alte condiții
{{conditii}}

Semnături:

Furnizor: ____________________        Client: ____________________` },
    { id: 'factura', tip: 'factura', nume: 'Factură', linii: true,
      implicit: { scadenta: '14 zile de la emitere', iban: '', cui: '' },
      corp: `# FACTURĂ {{nr}}
Data emiterii: {{data}}
Scadență: {{scadenta}}

**Furnizor:**
{{emitent}}
CUI: {{cui}}
IBAN: {{iban}}

**Client:**
{{client.nume}}
{{client.firma}}
{{client.oras}}
{{client.email}}

{{linii}}

**Total de plată: {{total}}**

{{mentiuni}}` },
    { id: 'prezentare', tip: 'prezentare', nume: 'Prezentare de o pagină', linii: false,
      implicit: { produs: 'Telefonul tău, făcut pentru tine', descriere: 'Un telefon personalizat de un asistent AI, care învață cum lucrezi și îți aranjează ecranul, aplicațiile și rutinele.', puncte: '- Personalizat pentru fiecare om\n- Asistent AI integrat\n- Datele rămân la tine', pret: '', contact: '' },
      corp: `# {{produs}}
Pregătit pentru {{client.nume}} {{client.firma}} · {{data}}

{{descriere}}

## De ce
{{puncte}}

## Cum comanzi
Precomanda se face direct la noi. Preț: {{pret}}

**Contact:** {{contact}}
{{emitent}}` },
  ];

  // ---------- ajutoare ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const roDate = () => new Date().toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const dShort = v => new Date(v).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' });
  const num = v => { let s = String(v ?? '').replace(/[^\d.,-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const x = parseFloat(s); return isFinite(x) ? x : 0; };
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'document';
  const moneda = () => (A.peek('setari') || {}).moneda || '€';
  const fail = e => toast('nu s-a salvat: ' + (e?.message || e), 4000);
  const keys = corp => [...new Set([...String(corp || '').matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map(m => m[1]))];
  const customKeys = corp => keys(corp).filter(k => !BUILTIN.has(k));
  const label = k => k.replace(/_/g, ' ');
  const clientOf = id => (A.peek('clienti') || []).find(c => c.id === id) || null;
  const total = d => (d.linii || []).reduce((t, l) => t + num(l.cant) * num(l.pret), 0);
  const sablonOf = d => (A.peek('sabloane') || []).find(s => s.id === d.sablon) || SABLOANE.find(s => s.tip === d.tip) || null;

  // ---------- randare în HTML ----------
  function values(d) {
    const c = clientOf(d.clientId) || {};
    return Object.assign({}, d.campuri || {}, {
      'client.nume': c.nume || '', 'client.firma': c.firma || '', 'client.tel': c.tel || '', 'client.email': c.email || '', 'client.oras': c.oras || '',
      data: roDate(), total: fmt(total(d)) + ' ' + moneda(), moneda: moneda(), titlu: d.titlu || '',
    });
  }
  function tableHtml(d) {
    const rows = (d.linii || []).filter(l => l.den || num(l.pret));
    if (!rows.length) return '';
    return '<table><thead><tr><th>Denumire</th><th class="r">Cant.</th><th class="r">Preț</th><th class="r">Valoare</th></tr></thead><tbody>' +
      rows.map(l => `<tr><td>${esc(l.den)}</td><td class="r">${esc(fmt(num(l.cant)).replace(/,00$/, ''))}</td><td class="r">${esc(fmt(num(l.pret)))}</td><td class="r">${esc(fmt(num(l.cant) * num(l.pret)))}</td></tr>`).join('') +
      `</tbody><tfoot><tr><td colspan="3" class="r">Total</td><td class="r">${esc(fmt(total(d)))} ${esc(moneda())}</td></tr></tfoot></table>`;
  }
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  function bodyHtml(d) {
    const v = values(d), out = [];
    let para = [], list = [];
    const flush = () => {
      if (para.length) out.push('<p>' + para.join('<br>') + '</p>'); para = [];
      if (list.length) out.push('<ul>' + list.map(x => '<li>' + x + '</li>').join('') + '</ul>'); list = [];
    };
    for (const raw of String(d.corp || '').split('\n')) {
      const ph = [...raw.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)];
      if (/^\s*\{\{\s*linii\s*\}\}\s*$/.test(raw)) { flush(); out.push(tableHtml(d)); continue; }
      let text = raw.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => String(v[k] ?? '')).replace(/[ \t]+$/, '');
      if (ph.length) text = text.replace(/ {2,}/g, ' ').trim();
      // un rând făcut doar din câmpuri goale dispare
      if (ph.length && !text.trim() ) continue;
      let m;
      if (!text.trim()) { flush(); continue; }
      if ((m = /^(#{1,2}) (.*)$/.exec(text))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
      if (/^---+$/.test(text.trim())) { flush(); out.push('<hr>'); continue; }
      // listele din câmpuri multi-linie: „- ” la început de rând
      const lines = text.split('\n');
      for (const ln of lines) { if ((m = /^\s*[-•] (.*)$/.exec(ln))) { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } list.push(inline(m[1])); } else { if (list.length) flush(); para.push(inline(ln)); } }
    }
    flush();
    return out.join('\n');
  }
  // un câmp multi-linie (ex. „puncte”) se desface în rânduri înainte de randare
  function expand(d) {
    const v = values(d);
    const lines = [];
    for (const raw of String(d.corp || '').split('\n')) {
      if (/^\s*\{\{\s*[\w.]+\s*\}\}\s*$/.test(raw) && !/linii/.test(raw)) { const k = raw.replace(/[{}\s]/g, ''); const val = String(v[k] ?? ''); if (val.includes('\n')) { lines.push(...val.split('\n')); continue; } }
      lines.push(raw);
    }
    return { ...d, corp: lines.join('\n') };
  }
  const CSS = `@page { size: A4; margin: 18mm 18mm 20mm; }
* { box-sizing: border-box; }
body { font: 11pt/1.5 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #1a1a1a; margin: 0; }
h1 { font-size: 22pt; font-weight: 300; margin: 0 0 8pt; color: #1e5aa8; }
h2 { font-size: 13pt; font-weight: 600; margin: 14pt 0 4pt; }
p { margin: 0 0 9pt; overflow-wrap: anywhere; }
ul { margin: 0 0 9pt; padding-left: 18pt; }
hr { border: 0; border-top: 1px solid #bbb; margin: 10pt 0; }
table { width: 100%; border-collapse: collapse; margin: 6pt 0 10pt; }
th, td { padding: 5pt 6pt; border-bottom: 1px solid #ccc; text-align: left; }
th { background: #eef2f7; font-weight: 600; }
.r { text-align: right; }
tfoot td { font-weight: 700; border-top: 2px solid #1a1a1a; border-bottom: 0; }
tr { page-break-inside: avoid; }`;
  const htmlDoc = d => `<!doctype html><html lang="ro"><head><meta charset="utf-8"><title>${esc(d.titlu || 'Document')}</title><style>${CSS}</style></head><body>${bodyHtml(expand(d))}</body></html>`;

  // ---------- CSS aplicație ----------
  document.head.append(h('style', {}, `
.dc-wrap { max-width: 900px; margin: 0 auto; padding-bottom: 20px; }
.dc-chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 10px 0; touch-action: pan-x; }
.dc-chip { flex: none; min-height: 38px; padding: 0 12px; background: var(--panel); font-size: 14px; color: inherit; white-space: nowrap; }
.dc-chip.on { background: var(--accent); color: #fff; }
.dc-sheet { display: flex; flex-direction: column; height: 100%; background: var(--bg); }
.dc-scroll { flex: 1; overflow-y: auto; padding: 34px 20px 30px; }
.dc-in { max-width: 700px; margin: 0 auto; display: grid; gap: 10px; }
.dc-in h2 { margin: 0; font-size: 30px; font-weight: 200; }
.dc-in label { font-size: 12px; opacity: .65; display: block; margin: 0 0 3px; }
.dc-in .field, .dc-form .field { width: 100%; box-sizing: border-box; min-height: 44px; }
.dc-in textarea.field { min-height: 70px; font-family: inherit; }
.dc-h { font-size: 13px; opacity: .6; margin: 12px 0 2px; }
.dc-line { display: grid; grid-template-columns: 1fr 70px 90px 40px; gap: 6px; align-items: end; }
.dc-line > div { min-width: 0; }
.dc-line button.x { min-height: 44px; color: var(--sub); font-size: 20px; }
.dc-tot { font-size: 26px; font-weight: 200; text-align: right; }
.dc-row { display: flex; flex-wrap: wrap; gap: 8px; }
.dc-row .btn { min-width: 0; padding: 8px 14px; min-height: 42px; font-size: 14px; }
.dc-form { display: grid; gap: 10px; max-height: 66vh; overflow-y: auto; }
.dc-form label { font-size: 12px; opacity: .65; display: block; margin-bottom: 3px; }
.dc-prev { position: absolute; inset: 0; background: #888; display: flex; flex-direction: column; z-index: 5; }
.dc-prev iframe { flex: 1; border: 0; background: #fff; width: 100%; max-width: 820px; margin: 0 auto; }
.dc-prev .dc-row { padding: 10px; background: var(--bg); justify-content: center; }
`));

  // ---------- date ----------
  async function ensureTemplates() {
    const cur = await A.load('sabloane', true);
    if (cur.length) return cur;
    return A.update('sabloane', l => { if (!l.length) l.push(...JSON.parse(JSON.stringify(SABLOANE))); });
  }
  const loadAll = async force => { await Promise.all([A.load('clienti', force), A.load('documente', force), A.load('setari', force)]); return ensureTemplates(); };
  const input = (value, attrs = {}) => h('input', { class: 'field', value: value ?? '', ...attrs });
  const field = (lab, el) => h('div', {}, h('label', {}, lab), el);

  function nextNr(tip, docs) {
    const pre = { oferta: 'OF', contract: 'CT', factura: 'FA', prezentare: 'PR' }[tip] || 'DOC';
    const y = new Date().getFullYear();
    const n = docs.filter(x => x.tip === tip && x.nr_an === y).length + 1;
    return `${pre}-${y}-${String(n).padStart(3, '0')}`;
  }

  function newDoc(sab, clientId) {
    const docs = A.peek('documente') || [], c = clientOf(clientId), saved = (A.peek('setari') || {}).valori || {};
    const campuri = {};
    for (const k of customKeys(sab.corp)) campuri[k] = k === 'nr' ? nextNr(sab.tip, docs) : (saved[k] ?? sab.implicit?.[k] ?? '');
    const linii = [];
    if (sab.linii) linii.push(c && c.valoare > 0 ? { den: c.etichete?.includes('precomandă') ? 'Precomandă' : 'Telefon personalizat', cant: c.bucati || 1, pret: Math.round(c.valoare / (c.bucati > 0 ? c.bucati : 1) * 100) / 100 } : { den: '', cant: 1, pret: '' });
    const d = { id: A.id(), tip: sab.tip, clientId: clientId || '', titlu: '', sablon: sab.id, campuri, linii, corp: sab.corp, creat: Date.now() };
    d.titlu = (TIPURI[sab.tip] || sab.nume) + (c ? ' ' + c.nume : '');
    return d;
  }

  // ---------- alegerea șablonului ----------
  async function pickTemplate(sabs) {
    return dialog((box, close) => {
      box.append(h('h3', {}, 'document nou'), h('div', { class: 'dc-form' }, ...sabs.map(s => h('button', { class: 'item', onclick: () => close(s) },
        h('span', { class: 'sq alt', html: ic('documente', '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, s.nume), h('div', { class: 't2' }, TIPURI[s.tip] || s.tip))))),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    });
  }
  async function pickClient() {
    const list = (A.peek('clienti') || []).slice().sort((a, b) => String(a.nume).localeCompare(String(b.nume), 'ro'));
    return dialog((box, close) => {
      box.append(h('h3', {}, 'pentru ce client?'), h('div', { class: 'dc-form' },
        h('button', { class: 'item', onclick: () => close('') }, h('span', { class: 'tx' }, h('div', { class: 't1' }, 'fără client (completez eu)'))),
        ...list.map(c => h('button', { class: 'item', onclick: () => close(c.id) }, h('span', { class: 'tx' }, h('div', { class: 't1' }, c.nume), h('div', { class: 't2' }, c.firma || c.oras || ''))))),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    });
  }
  async function start(arg = {}, st) {
    const sabs = await loadAll(true);
    if (arg.id) { const d = (A.peek('documente') || []).find(x => x.id === arg.id); if (d) return editor(JSON.parse(JSON.stringify(d)), false, st); toast('documentul nu mai există'); return; }
    let clientId = arg.clientId;
    if (clientId === undefined || !clientOf(clientId)) { clientId = await pickClient(); if (clientId === null) return; }
    const sab = await pickTemplate(sabs); if (!sab) return;
    editor(newDoc(sab, clientId), true, st);
  }

  // ---------- editorul ----------
  function editor(d, isNew, st) {
    layer((el, close) => {
      let saved = !isNew;
      const body = h('div', { class: 'dc-in' });
      const draw = () => {
        const sab = sablonOf(d), c = clientOf(d.clientId);
        const clients = (A.peek('clienti') || []).slice().sort((a, b) => String(a.nume).localeCompare(String(b.nume), 'ro'));
        const tit = input(d.titlu, { oninput: e => { d.titlu = e.target.value; } });
        const sel = h('select', { class: 'field', onchange: e => { d.clientId = e.target.value; draw(); } },
          h('option', { value: '' }, '— fără client —'), ...clients.map(x => h('option', { value: x.id, selected: x.id === d.clientId }, x.nume + (x.firma ? ' · ' + x.firma : ''))));
        const cust = customKeys(d.corp).map(k => {
          const long = LONG.test(k) || String(d.campuri[k] || '').includes('\n');
          const el2 = long ? h('textarea', { class: 'field', rows: 3 }) : h('input', { class: 'field' });
          el2.value = d.campuri[k] ?? ''; el2.addEventListener('input', () => { d.campuri[k] = el2.value; });
          return field(label(k), el2);
        });
        const totEl = h('div', { class: 'dc-tot' });
        const upd = () => { totEl.textContent = 'Total: ' + fmt(total(d)) + ' ' + moneda(); };
        const lines = (d.linii || []).map((l, i) => {
          const den = input(l.den, { placeholder: 'denumire', oninput: e => { l.den = e.target.value; } });
          const cant = input(l.cant, { inputmode: 'decimal', oninput: e => { l.cant = e.target.value; upd(); } });
          const pret = input(l.pret, { inputmode: 'decimal', placeholder: '0', oninput: e => { l.pret = e.target.value; upd(); } });
          return h('div', { class: 'dc-line' }, field(i ? ' ' : 'denumire', den), field(i ? ' ' : 'cant.', cant), field(i ? ' ' : 'preț', pret),
            h('button', { class: 'x', 'aria-label': 'șterge linia', onclick: () => { d.linii.splice(i, 1); draw(); } }, '×'));
        });
        const corp = h('textarea', { class: 'field', rows: 12, style: 'font-family:monospace;font-size:13px', oninput: e => { d.corp = e.target.value; } });
        corp.value = d.corp;
        const det = h('details', {}, h('summary', {}, 'textul documentului (avansat)'), corp,
          h('div', { class: 'sub' }, 'Câmpurile {{…}} se completează singure. Rând nou cu „# ” = titlu, „- ” = listă, {{linii}} = tabelul de produse.'));
        body.replaceChildren(
          h('h2', {}, (TIPURI[d.tip] || 'document') + (d.campuri.nr ? ' ' + d.campuri.nr : '')),
          h('div', { class: 'sub' }, sab ? 'șablon: ' + sab.nume : 'șablon șters, textul e păstrat în document'),
          field('titlu (și numele fișierului)', tit), field('client', sel),
          c ? h('div', { class: 'sub' }, [c.firma, c.oras, c.tel, c.email].filter(Boolean).join(' · ')) : null,
          cust.length ? h('div', { class: 'dc-h' }, 'câmpuri') : null, ...cust,
          d.linii && (sab ? sab.linii : d.linii.length) ? h('div', { class: 'dc-h' }, 'produse') : null,
          ...(sab?.linii || d.linii.length ? [...lines, h('div', { class: 'dc-row' }, h('button', { class: 'btn', onclick: () => { d.linii.push({ den: '', cant: 1, pret: '' }); draw(); } }, '+ linie')), totEl] : []),
          det,
          d.pdf ? h('div', { class: 'dc-row' }, h('a', { class: 'btn', href: fileUrl(d.pdf, true), download: '' }, 'descarcă PDF-ul salvat'), h('span', { class: 'sub' }, d.pdf)) : null,
          h('div', { class: 'dc-row', style: 'margin-top:8px' },
            h('button', { class: 'btn acc', onclick: () => doSave() }, 'salvează'),
            h('button', { class: 'btn', onclick: preview }, 'previzualizare'),
            h('button', { class: 'btn', onclick: makePdf }, 'PDF'),
            h('button', { class: 'btn', onclick: close }, 'înapoi'),
            isNew && !saved ? null : h('button', { class: 'btn', onclick: del }, 'șterge')));
        upd();
      };
      const persist = async (extra) => {
        d.actualizat = Date.now(); delete d.nr_an;
        if (/^[A-Z]+-(\d{4})-/.test(d.campuri.nr || '')) d.nr_an = +RegExp.$1;
        const copy = JSON.parse(JSON.stringify(d));
        await A.update('documente', l => { const i = l.findIndex(x => x.id === d.id); if (i >= 0) l[i] = copy; else l.push(copy); });
        // ține minte valorile folosite (emitent, IBAN…) pentru documentele următoare
        const v = Object.fromEntries(Object.entries(d.campuri).filter(([k, x]) => k !== 'nr' && x));
        await A.update('setari', s => { s.valori = Object.assign(s.valori || {}, v); }).catch(() => {});
        saved = true;
      };
      const doSave = async quiet => {
        try { await persist(); if (!quiet) toast('document salvat'); return true; } catch (e) { fail(e); return false; }
      };
      const preview = () => {
        const f = h('iframe', { sandbox: '', srcdoc: htmlDoc(d), title: 'previzualizare' });
        const pv = h('div', { class: 'dc-prev' }, f, h('div', { class: 'dc-row' }, h('button', { class: 'btn acc', onclick: () => { pv.remove(); makePdf(); } }, 'fă PDF'), h('button', { class: 'btn', onclick: () => pv.remove() }, 'închide')));
        el.append(pv);
      };
      const makePdf = async () => {
        if (!await doSave(true)) return;
        const c = clientOf(d.clientId);
        const dir = '/Documents/Afaceri/' + (c ? slug(c.nume) : 'fara-client');
        const path = dir + '/' + slug(d.titlu || d.campuri.nr || d.tip) + '-' + iso(new Date()) + '.pdf';
        toast('fac PDF-ul…', 8000);
        try {
          await api('/afaceri/pdf', { json: { html: htmlDoc(d), path } });
          d.pdf = path; await doSave(true);
          draw();
          toast('PDF salvat în ' + dir, 4000);
          window.open(fileUrl(path), '_blank', 'noopener');
        } catch (e) { toast('PDF: ' + (e?.message || e), 5000); }
      };
      const del = async () => {
        if (!await confirmBox('ștergi documentul?', (d.titlu || 'document') + '. PDF-ul din fișiere rămâne.', 'șterge')) return;
        try { await A.update('documente', l => l.filter(x => x.id !== d.id)); close(); } catch (e) { fail(e); }
      };
      el.append(h('div', { class: 'dc-sheet' }, h('div', { class: 'dc-scroll' }, body)));
      draw();
    });
  }

  // ---------- șabloane ----------
  function templateForm(s) {
    const isNew = !s, f = s ? JSON.parse(JSON.stringify(s)) : { id: A.id(), tip: 'oferta', nume: '', corp: '# Titlu\n\nText pentru {{client.nume}}.\n', linii: false, implicit: {} };
    return dialog((box, close) => {
      const nume = input(f.nume), corp = h('textarea', { class: 'field', rows: 12, style: 'font-family:monospace;font-size:13px' }); corp.value = f.corp;
      const tip = h('select', { class: 'field' }, ...Object.entries(TIPURI).map(([k, n]) => h('option', { value: k, selected: k === f.tip }, n)));
      const li = h('input', { type: 'checkbox', checked: f.linii ? '' : null }); li.checked = !!f.linii;
      box.append(h('h3', {}, isNew ? 'șablon nou' : 'șablon'), h('div', { class: 'dc-form' }, field('nume', nume), field('tip', tip), h('label', {}, li, ' are tabel de produse ({{linii}}, total)'), field('text', corp),
        h('div', { class: 'sub' }, 'Câmpuri: {{client.nume}} {{client.firma}} {{client.tel}} {{client.email}} {{client.oras}} {{data}} {{total}} {{linii}}; orice alt {{nume}} devine un câmp de completat.')),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: async () => {
          if (!nume.value.trim()) { anim.shake(nume); return; }
          Object.assign(f, { nume: nume.value.trim(), tip: tip.value, corp: corp.value, linii: li.checked });
          try { await A.update('sabloane', l => { const i = l.findIndex(x => x.id === f.id); if (i >= 0) l[i] = f; else l.push(f); }); close(true); } catch (e) { fail(e); }
        } }, 'salvează'),
        isNew ? null : h('button', { class: 'btn', onclick: async () => { if (await confirmBox('ștergi șablonul?', f.nume + '. Documentele deja făcute rămân.', 'șterge')) { try { await A.update('sabloane', l => l.filter(x => x.id !== f.id)); close(true); } catch (e) { fail(e); } } } }, 'șterge'),
        h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
    });
  }

  // ---------- liste ----------
  const VIEWS = new Set();
  A.subscribe(() => VIEWS.forEach(f => f()));
  function drawDocs(st) {
    const all = (A.peek('documente') || []).slice().sort((a, b) => (b.creat || 0) - (a.creat || 0));
    st.chips.replaceChildren(...[['', 'toate'], ...Object.entries(TIPURI)].map(([k, n]) => h('button', { class: 'dc-chip' + (st.tip === k ? ' on' : ''), onclick: () => { st.tip = k; drawDocs(st); } }, n)));
    const q = fold(st.search.value.trim());
    const list = all.filter(d => (!st.tip || d.tip === st.tip) && (!q || fold([d.titlu, clientOf(d.clientId)?.nume, d.campuri?.nr].join(' ')).includes(q)));
    if (!all.length) st.list.replaceChildren(emptyState({ icon: 'documente', title: 'niciun document', text: 'Alege un client și un șablon: oferta, contractul sau factura se completează singure.', action: { label: 'document nou', run: () => start({}, st) }, color: 'var(--accent)' }));
    else if (!list.length) st.list.replaceChildren(h('p', { class: 'sub' }, 'Nimic nu se potrivește.'));
    else st.list.replaceChildren(...list.map(d => h('button', { class: 'item', onclick: () => start({ id: d.id }, st) },
      h('span', { class: 'sq alt', html: ic('documente', '') }),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, d.titlu || TIPURI[d.tip] || 'document'),
        h('div', { class: 't2' }, [TIPURI[d.tip], clientOf(d.clientId)?.nume, d.creat ? dShort(d.creat) : '', d.pdf ? 'PDF' : ''].filter(Boolean).join(' · '))))));
  }
  function drawTemplates(st) {
    const l = A.peek('sabloane') || [];
    st.sab.replaceChildren(...l.map(s => h('button', { class: 'item', onclick: async () => { if (await templateForm(s)) drawTemplates(st); } },
      h('span', { class: 'sq alt', html: ic('documente', '') }), h('span', { class: 'tx' }, h('div', { class: 't1' }, s.nume), h('div', { class: 't2' }, (TIPURI[s.tip] || s.tip) + (s.linii ? ' · cu tabel de produse' : ''))))),
      h('div', { class: 'dc-row', style: 'margin-top:12px' },
        h('button', { class: 'btn', onclick: async () => { if (await templateForm(null)) drawTemplates(st); } }, '+ șablon nou'),
        h('button', { class: 'btn', onclick: async () => {
          if (!await confirmBox('readaugi șabloanele implicite?', 'Cele care lipsesc se adaugă la loc; ale tale rămân neschimbate.', 'adaugă')) return;
          try { await A.update('sabloane', l2 => { for (const s of SABLOANE) if (!l2.some(x => x.id === s.id)) l2.push(JSON.parse(JSON.stringify(s))); }); } catch (e) { fail(e); }
        } }, 'adaugă implicitele lipsă')));
  }
  const paint = st => { drawDocs(st); drawTemplates(st); };

  register({
    id: 'documente', name: 'Documente', icon: 'documente', color: '#8a3ffc',
    build(el, st) {
      st.tip = '';
      st.search = h('input', { class: 'field', style: 'width:100%;box-sizing:border-box;min-height:44px', type: 'search', placeholder: 'caută titlu, client, număr…', oninput: () => drawDocs(st) });
      st.chips = h('div', { class: 'dc-chips' }); st.list = h('div'); st.sab = h('div', { class: 'dc-wrap' });
      const view = pivot('DOCUMENTE', [
        { title: 'documente', el: h('div', { class: 'dc-wrap' }, st.search, st.chips, st.list) },
        { title: 'șabloane', el: st.sab },
      ]);
      el.append(view, appbar([
        { icon: 'plus', label: 'document nou', run: () => start({}, st) },
        { icon: 'refresh', label: 'reîncarcă', run: () => loadAll(true).then(() => paint(st), e => toast(e.message, 4000)) },
      ]));
      VIEWS.add(() => paint(st));
    },
    async show(el, st, arg) {
      try { await loadAll(true); } catch (e) { st.list.replaceChildren(h('p', { class: 'sub' }, e.message)); return; }
      paint(st);
      if (arg && (arg.id || arg.nou || arg.clientId)) start(arg, st);
    },
  });
})();
