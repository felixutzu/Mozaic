'use strict';
// Mozaic Clasic — legături: Buzunar (clipboard comun), Partajare (linkuri și cutii de primire), Tunel porturi.
(() => {
const { h } = WM;

WM.ICO.buzunar = '<rect x="5" y="5" width="22" height="25" rx="2" fill="url(#gk)" stroke="#00000066" stroke-width="1"/>'
  + '<rect x="7" y="9" width="18" height="19" fill="url(#gw)" stroke="#00000033" stroke-width="1"/>'
  + '<path d="M10 14h12M10 18h12M10 22h8" stroke="#2e86c8" stroke-width="1.5" stroke-linecap="round"/>'
  + '<rect x="11" y="2" width="10" height="7" rx="1.5" fill="url(#gy)" stroke="#00000066" stroke-width="1"/>'
  + '<rect x="5" y="5" width="22" height="7" rx="2" fill="url(#gloss)" opacity=".45"/>';

document.head.append(h('style', {}, `
.lg-top { flex: none; display: grid; gap: 3px; padding: 3px; background: var(--face); border-bottom: 1px solid #a0a0a0; }
.lg-ta { width: 100%; height: 44px; resize: none; box-sizing: border-box; padding: 2px 3px; font-family: inherit; font-size: 11px; }
.lg-btns { display: flex; gap: 3px; }
.lg-btns .btn { flex: 1; min-width: 0; height: 22px; padding: 0 2px; font-size: 11px; }
.lg-cl { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-wrap; word-break: break-word; }
.lg-thumb { display: block; width: 40px; height: 40px; object-fit: cover; border: 1px solid #999; }
.lg-big { font-size: 13px; font-weight: bold; word-break: break-all; padding: 4px 0; }
.lg-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; border: 1px solid #555; flex: none; }
.lg-ok { background: radial-gradient(circle at 35% 30%, #d6f5c0, #2e9a2a); }
.lg-bad { background: radial-gradient(circle at 35% 30%, #ffd0c8, #c0281c); }
.lg-wait { background: #d0d0d0; }
.lg-ch-path { font-size: 10px; color: var(--sub); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; margin-bottom: 2px; }
.lg-ch-list { height: 120px; overflow-y: auto; background: #fff; border: 1px solid #7f9db9; }
.lg-ch-r { display: flex; align-items: center; gap: 4px; width: 100%; min-height: 20px; padding: 1px 3px; border: 0; background: none; text-align: left; font: inherit; font-size: 11px; color: #000; }
.lg-ch-r.sel { background: var(--sel); color: var(--seltx); }
.lg-ch-r .ico { width: 14px; height: 14px; flex: none; }
`));

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const err = e => WM.msgbox('Eroare', (e && e.message) || String(e), ['ok'], 'warn');
const zile = n => (n === 1 ? 'o zi' : n + ' zile');
const sleep = ms => new Promise(res => setTimeout(res, ms));
const device = () => (/Android|iPhone/.test(navigator.userAgent) ? 'telefon' : 'calculator');
// listă cu tap delegat: fiecare rând poate avea tap(rând) — folosit când meniul trebuie ancorat de rând
const lst = (items, opt) => {
  const ul = WM.list(items, opt);
  ul.addEventListener('click', e => {
    const row = e.target.closest && e.target.closest('.row');
    const it = row && row._item;
    if (it && it.tap) it.tap(row);
  });
  return ul;
};
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    WM.bubble('Copiat', '', { icon: 'note' });
  } catch (e) {
    const ta = h('textarea', { class: 'fld lg-ta', readonly: 'readonly' });
    ta.value = text;
    WM.msgbox('Copiere', ta, ['ok'], 'info');
    setTimeout(() => { ta.focus(); ta.select(); }, 60);
  }
}
async function copyQuiet(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
}
const linkOf = text => {
  const t = text.trim();
  if (!/^(https?:\/\/|www\.)\S+$/i.test(t)) return null;
  return /^www\./i.test(t) ? 'https://' + t : t;
};

// =====================================================================
// 1) Buzunar — clipboard comun între telefon și calculator
// =====================================================================
const BUZ_HELP = 'Buzunarul e un clipboard comun: ce copiați pe telefon apare pe calculator și invers. '
  + 'Scrieți sau lipiți un text și apăsați „Trimite”, ori trimiteți o imagine din „Imagine…”. '
  + 'Atingeți un text ca să-l copiați.';

