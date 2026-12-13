'use strict';
// Ludoteca GBA — biblioteca jocurilor Game Boy Advance. Jocurile (.gba) stau pe server în /Jocuri/GBA; telefonul
// descarcă doar jocul deschis și păstrează câteva dintre ultimele jucate. Jocul rulează în pagina /gba/joc.html
// (mGBA în WebAssembly, are nevoie de o pagină izolată). Salvările sunt pe server, în /Jocuri/GBA/.salvari.
// Nu include jocuri comerciale: doar câteva jocuri homebrew cu licență liberă (fișierele .licenta.txt).
(() => {

P.gbapad = P.gbapad || '<path d="M3 8.5C3 7 4 6 5.500 6h13C20 6 21 7 21 8.500v7C21 17 20 18 18.500 18h-13C4 18 3 17 3 15.500z"/><path d="M7 10v4M5 12h4"/><circle cx="15.500" cy="13" r="1"/><circle cx="18" cy="11" r="1"/>';
P.upload = P.upload || '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>';
P.play = P.play || '<path d="M7 4l13 8-13 8z" fill="currentColor"/>';

const DIR = '/Jocuri/GBA';
const CACHE = 'ludoteca-gba-v1', META = 'ludoteca-gba-cache';
const COLORS = ['#6a00ff', '#d80073', '#1ba1e2', '#a4c400', '#e3a21a', '#00a300', '#f0500a', '#2d89ef', '#e51400', '#00aba9'];
const colOf = n => COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const MB = b => b >= 1 << 30 ? (b / (1 << 30)).toFixed(1) + ' GB' : b >= 1 << 20 ? (b / (1 << 20)).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const cand = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const meta = () => { try { return JSON.parse(localStorage.getItem(META) || '{}'); } catch { return {}; } };
const urlSal = (id, tip, v) => '/api/gba/salvare?joc=' + encodeURIComponent(id) + '&tip=' + tip + (v ? '&_=' + Math.round(v) : '');

function curata(fn) {
  let s = fn.replace(/\.gba$/i, '').replace(/[_.]+/g, ' ').replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) s = fn.replace(/\.gba$/i, '');
  if (s === s.toLowerCase() || s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  return s;
}
// un joc GBA are valoarea fixă 0x96 la 0xB2 în antet
const esteGba = u => u.length > 0xB2 && u[0xB2] === 0x96;
const ultimaData = g => Math.max(g.salvari.auto?.t || 0, g.salvari.sav?.t || 0, ...Object.values(g.salvari.sloturi || {}).map(s => s.t || 0));

async function gbaDinZip(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer);
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('arhivă .zip stricată');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const out = [], dec = new TextDecoder();
  for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const met = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/\.gba$/i.test(name)) continue;
    const st = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(st, st + csz);
    let data;
    if (met === 0) data = raw;
    else if (met === 8 && window.DecompressionStream) data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else throw new Error('arhiva folosește o compresie pe care nu o pot deschide; dezarhiveaz-o întâi');
    out.push({ name: name.split('/').pop(), body: new Blob([data]) });
  }
  return out;
}
// .gba puse în Downloads sau Primite se mută singure aici
async function aduna() {
  for (const d of ['/Downloads', '/Primite']) {
    try {
      const r = await api('/ls?path=' + encodeURIComponent(d));
      for (const i of r.items) if (!i.dir && /\.gba$/i.test(i.name)) { try { await api('/rename', { json: { from: d + '/' + i.name, to: DIR + '/' + i.name } }); } catch { /* există deja */ } }
    } catch { /* dosarul lipsește */ }
  }
}
let DATE = null;
async function lista(cuAdunare) {
  if (cuAdunare) await aduna();
  DATE = await api('/gba/lista');
  for (const g of DATE.jocuri) { g.nume = curata(g.id); g.ultim = ultimaData(g); }
  return DATE;
}
function joaca(g, nou) {
  vibrate?.(10);
  // la întoarcere („înapoi”), Mozaic redeschide biblioteca
  try { history.replaceState(history.state, '', location.pathname + location.search + '#ludoteca'); } catch { /* ok */ }
  location.href = '/gba/joc.html?joc=' + encodeURIComponent(g.id) + (nou ? '&nou=1' : '');
}

