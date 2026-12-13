![Mozaic](docs/mozaic-cover.png)

# Mozaic · Peste 100 de aplicații și o fabrică de aplicații cu AI

**[English](docs/ENGLISH.md) · [Galerie](docs/GALERIE.md) · [Catalog complet](docs/CATALOG.md) · [Instalare](#instalare)**

Mozaic este un mediu personal în limba română, găzduit pe serverul tău. Îl deschizi din browser, pe telefon sau pe calculator. Pe ecranul de start vezi următoarea întâlnire, cât mai ai din buget și ce aplicație construiește AI-ul pentru tine.

**Primești zeci de aplicații gratuite, fără să ai nevoie de o cheie AI pentru a începe.** Dacă îți lipsește una, descrie-o în română. Cu o cheie API proprie poți folosi și modele cu plan gratuit ca să creezi alte aplicații, în limitele furnizorului.

<p align="center">
<a href="docs/imagini/start.jpg"><img width="32%" src="docs/imagini/start.jpg" alt="Start cu plăci live pentru calendar, sarcini, buget și proiecte"></a>
<a href="docs/imagini/asistent.jpg"><img width="32%" src="docs/imagini/asistent.jpg" alt="Asistentul și comenzile pentru aplicații, fișiere și agendă"></a>
<a href="docs/imagini/fabrica.jpg"><img width="32%" src="docs/imagini/fabrica.jpg" alt="Fabrica și etapele proiectelor demonstrative"></a>
</p>

*Start · Asistent · Fabrica* — apasă pe o captură pentru a o vedea la dimensiunea originală.

## De la idee la o aplicație pe telefon

> Creează un catalog pentru atelierul meu de ceramică. Vreau fotografii, prețuri și filtre după culoare. Arată ce piese sunt rezervate.

1. Deschizi **Asistent**, alegi un furnizor compatibil și adaugi cheia pe serverul tău. În **Tester chei LLM** poți verifica ce modele răspund și cum se descurcă la probe de cod.
2. În **Fabrica → nouă**, descrii aplicația. Fabrica împarte cererea în etape și pregătește teste pentru fiecare.
3. Urmărești cum scrie codul, îl rulează în Chromium și încearcă să repare erorile. Progresul rămâne pe disc. Unele proiecte vor avea nevoie de ajutorul tău.
4. Încerci ciorna, verifici rezultatul și decizi dacă o publici în propriul Mozaic. O poți fixa pe Start alături de aplicațiile incluse.

[Google AI Studio](https://ai.google.dev/gemini-api/docs/pricing) oferă acces gratuit pentru anumite modele. Verifică limitele și facturarea înainte să pornești un proiect. O singură aplicație poate necesita multe cereri. Cheile, creditele și găzduirea nu sunt incluse. Modelele externe primesc conținutul necesar cererii tale.

## Ce poți face într-o zi cu Mozaic

| Când vrei să… | Încearcă |
| --- | --- |
| Transformi o idee spusă în mers în sarcini | **Voce** transcrie înregistrarea. Cu AI poți extrage un rezumat și sarcini pentru agendă. |
| Pregătești o ofertă | Adaugi clientul în **Clienți**, alegi un șablon în **Documente** și salvezi oferta ca PDF. În **Tabel** verifici costurile și exporți în XLSX. |
| Împarți costurile unei excursii | În **Împarte** notezi cine a plătit și vezi cine mai are de achitat. **Buget** îți arată cheltuielile pe categorii. |
| Găsești ceva pe server | Cauți în documente, verifici fotografiile duplicate, convertești fișiere sau recuperezi o versiune din **Coș**. |
| Încerci o idee creativă | Compui un ritm în **Beat**, cânți la **Pian**, desenezi sau explorezi simulatorul din **Atelier CNC**. |
| Descoperi proiecte și urmărești serverul | **Forja** adună proiecte publice. **Stup** arată dispozitivele conectate. **Centru de comandă** afișează resursele disponibile. |
| Lucrezi pe un ecran mare | În **Birou** așezi două ferestre alături. Panoul **Azi** îți sugerează ce sarcină încape până la următoarea întâlnire. |

<p align="center">
<a href="docs/imagini/clienti.jpg"><img width="32%" src="docs/imagini/clienti.jpg" alt="Lista de clienți și stadiul ofertelor"></a>
<a href="docs/imagini/buget.jpg"><img width="32%" src="docs/imagini/buget.jpg" alt="Cheltuielile lunii pe categorii"></a>
<a href="docs/imagini/cnc.jpg"><img width="32%" src="docs/imagini/cnc.jpg" alt="Simulare 3D în Atelier CNC"></a>
</p>

*Clienți · Buget · Atelier CNC* — [vezi toate cele 18 capturi](docs/GALERIE.md).

## Ce primești la instalare

Catalogul de administrator conține **106 intrări**, dintre care două sunt scurtături către servicii separate. Unele deschid suite întregi. Aplicațiile create ulterior, documentele, istoricul și cheile tale sunt păstrate separat de cod.

- **Fără cheie AI** poți începe cu agenda, fișierele, bugetul, clienții, foile de calcul, muzica și jocurile.
- **Cu internet** poți consulta vremea, știrile, cursurile valutare, zborurile și lansările spațiale. Unele instrumente vocale descarcă modele la prima utilizare.
- **Cu servicii suplimentare** poți conecta modele locale, un editor de cod, Wikipedia offline sau Sculta pentru Atelier 3D. Administrarea gazdei necesită o configurare separată.

## Instalare

Ai nevoie de Linux x86-64, Docker Compose v2 sau mai nou, Git și OpenSSL. Prima construire descarcă inclusiv Chromium, FFmpeg și instrumentele pentru voce. Rezervă câțiva GB de spațiu liber.

```sh
git clone https://github.com/felixutzu/Mozaic.git
cd Mozaic
sh init.sh
docker compose up --build -d
```

Deschide [https://localhost:8443](https://localhost:8443) pe calculatorul care rulează Docker. Verifică adresa locală înainte să accepți certificatul autosemnat. Utilizatorul este `admin`. Parola generată se află în fișierul local `.env`.

**Pentru telefon**, folosește o conexiune privată către server și HTTPS. Configurația implicită ascultă doar local. Mozaic include terminal, proxy și acces la fișiere. Citește [recomandările de securitate](SECURITY.md) înainte de a configura accesul la distanță.

Poți opri și relua instanța cu `docker compose stop` și `docker compose start`. Păstrează copii de siguranță pentru ambele volume, `files` și `state`, și protejează separat parola.

[Verificarea instalării](docs/ENGLISH.md#verify-the-preview) · [Contribuții](CONTRIBUTING.md) · [Planuri](docs/ROADMAP.md) · [GPL-3.0-only](LICENSE) · [Componente externe](THIRD_PARTY.md)
