// Ludoteca GBA — comenzile tactile pentru telefon ținut vertical.
// • Zone mari: toată jumătatea stângă a consolei e crucea, toată jumătatea dreaptă e A/B. Direcția se calculează
//   după unghiul față de centrul crucii (diagonalele sunt mai înguste decât direcțiile drepte, ca la o cruce reală).
// • Cruce „mobilă” (opțional): centrul e acolo unde pui degetul și îl urmează dacă tragi prea departe.
// • A/B: proiecția pe axa B→A; în mijloc apeși ambele.
// • Fiecare deget își păstrează zona de la atingere și poate glisa liber; mai multe degete în același timp.
// • Vibrație scurtă la apăsare, controller fizic → butoanele de pe ecran se ascund.
const CHEIE = 'ludoteca-controale';
const IMPLICIT = { marime: 'm', stanga: false, cruce: 'fixa', vibratii: true, tema: 'noapte' };
export const TEME = { noapte: 'noapte', violet: 'violet clasic', accent: 'culoarea Mozaic', alb: 'alb' };
const MARIMI = { s: 0.86, m: 1, l: 1.12 };
const K = 0.5;            // diagonală doar când |dx|/|dy| e între 0.5 și 2 (≈37°), restul e direcție dreaptă
const DIR_EL = { up: 'c-sus', down: 'c-jos', left: 'c-st', right: 'c-dr' };

