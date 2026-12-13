// Clienți — evidența clienților din suita Afaceri: listă, pași de făcut, pâlnie de vânzare.
// Datele stau în /.mozaic/afaceri/ și se citesc/scriu doar prin lib/afaceri.js.
(() => {
  const A = window.Afaceri;
  Object.assign(P, {
    clienti: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.6 3.5 5.5"/>',
  });
  const STAGES = [
    { id: 'interesat', n: 'interesat', c: '#1ba1e2' },
    { id: 'oferta', n: 'ofertă', c: '#f0a30a' },
    { id: 'precomanda', n: 'precomandă', c: '#aa00ff' },
    { id: 'client', n: 'client', c: '#60a917' },
    { id: 'pierdut', n: 'pierdut', c: '#647687' },
  ];
  const STAGE = Object.fromEntries(STAGES.map(s => [s.id, s]));
  const stageOf = c => STAGE[c.stadiu] || STAGES[0];
  const DOCT = { oferta: 'ofertă', contract: 'contract', factura: 'factură', prezentare: 'prezentare' };

  // ---------- ajutoare ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parse(s)) === s;
  const daysTo = s => Math.round((parse(s) - parse(inDays(0))) / 864e5);
  const rel = n => n < -1 ? `întârziat ${-n} zile` : n === -1 ? 'întârziat o zi' : n === 0 ? 'azi' : n === 1 ? 'mâine' : `în ${n} zile`;
  const dShort = v => (typeof v === 'string' ? parse(v) : new Date(v)).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' });
  const num = v => { let s = String(v ?? '').replace(/[^\d.,-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const x = parseFloat(s); return isFinite(x) ? x : 0; };
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 });
  const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const byName = (a, b) => String(a.nume).localeCompare(String(b.nume), 'ro');
  const dueStep = c => c.stadiu !== 'pierdut' && c.urmatorulPas && validDate(c.urmatorulPas.t) ? daysTo(c.urmatorulPas.t) : null;
  const dueList = list => list.filter(c => dueStep(c) !== null && dueStep(c) <= 0).sort((a, b) => a.urmatorulPas.t.localeCompare(b.urmatorulPas.t) || byName(a, b));
  const settings = () => Object.assign({ tinta: 50000, masura: 'buc', moneda: '€', anuntat: {} }, A.peek('setari') || {});
  const money = n => fmt(n) + ' ' + settings().moneda;
  const units = c => c.bucati > 0 ? c.bucati : 1;
  const blank = () => ({ id: A.id(), nume: '', firma: '', tel: '', email: '', oras: '', stadiu: 'interesat', valoare: 0, bucati: 1, etichete: [], note: [], urmatorulPas: null, creat: Date.now(), actualizat: Date.now() });

  const fail = e => toast('nu s-a salvat: ' + (e?.message || e), 4000);
  const edit = (id, fn) => A.update('clienti', list => {
    const c = list.find(x => x.id === id);
    if (!c) throw new Error('clientul nu mai există');
    fn(c); c.actualizat = Date.now();
  }).then(() => true, e => { fail(e); return false; });

  // ---------- CSS ----------
  document.head.append(h('style', {}, `
.cl-wrap { max-width: 900px; margin: 0 auto; padding-bottom: 20px; }
.cl-search { width: 100%; box-sizing: border-box; min-height: 44px; }
.cl-chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 10px 0; touch-action: pan-x; }
.cl-chip { flex: none; min-height: 38px; padding: 0 12px; background: var(--panel); border-bottom: 3px solid var(--c, transparent); font-size: 14px; color: inherit; white-space: nowrap; }
.cl-chip.on { background: var(--c, var(--accent)); color: #fff; }
.cl-wrap .item .sq { font-size: 21px; font-weight: 300; }
.cl-wrap .item .am { flex: none; font-size: 14px; text-align: right; white-space: nowrap; }
.cl-wrap .t2.late { color: #ff6a5a; }
.cl-wrap .t2.soon { color: var(--accent); }
.cl-h { font-size: 13px; opacity: .6; margin: 14px 0 6px; }
.cl-big { font-size: 40px; font-weight: 200; line-height: 1.1; }
.cl-big small { font-size: 15px; opacity: .65; margin-left: 6px; }
.cl-bar { height: 10px; background: rgba(128,128,128,.25); margin: 8px 0 4px; }
.cl-bar b { display: block; height: 100%; background: var(--accent); transition: width .5s; }
.cl-fun { display: grid; gap: 4px; margin-top: 8px; }
.cl-fun button { display: grid; grid-template-columns: 1fr auto auto; gap: 14px; align-items: center; min-height: 48px; padding: 0 14px; background: var(--panel); border-left: 5px solid var(--c); color: inherit; text-align: left; font-size: 17px; }
.cl-fun button span:last-child { font-size: 14px; opacity: .7; min-width: 90px; text-align: right; }
.cl-sheet { display: flex; flex-direction: column; height: 100%; background: var(--bg); }
.cl-scroll { flex: 1; overflow-y: auto; padding: 34px 20px 30px; }
.cl-in { max-width: 700px; margin: 0 auto; display: grid; gap: 8px; }
.cl-in h2 { margin: 0; font-size: 34px; font-weight: 200; overflow-wrap: anywhere; }
.cl-info { display: flex; flex-wrap: wrap; gap: 8px; }
.cl-info a, .cl-info span { padding: 8px 12px; background: var(--panel); color: inherit; text-decoration: none; font-size: 15px; overflow-wrap: anywhere; min-width: 0; }
.cl-stages { display: flex; flex-wrap: wrap; gap: 6px; }
.cl-step { background: var(--panel); border-left: 4px solid var(--accent); padding: 10px 12px; display: grid; gap: 8px; }
.cl-step.late { border-left-color: #ff6a5a; }
.cl-row { display: flex; flex-wrap: wrap; gap: 8px; }
.cl-row .btn { min-width: 0; padding: 8px 14px; min-height: 42px; font-size: 14px; }
.cl-note { display: flex; gap: 10px; border-bottom: 1px solid rgba(128,128,128,.2); padding: 6px 0; }
.cl-note div { flex: 1; min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
.cl-note small { display: block; opacity: .55; font-size: 12px; }
.cl-note button { flex: none; width: 40px; color: var(--sub); font-size: 20px; }
.cl-form { display: grid; gap: 10px; max-height: 66vh; overflow-y: auto; }
.cl-form label { font-size: 12px; opacity: .65; display: block; margin-bottom: 3px; }
.cl-form .field, .cl-in textarea.field, .cl-in input.field { width: 100%; box-sizing: border-box; min-height: 44px; }
.cl-f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cl-f2 > div { min-width: 0; }
`));

  // ---------- formulare ----------
  const field = (label, el) => h('div', {}, h('label', {}, label), el);
  const input = (value, attrs = {}) => h('input', { class: 'field', value: value ?? '', ...attrs });
  const select = (value, opts) => h('select', { class: 'field' }, ...opts.map(([v, n]) => h('option', { value: v, selected: v === value }, n)));
  const buttons = (ok, run, close) => h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: run }, ok), h('button', { class: 'btn', onclick: () => close(null) }, 'anulează'));

  function form(client) {
    const isNew = !client, f = client || blank();
    return dialog((box, close) => {
      const nume = input(f.nume, { placeholder: 'nume și prenume', autocapitalize: 'words' });
      const firma = input(f.firma), tel = input(f.tel, { type: 'tel' }), email = input(f.email, { type: 'email', autocapitalize: 'none' });
      const oras = input(f.oras), val = input(f.valoare || '', { inputmode: 'decimal', placeholder: '0' });
      const buc = input(f.bucati || 1, { type: 'number', min: 1, inputmode: 'numeric' });
      const tags = input((f.etichete || []).join(', '), { placeholder: 'ex. târg, prieten, firmă mică' });
      const st = select(f.stadiu, STAGES.map(s => [s.id, s.n]));
      let busy = false;
      box.append(h('h3', {}, isNew ? 'client nou' : 'editează'), h('div', { class: 'cl-form' },
        field('nume', nume), field('firmă', firma),
        h('div', { class: 'cl-f2' }, field('telefon', tel), field('oraș', oras)),
        field('email', email),
        h('div', { class: 'cl-f2' }, field('valoare (' + settings().moneda + ')', val), field('bucăți', buc)),
        field('stadiu', st), field('etichete (cu virgulă)', tags)),
        buttons('salvează', async () => {
          if (!nume.value.trim() && !firma.value.trim()) { anim.shake(nume); nume.focus(); return; }
          if (busy) return; busy = true;
          const v = {
            nume: nume.value.trim() || firma.value.trim(), firma: firma.value.trim(), tel: tel.value.trim(), email: email.value.trim(), oras: oras.value.trim(),
            valoare: num(val.value), bucati: Math.max(1, parseInt(buc.value) || 1), stadiu: st.value,
            etichete: tags.value.split(',').map(x => x.trim()).filter(Boolean),
          };
          const ok = isNew
            ? await A.update('clienti', l => { l.push({ ...f, ...v }); }).then(() => true, e => { fail(e); return false; })
            : await edit(f.id, c => Object.assign(c, v));
          busy = false;
          if (ok) close(f.id);
        }, close));
      if (isNew) setTimeout(() => nume.focus(), 80);
    });
  }

  function stepForm(c) {
    return dialog((box, close) => {
      const tx = input(c.urmatorulPas?.text, { placeholder: 'ex. sună pentru confirmare', autocapitalize: 'sentences' });
      const dt = input(c.urmatorulPas?.t || inDays(1), { type: 'date' });
      box.append(h('h3', {}, 'următorul pas'), h('div', { class: 'cl-form' }, field('ce ai de făcut', tx), field('când', dt),
        h('div', { class: 'cl-row' }, ...[['azi', 0], ['mâine', 1], ['în 3 zile', 3], ['într-o săptămână', 7]].map(([n, d]) => h('button', { class: 'cl-chip', onclick: () => { dt.value = inDays(d); } }, n)))),
        buttons('salvează', async () => {
          if (!tx.value.trim()) { anim.shake(tx); tx.focus(); return; }
          if (!validDate(dt.value)) { anim.shake(dt); return; }
          if (await edit(c.id, x => { x.urmatorulPas = { t: dt.value, text: tx.value.trim() }; })) close(true);
        }, close));
      setTimeout(() => tx.focus(), 80);
    });
  }
  // pasul bifat rămâne în note, ca istoric
  const stepDone = c => edit(c.id, x => {
    if (!x.urmatorulPas) return;
    (x.note = x.note || []).push({ t: Date.now(), text: '✓ ' + x.urmatorulPas.text });
    x.urmatorulPas = null;
  });

  // ---------- fișa clientului ----------
  function card(id) {
    layer((el, close) => {
      const inner = h('div', { class: 'cl-in' });
      const noteIn = h('textarea', { class: 'field', rows: 2, placeholder: 'notă nouă…' });
      let docs = [], docsErr = '';
      const addNote = async () => {
        const text = noteIn.value.trim(); if (!text) { anim.shake(noteIn); return; }
        noteIn.value = '';
        if (!await edit(id, x => { (x.note = x.note || []).push({ t: Date.now(), text }); })) noteIn.value = text;
      };
      const openDocs = arg => { if (!APPS.documente) { toast('aplicația Documente vine la pasul următor'); return; } openApp('documente', arg); };
      const draw = () => {
        const c = (A.peek('clienti') || []).find(x => x.id === id);
        if (!c) { inner.replaceChildren(h('p', { class: 'sub' }, 'Clientul nu mai există.')); return; }
        const n = c.urmatorulPas && validDate(c.urmatorulPas.t) ? daysTo(c.urmatorulPas.t) : null;
        const mine = docs.filter(d => d.clientId === id).sort((a, b) => (b.creat || 0) - (a.creat || 0));
        const notesList = (c.note || []).slice().sort((a, b) => b.t - a.t);
        inner.replaceChildren(
          h('h2', {}, c.nume),
          h('div', { class: 'sub' }, [c.firma, c.oras, c.valoare ? money(c.valoare) : '', units(c) > 1 ? units(c) + ' buc.' : ''].filter(Boolean).join(' · ') || 'fără alte date'),
          h('div', { class: 'cl-info' },
            c.tel ? h('a', { href: 'tel:' + c.tel.replace(/[^\d+*#]/g, '') }, '☎ ' + c.tel) : null,
            c.email ? h('a', { href: 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') }, '✉ ' + c.email) : null,
            ...(c.etichete || []).map(t => h('span', {}, '# ' + t))),
          h('div', { class: 'cl-h' }, 'stadiu'),
          h('div', { class: 'cl-stages' }, ...STAGES.map(s => h('button', { class: 'cl-chip' + (stageOf(c).id === s.id ? ' on' : ''), style: '--c:' + s.c, onclick: () => { if (c.stadiu !== s.id) edit(id, x => { x.stadiu = s.id; }); } }, s.n))),
          h('div', { class: 'cl-h' }, 'următorul pas'),
          c.urmatorulPas
            ? h('div', { class: 'cl-step' + (n < 0 ? ' late' : '') },
              h('div', {}, c.urmatorulPas.text), h('div', { class: 'sub' }, n === null ? String(c.urmatorulPas.t || '') : rel(n) + ' · ' + dShort(c.urmatorulPas.t)),
              h('div', { class: 'cl-row' }, h('button', { class: 'btn acc', onclick: () => stepDone(c) }, 'făcut'), h('button', { class: 'btn', onclick: () => stepForm(c) }, 'schimbă'),
                h('button', { class: 'btn', onclick: () => edit(id, x => { x.urmatorulPas = null; }) }, 'renunță')))
            : h('div', { class: 'cl-row' }, h('button', { class: 'btn', onclick: () => stepForm(c) }, '+ adaugă pas')),
          h('div', { class: 'cl-h' }, 'note'),
          noteIn,
          h('div', { class: 'cl-row' }, h('button', { class: 'btn', onclick: addNote }, 'adaugă nota')),
          ...notesList.map(nt => h('div', { class: 'cl-note' }, h('div', {}, h('small', {}, new Date(nt.t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })), nt.text),
            h('button', { 'aria-label': 'șterge nota', onclick: async () => { if (await confirmBox('ștergi nota?', String(nt.text).slice(0, 120), 'șterge')) edit(id, x => { x.note = (x.note || []).filter(y => !(y.t === nt.t && y.text === nt.text)); }); } }, '×'))),
          h('div', { class: 'cl-h' }, 'documente'),
          docsErr ? h('div', { class: 'sub' }, docsErr) : null,
          ...mine.map(d => h('button', { class: 'item', onclick: () => openDocs({ id: d.id }) }, h('span', { class: 'sq alt', html: ic('file', '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, d.titlu || DOCT[d.tip] || 'document'), h('div', { class: 't2' }, (DOCT[d.tip] || d.tip || '') + (d.creat ? ' · ' + dShort(d.creat) : ''))))),
          h('div', { class: 'cl-row' }, h('button', { class: 'btn', onclick: () => openDocs({ clientId: id, nou: true }) }, '+ document nou')),
          h('div', { class: 'cl-h' }, ' '),
          h('div', { class: 'cl-row' },
            h('button', { class: 'btn', onclick: close }, 'înapoi'),
            h('button', { class: 'btn', onclick: () => form(c) }, 'editează'),
            h('button', { class: 'btn', onclick: async () => {
              if (!await confirmBox('ștergi „' + c.nume + '”?', 'Se șterg datele și notele lui. Documentele făcute rămân.', 'șterge')) return;
              A.update('clienti', l => l.filter(x => x.id !== id)).then(close, fail);
            } }, 'șterge')));
      };
      const live = name => { if (el.isConnected && name === 'clienti') draw(); };
      CARDS.add(live); el._onclose = () => CARDS.delete(live);
      el.append(h('div', { class: 'cl-sheet' }, h('div', { class: 'cl-scroll' }, inner)));
      draw();
      A.load('documente', true).then(d => { docs = d; }, e => { docsErr = e.message; }).then(draw);
    });
  }
  const CARDS = new Set(), VIEWS = new Set();
  A.subscribe(name => { CARDS.forEach(f => f(name)); VIEWS.forEach(f => f(name)); });

  // ---------- listele ----------
  function rowOf(c, mode) {
    const s = stageOf(c), n = dueStep(c);
    const sub = mode === 'todo' ? `${rel(n)} · ${c.urmatorulPas.text}` : [s.n, c.firma, c.oras].filter(Boolean).join(' · ');
    const open = () => card(c.id);
    return h('div', { class: 'item', role: 'button', tabindex: '0', onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); } },
      h('span', { class: 'sq', style: { background: s.c } }, (String(c.nume)[0] || '?').toUpperCase()),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, c.nume), h('div', { class: 't2' + (mode === 'todo' ? (n < 0 ? ' late' : ' soon') : '') }, sub)),
      mode === 'todo'
        ? h('button', { class: 'btn', style: { minWidth: '0', padding: '8px 12px' }, 'aria-label': 'făcut: ' + c.nume, onclick: e => { e.stopPropagation(); stepDone(c); } }, '✓')
        : h('span', { class: 'am' }, c.valoare ? money(c.valoare) : ''));
  }

  function drawList(st) {
    const all = A.peek('clienti') || [];
    st.chips.replaceChildren(...[{ id: '', n: 'toți' }, ...STAGES].map(s => h('button', { class: 'cl-chip' + (st.stage === s.id ? ' on' : ''), style: s.c ? '--c:' + s.c : null, onclick: () => { st.stage = s.id; drawList(st); } },
      s.n + ' ' + (s.id ? all.filter(c => stageOf(c).id === s.id).length : all.length))));
    const q = fold(st.search.value.trim());
    const list = all.filter(c => (!st.stage || stageOf(c).id === st.stage) && (!q || fold([c.nume, c.firma, c.tel, c.email, c.oras, ...(c.etichete || [])].join(' ')).includes(q))).sort(byName);
    if (!all.length) st.list.replaceChildren(emptyState({ icon: 'clienti', title: 'niciun client', text: 'Adaugă primul om interesat sau importă o listă CSV din bara de jos.', action: { label: 'adaugă client', run: () => newClient() }, color: 'var(--accent)' }));
    else if (!list.length) st.list.replaceChildren(h('p', { class: 'sub' }, 'Nimic nu se potrivește.'));
    else st.list.replaceChildren(...list.map(c => rowOf(c)));
  }
  function drawTodo(st) {
    const all = A.peek('clienti') || [], due = dueList(all);
    const next = all.filter(c => dueStep(c) > 0).sort((a, b) => a.urmatorulPas.t.localeCompare(b.urmatorulPas.t)).slice(0, 8);
    const kids = [];
    if (due.length) kids.push(...due.map(c => rowOf(c, 'todo')));
    else kids.push(emptyState({ icon: 'clienti', title: 'nimic de făcut azi', text: 'Aici apar clienții cu un pas scadent sau întârziat.', color: 'var(--accent)' }));
    if (next.length) kids.push(h('div', { class: 'cl-h' }, 'urmează'), ...next.map(c => rowOf(c, 'todo')));
    st.todo.replaceChildren(...kids);
  }
  function drawFunnel(st) {
    const all = A.peek('clienti') || [], s = settings();
    const won = all.filter(c => c.stadiu === 'precomanda' || c.stadiu === 'client');
    const done = won.reduce((t, c) => t + (s.masura === 'val' ? (c.valoare || 0) : units(c)), 0);
    const pct = s.tinta > 0 ? done / s.tinta * 100 : 0;
    const unit = s.masura === 'val' ? s.moneda : 'bucăți';
    st.funnel.replaceChildren(
      h('div', { class: 'cl-h' }, 'precomenzi (precomandă + client)'),
      h('div', { class: 'cl-big' }, fmt(done), h('small', {}, 'din ' + fmt(s.tinta) + ' ' + unit)),
      h('div', { class: 'cl-bar' }, h('b', { style: { width: Math.min(100, pct) + '%' } })),
      h('div', { class: 'sub' }, (pct > 0 && pct < 0.1 ? 'sub 0,1' : fmt(Math.round(pct * 10) / 10)) + '% din țintă' + (done < s.tinta ? ' · mai sunt ' + fmt(s.tinta - done) : ' · atinsă!')),
      h('div', { class: 'cl-row', style: { marginTop: '10px' } }, h('button', { class: 'btn', onclick: targetForm }, 'schimbă ținta')),
      h('div', { class: 'cl-h' }, 'pâlnia'),
      h('div', { class: 'cl-fun' }, ...STAGES.map(g => {
        const l = all.filter(c => stageOf(c).id === g.id);
        return h('button', { style: '--c:' + g.c, onclick: () => { st.stage = g.id; st.search.value = ''; drawList(st); st.pages.go(0); } },
          h('span', {}, g.n), h('span', {}, String(l.length)), h('span', {}, money(l.reduce((t, c) => t + (c.valoare || 0), 0))));
      })));
  }
  function paint(st) { drawList(st); drawTodo(st); drawFunnel(st); }

  function targetForm() {
    dialog((box, close) => {
      const s = settings();
      const t = input(s.tinta, { inputmode: 'decimal' });
      const m = select(s.masura, [['buc', 'bucăți precomandate'], ['val', 'valoare în bani']]);
      const mo = select(s.moneda, [['€', '€'], ['lei', 'lei'], ['$', '$']]);
      box.append(h('h3', {}, 'ținta de precomenzi'), h('div', { class: 'cl-form' }, field('ținta', t), field('se numără', m), field('moneda valorilor', mo)),
        buttons('salvează', async () => {
          if (!(num(t.value) > 0)) { anim.shake(t); return; }
          try { await A.update('setari', d => { Object.assign(d, { tinta: num(t.value), masura: m.value, moneda: mo.value }); }); close(true); } catch (e) { fail(e); }
        }, close));
    });
  }

  async function newClient() {
    const id = await form(null);
    if (id) setTimeout(() => card(id), 60);
  }

  // ---------- CSV ----------
  const COLS = ['id', 'nume', 'firma', 'telefon', 'email', 'oras', 'stadiu', 'valoare', 'bucati', 'etichete', 'pas_data', 'pas_text', 'note'];
  function csvCell(v) {
    let s = String(v ?? '');
    if (/^[=@\t\r]|^[+-](?![\d\s(])/.test(s)) s = "'" + s;   // să nu fie luat drept formulă în Excel
    return /[";,\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  const toCsv = list => [COLS, ...list.map(c => [c.id, c.nume, c.firma, c.tel, c.email, c.oras, c.stadiu, c.valoare || 0, units(c), (c.etichete || []).join(', '),
    c.urmatorulPas?.t || '', c.urmatorulPas?.text || '', (c.note || []).map(n => iso(new Date(n.t)) + ': ' + n.text).join(' | ')])]
    .map(r => r.map(csvCell).join(';')).join('\r\n');
  function fromCsv(text) {
    text = text.replace(/^﻿/, '');
    const head = text.slice(0, text.indexOf('\n') + 1 || text.length);
    const sep = [';', '\t', ','].map(s => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && !cell) q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  const ALIAS = { id: 'id', nume: 'nume', name: 'nume', 'nume si prenume': 'nume', firma: 'firma', companie: 'firma', company: 'firma', telefon: 'tel', tel: 'tel', phone: 'tel', email: 'email', 'e-mail': 'email', mail: 'email', oras: 'oras', localitate: 'oras', city: 'oras', stadiu: 'stadiu', status: 'stadiu', valoare: 'valoare', suma: 'valoare', bucati: 'bucati', cantitate: 'bucati', etichete: 'etichete', tags: 'etichete', pas_data: 'pasT', pas_text: 'pasText', note: 'note', nota: 'note', observatii: 'note' };
  function readRows(rows) {
    const keys = (rows[0] || []).map(x => ALIAS[fold(x.trim())]);
    if (!keys.includes('nume') && !keys.includes('firma')) throw new Error('prima linie trebuie să aibă coloana „nume” sau „firma”');
    return rows.slice(1).map(r => {
      const o = {};
      keys.forEach((k, i) => { const v = (r[i] || '').trim().replace(/^'(?=[=+\-@])/, ''); if (k && v) o[k] = v; });
      return o;
    }).filter(o => o.nume || o.firma);
  }
  // adaugă clienții noi; pe cei găsiți (id, email, telefon sau nume + firmă) îi completează cu ce vine nevid
  function merge(list, rows) {
    const digits = s => String(s || '').replace(/\D/g, '');
    let nou = 0, vechi = 0;
    for (const o of rows) {
      const name = fold(o.nume || o.firma);
      let c = (o.id && list.find(x => x.id === o.id))
        || (o.email && list.find(x => fold(x.email) === fold(o.email)))
        || (digits(o.tel).length > 5 && list.find(x => digits(x.tel) === digits(o.tel)))
        || list.find(x => fold(x.nume) === name && fold(x.firma) === fold(o.firma));
      if (c) vechi++; else { c = blank(); c.nume = o.nume || o.firma; list.push(c); nou++; }
      for (const k of ['nume', 'firma', 'tel', 'email', 'oras']) if (o[k]) c[k] = o[k];
      const s = o.stadiu && STAGES.find(x => x.id === fold(o.stadiu) || fold(x.n) === fold(o.stadiu));
      if (s) c.stadiu = s.id;
      if (o.valoare) c.valoare = num(o.valoare);
      if (o.bucati) c.bucati = Math.max(1, Math.round(num(o.bucati)));
      if (o.etichete) c.etichete = [...new Set([...(c.etichete || []), ...o.etichete.split(',').map(x => x.trim()).filter(Boolean)])];
      if (o.pasText) c.urmatorulPas = { t: validDate(o.pasT) ? o.pasT : inDays(0), text: o.pasText };
      if (o.note) for (const part of o.note.split(' | ')) {
        const m = /^(\d{4}-\d{2}-\d{2}): ([\s\S]*)$/.exec(part), text = (m ? m[2] : part).trim();
        c.note = c.note || [];
        if (text && !c.note.some(n => n.text === text)) c.note.push({ t: m ? parse(m[1]).getTime() + 432e5 : Date.now(), text });
      }
      c.actualizat = Date.now();
    }
    return { nou, vechi };
  }
  function importCsv() {
    const inp = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', style: { display: 'none' } });
    inp.onchange = async () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      try {
        if (f.size > 2e6) throw new Error('fișierul e prea mare (maxim 2 MB)');
        const rows = readRows(fromCsv(await f.text()));
        if (!rows.length) throw new Error('nu am găsit niciun client în fișier');
        const p = merge(JSON.parse(JSON.stringify(await A.load('clienti', true))), rows);
        if (!await confirmBox('importi ' + f.name + '?', `${p.nou} clienți noi, ${p.vechi} actualizați.`, 'importă')) return;
        await A.update('clienti', l => { merge(l, rows); });
        toast('import gata: ' + p.nou + ' noi, ' + p.vechi + ' actualizați', 3500);
      } catch (e) { toast('import: ' + e.message, 4500); }
    };
    document.body.append(inp); inp.click();
  }
  async function exportCsv() {
    try {
      const list = await A.load('clienti', true);
      if (!list.length) { toast('nu ai clienți de exportat'); return; }
      const url = URL.createObjectURL(new Blob(['﻿' + toCsv(list.slice().sort(byName))], { type: 'text/csv;charset=utf-8' }));
      const a = h('a', { href: url, download: 'clienti-' + inDays(0) + '.csv' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast(list.length + ' clienți exportați în CSV');
    } catch (e) { toast('export: ' + e.message, 4000); }
  }

  // ---------- reamintiri (cât timp Mozaic e deschis; la 07:30 serverul trimite și el, vezi afaceriReminder în mods/asistent.js) ----------
  async function remind() {
    try { if (!ME || !unlocked) return; } catch { return; }
    try {
      const due = dueList(await A.load('clienti'));
      const s = await A.load('setari');
      const key = c => c.id + '@' + c.urmatorulPas.t;
      const fresh = due.filter(c => !(s.anuntat || {})[key(c)]);
      if (!fresh.length) return;
      await A.update('setari', d => { d.anuntat = Object.fromEntries(due.filter(c => (d.anuntat || {})[key(c)] || fresh.includes(c)).map(c => [key(c), 1])); });
      notify(fresh.length === 1 ? 'Clienți: ' + fresh[0].nume : `Clienți: ${fresh.length} pași de făcut`,
        fresh.slice(0, 3).map(c => (fresh.length > 1 ? c.nume + ': ' : '') + c.urmatorulPas.text).join(' · '));
    } catch (e) { console.warn('clienți:', e.message); }
  }
  setTimeout(remind, 7000);
  setInterval(remind, 3600e3);

  // ---------- placa și aplicația ----------
  const load = force => Promise.all([A.load('clienti', force), A.load('setari', force)]);

  function liveTile(L) {
    L.hasBack = false;
    const draw = () => {
      const all = A.peek('clienti'); if (!all) return;
      const due = dueList(all);
      L.tile.querySelector('.badge').textContent = due.length || '';
      if (L.size === 's') return;
      const w = h('div', { style: { width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px 28px', textAlign: 'left', overflow: 'hidden' } });
      w.append(h('div', { class: 'big', style: { fontSize: '32px' } }, String(all.length)), h('div', { class: 'small' }, all.length === 1 ? 'client' : 'clienți'),
        ...due.slice(0, L.size === 'm' ? 1 : 3).map(c => h('div', { class: 'small', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, c.nume + ': ' + c.urmatorulPas.text)));
      L.front.replaceChildren(w);
    };
    if (!L._sub) { L._sub = draw; VIEWS.add(() => { if (L.tile.isConnected) draw(); }); }
    load().then(draw).catch(() => {});
  }

  register({
    id: 'clienti', name: 'Clienți', icon: 'clienti', color: '#1e5aa8',
    build(el, st) {
      st.stage = '';
      st.search = h('input', { class: 'field cl-search', type: 'search', placeholder: 'caută nume, firmă, telefon, oraș…', oninput: () => drawList(st) });
      st.chips = h('div', { class: 'cl-chips' });
      st.list = h('div'); st.todo = h('div', { class: 'cl-wrap' }); st.funnel = h('div', { class: 'cl-wrap' });
      const view = pivot('CLIENȚI', [
        { title: 'toți', el: h('div', { class: 'cl-wrap' }, st.search, st.chips, st.list) },
        { title: 'de făcut', el: st.todo },
        { title: 'pâlnie', el: st.funnel },
      ]);
      st.pages = view.querySelector('.pv-pages');
      el.append(view, appbar([
        { icon: 'plus', label: 'adaugă', run: newClient },
        { icon: 'upload', label: 'import CSV', run: importCsv },
        { icon: 'download', label: 'export CSV', run: exportCsv },
        { icon: 'refresh', label: 'reîncarcă', run: () => load(true).then(() => paint(st), e => toast(e.message, 4000)) },
      ]));
      VIEWS.add(() => paint(st));
    },
    async show(el, st, arg) {
      try { await load(true); } catch (e) { st.list.replaceChildren(h('p', { class: 'sub' }, e.message)); return; }
      paint(st); remind();
      if (arg && arg.id) card(arg.id);
    },
    live: liveTile,
  });
})();
