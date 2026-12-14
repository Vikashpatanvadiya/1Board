/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  async headers() {
    return [
      /**
       * /embed/* routes must be frameable from any origin.
       * Explicitly unset X-Frame-Options and set a permissive CSP
       * frame-ancestors so both mechanisms are covered.
       */
      {
        source: "/embed/:path*",
        headers: [
          { key: "X-Frame-Options", value: "ALLOWALL" },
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
