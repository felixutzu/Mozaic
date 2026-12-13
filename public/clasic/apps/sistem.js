'use strict';
// Aplicațiile de sistem ale Mozaic Clasic: Programe, Setări, Explorator, Editor, Internet, Linie de comandă, Căutare etc.
(() => {
const { h, ico } = WM;

document.head.append(h('style', {}, `
.ex-top { flex: none; display: flex; gap: 3px; padding: 2px 3px; background: var(--face); border-bottom: 1px solid #a0a0a0; align-items: center; }
.ex-top .dd { flex: 1; min-width: 0; display: flex; align-items: center; gap: 3px; padding: 1px 3px; border: 1px solid #7f9db9; background: #fff; height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
.ex-top .dd .ico { width: 14px; height: 14px; flex: none; }
.ex-top .dd span { overflow: hidden; text-overflow: ellipsis; }
.ex-top .srt { width: 60px; height: 19px; border: 1px solid #7f9db9; background: #fff; text-align: left; padding: 0 3px; font-size: 10px; }
.ie-top { flex: none; display: flex; gap: 2px; padding: 2px; background: linear-gradient(180deg, #f4f4f4, #dcdcdc); border-bottom: 1px solid #999; align-items: center; }
.ie-top .fld { height: 19px; flex: 1; min-width: 0; font-size: 10.5px; }
.ie-go { width: 22px; height: 19px; border: 1px solid #3c7a2a; border-radius: 3px; background: linear-gradient(180deg, #a6e38c, #3e9a2a); color: #fff; font-weight: bold; font-size: 11px; display: grid; place-items: center; }
.ie-prog { height: 2px; background: #3c9a3c; width: 0; transition: width .3s, opacity .4s; flex: none; }
.ie-stage { flex: 1; position: relative; background: #fff; }
.ie-msg { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; text-align: center; padding: 10px; color: #555; background: #f4f4f4; }
.term-box { flex: 1; min-height: 0; background: #000; padding: 2px 0 0 2px; }
.term-box .xterm { height: 100%; }
.ed-area { flex: 1; width: 100%; border: 0; outline: none; resize: none; padding: 4px 5px; font-size: 11px; line-height: 1.4; font-family: var(--font); }
.ed-area.code { font-family: "Courier New", monospace; font-size: 10.5px; white-space: pre; overflow: auto; }
.st-big { font-size: 12px; font-weight: bold; margin: 6px 0 2px; }
.kv { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; padding: 4px 6px; }
.kv b { font-weight: normal; color: var(--sub); }
.themes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px 6px; }
.themes button { height: 34px; border: 1px solid #555; color: #fff; font-size: 10px; text-shadow: 0 1px 1px #000; display: flex; align-items: flex-end; padding: 2px 3px; }
.themes button.on { outline: 2px solid #000; outline-offset: 1px; }
.cm-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 6px; }
.cm-b { height: 56px; border: 1px solid #555; border-radius: 4px; background: linear-gradient(180deg, #f6f6f6, #cfcfcf); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 9.5px; text-align: center; padding: 2px; }
.cm-b .ico { width: 22px; height: 22px; }
.cm-b.on { background: linear-gradient(180deg, #c8e8ff, #5aa0e6); color: #000; border-color: #1d4ea8; }
.cm-b.on::after { content: "pornit"; font-size: 8px; color: #0b2f7a; }
`));

const allApps = () => Object.values(WM.apps());

// ---------- Programe ----------
WM.register({
  id: 'programe', name: 'Programe', icon: 'programs', group: 'sistem-ascuns', hidden: true,
  build(win, st, r) {
    st.body = h('div', { class: 'body' });
    win.append(st.body);
    st.render = folder => {
      st.folder = folder;
      WM.setTitle(r, folder || 'Programe');
      const apps = allApps().filter(a => a.group === 'programe' && !a.hidden && (folder ? a.folder === folder : true));
      const items = [];
      if (!folder) {
        const folders = [...new Set(apps.map(a => a.folder).filter(Boolean))].sort();
        for (const f of folders) items.push({ icon: 'folder', label: f, onclick: () => st.render(f) });
        for (const a of apps.filter(a => !a.folder).sort((x, y) => x.name.localeCompare(y.name, 'ro'))) items.push({ icon: a.icon, label: a.name, onclick: () => WM.open(a.id) });
      } else for (const a of apps.sort((x, y) => x.name.localeCompare(y.name, 'ro'))) items.push({ icon: a.icon, label: a.name, onclick: () => WM.open(a.id) });
      st.body.innerHTML = ''; st.body.append(WM.grid(items));
      WM.soft(r, folder ? { label: 'Sus', run: () => st.render(null) } : null, { label: 'Meniu', menu: () => [{ label: 'Setări', run: () => WM.open('setari') }, { label: 'Manager activități', run: () => WM.open('set-activitati') }] });
    };
    st.render(null);
  },
  show(win, st) { st.render(st.folder || null); },
  onOk(win, st) { if (st.folder) st.render(null); else WM.close(); },
});

// ---------- Setări (trei file: Personal, Sistem, Conexiuni) ----------
WM.register({
  id: 'setari', name: 'Setări', icon: 'settings', group: 'sistem-ascuns', hidden: true,
  build(win, st, r) {
    const page = tab => {
      const apps = allApps().filter(a => a.group === 'setari' && a.tab === tab).sort((x, y) => x.name.localeCompare(y.name, 'ro'));
      return WM.grid(apps.map(a => ({ icon: a.icon, label: a.name, onclick: () => WM.open(a.id) })));
    };
    st.make = () => {
      win.innerHTML = '';
      win.append(WM.tabs([{ title: 'Personal', el: page('personal') }, { title: 'Sistem', el: page('sistem') }, { title: 'Conexiuni', el: page('conexiuni') }]));
    };
    st.make();
    WM.soft(r, null, null);
  },
  show(win, st) { st.make(); },
});

// ---------- Ajutor ----------
WM.register({
  id: 'ajutor', name: 'Ajutor', icon: 'help', group: 'sistem-ascuns', hidden: true,
  build(win) {
    const topics = [
      ['Meniul Start', 'Atingeți sigla din colțul din stânga sus (sau butonul din mijlocul barei de jos în stilul 6.5) ca să deschideți meniul Start. Programele folosite recent apar ca iconițe în partea de sus.'],
      ['Ecranul Azi', 'Arată data, proprietarul, programările, sarcinile și notificările. Atingeți un rând ca să deschideți aplicația. Țineți apăsat pe fundal pentru setări.'],
      ['Tastele moi', 'Cele două butoane din bara de jos se schimbă în funcție de aplicație. Cel din dreapta deschide de obicei „Meniu”.'],
      ['Ținut apăsat', 'Țineți apăsat cu degetul sau creionul pe un element până se completează cercul de puncte: apare un meniu cu opțiuni.'],
      ['Butonul ok', 'Butonul „ok” din dreapta sus închide fereastra curentă și vă întoarce unde erați.'],
      ['Tastatura de pe ecran', 'Butonul cu tastatura din mijlocul barei de jos deschide tastatura proprie, cu diacritice.'],
      ['Stilul 6.1 sau 6.5', 'În Setări → Personal → Azi puteți alege între stilul clasic (6.1) și cel cu fagure (6.5), schema de culori și o imagine de fundal.'],
      ['Ecran complet', 'Atingeți iconița cu cele patru colțuri din bara de sus, sau Manager comunicații → Ecran complet.'],
      ['Fișierele', 'Fișierele sunt pe serverul dumneavoastră, aceleași cu cele din Mozaic și din desktopul la distanță.'],
    ];
    const body = h('div', { class: 'body' });
    body.append(WM.hdr('Ajutor', 'Mozaic Clasic'), WM.list(topics.map(([t, d]) => ({ icon: 'question', t1: t, onclick: () => WM.msgbox(t, d, ['ok'], 'info') }))));
    win.append(body);
  },
});

// ---------- Explorator de fișiere ----------
WM.register({
  id: 'explorator', name: 'Explorator', icon: 'folder',
  build(win, st, r) {
    st.path = '/'; st.sort = 'nume'; st.hidden = false;
    const dd = h('button', { class: 'dd' });
    const srt = h('button', { class: 'srt' });
    const body = h('div', { class: 'body' });
    win.append(h('div', { class: 'ex-top' }, dd, srt), body);
    dd.onclick = () => {
      const parts = st.path.split('/').filter(Boolean);
      const items = [{ label: 'Acasă', run: () => load('/') }, ...parts.map((p, i) => ({ label: '  '.repeat(i + 1) + p, run: () => load('/' + parts.slice(0, i + 1).join('/')) }))];
      WM.menu(items, { x: 3, y: 48 });
    };
    srt.onclick = () => WM.menu(['nume', 'dată', 'mărime', 'tip'].map(k => ({ label: k[0].toUpperCase() + k.slice(1), checked: st.sort === k, run: () => { st.sort = k; load(st.path); } })), { x: 160, y: 48 });
    const itemMenu = (it, full) => [
      ...(it.dir ? [{ label: 'Deschidere', run: () => load(full) }] : [{ label: 'Deschidere', run: () => WM.openFile(full) }, { label: 'Descărcare', run: () => { location.href = WM.fileUrl(full, true); } }]),
      { label: 'Partajare prin link…', run: () => WM.open('partajare', { path: full }) },
      ...(!it.dir ? [{ label: 'Versiuni anterioare…', run: () => WM.open('cos', { versions: full }) }] : []),
      ...(WM.MIMEK(it.name) === 'image' ? [{ label: 'Setare ca fundal Azi', run: () => { WM.prefs.wallpaper = full; WM.savePrefs(); WM.bubble('Azi', 'Fundalul a fost schimbat.', { icon: 'image', timeout: 2500 }); } }] : []),
      '-',
      { label: 'Redenumire', run: async () => {
        const n = await WM.ask('Redenumire', 'Nume nou:', it.name); if (!n || n === it.name) return;
        try { await WM.api('/rename', { json: { from: full, to: WM.joinPath(st.path, n) } }); load(st.path); } catch (e) { WM.msgbox('Explorator', e.message, ['ok'], 'warn'); }
      } },
      { label: 'Ștergere', run: async () => {
        if (await WM.msgbox('Explorator', `Mutați „${it.name}”${it.dir ? ' și tot conținutul' : ''} în coșul de gunoi?`, ['Da', 'Nu'], 'question') !== 0) return;
        try { await WM.api('/delete', { json: { path: full } }); load(st.path); WM.bubble('Coș de gunoi', `„${it.name}” a fost mutat în coș.`, { icon: 'info', timeout: 4000, buttons: ['Anulare', 'Închidere'], onbutton: async i => { if (i !== 0) return; const t = await WM.api('/trash'); const x = t.items.find(y => y.orig === full); if (x) { await WM.api('/trash/restore', { json: { id: x.id } }); load(st.path); } } }); } catch (e) { WM.msgbox('Explorator', e.message, ['ok'], 'warn'); }
      } },
      { label: 'Proprietăți', run: () => WM.msgbox('Proprietăți', `${it.name}\n${it.dir ? 'Dosar' : 'Fișier, ' + WM.size(it.size)}\nModificat: ${new Date(it.mtime).toLocaleString('ro-RO')}`, ['ok'], 'info') },
    ];
    async function load(p) {
      try {
        const res = await WM.api('/ls?path=' + encodeURIComponent(p) + (st.hidden ? '&hidden=1' : ''));
        st.path = res.path;
        dd.innerHTML = ''; dd.append(h('span', { html: ico('folder') }), h('span', {}, st.path === '/' ? 'Acasă' : WM.baseName(st.path)), h('span', { style: { marginLeft: 'auto', fontSize: '8px' } }, '▼'));
        srt.textContent = st.sort[0].toUpperCase() + st.sort.slice(1) + ' ▼';
        const items = res.items.slice();
        const cmp = { nume: (a, b) => a.name.localeCompare(b.name, 'ro'), 'dată': (a, b) => b.mtime - a.mtime, 'mărime': (a, b) => b.size - a.size, tip: (a, b) => (a.name.split('.').pop() || '').localeCompare(b.name.split('.').pop() || '') }[st.sort];
        items.sort((a, b) => (b.dir - a.dir) || cmp(a, b));
        body.innerHTML = '';
        if (st.path !== '/') body.append(WM.list([{ icon: 'folder', t1: '..', t2: 'dosarul părinte', onclick: () => load(WM.parentOf(st.path)) }]));
        body.append(WM.list(items.map(it => {
          const full = WM.joinPath(st.path, it.name);
          return { icon: it.dir ? 'folder' : WM.kindIco(WM.MIMEK(it.name)), t1: it.name, r: it.dir ? WM.shortDate(it.mtime) : WM.size(it.size),
            onclick: () => it.dir ? load(full) : WM.openFile(full), hold: () => itemMenu(it, full) };
        }), { empty: 'Nu există elemente.' }));
        body.scrollTop = 0;
      } catch (e) { WM.msgbox('Explorator', e.message, ['ok'], 'warn'); }
    }
    st.load = load;
    WM.soft(r, { label: 'Sus', run: () => { if (st.path !== '/') load(WM.parentOf(st.path)); } }, { label: 'Meniu', menu: () => [
      { label: 'Dosar nou', run: async () => { const n = await WM.ask('Dosar nou', 'Nume:', 'Dosar nou'); if (n) { await WM.api('/mkdir', { json: { path: WM.joinPath(st.path, n) } }).catch(e => WM.msgbox('Explorator', e.message, ['ok'], 'warn')); load(st.path); } } },
      { label: 'Fișier text nou', run: async () => { const n = await WM.ask('Fișier nou', 'Nume:', 'Document.txt'); if (n) { const p = WM.joinPath(st.path, n); await WM.api('/file?path=' + encodeURIComponent(p), { method: 'PUT', body: '' }); WM.open('editor', { path: p }); } } },
      { label: 'Încărcare din telefon…', run: async () => { const f = await WM.pickFiles(); if (f.length) { await WM.uploadFiles(f, st.path); load(st.path); } } },
      '-',
      { label: 'Afișare fișiere ascunse', checked: st.hidden, run: () => { st.hidden = !st.hidden; load(st.path); } },
      { label: 'Reîmprospătare', run: () => load(st.path) },
      { label: 'Salt la…', sub: [['Acasă', '/'], ['Documents', '/Documents'], ['Downloads', '/Downloads'], ['Music', '/Music'], ['Pictures', '/Pictures'], ['Notițe', '/Notițe']].map(([l, p]) => ({ label: l, run: () => load(p) })) },
    ] });
    load('/');
  },
  show(win, st, arg) { if (arg?.path) st.load(arg.path); },
  onOk(win, st) { WM.close(); },
});

// ---------- Editor de text ----------
WM.register({
  id: 'editor', name: 'Editor text', icon: 'doc',
  build(win, st, r) {
    st.ta = h('textarea', { class: 'ed-area', spellcheck: 'false' });
    win.append(st.ta);
    st.ta.addEventListener('input', () => { st.dirty = true; WM.setTitle(r, '*' + WM.baseName(st.path || 'Document nou')); });
    st.save = async () => {
      if (!st.path) { const n = await WM.ask('Salvare', 'Nume fișier:', 'Document.txt'); if (!n) return; st.path = '/Documents/' + n; }
      await WM.api('/file?path=' + encodeURIComponent(st.path), { method: 'PUT', body: st.ta.value });
      st.dirty = false; WM.setTitle(r, WM.baseName(st.path)); WM.bubble('Salvat', st.path, { icon: 'doc', timeout: 1800 });
    };
    WM.soft(r, { label: 'Salvare', run: () => st.save() }, { label: 'Meniu', menu: () => [
      { label: 'Salvare', run: () => st.save() },
      { label: 'Salvare ca…', run: async () => { const n = await WM.ask('Salvare ca', 'Cale:', st.path || '/Documents/Document.txt'); if (n) { st.path = n.startsWith('/') ? n : '/Documents/' + n; st.save(); } } },
      '-',
      { label: 'Inserare dată și oră', run: () => { const d = new Date(); st.ta.setRangeText(d.toLocaleString('ro-RO'), st.ta.selectionStart, st.ta.selectionEnd, 'end'); st.dirty = true; } },
      { label: 'Font monospațiat', checked: st.ta.classList.contains('code'), run: () => st.ta.classList.toggle('code') },
      { label: 'Descărcare', run: () => st.path && (location.href = WM.fileUrl(st.path, true)) },
    ] });
  },
  async show(win, st, arg, r) {
    if (!arg?.path || arg.path === st.path) return;
    if (st.dirty && await WM.msgbox('Editor', 'Salvați modificările?', ['Da', 'Nu'], 'question') === 0) await st.save();
    st.path = arg.path; st.dirty = false;
    WM.setTitle(r, WM.baseName(st.path));
    st.ta.classList.toggle('code', !/\.(txt|md)$/i.test(st.path));
    try { const res = await fetch(WM.fileUrl(st.path)); st.ta.value = res.ok ? await res.text() : ''; } catch { st.ta.value = ''; }
  },
  async onOk(win, st) {
    if (st.dirty) { const a = await WM.msgbox('Editor', 'Salvați modificările?', ['Da', 'Nu', 'Anulare'], 'question'); if (a === 2 || a < 0) return; if (a === 0) await st.save(); }
    st.dirty = false; WM.close();
  },
});

// ---------- Internet (browserul de pe server) ----------
WM.register({
  id: 'browser', name: 'Internet', icon: 'globe',
  build(win, st, r) {
    const url = h('input', { class: 'fld', type: 'url', inputmode: 'url', placeholder: 'http://', spellcheck: 'false', autocapitalize: 'none', autocomplete: 'off' });
    const go = h('button', { class: 'ie-go', onclick: () => nav() }, '➜');
    const prog = h('div', { class: 'ie-prog' });
    const msg = h('div', { class: 'ie-msg' }, 'Se conectează…');
    const stage = h('div', { class: 'ie-stage' }, msg);
    win.append(h('div', { class: 'ie-top' }, url, go), prog, stage);
    const rb = new RemoteBrowser(stage, {
      native: true,
      status: t => { msg.style.display = t ? '' : 'none'; if (t) msg.textContent = t; },
      toast: t => WM.bubble('Internet', t, { icon: 'globe', timeout: 3000 }),
      download: n => WM.notify('Descărcare terminată', n + ' (în Downloads)', 'download'),
      state: m => {
        const t = m.tabs[m.cur];
        if (t && document.activeElement !== url) url.value = t.url === 'about:blank' ? '' : t.url;
        WM.setTitle(r, t?.title ? t.title : 'Internet');
        prog.style.opacity = 1; prog.style.width = '100%'; setTimeout(() => { prog.style.opacity = 0; prog.style.width = '0'; }, 350);
      },
    });
    st.rb = rb;
    rb.attachDesktopKeys(win);
    const nav = () => { rb.nav(url.value); url.blur(); prog.style.opacity = 1; prog.style.width = '40%'; };
    url.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nav(); } });
    url.addEventListener('focus', () => url.select());
    const favs = async () => (await WM.store.get('favorite', [
      { t: 'Wikipedia', u: 'https://ro.m.wikipedia.org' }, { t: 'DuckDuckGo', u: 'https://duckduckgo.com' }, { t: 'Vremea', u: 'https://www.meteoromania.ro' },
    ]));
    st.favMenu = async () => {
      const list = await favs();
      return [...list.map(f => ({ label: f.t, run: () => rb.nav(f.u) })), '-',
        { label: 'Adăugare la favorite', run: async () => { const t = rb.state?.tabs[rb.state.cur]; if (!t) return; const n = await WM.ask('Favorite', 'Nume:', t.title || t.url); if (!n) return; list.push({ t: n, u: t.url }); await WM.store.set('favorite', list); WM.bubble('Favorite', 'Adăugat: ' + n, { icon: 'star', timeout: 2000 }); } },
        { label: 'Organizare favorite…', run: async () => { if (!list.length) return; const i = await WM.msgbox('Favorite', 'Ștergeți ultimul favorit adăugat?\n' + list[list.length - 1].t, ['Da', 'Nu'], 'question'); if (i === 0) { list.pop(); await WM.store.set('favorite', list); } } }];
    };
    let favCache = [];
    const refreshFav = async () => { favCache = await st.favMenu(); };
    refreshFav();
    WM.soft(r, { label: 'Înapoi', run: () => rb.back() }, { label: 'Meniu', menu: () => { refreshFav(); return [
      { label: 'Pagina de pornire', run: () => rb.home() },
      { label: 'Favorite', sub: () => favCache },
      { label: 'Înainte', run: () => rb.fwd() },
      { label: 'Reîmprospătare', run: () => rb.reload() },
      { label: 'Oprire', run: () => rb.stop() },
      '-',
      { label: 'File', sub: () => [...(rb.state?.tabs || []).map((t, i) => ({ label: (t.title || t.url).slice(0, 26), checked: i === rb.state.cur, run: () => rb.tab(i) })), '-',
        { label: 'Filă nouă', run: () => rb.newTab() }, { label: 'Închidere filă', run: () => rb.closeTab(rb.state?.cur || 0) }] },
      { label: 'Vizualizare', sub: [{ label: 'Mobil', checked: rb.mobile !== false, run: () => rb.setMobile(true) }, { label: 'Desktop', checked: rb.mobile === false, run: () => rb.setMobile(false) }] },
      { label: 'Tastatură', run: () => rb.showKeyboard() },
      { label: 'Deschidere în browserul telefonului', run: () => { const t = rb.state?.tabs[rb.state.cur]; if (t) window.open(t.url, '_blank', 'noopener'); } },
    ]; } });
    rb.connect();
  },
  show(win, st, arg) {
    st.rb.connect(); setTimeout(() => st.rb.hello(), 250);
    if (arg?.url) { const go = () => st.rb.open ? st.rb.newTab(arg.url) : setTimeout(go, 300); go(); }
  },
  hide(win, st) { st.rb.close(); },
  kill(st) { st.rb.close(); },
});

