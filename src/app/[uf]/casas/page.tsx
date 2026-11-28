import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DEFAULT_UF, isUf, MAPS, UFS } from "@/components/map/cities";
import { StateVenues } from "@/components/venue/StateVenues";
import { SITE_NAME } from "@/lib/site";

export function generateStaticParams() {
  return UFS.map((uf) => ({ uf }));
}

export async function generateMetadata({ params }: PageProps<"/[uf]/casas">): Promise<Metadata> {
  const { uf } = await params;
  if (!isUf(uf)) return {};
  return {
    title: `Casas · ${MAPS[uf].name} | ${SITE_NAME}`,
    description: `As casas independentes de ${MAPS[uf].name} no mapa, com o bairro e o próximo show.`,
    // /sp/casas is the same page as /casas.
    alternates: { canonical: uf === DEFAULT_UF ? "/casas" : `/${uf}/casas` },
  };
}

// Inside Suspense, as on the state map pages: params can't be read outside one after a revalidation.
export default function StateVenuesPage({ params }: PageProps<"/[uf]/casas">) {
  return (
    <Suspense>
      <Venues uf={params.then((p) => p.uf)} />
    </Suspense>
  );
}

async function Venues({ uf }: { uf: Promise<string> }) {
  const u = await uf;
  if (!isUf(u)) notFound();
  return <StateVenues uf={u} />;
}
