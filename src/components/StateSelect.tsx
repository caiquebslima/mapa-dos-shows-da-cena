"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAPS } from "@/components/map/cities";
import { useCurrentUf } from "@/lib/hooks/useCurrentUf";
import { track } from "@/lib/analytics";
import { DEFAULT_UF, homePath, UFS, venuesPath, type Uf } from "@/lib/states";

/** The state after the site name ("Mapa dos Shows da Cena · São Paulo"): picks the map, /sp, /rj or
 * /pr ("/" is São Paulo). Other pages show São Paulo and switch to the chosen state's map. */
export function StateSelect() {
  const router = useRouter();
  const { uf, onVenues } = useCurrentUf();
  // On a venue list, switching state opens that state's list; elsewhere its map.
  return (
    <StateSelectView
      current={uf}
      onPick={(next) => {
        track("state_changed", { from: uf, to: next });
        router.push(onVenues ? venuesPath(next) : homePath(next));
      }}
    />
  );
}

/** The select itself. The layout renders it with São Paulo as the Suspense fallback: reading the
 * path (usePathname) can't happen while prerendering pages with route params. */
export function StateSelectView({
  current = DEFAULT_UF,
  onPick,
}: {
  current?: Uf;
  onPick?: (uf: Uf) => void;
}) {
  return (
    <Select value={current} onValueChange={(uf) => onPick?.(uf as Uf)}>
      <SelectTrigger
        // The visible text (the state's name) must be part of the name (WCAG 2.5.3).
        aria-label={`Estado: ${MAPS[current].name}`}
        className="bg-transparent text-lg font-bold sm:text-xl dark:bg-transparent"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {UFS.map((uf) => (
          <SelectItem key={uf} value={uf}>
            {MAPS[uf].name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
