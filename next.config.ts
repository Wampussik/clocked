import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "media.rawg.io" }],
    // Allow higher-quality variants (Next 15+ requires an allowlist).
    qualities: [75, 90, 95],
  },
};

export default nextConfig;
