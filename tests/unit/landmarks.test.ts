import { describe, expect, it } from "vitest";
import { MAIN_NEIGHBORHOODS, neighborhoodLabels, ZONE_LABELS } from "@/components/map/landmarks";
import { MAPS } from "@/components/map/cities";

const VIEWBOX = MAPS.sp.viewbox;

describe("map landmarks", () => {
  it("names the five zones of the capital", () => {
    expect(ZONE_LABELS.sp.map((z) => z.name)).toEqual([
      "Centro",
      "Zona Norte",
      "Zona Oeste",
      "Zona Sul",
      "Zona Leste",
    ]);
  });

  it("keeps every zone and main neighborhood name inside its capital's map", () => {
    for (const uf of ["sp", "rj", "pr"] as const)
      for (const z of [...ZONE_LABELS[uf], ...MAIN_NEIGHBORHOODS[uf]]) {
        expect(z.x, `${uf} ${z.name}`).toBeGreaterThan(0);
        expect(z.x, `${uf} ${z.name}`).toBeLessThan(MAPS[uf].viewbox.w);
        expect(z.y, `${uf} ${z.name}`).toBeGreaterThan(0);
        expect(z.y, `${uf} ${z.name}`).toBeLessThan(MAPS[uf].viewbox.h);
      }
  });

  it("names only the capital's neighborhoods that have venues, just above their dots", () => {
    const v = (neighborhood: string | null, city: string | null, x: number, y: number) => ({
      neighborhood,
      city,
      map_x: x,
      map_y: y,
    });
    const labels = neighborhoodLabels(
      [
        v("Vila Madalena", "São Paulo", 40, 50),
        v("Vila Madalena", "São Paulo", 42, 52),
        v("Barra Funda", "São Paulo", 45, 40),
        v("Vila Santana", "Sorocaba", 10, 10), // another city
        v(null, "São Paulo", 30, 30),
      ],
      MAPS.sp,
    );
    const fromVenues = labels.slice(0, 2);
    expect(fromVenues.map((l) => l.name)).toEqual(["Vila Madalena", "Barra Funda"]);
    // The main neighborhoods follow, without repeating the ones the venues already name.
    const names = labels.map((l) => l.name);
    expect(names).toContain("Pinheiros");
    expect(names.filter((n) => n === "Vila Madalena")).toHaveLength(1);
    expect(names).toHaveLength(2 + MAIN_NEIGHBORHOODS.sp.length - 2);
    const vm = labels[0];
    expect(vm.x).toBeCloseTo((41 / 100) * VIEWBOX.w);
    expect(vm.y).toBeLessThan((50 / 100) * VIEWBOX.h); // above the topmost dot
  });
});
