import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./helpers";

/**
 * 홈에서 프로젝트로 들어가고, 뒤로가기로 돌아온다. 그 사이 언어가 바뀌지 않는다.
 * 프로젝트 이름은 번역하지 않으므로 세 언어에서 같은 문자열로 잡는다.
 */
const PROJECT = "CapTeam";

test("홈에서 프로젝트 상세로 들어가고 뒤로 돌아온다", async ({ page }) => {
  await page.goto("ko/");

  await page
    .getByRole("link", { name: new RegExp(PROJECT) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/ko\/projects\/capteam/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECT);

  await page.goBack();
  await expect(page).toHaveURL(/\/ko(\/|$|#)/);
  await expect(page.getByRole("link", { name: "프로젝트 보기" })).toBeVisible();
});

test("상세의 닫기 버튼으로 홈에 돌아온다", async ({ page }) => {
  await page.goto("ko/");

  await page
    .getByRole("link", { name: new RegExp(PROJECT) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/ko\/projects\/capteam/);
  // 아래 돌아가기 링크와 이름이 같다. 앞의 것이 닫기 버튼이다.
  await page.getByRole("link", { name: "프로젝트 목록으로" }).first().click();

  await expect(page).toHaveURL(/\/ko(\/|$|#)/);
  await expect(page.getByRole("link", { name: "프로젝트 보기" })).toBeVisible();
});

test("영어에서 들어가도 영어 상세로 간다", async ({ page }) => {
  await page.goto("en/");

  await page
    .getByRole("link", { name: new RegExp(PROJECT) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/projects\/capteam/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECT);
});

test("각 로케일 상세 페이지에 직접 들어가도 언어가 유지된다", async ({
  page,
}) => {
  for (const locale of ["ko", "en", "ja"]) {
    await page.goto(`${locale}/projects/capteam/`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECT);
  }
});

/** PageMask 가 붙으면 패널에 초점을 준다. 그 전의 클릭과 키는 사라진다. */
async function openDetail(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("ko/projects/capteam/");
  await expect(page.locator("[data-panel-content]")).toBeFocused();
}

/** 전환 중에는 입력을 받지 않으므로 덮개가 걷힐 때까지 기다린다. */
async function arrived(page: Page, slug: string, name: string) {
  await expect(page).toHaveURL(new RegExp(`/ko/projects/${slug}`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.locator("[data-transition][data-on]")).toHaveCount(0);
}

test("데스크톱 상세에서 양옆 피킹 카드로 다음 프로젝트로 이동하고 닫으면 홈으로 돌아온다", async ({
  page,
}) => {
  await openDetail(page);

  // 카드는 왼쪽 끝만 화면에 걸쳐 있어 그 자리를 누른다.
  await page
    .locator('[data-peek="next"] [data-project-switch="next"]')
    .click({ position: { x: 10, y: 200 } });
  await arrived(page, "hanzanhae", "한잔해");

  await page.getByRole("link", { name: "프로젝트 목록으로" }).first().click();
  await expect(page).toHaveURL(/\/ko\/(#.*)?$/);
  await expect(page.getByRole("link", { name: "프로젝트 보기" })).toBeVisible();
});

test("상세에서 방향키로 인접 프로젝트를 순환 이동한다", async ({ page }) => {
  await openDetail(page);

  await page.keyboard.press("ArrowRight");
  await arrived(page, "hanzanhae", "한잔해");
  await page.keyboard.press("ArrowLeft");
  await arrived(page, "capteam", PROJECT);
  await page.keyboard.press("ArrowLeft");
  await arrived(page, "focuson", "FocusOn");
});

test("가로로 끌면 짧을 때는 제자리로, 길 때는 다음 프로젝트로 간다", async ({
  page,
}) => {
  await openDetail(page);
  // 첫 방문의 인트로 막이 걷혀야 시트가 끌린다.
  await expect(page.locator("html")).toHaveAttribute("data-intro", "done");
  const sheet = page.locator("[data-detail-sheet]");
  const drag = async (distance: number) => {
    await page.mouse.move(400, 700);
    await page.mouse.down();
    await page.mouse.move(400 - distance, 700, { steps: 8 });
    await expect(sheet).toHaveAttribute("style", /transform/);
    await page.mouse.up();
  };

  await drag(150);
  await expect(sheet).not.toHaveAttribute("style", /transform/);
  await expect(page).toHaveURL(/\/ko\/projects\/capteam/);

  await drag(380);
  await arrived(page, "hanzanhae", "한잔해");
});

test("상세를 내리면 섹션이 차례로 나타나고 모두 보이게 끝난다", async ({
  page,
}) => {
  await openDetail(page);
  const waiting = page.locator('[data-panel-content] [data-seq="wait"]');
  await expect(waiting).not.toHaveCount(0);

  const content = page.locator("[data-panel-content]");
  await expect(async () => {
    await content.evaluate((el) => el.scrollBy(0, 500));
    await expect(page.locator("[data-panel-content] [data-seq]")).toHaveCount(
      0,
      { timeout: 100 },
    );
  }).toPass({ intervals: [100], timeout: 20_000 });
});

test("목록 썸네일 슬라이더는 1번에서 왼쪽 버튼이 없고 마지막에서 1번으로 순환한다", async ({
  page,
}) => {
  await page.goto("ko/");
  await waitForHydration(page);

  const card = page.locator('[data-card-slug="focuson"]');
  const prev = card.getByRole("button", { name: "이전 화면" });
  const next = card.getByRole("button", { name: "다음 화면" });
  await expect(card).toHaveAttribute("data-slide-index", "0");
  await expect(prev).toHaveCount(0);
  await expect(next).toHaveCount(1);

  await next.click();
  await expect(card).toHaveAttribute("data-slide-index", "1");
  await expect(prev).toHaveCount(1);
  await expect(page).toHaveURL(/\/ko\/(#.*)?$/);

  // 썸네일 1장 + UI 6장. 남은 5번을 넘기고 한 번 더 누르면 처음으로 돌아온다.
  for (let i = 0; i < 5; i++) await next.click();
  await expect(card).toHaveAttribute("data-slide-index", "6");
  // 되감지 않고 첫 장이 마지막 장의 바로 오른쪽에 이어져 있어야 한다.
  const slides = card.locator("[aria-hidden]:has(> img)");
  const [first, last] = await Promise.all([
    slides.first().boundingBox(),
    slides.last().boundingBox(),
  ]);
  expect(first!.x - last!.x).toBeCloseTo(last!.width, 0);

  await next.click();
  await expect(card).toHaveAttribute("data-slide-index", "0");
  await expect(prev).toHaveCount(0);

  await next.click();
  await expect(card).toHaveAttribute("data-slide-index", "1");
  await prev.click();
  await expect(card).toHaveAttribute("data-slide-index", "0");
});

test("상세 페이지에 문제 매핑, 아키텍처 설계 이유, AI 사례 링크, 이음 컨퍼런스, Instagram 제거가 반영된다", async ({
  page,
}) => {
  await page.goto("ko/");
  await expect(
    page.getByText("교내 이음 전공 컨퍼런스 연사 진행"),
  ).toBeVisible();
  await expect(
    page.locator("footer").getByRole("link", { name: "Instagram" }),
  ).toHaveCount(0);

  const expected = {
    focuson: [
      "겪은 문제",
      "이렇게 설계한 이유",
      "PR #586",
      "#641",
      "#140",
      "undici",
    ],
    capteam: ["FIX 2026 관람객 의견", "설문 전에 바로 바꾸는 계정"],
    hanzanhae: ["2026.11 — 진행 중", "한 모금은 한 번만 기록", "빈손 동작"],
  };
  for (const [slug, texts] of Object.entries(expected)) {
    await page.goto(`ko/projects/${slug}/`);
    const content = page.locator("[data-panel-content]");
    for (const text of texts) await expect(content).toContainText(text);
  }
});
