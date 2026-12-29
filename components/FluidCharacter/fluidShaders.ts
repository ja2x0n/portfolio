// WebGL2/WebGL1 공용 GLSL ES 1.00. 속도 단위는 UV/초.

/** trail8 은 속도를 0..1 로 담는다. encoded = v / VEL_RANGE + 0.5 */
const VEL_RANGE = "4.0";

const PRECISION = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
`;

/** 상하좌우 이웃 좌표 */
const NEIGHBORS = `
  vec2 l = clamp(vUv - vec2(uTexelSize.x, 0.0), 0.0, 1.0);
  vec2 r = clamp(vUv + vec2(uTexelSize.x, 0.0), 0.0, 1.0);
  vec2 t = clamp(vUv + vec2(0.0, uTexelSize.y), 0.0, 1.0);
  vec2 b = clamp(vUv - vec2(0.0, uTexelSize.y), 0.0, 1.0);
`;

/** uDir(종횡비 보정 공간) 방향으로 uStretch 배 늘인 가우시안. 1.0 이면 원형. */
const SPLAT_SHAPE = `uniform float uAspect;
uniform vec2 uPoint;
uniform float uRadius;
uniform vec2 uDir;
uniform float uStretch;
float splatShape() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  p = vec2(dot(p, uDir) / max(uStretch, 1.0), dot(p, vec2(-uDir.y, uDir.x)));
  return exp(-dot(p, p) / max(uRadius, 1e-5));
}
`;

export const FULLSCREEN_VERT = `attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

export const ADVECTION_FRAG = `${PRECISION}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexelSize;
uniform float uDt;
uniform float uDecay;
void main() {
  vec2 vel = texture2D(uVelocity, vUv).xy;
  vec2 coord = clamp(vUv - uDt * vel, uTexelSize * 0.5, 1.0 - uTexelSize * 0.5);
  gl_FragColor = texture2D(uSource, coord) * uDecay;
}`;

export const SPLAT_FRAG = `${PRECISION}
${SPLAT_SHAPE}
uniform sampler2D uTarget;
uniform vec3 uSplatValue;
uniform float uAdditive;
void main() {
  float splat = splatShape();
  vec4 base = texture2D(uTarget, vUv);
  if (uAdditive > 0.5) {
    gl_FragColor = vec4(clamp(base.xy + uSplatValue.xy * splat, vec2(-4.0), vec2(4.0)), base.zw);
  } else {
    float dye = min(1.35, max(base.x, uSplatValue.x * splat) + uSplatValue.x * splat * 0.22);
    float energy = min(1.0, max(base.y, uSplatValue.y * splat));
    gl_FragColor = vec4(dye, energy, 0.0, 1.0);
  }
}`;

export const CURL_FRAG = `${PRECISION}
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {${NEIGHBORS}
  float curl = 0.5 * (texture2D(uVelocity, r).y - texture2D(uVelocity, l).y
    - texture2D(uVelocity, t).x + texture2D(uVelocity, b).x);
  gl_FragColor = vec4(curl, 0.0, 0.0, 1.0);
}`;

export const VORTICITY_FRAG = `${PRECISION}
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexelSize;
uniform float uCurlStrength;
uniform float uDt;
void main() {${NEIGHBORS}
  vec2 force = 0.5 * vec2(
    abs(texture2D(uCurl, t).x) - abs(texture2D(uCurl, b).x),
    abs(texture2D(uCurl, l).x) - abs(texture2D(uCurl, r).x));
  force /= length(force) + 1e-4;
  force *= uCurlStrength * texture2D(uCurl, vUv).x;
  vec2 vel = texture2D(uVelocity, vUv).xy;
  gl_FragColor = vec4(clamp(vel + force * uDt, vec2(-4.0), vec2(4.0)), 0.0, 1.0);
}`;

