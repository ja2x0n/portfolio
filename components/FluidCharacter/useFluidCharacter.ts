import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { FluidEngine, type FluidAssetUrls } from "./fluidEngine";

export type FluidRenderStatus = "loading" | "webgl" | "fallback";

/** 이보다 적게 움직이고 떼면 클릭·탭으로 본다. */
const TAP_SLOP_PX = 10;

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useFluidCharacter(
  containerRef: RefObject<HTMLDivElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  { baseSrc, paintSrc, depthSrc }: FluidAssetUrls,
  onRevealedChange: (revealed: boolean) => void,
): { mode: FluidRenderStatus; toggleWash: () => void } {
  const engineRef = useRef<FluidEngine | null>(null);
  const toggleWash = useCallback(() => engineRef.current?.toggleWash(), []);
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => matchMedia(REDUCED).matches,
    () => false,
  );
  const [status, setStatus] = useState<FluidRenderStatus>("loading");

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (reduced || !container || !canvas) return;

    const abort = new AbortController();
    const { signal } = abort;
    const root = document.documentElement;
    let engine: FluidEngine | null = null;
    let onScreen = true;
    let press: { id: number; x: number; y: number } | null = null;
    const section = container.closest("section");

    const sync = () => {
      if (!engine) return;
      engine.dark = root.dataset.theme === "dark";
      engine.setRunning(onScreen && !document.hidden);
    };
    const start = () => {
      engine = FluidEngine.create(
        canvas,
        { baseSrc, paintSrc, depthSrc },
        {
          onReady: () => {
            // 새 엔진은 기본 상태에서 시작한다.
            onRevealedChange(false);
            setStatus("webgl");
          },
          onWashChange: onRevealedChange,
          onPointerParallax: (x, y) => {
            section?.style.setProperty("--char-px", x.toFixed(4));
            section?.style.setProperty("--char-py", y.toFixed(4));
          },
          onFallback: (reason) => {
            console.info("FluidCharacter fallback:", reason);
            setStatus("fallback");
          },
        },
      );
      engineRef.current = engine;
      sync();
    };
    start();

    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        engine?.dispose();
        engine = null;
        setStatus("fallback");
      },
      { signal },
    );
    canvas.addEventListener("webglcontextrestored", start, { signal });

    const point = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [
        (e.clientX - r.left) / r.width,
        1 - (e.clientY - r.top) / r.height,
        e.pointerType === "touch",
      ] as const;
    };
    const move = (e: PointerEvent) => engine?.pointerMove(...point(e));
    const leave = () => engine?.pointerLeave();
    container.addEventListener("pointermove", move, { signal, passive: true });
    container.addEventListener("pointerenter", move, { signal });
    container.addEventListener(
      "pointerdown",
      (e) => {
        engine?.pointerDown(...point(e));
        if (e.isPrimary && e.button === 0) {
          press = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }
      },
      { signal },
    );
    container.addEventListener(
      "pointerup",
      (e) => {
        if (press?.id !== e.pointerId) return;
        const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
        press = null;
        if (moved < TAP_SLOP_PX) engine?.toggleWash();
      },
      { signal },
    );
    container.addEventListener("pointercancel", () => (press = null), {
      signal,
    });
    for (const type of ["pointerleave", "pointercancel"] as const) {
      container.addEventListener(type, leave, { signal });
    }

    document.addEventListener("visibilitychange", sync, { signal });
    const theme = new MutationObserver(sync);
    theme.observe(root, { attributeFilter: ["data-theme"] });

    const resize = new ResizeObserver(() =>
      engine?.resize(
        canvas.clientWidth,
        canvas.clientHeight,
        window.devicePixelRatio,
      ),
    );
    resize.observe(canvas);

    let visibility: IntersectionObserver | undefined;
    if ("contentVisibility" in root.style) {
      container.addEventListener(
        "contentvisibilityautostatechange",
        (e) => {
          onScreen = !(e as Event & { skipped: boolean }).skipped;
          sync();
        },
        { signal },
      );
    } else {
      visibility = new IntersectionObserver(
        ([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        },
        { rootMargin: "200px" },
      );
      visibility.observe(container);
    }

    return () => {
      abort.abort();
      theme.disconnect();
      resize.disconnect();
      visibility?.disconnect();
      engine?.dispose();
      engineRef.current = null;
      section?.style.removeProperty("--char-px");
      section?.style.removeProperty("--char-py");
    };
  }, [
    containerRef,
    canvasRef,
    baseSrc,
    paintSrc,
    depthSrc,
    reduced,
    onRevealedChange,
  ]);

  return { mode: reduced ? "fallback" : status, toggleWash };
}
