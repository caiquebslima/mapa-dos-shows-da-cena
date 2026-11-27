// Draft layout of the illustrated map (viewBox 360×640, portrait). Not geographic on purpose (spec §4):
// Zona Oeste and Centro are enlarged; outlying cities are small and pulled close; Alto Tietê runs down the east edge.
import { REGION_LIST } from "@/lib/regions";

export const VIEWBOX = { w: 360, h: 640 } as const;

export type Region = {
  id: string;
  label: string;
  outline: [number, number][];
  labelAt: [number, number];
  labelAnchor: "start" | "middle" | "end";
  /** Display lines for the label (long names wrap to fit small shapes). */
  labelLines: string[];
};

/** Irregular blob around an ellipse: radii vary per point so shapes look hand-drawn, not geometric. */
function blob(cx: number, cy: number, rx: number, ry: number, bumps: number[]): [number, number][] {
  return bumps.map((k, i) => {
    const a = (i / bumps.length) * Math.PI * 2 - Math.PI / 2;
    return [Math.round(cx + Math.cos(a) * rx * k), Math.round(cy + Math.sin(a) * ry * k)];
  });
}

const B8 = [1, 0.92, 1.04, 0.95, 1, 0.9, 1.05, 0.94];
const B10 = [1, 0.93, 1.05, 0.96, 0.9, 1.03, 0.97, 0.92, 1.04, 0.95];

// [id, cx, cy, rx, ry, bumps, label x, label y, label anchor]
type Anchor = Region["labelAnchor"];
const SHAPES: [string, number, number, number, number, number[], number, number, Anchor?][] = [
  ["guarulhos", 255, 52, 48, 30, B8, 255, 46],
  ["zona-norte", 170, 118, 82, 44, B10, 170, 104],
  ["osasco", 38, 178, 30, 24, B8, 38, 174],
  ["zona-oeste", 100, 292, 84, 120, B10, 100, 206],
  ["centro", 222, 240, 44, 68, B10, 222, 200],
  ["zona-leste", 302, 238, 40, 86, B10, 302, 186],
  ["zona-sul", 232, 386, 58, 66, B10, 232, 392],
  ["ferraz-de-vasconcelos", 328, 352, 22, 18, B8, 304, 344, "end"],
  ["poa", 330, 392, 20, 16, B8, 306, 396, "end"],
  ["suzano", 326, 434, 26, 20, B8, 296, 438, "end"],
  ["mogi-das-cruzes", 318, 492, 36, 34, B8, 318, 478],
  ["taboao-da-serra", 44, 440, 34, 20, B8, 44, 436],
  ["embu-das-artes", 52, 488, 38, 22, B8, 52, 484],
  ["diadema", 122, 500, 30, 24, B8, 122, 496],
  ["sao-bernardo-do-campo", 178, 520, 32, 34, B8, 178, 512],
  ["sao-caetano-do-sul", 238, 478, 24, 16, B8, 238, 482],
  ["santo-andre", 248, 532, 36, 28, B8, 252, 528],
  ["maua", 262, 592, 30, 22, B8, 262, 590],
];

const labelOf = new Map(REGION_LIST.map((r) => [r.id, r.label]));
const WRAP: Record<string, string[]> = {
  "ferraz-de-vasconcelos": ["Ferraz de", "Vasconcelos"],
  "sao-bernardo-do-campo": ["São Bernardo", "do Campo"],
};

export const REGIONS: Region[] = SHAPES.map(
  ([id, cx, cy, rx, ry, bumps, lx, ly, anchor = "middle"]) => ({
    id,
    label: labelOf.get(id)!,
    outline: blob(cx, cy, rx, ry, bumps),
    labelAt: [lx, ly],
    labelAnchor: anchor,
    labelLines: WRAP[id] ?? [labelOf.get(id)!],
  }),
);
