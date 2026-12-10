// Kolejka telefonów. Telefon to najskuteczniejszy kanał do lokalu gastro
// (właściciel odbiera, decyzja zapada w minutę), ale ma sens dopiero po mailu:
// "dzwonię w sprawie maila, który wysłałem w poniedziałek" otwiera rozmowę,
// zimny telefon bez kontekstu ją zamyka.
//
// Kolejność na dziś:
//   1. umówione "oddzwonić" na dziś albo zaległe,
//   2. lokale, które dostały mail 2–10 dni temu i milczą (mail rozgrzał kontakt),
//   3. lokale po całej sekwencji bez odpowiedzi (zamknięte — ostatnia próba głosem),
//   4. lokale z okolic Lublina jeszcze bez maila (można wpaść po telefonie).
// W każdej grupie po punktacji score.ts. Czysty moduł.

import { daysBetween, warsawDateOf } from "../dates";
import type { CrmMailRow } from "../mail/types";
import { callState, excludedReasonOf, type CallState } from "./opener";
import { cityTier, priorityScore } from "./score";

export const DAILY_CALL_TARGET = 10;

export type CallGroup = "oddzwonic" | "po_mailu" | "po_sekwencji" | "zimny";

export const CALL_GROUP_LABELS: Record<CallGroup, string> = {
  oddzwonic: "Umówione na dziś",
  po_mailu: "Dostali mail, milczą",
  po_sekwencji: "Po całej sekwencji maili",
  zimny: "Jeszcze bez maila (okolice Lublina)",
};

export interface CallCandidate {
  row: CrmMailRow;
  group: CallGroup;
  state: CallState;
  /** Dni od maila #1 (null, gdy nic nie poszło). */
  daysSinceMail: number | null;
  score: number;
}

const CALLABLE_STATUSES: CrmMailRow["status"][] = ["oczekuje", "wyslany", "followup", "zamkniety", "blad"];

export function callQueue(rows: CrmMailRow[], now: Date = new Date()): CallCandidate[] {
  const today = warsawDateOf(now);
  const out: CallCandidate[] = [];
  for (const row of rows) {
    if (!row.phone) continue;
    if (!CALLABLE_STATUSES.includes(row.status)) continue;
    if (excludedReasonOf(row.note)) continue;
    const state = callState(row.note);
    if (!state.callable) continue;
    if (state.notBefore && state.notBefore > today) continue;
    const daysSinceMail = row.sent_at ? daysBetween(warsawDateOf(row.sent_at), today) : null;
    let group: CallGroup;
    if (state.last?.outcome === "oddzwonic") group = "oddzwonic";
    else if (row.status === "zamkniety") group = "po_sekwencji";
    else if (daysSinceMail !== null && daysSinceMail >= 2) group = "po_mailu";
    else if (daysSinceMail !== null) continue; // mail poszedł wczoraj/dziś — za wcześnie na telefon
    else if (cityTier(row.city) === "blisko") group = "zimny";
    else continue;
    out.push({ row, group, state, daysSinceMail, score: priorityScore(row) });
  }
  const order: Record<CallGroup, number> = { oddzwonic: 0, po_mailu: 1, po_sekwencji: 2, zimny: 3 };
  out.sort((a, b) => order[a.group] - order[b.group] || b.score - a.score || a.row.name.localeCompare(b.row.name, "pl"));
  return out;
}

/** Telefony wykonane dziś (z dziennika w notatkach). */
export function callsMadeToday(rows: CrmMailRow[], now: Date = new Date()): number {
  const today = warsawDateOf(now);
  let n = 0;
  for (const r of rows) {
    const st = callState(r.note);
    if (st.last && warsawDateOf(st.last.at) === today) n += 1;
  }
  return n;
}

/** Jak wyświetlić numer: "+48512345678" → "512 345 678". */
export function prettyPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  const local = d.startsWith("48") && d.length === 11 ? d.slice(2) : d;
  if (local.length === 9) return local.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");
  return phone;
}

/**
 * Skrypt rozmowy — 40 sekund do pytania. Zdanie otwierające zależy od tego,
 * czy lokal dostał już mail. Liczby z docs/materialy/05 (bank liczb).
 */
export function callScript(row: Pick<CrmMailRow, "name" | "city" | "sent_at">, opener: string | null): { lines: string[]; objections: { q: string; a: string }[] } {
  const mailed = Boolean(row.sent_at);
  const near = cityTier(row.city) === "blisko";
  const lines = [
    `Dzień dobry, Adam Kondracki ze Scanovy z Lublina. Zastanę właściciela albo menedżera ${row.name}?`,
    mailed
      ? `Wysyłałem Państwu maila o karcie stałego gościa w telefonie, pewnie utonął w skrzynce, więc dzwonię na minutę.`
      : `Dzwonię na minutę, bo robimy dla takich lokali jak ${row.name} kartę stałego gościa w telefonie.`,
    opener ? `${opener[0].toUpperCase()}${opener.slice(1)}` : null,
    `Działa tak: gość skanuje kod przy kasie, karta wpada mu do Apple albo Google Wallet, bez aplikacji. Zbiera pieczątki, wraca po nagrodę, a karta sama prosi go o opinię w Google.`,
    `W jednej restauracji w Lublinie dało to 80 nowych opinii w Google w pierwszy miesiąc, a co trzeci gość z kartą wrócił.`,
    `Pierwsze 14 dni są za darmo, potem 99 zł netto miesięcznie, bez umowy na czas określony.`,
    near
      ? `Mogę wpaść na 10 minut i pokazać to na Państwa telefonie. Pasuje jutro przed południem czy raczej po 15?`
      : `Mogę pokazać to w 10 minut online, na Państwa telefonie. Pasuje jutro przed południem czy raczej po 15?`,
  ].filter((l): l is string => Boolean(l));
  const objections = [
    { q: "Nie mam czasu", a: "Rozumiem, dlatego proszę o 10 minut i konkretny termin. Kiedy jest u Państwa najspokojniej, przed otwarciem?" },
    { q: "Mamy już kartę papierową", a: "Świetnie, to znaczy, że goście wracają. Papierowa ginie w portfelu i nie zbiera opinii w Google. Przeniesiemy ją do telefonu w 3 dni, 14 dni za darmo, porównają Państwo." },
    { q: "Ile to kosztuje?", a: "99 zł netto miesięcznie za lokal, bez umowy na czas określony, pierwsze 14 dni za darmo. Pakiet Rozwój na kilka lokali to 199 zł." },
    { q: "Proszę wysłać maila", a: "Wyślę od razu, a żeby nie zginął: zadzwonię w czwartek o 11, dobrze? Jaki adres i do kogo?" },
    { q: "Nie jestem zainteresowany", a: "Jasne, dziękuję za rozmowę. Zostawię tylko link, gdyby temat opinii w Google wrócił." },
    { q: "Goście i tak wracają", a: "To najlepszy moment, bo karta liczy tych gości z imienia i daje Państwu kanał, żeby do nich napisać w słabszy dzień. Pokażę w 10 minut." },
  ];
  return { lines, objections };
}
