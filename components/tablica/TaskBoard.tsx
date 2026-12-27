"use client";

// Zadania we dwoje: kolumny Adam / Oliwier / wspólne, odhaczanie jednym
// kliknięciem, termin i priorytet. Zrobione zwijają się na dół.

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Card, { CardTitle } from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { createTask, deleteTask, toggleTask, updateTask } from "@/lib/crm/board/actions";
import { PEOPLE, personKey, personName } from "@/lib/crm/board/people";
import { TASK_PRIORITY_LABELS } from "@/lib/crm/constants";
import { shortDate, warsawDateOf, warsawToday } from "@/lib/crm/dates";
import type { CrmTask } from "@/lib/crm/types";

type Col = "adam" | "oliwier" | "wspolne";
const COLS: { key: Col; label: string }[] = [
  { key: "adam", label: "Adam" },
  { key: "oliwier", label: "Oliwier" },
  { key: "wspolne", label: "Wspólne / nieprzypisane" },
];

function colOf(t: CrmTask): Col {
  const k = personKey(t.assigned_to);
  return k === "adam" || k === "oliwier" ? k : "wspolne";
}

function TaskRow({ task, today }: { task: CrmTask; today: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState(task.status === "zrobione");
  const [pending, startTransition] = useTransition();
  const dueDay = task.due_at ? warsawDateOf(task.due_at) : null;
  const overdue = dueDay && !done && dueDay < today;

  function toggle() {
    const next = !done;
    setDone(next);
    startTransition(async () => {
      const r = await toggleTask(task.id, next);
      if (r.error) setDone(!next);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <li className="rounded-xl bg-canvas p-3">
        <form
          className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => {
              await updateTask(task.id, fd);
              setEditing(false);
              router.refresh();
            });
          }}
        >
          <Input name="title" defaultValue={task.title} className="h-9 text-[13.5px]" required />
          <Select name="assigned_to" defaultValue={colOf(task) === "wspolne" ? "" : colOf(task)} className="h-9 w-32 text-[13px]">
            <option value="">wspólne</option>
            {PEOPLE.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input name="due_day" type="date" defaultValue={dueDay ?? ""} className="h-9 w-40 text-[13px]" />
          <Select name="priority" defaultValue={task.priority} className="h-9 w-28 text-[13px]">
            {(Object.keys(TASK_PRIORITY_LABELS) as (keyof typeof TASK_PRIORITY_LABELS)[]).map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABELS[p]}
              </option>
            ))}
          </Select>
          <div className="flex gap-1">
            <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
              Zapisz
            </button>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setEditing(false)}>
              Anuluj
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="group flex items-start gap-2.5 rounded-xl px-2 py-2 hover:bg-canvas">
      <input type="checkbox" checked={done} onChange={toggle} className="mt-1 h-4 w-4 accent-[#0071e3]" aria-label="Zrobione" />
      <button type="button" onClick={() => setEditing(true)} className="min-w-0 flex-1 text-left">
        <div className={`text-[14px] ${done ? "text-ink-3 line-through" : "text-ink"}`}>{task.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-ink-3">
          {dueDay ? <span className={overdue ? "font-semibold text-danger" : dueDay === today ? "font-semibold text-accent" : ""}>{overdue ? `po terminie ${shortDate(dueDay)}` : dueDay === today ? "dziś" : `do ${shortDate(dueDay)}`}</span> : null}
          {task.priority === "wysoki" ? <Badge tone="warning">ważne</Badge> : null}
          <span>dodał {personName(task.created_by)}</span>
        </div>
      </button>
      <button
        type="button"
        className="shrink-0 text-[12px] text-ink-3 opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
        onClick={() => startTransition(async () => void (await deleteTask(task.id), router.refresh()))}
      >
        usuń
      </button>
    </li>
  );
}

export default function TaskBoard({ tasks }: { tasks: CrmTask[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const today = warsawToday();

  const grouped = useMemo(() => {
    const g: Record<Col, { open: CrmTask[]; done: CrmTask[] }> = { adam: { open: [], done: [] }, oliwier: { open: [], done: [] }, wspolne: { open: [], done: [] } };
    const byDue = (a: CrmTask, b: CrmTask) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999") || a.created_at.localeCompare(b.created_at);
    for (const t of tasks) {
      if (t.status === "anulowane") continue;
      g[colOf(t)][t.status === "zrobione" ? "done" : "open"].push(t);
    }
    for (const c of COLS) {
      g[c.key].open.sort(byDue);
      g[c.key].done.sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
    }
    return g;
  }, [tasks]);

  return (
    <div className="space-y-4">
      <Card padding="sm">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            setError(null);
            startTransition(async () => {
              const r = await createTask(fd);
              if (r.error) setError(r.error);
              else {
                form.reset();
                router.refresh();
              }
            });
          }}
        >
          <Input name="title" placeholder="Nowe zadanie… (Enter dodaje)" className="h-10 min-w-[240px] flex-1" required autoComplete="off" />
          <Select name="assigned_to" defaultValue="wspolne" className="h-10 w-36 text-[13.5px]">
            <option value="wspolne">wspólne</option>
            {PEOPLE.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input name="due_day" type="date" className="h-10 w-40 text-[13.5px]" />
          <Select name="priority" defaultValue="normalny" className="h-10 w-28 text-[13.5px]">
            <option value="normalny">zwykłe</option>
            <option value="wysoki">ważne</option>
            <option value="niski">kiedyś</option>
          </Select>
          <button type="submit" className={buttonClass("primary", "md")} disabled={pending}>
            Dodaj
          </button>
        </form>
        {error ? <p className="mt-2 text-[13px] font-medium text-danger">{error}</p> : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {COLS.map((c) => {
          const g = grouped[c.key];
          return (
            <Card key={c.key}>
              <CardTitle count={g.open.length}>{c.label}</CardTitle>
              {g.open.length === 0 ? <p className="text-[13px] text-ink-3">Nic otwartego.</p> : (
                <ul className="-mx-2 space-y-0.5">
                  {g.open.map((t) => (
                    <TaskRow key={t.id} task={t} today={today} />
                  ))}
                </ul>
              )}
              {g.done.length > 0 ? (
                <div className="mt-3 border-t border-line/70 pt-2">
                  <button type="button" className="text-[12px] font-semibold text-ink-3 hover:text-ink" onClick={() => setShowDone((v) => !v)}>
                    {showDone ? "Ukryj zrobione" : `Zrobione: ${g.done.length}`}
                  </button>
                  {showDone ? (
                    <ul className="-mx-2 mt-1 space-y-0.5">
                      {g.done.slice(0, 20).map((t) => (
                        <TaskRow key={t.id} task={t} today={today} />
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
