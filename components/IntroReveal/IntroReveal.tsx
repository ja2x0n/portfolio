"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { INTRO_STORAGE_KEY } from "./introInitScript";
import { computeStrokeTimings, SIGNATURE } from "./signaturePaths";
import styles from "./IntroReveal.module.css";

const { strokes, totalDrawMs } = computeStrokeTimings(SIGNATURE);

/** 빈 커튼에서 첫 획이 시작되기 전의 호흡. */
const START_DELAY_MS = 220;
/** 필기 완료 뒤 커튼이 올라가기 시작하는 시점. */
const SWEEP_START_MS = START_DELAY_MS + totalDrawMs + SIGNATURE.holdAfterDrawMs;
/** 커튼이 올라가기 시작하며 히어로가 등장을 시작하는 시점. */
const REVEAL_MS = SWEEP_START_MS + 130;
/** CSS transform transition 시간과 맞춘다. */
const SWEEP_MS = 620;
/** 스위프가 끝난 뒤. */
const DONE_MS = SWEEP_START_MS + SWEEP_MS + 40;
/** 위 타이머가 밀려도 화면이 막히지 않게 한다. */
const SAFETY_MS = DONE_MS + 1200;

/**
 * 세션 첫 진입에만 보이는 필기체 사인 커튼. 표시 여부는 CSS 가 `html[data-intro]` 로 정한다.
 * 상태: pending → revealing → done. 재방문·모션 감소에서는 속성이 없다.
 */
export default function IntroReveal() {
  const [phase, setPhase] = useState<"idle" | "drawing" | "sweeping" | "done">(
    "idle",
  );

  useEffect(() => {
    const root = document.documentElement;
    // Strict Mode 재마운트에도 이어지도록 ref 가 아닌 dataset 으로 판단한다.
    const state = root.dataset.intro;
    if (state !== "pending" && state !== "revealing") return;

    const finish = () => {
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
      } catch {}
      root.dataset.intro = "done";
      setPhase("done");
    };
    const timers: ReturnType<typeof setTimeout>[] = [];
    let secondFrame = 0;
    // 커튼이 한 번 그려진 뒤에 CSS 필기 시계와 JS 스위프 시계를 함께 시작한다.
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        setPhase("drawing");
        timers.push(
          setTimeout(() => setPhase("sweeping"), SWEEP_START_MS),
          setTimeout(() => {
            if (root.dataset.intro === "pending")
              root.dataset.intro = "revealing";
          }, REVEAL_MS),
          setTimeout(finish, DONE_MS),
          setTimeout(finish, SAFETY_MS),
        );
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div
      className={styles.curtain}
      data-phase={phase}
      data-started={phase !== "idle"}
      data-sweeping={phase === "sweeping"}
      aria-hidden="true"
    >
      <svg
        className={styles.signature}
        viewBox={SIGNATURE.viewBox}
        fill="none"
        aria-hidden="true"
      >
        {strokes.map((stroke, index) => (
          <path
            key={index}
            className={styles.stroke}
            d={stroke.d}
            pathLength={1}
            strokeWidth={stroke.strokeWidth}
            style={
              {
                "--delay": `${START_DELAY_MS + stroke.delayMs}ms`,
                "--duration": `${stroke.durationMs}ms`,
              } as CSSProperties
            }
          />
        ))}
      </svg>
      <svg
        className={styles.wave}
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
      >
        <path d="M0,0 L1440,0 L1440,28 Q720,120 0,28 Z" />
        <path
          className={styles.waveEdge}
          d="M0,28 Q720,120 1440,28"
          fill="none"
        />
      </svg>
    </div>
  );
}