export const DIVERGENCE_FRAG = `${PRECISION}
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {
  vec2 L = vUv - vec2(uTexelSize.x, 0.0);
  vec2 R = vUv + vec2(uTexelSize.x, 0.0);
  vec2 T = vUv + vec2(0.0, uTexelSize.y);
  vec2 B = vUv - vec2(0.0, uTexelSize.y);
  vec2 C = texture2D(uVelocity, vUv).xy;
  float vL = (L.x < 0.0) ? -C.x : texture2D(uVelocity, L).x;
  float vR = (R.x > 1.0) ? -C.x : texture2D(uVelocity, R).x;
  float vT = (T.y > 1.0) ? -C.y : texture2D(uVelocity, T).y;
  float vB = (B.y < 0.0) ? -C.y : texture2D(uVelocity, B).y;
  gl_FragColor = vec4(0.5 * (vR - vL + vT - vB), 0.0, 0.0, 1.0);
}`;

export const CLEAR_FRAG = `${PRECISION}
uniform sampler2D uTexture;
uniform float uValue;
void main() {
  gl_FragColor = texture2D(uTexture, vUv) * uValue;
}`;

export const PRESSURE_FRAG = `${PRECISION}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexelSize;
void main() {${NEIGHBORS}
  float sum = texture2D(uPressure, l).x + texture2D(uPressure, r).x
    + texture2D(uPressure, t).x + texture2D(uPressure, b).x;
  gl_FragColor = vec4((sum - texture2D(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

export const GRADIENT_SUBTRACT_FRAG = `${PRECISION}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
void main() {${NEIGHBORS}
  vec2 grad = vec2(
    texture2D(uPressure, r).x - texture2D(uPressure, l).x,
    texture2D(uPressure, t).x - texture2D(uPressure, b).x);
  gl_FragColor = vec4(texture2D(uVelocity, vUv).xy - 0.5 * grad, 0.0, 1.0);
}`;

/** 부동소수점 FBO 가 없을 때. R=물감, GB=속도, A=에너지. */
export const TRAIL8_STEP_FRAG = `${PRECISION}
${SPLAT_SHAPE}
uniform sampler2D uTrail;
uniform float uDt;
uniform float uDecay;
uniform vec2 uVelocityInput;
uniform float uDyeInput;
void main() {
  vec2 prevVel = (texture2D(uTrail, vUv).gb - 0.5) * ${VEL_RANGE};
  vec4 s = texture2D(uTrail, clamp(vUv - uDt * prevVel, 0.0, 1.0));
  float splat = splatShape();
  vec2 vel = (s.gb - 0.5) * ${VEL_RANGE} * uDecay;
  // 8비트에서는 0 을 정확히 담지 못하므로 아주 느린 흐름은 멈춘다.
  vel *= step(0.02, length(vel));
  vel += uVelocityInput * splat;
  float dye = max(s.r * uDecay, uDyeInput * splat);
  float energy = max(s.a * uDecay, uDyeInput * splat);
  gl_FragColor = vec4(dye, vel / ${VEL_RANGE} + 0.5, energy);
}`;

export const COMPOSITE_FRAG = `${PRECISION}
uniform sampler2D uBaseTex;
uniform sampler2D uPaintTex;
uniform sampler2D uDepthTex;
uniform sampler2D uDyeTex;
uniform sampler2D uVelocityTex;
uniform vec2 uTexelSize;
uniform vec2 uPointer;
uniform float uParallaxStrength;
uniform float uTime;
uniform float uDarkMode;
uniform float uTrail8Mode;
uniform float uFullWash;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

// 옥타브 사이를 회전해 격자감을 없앤다.
float fbm2(vec2 p) {
  float sum = 0.65 * valueNoise(p);
  p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03;
  return sum + 0.35 * valueNoise(p);
}

