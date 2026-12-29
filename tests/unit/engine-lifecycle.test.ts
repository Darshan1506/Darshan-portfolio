/**
 * The engine's lifecycle, in Node with small fakes for the browser APIs it
 * uses. The fakes record every animation frame, observer and listener, so we
 * can check that destroy() leaves nothing behind.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CanvasUnsupportedError,
  type MountOptions,
  mount,
} from "@/features/sea-link/engine";

type Listener = (event: { matches: boolean }) => void;

function createEnvironment() {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 1;
  const observers = new Set<FakeObserver>();
  const documentListeners = new Set<() => void>();
  const motionListeners = new Set<Listener>();
  /** Listeners on the canvas and the window, by event type. */
  const inputListeners = new Map<string, Set<(event: unknown) => void>>();
  const audio: FakeAudio[] = [];
  let drawn = 0;

  class FakeAudio {
    closed = false;
    notes = 0;
    state = "suspended";
    currentTime = 0;
    destination = {};
    constructor() {
      audio.push(this);
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
    close() {
      this.closed = true;
      return Promise.resolve();
    }
    createOscillator() {
      this.notes++;
      return {
        type: "",
        frequency: { value: 0 },
        connect: (node: unknown) => node,
        start() {},
        stop() {},
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect: (node: unknown) => node,
      };
    }
  }

  const listen = (type: string, fn: (event: unknown) => void) => {
    const set = inputListeners.get(type) ?? new Set();
    set.add(fn);
    inputListeners.set(type, set);
  };
  const unlisten = (type: string, fn: (event: unknown) => void) =>
    inputListeners.get(type)?.delete(fn);

  class FakeObserver {
    observed = new Set<unknown>();
    constructor(readonly callback: (entries: unknown[]) => void) {}
    observe(target: unknown) {
      this.observed.add(target);
      observers.add(this);
    }
    disconnect() {
      this.observed.clear();
      observers.delete(this);
    }
  }

  const context = () =>
    new Proxy({} as Record<string | symbol, unknown>, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (
          prop === "createLinearGradient" ||
          prop === "createRadialGradient"
        ) {
          return () => ({ addColorStop() {} });
        }
        if (prop === "clearRect") return () => drawn++;
        return () => {};
      },
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
    });

  const canvas = (supported = true) =>
    ({
      width: 0,
      height: 0,
      clientWidth: 800,
      clientHeight: 300,
      getContext: () => (supported ? context() : null),
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 300,
      }),
      addEventListener: listen,
      removeEventListener: unlisten,
      toggleAttribute() {},
    }) as unknown as HTMLCanvasElement;

  const fakeDocument = {
    visibilityState: "visible" as DocumentVisibilityState,
    addEventListener: (_: string, fn: () => void) => documentListeners.add(fn),
    removeEventListener: (_: string, fn: () => void) =>
      documentListeners.delete(fn),
    createElement: () => canvas(),
  };

  vi.stubGlobal("document", fakeDocument);
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(nextFrame, fn);
    return nextFrame++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("addEventListener", listen);
  vi.stubGlobal("removeEventListener", unlisten);
  vi.stubGlobal("AudioContext", FakeAudio);
  vi.stubGlobal("ResizeObserver", FakeObserver);
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: (_: string, fn: Listener) => motionListeners.add(fn),
    removeEventListener: (_: string, fn: Listener) =>
      motionListeners.delete(fn),
  }));

  return {
    canvas,
    document: fakeDocument,
    frames,
    observers,
    documentListeners,
    motionListeners,
    audio,
    drawn: () => drawn,
    /** Sends an event to the canvas's or window's listeners. */
    fire(type: string, event: object = {}) {
      for (const fn of inputListeners.get(type) ?? []) {
        fn({
          preventDefault() {},
          isPrimary: true,
          pointerId: 1,
          button: 0,
          pointerType: "mouse",
          ...event,
        });
      }
    },
    inputListeners: () =>
      [...inputListeners.values()].reduce((n, set) => n + set.size, 0),
    /** Everything the engine is still holding on to. */
    held: () =>
      frames.size +
      observers.size +
      documentListeners.size +
      motionListeners.size +
      [...inputListeners.values()].reduce((n, set) => n + set.size, 0),
    /** Runs pending animation frames at a timestamp. */
    tick(ms: number) {
      const pending = [...frames.values()];
      frames.clear();
      for (const fn of pending) fn(ms);
    },
    intersection(isIntersecting: boolean) {
      for (const observer of observers) {
        observer.callback([{ isIntersecting }]);
      }
    },
  };
}

