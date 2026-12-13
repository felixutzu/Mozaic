// Catalog de funcții Excel (descrieri în română + completare automată + indiciu argumente)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TabelFuncs = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CATALOG = {
    // Matematică
    SUM: { cat: 'Matematică', syn: 'SUM(număr1, [număr2], ...)', args: ['număr1', 'număr2', '...'], desc: 'Adună toate numerele dintr-un interval sau listă.' },
    SUMIF: { cat: 'Matematică', syn: 'SUMIF(interval, criteriu, [interval_sumă])', args: ['interval', 'criteriu', 'interval_sumă'], desc: 'Adună celulele care îndeplinesc un criteriu.' },
    SUMIFS: { cat: 'Matematică', syn: 'SUMIFS(interval_sumă, interval1, criteriu1, ...)', args: ['interval_sumă', 'interval1', 'criteriu1'], desc: 'Adună celulele care îndeplinesc mai multe criterii.' },
    SUMPRODUCT: { cat: 'Matematică', syn: 'SUMPRODUCT(matrice1, [matrice2], ...)', args: ['matrice1', 'matrice2'], desc: 'Înmulțește elementele corespunzătoare și întoarce suma.' },
    ROUND: { cat: 'Matematică', syn: 'ROUND(număr, zecimale)', args: ['număr', 'zecimale'], desc: 'Rotunjește un număr la numărul specificat de zecimale.' },
    ROUNDUP: { cat: 'Matematică', syn: 'ROUNDUP(număr, zecimale)', args: ['număr', 'zecimale'], desc: 'Rotunjește în sus (depărtat de zero).' },
    ROUNDDOWN: { cat: 'Matematică', syn: 'ROUNDDOWN(număr, zecimale)', args: ['număr', 'zecimale'], desc: 'Rotunjește în jos (către zero).' },
    INT: { cat: 'Matematică', syn: 'INT(număr)', args: ['număr'], desc: 'Partea întreagă inferioară a unui număr.' },
    ABS: { cat: 'Matematică', syn: 'ABS(număr)', args: ['număr'], desc: 'Valoarea absolută (modulul) unui număr.' },
    MOD: { cat: 'Matematică', syn: 'MOD(număr, divizor)', args: ['număr', 'divizor'], desc: 'Restul împărțirii întregi.' },
    POWER: { cat: 'Matematică', syn: 'POWER(bază, exponent)', args: ['bază', 'exponent'], desc: 'Ridică un număr la putere.' },
    SQRT: { cat: 'Matematică', syn: 'SQRT(număr)', args: ['număr'], desc: 'Rădăcina pătrată a unui număr pozitiv.' },
    PRODUCT: { cat: 'Matematică', syn: 'PRODUCT(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Înmulțește toate numerele date.' },
    RAND: { cat: 'Matematică', syn: 'RAND()', args: [], desc: 'Număr aleator între 0 și 1.' },
    RANDBETWEEN: { cat: 'Matematică', syn: 'RANDBETWEEN(minim, maxim)', args: ['minim', 'maxim'], desc: 'Număr întreg aleator între minim și maxim.' },
    PI: { cat: 'Matematică', syn: 'PI()', args: [], desc: 'Constanta matematică π (3,14159...).' },
    LOG: { cat: 'Matematică', syn: 'LOG(număr, [bază])', args: ['număr', 'bază'], desc: 'Logaritmul unui număr în baza specificată.' },
    LN: { cat: 'Matematică', syn: 'LN(număr)', args: ['număr'], desc: 'Logaritmul natural al unui număr.' },
    EXP: { cat: 'Matematică', syn: 'EXP(număr)', args: ['număr'], desc: 'e ridicat la puterea numărului.' },
    SIN: { cat: 'Matematică', syn: 'SIN(unghi)', args: ['unghi'], desc: 'Sinusul unui unghi în radiani.' },
    COS: { cat: 'Matematică', syn: 'COS(unghi)', args: ['unghi'], desc: 'Cosinusul unui unghi în radiani.' },

    // Statistică
    AVERAGE: { cat: 'Statistică', syn: 'AVERAGE(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Media aritmetică a numerelor.' },
    AVERAGEIF: { cat: 'Statistică', syn: 'AVERAGEIF(interval, criteriu, [interval_medie])', args: ['interval', 'criteriu', 'interval_medie'], desc: 'Media celulelor care îndeplinesc o condiție.' },
    COUNT: { cat: 'Statistică', syn: 'COUNT(valoare1, [valoare2], ...)', args: ['valoare1', 'valoare2'], desc: 'Numără celulele care conțin numere.' },
    COUNTA: { cat: 'Statistică', syn: 'COUNTA(valoare1, [valoare2], ...)', args: ['valoare1', 'valoare2'], desc: 'Numără toate celulele nevide.' },
    COUNTBLANK: { cat: 'Statistică', syn: 'COUNTBLANK(interval)', args: ['interval'], desc: 'Numără celulele goale dintr-un interval.' },
    COUNTIF: { cat: 'Statistică', syn: 'COUNTIF(interval, criteriu)', args: ['interval', 'criteriu'], desc: 'Numără celulele care respectă un criteriu.' },
    COUNTIFS: { cat: 'Statistică', syn: 'COUNTIFS(interval1, criteriu1, ...)', args: ['interval1', 'criteriu1'], desc: 'Numără celulele care respectă mai multe criterii.' },
    MIN: { cat: 'Statistică', syn: 'MIN(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Cel mai mic număr din listă.' },
    MAX: { cat: 'Statistică', syn: 'MAX(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Cel mai mare număr din listă.' },
    MEDIAN: { cat: 'Statistică', syn: 'MEDIAN(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Valoarea mediană a setului de numere.' },
    STDEV: { cat: 'Statistică', syn: 'STDEV(număr1, [număr2], ...)', args: ['număr1', 'număr2'], desc: 'Abaterea standard pe eșantion.' },
    LARGE: { cat: 'Statistică', syn: 'LARGE(matrice, k)', args: ['matrice', 'k'], desc: 'Al k-lea cel mai mare număr.' },
    SMALL: { cat: 'Statistică', syn: 'SMALL(matrice, k)', args: ['matrice', 'k'], desc: 'Al k-lea cel mai mic număr.' },

    // Logică
    IF: { cat: 'Logică', syn: 'IF(condiție, dacă_adevărat, [dacă_fals])', args: ['condiție', 'dacă_adevărat', 'dacă_fals'], desc: 'Verifică o condiție și întoarce o valoare pentru adevărat sau fals.' },
    IFS: { cat: 'Logică', syn: 'IFS(condiție1, val1, [condiție2, val2], ...)', args: ['condiție1', 'val1', 'condiție2', 'val2'], desc: 'Verifică pe rând mai multe condiții.' },
    IFERROR: { cat: 'Logică', syn: 'IFERROR(valoare, valoare_la_eroare)', args: ['valoare', 'valoare_la_eroare'], desc: 'Întoarce o valoare de rezervă dacă expresia dă eroare.' },
    AND: { cat: 'Logică', syn: 'AND(logic1, [logic2], ...)', args: ['logic1', 'logic2'], desc: 'TRUE dacă toate argumentele sunt adevărate.' },
    OR: { cat: 'Logică', syn: 'OR(logic1, [logic2], ...)', args: ['logic1', 'logic2'], desc: 'TRUE dacă cel puțin un argument este adevărat.' },
    NOT: { cat: 'Logică', syn: 'NOT(logic)', args: ['logic'], desc: 'Inversează valoarea logică.' },
    SWITCH: { cat: 'Logică', syn: 'SWITCH(expresie, val1, rez1, ..., [implicit])', args: ['expresie', 'val1', 'rez1', 'implicit'], desc: 'Compară o expresie cu o listă de valori.' },

    // Căutare
    VLOOKUP: { cat: 'Căutare', syn: 'VLOOKUP(căutat, tabel, index_coloană, [potrivire_aprox])', args: ['căutat', 'tabel', 'index_coloană', 'potrivire_aprox'], desc: 'Caută o valoare în prima coloană a tabelului și întoarce valoarea din coloana indicată.' },
    HLOOKUP: { cat: 'Căutare', syn: 'HLOOKUP(căutat, tabel, index_rând, [potrivire_aprox])', args: ['căutat', 'tabel', 'index_rând', 'potrivire_aprox'], desc: 'Caută pe orizontală în primul rând al tabelului.' },
    INDEX: { cat: 'Căutare', syn: 'INDEX(matrice, nr_rând, [nr_coloană])', args: ['matrice', 'nr_rând', 'nr_coloană'], desc: 'Întoarce valoarea de la poziția rând/coloană dintr-un interval.' },
    MATCH: { cat: 'Căutare', syn: 'MATCH(căutat, interval, [tip_potrivire])', args: ['căutat', 'interval', 'tip_potrivire'], desc: 'Întoarce poziția unei valori într-un interval.' },
    CHOOSE: { cat: 'Căutare', syn: 'CHOOSE(index, val1, [val2], ...)', args: ['index', 'val1', 'val2'], desc: 'Alege o valoare din listă după index.' },
    OFFSET: { cat: 'Căutare', syn: 'OFFSET(referință, rânduri, coloane, [înălțime], [lățime])', args: ['referință', 'rânduri', 'coloane'], desc: 'Referință deplasată față de o celulă de start.' },

    // Text
    CONCAT: { cat: 'Text', syn: 'CONCAT(text1, [text2], ...)', args: ['text1', 'text2'], desc: 'Unește mai multe texte într-unul singur.' },
    CONCATENATE: { cat: 'Text', syn: 'CONCATENATE(text1, [text2], ...)', args: ['text1', 'text2'], desc: 'Unește mai multe texte.' },
    LEFT: { cat: 'Text', syn: 'LEFT(text, [nr_caractere])', args: ['text', 'nr_caractere'], desc: 'Primele caractere de la începutul textului.' },
    RIGHT: { cat: 'Text', syn: 'RIGHT(text, [nr_caractere])', args: ['text', 'nr_caractere'], desc: 'Ultimele caractere de la sfârșitul textului.' },
    MID: { cat: 'Text', syn: 'MID(text, start, nr_caractere)', args: ['text', 'start', 'nr_caractere'], desc: 'Extrage un subșir din mijlocul textului.' },
    LEN: { cat: 'Text', syn: 'LEN(text)', args: ['text'], desc: 'Numărul de caractere din text.' },
    TRIM: { cat: 'Text', syn: 'TRIM(text)', args: ['text'], desc: 'Elimină spațiile de prisos din text.' },
    UPPER: { cat: 'Text', syn: 'UPPER(text)', args: ['text'], desc: 'Transformă textul în MAJUSCULE.' },
    LOWER: { cat: 'Text', syn: 'LOWER(text)', args: ['text'], desc: 'Transformă textul în minuscule.' },
    PROPER: { cat: 'Text', syn: 'PROPER(text)', args: ['text'], desc: 'Transformă prima literă a fiecărui cuvânt în majusculă.' },
    SUBSTITUTE: { cat: 'Text', syn: 'SUBSTITUTE(text, text_vechi, text_nou, [apariție])', args: ['text', 'text_vechi', 'text_nou'], desc: 'Înlocuiește un subșir în text.' },
    FIND: { cat: 'Text', syn: 'FIND(căutat, în_text, [start])', args: ['căutat', 'în_text', 'start'], desc: 'Poziția unui text (sensibil la majuscule).' },
    SEARCH: { cat: 'Text', syn: 'SEARCH(căutat, în_text, [start])', args: ['căutat', 'în_text', 'start'], desc: 'Poziția unui text (insensibil la majuscule).' },
    TEXT: { cat: 'Text', syn: 'TEXT(valoare, format)', args: ['valoare', 'format'], desc: 'Formatează un număr ca text.' },

    // Dată / Oră
    TODAY: { cat: 'Dată/Oră', syn: 'TODAY()', args: [], desc: 'Data curentă.' },
    NOW: { cat: 'Dată/Oră', syn: 'NOW()', args: [], desc: 'Data și ora curentă.' },
    DATE: { cat: 'Dată/Oră', syn: 'DATE(an, lună, zi)', args: ['an', 'lună', 'zi'], desc: 'Construiește o dată din an, lună și zi.' },
    YEAR: { cat: 'Dată/Oră', syn: 'YEAR(dată)', args: ['dată'], desc: 'Extrage anul dintr-o dată.' },
    MONTH: { cat: 'Dată/Oră', syn: 'MONTH(dată)', args: ['dată'], desc: 'Extrage luna (1–12) dintr-o dată.' },
    DAY: { cat: 'Dată/Oră', syn: 'DAY(dată)', args: ['dată'], desc: 'Extrage ziua lunii (1–31) dintr-o dată.' },
    DATEDIF: { cat: 'Dată/Oră', syn: 'DATEDIF(start, sfârșit, unitate)', args: ['start', 'sfârșit', 'unitate'], desc: 'Diferența dintre două date ("D", "M", "Y").' },
    EDATE: { cat: 'Dată/Oră', syn: 'EDATE(dată_start, luni)', args: ['dată_start', 'luni'], desc: 'Adaugă sau scade un număr de luni la o dată.' },
    NETWORKDAYS: { cat: 'Dată/Oră', syn: 'NETWORKDAYS(start, sfârșit, [sărbători])', args: ['start', 'sfârșit', 'sărbători'], desc: 'Numărul de zile lucrătoare între două date.' },

    // Financiar
    PMT: { cat: 'Financiar', syn: 'PMT(rată, perioade, valoare_prezentă, [fv], [tip])', args: ['rată', 'perioade', 'valoare_prezentă'], desc: 'Rata periodică a unui împrumut.' },
    PV: { cat: 'Financiar', syn: 'PV(rată, perioade, pmt)', args: ['rată', 'perioade', 'pmt'], desc: 'Valoarea prezentă a unei investiții.' },
    FV: { cat: 'Financiar', syn: 'FV(rată, perioade, pmt, [pv], [tip])', args: ['rată', 'perioade', 'pmt'], desc: 'Valoarea viitoare a unei investiții.' },
    NPV: { cat: 'Financiar', syn: 'NPV(rată, val1, [val2], ...)', args: ['rată', 'val1', 'val2'], desc: 'Valoarea actualizată netă.' },
    IRR: { cat: 'Financiar', syn: 'IRR(valori, [estimare])', args: ['valori', 'estimare'], desc: 'Rata internă de rentabilitate.' },

    // Informații
    ISBLANK: { cat: 'Informații', syn: 'ISBLANK(valoare)', args: ['valoare'], desc: 'TRUE dacă celula este goală.' },
    ISNUMBER: { cat: 'Informații', syn: 'ISNUMBER(valoare)', args: ['valoare'], desc: 'TRUE dacă valoarea este număr.' },
    ISTEXT: { cat: 'Informații', syn: 'ISTEXT(valoare)', args: ['valoare'], desc: 'TRUE dacă valoarea este text.' },
    ISERROR: { cat: 'Informații', syn: 'ISERROR(valoare)', args: ['valoare'], desc: 'TRUE dacă expresia produce o eroare.' },
    ISNA: { cat: 'Informații', syn: 'ISNA(valoare)', args: ['valoare'], desc: 'TRUE dacă eroarea este #N/A.' },
  };

  function getAllFunctions(hf) {
    const names = hf ? hf.getRegisteredFunctionNames('enGB') : Object.keys(CATALOG);
    return names.slice().sort().map(name => {
      const info = CATALOG[name];
      return info
        ? { name, ...info }
        : { name, cat: 'Altele', syn: name + '(...)', args: ['...'], desc: 'Funcție compatibilă Excel: ' + name };
    });
  }

  // Analizează textul până la cursor și identifică fie prefixul de funcție tastat, fie funcția activă + indexul argumentului
  function getFormulaContext(text, cursorPos) {
    const s = String(text ?? '');
    if (!s.startsWith('=')) return null;
    const pos = Math.max(1, Math.min(cursorPos ?? s.length, s.length));
    const before = s.slice(0, pos);

    // Verifică dacă suntem într-un șir de caractere
    let inQuote = false;
    for (let i = 1; i < before.length; i++) {
      if (before[i] === '"') inQuote = !inQuote;
    }
    if (inQuote) return null;

    // 1. Scrie numele unei funcții chiar la cursor (ex: "=SU" sau "=A1+AV")
    const fm = /([A-Za-z_][A-Za-z0-9_.]*)$/.exec(before);
    const prefix = fm ? fm[1].toUpperCase() : '';
    const prefixStart = fm ? pos - fm[1].length : pos;

    // 2. Găsește funcția deschisă care înconjoară cursorul
    const stack = [];
    let q = false;
    for (let i = 1; i < before.length; i++) {
      const ch = before[i];
      if (ch === '"') { q = !q; continue; }
      if (q) continue;
      if (ch === '(') {
        const prev = before.slice(0, i);
        const fnMatch = /([A-Za-z_][A-Za-z0-9_.]*)$/.exec(prev);
        stack.push({ name: fnMatch ? fnMatch[1].toUpperCase() : null, argIdx: 0 });
      } else if (ch === ')' && stack.length) {
        stack.pop();
      } else if ((ch === ',' || ch === ';') && stack.length) {
        stack[stack.length - 1].argIdx++;
      }
    }

    const activeCall = stack.slice().reverse().find(x => x.name) || null;
    return {
      prefix,
      prefixStart,
      activeCall,
      expectingRef: /[=+\-*/(,;:<>^&\s]$/.test(before),
    };
  }

  return {
    CATALOG,
    getAllFunctions,
    getFormulaContext,
  };
});
