(() => {
'use strict';
// Mozaic — aplicații de fundal în stil Metro: Descărcări, Citește mai târziu, Primite.

P.book = '<path d="M2 5.5C4.5 4 7.5 4 12 6.5 16.5 4 19.5 4 22 5.5V19c-2.5-1.5-5.5-1.5-10 1-4.5-2.5-7.5-2.5-10-1z"/><path d="M12 6.5V20"/>';
P.inbox = '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2.5h6l1-2.5h5"/>';
P.paste = '<rect x="5" y="4" width="14" height="17"/><path d="M9 4V2.5h6V4M9 11h6M9 15h6"/>';
P.check = '<path d="M4 12.5l5 5L20 6.5"/>';

// Animații: folosește `anim` global dacă există, altfel implementarea de mai jos.
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const fallbackAnim = {
  stagger(c, step = 45) {
    [...c.children].forEach((k, i) => k.animate?.(
      [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
      { duration: 380, delay: i * step, easing: EASE, fill: 'backwards' }));
  },
  pop(el) { el.animate?.([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, easing: EASE }); },
  shake(el) { el.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(0)' }], { duration: 380 }); },
  pulse(el) { el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 480, easing: EASE }); },
  count(el, from, to, ms = 500, fmt = n => n) {
    const t0 = performance.now(); const tok = el._cnt = {};
    const step = now => {
      if (el._cnt !== tok) return;
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};
const anim = window.anim || fallbackAnim;

// ---------- Utilitare ----------
const delay = ms => new Promise(r => setTimeout(r, ms));
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const withScheme = u => (/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u);
const minutesOf = w => Math.max(1, Math.round((w || 0) / 200));
const etaText = s => (s < 60 ? `${Math.max(1, Math.round(s))} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const IMG_RE = /\.(jpe?g|png|gif|webp|avif|bmp|heic)$/i;
const VID_RE = /\.(mp4|webm|mov|mkv|m4v)$/i;
const AUD_RE = /\.(mp3|m4a|ogg|oga|wav|flac|aac|opus)$/i;
const fileIcon = name => (IMG_RE.test(name) ? 'image' : VID_RE.test(name) ? 'video' : AUD_RE.test(name) ? 'music' : /\.(txt|md|json|csv|log)$/i.test(name) ? 'note' : 'file');
const dotsEl = (cls = '') => h('div', { class: 'dots ' + cls }, h('i'), h('i'), h('i'), h('i'), h('i'));
const copyText = async text => {
  try { await navigator.clipboard.writeText(text); toast('copiat în clipboard'); }
  catch { toast('nu pot copia; ține apăsat pe text'); }
};
// notificare cu buton (toast-ul obișnuit nu primește atingeri)
const undoToast = (msg, onUndo) => {
  document.querySelectorAll('.pr-toast').forEach(x => x.remove());
  const t = h('div', { class: 'toast pr-toast' }, h('span', {}, msg + ' · '),
    h('button', { class: 'pr-undo', onclick: () => { t.remove(); onUndo(); } }, 'anulează'));
  $('#device').append(t);
  setTimeout(() => t.remove(), 5000);
  return t;
};

// ---------- Stiluri ----------
document.head.append(h('style', {}, `
.dots { display: flex; gap: 10px; justify-content: center; align-items: center; padding: 28px 0; }
.dots i { display: block; width: 10px; height: 10px; background: var(--accent); animation: mzDot 1.2s ease-in-out infinite; }
.dots i:nth-child(2) { animation-delay: .12s; }
.dots i:nth-child(3) { animation-delay: .24s; }
.dots i:nth-child(4) { animation-delay: .36s; }
.dots i:nth-child(5) { animation-delay: .48s; }
.dots.dots-s { padding: 0; justify-content: flex-start; gap: 6px; }
.dots.dots-s i { width: 6px; height: 6px; }
@keyframes mzDot { 0%, 100% { transform: translateY(0); opacity: .3; } 50% { transform: translateY(-9px); opacity: 1; } }
@keyframes dlStripes { to { background-position: 28px 0; } }
.appbar.mzb .round { width: 46px; height: 46px; }
.appbar.mzb .round svg { width: 20px; height: 20px; }

.tile .fd-wb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s}
.tile .fd-wb:active{transform:scale(.88)}.tile .fd-wb svg{width:20px;height:20px}
.tile .fd-wr{display:flex;align-items:center;gap:8px;min-height:44px;width:100%;text-align:left;color:#fff;font-size:15px;font-weight:300;transition:transform .12s;overflow:hidden;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.18)}
.tile .fd-wr:active{transform:scale(.97)}.tile .fd-wr:last-child{border-bottom:0}
.tile .fd-wr span{flex:1;overflow:hidden;text-overflow:ellipsis}.tile .fd-wr em{font-style:normal;font-size:12px;opacity:.85;flex:none}
.tile .fd-hd{display:flex;align-items:center;justify-content:space-between;min-height:40px;padding-left:2px;font-size:13px}
.dl-sum{font-size:15px;color:var(--accent);margin:0 0 10px}
.dl-fail{border-left:4px solid #e51400}
.fd-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none;grid-column:1/-1}
.fd-chips button{flex:none;min-height:40px;padding:0 14px;background:var(--panel);color:var(--fg);font-size:15px}.fd-chips button.on{background:var(--accent);color:#fff}
.pr-day{grid-column:1/-1;font-size:14px;color:var(--sub);text-transform:lowercase;margin:8px 0 0}
/* Descărcări */
.dl-nou { padding-top: 6px; }
.dl-lbl { font-size: 14px; color: var(--sub); text-transform: lowercase; margin: 14px 0 6px; }
.dl-url { font-size: 20px; font-weight: 300; min-height: 58px; padding: 12px 14px; }
.dl-chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 6px 0 24px; }
.dl-chip { min-height: 44px; padding: 0 16px; border: 2px solid var(--line); font-size: 16px; text-transform: lowercase;
  transition: background-color .25s, border-color .25s, color .25s, transform .25s ${EASE}; }
.dl-chip.on { background: var(--accent); border-color: var(--accent); color: #fff; transform: scale(1.05); }
.dl-go { position: relative; display: block; width: 100%; height: 64px; background: var(--accent); color: #fff; overflow: hidden;
  font-size: 22px; font-weight: 300; text-transform: lowercase;
  transition: height .35s ${EASE}, background-color .35s, color .3s; }
.dl-go-t { position: relative; z-index: 1; transition: opacity .2s; }
.dl-go-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: #fff; opacity: .9; }
.dl-go.go { height: 18px; background: var(--panel); }
.dl-go.go .dl-go-t { opacity: 0; }
.dl-go.go .dl-go-fill { background-color: var(--accent); background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.3) 0 10px, transparent 10px 20px); background-size: 28px 28px; animation: dlStripes .8s linear infinite; }
.dl-hint { font-size: 14px; color: var(--sub); line-height: 1.45; margin-top: 14px; }
.dl-cards { display: grid; gap: 12px; }
.dl-card { background: var(--panel); padding: 16px 16px 14px; display: grid; gap: 8px; }
.dl-name { font-size: 18px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dl-top { display: flex; align-items: baseline; gap: 6px; }
.dl-pct { font-size: 64px; font-weight: 200; line-height: 1; font-variant-numeric: tabular-nums; }
.dl-pct-s { font-size: 26px; font-weight: 300; color: var(--sub); }
.dl-meta { margin-left: auto; font-size: 14px; color: var(--sub); text-align: right; }
.dl-track { height: 12px; background: rgba(127,127,127,.25); overflow: hidden; margin: 4px 0 6px; }
.dl-fill { display: block; height: 100%; width: 0; background-color: var(--accent);
  background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.3) 0 10px, transparent 10px 20px); background-size: 28px 28px;
  transition: width .6s ${EASE}; animation: dlStripes .8s linear infinite; }
.dl-cancel { justify-self: start; min-height: 44px; padding: 0 20px; border: 2px solid var(--fg); font-size: 16px; font-weight: 600; }
.dl-cancel:active { background: var(--accent); border-color: var(--accent); color: #fff; }
.dl-list { display: grid; gap: 2px; }
.dl-list .item { min-height: 64px; }

/* Citește mai târziu */
.rd-list { display: grid; gap: 10px; }
.rd-card { position: relative; display: flex; text-align: left; background: var(--panel); padding: 14px 16px 14px 18px; min-height: 64px; width: 100%; transition: transform .2s ${EASE}; }
.rd-card:active { transform: scale(.98); }
.rd-card.done { opacity: .6; }
.rd-card.err .rd-m { color: #ff6b6b; }
.rd-bar { position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: var(--accent); }
.rd-tx { display: grid; gap: 6px; min-width: 0; flex: 1; }
.rd-t { font-size: 24px; font-weight: 300; line-height: 1.15; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.rd-m { font-size: 14px; color: var(--accent); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rd-m .dots { padding: 0; justify-content: flex-start; }
.rd-x { font-size: 15px; color: var(--sub); line-height: 1.4; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.rd-reader { background: var(--bg); }
.rd-frame { flex: 1; width: 100%; min-height: 0; border: 0; background: #fff; }
.rd-wait { position: absolute; inset: 0; display: grid; place-items: center; background: var(--bg); z-index: 2; }
.rd-reader .appbar { gap: 6px; }
.rd-reader .appbar .ab { width: 52px; }

/* Primite */
.pr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pr-grid > .dots { grid-column: 1 / -1; }
.pr-card { position: relative; aspect-ratio: 1; background: var(--accent); color: #fff; padding: 14px; display: flex; flex-direction: column;
  justify-content: flex-end; gap: 6px; overflow: hidden; text-align: left; touch-action: pan-y; user-select: none; min-width: 0; }
.pr-card.pr-file { background: #647687; }
.pr-card.pr-text { background: #3a3a3a; }
.pr-card:active { filter: brightness(.9); }
.pr-dom { font-size: 24px; font-weight: 300; text-transform: lowercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pr-t { font-size: 15px; line-height: 1.3; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; word-break: break-word; }
.pr-file .pr-t { position: relative; background: rgba(0,0,0,.4); padding: 4px 6px; margin: 0 -6px -6px; }
.pr-ico { flex: 1; display: grid; place-items: center; }
.pr-ico svg { width: 56px; height: 56px; }
.pr-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pr-q { font-size: 64px; line-height: .7; font-weight: 300; margin-top: 8px; }
.pr-quote { font-size: 18px; font-weight: 300; -webkit-line-clamp: 5; }
.pr-full { white-space: pre-wrap; color: var(--fg); font-size: 17px; line-height: 1.45; font-weight: 300; max-height: 50vh; overflow-y: auto; }
.pr-empty { grid-column: 1 / -1; display: grid; justify-items: center; gap: 8px; padding: 36px 10px; text-align: center; }
.pr-big-ico svg { width: 120px; height: 120px; color: var(--accent); animation: prPulse 2.4s ease-in-out infinite; }
@keyframes prPulse { 50% { transform: scale(1.08); opacity: .7; } }
.toast.pr-toast { pointer-events: auto; display: flex; align-items: center; flex-wrap: wrap; }
.pr-undo { min-height: 44px; padding: 0 10px; font-size: 15px; font-weight: 600; text-decoration: underline; color: #fff; }
`));

const dlLast = new Map();
function dlWatch(items) {
  const first = !dlLast.size && !items.length ? false : !dlLast.size;
  for (const it of items) {
    const was = dlLast.get(it.id);
    if (!first && was === 'running' && it.state === 'done') notify('Descărcare terminată', it.name || it.url || '');
    else if (!first && was === 'running' && it.state === 'error') notify('Descărcare eșuată', (it.name || it.url || '') + (it.error ? ' · ' + it.error : ''));
    dlLast.set(it.id, it.state);
  }
}
async function dlFromClipboard(after) {
  try {
    const t = ((await navigator.clipboard.readText()) || '').trim();
    if (!/^(https?:\/\/|www\.)\S+$/i.test(t)) return toast('în clipboard nu e un link');
    await api('/dl/start', { json: { url: withScheme(t), mode: 'auto', folder: '/Downloads' } });
    toast('descărcarea a pornit'); after && after();
  } catch (e) { toast('nu pot citi clipboard-ul; lipește linkul în aplicație'); }
}

// ============================================================
// 1) Descărcări
// ============================================================
const DL_MODES = [['auto', 'automat'], ['audio', 'audio mp3'], ['video', 'video'], ['file', 'fișier']];

register({
  id: 'descarcari', name: 'Descărcări', icon: 'download', color: '#0050ef',
  build(el, st) {
    st.mode = 'auto'; st.items = []; st.cards = new Map(); st.prev = new Map(); st.speed = new Map();
    st.timer = 0; st.visible = false; st.busy = false; st.doneSig = '';
    st.hidden = new Set(prefs.descarcari_hidden || []);

    const pgNew = h('div', { class: 'dl-nou' });
    const runBox = h('div', { class: 'dl-cards' }, dotsEl());
    const doneBox = h('div', { class: 'dl-list' });
    const pv = pivot('DESCĂRCĂRI', [
      { title: 'nou', el: pgNew },
      { title: 'în curs', el: h('div', {}, runBox) },
      { title: 'gata', el: h('div', {}, doneBox) },
    ]);
    const box = pv.querySelector('.pv-pages');
    const goPage = (i, instant) => box.scrollTo({ left: i * box.clientWidth, behavior: instant ? 'auto' : 'smooth' });

    // --- pagina „nou”
    st.url = h('input', { class: 'field dl-url', type: 'url', inputmode: 'url', placeholder: 'lipește un link aici',
      spellcheck: 'false', autocapitalize: 'none', autocomplete: 'off' });
    const setMode = v => {
      st.mode = v;
      chips.querySelectorAll('.dl-chip').forEach(c => c.classList.toggle('on', c.dataset.v === v));
    };
    const chips = h('div', { class: 'dl-chips' }, DL_MODES.map(([v, l]) =>
      h('button', { class: 'dl-chip' + (v === st.mode ? ' on' : ''), 'data-v': v, onclick: () => setMode(v) }, l)));
    const goT = h('span', { class: 'dl-go-t' }, 'descarcă');
    const goFill = h('i', { class: 'dl-go-fill' });
    const go = h('button', { class: 'dl-go', onclick: () => start() }, goT, goFill);

    const start = async () => {
      if (st.busy) return;
      const raw = st.url.value.trim();
      if (!raw) { anim.shake(st.url); return toast('lipește mai întâi un link'); }
      const url = withScheme(raw);
      st.busy = true; st.url.disabled = true;
      go.classList.add('go'); goT.textContent = 'pornesc…';
      goFill.style.transition = 'none'; goFill.style.width = '0%';
      void goFill.offsetWidth;
      goFill.style.transition = 'width 1.8s cubic-bezier(.3,.6,.4,1)'; goFill.style.width = '85%';
      try {
        await api('/dl/start', { json: { url, mode: st.mode, folder: '/Downloads' } });
        goFill.style.transition = 'width .3s'; goFill.style.width = '100%';
        await delay(420);
        st.url.value = '';
        toast('descărcarea a pornit');
        goPage(1);
        st.load();
      } catch (e) { anim.shake(go); toast(e.message); }
      finally {
        go.classList.remove('go'); goT.textContent = 'descarcă'; goFill.style.width = '0%';
        st.url.disabled = false; st.busy = false;
      }
    };
    st.url.addEventListener('keydown', e => { if (e.key === 'Enter') start(); });

    pgNew.append(
      h('div', { class: 'dl-lbl' }, 'adresă'),
      st.url,
      h('div', { class: 'dl-lbl' }, 'mod'),
      chips,
      go,
      h('div', { class: 'dl-hint' }, 'automat: site-uri video și linkuri directe. audio mp3: doar sunetul. fișierele ajung pe server, în Descărcări.'));

    // --- date și randare
    const measure = it => {
      const now = Date.now(); const p = st.prev.get(it.id); let sp = st.speed.get(it.id) || 0;
      if (p && it.size != null && now > p.t && it.size >= p.s) {
        const inst = (it.size - p.s) / ((now - p.t) / 1000);
        sp = sp ? sp * 0.6 + inst * 0.4 : inst;
        st.speed.set(it.id, sp);
      }
      if (it.size != null) st.prev.set(it.id, { s: it.size, t: now });
      return sp;
    };
    const cancel = async id => {
      try { await api('/dl/cancel', { json: { id } }); toast('descărcarea a fost anulată'); st.load(); }
      catch (e) { toast(e.message); }
    };
    const mkCard = id => h('div', { class: 'dl-card' },
      h('div', { class: 'dl-name' }),
      h('div', { class: 'dl-top' }, h('span', { class: 'dl-pct' }, '0'), h('span', { class: 'dl-pct-s' }, '%'), h('span', { class: 'dl-meta' })),
      h('div', { class: 'dl-track' }, h('i', { class: 'dl-fill' })),
      h('button', { class: 'dl-cancel', onclick: () => cancel(id) }, 'anulează'));
    const updCard = (card, it, sp) => {
      card.querySelector('.dl-name').textContent = it.name || it.url || 'se pregătește…';
      const pct = Math.max(0, Math.min(100, Math.round(it.pct || 0)));
      const pctEl = card.querySelector('.dl-pct');
      const from = pctEl._v ?? 0;
      pctEl._v = pct;
      if (from !== pct) anim.count(pctEl, from, pct, 700, n => n);
      card.querySelector('.dl-fill').style.width = pct + '%';
      const total = it.size && pct > 0 ? it.size / (pct / 100) : 0;
      const left = total && sp > 1 ? (total - it.size) / sp : 0;
      card.querySelector('.dl-meta').textContent = sp > 1
        ? `${size(sp)}/s${left ? ' · ~' + etaText(left) : ''}` : 'calculez viteza…';
    };
    const renderRun = running => {
      runBox.querySelectorAll('.dots, .dl-empty').forEach(n => n.remove());
      const ids = new Set(running.map(i => i.id));
      for (const [id, card] of st.cards) if (!ids.has(id)) { card.remove(); st.cards.delete(id); }
      if (!running.length) {
        runBox.querySelector('.dl-sum')?.remove();
        if (!runBox.children.length) runBox.append(h('div', { class: 'dl-empty' }, emptyState({ icon: 'download', title: 'nimic în curs', color: '#0050ef', text: 'Descărcările pornite apar aici, cu viteză și timp rămas.', action: { label: 'descarcă ceva', run: () => st.goPage(0) } })));
        return;
      }
      let tot = 0;
      for (const it of running) tot += st.speed.get(it.id) || 0;
      let sum = runBox.querySelector('.dl-sum');
      if (!sum) { sum = h('div', { class: 'dl-sum' }); runBox.prepend(sum); }
      sum.textContent = `${running.length} ${running.length === 1 ? 'descărcare' : 'descărcări'} în curs` + (tot > 1 ? ' · ' + size(tot) + '/s în total' : '');
      for (const it of running) {
        const sp = measure(it);
        let card = st.cards.get(it.id);
        if (!card) { card = mkCard(it.id); st.cards.set(it.id, card); runBox.append(card); anim.pop(card); }
        updCard(card, it, sp);
      }
    };
    const hideItem = it => {
      st.hidden.add(it.id);
      prefs.descarcari_hidden = [...st.hidden].slice(-300);
      savePrefs();
      st.doneSig = '';
      renderDone();
    };
    const doneRow = it => {
      const row = h('button', { class: 'item dl-row', onclick: () => openFile(it.path, { name: it.name }) },
        h('span', { class: 'sq', html: ic(fileIcon(it.name || ''), '') }),
        h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name || 'fișier'),
          h('div', { class: 't2' }, [size(it.size), it.t ? ago(it.t) : ''].filter(Boolean).join(' · '))));
      longPress(row, () => sheet(it.name || 'fișier', [
        { label: 'deschide', run: () => openFile(it.path, { name: it.name }) },
        { label: 'descarcă pe telefon', run: () => { location.href = fileUrl(it.path, true); } },
        { label: 'arată în fișiere', run: () => openApp('fisiere', parentOf(it.path)) },
        { label: 'șterge din listă', danger: true, run: () => hideItem(it) },
      ]));
      return row;
    };
    const retry = async it => {
      try { await api('/dl/start', { json: { url: it.url, mode: it.mode || 'auto', folder: it.folder || '/Downloads' } }); hideItem(it); toast('descărcarea a pornit din nou'); st.goPage(1); st.load(); }
      catch (e) { toast(e.message); }
    };
    const failRow = it => h('button', { class: 'item dl-row dl-fail', onclick: () => retry(it) },
      h('span', { class: 'sq', style: { background: '#e51400' }, html: ic('refresh', '') }),
      h('span', { class: 'tx' }, h('div', { class: 't1' }, it.name || it.url || 'descărcare'),
        h('div', { class: 't2' }, (it.state === 'cancelled' ? 'anulată' : it.error || 'eșuată') + ' · atinge ca să reîncerci')));
    const renderDone = () => {
      const done = st.items.filter(i => i.state === 'done' && i.path && !st.hidden.has(i.id));
      const failed = st.items.filter(i => (i.state === 'error' || i.state === 'cancelled') && i.url && !st.hidden.has(i.id));
      const sig = done.map(i => i.id + (i.name || '')).join('|') + '#' + failed.map(i => i.id).join('|');
      if (sig === st.doneSig) return;
      st.doneSig = sig;
      doneBox.innerHTML = '';
      if (!done.length && !failed.length) { doneBox.append(emptyState({ icon: 'file', title: 'nicio descărcare încă', color: '#0050ef', text: 'Fișierele terminate se strâng aici și le deschizi dintr-o atingere.', action: { label: 'lipește un link', run: () => st.goPage(0) } })); return; }
      if (failed.length) {
        doneBox.append(h('div', { class: 'dl-sum', style: { color: '#ff6b6b' } }, `${failed.length} ${failed.length === 1 ? 'descărcare eșuată' : 'descărcări eșuate'}`));
        for (const it of failed) { const r = failRow(it); longPress(r, () => sheet(it.name || it.url, [{ label: 'reîncearcă', run: () => retry(it) }, { label: 'șterge din listă', danger: true, run: () => hideItem(it) }])); doneBox.append(r); }
        if (done.length) doneBox.append(h('div', { class: 'dl-sum', style: { marginTop: '14px' } }, `${done.length} terminate`));
      }
      for (const it of done) doneBox.append(doneRow(it));
      anim.stagger(doneBox);
    };

    async function load(poll) {
      clearTimeout(st.timer); st.timer = 0;
      try { st.items = ((await api('/dl')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0)); }
      catch (e) { if (!poll) toast(e.message); }
      dlWatch(st.items);
      renderRun(st.items.filter(i => i.state === 'running'));
      renderDone();
      if (st.visible) st.timer = setTimeout(() => load(true), 1000);
    }
    st.load = load; st.goPage = goPage;

    // --- bara de jos
    const paste = async () => {
      try {
        const t = (await navigator.clipboard.readText()).trim();
        if (!t) return toast('nimic în clipboard');
        st.url.value = t; anim.pulse(st.url); goPage(0);
      } catch { toast('nu pot citi clipboard-ul; ține apăsat în câmp și lipește'); }
    };
    const clearDone = async () => {
      try {
        await api('/dl/clear', { json: {} });
        st.hidden.clear(); prefs.descarcari_hidden = []; savePrefs();
        toast('lista e golită');
        st.load();
      } catch (e) { toast(e.message); }
    };
    const bar = appbar([
      { icon: 'paste', label: 'lipește', run: paste },
      { icon: 'download', label: 'din clipboard', run: () => dlFromClipboard(() => { st.goPage(1); st.load(); }) },
      { icon: 'trash', label: 'golește lista', run: clearDone },
    ]);
    bar.classList.add('mzb');
    el.append(pv, bar);
  },
  show(el, st, arg) {
    st.visible = true;
    if (arg && arg.url) { st.url.value = arg.url; st.goPage(0, true); }
    st.load();
  },
  hide(el, st) { st.visible = false; clearTimeout(st.timer); },
  kill(st) { st.visible = false; clearTimeout(st.timer); },
  live: dlTile,
});

const dlPrev = new Map();
async function dlTile(L) {
  const items = ((await api('/dl')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0));
  dlWatch(items);
  const run = items.filter(i => i.state === 'running');
  const done = items.filter(i => i.state === 'done' && i.path);
  L.tile.querySelector('.badge').textContent = run.length || '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('download'); return; }
  const w = L.size === 'w', now = Date.now();
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  const paste = h('button', { class: 'fd-wb', 'aria-label': 'descarcă din clipboard', html: ic('paste', ''), onclick: e => { e.stopPropagation(); vibrate(10); dlFromClipboard(() => dlTile(L)); } });
  if (run.length) {
    const f = run[0], pct = Math.max(0, Math.min(100, Math.round(f.pct || 0)));
    let sp = 0; const p = dlPrev.get(f.id);
    if (p && f.size != null && now > p.t && f.size >= p.s) sp = (f.size - p.s) / ((now - p.t) / 1000);
    if (f.size != null) dlPrev.set(f.id, { s: f.size, t: now });
    const cancel = h('button', { class: 'fd-wb', 'aria-label': 'anulează descărcarea', html: ic('x', ''), onclick: async e => { e.stopPropagation(); vibrate(10); try { await api('/dl/cancel', { json: { id: f.id } }); toast('descărcarea a fost anulată'); } catch (err) { toast(err.message); } setTimeout(() => dlTile(L), 600); } });
    L.front.replaceChildren(
      h('div', { class: 'fd-hd' }, h('span', {}, run.length > 1 ? `${run.length} descărcări în curs` : 'se descarcă' + (sp > 1 ? ' · ' + size(sp) + '/s' : '')), cancel),
      h('div', { style: { fontSize: '14px', fontWeight: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 2px' } }, f.name || f.url || 'se pregătește…'),
      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '10px', padding: '2px' } }, h('div', { class: 'big', style: { fontSize: w ? '44px' : '38px' } }, pct + '%')),
      h('div', { class: 'bar', style: { margin: '2px 2px 6px' } }, h('i', { style: { width: pct + '%' } })));
    return;
  }
  const rows = done.slice(0, w ? 3 : 2).map(it => h('button', { class: 'fd-wr', 'aria-label': 'deschide ' + (it.name || 'fișier'), onclick: e => { e.stopPropagation(); vibrate(10); openFile(it.path, { name: it.name }); } },
    h('span', {}, it.name || 'fișier'), h('em', {}, it.t ? ago(it.t) : '')));
  L.front.replaceChildren(h('div', { class: 'fd-hd' }, h('span', {}, done.length ? 'ultimele descărcări' : 'lipește un link și descarci'), paste), ...rows);
}

// ============================================================
// 2) Citește mai târziu
// ============================================================
register({
  id: 'citeste', name: 'Citește mai târziu', icon: 'book', color: '#a20025',
  build(el, st) {
    st.items = []; st.pending = []; st.timer = 0; st.visible = false;
    const pgUnread = h('div', { class: 'rd-list' });
    const pgAll = h('div', { class: 'rd-list' });
    const wrapU = h('div', {}), wrapA = h('div', {});
    const pv = pivot('CITEȘTE MAI TÂRZIU', [{ title: 'necitite', el: wrapU }, { title: 'toate', el: wrapA }]);

    const markRead = async (it, done) => {
      try { await api('/read/mark', { json: { id: it.id, done } }); it.done = done; renderAll(); }
      catch (e) { toast(e.message); }
    };
    const delItem = async (it, files) => {
      if (files && !(await confirmBox('ștergi și fișierele?', 'Pagina salvată și PDF-ul se șterg definitiv.', 'șterge'))) return;
      try {
        await api('/read/delete', { json: { id: it.id, files } });
        st.items = st.items.filter(x => x !== it); renderAll(); toast('șters');
      } catch (e) { toast(e.message); }
    };

    // strat de citire: pagina salvată pe tot ecranul
    const openReader = it => layer((lay, close) => {
      const zoomNow = () => prefs.citeste_zoom || 100;
      const frame = h('iframe', { class: 'rd-frame', src: fileUrl(it.html), sandbox: 'allow-same-origin allow-popups', title: it.title || 'articol' });
      const wait = h('div', { class: 'rd-wait' }, dotsEl());
      const applyZoom = () => { try { const d = frame.contentDocument; if (d && d.documentElement) d.documentElement.style.zoom = zoomNow() / 100; } catch { /* fără acces */ } };
      const posKey = String(it.id);
      frame.addEventListener('load', () => {
        applyZoom(); wait.remove();
        try {   // reia de unde ai rămas
          const y = (prefs.citeste_pos || {})[posKey];
          if (y) frame.contentWindow.scrollTo(0, y);
        } catch { /* fără acces */ }
      });
      const savePos = () => {
        try {
          const w2 = frame.contentWindow, y = Math.round(w2.scrollY || 0), max = (w2.document.documentElement.scrollHeight || 1) - w2.innerHeight;
          prefs.citeste_pos = prefs.citeste_pos || {};
          if (y > 120 && y < max - 80) prefs.citeste_pos[posKey] = y; else delete prefs.citeste_pos[posKey];
          const ks = Object.keys(prefs.citeste_pos); if (ks.length > 80) delete prefs.citeste_pos[ks[0]];
          savePrefs();
        } catch { /* fără acces */ }
      };
      const _close = close; close = () => { savePos(); _close(); };
      const bar = appbar([
        { icon: 'back', label: 'închide', run: () => close() },
        { icon: 'check', label: 'gata citit', run: async () => { if (prefs.citeste_pos) delete prefs.citeste_pos[posKey]; await markRead(it, true); close(); } },
        { icon: 'file', label: 'pdf', run: () => (it.pdf ? window.open(fileUrl(it.pdf), '_blank') : toast('nu există pdf pentru articol')) },
        { icon: 'globe', label: 'original', run: () => (it.url ? window.open(it.url, '_blank', 'noopener') : null) },
        { icon: 'resize', label: 'mărime text', run: () => {
          const order = [100, 120, 140, 85];
          prefs.citeste_zoom = order[(order.indexOf(zoomNow()) + 1) % order.length];
          savePrefs(); applyZoom(); toast(`text ${prefs.citeste_zoom}%`);
        } },
      ]);
      bar.classList.add('mzb');
      lay.append(frame, wait, bar);
      if (!it.done) markRead(it, true);
    }, 'rd-reader');

    st.openById = id => { const it = st.items.find(x => String(x.id) === String(id)); if (it) openItem(it); };
    const openItem = it => {
      if (it.state === 'running') return;
      if (it.state === 'error') return sheet(it.title || it.url || 'articol', [
        { label: 'reîncearcă', run: async () => { try { await api('/read/delete', { json: { id: it.id, files: false } }); await api('/read/add', { json: { url: it.url } }); toast('se salvează din nou'); } catch (e) { toast(e.message); } load(); } },
        { label: 'șterge din listă', danger: true, run: () => delItem(it, false) }]);
      if (!it.html) return toast('pagina nu are o copie salvată');
      openReader(it);
    };
    const menuFor = it => [
      { label: it.done ? 'marchează necitit' : 'marchează citit', run: () => markRead(it, !it.done) },
      ...(it.pdf ? [{ label: 'deschide pdf', run: () => window.open(fileUrl(it.pdf), '_blank') }] : []),
      { label: 'șterge din listă', danger: true, run: () => delItem(it, false) },
      { label: 'șterge cu fișierele', danger: true, run: () => delItem(it, true) },
    ];

    const cardFor = it => {
      const pend = it.state === 'running';
      const err = it.state === 'error';
      const site = it.site || hostOf(it.url);
      const meta = pend ? dotsEl('dots-s')
        : err ? 'eroare: ' + (it.error || 'necunoscută')
          : [site, it.words ? `${minutesOf(it.words)} min de citit` : ''].filter(Boolean).join(' · ');
      const card = h('button', { class: 'rd-card' + (err ? ' err' : '') + (it.done ? ' done' : '') },
        it.done || pend ? null : h('span', { class: 'rd-bar' }),
        h('span', { class: 'rd-tx' },
          h('span', { class: 'rd-t' }, it.title || it.url || 'se salvează…'),
          h('span', { class: 'rd-m' }, meta),
          it.excerpt && !pend ? h('span', { class: 'rd-x' }, it.excerpt) : null));
      card.addEventListener('click', () => openItem(it));
      if (!pend) longPress(card, () => sheet(it.title || it.url || 'articol', menuFor(it)));
      return card;
    };
    const fill = (box, list) => {
      const sig = list.map(i => [i.id, i.state, i.done ? 1 : 0, i.title || ''].join('~')).join('|');
      if (box._sig === sig) return;
      box._sig = sig;
      box.innerHTML = '';
      if (!list.length) {
        box.append(emptyState({ icon: 'book', color: '#a20025', title: box === pgUnread ? 'totul e citit' : 'nimic salvat încă',
          text: box === pgUnread ? 'Nimic necitit acum. Articolele salvate apar aici, curate și fără reclame.' : 'Adaugă un link sau trimite unul din „partajare”; îl citești mai târziu, chiar și fără internet.',
          action: { label: 'adaugă un articol', run: askAdd } }));
        return;
      }
      for (const it of list) box.append(cardFor(it));
      anim.stagger(box);
    };
    const sumEl = h('div', { class: 'dl-sum' });
    const search = h('input', { class: 'field', type: 'search', placeholder: 'caută în articole…', autocomplete: 'off', style: { marginBottom: '10px' } });
    let q = '';
    search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); renderAll(true); });
    pgAll.parentNode;
    const renderAll = force => {
      const all = [...st.pending, ...st.items];
      const f = q ? all.filter(i => ((i.title || '') + ' ' + (i.url || '') + ' ' + (i.site || '') + ' ' + (i.excerpt || '')).toLowerCase().includes(q)) : all;
      if (force) { pgAll._sig = ''; pgUnread._sig = ''; }
      fill(pgAll, f);
      const un = all.filter(i => i.state === 'running' || !i.done);
      fill(pgUnread, un.filter(i => !q || f.includes(i)));
      const mins = st.items.filter(i => !i.done && i.state === 'done').reduce((a, i) => a + minutesOf(i.words), 0);
      sumEl.textContent = mins ? `${st.items.filter(i => !i.done && i.state === 'done').length} necitite · ~${mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min'} de citit` : '';
      sumEl.style.display = mins ? '' : 'none';
    };

    async function load(poll) {
      clearTimeout(st.timer); st.timer = 0;
      try { st.items = ((await api('/read')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0)); }
      catch (e) { if (!poll) toast(e.message); }
      renderAll();
      if (st.visible && st.items.some(i => i.state === 'running')) st.timer = setTimeout(() => load(true), 2000);
    }
    st.load = load;

    const addUrl = async raw => {
      const url = withScheme(raw.trim());
      const tmp = { id: 'tmp' + Date.now(), url, state: 'running' };
      st.pending.unshift(tmp); renderAll();
      try { await api('/read/add', { json: { url } }); }
      catch (e) { toast(e.message); }
      st.pending = st.pending.filter(p => p !== tmp);
      load();
    };
    const askAdd = async () => { const u = await ask('adresa articolului'); if (u) addUrl(u); };
    st.addUrl = addUrl;
    wrapU.append(sumEl, search, pgUnread); wrapA.append(pgAll);

    const bar = appbar([
      { icon: 'plus', label: 'adaugă', run: askAdd },
      { icon: 'refresh', label: 'reîncarcă', run: () => load() },
    ]);
    bar.classList.add('mzb');
    el.append(pv, bar);
  },
  show(el, st, arg) {
    st.visible = true;
    st.load().then(() => { if (arg && arg.open) st.openById(arg.open); });
    if (arg && arg.url) st.addUrl(arg.url);
  },
  hide(el, st) { st.visible = false; clearTimeout(st.timer); },
  kill(st) { st.visible = false; clearTimeout(st.timer); },
  live: rdTile,
});

async function rdTile(L) {
  const items = ((await api('/read')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0));
  const unread = items.filter(i => !i.done && i.state !== 'error');
  L.tile.querySelector('.badge').textContent = unread.length || '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('book'); return; }
  const w = L.size === 'w';
  const paste = h('button', { class: 'fd-wb', 'aria-label': 'salvează linkul din clipboard', html: ic('paste', ''), onclick: async e => {
    e.stopPropagation(); vibrate(10);
    try {
      const t = ((await navigator.clipboard.readText()) || '').trim();
      if (!/^(https?:\/\/|www\.)\S+$/i.test(t)) return toast('în clipboard nu e un link');
      await api('/read/add', { json: { url: withScheme(t) } }); toast('se salvează articolul…'); setTimeout(() => rdTile(L), 1500);
    } catch (err) { toast('nu pot citi clipboard-ul; adaugă din aplicație'); }
  } });
  const rows = unread.slice(0, w ? 3 : 2).map(it => h('button', { class: 'fd-wr', 'aria-label': 'citește ' + (it.title || ''), onclick: e => { e.stopPropagation(); vibrate(10); if (it.state === 'running') return toast('se salvează încă…'); openApp('citeste', { open: it.id }); } },
    h('span', {}, it.title || it.url || 'articol'), h('em', {}, it.words ? minutesOf(it.words) + ' min' : '')));
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  L.front.replaceChildren(h('div', { class: 'fd-hd' }, h('span', {}, unread.length ? `${unread.length} de citit` : 'totul e citit'), paste), ...rows);
}

// ============================================================
// 3) Primite
// ============================================================
register({
  id: 'primite', name: 'Primite', icon: 'inbox', color: '#00aba9',
  build(el, st) {
    st.items = []; st.loaded = false; st.flt = 'tot';
    const head = appHead('PRIMITE', 'partajat');
    const grid = h('div', { class: 'pr-grid' });
    st.grid = grid;

    const renderGrid = () => {
      grid.innerHTML = '';
      if (!st.items.length) {
        grid.append(h('div', { style: { gridColumn: '1 / -1' } }, emptyState({ icon: 'inbox', color: '#00aba9', title: 'nimic primit încă',
          text: 'Din orice aplicație a telefonului alege „Partajează” și apoi „Mozaic”. Linkurile, textele și pozele ajung aici.',
          action: { label: 'reîncarcă', run: () => load() } })));
        return;
      }
      const kindOfIt = it => (it.url ? 'linkuri' : (it.files || [])[0] ? (IMG_RE.test(it.files[0]) ? 'poze' : 'fișiere') : 'texte');
      const present = [...new Set(st.items.map(kindOfIt))];
      if (st.flt !== 'tot' && !present.includes(st.flt)) st.flt = 'tot';
      if (present.length > 1) grid.append(h('div', { class: 'fd-chips' }, ['tot', ...['linkuri', 'poze', 'fișiere', 'texte'].filter(k => present.includes(k))].map(k =>
        h('button', { class: st.flt === k ? 'on' : '', onclick: () => { st.flt = k; renderGrid(); } }, k))));
      let lastDay = '';
      const midnight = new Date().setHours(0, 0, 0, 0);
      for (const it of st.items.filter(i => st.flt === 'tot' || kindOfIt(i) === st.flt)) {
        const t = it.t || 0, day = t >= midnight ? 'azi' : t >= midnight - 864e5 ? 'ieri' : t >= midnight - 6 * 864e5 ? 'săptămâna asta' : 'mai demult';
        if (day !== lastDay) { lastDay = day; grid.append(h('div', { class: 'pr-day' }, day)); }
        grid.append(cardFor(it));
      }
      anim.stagger(grid);
    };

    async function load() {
      try {
        st.items = ((await api('/inbox')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0));
        st.loaded = true;
      } catch (e) { toast(e.message); }
      renderGrid();
    }
    st.load = load;

    const toClip = async text => { try { await api('/clip/add', { json: { text, from: 'telefon' } }); toast('trimis în buzunar'); } catch (e) { toast(e.message); } };
    const toTask = async title => {
      if (!title) return;
      try {
        const r = await fetch(fileUrl('/.mozaic/sarcini.json'), { cache: 'no-store' });
        const list = r.ok ? await r.json() : (r.status === 404 ? [] : null);
        if (!Array.isArray(list)) throw new Error('sarcinile nu s-au putut citi');
        list.push({ id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), titlu: title.trim(), prioritate: 'normală', termen: '', gata: false, categorie: '', note: '' });
        await api('/file?path=' + encodeURIComponent('/.mozaic/sarcini.json'), { method: 'PUT', body: JSON.stringify(list) });
        toast('adăugat la Sarcini');
      } catch (e) { toast(e.message); }
    };
    const removeItem = async (it, card) => {
      card.remove();
      st.items = st.items.filter(x => x.id !== it.id);
      if (!st.items.length) renderGrid();
      try { await api('/inbox/delete', { json: { id: it.id } }); }
      catch (e) { toast(e.message); load(); return; }
      undoToast('șters', async () => {
        try { await api('/inbox/add', { json: { title: it.title, text: it.text, url: it.url, files: it.files } }); }
        catch (e) { toast(e.message); }
        load();
      });
    };

    const cardFor = it => {
      const files = it.files || [];
      const f0 = files[0];
      let cls, kids;
      if (it.url) {
        cls = 'pr-card pr-link';
        kids = [h('span', { class: 'pr-dom' }, hostOf(it.url) || 'link'), h('span', { class: 'pr-t' }, it.title || it.url)];
      } else if (f0) {
        const nm = baseName(f0);
        cls = 'pr-card pr-file';
        kids = [
          IMG_RE.test(nm) ? h('img', { class: 'pr-img', src: fileUrl(f0), loading: 'lazy', alt: '' })
            : h('span', { class: 'pr-ico', html: ic(fileIcon(nm), '') }),
          h('span', { class: 'pr-t' }, nm + (files.length > 1 ? ` și încă ${files.length - 1}` : '')),
        ];
      } else {
        cls = 'pr-card pr-text';
        kids = [h('span', { class: 'pr-q' }, '“'), h('span', { class: 'pr-t pr-quote' }, (it.text || '').trim() || '(gol)')];
      }
      const card = h('div', { class: cls }, ...kids);

      const tap = () => {
        if (it.url) return sheet(it.title || hostOf(it.url) || it.url, [
          { label: 'deschide în browser', run: () => openApp('browser', it.url) },
          { label: 'deschide extern', run: () => window.open(it.url, '_blank', 'noopener') },
          { label: 'descarcă pe server', run: () => openApp('descarcari', { url: it.url }) },
          { label: 'citește mai târziu', run: () => openApp('citeste', { url: it.url }) },
          { label: 'copiază linkul', run: () => copyText(it.url) },
          { label: 'trimite în buzunar', run: () => toClip(it.url) },
          { label: 'fă o sarcină', run: () => toTask(it.title || it.url) },
        ]);
        if (files.length === 1) return openFile(f0, { name: baseName(f0) });
        if (files.length > 1) return sheet('fișiere', files.map(f => ({ label: baseName(f), run: () => openFile(f, { name: baseName(f) }) })));
        const txt = it.text || '';
        dialog((box, close) => {
          box.append(h('h3', {}, 'text primit'), h('div', { class: 'pr-full' }, txt), h('div', { class: 'row' },
            h('button', { class: 'btn acc', onclick: () => { copyText(txt); close(true); } }, 'copiază'),
            h('button', { class: 'btn', onclick: () => { toTask(txt.split('\n')[0].slice(0, 120)); close(true); } }, 'sarcină'),
            h('button', { class: 'btn', onclick: () => { toClip(txt); close(true); } }, 'buzunar'),
            h('button', { class: 'btn', onclick: () => close(null) }, 'închide')));
        });
      };

      // glisare spre stânga = ștergere
      let x0 = null, y0 = 0, dx = 0;
      card._moved = false;
      const slideAway = () => {
        card.style.transition = 'transform .24s ease-in, opacity .24s';
        card.style.transform = 'translateX(-115%)'; card.style.opacity = '0';
        setTimeout(() => removeItem(it, card), 240);
      };
      card.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        x0 = e.clientX; y0 = e.clientY; dx = 0; card._moved = false;
        card.style.transition = 'none';
      });
      card.addEventListener('pointermove', e => {
        if (x0 == null) return;
        const d = e.clientX - x0;
        if (!card._moved) {
          if (Math.abs(d) < 10) return;
          if (Math.abs(e.clientY - y0) > Math.abs(d)) { x0 = null; card.style.transition = ''; return; }
          card._moved = true;
          card.setPointerCapture?.(e.pointerId);
        }
        dx = Math.min(0, d);
        card.style.transform = `translateX(${dx}px)`;
      });
      const end = () => {
        if (x0 == null) return;
        x0 = null;
        if (!card._moved) { card.style.transition = ''; return; }
        card.style.transition = `transform .28s ${EASE}`;
        if (dx < -110) return slideAway();
        card.style.transform = ''; dx = 0;
      };
      card.addEventListener('pointerup', end);
      card.addEventListener('pointercancel', end);
      card.addEventListener('click', () => { if (!card._moved) tap(); });
      return card;
    };

    const clearAll = async () => {
      if (!st.items.length) return toast('nimic de golit');
      if (!(await confirmBox('golești tot?', `Se șterg cele ${st.items.length} elemente primite.`, 'golește'))) return;
      try { await api('/inbox/delete', { json: { all: true } }); st.items = []; renderGrid(); }
      catch (e) { toast(e.message); }
    };

    const bar = appbar([
      { icon: 'refresh', label: 'reîncarcă', run: () => load() },
      { icon: 'trash', label: 'golește', run: clearAll },
    ]);
    bar.classList.add('mzb');
    el.append(head.el, h('div', { class: 'app-body' }, grid), bar);
  },
  show(el, st) {
    if (!st.loaded) st.grid.replaceChildren(dotsEl());
    st.load();
  },
  live: prTile,
});

async function prTile(L) {
  const items = ((await api('/inbox')).items || []).sort((a, b) => (b.t || 0) - (a.t || 0));
  const day = Date.now() - 86400000;
  const recent = items.filter(i => (i.t || 0) >= day);
  L.tile.querySelector('.badge').textContent = recent.length || '';
  L.hasBack = false; L.tile.classList.remove('flip');
  if (L.size === 's') { L.front.style.cssText = ''; L.front.innerHTML = ic('inbox'); return; }
  const w = L.size === 'w';
  const rf = h('button', { class: 'fd-wb', 'aria-label': 'reîncarcă', html: ic('refresh', ''), onclick: e => { e.stopPropagation(); vibrate(10); rf.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 500 }); prTile(L); } });
  const act = it => {
    const f0 = (it.files || [])[0];
    if (it.url) return openApp('browser', it.url);
    if (f0) return openFile(f0, { name: baseName(f0) });
    copyText((it.text || '').trim());
  };
  const rows = items.slice(0, w ? 3 : 2).map(it => {
    const f0 = (it.files || [])[0];
    const what = it.url ? hostOf(it.url) || 'link' : f0 ? baseName(f0) : (it.text || '').trim().replace(/\s+/g, ' ');
    return h('button', { class: 'fd-wr', 'aria-label': 'deschide', onclick: e => { e.stopPropagation(); vibrate(10); act(it); } },
      h('span', {}, it.title && it.url ? it.title : what || 'element'), h('em', {}, it.t ? ago(it.t) : ''));
  });
  L.front.style.cssText = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';
  L.front.replaceChildren(h('div', { class: 'fd-hd' }, h('span', {}, items.length ? (recent.length ? `${recent.length} noi în 24 h` : `${items.length} primite`) : 'nimic primit încă'), rf), ...rows);
}

})();