// ---------- Linie de comandă ----------
WM.register({
  id: 'terminal', name: 'Linie de comandă', icon: 'term',
  build(win, st, r) {
    const box = h('div', { class: 'term-box' });
    win.append(box);
    const term = new Terminal({ fontSize: 10, fontFamily: '"Courier New", ui-monospace, monospace', theme: { background: '#000', foreground: '#c0c0c0', cursor: '#7fff7f' }, cursorBlink: true, scrollback: 3000 });
    const fit = new FitAddon.FitAddon();
    term.loadAddon(fit); term.open(box);
    st.term = term;
    const send = d => st.ws?.readyState === 1 && st.ws.send(d);
    term.onData(send);
    st.resize = () => { try { fit.fit(); send('\x00' + JSON.stringify({ cols: term.cols, rows: term.rows })); } catch { /* ascuns */ } };
    new ResizeObserver(() => { if (!win.classList.contains('hidden-win')) st.resize(); }).observe(box);
    st.connect = () => {
      const ws = new WebSocket(`wss://${location.host}/api/term`); st.ws = ws;
      ws.onopen = () => { st.resize(); term.focus(); };
      ws.onmessage = e => term.write(e.data);
      ws.onclose = () => { term.write('\r\n[sesiune închisă — apăsați o tastă]\r\n'); const d = term.onData(() => { d.dispose(); term.reset(); st.connect(); }); };
    };
    st.connect();
    WM.soft(r, { label: 'Ctrl+C', run: () => send('\x03') }, { label: 'Meniu', menu: [
      { label: 'Tab', run: () => send('\t') }, { label: 'Esc', run: () => send('\x1b') },
      { label: 'Săgeată sus', run: () => send('\x1b[A') }, { label: 'Săgeată jos', run: () => send('\x1b[B') },
      '-', { label: 'Golire ecran', run: () => send('clear\r') }, { label: 'Sesiune nouă', run: () => { st.ws?.close(); } },
    ] });
    WM.setOk(r, 'x');
  },
  show(win, st) { setTimeout(() => { st.resize(); st.term.focus(); }, 200); },
  kill(st) { st.ws?.close(); st.term?.dispose(); },
});

