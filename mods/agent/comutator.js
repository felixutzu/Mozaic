'use strict';
// Comutatorul AI (bulina plutitoare din Atelier 3D și Atelier CNC): ce model de chat și ce model foto preferă utilizatorul.
// Stă în /state/ai-comutator.json; creierul și modulul foto îl citesc la fiecare cerere (fișier mic, ținut și în memorie).
const fs = require('fs');
const path = require('path');

const IMPLICIT = { chat: 'auto', strict: false, foto: 'auto' };
let cache = null, fis = null;

function citeste(STATE) {
  fis = fis || path.join(STATE, 'ai-comutator.json');
  if (cache) return cache;
  try { cache = { ...IMPLICIT, ...JSON.parse(fs.readFileSync(fis, 'utf8')) }; } catch { cache = { ...IMPLICIT }; }
  return cache;
}
function scrie(STATE, o) {
  const v = citeste(STATE);
  if (typeof o.chat === 'string' && /^[a-z0-9._-]{1,40}$/i.test(o.chat)) v.chat = o.chat;
  if (typeof o.foto === 'string' && /^[a-z0-9._-]{1,40}$/i.test(o.foto)) v.foto = o.foto;
  if (typeof o.strict === 'boolean') v.strict = o.strict;
  try { fs.writeFileSync(fis + '.tmp', JSON.stringify(v)); fs.renameSync(fis + '.tmp', fis); } catch (e) { console.log('comutator: ' + e.message); }
  return v;
}
module.exports = { citeste, scrie, IMPLICIT };
