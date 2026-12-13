'use strict';
// Unelte 2 — Convertor (ffmpeg), Copii de siguranță, Caută în documente, Curățenie.
(() => {

const FA = {
  convert: '<path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  docsearch: '<path d="M5 3h9l4 4v6M5 3v18h7"/><circle cx="16" cy="17" r="3"/><path d="M18.2 19.2L21 22M8 9h6M8 13h3"/>',
  broom: '<path d="M14 3l-4 8M8 11l-4 9h13l-2-9zM8 15l.5 5M12 15v5M15 15l-.5 5"/>',
  film: '<rect x="3" y="4" width="18" height="16"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5L20 17M8 16.5L20 7"/>',
  u2check: '<path d="M5 12.5l4.5 4.5L19 7" stroke-width="2.4"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
};
for (const k in FA) P[k] = P[k] || FA[k];

document.head.append(h('style', {}, `
.u2-card{background:var(--panel);padding:16px;margin:0 0 14px;position:relative;overflow:hidden}
.u2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:6px 0 14px}
.u2-rc{position:relative;background:var(--panel);min-height:112px;padding:12px;text-align:left;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;transition:transform .15s}
.u2-rc:active{transform:scale(.96)}
.u2-rc svg{width:30px;height:30px;color:var(--accent)}
.u2-rc b{display:block;font-size:19px;font-weight:400;line-height:1.1}
.u2-rc span{display:block;font-size:13px;color:var(--sub);margin-top:3px;line-height:1.25}
.u2-rc.on{background:var(--accent);color:#fff}.u2-rc.on svg,.u2-rc.on span{color:#fff}
.u2-hero{display:flex;gap:14px;align-items:center}
.u2-hero .u2-ico{width:64px;height:64px;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none}
.u2-hero .u2-ico svg{width:34px;height:34px}
.u2-hero .tx{min-width:0;flex:1}
.u2-hero .t1{font-size:21px;font-weight:300;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-hero .t2{font-size:14px;color:var(--sub);margin-top:2px}
.u2-bar{height:8px;background:rgba(255,255,255,.12);overflow:hidden;position:relative}
.u2-bar i{position:absolute;inset:0;background:var(--accent);transform-origin:0 50%;transform:scaleX(0);transition:transform .35s linear}
.u2-bar.ind i{width:35%;transform:none;animation:u2ind 1.3s ease-in-out infinite}
@keyframes u2ind{from{left:-35%}to{left:100%}}
.u2-job{padding:12px 0;border-bottom:1px solid var(--line)}
.u2-job .r{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.u2-job .n{flex:1;min-width:0;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-job .p{font-size:15px;color:var(--sub);flex:none}
.u2-mini{min-width:44px;min-height:44px;padding:0 12px;border:1.5px solid currentColor;font-size:15px;font-weight:600;flex:none;display:inline-grid;place-items:center}
.u2-mini.acc{background:var(--accent);border-color:var(--accent);color:#fff}
.u2-mini svg{width:20px;height:20px}
.u2-vid{width:100%;max-height:240px;background:#000;display:block}
.u2-trk{position:relative;height:56px;margin:12px 22px 4px;touch-action:none}
.u2-trk .b{position:absolute;left:0;right:0;top:24px;height:8px;background:rgba(255,255,255,.18)}
.u2-trk .f{position:absolute;top:24px;height:8px;background:var(--accent)}
.u2-trk .ph{position:absolute;top:14px;width:2px;height:28px;background:#fff;opacity:.8;margin-left:-1px}
.u2-hd{position:absolute;top:2px;width:44px;height:52px;margin-left:-22px;display:grid;place-items:center;touch-action:none}
.u2-hd::after{content:"";width:12px;height:44px;background:var(--fg);box-shadow:0 0 0 2px var(--bg)}
.u2-hd.e::after{background:var(--accent)}
.u2-tm{display:flex;justify-content:space-between;font-size:15px;color:var(--sub);margin:0 0 8px}
.u2-tm b{color:var(--fg);font-weight:400}
.u2-row{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.u2-chip{min-height:44px;padding:0 16px;border:2px solid var(--line);display:inline-grid;place-items:center;font-size:16px}
.u2-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.u2-warn{display:flex;gap:12px;background:#f0a30a;color:#000;padding:12px 14px;margin:0 0 14px;font-size:15px;line-height:1.35}
.u2-warn svg{width:26px;height:26px;flex:none}
.u2-big{font-size:56px;font-weight:200;line-height:1;letter-spacing:-1px}
.u2-set{display:flex;align-items:center;gap:12px;min-height:52px;border-bottom:1px solid var(--line);font-size:17px}
.u2-set>span{flex:1}
.u2-set input[type=time]{max-width:160px;min-width:150px}
.u2-it{display:flex;align-items:center;gap:10px;min-height:56px;padding:6px 0;border-bottom:1px solid var(--line);width:100%;text-align:left}
.u2-it .tx{flex:1;min-width:0}
.u2-it .t1{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-it .t2{font-size:13px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-wrap{max-width:860px;margin:0 auto;width:100%}
.u2-q{font-size:28px;font-weight:200;min-height:60px;width:100%;padding:0 14px}
.u2-res{display:block;width:100%;text-align:left;padding:12px 0;border-bottom:1px solid var(--line)}
.u2-res:active{opacity:.55}
.u2-res .h{display:flex;gap:10px;align-items:baseline}
.u2-res .nm{font-size:20px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-res .ct{font-size:13px;background:var(--accent);color:#fff;padding:2px 8px;flex:none}
.u2-res .pp{font-size:13px;color:var(--sub);margin:2px 0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-res .sn{font-size:16px;line-height:1.4;font-weight:300;color:rgba(255,255,255,.78);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.u2-res mark{background:none;color:var(--accent);font-weight:600}
.u2-ck{width:44px;height:44px;flex:none;display:grid;place-items:center}
.u2-ck i{width:24px;height:24px;border:2px solid var(--fg);display:grid;place-items:center;transition:background .15s,transform .15s}
.u2-ck.on i{background:var(--accent);border-color:var(--accent);transform:scale(1.08)}
.u2-ck svg{width:18px;height:18px;color:#fff;opacity:0}.u2-ck.on svg{opacity:1}
.u2-gh{display:flex;justify-content:space-between;gap:8px;padding:14px 0 4px;font-size:14px;color:var(--accent)}
.u2-sum{flex:none;display:flex;align-items:center;gap:12px;padding:10px 16px;background:var(--panel);border-top:2px solid var(--accent)}
.u2-sum .tx{flex:1;min-width:0;font-size:15px}
.u2-sum b{font-size:22px;font-weight:300;display:block}
.u2-pick{display:flex;flex-direction:column;height:100%;background:var(--bg)}
.u2-pick .lst{flex:1;overflow-y:auto;padding:0 16px}
.u2-sort{display:flex;gap:8px;overflow-x:auto;padding:4px 0;scrollbar-width:none}
.u2-anim{animation:u2in .45s cubic-bezier(.2,.8,.2,1) both}
@keyframes u2in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.u2-tile-bar{height:6px;background:rgba(255,255,255,.25);margin-top:8px;overflow:hidden}
.u2-tile-bar i{display:block;height:100%;background:#fff;transform-origin:0 50%;transition:transform .5s}
`));

const U = { fmt: t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); } };
const fm = n => (n || 0).toLocaleString('ro-RO');
const dur = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };
const agoT = t => { const s = (Date.now() - t) / 1000; if (s < 90) return 'acum un minut'; if (s < 3600) return 'acum ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'acum ' + Math.round(s / 3600) + ' ore'; const d = Math.round(s / 86400); return d === 1 ? 'ieri' : 'acum ' + d + ' zile'; };
const dstr = t => { const d = new Date(t); return d.getDate() + ' ' + LUNI[d.getMonth()] + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const baseName = p => p.split('/').pop();
const dirName = p => p.slice(0, p.lastIndexOf('/')) || '/';
const bar = () => { const i = h('i'); const el = h('div', { class: 'u2-bar' }, i); el.set = p => { i.style.transform = `scaleX(${Math.max(0, Math.min(1, p))})`; }; return el; };
const errBox = (msg, retry) => h('div', { class: 'u2-card u2-anim' }, h('div', { style: { fontSize: '22px', fontWeight: 300, marginBottom: '8px' } }, 'nu merge acum'), h('div', { class: 'sub', style: { marginBottom: '12px' } }, msg || 'Serverul nu a răspuns.'), retry ? h('button', { class: 'btn acc', onclick: retry }, 'încearcă din nou') : null);
const mk = (cls, pairs) => h('div', { class: cls }, ...pairs);

// ---------- Selector de fișiere ----------
function pickFiles({ multi = false, filter = null, title = 'alege un fișier', start = '/' } = {}) {
  return new Promise(resolve => {
    let done = false; const sel = new Map();
    const fin = v => { if (done) return; done = true; resolve(v); };
    layer((el, close) => {
      el._onclose = () => fin(null);
      const path = h('div', { class: 'sub', style: { padding: '0 16px 8px', fontSize: '14px' } });
      const lst = h('div', { class: 'lst' });
      const okBtn = h('button', { class: 'btn acc', style: { display: multi ? '' : 'none' }, onclick: () => { fin([...sel.values()]); close(); } }, 'gata');
      let cur = start;
      const load = async p => {
        cur = p; lst.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
        try {
          const r = await api('/ls?path=' + encodeURIComponent(p));
          path.textContent = r.path;
          const items = r.items.filter(i => i.dir || !filter || filter(i));
          lst.replaceChildren(...(p !== '/' ? [h('button', { class: 'u2-it', onclick: () => load(dirName(p)) }, h('div', { class: 'sq alt', style: { width: '44px', height: '44px', display: 'grid', placeItems: 'center' }, html: ic('back') }), h('div', { class: 'tx' }, h('div', { class: 't1' }, 'înapoi')))] : []),
            ...items.map(it => {
              const full = (r.path === '/' ? '' : r.path) + '/' + it.name;
              const on = () => sel.has(full);
              const row = h('button', { class: 'u2-it', onclick: () => {
                if (it.dir) return load(full);
                if (!multi) { fin(full); close(); return; }
                on() ? sel.delete(full) : sel.set(full, full); row.querySelector('.u2-ck')?.classList.toggle('on', on()); okBtn.textContent = sel.size ? `gata (${sel.size})` : 'gata';
              } },
              h('div', { class: 'sq alt', style: { width: '44px', height: '44px', display: 'grid', placeItems: 'center', background: 'var(--panel)', flex: 'none' }, html: ic(it.dir ? 'folder' : kindIcon(kindOf(it.name, it.mime))) }),
              h('div', { class: 'tx' }, h('div', { class: 't1' }, it.name), h('div', { class: 't2' }, it.dir ? 'dosar' : size(it.size))),
              multi && !it.dir ? h('div', { class: 'u2-ck' + (on() ? ' on' : '') }, h('i', { html: ic('u2check', '') })) : null);
              return row;
            }));
          if (!items.length && p === '/') lst.append(h('div', { class: 'sub', style: { padding: '20px 0' } }, 'Nimic aici.'));
          anim.stagger(lst);
        } catch (e) { lst.replaceChildren(errBox(e.message, () => load(cur))); }
      };
      el.append(h('div', { class: 'u2-pick' }, h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'FIȘIERE'), h('div', { class: 'app-title', style: { fontSize: '38px' } }, title)), path, lst,
        h('div', { style: { display: 'flex', gap: '10px', padding: '12px 16px' } }, h('button', { class: 'btn', onclick: close }, 'anulează'), okBtn)));
      load(start);
    });
  });
}

