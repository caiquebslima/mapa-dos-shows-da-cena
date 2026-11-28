import { searchKey } from "@/lib/text";

export type RegionInfo = { region: string; city: string; state: "SP" };

/** Map regions: the 5 capital zones plus each neighboring city. Ids double as map <g> ids (`region-<id>`). */
export const REGION_LIST: { id: string; label: string; city: string }[] = [
  { id: "centro", label: "Centro", city: "São Paulo" },
  { id: "zona-oeste", label: "Zona Oeste", city: "São Paulo" },
  { id: "zona-norte", label: "Zona Norte", city: "São Paulo" },
  { id: "zona-sul", label: "Zona Sul", city: "São Paulo" },
  { id: "zona-leste", label: "Zona Leste", city: "São Paulo" },
  { id: "osasco", label: "Osasco", city: "Osasco" },
  { id: "taboao-da-serra", label: "Taboão da Serra", city: "Taboão da Serra" },
  { id: "embu-das-artes", label: "Embu das Artes", city: "Embu das Artes" },
  { id: "santo-andre", label: "Santo André", city: "Santo André" },
  { id: "sao-bernardo-do-campo", label: "São Bernardo do Campo", city: "São Bernardo do Campo" },
  { id: "sao-caetano-do-sul", label: "São Caetano do Sul", city: "São Caetano do Sul" },
  { id: "diadema", label: "Diadema", city: "Diadema" },
  { id: "maua", label: "Mauá", city: "Mauá" },
  { id: "guarulhos", label: "Guarulhos", city: "Guarulhos" },
  { id: "ferraz-de-vasconcelos", label: "Ferraz de Vasconcelos", city: "Ferraz de Vasconcelos" },
  { id: "poa", label: "Poá", city: "Poá" },
  { id: "suzano", label: "Suzano", city: "Suzano" },
  { id: "mogi-das-cruzes", label: "Mogi das Cruzes", city: "Mogi das Cruzes" },
  { id: "sorocaba", label: "Sorocaba", city: "Sorocaba" },
  { id: "sao-carlos", label: "São Carlos", city: "São Carlos" },
  { id: "santos", label: "Santos", city: "Santos" },
  { id: "bauru", label: "Bauru", city: "Bauru" },
];

export const REGION_IDS = REGION_LIST.map((r) => r.id);

const byLabel = new Map(REGION_LIST.map((r) => [searchKey(r.label), r]));

/** CSV "Região ou cidade" value -> region/city, or null when unknown (e.g. "Alto Tietê", which is not a city). */
export function regionFor(label: string): RegionInfo | null {
  const r = byLabel.get(searchKey(label));
  return r ? { region: r.id, city: r.city, state: "SP" } : null;
}
