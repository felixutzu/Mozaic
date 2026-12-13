'use strict';
// Mesaje între profiluri (proprietar + prieteni) și un canal „live” pentru aplicațiile în timp real
// (jocuri cu prietenii, vizionare împreună). Evenimentele ajung prin SSE: GET /api/mesaje/stream.
// Proprietarul (admin) are control total: vede și moderează toate conversațiile, oprește mesajele
// pentru toți sau pentru un profil. Prietenii folosesc mesajele, dar nu schimbă regulile.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

module.exports = ctx => {
  const { STATE, json, bodyJson, who, people } = ctx;
  const DIR = path.join(STATE, 'mesaje');
  fs.mkdirSync(DIR, { recursive: true });
  const SET_F = path.join(DIR, '_setari.json');
  let setari = { enabled: true, blocked: [] };
  try { setari = { ...setari, ...JSON.parse(fs.readFileSync(SET_F, 'utf8')) }; } catch { /* implicit */ }
  const saveSet = () => fsp.writeFile(SET_F, JSON.stringify(setari));
  const uid = () => crypto.randomBytes(6).toString('hex');
  const lc = s => String(s || '').toLowerCase();

  // ---------- conversații ----------
  const convs = new Map(); // id -> { id, members: [...] | null (toți), name, msgs: [], reads: {user: t} }
  for (const f of fs.readdirSync(DIR)) {
    if (!f.endsWith('.json') || f.startsWith('_')) continue;
    try { const c = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); convs.set(c.id, c); } catch { /* fișier stricat */ }
  }
  if (!convs.has('toti')) convs.set('toti', { id: 'toti', members: null, name: 'toți', msgs: [], reads: {} });
  const fileOf = id => path.join(DIR, id.replace(/[^a-z0-9_.-]/gi, '_') + '.json');
  const saveT = new Map();
  const saveConv = c => { clearTimeout(saveT.get(c.id)); saveT.set(c.id, setTimeout(() => { fsp.writeFile(fileOf(c.id) + '.tmp', JSON.stringify(c)).then(() => fsp.rename(fileOf(c.id) + '.tmp', fileOf(c.id))).catch(() => {}); }, 300)); };
  const dmId = (a, b) => 'dm-' + [lc(a), lc(b)].sort().join('-');
  const isAdmin = me => me?.role === 'admin';
  const canSee = (me, c) => isAdmin(me) || !c.members || c.members.includes(lc(me.user));
  const membersOf = c => c.members || people().map(p => lc(p.id));
  const nameOf = id => people().find(p => lc(p.id) === lc(id))?.name || id;

  // ---------- SSE ----------
  const streams = new Map(); // user -> Set(res)
  const rooms = new Map();   // room -> Set(user)
  function emit(user, ev) {
    const set = streams.get(lc(user)); if (!set) return false;
    const line = `data: ${JSON.stringify(ev)}\n\n`;
    for (const r of set) { try { r.write(line); } catch { /* închis */ } }
    return set.size > 0;
  }
  const online = u => (streams.get(lc(u))?.size || 0) > 0;
  setInterval(() => { for (const set of streams.values()) for (const r of set) { try { r.write(': ping\n\n'); } catch { /* */ } } }, 25000).unref();

  function summary(c, me) {
    const last = c.msgs[c.msgs.length - 1];
    const r = c.reads?.[lc(me.user)] || 0;
    const unread = c.msgs.filter(m => m.t > r && lc(m.from) !== lc(me.user)).length;
    const mine = c.members?.includes(lc(me.user)) || !c.members;
    const other = c.members && c.members.find(x => x !== lc(me.user));
    return { id: c.id, name: c.members ? (mine ? nameOf(other) : c.members.map(nameOf).join(' ↔ ')) : c.name, group: !c.members, with: other || null,
      mod: !mine, last: last ? { from: last.from, name: nameOf(last.from), text: last.text, file: !!last.file, t: last.t } : null, unread, online: other ? online(other) : null };
  }
  const enabledFor = me => isAdmin(me) || (setari.enabled && !setari.blocked.includes(lc(me.user)));

  return {
    async apiRoute(req, res, url, route) {
      if (!route.startsWith('/mesaje/') && !route.startsWith('/live/')) return false;
      const me = who();
      const meId = lc(me.user);
      if (route === '/mesaje/stream') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        res.write(`data: ${JSON.stringify({ type: 'hello', me: meId, admin: isAdmin(me), enabled: enabledFor(me) })}\n\n`);
        if (!streams.has(meId)) streams.set(meId, new Set());
        const set = streams.get(meId), was = set.size;
        set.add(res);
        if (!was) for (const p of people()) if (lc(p.id) !== meId) emit(p.id, { type: 'presence', user: meId, online: true });
        req.on('close', () => {
          set.delete(res);
          if (!set.size) {
            for (const p of people()) if (lc(p.id) !== meId) emit(p.id, { type: 'presence', user: meId, online: false });
            for (const [room, us] of rooms) if (us.delete(meId)) for (const u of us) emit(u, { type: 'live', room, from: meId, data: { t: 'leave' } });
          }
        });
        return;
      }
      // ---------- canal live (jocuri, vizionare împreună) ----------
      if (route === '/live/join' && req.method === 'POST') {
        const b = await bodyJson(req), room = String(b.room || '').slice(0, 80);
        if (!/^[\w:.-]+$/.test(room)) return json(res, 400, { error: 'cameră invalidă' });
        if (!rooms.has(room)) rooms.set(room, new Set());
        const us = rooms.get(room); us.add(meId);
        for (const u of us) if (u !== meId) emit(u, { type: 'live', room, from: meId, name: nameOf(meId), data: { t: 'join' } });
        return json(res, 200, { ok: true, members: [...us].map(u => ({ id: u, name: nameOf(u) })) });
      }
      if (route === '/live/leave' && req.method === 'POST') {
        const b = await bodyJson(req), us = rooms.get(String(b.room || ''));
        if (us && us.delete(meId)) { for (const u of us) emit(u, { type: 'live', room: b.room, from: meId, data: { t: 'leave' } }); if (!us.size) rooms.delete(b.room); }
        return json(res, 200, { ok: true });
      }
      if (route === '/live/send' && req.method === 'POST') {
        const b = await bodyJson(req), us = rooms.get(String(b.room || ''));
        if (!us || !us.has(meId)) return json(res, 403, { error: 'nu ești în cameră' });
        if (JSON.stringify(b.data || null).length > 20000) return json(res, 413, { error: 'prea mare' });
        for (const u of us) if (u !== meId && (!b.to || lc(b.to) === u)) emit(u, { type: 'live', room: b.room, from: meId, name: nameOf(meId), data: b.data });
        return json(res, 200, { ok: true });
      }
      // invitație într-o cameră live (apare ca mesaj special + notificare)
      if (route === '/live/invite' && req.method === 'POST') {
        const b = await bodyJson(req);
        if (!enabledFor(me)) return json(res, 403, { error: 'Mesajele sunt oprite pentru profilul tău.' });
        const to = lc(b.to); if (!people().some(p => lc(p.id) === to)) return json(res, 404, { error: 'nu există' });
        const ev = { type: 'invite', from: meId, name: nameOf(meId), app: String(b.app || ''), room: String(b.room || ''), text: String(b.text || '').slice(0, 200), t: Date.now() };
        if (!emit(to, ev) && to === lc(people()[0].id)) ctx.notify?.(nameOf(meId) + ' te invită', ev.text, { url: '/#app:' + ev.app, tag: 'inv-' + meId });
        return json(res, 200, { ok: true, online: online(to) });
      }

      // ---------- mesaje ----------
      if (route === '/mesaje/oameni') return json(res, 200, { me: meId, admin: isAdmin(me), enabled: enabledFor(me), people: people().filter(p => lc(p.id) !== meId).map(p => ({ id: lc(p.id), name: p.name, role: p.role, online: online(p.id), blocked: setari.blocked.includes(lc(p.id)) })) });
      if (route === '/mesaje/lista') {
        const list = [...convs.values()].filter(c => canSee(me, c) && (c.msgs.length || c.id === 'toti')).map(c => summary(c, me))
          .sort((a, b) => (b.last?.t || 0) - (a.last?.t || 0));
        return json(res, 200, { list, unread: list.filter(x => !x.mod).reduce((s, x) => s + x.unread, 0), enabled: enabledFor(me), admin: isAdmin(me), setari: isAdmin(me) ? setari : undefined });
      }
      if (route === '/mesaje/conv') {
        let id = String(url.searchParams.get('id') || '');
        const to = url.searchParams.get('cu');
        if (to) id = dmId(meId, to);
        let c = convs.get(id);
        if (!c && to) { if (!people().some(p => lc(p.id) === lc(to))) return json(res, 404, { error: 'nu există' }); c = { id, members: [meId, lc(to)].sort(), msgs: [], reads: {} }; }
        if (!c || !canSee(me, c)) return json(res, 404, { error: 'nu există' });
        return json(res, 200, { ...summary(c, me), msgs: c.msgs.slice(-300).map(m => ({ ...m, name: nameOf(m.from) })), reads: c.reads || {} });
      }
      if (route === '/mesaje/trimite' && req.method === 'POST') {
        if (!enabledFor(me)) return json(res, 403, { error: 'Mesajele sunt oprite pentru profilul tău.' });
        const b = await bodyJson(req);
        const text = String(b.text || '').slice(0, 4000).trim();
        const file = b.file && typeof b.file === 'object' ? { path: String(b.file.path || '').slice(0, 500), name: String(b.file.name || '').slice(0, 200), size: +b.file.size || 0, mime: String(b.file.mime || '').slice(0, 80), owner: meId } : null;
        if (!text && !file) return json(res, 400, { error: 'mesaj gol' });
        let c = b.cu ? convs.get(dmId(meId, b.cu)) : convs.get(String(b.id || ''));
        if (!c && b.cu) {
          if (!people().some(p => lc(p.id) === lc(b.cu)) || lc(b.cu) === meId) return json(res, 404, { error: 'nu există' });
          c = { id: dmId(meId, b.cu), members: [meId, lc(b.cu)].sort(), msgs: [], reads: {} }; convs.set(c.id, c);
        }
        if (!c || !(c.members ? c.members.includes(meId) : true)) return json(res, 404, { error: 'nu există' });
        const m = { id: uid(), from: meId, t: Date.now(), ...(text ? { text } : {}), ...(file ? { file } : {}) };
        c.msgs.push(m); if (c.msgs.length > 2000) c.msgs.splice(0, c.msgs.length - 2000);
        (c.reads ||= {})[meId] = m.t;
        saveConv(c);
        const ev = { type: 'msg', conv: c.id, group: !c.members, convName: c.members ? null : c.name, msg: { ...m, name: nameOf(meId) } };
        const targets = new Set(membersOf(c));
        for (const p of people()) if (p.role === 'admin') targets.add(lc(p.id));   // adminul vede tot (moderare)
        for (const u of targets) {
          const mem = membersOf(c).includes(u);
          const ok = emit(u, mem ? ev : { ...ev, mod: true });
          if (!ok && mem && u === lc(people()[0].id)) ctx.notify?.(nameOf(meId) + (c.members ? '' : ' · ' + c.name), text || '📎 ' + (file?.name || 'fișier'), { url: '/#mesaje:' + c.id, tag: 'msg-' + c.id });
        }
        return json(res, 200, { ok: true, msg: ev.msg, conv: c.id });
      }
      if (route === '/mesaje/citit' && req.method === 'POST') {
        const b = await bodyJson(req), c = convs.get(String(b.id || ''));
        if (!c || !canSee(me, c)) return json(res, 404, { error: 'nu există' });
        (c.reads ||= {})[meId] = Date.now(); saveConv(c);
        for (const u of membersOf(c)) if (u !== meId) emit(u, { type: 'read', conv: c.id, user: meId, t: c.reads[meId] });
        return json(res, 200, { ok: true });
      }
      if (route === '/mesaje/scrie' && req.method === 'POST') {   // „scrie…”
        const b = await bodyJson(req), c = convs.get(String(b.id || '')) || (b.cu ? { members: [meId, lc(b.cu)] } : null);
        if (c) for (const u of membersOf(c)) if (u !== meId) emit(u, { type: 'typing', conv: c.id || dmId(meId, b.cu), user: meId, name: nameOf(meId) });
        return json(res, 200, { ok: true });
      }
      if (route === '/mesaje/sterge' && req.method === 'POST') {
        const b = await bodyJson(req), c = convs.get(String(b.id || ''));
        if (!c || !canSee(me, c)) return json(res, 404, { error: 'nu există' });
        const i = c.msgs.findIndex(m => m.id === b.msg);
        if (i < 0) return json(res, 404, { error: 'nu există' });
        if (lc(c.msgs[i].from) !== meId && !isAdmin(me)) return json(res, 403, { error: 'Poți șterge doar mesajele tale.' });
        c.msgs.splice(i, 1); saveConv(c);
        for (const u of new Set([...membersOf(c), ...people().filter(p => p.role === 'admin').map(p => lc(p.id))])) emit(u, { type: 'del', conv: c.id, msg: b.msg });
        return json(res, 200, { ok: true });
      }
      // fișier trimis într-un mesaj: îl servim din dosarul celui care l-a trimis (doar membrilor conversației)
      if (route === '/mesaje/fisier') {
        const c = convs.get(String(url.searchParams.get('id') || ''));
        const m = c && canSee(me, c) && c.msgs.find(x => x.id === url.searchParams.get('msg'));
        if (!m || !m.file) return json(res, 404, { error: 'nu există' });
        const owner = people().find(p => lc(p.id) === m.file.owner);
        if (!owner) return json(res, 404, { error: 'nu mai există' });
        const base = owner.role === 'admin' ? ctx.ROOT : path.join(ctx.ROOT, '.profiluri', lc(owner.id));
        const f = path.resolve(base, '.' + path.posix.normalize('/' + m.file.path));
        if (!f.startsWith(base + path.sep)) return json(res, 400, { error: 'cale' });
        let st; try { st = await fsp.stat(f); } catch { return json(res, 404, { error: 'Fișierul a fost șters de cel care l-a trimis.' }); }
        if (!st.isFile()) return json(res, 404, { error: 'nu e fișier' });
        res.writeHead(200, { 'Content-Type': ctx.mimeOf(f), 'Content-Length': st.size, 'Cache-Control': 'private, max-age=3600',
          'Content-Disposition': (url.searchParams.get('dl') ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(path.basename(f)) });
        return fs.createReadStream(f).pipe(res);
      }
      // ---------- doar adminul ----------
      if (!isAdmin(me)) return json(res, 403, { error: 'Doar administratorul poate face asta.' });
      if (route === '/mesaje/goleste' && req.method === 'POST') {
        const b = await bodyJson(req), c = convs.get(String(b.id || ''));
        if (!c) return json(res, 404, { error: 'nu există' });
        c.msgs = []; saveConv(c);
        for (const u of membersOf(c)) emit(u, { type: 'clear', conv: c.id });
        return json(res, 200, { ok: true });
      }
      if (route === '/mesaje/setari' && req.method === 'POST') {
        const b = await bodyJson(req);
        if (typeof b.enabled === 'boolean') setari.enabled = b.enabled;
        if (b.block) { const u = lc(b.block); if (!setari.blocked.includes(u)) setari.blocked.push(u); }
        if (b.unblock) setari.blocked = setari.blocked.filter(x => x !== lc(b.unblock));
        await saveSet();
        for (const p of people()) emit(p.id, { type: 'setari', enabled: p.role === 'admin' || (setari.enabled && !setari.blocked.includes(lc(p.id))) });
        return json(res, 200, { ok: true, setari });
      }
      return json(res, 404, { error: 'nu există' });
    },
  };
};
