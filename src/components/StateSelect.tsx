"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** The state after the site name ("Mapa dos Shows da Cena · São Paulo"). Only São Paulo for now; the
 * select is there so other states can be added later. */
const STATES = [{ value: "sp", label: "São Paulo" }];

export function StateSelect() {
  return (
    <Select defaultValue="sp">
      <SelectTrigger
        aria-label="Estado"
        className="ml-1.5 inline-flex bg-transparent align-middle text-base font-bold sm:text-lg dark:bg-transparent"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATES.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
