import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { AdminPageHeader, AdminSection, type Status } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlacementTool } from "@/components/admin/PlacementTool";
import { ufOfState } from "@/components/map/cities";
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
      .select("id, name, map_x, map_y, state")
      .neq("id", id)
      .not("map_x", "is", null)
      .neq("status", "rejected"),
  ]);
  if (!v) notFound();
  // Each state has its own map; only that state's venues share this one.
  const uf = ufOfState(v.state);
  const others = (placed ?? [])
    .filter((o) => o.state === v.state)
    .map((o) => ({
      name: o.name,
      x: Number(o.map_x),
      y: Number(o.map_y),
    }));

  return (
    <>
      <AdminPageHeader title={v.name} status={v.status as Status} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AdminSection title="Revisão" id="revisao">
          {v.status === "approved" ? (
            <p className="text-sm text-muted-foreground">Já aprovada e publicada no site.</p>
          ) : (
            <DecisionButtons op="venue.review" id={v.id} />
          )}
        </AdminSection>

        <AdminSection title="Editar" id="editar">
          <AdminForm op="venue.update" id={v.id}>
            <label>
              Nome <input name="name" defaultValue={v.name} required className="text-input" />
            </label>
            <label>
              Bairro{" "}
              <input
                name="neighborhood"
                defaultValue={v.neighborhood ?? ""}
                className="text-input"
              />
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
              Endereço{" "}
              <input name="address" defaultValue={v.address ?? ""} className="text-input" />
            </label>
            <label>
              Latitude{" "}
              <input
                name="lat"
                inputMode="decimal"
                defaultValue={v.lat ?? ""}
                className="text-input"
              />
            </label>
            <label>
              Longitude{" "}
              <input
                name="lng"
                inputMode="decimal"
                defaultValue={v.lng ?? ""}
                className="text-input"
              />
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
              <input
                name="website"
                type="url"
                defaultValue={v.website ?? ""}
                className="text-input"
              />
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
            <Button type="submit" className="self-start">
              Salvar alterações
            </Button>
          </AdminForm>
        </AdminSection>
      </div>
      <AdminSection title="Posição no mapa" id="posicao" className="mt-6">
        <PlacementTool
          uf={uf}
          venueId={v.id}
          initial={
            v.map_x === null ? null : { name: v.name, x: Number(v.map_x), y: Number(v.map_y) }
          }
          others={others}
        >
          <MapArt uf={uf} />
        </PlacementTool>
      </AdminSection>
    </>
  );
}
