/**
 * 도망가는 타일의 자세 계산. 화면을 건드리지 않는 순수 함수만 둔다.
 * 팔다리 좌표는 타일 한 변을 100 으로 본 값이고, 오른쪽을 보고 달리는 모습이 기준이다.
 */

export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};
export type Point = [x: number, y: number];

export type SweatDropPose = {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  opacity: number;
};

export type RunawayPose = {
  left: number;
  top: number;
  lean: number;
  scaleX: number;
  scaleY: number;
  facing: number;
  grow: number;
  limbs: [string, string, string, string];
  sweats: [SweatDropPose, SweatDropPose];
};

export const RUN_MS = 5000;
/** 팔다리 굵기. 발이 땅에 닿는 높이 계산에도 쓴다. */
export const STROKE = 5.8;
export const SWEAT_PATH =
  "M 0 -5.5 C 2.2 -2.2 3.3 0.2 3.3 2.0 A 3.3 3.3 0 1 1 -3.3 2.0 C -3.3 0.2 -2.2 -2.2 0 -5.5 Z";

/** 각 단계가 끝나는 시각(ms) */
const SPRING = 500;
const DASH = 2100;
const HIDE = 2320;
const PEEK = 3520;
const BACK = 4720;

/** 빼꼼할 때 화면 안에 걸치는 폭(px). 몸을 기울이면 모서리가 5~8px 더 나온다. */
const PEEK_PX = 28;

/** 허벅지·정강이, 위팔·아래팔, 발의 길이 */
const LEG = 25;
const ARM = 20;
const FOOT = 9.5;
/** 다리가 타일 아랫변보다 안쪽에서 시작하는 깊이 */
const HIP_INSET = 5;

const RUN_SWING = 40;
const TROT_SWING = 26;

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const lerp = ([x1, y1]: Point, [x2, y2]: Point, k: number): Point => [
  x1 + (x2 - x1) * k,
  y1 + (y2 - y1) * k,
];
const pt = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** 관절에서 length 만큼 뻗은 끝점. 0도는 아래, 양수는 앞쪽이다. */
function reach([x, y]: Point, degree: number, length: number): Point {
  const a = (degree * Math.PI) / 180;
  return [x + Math.sin(a) * length, y + Math.cos(a) * length];
}

/** 무릎은 뒤로만 굽고, 앞으로 넘어올 때 가장 많이 굽는다. */
function legPath(hip: Point, phase: number, swing: number, grow: number) {
  const thigh = swing * Math.sin(phase);
  const bend = (swing / RUN_SWING) * (16 + 64 * Math.max(0, Math.cos(phase)));
  const shin = thigh - bend;
  const kneeRaw = reach(hip, thigh, LEG * grow);
  const ankle = reach(kneeRaw, shin, LEG * grow);
  const mid = lerp(hip, ankle, 0.5);
  const kneeCtrl = lerp(mid, kneeRaw, 1.35);
  const ankleTop = lerp(kneeCtrl, ankle, 0.82);
  const footAngle = shin + 88 + 10 * Math.max(0, Math.sin(phase));
  const toe = reach(ankle, footAngle, FOOT * grow);
  return `M${pt(hip)} Q${pt(kneeCtrl)} ${pt(ankleTop)} Q${pt(ankle)} ${pt(toe)}`;
}

/** 팔꿈치는 앞으로만 굽는다. rest 는 몸에서 벌린 각도다. */
function armPath(
  shoulder: Point,
  phase: number,
  swing: number,
  rest: number,
  elbow: number,
  grow: number,
) {
  const upper = rest + swing * 0.82 * Math.sin(phase);
  const elbowRaw = reach(shoulder, upper, ARM * grow);
  const hand = reach(elbowRaw, upper + elbow, ARM * grow);
  const mid = lerp(shoulder, hand, 0.5);
  const elbowCtrl = lerp(mid, elbowRaw, 1.35);
  const c1 = lerp(shoulder, elbowCtrl, 0.72);
  const c2 = lerp(hand, elbowCtrl, 0.72);
  return `M${pt(shoulder)} C${pt(c1)} ${pt(c2)} ${pt(hand)}`;
}

