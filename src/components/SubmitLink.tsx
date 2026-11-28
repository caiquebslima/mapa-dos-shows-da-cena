"use client";

import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentUf } from "@/lib/hooks/useCurrentUf";
import { submitPath } from "@/lib/states";

/** The header's "Enviar show": from a state's map (/rj, /pr) it says which, so the form preselects
 * that state for a new venue. The layout renders it inside Suspense (usePathname), with the plain
 * link as the fallback. */
export function SubmitLink() {
  return <SubmitLinkView href={submitPath(useCurrentUf().uf)} />;
}

export function SubmitLinkView({ href = "/enviar" }: { href?: string }) {
  return (
    <Button asChild size="sm" className="doodle-alt size-11 px-0 sm:w-auto sm:px-3">
      <Link href={href} aria-label="Enviar show">
        <PlusIcon aria-hidden />
        <span className="sr-only sm:not-sr-only">Enviar show</span>
      </Link>
    </Button>
  );
}
