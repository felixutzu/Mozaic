'use strict';
// Forja — pagina „Idei”: propuneri de proiecte de weekend, câte un card mare pe idee.
(() => {
  window.ForjaPagini = window.ForjaPagini || {};
  const DIF = { 'ușor': 'ușor', mediu: 'mediu', greu: 'greu' };

  function sectiune(titlu, continut, deschisa) {
    const corp = h('div', { class: 'forja-id-corp' }, continut);
    const cap = h('button', { class: 'forja-id-cap', 'aria-expanded': deschisa ? 'true' : 'false' }, h('span', {}, titlu), h('i', {}, deschisa ? '▾' : '▸'));
    corp.style.display = deschisa ? '' : 'none';
    cap.onclick = () => {
      const on = corp.style.display === 'none';
      corp.style.display = on ? '' : 'none';
      cap.setAttribute('aria-expanded', on ? 'true' : 'false');
      cap.lastChild.textContent = on ? '▾' : '▸';
    };
    return h('div', { class: 'forja-id-sec' }, cap, corp);
  }

  window.ForjaPagini.idei = {
    build(el, F) {
      F.css(`
.forja-id-top{display:flex;gap:10px;align-items:center;padding:4px 0 10px}
.forja-id-top .forja-note{flex:1;min-width:0}
.forja-id{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px;margin:0 0 12px;display:flex;flex-direction:column;gap:6px}
.forja-id.resp{opacity:.55}
.forja-id h3{margin:0;font-size:18px;line-height:1.25}
.forja-id-et{display:flex;gap:6px;flex-wrap:wrap}
.forja-id-et span{font-size:12px;padding:3px 9px;border-radius:99px;border:1px solid var(--line);color:var(--sub)}
.forja-id-et .fara{border-color:var(--accent);color:var(--accent)}
.forja-id-sec{border-top:1px solid var(--line)}
.forja-id-cap{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:44px;background:none;border:0;color:var(--fg);font-size:15px;font-weight:600;padding:0}
.forja-id-corp{padding:0 0 10px;color:var(--fg);font-size:14px;line-height:1.45}
.forja-id-corp ol{margin:0;padding-left:20px}
.forja-id-rep{display:flex;align-items:center;gap:10px;min-height:44px;padding:2px 0;cursor:pointer}
.forja-id-rep b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.forja-id-acts{display:flex;gap:8px;flex-wrap:wrap;padding-top:8px}
.forja-id-acts .forja-btn{flex:1 1 auto;min-height:44px}
`);
      const st = { lista: [], sondaj: 0, inCurs: false };
      el._st = st;
      st.buton = h('button', { class: 'forja-btn acc', onclick: () => porneste() }, 'Inspiră-mă');
      st.nota = h('div', { class: 'forja-note' }, 'Idei de weekend, pe baza proiectelor în urcare și a gusturilor tale. Se generează și singure, în fiecare luni.');
      st.lista = h('div', {});
      st.gol = h('div', {});
      el.append(h('div', { class: 'forja-id-top' }, st.nota, st.buton), st.lista, st.gol);

      async function porneste() {
        st.buton.disabled = true;
        try { await F.api('/forja/idei/genereaza', { json: { motiv: 'manual' } }); }
        catch (e) { toast(e.message); st.buton.disabled = false; return; }
        incarca(true);
      }

      function stareButon(inCurs) {
        st.inCurs = inCurs;
        st.buton.disabled = inCurs;
        st.buton.textContent = inCurs ? 'Se gândește…' : 'Inspiră-mă';
        if (inCurs) { if (!st.spin) { st.spin = window.anim.dots(); st.nota.after(st.spin); } }
        else if (st.spin) { st.spin.remove(); st.spin = null; }
      }

      async function incarca(sondeaza) {
        clearTimeout(st.sondaj);
        let j;
        try { j = await F.api('/forja/idei'); }
        catch (e) { st.gol.replaceChildren(h('div', { class: 'forja-note' }, e.message)); stareButon(false); return; }
        st.lista.dataset.n = '';
        const nr0 = st.lista.children.length;
        deseneaza(j.lista || [], nr0 === 0);
        const inCurs = !!j.stare?.inCurs;
        stareButon(inCurs);
        if (inCurs) st.sondaj = setTimeout(() => incarca(true), 3000);
        else if (sondeaza && j.stare?.ultimaEroare) toast('Generarea a eșuat: ' + j.stare.ultimaEroare);
      }
      st.incarca = incarca;

      function deseneaza(lista, prima) {
        st.lista.replaceChildren(...lista.map(carte));
        st.gol.replaceChildren(lista.length ? '' : emptyState({ icon: 'forja', title: 'nicio idee încă', text: 'Apasă „Inspiră-mă” și primești 3–5 idei de proiecte de weekend.', color: '#e8590c' }));
        if (prima && lista.length) window.anim.stagger(st.lista, '.forja-id');
      }

      function carte(i) {
        const reps = i.repouri || [];
        const et = h('div', { class: 'forja-id-et' }, h('span', {}, 'dificultate: ' + (DIF[i.dificultate] || i.dificultate)),
          i.resurse?.ramMB ? h('span', {}, '~' + i.resurse.ramMB + ' MB RAM') : null,
          i.resurse?.disc ? h('span', {}, i.resurse.disc + ' disc') : null,
          (i.etichete || []).map(t => h('span', { class: 'fara' }, t)),
          i.fabricaId ? h('span', {}, 'trimisă la Fabrica') : null);
        const sal = h('button', { class: 'forja-btn' + (i.reactie === 'salvez' ? ' on' : ''), onclick: () => rx('salvez') }, i.reactie === 'salvez' ? 'Salvată' : 'Salvează');
        const nu = h('button', { class: 'forja-btn' + (i.reactie === 'resping' ? ' on' : ''), onclick: () => rx('resping') }, 'Nu mă interesează');
        const fab = h('button', { class: 'forja-btn acc', disabled: !!i.fabricaId, onclick: () => fabrica() }, i.fabricaId ? 'Trimisă la Fabrica' : 'Trimite la Fabrica');
        const el = h('div', { class: 'forja-id' + (i.reactie === 'resping' ? ' resp' : ''), 'data-id': i.id },
          h('h3', {}, i.titlu), et,
          sectiune('De ce acum', h('div', {}, i.deCeAcum || '—'), true),
          sectiune('Ce există deja (' + reps.length + ')', reps.length
            ? reps.map(r => h('div', { class: 'forja-id-rep', onclick: () => F.detalii(r.cheie) }, h('b', {}, r.owner + '/' + r.nume), h('span', { class: 'forja-note' }, '★ ' + F.stele(r.stele)), F.nota(r)))
            : h('div', { class: 'forja-note' }, 'Fără repo similar găsit.'), false),
          sectiune('Ce faci diferit', h('div', {}, i.diferit || '—'), false),
          sectiune('Pași pentru weekend', h('ol', {}, (i.pasi || []).map(p => h('li', {}, p))), false),
          h('div', { class: 'forja-id-acts' }, fab, sal, nu));
        async function rx(r) {
          const nou = i.reactie === r ? null : r;
          try { await F.api('/forja/idei/reactie', { json: { id: i.id, reactie: nou } }); }
          catch (e) { toast(e.message); return; }
          i.reactie = nou;
          el.replaceWith(carte(i));
          toast(nou === 'resping' ? 'notat — nu-ți mai propun așa ceva' : nou === 'salvez' ? 'idee salvată' : 'reacția a fost scoasă');
        }
        async function fabrica() {
          if (!(await confirmBox('Trimiți la Fabrica?', 'Fabrica începe să construiască „' + i.titlu + '” chiar acum, cu pașii din idee.', 'trimite'))) return;
          fab.disabled = true;
          try { const j = await F.api('/forja/idei/fabrica', { json: { id: i.id } }); i.fabricaId = j.fabricaId; toast('trimisă la Fabrica'); el.replaceWith(carte(i)); }
          catch (e) { toast(e.message); fab.disabled = false; }
        }
        return el;
      }
    },
    show(el, F) { el._st?.incarca(); },
    hide(el) { if (el._st) clearTimeout(el._st.sondaj); }
  };
})();
