// The states the site covers and what each one has. Their maps (size, projection, capital) are in
// src/components/map/cities.ts; adding a state: build its map, add it here and to MAPS, and allow
// its code in the venues' `state` check (migration). See docs/architecture.md.

/** States with a map, as they appear in the URL (/sp, /rj, /pr). */
export const UFS = ["sp", "rj", "pr"] as const;
export type Uf = (typeof UFS)[number];

/** The site's first state: "/" and "/casas" are its pages, and venues with no known state fall back
 * to it. */
export const DEFAULT_UF: Uf = "sp";

type StateInfo = {
  /** "São Paulo", "Rio de Janeiro", "Paraná". */
  name: string;
  /** The capital's name, for addresses with no city ("Curitiba"). */
  capital: string;
  /** The map draws only the capital (plus a few neighbors), not the whole state. */
  capitalOnly: boolean;
  /** "Perto de mim" on the map. Off on capital-only maps, where almost everyone is "outside". */
  locate: boolean;
};

export const STATES: Record<Uf, StateInfo> = {
  sp: { name: "São Paulo", capital: "São Paulo", capitalOnly: false, locate: true },
  rj: { name: "Rio de Janeiro", capital: "Rio de Janeiro", capitalOnly: true, locate: false },
  pr: { name: "Paraná", capital: "Curitiba", capitalOnly: true, locate: false },
};

/** The codes venues store in their `state` column ("SP", "RJ", "PR"). */
export const STATE_CODES = UFS.map((u) => u.toUpperCase()) as [string, ...string[]];

export const isUf = (v: string | null | undefined): v is Uf => UFS.includes(v as Uf);

/** A venue's `state` column ("SP") -> its uf, São Paulo when unknown. */
export const ufOfState = (state: string | null | undefined): Uf => {
  const uf = state?.toLowerCase();
  return isUf(uf) ? uf : DEFAULT_UF;
};

/** A state's map page: "/" for São Paulo (the site's original address), /rj and /pr for the rest. */
export const homePath = (uf: Uf) => (uf === DEFAULT_UF ? "/" : `/${uf}`);

/** A state's venue list: /casas for São Paulo, /rj/casas and /pr/casas for the rest. */
export const venuesPath = (uf: Uf) => (uf === DEFAULT_UF ? "/casas" : `/${uf}/casas`);

/** The show form, preselecting the state for a new venue (none needed for São Paulo). */
export const submitPath = (uf: Uf) => (uf === DEFAULT_UF ? "/enviar" : `/enviar?uf=${uf}`);
