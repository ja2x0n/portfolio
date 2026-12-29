/** 모노톤 등고선 배경 셰이더. 선 모양은 고정이고 커서 주변과 지나가는 물결의 진하기만 바뀐다. GLSL ES 1.00 이라 WebGL1·2 에서 같이 쓴다. */

export const TOPO_VERT = `
attribute vec2 aPos;
varying vec2 vUv;

void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

/** 가운데에서 바깥으로 지나가는 물결. 두 단계가 같은 자리를 봐야 한다. */
const WAVE = `
float waveAt(float radius, float aspect, float pulse) {
  float band = (radius - pulse * (length(vec2(aspect, 1.0)) * 0.78 + 0.3)) * 4.2;
  return exp(-band * band) * smoothstep(0.0, 0.12, pulse) * smoothstep(1.0, 0.8, pulse);
}
`;

/**
 * 1단계: 선의 모양만 텍스처에 그린다(R 주 등고선, G 보조선).
 * 노이즈가 무거워 크기가 바뀌거나 물결이 지날 때만 돌린다.
 */
export const TOPO_LINES_FRAG = `${PRECISION}
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uAspect;
uniform float uPulse; // 0..1 물결이 가운데에서 바깥으로 간 정도
${WAVE}
// 3D simplex noise: Ashima Arts / Stefan Gustavson (MIT)
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float height(vec2 p) {
  float w1 = snoise(vec3(p * 0.72, 0.0));
  float w2 = snoise(vec3(p * 0.72 + vec2(3.7, -2.3) + w1 * 0.38, 11.0));
  return snoise(vec3(p * 0.85 + vec2(w1, w2) * 0.52, 0.0));
}

float line(float f, float grad) {
  float pixelDist = abs(fract(f + 0.5) - 0.5) / max(grad, 1e-6);
  return 1.0 - smoothstep(0.35, 1.45, pixelDist);
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 1.55;
  float px = 1.55 / uResolution.y;

  // 물결이 지나는 곳의 선이 바깥으로 밀렸다가 돌아온다.
  float radius = length(p);
  p -= p / max(radius, 0.001) * waveAt(radius, uAspect, uPulse) * 0.09;

  float l = height(p - vec2(px, 0.0));
  float r = height(p + vec2(px, 0.0));
  float b = height(p - vec2(0.0, px));
  float t = height(p + vec2(0.0, px));
  float h = (l + r + b + t) * 0.25;
  float grad = length(vec2(r - l, t - b)) * 0.5;

  gl_FragColor = vec4(line(h * 5.0, grad * 5.0), line(h * 10.0, grad * 10.0), 0.0, 1.0);
}
`;

/** 2단계: 저장한 선에 진하기와 색을 입힌다. 커서가 움직이면 이것만 돈다. */
export const TOPO_FRAG = `${PRECISION}
varying vec2 vUv;
uniform sampler2D uLines;
uniform float uAspect;
uniform vec2 uPointer; // 화면 uv
uniform float uHover;
uniform float uPulse;
uniform float uDarkMode;
${WAVE}
void main() {
  vec2 lines = texture2D(uLines, vUv).rg;
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 1.55;
  vec2 d = p - (uPointer - 0.5) * vec2(uAspect, 1.0) * 1.55;
  float glow = exp(-dot(d, d) * 18.0) * uHover + waveAt(length(p), uAspect, uPulse) * 1.5;

  // 주 등고선 자리에는 보조선도 겹치므로 더하지 않고 큰 쪽만 쓴다.
  // 강조는 선 마스크에 곱해지는 계수에만 더한다. 선 사이는 alpha 0 이다.
  float alpha = max(
    lines.r * (mix(0.085, 0.11, uDarkMode) + glow * mix(0.14, 0.18, uDarkMode)),
    lines.g * (mix(0.038, 0.048, uDarkMode) + glow * mix(0.07, 0.09, uDarkMode))
  );
  vec3 color = mix(
    vec3(16.0, 17.0, 20.0),
    vec3(242.0, 243.0, 245.0),
    uDarkMode
  ) / 255.0;

  gl_FragColor = vec4(color * alpha, alpha);
}
`;
