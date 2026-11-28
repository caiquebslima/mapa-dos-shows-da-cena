"use client";

import Link from "next/link";
import Script from "next/script";
import { useRef, useState } from "react";
import { PencilIcon } from "lucide-react";
import { suggestBandFix } from "@/app/bandas/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { SuggestionField } from "@/lib/submissions/band-suggestion";

type Band = {
  slug: string;
  name: string;
  instagram: string | null;
  listen_url: string | null;
  founded_year: number | null;
};

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** What each button asks for. `current` is shown so people see what they're correcting. */
function fieldsOf(b: Band) {
  const spotify = b.listen_url?.includes("spotify") ? b.listen_url : null;
  return [
    { field: "name", button: "Corrigir nome", label: "Nome certo da banda", current: b.name },
    {
      field: "instagram",
      button: b.instagram ? "Corrigir Instagram" : "Adicionar Instagram",
      label: "Link do Instagram",
      current: b.instagram,
      placeholder: "https://www.instagram.com/…",
    },
    {
      field: "spotify",
      button: spotify ? "Corrigir Spotify" : "Adicionar Spotify",
      label: "Link do Spotify",
      current: spotify,
      placeholder: "https://open.spotify.com/artist/…",
    },
    {
      field: "founded_year",
      button: b.founded_year ? "Corrigir ano de início" : "Informar ano de início",
      label: "Ano em que a banda começou",
      current: b.founded_year ? String(b.founded_year) : null,
      placeholder: "2019",
    },
  ] as const satisfies {
    field: SuggestionField;
    button: string;
    label: string;
    current: string | null;
    placeholder?: string;
  }[];
}

/** "Viu algo errado?": buttons that open a one-field form. Suggestions go to the admin for review. */
export function BandSuggest({ band }: { band: Band }) {
  const fields = fieldsOf(band);
  const [open, setOpen] = useState<SuggestionField | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const token = useRef("");
  const widgetEl = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const current = fields.find((f) => f.field === open);

  function renderCaptcha() {
    if (widgetEl.current && window.turnstile && !widgetId.current)
      widgetId.current = window.turnstile.render(widgetEl.current, {
        sitekey: SITE_KEY,
        callback: (t) => (token.current = t),
      });
  }

  function close() {
    const t = window.turnstile as { remove?: (id: string) => void } | undefined;
    if (widgetId.current) t?.remove?.(widgetId.current);
    widgetId.current = undefined;
    widgetEl.current = null;
    token.current = "";
    setOpen(null);
    setErrors({});
    setDone(false);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!open) return;
    const value = String(new FormData(e.currentTarget).get("value") ?? "");
    setSending(true);
    try {
      const res = await suggestBandFix({
        band: band.slug,
        field: open,
        value,
        turnstileToken: token.current,
      });
      if (res.ok) setDone(true);
      else setErrors(res.errors);
    } catch {
      setErrors({ form: "Não deu para enviar agora. Tente de novo em instantes." });
    } finally {
      setSending(false);
    }
    window.turnstile?.reset(widgetId.current);
    token.current = "";
  }

  return (
    <section aria-labelledby="sugerir" className="mt-8 flex flex-col gap-3">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={renderCaptcha}
      />
      <h2 id="sugerir" className="text-lg font-bold">
        Viu algo errado?
      </h2>
      <p className="text-sm text-muted-foreground">
        Sugira uma correção. Ela passa por revisão antes de aparecer no site.
      </p>
      <div className="flex flex-wrap gap-2">
        {fields.map((f) => (
          <Button key={f.field} variant="outline" onClick={() => setOpen(f.field)}>
            <PencilIcon aria-hidden /> {f.button}
          </Button>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent showCloseButton={false} className="doodle gap-4 bg-background">
          {current && (
            <>
              <DialogTitle className="text-lg font-bold">
                {current.button}: {band.name}
              </DialogTitle>
              {done ? (
                <>
                  <p role="status" className="font-bold">
                    Recebido! Vamos revisar antes de publicar. Obrigado.
                  </p>
                  <Button className="justify-self-start" onClick={close}>
                    Fechar
                  </Button>
                </>
              ) : (
                <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
                  <DialogDescription>
                    {current.current
                      ? `Hoje está: ${current.current}`
                      : "Ainda não temos essa informação."}
                  </DialogDescription>
                  {errors.form && (
                    <p role="alert" className="font-bold text-destructive">
                      {errors.form}
                    </p>
                  )}
                  <label className="flex flex-col gap-1 font-bold">
                    {current.label}
                    <input
                      name="value"
                      type={
                        current.field === "name"
                          ? "text"
                          : current.field === "founded_year"
                            ? "text"
                            : "url"
                      }
                      inputMode={current.field === "founded_year" ? "numeric" : undefined}
                      maxLength={current.field === "founded_year" ? 4 : 500}
                      defaultValue={current.field === "name" ? band.name : ""}
                      placeholder={"placeholder" in current ? current.placeholder : undefined}
                      aria-invalid={!!errors.value}
                      aria-describedby={errors.value ? "sugestao-erro" : undefined}
                      autoComplete="off"
                      required
                      className="text-input font-normal"
                    />
                  </label>
                  {errors.value && (
                    <p
                      id="sugestao-erro"
                      role="alert"
                      className="text-sm font-bold text-destructive"
                    >
                      {errors.value}
                    </p>
                  )}
                  <div
                    ref={(el) => {
                      widgetEl.current = el;
                      renderCaptcha();
                    }}
                    className="min-h-16"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={sending}>
                      {sending ? "Enviando…" : "Enviar sugestão"}
                    </Button>
                    <Button type="button" variant="outline" onClick={close}>
                      Cancelar
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Não pedimos nome nem e-mail.{" "}
                    <Link href="/sobre#privacidade" className="underline underline-offset-4">
                      O que guardamos
                    </Link>
                  </p>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
