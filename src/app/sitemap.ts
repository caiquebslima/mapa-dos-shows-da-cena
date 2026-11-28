import type { MetadataRoute } from "next";
import { cachedBandIndex, cachedHomeData } from "@/lib/db/cached";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ venues }, bands] = await Promise.all([cachedHomeData(), cachedBandIndex()]);
  return [
    { url: `${SITE_URL}/`, changeFrequency: "daily" },
    { url: `${SITE_URL}/rj`, changeFrequency: "daily" },
    { url: `${SITE_URL}/pr`, changeFrequency: "daily" },
    { url: `${SITE_URL}/bandas`, changeFrequency: "daily" },
    { url: `${SITE_URL}/casas`, changeFrequency: "daily" },
    { url: `${SITE_URL}/rj/casas`, changeFrequency: "daily" },
    { url: `${SITE_URL}/pr/casas`, changeFrequency: "daily" },
    { url: `${SITE_URL}/sobre`, changeFrequency: "monthly" },
    ...venues.map((v) => ({
      url: `${SITE_URL}/casas/${v.slug}`,
      changeFrequency: "daily" as const,
    })),
    ...bands.map((b) => ({
      url: `${SITE_URL}/bandas/${b.slug}`,
      changeFrequency: "daily" as const,
    })),
  ];
}
