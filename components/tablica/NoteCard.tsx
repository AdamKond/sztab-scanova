"use client";

// Jedna karta tablicy: podgląd (markdown) albo edycja (tytuł + tekst).
// Edytować może każdy; przy karcie widać, kto ostatnio zmienił i kiedy.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import Markdown from "@/components/materialy/Markdown";
import { deleteNote, moveNote, updateNote } from "@/lib/crm/board/actions";
import { agoLabel, personName } from "@/lib/crm/board/people";
import type { CrmNote } from "@/lib/crm/types";

export default function NoteCard({
  note,
  startEditing = false,
  canMove = true,
  collapsed = false,
}: {
  note: CrmNote;
  startEditing?: boolean;
  canMove?: boolean;
  /** Protokoły ze spotkań: starsze zwinięte do tytułu. */
  collapsed?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(startEditing);
  const [open, setOpen] = useState(!collapsed);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(fd: FormData) {
    setError(null);
    startTransition(async () => {
      const r = await updateNote(note.id, fd);
      if (r.error) setError(r.error);
      else {
        setEditing(false);
        router.refresh();
      }
    });
  }

  function remove() {
    if (!confirm) {
      setConfirm(true);
      setTimeout(() => setConfirm(false), 3000);
      return;
    }
    startTransition(async () => {
      const r = await deleteNote(note.id);
      if (r.error) setError(r.error);
      else router.refresh();
    });
  }

  const meta = `${note.updated_by ? personName(note.updated_by) : "Sztab"} · ${agoLabel(note.updated_at)}`;

  if (editing) {
    return (
      <Card id={`notatka-${note.id}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(new FormData(e.currentTarget));
          }}
          className="space-y-3"
        >
          <Input name="title" defaultValue={note.title} className="text-[17px] font-semibold" required />
          <Textarea
            name="content_md"
            defaultValue={note.content_md}
            rows={Math.min(30, Math.max(8, note.content_md.split("\n").length + 2))}
            className="font-mono text-[13.5px] leading-relaxed"
            autoFocus
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") e.currentTarget.form?.requestSubmit();
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className={buttonClass("primary", "sm")} disabled={pending}>
              {pending ? "Zapisywanie…" : "Zapisz"}
            </button>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setEditing(false)} disabled={pending}>
              Anuluj
            </button>
            <span className="text-[12px] text-ink-3">Markdown: ## nagłówek, - lista, **pogrubienie**, | tabela |. Zapis: ⌘+Enter.</span>
          </div>
          {error ? <p className="text-[13px] font-medium text-danger">{error}</p> : null}
        </form>
      </Card>
    );
  }

  return (
    <Card id={`notatka-${note.id}`} className="group">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 text-left">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">{note.title}</h2>
          <p className="mt-0.5 text-[12px] text-ink-3">{meta}</p>
        </button>
        <div className="flex shrink-0 items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
          {canMove ? (
            <>
              <button type="button" title="W górę" className={buttonClass("ghost", "sm")} onClick={() => startTransition(async () => void (await moveNote(note.id, "up"), router.refresh()))}>
                ↑
              </button>
              <button type="button" title="W dół" className={buttonClass("ghost", "sm")} onClick={() => startTransition(async () => void (await moveNote(note.id, "down"), router.refresh()))}>
                ↓
              </button>
            </>
          ) : null}
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setEditing(true)}>
            Edytuj
          </button>
          <button type="button" className={buttonClass(confirm ? "danger" : "ghost", "sm")} onClick={remove} disabled={pending}>
            {confirm ? "Na pewno?" : "Usuń"}
          </button>
        </div>
      </div>
      {open ? (
        note.content_md.trim() ? (
          <div className="mt-3">
            <Markdown source={note.content_md} />
          </div>
        ) : (
          <p className="mt-3 text-[13.5px] text-ink-3">Pusta notatka. Kliknij „Edytuj”.</p>
        )
      ) : null}
      {error ? <p className="mt-2 text-[13px] font-medium text-danger">{error}</p> : null}
    </Card>
  );
}
