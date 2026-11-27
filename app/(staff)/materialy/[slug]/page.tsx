import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "@/components/shell/Topbar";
import Card from "@/components/ui/Card";
import Markdown from "@/components/materialy/Markdown";
import { getMaterial } from "@/lib/materialy";

export default async function MaterialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = await getMaterial(slug);
  if (!m) notFound();
  return (
    <>
      <Topbar
        title={m.title}
        subtitle={
          <Link href="/materialy" className="text-accent underline underline-offset-2">
            ← Wszystkie materiały
          </Link>
        }
      />
      <Card className="anim-in max-w-3xl">
        <Markdown source={m.body} />
      </Card>
    </>
  );
}
