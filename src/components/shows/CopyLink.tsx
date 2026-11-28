"use client";

import { useEffect, useState } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Icon-only "copiar link": copies the address of a page on this site (`path`, e.g. /shows/<id>), to
 * paste anywhere. The icon turns into a check for a few seconds (screen readers hear "Link do show
 * copiado"); if the browser blocks the clipboard, the link shows below to copy by hand. */
export function CopyLink({
  path,
  label = "Copiar link do show",
}: {
  path: string;
  /** The button's name for screen readers ("Copiar link do show: …"). */
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (state !== "copied") return;
    const t = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    const full = new URL(path, location.origin).toString();
    setUrl(full);
    try {
      await navigator.clipboard.writeText(full);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className="relative z-10 size-11"
        onClick={copy}
        aria-label={state === "copied" ? "Link copiado" : label}
        title={state === "copied" ? "Link copiado!" : "Copiar link"}
      >
        {state === "copied" ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />}
      </Button>
      <p role="status" className="basis-full text-sm">
        {state === "failed" && (
          <>
            Não deu para copiar. O link é: <span className="break-all select-all">{url}</span>
          </>
        )}
        {state === "copied" && <span className="sr-only">Link do show copiado.</span>}
      </p>
    </>
  );
}
