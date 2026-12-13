'use strict';
// Găsește: căutare în documente și poze (index cu AI pe server, /api/cautare*) + poze pe momente, duplicate și neclare.
(() => {
  const COLOR = '#00aba9';
  P.gaseste = P.gaseste || P.search;
  document.head.append(h('style', {}, `
.gs-b{flex:1;overflow-y:auto;padding:4px 12px 8px;min-height:0}
.gs-q{display:flex;gap:6px;margin-bottom:6px}.gs-q .field{flex:1;margin:0}
.gs-seg{display:flex;gap:4px;margin-bottom:6px}.gs-seg button,.gs-chip{background:#ffffff1a;border:0;color:inherit;font:inherit;padding:5px 10px;font-size:14px}
.gs-seg button.on{background:${COLOR}}
.gs-chip{margin:0 5px 5px 0;display:inline-block}
.gs-r{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #ffffff14;align-items:flex-start;width:100%;text-align:left;background:none;border-top:0;border-left:0;border-right:0;color:inherit;font:inherit}
.gs-r .im{width:52px;height:52px;flex:none;background:#ffffff14;display:flex;align-items:center;justify-content:center;overflow:hidden}
.gs-r .im img{width:100%;height:100%;object-fit:cover}.gs-r .im svg{width:26px;height:26px;opacity:.7}
.gs-r .tx{min-width:0;flex:1}.gs-r .n{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gs-r .f{font-size:13px;opacity:.75;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.gs-r mark{background:${COLOR}66;color:inherit}
.gs-r .m{font-size:12px;opacity:.55}.gs-t{display:inline-block;background:#ffffff1a;padding:0 5px;margin-left:4px;font-size:11px}
.gs-i{font-size:12px;opacity:.7;margin:2px 0 4px}
.gs-g{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;margin-bottom:8px}
.gs-g .c{position:relative;aspect-ratio:1;background:#ffffff14;overflow:hidden;border:0;padding:0}
.gs-g img{width:100%;height:100%;object-fit:cover;display:block}
.gs-g .c.sel::after{content:'✓';position:absolute;inset:0;background:${COLOR}99;display:flex;align-items:center;justify-content:center;font-size:28px}
.gs-h{font-size:14px;margin:6px 0 3px;opacity:.85}
.gs-d{display:flex;gap:2px;margin-bottom:8px}.gs-d .c{flex:0 0 calc(25% - 2px);min-width:0;position:relative}
.gs-d .c img{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:#ffffff14}
.gs-d .c button{width:100%;font-size:12px;padding:3px 0;background:#ffffff1a;border:0;color:inherit}.gs-d .c button.x{background:#e51400}
.gs-d .c span{display:block;text-align:center;font-size:12px;padding:3px 0;color:${COLOR}}
.gs-st{flex:none;display:flex;align-items:center;gap:6px;padding:5px 10px;font-size:12px;border-top:1px solid #ffffff1f;background:#00000055}
.gs-st .t{flex:1;opacity:.8}.gs-st button{font-size:12px;padding:4px 8px;background:#ffffff1a;border:0;color:inherit}
.gs-e{opacity:.7;padding:20px 4px;text-align:center}
`));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const abs = c => (String(c).startsWith('/') ? c : '/' + c);
  const thumb = c => '/api/baza/thumb?path=' + encodeURIComponent(abs(c));
  const base = c => String(c).split('/').pop();
  const dataRo = d => { if (!d) return ''; const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' }); };
  function evid(text, cuv) {
    let s = esc(text);
    const w = [...new Set(cuv.filter(x => x && x.length > 1))].map(x => rx(esc(x)));
    if (!w.length) return s;
    return s.replace(new RegExp('(' + w.join('|') + ')', 'gi'), '<mark>$1</mark>');
  }
  const SUGESTII = ['facturi', 'contract', 'poze cu mâncare', 'capturi de ecran'];
  const getRecente = () => { try { return JSON.parse(localStorage.getItem('gaseste-recente') || '[]'); } catch { return []; } };
  const addRecent = q => { const l = [q, ...getRecente().filter(x => x !== q)].slice(0, 8); try { localStorage.setItem('gaseste-recente', JSON.stringify(l)); } catch { /* plin */ } };
  async function get(url) {
    const r = await fetch(url, { headers: { 'x-mozaic': '1' } });
    if (r.status === 404 || r.status === 502 || r.status === 503) throw new Error('nepornit');
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Eroare ' + r.status);
    return j;
  }
  const vazut = (e) => e.message === 'nepornit' ? 'Indexul nu e pornit încă.' : e.message;

  register({
    id: 'gaseste', name: 'Găsește', icon: 'gaseste', color: COLOR,
    build(el, st) {
      st.tip = 'toate'; st.cerere = 0; st.grup = 'momente'; st.sel = new Set(); st.stareT = 0;
      // ----- caută -----
      const inp = h('input', { class: 'field', type: 'search', placeholder: 'caută în documente și poze', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search',
        onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); caută(inp.value); } }, oninput: () => { if (!inp.value.trim()) gol(); } });
      const seg = h('div', { class: 'gs-seg' });
      const tipuri = [['toate', 'toate'], ['doc', 'documente'], ['poza', 'poze']];
      const btnT = tipuri.map(([k, n]) => h('button', { class: k === 'toate' ? 'on' : '', onclick: () => { st.tip = k; btnT.forEach((b, i) => b.classList.toggle('on', tipuri[i][0] === k)); if (inp.value.trim()) caută(inp.value); } }, n));
      seg.append(...btnT);
      const rez = h('div');
      function gol() {
        st.cerere++; rez.innerHTML = '';
        const rc = getRecente();
        if (rc.length) { rez.append(h('div', { class: 'gs-h' }, 'căutări recente'), h('div', {}, ...rc.map(q => h('button', { class: 'gs-chip', onclick: () => { inp.value = q; caută(q); } }, q)))); }
        rez.append(h('div', { class: 'gs-h' }, 'încearcă'), h('div', {}, ...SUGESTII.map(q => h('button', { class: 'gs-chip', onclick: () => { inp.value = q; caută(q); } }, q))));
      }
      function rand(r, cuv) {
        const poza = r.tip === 'poza';
        const im = h('div', { class: 'im' });
        if (poza) im.append(h('img', { src: thumb(r.cale), loading: 'lazy', alt: '', onerror: e => { e.target.remove(); im.innerHTML = ic('image', ''); } })); else im.innerHTML = ic(/\.(xlsx?|csv)$/i.test(r.cale) ? 'file' : 'note', '');
        const fr = r.fragment || r.rezumat || r.descriere || '';
        const meta = [dataRo(r.data), r.size ? (r.size > 1e6 ? (r.size / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(r.size / 1024)) + ' KB') : ''].filter(Boolean).join(' · ');
        const tx = h('div', { class: 'tx' }, h('div', { class: 'n' }, r.nume || base(r.cale)));
        if (fr) tx.append(h('div', { class: 'f', html: evid(fr, cuv) }));
        const m = h('div', { class: 'm' }, meta);
        for (const t of (r.etichete || []).slice(0, 5)) m.append(h('span', { class: 'gs-t' }, t));
        tx.append(m);
        return h('button', { class: 'gs-r', onclick: () => openFile(abs(r.cale), { name: r.nume || base(r.cale), size: r.size }) }, im, tx);
      }
      function afișează(j, q, inteligent) {
        rez.innerHTML = '';
        const cuv = [...q.split(/\s+/), ...(j.extinse || [])];
        if (inteligent && j.extinse?.length) rez.append(h('div', { class: 'gs-i' }, 'căutare inteligentă: ' + j.extinse.join(', ')));
        const l = j.rezultate || [];
        if (!l.length) { rez.append(h('div', { class: 'gs-e' }, 'Nimic găsit pentru „' + q + '”.')); return; }
        const fr = document.createDocumentFragment();
        l.forEach(r => fr.append(rand(r, cuv)));
        rez.append(fr);
      }
      async function caută(q) {
        q = (q || '').trim(); if (!q) return gol();
        addRecent(q);
        const id = ++st.cerere, u = '/api/cautare?q=' + encodeURIComponent(q) + '&tip=' + st.tip + '&n=30&smart=';
        rez.innerHTML = ''; rez.append(h('div', { class: 'gs-e' }, 'caut…'));
        const sm = get(u + '1').then(j => { if (id === st.cerere) { st.smartId = id; afișează(j, q, true); } }).catch(() => {});
        try { const j = await get(u + '0'); if (id === st.cerere && st.smartId !== id) afișează(j, q, false); }
        catch (e) { if (id === st.cerere) { rez.innerHTML = ''; rez.append(h('div', { class: 'gs-e' }, vazut(e))); } }
      }
      const pagCauta = h('div', { class: 'gs-b' }, h('div', { class: 'gs-q' }, inp, h('button', { class: 'btn acc', onclick: () => caută(inp.value) }, 'caută')), seg, rez);
      gol();

      // ----- poze -----
      const cont = h('div');
      const segP = h('div', { class: 'gs-seg' });
      const grupuri = [['momente', 'momente'], ['duplicate', 'duplicate'], ['neclare', 'neclare']];
      const btnG = grupuri.map(([k, n]) => h('button', { class: k === 'momente' ? 'on' : '', onclick: () => { st.grup = k; btnG.forEach((b, i) => b.classList.toggle('on', grupuri[i][0] === k)); încarcăPoze(); } }, n));
      segP.append(...btnG);
      const barSel = h('div', { style: { display: 'none', marginBottom: '6px' } });
      async function șterge(căi, mesaj) {
        if (!await confirmBox('Ștergi ' + (căi.length > 1 ? căi.length + ' poze' : 'poza') + '?', mesaj || 'Se mută la coș.', 'șterge')) return false;
        let ok = 0;
        for (const c of căi) { try { await api('/delete', { json: { path: abs(c) } }); ok++; } catch (e) { toast(e.message); } }
        if (ok) toast(ok + ' mutate la coș');
        return ok > 0;
      }
      const celulă = (p, extra) => h('button', { class: 'c', 'aria-label': p.nume || base(p.cale), onclick: extra || (() => openFile(abs(p.cale), { name: p.nume || base(p.cale) })) }, h('img', { src: thumb(p.cale), loading: 'lazy', alt: '' }));
      async function încarcăPoze() {
        const id = ++st.cerereP; st.sel.clear(); barSel.style.display = 'none';
        cont.innerHTML = ''; cont.append(h('div', { class: 'gs-e' }, 'se încarcă…'));
        let j;
        try { j = await get('/api/cautare/poze?grup=' + st.grup); } catch (e) { if (id === st.cerereP) { cont.innerHTML = ''; cont.append(h('div', { class: 'gs-e' }, vazut(e))); } return; }
        if (id !== st.cerereP) return;
        cont.innerHTML = '';
        if (st.grup === 'neclare') {
          const l = j.poze || [];
          if (!l.length) return void cont.append(h('div', { class: 'gs-e' }, 'Nicio poză neclară.'));
          const g = h('div', { class: 'gs-g' });
          const sync = () => { barSel.style.display = st.sel.size ? '' : 'none'; bs.textContent = 'șterge selectate (' + st.sel.size + ')'; };
          for (const p of l) { const c = celulă(p, () => { const s = st.sel.has(p.cale); s ? st.sel.delete(p.cale) : st.sel.add(p.cale); c.classList.toggle('sel', !s); sync(); }); g.append(c); }
          const bs = h('button', { class: 'btn acc', onclick: async () => { if (await șterge([...st.sel])) încarcăPoze(); } }, '');
          barSel.innerHTML = ''; barSel.append(bs);
          cont.append(g);
        } else if (st.grup === 'duplicate') {
          const l = j.grupuri || [];
          if (!l.length) return void cont.append(h('div', { class: 'gs-e' }, 'Nicio poză duplicată.'));
          for (const g of l) {
            const rd = h('div', { class: 'gs-d' });
            (g.poze || []).slice(0, 4).forEach((p, i) => {
              const c = h('div', { class: 'c' }, celulă(p));
              c.firstChild.style.width = '100%';
              if (i === 0) c.append(h('span', {}, 'păstrează'));
              else c.append(h('button', { class: 'x', onclick: async () => { if (await șterge([p.cale], 'Duplicat al primei poze. Se mută la coș.')) { c.remove(); } } }, 'șterge'));
              rd.append(c);
            });
            cont.append(rd);
          }
        } else {
          const l = j.grupuri || [];
          if (!l.length) return void cont.append(h('div', { class: 'gs-e' }, 'Nicio poză descrisă încă. Apasă „descrie acum” jos.'));
          for (const g of l) {
            cont.append(h('div', { class: 'gs-h' }, g.titlu || ''));
            const gr = h('div', { class: 'gs-g' });
            (g.poze || []).forEach(p => gr.append(celulă(p)));
            cont.append(gr);
          }
        }
      }
      st.cerereP = 0; st.încarcăPoze = încarcăPoze;
      const pagPoze = h('div', { class: 'gs-b' }, segP, barSel, cont);

      // ----- stare -----
      const txt = h('span', { class: 't' }, '…');
      const bScan = h('button', { onclick: async () => { try { await api('/cautare/scaneaza', { method: 'POST' }); toast('scanez fișierele…'); } catch (e) { toast(vazut(e)); } stare(); } }, 'scanează');
      const bAI = h('button', { onclick: async () => { try { await api('/cautare/ai-acum', { method: 'POST' }); toast('Descrierea durează ~20 s per poză și rulează pe server; poți închide aplicația.', 5000); } catch (e) { toast(vazut(e)); } stare(); } }, 'descrie acum');
      const bStop = h('button', { style: { display: 'none' }, onclick: async () => { try { await api('/cautare/opreste', { method: 'POST' }); } catch (e) { toast(vazut(e)); } stare(); } }, 'oprește');
      const bara = h('div', { class: 'gs-st' }, txt, bScan, bAI, bStop);
      st.stare = async () => {
        clearTimeout(st.stareT);
        try {
          const s = await get('/api/cautare/stare');
          txt.textContent = `${s.documente ?? 0} documente · ${s.poze ?? 0} poze · ${s.cuAI ?? 0} descrise de AI · coadă ${s.coadaAI ?? 0}` + (s.lucreazaAcum ? ' · ' + (s.lucreazaAcum === 'ai' ? 'descriu…' : 'scanez…') : '') + (s.eroare ? ' · ' + s.eroare : '');
          bStop.style.display = s.lucreazaAcum ? '' : 'none';
          if (s.lucreazaAcum && st.vizibil) st.stareT = setTimeout(stare, 10000);
        } catch (e) { txt.textContent = vazut(e); }
      };
      const stare = st.stare;
      const pv = pivot('GĂSEȘTE', [{ title: 'caută', el: pagCauta }, { title: 'poze', el: pagPoze, onShow: () => { if (!st.pozeÎncărcate) { st.pozeÎncărcate = true; încarcăPoze(); } } }]);
      el.append(pv, bara);
    },
    show(el, st) { st.vizibil = true; st.stare?.(); },
    hide(el, st) { st.vizibil = false; clearTimeout(st.stareT); },
    kill(st) { st.vizibil = false; clearTimeout(st.stareT); },
  });
})();
