// Zasiew wspólnej Tablicy (2026-12-27): cel na styczeń, plan marketingowy jako
// notatka do edycji, pierwsze zadania. Wchodzi tylko tam, gdzie pusto
// (nie nadpisuje tego, co Adam i Oliwier już wpisali).
//
//   npx tsx scripts/zasiej-tablice.ts            # podgląd
//   npx tsx scripts/zasiej-tablice.ts --wykonaj

import { createClient } from "@supabase/supabase-js";
import { flag, loadEnvLocal } from "./_env";

const PLAN_TITLE = "Plan na styczeń 2027: skąd wezmą się klienci";
const PLAN = `_Propozycja do przegadania na pierwszym spotkaniu. Edytujcie śmiało, to Wasza tablica._

## Cel

2 płacących klientów do 31.01.2027 (cel w sekcji wyżej; zmieńcie, jeśli ustalicie inaczej).

## Trzy kanały, jeden rytm dnia (Dziś → sekcje 1–4)

| Kanał | Kto | Ile dziennie | Co jest gotowe |
|---|---|---|---|
| Maile z pierwszym zdaniem pod lokal | system (po włączeniu wysyłki) | 40 na skrzynkę | 1367 adresów w kolejce, 516 z własnym zdaniem, kolejność: Lublin → region → Kraków/Warszawa |
| Telefony 2–10 dni po mailu | Adam (10–12, 14–16) | 10 | 1243 numery, skrypt pod lokal na ekranie Telefony |
| DM-y na Instagramie | Oliwier | 30 | 732 lokale w Bazie, 494 z hookiem |

## Decyzje do podjęcia (na spotkaniu)

- [ ] Włączamy wysyłkę maili? (Maile → „Włącz wysyłkę”; wstrzymana od 23.11)
- [ ] Druga skrzynka nadawcza (Google Workspace na własnej domenie) — kto zakłada, do kiedy
- [ ] Polecenia od Kago i MusiSushi — kto pyta (SMS w Materiałach 07, pkt 4)
- [ ] Podział: Adam telefony i demo, Oliwier DM-y i treści?

## Treści (zakładka Treści)

Pomysły na rolki są w Materiałach 02–06 (trzy koncepty na Kago, bank liczb). Wrzućcie je jako karty w Treściach z datą nagrania.

## Co mierzymy co piątek

Odpowiedzi / zaczepieni per kanał (Maile: „Odpowiedziało”, Telefony: „Zainteresowani”, Baza: „Skuteczność”). Poniżej 2% odpowiedzi na maile po 200 wysłanych = zmieniamy pierwsze zdania albo temat. Poniżej 10% zainteresowanych po 50 telefonach = zmieniamy godzinę i otwarcie.`;

const TASKS: { title: string; assigned_to: string | null; due: string; priority: "wysoki" | "normalny" }[] = [
  { title: "Decyzja: włączyć wysyłkę maili (ekran Maile → Włącz wysyłkę)", assigned_to: "adam", due: "2026-12-29", priority: "wysoki" },
  { title: "Poprosić Kago i MusiSushi o 2 polecenia (SMS z Materiałów 07, pkt 4)", assigned_to: "adam", due: "2026-12-30", priority: "wysoki" },
  { title: "Druga skrzynka nadawcza: Google Workspace na własnej domenie + hasło aplikacji do MAIL_ACCOUNTS", assigned_to: null, due: "2027-01-05", priority: "normalny" },
  { title: "Pierwsze spotkanie na Tablicy: przejść plan na styczeń, podzielić kanały", assigned_to: null, due: "2026-12-30", priority: "normalny" },
  { title: "30 DM-ów dziennie z Dziś (sekcja 3), zacząć od Lublina", assigned_to: "oliwier", due: "2026-12-30", priority: "normalny" },
  { title: "Wrzucić 3 koncepty rolek na Kago (Materiały 06) jako karty w Treściach z datą nagrania", assigned_to: "oliwier", due: "2027-01-03", priority: "normalny" },
];

async function main() {
  loadEnvLocal();
  const run = flag("wykonaj");
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });

  const { data: goals } = await db.from("sales_goals").select("id").eq("active", true);
  const { data: notes } = await db.from("crm_notes").select("id,title,sort_order");
  const { data: tasks } = await db.from("crm_tasks").select("id,title");
  const hasPlan = (notes ?? []).some((n) => n.title === PLAN_TITLE);
  const newTasks = TASKS.filter((t) => !(tasks ?? []).some((x) => x.title === t.title));

  console.log(`Cel aktywny: ${goals?.length ? "jest, nie ruszam" : "brak → dodam „2 płacących klientów do 31.01.2027”"}`);
  console.log(`Notatka „${PLAN_TITLE}”: ${hasPlan ? "jest" : "dodam"}`);
  console.log(`Zadania do dodania: ${newTasks.length}`);
  if (!run) {
    console.log("Podgląd. Dodaj --wykonaj.");
    return;
  }
  if (!goals?.length) {
    const { error } = await db.from("sales_goals").insert({ name: "2 płacących klientów", metric: "platni_klienci", target_value: 2, starts_on: "2026-12-27", ends_on: "2027-01-31", owner: "sztab", active: true });
    if (error) console.error("cel:", error.message);
  }
  if (!hasPlan) {
    const maxOrder = Math.max(0, ...(notes ?? []).map((n) => n.sort_order as number));
    const { error } = await db.from("crm_notes").insert({ title: PLAN_TITLE, content_md: PLAN, sort_order: maxOrder + 5, updated_by: null });
    if (error) console.error("notatka:", error.message);
  }
  for (const t of newTasks) {
    const { error } = await db.from("crm_tasks").insert({ title: t.title, status: "otwarte", priority: t.priority, assigned_to: t.assigned_to, due_at: `${t.due}T09:00:00+01:00`, created_by: "sztab" });
    if (error) console.error("zadanie:", error.message);
  }
  console.log("Gotowe.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
