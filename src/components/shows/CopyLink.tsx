"use client";

import { useEffect, useState } from "react";
import { CheckIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";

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
  // Counts copies, so a tap while "copied" still shows restarts the timer and is announced again.
  const [taps, setTaps] = useState(0);

  useEffect(() => {
    if (state !== "copied") return;
    const t = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(t);
  }, [state, taps]);

  async function copy() {
    const full = new URL(path, location.origin).toString();
    setUrl(full);
    try {
      await navigator.clipboard.writeText(full);
      setState("copied");
      track("link_copied", { path });
      setTaps((n) => n + 1);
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
        {/* Every other copy ends in a no-break space: VoiceOver skips a message identical to the
            last one, so a second copy would go unannounced. It isn't read aloud. */}
        {state === "copied" && (
          <span className="sr-only">Link do show copiado.{taps % 2 ? "\u00A0" : ""}</span>
        )}
      </p>
    </>
  );
}
