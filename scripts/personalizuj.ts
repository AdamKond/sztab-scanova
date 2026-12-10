// Pisze pierwsze zdanie pod każdy lokal z kolejki maili (OPENER:) na podstawie
// faktów ze strony (docs/research-2026-12/fakty-strony.json) — przez Claude API.
//
//   export ANTHROPIC_API_KEY=sk-ant-...
//   npx tsx scripts/personalizuj.ts [--limit=200] [--model=claude-sonnet-5] [--tylko=Lublin,Rzeszów] [--wykonaj]
//
// Bez --wykonaj zapisuje tylko plik docs/research-2026-12/openery-api.json
// (do przejrzenia; import: scripts/import-openery.ts). Z --wykonaj od razu
// zapisuje do bazy przez tę samą walidację (validateOpener).
//
// Zasady zdania (te same, co dla agentów — docs/research-2026-12/README.md):
// 1 zdanie, 12–28 słów, po polsku z polskimi znakami, o TYM lokalu (konkret ze strony:
// specjalność, ulica/dzielnica, rok, własny wypiek/palarnia, śniadania, drugi lokal),
// bez pochlebstw, bez liczb opinii/ocen (nie mamy ich), bez linków, bez „Dzień dobry”.
// Zdanie ma brzmieć jak od człowieka, który naprawdę zajrzał na stronę.

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { openerOf, withOpener } from "../lib/crm/outreach/opener";
import { byPriority } from "../lib/crm/outreach/score";
import { arg, flag, loadEnvLocal } from "./_env";
import { validateOpener } from "./import-openery";

interface Facts {
  id: string;
  name: string;
  city: string | null;
  niche: string;
  www: string;
  note: string | null;
  ok: boolean;
  title?: string;
  description?: string;
  headings?: string[];
  excerpt?: string;
  flags?: string[];
  year?: string | null;
}

const SYSTEM = `Piszesz pierwsze zdanie zimnego maila do właściciela lokalu gastronomicznego w Polsce. Nadawca: Adam ze Scanovy (Lublin), robi karty stałego gościa w Apple/Google Wallet. Zdanie otwiera mail po "Dzień dobry," i ma pokazać, że nadawca naprawdę zajrzał na stronę tego lokalu.

Zasady:
- JEDNO zdanie, 12–28 słów, po polsku, z polskimi znakami.
- Konkret z faktów: specjalność, danie, ulica lub dzielnica, rok, własny wypiek, palarnia, śniadania, drugi lokal, ogród, wege. Jeden konkret wystarczy.
- Naturalny ton, jak kolega z branży; wolno zacząć od "Piszę, bo…", "Zajrzałem na Waszą stronę…", "Widzę, że…".
- Forma "Wy/Wasz" (nie "Państwo").
- ZAKAZ: pochlebstw (świetne, wspaniałe, niesamowite), liczb opinii/ocen, linków, nazw portali dowozu, "Dzień dobry", zdań o Scanovie, cudzysłowów wokół całości.
- Jeśli fakty są puste albo tylko ogólne, napisz zdanie oparte na nazwie i branży w tym mieście, ale BEZ zmyślania szczegółów; jeśli nawet to niemożliwe, zwróć null.

Odpowiadasz WYŁĄCZNIE JSON-em: tablica obiektów {"id": "...", "opener": "..." | null} w tej samej kolejności.`;

function describe(f: Facts): string {
  const parts = [`id: ${f.id}`, `nazwa: ${f.name}`, `miasto: ${f.city ?? "?"}`, `branża: ${f.niche}`];
  if (f.note) parts.push(`notatka OSM: ${f.note.replace(/\n.*$/s, "").slice(0, 160)}`);
  if (f.title) parts.push(`tytuł strony: ${f.title}`);
  if (f.description) parts.push(`opis: ${f.description}`);
  if (f.headings?.length) parts.push(`nagłówki: ${f.headings.slice(0, 6).join(" | ")}`);
  if (f.excerpt) parts.push(`tekst: ${f.excerpt.slice(0, 450)}`);
  if (f.flags?.length) parts.push(`sygnały: ${f.flags.join(", ")}`);
  if (f.year) parts.push(`rok: ${f.year}`);
  return parts.join("\n");
}

