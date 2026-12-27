# START — jak wrócić do pracy na nowym komputerze

Ostatnia aktualizacja: 2026-12-27 (wspólna Tablica dla Adama i Oliwiera). Autor notatek: Claude (sesja 21–22 września 2026).

## 1. Nowy komputer w 10 minut

1. Zainstaluj Git: https://git-scm.com/download/win (albo `winget install Git.Git`).
2. Sklonuj repo na Pulpit:
   ```
   cd %USERPROFILE%\Desktop
   git clone https://github.com/AdamKond/sztab-scanova.git "Sztab Scanova"
   ```
3. Otwórz folder `Sztab Scanova` w VS Code, uruchom Claude'a i napisz: **„czytaj docs/START.md i uruchom skrypt setup"**.
   Skrypt `scripts/setup-nowy-komputer.ps1` sam: instaluje GitHub CLI i Node, klonuje pozostałe repozytoria
   (strona, Serce Mamy, AI Recepcjonista), pobiera klucze z Vercela do `.env.local`, instaluje zależności
   i przywraca pamięć Claude'a z `docs/pamiec/`. Dwa kroki wymagają Twojego kliknięcia w przeglądarce:
   `gh auth login` i `vercel login` — skrypt pokaże kod/link.
4. Sprawdzenie: `npm run dev` → http://localhost:3000 → logujesz się jak na produkcji.

## 2. Co to jest i gdzie co leży

| Repo (GitHub: AdamKond) | Folder na Pulpicie | Co | Deploy |
|---|---|---|---|
| `sztab-scanova` | Sztab Scanova | CRM sprzedaży: 4 ekrany (Dziś / Rozmowy / Klienci / Baza) | https://sztab-scanova.vercel.app — `npx vercel --prod` z folderu (repo NIE jest połączone z Vercelem przez Git) |
| `scanova-tech` | Scanova Strona | strona scanova.tech + **kalkulator** (`kalkulator.html`) | Vercel, projekt `scanova-tech`; auto-deploy z `main` bywa niepewny → `npx vercel --prod` |
| `scanova-nfc-loyalty` | (nie sklonowane) | aplikacja Scanovy (panel, karty Wallet) — źródło mechaniki produktu | produkcja Scanovy |
| `SERCEMAMY` | Serce Mamy | strona stowarzyszenia | Vercel |
| `ai-recepcjonista` | AI Recepcjonista | telefoniczny recepcjonista (ElevenLabs) dla Serce Mamy | Vercel `ai-recepcjonista-backend` |

Vercel: zespół `absolusq-8712s-projects`. Supabase Sztabu: osobny projekt, migracje 001–005 uruchamia się
ręcznie w SQL Editorze (wszystkie są już uruchomione na produkcji). Klucze: `npx vercel env pull .env.local`.

## 3. Stan Sztabu (2026-09-27)

- **Zimny DM od 2026-10-21: jeden tekst dla wszystkich** (`COLD_DM` w `lib/crm/dm-copy.ts`), bez personalizacji
  per nisza. Hook = opinie w Google (nawet 200 miesięcznie), słowo kluczowe dla ManyChata: „KARTA”.
- Przebudowa 2026-09-21: 18 ekranów → 4. Teksty DM: `lib/crm/dm-copy.ts`. Kroki rozmowy: `lib/crm/steps.ts`.
  Kolejka DM i etapy lokalu: `lib/crm/blitz.ts`. Mutacje: `lib/crm/actions.ts`.
- **Baza: 732 lokale** (Lublin ~280, Rzeszów ~95, Kielce ~79, Radom ~66, Zamość, Biała Podlaska, Puławy,
  Chełm, Biłgoraj, mniejsze miasta), ~500 z własnym pierwszym zdaniem („HOOK:” w `dm_text`) — od 2026-10-21
  te hooki NIE wchodzą już do DM-a (zostają jako notatka o lokalu), bo wszyscy dostają jeden wspólny tekst.
  Partia z 2026-10-05: `docs/research-2026-10/leady-2026-10-05.txt` (30 zaimportowanych, kampania `baza-2026-10`,
  + 20 potwierdzonych w sekcji REZERWA do następnej partii, 3 DO DECYZJI, + NIEPEWNE).
  Wysłane DM-y na 22.09: 2 (Rykowisko, Canotto). Reszta czeka.
