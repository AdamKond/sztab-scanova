// Przenosi numery telefonów z notatek OSM ("tel +48 ...") i z faktów ze stron
// (docs/research-2026-12/fakty-strony.json) do kolumny crm_mail_queue.phone,
// żeby kolejka Telefonów miała do kogo dzwonić.
//
//   npx tsx scripts/uzupelnij-telefony.ts            # podgląd
//   npx tsx scripts/uzupelnij-telefony.ts --wykonaj  # zapis

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { normalizePhone } from "../lib/crm/normalize";
import { arg, flag, loadEnvLocal } from "./_env";

const FACTS = arg("fakty", "docs/research-2026-12/fakty-strony.json");

function phoneFromNote(note: string | null): string | null {
  if (!note) return null;
  const m = note.match(/tel\.?\s*:?\s*((?:\+?48[\s-]?)?[\d][\d\s-]{7,14}\d)/i);
  if (!m) return null;
  const p = normalizePhone(m[1].split(";")[0]);
  return p && /^\+48\d{9}$/.test(p) ? p : null;
}

async function main() {
  loadEnvLocal();
  const run = flag("wykonaj");
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
  const facts: Record<string, { phones?: string[] }> = {};
  if (existsSync(FACTS)) for (const f of JSON.parse(readFileSync(FACTS, "utf8")) as { id: string; phones?: string[] }[]) facts[f.id] = f;
  const rows: { id: string; name: string; phone: string | null; note: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("crm_mail_queue").select("id,name,phone,note").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as typeof rows));
    if (!data || data.length < 1000) break;
  }
  let fromNote = 0;
  let fromSite = 0;
  const updates: { id: string; phone: string }[] = [];
  for (const r of rows) {
    if (r.phone) continue;
    let p = phoneFromNote(r.note);
    if (p) fromNote += 1;
    else {
      const site = facts[r.id]?.phones?.[0];
      p = site ? normalizePhone(site) : null;
      if (p && !/^\+48\d{9}$/.test(p)) p = null;
      if (p) fromSite += 1;
    }
    if (p) updates.push({ id: r.id, phone: p });
  }
  console.log(`Wierszy: ${rows.length}, już z numerem: ${rows.filter((r) => r.phone).length}, do uzupełnienia: ${updates.length} (z notatki OSM ${fromNote}, ze strony ${fromSite})`);
  if (!run) {
    console.log("Podgląd. Dodaj --wykonaj, żeby zapisać.");
    return;
  }
  let done = 0;
  for (const u of updates) {
    const { error } = await db.from("crm_mail_queue").update({ phone: u.phone }).eq("id", u.id);
    if (error) console.error(u.id, error.message);
    else done += 1;
  }
  console.log(`Zapisano ${done} numerów.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
