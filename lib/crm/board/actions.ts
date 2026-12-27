"use server";

// Mutacje tablicy. Każda zaczyna się od guardStaffAction(); autor z sesji.
// Zapis „kto zmienił” idzie w updated_by (notatki) / assigned_to+created_by (zadania).

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guardStaffAction } from "@/lib/auth";
import { getServiceClient } from "@/lib/supabase/service";
import { clampText } from "../normalize";
import { LIMITS, warsawLocalToIso } from "../validation";
import { CONTENT_CHANNELS, CONTENT_FORMATS, CONTENT_STATUSES, GOAL_METRICS, TASK_PRIORITIES } from "../constants";
import type { ActionResult } from "../actions";
import type { ContentChannel, ContentFormat, ContentStatus, GoalMetric, TaskPriority } from "../types";
import { listDmBlitz, listLeads } from "../queries";
import { conversationsDue, isConversation } from "../steps";
import { warsawDateOf, warsawToday } from "../dates";
import { getMailSettings, listMailEvents, listMailQueue } from "../mail/queries";
import { callLogOf } from "../outreach/opener";
import { listNotes, listTasks } from "./queries";
import { meetingTemplate, meetingTitle } from "./meeting";
import { personKey } from "./people";

function revalidate() {
  revalidatePath("/tablica");
  revalidatePath("/");
}

function text(fd: FormData, key: string, max: number = LIMITS.shortText): string | null {
  const v = fd.get(key);
  return typeof v === "string" ? clampText(v, max) : null;
}

// ----------------------------------------------------------------------------
// Notatki (plan, ustalenia, protokoły)
// ----------------------------------------------------------------------------

export async function createNote(formData: FormData): Promise<ActionResult> {
  const user = await guardStaffAction();
  const title = text(formData, "title", 200) ?? "Nowa notatka";
  const content = text(formData, "content_md", 60_000) ?? "";
  const db = getServiceClient();
  const notes = await listNotes();
  const sort_order = (notes.reduce((m, n) => Math.max(m, n.sort_order), 0) || 0) + 10;
  const { data, error } = await db
    .from("crm_notes")
    .insert({ title, content_md: content, sort_order, updated_by: user.email!.toLowerCase() })
    .select("id")
    .single();
  if (error) return { error: `Nie udało się dodać: ${error.message}` };
  revalidate();
  return { ok: true, id: data.id };
}

