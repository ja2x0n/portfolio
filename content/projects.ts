import { basePath } from "./site";

/**
 * 대표 프로젝트. 이름·기간·팀 구성·기술은 번역하지 않으므로 여기에 둔다.
 * 한 줄 소개와 본문은 messages/{locale}.json 에 있다. 배열 순서가 화면 순서다.
 */
type Shot = { src: string; width: number; height: number };

export type Project = {
  slug: string;
  name: string;
  period: string;
  /** mine: 내가 맡은 자리. 화면에서 강조한다. */
  team: { label: string; mine: boolean }[];
  stack: string[];
  image: string;
  /** 주요 화면. 순서는 messages 의 ProjectDetail.{slug}.screens 와 같다. */
  screens: Shot[];
  links: { label: string; href: string }[];
};

/** `public/images/projects/{slug}/1.webp` 부터 차례로 놓인 화면 */
const shots = (slug: string, sizes: [number, number][]): Shot[] =>
  sizes.map(([width, height], i) => ({
    src: `${basePath}/images/projects/${slug}/${i + 1}.webp`,
    width,
    height,
  }));

export const projects: Project[] = [
  {
    slug: "focuson",
    name: "FocusOn",
    period: "2026.09 — 12",
    team: [
      { label: "Frontend 1", mine: true },
      { label: "Backend\u00a0· Infra 2", mine: false },
      { label: "AI 2", mine: false },
    ],
    stack: ["React", "TypeScript", "Electron", "Next.js", "Tailwind CSS"],
    image: `${basePath}/images/projects/focuson/thumb.webp`,
    screens: shots("focuson", [
      [1600, 1000],
      [1280, 800],
      [1280, 800],
      [1280, 800],
      [1280, 800],
      [1600, 1000],
    ]),
    links: [
      { label: "GitHub", href: "https://github.com/What-a-move/FocusOn" },
      {
        label: "Download",
        href: "https://github.com/What-a-move/FocusOn/releases/latest",
      },
      { label: "Website", href: "https://focuson-landing.vercel.app" },
    ],
  },
  {
    slug: "capteam",
    name: "CapTeam",
    period: "2026.03 — 11",
    team: [
      { label: "Frontend 1", mine: true },
      { label: "Backend 2", mine: false },
      { label: "AI 2", mine: false },
    ],
    stack: [
      "React",
      "Zustand",
      "WebSocket\u00a0· STOMP",
      "Firebase FCM",
      "Figma",
      "Claude Code",
    ],
    image: `${basePath}/images/projects/capteam/thumb.webp`,
    screens: shots("capteam", Array(6).fill([2000, 1095])),
    links: [
      { label: "GitHub", href: "https://github.com/ja2x0n/CapTeam-Frontend" },
    ],
  },
  {
    slug: "hanzanhae",
    name: "한잔해",
    period: "2026.11 —",
    team: [{ label: "Solo", mine: true }],
    stack: [
      "React",
      "TypeScript",
      "Electron",
      "SQLite",
      "MediaPipe",
      "Next.js",
    ],
    image: `${basePath}/images/projects/hanzanhae/thumb.webp`,
    screens: shots("hanzanhae", [
      [663, 760],
      [663, 760],
      [663, 760],
      [1400, 875],
      [1400, 875],
    ]),
    links: [
      { label: "GitHub", href: "https://github.com/Heo-zip/hanzanhae" },
      { label: "Website", href: "https://hanzanhae-landing-page.vercel.app" },
    ],
  },
];
