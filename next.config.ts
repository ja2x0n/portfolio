import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { basePath } from "./content/site";

/*
 * GitHub Pages 에 올리는 정적 export. 서버가 없으므로 proxy, headers,
 * 이미지 최적화를 쓰지 않는다. trailingSlash 는 /ko/index.html 처럼 내보내
 * 새로고침과 직접 접속이 되게 한다.
 */
const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
