"use client";

import { useEffect, useState } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** "Copiar link": copies the address of a page on this site (`path`, e.g. /shows/<id>), to paste
 * anywhere. Says "Link copiado!" for a few seconds (also to screen readers); if the browser blocks the
 * clipboard, shows the link to copy by hand. `compact`: an icon-only button, for show cards. */
export function CopyLink({
  path,
  compact = false,
  label = "Copiar link",
}: {
  path: string;
  compact?: boolean;
  /** The button's name for screen readers in the compact form ("Copiar link do show: …"). */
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

  const icon = state === "copied" ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />;
  const status = (
    <p role="status" className={compact ? "basis-full text-sm" : "text-sm text-muted-foreground"}>
      {state === "failed" && (
        <>
          Não deu para copiar. O link é: <span className="break-all select-all">{url}</span>
        </>
      )}
      {state === "copied" && <span className="sr-only">Link do show copiado.</span>}
    </p>
  );

  if (compact)
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          className="relative z-10 size-11"
          onClick={copy}
          aria-label={state === "copied" ? "Link copiado" : label}
          title={state === "copied" ? "Link copiado!" : "Copiar link"}
        >
          {icon}
        </Button>
        {status}
      </>
    );
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" onClick={copy}>
        {icon}
        {state === "copied" ? "Link copiado!" : "Copiar link"}
      </Button>
      {status}
    </div>
  );
}
