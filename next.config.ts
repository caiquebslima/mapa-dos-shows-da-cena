import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Next's dev badge sat on top of the map's zoom buttons (bottom left); dev only.
  devIndicators: { position: "bottom-right" },
  partialPrefetching: true,
  cacheLife: {
    // Public data: refreshed once a day (the midnight cron) or on demand via cacheTag("content").
    daily: {
      stale: 60 * 60,
      revalidate: 60 * 60 * 24,
      expire: 60 * 60 * 24 * 2,
    },
  },
  // PostHog through our own domain (src/lib/analytics.ts). Its API paths end in "/", which Next
  // would otherwise redirect away.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No framing (clickjacking), no plugins, no <base> hijacking. Scripts aren't restricted: a
          // nonce CSP would make every page dynamic; React escapes all text and links are http(s) only.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Location: this site only ("Perto de mim" on the map); camera and mic: nobody.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
