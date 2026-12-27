import "server-only";

// Odczyty tablicy: notatki (plan, protokoły), zadania, treści, cele.
// Tabele z migracji 002/003 — do tej pory nieużywane w UI.

import { getServiceClient } from "@/lib/supabase/service";
import { selectAll } from "@/lib/db";
import type { CrmContent, CrmNote, CrmTask, SalesGoal } from "../types";

export async function listNotes(): Promise<CrmNote[]> {
  const db = getServiceClient();
  return selectAll<CrmNote>(db, "crm_notes", { orderBy: { column: "sort_order", ascending: true } });
}

export async function getNote(id: string): Promise<CrmNote | null> {
  const db = getServiceClient();
  const { data, error } = await db.from("crm_notes").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Błąd bazy przy odczycie notatki: ${error.message}`);
  return (data as CrmNote) ?? null;
}

export async function listTasks(): Promise<CrmTask[]> {
  const db = getServiceClient();
  return selectAll<CrmTask>(db, "crm_tasks", { orderBy: { column: "created_at", ascending: false } });
}

export async function listContent(): Promise<CrmContent[]> {
  const db = getServiceClient();
  return selectAll<CrmContent>(db, "crm_content", { orderBy: { column: "created_at", ascending: false } });
}

export async function listGoals(): Promise<SalesGoal[]> {
  const db = getServiceClient();
  const rows = await selectAll<SalesGoal>(db, "sales_goals", { orderBy: { column: "ends_on", ascending: true } });
  return rows.map((g) => ({ ...g, target_value: Number(g.target_value) }));
}

/** Aktywny cel na dziś (najbliższy koniec); null, gdy nic nie ustawiono. */
export async function activeGoal(today: string): Promise<SalesGoal | null> {
  const goals = await listGoals();
  return goals.find((g) => g.active && g.starts_on <= today && g.ends_on >= today) ?? goals.find((g) => g.active) ?? null;
}
