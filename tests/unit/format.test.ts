import { describe, expect, it } from "vitest";
import { addressLine, fullAddress } from "@/lib/format";

describe("addressLine", () => {
  it("joins street, neighborhood, city and state with dashes", () => {
    expect(
      addressLine({
        address: "Rua Lopes Chaves, 391",
        neighborhood: "Barra Funda",
        city: "São Paulo",
        state: "SP",
      }),
    ).toBe("Rua Lopes Chaves, 391 - Barra Funda - São Paulo - SP");
  });

  it("skips what's missing; the city defaults to the venue's state capital", () => {
    expect(
      addressLine({ address: "Rua Patizal, 38", neighborhood: null, city: null, state: "SP" }),
    ).toBe("Rua Patizal, 38 - São Paulo - SP");
    expect(addressLine({ address: null, neighborhood: null, city: "Sorocaba", state: "SP" })).toBe(
      "Sorocaba - SP",
    );
    expect(
      addressLine({
        address: "Rua Desembargador Benvindo Valente, 260",
        neighborhood: "São Francisco",
        city: null,
        state: "PR",
      }),
    ).toBe("Rua Desembargador Benvindo Valente, 260 - São Francisco - Curitiba - PR");
  });
});

describe("fullAddress", () => {
  it("uses the venue's state, for the Google Maps search", () => {
    expect(fullAddress({ address: null, name: "Circo Voador", city: null, state: "RJ" })).toBe(
      "Circo Voador, Rio de Janeiro, RJ",
    );
  });
});
