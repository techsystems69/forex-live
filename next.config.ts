import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Flags for the world currency list are served by flagcdn.com
    remotePatterns: [{ protocol: 'https', hostname: 'flagcdn.com' }],
  },
};

export default nextConfig;