let env: ReturnType<typeof createEnvironment>;
const options: MountOptions = { hour: 12 };

beforeEach(() => {
  env = createEnvironment();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("mount and destroy", () => {
  it("draws straight away and starts the animation", () => {
    mount(env.canvas(), options);
    expect(env.drawn()).toBe(1);
    expect(env.frames.size).toBe(1);
    expect(env.documentListeners.size).toBe(1);
    // Reduced motion, and the pixel ratio (a move to another screen).
    expect(env.motionListeners.size).toBe(2);
  });

  it("destroy removes every frame, observer and listener", () => {
    const scene = mount(env.canvas(), options);
    expect(env.held()).toBeGreaterThan(0);
    scene.destroy();
    expect(env.held()).toBe(0);
  });

  it("destroy is safe to call twice", () => {
    const scene = mount(env.canvas(), options);
    scene.destroy();
    expect(() => scene.destroy()).not.toThrow();
    expect(env.held()).toBe(0);
  });

  it("survives Strict Mode's mount, destroy, mount", () => {
    const canvas = env.canvas();
    mount(canvas, options).destroy();
    expect(env.held()).toBe(0);

    const second = mount(canvas, options);
    expect(env.frames.size).toBe(1);
    env.tick(1000);
    expect(env.frames.size).toBe(1);

    second.destroy();
    expect(env.held()).toBe(0);
  });

  it("does nothing after destroy, even if a late callback fires", () => {
    const scene = mount(env.canvas(), options);
    const resize = [...env.observers][0];
    scene.destroy();
    const before = env.drawn();
    resize?.callback([]);
    scene.setHour(20);
    expect(env.drawn()).toBe(before);
  });

  it("throws CanvasUnsupportedError without a 2D context", () => {
    expect(() => mount(env.canvas(false), options)).toThrow(
      CanvasUnsupportedError,
    );
    expect(env.held()).toBe(0);
  });
});

describe("animation", () => {
  it("runs at no more than 25 frames per second", () => {
    mount(env.canvas(), options);
    const start = env.drawn();
    for (let ms = 1000; ms <= 2000; ms += 1000 / 60) env.tick(ms);
    expect(env.drawn() - start).toBeLessThanOrEqual(25);
    expect(env.drawn() - start).toBeGreaterThanOrEqual(19);
  });

  it("pauses while the tab is hidden", () => {
    mount(env.canvas(), options);
    env.document.visibilityState = "hidden";
    for (const fn of env.documentListeners) fn();
    expect(env.frames.size).toBe(0);
    env.document.visibilityState = "visible";
    for (const fn of env.documentListeners) fn();
    expect(env.frames.size).toBe(1);
  });

  it("pauses while off screen", () => {
    mount(env.canvas(), options);
    env.intersection(false);
    expect(env.frames.size).toBe(0);
    env.intersection(true);
    expect(env.frames.size).toBe(1);
  });

  it("stops when reduced motion is switched on", () => {
    mount(env.canvas(), options);
    for (const fn of [...env.motionListeners]) fn({ matches: true });
    expect(env.frames.size).toBe(0);
  });

  it("never animates with reduced motion, but still redraws for a new hour", () => {
    const scene = mount(env.canvas(), { ...options, reducedMotion: true });
    expect(env.frames.size).toBe(0);
    // Only the pixel-ratio listener.
    expect(env.motionListeners.size).toBe(1);
    const before = env.drawn();
    scene.setHour(19);
    expect(env.drawn()).toBe(before + 1);
  });

  it("holds still with a fixed clock", () => {
    mount(env.canvas(), { ...options, time: 3 });
    expect(env.frames.size).toBe(0);
  });

  it("ignores a resize that changes nothing, such as the observer's first call", () => {
    const canvas = env.canvas();
    mount(canvas, options);
    const before = env.drawn();
    for (const observer of env.observers) observer.callback([]);
    expect(env.drawn()).toBe(before);

    Object.assign(canvas, { clientWidth: 640 });
    for (const observer of env.observers) observer.callback([]);
    expect(env.drawn()).toBe(before + 1);
  });

  it("redraws only when the hour actually changes", () => {
    const scene = mount(env.canvas(), options);
    const before = env.drawn();
    scene.setHour(12);
    expect(env.drawn()).toBe(before);
    scene.setHour(12.5);
    expect(env.drawn()).toBe(before + 1);
  });
});

/** A point on the near cables of an 800 × 300 canvas, from the engine's own geometry. */
async function cablePoint() {
  const { cableEnds } = await import("@/features/sea-link/engine/cables");
  const { createView } = await import("@/features/sea-link/engine/projection");
  const [a, b] = cableEnds(createView(800, 300, 1), { s: 1, i: 20 });
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}

describe("interaction", () => {
  const calm = { ...options, reducedMotion: true };
  /** A point on the water, in CSS px (the horizon is 70% down). */
  const water = { x: 600, y: 270 };

  it("listens for pointer and keys, and stops listening on destroy", () => {
    const scene = mount(env.canvas(), options);
    expect(env.inputListeners()).toBe(8);
    scene.destroy();
    expect(env.inputListeners()).toBe(0);
  });

  it("with reduced motion, animates only after a tap, then stops again", () => {
    const scene = mount(env.canvas(), calm);
    expect(env.frames.size).toBe(0);
    expect(scene.setGoal(water.x, water.y)).toBe(true);
    expect(env.frames.size).toBe(1);
    let ms = 1000;
    for (; ms < 120_000 && env.frames.size; ms += 16) env.tick(ms);
    expect(env.frames.size).toBe(0);
  });

  it("runs at the full frame rate while the boat moves", () => {
    const scene = mount(env.canvas(), calm);
    scene.setGoal(water.x, water.y);
    const start = env.drawn();
    for (let ms = 1000; ms <= 2000; ms += 1000 / 60) env.tick(ms);
    expect(env.drawn() - start).toBeGreaterThan(50);
  });

  it("does not sail for a tap on the sky", () => {
    const scene = mount(env.canvas(), calm);
    expect(scene.setGoal(400, 40)).toBe(false);
    expect(env.frames.size).toBe(0);
  });

  it("steers while an arrow key is held", () => {
    const scene = mount(env.canvas(), calm);
    scene.setKeys(["ArrowRight", "KeyA"]);
    expect(env.frames.size).toBe(1);
    env.tick(1000);
    expect(env.frames.size).toBe(1);
    scene.setKeys([]);
    for (let ms = 1016; ms < 120_000 && env.frames.size; ms += 16) env.tick(ms);
    expect(env.frames.size).toBe(0);
  });

  it("takes arrow keys from the canvas, and calls onFirstUse once", () => {
    const onFirstUse = vi.fn();
    mount(env.canvas(), { ...calm, onFirstUse });
    env.fire("keydown", { key: "Tab" });
    expect(onFirstUse).not.toHaveBeenCalled();
    env.fire("keydown", { key: "ArrowUp" });
    env.fire("keyup", { key: "ArrowUp" });
    env.fire("pointerdown", { clientX: water.x, clientY: water.y });
    expect(onFirstUse).toHaveBeenCalledTimes(1);
  });

  it("makes no sound until a cable is touched, and closes it on destroy", async () => {
    const point = await cablePoint();
    const scene = mount(env.canvas(), calm);
    scene.setGoal(water.x, water.y);
    env.fire("pointerdown", { clientX: water.x, clientY: water.y });
    env.fire("pointerup");
    expect(env.audio).toHaveLength(0);

    env.fire("pointerdown", { clientX: point.x, clientY: point.y });
    env.fire("pointerup");
    expect(env.audio).toHaveLength(1);
    expect(env.audio[0]?.notes).toBe(3);
    expect(env.audio[0]?.state).toBe("running");
    env.fire("pointerdown", { clientX: point.x, clientY: point.y });
    expect(env.audio).toHaveLength(1);

    scene.destroy();
    expect(env.audio[0]?.closed).toBe(true);
  });

  it("a pluck from code alone shakes the cable but makes no sound", async () => {
    const point = await cablePoint();
    const scene = mount(env.canvas(), calm);
    expect(scene.pluck(point.x, point.y)).toBe(true);
    expect(env.audio).toHaveLength(0);
    expect(env.frames.size).toBe(1);
  });

  it("plucks each cable once per drag", async () => {
    const point = await cablePoint();
    mount(env.canvas(), calm);
    env.fire("pointerdown", { clientX: point.x, clientY: point.y });
    env.fire("pointermove", {
      buttons: 1,
      clientX: point.x,
      clientY: point.y + 1,
    });
    expect(env.audio[0]?.notes).toBe(3);
    // Back and forth across a neighbour, then back onto the first: once each.
    env.fire("pointermove", {
      buttons: 1,
      clientX: point.x + 30,
      clientY: point.y,
    });
    const afterNeighbour = env.audio[0]?.notes ?? 0;
    env.fire("pointermove", { buttons: 1, clientX: point.x, clientY: point.y });
    expect(env.audio[0]?.notes).toBe(afterNeighbour);
    // A new press plucks it again.
    env.fire("pointerup");
    env.fire("pointerdown", { clientX: point.x, clientY: point.y });
    expect(env.audio[0]?.notes).toBe(afterNeighbour + 3);
  });

  it("acts on a touch only once it is a tap, not the start of a scroll", async () => {
    const point = await cablePoint();
    const onFirstUse = vi.fn();
    mount(env.canvas(), { ...calm, onFirstUse });
    const touch = { pointerType: "touch" };

    // Down, then the browser takes over to scroll: nothing happens.
    env.fire("pointerdown", { ...touch, clientX: water.x, clientY: water.y });
    env.fire("pointermove", {
      ...touch,
      clientX: water.x,
      clientY: water.y - 30,
    });
    env.fire("pointercancel", touch);
    env.fire("pointerdown", { ...touch, clientX: point.x, clientY: point.y });
    env.fire("pointercancel", touch);
    expect(env.frames.size).toBe(0);
    expect(env.audio).toHaveLength(0);
    expect(onFirstUse).not.toHaveBeenCalled();

    // Down and up: a tap.
    env.fire("pointerdown", { ...touch, clientX: water.x, clientY: water.y });
    env.fire("pointerup", touch);
    expect(env.frames.size).toBe(1);
    expect(onFirstUse).toHaveBeenCalledTimes(1);
  });

  it("a sideways touch drag sails at once", () => {
    mount(env.canvas(), calm);
    const touch = { pointerType: "touch" };
    env.fire("pointerdown", { ...touch, clientX: water.x, clientY: water.y });
    env.fire("pointermove", {
      ...touch,
      clientX: water.x + 4,
      clientY: water.y,
    });
    expect(env.frames.size).toBe(0);
    env.fire("pointermove", {
      ...touch,
      clientX: water.x + 20,
      clientY: water.y,
    });
    expect(env.frames.size).toBe(1);
  });

  it("ignores right clicks, second fingers and shortcut keys", () => {
    const onFirstUse = vi.fn();
    mount(env.canvas(), { ...calm, onFirstUse });
    env.fire("pointerdown", { button: 2, clientX: water.x, clientY: water.y });
    env.fire("pointerdown", {
      isPrimary: false,
      pointerType: "touch",
      clientX: water.x,
      clientY: water.y,
    });
    env.fire("pointerup", { isPrimary: false, pointerType: "touch" });
    env.fire("keydown", { key: "ArrowRight", metaKey: true });
    env.fire("keydown", { key: "ArrowLeft", altKey: true });
    expect(env.frames.size).toBe(0);
    expect(onFirstUse).not.toHaveBeenCalled();
  });

  it("comes to rest after a tap where the boat can't go, such as the canvas edge", () => {
    const scene = mount(env.canvas(), calm);
    for (const [x, y] of [
      [2, 290],
      [798, 290],
      [400, 222],
    ] as const) {
      scene.setGoal(x, y);
      let ms = 1000;
      for (; ms < 200_000 && env.frames.size; ms += 16) env.tick(ms);
      expect(env.frames.size).toBe(0);
    }
  });

  it("ignores a pluck away from the cables", () => {
    const scene = mount(env.canvas(), calm);
    expect(scene.pluck(5, 5)).toBe(false);
    expect(env.audio).toHaveLength(0);
  });
});

describe("hover, with a mouse before any press", () => {
  const calm = { ...options, reducedMotion: true };
  const move = (x: number, y: number, extra: object = {}) =>
    env.fire("pointermove", { clientX: x, clientY: y, buttons: 0, ...extra });

  it("the cable under the mouse glows, redrawn once, with no sound", async () => {
    const point = await cablePoint();
    mount(env.canvas(), calm);
    const before = env.drawn();
    move(point.x, point.y);
    expect(env.drawn()).toBe(before + 1);
    // Along the same cable: nothing to redraw.
    move(point.x, point.y + 0.5);
    expect(env.drawn()).toBe(before + 1);
    // Off it, onto the sky: the glow goes.
    move(20, 20);
    expect(env.drawn()).toBe(before + 2);
    expect(env.audio).toHaveLength(0);
    // Nothing moves: no animation for a glow.
    expect(env.frames.size).toBe(0);
  });

  it("leaving the canvas clears the glow", async () => {
    const point = await cablePoint();
    mount(env.canvas(), calm);
    move(point.x, point.y);
    const before = env.drawn();
    env.fire("pointerleave");
    expect(env.drawn()).toBe(before + 1);
    env.fire("pointerleave");
    expect(env.drawn()).toBe(before + 1);
  });

  it("not with reduced motion: rings only answer a press", () => {
    mount(env.canvas(), calm);
    for (let x = 100; x < 700; x += 80) move(x, 260);
    expect(env.frames.size).toBe(0);
  });

  it("small rings follow it over the water, every 70 px, then fade and stop", () => {
    mount(env.canvas(), { ...calm, reducedMotion: false, time: 5 });
    expect(env.frames.size).toBe(0);
    move(100, 260);
    expect(env.frames.size).toBe(1);
    let ms = 1000;
    for (; ms < 60_000 && env.frames.size; ms += 16) env.tick(ms);
    expect(env.frames.size).toBe(0);
    // Moving less than 70 px adds no ring.
    move(150, 260);
    expect(env.frames.size).toBe(0);
    move(180, 260);
    expect(env.frames.size).toBe(1);
  });

  it("never from a touch", async () => {
    const point = await cablePoint();
    mount(env.canvas(), { ...calm, reducedMotion: false, time: 5 });
    const before = env.drawn();
    move(point.x, point.y, { pointerType: "touch" });
    move(100, 260, { pointerType: "touch" });
    expect(env.drawn()).toBe(before);
    expect(env.frames.size).toBe(0);
  });

  it("not while the mouse button is held: then it is sailing or strumming", async () => {
    const point = await cablePoint();
    mount(env.canvas(), calm);
    env.fire("pointerdown", { clientX: 20, clientY: 20 });
    const before = env.drawn();
    move(point.x, point.y, { buttons: 1 });
    // A strum, not a glow: the plucked cable sets the scene moving instead.
    expect(env.drawn()).toBe(before);
    expect(env.frames.size).toBe(1);
  });

  it("is not a first use: the opening carries on and the hint still comes", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const states: string[] = [];
    const onFirstUse = vi.fn();
    mount(env.canvas(), {
      ...options,
      onFirstUse,
      onOpening: (s) => states.push(s),
    });
    for (let x = 100; x < 700; x += 80) move(x, 260);
    vi.advanceTimersByTime(60_000);
    expect(onFirstUse).not.toHaveBeenCalled();
    expect(states.at(-1)).toBe("hint");
    vi.useRealTimers();
  });
});

describe("the opening", () => {
  /** A point on the water, in CSS px (the horizon is 70% down). */
  const water = { x: 600, y: 270 };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("plays three taps with the boat following, then asks for the hint, once", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    expect(states).toEqual(["waiting"]);
    vi.advanceTimersByTime(2001);
    expect(states).toEqual(["waiting", "1"]);
    // The tap's ripples set the scene moving.
    expect(env.frames.size).toBe(1);
    vi.advanceTimersByTime(60_000);
    expect(states).toEqual(["waiting", "1", "2", "3", "hint"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("the first touch ends it for good: no more taps, no hint", () => {
    const states: string[] = [];
    const onFirstUse = vi.fn();
    mount(env.canvas(), {
      ...options,
      onFirstUse,
      onOpening: (s) => states.push(s),
    });
    vi.advanceTimersByTime(3000);
    env.fire("pointerdown", { clientX: water.x, clientY: water.y });
    expect(states).toEqual(["waiting", "1", "ended"]);
    expect(onFirstUse).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(states.at(-1)).toBe("ended");
  });

  it("an arrow key ends it too", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    env.fire("keydown", { key: "ArrowLeft" });
    expect(states).toEqual(["waiting", "ended"]);
    vi.advanceTimersByTime(60_000);
    expect(states).toEqual(["waiting", "ended"]);
  });

  it("touching after it ends changes nothing", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    vi.advanceTimersByTime(60_000);
    env.fire("pointerdown", { clientX: water.x, clientY: water.y });
    expect(states.at(-1)).toBe("hint");
  });

  it("waits while off screen, then plays", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    env.intersection(false);
    vi.advanceTimersByTime(10_000);
    expect(states).toEqual(["waiting"]);
    env.intersection(true);
    vi.advanceTimersByTime(701);
    expect(states).toEqual(["waiting", "1"]);
  });

  it("waits while the tab is hidden", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    env.document.visibilityState = "hidden";
    for (const fn of env.documentListeners) fn();
    vi.advanceTimersByTime(10_000);
    expect(states).toEqual(["waiting"]);
  });

  it("none with reduced motion: the hint shows straight away", () => {
    const states: string[] = [];
    mount(env.canvas(), {
      ...options,
      reducedMotion: true,
      onOpening: (s) => states.push(s),
    });
    expect(states).toEqual(["off"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops if reduced motion is switched on while it plays", () => {
    const states: string[] = [];
    mount(env.canvas(), { ...options, onOpening: (s) => states.push(s) });
    vi.advanceTimersByTime(2500);
    // A copy: the pixel-ratio watcher re-registers itself when called.
    for (const fn of [...env.motionListeners]) fn({ matches: true });
    expect(states).toEqual(["waiting", "1", "off"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("destroy clears its timers, also under Strict Mode's mount, destroy, mount", () => {
    const states: string[] = [];
    const first = mount(env.canvas(), {
      ...options,
      onOpening: (s) => states.push(`a ${s}`),
    });
    first.destroy();
    expect(vi.getTimerCount()).toBe(0);
    const second = mount(env.canvas(), {
      ...options,
      onOpening: (s) => states.push(`b ${s}`),
    });
    vi.advanceTimersByTime(60_000);
    expect(states).toEqual([
      "a waiting",
      "b waiting",
      "b 1",
      "b 2",
      "b 3",
      "b hint",
    ]);
    second.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
