/**
 * The opening: shows that the water is playable, without telling. Once per
 * page load, three taps land on the water and the boat follows each; the
 * written hint comes last, only if nobody has touched the scene. The cables
 * do nothing by themselves and nothing makes a sound.
 *
 * Plain TypeScript, no React. The engine supplies the hooks; the first real
 * touch, or destroy(), cancels every pending step.
 */
import type { Point, View } from "./projection";
import { distanceAt } from "./sea";

/** The schedule, in milliseconds, ported from the approved design. */
export const OPENING = {
  /** It starts this long after load... */
  start: 2000,
  /** ...or, while the scene is off screen or the tab hidden, checks again this often. */
  retry: 700,
  /** One tap every 2.7 seconds. */
  gap: 2700,
  /** The boat sets off towards each tap this long after it lands. */
  follow: 350,
  /** The hint fades in this long after the opening starts. */
  hint: 8500,
} as const;

/**
 * Where the taps land: across the view as a share of min(width, 3 x height)
 * from the centre, and down the water from the horizon (0) to the bottom (1).
 */
export const TAPS: readonly (readonly [number, number])[] = [
  [-0.13, 0.4],
  [0.07, 0.62],
  [0.22, 0.5],
];

/** Tap n's point on the canvas, in device pixels. */
export function tapPoint(view: View, n: number): Point {
  const [a, b] = TAPS[n] ?? [0, 0.5];
  const span = Math.min(view.W, view.H * 3);
  return [view.CX + a * span, view.HY + (view.H - view.HY) * b];
}

/** How strongly a tap's ripple spreads: farther water spreads wider. */
export function tapStrength(view: View, y: number): number {
  return Math.max(0.35, Math.min(1.2, distanceAt(view, y) / 260));
}

export type OpeningHooks = {
  /** True when it may play: the scene is on screen, the tab visible and sized. */
  ready(): boolean;
  /** A tap lands: ripples at the point (device px). Returns the point. */
  tap(n: number): Point | null;
  /** The boat sets off towards a tap's point. */
  sail(point: Point): void;
  /** Nobody has touched the scene: fade the hint in. */
  showHint(): void;
};

export type Opening = {
  /** Ends it for good: every pending step is dropped. */
  cancel(): void;
};

/** Starts the opening's clock. It plays once, unless cancelled first. */
export function startOpening(hooks: OpeningHooks): Opening {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let over = false;

  /** Runs fn after ms, unless the opening has ended by then. */
  const at = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!over) fn();
    }, ms);
    timers.add(id);
  };

  const play = () => {
    if (!hooks.ready()) {
      at(OPENING.retry, play);
      return;
    }
    TAPS.forEach((_, n) => {
      at(n * OPENING.gap, () => {
        const point = hooks.tap(n);
        if (point) at(OPENING.follow, () => hooks.sail(point));
      });
    });
    at(OPENING.hint, () => {
      hooks.showHint();
      over = true;
    });
  };

  at(OPENING.start, play);

  return {
    cancel() {
      over = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
    },
  };
}
