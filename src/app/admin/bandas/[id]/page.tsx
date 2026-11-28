import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { AdminPageHeader, AdminSection, type Status } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminBand({ params }: PageProps<"/admin/bandas/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const { data: b } = await db
    .from("bands")
    .select("*, band_aliases(alias)")
    .eq("id", id)
    .maybeSingle();
  if (!b) notFound();
  return (
    <>
      <AdminPageHeader title={b.name} status={b.status as Status} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AdminSection title="Revisão" id="revisao">
          {b.status === "approved" ? (
            <p className="text-sm text-muted-foreground">Já aprovada e publicada no site.</p>
          ) : (
            <DecisionButtons op="band.review" id={b.id} />
          )}
        </AdminSection>
        <AdminSection title="Editar" id="editar">
          <AdminForm op="band.update" id={b.id}>
            <label>
              Nome <input name="name" defaultValue={b.name} required className="text-input" />
            </label>
            <label>
              Instagram{" "}
              <input
                name="instagram"
                type="url"
                defaultValue={b.instagram ?? ""}
                className="text-input"
              />
            </label>
            <label>
              Link para ouvir{" "}
              <input
                name="listen_url"
                type="url"
                defaultValue={b.listen_url ?? ""}
                className="text-input"
              />
            </label>
            <label>
              Last.fm{" "}
              <input
                name="lastfm_url"
                type="url"
                defaultValue={b.lastfm_url ?? ""}
                placeholder="https://www.last.fm/music/…"
                className="text-input"
              />
            </label>
            <label>
              Outros nomes (um por linha)
              <textarea
                name="aliases"
                rows={3}
                defaultValue={b.band_aliases.map((a) => a.alias).join("\n")}
                className="text-input"
              />
            </label>
            <Button type="submit" className="self-start">
              Salvar alterações
            </Button>
          </AdminForm>
        </AdminSection>
      </div>
    </>
  );
}
