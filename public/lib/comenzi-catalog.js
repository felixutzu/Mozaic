'use strict';
// Catalogul de comenzi ale Asistentului: dosare (categorii) → subcategorii → comenzi.
// Comandă: text simplu = se trimite direct; începe cu „✎ ” = doar se completează (scrii tu restul); „🎧 ” = pornește modul vocal.
window.MZ_CATALOG = [
  { e: '⚡', t: 'Instant', c: '#f0a30a', d: 'pe loc, pe telefon, fără AI', sub: [
    ['Ceas', ['Cât e ora?', 'Ce dată e azi?', 'Pune o alarmă la 7:30', 'Pune o alarmă mâine la 6', 'Pune un minutar de 10 minute', 'Pune un minutar de 25 de minute', 'Pune alarme la 7 în zilele lucrătoare']],
    ['Muzică', ['Pune muzică', 'Pune muzică de la Queen', 'Următoarea melodie', 'Oprește muzica', 'Pune ceva liniștit de ascultat']],
    ['Notițe', ['✎ Notează-mi: ', 'Notează-mi să cumpăr lapte', 'Ce notițe am?', 'Caută în notițe după „parolă wifi”']],
  ] },
  { e: '🎙', t: 'Voce', c: '#1ba1e2', d: 'vorbești, îți răspund cu voce', sub: [
    ['Conversație', ['🎧 Bună, ce faci?', '🎧 Cum e vremea azi?', '🎧 Ce am de făcut azi?', '🎧 Spune-mi o glumă bună', '🎧 Ajută-mă să mă hotărăsc ce gătesc diseară']],
    ['Exersează', ['🎧 Hai să vorbim în engleză 5 minute și corectează-mă', '🎧 Pune-mi întrebări de cultură generală', '🎧 Simulează un interviu de angajare pentru programator']],
  ] },
  { e: '🌐', t: 'Internet', c: '#00aba9', d: 'caut, citesc, rezum, cu surse', sub: [
    ['Vreme', ['Cum e vremea azi?', 'Cum e vremea mâine la Cluj?', 'Plouă în weekend?', 'Ce vreme e la mare săptămâna asta?']],
    ['Bani și prețuri', ['Cât e cursul euro azi?', 'Cât e cursul dolarului azi?', 'Cât costă benzina azi în România?', 'Cât e prețul aurului azi?', 'Cât e Bitcoin acum?', '✎ Cât costă și unde găsesc cel mai ieftin: ']],
    ['Știri', ['Care sunt principalele știri de azi din România?', 'Ce s-a întâmplat important în lume azi?', 'Știri din tehnologie de azi', 'Ce e nou în inteligența artificială săptămâna asta?', '✎ Ultimele știri despre: ']],
    ['Sport', ['Ce meciuri sunt diseară?', '✎ Ce scor a fost la meciul: ', 'Clasamentul Superligii', 'Ce s-a întâmplat în Liga Campionilor?']],
    ['Pagini', ['✎ Rezumă-mi pagina: ', '✎ Compară ce spun aceste două pagini: ', '✎ Caută pe internet și explică-mi: ']],
    ['Program și info', ['✎ Ce program are: ', '✎ Cum ajung de la Gara de Nord la: ', 'Ce zile libere legale mai sunt anul ăsta?', '✎ Ce recenzii are: ']],
  ] },
  { e: '📱', t: 'Telefonul meu', c: '#a200ff', d: 'lucrez în aplicațiile tale', sub: [
    ['Mesaje', ['✎ Trimite-i un mesaj lui ', 'Ce mesaje noi am?', '✎ Scrie-i lui Andrei că ']],
    ['Ecran', ['Ce e pe ecran acum? Rezumă-mi', 'Explică-mi ce văd pe ecran', 'Traduce ce e pe ecran în română']],
    ['Aplicații', ['Deschide Fișiere', 'Deschide dosarul Documents', 'Deschide Muzica', 'Deschide Torente', 'Ce aplicații am?', 'Schimbă culoarea de accent în verde', 'Pune tema întunecată']],
    ['Dispozitive', ['Ce dispozitive sunt online și cât au bateria?', 'Anunță-mă când bateria telefonului scade sub 15%']],
  ] },
  { e: '📅', t: 'Agendă și sarcini', c: '#60a917', d: 'ce ai de făcut, la timp', sub: [
    ['Ce am', ['Ce am azi?', 'Ce am mâine?', 'Ce am în agendă săptămâna asta?', 'Ce sarcini am rămase?', 'Ce sarcini sunt întârziate?', 'Rezumatul zilei']],
    ['Adaugă', ['✎ Adaugă o întâlnire ', '✎ Adaugă sarcina: ', '✎ Amintește-mi mâine la 9 să ', 'Adaugă sarcina: plătesc curentul până pe 15', '✎ Pune în agendă ziua de naștere a lui ']],
    ['Modifică', ['✎ Bifează ca făcută sarcina ', '✎ Mută termenul sarcinii ', '✎ Șterge sarcina ', 'Fă ordine în sarcini: ce e dublu, ce e vechi, ce e important']],
    ['Planificare', ['Fă-mi un plan pentru ziua de mâine', 'Ajută-mă să-mi organizez săptămâna', 'Ce ar trebui să fac primul azi?', '✎ Împarte în pași mici: ']],
  ] },
  { e: '⏱', t: 'Rutine', c: '#e51400', d: 'lucrez singur, la oră sau la eveniment', sub: [
    ['La oră fixă', ['În fiecare dimineață la 8 spune-mi vremea și ce am în agendă', 'În fiecare vineri seara fă-mi un rezumat al săptămânii', 'În fiecare zi la 9 seara amintește-mi să beau apă', '✎ În fiecare zi la ']],
    ['La eveniment', ['Anunță-mă dacă discul serverului trece de 90%', 'Când apare un fișier nou în Descărcări, spune-mi ce e', 'Anunță-mă dacă un dispozitiv iese offline mai mult de 30 de minute']],
    ['Pândari', ['✎ Verifică zilnic prețul la ', '✎ Anunță-mă când apare pe pagina asta ceva nou: ', '✎ Urmărește știrile despre ']],
    ['Gestionează', ['Ce rutine am?', 'Oprește rutinele pe care nu le folosesc', '✎ Șterge rutina ']],
  ] },
  { e: '🎬', t: 'Filme și seriale', c: '#b3101b', d: 'recomandări, FileList, lista ta', sub: [
    ['Ce văd', ['La ce să mă uit diseară?', 'Propune-mi un film SF ca Interstellar', 'O comedie bună de văzut cu familia', 'Un serial scurt de crimă', 'Un thriller psihologic bun', 'Filme noi bune din ultimul an', 'Un documentar care să mă uimească', '✎ Ceva asemănător cu ']],
    ['FileList', ['✎ Caută pe FileList ', '✎ Caută pe FileList sezonul 1 din ', 'Ce se descarcă acum?']],
    ['Lista mea', ['Ce am pe lista „vreau să văd”?', '✎ Pune pe listă filmul ']],
  ] },
  { e: '🧩', t: 'Aplicații pentru tine', c: '#6a00ff', d: 'le construiesc, le testez, le repar', sub: [
    ['Utile', ['Fă-mi o aplicație de numărat paharele de apă', 'Fă-mi un tracker de cheltuieli pe categorii', 'Fă-mi o listă de cumpărături care se bifează', 'Fă-mi un jurnal zilnic cu stare de spirit', 'Fă-mi un tracker de obiceiuri', 'Fă-mi un calculator de rate la credit', '✎ Fă-mi o aplicație: ']],
    ['Jocuri', ['Fă-mi un joc simplu de memorie cu cărți', 'Fă-mi un X și 0 cu calculatorul', 'Fă-mi un quiz de cultură generală', 'Fă-mi un joc de tip 2048']],
    ['Ale mele', ['Ce aplicații mi-ai făcut până acum?', '✎ Modifică aplicația ', '✎ Repară aplicația ']],
  ] },
  { e: '📂', t: 'Fișiere și documente', c: '#fa6800', d: 'caut, citesc, rezum, scriu', sub: [
    ['Caută', ['Caută fișierele PDF din Documents', 'Ce fișiere mari am pe server?', 'Ce fișiere am primit recent?', '✎ Găsește fișierul despre ']],
    ['Citește', ['✎ Rezumă fișierul ', '✎ Ce scrie în contractul ', 'Rezumă ultimul document adăugat']],
    ['Organizează', ['Fă ordine în dosarul Descărcări', 'Ce duplicate am în Documents?']],
  ] },
  { e: '✍', t: 'Scriere', c: '#d80073', d: 'e-mailuri, texte, traduceri', sub: [
    ['E-mail și mesaje', ['✎ Scrie un e-mail politicos despre: ', '✎ Răspunde frumos la mesajul: ', '✎ Scrie o cerere către ', '✎ Scrie o reclamație fermă despre ']],
    ['Corectură și stil', ['✎ Corectează textul: ', '✎ Fă mai scurt și mai clar: ', '✎ Fă mai profesional: ', '✎ Explică pe înțelesul unui copil: ']],
    ['Traduceri', ['✎ Tradu în engleză: ', '✎ Tradu în română: ', '✎ Tradu în germană: ']],
    ['Personal', ['✎ Scrie-mi un CV pentru postul de ', '✎ Scrie o urare de ziua lui ', '✎ Scrie o descriere de anunț OLX pentru ', '✎ Scrie o postare de Facebook despre ']],
  ] },
  { e: '🧮', t: 'Calcule și date', c: '#647687', d: 'calcule exacte, tabele, grafice', sub: [
    ['Bani', ['Fă un grafic de rambursare pentru un credit de 100.000 lei pe 20 de ani la 6%', '✎ Cât primesc net la un brut de ', 'Cât strâng dacă pun 500 lei pe lună 10 ani la 5%?', '✎ Împarte cheltuielile între ']],
    ['Conversii', ['Câți euro sunt 1000 de lei?', '✎ Convertește în kilograme: ', '✎ Câte zile sunt până la ']],
    ['Tabele', ['✎ Fă un tabel care compară: ', '✎ Analizează fișierul CSV ']],
  ] },
  { e: '🤖', t: 'Cercetare (agent)', c: '#0050ef', d: 'lucrez singur, pe mai mulți pași', sub: [
    ['Compară și alege', ['Compară 3 telefoane bune sub 2000 de lei: preț, baterie, cameră', 'Cercetează ce aspirator robot merită în 2026 și fă-mi un tabel', '✎ Ce să aleg între ', '✎ Fă-mi o cercetare completă despre ']],
    ['Planuri', ['Fă-mi în fundal un plan de excursie de 3 zile în Maramureș', 'Fă-mi un plan de mese sănătoase pe o săptămână, cu lista de cumpărături', '✎ Fă-mi un plan de învățare pentru ']],
    ['În fundal', ['✎ Lucrează în fundal la: ', 'Ce lucrări ai în curs?']],
  ] },
  { e: '💼', t: 'Business și venit', c: '#008a00', d: 'oportunități, idei, clienți', sub: [
    ['Oportunități', ['/oportunitati Caută oportunități noi de business pentru mine', 'Arată-mi lista de oportunități și spune-mi care e cea mai bună', '✎ Analizează ideea de business: ']],
    ['Validare', ['✎ Ce întrebări să pun clienților pentru ideea: ', '✎ Cine sunt concurenții pentru ', '✎ Cât ar plăti oamenii pentru ']],
    ['Clienți', ['✎ Găsește-mi firme din orașul meu care ', '✎ Scrie un mesaj de prezentare pentru ', 'Ce granturi pentru firme noi sunt acum în România?']],
  ] },
  { e: '🖥', t: 'Server', c: '#3e65ff', d: 'starea serverului și a containerelor', sub: [
    ['Stare', ['Cum stă serverul?', 'Cât spațiu mai am pe disc?', 'Ce containere rulează?', 'Ce consumă cel mai mult memorie?']],
    ['Siguranță', ['Au fost conectări noi în Mozaic azi?', 'Când a fost ultima copie de siguranță?']],
  ] },
  { e: '🧠', t: 'Memorie și skill-uri', c: '#825a2c', d: 'ce știu despre tine, cum lucrez', sub: [
    ['Memorie', ['Ce știi despre mine?', '✎ Ține minte că ', 'Ține minte că prefer răspunsuri scurte', '✎ Uită ce știi despre ']],
    ['Skill-uri', ['Ce skill-uri ai?', 'Creează-mi un skill pentru rețete rapide', '✎ Creează-mi un skill pentru ']],
    ['Ajutor', ['Ce poți să faci?', 'Fă tu ceva util pentru mine acum', 'Ce ai făcut pentru mine săptămâna asta?']],
  ] },
  { e: '🏠', t: 'Viața de zi cu zi', c: '#a4c400', d: 'gătit, sănătate, casă, învățat', sub: [
    ['Gătit', ['Ce gătesc azi cu ce am prin casă?', '✎ Rețetă rapidă cu ', 'O rețetă de desert ușor', 'Meniu de weekend pentru 4 persoane']],
    ['Sănătate', ['Un program de exerciții de 15 minute acasă', 'Cum să dorm mai bine?', '✎ Ce înseamnă analiza ']],
    ['Casă', ['✎ Cum repar ', 'Ce să verific la mașină înainte de iarnă?', '✎ Cum scot pata de ']],
    ['Învățat', ['Învață-mă un lucru interesant azi', '✎ Explică-mi pe scurt ce e ', '✎ Fă-mi un rezumat al cărții ']],
  ] },
];

