// Jeden lokal, kilka kanałów. Baza DM (crm_dm_blitz) i kolejka maili
// (crm_mail_queue) powstały osobno, ale 79 lokali jest w obu. Łączymy je po
// nazwie i mieście, żeby:
//   - DM do lokalu, który już dostał mail, nawiązywał do tego maila,
//   - telefon wiedział, że poszedł DM,
//   - Dziś pokazywało jedną historię zamiast trzech list.
// Czysty moduł.

import type { CrmDmBlitz } from "../blitz";
import type { CrmMailRow } from "../mail/types";
import { normalizeName } from "../normalize";

function key(name: string, city: string | null | undefined): string {
  const n = normalizeName(name)
    .replace(/^(restauracja|pizzeria|kawiarnia|bar|bistro|cukiernia|lodziarnia|piekarnia)\s+/i, "")
    .replace(/[^a-z0-9ąćęłńóśźż ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return `${n}|${(city ?? "").trim().toLowerCase()}`;
}

export interface ChannelLinks {
  mailForBlitz: Map<string, CrmMailRow>;
  blitzForMail: Map<string, CrmDmBlitz>;
}

export function linkChannels(mailRows: CrmMailRow[], blitzRows: CrmDmBlitz[]): ChannelLinks {
  const byKey = new Map<string, CrmMailRow>();
  for (const m of mailRows) byKey.set(key(m.name, m.city), m);
  const byInstagram = new Map<string, CrmMailRow>();
  for (const m of mailRows) if (m.instagram) byInstagram.set(m.instagram.toLowerCase(), m);
  const mailForBlitz = new Map<string, CrmMailRow>();
  const blitzForMail = new Map<string, CrmDmBlitz>();
  for (const b of blitzRows) {
    const m = byInstagram.get(b.instagram.toLowerCase()) ?? byKey.get(key(b.name, b.city));
    if (!m) continue;
    mailForBlitz.set(b.id, m);
    blitzForMail.set(m.id, b);
  }
  return { mailForBlitz, blitzForMail };
}

const WEEKDAYS_ACC = ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"];

/** "w poniedziałek" / "wczoraj" / "tydzień temu" — do zdania w DM-ie o wysłanym mailu. */
export function whenLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((now.getTime() - d.getTime()) / 86_400_000);
  if (days <= 0) return "dziś";
  if (days === 1) return "wczoraj";
  if (days < 7) return WEEKDAYS_ACC[d.getDay()];
  if (days < 14) return "tydzień temu";
  return "jakiś czas temu";
}
