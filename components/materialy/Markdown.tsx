// Mini-renderer markdowna bez biblioteki: nagłówki, akapity, listy, tabele,
// cytaty, bloki kodu, linie poziome, pogrubienie/kursywa/kod/linki w linii.
// Wystarcza do dokumentów pisanych przez nas; nie obsługuje HTML.
import type { ReactNode } from "react";

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|(?<![\w*])\*[^*\n]+\*(?![\w*])|(?<![\w_])_[^_\n]+_(?![\w_]))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith("**")) out.push(<strong key={k}>{inline(t.slice(2, -2), i)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={k} className="rounded bg-canvas px-1 py-0.5 text-[0.92em]">{t.slice(1, -1)}</code>);
    else if (t.startsWith("[")) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t)!;
      out.push(<a key={k} href={mm[2]} className="text-accent underline underline-offset-2" target="_blank" rel="noreferrer">{mm[1]}</a>);
    } else out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

export default function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const nodes: ReactNode[] = [];
  let i = 0;
  let k = 0;
  const next = () => `n${k++}`;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { i++; continue; }

    if (t.startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) buf.push(lines[i++]);
      i++;
      nodes.push(<pre key={next()} className="my-3 overflow-x-auto rounded-xl bg-canvas p-3 text-[13px] leading-relaxed"><code>{buf.join("\n")}</code></pre>);
      continue;
    }

    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) {
      const lvl = h[1].length;
      const cls = lvl === 1 ? "mt-8 text-[24px] font-semibold tracking-tight" : lvl === 2 ? "mt-8 text-[20px] font-semibold tracking-tight" : lvl === 3 ? "mt-6 text-[16px] font-semibold" : "mt-4 text-[14px] font-semibold uppercase tracking-wide text-ink-2";
      const content = inline(h[2], k);
      nodes.push(lvl === 1 ? <h1 key={next()} className={cls}>{content}</h1> : lvl === 2 ? <h2 key={next()} className={cls}>{content}</h2> : lvl === 3 ? <h3 key={next()} className={cls}>{content}</h3> : <h4 key={next()} className={cls}>{content}</h4>);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { nodes.push(<hr key={next()} className="my-6 border-line" />); i++; continue; }

    if (t.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const r = lines[i].trim();
        if (!/^\|?\s*:?-{2,}/.test(r)) rows.push(splitRow(r));
        i++;
      }
      const [head, ...body] = rows;
      nodes.push(
        <div key={next()} className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-[13.5px]">
            {head ? <thead className="bg-canvas text-left"><tr>{head.map((c, j) => <th key={j} className="px-3 py-2 font-semibold">{inline(c, j)}</th>)}</tr></thead> : null}
            <tbody>{body.map((r, ri) => <tr key={ri} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="px-3 py-2">{inline(c, j)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (t.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) buf.push(lines[i++].trim().replace(/^>\s?/, ""));
      nodes.push(<blockquote key={next()} className="my-3 border-l-[3px] border-accent/60 bg-canvas/60 px-4 py-3 text-[15px] leading-relaxed">{buf.map((b, j) => <p key={j} className={j ? "mt-2" : ""}>{b.trim() ? inline(b, j) : " "}</p>)}</blockquote>);
      continue;
    }

    const ul = /^[-*]\s+/.test(t);
    const ol = /^\d+[.)]\s+/.test(t);
    if (ul || ol) {
      const items: ReactNode[][] = [];
      const re = ul ? /^[-*]\s+/ : /^\d+[.)]\s+/;
      while (i < lines.length) {
        const cur = lines[i];
        const ct = cur.trim();
        if (re.test(ct) && !/^\s{2,}/.test(cur)) { items.push([inline(ct.replace(re, ""), i)]); i++; continue; }
        if (ct && /^\s+/.test(cur) && items.length) { items[items.length - 1].push(" ", ...inline(ct.replace(/^[-*]\s+/, ""), i)); i++; continue; }
        break;
      }
      const cls = `my-2 space-y-1 pl-5 text-[15px] leading-relaxed ${ul ? "list-disc" : "list-decimal"}`;
      nodes.push(ul ? <ul key={next()} className={cls}>{items.map((it, j) => <li key={j}>{it}</li>)}</ul> : <ol key={next()} className={cls}>{items.map((it, j) => <li key={j}>{it}</li>)}</ol>);
      continue;
    }

    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|[-*]\s|\d+[.)]\s|>|\||```)/.test(lines[i].trim()) && !/^(-{3,}|\*{3,})$/.test(lines[i].trim())) buf.push(lines[i++].trim());
    nodes.push(<p key={next()} className="my-2 text-[15px] leading-relaxed">{inline(buf.join(" "), k)}</p>);
  }
  return <div className="text-ink">{nodes}</div>;
}
