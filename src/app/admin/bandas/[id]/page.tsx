import { notFound } from "next/navigation";
import { Fragment } from "react";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { AdminPageHeader, AdminSection, type Status } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Req, RequiredNote } from "@/components/forms/required";
import { requireAdmin } from "@/lib/auth/admin";
import { SUGGESTION_LABEL, type SuggestionField } from "@/lib/submissions/band-suggestion";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminBand({ params }: PageProps<"/admin/bandas/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const [{ data: b }, { data: suggestions }] = await Promise.all([
    db.from("bands").select("*, band_aliases(alias)").eq("id", id).maybeSingle(),
    db
      .from("band_suggestions")
      .select("id, field, fields, value, created_at")
      .eq("band_id", id)
      .eq("status", "pending")
      .order("created_at"),
  ]);
  if (!b) notFound();
  // What each topic is today (Spotify is the "Ouvir" link), shown next to the suggestion.
  const currentOf: Record<SuggestionField, string | null> = {
    name: b.name,
    instagram: b.instagram,
    spotify: b.listen_url,
    founded_year: b.founded_year ? String(b.founded_year) : null,
    other: null,
  };
  return (
    <>
      <AdminPageHeader title={b.name} status={b.status as Status} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <AdminSection title="Revisão" id="revisao">
            {b.status === "approved" ? (
              <p className="text-sm text-muted-foreground">Já aprovada e publicada no site.</p>
            ) : (
              <DecisionButtons op="band.review" id={b.id} />
            )}
          </AdminSection>
          {!!suggestions?.length && (
            <AdminSection title="Sugestões" id="sugestoes">
              <ul className="flex flex-col gap-5">
                {suggestions.map((sg) => {
                  // Older suggestions have one `field`; newer ones list topics in `fields`.
                  const topics = (sg.field ? [sg.field] : sg.fields) as SuggestionField[];
                  return (
                    <li key={sg.id} className="flex flex-col gap-2">
                      <p className="font-bold">
                        {topics.map((t) => SUGGESTION_LABEL[t] ?? t).join(", ")}
                      </p>
                      <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                        {topics
                          .filter((t) => t !== "other")
                          .map((t) => (
                            <Fragment key={t}>
                              <dt className="text-muted-foreground">{SUGGESTION_LABEL[t]} hoje</dt>
                              <dd className="break-all">{currentOf[t] ?? "—"}</dd>
                            </Fragment>
                          ))}
                        <dt className="text-muted-foreground">Sugerido</dt>
                        {/* Plain text: React escapes it, and links stay unclickable on purpose. */}
                        <dd className="font-bold break-words whitespace-pre-wrap">{sg.value}</dd>
                      </dl>
                      {!sg.field && (
                        <p className="text-sm text-muted-foreground">
                          Aplique a correção no formulário “Editar” e aprove para marcar como feita.
                        </p>
                      )}
                      <DecisionButtons op="suggestion.review" id={sg.id} />
                    </li>
                  );
                })}
              </ul>
            </AdminSection>
          )}
        </div>
        <AdminSection title="Editar" id="editar">
          <AdminForm op="band.update" id={b.id}>
            <RequiredNote />
            <label>
              <span>
                Nome <Req />
              </span>
              <input name="name" defaultValue={b.name} required className="text-input" />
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
