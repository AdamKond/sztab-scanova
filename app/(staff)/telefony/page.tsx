// Telefony — drugi kanał po mailu. Kolejka układa się sama: najpierw umówione,
// potem lokale, które dostały mail 2–10 dni temu i milczą, potem reszta.

import Topbar from "@/components/shell/Topbar";
import MetricTile from "@/components/ui/MetricTile";
import CallList from "@/components/telefony/CallList";
import { requireStaff } from "@/lib/auth";
import { listMailQueue } from "@/lib/crm/mail/queries";
import { callQueue, callsMadeToday, DAILY_CALL_TARGET } from "@/lib/crm/outreach/calls";
import { callLogOf } from "@/lib/crm/outreach/opener";

export default async function TelefonyPage() {
  await requireStaff();
  const now = new Date();
  const rows = await listMailQueue();
  const queue = callQueue(rows, now);
  const today = callsMadeToday(rows, now);
  const withPhone = rows.filter((r) => r.phone).length;
  let interested = 0;
  let total = 0;
  for (const r of rows) {
    const log = callLogOf(r.note);
    total += log.length;
    if (log.some((l) => l.outcome === "zainteresowany")) interested += 1;
  }

  return (
    <>
      <Topbar
        title="Telefony"
        subtitle={`${withPhone} lokali z numerem. Cel: ${DAILY_CALL_TARGET} telefonów dziennie, najlepiej 10–12 i 14–16 (między śniadaniem a lunchem, po lunchu).`}
      />
      <div className="anim-in space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <MetricTile label="Telefony dziś" value={`${today} / ${DAILY_CALL_TARGET}`} tone={today >= DAILY_CALL_TARGET ? "success" : "default"} />
          <MetricTile label="W kolejce na dziś" value={String(queue.length)} sub={queue.filter((c) => c.group === "oddzwonic").length ? `${queue.filter((c) => c.group === "oddzwonic").length} umówionych` : undefined} />
          <MetricTile label="Zainteresowani" value={String(interested)} sub={total ? `${Math.round((100 * interested) / Math.max(1, total))}% z ${total} rozmów` : "zacznij dzwonić"} tone={interested ? "success" : "default"} />
          <MetricTile label="Z numerem" value={String(withPhone)} sub={`${rows.length - withPhone} bez numeru`} />
        </div>
        <CallList queue={queue} />
      </div>
    </>
  );
}
