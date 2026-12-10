"use client";

// Kolejka telefonów: filtr miasta i grupy, skrypt rozmowy dla wybranego lokalu.

import { useMemo, useState } from "react";
import Card, { CardTitle } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import CallRow from "./CallRow";
import { CALL_GROUP_LABELS, callScript, type CallCandidate, type CallGroup } from "@/lib/crm/outreach/calls";
import { openerOf } from "@/lib/crm/outreach/opener";

export default function CallList({ queue, limit }: { queue: CallCandidate[]; limit?: number }) {
  const [city, setCity] = useState<string | null>(null);
  const [group, setGroup] = useState<CallGroup | null>(null);
  const [scriptFor, setScriptFor] = useState<CallCandidate | null>(queue[0] ?? null);
  const [extra, setExtra] = useState(0);

  const cities = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of queue) if (c.row.city) m.set(c.row.city, (m.get(c.row.city) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [queue]);
  const groups = useMemo(() => {
    const m = new Map<CallGroup, number>();
    for (const c of queue) m.set(c.group, (m.get(c.group) ?? 0) + 1);
    return [...m.entries()];
  }, [queue]);

  const filtered = queue.filter((c) => (!city || c.row.city === city) && (!group || c.group === group));
  const shown = limit ? filtered.slice(0, limit + extra) : filtered;
  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${active ? "bg-ink text-white" : "bg-canvas text-ink-2 hover:text-ink"}`;
  const script = scriptFor ? callScript(scriptFor.row, openerOf(scriptFor.row.note)) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <Card>
        <div className="mb-3 space-y-2">
          {groups.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={chip(group === null)} onClick={() => setGroup(null)}>
                Wszystkie
              </button>
              {groups.map(([g, n]) => (
                <button key={g} type="button" className={chip(group === g)} onClick={() => setGroup(group === g ? null : g)}>
                  {CALL_GROUP_LABELS[g]} <span className="tabular opacity-60">{n}</span>
                </button>
              ))}
            </div>
          ) : null}
          {cities.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={chip(city === null)} onClick={() => setCity(null)}>
                Wszystkie miasta
              </button>
              {cities.slice(0, 10).map(([c, n]) => (
                <button key={c} type="button" className={chip(city === c)} onClick={() => setCity(city === c ? null : c)}>
                  {c} <span className="tabular opacity-60">{n}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {shown.length === 0 ? (
          <EmptyState title="Nikogo do obdzwonienia" hint="Telefony pojawiają się 2 dni po mailu #1 (mail rozgrzewa kontakt) albo po całej sekwencji bez odpowiedzi. Włącz wysyłkę maili albo dodaj numery." />
        ) : (
          <ul className="-mx-3 divide-y divide-line/70">
            {shown.map((c) => (
              <CallRow key={c.row.id} c={c} showGroup={!group} onScript={setScriptFor} />
            ))}
          </ul>
        )}
        {limit && filtered.length > shown.length ? (
          <button type="button" onClick={() => setExtra((e) => e + 10)} className="mt-3 text-[13px] font-semibold text-accent">
            Pokaż 10 więcej (jeszcze {filtered.length - shown.length})
          </button>
        ) : null}
      </Card>

      <Card className="lg:sticky lg:top-6 lg:self-start">
        <CardTitle>Skrypt{scriptFor ? `: ${scriptFor.row.name}` : ""}</CardTitle>
        {script ? (
          <>
            <ol className="space-y-2 text-[13.5px] leading-relaxed text-ink">
              {script.lines.map((l, i) => (
                <li key={i} className="flex gap-2">
                  <span className="tabular shrink-0 text-ink-3">{i + 1}.</span>
                  <span>{l}</span>
                </li>
              ))}
            </ol>
            <h3 className="mt-5 mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">Gdy mówią…</h3>
            <ul className="space-y-2 text-[13px]">
              {script.objections.map((o) => (
                <li key={o.q}>
                  <span className="font-semibold text-ink">„{o.q}”</span>
                  <span className="text-ink-2"> → {o.a}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-[13px] text-ink-2">Kliknij „Skrypt” przy lokalu.</p>
        )}
      </Card>
    </div>
  );
}