// =====================================================================
// 1. CONVERTOR
// =====================================================================
const RECIPES = {
  video: [
    { id: 'mp3', icon: 'music', t: 'video → mp3', d: 'doar sunetul, calitate bună' },
    { id: 'small', icon: 'video', t: 'micșorează', d: '720p, H.264, mult mai mic' },
    { id: 'small480', icon: 'video', t: 'foarte mic', d: '480p, bun de trimis pe mesaje' },
    { id: 'mute', icon: 'video', t: 'fără sunet', d: 'rămâne imaginea, nu se re-codează' },
    { id: 'trim', icon: 'scissors', t: 'taie un clip', d: 'alegi începutul și sfârșitul', panel: true },
    { id: 'gif', icon: 'film', t: 'GIF scurt', d: 'din intervalul ales, max 30 s', panel: true },
    { id: 'frame', icon: 'image', t: 'cadru ca poză', d: 'din locul unde ești', panel: true },
  ],
  audio: [
    { id: 'mp3', icon: 'music', t: 'în mp3', d: 'compatibil peste tot' },
    { id: 'ogg', icon: 'music', t: 'în ogg', d: 'mic și curat' },
  ],
  image: [
    { id: 'jpg', icon: 'image', t: 'poză JPG', d: 'micșorată, ușor de trimis' },
    { id: 'webp', icon: 'image', t: 'poză WebP', d: 'și mai mică' },
    { id: 'png', icon: 'image', t: 'poză PNG', d: 'fără pierderi, cu transparență' },
    { id: 'rot90', icon: 'refresh', t: 'rotește 90°', d: 'spre dreapta, o copie nouă' },
  ],
};
const CV = { st: null };
window.mzConvert = p => { if (p) CV.pending = p; openApp('convertor', p); };
const FEXT = { video: /\.(mp4|mkv|mov|avi|webm|m4v|3gp|flv|wmv|mpg|mpeg|ts)$/i, audio: /\.(mp3|wav|flac|m4a|ogg|opus|aac|wma|aiff?)$/i, image: /\.(jpe?g|png|webp|gif|bmp|tiff?|heic|avif)$/i };
const kindOfConv = n => FEXT.video.test(n) ? 'video' : FEXT.audio.test(n) ? 'audio' : FEXT.image.test(n) ? 'image' : null;

register({
  id: 'convertor', name: 'Convertor', icon: 'convert', color: '#d24726',
  build(el, st) {
    CV.st = st; st.file = null; st.info = null; st.mode = 'trim'; st.jobsSeen = {}; st.poll = 0; st.range = [0, 0];
    st.head = appHead('FFMPEG', 'convertor');
    st.fileBox = h('div'); st.recBox = h('div'); st.panel = h('div'); st.jobs = h('div');
    st.body = h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, st.fileBox, st.recBox, st.panel, h('h4', { style: { margin: '14px 0 4px' } }, 'lucrări'), st.jobs));
    st.ensure = () => { st.poll = st.poll || setInterval(st.refresh, 800); };
    st.refresh = async () => {
      try {
        const r = await api('/unelte/conv/jobs');
        let active = false;
        for (const j of r.jobs) {
          const prev = st.jobsSeen[j.id];
          if (j.state === 'wait' || j.state === 'run') active = true;
          if (prev && prev !== j.state && j.state === 'done') {
            prefs.u2_conv = (prefs.u2_conv || 0) + 1; savePrefs(); typeof sfx !== 'undefined' && sfx('ok');
            const t = toast('gata: ' + baseName(j.out || j.name), 9000);
            t.append(h('button', { class: 'u2-mini acc', style: { marginLeft: '10px' }, onclick: () => st.openOut(j.out) }, 'deschide'));
          } else if (prev && prev !== j.state && j.state === 'error') toast('conversia a eșuat: ' + (j.err || '').slice(0, 80), 6000);
          st.jobsSeen[j.id] = j.state;
        }
        st.drawJobs(r.jobs);
        if (!active && st.poll) { clearInterval(st.poll); st.poll = 0; }
      } catch { /* reîncercăm */ }
    };
    st.openOut = async p => { try { const n = baseName(p); openFile(p, { name: n, mime: '', size: 0 }); } catch { toast('nu pot deschide'); } };
    st.drawJobs = list => {
      if (!list.length) { st.jobs.replaceChildren(h('div', { class: 'sub', style: { padding: '8px 0' } }, 'Nicio conversie încă. Alege un fișier și o rețetă.')); return; }
      const old = new Map([...st.jobs.children].map(c => [c.dataset.id, c]));
      const nodes = list.map(j => {
        let row = old.get(j.id);
        if (!row) {
          row = h('div', { class: 'u2-job u2-anim', 'data-id': j.id });
          row._n = h('div', { class: 'n' }); row._p = h('div', { class: 'p' }); row._b = bar(); row._a = h('span'); row._s = h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '6px' } });
          row.append(h('div', { class: 'r' }, row._n, row._p, row._a), row._b, row._s);
        }
        row._n.textContent = j.name;
        const act = j.state === 'wait' || j.state === 'run';
        row._p.textContent = j.state === 'wait' ? 'în coadă' : j.state === 'run' ? Math.round(j.pct * 100) + '%' + (j.speed ? ' · ' + j.speed.toFixed(1) + '×' : '') : j.state === 'done' ? 'gata' : j.state === 'cancel' ? 'anulat' : 'eșuat';
        const eta = j.state === 'run' && j.t0 && j.pct > 0.03 ? Math.round((Date.now() - j.t0) * (1 - j.pct) / j.pct / 1000) : 0;
        row._s.textContent = j.state === 'done' && j.inSize && j.outSize ? size(j.inSize) + ' → ' + size(j.outSize) + (j.outSize < j.inSize ? ' · cu ' + Math.round((1 - j.outSize / j.inSize) * 100) + '% mai mic' : j.outSize > j.inSize ? ' · cu ' + Math.round((j.outSize / j.inSize - 1) * 100) + '% mai mare' : '') + (j.t1 && j.t0 ? ' · ' + dur(j.t1 - j.t0) : '') : eta ? 'mai durează cam ' + dur(eta * 1000) : '';
        row._b.set(j.state === 'done' ? 1 : j.pct); row._b.style.display = act || j.state === 'done' ? '' : 'none';
        row._b.classList.toggle('ind', j.state === 'run' && j.pct === 0);
        const key = j.state; if (row._k !== key) {
          row._k = key; row._a.replaceChildren();
          if (act) row._a.append(h('button', { class: 'u2-mini', 'aria-label': 'anulează', html: ic('x', ''), onclick: () => api('/unelte/conv/cancel', { json: { id: j.id } }).then(st.refresh) }));
          else if (j.state === 'done') row._a.append(h('button', { class: 'u2-mini acc', onclick: () => st.openOut(j.out) }, 'deschide'));
          else if (j.state === 'error') row._p.title = j.err;
        }
        if (j.state === 'error' && !row._e) { row._e = h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '6px' } }, j.err || ''); row.append(row._e); }
        return row;
      });
      st.jobs.replaceChildren(...nodes);
    };
    st.start = async (recipe, paths, opts = {}) => {
      try {
        await api('/unelte/conv/start', { json: { recipe, paths, opts } });
        toast('pornit, vezi progresul mai jos'); st.ensure(); st.refresh();
        st.body.scrollTo({ top: st.body.scrollHeight, behavior: 'smooth' });
      } catch (e) { toast(e.message, 4000); }
    };
    st.choose = async () => { const p = await pickFiles({ title: 'alege un fișier', filter: i => !!kindOfConv(i.name) }); if (p) st.setFile(p); };
    st.batch = async () => {
      const ps = await pickFiles({ multi: true, title: 'alege pozele', filter: i => FEXT.image.test(i.name) });
      if (!ps || !ps.length) return;
      const o = { max: 1600 };
      dialog((box, close) => {
        const chips = [1024, 1600, 2560].map(m => h('button', { class: 'u2-chip' + (m === 1600 ? ' on' : ''), onclick: () => { o.max = m; chips.forEach(c => c.classList.remove('on')); chips[[1024, 1600, 2560].indexOf(m)].classList.add('on'); } }, m + ' px'));
        box.append(h('h3', {}, ps.length + ' poze micșorate'), h('div', { class: 'sub', style: { marginBottom: '8px' } }, 'Latura lungă maximă. Rezultatele merg într-un dosar „Micșorate” lângă originale.'), h('div', { class: 'u2-row' }, ...chips),
          h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => { close(); st.start('jpg', ps, o); } }, 'JPG'), h('button', { class: 'btn acc', onclick: () => { close(); st.start('webp', ps, o); } }, 'WebP')));
      });
    };
    st.setFile = async p => {
      st.file = p; st.info = null; st.drawFile(); st.drawRecipes(); st.panel.replaceChildren();
      try {
        const r = await api('/unelte/conv/probe?path=' + encodeURIComponent(p));
        st.info = Object.assign({ size: r.size }, r.info || {}); st.range = [0, st.info.dur || 0];
        st.drawFile(); st.drawRecipes();
        if (kindOfConv(p) === 'video' && st.info.dur) { st.mode = 'trim'; st.drawPanel(); }
      } catch (e) { st.fileBox.append(errBox(e.message, () => st.setFile(p))); }
    };
    st.drawFile = () => {
      if (!st.file) {
        st.fileBox.replaceChildren(emptyState({ icon: 'convert', title: 'alege un fișier', text: 'Un video, o melodie sau o poză din Fișiere. Primești rețete cu un singur buton.', action: { label: 'alege din Fișiere', run: st.choose }, color: '#d24726' }),
          h('div', { style: { textAlign: 'center', marginTop: '6px' } }, h('button', { class: 'btn', onclick: st.batch }, 'mai multe poze în lot')));
        return;
      }
      const k = kindOfConv(st.file), i = st.info;
      const sub = i ? [size(i.size), i.dur ? U.fmt(i.dur).replace(/\.\d$/, '') : '', i.w ? i.w + '×' + i.h : ''].filter(Boolean).join(' · ') : 'citesc fișierul…';
      st.fileBox.replaceChildren(h('div', { class: 'u2-card u2-hero u2-anim' }, h('div', { class: 'u2-ico', html: ic(k === 'video' ? 'video' : k === 'audio' ? 'music' : 'image', '') }),
        h('div', { class: 'tx' }, h('div', { class: 't1' }, baseName(st.file)), h('div', { class: 't2' }, sub)),
        h('button', { class: 'u2-mini', onclick: st.choose }, 'schimbă')));
    };
    st.drawRecipes = () => {
      if (!st.file) { st.recBox.replaceChildren(); return; }
      const k = kindOfConv(st.file), list = RECIPES[k] || [];
      if (!list.length) { st.recBox.replaceChildren(h('div', { class: 'sub' }, 'Tipul ăsta de fișier nu se poate converti aici.')); return; }
      const g = h('div', { class: 'u2-grid' }, ...list.map(r => {
        const b = h('button', { class: 'u2-rc' + (r.panel && st.mode === r.id ? ' on' : ''), onclick: () => {
          if (r.panel) { st.mode = r.id; st.drawRecipes(); st.drawPanel(); st.panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
          else st.start(r.id, [st.file], { max: st.max || 1600 });
        } }, h('div', { html: ic(r.icon, '') }), h('div', {}, h('b', {}, r.t), h('span', {}, r.d)));
        return b;
      }));
      const extra = [];
      if (k === 'image') extra.push(h('div', { class: 'u2-row' }, ...[1024, 1600, 2560].map(m => h('button', { class: 'u2-chip' + ((st.max || 1600) === m ? ' on' : ''), onclick: () => { st.max = m; st.drawRecipes(); } }, m + ' px'))), h('div', { class: 'sub', style: { fontSize: '13px' } }, 'latura lungă maximă'));
      extra.push(h('div', { style: { margin: '4px 0 0' } }, h('button', { class: 'btn', onclick: st.batch }, 'mai multe poze în lot')));
      st.recBox.replaceChildren(g, ...extra); anim.stagger(g);
    };
    st.drawPanel = () => {
      const i = st.info; if (!i || !i.dur || kindOfConv(st.file) !== 'video') { st.panel.replaceChildren(); return; }
      const D = i.dur, vid = h('video', { class: 'u2-vid', src: fileUrl(st.file), controls: true, preload: 'metadata', playsinline: true });
      const f = h('div', { class: 'f' }), ph = h('div', { class: 'ph' });
      const hs = h('div', { class: 'u2-hd', 'aria-label': 'început' }), he = h('div', { class: 'u2-hd e', 'aria-label': 'sfârșit' });
      const trk = h('div', { class: 'u2-trk' }, h('div', { class: 'b' }), f, ph, hs, he);
      const lbS = h('b'), lbE = h('b'), lbL = h('b'), lbP = h('span');
      let [a, b] = st.range; if (!(b > a)) { a = 0; b = D; }
      if (st.mode === 'gif') b = Math.min(D, a + 6);
      const upd = () => {
        const pa = a / D * 100, pb = b / D * 100;
        hs.style.left = pa + '%'; he.style.left = pb + '%'; f.style.left = pa + '%'; f.style.width = (pb - pa) + '%';
        ph.style.left = (vid.currentTime / D * 100) + '%';
        lbS.textContent = U.fmt(a); lbE.textContent = U.fmt(b); lbL.textContent = U.fmt(b - a); lbP.textContent = U.fmt(vid.currentTime);
        st.range = [a, b];
      };
      const drag = (hd, which) => {
        hd.addEventListener('pointerdown', e => { hd.setPointerCapture(e.pointerId); e.preventDefault(); hd._d = true; });
        hd.addEventListener('pointermove', e => {
          if (!hd._d) return; const r = trk.getBoundingClientRect(); const t = Math.max(0, Math.min(D, (e.clientX - r.left) / r.width * D));
          if (which === 's') a = Math.min(t, b - 0.2); else b = Math.max(t, a + 0.2);
          vid.currentTime = which === 's' ? a : Math.max(0, b - 0.05); upd();
        });
        hd.addEventListener('pointerup', () => { hd._d = false; });
      };
      drag(hs, 's'); drag(he, 'e');
      trk.addEventListener('pointerdown', e => { if (e.target !== trk && !e.target.classList.contains('b')) return; const r = trk.getBoundingClientRect(); vid.currentTime = Math.max(0, Math.min(D, (e.clientX - r.left) / r.width * D)); upd(); });
      vid.addEventListener('timeupdate', () => { ph.style.left = (vid.currentTime / D * 100) + '%'; lbP.textContent = U.fmt(vid.currentTime); });
      const go = {
        trim: () => st.start('trim', [st.file], { start: a, end: b }),
        gif: () => st.start('gif', [st.file], { start: a, len: Math.min(30, b - a) }),
        frame: () => st.start('frame', [st.file], { start: vid.currentTime }),
      };
      const lab = { trim: 'taie clipul', gif: 'fă GIF din interval', frame: 'salvează cadrul de aici' };
      st.panel.replaceChildren(h('div', { class: 'u2-card u2-anim' }, vid, trk,
        h('div', { class: 'u2-tm' }, h('span', {}, 'început ', lbS), h('span', {}, 'durată ', lbL), h('span', {}, 'sfârșit ', lbE)),
        h('div', { class: 'u2-row' },
          h('button', { class: 'u2-chip', onclick: () => { a = Math.min(vid.currentTime, b - 0.2); upd(); } }, 'începe de aici'),
          h('button', { class: 'u2-chip', onclick: () => { b = Math.max(vid.currentTime, a + 0.2); upd(); } }, 'termină aici'),
          h('span', { class: 'sub', style: { alignSelf: 'center' } }, 'acum: ', lbP)),
        h('button', { class: 'btn acc', style: { width: '100%', marginTop: '6px' }, onclick: go[st.mode] }, lab[st.mode])));
      upd();
    };
    el.append(st.head.el, st.body, appbar([
      { icon: 'folder', label: 'alege fișier', run: st.choose },
      { icon: 'image', label: 'poze în lot', run: st.batch },
      { icon: 'refresh', label: 'reîmprospătează', run: st.refresh },
    ]));
    st.drawFile(); st.drawRecipes(); st.drawJobs([]);
  },
  show(el, st, arg) {
    const p = typeof arg === 'string' ? arg : arg && arg.path; const pend = p || CV.pending; CV.pending = null;
    if (pend && pend !== st.file) st.setFile(pend);
    st.refresh().then(() => { if (!st.poll) { /* niciun job activ */ } });
    st.ensure(); setTimeout(() => { if (st.poll && !document.hidden) { /* se oprește singur când nu e nimic activ */ } }, 0);
  },
  hide(el, st) { if (st.poll) { clearInterval(st.poll); st.poll = 0; } el.querySelectorAll('video').forEach(v => v.pause()); },
  kill(st) { if (st.poll) clearInterval(st.poll); },
  async live(L) {
    try {
      const r = await api('/unelte/conv/jobs'); const run = r.jobs.find(j => j.state === 'run' || j.state === 'wait'); const n = prefs.u2_conv || 0;
      L.tile.querySelector('.badge').textContent = run ? Math.round(run.pct * 100) + '%' : (n || '');
      if (L.size === 's') { L.hasBack = false; return; }
      const last = r.jobs.find(j => j.state === 'done' && j.out);
      const openBtn = last && !run ? h('button', { class: 'w-btn u2-wb', 'aria-label': 'deschide ultimul rezultat', html: ic('play', ''), onclick: e => { e.stopPropagation(); openFile(last.out, { name: baseName(last.out), mime: '', size: 0 }); } }) : null;
      const pickBtn = h('button', { class: 'w-btn u2-wb', 'aria-label': 'alege un fișier', html: ic(run ? 'x' : 'folder', ''), onclick: async e => {
        e.stopPropagation();
        if (run) { await api('/unelte/conv/cancel', { json: { id: run.id } }).catch(() => { }); toast('anulat'); return; }
        const p = await pickFiles({ title: 'alege un fișier', filter: i => !!kindOfConv(i.name) }); if (p) window.mzConvert(p);
      } });
      let info;
      if (run) info = h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, 'convertesc…'), h('div', { class: 'mid clip', style: { marginTop: '4px', WebkitLineClamp: 2 } }, run.name), h('div', { class: 'u2-tile-bar' }, h('i', { style: { transform: `scaleX(${run.pct})` } })));
      else info = h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, last ? 'ultima conversie' : 'ffmpeg pe server'), last ? h('div', { class: 'mid clip', style: { marginTop: '4px', WebkitLineClamp: 2, fontSize: '17px' } }, baseName(last.out)) : h('div', { class: 'mid', style: { marginTop: '4px' } }, 'video · audio · poze'),
        last && last.inSize && last.outSize ? h('div', { class: 'small', style: { marginTop: '4px' } }, size(last.inSize) + ' → ' + size(last.outSize)) : h('div', { class: 'small', style: { marginTop: '4px' } }, n ? n + (n === 1 ? ' conversie făcută' : ' conversii făcute') : 'alege un fișier'));
      L.front.replaceChildren(h('div', { class: 'u2-wcol' }, h('div', { class: 'u2-wrow' }, info, h('div', { style: { display: 'flex', gap: '8px', flex: 'none' } }, openBtn, pickBtn))));
      L.hasBack = false;
    } catch { /* offline */ }
  },
});

