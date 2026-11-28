"use client";

import { useEffect, useState } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** "Copiar link": copies the show page's address, to paste anywhere. Says "Link copiado!" for a few
 * seconds (also to screen readers); if the browser blocks the clipboard, shows the link to copy by hand. */
export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const t = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" onClick={copy}>
        {state === "copied" ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />}
        {state === "copied" ? "Link copiado!" : "Copiar link"}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {state === "failed" && (
          <>
            Não deu para copiar. O link é: <span className="break-all select-all">{url}</span>
          </>
        )}
        {state === "copied" && <span className="sr-only">Link do show copiado.</span>}
      </p>
    </div>
  );
}
