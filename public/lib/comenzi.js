'use strict';
// Comenzi rapide, recunoscute direct pe telefon (fără model AI): ora, data, alarme, minutar, muzică, notițe.
// window.MZFast(text) → null sau { label, run: async () => răspuns de spus }.
// Tot ce nu e sigur merge la asistent; aici doar frazele clare.
(() => {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ţ]/g, 't').replace(/[ş]/g, 's')
    .replace(/[„”"!?.,;…]+/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- numere în cuvinte ----------
  const W = { zero: 0, unu: 1, una: 1, un: 1, o: 1, doi: 2, doua: 2, trei: 3, patru: 4, cinci: 5, sase: 6, sapte: 7, opt: 8, noua: 9, zece: 10,
    unsprezece: 11, unspe: 11, doisprezece: 12, douasprezece: 12, doispe: 12, douaspe: 12, treisprezece: 13, treispe: 13, paisprezece: 14, paispe: 14,
    cincisprezece: 15, cinspe: 15, saisprezece: 16, saispe: 16, saptesprezece: 17, saptespe: 17, optsprezece: 18, optspe: 18, optispe: 18,
    nouasprezece: 19, nouaspe: 19, douazeci: 20, treizeci: 30, patruzeci: 40, cincizeci: 50 };
  // citește un număr de la poziția i (cifre sau cuvinte, „douăzeci și cinci”)
  function num(t, i) {
    const w = t[i]; if (w == null) return null;
    if (/^\d{1,4}$/.test(w)) return [+w, i + 1];
    if (!(w in W)) return null;
    let v = W[w], j = i + 1;
    if (v >= 20 && v % 10 === 0 && t[j] === 'si' && t[j + 1] in W && W[t[j + 1]] < 10 && W[t[j + 1]] > 0) { v += W[t[j + 1]]; j += 2; }
    return [v, j];
  }

  // ---------- ora: „7:30”, „șapte și jumătate”, „opt fără un sfert”, „10 seara” ----------
  function parseTime(s) {
    s = norm(s);
    let h = null, m = 0;
    const d = s.match(/\b(\d{1,2})[:.h](\d{2})\b/);
    if (d) { h = +d[1]; m = +d[2]; }
    else {
      const t = s.replace(/-/g, ' ').split(' ');
      for (let i = 0; i < t.length && h == null; i++) {
        if (!['la', 'pe', 'pentru', 'ora', 'orele'].includes(t[i])) continue;
        let k = i + 1; if (t[k] === 'ora' || t[k] === 'orele') k++;
        const a = num(t, k); if (!a || a[0] > 24) continue;
        h = a[0]; k = a[1];
        if (t[k] === 'si') {
          if (t[k + 1] === 'jumatate') m = 30;
          else if (t[k + 1] === 'un' && t[k + 2] === 'sfert') m = 15;
          else { const b = num(t, k + 1); if (b && b[0] < 60) m = b[0]; }
        } else if (t[k] === 'fara') {
          let x = null; if (t[k + 1] === 'un' && t[k + 2] === 'sfert') x = 15; else { const b = num(t, k + 1); if (b && b[0] < 60) x = b[0]; }
          if (x != null) { h = (h + 23) % 24; m = 60 - x; }
        } else { const b = num(t, k); if (b && b[0] < 60 && /^\d/.test(t[k])) m = b[0]; }
      }
    }
    if (h == null || h > 24 || m > 59) return null;
    if (h === 24) h = 0;
    if (h < 12 && /\b(seara|dupa ?amiaza|dupa masa|dupa pranz)\b/.test(s)) h += 12;
    else if (h < 5 && /\bnoaptea\b/.test(s)) { /* rămâne */ }
    else if (h === 12 && /\bnoaptea\b/.test(s)) h = 0;
    return { h, m };
  }
  // durată: „10 minute”, „un minut și jumătate”, „o oră”, „jumătate de oră”, „90 de secunde”
  function parseDur(s) {
    s = norm(s).replace(/-/g, ' ');
    if (/\bjumatate de ora\b/.test(s)) return 1800;
    if (/\bun sfert de ora\b/.test(s)) return 900;
    const t = s.split(' ');
    let tot = 0, any = false;
    for (let i = 0; i < t.length; i++) {
      const a = num(t, i); if (!a) continue;
      let k = a[1]; if (t[k] === 'de') k++;
      const u = t[k] || '';
      let mul = /^(ore|ora|oră)$/.test(u) ? 3600 : /^(minute|minut|min)$/.test(u) ? 60 : /^(secunde|secunda|sec)$/.test(u) ? 1 : 0;
      if (!mul) continue;
      let v = a[0] * mul; any = true;
      if (t[k + 1] === 'si' && t[k + 2] === 'jumatate') { v += mul / 2; k += 2; }
      tot += v; i = k;
    }
    return any && tot > 0 ? Math.round(tot) : null;
  }

  // ---------- rostire firească a orelor și numerelor ----------
  const F = ['zero', 'unu', 'două', 'trei', 'patru', 'cinci', 'șase', 'șapte', 'opt', 'nouă', 'zece', 'unsprezece', 'douăsprezece', 'treisprezece', 'paisprezece', 'cincisprezece', 'șaisprezece', 'șaptesprezece', 'optsprezece', 'nouăsprezece'];
  const nr = n => n < 20 ? F[n] : ['', '', 'douăzeci', 'treizeci', 'patruzeci', 'cincizeci'][Math.floor(n / 10)] + (n % 10 ? ' și ' + F[n % 10] : '');
  // „ora nouă și un sfert seara”, nu „ora douăzeci și unu și cincisprezece”
  const oraText = (h, m) => {
    if (h === 0 && !m) return 'miezul nopții';
    const h12 = h % 12 || 12, part = h === 0 ? ' noaptea' : h >= 18 ? ' seara' : h >= 13 ? ' după-amiaza' : h < 5 ? ' noaptea' : '';
    const hs = h12 === 12 && h === 12 ? 'douăsprezece' : nr(h12);
    return 'ora ' + hs + (m ? ' și ' + (m === 30 ? 'jumătate' : m === 15 ? 'un sfert' : nr(m)) : '') + part;
  };
  const durText = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; const p = []; if (h) p.push(h === 1 ? 'o oră' : nr(h) + (h >= 20 ? ' de ore' : ' ore')); if (m) p.push(m === 1 ? 'un minut' : nr(m) + (m >= 20 ? ' de minute' : ' minute')); if (x) p.push(x === 1 ? 'o secundă' : nr(x) + (x >= 20 ? ' de secunde' : ' secunde')); return p.join(' și '); };
  const pad = n => String(n).padStart(2, '0');

  const act = async (name, args) => { const a = window.MZActions; if (!a) throw new Error('acțiunile nu sunt încărcate'); return a.run(name, args); };
  const ok = s => !/^Eroare/.test(s);

  function match(text) {
    let s = norm(text).replace(/^(hei |hey |asistentule |te rog |poti sa |poti |vreau sa |as vrea sa )+/, '').replace(/( te rog| multumesc)$/, '').trim();
    if (!s || s.split(' ').length > 18) return null;
    // ora / data
    if (/^(cat|ce) (e |este )?(ora|ceasul)$|^ce ora (e|este)( acum)?$|^cat e ceasul acum$|^(spune-mi |zi-mi )?(cat e )?ora( exacta)?$/.test(s))
      return { label: 'ora', run: async () => { const d = new Date(); return 'E ' + oraText(d.getHours(), d.getMinutes()) + '.'; } };
    if (/^(ce zi|in ce zi|a cata|ce data) (e|este|suntem|avem)( azi| astazi)?$|^ce zi e azi$/.test(s))
      return { label: 'data', run: async () => { const d = new Date(); return 'Azi e ' + d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }) + '.'; } };
    // minutar: „pune un minutar de 10 minute”, „anunță-mă în 5 minute”
    if (/\b(minutar|temporizator|timer)\b/.test(s) || /^(anunta|trezeste|suna|striga)( ?-?ma| ma)? in /.test(s)) {
      if (/\b(opreste|anuleaza|stop)\b/.test(s)) return { label: 'oprește minutarul', run: async () => (await act('minutar', { secunde: 0 }), 'Am oprit minutarul.') };
      const sec = parseDur(s); if (!sec) return null;
      return { label: 'minutar ' + durText(sec), run: async () => { const r = await act('minutar', { secunde: sec }); return ok(r) ? 'Am pornit minutarul pentru ' + durText(sec) + '.' : r; } };
    }
    // alarmă
    if (/\b(alarma|alarmele|desteapta|trezeste)\b/.test(s) && !/\b(sterge|anuleaza|opreste|ce alarme|care|cate)\b/.test(s)) {
      if (/\bin \S+ (de )?(minute|ore|ora|minut)\b/.test(s)) { const sec = parseDur(s); if (sec) return { label: 'minutar', run: async () => { const r = await act('minutar', { secunde: sec }); return ok(r) ? 'Sun în ' + durText(sec) + '.' : r; } }; }
      const t = parseTime(s); if (!t) return null;
      const zile = /\b(in fiecare zi|zilnic|in toate zilele)\b/.test(s) ? [0, 1, 2, 3, 4, 5, 6] : /\b(zilele lucratoare|de luni pana vineri|in timpul saptamanii)\b/.test(s) ? [1, 2, 3, 4, 5] : /\b(weekend|week-end)\b/.test(s) ? [0, 6] : [];
      if (!zile.length && /\b(luni|marti|miercuri|joi|vineri|sambata|duminica)\b/.test(s) && !/\bmaine\b/.test(s)) return null; // zile anume: lasă asistentul
      return { label: 'alarmă ' + pad(t.h) + ':' + pad(t.m), run: async () => { const r = await act('alarma', { ora: pad(t.h) + ':' + pad(t.m), zile }); return ok(r) ? 'Am pus alarma la ' + oraText(t.h, t.m) + (zile.length === 7 ? ', în fiecare zi' : zile.length === 5 ? ', în zilele lucrătoare' : zile.length === 2 ? ', în weekend' : '') + '.' : r; } };
    }
    // muzică
    if (/^(pune |da |)?(pe )?pauza( la muzica| muzica)?$|^(opreste|stop|opreste-o)( muzica| melodia| piesa)?$/.test(s) && (/(muzica|melodia|piesa|pauza)/.test(s) || s === 'stop'))
      return { label: 'pauză', run: async () => (await act('muzica', { comanda: 'pauza' }), 'Gata.') };
    if (/^(continua|reia|porneste) (muzica|melodia|redarea)$|^continua$/.test(s))
      return { label: 'continuă muzica', run: async () => { const r = await act('muzica', { comanda: 'continua' }); return /Nimic/.test(r) ? r : 'Gata.'; } };
    if (/^(urmatoarea|melodia urmatoare|piesa urmatoare|urmatoarea (melodie|piesa)|da mai departe|sari peste( asta| melodia asta)?|next)$/.test(s))
      return { label: 'următoarea', run: async () => (await act('muzica', { comanda: 'urmatoarea' })).replace(/^Acum: /, 'Acum: ') };
    if (/^(anterioara|melodia anterioara|piesa anterioara|(inapoi|da inapoi) la (melodia|piesa) (anterioara|de dinainte))$/.test(s))
      return { label: 'anterioara', run: async () => act('muzica', { comanda: 'anterioara' }) };
    if (/^(ce (melodie|piesa|cantec) (e|este|canta|asta)( asta| acum)?|ce canta( acum)?)$/.test(s))
      return { label: 'ce cântă', run: async () => act('muzica', { comanda: 'ce_canta' }) };
    let mm = norm(text).match(/^(?:te rog )?(?:pune|da|porneste|reda|canta)(?:-mi)? (?:niste |ceva |un pic de )?(?:muzica|melodii|piese|cantece)(?: (?:de la|de|cu|din))? ?(.*)$/);
    if (mm && /\b(mai tare|mai incet|volum|mai sus|mai jos|mai repede)\b/.test(mm[1])) mm = null;
    if (mm) {
      const q = mm[1].replace(/\b(te rog|aleatoriu|la intamplare)\b/g, '').trim();
      return { label: 'muzică' + (q ? ': ' + q : ''), run: async () => { const r = await act('muzica', q ? { comanda: 'reda', cauta: q } : { comanda: 'reda' }); return /^Redau/.test(r) ? (q ? 'Pun ' + q + '.' : 'Pun muzică.') : r; } };
    }
    // notiță: păstrăm textul original (cu diacritice)
    const nm = String(text).trim().match(/^(?:te rog,? )?(?:notează(?:-mi)?|noteaza(?:-mi)?|scrie(?:-mi)? (?:o notiță|o notita|într-o notiță)|fă(?:-mi)? o notiță|fa-mi o notita|adaugă o notiță|adauga o notita)(?:\s+(?:că|ca|să|sa))?[:,]?\s+(.{2,})$/i);
    if (nm) { const body = nm[1].trim().replace(/[.]$/, ''); const t = body[0].toUpperCase() + body.slice(1);
      return { label: 'notiță', run: async () => { const r = await act('notita', { text: t }); return ok(r) ? 'Am notat.' : r; } }; }
    return null;
  }

  window.MZFast = match;
  window.MZFast.parseTime = parseTime; window.MZFast.parseDur = parseDur; window.MZFast.oraText = oraText;
})();
