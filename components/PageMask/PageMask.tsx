"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { scrollToTarget } from "@/components/motion/SmoothScroll";
import { projects } from "@/content/projects";
import { basePath } from "@/content/site";
import styles from "./PageMask.module.css";
import {
  EASE,
  applyScrub,
  clearScrub,
  coverPanel,
  grow,
  hide,
  measureScrub,
  releaseScrub,
  reveal,
  shrink,
  switchSheet,
  type ScrubState,
  type SheetElements,
} from "./sheet";

/** 이동이 끝나지 않아도 이만큼 지나면 걷는다. 화면이 덮인 채로 남지 않게 한다. */
const SAFETY_MS = 2000;

// 언어를 바꾸면 layout 이 다시 마운트되므로 화면을 오가는 기억은 모듈에 둔다.
const memory = {
  path: "",
  homeY: null as number | null,
  /** 홈에서 누른 링크의 화면 높이. 같은 프로젝트로 가는 줄이 여럿이라 누른 줄로 돌려보낸다. */
  pressedY: null as number | null,
  /** 홈에서 바로 들어온 상세 경로. 이때만 router.back() 이 홈이다. */
  entry: null as string | null,
  /** 방금 홈의 링크를 눌렀는가. 뒤로·앞으로 가기로 온 상세와 구분한다. */
  clicked: false,
  /** 다음에 홈이 그려지면 보던 자리로 돌려놓는다. */
  restore: false,
  /** 언어를 바꿔도 패널 안에서 읽던 자리를 지킨다. */
  panel: null as { path: string; slug: string; top: number } | null,
};

/* 아래 경로는 모두 basePath 를 뺀 것이다. */
const here = () => location.pathname.slice(basePath.length);
const slugOf = (path: string) =>
  path.match(/^\/\w+\/projects\/([^/]+)\/?$/)?.[1];
const isHome = (path: string) => /^\/\w+\/?$/.test(path);
const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const panelContent = () =>
  document.querySelector<HTMLElement>("[data-panel-content]");

/** 배열을 돌며 옆 프로젝트의 상세 경로를 만든다. */
function neighbor(path: string, dir: 1 | -1) {
  const i = projects.findIndex((p) => p.slug === slugOf(path));
  const { slug } = projects[(i + dir + projects.length) % projects.length];
  return `/${path.split("/")[1]}/projects/${slug}/`;
}

/** 안에서 가로로 스크롤되는 곳은 끌기를 그쪽에 맡긴다. */
function scrollsSideways(start: Element) {
  for (let el: Element | null = start; el; el = el.parentElement)
    if (
      el.scrollWidth > el.clientWidth + 2 &&
      /auto|scroll/.test(getComputedStyle(el).overflowX)
    )
      return true;
  return false;
}

type Drag = {
  id: number;
  x: number;
  y: number;
  v: number;
  p: number;
  /** 가로로 끄는 것이 확정되면 생긴다. */
  state: ScrubState | null;
};

/** 화면에 걸쳐 있는 것 중 누른 자리(없으면 가운데)에 가장 가까운 것 */
function visibleRect(selector: string) {
  let best: DOMRect | null = null;
  let distance = Infinity;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.right <= 0 || r.left >= innerWidth) continue;
    if (r.bottom <= 0 || r.top >= innerHeight) continue;
    const d = Math.hypot(
      r.left + r.width / 2 - innerWidth / 2,
      r.top + r.height / 2 - (memory.pressedY ?? innerHeight / 2),
    );
    if (d < distance) [best, distance] = [r, d];
  }
  return best;
}

const cardRect = (slug: string) => visibleRect(`[data-card-slug="${slug}"]`);

function coverOf(slug: string) {
  const image = document.querySelector<HTMLImageElement>(
    `[data-card-slug="${slug}"] img`,
  );
  return {
    src: projects.find((p) => p.slug === slug)?.image ?? "",
    aspect: image?.naturalHeight
      ? image.naturalWidth / image.naturalHeight
      : 16 / 9,
  };
}