- Kontakty e-mail/telefon: `docs/research-2026-09/kontakty.csv` (126 lokali; 51 e-maili i 74 telefony
  potwierdzone na stronach źródłowych — kolumny `*_status`). Szablony maili: `docs/mail-zimny.md`.
- ~120 lokali „NIEPEWNE” (nazwy bez potwierdzonego Instagrama): sekcje `### NIEPEWNE` w
  `docs/research-2026-09/*.txt` i `runda-2/`. Do domknięcia w sesji ze świeżym limitem WebSearch.
- Cennik (ze strony, od 2026-11-04): **Start 99 zł netto** (1 lokal, 4 kampanie/mies., opinie Google) i **Rozwój 199 zł netto** (kilka lokali, dwie karty, 8 kampanii, grafiki pod lokal); bez limitu klientów, faktura bez karty;
  /mies. za lokal, bez umowy, wdrożenie do 3 dni, stojak i karty w cenie. **Od 2026-10-13: pierwsze 14 dni za darmo**
  (decyzja Adama; DM-y, maile, tablica i Sztab już tak mówią; strona scanova.tech nadal ma „30 dni”, repo `scanova-tech`
  nie jest sklonowane na Macu, do poprawienia osobno).
- Kalkulator: https://scanova.tech/kalkulator (presety branżowe z raportów, `?film=1` do nagrania,
  `?b=pizzeria`, `?g=&r=&m=&plan=` z liczbami lokalu). Model: karta u 30% gości, wracają o 15/25/40% częściej,
  nagrody liczone dla wszystkich z kartą, ~3,3 opinii na 100 wizyt (sufit 200).
- Tablica do filmiku: `docs/tablica-scanovy.html` — od 2026-10-08 pod **minutowy filmik** (5 plansz do czerwonej
  kreski, niżej kalkulator na spotkanie; `F` = tryb filmowy, `?x=&y=&z=` = liczby z panelu do planszy „Dowód”).
  Tekst: `docs/filmik-1min.md` (stary 3-minutowy: `docs/filmik-tekst.md`). Plan dnia: `docs/plan-2026-09-21.md`.
- **Montaż rolki (HyperFrames, 2026-10-14):** `videos/README.md` — 3 wersje 9:16 z nagrania Adama, pipeline
  nagranie → kadry → transkrypcja → build → render. Nagrania i rendery poza gitem.
- **ManyChat (decyzja 2026-10-12: podłączamy)**: plan i instrukcja klik-po-kliku w `docs/manychat-plan.md`;
  webhook `POST /api/inbound/ig-reply` działa, token `INBOUND_WEBHOOK_SECRET` wygenerowany na nowo 2026-10-12
  (na Vercelu jako sensitive, kopia tylko w `.env.local` na Macu); test `sh scripts/test-ig-reply.sh <handle>`.
- **Strona do zimnych maili: https://scanova.tech/restauracje** (2026-10-29; repo `scanova-tech`, `restauracje.html` = kopia `/film`
  pod odbiorcę z maila; parametry `?l=Nazwa&b=pizzeria&t=restauracja`). Mail HTML do wklejenia w Gmaila: `mail-restauracje.html`
  (https://scanova.tech/mail-restauracje), tekst = `docs/mail-zimny.md` wariant C. Deploy: commit tylko tych plików + push na `main`
  (w klonie strony na Macu bywają cudze niezacommitowane zmiany; nie robić wtedy `npx vercel --prod` z całego drzewa).
- **Podstrona z filmikiem dla leadów: https://scanova.tech/film** (repo `scanova-tech`, `film.html`; klon przez SSH; deploy `npx vercel --prod`
  w klonie strony). Od 2026-10-15 „Umów spotkanie” = modal z lejkiem (rodzaj lokalu, lokale, klientów dziennie, termin, pora,
  kontakt) → lead na scanova.support@gmail.com przez formsubmit (jak lejek na stronie). Zaproszenie Google Meet Adam wysyła ręcznie
  z kalendarza; docelowo link do Harmonogramu spotkań Google (kroki w manychat-plan.md). Strona jest mobile-first, bez emotek.