export async function updateNote(id: string, formData: FormData): Promise<ActionResult> {
  const user = await guardStaffAction();
  const title = text(formData, "title", 200);
  if (!title) return { error: "Tytuł jest wymagany." };
  const content = text(formData, "content_md", 60_000) ?? "";
  const db = getServiceClient();
  const { error } = await db.from("crm_notes").update({ title, content_md: content, updated_by: user.email!.toLowerCase() }).eq("id", id);
  if (error) return { error: `Nie udało się zapisać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function deleteNote(id: string): Promise<ActionResult> {
  await guardStaffAction();
  const db = getServiceClient();
  const { error } = await db.from("crm_notes").delete().eq("id", id);
  if (error) return { error: `Nie udało się usunąć: ${error.message}` };
  revalidate();
  return { ok: true };
}

/** Przesuwa notatkę o jedną pozycję w górę/dół (zamiana sort_order z sąsiadem). */
export async function moveNote(id: string, dir: "up" | "down"): Promise<ActionResult> {
  await guardStaffAction();
  const notes = await listNotes();
  const i = notes.findIndex((n) => n.id === id);
  if (i < 0) return { error: "Nie ma takiej notatki." };
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= notes.length) return { ok: true };
  const a = notes[i];
  const b = notes[j];
  const db = getServiceClient();
  // Zamiana miejscami; gdy wartości są równe (np. zasiew), przesuwany dostaje nową.
  let orderA = b.sort_order;
  const orderB = a.sort_order;
  if (orderA === orderB) orderA = dir === "up" ? orderB - 1 : orderB + 1;
  const r1 = await db.from("crm_notes").update({ sort_order: orderA }).eq("id", a.id);
  const r2 = await db.from("crm_notes").update({ sort_order: orderB }).eq("id", b.id);
  if (r1.error || r2.error) return { error: "Nie udało się przesunąć." };
  revalidate();
  return { ok: true };
}

/** Nowy protokół ze spotkania z liczbami z systemu; przekierowuje do edycji. */
export async function createMeeting(): Promise<void> {
  const user = await guardStaffAction();
  const now = new Date();
  const today = warsawToday(now);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [leads, blitz, mailRows, settings, events, tasks] = await Promise.all([
    listLeads(),
    listDmBlitz(),
    listMailQueue(),
    getMailSettings(),
    listMailEvents(2000),
    listTasks(),
  ]);
  const due = conversationsDue(leads, today, warsawDateOf);
  let callsInterested = 0;
  let calls7d = 0;
  for (const r of mailRows) {
    const log = callLogOf(r.note);
    if (log.some((l) => l.outcome === "zainteresowany")) callsInterested += 1;
    calls7d += log.filter((l) => l.at >= weekAgo).length;
  }
  const numbers = {
    paying: leads.filter((l) => l.status === "platny_klient").length,
    pilots: leads.filter((l) => l.status === "pilot_aktywny").length,
    conversations: leads.filter(isConversation).length,
    due: due.all.length,
    mailQueued: mailRows.filter((r) => r.status === "oczekuje").length,
    mailSent7d: events.filter((e) => e.kind === "wyslano" && e.created_at >= weekAgo).length,
    mailReplied: mailRows.filter((r) => r.status === "odpowiedzial").length,
    mailPaused: settings.paused,
    dmSent7d: blitz.filter((b) => b.sent_at && b.sent_at >= weekAgo).length,
    calls7d,
    callsInterested,
    openTasks: tasks.filter((t) => t.status === "otwarte").length,
  };
  const db = getServiceClient();
  const notes = await listNotes();
  // Protokoły na górze listy spotkań: mniejszy sort_order niż wszystko inne.
  const sort_order = Math.min(0, ...notes.map((n) => n.sort_order)) - 10;
  const { data, error } = await db
    .from("crm_notes")
    .insert({ title: meetingTitle(today), content_md: meetingTemplate(today, numbers), sort_order, updated_by: user.email!.toLowerCase() })
    .select("id")
    .single();
  if (error) throw new Error(`Nie udało się utworzyć protokołu: ${error.message}`);
  revalidate();
  redirect(`/tablica?zakladka=spotkania&notatka=${data.id}&edytuj=1`);
}

// ----------------------------------------------------------------------------
// Zadania
// ----------------------------------------------------------------------------

export async function createTask(formData: FormData): Promise<ActionResult> {
  const user = await guardStaffAction();
  const title = text(formData, "title", LIMITS.title);
  if (!title) return { error: "Wpisz, co jest do zrobienia." };
  const assignedRaw = text(formData, "assigned_to");
  const priorityRaw = text(formData, "priority");
  const db = getServiceClient();
  const { error } = await db.from("crm_tasks").insert({
    title,
    status: "otwarte",
    priority: priorityRaw && (TASK_PRIORITIES as string[]).includes(priorityRaw) ? (priorityRaw as TaskPriority) : "normalny",
    assigned_to: personKey(assignedRaw) ?? (assignedRaw === "wspolne" ? null : personKey(user.email)),
    due_at: warsawLocalToIso(formData.get("due_at")) ?? (formData.get("due_day") ? warsawLocalToIso(String(formData.get("due_day"))) : null),
    created_by: user.email!.toLowerCase(),
  });
  if (error) return { error: `Nie udało się dodać zadania: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function toggleTask(id: string, done: boolean): Promise<ActionResult> {
  await guardStaffAction();
  const db = getServiceClient();
  const { error } = await db
    .from("crm_tasks")
    .update(done ? { status: "zrobione", done_at: new Date().toISOString() } : { status: "otwarte", done_at: null })
    .eq("id", id);
  if (error) return { error: `Nie udało się zapisać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function updateTask(id: string, formData: FormData): Promise<ActionResult> {
  await guardStaffAction();
  const title = text(formData, "title", LIMITS.title);
  if (!title) return { error: "Tytuł zadania nie może być pusty." };
  const assignedRaw = text(formData, "assigned_to");
  const priorityRaw = text(formData, "priority");
  const dueDay = text(formData, "due_day");
  const db = getServiceClient();
  const { error } = await db
    .from("crm_tasks")
    .update({
      title,
      assigned_to: personKey(assignedRaw),
      priority: priorityRaw && (TASK_PRIORITIES as string[]).includes(priorityRaw) ? (priorityRaw as TaskPriority) : "normalny",
      due_at: dueDay ? warsawLocalToIso(dueDay) : null,
    })
    .eq("id", id);
  if (error) return { error: `Nie udało się zapisać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  await guardStaffAction();
  const db = getServiceClient();
  const { error } = await db.from("crm_tasks").delete().eq("id", id);
  if (error) return { error: `Nie udało się usunąć: ${error.message}` };
  revalidate();
  return { ok: true };
}

// ----------------------------------------------------------------------------
// Treści (plan marketingowy: rolki, posty, story)
// ----------------------------------------------------------------------------

export async function createContent(formData: FormData): Promise<ActionResult> {
  await guardStaffAction();
  const hook = text(formData, "hook", LIMITS.title);
  if (!hook) return { error: "Wpisz, o czym jest materiał (hook)." };
  const channelRaw = text(formData, "channel");
  const formatRaw = text(formData, "format");
  const db = getServiceClient();
  const { error } = await db.from("crm_content").insert({
    hook,
    channel: channelRaw && (CONTENT_CHANNELS as string[]).includes(channelRaw) ? (channelRaw as ContentChannel) : "reels",
    format: formatRaw && (CONTENT_FORMATS as string[]).includes(formatRaw) ? (formatRaw as ContentFormat) : "rolka",
    status: "pomysl",
    planned_date: text(formData, "planned_date") || null,
    script_md: text(formData, "script_md", 20_000),
  });
  if (error) return { error: `Nie udało się dodać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function setContentStatus(id: string, status: ContentStatus): Promise<ActionResult> {
  await guardStaffAction();
  if (!(CONTENT_STATUSES as string[]).includes(status)) return { error: "Nieznany status." };
  const db = getServiceClient();
  const patch: Record<string, unknown> = { status };
  if (status === "opublikowane") patch.published_date = warsawToday();
  const { error } = await db.from("crm_content").update(patch).eq("id", id);
  if (error) return { error: `Nie udało się zapisać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function updateContent(id: string, formData: FormData): Promise<ActionResult> {
  await guardStaffAction();
  const hook = text(formData, "hook", LIMITS.title);
  if (!hook) return { error: "Hook nie może być pusty." };
  const channelRaw = text(formData, "channel");
  const formatRaw = text(formData, "format");
  const num = (k: string) => {
    const v = text(formData, k);
    if (!v) return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };
  const db = getServiceClient();
  const { error } = await db
    .from("crm_content")
    .update({
      hook,
      channel: channelRaw && (CONTENT_CHANNELS as string[]).includes(channelRaw) ? channelRaw : "reels",
      format: formatRaw && (CONTENT_FORMATS as string[]).includes(formatRaw) ? formatRaw : "rolka",
      planned_date: text(formData, "planned_date") || null,
      url: text(formData, "url", 500),
      script_md: text(formData, "script_md", 20_000),
      views: num("views"),
      inquiries: num("inquiries"),
    })
    .eq("id", id);
  if (error) return { error: `Nie udało się zapisać: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function deleteContent(id: string): Promise<ActionResult> {
  await guardStaffAction();
  const db = getServiceClient();
  const { error } = await db.from("crm_content").delete().eq("id", id);
  if (error) return { error: `Nie udało się usunąć: ${error.message}` };
  revalidate();
  return { ok: true };
}

// ----------------------------------------------------------------------------
// Cele
// ----------------------------------------------------------------------------

export async function saveGoal(formData: FormData): Promise<ActionResult> {
  const user = await guardStaffAction();
  const id = text(formData, "id");
  const name = text(formData, "name", 160);
  const metricRaw = text(formData, "metric");
  const target = Number(formData.get("target_value"));
  const starts = text(formData, "starts_on");
  const ends = text(formData, "ends_on");
  if (!name) return { error: "Nazwij cel." };
  if (!metricRaw || !(GOAL_METRICS as string[]).includes(metricRaw)) return { error: "Wybierz, co mierzymy." };
  if (!Number.isFinite(target) || target < 0) return { error: "Wartość celu musi być liczbą." };
  if (!starts || !ends || !/^\d{4}-\d{2}-\d{2}$/.test(starts) || !/^\d{4}-\d{2}-\d{2}$/.test(ends) || ends < starts) return { error: "Sprawdź daty celu." };
  const db = getServiceClient();
  const row = { name, metric: metricRaw as GoalMetric, target_value: target, starts_on: starts, ends_on: ends, owner: user.email!.toLowerCase(), active: true };
  const { error } = id ? await db.from("sales_goals").update(row).eq("id", id) : await db.from("sales_goals").insert(row);
  if (error) return { error: `Nie udało się zapisać celu: ${error.message}` };
  revalidate();
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  await guardStaffAction();
  const db = getServiceClient();
  const { error } = await db.from("sales_goals").delete().eq("id", id);
  if (error) return { error: `Nie udało się usunąć: ${error.message}` };
  revalidate();
  return { ok: true };
}

