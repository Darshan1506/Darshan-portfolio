/**
 * The Sea Link scene. Plain TypeScript: no React.
 *
 *   const scene = mount(canvas, { hour: 18.1, track: slider });
 *   scene.setHour(7);
 *   scene.destroy();
 *
 * The scene handles its own pointer and keyboard input: tap or drag on the
 * water to sail the boat, touch the near cables to pluck them, arrow keys to
 * steer when the canvas has focus. setGoal, pluck and setKeys do the same
 * from code.
 */
import {
  anyKey,
  goalAt,
  isMoving,
  keysFrom,
  startingBoat,
  stepBoat,
  stepWake,
} from "./boat";
import {
  addPluck,
  agePlucks,
  type CableId,
  cableAt,
  playNote,
  sameCable,
} from "./cables";
import { paintFrame } from "./frame";
import { type Opening, startOpening, tapPoint, tapStrength } from "./intro";
import { paintStatic } from "./layers";
import { lookAt } from "./palette";
import { createView, type View } from "./projection";
import { addRing, ageRings, hoverRingDue, hoverStrength } from "./ripples";
import type { Scene } from "./scene";
import { distanceAt, isWater } from "./sea";
import { orbPosition, type Track } from "./sky";
import type { Instrument } from "./tunes";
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
  /** Called once, the first time the visitor sails or plucks. */
  onFirstUse?: () => void;
  /**
   * The opening's progress: "waiting" to start, "1" to "3" as each tap
   * lands, "hint" when it ends untouched (show the hint now), "ended" when
   * the visitor's first touch cut it short, or "off" when there is none
   * (reduced motion, or a fixed clock): show the hint straight away.
   */
  onOpening?: (state: OpeningState) => void;
};

export type OpeningState =
  | "waiting"
  | "1"
  | "2"
  | "3"
  | "hint"
  | "ended"
  | "off";

