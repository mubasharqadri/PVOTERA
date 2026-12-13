import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / stream-based packages run outside the bundler (current Next 16 API,
  // replaces the deprecated experimental.serverComponentsExternalPackages).
  serverExternalPackages: ["pdfkit", "pg", "bcryptjs", "read-excel-file", "write-excel-file"],
  outputFileTracingIncludes: {
    "/api/docs/[slug]": ["./docs/**/*.md"],
  },
};

export default nextConfig;
