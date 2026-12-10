// Treści zimnych maili: 3-krokowa sekwencja + wariant "oferta".
// Czysty moduł — bez bazy, bez env (wszystko wchodzi parametrami), testowalny.
//
// Strategia (najlepsze praktyki cold outreach, zastosowane 2026-11-17, zaostrzone 2026-12-10):
// - mail #1 w wariancie "pytanie" to KRÓTKI, OSOBISTY tekst: pierwsze zdanie pod ten
//   konkretny lokal (OPENER z researchu strony), jedna liczba z jednego lokalu, jedno pytanie;
//   bez HTML, obrazków, pikseli i linków (to one wpychają do spamu i do karty „Oferty”),
// - pytanie o zainteresowanie („podesłać film?”) daje 2–3× więcej odpowiedzi niż prośba o termin,
// - temat krótki, małymi literami, z nazwą lokalu — ma wyglądać jak mail od człowieka;
//   rotujemy 3 tematy, żeby filtry nie widziały setek identycznych nagłówków,
// - sekwencja 3 kroków w JEDNYM wątku (follow-up jako "Re:", In-Reply-To),
//   dzień 0 → +3 → +7, potem koniec; odpowiedź zatrzymuje sekwencję,
// - jasne wyjście w każdym mailu (odpisz „nie” albo link do wypisania),
// - liczby wg docs/materialy/05 (bank liczb): „80 nowych opinii w Google w pierwszy miesiąc”
//   i „co trzeci gość z kartą wrócił” — z jednego lokalu, nie sumy sieci,
// - „piszę z Lublina” tylko dla lokali z okolicy (tam możemy wpaść osobiście).

import { KEYWORD, NUMBERS, tidySentence } from "../dm-copy";
import { fallbackOpener } from "../outreach/opener";
import { offerFollowup, offerHtml, offerLast, offerSubject, offerText } from "./offer";

export const PROOF = "MusiSushi i Kago Sushi";

/** Nisza z Bazy → parametr `b` kalkulatora na stronie /restauracje. */
export function nicheToCalc(niche: string | null | undefined): string | null {
  switch ((niche ?? "").toLowerCase()) {
    case "pizza":
    case "wloska":
      return "pizzeria";
    case "burgery":
      return "burgery";
    case "kebab/street food":
      return "kebab";
    case "kawiarnia":
    case "boba/matcha":
    case "sniadania/brunch":
      return "kawiarnia";
    case "cukiernia/lody":
      return "cukiernia";
    case "sushi/azja":
      return "sushi";
    default:
      return null;
  }
}

/** Link na stronę "zamiast maila" z nazwą lokalu i branżą. */
export function landingLink(name: string, niche: string | null | undefined): string {
  const params = new URLSearchParams();
  params.set("l", name);
  const b = nicheToCalc(niche);
  if (b) params.set("b", b);
  return `https://scanova.tech/restauracje?${params.toString()}`;
}

/** Miasta, do których Adam realnie dojedzie "na 10 minut". */
const NEARBY = ["lublin", "świdnik", "swidnik", "lubartów", "lubartow", "łęczna", "leczna", "nałęczów", "naleczow", "puławy", "pulawy", "kazimierz dolny"];

export function isNearby(city: string | null | undefined): boolean {
  if (!city) return false;
  return NEARBY.includes(city.trim().toLowerCase());
}

/** Nazwa lokalu do tematu: bez "Restauracja"/"Pizzeria" z przodu, żeby temat był krótki. */
export function shortName(name: string): string {
  const stripped = name
    .replace(/^(restauracja|pizzeria|kawiarnia|bar|bistro|cukiernia|lodziarnia|piekarnia)\s+/i, "")
    .trim();
  const base = stripped.length >= 3 ? stripped : name.trim();
  return base.length > 40 ? `${base.slice(0, 38).trim()}…` : base;
}

/**
 * Tematy maila #1 — rotacja po stabilnym indeksie (np. z id wiersza), żeby ten
 * sam lokal przy ponownej próbie dostał ten sam temat.
 */