- **Maile — WSTRZYMANE 2026-11-23 na polecenie Adama** (`ustaw-maile.ts --pauza`; cron dalej czyta skrzynki, nie wysyła; wznowienie: `--start`).
  Automatyczna zimna wysyłka działała na produkcji od 2026-11-22: ekran `/maile`, cron co 15 min (dni robocze 8–16),
  3-krokowa sekwencja, odpowiedzi trafiają do Rozmów. Wariant „oferta” = mail HTML Adama z 2026-11-21 (`lib/crm/mail/templates/`),
  skrzynka absolusq@gmail.com (limit 40/dzień), rozgrzewka od 2026-11-23 (20/dzień, +10). 1441 adresów w kolejce (kampania mail-2026-11).
  Wszystko w `docs/maile-system.md`. Żeby dojść do 150/dzień, potrzebne 3 kolejne skrzynki w `MAIL_ACCOUNTS` (hasła aplikacji).
  Ustawienia z terminala: `npx tsx scripts/ustaw-maile.ts --pauza|--start|--wariant=…`; test: `npx tsx scripts/test-mail.ts adres`.
  Skrypty: `scripts/apify-gmaps-leady.ts` (Google Maps + e-maile), `scripts/znajdz-maile.ts` (e-maile ze stron), `scripts/import-maile.ts`.
- Integracja Instagram przez API Mety (alternatywa bez abonamentu): kod gotowy (`app/api/meta/instagram`, `lib/meta/*`),
  webhook `POST /api/inbound/ig-reply` (token `INBOUND_WEBHOOK_SECRET`). Na Vercelu jest `META_VERIFY_TOKEN`;
  **brakuje**: `META_APP_SECRET`, `META_IG_ACCESS_TOKEN`, `META_IG_USER_ID`, `META_AUTO_REPLY=1`, `NEXT_PUBLIC_FILM_URL`.
  Wymaga aplikacji w developers.facebook.com (Instagram API with Instagram Login) i App Review. Odłożone.

## 3a. Przebudowa 2026-12-10: Sztab ma pozyskiwać klientów (cel: 2 płacących do 30.12)

Decyzja Adama: outreach spersonalizowany pod KAŻDY lokal, trzy kanały naraz, wszystko przygotowane. Plan dnia i liczby:
`docs/materialy/08-plan-dwoch-klientow-do-30-grudnia.md`, skrypty rozmów: `docs/materialy/07-skrypty-sprzedazowe.md` (oba widoczne w Sztabie → Materiały).

- **Pierwsze zdanie pod lokal (OPENER)** żyje w `crm_mail_queue.note` jako linia `OPENER: …` (bez migracji; konwencja jak `HOOK:` w Bazie DM).
  Czyta je `lib/crm/outreach/opener.ts`; mail #1, oferta HTML, DM, skrypt telefonu i odprawa używają go automatycznie. Brak openera = zdanie awaryjne z niszy.
  Zdania napisane 10.12 przez agentów z faktów ze stron lokali (`docs/research-2026-12/`, 480 lokali o najwyższym priorytecie); import: `npx tsx scripts/import-openery.ts docs/research-2026-12/openery --wykonaj`.
  Kolejne: `scripts/personalizuj.ts` (Claude API, wymaga `ANTHROPIC_API_KEY`) albo nowa partia agentów wg `docs/research-2026-12/README.md`. Poprawka ręczna: klik w zdanie na ekranie Telefony.
- **Mail #1 = wariant „pytanie”** (ustawione 10.12): krótki osobisty tekst, opener, liczby z banku (80 opinii w pierwszy miesiąc, co trzeci gość wrócił), bez linku.
  Wariant „oferta” (HTML Adama) został w ustawieniach i też dostaje opener + nazwę lokalu. **Wysyłka nadal WSTRZYMANA** (od 23.11) — włączenie to przycisk na ekranie Maile; decyzja Adama.
- **Kolejność wysyłki** = `lib/crm/outreach/score.ts`: okolice Lublina → region → Kraków/Warszawa, pizzerie/kawiarnie/burgery pierwsze, własny opener +15. Sieci, hotele, sale weselne wykluczone (`scripts/wyklucz.ts`: 48 wierszy `wstrzymany`, linia `WYKLUCZONY:` w notatce).
- **Telefony** (`/telefony`, sekcja 2 na Dziś): 1243 numery przeniesione z notatek OSM i stron do `phone` (`scripts/uzupelnij-telefony.ts`). Kolejka: umówione → lokale 2–10 dni po mailu bez odpowiedzi → po całej sekwencji → okolice Lublina bez maila.
  Skrypt rozmowy pod lokal (nawiązuje do maila i openera), wynik jednym kliknięciem = linia `TEL: data | wynik | kto | due=… | notatka` w notatce. „Zainteresowany” → rozmowa w Rozmowach (źródło telefon), „Nie chce” → wypisany także z maili, „Oddzwonić” wraca w podanym dniu, 3× nie odbiera = koniec.
