'use strict';
// Servicii — Wikipedia offline (Kiwix), Cod (code-server) și starea containerelor, toate prin tunelul /p/<port>/.
(() => {

Object.assign(P, {
  wikiro: P.wikiro || '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18M6 6.5h12M6 17.5h12"/>',
  codeed: P.codeed || '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  server: P.server || '<rect x="3" y="4" width="18" height="6"/><rect x="3" y="14" width="18" height="6"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>',
  search: P.search || '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  home: P.home || '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
});

P.shuffle = P.shuffle || '<path d="M3 7h4c5 0 5 10 10 10h4M3 17h4c1.5 0 2.7-.8 3.6-2M14 8.5C15 7.6 16 7 17 7h4M18 4l3 3-3 3M18 14l3 3-3 3"/>';
const KP = 8085, CP = 8086;
const css = h('style', {}, `
.sv-box{display:flex;flex-direction:column;flex:1;min-height:0;position:relative}
.sv-frame{flex:1;width:100%;border:0;background:#fff;min-height:0}
.sv-bar{display:flex;gap:8px;padding:6px 12px;flex:none;align-items:center}
.sv-bar .field{flex:1;min-height:44px;font-size:17px}
.sv-btn{width:44px;height:44px;flex:none;display:grid;place-items:center;background:var(--accent);color:#fff}
.sv-btn svg{width:22px;height:22px}.sv-btn:active{opacity:.6}
.sv-sug{position:absolute;left:12px;right:12px;top:58px;max-height:60%;overflow:auto;background:#1b1b1b;z-index:5;box-shadow:0 8px 24px #000a}
.sv-sug div{padding:12px 14px;min-height:44px;font-size:17px;border-bottom:1px solid #ffffff14;display:flex;align-items:center}
.sv-sug div:active{background:var(--accent)}
.sv-stat{display:flex;align-items:center;gap:8px;padding:0 14px 6px;font-size:14px;opacity:.85}
.sv-dot{display:block;width:10px!important;height:10px;background:#777;flex:none}.sv-dot.on{background:#00c853;animation:svPulse 2s ease-in-out infinite}.sv-dot.dl{background:#e3a21a;animation:svPulse 1s ease-in-out infinite}
@keyframes svPulse{50%{opacity:.35}}
.sv-prog{height:6px;background:#ffffff1f;margin:0 14px 8px}.sv-prog i{display:block;height:100%;background:var(--accent);width:0;transition:width .8s}
.sv-hero{padding:6px 20px 14px;max-width:760px;margin:0 auto;width:100%;box-sizing:border-box}
.sv-big{font-size:64px;font-weight:200;line-height:1}
.sv-tip{background:#e3a21a;color:#000;padding:10px 14px;display:flex;gap:10px;align-items:center;font-size:15px;flex:none}
.sv-tip button{min-height:44px;padding:0 14px;background:#0003;color:#000;font:inherit;flex:none}
.sv-sum{display:flex;align-items:center;gap:18px;max-width:1000px;margin:0 auto 12px;padding:6px 4px}
.sv-sum .n{font-size:64px;font-weight:200;line-height:1}.sv-sum .l{font-size:15px;opacity:.75;line-height:1.35}
.sv-acts{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}
.sv-acts button{min-height:44px;padding:0 14px;background:#ffffff1a;font-size:14px;transition:transform .12s}
.sv-acts button:active{transform:scale(.94);background:var(--accent)}
.sv-card.busy{opacity:.7}
.tile .sv-wb{flex:none;min-width:40px;height:40px;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;font-size:15px;padding:0 10px;transition:transform .12s}
.tile .sv-wb:active{transform:scale(.9)}
.tile .sv-wb svg{width:20px;height:20px}
.tile .sv-dots{display:flex;gap:5px;flex-wrap:wrap;justify-content:center}
.tile .sv-d{display:flex;align-items:center;gap:5px;font-size:12px}.tile .sv-d i{width:9px;height:9px;background:#888;display:block}.tile .sv-d i.on{background:#6bff95}.tile .sv-d i.off{background:#ff5a4a}
.sv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;max-width:1000px;margin:0 auto}
.sv-card{background:#ffffff0f;padding:14px 16px;border-left:6px solid #777;animation:svIn .45s cubic-bezier(.2,.8,.2,1) both}
.sv-card.on{border-color:#00c853}.sv-card.off{border-color:#d50000}
.sv-card h3{margin:0 0 2px;font-size:24px;font-weight:300}
.sv-card .s{font-size:14px;opacity:.7}
.sv-ram{height:6px;background:#ffffff1f;margin-top:10px}.sv-ram i{display:block;height:100%;background:var(--accent);transition:width .8s}
@keyframes svIn{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:none}}
`);
document.head.append(css);

const tun = (port, rest = '/') => `/p/${port}${rest}`;
const getJ = async u => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const stare = () => getJ('/api/servicii/stare');
const ST = { t: 0, v: null };
const stareC = async () => { if (ST.v && Date.now() - ST.t < 60e3) return ST.v; ST.v = await stare(); ST.t = Date.now(); return ST.v; };
const fmtGB = b => (b / 1e9).toFixed(b > 1e10 ? 0 : 1) + ' GB';
const memMB = s => { const m = /([\d.]+)\s*(KiB|MiB|GiB)/.exec(s || ''); return m ? parseFloat(m[1]) * ({ KiB: 1 / 1024, MiB: 1, GiB: 1024 }[m[2]]) : 0; };

// ---------- Wikipedia offline ----------
const WK = { book: null, state: null };
async function wkStatus() {
  let s; try { s = await stare(); } catch { return { k: 'err' }; }
  if (s.kiwix) return { k: 'on', s };
  const d = s.dl;
  if (d && d.done < d.total) return { k: 'dl', pct: Math.floor(d.done * 100 / d.total), d, s };
  return { k: 'off', s };
}
async function wkBook() {
  if (WK.book) return WK.book;
  try {
    const x = await (await fetch(tun(KP, '/catalog/v2/entries?count=20'), { credentials: 'same-origin' })).text();
    const m = [...x.matchAll(/\/content\/([\w.-]+)/g)].map(a => a[1]);
    WK.book = m.find(b => /^wikipedia/.test(b)) || m[0] || null;
  } catch { /* nimic */ }
  return WK.book;
}
register({
  id: 'wikiro', name: 'Wikipedia offline', icon: 'wikiro', color: '#1ba1e2',
  build(el, st) {
    const head = appHead('wikipedia', 'enciclopedie');
    const field = h('input', { class: 'field', type: 'search', placeholder: 'caută în Wikipedia…', enterkeyhint: 'search', autocomplete: 'off' });
    const sug = h('div', { class: 'sv-sug', style: { display: 'none' } });
    const home = h('button', { class: 'sv-btn', 'aria-label': 'start', html: ic('home', ''), onclick: () => { sug.style.display = 'none'; go(tun(KP, '/')); } });
    const dot = h('span', { class: 'sv-dot' }), txt = h('span', {});
    const stat = h('div', { class: 'sv-stat' }, dot, txt);
    const prog = h('div', { class: 'sv-prog', style: { display: 'none' } }, h('i'));
    const bar = h('div', { class: 'sv-bar' }, field, home);
    const box = h('div', { class: 'sv-box' });
    const frame = h('iframe', { class: 'sv-frame', style: { display: 'none' }, title: 'Wikipedia' });
    const msg = h('div', { style: { flex: 1, overflow: 'auto' } });
    box.append(sug, frame, msg);
    el.append(head.el, bar, stat, prog, box, appbar([
      { icon: 'back', label: 'înapoi', run: () => { try { frame.contentWindow.history.back(); } catch { toast('nu pot merge înapoi'); } } },
      { icon: 'fwd', label: 'înainte', run: () => { try { frame.contentWindow.history.forward(); } catch { /* nimic */ } } },
      { icon: 'shuffle', label: 'la întâmplare', run: async () => { const b = await wkBook(); if (!b) return toast('Wikipedia nu e pornită'); go(tun(KP, '/random?content=' + encodeURIComponent(b))); } },
      { icon: 'home', label: 'start', run: async () => { const b = await wkBook(); go(tun(KP, b ? '/content/' + b + '/' : '/')); } },
    ]));
    Object.assign(st, { frame, msg, dot, txt, prog, sug, field, loaded: false });
    function go(u) { frame.src = u; frame.style.display = ''; msg.style.display = 'none'; st.loaded = true; }
    st.go = go;
    let tm;
    field.addEventListener('input', () => {
      clearTimeout(tm);
      const q = field.value.trim();
      if (q.length < 2) { sug.style.display = 'none'; return; }
      tm = setTimeout(async () => {
        const b = await wkBook(); if (!b) return;
        try {
          const j = await getJ(tun(KP, `/suggest?content=${encodeURIComponent(b)}&term=${encodeURIComponent(q)}`));
          sug.replaceChildren(...j.filter(x => x.path || x.value).slice(0, 8).map(x => h('div', { onclick: () => {
            sug.style.display = 'none'; field.blur();
            go(x.path ? tun(KP, x.path.startsWith('/') ? x.path.replace(/^\/p\/\d+/, '') : '/content/' + b + '/' + x.path.split('/').map(encodeURIComponent).join('/')) : tun(KP, `/search?content=${b}&pattern=${encodeURIComponent(x.value)}`));
          } }, String(x.label || x.value).replace(/&lt;\/?b&gt;|<\/?b>/g, ''))));
          sug.style.display = j.length ? '' : 'none';
        } catch { /* ignorăm */ }
      }, 220);
    });
    field.addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      const q = field.value.trim(); if (!q) return;
      sug.style.display = 'none'; field.blur();
      const b = await wkBook();
      go(tun(KP, `/search?${b ? 'content=' + encodeURIComponent(b) + '&' : ''}pattern=${encodeURIComponent(q)}`));
    });
    st.refresh = async () => {
      const s = await wkStatus();
      st.state = s.k;
      dot.className = 'sv-dot ' + (s.k === 'on' ? 'on' : s.k === 'dl' ? 'dl' : '');
      prog.style.display = s.k === 'dl' ? '' : 'none';
      if (s.k === 'on') { txt.textContent = 'rulează · gata, fără internet'; if (!st.loaded) { st.loaded = true; wkBook().then(b => go(tun(KP, b ? '/content/' + b + '/' : '/'))).catch(() => go(tun(KP, '/'))); } }
      else if (s.k === 'dl') {
        txt.textContent = `se descarcă Wikipedia: ${s.pct}% (${fmtGB(s.d.done)} din ${fmtGB(s.d.total)})`;
        prog.firstChild.style.width = s.pct + '%';
        msg.replaceChildren(h('div', { class: 'sv-hero' }, h('div', { class: 'sv-big', id: 'sv-pct' }, s.pct + '%'),
          h('p', {}, 'Wikipedia în română se descarcă pe server, o singură dată (~3 GB). Poți închide aplicația; descărcarea continuă.')));
        msg.style.display = ''; frame.style.display = 'none'; st.loaded = false;
      } else {
        txt.textContent = s.k === 'err' ? 'serverul nu răspunde' : 'oprit';
        msg.replaceChildren(emptyState({ icon: 'wikiro', title: s.k === 'err' ? 'Fără legătură' : 'Serviciul este oprit', text: s.k === 'err' ? 'Nu pot citi starea serverului.' : 'Containerul „kiwix” nu rulează pe server.', action: { label: 'încearcă din nou', run: () => st.refresh() }, color: '#1ba1e2' }));
        msg.style.display = ''; frame.style.display = 'none'; st.loaded = false;
      }
    };
  },
  show(el, st, arg) {
    st.refresh().then(async () => {
      const q = typeof arg === 'string' ? arg : arg && arg.q;
      if (arg && arg.rand && st.state === 'on') st.go(tun(KP, '/random?content=' + encodeURIComponent(arg.rand)));
      if (q && st.state === 'on') { st.field.value = q; const b = await wkBook(); st.go(tun(KP, `/search?${b ? 'content=' + encodeURIComponent(b) + '&' : ''}pattern=${encodeURIComponent(q)}`)); }
    });
    clearInterval(st.iv); st.iv = setInterval(() => st.state !== 'on' && st.refresh(), 8000);
  },
  hide(el, st) { clearInterval(st.iv); },
  kill(st) { clearInterval(st.iv); },
  async live(L) {
    const s = await wkStatus();
    const big = h('div', { style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '4px' } },
      h('div', { style: { fontSize: '54px', fontWeight: 200, lineHeight: 1 } }, 'W'),
      h('div', { class: 'small' }, s.k === 'on' ? 'fără internet' : s.k === 'dl' ? `descarcă ${s.pct}%` : 'oprit'));
    L.hasBack = false;
    if (L.size === 's' || s.k !== 'on') { L.front.replaceChildren(big); return; }
    const bk = await wkBook();
    big.style.cssText = 'position:absolute;left:0;right:0;top:8px;display:flex;flex-direction:column;align-items:center';
    big.firstChild.style.fontSize = L.size === 'w' ? '34px' : '40px';
    const btns = h('div', { style: { position: 'absolute', left: '10px', right: '10px', bottom: '30px', display: 'flex', gap: '6px' } },
      h('button', { class: 'sv-wb', style: { flex: 1 }, onclick: e => { e.stopPropagation(); vibrate(); ask('ce cauți în Wikipedia?', '').then(q => q && openApp('wikiro', { q })); } }, h('span', { html: ic('search', '') }), L.size === 'w' ? '\u00a0caută…' : ''),
      h('button', { class: 'sv-wb', 'aria-label': 'articol la întâmplare', onclick: e => { e.stopPropagation(); vibrate(); openApp('wikiro', { rand: bk }); } }, h('span', { html: ic('shuffle', '') })));
    L.front.replaceChildren(big, btns);
  },
});