export function Comenzi(o) {
  const $ = id => document.getElementById(id);
  const pad = $('pad'), zC = $('zonaCruce'), zAB = $('zonaAB'), cruce = $('cruce'), inel = $('inel'), maner = $('maner');
  let S = { ...IMPLICIT };
  try { Object.assign(S, JSON.parse(localStorage.getItem(CHEIE) || '{}')); } catch { /* implicit */ }

  // ---------- geometria, citită o singură dată (nu la fiecare mișcare) ----------
  let G = null;
  const mas = () => {
    const r = e => e.getBoundingClientRect();
    const c = r(cruce), a = r(pad.querySelector('[data-b=a]')), b = r(pad.querySelector('[data-b=b]'));
    const ca = { x: a.left + a.width / 2, y: a.top + a.height / 2 }, cb = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const len = Math.hypot(ca.x - cb.x, ca.y - cb.y) || 1;
    G = { zC: r(zC), zAB: r(zAB), cx: c.left + c.width / 2, cy: c.top + c.height / 2, cw: c.width,
      ab: { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2, ux: (ca.x - cb.x) / len, uy: (ca.y - cb.y) / len, half: len / 2 } };
  };
  new ResizeObserver(() => mas()).observe(pad);
  addEventListener('orientationchange', () => setTimeout(mas, 300));

  const directii = (dx, dy, mort) => {
    if (Math.hypot(dx, dy) < mort) return [];
    const r = [], ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax > K * ay) r.push(dx > 0 ? 'right' : 'left');
    if (ay > K * ax) r.push(dy > 0 ? 'down' : 'up');
    return r;
  };
  const butoaneAB = (x, y) => {
    const t = ((x - G.ab.x) * G.ab.ux + (y - G.ab.y) * G.ab.uy) / G.ab.half;
    return t > 0.24 ? ['a'] : t < -0.24 ? ['b'] : ['a', 'b'];
  };

  // ---------- degetele ----------
  const degete = new Map();   // pointerId → { zona, ox, oy, el, b: [...] }
  const apasate = new Set();
  function laAtingere(e) {
    if (!G) mas();
    const x = e.clientX, y = e.clientY, el = e.target.closest('[data-b]');
    if (el && !el.closest('#zonaAB')) return { zona: 'buton', el, b: [el.dataset.b] };
    const inZ = z => x >= z.left && x <= z.right && y >= z.top && y <= z.bottom;
    if (inZ(G.zC)) {
      if (S.cruce === 'mobila') { arataInel(x, y); return { zona: 'mobila', ox: x, oy: y, b: [] }; }
      return { zona: 'cruce', b: directii(x - G.cx, y - G.cy, G.cw * 0.1) };
    }
    if (inZ(G.zAB)) return { zona: 'ab', b: butoaneAB(x, y) };
    return null;
  }
  function laMiscare(d, e) {
    const x = e.clientX, y = e.clientY;
    if (d.zona === 'cruce') d.b = directii(x - G.cx, y - G.cy, G.cw * 0.1);
    else if (d.zona === 'ab') d.b = butoaneAB(x, y);
    else if (d.zona === 'mobila') {
      const R = G.cw * 0.42;
      let dx = x - d.ox, dy = y - d.oy;
      const l = Math.hypot(dx, dy);
      if (l > R) { d.ox = x - dx / l * R; d.oy = y - dy / l * R; dx = x - d.ox; dy = y - d.oy; inel.style.translate = `${d.ox}px ${d.oy}px`; }
      maner.style.translate = `${dx}px ${dy}px`;
      d.b = directii(dx, dy, 14);
    } else if (d.zona === 'buton') {
      const r = d.el.getBoundingClientRect(), m = 28;
      d.b = x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m ? [d.el.dataset.b] : [];
    }
  }
  function arataInel(x, y) { inel.style.translate = `${x}px ${y}px`; maner.style.translate = '0px 0px'; inel.classList.add('vede'); cruce.classList.add('ascunsa'); }
  function ascundeInel() { inel.classList.remove('vede'); cruce.classList.remove('ascunsa'); }

  function aplica() {
    const nou = new Set();
    if (o.activ()) for (const d of degete.values()) for (const b of d.b) nou.add(b);
    let n = 0;
    for (const b of [...apasate]) if (!nou.has(b)) { o.elibereaza(b); apasate.delete(b); }
    for (const b of nou) if (!apasate.has(b)) { o.apasa(b); apasate.add(b); n++; }
    if (n && S.vibratii && navigator.vibrate) navigator.vibrate(7);
    deseneaza();
  }
  // înclinarea crucii spre direcția apăsată + butoanele apăsate
  function deseneaza() {
    for (const [b, c] of Object.entries(DIR_EL)) cruce.querySelector('.' + c).classList.toggle('apasat', apasate.has(b));
    const dx = (apasate.has('right') ? 1 : 0) - (apasate.has('left') ? 1 : 0), dy = (apasate.has('down') ? 1 : 0) - (apasate.has('up') ? 1 : 0);
    cruce.style.transform = dx || dy ? `perspective(500px) rotateX(${-dy * 12}deg) rotateY(${dx * 12}deg)` : '';
    for (const el of pad.querySelectorAll('[data-b]')) el.classList.toggle('apasat', apasate.has(el.dataset.b));
  }

  pad.addEventListener('pointerdown', e => {
    o.primaAtingere?.();
    if (e.target.closest('[data-actiune]')) return;
    const d = laAtingere(e);
    if (!d) return;
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch { /* ok */ }
    degete.set(e.pointerId, d); aplica();
  });
  pad.addEventListener('pointermove', e => {
    const d = degete.get(e.pointerId); if (!d) return;
    laMiscare(d, e); aplica();
  });
  const sfarsit = e => { const d = degete.get(e.pointerId); if (!d) return; degete.delete(e.pointerId); if (d.zona === 'mobila') ascundeInel(); aplica(); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, sfarsit);

  // ---------- controller fizic (Gamepad API, așezare standard) ----------
  const HARTA = { 0: 'b', 1: 'a', 2: 'b', 3: 'a', 4: 'l', 5: 'r', 6: 'l', 7: 'r', 8: 'select', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const dinPad = new Set();
  let bucla = 0, casaVeche = false;
  function citesteControler() {
    bucla = 0;
    const gp = [...(navigator.getGamepads?.() || [])].filter(Boolean);
    if (!gp.length) { document.body.classList.remove('controler'); for (const b of dinPad) { o.elibereaza(b); } dinPad.clear(); mas(); return; }
    const acum = new Set();
    if (o.activ()) for (const g of gp) {
      g.buttons.forEach((bt, i) => { if (bt.pressed && HARTA[i]) acum.add(HARTA[i]); });
      const [x = 0, y = 0] = g.axes;
      if (x < -0.5) acum.add('left'); if (x > 0.5) acum.add('right'); if (y < -0.5) acum.add('up'); if (y > 0.5) acum.add('down');
    }
    const casa = gp.some(g => g.buttons[16]?.pressed || (g.buttons[8]?.pressed && g.buttons[9]?.pressed));
    if (casa && !casaVeche) o.laMeniu();
    casaVeche = casa;
    for (const b of dinPad) if (!acum.has(b)) o.elibereaza(b);
    for (const b of acum) if (!dinPad.has(b)) o.apasa(b);
    dinPad.clear(); acum.forEach(b => dinPad.add(b));
    bucla = requestAnimationFrame(citesteControler);
  }
  addEventListener('gamepadconnected', () => { document.body.classList.add('controler'); o.mesaj?.('controller conectat'); if (!bucla) bucla = requestAnimationFrame(citesteControler); });

  // ---------- setări ----------
  function aplicaSetari() {
    const b = document.body;
    for (const t of Object.keys(TEME)) b.classList.toggle('t-' + t, S.tema === t);
    b.classList.toggle('stanga', !!S.stanga);
    document.documentElement.style.setProperty('--u', MARIMI[S.marime] || 1);
    localStorage.setItem(CHEIE, JSON.stringify(S));
    requestAnimationFrame(mas);
  }
  aplicaSetari();

  function panou(h) {
    const grup = (titlu, cheie, opt) => {
      const r = h('div', { class: 'seg' });
      const fa = () => r.replaceChildren(...Object.entries(opt).map(([v, et]) => h('button', {
        class: 'btn' + (String(S[cheie]) === v ? ' acc' : ''),
        onclick: () => { S[cheie] = v === 'true' ? true : v === 'false' ? false : v; aplicaSetari(); fa(); },
      }, et)));
      fa();
      return [h('div', { class: 'et' }, titlu), r];
    };
    return h('div', {},
      ...grup('mărimea butoanelor', 'marime', { s: 'mici', m: 'normale', l: 'mari' }),
      ...grup('crucea', 'cruce', { fixa: 'fixă', mobila: 'mobilă (unde pui degetul)' }),
      ...grup('mâna', 'stanga', { false: 'crucea în stânga', true: 'crucea în dreapta' }),
      ...grup('vibrații', 'vibratii', { true: 'pornite', false: 'oprite' }),
      ...grup('culori', 'tema', TEME));
  }

  return {
    panou,
    elibereazaTot() { degete.clear(); ascundeInel(); aplica(); },
  };
}
