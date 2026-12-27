// Dziś — jedyny ekran, który otwiera się rano. Jedna historia zamiast trzech list:
// cel (2 klientów do 30.12), co odpowiedziało (rozmowy), do kogo zadzwonić (po mailu),
// do kogo napisać DM (ze zdaniem pod lokal), co maile robią same.

import Link from "next/link";
import Topbar from "@/components/shell/Topbar";
import Card, { CardTitle } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import MetricTile from "@/components/ui/MetricTile";
import ConversationRow from "@/components/crm/ConversationRow";
import DmRow from "@/components/baza/DmRow";
import DmQueue from "@/components/dzis/DmQueue";
import CallList from "@/components/telefony/CallList";
import { buttonClass } from "@/components/ui/Button";
import { requireStaff } from "@/lib/auth";
import { listDmBlitz, listLeads } from "@/lib/crm/queries";
import { conversationsDue, isClient, isConversation } from "@/lib/crm/steps";
import { followupQueue, sentTodayBy, todoQueue, DAILY_DM_LIMIT, FOLLOWUP_AFTER_DAYS } from "@/lib/crm/blitz";
import { daysBetween, fullDate, warsawDateOf, warsawToday } from "@/lib/crm/dates";
import { getMailSettings, listMailQueue, todayStats } from "@/lib/crm/mail/queries";
import { effectiveDailyLimit, mailCounts } from "@/lib/crm/mail/plan";
import { mailboxInfos } from "@/lib/mail/accounts";
import { callQueue, callsMadeToday, DAILY_CALL_TARGET } from "@/lib/crm/outreach/calls";
import { openerOf } from "@/lib/crm/outreach/opener";
import { linkChannels } from "@/lib/crm/outreach/sequence";
import { activeGoal, listTasks } from "@/lib/crm/board/queries";
import { personKey } from "@/lib/crm/board/people";
import { GOAL_METRIC_LABELS } from "@/lib/crm/constants";

const WEEKDAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];

/** Cel domyślny, gdy na Tablicy nie ma żadnego (decyzja Adama 2026-12-10). Cel edytuje się na Tablicy. */
const DEFAULT_GOAL = { name: "2 płacących klientów", metric: "platni_klienci" as const, target_value: 2, ends_on: "2026-12-30" };

