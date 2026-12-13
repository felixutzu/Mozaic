'use strict';
// Desenul piesei finite din simulare (Program CNC): freza → vedere de sus cu umbre (hartă de înălțimi),
// strung → vedere laterală cu jumătate de secțiune hașurată. Folosit în Atelier 3D și în fișa de lucru (inclus în HTML).
(function (G) {
  const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0xd4d8dc; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const amesteca = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  function cota(x, a, b, y, txt, vert, cul) {
    x.save(); x.strokeStyle = cul; x.fillStyle = cul; x.lineWidth = 1; x.font = '12px system-ui, sans-serif';
    x.beginPath();
    if (!vert) { x.moveTo(a, y); x.lineTo(b, y); x.moveTo(a, y - 4); x.lineTo(a, y + 4); x.moveTo(b, y - 4); x.lineTo(b, y + 4); }
    else { x.moveTo(y, a); x.lineTo(y, b); x.moveTo(y - 4, a); x.lineTo(y + 4, a); x.moveTo(y - 4, b); x.lineTo(y + 4, b); }
    x.stroke();
    x.textAlign = 'center'; x.textBaseline = vert ? 'middle' : 'top';
    if (!vert) { const w = x.measureText(txt).width + 8; x.clearRect((a + b) / 2 - w / 2, y + 3, w, 15); x.fillText(txt, (a + b) / 2, y + 4); }
    else { x.translate(y - 6, (a + b) / 2); x.rotate(-Math.PI / 2); x.textBaseline = 'bottom'; x.fillText(txt, 0, 0); }
    x.restore();
  }
  const mm = v => (Math.round(v * 10) / 10).toString().replace('.', ',') + ' mm';

  // freza: hartă de înălțimi → umbrire (lumina din stânga-sus) + cote
  function freza(cv, im, o) {
    const date = typeof atob === 'function' ? Uint8Array.from(atob(im.date), c => c.charCodeAt(0)) : null;
    if (!date) return;
    const { w, h } = im, H = im.H || 10, k = im.mmPx;
    const z = (i, j) => { i = Math.max(0, Math.min(w - 1, i)); j = Math.max(0, Math.min(h - 1, j)); const v = date[j * w + i]; return v === 255 ? null : -v / 254 * H; };
    const baza = hex(im.culoare), umbra = [40, 44, 50];
    const src = document.createElement('canvas'); src.width = w; src.height = h;
    const sx = src.getContext('2d'), id = sx.createImageData(w, h), px = id.data;
    const L = [-0.55, -0.55, 0.63]; // lumina
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = (j * w + i) * 4, c = z(i, j);
      if (c === null) { px[p + 3] = 0; continue; }
      const zl = z(i - 1, j) ?? c, zr = z(i + 1, j) ?? c, zu = z(i, j - 1) ?? c, zd = z(i, j + 1) ?? c;
      const nx = -(zr - zl) / (2 * k), ny = (zd - zu) / (2 * k), n = Math.hypot(nx, ny, 1);
      let s = (nx * L[0] + ny * -L[1] + L[2]) / n; s = Math.max(0, Math.min(1, s));
      const adanc = Math.min(1, -c / Math.max(0.5, H * 0.25));
      // față de suprafața plană (s ≈ 0,63): pereții spre lumină se luminează, cei din umbră și fundul gravurii se închid
      const t = (0.63 - s) * 2.2 + adanc * 0.45;
      let col = t >= 0 ? amesteca(baza, umbra, Math.min(0.9, t)) : amesteca(baza, [255, 255, 255], Math.min(0.8, -t));
      // periere fină a aluminiului planat (dungi pe X)
      const zg = ((i * 7919 + j * 104729) % 13) / 13 - 0.5;
      px[p] = col[0] + zg * 6; px[p + 1] = col[1] + zg * 6; px[p + 2] = col[2] + zg * 6; px[p + 3] = 255;
    }
    sx.putImageData(id, 0, 0);
    const lat = o.latime || cv.clientWidth || 600, m = 30, scara = (lat - 2 * m) / w, inalt = Math.round(h * scara + 2 * m);
    const dpr = o.dpr || (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    cv.width = Math.round(lat * dpr); cv.height = Math.round(inalt * dpr); cv.style.height = inalt + 'px';
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, lat, inalt);
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 14; x.shadowOffsetY = 5;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, m, m, w * scara, h * scara); x.restore();
    cota(x, m, m + w * scara, m + h * scara + 8, mm(im.L), false, o.linie || '#888');
    cota(x, m, m + h * scara, m - 10, mm(im.W), true, o.linie || '#888');
  }

  // strung: jumătatea de sus în secțiune (hașurată), jos vederea exterioară cu umbrire cilindrică
  function strung(cv, im, o) {
    const n = im.ext.length; if (!n) return;
    const Lz = n * im.dz, Rmax = Math.max(...im.ext, 1);
    const lat = o.latime || cv.clientWidth || 600, m = 34, scara = Math.min((lat - 2 * m) / Lz, 150 / Rmax), inalt = Math.round(2 * Rmax * scara + 2 * m + 10);
    const dpr = o.dpr || (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    cv.width = Math.round(lat * dpr); cv.height = Math.round(inalt * dpr); cv.style.height = inalt + 'px';
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, lat, inalt);
    const cy = m + Rmax * scara, x0 = (lat + Lz * scara) / 2; // fața piesei în dreapta, mandrina în stânga
    const X = i => x0 - i * im.dz * scara, baza = hex(im.culoare), linie = o.linie || '#888';
    const contur = (semn, arr) => { x.moveTo(X(0), cy); for (let i = 0; i < n; i++) x.lineTo(X(i), cy + semn * arr[i] * scara); x.lineTo(X(n - 1), cy); };
    // jos: exterior, gradient de cilindru
    const g = x.createLinearGradient(0, cy, 0, cy + Rmax * scara);
    g.addColorStop(0, `rgb(${amesteca(baza, [255, 255, 255], 0.35)})`); g.addColorStop(0.35, `rgb(${baza})`); g.addColorStop(1, `rgb(${amesteca(baza, [20, 22, 26], 0.6)})`);
    x.beginPath(); contur(1, im.ext); x.closePath(); x.fillStyle = g; x.fill();
    // sus: secțiune (între raza interioară și cea exterioară), hașurată
    x.save(); x.beginPath();
    x.moveTo(X(0), cy - im.int[0] * scara); for (let i = 0; i < n; i++) x.lineTo(X(i), cy - im.ext[i] * scara);
    for (let i = n - 1; i >= 0; i--) x.lineTo(X(i), cy - im.int[i] * scara); x.closePath();
    x.fillStyle = `rgb(${amesteca(baza, [255, 255, 255], 0.15)})`; x.fill(); x.clip();
    x.strokeStyle = `rgba(${amesteca(baza, [0, 0, 0], 0.55)},.8)`; x.lineWidth = 1;
    x.beginPath(); for (let t = -inalt; t < lat + inalt; t += 7) { x.moveTo(t, cy); x.lineTo(t + inalt, cy - inalt); } x.stroke(); x.restore();
    // gaura (jos, exterior ascuns → linie întreruptă)
    x.strokeStyle = linie; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(X(0), cy - im.ext[0] * scara); for (let i = 0; i < n; i++) x.lineTo(X(i), cy - im.ext[i] * scara); x.stroke();
    x.beginPath(); x.moveTo(X(0), cy + im.ext[0] * scara); for (let i = 0; i < n; i++) x.lineTo(X(i), cy + im.ext[i] * scara); x.stroke();
    if (im.int.some(v => v > 0)) {
      x.beginPath(); x.moveTo(X(0), cy - im.int[0] * scara); for (let i = 0; i < n; i++) x.lineTo(X(i), cy - im.int[i] * scara); x.stroke();
      x.save(); x.setLineDash([4, 3]); x.beginPath(); for (let i = 0; i < n; i++) x.lineTo(X(i), cy + im.int[i] * scara); x.stroke(); x.restore();
    }
    // muchiile treptelor (linii verticale unde raza se schimbă brusc)
    x.beginPath(); for (let i = 1; i < n; i++) if (Math.abs(im.ext[i] - im.ext[i - 1]) > 0.3) { const r = Math.max(im.ext[i], im.ext[i - 1]); x.moveTo(X(i), cy - r * scara); x.lineTo(X(i), cy + r * scara); } x.stroke();
    // axa
    x.save(); x.setLineDash([14, 3, 2, 3]); x.strokeStyle = '#e5534b'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(0) + 14, cy); x.lineTo(X(n - 1) - 14, cy); x.stroke(); x.restore();
    cota(x, X(n - 1), X(0), cy + Rmax * scara + 6, mm(Lz), false, linie);
    cota(x, cy - Rmax * scara, cy + Rmax * scara, X(n - 1) - 8, 'Ø' + mm(2 * Rmax), true, linie);
  }

  function deseneaza(cv, im, o = {}) { if (!im || !cv) return; (im.tip === 'strung' ? strung : freza)(cv, im, o); }
  const API = { deseneaza };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.CNCDesen = API;
})(typeof window !== 'undefined' ? window : globalThis);