// ---------- interfața: dosare → subcategorii → comenzi, cu căutare în tot ----------
(function () {
  const css = `
.mzc{position:fixed;inset:0;z-index:8000;background:var(--bg,#000);color:var(--fg,#fff);display:flex;flex-direction:column;animation:aqF .18s}
.mzc .hd{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 4px;border-bottom:1px solid var(--line,rgba(127,127,127,.2))}
.mzc .hd button{background:none;border:0;color:inherit;width:44px;height:44px;display:grid;place-items:center;flex:none}
.mzc .hd button svg{width:22px;height:22px}
.mzc .hd input{flex:1;min-width:0;background:rgba(127,127,127,.15);border:0;color:inherit;font:inherit;font-size:16px;padding:10px 12px;border-radius:0}
.mzc .bd{flex:1;overflow:auto;padding:10px 12px 40px;overscroll-behavior:contain}
.mzc h2{font-weight:300;font-size:30px;margin:6px 2px 2px}
.mzc .ds{color:var(--sub);font-size:13px;margin:0 2px 12px}
.mzc .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.mzc .fold{border:0;color:#fff;text-align:left;padding:10px;min-height:104px;display:flex;flex-direction:column;justify-content:space-between;font:inherit;position:relative}
.mzc .fold .e{font-size:26px;line-height:1}
.mzc .fold b{font-weight:600;font-size:15px;display:block}
.mzc .fold small{font-size:11.5px;opacity:.85;display:block;line-height:1.25;margin-top:2px}
.mzc .fold i{position:absolute;top:8px;right:9px;font-style:normal;font-size:12px;opacity:.8}
.mzc .sub{margin:16px 2px 4px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--sub)}
.mzc .cmd{display:flex;align-items:center;gap:10px;width:100%;background:none;border:0;border-bottom:1px solid var(--line,rgba(127,127,127,.15));color:inherit;font:inherit;font-size:15.5px;text-align:left;padding:12px 4px}
.mzc .cmd .k{flex:none;width:26px;height:26px;display:grid;place-items:center;font-size:13px;color:#fff}
.mzc .cmd .tx{flex:1;min-width:0}
.mzc .cmd .p{display:block;font-size:12px;color:var(--sub);margin-top:2px}
.mzc .cmd:active{background:rgba(127,127,127,.15)}
.mzc .nt{color:var(--sub);font-size:12.5px;margin:14px 2px 0;line-height:1.4}`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const kind = x => x.startsWith('🎧 ') ? 'v' : x.startsWith('✎ ') ? 'e' : 'r';
  const clean = x => x.replace(/^(🎧|✎) /, '');
  const count = c => c.sub.reduce((a, s) => a + s[1].length, 0);
  // run(text, mode): mode 'r' = trimite, 'e' = completează, 'v' = vocal
  window.MZCatalog = function open(run) {
    const close = () => { ov.remove(); popStack?.(ov); };
    const q = h('input', { type: 'search', placeholder: 'caută o comandă… (ex. alarmă, euro, film)', autocomplete: 'off', oninput: () => draw() });
    const bd = h('div', { class: 'bd' });
    let cat = null;
    const back = () => { if (q.value) { q.value = ''; draw(); } else if (cat) { cat = null; draw(); } else close(); };
    const pick = (x, edit) => { const k = edit ? 'e' : kind(x); close(); run(clean(x), k); };
    const cmd = (x, c, path) => {
      const k = kind(x);
      const b = h('button', { class: 'cmd', onclick: () => pick(x) },
        h('span', { class: 'k', style: { background: c.c } }, k === 'v' ? '🎧' : k === 'e' ? '✎' : '▶'),
        h('span', { class: 'tx' }, clean(x).replace(/:?\s*$/, k === 'e' ? '…' : ''), path ? h('span', { class: 'p' }, path) : null));
      longPress?.(b, () => { vibrate?.(15); pick(x, true); });
      return b;
    };
    function draw() {
      const s = norm(q.value.trim());
      bd.scrollTop = 0;
      if (s) {
        const words = s.split(/\s+/);
        const hits = [];
        for (const c of MZ_CATALOG) for (const [sn, L] of c.sub) for (const x of L) { const hay = norm(c.t + ' ' + sn + ' ' + clean(x)); if (words.every(w => hay.includes(w))) hits.push([x, c, c.t + ' › ' + sn]); }
        bd.replaceChildren(h('div', { class: 'ds' }, hits.length + ' comenzi'), ...hits.slice(0, 120).map(([x, c, p]) => cmd(x, c, p)),
          h('div', { class: 'nt' }, 'Nu e ce cauți? ', h('a', { href: '#', style: { color: 'var(--accent)' }, onclick: e => { e.preventDefault(); close(); run(q.value.trim(), 'e'); } }, 'întreabă direct: „' + q.value.trim() + '”')));
        return;
      }
      if (!cat) {
        bd.replaceChildren(h('h2', {}, 'ce pot face'), h('div', { class: 'ds' }, MZ_CATALOG.reduce((a, c) => a + count(c), 0) + ' comenzi în ' + MZ_CATALOG.length + ' dosare · atinge = fac acum · ține apăsat = modifici întâi'),
          h('div', { class: 'grid' }, ...MZ_CATALOG.map(c => h('button', { class: 'fold', style: { background: c.c }, onclick: () => { cat = c; draw(); } }, h('i', {}, count(c)), h('span', { class: 'e' }, c.e), h('span', {}, h('b', {}, c.t), h('small', {}, c.d))))),
          h('div', { class: 'nt' }, '▶ = o fac pe loc · ✎ = completezi tu restul · 🎧 = vorbim. Pot greși: verifică ce e important. Acțiunile riscante (mesaje, ștergeri) îți cer confirmarea.'));
        window.anim?.stagger?.(bd.querySelector('.grid'));
        return;
      }
      bd.replaceChildren(h('h2', {}, cat.e + ' ' + cat.t), h('div', { class: 'ds' }, cat.d),
        ...cat.sub.flatMap(([sn, L]) => [h('div', { class: 'sub' }, sn), ...L.map(x => cmd(x, cat))]));
    }
    const ov = h('div', { class: 'mzc' }, h('div', { class: 'hd' }, h('button', { 'aria-label': 'înapoi', onclick: back, html: ic('back', '') }), q, h('button', { 'aria-label': 'închide', onclick: close, html: ic('x', '') })), bd);
    document.body.append(ov); pushStack?.(ov, close);
    draw();
  };
})();
