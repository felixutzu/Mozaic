'use strict';
// Aplicațiile create de Asistent: /Documents/Mozaic/aplicatii/<id>/index.html
// Rulează într-un iframe izolat (sandbox fără allow-same-origin): nu vede cookie-urile, API-ul sau fișierele.
// localStorage e simulat în iframe și salvat în date.json lângă aplicație.
(() => {
  P.creatie = P.creatie || '<rect x="3" y="3" width="18" height="18"/><path d="M8 9l-3 3 3 3M16 9l3 3-3 3M13.5 7l-3 10"/>';
  const DIR = '/Documents/Mozaic/aplicatii';
  const known = new Map(); // id -> meta
  const css = `
.cr-frame{flex:1;width:100%;border:0;background:#111;display:block}
.cr-bar{display:flex;align-items:center;gap:4px;padding:4px 6px;margin-top:30px;flex:none;border-bottom:1px solid var(--line)}
.cr-bar .t{flex:1;min-width:0;font-size:19px;font-weight:200;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:6px}
.cr-bar button{flex:none;height:44px;min-width:44px;background:none;border:0;color:var(--fg);display:grid;place-items:center;font-size:13px}
.cr-bar button svg{width:22px;height:22px}
.cr-wrap{flex:1;display:flex;flex-direction:column;min-height:0}`;
  document.head.append(h('style', {}, css));

  const fileTxt = async p => { const r = await fetch(fileUrl(p), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.text(); };
  const putFile = (p, body) => api('/file?path=' + encodeURIComponent(p), { method: 'PUT', body });

  // shim pus la începutul documentului: localStorage/sessionStorage în memorie, sincronizat cu părintele;
  // serviceWorker și caches (aruncă SecurityError în iframe fără allow-same-origin) devin înlocuitori inofensivi pentru aplicațiile tip PWA
  const shim = (id, data) => `<script>(function(){var D=${JSON.stringify(data).replace(/</g, '\\u003c')};
function mk(persist){var d=persist?D:{},H=function(k){return Object.prototype.hasOwnProperty.call(d,k)};
var A={getItem:function(k){k=String(k);return H(k)?d[k]:null},setItem:function(k,v){d[String(k)]=String(v);if(persist)sv()},
removeItem:function(k){delete d[String(k)];if(persist)sv()},clear:function(){for(var k in d)delete d[k];if(persist)sv()},key:function(i){return Object.keys(d)[i]||null}};
return new Proxy(d,{get:function(t,k){if(k==='length')return Object.keys(d).length;if(typeof k==='string'&&Object.prototype.hasOwnProperty.call(A,k))return A[k];return typeof k==='string'&&H(k)?d[k]:undefined},
set:function(t,k,v){d[k]=String(v);if(persist)sv();return true},deleteProperty:function(t,k){delete d[k];if(persist)sv();return true},
has:function(t,k){return k in A||H(k)},ownKeys:function(){return Reflect.ownKeys(d)},getOwnPropertyDescriptor:function(t,k){return H(k)?{value:d[k],enumerable:true,configurable:true,writable:true}:undefined}})}
var t=0;function sv(){clearTimeout(t);t=setTimeout(function(){parent.postMessage({mzApp:${JSON.stringify(id)},save:D},'*')},300)}
try{Object.defineProperty(window,'localStorage',{value:mk(true),configurable:true})}catch(e){}
try{Object.defineProperty(window,'sessionStorage',{value:mk(false),configurable:true})}catch(e){}
var P=function(v){return Promise.resolve(v)},R={scope:'',active:null,installing:null,waiting:null,update:function(){return P()},unregister:function(){return P(true)},showNotification:function(){return P()},getNotifications:function(){return P([])},addEventListener:function(){},removeEventListener:function(){}};
try{Object.defineProperty(navigator,'serviceWorker',{value:{register:function(){return P(R)},getRegistration:function(){return P(undefined)},getRegistrations:function(){return P([])},ready:P(R),controller:null,addEventListener:function(){},removeEventListener:function(){},startMessages:function(){}},configurable:true})}catch(e){}
var C={match:function(){return P(undefined)},matchAll:function(){return P([])},add:function(){return P()},addAll:function(){return P()},put:function(){return P()},delete:function(){return P(false)},keys:function(){return P([])}};
try{Object.defineProperty(window,'caches',{value:{open:function(){return P(C)},match:function(){return P(undefined)},has:function(){return P(false)},delete:function(){return P(false)},keys:function(){return P([])}},configurable:true})}catch(e){}
window.addEventListener('error',function(e){parent.postMessage({mzApp:${JSON.stringify(id)},err:String(e.message||e)+(e.lineno?' (linia '+e.lineno+')':'')},'*')});
})();</script>`;

  function inject(html, id, data) {
    const s = shim(id, data) + '<meta name="viewport" content="width=device-width,initial-scale=1">';
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + s);
    if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + '<head>' + s + '</head>');
    return s + html;
  }

  // mesaje de la aplicații (salvare date, erori)
  const errs = {};
  addEventListener('message', e => {
    const m = e.data; if (!m || typeof m !== 'object' || !m.mzApp || !known.has(m.mzApp)) return;
    const fr = document.querySelector('iframe[data-cr="' + CSS.escape(m.mzApp) + '"]');
    if (!fr || e.source !== fr.contentWindow) return;
    if (m.save && typeof m.save === 'object') {
      const body = JSON.stringify(m.save); if (body.length > 5e6) return;
      putFile(DIR + '/' + m.mzApp + '/date.json', body).catch(() => {});
    }
    if (m.err) (errs[m.mzApp] ||= []).push(String(m.err).slice(0, 200));
  });

  async function load(el, id) {
    const fr = el.querySelector('iframe');
    let html, data = {};
    try { html = await fileTxt(DIR + '/' + id + '/index.html'); } catch { fr.srcdoc = '<p style="color:#ccc;font:16px sans-serif;padding:20px">Aplicația nu mai există.</p>'; return; }
    try { data = JSON.parse(await fileTxt(DIR + '/' + id + '/date.json')); } catch {}
    errs[id] = [];
    fr.srcdoc = inject(html, id, data);
  }

  function regOne(meta) {
    const id = meta.id, aid = 'cr-' + id;
    known.set(id, meta);
    const color = meta.culoare || '#1ba1e2';
    register({
      id: aid, name: meta.nume || id, icon: 'creatie', color, creatie: true, hidden: !!meta.ciorna,
      build(el, st) {
        const t = h('div', { class: 't' }, meta.nume);
        const fr = h('iframe', { class: 'cr-frame', 'data-cr': id, sandbox: 'allow-scripts allow-forms allow-modals allow-popups allow-downloads allow-pointer-lock', allow: 'fullscreen; clipboard-write; autoplay' });
        st.title = t;
        el.append(h('div', { class: 'cr-wrap' },
          h('div', { class: 'cr-bar' }, t,
            h('button', { 'aria-label': 'reîncarcă', onclick: () => load(el, id), html: ic('redo', '') }),
            h('button', { 'aria-label': 'îmbunătățește cu asistentul', onclick: () => improve(id), html: ic('spark', '') }),
            h('button', { 'aria-label': 'mai multe', onclick: () => menu(id), html: ic('more', '') })),
          fr));
        load(el, id);
      },
      show(el, st, arg) { const m = known.get(id); if (m && st.title) st.title.textContent = m.nume; if (arg && arg.reload) load(el, id); },
    });
  }

  function improve(id) {
    const m = known.get(id) || {};
    const er = (errs[id] || []).slice(-3);
    const txt = 'Îmbunătățește aplicația „' + (m.nume || id) + '” (id ' + id + '): ' + (er.length ? '\n\nAre erori: ' + er.join('; ') + '\n\n' : '');
    openApp('asistent', { text: txt });
  }

  function menu(id) {
    const m = known.get(id) || {};
    sheet(m.nume || id, [
      { label: 'îmbunătățește cu asistentul', run: () => improve(id) },
      { label: 'redenumește', run: async () => {
        const n = await ask('numele aplicației', m.nume || ''); if (!n) return;
        m.nume = n.slice(0, 40); await putFile(DIR + '/' + id + '/app.json', JSON.stringify({ ...m, id: undefined })).catch(() => {});
        await reload(); } },
      { label: 'despre', run: () => toast((m.descriere || 'fără descriere') + ' · v' + (m.versiune || 1) + (m.model ? ' · făcută cu ' + m.model : ''), 5000) },
      { label: 'șterge aplicația', run: async () => {
        if (!await confirmBox('ștergi „' + (m.nume || id) + '”?', 'Se mută la coșul de gunoi, cu tot cu datele ei.', 'șterge')) return;
        await api('/delete', { json: { path: DIR + '/' + id } }).catch(() => {});
        killApp('cr-' + id); delete APPS['cr-' + id]; known.delete(id);
        try { if ((prefs.tiles || []).some(x => x.id === 'cr-' + id)) { prefs.tiles = prefs.tiles.filter(x => x.id !== 'cr-' + id); savePrefs(); buildStart(); } } catch {}
        try { buildAppList?.(); } catch {}
        toast('aplicație ștearsă');
      } },
    ]);
  }

  async function reload() {
    let r; try { r = await api('/asistent/aplicatii'); } catch { return []; }
    for (const a of r.apps || []) regOne(a);
    // ciornele Fabricii nu stau pe start (se încearcă din Fabrica până sunt publicate)
    try { const dr = new Set((r.apps || []).filter(a => a.ciorna).map(a => 'cr-' + a.id)); if (dr.size && (prefs.tiles || []).some(x => dr.has(x.id))) { prefs.tiles = prefs.tiles.filter(x => !dr.has(x.id)); savePrefs(); } } catch {}
    try { buildAppList(); } catch {}
    try { if ((prefs.tiles || []).some(x => /^cr-/.test(x.id)) && !document.querySelector('#tiles.edit')) buildStart(); } catch {}
    return r.apps || [];
  }

  // apelat de Asistent după ce a creat / modificat o aplicație
  async function created(id, isNew) {
    await reload();
    const aid = 'cr-' + id;
    if (isNew) {
      try {
        const base = prefs.tiles || tileList();
        if (!base.some(x => x.id === aid)) { prefs.tiles = [{ id: aid, size: 'm' }, ...base]; savePrefs(); buildStart(); }
      } catch {}
    }
    if (running.has(aid)) openApp(aid, { reload: true }); else openApp(aid);
  }

  window.MZCreatii = { reload, created, list: () => [...known.values()] };
  const boot = () => { if (window.ME) reload(); else setTimeout(boot, 1500); };
  setTimeout(boot, 800);
})();
