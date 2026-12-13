// Dialoguri și panouri pentru aplicația Tabel (fișiere, sortare, căutare, formatare condiționată, validare, pivot, grafice, nume, fx)
(() => {
  'use strict';

  function fld(label, inputEl) {
    return h('div', {}, h('label', {}, label), inputEl);
  }

  // ---------- Browser de fișiere Mozaic ----------
  async function openFileDialog(onPick) {
    let curPath = '/Documents/Tabele';
    // Creează folderul implicit la nevoie (fără eroare dacă există)
    await api('/mkdir', { json: { path: curPath } }).catch(() => {});

    return dialog((box, close) => {
      const titleEl = h('h3', {}, 'deschide tabel');
      const pathLine = h('div', { class: 'sub', style: { fontSize: '12px' } }, curPath);
      const listEl = h('div', { class: 'tb-dlg' });

      const load = async dir => {
        curPath = dir;
        pathLine.textContent = dir;
        listEl.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
        let items = [];
        try {
          const r = await api('/ls?path=' + encodeURIComponent(dir));
          items = r.items || [];
          curPath = r.path || dir;
          pathLine.textContent = curPath;
        } catch {
          if (dir !== '/Documents') return load('/Documents');
          items = [];
        }
        const nodes = [];
        if (curPath !== '/' && curPath !== '') {
          const up = curPath.replace(/\/[^/]+\/?$/, '') || '/';
          nodes.push(h('button', { class: 'item', onclick: () => load(up) },
            h('span', { class: 'sq alt', html: ic('back', '') }),
            h('span', { class: 'tx' }, h('div', { class: 't1' }, '.. (înapoi)'), h('div', { class: 't2' }, up))));
        }
        for (const it of items) {
          if (!it.dir && !/\.(xlsx|xls|ods|csv)$/i.test(it.name)) continue;
          const full = (curPath === '/' ? '' : curPath) + '/' + it.name;
          nodes.push(h('button', { class: 'item', onclick: () => {
            if (it.dir) load(full);
            else { close(); onPick(full, it.name); }
          } },
          h('span', { class: 'sq' + (it.dir ? ' alt' : ''), html: ic(it.dir ? 'folder' : 'tabel', '') }),
          h('span', { class: 'tx' },
            h('div', { class: 't1' }, it.name),
            h('div', { class: 't2' }, it.dir ? 'dosar' : Math.round((it.size || 0) / 1024) + ' KB'))));
        }
        if (!nodes.length) nodes.push(h('p', { class: 'sub' }, 'Niciun fișier .xlsx, .ods sau .csv în acest dosar.'));
        listEl.replaceChildren(...nodes);
        window.anim?.stagger?.(listEl);
      };

      const recent = window.TabelIO.getRecentFiles();
      const recBtn = recent.length ? h('button', { class: 'btn', onclick: () => {
        listEl.replaceChildren(...recent.map(r => h('button', { class: 'item', onclick: () => { close(); onPick(r.path, r.name); } },
          h('span', { class: 'sq', html: ic('tabel', '') }),
          h('span', { class: 'tx' }, h('div', { class: 't1' }, r.name), h('div', { class: 't2' }, r.path)))));
      } }, 'recente') : null;

      box.append(titleEl, pathLine, listEl, h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => load('/Documents') }, '/Documents'),
        recBtn,
        h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
      load(curPath);
    });
  }

  async function saveAsDialog(currentPath, currentName, onSave) {
    const defDir = currentPath ? currentPath.replace(/\/[^/]+$/, '') : '/Documents/Tabele';
    return dialog((box, close) => {
      const dirIn = h('input', { class: 'field', value: defDir || '/Documents/Tabele' });
      const nameIn = h('input', { class: 'field', value: currentName || 'Tabel.xlsx' });
      const fmtSel = h('select', { class: 'field' },
        h('option', { value: 'xlsx' }, 'Excel (.xlsx)'),
        h('option', { value: 'ods' }, 'OpenDocument (.ods)'),
        h('option', { value: 'csv' }, 'CSV (.csv)'));
      const mExt = /\.(xlsx|ods|csv)$/i.exec(currentName || '');
      if (mExt) fmtSel.value = mExt[1].toLowerCase();

      box.append(h('h3', {}, 'salvează ca'),
        h('div', { class: 'tb-dlg' },
          fld('dosar pe server', dirIn),
          fld('nume fișier', nameIn),
          fld('format', fmtSel)),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            let nm = nameIn.value.trim() || 'Tabel';
            const ext = fmtSel.value;
            nm = nm.replace(/\.(xlsx|xls|ods|csv)$/i, '') + '.' + ext;
            const d = (dirIn.value.trim() || '/Documents/Tabele').replace(/\/+$/, '');
            close();
            onSave(d + '/' + nm, nm, ext);
          } }, 'salvează'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Sortare multi-coloană ----------
  function sortDialog(wb, s, sel, onDone) {
    const Model = window.TabelModel;
    const b = wb.getSheetUsedBounds(s);
    const useSel = sel.r2 > sel.r1 || sel.c2 > sel.c1;
    const range = useSel ? { r1: sel.r1, c1: sel.c1, r2: sel.r2, c2: sel.c2 } : { r1: 0, c1: 0, r2: b.maxR, c2: b.maxC };
    const cols = [];
    for (let c = range.c1; c <= range.c2; c++) {
      const hdr = wb.getCellDisplay(s, range.r1, c);
      cols.push({ c, label: Model.colToName(c) + (hdr ? ' (' + hdr.slice(0, 18) + ')' : '') });
    }
    if (!cols.length) return toast('Nicio coloană de sortat');

    dialog((box, close) => {
      let hasHeader = true;
      const hdrCb = h('input', { type: 'checkbox', checked: 'checked', onchange: e => { hasHeader = e.target.checked; } });
      const specs = [{ col: sel.c, dir: 'asc' }];
      const rowsEl = h('div', { class: 'tb-dlg' });

      const drawRows = () => {
        rowsEl.replaceChildren(...specs.map((sp, i) => {
          const cSel = h('select', { class: 'field', onchange: e => { sp.col = +e.target.value; } },
            ...cols.map(x => h('option', { value: String(x.c), selected: x.c === sp.col }, x.label)));
          const dSel = h('select', { class: 'field', onchange: e => { sp.dir = e.target.value; } },
            h('option', { value: 'asc', selected: sp.dir === 'asc' }, 'A → Z (crescător)'),
            h('option', { value: 'desc', selected: sp.dir === 'desc' }, 'Z → A (descrescător)'));
          return h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '6px', alignItems: 'center' } },
            cSel, dSel,
            specs.length > 1 ? h('button', { class: 'btn', style: { minWidth: '40px', padding: '6px' }, onclick: () => { specs.splice(i, 1); drawRows(); } }, '×') : null);
        }));
      };
      drawRows();

      box.append(h('h3', {}, 'sortare'),
        h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' } }, hdrCb, 'Primul rând conține antetul'),
        rowsEl,
        h('button', { class: 'btn', onclick: () => { specs.push({ col: cols[0].c, dir: 'asc' }); drawRows(); } }, '+ adaugă nivel'),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            const sortRg = { ...range, r1: hasHeader ? range.r1 + 1 : range.r1 };
            wb.sortRange(s, sortRg, specs);
            close();
            onDone();
          } }, 'sortează'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Căutare și înlocuire ----------
  function findReplaceDialog(wb, getSheetIdx, onJump, onDone) {
    const Model = window.TabelModel;
    dialog((box, close) => {
      const qIn = h('input', { class: 'field', placeholder: 'caută text sau formulă…' });
      const rIn = h('input', { class: 'field', placeholder: 'înlocuiește cu…' });
      const allSh = h('input', { type: 'checkbox' });
      const inFrm = h('input', { type: 'checkbox', checked: 'checked' });
      const resEl = h('div', { class: 'sub', style: { fontSize: '13px', maxHeight: '140px', overflowY: 'auto' } });
      let hits = [], idx = -1;

      const doFind = () => {
        hits = wb.findAll(qIn.value, { allSheets: allSh.checked, inFormulas: inFrm.checked, sheetIdx: getSheetIdx() });
        idx = hits.length ? 0 : -1;
        if (!hits.length) { resEl.textContent = 'Niciun rezultat.'; return; }
        resEl.replaceChildren(...hits.slice(0, 30).map((ht, i) =>
          h('button', { class: 'sheet-it', style: { fontSize: '14px', padding: '4px 0' }, onclick: () => onJump(ht) },
            `${ht.sheetName}!${Model.addrToStr(ht.r, ht.c)}: ${ht.display || ht.raw}`)));
        onJump(hits[0]);
      };

      box.append(h('h3', {}, 'căutare și înlocuire'),
        h('div', { class: 'tb-dlg' },
          fld('caută', qIn),
          fld('înlocuiește cu', rIn),
          h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, allSh, 'în tot fișierul (toate foile)'),
          h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, inFrm, 'inclusiv în formule'),
          resEl),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: doFind }, 'caută'),
          h('button', { class: 'btn', onclick: () => {
            if (!hits.length) return doFind();
            idx = (idx + 1) % hits.length;
            onJump(hits[idx]);
          } }, 'următorul'),
          h('button', { class: 'btn acc', onclick: () => {
            const cnt = wb.replaceAll(qIn.value, rIn.value, { allSheets: allSh.checked, inFormulas: inFrm.checked, sheetIdx: getSheetIdx() });
            toast(`Înlocuit în ${cnt} celule`);
            onDone();
            doFind();
          } }, 'înlocuiește tot'),
          h('button', { class: 'btn', onclick: () => close() }, 'închide')));
      setTimeout(() => qIn.focus(), 60);
    });
  }

  // ---------- Formatare condiționată ----------
  function condFormatDialog(wb, s, sel, onDone) {
    const Model = window.TabelModel;
    const sh = wb.sheets[s];
    const rgStr = Model.formatRange(sel.r1, sel.c1, sel.r2, sel.c2);
    dialog((box, close) => {
      const rangeIn = h('input', { class: 'field', value: rgStr });
      const typeSel = h('select', { class: 'field' },
        h('option', { value: 'gt' }, 'Mai mare decât (>)'),
        h('option', { value: 'lt' }, 'Mai mic decât (<)'),
        h('option', { value: 'between' }, 'Între două valori'),
        h('option', { value: 'eq' }, 'Egal cu (=)'),
        h('option', { value: 'contains' }, 'Text conține'),
        h('option', { value: 'dup' }, 'Valori duplicate'),
        h('option', { value: 'top' }, 'Top N valori'),
        h('option', { value: 'databar' }, 'Bare de date'),
        h('option', { value: 'colorscale' }, 'Scală de culori (roșu → verde)'));
      const v1In = h('input', { class: 'field', placeholder: 'valoare / N' });
      const v2In = h('input', { class: 'field', placeholder: 'a doua valoare (pt. Între)' });
      const bgSel = h('select', { class: 'field' },
        h('option', { value: '#7a1c1c' }, 'Roșu închis'),
        h('option', { value: '#1b5e20' }, 'Verde închis'),
        h('option', { value: '#7a5200' }, 'Galben / Chihlimbar'),
        h('option', { value: '#0d47a1' }, 'Albastru'));
      const listEl = h('div', { class: 'tb-dlg' });

      const drawList = () => {
        listEl.replaceChildren(...sh.condFormats.map((cf, i) =>
          h('div', { class: 'set-row', style: { fontSize: '14px', padding: '6px 0' } },
            h('span', {}, `${Model.formatRange(cf.range.r1, cf.range.c1, cf.range.r2, cf.range.c2)}: ${cf.type} ${cf.v1 ?? ''}`),
            h('button', { class: 'btn', style: { minWidth: '40px', padding: '4px 10px' }, onclick: () => { sh.condFormats.splice(i, 1); wb.dirty = true; drawList(); onDone(); } }, 'șterge'))));
      };
      drawList();

      box.append(h('h3', {}, 'formatare condiționată'),
        h('div', { class: 'tb-dlg' },
          fld('interval', rangeIn),
          fld('regulă', typeSel),
          fld('valoare 1 / N', v1In),
          fld('valoare 2 (opțional)', v2In),
          fld('evidențiere', bgSel),
          sh.condFormats.length ? h('div', { class: 'sub' }, 'Reguli active:') : null,
          listEl),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            const rg = Model.parseRange(rangeIn.value);
            if (!rg) return toast('Interval invalid');
            wb.pushUndo('Formatare condiționată');
            sh.condFormats.push({
              id: 'cf_' + Date.now(),
              range: { r1: rg.r1, c1: rg.c1, r2: rg.r2, c2: rg.c2 },
              type: typeSel.value,
              v1: v1In.value,
              v2: v2In.value,
              n: parseInt(v1In.value, 10) || 3,
              style: { bg: bgSel.value, fg: '#ffffff' },
            });
            close();
            onDone();
          } }, 'adaugă regulă'),
          h('button', { class: 'btn', onclick: () => close() }, 'închide')));
    });
  }

  // ---------- Validare date ----------
  function validationDialog(wb, s, sel, onDone) {
    const Model = window.TabelModel;
    const sh = wb.sheets[s];
    const cur = sh.validations[Model.key(sel.r, sel.c)] || {};
    dialog((box, close) => {
      const typeSel = h('select', { class: 'field' },
        h('option', { value: 'none' }, 'Fără validare'),
        h('option', { value: 'list', selected: cur.type === 'list' }, 'Listă derulantă'),
        h('option', { value: 'number', selected: cur.type === 'number' }, 'Număr între'),
        h('option', { value: 'date', selected: cur.type === 'date' }, 'Dată între'));
      const itemsIn = h('input', { class: 'field', value: (cur.items || []).join(', '), placeholder: 'ex: Da, Nu, În așteptare' });
      const minIn = h('input', { class: 'field', value: cur.min ?? '', placeholder: 'minim (ex: 0 sau 01.01.2026)' });
      const maxIn = h('input', { class: 'field', value: cur.max ?? '', placeholder: 'maxim (ex: 100 sau 31.12.2026)' });

      box.append(h('h3', {}, 'validare date'),
        h('div', { class: 'tb-dlg' },
          fld('tip regulă', typeSel),
          fld('valori listă (separate prin virgulă)', itemsIn),
          fld('minim', minIn),
          fld('maxim', maxIn)),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            wb.pushUndo('Validare date');
            for (let r = sel.r1; r <= sel.r2; r++) {
              for (let c = sel.c1; c <= sel.c2; c++) {
                const k = Model.key(r, c);
                if (typeSel.value === 'none') delete sh.validations[k];
                else if (typeSel.value === 'list') {
                  sh.validations[k] = { type: 'list', items: itemsIn.value.split(',').map(x => x.trim()).filter(Boolean) };
                } else {
                  sh.validations[k] = { type: typeSel.value, min: minIn.value.trim(), max: maxIn.value.trim() };
                }
              }
            }
            close();
            onDone();
          } }, 'aplică'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Tabel Pivot ----------
  function pivotDialog(wb, s, sel, onDone) {
    const Model = window.TabelModel;
    const b = wb.getSheetUsedBounds(s);
    const rg = (sel.r2 > sel.r1 && sel.c2 > sel.c1)
      ? { r1: sel.r1, c1: sel.c1, r2: sel.r2, c2: sel.c2 }
      : { r1: 0, c1: 0, r2: b.maxR, c2: b.maxC };
    if (rg.r2 <= rg.r1) return toast('Selectează un tabel cu antet și date');

    const cols = [];
    for (let c = rg.c1; c <= rg.c2; c++) {
      cols.push({ c, name: wb.getCellDisplay(s, rg.r1, c) || Model.colToName(c) });
    }
    dialog((box, close) => {
      const rowSel = h('select', { class: 'field' }, ...cols.map(x => h('option', { value: x.c }, x.name)));
      const colSel = h('select', { class: 'field' }, h('option', { value: '' }, '— fără coloane —'), ...cols.map(x => h('option', { value: x.c }, x.name)));
      const valSel = h('select', { class: 'field' }, ...cols.map((x, i) => h('option', { value: x.c, selected: i === cols.length - 1 }, x.name)));
      const aggSel = h('select', { class: 'field' },
        h('option', { value: 'sum' }, 'Sumă'),
        h('option', { value: 'count' }, 'Număr'),
        h('option', { value: 'avg' }, 'Medie'),
        h('option', { value: 'min' }, 'Minim'),
        h('option', { value: 'max' }, 'Maxim'));

      box.append(h('h3', {}, 'tabel pivot nou'),
        h('div', { class: 'tb-dlg' },
          fld('rânduri (grupare)', rowSel),
          fld('coloane (opțional)', colSel),
          fld('valori de calculat', valSel),
          fld('funcție', aggSel)),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            wb.buildPivot(s, rg, {
              rowCol: +rowSel.value,
              colCol: colSel.value === '' ? null : +colSel.value,
              valCol: +valSel.value,
              agg: aggSel.value,
            });
            close();
            onDone();
          } }, 'creează pivot'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Grafice ----------
  function chartDialog(wb, s, sel, existingChart, onDone) {
    const Model = window.TabelModel;
    const defRg = existingChart?.range || Model.formatRange(sel.r1, sel.c1, sel.r2, sel.c2);
    dialog((box, close) => {
      const titleIn = h('input', { class: 'field', value: existingChart?.title || 'Grafic' });
      const rangeIn = h('input', { class: 'field', value: defRg });
      const typeSel = h('select', { class: 'field' },
        h('option', { value: 'bar', selected: existingChart?.type === 'bar' }, 'Coloane verticale'),
        h('option', { value: 'barh', selected: existingChart?.type === 'barh' }, 'Bare orizontale'),
        h('option', { value: 'line', selected: existingChart?.type === 'line' }, 'Linii'),
        h('option', { value: 'area', selected: existingChart?.type === 'area' }, 'Arie'),
        h('option', { value: 'pie', selected: existingChart?.type === 'pie' }, 'Plăcintă'),
        h('option', { value: 'scatter', selected: existingChart?.type === 'scatter' }, 'Puncte'));

      box.append(h('h3', {}, existingChart ? 'editează grafic' : 'inserează grafic'),
        h('div', { class: 'tb-dlg' },
          fld('titlu', titleIn),
          fld('tip grafic', typeSel),
          fld('interval date (ex: A1:C10)', rangeIn)),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            if (!Model.parseRange(rangeIn.value)) return toast('Interval invalid');
            wb.pushUndo('Grafic');
            const sh = wb.sheets[s];
            if (existingChart) {
              existingChart.title = titleIn.value.trim() || 'Grafic';
              existingChart.type = typeSel.value;
              existingChart.range = rangeIn.value.trim();
            } else {
              sh.charts.push({
                id: 'ch_' + Date.now(),
                type: typeSel.value,
                title: titleIn.value.trim() || 'Grafic',
                range: rangeIn.value.trim(),
                x: 80 + (sh.charts.length % 4) * 30,
                y: 80 + (sh.charts.length % 4) * 30,
                w: 360,
                h: 240,
              });
            }
            close();
            onDone();
          } }, existingChart ? 'salvează' : 'inserează'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Manager de nume ----------
  function namesDialog(wb, s, sel, onDone) {
    const Model = window.TabelModel;
    dialog((box, close) => {
      const nmIn = h('input', { class: 'field', placeholder: 'ex: TVA sau Preturi' });
      const exIn = h('input', { class: 'field', value: `=${Model.quoteSheetName(wb.sheets[s].name)}!${Model.formatRange(sel.r1, sel.c1, sel.r2, sel.c2)}` });
      const listEl = h('div', { class: 'tb-dlg' });

      const draw = () => {
        const entries = Object.entries(wb.namedExprs || {});
        listEl.replaceChildren(...(entries.length ? entries.map(([nm, ex]) =>
          h('div', { class: 'set-row', style: { fontSize: '14px', padding: '6px 0' } },
            h('span', {}, h('b', {}, nm), ' → ', ex),
            h('button', { class: 'btn', style: { minWidth: '40px', padding: '4px 10px' }, onclick: () => { wb.removeNamedExpr(nm); draw(); onDone(); } }, 'șterge')))
          : [h('p', { class: 'sub' }, 'Niciun nume definit.')]));
      };
      draw();

      box.append(h('h3', {}, 'manager de nume'),
        h('div', { class: 'tb-dlg' }, fld('nume', nmIn), fld('formulă / referință', exIn), listEl),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            try { wb.addNamedExpr(nmIn.value, exIn.value); nmIn.value = ''; draw(); onDone(); }
            catch (e) { toast(e.message); }
          } }, 'adaugă'),
          h('button', { class: 'btn', onclick: () => close() }, 'închide')));
    });
  }

  // ---------- Browser funcții fx ----------
  function fxBrowserDialog(hf, onInsert) {
    const Funcs = window.TabelFuncs;
    const all = Funcs.getAllFunctions(hf);
    const cats = ['Toate', ...new Set(all.map(x => x.cat))];

    dialog((box, close) => {
      let activeCat = 'Toate';
      const qIn = h('input', { class: 'field', type: 'search', placeholder: 'caută funcție (ex: SUM, VLOOKUP, medie)…' });
      const catSel = h('select', { class: 'field', onchange: () => { activeCat = catSel.value; draw(); } },
        ...cats.map(c => h('option', { value: c }, c)));
      const listEl = h('div', { class: 'tb-dlg' });

      const draw = () => {
        const q = qIn.value.trim().toLowerCase();
        const filtered = all.filter(f =>
          (activeCat === 'Toate' || f.cat === activeCat) &&
          (!q || f.name.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q))
        ).slice(0, 60);
        listEl.replaceChildren(...filtered.map(f =>
          h('button', { class: 'item', onclick: () => { close(); onInsert(f.name + '('); } },
            h('span', { class: 'tx' },
              h('div', { class: 't1', style: { fontFamily: 'monospace' } }, f.syn),
              h('div', { class: 't2' }, `${f.cat} · ${f.desc}`)))));
      };
      qIn.oninput = draw;
      draw();

      box.append(h('h3', {}, 'inserează funcție (fx)'),
        h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 140px', gap: '6px' } }, qIn, catSel),
        listEl,
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Tipărire / Export PDF ----------
  function printDialog(wb, s) {
    dialog((box, close) => {
      let fit = true;
      const fitCb = h('input', { type: 'checkbox', checked: 'checked', onchange: e => { fit = e.target.checked; } });
      box.append(h('h3', {}, 'tipărire / export PDF'),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '15px' } }, fitCb, 'Ajustare la o pagină'),
        h('p', { class: 'sub' }, 'Se va deschide dialogul de tipărire al browserului. Alege „Salvare ca PDF” pentru export.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => {
            close();
            const html = window.TabelIO.buildPrintHtml(wb, s, fit);
            const iframe = h('iframe', { id: 'tb-print-frame', style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' } });
            document.body.append(iframe);
            iframe.contentDocument.open();
            iframe.contentDocument.write(html);
            iframe.contentDocument.close();
            setTimeout(() => {
              iframe.contentWindow.focus();
              iframe.contentWindow.print();
              setTimeout(() => iframe.remove(), 3000);
            }, 150);
          } }, 'tipărește / PDF'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  // ---------- Format număr personalizat & Culori ----------
  function numberFormatDialog(wb, s, sel, onDone) {
    const presets = [
      ['general', 'General'],
      ['#,##0.00', 'Număr (1.234,56)'],
      ['#,##0', 'Întreg cu mii (1.235)'],
      ['#,##0.00 "lei"', 'Monedă (1.234,56 lei)'],
      ['#,##0.00 "€"', 'Euro (1.234,56 €)'],
      ['0.00%', 'Procent (19,00%)'],
      ['dd.mm.yyyy', 'Dată (08.12.2026)'],
      ['hh:mm', 'Oră (14:30)'],
      ['0.00E+00', 'Științific (1,23E+03)'],
      ['@', 'Text'],
    ];
    const curFmt = wb.getCell(s, sel.r, sel.c)?.numFmt || 'general';
    dialog((box, close) => {
      const custIn = h('input', { class: 'field', value: curFmt, placeholder: 'ex: #,##0.00 sau dd.mm.yyyy' });
      box.append(h('h3', {}, 'format număr'),
        h('div', { class: 'tb-dlg' },
          ...presets.map(([code, lbl]) => h('button', { class: 'sheet-it', style: { fontSize: '16px', padding: '7px 0' }, onclick: () => {
            wb.setRangeNumFmt(s, sel, code); close(); onDone();
          } }, (curFmt === code ? '● ' : '') + lbl)),
          fld('format personalizat', custIn)),
        h('div', { class: 'row' },
          h('button', { class: 'btn acc', onclick: () => { wb.setRangeNumFmt(s, sel, custIn.value.trim() || 'general'); close(); onDone(); } }, 'aplică'),
          h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  function colorDialog(title, onPick) {
    const colors = [
      '', '#ffffff', '#000000', '#e51400', '#fa6800', '#f0a30a', '#60a917', '#008a00',
      '#00aba9', '#1ba1e2', '#0050ef', '#6a00ff', '#aa00ff', '#d80073', '#263238', '#37474f',
      '#ffcdd2', '#ffe0b2', '#fff9c4', '#c8e6c9', '#bbdefb', '#e1bee7', '#eceff1', '#424242',
    ];
    dialog((box, close) => {
      box.append(h('h3', {}, title),
        h('div', { class: 'tb-swatches' },
          ...colors.map(col => h('button', {
            class: 'tb-swatch',
            style: { background: col || 'repeating-linear-gradient(45deg,#444 0 4px,#222 4px 8px)' },
            title: col || 'Fără culoare',
            onclick: () => { close(); onPick(col || undefined); },
          }))),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  window.TabelDialogs = {
    openFileDialog,
    saveAsDialog,
    sortDialog,
    findReplaceDialog,
    condFormatDialog,
    validationDialog,
    pivotDialog,
    chartDialog,
    namesDialog,
    fxBrowserDialog,
    printDialog,
    numberFormatDialog,
    colorDialog,
  };
})();
