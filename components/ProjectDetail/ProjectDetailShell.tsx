"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";
import styles from "./ProjectDetailShell.module.css";

type Sibling = { slug: string; name: string };

type Props = {
  prev: Sibling;
  next: Sibling;
  prevLabel: string;
  nextLabel: string;
};

/** 시트 양옆으로 살짝 보이는 이전·다음 카드 */
export default function ProjectDetailShell({
  prev,
  next,
  prevLabel,
  nextLabel,
}: Props) {
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    router.prefetch(`/${locale}/projects/${prev.slug}`);
    router.prefetch(`/${locale}/projects/${next.slug}`);
  }, [router, locale, prev.slug, next.slug]);

  const sides = [
    ["prev", prev, prevLabel, styles.peekPrev, styles.peekLinkPrev],
    ["next", next, nextLabel, styles.peekNext, styles.peekLinkNext],
  ] as const;

  return (
    <div className={styles.peekStage} data-peek-stage>
      {sides.map(([side, project, label, peek, link]) => (
        <div
          key={side}
          className={`${styles.peek} ${peek}`}
          data-peek={side}
          data-peek-slug={project.slug}
        >
          <Link
            href={`/projects/${project.slug}`}
            className={`${styles.peekLink} ${link}`}
            data-project-switch={side}
            aria-label={`${label}: ${project.name}`}
          />
        </div>
      ))}
    </div>
  );
}

const RADIUS = 11;
const LENGTH = 2 * Math.PI * RADIUS;
const pad = (n: number) => String(n).padStart(2, "0");

/** 시트를 읽은 만큼 차는 링. 누르면 맨 위로 간다. */
export function ScrollProgressRing({
  currentIndex,
  total,
  topLabel,
}: {
  currentIndex: number;
  total: number;
  topLabel: string;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const circleRef = useRef<SVGCircleElement>(null);
  const scroller = () =>
    buttonRef.current?.closest<HTMLElement>("[data-panel-content]");

  useEffect(() => {
    const content = scroller();
    if (!content) return;
    // 매 스크롤마다 렌더하지 않고 DOM 만 고친다.
    const update = () => {
      const max = content.scrollHeight - content.clientHeight;
      const progress = max > 0 ? Math.min(content.scrollTop / max, 1) : 0;
      if (circleRef.current)
        circleRef.current.style.strokeDashoffset = String(
          LENGTH * (1 - progress),
        );
    };
    const observer = new ResizeObserver(update);
    observer.observe(content);
    if (content.firstElementChild) observer.observe(content.firstElementChild);
    content.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      content.removeEventListener("scroll", update);
    };
  }, []);

  const toTop = () => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller()?.scrollTo({ top: 0, behavior: still ? "instant" : "smooth" });
  };

  const count = `${pad(currentIndex + 1)} / ${pad(total)}`;

  return (
    <button
      ref={buttonRef}
      type="button"
      className={styles.ring}
      onClick={toTop}
      aria-label={`${topLabel} (${count})`}
    >
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle className={styles.track} cx="13" cy="13" r={RADIUS} />
        <circle
          ref={circleRef}
          className={styles.value}
          cx="13"
          cy="13"
          r={RADIUS}
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH}
        />
      </svg>
      <span>{count}</span>
    </button>
  );
}
