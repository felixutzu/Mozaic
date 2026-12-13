'use strict';
// Mozaic — Mesaje: chat în timp real între profiluri, deschis din bara de sus peste orice aplicație,
// banner cu „răspunde” direct, notificări de sistem, mod silențios / nu deranja.
// Expune window.mzLive pentru aplicațiile în timp real (jocuri cu prietenii, vizionare împreună):
//   mzLive.on(type, fn) · mzLive.join(room) · mzLive.send(room, data, to?) · mzLive.leave(room) · mzLive.invite(to, app, room, text)
(() => {
P.chat = '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>';
P.send = '<path d="M4 12l16-8-6 16-2-7z"/><path d="M12 13l8-9"/>';
P.mzclip = '<path d="M16 7l-7 7a2 2 0 0 0 3 3l7-7a4 4 0 0 0-6-6l-7 7a6 6 0 0 0 8 8l6-6"/>';
P.mute = '<path d="M6 9h3l4-4v14l-4-4H6z"/><path d="M17 9l4 6M21 9l-4 6"/>';
P.bellOff = '<path d="M6 16V11a6 6 0 0 1 9-5M18 11v5l2 2H8M10 20h4M4 4l16 16"/>';
P.users = '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 2 5 5"/>';

const S = { me: null, admin: false, enabled: true, people: [], convs: [], unread: 0, handlers: {}, es: null, open: null, typing: {} };
const lc = s => String(s || '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hhmm = t => new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
const dayOf = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return 'azi'; if (d.toDateString() === new Date(n - 864e5).toDateString()) return 'ieri'; return d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }); };
const initial = n => (String(n || '?').trim()[0] || '?').toUpperCase();
const COLORS = ['#1ba1e2', '#a4c400', '#d80073', '#fa6800', '#6a00ff', '#00aba9', '#e51400', '#825a2c', '#0050ef', '#60a917'];
const colorOf = id => COLORS[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];
const avatar = (id, name, on) => h('span', { class: 'mz-av', style: { background: colorOf(id) } }, initial(name), on ? h('i', { class: 'on' }) : null);
const fire = (type, ev) => (S.handlers[type] || []).forEach(f => { try { f(ev); } catch (e) { console.error(e); } });