// =====================================================================
// 2. COPII DE SIGURANȚĂ
// =====================================================================
document.head.append(h('style', {}, `
.tile .u2-wb{width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s;touch-action:manipulation}
.tile .u2-wb:active{transform:scale(.9)}
.tile .u2-wb svg{width:22px;height:22px}
.tile .u2-wcol{width:100%;height:100%;box-sizing:border-box;padding:12px 12px 30px;text-align:left;display:flex;min-width:0}
.tile .u2-wrow{flex:1;display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
.tile .u2-win{width:100%;min-height:40px;background:rgba(0,0,0,.28);color:#fff;border:0;padding:0 10px;font-size:16px;outline:0}
.tile .u2-win::placeholder{color:rgba(255,255,255,.7)}
.u2-step{display:flex;align-items:center;gap:2px}
.u2-step button{width:44px;height:44px;border:2px solid var(--line);font-size:22px;display:grid;place-items:center}
.u2-step button:active{background:var(--accent);border-color:var(--accent)}
.u2-step span{min-width:50px;text-align:center;font-size:19px}
.u2-rs{display:flex;justify-content:space-between;gap:10px;padding:6px 0;font-size:15px;border-bottom:1px solid var(--line)}
.u2-rs span:first-child{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-rs span:last-child{color:var(--sub);flex:none}
.u2-tag{display:inline-block;font-size:12px;padding:1px 7px;margin-left:6px;vertical-align:middle;background:rgba(255,255,255,.14)}
.u2-tag.ok{background:#2a7a2a;color:#fff}.u2-tag.bad{background:#c0392b;color:#fff}
.u2-ch{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 6px 0 12px;background:var(--panel);border:1px solid var(--line);font-size:15px}
.u2-ch button{width:36px;height:36px;display:grid;place-items:center;color:var(--sub);font-size:18px}
.u2-sub{overflow-wrap:anywhere;font-size:13px;color:var(--sub);margin:4px 0 10px;line-height:1.35}
.u2-sech{font-size:22px;font-weight:300;margin:20px 0 4px}
.u2-dr{display:flex;align-items:center;min-height:56px;border-bottom:1px solid var(--line)}
.u2-dr .mn{flex:1;min-width:0;display:flex;align-items:center;gap:10px;text-align:left;min-height:56px}
.u2-dr .tx{flex:1;min-width:0}
.u2-dr .t1{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.u2-dr .t2{font-size:13px;color:var(--sub)}
.u2-dr.dim{opacity:.55}
.u2-nt{background:var(--accent);color:#fff;padding:14px 16px;margin:0 0 14px;line-height:1.4;font-size:16px}
.u2-nt .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.u2-nt .btn{background:rgba(255,255,255,.22);color:#fff}
`));

