import { SKY_STARTS } from "@/lib/time";
import { css, type Look } from "./palette";
import type { Point, View } from "./projection";

/** The time slider's range and thumb size (CSS px); the slider's CSS uses the same 13px. */
export const SLIDER_MAX = 23.98;
export const THUMB_SIZE = 13;

/** The slider track, in CSS px from the canvas's left edge. */
export type Track = { left: number; width: number };

/** The sun by day, the moon by night (same hours as the page theme), in device px. */
export function orbPosition(hour: number, view: View, track: Track): Point {
  const { dawn, night } = SKY_STARTS;
  const isDay = hour >= dawn && hour < night;
  const daylight = night - dawn;
  const t = isDay
    ? (hour - dawn) / daylight
    : ((hour + 24 - night) % 24) / (24 - daylight);
  // Directly above the slider thumb at this hour.
  const x =
    (track.left +
      THUMB_SIZE / 2 +
      ((track.width - THUMB_SIZE) * hour) / SLIDER_MAX) *
    view.D;
  // The sun rises from just below the horizon; the moon arcs higher in the sky.
  const y =
    view.HY *
    (isDay
      ? 1.02 - 0.86 * Math.sin(Math.PI * t) ** 0.75
      : 0.5 - 0.3 * Math.sin(Math.PI * t));
  return [x, y];
}

/** Sky gradient, glow, and the sun or moon (with craters at night). */
export function paintSky(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  orb: Point,
): void {
  const { W, H, HY } = view;
  const { horizon, orb: orbColor, night } = look;

  let gradient = g.createLinearGradient(0, HY * 0.12, 0, HY);
  gradient.addColorStop(0, css(horizon, 0));
  gradient.addColorStop(0.6, css(horizon, 0.3));
  gradient.addColorStop(1, css(horizon, 0.85));
  g.fillStyle = gradient;
  g.fillRect(0, 0, W, HY + 1);

  const R = H * 0.052;
  gradient = g.createRadialGradient(
    orb[0],
    orb[1],
    R * 0.6,
    orb[0],
    orb[1],
    Math.max(R * 1.3, Math.min(R * (night > 0.5 ? 3 : 3.6), orb[1])),
  );
  gradient.addColorStop(0, css(orbColor, 0.32));
  gradient.addColorStop(0.4, css(orbColor, 0.1));
  gradient.addColorStop(1, css(orbColor, 0));
  g.fillStyle = gradient;
  g.fillRect(0, 0, W, HY);

  // The disc is clipped at the horizon, so the sun sets behind the water line.
  g.save();
  g.beginPath();
  g.rect(0, 0, W, HY);
  g.clip();
  g.fillStyle = css(orbColor);
  g.beginPath();
  g.arc(orb[0], orb[1], R, 0, 7);
  g.fill();
  if (night > 0.6) {
    g.fillStyle = "rgba(150,145,130,.28)";
    for (const [a, b, c] of [
      [-0.3, -0.2, 0.24],
      [0.25, 0.1, 0.3],
      [-0.1, 0.4, 0.17],
    ] as const) {
      g.beginPath();
      g.arc(orb[0] + a * R, orb[1] + b * R, c * R, 0, 7);
      g.fill();
    }
  }
  g.restore();
}