export const SUBJECTS: ((name: string) => string)[] = [
  (n) => `pytanie o ${n}`,
  (n) => `${n} i opinie w Google`,
  (n) => `stali goście ${n}`,
];

export function pickSubject(name: string, seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SUBJECTS[h % SUBJECTS.length](shortName(name));
}

export interface MailContext {
  name: string;
  city: string | null;
  niche: string | null;
  /** Pierwsze zdanie napisane pod ten lokal (OPENER z researchu); null = zdanie awaryjne z niszy. */
  opener?: string | null;
  /** Podpis: imię i nazwisko nadawcy. */
  senderName: string;
  /** Skrzynka nadawcza (mailto w ofercie, żeby odpowiedzi wracały tam, gdzie czyta je cron). */
  senderEmail: string;
  /** Telefon w podpisie (opcjonalnie). */
  phone: string | null;
  /** Pełny URL do wypisania się (unikalny per adres). */
  unsubscribeUrl: string;
}

const SIGNATURE = (ctx: MailContext) =>
  [ctx.senderName, "Scanova · Lublin", ctx.phone].filter(Boolean).join("\n");

const FOOTER = (ctx: MailContext) =>
  `Jeśli nie chcecie więcej wiadomości ode mnie, odpiszcie „nie” albo kliknijcie: ${ctx.unsubscribeUrl}`;

/** Pierwsze zdanie maila: własne z researchu albo awaryjne z niszy — zawsze zaczyna akapit po „Dzień dobry,”. */
export function openerSentence(ctx: Pick<MailContext, "opener" | "niche">): string {
  const raw = ctx.opener?.trim() ? ctx.opener : fallbackOpener(ctx.niche);
  return tidySentence(raw);
}

/** Mail #1, wariant "pytanie" (domyślny): osobiste pierwsze zdanie, jedna liczba, pytanie o film. Bez linku. */
export function firstMailAsk(ctx: MailContext): string {
  const near = isNearby(ctx.city);
  const first = openerSentence(ctx);
  return [
    "Dzień dobry,",
    `${first} ${near ? "Piszę z Lublina, p" : "P"}rowadzę Scanovę: robimy lokalom takim jak ${ctx.name} kartę stałego gościa w telefonie. ` +
      `Gość skanuje kod przy kasie, karta wpada mu do Apple lub Google Wallet (bez żadnej aplikacji), zbiera pieczątki ` +
      `i wraca po nagrodę, a karta sama prosi zadowolonych gości o opinię w Google.`,
    `W jednej restauracji w Lublinie dało to ${NUMBERS.reviewsFirstMonth}, a ${NUMBERS.returnRate}. Korzystają z tego m.in. ${PROOF}.`,
    `Czy mogę podesłać minutowy film, jak wyglądałoby to u Was? Wystarczy odpisać jednym słowem „${KEYWORD}”.` +
      (near ? " Mogę też wpaść na 10 minut i pokazać na Waszym telefonie." : ""),
    `Pozdrawiam\n${SIGNATURE(ctx)}`,
    FOOTER(ctx),
  ]
    .join("\n\n")
    .replace("Piszę z Lublina, prowadzę", "piszę z Lublina, prowadzę");
}

/** Mail #1, wariant "oferta" (tekst alternatywny dla HTML; wariant C z docs/mail-zimny.md). */
export function firstMailOffer(ctx: MailContext): string {
  const near = isNearby(ctx.city);
  return [
    "Dzień dobry,",
    openerSentence(ctx),
    `Robimy cyfrowe karty stałego gościa: gość dodaje kartę ${ctx.name} do Apple lub Google Wallet, ` +
      `bez żadnej aplikacji, zbiera pieczątki za wizyty i wraca po nagrodę. Wy widzicie, kto wraca, ` +
      `a karta sama prosi zadowolonych gości o opinię w Google: w jednej restauracji w Lublinie ${NUMBERS.reviewsFirstMonth}. ` +
      `Korzystają już z tego m.in. ${PROOF}.`,
    `Jak to działa, ile dało jednej z restauracji i ile kosztuje, jest na jednej stronie, razem z minutowym filmem: ` +
      landingLink(ctx.name, ctx.niche),
    `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}, dla każdej lokalizacji, bez umowy na czas określony. ` +
      "Ustawiamy wszystko w 1–3 dni, Wy nic nie instalujecie.",
    `Chcecie poznać szczegóły? Odpiszcie jednym słowem „${KEYWORD}”, a podeślę więcej informacji.` +
      (near ? " Mogę też wpaść na 10 minut i pokazać wszystko na Waszym telefonie." : ""),
    `Pozdrawiam\n${SIGNATURE(ctx)}`,
    FOOTER(ctx),
  ].join("\n\n");
}

