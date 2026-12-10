import { describe, expect, it } from "vitest";
import { callLogOf, callState, effectiveOpener, excludedReasonOf, factsOf, openerOf, withCall, withOpener } from "@/lib/crm/outreach/opener";
import { cityTier, exclusionReason, priorityScore } from "@/lib/crm/outreach/score";
import { callQueue, callScript, prettyPhone } from "@/lib/crm/outreach/calls";
import { linkChannels, whenLabel } from "@/lib/crm/outreach/sequence";
import { dmAfterMail, firstDm, repliesFor, tidySentence } from "@/lib/crm/dm-copy";
import { firstMailAsk, openerSentence, renderMail, wordCount, type MailContext } from "@/lib/crm/mail/copy";
import type { CrmMailRow } from "@/lib/crm/mail/types";
import type { CrmDmBlitz } from "@/lib/crm/blitz";

function row(over: Partial<CrmMailRow>): CrmMailRow {
  return {
    id: over.email ?? "id",
    email: "kontakt@lokal.pl",
    domain: "lokal.pl",
    name: "Lokal",
    city: "Lublin",
    niche: "pizza",
    www: null,
    instagram: null,
    phone: null,
    source: "csv",
    campaign: "mail-2026-11",
    status: "oczekuje",
    step: 0,
    subject: null,
    mailbox: null,
    message_id: null,
    sent_at: null,
    step2_at: null,
    step3_at: null,
    last_step_at: null,
    replied_at: null,
    reply_excerpt: null,
    bounced_at: null,
    unsubscribed_at: null,
    last_error: null,
    attempts: 0,
    note: null,
    lead_id: null,
    created_at: "2026-11-10T08:00:00Z",
    updated_at: "2026-11-10T08:00:00Z",
    ...over,
  };
}

const NOW = new Date("2026-12-10T10:00:00Z");

describe("opener i dziennik telefonów w notatce", () => {
  it("czyta i zapisuje OPENER: bez niszczenia faktów", () => {
    const note = "restaurant, kuchnia pizza, tel +48 600 000 000";
    const n2 = withOpener(note, "Piec na drewno na Starym Mieście i pizza w stylu neapolitańskim.");
    expect(openerOf(n2)).toBe("Piec na drewno na Starym Mieście i pizza w stylu neapolitańskim.");
    expect(factsOf(n2)).toBe(note);
    expect(openerOf(withOpener(n2, null))).toBeNull();
    expect(openerOf(withOpener(n2, "Inne zdanie."))).toBe("Inne zdanie.");
    expect(n2.split("\n").filter((l) => l.startsWith("OPENER:")).length).toBe(1);
  });

  it("dziennik telefonów: oddzwonić wraca w podanym dniu, 3× nie odbiera kończy, nie = koniec", () => {
    let n = withCall(null, { at: "2026-12-10T09:00:00Z", outcome: "nie_odbiera", by: "a", due: null, note: null });
    expect(callState(n)).toMatchObject({ attempts: 1, callable: true, notBefore: "2026-12-11" });
    n = withCall(n, { at: "2026-12-11T09:00:00Z", outcome: "oddzwonic", by: "a", due: "2026-12-15", note: "prosił po 15, pytać o Marka" });
    const log = callLogOf(n);
    expect(log).toHaveLength(2);
    expect(log[1].due).toBe("2026-12-15");
    expect(log[1].note).toBe("prosił po 15, pytać o Marka");
    expect(callState(n).notBefore).toBe("2026-12-15");
    n = withCall(n, { at: "2026-12-15T09:00:00Z", outcome: "nie", by: "a", due: null, note: null });
    expect(callState(n).callable).toBe(false);
    let m = "";
    for (const d of ["10", "11", "12"]) m = withCall(m, { at: `2026-12-${d}T09:00:00Z`, outcome: "nie_odbiera", by: "a", due: null, note: null });
    expect(callState(m).callable).toBe(false);
    expect(factsOf(m)).toBe("");
  });

  it("zdanie awaryjne zależy od niszy, własne ma pierwszeństwo", () => {
    expect(effectiveOpener(null, "kawiarnia").personal).toBe(false);
    expect(effectiveOpener(null, "kawiarnia").text).toMatch(/kawiarnia/);
    expect(effectiveOpener("OPENER: Własne.", "kawiarnia")).toEqual({ text: "Własne.", personal: true });
    expect(excludedReasonOf("x\nWYKLUCZONY: sieć (kfc)")).toBe("sieć (kfc)");
  });
});