export type SeaLinkScene = {
  setHour(hour: number): void;
  /**
   * Sails the boat towards a point on the canvas, in CSS pixels from its
   * top left. Returns false, and does nothing, if the point is not on the water.
   */
  setGoal(x: number, y: number): boolean;
  /** Plucks the cable nearest a point on the canvas (CSS pixels), if one is within reach. */
  pluck(x: number, y: number): boolean;
  /** The arrow keys held down, by KeyboardEvent.key: the boat steers by them. */
  setKeys(keys: Iterable<string>): void;
  /**
   * The bridge as an instrument, for the music player: the scene's one
   * AudioContext (made on the first call, so call it only from play), cables
   * that ring silently, and "touched", since play counts as using the scene.
   */
  instrument(): Instrument;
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

/** About 25 frames per second at rest... */
const FRAME_MS = 40;
/** ...and the full frame rate while something moves. */
const BUSY_FRAME_MS = 15;
/** Longest time step per frame, so the scene doesn't jump after a pause. */
const MAX_STEP = 0.06;

const ARROWS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

export function mount(
  canvas: HTMLCanvasElement,
  options: MountOptions,
): SeaLinkScene {
  const out = canvas.getContext("2d");
  const still = document.createElement("canvas");
  const mirror = document.createElement("canvas");
  const span = document.createElement("canvas");
  const stillCtx = still.getContext("2d");
  const mirrorCtx = mirror.getContext("2d");
  const spanCtx = span.getContext("2d");
  if (!out || !stillCtx || !mirrorCtx || !spanCtx) {
    throw new CanvasUnsupportedError();
  }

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
    span,
    spanCtx,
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
    boat: null,
    wake: [],
    rings: [],
    plucks: [],
    heldKeys: new Set(),
    audio: null,
    pointer: { id: null, pending: null, held: null, plucked: new Set() },
    hover: { cable: null, lastRing: [0, 0] },
    onFirstUse: options.onFirstUse ?? null,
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

  /** Water, cars and the clock move unless motion is unwelcome or time is fixed. */
  const worldMoves = () => !scene.fixedTime && !scene.loop.reducedMotion;

  /** The boat, its wake, ripples or a cable are still moving. */
  const busy = () =>
    (scene.boat !== null && isMoving(scene.boat, scene.wake)) ||
    scene.rings.length > 0 ||
    scene.plucks.length > 0;

  const keysHeld = () => anyKey(keysFrom(scene.heldKeys));

  /** Moves the boat, wake, ripples and plucked cables on by dt seconds. */
  const sail = (view: View, dt: number) => {
    const boat = stepBoat(
      scene.boat ?? startingBoat(view),
      keysFrom(scene.heldKeys),
      dt,
      view,
    );
    scene.boat = boat;
    scene.wake = stepWake(scene.wake, boat, dt);
    scene.rings = ageRings(scene.rings, dt);
    scene.plucks = agePlucks(scene.plucks, dt);
  };

  /** Sizes the canvas, then redraws the static layers and one frame. */
  const render = () => {
    if (scene.destroyed) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const D = Math.min(scene.maxPixelRatio, globalThis.devicePixelRatio || 1);
    const W = Math.round(width * D);
    const H = Math.round(height * D);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const where = track();
    const painted = `${W}x${H}@${D} ${where.left},${where.width} ${scene.hour}`;
    if (painted === scene.painted) return;
    scene.painted = painted;
    const view = createView(canvas.width, canvas.height, D);
    scene.view = view;
    scene.look = lookAt(scene.hour);
    scene.orb = orbPosition(scene.hour, view, where);
    paintStatic(scene, view);
    sail(view, 0);
    paintFrame(scene, view, scene.time);
  };

  const tick = (ms: number) => {
    const { loop, view } = scene;
    loop.frame = requestAnimationFrame(tick);
    if (!view) return;
    const moving = busy();
    if (!worldMoves() && !moving && !keysHeld()) {
      // Only the visitor moves things now: stop until they do.
      cancelAnimationFrame(loop.frame);
      loop.frame = 0;
      return;
    }
    if (ms - loop.last < (moving ? BUSY_FRAME_MS : FRAME_MS)) return;
    const dt = Math.min(MAX_STEP, (ms - loop.last) / 1000);
    loop.last = ms;
    if (worldMoves()) scene.time += dt;
    sail(view, dt);
    paintFrame(scene, view, scene.time);
  };

  /** Runs the animation only while it can be seen and has something to show. */
  const updateLoop = () => {
    const { loop } = scene;
    const run =
      !scene.destroyed &&
      scene.view !== null &&
      loop.onScreen &&
      loop.pageVisible &&
      (worldMoves() || busy() || keysHeld());
    if (run && !loop.frame) loop.frame = requestAnimationFrame(tick);
    if (!run && loop.frame) {
      cancelAnimationFrame(loop.frame);
      loop.frame = 0;
    }
  };

  // ---- The opening (started at the end of mount) ----

  let opening: Opening | null = null;
  let openingState: OpeningState | null = null;
  const setOpening = (state: OpeningState) => {
    openingState = state;
    options.onOpening?.(state);
  };
  /** Ends the opening for good, if it is still playing. */
  const endOpening = (state: "ended" | "off") => {
    if (!opening) return;
    opening.cancel();
    opening = null;
    if (openingState !== "hint") setOpening(state);
  };

  // ---- Input ----

  const firstUse = () => {
    endOpening("ended");
    const callback = scene.onFirstUse;
    scene.onFirstUse = null;
    callback?.();
  };

  /** CSS pixels on the canvas to device pixels. */
  const toDevice = (x: number, y: number): [number, number] => {
    const box = canvas.getBoundingClientRect();
    const view = scene.view;
    if (!view || !box.width || !box.height) return [x, y];
    return [(x / box.width) * view.W, (y / box.height) * view.H];
  };

  const goTo = (view: View, x: number, y: number) => {
    if (!scene.boat) return;
    scene.boat = { ...scene.boat, goal: goalAt(view, x, y) };
  };

  /** Vibrates a cable; with sound only when a touch started it. */
  const pluckCable = (cable: CableId, sound: boolean) => {
    scene.plucks = addPluck(scene.plucks, cable);
    if (!sound) return;
    try {
      scene.audio ??= new AudioContext();
      if (scene.audio.state !== "running") resumeAudio();
      playNote(scene.audio, cable.i);
    } catch {
      // No sound, but the cable still vibrates.
    }
  };

  const resumeAudio = () => {
    scene.audio?.resume().catch(() => {});
  };

  /** Plucks the cable under a point, once per press (dragging across plucks each in turn). */
  const strum = (view: View, x: number, y: number) => {
    const cable = cableAt(view, x, y);
    if (!cable) return false;
    const id = `${cable.s},${cable.i}`;
    if (scene.pointer.plucked.has(id)) return false;
    scene.pointer.plucked.add(id);
    pluckCable(cable, true);
    return true;
  };

  const pointOf = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return toDevice(event.clientX - box.left, event.clientY - box.top);
  };

  /** A press on the scene (device px): sail on the water, pluck elsewhere. */
  const press = (view: View, x: number, y: number) => {
    scene.pointer.plucked = new Set();
    if (isWater(view, y)) {
      scene.pointer.held = "water";
      const w = distanceAt(view, y);
      const strength = Math.max(0.35, Math.min(1.6, w / 260));
      scene.rings = addRing(
        scene.rings,
        ((x - view.CX) * w) / view.F,
        w,
        strength,
      );
      goTo(view, x, y);
      firstUse();
    } else {
      scene.pointer.held = "cable";
      if (strum(view, x, y)) firstUse();
    }
    updateLoop();
  };

  /** How far a finger moves sideways before a touch counts as a drag, in CSS px. */
  const DRAG_START = 10;

  const onPointerDown = (event: PointerEvent) => {
    const view = scene.view;
    if (!view || !event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const { pointer } = scene;
    pointer.id = event.pointerId;
    const [x, y] = pointOf(event);
    if (event.pointerType === "mouse") {
      press(view, x, y);
    } else {
      // A touch may be the start of a scroll (touch-action: pan-y): wait for
      // the finger to lift, or to move sideways, before acting on it.
      pointer.pending = {
        x,
        y,
        clientX: event.clientX,
        clientY: event.clientY,
      };
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const view = scene.view;
    if (!view) return;
    const [x, y] = pointOf(event);
    // Off the water and the cables there is nothing to touch: no pointer cursor.
    canvas.toggleAttribute(
      "data-idle",
      !isWater(view, y) && !cableAt(view, x, y),
    );
    const { pointer } = scene;
    if (pointer.id === null && event.pointerType === "mouse") {
      hover(view, x, y);
    }
    if (event.pointerId !== pointer.id) return;
    // The button came up where we couldn't hear it (over a context menu, say).
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      release();
      return;
    }
    const pending = pointer.pending;
    if (pending) {
      const dx = Math.abs(event.clientX - pending.clientX);
      const dy = Math.abs(event.clientY - pending.clientY);
      if (dx < DRAG_START || dx < dy) return;
      pointer.pending = null;
      press(view, pending.x, pending.y);
    }
    if (pointer.held === "water") {
      goTo(view, x, Math.max(y, view.HY + 4 * view.D));
    } else if (pointer.held === "cable") {
      strum(view, x, y);
    }
    updateLoop();
  };

  /** Draws one frame now if the animation isn't running to draw it. */
  const redraw = (view: View) => {
    if (!scene.loop.frame) paintFrame(scene, view, scene.time);
  };

  /**
   * A mouse moving over the scene before any press: the cable under it glows
   * and the water ripples gently behind it. Never a sound.
   */
  const hover = (view: View, x: number, y: number) => {
    const { hover } = scene;
    const cable = isWater(view, y) ? null : cableAt(view, x, y);
    if (!sameCable(cable, hover.cable)) {
      hover.cable = cable;
      redraw(view);
    }
    if (scene.loop.reducedMotion || !hoverRingDue(view, x, y, hover.lastRing))
      return;
    hover.lastRing = [x, y];
    const w = distanceAt(view, y);
    scene.rings = addRing(
      scene.rings,
      ((x - view.CX) * w) / view.F,
      w,
      hoverStrength(w),
    );
    updateLoop();
  };

  const onPointerLeave = () => {
    const view = scene.view;
    if (!view || !scene.hover.cable) return;
    scene.hover.cable = null;
    redraw(view);
  };

  const release = () => {
    const { pointer } = scene;
    pointer.id = null;
    pointer.pending = null;
    pointer.held = null;
  };

  const onPointerUp = (event: PointerEvent) => {
    const { pointer, view } = scene;
    if (event.pointerId !== pointer.id) return;
    // A tap: the finger lifted without scrolling.
    if (pointer.pending && view)
      press(view, pointer.pending.x, pointer.pending.y);
    release();
    // Mobile browsers start audio only from a gesture that ends, like this one.
    if (scene.audio && scene.audio.state !== "running") resumeAudio();
  };

  const onPointerCancel = (event: PointerEvent) => {
    // The browser took the touch over to scroll: it was never a tap.
    if (event.pointerId === scene.pointer.id) release();
  };

  const setKeys = (keys: Iterable<string>) => {
    const next = new Set([...keys].filter((key) => ARROWS.has(key)));
    const released = [...scene.heldKeys].some((key) => !next.has(key));
    scene.heldKeys = next;
    // Letting go of an arrow stops steering; the boat drifts to a halt.
    if (released && scene.boat) scene.boat = { ...scene.boat, goal: null };
    updateLoop();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Leave shortcuts such as Alt+Left (back) to the browser.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!ARROWS.has(event.key)) return;
    event.preventDefault();
    setKeys([...scene.heldKeys, event.key]);
    firstUse();
  };

  const onKeyUp = (event: KeyboardEvent) => {
    // macOS sends no keyup for keys released while Cmd is down.
    if (event.key === "Meta") setKeys([]);
    if (!ARROWS.has(event.key)) return;
    setKeys([...scene.heldKeys].filter((key) => key !== event.key));
  };

  const onBlur = () => setKeys([]);

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("blur", onBlur);
  globalThis.addEventListener("pointerup", onPointerUp);
  globalThis.addEventListener("pointercancel", onPointerCancel);

  // ---- Size, visibility and motion preferences ----

  const resizeObserver = new ResizeObserver(() => {
    render();
    updateLoop();
  });

  // Moving the window to a screen with another pixel ratio changes no size.
  let ratioQuery: MediaQueryList | null = null;
  const onPixelRatio = () => {
    render();
    watchPixelRatio();
  };
  const watchPixelRatio = () => {
    ratioQuery?.removeEventListener("change", onPixelRatio);
    ratioQuery = matchMedia(
      `(resolution: ${globalThis.devicePixelRatio || 1}dppx)`,
    );
    ratioQuery.addEventListener("change", onPixelRatio);
  };
  watchPixelRatio();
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
    // Motion unwelcome now: no more opening, and the hint shows at once.
    if (event.matches) endOpening("off");
    updateLoop();
  };
  motionQuery?.addEventListener("change", onMotion);

  render();
  updateLoop();

  // ---- The opening: three taps on the water, then the hint ----

  if (scene.loop.reducedMotion || scene.fixedTime) {
    setOpening("off");
  } else {
    setOpening("waiting");
    opening = startOpening({
      ready: () =>
        !scene.destroyed &&
        scene.view !== null &&
        scene.loop.onScreen &&
        scene.loop.pageVisible,
      tap(n) {
        const view = scene.view;
        if (!view) return null;
        const [x, y] = tapPoint(view, n);
        const w = distanceAt(view, y);
        scene.rings = addRing(
          scene.rings,
          ((x - view.CX) * w) / view.F,
          w,
          tapStrength(view, y),
        );
        setOpening(String(n + 1) as OpeningState);
        updateLoop();
        return [x, y];
      },
      sail([x, y]) {
        const view = scene.view;
        if (!view) return;
        goTo(view, x, y);
        updateLoop();
      },
      showHint() {
        opening = null;
        setOpening("hint");
      },
    });
  }

  return {
    setHour(hour) {
      const next = clampHour(hour);
      if (next === scene.hour && scene.view) return;
      scene.hour = next;
      render();
    },
    setGoal(x, y) {
      const view = scene.view;
      if (!view || scene.destroyed) return false;
      const [dx, dy] = toDevice(x, y);
      if (!isWater(view, dy)) return false;
      goTo(view, dx, dy);
      updateLoop();
      return true;
    },
    pluck(x, y) {
      const view = scene.view;
      if (!view || scene.destroyed) return false;
      const cable = cableAt(view, ...toDevice(x, y));
      if (!cable) return false;
      // Sound only inside a visitor's gesture: never from code alone.
      pluckCable(
        cable,
        globalThis.navigator?.userActivation?.isActive ?? false,
      );
      updateLoop();
      return true;
    },
    setKeys(keys) {
      if (!scene.destroyed) setKeys(keys);
    },
    instrument() {
      return {
        audio() {
          if (scene.destroyed) throw new Error("The scene has gone");
          scene.audio ??= new AudioContext();
          if (scene.audio.state !== "running") resumeAudio();
          return scene.audio;
        },
        ring(side, i) {
          if (scene.destroyed) return;
          scene.plucks = addPluck(scene.plucks, { s: side, i });
          updateLoop();
        },
        touched() {
          if (!scene.destroyed) firstUse();
        },
      };
    },
    resize: render,
    destroy() {
      if (scene.destroyed) return;
      scene.destroyed = true;
      opening?.cancel();
      opening = null;
      updateLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery?.removeEventListener("change", onMotion);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("blur", onBlur);
      globalThis.removeEventListener("pointerup", onPointerUp);
      globalThis.removeEventListener("pointercancel", onPointerCancel);
      ratioQuery?.removeEventListener("change", onPixelRatio);
      scene.audio?.close().catch(() => {});
      scene.audio = null;
      // Release the offscreen canvases' memory.
      for (const c of [still, mirror, span]) {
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
