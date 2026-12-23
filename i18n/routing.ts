import { defineRouting } from "next-intl/routing";
import { basePath } from "../content/site";

export const routing = defineRouting({
  locales: ["ko", "en", "ja"],
  defaultLocale: "ko",
  localePrefix: "always",
  // 언어를 바꾸는 Link 가 이 쿠키를 남기고 public/index.html 이 읽는다.
  // github.io 는 다른 저장소와 호스트를 같이 쓰므로 path 를 좁힌다.
  localeCookie: { maxAge: 31536000, path: basePath },
});
