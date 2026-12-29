"use client";

import { useEffect, useRef, useState } from "react";

type Props = { value: string; durationMs?: number; className?: string };

const hidden: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

/** 화면에 들어오면 value 의 첫 숫자를 0 부터 센다. 앞뒤 글자는 그대로 둔다. */
export default function CountUp({
  value,
  durationMs = 1500,
  className,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  // null 이면 value 를 그대로 보여 준다. SSR 과 다 센 뒤의 상태다.
  const [counting, setCounting] = useState<string | null>(null);

  useEffect(() => {
    const match = value.match(/\d+(\.\d+)?/);
    const node = ref.current;
    if (!match || !node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const goal = Number(match[0]);
    const decimals = match[1] ? match[1].length - 1 : 0;
    const at = (n: number) => value.replace(match[0], n.toFixed(decimals));
    let frame = 0;
    let timer = 0;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.4) {
          setCounting(at(0));
          return;
        }
        observer.disconnect();
        setCounting(at(0));
        timer = window.setTimeout(() => {
          let start = 0;
          const tick = (time: number) => {
            start ||= time;
            const t = Math.min(1, (time - start) / durationMs);
            setCounting(t < 1 ? at(goal * (1 - (1 - t) ** 2.4)) : null);
            if (t < 1) frame = requestAnimationFrame(tick);
          };
          frame = requestAnimationFrame(tick);
        }, 160);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      setCounting(null);
    };
  }, [value, durationMs]);

  return (
    <span
      ref={ref}
      className={className}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {counting === null ? (
        value
      ) : (
        <>
          <span aria-hidden="true">{counting}</span>
          {/* 세는 도중의 숫자를 스크린리더가 읽지 않게 한다. */}
          <span style={hidden}>{value}</span>
        </>
      )}
    </span>
  );
}