/** Krok 2 (po 3 dniach ciszy, w tym samym wątku): krótkie podbicie, nadal bez linku. */
export function followupMail(ctx: MailContext): string {
  return [
    "Dzień dobry,",
    `podbijam, bo wiem, jak wygląda skrzynka w gastronomii. Jedno zdanie: karta ${ctx.name} w telefonie gościa, ` +
      `pieczątki za wizyty, a opinie w Google zbierają się same (${NUMBERS.reviewsFirstMonth} w jednej restauracji w Lublinie). ` +
      `${NUMBERS.trial[0].toUpperCase()}${NUMBERS.trial.slice(1)}.`,
    `Podesłać minutowy film? Wystarczy odpisać „${KEYWORD}”.`,
    `Pozdrawiam\n${ctx.senderName}`,
    FOOTER(ctx),
  ].join("\n\n");
}

/** Krok 3 (po 7 dniach, ostatni): jasne zamknięcie + jedyny link w sekwencji. */
export function lastMail(ctx: MailContext): string {
  return [
    "Dzień dobry,",
    "to ostatnia wiadomość ode mnie. Jeśli temat stałych gości i opinii w Google nie jest teraz na stole, " +
      "rozumiem i nie będę więcej pisać.",
    `Gdyby kiedyś był: wszystko, z minutowym filmem i cennikiem, jest tu: ${landingLink(ctx.name, ctx.niche)}`,
    `Powodzenia\n${ctx.senderName}`,
    FOOTER(ctx),
  ].join("\n\n");
}

export interface RenderedMail {
  subject: string;
  text: string;
  /** Tylko wariant „oferta”, krok 1: mail HTML Adama (tekst = wersja alternatywna). */
  html?: string;
}

/** Temat maila #1 zależnie od wariantu (rotacja dla „pytanie”, stały rzeczowy dla „oferta”). */
export function firstSubjectFor(variant: "pytanie" | "oferta", name: string, seed: string): string {
  return variant === "oferta" ? offerSubject(name) : pickSubject(name, seed);
}

/**
 * Treść dla danego kroku sekwencji. Krok 2 i 3 idą jako "Re:" tematu maila #1
 * (ten sam wątek w skrzynce odbiorcy). Wariant „oferta” = mail HTML Adama
 * (lib/crm/mail/offer.ts) + tekstowe follow-upy w formie „Państwo”.
 */
export function renderMail(
  step: 1 | 2 | 3,
  variant: "pytanie" | "oferta",
  ctx: MailContext,
  firstSubject: string,
): RenderedMail {
  if (step === 1) {
    if (variant === "oferta") {
      return { subject: firstSubject, text: offerText(ctx), html: offerHtml(ctx) };
    }
    return { subject: firstSubject, text: firstMailAsk(ctx) };
  }
  const re = firstSubject.toLowerCase().startsWith("re:") ? firstSubject : `Re: ${firstSubject}`;
  if (variant === "oferta") {
    return { subject: re, text: step === 2 ? offerFollowup(ctx) : offerLast(ctx) };
  }
  return { subject: re, text: step === 2 ? followupMail(ctx) : lastMail(ctx) };
}

/** Liczba słów — test pilnuje, żeby mail #1 nie urósł ponad 140 słów (bez stopki). */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
