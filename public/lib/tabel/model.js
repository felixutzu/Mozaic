// Motorul de date și formule al aplicației Tabel (compatibil Browser + Node.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TabelModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_ROWS = 10000;
  const DEFAULT_COLS = 200;
  const DEFAULT_COL_W = 100;
  const DEFAULT_ROW_H = 28;
  const RO_DAYS = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
  const RO_DAYS_SHORT = ['lun', 'mar', 'mie', 'joi', 'vin', 'sâm', 'dum'];
  const RO_MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  const RO_MONTHS_SHORT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'];

  function key(r, c) { return r + ',' + c; }
  function parseKey(k) { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }

  function colToName(c) {
    let s = '', n = c;
    while (n >= 0) {
      s = String.fromCharCode(65 + (n % 26)) + s;
      n = Math.floor(n / 26) - 1;
    }
    return s;
  }

  function nameToCol(name) {
    const u = String(name || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!u) return -1;
    let c = 0;
    for (let i = 0; i < u.length; i++) c = c * 26 + (u.charCodeAt(i) - 64);
    return c - 1;
  }

  function addrToStr(r, c, absRow, absCol) {
    return (absCol ? '$' : '') + colToName(c) + (absRow ? '$' : '') + (r + 1);
  }

  function parseAddr(str) {
    let s = String(str || '').trim();
    let sheet = null;
    const bang = s.indexOf('!');
    if (bang >= 0) {
      sheet = s.slice(0, bang).trim();
      if (sheet.startsWith("'") && sheet.endsWith("'")) sheet = sheet.slice(1, -1).replace(/''/g, "'");
      s = s.slice(bang + 1).trim();
    }
    const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(s);
    if (!m) return null;
    const col = nameToCol(m[2]);
    const row = parseInt(m[4], 10) - 1;
    if (col < 0 || row < 0) return null;
    return { sheet, row, col, absCol: !!m[1], absRow: !!m[3] };
  }

  function normalizeRange(r1, c1, r2, c2) {
    return {
      r1: Math.min(r1, r2),
      c1: Math.min(c1, c2),
      r2: Math.max(r1, r2),
      c2: Math.max(c1, c2),
    };
  }

  function parseRange(str) {
    let s = String(str || '').trim();
    let sheet = null;
    const bang = s.indexOf('!');
    if (bang >= 0) {
      sheet = s.slice(0, bang).trim();
      if (sheet.startsWith("'") && sheet.endsWith("'")) sheet = sheet.slice(1, -1).replace(/''/g, "'");
      s = s.slice(bang + 1).trim();
    }
    const parts = s.split(':');
    const a = parseAddr(parts[0]);
    if (!a) return null;
    const b = parts[1] ? parseAddr(parts[1]) : a;
    if (!b) return null;
    return { sheet, ...normalizeRange(a.row, a.col, b.row, b.col) };
  }

  function formatRange(r1, c1, r2, c2) {
    const n = normalizeRange(r1, c1, r2, c2);
    if (n.r1 === n.r2 && n.c1 === n.c2) return addrToStr(n.r1, n.c1);
    return addrToStr(n.r1, n.c1) + ':' + addrToStr(n.r2, n.c2);
  }

  function quoteSheetName(name) {
    return /^[A-Za-z0-9_]+$/.test(name) ? name : "'" + String(name).replace(/'/g, "''") + "'";
  }

  // Convertește separatorul de argumente `;` în `,` în afara șirurilor și acoladelor
  function normalizeFormula(str) {
    const s = String(str ?? '');
    if (!s.startsWith('=')) return s;
    let out = '=', inQuote = false, braceDepth = 0;
    for (let i = 1; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"') {
        out += ch;
        if (inQuote && s[i + 1] === '"') { out += '"'; i++; }
        else inQuote = !inQuote;
      } else if (!inQuote) {
        if (ch === '{') braceDepth++;
        else if (ch === '}' && braceDepth > 0) braceDepth--;
        if (ch === ';' && braceDepth === 0) out += ',';
        else out += ch;
      } else {
        out += ch;
      }
    }
    return out;
  }

  // Deplasează referințele relative din formulă cu (dRow, dCol)
  function shiftFormulaRefs(formula, dRow, dCol) {
    const s = String(formula ?? '');
    if (!s.startsWith('=') || (dRow === 0 && dCol === 0)) return s;
    let out = '', i = 0, inQuote = false;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') {
        out += ch; i++;
        while (i < s.length) {
          out += s[i];
          if (s[i] === '"') {
            if (s[i + 1] === '"') { out += '"'; i += 2; continue; }
            i++; break;
          }
          i++;
        }
        continue;
      }
      // Dacă urmează un nume de foaie între apostrofuri urmat de !
      if (ch === "'") {
        let j = i + 1;
        while (j < s.length) {
          if (s[j] === "'" && s[j + 1] === "'") { j += 2; continue; }
          if (s[j] === "'") { j++; break; }
          j++;
        }
        if (s[j] === '!') {
          out += s.slice(i, j + 1);
          i = j + 1;
          continue;
        }
      }
      // Verifică dacă la poziția i începe o referință de celulă (eventual precedată de separator, nu de literă/cifră)
      const prev = i > 0 ? s[i - 1] : '';
      if (!/[A-Za-z0-9_.]/.test(prev)) {
        const rest = s.slice(i);
        const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/.exec(rest);
        if (m) {
          const absCol = !!m[1], colStr = m[2], absRow = !!m[3], rowStr = m[4];
          const col = nameToCol(colStr);
          const row = parseInt(rowStr, 10) - 1;
          // Evită potrivirea falsă cu nume de foi gen Foaie2!A1
          if (rest[m[0].length] !== '!' && col >= 0 && col < 16384 && row >= 0 && row < 1048576) {
            const nc = absCol ? col : col + dCol;
            const nr = absRow ? row : row + dRow;
            if (nc < 0 || nr < 0) out += '#REF!';
            else out += addrToStr(nr, nc, absRow, absCol);
            i += m[0].length;
            continue;
          }
        }
      }
      out += ch;
      i++;
    }
    return out;
  }

  // F4: comută între A1 -> $A$1 -> A$1 -> $A1 -> A1 la poziția cursorului
  function toggleRefAbs(formula, cursorPos) {
    const s = String(formula ?? '');
    if (!s.startsWith('=')) return { text: s, start: cursorPos, end: cursorPos };
    const re = /(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      const a = m.index, b = a + m[0].length;
      if (s[b] === '!') continue;
      if (cursorPos >= a && cursorPos <= b) {
        const absC = !!m[1], col = m[2].toUpperCase(), absR = !!m[3], row = m[4];
        let next;
        if (!absC && !absR) next = '$' + col + '$' + row;
        else if (absC && absR) next = col + '$' + row;
        else if (!absC && absR) next = '$' + col + row;
        else next = col + row;
        const text = s.slice(0, a) + next + s.slice(b);
        return { text, start: a, end: a + next.length };
      }
    }
    return { text: s, start: cursorPos, end: cursorPos };
  }

  // Conversie dată <-> număr serial Excel (1900 epoch: 1899-12-30 UTC)
  const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
  function dateToExcelSerial(y, m, d, hh = 0, mm = 0, ss = 0) {
    const ms = Date.UTC(y, m - 1, d, hh, mm, ss);
    return (ms - EXCEL_EPOCH_MS) / 86400000;
  }
  function excelSerialToParts(serial) {
    const ms = EXCEL_EPOCH_MS + Math.round(serial * 86400000);
    const d = new Date(ms);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
    };
  }

  function parseNumberStr(str) {
    const s = String(str).trim().replace(/\s+/g, '');
    if (!/^[+-]?[\d.,]+$/.test(s)) return null;
    // format românesc: 1.234,56 sau 12,5
    if (s.includes(',')) {
      if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^[+-]?\d+,\d+$/.test(s)) {
        const n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
        return isFinite(n) ? n : null;
      }
      return null;
    }
    // mii cu punct fără zecimale? ex: 1.234 -> doar dacă are mai multe grupe sau e ambiguu; în mod standard 1.5 e 1.5
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function parseUserInput(raw) {
    if (raw == null) return { hfVal: null, raw: '', autoFmt: null };
    const s = String(raw);
    if (s === '') return { hfVal: null, raw: '', autoFmt: null };
    if (s.startsWith('=')) {
      const norm = normalizeFormula(s);
      return { hfVal: norm, raw: norm, autoFmt: null };
    }
    if (s.startsWith("'")) {
      return { hfVal: s.slice(1), raw: s, autoFmt: '@' };
    }
    const tr = s.trim();
    if (/^(true|adevărat|adevarat)$/i.test(tr)) return { hfVal: true, raw: tr, autoFmt: null };
    if (/^(false|fals)$/i.test(tr)) return { hfVal: false, raw: tr, autoFmt: null };

    // Procent: 19% sau 12,5%
    const pm = /^([+-]?[\d.,\s]+)\s*%$/.exec(tr);
    if (pm) {
      const n = parseNumberStr(pm[1]);
      if (n != null) return { hfVal: n / 100, raw: String(n / 100), autoFmt: tr.includes(',') || tr.includes('.') ? '0.00%' : '0%' };
    }

    // Monedă: 120 lei / 120,50 RON / 100 € / $50
    const cm = /^([+-]?[\d.,\s]+)\s*(lei|ron|€|\$)$/i.exec(tr);
    if (cm) {
      const n = parseNumberStr(cm[1]);
      if (n != null) {
        const sym = cm[2].toLowerCase() === 'ron' || cm[2].toLowerCase() === 'lei' ? 'lei' : cm[2];
        return { hfVal: n, raw: String(n), autoFmt: sym === 'lei' ? '#,##0.00 "lei"' : `#,##0.00 "${sym}"` };
      }
    }

    // Dată dd.mm.yyyy sau dd/mm/yyyy sau yyyy-mm-dd
    const dm1 = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(tr);
    if (dm1) {
      const dd = +dm1[1], mm = +dm1[2], yy = +dm1[3];
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        return { hfVal: dateToExcelSerial(yy, mm, dd), raw: tr, autoFmt: 'dd.mm.yyyy' };
      }
    }
    const dm2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tr);
    if (dm2) {
      const yy = +dm2[1], mm = +dm2[2], dd = +dm2[3];
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        return { hfVal: dateToExcelSerial(yy, mm, dd), raw: tr, autoFmt: 'dd.mm.yyyy' };
      }
    }

    // Oră hh:mm(:ss)
    const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(tr);
    if (tm) {
      const hh = +tm[1], mm = +tm[2], ss = +(tm[3] || 0);
      if (hh < 24 && mm < 60 && ss < 60) {
        return { hfVal: (hh * 3600 + mm * 60 + ss) / 86400, raw: tr, autoFmt: tm[3] ? 'hh:mm:ss' : 'hh:mm' };
      }
    }

    // Număr simplu sau științific
    if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(tr)) {
      const n = Number(tr);
      if (isFinite(n)) return { hfVal: n, raw: tr, autoFmt: null };
    }
    const num = parseNumberStr(tr);
    if (num != null) return { hfVal: num, raw: String(num), autoFmt: null };

    return { hfVal: s, raw: s, autoFmt: null };
  }

  function fmtNumRo(n, decimals, useGroup) {
    const neg = n < 0;
    const abs = Math.abs(n);
    const fixed = decimals != null ? abs.toFixed(decimals) : String(Math.round(abs * 1e10) / 1e10);
    const parts = fixed.split('.');
    let intPart = parts[0];
    if (useGroup) intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const decPart = parts[1] ? ',' + parts[1] : '';
    return (neg ? '-' : '') + intPart + decPart;
  }

  function formatCellValue(val, numFmt) {
    if (val == null || val === '') return '';
    if (typeof val === 'object' && val.value && typeof val.value === 'string') {
      return val.value; // Eroare HyperFormula (#DIV/0!, #REF!, etc.)
    }
    if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
    if (typeof val !== 'number') return String(val);
    if (!isFinite(val)) return '#NUM!';

    const fmt = String(numFmt || 'general').trim();
    const fl = fmt.toLowerCase();
    if (!fmt || fl === 'general') {
      return fmtNumRo(val, null, false);
    }
    if (fl === '@' || fl === 'text') return String(val);

    // Date / Time
    if (fl.includes('yy') || (fl.includes('dd') && fl.includes('mm'))) {
      const p = excelSerialToParts(val);
      const pad2 = x => String(x).padStart(2, '0');
      let out = fmt
        .replace(/yyyy/gi, String(p.year))
        .replace(/yy/gi, String(p.year).slice(-2))
        .replace(/dd/gi, pad2(p.day))
        .replace(/d/gi, String(p.day))
        .replace(/mm/gi, pad2(p.month))
        .replace(/m/gi, String(p.month));
      if (fl.includes('hh')) {
        out = out.replace(/hh/gi, pad2(p.hour)).replace(/ss/gi, pad2(p.second));
      }
      return out;
    }
    if (fl.includes('hh:mm') || fl === 'time') {
      const totalSec = Math.round(((val % 1) + 1) % 1 * 86400);
      const hh = Math.floor(totalSec / 3600) % 24;
      const mm = Math.floor((totalSec % 3600) / 60);
      const ss = totalSec % 60;
      const pad2 = x => String(x).padStart(2, '0');
      return fl.includes('ss') ? `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}` : `${pad2(hh)}:${pad2(mm)}`;
    }

    // Procent
    if (fmt.includes('%')) {
      const m = /\.([0#]+)/.exec(fmt);
      const dec = m ? m[1].length : 0;
      return fmtNumRo(val * 100, dec, fmt.includes(',')) + '%';
    }

    // Științific
    if (/e\+0+/i.test(fmt)) {
      const m = /\.([0#]+)/.exec(fmt);
      const dec = m ? m[1].length : 2;
      return val.toExponential(dec).replace('.', ',').replace('e', 'E');
    }

    // Monedă / Număr
    let suffix = '';
    const qm = /"([^"]+)"/.exec(fmt);
    if (qm) suffix = ' ' + qm[1];
    else if (/\blei\b/i.test(fmt)) suffix = ' lei';
    else if (fmt.includes('€')) suffix = ' €';
    else if (fmt.includes('$')) suffix = ' $';

    const clean = fmt.replace(/"[^"]*"/g, '').replace(/\blei\b|€|\$/gi, '').trim();
    const useGroup = clean.includes(',');
    const dm = /\.([0#]+)/.exec(clean);
    const dec = dm ? dm[1].length : (fl === 'number' || fl === 'currency' ? 2 : 0);
    return fmtNumRo(val, dec, useGroup || fl === 'currency') + suffix;
  }

  function isCellError(val) {
    return !!(val && typeof val === 'object' && typeof val.value === 'string' && val.value.startsWith('#'));
  }

  function plainValue(val) {
    if (val == null) return '';
    if (typeof val === 'object' && typeof val.value === 'string') return val.value;
    return val;
  }

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createSheetObj(name, rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
    return {
      id: 's_' + Math.random().toString(36).slice(2, 9),
      name,
      rows,
      cols,
      cells: {},        // "r,c" -> { raw, style?, numFmt? }
      colWidths: {},    // col -> px
      rowHeights: {},   // row -> px
      hiddenRows: {},   // row -> true
      hiddenCols: {},   // col -> true
      frozenRows: 0,
      frozenCols: 0,
      merges: [],       // [{ r1, c1, r2, c2 }]
      comments: {},     // "r,c" -> string
      validations: {},  // "r,c" -> { type, items?, min?, max?, allowEmpty? }
      condFormats: [],  // [{ id, range, type, v1, v2, n, style }]
      charts: [],       // [{ id, type, title, range, x, y, w, h }]
      filter: null,     // { r1, c1, r2, c2, cols: { [c]: { hiddenValues: [], cond?: {} } } }
      filteredHidden: {}, // row -> true (calculat din filter)
    };
  }

  function serializeSheetForHF(sheet) {
    let maxR = -1, maxC = -1;
    for (const k of Object.keys(sheet.cells)) {
      const c = sheet.cells[k];
      if (!c || c.raw === '' || c.raw == null) continue;
      const [r, col] = parseKey(k);
      if (r > maxR) maxR = r;
      if (col > maxC) maxC = col;
    }
    if (maxR < 0) return [[]];
    const grid = [];
    for (let r = 0; r <= maxR; r++) {
      const row = [];
      let hasAny = false;
      for (let c = 0; c <= maxC; c++) {
        const cell = sheet.cells[key(r, c)];
        if (cell && cell.raw !== '' && cell.raw != null) {
          const parsed = parseUserInput(cell.raw);
          row.push(parsed.hfVal);
          hasAny = true;
        } else {
          row.push(null);
        }
      }
      grid.push(hasAny ? row : []);
    }
    return grid;
  }

  function createWorkbook(HyperFormula, opts = {}) {
    if (!HyperFormula) throw new Error('HyperFormula lipsește');
    const hf = HyperFormula.buildEmpty({
      licenseKey: 'gpl-v3',
      useArrayArithmetic: true,
      maxRows: 100000,
      maxColumns: 1000,
    });

    const wb = {
      hf,
      sheets: [],
      activeSheet: 0,
      namedExprs: {}, // name -> expr string (ex: "=0.19" or "=Foaie1!$A$1:$A$10")
      undoStack: [],
      redoStack: [],
      dirty: false,
      filePath: opts.filePath || null,
      fileName: opts.fileName || 'Registru nou.xlsx',
      listeners: new Set(),
    };

    function emit(ev = 'change') {
      wb.listeners.forEach(fn => { try { fn(ev); } catch { /* ignore */ } });
    }

    function hfSheetId(sheetIdx) {
      const sh = wb.sheets[sheetIdx];
      return sh ? hf.getSheetId(sh.name) : undefined;
    }

    function ensureInitSheet() {
      if (!wb.sheets.length) {
        const s = createSheetObj('Foaie1');
        wb.sheets.push(s);
        hf.addSheet('Foaie1');
      }
    }

    function snapshot() {
      return JSON.stringify({
        activeSheet: wb.activeSheet,
        namedExprs: wb.namedExprs,
        sheets: wb.sheets,
      });
    }

    function rebuildHF() {
      for (const name of hf.getSheetNames()) {
        const id = hf.getSheetId(name);
        if (id != null) hf.removeSheet(id);
      }
      for (const name of hf.listNamedExpressions()) {
        hf.removeNamedExpression(name);
      }
      for (const sh of wb.sheets) {
        hf.addSheet(sh.name);
        const id = hf.getSheetId(sh.name);
        const data = serializeSheetForHF(sh);
        if (data.length && (data.length > 1 || data[0].length > 0)) {
          hf.setSheetContent(id, data);
        }
      }
      for (const [name, expr] of Object.entries(wb.namedExprs)) {
        try { hf.addNamedExpression(name, normalizeFormula(expr)); } catch { /* ignore invalid */ }
      }
    }

    let undoSuppressed = 0;
    function pushUndo(label) {
      if (undoSuppressed > 0) return;
      wb.undoStack.push({ label: label || '', snap: snapshot() });
      if (wb.undoStack.length > 60) wb.undoStack.shift();
      wb.redoStack.length = 0;
      wb.dirty = true;
    }

    function withSingleUndo(label, fn) {
      pushUndo(label);
      undoSuppressed++;
      try { return fn(); }
      finally { undoSuppressed--; }
    }

    function undo() {
      if (!wb.undoStack.length) return false;
      wb.redoStack.push({ label: '', snap: snapshot() });
      const prev = wb.undoStack.pop();
      const data = JSON.parse(prev.snap);
      wb.sheets = data.sheets;
      wb.activeSheet = Math.min(data.activeSheet || 0, wb.sheets.length - 1);
      wb.namedExprs = data.namedExprs || {};
      rebuildHF();
      wb.dirty = true;
      emit('undo');
      return true;
    }

    function redo() {
      if (!wb.redoStack.length) return false;
      wb.undoStack.push({ label: '', snap: snapshot() });
      const next = wb.redoStack.pop();
      const data = JSON.parse(next.snap);
      wb.sheets = data.sheets;
      wb.activeSheet = Math.min(data.activeSheet || 0, wb.sheets.length - 1);
      wb.namedExprs = data.namedExprs || {};
      rebuildHF();
      wb.dirty = true;
      emit('redo');
      return true;
    }

    function syncFormulasFromHF(sheetIdx) {
      const sh = wb.sheets[sheetIdx];
      const sid = hfSheetId(sheetIdx);
      if (!sh || sid == null) return;
      for (const [k, cell] of Object.entries(sh.cells)) {
        if (cell && typeof cell.raw === 'string' && cell.raw.startsWith('=')) {
          const [r, c] = parseKey(k);
          const f = hf.getCellFormula({ sheet: sid, row: r, col: c });
          if (f) cell.raw = f;
        }
      }
    }

    function syncAllFormulasFromHF() {
      for (let i = 0; i < wb.sheets.length; i++) syncFormulasFromHF(i);
    }

    function getCell(s, r, c) {
      const sh = wb.sheets[s];
      return sh ? (sh.cells[key(r, c)] || null) : null;
    }

    function getCellValue(s, r, c) {
      const sid = hfSheetId(s);
      if (sid == null) return null;
      return hf.getCellValue({ sheet: sid, row: r, col: c });
    }

    function getCellFormula(s, r, c) {
      const sid = hfSheetId(s);
      if (sid == null) return null;
      return hf.getCellFormula({ sheet: sid, row: r, col: c }) || null;
    }

    function getCellDisplay(s, r, c) {
      const cell = getCell(s, r, c);
      const val = getCellValue(s, r, c);
      if (val == null && (!cell || cell.raw === '' || cell.raw == null)) return '';
      return formatCellValue(val, cell?.numFmt);
    }

    function applySingleCell(s, r, c, raw, optsCell = {}) {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null) return;
      if (r >= sh.rows) sh.rows = r + 100;
      if (c >= sh.cols) sh.cols = c + 20;

      const k = key(r, c);
      const existing = sh.cells[k] || {};
      const parsed = parseUserInput(raw);
      const numFmt = optsCell.numFmt !== undefined ? optsCell.numFmt : (existing.numFmt || parsed.autoFmt || undefined);
      const style = optsCell.style !== undefined ? optsCell.style : existing.style;

      if (parsed.raw === '' && !style && !numFmt) {
        delete sh.cells[k];
      } else {
        sh.cells[k] = { raw: parsed.raw };
        if (style && Object.keys(style).length) sh.cells[k].style = style;
        if (numFmt) sh.cells[k].numFmt = numFmt;
      }
      hf.setCellContents({ sheet: sid, row: r, col: c }, parsed.hfVal);
    }

    function setCell(s, r, c, raw, optsCell = {}) {
      pushUndo('Editare celulă');
      applySingleCell(s, r, c, raw, optsCell);
      emit('cell');
    }

    function setCellsBatch(s, updates, label = 'Editare multiplă') {
      if (!updates.length) return;
      pushUndo(label);
      hf.batch(() => {
        for (const u of updates) {
          applySingleCell(s, u.r, u.c, u.raw, u);
        }
      });
      emit('cell');
    }

    function clearRange(s, range, mode = 'all') {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      pushUndo('Ștergere');
      hf.batch(() => {
        for (let r = n.r1; r <= n.r2; r++) {
          for (let c = n.c1; c <= n.c2; c++) {
            const k = key(r, c);
            const cell = sh.cells[k];
            if (!cell) continue;
            if (mode === 'all') {
              delete sh.cells[k];
              hf.setCellContents({ sheet: sid, row: r, col: c }, null);
            } else if (mode === 'values') {
              cell.raw = '';
              hf.setCellContents({ sheet: sid, row: r, col: c }, null);
              if (!cell.style && !cell.numFmt) delete sh.cells[k];
            } else if (mode === 'formats') {
              delete cell.style;
              delete cell.numFmt;
              if (!cell.raw) delete sh.cells[k];
            }
          }
        }
      });
      emit('cell');
    }

    function setRangeStyle(s, range, patch) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      pushUndo('Formatare');
      for (let r = n.r1; r <= n.r2; r++) {
        for (let c = n.c1; c <= n.c2; c++) {
          const k = key(r, c);
          const cell = sh.cells[k] || (sh.cells[k] = { raw: '' });
          cell.style = Object.assign({}, cell.style || {}, patch);
          for (const pk of Object.keys(cell.style)) {
            if (cell.style[pk] === undefined || cell.style[pk] === null || cell.style[pk] === false) delete cell.style[pk];
          }
          if (!Object.keys(cell.style).length) delete cell.style;
          if (!cell.raw && !cell.style && !cell.numFmt) delete sh.cells[k];
        }
      }
      emit('style');
    }

    function setRangeNumFmt(s, range, numFmt) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      pushUndo('Format număr');
      for (let r = n.r1; r <= n.r2; r++) {
        for (let c = n.c1; c <= n.c2; c++) {
          const k = key(r, c);
          const cell = sh.cells[k] || (sh.cells[k] = { raw: '' });
          if (!numFmt || numFmt === 'general') delete cell.numFmt;
          else cell.numFmt = numFmt;
          if (!cell.raw && !cell.style && !cell.numFmt) delete sh.cells[k];
        }
      }
      emit('style');
    }

    function copyFormat(s, srcRange, dstRange) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const src = normalizeRange(srcRange.r1, srcRange.c1, srcRange.r2, srcRange.c2);
      const dst = normalizeRange(dstRange.r1, dstRange.c1, dstRange.r2, dstRange.c2);
      const sw = src.c2 - src.c1 + 1, shh = src.r2 - src.r1 + 1;
      pushUndo('Pensulă format');
      for (let r = dst.r1; r <= dst.r2; r++) {
        for (let c = dst.c1; c <= dst.c2; c++) {
          const sr = src.r1 + ((r - dst.r1) % shh);
          const sc = src.c1 + ((c - dst.c1) % sw);
          const scell = sh.cells[key(sr, sc)];
          const k = key(r, c);
          const dcell = sh.cells[k] || (sh.cells[k] = { raw: '' });
          if (scell?.style) dcell.style = cloneJson(scell.style); else delete dcell.style;
          if (scell?.numFmt) dcell.numFmt = scell.numFmt; else delete dcell.numFmt;
          if (!dcell.raw && !dcell.style && !dcell.numFmt) delete sh.cells[k];
        }
      }
      emit('style');
    }

    function findMergeAt(s, r, c) {
      const sh = wb.sheets[s];
      if (!sh) return null;
      return sh.merges.find(m => r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2) || null;
    }

    function mergeCells(s, range) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      if (n.r1 === n.r2 && n.c1 === n.c2) return;
      pushUndo('Îmbinare celule');
      // Scoate îmbinările care se suprapun
      sh.merges = sh.merges.filter(m => m.r2 < n.r1 || m.r1 > n.r2 || m.c2 < n.c1 || m.c1 > n.c2);
      sh.merges.push(n);
      emit('style');
    }

    function unmergeCells(s, range) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      pushUndo('Anulare îmbinare');
      sh.merges = sh.merges.filter(m => m.r2 < n.r1 || m.r1 > n.r2 || m.c2 < n.c1 || m.c1 > n.c2);
      emit('style');
    }

    // Mutare chei în dicționar la inserare/ștergere rânduri/coloane
    function shiftDictRows(dict, atRow, delta) {
      const next = {};
      for (const [k, v] of Object.entries(dict)) {
        const [r, c] = parseKey(k);
        if (delta < 0 && r >= atRow && r < atRow - delta) continue;
        const nr = r >= atRow ? r + delta : r;
        if (nr >= 0) next[key(nr, c)] = v;
      }
      return next;
    }
    function shiftDictCols(dict, atCol, delta) {
      const next = {};
      for (const [k, v] of Object.entries(dict)) {
        const [r, c] = parseKey(k);
        if (delta < 0 && c >= atCol && c < atCol - delta) continue;
        const nc = c >= atCol ? c + delta : c;
        if (nc >= 0) next[key(r, nc)] = v;
      }
      return next;
    }
    function shiftIndexMap(map, atIdx, delta) {
      const next = {};
      for (const [k, v] of Object.entries(map)) {
        const i = +k;
        if (delta < 0 && i >= atIdx && i < atIdx - delta) continue;
        const ni = i >= atIdx ? i + delta : i;
        if (ni >= 0) next[ni] = v;
      }
      return next;
    }

    function insertRows(s, atRow, count = 1) {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null || count <= 0) return;
      pushUndo('Inserare rânduri');
      sh.rows += count;
      sh.cells = shiftDictRows(sh.cells, atRow, count);
      sh.comments = shiftDictRows(sh.comments, atRow, count);
      sh.validations = shiftDictRows(sh.validations, atRow, count);
      sh.rowHeights = shiftIndexMap(sh.rowHeights, atRow, count);
      sh.hiddenRows = shiftIndexMap(sh.hiddenRows, atRow, count);
      sh.merges = sh.merges.map(m => ({
        r1: m.r1 >= atRow ? m.r1 + count : m.r1,
        r2: m.r2 >= atRow ? m.r2 + count : m.r2,
        c1: m.c1, c2: m.c2,
      }));
      hf.addRows(sid, [atRow, count]);
      syncAllFormulasFromHF();
      emit('structure');
    }

    function deleteRows(s, atRow, count = 1) {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null || count <= 0) return;
      pushUndo('Ștergere rânduri');
      sh.cells = shiftDictRows(sh.cells, atRow, -count);
      sh.comments = shiftDictRows(sh.comments, atRow, -count);
      sh.validations = shiftDictRows(sh.validations, atRow, -count);
      sh.rowHeights = shiftIndexMap(sh.rowHeights, atRow, -count);
      sh.hiddenRows = shiftIndexMap(sh.hiddenRows, atRow, -count);
      sh.merges = sh.merges.filter(m => !(m.r1 >= atRow && m.r2 < atRow + count)).map(m => ({
        r1: m.r1 >= atRow + count ? m.r1 - count : Math.min(m.r1, atRow),
        r2: m.r2 >= atRow + count ? m.r2 - count : Math.max(m.r1, atRow - 1),
        c1: m.c1, c2: m.c2,
      }));
      hf.removeRows(sid, [atRow, count]);
      syncAllFormulasFromHF();
      emit('structure');
    }

    function insertCols(s, atCol, count = 1) {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null || count <= 0) return;
      pushUndo('Inserare coloane');
      sh.cols += count;
      sh.cells = shiftDictCols(sh.cells, atCol, count);
      sh.comments = shiftDictCols(sh.comments, atCol, count);
      sh.validations = shiftDictCols(sh.validations, atCol, count);
      sh.colWidths = shiftIndexMap(sh.colWidths, atCol, count);
      sh.hiddenCols = shiftIndexMap(sh.hiddenCols, atCol, count);
      sh.merges = sh.merges.map(m => ({
        r1: m.r1, r2: m.r2,
        c1: m.c1 >= atCol ? m.c1 + count : m.c1,
        c2: m.c2 >= atCol ? m.c2 + count : m.c2,
      }));
      hf.addColumns(sid, [atCol, count]);
      syncAllFormulasFromHF();
      emit('structure');
    }

    function deleteCols(s, atCol, count = 1) {
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null || count <= 0) return;
      pushUndo('Ștergere coloane');
      sh.cells = shiftDictCols(sh.cells, atCol, -count);
      sh.comments = shiftDictCols(sh.comments, atCol, -count);
      sh.validations = shiftDictCols(sh.validations, atCol, -count);
      sh.colWidths = shiftIndexMap(sh.colWidths, atCol, -count);
      sh.hiddenCols = shiftIndexMap(sh.hiddenCols, atCol, -count);
      sh.merges = sh.merges.filter(m => !(m.c1 >= atCol && m.c2 < atCol + count)).map(m => ({
        r1: m.r1, r2: m.r2,
        c1: m.c1 >= atCol + count ? m.c1 - count : Math.min(m.c1, atCol),
        c2: m.c2 >= atCol + count ? m.c2 - count : Math.max(m.c1, atCol - 1),
      }));
      hf.removeColumns(sid, [atCol, count]);
      syncAllFormulasFromHF();
      emit('structure');
    }

    // Copiere / Lipire internă și externă
    let clipboard = null; // { mode: 'copy'|'cut', sheetIdx, range, items: [{dr, dc, raw, val, style, numFmt}] }

    function captureRange(s, range) {
      const sh = wb.sheets[s];
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      const items = [];
      for (let r = n.r1; r <= n.r2; r++) {
        for (let c = n.c1; c <= n.c2; c++) {
          const cell = sh.cells[key(r, c)];
          const val = getCellValue(s, r, c);
          items.push({
            dr: r - n.r1,
            dc: c - n.c1,
            raw: cell?.raw ?? '',
            val: plainValue(val),
            style: cell?.style ? cloneJson(cell.style) : undefined,
            numFmt: cell?.numFmt,
          });
        }
      }
      return { sheetIdx: s, range: n, rows: n.r2 - n.r1 + 1, cols: n.c2 - n.c1 + 1, items };
    }

    function copyRange(s, range) {
      clipboard = { mode: 'copy', ...captureRange(s, range) };
      return clipboard;
    }

    function cutRange(s, range) {
      clipboard = { mode: 'cut', ...captureRange(s, range) };
      return clipboard;
    }

    function pasteRange(s, dstRow, dstCol, pasteMode = 'all') {
      if (!clipboard) return false;
      const sh = wb.sheets[s];
      const sid = hfSheetId(s);
      if (!sh || sid == null) return false;
      pushUndo('Lipire');
      const dRow = dstRow - clipboard.range.r1;
      const dCol = dstCol - clipboard.range.c1;
      hf.batch(() => {
        if (clipboard.mode === 'cut' && pasteMode === 'all') {
          const srcSh = wb.sheets[clipboard.sheetIdx];
          const srcSid = hfSheetId(clipboard.sheetIdx);
          for (let r = clipboard.range.r1; r <= clipboard.range.r2; r++) {
            for (let c = clipboard.range.c1; c <= clipboard.range.c2; c++) {
              delete srcSh.cells[key(r, c)];
              if (srcSid != null) hf.setCellContents({ sheet: srcSid, row: r, col: c }, null);
            }
          }
        }
        for (const it of clipboard.items) {
          const r = dstRow + it.dr;
          const c = dstCol + it.dc;
          const k = key(r, c);
          const cur = sh.cells[k] || {};
          if (pasteMode === 'values') {
            const v = it.val === '' ? '' : (typeof it.val === 'number' ? String(it.val) : String(it.val));
            applySingleCell(s, r, c, v, { style: cur.style, numFmt: cur.numFmt });
          } else if (pasteMode === 'formats') {
            applySingleCell(s, r, c, cur.raw || '', { style: it.style ? cloneJson(it.style) : undefined, numFmt: it.numFmt });
          } else {
            let raw = it.raw;
            if (typeof raw === 'string' && raw.startsWith('=') && clipboard.mode !== 'cut') {
              raw = shiftFormulaRefs(raw, dRow, dCol);
            }
            applySingleCell(s, r, c, raw, { style: it.style ? cloneJson(it.style) : undefined, numFmt: it.numFmt });
          }
        }
      });
      if (clipboard.mode === 'cut') clipboard = null;
      emit('cell');
      return true;
    }

    function pasteExternalMatrix(s, dstRow, dstCol, matrix) {
      if (!matrix || !matrix.length) return;
      pushUndo('Lipire text');
      hf.batch(() => {
        for (let dr = 0; dr < matrix.length; dr++) {
          const row = matrix[dr];
          for (let dc = 0; dc < row.length; dc++) {
            applySingleCell(s, dstRow + dr, dstCol + dc, row[dc]);
          }
        }
      });
      emit('cell');
    }

    // Umplere automată (serii numerice, zile RO, luni RO, date, text+număr, formule)
    function inferNextSeries(vals, targetLen) {
      if (!vals.length) return [];
      const out = [];
      // 1. Toate numere
      if (vals.every(v => typeof v === 'number' && isFinite(v))) {
        if (vals.length === 1) {
          for (let i = 0; i < targetLen; i++) out.push(String(vals[0]));
          return out;
        }
        const step = (vals[vals.length - 1] - vals[0]) / (vals.length - 1);
        for (let i = 0; i < targetLen; i++) {
          const nextVal = Math.round((vals[0] + step * (vals.length + i)) * 1e10) / 1e10;
          out.push(String(nextVal));
        }
        return out;
      }
      // 2. Zile săptămână română / luni
      const firstLow = String(vals[0] || '').trim().toLowerCase();
      const lists = [RO_DAYS, RO_DAYS_SHORT, RO_MONTHS, RO_MONTHS_SHORT];
      for (const L of lists) {
        const idx = L.indexOf(firstLow);
        if (idx >= 0 && vals.every((v, k) => L[(idx + k) % L.length] === String(v || '').trim().toLowerCase())) {
          const isCap = /^[A-ZĂÂÎȘȚ]/.test(String(vals[0]).trim());
          for (let i = 0; i < targetLen; i++) {
            let word = L[(idx + vals.length + i) % L.length];
            if (isCap) word = word[0].toUpperCase() + word.slice(1);
            out.push(word);
          }
          return out;
        }
      }
      // 3. Text + număr la final (ex: "Produs 1")
      const tm = /^(.*?)(\d+)$/.exec(String(vals[vals.length - 1] || ''));
      if (tm) {
        const prefix = tm[1];
        const lastNum = parseInt(tm[2], 10);
        let step = 1;
        if (vals.length >= 2) {
          const pm = /^(.*?)(\d+)$/.exec(String(vals[vals.length - 2] || ''));
          if (pm && pm[1] === prefix) step = lastNum - parseInt(pm[2], 10);
        }
        for (let i = 0; i < targetLen; i++) {
          out.push(prefix + (lastNum + step * (i + 1)));
        }
        return out;
      }
      // 4. Repetare ciclică
      for (let i = 0; i < targetLen; i++) {
        out.push(String(vals[i % vals.length] ?? ''));
      }
      return out;
    }

    function autoFill(s, srcRange, dstRange) {
      const sh = wb.sheets[s];
      if (!sh) return;
      const src = normalizeRange(srcRange.r1, srcRange.c1, srcRange.r2, srcRange.c2);
      const dst = normalizeRange(dstRange.r1, dstRange.c1, dstRange.r2, dstRange.c2);
      const updates = [];

      // Umplere pe verticală (extinde rânduri) — citim valorile înainte de hf.batch
      if (dst.c1 === src.c1 && dst.c2 === src.c2 && (dst.r2 > src.r2 || dst.r1 < src.r1)) {
        for (let c = src.c1; c <= src.c2; c++) {
          const srcCells = [];
          for (let r = src.r1; r <= src.r2; r++) {
            const cell = sh.cells[key(r, c)];
            const val = getCellValue(s, r, c);
            srcCells.push({ r, raw: cell?.raw ?? '', numFmt: cell?.numFmt, style: cell?.style, val });
          }
          const hasFormula = srcCells.some(x => typeof x.raw === 'string' && x.raw.startsWith('='));
          const isDate = srcCells.every(x => x.numFmt === 'dd.mm.yyyy' && typeof x.val === 'number');
          if (dst.r2 > src.r2) {
            const count = dst.r2 - src.r2;
            if (hasFormula) {
              for (let i = 0; i < count; i++) {
                const sCell = srcCells[i % srcCells.length];
                const targetR = src.r2 + 1 + i;
                const raw = typeof sCell.raw === 'string' && sCell.raw.startsWith('=')
                  ? shiftFormulaRefs(sCell.raw, targetR - sCell.r, 0) : sCell.raw;
                updates.push({ r: targetR, c, raw, style: sCell.style ? cloneJson(sCell.style) : undefined, numFmt: sCell.numFmt });
              }
            } else if (isDate) {
              const nums = srcCells.map(x => x.val);
              const step = nums.length > 1 ? nums[nums.length - 1] - nums[nums.length - 2] : 1;
              for (let i = 0; i < count; i++) {
                const targetR = src.r2 + 1 + i;
                const ser = nums[nums.length - 1] + step * (i + 1);
                const p = excelSerialToParts(ser);
                const dt = `${String(p.day).padStart(2, '0')}.${String(p.month).padStart(2, '0')}.${p.year}`;
                updates.push({ r: targetR, c, raw: dt, style: srcCells[i % srcCells.length].style ? cloneJson(srcCells[i % srcCells.length].style) : undefined, numFmt: 'dd.mm.yyyy' });
              }
            } else {
              const typedVals = srcCells.map(x => {
                const p = parseUserInput(x.raw);
                return typeof p.hfVal === 'number' ? p.hfVal : x.raw;
              });
              const nextVals = inferNextSeries(typedVals, count);
              for (let i = 0; i < count; i++) {
                const sCell = srcCells[i % srcCells.length];
                updates.push({ r: src.r2 + 1 + i, c, raw: nextVals[i], style: sCell.style ? cloneJson(sCell.style) : undefined, numFmt: sCell.numFmt });
              }
            }
          }
        }
      } else if (dst.r1 === src.r1 && dst.r2 === src.r2 && dst.c2 > src.c2) {
        // Umplere pe orizontală (extinde coloane)
        const count = dst.c2 - src.c2;
        for (let r = src.r1; r <= src.r2; r++) {
          const srcCells = [];
          for (let c = src.c1; c <= src.c2; c++) {
            const cell = sh.cells[key(r, c)];
            const val = getCellValue(s, r, c);
            srcCells.push({ c, raw: cell?.raw ?? '', numFmt: cell?.numFmt, style: cell?.style, val });
          }
          const hasFormula = srcCells.some(x => typeof x.raw === 'string' && x.raw.startsWith('='));
          if (hasFormula) {
            for (let i = 0; i < count; i++) {
              const sCell = srcCells[i % srcCells.length];
              const targetC = src.c2 + 1 + i;
              const raw = typeof sCell.raw === 'string' && sCell.raw.startsWith('=')
                ? shiftFormulaRefs(sCell.raw, 0, targetC - sCell.c) : sCell.raw;
              updates.push({ r, c: targetC, raw, style: sCell.style ? cloneJson(sCell.style) : undefined, numFmt: sCell.numFmt });
            }
          } else {
            const typedVals = srcCells.map(x => {
              const p = parseUserInput(x.raw);
              return typeof p.hfVal === 'number' ? p.hfVal : x.raw;
            });
            const nextVals = inferNextSeries(typedVals, count);
            for (let i = 0; i < count; i++) {
              const sCell = srcCells[i % srcCells.length];
              updates.push({ r, c: src.c2 + 1 + i, raw: nextVals[i], style: sCell.style ? cloneJson(sCell.style) : undefined, numFmt: sCell.numFmt });
            }
          }
        }
      }

      if (!updates.length) return;
      pushUndo('Umplere automată');
      hf.batch(() => {
        for (const u of updates) applySingleCell(s, u.r, u.c, u.raw, u);
      });
      emit('cell');
    }

    // Foi (file jos)
    function uniqueSheetName(base) {
      let name = String(base || 'Foaie').replace(/[\\/?*[\]:]/g, '').trim().slice(0, 31) || 'Foaie';
      if (!wb.sheets.some(s => s.name.toLowerCase() === name.toLowerCase())) return name;
      let i = 2;
      while (wb.sheets.some(s => s.name.toLowerCase() === (name + ' (' + i + ')').toLowerCase())) i++;
      return (name + ' (' + i + ')').slice(0, 31);
    }

    function addSheet(name) {
      pushUndo('Foaie nouă');
      const nm = uniqueSheetName(name || 'Foaie' + (wb.sheets.length + 1));
      const sh = createSheetObj(nm);
      wb.sheets.push(sh);
      hf.addSheet(nm);
      wb.activeSheet = wb.sheets.length - 1;
      emit('sheets');
      return wb.activeSheet;
    }

    function renameSheet(idx, newName) {
      const sh = wb.sheets[idx];
      if (!sh) return false;
      const clean = String(newName || '').replace(/[\\/?*[\]:]/g, '').trim().slice(0, 31);
      if (!clean || clean === sh.name) return false;
      if (wb.sheets.some((s, i) => i !== idx && s.name.toLowerCase() === clean.toLowerCase())) return false;
      pushUndo('Redenumire foaie');
      const sid = hf.getSheetId(sh.name);
      hf.renameSheet(sid, clean);
      sh.name = clean;
      syncAllFormulasFromHF();
      emit('sheets');
      return true;
    }

    function deleteSheet(idx) {
      if (wb.sheets.length <= 1 || idx < 0 || idx >= wb.sheets.length) return false;
      pushUndo('Ștergere foaie');
      const sid = hfSheetId(idx);
      wb.sheets.splice(idx, 1);
      if (sid != null) hf.removeSheet(sid);
      if (wb.activeSheet >= wb.sheets.length) wb.activeSheet = wb.sheets.length - 1;
      emit('sheets');
      return true;
    }

    function moveSheet(fromIdx, toIdx) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= wb.sheets.length || toIdx >= wb.sheets.length) return false;
      pushUndo('Mutare foaie');
      const [sh] = wb.sheets.splice(fromIdx, 1);
      wb.sheets.splice(toIdx, 0, sh);
      wb.activeSheet = toIdx;
      emit('sheets');
      return true;
    }

    function duplicateSheet(idx) {
      const src = wb.sheets[idx];
      if (!src) return -1;
      pushUndo('Duplicare foaie');
      const copy = cloneJson(src);
      copy.id = 's_' + Math.random().toString(36).slice(2, 9);
      copy.name = uniqueSheetName(src.name + ' copie');
      wb.sheets.splice(idx + 1, 0, copy);
      hf.addSheet(copy.name);
      const sid = hf.getSheetId(copy.name);
      const data = serializeSheetForHF(copy);
      if (data.length && (data.length > 1 || data[0].length > 0)) hf.setSheetContent(sid, data);
      wb.activeSheet = idx + 1;
      emit('sheets');
      return wb.activeSheet;
    }

    // Sortare (suportă mai multe coloane)
    function getSheetUsedBounds(s) {
      const sh = wb.sheets[s];
      let maxR = 0, maxC = 0, hasData = false;
      for (const [k, cell] of Object.entries(sh.cells)) {
        if (!cell || (cell.raw === '' && !cell.style)) continue;
        const [r, c] = parseKey(k);
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
        hasData = true;
      }
      return { maxR, maxC, hasData };
    }

    function sortRange(s, range, specs) {
      const sh = wb.sheets[s];
      if (!sh || !specs || !specs.length) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      if (n.r2 <= n.r1) return;
      pushUndo('Sortare');

      const rows = [];
      for (let r = n.r1; r <= n.r2; r++) {
        const rowCells = [];
        const sortKeys = specs.map(sp => plainValue(getCellValue(s, r, sp.col)));
        for (let c = n.c1; c <= n.c2; c++) {
          const cell = sh.cells[key(r, c)];
          rowCells.push({
            c,
            origR: r,
            cell: cell ? cloneJson(cell) : null,
          });
        }
        rows.push({ origR: r, sortKeys, rowCells });
      }

      rows.sort((a, b) => {
        for (let i = 0; i < specs.length; i++) {
          const va = a.sortKeys[i], vb = b.sortKeys[i];
          const emptyA = va === '' || va == null, emptyB = vb === '' || vb == null;
          if (emptyA && emptyB) continue;
          if (emptyA) return 1; // celulele goale la final
          if (emptyB) return -1;
          let cmp = 0;
          if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
          else cmp = String(va).localeCompare(String(vb), 'ro', { numeric: true, sensitivity: 'base' });
          if (cmp !== 0) return specs[i].dir === 'desc' ? -cmp : cmp;
        }
        return 0;
      });

      hf.batch(() => {
        for (let idx = 0; idx < rows.length; idx++) {
          const targetR = n.r1 + idx;
          const rowObj = rows[idx];
          const dRow = targetR - rowObj.origR;
          for (const item of rowObj.rowCells) {
            if (!item.cell) {
              applySingleCell(s, targetR, item.c, '', { style: undefined, numFmt: undefined });
            } else {
              let raw = item.cell.raw;
              if (typeof raw === 'string' && raw.startsWith('=')) {
                raw = shiftFormulaRefs(raw, dRow, 0);
              }
              applySingleCell(s, targetR, item.c, raw, { style: item.cell.style, numFmt: item.cell.numFmt });
            }
          }
        }
      });
      emit('cell');
    }

    // Filtru automat pe antet
    function recomputeFilter(s) {
      const sh = wb.sheets[s];
      if (!sh) return;
      sh.filteredHidden = {};
      const flt = sh.filter;
      if (!flt) return;
      for (let r = flt.r1 + 1; r <= flt.r2; r++) {
        let visible = true;
        for (const [colStr, rule] of Object.entries(flt.cols || {})) {
          const c = +colStr;
          const v = plainValue(getCellValue(s, r, c));
          const disp = getCellDisplay(s, r, c);
          if (rule.hiddenValues && rule.hiddenValues.includes(disp)) {
            visible = false; break;
          }
          if (rule.cond) {
            const { op, val } = rule.cond;
            if (!evalCondition(v, disp, op, val)) { visible = false; break; }
          }
        }
        if (!visible) sh.filteredHidden[r] = true;
      }
    }

    function evalCondition(rawVal, dispVal, op, target) {
      const numV = typeof rawVal === 'number' ? rawVal : parseNumberStr(String(dispVal));
      const numT = typeof target === 'number' ? target : parseNumberStr(String(target));
      const sV = String(dispVal ?? '').toLowerCase();
      const sT = String(target ?? '').toLowerCase();
      switch (op) {
        case '=': return numV != null && numT != null ? numV === numT : sV === sT;
        case '!=': return numV != null && numT != null ? numV !== numT : sV !== sT;
        case '>': return numV != null && numT != null ? numV > numT : sV > sT;
        case '<': return numV != null && numT != null ? numV < numT : sV < sT;
        case '>=': return numV != null && numT != null ? numV >= numT : sV >= sT;
        case '<=': return numV != null && numT != null ? numV <= numT : sV <= sT;
        case 'contine': return sV.includes(sT);
        case 'incepe_cu': return sV.startsWith(sT);
        case 'gol': return String(dispVal ?? '').trim() === '';
        case 'nevid': return String(dispVal ?? '').trim() !== '';
        default: return true;
      }
    }

    function setFilter(s, range) {
      const sh = wb.sheets[s];
      if (!sh) return;
      pushUndo('Filtru automat');
      sh.filter = { ...normalizeRange(range.r1, range.c1, range.r2, range.c2), cols: {} };
      sh.filteredHidden = {};
      emit('filter');
    }

    function clearFilter(s) {
      const sh = wb.sheets[s];
      if (!sh) return;
      pushUndo('Elimină filtru');
      sh.filter = null;
      sh.filteredHidden = {};
      emit('filter');
    }

    function setColumnFilter(s, col, rule) {
      const sh = wb.sheets[s];
      if (!sh || !sh.filter) return;
      if (!rule || ((!rule.hiddenValues || !rule.hiddenValues.length) && !rule.cond)) {
        delete sh.filter.cols[col];
      } else {
        sh.filter.cols[col] = rule;
      }
      recomputeFilter(s);
      emit('filter');
    }

    // Eliminare duplicate
    function removeDuplicates(s, range, cols) {
      const sh = wb.sheets[s];
      if (!sh) return 0;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      const checkCols = cols && cols.length ? cols : Array.from({ length: n.c2 - n.c1 + 1 }, (_, i) => n.c1 + i);
      const seen = new Set();
      const keepRows = [];
      let removed = 0;
      for (let r = n.r1; r <= n.r2; r++) {
        const sig = checkCols.map(c => String(plainValue(getCellValue(s, r, c)))).join('\x00');
        if (seen.has(sig)) removed++;
        else { seen.add(sig); keepRows.push(r); }
      }
      if (!removed) return 0;
      pushUndo('Eliminare duplicate');
      const saved = keepRows.map(r => {
        const row = [];
        for (let c = n.c1; c <= n.c2; c++) row.push(sh.cells[key(r, c)] ? cloneJson(sh.cells[key(r, c)]) : null);
        return row;
      });
      hf.batch(() => {
        for (let r = n.r1; r <= n.r2; r++) {
          const idx = r - n.r1;
          for (let c = n.c1; c <= n.c2; c++) {
            const cell = idx < saved.length ? saved[idx][c - n.c1] : null;
            if (!cell) applySingleCell(s, r, c, '', { style: undefined, numFmt: undefined });
            else applySingleCell(s, r, c, cell.raw, { style: cell.style, numFmt: cell.numFmt });
          }
        }
      });
      emit('cell');
      return removed;
    }

    // Text în coloane
    function textToColumns(s, range, delimiter = ',') {
      const sh = wb.sheets[s];
      if (!sh) return;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      const rows = [];
      for (let r = n.r1; r <= n.r2; r++) {
        const txt = getCellDisplay(s, r, n.c1);
        if (txt) rows.push({ r, parts: txt.split(delimiter).map(x => x.trim()) });
      }
      if (!rows.length) return;
      pushUndo('Text în coloane');
      hf.batch(() => {
        for (const row of rows) {
          for (let i = 0; i < row.parts.length; i++) {
            applySingleCell(s, row.r, n.c1 + i, row.parts[i]);
          }
        }
      });
      emit('cell');
    }

    // Căutare și înlocuire
    function findAll(query, opts = {}) {
      const q = String(query || '');
      if (!q) return [];
      const matchCase = !!opts.matchCase;
      const inFormulas = opts.inFormulas !== false;
      const scopeSheets = opts.allSheets ? wb.sheets.map((_, i) => i) : [opts.sheetIdx ?? wb.activeSheet];
      const needle = matchCase ? q : q.toLowerCase();
      const hits = [];
      for (const si of scopeSheets) {
        const sh = wb.sheets[si];
        if (!sh) continue;
        const keys = Object.keys(sh.cells).sort((a, b) => {
          const [ra, ca] = parseKey(a), [rb, cb] = parseKey(b);
          return ra - rb || ca - cb;
        });
        for (const k of keys) {
          const [r, c] = parseKey(k);
          const cell = sh.cells[k];
          const disp = getCellDisplay(si, r, c);
          const hay = inFormulas && cell?.raw ? String(cell.raw) : disp;
          const h1 = matchCase ? hay : hay.toLowerCase();
          const h2 = matchCase ? disp : disp.toLowerCase();
          if (h1.includes(needle) || h2.includes(needle)) {
            hits.push({ sheetIdx: si, sheetName: sh.name, r, c, raw: cell?.raw ?? '', display: disp });
          }
        }
      }
      return hits;
    }

    function replaceAll(query, replacement, opts = {}) {
      const hits = findAll(query, opts);
      if (!hits.length) return 0;
      pushUndo('Înlocuire');
      const flags = opts.matchCase ? 'g' : 'gi';
      const escRe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escRe, flags);
      let count = 0;
      hf.batch(() => {
        for (const hit of hits) {
          const cell = wb.sheets[hit.sheetIdx].cells[key(hit.r, hit.c)];
          const src = String(cell?.raw ?? hit.display);
          const next = src.replace(re, replacement);
          if (next !== src) {
            applySingleCell(hit.sheetIdx, hit.r, hit.c, next, { style: cell?.style, numFmt: cell?.numFmt });
            count++;
          }
        }
      });
      emit('cell');
      return count;
    }

    // Tabel pivot simplu
    function buildPivot(s, range, cfg) {
      const sh = wb.sheets[s];
      if (!sh) return -1;
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      const headers = [];
      for (let c = n.c1; c <= n.c2; c++) {
        headers.push({ col: c, name: getCellDisplay(s, n.r1, c) || colToName(c) });
      }
      const rowCol = cfg.rowCol ?? n.c1;
      const colCol = cfg.colCol ?? null;
      const valCol = cfg.valCol ?? n.c2;
      const agg = cfg.agg || 'sum';

      const rowKeys = [], colKeys = [];
      const rowSet = new Set(), colSet = new Set();
      const buckets = new Map();

      for (let r = n.r1 + 1; r <= n.r2; r++) {
        const rk = getCellDisplay(s, r, rowCol) || '(gol)';
        const ck = colCol != null ? (getCellDisplay(s, r, colCol) || '(gol)') : 'Valoare';
        const rawV = plainValue(getCellValue(s, r, valCol));
        if (!rowSet.has(rk)) { rowSet.add(rk); rowKeys.push(rk); }
        if (!colSet.has(ck)) { colSet.add(ck); colKeys.push(ck); }
        const bk = rk + '\x00' + ck;
        if (!buckets.has(bk)) buckets.set(bk, []);
        const num = typeof rawV === 'number' ? rawV : parseNumberStr(String(rawV));
        if (agg === 'count') buckets.get(bk).push(rawV !== '' && rawV != null ? 1 : 0);
        else if (num != null) buckets.get(bk).push(num);
      }

      const calc = arr => {
        if (!arr || !arr.length) return 0;
        if (agg === 'count') return arr.reduce((a, b) => a + b, 0);
        if (agg === 'sum') return arr.reduce((a, b) => a + b, 0);
        if (agg === 'avg') return arr.reduce((a, b) => a + b, 0) / arr.length;
        if (agg === 'min') return Math.min(...arr);
        if (agg === 'max') return Math.max(...arr);
        return 0;
      };

      const newIdx = addSheet('Pivot ' + sh.name);
      const rowHeaderName = headers.find(h => h.col === rowCol)?.name || 'Rând';
      const boldStyle = { bold: true, bg: '#263238', fg: '#ffffff' };
      const updates = [{ r: 0, c: 0, raw: rowHeaderName, style: boldStyle }];
      colKeys.forEach((ck, ci) => updates.push({ r: 0, c: ci + 1, raw: ck, style: boldStyle }));
      if (colKeys.length > 1) updates.push({ r: 0, c: colKeys.length + 1, raw: 'Total', style: boldStyle });

      rowKeys.forEach((rk, ri) => {
        const r = ri + 1;
        updates.push({ r, c: 0, raw: rk, style: { bold: true } });
        const rowArr = [];
        colKeys.forEach((ck, ci) => {
          const vals = buckets.get(rk + '\x00' + ck) || [];
          rowArr.push(...vals);
          const v = vals.length ? calc(vals) : '';
          updates.push({ r, c: ci + 1, raw: v === '' ? '' : String(Math.round(v * 1e6) / 1e6) });
        });
        if (colKeys.length > 1) {
          const tot = rowArr.length ? calc(rowArr) : '';
          updates.push({ r, c: colKeys.length + 1, raw: tot === '' ? '' : String(Math.round(tot * 1e6) / 1e6), style: { bold: true } });
        }
      });

      setCellsBatch(newIdx, updates, 'Tabel pivot');
      return newIdx;
    }

    // Formatare condiționată
    function evalCondFormats(s, r, c, rawVal, dispVal) {
      const sh = wb.sheets[s];
      if (!sh || !sh.condFormats.length) return null;
      let res = null;
      for (const cf of sh.condFormats) {
        const rg = cf.range;
        if (r < rg.r1 || r > rg.r2 || c < rg.c1 || c > rg.c2) continue;
        const num = typeof rawVal === 'number' ? rawVal : parseNumberStr(String(dispVal));
        let match = false;
        let dataBarPct = null;
        let scaleBg = null;

        if (cf.type === 'gt' && num != null) match = num > +cf.v1;
        else if (cf.type === 'lt' && num != null) match = num < +cf.v1;
        else if (cf.type === 'eq') match = String(dispVal).toLowerCase() === String(cf.v1 ?? '').toLowerCase() || (num != null && num === +cf.v1);
        else if (cf.type === 'between' && num != null) match = num >= Math.min(+cf.v1, +cf.v2) && num <= Math.max(+cf.v1, +cf.v2);
        else if (cf.type === 'contains') match = String(dispVal).toLowerCase().includes(String(cf.v1 ?? '').toLowerCase());
        else if (cf.type === 'dup' || cf.type === 'top' || cf.type === 'databar' || cf.type === 'colorscale') {
          const vals = [];
          const counts = new Map();
          for (let rr = rg.r1; rr <= rg.r2; rr++) {
            for (let cc = rg.c1; cc <= rg.c2; cc++) {
              const vv = plainValue(getCellValue(s, rr, cc));
              const dd = String(vv ?? '');
              if (dd !== '') counts.set(dd, (counts.get(dd) || 0) + 1);
              if (typeof vv === 'number' && isFinite(vv)) vals.push(vv);
            }
          }
          if (cf.type === 'dup') {
            match = dispVal !== '' && (counts.get(String(rawVal ?? dispVal)) || 0) > 1;
          } else if (cf.type === 'top' && num != null && vals.length) {
            const sorted = vals.slice().sort((a, b) => b - a);
            const nth = sorted[Math.min((cf.n || 3) - 1, sorted.length - 1)];
            match = num >= nth;
          } else if ((cf.type === 'databar' || cf.type === 'colorscale') && num != null && vals.length) {
            const min = Math.min(...vals), max = Math.max(...vals);
            const ratio = max > min ? (num - min) / (max - min) : 1;
            if (cf.type === 'databar') dataBarPct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
            else {
              const rCol = Math.round(220 * (1 - ratio) + 46 * ratio);
              const gCol = Math.round(70 * (1 - ratio) + 185 * ratio);
              const bCol = Math.round(60 * (1 - ratio) + 90 * ratio);
              scaleBg = `rgba(${rCol},${gCol},${bCol},0.35)`;
            }
          }
        }

        if (match || dataBarPct != null || scaleBg) {
          res = res || {};
          if (match && cf.style) Object.assign(res, cf.style);
          if (dataBarPct != null) { res.dataBarPct = dataBarPct; res.dataBarColor = cf.color || '#1ba1e2'; }
          if (scaleBg) res.bg = scaleBg;
        }
      }
      return res;
    }

    // Statistici selecție
    function rangeStats(s, range) {
      const n = normalizeRange(range.r1, range.c1, range.r2, range.c2);
      let count = 0, numCount = 0, sum = 0, min = Infinity, max = -Infinity;
      const limit = Math.min((n.r2 - n.r1 + 1) * (n.c2 - n.c1 + 1), 20000);
      let seen = 0;
      for (let r = n.r1; r <= n.r2 && seen < limit; r++) {
        for (let c = n.c1; c <= n.c2 && seen < limit; c++) {
          seen++;
          const cell = getCell(s, r, c);
          const val = getCellValue(s, r, c);
          if (val != null && val !== '' && (!cell || cell.raw !== '')) {
            count++;
            if (typeof val === 'number' && isFinite(val)) {
              numCount++;
              sum += val;
              if (val < min) min = val;
              if (val > max) max = val;
            }
          } else if (cell && cell.raw !== '') {
            count++;
            if (typeof val === 'number' && isFinite(val)) {
              numCount++;
              sum += val;
              if (val < min) min = val;
              if (val > max) max = val;
            }
          }
        }
      }
      return {
        count,
        numCount,
        sum: numCount ? sum : 0,
        avg: numCount ? sum / numCount : 0,
        min: numCount ? min : 0,
        max: numCount ? max : 0,
      };
    }

    // Intervale denumite
    function addNamedExpr(name, expr) {
      const clean = String(name || '').trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(clean)) throw new Error('Nume invalid (folosește litere, cifre, _)');
      const norm = expr.startsWith('=') ? normalizeFormula(expr) : '=' + normalizeFormula(expr);
      pushUndo('Nume definit');
      if (wb.namedExprs[clean]) hf.changeNamedExpression(clean, norm);
      else hf.addNamedExpression(clean, norm);
      wb.namedExprs[clean] = norm;
      emit('names');
    }

    function removeNamedExpr(name) {
      if (!wb.namedExprs[name]) return;
      pushUndo('Ștergere nume');
      hf.removeNamedExpression(name);
      delete wb.namedExprs[name];
      emit('names');
    }

    function toJSON() {
      return {
        v: 1,
        filePath: wb.filePath,
        fileName: wb.fileName,
        activeSheet: wb.activeSheet,
        namedExprs: wb.namedExprs,
        sheets: wb.sheets,
        dirty: wb.dirty,
        savedAt: Date.now(),
      };
    }

    function loadJSON(data) {
      if (!data || !Array.isArray(data.sheets) || !data.sheets.length) return false;
      wb.sheets = data.sheets.map(s => Object.assign(createSheetObj(s.name || 'Foaie1'), s));
      wb.activeSheet = Math.min(data.activeSheet || 0, wb.sheets.length - 1);
      wb.namedExprs = data.namedExprs || {};
      wb.filePath = data.filePath ?? wb.filePath;
      wb.fileName = data.fileName ?? wb.fileName;
      wb.undoStack = [];
      wb.redoStack = [];
      wb.dirty = !!data.dirty;
      rebuildHF();
      for (let i = 0; i < wb.sheets.length; i++) recomputeFilter(i);
      emit('load');
      return true;
    }

    ensureInitSheet();

    return Object.assign(wb, {
      emit,
      hfSheetId,
      getCell,
      getCellValue,
      getCellFormula,
      getCellDisplay,
      setCell,
      setCellsBatch,
      clearRange,
      setRangeStyle,
      setRangeNumFmt,
      copyFormat,
      findMergeAt,
      mergeCells,
      unmergeCells,
      insertRows,
      deleteRows,
      insertCols,
      deleteCols,
      copyRange,
      cutRange,
      pasteRange,
      pasteExternalMatrix,
      autoFill,
      addSheet,
      renameSheet,
      deleteSheet,
      moveSheet,
      duplicateSheet,
      getSheetUsedBounds,
      sortRange,
      setFilter,
      clearFilter,
      setColumnFilter,
      recomputeFilter,
      removeDuplicates,
      textToColumns,
      findAll,
      replaceAll,
      buildPivot,
      evalCondFormats,
      rangeStats,
      addNamedExpr,
      removeNamedExpr,
      undo,
      redo,
      canUndo: () => wb.undoStack.length > 0,
      canRedo: () => wb.redoStack.length > 0,
      pushUndo,
      withSingleUndo,
      rebuildHF,
      toJSON,
      loadJSON,
      on(fn) { wb.listeners.add(fn); return () => wb.listeners.delete(fn); },
    });
  }

  return {
    DEFAULT_ROWS,
    DEFAULT_COLS,
    DEFAULT_COL_W,
    DEFAULT_ROW_H,
    key,
    parseKey,
    colToName,
    nameToCol,
    addrToStr,
    parseAddr,
    normalizeRange,
    parseRange,
    formatRange,
    quoteSheetName,
    normalizeFormula,
    shiftFormulaRefs,
    toggleRefAbs,
    dateToExcelSerial,
    excelSerialToParts,
    parseUserInput,
    formatCellValue,
    isCellError,
    plainValue,
    createSheetObj,
    createWorkbook,
  };
});
