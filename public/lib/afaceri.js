'use strict';
// Suita „Afaceri”: datele comune pentru Clienți, Documente și Radar.
// Totul stă în /.mozaic/afaceri/ în dosarul utilizatorului (câte unul pe profil). Aplicațiile
// citesc și scriu DOAR prin acest helper.
//   clienti.json   [{id, nume, firma, tel, email, oras, stadiu, valoare, bucati, etichete:[], note:[{t, text}],
//                    urmatorulPas:{t:'AAAA-LL-ZZ', text}|null, creat, actualizat}]
//   documente.json [{id, tip, clientId, titlu, sablon, campuri:{}, creat, pdf?}]
//   sabloane.json  [...]   radar.json {teme:[], rezumate:[]}   setari.json {tinta, masura, moneda, anuntat:{}}
// Datele calendaristice (note.t, creat, actualizat) sunt milisecunde; data pasului următor e text „AAAA-LL-ZZ”.
(() => {
  const DIR = '/.mozaic/afaceri';
  const DEF = {
    clienti: () => [], documente: () => [], sabloane: () => [],
    radar: () => ({ teme: [], rezumate: [] }), setari: () => ({}),
  };
  const cache = {};   // nume -> { user, data, at }
  const queue = {};   // nume -> promisiunea ultimei scrieri (scrierile se fac pe rând)
  const subs = [];
  const who = () => { try { return ME?.user || ''; } catch { return ''; } };
  const path = name => { if (!DEF[name]) throw new Error('fișier de afaceri necunoscut: ' + name); return DIR + '/' + name + '.json'; };
  const emit = name => subs.forEach(f => { try { f(name); } catch (e) { console.warn(e); } });

  async function read(name) {
    const r = await fetch(fileUrl(path(name)) + '&_=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) return DEF[name]();
    if (!r.ok) throw new Error('nu pot citi ' + name + ' (' + r.status + ')');
    // un fișier stricat dă eroare: nu-l înlocuim niciodată cu o listă goală
    const j = await r.json().catch(() => { throw new Error(name + '.json e stricat (repară-l sau ia o versiune mai veche)'); });
    const d = DEF[name]();
    if (Array.isArray(d) !== Array.isArray(j) || !j || typeof j !== 'object') throw new Error(name + '.json are alt format decât cel așteptat');
    return Array.isArray(d) ? j.filter(x => x && typeof x === 'object') : Object.assign(d, j);
  }

  async function load(name, force) {
    const c = cache[name];
    if (!force && c && c.user === who() && Date.now() - c.at < 15000) return c.data;
    if (queue[name]) await queue[name].catch(() => {});
    const data = await read(name);
    cache[name] = { user: who(), data, at: Date.now() };
    return data;
  }

  const write = async (name, data) => {
    // serverul scrie într-un fișier temporar și apoi îl redenumește, deci scrierea e atomică
    await api('/file?path=' + encodeURIComponent(path(name)), { method: 'PUT', body: JSON.stringify(data, null, 1) });
    cache[name] = { user: who(), data, at: Date.now() };
  };
  const enqueue = (name, job) => {
    const p = (queue[name] || Promise.resolve()).catch(() => {}).then(job);
    queue[name] = p;
    p.finally(() => { if (queue[name] === p) delete queue[name]; }).catch(() => {});
    return p;
  };

  const save = (name, data) => enqueue(name, async () => { await write(name, data); emit(name); return data; });
  // modificare sigură: recitește de pe server (poate a scris alt telefon sau Asistentul), aplică și salvează
  const update = (name, fn) => enqueue(name, async () => {
    const cur = await read(name);
    const out = fn(cur);
    const data = out === undefined ? cur : out;
    await write(name, data);
    emit(name);
    return data;
  });

  window.Afaceri = {
    DIR, load, save, update,
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    peek: name => (cache[name]?.user === who() ? cache[name].data : null),
    subscribe: f => { subs.push(f); },
  };
})();
