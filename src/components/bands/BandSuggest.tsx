"use client";

import Link from "next/link";
import { Req } from "@/components/forms/required";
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

/** What can be corrected. `current` is shown so people see what they're correcting. */
function fieldsOf(b: Band) {
  const spotify = b.listen_url?.includes("spotify") ? b.listen_url : null;
  return [
    { field: "name", button: "Nome", label: "Nome certo da banda", current: b.name },
    {
      field: "instagram",
      button: "Instagram",
      label: "Link do Instagram",
      current: b.instagram,
      placeholder: "https://www.instagram.com/…",
    },
    {
      field: "spotify",
      button: "Spotify",
      label: "Link do Spotify",
      current: spotify,
      placeholder: "https://open.spotify.com/artist/…",
    },
    {
      field: "founded_year",
      button: "Ano de início",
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

/** "Sugerir correção", like a wiki's edit link: one button, then a form where you pick what's wrong
 * and write the right value in one text area. Suggestions go to the admin for review. */
export function BandSuggest({ band }: { band: Band }) {
  const fields = fieldsOf(band);
  const [isOpen, setIsOpen] = useState(false);
  const [open, setOpen] = useState<SuggestionField>("name");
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
    setIsOpen(false);
    setOpen("name");
    setErrors({});
    setDone(false);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
      <h2 id="sugerir" className="sr-only">
        Sugerir correção
      </h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button variant="outline" onClick={() => setIsOpen(true)}>
          <PencilIcon aria-hidden /> Sugerir correção
        </Button>
        <span className="text-sm text-muted-foreground">
          Passa por revisão antes de aparecer no site.
        </span>
      </div>

      <Dialog open={isOpen} onOpenChange={(o) => !o && close()}>
        <DialogContent showCloseButton={false} className="doodle gap-4 bg-background">
          {current && (
            <>
              <DialogTitle className="text-lg font-bold">Sugerir correção: {band.name}</DialogTitle>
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
                  <fieldset className="flex flex-col gap-1">
                    <legend className="mb-1 font-bold">
                      O que está errado ou faltando? <Req />
                    </legend>
                    <div className="flex flex-wrap gap-x-4">
                      {fields.map((f) => (
                        <label key={f.field} className="inline-flex min-h-11 items-center gap-2">
                          <input
                            type="radio"
                            name="field"
                            value={f.field}
                            checked={open === f.field}
                            onChange={() => {
                              setOpen(f.field);
                              setErrors({});
                            }}
                            className="size-4 accent-current"
                          />
                          {f.button}
                        </label>
                      ))}
                    </div>
                  </fieldset>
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
                    <span>
                      {current.label} <Req />
                    </span>
                    {/* One text area for every field; the server checks it per field
                        (parseBandSuggestion) and it's only ever shown as escaped text. */}
                    <textarea
                      key={current.field}
                      name="value"
                      rows={current.field === "name" ? 2 : 3}
                      maxLength={current.field === "founded_year" ? 4 : 500}
                      defaultValue={current.field === "name" ? band.name : ""}
                      placeholder={"placeholder" in current ? current.placeholder : undefined}
                      inputMode={current.field === "founded_year" ? "numeric" : undefined}
                      aria-invalid={!!errors.value}
                      aria-describedby={errors.value ? "sugestao-erro" : undefined}
                      autoComplete="off"
                      spellCheck={current.field === "name"}
                      required
                      className="text-input resize-y font-normal"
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