// ---------- Cod (code-server) ----------
register({
  id: 'cod', name: 'Cod', icon: 'codeed', color: '#00a300',
  build(el, st) {
    const head = appHead('editor', 'cod');
    const box = h('div', { class: 'sv-box' });
    const wide = innerWidth >= 900;
    const frame = h('iframe', { class: 'sv-frame', style: { display: 'none', background: '#1e1e1e' }, title: 'Cod', allow: 'clipboard-read; clipboard-write' });
    const msg = h('div', { style: { flex: 1, overflow: 'auto' } });
    if (!wide) {
      const tip = h('div', { class: 'sv-tip' }, h('span', { style: { flex: 1 } }, 'Merge cel mai bine pe calculator; pe telefon e greu de folosit.'),
        h('button', { onclick: () => tip.remove() }, 'ok'));
      el.append(head.el, tip);
    } else el.append(head.el);
    box.append(frame, msg); el.append(box);
    st.frame = frame; st.msg = msg;
    st.start = async () => {
      let s; try { s = await stare(); } catch { s = null; }
      if (s && s.cod) {
        if (!frame.src) {
          frame.style.opacity = 0;
          msg.replaceChildren(h('div', { style: { textAlign: 'center', padding: '60px 20px', opacity: .7, fontSize: '18px' } }, 'se încarcă editorul…', h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'))));
          msg.style.display = ''; msg.style.position = 'absolute'; msg.style.inset = 0;
          frame.src = tun(CP, '/');
          setTimeout(() => { frame.onload = () => { frame.style.opacity = 1; msg.style.display = 'none'; }; }, 0);
        }
        frame.style.display = ''; return;
      }
      msg.replaceChildren(emptyState({ icon: 'codeed', title: s ? 'Editorul este oprit' : 'Fără legătură', text: s ? 'Containerul „cod” nu rulează pe server.' : 'Nu pot citi starea serverului.', action: { label: 'încearcă din nou', run: () => st.start() }, color: '#00a300' }));
      msg.style.display = ''; frame.style.display = 'none';
    };
  },
  show(el, st) { if (!st.frame.src) st.start(); },
  async live(L) {
    let s = null; try { s = await stareC(); } catch { /* nimic */ }
    const on = s && s.cod;
    L.hasBack = false;
    L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px' } },
      h('div', { style: { fontSize: '40px', fontWeight: 200, fontFamily: 'monospace' } }, '</>'),
      L.size === 's' ? null : h('div', { class: 'sv-d small', style: { display: 'flex', alignItems: 'center', gap: '6px' } }, h('i', { style: { width: '9px', height: '9px', display: 'block', background: on ? '#6bff95' : '#ff5a4a' } }), s ? (on ? 'editorul rulează' : 'editor oprit') : 'fără legătură')));
  },

});