// ---------- Căutare ----------
WM.register({
  id: 'cautare', name: 'Căutare', icon: 'search',
  build(win, st, r) {
    const q = h('input', { class: 'fld', placeholder: 'Ce căutați?', autocapitalize: 'none', spellcheck: 'false' });
    const type = h('select', { class: 'fld' }, ['Toate', 'Programe', 'Fișiere', 'Internet'].map(t => h('option', {}, t)));
    const out = h('div');
    win.append(h('div', { class: 'body' }, h('div', { class: 'form' }, h('label', {}, 'Căutare:', q), h('label', {}, 'Tip:', type)), out));
    const run = async () => {
      const v = q.value.trim(); out.innerHTML = '';
      if (!v) return;
      if (type.value === 'Internet') { WM.open('browser', { url: 'https://duckduckgo.com/?q=' + encodeURIComponent(v) }); return; }
      const res = [];
      if (type.value !== 'Fișiere') {
        const apps = allApps().filter(a => !a.hidden && a.name.toLowerCase().includes(v.toLowerCase()));
        if (apps.length) res.push({ group: 'Programe' }, ...apps.map(a => ({ icon: a.icon, t1: a.name, onclick: () => WM.open(a.id) })));
      }
      if (type.value !== 'Programe' && v.length > 1) {
        const f = await WM.api('/search?q=' + encodeURIComponent(v)).catch(() => ({ items: [] }));
        if (f.items.length) res.push({ group: `Fișiere (${f.items.length})` }, ...f.items.map(it => ({ icon: it.dir ? 'folder' : WM.kindIco(WM.MIMEK(it.name)), t1: it.name, t2: WM.parentOf(it.path), onclick: () => it.dir ? WM.open('explorator', { path: it.path }) : WM.openFile(it.path) })));
      }
      res.push({ group: 'Internet' }, { icon: 'globe', t1: `Căutare „${v}” pe Internet`, onclick: () => WM.open('browser', { url: 'https://duckduckgo.com/?q=' + encodeURIComponent(v) }) });
      out.append(WM.list(res));
    };
    q.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    st.q = q;
    WM.soft(r, { label: 'Căutare', run }, null);
  },
  show(win, st) { setTimeout(() => st.q.focus(), 150); },
});

