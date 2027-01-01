"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { projects } from "@/content/projects";
import { basePath } from "@/content/site";
import styles from "./CursorLogo.module.css";

const QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";
/** 포인터에서 띄우는 거리와, 화면 끝에서 잘리지 않게 남기는 폭(px) */
const OFFSET = 16;
const EDGE = 64;

/** `data-cursor-logo` 행을 가리키면 그 앱의 로고가 커서를 따라온다. 홈에 하나만 둔다. */
export default function CursorLogo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const media = window.matchMedia(QUERY);
    let frame = 0;
    let [x, y, toX, toY] = [0, 0, 0, 0];

    const draw = () => {
      x += (toX - x) * 0.2;
      y += (toY - y) * 0.2;
      box.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const moving = Math.abs(toX - x) + Math.abs(toY - y) > 0.3;
      frame = moving ? requestAnimationFrame(draw) : 0;
    };
    const hide = () => {
      delete box.dataset.show;
    };
    const follow = (e: PointerEvent) => {
      const row =
        media.matches &&
        e.pointerType === "mouse" &&
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-cursor-logo]")
          : null;
      // 순서대로 공개하는 중인 행은 아직 반응하지 않는다.
      if (!row || row.closest("[data-seq]")) return hide();
      toX = Math.min(e.clientX + OFFSET, innerWidth - EDGE);
      toY = Math.min(e.clientY + OFFSET, innerHeight - EDGE);
      if (!box.dataset.show) [x, y] = [toX, toY];
      box.dataset.show = row.dataset.cursorLogo;
      frame ||= requestAnimationFrame(draw);
    };

    const root = document.documentElement;
    const done = new AbortController();
    const { signal } = done;
    document.addEventListener("pointermove", follow, { passive: true, signal });
    // 휠로 행이 바뀌면 move 없이 over 만 온다.
    document.addEventListener("pointerover", follow, { passive: true, signal });
    document.addEventListener("pointerdown", hide, { signal });
    root.addEventListener("pointerleave", hide, { signal });
    return () => {
      done.abort();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className={styles.box} aria-hidden="true">
      {projects.map(({ slug }) => (
        <Image
          key={slug}
          data-slug={slug}
          src={`${basePath}/images/projects/${slug}/logo.webp`}
          alt=""
          width={48}
          height={48}
          unoptimized
        />
      ))}
    </div>
  );
}
