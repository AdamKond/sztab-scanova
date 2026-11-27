# Reklamy WIDEO konkurencji zagranicznej — Biblioteka Reklam Meta
**Data zbierania: 27.11.2026. Źródło: Biblioteka Reklam Meta (facebook.com/ads/library), pobrane bezpośrednio, bez Apify.**

## 0. Co udało się zebrać, a czego NIE ma (czytaj najpierw)

Sprawdziłem w Bibliotece Reklam wszystkie firmy z listy. Najważniejsze odkrycie jest negatywne i samo w sobie jest wnioskiem:

| Firma z listy | Strona FB | Reklamy wideo w Bibliotece Meta |
|---|---|---|
| **Tappi** (thetappi.com, IG @trytappi) | **brak strony na Facebooku** (na stronie www linkują tylko Instagram i LinkedIn) | **0 — nigdy nie reklamowali się na Meta** |
| **Stamp Me** (stampme.com) | facebook.com/getstampme (ID 197611670298913) | **0** (Biblioteka zwraca `count: 0`) |
| **Loopy Loyalty** | facebook.com/loopyloyalty (ID 1539846889587710) | **0** |
| **Stackd Loyalty** | domena stackdloyalty.com nie odpowiada; brak strony FB | **0 — firma prawdopodobnie nie istnieje już w tej formie** |
| **Loyalzoo** | facebook.com/Loyalzoo (ID 487328568006141) | **0** |
| **Perkville** | facebook.com/perkvilleinc (ID 233654966720053) | **0** |
| **Como** | brak strony FB pod oczywistymi adresami | 0 |
| **Stampede** | brak strony FB pod oczywistymi adresami | 0 |
| **Square / Toast / SumUp Loyalty** | strony istnieją, ale reklamują POS/terminale, nie moduł lojalnościowy | pominięte (poza tematem) |
| **Marsello** | facebook.com/MarselloApp | 7 wideo (ale e-commerce/Shopify, nie kawiarnie) |
| **Smile.io** | facebook.com/smile.io | 8 wideo (czysty e-commerce/Shopify) |

Czyli: **żaden z „klasycznych" graczy w cyfrowe karty lojalnościowe nie kupuje reklam wideo na Facebooku i Instagramie.** Kanał ten zdominowali mali, nowi gracze — i to ich przeanalizowałem.

Zamiast szukać dalej po nazwach, przeszukałem Bibliotekę po frazach z branży („digital loyalty card", „digital stamp card", „get more repeat customers", „punch card loyalty") z filtrem **tylko wideo**. To wyciągnęło realną konkurencję reklamową:

**WalliCards, meed, Wallet Pass, Highlightcards, PocketPerks, InvitePass, LoyalHive, PlaceAlive Cards, Leal, LoyaltyFold (Indie), Mahalle Kart (Turcja), Digital Loyalty Card, StampStamp, LoyBee, Rewardiz (Nepal), Stampish, Boomerangme** — plus dla porównania Marsello i Smile.io.

**Zebrano i przeanalizowano: 65 unikalnych filmików** (po deduplikacji po identyfikatorze pliku wideo — ten sam filmik bywał w 10 zestawach reklam). 234 wideo-reklamy surowo → 144 unikalne → 65 pobranych i zanalizowanych.

**Czego nie udało się zrobić:** organicznych rolek Tappi / Stamp Me / Loopy z Instagrama nie dało się pobrać — `yt-dlp` przestał obsługiwać listowanie profili IG („Unable to extract data"), a API web_profile_info zwraca 404 bez zalogowanej sesji IG. **Nie opisuję więc żadnej rolki Tappi — nie widziałem jej.** Przy 19 filmikach (głównie meed, WalliCards, PlaceAlive, Leal) ścieżka dźwiękowa to wyłącznie muzyka — przekaz niosą napisy wypalone w kadrze, które odczytałem z klatek.

