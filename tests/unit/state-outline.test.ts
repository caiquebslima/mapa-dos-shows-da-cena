import { describe, expect, it } from "vitest";
import { latLngToMapUnits } from "@/components/map/landmarks";
import { insideState } from "@/components/map/outline";
import { MAPS } from "@/components/map/cities";
import outline from "@/components/map/states/sp/state-outline.json";
import rjOutline from "@/components/map/states/rj/state-outline.json";

const at = (lat: number, lng: number) => insideState(latLngToMapUnits(lat, lng, MAPS.sp), outline);
const inRio = (lat: number, lng: number) =>
  insideState(latLngToMapUnits(lat, lng, MAPS.rj), rjOutline);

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
  it("on a capital-only map, is true inside the cities drawn only", () => {
    expect(inRio(-22.9068, -43.1729)).toBe(true); // Rio de Janeiro, centro
    expect(inRio(-22.8833, -43.1036)).toBe(true); // Niterói, drawn with Rio
    expect(inRio(-22.8268, -43.0634)).toBe(false); // São Gonçalo, not drawn
  });
});
