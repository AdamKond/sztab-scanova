// Szablon protokołu ze spotkania: liczby z systemu wklejone automatycznie,
// reszta do wypełnienia w trakcie. Czysty moduł.

import { fullDate } from "../dates";

export interface MeetingNumbers {
  paying: number;
  pilots: number;
  conversations: number;
  due: number;
  mailQueued: number;
  mailSent7d: number;
  mailReplied: number;
  mailPaused: boolean;
  dmSent7d: number;
  calls7d: number;
  callsInterested: number;
  openTasks: number;
}

export function meetingTitle(day: string): string {
  return `Spotkanie ${fullDate(day)}`;
}

export function meetingTemplate(day: string, n: MeetingNumbers): string {
  return [
    `_Protokół ze spotkania ${fullDate(day)}. Liczby wstawił Sztab w chwili utworzenia; resztę piszecie w trakcie._`,
    "",
    "## 1. Liczby z tygodnia",
    "",
    "| Co | Stan |",
    "|---|---|",
    `| Płacący klienci | ${n.paying} |`,
    `| Piloty (14 dni) | ${n.pilots} |`,
    `| Aktywne rozmowy / do ruszenia | ${n.conversations} / ${n.due} |`,
    `| Maile: w kolejce / wysłane 7 dni / odpowiedzi | ${n.mailQueued} / ${n.mailSent7d} / ${n.mailReplied}${n.mailPaused ? " (wysyłka WSTRZYMANA)" : ""} |`,
    `| DM-y wysłane 7 dni | ${n.dmSent7d} |`,
    `| Telefony 7 dni / zainteresowani łącznie | ${n.calls7d} / ${n.callsInterested} |`,
    `| Otwarte zadania na tablicy | ${n.openTasks} |`,
    "",
    "## 2. Co zadziałało, co nie",
    "",
    "- ",
    "",
    "## 3. Decyzje",
    "",
    "- ",
    "",
    "## 4. Zadania na następny tydzień",
    "",
    "_Każde zadanie dopisz też w zakładce Zadania (kto, do kiedy)._",
    "",
    "- Adam: ",
    "- Oliwier: ",
    "",
    "## 5. Następne spotkanie",
    "",
    "- Kiedy: ",
  ].join("\n");
}