// ---------- Servicii (starea containerelor) ----------
const NUME = { taram: ['Tărâm', 'jocul multiplayer'], desktop: ['Desktop', 'desktop în browser'], mozaic: ['Mozaic', 'acest sistem'], kiwix: ['Wikipedia offline', 'Kiwix'], cod: ['Cod', 'code-server'] };
const APPOF = { taram: 'taram', desktop: 'desktop', kiwix: 'wikiro', cod: 'cod' };
const upOf = (s, k) => { const it = s.items.find(i => i.name === k); return it ? it.up : (k === 'kiwix' ? !!s.kiwix : k === 'cod' ? !!s.cod : false); };
async function restartSvc(k, card, st) {
  if (!await confirmBox('repornești ' + NUME[k][0] + '?', k === 'mozaic' ? 'Mozaic se va reconecta singur în câteva secunde.' : 'Serviciul va fi indisponibil câteva secunde.', 'repornește')) return;
  card.classList.add('busy');
  try { await api('/gazda/cmd', { json: { action: 'restart', name: k } }); toast('repornesc ' + NUME[k][0] + '…'); setTimeout(() => { ST.t = 0; st.refresh(); }, 6000); }
  catch (e) { toast('nu pot: ' + (e.message || 'agentul gazdei nu rulează')); }
  card.classList.remove('busy');
}
register({
  id: 'servicii', name: 'Servicii', icon: 'server', color: '#6a00ff',
  build(el, st) {
    const head = appHead('server', 'servicii');
    const body = h('div', { class: 'app-body' });
    el.append(head.el, body, appbar([{ icon: 'refresh', label: 'reîmprospătează', run: () => st.refresh() }]));
    st.body = body;
    st.refresh = async () => {
      let s; try { s = await stare(); } catch (e) {
        body.replaceChildren(emptyState({ icon: 'server', title: 'Fără legătură', text: 'Nu pot citi starea serverului.', action: { label: 'încearcă din nou', run: () => st.refresh() }, color: '#6a00ff' })); return;
      }
      ST.v = s; ST.t = Date.now();
      const by = Object.fromEntries(s.items.map(i => [i.name, i]));
      const keys = Object.keys(NUME), nUp = keys.filter(k => upOf(s, k)).length;
      const nEl = h('div', { class: 'n' }, '0');
      const sum = h('div', { class: 'sv-sum' }, nEl, h('div', { class: 'l' }, h('div', {}, nUp === keys.length ? 'toate serviciile merg' : `din ${keys.length} servicii pornite`),
        h('div', { style: { opacity: .7, fontSize: '13px' } }, nUp === keys.length ? 'nu e nimic de făcut' : 'cele oprite sunt marcate cu roșu')));
      anim.count?.(nEl, 0, nUp, 700, v => Math.round(v) + '/' + keys.length);
      const cards = Object.keys(NUME).map((k, i) => {
        const it = by[k]; const up = it ? it.up : (k === 'kiwix' ? !!s.kiwix : k === 'cod' ? !!s.cod : false);
        const mb = memMB(it && it.mem), lim = memMB(it && it.limit) || 1;
        return h('div', { class: 'sv-card ' + (up ? 'on' : 'off'), style: { animationDelay: i * 60 + 'ms' } },
          h('h3', {}, NUME[k][0]), h('div', { class: 's' }, NUME[k][1]),
          h('div', { style: { margin: '8px 0 0', fontSize: '17px' } }, up ? 'pornit' : (k === 'kiwix' && s.dl && s.dl.done < s.dl.total ? `se descarcă ${Math.floor(s.dl.done * 100 / s.dl.total)}%` : 'oprit')),
          ...(up && it && it.mem ? [h('div', { class: 's' }, `RAM ${it.mem}${it.limit ? ' / ' + it.limit : ''} · CPU ${it.cpu}`),
            h('div', { class: 'sv-ram' }, h('i', { style: { width: Math.min(100, mb * 100 / lim) + '%' } }))] : []),
          h('div', { class: 'sv-acts' },
            APPOF[k] && APPS[APPOF[k]] && up ? h('button', { onclick: () => openApp(APPOF[k]) }, 'deschide') : null,
            k !== 'mozaic' || true ? h('button', { onclick: e => restartSvc(k, e.currentTarget.closest('.sv-card'), st) }, '↻ repornește') : null));
      });
      body.replaceChildren(sum, h('div', { class: 'sv-grid' }, ...cards),
        APPS.procese ? h('div', { style: { maxWidth: '1000px', margin: '14px auto 0' } }, h('button', { class: 'btn', style: { width: '100%' }, onclick: () => openApp('procese') }, 'vezi și procesele care rulează (Activități) ›')) : null);
      if (s.age != null && s.age > 120) body.append(h('p', { class: 'small', style: { textAlign: 'center', opacity: .6 } }, 'Datele despre RAM sunt vechi (' + s.age + ' s).'));
    };
  },
  show(el, st) { st.refresh(); clearInterval(st.iv); st.iv = setInterval(st.refresh, 10000); },
  hide(el, st) { clearInterval(st.iv); },
  kill(st) { clearInterval(st.iv); },
  async live(L) {
    let s; try { s = await stareC(); } catch { return; }
    const keys = Object.keys(NUME), up = keys.filter(k => upOf(s, k)).length;
    const bd = L.tile.querySelector('.badge'); if (bd) bd.textContent = up < keys.length ? '!' : '';
    L.hasBack = false;
    if (L.size === 's') return;
    const dots = h('div', { class: L.size === 'w' ? 'sv-dots' : 'sv-dots', style: { justifyContent: 'flex-start' } }, ...keys.map(k => h('div', { class: 'sv-d' }, h('i', { class: upOf(s, k) ? 'on' : 'off' }), NUME[k][0].replace(' offline', ''))));
    const refresh = h('button', { class: 'sv-wb', 'aria-label': 'reîmprospătează', onclick: async e => { e.stopPropagation(); vibrate(); ST.t = 0; toast('verific serviciile…'); try { await APPS.servicii.live(L); toast('gata'); } catch { toast('nu pot verifica'); } }, html: ic('refresh', '') });
    L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, padding: '10px 10px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch' } },
      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '8px' } }, h('div', { style: { fontSize: '44px', fontWeight: 200, lineHeight: 1 } }, up + '/' + keys.length), h('div', { class: 'small' }, 'servicii pornite')),
      L.size === 'w' ? dots : null,
      h('div', { style: { display: 'flex', gap: '6px' } }, refresh, h('button', { class: 'sv-wb', style: { flex: 1 }, onclick: e => { e.stopPropagation(); openApp('servicii'); } }, 'detalii'))));
  },
});

})();
