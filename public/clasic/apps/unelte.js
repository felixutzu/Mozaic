(() => {
  'use strict';
  const { h } = WM;

  // ---------- Utilitare comune ----------
  const MIN = 60000;
  const DAY = 86400000;
  const fsz = WM.size;
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  const fmtEvery = m => {
    if (!m) return '–';
    if (m % 1440 === 0) return `${m / 1440} ${m === 1440 ? 'zi' : 'zile'}`;
    if (m % 60 === 0) return `${m / 60} h`;
    return `${m} min`;
  };
  const rel = t => {
    const m = Math.round((Date.now() - t) / MIN);
    if (m < 1) return 'chiar acum';
    if (m < 60) return `acum ${m} min`;
    const hh = Math.round(m / 60);
    if (hh < 24) return `acum ${hh} h`;
    const d = Math.round(hh / 24);
    return `acum ${d} ${d === 1 ? 'zi' : 'zile'}`;
  };
  const dt = t => `${WM.shortDate(t)} ${WM.hm(new Date(t))}`;
  const subView = (st, title, nodes, back) => {
    st.view = 'text';
    st.back = back;
    WM.setTitle(st.r, title);
    WM.soft(st.r, null, null);
    st.body.innerHTML = '';
    st.body.append(...nodes);
  };

  const CSS = `
.pz-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#d02020;border:1px solid #8a1c11;margin-right:4px;vertical-align:middle}
.pz-hot{font-weight:bold}
.pz-kv{display:grid;grid-template-columns:auto 1fr;gap:2px 6px;padding:4px 5px;font-size:11px;line-height:1.3}
.pz-kv b{font-weight:normal;color:var(--sub)}
.pz-link{display:block;padding:2px 5px;color:#1d4ea8;font-size:11px;word-break:break-all}
.pz-pre,.au-pre{margin:3px 5px;padding:4px;border:1px solid #c4c4c4;background:#fafafa;font-family:Consolas,"Courier New",monospace;font-size:10px;line-height:1.3;color:#111}
.pz-pre{white-space:pre-wrap;word-break:break-word}
.au-pre{white-space:pre;overflow:auto;max-height:200px}
.pz-btns{display:flex;flex-wrap:wrap;gap:4px;padding:4px 5px}
.pz-btns .btn{flex:1 1 auto;min-height:22px}
.pz-days{display:flex;gap:2px;flex-wrap:wrap}
.dy{min-width:24px;min-height:22px;padding:0 3px;border:1px solid #003c74;border-radius:3px;background:linear-gradient(180deg,#fff,#e3e3db 85%,#d6d0c5);font-size:11px}
.dy.on{background:var(--sel);color:var(--seltx);border-color:#1d4ea8}
.au-ta{height:auto;font-family:Consolas,"Courier New",monospace;font-size:10px;resize:none}
.sp-disk{padding:5px}
.sp-disk-bar{height:14px;border:1px solid #7f9db9;background:#fff;padding:1px}
.sp-disk-bar i{display:block;height:100%;background:linear-gradient(180deg,#ffb0a8,#e0463a)}
.sp-disk-txt{text-align:center;font-size:10.5px;margin-top:2px}
.sp-trash{display:flex;align-items:center;gap:6px;padding:3px 5px;border-bottom:1px solid #ddd;font-size:10.5px}
.sp-trash span{flex:1}
.sp-bar{height:5px;border:1px solid #bbb;background:#f4f4f4;margin-top:2px}
.sp-bar i{display:block;height:100%}
.sp-c1 i{background:#55b13a}
.sp-c2 i{background:#3b82e0}
.sp-c3 i{background:#f08a24}
.sp-c4 i{background:#e0463a}
`;
  if (!document.getElementById('unelte-css')) document.head.append(h('style', { id: 'unelte-css' }, CSS));

  // ---------- Iconițe proprii ----------
  WM.ICO.paznic = '<rect x="3" y="12" width="10" height="16" rx="4" fill="url(#gd)" stroke="#00000066" stroke-width="1"/><rect x="19" y="12" width="10" height="16" rx="4" fill="url(#gd)" stroke="#00000066" stroke-width="1"/><rect x="10" y="5" width="12" height="11" rx="2" fill="url(#gk)" stroke="#00000066" stroke-width="1"/><circle cx="8" cy="22" r="3.5" fill="url(#gs)"/><circle cx="24" cy="22" r="3.5" fill="url(#gs)"/><rect x="13" y="2" width="6" height="4" rx="1" fill="#777"/>';
  WM.ICO.automatizari = '<circle cx="13" cy="15" r="9.5" fill="url(#gk)" stroke="#555" stroke-width="4" stroke-dasharray="3.5 3"/><circle cx="13" cy="15" r="6.5" fill="url(#gk)" stroke="#555" stroke-width="1"/><circle cx="13" cy="15" r="4.5" fill="url(#gw)" stroke="#555" stroke-width="1"/><path d="M13 12.5V15l2 1.5" fill="none" stroke="#c00" stroke-width="1.4" stroke-linecap="round"/><circle cx="24" cy="23" r="6.5" fill="url(#gy)" stroke="#00000066" stroke-width="1"/><path d="M24 19.8V23l2 1.3" fill="none" stroke="#1d4ea8" stroke-width="1.3" stroke-linecap="round"/>';
  WM.ICO.spatiu = '<circle cx="16" cy="16" r="13" fill="url(#gs)" stroke="#555" stroke-width="1.2"/><path d="M16 16V3a13 13 0 0 1 11.26 19.5z" fill="url(#gr)" stroke="#8a1c11" stroke-width=".8"/><circle cx="16" cy="16" r="13" fill="url(#gloss)" opacity=".5"/><circle cx="16" cy="16" r="1.4" fill="#333"/>';

  // =====================================================================
  // 1) Paznic de pagini
  // =====================================================================
  const PZ_EVERY = [[15, '15 min'], [30, '30 min'], [60, '1 oră'], [180, '3 ore'], [720, '12 ore'], [1440, '1 zi']];
  const pzHot = it => !!it.changedAt && Date.now() - it.changedAt < DAY;
  const pzHost = u => { try { return new URL(u).hostname; } catch { return u; } };
  const pzShort = d => (d || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 2).join(' · ').slice(0, 70) || '(fără text)';
  const pzBody = it => ({ id: it.id, name: it.name, url: it.url, match: it.match || '', every: it.every, render: !!it.render, on: it.on !== false });

  function pzStatus(it) {
    const pre = it.on === false ? 'în pauză · ' : '';
    if (it.checking) return pre + 'se verifică…';
    if (it.error) return pre + 'eroare: ' + it.error;
    if (!it.lastCheck) return pre + 'neverificată';
    const n = it.changes || 0;
    return pre + `verificat ${rel(it.lastCheck)} · ${n} ${n === 1 ? 'schimbare' : 'schimbări'}`;
  }

  async function pzFetch(st) {
    st.items = (await WM.api('/watch')).items || [];
    return st.items;
  }
  async function pzRefresh(st) {
    try { await pzFetch(st); pzShow(st); } catch (e) { WM.msgbox('Paznic', e.message, ['ok'], 'warn'); }
  }
  function pzShow(st) {
    if (st.view === 'detail' && st.items.some(x => x.id === st.detailId)) pzDetail(st, st.detailId);
    else pzList(st);
  }
  async function pzSave(st, body) {
    try { await WM.api('/watch/save', { json: body }); await pzFetch(st); return true; }
    catch (e) { WM.msgbox('Paznic', e.message, ['ok'], 'warn'); return false; }
  }
  async function pzToggle(st, it) {
    if (await pzSave(st, { ...pzBody(it), on: it.on === false })) pzShow(st);
  }
  async function pzDelete(st, it) {
    if (await WM.msgbox('Ștergere', `Ștergi pagina „${it.name}”?`, ['Da', 'Nu'], 'question') !== 0) return;
    try { await WM.api('/watch/delete', { json: { id: it.id } }); }
    catch (e) { return WM.msgbox('Paznic', e.message, ['ok'], 'warn'); }
    if (st.detailId === it.id) st.detailId = null;
    pzRefresh(st);
  }
  async function pzCheck(st, id) {
    WM.bubble('Paznic', 'Se verifică…', { icon: 'paznic', timeout: 3000 });
    const gen = st.gen;
    try {
      await WM.api('/watch/check', { json: { id } });
      for (let i = 0; i < 40 && gen === st.gen; i++) {
        const keep = st.body.scrollTop;
        await pzFetch(st);
        const it = st.items.find(x => x.id === id);
        if (st.view === 'detail' || st.view === 'list') { pzShow(st); st.body.scrollTop = keep; }
        if (!it || !it.checking) break;
        await sleep(1500);
      }
    } catch (e) { WM.msgbox('Paznic', e.message, ['ok'], 'warn'); }
  }
  async function pzSeeText(st, it) {
    try {
      const { text } = await WM.api('/watch/text?id=' + encodeURIComponent(it.id));
      const t = text || '';
      if (t.length <= 120 && !t.includes('\n')) return WM.msgbox('Ce vede paznicul', t || '(nimic)', ['ok'], 'info');
      subView(st, 'Ce vede paznicul', [h('pre', { class: 'pz-pre' }, t)], () => pzDetail(st, it.id));
    } catch (e) { WM.msgbox('Paznic', e.message, ['ok'], 'warn'); }
  }

  function pzList(st) {
    st.view = 'list';
    WM.setTitle(st.r, 'Paznic de pagini');
    WM.soft(st.r, { label: 'Nou', run: () => pzForm(st, null) }, { label: 'Meniu', menu: [{ label: 'Reîmprospătare', run: () => pzRefresh(st) }] });
    const rows = st.items.map(it => ({
      icon: 'paznic',
      t1: pzHot(it) ? h('span', {}, h('span', { class: 'pz-dot' }), h('span', { class: 'pz-hot' }, it.name)) : it.name,
      t2: pzStatus(it),
      r: fmtEvery(it.every),
      onclick: () => pzDetail(st, it.id),
      hold: () => [
        { label: 'Editare', run: () => pzForm(st, it) },
        { label: 'Verifică acum', run: () => pzCheck(st, it.id) },
        { label: it.on === false ? 'Pornire' : 'Pauză', run: () => pzToggle(st, it) },
        '-',
        { label: 'Ștergere', run: () => pzDelete(st, it) },
      ],
    }));
    st.body.innerHTML = '';
    st.body.append(WM.list(rows, { empty: 'Nicio pagină urmărită.' }));
    if (!st.items.length) st.body.append(h('div', { class: 'note pad' }, 'Ex.: prețul unui produs, un anunț, rezultatele unui examen, programul unui concert.'));
  }

  function pzDetail(st, id) {
    const it = st.items.find(x => x.id === id);
    if (!it) return pzList(st);
    st.view = 'detail';
    st.detailId = id;
    WM.setTitle(st.r, it.name);
    WM.soft(st.r, { label: 'Editare', run: () => pzForm(st, it) }, { label: 'Meniu', menu: [
      { label: 'Verifică acum', run: () => pzCheck(st, id) },
      { label: 'Ce vede paznicul', run: () => pzSeeText(st, it) },
      { label: 'Deschide pagina', run: () => window.open(it.url, '_blank', 'noopener') },
      '-',
      { label: it.on === false ? 'Pornire' : 'Pauză', run: () => pzToggle(st, it) },
      { label: 'Ștergere', run: () => pzDelete(st, it) },
    ] });
    const hist = (it.history || []).slice().reverse();
    st.body.innerHTML = '';
    st.body.append(
      WM.hdr('Pagină'),
      h('a', { class: 'pz-link', href: it.url, target: '_blank', rel: 'noopener' }, it.url),
      h('div', { class: 'pz-kv' },
        h('b', {}, 'Cuvânt-cheie'), h('span', {}, it.match || 'toată pagina'),
        h('b', {}, 'Verifică'), h('span', {}, `la fiecare ${fmtEvery(it.every)}${it.render ? ' · cu JavaScript' : ''}`),
        h('b', {}, 'Ultima verificare'), h('span', {}, it.lastCheck ? `${dt(it.lastCheck)} (${rel(it.lastCheck)})` : 'niciodată'),
        h('b', {}, 'Stare'), h('span', {}, it.on === false ? 'în pauză' : 'activă')),
      WM.hdr('Ce s-a schimbat'),
      it.diff ? h('pre', { class: 'pz-pre' }, it.diff) : h('div', { class: 'note pad' }, it.error ? `eroare: ${it.error}` : 'Nicio schimbare până acum.'),
      h('div', { class: 'pz-btns' },
        h('button', { class: 'btn', onclick: () => pzCheck(st, id) }, 'Verifică acum'),
        h('button', { class: 'btn', onclick: () => pzSeeText(st, it) }, 'Ce vede paznicul'),
        h('button', { class: 'btn', onclick: () => window.open(it.url, '_blank', 'noopener') }, 'Deschide pagina')),
      WM.hdr('Istoric', `${hist.length} ${hist.length === 1 ? 'schimbare' : 'schimbări'}`),
      WM.list(hist.map(e => ({
        t1: dt(e.t),
        t2: pzShort(e.diff),
        onclick: () => subView(st, 'Schimbare', [
          h('div', { class: 'pz-kv' }, h('b', {}, 'Data'), h('span', {}, dt(e.t))),
          h('pre', { class: 'pz-pre' }, e.diff || '(fără text)'),
        ], () => pzDetail(st, id)),
      })), { empty: 'Încă nicio schimbare.' }));
  }

  function pzForm(st, it) {
    st.view = 'form';
    st.editing = it ? it.id : null;
    const v = it || { name: '', url: '', match: '', every: 60, render: false, on: true };
    const ev = v.every || 60;
    const name = h('input', { class: 'fld', value: v.name || '', spellcheck: 'false' });
    const url = h('input', { class: 'fld', type: 'url', value: v.url || '', placeholder: 'https://', spellcheck: 'false', autocapitalize: 'none' });
    const match = h('input', { class: 'fld', value: v.match || '', placeholder: 'ex. Preț sau lei', spellcheck: 'false' });
    const opts = PZ_EVERY.some(([m]) => m === ev) ? PZ_EVERY : [...PZ_EVERY, [ev, fmtEvery(ev)]].sort((a, b) => a[0] - b[0]);
    const sel = h('select', { class: 'fld' }, opts.map(([m, l]) => h('option', { value: m }, l)));
    sel.value = String(ev);
    const render = h('input', { type: 'checkbox', checked: v.render ? true : null });
    const on = h('input', { type: 'checkbox', checked: v.on !== false ? true : null });
    const save = async () => {
      const u = url.value.trim();
      if (!/^https?:\/\/\S+$/i.test(u)) return WM.msgbox('Paznic', 'Adresa trebuie să înceapă cu http:// sau https://.', ['ok'], 'warn');
      const ok = await pzSave(st, {
        id: st.editing || undefined, name: name.value.trim() || pzHost(u), url: u,
        match: match.value.trim(), every: Number(sel.value), render: render.checked, on: on.checked,
      });
      if (!ok) return;
      st.view = st.editing ? 'detail' : 'list';
      st.detailId = st.editing;
      pzShow(st);
    };
    WM.setTitle(st.r, it ? 'Editare pagină' : 'Pagină nouă');
    WM.soft(st.r, { label: 'Salvare', run: save }, { label: 'Anulare', run: () => pzList(st) });
    st.body.innerHTML = '';
    st.body.append(h('div', { class: 'form' },
      h('label', {}, 'Nume', name),
      h('label', {}, 'Adresă (URL)', url),
      h('label', {}, 'Urmărește doar textul din jurul cuvântului (opțional, ex. „Preț” sau „lei”)', match),
      h('label', {}, 'Verifică la', sel),
      h('div', { class: 'chk' }, render, h('span', {}, 'Pagina are nevoie de JavaScript')),
      h('div', { class: 'chk' }, on, h('span', {}, 'Activ'))));
  }

  WM.register({
    id: 'paznic', name: 'Paznic de pagini', icon: 'paznic', group: 'programe',
    todayOrder: 50,
    today: async () => {
      const hot = ((await WM.api('/watch')).items || []).filter(pzHot).sort((a, b) => b.changedAt - a.changedAt);
      if (!hot.length) return null;
      return {
        icon: 'paznic',
        t1: `Paznic: ${hot.length} ${hot.length === 1 ? 'pagină schimbată' : 'pagini schimbate'}`,
        t2: hot[0].name,
        open: () => WM.open('paznic'),
      };
    },
    build(win, st, r) {
      st.r = r; st.gen = 0; st.view = 'list'; st.items = [];
      st.body = h('div', { class: 'body' });
      win.append(st.body);
    },
    show(win, st, arg) {
      if (arg?.id) { st.detailId = arg.id; st.view = 'detail'; }
      else if (st.view === 'text' || st.view === 'form') st.view = 'list';
      pzRefresh(st);
    },
    hide(win, st) { st.gen++; },
    onOk(win, st) {
      if (st.view === 'text') st.back();
      else if (st.view === 'list') WM.close();
      else pzList(st);
    },
  });

  // =====================================================================
  // 2) Automatizări
  // =====================================================================
  const AU_DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const AU_KIND = [['manual', 'Manual'], ['every', 'La fiecare N minute'], ['daily', 'Zilnic la ora'], ['weekly', 'În anumite zile la ora']];
  const AU_NOTIFY = [['always', 'Întotdeauna'], ['error', 'Doar la eroare'], ['never', 'Niciodată']];
  const AU_NONE = () => [false, false, false, false, false, false, false];
  const dz = (...idx) => AU_NONE().map((_, i) => idx.includes(i));
  const AU_TPL = [
    { name: 'Raport spațiu pe disc', cmd: 'df -h /data/home && du -sh ~/* 2>/dev/null | sort -h | tail -5', kind: 'daily', at: '09:00', notify: 'always' },
    { name: 'Curățare Downloads mai vechi de 30 zile', cmd: 'find ~/Downloads -type f -mtime +30 -delete -print', kind: 'weekly', at: '03:00', days: dz(6), notify: 'always' },
    { name: 'Arhivă zilnică a documentelor', cmd: `mkdir -p ~/Arhive && tar czf ~/Arhive/documente-$(date +%F).tgz -C ~ Documents Notițe 2>/dev/null; ls -t ~/Arhive/*.tgz | tail -n +8 | xargs -r rm; echo gata`, kind: 'daily', at: '02:30', notify: 'error' },
    { name: 'Este site-ul meu pornit?', cmd: `curl -fsS -o /dev/null -w '%{http_code}' https://exemplu.ro || exit 1`, kind: 'every', every: 15, notify: 'error' },
    { name: 'Cursul euro BNR', cmd: `curl -s https://www.bnr.ro/nbrfxrates.xml | grep -o 'currency="EUR">[^<]*' | cut -d'>' -f2`, kind: 'daily', at: '13:30', notify: 'always' },
    { name: 'Descarcă un podcast/playlist nou', cmd: `yt-dlp -x --audio-format mp3 -P ~/Music --download-archive ~/.mozaic/yt-arhiva.txt 'URL_PLAYLIST'`, kind: 'daily', at: '06:00', notify: 'error' },
  ];

  const auLast = t => {
    const runs = t.runs || [];
    if (!runs.length) return null;
    return runs.reduce((a, b) => (b.t > a.t ? b : a));
  };
  const auRes = run => (run.code === 0 ? 'ok' : `eșuat (cod ${run.code ?? '?'})`);
  const auLastText = t => { const l = auLast(t); return l ? `${auRes(l)} · ${rel(l.t)}` : 'nerulată'; };
  const auDur = ms => (ms == null ? '–' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
  function auSchedule(t) {
    if (t.kind === 'every') return 'la fiecare ' + fmtEvery(t.every);
    if (t.kind === 'daily') return 'zilnic la ' + t.at;
    if (t.kind === 'weekly') return AU_DAYS.filter((_, i) => t.days && t.days[i]).join(' ') + ' la ' + t.at;
    return 'manual';
  }
  const auPayload = t => ({
    id: t.id, name: t.name, cmd: t.cmd, kind: t.kind || 'manual', every: t.every || 60, at: t.at || '08:00',
    days: Array.from({ length: 7 }, (_, i) => !!(t.days || [])[i]), notify: t.notify || 'always', on: t.on !== false,
  });

  async function auFetch(st) {
    st.items = (await WM.api('/tasks')).items || [];
    return st.items;
  }
  async function auRefresh(st) {
    try { await auFetch(st); auShow(st); } catch (e) { WM.msgbox('Automatizări', e.message, ['ok'], 'warn'); }
  }
  function auShow(st) {
    if (st.view === 'detail' && st.items.some(x => x.id === st.detailId)) auDetail(st, st.detailId);
    else auList(st);
  }
  async function auSave(st, body) {
    try { await WM.api('/tasks/save', { json: body }); await auFetch(st); return true; }
    catch (e) { WM.msgbox('Automatizări', e.message, ['ok'], 'warn'); return false; }
  }
  async function auToggle(st, t) {
    if (await auSave(st, { ...auPayload(t), on: t.on === false })) auShow(st);
  }
  async function auDelete(st, t) {
    if (await WM.msgbox('Ștergere', `Ștergi sarcina „${t.name}”?`, ['Da', 'Nu'], 'question') !== 0) return;
    try { await WM.api('/tasks/delete', { json: { id: t.id } }); }
    catch (e) { return WM.msgbox('Automatizări', e.message, ['ok'], 'warn'); }
    if (st.detailId === t.id) st.detailId = null;
    auRefresh(st);
  }
  async function auRun(st, id) {
    const gen = st.gen;
    try { await WM.api('/tasks/run', { json: { id } }); }
    catch (e) { return WM.msgbox('Automatizări', e.message, ['ok'], 'warn'); }
    for (let i = 0; i < 300 && gen === st.gen; i++) {
      await sleep(1500);
      const keep = st.body.scrollTop;
      try { await auFetch(st); } catch (e) { break; }
      const t = st.items.find(x => x.id === id);
      if (st.view === 'detail' || st.view === 'list') { auShow(st); st.body.scrollTop = keep; }
      if (!t || !t.running) break;
    }
  }

  function auList(st) {
    st.view = 'list';
    WM.setTitle(st.r, 'Automatizări');
    WM.soft(st.r, { label: 'Nou', run: () => auForm(st, null) }, { label: 'Meniu', menu: [{ label: 'Reîmprospătare', run: () => auRefresh(st) }] });
    const rows = st.items.map(t => ({
      icon: 'automatizari',
      t1: (t.running ? '▶ ' : '') + t.name,
      t2: (t.on === false ? 'pauză · ' : '') + auSchedule(t) + ' · ' + auLastText(t),
      onclick: () => auDetail(st, t.id),
      hold: () => [
        { label: 'Rulează acum', run: () => auRun(st, t.id) },
        { label: 'Editare', run: () => auForm(st, t) },
        { label: t.on === false ? 'Pornire' : 'Pauză', run: () => auToggle(st, t) },
        '-',
        { label: 'Ștergere', run: () => auDelete(st, t) },
      ],
    }));
    st.body.innerHTML = '';
    st.body.append(WM.list(rows, { empty: 'Nicio automatizare. Atinge „Nou”.' }));
  }

  function auDetail(st, id) {
    const t = st.items.find(x => x.id === id);
    if (!t) return auList(st);
    st.view = 'detail';
    st.detailId = id;
    WM.setTitle(st.r, t.name);
    WM.soft(st.r, { label: 'Editare', run: () => auForm(st, t) }, { label: 'Meniu', menu: [
      { label: 'Rulează acum', run: () => auRun(st, id) },
      { label: t.on === false ? 'Pornire' : 'Pauză', run: () => auToggle(st, t) },
      '-',
      { label: 'Ștergere', run: () => auDelete(st, t) },
    ] });
    const runs = (t.runs || []).slice().sort((a, b) => b.t - a.t);
    st.body.innerHTML = '';
    st.body.append(
      WM.hdr('Comandă'),
      h('pre', { class: 'au-pre' }, t.cmd),
      WM.hdr('Programare', t.on === false ? 'pauză' : ''),
      h('div', { class: 'pz-kv' },
        h('b', {}, 'Când'), h('span', {}, auSchedule(t)),
        h('b', {}, 'Notificare'), h('span', {}, (AU_NOTIFY.find(([v]) => v === t.notify) || [0, 'Întotdeauna'])[1]),
        h('b', {}, 'Ultima'), h('span', {}, auLastText(t))),
      h('div', { class: 'pz-btns' },
        h('button', { class: 'btn', disabled: t.running ? true : null, onclick: () => auRun(st, id) }, t.running ? 'Se rulează…' : 'Rulează acum'),
        h('button', { class: 'btn', onclick: () => auForm(st, t) }, 'Editare')),
      WM.hdr('Istoric', `${runs.length} ${runs.length === 1 ? 'rulare' : 'rulări'}`),
      WM.list(runs.map(run => ({
        t1: dt(run.t),
        t2: `${auDur(run.ms)} · cod ${run.code ?? '?'}`,
        r: run.code === 0 ? 'ok' : 'eșuat',
        onclick: () => auOut(st, t, run),
      })), { empty: 'Nicio rulare încă.' }));
  }

  function auOut(st, t, run) {
    const nodes = [
      h('div', { class: 'pz-kv' },
        h('b', {}, 'Data'), h('span', {}, dt(run.t)),
        h('b', {}, 'Durată'), h('span', {}, auDur(run.ms)),
        h('b', {}, 'Cod'), h('span', {}, String(run.code ?? '?')),
        ...(run.why ? [h('b', {}, 'Motiv'), h('span', {}, run.why)] : [])),
      h('pre', { class: 'au-pre' }, run.out || '(fără ieșire)'),
    ];
    subView(st, 'Rulare', nodes, () => auDetail(st, t.id));
  }

  function auCollect(st) {
    const f = st.f, d = st.draft;
    if (!f) return;
    d.name = f.name.value;
    d.cmd = f.cmd.value;
    d.kind = f.kind.value;
    d.notify = f.notify.value;
    d.on = f.on.checked;
    if (f.every) d.every = Number(f.every.value);
    if (f.at) d.at = f.at.value;
  }

  function auRenderForm(st) {
    const d = st.draft;
    const f = {};
    f.name = h('input', { class: 'fld', value: d.name, spellcheck: 'false' });
    f.cmd = h('textarea', { class: 'fld au-ta', rows: 5, spellcheck: 'false', autocapitalize: 'none' }, d.cmd);
    f.kind = h('select', { class: 'fld' }, AU_KIND.map(([v, l]) => h('option', { value: v }, l)));
    f.kind.value = d.kind;
    f.kind.onchange = () => { auCollect(st); auRenderForm(st); };
    f.notify = h('select', { class: 'fld' }, AU_NOTIFY.map(([v, l]) => h('option', { value: v }, l)));
    f.notify.value = d.notify;
    f.on = h('input', { type: 'checkbox', checked: d.on ? true : null });
    const rows = [h('label', {}, 'Nume', f.name), h('label', {}, 'Comandă', f.cmd), h('label', {}, 'Când', f.kind)];
    if (d.kind === 'every') {
      f.every = h('input', { class: 'fld', type: 'number', min: 1, value: d.every });
      rows.push(h('label', {}, 'La fiecare (minute)', f.every));
    }
    if (d.kind === 'daily' || d.kind === 'weekly') {
      f.at = h('input', { class: 'fld', type: 'time', value: d.at });
      rows.push(h('label', {}, 'Ora', f.at));
    }
    if (d.kind === 'weekly') {
      rows.push(h('div', { class: 'pz-days' }, AU_DAYS.map((l, i) => {
        const b = h('button', { class: 'dy' + (d.days[i] ? ' on' : '') }, l);
        b.onclick = () => { d.days[i] = !d.days[i]; b.classList.toggle('on', d.days[i]); };
        return b;
      })));
    }
    rows.push(
      h('label', {}, 'Notificare', f.notify),
      h('div', { class: 'chk' }, f.on, h('span', {}, 'Activă')),
      h('div', { class: 'note' }, 'Comenzile rulează în containerul Mozaic (bash, curl, git, python3, ffmpeg, yt-dlp), în dosarul tău de fișiere.'),
      h('div', { class: 'pz-btns' }, h('button', { class: 'btn', onclick: e => auTemplates(st, e.currentTarget) }, 'Șabloane…')));
    st.f = f;
    st.body.innerHTML = '';
    st.body.append(h('div', { class: 'form' }, rows));
    WM.setTitle(st.r, st.editing ? 'Editare sarcină' : 'Sarcină nouă');
    WM.soft(st.r, { label: 'Salvare', run: () => auSaveForm(st) }, { label: 'Anulare', run: () => auList(st) });
  }

  function auForm(st, t) {
    st.view = 'form';
    st.editing = t ? t.id : null;
    st.draft = t ? auPayload(t) : { name: '', cmd: '', kind: 'manual', every: 60, at: '08:00', days: AU_NONE(), notify: 'always', on: true };
    st.f = null;
    auRenderForm(st);
  }

  function auTemplates(st, btn) {
    auCollect(st);
    const rc = WM.relRect(btn);
    WM.menu(AU_TPL.map(tp => ({
      label: tp.name,
      run: () => {
        st.draft = { name: tp.name, cmd: tp.cmd, kind: tp.kind, every: tp.every || 60, at: tp.at || '08:00', days: tp.days ? tp.days.slice() : AU_NONE(), notify: tp.notify, on: true };
        auRenderForm(st);
      },
    })), { x: rc.x, y: rc.y });
  }

  async function auSaveForm(st) {
    auCollect(st);
    const d = st.draft;
    let err = '';
    if (!d.name.trim()) err = 'Dă un nume sarcinii.';
    else if (!d.cmd.trim()) err = 'Scrie comanda.';
    else if (d.kind === 'every' && !(d.every >= 1)) err = 'Intervalul trebuie să fie de cel puțin un minut.';
    else if ((d.kind === 'daily' || d.kind === 'weekly') && !d.at) err = 'Alege ora.';
    else if (d.kind === 'weekly' && !d.days.some(Boolean)) err = 'Alege cel puțin o zi.';
    if (err) return WM.msgbox('Automatizări', err, ['ok'], 'warn');
    const ok = await auSave(st, {
      id: st.editing || undefined, name: d.name.trim(), cmd: d.cmd.trim(), kind: d.kind,
      every: d.every, at: d.at, days: d.days, notify: d.notify, on: d.on,
    });
    if (!ok) return;
    st.view = st.editing ? 'detail' : 'list';
    st.detailId = st.editing;
    auShow(st);
  }

  WM.register({
    id: 'automatizari', name: 'Automatizări', icon: 'automatizari', group: 'programe',
    todayOrder: 60,
    today: async () => {
      const bad = ((await WM.api('/tasks')).items || []).filter(t => { const l = auLast(t); return l && l.code !== 0; });
      if (!bad.length) return null;
      return {
        icon: 'automatizari',
        t1: `Automatizări: ${bad.length} ${bad.length === 1 ? 'eșuată' : 'eșuate'}`,
        t2: bad[0].name,
        open: () => WM.open('automatizari'),
      };
    },
    build(win, st, r) {
      st.r = r; st.gen = 0; st.view = 'list'; st.items = [];
      st.body = h('div', { class: 'body' });
      win.append(st.body);
    },
    async show(win, st, arg) {
      if (arg?.id) { st.detailId = arg.id; st.view = 'detail'; }
      else if (st.view === 'text' || st.view === 'form') st.view = 'list';
      try { await auFetch(st); auShow(st); } catch (e) { WM.msgbox('Automatizări', e.message, ['ok'], 'warn'); }
    },
    hide(win, st) { st.gen++; },
    onOk(win, st) {
      if (st.view === 'text') st.back();
      else if (st.view === 'list') WM.close();
      else auList(st);
    },
  });

  // =====================================================================
  // 3) Spațiu de stocare
  // =====================================================================
  const spCls = pc => (pc >= 40 ? 'sp-c4' : pc >= 15 ? 'sp-c3' : pc >= 5 ? 'sp-c2' : 'sp-c1');

  async function spLoad(st, path) {
    st.path = path;
    const my = (st.seq = (st.seq || 0) + 1);
    WM.setTitle(st.r, path === '/' ? 'Acasă' : WM.baseName(path));
    WM.soft(st.r, path !== '/' ? { label: 'Sus', run: () => spLoad(st, WM.parentOf(path)) } : null, { label: 'Meniu', menu: [
      { label: 'Reîmprospătare', run: () => spLoad(st, st.path) },
      { label: 'Mergi la Acasă', run: () => spLoad(st, '/') },
    ] });
    st.pDirs.innerHTML = '';
    st.pDirs.append(h('div', { class: 'empty' }, 'Se calculează…'));
    let d = null;
    try { d = await WM.api('/du?path=' + encodeURIComponent(path)); }
    catch (e) { if (my === st.seq) WM.msgbox('Spațiu de stocare', e.message, ['ok'], 'warn'); }
    if (my !== st.seq) return;
    st.data = d;
    spRender(st);
  }

  async function spDelete(st, b) {
    if (await WM.msgbox('Ștergere', `Muți „${WM.baseName(b.path)}” în coș?`, ['Da', 'Nu'], 'question') !== 0) return;
    try {
      await WM.api('/delete', { json: { path: b.path } });
      WM.bubble('Coș', 'Fișierul a fost mutat în coș.', { icon: 'info', timeout: 3000 });
    } catch (e) { return WM.msgbox('Spațiu de stocare', e.message, ['ok'], 'warn'); }
    spLoad(st, st.path);
  }

  function spMenu(st, b) {
    return [
      { label: 'Deschidere', run: () => WM.openFile(b.path) },
      { label: 'Arată în Explorator', run: () => { st.tabs.show(0); spLoad(st, WM.parentOf(b.path)); } },
      '-',
      { label: 'Ștergere', run: () => spDelete(st, b) },
    ];
  }

  function spRender(st) {
    const d = st.data;
    st.disk.innerHTML = '';
    st.trash.innerHTML = '';
    st.pDirs.innerHTML = '';
    st.pBig.innerHTML = '';
    if (!d) { st.pDirs.append(h('div', { class: 'empty' }, 'Nu s-a putut calcula spațiul.')); return; }
    const total = d.disk?.total || 0;
    const free = d.disk?.free || 0;
    const pct = total ? Math.min(100, Math.max(0, (total - free) / total * 100)) : 0;
    st.disk.append(
      h('div', { class: 'sp-disk-bar' }, h('i', { style: { width: pct.toFixed(1) + '%' } })),
      h('div', { class: 'sp-disk-txt' }, `${fsz(free)} liberi din ${fsz(total)}`));
    if (d.trash != null) {
      st.trash.append(h('span', {}, `Coșul de gunoi ocupă ${fsz(d.trash)}`),
        h('button', { class: 'btn', onclick: () => WM.open('cos') }, 'Deschide coșul'));
    }
    // dosarul curent, sortat după mărime
    const items = (d.items || []).slice().sort((a, b) => (b.size || 0) - (a.size || 0));
    const sum = d.total || items.reduce((s, x) => s + (x.size || 0), 0) || 1;
    if (d.partial) st.pDirs.append(h('div', { class: 'note pad' }, 'Scanare parțială: unele dosare sunt prea mari.'));
    st.pDirs.append(WM.list(items.map(it => {
      const p = WM.joinPath(st.path, it.name);
      const pc = (it.size || 0) / sum * 100;
      return {
        icon: it.dir ? 'folder' : WM.kindIco(WM.MIMEK(it.name)),
        t1: it.name,
        t2: h('div', { class: 'sp-bar ' + spCls(pc) }, h('i', { style: { width: Math.max(pc, 0.6).toFixed(1) + '%' } })),
        r: fsz(it.size),
        onclick: () => (it.dir ? spLoad(st, p) : WM.openFile(p)),
      };
    }), { empty: 'Dosarul este gol.' }));
    // cele mai mari fișiere
    const big = d.big || [];
    st.pBig.append(
      h('div', { class: 'note pad' }, `Cele mai mari în ${st.path === '/' ? 'Acasă' : st.path}`),
      WM.list(big.map(b => ({
        icon: WM.kindIco(WM.MIMEK(WM.baseName(b.path))),
        t1: WM.baseName(b.path),
        t2: b.path,
        r: fsz(b.size),
        onclick: () => WM.openFile(b.path),
        hold: () => spMenu(st, b),
      })), { empty: 'Niciun fișier mare.' }));
  }

  WM.register({
    id: 'spatiu', name: 'Spațiu de stocare', icon: 'spatiu', group: 'programe',
    build(win, st, r) {
      st.r = r; st.seq = 0; st.path = '/';
      st.disk = h('div', { class: 'sp-disk' });
      st.trash = h('div', { class: 'sp-trash' });
      st.pDirs = h('div', {});
      st.pBig = h('div', {});
      st.tabs = WM.tabs([{ title: 'Dosare', el: st.pDirs }, { title: 'Cele mai mari fișiere', el: st.pBig }]);
      win.append(st.disk, st.trash, st.tabs);
    },
    show(win, st) { spLoad(st, st.path || '/'); },
    hide(win, st) { st.seq = (st.seq || 0) + 1; },
  });
})();
