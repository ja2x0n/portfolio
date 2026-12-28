/** React 에 의존하지 않는 WebGL 유체 물감 + 2.5D 합성 엔진. */
import * as shaders from "./fluidShaders";

export type FluidAssetUrls = {
  baseSrc: string;
  paintSrc: string;
  depthSrc: string;
};

export type FluidSimulationTier = "float16" | "trail8";

export interface FluidEngineCallbacks {
  onReady: (tier: FluidSimulationTier) => void;
  onFallback: (reason: string) => void;
  onWashChange?: (revealed: boolean) => void;
  /** 매 프레임 보간된 포인터 (-1..1). 변화가 거의 없으면 부르지 않는다. */
  onPointerParallax?: (x: number, y: number) => void;
}

type GL = WebGLRenderingContext | WebGL2RenderingContext;
type Format = { internal: number; type: number; filter: number };
type Target = { fbo: WebGLFramebuffer; texture: WebGLTexture };
type Double = { read: Target; write: Target };
type Program = {
  handle: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
};
/** number 는 float, 배열은 vec2/vec3, WebGLTexture 는 sampler */
type Uniforms = Record<string, number | number[] | WebGLTexture>;
type Splat = {
  u: number;
  v: number;
  vx: number;
  vy: number;
  dye: number;
  radius?: number;
  dirX?: number;
  dirY?: number;
  stretch?: number;
};

