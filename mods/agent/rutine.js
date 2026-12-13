'use strict';
// Rutinele asistentului: sarcini pe care le face singur, la o oră sau când se întâmplă ceva.
// Stocare: STATE/asistent-rutine.json = { <utilizator>: [rutina, …] } (utilizatorul = cel din sesiune, ex. „admin”).
// rutina = { id, nume, cand: {tip, ora, zile, minute, la, eveniment, prag, dosar}, instructiuni, activ, notifica: 'mereu'|'important',
//            creat, ultima: {t, ok, rezumat}, stare: {cheie, armat, vazut} }
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const scrieSigur = require('./scrie');

const TZ = process.env.TZ || 'Europe/Bucharest';
const pad = n => String(n).padStart(2, '0');
// ora locală (România), independent de fusul serverului
function local(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, wd, min: (+p.hour % 24) * 60 + +p.minute };
}
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];

const file = ctx => path.join(ctx.STATE, 'asistent-rutine.json');
function loadAll(ctx) { try { return JSON.parse(fs.readFileSync(file(ctx), 'utf8')); } catch { return {}; } }
function saveAll(ctx, all) { scrieSigur(file(ctx), JSON.stringify(all, null, 1), { mode: 0o600 }); }
const list = (ctx, user) => loadAll(ctx)[user] || [];
function update(ctx, user, fn) { const all = loadAll(ctx); all[user] = fn(all[user] || []) || all[user]; saveAll(ctx, all); return all[user]; }

// validare + normalizare a lui „cand”
function normCand(c = {}) {
  const tip = String(c.tip || '');
  const hm = s => { const m = String(s || '').match(/^(\d{1,2})[:.](\d{2})$/); if (!m || +m[1] > 23 || +m[2] > 59) throw new Error('ora trebuie să fie HH:MM'); return pad(+m[1]) + ':' + m[2]; };
  if (tip === 'zilnic') return { tip, ora: hm(c.ora), zile: [...new Set((Array.isArray(c.zile) ? c.zile : []).map(Number).filter(d => d >= 0 && d <= 6))].sort() };
  if (tip === 'interval') { const m = Math.round(+c.minute); if (!(m >= 15 && m <= 10080)) throw new Error('intervalul e între 15 minute și 7 zile'); return { tip, minute: m }; }
  if (tip === 'o_data') { const t = Date.parse(String(c.la || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(c.la || '') ? '' : offset())); if (!t || t < Date.now() - 60000) throw new Error('data trebuie să fie în viitor, ca YYYY-MM-DDTHH:MM'); return { tip, la: new Date(t).toISOString() }; }
  if (tip === 'eveniment') {
    const ev = String(c.eveniment || '');
    if (ev === 'disc') return { tip, eveniment: ev, prag: Math.min(99, Math.max(50, Math.round(+c.prag || 90))) };
    if (ev === 'dispozitiv_offline') return { tip, eveniment: ev, minute: Math.min(1440, Math.max(10, Math.round(+c.minute || 30))) };
    if (ev === 'baterie') return { tip, eveniment: ev, prag: Math.min(50, Math.max(5, Math.round(+c.prag || 15))) };
    if (ev === 'fisier_nou') { const d = String(c.dosar || '').trim(); if (!d.startsWith('/')) throw new Error('dosarul trebuie să înceapă cu /'); return { tip, eveniment: ev, dosar: d.replace(/\/+$/, '') || '/' }; }
    throw new Error('eveniment necunoscut (disc, dispozitiv_offline, baterie, fisier_nou)');
  }
  throw new Error('tip necunoscut (zilnic, interval, o_data, eveniment)');
}
// decalajul României acum (+02:00 / +03:00)
function offset() { const d = new Date(); const l = local(d); const u = d.getUTCHours() * 60 + d.getUTCMinutes(); let o = l.min - u; if (o > 720) o -= 1440; if (o < -720) o += 1440; return (o >= 0 ? '+' : '-') + pad(Math.floor(Math.abs(o) / 60)) + ':' + pad(Math.abs(o) % 60); }

