// Tester chei LLM — încearcă cheile salvate (sau una lipită acum) pe câteva modele și spune dacă merită în Fabrica.
// Serverul face probele (mods/agent/testchei.js): răspunde?, cod verificat automat, JSON curat, viteză, limite.
(() => {
  Object.assign(P, {
    testchei: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2M14 9l2 2"/>',
  });
  document.head.append(h('style', {}, `
.tk-wrap { max-width: 800px; margin: 0 auto; padding-bottom: 20px; }
.tk-box { background: var(--panel); padding: 12px; margin: 10px 0; }
.tk-box input, .tk-box select { width: 100%; min-height: 44px; margin: 6px 0; box-sizing: border-box; }
.tk-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.tk-row .btn { min-width: 0; padding: 8px 14px; min-height: 44px; font-size: 14px; }
.tk-prov { font-size: 17px; font-weight: 600; margin: 18px 0 4px; }
.tk-st { font-size: 13px; opacity: .7; }
.tk-m { background: var(--panel); border-left: 4px solid var(--sub); padding: 10px 12px; margin: 6px 0; }
.tk-m.bun { border-color: #2e9e5b; } .tk-m.mediu { border-color: #d9a400; } .tk-m.rau { border-color: #c4314b; }
.tk-m b { display: block; overflow-wrap: anywhere; }
.tk-m .v { font-size: 15px; margin: 3px 0; }
.tk-m small { display: block; font-size: 13px; opacity: .75; margin-top: 2px; overflow-wrap: anywhere; }
.tk-score { float: right; font-size: 22px; font-weight: 300; margin-left: 8px; }
`));
  const sj = (p, body) => api('/asistent' + p, body ? { json: body } : {});
  let timer = null, provs = {};

  function model(m) {
    const cls = !m.scor ? 'rau' : m.scor >= 80 ? 'bun' : m.scor >= 60 ? 'mediu' : 'rau';
    const lines = [];
    if (m.eroare) lines.push(h('small', {}, 'Problemă: ' + m.eroare));
    else {
      lines.push(h('small', {}, `Cod: ${m.cod.ok}/${m.cod.of} teste trecute${m.cod.note ? ' (' + m.cod.note + ')' : ''} · JSON: ${m.json}`));
      lines.push(h('small', {}, `Viteză: răspuns scurt ${(m.pingMs / 1000).toFixed(1)} s · cod ${m.codMs ? (m.codMs / 1000).toFixed(1) + ' s' : '—'}${m.tokS ? ' · ' + m.tokS + ' tokeni/s' : ''}`));
    }
    if (m.limite) lines.push(h('small', {}, 'Limite anunțate: ' + [m.limite.cereriZi && m.limite.cereriZi + ' cereri', m.limite.cereriRamase && m.limite.cereriRamase + ' rămase', m.limite.tokeniMinut && m.limite.tokeniMinut + ' tokeni/min'].filter(Boolean).join(' · ')));
    if (m.inFabrica) lines.push(h('small', {}, 'Folosit deja de Fabrica.'));
    return h('div', { class: 'tk-m ' + cls }, h('span', { class: 'tk-score' }, String(m.scor ?? 0)), h('b', {}, m.nume || m.model), h('div', { class: 'v' }, m.verdict), ...lines);
  }

  const fmt = n => n >= 1e6 ? (n / 1e6).toLocaleString('ro-RO', { maximumFractionDigits: 2 }) + ' mil.' : n >= 1e3 ? Math.round(n / 1e3) + ' mii' : String(n);
  const usd = n => '$' + n.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function savingsBox(e) {
    if (!e || !e.luni?.length) return h('div', { class: 'tk-box' }, h('b', {}, 'Economie'), h('div', { class: 'tk-st' }, 'Încă nu sunt tokeni înregistrați.'));
    const t = e.total, son = e.refs.find(r => /sonnet/.test(r.id));
    const rows = [
      h('b', {}, 'Cât ai economisit cu modelele gratuite'),
      h('div', { class: 'v', style: 'font-size:28px;font-weight:300;margin:6px 0' }, usd(t.usd[son.id])),
      h('div', { class: 'tk-st' }, `${fmt(t.in + t.out)} tokeni (${fmt(t.in)} trimiși, ${fmt(t.out)} primiți), socotiți la prețul ${son.nume} ($${son.inUsd}/$${son.outUsd} pe milion).`),
      h('div', { class: 'tk-st' }, 'La alte prețuri: ' + e.refs.map(r => r.nume + ' ' + usd(t.usd[r.id])).join(' · ') + '. Estimare: prețurile sunt cele trecute în Asistent.'),
    ];
    for (const l of e.luni.slice().reverse()) {
      const top = Object.values(l.modele).sort((a, b) => (b.in + b.out) - (a.in + a.out)).slice(0, 4).map(m => m.nume + ' ' + fmt(m.in + m.out)).join(' · ');
      rows.push(h('small', { style: 'display:block;margin-top:8px;opacity:.75' }, `${l.luna}: ${fmt(l.in + l.out)} tokeni ≈ ${usd(l.usd[son.id])} · ${top}`));
    }
    return h('div', { class: 'tk-box' }, ...rows);
  }

  function paint(st, run) {
    const kids = [savingsBox(st.economie)];
    if (!run) kids.push(h('p', { class: 'sub' }, 'Apasă „testează cheile salvate” sau lipește o cheie nouă mai sus. Un test durează 1–3 minute.'));
    else {
      kids.push(h('p', { class: 'tk-st' }, run.gata ? `Gata în ${Math.round((run.durata || 0) / 1000)} s. Scor din 100: cod 50, JSON 20, viteză 20, stabilitate 10.` : 'Testez…'));
      for (const f of run.furnizori) {
        kids.push(h('div', { class: 'tk-prov' }, f.nume + (f.noua ? ' · cheie nouă' : '')));
        kids.push(h('div', { class: 'tk-st' }, f.stare + (f.disponibile ? ` · ${f.disponibile} modele disponibile` : '')));
        f.modele.forEach(m => kids.push(model(m)));
        if (f.noua && run.gata && f.cel_mai_bun?.scor >= 60) kids.push(h('div', { class: 'tk-row' }, h('button', { class: 'btn', onclick: () => saveKey(st, f.prov) }, 'salvează cheia în Asistent')));
      }
    }
    st.out.replaceChildren(...kids);
  }

  async function poll(st) {
    clearTimeout(timer);
    try { const r = await sj('/testchei'); provs = r.furnizori || provs; st.economie = r.economie || st.economie; paint(st, r.run); if (r.run && !r.run.gata && st.el.isConnected) timer = setTimeout(() => poll(st), 2500); }
    catch (e) { st.out.replaceChildren(h('p', { class: 'sub' }, e.message)); }
  }
  async function start(st, body) {
    try { await sj('/testchei', body); poll(st); } catch (e) { toast(e.message, 4000); }
  }
  async function saveKey(st, prov) {
    try { await sj('/cheie', { prov, key: st.key.value.trim() }); toast('cheia e salvată'); st.key.value = ''; }
    catch (e) { toast(e.message, 4000); }
  }

  register({
    id: 'testchei', name: 'Tester chei LLM', icon: 'testchei', color: '#2d6cdf',
    build(el, st) {
      st.el = el;
      st.key = h('input', { type: 'password', placeholder: 'lipește o cheie (AIza…, nvapi-…, gsk_…, sk-or-…, csk-…)', autocomplete: 'off' });
      st.prov = h('select', {}, h('option', { value: '' }, 'furnizor: ghicesc după cheie'));
      st.out = h('div', {});
      const wrap = h('div', { class: 'tk-wrap' },
        h('div', { class: 'tk-box' },
          h('div', {}, 'Cheie nouă (nu se salvează decât dacă apeși „salvează”)'), st.key, st.prov,
          h('div', { class: 'tk-row' },
            h('button', { class: 'btn', onclick: () => { if (!st.key.value.trim()) return toast('lipește întâi o cheie'); start(st, { key: st.key.value, prov: st.prov.value }); } }, 'testează cheia nouă'),
            h('button', { class: 'btn', onclick: () => start(st, {}) }, 'testează cheile salvate'))),
        st.out);
      el.append(pivot('TESTER CHEI', [{ title: 'rezultate', el: wrap }]));
    },
    async show(el, st) {
      await poll(st);
      st.prov.replaceChildren(h('option', { value: '' }, 'furnizor: ghicesc după cheie'), ...Object.entries(provs).map(([p, n]) => h('option', { value: p }, n)));
    },
  });
})();
