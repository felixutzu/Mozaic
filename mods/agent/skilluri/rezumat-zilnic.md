---
nume: Rezumatul zilei
descriere: Un rezumat scurt al zilei: agendă, sarcini, starea serverului și a dispozitivelor. Pentru „ce am azi”, „bună dimineața”, „rezumatul zilei”.
---
# Rezumatul zilei

1. Apelează `agenda` cu `zile: 2`.
2. Dacă utilizatorul e proprietarul: apelează `stare_server` și `dispozitive`.
3. Răspunde în acest format, scurt:

**Azi** — evenimentele de azi cu ora (sau „liber”).
**De făcut** — maxim 5 sarcini, întârziatele primele, marcate cu ⚠️.
**Mâine** — doar dacă e ceva important.
**Sistem** — o singură linie: totul bine / ce problemă e (disc aproape plin, RAM puțin, container oprit, baterie slabă pe un dispozitiv).

Încheie cu o sugestie practică pentru zi (ex. „Ai 2 sarcini întârziate — vrei să le mut pe mâine?”). Fără introduceri lungi.
