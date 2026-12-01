"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { rankByName } from "@/lib/text";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { MAX_SUGGESTIONS, MIN_SEARCH_LETTERS, SearchHint, useDebounced } from "./SearchHint";

/** `place`: the venue's city, shown next to its name so same-named venues in different states differ. */
export type VenueOption = { id: string; name: string; place?: string };

/** The picker's value when the venue isn't on the list (the form then asks for it). */
export const NEW_VENUE = "__nova__";

/** Searchable venue list (98+ venues), with a way out when the venue isn't there yet: the typed
 * name goes along, to fill in the new venue's form. */
export function VenuePicker({
  id,
  venues,
  value,
  onChange,
  invalid,
}: {
  id: string;
  venues: VenueOption[];
  value: string | null;
  onChange: (v: string, typedName?: string) => void;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const settled = useDebounced(typed);
  const searching = settled.length >= MIN_SEARCH_LETTERS;
  // Best matches by name first; then venues that only match with their city ("rockambole sp").
  const byName = searching ? rankByName(venues, settled, (v) => v.name, MAX_SUGGESTIONS) : [];
  const matches = byName.concat(
    searching && byName.length < MAX_SUGGESTIONS
      ? rankByName(
          venues.filter((v) => !byName.includes(v)),
          settled,
          (v) => `${v.name} ${v.place ?? ""}`,
          MAX_SUGGESTIONS - byName.length,
        )
      : [],
  );
  // A new search starts at the top of the list, where the best match is.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [settled]);
  // What people look for, and whether they find it (searches with no results point at missing data).
  useEffect(() => {
    if (searching)
      track("picker_search", { picker: "venue", query: settled, results: matches.length });
    // Once per settled search, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);
  const current =
    value === NEW_VENUE ? "Minha casa não está na lista" : venues.find((v) => v.id === value)?.name;
  return (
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
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !current && "text-muted-foreground")}>
            {current ?? "Selecione a casa…"}
          </span>
          <ChevronsUpDownIcon aria-hidden className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Buscar casa…" value={query} onValueChange={setQuery} />
          <CommandList ref={list}>
            {searching ? <CommandEmpty>Nenhuma casa com esse nome.</CommandEmpty> : <SearchHint />}
            <CommandGroup>
              {matches.map((v) => (
                <CommandItem
                  key={v.id}
                  value={v.id}
                  onSelect={() => {
                    onChange(v.id);
                    setOpen(false);
                  }}
                >
                  <CheckIcon
                    aria-hidden
                    className={cn(value === v.id ? "opacity-100" : "opacity-0")}
                  />
                  {v.name}
                  {v.place && (
                    <span className="ml-auto text-xs text-muted-foreground">{v.place}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator alwaysRender />
            {/* forceMount on the group too, or cmdk hides it when no venue matches. */}
            <CommandGroup forceMount>
              <CommandItem
                forceMount
                value="__nova__"
                onSelect={() => {
                  onChange(NEW_VENUE, typed);
                  setOpen(false);
                }}
              >
                <PlusIcon aria-hidden />
                {typed ? (
                  <span>Adicionar &quot;{typed}&quot; para aprovação</span>
                ) : (
                  "Minha casa não está na lista"
                )}
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
