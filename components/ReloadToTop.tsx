"use client";

import { useEffect } from "react";
import { scrollToTarget } from "@/components/motion/SmoothScroll";

/** 새로고침하면 이전 위치나 #앵커가 아니라 맨 위에서 시작한다. */
export default function ReloadToTop() {
  useEffect(() => {
    const [entry] = performance.getEntriesByType("navigation");
    if ((entry as PerformanceNavigationTiming)?.type === "reload") {
      const { pathname, search } = location;
      history.replaceState(history.state, "", pathname + search);
      scrollToTarget(0, { immediate: true });
    }

    // 문서를 떠날 때만 manual 이어야 한다. 늘 켜 두면 뒤로가기 위치를 잃는다.
    history.scrollRestoration = "auto";
    const leave = () => (history.scrollRestoration = "manual");
    const show = () => (history.scrollRestoration = "auto");
    addEventListener("pagehide", leave);
    addEventListener("pageshow", show);
    return () => {
      removeEventListener("pagehide", leave);
      removeEventListener("pageshow", show);
    };
  }, []);

  return null;
}
