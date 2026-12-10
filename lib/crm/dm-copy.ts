// Teksty wiadomości: zimny DM z pierwszym zdaniem pod lokal, follow-up po ciszy,
// DM do lokalu, który już dostał mail, i gotowe odpowiedzi (DM i mail).
// Czysty moduł bez dostępu do bazy — używa go serwer (kolejka na Dziś)
// i klient (kopiowanie do schowka).
//
// Decyzja Adama z 2026-12-10: outreach ma być spersonalizowany pod każdy lokal
// (odwraca "jeden tekst dla wszystkich" z 2026-10-21). Pierwsze zdanie bierzemy
// z researchu (HOOK: w Bazie, OPENER: w kolejce maili); gdy go nie ma, zdanie
// awaryjne z niszy (fallbackOpener). Reszta DM-a jest wspólna i sprawdzona.
//
// Liczby wg docs/materialy/05 (bank liczb, 27.11.2026): mówimy tempo i proporcje
// jednego lokalu, nie sumy sieci. "80 opinii w pierwszy miesiąc", "co trzeci
// gość z kartą wrócił". Bez linku w pierwszej wiadomości (linki od obcych kont
// lądują w spamie). Słowo „KARTA” uruchamia ManyChata.

import { fallbackOpener } from "./outreach/opener";

export const SIGNATURE = "Adam";

/** Słowo kluczowe, które lead odpisuje, żeby dostać szczegóły (wyzwalacz w ManyChacie). */
export const KEYWORD = "KARTA";

/** Dowód społeczny — bez miast, same nazwy. */
const PROOF = "MusiSushi i Kago Sushi";

/** Liczby z bazy Scanovy (bank liczb 27.11.2026). Jedno miejsce, żeby nie rozjechały się między kanałami. */
export const NUMBERS = {
  reviewsFirstMonth: "80 nowych opinii w Google w pierwszy miesiąc",
  returnRate: "co trzeci gość z kartą wrócił",
  rating: "ocena 4,9 przy ponad 350 opiniach",
  priceStart: "99 zł netto",
  priceGrowth: "199 zł netto",
  trial: "pierwsze 14 dni za darmo",
} as const;

/**
 * Linki wysyłane dopiero PO odpowiedzi. Filmik ustawia się zmienną
 * NEXT_PUBLIC_FILM_URL (Vercel → Environment Variables) — bez niej gotowe
 * odpowiedzi pokazują "[link do filmiku]", a bot na IG NIE odpisuje sam.
 */
export const LINKS = {
  www: "scanova.tech",
  kalkulator: "scanova.tech/kalkulator",
  oferta: "scanova.tech/oferta",
  film: (process.env.NEXT_PUBLIC_FILM_URL?.trim() || null) as string | null,
};

/** Nisze w Bazie — segmentacja (filtry, sekcje) i zdanie awaryjne, gdy brak własnego openera. */
export const NICHES = [
  "pizza",
  "burgery",
  "kebab/street food",
  "kawiarnia",
  "cukiernia/lody",
  "sniadania/brunch",
  "sushi/azja",
  "boba/matcha",
  "vegan",
  "wloska",
  "restauracja",
];

/** Pierwsze zdanie z researchu → zdanie w DM-ie: wielka litera, kropka na końcu, bez podwójnych spacji. */
export function tidySentence(s: string): string {
  let t = s.replace(/\s+/g, " ").trim();
  if (!t) return t;
  t = t[0].toUpperCase() + t.slice(1);
  if (!/[.!?…]$/.test(t)) t += ".";
  return t;
}

/** Wspólna część DM-a po pierwszym zdaniu. */
const DM_BODY = [
  `Robimy cyfrowe karty stałego gościa: gość dodaje Waszą kartę do Apple lub Google Wallet, ` +
    `bez żadnej aplikacji, i zbiera pieczątki za wizyty. Wy widzicie, kto do Was wraca, ` +
    `a karta sama prosi zadowolonych gości o opinię w Google ⭐`,
  `W jednej restauracji w Lublinie dało to ${NUMBERS.reviewsFirstMonth}, a ${NUMBERS.returnRate}. Korzystają z tego m.in. ${PROOF}.`,
  `Dla każdej lokalizacji ${NUMBERS.trial} 🎁 Sprawdzicie bez ryzyka, czy Wam się to opłaca.`,
  `Chcecie zobaczyć, jak wyglądałoby to u Was? Odpiszcie jednym słowem „${KEYWORD}”, a podeślę minutowy film.`,
];

