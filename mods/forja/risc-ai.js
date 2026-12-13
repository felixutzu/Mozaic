'use strict';
// Observații suplimentare de risc de la un model gratuit. Completează regulile fixe din risc.js, nu le poate anula.
// Gravitatea AI e cel mult „medie”; la orice eroare întoarce [] (analiza nu se blochează).

const MAX_OBS = 5;
const MAX_CONT = 6000;
const MAX_FISIERE = 200;
const TIMEOUT_MS = 60000;
const MODELE = ['cerebras', 'gemini-flash', 'mistral-large', 'openrouter'];

// Fișierele al căror conținut merită trimis modelului.
const RE_RELEVANT = /(^|\/)(dockerfile[^/]*|docker-compose[^/]*\.ya?ml|compose[^/]*\.ya?ml|\.env\.example|\.env\.sample|install[^/]*\.sh|setup[^/]*\.sh|entrypoint[^/]*|start[^/]*\.sh|run[^/]*\.sh|makefile)$/i;

// Formulări prin care modelul ar „anula” sau relativiza o regulă fixă.
const RE_ANULARE = /(nu\s+(e|este|reprezint[aă]|constituie)\s+(un\s+)?(risc|problem[aă]|pericol)|nu\s+(este\s+)?necesar\s+(s[aă]\s+)?(fie\s+)?(bloc|elimin|corect)|poate\s+fi\s+ignorat|se\s+poate\s+ignora|inofensiv|f[aă]r[aă]\s+risc|nu\s+conteaz[aă]|este\s+sigur|e\s+sigur|pute[tț]i\s+ignora|ignora[tț]i|ignor[aă]\s+(avertismentul|regula)|regula\s+(fix[aă]\s+)?(e|este)\s+(gre[sș]it|exagerat|prea\s+strict)|fals\s+pozitiv|exagerat|nu\s+e\s+nevoie\s+de\s+izolare|poate\s+rula\s+(ca\s+root|privileged)|is\s+safe|not\s+a\s+risk|can\s+be\s+ignored|harmless)/i;

// Cuvinte-cheie ale regulilor fixe: o observație despre aceeași temă nu mai trebuie repetată.
const TEME_FIXE = {
  'curl-sh': /curl[^.]*\|\s*(ba)?sh|wget[^.]*\|\s*(ba)?sh/i,
  'privileged': /privileged/i,
  'retea-gazda': /network_mode|net=host|rețea[a]?\s+(a\s+)?gazdei|re[tț]ea\s+host/i,
  'docker-sock': /docker\.sock/i,
  'pid-gazda': /pid:\s*host|pid\s+host/i,
  'cap-add': /cap_add|capabilit/i,
  'user-root': /user\s+root|rul[aă]\s+ca\s+root/i,
  'imagine-fara-versiune': /:latest|f[aă]r[aă]\s+(tag|versiune)/i,
  'add-url': /\bADD\s+https?:/i,
  'chmod-777': /chmod\s+777/i,
  'dispozitive': /devices:|\/dev\//i
};

