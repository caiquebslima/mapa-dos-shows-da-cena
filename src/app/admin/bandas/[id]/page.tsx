import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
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
      <p>
        <a href="/admin">← Painel</a>
      </p>
      <h1>{b.name}</h1>
      <p className="muted">Status: {b.status}</p>
      {b.status !== "approved" && <DecisionButtons op="band.review" id={b.id} />}
      <h2>Editar</h2>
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
        <button type="submit" className="text-button primary">
          Salvar alterações
        </button>
      </AdminForm>
    </>
  );
}