// ---------- Scurtături ----------
WM.register({ id: 'rdp', name: 'Desktop la distanță', icon: 'rdp', url: () => `https://${location.hostname}:3001/` });
WM.register({ id: 'taram', name: 'Tărâm', icon: 'tree', folder: 'Jocuri', url: () => `http://${location.hostname}/` });
WM.register({ id: 'mozaic', name: 'Mozaic (stil nou)', icon: 'logo', url: () => '/' });

// ---------- Manager comunicații ----------
WM.register({
  id: 'comm', name: 'Manager comunicații', icon: 'comm',
  build(win, st, r) {
    st.body = h('div', { class: 'body' }); win.append(st.body);
    st.render = () => {
      const p = WM.prefs;
      const b = (icon, label, on, run) => h('button', { class: 'cm-b' + (on ? ' on' : ''), onclick: () => { WM.sound('tap'); run(); st.render(); } }, h('span', { html: ico(icon) }), label);
      st.body.innerHTML = '';
      st.body.append(WM.hdr('Manager comunicații'), h('div', { class: 'cm-grid' },
        b('fullscreen', 'Ecran complet', !!WM.fsOn(), () => WM.toggleFull()),
        b('sound', 'Sunete', p.sounds, () => { p.sounds = !p.sounds; WM.savePrefs(); }),
        b('comm', 'Vibrație', p.vibrate, () => { p.vibrate = !p.vibrate; WM.savePrefs(); WM.vibrate(80); }),
        b('screen', p.style === '65' ? 'Stil 6.5' : 'Stil 6.1', true, () => { p.style = p.style === '65' ? '61' : '65'; WM.savePrefs(); }),
        b('lock', 'Blocare acum', false, () => WM.lock(false)),
        b('net', 'Conexiune', true, () => WM.open('set-conexiuni'))),
        h('div', { class: 'note', style: { padding: '0 6px' } }, 'Atingeți un buton pentru a-l porni sau opri.'));
    };
    st.render();
    WM.soft(r, { label: 'Setări', run: () => WM.open('setari') }, null);
  },
  show(win, st) { st.render(); },
});