function buzSoft(st) {
  WM.soft(st.r, { label: 'Trimite', run: () => buzSend(st) }, {
    label: 'Meniu',
    menu: [
      { label: 'Lipire și trimitere', run: async () => { if (await buzPaste(st)) buzSend(st); } },
      { label: 'Golire tot', run: () => buzClearAll(st) },
      '-',
      { label: 'Ajutor', run: () => WM.msgbox('Buzunar', BUZ_HELP, ['ok'], 'info') },
    ],
  });
}
async function buzPaste(st) {
  try {
    st.ta.value = await navigator.clipboard.readText();
    return true;
  } catch (e) {
    WM.msgbox('Lipire', 'Nu pot citi clipboardul. Lipiți textul direct în câmp.', ['ok'], 'warn');
    return false;
  }
}
async function buzSend(st) {
  const text = st.ta.value.trim();
  if (!text) return WM.msgbox('Trimite', 'Scrieți sau lipiți mai întâi un text.', ['ok'], 'warn');
  try {
    await WM.api('/clip/add', { json: { text, from: device() } });
    st.ta.value = '';
    await buzRefresh(st);
  } catch (e) { err(e); }
}
async function buzPickImage(st) {
  try {
    const files = await WM.pickFiles({ accept: 'image/*', multiple: false });
    const f = files && files[0];
    if (!f) return;
    const path = '/.mozaic/clip/' + Date.now() + '-' + f.name;
    await WM.api('/file?path=' + encodeURIComponent(path), { method: 'PUT', body: f });
    await WM.api('/clip/add', { json: { file: path, from: device() } });
    await buzRefresh(st);
  } catch (e) { err(e); }
}
async function buzDel(st, it) {
  const b = await WM.msgbox('Ștergere', 'Ștergeți acest element din buzunar?', ['Da', 'Nu'], 'question');
  if (b !== 0) return;
  try {
    await WM.api('/clip/delete', { json: { id: it.id } });
    await buzRefresh(st);
  } catch (e) { err(e); }
}
async function buzClearAll(st) {
  const b = await WM.msgbox('Golire tot', 'Ștergeți toate elementele din buzunar?', ['Da', 'Nu'], 'question');
  if (b !== 0) return;
  try {
    await WM.api('/clip/delete', { json: { all: true } });
    await buzRefresh(st);
  } catch (e) { err(e); }
}
function buzRow(st, it) {
  const meta = `de pe ${it.from || 'necunoscut'} · ${WM.hm(new Date(it.t))}`;
  const del = { label: 'Ștergere', run: () => buzDel(st, it) };
  if (it.file) {
    const name = WM.baseName(it.file);
    const isImg = WM.MIMEK(name) === 'image';
    return {
      icon: isImg ? `<img src="${esc(WM.fileUrl(it.file))}" alt="" class="lg-thumb">` : 'file',
      t1: name,
      t2: meta,
      tap: () => WM.openFile(it.file),
      hold: () => [
        { label: 'Copiere', run: () => copyText(location.origin + WM.fileUrl(it.file)) },
        { label: 'Deschide', run: () => WM.openFile(it.file) },
        '-',
        del,
      ],
    };
  }
  const text = it.text || '';
  const url = linkOf(text);
  return {
    icon: 'doc',
    t1: h('span', { class: 'lg-cl' }, text),
    t2: meta,
    tap: () => copyText(text),
    hold: () => [
      { label: 'Copiere', run: () => copyText(text) },
      url ? { label: 'Deschide', run: () => window.open(url, '_blank', 'noopener') } : null,
      url ? { label: 'Deschide în Internet', run: () => WM.open('browser', { url }) } : null,
      '-',
      del,
    ],
  };
}
async function buzRefresh(st) {
  const d = await WM.api('/clip');
  const items = (d.items || []).slice().sort((a, b) => b.t - a.t);
  st.lastT = Math.max(st.lastT || 0, items[0] ? items[0].t : 0);
  st.body.innerHTML = '';
  st.body.append(lst(items.map(it => buzRow(st, it)), { empty: 'Buzunarul este gol.' }));
}
// buclă de long-poll cât timp aplicația e vizibilă; generația invalidează bucla veche
function buzLive(st) {
  const g = ++st.gen;
  (async () => {
    while (st.gen === g) {
      try {
        const d = await WM.api('/clip/wait?since=' + (st.lastT || 0));
        if (st.gen !== g) break;
        if (d && d.item) await buzNew(st, d.item);
      } catch (e) {
        if (st.gen !== g) break;
        await sleep(4000);
      }
    }
  })();
}
async function buzNew(st, it) {
  st.lastT = Math.max(st.lastT || 0, it.t || 0);
  try { await buzRefresh(st); } catch (e) { /* se reîncearcă la următorul pas */ }
  if (it.from === device()) return;
  const preview = it.text ? it.text.replace(/\s+/g, ' ').slice(0, 40) : (it.file ? WM.baseName(it.file) : '');
  WM.bubble('Nou în buzunar', preview, { icon: 'buzunar' });
  if (it.text && document.hasFocus()) {
    try { await navigator.clipboard.writeText(it.text); } catch (e) { /* browserul a refuzat: nu e grav */ }
  }
}

