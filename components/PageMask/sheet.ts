/*
 * 카드와 패널 사이를 오가는 덮개의 움직임.
 * 덮개는 화면 전체 크기로 두고 clip-path 만 바꿔 모서리가 찌그러지지 않게 한다.
 */

import panelStyles from "./PageMask.module.css";

export type SheetElements = {
  root: HTMLElement;
  layer: HTMLElement;
  veil: HTMLElement;
  sheet: HTMLElement;
  image: HTMLImageElement;
  outgoing: HTMLElement;
  incoming: HTMLElement;
  edgeOut: HTMLElement;
  edgeIn: HTMLElement;
  peekPrev: HTMLElement;
  peekNext: HTMLElement;
};

/** 양옆 카드의 자리. 좁은 화면처럼 없으면 null */
export type Peeks = { prev: DOMRect | null; next: DOMRect | null };

/** 열기·닫기에 쓰는 이미지와 가로세로 비 */
export type Cover = { src: string; aspect: number };

const OPEN_MS = 800;
const CLOSE_MS = 700;
const MOBILE_OPEN_MS = 520;
const MOBILE_CLOSE_MS = 480;
const MOBILE_OPEN_IMAGE_DELAY = 40;
const MOBILE_OPEN_IMAGE_MS = 220;
const MOBILE_CLOSE_IMAGE_MS = 200;
const MOBILE_CLOSE_IMAGE_DELAY = MOBILE_CLOSE_MS - MOBILE_CLOSE_IMAGE_MS;
const MOBILE_CLOSE_LAYER_MS = 160;
const MOBILE_IMAGE_SCALE = 1.03;
const SWITCH_MS = 850;
const MOBILE_SWITCH_MS = 520;
const SCRUB_BACK_MS = 550;
/** 전환을 시작하며 본문이 시트 바탕으로 녹는 시간. 끝난 뒤에 시트가 움직인다. */
const MELT_MS = 160;
/** ro 곡선은 여기서 99% 에 닿는다. 빈 시트로 기다리지 않고 남은 안착과 겹쳐 본문을 연다. */
const LANDED = 0.7;
/** 모바일에서 시트 두 장 사이의 틈 */
const GAP = 24;
const FADE_MS = 220;
export const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const MOBILE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const timing = (duration: number, delay = 0): KeyframeAnimationOptions => ({
  duration,
  delay,
  easing: EASE,
  fill: "both",
});

const fade = (el: Element, from: number, to: number, ms: number) =>
  el.animate([{ opacity: from }, { opacity: to }], timing(ms));

/* 이미지의 녹아듦은 감속 곡선이면 앞에서 다 끝나 버려 고른 곡선을 쓴다. */
const dissolve = (el: Element) =>
  el.animate([{ opacity: 1 }, { opacity: 0 }], {
    ...timing(500, 300),
    easing: "ease-in-out",
  });

const clip = (rect: DOMRect, box: DOMRect, radius: string) =>
  `inset(${rect.top}px ${box.width - rect.right}px ${box.height - rect.bottom}px ${rect.left}px round ${radius})`;

/** 패널 모서리는 화면 폭마다 달라 자에서 읽는다. */
function panelRadius() {
  const probe = document.querySelector(`.${panelStyles.probe}`);
  return probe ? getComputedStyle(probe).borderRadius : "20px";
}

/* 레퍼런스의 `ro`: 앞 35% 에 대부분 가고 나머지는 길게 안착하는 베지어 세 구간 */
const RO = [
  [0, 0, 0.094, 0.026, 0.124, 0.127, 0.157, 0.29],
  [0.157, 0.29, 0.197, 0.486, 0.254, 0.8, 0.348, 0.884],
  [0.348, 0.884, 0.42, 0.949, 0.374, 1, 1, 1],
];

const bezier = (a: number, b: number, c: number, d: number, u: number) => {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
};