document.head.append(h('style', {}, `
.lu-body{padding:6px 16px 24px}
.lu-hero{position:relative;display:block;width:100%;height:200px;overflow:hidden;background:#111;text-align:left;margin:4px 0 18px;color:#fff;border:0;padding:0}
.lu-bg{position:absolute;inset:0;background-size:cover;background-position:center;image-rendering:pixelated;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.lu-hero:active .lu-bg,.lu-tile:active .lu-bg{transform:scale(1.05)}
.lu-hero .lu-tx{position:absolute;left:0;right:0;bottom:0;padding:50px 16px 14px;background:linear-gradient(transparent,rgba(0,0,0,.85))}
.lu-k{font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85}
.lu-hero .lu-n{font-size:30px;font-weight:300;line-height:1.1;margin-top:2px}
.lu-play{position:absolute;right:16px;top:50%;margin-top:-34px;width:68px;height:68px;border-radius:50%;border:2px solid #fff;display:grid;place-items:center;background:rgba(0,0,0,.35)}
.lu-play svg{width:30px;height:30px;margin-left:4px;color:#fff}
.lu-h4{font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin:6px 0 10px}
.lu-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.lu-tile{position:relative;aspect-ratio:3/2;overflow:hidden;text-align:left;color:#fff;background:var(--c);border:0;padding:0;min-height:100px}
.lu-tile .lu-big{position:absolute;left:12px;top:6px;font-size:54px;font-weight:200;line-height:1;opacity:.9;text-transform:uppercase}
.lu-tile .lu-tx{position:absolute;left:0;right:0;bottom:0;padding:26px 10px 8px;background:linear-gradient(transparent,rgba(0,0,0,.75))}
.lu-tile .lu-n{font-size:15px;line-height:1.15;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.lu-tile .lu-s{font-size:11px;opacity:.8;margin-top:2px}
.lu-tile .lu-tel{position:absolute;right:6px;top:6px;font-size:10px;padding:2px 6px;background:rgba(0,0,0,.55)}
.lu-note{color:var(--sub);font-size:13px;line-height:1.45;margin-top:18px}
.lu-bar{height:10px;background:var(--panel);display:flex;margin:8px 0 4px;overflow:hidden}
.lu-bar i{display:block;height:100%;transition:width .5s cubic-bezier(.2,.8,.2,1)}
.lu-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;color:var(--sub)}
.lu-leg b{display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:-1px}
.lu-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.lu-row .tx{flex:1;min-width:0}.lu-row .t1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lu-row .t2{color:var(--sub);font-size:13px}
.lu-row .btn{min-height:44px;padding:0 12px}
.lu-big2{font-size:40px;font-weight:200;line-height:1}
`));

