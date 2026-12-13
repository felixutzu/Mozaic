// Tabel — aplicație de foi de calcul în stil Excel pentru Mozaic (Desktop + Telefon + Asistent AI)
(() => {
  'use strict';

  Object.assign(P, {
    tabel: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    undo: P.undo || '<path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: P.redo || '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    spark: P.spark || '<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>',
  });

  const loadCss = href => {
    if (document.querySelector(`link[href="${href}"]`)) return;
    document.head.append(h('link', { rel: 'stylesheet', href }));
  };
  const loadScript = src => new Promise((resolve, reject) => {
    const ex = document.querySelector(`script[src="${src}"]`);
    if (ex && ex.dataset.loaded) return resolve();
    if (ex) { ex.addEventListener('load', resolve); ex.addEventListener('error', reject); return; }
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error('Nu s-a încărcat ' + src));
    document.head.append(s);
  });

  let depsPromise = null;
  async function ensureDeps() {
    if (depsPromise) return depsPromise;
    depsPromise = (async () => {
      loadCss('lib/tabel/tabel.css');
      await Promise.all([
        loadScript('vendor/hyperformula/hyperformula.full.min.js'),
        loadScript('vendor/xlsx/xlsx.full.min.js'),
        loadScript('lib/tabel/model.js'),
      ]);
      await Promise.all([
        loadScript('lib/tabel/io.js'),
        loadScript('lib/tabel/funcs.js'),
        loadScript('lib/tabel/charts.js'),
        loadScript('lib/tabel/ai.js'),
      ]);
      await Promise.all([
        loadScript('lib/tabel/grid.js'),
        loadScript('lib/tabel/dialogs.js'),
      ]);
    })();
    return depsPromise;
  }

  function formatAgo(ms) {
    if (!ms) return '';
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'acum';
    if (s < 3600) return `acum ${Math.floor(s / 60)} min`;
    if (s < 86400) return `acum ${Math.floor(s / 3600)} h`;
    return new Date(ms).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' });
  }

  function createAppUI(el, st) {
    const Model = window.TabelModel;
    const IO = window.TabelIO;
    const Funcs = window.TabelFuncs;
    const AI = window.TabelAI;
    const Dlg = window.TabelDialogs;
    const HF = window.HyperFormula.HyperFormula || window.HyperFormula;

    const wb = Model.createWorkbook(HF);
    st.wb = wb;

    let ribbonTab = 'Pornire';
    let saveDraftT = 0;
    let formulaSrc = null; // 'inline' | 'bar'
    let editingOrigin = null; // { sheetIdx, r, c }
    let refInsertSpan = null; // { start, end } în timpul clic-pe-celule pentru formulă
    let fnMatches = [];
    let fnSelIdx = 0;
    let aiBusy = false;
    let aiPollT = 0;

    // ---------- Topbar ----------
    const fnameBtn = h('button', { class: 'tb-fname', title: 'Redenumește fișierul', onclick: async () => {
      const nm = await ask('nume fișier', wb.fileName);
      if (!nm) return;
      wb.fileName = nm.endsWith('.xlsx') || nm.endsWith('.ods') || nm.endsWith('.csv') ? nm : nm + '.xlsx';
      if (wb.filePath) wb.filePath = wb.filePath.replace(/[^/]+$/, wb.fileName);
      wb.dirty = true;
      updateChrome();
    } }, wb.fileName);

    const saveInd = h('span', { class: 'tb-save-ind' }, h('i'), h('span', {}, 'salvat'));
    const undoBtn = h('button', { class: 'tb-ib', title: 'Anulează (Ctrl+Z)', html: ic('undo', ''), onclick: () => { if (wb.undo()) refreshUI(); } });
    const redoBtn = h('button', { class: 'tb-ib', title: 'Refă (Ctrl+Y)', html: ic('redo', ''), onclick: () => { if (wb.redo()) refreshUI(); } });
    const saveBtn = h('button', { class: 'tb-ib', title: 'Salvează (Ctrl+S)', html: ic('save', ''), onclick: () => saveWorkbook() });
    const openBtn = h('button', { class: 'tb-ib', title: 'Deschide', html: ic('folder', ''), onclick: () => Dlg.openFileDialog(openServerFile) });
    const printBtn = h('button', { class: 'tb-ib', title: 'Tipărire / PDF', html: ic('note', ''), onclick: () => Dlg.printDialog(wb, wb.activeSheet) });
    const aiToggleBtn = h('button', { class: 'tb-ib', title: 'Asistent AI', html: ic('spark', ''), onclick: () => toggleAI() }, h('span', {}, 'AI'));

    // pe telefon: butoanele care nu încap merg în meniul „…”
    for (const b of [openBtn, printBtn, aiToggleBtn]) b.classList.add('tb-opt');
    const moreBtn = h('button', { class: 'tb-ib tb-more', title: 'Mai multe', 'aria-label': 'mai multe comenzi', onclick: () => sheet('tabel', [
      { label: 'deschide', run: () => openBtn.click() },
      { label: 'tipărire / PDF', run: () => printBtn.click() },
      { label: 'asistent AI', run: () => aiToggleBtn.click() },
    ]) }, '…');
    const topbar = h('div', { class: 'tb-topbar' },
      h('span', { class: 'tb-brand' }, 'TABEL'),
      fnameBtn,
      saveInd,
      h('div', { class: 'tb-top-actions' }, undoBtn, redoBtn, saveBtn, openBtn, printBtn, aiToggleBtn, moreBtn));

    // ---------- Ribbon (Desktop) ----------
    const ribTabsEl = h('div', { class: 'tb-rib-tabs' });
    const ribBodyEl = h('div', { class: 'tb-rib-body' });
    const ribbonEl = h('div', { class: 'tb-ribbon' }, ribTabsEl, ribBodyEl);

    const tbtn = (lbl, fn, opts = {}) => h('button', { class: 'tb-tbtn' + (opts.on ? ' on' : ''), title: opts.title || lbl, onclick: fn }, lbl);

    function renderRibbon() {
      const tabs = ['Pornire', 'Inserare', 'Formule', 'Date', 'Vizualizare', 'AI'];
      ribTabsEl.replaceChildren(...tabs.map(t =>
        h('button', { class: ribbonTab === t ? 'on' : '', onclick: () => { ribbonTab = t; renderRibbon(); if (t === 'AI' && aiPanel.classList.contains('hidden')) toggleAI(true); } }, t)));

      const s = wb.activeSheet;
      const sel = grid.state.sel;
      const cell = wb.getCell(s, sel.r, sel.c);
      const cs = cell?.style || {};

      if (ribbonTab === 'Pornire') {
        const sizeSel = h('select', { class: 'tb-sel-in', onchange: e => { wb.setRangeStyle(s, sel, { size: +e.target.value || undefined }); refreshUI(); } },
          ...[11, 12, 13, 14, 16, 18, 22, 26].map(sz => h('option', { value: sz, selected: (cs.size || 13) === sz }, String(sz))));
        const fmtSel = h('select', { class: 'tb-sel-in', onchange: e => {
          if (e.target.value === '__custom') Dlg.numberFormatDialog(wb, s, sel, refreshUI);
          else { wb.setRangeNumFmt(s, sel, e.target.value); refreshUI(); }
        } },
          h('option', { value: 'general', selected: !cell?.numFmt }, 'General'),
          h('option', { value: '#,##0.00', selected: cell?.numFmt === '#,##0.00' }, 'Număr (1.234,56)'),
          h('option', { value: '#,##0.00 "lei"', selected: cell?.numFmt === '#,##0.00 "lei"' }, 'Monedă (lei)'),
          h('option', { value: '0.00%', selected: cell?.numFmt === '0.00%' }, 'Procent (%)'),
          h('option', { value: 'dd.mm.yyyy', selected: cell?.numFmt === 'dd.mm.yyyy' }, 'Dată'),
          h('option', { value: 'hh:mm', selected: cell?.numFmt === 'hh:mm' }, 'Oră'),
          h('option', { value: '@', selected: cell?.numFmt === '@' }, 'Text'),
          h('option', { value: '__custom' }, 'Personalizat…'));

        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('Copiază', () => doCopy()),
            tbtn('Taie', () => doCut()),
            tbtn('Lipește', () => doPaste('all')),
            tbtn('Doar valori', () => doPaste('values')),
            tbtn('Pensulă', () => startFormatPainter(), { on: !!grid.state.formatPainterSrc })),
          h('div', { class: 'tb-grp' },
            tbtn('B', () => { wb.setRangeStyle(s, sel, { bold: !cs.bold }); refreshUI(); }, { on: !!cs.bold, title: 'Îngroșat (Ctrl+B)' }),
            tbtn('I', () => { wb.setRangeStyle(s, sel, { italic: !cs.italic }); refreshUI(); }, { on: !!cs.italic, title: 'Cursiv (Ctrl+I)' }),
            tbtn('U', () => { wb.setRangeStyle(s, sel, { underline: !cs.underline }); refreshUI(); }, { on: !!cs.underline, title: 'Subliniat (Ctrl+U)' }),
            tbtn('S̶', () => { wb.setRangeStyle(s, sel, { strike: !cs.strike }); refreshUI(); }, { on: !!cs.strike, title: 'Tăiat' }),
            sizeSel,
            tbtn('A▾', () => Dlg.colorDialog('Culoare text', fg => { wb.setRangeStyle(s, sel, { fg }); refreshUI(); })),
            tbtn('Umplere', () => Dlg.colorDialog('Umplere celulă', bg => { wb.setRangeStyle(s, sel, { bg }); refreshUI(); })),
            tbtn('Borduri', () => cycleBorders())),
          h('div', { class: 'tb-grp' },
            tbtn('Stânga', () => { wb.setRangeStyle(s, sel, { align: 'left' }); refreshUI(); }, { on: cs.align === 'left' }),
            tbtn('Centru', () => { wb.setRangeStyle(s, sel, { align: 'center' }); refreshUI(); }, { on: cs.align === 'center' }),
            tbtn('Dreapta', () => { wb.setRangeStyle(s, sel, { align: 'right' }); refreshUI(); }, { on: cs.align === 'right' }),
            tbtn('Încadrare', () => { wb.setRangeStyle(s, sel, { wrap: !cs.wrap }); refreshUI(); }, { on: !!cs.wrap }),
            tbtn('Îmbină', () => toggleMerge())),
          h('div', { class: 'tb-grp' },
            fmtSel,
            tbtn('Condiționată', () => Dlg.condFormatDialog(wb, s, sel, refreshUI)),
            tbtn('Șterge format', () => { wb.clearRange(s, sel, 'formats'); refreshUI(); }))
        );
      } else if (ribbonTab === 'Inserare') {
        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('+ Rând', () => { wb.insertRows(s, sel.r, 1); refreshUI(); }),
            tbtn('+ Coloană', () => { wb.insertCols(s, sel.c, 1); refreshUI(); }),
            tbtn('− Rând', () => { wb.deleteRows(s, sel.r, 1); refreshUI(); }),
            tbtn('− Coloană', () => { wb.deleteCols(s, sel.c, 1); refreshUI(); })),
          h('div', { class: 'tb-grp' },
            tbtn('Grafic', () => Dlg.chartDialog(wb, s, sel, null, refreshUI)),
            tbtn('Tabel Pivot', () => Dlg.pivotDialog(wb, s, sel, refreshUI)),
            tbtn('Comentariu', () => editComment()),
            tbtn('+ Foaie nouă', () => { wb.addSheet(); refreshUI(); }))
        );
      } else if (ribbonTab === 'Formule') {
        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('fx Funcții', () => openFxBrowser()),
            tbtn('Σ Sumă automată (Alt+=)', () => doAutoSum()),
            tbtn('$ Comută ($)', () => toggleF4()),
            tbtn('Manager de nume', () => Dlg.namesDialog(wb, s, sel, refreshUI)))
        );
      } else if (ribbonTab === 'Date') {
        const sh = wb.sheets[s];
        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('Sortare A→Z', () => quickSort('asc')),
            tbtn('Sortare Z→A', () => quickSort('desc')),
            tbtn('Sortare avansată', () => Dlg.sortDialog(wb, s, sel, refreshUI)),
            tbtn('Filtru automat', () => toggleAutoFilter(), { on: !!sh.filter })),
          h('div', { class: 'tb-grp' },
            tbtn('Căutare / Înlocuire', () => openFindReplace()),
            tbtn('Validare date', () => Dlg.validationDialog(wb, s, sel, refreshUI)),
            tbtn('Elimină duplicate', () => doRemoveDuplicates()),
            tbtn('Text în coloane', () => doTextToCols()))
        );
      } else if (ribbonTab === 'Vizualizare') {
        const sh = wb.sheets[s];
        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('Îngheață panouri', () => toggleFreezeMenu()),
            tbtn('Îngheață rândul 1', () => { sh.frozenRows = sh.frozenRows ? 0 : 1; wb.dirty = true; refreshUI(); }, { on: sh.frozenRows > 0 }),
            tbtn('Îngheață coloana A', () => { sh.frozenCols = sh.frozenCols ? 0 : 1; wb.dirty = true; refreshUI(); }, { on: sh.frozenCols > 0 })),
          h('div', { class: 'tb-grp' },
            tbtn('Zoom −', () => { grid.setZoom(grid.state.zoom - 0.1); updateChrome(); }),
            tbtn(Math.round(grid.state.zoom * 100) + '%', () => { grid.setZoom(1); updateChrome(); }),
            tbtn('Zoom +', () => { grid.setZoom(grid.state.zoom + 0.1); updateChrome(); })),
          h('div', { class: 'tb-grp' },
            tbtn('Fișier nou', () => newWorkbook()),
            tbtn('Salvează ca…', () => Dlg.saveAsDialog(wb.filePath, wb.fileName, saveToPath)),
            tbtn('Tipărire / PDF', () => Dlg.printDialog(wb, s)))
        );
      } else if (ribbonTab === 'AI') {
        ribBodyEl.replaceChildren(
          h('div', { class: 'tb-grp' },
            tbtn('Deschide / Închide panou AI', () => toggleAI()),
            tbtn('Filtrează cu AI', () => { toggleAI(true); aiInput.value = 'arată-mi rândurile unde '; aiInput.focus(); }),
            tbtn('Scrie formulă cu AI', () => { toggleAI(true); aiInput.value = 'calculează '; aiInput.focus(); }),
            tbtn('Explică celula selectată', () => { toggleAI(true); sendAI(`Explică ce face celula ${Model.addrToStr(sel.r, sel.c)}`); }))
        );
      }
    }

    // ---------- Bara de formule + Autocomplete ----------
    const nameBox = h('input', {
      class: 'tb-namebox',
      value: 'A1',
      title: 'Adresă celulă / interval (Enter pentru salt)',
      onkeydown: e => {
        if (e.key === 'Enter') {
          const rg = Model.parseRange(nameBox.value);
          if (rg) {
            if (rg.sheet) {
              const si = wb.sheets.findIndex(x => x.name.toLowerCase() === rg.sheet.toLowerCase());
              if (si >= 0) wb.activeSheet = si;
            }
            grid.setSelection(rg.r1, rg.c1, rg.r2, rg.c2);
            grid.refreshAll();
            grid.focus();
          } else {
            toast('Adresă invalidă');
          }
        }
      },
    });
    const fxBtn = h('button', { class: 'tb-fx-btn', type: 'button', title: 'Inserează funcție', onclick: () => openFxBrowser() }, 'fx');
    const fInput = h('input', { class: 'tb-finput', placeholder: 'Valoare sau formulă (=SUM(A1:A10))', spellcheck: 'false', autocomplete: 'off' });
    const fnPop = h('div', { class: 'tb-fn-pop hidden' });
    const fbar = h('div', { class: 'tb-fbar' }, nameBox, fxBtn, fInput, fnPop);

    function getActiveEditorEl() {
      if (formulaSrc === 'inline' && !grid.inlineEditor.classList.contains('hidden')) return grid.inlineEditor;
      return fInput;
    }

    function updateFormulaHelper(val, elInput) {
      const s = String(val ?? '');
      if (!s.startsWith('=')) {
        fnPop.classList.add('hidden');
        qkeysBar.classList.toggle('on', isMobile() && document.activeElement === elInput);
        return;
      }
      qkeysBar.classList.toggle('on', isMobile());
      const ctx = Funcs.getFormulaContext(s, elInput.selectionStart ?? s.length);
      if (!ctx) { fnPop.classList.add('hidden'); return; }

      const all = Funcs.getAllFunctions(HF);
      if (ctx.prefix.length >= 1) {
        fnMatches = all.filter(f => f.name.startsWith(ctx.prefix)).slice(0, 12);
        if (fnMatches.length) {
          fnSelIdx = 0;
          fnPop.classList.remove('hidden');
          fnPop.replaceChildren(...fnMatches.map((f, idx) =>
            h('button', {
              class: 'tb-fn-item' + (idx === 0 ? ' on' : ''),
              onpointerdown: e => {
                e.preventDefault();
                acceptFunctionMatch(f, ctx, elInput);
              },
            }, h('span', { class: 'nm' }, f.syn), h('span', { class: 'ds' }, f.desc))));
          return;
        }
      }

      if (ctx.activeCall) {
        const info = all.find(f => f.name === ctx.activeCall.name);
        if (info) {
          const argNodes = [];
          const args = info.args || [];
          args.forEach((arg, idx) => {
            if (idx > 0) argNodes.push(', ');
            const isCur = idx === ctx.activeCall.argIdx || (idx === args.length - 1 && ctx.activeCall.argIdx >= args.length && arg === '...');
            argNodes.push(isCur ? h('span', { class: 'arg-on' }, arg) : arg);
          });
          fnPop.classList.remove('hidden');
          fnPop.replaceChildren(h('div', { class: 'tb-fn-hint' },
            h('b', {}, info.name), '(', ...argNodes, ')', h('div', { class: 'sub', style: { marginTop: '3px' } }, info.desc)));
          return;
        }
      }
      fnPop.classList.add('hidden');
    }

    function acceptFunctionMatch(fn, ctx, elInput) {
      const s = elInput.value;
      const before = s.slice(0, ctx.prefixStart);
      const after = s.slice(elInput.selectionStart ?? s.length);
      elInput.value = before + fn.name + '(' + after;
      const p = before.length + fn.name.length + 1;
      elInput.focus();
      elInput.setSelectionRange(p, p);
      if (elInput === fInput && grid.state.editing) grid.inlineEditor.value = elInput.value;
      if (elInput === grid.inlineEditor) fInput.value = elInput.value;
      updateFormulaHelper(elInput.value, elInput);
    }

    fInput.addEventListener('focus', () => {
      formulaSrc = 'bar';
      refInsertSpan = null;
      if (!editingOrigin) {
        const { r, c } = grid.state.sel;
        editingOrigin = { sheetIdx: wb.activeSheet, r, c };
      }
      if (!grid.state.editing) {
        const { r, c } = editingOrigin;
        const cell = wb.getCell(editingOrigin.sheetIdx, r, c);
        fInput.value = cell?.raw ?? '';
      }
      updateFormulaHelper(fInput.value, fInput);
    });
    fInput.addEventListener('input', () => {
      refInsertSpan = null;
      if (grid.state.editing) grid.inlineEditor.value = fInput.value;
      updateFormulaHelper(fInput.value, fInput);
    });
    fInput.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement !== fInput && document.activeElement !== grid.inlineEditor) {
          fnPop.classList.add('hidden');
          qkeysBar.classList.remove('on');
        }
      }, 180);
    });
    fInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const orig = editingOrigin || { sheetIdx: wb.activeSheet, r: grid.state.sel.r, c: grid.state.sel.c };
        commitCellEdit(orig.sheetIdx, orig.r, orig.c, fInput.value, e.shiftKey ? 'up' : 'down');
        grid.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        fnPop.classList.add('hidden');
        if (editingOrigin && editingOrigin.sheetIdx !== wb.activeSheet) {
          wb.activeSheet = editingOrigin.sheetIdx;
          refreshUI();
        }
        editingOrigin = null;
        syncFormulaBar();
        grid.cancelEdit();
        grid.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        toggleF4(fInput);
      } else if (e.key === 'Tab' && !fnPop.classList.contains('hidden') && fnMatches.length) {
        e.preventDefault();
        const ctx = Funcs.getFormulaContext(fInput.value, fInput.selectionStart ?? fInput.value.length);
        if (ctx) acceptFunctionMatch(fnMatches[fnSelIdx] || fnMatches[0], ctx, fInput);
      }
    });

    // ---------- Grilă + Panou AI ----------
    const gridHost = h('div', { class: 'tb-grid-host' });

    const aiStatusEl = h('div', { class: 'tb-ai-stat' }, h('i', { class: 'dot' }), h('span', {}, 'Verific starea AI…'));
    const aiLogEl = h('div', { class: 'tb-ai-log' },
      h('div', { class: 'tb-ai-msg' }, 'Scrie în română ce vrei să faci cu foaia curentă: filtre, formule, sortări, curățare sau explicații. Nimic nu se modifică fără confirmarea ta.'));
    const aiInput = h('input', {
      placeholder: 'ex: calculează TVA 19% în coloana D…',
      onkeydown: e => { if (e.key === 'Enter') sendAI(); },
    });
    const aiChips = h('div', { class: 'tb-ai-chips' },
      ...['explică celula selectată', 'sortează după prima coloană', 'șterge rândurile goale', 'pune textul cu majusculă']
        .map(q => h('button', { onclick: () => { aiInput.value = q; sendAI(); } }, q)));
    const aiPanel = h('div', { class: 'tb-ai-panel hidden' },
      h('div', { class: 'tb-ai-head' }, h('h4', {}, 'asistent ai'), h('button', { class: 'tb-ib', onclick: () => toggleAI(false) }, '×')),
      aiStatusEl,
      aiChips,
      aiLogEl,
      h('div', { class: 'tb-ai-compose' }, aiInput, h('button', { class: 'btn acc', style: { minWidth: '72px', padding: '0 12px', minHeight: '40px' }, onclick: () => sendAI() }, 'trimite')));

    const workspace = h('div', { class: 'tb-workspace' }, gridHost, aiPanel);

    // ---------- Taste rapide telefon la editare formulă ----------
    const qkeysBar = h('div', { class: 'tb-qkeys' });
    ['=', '(', ')', ':', ',', '$', 'Σ', 'fx', '✓', '✕'].forEach(sym => {
      qkeysBar.append(h('button', {
        type: 'button',
        onpointerdown: e => {
          e.preventDefault();
          const ed = getActiveEditorEl();
          if (sym === 'fx') { openFxBrowser(); return; }
          if (sym === '✓') {
            const orig = editingOrigin || { sheetIdx: wb.activeSheet, r: grid.state.sel.r, c: grid.state.sel.c };
            commitCellEdit(orig.sheetIdx, orig.r, orig.c, ed.value, 'down');
            return;
          }
          if (sym === '✕') {
            editingOrigin = null;
            grid.cancelEdit();
            syncFormulaBar();
            return;
          }
          const ins = sym === 'Σ' ? 'SUM(' : sym;
          const pos = ed.selectionStart ?? ed.value.length;
          const end = ed.selectionEnd ?? pos;
          ed.value = ed.value.slice(0, pos) + ins + ed.value.slice(end);
          const np = pos + ins.length;
          ed.focus();
          ed.setSelectionRange(np, np);
          if (ed === fInput && grid.state.editing) grid.inlineEditor.value = ed.value;
          if (ed === grid.inlineEditor) fInput.value = ed.value;
          updateFormulaHelper(ed.value, ed);
        },
      }, sym));
    });

    // ---------- Bara de jos: File foi + Bară de stare ----------
    const sheetTabsEl = h('div', { class: 'tb-sheet-tabs' });
    const addSheetBtn = h('button', { class: 'tb-add-sheet', title: 'Foaie nouă', onclick: () => { wb.addSheet(); refreshUI(); } }, '+');
    const statsEl = h('div', { class: 'tb-stats' });
    const bottomBar = h('div', { class: 'tb-bottom' }, sheetTabsEl, addSheetBtn, statsEl);

    // ---------- Bara de jos mobil (appbar Mozaic) ----------
    const mobileBar = appbar([
      { icon: 'edit', label: 'Format', run: () => openMobileFormatMenu() },
      { icon: 'plus', label: 'Inserare', run: () => openMobileInsertMenu() },
      { icon: 'search', label: 'Date', run: () => openMobileDataMenu() },
      { icon: 'spark', label: 'AI', run: () => toggleAI() },
      { icon: 'tasks', label: 'Mai mult', run: () => openMobileMoreMenu() },
    ]);
    mobileBar.classList.add('tb-mobile-bar');

    const rootWrap = h('div', { class: 'tb-root' }, topbar, ribbonEl, fbar, qkeysBar, workspace, bottomBar, mobileBar);
    el.append(rootWrap);

    // ---------- Inițializare grilă virtualizată ----------
    const grid = window.TabelGrid.createGrid(gridHost, {
      wb,
      getSheetIdx: () => wb.activeSheet,
      onSelectionChange: () => {
        syncFormulaBar();
        updateStatsBar();
        if (!isMobile()) renderRibbon();
      },
      onStartEdit: (r, c, val) => {
        formulaSrc = isMobile() ? 'bar' : 'inline';
        editingOrigin = { sheetIdx: wb.activeSheet, r, c };
        refInsertSpan = null;
        fInput.value = val;
        if (isMobile()) {
          // Pe telefon edităm în bara de formule sus ca tastatura să nu acopere celula
          grid.inlineEditor.classList.add('hidden');
          fInput.focus();
          fInput.setSelectionRange(val.length, val.length);
          updateFormulaHelper(val, fInput);
        } else {
          updateFormulaHelper(val, grid.inlineEditor);
        }
      },
      onEditInput: (val, ed) => {
        refInsertSpan = null;
        fInput.value = val;
        updateFormulaHelper(val, ed);
      },
      onCommitEdit: (si, r, c, val, moveDir) => commitCellEdit(si, r, c, val, moveDir),
      onCancelEdit: () => {
        fnPop.classList.add('hidden');
        qkeysBar.classList.remove('on');
        editingOrigin = null;
        syncFormulaBar();
      },
      onContextMenu: (r, c, x, y) => openContextMenu(r, c, x, y),
      onFilterClick: (col, btnEl) => openFilterPopover(col, btnEl),
      onValidationDropdown: (r, c) => openValidationList(r, c),
      onChartAction: (act, ch) => {
        if (act === 'delete') {
          const sh = wb.sheets[wb.activeSheet];
          sh.charts = sh.charts.filter(x => x.id !== ch.id);
          wb.dirty = true;
          grid.renderCharts();
        } else {
          Dlg.chartDialog(wb, wb.activeSheet, grid.state.sel, ch, refreshUI);
        }
      },
      onF4: ed => toggleF4(ed),
      isFormulaEditing: () => {
        const ed = getActiveEditorEl();
        const active = document.activeElement === grid.inlineEditor || document.activeElement === fInput || !!grid.state.editing || !!editingOrigin;
        return active && String(ed?.value || '').startsWith('=');
      },
      insertRefIntoFormula: (r1, c1, r2, c2, isDrag) => {
        const ed = getActiveEditorEl();
        if (!ed) return;
        const baseRef = Model.formatRange(r1, c1, r2, c2);
        const ref = (editingOrigin && editingOrigin.sheetIdx !== wb.activeSheet)
          ? Model.quoteSheetName(wb.sheets[wb.activeSheet].name) + '!' + baseRef
          : baseRef;
        const val = ed.value;
        if (isDrag && refInsertSpan) {
          ed.value = val.slice(0, refInsertSpan.start) + ref + val.slice(refInsertSpan.end);
          refInsertSpan.end = refInsertSpan.start + ref.length;
        } else {
          const pos = ed.selectionStart ?? val.length;
          const end = ed.selectionEnd ?? pos;
          ed.value = val.slice(0, pos) + ref + val.slice(end);
          refInsertSpan = { start: pos, end: pos + ref.length };
        }
        ed.setSelectionRange(refInsertSpan.end, refInsertSpan.end);
        if (ed === fInput && grid.state.editing) grid.inlineEditor.value = ed.value;
        if (ed === grid.inlineEditor) fInput.value = ed.value;
      },
      getActiveEditorEl,
    });

    function isMobile() { return window.innerWidth < 900; }

    function validateCellEntry(s, r, c, rawVal) {
      const rule = wb.sheets[s]?.validations[Model.key(r, c)];
      if (!rule || rawVal === '') return true;
      const p = Model.parseUserInput(rawVal);
      if (rule.type === 'list' && rule.items?.length) {
        if (!rule.items.includes(String(rawVal).trim())) {
          toast('Valoare permisă: ' + rule.items.join(', '), 3200);
          return false;
        }
      } else if ((rule.type === 'number' || rule.type === 'date') && typeof p.hfVal === 'number') {
        const minV = rule.min !== '' ? Model.parseUserInput(rule.min).hfVal : -Infinity;
        const maxV = rule.max !== '' ? Model.parseUserInput(rule.max).hfVal : Infinity;
        if (typeof minV === 'number' && p.hfVal < minV) { toast('Valoarea e mai mică decât minimul permis'); return false; }
        if (typeof maxV === 'number' && p.hfVal > maxV) { toast('Valoarea e mai mare decât maximul permis'); return false; }
      }
      return true;
    }

    function commitCellEdit(si, r, c, val, moveDir) {
      fnPop.classList.add('hidden');
      qkeysBar.classList.remove('on');
      grid.inlineEditor.classList.add('hidden');
      grid.state.editing = null;
      editingOrigin = null;
      if (si !== wb.activeSheet) wb.activeSheet = si;
      if (!validateCellEntry(si, r, c, val)) {
        syncFormulaBar();
        return;
      }
      const prev = wb.getCell(si, r, c)?.raw ?? '';
      if (val !== prev) wb.setCell(si, r, c, val);

      let nr = r, nc = c;
      if (moveDir === 'down') nr++;
      else if (moveDir === 'up') nr = Math.max(0, nr - 1);
      else if (moveDir === 'right') nc++;
      else if (moveDir === 'left') nc = Math.max(0, nc - 1);
      grid.setSelection(nr, nc);
      refreshUI();
    }

    function syncFormulaBar() {
      const s = wb.activeSheet;
      const { r, c, r1, c1, r2, c2 } = grid.state.sel;
      nameBox.value = (r1 === r2 && c1 === c2) ? Model.addrToStr(r, c) : Model.formatRange(r1, c1, r2, c2);
      const cell = wb.getCell(s, r, c);
      fInput.value = cell?.raw ?? '';
    }

    function updateStatsBar() {
      const stt = wb.rangeStats(wb.activeSheet, grid.state.sel);
      if (stt.count <= 1) {
        statsEl.replaceChildren(h('span', {}, `Zoom ${Math.round(grid.state.zoom * 100)}%`));
        return;
      }
      const parts = [h('span', {}, 'Număr: ', h('b', {}, String(stt.count)))];
      if (stt.numCount) {
        parts.unshift(
          h('span', {}, 'Sumă: ', h('b', {}, Model.formatCellValue(stt.sum, 'general'))),
          h('span', {}, 'Medie: ', h('b', {}, Model.formatCellValue(Math.round(stt.avg * 100) / 100, 'general')))
        );
      }
      statsEl.replaceChildren(...parts);
    }

    function renderSheetTabs() {
      sheetTabsEl.replaceChildren(...wb.sheets.map((sh, i) => {
        const btn = h('button', {
          class: 'tb-sheet-tab' + (i === wb.activeSheet ? ' on' : ''),
          onclick: () => {
            if (i === wb.activeSheet) return;
            const keepEdit = editingOrigin && String(getActiveEditorEl()?.value || '').startsWith('=');
            wb.activeSheet = i;
            if (keepEdit) {
              renderSheetTabs();
              grid.refreshAll();
              getActiveEditorEl()?.focus();
            } else {
              editingOrigin = null;
              grid.setSelection(0, 0);
              refreshUI();
            }
          },
          oncontextmenu: e => { e.preventDefault(); openSheetMenu(i); },
        }, sh.name);
        longPress(btn, () => openSheetMenu(i));
        return btn;
      }));
    }

    function openSheetMenu(idx) {
      const sh = wb.sheets[idx];
      sheet('foaie: ' + sh.name, [
        { label: 'redenumește', run: async () => {
          const nm = await ask('nume foaie', sh.name);
          if (nm && !wb.renameSheet(idx, nm)) toast('Nume invalid sau duplicat');
          refreshUI();
        } },
        { label: 'duplică', run: () => { wb.duplicateSheet(idx); refreshUI(); } },
        { label: 'mută la stânga', run: () => { wb.moveSheet(idx, Math.max(0, idx - 1)); refreshUI(); } },
        { label: 'mută la dreapta', run: () => { wb.moveSheet(idx, Math.min(wb.sheets.length - 1, idx + 1)); refreshUI(); } },
        { label: 'șterge foaia', danger: true, run: async () => {
          if (wb.sheets.length <= 1) return toast('Trebuie să rămână cel puțin o foaie');
          if (await confirmBox('ștergi foaia?', sh.name, 'șterge')) { wb.deleteSheet(idx); refreshUI(); }
        } },
      ]);
    }

    function updateChrome() {
      fnameBtn.textContent = wb.fileName;
      saveInd.classList.toggle('dirty', !!wb.dirty);
      saveInd.lastChild.textContent = wb.dirty ? 'nesalvat' : 'salvat';
      undoBtn.disabled = !wb.canUndo();
      redoBtn.disabled = !wb.canRedo();
      grid.setTheme(!!prefs.light);
    }

    function refreshUI() {
      updateChrome();
      renderSheetTabs();
      if (!isMobile()) renderRibbon();
      grid.refreshAll();
      syncFormulaBar();
      updateStatsBar();
      scheduleDraftSave();
    }

    function scheduleDraftSave() {
      clearTimeout(saveDraftT);
      saveDraftT = setTimeout(() => {
        IO.saveDraft(wb.toJSON());
      }, 700);
    }

    // ---------- Acțiuni editare & format ----------
    async function doCopy() {
      const sel = grid.state.sel;
      wb.copyRange(wb.activeSheet, sel);
      grid.setCopyBox({ sheetIdx: wb.activeSheet, ...sel });
      const tsv = IO.serializeTSV(wb, wb.activeSheet, sel);
      try { await navigator.clipboard?.writeText(tsv); } catch { /* ignore */ }
      toast('Copiat');
    }

    async function doCut() {
      const sel = grid.state.sel;
      wb.cutRange(wb.activeSheet, sel);
      grid.setCopyBox({ sheetIdx: wb.activeSheet, ...sel });
      const tsv = IO.serializeTSV(wb, wb.activeSheet, sel);
      try { await navigator.clipboard?.writeText(tsv); } catch { /* ignore */ }
      toast('Tăiat');
    }

    async function doPaste(mode = 'all') {
      const { r, c } = grid.state.sel;
      if (mode === 'all') {
        try {
          const txt = await navigator.clipboard?.readText();
          if (txt && (txt.includes('\t') || txt.includes('\n'))) {
            const mat = IO.parseTSV(txt);
            // Dacă clipboard-ul intern nu are dimensiune identică cu textul extern, lipim din clipboard-ul sistem
            wb.pasteExternalMatrix(wb.activeSheet, r, c, mat);
            refreshUI();
            return;
          }
        } catch { /* fallback intern */ }
      }
      if (!wb.pasteRange(wb.activeSheet, r, c, mode)) {
        try {
          const txt = await navigator.clipboard?.readText();
          if (txt) {
            wb.pasteExternalMatrix(wb.activeSheet, r, c, IO.parseTSV(txt));
            refreshUI();
          }
        } catch { toast('Nimic de lipit'); }
        return;
      }
      grid.setCopyBox(null);
      refreshUI();
    }

    function startFormatPainter() {
      if (grid.state.formatPainterSrc) { grid.setFormatPainter(null); renderRibbon(); return; }
      const sel = grid.state.sel;
      grid.setFormatPainter({ r1: sel.r1, c1: sel.c1, r2: sel.r2, c2: sel.c2 });
      renderRibbon();
      toast('Atinge celula țintă pentru a aplica formatul');
    }

    function toggleMerge() {
      const sel = grid.state.sel;
      const m = wb.findMergeAt(wb.activeSheet, sel.r, sel.c);
      if (m) wb.unmergeCells(wb.activeSheet, sel);
      else wb.mergeCells(wb.activeSheet, sel);
      refreshUI();
    }

    function cycleBorders() {
      const sel = grid.state.sel;
      const cur = wb.getCell(wb.activeSheet, sel.r, sel.c)?.style?.border;
      const order = ['all', 'bottom', 'thick-bottom', 'top', undefined];
      const next = order[(order.indexOf(cur) + 1) % order.length];
      wb.setRangeStyle(wb.activeSheet, sel, { border: next });
      refreshUI();
    }

    function toggleF4(ed) {
      const target = ed || getActiveEditorEl();
      if (!target || !String(target.value).startsWith('=')) return;
      const res = Model.toggleRefAbs(target.value, target.selectionStart ?? target.value.length);
      target.value = res.text;
      target.setSelectionRange(res.start, res.end);
      if (target === fInput && grid.state.editing) grid.inlineEditor.value = res.text;
      if (target === grid.inlineEditor) fInput.value = res.text;
    }

    function doAutoSum() {
      const s = wb.activeSheet;
      const { r, c } = grid.state.sel;
      let startR = r - 1;
      while (startR >= 0 && typeof wb.getCellValue(s, startR, c) === 'number') startR--;
      startR++;
      if (startR < r) {
        const formula = `=SUM(${Model.addrToStr(startR, c)}:${Model.addrToStr(r - 1, c)})`;
        wb.setCell(s, r, c, formula);
        refreshUI();
      } else {
        grid.startEdit('=SUM(');
      }
    }

    function quickSort(dir) {
      const s = wb.activeSheet;
      const b = wb.getSheetUsedBounds(s);
      const sel = grid.state.sel;
      const rg = (sel.r2 > sel.r1 && sel.c2 > sel.c1)
        ? { r1: sel.r1 + 1, c1: sel.c1, r2: sel.r2, c2: sel.c2 }
        : { r1: b.maxR > 0 ? 1 : 0, c1: 0, r2: b.maxR, c2: b.maxC };
      wb.sortRange(s, rg, [{ col: sel.c, dir }]);
      refreshUI();
    }

    function toggleAutoFilter() {
      const s = wb.activeSheet;
      const sh = wb.sheets[s];
      if (sh.filter) {
        wb.clearFilter(s);
      } else {
        const b = wb.getSheetUsedBounds(s);
        const sel = grid.state.sel;
        const rg = (sel.r2 > sel.r1) ? sel : { r1: 0, c1: 0, r2: Math.max(1, b.maxR), c2: Math.max(0, b.maxC) };
        wb.setFilter(s, rg);
      }
      refreshUI();
    }

    async function doRemoveDuplicates() {
      const s = wb.activeSheet;
      const b = wb.getSheetUsedBounds(s);
      const sel = grid.state.sel;
      const rg = sel.r2 > sel.r1 ? sel : { r1: 1, c1: 0, r2: b.maxR, c2: b.maxC };
      const cnt = wb.removeDuplicates(s, rg);
      toast(cnt ? `Eliminat ${cnt} rânduri duplicate` : 'Nu s-au găsit duplicate');
      refreshUI();
    }

    async function doTextToCols() {
      const delim = await ask('separator (ex: , sau ;)', ',');
      if (!delim) return;
      wb.textToColumns(wb.activeSheet, grid.state.sel, delim);
      refreshUI();
    }

    async function editComment() {
      const s = wb.activeSheet;
      const { r, c } = grid.state.sel;
      const k = Model.key(r, c);
      const cur = wb.sheets[s].comments[k] || '';
      const txt = await ask(`notă pe ${Model.addrToStr(r, c)}`, cur);
      if (txt === null) return;
      wb.pushUndo('Comentariu');
      if (txt.trim()) wb.sheets[s].comments[k] = txt.trim();
      else delete wb.sheets[s].comments[k];
      refreshUI();
    }

    function openFxBrowser() {
      Dlg.fxBrowserDialog(HF, fnPrefix => {
        const { r, c } = grid.state.sel;
        const cur = wb.getCell(wb.activeSheet, r, c)?.raw || '';
        const next = cur.startsWith('=') ? cur + fnPrefix : '=' + fnPrefix;
        grid.startEdit(next);
      });
    }

    function openFindReplace() {
      Dlg.findReplaceDialog(wb, () => wb.activeSheet, hit => {
        wb.activeSheet = hit.sheetIdx;
        grid.setSelection(hit.r, hit.c);
        refreshUI();
      }, refreshUI);
    }

    function toggleFreezeMenu() {
      const sh = wb.sheets[wb.activeSheet];
      const { r, c } = grid.state.sel;
      sheet('înghețare panouri', [
        { label: `îngheață până la ${Model.addrToStr(r, c)}`, run: () => { sh.frozenRows = r; sh.frozenCols = c; wb.dirty = true; refreshUI(); } },
        { label: 'îngheață primul rând', run: () => { sh.frozenRows = 1; sh.frozenCols = 0; wb.dirty = true; refreshUI(); } },
        { label: 'îngheață prima coloană', run: () => { sh.frozenRows = 0; sh.frozenCols = 1; wb.dirty = true; refreshUI(); } },
        { label: 'dezîngheață tot', run: () => { sh.frozenRows = 0; sh.frozenCols = 0; wb.dirty = true; refreshUI(); } },
      ]);
    }

    function openValidationList(r, c) {
      const rule = wb.sheets[wb.activeSheet]?.validations[Model.key(r, c)];
      if (!rule || rule.type !== 'list' || !rule.items?.length) return;
      sheet('alege valoare', rule.items.map(val => ({
        label: val,
        run: () => { wb.setCell(wb.activeSheet, r, c, val); refreshUI(); },
      })));
    }

    // ---------- Meniu contextual + Popover filtru ----------
    let activePop = null;
    function closePop() { activePop?.remove(); activePop = null; }
    document.addEventListener('pointerdown', e => {
      if (activePop && !activePop.contains(e.target)) closePop();
    });

    function openContextMenu(r, c, x, y) {
      closePop();
      const s = wb.activeSheet;
      const sh = wb.sheets[s];
      const sel = grid.state.sel;
      if (isMobile()) {
        sheet(`celula ${Model.addrToStr(r, c)}`, [
          { label: 'copiază', run: () => doCopy() },
          { label: 'taie', run: () => doCut() },
          { label: 'lipește', run: () => doPaste('all') },
          { label: 'lipește doar valori', run: () => doPaste('values') },
          { label: 'inserează rând deasupra', run: () => { wb.insertRows(s, r, 1); refreshUI(); } },
          { label: 'inserează coloană la stânga', run: () => { wb.insertCols(s, c, 1); refreshUI(); } },
          { label: 'șterge rândul', danger: true, run: () => { wb.deleteRows(s, r, 1); refreshUI(); } },
          { label: 'șterge coloana', danger: true, run: () => { wb.deleteCols(s, c, 1); refreshUI(); } },
          { label: 'comentariu / notă', run: () => editComment() },
          { label: 'format număr…', run: () => Dlg.numberFormatDialog(wb, s, sel, refreshUI) },
          { label: 'șterge conținutul', danger: true, run: () => { wb.clearRange(s, sel, 'values'); refreshUI(); } },
        ]);
        return;
      }
      const items = [
        ['Taie', 'Ctrl+X', () => doCut()],
        ['Copiază', 'Ctrl+C', () => doCopy()],
        ['Lipește', 'Ctrl+V', () => doPaste('all')],
        ['Lipește doar valori', '', () => doPaste('values')],
        ['Lipește doar format', '', () => doPaste('formats')],
        ['Inserează rând', '', () => { wb.insertRows(s, r, 1); refreshUI(); }],
        ['Inserează coloană', '', () => { wb.insertCols(s, c, 1); refreshUI(); }],
        ['Șterge rând', '', () => { wb.deleteRows(s, r, 1); refreshUI(); }],
        ['Șterge coloană', '', () => { wb.deleteCols(s, c, 1); refreshUI(); }],
        [sh.hiddenRows[r] ? 'Afișează rânduri ascunse' : 'Ascunde rândul', '', () => {
          wb.pushUndo('Ascunde/afișează rând');
          if (sh.hiddenRows[r]) sh.hiddenRows = {}; else for (let rr = sel.r1; rr <= sel.r2; rr++) sh.hiddenRows[rr] = true;
          refreshUI();
        }],
        [sh.hiddenCols[c] ? 'Afișează coloane ascunse' : 'Ascunde coloana', '', () => {
          wb.pushUndo('Ascunde/afișează coloană');
          if (sh.hiddenCols[c]) sh.hiddenCols = {}; else for (let cc = sel.c1; cc <= sel.c2; cc++) sh.hiddenCols[cc] = true;
          refreshUI();
        }],
        ['Potrivește lățimea coloanei', '', () => grid.autoFitColumn(c)],
        ['Format număr…', '', () => Dlg.numberFormatDialog(wb, s, sel, refreshUI)],
        ['Comentariu / notă', '', () => editComment()],
        ['Validare date…', '', () => Dlg.validationDialog(wb, s, sel, refreshUI)],
        ['Șterge conținut', 'Del', () => { wb.clearRange(s, sel, 'values'); refreshUI(); }],
      ];
      const menu = h('div', { class: 'tb-ctx', style: { left: Math.min(x, window.innerWidth - 230) + 'px', top: Math.min(y, window.innerHeight - 360) + 'px' } },
        ...items.map(([lbl, sc, fn]) => h('button', { onclick: () => { closePop(); fn(); } }, h('span', {}, lbl), sc ? h('small', {}, sc) : null)));
      document.body.append(menu);
      activePop = menu;
    }

    function openFilterPopover(col, btnEl) {
      closePop();
      const s = wb.activeSheet;
      const sh = wb.sheets[s];
      const flt = sh.filter;
      if (!flt) return;
      const uniq = new Set();
      for (let r = flt.r1 + 1; r <= flt.r2; r++) uniq.add(wb.getCellDisplay(s, r, col));
      const allVals = [...uniq].sort((a, b) => a.localeCompare(b, 'ro'));
      const curRule = flt.cols[col] || {};
      const hiddenSet = new Set(curRule.hiddenValues || []);

      const rect = btnEl.getBoundingClientRect();
      const qIn = h('input', { class: 'field', style: { minHeight: '34px', padding: '4px 8px', fontSize: '13px' }, placeholder: 'caută valoare…' });
      const opSel = h('select', { class: 'field', style: { minHeight: '34px', padding: '4px 8px', fontSize: '13px' } },
        h('option', { value: '' }, '— fără condiție —'),
        h('option', { value: '=' }, 'Egal cu (=)'),
        h('option', { value: '!=' }, 'Diferit de (!=)'),
        h('option', { value: '>' }, 'Mai mare (>)'),
        h('option', { value: '<' }, 'Mai mic (<)'),
        h('option', { value: 'contine' }, 'Conține text'));
      if (curRule.cond?.op) opSel.value = curRule.cond.op;
      const valIn = h('input', { class: 'field', style: { minHeight: '34px', padding: '4px 8px', fontSize: '13px' }, value: curRule.cond?.val ?? '', placeholder: 'valoare condiție…' });
      const listEl = h('div', { class: 'tb-flt-list' });

      const drawList = () => {
        const q = qIn.value.toLowerCase();
        listEl.replaceChildren(...allVals.filter(v => v.toLowerCase().includes(q)).slice(0, 120).map(v => {
          const cb = h('input', { type: 'checkbox', onchange: () => { if (cb.checked) hiddenSet.delete(v); else hiddenSet.add(v); } });
          cb.checked = !hiddenSet.has(v);
          return h('label', {}, cb, v || '(gol)');
        }));
      };
      qIn.oninput = drawList;
      drawList();

      const pop = h('div', { class: 'tb-flt-pop', style: { left: Math.min(rect.left, window.innerWidth - 260) + 'px', top: Math.min(rect.bottom + 2, window.innerHeight - 360) + 'px' } },
        h('div', { style: { display: 'flex', gap: '4px' } },
          h('button', { class: 'btn', style: { flex: 1, minWidth: 0, padding: '4px', fontSize: '12px' }, onclick: () => { wb.sortRange(s, { r1: flt.r1 + 1, c1: flt.c1, r2: flt.r2, c2: flt.c2 }, [{ col, dir: 'asc' }]); closePop(); refreshUI(); } }, 'A→Z'),
          h('button', { class: 'btn', style: { flex: 1, minWidth: 0, padding: '4px', fontSize: '12px' }, onclick: () => { wb.sortRange(s, { r1: flt.r1 + 1, c1: flt.c1, r2: flt.r2, c2: flt.c2 }, [{ col, dir: 'desc' }]); closePop(); refreshUI(); } }, 'Z→A')),
        qIn, listEl, opSel, valIn,
        h('div', { style: { display: 'flex', gap: '6px' } },
          h('button', { class: 'btn acc', style: { flex: 1, minWidth: 0, padding: '6px', fontSize: '13px' }, onclick: () => {
            const rule = { hiddenValues: [...hiddenSet] };
            if (opSel.value) rule.cond = { op: opSel.value, val: valIn.value };
            wb.setColumnFilter(s, col, rule);
            closePop();
            refreshUI();
          } }, 'aplică'),
          h('button', { class: 'btn', style: { minWidth: 0, padding: '6px', fontSize: '13px' }, onclick: () => { wb.setColumnFilter(s, col, null); closePop(); refreshUI(); } }, 'curăță')));
      document.body.append(pop);
      activePop = pop;
    }

    // ---------- Meniuri mobile (bottom sheets >= 44px) ----------
    function openMobileFormatMenu() {
      const s = wb.activeSheet, sel = grid.state.sel;
      const cs = wb.getCell(s, sel.r, sel.c)?.style || {};
      sheet('formatare', [
        { label: (cs.bold ? '● ' : '') + 'îngroșat (Bold)', run: () => { wb.setRangeStyle(s, sel, { bold: !cs.bold }); refreshUI(); } },
        { label: (cs.italic ? '● ' : '') + 'cursiv (Italic)', run: () => { wb.setRangeStyle(s, sel, { italic: !cs.italic }); refreshUI(); } },
        { label: (cs.underline ? '● ' : '') + 'subliniat', run: () => { wb.setRangeStyle(s, sel, { underline: !cs.underline }); refreshUI(); } },
        { label: 'culoare text…', run: () => Dlg.colorDialog('Culoare text', fg => { wb.setRangeStyle(s, sel, { fg }); refreshUI(); }) },
        { label: 'umplere celulă…', run: () => Dlg.colorDialog('Umplere celulă', bg => { wb.setRangeStyle(s, sel, { bg }); refreshUI(); }) },
        { label: 'aliniere: stânga / centru / dreapta', run: () => {
          const next = cs.align === 'left' ? 'center' : cs.align === 'center' ? 'right' : 'left';
          wb.setRangeStyle(s, sel, { align: next }); refreshUI();
        } },
        { label: 'îmbină / separă celule', run: () => toggleMerge() },
        { label: 'format număr (lei, %, dată)…', run: () => Dlg.numberFormatDialog(wb, s, sel, refreshUI) },
        { label: 'formatare condiționată…', run: () => Dlg.condFormatDialog(wb, s, sel, refreshUI) },
        { label: 'pensulă de format', run: () => startFormatPainter() },
        { label: 'șterge formatul', danger: true, run: () => { wb.clearRange(s, sel, 'formats'); refreshUI(); } },
      ]);
    }

    function openMobileInsertMenu() {
      const s = wb.activeSheet, sel = grid.state.sel;
      sheet('inserare', [
        { label: 'funcție (fx)…', run: () => openFxBrowser() },
        { label: 'sumă automată (Σ)', run: () => doAutoSum() },
        { label: 'rând deasupra', run: () => { wb.insertRows(s, sel.r, 1); refreshUI(); } },
        { label: 'coloană la stânga', run: () => { wb.insertCols(s, sel.c, 1); refreshUI(); } },
        { label: 'grafic…', run: () => Dlg.chartDialog(wb, s, sel, null, refreshUI) },
        { label: 'tabel pivot…', run: () => Dlg.pivotDialog(wb, s, sel, refreshUI) },
        { label: 'comentariu / notă', run: () => editComment() },
        { label: 'foaie nouă', run: () => { wb.addSheet(); refreshUI(); } },
      ]);
    }

    function openMobileDataMenu() {
      const s = wb.activeSheet, sel = grid.state.sel;
      sheet('date și analiză', [
        { label: 'sortare A → Z', run: () => quickSort('asc') },
        { label: 'sortare Z → A', run: () => quickSort('desc') },
        { label: 'sortare multi-coloană…', run: () => Dlg.sortDialog(wb, s, sel, refreshUI) },
        { label: wb.sheets[s].filter ? 'dezactivează filtrul' : 'activează filtru automat', run: () => toggleAutoFilter() },
        { label: 'căutare și înlocuire…', run: () => openFindReplace() },
        { label: 'validare date…', run: () => Dlg.validationDialog(wb, s, sel, refreshUI) },
        { label: 'elimină duplicate', run: () => doRemoveDuplicates() },
        { label: 'text în coloane…', run: () => doTextToCols() },
      ]);
    }

    function openMobileMoreMenu() {
      const s = wb.activeSheet;
      sheet('mai multe', [
        { label: 'copiază', run: () => doCopy() },
        { label: 'taie', run: () => doCut() },
        { label: 'lipește', run: () => doPaste('all') },
        { label: 'lipește doar valori', run: () => doPaste('values') },
        { label: 'îngheață panouri…', run: () => toggleFreezeMenu() },
        { label: 'manager de nume…', run: () => Dlg.namesDialog(wb, s, grid.state.sel, refreshUI) },
        { label: 'deschide fișier…', run: () => Dlg.openFileDialog(openServerFile) },
        { label: 'salvează ca…', run: () => Dlg.saveAsDialog(wb.filePath, wb.fileName, saveToPath) },
        { label: 'tipărire / export PDF…', run: () => Dlg.printDialog(wb, s) },
        { label: 'tabel nou (gol)', danger: true, run: () => newWorkbook() },
      ]);
    }

    // ---------- Fișiere server (Deschide / Salvează) ----------
    function previewRowsOf(w) {
      const out = [];
      for (let r = 0; r < 4; r++) {
        const row = [];
        for (let c = 0; c < 4; c++) row.push(w.getCellDisplay(w.activeSheet, r, c));
        if (row.some(Boolean)) out.push(row);
      }
      return out;
    }

    async function newWorkbook() {
      if (wb.dirty && !(await confirmBox('tabel nou?', 'Modificările nesalvate se vor pierde.', 'creează'))) return;
      const fresh = Model.createWorkbook(HF);
      wb.loadJSON(fresh.toJSON());
      wb.filePath = null;
      wb.fileName = 'Registru nou.xlsx';
      wb.dirty = false;
      grid.setSelection(0, 0);
      refreshUI();
    }

    async function openServerFile(path, name) {
      try {
        toast('Deschid ' + (name || baseName(path)) + '…');
        const res = await fetch(fileUrl(path));
        if (!res.ok) throw new Error('Eroare ' + res.status);
        const buf = new Uint8Array(await res.arrayBuffer());
        const imported = IO.importBytes(buf, name || baseName(path), window.XLSX, HF);
        wb.loadJSON(imported.toJSON());
        wb.filePath = path;
        wb.fileName = name || baseName(path);
        wb.dirty = false;
        IO.recordRecentFile(path, wb.fileName, previewRowsOf(wb));
        grid.setSelection(0, 0);
        refreshUI();
        toast('Deschis: ' + wb.fileName);
      } catch (e) {
        toast('Nu am putut deschide: ' + (e.message || e), 4000);
      }
    }

    async function saveWorkbook() {
      if (!wb.filePath) {
        return Dlg.saveAsDialog(null, wb.fileName, saveToPath);
      }
      const m = /\.(xlsx|ods|csv)$/i.exec(wb.filePath);
      const ext = m ? m[1].toLowerCase() : 'xlsx';
      return saveToPath(wb.filePath, wb.fileName, ext);
    }

    async function saveToPath(path, name, ext) {
      try {
        const bytes = IO.exportBytes(wb, window.XLSX, ext || 'xlsx');
        const blob = new Blob([bytes], { type: 'application/octet-stream' });
        await api('/file?path=' + encodeURIComponent(path), { method: 'PUT', body: blob });
        wb.filePath = path;
        wb.fileName = name;
        wb.dirty = false;
        IO.recordRecentFile(path, name, previewRowsOf(wb));
        IO.saveDraft(wb.toJSON());
        updateChrome();
        toast('Salvat: ' + path);
      } catch (e) {
        toast('Eroare la salvare: ' + (e.message || e), 4000);
      }
    }

    // ---------- Asistent AI ----------
    async function checkAIStatus() {
      try {
        const stt = await api('/tabel/ai/stare');
        aiStatusEl.className = 'tb-ai-stat' + (stt.up ? ' up' : '');
        aiStatusEl.replaceChildren(
          h('i', { class: 'dot' }),
          h('span', {}, stt.up ? `Asistent pornit (${stt.model || 'gemma-4-e2b'})` : 'Asistentul e oprit'),
          !stt.up && window.ME?.role === 'admin'
            ? h('button', { onclick: async () => {
              try {
                await api('/stup/llm', { json: { action: 'start' } });
                toast('Pornesc LLM-ul…');
                clearInterval(aiPollT);
                aiPollT = setInterval(async () => {
                  const s2 = await api('/tabel/ai/stare').catch(() => null);
                  if (s2?.up) { clearInterval(aiPollT); checkAIStatus(); toast('Asistentul AI este gata'); }
                }, 4000);
              } catch (e) { toast(e.message); }
            } }, 'pornește')
            : null
        );
        return stt;
      } catch {
        aiStatusEl.className = 'tb-ai-stat';
        aiStatusEl.replaceChildren(h('i', { class: 'dot' }), h('span', {}, 'Stare AI indisponibilă'));
        return { up: false };
      }
    }

    function toggleAI(force) {
      const open = force !== undefined ? force : aiPanel.classList.contains('hidden');
      aiPanel.classList.toggle('hidden', !open);
      aiToggleBtn.classList.toggle('on', open);
      if (open) checkAIStatus();
    }

    async function callAiStream(instructiune, context, retryError, msgEl) {
      const r = await fetch('/api/tabel/ai', {
        method: 'POST',
        headers: { 'x-mozaic': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ instructiune, context, retryError }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || 'Eroare ' + r.status);
      }
      const rd = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '', raw = '';
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          if (!line.startsWith('data: ')) continue;
          const m = JSON.parse(line.slice(6));
          if (m.t === 'delta') {
            raw += m.text;
            msgEl.textContent = 'Se analizează răspunsul…\n' + raw.slice(0, 140);
            aiLogEl.scrollTop = 1e9;
          }
          if (m.t === 'error') throw new Error(m.error);
        }
      }
      return raw;
    }

    async function sendAI(overrideText) {
      const q = (overrideText ?? aiInput.value).trim();
      if (!q || aiBusy) return;
      if (!overrideText) aiInput.value = '';
      aiBusy = true;

      const uMsg = h('div', { class: 'tb-ai-msg u' }, q);
      const aMsg = h('div', { class: 'tb-ai-msg' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
      aiLogEl.append(uMsg, aMsg);
      aiLogEl.scrollTop = 1e9;

      try {
        const ctx = AI.buildContext(wb, wb.activeSheet, grid.state.sel);
        let raw = await callAiStream(q, ctx, null, aMsg);
        let parsed = AI.parseAIResponse(raw);
        if (!parsed.ok) {
          aMsg.textContent = 'Reformulez răspunsul în JSON…';
          raw = await callAiStream(q, ctx, parsed.error, aMsg);
          parsed = AI.parseAIResponse(raw);
        }

        if (!parsed.ok) {
          aMsg.textContent = raw || parsed.error;
        } else if (parsed.plan.tip === 'text') {
          aMsg.textContent = parsed.plan.raspuns;
        } else {
          const plan = parsed.plan;
          const summary = AI.describePlan(wb, wb.activeSheet, plan);
          aMsg.className = 'tb-ai-msg plan';
          aMsg.replaceChildren(
            h('div', {}, h('b', {}, 'Propunere: '), summary),
            plan.tip === 'formula' ? h('div', { class: 'sub', style: { fontSize: '12px', marginTop: '4px', fontFamily: 'monospace' } }, `${plan.tinta} ← ${plan.formula}`) : null,
            h('div', { class: 'tb-ai-plan-acts' },
              h('button', { class: 'acc', onclick: () => {
                try {
                  const res = AI.applyAIPlan(wb, wb.activeSheet, plan);
                  refreshUI();
                  aMsg.replaceChildren(h('div', {}, '✓ ' + res.message));
                } catch (err) {
                  toast(err.message, 4000);
                }
              } }, 'Aplică'),
              h('button', { onclick: () => { aMsg.replaceChildren(h('div', { class: 'sub' }, 'Anulat.')); } }, 'Anulează'))
          );
        }
      } catch (e) {
        aMsg.textContent = '⚠ ' + e.message;
        window.anim?.shake?.(aMsg);
        checkAIStatus();
      }
      aiBusy = false;
      aiLogEl.scrollTop = 1e9;
    }

    // ---------- Scurtături tastatură ----------
    grid.rootEl.addEventListener('keydown', e => {
      if (grid.state.editing || document.activeElement === fInput || document.activeElement === nameBox) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const s = wb.activeSheet;
      const sel = grid.state.sel;
      const sh = wb.sheets[s];

      if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); saveWorkbook(); return; }
      if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); if (wb.undo()) refreshUI(); return; }
      if (ctrl && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); if (wb.redo()) refreshUI(); return; }
      if (ctrl && e.key.toLowerCase() === 'c') { e.preventDefault(); doCopy(); return; }
      if (ctrl && e.key.toLowerCase() === 'x') { e.preventDefault(); doCut(); return; }
      if (ctrl && e.key.toLowerCase() === 'v') { e.preventDefault(); doPaste('all'); return; }
      if (ctrl && e.key.toLowerCase() === 'f') { e.preventDefault(); openFindReplace(); return; }
      if (ctrl && e.key.toLowerCase() === 'h') { e.preventDefault(); openFindReplace(); return; }
      if (ctrl && e.key.toLowerCase() === 'a') { e.preventDefault(); grid.setSelection(0, 0, sh.rows - 1, sh.cols - 1); return; }
      if (ctrl && e.key.toLowerCase() === 'b') { e.preventDefault(); const cs = wb.getCell(s, sel.r, sel.c)?.style; wb.setRangeStyle(s, sel, { bold: !cs?.bold }); refreshUI(); return; }
      if (ctrl && e.key.toLowerCase() === 'i') { e.preventDefault(); const cs = wb.getCell(s, sel.r, sel.c)?.style; wb.setRangeStyle(s, sel, { italic: !cs?.italic }); refreshUI(); return; }
      if (ctrl && e.key.toLowerCase() === 'u') { e.preventDefault(); const cs = wb.getCell(s, sel.r, sel.c)?.style; wb.setRangeStyle(s, sel, { underline: !cs?.underline }); refreshUI(); return; }
      if (e.altKey && e.key === '=') { e.preventDefault(); doAutoSum(); return; }

      if (e.key === 'F2') { e.preventDefault(); grid.startEdit(null); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); wb.clearRange(s, sel, 'values'); refreshUI(); return; }

      if (ctrl && e.key === ' ') { e.preventDefault(); grid.setSelection(0, sel.c, sh.rows - 1, sel.c); return; }
      if (e.shiftKey && e.key === ' ') { e.preventDefault(); grid.setSelection(sel.r, 0, sel.r, sh.cols - 1); return; }
      if (ctrl && e.key === 'Home') { e.preventDefault(); grid.setSelection(0, 0); return; }
      if (ctrl && e.key === 'End') { e.preventDefault(); const b = wb.getSheetUsedBounds(s); grid.setSelection(b.maxR, b.maxC); return; }

      // Navigare cu săgeți / Enter / Tab
      const dirMap = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (dirMap[e.key]) {
        e.preventDefault();
        const [dr, dc] = dirMap[e.key];
        let nr = sel.r, nc = sel.c;
        if (ctrl) {
          const edge = grid.jumpEdge(dr, dc);
          nr = edge.r; nc = edge.c;
        } else if (e.shiftKey) {
          const anchorR = sel.r, anchorC = sel.c;
          const endR = (sel.r2 === anchorR ? sel.r1 : sel.r2) + dr;
          const endC = (sel.c2 === anchorC ? sel.c1 : sel.c2) + dc;
          grid.setSelection(anchorR, anchorC, Math.max(0, endR), Math.max(0, endC), true);
          return;
        } else {
          nr = Math.max(0, Math.min(sh.rows - 1, nr + dr));
          nc = Math.max(0, Math.min(sh.cols - 1, nc + dc));
        }
        grid.setSelection(nr, nc);
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); grid.setSelection(sel.r + (e.shiftKey ? -1 : 1), sel.c); return; }
      if (e.key === 'Tab') { e.preventDefault(); grid.setSelection(sel.r, sel.c + (e.shiftKey ? -1 : 1)); return; }

      // Tastare directă în celulă
      if (!ctrl && !e.altKey && e.key.length === 1) {
        e.preventDefault();
        grid.startEdit(e.key);
      }
    });

    st.openServerFile = openServerFile;
    st.refreshUI = refreshUI;
    st.checkAIStatus = checkAIStatus;
    st.stopTimers = () => { clearInterval(aiPollT); clearTimeout(saveDraftT); };

    // Încarcă ciorna automată salvată anterior (dacă există și nu se deschide alt fișier)
    st.loadInitialDraft = async () => {
      const draft = await IO.loadDraft();
      if (draft && wb.loadJSON(draft)) {
        refreshUI();
      } else {
        refreshUI();
      }
    };
  }

  register({
    id: 'tabel',
    name: 'Tabel',
    icon: 'tabel',
    color: '#217346',
    build(el, st) {
      el.dataset.w = 'full';
      st.loading = h('div', { style: { flex: 1, display: 'grid', placeItems: 'center' } },
        h('div', { style: { textAlign: 'center' } },
          h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')),
          h('p', { class: 'sub', style: { marginTop: '12px' } }, 'Se încarcă Tabel…')));
      el.append(st.loading);
      st.readyPromise = ensureDeps().then(() => {
        st.loading.remove();
        createAppUI(el, st);
        st.ready = true;
      }).catch(err => {
        st.loading.replaceChildren(h('p', { class: 'sub' }, 'Eroare la încărcare: ' + (err?.message || err)));
      });
    },
    async show(el, st, arg) {
      await st.readyPromise;
      if (!st.ready) return;
      if (arg && arg.path) {
        st.initialized = true;
        st.openServerFile(arg.path, baseName(arg.path));
      } else if (!st.initialized) {
        st.initialized = true;
        await st.loadInitialDraft();
      } else {
        st.refreshUI();
      }
    },
    hide(el, st) {
      st.stopTimers?.();
      if (st.wb) window.TabelIO?.saveDraft?.(st.wb.toJSON());
    },
    kill(st) {
      st.stopTimers?.();
      if (st.wb) window.TabelIO?.saveDraft?.(st.wb.toJSON());
    },
    live(L) {
      let meta = null;
      try { meta = JSON.parse(localStorage.getItem('tabel_last_meta') || 'null'); } catch { /* ignore */ }
      const b = L.tile.querySelector('.badge');
      if (b) b.textContent = meta?.dirty ? '•' : '';
      if (L.size === 's') {
        L.front.innerHTML = ic('tabel');
        return;
      }
      const fname = meta?.fileName || 'Registru nou.xlsx';
      const saved = meta?.savedAt ? 'salvat ' + formatAgo(meta.savedAt) : 'foi de calcul';
      L.front.replaceChildren(h('div', { style: { position: 'absolute', inset: '0', padding: '10px 10px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } },
        h('div', { class: 'mid', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, fname),
        h('div', { class: 'small' }, saved)));

      if (L.size === 'w' && meta?.preview?.length) {
        L.hasBack = true;
        L.front.classList.add('peek');
        const tbl = h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '11px', opacity: '.92' } },
          h('tbody', {}, ...meta.preview.slice(0, 4).map(row =>
            h('tr', {}, ...row.slice(0, 4).map(c =>
              h('td', { style: { border: '1px solid rgba(255,255,255,.25)', padding: '2px 4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '70px' } }, c || ''))))));
        L.back.replaceChildren(h('div', { style: { width: '100%', overflow: 'hidden' } }, tbl));
      }
    },
  });
})();
