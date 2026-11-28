"use client";

import Link from "next/link";
import Script from "next/script";
import { useRef, useState } from "react";
import { PencilIcon } from "lucide-react";
import { suggestBandFix } from "@/app/bandas/actions";
import { Req, RequiredNote } from "@/components/forms/required";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  SUGGESTION_FIELDS,
  SUGGESTION_LABEL,
  type SuggestionField,
} from "@/lib/submissions/band-suggestion";

type Band = {
  slug: string;
  name: string;
  instagram: string | null;
  listen_url: string | null;
  founded_year: number | null;
};

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** What the site shows today for each topic, next to its checkbox. */
function currentOf(b: Band): Record<SuggestionField, string | null> {
  return {
    name: b.name,
    instagram: b.instagram,
    spotify: b.listen_url?.includes("spotify") ? b.listen_url : null,
    founded_year: b.founded_year ? String(b.founded_year) : null,
    other: null,
  };
}

/** "Sugerir correção", like a wiki's edit link: one button, then a form where you tick what's wrong
 * (any number of things) and say what's right in your own words. An admin reviews and applies it. */
export function BandSuggest({ band }: { band: Band }) {
  const current = currentOf(band);
  const [isOpen, setIsOpen] = useState(false);
  const [picked, setPicked] = useState<SuggestionField[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const token = useRef("");
  const widgetEl = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | undefined>(undefined);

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
    setPicked([]);
    setErrors({});
    setDone(false);
  }

  const toggle = (f: SuggestionField, on: boolean) =>
    setPicked((p) => (on ? [...p, f] : p.filter((x) => x !== f)));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("value") ?? "");
    setSending(true);
    try {
      const res = await suggestBandFix({
        band: band.slug,
        fields: picked,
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
            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
              <DialogDescription>
                Conte o que está errado ou faltando nesta página. A gente confere antes de mudar.
              </DialogDescription>
              <RequiredNote />
              {errors.form && (
                <p role="alert" className="font-bold text-destructive">
                  {errors.form}
                </p>
              )}
              <fieldset
                className="flex flex-col gap-1"
                aria-describedby={errors.fields ? "sugestao-topicos-erro" : undefined}
              >
                <legend className="mb-1 font-bold">
                  O que está errado ou faltando? <Req />
                </legend>
                {SUGGESTION_FIELDS.map((f) => (
                  <label key={f} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      name="fields"
                      value={f}
                      checked={picked.includes(f)}
                      onChange={(e) => toggle(f, e.target.checked)}
                      className="size-5 shrink-0 accent-current"
                    />
                    <span className="flex min-w-0 flex-col">
                      {SUGGESTION_LABEL[f]}
                      {f !== "other" && (
                        <span className="truncate text-sm text-muted-foreground">
                          {current[f] ? `Hoje: ${current[f]}` : "Ainda não temos"}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
                {errors.fields && (
                  <p
                    id="sugestao-topicos-erro"
                    role="alert"
                    className="text-sm font-bold text-destructive"
                  >
                    {errors.fields}
                  </p>
                )}
              </fieldset>
              <label className="flex flex-col gap-1 font-bold">
                <span>
                  O que está certo? <Req />
                </span>
                <span id="sugestao-dica" className="text-sm font-normal text-muted-foreground">
                  Do seu jeito. Mande links do Instagram e do Spotify, a localização no Google Maps,
                  o nome escrito certo, o ano em que a banda começou…
                </span>
                {/* Free text: the server checks it (parseBandSuggestion) and it's only ever shown
                    as escaped text, links included. */}
                <textarea
                  name="value"
                  rows={5}
                  maxLength={1500}
                  placeholder="Ex.: o Instagram é https://www.instagram.com/… e a banda começou em 2019."
                  aria-invalid={!!errors.value}
                  aria-describedby={errors.value ? "sugestao-dica sugestao-erro" : "sugestao-dica"}
                  autoComplete="off"
                  required
                  className="text-input resize-y font-normal"
                />
              </label>
              {errors.value && (
                <p id="sugestao-erro" role="alert" className="text-sm font-bold text-destructive">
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
        </DialogContent>
      </Dialog>
    </section>
  );
}