const SIM_SCALE = 0.16;
const IDLE_AFTER_MS = 2000;
const IDLE_RAMP_S = 0.6;
const PRESSURE_ITERATIONS = 6;
const WASH_S = 0.85;
const SPRAY_EVERY_MS = 70;

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class FluidEngine {
  dark = false;
  isDisposed = false;
  /** 0 = 셔츠(기본), 1 = 폴로·캡 고정 */
  washTarget: 0 | 1 = 0;
  washProgress = 0;
  private washTime = 0;
  private lastSpray = 0;
  private sentParallax = { x: 0, y: 0 };

  private gl: GL;
  private tier: FluidSimulationTier = "trail8";
  private format: Format;
  private programs: Record<string, Program> = {};
  private shaderList: WebGLShader[] = [];
  private buffer: WebGLBuffer | null = null;
  private assets: WebGLTexture[] = [];
  private doubles: Record<string, Double> = {};
  private singles: Record<string, Target> = {};
  private simW = 0;
  private simH = 0;

  private raf = 0;
  private running = true;
  private ready = false;
  private readyNotified = false;
  private lastFrame = 0;
  private time = 0;

  private pointer = { u: 0.5, v: 0.5 };
  private prev = { u: 0.5, v: 0.5 };
  private target = { x: 0, y: 0 };
  private smooth = { x: 0, y: 0 };
  private moved = false;
  private tapped = false;
  private idle = 0;
  private lastInput = performance.now();
  private parallax = 0.022;

  /** WebGL 을 쓸 수 없거나 초기화에 실패하면 onFallback 을 부르고 null. */
  static create(
    canvas: HTMLCanvasElement,
    urls: FluidAssetUrls,
    callbacks: FluidEngineCallbacks,
  ): FluidEngine | null {
    const attributes: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    };
    const gl: GL | null =
      canvas.getContext("webgl2", attributes) ??
      canvas.getContext("webgl", attributes);
    if (!gl || gl.isContextLost()) {
      callbacks.onFallback("webgl-unavailable");
      return null;
    }
    let engine: FluidEngine | null = null;
    try {
      engine = new FluidEngine(canvas, gl, callbacks);
      engine.init();
      engine.load(urls);
      return engine;
    } catch (error) {
      engine?.dispose();
      callbacks.onFallback(String(error));
      return null;
    }
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    gl: GL,
    private callbacks: FluidEngineCallbacks,
  ) {
    this.gl = gl;
    this.format = {
      internal: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      filter: gl.LINEAR,
    };
  }

  private init() {
    const gl = this.gl;
    const float = this.probeFloat();
    if (float) {
      this.format = float;
      this.tier = "float16";
    }

    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const vertex = this.compile(gl.VERTEX_SHADER, shaders.FULLSCREEN_VERT);
    const sources: Record<string, string> = {
      composite: shaders.COMPOSITE_FRAG,
      ...(float
        ? {
            advection: shaders.ADVECTION_FRAG,
            splat: shaders.SPLAT_FRAG,
            curl: shaders.CURL_FRAG,
            vorticity: shaders.VORTICITY_FRAG,
            divergence: shaders.DIVERGENCE_FRAG,
            clear: shaders.CLEAR_FRAG,
            pressure: shaders.PRESSURE_FRAG,
            gradient: shaders.GRADIENT_SUBTRACT_FRAG,
          }
        : { trail: shaders.TRAIL8_STEP_FRAG }),
    };
    for (const [name, source] of Object.entries(sources)) {
      const handle = gl.createProgram();
      this.programs[name] = { handle, uniforms: new Map() };
      gl.attachShader(handle, vertex);
      gl.attachShader(handle, this.compile(gl.FRAGMENT_SHADER, source));
      gl.bindAttribLocation(handle, 0, "aPosition");
      gl.linkProgram(handle);
      if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
        throw new Error(`${name}: ${gl.getProgramInfoLog(handle)}`);
      }
    }
    this.resize(
      this.canvas.clientWidth,
      this.canvas.clientHeight,
      window.devicePixelRatio,
    );
  }

  /** 실제로 FBO 가 완성되는 half-float 형식을 찾는다. */
  private probeFloat(): Format | null {
    const gl = this.gl;
    let format: Format | null = null;
    if ("texStorage2D" in gl) {
      if (
        gl.getExtension("EXT_color_buffer_float") ||
        gl.getExtension("EXT_color_buffer_half_float")
      ) {
        format = {
          internal: gl.RGBA16F,
          type: gl.HALF_FLOAT,
          filter: gl.LINEAR,
        };
      }
    } else {
      const half = gl.getExtension("OES_texture_half_float");
      if (half) {
        const linear = gl.getExtension("OES_texture_half_float_linear");
        format = {
          internal: gl.RGBA,
          type: half.HALF_FLOAT_OES,
          filter: linear ? gl.LINEAR : gl.NEAREST,
        };
      }
    }
    if (!format) return null;
    const probe = this.createTarget(4, 4, format);
    if (!probe) return null;
    this.deleteTarget(probe);
    return format;
  }

  private compile(type: number, source: string) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) throw new Error("createShader failed");
    this.shaderList.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
    }
    return shader;
  }

  private createTexture(filter: number) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private createTarget(w: number, h: number, format: Format): Target | null {
    const gl = this.gl;
    const texture = this.createTexture(format.filter);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      format.internal,
      w,
      h,
      0,
      gl.RGBA,
      format.type,
      null,
    );
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    const complete =
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (!complete) {
      this.deleteTarget({ fbo, texture });
      return null;
    }
    // trail8 은 속도 0 이 0.5 다.
    const zero = this.tier === "trail8" ? 0.5 : 0;
    gl.clearColor(0, zero, zero, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { fbo, texture };
  }

  private deleteTarget({ fbo, texture }: Target) {
    this.gl.deleteFramebuffer(fbo);
    this.gl.deleteTexture(texture);
  }

  private deleteTargets() {
    for (const { read, write } of Object.values(this.doubles)) {
      this.deleteTarget(read);
      this.deleteTarget(write);
    }
    Object.values(this.singles).forEach((t) => this.deleteTarget(t));
    this.doubles = {};
    this.singles = {};
  }

  resize(cssWidth: number, cssHeight: number, pixelRatio: number) {
    const dpr = Math.min(pixelRatio || 1, 2);
    const width = Math.max(1, Math.round(cssWidth * dpr));
    const height = Math.max(1, Math.round(cssHeight * dpr));
    const sizeChanged =
      this.canvas.width !== width || this.canvas.height !== height;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;

    const simW = clamp(Math.round(width * SIM_SCALE), 64, 224);
    const simH = clamp(Math.round(height * SIM_SCALE), 64, 224);
    if (simW !== this.simW || simH !== this.simH) {
      this.simW = simW;
      this.simH = simH;
      this.deleteTargets();
      const target = () => {
        const t = this.createTarget(simW, simH, this.format);
        if (!t) throw new Error("framebuffer incomplete");
        return t;
      };
      const double = () => ({ read: target(), write: target() });
      if (this.tier === "float16") {
        this.doubles = {
          velocity: double(),
          dye: double(),
          pressure: double(),
        };
        this.singles = { curl: target(), divergence: target() };
      } else {
        this.doubles = { trail: double() };
      }
    }
    // 크기를 바꾸면 버퍼가 투명해지므로 다음 프레임을 기다리지 않고 다시 그린다.
    if (
      sizeChanged &&
      this.ready &&
      !this.isDisposed &&
      this.assets.length === 3
    ) {
      this.renderComposite();
    }
  }

  private load({ baseSrc, paintSrc, depthSrc }: FluidAssetUrls) {
    const image = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`image load failed: ${src}`));
        img.src = src;
      });
    Promise.all([image(baseSrc), image(paintSrc), image(depthSrc)]).then(
      (images) => {
        if (this.isDisposed) return;
        const gl = this.gl;
        this.assets = images.map((img, i) => {
          const texture = this.createTexture(gl.LINEAR);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
          // 색 텍스처만 프리멀티플라이, 깊이맵(2)은 값 그대로.
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i < 2 ? 1 : 0);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            img,
          );
          return texture;
        });
        this.ready = true;
        this.schedule();
      },
      (error) => {
        if (!this.isDisposed) this.callbacks.onFallback(String(error));
      },
    );
  }

  /* ---------- 입력 (u, v 는 캔버스 안 0..1, v 는 위가 1) ---------- */

  pointerMove(u: number, v: number, touch: boolean) {
    // 자동 웨이브에서 실제 포인터로 선이 그어지지 않게 시작점을 옮긴다.
    if (this.idle > 0 || performance.now() - this.lastInput > 200) {
      this.prev = { u, v };
    }
    this.idle = 0;
    this.lastInput = performance.now();
    this.pointer = { u, v };
    this.target = { x: (u - 0.5) * 2, y: (v - 0.5) * 2 };
    this.parallax = touch ? 0.012 : 0.022;
    this.moved = true;
  }

  pointerDown(u: number, v: number, touch: boolean) {
    this.lastInput = 0;
    this.pointerMove(u, v, touch);
    this.tapped = touch;
  }

  pointerLeave() {
    this.target = { x: 0, y: 0 };
  }

  /** 준비 전(폴백 포함)에는 아무것도 하지 않는다. */
  toggleWash() {
    if (!this.ready || this.isDisposed) return;
    this.washTarget = this.washTarget ? 0 : 1;
    this.callbacks.onWashChange?.(this.washTarget === 1);
  }

  setRunning(running: boolean) {
    if (this.running === running) return;
    this.running = running;
    if (running) {
      this.lastFrame = 0;
      this.schedule();
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private schedule() {
    if (this.raf || !this.running || !this.ready || this.isDisposed) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  /** 이전 위치에서 현재 위치까지 끊기지 않게 나눠 찍는다. */
  private splats(dt: number): Splat[] {
    const now = performance.now();
    let from = this.prev;
    let to = this.pointer;
    let strength = 1;

    // 고정 상태에서는 자동 웨이브를 돌리지 않는다.
    if (!this.washTarget && now - this.lastInput > IDLE_AFTER_MS) {
      const wave = (t: number) => ({
        u: 0.5 + 0.24 * Math.sin(t * 0.85) * Math.cos(t * 0.37),
        v: 0.54 + 0.24 * Math.sin(t * 1.15),
      });
      this.idle = Math.min(1, this.idle + dt / IDLE_RAMP_S);
      from = wave(this.time - dt);
      to = wave(this.time);
      strength = 0.65 * this.idle;
      this.target = { x: (to.u - 0.5) * 0.7, y: (to.v - 0.5) * 0.7 };
    } else if (!this.moved) {
      return [];
    }
    this.moved = false;
    this.prev = { ...this.pointer };

    const du = to.u - from.u;
    const dv = to.v - from.v;
    const dist = Math.hypot(du, dv);
    const steps = dist > 0.02 ? Math.min(8, Math.ceil(dist / 0.016)) : 1;
    const vx = clamp((du / dt) * 0.5, -1.5, 1.5);
    const vy = clamp((dv / dt) * 0.5, -1.5, 1.5);
    const speed = Math.min(1, Math.hypot(vx, vy));
    const dye = clamp(0.48 + speed * 0.65, 0.48, 1.15) * strength;

    // 리본 방향과 위성 오프셋은 종횡비를 보정한 공간에서 계산한다.
    const aspect = this.simW / this.simH;
    const length = Math.hypot(du * aspect, dv);
    const dirX = length > 1e-5 ? (du * aspect) / length : 1;
    const dirY = length > 1e-5 ? dv / length : 0;
    const fast = speed > 0.35 && length > 1e-5;
    const stretch = fast ? clamp(1 + speed * 0.35, 1, 1.35) : 1;

    const list: Splat[] = Array.from({ length: steps }, (_, i) => ({
      u: from.u + (du * (i + 1)) / steps,
      v: from.v + (dv * (i + 1)) / steps,
      vx: (vx * strength) / steps,
      vy: (vy * strength) / steps,
      dye,
      dirX,
      dirY,
      stretch,
    }));
    // shortcut: 위성은 70ms 마다. 매 프레임 뿌리면 물방울이 아니라 굵은 띠가 된다.
    if (fast && now - this.lastSpray > SPRAY_EVERY_MS) {
      this.lastSpray = now;
      const count = 2 + Math.round(Math.random());
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? -1 : 1;
        const gap = side * (0.075 + Math.random() * 0.06);
        list.push({
          u: to.u + (-dirY * gap) / aspect - du * Math.random(),
          v: to.v + dirX * gap - dv * Math.random(),
          vx: vx * 0.12 - dirY * side * 0.18,
          vy: vy * 0.12 + dirX * side * 0.18,
          dye: (0.42 + Math.random() * 0.35) * strength,
          radius: 0.5,
        });
      }
    }
    if (this.tapped) {
      this.tapped = false;
      list.push({ u: to.u, v: to.v, vx: 0, vy: 0, dye: 1.1 });
    }
    return list;
  }

  private draw(
    name: string,
    target: WebGLFramebuffer | null,
    uniforms: Uniforms,
  ) {
    const gl = this.gl;
    const { handle, uniforms: cache } = this.programs[name];
    gl.useProgram(handle);
    let unit = 0;
    for (const [key, value] of Object.entries(uniforms)) {
      if (!cache.has(key)) cache.set(key, gl.getUniformLocation(handle, key));
      const at = cache.get(key) ?? null;
      if (typeof value === "number") gl.uniform1f(at, value);
      else if (Array.isArray(value)) {
        if (value.length === 2) gl.uniform2fv(at, value);
        else gl.uniform3fv(at, value);
      } else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(at, unit++);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    if (target) gl.viewport(0, 0, this.simW, this.simH);
    else gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private pass(name: string, buffer: string, uniforms: Uniforms) {
    const double = this.doubles[buffer];
    this.draw(name, double.write.fbo, uniforms);
    [double.read, double.write] = [double.write, double.read];
  }

  private simulate(dt: number) {
    const uTexelSize = [1 / this.simW, 1 / this.simH];
    const uAspect = this.simW / this.simH;
    const velDecay = Math.pow(0.968, dt * 60);
    const dyeDecay = Math.pow(0.966, dt * 60);
    const splats = this.splats(dt);

    if (this.tier === "trail8") {
      const none: Splat = { u: 0, v: 0, vx: 0, vy: 0, dye: 0 };
      (splats.length ? splats : [none]).forEach((s, i) => {
        this.pass("trail", "trail", {
          uTrail: this.doubles.trail.read.texture,
          uAspect,
          // 이류와 감쇠는 프레임당 한 번만 한다.
          uDt: i ? 0 : dt,
          uDecay: i ? 1 : dyeDecay,
          uPoint: [s.u, s.v],
          uVelocityInput: [s.vx, s.vy],
          uDyeInput: s.dye,
          uRadius: 0.0105 * (s.radius ?? 1),
          uDir: [s.dirX ?? 1, s.dirY ?? 0],
          uStretch: s.stretch ?? 1,
        });
      });
      return;
    }

    const { velocity, dye, pressure } = this.doubles;
    const { curl, divergence } = this.singles;

    this.pass("advection", "velocity", {
      uVelocity: velocity.read.texture,
      uSource: velocity.read.texture,
      uTexelSize,
      uDt: dt,
      uDecay: velDecay,
    });
    for (const s of splats) {
      const splat = {
        uAspect,
        uPoint: [s.u, s.v],
        uDir: [s.dirX ?? 1, s.dirY ?? 0],
        uStretch: s.stretch ?? 1,
      };
      this.pass("splat", "velocity", {
        ...splat,
        uTarget: velocity.read.texture,
        uSplatValue: [s.vx, s.vy, 0],
        uRadius: 0.013 * (s.radius ?? 1),
        uAdditive: 1,
      });
      this.pass("splat", "dye", {
        ...splat,
        uTarget: dye.read.texture,
        uSplatValue: [s.dye, Math.min(1, Math.hypot(s.vx, s.vy) + 0.15), 0],
        uRadius: 0.0105 * (s.radius ?? 1),
        uAdditive: 0,
      });
    }
    this.draw("curl", curl.fbo, {
      uVelocity: velocity.read.texture,
      uTexelSize,
    });
    this.pass("vorticity", "velocity", {
      uVelocity: velocity.read.texture,
      uCurl: curl.texture,
      uTexelSize,
      uCurlStrength: 6,
      uDt: dt,
    });
    this.draw("divergence", divergence.fbo, {
      uVelocity: velocity.read.texture,
      uTexelSize,
    });
    this.pass("clear", "pressure", {
      uTexture: pressure.read.texture,
      uValue: 0.8,
    });
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      this.pass("pressure", "pressure", {
        uPressure: pressure.read.texture,
        uDivergence: divergence.texture,
        uTexelSize,
      });
    }
    this.pass("gradient", "velocity", {
      uPressure: pressure.read.texture,
      uVelocity: velocity.read.texture,
      uTexelSize,
    });
    this.pass("advection", "dye", {
      uVelocity: velocity.read.texture,
      uSource: dye.read.texture,
      uTexelSize,
      uDt: dt,
      uDecay: dyeDecay,
    });
  }

  private renderComposite() {
    const trail = this.tier === "trail8";
    const { trail: t, dye, velocity } = this.doubles;
    const [uBaseTex, uPaintTex, uDepthTex] = this.assets;
    this.draw("composite", null, {
      uBaseTex,
      uPaintTex,
      uDepthTex,
      uDyeTex: (trail ? t : dye).read.texture,
      uVelocityTex: (trail ? t : velocity).read.texture,
      uTexelSize: [1 / this.simW, 1 / this.simH],
      uPointer: [this.smooth.x, this.smooth.y],
      uParallaxStrength: this.parallax,
      uTime: this.time,
      uDarkMode: this.dark ? 1 : 0,
      uTrail8Mode: trail ? 1 : 0,
      uFullWash: this.washProgress,
    });
  }

  private frame = (now: number) => {
    this.raf = 0;
    const first = this.lastFrame === 0;
    const dt = first
      ? 1 / 60
      : clamp((now - this.lastFrame) / 1000, 0.001, 0.033);
    this.lastFrame = now;
    this.time += dt;

    const ease = 1 - Math.exp(-8 * dt);
    this.smooth.x += (this.target.x - this.smooth.x) * ease;
    this.smooth.y += (this.target.y - this.smooth.y) * ease;

    const { x, y } = this.smooth;
    const sent = this.sentParallax;
    if (Math.abs(x - sent.x) >= 0.0005 || Math.abs(y - sent.y) >= 0.0005) {
      this.sentParallax = { x, y };
      this.callbacks.onPointerParallax?.(x, y);
    }

    const step = dt / WASH_S;
    this.washTime = clamp(
      this.washTime + (this.washTarget ? step : -step),
      0,
      1,
    );
    this.washProgress = easeInOutCubic(this.washTime);

    this.simulate(dt);

    this.renderComposite();
    if (!this.readyNotified) {
      this.readyNotified = true;
      this.callbacks.onReady(this.tier);
    }
    this.schedule();
  };

  /**
   * loseContext() 는 부르지 않는다. Strict Mode 가 같은 canvas 로 다시 마운트하면
   * 손실된 컨텍스트가 돌아오지 않는다.
   */
  dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const gl = this.gl;
    this.deleteTargets();
    this.assets.forEach((t) => gl.deleteTexture(t));
    Object.values(this.programs).forEach((p) => gl.deleteProgram(p.handle));
    this.shaderList.forEach((s) => gl.deleteShader(s));
    gl.deleteBuffer(this.buffer);
  }
}
