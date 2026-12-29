"use client";

import { useEffect, useRef } from "react";
import styles from "./Sequence.module.css";

type Props = React.HTMLAttributes<HTMLElement> & {
  as?: "div" | "section" | "article" | "li" | "h2" | "p" | "dl" | "ol";
  /** 단계 사이 간격(ms) */
  gap?: number;
  /** 위쪽이 화면 아래에서 이만큼(%) 올라오면 시작한다. 키 큰 블록은 40 */
  start?: number;
  "data-step"?: 1;
};

/**
 * 화면에 들어오면 안쪽의 `data-step` 을 1 → 2 → 3 순서로 한 번 보여 준다.
 * 처음부터 보이는 것은 숨기지 않으며, `data-seq` 가 없으면 다 보인 상태다. 겹쳐 쓰지 않는다.
 */
export default function Sequence({
  as = "div",
  gap = 120,
  start = 12,
  className,
  style,
  ...rest
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;

    const stop = () => {
      entering.disconnect();
      whole.disconnect();
    };
    const play = () => {
      stop();
      el.dataset.seq = "play";
      const running = el.getAnimations({ subtree: true });
      void Promise.allSettled(running.map((a) => a.finished)).then(() => {
        if (!gone) delete el.dataset.seq;
      });
    };

    // root 를 비워도 안쪽 스크롤(상세 패널)에서 잘린 만큼 계산된다.
    const entering = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (el.dataset.seq) {
          if (entry.isIntersecting) play();
          return;
        }
        // 이미 보이거나 지나온 것을 숨기면 깜빡인다. 아래에 있는 것만 기다리게 한다.
        if (entry.boundingClientRect.top < window.innerHeight) return stop();
        el.dataset.seq = "wait";
        whole.observe(el);
      },
      { rootMargin: `0px 0px -${start}% 0px` },
    );
    // 맨 아래의 짧은 블록은 시작 선까지 못 올라온다. 다 보이면 시작한다.
    const whole = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].intersectionRatio >= 0.98) play();
      },
      { threshold: 0.98 },
    );
    entering.observe(el);
    return () => {
      gone = true;
      stop();
      delete el.dataset.seq;
    };
  }, [start]);

  // 태그마다 ref 타입이 달라 하나로 좁힌다.
  const Tag = as as "div";
  return (
    <Tag
      {...rest}
      ref={ref as React.Ref<HTMLDivElement>}
      className={className ? `${styles.seq} ${className}` : styles.seq}
      style={{ ...style, "--seq-gap": `${gap}ms` } as React.CSSProperties}
    />
  );
}
