"use client";

import { useEffect, useRef, useState } from "react";
import { TOPO_FRAG, TOPO_VERT } from "./topoShaders";
import styles from "./HeroBackdrop.module.css";

type Mode = "webgl" | "fallback";
type GL = WebGLRenderingContext | WebGL2RenderingContext;

const UNIFORMS = [
  "uResolution",
  "uAspect",
  "uPointer",
  "uHover",
  "uDarkMode",
] as const;

/** 셰이더·프로그램·버퍼를 만든다. 실패하면 null. */
function createPipeline(gl: GL) {
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const shaders = (
    [
      [gl.VERTEX_SHADER, TOPO_VERT],
      [gl.FRAGMENT_SHADER, TOPO_FRAG],
    ] as const
  ).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });

  const dispose = () => {
    shaders.forEach((shader) => gl.deleteShader(shader));
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
  };

  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.info(
      "HeroBackdrop fallback:",
      gl.getProgramInfoLog(program),
      ...shaders.map((shader) => gl.getShaderInfoLog(shader)),
    );
    dispose();
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const uniform = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  return { uniform, dispose };
}

export default function HeroBackdrop({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("webgl");

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    // effect 본문에서 바로 setState 하지 않도록 한 박자 미룬다.
    const report = (next: Mode) => queueMicrotask(() => setMode(next));

    const attributes: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    };
    const gl: GL | null =
      canvas.getContext("webgl2", attributes) ??
      canvas.getContext("webgl", attributes);
    if (!gl || gl.isContextLost()) {
      report("fallback");
      return;
    }

    const abort = new AbortController();
    const { signal } = abort;
    const html = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    let pipeline = createPipeline(gl);
    report(pipeline ? "webgl" : "fallback");

    let raf = 0;
    let last = 0;
    let onScreen = true;
    const pointer = { x: 0.5, y: 0.5 };
    const target = { x: 0.5, y: 0.5 };
    let insideHero = false;
    let hover = 0;

    const draw = () => {
      if (!pipeline) return;
      const { uniform } = pipeline;
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniform.uResolution, width, height);
      gl.uniform1f(uniform.uAspect, width / height);
      gl.uniform2f(uniform.uPointer, pointer.x, pointer.y);
      gl.uniform1f(uniform.uHover, hover);
      gl.uniform1f(uniform.uDarkMode, html.dataset.theme === "dark" ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const runnable = () =>
      pipeline !== null && onScreen && !document.hidden && !reduced.matches;

    // 커서 강조가 자리를 잡으면 루프를 멈춘다. 그 뒤에는 그릴 것이 없다.
    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const follow = 1 - Math.exp(-14 * dt);
      const goal = insideHero ? 1 : 0;
      pointer.x += (target.x - pointer.x) * follow;
      pointer.y += (target.y - pointer.y) * follow;
      hover += (goal - hover) * (1 - Math.exp(-6 * dt));
      const settled =
        Math.abs(goal - hover) < 0.002 &&
        Math.hypot(target.x - pointer.x, target.y - pointer.y) < 0.0005;
      if (settled) hover = goal;
      draw();
      raf = settled ? 0 : requestAnimationFrame(frame);
    };

    const wakeUp = () => {
      if (raf || !runnable()) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (runnable()) return wakeUp();
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(root.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(root.clientHeight * dpr));
      // 크기를 바꾸면 캔버스가 지워지므로 멈춘 상태에서도 바로 다시 그린다.
      draw();
    });
    resize.observe(root);

    const theme = new MutationObserver(draw);
    theme.observe(html, { attributeFilter: ["data-theme"] });

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    visibility.observe(root);

    document.addEventListener("visibilitychange", sync, { signal });
    reduced.addEventListener(
      "change",
      () => {
        hover = 0;
        insideHero = false;
        sync();
        draw();
      },
      { signal },
    );
    window.addEventListener(
      "pointermove",
      (e) => {
        const rect = root.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = (e.clientX - rect.left) / rect.width;
        const y = 1 - (e.clientY - rect.top) / rect.height;
        const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
        if (inside) {
          target.x = x;
          target.y = y;
          // 잦아든 뒤 다시 들어오면 이전 위치에서 날아오지 않게 바로 옮긴다.
          if (hover < 0.05) Object.assign(pointer, target);
        }
        insideHero = inside;
        wakeUp();
      },
      { signal, passive: true },
    );
    // 창을 벗어나면 강조가 서서히 사라진다.
    html.addEventListener(
      "pointerleave",
      () => {
        insideHero = false;
        wakeUp();
      },
      { signal },
    );
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        pipeline = null;
        sync();
        report("fallback");
      },
      { signal },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        pipeline = createPipeline(gl);
        report(pipeline ? "webgl" : "fallback");
        sync();
        draw();
      },
      { signal },
    );

    sync();

    return () => {
      abort.abort();
      cancelAnimationFrame(raf);
      resize.disconnect();
      theme.disconnect();
      visibility.disconnect();
      // Strict Mode 재실행이 같은 컨텍스트를 다시 쓰므로 loseContext 는 부르지 않는다.
      pipeline?.dispose();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={
        className ? `${styles.backdrop} ${className}` : styles.backdrop
      }
      data-backdrop={mode}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