export function roEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const [x0, y0, x1, y1, x2, y2, x3, y3] = RO.find((s) => t <= s[6])!;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (bezier(x0, x1, x2, x3, mid) < t) low = mid;
    else high = mid;
  }
  return bezier(y0, y1, y2, y3, (low + high) / 2);
}

type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;
type Pose = [box: Box, opacity: number, color?: string];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpBox = (a: Box, b: Box, t: number): Box => ({
  left: lerp(a.left, b.left, t),
  top: lerp(a.top, b.top, t),
  width: lerp(a.width, b.width, t),
  height: lerp(a.height, b.height, t),
});

const mix = (a: string, b: string, t: number) =>
  a === b ? a : `color-mix(in srgb, ${a}, ${b} ${t * 100}%)`;

/** 다크에서는 시트와 양옆 카드의 바탕이 다르다. 덮개에서 읽어 inline 값에 물들지 않는다. */
const surfaceColor = (name: "surface" | "peekSurface") =>
  getComputedStyle(
    document.querySelector(`[data-transition] .${panelStyles[name]}`)!,
  ).backgroundColor;

/** 화면 가운데에서 factor 배 멀어진 자리. 2 면 양옆 카드가 화면 밖이다. */
const spread = (box: Box, factor: number): Box => {
  const center = innerWidth / 2;
  const x = center + (box.left + box.width / 2 - center) * factor;
  return {
    left: x - box.width / 2,
    top: box.top,
    width: box.width,
    height: box.height,
  };
};

/** (0, 0) 에 base 크기로 놓인 요소를 to 자리에 맞춘다. */
const rectToTransform = (base: Box, to: Box) =>
  `translate3d(${to.left}px, ${to.top}px, 0) scale(${to.width / base.width}, ${to.height / base.height})`;

/** ro 곡선을 25점으로 잘라 키프레임으로 만든다. linear() 없이도 같게 움직인다. */
function glide(
  el: HTMLElement,
  base: Box,
  [from, fromAlpha, fromColor]: Pose,
  [to, toAlpha, toColor]: Pose,
  duration: number,
  delay = 0,
) {
  el.style.width = `${base.width}px`;
  el.style.height = `${base.height}px`;
  const steps = Array.from({ length: 25 }, (_, i) => roEase(i / 24));
  const options: KeyframeAnimationOptions = { duration, delay, fill: "both" };
  // 색을 함께 넣으면 transform 까지 메인 스레드에서 돌아 따로 움직인다.
  if (fromColor && toColor && fromColor !== toColor)
    el.animate(
      steps.map((e) => ({ backgroundColor: mix(fromColor, toColor, e) })),
      options,
    );
  return el.animate(
    steps.map((e) => ({
      transform: rectToTransform(base, lerpBox(from, to, e)),
      opacity: lerp(fromAlpha, toAlpha, e),
    })),
    options,
  );
}

const peekAlphaOf = (dark: boolean) => (dark ? 0.38 : 0.3);
const isDark = () => document.documentElement.dataset.theme === "dark";

/** 양옆 카드를 화면 밖에서 들이거나(1) 밖으로 내보낸다(-1). ms 0 이면 제자리에 둔다. */
function movePeeks(els: SheetElements, peeks: Peeks, way: 1 | -1, ms: number) {
  const alpha = peekAlphaOf(isDark());
  for (const [el, slot] of [
    [els.peekPrev, peeks.prev],
    [els.peekNext, peeks.next],
  ] as const) {
    if (!slot || !slot.width || !slot.height) continue;
    const at: Pose = [slot, alpha];
    const out: Pose = [spread(slot, 2), 0];
    if (!ms) glide(el, slot, at, at, 0);
    else if (way > 0) glide(el, slot, out, at, ms);
    else glide(el, slot, at, out, ms);
  }
}

/** object-fit: cover 로 rect 를 채울 때 이미지가 놓이는 자리 */
function fit(rect: DOMRect, aspect: number) {
  const width = Math.max(rect.width, rect.height * aspect);
  return {
    width,
    left: rect.left + (rect.width - width) / 2,
    top: rect.top + (rect.height - width / aspect) / 2,
  };
}