WM.register({
  id: 'buzunar',
  name: 'Buzunar',
  icon: 'buzunar',
  group: 'programe',
  build(win, st, r) {
    st.r = r; st.gen = 0; st.vis = false; st.lastT = 0;
    st.ta = h('textarea', { class: 'fld lg-ta', rows: 3, placeholder: 'Scrieți sau lipiți aici…', spellcheck: 'false' });
    st.body = h('div', { class: 'body' });
    win.append(
      h('div', { class: 'lg-top' },
        st.ta,
        h('div', { class: 'lg-btns' },
          h('button', { class: 'btn', onclick: () => buzPaste(st) }, 'Lipire'),
          h('button', { class: 'btn', onclick: () => buzSend(st) }, 'Trimite'),
          h('button', { class: 'btn', onclick: () => buzPickImage(st) }, 'Imagine…'))),
      st.body);
  },
  show(win, st, arg, r) {
    st.r = r; st.vis = true;
    buzSoft(st);
    (async () => {
      try { await buzRefresh(st); } catch (e) { err(e); }
      if (st.vis) buzLive(st);
    })();
  },
  hide(win, st) { st.vis = false; st.gen++; },
  kill(st) { st.vis = false; st.gen++; },
  today: async () => {
    const d = await WM.api('/clip');
    const it = (d.items || []).slice().sort((a, b) => b.t - a.t)[0];
    if (!it) return null;
    const txt = it.text ? it.text.replace(/\s+/g, ' ') : WM.baseName(it.file || '');
    return { icon: 'buzunar', t1: 'Buzunar: ' + txt.slice(0, 30), open: () => WM.open('buzunar') };
  },
  todayOrder: 25,
});