const NO_SWEAT: SweatDropPose = {
  x: 0,
  y: 0,
  scale: 0,
  rotate: 0,
  opacity: 0,
};

/** start 부터 dur 동안 포물선으로 튀었다 사라지는 땀방울 하나 */
function arcDrop(
  t: number,
  start: number,
  dur: number,
  x0: number,
  dx: number,
  y0: number,
  vy: number,
  g: number,
  r0: number,
  dr: number,
  scaleBase: number,
): SweatDropPose {
  if (t < start || t > start + dur) return NO_SWEAT;
  const p = (t - start) / dur;
  return {
    x: x0 + dx * p,
    y: y0 + vy * p + g * p * p,
    rotate: r0 + dr * p,
    scale:
      scaleBase * (p < 0.2 ? easeOut(p / 0.2) : 1 - 0.25 * ((p - 0.2) / 0.8)),
    opacity: p < 0.15 ? p / 0.15 : p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1,
  };
}

function sweatPoses(t: number): [SweatDropPose, SweatDropPose] {
  // 첫 방울 자리는 화들짝 → 도망 초반 → 도망 중반 순으로 다시 쓴다.
  return [
    t <= 500
      ? arcDrop(t, 95, 340, -4, -16, 8, -14, 22, -52, 28, 1.0)
      : t <= 1050
        ? arcDrop(t, 640, 340, -5, -18, 10, -10, 20, -60, 24, 0.86)
        : arcDrop(t, 1160, 340, -5, -18, 10, -10, 20, -60, 24, 0.86),
    arcDrop(t, 160, 310, -1, -12, 17, -8, 18, -68, 24, 0.68),
  ];
}

/** 가까운 화면 끝. 왼쪽이면 -1 */
export function runDirection(slot: Box, viewport: number) {
  return slot.left + slot.width / 2 < viewport / 2 ? -1 : 1;
}

/**
 * 시작한 지 t(ms) 된 자세. slot 과 viewport 는 매번 새로 재서 넘기므로
 * 도중에 스크롤하거나 창 크기를 바꿔도 제자리로 돌아온다.
 */
