/**
 * Rings on the water where it was touched. They spread, flatten with
 * distance (they are drawn in perspective) and fade over three seconds.
 */
import { css, type Look, mix, type RGB } from "./palette";
import { EYE, type View } from "./projection";
import { onWater } from "./sea";

export type Ring = {
  /** Metres across the view and away from us. */
  u: number;
  w: number;
  /** Strength: rings far away spread wider. */
  p: number;
  /** Age in seconds. */
  t: number;
};

const MAX_RINGS = 24;
const RING_LIFE = 3;

/** A mouse moving over the water leaves a small ring every 70 CSS px. */
export const HOVER_SPACING = 70;

/**
 * Where a mouse passing over the water (device px) leaves its next small
 * ring: only well below the horizon, and only once it has moved far enough
 * from the last one.
 */
export function hoverRingDue(
  view: View,
  x: number,
  y: number,
  last: readonly [number, number],
): boolean {
  return (
    y > view.HY + 6 * view.D &&
    Math.hypot(x - last[0], y - last[1]) > HOVER_SPACING * view.D
  );
}

/** A hover ring's strength at distance w: gentler than a tap's. */
export function hoverStrength(w: number): number {
  return Math.max(0.12, Math.min(0.5, w / 800));
}

/** Rings with a new one added, keeping at most 24. */
export function addRing(rings: Ring[], u: number, w: number, p = 1): Ring[] {
  return [...rings, { u, w, p, t: 0 }].slice(-MAX_RINGS);
}

/** Rings aged by dt seconds, dropping those older than three seconds. */
export function ageRings(rings: Ring[], dt: number): Ring[] {
  return rings
    .map((r) => ({ ...r, t: r.t + dt }))
    .filter((r) => r.t <= RING_LIFE);
}

/** The colour of foam and ripples: pale water by day, moonlit blue at night. */
export function foam(look: Look): RGB {
  return look.night > 0.5
    ? mix(look.water, [205, 215, 240], 0.62)
    : mix(look.water, [255, 255, 255], 0.85);
}

export function paintRipples(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  rings: Ring[],
): void {
  const { F, D, H, HY } = view;
  const c = foam(look);
  for (const { u, w, t, p } of rings) {
    for (const k of [0, 0.45, 0.9]) {
      const q = t - k;
      if (q <= 0) continue;
      const R = q * 5.5 * p + 0.4;
      const rx = (F * R) / w;
      const ry = ((rx * EYE) / w) * 1.25;
      const [X, Y] = onWater(view, u, w, 0);
      const al = Math.max(0, 1 - t / 3) * (1 - k * 0.6);
      if (ry > H - HY) continue;
      g.lineWidth = Math.max(0.7, 1.3 * D * (1 - t / 3.4));
      g.strokeStyle = css(c, 0.75 * al);
      g.beginPath();
      g.ellipse(X, Y, rx, ry, 0, 0, 7);
      g.stroke();
      g.strokeStyle = css(mix(look.water, [10, 20, 40], 0.5), 0.3 * al);
      g.beginPath();
      g.ellipse(X, Y + 1.4 * D, rx * 0.96, ry * 0.96, 0, 0, 7);
      g.stroke();
    }
  }
}
