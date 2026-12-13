// Protocol AI, constructor de context, parser/validator JSON și executor de acțiuni (Browser + Node.js)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./model.js'));
  } else {
    root.TabelAI = factory(root.TabelModel);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Model) {
  'use strict';

  const VALID_OPS = new Set(['=', '!=', '>', '<', '>=', '<=', 'contine', 'incepe_cu', 'gol', 'nevid']);
  const VALID_ACTIONS = new Set(['sorteaza', 'majuscule', 'minuscule', 'titlu', 'sterge_goale', 'elimina_duplicate', 'inlocuieste', 'seteaza']);

  function fold(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function inferColType(wb, s, col, startRow, endRow) {
    let num = 0, txt = 0, dt = 0, frm = 0;
    const lim = Math.min(endRow, startRow + 30);
    for (let r = startRow; r <= lim; r++) {
      const cell = wb.getCell(s, r, col);
      if (cell && typeof cell.raw === 'string' && cell.raw.startsWith('=')) frm++;
      const v = wb.getCellValue(s, r, col);
      if (v == null || v === '') continue;
      if (cell?.numFmt && String(cell.numFmt).toLowerCase().includes('yy')) dt++;
      else if (typeof v === 'number') num++;
      else txt++;
    }
    if (frm && !num && !txt) return 'formulă';
    if (dt >= num && dt > 0) return 'dată';
    if (num >= txt && num > 0) return 'număr';
    if (txt > 0) return 'text';
    return 'gol';
  }

  function buildContext(wb, sheetIdx, sel) {
    const sh = wb.sheets[sheetIdx];
    if (!sh) return '';
    const bounds = wb.getSheetUsedBounds(sheetIdx);
    const maxC = Math.min(bounds.maxC, 25);
    const maxR = bounds.maxR;

    const headers = [];
    for (let c = 0; c <= maxC; c++) {
      const hName = wb.getCellDisplay(sheetIdx, 0, c) || Model.colToName(c);
      headers.push({
        col: Model.colToName(c),
        nume: hName,
        tip: inferColType(wb, sheetIdx, c, 1, Math.max(1, maxR)),
      });
    }

    const rows = [];
    const sampleEnd = Math.min(maxR, 14);
    for (let r = 0; r <= sampleEnd; r++) {
      const rowObj = { _r: r + 1 };
      let any = false;
      for (let c = 0; c <= maxC; c++) {
        const d = wb.getCellDisplay(sheetIdx, r, c);
        if (d !== '') { rowObj[Model.colToName(c)] = d.slice(0, 60); any = true; }
      }
      if (any) rows.push(rowObj);
    }

    const activeCell = sel ? {
      celula: Model.addrToStr(sel.r, sel.c),
      interval: Model.formatRange(sel.r1, sel.c1, sel.r2, sel.c2),
      raw: wb.getCell(sheetIdx, sel.r, sel.c)?.raw || '',
      valoare: wb.getCellDisplay(sheetIdx, sel.r, sel.c),
    } : null;

    const payload = {
      foaie: sh.name,
      toateFoile: wb.sheets.map(x => x.name),
      numarRanduri: maxR + 1,
      numarColoane: maxC + 1,
      antete: headers,
      selectie: activeCell,
      primeleRanduri: rows,
    };

    let str = JSON.stringify(payload);
    if (str.length > 5800) {
      payload.primeleRanduri = rows.slice(0, 8);
      str = JSON.stringify(payload);
    }
    return str.slice(0, 5950);
  }

  function extractJsonCandidate(rawText) {
    let s = String(rawText || '').trim();
    // Elimină blocurile markdown ```json ... ```
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
    if (fence) s = fence[1].trim();
    const firstBrace = s.indexOf('{');
    const lastBrace = s.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return s.slice(firstBrace, lastBrace + 1);
    }
    return s;
  }

  function parseAIResponse(rawText) {
    const candidate = extractJsonCandidate(rawText);
    let obj;
    try {
      obj = JSON.parse(candidate);
    } catch (e) {
      return { ok: false, error: 'JSON invalid: ' + e.message, raw: rawText };
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'Răspunsul nu este un obiect JSON.', raw: rawText };
    }

    const tip = String(obj.tip || '').toLowerCase().trim();
    if (tip === 'filtru') {
      if (!Array.isArray(obj.conditii) || !obj.conditii.length) {
        return { ok: false, error: 'Tipul "filtru" necesită o listă nevidă "conditii".', raw: rawText };
      }
      for (const c of obj.conditii) {
        if (!c || !c.coloana || !VALID_OPS.has(String(c.op))) {
          return { ok: false, error: 'Condiție de filtru invalidă (lipsește coloana sau operatorul).', raw: rawText };
        }
      }
      return { ok: true, plan: { tip: 'filtru', conditii: obj.conditii } };
    }

    if (tip === 'formula') {
      const tinta = String(obj.tinta || '').trim();
      const formula = String(obj.formula || '').trim();
      if (!Model.parseRange(tinta)) {
        return { ok: false, error: 'Țintă de celulă/interval invalidă: ' + tinta, raw: rawText };
      }
      if (!formula.startsWith('=')) {
        return { ok: false, error: 'Formula trebuie să înceapă cu "=".', raw: rawText };
      }
      return { ok: true, plan: { tip: 'formula', tinta, formula: Model.normalizeFormula(formula) } };
    }

    if (tip === 'actiuni') {
      if (!Array.isArray(obj.pasi) || !obj.pasi.length) {
        return { ok: false, error: 'Tipul "actiuni" necesită lista "pasi".', raw: rawText };
      }
      for (const p of obj.pasi) {
        if (!p || !VALID_ACTIONS.has(String(p.actiune))) {
          return { ok: false, error: 'Acțiune necunoscută: ' + (p?.actiune || '?'), raw: rawText };
        }
      }
      return { ok: true, plan: { tip: 'actiuni', pasi: obj.pasi } };
    }

    if (tip === 'text') {
      return { ok: true, plan: { tip: 'text', raspuns: String(obj.raspuns ?? '') } };
    }

    return { ok: false, error: 'Tip JSON necunoscut: ' + tip, raw: rawText };
  }

  function resolveColIndex(wb, s, colRef) {
    const raw = String(colRef || '').trim();
    if (!raw) return -1;
    // Încearcă mai întâi potrivire cu antetul din rândul 1
    const bounds = wb.getSheetUsedBounds(s);
    const targetFold = fold(raw);
    for (let c = 0; c <= bounds.maxC; c++) {
      const h = wb.getCellDisplay(s, 0, c);
      if (h && fold(h) === targetFold) return c;
    }
    // Apoi literă de coloană (ex: "C", "AA")
    if (/^[A-Za-z]{1,3}$/.test(raw)) {
      const idx = Model.nameToCol(raw);
      if (idx >= 0) return idx;
    }
    // Interval sau celulă (ex: "A2:A5", "B2") — modelele mici scriu des coloana așa
    const rm = /^\$?([A-Za-z]{1,3})\$?\d*(?::\$?\1\$?\d*)?$/i.exec(raw);
    if (rm) {
      const idx = Model.nameToCol(rm[1].toUpperCase());
      if (idx >= 0) return idx;
    }
    // Potrivire parțială în antet
    for (let c = 0; c <= bounds.maxC; c++) {
      const h = wb.getCellDisplay(s, 0, c);
      if (h && fold(h).includes(targetFold)) return c;
    }
    return -1;
  }

  function describePlan(wb, s, plan) {
    if (plan.tip === 'text') return plan.raspuns;
    if (plan.tip === 'filtru') {
      return 'Filtrare: ' + plan.conditii.map(c => `${c.coloana} ${c.op} ${c.valoare ?? ''}`).join(' ȘI ');
    }
    if (plan.tip === 'formula') {
      return `Aplică formula ${plan.formula} în ${plan.tinta}`;
    }
    if (plan.tip === 'actiuni') {
      return 'Pași: ' + plan.pasi.map(p => {
        if (p.actiune === 'sorteaza') return `sortează după ${p.coloana} (${p.ordine || 'asc'})`;
        if (p.actiune === 'majuscule') return `majuscule pe ${p.coloana}`;
        if (p.actiune === 'minuscule') return `minuscule pe ${p.coloana}`;
        if (p.actiune === 'titlu') return `majusculă inițială pe ${p.coloana}`;
        if (p.actiune === 'sterge_goale') return 'șterge rândurile goale';
        if (p.actiune === 'elimina_duplicate') return `elimină duplicate${p.coloana ? ' (' + p.coloana + ')' : ''}`;
        if (p.actiune === 'inlocuieste') return `înlocuiește „${p.cauta}” cu „${p.cu}”`;
        if (p.actiune === 'seteaza') return `setează ${p.tinta} = ${p.valoare}`;
        return p.actiune;
      }).join('; ');
    }
    return '';
  }

  function applyAIPlan(wb, s, plan) {
    if (!plan || plan.tip === 'text') return { applied: false, message: plan?.raspuns || '' };
    const sh = wb.sheets[s];
    if (!sh) throw new Error('Foaie inexistentă');
    const bounds = wb.getSheetUsedBounds(s);

    if (plan.tip === 'filtru') {
      const maxR = Math.max(1, bounds.maxR);
      const maxC = Math.max(0, bounds.maxC);
      wb.pushUndo('Filtru AI');
      sh.filter = { r1: 0, c1: 0, r2: maxR, c2: maxC, cols: {} };
      for (const cond of plan.conditii) {
        const colIdx = resolveColIndex(wb, s, cond.coloana);
        if (colIdx < 0) throw new Error('Nu am găsit coloana „' + cond.coloana + '”.');
        sh.filter.cols[colIdx] = { cond: { op: cond.op, val: cond.valoare } };
      }
      wb.recomputeFilter(s);
      wb.emit('filter');
      const hiddenCount = Object.keys(sh.filteredHidden).length;
      const shownCount = Math.max(0, maxR - hiddenCount);
      return { applied: true, message: `Filtru aplicat (${shownCount} rânduri afișate).` };
    }

    if (plan.tip === 'formula') {
      const rg = Model.parseRange(plan.tinta);
      if (!rg) throw new Error('Interval invalid: ' + plan.tinta);
      const updates = [];
      for (let r = rg.r1; r <= rg.r2; r++) {
        for (let c = rg.c1; c <= rg.c2; c++) {
          const f = Model.shiftFormulaRefs(plan.formula, r - rg.r1, c - rg.c1);
          updates.push({ r, c, raw: f });
        }
      }
      wb.setCellsBatch(s, updates, 'Formulă AI');
      return { applied: true, message: `Formulă aplicată pe ${updates.length} celule (${plan.tinta}).` };
    }

    if (plan.tip === 'actiuni') {
      // Executăm toți pașii într-un singur pas de Undo
      wb.withSingleUndo('Acțiuni AI', () => {
        for (const p of plan.pasi) {
          const b = wb.getSheetUsedBounds(s);
          if (p.actiune === 'sorteaza') {
            const colIdx = resolveColIndex(wb, s, p.coloana);
            if (colIdx < 0) throw new Error('Nu am găsit coloana „' + p.coloana + '”.');
            const startR = b.maxR > 0 ? 1 : 0; // păstrează antetul pe rândul 1
            wb.sortRange(s, { r1: startR, c1: 0, r2: b.maxR, c2: b.maxC }, [{ col: colIdx, dir: p.ordine === 'desc' ? 'desc' : 'asc' }]);
          } else if (p.actiune === 'majuscule' || p.actiune === 'minuscule' || p.actiune === 'titlu') {
            const colIdx = resolveColIndex(wb, s, p.coloana);
            if (colIdx < 0) throw new Error('Nu am găsit coloana „' + p.coloana + '”.');
            const updates = [];
            for (let r = 1; r <= b.maxR; r++) {
              const cell = wb.getCell(s, r, colIdx);
              if (!cell || !cell.raw || String(cell.raw).startsWith('=')) continue;
              const str = String(cell.raw);
              let next = str;
              if (p.actiune === 'majuscule') next = str.toLocaleUpperCase('ro-RO');
              else if (p.actiune === 'minuscule') next = str.toLocaleLowerCase('ro-RO');
              else next = str.toLocaleLowerCase('ro-RO').replace(/(^|\s)\S/g, m => m.toLocaleUpperCase('ro-RO'));
              if (next !== str) updates.push({ r, c: colIdx, raw: next });
            }
            if (updates.length) wb.setCellsBatch(s, updates);
          } else if (p.actiune === 'sterge_goale') {
            // Șterge rândurile complet goale dintre 0 și b.maxR de jos în sus
            for (let r = b.maxR; r >= 0; r--) {
              let empty = true;
              for (let c = 0; c <= b.maxC; c++) {
                const cell = wb.getCell(s, r, c);
                if (cell && cell.raw !== '' && cell.raw != null) { empty = false; break; }
              }
              if (empty) wb.deleteRows(s, r, 1);
            }
          } else if (p.actiune === 'elimina_duplicate') {
            const cols = p.coloana ? [resolveColIndex(wb, s, p.coloana)] : null;
            if (cols && cols[0] < 0) throw new Error('Nu am găsit coloana „' + p.coloana + '”.');
            wb.removeDuplicates(s, { r1: 1, c1: 0, r2: b.maxR, c2: b.maxC }, cols);
          } else if (p.actiune === 'inlocuieste') {
            const colIdx = p.coloana ? resolveColIndex(wb, s, p.coloana) : -1;
            const c1 = colIdx >= 0 ? colIdx : 0;
            const c2 = colIdx >= 0 ? colIdx : b.maxC;
            const updates = [];
            for (let r = 0; r <= b.maxR; r++) {
              for (let c = c1; c <= c2; c++) {
                const cell = wb.getCell(s, r, c);
                if (!cell || !cell.raw) continue;
                const next = String(cell.raw).split(String(p.cauta ?? '')).join(String(p.cu ?? ''));
                if (next !== cell.raw) updates.push({ r, c, raw: next });
              }
            }
            if (updates.length) wb.setCellsBatch(s, updates);
          } else if (p.actiune === 'seteaza') {
            const rg = Model.parseRange(p.tinta);
            if (!rg) throw new Error('Celulă invalidă: ' + p.tinta);
            const updates = [];
            for (let r = rg.r1; r <= rg.r2; r++) {
              for (let c = rg.c1; c <= rg.c2; c++) updates.push({ r, c, raw: String(p.valoare ?? '') });
            }
            wb.setCellsBatch(s, updates);
          }
        }
      });
      wb.emit('cell');
      return { applied: true, message: `Am executat ${plan.pasi.length} acțiuni.` };
    }

    return { applied: false, message: '' };
  }

  return {
    buildContext,
    extractJsonCandidate,
    parseAIResponse,
    resolveColIndex,
    describePlan,
    applyAIPlan,
  };
});
