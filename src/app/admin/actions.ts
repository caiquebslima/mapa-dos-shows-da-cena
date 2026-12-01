"use server";

import { redirect } from "next/navigation";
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
  type AdminResult,
} from "@/lib/admin/review";
import { parseLineup } from "@/lib/admin/lineup";
import { requireAdmin } from "@/lib/auth/admin";
import { revalidateAll } from "@/lib/revalidate";
import { trackServer } from "@/lib/analytics-server";
import { createServerClient } from "@/lib/supabase/server";

export async function signOut() {
  const db = await createServerClient();
  await db.auth.signOut();
  redirect("/admin/login");
}

export type AdminActionState = { ok: boolean; message: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(",", ".");
  return v === "" ? null : Number(v);
};
const list = (f: FormData, k: string) =>
  str(f, k)
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

/** One entry point for every admin form; `op` says what to do. Always checks the admin first. */
export async function adminAction(
  _prev: AdminActionState,
  form: FormData,
): Promise<AdminActionState> {
  const { email } = await requireAdmin();
  const db = await createServerClient();
  const id = str(form, "id");
  const decision = str(form, "decision") === "approved" ? "approved" : "rejected";
  let result: AdminResult;
  switch (str(form, "op")) {
    case "event.review":
      result = await reviewEvent(db, email, id, decision);
      break;
    case "event.cancel":
      result = await cancelEvent(db, id, str(form, "canceled") === "true");
      break;
    case "event.update":
      result = await updateEvent(db, id, {
        date: str(form, "date"),
        time: str(form, "time"),
        ticket_url: str(form, "ticket_url"),
        price_min: num(form, "price_min"),
        price_max: num(form, "price_max"),
        is_free: form.get("is_free") === "on",
      });
      break;
    case "event.lineup": {
      const parsed = parseLineup(str(form, "lineup"));
      result = parsed.ok ? await updateLineup(db, id, parsed.lineup) : parsed;
      break;
    }
    case "band.review":
      result = await reviewBand(db, id, decision);
      break;
    case "band.update":
      result = await updateBand(db, id, {
        name: str(form, "name"),
        instagram: str(form, "instagram"),
        listen_url: str(form, "listen_url"),
        lastfm_url: str(form, "lastfm_url"),
        aliases: list(form, "aliases"),
      });
      break;
    case "suggestion.review":
      result = await reviewSuggestion(db, email, id, decision);
      break;
    case "venue.review":
      result = await reviewVenue(db, id, decision);
      break;
    case "venue.update":
      result = await updateVenue(db, id, {
        name: str(form, "name"),
        neighborhood: str(form, "neighborhood"),
        region: str(form, "region") || null,
        city: str(form, "city"),
        address: str(form, "address"),
        coordinates: str(form, "coordinates"),
        instagram: str(form, "instagram"),
        website: str(form, "website"),
        aliases: list(form, "aliases"),
      });
      break;
    case "venue.delete":
      result = await deleteVenue(db, id);
      break;
    case "unmatched.resolve":
      result = await resolveUnmatchedVenue(db, str(form, "name"), str(form, "venue_id"));
      break;
    default:
      result = { ok: false, error: "Ação desconhecida" };
  }
  if (result.ok) revalidateAll();
  // A decision (approve/reject) is done with that item: back to the dashboard, which says what happened.
  const op = str(form, "op");
  // Moderation pace in PostHog: what gets approved or rejected, and how much. The admin is one
  // fixed id, never their e-mail.
  if (result.ok && op.endsWith(".review"))
    trackServer("item_reviewed", { kind: op.split(".")[0], decision }, "admin");
  if (result.ok && op === "venue.delete") trackServer("venue_deleted", {}, "admin");
  if (result.ok && op.endsWith(".review")) redirect(`/admin?feito=${op.split(".")[0]}-${decision}`);
  // A deleted venue has no page left to stay on.
  if (result.ok && op === "venue.delete") redirect("/admin?feito=venue-deleted");
  return result.ok ? { ok: true, message: "Salvo" } : { ok: false, message: result.error };
}
