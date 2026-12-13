'use strict';
// Forja — pagina „Vitrina”: flux de postere în 2 coloane. Atingere = detalii; glisare stânga = salvez,
// glisare dreapta = ascunde (prag 80 px, doar dacă atingerea pornește la ≥ 24 px de margini); anulare 4 s.
(() => {
  const BUCATA = 30, PRAG = 80, MARGINE = 24;
  window.ForjaPagini = window.ForjaPagini || {};
  window.ForjaPagini.vitrina = {
    build(el, F) {
      F.css(`
.forja-vt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-content: start; }
.forja-vt-card { position: relative; background: var(--panel); border: 1px solid var(--line); overflow: hidden; touch-action: pan-y; will-change: transform; cursor: pointer; }
.forja-vt-card.anim { transition: transform .22s ease, opacity .22s ease; }
.forja-vt-poster { position: relative; width: 100%; aspect-ratio: 16 / 10; background: var(--line); overflow: hidden; }
.forja-vt-poster .lit { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; font-size: 34px; font-weight: 700; color: var(--bg); opacity: .85; }
.forja-vt-poster.fb .lit { display: flex; }
.forja-vt-poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .3s; display: block; }
.forja-vt-poster img.gata { opacity: 1; }
.forja-vt-poster::after { content: ''; position: absolute; inset: 0; background: var(--fg); opacity: .08; pointer-events: none; animation: forja-vt-sch 1.2s ease-in-out infinite alternate; }
.forja-vt-poster.gata::after, .forja-vt-poster.fb::after { display: none; }
@keyframes forja-vt-sch { from { opacity: .03; } to { opacity: .14; } }
html[data-anim='oprite'] .forja-vt-poster::after, html[data-perf='1'] .forja-vt-poster::after { animation: none; }
.forja-vt-tit { display: flex; align-items: center; gap: 6px; min-width: 0; }
.forja-vt-tit b { flex: 1; min-width: 0; }
.forja-vt-corp { padding: 8px 10px 6px; display: grid; gap: 4px; }
.forja-vt-corp b { display: block; font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.forja-vt-corp .d { font-size: 12.5px; line-height: 1.35; color: var(--sub); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 34px; }
.forja-vt-corp .m { font-size: 12px; color: var(--sub); display: flex; gap: 8px; flex-wrap: wrap; }
.forja-vt-demo { min-height: 44px; width: 100%; border: 0; border-top: 1px solid var(--line); background: none; color: var(--accent); font-size: 14px; font-weight: 600; }
.forja-vt-demo:active { background: var(--line); }
.forja-vt-sw { position: absolute; inset: 0; display: flex; align-items: center; padding: 0 14px; font-size: 16px; font-weight: 700; opacity: 0; pointer-events: none; color: var(--bg); }
.forja-vt-sw.salv { background: var(--accent); justify-content: flex-end; }
.forja-vt-sw.asc { background: var(--sub); justify-content: flex-start; }
.forja-vt-undo { min-height: 44px; min-width: 44px; margin-left: 12px; padding: 0 12px; border: 0; background: none; color: var(--accent); font-weight: 700; font-size: 15px; }
`);
      const st = { de: 0, fin: false, incarc: false, gen: 0, n: 0, chei: new Set(), t: 0 };
      el._st = st;
      st.grila = h('div', { class: 'forja-vt-grid' });
      st.stare = h('div', {});
      st.mai = h('button', { class: 'forja-btn forja-mai', style: { display: 'none' }, onclick: () => incarca() }, 'mai multe');
      el.append(h('div', { class: 'forja-note', style: { padding: '0 2px 2px' } }, 'Glisează spre stânga ca să salvezi, spre dreapta ca să ascunzi.'), st.grila, st.stare, st.mai);
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) incarca(); }, { rootMargin: '500px' });
      io.observe(st.mai);

      const fara = () => document.documentElement.dataset.anim === 'oprite';
      const culoare = n => { let x = 0; for (const c of n) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };

      // sursa afișată: doar ★ la GitHub; la restul, metrica potrivită sursei
      function sursa(p) {
        const k = p.cheie || '';
        if (k.startsWith('gh:') && p.stele != null) return '★ ' + F.stele(p.stele);
        if (p.hn && p.hn.puncte != null) return '▲ ' + p.hn.puncte;
        if (k.startsWith('hf:')) return p.stele != null ? '♥ ' + F.stele(p.stele) : null;
        if (k.startsWith('dh:')) return p.pulls != null ? '⬇ ' + F.stele(p.pulls) : (p.stele ? '★ ' + F.stele(p.stele) : null);
        return p.stele ? '★ ' + F.stele(p.stele) : null;
      }

      function poster(p) {
        const lit = h('div', { class: 'lit' }, (p.nume || '?').charAt(0).toUpperCase());
        const box = h('div', { class: 'forja-vt-poster' }, lit);
        const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
        img.onload = () => { img.classList.add('gata'); box.classList.add('gata'); };
        img.onerror = () => { img.remove(); box.style.background = `hsl(${culoare(p.nume || '')} 35% 40%)`; box.classList.add('fb'); };
        img.src = p.poster;
        box.append(img);
        return box;
      }

      function card(p) {
        const sw1 = h('div', { class: 'forja-vt-sw salv' }, 'Salvez'), sw2 = h('div', { class: 'forja-vt-sw asc' }, 'Ascund');
        const demo = h('button', { class: 'forja-vt-demo', onclick: e => { e.stopPropagation(); openApp('browser', p.homepage || p.url); } }, 'Deschide demo');
        const c = h('div', { class: 'forja-vt-card', role: 'button', tabindex: '0', 'data-k': p.cheie, onclick: () => { if (!c._glisat) F.detalii(p.cheie); }, onkeydown: e => { if (e.key === 'Enter') F.detalii(p.cheie); } },
          poster(p),
          h('div', { class: 'forja-vt-corp' }, h('div', { class: 'forja-vt-tit' }, h('b', {}, p.nume), F.nota(p)), h('div', { class: 'd' }, p.rezumat || p.descriere || ''),
            h('div', { class: 'm' }, p.limbaj ? h('span', {}, p.limbaj) : null, sursa(p) ? h('span', {}, sursa(p)) : null, p.v7 != null ? h('span', {}, F.v7(p.v7)) : null)),
          demo, sw1, sw2);
        glisare(c, p, sw1, sw2);
        return c;
      }

      function glisare(c, p, sw1, sw2) {
        let x0 = 0, y0 = 0, dx = 0, mod = 0; // mod: 0 liber, 1 orizontal, -1 vertical/ignorat
        const L = document.documentElement.clientWidth || window.innerWidth;
        c.addEventListener('touchstart', e => {
          const t = e.touches[0]; mod = 0; dx = 0; c._glisat = false;
          if (e.touches.length > 1 || t.clientX < MARGINE || t.clientX > L - MARGINE) { mod = -1; return; } // gestul pivotului
          x0 = t.clientX; y0 = t.clientY;
          e.stopPropagation(); // pivotul nu ia gestul de aici
          c.classList.remove('anim');
        }, { passive: true });
        c.addEventListener('touchmove', e => {
          if (mod === -1) return;
          const t = e.touches[0], ax = t.clientX - x0, ay = t.clientY - y0;
          if (mod === 0) {
            if (Math.abs(ax) < 10 && Math.abs(ay) < 10) { e.stopPropagation(); return; }
            mod = Math.abs(ax) > Math.abs(ay) * 1.2 ? 1 : -1;
            if (mod === -1) return;
          }
          e.stopPropagation(); if (e.cancelable) e.preventDefault();
          dx = ax; c._glisat = true;
          c.style.transform = `translateX(${dx}px) rotate(${Math.max(-8, Math.min(8, dx / 18))}deg)`;
          const k = Math.min(1, Math.abs(dx) / PRAG);
          sw1.style.opacity = dx < 0 ? String(k * 0.9) : '0';
          sw2.style.opacity = dx > 0 ? String(k * 0.9) : '0';
        }, { passive: false });
        const fin = e => {
          if (mod !== 1) { if (mod === 0) e.stopPropagation(); return; }
          e.stopPropagation();
          const d = dx; mod = 0;
          setTimeout(() => { c._glisat = false; }, 60);
          if (Math.abs(d) >= PRAG) { vibrate?.(15); actiune(c, p, d < 0 ? 'salvez' : 'ascunde'); }
          else { c.classList.add('anim'); c.style.transform = ''; sw1.style.opacity = sw2.style.opacity = '0'; }
        };
        c.addEventListener('touchend', fin);
        c.addEventListener('touchcancel', () => { if (mod === 1) { c.classList.add('anim'); c.style.transform = ''; sw1.style.opacity = sw2.style.opacity = '0'; } mod = 0; });
      }

      function actiune(c, p, ce) {
        const dupa = c.nextSibling, parinte = c.parentNode;
        const dir = ce === 'salvez' ? -1 : 1;
        const sterge = () => { st.chei.delete(p.cheie); c.remove(); if (!st.grila.children.length && st.fin) gol(); };
        if (fara()) sterge(); else { c.classList.add('anim'); c.style.transform = `translateX(${dir * 140}%) rotate(${dir * 10}deg)`; c.style.opacity = '0'; setTimeout(sterge, 230); }
        const vechea = F.reactii[p.cheie] ?? null;
        const refa = () => {
          c.classList.remove('anim'); c.style.transform = ''; c.style.opacity = '';
          c.querySelectorAll('.forja-vt-sw').forEach(s => { s.style.opacity = '0'; });
          if (dupa && dupa.parentNode === parinte) parinte.insertBefore(c, dupa); else parinte.append(c);
          st.chei.add(p.cheie); st.stare.replaceChildren(); window.anim.pop(c);
        };
        const fa = ce === 'salvez' ? () => F.api('/forja/reactie', { json: { cheie: p.cheie, reactie: 'salvez' } }).then(() => { F.reactii[p.cheie] = 'salvez'; })
          : () => F.api('/forja/vitrina/ascunde', { json: { cheie: p.cheie } });
        const desfa = ce === 'salvez' ? () => F.api('/forja/reactie', { json: { cheie: p.cheie, reactie: vechea } }).then(() => { F.reactii[p.cheie] = vechea; })
          : () => F.api('/forja/vitrina/ascunde', { json: { cheie: p.cheie, anuleaza: true } });
        fa().then(() => {
          const t = toast(ce === 'salvez' ? 'salvat în lista ta' : 'ascuns din Vitrină', 4000);
          t.append(h('button', { class: 'forja-vt-undo', onclick: async () => {
            t.remove();
            try { await desfa(); setTimeout(refa, 0); } catch (e) { toast(e.message); }
          } }, 'Anulează'));
        }).catch(e => { setTimeout(refa, 240); toast(e.message); });
      }

      function gol() {
        st.stare.replaceChildren(emptyState({ icon: 'search', title: 'Vitrina e goală', text: 'Încă nu sunt proiecte cu poster. Apar din Show HN și din proiectele noi cu imagine.', color: '#e8590c',
          action: { label: 'reîncarcă', run: () => reincarca() } }));
      }
      async function incarca() {
        if (st.incarc || st.fin) return;
        st.incarc = true; const gen = st.gen;
        st.stare.replaceChildren(window.anim.dots());
        try {
          const j = await F.api('/forja/vitrina?limit=' + BUCATA + '&de=' + st.de);
          if (gen !== st.gen) return;
          const lista = (j.lista || []).filter(p => !st.chei.has(p.cheie));
          for (const p of lista) { st.chei.add(p.cheie); if (p.reactie != null) F.reactii[p.cheie] = p.reactie; }
          const primul = st.n === 0;
          st.grila.append(...lista.map(card));
          st.n += lista.length;
          if (primul && lista.length) window.anim.stagger(st.grila, '.forja-vt-card');
          st.de = j.urm ?? st.de + (j.lista || []).length;
          if (!j.urm || !(j.lista || []).length) st.fin = true;
          st.stare.replaceChildren();
          if (!st.n) gol();
        } catch (e) {
          if (gen !== st.gen) return;
          st.stare.replaceChildren(emptyState({ icon: 'refresh', title: 'nu merge acum', text: e.message, color: '#e8590c', action: { label: 'încearcă din nou', run: () => incarca() } }));
        } finally { if (gen === st.gen) { st.incarc = false; st.mai.style.display = st.fin ? 'none' : ''; } }
      }
      function reincarca() {
        st.gen++; st.de = 0; st.fin = false; st.incarc = false; st.n = 0; st.chei.clear(); st.t = Date.now();
        st.grila.replaceChildren(); st.stare.replaceChildren(); incarca();
      }
      st.reincarca = reincarca;
    },
    show(el, F) {
      const st = el._st;
      if (!st.t || Date.now() - st.t > 5 * 60000) st.reincarca();
    },
  };
})();