/** 이미지를 패널 크기로 놓고, 어떤 자리에 맞추는 transform 을 돌려준다. */
function lay(image: HTMLImageElement, panel: DOMRect, cover: Cover) {
  const base = fit(panel, cover.aspect).width;
  image.src = cover.src;
  image.style.width = `${base}px`;
  image.style.height = `${base / cover.aspect}px`;
  return (rect: DOMRect) => {
    const { left, top, width } = fit(rect, cover.aspect);
    return `translate(${left}px, ${top}px) scale(${width / base})`;
  };
}

/** 같은 비율로만 줄여 카드에 맞춘다. */
function morph(
  { sheet, image }: SheetElements,
  [from, to, panel]: [DOMRect, DOMRect, DOMRect],
  cover: Cover,
  ms: number,
) {
  const box = sheet.getBoundingClientRect();
  const radius = panelRadius();
  const place = lay(image, panel, cover);
  image.animate(
    [{ transform: place(from) }, { transform: place(to) }],
    timing(ms),
  );
  return sheet.animate(
    [
      { clipPath: clip(from, box, radius) },
      { clipPath: clip(to, box, radius) },
    ],
    timing(ms),
  );
}

export function hide({ root, layer, veil, ...moving }: SheetElements) {
  root.removeAttribute("data-on");
  root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  for (const el of [layer, veil, ...Object.values(moving)])
    el.removeAttribute("style");
}

/** 양옆 피킹 카드가 없는 좁은 패널(< 768px). PageMask.module.css 와 같은 기준이다. */
const isCompactPanel = (peeks?: Peeks) =>
  peeks !== undefined
    ? !peeks.prev && !peeks.next
    : window.matchMedia("(max-width: 767px)").matches;

/** 모바일 좁은 패널에서는 이미지를 카드 원위치·원본 비율로 두고 중심 기준으로만 미세 확대한다. */
function placeCardImage(image: HTMLImageElement, card: DOMRect, cover: Cover) {
  const { left, top, width } = fit(card, cover.aspect);
  const height = width / cover.aspect;
  const dx = (width * (MOBILE_IMAGE_SCALE - 1)) / 2;
  const dy = (height * (MOBILE_IMAGE_SCALE - 1)) / 2;
  image.src = cover.src;
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  return {
    rest: `translate3d(${left}px, ${top}px, 0) scale(1)`,
    scaled: `translate3d(${left - dx}px, ${top - dy}px, 0) scale(${MOBILE_IMAGE_SCALE})`,
  };
}

/** 카드 자리에서 패널까지 커지며 이미지가 패널 바탕으로 녹아든다. */
export function grow(
  els: SheetElements,
  card: DOMRect,
  panel: DOMRect,
  cover: Cover,
  done: () => void,
  peeks: Peeks,
) {
  els.root.setAttribute("data-on", "");
  if (isCompactPanel(peeks)) {
    const box = els.sheet.getBoundingClientRect();
    const radius = panelRadius();
    const { rest, scaled } = placeCardImage(els.image, card, cover);
    const sheetTiming: KeyframeAnimationOptions = {
      duration: MOBILE_OPEN_MS,
      easing: MOBILE_EASE,
      fill: "both",
    };
    els.veil.animate([{ opacity: 0 }, { opacity: 1 }], sheetTiming);
    fade(els.sheet, 0, 1, 80);
    els.image.animate(
      [
        { opacity: 1, transform: rest },
        { opacity: 0, transform: scaled },
      ],
      {
        duration: MOBILE_OPEN_IMAGE_MS,
        delay: MOBILE_OPEN_IMAGE_DELAY,
        easing: MOBILE_EASE,
        fill: "both",
      },
    );
    els.sheet.animate(
      [
        { clipPath: clip(card, box, radius) },
        { clipPath: clip(panel, box, radius) },
      ],
      sheetTiming,
    ).onfinish = done;
    return;
  }
  movePeeks(els, peeks, 1, OPEN_MS);
  fade(els.veil, 0, 1, OPEN_MS);
  // 실제 카드는 휜 면이라 평평한 덮개가 갑자기 나타나지 않게 짧게 겹친다.
  fade(els.sheet, 0, 1, 100);
  dissolve(els.image);
  morph(els, [card, panel, panel], cover, OPEN_MS).onfinish = done;
}

