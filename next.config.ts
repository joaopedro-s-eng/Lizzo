import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@lizzo/web",
    "@lizzo/api",
    "@lizzo/contracts",
    "@lizzo/domain",
  ],
  serverExternalPackages: ["pg"],
  experimental: { cpus: 2 },
  webpack(config, { webpack }) {
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^@lizzo\/api\/runtime$/,
        path.resolve("apps/api/src/infrastructure/database/postgres.ts"),
      ),
    );
    return config;
  },
};

export default nextConfig;