const BK_T = [
  ['video', 'filme și video', 'mp4 mkv avi mov webm ts'],
  ['audio', 'muzică și audio', 'mp3 flac wav m4a ogg'],
  ['image', 'imagini', 'jpg png gif heic webp'],
  ['archive', 'arhive', 'zip 7z rar tar gz iso img'],
  ['doc', 'documente', 'pdf docx txt epub xlsx'],
  ['code', 'cod', 'js py html json css'],
];
const BK_TL = Object.fromEntries(BK_T.map(t => [t[0], t[1]]));
const DZ = [[1, 'L'], [2, 'Ma'], [3, 'Mi'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const reasonTx = k => k === 'size' ? 'fișiere peste limita de mărime' : k === 'out' ? 'în afara dosarelor alese' : k.startsWith('type:') ? 'tip: ' + (BK_TL[k.slice(5)] || k.slice(5)) : k.startsWith('dir:') ? 'dosarul ' + k.slice(4) : k.startsWith('ext:') ? 'extensia .' + k.slice(4) : k;
const bkSummary = s => {
  const o = BK_T.filter(t => s.exclTypes && s.exclTypes[t[0]]).map(t => 'fără ' + t[1]);
  if (s.mode === 'include') o.push('doar ' + (s.inclDirs || []).length + ' dosare'); else if ((s.exclDirs || []).length) o.push((s.exclDirs || []).length === 1 ? 'fără ' + s.exclDirs[0] : 'fără ' + s.exclDirs.length + ' dosare');
  if ((s.custom || []).length) o.push('fără .' + s.custom.slice(0, 3).join(' .'));
  if (s.maxOn) o.push('sub ' + s.maxMB + ' MB');
  return o.join(' · ') || 'tot ce ai';
};
const metaSummary = m => {
  if (!m) return 'copie veche · cuprinde tot';
  const o = BK_T.filter(t => m.exclTypes && m.exclTypes[t[0]]).map(t => 'fără ' + t[1]);
  if (m.mode === 'include') o.push('doar ' + (m.inclDirs || []).length + ' dosare'); else if ((m.exclDirs || []).length) o.push('fără ' + m.exclDirs.join(', '));
  if (m.maxMB) o.push('sub ' + m.maxMB + ' MB');
  return o.join(' · ') || 'tot ce ai';
};
const dotsEl = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
const dlLink = n => { const a = h('a', { href: '/api/unelte/bk/download?name=' + encodeURIComponent(n), download: n }); document.body.append(a); a.click(); a.remove(); };
const runBackupNow = async () => { try { await api('/unelte/bk/run', { json: {} }); typeof sfx !== 'undefined' && sfx('tap'); return true; } catch (e) { toast(e.message); return false; } };

register({
  id: 'copii', name: 'Copii de siguranță', icon: 'shield', color: '#008a00',
  build(el, st) {
    st.top = h('div'); st.listBox = h('div'); st.poll = 0; st.d = null; st.pv = null; st.verifying = {}; st.dirCache = {}; st.dirPath = '/';
    st.prevBox = h('div'); st.typeBox = h('div'); st.custBox = h('div'); st.dirBox = h('div'); st.maxBox = h('div'); st.schBox = h('div');
    const page = (...c) => h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, ...c));
    st.load = async () => {
      try { st.d = await api('/unelte/bk/status'); st.draw(); const act = st.d.run && st.d.run.state === 'run'; if (act && !st.poll) st.poll = setInterval(st.load, 1000); if (!act && st.poll) { clearInterval(st.poll); st.poll = 0; } }
      catch (e) { st.top.replaceChildren(errBox(e.message, st.load)); }
    };
    st.runNow = async () => { if (await runBackupNow()) st.load(); };
    st.save = async o => {
      try { const s = await api('/unelte/bk/settings', { json: o }); if (st.d) st.d.settings = s; st.drawSet(); st.prevSoon(); if (st.d) st.drawSch(); } catch (e) { toast(e.message); }
    };
    // ---------- pagina 1: copiile
    st.draw = () => {
      const d = st.d, r = d.run, active = r && r.state === 'run';
      const k = h('div', { class: 'u2-card u2-anim' });
      if (active) {
        const b = bar(); b.set(r.pct); if (r.phase === 'numărare') b.classList.add('ind');
        k.append(h('div', { class: 'sub' }, r.phase === 'numărare' ? 'aleg fișierele… ' + fm(r.files) + ' în copie' + (r.skipped ? ', ' + fm(r.skipped) + ' sărite' : '') : r.phase === 'verific' ? 'verific arhiva…' : 'arhivez ' + size(r.bytes) + ' din ~' + size(r.total)), h('div', { class: 'u2-big', style: { margin: '6px 0 12px' } }, Math.round(r.pct * 100) + '%'), b,
          r.skipped && r.phase !== 'numărare' ? h('div', { class: 'sub', style: { marginTop: '8px', fontSize: '13px' } }, 'sărite după regulile tale: ' + fm(r.skipped) + ' fișiere (' + size(r.skippedBytes) + ')') : null,
          h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn', onclick: () => api('/unelte/bk/cancel', { json: {} }).then(st.load) }, 'anulează')));
      } else {
        const last = d.last;
        k.append(h('div', { class: 'sub' }, last ? 'ultima copie · ' + agoT(last.t) : 'încă nicio copie'), h('div', { class: 'u2-big' }, last ? size(last.size) : '—'),
          last ? h('div', { class: 'sub', style: { margin: '6px 0 0' } }, dstr(last.t) + ' · ' + dur(last.dur) + (last.files ? ' · ' + fm(last.files) + ' fișiere' : '') + (last.skipped ? ' · ' + fm(last.skipped) + ' sărite' : '')) : h('div', { class: 'sub', style: { marginTop: '6px' } }, 'Fă prima copie acum, ca să ai de unde recupera.'),
          h('div', { class: 'sub', style: { margin: '4px 0 0', fontSize: '13px' } }, 'regulile de acum: ' + bkSummary(d.settings)));
        if (r && r.state === 'done') k.append(h('div', { class: 'acc', style: { marginTop: '8px' } }, 'copie nouă făcută'));
        if (r && r.state === 'error') k.append(h('div', { style: { marginTop: '8px', color: '#ff6b6b' } }, 'a eșuat: ' + r.err));
        else if (d.lastFail) k.append(h('div', { style: { marginTop: '10px', color: '#ff6b6b' } }, 'ultima încercare a eșuat: ' + d.lastFail.err));
        k.append(h('div', { style: { marginTop: '14px', display: 'flex', gap: '8px', flexWrap: 'wrap' } }, h('button', { class: 'btn acc', onclick: st.runNow }, 'fă o copie acum'), h('button', { class: 'btn', onclick: () => st.pv0.go(1) }, 'ce intră în copie')));
      }
      const kids = [];
      if (d.settings.notice) kids.push(h('div', { class: 'u2-nt u2-anim' }, h('b', { style: { fontWeight: 600 } }, 'S-a schimbat ceva. '), 'Filmele și video-urile (și dosarul /Torente) nu mai intră în copii, ca să nu se umple discul. Poți schimba asta oricând din „ce intră”.',
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { st.save({ noticeSeen: true }); st.load(); } }, 'am înțeles'), h('button', { class: 'btn', onclick: () => { st.save({ noticeSeen: true }); st.pv0.go(1); } }, 'schimbă regulile'))));
      kids.push(k);
      kids.push(h('div', { class: 'u2-warn' }, h('div', { html: ic('warn', '') }), h('div', {}, 'Copiile stau pe același disc cu fișierele tale. Te apără de ștergeri sau modificări din greșeală, nu de defectarea discului. Descarcă din când în când una pe alt dispozitiv.')));
      const used = d.used, tot = d.total, free = d.free;
      const sb = bar(); sb.set(tot ? Math.max(0.01, used / tot) : 0);
      kids.push(h('div', { class: 'u2-card' }, h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '16px' } }, h('span', {}, 'ocupat de copii: ', h('b', { class: 'acc', style: { fontWeight: 400 } }, size(used))), h('span', { class: 'sub' }, free != null ? 'liber pe disc: ' + size(free) : '')), sb));
      st.top.replaceChildren(...kids);
      if (!d.list.length) st.listBox.replaceChildren(emptyState({ icon: 'save', title: 'nicio copie încă', text: 'După prima copie apar aici, cu răsfoire, restaurare și descărcare.', color: '#008a00' }));
      else {
        st.listBox.replaceChildren(...d.list.map(b => {
          const v = b.verified, vi = st.verifying[b.name];
          return h('div', { class: 'u2-it', style: { flexWrap: 'wrap' } },
            h('div', { class: 'tx', onclick: () => st.copySheet(b) }, h('div', { class: 't1' }, dstr(b.t), vi ? h('span', { class: 'u2-tag' }, 'verific…') : v ? h('span', { class: 'u2-tag ' + (v.ok ? 'ok' : 'bad') }, v.ok ? 'verificată' : 'defectă') : null),
              h('div', { class: 't2' }, size(b.size) + (b.meta ? ' · ' + fm(b.meta.files) + ' fișiere' : '') + ' · ' + agoT(b.t)), h('div', { class: 't2' }, metaSummary(b.meta))),
            h('button', { class: 'u2-mini acc', onclick: () => st.browse(b) }, 'răsfoiește'),
            h('button', { class: 'u2-mini', 'aria-label': 'mai multe', onclick: () => st.copySheet(b) }, '⋯'));
        }));
        if (!st.listed) { anim.stagger(st.listBox); st.listed = true; }
      }
    };
    st.copySheet = b => sheet('Copia din ' + dstr(b.t), [
      { label: 'răsfoiește și restaurează', run: () => st.browse(b) },
      { label: 'verifică integritatea', run: () => st.verify(b) },
      { label: 'descarcă (' + size(b.size) + ')', run: () => dlLink(b.name) },
      { label: 'șterge copia', danger: true, run: async () => { if (await confirmBox('Ștergi copia?', dstr(b.t) + ' (' + size(b.size) + ') se șterge definitiv.', 'șterge')) { await api('/unelte/bk/delete', { json: { name: b.name } }); st.load(); } } },
    ]);
    st.verify = async b => {
      if (st.verifying[b.name]) return;
      st.verifying[b.name] = true; st.draw(); toast('verific copia, poate dura câteva minute…');
      try {
        await api('/unelte/bk/verify', { json: { name: b.name } });
        for (let i = 0; i < 900; i++) {
          await new Promise(r => setTimeout(r, 1200));
          const s = await api('/unelte/bk/verify/status?name=' + encodeURIComponent(b.name));
          if (s.state === 'done') { toast('copia e întreagă: ' + fm(s.n) + ' elemente citite fără erori', 7000); typeof sfx !== 'undefined' && sfx('ok'); break; }
          if (s.state === 'error') { toast('copia are probleme: ' + s.err, 9000); break; }
        }
      } catch (e) { toast(e.message, 5000); }
      delete st.verifying[b.name]; st.load();
    };
    // ---------- pagina 2: ce intră în copie
    st.prevSoon = () => { clearTimeout(st.pt); st.pt = setTimeout(st.prev, 350); };
    st.prev = async () => {
      const my = st.pTok = (st.pTok || 0) + 1;
      try {
        const r = await api('/unelte/bk/preview', { json: {} }); if (my !== st.pTok) return;
        st.pv = r; st.drawPrev(); st.drawSet(true);
        if (r.scanning) { clearTimeout(st.pt); st.pt = setTimeout(st.prev, 1500); }
      } catch (e) { st.prevBox.replaceChildren(errBox(e.message, st.prev)); }
    };
    st.drawPrev = () => {
      const p = st.pv;
      if (!p || p.scanning) { st.prevBox.replaceChildren(h('div', { class: 'u2-card' }, h('div', { class: 'sub' }, 'previzualizare'), h('div', { style: { fontSize: '20px', fontWeight: 300, margin: '6px 0' } }, 'număr fișierele de pe disc' + (p && p.files ? ' · ' + fm(p.files) : '') + '…'), dotsEl())); return; }
      const rs = p.reasons.slice(0, 6);
      st.prevBox.replaceChildren(h('div', { class: 'u2-card' },
        h('div', { class: 'sub' }, 'ar intra în copie (estimare)'),
        h('div', { class: 'u2-big', style: { margin: '4px 0' } }, size(p.bytes)),
        h('div', { class: 'sub' }, fm(p.files) + ' fișiere · arhiva ar avea cam ' + size(p.est)),
        p.exFiles ? h('div', { style: { margin: '14px 0 4px', fontSize: '17px' } }, 'rămân pe dinafară: ', h('b', { class: 'acc', style: { fontWeight: 400 } }, size(p.exBytes)), h('span', { class: 'sub' }, ' · ' + fm(p.exFiles) + ' fișiere')) : h('div', { class: 'sub', style: { marginTop: '10px' } }, 'nu exclud nimic'),
        ...rs.map(x => h('div', { class: 'u2-rs' }, h('span', {}, reasonTx(x.k)), h('span', {}, size(x.s) + ' · ' + fm(x.n)))),
        p.exTop.length ? h('div', { class: 'u2-sub', style: { marginTop: '12px' } }, 'cele mai mari excluse: ' + p.exTop.slice(0, 3).map(x => baseName(x.p) + ' (' + size(x.s) + ')').join(', ')) : null,
        p.inTop.length ? h('div', { class: 'u2-sub' }, 'cele mai mari incluse: ' + p.inTop.slice(0, 3).map(x => baseName(x.p) + ' (' + size(x.s) + ')').join(', ')) : null));
    };
    st.drawSet = soft => {
      const d = st.d; if (!d) return; const s = d.settings, p = st.pv && !st.pv.scanning ? st.pv : null;
      st.typeBox.replaceChildren(...BK_T.map(t => {
        const ex = !!(s.exclTypes && s.exclTypes[t[0]]); const ty = p && p.types[t[0]];
        return h('div', { class: 'u2-set', style: { minHeight: '60px' } }, h('div', { style: { flex: 1, minWidth: 0 } }, h('div', {}, 'sari peste ' + t[1]), h('div', { class: 'u2-sub', style: { margin: '2px 0 0' } }, (ty ? size(ty.s) + ' · ' + fm(ty.n) + ' fișiere' : t[2]) + (ex ? ' · nu intră' : ''))),
          h('button', { class: 'toggle' + (ex ? ' on' : ''), 'aria-label': t[1], onclick: () => { const x = Object.assign({}, s.exclTypes); if (ex) delete x[t[0]]; else x[t[0]] = true; st.save({ exclTypes: x }); } }, h('i')));
      }));
      st.custBox.replaceChildren(...(s.custom || []).map(e => { const c = p && p.custom[e]; return h('span', { class: 'u2-ch' }, '.' + e + (c ? ' · ' + size(c.s) : ''), h('button', { 'aria-label': 'scoate', onclick: () => st.save({ custom: s.custom.filter(x => x !== e) }) }, '×')); }));
      if (soft) return;
      st.drawMax(); st.drawDirs();
    };
    st.drawMax = () => {
      const s = st.d.settings;
      st.maxBox.replaceChildren(h('div', { class: 'u2-set' }, h('span', {}, 'sari peste fișierele mai mari de ' + s.maxMB + ' MB'), h('button', { class: 'toggle' + (s.maxOn ? ' on' : ''), onclick: () => st.save({ maxOn: !s.maxOn }) }, h('i'))),
        s.maxOn ? h('div', { class: 'u2-row' }, ...[50, 100, 250, 500, 1000, 2048].map(m => h('button', { class: 'u2-chip' + (s.maxMB === m ? ' on' : ''), onclick: () => st.save({ maxMB: m }) }, m >= 1000 ? (m / 1024).toFixed(m === 1000 ? 1 : 0).replace('.0', '') + ' GB' : m + ' MB')),
          h('input', { class: 'field', type: 'number', min: '1', value: s.maxMB, style: { width: '110px' }, 'aria-label': 'MB', onchange: e => +e.target.value >= 1 && st.save({ maxMB: +e.target.value }) })) : null);
    };
    st.loadDirs = async p => {
      st.dirPath = p;
      if (st.dirCache[p]) { st.drawDirs(); return; }
      st.dirBox.querySelector('.u2-dl') && st.dirBox.querySelector('.u2-dl').replaceChildren(dotsEl());
      try {
        const r = await api('/unelte/bk/dirs?path=' + encodeURIComponent(p));
        if (r.scanning) { clearTimeout(st.dt); st.dt = setTimeout(() => st.dirPath === p && st.loadDirs(p), 1500); return; }
        st.dirCache[p] = r.dirs; if (st.dirPath === p) st.drawDirs();
      } catch (e) { st.dirBox.replaceChildren(errBox(e.message, () => st.loadDirs(p))); }
    };
    st.drawDirs = () => {
      const s = st.d.settings, inc = s.mode === 'include', key = inc ? 'inclDirs' : 'exclDirs', sel = s[key] || [];
      const toggleDir = p => st.save({ [key]: sel.includes(p) ? sel.filter(x => x !== p) : [...sel, p] });
      const cur = st.dirPath, dirs = st.dirCache[cur];
      const lst = h('div', { class: 'u2-dl' });
      if (!dirs) lst.append(dotsEl());
      else if (!dirs.length) lst.append(h('div', { class: 'sub', style: { padding: '12px 0' } }, 'Niciun subdosar aici.'));
      else for (const dd of dirs) {
        const on = sel.includes(dd.path), inh = !on && sel.some(x => dd.path.startsWith(x + '/'));
        lst.append(h('div', { class: 'u2-dr' + (inh ? ' dim' : '') },
          h('button', { class: 'u2-ck' + (on || inh ? ' on' : ''), 'aria-label': (inc ? 'include ' : 'sari peste ') + dd.name, onclick: () => !inh && toggleDir(dd.path) }, h('i', { html: ic('u2check', '') })),
          h('button', { class: 'mn', onclick: () => dd.sub ? st.loadDirs(dd.path) : toggleDir(dd.path) }, h('div', { class: 'sq alt', style: { width: '40px', height: '40px', display: 'grid', placeItems: 'center', background: 'var(--panel)', flex: 'none' }, html: ic('folder') }),
            h('div', { class: 'tx' }, h('div', { class: 't1' }, dd.name), h('div', { class: 't2' }, size(dd.s) + ' · ' + fm(dd.n) + ' fișiere' + (inh ? ' · prin dosarul de sus' : ''))),
            dd.sub ? h('span', { class: 'sub', html: ic('next', '') }) : null)));
      }
      st.dirBox.replaceChildren(
        h('div', { class: 'u2-row' }, h('button', { class: 'u2-chip' + (!inc ? ' on' : ''), onclick: () => s.mode !== 'exclude' && st.save({ mode: 'exclude' }) }, 'tot, mai puțin…'), h('button', { class: 'u2-chip' + (inc ? ' on' : ''), onclick: () => s.mode !== 'include' && st.save({ mode: 'include' }) }, 'doar aceste dosare')),
        h('div', { class: 'u2-sub' }, inc ? 'Intră în copie doar dosarele bifate (și tot ce e în ele). Dacă nu bifezi niciunul, copia ar fi goală.' : 'Dosarele bifate NU intră în copie, cu tot ce conțin.'),
        sel.length ? h('div', { class: 'u2-row' }, ...sel.map(x => h('span', { class: 'u2-ch' }, x, h('button', { 'aria-label': 'scoate', onclick: () => toggleDir(x) }, '×')))) : null,
        h('div', { class: 'u2-row', style: { alignItems: 'center' } }, cur !== '/' ? h('button', { class: 'u2-chip', onclick: () => st.loadDirs(dirName(cur)) }, '← sus') : null, h('span', { class: 'sub' }, cur)),
        lst);
    };
    st.addExt = inp => { const v = inp.value.toLowerCase().replace(/[^a-z0-9. ,*]/g, '').split(/[ ,]+/).map(x => x.replace(/^\*?\./, '')).filter(Boolean); if (!v.length) return; inp.value = ''; st.save({ custom: [...new Set([...(st.d.settings.custom || []), ...v])] }); };
    // ---------- pagina 3: program
    st.drawSch = () => {
      const s = st.d.settings;
      const step = (key, min, max, lab) => h('div', { class: 'u2-set' }, h('span', {}, lab), h('div', { class: 'u2-step' }, h('button', { 'aria-label': 'mai puțin', onclick: () => s[key] > min && st.save({ [key]: s[key] - 1 }) }, '−'), h('span', {}, String(s[key])), h('button', { 'aria-label': 'mai mult', onclick: () => s[key] < max && st.save({ [key]: s[key] + 1 }) }, '+')));
      st.schBox.replaceChildren(
        h('div', { class: 'u2-set' }, h('span', {}, 'copie automată'), h('button', { class: 'toggle' + (s.on ? ' on' : ''), onclick: () => st.save({ on: !s.on }) }, h('i'))),
        h('div', { class: 'u2-set' }, h('span', {}, 'ora copiei'), h('input', { class: 'field', type: 'time', value: s.at, onchange: e => e.target.value && st.save({ at: e.target.value }) })),
        h('div', { style: { padding: '12px 0 4px', fontSize: '17px' } }, 'în zilele de'),
        h('div', { class: 'u2-row' }, ...DZ.map(([n, l]) => { const on = (s.days || []).includes(n); return h('button', { class: 'u2-chip' + (on ? ' on' : ''), style: { minWidth: '48px', padding: '0 10px' }, onclick: () => { const x = on ? s.days.filter(y => y !== n) : [...s.days, n]; if (x.length) st.save({ days: x }); else toast('Alege cel puțin o zi.'); } }, l); })),
        h('div', { class: 'u2-sech' }, 'câte copii se păstrează'),
        step('keepDaily', 1, 60, 'copii zilnice (ultimele zile)'), step('keepWeekly', 0, 52, 'copii săptămânale (mai vechi)'),
        h('div', { class: 'u2-sub' }, 'Se păstrează cea mai nouă copie din fiecare dintre ultimele ' + s.keepDaily + ' zile, plus ' + s.keepWeekly + ' copii săptămânale. Restul se șterg după fiecare copie nouă. Nu intră în copie: istoricul versiunilor, Coșul și memoria temporară.'));
      const h2 = (st.d.history || []);
      st.histBox.replaceChildren(...(h2.length ? h2.map(x => h('div', { class: 'u2-rs' }, h('span', {}, dstr(x.t) + (x.manual ? ' · manual' : ' · automat') + (x.ok ? '' : ' · ' + (x.err || 'eșuat'))), h('span', {}, x.ok ? size(x.size) + ' · ' + dur(x.dur) : '—'))) : [h('div', { class: 'sub' }, 'Încă nicio rulare.')]));
    };
    st.histBox = h('div');
    // ---------- răsfoire și restaurare
    st.browse = b => layer((lay, close) => {
      let dir = '', tok = 0;
      const q = h('input', { class: 'field', placeholder: 'caută un fișier în copie…', autocapitalize: 'none', spellcheck: 'false' });
      const res = h('div', { class: 'lst', style: { flex: 1, overflowY: 'auto', padding: '0 16px' } });
      const info = h('div', { class: 'sub', style: { padding: '4px 16px', fontSize: '13px' } });
      const upBtn = h('button', { class: 'u2-chip', style: { display: 'none' }, onclick: () => { dir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : ''; run(); } }, '← sus');
      const dirBtn = h('button', { class: 'u2-chip on', style: { display: 'none' } }, 'restaurează dosarul');
      const doRestore = async (member, isDir, dest, sz) => {
        try {
          const o = await api('/unelte/bk/restore', { json: { name: b.name, member, dest } });
          typeof sfx !== 'undefined' && sfx('ok');
          const t = toast((o.dir ? 'dosar restaurat (' + o.files + ' fișiere): ' : 'restaurat: ') + o.path, 9000);
          if (!o.dir) t.append(h('button', { class: 'u2-mini acc', style: { marginLeft: '10px' }, onclick: () => openFile(o.path, { name: baseName(o.path), mime: '', size: sz || 0 }) }, 'deschide'));
        } catch (e) { toast(e.message, 5000); }
      };
      const rsheet = (member, isDir, sz) => sheet('Restaurează „' + baseName(member) + '”', [
        { label: 'în dosarul „Restaurat” (fără să atingă originalul)', run: () => doRestore(member, isDir, 'restaurat', sz) },
        { label: 'în locul original (ce există acum merge în Coș)', run: async () => { if (await confirmBox('Restaurezi în locul original?', '/' + member + ' se pune înapoi unde era. Ce există acum acolo ajunge în Coș, nu se pierde.', 'restaurează')) doRestore(member, isDir, 'original', sz); } },
      ]);
      const run = async () => {
        const my = ++tok; res.replaceChildren(dotsEl());
        try {
          const r = await api('/unelte/bk/browse?name=' + encodeURIComponent(b.name) + '&q=' + encodeURIComponent(q.value) + '&dir=' + encodeURIComponent(dir));
          if (my !== tok) return;
          const searching = !!q.value.trim();
          upBtn.style.display = !searching && dir ? '' : 'none'; dirBtn.style.display = !searching && dir ? '' : 'none';
          info.textContent = fm(r.n) + ' fișiere în copie' + (searching ? ' · rezultate pentru „' + q.value + '”' : ' · /' + dir) + (r.items.length >= 300 && searching ? ' · primele 300' : '');
          if (!r.items.length && !r.dirs.length) { res.replaceChildren(h('div', { class: 'sub', style: { padding: '20px 0' } }, searching ? 'Niciun fișier cu numele ăsta.' : 'Dosar gol.')); return; }
          res.replaceChildren(...r.dirs.map(dd => h('div', { class: 'u2-dr' },
            h('button', { class: 'mn', onclick: () => { dir = dd.path; run(); } }, h('div', { class: 'sq alt', style: { width: '40px', height: '40px', display: 'grid', placeItems: 'center', background: 'var(--panel)', flex: 'none' }, html: ic('folder') }), h('div', { class: 'tx' }, h('div', { class: 't1' }, dd.name), h('div', { class: 't2' }, fm(dd.n) + ' fișiere · ' + size(dd.s)))),
            h('button', { class: 'u2-mini', onclick: () => rsheet(dd.path, true) }, 'restaurează'))),
            ...r.items.map(it => h('button', { class: 'u2-it', onclick: () => rsheet(it.path, false, it.size) }, h('div', { class: 'tx' }, h('div', { class: 't1' }, baseName(it.path)), h('div', { class: 't2' }, (searching ? dirName(it.path) + ' · ' : '') + size(it.size) + ' · ' + it.date)))));
          anim.stagger(res);
        } catch (e) { res.replaceChildren(errBox(e.message, run)); }
      };
      dirBtn.onclick = () => rsheet(dir, true);
      let t0 = 0; q.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(run, 350); });
      lay.append(h('div', { class: 'u2-pick' }, h('div', { class: 'app-head' }, h('div', { class: 'app-name' }, 'COPIE · ' + dstr(b.t).toUpperCase()), h('div', { class: 'app-title', style: { fontSize: '38px' } }, 'restaurare')),
        h('div', { style: { padding: '0 16px 6px' } }, q), h('div', { class: 'u2-row', style: { padding: '0 16px', margin: '0' } }, upBtn, dirBtn), info, res, h('div', { style: { padding: '12px 16px' } }, h('button', { class: 'btn', onclick: close }, 'închide'))));
      run();
    });
    const custIn = h('input', { class: 'field', placeholder: 'ex. iso, mkv, psd', autocapitalize: 'none', spellcheck: 'false', style: { flex: 1, minWidth: 0 }, onkeydown: e => e.key === 'Enter' && st.addExt(custIn) });
    const pg1 = page(st.top, h('h4', { style: { margin: '14px 0 4px' } }, 'copii păstrate'), st.listBox);
    const pg2 = page(st.prevBox, h('div', { class: 'u2-sech' }, 'tipuri de fișiere'), h('div', { class: 'u2-sub' }, 'Dimensiunile sunt ale întregului disc. Comută ce NU vrei în copie.'), st.typeBox,
      h('div', { class: 'u2-sech' }, 'alte extensii'), h('div', { class: 'u2-row', style: { alignItems: 'center', flexWrap: 'nowrap' } }, custIn, h('button', { class: 'u2-mini acc', onclick: () => st.addExt(custIn) }, 'adaugă')), st.custBox,
      h('div', { class: 'u2-sech' }, 'dosare'), st.dirBox,
      h('div', { class: 'u2-sech' }, 'mărimea unui fișier'), st.maxBox);
    const pg3 = page(st.schBox, h('div', { class: 'u2-sech' }, 'ultimele rulări'), st.histBox, h('div', { style: { margin: '14px 0' } }, h('button', { class: 'btn acc', onclick: st.runNow }, 'fă o copie acum')));
    st.pv0 = pivot('COPII DE SIGURANȚĂ', [{ title: 'copii', el: pg1 }, { title: 'ce intră', el: pg2, onShow: () => { api('/unelte/bk/scan', { json: {} }).catch(() => { }); st.prev(); if (!st.dirCache['/']) st.loadDirs('/'); } }, { title: 'program', el: pg3 }]);
    el.append(st.pv0, appbar([{ icon: 'save', label: 'copie acum', run: st.runNow }, { icon: 'refresh', label: 'reîmprospătează', run: () => { st.dirCache = {}; st.load(); } }]));
    st.pv0.go = i => { const pp = st.pv0.querySelector('.pv-pages'); pp && pp.go && pp.go(i); };
    st.first = true;
  },
  show(el, st) {
    st.listed = false;
    st.load().then(() => { if (st.first) { st.first = false; st.drawSet(); st.drawSch(); st.drawPrev(); } });
  },
  hide(el, st) { if (st.poll) { clearInterval(st.poll); st.poll = 0; } clearTimeout(st.pt); clearTimeout(st.dt); },
  kill(st) { if (st.poll) clearInterval(st.poll); },
  async live(L) {
    const tile = L.tile; if (tile._u2t) { clearInterval(tile._u2t); tile._u2t = 0; }
    const paint = d => {
      const last = d.last, run = d.run && d.run.state === 'run', s = d.settings;
      tile.querySelector('.badge').textContent = d.list.length || '';
      if (L.size === 's') { L.hasBack = false; return; }
      const stale = last && s.on && Date.now() - last.t > 36 * 3600e3;
      const btn = h('button', { class: 'w-btn u2-wb', 'aria-label': 'fă o copie acum', html: ic(run ? 'x' : 'save', ''), onclick: async e => {
        e.stopPropagation();
        if (run) { await api('/unelte/bk/cancel', { json: {} }).catch(() => { }); } else if (!(await runBackupNow())) return;
        const poll = async () => { try { const d2 = await api('/unelte/bk/status'); paint(d2); const act = d2.run && d2.run.state === 'run'; if (!act || !tile.isConnected) { clearInterval(tile._u2t); tile._u2t = 0; } } catch { /* reîncercăm */ } };
        clearInterval(tile._u2t); tile._u2t = setInterval(poll, 1500); poll();
      } });
      let info;
      if (run) { const r = d.run; info = h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, r.phase === 'numărare' ? 'aleg fișierele…' : 'copie în lucru'), h('div', { class: 'big', style: { margin: '4px 0', fontSize: L.size === 'w' ? '38px' : '34px' } }, Math.round(r.pct * 100) + '%'), h('div', { class: 'u2-tile-bar' }, h('i', { style: { transform: `scaleX(${r.pct})` } }))); }
      else info = h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, d.lastFail ? 'ultima a eșuat' : stale ? 'copie veche' : 'ultima copie'), h('div', { class: 'mid', style: { marginTop: '4px', fontSize: L.size === 'w' ? '26px' : '20px' } }, last ? agoT(last.t) : 'încă niciuna'),
        h('div', { class: 'small', style: { marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, last ? size(last.size) + (L.size === 'w' ? ' · ' + bkSummary(s) : '') : 'fă prima acum'),
        L.size === 'w' ? h('div', { class: 'small', style: { marginTop: '2px' } }, s.on ? 'următoarea la ' + s.at : 'automat oprit') : null);
      L.front.replaceChildren(h('div', { class: 'u2-wcol' }, h('div', { class: 'u2-wrow' }, info, btn)));
      L.hasBack = false;
    };
    try { paint(await api('/unelte/bk/status')); } catch { /* offline */ }
  },
});