let ST = null;
register({
  id: 'ludoteca', name: 'Ludoteca GBA', icon: 'gbapad', color: '#4b2c9a',
  build(el, st) {
    ST = st;
    const pJoc = h('div', { class: 'app-body lu-body' });
    const pMem = h('div', { class: 'app-body lu-body' });
    const input = h('input', { type: 'file', multiple: true, style: { display: 'none' } });
    input.onchange = async () => {
      const all = [...input.files]; input.value = '';
      const fs = [];
      for (const f of all) {
        if (/\.gba$/i.test(f.name)) fs.push({ name: f.name, body: f });
        else if (/\.zip$/i.test(f.name)) {
          try { const got = await gbaDinZip(f); if (!got.length) toast(f.name + ': arhiva nu conține jocuri .gba'); fs.push(...got); }
          catch (e) { toast(f.name + ': ' + e.message); }
        } else if (esteGba(new Uint8Array(await f.slice(0, 0xC0).arrayBuffer()))) fs.push({ name: f.name.replace(/\.[^.]*$/, '') + '.gba', body: f });
        else toast(f.name + ': nu e un joc GBA (.gba sau .zip cu .gba)' + (/\.(7z|rar)$/i.test(f.name) ? '. Dezarhivează-l întâi, .7z/.rar nu pot deschide' : ''));
      }
      if (!fs.length) return;
      let ok = 0;
      for (const f of fs) {
        toast('încarc ' + f.name + '…');
        try { await api('/file?path=' + encodeURIComponent(DIR + '/' + f.name.replace(/[\\/]/g, '-')), { method: 'PUT', body: f.body }); ok++; }
        catch (e) { toast('nu am putut încărca ' + f.name + ': ' + e.message); }
      }
      if (ok) toast(ok === 1 ? 'joc adăugat' : ok + ' jocuri adăugate');
      st.refresh();
    };
    st.incarca = () => input.click();

    const meniuJoc = g => sheet(g.nume, [
      { label: 'joacă', run: () => joaca(g) },
      { label: 'joacă de la început (fără „continuă”)', run: () => joaca(g, true) },
      { label: 'redenumește', run: async () => {
        const n = await ask('nume nou', g.id.replace(/\.gba$/i, ''));
        if (!n || !n.trim()) return;
        try { await api('/gba/redenumeste', { json: { joc: g.id, nou: n.trim() } }); st.refresh(); } catch (e) { toast(e.message); }
      } },
      ...(g.licenta ? [{ label: 'licența și autorul', run: () => openFile(g.licenta) }] : []),
      ...(g.salvari.marime ? [{ label: 'șterge salvările (' + MB(g.salvari.marime) + ')', danger: true, run: () => stergeSalvari(g) }] : []),
      { label: 'șterge jocul', danger: true, run: () => stergeJoc(g) },
    ]);
    const stergeSalvari = async g => {
      if (!(await confirmBox('ștergi salvările din „' + g.nume + '”?', 'Se șterg definitiv: salvarea din joc, locurile de salvare și locul unde ai rămas.', 'șterge'))) return;
      try { await api('/gba/sterge', { json: { joc: g.id, ce: 'salvari' } }); toast('salvări șterse'); st.refresh(); } catch (e) { toast(e.message); }
    };
    const stergeJoc = async g => {
      if (!(await confirmBox('ștergi „' + g.nume + '”?', 'Jocul ajunge în coș. Salvările rămân pe server; le poți șterge separat.', 'șterge'))) return;
      try { await api('/gba/sterge', { json: { joc: g.id, ce: 'joc' } }); await scoateDinTelefon(g.id); toast('șters'); st.refresh(); } catch (e) { toast(e.message); }
    };

    const tile = g => {
      const inTel = !!meta()[g.id];
      const im = g.salvari.pauto ? urlSal(g.id, 'pauto', g.salvari.pauto) : null;
      const t = h('button', { class: 'lu-tile', onclick: () => joaca(g) },
        im ? h('div', { class: 'lu-bg', style: { backgroundImage: `url("${im}")` } }) : h('div', { class: 'lu-big' }, g.nume[0] || '?'),
        inTel ? h('div', { class: 'lu-tel' }, 'în telefon') : null,
        h('div', { class: 'lu-tx' }, h('div', { class: 'lu-n' }, g.nume), h('div', { class: 'lu-s' }, g.ultim ? 'jucat ' + cand(g.ultim) : MB(g.marime) + ' · nou')));
      t.style.setProperty('--c', colOf(g.nume));
      longPress(t, () => { vibrate?.(15); meniuJoc(g); });
      return t;
    };

    st.refresh = async (cuAdunare = true) => {
      pJoc.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      let d;
      try { d = await lista(cuAdunare); }
      catch (e) {
        pJoc.replaceChildren(emptyState({ icon: 'gbapad', title: 'nu pot citi biblioteca', text: e.message || 'eroare de rețea', action: { label: 'încearcă din nou', run: () => st.refresh() }, color: '#e51400' }));
        return;
      }
      const jocuri = [...d.jocuri].sort((a, b) => b.ultim - a.ultim || a.nume.localeCompare(b.nume, 'ro'));
      pJoc.replaceChildren();
      const last = jocuri.find(g => g.salvari.auto);
      if (last) {
        const im = last.salvari.pauto ? urlSal(last.id, 'pauto', last.salvari.pauto) : null;
        pJoc.append(h('button', { class: 'lu-hero', style: { background: colOf(last.nume) }, onclick: () => joaca(last) },
          im ? h('div', { class: 'lu-bg', style: { backgroundImage: `url("${im}")` } }) : null,
          h('div', { class: 'lu-play', html: ic('play') }),
          h('div', { class: 'lu-tx' }, h('div', { class: 'lu-k' }, 'continuă de unde ai rămas · ' + cand(last.salvari.auto.t)), h('div', { class: 'lu-n' }, last.nume))));
      }
      if (!jocuri.length) {
        pJoc.append(emptyState({ icon: 'gbapad', title: 'biblioteca e goală', text: 'Încarcă jocuri .gba (sau .zip cu .gba). Stau pe server, iar telefonul descarcă doar jocul pe care îl deschizi.', action: { label: 'încarcă jocuri', run: () => input.click() }, color: '#4b2c9a' }));
      } else {
        pJoc.append(h('div', { class: 'lu-h4' }, jocuri.length + (jocuri.length === 1 ? ' joc' : ' jocuri')));
        const grid = h('div', { class: 'lu-grid' }, ...jocuri.map(tile));
        pJoc.append(grid);
        anim.stagger(grid);
      }
      pJoc.append(h('div', { class: 'lu-note' },
        'Atinge un joc ca să-l pornești; ține apăsat pentru „de la început”, redenumire, licență sau ștergere. Poți pune jocuri și în Fișiere → Jocuri/GBA (cele din Downloads ajung aici singure). Emulator: mGBA (MPL-2.0). Jocurile incluse sunt homebrew cu licență liberă; Mozaic nu include jocuri comerciale.'));
      memorie();
    };

    async function scoateDinTelefon(id) {
      const m = meta();
      if (!m[id]) return;
      try { const c = await caches.open(CACHE); await c.delete(m[id].cheie); } catch { /* ok */ }
      delete m[id]; localStorage.setItem(META, JSON.stringify(m));
    }
    async function golesteTelefon() {
      try { await caches.delete(CACHE); } catch { /* ok */ }
      localStorage.removeItem(META);
      // copiile locale ale emulatorului (salvările de pe server rămân)
      for (const n of ['/data', '/autosave']) { try { indexedDB.deleteDatabase(n); } catch { /* ok */ } }
    }

    async function memorie() {
      const d = DATE;
      if (!d) return;
      const est = await navigator.storage?.estimate?.().catch(() => null);
      const m = meta(), inTel = Object.values(m).reduce((a, x) => a + (x.marime || 0), 0);
      const tot = d.total.jocuri + d.total.salvari || 1;
      const bara = h('div', { class: 'lu-bar' },
        h('i', { style: { width: '0%', background: 'var(--accent)' } }), h('i', { style: { width: '0%', background: '#e3a21a' } }));
      pMem.replaceChildren(
        h('div', { class: 'lu-h4' }, 'pe server'),
        h('div', { class: 'lu-big2' }, MB(d.total.jocuri + d.total.salvari)),
        bara,
        h('div', { class: 'lu-leg' }, h('span', {}, h('b', { style: { background: 'var(--accent)' } }), 'jocuri ' + MB(d.total.jocuri)), h('span', {}, h('b', { style: { background: '#e3a21a' } }), 'salvări ' + MB(d.total.salvari))),
        h('div', { class: 'lu-h4', style: { marginTop: '24px' } }, 'în telefon'),
        h('div', { class: 'lu-big2' }, MB(inTel)),
        h('div', { class: 'sub', style: { margin: '6px 0 10px' } }, Object.keys(m).length + ' jocuri păstrate pentru pornire rapidă (cel mult 6). Cele mai vechi ies singure.'
          + (est ? ' Spațiu folosit de Mozaic în browser: ' + MB(est.usage || 0) + (est.quota ? ' din ' + MB(est.quota) : '') + '.' : '')),
        h('button', { class: 'btn', onclick: async () => {
          if (!(await confirmBox('golești telefonul?', 'Jocurile ies din telefon (rămân pe server și se descarcă din nou la pornire). Salvările de pe server nu se ating.', 'golește'))) return;
          await golesteTelefon(); toast('telefon golit'); st.refresh(false);
        } }, 'golește tot din telefon'),
        h('div', { class: 'lu-h4', style: { marginTop: '24px' } }, 'pe joc'),
        ...[...d.jocuri].sort((a, b) => (b.marime + b.salvari.marime) - (a.marime + a.salvari.marime)).map(g => h('div', { class: 'lu-row' },
          h('div', { class: 'tx' }, h('div', { class: 't1' }, g.nume),
            h('div', { class: 't2' }, 'joc ' + MB(g.marime) + ' · salvări ' + (g.salvari.marime ? MB(g.salvari.marime) : '—') + (m[g.id] ? ' · în telefon' : ''))),
          m[g.id] ? h('button', { class: 'btn', onclick: async () => { await scoateDinTelefon(g.id); toast('scos din telefon'); memorie(); st.refresh(false); } }, 'din telefon') : null,
          h('button', { class: 'btn', onclick: () => meniuJoc(g) }, '…'))));
      requestAnimationFrame(() => {
        bara.children[0].style.width = (d.total.jocuri / tot * 100) + '%';
        bara.children[1].style.width = (d.total.salvari / tot * 100) + '%';
      });
    }

    el.append(pivot('LUDOTECA GBA', [{ title: 'jocuri', el: pJoc }, { title: 'memorie', el: pMem, onShow: memorie }]), input, appbar([
      { icon: 'upload', label: 'adaugă jocuri', run: () => input.click() },
      { icon: 'refresh', label: 'reîmprospătează', run: () => st.refresh() },
    ]));
  },
  async show(el, st) { if (st.refresh) await st.refresh(); },
  async live(L) {
    let d = DATE;
    if (!d) { try { d = await lista(false); } catch { return; } }
    const b = L.tile.querySelector('.badge'); if (b) b.textContent = '';
    L.hasBack = false;
    if (L.size === 's') return;
    const last = [...d.jocuri].filter(g => g.salvari.auto).sort((a, b) => b.ultim - a.ultim)[0];
    const im = last?.salvari.pauto ? urlSal(last.id, 'pauto', last.salvari.pauto) : null;
    L.front.replaceChildren(im
      ? h('div', {}, h('div', { class: 'photo', style: { backgroundImage: `url("${im}")`, imageRendering: 'pixelated' } }),
          h('div', { class: 'small', style: { position: 'absolute', left: '10px', bottom: '8px', right: '10px', textShadow: '0 1px 4px #000' } }, last.nume))
      : h('div', {}, h('div', { class: 'big' }, String(d.jocuri.length)), h('div', { class: 'small' }, 'jocuri GBA')));
  },
});

// /#ludoteca (întoarcerea din joc) deschide biblioteca
const dinHash = () => {
  if (location.hash !== '#ludoteca') return;
  history.replaceState(history.state, '', location.pathname + location.search);
  const go = () => (typeof unlocked !== 'undefined' && unlocked) ? openApp('ludoteca') : setTimeout(go, 400);
  go();
};
dinHash(); addEventListener('hashchange', dinHash);
// întoarcere din joc prin „înapoi” cu pagina păstrată în memorie (bfcache): reîmprospătăm pozele și salvările
addEventListener('pageshow', e => { if (e.persisted && ST?.refresh) ST.refresh(false); });

})();
