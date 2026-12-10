// Wyklucza z wysyłki sieci, hotele i lokale, do których produkt nie pasuje
// (lib/crm/outreach/score.ts → exclusionReason). Status → 'wstrzymany',
// w notatce linia "WYKLUCZONY: powód". Nic nie usuwa.
//
//   npx tsx scripts/wyklucz.ts            # podgląd
//   npx tsx scripts/wyklucz.ts --wykonaj  # zapis

import { createClient } from "@supabase/supabase-js";
import { exclusionReason } from "../lib/crm/outreach/score";
import { EXCLUDED_PREFIX, excludedReasonOf } from "../lib/crm/outreach/opener";
import { flag, loadEnvLocal } from "./_env";

async function main() {
  loadEnvLocal();
  const run = flag("wykonaj");
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
  const rows: { id: string; name: string; email: string; www: string | null; city: string | null; niche: string; note: string | null; status: string; sent_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("crm_mail_queue").select("id,name,email,www,city,niche,note,status,sent_at").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < 1000) break;
  }
  const todo = rows
    .filter((r) => r.status === "oczekuje" && !excludedReasonOf(r.note))
    .map((r) => ({ r, reason: exclusionReason(r) }))
    .filter((x): x is { r: (typeof rows)[number]; reason: string } => x.reason !== null);
  for (const { r, reason } of todo) console.log(`${r.name} (${r.city ?? "?"}) <${r.email}> → ${reason}`);
  console.log(`\nDo wykluczenia: ${todo.length} z ${rows.length}.`);
  if (!run) {
    console.log("Podgląd. Dodaj --wykonaj, żeby zapisać.");
    return;
  }
  let done = 0;
  for (const { r, reason } of todo) {
    const note = `${(r.note ?? "").trimEnd()}\n${EXCLUDED_PREFIX} ${reason}`.trim();
    const { error } = await db.from("crm_mail_queue").update({ status: "wstrzymany", note }).eq("id", r.id);
    if (error) console.error(r.id, error.message);
    else done += 1;
  }
  console.log(`Wstrzymano ${done}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
