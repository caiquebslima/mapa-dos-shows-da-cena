"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_UF, homePath, isUf, MAPS, UFS, type Uf } from "@/components/map/cities";

/** The state after the site name ("Mapa dos Shows da Cena · São Paulo"): picks the map, /sp, /rj or
 * /pr ("/" is São Paulo). Other pages show São Paulo and switch to the chosen state's map. */
export function StateSelect() {
  const router = useRouter();
  const path = usePathname();
  const first = path.split("/")[1];
  // On a venue list (/casas, /rj/casas), switching state opens that state's list; elsewhere its map.
  const onVenues = path === "/casas" || /^\/[a-z]{2}\/casas$/.test(path);
  const target = (uf: Uf) =>
    onVenues ? (uf === DEFAULT_UF ? "/casas" : `/${uf}/casas`) : homePath(uf);
  return (
    <StateSelectView
      current={isUf(first) ? first : DEFAULT_UF}
      onPick={(uf) => router.push(target(uf))}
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
        aria-label="Estado"
        className="bg-transparent text-xl font-bold sm:text-2xl dark:bg-transparent"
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
