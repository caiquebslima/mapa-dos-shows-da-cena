"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SpeakerIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_UF, isUf } from "@/components/map/cities";

/** The header's "Casas": the venue list of the state you're on (/rj/… -> /rj/casas); São Paulo's is
 * /casas. Rendered inside Suspense by the layout (usePathname), with the /casas link as fallback. */
export function VenuesLink() {
  const first = usePathname().split("/")[1];
  return (
    <VenuesLinkView href={isUf(first) && first !== DEFAULT_UF ? `/${first}/casas` : "/casas"} />
  );
}

export function VenuesLinkView({ href = "/casas" }: { href?: string }) {
  return (
    <Button asChild variant="outline" size="sm" className="size-11 px-0 sm:w-auto sm:px-3">
      <Link href={href} aria-label="Casas">
        <SpeakerIcon aria-hidden />
        <span className="sr-only sm:not-sr-only">Casas</span>
      </Link>
    </Button>
  );
}
