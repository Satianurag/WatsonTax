import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  output: "standalone",
  experimental: {
    serverActions: {
      bodySizeLimit: "256mb",
    },
  },
}

export default nextConfig