export function runawayPose(
  t: number,
  dir: number,
  slot: Box,
  from: Box,
  viewport: number,
): RunawayPose {
  const size = slot.width;
  // 뒤로 뻗은 팔다리까지 나가도록 타일 반 칸을 더 간다.
  const out =
    dir < 0 ? -slot.left - size * 1.5 : viewport - slot.left + size * 0.5;
  const peek =
    dir < 0 ? PEEK_PX - size - slot.left : viewport - PEEK_PX - slot.left;

  let x = 0;
  let y = 0;
  let scale = 1;
  let squash = 1;
  let stretchX = 1;
  let lean = 0;
  let facing = -dir;
  let grow = 1;
  let phase = 0;
  let swing = 0;
  let spread = 1;
  let hop = 0;
  let armLift = 0;

  if (t < SPRING) {
    // 커서로 커져 있던 모양에서 이어받아, 움츠렸다가 뛰어오르며 팔다리가 자란다.
    const p = t / SPRING;
    const rest = 1 - easeOut(clamp(p / 0.35));
    x = (from.left + from.width / 2 - slot.left - size / 2) * rest;
    y = (from.top + from.height / 2 - slot.top - slot.height / 2) * rest;
    scale = 1 + (from.width / size - 1) * rest;
    facing = dir;
    if (p <= 0.26) {
      const q = p / 0.26;
      squash = 1 - 0.1 * Math.sin(Math.PI * q);
      stretchX = 1 + 0.06 * Math.sin(Math.PI * q);
      lean = -dir * 4 * Math.sin(Math.PI * q);
      grow = 0.18 * easeOut(q);
    } else {
      const u = (p - 0.26) / 0.74;
      hop = 18 * Math.sin(Math.PI * u);
      grow = 0.18 + 0.82 * easeOut(clamp(u / 0.7));
      squash = 1 + 0.05 * Math.sin(Math.PI * u);
      stretchX = 1 - 0.03 * Math.sin(Math.PI * u);
      armLift = 38 * Math.sin(Math.PI * u);
      lean = dir * 6 * easeOut(clamp((u - 0.65) / 0.35));
    }
  } else if (t < DASH) {
    const p = (t - SPRING) / (DASH - SPRING);
    const gone = p ** 1.25;
    // 걸음은 거리에 맞추되, 멀어도 다리가 잔상으로 뭉개지지 않게 묶는다.
    const steps = clamp(Math.abs(out) / (size * 1.05), 3.0, 5.5);
    x = out * gone;
    phase = 2 * Math.PI * steps * gone;
    swing = RUN_SWING * clamp(p / 0.16);
    lean = dir * (6 + 5 * clamp(p / 0.2));
    hop = 8.5 * Math.sin(phase) ** 2 * clamp(p / 0.15);
    facing = dir;
  } else if (t < HIDE) {
    x = out;
    spread = 0;
  } else if (t < PEEK) {
    // 고개를 내밀고 좌우를 천천히 두 번 살핀다.
    const p = (t - HIDE) / (PEEK - HIDE);
    const slide = easeOut(clamp(p / 0.25));
    const baseLean = -dir * 7 * easeOut(clamp(p / 0.38));
    const u = p > 0.25 ? (p - 0.25) / 0.75 : 0;
    const watchLean = p > 0.25 ? -dir * 2.5 * Math.sin(4 * Math.PI * u) : 0;
    const watchShift = p > 0.25 ? -dir * 2.5 * Math.sin(2 * Math.PI * u) : 0;
    x = out + (peek - out) * slide + watchShift;
    lean = baseLean + watchLean;
    spread = 0;
  } else if (t < BACK) {
    const p = (t - PEEK) / (BACK - PEEK);
    const near = 1 - (1 - p) ** 1.45;
    const steps = clamp(Math.abs(peek) / (size * 0.9), 3.0, 5.5);
    x = peek * (1 - near);
    phase = 2 * Math.PI * steps * near;
    swing = TROT_SWING * clamp(Math.min(p / 0.12, (1 - p) / 0.18));
    lean = -dir * 7 * clamp((1 - p) / 0.22);
    spread = clamp(p / 0.2);
    hop = 4 * Math.sin(phase) ** 2 * (swing / TROT_SWING);
  } else {
    const p = clamp((t - BACK) / (RUN_MS - BACK));
    grow = 1 - easeOut(clamp(p / 0.6));
    const u = clamp((p - 0.3) / 0.7);
    squash = 1 - 0.065 * Math.sin(Math.PI * u);
    stretchX = 1 + 0.04 * Math.sin(Math.PI * u);
  }

  // 디딘 발이 슬롯 아래 선에 닿도록 다리 길이만큼 몸을 든다.
  const lift = grow * (LEG * 2 + STROKE / 2 - HIP_INSET) + hop;
  y -= (lift * size) / 100;
  y += ((1 - squash) * slot.height) / 2;

  const elbow = (18 + 52 * clamp(swing / TROT_SWING)) * spread;
  const rest = 35 * spread;
  return {
    left: slot.left + x,
    top: slot.top + y,
    lean,
    scaleX: scale * stretchX,
    scaleY: scale * squash,
    facing,
    grow,
    limbs: [
      legPath([42, 95], phase, swing, grow),
      legPath([58, 95], phase + Math.PI, swing, grow),
      // 같은 쪽 다리와 엇갈려 흔든다.
      armPath([5, 56], phase + Math.PI, swing, -rest - armLift, elbow, grow),
      armPath([95, 56], phase, swing, rest + armLift, elbow, grow),
    ],
    sweats: sweatPoses(t),
  };
}
