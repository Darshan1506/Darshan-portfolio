import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OPENING,
  startOpening,
  TAPS,
  tapPoint,
  tapStrength,
} from "@/features/sea-link/engine/intro";
import type { Point } from "@/features/sea-link/engine/projection";
import { createView } from "@/features/sea-link/engine/projection";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Hooks that log what happened, and when (ms since the start). */
function recorder(ready: () => boolean = () => true) {
  const log: string[] = [];
  const start = Date.now();
  // To the nearest 10 ms: a 0 ms timeout may run a millisecond late.
  const at = () => Math.round((Date.now() - start) / 10) * 10;
  return {
    log,
    hooks: {
      ready,
      tap(n: number): Point {
        log.push(`tap ${n + 1} at ${at()}`);
        return [n, n];
      },
      sail(point: Point) {
        log.push(`sail ${point[0] + 1} at ${at()}`);
      },
      showHint() {
        log.push(`hint at ${at()}`);
      },
    },
  };
}

describe("the opening", () => {
  it("is ported exactly: taps 2.7 s apart, the boat 0.35 s behind, the hint at 8.5 s", () => {
    expect(OPENING).toEqual({
      start: 2000,
      retry: 700,
      gap: 2700,
      follow: 350,
      hint: 8500,
    });
    expect(TAPS).toEqual([
      [-0.13, 0.4],
      [0.07, 0.62],
      [0.22, 0.5],
    ]);
  });

  it("starts 2 s after load and plays the three taps, then the hint, once", () => {
    vi.setSystemTime(0);
    const { log, hooks } = recorder();
    startOpening(hooks);
    vi.advanceTimersByTime(60_000);
    expect(log).toEqual([
      "tap 1 at 2000",
      "sail 1 at 2350",
      "tap 2 at 4700",
      "sail 2 at 5050",
      "tap 3 at 7400",
      "sail 3 at 7750",
      "hint at 10500",
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits while it can't be seen, then plays", () => {
    vi.setSystemTime(0);
    let seen = false;
    const { log, hooks } = recorder(() => seen);
    startOpening(hooks);
    vi.advanceTimersByTime(10_000);
    expect(log).toEqual([]);
    seen = true;
    // It checks again every 0.7 s: 2000 + 12 x 700 = 10400 is the first look
    // after it can be seen.
    vi.advanceTimersByTime(700);
    expect(log).toEqual(["tap 1 at 10400"]);
    vi.advanceTimersByTime(60_000);
    expect(log.at(-1)).toBe("hint at 18900");
  });

  it("a cancel ends it for good: no more taps, no sailing, no hint", () => {
    vi.setSystemTime(0);
    const { log, hooks } = recorder();
    const opening = startOpening(hooks);
    vi.advanceTimersByTime(2100);
    expect(log).toEqual(["tap 1 at 2000"]);
    opening.cancel();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(log).toEqual(["tap 1 at 2000"]);
  });

  it("cancelled before it starts, nothing happens at all", () => {
    const { log, hooks } = recorder();
    startOpening(hooks).cancel();
    vi.advanceTimersByTime(60_000);
    expect(log).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a tap that lands nowhere (no view yet) sends the boat nowhere", () => {
    const sail = vi.fn();
    startOpening({
      ready: () => true,
      tap: () => null,
      sail,
      showHint() {},
    });
    vi.advanceTimersByTime(60_000);
    expect(sail).not.toHaveBeenCalled();
  });
});

describe("where the taps land", () => {
  const views = [
    createView(1200 * 2, 396 * 2, 2),
    createView(390 * 2, 270 * 2, 2),
  ];

  it("on the water, inside the view", () => {
    for (const view of views) {
      for (const n of [0, 1, 2]) {
        const [x, y] = tapPoint(view, n);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(view.W);
        expect(y).toBeGreaterThan(view.HY);
        expect(y).toBeLessThan(view.H);
      }
    }
  });

  it("left of centre, then right, then further right", () => {
    for (const view of views) {
      const xs = [0, 1, 2].map((n) => tapPoint(view, n)[0]);
      expect(xs[0]).toBeLessThan(view.CX);
      expect(xs[1]).toBeGreaterThan(view.CX);
      expect(xs[2]).toBeGreaterThan(xs[1] as number);
    }
  });

  it("spread wider the farther out they land, within 0.35 to 1.2", () => {
    for (const view of views) {
      const near = tapStrength(view, view.H - 1);
      const far = tapStrength(view, view.HY + 2 * view.D);
      expect(near).toBeGreaterThanOrEqual(0.35);
      expect(far).toBeLessThanOrEqual(1.2);
      expect(far).toBeGreaterThan(near);
    }
  });
});
