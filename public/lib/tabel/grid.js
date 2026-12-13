// Grilă virtualizată de înaltă performanță (10.000+ rânduri × 200+ coloane), selecție, mânere tactile, zoom și editare inline
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./model.js'), require('./charts.js'));
  } else {
    root.TabelGrid = factory(root.TabelModel, root.TabelCharts);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Model, Charts) {
  'use strict';

  const ROW_HDR_W = 46;
  const COL_HDR_H = 26;

  function createGrid(container, opts) {
    const {
      wb,
      getSheetIdx,
      onSelectionChange,
      onStartEdit,
      onEditInput,
      onCommitEdit,
      onCancelEdit,
      onContextMenu,
      onFilterClick,
      onValidationDropdown,
      onChartAction,
      onF4,
      isFormulaEditing,
      insertRefIntoFormula,
      getActiveEditorEl,
    } = opts;

    const state = {
      sel: { r: 0, c: 0, r1: 0, c1: 0, r2: 0, c2: 0 },
      zoom: 1,
      rowX: null,
      colX: null,
      colW: null,
      rowY: null,
      rowH: null,
      totalW: 0,
      totalH: 0,
      editing: null, // { r, c, sheetIdx, initial }
      copyBox: null, // { sheetIdx, r1, c1, r2, c2 }
      formatPainterSrc: null,
      rafPending: false,
      isLight: false,
    };

    // DOM structură
    const rootEl = document.createElement('div');
    rootEl.className = 'tb-grid-root';
    rootEl.tabIndex = 0;

    const scrollEl = document.createElement('div');
    scrollEl.className = 'tb-grid-scroll';

    const spacerEl = document.createElement('div');
    spacerEl.className = 'tb-grid-spacer';

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'tb-grid-stage';

    const cellsLayer = document.createElement('div');
    cellsLayer.className = 'tb-cells-layer';

    const frozenColsLayer = document.createElement('div');
    frozenColsLayer.className = 'tb-frozen-cols';

    const frozenRowsLayer = document.createElement('div');
    frozenRowsLayer.className = 'tb-frozen-rows';

    const frozenCornerLayer = document.createElement('div');
    frozenCornerLayer.className = 'tb-frozen-corner';

    const chartsLayer = document.createElement('div');
    chartsLayer.className = 'tb-charts-layer';

    const colHeadersEl = document.createElement('div');
    colHeadersEl.className = 'tb-col-headers';

    const rowHeadersEl = document.createElement('div');
    rowHeadersEl.className = 'tb-row-headers';

    const cornerEl = document.createElement('button');
    cornerEl.className = 'tb-corner';
    cornerEl.type = 'button';
    cornerEl.title = 'Selectează tot (Ctrl+A)';

    const selBoxEl = document.createElement('div');
    selBoxEl.className = 'tb-sel-box';
    const activeBoxEl = document.createElement('div');
    activeBoxEl.className = 'tb-active-box';
    const fillHandleEl = document.createElement('div');
    fillHandleEl.className = 'tb-fill-handle';
    fillHandleEl.title = 'Trage pentru umplere automată';
    const touchHandleTL = document.createElement('div');
    touchHandleTL.className = 'tb-touch-handle tl';
    const touchHandleBR = document.createElement('div');
    touchHandleBR.className = 'tb-touch-handle br';
    const valDropBtn = document.createElement('button');
    valDropBtn.className = 'tb-val-btn hidden';
    valDropBtn.type = 'button';
    valDropBtn.textContent = '▾';

    const copyBoxEl = document.createElement('div');
    copyBoxEl.className = 'tb-copy-box hidden';

    const fillPreviewEl = document.createElement('div');
    fillPreviewEl.className = 'tb-fill-preview hidden';

    const inlineEditor = document.createElement('input');
    inlineEditor.className = 'tb-inline-editor hidden';
    inlineEditor.spellcheck = false;
    inlineEditor.autocomplete = 'off';

    canvasWrap.append(
      cellsLayer,
      frozenRowsLayer,
      frozenColsLayer,
      frozenCornerLayer,
      chartsLayer,
      selBoxEl,
      activeBoxEl,
      copyBoxEl,
      fillPreviewEl,
      fillHandleEl,
      touchHandleTL,
      touchHandleBR,
      valDropBtn,
      inlineEditor
    );
    spacerEl.append(canvasWrap);
    scrollEl.append(spacerEl);
    rootEl.append(scrollEl, colHeadersEl, rowHeadersEl, cornerEl);
    container.append(rootEl);

    function currentSheet() {
      return wb.sheets[getSheetIdx()];
    }

    function isMobile() {
      return (typeof window !== 'undefined' ? window.innerWidth : 1024) < 900;
    }

    function defaultRowH() {
      return isMobile() ? 34 : Model.DEFAULT_ROW_H;
    }

    function recomputeMetrics() {
      const sh = currentSheet();
      if (!sh) return;
      const R = sh.rows, C = sh.cols;
      const colX = new Float64Array(C + 1);
      const colW = new Float32Array(C);
      let x = 0;
      for (let c = 0; c < C; c++) {
        colX[c] = x;
        const w = sh.hiddenCols[c] ? 0 : (sh.colWidths[c] || Model.DEFAULT_COL_W);
        colW[c] = w;
        x += w;
      }
      colX[C] = x;

      const defH = defaultRowH();
      const rowY = new Float64Array(R + 1);
      const rowH = new Float32Array(R);
      let y = 0;
      for (let r = 0; r < R; r++) {
        rowY[r] = y;
        const h = (sh.hiddenRows[r] || sh.filteredHidden[r]) ? 0 : (sh.rowHeights[r] || defH);
        rowH[r] = h;
        y += h;
      }
      rowY[R] = y;

      state.colX = colX;
      state.colW = colW;
      state.rowY = rowY;
      state.rowH = rowH;
      state.totalW = x;
      state.totalH = y;

      const z = state.zoom;
      spacerEl.style.width = (ROW_HDR_W + x * z) + 'px';
      spacerEl.style.height = (COL_HDR_H + y * z) + 'px';
      canvasWrap.style.transform = `scale(${z})`;
      canvasWrap.style.width = x + 'px';
      canvasWrap.style.height = y + 'px';
    }

    function lowerBound(arr, len, val) {
      let lo = 0, hi = len - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid + 1] <= val) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }

    function cellStyleToCss(cell, condStyle) {
      const st = Object.assign({}, cell?.style || {}, condStyle || {});
      const css = [];
      if (st.bold) css.push('font-weight:700');
      if (st.italic) css.push('font-style:italic');
      const dec = [];
      if (st.underline) dec.push('underline');
      if (st.strike) dec.push('line-through');
      if (dec.length) css.push('text-decoration:' + dec.join(' '));
      if (st.size) css.push('font-size:' + st.size + 'px');
      if (st.fg) css.push('color:' + st.fg);
      if (st.bg) css.push('background-color:' + st.bg);
      if (st.align) css.push('justify-content:' + (st.align === 'right' ? 'flex-end' : st.align === 'center' ? 'center' : 'flex-start') + ';text-align:' + st.align);
      if (st.valign) css.push('align-items:' + (st.valign === 'top' ? 'flex-start' : st.valign === 'bottom' ? 'flex-end' : 'center'));
      if (st.wrap) css.push('white-space:normal;line-height:1.2');
      if (st.border === 'all' || st.border === 'outer') css.push('box-shadow:inset 0 0 0 1px rgba(140,140,140,0.85)');
      else if (st.border === 'bottom') css.push('box-shadow:inset 0 -1px 0 0 currentColor');
      else if (st.border === 'thick-bottom') css.push('box-shadow:inset 0 -2px 0 0 currentColor');
      else if (st.border === 'top') css.push('box-shadow:inset 0 1px 0 0 currentColor');
      return { cssText: css.join(';'), hasAlign: !!st.align, dataBarPct: st.dataBarPct, dataBarColor: st.dataBarColor };
    }

    function createCellDom(sh, si, r, c, left, top, width, height) {
      const cell = wb.getCell(si, r, c);
      const rawVal = cell ? wb.getCellValue(si, r, c) : null;
      const disp = (rawVal != null && rawVal !== '') || (cell && cell.raw !== '')
        ? Model.formatCellValue(rawVal, cell?.numFmt) : '';
      const cond = sh.condFormats.length ? wb.evalCondFormats(si, r, c, Model.plainValue(rawVal), disp) : null;
      const styled = cellStyleToCss(cell, cond);

      const div = document.createElement('div');
      div.className = 'tb-cell';
      if (Model.isCellError(rawVal)) div.className += ' err';
      if (!styled.hasAlign && typeof rawVal === 'number') div.className += ' num';
      div.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px;${styled.cssText}`;
      div.dataset.r = r;
      div.dataset.c = c;

      if (styled.dataBarPct != null) {
        const bar = document.createElement('div');
        bar.className = 'tb-databar';
        bar.style.width = styled.dataBarPct + '%';
        if (styled.dataBarColor) bar.style.background = styled.dataBarColor;
        div.append(bar);
      }

      if (disp !== '') {
        const span = document.createElement('span');
        span.className = 'tb-cell-tx';
        span.textContent = disp;
        div.append(span);
      }

      if (sh.comments[Model.key(r, c)]) {
        const tri = document.createElement('i');
        tri.className = 'tb-note-tri';
        div.append(tri);
      }

      // Buton filtru pe rândul de antet al filtrului
      if (sh.filter && r === sh.filter.r1 && c >= sh.filter.c1 && c <= sh.filter.c2) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'tb-flt-btn' + (sh.filter.cols[c] ? ' on' : '');
        fb.textContent = '▾';
        fb.addEventListener('pointerdown', e => {
          e.stopPropagation();
          onFilterClick?.(c, fb);
        });
        div.append(fb);
      }

      return div;
    }

    function renderCellsRange(targetEl, sh, si, rStart, rEnd, cStart, cEnd, offsetX = 0, offsetY = 0) {
      const frag = document.createDocumentFragment();
      const renderedMerges = new Set();

      for (let r = rStart; r <= rEnd; r++) {
        const h = state.rowH[r];
        if (!h) continue;
        const y = state.rowY[r] - offsetY;
        for (let c = cStart; c <= cEnd; c++) {
          const w = state.colW[c];
          if (!w) continue;
          const m = wb.findMergeAt(si, r, c);
          if (m) {
            const mk = m.r1 + ',' + m.c1;
            if (renderedMerges.has(mk)) continue;
            if (m.r1 !== r || m.c1 !== c) continue;
            renderedMerges.add(mk);
            const mw = state.colX[Math.min(sh.cols, m.c2 + 1)] - state.colX[m.c1];
            const mh = state.rowY[Math.min(sh.rows, m.r2 + 1)] - state.rowY[m.r1];
            frag.append(createCellDom(sh, si, m.r1, m.c1, state.colX[m.c1] - offsetX, state.rowY[m.r1] - offsetY, mw, mh));
          } else {
            frag.append(createCellDom(sh, si, r, c, state.colX[c] - offsetX, y, w, h));
          }
        }
      }
      targetEl.replaceChildren(frag);
    }

    function renderHeaders(rStart, rEnd, cStart, cEnd) {
      const sh = currentSheet();
      const z = state.zoom;
      const sl = scrollEl.scrollLeft;
      const st = scrollEl.scrollTop;
      const { r1, c1, r2, c2 } = state.sel;
      const fr = Math.min(sh.frozenRows || 0, sh.rows);
      const fc = Math.min(sh.frozenCols || 0, sh.cols);

      // Antete coloane
      const colFrag = document.createDocumentFragment();
      const drawColHdr = (c, leftPx, isFrozen) => {
        const w = state.colW[c] * z;
        if (!w) return;
        const d = document.createElement('div');
        d.className = 'tb-ch' + (c >= c1 && c <= c2 ? ' sel' : '');
        d.style.cssText = `left:${leftPx}px;width:${w}px` + (isFrozen ? ';z-index:3' : '');
        d.dataset.c = c;
        d.textContent = Model.colToName(c);
        const res = document.createElement('div');
        res.className = 'tb-col-res';
        res.dataset.c = c;
        d.append(res);
        colFrag.append(d);
      };
      for (let c = 0; c < fc; c++) drawColHdr(c, ROW_HDR_W + state.colX[c] * z, true);
      for (let c = Math.max(fc, cStart); c <= cEnd; c++) drawColHdr(c, ROW_HDR_W + state.colX[c] * z - sl, false);
      colHeadersEl.replaceChildren(colFrag);

      // Antete rânduri
      const rowFrag = document.createDocumentFragment();
      const drawRowHdr = (r, topPx, isFrozen) => {
        const h = state.rowH[r] * z;
        if (!h) return;
        const d = document.createElement('div');
        d.className = 'tb-rh' + (r >= r1 && r <= r2 ? ' sel' : '');
        d.style.cssText = `top:${topPx}px;height:${h}px` + (isFrozen ? ';z-index:3' : '');
        d.dataset.r = r;
        d.textContent = String(r + 1);
        const res = document.createElement('div');
        res.className = 'tb-row-res';
        res.dataset.r = r;
        d.append(res);
        rowFrag.append(d);
      };
      for (let r = 0; r < fr; r++) drawRowHdr(r, COL_HDR_H + state.rowY[r] * z, true);
      for (let r = Math.max(fr, rStart); r <= rEnd; r++) drawRowHdr(r, COL_HDR_H + state.rowY[r] * z - st, false);
      rowHeadersEl.replaceChildren(rowFrag);
    }

    function renderSelection() {
      const sh = currentSheet();
      if (!sh || !state.colX) return;
      const { r, c, r1, c1, r2, c2 } = state.sel;
      const x1 = state.colX[c1], y1 = state.rowY[r1];
      const x2 = state.colX[Math.min(sh.cols, c2 + 1)], y2 = state.rowY[Math.min(sh.rows, r2 + 1)];
      const w = Math.max(2, x2 - x1), h = Math.max(2, y2 - y1);

      selBoxEl.style.cssText = `left:${x1}px;top:${y1}px;width:${w}px;height:${h}px;`;
      const multi = r1 !== r2 || c1 !== c2;
      selBoxEl.classList.toggle('multi', multi);

      const ax = state.colX[c], ay = state.rowY[r];
      const aw = state.colW[c] || Model.DEFAULT_COL_W, ah = state.rowH[r] || defaultRowH();
      activeBoxEl.style.cssText = `left:${ax}px;top:${ay}px;width:${aw}px;height:${ah}px;`;

      fillHandleEl.style.cssText = `left:${x1 + w - 5}px;top:${y1 + h - 5}px;`;
      const showTouch = isMobile();
      touchHandleTL.style.display = showTouch ? 'block' : 'none';
      touchHandleBR.style.display = showTouch ? 'block' : 'none';
      if (showTouch) {
        touchHandleTL.style.cssText = `display:block;left:${x1 - 7}px;top:${y1 - 7}px;`;
        touchHandleBR.style.cssText = `display:block;left:${x1 + w - 7}px;top:${y1 + h - 7}px;`;
      }

      // Validare dropdown pe celula activă
      const valRule = sh.validations[Model.key(r, c)];
      if (valRule && valRule.type === 'list') {
        valDropBtn.classList.remove('hidden');
        valDropBtn.style.cssText = `left:${ax + aw - 22}px;top:${ay + 2}px;height:${Math.max(20, ah - 4)}px;`;
      } else {
        valDropBtn.classList.add('hidden');
      }

      // Chenar copiere/tăiere
      if (state.copyBox && state.copyBox.sheetIdx === getSheetIdx()) {
        const cb = state.copyBox;
        const cx1 = state.colX[cb.c1], cy1 = state.rowY[cb.r1];
        const cx2 = state.colX[cb.c2 + 1], cy2 = state.rowY[cb.r2 + 1];
        copyBoxEl.classList.remove('hidden');
        copyBoxEl.style.cssText = `left:${cx1}px;top:${cy1}px;width:${cx2 - cx1}px;height:${cy2 - cy1}px;`;
      } else {
        copyBoxEl.classList.add('hidden');
      }
    }

    function renderCharts() {
      const si = getSheetIdx();
      const sh = currentSheet();
      if (!sh) return;
      chartsLayer.replaceChildren();
      for (const ch of sh.charts || []) {
        const box = document.createElement('div');
        box.className = 'tb-chart-box';
        box.style.cssText = `left:${ch.x}px;top:${ch.y}px;width:${ch.w}px;height:${ch.h}px;`;

        const hdr = document.createElement('div');
        hdr.className = 'tb-chart-hdr';
        const ttl = document.createElement('span');
        ttl.textContent = ch.title || 'Grafic';
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.textContent = '✎';
        editBtn.title = 'Editează grafic';
        editBtn.onclick = e => { e.stopPropagation(); onChartAction?.('edit', ch); };
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.textContent = '×';
        delBtn.title = 'Șterge grafic';
        delBtn.onclick = e => { e.stopPropagation(); onChartAction?.('delete', ch); };
        hdr.append(ttl, editBtn, delBtn);

        const canvas = document.createElement('canvas');
        canvas.className = 'tb-chart-cv';
        const resizer = document.createElement('div');
        resizer.className = 'tb-chart-res';

        box.append(hdr, canvas, resizer);
        chartsLayer.append(box);
        Charts.renderChartCanvas(canvas, wb, si, ch, state.isLight);

        // Mutare grafic
        hdr.addEventListener('pointerdown', e => {
          if (e.target.tagName === 'BUTTON') return;
          e.stopPropagation();
          const x0 = e.clientX, y0 = e.clientY, cx0 = ch.x, cy0 = ch.y;
          const mv = ev => {
            ch.x = Math.max(0, cx0 + (ev.clientX - x0) / state.zoom);
            ch.y = Math.max(0, cy0 + (ev.clientY - y0) / state.zoom);
            box.style.left = ch.x + 'px';
            box.style.top = ch.y + 'px';
          };
          const up = () => {
            window.removeEventListener('pointermove', mv);
            window.removeEventListener('pointerup', up);
            wb.dirty = true;
          };
          window.addEventListener('pointermove', mv);
          window.addEventListener('pointerup', up);
        });

        // Redimensionare grafic
        resizer.addEventListener('pointerdown', e => {
          e.stopPropagation();
          const x0 = e.clientX, y0 = e.clientY, w0 = ch.w, h0 = ch.h;
          const mv = ev => {
            ch.w = Math.max(200, w0 + (ev.clientX - x0) / state.zoom);
            ch.h = Math.max(150, h0 + (ev.clientY - y0) / state.zoom);
            box.style.width = ch.w + 'px';
            box.style.height = ch.h + 'px';
            Charts.renderChartCanvas(canvas, wb, si, ch, state.isLight);
          };
          const up = () => {
            window.removeEventListener('pointermove', mv);
            window.removeEventListener('pointerup', up);
            wb.dirty = true;
          };
          window.addEventListener('pointermove', mv);
          window.addEventListener('pointerup', up);
        });
      }
    }

    function renderNow() {
      state.rafPending = false;
      const si = getSheetIdx();
      const sh = currentSheet();
      if (!sh || !state.colX) return;

      const z = state.zoom;
      const vw = Math.max(200, scrollEl.clientWidth - ROW_HDR_W) / z;
      const vh = Math.max(200, scrollEl.clientHeight - COL_HDR_H) / z;
      const sx = scrollEl.scrollLeft / z;
      const sy = scrollEl.scrollTop / z;

      const rStart = Math.max(0, lowerBound(state.rowY, sh.rows, sy) - 1);
      const rEnd = Math.min(sh.rows - 1, lowerBound(state.rowY, sh.rows, sy + vh) + 2);
      const cStart = Math.max(0, lowerBound(state.colX, sh.cols, sx) - 1);
      const cEnd = Math.min(sh.cols - 1, lowerBound(state.colX, sh.cols, sx + vw) + 2);

      renderCellsRange(cellsLayer, sh, si, rStart, rEnd, cStart, cEnd);

      // Panouri înghețate
      const fr = Math.min(sh.frozenRows || 0, sh.rows);
      const fc = Math.min(sh.frozenCols || 0, sh.cols);
      if (fr > 0) {
        const fh = state.rowY[fr];
        frozenRowsLayer.style.cssText = `display:block;top:${sy}px;left:0;width:${state.totalW}px;height:${fh}px;`;
        renderCellsRange(frozenRowsLayer, sh, si, 0, fr - 1, cStart, cEnd, 0, 0);
      } else {
        frozenRowsLayer.style.display = 'none';
      }

      if (fc > 0) {
        const fw = state.colX[fc];
        frozenColsLayer.style.cssText = `display:block;left:${sx}px;top:0;width:${fw}px;height:${state.totalH}px;`;
        renderCellsRange(frozenColsLayer, sh, si, rStart, rEnd, 0, fc - 1, 0, 0);
      } else {
        frozenColsLayer.style.display = 'none';
      }

      if (fr > 0 && fc > 0) {
        frozenCornerLayer.style.cssText = `display:block;left:${sx}px;top:${sy}px;width:${state.colX[fc]}px;height:${state.rowY[fr]}px;`;
        renderCellsRange(frozenCornerLayer, sh, si, 0, fr - 1, 0, fc - 1, 0, 0);
      } else {
        frozenCornerLayer.style.display = 'none';
      }

      renderHeaders(rStart, rEnd, cStart, cEnd);
      renderSelection();
    }

    function scheduleRender() {
      if (state.rafPending) return;
      state.rafPending = true;
      requestAnimationFrame(renderNow);
    }

    function refreshAll() {
      recomputeMetrics();
      renderNow();
      renderCharts();
    }

    function pointToCell(clientX, clientY) {
      const sh = currentSheet();
      const rect = scrollEl.getBoundingClientRect();
      const z = state.zoom;
      const lx = (clientX - rect.left - ROW_HDR_W + scrollEl.scrollLeft) / z;
      const ly = (clientY - rect.top - COL_HDR_H + scrollEl.scrollTop) / z;
      const c = Math.max(0, Math.min(sh.cols - 1, lowerBound(state.colX, sh.cols, Math.max(0, lx))));
      const r = Math.max(0, Math.min(sh.rows - 1, lowerBound(state.rowY, sh.rows, Math.max(0, ly))));
      return { r, c };
    }

    function ensureVisible(r, c) {
      const sh = currentSheet();
      if (!sh || !state.colX) return;
      const z = state.zoom;
      const x1 = state.colX[c] * z, x2 = (state.colX[c] + (state.colW[c] || Model.DEFAULT_COL_W)) * z;
      const y1 = state.rowY[r] * z, y2 = (state.rowY[r] + (state.rowH[r] || defaultRowH())) * z;
      const vw = scrollEl.clientWidth - ROW_HDR_W;
      const vh = scrollEl.clientHeight - COL_HDR_H;
      const fh = state.rowY[Math.min(sh.frozenRows || 0, sh.rows)] * z;
      const fw = state.colX[Math.min(sh.frozenCols || 0, sh.cols)] * z;

      if (x1 < scrollEl.scrollLeft + fw && c >= (sh.frozenCols || 0)) scrollEl.scrollLeft = Math.max(0, x1 - fw);
      else if (x2 > scrollEl.scrollLeft + vw) scrollEl.scrollLeft = x2 - vw;
      if (y1 < scrollEl.scrollTop + fh && r >= (sh.frozenRows || 0)) scrollEl.scrollTop = Math.max(0, y1 - fh);
      else if (y2 > scrollEl.scrollTop + vh) scrollEl.scrollTop = y2 - vh;
    }

    function setSelection(r, c, r2 = r, c2 = c, keepActive = false) {
      const sh = currentSheet();
      const clampR = v => Math.max(0, Math.min(sh.rows - 1, v));
      const clampC = v => Math.max(0, Math.min(sh.cols - 1, v));
      r = clampR(r); c = clampC(c); r2 = clampR(r2); c2 = clampC(c2);
      const n = Model.normalizeRange(r, c, r2, c2);
      state.sel = {
        r: keepActive ? state.sel.r : r,
        c: keepActive ? state.sel.c : c,
        r1: n.r1, c1: n.c1, r2: n.r2, c2: n.c2,
      };
      ensureVisible(keepActive ? r2 : r, keepActive ? c2 : c);
      renderSelection();
      scheduleRender();
      onSelectionChange?.(state.sel);
    }

    // Editare inline
    function startEdit(initialChar) {
      const { r, c } = state.sel;
      const si = getSheetIdx();
      const sh = currentSheet();
      const cell = wb.getCell(si, r, c);
      const val = initialChar != null ? initialChar : (cell?.raw ?? '');
      state.editing = { r, c, sheetIdx: si };

      // Pe telefon cu ecran mic, folosim bara de formule de sus dacă tastatura ar acoperi
      const ax = state.colX[c], ay = state.rowY[r];
      const aw = Math.max(120, state.colW[c] || Model.DEFAULT_COL_W), ah = state.rowH[r] || defaultRowH();
      inlineEditor.classList.remove('hidden');
      inlineEditor.style.cssText = `left:${ax}px;top:${ay}px;min-width:${aw}px;height:${ah}px;`;
      inlineEditor.value = val;
      inlineEditor.focus();
      if (initialChar == null) inlineEditor.setSelectionRange(val.length, val.length);
      onStartEdit?.(r, c, val);
    }

    function commitEdit(moveDir) {
      if (!state.editing) return;
      const { r, c, sheetIdx } = state.editing;
      const val = inlineEditor.value;
      inlineEditor.classList.add('hidden');
      state.editing = null;
      onCommitEdit?.(sheetIdx, r, c, val, moveDir);
      rootEl.focus({ preventScroll: true });
    }

    function cancelEdit() {
      if (!state.editing) return;
      inlineEditor.classList.add('hidden');
      state.editing = null;
      onCancelEdit?.();
      rootEl.focus({ preventScroll: true });
    }

    inlineEditor.addEventListener('input', () => onEditInput?.(inlineEditor.value, inlineEditor));
    inlineEditor.addEventListener('keydown', e => {
      // stopPropagation: editorul e în rootEl; altfel tasta ajunge și la scurtăturile grilei (Enter muta de două ori)
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitEdit(e.shiftKey ? 'up' : 'down'); }
      else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); commitEdit(e.shiftKey ? 'left' : 'right'); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelEdit(); }
      else if (e.key === 'F4') { e.preventDefault(); e.stopPropagation(); onF4?.(inlineEditor); }
    });

    // Evenimente grilă (selecție, dublu-clic, long-press, referințe formule)
    let lastTap = { t: 0, r: -1, c: -1 };
    let lpTimer = 0;

    scrollEl.addEventListener('scroll', scheduleRender, { passive: true });

    canvasWrap.addEventListener('pointerdown', e => {
      if (e.target === inlineEditor || e.target.closest('.tb-chart-box') || e.target === valDropBtn) return;
      if (e.button === 2) {
        const pos = pointToCell(e.clientX, e.clientY);
        if (pos.r < state.sel.r1 || pos.r > state.sel.r2 || pos.c < state.sel.c1 || pos.c > state.sel.c2) {
          setSelection(pos.r, pos.c);
        }
        return;
      }

      const pos = pointToCell(e.clientX, e.clientY);

      // Dacă edităm o formulă, clic pe celule inserează referința!
      if (isFormulaEditing?.()) {
        e.preventDefault();
        const anchor = pos;
        insertRefIntoFormula?.(anchor.r, anchor.c, anchor.r, anchor.c);
        const mv = ev => {
          const cur = pointToCell(ev.clientX, ev.clientY);
          insertRefIntoFormula?.(anchor.r, anchor.c, cur.r, cur.c, true);
        };
        const up = () => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
          getActiveEditorEl?.()?.focus();
        };
        window.addEventListener('pointermove', mv);
        window.addEventListener('pointerup', up);
        return;
      }

      if (state.editing) commitEdit(null);
      // clicul pe celulă trebuie să dea tastatura grilei (altfel primul text tastat se pierde)
      if (document.activeElement !== rootEl) rootEl.focus({ preventScroll: true });

      // Pensulă de format activă?
      if (state.formatPainterSrc) {
        const src = state.formatPainterSrc;
        state.formatPainterSrc = null;
        rootEl.classList.remove('painter-on');
        wb.copyFormat(getSheetIdx(), src, { r1: pos.r, c1: pos.c, r2: pos.r, c2: pos.c });
        setSelection(pos.r, pos.c);
        refreshAll();
        return;
      }

      if (e.shiftKey) {
        setSelection(state.sel.r, state.sel.c, pos.r, pos.c, true);
      } else {
        setSelection(pos.r, pos.c);
      }

      // Dublu-tap / dublu-clic -> editare
      const now = Date.now();
      if (now - lastTap.t < 320 && lastTap.r === pos.r && lastTap.c === pos.c) {
        lastTap.t = 0;
        startEdit(null);
        return;
      }
      lastTap = { t: now, r: pos.r, c: pos.c };

      // Long-press pe mobil -> meniu contextual
      clearTimeout(lpTimer);
      const sx = e.clientX, sy = e.clientY;
      lpTimer = setTimeout(() => {
        lpTimer = 0;
        onContextMenu?.(pos.r, pos.c, sx, sy);
      }, 520);

      // Drag pentru selecție (mouse sau desktop; pe touch lăsăm scroll nativ dacă mișcă imediat, sau mânerele!)
      const isMouse = e.pointerType === 'mouse';
      const mv = ev => {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { clearTimeout(lpTimer); lpTimer = 0; }
        if (isMouse) {
          const cur = pointToCell(ev.clientX, ev.clientY);
          setSelection(pos.r, pos.c, cur.r, cur.c, true);
        }
      };
      const up = () => {
        clearTimeout(lpTimer); lpTimer = 0;
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });

    canvasWrap.addEventListener('contextmenu', e => {
      e.preventDefault();
      clearTimeout(lpTimer);
      const pos = pointToCell(e.clientX, e.clientY);
      onContextMenu?.(pos.r, pos.c, e.clientX, e.clientY);
    });

    // Mâner umplere automată
    fillHandleEl.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      const src = { r1: state.sel.r1, c1: state.sel.c1, r2: state.sel.r2, c2: state.sel.c2 };
      let dst = { ...src };
      fillPreviewEl.classList.remove('hidden');

      const updatePrev = cur => {
        const dr = cur.r - src.r2, dc = cur.c - src.c2;
        if (dr >= dc && cur.r > src.r2) dst = { r1: src.r1, c1: src.c1, r2: cur.r, c2: src.c2 };
        else if (cur.c > src.c2) dst = { r1: src.r1, c1: src.c1, r2: src.r2, c2: cur.c };
        else dst = { ...src };
        const x1 = state.colX[dst.c1], y1 = state.rowY[dst.r1];
        const x2 = state.colX[dst.c2 + 1], y2 = state.rowY[dst.r2 + 1];
        fillPreviewEl.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${y2 - y1}px;`;
      };

      const mv = ev => updatePrev(pointToCell(ev.clientX, ev.clientY));
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        fillPreviewEl.classList.add('hidden');
        if (dst.r2 !== src.r2 || dst.c2 !== src.c2) {
          wb.autoFill(getSheetIdx(), src, dst);
          setSelection(dst.r1, dst.c1, dst.r2, dst.c2);
          refreshAll();
        }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });

    // Mânere selecție pe telefon
    function bindTouchHandle(handleEl, isTL) {
      handleEl.addEventListener('pointerdown', e => {
        e.stopPropagation();
        e.preventDefault();
        const fixedR = isTL ? state.sel.r2 : state.sel.r1;
        const fixedC = isTL ? state.sel.c2 : state.sel.c1;
        const mv = ev => {
          const cur = pointToCell(ev.clientX, ev.clientY);
          setSelection(fixedR, fixedC, cur.r, cur.c, true);
        };
        const up = () => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', mv);
        window.addEventListener('pointerup', up);
      });
    }
    bindTouchHandle(touchHandleTL, true);
    bindTouchHandle(touchHandleBR, false);

    valDropBtn.addEventListener('click', e => {
      e.stopPropagation();
      const { r, c } = state.sel;
      onValidationDropdown?.(r, c, valDropBtn);
    });

    // Antete coloane & redimensionare
    colHeadersEl.addEventListener('pointerdown', e => {
      const sh = currentSheet();
      const res = e.target.closest('.tb-col-res');
      if (res) {
        e.stopPropagation();
        const c = +res.dataset.c;
        const w0 = sh.colWidths[c] || Model.DEFAULT_COL_W;
        const x0 = e.clientX;
        // Dublu clic pe margine -> potrivire automată
        if (e.detail === 2) {
          autoFitColumn(c);
          return;
        }
        const mv = ev => {
          sh.colWidths[c] = Math.max(28, Math.min(500, Math.round(w0 + (ev.clientX - x0) / state.zoom)));
          recomputeMetrics();
          scheduleRender();
        };
        const up = () => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
          wb.dirty = true;
        };
        window.addEventListener('pointermove', mv);
        window.addEventListener('pointerup', up);
        return;
      }
      const ch = e.target.closest('.tb-ch');
      if (ch) {
        const c = +ch.dataset.c;
        setSelection(0, c, sh.rows - 1, c);
      }
    });

    // Antete rânduri & redimensionare
    rowHeadersEl.addEventListener('pointerdown', e => {
      const sh = currentSheet();
      const res = e.target.closest('.tb-row-res');
      if (res) {
        e.stopPropagation();
        const r = +res.dataset.r;
        const h0 = sh.rowHeights[r] || defaultRowH();
        const y0 = e.clientY;
        const mv = ev => {
          sh.rowHeights[r] = Math.max(20, Math.min(300, Math.round(h0 + (ev.clientY - y0) / state.zoom)));
          recomputeMetrics();
          scheduleRender();
        };
        const up = () => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
          wb.dirty = true;
        };
        window.addEventListener('pointermove', mv);
        window.addEventListener('pointerup', up);
        return;
      }
      const rh = e.target.closest('.tb-rh');
      if (rh) {
        const r = +rh.dataset.r;
        setSelection(r, 0, r, sh.cols - 1);
      }
    });

    cornerEl.addEventListener('click', () => {
      const sh = currentSheet();
      setSelection(0, 0, sh.rows - 1, sh.cols - 1);
    });

    function autoFitColumn(c) {
      const si = getSheetIdx();
      const sh = currentSheet();
      const b = wb.getSheetUsedBounds(si);
      let maxLen = 4;
      for (let r = 0; r <= Math.min(b.maxR, 1000); r++) {
        const d = wb.getCellDisplay(si, r, c);
        if (d.length > maxLen) maxLen = d.length;
      }
      sh.colWidths[c] = Math.max(60, Math.min(360, maxLen * 8 + 24));
      wb.dirty = true;
      refreshAll();
    }

    // Zoom prin ciupire pe telefon (2 degete)
    let pinch = null;
    scrollEl.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinch = { d, z: state.zoom };
      }
    }, { passive: true });
    scrollEl.addEventListener('touchmove', e => {
      if (pinch && e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        setZoom(Math.max(0.5, Math.min(2.0, pinch.z * (d / pinch.d))));
      }
    }, { passive: true });
    scrollEl.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; }, { passive: true });

    function setZoom(z) {
      state.zoom = Math.max(0.5, Math.min(2.0, Math.round(z * 20) / 20));
      recomputeMetrics();
      renderNow();
    }

    // Salt la marginea datelor (Ctrl + săgeți)
    function jumpEdge(dr, dc) {
      const si = getSheetIdx();
      const sh = currentSheet();
      let { r, c } = state.sel;
      const isPop = (rr, cc) => {
        const cell = wb.getCell(si, rr, cc);
        return !!(cell && cell.raw !== '');
      };
      const startPop = isPop(r, c);
      const nextPop = (r + dr >= 0 && r + dr < sh.rows && c + dc >= 0 && c + dc < sh.cols) && isPop(r + dr, c + dc);
      if (startPop && nextPop) {
        while (r + dr >= 0 && r + dr < sh.rows && c + dc >= 0 && c + dc < sh.cols && isPop(r + dr, c + dc)) {
          r += dr; c += dc;
        }
      } else {
        let nr = r + dr, nc = c + dc;
        const limit = 2500;
        let steps = 0;
        while (nr >= 0 && nr < sh.rows && nc >= 0 && nc < sh.cols && !isPop(nr, nc) && steps < limit) {
          nr += dr; nc += dc; steps++;
        }
        if (nr >= 0 && nr < sh.rows && nc >= 0 && nc < sh.cols && isPop(nr, nc)) { r = nr; c = nc; }
        else {
          const b = wb.getSheetUsedBounds(si);
          r = dr > 0 ? Math.max(r, b.maxR) : dr < 0 ? 0 : r;
          c = dc > 0 ? Math.max(c, b.maxC) : dc < 0 ? 0 : c;
        }
      }
      return { r, c };
    }

    return {
      rootEl,
      scrollEl,
      inlineEditor,
      state,
      refreshAll,
      scheduleRender,
      renderSelection,
      renderCharts,
      setSelection,
      startEdit,
      commitEdit,
      cancelEdit,
      setZoom,
      autoFitColumn,
      jumpEdge,
      setFormatPainter(src) {
        state.formatPainterSrc = src;
        rootEl.classList.toggle('painter-on', !!src);
      },
      setCopyBox(box) {
        state.copyBox = box;
        renderSelection();
      },
      setTheme(isLight) {
        state.isLight = !!isLight;
        renderCharts();
      },
      focus() { rootEl.focus({ preventScroll: true }); },
    };
  }

  return { createGrid, ROW_HDR_W, COL_HDR_H };
});
