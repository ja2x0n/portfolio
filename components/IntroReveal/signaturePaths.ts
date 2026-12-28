export type SignatureStroke = {
  /** SVG path `d` 문자열 (fill="none" 단일 스트로크) */
  d: string;
  /** 전체 필기 시간 중 이 획의 비중 */
  weight: number;
  /** 이전 획 완료 후 펜 이동 쉼(ms) */
  gapMs: number;
  /** 기본 strokeWidth 대비 배율 (기본 1) */
  widthScale?: number;
};

export type SignatureSpec = {
  viewBox: string;
  strokeWidth: number;
  /** 전체 필기 드로잉 시간(ms, 펜 이동 쉼 포함) */
  drawMs: number;
  /** 필기 완료 후 커튼이 올라가기 전 머무는 시간(ms) */
  holdAfterDrawMs: number;
  strokes: SignatureStroke[];
};

export type TimedStroke = {
  d: string;
  delayMs: number;
  durationMs: number;
  strokeWidth: number;
};

/**
 * 실제 `HJW` 사인의 중심선. viewBox 는 원본 이미지(1600×926) 좌표다.
 * `strokes` 는 필기 순서이고, 균일한 마커 굵기로 그린다.
 */
export const SIGNATURE: SignatureSpec = {
  viewBox: "0 0 1600 926",
  strokeWidth: 32,
  drawMs: 1750,
  holdAfterDrawMs: 360,
  // 1~3획의 weight 는 경로 길이라 펜 속도가 같다. 틱은 약 160ms 가 되도록 정했다.
  strokes: [
    // H 첫 획
    {
      d: "M 277.5 350 C 320.5 343 376.8 294.6 406 271 C 477.4 213.2 532.1 166.2 577.5 105.2 C 546.5 153.2 531.8 180.3 494 250 C 431.2 365.8 354.9 526.2 304 637 C 277.2 695.3 248.5 755 228.5 814",
      weight: 1182,
      gapMs: 0,
    },
    // H 높은 루프 → 기둥
    {
      d: "M 228.5 814 C 275.5 715 400 590 493 476 C 517.7 445.8 548 444 584 408 C 608 384 621 355 644.3 325 C 684 280 711 273 723 253 C 737 227 798.7 127.8 808 103 C 824.4 59.1 820.6 44.7 814 45.3 C 792.5 47.3 759.4 94.5 729 147.7 C 699.2 200 643.9 297 628 340.3 C 596 427.3 588.7 423.8 587 428.7 C 574.4 464.6 529.6 566.8 505 638.5 C 488.4 687.1 479.7 719 475.5 752 C 474.3 761 481.7 763 485.7 752",
      weight: 1803,
      gapMs: 45,
    },
    // 가로획(아래 갈고리 포함) → J → W → 큰 아크
    {
      d: "M 44 736 C 95 712 151.4 669.8 252 606 C 315.1 566 417.7 506.9 482.5 476 C 529.4 453.6 600.5 417.6 647.5 413 C 674 410.4 674.9 411.1 683 415 C 689 417.9 688 442 688 427 C 677 406 697.9 400 703 397 C 747.4 371.3 824.9 317.5 840 303.5 C 842.5 301.2 863.7 284.5 876.7 273.5 C 880.7 274.1 852.1 320.3 847 331.5 C 821.2 388.3 777.2 520.5 741 603.5 C 714.4 664.5 667.4 765.8 628 821.5 C 602.1 858.1 576 882.7 559 884 C 531.1 886.1 534.2 845 534 842 C 533 823.8 544.8 786 569 744.8 C 600.1 691.7 653.7 628.2 699.2 589 C 774.9 523.7 786 506.4 789 504 C 845.4 459.5 955 370 984 352 C 987 364 963.4 405 932 492.7 C 920 526.4 890 593 892 621 C 913 604.4 974.1 503.1 1024 444.5 C 1045.3 419.5 1090 361 1097 374 C 1091 417.6 1033 542.5 1033 598.5 C 1070 582 1072 556 1156 466 C 1229 388.1 1301 316.4 1350 264 C 1403.3 206.9 1467.3 134 1468 94 C 1468.7 52 1431.1 41.9 1388.5 40.5 C 1274.6 36.6 1077.3 107.9 930.3 165.7 C 841.3 200.7 732.2 257.5 711 264 C 688 272 660 294 585.6 334 C 535.4 358.7 372.4 454.9 260.7 541 C 106.5 659.8 88.1 681.3 43 735",
      weight: 5599,
      gapMs: 75,
    },
    // 우측 틱
    {
      d: "M 1558 181.5 C 1536 204.5 1462.5 290.1 1437.5 317.5",
      weight: 1005,
      gapMs: 85,
      widthScale: 1.03,
    },
  ],
};

/** 각 획의 비중과 쉼 간격을 바탕으로 순차 delay/duration(ms) 을 계산한다. */
export function computeStrokeTimings(spec: SignatureSpec): {
  strokes: TimedStroke[];
  totalDrawMs: number;
} {
  const totalGapMs = spec.strokes.reduce(
    (sum, stroke) => sum + stroke.gapMs,
    0,
  );
  const availableDrawMs = Math.max(100, spec.drawMs - totalGapMs);
  const totalWeight = spec.strokes.reduce(
    (sum, stroke) => sum + stroke.weight,
    0,
  );

  let cursor = 0;
  const strokes = spec.strokes.map((stroke) => {
    cursor += stroke.gapMs;
    const durationMs = Math.round(
      (availableDrawMs * stroke.weight) / totalWeight,
    );
    const timed: TimedStroke = {
      d: stroke.d,
      delayMs: Math.round(cursor),
      durationMs,
      strokeWidth: Number(
        (spec.strokeWidth * (stroke.widthScale ?? 1)).toFixed(2),
      ),
    };
    cursor += durationMs;
    return timed;
  });

  return { strokes, totalDrawMs: Math.round(cursor) };
}
