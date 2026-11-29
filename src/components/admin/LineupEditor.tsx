"use client";

import { useId, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react";
import { AdminForm } from "@/components/admin/AdminForm";
import { Button } from "@/components/ui/button";
import { searchKey } from "@/lib/text";

type Band = { id: string; name: string };
/** A lineup row: an existing band (id) or a name to create on save. */
type Row = { key: string; name: string; id?: string };

/** The show's lineup, in flyer order: reorder, remove, or add bands (existing ones are suggested as
 * you type; any other name becomes a new band when saved). Saves through adminAction (event.lineup). */
export function LineupEditor({
  eventId,
  lineup,
  bands,
}: {
  eventId: string;
  lineup: Band[];
  bands: Band[];
}) {
  const listId = useId();
  const [rows, setRows] = useState<Row[]>(
    lineup.map((b) => ({ key: b.id, name: b.name, id: b.id })),
  );
  const [draft, setDraft] = useState("");
  const byKey = new Map(bands.map((b) => [searchKey(b.name), b]));

  function add() {
    const name = draft.trim();
    if (!name) return;
    const existing = byKey.get(searchKey(name));
    const key = existing?.id ?? `new:${searchKey(name)}`;
    if (!rows.some((r) => r.key === key))
      setRows([...rows, existing ? { key, name: existing.name, id: existing.id } : { key, name }]);
    setDraft("");
  }
  const move = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setRows(next);
  };

  return (
    <AdminForm
      op="event.lineup"
      id={eventId}
      hidden={{ lineup: JSON.stringify(rows.map((r) => (r.id ? { id: r.id } : { name: r.name }))) }}
    >
      <ol className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.key} className="doodle flex items-center gap-2 py-1 pr-1 pl-3">
            <span className="w-5 text-sm text-muted-foreground">{i + 1}.</span>
            <span className="min-w-0 flex-1 font-bold">
              {r.name}
              {!r.id && <span className="ml-2 text-xs font-normal text-(--active)">nova</span>}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Subir ${r.name}`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Descer ${r.name}`}
              disabled={i === rows.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDownIcon aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Tirar ${r.name}`}
              onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
            >
              <XIcon aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma banda. Adicione pelo menos uma.</p>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          Adicionar banda
          <input
            list={listId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the band instead of submitting the whole form. Not while an input method
              // (Japanese, Chinese, Korean…) is composing: there Enter confirms the characters.
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.nativeEvent.isComposing) return;
                add();
              }
            }}
            placeholder="Nome da banda"
            autoComplete="off"
            className="text-input font-normal"
          />
        </label>
        <datalist id={listId}>
          {bands.map((b) => (
            <option key={b.id} value={b.name} />
          ))}
        </datalist>
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          <PlusIcon aria-hidden /> Adicionar
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Nomes que não estão na lista viram bandas novas, já aprovadas.
      </p>
      <Button type="submit" className="self-start" disabled={rows.length === 0}>
        Salvar bandas
      </Button>
    </AdminForm>
  );
}
