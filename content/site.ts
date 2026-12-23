/**
 * GitHub Pages 는 저장소 이름 아래에 사이트를 둔다.
 * next/link 는 알아서 붙이지만 public 파일의 문자열 경로에는 직접 붙여야 한다.
 * public/index.html 은 빌드를 거치지 않아 같은 값을 따로 적는다.
 */
export const basePath = "/portfolio";

/** 배포 주소. 메타데이터와 sitemap 이 같은 값을 쓴다. */
export const siteUrl = `https://ja2x0n.github.io${basePath}`;
