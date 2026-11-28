import { searchKey } from "@/lib/text";

export type RegionInfo = { region: string; city: string; state: string };

/** Map regions: the 5 capital zones plus each neighboring city of São Paulo, then the other states'
 * capitals (their maps show only the capital for now). `state` decides which map a venue is on. */
export const REGION_LIST: { id: string; label: string; city: string; state: string }[] = [
  { id: "centro", label: "Centro", city: "São Paulo", state: "SP" },
  { id: "zona-oeste", label: "Zona Oeste", city: "São Paulo", state: "SP" },
  { id: "zona-norte", label: "Zona Norte", city: "São Paulo", state: "SP" },
  { id: "zona-sul", label: "Zona Sul", city: "São Paulo", state: "SP" },
  { id: "zona-leste", label: "Zona Leste", city: "São Paulo", state: "SP" },
  { id: "osasco", label: "Osasco", city: "Osasco", state: "SP" },
  { id: "taboao-da-serra", label: "Taboão da Serra", city: "Taboão da Serra", state: "SP" },
  { id: "embu-das-artes", label: "Embu das Artes", city: "Embu das Artes", state: "SP" },
  { id: "santo-andre", label: "Santo André", city: "Santo André", state: "SP" },
  {
    id: "sao-bernardo-do-campo",
    label: "São Bernardo do Campo",
    city: "São Bernardo do Campo",
    state: "SP",
  },
  {
    id: "sao-caetano-do-sul",
    label: "São Caetano do Sul",
    city: "São Caetano do Sul",
    state: "SP",
  },
  { id: "diadema", label: "Diadema", city: "Diadema", state: "SP" },
  { id: "maua", label: "Mauá", city: "Mauá", state: "SP" },
  { id: "guarulhos", label: "Guarulhos", city: "Guarulhos", state: "SP" },
  {
    id: "ferraz-de-vasconcelos",
    label: "Ferraz de Vasconcelos",
    city: "Ferraz de Vasconcelos",
    state: "SP",
  },
  { id: "poa", label: "Poá", city: "Poá", state: "SP" },
  { id: "suzano", label: "Suzano", city: "Suzano", state: "SP" },
  { id: "mogi-das-cruzes", label: "Mogi das Cruzes", city: "Mogi das Cruzes", state: "SP" },
  { id: "sorocaba", label: "Sorocaba", city: "Sorocaba", state: "SP" },
  { id: "sao-carlos", label: "São Carlos", city: "São Carlos", state: "SP" },
  { id: "santos", label: "Santos", city: "Santos", state: "SP" },
  { id: "bauru", label: "Bauru", city: "Bauru", state: "SP" },
  { id: "rio-de-janeiro", label: "Rio de Janeiro (RJ)", city: "Rio de Janeiro", state: "RJ" },
  { id: "niteroi", label: "Niterói (RJ)", city: "Niterói", state: "RJ" },
  { id: "curitiba", label: "Curitiba (PR)", city: "Curitiba", state: "PR" },
];

export const REGION_IDS = REGION_LIST.map((r) => r.id);

const byLabel = new Map(REGION_LIST.map((r) => [searchKey(r.label), r]));

/** CSV "Região ou cidade" value -> region/city, or null when unknown (e.g. "Alto Tietê", which is not a city). */
export function regionFor(label: string): RegionInfo | null {
  const r = byLabel.get(searchKey(label));
  return r ? { region: r.id, city: r.city, state: r.state } : null;
}
