"use client";

import { useEffect, useRef } from "react";
import RunawayTile from "./RunawayTile";
import styles from "./TechDock.module.css";

type Item = { name: string; logo: string };

const MAGNET =
  "(any-pointer: fine) and (prefers-reduced-motion: no-preference)";
/** 커서에서 이만큼(px) 떨어지면 효과가 약 60%로 준다. */
const SIGMA = 135;

export default function TechDock({ items }: { items: readonly Item[] }) {
  const list = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const pointerX = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // 도망 중인 타일은 빈자리라 건드리지 않는다.
  const plates = () =>
    list.current?.querySelectorAll<HTMLElement>(
      "[data-tile-plate]:not([data-escaped])",
    ) ?? [];

  const magnify = () => {
    frame.current = 0;
    plates().forEach((plate) => {
      // 칸은 움직이지 않으므로 중심 좌표가 흔들리지 않는다.
      const rect = (
        plate.closest("[data-tile-slot]") ?? plate.parentElement!
      ).getBoundingClientRect();
      const d = pointerX.current - (rect.left + rect.width / 2);
      const k = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
      plate.style.transform = `translateY(${-10 * k}px) scale(${1 + 0.18 * k})`;
    });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || !window.matchMedia(MAGNET).matches) return;
    pointerX.current = e.clientX;
    frame.current ||= requestAnimationFrame(magnify);
  };

  const onPointerLeave = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    plates().forEach((plate) => plate.style.removeProperty("transform"));
  };

  return (
    <ul
      ref={list}
      className={styles.list}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {items.map((item) => (
        <li key={item.name} className={styles.item}>
          <RunawayTile name={item.name} logo={item.logo} />
          <span className={styles.name}>{item.name}</span>
        </li>
      ))}
    </ul>
  );
}
