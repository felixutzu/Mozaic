(() => {
'use strict';
// Mozaic Clasic — aplicații de fundal: Descărcări, Citește mai târziu, Primite.
const { h } = WM;

document.head.append(h('style', {}, `
.fd-top { flex: none; display: flex; flex-direction: column; gap: 3px; padding: 3px 4px; background: var(--face); border-bottom: 1px solid #a0a0a0; }
.fd-row { display: flex; gap: 3px; align-items: center; }
.fd-row .fld { flex: 1; min-width: 0; height: 20px; }
.fd-row .btn { flex: none; min-height: 20px; }
.fd-row span { flex: none; font-size: 11px; }
.fd-sel { height: 20px; font-size: 11px; flex: 1; min-width: 0; }
`));

// ---------- Utilitare comune ----------
const fmtN = s => String(s).replace('.', ',');
const sz = b => (b == null ? '' : fmtN(WM.size(b)));
const when = t => (t ? WM.shortDate(t) + ' ' + WM.hm(new Date(t)) : '');
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const copy = async text => {
  try {
    await navigator.clipboard.writeText(text);
    WM.bubble('Mozaic', 'Copiat în clipboard.', { icon: 'doc', buttons: [], timeout: 2000 });
  } catch (e) {
    WM.msgbox('Copiere', 'Nu s-a putut copia în clipboard.', ['ok'], 'warn');
  }
};
const fail = (title, e) => WM.msgbox(title, (e && e.message) || 'Eroare necunoscută.', ['ok'], 'warn');

// ============================================================
// 1) Descărcări — serverul descarcă fișierele pe disc
// ============================================================
WM.register({
  id: 'descarcari', name: 'Descărcări', icon: 'download',
  build(win, st, r) {
    st.timer = 0; st.visible = false;
    st.url = h('input', { class: 'fld', placeholder: 'Lipiți un link…', spellcheck: 'false', autocapitalize: 'none' });
    st.mode = h('select', { class: 'fld fd-sel' },
      [['auto', 'Automat'], ['audio', 'Doar audio (MP3)'], ['video', 'Video'], ['file', 'Fișier']].map(([v, l]) => h('option', { value: v }, l)));
    st.body = h('div', { class: 'body' });

    const paste = async () => {
      try {
        const t = await navigator.clipboard.readText();
        st.url.value = (t || '').trim();
      } catch (e) {
        fail('Lipire', new Error('Nu se poate citi din clipboard. Lipiți linkul în câmp cu degetul ținut apăsat.'));
      }
    };

    const load = async (poll) => {
      clearTimeout(st.timer); st.timer = 0;
      let items;
      try { items = (await WM.api('/dl')).items || []; }
      catch (e) { if (!poll) fail('Descărcări', e); return; }
      items.sort((a, b) => (b.t || 0) - (a.t || 0));

      const menuFor = it => {
        const m = [];
        const done = it.state === 'done' && it.path;
        if (done) m.push({ label: 'Deschidere', run: () => WM.openFile(it.path) });
        if (done) m.push({ label: 'Descărcare pe telefon', run: () => { location.href = WM.fileUrl(it.path, true); } });
        if (it.path) m.push({ label: 'Arată în Explorator', run: () => WM.open('explorator', { path: WM.parentOf(it.path) }) });
        if (it.state === 'running') m.push({ label: 'Anulare', run: async () => {
          try { await WM.api('/dl/cancel', { json: { id: it.id } }); await load(); } catch (e) { fail('Anulare', e); }
        } });
        if (it.url) m.push({ label: 'Copiere link', run: () => copy(it.url) });
        return m;
      };

      const stateTxt = it => {
        if (it.state === 'running') return (it.pct != null ? Math.round(it.pct) + '%' : 'pornire…') + (it.size ? ' · ' + sz(it.size) : '');
        if (it.state === 'done') return 'gata' + (it.size ? ' · ' + sz(it.size) : '');
        if (it.state === 'error') return 'eroare: ' + (it.error || 'necunoscută');
        if (it.state === 'cancelled') return 'anulată';
        return it.state || '';
      };

      const rows = items.map(it => {
        const name = it.name || it.url || '';
        const probe = it.name || ((it.url || '').split('?')[0].split('/').pop() || '');
        return {
          icon: WM.kindIco(WM.MIMEK(probe)),
          t1: name || '…',
          t2: stateTxt(it),
          r: it.t ? WM.hm(new Date(it.t)) : '',
          onclick: () => { if (it.state === 'done' && it.path) WM.openFile(it.path); },
          hold: () => menuFor(it),
        };
      });

      const top = st.body.scrollTop;
      st.body.innerHTML = '';
      st.body.append(WM.list(rows, { empty: 'Nicio descărcare. Lipiți un link sus și apăsați Descărcare.' }));
      st.body.scrollTop = top;

      const busy = items.some(i => i.state === 'running');
      if (busy && st.visible) st.timer = setTimeout(() => load(true), 1500);
    };
    st.load = load;

    const start = async () => {
      const url = st.url.value.trim();
      if (!url) return WM.msgbox('Descărcări', 'Lipiți mai întâi un link.', ['ok'], 'warn');
      try {
        await WM.api('/dl/start', { json: { url, mode: st.mode.value, folder: '/Downloads' } });
        st.url.value = '';
        await load();
      } catch (e) { fail('Descărcare', e); }
    };

    win.append(
      h('div', { class: 'fd-top' },
        h('div', { class: 'fd-row' }, st.url, h('button', { class: 'btn', onclick: paste }, 'Lipire')),
        h('div', { class: 'fd-row' }, h('span', {}, 'Mod:'), st.mode)),
      st.body);

    WM.soft(r, { label: 'Descărcare', run: start }, {
      label: 'Meniu', menu: [
        { label: 'Golire listă', run: async () => {
          try { await WM.api('/dl/clear', { json: {} }); await load(); } catch (e) { fail('Golire listă', e); }
        } },
        { label: 'Deschide dosarul Downloads', run: () => WM.open('explorator', { path: '/Downloads' }) },
        '-',
        { label: 'Ajutor', run: () => WM.msgbox('Ajutor', 'Descărcările se fac pe server, cu viteza lui, iar fișierele ajung în dosarul Downloads. Funcționează cu YouTube și alte site-uri video, și cu linkuri directe către fișiere (PDF, arhive, MP3 etc.). Modul „Doar audio” salvează MP3. Țineți apăsat pe o descărcare pentru opțiuni.', ['ok'], 'info') },
      ],
    });
  },
  show(win, st, arg) {
    st.visible = true;
    if (arg && arg.url) st.url.value = arg.url;
    st.load();
  },
  hide(win, st) {
    st.visible = false;
    clearTimeout(st.timer); st.timer = 0;
  },
  kill(st) { st.visible = false; clearTimeout(st.timer); },
  today: async () => {
    const items = (await WM.api('/dl')).items || [];
    const run = items.filter(i => i.state === 'running');
    if (!run.length) return null;
    const f = run[0];
    return {
      icon: 'download',
      t1: `Se descarcă ${run.length} ${run.length === 1 ? 'fișier' : 'fișiere'}`,
      t2: `${f.name || f.url} · ${Math.round(f.pct || 0)}%`,
      open: () => WM.open('descarcari'),
    };
  },
  todayOrder: 45,
});

// ============================================================
// 2) Citește mai târziu — pagini salvate pentru citit offline
// ============================================================
WM.register({
  id: 'citeste', name: 'Citește mai târziu', icon: 'doc',
  build(win, st, r) {
    st.filter = 'toate'; st.timer = 0; st.visible = false;
    st.url = h('input', { class: 'fld', placeholder: 'Adresa paginii…', spellcheck: 'false', autocapitalize: 'none' });
    st.body = h('div', { class: 'body' });

    const mark = async (it, done) => {
      try { await WM.api('/read/mark', { json: { id: it.id, done } }); await load(); }
      catch (e) { fail('Marcare', e); }
    };

    const del = async it => {
      const b = await WM.msgbox('Ștergere', 'Ștergeți articolul doar din listă sau și fișierele salvate?', ['Doar din listă', 'Și fișierele', 'Anulare'], 'question');
      if (b < 0 || b === 2) return;
      try { await WM.api('/read/delete', { json: { id: it.id, files: b === 1 } }); await load(); }
      catch (e) { fail('Ștergere', e); }
    };

    const openItem = async it => {
      if (it.state === 'error') return WM.msgbox('Citește mai târziu', it.error || 'Pagina nu a putut fi salvată.', ['ok'], 'warn');
      if (it.state !== 'done' || !it.html) return;
      window.open(WM.fileUrl(it.html), '_blank');
      if (!it.done) await mark(it, true);
    };

    const menuFor = it => {
      const ok = it.state === 'done';
      const m = [];
      if (ok) m.push({ label: 'Deschidere', run: () => openItem(it) });
      if (ok && it.pdf) m.push({ label: 'PDF', run: () => window.open(WM.fileUrl(it.pdf), '_blank') });
      if (it.url) m.push({ label: 'Pagina originală', run: () => window.open(it.url, '_blank', 'noopener') });
      if (ok) m.push({ label: it.done ? 'Marcare necitit' : 'Marcare citit', run: () => mark(it, !it.done) });
      m.push({ label: 'Ștergere', run: () => del(it) });
      return m;
    };

    const load = async (poll) => {
      clearTimeout(st.timer); st.timer = 0;
      let items;
      try { items = (await WM.api('/read')).items || []; }
      catch (e) { if (!poll) fail('Citește mai târziu', e); return; }
      items.sort((a, b) => (b.t || 0) - (a.t || 0));
      const shown = items.filter(i => st.filter === 'toate' || !i.done);

      const rows = shown.map(it => {
        const site = it.site || host(it.url);
        const words = it.words || 0;
        const t2 = it.state === 'running' ? 'se salvează…'
          : it.state === 'error' ? 'eroare: ' + (it.error || 'necunoscută')
          : [site, `${words} cuvinte (~${Math.max(1, Math.round(words / 200))} min de citit)`, when(it.t)].filter(Boolean).join(' · ');
        return {
          icon: 'doc',
          t1: h('span', { style: it.done ? {} : { fontWeight: 'bold' } }, it.title || it.url || '…'),
          t2,
          onclick: () => openItem(it),
          hold: () => menuFor(it),
        };
      });

      const top = st.body.scrollTop;
      st.body.innerHTML = '';
      st.body.append(WM.list(rows, { empty: st.filter === 'necitite' ? 'Nimic necitit.' : 'Nimic salvat. Scrieți o adresă sus și apăsați Salvare.' }));
      st.body.scrollTop = top;

      const busy = items.some(i => i.state === 'running');
      if (busy && st.visible) st.timer = setTimeout(() => load(true), 2000);
    };
    st.load = load;

    const save = async () => {
      const url = st.url.value.trim();
      if (!url) return WM.msgbox('Citește mai târziu', 'Scrieți adresa paginii.', ['ok'], 'warn');
      try {
        await WM.api('/read/add', { json: { url } });
        st.url.value = '';
        await load();
      } catch (e) { fail('Salvare', e); }
    };

    win.append(
      h('div', { class: 'fd-top' }, h('div', { class: 'fd-row' }, st.url)),
      st.body);

    WM.soft(r, { label: 'Salvare', run: save }, {
      label: 'Meniu', menu: () => [
        { label: 'Filtru', sub: [
          { label: 'Necitite', checked: st.filter === 'necitite', run: () => { st.filter = 'necitite'; load(); } },
          { label: 'Toate', checked: st.filter === 'toate', run: () => { st.filter = 'toate'; load(); } },
        ] },
        '-',
        { label: 'Ajutor', run: () => WM.msgbox('Ajutor', 'Citește mai târziu salvează o copie a paginii, ca s-o citiți oricând, chiar fără rețea. Scrieți sau lipiți adresa și apăsați Salvare. Articolul apare în listă cu numărul de cuvinte și timpul de citit. Atingeți un articol ca să-l deschideți; el se marchează citit. Țineți apăsat pentru PDF, pagina originală, marcare sau ștergere.', ['ok'], 'info') },
      ],
    });
  },
  show(win, st, arg) {
    st.visible = true;
    if (arg && arg.url) st.url.value = arg.url;
    st.load();
  },
  hide(win, st) {
    st.visible = false;
    clearTimeout(st.timer); st.timer = 0;
  },
  kill(st) { st.visible = false; clearTimeout(st.timer); },
  today: async () => {
    const items = ((await WM.api('/read')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0));
    const unread = items.filter(i => !i.done);
    if (!unread.length) return null;
    const n = unread.length;
    return {
      icon: 'doc',
      t1: `${n} ${n === 1 ? 'articol' : 'articole'} de citit`,
      t2: unread[0].title || unread[0].url || '',
      open: () => WM.open('citeste'),
    };
  },
  todayOrder: 55,
});

// ============================================================
// 3) Primite — ce a fost trimis din meniul Partajare al telefonului
// ============================================================
WM.register({
  id: 'primite', name: 'Primite', icon: 'upload',
  build(win, st, r) {
    st.items = [];
    st.body = h('div', { class: 'body' });

    const del = async it => {
      try { await WM.api('/inbox/delete', { json: { id: it.id } }); await load(); }
      catch (e) { fail('Ștergere', e); }
    };

    const clearAll = async () => {
      if (!st.items.length) return;
      const b = await WM.msgbox('Ștergere toate', `Ștergeți cele ${st.items.length} elemente primite?`, ['Da', 'Nu'], 'question');
      if (b !== 0) return;
      try { await WM.api('/inbox/delete', { json: { all: true } }); await load(); }
      catch (e) { fail('Ștergere toate', e); }
    };

    const plain = it => it.url || it.text || (it.files || []).map(WM.baseName).join('\n');

    const openItem = async it => {
      if (it.url) {
        return WM.menu([
          { label: 'Deschide în Internet', run: () => WM.open('browser', { url: it.url }) },
          { label: 'Deschide în browserul telefonului', run: () => window.open(it.url, '_blank', 'noopener') },
          { label: 'Descarcă pe server', run: () => WM.open('descarcari', { url: it.url }) },
          { label: 'Citește mai târziu', run: () => WM.open('citeste', { url: it.url }) },
          { label: 'Copiere', run: () => copy(it.url) },
        ], { x: 14, y: 40 });
      }
      const files = it.files || [];
      if (files.length === 1) return WM.openFile(files[0]);
      if (files.length > 1) {
        return WM.menu(files.map(f => ({ label: WM.baseName(f), run: () => WM.openFile(f) })), { x: 14, y: 40 });
      }
      const b = await WM.msgbox('Text primit', it.text || '', ['Copiere', 'Închidere'], 'info');
      if (b === 0) copy(it.text || '');
    };

    const rowFor = it => {
      const files = it.files || [];
      let icon, t1;
      if (it.url) { icon = 'globe'; t1 = it.title || it.url; }
      else if (files.length) {
        icon = WM.kindIco(WM.MIMEK(WM.baseName(files[0])));
        t1 = WM.baseName(files[0]) + (files.length > 1 ? ` și încă ${files.length - 1}` : '');
      } else {
        icon = 'note';
        t1 = (it.text || '').replace(/\s+/g, ' ').trim().slice(0, 60) || '(gol)';
      }
      return {
        icon, t1,
        t2: when(it.t),
        onclick: () => openItem(it),
        hold: () => [
          { label: 'Ștergere', run: () => del(it) },
          { label: 'Copiere', run: () => copy(plain(it)) },
        ],
      };
    };

    async function load() {
      try { st.items = (await WM.api('/inbox')).items || []; }
      catch (e) { fail('Primite', e); return; }
      st.items.sort((a, b) => (b.t || 0) - (a.t || 0));
      st.body.innerHTML = '';
      st.body.append(WM.list(st.items.map(rowFor), { empty: 'Nimic primit. Din orice aplicație: Partajare → Mozaic.' }));
    }
    st.load = load;

    win.append(st.body);

    WM.soft(r, null, {
      label: 'Meniu', menu: () => [
        { label: 'Ștergere toate', run: clearAll },
        '-',
        { label: 'Cum trimit aici?', run: () => WM.msgbox('Cum trimit aici?', 'Instalați aplicația pe ecranul principal din meniul browserului (Adăugare pe ecranul de pornire), apoi în orice aplicație apăsați Partajare → Mozaic Clasic.', ['ok'], 'info') },
      ],
    });
  },
  show(win, st) { st.load(); },
  kill(st) { st.items = []; },
  today: async () => {
    const items = (await WM.api('/inbox')).items || [];
    const day = Date.now() - 86400000;
    const n = items.filter(i => (i.t || 0) >= day).length;
    if (!n) return null;
    return {
      icon: 'upload',
      t1: `${n} ${n === 1 ? 'element primit' : 'elemente primite'}`,
      open: () => WM.open('primite'),
    };
  },
  todayOrder: 12,
});

})();