// =====================================================================
// 2) Partajare — linkuri de descărcare și cutii de primire
// =====================================================================
const linkUrl = it => location.origin + (it.kind === 'upload' ? '/u/' : '/s/') + it.token;
function linkState(it) {
  if (!it.valid) return 'expirat';
  const acc = (it.hits || 0) + ' accesări';
  if (!it.exp) return 'fără expirare · ' + acc;
  return 'expiră peste ' + zile(Math.max(1, Math.ceil((it.exp - Date.now()) / 864e5))) + ' · ' + acc;
}
function partSoft(st) {
  WM.soft(st.r, { label: 'Nou', run: () => partForm(st, {}) }, {
    label: 'Meniu',
    menu: [{ label: 'Reîmprospătare', run: () => partLoad(st) }],
  });
}
async function partLoad(st) {
  try {
    const d = await WM.api('/links');
    st.items = d.items || [];
    partRender(st);
  } catch (e) { err(e); }
}
function partRender(st) {
  const rows = kind => st.items.filter(i => i.kind === kind)
    .sort((a, b) => (b.t || 0) - (a.t || 0))
    .map(it => ({
      icon: kind === 'upload' ? 'upload' : 'download',
      t1: it.path || it.title || '(fără cale)',
      t2: linkState(it),
      tap: row => partMenu(st, it, row),
    }));
  st.pDl.innerHTML = '';
  st.pDl.append(lst(rows('download'), { empty: 'Niciun link de descărcare. Apăsați „Nou”.' }));
  st.pUp.innerHTML = '';
  st.pUp.append(lst(rows('upload'), { empty: 'Nicio cutie de primire. Apăsați „Nou”.' }));
}
function partMenu(st, it, row) {
  const url = linkUrl(it);
  WM.menu([
    { label: 'Copiere link', run: () => copyText(url) },
    navigator.share ? { label: 'Trimite…', run: () => navigator.share({ url, title: it.title || it.path || 'Link' }).catch(() => {}) } : null,
    { label: 'Arată codul QR', run: () => WM.msgbox('Link', h('div', {}, h('div', { class: 'lg-big' }, url), h('div', { class: 'note' }, 'Deschideți linkul sau copiați-l pe celălalt dispozitiv.')), ['ok'], 'info') },
    { label: 'Deschide', run: () => window.open(url, '_blank', 'noopener') },
    '-',
    { label: 'Oprire', run: () => partStop(st, it) },
  ], { anchor: row });
}
async function partStop(st, it) {
  const b = await WM.msgbox('Oprire', 'Oprim acest link? Nu mai poate fi folosit.', ['Da', 'Nu'], 'question');
  if (b !== 0) return;
  try {
    await WM.api('/links/delete', { json: { token: it.token } });
    await partLoad(st);
  } catch (e) { err(e); }
}
// navigator de dosare într-un dialog; dirsOnly = doar dosare (cutie), altfel și fișiere
async function chooser(start, dirsOnly) {
  let cur = start || '/', sel = null;
  const pathEl = h('div', { class: 'lg-ch-path' });
  const listEl = h('div', { class: 'lg-ch-list' });
  const pick = (icon, name, fn) => h('button', { class: 'lg-ch-r', onclick: fn }, h('span', { html: WM.ico(icon) }), name);
  const go = async p => {
    cur = p; sel = null;
    pathEl.textContent = p;
    listEl.textContent = 'Se încarcă…';
    try {
      const d = await WM.api('/ls?path=' + encodeURIComponent(p));
      const items = (d.items || []).filter(x => x.dir || !dirsOnly)
        .sort((a, b) => ((b.dir ? 1 : 0) - (a.dir ? 1 : 0)) || a.name.localeCompare(b.name, 'ro'));
      listEl.innerHTML = '';
      if (p !== '/') listEl.append(pick('folder', '..', () => go(WM.parentOf(p))));
      if (!items.length) listEl.append(h('div', { class: 'empty' }, 'Dosar gol.'));
      for (const x of items) {
        if (x.dir) listEl.append(pick('folder', x.name, () => go(WM.joinPath(p, x.name))));
        else listEl.append(pick('file', x.name, e => {
          sel = WM.joinPath(p, x.name);
          listEl.querySelectorAll('.sel').forEach(b => b.classList.remove('sel'));
          e.currentTarget.classList.add('sel');
        }));
      }
    } catch (e) { listEl.textContent = e.message; }
  };
  const box = h('div', { style: { width: '210px' } }, pathEl, listEl);
  go(cur);
  const b = await WM.msgbox(dirsOnly ? 'Alegere dosar' : 'Alegere', box, ['Alege', 'Anulare'], 'question');
  return b === 0 ? (sel || cur) : null;
}
function partKindUi(fv) {
  const up = fv.type.value === 'upload';
  fv.sizeRow.style.display = up ? '' : 'none';
  if (up && !fv.path.value.trim()) fv.path.value = '/Primite/Cutie';
  if (!up && fv.path.value === '/Primite/Cutie') fv.path.value = '';
}
// formularul „Nou link”: întoarce în aceeași fereastră, în locul listelor
function partForm(st, pre) {
  const opts = (arr) => arr.map(([v, t]) => h('option', { value: v }, t));
  const fv = {
    type: h('select', { class: 'fld' }, h('option', { value: 'download' }, 'Link de descărcare'), h('option', { value: 'upload' }, 'Cutie de primire')),
    path: h('input', { class: 'fld', spellcheck: 'false', autocapitalize: 'none', style: { flex: '1', minWidth: '0' } }),
    title: h('input', { class: 'fld', spellcheck: 'false' }),
    days: h('select', { class: 'fld' }, ...opts([['1', '1 zi'], ['3', '3 zile'], ['7', '7 zile'], ['30', '30 zile'], ['0', 'fără expirare']])),
    size: h('select', { class: 'fld' }, ...opts([['100', '100 MB'], ['1024', '1 GB'], ['5120', '5 GB']])),
  };
  fv.sizeRow = h('label', {}, 'Mărime maximă', fv.size);
  const pathRow = h('div', { style: { display: 'flex', gap: '3px' } }, fv.path,
    h('button', {
      class: 'btn', style: { height: '20px', flex: 'none' },
      onclick: async () => {
        const p = await chooser(fv.path.value || '/', fv.type.value === 'upload');
        if (p) fv.path.value = p;
      },
    }, 'Alegere…'));
  fv.type.value = pre.kind || 'download';
  fv.path.value = pre.path || '';
  fv.days.value = '3';
  fv.size.value = '1024';
  fv.type.onchange = () => partKindUi(fv);
  partKindUi(fv);
  st.fv = fv;
  st.form.innerHTML = '';
  st.form.append(h('div', { class: 'form' },
    h('label', {}, 'Tip', fv.type),
    h('label', {}, 'Cale', pathRow),
    h('label', {}, 'Titlu (pentru cutie: ce vede cel care trimite)', fv.title),
    h('label', {}, 'Valabil', fv.days),
    fv.sizeRow));
  st.inForm = true;
  st.main.style.display = 'none';
  st.form.style.display = '';
  WM.setTitle(st.r, 'Link nou');
  WM.soft(st.r, { label: 'Salvare', run: () => partSave(st) }, { label: 'Anulare', run: () => partClose(st) });
}
function partClose(st) {
  st.inForm = false;
  st.form.style.display = 'none';
  st.main.style.display = '';
  WM.setTitle(st.r, 'Partajare');
  partSoft(st);
  partLoad(st);
}
async function partSave(st) {
  const fv = st.fv;
  const path = fv.path.value.trim();
  if (!path) return WM.msgbox('Link nou', 'Alegeți o cale (un fișier sau un dosar).', ['ok'], 'warn');
  const kind = fv.type.value;
  const body = { path, kind, days: +fv.days.value, title: fv.title.value.trim() };
  if (kind === 'upload') body.maxMb = +fv.size.value;
  try {
    const d = await WM.api('/links/new', { json: body });
    const url = location.origin + d.url;
    const copied = await copyQuiet(url);
    partClose(st);
    WM.msgbox('Link gata', h('div', {},
      h('div', {}, copied ? 'Linkul a fost copiat în clipboard:' : 'Linkul:'),
      h('div', { class: 'lg-big' }, url)), ['ok'], 'info');
  } catch (e) { err(e); }
}