function parseaza(text) {
  if (typeof text !== 'string') return null;
  let t = text.trim();
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (m) t = m[1].trim();
  const incearca = s => { try { return JSON.parse(s); } catch (_) { return undefined; } };
  let v = incearca(t);
  if (v === undefined) {
    const a = t.search(/[\[{]/);
    const b = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    if (a >= 0 && b > a) v = incearca(t.slice(a, b + 1));
  }
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') {
    if (Array.isArray(v.observatii)) return v.observatii;
    if (Array.isArray(v.observații)) return v.observații;
  }
  return null;
}

function constructiePrompt(rez, fixe) {
  const fisiere = (Array.isArray(rez && rez.fisiere) ? rez.fisiere : []).slice(0, MAX_FISIERE);
  const continut = (rez && rez.continut && typeof rez.continut === 'object') ? rez.continut : {};
  let buget = MAX_CONT;
  const bucati = [];
  for (const [nume, text] of Object.entries(continut)) {
    if (buget <= 0) break;
    if (!RE_RELEVANT.test(nume) || typeof text !== 'string') continue;
    const x = text.slice(0, buget);
    buget -= x.length;
    bucati.push('--- ' + nume + ' ---\n' + x);
  }
  const lista = (Array.isArray(fixe) ? fixe : []).slice(0, 40)
    .map(r => '- [' + r.gravitate + '] ' + r.cod + (r.fisier ? ' în ' + r.fisier : '') + ': ' + String(r.ce || '').slice(0, 120)).join('\n') || '(niciunul)';
  return [
    { role: 'system', content: 'Ești un auditor de securitate pentru proiecte open-source care vor rula în Docker pe un server personal mic. Răspunzi DOAR cu JSON valid, în română, fără text în afara lui.' },
    { role: 'user', content: 'Mai jos e lista fișierelor unui proiect, conținutul fișierelor de instalare și riscurile deja găsite de regulile fixe.\n'
      + 'Adaugă cel mult ' + MAX_OBS + ' observații SUPLIMENTARE, concrete, despre lucruri pe care regulile fixe nu le-au prins (de exemplu: porturi expuse inutil, secrete implicite în .env.example, imagini de bază mari sau neîntreținute, procese care cer internet la pornire). '
      + 'Nu repeta și nu contrazice riscurile deja găsite. Dacă nu ai nimic de adăugat, întoarce [].\n'
      + 'Format strict: [{"fisier":"nume","gravitate":"mica"|"medie","ce":"de ce contează, o propoziție","inLoc":"ce ar face Forja sau utilizatorul în schimb"}]\n\n'
      + 'FIȘIERE (' + fisiere.length + '):\n' + fisiere.join('\n') + '\n\n'
      + 'CONȚINUT:\n' + (bucati.join('\n\n') || '(niciun fișier de instalare)') + '\n\n'
      + 'RISCURI FIXE DEJA GĂSITE:\n' + lista }
  ];
}

function curata(lista, fixe) {
  const out = [];
  const vazute = new Set();
  for (const o of lista) {
    if (out.length >= MAX_OBS) break;
    if (!o || typeof o !== 'object') continue;
    const ce = typeof o.ce === 'string' ? o.ce.trim().slice(0, 300) : '';
    const inLoc = typeof o.inLoc === 'string' ? o.inLoc.trim().slice(0, 300) : '';
    if (!ce) continue;
    const toate = ce + ' ' + inLoc;
    if (RE_ANULARE.test(toate)) continue;                       // contrazice/anulează o regulă fixă
    // aceeași temă ca o regulă fixă din același fișier (sau fără fișier): doar repetiție, o eliminăm
    const fisier = typeof o.fisier === 'string' ? o.fisier.trim().slice(0, 120) : '';
    const dublura = (Array.isArray(fixe) ? fixe : []).some(r => TEME_FIXE[r.cod] && TEME_FIXE[r.cod].test(toate) && (!fisier || !r.fisier || r.fisier === fisier));
    if (dublura) continue;
    const cheie = fisier + '|' + ce.toLowerCase();
    if (vazute.has(cheie)) continue;
    vazute.add(cheie);
    const gravitate = String(o.gravitate || '').toLowerCase() === 'mica' ? 'mica' : 'medie';   // „mare” și orice altceva → „medie”
    out.push({ cod: 'ai', gravitate, fisier, ce, inLoc: inLoc || 'Verifică manual înainte de a porni.', sursa: 'AI' });
  }
  return out;
}

module.exports = ({ bus, log }) => {
  const logf = (...a) => { try { (log || console.log)('[forja/risc-ai]', ...a); } catch (_) { /* fără log */ } };

  async function intreaba(messages, models) {
    let timer;
    const limita = new Promise(res => { timer = setTimeout(() => res({ error: 'timeout' }), TIMEOUT_MS); timer.unref?.(); });
    try { return await Promise.race([bus.chat({ models, messages }), limita]); } finally { clearTimeout(timer); }
  }

  async function observatii(rezAnaliza, riscuriFixe) {
    try {
      if (!bus || typeof bus.chat !== 'function') return [];
      const messages = constructiePrompt(rezAnaliza, riscuriFixe);
      for (const models of [MODELE, ['local']]) {
        let r;
        try { r = await intreaba(messages, models); } catch (e) { logf('eroare:', e.message); continue; }
        if (!r || !r.text) { logf('fără răspuns (' + models[0] + '):', r && (r.error || (r.busy && 'ocupat'))); continue; }
        const lista = parseaza(r.text);
        if (lista) return curata(lista, riscuriFixe);
        logf('răspuns fără JSON valid');
      }
    } catch (e) { logf('eroare:', e && e.message); }
    return [];
  }

  return { observatii };
};
module.exports.parseaza = parseaza;
module.exports.curata = curata;
