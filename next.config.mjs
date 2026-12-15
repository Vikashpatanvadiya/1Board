/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""),
  },
  outputFileTracingIncludes: { "/api/**/*": ["./data/snapshots/**/*.json"] },
  async headers() {
    return [
      /**
       * /embed/* routes must be frameable from any origin.
       * Keep public chart embeds frameable; landing previews also use frames.
       */
      {
        source: "/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
        ],
      },
      /**
       * /api/embeds/data must be reachable cross-origin from any embedded page.
       * The route handler also sends Access-Control-Allow-Origin: * but adding
       * it here as well keeps things correct even if the route misses a path.
       */
      {
        source: "/api/embeds/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
        ],
      },
    ];
  },
};

export default nextConfig;