WM.register({
  id: 'partajare',
  name: 'Partajare',
  icon: 'net',
  group: 'programe',
  build(win, st, r) {
    st.r = r; st.items = []; st.inForm = false;
    st.pDl = h('div', {});
    st.pUp = h('div', {});
    st.main = WM.tabs([
      { title: 'Linkuri', el: st.pDl, onShow: () => partLoad(st) },
      { title: 'Cutii de primire', el: st.pUp, onShow: () => partLoad(st) },
    ]);
    st.form = h('div', { class: 'body', style: { display: 'none' } });
    win.append(st.main, st.form);
  },
  show(win, st, arg, r) {
    st.r = r;
    if (arg && arg.path) { partForm(st, { kind: 'download', path: arg.path }); return; }
    if (st.inForm) return;
    partSoft(st);
    partLoad(st);
  },
  onOk(win, st) { if (st.inForm) partClose(st); else WM.close(); },
});

// =====================================================================
// 3) Tunel porturi — servicii web de pe server, prin /p/<port>/
// =====================================================================
const TUN_HELP = 'Vezi de pe telefon orice aplicație web pornită pe server (ex. un proiect pe portul 8080), fără să deschizi porturi publice. '
  + 'Doar tu, conectat, ai acces. Unele aplicații care folosesc adrese absolute pot să nu se afișeze perfect.';
