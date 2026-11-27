// Materiały — scenariusze, analizy i inne dokumenty robocze z docs/materialy.
// Tylko do czytania; edycja = commit w repo (powstają w sesjach z Claude'em).
import Link from "next/link";
import Topbar from "@/components/shell/Topbar";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { listMaterials } from "@/lib/materialy";

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
}

export default async function MaterialyPage() {
  const items = await listMaterials();
  return (
    <>
      <Topbar title="Materiały" subtitle={`${items.length} dokumentów: scenariusze rolek, analizy konkurencji, notatki do nagrań.`} />
      <div className="anim-in space-y-3">
        {items.length === 0 ? (
          <EmptyState title="Brak materiałów" hint="Pliki .md w docs/materialy pojawią się tutaj po deployu." />
        ) : (
          items.map((m) => (
            <Link key={m.slug} href={`/materialy/${m.slug}`} className="block">
              <Card className="transition hover:shadow-lg">
                <h2 className="text-[17px] font-semibold tracking-tight text-ink">{m.title}</h2>
                {m.lead ? <p className="mt-1 line-clamp-2 text-[14px] text-ink-2">{m.lead}</p> : null}
                <p className="mt-2 text-[12px] text-ink-2">{fmt(m.updatedAt)}</p>
              </Card>
            </Link>
          ))
        )}
      </div>
    </>
  );
}