// 언프리멀티플라이한 색과 알파. off 만큼 R/B 를 갈라 읽는다(프리즘).
vec4 layer(sampler2D tex, vec2 uv, vec2 off) {
  vec4 c = texture2D(tex, uv);
  vec3 col = (c.a > 0.004) ? c.rgb / c.a : vec3(0.0);
  vec4 red = texture2D(tex, clamp(uv + off, 0.002, 0.998));
  vec4 blue = texture2D(tex, clamp(uv - off, 0.002, 0.998));
  if (red.a > 0.004) col.r = red.r / red.a;
  if (blue.a > 0.004) col.b = blue.b / blue.a;
  // 배경 제거가 거칠어 외곽이 울퉁불퉁하고 색이 번져 있다. 알파를 한 번 고르고 약 1px 깎는다.
  float a = c.a * 0.4;
  a += 0.15 * (texture2D(tex, uv + vec2(0.0016, 0.0)).a + texture2D(tex, uv - vec2(0.0016, 0.0)).a
    + texture2D(tex, uv + vec2(0.0, 0.0016)).a + texture2D(tex, uv - vec2(0.0, 0.0016)).a);
  return vec4(col, smoothstep(0.3, 0.92, a));
}

// 물감 값을 둥글게 퍼뜨려 읽는다. 표면장력처럼 뾰족한 끝과 갈라진 실이 사라지고 물방울로 맺힌다.
float roundDye(vec2 uv) {
  float sum = texture2D(uDyeTex, uv).r * 2.0;
  for (int i = 0; i < 8; i++) {
    float angle = float(i) * 0.78539816;
    vec2 dir = vec2(cos(angle), sin(angle));
    sum += texture2D(uDyeTex, clamp(uv + dir * 0.0085, 0.0, 1.0)).r;
    sum += texture2D(uDyeTex, clamp(uv + dir * 0.017, 0.0, 1.0)).r * 0.5;
  }
  return sum / 14.0;
}