/**
 * 패널 자리를 표지로 덮는다. 빈 패널이 보이지 않게 표지가 함께 떠오른다.
 * ms 가 0 이면 바로 덮인 상태가 된다.
 */
export function coverPanel(
  els: SheetElements,
  panel: DOMRect,
  cover: Cover,
  ms = FADE_MS,
  peeks?: Peeks,
) {
  els.root.setAttribute("data-on", "");
  // 떠오르는 동안에는 진짜 카드가 보이므로, 바로 덮을 때만 사본을 둔다.
  if (!ms && peeks) movePeeks(els, peeks, 1, 0);
  els.sheet.style.clipPath = clip(
    panel,
    els.sheet.getBoundingClientRect(),
    panelRadius(),
  );
  if (isCompactPanel(peeks)) {
    // 모바일 좁은 패널에서는 4.4배 확대 이미지가 번쩍이지 않게 단색 시트로만 덮는다.
    els.image.getAnimations().forEach((a) => a.cancel());
    els.image.src = cover.src;
    els.image.style.opacity = "0";
  } else {
    els.image.style.transform = lay(els.image, panel, cover)(panel);
    fade(els.image, 1, 1, 0);
  }
  // 닫기를 누른 화면에는 뒤 바탕이 이미 있다. 덮개만 떠오른다.
  fade(els.veil, 0, ms ? 0 : 1, 0);
  return fade(els.sheet, ms ? 0 : 1, 1, ms);
}

/** 덮어 둔 패널이 카드 자리로 줄어든다. 갈 자리가 없으면 그 자리에서 걷힌다. */
export function shrink(
  els: SheetElements,
  panel: DOMRect,
  card: DOMRect | null,
  cover: Cover,
  done: () => void,
  peeks: Peeks,
) {
  if (!card) {
    fade(els.layer, 1, 0, 320).onfinish = done;
    return;
  }
  if (isCompactPanel(peeks)) {
    const box = els.sheet.getBoundingClientRect();
    const radius = panelRadius();
    const { rest, scaled } = placeCardImage(els.image, card, cover);
    const sheetTiming: KeyframeAnimationOptions = {
      duration: MOBILE_CLOSE_MS,
      easing: MOBILE_EASE,
      fill: "both",
    };
    els.veil.animate([{ opacity: 1 }, { opacity: 0 }], sheetTiming);
    els.image.getAnimations().forEach((a) => a.cancel());
    els.image.animate(
      [
        { opacity: 0, transform: scaled },
        { opacity: 1, transform: rest },
      ],
      {
        duration: MOBILE_CLOSE_IMAGE_MS,
        delay: MOBILE_CLOSE_IMAGE_DELAY,
        easing: MOBILE_EASE,
        fill: "both",
      },
    );
    els.sheet.animate(
      [
        { clipPath: clip(panel, box, radius) },
        { clipPath: clip(card, box, radius) },
      ],
      sheetTiming,
    ).onfinish = () => {
      fade(els.layer, 1, 0, MOBILE_CLOSE_LAYER_MS).onfinish = done;
    };
    return;
  }
  movePeeks(els, peeks, -1, CLOSE_MS);
  fade(els.veil, 1, 0, CLOSE_MS);
  fade(els.image, 1, 1, 0);
  morph(els, [panel, card, panel], cover, CLOSE_MS).onfinish = () => {
    fade(els.layer, 1, 0, 200).onfinish = done;
  };
}

/** 라우트가 상세로 바뀐 뒤 덮개를 걷는다. */
export function reveal(els: SheetElements, done: () => void) {
  fade(els.layer, 1, 0, 260).onfinish = done;
}

