"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RUN_MS,
  runawayPose,
  runDirection,
  STROKE,
  SWEAT_PATH,
} from "./runawayPose";
import styles from "./RunawayTile.module.css";

export type RunawayTileProps = { name: string; logo: string };

/** 누르면 팔다리가 돋아 화면 밖으로 도망갔다가 제자리로 돌아오는 로고 타일. */
export default function RunawayTile({ name, logo }: RunawayTileProps) {
  const plate = useRef<HTMLButtonElement>(null);
  const runner = useRef<HTMLDivElement>(null);
  // 누른 순간의 자리와 크기. null 이면 제자리에 있다.
  const [from, setFrom] = useState<DOMRect | null>(null);

  const run = () => {
    const node = plate.current;
    if (!node || from) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setFrom(node.getBoundingClientRect());
    // 커서로 커진 모양을 지워야 이후에 재는 자리가 원래 자리다.
    node.style.removeProperty("transform");
  };

  // 첫 자세를 페인트 전에 잡아야 왼쪽 위에서 깜빡이지 않는다.
  useLayoutEffect(() => {
    const slot = plate.current;
    const body = runner.current;
    if (!from || !slot || !body) return;

    const rig = body.querySelector<SVGGElement>("[data-rig]")!;
    const sweatGroup = body.querySelector<SVGGElement>("[data-sweat-group]")!;
    const limbs = rig.querySelectorAll("path");
    const sweats = sweatGroup.querySelectorAll("path");
    // innerWidth 는 스크롤바를 포함해 빼꼼하는 폭이 가려진다.
    const viewport = () => document.documentElement.clientWidth;
    const dir = runDirection(slot.getBoundingClientRect(), viewport());

    const draw = (t: number) => {
      const rect = slot.getBoundingClientRect();
      const pose = runawayPose(t, dir, rect, from, viewport());
      body.style.width = `${rect.width}px`;
      body.style.height = `${rect.height}px`;
      body.style.transform = `translate(${pose.left}px, ${pose.top}px) rotate(${pose.lean}deg) scale(${pose.scaleX}, ${pose.scaleY})`;
      // 로고가 뒤집히지 않게 팔다리와 땀방울만 돌아본다.
      const mirror = pose.facing < 0 ? "translate(100 0) scale(-1 1)" : "";
      rig.setAttribute("transform", mirror);
      rig.setAttribute("opacity", pose.grow > 0 ? "1" : "0");
      pose.limbs.forEach((d, i) => limbs[i].setAttribute("d", d));
      sweatGroup.setAttribute("transform", mirror);
      pose.sweats.forEach((s, i) => {
        sweats[i].setAttribute("opacity", s.opacity.toFixed(3));
        if (s.opacity > 0) {
          sweats[i].setAttribute(
            "transform",
            `translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${s.rotate.toFixed(1)}) scale(${s.scale.toFixed(3)})`,
          );
        }
      });
    };

    const finish = () => setFrom(null);
    let start = 0;
    let frame = 0;
    const tick = (now: number) => {
      start ||= now;
      if (now - start >= RUN_MS) return finish();
      draw(now - start);
      frame = requestAnimationFrame(tick);
    };
    draw(0);
    frame = requestAnimationFrame(tick);
    // 탭이 가려져 프레임이 멈춰도 타일이 사라진 채로 남지 않게 한다.
    const safety = window.setTimeout(finish, RUN_MS + 1000);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(safety);
    };
  }, [from]);

  return (
    <>
      {/* 자석 확대의 중심 기준이라 이 슬롯에는 transform 을 걸지 않는다. */}
      <span className={styles.slot} data-tile-slot="">
        <button
          ref={plate}
          type="button"
          className={styles.plate}
          aria-label={name}
          data-tile-plate=""
          data-escaped={from ? "" : undefined}
          onClick={run}
        >
          <Image
            className={styles.logo}
            src={logo}
            alt=""
            width={80}
            height={80}
          />
        </button>
      </span>
      {from &&
        createPortal(
          <div
            className={styles.track}
            aria-hidden="true"
            data-runaway-track={name}
          >
            <div ref={runner} className={styles.runner}>
              <svg
                className={styles.limbs}
                viewBox="0 0 100 100"
                strokeWidth={STROKE}
                fill="none"
              >
                <g data-rig="">
                  <path />
                  <path />
                  <path />
                  <path />
                </g>
                <g data-sweat-group="" className={styles.sweat}>
                  <path d={SWEAT_PATH} opacity="0" />
                  <path d={SWEAT_PATH} opacity="0" />
                </g>
              </svg>
              <span className={styles.plate}>
                <Image
                  className={styles.logo}
                  src={logo}
                  alt=""
                  width={80}
                  height={80}
                  loading="eager"
                  decoding="sync"
                />
              </span>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
