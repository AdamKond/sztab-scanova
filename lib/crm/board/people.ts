// Kto jest kim na tablicy. Dwie osoby, więc mapa zamiast tabeli użytkowników.
// Czysty moduł (UI też go używa).

export const PEOPLE: { key: string; name: string; emails: string[] }[] = [
  { key: "adam", name: "Adam", emails: ["kondracki.bartosz@gmail.com", "absolusq@gmail.com"] },
  { key: "oliwier", name: "Oliwier", emails: ["oli07kepa@gmail.com"] },
];

/** „Adam” / „Oliwier” z adresu e-mail; obcy adres → część przed @. */
export function personName(email: string | null | undefined): string {
  if (!email) return "—";
  const e = email.trim().toLowerCase();
  const p = PEOPLE.find((x) => x.emails.includes(e) || x.key === e);
  return p ? p.name : e.split("@")[0];
}

/** Klucz osoby (adam/oliwier) z e-maila albo klucza; null, gdy nieznany. */
export function personKey(emailOrKey: string | null | undefined): string | null {
  if (!emailOrKey) return null;
  const e = emailOrKey.trim().toLowerCase();
  const p = PEOPLE.find((x) => x.emails.includes(e) || x.key === e);
  return p ? p.key : null;
}

/** „przed chwilą”, „5 min temu”, „wczoraj 14:02”, „12.12 09:30”. */
export function agoLabel(iso: string, now: Date = new Date()): string {
  const ms = now.getTime() - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return "przed chwilą";
  if (min < 60) return `${min} min temu`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} godz. temu`;
  const d = Math.round(h / 24);
  if (d === 1) return "wczoraj";
  if (d < 7) return `${d} dni temu`;
  const dt = new Date(iso);
  return `${String(dt.getDate()).padStart(2, "0")}.${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

/** Notatka jest protokołem ze spotkania, gdy tytuł zaczyna się od „Spotkanie”. */
export function isMeetingNote(title: string): boolean {
  return /^spotkanie\b/i.test(title.trim());
}
