"use client";

import { useState } from "react";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MAX_BANDS } from "@/lib/submissions/schema";
import { searchKey } from "@/lib/text";
import { cn } from "@/lib/utils";
import { MIN_SEARCH_LETTERS, SearchHint } from "./SearchHint";

export type Option = { id: string; name: string };

// Band values: "id:<uuid>" for bands we know, "new:<name>" for names typed by the submitter.
export const bandValue = (b: Option) => `id:${b.id}`;

/** Picks up to 20 bands: search the known ones, or add a name as a new band (goes to approval). */
export function BandPicker({
  id,
  bands,
  selected,
  onChange,
  labelOf,
  invalid,
}: {
  id: string;
  bands: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  labelOf: (value: string) => string;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const full = selected.length >= MAX_BANDS;
  const typed = query.trim();
  const exists = bands.some((b) => searchKey(b.name) === searchKey(typed));
  // Known bands are listed from 3 letters; a new name can be added at any length ("Ö", "Yma").
  const searching = typed.length >= MIN_SEARCH_LETTERS;

  function add(value: string) {
    if (full || selected.includes(value)) return;
    onChange([...selected, value]);
    setQuery("");
  }

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Bandas escolhidas">
          {selected.map((v, i) => (
            <li
              key={v}
              className={cn(
                "flex items-center gap-1 bg-background py-0.5 pr-0.5 pl-3 text-sm",
                i % 2 ? "doodle" : "doodle-alt",
              )}
            >
              {labelOf(v)}
              {v.startsWith("new:") && (
                <span className="text-xs text-muted-foreground">(nova)</span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Remover ${labelOf(v)}`}
                onClick={() => onChange(selected.filter((s) => s !== v))}
              >
                <XIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-labelledby={`${id}-label`}
            aria-invalid={invalid}
            aria-required
            disabled={full}
            className="w-full justify-between font-normal"
          >
            <span className="text-muted-foreground">
              {full
                ? "Máximo de 20 bandas"
                : selected.length
                  ? "Adicionar outra banda"
                  : "Adicionar banda"}
            </span>
            <PlusIcon aria-hidden className="opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <Command>
            <CommandInput placeholder="Nome da banda…" value={query} onValueChange={setQuery} />
            <CommandList>
              {/* Only when nothing can be added: next to "Adicionar … como banda nova" it's noise,
                  and it sat over that option while the popup moved. */}
              {!searching && <SearchHint />}
              {searching && exists && <CommandEmpty>Nenhuma banda com esse nome.</CommandEmpty>}
              {typed && !exists && (
                // forceMount on the group too, or cmdk hides it when no band matches.
                <CommandGroup forceMount>
                  <CommandItem
                    forceMount
                    value={`__new__${typed}`}
                    onSelect={() => add(`new:${typed}`)}
                  >
                    <PlusIcon aria-hidden /> Adicionar &quot;{typed}&quot; como banda nova
                  </CommandItem>
                </CommandGroup>
              )}
              <CommandGroup>
                {(searching ? bands : []).map((b) => (
                  <CommandItem
                    key={b.id}
                    value={b.name}
                    keywords={[searchKey(b.name)]}
                    disabled={selected.includes(bandValue(b))}
                    onSelect={() => add(bandValue(b))}
                  >
                    <CheckIcon
                      aria-hidden
                      className={cn(selected.includes(bandValue(b)) ? "opacity-100" : "opacity-0")}
                    />
                    {b.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p role="status" className="text-sm text-muted-foreground">
        {full ? "Máximo de 20 bandas por show" : ""}
      </p>
    </div>
  );
}