void main() {
  // 1) 깊이맵 2.5D 패럴랙스
  // 상체 하단은 패럴랙스로 들뜨거나 늘어나지 않게 고정한다.
  float bottomPin = smoothstep(0.0, 0.16, vUv.y);
  float d0 = texture2D(uDepthTex, vUv).r;
  // 깊이 0(배경)은 움직이지 않는다. 움직이면 실루엣 밖에 점이 생긴다.
  vec2 off0 = uPointer * (d0 - 0.45) * uParallaxStrength * smoothstep(0.0, 0.2, d0);
  off0.y *= bottomPin;
  float d1 = texture2D(uDepthTex, clamp(vUv - off0 * 0.5, 0.002, 0.998)).r;
  vec2 off1 = uPointer * (d1 - 0.45) * uParallaxStrength * smoothstep(0.0, 0.2, d1);
  off1.y *= bottomPin;
  vec2 parallaxUv = clamp(vUv - off1, 0.002, 0.998);

  // 2) 액체 경계: 둥글게 고른 물감 값에 느린 일렁임만 더한다.
  vec4 dyeSample = texture2D(uDyeTex, vUv);
  float dye = roundDye(vUv);
  float energy = (uTrail8Mode > 0.5) ? dyeSample.a : dyeSample.g;
  vec2 wp = vUv * 3.5 + vec2(uTime * 0.16, -uTime * 0.13);
  float warp = fbm2(wp);
  float organicNoise = fbm2(wp * 1.45 + vec2(warp * 1.65, -warp * 1.25));
  float wobble = (organicNoise - 0.5) * 0.028;
  float field = dye + wobble * smoothstep(0.015, 0.18, dye);
  float mask = smoothstep(0.128, 0.136, field);

  // 3) 클릭 풀 워시: 위에서 아래로 휩쓰는 곡선 파도. 지난 자리는 호버가 반대로 작동한다.
  float washMask = 0.0;
  if (uFullWash >= 0.999) {
    washMask = 1.0;
  } else if (uFullWash > 0.001) {
    float waveLine = (1.0 - vUv.y)
      + sin(vUv.x * 3.14159265) * sin(uFullWash * 3.14159265) * 0.18 + wobble * 0.5;
    washMask = smoothstep(waveLine - 0.035, waveLine + 0.035, uFullWash * 1.32 - 0.16);
  }
  float streetMix = abs(washMask - mask);

  // 4) 경계의 메니스커스 광택, 액체 유리 굴절, 프리즘 림
  vec2 grad = vec2(
    roundDye(vUv + vec2(uTexelSize.x, 0.0)) - roundDye(vUv - vec2(uTexelSize.x, 0.0)),
    roundDye(vUv + vec2(0.0, uTexelSize.y)) - roundDye(vUv - vec2(0.0, uTexelSize.y)));
  float edge = streetMix * (1.0 - streetMix) * 4.0;
  float gradLen = length(grad);
  vec2 dyeNormal = gradLen > 1e-4 ? grad / gradLen : vec2(0.0, 1.0);
  // 파도선에서는 법선이 위를 향한다.
  vec2 normal = mix(dyeNormal, vec2(0.0, 1.0), washMask * (1.0 - washMask) * 4.0);
  float specRim = pow(max(dot(normal, normalize(vec2(-0.6, 0.8))), 0.0), 3.0) * edge;
  // trail8 은 0.06 아래 물감이 양자화로 남으므로 그림자는 그 위에서 시작한다.
  float wetShadow = smoothstep(0.08, 0.12, field) * (1.0 - mask) * 0.10;

  vec4 v = texture2D(uVelocityTex, vUv);
  vec2 vel = (uTrail8Mode > 0.5) ? (v.gb - 0.5) * ${VEL_RANGE} : v.xy;
  vec2 refrUv = clamp(
    parallaxUv - normal * 0.0085 * edge - vel * 0.003 * (0.35 + 0.65 * edge), 0.002, 0.998);
  vec2 prism = normal * 0.0038 * edge;
  // 드러나는 쪽 레이어만 굴절·분리한다. 워시가 끝나면 그쪽이 base 다.
  vec4 baseLayer = layer(uBaseTex, mix(parallaxUv, refrUv, washMask), prism * washMask);
  vec4 paintLayer = layer(uPaintTex, mix(refrUv, parallaxUv, washMask), prism * (1.0 - washMask));

  // 5) 이중 실루엣: 모자·에어팟은 물감 경계를 따라 맨머리 실루엣 밖으로 나온다.
  float outAlpha = mix(baseLayer.a, paintLayer.a, streetMix);
  if (outAlpha < 0.004) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // 언프리멀티플라이 → 합성 → 리프리멀티플라이. 한쪽만 불투명하면 그쪽 색을 써서 검은 테두리를 막는다.
  vec3 effectiveBase = (baseLayer.a > 0.004) ? baseLayer.rgb : paintLayer.rgb;
  vec3 effectivePaint = (paintLayer.a > 0.004) ? paintLayer.rgb : baseLayer.rgb;

  float silhouetteRim = (1.0 - smoothstep(0.18, 0.92, outAlpha)) + (1.0 - d1) * 0.10;
  vec3 darkLift = uDarkMode * vec3(0.04, 0.06, 0.09) * clamp(silhouetteRim, 0.0, 1.0);
  effectiveBase += darkLift;
  effectivePaint += darkLift;

  vec3 color = mix(effectiveBase, effectivePaint, streetMix) * (1.0 - wetShadow);
  // 실버-블루 림에 법선 각도를 따라 도는 미세 프리즘 분산을 섞는다. 다크에서는 더 또렷하게.
  float prismPhase = atan(normal.y, normal.x) + uTime * 0.45;
  vec3 blueRim = vec3(0.22, 0.58, 1.0);
  vec3 dispersion = 0.5 + 0.5 * cos(prismPhase + vec3(0.0, 2.094, 4.188));
  vec3 rimTint = mix(blueRim, dispersion, 0.28);
  float rimBoost = 1.0 + uDarkMode * 0.35;
  color += rimTint * edge * 0.14 * rimBoost;
  color += vec3(0.90, 0.96, 1.0) * specRim * 0.44 * rimBoost;
  color += vec3(0.10, 0.12, 0.15) * mask * energy * 0.16;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0) * outAlpha, outAlpha);
}`;