describe("kolejność i wykluczenia", () => {
  it("okolice Lublina i nisze o częstych wizytach pierwsze, własny opener dodaje punkty", () => {
    const lublinPizza = priorityScore({ name: "Pizzeria", city: "Lublin", niche: "pizza", email: "a@gmail.com" });
    const krakowRest = priorityScore({ name: "Restauracja", city: "Kraków", niche: "restauracja", email: "info@x.pl" });
    expect(lublinPizza).toBeGreaterThan(krakowRest);
    expect(priorityScore({ name: "X", city: "Lublin", niche: "pizza", note: "OPENER: zdanie" })).toBeGreaterThan(lublinPizza - 10);
    expect(cityTier("Świdnik")).toBe("blisko");
    expect(cityTier("Rzeszów")).toBe("region");
    expect(cityTier("Warszawa")).toBe("daleko");
  });

  it("sieci, hotele i adresy HR są wykluczone, zwykły lokal nie", () => {
    expect(exclusionReason({ name: "McDonald's", email: "x@y.pl" })).toMatch(/sieć/);
    expect(exclusionReason({ name: "Rodzinna", email: "hotel@binkowskiresort.pl" })).toBe("hotel");
    expect(exclusionReason({ name: "Dwór Anna sala weselna", email: "x@y.pl" })).toBe("nie pasuje do produktu");
    expect(exclusionReason({ name: "Pizzeria Rykowisko", email: "praca@rykowisko.pl" })).toBe("adres nie do właściciela");
    expect(exclusionReason({ name: "Pizzeria Rykowisko", email: "kontakt@rykowisko.pl" })).toBeNull();
  });
});

describe("kolejka telefonów", () => {
  it("telefon dopiero 2 dni po mailu; umówione pierwsze; bez numeru nic", () => {
    const rows = [
      row({ email: "a@a.pl", name: "A", phone: "+48600000001", status: "wyslany", sent_at: "2026-12-07T09:00:00Z" }),
      row({ email: "b@b.pl", name: "B", phone: "+48600000002", status: "wyslany", sent_at: "2026-12-09T09:00:00Z" }),
      row({ email: "c@c.pl", name: "C", phone: null, status: "wyslany", sent_at: "2026-12-01T09:00:00Z" }),
      row({ email: "d@d.pl", name: "D", phone: "+48600000004", status: "zamkniety", sent_at: "2026-11-20T09:00:00Z", note: "TEL: 2026-12-08T09:00:00Z | oddzwonic | a | due=2026-12-10" }),
      row({ email: "e@e.pl", name: "E", phone: "+48600000005", status: "oczekuje", city: "Lublin" }),
      row({ email: "f@f.pl", name: "F", phone: "+48600000006", status: "oczekuje", city: "Kraków" }),
      row({ email: "g@g.pl", name: "G", phone: "+48600000007", status: "oczekuje", city: "Lublin", note: "WYKLUCZONY: sieć" }),
    ];
    const q = callQueue(rows, NOW);
    expect(q.map((c) => c.row.name)).toEqual(["D", "A", "E"]);
    expect(q[0].group).toBe("oddzwonic");
    expect(q[1].group).toBe("po_mailu");
    expect(q[1].daysSinceMail).toBe(3);
    expect(q[2].group).toBe("zimny");
  });

  it("skrypt nawiązuje do maila i do okolicy", () => {
    const s = callScript({ name: "Pizzeria Rykowisko", city: "Lublin", sent_at: "2026-12-07T09:00:00Z" }, "Macie piec na drewno.");
    expect(s.lines.join(" ")).toContain("Wysyłałem Państwu maila");
    expect(s.lines.join(" ")).toContain("Macie piec na drewno.");
    expect(s.lines.join(" ")).toContain("wpaść");
    expect(s.lines.join(" ")).toContain("99 zł");
    const far = callScript({ name: "X", city: "Kraków", sent_at: null }, null);
    expect(far.lines.join(" ")).toContain("online");
    expect(far.lines.join(" ")).not.toContain("maila");
    expect(prettyPhone("+48512345678")).toBe("512 345 678");
  });
});

