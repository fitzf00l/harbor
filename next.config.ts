import type { NextConfig } from "next";

const pages = process.env.HARBOR_PAGES === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = pages
  ? {
      output: "export",
      trailingSlash: true,
      basePath: basePath || undefined,
      assetPrefix: basePath || undefined,
      images: {
        unoptimized: true,
      },
    }
  : {
      output: "standalone",
      images: {
        remotePatterns: [
          {
            protocol: "https",
            hostname: "**",
          },
          {
            protocol: "http",
            hostname: "**",
          },
        ],
      },
    };

export default nextConfig;
