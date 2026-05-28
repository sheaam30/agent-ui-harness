import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@earendil-works/pi-ai',
    '@earendil-works/pi-agent-core',
    'pdf-parse',
    'mammoth',
  ],
  experimental: {
    // Turbopack filesystem cache grows unboundedly across dev sessions and OOMs on load.
    // Disable until Next.js adds automatic cache size limits.
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
