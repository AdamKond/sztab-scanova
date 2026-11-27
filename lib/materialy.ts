// Materiały — dokumenty robocze (scenariusze, analizy) czytane z docs/materialy/*.md.
// Trzymamy je w repo, bo powstają w sesjach z Claude'em i mają być pod ręką
// w Sztabie (także na telefonie), bez osobnej tabeli i edytora.
import { promises as fs } from "fs";
import path from "path";

export interface Material {
  slug: string;
  title: string;
  /** Pierwszy akapit po tytule — do listy. */
  lead: string;
  body: string;
  updatedAt: string;
}

const DIR = path.join(process.cwd(), "docs", "materialy");

function parse(slug: string, raw: string, updatedAt: string): Material {
  const lines = raw.split("\n");
  const h1 = lines.findIndex((l) => /^#\s+/.test(l));
  const title = h1 >= 0 ? lines[h1].replace(/^#\s+/, "").trim() : slug;
  const rest = h1 >= 0 ? lines.slice(h1 + 1) : lines;
  const lead = rest.find((l) => l.trim() && !/^[#>|\-*`]/.test(l.trim()))?.trim() ?? "";
  return { slug, title, lead, body: rest.join("\n"), updatedAt };
}

export async function listMaterials(): Promise<Material[]> {
  let names: string[] = [];
  try {
    names = (await fs.readdir(DIR)).filter((n) => n.endsWith(".md")).sort();
  } catch {
    return [];
  }
  const out = await Promise.all(
    names.map(async (n) => {
      const file = path.join(DIR, n);
      const [raw, stat] = await Promise.all([fs.readFile(file, "utf8"), fs.stat(file)]);
      return parse(n.replace(/\.md$/, ""), raw, stat.mtime.toISOString());
    }),
  );
  return out;
}

export async function getMaterial(slug: string): Promise<Material | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const file = path.join(DIR, `${slug}.md`);
  try {
    const [raw, stat] = await Promise.all([fs.readFile(file, "utf8"), fs.stat(file)]);
    return parse(slug, raw, stat.mtime.toISOString());
  } catch {
    return null;
  }
}