/**
 * Pierwszy DM: „Cześć! 👋” + pierwsze zdanie pod lokal + wspólna część.
 * Akapity rozdzielone pustą linią (wklejenie w IG zachowuje łamanie), trzy emotki —
 * Adam, 2026-10-21: ściana tekstu na telefonie odstrasza.
 */
export function firstDm(niche?: string | null, customHook?: string | null): string {
  const opener = customHook?.trim() ? tidySentence(customHook) : tidySentence(fallbackOpener(niche));
  return [`Cześć! 👋 ${opener}`, ...DM_BODY, SIGNATURE].join("\n\n");
}

/** Zachowane dla zgodności: dawny jeden tekst dla wszystkich (teraz = DM bez własnego zdania). */
export const COLD_DM = firstDm("restauracja", null);

/**
 * DM do lokalu, który już dostał od nas mail (drugi kanał, kilka dni później).
 * Krótszy: nawiązuje do maila, nie powtarza całej treści.
 */
export function dmAfterMail(whenSent: string, customHook?: string | null): string {
  const opener = customHook?.trim() ? ` ${tidySentence(customHook)}` : "";
  return [
    `Cześć! 👋 Wysłałem Wam ${whenSent} maila o karcie stałego gościa w telefonie, pewnie utonął w skrzynce, więc piszę jeszcze tutaj.${opener}`,
    `Krótko: gość dodaje Waszą kartę do Apple lub Google Wallet, zbiera pieczątki, a karta sama prosi go o opinię w Google. W jednej restauracji w Lublinie: ${NUMBERS.reviewsFirstMonth}.`,
    `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. Odpiszcie „${KEYWORD}”, a podeślę minutowy film.`,
    SIGNATURE,
  ].join("\n\n");
}

/** Follow-up po 3 dniach ciszy: ta sama obietnica, prośba o jedno słowo, jasne wyjście. */
export function followupDm(): string {
  return [
    `Cześć! 👋 Jeszcze raz krótko: karta stałego gościa w telefonie, pieczątki za wizyty, ` +
      `a opinie w Google zbierają się same (${NUMBERS.reviewsFirstMonth} w jednej restauracji w Lublinie).`,
    `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. Odpiszcie jednym słowem „${KEYWORD}”, a podeślę minutowy film.`,
    `Jeśli temat nie gra, dajcie znać, nie będę spamować.`,
    SIGNATURE,
  ].join("\n\n");
}

export type ReplyChannel = "dm" | "mail";

export type ReplyTemplate = {
  key: string;
  /** Etykieta na przycisku. */
  label: string;
  /** Kiedy użyć — jedna linia pod przyciskiem. */
  when: string;
  /** Kanał, dla którego tekst jest napisany (forma „Wy” na IG, „Państwo” w mailu). */
  channel: ReplyChannel;
  text: string;
};

const filmLink = () => LINKS.film ?? "[link do filmiku]";

/**
 * Gotowe odpowiedzi w rozmowie. Fragmenty w nawiasach kwadratowych podmieniasz
 * przed wysłaniem — celowo nie zgadujemy dnia, godziny ani adresu.
 */
