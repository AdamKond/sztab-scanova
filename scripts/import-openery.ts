// Wgrywa pierwsze zdania pod lokale (OPENER:) do crm_mail_queue.note.
//
//   npx tsx scripts/import-openery.ts <plik.json|katalog> [--wykonaj] [--nadpisz]
//
// Plik: JSON z tablicą {id, opener} (id = crm_mail_queue.id) — tak zapisują
// agenci / scripts/personalizuj.ts. Katalog = wszystkie *.json w nim.
// Odrzuca zdania bez polskich znaków diakrytycznych tam, gdzie ich brak jest
// podejrzany, dłuższe niż 220 znaków i zawierające liczby ocen/opinii, których
// nie mamy w danych (ochrona przed zmyśleniem).

import { createClient } from "@supabase/supabase-js";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { openerOf, withOpener } from "../lib/crm/outreach/opener";
import { flag, loadEnvLocal } from "./_env";

interface Item {
  id: string;
  opener: string | null;
}

export function validateOpener(o: string | null | undefined): string | null {
  if (!o) return "pusty";
  const t = o.replace(/\s+/g, " ").trim();
  if (t.length < 25) return "za krótki";
  if (t.length > 220) return "za długi";
  if (/https?:|www\./i.test(t)) return "link";
  if (/\d[,.]\d\s*(gwiazd|★|\/5)|\d+\s*opini/i.test(t)) return "zmyślone liczby opinii";
  if (/świetn|wspania|niesamowit|fantastyczn|rewelacyjn|genialn/i.test(t)) return "pochlebstwo";
  if (!/[ąćęłńóśźż]/i.test(t) && /\b(sie|ze|rowniez|wlasn|kazd|zyj|wrac|smak)\b/i.test(t)) return "brak polskich znaków";
  return null;
}

function readItems(target: string): Item[] {
  const files = statSync(target).isDirectory()
    ? readdirSync(target).filter((f) => f.endsWith(".json")).map((f) => path.join(target, f))
    : [target];
  const out: Item[] = [];
  for (const f of files) {
    const raw = JSON.parse(readFileSync(f, "utf8")) as unknown;
    const arr = Array.isArray(raw) ? raw : (raw as { items?: unknown[] }).items ?? [];
    for (const x of arr as Record<string, unknown>[]) {
      if (typeof x.id === "string") out.push({ id: x.id, opener: typeof x.opener === "string" ? x.opener : null });
    }
  }
  return out;
}

async function main() {
  loadEnvLocal();
  const target = process.argv[2];
  if (!target) throw new Error("Podaj plik JSON albo katalog.");
  const run = flag("wykonaj");
  const overwrite = flag("nadpisz");
  const items = readItems(target);
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
  const ids = [...new Set(items.map((i) => i.id))];
  const rows = new Map<string, { id: string; name: string; note: string | null }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("crm_mail_queue").select("id,name,note").in("id", ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as { id: string; name: string; note: string | null }[]) rows.set(r.id, r);
  }
  let ok = 0;
  let skipped = 0;
  const rejected: string[] = [];
  const updates: { id: string; note: string }[] = [];
  for (const it of items) {
    const row = rows.get(it.id);
    if (!row) {
      rejected.push(`${it.id}: brak w kolejce`);
      continue;
    }
    const why = validateOpener(it.opener);
    if (why) {
      rejected.push(`${row.name}: ${why} — „${it.opener ?? ""}”`);
      continue;
    }
    if (openerOf(row.note) && !overwrite) {
      skipped += 1;
      continue;
    }
    updates.push({ id: it.id, note: withOpener(row.note, it.opener) });
    ok += 1;
  }
  for (const r of rejected) console.log(`ODRZUCONE  ${r}`);
  console.log(`\nDo zapisu: ${ok}, pominięte (już mają opener): ${skipped}, odrzucone: ${rejected.length}.`);
  if (!run) {
    for (const u of updates.slice(0, 5)) console.log(`  ${rows.get(u.id)!.name}: „${openerOf(u.note)}”`);
    console.log("Podgląd. Dodaj --wykonaj, żeby zapisać (--nadpisz nadpisuje istniejące).");
    return;
  }
  let done = 0;
  for (const u of updates) {
    const { error } = await db.from("crm_mail_queue").update({ note: u.note }).eq("id", u.id);
    if (error) console.error(u.id, error.message);
    else done += 1;
  }
  console.log(`Zapisano ${done} pierwszych zdań.`);
}

if (process.argv[1]?.endsWith("import-openery.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
