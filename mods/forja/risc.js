'use strict';
// Reguli FIXE de risc pentru Laboratorul Forja (contract §9). Nicio regulă nu poate fi anulată de un model.
// analizeaza(rezAnaliza) → [Risc]; rezAnaliza = {fisiere, continut:{cale:text}, compose:{fisier:JSON docker compose config}}.
// Risc = {cod, gravitate: 'mare'|'medie'|'mica', fisier, linie, ce, inLoc, svc?}

const RE_SHELL_PIPE = /\b(?:curl|wget)\b[^\n|;&]*\|\s*(?:sudo\s+(?:-\S+\s+)*)?(?:ba|z|da|k)?sh\b/i;
const RE_SHELL_SUBST = /\b(?:ba|z|da)?sh\s+(?:-\S+\s+)*<\(\s*(?:curl|wget)\b/i;
const RE_SOCK = /\/(?:var\/)?run\/docker\.sock/;
const RE_VOL_ABS = /(?:^\s*-\s*["']?|(?:^|\s)(?:-v|--volume)[ =]["']?)\/(?!(?:var\/)?run\/docker\.sock)[^\s:"']*:/;
const RE_BINAR = /\b(?:curl|wget)\b[^\n]*?(?:-o\s*\S+|-O\b|>\s*\S+)[^\n]*&&\s*chmod\s+(?:\+x|[0-7]{3,4}|a\+x|u\+x)/i;

const eDockerfile = f => /(^|\/)(dockerfile[^/]*|[^/]*\.dockerfile)$/i.test(f);
const eCompose = f => /(^|\/)(docker-)?compose[^/]*\.ya?ml$/i.test(f);
const eShell = f => /\.sh$/i.test(f) || /(^|\/)makefile$/i.test(f);

// Linii logice: continuările cu „\” se unesc; păstrăm numărul primei linii fizice.
function liniiLogice(text) {
  const brute = String(text || '').split(/\r?\n/);
  const rez = [];
  for (let i = 0; i < brute.length; i++) {
    let t = brute[i];
    const start = i + 1;
    while (/\\\s*$/.test(t) && i + 1 < brute.length) { i++; t = t.replace(/\\\s*$/, ' ') + brute[i]; }
    rez.push({ linie: start, t });
  }
  return rez;
}
const faraComentariu = t => (/^\s*#/.test(t) ? '' : t);

// Fiecare regulă: cod, gravitate, ce (de ce e periculos), inLoc (ce face Forja în loc).
// `linii(f)`: pe text (f = {nume, tip, linii}) → [numere de linie] ; `compose(svc, nume)`: pe JSON-ul compose → bool.
const reguli = [
  {
    cod: 'curl-sh', gravitate: 'mare',
    ce: 'Scriptul descarcă și rulează cod direct din internet (`curl … | sh`). Nu poți ști ce execută și se poate schimba oricând.',
    inLoc: 'Forja nu rulează scripturi de instalare: construiește imaginea din Dockerfile, într-un container fără drepturi.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => RE_SHELL_PIPE.test(faraComentariu(l.t)) || RE_SHELL_SUBST.test(faraComentariu(l.t))).map(l => l.linie)
  },
  {
    cod: 'privileged', gravitate: 'mare',
    ce: 'Containerul ar rula „privileged”: are practic aceleași drepturi ca sistemul tău și poate ieși din izolare.',
    inLoc: 'Forja pornește containerele cu toate capabilitățile eliminate (`cap-drop ALL`) și fără drepturi suplimentare; opțiunea e ignorată.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /(^\s*privileged:\s*["']?true|--privileged\b)/i.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => s.privileged === true
  },
  {
    cod: 'retea-gazda', gravitate: 'mare',
    ce: 'Containerul ar folosi rețeaua telefonului/serverului direct (`network_mode: host`): vede și poate accesa toate serviciile locale.',
    inLoc: 'Forja dă fiecărui proiect o rețea proprie, cu acces la internet dar nu la rețeaua locală; portul se publică doar prin tunelul Mozaic.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /(network_mode:\s*["']?host|--net(?:work)?[= ]\s*["']?host)/i.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => s.network_mode === 'host'
  },
  {
    cod: 'docker-sock', gravitate: 'mare',
    ce: 'Se montează `docker.sock`: cine îl are poate controla toate containerele și poate prelua serverul.',
    inLoc: 'Forja nu montează niciodată docker.sock în containerele proiectelor; funcțiile care îl cer nu vor merge.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => RE_SOCK.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => (s.volumes || []).some(v => RE_SOCK.test(String(v.source || '')) || RE_SOCK.test(String(v.target || '')))
  },
  {
    cod: 'volum-gazda', gravitate: 'mare',
    ce: 'Se montează un dosar real al gazdei (cale absolută, de exemplu `/etc` sau `/home`): aplicația ar putea citi sau modifica fișierele tale.',
    inLoc: 'Forja montează doar volume proprii proiectului (într-un dosar separat); dosarele gazdei rămân inaccesibile.',
    linii: f => (f.tip === 'compose' || f.tip === 'shell' || f.tip === 'dockerfile')
      ? f.linii.filter(l => RE_VOL_ABS.test(faraComentariu(l.t))).map(l => l.linie) : [],
    compose: s => (s.volumes || []).some(v => v.type === 'bind' && String(v.source || '').startsWith('/') && !RE_SOCK.test(v.source))
  },
  {
    cod: 'dispozitive', gravitate: 'mare',
    ce: 'Se cere acces la dispozitive ale gazdei (`devices:` / `--device`): componente hardware, discuri sau GPU.',
    inLoc: 'Forja nu transmite dispozitive containerelor; aplicația rulează fără ele.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /(^\s*devices:\s*(\[\s*["']?\/|$)|--device[= ]\s*["']?\/dev)/i.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => Array.isArray(s.devices) && s.devices.length > 0
  },
  {
    cod: 'pid-gazda', gravitate: 'medie',
    ce: 'Containerul ar vedea toate procesele gazdei (`pid: host`).',
    inLoc: 'Forja dă fiecărui container propriul spațiu de procese.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /(^\s*pid:\s*["']?host|--pid[= ]\s*["']?host)/i.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => s.pid === 'host'
  },
  {
    cod: 'cap-add', gravitate: 'medie',
    ce: 'Se cer capabilități Linux în plus (`cap_add`), de exemplu `SYS_ADMIN` sau `NET_ADMIN`, care slăbesc izolarea.',
    inLoc: 'Forja elimină toate capabilitățile; doar la opțiunea „rulează ca root” primește un set mic, fără drepturi de administrare.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /(^\s*cap_add:|--cap-add[= ])/i.test(faraComentariu(l.t))).map(l => l.linie),
    compose: s => Array.isArray(s.cap_add) && s.cap_add.length > 0
  },
  {
    cod: 'user-root', gravitate: 'medie',
    ce: 'Aplicația rulează ca administrator în container (`USER root` sau nu există nicio instrucțiune `USER`).',
    inLoc: 'Forja pornește containerul ca utilizator obișnuit, fără drepturi; dacă aplicația cere root, trebuie să alegi explicit.',
    linii: f => {
      if (f.tip !== 'dockerfile') return [];
      const useri = f.linii.filter(l => /^\s*USER\s+/i.test(l.t));
      if (!useri.length) return [1];
      const ultimul = useri[useri.length - 1];
      return /^\s*USER\s+["']?(root|0)(?::\S*)?["']?\s*$/i.test(ultimul.t) ? [ultimul.linie] : [];
    },
    compose: s => s.user !== undefined && /^(root|0)(:.*)?$/.test(String(s.user))
  },
  {
    cod: 'imagine-fara-versiune', gravitate: 'medie',
    ce: 'Imaginea de bază nu are o versiune fixă (`latest` sau fără etichetă): la fiecare construire poate aduce altceva.',
    inLoc: 'Forja cere o versiune fixă pentru imaginile descărcate și păstrează ultimele 3 versiuni construite, pentru revenire.',
    linii: f => {
      if (f.tip !== 'dockerfile') return [];
      const nume = new Set();
      const rez = [];
      for (const l of f.linii) {
        const m = /^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/i.exec(l.t);
        if (!m) continue;
        const ref = m[1];
        if (m[2]) nume.add(m[2].toLowerCase());
        if (ref.toLowerCase() === 'scratch' || nume.has(ref.toLowerCase()) || ref.includes('$') || ref.includes('@sha256:')) continue;
        const ultim = ref.split('/').pop();
        if (!ultim.includes(':') || /:latest$/i.test(ultim)) rez.push(l.linie);
      }
      return rez;
    },
    compose: s => {
      const ref = String(s.image || '');
      if (!ref || s.build || ref.includes('@sha256:')) return false;
      const ultim = ref.split('/').pop();
      return !ultim.includes(':') || /:latest$/i.test(ultim);
    }
  },
  {
    cod: 'add-url', gravitate: 'medie',
    ce: 'Dockerfile aduce un fișier direct de pe internet (`ADD http…`), fără nicio verificare.',
    inLoc: 'Forja nu poate verifica conținutul; poți continua doar dacă ai încredere în sursă (altfel folosește `COPY` după descărcare verificată).',
    linii: f => f.tip === 'dockerfile' ? f.linii.filter(l => /^\s*ADD\s+(?:--\S+\s+)*["']?https?:\/\//i.test(l.t)).map(l => l.linie) : []
  },
  {
    cod: 'binar-descarcat', gravitate: 'medie',
    ce: 'Se descarcă un program și se face executabil (`curl -o … && chmod +x`), fără verificarea sumei de control.',
    inLoc: 'Forja rulează binarul doar în containerul izolat, fără rețea locală și fără drepturi; verifică de unde vine înainte de a-l aproba.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => RE_BINAR.test(faraComentariu(l.t))).map(l => l.linie)
  },
  {
    cod: 'chmod-777', gravitate: 'mica',
    ce: 'Se dau drepturi totale tuturor (`chmod 777`) unor fișiere sau dosare.',
    inLoc: 'Forja rulează containerul ca utilizator separat, deci riscul rămâne în interiorul lui; merită totuși verificat.',
    linii: f => f.tip === 'readme' ? [] : f.linii.filter(l => /\bchmod\s+(?:-\S+\s+)*(?:0?777|a\+rwx|ugo\+rwx)\b/.test(faraComentariu(l.t))).map(l => l.linie)
  }
];

function tipFisier(nume) {
  if (eDockerfile(nume)) return 'dockerfile';
  if (eCompose(nume)) return 'compose';
  if (eShell(nume)) return 'shell';
  if (/^readme/i.test(nume.split('/').pop())) return 'readme';
  return null;
}

function liniaDin(text, re) {
  if (!text) return null;
  const l = String(text).split(/\r?\n/);
  for (let i = 0; i < l.length; i++) if (re.test(l[i])) return i + 1;
  return null;
}

function analizeaza(rez) {
  const r = rez && typeof rez === 'object' ? rez : {};
  const continut = r.continut && typeof r.continut === 'object' ? r.continut : {};
  const riscuri = [];
  const gasite = new Set();   // cod|fisier — ca regula pe JSON să nu dubleze regula pe text
  const adauga = (reg, fisier, linie, extra) => {
    riscuri.push(Object.assign({ cod: reg.cod, gravitate: reg.gravitate, fisier, linie, ce: reg.ce, inLoc: reg.inLoc }, extra || {}));
  };

  for (const [nume, text] of Object.entries(continut)) {
    const tip = tipFisier(nume);
    if (!tip || typeof text !== 'string') continue;
    const f = { nume, tip, linii: tip === 'readme' ? [] : liniiLogice(text) };
    for (const reg of reguli) {
      if (!reg.linii) continue;
      const vazute = new Set();
      for (const linie of reg.linii(f)) {
        if (vazute.has(linie)) continue;
        vazute.add(linie);
        adauga(reg, nume, linie);
        gasite.add(reg.cod + '|' + nume);
      }
    }
  }

  const compuneri = r.compose && typeof r.compose === 'object' ? r.compose : {};
  for (const [fisier, cfg] of Object.entries(compuneri)) {
    if (!cfg || typeof cfg !== 'object' || cfg.eroare || !cfg.services) continue;
    for (const [svc, s] of Object.entries(cfg.services)) {
      if (!s || typeof s !== 'object') continue;
      for (const reg of reguli) {
        if (!reg.compose || !reg.compose(s, svc)) continue;
        if (gasite.has(reg.cod + '|' + fisier)) continue;       // deja găsit pe text, cu număr de linie
        adauga(reg, fisier, liniaDin(continut[fisier], new RegExp('^\\s*' + svc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:')), { svc });
      }
    }
  }

  const ordine = { mare: 0, medie: 1, mica: 2 };
  riscuri.sort((a, b) => ordine[a.gravitate] - ordine[b.gravitate]);
  return riscuri;
}

module.exports = { reguli: reguli.map(({ cod, gravitate, ce, inLoc }) => ({ cod, gravitate, ce, inLoc })), analizeaza };
