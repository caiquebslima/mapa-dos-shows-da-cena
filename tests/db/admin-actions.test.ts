import { beforeEach, describe, expect, it } from "vitest";
import {
  cancelEvent,
  resolveUnmatchedVenue,
  reviewBand,
  reviewEvent,
  reviewSuggestion,
  reviewVenue,
  updateBand,
  updateEvent,
  updateLineup,
  updateVenue,
  deleteVenue,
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

  it("venues need coordinates before approval; they place the dot on the state's map", async () => {
    const venue = await insertVenue({ status: "pending", map_x: null, map_y: null });
    expect(await reviewVenue(admin, venue.id, "approved")).toEqual({
      ok: false,
      error: "Cole as coordenadas da casa antes de aprovar",
    });
    const fields = { name: venue.name, coordinates: "48.85, 2.35" };
    expect(await updateVenue(admin, venue.id, fields)).toEqual({
      ok: false,
      error: "Coordenadas inválidas: cole as do Google Maps (ex.: -23.5580, -46.6868)",
    });
    expect(
      await updateVenue(admin, venue.id, { ...fields, coordinates: "-23.558048, -46.686836" }),
    ).toEqual({ ok: true });
    const { data } = await service()
      .from("venues")
      .select("lat, lng, map_x, map_y")
      .eq("id", venue.id)
      .single();
    expect(data).toMatchObject({ lat: -23.558048, lng: -46.686836 });
    expect(Number(data!.map_x)).toBeGreaterThan(0);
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
        coordinates: "-23.5, -46.6",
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

  it("takes a city from the state's map, spelled as on the map; empty keeps the old one", async () => {
    const venue = await insertVenue({ city: null, state: "SP" });
    const base = { name: venue.name, coordinates: "-22.7253, -47.6492" };
    expect(await updateVenue(admin, venue.id, { ...base, city: "piracicaba" })).toEqual({
      ok: true,
    });
    const read = async () =>
      (await service().from("venues").select("city").eq("id", venue.id).single()).data!.city;
    expect(await read()).toBe("Piracicaba");
    expect(await updateVenue(admin, venue.id, { ...base, city: "Atlântida" })).toEqual({
      ok: false,
      error: "Cidade não encontrada no mapa de São Paulo: confira a grafia",
    });
    expect(await updateVenue(admin, venue.id, { ...base, city: "" })).toEqual({ ok: true });
    expect(await read()).toBe("Piracicaba");
  });

  it("deletes a venue that closed, with its shows and aliases; bands stay", async () => {
    const venue = await insertVenue();
    const band = await insertBand();
    const ev = await insertEvent(venue.id);
    await service().from("event_bands").insert({ event_id: ev.id, band_id: band.id, position: 0 });
    await service().from("venue_aliases").insert({ alias: "Antigo nome", venue_id: venue.id });
    expect(await deleteVenue(admin, venue.id)).toEqual({ ok: true });
    const [v, e, a, b] = await Promise.all([
      service().from("venues").select("id").eq("id", venue.id),
      service().from("events").select("id").eq("id", ev.id),
      service().from("venue_aliases").select("alias").eq("venue_id", venue.id),
      service().from("bands").select("id").eq("id", band.id),
    ]);
    expect([v.data, e.data, a.data]).toEqual([[], [], []]);
    expect(b.data).toHaveLength(1);
    expect(await deleteVenue(admin, venue.id)).toEqual({
      ok: false,
      error: "Não encontrado (ou sem permissão)",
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

  it("replaces a lineup in order, reusing a band by name and creating new ones approved", async () => {
    const venue = await insertVenue();
    const ev = await insertEvent(venue.id);
    const old = await insertBand({ name: "Antiga" });
    const gurgel = await insertBand({ name: "Gürgel" });
    await service().from("event_bands").insert({ event_id: ev.id, band_id: old.id, position: 0 });
    const r = await updateLineup(admin, ev.id, [{ name: "gurgel" }, { name: "Banda Nova" }]);
    expect(r).toEqual({ ok: true });
    const { data } = await service()
      .from("event_bands")
      .select("band_id, position")
      .eq("event_id", ev.id)
      .order("position");
    expect(data!.length).toBe(2);
    expect(data![0].band_id).toBe(gurgel.id);
    const created = await service()
      .from("bands")
      .select("name, status")
      .eq("id", data![1].band_id)
      .single();
    expect(created.data).toEqual({ name: "Banda Nova", status: "approved" });
  });

  it("a non-admin can't change a lineup (RLS)", async () => {
    const other = await signedIn(`not-admin-${Date.now()}@example.com`);
    const venue = await insertVenue();
    const ev = await insertEvent(venue.id);
    const band = await insertBand();
    await service().from("event_bands").insert({ event_id: ev.id, band_id: band.id, position: 0 });
    await updateLineup(other, ev.id, [{ id: band.id }]);
    const { count } = await service()
      .from("event_bands")
      .select("*", { count: "exact", head: true })
      .eq("event_id", ev.id);
    expect(count).toBe(1);
  });

  it("a free-text suggestion is marked done on approval; the admin changes the band by hand", async () => {
    const band = await insertBand({ name: "Gurgel", instagram: null });
    const { data: row } = await service()
      .from("band_suggestions")
      .insert({
        band_id: band.id,
        fields: ["instagram", "other"],
        value: "Insta: https://www.instagram.com/gurgel/",
      })
      .select("id")
      .single();
    expect(await reviewSuggestion(admin, ADMIN, row!.id, "approved")).toEqual({ ok: true });
    const [{ data: s }, { data: b }] = await Promise.all([
      service().from("band_suggestions").select("status").eq("id", row!.id).single(),
      service().from("bands").select("instagram").eq("id", band.id).single(),
    ]);
    expect(s!.status).toBe("approved");
    expect(b!.instagram).toBeNull();
  });

  it("approving a band suggestion applies it; rejecting leaves the band as it was", async () => {
    const band = await insertBand({ name: "Gurgel" });
    const { data: rows } = await service()
      .from("band_suggestions")
      .insert([
        { band_id: band.id, field: "name", value: "Gürgel" },
        { band_id: band.id, field: "spotify", value: "https://open.spotify.com/artist/x" },
      ])
      .select("id, field");
    const byField = Object.fromEntries(rows!.map((r) => [r.field, r.id]));
    expect(await reviewSuggestion(admin, ADMIN, byField.name, "approved")).toEqual({ ok: true });
    expect(await reviewSuggestion(admin, ADMIN, byField.spotify, "rejected")).toEqual({ ok: true });
    const { data } = await service()
      .from("bands")
      .select("name, listen_url")
      .eq("id", band.id)
      .single();
    expect(data).toEqual({ name: "Gürgel", listen_url: null });
    const again = await reviewSuggestion(admin, ADMIN, byField.name, "approved");
    expect(again).toEqual({ ok: false, error: "Essa sugestão já foi revisada" });
  });

  it("a non-admin session changes nothing (RLS)", async () => {
    const other = await signedIn(`not-admin-${Date.now()}@example.com`);
    const venue = await insertVenue({ status: "pending", map_x: 10, map_y: 10 });
    await reviewVenue(other, venue.id, "approved");
    const { data } = await service().from("venues").select("status").eq("id", venue.id).single();
    expect(data!.status).toBe("pending");
  });
});
