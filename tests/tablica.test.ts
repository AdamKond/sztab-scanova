import { describe, expect, it } from "vitest";
import { agoLabel, isMeetingNote, personKey, personName } from "@/lib/crm/board/people";
import { meetingTemplate, meetingTitle } from "@/lib/crm/board/meeting";
import { recentChanges } from "@/lib/crm/board/changes";

describe("tablica: osoby i czas", () => {
  it("rozpoznaje Adama i Oliwiera po e-mailu i kluczu", () => {
    expect(personName("kondracki.bartosz@gmail.com")).toBe("Adam");
    expect(personName("absolusq@gmail.com")).toBe("Adam");
    expect(personName("oli07kepa@gmail.com")).toBe("Oliwier");
    expect(personName("adam")).toBe("Adam");
    expect(personName("ktos@firma.pl")).toBe("ktos");
    expect(personKey("oliwier")).toBe("oliwier");
    expect(personKey("x@y.pl")).toBeNull();
  });

  it("etykiety czasu", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    expect(agoLabel("2026-12-27T11:59:40Z", now)).toBe("przed chwilą");
    expect(agoLabel("2026-12-27T11:30:00Z", now)).toBe("30 min temu");
    expect(agoLabel("2026-12-27T08:00:00Z", now)).toBe("4 godz. temu");
    expect(agoLabel("2026-12-26T10:00:00Z", now)).toBe("wczoraj");
    expect(agoLabel("2026-12-01T10:00:00Z", now)).toBe("01.12");
  });

  it("protokół ze spotkania: tytuł i liczby w tabeli", () => {
    expect(isMeetingNote("Spotkanie 27.12.2026")).toBe(true);
    expect(isMeetingNote("Plan na styczeń")).toBe(false);
    expect(meetingTitle("2026-12-27")).toBe("Spotkanie 27.12.2026");
    const t = meetingTemplate("2026-12-27", { paying: 0, pilots: 1, conversations: 3, due: 2, mailQueued: 1367, mailSent7d: 0, mailReplied: 0, mailPaused: true, dmSent7d: 0, calls7d: 0, callsInterested: 0, openTasks: 4 });
    expect(t).toContain("| Płacący klienci | 0 |");
    expect(t).toContain("1367 / 0 / 0 (wysyłka WSTRZYMANA)");
    expect(t).toContain("## 3. Decyzje");
    expect(t).toContain("- Adam: ");
  });
});

describe("tablica: ostatnie zmiany", () => {
  it("miesza notatki, zadania i treści, najnowsze pierwsze", () => {
    const base = { created_at: "2026-12-20T00:00:00Z" };
    const changes = recentChanges(
      [{ id: "n1", title: "Plan", content_md: "", sort_order: 1, updated_by: "adam", updated_at: "2026-12-27T10:00:00Z", ...base }],
      [{ id: "t1", title: "Zadzwonić", status: "otwarte", priority: "normalny", assigned_to: "oliwier", due_at: null, done_at: null, created_by: "adam", updated_at: "2026-12-27T11:00:00Z", lead_id: null, ...base }],
      [{ id: "c1", channel: "reels", format: "rolka", hook: "Rolka", script_md: null, status: "pomysl", planned_date: null, published_date: null, url: null, views: null, comments: null, saves: null, inquiries: null, leads: null, demos: null, updated_at: "2026-12-26T10:00:00Z", ...base }],
      5,
    );
    expect(changes.map((c) => c.id)).toEqual(["t1", "n1", "c1"]);
    expect(changes[0].by).toBe("oliwier");
  });
});