export const REPLIES: ReplyTemplate[] = [
  // --- Instagram --------------------------------------------------------------
  {
    key: "film",
    label: "Odpisał → filmik",
    when: `Na każdą pierwszą odpowiedź (słowo ${KEYWORD} obsługuje ManyChat sam; ręcznie, gdy ktoś odpisze inaczej).`,
    channel: "dm",
    text: [
      `Dzięki za odpowiedź 🙌 Wszystkie szczegóły są tu: ${filmLink()}`,
      `Znajdziecie tam minutowy filmik, prawdziwe liczby z jednej z naszych restauracji i cennik.`,
      `Na dole jest przycisk „Umów spotkanie”: 15 minut online, ustawimy system pod Wasz lokal.`,
      `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. ${SIGNATURE}`,
    ].join("\n\n"),
  },
  {
    key: "info",
    label: "„Wyślij więcej info”",
    when: "Gdy proszą o szczegóły zamiast spotkania.",
    channel: "dm",
    text:
      `Jasne. Gość dodaje Waszą kartę do Apple lub Google Wallet, bez aplikacji. Przy wizycie dostaje pieczątkę ` +
      `przez QR, a po kilku odbiera nagrodę. Karta sama prosi zadowolonych gości o opinię w Google: w jednej ` +
      `restauracji w Lublinie ${NUMBERS.reviewsFirstMonth}, a ${NUMBERS.returnRate}. Wy widzicie, kto wraca, ` +
      `i możecie wysłać powiadomienie na jego telefon. ${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. ` +
      `Reszta jest na ${LINKS.www}. Najszybciej pokazać to na 15-minutowym spotkaniu online albo wpadnę do Was na 10 minut. Co wolicie?`,
  },
  {
    key: "cena",
    label: "„Ile to kosztuje?”",
    when: "Pytanie o cenę przed spotkaniem.",
    channel: "dm",
    text:
      `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. Potem Start ${NUMBERS.priceStart} miesięcznie za lokal ` +
      `(karta, opinie Google, 4 kampanie), a Rozwój ${NUMBERS.priceGrowth} (kilka lokali, dwie karty, 8 kampanii). ` +
      `Bez umowy na czas określony, bez limitu klientów, faktura co miesiąc. Ustawiamy wszystko za Was w 1–3 dni, ` +
      `Wy nic nie instalujecie. Najlepiej pokazać na żywo, 10 minut. Kiedy pasuje?`,
  },
  {
    key: "kalkulator",
    label: "„Czy to się opłaca?”",
    when: "Gdy wahają się, czy to ma sens finansowo.",
    channel: "dm",
    text:
      `Policzmy to na Waszych liczbach, tu jest prosty kalkulator: ${LINKS.kalkulator}. Wpisujecie gości ` +
      `dziennie, średni rachunek i marżę. Liczy ostrożnie, bo bierze tylko dodatkowe wizyty stałych gości. ` +
      `Zwykle plan zwraca się po kilku dniach. A pierwsze 14 dni i tak są za darmo.`,
  },
  {
    key: "umow",
    label: "Umawiam wizytę",
    when: "Gdy zgodzili się na spotkanie.",
    channel: "dm",
    text:
      `Super, to wpadnę [dzień] koło [godzina]. Zajmie 10 minut, pokażę wszystko na Waszym ` +
      `telefonie. Do zobaczenia!`,
  },
  {
    key: "po_demo",
    label: "Po demo → 14 dni testowych",
    when: "Tego samego dnia po pokazie.",
    channel: "dm",
    text:
      `Dzięki za spotkanie. Podsumowując: pierwsze 14 dni są testowe i za darmo, kartę przygotowujemy w ciągu ` +
      `[1–2] dni, Wy nic nie instalujecie, a po 14 dniach sami decydujecie. Startujemy?`,
  },
  {
    key: "nie_teraz",
    label: "„Nie teraz”",
    when: "Odmowa miękka — zostawiamy furtkę.",
    channel: "dm",
    text:
      `Jasne, rozumiem. Odezwę się za [miesiąc], a jeśli coś się zmieni wcześniej, jestem tu. ` +
      `Powodzenia!`,
  },
  // --- E-mail (forma „Państwo”, odpowiedź w tym samym wątku) ------------------
  {
    key: "mail_film",
    label: "Odpisał na mail → film i 2 terminy",
    when: "Pierwsza odpowiedź na zimny mail (także samo „KARTA”). Odpisać z tej skrzynki, z której poszedł mail.",
    channel: "mail",
    text: [
      "Dzień dobry,",
      `dziękuję za odpowiedź. Minutowy film, liczby z jednej z naszych restauracji i cennik są tutaj: ${filmLink()}`,
      "Najszybciej pokazać to w 10 minut na Państwa telefonie, online albo na miejscu. Pasuje [dzień] o [godzina] albo [dzień] o [godzina]? Jeśli nie, proszę o inny termin, dopasuję się.",
      `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}, wdrożenie do 3 dni, Państwo nic nie instalują.`,
      "Pozdrawiam\nAdam Kondracki\nScanova · Lublin",
    ].join("\n\n"),
  },
  {
    key: "mail_cena",
    label: "Mail: „ile to kosztuje?”",
    when: "Pytanie o cenę w mailu.",
    channel: "mail",
    text: [
      "Dzień dobry,",
      `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}. Potem pakiet Start: ${NUMBERS.priceStart} miesięcznie za lokal (karta w Apple i Google Wallet, prośba o opinię w Google, 4 kampanie w miesiącu, panel). Pakiet Rozwój: ${NUMBERS.priceGrowth} (kilka lokali na jednym koncie, dwie karty, 8 kampanii, odzyskiwanie nieaktywnych gości).`,
      `W obu: bez limitu klientów i kart, faktura VAT co miesiąc, bez umowy na czas określony. Szczegóły: ${LINKS.oferta}`,
      "Chętnie pokażę kartę w 10 minut na Państwa telefonie. Który dzień pasuje?",
      "Pozdrawiam\nAdam Kondracki\nScanova · Lublin",
    ].join("\n\n"),
  },
  {
    key: "mail_termin",
    label: "Mail: potwierdzam termin",
    when: "Gdy podali dzień i godzinę.",
    channel: "mail",
    text: [
      "Dzień dobry,",
      "potwierdzam: [dzień], [godzina]. [Wpadnę do lokalu / Wyślę link do spotkania online]. Zajmie 10 minut: pokażę kartę na telefonie gościa, jak obsługa dodaje pieczątkę przy kasie i jak wygląda panel.",
      "Jeśli coś się zmieni, wystarczy odpisać na tę wiadomość.",
      "Do zobaczenia\nAdam Kondracki\nScanova · Lublin",
    ].join("\n\n"),
  },
  {
    key: "mail_po_demo",
    label: "Mail: po demo → start 14 dni",
    when: "Tego samego dnia po pokazie, z konkretami do startu.",
    channel: "mail",
    text: [
      "Dzień dobry,",
      "dziękuję za spotkanie. Podsumowanie: pierwsze 14 dni są za darmo, kartę w Państwa barwach przygotujemy w 1–2 dni, kody QR do kasy dostarczymy wydrukowane, obsługa uczy się tego w 2 minuty. Po 14 dniach Państwo decydują, bez zobowiązań.",
      "Do startu potrzebuję: logo (plik), kolor karty, zasadę pieczątek (np. 10. kawa gratis) i nazwę lokalu na fakturę. Odpisanie na tego maila wystarczy.",
      "Startujemy w [dzień]?",
      "Pozdrawiam\nAdam Kondracki\nScanova · Lublin",
    ].join("\n\n"),
  },
  {
    key: "mail_nie_teraz",
    label: "Mail: „nie teraz”",
    when: "Miękka odmowa w mailu — zostawiamy furtkę i datę.",
    channel: "mail",
    text: [
      "Dzień dobry,",
      "rozumiem, dziękuję za odpowiedź. Odezwę się [w styczniu] jednym zdaniem; jeśli temat stałych gości i opinii w Google wróci wcześniej, wystarczy odpisać na tę wiadomość.",
      "Powodzenia\nAdam Kondracki\nScanova · Lublin",
    ].join("\n\n"),
  },
];

export function replyByKey(key: string): ReplyTemplate | undefined {
  return REPLIES.find((r) => r.key === key);
}

/** Odpowiedzi dla kanału: właściwe pierwsze, drugi kanał niżej. */
export function repliesFor(channel: ReplyChannel): ReplyTemplate[] {
  return [...REPLIES.filter((r) => r.channel === channel), ...REPLIES.filter((r) => r.channel !== channel)];
}
