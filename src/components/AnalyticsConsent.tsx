"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PostHog } from "posthog-js";
import { Button } from "@/components/ui/button";
import { applyExperiments, loadPostHog } from "@/lib/analytics";

type Status = "granted" | "denied" | "pending";

/** The PostHog instance and the visitor's choice, once PostHog has loaded (null while loading or
 * when analytics is off). */
function useConsent() {
  const [ph, setPh] = useState<PostHog | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let alive = true;
    loadPostHog().then((p) => {
      if (!alive || !p) return;
      setPh(p);
      setStatus(p.get_explicit_consent_status());
    });
    return () => {
      alive = false;
    };
  }, []);
  function choose(accept: boolean) {
    if (!ph) return;
    if (accept) ph.opt_in_capturing();
    else ph.opt_out_capturing();
    // Leaving takes the visitor out of experiments now; joining waits for their own flags.
    applyExperiments(ph);
    if (accept) ph.reloadFeatureFlags();
    setStatus(accept ? "granted" : "denied");
  }
  return { status, choose };
}

/** A small note at the bottom, until the visitor chooses. It doesn't block the page or take focus:
 * without an answer, visits are counted cookieless. */
export function AnalyticsConsent() {
  const { status, choose } = useConsent();
  if (status !== "pending") return null;
  return (
    <section
      aria-label="Privacidade"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md flex-col gap-3 doodle pencil-shadow bg-background p-4 text-sm"
    >
      <p>
        Podemos guardar um cookie para entender como o site é usado e rever sessões, sem o que você
        digita? Sem ele, só contamos visitas anônimas.{" "}
        <Link href="/sobre#privacidade" className="underline underline-offset-4">
          Saiba mais
        </Link>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => choose(true)}>
          Aceitar
        </Button>
        <Button size="sm" variant="outline" onClick={() => choose(false)}>
          Agora não
        </Button>
      </div>
    </section>
  );
}

/** On /sobre: the current choice and a button to change it. */
export function ConsentChoice() {
  const { status, choose } = useConsent();
  if (status === null) return null;
  const granted = status === "granted";
  return (
    <p className="flex flex-wrap items-center gap-2">
      <span role="status">
        {granted ? "Você aceitou o cookie de análise." : "Você não aceitou o cookie de análise."}
      </span>
      <Button size="sm" variant="outline" onClick={() => choose(!granted)}>
        {granted ? "Recusar" : "Aceitar"}
      </Button>
    </p>
  );
}
