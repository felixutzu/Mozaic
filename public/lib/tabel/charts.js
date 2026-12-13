// Grafice native (<canvas>, fără biblioteci externe), mutabile și redimensionabile peste grilă
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./model.js'));
  } else {
    root.TabelCharts = factory(root.TabelModel);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Model) {
  'use strict';

  const PALETTE = ['#1ba1e2', '#60a917', '#fa6800', '#aa00ff', '#f0a30a', '#e51400', '#00aba9', '#f472d0'];

  function extractSeries(wb, sheetIdx, rangeStr) {
    const rg = Model.parseRange(rangeStr);
    if (!rg) return { labels: [], series: [] };
    const { r1, c1, r2, c2 } = rg;
    const rows = r2 - r1 + 1;
    const cols = c2 - c1 + 1;
    if (rows < 1 || cols < 1) return { labels: [], series: [] };

    // Detectăm dacă primul rând e antet și prima coloană e etichetă
    let startR = r1;
    const firstRowText = [];
    for (let c = c1; c <= c2; c++) {
      const v = wb.getCellValue(sheetIdx, r1, c);
      firstRowText.push(typeof v === 'string' && v.trim() !== '');
    }
    const hasHeader = rows > 1 && firstRowText.slice(cols > 1 ? 1 : 0).some(Boolean);
    if (hasHeader) startR = r1 + 1;

    const labels = [];
    const series = [];
    const dataStartC = cols > 1 ? c1 + 1 : c1;

    for (let c = dataStartC; c <= c2; c++) {
      const name = hasHeader ? (wb.getCellDisplay(sheetIdx, r1, c) || Model.colToName(c)) : Model.colToName(c);
      series.push({ name, values: [], color: PALETTE[(c - dataStartC) % PALETTE.length] });
    }

    for (let r = startR; r <= r2; r++) {
      const lbl = cols > 1 ? (wb.getCellDisplay(sheetIdx, r, c1) || String(r + 1)) : String(r + 1);
      labels.push(lbl);
      for (let c = dataStartC; c <= c2; c++) {
        const rawV = wb.getCellValue(sheetIdx, r, c);
        const num = typeof rawV === 'number' && isFinite(rawV) ? rawV : 0;
        series[c - dataStartC].values.push(num);
      }
    }

    return { labels, series };
  }

  function niceMax(v) {
    if (v <= 0) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nice * p;
  }

  function renderChartCanvas(canvas, wb, sheetIdx, chart, isLight) {
    const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    const w = Math.max(160, canvas.clientWidth || chart.w || 340);
    const h = Math.max(120, canvas.clientHeight || chart.h || 220);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const fg = isLight ? '#1a1a1a' : '#eeeeee';
    const sub = isLight ? '#666666' : '#aaaaaa';
    const grid = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)';
    ctx.clearRect(0, 0, w, h);

    const { labels, series } = extractSeries(wb, sheetIdx, chart.range);
    if (!labels.length || !series.length) {
      ctx.fillStyle = sub;
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Fără date în intervalul selectat', w / 2, h / 2);
      return;
    }

    const padL = chart.type === 'barh' ? 68 : 44;
    const padR = 14;
    const padT = series.length > 1 || chart.type === 'pie' ? 28 : 14;
    const padB = 30;
    const pw = Math.max(40, w - padL - padR);
    const ph = Math.max(40, h - padT - padB);

    // Legendă
    if (series.length > 1 && chart.type !== 'pie') {
      ctx.font = '11px sans-serif';
      let lx = padL;
      for (const s of series) {
        if (lx > w - 50) break;
        ctx.fillStyle = s.color;
        ctx.fillRect(lx, 7, 10, 10);
        ctx.fillStyle = fg;
        ctx.textAlign = 'left';
        const nm = s.name.slice(0, 14);
        ctx.fillText(nm, lx + 14, 16);
        lx += ctx.measureText(nm).width + 26;
      }
    }

    if (chart.type === 'pie') {
      const vals = series[0].values.map(v => Math.max(0, v));
      const sum = vals.reduce((a, b) => a + b, 0);
      if (!sum) {
        ctx.fillStyle = sub; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Total = 0', w / 2, h / 2); return;
      }
      const cx = w * 0.38, cy = h * 0.52;
      const r = Math.max(24, Math.min(cx - 14, cy - 14));
      let ang = -Math.PI / 2;
      vals.forEach((v, i) => {
        const slice = (v / sum) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, ang, ang + slice);
        ctx.closePath();
        ctx.fillStyle = PALETTE[i % PALETTE.length];
        ctx.fill();
        ang += slice;
      });
      // Legendă laterală
      let ly = 22;
      const lx = cx + r + 14;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      labels.slice(0, 10).forEach((lb, i) => {
        if (ly > h - 10) return;
        ctx.fillStyle = PALETTE[i % PALETTE.length];
        ctx.fillRect(lx, ly - 8, 9, 9);
        ctx.fillStyle = fg;
        const pct = Math.round((vals[i] / sum) * 100);
        ctx.fillText(`${lb.slice(0, 12)} (${pct}%)`, lx + 13, ly);
        ly += 16;
      });
      return;
    }

    const allVals = series.flatMap(s => s.values);
    const rawMax = Math.max(0, ...allVals);
    const rawMin = Math.min(0, ...allVals);
    const maxV = niceMax(rawMax || 1);
    const minV = rawMin < 0 ? -niceMax(-rawMin) : 0;
    const span = (maxV - minV) || 1;

    if (chart.type === 'barh') {
      // Bare orizontale
      const ticks = 4;
      ctx.font = '10px sans-serif';
      for (let t = 0; t <= ticks; t++) {
        const val = minV + (span * t) / ticks;
        const x = padL + (pw * t) / ticks;
        ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
        ctx.fillStyle = sub; ctx.textAlign = 'center';
        ctx.fillText(Model.formatCellValue(Math.round(val * 100) / 100, 'general'), x, padT + ph + 14);
      }
      const n = labels.length;
      const groupH = ph / n;
      const barH = Math.max(3, (groupH * 0.72) / series.length);
      const zeroX = padL + ((0 - minV) / span) * pw;
      labels.forEach((lb, i) => {
        const gy = padT + i * groupH;
        ctx.fillStyle = fg; ctx.font = '11px sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(lb.slice(0, 10), padL - 6, gy + groupH / 2 + 4);
        series.forEach((s, si) => {
          const val = s.values[i] || 0;
          const vx = padL + ((val - minV) / span) * pw;
          ctx.fillStyle = s.color;
          ctx.fillRect(Math.min(zeroX, vx), gy + groupH * 0.14 + si * barH, Math.max(1, Math.abs(vx - zeroX)), barH - 1);
        });
      });
      return;
    }

    // Axe Y & linii de grilă
    const ticks = 4;
    ctx.font = '10px sans-serif';
    for (let t = 0; t <= ticks; t++) {
      const val = minV + (span * t) / ticks;
      const y = padT + ph - (ph * t) / ticks;
      ctx.strokeStyle = grid;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
      ctx.fillStyle = sub;
      ctx.textAlign = 'right';
      ctx.fillText(Model.formatCellValue(Math.round(val * 100) / 100, 'general'), padL - 6, y + 3);
    }

    const zeroY = padT + ph - ((0 - minV) / span) * ph;
    const n = labels.length;

    // Etichete X
    const stepLbl = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 48))));
    ctx.fillStyle = sub;
    ctx.textAlign = 'center';
    for (let i = 0; i < n; i += stepLbl) {
      const x = chart.type === 'bar'
        ? padL + (i + 0.5) * (pw / n)
        : padL + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
      ctx.fillText(labels[i].slice(0, 10), x, padT + ph + 15);
    }

    if (chart.type === 'bar') {
      const groupW = pw / n;
      const barW = Math.max(2, (groupW * 0.72) / series.length);
      for (let i = 0; i < n; i++) {
        const gx = padL + i * groupW + groupW * 0.14;
        series.forEach((s, si) => {
          const val = s.values[i] || 0;
          const vy = padT + ph - ((val - minV) / span) * ph;
          ctx.fillStyle = s.color;
          ctx.fillRect(gx + si * barW, Math.min(zeroY, vy), Math.max(1, barW - 1), Math.max(1, Math.abs(zeroY - vy)));
        });
      }
    } else if (chart.type === 'line' || chart.type === 'area') {
      series.forEach(s => {
        const pts = s.values.map((v, i) => ({
          x: padL + (n === 1 ? pw / 2 : (i / (n - 1)) * pw),
          y: padT + ph - ((v - minV) / span) * ph,
        }));
        if (chart.type === 'area' && pts.length) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, zeroY);
          pts.forEach(p => ctx.lineTo(p.x, p.y));
          ctx.lineTo(pts[pts.length - 1].x, zeroY);
          ctx.closePath();
          ctx.fillStyle = s.color + '44';
          ctx.fill();
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, idx) => idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.stroke();
        ctx.fillStyle = s.color;
        pts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); });
      });
    } else if (chart.type === 'scatter') {
      series.forEach(s => {
        ctx.fillStyle = s.color;
        s.values.forEach((v, i) => {
          const x = padL + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
          const y = padT + ph - ((v - minV) / span) * ph;
          ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        });
      });
    }
  }

  return {
    extractSeries,
    renderChartCanvas,
  };
});