// ---------- Setări: Personal ----------
const THEMES = [['blue', 'Albastru', '#2b62c4', '#0b2f7a'], ['green', 'Verde', '#4f9a35', '#23561a'], ['red', 'Roșu', '#c43a2b', '#6e130b'],
  ['graphite', 'Grafit', '#5e6670', '#23272c'], ['orange', 'Portocaliu', '#e0801c', '#8a3e00'], ['purple', 'Mov', '#7d4cc4', '#35165f']];
WM.register({
  id: 'set-azi', name: 'Azi', icon: 'today', group: 'setari', tab: 'personal',
  build(win, st, r) {
    const aspect = h('div');
    const elems = h('div');
    st.render = () => {
      const p = WM.prefs;
      aspect.innerHTML = '';
      aspect.append(WM.hdr('Aspect'),
        h('div', { class: 'form' },
          h('label', {}, 'Stil:', h('select', { class: 'fld', onchange: e => { p.style = e.target.value; WM.savePrefs(); } },
            h('option', { value: '61', selected: p.style !== '65' }, 'Clasic (6.1) — Start în colț'),
            h('option', { value: '65', selected: p.style === '65' }, 'Fagure (6.5) — Start jos')))),
        h('div', { class: 'note', style: { padding: '0 6px' } }, 'Schemă de culori:'),
        h('div', { class: 'themes' }, THEMES.map(([k, n, a, b]) => h('button', { class: p.theme === k ? 'on' : '', style: { background: `linear-gradient(180deg, ${a}, ${b})` }, onclick: () => { p.theme = k; WM.savePrefs(); st.render(); } }, n))),
        h('div', { class: 'form' },
          h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!p.wallpaper, onchange: e => { if (!e.target.checked) { p.wallpaper = null; WM.savePrefs(); } else chooseWall(); } }), 'Folosire imagine ca fundal'),
          h('div', { style: { display: 'flex', gap: '4px' } }, h('button', { class: 'btn', onclick: chooseWall }, 'Alegere imagine…'), h('button', { class: 'btn', onclick: async () => { const f = await WM.pickFiles({ accept: 'image/*', multiple: false }); if (f[0]) { await WM.uploadFiles(f, '/Pictures/Fundaluri'); p.wallpaper = '/Pictures/Fundaluri/' + f[0].name; WM.savePrefs(); } } }, 'Din telefon…'))));
      elems.innerHTML = '';
      const all = allApps().filter(a => a.today);
      const on = id => !p.todayItems || p.todayItems.includes(id);
      elems.append(WM.hdr('Elemente pe ecranul Azi'), h('div', { class: 'form' },
        all.map(a => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: on(a.id), onchange: e => {
          const cur = p.todayItems || all.map(x => x.id);
          p.todayItems = e.target.checked ? [...new Set([...cur, a.id])] : cur.filter(x => x !== a.id);
          WM.savePrefs();
        } }), a.name)),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: p.clockInNav, onchange: e => { p.clockInNav = e.target.checked; WM.savePrefs(); } }), 'Ceasul în bara de sus în toate programele')));
    };
    const chooseWall = async () => {
      const r2 = await WM.api('/find?kind=image').catch(() => ({ items: [] }));
      if (!r2.items.length) return WM.msgbox('Azi', 'Nu există imagini. Încărcați una din telefon.', ['ok'], 'info');
      WM.menu(r2.items.slice(0, 14).map(it => ({ label: it.name.slice(0, 28), run: () => { WM.prefs.wallpaper = it.path; WM.savePrefs(); st.render(); } })), { x: 10, y: 40 });
    };
    st.render();
    win.append(WM.tabs([{ title: 'Aspect', el: aspect, onShow: st.render }, { title: 'Elemente', el: elems, onShow: st.render }]));
  },
  show(win, st) { st.render(); },
});
WM.register({
  id: 'set-proprietar', name: 'Proprietar', icon: 'owner', group: 'setari', tab: 'personal',
  build(win, st, r) {
    const n = h('input', { class: 'fld', value: WM.prefs.owner || '' });
    const i = h('input', { class: 'fld', value: WM.prefs.ownerInfo || '', placeholder: 'telefon, e-mail…' });
    const save = () => { WM.prefs.owner = n.value.trim(); WM.prefs.ownerInfo = i.value.trim(); WM.savePrefs(); };
    n.oninput = save; i.oninput = save;
    win.append(h('div', { class: 'body' }, WM.hdr('Informații proprietar'), h('div', { class: 'form' }, h('label', {}, 'Nume:', n), h('label', {}, 'Informații:', i),
      h('div', { class: 'note' }, 'Apar pe ecranul Azi, ca pe un telefon pierdut găsit de altcineva.'))));
  },
});
WM.register({
  id: 'set-sunete', name: 'Sunete și notificări', icon: 'sound', group: 'setari', tab: 'personal',
  build(win, st, r) {
    const p = WM.prefs;
    const c = (label, key, after) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!p[key], onchange: e => { p[key] = e.target.checked; WM.savePrefs(); after?.(); } }), label);
    win.append(h('div', { class: 'body' }, WM.hdr('Sunete'), h('div', { class: 'form' },
      c('Sunete la atingere și la pornire', 'sounds', () => WM.sound('notify')),
      c('Vibrație (Android)', 'vibrate', () => WM.vibrate(80)),
      h('div', { style: { display: 'flex', gap: '4px' } }, h('button', { class: 'btn', onclick: () => WM.sound('boot') }, 'Sunet pornire'), h('button', { class: 'btn', onclick: () => WM.notify('Test', 'Așa arată o notificare.', 'info') }, 'Notificare')))));
  },
});
WM.register({
  id: 'set-notificari', name: 'Notificări', icon: 'info', group: 'setari', tab: 'personal',
  build(win, st, r) {
    const body = h('div', { class: 'body' }); win.append(body);
    st.render = async () => {
      const s = await WM.push.state();
      const secure = isSecureContext && 'serviceWorker' in navigator;
      body.innerHTML = '';
      body.append(WM.hdr('Notificări pe telefon'), h('div', { class: 'form' },
        h('div', {}, 'Stare: ', h('b', {}, { pornit: 'pornite pe acest dispozitiv', oprit: 'oprite', blocat: 'blocate din browser', nesuportat: 'indisponibile aici' }[s] || s)),
        h('div', { class: 'note' }, 'Primești pe telefon, chiar cu aplicația închisă: alarme, mementouri din calendar, descărcări terminate, pagini schimbate, conectări noi, fișiere primite, sarcini eșuate.'),
        s === 'pornit'
          ? h('button', { class: 'btn', onclick: async () => { await WM.push.disable(); st.render(); } }, 'Oprire pe acest dispozitiv')
          : h('button', { class: 'btn', disabled: !secure, onclick: async () => { try { await WM.push.enable(); WM.bubble('Notificări', 'Pornite. Trimit un test…', { icon: 'info', timeout: 2500 }); await WM.api('/notify/test', { method: 'POST' }); } catch (e) { WM.msgbox('Notificări', e.message, ['ok'], 'warn'); } st.render(); } }, 'Pornire notificări'),
        h('button', { class: 'btn', onclick: () => WM.api('/notify/test', { method: 'POST' }) }, 'Trimite o notificare de test'),
        !secure ? h('div', { class: 'note', style: { color: '#a00' } }, 'Notificările, instalarea ca aplicație și „Partajare → Mozaic” cer un certificat HTTPS valid. Folosiți adresa ', h('a', { href: 'https://37-60-235-102.sslip.io/clasic/' }, '37-60-235-102.sslip.io'), ' după ce serverul are certificatul.') : null,
        WM.hdr('Instalare ca aplicație'),
        h('div', { class: 'note' }, 'Android/Chrome: meniul ⋮ → „Adăugați pe ecranul de pornire” / „Instalați aplicația”. iPhone/Safari: Partajare → „Adăugare pe ecranul principal”. După instalare, Mozaic Clasic apare și în lista „Partajare” a telefonului.')));
    };
    st.render();
  },
  show(win, st) { st.render(); },
});
WM.register({
  id: 'set-blocare', name: 'Blocare', icon: 'lock', group: 'setari', tab: 'personal',
  build(win, st, r) {
    const p = WM.prefs;
    const sel = h('select', { class: 'fld', onchange: e => { p.lockMin = +e.target.value; WM.savePrefs(); } },
      [[0, 'Niciodată'], [1, '1 minut'], [5, '5 minute'], [15, '15 minute'], [60, '1 oră']].map(([v, t]) => h('option', { value: v, selected: p.lockMin === v }, t)));
    win.append(h('div', { class: 'body' }, WM.hdr('Blocare dispozitiv'), h('div', { class: 'form' },
      h('label', {}, 'Blocare automată dacă nu e folosit de:', sel),
      h('button', { class: 'btn', onclick: () => WM.lock(false) }, 'Blocare acum'),
      h('button', { class: 'btn', onclick: async () => { if (await WM.msgbox('Deconectare', 'Vă deconectați? La următoarea deblocare veți introduce parola.', ['Da', 'Nu'], 'question') === 0) { await WM.api('/logout', { method: 'POST' }).catch(() => {}); WM.lock(true); } } }, 'Deconectare'),
      h('div', { class: 'note' }, 'Ecranul blocat se deblochează glisând. Parola se cere doar după deconectare sau după 30 de zile.'))));
  },
});

