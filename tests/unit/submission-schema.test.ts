import { describe, expect, it } from "vitest";
import { submissionSchema } from "@/lib/submissions/schema";

const valid = {
  venue: { kind: "existing", id: "7b0d3f0e-6a52-4a8a-9d3a-1f1f3c2b1a00" },
  date: "2026-12-05",
  time: "21:00",
  bands: [{ kind: "new", name: "Banda Nova" }],
  turnstileToken: "token",
};
const errorsOf = (input: unknown) => {
  const r = submissionSchema.safeParse(input);
  return r.success
    ? {}
    : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
};

describe("submissionSchema", () => {
  it("accepts a minimal valid submission", () => {
    expect(submissionSchema.safeParse(valid).success).toBe(true);
  });
  it("refuses more than 20 bands", () => {
    const bands = Array.from({ length: 21 }, (_, i) => ({ kind: "new", name: `B${i}` }));
    expect(errorsOf({ ...valid, bands }).bands).toBe("Máximo de 20 bandas por show");
  });
  it("needs at least one band", () => {
    expect(errorsOf({ ...valid, bands: [] }).bands).toBe("Escolha pelo menos uma banda");
  });
  it("refuses min price above max price", () => {
    expect(errorsOf({ ...valid, price_min: 50, price_max: 20 }).price_max).toBe(
      "O preço máximo não pode ser menor que o mínimo",
    );
  });
  it("refuses non-http ticket links", () => {
    expect(errorsOf({ ...valid, ticket_url: "javascript:x" }).ticket_url).toBe("Link inválido");
  });
  it("refuses links longer than 2000 characters", () => {
    const long = `https://example.com/${"a".repeat(2000)}`;
    expect(errorsOf({ ...valid, ticket_url: long }).ticket_url).toBe("Link muito longo");
  });
  it("refuses dates that don't exist", () => {
    expect(errorsOf({ ...valid, date: "2026-02-31" }).date).toBe("Data inválida");
    expect(errorsOf({ ...valid, date: "2026-13-01" }).date).toBe("Data inválida");
  });
  it("validates date and time formats", () => {
    expect(errorsOf({ ...valid, date: "5/12" }).date).toBe("Data inválida");
    expect(errorsOf({ ...valid, time: "25:00" }).time).toBe("Horário inválido");
  });
  it("takes no region for a new venue (admins set it), but refuses an unknown one", () => {
    expect(
      submissionSchema.safeParse({ ...valid, venue: { kind: "new", name: "Casa X" } }).success,
    ).toBe(true);
    expect(
      errorsOf({ ...valid, venue: { kind: "new", name: "Casa X", region: "marte" } }).venue,
    ).toBe("Escolha a região");
  });
  it("takes the state of a new venue (one with a map), São Paulo when not given", () => {
    const venue = { kind: "new", name: "Casa X" };
    const rj = submissionSchema.safeParse({ ...valid, venue: { ...venue, state: "RJ" } });
    expect(rj.success && rj.data.venue).toMatchObject({ state: "RJ" });
    const none = submissionSchema.safeParse({ ...valid, venue });
    expect(none.success && none.data.venue).toMatchObject({ state: "SP" });
    expect(errorsOf({ ...valid, venue: { ...venue, state: "MG" } }).venue).toBe("Escolha o estado");
  });
  it("takes an optional, trimmed city for a new venue", () => {
    const venue = { kind: "new", name: "Casa X" };
    const ok = submissionSchema.safeParse({ ...valid, venue: { ...venue, city: "  Piracicaba " } });
    expect(ok.success && ok.data.venue).toMatchObject({ city: "Piracicaba" });
    expect(errorsOf({ ...valid, venue: { ...venue, city: "x".repeat(81) } }).venue).toBe(
      "Cidade muito longa (máximo 80)",
    );
  });
  it("takes an optional, trimmed address for a new venue", () => {
    const venue = { kind: "new", name: "Casa X", region: "centro" };
    const ok = submissionSchema.safeParse({
      ...valid,
      venue: { ...venue, address: "  Rua Aparecida,  737 " },
    });
    expect(ok.success && ok.data.venue).toMatchObject({ address: "Rua Aparecida, 737" });
    const blank = submissionSchema.safeParse({ ...valid, venue: { ...venue, address: "  " } });
    expect(blank.success && blank.data.venue.kind === "new" && blank.data.venue.address).toBe(
      undefined,
    );
    expect(errorsOf({ ...valid, venue: { ...venue, address: "x".repeat(201) } }).venue).toBe(
      "Endereço muito longo (máximo 200)",
    );
  });
  it("trims and limits names", () => {
    expect(errorsOf({ ...valid, bands: [{ kind: "new", name: "   " }] }).bands).toBe(
      "Nome da banda vazio",
    );
    expect(errorsOf({ ...valid, bands: [{ kind: "new", name: "x".repeat(81) }] }).bands).toBe(
      "Nome muito longo (máximo 80)",
    );
  });
});

describe("submissionSchema messages for an empty form", () => {
  it("asks for the venue", () => {
    const r = submissionSchema.safeParse({ date: "", time: "", bands: [], turnstileToken: "" });
    const venue = r.success
      ? undefined
      : r.error.issues.find((i) => i.path[0] === "venue")?.message;
    expect(venue).toBe("Escolha a casa");
  });
});
