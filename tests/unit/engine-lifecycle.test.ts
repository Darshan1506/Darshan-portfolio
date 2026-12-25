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
  let drawn = 0;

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
      getBoundingClientRect: () => ({ left: 0, width: 800 }),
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
    drawn: () => drawn,
    /** Everything the engine is still holding on to. */
    held: () =>
      frames.size +
      observers.size +
      documentListeners.size +
      motionListeners.size,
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
    expect(env.motionListeners.size).toBe(1);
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
    for (const fn of env.motionListeners) fn({ matches: true });
    expect(env.frames.size).toBe(0);
  });

  it("never animates with reduced motion, but still redraws for a new hour", () => {
    const scene = mount(env.canvas(), { ...options, reducedMotion: true });
    expect(env.frames.size).toBe(0);
    expect(env.motionListeners.size).toBe(0);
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