// ---------- Setări: Sistem ----------
WM.register({
  id: 'set-despre', name: 'Despre', icon: 'about', group: 'setari', tab: 'sistem',
  build(win, st, r) {
    const ver = h('div', { class: 'kv' });
    const dev = h('div', { class: 'kv' });
    st.load = async () => {
      const s = await WM.api('/sys').catch(() => null);
      ver.innerHTML = '';
      ver.append(h('b', {}, 'Sistem:'), h('span', {}, 'Mozaic Clasic 1.0'), h('b', {}, 'Server:'), h('span', {}, location.hostname),
        h('b', {}, 'Procesor:'), h('span', {}, s ? `${s.cores} nuclee` : '—'), h('b', {}, 'Memorie:'), h('span', {}, s ? WM.size(s.mem.total) : '—'),
        h('b', {}, 'Pornit de:'), h('span', {}, s ? `${Math.floor(s.uptime / 86400)} zile ${Math.floor(s.uptime % 86400 / 3600)} h` : '—'));
      dev.innerHTML = '';
      dev.append(h('b', {}, 'Ecran:'), h('span', {}, `${screen.width}×${screen.height}, mărire ${WM.z.toFixed(2)}×`), h('b', {}, 'Browser:'), h('span', { style: { wordBreak: 'break-word' } }, navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 90)),
        h('b', {}, 'Limbă:'), h('span', {}, navigator.language), h('b', {}, 'Proprietar:'), h('span', {}, WM.prefs.owner || '—'));
    };
    const vp = h('div', {}, h('div', { style: { display: 'flex', gap: '8px', padding: '8px 6px', alignItems: 'center' } }, h('span', { html: ico('logo'), style: { width: '40px', height: '40px' } }), h('div', {}, h('b', {}, 'Mozaic Clasic'), h('div', { class: 'note' }, 'Un PDA în browser, pe serverul tău.'))), ver);
    win.append(WM.tabs([{ title: 'Versiune', el: vp, onShow: st.load }, { title: 'Dispozitiv', el: dev, onShow: st.load }]));
  },
  show(win, st) { st.load(); },
});
WM.register({
  id: 'set-memorie', name: 'Memorie', icon: 'memory', group: 'setari', tab: 'sistem',
  build(win, st, r) {
    const main = h('div'), disk = h('div'), procs = h('div');
    const bar = (pct) => h('div', { class: 'bar', style: { margin: '2px 6px 6px' } }, h('i', { style: { width: Math.round(pct) + '%' } }));
    st.load = async () => {
      const s = await WM.api('/sys').catch(() => null); if (!s) return;
      const used = s.mem.total - s.mem.avail;
      main.innerHTML = ''; main.append(WM.hdr('Memorie de program'), h('div', { class: 'kv' }, h('b', {}, 'Totală:'), h('span', {}, WM.size(s.mem.total)), h('b', {}, 'Folosită:'), h('span', {}, WM.size(used)), h('b', {}, 'Liberă:'), h('span', {}, WM.size(s.mem.avail))), bar(used / s.mem.total * 100),
        WM.hdr('Procesor'), h('div', { class: 'kv' }, h('b', {}, 'Încărcare:'), h('span', {}, s.cpu + '%'), h('b', {}, 'Medie 1/5/15:'), h('span', {}, s.load.map(x => x.toFixed(2)).join(' / '))), bar(s.cpu));
      disk.innerHTML = ''; if (s.disk) { const u = s.disk.total - s.disk.free; disk.append(WM.hdr('Stocare'), h('div', { class: 'kv' }, h('b', {}, 'Totală:'), h('span', {}, WM.size(s.disk.total)), h('b', {}, 'Folosită:'), h('span', {}, WM.size(u)), h('b', {}, 'Liberă:'), h('span', {}, WM.size(s.disk.free))), bar(u / s.disk.total * 100)); }
      procs.innerHTML = ''; procs.append(WM.hdr('Programe pornite'), WM.list([...WM.running().values()].map(x => ({ icon: x.def.icon, t1: x.def.name, onclick: () => WM.open(x.id) })), { empty: 'Niciun program pornit.' }),
        h('div', { class: 'pad' }, h('button', { class: 'btn', onclick: () => { for (const id of [...WM.running().keys()]) if (id !== 'set-memorie') WM.kill(id); st.load(); } }, 'Oprire toate')));
    };
    win.append(WM.tabs([{ title: 'Principal', el: main, onShow: st.load }, { title: 'Stocare', el: disk, onShow: st.load }, { title: 'Programe', el: procs, onShow: st.load }]));
  },
  show(win, st) { st.load(); clearInterval(st.t); st.t = setInterval(st.load, 3000); },
  hide(win, st) { clearInterval(st.t); },
});
WM.register({
  id: 'set-ecran', name: 'Ecran', icon: 'screen', group: 'setari', tab: 'sistem',
  build(win, st, r) {
    const p = WM.prefs;
    const sel = (label, key, opts) => h('label', {}, label, h('select', { class: 'fld', onchange: e => { p[key] = e.target.value; WM.savePrefs(); } }, opts.map(([v, t]) => h('option', { value: v, selected: p[key] === v }, t))));
    win.append(h('div', { class: 'body' }, WM.hdr('Ecran'), h('div', { class: 'form' },
      sel('Mărimea textului și a elementelor:', 'scale', [['mare', 'Mare (ca un ecran mic de 200 px)'], ['qvga', 'Normală (QVGA, 240 px)'], ['vga', 'Mică (mai mult conținut, 320 px)']]),
      sel('Rama de telefon pe calculator:', 'framed', [['auto', 'Automat'], ['on', 'Întotdeauna'], ['off', 'Niciodată']]),
      h('button', { class: 'btn', onclick: () => WM.toggleFull() }, 'Ecran complet (pornire/oprire)'),
      h('div', { class: 'note' }, 'Pe iPhone, ecranul complet se obține adăugând pagina pe ecranul principal (butonul Partajare → Adăugare pe ecranul principal).'))));
  },
});
WM.register({
  id: 'set-activitati', name: 'Manager activități', icon: 'task', group: 'setari', tab: 'sistem',
  build(win, st, r) {
    st.body = h('div', { class: 'body' }); win.append(st.body);
    st.render = () => {
      const list = [...WM.running().values()].filter(x => x.id !== 'set-activitati');
      st.body.innerHTML = '';
      st.body.append(WM.hdr('Programe pornite', list.length + ''), WM.list(list.map(x => ({ icon: x.def.icon, t1: x.def.name, onclick: () => WM.open(x.id), hold: () => [{ label: 'Comutare', run: () => WM.open(x.id) }, { label: 'Oprire', run: () => { WM.kill(x.id); st.render(); } }] })), { empty: 'Niciun program pornit.' }));
    };
    WM.soft(r, { label: 'Oprire', run: () => { const sel = st.body.querySelector('.row.sel'); if (sel) { const x = [...WM.running().values()].find(z => z.def.name === sel._item.t1); if (x) WM.kill(x.id); st.render(); } } },
      { label: 'Meniu', menu: () => [{ label: 'Oprire toate', run: () => { for (const id of [...WM.running().keys()]) if (id !== 'set-activitati') WM.kill(id); st.render(); } }, { label: 'Reîmprospătare', run: () => st.render() }] });
    st.render();
  },
  show(win, st) { st.render(); },
});

