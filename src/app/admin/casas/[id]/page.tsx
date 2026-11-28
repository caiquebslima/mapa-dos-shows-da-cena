import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { DeleteVenue } from "@/components/admin/DeleteVenue";
import { AdminPageHeader, AdminSection, type Status } from "@/components/admin/ui";
import { Req, RequiredNote } from "@/components/forms/required";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/admin";
import { REGION_LIST } from "@/lib/regions";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminVenue({ params }: PageProps<"/admin/casas/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const [{ data: v }, { count: shows }] = await Promise.all([
    db.from("venues").select("*, venue_aliases(alias)").eq("id", id).maybeSingle(),
    db.from("events").select("id", { count: "exact", head: true }).eq("venue_id", id),
  ]);
  if (!v) notFound();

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
            <RequiredNote />
            <label>
              <span>
                Nome <Req />
              </span>
              <input name="name" defaultValue={v.name} required className="text-input" />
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
              Cidade
              <input name="city" defaultValue={v.city ?? ""} className="text-input" />
              <span className="text-xs text-muted-foreground">
                Como no mapa do estado (ex.: Piracicaba). A Região, se escolhida, define a cidade.
              </span>
            </label>
            <label>
              Endereço{" "}
              <input name="address" defaultValue={v.address ?? ""} className="text-input" />
            </label>
            <label>
              <span>
                Coordenadas <Req />
              </span>
              <input
                name="coordinates"
                required
                inputMode="decimal"
                placeholder="-23.5580, -46.6868"
                defaultValue={v.lat !== null && v.lng !== null ? `${v.lat}, ${v.lng}` : ""}
                className="text-input"
              />
              <span className="text-xs text-muted-foreground">
                No Google Maps, clique com o botão direito no local e clique nos números para
                copiá-los. Eles colocam a casa no mapa.
              </span>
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
          {/* Its own form (forms can't nest), at the end of the edit section. */}
          <div className="mt-6 border-t border-dashed border-muted-foreground/40 pt-4">
            <DeleteVenue id={v.id} name={v.name} shows={shows ?? 0} />
          </div>
        </AdminSection>
      </div>
    </>
  );
}
