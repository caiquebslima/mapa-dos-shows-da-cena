import { describe, expect, it } from "vitest";
import { parseCoordinates } from "@/lib/geo";

describe("parseCoordinates", () => {
  it("reads what Google Maps copies (lat, lng)", () => {
    expect(parseCoordinates("-23.558048, -46.686836")).toEqual({
      lat: -23.558048,
      lng: -46.686836,
    });
    expect(parseCoordinates("  -22.9068,-43.1729 ")).toEqual({ lat: -22.9068, lng: -43.1729 });
  });
  it("refuses anything else, or a point outside Brazil", () => {
    for (const bad of ["", "-23.55", "abc, def", "23.55 46.68", "48.85, 2.35", "-23.55, -46.68, 1"])
      expect(parseCoordinates(bad), bad).toBeNull();
  });
});
