'use strict';
// Forja — pagina „Urmărite”: lista salvată (cu export), categorii urmărite, prag și ponderi, starea surselor.
(() => {
  window.ForjaPagini = window.ForjaPagini || {};
  const COMP = [['impuls', 'Impuls'], ['sanatate', 'Sănătate'], ['calitate', 'Calitate'], ['server', 'Potrivire server'], ['mine', 'Gustul tău']];
  const IMPLICIT = { impuls: 30, sanatate: 20, calitate: 15, server: 15, mine: 20 };
  const SURSE = {
    'github-search': 'GitHub · căutare', 'github-core': 'GitHub · detalii', github: 'GitHub', trending: 'GitHub Trending',
    hn: 'Show HN', lobsters: 'lobste.rs', hf: 'Hugging Face', dockerhub: 'Docker Hub', awesome: 'awesome-selfhosted', 'awesome-selfhosted': 'awesome-selfhosted'
  };

  const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  // Normalizează ponderile la suma 100: cea mișcată rămâne, celelalte se scalează proporțional.
  function normalizeaza(p, k, v) {
    const ids = COMP.map(c => c[0]), rest = ids.filter(i => i !== k);
    v = Math.max(0, Math.min(100, Math.round(v)));
    const suma = rest.reduce((s, i) => s + (p[i] || 0), 0), ramas = 100 - v;
    const brut = {};
    for (const i of rest) brut[i] = suma > 0 ? (p[i] || 0) * ramas / suma : ramas / rest.length;
    const out = { [k]: v };
    let dat = v;
    for (const i of rest) { out[i] = Math.floor(brut[i]); dat += out[i]; }
    const ord = rest.slice().sort((a, b) => (brut[b] - out[b]) - (brut[a] - out[a]));
    for (let j = 0; dat < 100 && ord.length; j++, dat++) out[ord[j % ord.length]]++;
    return out;
  }

  window.ForjaPagini.urmarite = {
    build(el, F) {
      F.css(`
.forja-ur { display: grid; gap: 14px; align-content: start; padding: 4px 0 24px; }
.forja-ur h3 { margin: 10px 0 0; font-size: 18px; font-weight: 600; }
.forja-ur-rand { display: flex; align-items: center; gap: 8px; min-height: 52px; border-bottom: 1px solid var(--line); }
.forja-ur-rand > .forja-ur-nume { flex: 1; min-width: 0; min-height: 44px; display: flex; flex-direction: column; justify-content: center; background: none; border: 0; padding: 0; color: var(--fg); text-align: left; font-size: 16px; -webkit-tap-highlight-color: transparent; }
.forja-ur-rand small { color: var(--sub); font-size: 12px; }
.forja-ur-rand.asc .forja-ur-nume { opacity: .5; text-decoration: line-through; }
.forja-ur-nume > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.forja-ur-ic { flex: none; width: 44px; height: 44px; display: grid; place-items: center; border: 1.5px solid var(--line); background: none; color: var(--fg); font-size: 17px; }
.forja-ur-ic.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 24%, transparent); }
.forja-ur-nou { display: flex; gap: 8px; }
.forja-ur-in { flex: 1; min-width: 0; min-height: 44px; padding: 0 12px; border: 1.5px solid var(--line); background: none; color: var(--fg); font-size: 16px; }
.forja-ur-sl { display: grid; gap: 2px; }
.forja-ur-sl .forja-ur-cap { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; }
.forja-ur-sl .forja-ur-cap b { color: var(--accent); font-variant-numeric: tabular-nums; }
.forja-ur-sl input[type=range] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--accent); touch-action: pan-y; }
.forja-ur-src { padding: 8px 0; border-bottom: 1px solid var(--line); display: grid; gap: 2px; }
.forja-ur-src .forja-ur-cap { display: flex; justify-content: space-between; gap: 8px; font-size: 15px; }
.forja-ur-src .rem { color: var(--accent); font-variant-numeric: tabular-nums; flex: none; }
.forja-ur-src .rem.zero { color: var(--sub); }
.forja-ur-ev { padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; line-height: 1.35; }
.forja-ur-ev small { color: var(--sub); display: block; font-size: 12px; }
.forja-ur-cod { font-family: monospace; font-size: 13px; word-break: break-all; color: var(--fg); }
`);
      const st = el._st = { pref: null, cats: [], salvate: [], gen: 0 };
      const root = h('div', { class: 'forja-ur' });
      el.append(root);

      // ---------- secțiuni ----------
      const secSalvate = h('div', {});
      const secCat = h('div', {});
      const secPrag = h('div', {});
      const secSurse = h('div', {});
      const secEv = h('div', {});
      root.append(secSalvate, secCat, secPrag, secSurse, secEv);
      st.sec = { secSalvate, secCat, secPrag, secSurse, secEv };

      const salveazaPref = async corp => {
        try { const j = await F.api('/forja/pref', { json: corp }); if (j && j.pref) st.pref = j.pref; return true; }
        catch (e) { toast(e.message); return false; }
      };
      const salveazaCategorii = async () => {
        try { await F.api('/forja/categorii', { json: { categorii: st.cats.map(c => ({ id: c.id, nume: c.nume, ascunsa: !!c.ascunsa })) } }); return true; }
        catch (e) { toast(e.message); return false; }
      };

      // ---------- (1) lista salvată ----------
      const descarca = async format => {
        try {
          const r = await fetch('/api/forja/export?format=' + format, { headers: { 'x-mozaic': '1' } });
          if (!r.ok) throw new Error('Eroare ' + r.status);
          const blob = await r.blob();
          const a = h('a', { href: URL.createObjectURL(blob), download: 'forja-salvate.' + (format === 'json' ? 'json' : 'md') });
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          toast('fișier descărcat');
        } catch (e) { toast(e.message); }
      };
      const deseneazaSalvate = () => {
        secSalvate.replaceChildren(
          h('h3', {}, 'Lista ta salvată'),
          h('div', { class: 'forja-note' }, 'Proiectele pe care le-ai marcat cu „Salvez”, cele mai bune note primele.'),
          h('div', { class: 'forja-cips', style: { margin: '8px 0' } },
            h('button', { class: 'forja-btn', disabled: !st.salvate.length, onclick: () => descarca('md') }, 'Exportă (.md)'),
            h('button', { class: 'forja-btn', disabled: !st.salvate.length, onclick: () => descarca('json') }, 'Exportă (.json)')),
          st.salvate.length ? h('div', {}, st.salvate.map(p => F.card(Object.assign({}, p, { reactie: 'salvez' }))))
            : h('div', { class: 'forja-note' }, 'Încă nu ai salvat nimic. Deschide un proiect și atinge „Salvez”.'));
      };

      // ---------- (2) categorii ----------
      const redenumeste = c => {
        const f = F.foaie('Redenumește categoria');
        const inp = h('input', { class: 'forja-ur-in', value: c.nume, maxlength: '60', 'aria-label': 'Numele categoriei' });
        const ok = async () => {
          const nume = inp.value.trim();
          if (!nume) { toast('Numele nu poate fi gol.'); return; }
          const vechi = c.nume; c.nume = nume;
          f.close();
          if (!(await salveazaCategorii())) c.nume = vechi;
          deseneazaCat();
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
        f.body.append(inp, h('button', { class: 'forja-btn acc', onclick: ok }, 'Salvează'));
        setTimeout(() => inp.focus(), 250);
      };
      const deseneazaCat = () => {
        const urm = new Set((st.pref?.urmarite?.categorii) || []);
        const rand = c => {
          let timer = 0, lung = false;
          const nume = h('button', { class: 'forja-ur-nume', 'aria-label': 'Redenumește ' + c.nume + ' (atingere lungă)' },
            h('span', {}, c.nume), h('small', {}, (c.n || 0) + ' proiecte' + (c.ascunsa ? ' · ascunsă' : '')));
          const start = () => { lung = false; clearTimeout(timer); timer = setTimeout(() => { lung = true; vibrate?.(15); redenumeste(c); }, 500); };
          const stop = () => clearTimeout(timer);
          nume.addEventListener('touchstart', start, { passive: true });
          for (const ev of ['touchend', 'touchmove', 'touchcancel', 'pointerleave']) nume.addEventListener(ev, stop, { passive: true });
          nume.addEventListener('click', () => { if (lung) { lung = false; return; } });
          const urmBtn = h('button', { class: 'forja-ur-ic' + (urm.has(c.id) ? ' on' : ''), 'aria-label': (urm.has(c.id) ? 'Nu mai urmări ' : 'Urmărește ') + c.nume, 'aria-pressed': String(urm.has(c.id)),
            onclick: async () => {
              const ac = new Set((st.pref?.urmarite?.categorii) || []);
              ac.has(c.id) ? ac.delete(c.id) : ac.add(c.id);
              if (await salveazaPref({ urmarite: { categorii: [...ac] } })) { vibrate?.(10); deseneazaCat(); }
            } }, urm.has(c.id) ? '★' : '☆');
          const ascBtn = h('button', { class: 'forja-ur-ic' + (c.ascunsa ? ' on' : ''), 'aria-label': (c.ascunsa ? 'Arată ' : 'Ascunde ') + c.nume, 'aria-pressed': String(!!c.ascunsa),
            onclick: async () => { c.ascunsa = !c.ascunsa; if (!(await salveazaCategorii())) c.ascunsa = !c.ascunsa; deseneazaCat(); } }, c.ascunsa ? '⊘' : '◉');
          const pen = h('button', { class: 'forja-ur-ic', 'aria-label': 'Redenumește ' + c.nume, onclick: () => redenumeste(c) }, '✎');
          return h('div', { class: 'forja-ur-rand' + (c.ascunsa ? ' asc' : '') }, nume, urmBtn, ascBtn, pen);
        };
        const nou = h('input', { class: 'forja-ur-in', placeholder: 'categorie nouă', maxlength: '60', 'aria-label': 'Categorie nouă' });
        const adauga = async () => {
          const nume = nou.value.trim(); if (!nume) return;
          let id = slug(nume) || 'cat', k = 2; const ids = new Set(st.cats.map(c => c.id));
          while (ids.has(id)) id = slug(nume).slice(0, 26) + '-' + k++;
          st.cats.push({ id, nume, ascunsa: false, n: 0 });
          if (await salveazaCategorii()) { nou.value = ''; if (!(st.pref?.urmarite?.categorii || []).includes(id)) await salveazaPref({ urmarite: { categorii: [...(st.pref?.urmarite?.categorii || []), id] } }); toast('categorie adăugată'); }
          else st.cats.pop();
          deseneazaCat();
        };
        nou.addEventListener('keydown', e => { if (e.key === 'Enter') adauga(); });
        secCat.replaceChildren(
          h('h3', {}, 'Categorii urmărite'),
          h('div', { class: 'forja-note' }, '★ urmărești (primești notificare pentru proiecte noi cu nota peste prag) · ◉ ascunzi din liste · ✎ redenumești (sau ține apăsat pe nume).'),
          h('div', {}, st.cats.map(rand)),
          h('div', { class: 'forja-ur-nou', style: { marginTop: '10px' } }, nou, h('button', { class: 'forja-btn acc', onclick: adauga }, 'Adaugă')));
      };

      // ---------- (3) prag și ponderi ----------
      const deseneazaPrag = () => {
        const pref = st.pref || {};
        const prag = Math.max(50, Math.min(95, Math.round(pref.praguri?.notificare ?? 75)));
        const pv = h('b', {}, String(prag));
        const slPrag = h('input', { type: 'range', min: '50', max: '95', step: '1', value: String(prag), 'aria-label': 'Pragul notificărilor' });
        slPrag.addEventListener('input', () => { pv.textContent = slPrag.value; });
        slPrag.addEventListener('change', async () => { if (await salveazaPref({ praguri: { notificare: +slPrag.value } })) toast('prag salvat: ' + slPrag.value); });

        const pond = Object.assign({}, IMPLICIT, pref.ponderi || {});
        let cur = COMP.every(([i]) => typeof pond[i] === 'number') ? normalizeaza(pond, COMP[0][0], pond[COMP[0][0]]) : Object.assign({}, IMPLICIT);
        const sl = {}, val = {};
        const arata = () => { for (const [i] of COMP) { sl[i].value = String(cur[i]); val[i].textContent = cur[i] + '%'; } };
        const randuri = COMP.map(([i, nume]) => {
          val[i] = h('b', {});
          sl[i] = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Ponderea „' + nume + '”' });
          sl[i].addEventListener('input', () => { cur = normalizeaza(cur, i, +sl[i].value); arata(); });
          sl[i].addEventListener('change', async () => { if (await salveazaPref({ ponderi: cur })) toast('ponderile s-au salvat; notele se recalculează'); });
          return h('div', { class: 'forja-ur-sl' }, h('div', { class: 'forja-ur-cap' }, h('span', {}, nume), val[i]), sl[i]);
        });
        arata();
        const reset = h('button', { class: 'forja-btn', onclick: async () => { cur = Object.assign({}, IMPLICIT); arata(); if (await salveazaPref({ ponderi: cur })) toast('ponderi implicite'); } }, 'Ponderi implicite');
        secPrag.replaceChildren(
          h('h3', {}, 'Notificări'),
          h('div', { class: 'forja-ur-sl' }, h('div', { class: 'forja-ur-cap' }, h('span', {}, 'Prag de notificare (nota minimă)'), pv), slPrag),
          h('div', { class: 'forja-note' }, 'Cel mult 3 notificări pe colectare, doar pentru proiecte noi din categoriile urmărite.'),
          h('h3', {}, 'Ponderile notei'),
          h('div', { class: 'forja-note' }, 'Cât contează fiecare componentă în nota Forja. Când muți un slider, celelalte se ajustează ca suma să rămână 100.'),
          ...randuri, h('div', {}, reset));
      };

      // ---------- (4) surse ----------
      const deseneazaSurse = () => {
        const S = F.stare?.surse || {};
        const chei = Object.keys(S);
        const gh = S['github-core'] || S['github-search'] || S.github;
        const ora = t => new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
        const rand = k => {
          const s = S[k] || {};
          return h('div', { class: 'forja-ur-src' },
            h('div', { class: 'forja-ur-cap' }, h('b', {}, SURSE[k] || k), h('span', { class: 'rem' + (s.ramase === 0 ? ' zero' : '') }, s.ramase != null ? s.ramase + ' rămase' : '–')),
            h('div', { class: 'forja-note' }, 'folosite în ultima oră: ' + (s.folosite1h ?? 0) + (s.token != null ? ' · token GitHub: ' + (s.token ? 'da' : 'nu') : '') + (s.pauzaPanaLa ? ' · în pauză până la ' + ora(s.pauzaPanaLa) : '')),
            s.ultimaEroare ? h('div', { class: 'forja-note', style: { color: 'var(--accent)' } }, 'ultima eroare: ' + (typeof s.ultimaEroare === 'string' ? s.ultimaEroare : JSON.stringify(s.ultimaEroare))) : null);
        };
        secSurse.replaceChildren(
          h('h3', {}, 'Surse'),
          F.stare?.ultimaColectare ? h('div', { class: 'forja-note' }, 'Ultima colectare: ' + F.acum(F.stare.ultimaColectare)) : null,
          h('div', {}, chei.length ? chei.map(rand) : [h('div', { class: 'forja-note' }, F.stare ? 'Nicio sursă raportată încă.' : 'Se încarcă starea surselor…')]),
          h('div', { class: 'forja-note' }, 'Reddit nu e folosit: cere autentificare OAuth și blochează cererile simple. În loc de el, Forja citește Show HN și lobste.rs.'),
          h('div', { class: 'forja-note' }, 'GitHub: fără token, limita e de 60 de cereri pe oră pentru detalii. Ca s-o ridici la 5000 pe oră, pune tokenul (doar citire, fără permisiuni) în fișierul de pe server:'),
          h('div', { class: 'forja-ur-cod' }, '/state/forja/github.token'),
          h('div', { class: 'forja-note' }, 'Forja îl citește singură; nu îl introduci și nu apare nicăieri în pagină.' + (gh && gh.token != null ? ' Acum: ' + (gh.token ? 'tokenul e găsit.' : 'tokenul nu e pus.') : '')),
          h('button', { class: 'forja-btn', style: { justifySelf: 'start' }, onclick: async () => { await F.reimprospata(); deseneazaSurse(); } }, 'Reîmprospătează'));
      };

      // ---------- (5) evenimente: nu există o rută publică (vezi raportul) ----------
      const deseneazaEv = () => {
        const ev = F.stare?.evenimente;
        if (!Array.isArray(ev) || !ev.length) { secEv.replaceChildren(); return; }
        secEv.replaceChildren(h('h3', {}, 'Evenimente recente'),
          h('div', {}, ev.slice(-20).reverse().map(e => h('div', { class: 'forja-ur-ev' }, e.text || e.tip, h('small', {}, (e.tip || '') + ' · ' + F.acum(e.t))))));
      };

      st.deseneaza = () => { deseneazaSalvate(); deseneazaCat(); deseneazaPrag(); deseneazaSurse(); deseneazaEv(); };
      st.deseneaza();
    },

    async show(el, F) {
      const st = el._st; if (!st) return;
      const gen = ++st.gen;
      const [pref, cats, salv, stare] = await Promise.allSettled([
        F.api('/forja/pref'),
        F.api('/forja/categorii'),
        F.api('/forja/export?format=json'),
        F.reimprospata()
      ]);
      if (gen !== st.gen) return;
      if (pref.status === 'fulfilled' && pref.value.pref) st.pref = pref.value.pref;
      if (cats.status === 'fulfilled') st.cats = (cats.value.categorii || []).map(c => Object.assign({}, c));
      if (salv.status === 'fulfilled' && Array.isArray(salv.value)) st.salvate = salv.value;
      else if (salv.status === 'fulfilled' && Array.isArray(salv.value?.lista)) st.salvate = salv.value.lista;
      const rau = [pref, cats, salv, stare].find(r => r.status === 'rejected');
      st.deseneaza();
      if (rau) toast(rau.reason?.message || 'Nu am putut încărca tot.');
    }
  };
})();