async function main() {
  loadEnvLocal();
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Brak ANTHROPIC_API_KEY (export ANTHROPIC_API_KEY=sk-ant-...).");
  const limit = Number(arg("limit", "200"));
  const model = arg("model", process.env.SZTAB_AI_MODEL || "claude-sonnet-5");
  const only = arg("tylko", "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const run = flag("wykonaj");
  const FACTS = arg("fakty", "docs/research-2026-12/fakty-strony.json");
  const OUT = arg("out", "docs/research-2026-12/openery-api.json");
  if (!existsSync(FACTS)) throw new Error(`Brak ${FACTS} — uruchom scripts/zbadaj-strony.ts.`);
  const facts = JSON.parse(readFileSync(FACTS, "utf8")) as Facts[];
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
  const current = new Map<string, { note: string | null; phone: string | null; email: string; status: string }>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("crm_mail_queue").select("id,note,phone,email,status").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as { id: string; note: string | null; phone: string | null; email: string; status: string }[]) current.set(r.id, r);
    if (!data || data.length < 1000) break;
  }
  const todo = facts
    .filter((f) => {
      const c = current.get(f.id);
      if (!c || c.status !== "oczekuje" || openerOf(c.note)) return false;
      if (only.length && !only.includes((f.city ?? "").toLowerCase())) return false;
      return true;
    })
    .map((f) => ({ ...f, note: current.get(f.id)?.note ?? f.note, phone: current.get(f.id)?.phone ?? null, email: current.get(f.id)?.email ?? null }))
    .sort(byPriority)
    .slice(0, limit);
  console.log(`Do napisania: ${todo.length} (model ${model})`);
  const client = new Anthropic();
  const results: { id: string; opener: string | null }[] = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, "utf8")) as { id: string; opener: string | null }[]) : [];
  const have = new Set(results.map((r) => r.id));
  for (let i = 0; i < todo.length; i += 8) {
    const batch = todo.slice(i, i + 8).filter((f) => !have.has(f.id));
    if (batch.length === 0) continue;
    const msg = await client.messages.create({
      model,
      max_tokens: 1500,
      system: SYSTEM,
      messages: [{ role: "user", content: batch.map(describe).join("\n\n---\n\n") }],
    });
    const text = msg.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const json = text.slice(text.indexOf("["), text.lastIndexOf("]") + 1);
    let parsed: { id: string; opener: string | null }[] = [];
    try {
      parsed = JSON.parse(json);
    } catch {
      console.error("Nie udało się sparsować odpowiedzi modelu:", text.slice(0, 200));
      continue;
    }
    for (const p of parsed) {
      const why = validateOpener(p.opener);
      results.push({ id: p.id, opener: why ? null : p.opener });
      const name = batch.find((b) => b.id === p.id)?.name ?? p.id;
      console.log(`${why ? "✗" : "✓"} ${name}: ${p.opener ?? "null"}${why ? ` (${why})` : ""}`);
    }
    writeFileSync(OUT, JSON.stringify(results, null, 1));
  }
  console.log(`Zapisano ${results.filter((r) => r.opener).length} zdań do ${OUT}.`);
  if (!run) {
    console.log("Import do bazy: npx tsx scripts/import-openery.ts " + OUT + " --wykonaj");
    return;
  }
  let done = 0;
  for (const r of results) {
    if (!r.opener) continue;
    const c = current.get(r.id);
    if (!c || openerOf(c.note)) continue;
    const { error } = await db.from("crm_mail_queue").update({ note: withOpener(c.note, r.opener) }).eq("id", r.id);
    if (!error) done += 1;
  }
  console.log(`Zapisano ${done} pierwszych zdań w bazie.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