// ---------- Setări: Conexiuni ----------
WM.register({
  id: 'set-conexiuni', name: 'Conexiuni', icon: 'net', group: 'setari', tab: 'conexiuni',
  build(win, st, r) {
    const info = h('div', { class: 'kv' });
    st.load = async () => {
      const t0 = performance.now();
      const ok = await WM.api('/me').then(() => true).catch(() => false);
      const ms = Math.round(performance.now() - t0);
      const c = navigator.connection;
      info.innerHTML = '';
      info.append(h('b', {}, 'Server:'), h('span', {}, location.host), h('b', {}, 'Stare:'), h('span', {}, ok ? 'Conectat' : 'Deconectat'),
        h('b', {}, 'Întârziere:'), h('span', {}, ms + ' ms'), h('b', {}, 'Rețea:'), h('span', {}, c ? `${c.effectiveType || '?'}${c.downlink ? ', ~' + c.downlink + ' Mbps' : ''}` : 'necunoscută'),
        h('b', {}, 'Criptare:'), h('span', {}, location.protocol === 'https:' ? 'HTTPS (TLS)' : 'fără'));
    };
    win.append(h('div', { class: 'body' }, WM.hdr('Conexiune la server'), info,
      h('div', { class: 'pad', style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } },
        h('button', { class: 'btn', onclick: () => st.load() }, 'Testare'),
        h('button', { class: 'btn', onclick: () => WM.open('rdp') }, 'Desktop la distanță'))));
  },
  show(win, st) { st.load(); },
});
WM.register({ id: 'set-comm', name: 'Manager comunicații', icon: 'comm', group: 'setari', tab: 'conexiuni', build(win) { win.append(h('div', { class: 'empty' }, 'Se deschide…')); }, show() { WM.close(); WM.open('comm'); } });

// ---------- Rând pe ecranul Azi: starea serverului ----------
WM.register({
  id: 'stare', name: 'Stare dispozitiv', icon: 'memory', group: 'sistem-ascuns', hidden: true, todayOrder: 70,
  build() {}, show() { WM.close(); WM.open('set-memorie'); },
  today: async () => {
    const s = await WM.api('/sys');
    return { icon: 'memory', t1: `Dispozitiv: ${s.cpu}% procesor`, t2: `${WM.size(s.disk?.free)} liberi · ${WM.size(s.mem.total - s.mem.avail)} memorie folosită`, open: () => WM.open('set-memorie') };
  },
});
})();