- **DM** znowu zaczyna się zdaniem pod lokal (`HOOK:` z Bazy, 494 lokale; reszta zdanie z niszy). Lokal, który dostał już mail (79 wspólnych, łączenie po nazwie+mieście / Instagramie w `lib/crm/outreach/sequence.ts`), dostaje krótszy DM „wysłałem Wam we wtorek maila…”.
- **Odpowiedzi mailowe** w karcie rozmowy (`repliesFor("mail")`, forma Państwo, dwa terminy, cennik 99/199); stare DM-owe ceny 250/339 usunięte.
- **Odprawa** `GET /api/cron/odprawa` (cron 7:30 dni robocze, `vercel.json`): mail do `STAFF_EMAILS` (albo `BRIEF_TO`) z rozmowami, telefonami, DM-ami i stanem maili. Treść: `lib/crm/outreach/brief.ts`.
- Testy: `tests/outreach.test.ts` (+ zaktualizowane blitz/mail). Deploy: push na `main` (10.12 zrobiony).

## 3b. Tablica (2026-12-27): wspólne miejsce Adama i Oliwiera

Ekran `/tablica` (druga pozycja w nawigacji). Obie osoby edytują wszystko; strona co 20 s dociąga zmiany drugiej osoby
(`components/tablica/LiveRefresh.tsx`, pauza, gdy ktoś pisze w polu). Bez nowej migracji — tabele z 002/003, dotąd nieużywane:
- **Plan i ustalenia** = `crm_notes` (markdown, kolejność ↑↓, „kto zmienił, kiedy”) + **Cele** = `sales_goals` z postępem z systemu
  (płacący, piloty, demo i kontakty z decydentem z historii etapów w oknie celu). Aktywny cel zasila pierwszy kafelek na Dziś (`activeGoal`).
- **Zadania** = `crm_tasks`: kolumny Adam / Oliwier / wspólne, odhaczanie, termin, „ważne”; otwarte zadania osoby pokazują się na Dziś.
- **Treści** = `crm_content`: tablica pomysł → zaakceptowane → do nagrania → nagrane → opublikowane; karta z kanałem, datą, scenariuszem, wyświetleniami i zapytaniami.
- **Spotkania**: przycisk „Nowe spotkanie” tworzy notatkę „Spotkanie DD.MM.RRRR” z tabelą liczb z systemu (klienci, rozmowy, maile, DM-y,
  telefony, zadania) i sekcjami decyzje/zadania (`lib/crm/board/meeting.ts`); protokoły rozpoznawane po tytule (`isMeetingNote`).
- Osoby: `lib/crm/board/people.ts` (e-maile → Adam/Oliwier). Akcje: `lib/crm/board/actions.ts`. Zasiew: `scripts/zasiej-tablice.ts`
  (27.12: cel „2 płacących klientów do 31.01.2027”, notatka „Plan na styczeń 2027”, 6 zadań startowych).

## 4. Co jest do zrobienia (po stronie Adama)

0. **(10.12) Włączyć wysyłkę maili** (Maile → „Włącz wysyłkę”), dodać drugą skrzynkę do `MAIL_ACCOUNTS` (40/dzień na skrzynkę), poprosić Kago i MusiSushi o dwa polecenia (materiał 07, pkt 4). Codziennie: Dziś → odpowiedzi → 10 telefonów → 30 DM-ów (materiał 08).
1. **Nagrać filmik** (2–3 min wg `docs/filmik-scenariusz.md` / tablicy) → link jako `NEXT_PUBLIC_FILM_URL`
   na Vercelu (`npx vercel env add NEXT_PUBLIC_FILM_URL production`) → odpowiedź „Odpisał → filmik” i bot mają link.
2. Wysyłać DM-y: Sztab → Dziś → filtr miasta → „Wyślij DM” (kopiuje tekst, otwiera profil, odhacza). 30/dzień/konto.
3. Maile: skonfigurować skrzynki i uruchomić migrację 006 wg `docs/maile-system.md`; cron wysyła sam (150/dzień po rozgrzewce).
4. Meta/bot — gdy będzie czas: konto IG firmowe → aplikacja Meta → 3 klucze → App Review.

## 5. Skrypty, które się przydają

