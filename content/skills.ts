import { basePath } from "./site";

/** 기술 스택. 기술명은 번역하지 않는다. 위에서부터 읽는 순서다. */
export const skills = [
  { name: "React", logo: `${basePath}/images/logos/react.png` },
  { name: "TypeScript", logo: `${basePath}/images/logos/typescript.png` },
  { name: "Next.js", logo: `${basePath}/images/logos/nextjs.png` },
  { name: "Electron", logo: `${basePath}/images/logos/electron.png` },
  { name: "Zustand", logo: `${basePath}/images/logos/zustand.png` },
  { name: "Tailwind CSS", logo: `${basePath}/images/logos/tailwind.png` },
] as const;
