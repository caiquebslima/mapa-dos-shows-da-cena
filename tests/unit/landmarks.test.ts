import { describe, expect, it } from "vitest";
import { latLngToMapUnits, ZONE_LABELS, NEIGHBORHOOD_LABELS } from "@/components/map/landmarks";
import locations from "../../data/venue-locations.json";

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

  it("puts a neighborhood name next to the venues in it", () => {
    // Pinheiros venues sit within ~2 km (≈ 7 map units) of the "Pinheiros" label.
    const label = NEIGHBORHOOD_LABELS.find((n) => n.name === "Pinheiros")!;
    for (const slug of ["algohits", "picles", "casa-slamb", "a-porta-maldita"] as const) {
      const v = latLngToMapUnits(locations[slug].lat, locations[slug].lng);
      expect(Math.hypot(v.x - label.x, v.y - label.y), slug).toBeLessThan(7);
    }
  });
});
