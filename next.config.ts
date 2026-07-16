import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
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
