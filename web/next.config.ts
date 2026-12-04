import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // small self-contained server for the Docker image
  poweredByHeader: false,
  // `npm run dev` only: forward /api and /media to the stack from docker compose (or a local uvicorn).
  // In Docker/production nginx routes these paths, so these rewrites are never reached.
  async rewrites() {
    const target = process.env.DEV_PROXY ?? "http://localhost:8080";
    return [
      { source: "/api/:path*", destination: `${target}/api/:path*` },
      { source: "/media/:path*", destination: `${target}/media/:path*` },
    ];
  },
};

export default nextConfig;
