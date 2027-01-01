"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import styles from "./ProjectList.module.css";

/** 누르는 자리(44px)가 아니라 보이는 원(.slideIcon, 32px) 기준으로 시작점을 잡는다. */
function setSlideOrigin(e: React.PointerEvent<HTMLButtonElement>) {
  const icon = e.currentTarget.firstElementChild as HTMLElement | null;
  if (!icon) return;
  const rect = icon.getBoundingClientRect();
  const x = Math.min(rect.width, Math.max(0, e.clientX - rect.left));
  const y = Math.min(rect.height, Math.max(0, e.clientY - rect.top));
  icon.style.setProperty("--x", `${x}px`);
  icon.style.setProperty("--y", `${y}px`);
}

export type ThumbSlide = {
  src: string;
  alt: string;
  isThumb?: boolean;
  portrait?: boolean;
};

type Props = {
  slug: string;
  slides: ThumbSlide[];
  prevLabel: string;
  nextLabel: string;
};

/**
 * PageMask 가 이 자리와 첫 번째 img 의 비율을 재서 상세를 열고 닫는다.
 * slides[0] 은 항상 16:9 썸네일이어야 한다.
 */
export default function ProjectThumbSlider({
  slug,
  slides,
  prevLabel,
  nextLabel,
}: Props) {
  // 끝에서 되감지 않게 위치는 계속 늘리고, 보이는 장은 나머지로 구한다.
  const [position, setPosition] = useState(0);
  const count = slides.length;
  const index = position % count;
  const nextRef = useRef<HTMLButtonElement>(null);

  const move = (e: React.MouseEvent, step: number) => {
    e.preventDefault();
    e.stopPropagation();
    // 0번에서는 prev 가 사라지므로 키보드 포커스를 next 로 넘긴다.
    if (
      index + step === 0 &&
      step < 0 &&
      document.activeElement === e.currentTarget
    )
      nextRef.current?.focus();
    setPosition(position + step);
  };

  return (
    <div
      className={styles.visual}
      data-card-slug={slug}
      data-slide-index={index}
    >
      <div
        className={styles.track}
        style={{ transform: `translateX(-${position * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.src}
            className={`${styles.slide} ${slide.portrait ? styles.portraitSlide : ""}`}
            // 지금 위치에서 가까운 바퀴로 옮겨 마지막 장 오른쪽에 첫 장이 이어진다.
            style={{
              transform: `translateX(${Math.round((position - i) / count) * count * 100}%)`,
            }}
            aria-hidden={i !== index}
          >
            {/* 원본 그대로 내보낸다. 글자가 든 화면은 다시 압축하면 흐려진다. */}
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              unoptimized
              draggable={false}
              // 잘려 있는 다음 장을 미리 받아 넘길 때 비어 보이지 않게 한다.
              loading={i === index + 1 ? "eager" : "lazy"}
              className={
                slide.isThumb
                  ? styles.thumbImg
                  : slide.portrait
                    ? styles.uiImgPortrait
                    : styles.uiImg
              }
            />
          </div>
        ))}
      </div>
      {index > 0 && (
        <button
          type="button"
          className={styles.slideButton}
          aria-label={prevLabel}
          data-slide-control="prev"
          onClick={(e) => move(e, -1)}
          onPointerEnter={setSlideOrigin}
          onPointerLeave={setSlideOrigin}
        >
          <span className={styles.slideIcon}>
            <ArrowLeft size={14} aria-hidden="true" />
          </span>
        </button>
      )}
      <button
        ref={nextRef}
        type="button"
        className={styles.slideButton}
        aria-label={nextLabel}
        data-slide-control="next"
        onClick={(e) => move(e, 1)}
        onPointerEnter={setSlideOrigin}
        onPointerLeave={setSlideOrigin}
      >
        <span className={styles.slideIcon}>
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
