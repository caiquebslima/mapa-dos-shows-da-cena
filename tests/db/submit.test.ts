import { beforeEach, describe, expect, it } from "vitest";
import { handleSubmission, type SubmissionContext } from "@/lib/submissions/submit";
import { insertBand, insertVenue, resetTables, service } from "./helpers";

let ipN = 0;
const ctx = (over: Partial<SubmissionContext> = {}): SubmissionContext => ({
  ip: `10.0.0.${++ipN}`,
  isAdmin: false,
  verifyCaptcha: async () => true,
  onPublished: () => {},
  ...over,
});

describe("handleSubmission", () => {
  let venue: { id: string };
  let gurgel: { id: string };

  beforeEach(async () => {
    await resetTables();
    await service().from("submission_log").delete().not("id", "is", null);
    venue = await insertVenue({ name: "Casa Rockambole" });
    gurgel = await insertBand({ name: "Gürgel" });
  });

  const base = () => ({
    venue: { kind: "existing", id: venue.id },
    date: "2026-12-05",
    time: "21:00",
    bands: [{ kind: "existing", id: gurgel.id }],
    turnstileToken: "ok",
  });

  it("creates a pending event at the São Paulo time with the lineup in order", async () => {
    const res = await handleSubmission(
      {
        ...base(),
        bands: [
          { kind: "existing", id: gurgel.id },
          { kind: "new", name: "Banda Nova" },
        ],
      },
      ctx(),
    );
    expect(res).toEqual({ ok: true, status: "pending" });
    const { data: ev } = await service()
      .from("events")
      .select("*, event_bands(position, bands(name, slug, status))")
      .single();
    expect(new Date(ev!.starts_at).toISOString()).toBe(
      new Date("2026-12-05T21:00:00-03:00").toISOString(),
    );
    expect(ev!.review_status).toBe("pending");
    expect(ev!.source).toBe("submission");
    const lineup = [...ev!.event_bands].sort((a, b) => a.position - b.position).map((x) => x.bands);
    expect(lineup).toEqual([
      { name: "Gürgel", slug: expect.any(String), status: "approved" },
      { name: "Banda Nova", slug: "banda-nova", status: "pending" },
    ]);
  });

  it("reuses an existing band typed with different accents or case", async () => {
    await handleSubmission({ ...base(), bands: [{ kind: "new", name: "  gurgel " }] }, ctx());
    const { count } = await service().from("bands").select("*", { count: "exact", head: true });
    expect(count).toBe(1);
    const { data } = await service().from("event_bands").select("band_id").single();
    expect(data!.band_id).toBe(gurgel.id);
  });

  it("creates a suggested venue as pending; slugs never collide", async () => {
    await insertVenue({ name: "Casa Nova", slug: "casa-nova" });
    const res = await handleSubmission(
      {
        ...base(),
        venue: {
          kind: "new",
          name: "Casa  Nova!",
          region: "centro",
          instagram: "https://instagram.com/casanova?igshid=1",
          address: "Rua Aparecida, 737",
          state: "SP",
        },
      },
      ctx(),
    );
    expect(res.ok).toBe(true);
    const { data } = await service().from("venues").select("*").eq("status", "pending").single();
    expect(data).toMatchObject({
      name: "Casa Nova!",
      slug: "casa-nova-2",
      city: "São Paulo",
      region: "centro",
      instagram: "https://instagram.com/casanova",
      address: "Rua Aparecida, 737",
      state: "SP",
    });
  });

  it("puts a new venue on the state the submitter chose", async () => {
    const res = await handleSubmission(
      { ...base(), venue: { kind: "new", name: "Circo Novo", state: "RJ", city: "Niterói" } },
      ctx(),
    );
    expect(res.ok).toBe(true);
    const { data } = await service()
      .from("venues")
      .select("state")
      .eq("name", "Circo Novo")
      .single();
    expect(data?.state).toBe("RJ");
  });

  it("refuses an unknown or unapproved existing venue", async () => {
    const pending = await insertVenue({ status: "pending" });
    const res = await handleSubmission(
      { ...base(), venue: { kind: "existing", id: pending.id } },
      ctx(),
    );
    expect(res).toEqual({ ok: false, errors: { venue: "Casa não encontrada" } });
  });

  it("a failed captcha writes nothing", async () => {
    const res = await handleSubmission(
      { ...base(), bands: [{ kind: "new", name: "Spam" }] },
      ctx({ verifyCaptcha: async () => false }),
    );
    expect(res).toEqual({
      ok: false,
      errors: { form: "Não deu para confirmar que você não é um robô. Tente de novo." },
    });
    const { count } = await service().from("events").select("*", { count: "exact", head: true });
    expect(count).toBe(0);
    const bands = await service().from("bands").select("name");
    expect(bands.data!.map((b) => b.name)).toEqual(["Gürgel"]);
  });

  it("allows 5 submissions per hour from the same IP, refuses the 6th", async () => {
    const same = ctx({ ip: "192.168.1.9" });
    for (let i = 0; i < 5; i++) expect((await handleSubmission(base(), same)).ok).toBe(true);
    expect(await handleSubmission(base(), same)).toEqual({
      ok: false,
      errors: { form: "Muitos envios seguidos. Espere um pouco e tente de novo." },
    });
  });

  it("deletes rate-limit entries older than 24 hours when a new submission comes in", async () => {
    const old = new Date(Date.now() - 25 * 3600_000).toISOString();
    const recent = new Date(Date.now() - 2 * 3600_000).toISOString();
    await service()
      .from("submission_log")
      .insert([
        { ip_hash: "old", created_at: old },
        { ip_hash: "recent", created_at: recent },
      ]);
    expect((await handleSubmission(base(), ctx({ ip: "10.0.0.1" }))).ok).toBe(true);
    const { data } = await service().from("submission_log").select("ip_hash");
    const hashes = data!.map((r) => r.ip_hash);
    expect(hashes).not.toContain("old");
    expect(hashes).toContain("recent");
  });

  it("admin submissions are published right away, skip captcha, and trigger revalidation", async () => {
    let published = 0;
    const res = await handleSubmission(
      base(),
      ctx({ isAdmin: true, verifyCaptcha: async () => false, onPublished: () => void published++ }),
    );
    expect(res).toEqual({ ok: true, status: "approved" });
    const { data } = await service().from("events").select("review_status, source").single();
    expect(data).toEqual({ review_status: "approved", source: "admin" });
    expect(published).toBe(1);
  });

  it("bands an admin types in are created approved, so the published show is visible", async () => {
    await handleSubmission(
      { ...base(), bands: [{ kind: "new", name: "Banda do Admin" }] },
      ctx({ isAdmin: true }),
    );
    const { data } = await service()
      .from("bands")
      .select("status")
      .eq("name", "Banda do Admin")
      .single();
    expect(data!.status).toBe("approved");
  });
});
