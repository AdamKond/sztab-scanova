// Tablica — wspólne miejsce Adama i Oliwiera: cele, plan marketingowy i ustalenia
// (notatki), zadania (kto, do kiedy), plan treści i protokoły ze spotkań.
// Każdy edytuje wszystko; co 20 s strona dociąga zmiany drugiej osoby.

import Link from "next/link";
import Topbar from "@/components/shell/Topbar";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import ActionForm, { SubmitButton } from "@/components/crm/ActionForm";
import { Input, Textarea } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import LiveRefresh from "@/components/tablica/LiveRefresh";
import NoteCard from "@/components/tablica/NoteCard";
import TaskBoard from "@/components/tablica/TaskBoard";
import ContentBoard from "@/components/tablica/ContentBoard";
import Goals, { type GoalProgress } from "@/components/tablica/Goals";
import { requireStaff } from "@/lib/auth";
import { listContent, listGoals, listNotes, listTasks } from "@/lib/crm/board/queries";
import { recentChanges } from "@/lib/crm/board/changes";
import { createMeeting, createNote } from "@/lib/crm/board/actions";
import { agoLabel, isMeetingNote, personName } from "@/lib/crm/board/people";
import { listLeads, listStageHistory, listActivities } from "@/lib/crm/queries";

type Tab = "plan" | "zadania" | "tresci" | "spotkania";
const TABS: { key: Tab; label: string }[] = [
  { key: "plan", label: "Plan i ustalenia" },
  { key: "zadania", label: "Zadania" },
  { key: "tresci", label: "Treści" },
  { key: "spotkania", label: "Spotkania" },
];

export default async function TablicaPage({ searchParams }: { searchParams: Promise<{ zakladka?: string; notatka?: string; edytuj?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const tab: Tab = (TABS.find((t) => t.key === sp.zakladka)?.key ?? "plan") as Tab;
  const [notes, tasks, content, goals, leads, history, activities] = await Promise.all([
    listNotes(),
    listTasks(),
    listContent(),
    listGoals(),
    listLeads(),
    listStageHistory(),
    listActivities(),
  ]);
  const meetings = notes.filter((n) => isMeetingNote(n.title)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const plan = notes.filter((n) => !isMeetingNote(n.title));
  const changes = recentChanges(notes, tasks, content);
  const openTasks = tasks.filter((t) => t.status === "otwarte").length;

  // Postęp celów z systemu. Demo i kontakty z decydentem liczymy z historii etapów
  // w oknie celu — lead utracony po demo nadal liczy się jako demo.
  const progressFor = (startsOn: string, endsOn: string): GoalProgress => {
    const inWindow = (iso: string) => {
      const d = iso.slice(0, 10);
      return d >= startsOn && d <= endsOn;
    };
    return {
      platni_klienci: leads.filter((l) => l.status === "platny_klient").length,
      piloty: leads.filter((l) => l.status === "pilot_aktywny" || l.status === "platny_klient").length,
      demo: new Set(history.filter((h) => h.to_status === "demo_wykonane" && inWindow(h.changed_at)).map((h) => h.lead_id)).size,
      kontakty_z_decydentem: new Set(history.filter((h) => h.to_status === "kontakt_zdecydentem" && inWindow(h.changed_at)).map((h) => h.lead_id)).size,
      aktywnosci: activities.filter((a) => inWindow(a.happened_at)).length,
      mrr: leads.filter((l) => l.status === "platny_klient").reduce((s, l) => s + (l.monthly_revenue ?? 0), 0),
    };
  };
  // Jeden wspólny postęp (cele zwykle mają to samo okno); różne okna — pierwszy aktywny.
  const refGoal = goals.find((g) => g.active) ?? goals[0];
  const progress = refGoal ? progressFor(refGoal.starts_on, refGoal.ends_on) : {};

  return (
    <>
      <LiveRefresh />
      <Topbar
        title="Tablica"
        subtitle={`Wspólna dla Adama i Oliwiera. ${openTasks} otwartych zadań · ${plan.length} notatek · ${meetings.length} spotkań · ${content.filter((c) => c.status !== "archiwum").length} materiałów. Zmiany drugiej osoby pojawiają się same.`}
        actions={
          <form action={createMeeting}>
            <button type="submit" className={buttonClass("primary", "md")}>
              Nowe spotkanie
            </button>
          </form>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => {
            const active = tab === t.key;
            const count = t.key === "zadania" ? openTasks : t.key === "spotkania" ? meetings.length : t.key === "tresci" ? content.filter((c) => c.status !== "archiwum" && c.status !== "opublikowane").length : plan.length;
            return (
              <Link key={t.key} href={t.key === "plan" ? "/tablica" : `/tablica?zakladka=${t.key}`} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${active ? "bg-ink text-white" : "bg-surface text-ink-2 shadow-card hover:text-ink"}`}>
                {t.label} <span className={`tabular ${active ? "text-white/70" : "text-ink-3"}`}>{count}</span>
              </Link>
            );
          })}
        </div>
      </Topbar>

      <div className="anim-in space-y-5">
        {changes.length > 0 ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[12.5px] text-ink-3">
            <span className="font-semibold text-ink-2">Ostatnio:</span>
            {changes.slice(0, 5).map((c) => (
              <span key={`${c.kind}-${c.id}`}>
                {c.kind} „{c.title.length > 40 ? `${c.title.slice(0, 38)}…` : c.title}” · {c.by ? personName(c.by) : "—"} · {agoLabel(c.at)}
              </span>
            ))}
          </div>
        ) : null}

        {tab === "plan" ? (
          <>
            <Goals goals={goals} progress={progress} />
            {plan.length === 0 ? <EmptyState title="Pusta tablica" hint="Dodaj pierwszą notatkę: plan na miesiąc, kanały, ustalenia." /> : null}
            {plan.map((n) => (
              <NoteCard key={n.id} note={n} startEditing={sp.notatka === n.id && sp.edytuj === "1"} />
            ))}
            <Card>
              <ActionForm action={createNote} resetOnSuccess onSuccessMessage="Dodano" className="space-y-2">
                <Input name="title" placeholder="Nowa notatka: tytuł (np. Plan na styczeń, Kanały, Pomysły)" required />
                <Textarea name="content_md" rows={3} placeholder="Treść (markdown). Można zostawić puste i dopisać później." />
                <SubmitButton size="sm">Dodaj notatkę</SubmitButton>
              </ActionForm>
            </Card>
          </>
        ) : null}

        {tab === "zadania" ? <TaskBoard tasks={tasks} /> : null}

        {tab === "tresci" ? <ContentBoard items={content} /> : null}

        {tab === "spotkania" ? (
          <>
            <p className="px-1 text-[13.5px] text-ink-2">
              „Nowe spotkanie” tworzy protokół z liczbami z systemu (klienci, rozmowy, maile, DM-y, telefony). W trakcie dopisujecie decyzje i zadania; zadania dodajcie też w zakładce Zadania, żeby miały właściciela i termin.
            </p>
            {meetings.length === 0 ? <EmptyState title="Jeszcze nie było spotkania w Sztabie" hint="Kliknij „Nowe spotkanie” u góry." /> : null}
            {meetings.map((n, i) => (
              <NoteCard key={n.id} note={n} canMove={false} collapsed={i > 0 && sp.notatka !== n.id} startEditing={sp.notatka === n.id && sp.edytuj === "1"} />
            ))}
          </>
        ) : null}
      </div>
    </>
  );
}
