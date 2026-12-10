// Personalizacja i dziennik telefonów zapisane w crm_mail_queue.note.
//
// Dlaczego w notatce, a nie w osobnych kolumnach: migracje Supabase odpala
// Adam ręcznie w SQL Editorze, a to ma działać od razu. Konwencja jest ta sama,
// co w Bazie DM (prefiks "HOOK:" w dm_text): linie z prefiksem są maszynowe,
// reszta notatki to fakty o lokalu z researchu (OSM, strona).
//
//   OPENER: Macie własną palarnię na Krakowskim Przedmieściu i kawę na wagę.
//   TEL: 2026-12-11T09:12:00.000Z | nie_odbiera | adam@... |
//   TEL: 2026-12-12T10:00:00.000Z | oddzwonic | adam@... | due=2026-12-15 | prosił po 15.
//
// Czysty moduł (bez bazy) — używa go serwer, klient i testy.

export const OPENER_PREFIX = "OPENER:";
export const CALL_PREFIX = "TEL:";
export const EXCLUDED_PREFIX = "WYKLUCZONY:";

function lines(note: string | null | undefined): string[] {
  return (note ?? "").split(/\r?\n/);
}

/** Pierwsze zdanie napisane pod ten lokal (albo null, gdy jeszcze nie ma). */
export function openerOf(note: string | null | undefined): string | null {
  for (const l of lines(note)) {
    const t = l.trim();
    if (t.startsWith(OPENER_PREFIX)) {
      const v = t.slice(OPENER_PREFIX.length).trim();
      return v.length > 0 ? v : null;
    }
  }
  return null;
}

/** Powód wykluczenia (sieć, hotel, portal) — ustawia scripts/wyklucz.ts. */
export function excludedReasonOf(note: string | null | undefined): string | null {
  for (const l of lines(note)) {
    const t = l.trim();
    if (t.startsWith(EXCLUDED_PREFIX)) return t.slice(EXCLUDED_PREFIX.length).trim() || "wykluczony";
  }
  return null;
}

/** Notatka bez linii maszynowych — fakty o lokalu do pokazania człowiekowi. */
export function factsOf(note: string | null | undefined): string {
  return lines(note)
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith(OPENER_PREFIX) && !t.startsWith(CALL_PREFIX) && !t.startsWith(EXCLUDED_PREFIX);
    })
    .join("\n")
    .trim();
}

/** Zapisuje (albo podmienia) pierwsze zdanie; pusty opener = usunięcie. */
export function withOpener(note: string | null | undefined, opener: string | null): string {
  const rest = lines(note).filter((l) => !l.trim().startsWith(OPENER_PREFIX));
  const clean = (opener ?? "").replace(/\s+/g, " ").trim();
  const out = [...rest];
  if (clean) out.push(`${OPENER_PREFIX} ${clean}`);
  return out
    .map((l) => l.trimEnd())
    .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join("\n")
    .trim();
}

// ----------------------------------------------------------------------------
// Telefony
// ----------------------------------------------------------------------------

export type CallOutcome =
  | "zainteresowany" // chce film / demo → rozmowa w Rozmowach
  | "oddzwonic" // prosił o telefon innego dnia (due=YYYY-MM-DD)
  | "nie_odbiera" // nikt nie odebrał / poczta głosowa
  | "brak_decydenta" // odebrał pracownik, właściciela nie ma — zadzwonić o innej porze
  | "nie" // nie chce — koniec, także maili
  | "zly_numer"; // numer nieaktualny

export const CALL_OUTCOMES: CallOutcome[] = ["zainteresowany", "oddzwonic", "nie_odbiera", "brak_decydenta", "nie", "zly_numer"];

export const CALL_OUTCOME_LABELS: Record<CallOutcome, string> = {
  zainteresowany: "Zainteresowany",
  oddzwonic: "Oddzwonić",
  nie_odbiera: "Nie odbiera",
  brak_decydenta: "Brak właściciela",
  nie: "Nie chce",
  zly_numer: "Zły numer",
};

export interface CallLog {
  at: string;
  outcome: CallOutcome;
  by: string | null;
  /** Dzień (YYYY-MM-DD), kiedy zadzwonić ponownie — tylko dla "oddzwonic". */
  due: string | null;
  note: string | null;
}

export function isCallOutcome(v: unknown): v is CallOutcome {
  return typeof v === "string" && (CALL_OUTCOMES as string[]).includes(v);
}

