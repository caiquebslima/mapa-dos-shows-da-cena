import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StateHome } from "@/components/home/StateHome";
import { MAPS } from "@/components/map/cities";
import { homePath, isUf, UFS } from "@/lib/states";
import { SITE_NAME } from "@/lib/site";

export function generateStaticParams() {
  return UFS.map((uf) => ({ uf }));
}

export async function generateMetadata({ params }: PageProps<"/[uf]">): Promise<Metadata> {
  const { uf } = await params;
  if (!isUf(uf)) return {};
  return {
    title: `${SITE_NAME} · ${MAPS[uf].name}`,
    // /sp is the same page as "/".
    alternates: { canonical: homePath(uf) },
  };
}

// Inside Suspense: after an on-demand revalidation Next re-renders at request time, and `params`
// must not be read outside a Suspense boundary then (as on the show pages). Other paths (/xyz) 404:
// Cache Components has no dynamicParams = false.
export default function StatePage({ params }: PageProps<"/[uf]">) {
  return (
    <Suspense>
      <State uf={params.then((p) => p.uf)} />
    </Suspense>
  );
}

async function State({ uf }: { uf: Promise<string> }) {
  const u = await uf;
  if (!isUf(u)) notFound();
  return <StateHome uf={u} />;
}
