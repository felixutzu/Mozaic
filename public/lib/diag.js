'use strict';
// Raport tehnic trimis o dată, la 10 s după deschidere: browserul, setările de aspect, dacă scena merge și erorile apărute.
(() => {
  const errs = [];
  addEventListener('error', e => errs.push(String(e.message || e.error || e).slice(0, 200) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => errs.push('promise: ' + String(e.reason?.message || e.reason).slice(0, 200)));
  const w0 = console.warn; console.warn = (...a) => { errs.push('warn: ' + a.map(String).join(' ').slice(0, 200)); w0.apply(console, a); };
  let tries = 0;
  async function send() {
    try {
      const p = JSON.parse(localStorage.getItem('mozaic') || '{}');
      const cv = document.querySelector('#scene2'), wall = document.querySelector('#wall2'), html = document.documentElement;
      const r = {
        prefs: { v2: p.v2, v2wall: p.v2wall, v2acc: p.v2acc, accent: p.accent, light: p.light, v2lite: p.v2lite, v2glass: p.v2glass, v2tint: p.v2tint },
        html: html.className, wall: wall ? wall.className + ' ' + wall.clientWidth + 'x' + wall.clientHeight : 'lipsă',
        canvas: cv ? cv.width + 'x' + cv.height + ' ' + getComputedStyle(cv).display : 'lipsă',
        scripts: [...document.scripts].map(s => (s.src || '').split('/').pop()).filter(Boolean).join(','),
        dark: matchMedia('(prefers-color-scheme: dark)').matches, screen: innerWidth + 'x' + innerHeight + '@' + devicePixelRatio,
        accentNow: getComputedStyle(html).getPropertyValue('--accent').trim(),
        sky: typeof window.mzSun === 'object', lock: !document.querySelector('#lock')?.classList.contains('hidden'),
        errs,
      };
      const res = await fetch('/api/diag', { method: 'POST', credentials: 'same-origin', headers: { 'x-mozaic': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(r) });
      if (res.status === 401 && tries++ < 20) setTimeout(send, 15000);
    } catch { /* fără rețea */ }
  }
  setTimeout(send, 10000);
  addEventListener('pagehide', () => { if (errs.length) send(); });
})();
