'use strict';
// Forja — pagina „Clasament”: cele mai bune proiecte după notă, pe perioade, în urcare sau bijuterii ascunse.
(() => {
  const BUCATA = 20;
  const SEG = [
    ['azi', 'azi', 'Proiectele găsite în ultimele 24 de ore, după notă.'],
    ['saptamana', 'săptămână', 'Găsite în ultimele 7 zile, după notă.'],
    ['luna', 'lună', 'Găsite în ultimele 30 de zile, după notă.'],
    ['urcare', 'în urcare', 'Cele care câștigă stele cel mai repede acum (impulsul din notă).'],
    ['bijuterii', 'bijuterii', 'Sub 500 de stele, dar cu nota 60 sau mai mare: încă nu le știe nimeni.'],
  ];
  window.ForjaPagini = window.ForjaPagini || {};
  window.ForjaPagini.clasament = {
    build(el, F) {
      const st = { per: 'azi', toate: [], afisate: 0, gen: 0, incarc: false, t: 0 };
      el._st = st;
      const segBox = h('div', { class: 'forja-cips' });
      const btns = SEG.map(([id, nume]) => {
        const b = h('button', { class: 'forja-cip' + (id === st.per ? ' on' : ''), onclick: () => { st.per = id; btns.forEach((x, i) => x.classList.toggle('on', SEG[i][0] === id)); descr.textContent = SEG[btns.indexOf(b)][2]; incarca(); } }, nume);
        segBox.append(b); return b;
      });
      const descr = h('div', { class: 'forja-note' }, SEG[0][2]);
      const filtreBox = h('div', {});
      st.filtre = F.filtre(filtreBox, () => incarca(), { doar: ['cat'] });
      st.lista = h('div', {});
      st.stare = h('div', {});
      st.mai = h('button', { class: 'forja-btn forja-mai', style: { display: 'none' }, onclick: () => deseneaza() }, 'mai multe');
      el.append(segBox, descr, filtreBox, st.lista, st.stare, st.mai);
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) deseneaza(); }, { rootMargin: '500px' });
      io.observe(st.mai);

      // desenează încă o bucată de 20 din lista adusă
      function deseneaza() {
        if (st.afisate >= st.toate.length) { st.mai.style.display = 'none'; return; }
        const primul = st.afisate === 0;
        const bucata = st.toate.slice(st.afisate, st.afisate + BUCATA);
        st.lista.append(...bucata.map((p, i) => F.card(p, { rang: st.afisate + i + 1 })));
        st.afisate += bucata.length;
        if (primul) window.anim.stagger(st.lista, '.forja-card');
        st.mai.style.display = st.afisate < st.toate.length ? '' : 'none';
      }
      async function incarca() {
        const gen = ++st.gen;
        st.afisate = 0; st.toate = []; st.t = Date.now();
        st.lista.replaceChildren(); st.mai.style.display = 'none';
        st.stare.replaceChildren(window.anim.dots());
        const q = new URLSearchParams({ perioada: st.per, limit: '50' }), f = st.filtre.get();
        if (f.cat) q.set('cat', f.cat);
        try {
          const j = await F.api('/forja/clasament?' + q);
          if (gen !== st.gen) return;
          st.toate = j.lista || [];
          st.stare.replaceChildren();
          if (!st.toate.length) st.stare.replaceChildren(emptyState({ icon: 'search', title: 'încă nu e nimeni aici', text: 'Pentru perioada și categoria aleasă nu e niciun proiect. Alege altă perioadă.', color: '#e8590c' }));
          else deseneaza();
        } catch (e) {
          if (gen !== st.gen) return;
          st.stare.replaceChildren(emptyState({ icon: 'refresh', title: 'nu merge acum', text: e.message, color: '#e8590c', action: { label: 'încearcă din nou', run: () => incarca() } }));
        }
      }
      st.incarca = incarca;
    },
    show(el) {
      const st = el._st;
      if (!st.t || Date.now() - st.t > 5 * 60000) st.incarca();
    },
  };
})();
