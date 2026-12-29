"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import styles from "./TechDock.module.css";

type Item = { name: string; logo: string };

const MAGNET = "(pointer: fine) and (prefers-reduced-motion: no-preference)";
/** 커서에서 이만큼(px) 떨어지면 효과가 약 60%로 준다. */
const SIGMA = 135;

export default function TechDock({ items }: { items: readonly Item[] }) {
  const list = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const pointerX = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const plates = () =>
    list.current?.querySelectorAll<HTMLElement>(`.${styles.plate}`) ?? [];

  const magnify = () => {
    frame.current = 0;
    plates().forEach((plate) => {
      // 항목(li)은 움직이지 않으므로 중심 좌표가 흔들리지 않는다.
      const rect = plate.parentElement!.getBoundingClientRect();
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
          <span className={styles.plate}>
            <Image
              className={styles.logo}
              src={item.logo}
              alt=""
              width={80}
              height={80}
            />
          </span>
          <span className={styles.name}>{item.name}</span>
        </li>
      ))}
    </ul>
  );
}
