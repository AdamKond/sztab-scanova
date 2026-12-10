"use client";

// Jeden telefon do wykonania: numer (klik = dzwoni z telefonu), fakty o lokalu,
// pierwsze zdanie, historia prób i przyciski wyniku. Zapis = jedna linia TEL: w notatce.

import { useState, useTransition } from "react";
import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { logCall, setMailOpener } from "@/lib/crm/mail-actions";
import { CALL_GROUP_LABELS, prettyPhone, type CallCandidate } from "@/lib/crm/outreach/calls";
import { CALL_OUTCOME_LABELS, effectiveOpener, factsOf, type CallOutcome } from "@/lib/crm/outreach/opener";
import { addDays, shortDate, shortDateTime, warsawToday } from "@/lib/crm/dates";

const OUTCOME_TONE: Record<CallOutcome, "success" | "warning" | "neutral" | "danger"> = {
  zainteresowany: "success",
  oddzwonic: "warning",
  nie_odbiera: "neutral",
  brak_decydenta: "neutral",
  nie: "danger",
  zly_numer: "danger",
};

export default function CallRow({ c, showGroup = false, onScript }: { c: CallCandidate; showGroup?: boolean; onScript?: (c: CallCandidate) => void }) {
  const [mode, setMode] = useState<"idle" | "oddzwonic" | "opener">("idle");
  const [done, setDone] = useState<{ label: string; leadId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const row = c.row;
  const opener = effectiveOpener(row.note, row.niche);
  const facts = factsOf(row.note);
  const tel = row.phone ?? "";

  function send(outcome: CallOutcome, extra?: Record<string, string>) {
    setError(null);
    const fd = new FormData();
    fd.set("outcome", outcome);
    for (const [k, v] of Object.entries(extra ?? {})) fd.set(k, v);
    startTransition(async () => {
      const r = await logCall(row.id, fd);
      if (r.error) setError(r.error);
      else setDone({ label: r.info ?? CALL_OUTCOME_LABELS[outcome], leadId: r.id });
      setMode("idle");
    });
  }

  if (done) {
    return (
      <li className="flex items-center justify-between gap-3 px-3 py-3">
        <div className="min-w-0">
          <span className="font-semibold text-ink">{row.name}</span>
          <span className="ml-2 text-[13px] text-success">{done.label}</span>
        </div>
        {done.leadId ? (
          <Link href={`/rozmowy/${done.leadId}`} className={buttonClass("primary", "sm")}>
            Otwórz rozmowę →
          </Link>
        ) : null}
      </li>
    );
  }

  return (
    <li className="px-3 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[15px] font-semibold text-ink">{row.name}</span>
            {row.city ? <span className="text-[13px] text-ink-2">{row.city}</span> : null}
            {row.niche !== "restauracja" ? <Badge>{row.niche}</Badge> : null}
            {showGroup ? <Badge tone={c.group === "oddzwonic" ? "warning" : "accent"}>{CALL_GROUP_LABELS[c.group]}</Badge> : null}
            {c.daysSinceMail !== null ? <span className="text-[12px] text-ink-3">mail {c.daysSinceMail === 0 ? "dziś" : `${c.daysSinceMail} dni temu`}</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <a href={`tel:${tel}`} className="tabular text-[17px] font-semibold text-accent">
              {prettyPhone(tel)}
            </a>
            <span className="select-all text-ink-3">{row.email}</span>
            {row.www ? (
              <a href={row.www} target="_blank" rel="noreferrer" className="text-ink-3 underline-offset-2 hover:underline">
                strona
              </a>
            ) : null}
          </div>
          {mode === "opener" ? (
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                startTransition(async () => {
                  const r = await setMailOpener(row.id, fd);
                  if (r.error) setError(r.error);
                  setMode("idle");
                });
              }}
            >
              <Input name="opener" defaultValue={opener.personal ? opener.text : ""} placeholder="Pierwsze zdanie pod ten lokal…" className="h-9 text-[13.5px]" />
              <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
                Zapisz
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => setMode("opener")} className="mt-1.5 block text-left text-[13.5px] text-ink hover:text-accent" title="Kliknij, żeby poprawić">
              <span className={opener.personal ? "" : "text-ink-3"}>„{opener.text}”</span>
              {!opener.personal ? <span className="ml-1 text-[11.5px] text-ink-3">(zdanie z niszy, kliknij i napisz własne)</span> : null}
            </button>
          )}
          {facts ? <p className="mt-1 text-[12.5px] text-ink-3">{facts.slice(0, 220)}</p> : null}
          {c.state.last ? (
            <p className="mt-1 text-[12px] text-ink-3">
              Próby: {c.state.attempts} · ostatnia {shortDateTime(c.state.last.at)}: {CALL_OUTCOME_LABELS[c.state.last.outcome]}
              {c.state.last.note ? ` („${c.state.last.note}”)` : ""}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {onScript ? (
            <button type="button" onClick={() => onScript(c)} className={buttonClass("secondary", "sm")}>
              Skrypt
            </button>
          ) : null}
          <a href={`tel:${tel}`} className={buttonClass("primary", "sm")}>
            Dzwonię
          </a>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {(["zainteresowany", "nie_odbiera", "brak_decydenta", "oddzwonic", "nie", "zly_numer"] as CallOutcome[]).map((o) => (
          <button
            key={o}
            type="button"
            disabled={pending}
            onClick={() => (o === "oddzwonic" ? setMode(mode === "oddzwonic" ? "idle" : "oddzwonic") : send(o))}
            className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
              OUTCOME_TONE[o] === "success"
                ? "bg-success-soft text-success hover:bg-success/20"
                : OUTCOME_TONE[o] === "danger"
                  ? "bg-danger-soft text-danger hover:bg-danger/15"
                  : OUTCOME_TONE[o] === "warning"
                    ? "bg-warning-soft text-warning hover:bg-warning/20"
                    : "bg-canvas text-ink-2 hover:text-ink"
            }`}
          >
            {CALL_OUTCOME_LABELS[o]}
          </button>
        ))}
      </div>
      {mode === "oddzwonic" ? (
        <form
          className="anim-in mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            send("oddzwonic", { due: String(fd.get("due") ?? ""), note: String(fd.get("note") ?? "") });
          }}
        >
          <Input name="due" type="date" defaultValue={addDays(warsawToday(), 1)} className="h-9 w-40 text-[13px]" required />
          <Input name="note" placeholder="np. prosił po 15, pytać o Marka" className="h-9 w-64 text-[13px]" />
          <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
            Zapisz: oddzwonić {shortDate(addDays(warsawToday(), 1))}
          </button>
        </form>
      ) : null}
      {error ? <p className="mt-2 text-[12.5px] font-medium text-danger">{error}</p> : null}
    </li>
  );
}
