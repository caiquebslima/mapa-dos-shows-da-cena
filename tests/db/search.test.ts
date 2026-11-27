import { beforeAll, describe, expect, it } from "vitest";
import { anon, insertBand, resetTables, service } from "./helpers";

describe("search_bands", () => {
  beforeAll(async () => {
    await resetTables();
    await insertBand({ name: "Gürgel".normalize("NFC") });
    await insertBand({ name: "Hidden Gürgel", status: "pending" });
    const z = await insertBand({ name: "Zagüaraz Trio" });
    await service().from("band_aliases").insert({ alias: "Zaguaraz", band_id: z.id });
  });

  const names = async (q: string) =>
    ((await anon().rpc("search_bands", { q })).data ?? []).map((b: { name: string }) => b.name);

  it("ignores accents", async () => {
    expect(await names("gurgel")).toEqual(["Gürgel"]);
  });
  it("ignores case", async () => {
    expect(await names("GÜRG")).toEqual(["Gürgel"]);
  });
  it("hides pending bands", async () => {
    expect(await names("hidden")).toEqual([]);
  });
  it("matches aliases", async () => {
    expect(await names("zagua")).toContain("Zagüaraz Trio");
  });
});