/** 고정 Header 를 뺀 자리로 바로 옮긴다. */
function jump(target: number | string) {
  if (typeof target === "number")
    window.scrollTo({ top: target, behavior: "instant" });
  else document.querySelector(target)?.scrollIntoView({ behavior: "instant" });
}

/**
 * 홈의 카드가 커져 상세 패널이 되고, 돌아올 때는 다시 카드로 줄어든다.
 * 여는 링크에는 `data-mask`, 닫는 링크(또는 그 부모)에는 `data-close` 를 붙인다.
 */
export default function PageMask() {
  const router = useRouter();
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const incomingRef = useRef<HTMLDivElement>(null);
  const edgeOutRef = useRef<HTMLDivElement>(null);
  const edgeInRef = useRef<HTMLDivElement>(null);
  const peekPrevRef = useRef<HTMLDivElement>(null);
  const peekNextRef = useRef<HTMLDivElement>(null);
  const probePrevRef = useRef<HTMLDivElement>(null);
  const probeNextRef = useRef<HTMLDivElement>(null);
  const previous = useRef<string | null>(null);
  // idle 이 아니면 클릭을 삼켜 한 번만 동작하게 한다.
  const busy = useRef<"idle" | "open" | "close" | "switch">("idle");
  /** 전환은 라우트와 움직임이 모두 끝나야 걷는다. */
  const gate = useRef({ route: false, anim: false });
  const drag = useRef<Drag | null>(null);
  /** 덮개가 다 떠오를 때까지 끌던 자세로 붙잡아 둔 진짜 시트 */
  const frozen = useRef<ScrubState | null>(null);
  const swallowClick = useRef(false);
  const onBackdrop = useRef(false);
  const timer = useRef(0);
  const leaving = useRef<Animation | null>(null);

  const elements = (): SheetElements => ({
    root: rootRef.current!,
    layer: layerRef.current!,
    veil: veilRef.current!,
    sheet: sheetRef.current!,
    image: imageRef.current!,
    outgoing: outgoingRef.current!,
    incoming: incomingRef.current!,
    edgeOut: edgeOutRef.current!,
    edgeIn: edgeInRef.current!,
    peekPrev: peekPrevRef.current!,
    peekNext: peekNextRef.current!,
  });
  const panelRect = () => probeRef.current!.getBoundingClientRect();
  const peekRects = () => {
    const [prev, next] = [probePrevRef, probeNextRef].map((ref) => {
      const r = ref.current!.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    });
    return { prev, next };
  };

  const thaw = () => {
    if (frozen.current) clearScrub(frozen.current);
    frozen.current = null;
  };
  const reset = () => {
    busy.current = "idle";
    clearTimeout(timer.current);
    thaw();
    if (leaving.current) leaving.current.onfinish = null;
    leaving.current = null;
    hide(elements());
  };
  const begin = (phase: "open" | "close" | "switch") => {
    reset();
    busy.current = phase;
    timer.current = window.setTimeout(reset, SAFETY_MS);
  };

  const close = () => {
    if (busy.current !== "idle") return;
    begin("close");
    const go = () => {
      leaving.current = null;
      memory.restore = true;
      if (memory.entry === here()) return router.back();
      const hash = memory.homeY === null ? "#projects" : "";
      router.push(`/${here().split("/")[1]}/${hash}`, { scroll: false });
    };
    if (reduced()) return go();
    leaving.current = coverPanel(
      elements(),
      panelRect(),
      coverOf(slugOf(here())!),
    );
    leaving.current.onfinish = go;
  };

  const revealBody = (from: number, duration: number) =>
    document.querySelector("[data-sheet-body]")?.animate(
      [
        { opacity: 0, transform: `translateY(${from}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing: EASE, fill: "backwards" },
    );

  const finishSwitch = () => {
    if (busy.current !== "switch") return;
    if (!gate.current.route || !gate.current.anim) return;
    reveal(elements(), reset);
    revealBody(14, 420);
  };

  /** 옆 프로젝트로 넘긴다. startP 는 끌다가 놓은 위치다. */
  const switchTo = (dir: 1 | -1, path: string, startP = 0) => {
    if (busy.current !== "idle") return;
    const slug = slugOf(path);
    if (!slug) return;
    const scrub = drag.current?.state ?? null;
    drag.current = null;
    if (reduced()) return router.push(path, { scroll: false });

    // 끌다 놓은 자세는 startP 로 이어지고, 누른 카드는 호버된 모습 그대로 잇는다.
    const peek = document.querySelector(
      `[data-peek="${dir > 0 ? "next" : "prev"}"]`,
    );
    const look = peek && !scrub && getComputedStyle(peek);
    const rects = { panel: panelRect(), ...peekRects() };

    begin("switch");
    frozen.current = scrub;
    gate.current = { route: false, anim: false };
    switchSheet(
      elements(),
      dir,
      rects,
      {
        startP,
        held: look
          ? [
              peek.getBoundingClientRect(),
              Number(look.opacity),
              look.backgroundColor,
            ]
          : undefined,
      },
      () => {
        // 덮개가 반투명할 때 라우트가 바뀌면 새 본문이 비친다.
        thaw();
        router.push(path, { scroll: false });
      },
      () => {
        gate.current.anim = true;
        finishSwitch();
      },
    );
  };

  const onClick = (e: MouseEvent) => {
    if (swallowClick.current) {
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (busy.current !== "idle") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.("a[href]");
    if (!(link instanceof HTMLAnchorElement) || link.target === "_blank")
      return;
    const url = new URL(link.href);
    if (url.origin !== location.origin) return;
    const path = url.pathname.slice(basePath.length);

    if (link.matches("[data-project-switch]") && slugOf(path)) {
      e.preventDefault();
      const dir = link.getAttribute("data-project-switch") === "prev" ? -1 : 1;
      switchTo(dir, path);
      return;
    }

    if (link.closest("[data-close]") && isHome(path)) {
      e.preventDefault();
      close();
      return;
    }

    const slug = link.matches("[data-mask]") && slugOf(path);
    if (!slug) return;
    if (isHome(here())) {
      const { top, height } = link.getBoundingClientRect();
      memory.pressedY = top + height / 2;
      memory.homeY = scrollY;
      memory.clicked = true;
    }
    // 모션을 줄이는 설정에서는 Link 가 그냥 이동한다.
    if (reduced()) return;

    e.preventDefault();
    begin("open");
    const from = cardRect(slug) ?? link.getBoundingClientRect();
    grow(
      elements(),
      from,
      panelRect(),
      coverOf(slug),
      () => router.push(path + url.hash, { scroll: false }),
      peekRects(),
    );
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat || !slugOf(here())) return;
    if (e.key === "Escape") {
      // 언어 메뉴가 열려 있으면 Escape 는 메뉴의 것이다.
      if (!document.getElementById("language-menu")) close();
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const target = e.target as HTMLElement;
    if (target.isContentEditable || target.closest("input, textarea, select"))
      return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" ? -1 : 1;
    switchTo(dir, neighbor(here(), dir));
  };

  const endDrag = () => {
    const state = drag.current?.state;
    drag.current = null;
    if (state) releaseScrub(state);
  };

  const onPointerDown = (e: PointerEvent) => {
    swallowClick.current = false;
    const target = e.target as Element;
    onBackdrop.current = target.matches("[data-backdrop-close]");
    if (e.button !== 0 || !e.isPrimary) return;
    if (busy.current !== "idle" || reduced() || !slugOf(here())) return;
    if (
      !target.closest("[data-detail-sheet]") ||
      target.closest("a, button, input, textarea, select, [data-no-scrub]") ||
      scrollsSideways(target) ||
      window.getSelection()?.toString()
    )
      return;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      v: 0,
      p: 0,
      state: null,
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (busy.current !== "idle") return endDrag();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.state) {
      if (Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        // 마우스로 글자를 고르는 중이면 넘기지 않는다.
        if (e.pointerType === "mouse" && window.getSelection()?.toString()) {
          drag.current = null;
          return;
        }
        d.state = measureScrub();
      } else if (Math.abs(dy) >= 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
      }
      if (!d.state) return;
    }
    d.v = -dx / (innerWidth * 0.8);
    const rubber = (0.4 * d.v) / (1 + 0.8 * Math.abs(d.v));
    d.p = Math.max(-1, Math.min(1, rubber));
    applyScrub(d.state, d.p);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (
      e.type === "pointerup" &&
      e.button === 0 &&
      onBackdrop.current &&
      (e.target as Element).matches("[data-backdrop-close]")
    ) {
      onBackdrop.current = false;
      return close();
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.state) {
      drag.current = null;
      return;
    }
    // 끌기 끝에 따라오는 click 한 번을 버린다. 안 오면 바로 푼다.
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false));
    // pointercancel 은 손을 놓은 것이 아니라 빼앗긴 것이라 넘기지 않는다.
    if (e.type === "pointercancel") return endDrag();
    if (Math.abs(d.v) <= 0.25 || busy.current !== "idle") return endDrag();
    const dir = d.v > 0 ? 1 : -1;
    switchTo(dir, neighbor(here(), dir), d.p);
  };

  /* 끄는 동안에는 브라우저의 팬·이미지 끌기·글자 선택을 막는다. */
  const onTouchMove = (e: TouchEvent) => {
    if (drag.current?.state && e.cancelable) e.preventDefault();
  };
  const onNativeDrag = (e: Event) => {
    if (e.type === "dragstart" ? drag.current : drag.current?.state)
      e.preventDefault();
  };

  const onPopState = () => {
    // 덮는 도중의 뒤로가기는 남은 이동을 버린다. 그대로 두면 한 번 더 간다.
    if (leaving.current) leaving.current.onfinish = null;
    if (busy.current === "open" || busy.current === "switch") reset();
    endDrag();
    memory.clicked = false;
    if (slugOf(memory.path) && isHome(here())) memory.restore = true;
  };

  const onScroll = (e: Event) => {
    const path = here();
    const slug = slugOf(path);
    if (slug && e.target === panelContent())
      memory.panel = { path, slug, top: (e.target as Element).scrollTop };
    else if (e.target === document && isHome(path)) memory.homeY = scrollY;
  };

  const current = {
    onClick,
    onKeyDown,
    onPopState,
    onScroll,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onTouchMove,
    onNativeDrag,
  };
  const handlers = useRef(current);
  useLayoutEffect(() => {
    handlers.current = current;
  });

  useEffect(() => {
    const click = (e: MouseEvent) => handlers.current.onClick(e);
    const key = (e: KeyboardEvent) => handlers.current.onKeyDown(e);
    const pop = () => handlers.current.onPopState();
    const scroll = (e: Event) => handlers.current.onScroll(e);
    const done = new AbortController();
    const capture = { capture: true, signal: done.signal };
    document.addEventListener("click", click, capture);
    document.addEventListener("keydown", key, capture);
    document.addEventListener("scroll", scroll, capture);
    window.addEventListener("popstate", pop, capture);
    const down = (e: PointerEvent) => handlers.current.onPointerDown(e);
    const move = (e: PointerEvent) => handlers.current.onPointerMove(e);
    const up = (e: PointerEvent) => handlers.current.onPointerUp(e);
    const touch = (e: TouchEvent) => handlers.current.onTouchMove(e);
    const native = (e: Event) => handlers.current.onNativeDrag(e);
    document.addEventListener("pointerdown", down, capture);
    window.addEventListener("pointermove", move, capture);
    window.addEventListener("pointerup", up, capture);
    window.addEventListener("pointercancel", up, capture);
    document.addEventListener("touchmove", touch, {
      ...capture,
      passive: false,
    });
    document.addEventListener("dragstart", native, capture);
    document.addEventListener("selectstart", native, capture);
    return () => done.abort();
  }, []);

  useLayoutEffect(() => {
    const prev = previous.current;
    previous.current = memory.path = pathname;
    const slug = slugOf(pathname);

    if (slug) {
      const content = panelContent();
      const saved = memory.panel;
      // 같은 프로젝트의 언어 전환만 읽던 자리를 잇고, 다른 프로젝트는 맨 위다.
      if (content)
        content.scrollTop =
          saved?.slug === slug && saved.path !== pathname ? saved.top : 0;
      // 문서가 스크롤되지 않으므로 방향키·Space 가 패널에 닿게 초점을 둔다.
      content?.focus({ preventScroll: true });

      if (prev === pathname) return;
      memory.entry = memory.clicked ? pathname : null;
      memory.clicked = false;
      if (busy.current === "switch") {
        gate.current.route = true;
        return finishSwitch();
      }
      if (busy.current !== "open") return reset();
      reveal(elements(), reset);
      revealBody(16, 500);
      return;
    }

    const from = prev ? slugOf(prev) : undefined;
    if (!from || !isHome(pathname)) return;

    memory.panel = null;
    const target = memory.restore ? (memory.homeY ?? "#projects") : null;
    memory.restore = false;
    const still = reduced();
    if (still) reset();
    else {
      begin("close");
      coverPanel(elements(), panelRect(), coverOf(from), 0, peekRects());
    }
    if (target !== null) jump(target);

    // 두 프레임 뒤에는 SmoothScroll 이 새 문서 높이를 쟀고 카드도 자리를 잡았다.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (target !== null) scrollToTarget(target, { immediate: true });
        if (still) return;
        const to =
          cardRect(from) ??
          visibleRect(`a[data-mask][href*="/projects/${from}"]`);
        shrink(elements(), panelRect(), to, coverOf(from), reset, peekRects());
      });
    });
    return () => cancelAnimationFrame(frame);
    // 경로가 바뀔 때만 돈다. 나머지는 ref 와 router 를 읽는 함수라 늘 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      <div
        ref={probeRef}
        className={`${styles.panelFrame} ${styles.probe}`}
        aria-hidden="true"
      />
      <div
        ref={probePrevRef}
        className={`${styles.peekFrame} ${styles.peekLeft} ${styles.probe}`}
        aria-hidden="true"
      />
      <div
        ref={probeNextRef}
        className={`${styles.peekFrame} ${styles.peekRight} ${styles.probe}`}
        aria-hidden="true"
      />
      <div
        ref={rootRef}
        className={styles.root}
        aria-hidden="true"
        data-transition
      >
        <div ref={layerRef} className={styles.layer}>
          <div ref={veilRef} className={styles.backdrop} />
          <div
            ref={peekPrevRef}
            className={`${styles.peekMorph} ${styles.peekSurface}`}
          />
          <div
            ref={peekNextRef}
            className={`${styles.peekMorph} ${styles.peekSurface}`}
          />
          <div ref={sheetRef} className={`${styles.sheet} ${styles.surface}`}>
            {/* 크기와 위치를 직접 움직이는 장식 사본이라 next/image 를 쓰지 않는다. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imageRef} className={styles.image} alt="" />
          </div>
          {/* 뒤에 적을수록 위에 그려진다. 들어오는 시트가 맨 위다. */}
          <div
            ref={edgeOutRef}
            className={`${styles.morphSheet} ${styles.peekSurface}`}
          />
          <div
            ref={edgeInRef}
            className={`${styles.morphSheet} ${styles.peekSurface}`}
          />
          <div
            ref={outgoingRef}
            className={`${styles.morphSheet} ${styles.surface}`}
          />
          <div
            ref={incomingRef}
            className={`${styles.morphSheet} ${styles.surface}`}
          />
        </div>
        <div className={styles.blocker} />
      </div>
    </>
  );
}
