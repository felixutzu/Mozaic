// Atelier 3D — descrii în română un obiect, un LLM scrie codul Sculta-Pipe, Sculta (din Forja) îl construiește.
// Previzualizare PNG, corecturi în cuvinte, cod editabil, descărcare .glb / .stl / .step. Server: /app/mods/atelier3d.js.
(() => {
  P.atelier3d = P.atelier3d || '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>';
  const CSS = `
  .a3d { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .a3d-st { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--sub); min-height: 24px; }
  .a3d-dot { width: 10px; height: 10px; border-radius: 50%; background: #888; flex: none; }
  .a3d-dot.on { background: #3fb950; } .a3d-dot.wait { background: #e3a008; animation: a3dp 1s ease-in-out infinite alternate; } .a3d-dot.off { background: #888; }
  @keyframes a3dp { from { opacity: .35; } to { opacity: 1; } }
  .a3d-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .a3d-seg button, .a3d-btn { min-height: 44px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); border-radius: 3px; font: inherit; font-size: 14px; padding: 6px 10px; display: flex; align-items: center; justify-content: center; text-decoration: none; }
  .a3d-seg button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .a3d-big { min-height: 52px; background: var(--accent); border-color: var(--accent); color: #fff; font-size: 16px; font-weight: 600; }
  .a3d button:disabled { opacity: .5; }
  .a3d textarea { width: 100%; box-sizing: border-box; resize: vertical; }
  .a3d-plan { white-space: pre-wrap; font-size: 12px; margin: 6px 0; max-height: 260px; overflow: auto; }
  .a3d-code { font-family: ui-monospace, Consolas, monospace; font-size: 12px; min-height: 150px; white-space: pre; }
  .a3d-steps { display: flex; flex-direction: column; gap: 3px; font-size: 13px; background: var(--panel); border: 1px solid var(--line); border-radius: 3px; padding: 8px 10px; }
  .a3d-steps .bad { color: #e5534b; word-break: break-word; } .a3d-steps .ok { color: #3fb950; } .a3d-steps .w { color: var(--sub); }
  .a3d-prev { width: 100%; display: block; border-radius: 3px; background: var(--panel); border: 1px solid var(--line); aspect-ratio: 1 / 1; object-fit: contain; }
  .a3d-info { font-size: 12.5px; color: var(--sub); }
  .a3d-row { display: flex; gap: 6px; } .a3d-row > * { flex: 1; min-width: 0; }
  .a3d-dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .a3d-cnc, .a3d-cncf { width: 100%; border-color: #d35400 !important; color: #fff; background: linear-gradient(90deg, #d35400, #e67e22) !important; font-weight: 600; }
  .a3d details { background: var(--panel); border: 1px solid var(--line); border-radius: 3px; padding: 0 10px; }
  .a3d summary { min-height: 44px; display: flex; align-items: center; font-size: 14px; }
  .a3d details > *:not(summary) { margin-bottom: 10px; }
  .a3d-sec { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--sub); margin-top: 4px; }
  .a3d-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
  .a3d-cell { position: relative; aspect-ratio: 1 / 1; border: 1px solid var(--line); background: var(--panel); padding: 0; border-radius: 3px; overflow: hidden; color: var(--fg); }
  .a3d-cell.sel { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .a3d-cell img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .a3d-x { position: absolute; top: 0; right: 0; width: 30px; height: 30px; border: 0; background: rgba(0,0,0,.55); color: #fff; font-size: 16px; line-height: 30px; padding: 0; }
  .a3d-seg3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .a3d-seg3 button { min-height: 40px; border: 1px solid var(--line); background: var(--panel); color: var(--fg); border-radius: 3px; font: inherit; font-size: 13.5px; padding: 4px 6px; }
  .a3d-seg3 button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
  .a3d-ver { padding: 9px 11px; border-radius: 3px; font-weight: 600; font-size: 14px; border: 1px solid; }
  .a3d-ver.da { background: rgba(63,185,80,.14); border-color: #3fb950; } .a3d-ver.nu { background: rgba(229,83,75,.14); border-color: #e5534b; } .a3d-ver.poate { background: rgba(227,160,8,.14); border-color: #e3a008; }
  .a3d-tab { width: 100%; border-collapse: collapse; font-size: 13px; }
  .a3d-tab th, .a3d-tab td { border-top: 1px solid var(--line); padding: 5px 4px; text-align: left; vertical-align: top; }
  .a3d-tab th { color: var(--sub); font-weight: 500; width: 32%; }
  .a3d-ul { margin: 0; padding-left: 18px; font-size: 13px; } .a3d-ul li { margin: 2px 0; }
  .a3d-gcode { font-family: ui-monospace, Consolas, monospace; font-size: 11.5px; white-space: pre; overflow: auto; max-height: 340px; margin: 0; }
  .a3d-desenbox { background: radial-gradient(ellipse at 50% 35%, rgba(255,255,255,.07), rgba(0,0,0,.25)); border: 1px solid var(--line); border-radius: 3px; padding: 6px 4px 8px; color: var(--sub); }
  .a3d-desen { width: 100%; display: block; color: var(--sub); }
  .a3d-desenbox .a3d-info { text-align: center; font-size: 11.5px; }
  .a3d-lst { display: flex; flex-direction: column; gap: 4px; }
  .a3d-it { display: flex; align-items: center; gap: 8px; min-height: 44px; border: 1px solid var(--line); background: var(--panel); border-radius: 3px; padding: 0 0 0 10px; color: var(--fg); text-align: left; font: inherit; font-size: 13.5px; }
  .a3d-it.sel { border-color: var(--accent); }
  .a3d-it .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .a3d-it .m { font-size: 11.5px; color: var(--sub); flex: none; }
  .a3d-it .x { width: 40px; height: 42px; border: 0; background: none; color: var(--sub); font-size: 18px; flex: none; }
  `;
  if (!document.getElementById('a3d-css')) document.head.append(h('style', { id: 'a3d-css' }, CSS));

  const url = (id, fmt) => '/api/atelier3d/fisier?id=' + encodeURIComponent(id) + '&fmt=' + fmt;
  const secs = ms => (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s';
  const STARI = { pornit: ['on', 'Sculta e pornit'], porneste: ['wait', 'Sculta pornește…'], oprit: ['off', 'Sculta e oprit (pornește singur la nevoie)'], lipsa: ['off', 'Sculta nu e instalat în Forja'] };

  // cache pentru placa vie (cel mult o cerere pe minut)
  const LIVE = { t: 0, d: null, busy: false };
  const ia = async () => {
    if (LIVE.busy || Date.now() - LIVE.t < 60000) return false;
    LIVE.busy = true;
    try { LIVE.d = await api('/atelier3d/stare'); LIVE.t = Date.now(); return true; } catch { return false; } finally { LIVE.busy = false; }
  };

  // ---------------------------------------------------------------- rubrica „Program CNC”
  // descrii piesa, alegi mașina (sau automat) → serverul (/api/cncp/*) spune dacă se poate pe strung / freză 4 axe,
  // face programul Okuma, îl verifică în simulator și dă fișa de lucru + .MIN; „În Atelier CNC” îl încarcă în mașina virtuală.
  const urlC = (id, fmt, dl) => '/api/cncp/fisier?id=' + encodeURIComponent(id) + '&fmt=' + fmt + (dl ? '&dl=1' : '');
  const MASINI = [['auto', 'Automat'], ['freza', 'Freză 4 axe'], ['strung', 'Strung']];
  const numeM = m => m === 'strung' ? 'Strung 2 axe' : m === 'freza' ? 'Freză 4 axe' : '—';
  const fmtT = s => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? m + ' min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s'; };
  let desenP = null;
  const incarcaDesen = () => desenP || (desenP = window.CNCDesen ? Promise.resolve() : new Promise((ok, nu) => { const sc = h('script', { src: 'apps/cnc/desen.js' }); sc.onload = ok; sc.onerror = () => { desenP = null; nu(new Error('desen.js')); }; document.head.append(sc); }));
  let comP = null;
  const incarcaComutator = () => comP || (comP = window.ComutatorAI ? Promise.resolve() : new Promise((ok, nu) => { const sc = h('script', { src: 'apps/cnc/comutator.js?v=2' }); sc.onload = ok; sc.onerror = () => { comP = null; nu(new Error('comutator.js')); }; document.head.append(sc); }));

  // ---------- din poză: modelul foto face piesa văzută din lateral (strung) sau o hartă de adâncime (relief pe freză);
  // aici, în browser, scot conturul / harta, apoi serverul face programul CNC (și, la strung, modelul 3D exact prin revolve)
  const incarcaImg = async url => { const im = new Image(); im.src = url; await im.decode(); return im; };
  function pixeli(im, lat) {
    const k = lat / im.naturalWidth, W = lat, H = Math.max(8, Math.round(im.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0, W, H); return { W, H, d: c.getImageData(0, 0, W, H).data };
  }
  // conturul unei piese de rotație cu axa verticală, pe fundal deschis: pe fiecare rând, marginea stângă și dreaptă
  function conturDinPoza(im) {
    const { W, H, d } = pixeli(im, 320);
    let fr = 0, fg = 0, fb = 0, n = 0; const ad = i => { fr += d[i]; fg += d[i + 1]; fb += d[i + 2]; n++; };
    for (let x = 0; x < W; x++) { ad(x * 4); ad(((H - 1) * W + x) * 4); } for (let y = 0; y < H; y++) { ad(y * W * 4); ad((y * W + W - 1) * 4); }
    fr /= n; fg /= n; fb /= n;
    const e = (x, y) => { const i = (y * W + x) * 4; return Math.abs(d[i] - fr) + Math.abs(d[i + 1] - fg) + Math.abs(d[i + 2] - fb) > 70; };
    const R = [];
    for (let y = 0; y < H; y++) {
      let l = -1, r = -1;
      for (let x = 1; x < W - 1; x++) if (e(x, y) && e(x + 1, y)) { l = x; break; }
      for (let x = W - 2; x > 0; x--) if (e(x, y) && e(x - 1, y)) { r = x; break; }
      R.push(l >= 0 && r - l >= 2 ? [l, r] : null);
    }
    let y0 = R.findIndex(Boolean), y1 = R.length - 1 - [...R].reverse().findIndex(Boolean);
    if (y0 < 0 || y1 - y0 < 10) throw new Error('nu găsesc piesa în poză (fundalul trebuie să fie uniform)');
    const ax = (() => { const c = R.filter(Boolean).map(([l, r]) => (l + r) / 2).sort((a, b) => a - b); return c[c.length >> 1]; })();
    // lățimea pe fiecare rând (rândurile goale din mijloc iau vecinul), apoi mediană pe 5 rânduri ca să plece zgomotul
    const w = []; for (let y = y0; y <= y1; y++) { const q = R[y] || R[y - 1] || R[y + 1]; w.push(q ? q[1] - q[0] + 1 : 0); }
    const wm = w.map((_, i) => { const v = w.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return v[v.length >> 1]; });
    // capetele: rândurile de margine (umbră, linie de fundal) nu pot fi mai late decât piesa de imediat lângă ele
    for (let t = 0; t < 2; t++) { const ord = t ? [...wm.keys()].reverse() : [...wm.keys()];
      for (let q = 0; q < Math.min(8, wm.length - 6); q++) { const i = ord[q], vec = Math.max(...ord.slice(q + 1, q + 6).map(j => wm[j])); if (wm[i] > vec * 1.06) wm[i] = vec; else break; } }
    return { W, H, y0, y1, ax, R, latimi: wm };
  }
  function profilDinContur(c, lungime) {
    const Lpx = c.y1 - c.y0, Dmax = Math.max(...c.latimi);
    let k = lungime / Lpx; if (Dmax * k > 120) k = 120 / Dmax; if (Lpx * k > 150) k = 150 / Lpx;
    const pas = Math.max(1, Math.round(Lpx / 120)), P = [];
    for (let i = 0; i < c.latimi.length; i += pas) P.push([+(i * k).toFixed(2), +(c.latimi[i] * k).toFixed(2)]);
    const u = c.latimi.length - 1; if (P[P.length - 1][0] < u * k - 0.01) P.push([+(u * k).toFixed(2), +(c.latimi[u] * k).toFixed(2)]);
    return { puncte: P, L: Lpx * k, D: Dmax * k };
  }
  // harta de relief: luminozitatea (alb = sus), decupată la obiect, netezită
  function hartaDinPoza(im, H) {
    const { W, H: Hp, d } = pixeli(im, 150);
    let v = new Float32Array(W * Hp); for (let i = 0; i < v.length; i++) v[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    let x0 = W, x1 = -1, y0 = Hp, y1 = -1;
    for (let y = 0; y < Hp; y++) for (let x = 0; x < W; x++) if (v[y * W + x] > 0.1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 - x0 < 10 || y1 - y0 < 10) throw new Error('poza e aproape neagră: nu e niciun relief');
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W - 1, x1 + 2); y1 = Math.min(Hp - 1, y1 + 2);
    const nx = x1 - x0 + 1, ny = y1 - y0 + 1; let o = new Float32Array(nx * ny), lo = 1;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) o[y * nx + x] = v[(y + y0) * W + x + x0];
    for (let t = 0; t < 2; t++) { const q = new Float32Array(o.length); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s2 = 0, m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const xx = x + a, yy = y + b; if (xx >= 0 && yy >= 0 && xx < nx && yy < ny) { s2 += o[yy * nx + xx]; m++; } } q[y * nx + x] = s2 / m; } o = q; }
    for (let x = 0; x < nx; x++) lo = Math.min(lo, o[x], o[(ny - 1) * nx + x]);
    const hi = Math.max(...o), arr = Array.from(o, z => +Math.max(0, Math.min(1, (z - lo) / Math.max(0.05, hi - lo))).toFixed(3));
    const L = 100; return { nx, ny, v: arr, L, W: +(L * ny / nx).toFixed(1), H };
  }
  function codRevolve(P, material) {
    const Ltot = P[P.length - 1][0], col = { alama: '(0.85, 0.68, 0.3)', aluminiu: '(0.82, 0.84, 0.86)', otel: '(0.6, 0.63, 0.66)', inox: '(0.72, 0.74, 0.76)', plastic: '(0.92, 0.92, 0.89)' }[material] || '(0.7, 0.7, 0.7)';
    const pts = [[0, 0], ...P.slice().reverse().map(([z, D]) => [D / 2, Ltot - z]), [0, Ltot]].map(([r, z]) => '(' + (+r.toFixed(2)) + ', ' + (+z.toFixed(2)) + ')');
    return 'units("mm")\n# piesă de rotație din conturul pozei (z în sus, baza pe Z=0)\npiesa = revolve([' + pts.join(', ') + '], segs=64) | mat("' + material + '", color=' + col + ', roughness=0.3)\n';
  }

  function construiesteCnc(st) {
    const C = st.cnc = { job: null, doc: null, lista: [] };
    C.masina = (() => { try { return localStorage.getItem('a3dCncMasina') || 'auto'; } catch { return 'auto'; } })();
    const bts = MASINI.map(([k, t]) => h('button', { onclick: () => { C.masina = k; try { localStorage.setItem('a3dCncMasina', k); } catch { /* plin */ } bts.forEach((b, i) => b.classList.toggle('on', MASINI[i][0] === k)); } }, t));
    bts.forEach((b, i) => b.classList.toggle('on', MASINI[i][0] === C.masina));
    const ta = h('textarea', { class: 'field', rows: 3, maxlength: 2000, placeholder: 'Descrie piesa, de ex. „o placă de aluminiu pe care scrie Bună ziua” sau „bolț Ø30 lung de 60 cu filet M16”' });
    const go = h('button', { class: 'a3d-btn a3d-big', onclick: () => creeaza() }, 'Fă programul');
    const bStop = h('button', { class: 'a3d-btn', style: { display: 'none' }, onclick: async () => { if (C.job) try { await api('/cncp/opreste', { json: { id: C.job } }); } catch (e) { toast(e.message); } } }, 'Oprește');
    const steps = h('div', { class: 'a3d-steps', style: { display: 'none' } });
    const rez = h('div', { class: 'a3d', style: { display: 'none', padding: 0 } });
    const lst = h('div', { class: 'a3d-lst' }), lstSec = h('div', { class: 'a3d-sec', style: { display: 'none' } }, 'programele tale');
    const el = h('div', { class: 'a3d', style: { padding: 0 } },
      h('div', { class: 'a3d-info' }, 'Spune ce piesă vrei. Primești răspunsul dacă se poate face pe strung sau pe freza cu 4 axe, programul Okuma verificat în simulator și fișa de lucru.'),
      h('div', { class: 'a3d-seg3' }, ...bts), ta, go, bStop, steps, rez, lstSec, lst);
    const ocupat = on => { go.disabled = on; bStop.style.display = on ? '' : 'none'; };

    const deseneazaPasi = j => {
      const rows = j.pasi.map(p => h('div', { class: p.cls === 'ok' ? 'ok' : p.cls === 'bad' ? 'bad' : 'w' }, p.t));
      if (j.mesaj) rows.push(h('div', { class: 'w' }, j.mesaj));
      if (!j.gata) rows.push(h('div', { class: 'w' }, 'lucrez… ' + (j.s || 0) + ' s'));
      if (j.gata && j.eroare) rows.push(h('div', { class: 'bad' }, j.eroare));
      steps.style.display = rows.length ? '' : 'none'; steps.replaceChildren(...rows);
    };
    const urmareste = id => {
      clearInterval(C.timer); C.job = id; ocupat(true);
      const tick = async () => {
        let j; try { j = await api('/cncp/job?id=' + id); } catch (e) { if (/necunoscut/.test(e.message)) { clearInterval(C.timer); C.timer = null; C.job = null; ocupat(false); toast(e.message); } return; }
        deseneazaPasi(j);
        if (!j.gata) return;
        clearInterval(C.timer); C.timer = null; C.job = null; ocupat(false);
        if (j.doc) { vibrate?.(20); afiseaza(j.doc); C.incarcaLista(); rez.scrollIntoView?.({ block: 'nearest' }); } else toast(j.eroare || 'Nu a mers.');
      };
      C.timer = setInterval(tick, 1500); tick();
    };
    const creeaza = async () => {
      const c = ta.value.trim(); if (c.length < 3) { ta.focus(); return toast('Descrie piesa dorită.'); }
      steps.style.display = 'none'; ocupat(true);
      try { const r = await api('/cncp/creeaza', { json: { cerere: c, masina: C.masina, model: st.model } }); urmareste(r.job); } catch (e) { ocupat(false); toast(e.message); }
    };

    function afiseaza(d) {
      C.doc = d; rez.style.display = '';
      const rand = (k, v) => h('tr', {}, h('th', {}, k), h('td', {}, v));
      const da = d.cod && d.verificare && d.verificare.ok;
      const sf = d.semif ? (d.masina === 'strung' ? 'Bară Ø' + d.semif.D + ' × ' + d.semif.L + ' mm (iese ' + d.semif.iesire + ')' : d.semif.forma === 'cilindru' ? 'Cilindru Ø' + d.semif.D + ' × ' + d.semif.L + ' mm, pe axa A' : d.semif.L + ' × ' + d.semif.W + ' × ' + d.semif.H + ' mm, ' + (d.semif.prindere === 'axaA' ? 'pe axa A' : 'în menghină')) : '—';
      const ul = a => h('ul', { class: 'a3d-ul' }, ...a.map(x => h('li', {}, x)));
      const parti = [
        h('div', { class: 'a3d-ver ' + (!d.cod ? 'nu' : da ? 'da' : 'poate') }, d.concluzie || ''),
        h('table', { class: 'a3d-tab' },
          rand('Strung', (d.strung.posibil ? '✔ DA' : '✖ NU') + (d.strung.motiv ? ' — ' + d.strung.motiv : '')),
          rand('Freză 4 axe', (d.freza.posibil ? '✔ DA' : '✖ NU') + (d.freza.motiv ? ' — ' + d.freza.motiv : '')),
          ...(d.cod ? [rand('Mașina', numeM(d.masina)), rand('Material', d.material), rand('Semifabricat', sf), rand('Piesa', d.dimensiuni || '—'),
            rand('Timp estimat', d.verificare ? fmtT(d.verificare.timp) : '—'), rand('Scule', (d.scule || []).map(x => 'T' + x.n + ' ' + x.nume).join(', ') || '—')] : [])),
      ];
      if (d.imagine) {
        const cv = h('canvas', { class: 'a3d-desen', 'aria-label': 'desenul piesei finite' });
        parti.splice(1, 0, h('div', { class: 'a3d-desenbox' }, cv, h('div', { class: 'a3d-info' }, d.masina === 'strung' ? 'Piesa din simulare · sus în secțiune, jos exteriorul' : 'Piesa din simulare · vedere de sus')));
        incarcaDesen().then(() => requestAnimationFrame(() => window.CNCDesen.deseneaza(cv, d.imagine, { latime: cv.clientWidth || rez.clientWidth, linie: getComputedStyle(cv).color }))).catch(() => cv.remove());
      }
      if (d.cod) {
        parti.push(h('div', { class: 'a3d-dl' },
          h('a', { class: 'a3d-btn', href: urlC(d.id, 'html'), target: '_blank', rel: 'noopener' }, 'Fișa de lucru'),
          h('a', { class: 'a3d-btn', href: urlC(d.id, 'min'), download: '' }, '.MIN'),
          h('a', { class: 'a3d-btn', href: urlC(d.id, 'html', 1), download: '' }, 'Fișa .html')));
        parti.push(h('div', { class: 'a3d-row' },
          h('button', { class: 'a3d-btn', onclick: () => inAtelier(d) }, 'Simulează în Atelier CNC'),
          h('button', { class: 'a3d-btn', onclick: () => { navigator.clipboard?.writeText(d.cod).then(() => toast('Codul e copiat'), () => toast('Nu am putut copia')); } }, 'Copiază codul')));
      }
      if (d.verificare && !d.verificare.ok && d.verificare.probleme.length) parti.push(h('details', { open: '' }, h('summary', {}, 'Probleme găsite de simulator'), ul(d.verificare.probleme)));
      if (d.operatii && d.operatii.length) parti.push(h('details', {}, h('summary', {}, 'Operații (' + d.operatii.length + ')'), ul(d.operatii)));
      const obs = [...(d.observatii || []), ...(d.probleme || []), ...((d.verificare && d.verificare.avertismente) || [])];
      if (obs.length) parti.push(h('details', {}, h('summary', {}, 'Observații (' + obs.length + ')'), ul(obs)));
      if (d.cod) parti.push(h('details', {}, h('summary', {}, 'Programul (' + d.cod.split('\n').length + ' rânduri)'), h('pre', { class: 'a3d-gcode' }, d.cod)));
      rez.replaceChildren(...parti);
      for (const c of lst.children) c.classList.toggle('sel', c.dataset.id === d.id);
    }
    function inAtelier(d) {
      try { localStorage.setItem('cnc-de-la-atelier', JSON.stringify({ tip: d.masina, nume: d.titlu, cod: d.cod, semif: d.semif, material: d.material, scule: d.sculeMasina || null })); } catch { return toast('Nu am putut trimite programul.'); }
      if (typeof openApp === 'function') openApp('cnc');
    }
    const deschide = async id => { try { afiseaza(await api('/cncp/proiect?id=' + encodeURIComponent(id))); rez.scrollIntoView?.({ block: 'start' }); } catch (e) { toast(e.message); } };
    const sterge = async o => {
      if (!await confirmBox('Ștergi programul?', o.titlu || o.cerere, 'șterge')) return;
      try { await api('/cncp/sterge', { json: { id: o.id } }); if (C.doc && C.doc.id === o.id) { C.doc = null; rez.style.display = 'none'; } C.incarcaLista(); } catch (e) { toast(e.message); }
    };
    C.incarcaLista = async () => {
      try { C.lista = (await api('/cncp/lista')).proiecte || []; } catch { return; }
      lstSec.style.display = C.lista.length ? '' : 'none';
      lst.replaceChildren(...C.lista.map(o => h('div', { class: 'a3d-it' + (C.doc && C.doc.id === o.id ? ' sel' : ''), 'data-id': o.id, role: 'button', title: o.cerere, onclick: () => deschide(o.id) },
        h('span', { class: 't' }, (o.nu ? '✖ ' : o.ok ? '✔ ' : '⚠ ') + (o.titlu || o.cerere)),
        h('span', { class: 'm' }, numeM(o.masina)),
        h('button', { class: 'x', 'aria-label': 'șterge', onclick: e => { e.stopPropagation(); sterge(o); } }, '×'))));
    };
    C.afiseaza = afiseaza;
    C.show = () => { if (st.mod === 'cnc') C.incarcaLista(); if (C.job && !C.timer) urmareste(C.job); };
    C.hide = () => { clearInterval(C.timer); C.timer = null; };
    return el;
  }

  register({
    id: 'atelier3d', name: 'Atelier 3D', icon: 'atelier3d', color: '#1ba1e2',
    build(el, st) {
      st.obj = null; st.job = null; st.hist = [];
      const hd = appHead('ATELIER', 'obiecte 3D');
      const dot = h('span', { class: 'a3d-dot off' }), stTxt = h('span', {}, 'se verifică Sculta…');
      st.setStare = s => { const [c, t] = STARI[s] || STARI.oprit; dot.className = 'a3d-dot ' + c; stTxt.textContent = t; };
      // modelele AI se aleg din comutatorul plutitor (bulina de pe margine); serverul îl respectă la fiecare cerere
      st.model = 'auto';
      const ta = h('textarea', { class: 'field', rows: 3, placeholder: 'Descrie obiectul, de ex. „o cană cu toartă”', maxlength: 2000 });
      const go = h('button', { class: 'a3d-btn a3d-big', onclick: () => creeaza() }, 'Creează');
      // ---- din poză (modelul foto din comutator)
      const bFoto = h('button', { class: 'a3d-btn', onclick: () => {
        const c = ta.value.trim(); if (c.length < 3) { ta.focus(); return toast('Descrie întâi piesa, apoi alege „Din poză”.'); }
        sheet('Din poză → CNC', [
          { label: 'Piesă de strung — poză din lateral, conturul rotit', run: () => pornesteFoto(c, 'strung') },
          { label: 'Relief pe freză — hartă de adâncime văzută de sus', run: () => pornesteFoto(c, 'freza') },
        ]);
      } }, '📷 Din poză → CNC');
      const fImg = h('canvas', { class: 'a3d-prev', 'aria-label': 'poza piesei și conturul găsit' });
      const fInfo = h('div', { class: 'a3d-info' });
      const fLung = h('input', { class: 'field', type: 'number', min: 5, max: 150, step: 1, value: 60, 'aria-label': 'lungimea piesei în mm', style: { width: '100%' } });
      const fMat = h('select', { class: 'field', 'aria-label': 'materialul' }, ...[['alama', 'Alamă'], ['aluminiu', 'Aluminiu'], ['otel', 'Oțel C45'], ['inox', 'Inox 304'], ['plastic', 'POM (plastic)']].map(([v, t]) => h('option', { value: v }, t)));
      const fCnc = h('button', { class: 'a3d-btn a3d-cncf', onclick: () => fotoCnc() }, '⚙ Program CNC din poză');
      const f3d = h('button', { class: 'a3d-btn', onclick: () => foto3d() }, '🧊 Model 3D din contur');
      const fLungRand = h('div', { class: 'a3d-row' }, h('label', { class: 'a3d-info', style: { alignSelf: 'center' } }, 'Lungime (mm)'), fLung, fMat);
      const fotoBox = h('div', { class: 'a3d', style: { display: 'none', padding: 0 } }, fImg, fInfo, fLungRand, h('div', { class: 'a3d-row' }, fCnc, f3d));
      st.foto = null;
      const ocupatFoto = on => { for (const b of [bFoto, fCnc, f3d, go]) b.disabled = on; };
      async function pornesteFoto(cerere, scop) {
        ocupatFoto(true); fotoBox.style.display = ''; fImg.style.display = 'none'; fLungRand.style.display = 'none'; fCnc.parentNode.style.display = 'none';
        fInfo.textContent = 'Pregătesc poza…';
        let id; try { id = (await api('/atelier3d/foto', { json: { cerere, scop } })).job; } catch (e) { ocupatFoto(false); fInfo.textContent = e.message; return; }
        clearInterval(st.timerFoto);
        st.timerFoto = setInterval(async () => {
          let j; try { j = await api('/atelier3d/job?id=' + id); } catch (e) { clearInterval(st.timerFoto); st.timerFoto = null; ocupatFoto(false); fInfo.textContent = e.message; return; }
          if (!j.gata) { fInfo.textContent = j.mesaj || 'Lucrez…'; return; }
          clearInterval(st.timerFoto); st.timerFoto = null; ocupatFoto(false);
          if (j.eroare || !j.foto) { fInfo.textContent = '✖ ' + (j.eroare || 'fără poză'); return; }
          await arataFoto(j.foto);
        }, 1500);
      }
      async function arataFoto(f) {
        st.foto = f; if (f.lungime) fLung.value = Math.round(f.lungime);
        fMat.value = f.scop === 'strung' ? 'alama' : 'aluminiu';
        try { f.im = await incarcaImg('/api/atelier3d/foto?id=' + f.id); } catch { fInfo.textContent = 'Nu am putut încărca poza.'; return; }
        f3d.style.display = f.scop === 'strung' ? '' : 'none'; fLung.parentNode.firstChild.textContent = f.scop === 'strung' ? 'Lungime (mm)' : 'Relief înalt (mm)';
        if (f.scop === 'freza') { fLung.value = 6; fLung.max = 25; } else fLung.max = 150;
        fImg.style.display = ''; fLungRand.style.display = ''; fCnc.parentNode.style.display = '';
        deseneazaFoto();
      }
      function deseneazaFoto() {
        const f = st.foto; if (!f || !f.im) return;
        const im = f.im, W = 600, H = Math.round(im.naturalHeight * W / im.naturalWidth); fImg.width = W; fImg.height = H;
        const c = fImg.getContext('2d'); c.drawImage(im, 0, 0, W, H);
        try {
          if (f.scop === 'strung') {
            const ct = f.contur || (f.contur = conturDinPoza(im)), k = W / ct.W, pr = profilDinContur(ct, +fLung.value || 60);
            c.strokeStyle = '#e5534b'; c.lineWidth = 2.5; c.beginPath();
            ct.latimi.forEach((w, i) => { const y = (ct.y0 + i) * k, x = (ct.ax - w / 2) * k; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.beginPath();
            ct.latimi.forEach((w, i) => { const y = (ct.y0 + i) * k, x = (ct.ax + w / 2) * k; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
            c.setLineDash([8, 6]); c.strokeStyle = '#1ba1e2'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ct.ax * k, ct.y0 * k - 10); c.lineTo(ct.ax * k, ct.y1 * k + 10); c.stroke(); c.setLineDash([]);
            f.profil = pr;
            fInfo.textContent = 'Poză: ' + f.model + ' · contur roșu găsit automat · Ø max ' + pr.D.toFixed(1) + ' mm × ' + pr.L.toFixed(1) + ' mm' + (pr.L < (+fLung.value || 60) - 0.5 ? ' (micșorată: Ø ≤ 120)' : '') + ' · ' + pr.puncte.length + ' puncte';
          } else {
            f.harta = hartaDinPoza(im, Math.max(1, Math.min(25, +fLung.value || 6)));
            fInfo.textContent = 'Poză: ' + f.model + ' · relief ' + f.harta.L + ' × ' + f.harta.W + ' mm, înalt de ' + f.harta.H + ' mm (alb = sus) · ' + f.harta.nx + '×' + f.harta.ny + ' puncte';
          }
        } catch (e) { fInfo.textContent = '✖ ' + e.message + ' — încearcă din nou „Din poză”.'; f.profil = f.harta = null; }
      }
      fLung.addEventListener('change', () => deseneazaFoto());
      async function fotoCnc() {
        const f = st.foto; if (!f || !(f.profil || f.harta)) return toast('Nu am contur din poză.');
        fCnc.disabled = true; const t0 = fCnc.textContent; fCnc.textContent = 'CAM: calculez și simulez…';
        try {
          const r = await api('/atelier3d/cnc-foto', { json: { foto: f.id, titlu: f.cerere, material: fMat.value, ...(f.scop === 'strung' ? { profil: f.profil.puncte } : { harta: f.harta }) } });
          if (r.error) throw new Error(r.error);
          alegeMod('cnc'); st.cnc.afiseaza(r.doc); st.cnc.incarcaLista(); navigator.vibrate?.(20);
        } catch (e) { toast('Nu a mers: ' + e.message, 4000); }
        fCnc.disabled = false; fCnc.textContent = t0;
      }
      function foto3d() {
        const f = st.foto; if (!f || !f.profil) return toast('Nu am contur din poză.');
        porneste('/atelier3d/ruleaza', { cod: codRevolve(f.profil.puncte, fMat.value), cerere: f.cerere + ' (din poză)' });
      }
      const bStop = h('button', { class: 'a3d-btn', style: { display: 'none' }, onclick: async () => { if (!st.job) return; try { await api('/atelier3d/opreste', { json: { id: st.job } }); } catch (e) { toast(e.message); } } }, 'Oprește');
      const steps = h('div', { class: 'a3d-steps', style: { display: 'none' } });
      const prev = h('img', { class: 'a3d-prev', alt: 'previzualizare' });
      const info = h('div', { class: 'a3d-info' });
      const cor = h('input', { class: 'field', placeholder: 'Corectează, de ex. „mai înaltă”', enterkeyhint: 'send', onkeydown: e => { if (e.key === 'Enter') corecteaza(); } });
      const bCor = h('button', { class: 'a3d-btn', onclick: () => corecteaza() }, 'Corectează');
      const code = h('textarea', { class: 'field a3d-code', spellcheck: 'false', autocapitalize: 'none', autocomplete: 'off' });
      const bRun = h('button', { class: 'a3d-btn', onclick: () => ruleaza() }, 'Rulează codul');
      const planTxt = h('pre', { class: 'a3d-plan' });
      const planDet = h('details', { style: { display: 'none' } }, h('summary', {}, 'Planul de proiectare'), planTxt);
      const det = h('details', {}, h('summary', {}, 'Cod Sculta'), code, bRun);
      const dl = h('div', { class: 'a3d-dl' });
      // modelul → program CNC (CAM 3D pe server: strung dacă e piesă de rotație, altfel relief pe freză)
      const bCnc = h('button', { class: 'a3d-btn a3d-cnc', onclick: () => {
        if (!st.obj) return;
        const fa = async (masina, material) => {
          bCnc.disabled = true; const t0 = bCnc.textContent; bCnc.textContent = 'CAM 3D: calculez traseele și simulez…';
          try {
            const r = await api('/atelier3d/cnc', { json: { id: st.obj.id, masina, material } });
            if (r.error) throw new Error(r.error);
            alegeMod('cnc'); st.cnc.afiseaza(r.doc); st.cnc.incarcaLista(); vibrate?.(20);
          } catch (e) { toast('Nu a mers: ' + e.message, 4000); }
          bCnc.disabled = false; bCnc.textContent = t0;
        };
        sheet('Fabrică pe CNC', [
          { label: 'Automat — strung dacă e piesă de rotație, altfel freză', run: () => fa('auto', 'aluminiu') },
          { label: 'Pe strung, din alamă (profilul rotit)', run: () => fa('strung', 'alama') },
          { label: 'Pe freză, relief 3D din aluminiu', run: () => fa('freza', 'aluminiu') },
          { label: 'Pe freză, relief 3D din plastic (POM)', run: () => fa('freza', 'plastic') },
        ]);
      } }, '⚙ Fabrică pe CNC');
      const rez = h('div', { class: 'a3d', style: { display: 'none', padding: 0 } }, prev, info, h('div', { class: 'a3d-row' }, cor, bCor), dl, bCnc, planDet, det);
      const grid = h('div', { class: 'a3d-grid' }), histSec = h('div', { class: 'a3d-sec' }, 'obiectele tale');
      const p3d = h('div', { class: 'a3d', style: { padding: 0 } }, h('div', { class: 'a3d-st' }, dot, stTxt), ta, h('div', { class: 'a3d-row' }, go, bFoto), bStop, fotoBox, steps, rez, histSec, grid);
      const pcnc = construiesteCnc(st);
      // rubricile: obiecte 3D sau programe CNC (ținută minte pe telefon)
      const bM3 = h('button', { onclick: () => alegeMod('3d') }, 'Obiect 3D'), bMc = h('button', { onclick: () => alegeMod('cnc') }, 'Program CNC');
      const alegeMod = m => {
        st.mod = m; try { localStorage.setItem('a3dRubrica', m); } catch { /* plin */ }
        bM3.classList.toggle('on', m === '3d'); bMc.classList.toggle('on', m === 'cnc');
        p3d.style.display = m === '3d' ? '' : 'none'; pcnc.style.display = m === 'cnc' ? '' : 'none';
        if (hd.title) hd.title.textContent = m === 'cnc' ? 'programe CNC' : 'obiecte 3D';
        if (m === 'cnc') st.cnc.incarcaLista();
      };
      st.mod = (() => { try { return localStorage.getItem('a3dRubrica') || '3d'; } catch { return '3d'; } })();
      const body = h('div', { class: 'app-body a3d' }, h('div', { class: 'a3d-seg' }, bM3, bMc), p3d, pcnc);
      el.append(hd.el, body);
      alegeMod(st.mod);
      Object.assign(st, { ta, go, steps, rez, prev, info, cor, bCor, code, bRun, det, planDet, planTxt, dl, grid, histSec, bCor });

      const ocupat = on => { for (const b of [go, bCor, bRun]) b.disabled = on; bStop.style.display = on ? '' : 'none'; };
      st.ocupat = ocupat;

      const afiseaza = (o, cod) => {
        st.obj = { ...o, cod: cod != null ? cod : o.cod };
        rez.style.display = ''; prev.src = url(o.id, 'png');
        info.textContent = [o.model, o.incercari + (o.incercari === 1 ? ' încercare' : ' încercări'), o.verificari ? o.verificari + (o.verificari === 1 ? ' corectură vizuală' : ' corecturi vizuale') : '', o.componente > 1 ? o.componente + ' bucăți separate' : '', secs(o.ms)].filter(Boolean).join(' · ');
        planTxt.textContent = o.plan || ''; planDet.style.display = o.plan ? '' : 'none';
        code.value = st.obj.cod || '';
        dl.replaceChildren(...['glb', 'stl', 'step'].map(f => h('a', { class: 'a3d-btn', href: url(o.id, f), download: '' }, '.' + f)));
        for (const c of grid.children) c.classList.toggle('sel', c.dataset.id === o.id);
      };
      st.afiseaza = afiseaza;

      const deseneazaPasi = j => {
        const rows = [];
        if (j.coada) rows.push(h('div', { class: 'w' }, 'În coadă…'));
        j.pasi.forEach((p, i) => {
          const ultim = i === j.pasi.length - 1, nume = p.model ? ' (' + p.model + ')' : '';
          if (p.tip === 'plan') { rows.push(h('div', { class: p.ok ? 'ok' : p.eroare ? 'bad' : 'w' }, p.ok ? 'Plan' + nume + ': gata (' + secs(p.ms) + ')' : p.eroare ? 'Plan: ' + p.eroare : 'Plan: se proiectează…')); return; }
          if (p.tip === 'verificare') { rows.push(h('div', { class: p.omis ? 'w' : p.ok ? 'ok' : 'w' }, 'Verificare vizuală ' + p.n + nume + ': ' + (p.ok ? (p.nota || 'gata') + ' (' + secs(p.ms) + ')' : 'se privește imaginea…'))); return; }
          if (p.ok) rows.push(h('div', { class: 'ok' }, 'Încercarea ' + p.n + nume + ': gata' + (p.nota ? ' — ' + p.nota : '') + ' (' + secs(p.ms) + ')'));
          else if (p.eroare) rows.push(h('div', { class: 'bad' }, 'Încercarea ' + p.n + nume + ': eroare ' + p.eroare));
          else rows.push(h('div', { class: 'w' }, 'Încercarea ' + p.n + ': se lucrează…'));
        });
        if (j.mesaj) rows.push(h('div', { class: 'w' }, j.mesaj));
        if (j.gata && j.eroare && !j.pasi.some(p => p.eroare === j.eroare)) rows.push(h('div', { class: 'bad' }, j.eroare));
        steps.style.display = rows.length ? '' : 'none'; steps.replaceChildren(...rows);
      };
      const urmareste = id => {
        clearInterval(st.timerJob); st.job = id; ocupat(true);
        const tick = async () => {
          let j; try { j = await api('/atelier3d/job?id=' + id); } catch (e) { if (/necunoscut/.test(e.message)) { clearInterval(st.timerJob); ocupat(false); toast(e.message); } return; }
          deseneazaPasi(j); st.verificaStare();
          if (!j.gata) return;
          clearInterval(st.timerJob); st.timerJob = null; st.job = null; ocupat(false);
          if (j.obiect) { vibrate?.(20); afiseaza(j.obiect); st.incarcaIstoric(); rez.scrollIntoView?.({ block: 'nearest' }); }
          else { toast(j.eroare || 'Nu a mers.'); if (j.cod) { code.value = j.cod; st.obj = st.obj || null; rez.style.display = ''; det.open = true; } }
        };
        st.timerJob = setInterval(tick, 1000); tick();
      };
      st.urmareste = urmareste;
      const porneste = async (cale, corp) => {
        steps.style.display = 'none'; ocupat(true);
        try { const r = await api(cale, { json: corp }); urmareste(r.job); } catch (e) { ocupat(false); toast(e.message); }
      };
      const creeaza = () => { const c = ta.value.trim(); if (c.length < 3) { ta.focus(); return toast('Descrie obiectul dorit.'); } porneste('/atelier3d/creeaza', { cerere: c, model: st.model }); };
      const corecteaza = () => {
        const c = cor.value.trim(); if (!st.obj) return toast('Creează întâi un obiect.'); if (!c) { cor.focus(); return; }
        porneste('/atelier3d/creeaza', { cerere: c, model: st.model, cod: code.value || st.obj.cod, parinte: st.obj.id }); cor.value = '';
      };
      const ruleaza = () => { const c = code.value.trim(); if (!c) return toast('Nu e niciun cod.'); porneste('/atelier3d/ruleaza', { cod: c, cerere: st.obj ? st.obj.cerere : '' }); };

      st.verificaStare = async () => { try { const r = await api('/atelier3d/stare'); st.setStare(r.sculta); } catch { st.setStare('oprit'); } };
      const deschide = async id => {
        try { const o = await api('/atelier3d/obiect?id=' + encodeURIComponent(id)); afiseaza(o); rez.scrollIntoView?.({ block: 'start' }); } catch (e) { toast(e.message); }
      };
      const sterge = async o => {
        if (!await confirmBox('Ștergi obiectul?', o.cerere || o.id, 'șterge')) return;
        try { await api('/atelier3d/sterge', { json: { id: o.id } }); if (st.obj && st.obj.id === o.id) { st.obj = null; rez.style.display = 'none'; } LIVE.t = 0; st.incarcaIstoric(); } catch (e) { toast(e.message); }
      };
      st.incarcaIstoric = async () => {
        try { st.hist = (await api('/atelier3d/istoric')).obiecte || []; } catch { return; }
        histSec.style.display = st.hist.length ? '' : 'none';
        grid.replaceChildren(...st.hist.map(o => {
          let lung = false, t = 0;
          const x = h('button', { class: 'a3d-x', 'aria-label': 'șterge', onclick: e => { e.stopPropagation(); sterge(o); } }, '×');
          const c = h('button', { class: 'a3d-cell' + (st.obj && st.obj.id === o.id ? ' sel' : ''), 'data-id': o.id, title: o.cerere, 'aria-label': o.cerere || 'obiect',
            onclick: () => { if (lung) { lung = false; return; } deschide(o.id); } },
            h('img', { src: url(o.id, 'png'), loading: 'lazy', alt: '' }), x);
          c.addEventListener('touchstart', () => { lung = false; clearTimeout(t); t = setTimeout(() => { lung = true; vibrate?.(30); sterge(o); }, 650); }, { passive: true });
          for (const ev of ['touchend', 'touchmove', 'touchcancel']) c.addEventListener(ev, () => clearTimeout(t), { passive: true });
          c.addEventListener('contextmenu', e => e.preventDefault());
          return c;
        }));
      };
    },
    show(el, st) {
      st.verificaStare(); st.incarcaIstoric(); st.cnc.show(); incarcaComutator().then(() => window.ComutatorAI.arata('atelier3d')).catch(() => {});
      clearInterval(st.timerStare); st.timerStare = setInterval(() => st.verificaStare(), 6000);
      if (st.job && !st.timerJob) st.urmareste(st.job);
    },
    hide(el, st) { window.ComutatorAI?.ascunde('atelier3d'); clearInterval(st.timerFoto); st.timerFoto = null; clearInterval(st.timerStare); clearInterval(st.timerJob); st.timerStare = st.timerJob = null; st.cnc.hide(); },
    live(L) {
      const deseneaza = () => {
        const d = LIVE.d; if (!d) { L.front.replaceChildren(h('div', { class: 'mid' }, 'atelier 3D'), h('div', { class: 'small' }, 'obiecte din cuvinte')); L.hasBack = false; return; }
        L.tile.querySelector('.badge') && (L.tile.querySelector('.badge').textContent = '');
        L.front.replaceChildren(h('div', { class: 'small' }, 'atelier 3D'), h('div', { class: 'big', style: { marginTop: '6px' } }, d.nr || 0), h('div', { class: 'small' }, d.nr === 1 ? 'obiect' : 'obiecte'));
        if (d.ultim && L.size !== 's') {
          L.back.replaceChildren(h('div', { style: { position: 'absolute', inset: '0', background: `var(--panel) url("${url(d.ultim, 'png')}") center/cover` } }),
            h('div', { class: 'small', style: { position: 'absolute', left: '10px', bottom: '28px', textShadow: '0 1px 4px #000' } }, (d.nr || 0) + (d.nr === 1 ? ' obiect' : ' obiecte')));
          L.hasBack = true;
        } else L.hasBack = false;
      };
      deseneaza();
      ia().then(ok => { if (ok) deseneaza(); });
    },
  });
})();
