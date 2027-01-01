"use client";

import { useEffect, useSyncExternalStore } from "react";
import { glideTo, scrollToTarget } from "@/components/motion/SmoothScroll";
import styles from "./HeroScrollStage.module.css";

/** 겹치지 않고 위아래로 흘려보내는 환경. module.css 의 @media 와 같아야 한다. */
const FLOW =
  "(prefers-reduced-motion: reduce), (max-width: 767px), (max-width: 1023px) and (max-height: 599px), (max-width: 1023px) and (pointer: coarse)";

/** 맨 위나 멈춤 자리에서 화면 높이의 이만큼 벗어나면 바뀐다. */
const SWAP_AT = 0.04;

/** 아래에서 올라올 때 About 을 이만큼 앞두면 거기서 멈추게 데려간다. */
const CATCH_AT = 0.3;

/**
 * 바뀐 뒤 멈춰 설 scrollY. 헤더의 About 링크가 가는 자리와 같다.
 * runway 는 svh 라 주소창에 따라 변하는 innerHeight 비율로는 구할 수 없다.
 */
function restTop() {
  const anchor = document.getElementById("about");
  // 다른 화면에서 돌아온 첫 렌더에는 아직 없다. 0 이면 맨 위에서도 About 이 남는다.
  if (!anchor) return window.innerHeight;
  const { scrollPaddingTop } = getComputedStyle(document.documentElement);
  return (
    anchor.getBoundingClientRect().top +
    window.scrollY -
    (parseFloat(scrollPaddingTop) || 0)
  );
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(FLOW);
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
    media.removeEventListener("change", onChange);
  };
}

let last = 0;
let about = false;
let wasFlow = false;

/** 내려갈 때와 올라갈 때의 기준이 달라 경계에서 깜빡이지 않는다. */
function swapped() {
  const y = window.scrollY;
  const slack = window.innerHeight * SWAP_AT;
  if (window.matchMedia(FLOW).matches) {
    wasFlow = true;
    about = false;
    last = y;
    return false;
  }
  if (wasFlow) {
    wasFlow = false;
    about = y >= restTop() - slack;
    last = y;
    return about;
  }
  if (y > last) about ||= y > slack;
  else if (y < last) about &&= y > restTop() - slack;
  last = y;
  return about;
}

/**
 * 히어로와 About 을 같은 자리에 겹쳐 두고, 스크롤을 시작하면 화면은 그대로인 채
 * 둘을 바꾼다. 모양은 CSS transition 이 맡아 스크롤마다 다시 그리지 않는다.
 */
export default function HeroScrollStage({
  hero,
  about,
}: {
  hero: React.ReactNode;
  about: React.ReactNode;
}) {
  const isAbout = useSyncExternalStore(subscribe, swapped, () => false);

  // 바뀌는 동안은 스크롤을 붙잡아 About 을 지나치지 않게 한다.
  useEffect(() => {
    if (window.matchMedia(FLOW).matches) return;
    const y = window.scrollY;
    if (isAbout ? y < restTop() : y > 0) glideTo(isAbout ? "#about" : 0);
  }, [isAbout]);

  // 아래 섹션에서 세게 올려도 About 을 건너뛰어 히어로까지 가지 않게 한다.
  useEffect(() => {
    let from = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (window.matchMedia(FLOW).matches) {
        from = y;
        return;
      }
      if (y < from) {
        const edge = restTop() + window.innerHeight * CATCH_AT;
        if (from > edge && y <= edge) glideTo("#about");
      }
      from = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // 손가락 스크롤은 관성이 길어 About 을 지나친다. FLOW 가 아닌 환경에서
  // 히어로를 미는 동안만 스냅을 걸고 멈추면 푼다. FLOW 에서는 아예 등록하지 않는다.
  useEffect(() => {
    const { style } = document.documentElement;
    const media = window.matchMedia(FLOW);
    let quiet = 0;
    const release = () => {
      clearTimeout(quiet);
      style.scrollSnapType = "";
    };
    const onScroll = () => {
      if (!style.scrollSnapType) return;
      clearTimeout(quiet);
      quiet = window.setTimeout(release, 200);
    };
    const onTouchMove = () => {
      if (media.matches) {
        release();
        return;
      }
      // 멈춤 자리부터는 걸지 않아야 아래 섹션으로 내려간다.
      if (window.scrollY < restTop() - 1) style.scrollSnapType = "y mandatory";
      onScroll();
    };
    const sync = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchmove", onTouchMove);
      release();
      if (media.matches) return;
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: true });
    };
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchmove", onTouchMove);
      release();
    };
  }, []);

  return (
    <div
      id="home"
      className={styles.stage}
      data-phase={isAbout ? "about" : "hero"}
    >
      <div
        className={styles.hero}
        onFocus={(e) => {
          // 키보드로 사라진 히어로의 링크에 닿으면 다시 보여 준다.
          if (isAbout && e.target.matches(":focus-visible")) scrollToTarget(0);
        }}
      >
        {hero}
      </div>
      <div className={styles.aboutColumn}>
        {/* 붙어 있는 요소는 앵커 위치를 계산할 수 없어 자리를 따로 표시한다. */}
        <div id="about" className={styles.anchor} />
        <div className={styles.about}>{about}</div>
      </div>
    </div>
  );
}
