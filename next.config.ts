import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/*": ["./node_modules/@electric-sql/pglite/**/*", "./src/server/dal/migrations/**/*"],
  },
  experimental: {
    optimizePackageImports: ["three", "react-globe.gl", "maplibre-gl"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "unpkg.com" },
      { protocol: "https", hostname: "api.nasa.gov" },
      { protocol: "https", hostname: "gibs.earthdata.nasa.gov" },
    ],
  },
};

export default nextConfig;
