import type { NextConfig } from "next";
const nextConfig: NextConfig = { experimental: { cpus: 2 }, serverExternalPackages: ["pino"], output: process.env.STANDALONE ? "standalone" : undefined };
export default nextConfig;
