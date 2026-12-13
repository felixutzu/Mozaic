'use strict';
// Forja — pagina „Laborator”: instalări izolate de proiecte (listă, analiză + raport de risc, plan editabil,
// progres, detalii cu loguri, grafice, instantanee, ștergere completă). Serverul: /api/forja/lab/*.
(() => {
  window.ForjaPagini = window.ForjaPagini || {};
  const NIVELE = { carantina: 'Carantină', izolat: 'Izolat', publicat: 'Publicat' };
  const NIVEL_DESC = {
    carantina: 'Fără acces la rețea spre gazdă sau LAN; nimic nu e accesibil din afară. Cea mai sigură variantă.',
    izolat: 'Rețea proprie, izolată de gazdă și de LAN; ieșire spre internet permisă. Nu e accesibil din afară.',
    publicat: 'Accesibil doar prin tunelul Mozaic, după autentificare.'
  };
  const STARI = {
    ruleaza: ['rulează', 'ok'], oprit: ['oprit', 'off'], pauza: ['în pauză', 'off'], picat: ['picat', 'rau'],
    analizez: ['analizez', 'lucru'], analizat: ['analizat', 'lucru'], construire: ['construiesc', 'lucru'], pornire: ['pornesc', 'lucru'], testez: ['testez', 'lucru']
  };
  const OCUPAT = ['analizez', 'construire', 'pornire', 'testez'];
  const GRAV = { mare: ['Risc mare', 'mare'], medie: ['Risc mediu', 'medie'], mica: ['Risc mic', 'mica'] };
  const MAX_LOG = 500;

  const mb = n => (n >= 1024 ? (n / 1024).toFixed(1).replace('.', ',') + ' GB' : Math.round(n) + ' MB');
  // agentul dă `ramase` ca obiect {containere, imagini, retele, volume, dosar}, fiecare listă sau număr
  const ramase = r => {
    if (r == null) return 0;
    if (typeof r !== 'object') return r;
    if (Array.isArray(r)) return r.length;
    return Object.values(r).reduce((a, v) => a + (Array.isArray(v) ? v.length : (v === true ? 1 : (+v || 0))), 0);
  };
  const octeti = b => ((+b || 0) < 1048576 ? Math.max(1, Math.round((+b || 0) / 1024)) + ' KB' : mb((+b || 0) / 1048576));
  const nr = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const lblSursa = s => (s ? (s.tip === 'compose' ? 'fișier compose' : (s.url || s.tip || '')) : '');
  const cuVersiune = ref => /@sha256:[0-9a-f]{16,}$/i.test(ref) || (/:[\w][\w.-]*$/.test(ref.split('/').pop()) && !/:latest$/i.test(ref));
  const ultimaFisa = i => (i.fise || []).slice().sort((a, b) => (b.t || 0) - (a.t || 0))[0] || null;
  const ora = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  window.ForjaPagini.laborator = {
    build(el, F) {
      F.css(`
.forja-lb{--lb-rau:#ff6b6b;--lb-med:#f08c00;--lb-ok:#40b34f;display:grid;gap:12px;align-content:start;padding:4px 0 24px}
.light .forja-lb{--lb-rau:#c92a2a;--lb-med:#a84f00;--lb-ok:#2b8a3e}
.forja-lb-ex{font-size:12.5px;line-height:1.4;color:var(--sub);margin:-6px 0 0 34px}
.forja-lb h4{margin:6px 0 0;font-size:16px;font-weight:600}
.forja-lb-top{display:flex;align-items:center;gap:8px;min-height:44px}
.forja-lb-top h3{flex:1;margin:0;font-size:20px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.forja-lb-mare{width:100%;min-height:56px;font-size:17px}
.forja-lb-card{display:grid;gap:6px;padding:12px;border:1px solid var(--line);background:var(--panel);min-height:68px;-webkit-tap-highlight-color:transparent}
.forja-lb-card:active{opacity:.7}
.forja-lb-r{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap}
.forja-lb-r b{flex:1;min-width:0;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.forja-lb-ins{font-size:12px;font-weight:700;padding:2px 8px;border:1.5px solid var(--accent);color:var(--accent);flex:none}
.forja-lb-ins.izolat{border-color:var(--sub);color:var(--fg)}
.forja-lb-ins.publicat{background:var(--accent);color:var(--bg)}
.forja-lb-st{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--sub)}
.forja-lb-st i{width:10px;height:10px;border-radius:50%;background:var(--sub);flex:none}
.forja-lb-st.ok i{background:var(--lb-ok)}.forja-lb-st.rau i{background:var(--lb-rau)}.forja-lb-st.lucru i{background:var(--lb-med)}
.forja-lb-st.lucru i{animation:forja-lb-p 1s ease-in-out infinite alternate}
@keyframes forja-lb-p{from{opacity:.35}to{opacity:1}}
.forja-lb-sub{font-size:13px;color:var(--sub);line-height:1.4;overflow-wrap:anywhere}
.forja-lb-bg{display:grid;gap:8px;padding:12px;border:1px solid var(--line)}
.forja-lb-bgr{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:8px;font-size:13px;color:var(--sub)}
.forja-lb-bgr em{font-style:normal;color:var(--fg)}
.forja-lb-bar{height:8px;background:var(--line);overflow:hidden}
.forja-lb-bar span{display:block;height:100%;width:100%;background:var(--accent);transform-origin:left;transition:transform .4s}
.forja-lb-bar.rau span{background:var(--lb-rau)}
.forja-lb-seg{display:flex;flex-wrap:wrap;gap:8px}
.forja-lb-seg .forja-cip{flex:1 1 40%;text-align:center}
.forja-lb-f{display:grid;gap:6px}
.forja-lb-f label{font-size:14px;color:var(--sub)}
.forja-lb-in{min-height:44px;width:100%;box-sizing:border-box;background:none;border:1.5px solid var(--line);color:var(--fg);padding:0 12px;font-size:16px;font-family:inherit}
textarea.forja-lb-in{padding:10px 12px;min-height:140px;font-family:monospace;font-size:13px}
.forja-lb-in.gol{border-color:var(--lb-med);background:color-mix(in srgb,var(--lb-med) 14%,transparent)}
.forja-lb-rg{width:100%;min-height:44px;accent-color:var(--accent)}
.forja-lb-pre{margin:0;padding:10px;background:var(--panel);border:1px solid var(--line);font:12px/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow-y:auto;overscroll-behavior:contain}
.forja-lb-risc{display:grid;gap:4px;padding:10px 12px;border:1px solid var(--line);border-left-width:5px;font-size:14px;line-height:1.4}
.forja-lb-risc.mare{border-left-color:var(--lb-rau)}.forja-lb-risc.medie{border-left-color:var(--lb-med)}.forja-lb-risc.mica{border-left-color:var(--sub)}
.forja-lb-risc b{font-size:15px}.forja-lb-risc small{color:var(--sub);font-size:12px}
.forja-lb-g{font-size:12px;font-weight:700;text-transform:uppercase}
.forja-lb-g.mare{color:var(--lb-rau)}.forja-lb-g.medie{color:var(--lb-med)}.forja-lb-g.mica{color:var(--sub)}
.forja-lb-svc{display:grid;gap:12px;padding:12px;border:1px solid var(--line);background:var(--panel)}
.forja-lb-bif{display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px}
.forja-lb-bif input{width:24px;height:24px;accent-color:var(--accent);flex:none}
.forja-lb-av{padding:10px 12px;border:1.5px solid var(--lb-med);font-size:13px;line-height:1.4}
.forja-lb-nok{padding:10px 12px;border:1.5px solid var(--lb-rau);font-size:14px;line-height:1.4}
.forja-lb-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.forja-lb-acts .forja-btn{min-height:52px}
.forja-lb-pas{display:flex;gap:8px;align-items:baseline;font-size:14px;min-height:30px}
.forja-lb-pas i{font-style:normal;font-weight:700;width:18px;flex:none}
.forja-lb-pas.ok i{color:var(--lb-ok)}.forja-lb-pas.nok i{color:var(--lb-rau)}
.forja-lb-img{max-width:100%;border:1px solid var(--line);display:block}
.forja-lb-gr{padding:8px 12px;border:1px solid var(--line)}
.forja-lb-gr div{font-size:13px;color:var(--sub);display:flex;justify-content:space-between}
.forja-lb-inst{display:flex;align-items:center;gap:8px;min-height:44px;font-size:14px;border-bottom:1px solid var(--line)}
.forja-lb-inst span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.forja-lb-pericol{border-color:var(--lb-rau);color:var(--lb-rau)}
`);
      const st = { view: null, tasks: [], tick: 0, sters: false, buget: null };
      el._st = st;
      const api = (p, o) => F.api('/forja/lab/' + p, o);
      const post = (p, json) => F.api('/forja/lab/' + p, { json });
      const root = h('div', { class: 'forja-lb' });
      el.append(root);
      const pop = n => { try { window.anim && window.anim.pop && window.anim.pop(n); } catch { /* fără animație */ } };

      // ---------- sondaje: un singur ceas, rulează doar când pagina e vizibilă ----------
      const vizibila = () => {
        if (!el.isConnected || document.hidden || st.oprit) return false;
        const r = el.getBoundingClientRect(), mij = innerWidth / 2;
        return r.width > 0 && r.left < mij && r.right > mij;
      };
      const sondaj = (ms, fn, imediat) => {
        const t = { ms, fn, ultima: imediat ? 0 : Date.now(), curs: false };
        st.tasks.push(t); return t;
      };
      const ceas = () => {
        if (!el.isConnected) { clearInterval(st.tick); st.tick = 0; return; }
        if (!vizibila()) return;
        const acum = Date.now();
        for (const t of st.tasks.slice()) {
          if (t.curs || acum - t.ultima < t.ms) continue;
          t.curs = true; t.ultima = acum;
          Promise.resolve().then(t.fn).catch(() => { /* reîncearcă la următorul ciclu */ }).finally(() => { t.curs = false; });
        }
      };
      st.start = () => { st.oprit = false; if (!st.tick) st.tick = setInterval(ceas, 1000); ceas(); };
      st.stop = () => { st.oprit = true; clearInterval(st.tick); st.tick = 0; };

      // ---------- navigare ----------
      const nav = (view, id, extra) => {
        st.tasks = []; st.view = { view, id };
        root.replaceChildren();
        ({ lista, instaleaza, analiza: ecAnaliza, plan: ecPlan, progres: ecProgres, detalii: ecDetalii })[view](id, extra);
        el.scrollTop = 0; const sc = el.closest('.pv-pages > *') || el; sc.scrollTop = 0;
        pop(root);
        ceas();
      };
      st.nav = nav;
      const sus = (titlu, inapoi) => h('div', { class: 'forja-lb-top' },
        inapoi ? h('button', { class: 'forja-btn', 'aria-label': 'înapoi', onclick: inapoi }, '←') : null, h('h3', {}, titlu));
      const eroareBloc = txt => h('div', { class: 'forja-lb-nok' }, txt);

      const punct = stare => {
        const s = STARI[stare] || [stare || '?', 'off'];
        return h('span', { class: 'forja-lb-st ' + s[1] }, h('i'), s[0]);
      };

      // ================= 1. Lista =================
      function lista() {
        const bug = h('div', { class: 'forja-lb-bg' });
        const lst = h('div', { class: 'forja-lb' });
        const gol = h('div');
        root.append(sus('Laborator'), bug,
          h('button', { class: 'forja-btn acc forja-lb-mare', onclick: () => nav('instaleaza') }, 'Instalează un proiect'), lst, gol);
        let sig = '', ramPe = {};
        const bara = (nume, folosit, total, txt) => {
          const p = total > 0 && folosit != null ? Math.min(1, folosit / total) : 0;
          const b = h('div', { class: 'forja-lb-bar' + (p > 0.9 ? ' rau' : '') }, h('span'));
          b.firstChild.style.transform = 'scaleX(' + p.toFixed(3) + ')';
          return h('div', { class: 'forja-lb-bgr' }, nume, b, h('em', {}, txt));
        };
        const deseneaza = j => {
          const b = j.buget || {}; st.buget = b;
          const ins = j.instalari || [];
          let ram = 0, cpu = 0, ramOk = true;
          for (const i of ins) {
            const r = ramPe[i.id];
            if (r) { ram += r.ram; cpu += r.cpu; } else if (i.stare === 'ruleaza') ramOk = false;
          }
          const disc = j.discMB != null ? j.discMB / 1024 : (j.disc && j.disc.folositGB != null ? j.disc.folositGB : null);
          bug.replaceChildren(
            bara('RAM', ramOk ? ram : null, b.ramMB, ramOk ? mb(ram) + ' / ' + mb(b.ramMB || 0) : 'buget ' + mb(b.ramMB || 0)),
            bara('CPU', cpu / 100, b.cpu, nr(cpu / 100) + ' / ' + nr(b.cpu || 0) + ' nuclee'),
            bara('Disc', disc, b.discGB, disc != null ? nr(disc) + ' / ' + (b.discGB || 0) + ' GB' : 'buget ' + (b.discGB || 0) + ' GB'));
          if (j.agentOk === false) bug.append(eroareBloc('Agentul de pe gazdă nu răspunde: ' + (j.eroareAgent || 'necunoscut') + '.'));
          const s2 = JSON.stringify([ins.map(i => [i.id, i.stare, i.nivel, ramPe[i.id] && Math.round(ramPe[i.id].ram), i.ultimaFisa && i.ultimaFisa.trecut]), j.agentOk]);
          if (s2 === sig) return; sig = s2;
          lst.replaceChildren(...ins.map(card));
          gol.replaceChildren(ins.length ? '' : emptyState({ icon: 'forja', title: 'nicio instalare', text: 'Instalează un proiect din Vitrina sau de aici: îl rulăm izolat, cu limite și cu raport de risc înainte de pornire.', color: '#e8590c' }));
          window.anim && window.anim.stagger && lst.children.length && !st.animat && (st.animat = 1, window.anim.stagger(lst, '.forja-lb-card'));
        };
        const card = i => {
          const f = i.ultimaFisa, r = ramPe[i.id];
          return h('div', { class: 'forja-lb-card', onclick: () => nav(['analizat', 'analizez'].includes(i.stare) ? (i.stare === 'analizez' ? 'analiza' : 'plan') : OCUPAT.includes(i.stare) ? 'progres' : 'detalii', i.id) },
            h('div', { class: 'forja-lb-r' }, h('b', {}, i.id), h('span', { class: 'forja-lb-ins ' + i.nivel }, NIVELE[i.nivel] || i.nivel)),
            h('div', { class: 'forja-lb-r' }, punct(i.stare),
              r ? h('span', { class: 'forja-lb-sub' }, 'RAM ' + mb(r.ram)) : null,
              f ? h('span', { class: 'forja-lb-sub' }, 'fișă: ' + (f.trecut ? 'trecut' : 'picat')) : null),
            h('div', { class: 'forja-lb-sub' }, lblSursa(i.sursa)),
            i.eroare ? h('div', { class: 'forja-lb-sub', style: { color: 'var(--lb-rau)' } }, i.eroare) : null);
        };
        const incarca = async () => {
          const j = await api('stare');
          deseneaza(j);
          // RAM curent doar pentru cele care rulează (agentul păstrează statisticile 4 s în cache)
          for (const i of (j.instalari || []).filter(x => x.stare === 'ruleaza')) {
            try {
              const s = await api('statistici?id=' + encodeURIComponent(i.id));
              const cpuT = (s.statistici || []).reduce((a, x) => a + (parseFloat(String(x.cpu).replace(',', '.')) || 0), 0);
              ramPe[i.id] = { ram: s.ramMB || 0, cpu: cpuT };
            } catch { /* rămâne fără RAM */ }
          }
          for (const k of Object.keys(ramPe)) if (!(j.instalari || []).some(i => i.id === k && i.stare === 'ruleaza')) delete ramPe[k];
          deseneaza(j);
        };
        sondaj(5000, () => incarca().catch(e => { gol.replaceChildren(eroareBloc(e.message)); }), true);
      }

      // ================= 2. Formular de instalare =================
      function instaleaza() {
        const TIPURI = [['git', 'URL git'], ['imagine', 'Imagine Docker'], ['compose', 'Fișier compose'], ['arhiva', 'Arhivă de release']];
        let tip = 'git';
        const camp = h('input', { class: 'forja-lb-in', type: 'url', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
        const txt = h('textarea', { class: 'forja-lb-in', spellcheck: 'false', placeholder: 'services:\n  app:\n    image: nume:1.2.3' });
        const eticheta = h('label'), indiciu = h('div', { class: 'forja-lb-sub' });
        const cipuri = h('div', { class: 'forja-lb-seg' });
        const go = h('button', { class: 'forja-btn acc forja-lb-mare', onclick: () => trimite() }, 'Analizează');
        const eroare = h('div');
        const reface = () => {
          cipuri.replaceChildren(...TIPURI.map(([k, n]) => h('button', { class: 'forja-cip' + (k === tip ? ' on' : ''), onclick: () => { tip = k; reface(); } }, n)));
          const c = tip === 'compose';
          txt.style.display = c ? '' : 'none'; camp.style.display = c ? 'none' : '';
          eticheta.textContent = { git: 'Adresa depozitului git', imagine: 'Imaginea (cu versiune fixă)', compose: 'Conținutul fișierului compose', arhiva: 'Adresa arhivei (.zip, .tar.gz)' }[tip];
          camp.placeholder = { git: 'https://github.com/utilizator/proiect', imagine: 'nume/imagine:1.2.3', arhiva: 'https://…/release.tar.gz' }[tip] || '';
          indiciu.textContent = 'Nu pornește nimic încă: întâi vezi raportul de risc și planul.';
        };
        async function trimite() {
          const v = (tip === 'compose' ? txt.value : camp.value).trim();
          if (!v) { eroare.replaceChildren(eroareBloc('Completează sursa.')); return; }
          go.disabled = true; eroare.replaceChildren();
          try {
            const j = await post('analiza', { sursa: tip === 'compose' ? { tip, text: v } : { tip, url: v } });
            nav('analiza', j.id);
          } catch (e) { eroare.replaceChildren(eroareBloc(e.message)); go.disabled = false; }
        }
        root.append(sus('Instalează un proiect', () => nav('lista')), cipuri,
          h('div', { class: 'forja-lb-f' }, eticheta, camp, txt), indiciu, go, eroare);
        reface();
      }

      // ================= jurnal de job (analiză / aprobare) =================
      const jurnalPre = () => h('pre', { class: 'forja-lb-pre' }, 'Se așteaptă…');
      const scrieJurnal = (pre, lista) => {
        const jos = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
        pre.textContent = (lista || []).slice(-60).join('\n') || 'Se așteaptă…';
        if (jos) pre.scrollTop = pre.scrollHeight;
      };

      // ================= 2b. Progresul analizei =================
      function ecAnaliza(id) {
        const pre = jurnalPre(), info = h('div', { class: 'forja-lb-sub' }, 'Descarc proiectul și îl analizez. Nu rulează nimic din el.');
        const sp = window.anim && window.anim.dots ? window.anim.dots() : null;
        root.append(sus('Analizez „' + id + '”', () => nav('lista')), info, sp, pre);
        sondaj(2000, async () => {
          const i = await api('instalare?id=' + encodeURIComponent(id));
          scrieJurnal(pre, i.jurnal);
          if (i.stare === 'analizat') nav('plan', id);
          else if (i.stare === 'picat') { sp && sp.remove(); info.replaceWith(eroareBloc('Analiza a eșuat: ' + (i.eroare || 'motiv necunoscut') + '.')); st.tasks = []; }
        }, true);
      }

      // ================= 3. Raport de risc + plan =================
      function ecPlan(id) {
        const cont = h('div', { class: 'forja-lb' });
        root.append(sus('Plan pentru „' + id + '”', () => nav('lista')), cont);
        api('instalare?id=' + encodeURIComponent(id)).then(i => deseneazaPlan(cont, i)).catch(e => cont.replaceChildren(eroareBloc(e.message)));
      }
      function deseneazaPlan(cont, inst) {
        if (!inst.plan || !(inst.plan.servicii || []).length) {
          cont.replaceChildren(eroareBloc('Nu am găsit nimic de pornit în acest proiect.' + ((inst.plan && inst.plan.avertismente) || []).map(a => ' ' + a).join('')),
            h('button', { class: 'forja-btn', onclick: () => nav('lista') }, 'Înapoi'));
          return;
        }
        const plan = JSON.parse(JSON.stringify(inst.plan));
        plan.nivel = plan.nivel || 'carantina';
        const riscuri = inst.riscuri || [];
        const marii = riscuri.filter(r => r.gravitate === 'mare').length;
        const bug = st.buget || { ramMB: 2560, cpu: 2, discGB: 20 };
        api('stare').then(j => { st.buget = j.buget; verifica(); }).catch(() => { /* rămâne bugetul implicit */ });

        // riscuri
        const bloc = [h('h4', {}, 'Raport de risc')];
        if (!riscuri.length) bloc.push(h('div', { class: 'forja-lb-sub' }, 'Nu am găsit riscuri cunoscute. Asta nu înseamnă că proiectul e sigur: rulează oricum izolat.'));
        for (const g of ['mare', 'medie', 'mica']) {
          for (const r of riscuri.filter(x => x.gravitate === g)) {
            bloc.push(h('div', { class: 'forja-lb-risc ' + g },
              h('span', { class: 'forja-lb-g ' + g }, GRAV[g][0] + (r.ai || r.sursa === 'AI' ? ' · AI' : '')),
              h('b', {}, r.ce || r.cod),
              r.inLoc ? h('div', {}, 'Ce face Forja în loc: ' + r.inLoc) : null,
              r.fisier ? h('small', {}, r.fisier + (r.linie ? ':' + r.linie : '')) : null));
          }
        }
        const avert = (plan.avertismente || []).map(a => h('div', { class: 'forja-lb-av' }, a));

        // nivel
        const nivBox = h('div', { class: 'forja-lb-seg' });
        const nivTxt = h('div', { class: 'forja-lb-sub' });
        const desNivel = () => {
          nivBox.replaceChildren(...Object.entries(NIVELE).map(([k, n]) => h('button', { class: 'forja-cip' + (k === plan.nivel ? ' on' : ''), style: { minHeight: '52px' }, onclick: () => { plan.nivel = k; desNivel(); } }, n)));
          nivTxt.textContent = NIVEL_DESC[plan.nivel];
          if (verifica) verifica();
        };

        // servicii
        const totalBox = h('div', { class: 'forja-lb-sub' }), motiv = h('div'), ok = h('button', { class: 'forja-btn acc forja-lb-mare' }, 'Aprobă și pornește');
        const verifica = () => {
          const ram = plan.servicii.reduce((a, s) => a + (+s.ramMB || 0), 0), cpu = plan.servicii.reduce((a, s) => a + (+s.cpu || 0), 0);
          const b = st.buget || bug;
          const motive = [];
          if (ram > b.ramMB) motive.push('RAM-ul planului (' + mb(ram) + ') depășește bugetul (' + mb(b.ramMB) + ').');
          if (cpu > b.cpu + 1e-6) motive.push('CPU-ul planului (' + nr(cpu) + ') depășește bugetul (' + nr(b.cpu) + ' nuclee).');
          for (const s of plan.servicii) if (s.sursa === 'pull' && !cuVersiune(String(s.imagine || ''))) motive.push('„' + s.svc + '” are nevoie de o imagine cu versiune fixă (nu „latest”).');
          totalBox.textContent = 'Total plan: RAM ' + mb(ram) + ' din ' + mb(b.ramMB) + ' · CPU ' + nr(cpu) + ' din ' + nr(b.cpu) + ' nuclee';
          totalBox.style.color = motive.length ? 'var(--lb-rau)' : '';
          motiv.replaceChildren(...motive.map(m => h('div', { class: 'forja-lb-nok' }, m)));
          ok.disabled = motive.length > 0;
        };
        const svcCard = s => {
          const ramV = h('b', {}, mb(s.ramMB)), cpuV = h('b', {}, nr(s.cpu));
          const ram = h('input', { class: 'forja-lb-rg', type: 'range', min: 64, max: 2048, step: 32, value: Math.min(2048, Math.max(64, s.ramMB)) });
          ram.oninput = () => { s.ramMB = +ram.value; ramV.textContent = mb(s.ramMB); verifica(); };
          const cpu = h('input', { class: 'forja-lb-rg', type: 'range', min: 0.25, max: 2, step: 0.25, value: Math.min(2, Math.max(0.25, s.cpu)) });
          cpu.oninput = () => { s.cpu = +cpu.value; cpuV.textContent = nr(s.cpu); verifica(); };
          const port = h('input', { class: 'forja-lb-in', type: 'number', inputmode: 'numeric', min: 1, max: 65535, value: s.port || '', placeholder: 'fără port' });
          port.oninput = () => { s.port = port.value ? Math.round(+port.value) : null; };
          s.env = s.env || {};
          const chei = [...Object.keys(s.env), ...(s.deCompletat || []).filter(k => !(k in s.env))];
          const envCampuri = chei.map(k => {
            const gol = (s.deCompletat || []).includes(k) && !s.env[k];
            const i = h('input', { class: 'forja-lb-in' + (gol ? ' gol' : ''), value: s.env[k] || '', placeholder: gol ? 'de completat' : '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
            i.oninput = () => { s.env[k] = i.value; i.classList.toggle('gol', (s.deCompletat || []).includes(k) && !i.value); };
            return h('div', { class: 'forja-lb-f' }, h('label', {}, k + ((s.deCompletat || []).includes(k) ? ' · de completat' : '')), i);
          });
          const root_ = h('input', { type: 'checkbox' });
          root_.checked = !!s.ca_root;
          const avRoot = h('div', { class: 'forja-lb-av', style: { display: s.ca_root ? '' : 'none' } }, 'Atenție: root crește riscul. Rulează oricum fără capabilități și fără acces la gazdă. Pornește-l doar dacă proiectul nu pornește altfel.');
          root_.onchange = () => { s.ca_root = root_.checked; avRoot.style.display = root_.checked ? '' : 'none'; };
          const img = s.sursa === 'pull' ? (() => {
            const i = h('input', { class: 'forja-lb-in' + (cuVersiune(s.imagine || '') ? '' : ' gol'), value: s.imagine || '', autocapitalize: 'off', spellcheck: 'false' });
            i.oninput = () => { s.imagine = i.value.trim(); i.classList.toggle('gol', !cuVersiune(s.imagine)); verifica(); };
            return h('div', { class: 'forja-lb-f' }, h('label', {}, 'Imagine (cu versiune fixă)'), i);
          })() : h('div', { class: 'forja-lb-sub' }, 'Se construiește din ' + (s.dockerfile || 'Dockerfile'));
          return h('div', { class: 'forja-lb-svc' }, h('b', { style: { fontSize: '17px' } }, s.svc), img,
            h('div', { class: 'forja-lb-f' }, h('label', {}, 'RAM: ', ramV), ram),
            h('div', { class: 'forja-lb-f' }, h('label', {}, 'CPU (nuclee): ', cpuV), cpu),
            h('div', { class: 'forja-lb-f' }, h('label', {}, 'Port intern' + ((s.porturi || []).length ? ' (găsite: ' + s.porturi.join(', ') + ')' : '')), port),
            envCampuri.length ? h('div', { class: 'forja-lb-f' }, h('label', {}, 'Variabile de mediu'), ...envCampuri) : null,
            h('label', { class: 'forja-lb-bif' }, root_, 'Rulează ca root (fără capabilități)'),
            h('div', { class: 'forja-lb-ex' }, 'Unele imagini, ca Uptime Kuma, își schimbă singure drepturile pe dosarul de date și eșuează dacă nu sunt root. Fără capabilități și izolat, riscul rămâne mic.'), avRoot);
        };

        const unealtaIn = h('input', { type: 'checkbox' });
        unealtaIn.checked = !!plan.unealta;
        unealtaIn.onchange = () => { if (unealtaIn.checked) plan.unealta = true; else delete plan.unealta; };
        const unealtaBox = h('div', {}, h('label', { class: 'forja-lb-bif' }, unealtaIn, 'E o unealtă de linie de comandă (iese după rulare)'),
          h('div', { class: 'forja-lb-ex' }, 'Bifează dacă proiectul rulează o comandă și se închide (nu are server). Forja nu îl ține pornit: rulează doar testul și îl lasă oprit.'));

        ok.onclick = async () => {
          const gol = plan.servicii.flatMap(s => (s.deCompletat || []).filter(k => !s.env[k]).map(k => s.svc + '.' + k));
          let text = 'Planul se pornește în nivelul „' + NIVELE[plan.nivel] + '”.';
          if (marii) text = 'Raportul are ' + marii + (marii === 1 ? ' risc mare' : ' riscuri mari') + '. Forja le neutralizează, dar proiectul poate să nu pornească. ' + text;
          if (gol.length) text += ' Variabile necompletate: ' + gol.slice(0, 5).join(', ') + '.';
          if (marii || gol.length) { if (!(await confirmBox('Aprobi planul?', text, 'aprobă'))) return; }
          ok.disabled = true;
          try { await post('aproba', { id: inst.id, plan }); nav('progres', inst.id); }
          catch (e) { toast(e.message); verifica(); }
        };

        cont.replaceChildren(...bloc, ...avert,
          h('h4', {}, 'Nivel de izolare'), nivBox, nivTxt,
          h('h4', {}, 'Servicii'), unealtaBox, ...plan.servicii.map(svcCard),
          totalBox, motiv, ok);
        desNivel(); verifica();
      }

      // ================= progres aprobare =================
      function ecProgres(id) {
        const pre = jurnalPre(), info = h('div', { class: 'forja-lb-sub' }, 'Construiesc / descarc, pornesc și rulez fișa de test. Poate dura câteva minute.');
        const sp = window.anim && window.anim.dots ? window.anim.dots() : null;
        root.append(sus('Pornesc „' + id + '”', () => nav('lista')), info, sp, pre);
        sondaj(2000, async () => {
          const i = await api('instalare?id=' + encodeURIComponent(id));
          scrieJurnal(pre, i.jurnal);
          info.textContent = ({ construire: 'Construiesc sau descarc imaginile…', pornire: 'Pornesc serviciile…', testez: 'Rulez fișa de test…' })[i.stare] || info.textContent;
          if (!OCUPAT.includes(i.stare)) { toast(i.stare === 'picat' ? 'Pornirea a eșuat' : 'Gata'); nav('detalii', id); }
        }, true);
      }

      // ================= 4. Detalii =================
      function ecDetalii(id) {
        const D = { inst: null, loguri: [], ultimTs: null, vazute: new Set(), cpu: [], ram: [] };
        const cap = h('div'), act = h('div', { class: 'forja-lb-acts' }), corp = h('div', { class: 'forja-lb' });
        const pre = h('pre', { class: 'forja-lb-pre', style: { maxHeight: '300px' } }, '');
        const gCpu = h('div', { class: 'forja-lb-gr' }), gRam = h('div', { class: 'forja-lb-gr' });
        const fisaBox = h('div', { class: 'forja-lb-f' }), envBox = h('div', { class: 'forja-lb-f' }), instBox = h('div', { class: 'forja-lb-f' });
        const stergeAfis = h('div'), versBox = h('div', { class: 'forja-lb-f' });
        root.append(sus(id, () => nav('lista')), cap, act, fisaBox,
          h('h4', {}, 'Loguri în timp real'), pre,
          h('h4', {}, 'Resurse'), gCpu, gRam, versBox, envBox, instBox, corp, stergeAfis);

        const op = async (o, txt) => {
          try { await post('control', { id, op: o }); toast(txt); incarcaInst(); } catch (e) { toast(e.message); }
        };
        const btn = (txt, fn, cls, dez) => h('button', { class: 'forja-btn ' + (cls || ''), onclick: fn, disabled: dez ? 'disabled' : null }, txt);

        const deseneaza = i => {
          D.inst = i;
          const tunel = i.tunel || (i.port ? '/p/' + i.port + '/' : null);
          cap.replaceChildren(h('div', { class: 'forja-lb-card' },
            h('div', { class: 'forja-lb-r' }, punct(i.stare), h('span', { class: 'forja-lb-ins ' + i.nivel }, NIVELE[i.nivel] || i.nivel)),
            h('div', { class: 'forja-lb-sub' }, lblSursa(i.sursa)),
            i.eroare ? h('div', { class: 'forja-lb-sub', style: { color: 'var(--lb-rau)' } }, i.eroare) : null));
          const rul = i.stare === 'ruleaza', ocup = OCUPAT.includes(i.stare), pauza = i.stare === 'pauza';
          if (i.plan && i.plan.unealta) {
            act.replaceChildren(btn('Rulează testul din nou', async () => {
              if (!(await confirmBox('Rulezi testul din nou?', 'Planul se aprobă din nou și se rulează fișa de test a uneltei.', 'rulează'))) return;
              try { await post('aproba', { id, plan: i.plan }); nav('progres', id); } catch (e) { toast(e.message); }
            }, 'acc', ocup));
            act.firstChild.style.gridColumn = '1/-1';
          } else act.replaceChildren(
            btn('Pornește', () => op('porneste', 'Pornit'), 'acc', rul || ocup || pauza),
            btn('Oprește', () => op('opreste', 'Oprit'), '', !(rul || pauza)),
            btn('Repornește', () => op('reporneste', 'Repornit'), '', ocup),
            btn(pauza ? 'Reia' : 'Pauză', () => (pauza ? op('reluare', 'Reluat') : op('pauza', 'În pauză')), '', !(rul || pauza)));
          if (i.nivel === 'publicat' && tunel && rul) act.append(btn('Deschide', () => openApp('browser', location.origin + tunel), 'acc'));
          if (i.nivel !== 'publicat' && rul) act.append(h('div', { class: 'forja-lb-sub', style: { gridColumn: '1/-1' } }, 'Nivelul „' + NIVELE[i.nivel] + '” nu e accesibil din afară; alege „Publicat” la o nouă aprobare ca să-l deschizi.'));
          fisa(i); env(i); desenInst(i); oprireAuto(i); versiuni(i);
        };

        const fisa = i => {
          const f = ultimaFisa(i);
          const k = (f ? f.t : 0) + '|' + i.stare; if (fisaBox._k === k) return; fisaBox._k = k;
          fisaBox.replaceChildren(h('h4', {}, 'Fișa de test'));
          if (!f) { fisaBox.append(h('div', { class: 'forja-lb-sub' }, 'Încă nu s-a rulat nicio fișă.')); return; }
          fisaBox.append(h('div', { class: 'forja-lb-sub' }, ora(f.t) + ' · ' + (f.trecut ? 'trecut' : 'picat') + (f.pornireMs ? ' · pornire ' + nr(f.pornireMs / 1000) + ' s' : '') + (f.ramMB ? ' · RAM ' + mb(f.ramMB) : '')));
          for (const p of f.pasi || []) fisaBox.append(h('div', { class: 'forja-lb-pas ' + (p.ok ? 'ok' : 'nok') }, h('i', {}, p.ok ? '✓' : '✗'),
            h('span', {}, p.nume + (p.ms ? ' · ' + nr(p.ms / 1000) + ' s' : '') + (p.detalii ? ' — ' + p.detalii : ''))));
          if (f.captura) {
            if (/^(\/|https?:|data:)/.test(f.captura)) fisaBox.append(h('img', { class: 'forja-lb-img', src: f.captura, alt: 'Captură de ecran', loading: 'lazy' }));
            else fisaBox.append(h('div', { class: 'forja-lb-sub' }, 'Captură: ' + f.captura));
          }
          if ((f.loguri || []).length) fisaBox.append(h('details', {}, h('summary', { style: { minHeight: '44px', display: 'flex', alignItems: 'center' } }, 'Ultimele loguri ale fișei'),
            h('pre', { class: 'forja-lb-pre' }, f.loguri.slice(-40).join('\n'))));
        };

        // variabile de mediu: salvare = re-aprobare plan cu noul env
        const env = i => {
          const sv = (i.plan && i.plan.servicii) || [];
          const k = JSON.stringify(sv.map(s => [s.svc, s.env, s.deCompletat])); if (envBox._k === k || envBox._atins) return; envBox._k = k;
          envBox.replaceChildren(h('h4', {}, 'Variabile de mediu'));
          if (!sv.length) { envBox.append(h('div', { class: 'forja-lb-sub' }, 'Planul nu are servicii.')); return; }
          const copie = JSON.parse(JSON.stringify(sv));
          let atins = false;
          const salv = h('button', { class: 'forja-btn', disabled: 'disabled' }, 'Salvează și repornește');
          for (const s of copie) {
            s.env = s.env || {};
            const chei = [...Object.keys(s.env), ...(s.deCompletat || []).filter(k => !(k in s.env))];
            if (!chei.length) continue;
            envBox.append(h('div', { class: 'forja-lb-sub' }, s.svc));
            for (const k of chei) {
              const inp = h('input', { class: 'forja-lb-in' + ((s.deCompletat || []).includes(k) && !s.env[k] ? ' gol' : ''), value: s.env[k] || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': k });
              inp.oninput = () => { s.env[k] = inp.value; atins = true; envBox._atins = true; salv.disabled = false; };
              envBox.append(h('div', { class: 'forja-lb-f' }, h('label', {}, k), inp));
            }
          }
          if (envBox.children.length === 1) { envBox.append(h('div', { class: 'forja-lb-sub' }, 'Proiectul nu are variabile de mediu.')); return; }
          salv.onclick = async () => {
            if (!atins) return;
            if (!(await confirmBox('Salvezi variabilele?', 'Planul se aprobă din nou cu noile valori, iar proiectul se reconstruiește și repornește.', 'salvează'))) return;
            try { await post('aproba', { id, plan: Object.assign({}, i.plan, { servicii: copie }) }); nav('progres', id); } catch (e) { toast(e.message); }
          };
          envBox.append(salv);
        };

        // instantanee
        const desenInst = async () => {
          try {
            const j = await api('instantanee?id=' + encodeURIComponent(id));
            const l = (j.instantanee || []).slice().reverse();
            const sig = JSON.stringify(l);
            if (instBox._sig === sig) return; instBox._sig = sig;
            instBox.replaceChildren(...[h('h4', {}, 'Instantanee'),
              btn('Fă instantaneu', async function () {
                const b = this; b.disabled = true; b.textContent = 'Se salvează…';
                try { await post('instantaneu', { id }); toast('Instantaneu făcut'); instBox._sig = ''; desenInst(); } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Fă instantaneu'; }
              }),
              l.length ? null : h('div', { class: 'forja-lb-sub' }, 'Niciun instantaneu încă.'),
              ...l.slice(0, 20).map(x => h('div', { class: 'forja-lb-inst' }, h('span', {}, x.nume.replace(/\.tar\.gz$/, '') + ' · ' + octeti(x.marime)),
                btn('Revino la acesta', async () => {
                  if (!(await confirmBox('Revii la instantaneu?', 'Datele proiectului revin la starea „' + x.nume + '”. Ce ai schimbat după aceea se pierde.', 'revino'))) return;
                  try { toast('Se restaurează…'); await post('restaurare', { id, nume: x.nume }); toast('Restaurat'); incarcaInst(); } catch (e) { toast(e.message); }
                })))].filter(Boolean));
          } catch { /* fără listă acum */ }
        };

        // oprire automată după N ore fără folosire (POST /forja/lab/oprire-automata {id, ore})
        const oprireAuto = i => {
          if (corp._ok) return; corp._ok = 1;
          const sel = h('select', { class: 'forja-lb-in', 'aria-label': 'Oprire automată' }, ...[[0, 'niciodată'], [1, '1 oră'], [3, '3 ore'], [6, '6 ore'], [12, '12 ore'], [24, '24 de ore']].map(([v, t]) => h('option', { value: v }, t)));
          const nota = h('div', { class: 'forja-lb-sub' }, 'Se oprește singur când nu are trafic și n-ai atins instalarea mai mult de atât.');
          sel.value = String(i.oprireAutomataOre || 0);
          if (sel.value !== String(i.oprireAutomataOre || 0)) sel.append(h('option', { value: i.oprireAutomataOre }, i.oprireAutomataOre + ' ore')), sel.value = String(i.oprireAutomataOre);
          sel.onchange = async () => {
            try { await post('oprire-automata', { id, ore: +sel.value }); toast(+sel.value ? 'Oprire automată după ' + sel.value + (+sel.value === 1 ? ' oră' : ' ore') : 'Oprire automată dezactivată'); }
            catch (e) { toast(e.message); sel.value = String((D.inst && D.inst.oprireAutomataOre) || 0); }
          };
          corp.append(h('h4', {}, 'Oprire automată după N ore fără folosire'), sel, nota);
        };

        // versiuni: actualizare cu instantaneu + revenire automată, revenire manuală
        const versiuni = async i => {
          try {
            const j = await api('versiuni?id=' + encodeURIComponent(id));
            const sig = JSON.stringify([j.versiuni, j.actualizare, i.stare]);
            if (versBox._sig === sig) return; versBox._sig = sig;
            const act = j.actualizare, lucru = act && act.etapa && act.etapa !== 'gata';
            const dez = lucru || OCUPAT.includes(i.stare);
            const surs = (i.sursa && i.sursa.tip) || '';
            const inp = surs === 'git' ? null : h('input', { class: 'forja-lb-in', placeholder: 'versiunea nouă (opțional), de ex. 1.2.3', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Versiunea nouă' });
            versBox.replaceChildren(...[h('h4', {}, 'Versiuni'), inp,
              h('div', { class: 'forja-lb-acts' },
                btn('Actualizează', async () => {
                  if (!(await confirmBox('Actualizezi „' + id + '”?', 'Se face întâi un instantaneu al datelor. Dacă fișa de test pică, revine singur la versiunea de acum.', 'actualizează'))) return;
                  try { await post('actualizeaza', { id, versiuneNoua: inp && inp.value.trim() ? inp.value.trim() : undefined }); toast('Actualizarea a pornit'); versBox._sig = ''; incarcaInst(); } catch (e) { toast(e.message); }
                }, 'acc', dez),
                btn('Revino la versiunea anterioară', async () => {
                  if (!(await confirmBox('Revii la versiunea anterioară?', 'Se restaurează datele din instantaneul de dinaintea ultimei actualizări; ce ai schimbat după aceea se pierde.', 'revino'))) return;
                  try { await post('revino', { id }); toast('Revenirea a pornit'); versBox._sig = ''; incarcaInst(); } catch (e) { toast(e.message); }
                }, '', dez || (j.versiuni || []).length < 2))].filter(Boolean));
            if (act) {
              const rez = lucru ? 'în curs: ' + act.etapa : act.ok ? 'reușită' : (act.revenit ? 'picată, am revenit singur' : 'picată' + (act.eroare ? ' (' + act.eroare + ')' : ''));
              versBox.append(h('div', { class: 'forja-lb-sub' }, 'Ultima operație: ' + rez));
              if ((act.jurnal || []).length) versBox.append(h('details', { open: lucru ? 'open' : null }, h('summary', { style: { minHeight: '44px', display: 'flex', alignItems: 'center' } }, 'Jurnalul operației'),
                h('pre', { class: 'forja-lb-pre' }, act.jurnal.slice(-60).join('\n'))));
            }
            for (const v of (j.versiuni || []).slice().reverse()) versBox.append(h('div', { class: 'forja-lb-inst' }, h('span', {}, ora(v.t) + ' · ' + (v.versiune || (v.commit ? String(v.commit).slice(0, 7) : (v.imagine || Object.values(v.imagini || {})[0])) || 'versiune') + (v.fisa && v.fisa.trecut ? ' · trecută' : ''))));
            const d = j.diferente;
            if (d) {
              versBox.append(h('h4', {}, 'Ce s-a schimbat'));
              if (d.vechi || d.nou) versBox.append(h('div', { class: 'forja-lb-sub' }, String(d.vechi || '?').slice(0, 7) + ' → ' + String(d.nou || '?').slice(0, 7)));
              for (const c of (d.commituri || []).slice(0, 12)) versBox.append(h('div', { class: 'forja-lb-sub' }, '• ' + c));
              if (d.release) versBox.append(h('details', {}, h('summary', { style: { minHeight: '44px', display: 'flex', alignItems: 'center' } }, 'Versiune oficială: ' + d.release.titlu), h('pre', { class: 'forja-lb-pre' }, d.release.note || '')));
            }
          } catch { /* fără versiuni acum */ }
        };

        // ștergere completă
        stergeAfis.append(h('h4', {}, 'Ștergere'), btn('Șterge complet', async () => {
          if (!(await confirmBox('Ștergi complet „' + id + '”?', 'Se șterg containerele, imaginile, volumele, instantaneele și rețeaua proiectului. Nu se poate anula.', 'șterge'))) return;
          st.tasks = [];
          stergeAfis.replaceChildren(h('div', { class: 'forja-lb-sub' }, 'Se șterge… poate dura.'), window.anim && window.anim.dots ? window.anim.dots() : null);
          try {
            const r = await post('sterge', { id });
            root.replaceChildren(sus('Șters', () => nav('lista')), h('div', { class: 'forja-lb-card' },
              h('b', {}, 'Eliberat: ' + octeti(r.eliberat)),
              h('div', {}, 'Resurse rămase: ' + ramase(r.ramase)),
              h('div', { class: 'forja-lb-sub' }, 'Nu mai există containere, volume sau rețele ale acestui proiect.')),
              h('button', { class: 'forja-btn acc forja-lb-mare', onclick: () => nav('lista') }, 'Înapoi la listă'));
          } catch (e) { toast(e.message); nav('detalii', id); }
        }, 'forja-lb-pericol'));

        const incarcaInst = async () => { deseneaza(await api('instalare?id=' + encodeURIComponent(id))); };

        // loguri: sondaj la 2 s cu „de”, max 500 de linii
        const logTick = async () => {
          if (!D.inst) return;      // așteptăm planul, ca să știm numele serviciului
          const j = await api('loguri?id=' + encodeURIComponent(id) + '&svc=' + encodeURIComponent((D.inst && D.inst.plan && D.inst.plan.servicii && D.inst.plan.servicii[0] && D.inst.plan.servicii[0].svc) || 'app') + (D.ultimTs ? '&de=' + encodeURIComponent(D.ultimTs) : ''));
          const noi = [];
          for (const l of j.linii || []) {
            const ts = l.slice(0, l.indexOf(' '));
            if (D.ultimTs && ts < D.ultimTs) continue;
            if (ts === D.ultimTs && D.vazute.has(l)) continue;
            if (ts !== D.ultimTs) { D.ultimTs = ts; D.vazute = new Set(); }
            D.vazute.add(l); noi.push(l);
          }
          if (!noi.length && D.loguri.length) return;
          D.loguri = D.loguri.concat(noi).slice(-MAX_LOG);
          const jos = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
          pre.textContent = D.loguri.map(l => l.replace(/^\S+\s/, '')).join('\n') || 'Niciun log încă.';
          if (jos) pre.scrollTop = pre.scrollHeight;
        };

        // grafice: ultimele 60 de puncte (adunate de aici, serverul dă doar valoarea curentă)
        const grafic = (box, titlu, serie, fmt) => {
          const ult = serie.length ? serie[serie.length - 1][1] : null;
          box.replaceChildren(h('div', {}, h('span', {}, titlu), h('b', { style: { color: 'var(--fg)' } }, ult == null ? '–' : fmt(ult))), serie.length < 2 ? h('div', { class: 'forja-lb-sub', style: { minHeight: '48px', display: 'flex', alignItems: 'center' } }, 'se adună date…') : F.grafic(serie, { w: 300, h: 48, fluid: true }));
        };
        const statTick = async () => {
          const s = await api('statistici?id=' + encodeURIComponent(id));
          const cpuT = (s.statistici || []).reduce((a, x) => a + (parseFloat(String(x.cpu).replace(',', '.')) || 0), 0);
          const t = Date.now();
          D.cpu.push([t, cpuT]); D.ram.push([t, s.ramMB || 0]);
          D.cpu = D.cpu.slice(-60); D.ram = D.ram.slice(-60);
          grafic(gCpu, 'CPU', D.cpu, v => nr(v) + '%'); grafic(gRam, 'RAM', D.ram, v => mb(v));
        };

        sondaj(4000, incarcaInst, true);
        sondaj(2000, logTick, true);
        sondaj(5000, statTick, true);
      }
    },

    show(el, F) {
      const st = el._st; if (!st) return;
      st.start();
      if (!st.view) st.nav('lista');
    },
    hide(el) { el._st && el._st.stop(); }
  };
})();