// ---------------------------------------------------------------- legătura în timp real
function connect() {
  if (S.es) return;
  const es = new EventSource('/api/mesaje/stream');
  S.es = es;
  es.onmessage = e => { let ev; try { ev = JSON.parse(e.data); } catch { return; } onEvent(ev); };
  es.onerror = () => { if (es.readyState === 2) { S.es = null; setTimeout(() => unlocked && connect(), 5000); } };
}
function onEvent(ev) {
  if (ev.type === 'hello') { S.me = ev.me; S.admin = ev.admin; S.enabled = ev.enabled; refreshList(); }
  else if (ev.type === 'msg') {
    if (!ev.mod && lc(ev.msg.from) !== S.me) {
      const viewing = S.open && S.open.conv === ev.conv && S.open.visible();
      if (!viewing) { bump(ev.conv, 1); notifyMsg(ev); }
    }
    refreshListSoon();
  } else if (ev.type === 'presence') { const p = S.people.find(x => x.id === ev.user); if (p) p.online = ev.online; }
  else if (ev.type === 'setari') { S.enabled = ev.enabled; toast(ev.enabled ? 'mesajele au fost pornite' : 'administratorul a oprit mesajele pentru profilul tău'); }
  else if (ev.type === 'invite') inviteBanner(ev);
  fire(ev.type, ev);
}
let lsT = 0;
const refreshListSoon = () => { clearTimeout(lsT); lsT = setTimeout(refreshList, 400); };
async function refreshList() {
  try {
    const [l, o] = await Promise.all([api('/mesaje/lista'), api('/mesaje/oameni')]);
    S.convs = l.list; S.unread = l.unread; S.enabled = l.enabled; S.admin = l.admin; S.setari = l.setari; S.people = o.people;
    badge(); fire('list', S);
  } catch { /* offline */ }
}
function bump(conv, n) { const c = S.convs.find(x => x.id === conv); if (c) c.unread += n; S.unread += n; badge(); }
function badge() {
  const n = S.unread;
  btn.querySelector('b').textContent = n > 99 ? '99+' : n || '';
  btn.classList.toggle('has', n > 0);
  if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

// ---------------------------------------------------------------- notificări
const quiet = () => !!prefs.msgMute || !!prefs.dnd;
function notifyMsg(ev) {
  const from = ev.msg.name || ev.msg.from;
  const title = ev.group ? `${from} · ${ev.convName || 'toți'}` : from;
  const body = ev.msg.text || '📎 ' + (ev.msg.file?.name || 'fișier');
  if (document.hidden) {
    if (quiet() || !('Notification' in window) || Notification.permission !== 'granted') return;
    navigator.serviceWorker?.ready.then(r => r.showNotification(title, { body, tag: 'msg-' + ev.conv, renotify: true, icon: '/icon-192.png', badge: '/icon-192.png',
      data: { url: '/#mesaje:' + ev.conv }, actions: [{ action: 'reply', title: 'răspunde' }], vibrate: [60, 40, 60] })).catch(() => {});
    return;
  }
  if (quiet()) return;
  replyBanner(title, body, ev.conv, ev.msg.from);
}
let bannerEl = null;
function replyBanner(title, body, conv, from) {
  bannerEl?.remove();
  vibrate?.([30, 40, 30]); sfx?.('tap');
  const inp = h('input', { class: 'mzb-in', placeholder: 'scrie un răspuns…', enterkeyhint: 'send' });
  const send = async () => {
    const t = inp.value.trim(); if (!t) return;
    inp.disabled = true;
    try { await api('/mesaje/trimite', { json: { id: conv, text: t } }); api('/mesaje/citit', { json: { id: conv } }).catch(() => {}); const c = S.convs.find(x => x.id === conv); if (c) { S.unread -= c.unread; c.unread = 0; badge(); } close(); toast('trimis'); }
    catch (e) { inp.disabled = false; toast(e.message); }
  };
  let hideT = 0;
  const close = () => { clearTimeout(hideT); b.classList.add('bye'); setTimeout(() => b.remove(), 250); if (bannerEl === b) bannerEl = null; };
  const row = h('div', { class: 'mzb-reply' }, inp, h('button', { class: 'mzb-send', 'aria-label': 'trimite', html: ic('send', ''), onclick: e => { e.stopPropagation(); send(); } }));
  const b = h('div', { class: 'mzb' },
    h('div', { class: 'mzb-top', onclick: () => { close(); openChat(conv); } }, avatar(from, title), h('div', { class: 'mzb-tx' }, h('b', {}, title), h('span', {}, body))),
    h('div', { class: 'mzb-act' },
      h('button', { onclick: e => { e.stopPropagation(); b.classList.add('rep'); clearTimeout(hideT); setTimeout(() => inp.focus(), 50); } }, 'răspunde'),
      h('button', { onclick: e => { e.stopPropagation(); close(); openChat(conv); } }, 'deschide'),
      h('button', { 'aria-label': 'închide', html: ic('x', ''), onclick: e => { e.stopPropagation(); close(); } })),
    row);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  inp.addEventListener('focus', () => clearTimeout(hideT));
  // glisare în sus = închide
  let y0 = null;
  b.addEventListener('pointerdown', e => { if (!e.target.closest('input,button')) y0 = e.clientY; });
  b.addEventListener('pointerup', e => { if (y0 != null && e.clientY - y0 < -30) close(); y0 = null; });
  $('#device').append(b); bannerEl = b;
  hideT = setTimeout(() => { if (!b.classList.contains('rep')) close(); }, 7000);
}
function inviteBanner(ev) {
  if (prefs.dnd) return;
  const app = APPS[ev.app];
  const b = h('div', { class: 'mzb inv' },
    h('div', { class: 'mzb-top' }, avatar(ev.from, ev.name), h('div', { class: 'mzb-tx' }, h('b', {}, `${ev.name} te invită`), h('span', {}, ev.text || (app ? app.name : '')))),
    h('div', { class: 'mzb-act' },
      h('button', { class: 'acc', onclick: () => { b.remove(); if (app) openApp(ev.app, { join: ev.room, from: ev.from }); } }, 'intră'),
      h('button', { onclick: () => b.remove() }, 'nu acum')));
  vibrate?.([60, 60, 60]);
  $('#device').append(b); setTimeout(() => b.remove(), 20000);
  if (document.hidden && Notification?.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification(`${ev.name} te invită`, { body: ev.text || '', tag: 'inv-' + ev.from, icon: '/icon-192.png', data: { url: '/#app:' + ev.app } })).catch(() => {});
}
const askPerm = () => { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); };

