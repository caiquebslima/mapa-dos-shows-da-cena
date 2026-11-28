"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isUf } from "@/components/map/cities";

/** The header's "Enviar show": from a state's map (/rj, /pr) it says which, so the form preselects
 * that state for a new venue. The layout renders it inside Suspense (usePathname), with the plain
 * link as the fallback. */
export function SubmitLink() {
  const first = usePathname().split("/")[1];
  return (
    <SubmitLinkView href={isUf(first) && first !== "sp" ? `/enviar?uf=${first}` : "/enviar"} />
  );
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
