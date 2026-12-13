(() => {
  'use strict';
  const { h } = WM;
  const { size, kindIco, MIMEK, baseName, parentOf } = WM;

  // ---------- Utilitare comune ----------
  const DAY = 86400000;
  const p2 = n => String(n).padStart(2, '0');
  const enc = encodeURIComponent;
  const errBox = e => WM.msgbox('Eroare', (e && e.message) || 'Operația nu a reușit.', ['OK'], 'warn');
  const btn = (label, onclick) => h('button', { class: 'btn', onclick }, label);
  const fmtFull = t => { const d = new Date(t); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} ${WM.hm(d)}`; };
  const fmtN = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const ago = t => {
    if (!t) return '';
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'chiar acum';
    if (m < 60) return `acum ${m} min`;
    const hr = Math.floor(m / 60);
    if (hr < 24) return `acum ${hr} ${hr === 1 ? 'oră' : 'ore'}`;
    const dd = Math.floor(hr / 24);
    return `acum ${dd} ${dd === 1 ? 'zi' : 'zile'}`;
  };
  function deviceDesc(ua) {
    if (!ua) return 'Dispozitiv necunoscut';
    let os = 'Dispozitiv';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone/.test(ua)) os = 'iPhone';
    else if (/iPad/.test(ua)) os = 'iPad';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Macintosh|Mac OS/.test(ua)) os = 'Mac';
    else if (/CrOS/.test(ua)) os = 'ChromeOS';
    else if (/Linux/.test(ua)) os = 'Linux';
    let br = 'Browser';
    if (/Edg\//.test(ua)) br = 'Edge';
    else if (/OPR\/|Opera/.test(ua)) br = 'Opera';
    else if (/Firefox\/|FxiOS/.test(ua)) br = 'Firefox';
    else if (/Chrome\/|CriOS/.test(ua)) br = 'Chrome';
    else if (/Safari\//.test(ua)) br = 'Safari';
    return `${os} · ${br}`;
  }

  let cssDone = false;
  function injectCss() {
    if (cssDone) return;
    cssDone = true;
    document.head.append(h('style', {}, `
.pz-pg { padding: 3px 4px; }
.pz-note { color: #555; font-size: 10px; padding: 4px 5px; line-height: 1.3; }
.pz-btnrow { display: flex; gap: 3px; flex-wrap: wrap; padding: 3px 4px; }
.pz-btnrow .btn { min-height: 22px; padding: 0 6px; }
.pz-pre { font-family: Consolas, monospace; font-size: 10px; white-space: pre-wrap; word-break: break-all; background: #fff; border: 1px solid #9aa; padding: 3px; max-height: 170px; overflow: auto; margin: 3px 4px; }
.pz-img { max-width: calc(100% - 8px); display: block; margin: 3px 4px; border: 1px solid #999; }
.pz-ip { display: flex; align-items: center; gap: 4px; padding: 3px 5px; border-bottom: 1px solid #ececec; min-height: 22px; }
.pz-ip .a { flex: 1; min-width: 0; }
.pz-ip .t1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pz-ip .t2 { color: #555; font-size: 10px; }
.pz-lnk { color: #1a4fa0; text-decoration: underline; font-size: 10px; min-height: 20px; min-width: 40px; display: inline-flex; align-items: center; justify-content: flex-end; }
.pz-sg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 4px 3px; }
.pz-th { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 2px; padding: 3px 2px; min-height: 96px; background: #fff; border: 1px solid #d0d0d0; font-size: 10px; }
.pz-th canvas { max-width: 100%; height: auto; border: 1px solid #888; }
.pz-th:active { background: var(--sel); color: var(--seltx); }
.pz-new { justify-content: center; color: #333; background: linear-gradient(180deg, #f6f6f6, #dedede); }
.pz-plus { font-size: 26px; line-height: 1; font-weight: bold; color: #2e6b21; }
.pz-prev { background: #6d6d6d; display: flex; justify-content: center; padding: 3px; margin: 3px 4px; }
.pz-prev canvas { display: block; max-width: 100%; max-height: 170px; width: auto; height: auto; background: #fff; }
.pz-sl { display: grid; grid-template-columns: 52px 1fr; align-items: center; gap: 3px; font-size: 10.5px; padding: 1px 5px; }
.pz-sl input[type=range] { width: 100%; min-height: 20px; }
.pz-box { display: grid; gap: 2px; padding-bottom: 3px; }
`));
  }

  // =====================================================================
  // 1) Coș și versiuni
  // =====================================================================
  function cosSetOk(st) { WM.setOk(st.r, st.vs.back.length ? 'ok' : 'x'); }
  function cosSoft(st) {
    if (st.tab === 0) {
      WM.soft(st.r, null, { label: 'Meniu', menu: [{ label: 'Golire coș', run: () => cosEmpty(st) }] });
    } else {
      WM.soft(st.r, null, { label: 'Meniu', menu: [{ label: 'Reîmprospătare', run: () => cosRenderVers(st) }] });
    }
  }

  async function cosLoadTrash(st) {
    const el = st.pTrash;
    const my = st.tseq = (st.tseq || 0) + 1;
    let items = [];
    try { ({ items = [] } = await WM.api('/trash')); } catch (e) { return errBox(e); }
    if (el !== st.pTrash || my !== st.tseq) return;
    el.innerHTML = '';
    el.append(
      WM.list(items.map(it => {
        const dir = it.dir || parentOf(it.orig || '/');
        return {
          icon: kindIco(MIMEK(it.name)),
          t1: it.name,
          t2: `din ${dir} · ${ago(it.t)}`,
          r: size(it.size),
          onclick: () => cosRestore(st, it),
          hold: () => [
            { label: 'Restaurare', run: () => cosRestore(st, it) },
            { label: 'Ștergere definitivă', run: () => cosPurge(st, it) },
          ],
        };
      }), { empty: 'Coșul e gol.' }),
      h('div', { class: 'pz-note' }, 'Elementele se șterg automat după 30 de zile.'),
    );
  }

  async function cosRestore(st, it) {
    try {
      const res = await WM.api('/trash/restore', { json: { id: it.id } });
      const dest = res && res.path ? parentOf(res.path) : parentOf(it.orig || it.dir || '/');
      WM.bubble('Coș și versiuni', `Restaurat în ${dest}`, { icon: 'zip' });
      cosLoadTrash(st);
    } catch (e) { errBox(e); }
  }

  async function cosPurge(st, it) {
    const ok = await WM.msgbox('Ștergere definitivă', `„${it.name}” se șterge definitiv și nu mai poate fi restaurat.`, ['Șterge', 'Anulare'], 'warn');
    if (ok !== 0) return;
    try { await WM.api('/trash/delete', { json: { id: it.id } }); cosLoadTrash(st); } catch (e) { errBox(e); }
  }

  async function cosEmpty(st) {
    const ok = await WM.msgbox('Golire coș', 'Toate elementele din coș se șterg definitiv.', ['Golește', 'Anulare'], 'warn');
    if (ok !== 0) return;
    try { await WM.api('/trash/delete', { json: { all: true } }); cosLoadTrash(st); } catch (e) { errBox(e); }
  }

  // navigarea în „Versiuni”: files → list → preview; onOk revine pas cu pas
  function cosGo(st, v) {
    st.vs.back.push(st.vs.cur);
    st.vs.cur = v;
    cosRenderVers(st);
  }
  function cosBack(st) {
    st.vs.cur = st.vs.back.pop() || { view: 'files' };
    cosRenderVers(st);
  }

  async function cosRenderVers(st) {
    const v = st.vs.cur;
    const el = st.pVers;
    const seq = ++st.vseq;
    el.innerHTML = '';
    cosSetOk(st);
    if (st.tab === 1) cosSoft(st);

    if (v.view === 'files') {
      el.append(WM.hdr('Fișiere cu versiuni vechi'));
      let items = [];
      try { ({ items = [] } = await WM.api('/versions/all')); } catch (e) { return errBox(e); }
      if (seq !== st.vseq) return;
      el.append(WM.list(items.map(it => ({
        icon: kindIco(MIMEK(baseName(it.path))),
        t1: baseName(it.path),
        t2: `${parentOf(it.path)} · ${it.count} versiuni`,
        onclick: () => cosGo(st, { view: 'list', path: it.path }),
      })), { empty: 'Niciun fișier nu are versiuni vechi.' }));
      return;
    }

    if (v.view === 'list') {
      el.append(WM.hdr(baseName(v.path), 'versiuni'));
      let items = [];
      try { ({ items = [] } = await WM.api('/versions?path=' + enc(v.path))); } catch (e) { return errBox(e); }
      if (seq !== st.vseq) return;
      items = items.slice().sort((a, b) => b.t - a.t);
      el.append(WM.list(items.map(it => ({
        icon: 'doc',
        t1: fmtFull(it.t),
        r: size(it.size),
        onclick: () => cosGo(st, { view: 'preview', path: v.path, t: it.t, size: it.size }),
      })), { empty: 'Nicio versiune.' }));
      return;
    }

    // preview
    const url = '/api/versions/get?path=' + enc(v.path) + '&t=' + v.t;
    el.append(WM.hdr(fmtFull(v.t), size(v.size)));
    el.append(h('div', { class: 'pz-btnrow' },
      btn('Restaurare această versiune', () => cosRestoreVer(st, v)),
      btn('Descărcare', () => window.open(url, '_blank'))));
    const content = h('div', {}, h('div', { class: 'pz-note' }, 'Se încarcă…'));
    el.append(content);
    const kind = MIMEK(baseName(v.path));
    if (kind === 'image') {
      content.innerHTML = '';
      content.append(h('img', { class: 'pz-img', src: url, alt: '' }));
    } else if (kind === 'text') {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error('Versiunea nu poate fi citită.');
        let txt = await r.text();
        if (seq !== st.vseq) return;
        const big = txt.length > 300000;
        if (big) txt = txt.slice(0, 300000);
        content.innerHTML = '';
        content.append(h('pre', { class: 'pz-pre' }, txt));
        if (big) content.append(h('div', { class: 'pz-note' }, 'Afișat doar primii 300 000 de caractere.'));
      } catch (e) {
        if (seq !== st.vseq) return;
        content.innerHTML = '';
        content.append(h('div', { class: 'pz-note' }, 'Nu s-a putut încărca previzualizarea.'));
      }
    } else {
      content.innerHTML = '';
      content.append(h('div', { class: 'pz-note' }, 'Previzualizarea nu e disponibilă pentru acest tip de fișier.'));
    }
  }

  async function cosRestoreVer(st, v) {
    const ok = await WM.msgbox('Restaurare versiune', 'Versiunea actuală se păstrează și ea ca versiune.', ['Restaurează', 'Anulare'], 'question');
    if (ok !== 0) return;
    try {
      await WM.api('/versions/restore', { json: { path: v.path, t: v.t } });
      WM.bubble('Versiune restaurată', baseName(v.path), { icon: 'zip' });
      cosBack(st);
    } catch (e) { errBox(e); }
  }

  WM.register({
    id: 'cos',
    name: 'Coș și versiuni',
    icon: 'zip',
    build(win, st, r) {
      injectCss();
      st.r = r;
      st.tab = 0;
      st.vseq = 0;
      st.vs = { cur: { view: 'files' }, back: [] };
      WM.setTitle(r, 'Coș și versiuni');
      st.pTrash = h('div', { class: 'pz-pg' });
      st.pVers = h('div', { class: 'pz-pg' });
      st.tabs = WM.tabs([
        { title: 'Coș', el: st.pTrash, onShow: () => { st.tab = 0; cosSoft(st); cosLoadTrash(st); } },
        { title: 'Versiuni', el: st.pVers, onShow: () => { st.tab = 1; cosSoft(st); cosRenderVers(st); } },
      ]);
      win.append(st.tabs);
    },
    show(win, st, arg) {
      if (arg && arg.versions) {
        st.vs = { cur: { view: 'files' }, back: [] };
        st.vs.back.push(st.vs.cur);
        st.vs.cur = { view: 'list', path: arg.versions };
        st.tabs.show(1);
        return;
      }
      st.tabs.show(st.tab || 0);
    },
    onOk(win, st) {
      if (st.tab === 1 && st.vs.back.length) cosBack(st);
      else WM.close();
    },
  });

  // =====================================================================
  // 2) Securitate
  // =====================================================================
  function secSoft(st) {
    if (st.tab === 0) {
      WM.soft(st.r, { label: 'Conectare PC', run: () => secPair(st) }, {
        label: 'Meniu',
        menu: [
          { label: 'Deconectează toate celelalte', run: () => secRevokeAll(st) },
          { label: 'Reîmprospătare', run: () => secLoad(st) },
        ],
      });
    } else {
      WM.soft(st.r, null, { label: 'Meniu', menu: [{ label: 'Reîmprospătare', run: () => secLoad(st) }] });
    }
  }

  async function secLoad(st) {
    try { st.sec = await WM.api('/security'); } catch (e) { return errBox(e); }
    secRender(st);
  }

  function secRender(st) {
    if (!st.sec) return;
    secRenderDev(st);
    secRenderJr(st);
    secRenderSsh(st);
  }

  function secRenderDev(st) {
    const el = st.pDev;
    el.innerHTML = '';
    const sess = st.sec.sessions || [];
    el.append(WM.list(sess.map(s => ({
      icon: 'net',
      t1: deviceDesc(s.ua) + (s.current ? ' (acesta)' : ''),
      t2: `IP ${s.ip || '—'} · activ ${ago(s.last || s.t)}`,
      onclick: () => (s.current
        ? WM.bubble('Securitate', 'Acesta este dispozitivul folosit acum.', { icon: 'lock' })
        : secRevoke(st, s)),
      hold: s.current ? undefined : () => [{ label: 'Deconectare', run: () => secRevoke(st, s) }],
    })), { empty: 'Nicio sesiune activă.' }));
  }

  function secRenderJr(st) {
    const el = st.pJr;
    el.innerHTML = '';
    const icons = { login: 'owner', fail: 'warn', ssh: 'term' };
    const ev = (st.sec.events || []).slice().sort((a, b) => b.t - a.t).slice(0, 200);
    el.append(WM.list(ev.map(e => ({
      icon: icons[e.kind] || 'info',
      t1: e.text || '',
      t2: `${e.ip || '—'} · ${fmtFull(e.t)}`,
    })), { empty: 'Niciun eveniment înregistrat.' }));
  }

  function secRenderSsh(st) {
    const el = st.pSsh;
    el.innerHTML = '';
    if (!st.sec.sshWatch) {
      el.append(h('div', { class: 'pz-note' }, 'Supravegherea SSH nu e pornită pe server.'));
      return;
    }
    const ssh = st.sec.ssh || {};
    const today = dayKey(Date.now());
    const td = ssh[today] || { n: 0, ips: {} };
    el.append(h('div', { class: 'pz-note' },
      `azi: ${fmtN(td.n)} încercări eșuate de la ${Object.keys(td.ips || {}).length} IP-uri`));
    const days = [...new Set([today, ...Object.keys(ssh)])].sort().reverse();
    if (!days.includes(st.sshDay)) st.sshDay = today;
    const sel = h('select', {
      class: 'fld',
      onchange: e => { st.sshDay = e.target.value; secRenderSsh(st); },
    }, days.map(k => h('option', { value: k, selected: k === st.sshDay }, k === today ? 'azi' : k.split('-').reverse().join('.'))));
    el.append(h('div', { class: 'pz-sl', style: { padding: '3px 5px' } }, h('span', {}, 'Ziua'), sel));
    const d = ssh[st.sshDay] || { n: 0, ips: {} };
    const top = Object.entries(d.ips || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
    el.append(WM.hdr('Top 10 IP-uri', `${fmtN(d.n)} în total`));
    if (!top.length) el.append(h('div', { class: 'empty' }, 'Nicio încercare în această zi.'));
    for (const [ip, n] of top) {
      el.append(h('div', { class: 'pz-ip' },
        h('div', { class: 'a' }, h('div', { class: 't1' }, ip), h('div', { class: 't2' }, `${fmtN(n)} încercări`)),
        h('a', { class: 'pz-lnk', href: 'https://ipinfo.io/' + enc(ip), target: '_blank', rel: 'noopener' }, 'cine e?')));
    }
  }

  async function secRevoke(st, s) {
    const ok = await WM.msgbox('Deconectare', `Dispozitivul „${deviceDesc(s.ua)}” (IP ${s.ip || '—'}) se deconectează.`, ['Deconectează', 'Anulare'], 'question');
    if (ok !== 0) return;
    try {
      await WM.api('/sessions/revoke', { json: { id: s.id } });
      WM.bubble('Securitate', 'Dispozitiv deconectat.', { icon: 'lock' });
      secLoad(st);
    } catch (e) { errBox(e); }
  }

  async function secRevokeAll(st) {
    const ok = await WM.msgbox('Deconectare', 'Toate celelalte dispozitive se deconectează.', ['Deconectează', 'Anulare'], 'warn');
    if (ok !== 0) return;
    try {
      await WM.api('/sessions/revoke', { json: { all: true } });
      WM.bubble('Securitate', 'Celelalte dispozitive au fost deconectate.', { icon: 'lock' });
      secLoad(st);
    } catch (e) { errBox(e); }
  }

  // „Conectare PC”: aprobarea unui calculator străin fără parolă
  async function secPair(st) {
    const code = await WM.ask('Conectare PC', 'Codul de pe calculator:');
    if (!code) return;
    let res;
    try { res = await WM.api('/pair/approve', { json: { code } }); } catch (e) { return errBox(e); }
    if (!res || !res.pending) {
      return WM.msgbox('Conectare PC', 'Codul nu e valid sau a expirat.', ['OK'], 'warn');
    }
    const ch = await WM.msgbox('Conectare PC',
      `Permiteți conectarea acestui dispozitiv?\n${deviceDesc(res.ua)}\nIP ${res.ip || '—'}`,
      ['Permite', 'Refuză'], 'question');
    try {
      if (ch === 0) {
        await WM.api('/pair/approve', { json: { code, confirm: true } });
        WM.bubble('Conectare PC', 'Calculatorul s-a conectat.', { icon: 'lock' });
      } else if (ch === 1) {
        await WM.api('/pair/approve', { json: { code, deny: true } });
        WM.bubble('Conectare PC', 'Conectarea a fost refuzată.', { icon: 'lock' });
      } else return;
    } catch (e) { return errBox(e); }
    secLoad(st);
  }

  WM.register({
    id: 'securitate',
    name: 'Securitate',
    icon: 'lock',
    build(win, st, r) {
      injectCss();
      st.r = r;
      st.tab = 0;
      st.sshDay = dayKey(Date.now());
      WM.setTitle(r, 'Securitate');
      st.pDev = h('div', { class: 'pz-pg' });
      st.pJr = h('div', { class: 'pz-pg' });
      st.pSsh = h('div', { class: 'pz-pg' });
      st.tabs = WM.tabs([
        { title: 'Dispozitive', el: st.pDev, onShow: () => { st.tab = 0; secSoft(st); secLoad(st); } },
        { title: 'Jurnal', el: st.pJr, onShow: () => { st.tab = 1; secSoft(st); secLoad(st); } },
        { title: 'SSH', el: st.pSsh, onShow: () => { st.tab = 2; secSoft(st); secLoad(st); } },
      ]);
      win.append(st.tabs);
    },
    show(win, st, arg) {
      if (arg && arg.pair) {
        st.tabs.show(0);
        secPair(st);
        return;
      }
      st.tabs.show(st.tab || 0);
    },
    today: async () => {
      const s = await WM.api('/security');
      const since = Date.now() - DAY;
      const ev = s.events || [];
      const f = ev.filter(e => e.t >= since && e.kind === 'fail').length;
      const k = ev.filter(e => e.t >= since && e.kind === 'ssh').length;
      const lines = [];
      if (f) lines.push(`Securitate: ${f === 1 ? '1 parolă greșită' : f + ' parole greșite'} azi`);
      if (k) lines.push(k === 1 ? '1 conectare SSH azi' : `${k} conectări SSH azi`);
      if (!lines.length) return null;
      return { icon: 'lock', t1: lines[0], t2: lines[1], open: () => WM.open('securitate') };
    },
    todayOrder: 65,
  });

  // =====================================================================
  // 3) Scanner documente
  // =====================================================================
  const SAVE_DIR = '/Documents/Scanări/';
  const FILTERS = [['orig', 'Original'], ['gray', 'Gri'], ['doc', 'Document']];

  const mk = (w, hh) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(hh));
    return c;
  };

  async function loadBase(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { bmp = await createImageBitmap(file); }
    const s = Math.min(1, 1700 / Math.max(bmp.width, bmp.height));
    const c = mk(bmp.width * s, bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    return c;
  }

  function scaleTo(c, max) {
    const s = Math.min(1, max / Math.max(c.width, c.height));
    const o = mk(c.width * s, c.height * s);
    o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
    return o;
  }

  function makeThumb(c) {
    const s = Math.min(56 / c.width, 76 / c.height);
    const t = mk(c.width * s, c.height * s);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    return t;
  }

  // rotește cu k sferturi de tur (1 = în sensul acelor de ceas)
  function rotCanvas(c, k) {
    k = ((k % 4) + 4) % 4;
    if (!k) return c;
    const sw = k % 2 === 1;
    const o = mk(sw ? c.height : c.width, sw ? c.width : c.height);
    const x = o.getContext('2d');
    x.translate(o.width / 2, o.height / 2);
    x.rotate(k * Math.PI / 2);
    x.drawImage(c, -c.width / 2, -c.height / 2);
    return o;
  }

  // decupajul e în fracții (0..1) din imaginea rotită; îl transformăm la rotire
  function rotCrop(cr, dk) {
    if (!cr) return null;
    if (dk === 1) return { x0: 1 - cr.y1, x1: 1 - cr.y0, y0: cr.x0, y1: cr.x1 };
    return { x0: cr.y0, x1: cr.y1, y0: 1 - cr.x1, y1: 1 - cr.x0 };
  }

  function cropCanvas(c, cr) {
    const x = Math.min(c.width - 1, Math.max(0, Math.round(cr.x0 * c.width)));
    const y = Math.min(c.height - 1, Math.max(0, Math.round(cr.y0 * c.height)));
    const w = Math.max(1, Math.min(c.width - x, Math.round((cr.x1 - cr.x0) * c.width)));
    const hh = Math.max(1, Math.min(c.height - y, Math.round((cr.y1 - cr.y0) * c.height)));
    const o = mk(w, hh);
    o.getContext('2d').drawImage(c, x, y, w, hh, 0, 0, w, hh);
    return o;
  }

  // filtrul Gri și Document (alb-negru curat: gri, contrast pe percentilele 2–98, curbă care albește fundalul)
  function filterCanvas(c, doc) {
    const w = c.width, hh = c.height, n = w * hh;
    const img = c.getContext('2d').getImageData(0, 0, w, hh);
    const d = img.data;
    const L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    let lo = 0, hi = 255;
    if (doc) {
      const hist = new Uint32Array(256);
      for (let i = 0; i < n; i++) hist[Math.min(255, Math.max(0, Math.round(L[i])))]++;
      const pct = q => {
        const target = n * q;
        let acc = 0;
        for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc >= target) return b; }
        return 255;
      };
      lo = pct(0.02);
      hi = pct(0.98);
      if (hi <= lo + 1) hi = lo + 1;
    }
    for (let i = 0; i < n; i++) {
      let out;
      if (doc) {
        const v = Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo)));
        const x = Math.min(1, Math.max(0, (v - 0.40) / 0.48));
        out = Math.round(255 * Math.pow(x, 0.8));
      } else {
        out = Math.round(L[i]);
      }
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = out;
    }
    const o = mk(w, hh);
    o.getContext('2d').putImageData(img, 0, 0);
    return o;
  }

  // imaginea finală dintr-o pagină și setările de editare (rot, filter, crop)
  function renderImg(base, d) {
    let c = rotCanvas(base, d.rot);
    if (d.crop) c = cropCanvas(c, d.crop);
    if (d.filter === 'gray') c = filterCanvas(c, false);
    else if (d.filter === 'doc') c = filterCanvas(c, true);
    return c;
  }

  // decupare automată: pornește de la marginile imaginii (fundal) și caută conținutul diferit
  function detectCrop(c) {
    const s = Math.min(1, 200 / Math.max(c.width, c.height));
    const t = mk(c.width * s, c.height * s);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    const W = t.width, H = t.height;
    const d = t.getContext('2d').getImageData(0, 0, W, H).data;
    const L = (x, y) => { const i = 4 * (y * W + x); return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    const border = [];
    for (let x = 0; x < W; x++) { border.push(L(x, 0), L(x, H - 1)); }
    for (let y = 0; y < H; y++) { border.push(L(0, y), L(W - 1, y)); }
    border.sort((a, b) => a - b);
    const bg = border[border.length >> 1];
    const rows = new Float32Array(H), cols = new Float32Array(W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.abs(L(x, y) - bg) > 40) { rows[y]++; cols[x]++; }
    }
    const thr = 0.05;
    let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
    for (let y = 0; y < H; y++) if (rows[y] / W > thr) { if (y0 < 0) y0 = y; y1 = y; }
    for (let x = 0; x < W; x++) if (cols[x] / H > thr) { if (x0 < 0) x0 = x; x1 = x; }
    if (y0 < 0 || x0 < 0 || x1 <= x0 || y1 <= y0) return null;
    const area = ((x1 - x0 + 1) * (y1 - y0 + 1)) / (W * H);
    if (area < 0.2 || area > 0.97) return null;
    const pad = 0.01;
    return {
      x0: Math.max(0, x0 / W - pad),
      y0: Math.max(0, y0 / H - pad),
      x1: Math.min(1, (x1 + 1) / W + pad),
      y1: Math.min(1, (y1 + 1) / H + pad),
    };
  }

  const toJpegBlob = c => new Promise((resolve, reject) => {
    c.toBlob(b => (b ? resolve(b) : reject(new Error('Pagina nu poate fi codificată.'))), 'image/jpeg', 0.82);
  });

  // generator minimal de PDF: fiecare pagină A4 (595x842 pt) cu o imagine JPEG (DCTDecode) centrată
  function buildPdf(imgs) {
    const n = imgs.length;
    const N = 2 + 3 * n;
    const enc8 = new TextEncoder();
    const parts = [];
    const offs = new Array(N + 1).fill(0);
    let off = 0;
    const put = x => {
      const b = typeof x === 'string' ? enc8.encode(x) : x;
      parts.push(b);
      off += b.length;
    };
    const obj = (id, body) => { offs[id] = off; put(`${id} 0 obj\n`); put(body); put('\nendobj\n'); };
    const f2 = v => v.toFixed(2);

    put('%PDF-1.4\n');
    put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const kids = imgs.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
    obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
    imgs.forEach((im, i) => {
      const pgId = 3 + 3 * i, ctId = 4 + 3 * i, imId = 5 + 3 * i;
      const s = Math.min(595 / im.w, 842 / im.h);
      const dw = im.w * s, dh = im.h * s;
      const x = (595 - dw) / 2, y = (842 - dh) / 2;
      obj(pgId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imId} 0 R >> >> /Contents ${ctId} 0 R >>`);
      const cs = `q ${f2(dw)} 0 0 ${f2(dh)} ${f2(x)} ${f2(y)} cm /Im0 Do Q\n`;
      obj(ctId, `<< /Length ${cs.length} >>\nstream\n${cs}endstream`);
      offs[imId] = off;
      put(`${imId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`);
      put(im.data);
      put('\nendstream\nendobj\n');
    });
    const xref = off;
    let tab = `xref\n0 ${N + 1}\n0000000000 65535 f \n`;
    for (let id = 1; id <= N; id++) tab += `${String(offs[id]).padStart(10, '0')} 00000 n \n`;
    put(tab);
    put(`trailer\n<< /Size ${N + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  function scanName() {
    const d = new Date();
    return `Scanare ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}-${p2(d.getMinutes())}`;
  }

  function scanSoft(st) {
    if (st.mode === 'edit') {
      WM.soft(st.r, { label: 'Gata', run: () => finishEdit(st) }, { label: 'Anulare', run: () => cancelEdit(st) });
    } else {
      WM.soft(st.r, { label: 'Pagină', run: () => newPage(st) }, {
        label: 'Meniu',
        menu: [
          { label: 'Salvare PDF', run: () => savePdf(st) },
          { label: 'Salvare ca imagini JPG', run: () => saveJpg(st) },
          '-',
          { label: 'Golire', run: () => clearAll(st) },
        ],
      });
    }
  }

  function renderGrid(st) {
    st.mode = 'grid';
    st.ed = null;
    WM.setOk(st.r, 'x');
    scanSoft(st);
    const el = st.body;
    el.innerHTML = '';
    if (!st.pages.length) el.append(h('div', { class: 'empty' }, 'Nicio pagină scanată în această sesiune.'));
    const g = h('div', { class: 'pz-sg' });
    st.pages.forEach((p, i) => {
      const b = h('button', { class: 'pz-th' }, p.thumb, h('span', {}, `Pagina ${i + 1}`));
      b.onclick = () => openEdit(st, p, false);
      WM.hold(b, (e, pt) => WM.ctxMenu([
        { label: 'Mutare înainte', disabled: i === st.pages.length - 1, run: () => movePage(st, i, 1) },
        { label: 'Mutare înapoi', disabled: i === 0, run: () => movePage(st, i, -1) },
        { label: 'Editare', run: () => openEdit(st, p, false) },
        { label: 'Ștergere', run: () => removePage(st, i) },
      ], pt));
      g.append(b);
    });
    const nb = h('button', { class: 'pz-th pz-new', onclick: () => newPage(st) },
      h('span', { class: 'pz-plus' }, '+'), h('span', {}, 'Pagină nouă'));
    g.append(nb);
    el.append(g);
    if (st.pages.length) el.append(h('div', { class: 'pz-note' }, 'Ține apăsat pe o pagină pentru mutare, editare sau ștergere.'));
  }

  function movePage(st, i, dk) {
    const j = i + dk;
    if (j < 0 || j >= st.pages.length) return;
    [st.pages[i], st.pages[j]] = [st.pages[j], st.pages[i]];
    renderGrid(st);
  }

  async function removePage(st, i) {
    const ok = await WM.msgbox('Ștergere', `Pagina ${i + 1} se șterge din sesiune.`, ['Șterge', 'Anulare'], 'warn');
    if (ok !== 0) return;
    st.pages.splice(i, 1);
    renderGrid(st);
  }

  async function clearAll(st) {
    const ok = await WM.msgbox('Golire', 'Toate paginile scanate în sesiune se pierd.', ['Golește', 'Anulare'], 'warn');
    if (ok !== 0) return;
    st.pages = [];
    renderGrid(st);
  }

  async function newPage(st) {
    const files = await WM.pickFiles({ accept: 'image/*', capture: true, multiple: false });
    if (!files || !files.length) return;
    let base;
    try { base = await loadBase(files[0]); }
    catch (e) { return WM.msgbox('Eroare', 'Imaginea nu s-a putut încărca.', ['OK'], 'warn'); }
    const p = { base, small: scaleTo(base, 640), draft: { rot: 0, filter: 'doc', crop: null }, thumb: null };
    openEdit(st, p, true);
  }

  // ecranul de editare
  function openEdit(st, p, isNew) {
    const d = { ...p.draft, crop: p.draft.crop ? { ...p.draft.crop } : null };
    const ed = { p, isNew, d, cv: h('canvas'), manual: false, inp: {} };
    st.ed = ed;
    st.mode = 'edit';
    const panel = h('div', { class: 'pz-box', style: { display: 'none' } });
    for (const [k, lab] of [['t', 'Sus'], ['b', 'Jos'], ['l', 'Stânga'], ['r', 'Dreapta']]) {
      const inp = h('input', { type: 'range', min: '0', max: '45', step: '1', oninput: () => applyManual(st) });
      ed.inp[k] = inp;
      panel.append(h('div', { class: 'pz-sl' }, h('span', {}, lab), inp));
    }
    const sel = h('select', {
      class: 'fld',
      onchange: e => { ed.d.filter = e.target.value; drawEd(st); },
    }, FILTERS.map(([v, t]) => h('option', { value: v, selected: v === ed.d.filter }, t)));
    st.body.innerHTML = '';
    st.body.append(
      h('div', { class: 'pz-prev' }, ed.cv),
      h('div', { class: 'pz-btnrow' },
        btn('⟲', () => rotEd(st, -1)),
        btn('⟳', () => rotEd(st, 1))),
      h('div', { class: 'pz-sl' }, h('span', {}, 'Filtru'), sel),
      h('div', { class: 'pz-btnrow' },
        btn('Decupare automată', () => autoEd(st)),
        btn('Manual', () => { ed.manual = !ed.manual; panel.style.display = ed.manual ? '' : 'none'; }),
        btn('Fără decupare', () => { ed.d.crop = null; syncSl(st); drawEd(st); })),
      panel,
      h('div', { class: 'pz-btnrow' },
        btn('Gata', () => finishEdit(st)),
        btn('Anulare', () => cancelEdit(st))),
    );
    syncSl(st);
    drawEd(st);
    scanSoft(st);
    WM.setOk(st.r, 'ok');
  }

  function syncSl(st) {
    const ed = st.ed, c = ed.d.crop;
    const v = c ? {
      t: Math.round(c.y0 * 100), b: Math.round((1 - c.y1) * 100),
      l: Math.round(c.x0 * 100), r: Math.round((1 - c.x1) * 100),
    } : { t: 0, b: 0, l: 0, r: 0 };
    for (const k of ['t', 'b', 'l', 'r']) ed.inp[k].value = String(Math.min(45, Math.max(0, v[k])));
  }

  function applyManual(st) {
    const ed = st.ed;
    const g = k => (+ed.inp[k].value) / 100;
    ed.d.crop = { x0: g('l'), y0: g('t'), x1: 1 - g('r'), y1: 1 - g('b') };
    drawEd(st);
  }

  function drawEd(st) {
    const ed = st.ed;
    const c = renderImg(ed.p.small, ed.d);
    ed.cv.width = c.width;
    ed.cv.height = c.height;
    ed.cv.getContext('2d').drawImage(c, 0, 0);
  }

  function rotEd(st, dk) {
    const ed = st.ed;
    ed.d.rot = ((ed.d.rot + dk) % 4 + 4) % 4;
    if (ed.d.crop) ed.d.crop = rotCrop(ed.d.crop, dk);
    syncSl(st);
    drawEd(st);
  }

  function autoEd(st) {
    const ed = st.ed;
    const c = renderImg(ed.p.small, { rot: ed.d.rot, filter: 'orig', crop: null });
    const cr = detectCrop(c);
    if (!cr) return WM.msgbox('Decupare', 'Nu am găsit margini clare. Încearcă decuparea manuală.', ['OK'], 'info');
    ed.d.crop = cr;
    syncSl(st);
    drawEd(st);
  }

  function finishEdit(st) {
    const ed = st.ed;
    if (!ed) return;
    ed.p.draft = ed.d;
    ed.p.thumb = makeThumb(renderImg(ed.p.small, ed.d));
    if (ed.isNew) st.pages.push(ed.p);
    st.ed = null;
    renderGrid(st);
  }

  function cancelEdit(st) {
    st.ed = null;
    renderGrid(st);
  }

  async function savePdf(st) {
    if (!st.pages.length) return WM.msgbox('Scanner', 'Nu ai nicio pagină scanată.', ['OK'], 'info');
    let name = await WM.ask('Salvare PDF', 'Nume fișier:', scanName());
    if (!name) return;
    name = name.replace(/[\/\\]/g, '-');
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    const prog = WM.bubble('Scanner', `Se generează PDF-ul (${st.pages.length} pagini)…`, { icon: 'doc', timeout: 0, buttons: [] });
    try {
      const imgs = [];
      for (const p of st.pages) {
        const c = renderImg(p.base, p.draft);
        const blob = await toJpegBlob(c);
        imgs.push({ data: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height });
      }
      const pdf = buildPdf(imgs);
      const path = SAVE_DIR + name;
      await WM.api('/file?path=' + enc(path), { method: 'PUT', body: pdf });
      prog.remove();
      WM.bubble('Scanner', `Salvat: ${name}`, {
        icon: 'doc',
        buttons: ['Deschidere', 'Închidere'],
        onbutton: i => { if (i === 0) window.open(WM.fileUrl(path), '_blank'); },
      });
    } catch (e) {
      prog.remove();
      errBox(e);
    }
  }

  async function saveJpg(st) {
    if (!st.pages.length) return WM.msgbox('Scanner', 'Nu ai nicio pagină scanată.', ['OK'], 'info');
    let base = await WM.ask('Salvare ca imagini JPG', 'Nume de bază:', scanName());
    if (!base) return;
    base = base.replace(/[\/\\]/g, '-').replace(/\.jpe?g$/i, '');
    try {
      for (let i = 0; i < st.pages.length; i++) {
        const c = renderImg(st.pages[i].base, st.pages[i].draft);
        const blob = await toJpegBlob(c);
        await WM.api('/file?path=' + enc(`${SAVE_DIR}${base}-${i + 1}.jpg`), { method: 'PUT', body: blob });
      }
      WM.bubble('Scanner', `Salvate ${st.pages.length} imagini în ${SAVE_DIR}`, { icon: 'doc' });
    } catch (e) { errBox(e); }
  }

  WM.register({
    id: 'scanner',
    name: 'Scanner documente',
    icon: 'doc',
    build(win, st, r) {
      injectCss();
      st.r = r;
      st.pages = [];
      st.mode = 'grid';
      st.ed = null;
      WM.setTitle(r, 'Scanner documente');
      st.body = h('div', { class: 'body' });
      win.append(st.body);
      renderGrid(st);
    },
    show(win, st) {
      if (st.mode !== 'edit') renderGrid(st);
    },
    onOk(win, st) {
      if (st.mode === 'edit') cancelEdit(st);
      else WM.close();
    },
  });
})();
