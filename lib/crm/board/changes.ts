// Ostatnie zmiany na tablicy — żeby wchodząc widzieć, co druga osoba ruszyła. Czysty moduł (testy).

import type { CrmContent, CrmNote, CrmTask } from "../types";

export interface BoardChange {
  kind: "notatka" | "zadanie" | "treść";
  id: string;
  title: string;
  by: string | null;
  at: string;
}

export function recentChanges(notes: CrmNote[], tasks: CrmTask[], content: CrmContent[], limit = 8): BoardChange[] {
  const all: BoardChange[] = [
    ...notes.map((n) => ({ kind: "notatka" as const, id: n.id, title: n.title, by: n.updated_by, at: n.updated_at })),
    ...tasks.map((t) => ({ kind: "zadanie" as const, id: t.id, title: t.title, by: t.assigned_to ?? t.created_by, at: t.updated_at })),
    ...content.map((c) => ({ kind: "treść" as const, id: c.id, title: c.hook ?? "(bez tytułu)", by: null, at: c.updated_at })),
  ];
  return all.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
