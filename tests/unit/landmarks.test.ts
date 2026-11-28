import { describe, expect, it } from "vitest";
import { neighborhoodLabels, ZONE_LABELS } from "@/components/map/landmarks";
import { VIEWBOX } from "@/components/map/cities";

describe("map landmarks", () => {
  it("names the five zones of the capital", () => {
    expect(ZONE_LABELS.map((z) => z.name)).toEqual([
      "Centro",
      "Zona Norte",
      "Zona Oeste",
      "Zona Sul",
      "Zona Leste",
    ]);
  });

  it("names only the capital's neighborhoods that have venues, just above their dots", () => {
    const v = (neighborhood: string | null, city: string | null, x: number, y: number) => ({
      neighborhood,
      city,
      map_x: x,
      map_y: y,
    });
    const labels = neighborhoodLabels([
      v("Vila Madalena", "São Paulo", 40, 50),
      v("Vila Madalena", "São Paulo", 42, 52),
      v("Barra Funda", "São Paulo", 45, 40),
      v("Vila Santana", "Sorocaba", 10, 10), // another city
      v(null, "São Paulo", 30, 30),
    ]);
    expect(labels.map((l) => l.name)).toEqual(["Vila Madalena", "Barra Funda"]);
    const vm = labels[0];
    expect(vm.x).toBeCloseTo((41 / 100) * VIEWBOX.w);
    expect(vm.y).toBeLessThan((50 / 100) * VIEWBOX.h); // above the topmost dot
  });
});
