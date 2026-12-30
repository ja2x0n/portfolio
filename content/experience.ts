/**
 * Experience 표시 순서. 최신이 위에 온다.
 * 기간과 설명 문구는 언어마다 다르므로 messages/{locale}.json 의 Experience.items 에 있다.
 */

/** 수상. 활동과 나눠 앞에 둔다. */
export const awardIds = [
  "fusion",
  "swMeister",
  "capteam",
  "hackathon",
  "portfolioAward",
  "jichini",
] as const;

/** 활동과 이력. */
export const activityIds = [
  "softwave",
  "fix",
  "ieumConference",
  "wine",
  "scholarship",
  "singapore",
] as const;

/** 학력. 맨 아래에 따로 둔다. */
export const educationId = "school";

export type ExperienceId =
  (typeof awardIds)[number] | (typeof activityIds)[number] | typeof educationId;

/**
 * 누르면 이동하는 항목. 상세 페이지가 있는 것만 둔다.
 * 외부 주소는 한 줄로 추가한다: school: { href: "https://…", external: true },
 */
export const experienceLinks: Partial<
  Record<ExperienceId, { href: string; external?: boolean }>
> = {
  softwave: { href: "/projects/focuson" },
  capteam: { href: "/projects/capteam" },
  fix: { href: "/projects/capteam" },
};
