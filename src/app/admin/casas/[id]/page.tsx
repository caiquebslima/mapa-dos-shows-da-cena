import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { PlacementTool } from "@/components/admin/PlacementTool";
import { MapArt } from "@/components/map/MapArt";
import { requireAdmin } from "@/lib/auth/admin";
import { REGION_LIST } from "@/lib/regions";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminVenue({ params }: PageProps<"/admin/casas/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const [{ data: v }, { data: placed }] = await Promise.all([
    db.from("venues").select("*, venue_aliases(alias)").eq("id", id).maybeSingle(),
    db
      .from("venues")
      .select("id, name, map_x, map_y")
      .neq("id", id)
      .not("map_x", "is", null)
      .neq("status", "rejected"),
  ]);
  if (!v) notFound();
  const others = (placed ?? []).map((o) => ({
    name: o.name,
    x: Number(o.map_x),
    y: Number(o.map_y),
  }));

  return (
    <>
      <p>
        <a href="/admin">← Painel</a>
      </p>
      <h1>{v.name}</h1>
      <p className="muted">Status: {v.status}</p>
      {v.status !== "approved" && <DecisionButtons op="venue.review" id={v.id} />}

      <h2>Posição no mapa</h2>
      <PlacementTool
        venueId={v.id}
        initial={v.map_x === null ? null : { name: v.name, x: Number(v.map_x), y: Number(v.map_y) }}
        others={others}
      >
        <MapArt />
      </PlacementTool>

      <h2>Editar</h2>
      <AdminForm op="venue.update" id={v.id}>
        <label>
          Nome <input name="name" defaultValue={v.name} required className="text-input" />
        </label>
        <label>
          Bairro{" "}
          <input name="neighborhood" defaultValue={v.neighborhood ?? ""} className="text-input" />
        </label>
        <label>
          Região
          <select name="region" defaultValue={v.region ?? ""} className="text-input">
            <option value="">—</option>
            {REGION_LIST.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Endereço <input name="address" defaultValue={v.address ?? ""} className="text-input" />
        </label>
        <label>
          Latitude{" "}
          <input name="lat" inputMode="decimal" defaultValue={v.lat ?? ""} className="text-input" />
        </label>
        <label>
          Longitude{" "}
          <input name="lng" inputMode="decimal" defaultValue={v.lng ?? ""} className="text-input" />
        </label>
        <label>
          Instagram{" "}
          <input
            name="instagram"
            type="url"
            defaultValue={v.instagram ?? ""}
            className="text-input"
          />
        </label>
        <label>
          Site{" "}
          <input name="website" type="url" defaultValue={v.website ?? ""} className="text-input" />
        </label>
        <label>
          Outros nomes (um por linha)
          <textarea
            name="aliases"
            rows={3}
            defaultValue={v.venue_aliases.map((a) => a.alias).join("\n")}
            className="text-input"
          />
        </label>
        <button type="submit" className="text-button primary">
          Salvar alterações
        </button>
      </AdminForm>
    </>
  );
}