export function callLogOf(note: string | null | undefined): CallLog[] {
  const out: CallLog[] = [];
  for (const l of lines(note)) {
    const t = l.trim();
    if (!t.startsWith(CALL_PREFIX)) continue;
    const parts = t
      .slice(CALL_PREFIX.length)
      .split("|")
      .map((p) => p.trim());
    const [at, outcome, by, ...rest] = parts;
    if (!at || !isCallOutcome(outcome)) continue;
    let due: string | null = null;
    const noteParts: string[] = [];
    for (const r of rest) {
      const m = r.match(/^due=(\d{4}-\d{2}-\d{2})$/);
      if (m) due = m[1];
      else if (r) noteParts.push(r);
    }
    out.push({ at, outcome, by: by || null, due, note: noteParts.join(" | ") || null });
  }
  out.sort((a, b) => a.at.localeCompare(b.at));
  return out;
}

export function withCall(note: string | null | undefined, log: CallLog): string {
  const fields = [log.at, log.outcome, log.by ?? ""];
  if (log.due) fields.push(`due=${log.due}`);
  if (log.note) fields.push(log.note.replace(/[\r\n|]+/g, " ").trim());
  const line = `${CALL_PREFIX} ${fields.join(" | ")}`;
  const base = (note ?? "").trimEnd();
  return base ? `${base}\n${line}` : line;
}

export interface CallState {
  attempts: number;
  last: CallLog | null;
  /** Czy do tego numeru dzwonimy jeszcze (false: nie chce / zły numer / już zainteresowany / 3× nie odbiera). */
  callable: boolean;
  /** Dzień, od którego wraca do kolejki (po "oddzwonić" i "nie odbiera"). */
  notBefore: string | null;
}

const MAX_NO_ANSWER = 3;

export function callState(note: string | null | undefined): CallState {
  const log = callLogOf(note);
  const last = log.length ? log[log.length - 1] : null;
  const noAnswers = log.filter((l) => l.outcome === "nie_odbiera" || l.outcome === "brak_decydenta").length;
  if (!last) return { attempts: 0, last: null, callable: true, notBefore: null };
  if (last.outcome === "nie" || last.outcome === "zly_numer" || last.outcome === "zainteresowany") {
    return { attempts: log.length, last, callable: false, notBefore: null };
  }
  if (noAnswers >= MAX_NO_ANSWER) return { attempts: log.length, last, callable: false, notBefore: null };
  if (last.outcome === "oddzwonic") return { attempts: log.length, last, callable: true, notBefore: last.due };
  // nie odbiera / brak decydenta: następna próba najwcześniej następnego dnia
  const day = last.at.slice(0, 10);
  const [y, m, d] = day.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return { attempts: log.length, last, callable: true, notBefore: next };
}

// ----------------------------------------------------------------------------
// Zdanie awaryjne, gdy lokal nie ma jeszcze własnego openera.
// Nie udaje researchu — mówi prawdę o branży i mieście.
// ----------------------------------------------------------------------------

const NICHE_FALLBACK: Record<string, string> = {
  pizza: "piszę, bo pizzeria żyje z gości, którzy wracają w piątek po to samo, co w zeszły piątek.",
  burgery: "piszę, bo w burgerowni najwięcej zarabia gość, który wraca co dwa tygodnie, a nie ten pierwszy raz.",
  "kebab/street food": "piszę, bo przy szybkim jedzeniu wszystko rozstrzyga się na tym, czy gość wróci jutro, a nie czy wpadnie raz.",
  kawiarnia: "piszę, bo kawiarnia żyje ze stałych gości, którzy wpadają po tę samą kawę kilka razy w tygodniu.",
  "cukiernia/lody": "piszę, bo w cukierni liczy się gość, który wraca po ulubione ciastko, a nie przypadkowy przechodzień.",
  "sniadania/brunch": "piszę, bo śniadaniownia żyje z gości, którzy mają swój stolik i swoje zamówienie.",
  "sushi/azja": "piszę, bo w sushi największe rachunki robią stali goście, którzy zamawiają ten sam zestaw co dwa tygodnie.",
  "boba/matcha": "piszę, bo przy bubble tea i matchy wszystko rozstrzyga się na tym, czy gość wróci po ulubiony smak.",
  vegan: "piszę, bo roślinna kuchnia buduje stałych gości szybciej niż jakakolwiek inna, trzeba ich tylko policzyć.",
  wloska: "piszę, bo włoska restauracja żyje z gości, którzy wracają na swoją ulubioną pastę.",
  restauracja: "piszę, bo restauracja żyje z gości, którzy wracają, a nie z tych, którzy byli raz.",
};

export function fallbackOpener(niche: string | null | undefined): string {
  return NICHE_FALLBACK[(niche ?? "").toLowerCase()] ?? NICHE_FALLBACK.restauracja;
}

/** Opener do użycia w treści: własny albo awaryjny z niszy. */
export function effectiveOpener(note: string | null | undefined, niche: string | null | undefined): { text: string; personal: boolean } {
  const own = openerOf(note);
  return own ? { text: own, personal: true } : { text: fallbackOpener(niche), personal: false };
}