/**
 * 프로젝트 사이를 넘긴다. dir 1 은 다음, -1 은 이전. 양옆 자리가 없으면 옆으로 민다.
 * 덮개는 지금 화면과 같은 자세로 떠올라 본문만 녹이고(covered), 그 뒤에 움직인다(done).
 */
export function switchSheet(
  els: SheetElements,
  dir: 1 | -1,
  rects: Peeks & { panel: DOMRect },
  /** startP 는 끌다 놓은 위치, held 는 누른 카드의 지금 모습(호버 포함) */
  { startP, held }: { startP: number; held?: Pose },
  covered: () => void,
  done: () => void,
) {
  const { panel, prev, next } = rects;
  const start = Math.min(1, Math.abs(startP));
  const ms = (base: number) => Math.max(220, Math.round(base * (1 - start)));

  els.root.setAttribute("data-on", "");
  els.veil.style.opacity = "1";
  els.sheet.style.opacity = "0";
  // 감속 곡선이면 앞 40ms 에 다 덮여 뚝 끊겨 보인다. 고르게 녹인다.
  els.layer.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: MELT_MS,
    fill: "both",
  }).onfinish = covered;

  let duration: number;
  if (prev && next) {
    duration = ms(SWITCH_MS);
    const alpha = peekAlphaOf(isDark());
    const main = surfaceColor("surface");
    const side = surfaceColor("peekSurface");
    const [from, to] = dir > 0 ? [next, prev] : [prev, next];
    glide(
      els.outgoing,
      panel,
      [
        lerpBox(panel, to, start),
        lerp(1, alpha, start),
        mix(main, side, start),
      ],
      [to, alpha, side],
      duration,
      MELT_MS,
    );
    glide(
      els.incoming,
      panel,
      held ?? [
        lerpBox(from, panel, start),
        lerp(alpha, 1, start),
        mix(side, main, start),
      ],
      [panel, 1, main],
      duration,
      MELT_MS,
    );
    glide(
      els.edgeOut,
      panel,
      [lerpBox(to, spread(to, 2), start), lerp(alpha, 0, start)],
      [spread(to, 2), 0],
      duration,
      MELT_MS,
    );
    glide(
      els.edgeIn,
      panel,
      [lerpBox(spread(from, 2), from, start), alpha],
      [from, alpha],
      duration,
      MELT_MS,
    );
  } else {
    duration = ms(MOBILE_SWITCH_MS);
    const at = (x: number): Pose => [
      {
        left: panel.left + x * (panel.width + GAP),
        top: panel.top,
        width: panel.width,
        height: panel.height,
      },
      1,
    ];
    glide(els.outgoing, panel, at(-dir * start), at(-dir), duration, MELT_MS);
    // 끄는 동안 없던 시트라 늘 화면 밖에서 들어와야 튀어나오지 않는다.
    glide(els.incoming, panel, at(dir), at(0), duration, MELT_MS);
  }

  if (els.outgoing.getAnimations().length === 0) {
    covered();
    done();
  } else
    els.veil.animate([{ opacity: 1 }, { opacity: 1 }], {
      delay: MELT_MS,
      duration: duration * LANDED,
    }).onfinish = done;
}

/* ── 가로 끌기: 진짜 DOM 을 손가락 위치만큼 움직인다 ── */

type Item = { el: HTMLElement; rect: DOMRect; x: number; y: number };
export type ScrubState = {
  sheet: Item;
  prev: Item | null;
  next: Item | null;
  body: HTMLElement | null;
  alpha: number;
  main: string;
  side: string;
};

/** 되돌아가는 중인 움직임. 다시 잡으면 버린다. */
let returning: Animation[] = [];

