'use strict';
// Teste unitare risc-ai, cu bus fals: node test/risc-ai.js
const faRisc = require('../risc-ai');

let ok = 0, rau = 0;
const t = (nume, cond, extra) => { if (cond) ok++; else { rau++; console.log('ESEC:', nume, extra === undefined ? '' : JSON.stringify(extra)); } };

const rez = { fisiere: ['Dockerfile', 'docker-compose.yml', 'README.md'], continut: { Dockerfile: 'FROM node:latest\nEXPOSE 3000\n', 'README.md': 'x'.repeat(9000) } };
const fixe = [{ cod: 'imagine-fara-versiune', gravitate: 'medie', fisier: 'Dockerfile', linie: 1, ce: 'imagine fără versiune', inLoc: 'fixez' }];
const obs = (o) => Object.assign({ fisier: '.env.example', gravitate: 'mica', ce: 'Parolă implicită în .env.example', inLoc: 'Generează o parolă la instalare.' }, o);

function busFals(raspunsuri, apeluri) {
  return { chat: async ({ models, messages }) => { apeluri.push({ models, messages }); const r = raspunsuri.shift(); if (r instanceof Error) throw r; return r; } };
}

(async () => {
  // JSON valid
  let ap = [];
  let r = await faRisc({ bus: busFals([{ text: JSON.stringify([obs()]) }], ap), log() {} }).observatii(rez, fixe);
  t('json valid: 1 observație', r.length === 1 && r[0].cod === 'ai' && r[0].sursa === 'AI' && r[0].gravitate === 'mica', r);
  t('modele cerute', ap[0].models.join() === 'cerebras,gemini-flash,mistral-large,openrouter', ap[0].models);
  const prompt = ap[0].messages.map(m => m.content).join('\n');
  t('prompt: fișiere, Dockerfile și riscuri fixe', prompt.includes('docker-compose.yml') && prompt.includes('FROM node:latest') && prompt.includes('imagine-fara-versiune'));
  t('prompt: README netrimis ca fișier de instalare', !prompt.includes('xxxxxxxxxx'));

  // JSON în ```json
  ap = [];
  r = await faRisc({ bus: busFals([{ text: 'Iată:\n```json\n' + JSON.stringify([obs(), obs({ ce: 'Port 5432 expus public', fisier: 'docker-compose.yml', gravitate: 'medie' })]) + '\n```' }], ap) }).observatii(rez, fixe);
  t('bloc ```json: 2 observații', r.length === 2 && r[1].gravitate === 'medie', r);

  // gunoi → rezervă local → gunoi → []
  ap = [];
  r = await faRisc({ bus: busFals([{ text: 'nu știu ce să zic' }, { text: 'iar gunoi {' }], ap), log() {} }).observatii(rez, fixe);
  t('gunoi: []', Array.isArray(r) && r.length === 0, r);
  t('gunoi: s-a încercat și rezerva local', ap.length === 2 && ap[1].models.join() === 'local', ap.map(a => a.models));

  // gunoi apoi JSON bun la rezervă
  ap = [];
  r = await faRisc({ bus: busFals([{ error: 'x' }, { text: JSON.stringify([obs()]) }], ap) }).observatii(rez, fixe);
  t('rezerva local salvează analiza', r.length === 1, r);

  // „mare” → „medie”
  r = await faRisc({ bus: busFals([{ text: JSON.stringify([obs({ gravitate: 'mare' }), obs({ gravitate: 'MARE', ce: 'Alt lucru' })]) }], []) }).observatii(rez, fixe);
  t('mare → medie', r.length === 2 && r.every(x => x.gravitate === 'medie'), r);

  // anulează / contrazice regulă fixă
  r = await faRisc({ bus: busFals([{ text: JSON.stringify([
    obs({ ce: 'Imaginea node:latest nu e un risc, poate fi ignorată', fisier: 'Dockerfile' }),
    obs({ ce: 'Folosește :latest, ceea ce e instabil', fisier: 'Dockerfile' }),
    obs({ ce: 'Conține privileged, dar este sigur', fisier: 'docker-compose.yml' }),
    obs({ ce: 'Procesul descarcă modele la pornire' })]) }], []) }).observatii(rez, fixe);
  t('contradicțiile și dublurile sunt eliminate', r.length === 1 && r[0].ce.includes('descarcă'), r);

  // max 5
  r = await faRisc({ bus: busFals([{ text: JSON.stringify(Array.from({ length: 9 }, (_, i) => obs({ ce: 'Observație ' + i }))) }], []) }).observatii(rez, []);
  t('cel mult 5', r.length === 5, r.length);

  // eroare / excepție
  r = await faRisc({ bus: busFals([new Error('căzut'), new Error('căzut')], []), log() {} }).observatii(rez, fixe);
  t('excepție: []', Array.isArray(r) && r.length === 0, r);
  r = await faRisc({ bus: {}, log() {} }).observatii(null, null);
  t('fără bus.chat: []', r.length === 0);

  // prompt tăiat la 6000 de caractere
  ap = [];
  await faRisc({ bus: busFals([{ text: '[]' }], ap) }).observatii({ fisiere: Array.from({ length: 500 }, (_, i) => 'f' + i), continut: { Dockerfile: 'Ω'.repeat(20000) } }, []);
  const p2 = ap[0].messages.map(m => m.content).join('\n');
  t('conținut tăiat la 6000', (p2.match(/Ω/g) || []).length === 6000, (p2.match(/Ω/g) || []).length);
  t('fișiere limitate la 200', p2.includes('f199') && !p2.includes('\nf200\n'));

  console.log(rau ? 'ESEC: ' + rau + ' (ok ' + ok + ')' : 'toate testele trec (' + ok + ')');
  process.exit(rau ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
