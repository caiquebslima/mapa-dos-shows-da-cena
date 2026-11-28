import type { Metadata } from "next";
import { DEFAULT_UF } from "@/components/map/cities";
import { StateVenues } from "@/components/venue/StateVenues";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Casas · São Paulo | ${SITE_NAME}`,
  description:
    "As casas independentes de São Paulo no mapa, com o bairro, a cidade e o próximo show.",
};

/** São Paulo's venues, as "/" is São Paulo's map; /rj/casas and /pr/casas are the others. */
export default function VenuesPage() {
  return <StateVenues uf={DEFAULT_UF} />;
}
