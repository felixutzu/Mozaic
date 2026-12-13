'use strict';
// Forja — pagina „Noutăți”: ce s-a găsit de curând, cu filtre, căutare și listă infinită (bucăți de 20).
(() => {
  const BUCATA = 20;
  window.ForjaPagini = window.ForjaPagini || {};
  window.ForjaPagini.noutati = {
    build(el, F) {
      F.css(`
.forja-nt-search { width: 100%; box-sizing: border-box; min-height: 44px; }
.forja-nt-gol { padding: 8px 0; }
`);
      const st = { de: null, fin: false, incarc: false, gen: 0, n: 0, q: '', chei: new Set(), mark: F.citite(), t: 0, tm: 0 };
      el._st = st;
      st.ult = h('b', {}, 'Ultima colectare');
      st.ultSub = h('span', {}, '');
      st.btn = h('button', { class: 'forja-btn acc', onclick: () => colecteaza() }, 'colectează acum');
      const bar = h('div', { class: 'forja-bar' }, h('div', { class: 'forja-ult' }, st.ult, st.ultSub), st.btn);
      const cauta = h('input', { class: 'field forja-nt-search', type: 'search', placeholder: 'caută în proiecte…', enterkeyhint: 'search', autocomplete: 'off', 'aria-label': 'caută' });
      cauta.addEventListener('input', () => { clearTimeout(st.tm); st.tm = setTimeout(() => { st.q = cauta.value.trim(); reincarca(); }, 350); });
      const filtreBox = h('div', {});
      st.filtre = F.filtre(filtreBox, () => reincarca());
      st.lista = h('div', {});
      st.stare = h('div', {});
      st.mai = h('button', { class: 'forja-btn forja-mai', style: { display: 'none' }, onclick: () => incarca() }, 'mai multe');
      el.append(bar, cauta, filtreBox, st.lista, st.stare, st.mai);

      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) incarca(); }, { rootMargin: '500px' });
      io.observe(st.mai);

      function scrieBara() {
        const S = F.stare;
        st.ultSub.textContent = S ? F.acum(S.ultimaColectare) + (S.noi ? ' · ' + S.noi + ' noi' : '') : 'se încarcă…';
      }
      st.bara = scrieBara;
      // butonul rămâne blocat 5 min după apăsare (supraviețuiește închiderii aplicației)
      const blocat = () => { const t = +localStorage.getItem('forja-colectare') || 0; return Math.max(0, t + 300000 - Date.now()); };
      const arataBtn = () => {
        const r = blocat();
        st.btn.disabled = r > 0; st.btn.textContent = r > 0 ? 'colectare pornită' : 'colectează acum';
        clearTimeout(st.tb); if (r > 0) st.tb = setTimeout(arataBtn, r + 50);
      };
      st.arataBtn = arataBtn; arataBtn();
      async function colecteaza() {
        if (st.btn.disabled) return;
        try { await F.api('/forja/colecteaza', { json: {} }); try { localStorage.setItem('forja-colectare', String(Date.now())); } catch { /* fără stocare */ } arataBtn(); toast('colectarea a pornit — apar proiecte noi în câteva minute'); setTimeout(async () => { await F.reimprospata(); scrieBara(); }, 5000); }
        catch (e) { toast(e.message); }
      }
      function gol() {
        st.stare.replaceChildren(emptyState({ icon: 'search', title: 'nimic găsit', text: 'Nu e niciun proiect pentru filtrele alese. Încearcă altă căutare sau scoate filtrele.', color: '#e8590c',
          action: { label: 'scoate filtrele', run: () => { cauta.value = ''; st.q = ''; st.filtre.reset(); reincarca(); } } }));
      }
      async function incarca() {
        if (st.incarc || st.fin) return;
        st.incarc = true; const gen = st.gen;
        st.stare.replaceChildren(window.anim.dots());
        const f = st.filtre.get(), q = new URLSearchParams({ limit: String(BUCATA) });
        if (st.de) q.set('de', String(st.de));
        if (f.cat) q.set('cat', f.cat);
        if (f.limbaj) q.set('limbaj', f.limbaj);
        if (f.licenta) q.set('licenta', f.licenta);
        if (f.server) q.set('server', '1');
        if (st.q) q.set('q', st.q);
        try {
          const j = await F.api('/forja/noutati?' + q);
          if (gen !== st.gen) return;
          const lista = (j.lista || []).filter(p => !st.chei.has(p.cheie));
          for (const p of lista) st.chei.add(p.cheie);
          const primul = st.n === 0;
          st.lista.append(...lista.map(p => F.card(p, { nou: p.gasit > st.mark })));
          st.n += lista.length;
          if (primul && lista.length) window.anim.stagger(st.lista, '.forja-card');
          st.de = j.urm;
          if ((j.lista || []).length < BUCATA || !j.urm) st.fin = true;
          st.stare.replaceChildren();
          if (!st.n) gol();
          else if (st.fin) st.stare.replaceChildren(h('div', { class: 'forja-note', style: { textAlign: 'center', padding: '12px 0' } }, 'asta e tot ce am găsit'));
        } catch (e) {
          if (gen !== st.gen) return;
          st.stare.replaceChildren(emptyState({ icon: 'refresh', title: 'nu merge acum', text: e.message, color: '#e8590c', action: { label: 'încearcă din nou', run: () => incarca() } }));
        } finally { if (gen === st.gen) { st.incarc = false; st.mai.style.display = st.fin ? 'none' : ''; } }
      }
      function reincarca() {
        st.gen++; st.de = null; st.fin = false; st.incarc = false; st.n = 0; st.chei.clear(); st.t = Date.now();
        st.lista.replaceChildren(); st.stare.replaceChildren(); incarca();
      }
      st.reincarca = reincarca; st.incarca = incarca;
    },
    async show(el, F) {
      const st = el._st;
      st.bara(); st.arataBtn();
      if (Date.now() - st.t > 5 * 60000) { st.mark = F.citite(); st.reincarca(); }
      await F.reimprospata(); st.bara();
      // după o privire la listă, tot ce e aici se socotește citit (marcajele „nou” rămân până la următoarea vizită)
      clearTimeout(st.cit); st.cit = setTimeout(() => F.marcheazaCitit(), 4000);
    },
  };
})();
