"use client";

// Cele zespołu z postępem z systemu (płacący, piloty, rozmowy z decydentem, demo).
// Edytowalne przez obie osoby; Dziś pokazuje aktywny cel w pierwszym kafelku.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Card, { CardTitle } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { deleteGoal, saveGoal } from "@/lib/crm/board/actions";
import { GOAL_METRIC_LABELS, GOAL_METRICS } from "@/lib/crm/constants";
import { daysBetween, fullDate, warsawToday } from "@/lib/crm/dates";
import type { GoalMetric, SalesGoal } from "@/lib/crm/types";

export type GoalProgress = Partial<Record<GoalMetric, number>>;

function GoalForm({ goal, onDone }: { goal?: SalesGoal; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const today = warsawToday();
  return (
    <form
      className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          const r = await saveGoal(fd);
          if (r.error) setError(r.error);
          else {
            onDone();
            router.refresh();
          }
        });
      }}
    >
      {goal ? <input type="hidden" name="id" value={goal.id} /> : null}
      <Input name="name" defaultValue={goal?.name ?? ""} placeholder="Nazwa celu, np. 2 płacących klientów" className="h-9 text-[13.5px]" required />
      <Select name="metric" defaultValue={goal?.metric ?? "platni_klienci"} className="h-9 w-44 text-[13px]">
        {GOAL_METRICS.map((m) => (
          <option key={m} value={m}>
            {GOAL_METRIC_LABELS[m]}
          </option>
        ))}
      </Select>
      <Input name="target_value" inputMode="numeric" defaultValue={goal?.target_value ?? 2} className="h-9 w-20 text-[13px]" required />
      <Input name="starts_on" type="date" defaultValue={goal?.starts_on ?? today} className="h-9 w-36 text-[13px]" required />
      <Input name="ends_on" type="date" defaultValue={goal?.ends_on ?? ""} className="h-9 w-36 text-[13px]" required />
      <div className="flex gap-1">
        <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
          Zapisz
        </button>
        <button type="button" className={buttonClass("ghost", "sm")} onClick={onDone}>
          Anuluj
        </button>
      </div>
      {error ? <p className="text-[13px] font-medium text-danger sm:col-span-6">{error}</p> : null}
    </form>
  );
}

export default function Goals({ goals, progress }: { goals: SalesGoal[]; progress: GoalProgress }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const today = warsawToday();

  return (
    <Card>
      <CardTitle
        action={
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setAdding((v) => !v)}>
            {adding ? "Zamknij" : "+ Cel"}
          </button>
        }
      >
        Cele
      </CardTitle>
      {adding ? (
        <div className="mb-4">
          <GoalForm onDone={() => setAdding(false)} />
        </div>
      ) : null}
      {goals.length === 0 && !adding ? <p className="text-[13.5px] text-ink-3">Brak celu. Dodaj jeden: liczba, co mierzymy, do kiedy.</p> : null}
      <ul className="space-y-3">
        {goals.map((g) => {
          const value = progress[g.metric];
          const pct = value !== undefined && g.target_value > 0 ? Math.min(100, Math.round((100 * value) / g.target_value)) : null;
          const left = daysBetween(today, g.ends_on);
          const over = left < 0;
          if (editing === g.id) {
            return (
              <li key={g.id}>
                <GoalForm goal={g} onDone={() => setEditing(null)} />
              </li>
            );
          }
          return (
            <li key={g.id} className="group">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-[15px] font-semibold text-ink">{g.name}</span>
                  <span className="ml-2 text-[12.5px] text-ink-3">
                    {GOAL_METRIC_LABELS[g.metric]} · do {fullDate(g.ends_on)} · {over ? `${-left} dni po terminie` : `${left} dni`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`tabular text-[17px] font-semibold ${pct !== null && pct >= 100 ? "text-success" : over ? "text-danger" : "text-ink"}`}>
                    {value !== undefined ? `${value} / ${g.target_value}` : `cel ${g.target_value}`}
                  </span>
                  <button type="button" className="text-[12px] text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-ink" onClick={() => setEditing(g.id)}>
                    edytuj
                  </button>
                  <button type="button" className="text-[12px] text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger" onClick={() => startTransition(async () => void (await deleteGoal(g.id), router.refresh()))}>
                    usuń
                  </button>
                </div>
              </div>
              {pct !== null ? (
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
                  <div className={`h-full rounded-full ${pct >= 100 ? "bg-success" : "bg-accent"}`} style={{ width: `${pct}%` }} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
