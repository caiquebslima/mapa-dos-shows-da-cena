import { describe, expect, it } from "vitest";
import { groupByInitial, initialOf, nextShowByBand } from "@/components/bands/band-index";

const band = (name: string) => ({ slug: name.toLowerCase(), name, aliases: [] });
const show = (id: string, starts_at: string, slugs: string[], canceled = false) => ({
  id,
  venue_id: `v-${id}`,
  starts_at,
  canceled_at: canceled ? starts_at : null,
  bands: slugs.map((slug) => ({ slug, name: slug })),
});

describe("initialOf", () => {
  it("ignores accents, case and leading punctuation; digits go under #", () => {
    expect(initialOf("Águas")).toBe("A");
    expect(initialOf("lumanzin")).toBe("L");
    expect(initialOf("(querida, faça as malas!) e ouriço")).toBe("Q");
    expect(initialOf("3rd vision")).toBe("#");
  });
});

describe("groupByInitial", () => {
  it("groups A–Z in accent-insensitive order, with # last", () => {
    const groups = groupByInitial(["Bala", "3rd vision", "Águas", "Agravo", "ácido"].map(band));
    expect(groups.map((g) => g.letter)).toEqual(["A", "B", "#"]);
    expect(groups[0].bands.map((b) => b.name)).toEqual(["ácido", "Agravo", "Águas"]);
  });
});

describe("nextShowByBand", () => {
  it("keeps each band's first show from today on, skipping canceled ones", () => {
    const next = nextShowByBand(
      [
        show("old", "2026-11-26T21:00:00-03:00", ["a"]),
        show("x", "2026-11-28T21:00:00-03:00", ["a"], true),
        show("1", "2026-11-29T20:00:00-03:00", ["a", "b"]),
        show("2", "2026-12-05T20:00:00-03:00", ["a"]),
      ],
      "2026-11-28",
    );
    expect(next.a?.id).toBe("1");
    expect(next.b?.id).toBe("1");
    expect(next.c).toBeUndefined();
  });
});
