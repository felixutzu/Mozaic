// Fabrica — aplicații construite singure de AI-uri, pe etape, cu teste. Aici vezi progresul, ideile și trimiți proiecte noi.
(() => {
  'use strict';
  P.fabrica = '<path d="M3 21V10l5 3V10l5 3V10l5 3V4h3v17z"/><path d="M7 17h2M12 17h2M17 17h2"/>';
  const css = `
.fb-list{display:flex;flex-direction:column;gap:10px;padding-bottom:30px}
.fb-card{background:rgba(255,255,255,.05);border-left:4px solid var(--c,var(--accent));padding:12px 14px;cursor:pointer;display:flex;flex-direction:column;gap:6px}
.light .fb-card{background:rgba(0,0,0,.04)}
.fb-card .t{display:flex;align-items:baseline;gap:8px}
.fb-card .t b{flex:1;font-size:19px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fb-card .t span{font-size:22px;font-weight:300}
.fb-card .s{font-size:13px;opacity:.7}
.fb-card .l{font-size:13px;opacity:.85;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fb-bar{height:6px;background:rgba(127,127,127,.25);position:relative;overflow:hidden}
.fb-bar i{position:absolute;inset:0 auto 0 0;background:var(--c,var(--accent));transition:width .6s}
.fb-card.on .fb-bar i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:fbsh 1.6s infinite}
@keyframes fbsh{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.fb-st{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 7px;background:rgba(127,127,127,.25)}
.fb-st.lucru,.fb-st.arhitect,.fb-st.final{background:var(--accent);color:#fff}.fb-st.gata{background:#00a300;color:#fff}.fb-st.ajutor{background:#e3a21a;color:#000}.fb-st.eroare{background:#e51400;color:#fff}
.fb-det{position:absolute;inset:0;background:var(--bg);z-index:30;overflow-y:auto;padding:40px 18px 40px;display:flex;flex-direction:column;gap:12px}
.fb-det h2{margin:0;font-size:30px;font-weight:300;line-height:1.1}
.fb-det .big{font-size:56px;font-weight:200;line-height:1}
.fb-acts{display:flex;flex-wrap:wrap;gap:8px}
.fb-acts .btn{min-width:0;padding:8px 14px;font-size:14px}
.fb-shot{max-width:220px;border:1px solid rgba(127,127,127,.35);align-self:flex-start}
.fb-et{display:flex;gap:10px;padding:6px 0;border-bottom:1px solid rgba(127,127,127,.18);font-size:14px}
.fb-et .n{width:26px;flex:none;opacity:.6}.fb-et .x{flex:1}.fb-et .x small{display:block;opacity:.6}
.fb-et.cur{color:var(--accent);font-weight:600}
.fb-log{font-size:13px;display:flex;flex-direction:column;gap:6px}
.fb-log div{border-left:3px solid rgba(127,127,127,.35);padding-left:8px;line-height:1.35}
.fb-log .bun{border-color:#00a300}.fb-log .rau,.fb-log .ajutor{border-color:#e51400}.fb-log .atentie,.fb-log .astept{border-color:#e3a21a}.fb-log .etapa{border-color:var(--accent);font-weight:600}
.fb-log time{opacity:.55;margin-right:6px;font-variant-numeric:tabular-nums}
.fb-help{background:rgba(227,162,26,.15);border-left:4px solid #e3a21a;padding:10px 12px;font-size:14px;line-height:1.4}
.fb-idea{background:rgba(255,255,255,.05);padding:12px 14px;display:flex;flex-direction:column;gap:6px}
.light .fb-idea{background:rgba(0,0,0,.04)}
.fb-idea .t{display:flex;gap:8px;align-items:baseline}.fb-idea .t b{flex:1;font-size:18px}.fb-idea .t span{font-size:20px;font-weight:300;color:var(--accent)}
.fb-idea p{margin:0;font-size:14px;opacity:.85;line-height:1.4}
.fb-chips{display:flex;flex-wrap:wrap;gap:6px;font-size:12px}.fb-chips span{background:rgba(127,127,127,.2);padding:2px 7px}
.fb-idea.done{opacity:.45}
.fb-form{display:flex;flex-direction:column;gap:10px;padding-bottom:30px}
.fb-form textarea{min-height:110px;resize:vertical;font:inherit}
.fb-tpl{display:flex;flex-wrap:wrap;gap:6px}.fb-tpl button{border:1px solid rgba(127,127,127,.45);padding:7px 10px;font-size:13px;background:none;color:inherit}
.fb-row{display:flex;align-items:center;gap:10px;font-size:14px}
.fb-sub{font-size:14px;opacity:.75;line-height:1.45;margin:0}`;
  document.head.append(h('style', {}, css));

  const STARI = { coada: 'în coadă', arhitect: 'planifică', lucru: 'construiește', final: 'verificare finală', gata: 'gata', pauza: 'pauză', ajutor: 'are nevoie de ajutor', eroare: 'eroare' };
  const TPL = [
    ['Foaie de calcul ca Excel', 'O foaie de calcul ca Excel: grilă cu coloane A–Z și rânduri, formule (=SUM, =AVERAGE, =MIN, =MAX, operații, referințe A1 și intervale A1:B5), formatare (bold, culori, aliniere, format număr/monedă), mai multe foi, sortare, export și import .xlsx și .csv.'],
    ['Editor de documente ca Word', 'Un editor de documente ca Word: text bogat (titluri, bold, italic, liste, aliniere, culori, tabele, imagini), mai multe documente salvate, căutare și înlocuire, număr de cuvinte, export .docx și PDF (tipărire).'],
    ['Facturi pentru firmă mică', 'Aplicație de facturare pentru o firmă mică din România: clienți, produse/servicii, facturi cu serie și număr, TVA, total în litere, PDF/tipărire, evidența încasărilor și rapoarte lunare.'],
    ['Buget personal', 'Buget personal: venituri și cheltuieli pe categorii, bugete lunare cu alerte, grafice, obiective de economisire, recurențe, export CSV.'],
    ['Prezentări ca PowerPoint', 'Editor de prezentări ca PowerPoint: slide-uri cu titlu, text, imagini, forme, teme, reordonare, mod prezentare pe tot ecranul cu tranziții, export PDF.'],
  ];
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'acum' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' z'; };
  const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const sub = p => p.stare === 'lucru' || p.stare === 'final' ? `etapa ${Math.min(p.etapa + 1, p.etape)}/${p.etape} · ${p.etapaTitlu}${p.runda ? ' · runda ' + p.runda : ''}` :
    p.stare === 'gata' ? `${p.publicat ? 'publicată' : 'de verificat, nepublicată'}${p.nota ? ' · nota ' + p.nota + '/10' : ''} · ${ago(p.updated)}` : p.stare === 'coada' ? 'așteaptă la rând' : p.stare === 'arhitect' ? 'arhitectul face planul' : p.etape ? `etapa ${Math.min(p.etapa + 1, p.etape)}/${p.etape}` : '';
  const act = (id, a, extra) => api('/fabrica/actiune', { json: { id, a, ...(extra || {}) } });

  async function openBuilt(appId) {
    if (!appId) return toast('încă nu e instalată nicio versiune');
    await window.MZCreatii?.reload();
    const aid = 'cr-' + appId;
    openApp(aid, { reload: true });
  }

  register({
    id: 'fabrica', name: 'Fabrica', icon: 'fabrica', color: '#d24726',
    build(el, st) {
      // --- lucrări ---
      st.list = h('div', { class: 'fb-list' });
      st.head = h('p', { class: 'fb-sub' });
      const workPage = h('div', {}, st.head, st.list);
      // --- idei ---
      st.ideas = h('div', { class: 'fb-list' });
      st.ideaInfo = h('p', { class: 'fb-sub' });
      st.pilot = h('input', { type: 'checkbox', onchange: async () => { try { await api('/fabrica/setari', { json: { autopilot: st.pilot.checked } }); toast(st.pilot.checked ? 'pilot automat pornit: când coada e goală, construiește cea mai bună idee' : 'pilot automat oprit'); } catch (e) { toast(e.message); } } });
      const genB = h('button', { class: 'btn acc', onclick: async () => {
        const directie = st.dir.value.trim(); localStorage.setItem('fb-directie', directie);
        try { await api('/fabrica/idei/genereaza', { json: { apps: Object.values(APPS).filter(a => !a.url).map(a => a.name), directie } }); toast('strategii lucrează (~3–5 minute)…'); st.ideaBusy = true; ideas(); } catch (e) { toast(e.message); }
      } }, 'găsește idei noi');
      // direcția: încotro să caute strategii (rămâne ținută minte pe telefon)
      st.dir = h('textarea', { class: 'field', rows: 3, placeholder: 'încotro să caute? ex. „aplicații care conving oamenii să precomande CUSTOM” — gol = alege strategul', style: { width: '100%', boxSizing: 'border-box', resize: 'vertical' } });
      st.dir.value = localStorage.getItem('fb-directie') || '';
      const DIRS = [
        ['precomenzi', 'aplicații care conving oamenii să precomande CUSTOM și îi țin implicați până la livrare'],
        ['demo wow', 'demonstrații care arată în 30 de secunde ce poate face un telefon care își face singur aplicațiile'],
        ['comunitate', 'unelte care transformă cumpărătorii CUSTOM într-o comunitate care creează și împarte aplicații'],
        ['operațiuni', 'unelte interne pentru a conduce businessul CUSTOM: producție, furnizori, costuri, comenzi, returnări'],
        ['date & piață', 'aplicații care adună date reale despre ce vor oamenii de la un telefon, ca să iau decizii de produs'],
        ['venit extra', 'aplicații care pot aduce bani separat de telefon: abonamente, servicii, vânzare către alte firme'],
      ];
      const chips = h('div', { class: 'fb-chips', style: { margin: '6px 0' } }, ...DIRS.map(([t, d]) => h('span', { style: { cursor: 'pointer' }, onclick: () => { st.dir.value = d; } }, t)));
      const ideaPage = h('div', {}, h('p', { class: 'fb-sub' }, 'Doi pași: trei strategi propun idei pentru businessul tău pe direcția aleasă, apoi un „partener de investiții” aruncă ce e banal și păstrează cele mai bune 8.'),
        st.dir, chips,
        h('div', { class: 'fb-row', style: { margin: '10px 0' } }, genB), h('label', { class: 'fb-row', style: { marginBottom: '10px' } }, st.pilot, 'pilot automat (construiește singură cea mai bună idee când nu are de lucru)'), st.ideaInfo, st.ideas);
      // --- nouă ---
      const idea = h('textarea', { class: 'field', placeholder: 'ce aplicație vrei? ex. o foaie de calcul ca Excel, cu formule și export .xlsx' });
      const det = h('textarea', { class: 'field', placeholder: 'detalii (opțional): funcții obligatorii, stil, pentru cine e…', style: { minHeight: '70px' } });
      const newPage = h('div', { class: 'fb-form' },
        h('p', { class: 'fb-sub' }, 'Fabrica face un plan pe etape, scrie codul, îl testează singură în browser și repară până trec testele. Durează de la zeci de minute la ore, după mărime și limitele gratuite. Primești notificări cu progresul.'),
        h('div', { class: 'fb-tpl' }, ...TPL.map(([n, d]) => h('button', { onclick: () => { idea.value = d; idea.focus(); } }, n))),
        idea, det,
        h('button', { class: 'btn acc', onclick: async () => {
          if (idea.value.trim().length < 4) return toast('descrie aplicația');
          try { const p = await api('/fabrica/nou', { json: { idee: idea.value, detalii: det.value } }); idea.value = det.value = ''; toast('trimis la fabrică'); st.pv.go(0); refresh(); detail(p.id); } catch (e) { toast(e.message); }
        } }, 'trimite la fabrică'));
      const pv = pivot('FABRICA', [
        { title: 'lucrări', el: workPage, onShow: () => refresh() },
        { title: 'idei', el: ideaPage, onShow: () => ideas() },
        { title: 'nouă', el: newPage },
      ]);
      el.append(pv);
      st.pv = pv.querySelector('.pv-pages');

      async function refresh() {
        let r; try { r = await api('/fabrica'); } catch (e) { st.list.replaceChildren(h('div', { class: 'empty' }, e.message)); return; }
        st.pilot.checked = r.autopilot;
        const act = r.proiecte.filter(p => ['lucru', 'arhitect', 'final'].includes(p.stare)).length, q = r.proiecte.filter(p => p.stare === 'coada').length;
        st.head.textContent = r.proiecte.length ? `${act ? 'lucrează la 1 proiect' : 'nu lucrează acum'}${q ? ' · ' + q + ' în coadă' : ''} · modele: ${r.modele.slice(0, 6).join(', ')}` : '';
        if (!r.proiecte.length) { st.list.replaceChildren(emptyState({ icon: 'fabrica', title: 'nicio lucrare încă', text: 'Trimite o idee de aplicație sau lasă strategul să-ți propună ce merită făcut.', action: { label: 'aplicație nouă', run: () => st.pv.go(2) } })); return; }
        const order = { lucru: 0, arhitect: 0, final: 0, ajutor: 1, eroare: 1, coada: 2, pauza: 3, gata: 4 };
        const ps = r.proiecte.sort((a, b) => (order[a.stare] - order[b.stare]) || b.updated - a.updated);
        st.list.replaceChildren(...ps.map(p => {
          const c = h('div', { class: 'fb-card' + (p.activ ? ' on' : ''), onclick: () => detail(p.id) },
            h('div', { class: 't' }, h('b', {}, p.titlu), h('span', {}, p.procent + '%')),
            h('div', { class: 'fb-bar' }, h('i', { style: { width: p.procent + '%' } })),
            h('div', { class: 's' }, h('span', { class: 'fb-st ' + p.stare }, STARI[p.stare] || p.stare), ' ', sub(p)),
            p.ultim ? h('div', { class: 'l' }, p.asteapta > Date.now() ? 'aștept limitele gratuite (încă ' + Math.max(1, Math.round((p.asteapta - Date.now()) / 60000)) + ' min)' : p.ultim.m) : null);
          if (p.culoare) c.style.setProperty('--c', p.culoare);
          return c;
        }));
      }

      async function ideas() {
        let r; try { r = await api('/fabrica/idei'); } catch (e) { st.ideas.replaceChildren(h('div', { class: 'empty' }, e.message)); return; }
        const wasBusy = st.ideaBusy;
        st.ideaBusy = r.busy;
        if (wasBusy && !r.busy) toast(r.err ? 'strategul nu a reușit: ' + r.err : 'idei noi gata');
        st.ideaInfo.textContent = r.busy ? (r.pas || 'strategii lucrează…') + ' (lista de mai jos e cea veche)' : r.err ? '⚠ ultima căutare nu a mers: ' + r.err + ' (lista de mai jos e cea veche)' : r.t ? 'propuneri din ' + new Date(r.t).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' }) : '';
        st.ideaInfo.style.color = !r.busy && r.err ? '#e51400' : '';
        if (!r.idei.length) { st.ideas.replaceChildren(r.busy ? h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')) : emptyState({ icon: 'spark', title: 'nicio idee încă', text: 'Apasă „găsește idei noi”.' })); return; }
        st.ideas.replaceChildren(...r.idei.map(x => h('div', { class: 'fb-idea' + (x.facut ? ' done' : '') },
          h('div', { class: 't' }, h('b', {}, x.titlu), h('span', {}, String(x.scor))),
          h('p', {}, x.ce_face),
          x.insight ? h('p', {}, h('b', {}, 'insight: '), x.insight) : null,
          x.de_ce ? h('p', {}, h('b', {}, x.insight ? 'pentru business: ' : 'de ce: '), x.de_ce) : null,
          x.concurenta ? h('p', {}, h('b', {}, 'față de ce există: '), x.concurenta) : null,
          x.detalii && x.insight ? h('details', {}, h('summary', { style: { cursor: 'pointer', opacity: .8 } }, 'ce construiește Fabrica (MVP)'), h('p', {}, x.detalii)) : null,
          x.directie ? h('div', { class: 's', style: { fontSize: '12px', opacity: .7 } }, 'direcție: ' + x.directie) : null,
          h('div', { class: 'fb-chips' }, h('span', {}, 'utilitate ' + x.utilitate + '/5'), h('span', {}, 'efort ' + x.efort + '/5'), h('span', {}, 'potrivire CUSTOM ' + x.potrivire + '/5'), h('span', {}, 'bani ' + x.bani + '/5')),
          x.facut ? h('div', { class: 's', style: { fontSize: '13px' } }, 'trimisă la fabrică') :
            h('button', { class: 'btn', style: { marginTop: '4px' }, onclick: async () => { try { const p = await api('/fabrica/idei/fa', { json: { i: x.i } }); toast('trimisă la fabrică'); st.pv.go(0); refresh(); detail(p.id); } catch (e) { toast(e.message); } } }, 'construiește'))));
      }

      // --- detaliile unui proiect ---
      async function detail(id) {
        st.detId = id;
        let box = st.det;
        if (!box) {
          box = st.det = h('div', { class: 'fb-det' });
          el.append(box);
          pushStack(box, () => { box.remove(); st.det = null; st.detId = null; });
        }
        let p; try { p = await api('/fabrica/proiect?id=' + encodeURIComponent(id)); } catch (e) { box.replaceChildren(h('p', {}, e.message)); return; }
        if (st.detId !== id || !st.det) return;
        const close = () => { popStack(box); box.remove(); st.det = null; st.detId = null; refresh(); };
        const run = (a, extra, msg) => async () => { try { await act(id, a, extra); if (msg) toast(msg); detail(id); } catch (e) { toast(e.message); } };
        const acts = [];
        if (p.appId) acts.push(h('button', { class: 'btn acc', onclick: () => openBuilt(p.appId) }, p.stare === 'gata' ? 'încearcă aplicația' : 'încearcă versiunea parțială'));
        if (p.appId && !p.publicat) acts.push(h('button', { class: 'btn acc', onclick: async () => { if (!await confirmBox('publici aplicația?', '„' + p.titlu + '” apare în lista de aplicații și o poți fixa pe start.' + (p.stare !== 'gata' ? ' Fabrica nu a terminat încă; versiunile următoare se actualizează singure.' : ''), 'publică')) return; await run('publica', null, 'publicată')(); await window.MZCreatii?.reload(); } }, 'publică'));
        if (p.appId && p.publicat) acts.push(h('button', { class: 'btn', onclick: async () => { await run('retrage', null, 'retrasă în Fabrica')(); await window.MZCreatii?.reload(); } }, 'retrage'));
        if (['lucru', 'arhitect', 'final', 'coada'].includes(p.stare)) acts.push(h('button', { class: 'btn', onclick: run('pauza', null, 'pus pe pauză') }, 'pauză'));
        if (['pauza', 'ajutor', 'eroare'].includes(p.stare)) acts.push(h('button', { class: 'btn', onclick: run('continua', null, 'continuă') }, p.stare === 'ajutor' ? 'reîncearcă' : 'continuă'));
        if (['ajutor', 'pauza', 'eroare'].includes(p.stare) && p.spec && p.etapa < p.spec.etape.length) acts.push(h('button', { class: 'btn', onclick: async () => { if (await confirmBox('sari etapa?', 'Etapa „' + p.spec.etape[p.etapa].titlu + '” rămâne nefăcută; Fabrica merge la următoarea.', 'sari')) run('sari', null, 'etapă sărită')(); } }, 'sari etapa'));
        if (p.stare === 'ajutor' || p.stare === 'eroare') acts.push(h('button', { class: 'btn', onclick: () => { const t = p.stare === 'eroare'
          ? `Fabrica a dat eroare la proiectul „${p.titlu}” (id ${p.id}): ${p.eroare || 'eroare necunoscută'}. Proiectul e în /data/home${p.dosar}/ (proiect.json are jurnalul). Află cauza, repară și pornește-l din nou.`
          : `Ajută Fabrica la proiectul „${p.titlu}” (id ${p.id}). Detaliile sunt în /data/home${p.dosar}/AJUTOR.md.`; navigator.clipboard?.writeText(t).then(() => toast('copiat: lipește-l lui Claude'), () => toast(t, 6000)); } }, 'cere-i lui Claude'));
        if (['gata', 'pauza', 'eroare', 'ajutor'].includes(p.stare) && p.spec) acts.push(h('button', { class: 'btn', onclick: async () => { const c = await ask('ce să adauge sau să schimbe?', ''); if (c) run('extinde', { cerere: c }, 'arhitectul planifică extinderea')(); } }, 'extinde'));
        if (!p.activ) acts.push(h('button', { class: 'btn', onclick: async () => { if (await confirmBox('ștergi proiectul?', 'Se mută la coșul de gunoi (codul și jurnalul). Aplicația instalată rămâne.', 'șterge')) { try { await act(id, 'sterge'); close(); } catch (e) { toast(e.message); } } } }, 'șterge'));
        const E = p.spec?.etape || [];
        const models = Object.entries(p.modele || {}).sort((a, b) => b[1] - a[1]).map(([m, n]) => m + ' ×' + n).join(', ');
        box.replaceChildren(...[
          h('div', { class: 'fb-row' }, h('span', { class: 'fb-st ' + p.stare }, STARI[p.stare] || p.stare), h('span', { style: { opacity: .6, fontSize: '13px' } }, p.spec?.arhitect ? 'plan: ' + p.spec.arhitect : '')),
          h('h2', {}, p.titlu),
          h('div', { class: 'big' }, p.procent + '%'),
          (() => { const b = h('div', { class: 'fb-bar' }, h('i', { style: { width: p.procent + '%' } })); if (p.culoare) b.style.setProperty('--c', p.culoare); return b; })(),
          h('div', { class: 's', style: { fontSize: '14px', opacity: .8 } }, sub(p)),
          p.stare === 'ajutor' ? h('div', { class: 'fb-help' }, h('b', {}, 'Modelele gratuite nu reușesc etapa asta. '), 'Poți reîncerca (alte runde), sări etapa, sau o lași lui Claude: apasă „cere-i lui Claude” și lipește textul în Claude Code. Claude repară codul și Fabrica continuă singură.') : null,
          p.eroare ? h('div', { class: 'fb-help' }, '⚠ ' + p.eroare) : null,
          h('div', { class: 'fb-acts' }, ...acts),
          p.captura ? h('img', { class: 'fb-shot', src: fileUrl(p.captura) + '&t=' + p.updated, alt: 'captura ultimei verificări' }) : null,
          p.spec ? h('p', { class: 'fb-sub' }, p.spec.rezumat) : h('p', { class: 'fb-sub' }, p.idee),
          E.length ? h('h4', { style: { margin: '6px 0 0' } }, 'etape') : null,
          ...E.map((e, i) => h('div', { class: 'fb-et' + (i === p.etapa && !['gata'].includes(p.stare) ? ' cur' : '') },
            h('span', { class: 'n' }, e.gata ? '✓' : e.sarit ? '–' : String(i + 1)),
            h('div', { class: 'x' }, e.titlu, h('small', {}, `${e.teste} teste${e.runde ? ' · ' + e.runde + ' runde' : ''}${e.nota ? ' · critic ' + e.nota + '/10' : ''}`)))),
          models ? h('p', { class: 'fb-sub', style: { fontSize: '12px' } }, 'modele folosite: ' + models) : null,
          h('h4', { style: { margin: '6px 0 0' } }, 'jurnal'),
          h('div', { class: 'fb-log' }, ...p.jurnal.slice().reverse().map(j => h('div', { class: j.tip }, h('time', {}, hm(j.t)), j.m))),
          h('button', { class: 'btn', style: { marginTop: '10px' }, onclick: close }, 'înapoi')].filter(Boolean));
      }
      st.detail = detail; st.refresh = refresh; st.ideasR = ideas;
    },
    show(el, st, arg) {
      st.refresh(); if (arg && arg.id) st.detail(arg.id);
      clearInterval(st.timer);
      st.timer = setInterval(() => { if (document.hidden) return; if (st.detId) st.detail(st.detId); else st.refresh(); if (st.ideaBusy) st.ideasR(); }, 5000);
    },
    hide(el, st) { clearInterval(st.timer); },
    kill(st) { clearInterval(st.timer); },
    async live(L) {
      let r; try { r = await api('/fabrica'); } catch { return; }
      const p = r.proiecte.find(x => ['lucru', 'arhitect', 'final'].includes(x.stare)) || r.proiecte.find(x => x.stare === 'ajutor');
      const b = L.tile.querySelector('.badge'); if (b) b.textContent = r.proiecte.some(x => x.stare === 'ajutor') ? '!' : '';
      // spatele: rezumatul fabricii
      const gata = r.proiecte.filter(x => x.stare === 'gata'), ultim = gata.sort((a, b) => (b.gata || b.t || 0) - (a.gata || a.t || 0))[0];
      L.back.replaceChildren(h('div', { class: 'small' }, r.proiecte.length + ' proiecte · ' + gata.length + ' gata'), h('div', { class: 'mid' }, ultim ? ultim.titlu : 'niciun proiect terminat încă'), h('div', { class: 'small' }, r.proiecte.filter(x => x.stare === 'coada').length + ' în coadă'));
      L.hasBack = L.size !== 's';
      // pentru animația plăcii (lib/vii.js): construiește acum? s-a terminat ceva?
      L.tile.dataset.build = p && ['lucru', 'arhitect', 'final'].includes(p.stare) ? '1' : '';
      if (L._gata != null && gata.length > L._gata) L.tile.dispatchEvent(new CustomEvent('mz-gata', { bubbles: true }));
      L._gata = gata.length;
      if (!p || L.size === 's') { L.front.innerHTML = ic('fabrica'); return; }
      L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: '0', padding: '10px 10px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } },
        h('div', { class: 'big' }, p.procent + '%'), h('div', { class: 'small' }, p.titlu),
        h('div', { class: 'bar' }, h('i', { style: { width: p.procent + '%' } })),
        h('div', { class: 'small' }, STARI[p.stare] + (p.etape ? ' · ' + Math.min(p.etapa + 1, p.etape) + '/' + p.etape : ''))));
    },
  });

  // link „/#fabrica=<id>” (din notificări)
  const deep = u => { const m = String(u || '').match(/#fabrica(?:=([a-z0-9-]+))?/); if (!m) return false; const go = () => window.ME ? openApp('fabrica', m[1] ? { id: m[1] } : null) : setTimeout(go, 600); go(); return true; };
  if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.t === 'open') deep(e.data.url); });
  (window.MZ_ACTIONS ||= []).push({ k: 'fabrica aplicatii construieste excel word idei', icon: 'fabrica', t1: 'Fabrica', t2: 'aplicații construite singure de AI', run: () => openApp('fabrica') });
})();
