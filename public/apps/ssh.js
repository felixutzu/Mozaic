// SSH — conectare la servere prin ssh, cu cheie proprie; scurtătură pentru sesiunea Claude (tmux) de pe serverul „acesta”.
// Server: mods/ssh.js. Terminalul vine din MZTerm (app.js).
(() => {
  Object.assign(P, {
    ssh: '<rect x="2" y="4" width="20" height="16"/><path d="M6 9l3 3-3 3M12 15h6"/><circle cx="19" cy="7" r="0.5"/>',
  });
  const dot = on => h('span', { style: { display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', background: on == null ? '#8a8a8a' : on ? '#00a300' : '#e51400', marginRight: '8px', verticalAlign: 'middle' } });
  const row = (title, sub, ...btns) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 0', borderBottom: '1px solid color-mix(in srgb, var(--fg) 12%, transparent)' } },
    h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontSize: '19px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, title), h('div', { class: 'sub', style: { fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis' } }, sub)),
    ...btns);

  const A = {
    id: 'ssh', name: 'SSH', icon: 'ssh', color: '#2d6a4f',
    build(el, st) {
      st.servers = [];
      st.title = h('div', { class: 'app-name' }, 'SSH');
      st.back = h('button', { class: 'btn', style: { display: 'none', minWidth: 0, padding: '2px 12px', marginRight: '10px', fontSize: '14px' }, onclick: () => A.leave(st) }, '‹ lista');
      st.listBox = h('div', { class: 'app-body' });
      st.termBox = h('div', { style: { display: 'none', flex: 1, minHeight: 0, flexDirection: 'column' } });
      el.append(h('div', { class: 'app-head', style: { paddingBottom: '8px', display: 'flex', alignItems: 'center' } }, st.back, st.title), st.listBox, st.termBox);
      st.el = el;
    },
    async show(el, st) {
      if (st.T) { setTimeout(() => { st.T.resize(); st.T.term.focus(); }, 380); return; }
      await A.load(st); A.claudeState(st);
    },
    kill(st) { st.T?.dispose(); },
    async load(st) {
      try { st.servers = await api('/ssh/servere'); } catch (e) { toast(e.message); }
      A.paint(st);
    },
    async save(st, list) {
      try { st.servers = await api('/ssh/servere', { method: 'PUT', body: JSON.stringify(list) }); A.paint(st); return true; }
      catch (e) { toast(e.message); return false; }
    },
    async claudeState(st) {
      if (!st.stBox) return;
      st.stBox.replaceChildren(dot(null), 'se verifică…');
      try {
        const r = await api('/ssh/claude');
        st.claudeOn = r.activ;
        st.stBox.replaceChildren(dot(r.eroare ? null : r.activ), r.eroare ? 'nu pot afla starea' : r.activ ? 'pornit' : 'oprit', ...(r.eroare ? [h('div', { class: 'sub', style: { fontSize: '13px' } }, r.eroare)] : []));
      } catch (e) { st.stBox.replaceChildren(dot(false), 'nu pot afla: ' + e.message); }
    },
    paint(st) {
      const app = A;
      st.stBox = h('div', { style: { fontSize: '17px', margin: '4px 0 10px' } });
      const acesta = st.servers.find(s => s.id === 'acesta');
      const claude = h('div', { style: { marginBottom: '22px' } },
        h('div', { class: 'app-name', style: { marginBottom: '6px' } }, 'Claude'), st.stBox,
        h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
          h('button', { class: 'btn acc', onclick: () => acesta ? app.connect(st, acesta, true) : toast('lipsește serverul „acesta”') }, 'Deschide Claude'),
          h('button', { class: 'btn', onclick: async () => {
            if (!(await confirmBox('Repornești Claude?', 'Serviciul claude-rc de pe serverul ăsta se oprește și pornește din nou.', 'repornește'))) return;
            st.stBox.replaceChildren(dot(null), 'se repornește…');
            try { const r = await api('/ssh/claude/reporneste', { json: {} }); toast(r.eroare || (r.activ ? 'Claude a repornit' : 'Claude nu a pornit')); } catch (e) { toast(e.message); }
            app.claudeState(st);
          } }, 'Repornește')));
      // rândurile se pot atinge pentru conectare
      const rows = st.servers.map(s => {
        const r = row(s.nume, `${s.user}@${s.host}${s.port !== 22 ? ':' + s.port : ''}`,
          h('button', { class: 'btn', style: { minWidth: 0, padding: '4px 10px', fontSize: '14px' }, onclick: e => { e.stopPropagation(); app.edit(st, s); } }, 'editează'));
        r.firstChild.style.cursor = 'pointer'; r.firstChild.onclick = () => app.connect(st, s, false);
        return r;
      });
      const listEl = h('div', {}, h('div', { class: 'app-name', style: { marginBottom: '4px' } }, 'Servere'), ...rows,
        h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' } },
          h('button', { class: 'btn', onclick: () => app.edit(st, null) }, '+ server'),
          h('button', { class: 'btn', onclick: () => app.showKey() }, 'Cheia mea publică')));
      st.listBox.replaceChildren(claude, listEl);
      if (st.servers.length) A.claudeState(st);
    },
    showKey() {
      return dialog(async (box, close) => {
        const ta = h('textarea', { class: 'field', readonly: 'readonly', rows: 4, style: { fontSize: '12px', fontFamily: 'ui-monospace, monospace', width: '100%' } }, 'se încarcă…');
        box.append(h('h3', {}, 'Cheia mea publică'), ta,
          h('p', {}, 'Pune cheia asta în ~/.ssh/authorized_keys pe serverul la care vrei să intri.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn acc', onclick: () => { ta.select(); (navigator.clipboard?.writeText(ta.value) || Promise.reject()).then(() => toast('cheia a fost copiată')).catch(() => { document.execCommand?.('copy'); toast('copiată (sau selectată)'); }); } }, 'copiază'),
            h('button', { class: 'btn', onclick: () => close(null) }, 'închide')));
        try { ta.value = (await api('/ssh/cheie')).cheie; ta.select(); } catch (e) { ta.value = e.message; }
      });
    },
    async edit(st, s) {
      const app = A;
      await dialog((box, close) => {
        const f = (ph, v, extra = {}) => h('input', { class: 'field', placeholder: ph, value: v ?? '', autocapitalize: 'none', spellcheck: 'false', style: { marginBottom: '8px' }, ...extra });
        const nume = f('nume (ex. Serverul de acasă)', s?.nume, { maxlength: 60 });
        const host = f('gazdă (IP sau nume)', s?.host);
        const port = f('port', s?.port ?? 22, { inputmode: 'numeric' });
        const user = f('utilizator', s?.user ?? 'root');
        box.append(h('h3', {}, s ? 'Editează serverul' : 'Server nou'), nume, host, port, user, h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: async () => {
            const nou = { id: s?.id, nume: nume.value.trim(), host: host.value.trim(), port: +port.value, user: user.value.trim() };
            const list = s ? st.servers.map(x => x.id === s.id ? nou : x) : [...st.servers, nou];
            if (await app.save(st, list)) close(true);
          } }, 'salvează'),
          s ? h('button', { class: 'btn', onclick: async () => {
            if (!(await confirmBox('Ștergi „' + s.nume + '”?', 'Se șterge doar din listă.', 'șterge'))) return;
            if (await app.save(st, st.servers.filter(x => x.id !== s.id))) close(true);
          } }, 'șterge') : null,
          h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
        setTimeout(() => nume.focus(), 60);
      });
    },
    connect(st, s, claude) {
      st.listBox.style.display = 'none'; st.termBox.style.display = 'flex'; st.back.style.display = '';
      st.title.textContent = claude ? 'Claude · ' + s.nume : s.nume;
      st.termBox.replaceChildren();
      const url = () => `wss://${location.host}/api/ssh?id=${encodeURIComponent(s.id)}${claude ? '&claude=1' : ''}`;
      st.T = MZTerm(st.termBox, url, { closedMsg: 'conexiune închisă — apasă o tastă ca să reconectezi' });
      st.T.connect();
      setTimeout(() => { st.T?.resize(); st.T?.term.focus(); }, 150);
    },
    leave(st) {
      st.T?.dispose(); st.T = null; st.termBox.replaceChildren();
      st.termBox.style.display = 'none'; st.listBox.style.display = ''; st.back.style.display = 'none'; st.title.textContent = 'SSH';
      A.claudeState(st);
    },
  };
  register(A);
})();
