import { beforeAll, describe, expect, it } from "vitest";
import { anon, insertEvent, insertVenue, resetTables, service, signedIn } from "./helpers";

describe("RLS", () => {
  let approvedVenue: { id: string };
  let pendingVenue: { id: string };
  let pendingEvent: { id: string };

  beforeAll(async () => {
    await resetTables();
    approvedVenue = await insertVenue({ status: "approved" });
    pendingVenue = await insertVenue({ status: "pending" });
    pendingEvent = await insertEvent(approvedVenue.id, { review_status: "pending" });
    await service().from("admins").insert({ email: "someone@example.com" });
  });

  it("anon sees approved venues but not pending ones", async () => {
    const { data } = await anon().from("venues").select("id");
    const ids = (data ?? []).map((v) => v.id);
    expect(ids).toContain(approvedVenue.id);
    expect(ids).not.toContain(pendingVenue.id);
  });

  it("anon does not see pending events", async () => {
    const { data } = await anon().from("events").select("id").eq("id", pendingEvent.id);
    expect(data).toEqual([]);
  });

  it("anon cannot insert events", async () => {
    const { error } = await anon().from("events").insert({
      venue_id: approvedVenue.id,
      starts_at: "2030-01-01T21:00:00Z",
      source: "submission",
    });
    expect(error).not.toBeNull();
  });

  it("anon cannot read the admins list", async () => {
    const { data } = await anon().from("admins").select("*");
    expect(data ?? []).toEqual([]);
  });

  it("a signed-in non-admin cannot update venues", async () => {
    const client = await signedIn(`user-${Date.now()}@example.com`);
    await client.from("venues").update({ name: "hacked" }).eq("id", approvedVenue.id);
    const { data } = await service()
      .from("venues")
      .select("name")
      .eq("id", approvedVenue.id)
      .single();
    expect(data?.name).not.toBe("hacked");
  });

  it("is_admin() is true only for allowlisted emails", async () => {
    const admin = await signedIn(`admin-${Date.now()}@example.com`, true);
    const other = await signedIn(`other-${Date.now()}@example.com`);
    expect((await admin.rpc("is_admin")).data).toBe(true);
    expect((await other.rpc("is_admin")).data).toBe(false);
  });

  it("password sign-ins are never admin unless the local-only dev flag is on", async () => {
    const admin = await signedIn(`pw-admin-${Date.now()}@example.com`, true);
    await service().from("dev_settings").delete().eq("key", "allow_password_admins");
    expect((await admin.rpc("is_admin")).data).toBe(false);
    await service().from("dev_settings").upsert({ key: "allow_password_admins", value: "true" });
    expect((await admin.rpc("is_admin")).data).toBe(true);
  });

  it("an admin can read pending rows and update venues", async () => {
    const admin = await signedIn(`admin2-${Date.now()}@example.com`, true);
    const { data } = await admin.from("venues").select("id").eq("id", pendingVenue.id);
    expect(data).toHaveLength(1);
    const { error } = await admin
      .from("venues")
      .update({ name: "Renamed" })
      .eq("id", pendingVenue.id);
    expect(error).toBeNull();
  });

  it("refuses a 21st band on an event", async () => {
    const db = service();
    const ev = await insertEvent(approvedVenue.id);
    const bands = await Promise.all(
      Array.from({ length: 21 }, (_, i) =>
        db
          .from("bands")
          .insert({ slug: `lim-${i}-${Date.now()}`, name: `Lim ${i}`, status: "approved" })
          .select()
          .single(),
      ),
    );
    const rows = bands.map((b, i) => ({ event_id: ev.id, band_id: b.data!.id, position: i }));
    for (const r of rows.slice(0, 20))
      expect((await db.from("event_bands").insert(r)).error).toBeNull();
    const { error } = await db.from("event_bands").insert(rows[20]);
    expect(error?.message).toContain("Máximo de 20 bandas por show");
  });
});
