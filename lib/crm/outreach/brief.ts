import "server-only";

// Treść porannej odprawy — czysta funkcja czytająca bazę; wysyła ją /api/cron/odprawa,
// podgląd: npx tsx scripts/odprawa.ts.

import { listDmBlitz, listLeads } from "@/lib/crm/queries";
import { conversationsDue, isConversation } from "@/lib/crm/steps";
import { followupQueue, todoQueue } from "@/lib/crm/blitz";
import { fullDate, warsawDateOf, warsawToday, addDays } from "@/lib/crm/dates";
import { getMailSettings, listMailEvents, listMailQueue } from "@/lib/crm/mail/queries";
import { mailCounts } from "@/lib/crm/mail/plan";
import { callQueue } from "@/lib/crm/outreach/calls";

export const SZTAB_URL = () => (process.env.NEXT_PUBLIC_SZTAB_URL?.trim() || "https://sztab-scanova.vercel.app").replace(/\/$/, "");
const SZTAB = SZTAB_URL;

export async function buildBrief(now: Date = new Date()): Promise<{ subject: string; text: string }> {
  const today = warsawToday(now);
  const yesterday = addDays(today, -1);
  const [leads, blitz, mailRows, settings, events] = await Promise.all([listLeads(), listDmBlitz(), listMailQueue(), getMailSettings(), listMailEvents(500)]);
  const due = conversationsDue(leads, today, warsawDateOf);
  const calls = callQueue(mailRows, now);
  const todo = todoQueue(blitz, now.getTime());
  const fu = followupQueue(blitz, now.getTime());
  const mc = mailCounts(mailRows);
  const paying = leads.filter((l) => l.status === "platny_klient").length;
  const pilots = leads.filter((l) => l.status === "pilot_aktywny").length;

  const since = (iso: string) => warsawDateOf(iso) >= yesterday;
  const sentYesterday = events.filter((e) => e.kind === "wyslano" && since(e.created_at) && warsawDateOf(e.created_at) === yesterday).length;
  const repliesNew = events.filter((e) => e.kind === "odpowiedz" && since(e.created_at));
  const bouncesNew = events.filter((e) => e.kind === "odbicie" && since(e.created_at)).length;

  const lines: string[] = [];
  lines.push(`Sztab, ${fullDate(today)}. Cel: 2 płacących klientów do 30.12 — jest ${paying} (pilotów: ${pilots}).`, "");
  lines.push(`1. ROZMOWY DO RUSZENIA: ${due.all.length}${due.overdue.length ? ` (${due.overdue.length} po terminie!)` : ""}`);
  for (const l of due.all.slice(0, 8)) lines.push(`   • ${l.name}${l.city ? ` (${l.city})` : ""} — ${l.next_action ?? "odpisać"} → ${SZTAB()}/rozmowy/${l.id}`);
  if (repliesNew.length) {
    lines.push(`   Nowe odpowiedzi na maile od wczoraj: ${repliesNew.length}`);
    for (const e of repliesNew.slice(0, 5)) lines.push(`   • ${e.email}: ${(e.detail ?? "").slice(0, 120)}`);
  }
  lines.push("");
  lines.push(`2. TELEFONY NA DZIŚ: ${Math.min(10, calls.length)} z ${calls.length} w kolejce → ${SZTAB()}/telefony`);
  for (const c of calls.slice(0, 10)) lines.push(`   • ${c.row.name}${c.row.city ? ` (${c.row.city})` : ""} ${c.row.phone}${c.daysSinceMail !== null ? ` — mail ${c.daysSinceMail} dni temu` : ""}`);
  lines.push("");
  lines.push(`3. DM-Y: ${Math.min(30, todo.length)} nowych do wysłania, ${fu.length} follow-upów → ${SZTAB()}/`);
  lines.push("");
  lines.push(`4. MAILE: ${settings.paused ? "WSTRZYMANE (włącz na ekranie Maile)" : "wysyłają się same"} · wczoraj poszło ${sentYesterday} · w kolejce ${mc.oczekuje} · w sekwencji ${mc.wyslany + mc.followup} · odpowiedziało ${mc.odpowiedzial}${bouncesNew ? ` · nowe odbicia ${bouncesNew}` : ""}`);
  lines.push("", `Rozmowy aktywne: ${leads.filter(isConversation).length}. Wszystko: ${SZTAB()}`);
  const subject = `Odprawa ${fullDate(today)}: ${due.all.length} rozmów, ${Math.min(10, calls.length)} telefonów, ${Math.min(30, todo.length)} DM-ów${repliesNew.length ? `, ${repliesNew.length} nowych odpowiedzi` : ""}`;
  return { subject, text: lines.join("\n") };
}

