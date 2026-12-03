import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { iosDeployment } from "./lib/server/iosDeployment";

const nextConfig: NextConfig = {
  compiler: {
    styledComponents: true,
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
};

// 개발 서버와 배포 빌드가 서로의 캐시를 덮어쓰지 않도록 구분합니다.
export default (phase: string): NextConfig => {
  const isDevelopment = phase === PHASE_DEVELOPMENT_SERVER;
  if (!isDevelopment) iosDeployment(process.env);
  return { ...nextConfig, distDir: isDevelopment ? ".next-dev" : ".next" };
};
