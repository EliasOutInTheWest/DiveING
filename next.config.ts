import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the painted pictures rarely change: keep them for a day, then refresh in the background
  async headers() {
    return [
      {
        source: "/art/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default nextConfig;