describe("dwa kanały, jeden lokal", () => {
  const blitz = (over: Partial<CrmDmBlitz>): CrmDmBlitz => ({
    id: over.instagram ?? "b",
    name: "Lokal",
    city: "Lublin",
    niche: "pizza",
    instagram: "lokal",
    followers: null,
    dm_text: "",
    campaign: "x",
    sent_at: null,
    sent_by: null,
    followup_sent_at: null,
    followup_sent_by: null,
    lead_id: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    ...over,
  });

  it("łączy po nazwie i mieście (bez przedrostka 'Pizzeria') albo po Instagramie", () => {
    const mails = [row({ email: "a@a.pl", name: "Pizzeria Rykowisko", city: "Lublin", sent_at: "2026-12-08T09:00:00Z" }), row({ email: "b@b.pl", name: "Inna", city: "Radom", instagram: "innaradom" })];
    const b1 = blitz({ instagram: "rykowisko", name: "Rykowisko", city: "Lublin" });
    const b2 = blitz({ instagram: "innaradom", name: "Zupełnie Inna Nazwa", city: "Radom" });
    const b3 = blitz({ instagram: "rykowisko2", name: "Rykowisko", city: "Kraków" });
    const links = linkChannels(mails, [b1, b2, b3]);
    expect(links.mailForBlitz.get(b1.id)?.email).toBe("a@a.pl");
    expect(links.mailForBlitz.get(b2.id)?.email).toBe("b@b.pl");
    expect(links.mailForBlitz.has(b3.id)).toBe(false);
  });

  it("DM po mailu mówi, kiedy poszedł mail", () => {
    expect(whenLabel("2026-12-09T09:00:00Z", NOW)).toBe("wczoraj");
    expect(whenLabel("2026-12-08T09:00:00Z", NOW)).toBe("we wtorek");
    expect(whenLabel("2026-11-30T09:00:00Z", NOW)).toBe("tydzień temu");
    const dm = dmAfterMail("we wtorek", "piec na drewno");
    expect(dm).toContain("Wysłałem Wam we wtorek maila");
    expect(dm).toContain("Piec na drewno.");
    expect(dm).toContain("„KARTA”");
  });
});

describe("treści z pierwszym zdaniem", () => {
  const ctx: MailContext = {
    name: "Pizzeria Rykowisko",
    city: "Lublin",
    niche: "pizza",
    opener: "zajrzałem na Waszą stronę: piec opalany drewnem i ciasto na 48-godzinnym zakwasie to rzadkość w Lublinie",
    senderName: "Adam Kondracki",
    senderEmail: "adam@skrzynka.pl",
    phone: null,
    unsubscribeUrl: "https://sztab.example/api/mail/wypisz?e=x&t=y",
  };

  it("mail #1: opener otwiera akapit, liczby z banku, bez '200', krótki, bez linku", () => {
    const t = firstMailAsk(ctx);
    expect(t).toMatch(/^Dzień dobry,\n\nZajrzałem na Waszą stronę: piec opalany drewnem/);
    expect(t).toContain("80 nowych opinii w Google w pierwszy miesiąc");
    expect(t).toContain("co trzeci gość z kartą wrócił");
    expect(t).not.toContain("200");
    expect(t).toContain("Jestem z Lublina");
    expect(wordCount(t.split("Jeśli nie chcecie")[0])).toBeLessThan(145);
    expect(t.split("Jeśli nie chcecie")[0]).not.toMatch(/https?:\/\//);
    const far = firstMailAsk({ ...ctx, city: "Kraków", opener: null });
    expect(far).toMatch(/^Dzień dobry,\n\nPiszę, bo pizzeria/);
    expect(far).not.toContain("Jestem z Lublina");
    expect(far).toContain("Prowadzę Scanovę");
  });

  it("oferta HTML: opener i nazwa lokalu w pierwszym akapicie", () => {
    const r = renderMail(1, "oferta", ctx, "x");
    expect(r.html).toContain("Zajrzałem na Waszą stronę");
    expect(r.html).toContain("dla Pizzeria Rykowisko.");
    expect(r.html).not.toContain("dla Państwa lokalu.");
    expect(r.text).toContain("dla Pizzeria Rykowisko.");
    expect(openerSentence({ opener: null, niche: "kawiarnia" })).toMatch(/^Piszę, bo kawiarnia.*\.$/);
    expect(tidySentence("bez kropki")).toBe("Bez kropki.");
  });

  it("DM: hook otwiera, odpowiedzi mailowe w formie Państwo i z cenami 99/199", () => {
    expect(firstDm("pizza", "piec na drewno")).toMatch(/^Cześć! 👋 Piec na drewno\.\n\n/);
    const mail = repliesFor("mail");
    expect(mail[0].channel).toBe("mail");
    const cena = mail.find((r) => r.key === "mail_cena")!;
    expect(cena.text).toContain("99 zł netto");
    expect(cena.text).toContain("199 zł netto");
    expect(cena.text).not.toContain("339");
    const dmCena = repliesFor("dm").find((r) => r.key === "cena")!;
    expect(dmCena.text).not.toContain("250 zł");
    expect(dmCena.text).toContain("99 zł netto");
  });
});
