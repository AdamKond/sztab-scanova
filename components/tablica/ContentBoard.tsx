"use client";

// Plan treści (rolki, posty, story): tablica po etapach pomysł → zaakceptowane →
// do nagrania → nagrane → opublikowane. Karta: hook, kanał, data, scenariusz.

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { createContent, deleteContent, setContentStatus, updateContent } from "@/lib/crm/board/actions";
import { CONTENT_CHANNEL_LABELS, CONTENT_CHANNELS, CONTENT_FORMAT_LABELS, CONTENT_FORMATS, CONTENT_STATUS_LABELS } from "@/lib/crm/constants";
import { shortDate, warsawToday } from "@/lib/crm/dates";
import type { ContentStatus, CrmContent } from "@/lib/crm/types";

const FLOW: ContentStatus[] = ["pomysl", "zaakceptowane", "do_nagrania", "nagrane", "opublikowane"];

function ContentCard({ item, today }: { item: CrmContent; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const idx = FLOW.indexOf(item.status);
  const prev = idx > 0 ? FLOW[idx - 1] : null;
  const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const late = item.planned_date && item.status !== "opublikowane" && item.planned_date < today;

  const move = (s: ContentStatus) => startTransition(async () => void (await setContentStatus(item.id, s), router.refresh()));

  return (
    <li className="rounded-xl bg-canvas p-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full text-left">
        <div className="text-[14px] font-semibold text-ink">{item.hook ?? "(bez tytułu)"}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-3">
          <Badge>{CONTENT_CHANNEL_LABELS[item.channel]}</Badge>
          <span>{CONTENT_FORMAT_LABELS[item.format]}</span>
          {item.planned_date ? <span className={late ? "font-semibold text-danger" : ""}>{late ? "zaległe " : ""}{shortDate(item.planned_date)}</span> : null}
          {item.views != null ? <span>{item.views.toLocaleString("pl-PL")} wyśw.</span> : null}
          {item.inquiries ? <span className="text-success">{item.inquiries} zapytań</span> : null}
        </div>
      </button>
      <div className="mt-2 flex items-center gap-1">
        {prev ? (
          <button type="button" className={buttonClass("ghost", "sm")} disabled={pending} onClick={() => move(prev)} title={CONTENT_STATUS_LABELS[prev]}>
            ←
          </button>
        ) : null}
        {next ? (
          <button type="button" className={buttonClass("secondary", "sm")} disabled={pending} onClick={() => move(next)}>
            → {CONTENT_STATUS_LABELS[next]}
          </button>
        ) : null}
      </div>
      {open ? (
        <form
          className="anim-in mt-3 space-y-2 border-t border-line/70 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => {
              await updateContent(item.id, fd);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <Input name="hook" defaultValue={item.hook ?? ""} className="h-9 text-[13.5px]" required />
          <div className="grid grid-cols-2 gap-2">
            <Select name="channel" defaultValue={item.channel} className="h-9 text-[13px]">
              {CONTENT_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {CONTENT_CHANNEL_LABELS[c]}
                </option>
              ))}
            </Select>
            <Select name="format" defaultValue={item.format} className="h-9 text-[13px]">
              {CONTENT_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {CONTENT_FORMAT_LABELS[f]}
                </option>
              ))}
            </Select>
            <Input name="planned_date" type="date" defaultValue={item.planned_date ?? ""} className="h-9 text-[13px]" />
            <Input name="url" placeholder="link po publikacji" defaultValue={item.url ?? ""} className="h-9 text-[13px]" />
            <Input name="views" inputMode="numeric" placeholder="wyświetlenia" defaultValue={item.views ?? ""} className="h-9 text-[13px]" />
            <Input name="inquiries" inputMode="numeric" placeholder="zapytania z materiału" defaultValue={item.inquiries ?? ""} className="h-9 text-[13px]" />
          </div>
          <Textarea name="script_md" defaultValue={item.script_md ?? ""} rows={6} placeholder="Scenariusz, hook, CTA… (markdown)" className="font-mono text-[13px]" />
          <div className="flex items-center gap-2">
            <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
              Zapisz
            </button>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setOpen(false)}>
              Anuluj
            </button>
            <button type="button" className="ml-auto text-[12px] text-ink-3 hover:text-danger" onClick={() => startTransition(async () => void (await deleteContent(item.id), router.refresh()))}>
              usuń
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

export default function ContentBoard({ items }: { items: CrmContent[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const today = warsawToday();
  const byStatus = useMemo(() => {
    const m = new Map<ContentStatus, CrmContent[]>();
    for (const s of FLOW) m.set(s, []);
    for (const it of items) if (m.has(it.status)) m.get(it.status)!.push(it);
    for (const s of FLOW) m.get(s)!.sort((a, b) => (a.planned_date ?? "9999").localeCompare(b.planned_date ?? "9999") || b.created_at.localeCompare(a.created_at));
    return m;
  }, [items]);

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
              const r = await createContent(fd);
              if (r.error) setError(r.error);
              else {
                form.reset();
                router.refresh();
              }
            });
          }}
        >
          <Input name="hook" placeholder="Pomysł na materiał: hook / o czym…" className="h-10 min-w-[260px] flex-1" required autoComplete="off" />
          <Select name="channel" defaultValue="reels" className="h-10 w-36 text-[13.5px]">
            {CONTENT_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {CONTENT_CHANNEL_LABELS[c]}
              </option>
            ))}
          </Select>
          <Select name="format" defaultValue="rolka" className="h-10 w-32 text-[13.5px]">
            {CONTENT_FORMATS.map((f) => (
              <option key={f} value={f}>
                {CONTENT_FORMAT_LABELS[f]}
              </option>
            ))}
          </Select>
          <Input name="planned_date" type="date" className="h-10 w-40 text-[13.5px]" />
          <button type="submit" className={buttonClass("primary", "md")} disabled={pending}>
            Dodaj
          </button>
        </form>
        {error ? <p className="mt-2 text-[13px] font-medium text-danger">{error}</p> : null}
      </Card>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {FLOW.map((s) => (
          <Card key={s} padding="sm">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{CONTENT_STATUS_LABELS[s]}</h3>
              <span className="tabular text-[12px] text-ink-3">{byStatus.get(s)!.length}</span>
            </div>
            <ul className="space-y-2">
              {byStatus.get(s)!.map((it) => (
                <ContentCard key={it.id} item={it} today={today} />
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
