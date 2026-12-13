---
nume: Jocuri
descriere: Cum faci jocuri distractive pentru telefon (canvas, control tactil, scor, niveluri). Încarcă-l când utilizatorul cere un joc.
---
# Jocuri pentru telefon

- Încarcă și skill-ul „aplicatii” pentru stil și structură.
- Jocuri de acțiune: `<canvas>` pe tot ecranul, scalat la `devicePixelRatio`, buclă cu `requestAnimationFrame` și pas de timp (`dt`) ca viteza să nu depindă de ecran.
- Jocuri de logică/cărți/memorie: DOM simplu cu grilă CSS, nu canvas.
- Control tactil: atingere, glisare (pointer events: `pointerdown/move/up`), butoane mari pe ecran dacă trebuie. Tastatura ca bonus pe PC.
- Ecrane: start (titlu + „Joacă”), joc, sfârșit (scor + „Încă o dată”). Pauză automată la `visibilitychange`.
- Scor maxim salvat în `localStorage`. Arată „record nou!” când e cazul.
- Dificultate care crește treptat; primele 10 secunde trebuie să fie ușoare.
- Feedback: animații, „shake” la greșeală, vibrație scurtă (`navigator.vibrate?.(20)`), sunete opționale cu WebAudio (oscilator scurt), cu buton de sunet pornit/oprit.
- Culori vii pe fundal întunecat, forme simple, emoji pentru personaje dacă ajută.
- Testează logica de coliziune și de câștig/pierdere în minte înainte de trimitere.