export default async function DzisPage() {
  const user = await requireStaff();
  const nowDate = new Date();
  const today = warsawToday(nowDate);
  const [leads, blitz, mailRows, mailSettings, mailToday, goal, tasks] = await Promise.all([
    listLeads(),
    listDmBlitz(),
    listMailQueue(),
    getMailSettings(),
    todayStats(nowDate),
    activeGoal(today),
    listTasks(),
  ]);

  const now = nowDate.getTime();
  const email = user.email ?? "";
  const me = personKey(email);
  const myTasks = tasks.filter((t) => t.status === "otwarte" && (!t.assigned_to || personKey(t.assigned_to) === me));
  const myTasksDue = myTasks.filter((t) => t.due_at && warsawDateOf(t.due_at) <= today);

  const due = conversationsDue(leads, today, warsawDateOf);
  const followups = followupQueue(blitz, now);
  const done = sentTodayBy(blitz, email, today, warsawDateOf);
  const todo = todoQueue(blitz, now);
  const conversations = leads.filter(isConversation).length;
  const clients = leads.filter(isClient).length;
  const paying = leads.filter((l) => l.status === "platny_klient").length;
  const weekday = WEEKDAYS[nowDate.getDay()];
  const GOAL = goal ?? DEFAULT_GOAL;
  const goalValue = GOAL.metric === "platni_klienci" ? paying : GOAL.metric === "piloty" ? clients : null;
  const daysLeft = daysBetween(today, GOAL.ends_on);

  const links = linkChannels(mailRows, blitz);
  const mailSentFor: Record<string, string> = {};
  for (const [blitzId, m] of links.mailForBlitz) if (m.sent_at) mailSentFor[blitzId] = m.sent_at;

  const calls = callQueue(mailRows, nowDate);
  const callsToday = callsMadeToday(mailRows, nowDate);
  const mc = mailCounts(mailRows);
  const mailLimit = effectiveDailyLimit(mailSettings, today);
  const mailboxes = mailboxInfos();
  const personalized = mailRows.filter((r) => r.status === "oczekuje" && openerOf(r.note)).length;
  const mailState = mailSettings.paused ? "wstrzymane" : mailboxes.length === 0 ? "brak skrzynek" : "wysyłają się same";

  return (
    <>
      <Topbar title="Dziś" subtitle={`${weekday}, ${fullDate(today)} · cel „${GOAL.name}” do ${fullDate(GOAL.ends_on)}: ${daysLeft >= 0 ? `zostało ${daysLeft} dni` : `${-daysLeft} dni po terminie, ustaw nowy na Tablicy`}`} />

      <div className="anim-in space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <MetricTile
            label={`Cel: ${GOAL.name}`}
            value={goalValue !== null ? `${goalValue} / ${GOAL.target_value}` : `cel ${GOAL.target_value}`}
            tone={goalValue !== null && goalValue >= GOAL.target_value ? "success" : daysLeft <= 7 ? "danger" : "accent"}
            sub={`${GOAL_METRIC_LABELS[GOAL.metric]} · ${clients} pilotów i klientów · ${conversations} rozmów`}
          />
          <MetricTile label="Rozmowy do ruszenia" value={String(due.all.length)} tone={due.overdue.length ? "danger" : due.all.length ? "accent" : "default"} sub={due.overdue.length ? `${due.overdue.length} po terminie` : "odpowiedzi z maili i DM-ów"} />
          <MetricTile label="Telefony dziś" value={`${callsToday} / ${DAILY_CALL_TARGET}`} tone={callsToday >= DAILY_CALL_TARGET ? "success" : "default"} sub={`${calls.length} w kolejce`} />
          <MetricTile label="DM-y wysłane dziś" value={`${done.length} / ${DAILY_DM_LIMIT}`} tone={done.length >= DAILY_DM_LIMIT ? "success" : "default"} sub={`${todo.length} w kolejce · ${followups.length} follow-upów`} />
        </div>

        {myTasks.length > 0 ? (
          <Card padding="sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
              <Link href="/tablica?zakladka=zadania" className="font-semibold text-ink hover:text-accent">
                Zadania z Tablicy ({myTasks.length}{myTasksDue.length ? `, ${myTasksDue.length} na dziś lub po terminie` : ""}) →
              </Link>
              {myTasks.slice(0, 4).map((t) => (
                <span key={t.id} className={`text-ink-2 ${t.due_at && warsawDateOf(t.due_at) < today ? "text-danger" : ""}`}>· {t.title}</span>
              ))}
            </div>
          </Card>
        ) : null}

        <Card>
          <CardTitle count={due.all.length} action={<Link href="/rozmowy" className={buttonClass("ghost", "sm")}>Wszystkie rozmowy →</Link>}>
            1. Odpowiedzi i rozmowy do ruszenia
          </CardTitle>
          {due.all.length === 0 ? (
            <EmptyState
              title="Nikt nie czeka na odpowiedź"
              hint="Odpowiedzi na maile wpadają tu same (cron czyta skrzynki co 15 min). Odpowiedź na DM: kliknij „Odpowiedział” przy lokalu."
            />
          ) : (
            <ul className="-mx-3">
              {due.all.map((l) => (
                <ConversationRow key={l.id} lead={l} today={today} />
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle count={calls.length} action={<Link href="/telefony" className={buttonClass("ghost", "sm")}>Cała kolejka →</Link>}>
            2. Telefony na dziś
          </CardTitle>
          <p className="mb-3 text-[13px] text-ink-2">
            Dzwonimy do lokali, które dostały mail 2–10 dni temu i milczą („dzwonię w sprawie maila”). Najlepiej 10–12 i 14–16.
            Skrypt po prawej. Wynik zapisz jednym kliknięciem.
          </p>
          <CallList queue={calls} limit={DAILY_CALL_TARGET} />
        </Card>

        <Card>
          <CardTitle action={<Link href="/baza" className={buttonClass("ghost", "sm")}>Cała Baza →</Link>}>3. DM-y na Instagramie</CardTitle>
          <DmQueue done={done} todo={todo} now={now} mailSentFor={mailSentFor} />
        </Card>

        <Card>
          <CardTitle count={followups.length}>Follow-upy DM po {FOLLOWUP_AFTER_DAYS} dniach ciszy</CardTitle>
          {followups.length === 0 ? (
            <p className="text-[13.5px] text-ink-2">
              Brak. Follow-up wypada automatycznie po {FOLLOWUP_AFTER_DAYS} dniach bez odpowiedzi na pierwszy DM.
            </p>
          ) : (
            <ul className="-mx-3 divide-y divide-line/70">
              {followups.map((r) => (
                <DmRow key={r.id} row={r} now={now} mailSentAt={mailSentFor[r.id] ?? null} />
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle action={<Link href="/maile" className={buttonClass(mailSettings.paused ? "primary" : "ghost", "sm")}>{mailSettings.paused ? "Włącz wysyłkę →" : "Maile →"}</Link>}>
            4. Maile: {mailState}
          </CardTitle>
          <div className="grid grid-cols-2 gap-3 text-[13.5px] md:grid-cols-4">
            <div>
              <div className="text-[12px] text-ink-2">Dziś wysłane</div>
              <div className="tabular text-[20px] font-semibold text-ink">{mailToday.sent} / {mailLimit}</div>
            </div>
            <div>
              <div className="text-[12px] text-ink-2">W kolejce</div>
              <div className="tabular text-[20px] font-semibold text-ink">{mc.oczekuje}</div>
              <div className="text-[12px] text-ink-3">{personalized} z własnym pierwszym zdaniem</div>
            </div>
            <div>
              <div className="text-[12px] text-ink-2">W sekwencji</div>
              <div className="tabular text-[20px] font-semibold text-ink">{mc.wyslany + mc.followup}</div>
              <div className="text-[12px] text-ink-3">follow-up po {mailSettings.followup_after_days} dn., ostatni po {mailSettings.last_after_days}</div>
            </div>
            <div>
              <div className="text-[12px] text-ink-2">Odpowiedziało</div>
              <div className={`tabular text-[20px] font-semibold ${mc.odpowiedzial ? "text-success" : "text-ink"}`}>{mc.odpowiedzial}</div>
              <div className="text-[12px] text-ink-3">{mc.odbil} odbić · {mc.wypisany} nie chce</div>
            </div>
          </div>
          {mailSettings.paused ? (
            <p className="mt-3 text-[13px] text-warning">
              Wysyłka jest wstrzymana (od 23.11). Pierwsze zdania pod lokale są gotowe; włączenie to jeden przycisk na ekranie Maile.
              Odpowiedzi wpadną do sekcji 1., a lokale, które nie odpiszą, po 2 dniach trafią do telefonów.
            </p>
          ) : null}
        </Card>
      </div>
    </>
  );
}
