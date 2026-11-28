import { describe, expect, it } from "vitest";
import { addressLine } from "@/lib/format";

describe("addressLine", () => {
  it("joins street, neighborhood, city and state with dashes", () => {
    expect(
      addressLine({
        address: "Rua Lopes Chaves, 391",
        neighborhood: "Barra Funda",
        city: "São Paulo",
      }),
    ).toBe("Rua Lopes Chaves, 391 - Barra Funda - São Paulo - SP");
  });

  it("skips what's missing; the city defaults to São Paulo", () => {
    expect(addressLine({ address: "Rua Patizal, 38", neighborhood: null, city: null })).toBe(
      "Rua Patizal, 38 - São Paulo - SP",
    );
    expect(addressLine({ address: null, neighborhood: null, city: "Sorocaba" })).toBe(
      "Sorocaba - SP",
    );
  });
});