// =====================================================================
// 3. CAUTĂ ÎN DOCUMENTE
// =====================================================================
window.mzFullText = q => api('/unelte/ft/search?limit=8&q=' + encodeURIComponent(q)).then(r => r.items);
const FTF = [['toate', null], ['PDF', /\.pdf$/i], ['Word', /\.(docx?|odt|rtf)$/i], ['cărți', /\.(epub|mobi|fb2)$/i], ['text', /\.(txt|md|srt|vtt)$/i], ['cod', /\.(js|py|html?|css|json|ts|java|c|cpp|sh|sql)$/i], ['alte', /\.(?!pdf$|docx?$|odt$|rtf$|epub$|mobi$|fb2$|txt$|md$|srt$|vtt$|js$|py$|html?$|css$|json$|ts$|java$|c$|cpp$|sh$|sql$)[a-z0-9]+$/i]];
const hl = s => { const out = []; let open = false; for (const part of s.split(/([\u0001\u0002])/)) { if (part === '\u0001') open = true; else if (part === '\u0002') open = false; else if (part) out.push(open ? h('mark', {}, part) : part); } return out; };

register({
  id: 'continut', name: 'Caută în documente', icon: 'docsearch', color: '#1ba1e2',
  build(el, st) {
    st.head = appHead('ÎN CONȚINUT', 'documente');
    st.q = h('input', { class: 'field u2-q', placeholder: 'caută un cuvânt…', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search' });
    st.stat = h('div', { class: 'sub', style: { fontSize: '14px', margin: '8px 0 4px' } });
    st.res = h('div'); st.poll = 0; let tok = 0;
    st.body = h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, st.q, st.stat, st.res));
    st.status = async () => {
      try {
        const s = await api('/unelte/ft/status');
        st.s = s;
        st.stat.textContent = s.state === 'run' ? `se indexează în fundal: ${s.done} din ${s.total}…` : `${s.nonEmpty.toLocaleString('ro-RO')} documente cu text · ${size(s.bytes)} de text` + (s.last ? ' · actualizat ' + agoT(s.last) : '');
        if (s.state === 'run' && !st.poll) st.poll = setInterval(st.status, 2000);
        if (s.state !== 'run' && st.poll) { clearInterval(st.poll); st.poll = 0; if (st.q.value.trim()) st.run(); }
      } catch { /* ignorăm */ }
    };
    st.run = async () => {
      const q = st.q.value.trim(); const my = ++tok;
      if (q.length < 2) { st.hint(); return; }
      st.res.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      try {
        const r = await api('/unelte/ft/search?limit=100&q=' + encodeURIComponent(q)); if (my !== tok) return;
        if (!r.items.length) { st.res.replaceChildren(emptyState({ icon: 'search', title: 'nimic găsit', text: st.s && st.s.state === 'run' ? 'Indexarea încă merge, mai încearcă în câteva minute.' : 'Nu apare în niciun document. Diacriticele nu contează.', color: '#1ba1e2' })); return; }
        st.items = r.items; st.total = r.total; st.filt = 0; st.drawRes();
        const rec = (prefs.u2_rec || []).filter(x => x !== q); rec.unshift(q); prefs.u2_rec = rec.slice(0, 8); savePrefs();
      } catch (e) { if (my === tok) st.res.replaceChildren(errBox(e.message, st.run)); }
    };
    st.drawRes = () => {
      const f = FTF[st.filt || 0], list = f[1] ? st.items.filter(it => f[1].test(it.name)) : st.items;
      const chips = h('div', { class: 'u2-sort' }, ...FTF.map((c, i) => { const n = c[1] ? st.items.filter(it => c[1].test(it.name)).length : st.items.length; if (i && !n) return null; return h('button', { class: 'u2-chip' + ((st.filt || 0) === i ? ' on' : ''), style: { flex: 'none' }, onclick: () => { st.filt = i; st.drawRes(); } }, c[0] + ' ' + n); }));
      const box = h('div', {}, chips, h('div', { class: 'sub', style: { fontSize: '13px', padding: '6px 0' } }, st.total + (st.total === 1 ? ' document' : ' documente') + (st.total > st.items.length ? ' · primele ' + st.items.length : '')),
        ...list.map(it => h('button', { class: 'u2-res', onclick: () => openFile(it.path, { name: it.name, mime: '', size: it.size }) },
          h('div', { class: 'h' }, h('div', { class: 'nm' }, it.name), h('div', { class: 'ct' }, it.count + (it.count === 1 ? ' potrivire' : ' potriviri'))),
          h('div', { class: 'pp' }, dirName(it.path) + ' · ' + size(it.size)), h('div', { class: 'sn' }, ...hl(it.snip)))));
      st.res.replaceChildren(box); anim.stagger(box);
    };
    st.hint = () => st.res.replaceChildren(...((prefs.u2_rec || []).length ? [h('div', { class: 'sub', style: { fontSize: '14px', margin: '6px 0' } }, 'căutări recente'), h('div', { class: 'u2-row' }, ...prefs.u2_rec.map(x => h('button', { class: 'u2-chip', onclick: () => { st.q.value = x; st.run(); } }, x)), h('button', { class: 'u2-chip', style: { color: 'var(--sub)' }, onclick: () => { prefs.u2_rec = []; savePrefs(); st.hint(); } }, 'șterge'))] : []), emptyState({ icon: 'docsearch', title: 'caută în ce e scris', text: 'PDF-uri, documente Word, cărți epub, notițe, subtitrări, pagini web, cod. Scrie două litere sau mai multe.', action: { label: 'reindexează acum', run: () => api('/unelte/ft/reindex', { json: {} }).then(() => { toast('indexarea a pornit în fundal'); st.status(); }) }, color: '#1ba1e2' }));
    let t0 = 0; st.q.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(st.run, 300); });
    st.q.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(t0); st.run(); st.q.blur(); } });
    el.append(st.head.el, st.body, appbar([{ icon: 'search', label: 'caută', run: () => st.q.focus() }, { icon: 'refresh', label: 'reindexează', run: () => api('/unelte/ft/reindex', { json: {} }).then(() => { toast('indexarea a pornit în fundal'); st.status(); }) }]));
    st.hint();
  },
  show(el, st, arg) { st.status(); if (typeof arg === 'string' && arg) { st.q.value = arg; st.run(); } },
  hide(el, st) { if (st.poll) { clearInterval(st.poll); st.poll = 0; } },
  kill(st) { if (st.poll) clearInterval(st.poll); },
  async live(L) {
    try {
      const s = await api('/unelte/ft/status');
      L.tile.querySelector('.badge').textContent = s.state === 'run' ? '…' : '';
      if (L.size === 's') { L.hasBack = false; return; }
      const wi = L.front.querySelector('.u2-win'); if (wi && (wi === document.activeElement || wi.value)) return;
      const pct = s.total ? s.done / s.total : 1;
      const box = L.tile._u2r || (L.tile._u2r = h('div', { class: 'small', style: { marginTop: '6px' } }));
      const inp = h('input', { class: 'u2-win', placeholder: 'caută în documente…', enterkeyhint: 'search', autocapitalize: 'none', 'aria-label': 'caută în documente',
        onclick: e => e.stopPropagation(), onpointerdown: e => e.stopPropagation(), ontouchstart: e => e.stopPropagation(),
        onkeydown: async e => {
          e.stopPropagation(); if (e.key !== 'Enter') return; const q = inp.value.trim(); if (q.length < 2) return; inp.blur();
          try { const items = await window.mzFullText(q); box.replaceChildren(...(items.length ? items.slice(0, L.size === 'w' ? 3 : 2).map(it => h('button', { class: 'w-btn', style: { display: 'block', textAlign: 'left', width: '100%', padding: '4px 0', color: '#fff', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, onclick: ev => { ev.stopPropagation(); openFile(it.path, { name: it.name, mime: '', size: it.size }); } }, it.name)) : [document.createTextNode('niciun rezultat')])); } catch { box.textContent = 'nu merge acum'; }
        } });
      const rec = (prefs.u2_rec || [])[0];
      L.front.replaceChildren(h('div', { class: 'u2-wcol', style: { flexDirection: 'column', justifyContent: 'center' } }, h('div', { class: 'small' }, s.state === 'run' ? 'indexez în fundal' : s.nonEmpty.toLocaleString('ro-RO') + ' documente căutabile'),
        h('div', { style: { marginTop: '8px' } }, inp), box.childNodes.length ? box : (rec ? h('button', { class: 'w-btn small', style: { marginTop: '8px', color: '#fff', textAlign: 'left' }, onclick: e => { e.stopPropagation(); openApp('continut', rec); } }, 'recent: ' + rec) : box),
        s.state === 'run' ? h('div', { class: 'u2-tile-bar' }, h('i', { style: { transform: `scaleX(${pct})` } })) : h('span')));
      L.hasBack = false;
    } catch { /* offline */ }
  },
});

