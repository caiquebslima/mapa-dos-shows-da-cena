import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelEvent,
  resolveUnmatchedVenue,
  reviewBand,
  reviewEvent,
  reviewVenue,
  setVenuePosition,
  updateBand,
  updateEvent,
  updateVenue,
} from "@/lib/admin/review";
import { insertBand, insertEvent, insertVenue, resetTables, service, signedIn } from "./helpers";

let admin: Awaited<ReturnType<typeof signedIn>>;
const ADMIN = `review-admin-${Date.now()}@example.com`;

describe("admin review", () => {
  beforeEach(async () => {
    await resetTables();
    admin = await signedIn(ADMIN, true);
  });

  it("refuses to approve a show whose venue is pending", async () => {
    const venue = await insertVenue({ status: "pending" });
    const ev = await insertEvent(venue.id, { review_status: "pending" });
    expect(await reviewEvent(admin, ADMIN, ev.id, "approved")).toEqual({
      ok: false,
      error: "Aprove a casa antes do show",
    });
    const { data } = await service()
      .from("events")
      .select("review_status")
      .eq("id", ev.id)
      .single();
    expect(data!.review_status).toBe("pending");
  });

  it("refuses to approve a show with a pending band", async () => {
    const venue = await insertVenue();
    const band = await insertBand({ status: "pending" });
    const ev = await insertEvent(venue.id, { review_status: "pending" });
    await service().from("event_bands").insert({ event_id: ev.id, band_id: band.id, position: 0 });
    expect(await reviewEvent(admin, ADMIN, ev.id, "approved")).toEqual({
      ok: false,
      error: "Aprove as bandas antes do show",
    });
  });

  it("approving records who and when", async () => {
    const venue = await insertVenue();
    const ev = await insertEvent(venue.id, { review_status: "pending" });
    expect(await reviewEvent(admin, ADMIN, ev.id, "approved")).toEqual({ ok: true });
    const { data } = await service()
      .from("events")
      .select("review_status, reviewed_by, reviewed_at")
      .eq("id", ev.id)
      .single();
    expect(data).toMatchObject({ review_status: "approved", reviewed_by: ADMIN });
    expect(data!.reviewed_at).not.toBeNull();
  });

  it("cancels a show", async () => {
    const venue = await insertVenue();
    const ev = await insertEvent(venue.id);
    await cancelEvent(admin, ev.id, true);
    const { data } = await service().from("events").select("canceled_at").eq("id", ev.id).single();
    expect(data!.canceled_at).not.toBeNull();
    await cancelEvent(admin, ev.id, false);
    const again = await service().from("events").select("canceled_at").eq("id", ev.id).single();
    expect(again.data!.canceled_at).toBeNull();
  });

  it("edits a show's date, time and prices with the São Paulo offset", async () => {
    const venue = await insertVenue();
    const ev = await insertEvent(venue.id);
    expect(
      await updateEvent(admin, ev.id, {
        date: "2026-12-20",
        time: "22:15",
        ticket_url: "",
        price_min: 10,
        price_max: 30,
        is_free: false,
      }),
    ).toEqual({ ok: true });
    const { data } = await service()
      .from("events")
      .select("starts_at, price_min, price_max")
      .eq("id", ev.id)
      .single();
    expect(new Date(data!.starts_at).toISOString()).toBe(
      new Date("2026-12-20T22:15:00-03:00").toISOString(),
    );
    expect(await updateEvent(admin, ev.id, { date: "x", time: "22:15" })).toEqual({
      ok: false,
      error: "Data inválida",
    });
  });

  it("venues need a position before approval; positions are validated and rounded", async () => {
    const venue = await insertVenue({ status: "pending" });
    expect(await reviewVenue(admin, venue.id, "approved")).toEqual({
      ok: false,
      error: "Posicione a casa no mapa antes de aprovar",
    });
    expect(await setVenuePosition(admin, venue.id, 120, 5)).toEqual({
      ok: false,
      error: "Posição fora do mapa",
    });
    expect(await setVenuePosition(admin, venue.id, 25.1234, 50.5678)).toEqual({ ok: true });
    const { data } = await service()
      .from("venues")
      .select("map_x, map_y")
      .eq("id", venue.id)
      .single();
    expect([Number(data!.map_x), Number(data!.map_y)]).toEqual([25.12, 50.57]);
    expect(await reviewVenue(admin, venue.id, "approved")).toEqual({ ok: true });
  });

  it("updates a band, keeping the Last.fm URL unchanged, and replaces aliases", async () => {
    const band = await insertBand({ status: "pending" });
    const lastfm = "https://www.last.fm/music/G%C3%BCrgel";
    expect(
      await updateBand(admin, band.id, {
        name: " Gürgel ",
        instagram: "",
        listen_url: "",
        lastfm_url: lastfm,
        aliases: ["Gurgel Emo", " "],
      }),
    ).toEqual({ ok: true });
    const { data } = await service()
      .from("bands")
      .select("name, lastfm_url, band_aliases(alias)")
      .eq("id", band.id)
      .single();
    expect(data).toMatchObject({
      name: "Gürgel",
      lastfm_url: lastfm,
      band_aliases: [{ alias: "Gurgel Emo" }],
    });
    expect(await reviewBand(admin, band.id, "approved")).toEqual({ ok: true });
  });

  it("a colliding alias changes nothing: old aliases stay", async () => {
    const a = await insertBand({ name: "A" });
    const b = await insertBand({ name: "B" });
    await updateBand(admin, a.id, { name: "A", aliases: ["A Antigo"] });
    await updateBand(admin, b.id, { name: "B", aliases: ["Nome Usado"] });
    const res = await updateBand(admin, a.id, { name: "A", aliases: ["A Antigo", "Nome Usado"] });
    expect(res.ok).toBe(false);
    const { data } = await service().from("band_aliases").select("alias").eq("band_id", a.id);
    expect(data).toEqual([{ alias: "A Antigo" }]);
  });

  it("updates venue details and aliases", async () => {
    const venue = await insertVenue();
    expect(
      await updateVenue(admin, venue.id, {
        name: "Casa Rockambole",
        neighborhood: "Pinheiros",
        region: "zona-oeste",
        address: "Rua X, 1",
        lat: -23.5,
        lng: -46.6,
        instagram: "",
        website: "",
        aliases: ["Rockambole"],
      }),
    ).toEqual({ ok: true });
    const { data } = await service()
      .from("venues")
      .select("name, city, region, lat, venue_aliases(alias)")
      .eq("id", venue.id)
      .single();
    expect(data).toMatchObject({
      name: "Casa Rockambole",
      city: "São Paulo",
      region: "zona-oeste",
      lat: -23.5,
      venue_aliases: [{ alias: "Rockambole" }],
    });
  });

  it("resolving an unmatched name adds an alias and clears the queue", async () => {
    const venue = await insertVenue();
    await service().from("unmatched_venues").insert({ name: "Rockambole Bar" });
    expect(await resolveUnmatchedVenue(admin, "Rockambole Bar", venue.id)).toEqual({ ok: true });
    const q = await service().from("unmatched_venues").select("*");
    expect(q.data).toEqual([]);
    const a = await service().from("venue_aliases").select("alias, venue_id").single();
    expect(a.data).toEqual({ alias: "Rockambole Bar", venue_id: venue.id });
  });

  it("a non-admin session changes nothing (RLS)", async () => {
    const other = await signedIn(`not-admin-${Date.now()}@example.com`);
    const venue = await insertVenue({ status: "pending", map_x: 10, map_y: 10 });
    await reviewVenue(other, venue.id, "approved");
    const { data } = await service().from("venues").select("status").eq("id", venue.id).single();
    expect(data!.status).toBe("pending");
  });
});
