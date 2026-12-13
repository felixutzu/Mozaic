// Comutatorul AI — o bulină mică prinsă de marginea ecranului, în Atelier 3D și Atelier CNC.
// Atinsă: alegi modelul de CHAT (cod, programe, corecturi) și modelul FOTO (poze pentru piese). Trasă: se mută și se lipește
// de marginea cea mai apropiată. Cu două degete (sau butoanele −/+) se face mai mică sau mai mare. Alegerea stă pe server
// (/api/ai/comutator), deci contează pentru toate atelierele; poziția și mărimea stau pe telefon.
(() => {
  if (window.ComutatorAI) return;
  const CSS = `
  .cai { position: fixed; z-index: 880; touch-action: none; user-select: none; -webkit-user-select: none; transform-origin: top right; font-size: 13px; color: var(--fg, #eee); }
  .cai.st { transform-origin: top left; }
  .cai-b { display: flex; align-items: center; gap: 5px; height: 34px; padding: 0 9px; background: var(--panel, #222); border: 1px solid var(--accent, #1ba1e2); box-shadow: 0 2px 10px rgba(0,0,0,.45); border-radius: 17px; white-space: nowrap; max-width: 210px; overflow: hidden; cursor: grab; }
  .cai-b i { width: 8px; height: 8px; border-radius: 50%; background: #3fb950; flex: none; } .cai-b i.f { background: #e3a008; } .cai-b i.off { background: #888; }
  .cai-b span { overflow: hidden; text-overflow: ellipsis; }
  .cai-p { position: absolute; top: 40px; right: 0; width: 250px; max-height: 62vh; overflow: auto; background: var(--bg, #111); border: 1px solid var(--line, #444); box-shadow: 0 6px 24px rgba(0,0,0,.55); padding: 7px; display: none; }
  .cai.st .cai-p { right: auto; left: 0; } .cai.des .cai-p { display: block; }
  .cai-s { font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--sub, #999); margin: 6px 0 3px; display: flex; justify-content: space-between; align-items: center; }
  .cai-g { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
  .cai-g button { min-height: 34px; padding: 3px 5px; border: 1px solid var(--line, #444); background: var(--panel, #222); color: var(--fg, #eee); font: inherit; font-size: 12px; text-align: left; line-height: 1.15; border-radius: 2px; }
  .cai-g button small { display: block; color: var(--sub, #999); font-size: 10.5px; }
  .cai-g button.on { background: var(--accent, #1ba1e2); border-color: var(--accent, #1ba1e2); color: #fff; } .cai-g button.on small { color: #e8f4ff; }
  .cai-g button:disabled { opacity: .45; }
  .cai-t { display: flex; gap: 3px; margin-top: 7px; } .cai-t button { flex: 1; min-height: 34px; border: 1px solid var(--line, #444); background: var(--panel, #222); color: var(--fg, #eee); font: inherit; border-radius: 2px; }
  .cai-t button.on { background: var(--accent, #1ba1e2); color: #fff; }
  .cai-sw { font-size: 11px; color: var(--sub, #999); display: flex; align-items: center; gap: 4px; text-transform: none; letter-spacing: 0; }
  .cai-sw input { margin: 0; }`;
  const LS = 'comutatorAI', h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } e.append(...c.filter(x => x != null)); return e; };
  let poz = { dr: true, y: 0.045, s: 1 }; try { Object.assign(poz, JSON.parse(localStorage.getItem(LS) || '{}')); } catch { /* implicit */ }
  const salv = () => { try { localStorage.setItem(LS, JSON.stringify(poz)); } catch { /* plin */ } };
  const D = { pref: { chat: 'auto', foto: 'auto', strict: false }, chat: [], foto: [] };
  const cer = async (json) => { const r = await fetch('/api/ai/comutator', { method: json ? 'POST' : 'GET', headers: { 'x-mozaic': '1', ...(json ? { 'Content-Type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Eroare ' + r.status); return j; };

  let el = null, bula, txt, punct, pan, gChat, gFoto, strict;
  const proprietari = new Set();
  function construieste() {
    document.head.append(h('style', {}, CSS));
    punct = h('i'); txt = h('span', {}, 'AI');
    bula = h('div', { class: 'cai-b', role: 'button', 'aria-label': 'comutatorul AI: alege modelele' }, punct, txt);
    gChat = h('div', { class: 'cai-g' }); gFoto = h('div', { class: 'cai-g' });
    strict = h('input', { type: 'checkbox', onchange: () => alege({ strict: strict.checked }) });
    const marime = d => { poz.s = Math.max(0.7, Math.min(1.7, Math.round((poz.s + d) * 10) / 10)); aplica(); salv(); };
    pan = h('div', { class: 'cai-p' },
      h('div', { class: 'cai-s' }, h('span', {}, 'chat · cod și programe'), h('label', { class: 'cai-sw', title: 'doar modelul ales, fără rezerve' }, strict, 'doar el')), gChat,
      h('div', { class: 'cai-s' }, h('span', {}, 'foto · poze pentru piese')), gFoto,
      h('div', { class: 'cai-t' }, h('button', { onclick: () => marime(-0.1), 'aria-label': 'mai mic' }, '−'), h('button', { onclick: () => marime(0.1), 'aria-label': 'mai mare' }, '+'), h('button', { onclick: () => deschide(false) }, 'Închide')));
    el = h('div', { class: 'cai' }, bula, pan);
    // atingeri: tras = mutat (se lipește de margine), atins scurt = deschis, două degete = mărime
    const pts = new Map(); let start = null, pinch = null;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.cai-p') && pts.size === 0 && e.pointerType !== 'touch') return; // în panou, mouse-ul apasă butoane
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1 && e.target.closest('.cai-b')) { start = { x: e.clientX, y: e.clientY, t: Date.now(), r: el.getBoundingClientRect(), mutat: false }; bula.setPointerCapture?.(e.pointerId); }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: poz.s }; start = null; }
    });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; poz.s = Math.max(0.7, Math.min(1.7, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d))); aplica(); e.preventDefault(); return; }
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.mutat && Math.hypot(dx, dy) < 7) return;
      start.mutat = true; el.style.left = (start.r.left + dx) + 'px'; el.style.right = 'auto'; el.style.top = (start.r.top + dy) + 'px'; el.classList.add('st');
    });
    const sus = e => {
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size < 2) { pinch = null; salv(); } return; }
      if (!start) return;
      const s = start; start = null;
      if (!s.mutat) { if (Date.now() - s.t < 600 && e.type === 'pointerup') deschide(!el.classList.contains('des')); return; }
      const r = el.getBoundingClientRect();
      poz.dr = r.left + r.width / 2 > innerWidth / 2; poz.y = Math.max(0.04, Math.min(0.9, r.top / innerHeight)); aplica(); salv();
    };
    el.addEventListener('pointerup', sus); el.addEventListener('pointercancel', sus);
    document.addEventListener('pointerdown', e => { if (el.classList.contains('des') && !el.contains(e.target)) deschide(false); }, true);
    document.body.append(el); aplica();
  }
  function aplica() {
    if (!el) return;
    el.classList.toggle('st', !poz.dr);
    el.style.top = Math.round(poz.y * innerHeight) + 'px';
    if (poz.dr) { el.style.right = '6px'; el.style.left = 'auto'; } else { el.style.left = '6px'; el.style.right = 'auto'; }
    el.style.transform = 'scale(' + poz.s.toFixed(2) + ')';
  }
  addEventListener('resize', () => aplica());
  const nume = (l, id) => (l.find(m => m.id === id) || {}).name || id;
  const scurt = n => { const t = String(n).replace(/^(Mac · |Local · )/, ''); return t.length <= 18 ? t : t.split(' ').slice(0, 2).join(' '); };
  function randeaza() {
    if (!el) return;
    const p = D.pref, foto = p.foto === 'oprit' ? 'fără foto' : p.foto === 'auto' ? 'foto auto' : scurt(nume(D.foto, p.foto));
    txt.textContent = (p.chat === 'auto' ? 'AI auto' : scurt(nume(D.chat, p.chat))) + ' · 📷 ' + foto;
    const chatOk = p.chat === 'auto' || D.chat.some(m => m.id === p.chat);
    punct.className = !chatOk ? 'off' : p.strict ? 'f' : '';
    strict.checked = !!p.strict; strict.disabled = p.chat === 'auto';
    const info = m => (m.rata != null ? m.rata + '%' : '') + (m.ms ? ' · ' + Math.max(1, Math.round(m.ms / 1000)) + ' s' : '') + (m.vision ? ' · vede' : '');
    gChat.replaceChildren(h('button', { class: p.chat === 'auto' ? 'on' : '', onclick: () => alege({ chat: 'auto' }) }, 'Automat', h('small', {}, 'cel mai bun acum')),
      ...D.chat.map(m => h('button', { class: p.chat === m.id ? 'on' : '', onclick: () => alege({ chat: m.id }) }, scurt(m.name), h('small', {}, info(m) || (m.local ? 'pe server' : 'gratuit')))));
    if (p.chat !== 'auto' && !D.chat.some(m => m.id === p.chat)) gChat.append(h('button', { class: 'on', disabled: '' }, p.chat, h('small', {}, 'indisponibil acum')));
    gFoto.replaceChildren(h('button', { class: p.foto === 'auto' ? 'on' : '', onclick: () => alege({ foto: 'auto' }) }, 'Automat', h('small', {}, 'primul care merge')),
      ...D.foto.map(m => h('button', { class: p.foto === m.id ? 'on' : '', onclick: () => alege({ foto: m.id }) }, m.name, h('small', {}, info(m) || m.note))),
      h('button', { class: p.foto === 'oprit' ? 'on' : '', onclick: () => alege({ foto: 'oprit' }) }, 'Oprit', h('small', {}, 'fără poze')));
  }
  async function incarca() { try { Object.assign(D, await cer()); randeaza(); } catch { /* serverul răspunde mai târziu */ } }
  async function alege(o) { Object.assign(D.pref, o); randeaza(); try { Object.assign(D, await cer(o)); randeaza(); } catch (e) { window.toast?.('Comutator: ' + e.message); } navigator.vibrate?.(10); }
  function deschide(da) { el.classList.toggle('des', da); if (da) incarca(); }
  window.ComutatorAI = {
    arata(cine) { proprietari.add(cine || 'x'); if (!el) construieste(); el.style.display = ''; incarca(); },
    ascunde(cine) { proprietari.delete(cine || 'x'); if (el && !proprietari.size) { el.style.display = 'none'; el.classList.remove('des'); } },
    pref: () => D.pref,
  };
})();
