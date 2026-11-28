import { describe, expect, it } from "vitest";
import { latLngToMapUnits } from "@/components/map/landmarks";
import { insideState } from "@/components/map/outline";
import outline from "@/components/map/state-outline.json";

const at = (lat: number, lng: number) => insideState(latLngToMapUnits(lat, lng), outline);

describe("insideState", () => {
  it("is true for places in São Paulo state", () => {
    expect(at(-23.5505, -46.6333)).toBe(true); // São Paulo (capital)
    expect(at(-23.5015, -47.4526)).toBe(true); // Sorocaba
    expect(at(-23.9608, -46.3336)).toBe(true); // Santos
    expect(at(-22.3246, -49.0871)).toBe(true); // Bauru
  });
  it("is false for places outside it", () => {
    expect(at(-22.9068, -43.1729)).toBe(false); // Rio de Janeiro
    expect(at(-19.9167, -43.9345)).toBe(false); // Belo Horizonte
    expect(at(-25.4284, -49.2733)).toBe(false); // Curitiba
    expect(at(-22.0, -45.0)).toBe(false); // southern Minas Gerais, inside SP's bounding box
    expect(at(38.72, -9.14)).toBe(false); // Lisbon
  });
});
