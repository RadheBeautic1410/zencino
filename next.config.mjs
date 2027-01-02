import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Amazon monthly reports can pass the 1 MB default (limit: 3 MB a file).
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: "/v0/b/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        // One canonical host for search engines: www.zencino.com -> zencino.com.
        source: "/:path*",
        has: [{ type: "host", value: "www.zencino.com" }],
        destination: "https://zencino.com/:path*",
        permanent: true,
      },
      {
        source: "/orbit/:path*",
        destination: "/admin/:path*",
        permanent: true,
      },
      {
        source: "/dashboard/:path*",
        destination: "/account/:path*",
        permanent: true,
      },
      {
        // Official-rules link used by the Arrow Shift app's Zencino Challenge.
        // Not permanent, so the target can move without stale browser caches.
        source: "/zencino-challenge",
        destination: "/policies/zencino-challenge",
        permanent: false,
      },
    ];
  },
  turbopack: {
    root: resolve(__dirname),
  },
};

export default nextConfig;
