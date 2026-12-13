'use strict';
// Sănătate: memorie, procesor, disc, dosarele din stare, ultimele erori și modelele AI răcite (doar proprietarul).
(() => {
  const COLOR = '#00a300';
  P.sanatate = P.sanatate || P.gauge;
  const css = h('style', {}, `
.sn-s{font-size:13px;opacity:.7;margin:10px 0 3px;text-transform:uppercase;letter-spacing:.5px}
.sn-r{display:flex;justify-content:space-between;gap:8px;font-size:15px;padding:2px 0}
.sn-r b{font-weight:600}
.sn-bar{height:8px;background:#ffffff1f;margin:2px 0 4px}.sn-bar i{display:block;height:100%;background:${COLOR}}
.sn-bar.rau i{background:#e51400}.sn-bar.med i{background:#e3a21a}
.sn-e{font-size:13px;padding:3px 0;border-bottom:1px solid #ffffff14;word-break:break-word}
.sn-e small{opacity:.6;margin-right:6px}.sn-e.error{color:#ff8a80}
`);
  document.head.append(css);
  const gb = b => b == null ? '–' : b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : (b / 1e6).toFixed(0) + ' MB';
  const kb = k => gb(k * 1024);
  const ora = t => new Date(t).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dur = s => s >= 86400 ? Math.floor(s / 86400) + ' z ' + Math.floor(s % 86400 / 3600) + ' h' : s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.floor(s / 60) + ' min';
  const bara = (p) => h('div', { class: 'sn-bar ' + (p > 90 ? 'rau' : p > 75 ? 'med' : '') }, h('i', { style: { width: Math.max(0, Math.min(100, p)) + '%' } }));
  const rand = (a, b) => h('div', { class: 'sn-r' }, h('span', {}, a), h('b', {}, b));
  const sec = t => h('div', { class: 'sn-s' }, t);

  register({
    id: 'sanatate', name: 'Sănătate', icon: 'sanatate', color: COLOR,
    build(el, st) {
      const body = h('div', { class: 'app-body' });
      el.append(appHead('SĂNĂTATE', 'server').el, body, appbar([{ icon: 'refresh', label: 'reîmprospătează', run: () => st.load() }]));
      const modeleLista = m => {
        if (!m) return [rand('stare indisponibilă', '–')];
        const e = Array.isArray(m) ? m.map(x => [x.id || x.model || x.nume || '?', x]) : Object.entries(m);
        if (!e.length) return [rand('niciun model răcit', '✓')];
        return e.map(([k, v]) => {
          let txt = typeof v === 'object' && v ? (v.motiv || v.eroare || v.pana || v.rece || JSON.stringify(v)) : String(v);
          if (typeof v === 'object' && v && (v.pana || v.panaLa || v.until)) { const t = v.pana || v.panaLa || v.until; if (t > 1e12) txt = 'până la ' + ora(t) + (v.motiv ? ' · ' + v.motiv : ''); }
          return h('div', { class: 'sn-e' }, h('small', {}, k), String(txt).slice(0, 120));
        });
      };
      st.load = async () => {
        let d; try { d = await api('/api/sanatate'); } catch (e) {
          body.replaceChildren(emptyState({ icon: 'sanatate', title: 'Fără date', text: String(e.message || e), action: { label: 'încearcă din nou', run: () => st.load() }, color: COLOR })); return;
        }
        const m = d.memorie, o = [];
        const folosit = m.total - (m.disponibil ?? m.liber);
        o.push(sec('memorie'), rand('folosită', gb(folosit) + ' / ' + gb(m.total)), bara(folosit / m.total * 100));
        if (m.swapTotal) { const sw = m.swapTotal - m.swapLiber; o.push(rand('swap', gb(sw) + ' / ' + gb(m.swapTotal)), bara(sw / m.swapTotal * 100)); }
        const l = d.cpu.incarcare;
        o.push(sec('procesor'), rand('încărcare 1/5/15 min', l.map(x => x.toFixed(2)).join(' · ')), bara(l[0] / d.cpu.nuclee * 100), rand('nuclee', d.cpu.nuclee));
        o.push(sec('disc'));
        for (const [n, k] of [['stare', d.disc.state], ['fișiere', d.disc.date]]) if (k) { const u = k.total - k.liber; o.push(rand(n, gb(u) + ' / ' + gb(k.total)), bara(u / k.total * 100)); }
        o.push(sec('stare pe dosare'));
        const ds = d.dimensiuni.dosare;
        if (!ds) o.push(rand(d.dimensiuni.lucreaza ? 'se calculează…' : 'încă necalculat', '–'));
        else ds.slice(0, 10).forEach(x => o.push(rand(x.nume, kb(x.kb))));
        o.push(sec('proces'), rand('pornit de', dur(d.proces.uptime)), rand('memorie proces', gb(d.proces.rss)));
        o.push(sec('modele AI răcite'), ...modeleLista(d.modele));
        o.push(sec('ultimele erori (' + d.erori.length + ')'));
        if (!d.erori.length) o.push(rand('nicio eroare', '✓'));
        d.erori.forEach(x => o.push(h('div', { class: 'sn-e ' + x.nivel }, h('small', {}, ora(x.t)), x.text)));
        body.replaceChildren(...o);
      };
    },
    show(el, st) { st.load?.(); },
  });
})();
