// Bada strony lokali z kolejki maili (crm_mail_queue.www) i zapisuje FAKTY do
// personalizacji pierwszego zdania: tytuł, opis, nagłówki, Instagram, telefony,
// słowa-klucze (dowóz, rezerwacje, program lojalnościowy, nagrody, rok założenia).
//
//   npx tsx scripts/zbadaj-strony.ts [--out=docs/research-2026-12/fakty-strony.json] [--rownolegle=10] [--tylko=Lublin,Rzeszów]
//
// Nic nie zapisuje do bazy. Wynik czyta scripts/personalizuj.ts (Claude API)
// albo agenci, którzy piszą pierwsze zdania (import: scripts/import-openery.ts).

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

function loadEnv(): void {
  const p = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(p)) return;
  for (const raw of readFileSync(p, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[k] === undefined) process.env[k] = v;
  }
}

const args = process.argv.slice(2);
const opt = (name: string, def: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? def;
const OUT = opt("out", "docs/research-2026-12/fakty-strony.json");
const PAR = Number(opt("rownolegle", "10"));
const ONLY = opt("tylko", "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export interface SiteFacts {
  id: string;
  email: string;
  name: string;
  city: string | null;
  niche: string;
  www: string;
  note: string | null;
  ok: boolean;
  title?: string;
  description?: string;
  headings?: string[];
  excerpt?: string;
  instagram?: string | null;
  facebook?: string | null;
  phones?: string[];
  flags?: string[];
  year?: string | null;
  error?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function base(www: string): string {
  const v = www.trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

async function fetchHtml(url: string): Promise<{ html: string | null; error?: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "user-agent": UA, accept: "text/html,*/*", "accept-language": "pl-PL,pl;q=0.9" }, redirect: "follow" });
    if (!res.ok) return { html: null, error: `HTTP ${res.status}` };
    const type = res.headers.get("content-type") ?? "";
    if (!/html|text/.test(type)) return { html: null, error: `typ ${type.slice(0, 30)}` };
    return { html: (await res.text()).slice(0, 1_200_000) };
  } catch (e) {
    return { html: null, error: e instanceof Error ? e.message.slice(0, 80) : String(e) };
  } finally {
    clearTimeout(t);
  }
}

function decode(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&oacute;/g, "ó")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function strip(html: string): string {
  return decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

function meta(html: string, name: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i");
  const m = html.match(re1) ?? html.match(re2);
  return m ? decode(m[1]) : undefined;
}

const PHONE_RE = /(?:\+48[\s-]?)?(?:\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|\d{3}[\s-]?\d{3}[\s-]?\d{3})/g;

function phonesOf(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.match(PHONE_RE) ?? []) {
    const digits = m.replace(/\D/g, "");
    const d = digits.startsWith("48") && digits.length === 11 ? digits.slice(2) : digits;
    if (d.length !== 9) continue;
    if (/^(0|1)/.test(d)) continue;
    out.add(d.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3"));
    if (out.size >= 3) break;
  }
  return [...out];
}

function flagsOf(text: string, html: string): string[] {
  const t = text.toLowerCase();
  const f: string[] = [];
  const has = (re: RegExp) => re.test(t);
  if (has(/lojalno|pieczątk|pieczatk|karta stałego|karty stałego|stamp card|zbieraj punkty|program punktowy/)) f.push("ma-program-lojalnosciowy");
  if (/pyszne\.pl|glovoapp|wolt\.com|ubereats|uber\.com\/pl/.test(html)) f.push("dowoz-przez-portale");
  if (has(/dowóz|dowoz|dostawa|zamów online|zamow online/)) f.push("dowoz");
  if (has(/rezerwacj|zarezerwuj|book a table/)) f.push("rezerwacje");
  if (has(/catering|imprezy okolicznościowe|wesel|komuni|chrzcin|bankiet/)) f.push("imprezy-catering");
  if (has(/śniadani|sniadani|brunch/)) f.push("sniadania");
  if (has(/na wynos|take ?away/)) f.push("na-wynos");
  if (has(/michelin|gault|nagrod|wyróżnie|wyroznie|best of|najlepsz/)) f.push("nagrody");
  if (has(/rodzinn|od pokoleń|tradycj|od lat/)) f.push("rodzinna-tradycja");
  if (has(/drugi lokal|nasze lokale|lokalizacje|oddział|filia|dwa lokale|trzy lokale/)) f.push("kilka-lokali");
  if (has(/ogród|ogrod|taras|patio|ogródek/)) f.push("ogrod-taras");
  if (has(/wege|wegańsk|wegansk|vegan|bezgluten/)) f.push("wege-opcje");
  if (has(/rzemieślnicz|rzemieslnicz|craft|własn(y|ego) wypiek|wypiekamy|palimy kawę|własna palarnia|speciality|specialty/)) f.push("rzemieslnicze");
  if (has(/happy hour|promocj|rabat|zniżk|znizk|-?\d{2}\s?%/)) f.push("promocje");
  if (has(/kids|dla dzieci|kącik|kacik|plac zabaw/)) f.push("dla-rodzin");
  if (has(/karta podarunkow|voucher|bon podarunkow/)) f.push("vouchery");
  if (has(/aplikacj(a|ę|i) mobiln|pobierz aplikacj|app store|google play/)) f.push("ma-aplikacje");
  return f;
}

function yearOf(text: string): string | null {
  const m = text.match(/\b(?:od|since|est\.?|założon[aey]? w|istniej\w* od)\s+((?:19|20)\d{2})\b/i) ?? text.match(/\b((?:19[5-9]|20[0-2])\d)\b(?=[^.]{0,40}(?:rok|lat|year|tradycj|istniej))/i);
  return m ? m[1] : null;
}

function headingsOf(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<h[123][^>]*>([\s\S]*?)<\/h[123]>/gi)) {
    const t = strip(m[1]);
    if (t.length >= 3 && t.length <= 120 && !out.includes(t)) out.push(t);
    if (out.length >= 8) break;
  }
  return out;
}