// ---------------------------------------------------------------- interfața de chat (montabilă în aplicație sau în panoul de sus)
function chatUI(root, opts = {}) {
  root.classList.add('mzc');
  const st = { view: 'list', conv: null, data: null };
  const body = h('div', { class: 'mzc-body' });
  root.append(body);
  const off = [];
  const on = (t, f) => { (S.handlers[t] ||= []).push(f); off.push(() => { S.handlers[t] = S.handlers[t].filter(x => x !== f); }); };
  on('list', () => { if (st.view === 'list') renderList(); });
  on('msg', ev => { if (st.view === 'conv' && ev.conv === st.conv) { st.data.msgs.push(ev.msg); addMsg(ev.msg, true); if (lc(ev.msg.from) !== S.me && visible()) api('/mesaje/citit', { json: { id: st.conv } }).catch(() => {}); } });
  on('del', ev => { if (st.view === 'conv' && ev.conv === st.conv) { st.data.msgs = st.data.msgs.filter(m => m.id !== ev.msg); body.querySelector(`[data-id="${ev.msg}"]`)?.remove(); } });
  on('clear', ev => { if (st.view === 'conv' && ev.conv === st.conv) openConv(st.conv); });
  on('read', ev => { if (st.view === 'conv' && ev.conv === st.conv && st.data) { st.data.reads[ev.user] = ev.t; seen(); } });
  on('typing', ev => { if (st.view === 'conv' && ev.conv === st.conv) showTyping(ev.name); });
  on('presence', () => { if (st.view === 'list') renderList(); });
  const visible = () => root.isConnected && root.offsetParent !== null && !document.hidden;
  const ctl = { get conv() { return st.view === 'conv' ? st.conv : null; }, visible, destroy: () => off.forEach(f => f()), openConv: id => openConv(id), list: () => { st.view = 'list'; renderList(); } };

  function head(title, sub, left, right) {
    return h('div', { class: 'mzc-head' }, left || null, h('div', { class: 'mzc-tt' }, h('b', {}, title), sub ? h('span', {}, sub) : null), h('div', { class: 'mzc-hr' }, ...(right || [])));
  }
  const iconBtn = (icn, label, run, on_) => h('button', { class: 'mzc-ib' + (on_ ? ' on' : ''), 'aria-label': label, title: label, html: ic(icn, ''), onclick: run });

  function renderList() {
    st.view = 'list'; st.conv = null;
    const right = [
      iconBtn(prefs.msgMute ? 'mute' : 'bell', prefs.msgMute ? 'mesaje silențioase (pornit)' : 'mesaje silențioase', () => { prefs.msgMute = !prefs.msgMute; savePrefs(); toast(prefs.msgMute ? 'mesajele nu mai sună și nu mai apar sus' : 'notificările pentru mesaje sunt pornite'); renderList(); }, prefs.msgMute),
      ...(S.admin ? [iconBtn('users', 'administrare mesaje', adminSheet)] : []),
      ...(opts.close ? [iconBtn('x', 'închide', opts.close)] : []),
    ];
    const ppl = h('div', { class: 'mzc-ppl' }, ...S.people.map(p => h('button', { class: 'mzc-p', onclick: () => openConv(null, p.id) }, avatar(p.id, p.name, p.online), h('span', {}, p.name.split(' ')[0]))));
    const list = h('div', { class: 'mzc-list' });
    for (const c of S.convs) {
      const last = c.last;
      const it = h('button', { class: 'mzc-it' + (c.unread && !c.mod ? ' un' : ''), onclick: () => openConv(c.id) },
        c.group ? h('span', { class: 'mz-av grp', html: ic('users', '') }) : avatar(c.with || c.id, c.name, c.online),
        h('span', { class: 'mzc-it-tx' }, h('span', { class: 'r1' }, h('b', {}, c.name), c.mod ? h('em', {}, 'moderare') : null, h('small', {}, last ? (dayOf(last.t) === 'azi' ? hhmm(last.t) : dayOf(last.t)) : '')),
          h('span', { class: 'r2' }, last ? (lc(last.from) === S.me ? 'tu: ' : (c.group ? last.name.split(' ')[0] + ': ' : '')) + (last.text || '📎 ' + 'fișier') : 'scrie primul mesaj'), c.unread && !c.mod ? h('i', { class: 'mzc-n' }, c.unread) : null));
      if (S.admin) longPress(it, () => sheet(c.name, [{ label: 'golește conversația (pentru toți)', danger: true, run: async () => { if (await confirmBox('golești conversația?', 'Toate mesajele se șterg definitiv, pentru toți participanții.', 'golește')) { await api('/mesaje/goleste', { json: { id: c.id } }).catch(e => toast(e.message)); refreshList(); } } }]));
      list.append(it);
    }
    body.replaceChildren(head('mesaje', S.enabled ? (S.people.filter(p => p.online).length ? S.people.filter(p => p.online).length + ' online' : '') : 'oprite de administrator', null, right),
      S.people.length ? ppl : h('p', { class: 'mzc-empty' }, S.admin ? 'Creează profiluri pentru prieteni (Setări → cont) ca să poți vorbi cu ei.' : 'Încă nu e nimeni altcineva aici.'),
      list);
  }

  let tyT = 0, lastTyping = 0;
  function showTyping(name) {
    const el = body.querySelector('.mzc-typing'); if (!el) return;
    el.textContent = name.split(' ')[0] + ' scrie…'; el.classList.add('on');
    clearTimeout(tyT); tyT = setTimeout(() => el.classList.remove('on'), 3500);
  }
  function seen() {
    const el = body.querySelector('.mzc-seen'); if (!el || !st.data || st.data.group) return;
    const mine = [...st.data.msgs].reverse().find(m => lc(m.from) === S.me);
    const other = st.data.with; const rt = other && st.data.reads?.[other];
    el.textContent = mine && rt && rt >= mine.t ? 'văzut ' + hhmm(rt) : '';
  }
  let lastDay = '';
  function msgEl(m) {
    const mine = lc(m.from) === S.me;
    const b = h('div', { class: 'mzc-m' + (mine ? ' me' : ''), 'data-id': m.id });
    if (!mine && st.data.group) b.append(h('small', { class: 'who', style: { color: colorOf(m.from) } }, m.name));
    if (m.file) {
      const u = `/api/mesaje/fisier?id=${encodeURIComponent(st.conv)}&msg=${m.id}`;
      if (/^image\//.test(m.file.mime)) b.append(h('img', { class: 'mzc-img', src: u, loading: 'lazy', alt: m.file.name, onclick: () => window.open(u, '_blank') }));
      else b.append(h('a', { class: 'mzc-file', href: u + '&dl=1', target: '_blank' }, h('span', { html: ic('file', '') }), h('span', {}, m.file.name, h('small', {}, size(m.file.size)))));
    }
    if (m.text) b.append(h('div', { class: 'tx', html: esc(m.text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') }));
    b.append(h('small', { class: 't' }, hhmm(m.t)));
    longPress(b, () => sheet('mesaj', [
      ...(m.text ? [{ label: 'copiază', run: () => navigator.clipboard?.writeText(m.text).then(() => toast('copiat')) }] : []),
      ...(mine || S.admin ? [{ label: mine ? 'șterge mesajul' : 'șterge (moderare)', danger: true, run: () => api('/mesaje/sterge', { json: { id: st.conv, msg: m.id } }).catch(e => toast(e.message)) }] : []),
    ]));
    return b;
  }
  function addMsg(m, anim) {
    const box = body.querySelector('.mzc-msgs'); if (!box) return;
    box.querySelector('.mzc-empty')?.remove();
    const d = dayOf(m.t);
    if (d !== lastDay) { box.append(h('div', { class: 'mzc-day' }, d)); lastDay = d; }
    const el = msgEl(m); if (anim) el.classList.add('in');
    box.append(el); seen();
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 240;
    if (near || lc(m.from) === S.me) box.scrollTop = box.scrollHeight;
  }
  async function openConv(id, cu) {
    st.view = 'conv';
    body.replaceChildren(h('div', { class: 'mzc-load' }, h('div', { class: 'spin' })));
    let d; try { d = await api('/mesaje/conv?' + (cu ? 'cu=' + encodeURIComponent(cu) : 'id=' + encodeURIComponent(id))); } catch (e) { toast(e.message); return renderList(); }
    st.conv = d.id; st.data = d;
    const c = S.convs.find(x => x.id === d.id); if (c && c.unread) { S.unread -= c.unread; c.unread = 0; badge(); }
    if (!d.mod) api('/mesaje/citit', { json: { id: d.id } }).catch(() => {});
    const msgs = h('div', { class: 'mzc-msgs' });
    const ta = h('textarea', { class: 'mzc-ta', rows: 1, placeholder: S.enabled ? 'mesaj' : 'mesajele sunt oprite', disabled: !S.enabled || d.mod, enterkeyhint: 'send' });
    const fileIn = h('input', { type: 'file', hidden: true });
    const send = async () => {
      const t = ta.value.trim(); if (!t) return;
      ta.value = ''; fit();
      try { await api('/mesaje/trimite', { json: d.with && !S.convs.find(x => x.id === d.id) ? { cu: d.with, text: t } : { id: d.id, text: t } }); if (!S.convs.find(x => x.id === d.id)) refreshList(); }
      catch (e) { ta.value = t; toast(e.message); }
    };
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    ta.addEventListener('input', () => { fit(); if (Date.now() - lastTyping > 2500) { lastTyping = Date.now(); api('/mesaje/scrie', { json: { id: d.id } }).catch(() => {}); } });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !/Android|iPhone/.test(navigator.userAgent)) { e.preventDefault(); send(); } });
    fileIn.onchange = async () => {
      const f = fileIn.files[0]; if (!f) return;
      if (f.size > 200e6) return toast('fișierul e prea mare (max 200 MB)');
      const p = '/Mesaje/' + Date.now().toString(36) + '-' + f.name.replace(/[\\/]/g, '_');
      toast('trimit ' + f.name + '…', 60000);
      try {
        await api('/mkdir', { json: { path: '/Mesaje' } }).catch(() => {});
        await api('/file?path=' + encodeURIComponent(p), { method: 'PUT', body: f });
        await api('/mesaje/trimite', { json: { ...(d.with && !S.convs.find(x => x.id === d.id) ? { cu: d.with } : { id: d.id }), file: { path: p, name: f.name, size: f.size, mime: f.type } } });
        toast('trimis');
      } catch (e) { toast(e.message); }
      fileIn.value = '';
    };
    lastDay = '';
    body.replaceChildren(
      head(d.name, d.group ? S.people.length + 1 + ' persoane' : (d.mod ? 'moderare · doar citire' : (d.online ? 'online' : 'offline')),
        iconBtn('back', 'înapoi', () => { renderList(); refreshList(); }), opts.close ? [iconBtn('x', 'închide', opts.close)] : []),
      msgs, h('div', { class: 'mzc-typing' }), h('div', { class: 'mzc-seen' }),
      h('div', { class: 'mzc-in' }, iconBtn('mzclip', 'trimite un fișier', () => fileIn.click()), ta, h('button', { class: 'mzc-send', 'aria-label': 'trimite', html: ic('send', ''), onclick: send }), fileIn));
    for (const m of d.msgs) addMsg(m);
    if (!d.msgs.length) msgs.append(h('p', { class: 'mzc-empty' }, d.group ? 'Conversația tuturor. Spune salut!' : 'Niciun mesaj încă. Scrie-i lui ' + d.name.split(' ')[0] + '.'));
    msgs.scrollTop = msgs.scrollHeight;
    if (opts.focus) setTimeout(() => ta.focus(), 120);
    askPerm();
  }
  function adminSheet() {
    const s = S.setari || { enabled: true, blocked: [] };
    sheet('administrare mesaje', [
      { label: s.enabled ? 'oprește mesajele pentru toți prietenii' : 'pornește mesajele pentru toți', danger: s.enabled, run: async () => { await api('/mesaje/setari', { json: { enabled: !s.enabled } }).catch(e => toast(e.message)); await refreshList(); renderList(); } },
      ...S.people.filter(p => p.role !== 'admin').map(p => ({ label: (p.blocked ? 'permite mesajele pentru ' : 'oprește mesajele pentru ') + p.name, run: async () => { await api('/mesaje/setari', { json: p.blocked ? { unblock: p.id } : { block: p.id } }).catch(e => toast(e.message)); await refreshList(); renderList(); } })),
      { label: 'Ca administrator vezi și poți modera toate conversațiile (ține apăsat pe o conversație sau pe un mesaj).', run: () => {} },
    ]);
  }
  if (opts.conv) openConv(opts.conv); else renderList();
  return ctl;
}

// ---------------------------------------------------------------- panoul de sus (din orice aplicație)
let panel = null;
function openChat(conv) {
  if (!unlocked) return;
  if (panel) { if (conv) panel.ctl.openConv(conv); return; }
  const box = h('div', { id: 'mzc-panel' });
  const close = () => { if (!panel) return; box.classList.add('bye'); popStack(box); panel.ctl.destroy(); panel = null; setTimeout(() => box.remove(), 220); S.open = null; };
  pushStack(box, () => { box.classList.add('bye'); panel?.ctl.destroy(); panel = null; S.open = null; setTimeout(() => box.remove(), 220); });
  $('#device').append(box);
  const ctl = chatUI(box, { close, conv, focus: !!conv });
  panel = { box, ctl }; S.open = ctl;
  refreshList();
}
window.mzChat = openChat;

// ---------------------------------------------------------------- butonul din bara de sus
const btn = h('button', { id: 'msgbtn', 'aria-label': 'mesaje', title: 'mesaje', html: ic('chat', '') + '<b></b>',
  onclick: e => { e.stopPropagation(); panel ? panel.box.querySelector('.mzc-head [aria-label="închide"]')?.click() : openChat(); },
  onpointerdown: e => e.stopPropagation(), onpointerup: e => e.stopPropagation() });
$('#status').insertBefore(btn, $('#st-time'));

// aplicația „Mesaje” (listă de aplicații, placă cu widget)
register({
  id: 'mesaje', name: 'Mesaje', icon: 'chat', color: '#0078d7',
  build(el, st) { el.append(h('div', { class: 'app-body mzc-app' })); st.ui = chatUI(el.lastChild, {}); S.open = st.ui; },
  show(el, st, arg) { S.open = st.ui; refreshList(); if (arg && typeof arg === 'string') st.ui.openConv(arg); },
  live(L) {
    L.hasBack = false;
    const c = S.convs.find(x => x.unread && !x.mod) || S.convs.find(x => x.last);
    L.front.innerHTML = '';
    if (L.size === 's') { L.front.append(h('div', { class: 'mzt-s', html: ic('chat', '') }), S.unread ? h('span', { class: 'mzt-n' }, S.unread) : ''); return; }
    const box = h('div', { class: 'mzt' });
    if (c?.last) {
      box.append(h('div', { class: 'mzt-who' }, c.name, c.unread ? h('i', {}, c.unread) : null), h('div', { class: 'mzt-tx' }, c.last.text || '📎 fișier'));
      if (L.size === 'w' && !c.mod) {
        const inp = h('input', { class: 'mzt-in', placeholder: 'răspunde…', onclick: e => e.stopPropagation(), onpointerdown: e => e.stopPropagation() });
        const go = async e => { e?.stopPropagation(); const t = inp.value.trim(); if (!t) return; inp.value = ''; try { await api('/mesaje/trimite', { json: { id: c.id, text: t } }); api('/mesaje/citit', { json: { id: c.id } }); toast('trimis'); refreshList(); } catch (er) { toast(er.message); } };
        inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
        box.append(h('div', { class: 'mzt-row' }, inp, h('button', { class: 'w-btn', 'aria-label': 'trimite', html: ic('send', ''), onclick: go })));
      }
    } else box.append(h('div', { class: 'mzt-tx' }, S.people.length ? 'scrie-le prietenilor' : 'mesaje'));
    L.front.append(box);
  },
});

// API pentru aplicațiile în timp real
window.mzLive = {
  on(type, fn) { (S.handlers[type] ||= []).push(fn); return () => { S.handlers[type] = S.handlers[type].filter(x => x !== fn); }; },
  join: room => api('/live/join', { json: { room } }),
  leave: room => api('/live/leave', { json: { room } }).catch(() => {}),
  send: (room, data, to) => api('/live/send', { json: { room, data, to } }),
  invite: (to, app, room, text) => api('/live/invite', { json: { to, app, room, text } }),
  people: () => S.people, me: () => S.me, refresh: refreshList,
};

// pornire: după autentificare (ME e setat de app.js)
const boot = () => { if (window.ME && unlocked) { connect(); refreshList(); } else setTimeout(boot, 800); };
boot();
document.addEventListener('visibilitychange', () => { if (!document.hidden && unlocked) { if (!S.es) connect(); refreshList(); } });
// deschis dintr-o notificare (/#mesaje:<conv>) sau din service worker
const fromHash = () => { const m = /^#mesaje:(.+)$/.exec(location.hash); if (m) { history.replaceState(null, '', location.pathname); const go = () => unlocked ? openChat(decodeURIComponent(m[1])) : setTimeout(go, 600); go(); } };
fromHash(); addEventListener('hashchange', fromHash);
navigator.serviceWorker?.addEventListener('message', e => { const u = e.data?.url || ''; if (e.data?.t === 'open' && u.includes('#mesaje:')) { const id = u.split('#mesaje:')[1]; const go = () => unlocked ? openChat(decodeURIComponent(id)) : setTimeout(go, 600); go(); } });
})();
