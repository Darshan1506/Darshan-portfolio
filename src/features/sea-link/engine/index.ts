/**
 * The Sea Link scene. Plain TypeScript: no React.
 *
 *   const scene = mount(canvas, { hour: 18.1, track: slider });
 *   scene.setHour(7);
 *   scene.destroy();
 */
import { paintFrame } from "./frame";
import { paintStatic } from "./layers";
import { lookAt } from "./palette";
import { createView } from "./projection";
import type { Scene } from "./scene";
import { orbPosition, type Track } from "./sky";
import { createWorld } from "./world";

export { SLIDER_MAX, THUMB_SIZE } from "./sky";

export type MountOptions = {
  /** Decimal hour in Mumbai, 0 to 24. */
  hour: number;
  /** The time slider: the sun or moon is kept directly above its thumb. */
  track?: HTMLElement | null;
  /** Force reduced motion on or off. Default: follow prefers-reduced-motion. */
  reducedMotion?: boolean;
  /** Fix the animation time, in seconds, for repeatable frames. */
  time?: number;
  /** Seed for the skyline, waves and cars. */
  seed?: number;
  /** Cap on device pixels per CSS pixel. Default 2. */
  maxPixelRatio?: number;
};

export type SeaLinkScene = {
  setHour(hour: number): void;
  resize(): void;
  destroy(): void;
};

/** Thrown by mount when the browser cannot draw on a 2D canvas. */
export class CanvasUnsupportedError extends Error {
  constructor() {
    super("2D canvas is not available");
    this.name = "CanvasUnsupportedError";
  }
}

/** About 25 frames per second. */
const FRAME_MS = 40;
/** Longest time step per frame, so the scene doesn't jump after a pause. */
const MAX_STEP = 0.1;

export function mount(
  canvas: HTMLCanvasElement,
  options: MountOptions,
): SeaLinkScene {
  const out = canvas.getContext("2d");
  const still = document.createElement("canvas");
  const mirror = document.createElement("canvas");
  const stillCtx = still.getContext("2d");
  const mirrorCtx = mirror.getContext("2d");
  if (!out || !stillCtx || !mirrorCtx) throw new CanvasUnsupportedError();

  const motionQuery =
    options.reducedMotion === undefined
      ? matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  const scene: Scene = {
    canvas,
    out,
    still,
    stillCtx,
    mirror,
    mirrorCtx,
    world: createWorld(options.seed),
    track: options.track ?? null,
    maxPixelRatio: options.maxPixelRatio ?? 2,
    hour: clampHour(options.hour),
    view: null,
    look: lookAt(clampHour(options.hour)),
    orb: [0, 0],
    painted: "",
    time: options.time ?? 0,
    fixedTime: options.time !== undefined,
    loop: {
      frame: 0,
      last: 0,
      onScreen: true,
      pageVisible: document.visibilityState !== "hidden",
      reducedMotion: motionQuery?.matches ?? options.reducedMotion ?? false,
    },
    destroyed: false,
  };

  /** The slider track, in CSS px from the canvas's left edge. */
  const track = (): Track => {
    if (!scene.track) return { left: 0, width: canvas.clientWidth };
    const t = scene.track.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    return { left: t.left - c.left, width: t.width };
  };

  /** Sizes the canvas, then redraws the static layers and one frame. */
  const render = () => {
    if (scene.destroyed) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width) return;
    const D = Math.min(scene.maxPixelRatio, globalThis.devicePixelRatio || 1);
    const W = Math.round(width * D);
    const H = Math.round(height * D);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const where = track();
    const painted = `${W}x${H} ${where.left},${where.width} ${scene.hour}`;
    if (painted === scene.painted) return;
    scene.painted = painted;
    const view = createView(canvas.width, canvas.height, D);
    scene.view = view;
    scene.look = lookAt(scene.hour);
    scene.orb = orbPosition(scene.hour, view, where);
    paintStatic(scene, view);
    paintFrame(scene, view, scene.time);
  };

  const tick = (ms: number) => {
    const { loop } = scene;
    loop.frame = requestAnimationFrame(tick);
    if (ms - loop.last < FRAME_MS) return;
    scene.time += Math.min(MAX_STEP, (ms - loop.last) / 1000);
    loop.last = ms;
    if (scene.view) paintFrame(scene, scene.view, scene.time);
  };

  /** Runs the animation only while it can be seen and motion is welcome. */
  const updateLoop = () => {
    const { loop } = scene;
    const run =
      !scene.destroyed &&
      !scene.fixedTime &&
      !loop.reducedMotion &&
      loop.onScreen &&
      loop.pageVisible;
    if (run && !loop.frame) loop.frame = requestAnimationFrame(tick);
    if (!run && loop.frame) {
      cancelAnimationFrame(loop.frame);
      loop.frame = 0;
    }
  };

  const resizeObserver = new ResizeObserver(render);
  resizeObserver.observe(canvas);
  if (scene.track) resizeObserver.observe(scene.track);

  const intersectionObserver = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (!entry) return;
    scene.loop.onScreen = entry.isIntersecting;
    updateLoop();
  });
  intersectionObserver.observe(canvas);

  const onVisibility = () => {
    scene.loop.pageVisible = document.visibilityState !== "hidden";
    updateLoop();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onMotion = (event: MediaQueryListEvent) => {
    scene.loop.reducedMotion = event.matches;
    updateLoop();
  };
  motionQuery?.addEventListener("change", onMotion);

  render();
  updateLoop();

  return {
    setHour(hour) {
      const next = clampHour(hour);
      if (next === scene.hour && scene.view) return;
      scene.hour = next;
      render();
    },
    resize: render,
    destroy() {
      if (scene.destroyed) return;
      scene.destroyed = true;
      updateLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery?.removeEventListener("change", onMotion);
      // Release the offscreen canvases' memory.
      for (const c of [still, mirror]) {
        c.width = 0;
        c.height = 0;
      }
    },
  };
}

function clampHour(hour: number): number {
  if (!Number.isFinite(hour)) return 12;
  return Math.min(Math.max(hour, 0), 23.999);
}