function describe(c) {
  if (!c) return '';
  if (c.tip === 'zilnic') { const z = c.zile || []; const zs = !z.length || z.length === 7 ? 'în fiecare zi' : z.join() === '1,2,3,4,5' ? 'în zilele lucrătoare' : z.join() === '0,6' ? 'în weekend' : 'în ' + z.map(d => ZILE[d]).join(', '); return zs + ' la ' + c.ora; }
  if (c.tip === 'interval') return c.minute % 60 === 0 ? (c.minute === 60 ? 'la fiecare oră' : 'la fiecare ' + c.minute / 60 + ' ore') : 'la fiecare ' + c.minute + ' minute';
  if (c.tip === 'o_data') return 'o dată, ' + new Date(c.la).toLocaleString('ro-RO', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (c.eveniment === 'disc') return 'când discul serverului trece de ' + c.prag + '%';
  if (c.eveniment === 'dispozitiv_offline') return 'când un dispozitiv din Stup e offline de peste ' + c.minute + ' min';
  if (c.eveniment === 'baterie') return 'când bateria unui dispozitiv scade sub ' + c.prag + '%';
  if (c.eveniment === 'fisier_nou') return 'când apare un fișier nou în ' + c.dosar;
  return '';
}

// rutine programate scadente acum (verificat la ~20 s)
function dueTime(r, now = new Date()) {
  const c = r.cand, st = r.stare || {}, L = local(now);
  if (c.tip === 'zilnic') {
    if (c.zile?.length && !c.zile.includes(L.wd)) return null;
    const [h, m] = c.ora.split(':').map(Number), want = h * 60 + m;
    // în fereastra de 15 minute după oră (dacă serverul a fost oprit chiar atunci), o singură dată pe zi
    if (L.min >= want && L.min < want + 15 && st.cheie !== L.date) return { cheie: L.date };
    return null;
  }
  if (c.tip === 'interval') { const last = st.t || r.creat || 0; return now - last >= c.minute * 60000 ? { t: +now } : null; }
  if (c.tip === 'o_data') return !st.gata && now >= new Date(c.la) && now - new Date(c.la) < 6 * 3600000 ? { gata: true } : null;
  return null;
}

// evenimente: întoarce textul evenimentului sau null; ține minte starea ca să nu repete alerta
async function checkEvent(r, ctx, resolveRoot) {
  const c = r.cand, st = r.stare || (r.stare = {});
  if (c.eveniment === 'disc') {
    const s = await fsp.statfs(resolveRoot('/'));
    const used = Math.round((1 - s.bavail / s.blocks) * 100);
    if (used >= c.prag && st.armat !== false) { st.armat = false; return `Discul serverului e plin în proporție de ${used}% (pragul tău: ${c.prag}%). Liber: ${(s.bavail * s.bsize / 1073741824).toFixed(1)} GB.`; }
    if (used < c.prag - 2) st.armat = true;
    return null;
  }
  if (c.eveniment === 'dispozitiv_offline' || c.eveniment === 'baterie') {
    let d = {}; try { d = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'stup.json'), 'utf8')).devices || {}; } catch {}
    st.dev = st.dev || {};
    const out = [];
    for (const [id, x] of Object.entries(d)) {
      const name = x.name || x.model || id;
      if (c.eveniment === 'dispozitiv_offline') {
        const off = Date.now() - (x.t || 0) > c.minute * 60000;
        // doar dispozitivele văzute în ultimele 3 zile (nu alertăm pentru cele vechi, abandonate)
        if (off && Date.now() - (x.t || 0) < 3 * 86400000 && st.dev[id] !== 'off') { st.dev[id] = 'off'; out.push(`${name} nu mai e online de ${Math.round((Date.now() - x.t) / 60000)} minute (ultima dată văzut la ${new Date(x.t).toLocaleTimeString('ro-RO', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}).`); }
        else if (!off) st.dev[id] = 'on';
      } else {
        const b = x.battery; if (!b || Date.now() - (x.t || 0) > 3600000) continue;
        const low = !b.charging && b.level * 100 < c.prag;
        if (low && st.dev[id] !== 'low') { st.dev[id] = 'low'; out.push(`${name} are bateria la ${Math.round(b.level * 100)}% și nu se încarcă.`); }
        else if (!low && (b.charging || b.level * 100 > c.prag + 5)) st.dev[id] = 'ok';
      }
    }
    return out.length ? out.join('\n') : null;
  }
  if (c.eveniment === 'fisier_nou') {
    const dir = resolveRoot(c.dosar);
    let ents = []; try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch { return null; }
    const since = st.vazut || r.creat || Date.now();
    const nou = [];
    let max = since;
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      try { const s = await fsp.stat(path.join(dir, e.name)); const t = Math.max(s.mtimeMs, s.birthtimeMs || 0); if (t > since && Date.now() - t > 20000) { nou.push((e.isDirectory() ? '[dosar] ' : '') + c.dosar.replace(/\/$/, '') + '/' + e.name + (e.isDirectory() ? '' : ` (${Math.round(s.size / 1024)} KB)`)); max = Math.max(max, t); } } catch {}
    }
    if (!st.vazut) { st.vazut = Date.now(); return null; }
    if (!nou.length) return null;
    st.vazut = max;
    return 'Fișiere noi în ' + c.dosar + ':\n' + nou.slice(0, 20).join('\n') + (nou.length > 20 ? `\n… și încă ${nou.length - 20}` : '');
  }
  return null;
}

module.exports = { list, update, loadAll, saveAll, normCand, describe, dueTime, checkEvent, local };
