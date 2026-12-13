'use strict';
// Găsește: etapa AI (rezumate și etichete pentru documente, descrieri pentru poze) cu LLM-ul local + extinderea întrebărilor.
const { rul } = require('./extrage');

function jsonDin(text) {
  let t = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}
const lista = (x, max) => (Array.isArray(x) ? x : typeof x === 'string' ? x.split(/[,;]/) : []).map(s => String(s).trim().toLowerCase()).filter(s => s && s.length < 40).slice(0, max);

const SYS_DOC = 'Ești un indexator de documente. Răspunde DOAR cu JSON valid, fără altceva: {"rezumat": "o singură frază în română despre ce este documentul", "etichete": ["3-8 cuvinte-cheie în română, inclusiv sinonime și categoria, ex. factură, energie, Enel, utilități"]}';

async function documentAI(ctx, f) {
  const r = await ctx.bus.local(SYS_DOC, String(f.text).slice(0, 3500));
  if (r.error) throw new Error(r.error);
  const j = jsonDin(r.text);
  if (!j) throw new Error('răspuns fără JSON');
  const rezumat = String(j.rezumat || '').slice(0, 300), etichete = lista(j.etichete, 8);
  if (!rezumat && !etichete.length) throw new Error('JSON gol');
  return { rezumat, etichete };
}

const PROMPT_POZA = 'Descrie fotografia pentru un index de căutare. Răspunde DOAR cu JSON valid: {"descriere": "o propoziție în română", "etichete": ["4-8 etichete scurte în română: obiecte, loc, oameni sau fără oameni, tip: fotografie / captură de ecran / document / desen"]}';

async function pozaAI(ctx, abs) {
  const r = await rul('ffmpeg', ['-v', 'error', '-i', abs, '-vf', "scale='min(512,iw)':-2", '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '4', '-'], { binar: true, timeout: 30000 });
  if (!r.ok || r.out.length < 200) throw new Error('nu pot redimensiona poza');
  const url = 'data:image/jpeg;base64,' + r.out.toString('base64');
  const a = await ctx.bus.localMsgs([{ role: 'user', content: [{ type: 'text', text: PROMPT_POZA }, { type: 'image_url', image_url: { url } }] }], {});
  if (a.error) throw new Error(a.error);
  const j = jsonDin(a.text);
  if (!j) throw new Error('răspuns fără JSON');
  const descriere = String(j.descriere || '').slice(0, 300), etichete = lista(j.etichete, 8);
  if (!descriere && !etichete.length) throw new Error('JSON gol');
  return { descriere, etichete };
}

// extinderea întrebării cu un model rapid → { cuvinte, tip, perioada } sau null
async function extinde(ctx, q) {
  const azi = new Date().toISOString().slice(0, 10);
  const sys = `Ești un ajutor de căutare în fișierele unei persoane. Azi este ${azi}. Primești o întrebare și răspunzi DOAR cu JSON valid: {"cuvinte": [8-15 cuvinte și sinonime în română, la forma de bază, legate de ce se caută], "tip": "doc" | "poza" | null, "perioada": {"de": "YYYY-MM-DD", "pana": "YYYY-MM-DD"} | null}. "tip" e "poza" doar dacă se cer poze/fotografii, "doc" doar pentru documente; perioada doar dacă întrebarea spune clar un interval (ex. „anul trecut”, „vara asta”).`;
  const r = await ctx.bus.chat({ models: ['groq', 'gemini-lite', 'cerebras', 'gemini-flash', 'local'], messages: [{ role: 'system', content: sys }, { role: 'user', content: q }] });
  if (!r || r.error || !r.text) return null;
  const j = jsonDin(r.text);
  if (!j) return null;
  const ok = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  let per = null;
  if (j.perioada && (ok(j.perioada.de) || ok(j.perioada.pana))) per = { de: ok(j.perioada.de) ? j.perioada.de : null, pana: ok(j.perioada.pana) ? j.perioada.pana : null };
  return { cuvinte: lista(j.cuvinte, 15), tip: j.tip === 'doc' || j.tip === 'poza' ? j.tip : null, perioada: per };
}

module.exports = { documentAI, pozaAI, extinde, jsonDin };
