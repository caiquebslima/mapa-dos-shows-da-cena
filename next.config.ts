import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Public data: refreshed once a day (the midnight cron) or on demand via cacheTag("content").
    daily: {
      stale: 60 * 60,
      revalidate: 60 * 60 * 24,
      expire: 60 * 60 * 24 * 2,
    },
  },
};

export default nextConfig;
