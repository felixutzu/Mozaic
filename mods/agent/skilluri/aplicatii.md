---
nume: Aplicații frumoase
descriere: Ghid de design și calitate pentru orice aplicație, unealtă sau tracker creat cu creeaza_aplicatie. Încarcă-l ÎNAINTE să scrii codul.
---
# Cum construiești o aplicație Mozaic bună

## Înainte de cod
- Înțelege ce vrea utilizatorul să FACĂ cu aplicația, în 1–2 propoziții. Dacă cererea e vagă, alege varianta cea mai utilă și mergi mai departe (nu pune întrebări inutile).
- Gândește 3–5 funcții de bază, bine făcute, nu 15 pe jumătate.

## Structură
- Un singur fișier HTML: `<!doctype html>`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">`, `<title>`.
- CSS în `<style>`, JS în `<script>` la final. Fără framework-uri grele; JS simplu, modern.
- Datele se țin în `localStorage` (se salvează automat pe server). Folosește o singură cheie JSON, ex. `localStorage.setItem('app', JSON.stringify(state))`, și o funcție `save()` apelată după fiecare schimbare.
- Interfața se redesenează dintr-o funcție `render()` pornind din `state`.

## Design (stil Mozaic)
- Temă întunecată: fundal `#0b0b0f`–`#121218`, carduri `#1b1b22`, text `#f2f2f5`, text secundar `#9a9aa8`.
- O singură culoare de accent (aceeași cu culoarea plăcii), folosită pentru acțiunea principală și progres.
- Variabile CSS: `--bg, --card, --fg, --sub, --accent`. Colțuri 14–18px, spațiere generoasă (16–20px), umbre fine.
- Font: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Titlu 24–28px greutate 700, text 16px.
- Atingeri mari: butoane min 48px înălțime, spațiu între ele. Acțiunea principală jos, la îndemâna degetului mare.
- Animații scurte (150–250ms) la apăsare (`transform: scale(.97)`) și la apariția elementelor.
- Stări goale prietenoase („Nicio înregistrare încă — apasă + ca să începi”), nu ecrane albe.
- Fără scroll orizontal; totul încape pe lățimea de 360–430px, dar arată bine și pe tabletă (max-width ~640px, centrat).
- Respectă `env(safe-area-inset-bottom)` pentru bara de jos.

## Calitate
- Validează intrările (numere, câmpuri goale) cu mesaje clare în română.
- Confirmă acțiunile distructive (ștergere, resetare) cu `confirm()`.
- Datele: include o funcție de export (copiere JSON sau descărcare .json) dacă aplicația ține evidențe.
- Date și ore în format românesc (`toLocaleDateString('ro-RO')`).
- Verifică mental codul înainte de trimitere: fiecare id folosit în JS există în HTML, nu sunt erori de sintaxă, `render()` e apelat la pornire.

## Flux de lucru (obligatoriu)
1. `plan` cu pașii (ex.: structură, logică, aspect, testare).
2. `creeaza_aplicatie` cu HTML-ul complet.
3. `verifica_aplicatie` — citește raportul și privește captura.
4. Dacă sunt erori, pagină goală, scroll orizontal, butoane mici sau arată rău: repară cu `editeaza_aplicatie` (înlocuiri mici, exacte) și verifică din nou. Cel mult 3 runde.
5. Pentru modificări cerute ulterior: `citeste_aplicatie` → `editeaza_aplicatie` → `verifica_aplicatie`.

## După creare
Spune pe scurt ce face, ce ai verificat și propune 2–3 îmbunătățiri concrete pe care le poți face.
