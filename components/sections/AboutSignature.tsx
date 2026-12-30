"use client";

import { useEffect, useRef, useState } from "react";
import {
  computeStrokeTimings,
  SIGNATURE,
} from "@/components/IntroReveal/signaturePaths";
import styles from "./About.module.css";

const { strokes } = computeStrokeTimings(SIGNATURE);

/** 보이기 시작한 뒤 첫 획까지. HeroScrollStage 의 opacity 0.9s(지연 0.45s)에서 글자가 또렷해지는 때다. */
const LEAD_MS = 700;

/**
 * 문장 옆의 서명. 화면에 들어오면 획 순서대로 한 번 써 내려간다.
 * data-phase 가 없거나 done 이면 다 쓴 모양이다. SSR 과 모션 감소도 같다.
 */
export default function AboutSignature() {
  const ref = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState<"wait" | "draw" | "done" | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // 히어로가 보이는 동안 About 은 화면 아래로 비켜 있어 교차만 보면 된다.
    // 무대의 data-phase 는 낮은 화면에서 계속 hero 라 기준으로 쓸 수 없다.
    const observer = new IntersectionObserver(
      (entries) => {
        const next = entries[entries.length - 1].isIntersecting
          ? "draw"
          : "wait";
        // 다 쓰기 전에 벗어나면 다음에 처음부터 쓴다.
        setPhase((now) => (now === "done" ? now : next));
      },
      { rootMargin: "0px 0px -16% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      setPhase(null);
    };
  }, []);

  return (
    <svg
      ref={ref}
      className={styles.signature}
      data-phase={phase ?? undefined}
      viewBox={SIGNATURE.viewBox}
      strokeWidth={SIGNATURE.strokeWidth}
      fill="none"
      aria-hidden="true"
    >
      {/* 굵기는 svg 에서 물려받아야 모바일의 stroke-width 가 듣는다. */}
      {strokes.map(({ d, delayMs, durationMs }, i) => (
        <path
          key={d}
          d={d}
          pathLength={1}
          style={
            {
              "--delay": `${LEAD_MS + delayMs}ms`,
              "--duration": `${durationMs}ms`,
            } as React.CSSProperties
          }
          onAnimationEnd={
            i === strokes.length - 1 ? () => setPhase("done") : undefined
          }
        />
      ))}
    </svg>
  );
}
