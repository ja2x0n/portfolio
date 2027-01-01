"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** 마우스가 있고 모션을 줄이지 않을 때만 관성 스크롤을 켠다. */
const QUERY = "(any-pointer: fine) and (prefers-reduced-motion: no-preference)";

let lenis: Lenis | null = null;

/**
 * 고정 Header 를 뺀 위치로 이동한다. 헤더 높이는 globals.css 의
 * scroll-padding-top 이 정하며 Lenis 도 그 값을 스스로 뺀다.
 * offset 은 거기에 더하는 값이다. 숫자 target 에는 헤더를 빼지 않는다.
 */
export function scrollToTarget(
  target: number | string | HTMLElement,
  { immediate = false, offset = 0 } = {},
): void {
  if (lenis) {
    lenis.scrollTo(target, {
      immediate,
      offset,
      force: immediate || lenis.isLocked,
      userData: { requested: true },
    });
    return;
  }

  let top = offset;
  if (typeof target === "number") {
    top += target;
  } else {
    const element =
      typeof target === "string" ? document.querySelector(target) : target;
    if (!element) return;
    const padding = parseFloat(
      getComputedStyle(document.documentElement).scrollPaddingTop,
    );
    top += element.getBoundingClientRect().top + scrollY - (padding || 0);
  }
  // "smooth" 를 적지 않아야 모션 감소의 scroll-behavior: auto 가 지켜진다.
  window.scrollTo({ top, behavior: immediate ? "instant" : "auto" });
}

/**
 * 휠로 움직이던 화면을 붙잡아 그 자리로 데려간다. 끝날 때까지 휠을 받지 않는다.
 * 메뉴로 이동 중이거나 휠이 아닌 스크롤이면 목적지를 가로채지 않는다.
 */
export function glideTo(target: number | string) {
  if (lenis?.isScrolling !== "smooth" || lenis.userData.requested) return;
  held = lenis.direction;
  lastWheel = performance.now();
  lenis.scrollTo(target, { lock: true, duration: 1.2, easing: glide });
}

/** 트랙패드는 손을 뗀 뒤에도, 마우스는 한 칸씩 휠이 이어진다. 이만큼 끊겨야 새로 민 것으로 본다. */
const WHEEL_GAP_MS = 260;
/** 붙잡은 휠의 방향. 0 이면 붙잡지 않는다. */
let held = 0;
let lastWheel = 0;

/** 도착한 뒤 남은 관성이 화면을 더 밀지 않게 버린다. false 면 Lenis 가 무시한다. */
function acceptWheel({ event }: { event: Event }) {
  if (!held || !(event instanceof WheelEvent) || event.ctrlKey) return true;
  // 처리 시각이 아니라 발생 시각으로 재야 화면이 버벅여도 끊긴 것으로 보지 않는다.
  const released =
    event.timeStamp - lastWheel > WHEEL_GAP_MS || event.deltaY * held < 0;
  lastWheel = event.timeStamp;
  if (released && !lenis?.isLocked) {
    held = 0;
    return true;
  }
  if (event.cancelable) event.preventDefault();
  return false;
}

const glide = (t: number) => 1 - Math.pow(1 - t, 3);

/** 휠을 멈춘 자리에서 이만큼(화면 높이 대비) 앞에 섹션이 있으면 마저 데려간다. */
const SETTLE_WITHIN = 0.35;
const SETTLE_MS = 160;

function settle(direction: number) {
  if (!lenis || lenis.isLocked || lenis.userData.requested) return;
  const from = lenis.targetScroll;
  const { limit } = lenis;
  const padding = parseFloat(
    getComputedStyle(document.documentElement).scrollPaddingTop,
  );
  // 가던 방향만 본다. 반대로 당기면 조금씩 내려 읽을 수 없다.
  const next = [...document.querySelectorAll("#about, main > section[id]")]
    .map((el) =>
      Math.min(
        el.getBoundingClientRect().top + scrollY - (padding || 0),
        limit,
      ),
    )
    .map((top) => ({ top, ahead: (top - from) * direction }))
    .filter(({ ahead }) => ahead > 1 && ahead < innerHeight * SETTLE_WITHIN)
    .sort((a, b) => a.ahead - b.ahead)[0];
  if (next) lenis.scrollTo(next.top, { duration: 1, easing: glide });
}

function onAnchorClick(e: MouseEvent) {
  // 키보드(detail 0)는 브라우저에 맡겨야 초점이 대상 위치로 따라간다.
  if (!lenis || e.defaultPrevented || e.button !== 0 || e.detail === 0) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

  const link = (e.target as Element).closest?.("a[href]");
  if (!(link instanceof HTMLAnchorElement) || link.matches("[data-mask]"))
    return;
  if (link.target === "_blank" || !link.href.includes("#")) return;

  const url = new URL(link.href);
  if (
    url.origin !== location.origin ||
    url.pathname !== location.pathname ||
    url.search !== location.search
  )
    return;

  const id = decodeURIComponent(url.hash.slice(1));
  const target = id && id !== "top" ? document.getElementById(id) : 0;
  if (target === null) return;

  // capture 단계에서 막아야 next 의 Link 가 따로 스크롤하지 않는다.
  e.preventDefault();
  if (url.hash !== location.hash)
    history.pushState(null, "", url.pathname + url.search + url.hash);
  scrollToTarget(target);
}

export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const root = document.documentElement;
    let frame = 0;
    let settling = 0;

    const raf = (time: number) => {
      lenis?.raf(time);
      frame = requestAnimationFrame(raf);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (lenis && !document.hidden) frame = requestAnimationFrame(raf);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(settling);
      lenis?.destroy();
      lenis = null;
      root.classList.remove("lenis");
    };
    const sync = () => {
      stop();
      if (!media.matches) return;
      lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        virtualScroll: acceptWheel,
      });
      lenis.on("virtual-scroll", ({ deltaY }) => {
        clearTimeout(settling);
        if (deltaY)
          settling = window.setTimeout(settle, SETTLE_MS, Math.sign(deltaY));
      });
      root.classList.add("lenis");
      run();
    };

    sync();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", run);
    document.addEventListener("click", onAnchorClick, true);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", run);
      document.removeEventListener("click", onAnchorClick, true);
      stop();
    };
  }, []);

  // 화면이 바뀌면 남은 관성을 버린다. 그대로 두면 이전 목적지로 계속 간다.
  useEffect(() => {
    lenis?.stop();
    lenis?.start();
    lenis?.resize();
  }, [pathname]);

  return null;
}
