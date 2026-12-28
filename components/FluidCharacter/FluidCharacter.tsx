"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useFluidCharacter } from "./useFluidCharacter";
import styles from "./FluidCharacter.module.css";

export type FluidCharacterProps = {
  /** 매트 베이스 3D 피규어 PNG 경로 (basePath 포함) */
  baseSrc: string;
  /** 4색 유광 물감 버전 PNG 경로 (basePath 포함) */
  paintSrc: string;
  /** 2.5D 패럴랙스 깊이맵 PNG 경로 (basePath 포함) */
  depthSrc: string;
  /** 접근성 대체 텍스트 */
  alt: string;
  className?: string;
};

export default function FluidCharacter({
  baseSrc,
  paintSrc,
  depthSrc,
  alt,
  className,
}: FluidCharacterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [revealed, setRevealed] = useState(false);
  const { mode, toggleWash } = useFluidCharacter(
    containerRef,
    canvasRef,
    { baseSrc, paintSrc, depthSrc },
    setRevealed,
  );
  const interactive = mode === "webgl";

  return (
    <div
      ref={containerRef}
      className={className ? `${styles.stage} ${className}` : styles.stage}
      data-mode={mode}
      // 폴백에서는 아래 <button> 만 쓴다(중첩 버튼 금지).
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? alt : undefined}
      aria-pressed={interactive ? revealed : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              if (!e.repeat) toggleWash();
            }
          : undefined
      }
      // 마우스·터치 클릭은 pointerup 에서 처리한다. detail 0 은 보조기기의 클릭이다.
      onClick={interactive ? (e) => e.detail === 0 && toggleWash() : undefined}
    >
      {/* 그림자는 이 래퍼 한 곳에만 건다. 레이어마다 걸면 전환 중에 겹쳐 짙어진다. */}
      <div className={styles.media}>
        <Image
          className={styles.base}
          src={baseSrc}
          alt={alt}
          width={1024}
          height={1024}
          preload
          draggable={false}
        />
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {mode === "fallback" ? (
          // WebGL 없이도 키보드·탭으로 물감 버전을 볼 수 있게 한다.
          <button
            type="button"
            className={styles.toggle}
            aria-label={alt}
            aria-pressed={revealed}
            onClick={() => setRevealed((v) => !v)}
          >
            <Image
              className={styles.paint}
              src={paintSrc}
              alt=""
              width={1024}
              height={1024}
              loading="eager"
              draggable={false}
            />
          </button>
        ) : null}
      </div>
    </div>
  );
}
