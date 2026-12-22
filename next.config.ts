import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  experimental: { cpus: 2 },
  webpack(config, { webpack }) {
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^@\/lib\/runtime$/,
        path.resolve("lib/runtime-postgres.ts"),
      ),
    );
    return config;
  },
};

export default nextConfig;
