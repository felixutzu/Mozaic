// Stupul Mozaic — partea din browser:
//  1. fiecare dispozitiv deschis cu contul proprietarului își trimite starea la ~10 s (memorie, nuclee, baterie, spațiu, rețea, lag);
//  2. aplicația „Stup”: dispozitivele live, recomandările regulilor și „judecătorul” (LLM-ul local de pe server).
(() => {
  'use strict';
  const DEV_KEY = 'mz-dev-id';
  let devId = localStorage.getItem(DEV_KEY);
  if (!devId || !/^[a-z0-9-]{8,40}$/.test(devId)) { devId = 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem(DEV_KEY, devId); }
  window.MZ_DEVICE_ID = devId;

  // ---------- măsurători locale ----------
  // întârzierea buclei de evenimente: cât de „ocupat” e dispozitivul acum
  const lags = [];
  let lastTick = performance.now();
  setInterval(() => { const now = performance.now(); lags.push(Math.max(0, now - lastTick - 500)); if (lags.length > 12) lags.shift(); lastTick = now; }, 500);
  const lagNow = () => (document.hidden || !lags.length ? null : Math.round(lags.reduce((a, b) => a + b, 0) / lags.length));
  // test scurt de putere (o singură dată pe sesiune, când pagina e liniștită): mai mare = mai rapid
  let perf = +sessionStorage.getItem('mz-perf') || 0;
  function bench() {
    if (perf || document.hidden) return;
    let best = Infinity;
    for (let r = 0; r < 3; r++) {
      const t0 = performance.now(); let x = 0;
      for (let i = 1; i < 1500000; i++) x += Math.sqrt(i) * Math.sin(i);
      best = Math.min(best, performance.now() - t0 + (x > 1e300 ? 1 : 0));
    }
    perf = Math.max(1, Math.round(1500 / best)); sessionStorage.setItem('mz-perf', perf);
  }
  let uaInfo = null;
  async function info() {
    if (uaInfo) return uaInfo;
    const ua = navigator.userAgent, d = navigator.userAgentData;
    let platform = d?.platform || (/Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '');
    let model = '';
    try { if (d?.getHighEntropyValues) model = (await d.getHighEntropyValues(['model'])).model || ''; } catch { /* nu se poate */ }
    if (!model && /iPhone/.test(ua)) model = 'iPhone'; if (!model && /iPad/.test(ua)) model = 'iPad';
    const brand = d?.brands?.find(b => !/Not|Chromium/i.test(b.brand))?.brand;
    const browser = brand ? brand.replace('Google ', '') : /Firefox\//.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
    const mobile = d ? !!d.mobile : /Mobi|Android|iPhone|iPad/.test(ua);
    return (uaInfo = { platform, model, browser, mobile });
  }
  let batt = null;
  try { navigator.getBattery?.().then(b => { batt = b; }); } catch { /* fără baterie */ }
  async function state() {
    const u = await info();
    let storage = null;
    try { const e = await navigator.storage?.estimate?.(); if (e) storage = { usage: e.usage || 0, quota: e.quota || 0 }; } catch { /* ok */ }
    const c = navigator.connection;
    const pm = performance.memory;
    return {
      id: devId, ...u,
      cores: navigator.hardwareConcurrency || null, mem: navigator.deviceMemory || null,
      heap: pm ? { used: pm.usedJSHeapSize, limit: pm.jsHeapSizeLimit } : null,
      storage, battery: batt ? { level: batt.level, charging: batt.charging } : null,
      net: c ? { type: c.effectiveType || c.type || '', down: c.downlink ?? null, rtt: c.rtt ?? null, save: !!c.saveData } : null,
      screen: `${screen.width}×${screen.height}`, lag: lagNow(), perf: perf || null,
      app: typeof current !== 'undefined' && current?.app ? current.app.name : '', visible: !document.hidden,
      style: document.documentElement.getAttribute('data-ui-style') || 'classic',
    };
  }
  const isOwner = () => typeof unlocked !== 'undefined' && unlocked && window.ME?.role === 'admin';
  let beatT = 0, myName = '';
  async function beat() {
    clearTimeout(beatT);
    beatT = setTimeout(beat, document.hidden ? 30000 : 10000);
    if (!isOwner()) return;
    try {
      const r = await api('/stup/beat', { json: await state() });
      myName = r.name || myName;
      if (!prefs.stupPin) { // prima dată: placa Stup apare pe ecranul de start
        prefs.stupPin = true;
        const list = tileList();
        if (!list.some(t => t.id === 'stup')) { list.splice(1, 0, { id: 'stup', size: 'm' }); prefs.tiles = list; }
        savePrefs(); if (typeof tilesBuilt !== 'undefined' && tilesBuilt) buildStart();
      }
    } catch { /* încercăm din nou la următorul semnal */ }
  }
  setTimeout(() => { bench(); beat(); }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(beat, 300); });

  // ---------- aplicația ----------
  P.stup = '<path d="M7 3h4l2 3.5-2 3.5H7L5 6.5z"/><path d="M13 9h4l2 3.5-2 3.5h-4l-2-3.5z"/><path d="M7 15h4l2 3.5-2 3.5H7l-2-3.5z"/>';
  if (Array.isArray(ADMIN_APPS)) ADMIN_APPS.push('stup');
  const pct = (a, b) => (b ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0);
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 45 ? 'acum' : s < 3600 ? 'acum ' + Math.round(s / 60) + ' min' : s < 86400 ? 'acum ' + Math.round(s / 3600) + ' h' : 'acum ' + Math.round(s / 86400) + ' zile'; };
  const bar = (label, v, txt, warn) => h('div', { class: 'stp-bar' + (warn ? ' warn' : '') }, h('div', { class: 'k' }, h('span', {}, label), h('span', {}, txt)), h('div', { class: 'b' }, h('i', { style: { width: v + '%' } })));

  document.head.append(h('style', {}, `
.stp-card { position: relative; background: var(--panel); padding: 12px 14px; margin-bottom: 8px; border-left: 4px solid var(--line); display: block; width: 100%; text-align: left; }
.stp-card.on { border-left-color: var(--accent); }
.stp-card.srv { border-left-color: #f0a30a; }
.stp-card .hd { display: flex; align-items: center; gap: 10px; }
.stp-card .hd svg { width: 26px; height: 26px; flex: none; color: var(--accent); }
.stp-card.srv .hd svg { color: #f0a30a; }
.stp-card .nm { font-size: 19px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stp-card .st { font-size: 12px; color: var(--sub); white-space: nowrap; }
.stp-card .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #666; margin-right: 5px; vertical-align: 1px; }
.stp-card.on .dot, .stp-card.srv .dot { background: #3ccf4e; box-shadow: 0 0 6px #3ccf4e; }
.stp-card .me { font-size: 11px; background: var(--accent); color: #fff; padding: 1px 6px; margin-left: 6px; vertical-align: 3px; }
.stp-card .ln { font-size: 13px; color: var(--sub); margin: 6px 0 2px; line-height: 1.4; }
.stp-card .wr { font-size: 13px; color: #ff6b5a; margin-top: 6px; }
.stp-bars { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin-top: 8px; }
.stp-bar .k { display: flex; justify-content: space-between; font-size: 12px; color: var(--sub); }
.stp-bar .b { height: 5px; background: color-mix(in srgb, var(--fg) 12%, transparent); margin-top: 3px; overflow: hidden; }
.stp-bar .b i { display: block; height: 100%; background: var(--accent); transition: width .6s cubic-bezier(.2,.8,.2,1); }
.stp-bar.warn .b i { background: #ff5a3c; }
.stp-sum { display: flex; gap: 18px; margin: 2px 0 12px; }
.stp-sum div { font-size: 13px; color: var(--sub); } .stp-sum b { display: block; font-size: 34px; font-weight: 300; color: var(--fg); line-height: 1.1; }
.stp-plan { padding: 10px 0; border-bottom: 1px solid var(--line); } .stp-plan .t { font-size: 13px; color: var(--sub); } .stp-plan .w { font-size: 19px; margin: 2px 0; } .stp-plan .y { font-size: 13px; color: var(--sub); line-height: 1.4; }
.stp-note { font-size: 14px; color: #ff6b5a; padding: 6px 0; line-height: 1.4; }
.stp-llm { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--sub); padding: 0 0 8px; flex-wrap: wrap; }
.stp-llm .dot { width: 8px; height: 8px; border-radius: 50%; background: #666; }
.stp-llm.up .dot { background: #3ccf4e; box-shadow: 0 0 6px #3ccf4e; }
.stp-llm button { margin-left: auto; font-size: 13px; color: var(--accent); padding: 6px 4px; }
.stp-chips { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 8px; scrollbar-width: none; flex: none; }
.stp-chips button { flex: none; font-size: 13px; padding: 7px 10px; border: 1px solid var(--line); white-space: nowrap; }
.stp-chips button:active { background: var(--accent); color: #fff; border-color: var(--accent); }
.stp-chat { flex: 1; overflow-y: auto; min-height: 0; }
.stp-msg { margin: 8px 0; line-height: 1.45; font-size: 16px; white-space: pre-wrap; word-break: break-word; }
.stp-msg.u { color: var(--accent); font-size: 15px; }
.stp-msg.a { padding-left: 10px; border-left: 2px solid var(--line); }
.stp-msg .meta { display: block; font-size: 11px; color: var(--sub); margin-top: 4px; }
.stp-compose { display: flex; gap: 8px; padding-top: 8px; flex: none; }
.stp-compose .field { flex: 1; min-height: 44px; }
.stp-judge { display: flex; flex-direction: column; height: 100%; }
html[data-ui-style="fluent"]:not(.v2) .stp-card { border-radius: 8px; border: 1px solid var(--fl-edge); border-left-width: 4px; box-shadow: 0 2px 8px rgba(0,0,0,.12); }
html[data-ui-style="fluent"]:not(.v2) .stp-bar .b, html[data-ui-style="fluent"]:not(.v2) .stp-bar .b i { border-radius: 3px; }
html[data-ui-style="fluent"]:not(.v2) .stp-chips button { border-radius: 999px; }
html[data-ui-style="fluent"]:not(.v2) .stp-card .me { border-radius: 4px; }
`));

  function devCard(d, onTap) {
    const srv = d.kind === 'server';
    const icon = srv ? 'server' in P ? 'server' : 'monitor' : d.mobile ? ('phone' in P ? 'phone' : 'stup') : 'monitor';
    const status = srv ? 'mereu pornit' : d.online ? 'online' : 'văzut ' + ago(d.t);
    const card = h('button', { class: 'stp-card' + (srv ? ' srv' : d.online ? ' on' : ''), onclick: () => onTap(d) },
      h('div', { class: 'hd', html: ic(icon, '') }, h('div', { class: 'nm' }, d.name, d.self ? h('span', { class: 'me' }, 'acesta') : null),
        h('div', { class: 'st' }, h('span', { class: 'dot' }), status)));
    const ln = [];
    const bars = h('div', { class: 'stp-bars' });
    if (srv) {
      ln.push(d.cores + ' nuclee', 'încărcare ' + d.load.join(' / '));
      if (d.cpu != null) bars.append(bar('procesor', Math.round(d.cpu), Math.round(d.cpu) + '%', d.cpu > 85));
      const used = d.mem.total - d.mem.avail; bars.append(bar('memorie', pct(used, d.mem.total), size(used) + ' / ' + size(d.mem.total), d.mem.avail / d.mem.total < 0.12));
      if (d.disk) bars.append(bar('disc', pct(d.disk.total - d.disk.free, d.disk.total), size(d.disk.free) + ' liber', d.disk.free / d.disk.total < 0.1));
      ln.push('LLM: ' + (d.llm.container === 'running' ? 'pornit' + (d.llm.mem ? ' · ' + d.llm.mem.split(' / ')[0] : '') : d.llm.container));
    } else {
      ln.push([d.platform, d.browser].filter(Boolean).join(' · ') || 'browser');
      if (d.cores) ln.push(d.cores + ' nuclee'); if (d.mem) ln.push('~' + d.mem + ' GB RAM');
      if (d.screen) ln.push(d.screen);
      if (d.online && d.app) ln.push('în: ' + d.app);
      if (d.battery) bars.append(bar(d.battery.charging ? 'baterie ⚡' : 'baterie', Math.round(d.battery.level * 100), Math.round(d.battery.level * 100) + '%', !d.battery.charging && d.battery.level < 0.15));
      if (d.storage?.quota) bars.append(bar('spațiu browser', pct(d.storage.usage, d.storage.quota), size(d.storage.usage) + ' / ' + size(d.storage.quota), d.storage.usage / d.storage.quota > 0.9));
      if (d.heap?.limit) bars.append(bar('memorie JS', pct(d.heap.used, d.heap.limit), size(d.heap.used), d.heap.used / d.heap.limit > 0.85));
      if (d.online && d.lag != null) bars.append(bar('ocupat', Math.min(100, Math.round(d.lag / 2)), d.lag + ' ms', d.lag > 120));
      if (d.score != null && d.online) ln.push('scor ' + d.score);
    }
    card.append(h('div', { class: 'ln' }, ln.join(' · ')));
    if (bars.childElementCount) card.append(bars);
    if (d.warn?.length) card.append(h('div', { class: 'wr' }, '⚠ ' + d.warn.join(' · ')));
    return card;
  }

  register({
    id: 'stup', name: 'Stup', icon: 'stup', color: '#c77c02',
    build(el, st) {
      st.devs = h('div', {}); st.sum = h('div', { class: 'stp-sum' });
      const devPage = h('div', {}, st.sum, st.devs);
      st.planBox = h('div', {});
      const rulesPage = h('div', {}, h('p', { class: 'sub', style: { lineHeight: 1.5, margin: '0 0 6px' } },
        'Regulile decid unde merge fiecare fel de muncă, după memorie, procesor, baterie și dacă dispozitivul e online. Judecătorul (LLM-ul) doar explică și răspunde la întrebări.'), st.planBox);
      // judecătorul
      st.llmLine = h('div', { class: 'stp-llm' });
      st.chat = h('div', { class: 'stp-chat' });
      st.hist = [];
      const input = h('input', { class: 'field', placeholder: 'întreabă stupul…', enterkeyhint: 'send', onkeydown: e => { if (e.key === 'Enter') send(); } });
      const sendB = h('button', { class: 'round', 'aria-label': 'trimite', html: ic('send' in P ? 'send' : 'fwd', ''), onclick: () => send() });
      const chips = h('div', { class: 'stp-chips' }, ...['care dispozitiv e cel mai potrivit acum?', 'ce probleme are stupul?', 'unde rulez o conversie video?', 'pot închide ceva ca să eliberez memorie?']
        .map(q => h('button', { onclick: () => send(q) }, q)));
      const judgePage = h('div', { class: 'stp-judge' }, st.llmLine, chips, st.chat, h('div', { class: 'stp-compose' }, input, sendB));
      st.chat.append(h('div', { class: 'stp-msg a' }, 'Sunt judecătorul stupului: un model mic care rulează pe server. Văd ce dispozitive sunt conectate și cât de încărcate sunt. Întreabă-mă unde să rulezi ceva.'));
      async function send(q) {
        q = (q ?? input.value).trim(); if (!q || st.busy) return;
        input.value = ''; st.busy = true;
        const um = h('div', { class: 'stp-msg u' }, q); st.chat.append(um);
        const am = h('div', { class: 'stp-msg a' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
        st.chat.append(am); st.chat.scrollTop = 1e9; window.anim?.pop?.(um);
        let text = '', meta = '';
        try {
          const r = await fetch('/api/stup/intreaba?id=' + devId, { method: 'POST', headers: { 'x-mozaic': '1', 'content-type': 'application/json' }, body: JSON.stringify({ q, history: st.hist }) });
          if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'eroare ' + r.status); }
          const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
          for (;;) {
            const { done, value } = await rd.read(); if (done) break;
            buf += dec.decode(value, { stream: true }); let i;
            while ((i = buf.indexOf('\n\n')) >= 0) {
              const line = buf.slice(0, i); buf = buf.slice(i + 2);
              if (!line.startsWith('data: ')) continue;
              const m = JSON.parse(line.slice(6));
              if (m.t === 'delta') { text += m.text; am.textContent = text; st.chat.scrollTop = 1e9; }
              if (m.t === 'error') throw new Error(m.error);
              if (m.t === 'done') meta = `${(m.ms / 1000).toFixed(1)} s · ${m.tokens} bucăți de text`;
            }
          }
          if (!text) am.textContent = '(fără răspuns)';
          am.append(h('span', { class: 'meta' }, meta));
          st.hist.push({ role: 'user', content: q }, { role: 'assistant', content: text }); st.hist = st.hist.slice(-6);
        } catch (e) { am.textContent = '⚠ ' + e.message; window.anim?.shake?.(am); }
        st.busy = false; refresh();
      }
      el.append(pivot('STUP', [
        { title: 'dispozitive', el: devPage },
        { title: 'judecător', el: judgePage, onShow: () => setTimeout(() => (st.chat.scrollTop = 1e9), 50) },
        { title: 'reguli', el: rulesPage },
      ]));
      st.tap = d => {
        if (d.kind === 'server') return toast('serverul: ' + (d.warn.length ? d.warn.join(', ') : 'totul e în regulă'));
        sheet(d.name, [
          { label: 'redenumește', run: async () => { const n = await ask('nume pentru dispozitiv', d.name); if (n == null) return; await api('/stup/nume', { json: { id: d.id, name: n } }); refresh(); } },
          { label: 'scoate din listă', danger: true, run: async () => { if (d.self) return toast('acesta e dispozitivul curent; va apărea din nou'); await api('/stup/uita', { json: { id: d.id } }); refresh(); } },
        ]);
      };
      async function refresh() {
        let s; try { s = await api('/stup?id=' + devId); } catch (e) { st.devs.replaceChildren(h('div', { class: 'empty' }, e.message)); return; }
        st.last = s;
        const on = s.devices.filter(d => d.kind !== 'server' && d.online).length, all = s.devices.length - 1;
        const first = !st.devs.childElementCount;
        st.sum.replaceChildren(h('div', {}, h('b', {}, String(on + 1)), 'online acum'), h('div', {}, h('b', {}, String(all + 1)), 'în stup'), h('div', {}, h('b', {}, String(s.notes.length)), 'avertismente'));
        st.devs.replaceChildren(...s.devices.map(d => devCard(d, st.tap)));
        if (first) window.anim?.stagger?.(st.devs);
        st.planBox.replaceChildren(...s.plan.map(p => h('div', { class: 'stp-plan' }, h('div', { class: 't' }, p.task), h('div', { class: 'w' }, p.where), h('div', { class: 'y' }, p.why))),
          ...(s.notes.length ? [h('h4', {}, 'atenție'), ...s.notes.map(n => h('div', { class: 'stp-note' }, '⚠ ' + n))] : []));
        const L = s.llm, srv = s.devices[0];
        st.llmLine.className = 'stp-llm' + (L.up ? ' up' : '');
        st.llmLine.replaceChildren(h('span', { class: 'dot' }),
          h('span', {}, L.up ? `judecător pornit · ${L.model}${L.tps ? ' · ' + L.tps + ' cuvinte/s' : ''}${srv.llm.mem ? ' · ' + srv.llm.mem.split(' / ')[0] : ''}` : 'judecătorul e oprit' + (srv.llm.container === 'running' ? ' (pornește…)' : '')),
          h('button', { onclick: async () => {
            const action = L.up ? 'stop' : 'start';
            if (action === 'stop' && !(await confirmBox('oprești judecătorul?', 'Eliberează ~1,5–3 GB de memorie pe server. Îl poți porni oricând de aici.', 'opresc'))) return;
            try { await api('/stup/llm', { json: { action } }); toast(action === 'stop' ? 'se oprește în ~1 minut' : 'pornește în ~1 minut'); } catch (e) { toast(e.message); }
          } }, L.up ? 'oprește' : 'pornește'));
      }
      st.refresh = refresh;
    },
    show(el, st) { st.refresh(); clearInterval(st.timer); st.timer = setInterval(() => { if (!document.hidden) st.refresh(); }, 4000); beat(); },
    hide(el, st) { clearInterval(st.timer); },
    kill(st) { clearInterval(st.timer); },
    async live(L) {
      let s; try { s = await api('/stup?id=' + devId); } catch { return; }
      const on = s.devices.filter(d => d.kind !== 'server' && d.online).length + 1;
      const srv = s.devices[0];
      const b = L.tile.querySelector('.badge'); if (b) b.textContent = s.notes.length ? '!' : '';
      if (L.size === 's') { L.front.innerHTML = ic('stup'); return; }
      const used = srv.mem.total - srv.mem.avail;
      L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: '0', padding: '10px 10px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } },
        h('div', { class: 'big' }, String(on)), h('div', { class: 'small' }, on === 1 ? 'dispozitiv online' : 'dispozitive online'),
        h('div', { class: 'small', style: { marginTop: '6px' } }, 'server: CPU ' + Math.round(srv.cpu ?? 0) + '% · RAM ' + pct(used, srv.mem.total) + '%'),
        h('div', { class: 'bar' }, h('i', { style: { width: pct(used, srv.mem.total) + '%' } })),
        h('div', { class: 'small' }, s.llm.up ? 'judecător pornit' : 'judecător oprit')));
    },
  });
})();
