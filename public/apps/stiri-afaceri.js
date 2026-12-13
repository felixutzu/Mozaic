// Radar afaceri — teme urmărite și rezumatele zilnice cu linkuri (suita Afaceri).
// Datele: /.mozaic/afaceri/radar.json. Strângerea o face o rutină a Asistentului (zilnic la 07:30, modele gratuite),
// creată singură la prima deschidere. Aplicația doar citește rezumatele și gestionează temele.
(() => {
  const A = window.Afaceri;
  Object.assign(P, {
    'stiri-afaceri': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  });
  const MARK = '[radar-afaceri]';
  const TEME = ['piața de telefoane personalizate / modulare', 'prețuri componente telefoane', 'noutăți modele AI pe telefon', 'concurenți precomenzi hardware'];
  const INSTR = MARK + ' Radar de știri pentru afacerea utilizatorului (un telefon personalizat cu AI, vândut prin precomenzi). ' +
    '1) Apelează afaceri(actiune="radar_teme") ca să vezi temele active. ' +
    '2) Pentru fiecare temă caută pe web cu cauta_web (1–2 căutări, informații recente, ultimele zile/săptămâni) și, doar dacă e nevoie, citește o pagină cu citeste_pagina. Alege 3–5 puncte NOI și relevante, fiecare cu link real luat exact din rezultate (nu inventa linkuri). ' +
    '3) Pentru fiecare temă apelează afaceri(actiune="radar_adauga", tema=<id>, puncte=[{titlu: titlu scurt în română, url, de_ce: o frază despre de ce contează}]). Dublurile din ultimele 7 zile se resping singure; dacă tot nu găsești nimic nou, treci peste temă. ' +
    '4) Răspunsul final: 2–3 rânduri cu cele mai importante titluri găsite azi, fără markdown. Nu scrie fișiere direct, folosește doar unealta afaceri.';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayName = t => {
    const s = typeof t === 'number' ? iso(new Date(t)) : String(t || '');
    const d0 = new Date(); const n = Math.round((new Date(iso(d0) + 'T00:00:00') - new Date(s + 'T00:00:00')) / 864e5);
    if (n === 0) return 'azi'; if (n === 1) return 'ieri';
    const d = new Date(s + 'T00:00:00'); return isNaN(d) ? s : d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  const dayKey = t => typeof t === 'number' ? iso(new Date(t)) : String(t || '');
  const fail = e => toast('nu s-a salvat: ' + (e?.message || e), 4000);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const sj = async (p, body) => api('/asistent' + p, body ? { json: body } : {});

  document.head.append(h('style', {}, `
.rd-wrap { max-width: 800px; margin: 0 auto; padding-bottom: 20px; }
.rd-day { font-size: 13px; opacity: .65; margin: 18px 0 4px; text-transform: capitalize; }
.rd-theme { font-size: 17px; margin: 10px 0 4px; font-weight: 600; }
.rd-pt { display: block; background: var(--panel); border-left: 4px solid var(--accent); padding: 10px 12px; margin: 4px 0; color: inherit; text-decoration: none; }
.rd-pt b { display: block; font-weight: 600; overflow-wrap: anywhere; }
.rd-pt span { display: block; font-size: 14px; opacity: .8; margin-top: 2px; }
.rd-pt small { display: block; font-size: 12px; opacity: .5; margin-top: 3px; }
.rd-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
.rd-row .btn { min-width: 0; padding: 8px 14px; min-height: 42px; font-size: 14px; }
.rd-theme-row { display: flex; align-items: center; gap: 10px; background: var(--panel); padding: 8px 12px; margin: 4px 0; min-height: 52px; }
.rd-theme-row .tx { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.rd-theme-row.off .tx { opacity: .45; }
.rd-theme-row button.x { flex: none; width: 40px; min-height: 40px; color: var(--sub); font-size: 20px; }
.rd-tg { flex: none; width: 46px; height: 26px; border: 2px solid var(--fg); background: none; position: relative; padding: 0; min-height: 0; }
.rd-tg::after { content: ''; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; background: var(--fg); transition: left .15s; }
.rd-tg.on { background: var(--accent); border-color: var(--accent); }
.rd-tg.on::after { left: 23px; background: #fff; }
.rd-st { font-size: 13px; opacity: .7; margin: 6px 0; }
`));

  let routine = null, routineErr = '';
  async function ensureRoutine() {
    try {
      const l = (await sj('/rutine')).rutine || [];
      routine = l.find(r => String(r.instructiuni || '').startsWith(MARK)) || null;
      if (!routine) {
        const r = await sj('/rutina', { action: 'salveaza', nume: 'Radar afaceri', cand: { tip: 'zilnic', ora: '07:30', zile: [] }, instructiuni: INSTR, notifica: 'mereu', gratuit: true });
        routine = (r.rutine || []).find(x => String(x.instructiuni || '').startsWith(MARK)) || null;
      }
      routineErr = '';
    } catch (e) { routineErr = e.message || String(e); }
  }

  async function loadRadar(force) {
    const r = await A.load('radar', force);
    if (!r.initiat && !r.teme.length) {
      await A.update('radar', d => { if (!d.initiat && !d.teme.length) { d.teme = TEME.map((text, i) => ({ id: 't' + (i + 1), text, activ: true })); d.initiat = true; } });
    } else if (!r.initiat) await A.update('radar', d => { d.initiat = true; });
    return A.peek('radar');
  }

  function drawNews(st) {
    const r = A.peek('radar') || { teme: [], rezumate: [] };
    const name = id => (r.teme.find(t => t.id === id) || { text: id }).text;
    const days = new Map();
    for (const z of r.rezumate.slice().reverse()) { const k = dayKey(z.t); if (!days.has(k)) days.set(k, []); days.get(k).push(z); }
    const kids = [];
    if (!days.size) kids.push(emptyState({ icon: 'stiri-afaceri', title: 'încă nimic strâns', text: 'Rutina rulează zilnic la 07:30. Poți s-o pornești acum din bara de jos, ca să vezi primele rezumate.', color: 'var(--accent)' }));
    for (const [k, list] of [...days].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14)) {
      kids.push(h('div', { class: 'rd-day' }, dayName(k)));
      for (const z of list) {
        kids.push(h('div', { class: 'rd-theme' }, name(z.tema)));
        for (const p of z.puncte || []) {
          const inner = [h('b', {}, p.titlu), p.de_ce ? h('span', {}, p.de_ce) : null, p.url ? h('small', {}, host(p.url)) : null];
          kids.push(/^https?:\/\//i.test(p.url || '') ? h('a', { class: 'rd-pt', href: p.url, target: '_blank', rel: 'noopener noreferrer' }, ...inner) : h('div', { class: 'rd-pt' }, ...inner));
        }
      }
    }
    st.news.replaceChildren(...kids);
  }

  function statusText() {
    if (routineErr) return 'Rutina automată nu a putut fi creată: ' + routineErr;
    if (!routine) return 'Se pregătește rutina…';
    const u = routine.ultima;
    return 'Rutina „' + routine.nume + '”: ' + (routine.cum || 'zilnic la 07:30') + (routine.activ ? '' : ' (oprită)') + (u ? ' · ultima rulare ' + new Date(u.t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (u.ok ? '' : ' · a eșuat') : ' · încă nu a rulat');
  }
  function drawThemes(st) {
    const r = A.peek('radar') || { teme: [] };
    const kids = r.teme.map(t => h('div', { class: 'rd-theme-row' + (t.activ === false ? ' off' : '') },
      h('button', { class: 'rd-tg' + (t.activ !== false ? ' on' : ''), 'aria-label': t.activ !== false ? 'oprește tema' : 'pornește tema', onclick: () => A.update('radar', d => { const x = d.teme.find(y => y.id === t.id); if (x) x.activ = x.activ === false; }).catch(fail) }),
      h('div', { class: 'tx' }, t.text),
      h('button', { class: 'x', 'aria-label': 'șterge tema', onclick: async () => { if (await confirmBox('ștergi tema?', t.text + '. Rezumatele vechi rămân.', 'șterge')) A.update('radar', d => { d.teme = d.teme.filter(y => y.id !== t.id); }).catch(fail); } }, '×')));
    if (!r.teme.length) kids.push(h('p', { class: 'sub' }, 'Nicio temă. Adaugă una ca să primești știri.'));
    st.themes.replaceChildren(h('div', { class: 'rd-row' }, h('button', { class: 'btn acc', onclick: addTheme }, '+ temă nouă')), ...kids,
      h('div', { class: 'rd-st' }, statusText()),
      routine ? h('div', { class: 'rd-row' }, h('button', { class: 'btn', onclick: () => runNow(st) }, 'adună știri acum'),
        h('button', { class: 'btn', onclick: async () => { try { routine = ((await sj('/rutina', { action: 'comuta', id: routine.id, activ: !routine.activ })).rutine || []).find(x => x.id === routine.id) || routine; drawThemes(st); } catch (e) { toast(e.message, 3500); } } }, routine.activ ? 'oprește rutina zilnică' : 'pornește rutina zilnică')) : null);
  }
  async function addTheme() {
    const text = await ask('ce temă urmărim?', '', 'adaugă');
    if (!text) return;
    try { await A.update('radar', d => { if (!d.teme.some(t => t.text.toLowerCase() === text.toLowerCase())) d.teme.push({ id: A.id(), text: text.slice(0, 120), activ: true }); }); } catch (e) { fail(e); }
  }
  async function runNow(st) {
    if (!routine) return;
    try { await sj('/rutina', { action: 'ruleaza', id: routine.id }); toast('caut știri… vine o notificare când e gata (1–3 minute)', 4500); } catch (e) { toast(e.message, 3500); }
  }

  const VIEWS = new Set();
  A.subscribe(name => { if (name === 'radar') VIEWS.forEach(f => f()); });

  register({
    id: 'stiri-afaceri', name: 'Radar afaceri', icon: 'stiri-afaceri', color: '#c4501c',
    build(el, st) {
      st.news = h('div', { class: 'rd-wrap' }); st.themes = h('div', { class: 'rd-wrap' });
      el.append(pivot('RADAR AFACERI', [{ title: 'știri', el: st.news }, { title: 'teme', el: st.themes }]),
        appbar([
          { icon: 'plus', label: 'temă nouă', run: addTheme },
          { icon: 'refresh', label: 'reîncarcă', run: async () => { try { await loadRadar(true); await ensureRoutine(); paint(st); } catch (e) { toast(e.message, 4000); } } },
        ]));
      VIEWS.add(() => paint(st));
    },
    async show(el, st) {
      try { await loadRadar(true); } catch (e) { st.news.replaceChildren(h('p', { class: 'sub' }, e.message)); return; }
      paint(st);
      await ensureRoutine(); drawThemes(st);
    },
  });
  const paint = st => { drawNews(st); drawThemes(st); };
})();
