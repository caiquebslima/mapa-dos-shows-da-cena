import { beforeEach, describe, expect, it } from "vitest";
import { importEvents } from "@/lib/import/apply";
import { parseEventsCsv } from "@/lib/import/events-csv";
import { insertBand, insertVenue, resetTables, service } from "./helpers";

const header =
  "casa,data,hora,bandas,ingresso_url,preco_min,preco_max,gratis,cancelado,fonte_url,obs";
const file = (...rows: string[]) => parseEventsCsv([header, ...rows].join("\n")).rows;
const count = async (t: "events" | "bands") =>
  (await service().from(t).select("*", { count: "exact", head: true })).count;

describe("importEvents", () => {
  beforeEach(async () => {
    await resetTables();
    const v = await insertVenue({ name: "Casa Rockambole" });
    await service().from("venue_aliases").insert({ alias: "Rockambole", venue_id: v.id });
    await insertBand({ name: "Gürgel" });
  });

  it("dry run reports and writes nothing", async () => {
    const report = await importEvents(
      service(),
      file("Casa Rockambole,2026-12-05,21:00,Gürgel; Banda Nova,,,,nao,nao,,"),
      { apply: false },
    );
    expect(report).toMatchObject({
      created: 1,
      updated: 0,
      newBands: ["Banda Nova"],
      unknownVenues: [],
    });
    expect(await count("events")).toBe(0);
    expect(await count("bands")).toBe(1);
  });

  it("apply publishes; importing the same file again updates instead of duplicating", async () => {
    const rows = file("rockambole,2026-12-05,21:00,gurgel; Banda Nova,,,,nao,nao,,");
    expect(await importEvents(service(), rows, { apply: true })).toMatchObject({
      created: 1,
      updated: 0,
    });
    expect(await importEvents(service(), rows, { apply: true })).toMatchObject({
      created: 0,
      updated: 1,
      newBands: [],
    });
    expect(await count("events")).toBe(1);
    const { data } = await service()
      .from("events")
      .select("review_status, source, event_bands(position, bands(name, status))")
      .single();
    expect(data!.review_status).toBe("approved");
    expect(data!.source).toBe("admin");
    expect(
      [...data!.event_bands].sort((a, b) => a.position - b.position).map((x) => x.bands),
    ).toEqual([
      { name: "Gürgel", status: "approved" },
      { name: "Banda Nova", status: "approved" },
    ]);
  });

  it("a venue written with its alias updates the same show; a rejected show stays rejected", async () => {
    await importEvents(service(), file("Casa Rockambole,2026-12-05,21:00,Gürgel,,,,nao,nao,,"), {
      apply: true,
    });
    await service().from("events").update({ review_status: "rejected" }).not("id", "is", null);
    const report = await importEvents(
      service(),
      file("Rockambole,2026-12-05,21:00,Gürgel,,30,,nao,nao,,"),
      { apply: true },
    );
    expect(report).toMatchObject({ created: 0, updated: 1 });
    expect(await count("events")).toBe(1);
    const { data } = await service().from("events").select("review_status, price_min").single();
    expect(data).toEqual({ review_status: "rejected", price_min: 30 });
  });

  it("lists earlier imported shows that are no longer in the file", async () => {
    await importEvents(service(), file("Casa Rockambole,2026-12-05,21:00,Gürgel,,,,nao,nao,,"), {
      apply: true,
    });
    const report = await importEvents(
      service(),
      file("Casa Rockambole,2026-12-05,22:00,Gürgel,,,,nao,nao,,"),
      { apply: false },
    );
    expect(report.missingFromFile).toEqual([
      { venue: "Casa Rockambole", starts_at: expect.stringMatching(/^2026-12-06T00:00:00/) },
    ]);
  });

  it("new bands get free slugs even when a -2 slug is taken", async () => {
    await insertBand({ name: "Nova", slug: "nova" });
    await insertBand({ name: "Nova Dois", slug: "nova-2" });
    const report = await importEvents(
      service(),
      file("Casa Rockambole,2026-12-05,21:00,NOVA!,,,,nao,nao,,"),
      { apply: true },
    );
    expect(report.applied).toBe(true);
    const { data } = await service().from("bands").select("slug").eq("name", "NOVA!").single();
    expect(data!.slug).toBe("nova-3");
  });

  it("marks canceled shows", async () => {
    await importEvents(service(), file("Casa Rockambole,2026-12-05,21:00,Gürgel,,,,nao,sim,,"), {
      apply: true,
    });
    const { data } = await service().from("events").select("canceled_at").single();
    expect(data!.canceled_at).not.toBeNull();
  });

  it("an unknown venue aborts the whole import with suggestions", async () => {
    const report = await importEvents(
      service(),
      file(
        "Casa Rockambole,2026-12-05,21:00,Gürgel,,,,nao,nao,,",
        "Casa Rokambole,2026-12-06,21:00,Gürgel,,,,nao,nao,,",
      ),
      { apply: true },
    );
    expect(report.unknownVenues).toEqual([
      { line: 3, name: "Casa Rokambole", suggestions: ["Casa Rockambole"] },
    ]);
    expect(report.applied).toBe(false);
    expect(await count("events")).toBe(0);
  });
});