function item(selector: string): Item | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  if (!el.getBoundingClientRect().width) return null;
  // 호버 이동(translate)과 그 transition 이 끄는 동안 끼어들지 않게 먼저 멈춘다.
  el.style.transition = "none";
  el.style.translate = "none";
  el.style.transformOrigin = "0 0";
  const rect = el.getBoundingClientRect();
  // CSS 가 이미 옮겨 둔 만큼을 빼야 inline transform 이 튀지 않는다.
  const base = new DOMMatrix(getComputedStyle(el).transform);
  return { el, rect, x: base.m41, y: base.m42 };
}

const parts = (state: ScrubState) =>
  [state.sheet, state.prev, state.next].flatMap((part) =>
    part ? [part.el] : [],
  );

export function measureScrub(): ScrubState | null {
  // finish() 는 onfinish 가 뒤늦게 돌아 새로 잡은 값을 지운다.
  returning.forEach((a) => a.cancel());
  returning = [];
  const sheet = item("[data-detail-sheet]");
  if (!sheet) return null;
  return {
    sheet,
    prev: item('[data-peek="prev"]'),
    next: item('[data-peek="next"]'),
    body: document.querySelector<HTMLElement>("[data-sheet-body]"),
    alpha: peekAlphaOf(isDark()),
    main: surfaceColor("surface"),
    side: surfaceColor("peekSurface"),
  };
}

function put({ el, rect, x, y }: Item, [to, opacity, color]: Pose) {
  el.style.transform = `translate(${to.left - rect.left + x}px, ${to.top - rect.top + y}px) scale(${to.width / rect.width}, ${to.height / rect.height})`;
  el.style.opacity = String(opacity);
  if (color) el.style.backgroundColor = color;
}

/** p 는 -1..1. 양수면 왼쪽으로 밀어 다음 프로젝트가 다가온다. */
export function applyScrub(state: ScrubState, p: number) {
  const { sheet, prev, next, body, alpha, main, side } = state;
  const r = Math.min(Math.abs(p), 1);
  if (body) body.style.opacity = String(1 - r);
  if (!prev || !next) {
    const { left, top, width, height } = sheet.rect;
    put(sheet, [{ left: left - p * (width + GAP), top, width, height }, 1]);
    return;
  }
  const [near, far] = p >= 0 ? [next, prev] : [prev, next];
  // switchSheet 의 시작 자세와 같은 식이어야 놓는 순간이 이어진다.
  put(sheet, [
    lerpBox(sheet.rect, far.rect, r),
    lerp(1, alpha, r),
    mix(main, side, r),
  ]);
  put(near, [
    lerpBox(near.rect, sheet.rect, r),
    lerp(alpha, 1, r),
    mix(side, main, r),
  ]);
  put(far, [spread(far.rect, 1 + r), lerp(alpha, 0, r)]);
}

export function clearScrub(state: ScrubState) {
  const elements = parts(state);
  for (const el of elements)
    for (const name of ["transform", "opacity", "background-color"])
      el.style.removeProperty(name);
  state.body?.style.removeProperty("opacity");
  // transition 을 함께 되살리면 되돌린 값이 0.4초 동안 다시 움직인다.
  void state.sheet.el.offsetWidth;
  for (const el of elements)
    for (const name of ["transform-origin", "translate", "transition"])
      el.style.removeProperty(name);
}

/** 넘기지 않고 놓으면 원래 자리로 돌아간다. */
export function releaseScrub(state: ScrubState) {
  const elements = [...parts(state), ...(state.body ? [state.body] : [])];
  const from = elements.map((el) => ({
    transform: el.style.transform || "none",
    opacity: el.style.opacity,
    backgroundColor: getComputedStyle(el).backgroundColor,
  }));
  for (const el of elements) {
    el.style.removeProperty("transform");
    el.style.removeProperty("opacity");
    el.style.removeProperty("background-color");
  }
  returning = elements.map((el, i) => {
    const { transform, opacity, backgroundColor } = getComputedStyle(el);
    const back = el.animate(
      [from[i], { transform, opacity, backgroundColor }],
      timing(SCRUB_BACK_MS),
    );
    back.onfinish = () => {
      back.cancel();
      clearScrub(state);
    };
    return back;
  });
}
