'use strict';
// Simulatorul CNC pe server, într-un fir separat (worker_threads): verifică programe fără să blocheze Mozaic.
// Același nucleu ca în aplicație (public/apps/cnc/nucleu.js). Folosit de mods/cnc.js și mods/cncproiect.js.
//   const sim = require('./agent/cnc-sim')(); await sim.testeaza({ cod, tip, scule, semif, material, autoScule, imagine, geom, baza })
const path = require('path');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const NUCLEU = path.join(__dirname, '..', '..', 'public', 'apps', 'cnc', 'nucleu.js');

if (!isMainThread && parentPort) {
  // ------------------------------------------------------------------ în fir
  const CNC = require(NUCLEU);
  const scurt = (s, n) => String(s == null ? '' : s).slice(0, n);
  const materialNou = (tip, semif, imagine) => tip === 'strung' ? new CNC.MaterialStrung({ ...semif, fata: 1 })
    : new CNC.MaterialFreza({ ...semif, maxCelule: imagine ? 3000000 : 600000, resMin: imagine ? 0.2 : 0.3 });
  function imagineDin(mat, tip) {
    if (tip === 'strung') {
      const i1 = mat.desprins ? mat.desprins.i - 1 : Math.min(mat.n - 1, mat.idx(-mat.iesire));
      const pas = Math.max(1, Math.ceil((i1 + 1) / 500)), ext = [], int = [];
      for (let i = 0; i <= i1; i += pas) { ext.push(Math.round(mat.ext[i] * 100) / 100); int.push(Math.round(mat.int[i] * 100) / 100); }
      return { tip, z0: mat.z(0), dz: mat.dz * pas, ext, int, D: mat.D, desprins: !!mat.desprins };
    }
    const { nx, ny, nz, res } = mat, f = Math.max(1, Math.ceil(Math.max(nx / 700, ny / 700)));
    const w = Math.ceil(nx / f), hh = Math.ceil(ny / f), b = Buffer.alloc(w * hh, 255);
    for (let J = 0; J < hh; J++) for (let I = 0; I < w; I++) {
      let top = -1;
      for (let j = J * f; j < Math.min(ny, J * f + f); j++) for (let i = I * f; i < Math.min(nx, I * f + f); i++) {
        let k = nz - 1; while (k >= 0 && !mat.plin(i, j, k)) k--;
        if (k >= 0 && (top < 0 || k < top)) top = k;
      }
      if (top >= 0) b[(hh - 1 - J) * w + I] = Math.min(254, Math.round((nz - 1 - top) / Math.max(1, nz - 1) * 254));
    }
    return { tip, w, h: hh, mmPx: res * f, H: mat.H, L: mat.L, W: mat.W, date: b.toString('base64') };
  }
  const geomDin = (mat, tip) => tip === 'strung' ? { tip, ext: Array.from(mat.ext), int: Array.from(mat.int), dz: mat.dz, zMax: mat.zMax, desprins: mat.desprins ? mat.desprins.z : null }
    : { tip, nx: mat.nx, ny: mat.ny, nz: mat.nz, res: mat.res, v: mat.v };
  // compară piesa obținută cu cea de referință (aceeași mașină, același semifabricat)
  function compara(a, b) {
    if (!a || !b || a.tip !== b.tip) return null;
    if (a.tip === 'strung') {
      // distanța geometrică: pentru fiecare felie, cea mai apropiată rază din celălalt profil în ±0.12 mm pe Z
      // (la umerii verticali o abatere de o felie pe Z nu înseamnă o abatere pe diametru)
      const n = Math.min(a.ext.length, b.ext.length), w = Math.max(2, Math.round(0.12 / a.dz)); let max = 0, la = 0;
      const dist = (P, Q, i) => { let m = Infinity; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { const d = Math.abs(P[i] - Q[j]); if (d < m) m = d; } return m; };
      for (let i = 0; i < n; i++) {
        const plinA = a.ext[i] - a.int[i] > 0.005, plinB = b.ext[i] - b.int[i] > 0.005;
        if (!plinA && !plinB) continue;
        const d = Math.max(dist(a.ext, b.ext, i), dist(b.ext, a.ext, i), dist(a.int, b.int, i), dist(b.int, a.int, i)) * 2;
        if (d > max) { max = d; la = a.zMax - i * a.dz; }
      }
      const ok = max <= 0.06 && (a.desprins == null) === (b.desprins == null);
      return { ok, maxD: Math.round(max * 1000) / 1000, la: Math.round(la * 100) / 100, desprins: (a.desprins == null) !== (b.desprins == null),
        text: ok ? 'piesa identică (abatere max. ' + (Math.round(max * 1000) / 1000) + ' mm pe diametru)' : 'piesa diferă: ' + (Math.round(max * 100) / 100) + ' mm pe diametru la Z' + (Math.round(la * 100) / 100) + ((a.desprins == null) !== (b.desprins == null) ? '; retezarea diferă' : '') };
    }
    if (a.nx !== b.nx || a.ny !== b.ny || a.nz !== b.nz) return null;
    let lipsa = 0, inPlus = 0, scosRef = 0, sx = 0, sy = 0, sz = 0;
    const { nx, ny } = a;
    for (let q = 0; q < a.v.length; q++) {
      const va = a.v[q], vb = b.v[q];
      if (!va) scosRef++;
      if (va === vb) continue;
      if (vb && !va) lipsa++; else inPlus++;
      const i = q % nx, j = Math.floor(q / nx) % ny, k = Math.floor(q / (nx * ny)); sx += i; sy += j; sz += k;
    }
    const dif = lipsa + inPlus, r3 = a.res ** 3, prag = Math.max(40, scosRef * 0.004);
    const ok = dif <= prag;
    const c = dif ? { x: Math.round(sx / dif * a.res), y: Math.round(sy / dif * a.res - a.ny * a.res / 2), z: Math.round(sz / dif * a.res - a.nz * a.res) } : null;
    return { ok, lipsaMm3: Math.round(lipsa * r3), inPlusMm3: Math.round(inPlus * r3), procent: scosRef ? Math.round(dif / scosRef * 10000) / 100 : 0, centru: c,
      text: ok ? 'piesa identică (diferență ' + Math.round(dif * r3) + ' mm³, sub rezoluția simulării)' : 'piesa diferă: ' + Math.round(lipsa * r3) + ' mm³ material rămas netăiat, ' + Math.round(inPlus * r3) + ' mm³ tăiat în plus' + (c ? ', în jurul X' + c.x + ' Y' + c.y + ' Z' + c.z : '') };
  }
  // regimuri pe scule (pentru AI): timp de tăiere, turație, avans, viteză de așchiere
  function regimuri(rez, tip, scule, material) {
    const mat = CNC.MATERIALE[material] || CNC.MATERIALE.otel, rs = CNC.rpmStare(tip), out = {};
    let sc = 0;
    for (const e of rez.ev) {
      rs.aplica(e);
      if (e.t === 'scula') { sc = e.n; continue; }
      if (e.t !== 'mutare' || !sc) continue;
      const o = out[sc] || (out[sc] = { n: sc, taiere: 0, rapid: 0, nrRapide: 0, f: [], s: new Set(), vc: [] });
      const d = CNC.durata(e, tip, rs);
      if (e.tip === 'rapid') { o.rapid += d; o.nrRapide++; continue; }
      o.taiere += d; if (e.f) o.f.push(e.f);
      const s = CNC.sculaDupaNr(tip, sc, scule);
      if (rs.dir) {
        if (tip === 'strung') { o.s.add(rs.css ? 'G96 S' + rs.s : 'G97 S' + rs.s); const D = Math.max(1, (Math.abs(e.a.x) + Math.abs(e.b.x)) / 2); o.vc.push(Math.PI * D * rs.rpmLaD(D) / 1000); }
        else { o.s.add('S' + rs.s); if (s && s.D) o.vc.push(Math.PI * s.D * rs.s / 1000); }
      }
    }
    return Object.values(out).map(o => {
      const s = CNC.sculaDupaNr(tip, o.n, scule), vc = o.vc.length ? o.vc.reduce((a, b) => a + b, 0) / o.vc.length : 0, f = o.f.length ? o.f.reduce((a, b) => a + b, 0) / o.f.length : 0;
      return { n: o.n, nume: s ? s.nume : '?', taiere: Math.round(o.taiere), rapid: Math.round(o.rapid), nrRapide: o.nrRapide, turatie: [...o.s].slice(0, 3).join(', '), f: Math.round(f * 1000) / 1000,
        vc: Math.round(vc), vcRec: mat.vc, nota: vc && vc < mat.vc[0] * 0.8 ? 'viteza de așchiere sub recomandat' : vc > mat.vc[1] * 1.15 ? 'viteza de așchiere peste recomandat' : '' };
    });
  }
  function testeaza(o) {
    const tip = o.tip === 'freza' ? 'freza' : 'strung';
    let scule = o.scule && o.scule.length ? o.scule : (tip === 'strung' ? CNC.SCULE_STRUNG : CNC.SCULE_FREZA), schimbari = [];
    if (o.autoScule) { const a = CNC.sculeAutomat(o.cod, tip, scule); scule = a.scule; schimbari = a.schimbari; }
    const rez = CNC.interpreteaza(o.cod, tip, { scule });
    const mat = materialNou(tip, o.semif, o.imagine);
    const sim = new CNC.Simulator(tip, rez, { scule, material: o.material, matObj: mat });
    sim.ruleazaTot(o.maxSec || 25);
    const linii = String(o.cod).split('\n'), linie = ln => scurt((linii[ln - 1] || '').trim(), 70);
    const pr = rez.mesaje.filter(m => m.niv === 'eroare').map(m => 'L' + m.ln + ' „' + linie(m.ln) + '”: ' + m.msg);
    if (sim.alarma) pr.unshift('Simulare, linia ' + sim.alarma.ln + ' „' + linie(sim.alarma.ln) + '”: ' + sim.alarma.msg);
    if (!rez.terminat) pr.push('Programul nu ajunge la M30.');
    else if (sim.stare === 'ruleaza') pr.push('Simularea durează prea mult; nu am putut verifica până la capăt.');
    if (!sim.alarma && sim.volTot < 1) pr.push('Programul nu taie nimic din semifabricat (verifică pozițiile față de origine).');
    const av = rez.mesaje.filter(m => m.niv === 'avert').slice(0, 10).map(m => 'L' + m.ln + ': ' + m.msg);
    for (const w of sim.avert) if (w.startsWith('cald')) av.push('Scula T' + w.slice(4) + ' trece de 620 °C — pornește emulsia (M08) sau scade turația/avansul.');
    const an = CNC.analiza(rez, tip, scule);
    const r = {
      pr, av, timp: an.total, taiere: an.taiere, rapid: an.rapid, volum: Math.round(sim.volTot), terminat: !!(sim.terminat && rez.terminat), schimbari, scule,
      sculeRez: an.scule.map(s => ({ n: s.n, nume: s.scula ? s.scula.nume : 'sculă necunoscută', timp: Math.round(s.timp) })),
      regimuri: o.regimuri ? regimuri(rez, tip, scule, o.material) : null,
      tempMax: Math.round(Math.max(22, ...Object.values(sim.temp))), sarcinaMax: Math.round(sim.sarcinaMax || 0),
    };
    if (o.imagine && !sim.alarma) { r.imagine = imagineDin(mat, tip); r.imagine.culoare = (CNC.MATERIALE[o.material] || {}).culoare; }
    if (o.geom || o.baza) { const g = geomDin(mat, tip); if (o.geom) r.geom = g; if (o.baza) r.comp = sim.alarma ? null : compara(o.baza, g); }
    return r;
  }
  // ---------------------------------------------------------------- optimizatorul fără AI
  // Încearcă sistematic regimuri mai bune pe fiecare sculă (avans, turație, adâncime de așchiere, treapta la găurire),
  // în limitele materialului și ale mașinii; păstrează o schimbare doar dacă piesa iese IDENTICĂ (comparată în simulator),
  // fără alarme, cu sarcina axului ≤ 80% și scula sub 600 °C, și timpul scade.
  const LIM = { // adâncime max. pe rază la degroșare (mm), avans max. degroșare strung (mm/rot), fz max. freză (mm/dinte)
    otel: { D: 3.5, f: 0.45, fz: 0.06 }, inox: { D: 2.5, f: 0.35, fz: 0.045 }, aluminiu: { D: 5, f: 0.5, fz: 0.12 }, alama: { D: 4, f: 0.45, fz: 0.09 }, plastic: { D: 5, f: 0.5, fz: 0.15 },
  };
  const fmtN = (v, d) => { const r = Math.round(v * 10 ** d) / 10 ** d; return String(Object.is(r, -0) ? 0 : r); };
  function sectiuni(cod, tip) {
    const strung = tip === 'strung', L = cod.split('\n'), out = []; let cur = 0, urm = 0;
    for (const l0 of L) {
      const l = l0.replace(/\([^)]*\)?/g, ' ').replace(/;.*$/, '').toUpperCase(); let m;
      if (strung && (m = /\bT(\d{2,6})\b/.exec(l))) { const ts = m[1].padStart(4, '0'); cur = ts.length >= 6 ? parseInt(ts.slice(2, 4), 10) : parseInt(ts.slice(-2), 10); }
      else if (!strung) { if ((m = /\bT(\d{1,3})\b/.exec(l))) urm = +m[1]; if (/\bM0?6\b/.test(l) && urm) cur = urm; }
      out.push({ t: cur, l });
    }
    return out;
  }
  // înlocuiește valoarea unei adrese (F, S, D, K, Q) pe liniile unei scule, cu o funcție de limitare
  function editeaza(cod, tip, n, adr, mult, lim) {
    const L = cod.split('\n'), sec = sectiuni(cod, tip); let schimbat = 0;
    for (let i = 0; i < L.length; i++) {
      const q = sec[i]; if (q.t !== n) continue;
      const l = q.l;
      if (adr === 'F' && /\bG(71|76|32|33|92|84)\b|\bG87\b/.test(l)) continue;      // filete, tarozi: avansul e pasul; finisarea rămâne
      if (adr === 'S' && (/\bG50\b/.test(l) || !/\bM0?[34]\b|\bG9[67]\b/.test(l))) continue;
      if (adr === 'D' && !/\bG85\b/.test(l)) continue;
      if (adr === 'K' && !/\bG74\b/.test(l)) continue;
      if (adr === 'Q' && !/\bG8[3]\b|\bG73\b/.test(l)) continue;
      // doar codul (nu comentariile)
      const parti = L[i].split(/(\([^)]*\)?|;.*$)/);
      for (let k = 0; k < parti.length; k += 2) {
        parti[k] = parti[k].replace(new RegExp('(\\b' + adr + ')\\s*(-?\\d*\\.?\\d+)', 'i'), (m0, a, v) => {
          const x = parseFloat(v); if (!(x > 0)) return m0;
          const nv = lim(x * mult, x, l); if (!(nv > x * 1.001)) return m0;
          schimbat++; return a + fmtN(nv, adr === 'S' ? 0 : adr === 'F' && tip === 'freza' ? 0 : 3);
        });
      }
      L[i] = parti.join('');
    }
    return schimbat ? L.join('\n') : null;
  }
  function regleaza(o) {
    const t0 = Date.now(), tip = o.tip === 'freza' ? 'freza' : 'strung', buget = (o.bugetSec || 50) * 1000;
    const mat = CNC.MATERIALE[o.material] || CNC.MATERIALE.otel, lim = LIM[o.material] || LIM.otel, M = CNC.MASINI[tip];
    const baza = testeaza({ ...o, autoScule: true, geom: true, regimuri: true });
    if (baza.pr.length) return { cod: o.cod, timp: baza.timp, inainte: baza.timp, schimbari: [], motiv: 'programul are probleme în simulator: ' + baza.pr[0], incercari: 0 };
    const scule = baza.scule, ref = baza.geom, maxSec = o.maxSec || 25;
    let best = { cod: o.cod, timp: baza.timp }, incercari = 0;
    const schimbari = [];
    const sc = n => CNC.sculaDupaNr(tip, n, scule) || {};
    const finisare = n => { const s = sc(n); return tip === 'strung' ? (s.tip === 'ext' || s.tip === 'int') && (s.rn || 0.8) <= 0.4 : s.tip === 'sferic'; };
    const sec = sectiuni(o.cod, tip);
    const areG = (n, re) => sec.some(q => q.t === n && re.test(q.l));
    const unelte = (baza.regimuri || []).filter(g => g.taiere > 2).sort((a, b) => b.taiere - a.taiere);
    const vcMax = mat.vc[1] * 0.97;
    for (const g of unelte) {
      const n = g.n, s = sc(n), fin = finisare(n);
      const pasi = [];
      if (tip === 'strung') {
        if (areG(n, /\bG85\b/)) pasi.push(['D', [1.6, 1.3, 1.15], v => Math.min(v, lim.D)]);
        if (!fin && s.tip !== 'filet') pasi.push(['F', [1.4, 1.2, 1.1], v => Math.min(v, s.tip === 'burghiu' ? Math.max(0.08, (s.d || 10) * 0.02) : s.tip === 'canel' ? 0.12 : lim.f)]);
        if (s.tip !== 'filet') pasi.push(['S', [1.3, 1.15], (v, x, l) => /\bG96\b/.test(l) ? Math.min(v, vcMax) : Math.min(v, M.rpmMax, vcMax * 1000 / (Math.PI * Math.max(1, s.d || 20)))]);
        if (areG(n, /\bG74\b/)) pasi.push(['K', [2, 1.5], v => Math.min(v, (s.d || 10) * 3)]);
      } else {
        if (s.tip !== 'tarod') {
          const z = s.z || 2;
          pasi.push(['S', [1.3, 1.15], v => Math.min(v, M.rpmMax, vcMax * 1000 / (Math.PI * Math.max(1, s.D || 10)))]);
          pasi.push(['F', fin ? [1.15] : [1.4, 1.2, 1.1], (v, x, l) => {
            const S = (() => { const m = /\bS(\d+)/.exec(l); return m ? +m[1] : 0; })();
            void S; return Math.min(v, 6000, lim.fz * z * M.rpmMax * (fin ? 0.8 : 1));
          }]);
          if (areG(n, /\bG83\b|\bG73\b/)) pasi.push(['Q', [2, 1.5], v => Math.min(v, (s.D || 8) * 3)]);
        }
      }
      for (const [adr, mults, lf] of pasi) {
        for (const mu of mults) {
          if (Date.now() - t0 > buget) break;
          const cand = editeaza(best.cod, tip, n, adr, mu, lf); if (!cand) break;
          incercari++;
          let r; try { r = testeaza({ ...o, cod: cand, scule, autoScule: false, baza: ref, maxSec }); } catch { continue; }
          const ok = !r.pr.length && r.comp && r.comp.ok && r.sarcinaMax <= 80 && r.tempMax < 600;
          if (ok && r.timp < best.timp - 0.25) {
            const nume = { D: 'adâncimea de degroșare', F: 'avansul', S: 'turația / viteza de așchiere', K: 'treapta la găurire', Q: 'treapta la găurire' }[adr];
            schimbari.push('T' + n + ' ' + (s.nume || '') + ': ' + nume + ' ×' + mu + ' → ' + CNC.fmtTimp(best.timp - r.timp) + ' mai repede (sarcină ax ' + r.sarcinaMax + '%, ' + r.tempMax + ' °C)');
            best = { cod: cand, timp: r.timp, sarcina: r.sarcinaMax };
            break;
          }
        }
      }
    }
    return { cod: best.cod, timp: best.timp, inainte: baza.timp, schimbari, incercari, ms: Date.now() - t0 };
  }
  parentPort.on('message', ({ id, fn, arg }) => {
    try {
      if (fn === 'testeaza') parentPort.postMessage({ id, r: testeaza(arg) });
      else if (fn === 'regleaza') parentPort.postMessage({ id, r: regleaza(arg) });
      else if (fn === 'cod') { // un generator care rulează tot aici (ex. CAM 3D)
        const m = require(arg.modul); parentPort.postMessage({ id, r: m[arg.functie](...(arg.args || [])) });
      } else parentPort.postMessage({ id, e: 'funcție necunoscută' });
    } catch (e) { parentPort.postMessage({ id, e: e.message + (e.stack ? ' @ ' + String(e.stack).split('\n')[1] : '') }); }
  });
} else {
  // ------------------------------------------------------------------ în server: un fir, coadă de cereri
  let instanta = null;
  module.exports = () => {
    if (instanta) return instanta;
    let w = null, nr = 0; const asteapta = new Map(); let coada = Promise.resolve();
    const porneste = () => {
      w = new Worker(__filename, { resourceLimits: { maxOldGenerationSizeMb: 900 } });
      w.on('message', m => { const p = asteapta.get(m.id); if (!p) return; asteapta.delete(m.id); if (m.e) p.nu(new Error(m.e)); else p.ok(m.r); });
      w.on('error', e => { for (const p of asteapta.values()) p.nu(e); asteapta.clear(); w = null; });
      w.on('exit', () => { for (const p of asteapta.values()) p.nu(new Error('simulatorul s-a oprit')); asteapta.clear(); w = null; });
      w.unref();
    };
    const cheama = (fn, arg, ms) => {
      const p = coada.then(() => new Promise((ok, nu) => {
        if (!w) porneste();
        const id = ++nr, tm = setTimeout(() => { asteapta.delete(id); nu(new Error('simularea a durat prea mult')); try { w.terminate(); } catch { /* nimic */ } w = null; }, ms);
        asteapta.set(id, { ok: r => { clearTimeout(tm); ok(r); }, nu: e => { clearTimeout(tm); nu(e); } });
        w.postMessage({ id, fn, arg });
      }));
      coada = p.catch(() => {});
      return p;
    };
    instanta = {
      testeaza: o => cheama('testeaza', o, ((o.maxSec || 25) + 40) * 1000),
      regleaza: o => cheama('regleaza', o, ((o.bugetSec || 50) + (o.maxSec || 25) * 2 + 60) * 1000),
      ruleaza: (modul, functie, args, ms) => cheama('cod', { modul, functie, args }, ms || 120000),
    };
    return instanta;
  };
}