const tunSet = (dot, ok) => {
  dot.className = 'lg-dot ' + (ok ? 'lg-ok' : 'lg-bad');
  dot.title = ok ? 'Răspunde' : 'Nu răspunde';
};
const tunOpen = it => window.open('/p/' + it.port + '/', '_blank');
function tunRender(st) {
  st.dots = new Map();
  const rows = st.items.map(it => {
    const dot = h('span', { class: 'lg-dot lg-wait', title: 'Se verifică…' });
    st.dots.set(it.port, dot);
    return {
      icon: 'globe',
      t1: it.name || ('Port ' + it.port),
      t2: `port ${it.port} · ${it.tls ? 'https' : 'http'}`,
      r: dot,
      onclick: () => tunOpen(it),
      hold: () => [
        { label: 'Deschidere', run: () => tunOpen(it) },
        { label: 'Redenumire', run: () => tunRename(st, it) },
        '-',
        { label: 'Ștergere', run: () => tunRemove(st, it) },
      ],
    };
  });
  st.list.innerHTML = '';
  st.list.append(WM.list(rows, { empty: 'Nicio aplicație. Apăsați „Adăugare”.' }));
}
async function tunProbe(st) {
  const seq = ++st.seq;
  st.dots.forEach(d => { d.className = 'lg-dot lg-wait'; d.title = 'Se verifică…'; });
  await Promise.all(st.items.map(async it => {
    const dot = st.dots.get(it.port);
    let ok = false;
    try {
      const d = await WM.api('/tunnels/probe?port=' + it.port + '&tls=' + (it.tls ? 1 : 0));
      ok = !!(d && d.status > 0);
    } catch (e) { ok = false; }
    if (seq === st.seq && dot) tunSet(dot, ok);
  }));
}
async function tunLoad(st) {
  try {
    const d = await WM.api('/tunnels');
    st.items = d.items || [];
    tunRender(st);
    tunProbe(st);
  } catch (e) { err(e); }
}
async function tunSave(st, items) {
  try {
    await WM.api('/tunnels/save', { json: { items } });
    st.items = items;
    tunRender(st);
    tunProbe(st);
  } catch (e) { err(e); }
}
async function tunAdd(st) {
  try {
    const ps = await WM.ask('Adăugare', 'Port (ex. 3001):', '');
    if (ps == null) return;
    const port = parseInt(ps, 10);
    if (!/^\d+$/.test(ps.trim()) || port < 1 || port > 65535) {
      return WM.msgbox('Adăugare', 'Portul trebuie să fie un număr între 1 și 65535.', ['ok'], 'warn');
    }
    const name = await WM.ask('Adăugare', 'Nume:', 'Port ' + port);
    if (name == null) return;
    const tls = (await WM.msgbox('Adăugare', 'Folosește HTTPS?', ['Da', 'Nu'], 'question')) === 0;
    const items = st.items.filter(x => x.port !== port).concat([{ port, name: name.trim(), tls }]);
    await tunSave(st, items);
  } catch (e) { err(e); }
}
async function tunRename(st, it) {
  const n = await WM.ask('Redenumire', 'Nume:', it.name || '');
  if (n == null) return;
  await tunSave(st, st.items.map(x => (x.port === it.port ? { ...x, name: n.trim() } : x)));
}
async function tunRemove(st, it) {
  const b = await WM.msgbox('Ștergere', `Ștergeți „${it.name || 'Port ' + it.port}” din listă?`, ['Da', 'Nu'], 'question');
  if (b !== 0) return;
  await tunSave(st, st.items.filter(x => x.port !== it.port));
}

WM.register({
  id: 'tunel',
  name: 'Tunel porturi',
  icon: 'rdp',
  group: 'programe',
  build(win, st, r) {
    st.r = r; st.items = []; st.seq = 0; st.dots = new Map();
    st.list = h('div', { class: 'body' });
    win.append(st.list);
  },
  show(win, st, arg, r) {
    st.r = r;
    WM.soft(r, { label: 'Adăugare', run: () => tunAdd(st) }, {
      label: 'Meniu',
      menu: [
        { label: 'Verificare din nou', run: () => tunProbe(st) },
        { label: 'Ajutor', run: () => WM.msgbox('Tunel porturi', TUN_HELP, ['ok'], 'info') },
      ],
    });
    tunLoad(st);
  },
});

})();
