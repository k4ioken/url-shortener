import type { NextConfig } from "next";

// Where /api/* is proxied to. Keeping the API behind this rewrite puts the auth cookie
// on the frontend's own domain, so no cross-site cookie or CORS setup is needed.
const apiUrl = (process.env.API_URL || "http://localhost:5000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
