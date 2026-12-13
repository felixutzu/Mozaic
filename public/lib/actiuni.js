'use strict';
// Acțiuni pe care asistentul (de pe server) le poate face în aplicațiile Mozaic de pe acest telefon.
// Serverul trimite {t:'call', id, action, args}; telefonul „preia” cererea (o singură filă o execută),
// o rulează și trimite rezultatul înapoi. Fiecare acțiune: desc (pentru model), params (schemă JSON), run(args) → text.
(() => {
  const A = {};
  const def = (name, desc, params, run) => { A[name] = { desc, params: { type: 'object', properties: params || {}, required: Object.keys(params || {}).filter(k => params[k].req).map(k => k) }, run }; for (const k in params || {}) delete params[k].req; };
  const pad = n => String(n).padStart(2, '0');
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  def('notita', 'Creează o notiță nouă în aplicația Notițe (text markdown; pentru o listă de bifat scrie liniile cu „- [ ] ”).',
    { text: { type: 'string', req: 1 } },
    async a => {
      const text = String(a.text || '').trim(); if (!text) return 'Eroare: notița e goală.';
      if (typeof bzQuickNote === 'function') await bzQuickNote(text);
      else { const d = new Date(); await api('/mkdir', { json: { path: '/Notițe' } }).catch(() => {}); await api('/file?path=' + encodeURIComponent(`/Notițe/${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.md`), { method: 'PUT', body: text }); }
      return 'Notiță salvată în Notițe.';
    });

  def('persoane', 'Lista persoanelor cărora utilizatorul le poate trimite mesaje în Mesaje (id, nume, online).', {},
    async () => { const r = await api('/mesaje/oameni'); return (r.people || []).map(p => `${p.id}: ${p.name}${p.online ? ' (online)' : ''}`).join('\n') || 'Nicio persoană.'; });

  def('trimite_mesaj', 'Trimite un mesaj în aplicația Mesaje unei persoane (id sau nume din „persoane”). Utilizatorul confirmă pe telefon înainte de trimitere.',
    { catre: { type: 'string', req: 1 }, text: { type: 'string', req: 1 } },
    async a => {
      const r = await api('/mesaje/oameni'); const q = norm(a.catre);
      const p = (r.people || []).find(x => norm(x.id) === q) || (r.people || []).find(x => norm(x.name) === q) || (r.people || []).find(x => norm(x.name).includes(q));
      if (!p) return 'Eroare: nu găsesc persoana „' + a.catre + '”. Persoane: ' + (r.people || []).map(x => x.name).join(', ');
      if (!await confirmBox('trimit mesaj lui ' + p.name + '?', String(a.text).slice(0, 300), 'trimite')) return 'Utilizatorul a refuzat. Nu am trimis.';
      await api('/mesaje/trimite', { json: { cu: p.id, text: String(a.text).slice(0, 4000) } });
      return 'Mesaj trimis lui ' + p.name + '.';
    });

  def('muzica', 'Controlează muzica: comanda „reda” (cu „cauta” = artist/melodie/album/dosar; fără căutare = aleator), „pauza”, „continua”, „urmatoarea”, „anterioara”, „ce_canta”.',
    { comanda: { type: 'string', enum: ['reda', 'pauza', 'continua', 'urmatoarea', 'anterioara', 'ce_canta'], req: 1 }, cauta: { type: 'string' } },
    async a => {
      const au = document.getElementById('audio');
      const now = () => { try { const t = player.queue[player.i]; return t ? t.name.replace(/\.[^.]+$/, '') : ''; } catch { return ''; } };
      if (a.comanda === 'pauza') { au?.pause(); return 'Pauză.'; }
      if (a.comanda === 'continua') { await au?.play().catch(() => {}); return now() ? 'Cântă: ' + now() : 'Nimic în coadă.'; }
      if (a.comanda === 'urmatoarea') { nextTrack(); return 'Acum: ' + now(); }
      if (a.comanda === 'anterioara') { prevTrack(); return 'Acum: ' + now(); }
      if (a.comanda === 'ce_canta') return now() ? (au?.paused ? 'În pauză: ' : 'Cântă: ') + now() : 'Nu cântă nimic.';
      const r = await api('/find?kind=audio'); let items = r.items || [];
      if (!items.length) return 'Eroare: nu ai muzică în fișiere.';
      if (a.cauta) {
        const w = norm(a.cauta).split(/\s+/).filter(Boolean);
        const m = items.filter(x => { const s = norm(x.path); return w.every(k => s.includes(k)); });
        if (!m.length) return 'Nu am găsit „' + a.cauta + '” în muzica ta (' + items.length + ' piese).';
        items = m.sort((x, y) => x.path.localeCompare(y.path));
      } else items = items.sort(() => Math.random() - 0.5);
      playQueue(items.slice(0, 300), 0, false);
      return 'Redau ' + items.length + ' piese' + (a.cauta ? ' pentru „' + a.cauta + '”' : ' aleator') + '. Prima: ' + now();
    });

  def('alarma', 'Setează o alarmă în aplicația Ceas. ora „HH:MM”; zile = numere 0-6 (0=duminică) pentru repetare, gol = o singură dată.',
    { ora: { type: 'string', req: 1 }, eticheta: { type: 'string' }, zile: { type: 'array', items: { type: 'integer' } } },
    async a => {
      const m = String(a.ora || '').match(/^(\d{1,2})[:.](\d{2})$/); if (!m || +m[1] > 23 || +m[2] > 59) return 'Eroare: ora trebuie să fie HH:MM.';
      if (!Array.isArray(prefs.ceasAlarme)) prefs.ceasAlarme = [];
      const zile = (Array.isArray(a.zile) ? a.zile : []).map(Number).filter(d => d >= 0 && d <= 6);
      prefs.ceasAlarme.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ora: pad(+m[1]) + ':' + m[2], zile: [...new Set(zile)].sort(), eticheta: String(a.eticheta || '').slice(0, 40), activ: true, sunet: 'bip' });
      savePrefs();
      return 'Alarmă setată la ' + pad(+m[1]) + ':' + m[2] + (zile.length ? ' (se repetă)' : ' (o dată)') + '. O vezi în Ceas.';
    });

  def('minutar', 'Pornește temporizatorul (minutarul) din Ceas pentru o durată; suna când se termină. secunde = durata totală. Cu secunde=0 îl oprește.',
    { secunde: { type: 'integer', req: 1 } },
    async a => {
      const T = window.MZCeasTimer; if (!T) return 'Eroare: aplicația Ceas nu e încărcată.';
      const s = Math.round(+a.secunde || 0); if (s <= 0) { T.stop(); return 'Temporizator oprit.'; }
      if (s > 24 * 3600) return 'Eroare: maxim 24 de ore.';
      T.start(s * 1000); return 'Temporizator pornit pentru ' + (s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + s % 60 + ' s' : '') : s + ' s') + '.';
    });

  def('deschide_pagina', 'Deschide o pagină web în aplicația Browser de pe telefon.', { url: { type: 'string', req: 1 } },
    async a => { if (!/^https?:\/\//.test(a.url)) return 'Eroare: adresa trebuie să înceapă cu https://'; openApp('browser', a.url); return 'Am deschis pagina.'; });

  def('deschide_dosar', 'Deschide un dosar în aplicația Fișiere (ex. /Documents).', { cale: { type: 'string', req: 1 } },
    async a => { openApp('fisiere', String(a.cale)); return 'Am deschis ' + a.cale + '.'; });

  def('spune', 'Citește cu voce tare un text pe telefon.', { text: { type: 'string', req: 1 } },
    async a => { if (window.mzSpeak) mzSpeak(String(a.text).slice(0, 2000), { lang: 'ro-RO' }); else if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(String(a.text).slice(0, 2000)); u.lang = 'ro-RO'; speechSynthesis.speak(u); } else return 'Eroare: telefonul nu poate citi cu voce.'; return 'Citesc.'; });

  // ---------- context: ce e pe ecran (fără asistent) ----------
  let lastSel = '';
  document.addEventListener('selectionchange', () => { const s = String(getSelection() || '').trim(); if (s) lastSel = s.slice(0, 4000); });
  function topApp() {
    try { const vis = [...running.values()].filter(r => r.app.id !== 'asistent' && r.el.isConnected && getComputedStyle(r.el).display !== 'none' && !r.el.classList.contains('hidden')); return (typeof current !== 'undefined' && current && current.app.id !== 'asistent' ? current : null) || vis.pop() || null; } catch { return null; }
  }
  function context(full) {
    const r = topApp();
    const c = { app: r ? r.app.name : '', appId: r ? r.app.id : '', selection: lastSel };
    if (full && r) {
      let t = '';
      const fr = r.el.querySelector('iframe[data-cr]');
      if (!fr) t = (r.el.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
      else t = '(aplicație creată de asistent, id ' + fr.dataset.cr + ')';
      c.text = t.slice(0, 4000);
    }
    return c;
  }

  // ---------- „vede” și „apasă”: ecranul ca listă de elemente cu referințe ----------
  const REFS = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const compact = () => { try { window.MZVoce?.compact?.(true); } catch { /* nu există */ } };
  const SEL = 'button,a[href],input:not([type=hidden]),textarea,select,summary,[role=button],[role=tab],[role=checkbox],[role=switch],[role=menuitem],[role=link],[role=option],[contenteditable=""],[contenteditable=true],.tile,.item,.btn,.sheet-it';
  const SISTEM = '.vz,.aq-ov';
  const PERICOL = /sterge|elimina|goleste|trimite|plateste|cumpara|confirma plata|reseteaza|dezinstaleaza|deconecteaza|formateaza/;
  const isField = el => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|submit|reset|image|file|range|color)$/.test(el.type || '') || el.isContentEditable;

  function scopeInfo() {
    const dl = [...document.querySelectorAll('#device > .dialog')].filter(x => !x.classList.contains('out') && !x.closest(SISTEM)).pop();
    if (dl) return { kind: 'dialog', el: dl, name: 'dialog' };
    const ly = [...document.querySelectorAll('#layers > *')].filter(x => !x.classList.contains('out') && x.isConnected).pop();
    if (ly) return { kind: 'strat', el: ly, name: 'strat deschis peste aplicație' };
    const r = topApp();
    if (r) return { kind: 'app', el: r.el, name: r.app.name, id: r.app.id };
    return { kind: 'start', el: document.getElementById('home') || document.body, name: 'ecranul de start' };
  }
  function vizibil(el) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none' || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth), y0 = Math.max(r.top, 0), y1 = Math.min(r.bottom, innerHeight);
    if (x1 - x0 < 2 || y1 - y0 < 2) return false;
    const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    return !!hit && (hit === el || el.contains(hit) || hit.contains(el) || !!hit.closest('canvas'));
  }
  function lines(el) { return String(el.innerText || '').split('\n').map(x => x.trim()).filter(Boolean); }
  function eticheta(el) {
    let t = el.getAttribute('aria-label') || '';
    if (!t && el.classList.contains('tile')) t = el.querySelector('.lbl')?.textContent || '';
    if (!t && el.labels && el.labels[0]) t = el.labels[0].innerText;
    if (!t && el.closest('label')) t = el.closest('label').innerText;
    if (!t && /^(INPUT|TEXTAREA)$/.test(el.tagName)) t = el.placeholder || '';
    if (!t && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) t = lines(el).slice(0, 2).join(' · ');
    if (!t) t = el.title || el.getAttribute('name') || el.querySelector('svg title')?.textContent || '';
    if (!t && el.parentElement) { const p = el.previousElementSibling?.innerText || el.parentElement.innerText || ''; t = cut(p, 40); }
    if (!t) t = 'iconiță' + (el.classList[0] ? ' ' + el.classList[0] : '');
    return cut(t, 50);
  }
  function tipStare(el) {
    const role = el.getAttribute('role') || '', tag = el.tagName, ty = (el.type || '').toLowerCase();
    let tip = 'buton', st = [], val = null;
    if (tag === 'A') tip = 'link';
    else if (el.classList.contains('tile')) tip = 'placă';
    else if (role === 'tab') tip = 'filă';
    else if (tag === 'SELECT') { tip = 'listă'; val = el.selectedOptions?.[0]?.textContent || el.value; }
    else if (ty === 'checkbox' || role === 'checkbox') { tip = 'bifă'; st.push(el.checked || el.getAttribute('aria-checked') === 'true' ? 'bifat' : 'nebifat'); }
    else if (role === 'switch') { tip = 'comutator'; st.push(el.getAttribute('aria-checked') === 'true' || el.classList.contains('on') ? 'pornit' : 'oprit'); }
    else if (ty === 'radio') { tip = 'opțiune'; st.push(el.checked ? 'aleasă' : 'nealeasă'); }
    else if (ty === 'range') { tip = 'cursor'; val = el.value; }
    else if (tag === 'TEXTAREA' || (tag === 'INPUT' && !/^(button|submit|reset|image|file|color)$/.test(ty)) || el.isContentEditable) { tip = 'câmp'; val = ty === 'password' ? null : (el.isContentEditable ? el.textContent : el.value); if (ty === 'password') st.push('parolă, ascunsă'); }
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') st.push('dezactivat');
    if (tip === 'filă' || tip === 'buton') { if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') || el.getAttribute('aria-pressed') === 'true' || /(^|\s)(on|active|sel|act)(\s|$)/.test(el.className)) st.push('activă'); }
    return { tip, st, val };
  }
  function scan() {
    const sc = scopeInfo(), items = [], acc = new Set();
    for (const el of sc.el.querySelectorAll('*')) {
      if (el instanceof SVGElement || el.closest(SISTEM)) continue;
      if (!(el.matches(SEL) || typeof el.onclick === 'function' || typeof el.onpointerdown === 'function')) continue;
      let anc = el.parentElement, inside = false;
      while (anc && anc !== sc.el) { if (acc.has(anc)) { inside = true; break; } anc = anc.parentElement; }
      if (inside || !vizibil(el)) continue;
      if (!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) acc.add(el);
      const ts = tipStare(el); items.push({ el, label: eticheta(el), ...ts });
      if (items.length >= 70) break;
    }
    document.querySelectorAll('[data-mzref]').forEach(x => x.removeAttribute('data-mzref'));
    REFS.clear();
    items.forEach((it, i) => { it.ref = 'e' + (i + 1); it.el.setAttribute('data-mzref', it.ref); REFS.set(it.ref, it.el); });
    const iframe = [...sc.el.querySelectorAll('iframe')].some(f => f.getBoundingClientRect().height > innerHeight * 0.3);
    return { sc, items, full: items.length >= 70, iframe, text: String(sc.el.innerText || '').replace(/\n{3,}/g, '\n\n').trim() };
  }
  const linie = it => `[${it.ref}] ${it.tip} „${it.label}”` + (it.val != null && it.tip !== 'buton' ? ' = „' + cut(it.val, 60) + '”' : '') + (it.st.length ? ' (' + it.st.join(', ') + ')' : '');
  function descrie(s) {
    const tit = [...s.sc.el.querySelectorAll('h1,h2,.title,[class*="title"]')].find(x => !x.closest(SISTEM) && x.innerText && x.innerText.length < 60 && vizibil(x));
    const fila = s.items.find(i => i.tip === 'filă' && i.st.includes('activă'));
    let o = 'Aplicația: ' + s.sc.name + (s.sc.id ? ' (' + s.sc.id + ')' : '') + (s.sc.kind === 'dialog' || s.sc.kind === 'strat' ? ' — vezi doar ' + s.sc.name : '');
    if (s.sc.kind !== 'start' && s.sc.kind !== 'app') { const r = topApp(); if (r) o += '; dedesubt: ' + r.app.name; }
    if (tit) o += '\nTitlu: ' + cut(tit.innerText, 60);
    if (fila) o += '\nFila activă: ' + fila.label;
    if (lastSel) o += '\nText selectat: ' + cut(lastSel, 300);
    if (s.iframe) o += '\n(aplicație izolată: nu pot vedea înăuntru)';
    o += '\nElemente:' + (s.items.length ? '\n' + s.items.map(linie).join('\n') : ' nimic de apăsat vizibil') + (s.full ? '\n(… sunt și mai multe: derulează)' : '');
    return o;
  }
  def('ecran', 'Vezi ce e pe ecran: aplicația din față (sau ecranul de start / dialogul deschis), butoanele, câmpurile și plăcile vizibile cu referințe `e1`, `e2`… și textul vizibil. Ca să faci ceva într-o aplicație: întâi `ecran` ca să vezi butoanele cu referințele lor, apoi `apasa`/`scrie` cu ref. Nu inventa butoane sau meniuri care nu apar în `ecran`.', {},
    async () => { const s = scan(); return descrie(s) + (s.sc.kind === 'start' ? '\n(Pe ecranul de start poți apăsa și numele oricărei aplicații, chiar dacă nu apare ca placă: `apasa` cu text.)' : '\nText vizibil:\n' + cut2(s.text, 1500)); });
  const cut2 = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };

  function gaseste(a, doarCampuri) {
    const s = scan();
    let list = doarCampuri ? s.items.filter(i => i.tip === 'câmp' || i.tip === 'listă') : s.items;
    if (a.ref) {
      const r = String(a.ref).replace(/[\[\]\s]/g, '').toLowerCase();
      const it = s.items.find(i => i.ref === r);
      // referința din ultimul `ecran`: elementul poate fi încă acolo, dar numerotarea s-a schimbat; folosim elementul memorat
      return it ? { it, s } : { err: 'Eroare: referința ' + a.ref + ' nu mai există pe ecran. Rulează `ecran` din nou.', s };
    }
    const q = norm(a.text || a.eticheta || ''); if (!q) return { err: 'Eroare: dă `ref` (din `ecran`) sau `text`.', s };
    const ex = list.filter(i => norm(i.label) === q), ps = list.filter(i => norm(i.label).includes(q));
    const m = ex.length ? ex : ps;
    if (!m.length && s.sc.kind === 'start' && typeof APPS !== 'undefined') {
      const ap = Object.values(APPS).filter(x => !x.url && (norm(x.name) === q || norm(x.id) === q));
      const ap2 = ap.length ? ap : Object.values(APPS).filter(x => !x.url && norm(x.name).includes(q));
      if (ap2.length === 1) return { app: ap2[0], s };
    }
    if (!m.length) return { err: 'Eroare: nu văd niciun element „' + a.text + '”. Văd:\n' + s.items.slice(0, 25).map(linie).join('\n'), s };
    if (m.length > 1) return { err: 'Mai multe potriviri pentru „' + (a.text || a.eticheta) + '”, alege cu ref:\n' + m.slice(0, 15).map(linie).join('\n'), s };
    return { it: m[0], s };
  }
  // referința se păstrează între apeluri: refacem corespondența după elementul memorat înainte de scanare
  function gasesteRef(a, doar) {
    if (a.ref) {
      const r = String(a.ref).replace(/[\[\]\s]/g, '').toLowerCase(), el = REFS.get(r);
      if (!REFS.size) return { err: 'Eroare: rulează întâi `ecran` ca să primești referințele.' };
      if (!el || !el.isConnected) return { err: 'Eroare: referința ' + a.ref + ' nu mai e valabilă. Rulează `ecran` din nou.' };
      if (!vizibil(el)) { el.scrollIntoView({ block: 'center' }); }
      return { it: { el, label: eticheta(el), ...tipStare(el) }, s: null };
    }
    return gaseste(a, doar);
  }
  const instant = () => ({ behavior: 'instant' });
  async function lumineaza(el) {
    try { el.scrollIntoView({ block: 'center', inline: 'center', ...instant() }); } catch { el.scrollIntoView(); }
    const o = el.style.outline, of = el.style.outlineOffset; el.style.outline = '3px solid #ffd54a'; el.style.outlineOffset = '2px';
    await sleep(250);
    setTimeout(() => { el.style.outline = o; el.style.outlineOffset = of; }, 450);
  }
  const ev = (el, t, C, o) => { try { el.dispatchEvent(new C(t, { bubbles: true, cancelable: true, composed: true, view: window, pointerType: 'touch', isPrimary: true, ...o })); } catch { /* ignorăm */ } };
  function clickReal(el) {
    const r = el.getBoundingClientRect(), o = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    ev(el, 'pointerdown', PointerEvent, o); ev(el, 'mousedown', MouseEvent, o);
    if (el.focus && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.focus();
    ev(el, 'pointerup', PointerEvent, o); ev(el, 'mouseup', MouseEvent, o);
    el.click();
  }
  const cnt = arr => { const m = new Map(); for (const x of arr) m.set(x, (m.get(x) || 0) + 1); return m; };
  function snap() { const s = scan(); return { key: s.sc.kind + ':' + (s.sc.id || s.sc.name), el: s.sc.el, s, set: cnt(lines(s.sc.el)), labels: new Set(s.items.map(i => i.tip + i.label)) }; }
  function schimbari(a, b) {
    const s = b.s, o = [];
    if (a.el !== b.el || a.key !== b.key) {
      o.push(({ app: 'Acum e deschis: ', dialog: 'A apărut un dialog: ', strat: 'S-a deschis un strat: ', start: 'Acum: ' })[s.sc.kind] + (s.sc.kind === 'app' || s.sc.kind === 'start' ? s.sc.name : cut(lines(s.sc.el).slice(0, 4).join(' · '), 160)));
      const nou = s.items.slice(0, 14).map(linie); if (nou.length) o.push('Elemente vizibile acum:\n' + nou.join('\n'));
    } else {
      const noi = [...b.set].filter(([x, c]) => c > (a.set.get(x) || 0) && x.length > 0).map(([x]) => x);
      if (noi.length) o.push('Text nou: ' + cut(noi.slice(0, 6).join(' | '), 300));
      const nb = s.items.filter(i => !a.labels.has(i.tip + i.label)).slice(0, 8).map(linie);
      if (nb.length) o.push('Elemente noi:\n' + nb.join('\n'));
      if (!noi.length && !nb.length) o.push('Nimic vizibil nu s-a schimbat (poate acțiunea n-a avut efect; verifică cu `ecran`).');
    }
    return o.join('\n');
  }

  let cerut = null, dialogActiv = false;
  function raspuns(text) {
    const da = /^(da|sigur|ok|okay|confirm|fă-o|fa-o|apasă|apasa|bine|aprob)[.!]*$/iu.test(String(text).trim());
    if (!da) cerut = null;
    else if (cerut) cerut.aprobat = true;
    return da;
  }
  def('apasa', 'Apasă un buton/placă/filă/link de pe ecran, ca un utilizator. Dă `ref` (ex. „e7”, din ultimul `ecran`) sau `text` (eticheta). Primești ce s-a schimbat. Pentru butoane periculoase (șterge, trimite, plătește…) întreabă întâi utilizatorul și repetă cu confirmat:true.',
    { ref: { type: 'string' }, text: { type: 'string' }, confirmat: { type: 'boolean', description: 'true doar după ce utilizatorul a aprobat explicit' } },
    async a => {
      compact();
      const g = gasesteRef(a); if (g.err) return g.err;
      if (g.app) { const before = snap(); openApp(g.app.id); await sleep(700); return 'Am deschis aplicația „' + g.app.name + '”. ' + schimbari(before, snap()); }
      const { it } = g, el = it.el;
      if (el.closest(SISTEM)) return 'Eroare: nu pot apăsa bara asistentului.';
      if (it.st.includes('dezactivat')) return 'Elementul „' + it.label + '” e dezactivat; nu poate fi apăsat.';
      if (PERICOL.test(norm([it.label, el.getAttribute('aria-label'), el.title].join(' ')))) {
        // O singură aprobare umană, legată de butonul original.
        if (a.confirmat !== true) { cerut = { t: Date.now(), el, label: it.label }; return 'Necesită confirmare: vrei să apăs „' + it.label + '”? Întreabă utilizatorul și repetă cu confirmat:true după ce spune „da”.'; }
        const daRecent = cerut?.aprobat && cerut.el === el && cerut.label === it.label && Date.now() - cerut.t < 120e3;
        cerut = null;
        if (!daRecent) {
          window.MZVoce?.compact?.(true);
          dialogActiv = true;
          let ok;
          try { ok = await confirmBox('Asistentul vrea să apese', '„' + it.label + '” în ' + (topApp()?.app?.name || 'ecranul de start') + '. Permiți?', 'apasă'); }
          finally { dialogActiv = false; }
          if (!ok) return 'Utilizatorul a refuzat: nu am apăsat „' + it.label + '”.';
        }
      }
      const before = snap();
      await lumineaza(el);
      if (!el.isConnected || eticheta(el) !== it.label || !vizibil(el)) return 'Elementul s-a schimbat. Verifică din nou ecranul.';
      clickReal(el);
      await sleep(450);
      const after = snap();
      return 'Am apăsat „' + it.label + '”. ' + schimbari(before, after);
    });

  def('scrie', 'Scrie text într-un câmp de pe ecran (ref din `ecran`, sau `text` = eticheta câmpului). `enter:true` apasă și Enter (căutare, trimitere). Înlocuiește valoarea existentă.',
    { ref: { type: 'string' }, text: { type: 'string', description: 'eticheta câmpului, dacă nu ai ref' }, valoare: { type: 'string', req: 1 }, enter: { type: 'boolean' } },
    async a => {
      compact();
      const g = gasesteRef(a, true); if (g.err) return g.err;
      const { it } = g, el = it.el; let v = String(a.valoare ?? '');
      if (!isField(el) && el.tagName !== 'SELECT') return 'Eroare: „' + it.label + '” nu e un câmp de scris.';
      if (el.disabled || el.readOnly) return 'Eroare: câmpul „' + it.label + '” e dezactivat.';
      const before = snap();
      await lumineaza(el); el.focus();
      if (el.tagName === 'SELECT') {
        const o = [...el.options].find(x => norm(x.textContent) === norm(v) || norm(x.value) === norm(v)) || [...el.options].find(x => norm(x.textContent).includes(norm(v)));
        if (!o) return 'Eroare: lista nu are „' + v + '”. Opțiuni: ' + [...el.options].map(x => x.textContent.trim()).slice(0, 15).join(', ');
        el.value = o.value;
      } else if (el.isContentEditable) { el.textContent = v; }
      else { const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set; set.call(el, v); }
      el.dispatchEvent(new (typeof InputEvent === 'function' ? InputEvent : Event)('input', { bubbles: true, inputType: 'insertText', data: v }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      if (a.enter) {
        const k = t => new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
        const kd = k('keydown'); el.dispatchEvent(kd); el.dispatchEvent(k('keypress')); el.dispatchEvent(k('keyup'));
        if (!kd.defaultPrevented && el.form?.requestSubmit) { try { el.form.requestSubmit(); } catch { /* fără submit */ } }
      }
      await sleep(a.enter ? 700 : 250);
      return 'Am scris „' + cut(v, 60) + '” în „' + it.label + '”' + (a.enter ? ' și am apăsat Enter' : '') + '. ' + schimbari(before, snap());
    });

  def('deruleaza', 'Derulează conținutul aplicației din față în sus/jos (liste lungi, pagini). Apoi vezi noile elemente.',
    { directie: { type: 'string', enum: ['jos', 'sus'], req: 1 }, cat: { type: 'string', enum: ['putin', 'mult'] } },
    async a => {
      compact();
      const sc = scopeInfo(); let best = null, ba = 0;
      for (const el of [sc.el, ...sc.el.querySelectorAll('*')]) {
        if (el.scrollHeight <= el.clientHeight + 20 || el.closest(SISTEM)) continue;
        const oy = getComputedStyle(el).overflowY; if (!/auto|scroll/.test(oy) && el !== document.scrollingElement) continue;
        const r = el.getBoundingClientRect(); const ar = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
        if (ar > ba) { ba = ar; best = el; }
      }
      if (!best) return 'Nu e nimic de derulat aici.';
      const before = snap(), y0 = best.scrollTop, d = Math.round(best.clientHeight * (a.cat === 'mult' ? 2 : a.cat === 'putin' ? 0.4 : 0.8)) * (a.directie === 'sus' ? -1 : 1);
      best.scrollBy({ top: d, ...instant() });
      await sleep(350);
      const capat = a.directie === 'sus' ? best.scrollTop <= 1 : best.scrollTop + best.clientHeight >= best.scrollHeight - 2;
      if (Math.abs(best.scrollTop - y0) < 2) return 'Sunt deja la ' + (a.directie === 'sus' ? 'început' : 'sfârșit') + '; nu mai am cât derula.';
      return 'Am derulat ' + (a.directie === 'sus' ? 'în sus' : 'în jos') + (capat ? ' (am ajuns la ' + (a.directie === 'sus' ? 'început' : 'sfârșit') + ')' : '') + '. ' + schimbari(before, snap());
    });

  def('inapoi', 'Echivalentul gestului „înapoi”: închide dialogul / stratul / aplicația din față și revine la ce era înainte.', {},
    async () => {
      compact();
      const before = snap(); const n = typeof stack !== 'undefined' ? stack.length : 1;
      if (!n) return 'Sunt deja pe ecranul de start; nu am încotro să merg înapoi.';
      history.back(); await sleep(600);
      return 'Am dat înapoi. ' + schimbari(before, snap());
    });

  def('bifeaza', 'Bifează sau debifează o bifă/un comutator (ref sau text). valoare:true = pornit/bifat.',
    { ref: { type: 'string' }, text: { type: 'string' }, valoare: { type: 'boolean', req: 1 }, confirmat: { type: 'boolean' } },
    async a => {
      const g = gasesteRef(a); if (g.err) return g.err;
      if (!/bifă|comutator|opțiune/.test(g.it.tip)) return 'Eroare: „' + g.it.label + '” nu e bifă sau comutator.';
      const vrut = a.valoare !== false, acum = /bifat|pornit|aleasă/.test(g.it.st.join(' ')) && !/nebifat|nealeasă/.test(g.it.st.join(' '));
      if (vrut === acum) return '„' + g.it.label + '” e deja ' + (vrut ? 'pornit' : 'oprit') + '.';
      return window.MZActions.run('apasa', { ref: a.ref || g.it.el.getAttribute('data-mzref'), confirmat: a.confirmat });
    });

  // ---------- execuția cererilor de la server ----------
  const done = new Set();
  async function handle(j) {
    if (!j || !j.id || done.has(j.id)) return; done.add(j.id);
    if (j.ts && Date.now() - j.ts > 30000) return; // cerere veche (reluare)
    let claim; try { claim = await api('/asistent/preia', { json: { id: j.id } }); } catch { return; }
    if (!claim.ok) return; // altă filă o face
    const act = A[j.action]; let out;
    try { out = dialogActiv ? 'Aștept confirmarea utilizatorului.' : act ? String(await act.run(j.args || {})) : 'Eroare: acțiunea „' + j.action + '” nu există pe telefon.'; }
    catch (e) { out = 'Eroare: ' + (e.message || e); }
    api('/asistent/rezultat', { json: { id: j.id, result: out.slice(0, 8000) } }).catch(() => {});
  }
  const list = () => Object.entries(A).map(([name, a]) => ({ name, desc: a.desc, params: a.params }));

  const run = async (name, args) => { const x = A[name]; if (!x) return 'Eroare: acțiunea „' + name + '” nu există.'; try { return String(await x.run(args || {})); } catch (e) { return 'Eroare: ' + (e.message || e); } };
  window.MZActions = { list, handle, context, add: def, run, raspuns };
})();
