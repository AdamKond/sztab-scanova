import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/service";
import { staffEmails } from "@/lib/auth";
import { buildBrief, SZTAB_URL } from "@/lib/crm/outreach/brief";
import { loadMailAccounts } from "@/lib/mail/accounts";
import { newMessageId, sendMail } from "@/lib/mail/smtp";
import { logMailEvent } from "@/lib/crm/mail/run";

// Poranna odprawa (cron, dni robocze ~7:30 czasu Warszawy): jeden mail do zespołu
// z tym, co dziś zrobić. Żeby Sztab nie wymagał pamiętania o nim — przychodzi sam.
// Bearer CRON_SECRET jak /api/cron/maile. Adresaci: BRIEF_TO (po przecinku) albo STAFF_EMAILS.

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !isSupabaseConfigured()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : request.nextUrl.searchParams.get("token")?.trim();
  if (token !== secret) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const brief = await buildBrief(new Date());
    const to = (process.env.BRIEF_TO?.split(",").map((s) => s.trim()).filter(Boolean) ?? []).length
      ? process.env.BRIEF_TO!.split(",").map((s) => s.trim()).filter(Boolean)
      : staffEmails();
    const account = loadMailAccounts().find((a) => !a.onlyFollowups) ?? loadMailAccounts()[0];
    if (!account) return NextResponse.json({ ok: false, error: "Brak skrzynki w MAIL_ACCOUNTS", brief }, { status: 200 });
    const results = [];
    for (const addr of to) {
      const r = await sendMail(account, {
        to: addr,
        subject: brief.subject,
        text: brief.text,
        messageId: newMessageId(account.email),
        unsubscribeUrl: `${SZTAB_URL()}/maile`,
      });
      results.push({ to: addr, ok: r.ok, error: r.error });
    }
    await logMailEvent({ email: "odprawa", kind: "cron", mailbox: account.email, detail: `odprawa wysłana do ${to.length}: ${brief.subject}` });
    return NextResponse.json({ ok: results.every((r) => r.ok), results, subject: brief.subject });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
