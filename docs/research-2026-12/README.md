# Research grudzień 2026: fakty ze stron i pierwsze zdania pod lokale

- `fakty-strony.json` — wynik `scripts/zbadaj-strony.ts` (1149 z 1253 stron lokali z kolejki maili przeczytane 10.12.2026): tytuł, opis, nagłówki, fragment tekstu, Instagram, telefony, sygnały (dowóz, rezerwacje, program lojalnościowy, śniadania, nagrody, rok).
- `partie/partia-NN.json` — 480 lokali o najwyższym priorytecie (okolice Lublina → region → Kraków/Warszawa w niszach o częstych wizytach), po 60 w pliku, do napisania pierwszych zdań.
- `openery/openery-NN.json` — pierwsze zdania `[{id, opener}]` napisane przez agentów; import: `npx tsx scripts/import-openery.ts docs/research-2026-12/openery --wykonaj`.
- `openery-api.json` — to samo, gdy pisze `scripts/personalizuj.ts` (Claude API, wymaga `ANTHROPIC_API_KEY`).

## Zasady pierwszego zdania (OPENER)

Zdanie otwiera mail po „Dzień dobry,” i DM po „Cześć! 👋”. Ma pokazać, że ktoś naprawdę zajrzał na stronę tego lokalu.

1. Jedno zdanie, 12–28 słów, po polsku, z polskimi znakami, zakończone kropką.
2. Jeden konkret z faktów: specjalność lub danie, ulica/dzielnica, rok, własny wypiek/palarnia, śniadania, drugi lokal, ogród, wege, nagroda. Nie wymieniamy wszystkiego.
3. Forma „Wy/Wasz”, ton kolegi z branży. Wolno zacząć od „Piszę, bo…”, „Zajrzałem na Waszą stronę…”, „Widzę, że…”.
4. Zakaz: pochlebstw (świetne, wspaniałe, niesamowite), liczb opinii i ocen (nie mamy ich w danych), linków, nazw portali dowozu, „Dzień dobry”, zdań o Scanovie, cudzysłowu wokół całości.
5. Gdy fakty są puste (strona bez treści, sam cookie banner): zdanie z nazwy, branży i miasta BEZ zmyślania (np. „Piszę, bo pizzeria przy [ulica z notatki] żyje z gości, którzy wracają w piątek po to samo”) — a gdy i to niemożliwe, `null` (wtedy mail dostaje zdanie awaryjne z niszy).
6. Gdy fakty mówią, że lokal MA już program lojalnościowy lub aplikację: zdanie o tym („Widzę, że macie już kartę stałego klienta…”), bo mail i tak przejdzie do „przenieśmy ją do telefonu”.

Walidację (długość, link, liczby opinii, pochlebstwa, polskie znaki) robi `import-openery.ts` i odrzuca złe zdania.