function socialOf(html: string, host: string): string | null {
  const m = html.match(new RegExp(`https?://(?:www\\.)?${host}/([A-Za-z0-9_.-]{2,60})`, "i"));
  if (!m) return null;
  const h = m[1].replace(/\/$/, "");
  if (/^(p|reel|explore|share|sharer|stories|tr|accounts|plugins|dialog|hashtag|pages|profile\.php)$/i.test(h)) return null;
  return h;
}

async function study(row: SiteFacts): Promise<SiteFacts> {
  const url = base(row.www);
  let { html, error } = await fetchHtml(url);
  if (!html && /^https:/.test(url)) {
    const alt = await fetchHtml(url.replace(/^https:/, "http:"));
    if (alt.html) ({ html, error } = alt);
  }
  if (!html) return { ...row, ok: false, error };
  const text = strip(html);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const description = meta(html, "description") ?? meta(html, "og:description");
  const headings = headingsOf(html);
  const bodyStart = text.replace(/^(menu|strona główna|home|kontakt|o nas|galeria|rezerwacje|\s|\|)+/i, "");
  return {
    ...row,
    ok: true,
    title: title ? decode(title).slice(0, 160) : undefined,
    description: description?.slice(0, 300),
    headings,
    excerpt: bodyStart.slice(0, 700),
    instagram: socialOf(html, "instagram\\.com"),
    facebook: socialOf(html, "facebook\\.com"),
    phones: phonesOf(text),
    flags: flagsOf(text, html),
    year: yearOf(text),
  };
}

async function main() {
  loadEnv();
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
  const rows: SiteFacts[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("crm_mail_queue").select("id,email,name,city,niche,www,note,status").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as Record<string, string | null>[]) {
      if (!r.www) continue;
      if (!["oczekuje", "wyslany", "followup", "blad"].includes(r.status ?? "")) continue;
      if (ONLY.length && !ONLY.includes((r.city ?? "").toLowerCase())) continue;
      rows.push({ id: r.id!, email: r.email!, name: r.name!, city: r.city, niche: r.niche ?? "restauracja", www: r.www, note: r.note, ok: false });
    }
    if (!data || data.length < 1000) break;
  }
  const previous: Record<string, SiteFacts> = existsSync(OUT) ? Object.fromEntries((JSON.parse(readFileSync(OUT, "utf8")) as SiteFacts[]).map((f) => [f.id, f])) : {};
  const todo = rows.filter((r) => !previous[r.id]?.ok);
  console.log(`Lokali ze stroną: ${rows.length}, do zbadania: ${todo.length}, równolegle ${PAR}`);
  const results: Record<string, SiteFacts> = { ...previous };
  let done = 0;
  let okCount = 0;
  const save = () => writeFileSync(OUT, JSON.stringify(rows.map((r) => results[r.id] ?? r), null, 0));
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: PAR }, async () => {
      while (queue.length) {
        const r = queue.shift()!;
        const f = await study(r);
        results[r.id] = f;
        done += 1;
        if (f.ok) okCount += 1;
        if (done % 25 === 0) {
          save();
          console.log(`${done}/${todo.length} (udane ${okCount})`);
        }
        await sleep(50);
      }
    }),
  );
  save();
  const all = rows.map((r) => results[r.id] ?? r);
  console.log(`Gotowe: ${all.filter((f) => f.ok).length}/${all.length} stron przeczytanych → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