| Komenda | Co robi |
|---|---|
| `npx tsx scripts/import-leady-baza.ts <plik-lub-katalog> --wykonaj` | import lokali do Bazy (format `@handle \| Nazwa \| Miasto \| nisza \| obs \| hook`; bez `--wykonaj` = dry-run) |
| `npx tsx scripts/popraw-hooki.ts <plik> --wykonaj` | nadpisuje nazwę/miasto/hook po handle (pomija wysłane) |
| `npx tsx scripts/duplikaty-bazy.ts` | raport duplikatów w Bazie: ten sam @handle, ta sama nazwa, ten sam szyld w mieście (tylko czyta) |
| `npx tsx scripts/zbadaj-strony.ts` | czyta strony lokali z kolejki maili → `docs/research-2026-12/fakty-strony.json` (fakty do pierwszych zdań) |
| `npx tsx scripts/import-openery.ts <plik|katalog> --wykonaj` | wgrywa pierwsze zdania `{id, opener}` do notatek (walidacja: długość, polskie znaki, bez liczb opinii) |
| `npx tsx scripts/personalizuj.ts --limit=200 --wykonaj` | pisze pierwsze zdania przez Claude API (`ANTHROPIC_API_KEY`) |
| `npx tsx scripts/uzupelnij-telefony.ts --wykonaj` | numery z notatek OSM i stron → kolumna `phone` (kolejka Telefonów) |
| `npx tsx scripts/wyklucz.ts --wykonaj` | sieci/hotele/sale weselne → `wstrzymany` + `WYKLUCZONY:` |
| `npx tsx scripts/import-maile.ts <plik> --wykonaj` | import adresów do kolejki Maili (dry-run bez `--wykonaj`; `--zrodlo=gmaps|strona|csv`) |
| `npx tsx scripts/apify-gmaps-leady.ts "Miasto"` | Google Maps przez Apify → CSV lokali z e-mailami (+ `-bez-maila.csv` do `znajdz-maile.ts`) |
| `npx tsx scripts/znajdz-maile.ts <plik.csv>` | szuka e-maili na stronach lokali (kolumna www) |
| `npx tsx scripts/create-user.ts <email> <hasło>` | nowe konto do Sztabu (+ dopisać do `STAFF_EMAILS`/`STAFF_USER_IDS` na Vercelu) |
| `/api/health` | stan bazy i migracji |
| `/api/export/{rozmowy,aktywnosci,historia,baza}` | eksport CSV (po zalogowaniu) |

## 6. Pułapki (żeby nie tracić czasu drugi raz)

- Subagenty dzielą limit **200 wyszukiwań WebSearch na sesję** — research dzielić na mniejsze agenty, a gdy limit padnie,
  agenci pracują przez WebFetch (restaurantguru.com, lublininfo sitemap, Glovo). Instagram, Pyszne, Wolt blokują fetch.
- **Instagram przekierowuje każde anonimowe wejście do logowania** (także nieistniejące profile) — istnienia
  handle'i nie da się sprawdzić fetchem. **Działa za to WebSearch `site:instagram.com <handle> <miasto>`** — tytuł
  wyniku „Nazwa (@handle) • Instagram” z liczbą obserwujących potwierdza profil (tak zweryfikowano partię 2026-10-05).
  Drugie źródło: `curl` strony własnej lokalu i grep `instagram.com/`. Bezpiecznik w Sztabie: „Wyślij DM” otwiera profil; nieistniejący → „Usuń”.
- Agenci Opus czasem piszą hooki **bez polskich znaków** — sprawdzać (`[ąćęłńóśźż]`) i poprawiać `popraw-hooki.ts`
  (mniej krytyczne od 2026-10-21: hook nie trafia już do treści DM-a).
- Kopiowanie do schowka w Sztabie musi być synchroniczne PRZED `window.open` (nowa karta zabiera fokus).
- Cache Vercela dla strony: po pushu sprawdzić, czy nowa wersja jest na żywo; jeśli nie — `npx vercel --prod`.
- PowerShell w narzędziu: kasowanie plików ze skryptu `.ps1` (inline `Remove-Item` bywa blokowane);
  wieloliniowy commit → `git commit -F plik`; `Get-Content -Encoding utf8`; skrypty `tsx` uruchamiać z folderu projektu.
- W wysyłce DM: pierwsza wiadomość bez linku, maks. 30–40 dziennie z konta, follow-up po 3 dniach (Sztab robi to sam).
