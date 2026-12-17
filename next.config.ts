import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep Node built-in sqlite and pg external for App Router server route handlers
  serverExternalPackages: ["node:sqlite", "pg"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
