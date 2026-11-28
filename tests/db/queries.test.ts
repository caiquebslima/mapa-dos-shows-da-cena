import { beforeAll, describe, expect, it } from "vitest";
import {
  getBandIndex,
  getBandPage,
  getHomeData,
  getShowPage,
  getVenuePage,
} from "@/lib/db/queries";
import { insertBand, insertEvent, insertVenue, resetTables, service } from "./helpers";

const now = new Date("2026-11-28T15:00:00-03:00");

describe("public queries", () => {
  let venue: { id: string; slug: string };
  let pendingVenue: { id: string };
  let band: { id: string; slug: string };
  let pendingBand: { id: string; slug: string };
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    await resetTables();
    venue = await insertVenue({ name: "Casa Rockambole", map_x: 40, map_y: 30 });
    pendingVenue = await insertVenue({ status: "pending" });
    band = await insertBand({ name: "Gürgel" });
    pendingBand = await insertBand({ name: "Pendente", status: "pending" });
    await service().from("band_aliases").insert({ alias: "Gurgel Emo", band_id: band.id });

    ids.yesterday = (await insertEvent(venue.id, { starts_at: "2026-11-27T21:00:00-03:00" })).id;
    ids.earlyToday = (await insertEvent(venue.id, { starts_at: "2026-11-28T01:00:00-03:00" })).id;
    ids.canceledFuture = (
      await insertEvent(venue.id, {
        starts_at: "2026-12-05T21:00:00-03:00",
        canceled_at: "2026-11-20T10:00:00-03:00",
      })
    ).id;
    ids.future = (await insertEvent(venue.id, { starts_at: "2026-12-01T21:00:00-03:00" })).id;
    ids.atPendingVenue = (
      await insertEvent(pendingVenue.id, { starts_at: "2026-12-02T21:00:00-03:00" })
    ).id;
    ids.pendingEvent = (
      await insertEvent(venue.id, {
        starts_at: "2026-12-03T21:00:00-03:00",
        review_status: "pending",
      })
    ).id;
    ids.olderPast = (await insertEvent(venue.id, { starts_at: "2026-10-01T21:00:00-03:00" })).id;
    await service()
      .from("event_bands")
      .insert([
        { event_id: ids.future, band_id: band.id, position: 0 },
        { event_id: ids.future, band_id: pendingBand.id, position: 1 },
        { event_id: ids.yesterday, band_id: band.id, position: 0 },
      ]);
  });

  it("home data: shows from the start of today (SP), canceled included, nothing at pending venues", async () => {
    const { venues, shows } = await getHomeData(now);
    const showIds = shows.map((s) => s.id);
    expect(showIds).not.toContain(ids.yesterday);
    expect(showIds).toContain(ids.earlyToday);
    expect(showIds).toContain(ids.canceledFuture);
    expect(showIds).not.toContain(ids.atPendingVenue);
    expect(showIds).not.toContain(ids.pendingEvent);
    expect(venues.map((v) => v.id)).toEqual([venue.id]);
    expect(shows.map((s) => s.starts_at)).toEqual([...shows.map((s) => s.starts_at)].sort());
  });

  it("hides a show while any of its bands is not approved (review focus #4)", async () => {
    const { shows } = await getHomeData(now);
    expect(shows.map((s) => s.id)).not.toContain(ids.future);
    const page = await getBandPage(band.slug, now);
    expect(page!.upcoming.map((s) => s.id)).not.toContain(ids.future);
  });

  it("show page: an approved show with its venue and bands; null unless everything is public", async () => {
    const page = await getShowPage(ids.yesterday, now);
    expect(page!.show.id).toBe(ids.yesterday);
    expect(page!.venue.id).toBe(venue.id);
    expect(page!.bands.map((b) => b.name)).toEqual(["Gürgel"]);
    expect(page!.past).toBe(true);
    expect(await getShowPage(ids.future, now)).toBeNull(); // a pending band in the lineup
    expect(await getShowPage(ids.pendingEvent, now)).toBeNull();
    expect(await getShowPage(ids.atPendingVenue, now)).toBeNull();
    expect(await getShowPage("not-a-uuid", now)).toBeNull();
  });

  it("venue page splits upcoming (oldest first) and past (newest first)", async () => {
    const page = await getVenuePage(venue.slug, now);
    expect(page!.venue.name).toBe("Casa Rockambole");
    expect(page!.upcoming.map((s) => s.id)).toEqual([ids.canceledFuture]);
    expect(page!.past.map((s) => s.id)).toEqual([ids.earlyToday, ids.yesterday, ids.olderPast]);
  });

  it("venue page is null for unknown or pending venues", async () => {
    expect(await getVenuePage("nao-existe", now)).toBeNull();
  });

  it("band page lists shows and venues; null for pending bands", async () => {
    const page = await getBandPage(band.slug, now);
    expect(page!.band.name).toBe("Gürgel");
    expect(page!.upcoming.map((s) => s.id)).toEqual([]);
    expect(page!.past.map((s) => s.id)).toEqual([ids.yesterday]);
    expect(page!.venues.map((v) => v.id)).toEqual([venue.id]);
    expect(await getBandPage(pendingBand.slug, now)).toBeNull();
  });

  it("band index has approved bands with aliases", async () => {
    const index = await getBandIndex();
    expect(index).toContainEqual({ slug: band.slug, name: "Gürgel", aliases: ["Gurgel Emo"] });
    expect(index.map((b) => b.slug)).not.toContain(pendingBand.slug);
  });
});

describe("getBandOptions", () => {
  it("lists approved bands with ids for the submission form", async () => {
    const { getBandOptions } = await import("@/lib/db/queries");
    const opts = await getBandOptions();
    expect(opts.map((o) => o.name)).toContain("Gürgel");
    expect(opts.map((o) => o.name)).not.toContain("Pendente");
    expect(opts[0]).toEqual({ id: expect.any(String), name: expect.any(String) });
  });
});
