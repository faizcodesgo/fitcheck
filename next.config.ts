import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf.js (inside unpdf) and mammoth must stay plain Node modules rather than being bundled.
  serverExternalPackages: ["unpdf", "mammoth"],
  poweredByHeader: false,
};

export default nextConfig;
