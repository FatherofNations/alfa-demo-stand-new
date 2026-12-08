import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // GitHub Pages: сайт живёт по подпути (см. src/lib/basePath.ts)
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  // В статическом экспорте ревизию определяет precache, а URL служебных файлов Next стабильны.
  generateBuildId: () => "demo-stand",
  images: { unoptimized: true },
  reactStrictMode: true,
  // значок Next.js в углу мешает проверять вёрстку на iPad
  devIndicators: false,
};

export default nextConfig;
