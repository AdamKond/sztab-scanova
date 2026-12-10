// Kolejność uderzenia: kogo zaczepiać najpierw i kogo nie zaczepiać wcale.
//
// Produkt (karta w Wallecie za 99–199 zł) sprzedaje się najlepiej tam, gdzie
// gość wraca często i decyduje właściciel na miejscu: pizzerie, kawiarnie,
// burgerownie, kebaby, sushi, cukiernie. Najgorzej: sieci (decyzja w centrali),
// hotele (restauracja to dodatek), sale weselne i catering (gość nie wraca).
// Lublin i okolice pierwsze, bo tam Adam dojedzie na demo w 20 minut.
//
// Czysty moduł. Wynik: liczba, większa = wcześniej w kolejce.

import { openerOf } from "./opener";

export interface Scorable {
  name: string;
  city?: string | null;
  niche?: string | null;
  email?: string | null;
  www?: string | null;
  phone?: string | null;
  note?: string | null;
}

const NEARBY = ["lublin", "świdnik", "swidnik", "lubartów", "lubartow", "łęczna", "leczna", "nałęczów", "naleczow", "puławy", "pulawy", "kazimierz dolny"];
const REGION = ["rzeszów", "rzeszow", "kielce", "radom", "zamość", "zamosc", "chełm", "chelm", "biała podlaska", "biala podlaska", "kraśnik", "krasnik", "biłgoraj", "bilgoraj", "łuków", "lukow", "tomaszów lubelski", "hrubieszów", "krasnystaw", "janów lubelski", "radzyń podlaski", "włodawa", "parczew"];

export function cityTier(city: string | null | undefined): "blisko" | "region" | "daleko" {
  const c = (city ?? "").trim().toLowerCase();
  if (NEARBY.includes(c)) return "blisko";
  if (REGION.includes(c)) return "region";
  return "daleko";
}

const NICHE_SCORE: Record<string, number> = {
  pizza: 20,
  kawiarnia: 20,
  burgery: 18,
  "kebab/street food": 16,
  "sushi/azja": 16,
  "cukiernia/lody": 14,
  "sniadania/brunch": 14,
  "boba/matcha": 14,
  wloska: 10,
  vegan: 8,
  restauracja: 6,
};

/** Sieci i franczyzy z decyzją w centrali — zimny mail do lokalu nic nie da. */
const CHAINS = [
  "mcdonald",
  "kfc",
  "burger king",
  "subway",
  "starbucks",
  "costa coffee",
  "green caffè nero",
  "green caffe nero",
  "pizza hut",
  "domino",
  "telepizza",
  "da grasso",
  "biesiadowo",
  "sphinx",
  "north fish",
  "salad story",
  "bobby burger",
  "max premium",
  "max burgers",
  "hard rock cafe",
  "so! coffee",
  "so coffee",
  "etno cafe",
  "wrapme",
  "sushi zushi",
  "koku sushi",
  "sushi kushi",
  "pasibus",
  "crazy piramid",
  "chłopskie jadło",
  "chlopskie jadlo",
  "gruzińskie chaczapuri",
  "gruzinskie chaczapuri",
  "hala koszyki",
  "zahir kebab",
  "ikea",
  "cinema city",
  "multikino",
  "orlen",
  "stacja paliw",
];

/** Lokale, do których produkt nie pasuje (gość nie wraca albo decyduje ktoś inny). */
const POOR_FIT = /hotel|resort|motel|pensjonat|dwór\b|dwor\b|zamek|sala weselna|dom weselny|wesel|catering|bankiet|stołówk|stolowk|bufet szkoln|szpital|uczelni|uniwersyt|akademia smak|szkoła gotowania|klub nocny|night club|disco|dyskotek|kasyno|casino|stacja paliw|dworzec|lotnisk|airport|food hall|hala targowa|galeria handlow/i;

export function exclusionReason(row: Scorable): string | null {
  const name = row.name.toLowerCase();
  const email = (row.email ?? "").toLowerCase();
  const www = (row.www ?? "").toLowerCase();
  for (const c of CHAINS) {
    if (name.includes(c) || www.includes(c.replace(/[^a-z0-9]/g, ""))) return `sieć (${c})`;
  }
  if (/^(hotel|recepcja|reception|rezerwacje\.hotel)@/.test(email) || /hotel|resort/.test(email.split("@")[1] ?? "")) return "hotel";
  if (POOR_FIT.test(name)) return "nie pasuje do produktu";
  if (/^(praca|rekrutacja|hr|kariera|faktury|ksiegowosc|księgowość|iod|rodo)@/.test(email)) return "adres nie do właściciela";
  return null;
}

/**
 * Punkty: miasto (blisko 40 / region 25 / daleko 10), nisza (6–20), własny opener (+15),
 * strona (+5: są fakty), telefon (+5: można zadzwonić po mailu), e-mail imienny lub
 * na Gmailu (+4: czyta go właściciel, nie agencja), słabe sygnały w nazwie (−15).
 */
export function priorityScore(row: Scorable): number {
  let s = 0;
  const tier = cityTier(row.city);
  s += tier === "blisko" ? 40 : tier === "region" ? 25 : 10;
  s += NICHE_SCORE[(row.niche ?? "").toLowerCase()] ?? 6;
  if (openerOf(row.note)) s += 15;
  if (row.www) s += 5;
  if (row.phone) s += 5;
  const local = (row.email ?? "").split("@")[0];
  const domain = (row.email ?? "").split("@")[1] ?? "";
  if (/gmail\.com|wp\.pl|o2\.pl|onet\.pl|interia\.pl|op\.pl/.test(domain)) s += 4;
  else if (/^(kontakt|info|biuro|hello|hej|restauracja|office)$/.test(local)) s += 2;
  else if (/^(rezerwacje|rezerwacja|booking|marketing|catering|sklep|zamowienia)$/.test(local)) s -= 3;
  if (/pub\b|klub|bar\b|bistro hotel|restauracja hotel/i.test(row.name)) s -= 8;
  return s;
}

/** Sortowanie malejąco po punktach, stabilnie po nazwie. */
export function byPriority<T extends Scorable>(a: T, b: T): number {
  return priorityScore(b) - priorityScore(a) || a.name.localeCompare(b.name, "pl");
}
