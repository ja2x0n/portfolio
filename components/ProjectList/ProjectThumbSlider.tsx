"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { setPointerOrigin } from "@/components/pointerOrigin";
import styles from "./ProjectList.module.css";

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
  const [index, setIndex] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  const move = (e: React.MouseEvent, step: number) => {
    e.preventDefault();
    e.stopPropagation();
    const to = (index + step + slides.length) % slides.length;
    // 0번에서는 prev 가 사라지므로 키보드 포커스를 next 로 넘긴다.
    if (to === 0 && step < 0 && document.activeElement === e.currentTarget)
      nextRef.current?.focus();
    setIndex(to);
  };

  return (
    <div
      className={styles.visual}
      data-card-slug={slug}
      data-slide-index={index}
    >
      <div
        className={styles.track}
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.src}
            className={`${styles.slide} ${slide.portrait ? styles.portraitSlide : ""}`}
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
          onPointerEnter={setPointerOrigin}
          onPointerLeave={setPointerOrigin}
        >
          <ArrowLeft size={16} aria-hidden="true" />
        </button>
      )}
      <button
        ref={nextRef}
        type="button"
        className={styles.slideButton}
        aria-label={nextLabel}
        data-slide-control="next"
        onClick={(e) => move(e, 1)}
        onPointerEnter={setPointerOrigin}
        onPointerLeave={setPointerOrigin}
      >
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
