// Import / Export (.xlsx, .xls, .ods, .csv), clipboard TSV și salvare ciornă (IndexedDB / localStorage)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./model.js'));
  } else {
    root.TabelIO = factory(root.TabelModel);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Model) {
  'use strict';

  const FMT_TO_Z = {
    general: 'General',
    number: '#,##0.00',
    currency: '#,##0.00 "lei"',
    percent: '0.00%',
    date: 'dd.mm.yyyy',
    time: 'hh:mm',
    scientific: '0.00E+00',
    text: '@',
  };

  function resolveZ(numFmt) {
    if (!numFmt) return undefined;
    const low = String(numFmt).toLowerCase();
    return FMT_TO_Z[low] || numFmt;
  }

  function workbookToXLSXObject(wb, XLSX) {
    const xwb = XLSX.utils.book_new();
    xwb.Workbook = { Names: [] };

    for (let si = 0; si < wb.sheets.length; si++) {
      const sh = wb.sheets[si];
      const ws = {};
      let maxR = 0, maxC = 0, hasAny = false;

      for (const [k, cell] of Object.entries(sh.cells)) {
        const [r, c] = Model.parseKey(k);
        const note = sh.comments[k];
        if ((!cell || (cell.raw === '' && !cell.numFmt && !cell.style)) && !note) continue;
        hasAny = true;
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;

        const addr = XLSX.utils.encode_cell({ r, c });
        const raw = cell?.raw ?? '';
        const val = wb.getCellValue(si, r, c);
        const wsCell = {};

        if (typeof raw === 'string' && raw.startsWith('=')) {
          wsCell.f = raw.slice(1);
          if (typeof val === 'number' && isFinite(val)) { wsCell.t = 'n'; wsCell.v = val; }
          else if (typeof val === 'boolean') { wsCell.t = 'b'; wsCell.v = val; }
          else if (val && typeof val === 'object' && val.value) { wsCell.t = 'e'; wsCell.v = 0; wsCell.w = val.value; }
          else { wsCell.t = 's'; wsCell.v = val == null ? '' : String(val); }
        } else if (typeof val === 'number' && isFinite(val)) {
          wsCell.t = 'n';
          wsCell.v = val;
        } else if (typeof val === 'boolean') {
          wsCell.t = 'b';
          wsCell.v = val;
        } else if (raw !== '') {
          wsCell.t = 's';
          wsCell.v = String(raw);
        } else {
          wsCell.t = 's';
          wsCell.v = '';
        }

        const z = resolveZ(cell?.numFmt);
        if (z && z !== 'General') wsCell.z = z;
        if (note) wsCell.c = [{ a: 'Tabel', t: String(note) }];
        if (cell?.style && Object.keys(cell.style).length) wsCell.s = cell.style;
        ws[addr] = wsCell;
      }

      // Include comentarii orfane
      for (const [k, note] of Object.entries(sh.comments || {})) {
        if (!note) continue;
        const [r, c] = Model.parseKey(k);
        const addr = XLSX.utils.encode_cell({ r, c });
        if (!ws[addr]) {
          hasAny = true;
          if (r > maxR) maxR = r;
          if (c > maxC) maxC = c;
          ws[addr] = { t: 's', v: '', c: [{ a: 'Tabel', t: String(note) }] };
        }
      }

      ws['!ref'] = hasAny ? XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } }) : 'A1';

      // Lățimi coloane & ascunse
      const maxColMeta = Math.max(
        maxC,
        ...Object.keys(sh.colWidths || {}).map(Number),
        ...Object.keys(sh.hiddenCols || {}).map(Number),
        -1
      );
      if (maxColMeta >= 0) {
        const cols = [];
        for (let c = 0; c <= maxColMeta; c++) {
          const w = sh.colWidths[c];
          const hid = !!sh.hiddenCols[c];
          if (w != null || hid) {
            const meta = {};
            if (w != null) meta.wpx = Math.round(w);
            if (hid) meta.hidden = true;
            cols[c] = meta;
          } else {
            cols[c] = {};
          }
        }
        ws['!cols'] = cols;
      }

      // Înălțimi rânduri & ascunse
      const maxRowMeta = Math.max(
        maxR,
        ...Object.keys(sh.rowHeights || {}).map(Number),
        ...Object.keys(sh.hiddenRows || {}).map(Number),
        -1
      );
      if (maxRowMeta >= 0) {
        const rows = [];
        for (let r = 0; r <= maxRowMeta; r++) {
          const h = sh.rowHeights[r];
          const hid = !!sh.hiddenRows[r];
          if (h != null || hid) {
            const meta = {};
            if (h != null) meta.hpx = Math.round(h);
            if (hid) meta.hidden = true;
            rows[r] = meta;
          } else {
            rows[r] = {};
          }
        }
        ws['!rows'] = rows;
      }

      if (sh.merges?.length) {
        ws['!merges'] = sh.merges.map(m => ({ s: { r: m.r1, c: m.c1 }, e: { r: m.r2, c: m.c2 } }));
      }

      XLSX.utils.book_append_sheet(xwb, ws, sh.name);
    }

    for (const [name, expr] of Object.entries(wb.namedExprs || {})) {
      xwb.Workbook.Names.push({ Name: name, Ref: String(expr).replace(/^=/, '') });
    }
    return xwb;
  }

  function exportBytes(wb, XLSX, ext = 'xlsx') {
    const fmt = String(ext || 'xlsx').toLowerCase().replace(/^\./, '');
    if (fmt === 'csv') {
      const sh = wb.sheets[wb.activeSheet];
      const bounds = wb.getSheetUsedBounds(wb.activeSheet);
      const lines = [];
      for (let r = 0; r <= bounds.maxR; r++) {
        const row = [];
        for (let c = 0; c <= bounds.maxC; c++) {
          const v = wb.getCellDisplay(wb.activeSheet, r, c);
          const s = String(v ?? '');
          row.push(/[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
        }
        lines.push(row.join(','));
      }
      return new TextEncoder().encode('\uFEFF' + lines.join('\r\n'));
    }
    const xwb = workbookToXLSXObject(wb, XLSX);
    const bookType = fmt === 'ods' ? 'ods' : fmt === 'xls' ? 'biff8' : 'xlsx';
    const out = XLSX.write(xwb, { type: 'array', bookType, cellStyles: true });
    return new Uint8Array(out);
  }

  function detectCsvDelimiter(text) {
    const sample = text.split(/\r?\n/).slice(0, 5).join('\n');
    const counts = { ';': 0, ',': 0, '\t': 0 };
    let inQ = false;
    for (const ch of sample) {
      if (ch === '"') inQ = !inQ;
      else if (!inQ && counts[ch] != null) counts[ch]++;
    }
    if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) return '\t';
    if (counts[';'] > counts[',']) return ';';
    return ',';
  }

  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, '');
    const delim = detectCsvDelimiter(clean);
    const rows = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQ) {
        if (ch === '"' && clean[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else {
        if (ch === '"') inQ = true;
        else if (ch === delim) { row.push(cur); cur = ''; }
        else if (ch === '\r' && clean[i + 1] === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += ch;
      }
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  function importBytes(data, fileName, XLSX, HyperFormula) {
    const wb = Model.createWorkbook(HyperFormula, { fileName: fileName || 'Document.xlsx' });
    const isCsv = /\.csv$/i.test(fileName || '');

    if (isCsv) {
      const txt = typeof data === 'string' ? data : new TextDecoder('utf-8').decode(data);
      const rows = parseCsvText(txt);
      const sh = wb.sheets[0];
      sh.rows = Math.max(Model.DEFAULT_ROWS, rows.length + 200);
      const maxC = rows.reduce((m, r) => Math.max(m, r.length), 0);
      sh.cols = Math.max(Model.DEFAULT_COLS, maxC + 20);
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          const v = rows[r][c];
          if (v !== '') sh.cells[Model.key(r, c)] = { raw: v };
        }
      }
      wb.rebuildHF();
      wb.dirty = false;
      return wb;
    }

    const type = typeof data === 'string' ? 'string' : 'array';
    const xwb = XLSX.read(data, { type, cellFormula: true, cellNF: true, cellStyles: true });
    wb.sheets = [];

    for (const sName of xwb.SheetNames) {
      const ws = xwb.Sheets[sName];
      const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
      const sh = Model.createSheetObj(
        sName,
        Math.max(Model.DEFAULT_ROWS, ref.e.r + 200),
        Math.max(Model.DEFAULT_COLS, ref.e.c + 20)
      );

      for (const addr of Object.keys(ws)) {
        if (addr[0] === '!') continue;
        const wc = ws[addr];
        if (!wc) continue;
        const pos = XLSX.utils.decode_cell(addr);
        const k = Model.key(pos.r, pos.c);

        let raw = '';
        if (wc.f) {
          raw = '=' + wc.f;
        } else if (wc.t === 'b') {
          raw = wc.v ? 'TRUE' : 'FALSE';
        } else if (wc.t === 'n' && wc.v != null) {
          raw = String(wc.v);
        } else if (wc.v != null) {
          raw = String(wc.v);
        }

        const cellObj = { raw };
        if (wc.z && wc.z !== 'General') cellObj.numFmt = wc.z;
        if (wc.s && typeof wc.s === 'object') {
          const st = {};
          if (wc.s.bold) st.bold = true;
          if (wc.s.italic) st.italic = true;
          if (wc.s.underline) st.underline = true;
          if (wc.s.strike) st.strike = true;
          if (wc.s.bg) st.bg = wc.s.bg;
          if (wc.s.fg) st.fg = wc.s.fg;
          if (wc.s.align) st.align = wc.s.align;
          if (wc.s.valign) st.valign = wc.s.valign;
          if (wc.s.wrap) st.wrap = wc.s.wrap;
          if (wc.s.size) st.size = wc.s.size;
          if (wc.s.border) st.border = wc.s.border;
          if (Object.keys(st).length) cellObj.style = st;
        }
        if (raw !== '' || cellObj.numFmt || cellObj.style) {
          sh.cells[k] = cellObj;
        }
        if (Array.isArray(wc.c) && wc.c.length) {
          sh.comments[k] = wc.c.map(x => x.t).filter(Boolean).join('\n');
        }
      }

      if (Array.isArray(ws['!cols'])) {
        ws['!cols'].forEach((colMeta, idx) => {
          if (!colMeta) return;
          if (colMeta.wpx) sh.colWidths[idx] = Math.max(24, Math.min(600, colMeta.wpx));
          else if (colMeta.wch) sh.colWidths[idx] = Math.max(24, Math.min(600, Math.round(colMeta.wch * 8)));
          if (colMeta.hidden) sh.hiddenCols[idx] = true;
        });
      }
      if (Array.isArray(ws['!rows'])) {
        ws['!rows'].forEach((rowMeta, idx) => {
          if (!rowMeta) return;
          if (rowMeta.hpx) sh.rowHeights[idx] = Math.max(16, Math.min(400, rowMeta.hpx));
          else if (rowMeta.hpt) sh.rowHeights[idx] = Math.max(16, Math.min(400, Math.round(rowMeta.hpt * 1.33)));
          if (rowMeta.hidden) sh.hiddenRows[idx] = true;
        });
      }
      if (Array.isArray(ws['!merges'])) {
        sh.merges = ws['!merges'].map(m => Model.normalizeRange(m.s.r, m.s.c, m.e.r, m.e.c));
      }

      wb.sheets.push(sh);
    }

    if (!wb.sheets.length) wb.sheets.push(Model.createSheetObj('Foaie1'));

    if (xwb.Workbook?.Names) {
      for (const nm of xwb.Workbook.Names) {
        if (nm.Name && nm.Ref && !nm.Name.startsWith('_xlnm.')) {
          wb.namedExprs[nm.Name] = '=' + String(nm.Ref).replace(/^=/, '');
        }
      }
    }

    wb.rebuildHF();
    wb.dirty = false;
    return wb;
  }

  // Clipboard TSV (Excel / Google Sheets compatibil)
  function serializeTSV(wb, sheetIdx, range) {
    const n = Model.normalizeRange(range.r1, range.c1, range.r2, range.c2);
    const lines = [];
    for (let r = n.r1; r <= n.r2; r++) {
      const cols = [];
      for (let c = n.c1; c <= n.c2; c++) {
        const disp = wb.getCellDisplay(sheetIdx, r, c);
        const s = String(disp ?? '');
        cols.push(/[\t\n\r"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
      }
      lines.push(cols.join('\t'));
    }
    return lines.join('\n');
  }

  function parseTSV(text) {
    const clean = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rows = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQ) {
        if (ch === '"' && clean[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else {
        if (ch === '"' && cur === '') inQ = true;
        else if (ch === '\t') { row.push(cur); cur = ''; }
        else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += ch;
      }
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    // Elimină ultimul rând gol dacă textul s-a terminat cu \n
    if (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
    return rows;
  }

  // Salvare ciornă în IndexedDB (cu fallback la localStorage)
  const DB_NAME = 'mozaic-tabel-db';
  const STORE = 'drafts';
  function openIDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDraft(data) {
    const meta = { filePath: data.filePath, fileName: data.fileName, savedAt: Date.now(), dirty: !!data.dirty };
    try { localStorage.setItem('tabel_last_meta', JSON.stringify(meta)); } catch { /* ignore */ }
    try {
      const db = await openIDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(data, 'current');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      try {
        localStorage.setItem('tabel_draft_current', JSON.stringify(data));
        return true;
      } catch { return false; }
    }
  }

  async function loadDraft() {
    try {
      const db = await openIDB();
      const res = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get('current');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (res) return res;
    } catch { /* fallback */ }
    try {
      const s = localStorage.getItem('tabel_draft_current');
      return s ? JSON.parse(s) : null;
    } catch { return null; }
  }

  function getLastMeta() {
    try {
      const s = localStorage.getItem('tabel_last_meta');
      return s ? JSON.parse(s) : null;
    } catch { return null; }
  }

  function recordRecentFile(path, name, previewRows) {
    try {
      let list = JSON.parse(localStorage.getItem('tabel_recent_files') || '[]');
      list = list.filter(x => x.path !== path);
      list.unshift({ path, name, t: Date.now(), preview: previewRows || [] });
      localStorage.setItem('tabel_recent_files', JSON.stringify(list.slice(0, 15)));
      localStorage.setItem('tabel_last_meta', JSON.stringify({ filePath: path, fileName: name, savedAt: Date.now(), preview: previewRows || [] }));
    } catch { /* ignore */ }
  }

  function getRecentFiles() {
    try { return JSON.parse(localStorage.getItem('tabel_recent_files') || '[]'); }
    catch { return []; }
  }

  // Pregătire HTML pentru tipărire / Export PDF
  function buildPrintHtml(wb, sheetIdx, fitToPage) {
    const sh = wb.sheets[sheetIdx];
    const bounds = wb.getSheetUsedBounds(sheetIdx);
    const maxR = Math.min(bounds.maxR, 500);
    const maxC = Math.min(bounds.maxC, 50);
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    let rowsHtml = '';
    for (let r = 0; r <= maxR; r++) {
      if (sh.hiddenRows[r] || sh.filteredHidden[r]) continue;
      let tds = '';
      for (let c = 0; c <= maxC; c++) {
        if (sh.hiddenCols[c]) continue;
        const m = wb.findMergeAt(sheetIdx, r, c);
        if (m && (m.r1 !== r || m.c1 !== c)) continue;
        const span = m ? `${m.r2 > m.r1 ? ` rowspan="${m.r2 - m.r1 + 1}"` : ''}${m.c2 > m.c1 ? ` colspan="${m.c2 - m.c1 + 1}"` : ''}` : '';
        const cell = wb.getCell(sheetIdx, r, c);
        const st = cell?.style || {};
        const css = [];
        if (st.bold) css.push('font-weight:700');
        if (st.italic) css.push('font-style:italic');
        if (st.underline) css.push('text-decoration:underline');
        if (st.strike) css.push('text-decoration:line-through');
        if (st.bg) css.push('background:' + st.bg);
        if (st.fg) css.push('color:' + st.fg);
        if (st.align) css.push('text-align:' + st.align);
        if (st.size) css.push('font-size:' + st.size + 'px');
        const disp = wb.getCellDisplay(sheetIdx, r, c);
        tds += `<td${span}${css.length ? ` style="${css.join(';')}"` : ''}>${esc(disp)}</td>`;
      }
      rowsHtml += `<tr>${tds}</tr>`;
    }
    return `<!doctype html><html lang="ro"><head><meta charset="utf-8"><title>${esc(wb.fileName)} — ${esc(sh.name)}</title>
<style>
@page { size: auto; margin: 10mm; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #111; background: #fff; margin: 0; }
h3 { font-size: 13pt; margin: 0 0 8pt; font-weight: 600; }
table { border-collapse: collapse; width: ${fitToPage ? '100%' : 'auto'}; font-size: ${fitToPage ? '8.5pt' : '10pt'}; table-layout: ${fitToPage ? 'fixed' : 'auto'}; }
td { border: 1px solid #bbb; padding: 3pt 5pt; overflow-wrap: anywhere; vertical-align: middle; }
</style></head><body><h3>${esc(wb.fileName)} · ${esc(sh.name)}</h3><table><tbody>${rowsHtml}</tbody></table></body></html>`;
  }

  return {
    exportBytes,
    importBytes,
    serializeTSV,
    parseTSV,
    saveDraft,
    loadDraft,
    getLastMeta,
    recordRecentFile,
    getRecentFiles,
    buildPrintHtml,
  };
});