// =====================================================================
// 4. CURĂȚENIE
// =====================================================================
register({
  id: 'curatenie', name: 'Curățenie', icon: 'broom', color: '#f0a30a',
  build(el, st) {
    st.head = appHead('SPAȚIU', 'curățenie');
    st.sel = new Set(); st.res = null; st.poll = 0;
    st.main = h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } });
    st.sumNum = h('b', {}, '0 B'); st.sumTx = h('div', { class: 'sub', style: { fontSize: '13px' } }, 'nimic selectat');
    st.go = h('button', { class: 'btn acc', onclick: () => st.trash() }, 'mută în coș');
    st.sum = h('div', { class: 'u2-sum', style: { display: 'none' } }, h('div', { class: 'tx' }, st.sumNum, st.sumTx), st.go);
    st.sizes = new Map();
    st.start = async () => {
      st.res = null; st.sel.clear(); st.drawBusy({ phase: 'pornesc…', pct: 0 }, true);
      try { await api('/unelte/cl/start', { json: {} }); st.poll = st.poll || setInterval(st.check, 900); st.check(); } catch (e) { st.main.replaceChildren(errBox(e.message, st.start)); }
    };
    st.drawBusy = (s, init) => {
      if (init || !st.busyEl) {
        st.busyEl = h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, h('div', { class: 'u2-card u2-anim', style: { marginTop: '10px' } }, h('div', { class: 'sub' }, 'analiză în fundal'), h('div', { class: 'u2-big', style: { margin: '6px 0 14px' } }, '0%'), st.pb = bar(), h('div', { class: 'sub', style: { marginTop: '10px', fontSize: '14px' } }), h('div', { class: 'dots', style: { marginTop: '10px' } }, h('i'), h('i'), h('i'), h('i'), h('i')))));
        st.main.replaceChildren(st.busyEl); st.sum.style.display = 'none'; st.head.el.style.display = '';
      }
      const c = st.busyEl.querySelectorAll('.u2-big, .sub');
      c[1].textContent = Math.round(s.pct * 100) + '%'; st.pb.set(s.pct); c[2].textContent = (s.phase || '') + (s.files ? ' · ' + s.files.toLocaleString('ro-RO') + ' fișiere' : '');
    };
    st.check = async () => {
      try {
        const s = await api('/unelte/cl/status');
        if (s.state === 'run') { st.drawBusy(s); return; }
        clearInterval(st.poll); st.poll = 0; st.busyEl = null;
        if (s.state === 'done') { st.res = s.res; st.build(); }
        else if (s.state === 'error') st.main.replaceChildren(errBox(s.err, st.start));
        else st.intro();
      } catch (e) { clearInterval(st.poll); st.poll = 0; st.main.replaceChildren(errBox(e.message, st.start)); }
    };
    st.intro = () => {
      st.sum.style.display = 'none'; st.head.el.style.display = '';
      st.main.replaceChildren(h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, emptyState({ icon: 'trash', title: 'fă loc, fără risc', text: 'Caut duplicate, fișiere uriașe, descărcări vechi și resturi. Tu alegi ce pleacă, iar totul merge în Coș, de unde se poate recupera.', action: { label: 'analizează', run: st.start }, color: '#f0a30a' }),
        prefs.u2_freed ? h('div', { class: 'sub', style: { textAlign: 'center' } }, 'ai eliberat până acum ' + size(prefs.u2_freed)) : null)));
    };
    const free = () => { let b = 0; for (const p of st.sel) b += st.sizes.get(p) || 0; return b; };
    st.upd = () => {
      const b = free(); st.sum.style.display = st.sel.size ? '' : 'none';
      const from = st.shown || 0; st.shown = b; anim.count(st.sumNum, from, b, 350, v => size(Math.round(v)));
      st.sumTx.textContent = st.sel.size + (st.sel.size === 1 ? ' fișier selectat · eliberezi' : ' fișiere selectate · eliberezi');
    };
    st.rowEl = (it, grp) => {
      st.sizes.set(it.path, it.size);
      const ck = h('div', { class: 'u2-ck' + (st.sel.has(it.path) ? ' on' : '') }, h('i', { html: ic('u2check', '') }));
      const row = h('button', { class: 'u2-it', onclick: () => {
        if (st.sel.has(it.path)) st.sel.delete(it.path);
        else {
          if (grp && grp.files.every(f => f.path === it.path || st.sel.has(f.path))) { anim.shake(row); toast('Păstrează cel puțin o copie din fiecare grup.'); return; }
          st.sel.add(it.path);
        }
        ck.classList.toggle('on', st.sel.has(it.path)); st.upd(); st.refreshHeads && st.refreshHeads();
      } }, ck, h('div', { class: 'tx' }, h('div', { class: 't1' }, baseName(it.path)), h('div', { class: 't2' }, dirName(it.path) + ' · ' + size(it.size) + (it.mtime ? ' · ' + dstr(it.mtime) : ''))));
      row._ck = ck; row._p = it.path; return row;
    };
    st.build = () => {
      const r = st.res; st.sel.clear(); st.shown = 0;
      st.keep = st.keep || 'old'; st.applyKeep = () => { for (const g of r.dups) { const fl = g.files; const ki = st.keep === 'new' ? fl.length - 1 : st.keep === 'short' ? fl.reduce((b, f, i) => f.path.length < fl[b].path.length ? i : b, 0) : 0; fl.forEach((f, i) => i === ki ? st.sel.delete(f.path) : st.sel.add(f.path)); } };
      st.applyKeep();
      for (const j of r.junk) st.sel.add(j.p);
      const pages = [];
      const page = (title, content, onShow) => { const b = h('div', { class: 'app-body' }, h('div', { class: 'u2-wrap' }, content)); pages.push({ title, el: b, onShow }); return b; };
      const selBar = (items) => h('div', { class: 'u2-row', style: { margin: '0 0 4px' } },
        h('button', { class: 'u2-chip', onclick: () => { items.forEach(p => st.sel.add(p)); st.rerender(); } }, 'toate'),
        h('button', { class: 'u2-chip', onclick: () => { items.forEach(p => st.sel.delete(p)); st.rerender(); } }, 'niciunul'));
      const TYL = { video: 'filme și video', audio: 'muzică', image: 'imagini', archive: 'arhive', doc: 'documente', code: 'cod', other: 'altele' };
      const mx = Math.max(1, ...r.space.map(x => x.s));
      const spBox = h('div', {}, h('div', { class: 'u2-card' }, h('div', { class: 'sub' }, 'în Fișierele tale'), h('div', { class: 'u2-big', style: { margin: '4px 0' } }, size(r.totalSize)), h('div', { class: 'sub' }, fm(r.scanned) + ' fișiere · atinge un dosar ca să vezi ce ocupă mult în el')),
        h('h4', { style: { margin: '10px 0 4px' } }, 'ce ocupă cel mai mult'),
        ...r.space.map(x => { const kids = h('div', { style: { display: 'none', paddingLeft: '14px' } }, ...x.kids.map(k => h('div', { class: 'u2-rs' }, h('span', {}, k.p.slice(x.p.length + 1)), h('span', {}, size(k.s))))); const b = bar(); b.set(x.s / mx);
          return h('div', {}, h('button', { class: 'u2-res', style: { padding: '10px 0' }, onclick: () => { if (x.kids.length) kids.style.display = kids.style.display === 'none' ? '' : 'none'; } }, h('div', { class: 'h' }, h('div', { class: 'nm', style: { fontSize: '18px' } }, x.p === '/' ? '(direct în rădăcină)' : x.p), h('div', { class: 'pp', style: { margin: 0, flex: 'none' } }, size(x.s) + ' · ' + fm(x.n))), b), kids); }),
        h('h4', { style: { margin: '18px 0 4px' } }, 'după tip'),
        ...Object.entries(r.types).sort((a, b) => b[1].s - a[1].s).map(([k, v]) => { const b = bar(); b.set(v.s / Math.max(1, r.totalSize)); return h('div', { style: { padding: '8px 0' } }, h('div', { class: 'u2-rs', style: { border: 0 } }, h('span', {}, TYL[k] || k), h('span', {}, size(v.s) + ' · ' + fm(v.n))), b); }));
      page('spațiu', spBox);
      const dupBox = h('div'); const dupSave = r.dups.reduce((a, g) => a + g.size * (g.files.length - 1), 0);
      st.refreshHeads = () => dupBox.querySelectorAll('.u2-gh').forEach(hd => { const g = hd._g; const n = g.files.filter(f => st.sel.has(f.path)).length; hd.lastChild.textContent = n ? 'elimini ' + n : 'le păstrezi pe toate'; });
      const tot = h('div', { class: 'sub', style: { padding: '0 0 6px' } }, r.dups.length ? `${r.dups.length} grupuri · până la ${size(dupSave)} eliberabili` : '');
      for (const g of r.dups) {
        const hd = h('div', { class: 'u2-gh' }, h('span', {}, g.files.length + ' copii · ' + size(g.size) + ' fiecare'), h('span', {})); hd._g = g;
        dupBox.append(hd, ...g.files.map((f, i) => st.rowEl({ path: f.path, size: g.size, mtime: f.mtime }, g)));
      }
      st.refreshHeads();
      page('duplicate' + (r.dups.length ? ' ' + r.dups.length : ''), r.dups.length ? h('div', {}, tot, h('div', { class: 'sub', style: { fontSize: '13px' } }, 'din fiecare grup păstrez:'), h('div', { class: 'u2-row', style: { margin: '2px 0 6px' } }, ...[['old', 'cel mai vechi'], ['new', 'cel mai nou'], ['short', 'calea cea mai scurtă']].map(([k, l]) => h('button', { class: 'u2-chip' + (st.keep === k ? ' on' : ''), onclick: e => { st.keep = k; st.applyKeep(); e.currentTarget.parentNode.querySelectorAll('.u2-chip').forEach(c => c.classList.toggle('on', c === e.currentTarget)); st.rerender(); } }, l))), dupBox) : emptyState({ icon: 'file', title: 'niciun duplicat', text: 'Nu am găsit fișiere identice.', color: '#60a917' }));
      const mk2 = (list, empty, getp) => list.length ? h('div', {}, selBar(list.map(getp)), ...list.map(x => st.rowEl({ path: x.p, size: x.s, mtime: x.m }))) : emptyState(empty);
      page('mari', mk2(r.big, { icon: 'gauge', title: 'nimic uriaș', text: 'Niciun fișier de peste 1 MB care să iasă în evidență.' }, x => x.p));
      page('vechi mari' + (r.stale.length ? ' ' + r.stale.length : ''), mk2(r.stale, { icon: 'gauge', title: 'nimic uitat', text: 'Niciun fișier de peste 20 MB neatins de mai bine de un an.', color: '#60a917' }, x => x.p));
      page('descărcări', mk2(r.old, { icon: 'download', title: 'descărcări curate', text: 'Nu e nimic mai vechi de 30 de zile în Downloads.', color: '#60a917' }, x => x.p));
      page('goale', mk2(r.junk, { icon: 'tree', title: 'fără resturi', text: 'Niciun fișier gol sau temporar.', color: '#60a917' }, x => x.p));
      const pv = pivot('CURĂȚENIE', pages);
      st.pv = pv;
      st.rerender = () => { pv.querySelectorAll('.u2-it').forEach(r2 => r2._ck && r2._ck.classList.toggle('on', st.sel.has(r2._p))); st.upd(); st.refreshHeads(); };
      st.main.replaceChildren(pv); st.head.el.style.display = 'none'; st.sum.style.display = ''; st.upd();
      pages.forEach(p => anim.stagger(p.el.firstChild.firstChild || p.el));
    };
    st.previewTrash = (paths, bytes) => {
      const r = st.res; const cat = new Map();
      for (const g of r.dups) for (const f of g.files) cat.set(f.path, 'duplicate'); for (const j of r.junk) cat.set(j.p, 'goale sau temporare'); for (const x of r.stale) if (!cat.has(x.p)) cat.set(x.p, 'neatinse de peste un an'); for (const x of r.old) if (!cat.has(x.p)) cat.set(x.p, 'descărcări vechi'); for (const x of r.big) if (!cat.has(x.p)) cat.set(x.p, 'mari');
      const by = {}; for (const p of paths) { const k = cat.get(p) || 'alese de tine'; by[k] = (by[k] || 0) + 1; }
      const top = [...paths].sort((a, b) => (st.sizes.get(b) || 0) - (st.sizes.get(a) || 0)).slice(0, 6);
      return dialog((box, close) => {
        box.append(h('h3', {}, 'Muți în Coș?'), h('div', { class: 'sub', style: { marginBottom: '8px' } }, paths.length + (paths.length === 1 ? ' fișier' : ' fișiere') + ' · ' + size(bytes) + '. Nu se șterge nimic definitiv, le recuperezi din Coș.'),
          ...Object.entries(by).map(([k, n]) => h('div', { class: 'u2-rs' }, h('span', {}, k), h('span', {}, n))),
          h('div', { class: 'sub', style: { fontSize: '13px', margin: '10px 0 4px' } }, 'cele mai mari:'),
          ...top.map(p => h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', padding: '4px 0' } }, /\.(jpe?g|png|webp|gif)$/i.test(p) ? h('img', { src: fileUrl(p), loading: 'lazy', style: { width: '40px', height: '40px', objectFit: 'cover', flex: 'none' } }) : h('div', { style: { width: '40px', height: '40px', display: 'grid', placeItems: 'center', background: 'var(--panel)', flex: 'none' }, html: ic('file') }), h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '15px' } }, baseName(p)), h('div', { class: 'sub', style: { fontSize: '12px' } }, dirName(p))), h('div', { class: 'sub', style: { flex: 'none' } }, size(st.sizes.get(p) || 0)))),
          paths.length > 6 ? h('div', { class: 'sub', style: { fontSize: '13px', marginTop: '4px' } }, 'și încă ' + (paths.length - 6) + '…') : null,
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close(false) }, 'anulează'), h('button', { class: 'btn acc', onclick: () => close(true) }, 'mută în coș')));
      });
    };
    st.trash = async () => {
      const paths = [...st.sel]; if (!paths.length) return;
      const b = free();
      if (!(await st.previewTrash(paths, b))) return;
      try {
        const r = await api('/unelte/cl/trash', { json: { paths } });
        prefs.u2_freed = (prefs.u2_freed || 0) + r.bytes; savePrefs(); typeof sfx !== 'undefined' && sfx('ok');
        toast(`${r.moved} fișiere în Coș · ${size(r.bytes)} eliberați` + (r.failed ? ` · ${r.failed} au rămas` : ''), 6000);
        st.res = null; st.start();
      } catch (e) { toast(e.message, 4000); }
    };
    el.append(st.head.el, st.main, st.sum, appbar([{ icon: 'refresh', label: 'analizează din nou', run: st.start }, { icon: 'trash', label: 'deschide Coșul', run: () => openApp('cos') }]));
    st.intro();
  },
  show(el, st) { if (!st.res && !st.busyEl) st.check(); },
  hide(el, st) { if (st.poll) { clearInterval(st.poll); st.poll = 0; } },
  kill(st) { if (st.poll) clearInterval(st.poll); },
  async live(L) {
    const f = prefs.u2_freed || 0; const tile = L.tile; if (tile._u2t) { clearInterval(tile._u2t); tile._u2t = 0; }
    const paint = d => {
      const run = d.state === 'run';
      if (d.reclaim != null) { prefs.u2_reclaim = d.reclaim; prefs.u2_reclaimT = d.t; }
      const rc = d.state === 'done' || d.reclaim != null ? d.reclaim : prefs.u2_reclaim;
      tile.querySelector('.badge').textContent = rc ? size(rc).replace(/\s/g, '') : '';
      if (L.size === 's') { L.hasBack = false; return; }
      const btn = h('button', { class: 'w-btn u2-wb', 'aria-label': run ? 'analizez' : 'analizează acum', html: ic(run ? 'x' : 'refresh', ''), onclick: async e => {
        e.stopPropagation(); if (run) return;
        try { await api('/unelte/cl/start', { json: {} }); } catch (er) { toast(er.message); return; }
        const poll = async () => { try { const d2 = await api('/unelte/cl/status?brief=1'); paint(d2); if (d2.state !== 'run' || !tile.isConnected) { clearInterval(tile._u2t); tile._u2t = 0; if (d2.state === 'done') savePrefs(); } } catch { /* reîncercăm */ } };
        clearInterval(tile._u2t); tile._u2t = setInterval(poll, 1200); poll();
      } });
      const info = run ? h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, d.phase || 'analizez…'), h('div', { class: 'big', style: { margin: '4px 0', fontSize: '34px' } }, Math.round((d.pct || 0) * 100) + '%'), h('div', { class: 'u2-tile-bar' }, h('i', { style: { transform: `scaleX(${d.pct || 0})` } })))
        : h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'small' }, rc ? 'poți elibera' : 'spațiu eliberat'), h('div', { class: 'big', style: { marginTop: '4px', fontSize: L.size === 'w' ? '38px' : '30px' } }, rc ? size(rc) : (f ? size(f) : '0 B')),
          h('div', { class: 'small', style: { marginTop: '4px' } }, rc ? (d.dups ? d.dups + ' grupuri de duplicate · ' : '') + 'totul merge în Coș' : f ? 'eliberat până acum' : 'duplicate, mari, resturi'));
      L.front.replaceChildren(h('div', { class: 'u2-wcol' }, h('div', { class: 'u2-wrow' }, info, btn)));
      L.hasBack = false;
    };
    try { paint(await api('/unelte/cl/status?brief=1')); } catch { paint({ state: 'none' }); }
  },
});

})();
