'use strict';
// Activități: managerul de procese al serverului gazdă (ce rulează, cât consumă, ce poți opri).
(() => {
  P.procese = P.procese || '<rect x="6.5" y="6.5" width="11" height="11"/><path d="M9.5 2.5v4M14.5 2.5v4M9.5 17.5v4M14.5 17.5v4M2.5 9.5h4M2.5 14.5h4M17.5 9.5h4M17.5 14.5h4"/><path d="M9 13l2-3 2 4 1.5-2.5"/>';
  const COLOR = '#d9480f';
  const POLL = 2500, HIST = 54;

  const TIPURI = {
    nucleu:     { n: 'nucleu',     c: '#7c6fb0', d: 'parte din nucleul sistemului' },
    sistem:     { n: 'sistem',     c: '#3b82c4', d: 'program al sistemului' },
    container:  { n: 'container',  c: '#0ea5b7', d: 'rulează într-un container' },
    serviciu:   { n: 'serviciu',   c: '#3ea65a', d: 'serviciu pornit de sistem' },
    sesiune:    { n: 'sesiune',    c: '#e08a1e', d: 'sesiune de conectare' },
    mozaic:     { n: 'mozaic',     c: '#d6336c', d: 'parte din Mozaic' },
    utilizator: { n: 'al tău',     c: '#8a9a5b', d: 'proces al utilizatorului' },
  };
  const FILTRE = [
    { id: 'toate', n: 'toate', f: () => true },
    { id: 'mele', n: 'ale mele', f: p => ['utilizator', 'sesiune', 'mozaic'].includes(p.tip) },
    { id: 'cont', n: 'containere', f: p => p.tip === 'container' || p.tip === 'serviciu' },
    { id: 'sis', n: 'sistem', f: p => p.tip === 'sistem' },
    { id: 'nuc', n: 'nucleu', f: p => p.tip === 'nucleu' },
  ];
  const ETICHETE = {
    stop: 'Oprește', start: 'Pornește', restart: 'Repornește',
    'autostart-off': 'Nu mai porni automat', 'autostart-on': 'Pornește automat', logs: 'Jurnal',
  };
  const STARI = { R: 'lucrează', S: 'doarme', D: 'așteaptă discul', Z: 'blocat (zombi)', T: 'oprit', I: 'inactiv' };

  const CSS = `
.pr-wrap{max-width:1100px;margin:0 auto;display:flex;flex-direction:column;gap:18px;padding-bottom:20px}
.pr-top{display:flex;align-items:center;gap:10px;min-height:22px;font-size:13px;color:var(--sub)}
.pr-live{width:9px;height:9px;border-radius:50%;background:#3ea65a;flex:none;animation:prPulse 2s ease-in-out infinite}
.pr-live.off{background:#c0392b;animation:none}
@keyframes prPulse{50%{transform:scale(1.5);opacity:.5}}
.pr-busy{display:flex;align-items:center;gap:12px;background:var(--panel);padding:10px 14px;border-left:3px solid var(--accent);font-size:15px;animation:fade .2s}
.pr-gauges{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.pr-g{background:var(--panel);padding:14px 10px 12px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.pr-ring{position:relative;width:min(112px,100%);aspect-ratio:1}
.pr-ring svg{width:100%;height:100%;display:block;transform:rotate(-90deg)}
.pr-ring circle{fill:none;stroke-width:9}
.pr-ring .tr{stroke:rgba(255,255,255,.1)}
.pr-ring .pg{stroke-linecap:butt;transition:stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1),stroke .4s}
.pr-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:27px;font-weight:200;font-variant-numeric:tabular-nums}
.pr-gl{font-size:15px;font-weight:400}
.pr-gs{font-size:12.5px;color:var(--sub);min-height:2.6em;line-height:1.3}
.pr-chart{background:var(--panel);padding:12px 14px 10px}
.pr-chart canvas{width:100%;height:96px;display:block}
.pr-leg{display:flex;gap:16px;font-size:12.5px;color:var(--sub);margin-top:6px;align-items:center}
.pr-leg i{display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:-1px}
.pr-h{font-size:22px;font-weight:300;margin:4px 0 -6px}
.pr-hs{font-size:13px;color:var(--sub);margin-bottom:-4px}
.pr-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:12px}
.pr-sug{background:var(--panel);padding:14px;display:flex;flex-direction:column;gap:10px;border-left:3px solid var(--accent)}
.pr-sug .tx{font-size:15.5px;line-height:1.4}
.pr-gain{display:flex;gap:8px;flex-wrap:wrap}
.pr-chip{font-size:12.5px;padding:3px 9px;background:rgba(255,255,255,.1);white-space:nowrap}
.pr-chip.good{background:rgba(62,166,90,.25);color:#8fe0a6}
.pr-grp{background:var(--panel);padding:14px;display:flex;flex-direction:column;gap:9px}
.pr-gh{display:flex;align-items:center;gap:10px}
.pr-dot{width:11px;height:11px;border-radius:50%;background:#777;flex:none}
.pr-dot.running{background:#3ea65a}
.pr-gn{font-size:19px;font-weight:400;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pr-badge{font-size:11.5px;padding:2px 8px;color:#fff;white-space:nowrap;flex:none}
.pr-gm{display:flex;gap:14px;flex-wrap:wrap;font-size:13.5px;color:var(--sub)}
.pr-gm b{color:var(--fg);font-weight:400}
.pr-d{font-size:14px;line-height:1.4;color:var(--sub)}
.pr-auto{font-size:13.5px;line-height:1.35;color:#e8b24a}
.pr-prot{font-size:13.5px;line-height:1.35;color:var(--sub);border-left:2px solid var(--line);padding-left:10px}
.pr-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.pr-b{min-height:44px;padding:0 14px;background:rgba(255,255,255,.12);font-size:15px;transition:transform .12s}
.pr-b:active{transform:scale(.95)}
.pr-b.pri{background:var(--accent)}
.pr-b.dng{background:#b3361f}
.pr-b[disabled]{opacity:.35}
.pr-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pr-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.pr-chips::-webkit-scrollbar{display:none}
.pr-fc{min-height:40px;padding:0 14px;background:var(--panel);font-size:14.5px;white-space:nowrap;flex:none;transition:background .2s}
.pr-fc.on{background:var(--accent);color:#fff}
.pr-find{flex:1;min-width:150px}
.pr-list{display:flex;flex-direction:column}
.pr-row{position:relative;display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 4px;border-bottom:1px solid var(--line);cursor:pointer;transition:transform .12s}
.pr-row:active{transform:scale(.985)}
.pr-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pr-l1{display:flex;align-items:center;gap:8px}
.pr-nm{font-size:16.5px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pr-l2{font-size:12.5px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pr-num{text-align:right;flex:none;font-variant-numeric:tabular-nums;min-width:74px}
.pr-num b{display:block;font-size:17px;font-weight:300}
.pr-num span{font-size:12px;color:var(--sub)}
.pr-cb{position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--accent);transform-origin:0 50%;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.pr-more{min-height:48px;margin-top:10px;background:var(--panel);font-size:15px}
.pr-box{max-height:calc(100% - 10px);overflow-y:auto}
.pr-kv{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:14.5px}
.pr-kv span:nth-child(odd){color:var(--sub)}
.pr-kv span:nth-child(even){word-break:break-word;min-width:0}
.pr-cmd{font:12.5px/1.45 ui-monospace,Menlo,Consolas,monospace;background:rgba(0,0,0,.35);padding:10px;max-height:110px;overflow:auto;word-break:break-all;white-space:pre-wrap}
.pr-log{font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;background:rgba(0,0,0,.45);padding:10px;max-height:min(60vh,520px);overflow:auto;white-space:pre-wrap;word-break:break-all}
.pr-code{font:14px ui-monospace,Menlo,Consolas,monospace;background:rgba(255,255,255,.1);padding:10px 14px;word-break:break-all;user-select:all}
.pr-empty{padding:30px 0}
@media (min-width:900px){.pr-g{padding:18px 12px 14px}.pr-ring b{font-size:32px}.pr-chart canvas{height:130px}}
.tile .pr-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;color:#fff;transition:transform .12s;flex:none;padding:0}
.tile .pr-wb:active{transform:scale(.9)}
.tile .pr-wb svg{width:20px;height:20px}
.tile .pr-w{align-items:stretch!important;justify-content:space-between!important;padding:10px 12px 28px;gap:4px;text-align:left}
.tile .pr-wr{display:flex;align-items:flex-end;gap:14px}
.tile .pr-wr div{min-width:0}
.tile .pr-wr small{display:block;font-size:11.5px;opacity:.85}
.tile .pr-top1{font-size:12.5px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;
  document.head.append(h('style', {}, CSS));

  // ---------- utilitare ----------
  const fmtB = b => size(b || 0);
  const pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
  const nivel = v => v < 60 ? 'var(--accent)' : v < 85 ? '#e0a31e' : '#d6402f';
  const vechime = ms => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 90) return 'abia pornit';
    if (s < 3600) return Math.floor(s / 60) + ' min';
    if (s < 86400) return Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min';
    return Math.floor(s / 86400) + ' zile';
  };
  const nrCpu = v => (v >= 10 ? Math.round(v) : v.toFixed(1)).toString().replace('.', ',') + '%';
  const cheie = p => p.pid + ':' + p.start;
  const badge = tip => { const t = TIPURI[tip] || TIPURI.utilizator; return h('span', { class: 'pr-badge', style: { background: t.c } }, t.n); };

  function gauge(label, color) {
    const R = 42, C = 2 * Math.PI * R;
    const svg = h('div', { html: `<svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="${R}"/><circle class="pg" cx="50" cy="50" r="${R}"/></svg>` });
    const s = svg.firstChild, pg = s.querySelector('.pg');
    pg.setAttribute('stroke-dasharray', C);
    pg.setAttribute('stroke-dashoffset', C);
    const num = h('b', {}, '0%');
    const sub = h('div', { class: 'pr-gs' }, ' ');
    const el = h('div', { class: 'pr-g' }, h('div', { class: 'pr-ring' }, s, num), h('div', { class: 'pr-gl' }, label), sub);
    let prev = 0;
    return {
      el,
      set(v, text, subtext, fmt) {
        v = Math.max(0, Math.min(100, v || 0));
        pg.setAttribute('stroke-dashoffset', C * (1 - v / 100));
        pg.style.stroke = color || nivel(v);
        const f = fmt || (x => Math.round(x) + '%');
        if (window.anim?.count) anim.count(num, prev, v, 600, f); else num.textContent = f(v);
        prev = v;
        if (text != null) num.title = text;
        sub.textContent = subtext || ' ';
      },
    };
  }

  // ---------- aplicația ----------
  register({
    id: 'procese', name: 'Activități', icon: 'procese', color: COLOR,

    build(el, st) {
      st.data = null; st.err = null; st.hist = []; st.busy = new Map(); st.sort = 'cpu'; st.desc = true;
      st.filtru = 'toate'; st.q = ''; st.lim = 60; st.first = true; st.timer = 0; st.fetching = false; st.seen = new Set();

      // pagina 1: sumar
      const gC = gauge('procesor'), gM = gauge('memorie'), gS = gauge('swap'), gL = gauge('încărcare');
      st.g = { cpu: gC, mem: gM, swap: gS, load: gL };
      const canvas = h('canvas', {});
      const top = h('div', { class: 'pr-top' }, h('i', { class: 'pr-live off' }), h('span', {}, 'se conectează…'));
      st.top = top;
      const busy = h('div', {}); st.busyEl = busy;
      const sugEl = h('div', { class: 'pr-cards' }); st.sugEl = sugEl;
      const sugBox = h('div', { style: { display: 'none', flexDirection: 'column', gap: '12px' } },
        h('div', { class: 'pr-h' }, 'sugestii'), h('div', { class: 'pr-hs' }, 'Ce poți opri ca să eliberezi procesorul sau memoria.'), sugEl);
      st.sugBox = sugBox;
      const sumar = h('div', { class: 'pr-wrap' }, top, busy,
        h('div', { class: 'pr-gauges' }, gC.el, gM.el, gS.el, gL.el),
        h('div', { class: 'pr-chart' }, canvas,
          h('div', { class: 'pr-leg' }, h('span', {}, h('i', { style: { background: 'var(--accent)' } }), 'procesor'),
            h('span', {}, h('i', { style: { background: '#3ea6c4' } }), 'memorie'), h('span', { style: { marginLeft: 'auto' } }, 'ultimele 2 minute'))),
        sugBox);
      st.canvas = canvas;
      new ResizeObserver(() => drawChart(st)).observe(canvas);

      // pagina 2: aplicații și servicii
      st.grpEl = h('div', { class: 'pr-cards' });
      const grpPage = h('div', { class: 'pr-wrap' },
        h('div', { class: 'pr-hs' }, 'Containerele și serviciile care rulează pe server. Oprirea lor eliberează procesorul și memoria.'),
        st.grpEl);

      // pagina 3: procese
      const chips = h('div', { class: 'pr-chips' });
      st.fbtn = {};
      for (const f of FILTRE) {
        const b = h('button', { class: 'pr-fc' + (f.id === st.filtru ? ' on' : ''), onclick: () => { st.filtru = f.id; st.lim = 60; syncF(); renderProc(st, true); } }, f.n);
        st.fbtn[f.id] = b; chips.append(b);
      }
      const syncF = () => { for (const k in st.fbtn) st.fbtn[k].classList.toggle('on', k === st.filtru); };
      const find = h('input', { class: 'field pr-find', placeholder: 'caută proces…', spellcheck: 'false', oninput: e => { st.q = e.target.value.trim().toLowerCase(); st.lim = 60; renderProc(st, true); } });
      const sorts = h('div', { class: 'pr-chips' });
      st.sbtn = {};
      for (const [id, n] of [['cpu', 'procesor'], ['rss', 'memorie'], ['nume', 'nume']]) {
        const b = h('button', { class: 'pr-fc' + (id === st.sort ? ' on' : ''), onclick: () => {
          if (st.sort === id) st.desc = !st.desc; else { st.sort = id; st.desc = id !== 'nume'; }
          syncS(); renderProc(st, true);
        } }, n);
        st.sbtn[id] = b; sorts.append(b);
      }
      const syncS = () => { for (const k in st.sbtn) { const on = k === st.sort; st.sbtn[k].classList.toggle('on', on); st.sbtn[k].textContent = ({ cpu: 'procesor', rss: 'memorie', nume: 'nume' })[k] + (on ? (st.desc ? ' ↓' : ' ↑') : ''); } };
      syncS();
      st.listEl = h('div', { class: 'pr-list' });
      st.cntEl = h('div', { class: 'pr-hs' });
      const procPage = h('div', { class: 'pr-wrap' },
        h('div', { class: 'pr-bar' }, find), chips, sorts, st.cntEl, st.listEl);

      st.sumar = sumar;
      const pv = pivot('ACTIVITĂȚI', [
        { title: 'sumar', el: sumar }, { title: 'aplicații', el: grpPage }, { title: 'procese', el: procPage },
      ]);
      st.pv = pv;
      st.body = h('div', { style: { display: 'contents' } }, pv);
      el.append(st.body, appbar([
        { icon: 'refresh', label: 'reîmprospătează', run: () => { load(st); toast('Se actualizează…'); } },
      ]));
      st.agentEl = null;
    },

    show(el, st) {
      st.vis = true;
      load(st);
      clearInterval(st.timer);
      st.timer = setInterval(() => { if (!st.vis || document.hidden) return; load(st); }, POLL);
      if (!st.vf) { st.vf = () => { if (st.vis && !document.hidden) load(st); }; document.addEventListener('visibilitychange', st.vf); }
    },
    hide(el, st) { st.vis = false; clearInterval(st.timer); st.timer = 0; },
    kill(st) {
      st.vis = false; clearInterval(st.timer);
      if (st.vf) document.removeEventListener('visibilitychange', st.vf);
    },

    live(L) { widget(L); },
  });

  // ---------- încărcare date ----------
  async function load(st) {
    if (st.fetching) return;
    st.fetching = true;
    try {
      const d = await api('/procese');
      st.err = null; st.data = d; st.t = Date.now();
      renderAll(st);
    } catch (e) {
      st.err = e.message || 'Eroare';
      renderAll(st);
    } finally { st.fetching = false; }
  }

  function renderAll(st) {
    const d = st.data;
    // ecran „agentul nu rulează / eroare”
    const bad = st.err || !d || d.agent === false;
    st.body.style.display = bad ? 'none' : 'contents';
    if (bad) {
      if (!st.agentEl) {
        st.agentEl = true;
      }
      if (st.badEl) st.badEl.remove();
      st.badEl = badScreen(st);
      st.body.parentNode.insertBefore(st.badEl, st.body);
      return;
    }
    if (st.badEl) { st.badEl.remove(); st.badEl = null; }
    // sumar
    const memU = d.mem.total - d.mem.avail, memP = pct(memU, d.mem.total);
    const swU = (d.swap?.total || 0) - (d.swap?.free || 0), swP = pct(swU, d.swap?.total || 0);
    const ld = d.load || [0, 0, 0], loadP = pct(ld[0], d.cores || 1);
    st.g.cpu.set(d.cpu, null, `${d.cores || '?'} nuclee`);
    st.g.mem.set(memP, null, `${fmtB(memU)} din ${fmtB(d.mem.total)}`);
    if (d.swap?.total) st.g.swap.set(swP, null, `${fmtB(swU)} din ${fmtB(d.swap.total)}`);
    else st.g.swap.set(0, null, 'fără memorie de rezervă');
    st.g.load.set(loadP, null, `${String(ld[0]).replace('.', ',')} · 5 min ${String(ld[1]).replace('.', ',')} · 15 min ${String(ld[2]).replace('.', ',')}`);
    st.hist.push({ cpu: d.cpu, mem: memP });
    if (st.hist.length > HIST) st.hist.shift();
    drawChart(st);
    // starea de sus
    const n = (d.procese || []).length;
    st.top.innerHTML = '';
    st.top.append(h('i', { class: 'pr-live' }), h('span', {}, `Agentul gazdei rulează · ${n} procese · actualizat acum`));
    renderBusy(st);
    renderSug(st);
    renderGrp(st);
    renderProc(st, false);
    if (st.first) { st.first = false; anim.stagger?.(st.sumar.querySelector('.pr-gauges')); }
  }

  function badScreen(st) {
    const msg = st.err ? 'Nu pot vorbi cu serverul: ' + st.err : 'Agentul gazdei nu rulează, așa că nu pot vedea ce se întâmplă pe server.';
    const box = h('div', { class: 'pr-wrap pr-empty', style: { padding: '24px 20px' } },
      emptyState({ icon: 'procese', title: st.err ? 'fără legătură' : 'agentul nu rulează', text: msg, color: COLOR }),
      st.err ? null : h('div', { style: { display: 'grid', gap: '10px', justifyItems: 'center' } },
        h('div', { class: 'pr-hs' }, 'Pornește agentul: rulează pe server'),
        h('div', { class: 'pr-code' }, 'bash /app/porneste-gazda.sh')),
      h('div', { style: { display: 'grid', placeItems: 'center' } },
        h('button', { class: 'btn acc', style: { minHeight: '48px' }, onclick: () => { toast('Se încearcă din nou…'); load(st); } }, 'încearcă din nou')));
    return h('div', { style: { flex: 1, overflowY: 'auto' } }, h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'ACTIVITĂȚI')), box);
  }

  function drawChart(st) {
    const cv = st.canvas; if (!cv || !cv.clientWidth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    for (const f of [0, .25, .5, .75, 1]) { const y = Math.round(4 + (H - 8) * f) + .5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const accent = getComputedStyle(cv).getPropertyValue('--accent').trim() || '#d9480f';
    const line = (key, color, fill) => {
      const a = st.hist; if (a.length < 2) return;
      const step = W / (HIST - 1), x0 = W - (a.length - 1) * step;
      const y = v => 4 + (H - 8) * (1 - Math.max(0, Math.min(100, v)) / 100);
      g.beginPath();
      a.forEach((p, i) => { const x = x0 + i * step; i ? g.lineTo(x, y(p[key])) : g.moveTo(x, y(p[key])); });
      g.strokeStyle = color; g.lineWidth = 2 * dpr; g.lineJoin = 'round'; g.stroke();
      if (fill) { g.lineTo(W, H); g.lineTo(x0, H); g.closePath(); g.globalAlpha = .18; g.fillStyle = color; g.fill(); g.globalAlpha = 1; }
    };
    line('mem', '#3ea6c4', false);
    line('cpu', accent, true);
  }

  // ---------- sugestii ----------
  function renderSug(st) {
    const sug = st.data.sugestii || [];
    st.sugBox.style.display = sug.length ? 'flex' : 'none';
    const sig = JSON.stringify(sug.map(s => [s.text, s.cmd]));
    if (sig === st.sugSig) return;
    st.sugSig = sig;
    st.sugEl.innerHTML = '';
    for (const s of sug) {
      const g = s.castig || {};
      const chips = h('div', { class: 'pr-gain' });
      if (g.cpu >= 1) chips.append(h('span', { class: 'pr-chip good' }, `− ${Math.round(g.cpu)}% procesor`));
      if (g.rss > 1e6) chips.append(h('span', { class: 'pr-chip good' }, `− ${fmtB(g.rss)} memorie`));
      const c = s.cmd || {};
      const target = c.grup ? (st.data.grupuri || []).find(x => x.id === c.grup) : (st.data.procese || []).find(x => x.pid === c.pid && (!c.start || x.start === c.start));
      st.sugEl.append(h('div', { class: 'pr-sug' }, h('div', { class: 'tx' }, s.text), chips,
        h('div', { class: 'pr-acts' }, h('button', { class: 'pr-b pri', onclick: () => executa(st, c, target, s.text) }, ETICHETE[c.actiune] || (c.actiune === 'kill' ? 'Forțează închiderea' : 'Închide')))));
    }
    anim.stagger?.(st.sugEl);
  }

  // ---------- grupuri ----------
  function renderGrp(st) {
    const gr = (st.data.grupuri || []).slice().sort((a, b) => (b.cpu * 10 + b.rss / 1e7) - (a.cpu * 10 + a.rss / 1e7));
    const sig = JSON.stringify(gr.map(g => [g.id, g.stare, Math.round(g.cpu), Math.round(g.rss / 1e6), g.n, g.actiuni, g.autoPornire?.politica]));
    if (sig === st.grpSig) return;
    const nou = st.grpSig == null; st.grpSig = sig;
    st.grpEl.innerHTML = '';
    if (!gr.length) { st.grpEl.append(emptyState({ icon: 'procese', title: 'niciun serviciu', text: 'Nu am găsit containere sau servicii.', color: COLOR })); return; }
    for (const g of gr) {
      const acts = h('div', { class: 'pr-acts' });
      for (const a of g.actiuni || []) {
        const dng = a === 'stop' || a === 'restart';
        acts.append(h('button', { class: 'pr-b' + (a === 'start' ? ' pri' : ''), onclick: () => executa(st, { actiune: a, grup: g.id }, g) }, ETICHETE[a] || a));
      }
      st.grpEl.append(h('div', { class: 'pr-grp' },
        h('div', { class: 'pr-gh' }, h('i', { class: 'pr-dot ' + (g.stare === 'running' ? 'running' : '') }), h('div', { class: 'pr-gn' }, g.nume), badge(g.tip === 'container' ? 'container' : 'serviciu')),
        h('div', { class: 'pr-gm' },
          h('span', {}, g.stare === 'running' ? 'rulează' : g.stare === 'exited' ? 'oprit' : g.stare || ''),
          h('span', {}, h('b', {}, nrCpu(g.cpu || 0)), ' procesor'),
          h('span', {}, h('b', {}, fmtB(g.rss)), ' memorie'),
          h('span', {}, h('b', {}, g.n || 0), ' procese')),
        g.descriere ? h('div', { class: 'pr-d' }, g.descriere) : null,
        g.autoPornire?.fel ? h('div', { class: 'pr-auto' }, g.autoPornire.text || 'pornește singur') : null,
        g.protejat ? h('div', { class: 'pr-prot' }, g.motiv || 'Protejat: nu poate fi oprit de aici.') : null,
        acts.childNodes.length ? acts : null));
    }
    if (nou) anim.stagger?.(st.grpEl);
  }

  // ---------- procese ----------
  function renderProc(st, schimbat) {
    let a = (st.data.procese || []).slice();
    const fl = FILTRE.find(f => f.id === st.filtru);
    a = a.filter(fl.f);
    if (st.q) a = a.filter(p => (p.nume + ' ' + (p.cmd || '') + ' ' + p.user + ' ' + p.pid + ' ' + (p.descriere || '')).toLowerCase().includes(st.q));
    const dir = st.desc ? -1 : 1;
    a.sort((x, y) => st.sort === 'nume' ? dir * -x.nume.localeCompare(y.nume, 'ro') : dir * ((x[st.sort] || 0) - (y[st.sort] || 0)));
    st.cntEl.textContent = `${a.length} ${a.length === 1 ? 'proces' : 'procese'} · atinge unul pentru detalii`;
    const maxCpu = Math.max(100, ...a.map(p => p.cpu || 0));
    const keep = st.listEl.parentNode?.parentNode?.scrollTop;
    st.listEl.innerHTML = '';
    if (!a.length) {
      st.listEl.append(emptyState({ icon: 'search', title: 'nimic găsit', text: 'Niciun proces nu se potrivește filtrului sau căutării.', color: COLOR }));
      return;
    }
    for (const p of a.slice(0, st.lim)) {
      const row = h('div', { class: 'pr-row', onclick: () => detalii(st, cheie(p)) },
        h('div', { class: 'pr-main' },
          h('div', { class: 'pr-l1' }, h('div', { class: 'pr-nm' }, p.nume), badge(p.tip)),
          h('div', { class: 'pr-l2' }, p.descriere || p.cmd || '')),
        h('div', { class: 'pr-num' }, h('b', {}, nrCpu(p.cpu || 0)), h('span', {}, fmtB(p.rss) + ' · ' + vechime(p.start))),
        h('i', { class: 'pr-cb', style: { transform: `scaleX(${Math.min(1, (p.cpu || 0) / maxCpu)})` } }));
      st.listEl.append(row);
    }
    if (a.length > st.lim) st.listEl.append(h('button', { class: 'pr-more', onclick: () => { st.lim += 80; renderProc(st, false); } }, `arată încă ${Math.min(80, a.length - st.lim)} din ${a.length - st.lim}`));
    if (schimbat || !st.seen.has('proc')) { st.seen.add('proc'); anim.stagger?.(st.listEl); }
    if (keep != null && st.listEl.parentNode?.parentNode) st.listEl.parentNode.parentNode.scrollTop = keep;
  }

  function detalii(st, key) {
    const gasit = () => (st.data.procese || []).find(x => cheie(x) === key);
    const p = gasit(); if (!p) return;
    dialog((box, close) => {
      box.classList.add('pr-box');
      const par = (st.data.procese || []).find(x => x.pid === p.ppid);
      const kv = h('div', { class: 'pr-kv' });
      const add = (k, v) => { if (v != null && v !== '') kv.append(h('span', {}, k), h('span', {}, v)); };
      add('proces', `${p.nume} (PID ${p.pid})`);
      add('tip', (TIPURI[p.tip] || {}).d || p.tip);
      add('utilizator', p.user);
      add('procesor', nrCpu(p.cpu || 0) + ' dintr-un nucleu');
      add('memorie', fmtB(p.rss));
      add('stare', STARI[p.stare] || p.stare);
      add('pornit', vechime(p.start) === 'abia pornit' ? 'abia acum' : 'acum ' + vechime(p.start));
      add('părinte', par ? `${par.nume} (PID ${par.pid})` : p.ppid ? 'PID ' + p.ppid : '');
      add('grup', p.grup ? p.grup.replace(/^container:/, 'container ').replace(/^unit:/, 'serviciu ') : '');
      box.append(h('h3', {}, p.nume), h('div', {}, badge(p.tip)));
      if (p.descriere) box.append(h('p', {}, p.descriere));
      box.append(kv);
      if (p.cmd) box.append(h('div', { class: 'pr-cmd' }, p.cmd));
      if (p.autoPornire?.fel) box.append(h('div', { class: 'pr-auto' }, 'Pornire automată: ' + (p.autoPornire.text || p.autoPornire.politica || p.autoPornire.fel)));
      const can = a => !p.protejat && (p.actiuni || []).includes(a);
      if (p.protejat) box.append(h('div', { class: 'pr-prot' }, p.motiv || 'Acest proces e protejat și nu poate fi oprit de aici.'));
      else if (!(p.actiuni || []).length) box.append(h('div', { class: 'pr-prot' }, 'Acest proces nu poate fi oprit de aici.'));
      box.append(h('div', { class: 'pr-acts' },
        h('button', { class: 'pr-b pri', disabled: !can('term'), onclick: () => { close(); executa(st, { actiune: 'term', pid: p.pid, start: p.start }, p); } }, 'Închide'),
        h('button', { class: 'pr-b dng', disabled: !can('kill'), onclick: () => { close(); executa(st, { actiune: 'kill', pid: p.pid, start: p.start }, p); } }, 'Forțează închiderea'),
        h('button', { class: 'pr-b', onclick: () => close() }, 'gata')));
      if (can('term')) box.append(h('div', { class: 'pr-hs' }, '„Închide” cere politicos programului să se oprească și să-și salveze lucrul. „Forțează” îl oprește pe loc, fără salvare; folosește-l doar dacă s-a blocat.'));
    });
  }

  // ---------- comenzi ----------
  const VERBE = {
    term: 'se închide…', kill: 'se forțează închiderea…', stop: 'se oprește…', start: 'se pornește…', restart: 'se repornește…',
    'autostart-off': 'se dezactivează pornirea automată…', 'autostart-on': 'se activează pornirea automată…', logs: 'se citește jurnalul…',
  };

  async function executa(st, cmd, tinta, titluSug) {
    const a = cmd.actiune;
    const nume = tinta?.nume || cmd.grup || ('PID ' + cmd.pid);
    if (a !== 'start' && a !== 'logs' && a !== 'autostart-on') {
      const ef = {
        term: `„${nume}” va primi cererea de a se închide și își salvează lucrul. Resursele pe care le folosește se eliberează.`,
        kill: `„${nume}” va fi oprit pe loc, fără să-și salveze lucrul. Folosește asta doar dacă nu răspunde.`,
        stop: `„${nume}” se oprește și lasă liberi procesorul și memoria. Ce depinde de el nu va mai merge până îl pornești din nou.`,
        restart: `„${nume}” se oprește și pornește la loc. Pentru câteva secunde nu va fi disponibil.`,
        'autostart-off': `„${nume}” nu va mai porni singur la pornirea serverului. Dacă rulează acum, rămâne pornit până îl oprești.`,
      }[a];
      const extra = [];
      if (tinta?.descriere) extra.push(tinta.descriere);
      if (tinta?.autoPornire?.fel && (a === 'stop' || a === 'term' || a === 'kill')) extra.push('Atenție: ' + (tinta.autoPornire.text || 'pornește singur') + '.');
      const ok = await confirmBox(titluSug ? 'faci asta?' : (ETICHETE[a] || (a === 'term' ? 'Închide' : 'Forțează')) + '?', [titluSug, ef, ...extra].filter(Boolean).join('\n\n'), ETICHETE[a] || (a === 'term' ? 'Închide' : 'Forțează'));
      if (!ok) return;
    }
    let r;
    try { r = await api('/procese/cmd', { json: cmd }); } catch (e) { toast('Nu s-a putut trimite: ' + e.message); return; }
    if (!r?.ok) { toast(r?.mesaj || 'Comanda a fost refuzată.'); return; }
    st.busy.set(r.id, VERBE[a] ? `${nume}: ${VERBE[a]}` : nume);
    renderBusy(st);
    vibrate?.(15);
    const res = await asteapta(st, r.id);
    st.busy.delete(r.id); renderBusy(st);
    if (!res) { toast('Încă nu am primit răspuns de la server. Reîmprospătează peste câteva secunde.'); return; }
    if (a === 'logs') {
      try {
        const j = await api('/procese/jurnal?grup=' + encodeURIComponent(cmd.grup));
        jurnal(nume, j.text || '(jurnal gol)');
      } catch (e) { toast('Jurnalul nu poate fi citit: ' + e.message); }
      return;
    }
    toast(res.mesaj || (res.ok ? 'Gata.' : 'Nu a mers.'));
    if (!res.ok) { anim.shake?.(st.sumar); return; }
    setTimeout(() => load(st), 400);
    // oferă oprirea pornirii automate
    const ap = tinta?.autoPornire;
    if (ap?.fel && (a === 'stop' || a === 'term' || a === 'kill')) {
      const grup = cmd.grup || tinta.grup;
      const faraGrup = !grup;
      const ok2 = await confirmBox('o să repornească singur',
        `„${nume}” ${ap.text || 'pornește singur'}.` + (faraGrup ? ' Pornirea automată nu poate fi oprită de aici pentru acest proces.' : ' Dacă vrei să rămână oprit, dezactivează și pornirea automată.'),
        faraGrup ? 'am înțeles' : 'oprește și pornirea automată');
      if (ok2 && !faraGrup) {
        const r2 = await api('/procese/cmd', { json: { actiune: 'autostart-off', grup } }).catch(e => ({ ok: false, mesaj: e.message }));
        if (!r2.ok) { toast(r2.mesaj || 'Nu a mers.'); return; }
        st.busy.set(r2.id, `${nume}: ${VERBE['autostart-off']}`); renderBusy(st);
        const res2 = await asteapta(st, r2.id);
        st.busy.delete(r2.id); renderBusy(st);
        toast(res2?.mesaj || (res2?.ok ? 'Nu va mai porni singur.' : 'Nu a mers.'));
        load(st);
      }
    }
  }

  function asteapta(st, id) {
    return new Promise(res => {
      let n = 0;
      const tick = async () => {
        n++;
        try {
          const d = await api('/procese');
          st.data = d; st.err = null; renderAll(st);
          const c = (d.comenzi || []).find(x => x.id === id);
          if (c) return res(c);
        } catch {}
        if (n >= 20) return res(null);
        setTimeout(tick, 1000);
      };
      setTimeout(tick, 1000);
    });
  }

  function renderBusy(st) {
    st.busyEl.innerHTML = '';
    for (const t of st.busy.values()) {
      st.busyEl.append(h('div', { class: 'pr-busy' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')), h('span', {}, t)));
    }
  }

  function jurnal(nume, text) {
    dialog((box, close) => {
      box.classList.add('pr-box');
      const pre = h('div', { class: 'pr-log' }, text);
      box.append(h('h3', {}, 'jurnal: ' + nume), pre, h('div', { class: 'pr-acts' }, h('button', { class: 'pr-b pri', onclick: () => close() }, 'gata')));
      setTimeout(() => { pre.scrollTop = pre.scrollHeight; }, 30);
    });
  }

  // ---------- widget pe ecranul de start ----------
  let wCache = null, wT = 0, wBusy = false;
  async function wGet(force) {
    if (!force && wCache && Date.now() - wT < 10000) return wCache;
    if (wBusy) return wCache;
    wBusy = true;
    try { wCache = await api('/procese'); }
    catch { wCache = { agent: false, eroare: true }; }
    wT = Date.now(); wBusy = false;
    return wCache;
  }
  async function widget(L) {
    L.hasBack = false;
    const draw = d => {
      L.front.innerHTML = '';
      const badgeEl = L.tile.querySelector('.badge');
      if (!d || d.agent === false) {
        if (badgeEl) badgeEl.textContent = '';
        if (L.size === 's') return;
        L.front.append(h('div', { class: 'pr-w' }, h('div', { class: 'mid' }, d?.eroare ? 'fără legătură' : 'agent oprit'),
          h('div', { class: 'small' }, 'Pornește agentul gazdei.'),
          h('button', { class: 'w-btn pr-wb', 'aria-label': 'reîmprospătează', html: ic('refresh', ''), onclick: e => { e.stopPropagation(); wGet(true).then(draw); } })));
        return;
      }
      const memP = pct(d.mem.total - d.mem.avail, d.mem.total);
      if (L.size === 's') { if (badgeEl) badgeEl.textContent = Math.round(d.cpu) + '%'; L.front.innerHTML = ''; L.front.append(h('div', { html: ic('procese') })); return; }
      if (badgeEl) badgeEl.textContent = '';
      const top = (d.procese || []).slice().sort((a, b) => (b.cpu || 0) - (a.cpu || 0))[0];
      const topT = top ? `${top.nume}: ${nrCpu(top.cpu || 0)} · ${fmtB(top.rss)}` : '';
      const bar = v => h('div', { class: 'bar', style: { margin: '3px 0 0', width: '100%' } }, h('i', { style: { width: Math.round(v) + '%' } }));
      const refresh = h('button', { class: 'w-btn pr-wb', 'aria-label': 'reîmprospătează', html: ic('refresh', ''), onclick: e => {
        e.stopPropagation(); refresh.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600 });
        wGet(true).then(draw);
      } });
      const cell = (n, v, lbl) => h('div', {}, h('div', { class: 'big', style: { fontSize: L.size === 'w' ? '38px' : '30px' } }, Math.round(v) + '%'), h('small', {}, lbl), L.size === 'w' ? bar(v) : null);
      L.front.append(h('div', { class: 'pr-w' },
        h('div', { class: 'pr-wr' }, cell('c', d.cpu, 'procesor'), cell('m', memP, 'memorie'), L.size === 'w' ? null : null),
        h('div', { class: 'pr-wr', style: { alignItems: 'center', justifyContent: 'space-between' } },
          h('div', { class: 'pr-top1', style: { flex: 1 } }, topT ? 'cel mai mare: ' + topT : ''), refresh)));
    };
    const d = await wGet(false);
    draw(d);
  }
})();
