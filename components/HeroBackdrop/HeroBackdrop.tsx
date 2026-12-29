"use client";

import { useEffect, useRef, useState } from "react";
import { TOPO_FRAG, TOPO_LINES_FRAG, TOPO_VERT } from "./topoShaders";
import { isSoftwareWebGL } from "../webglSoftware";
import styles from "./HeroBackdrop.module.css";

type Mode = "webgl" | "fallback";
type GL = WebGLRenderingContext | WebGL2RenderingContext;

/** 물결이 화면을 지나는 시간(초) */
const PULSE_S = 1.5;

function link(gl: GL, source: string) {
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, TOPO_VERT],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  return program;
}

/** 셰이더·버퍼와, 선 모양을 저장할 텍스처를 만든다. 실패하면 null. */
function createPipeline(gl: GL) {
  const lines = link(gl, TOPO_LINES_FRAG);
  const tint = link(gl, TOPO_FRAG);
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const target = gl.createFramebuffer();

  const dispose = () => {
    gl.deleteProgram(lines);
    gl.deleteProgram(tint);
    gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
    gl.deleteFramebuffer(target);
  };

  const broken = [lines, tint].find(
    (program) => !gl.getProgramParameter(program, gl.LINK_STATUS),
  );
  if (broken) {
    console.info("HeroBackdrop fallback:", gl.getProgramInfoLog(broken));
    dispose();
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);

  return { lines, tint, target, texture, dispose, key: "" };
}

export default function HeroBackdrop() {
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
      failIfMajorPerformanceCaveat: true,
    };
    const gl: GL | null =
      canvas.getContext("webgl2", attributes) ??
      canvas.getContext("webgl", attributes);
    if (!gl || gl.isContextLost()) {
      report("fallback");
      return;
    }
    if (isSoftwareWebGL(gl)) {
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
    let inWindow = false;
    let hover = 0;
    // 히어로와 About 이 바뀔 때 물결이 한 번 지나간다. 되돌아갈 때는 안으로 모인다.
    const stage = document.querySelector<HTMLElement>("[data-phase]");
    let pulse = 0;
    let pulseGoal = 0;

    const draw = () => {
      if (!pipeline) return;
      const { lines, tint, target, texture } = pipeline;
      const { width, height } = canvas;
      const at = (program: WebGLProgram, name: string) =>
        gl.getUniformLocation(program, name);
      gl.viewport(0, 0, width, height);

      // 물결이 끝난 0 과 1 은 모양이 같다.
      const key = `${width}x${height}:${pulse % 1}`;
      if (pipeline.key !== key) {
        if (!pipeline.key.startsWith(`${width}x${height}:`))
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            width,
            height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
          );
        pipeline.key = key;
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          texture,
          0,
        );
        gl.useProgram(lines);
        gl.uniform2f(at(lines, "uResolution"), width, height);
        gl.uniform1f(at(lines, "uAspect"), width / height);
        gl.uniform1f(at(lines, "uPulse"), pulse);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.useProgram(tint);
      gl.uniform1f(at(tint, "uAspect"), width / height);
      gl.uniform2f(at(tint, "uPointer"), pointer.x, pointer.y);
      gl.uniform1f(at(tint, "uHover"), hover);
      gl.uniform1f(at(tint, "uPulse"), pulse);
      gl.uniform1f(
        at(tint, "uDarkMode"),
        html.dataset.theme === "dark" ? 1 : 0,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const runnable = () =>
      pipeline !== null && onScreen && !document.hidden && !reduced.matches;

    // 커서 강조가 자리를 잡으면 루프를 멈춘다. 그 뒤에는 그릴 것이 없다.
    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const follow = 1 - Math.exp(-14 * dt);
      const goal = inWindow ? 1 : 0;
      pointer.x += (target.x - pointer.x) * follow;
      pointer.y += (target.y - pointer.y) * follow;
      hover += (goal - hover) * (1 - Math.exp(-6 * dt));
      const wave = dt / PULSE_S;
      pulse += Math.max(-wave, Math.min(wave, pulseGoal - pulse));
      const settled =
        pulse === pulseGoal &&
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

    const phase = new MutationObserver(() => {
      pulseGoal = stage?.dataset.phase === "about" ? 1 : 0;
      if (reduced.matches) pulse = pulseGoal;
      wakeUp();
    });
    if (stage) phase.observe(stage, { attributeFilter: ["data-phase"] });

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
        inWindow = false;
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
        inWindow = inside;
        wakeUp();
      },
      { signal, passive: true },
    );
    // 창을 벗어나면 강조가 서서히 사라진다.
    html.addEventListener(
      "pointerleave",
      () => {
        inWindow = false;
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
      phase.disconnect();
      visibility.disconnect();
      // Strict Mode 재실행이 같은 컨텍스트를 다시 쓰므로 loseContext 는 부르지 않는다.
      pipeline?.dispose();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={styles.backdrop}
      data-backdrop={mode}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
