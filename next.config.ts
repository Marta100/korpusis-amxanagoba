import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: { position: "bottom-right" },
  serverExternalPackages: ["mongodb"],
  experimental: {
    agentUpgrade: false,
    // Photos are compressed in the browser first; Vercel itself caps requests at 4.5 MB.
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default config;
