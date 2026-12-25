import { css, type Look, mix } from "./palette";
import type { Point, View } from "./projection";
import type { Random } from "./random";

/** A small wave glint drifting across the water. */
export type Wave = {
  /** Starting position across the view, 0 to 1. */
  x: number;
  /** How far down the water, 0 (horizon) to 1 (bottom); skewed towards the horizon. */
  depth: number;
  /** Size and drift speed. */
  size: number;
  /** Twinkle phase; above 0.5 it catches the light, below it is a shadow. */
  tone: number;
};

export const WAVE_COUNT = 420;

export function generateWaves(random: Random): Wave[] {
  return Array.from({ length: WAVE_COUNT }, () => ({
    x: random(),
    depth: random() ** 1.7,
    size: random(),
    tone: random(),
  }));
}

/** The still water under the moving layers: lighter towards the horizon. */
export function paintWaterBase(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
): void {
  const { W, H, HY } = view;
  const gradient = g.createLinearGradient(0, HY, 0, H);
  gradient.addColorStop(0, css(mix(look.water, look.horizon, 0.65)));
  gradient.addColorStop(0.5, css(look.water));
  gradient.addColorStop(1, css(look.water));
  g.fillStyle = gradient;
  g.fillRect(0, HY, W, H - HY);
}

/** Tints the mirrored bridge and skyline so the reflection sits in the water. */
export function tintReflection(
  q: CanvasRenderingContext2D,
  view: View,
  look: Look,
): void {
  q.globalCompositeOperation = "source-atop";
  q.fillStyle = css(look.water, 0.34);
  q.fillRect(0, 0, view.W, view.H);
}

/** The reflection, cut into thin strips that sway with the ripples. */
export function paintReflection(
  g: CanvasRenderingContext2D,
  view: View,
  mirror: CanvasImageSource,
  t: number,
): void {
  const { W, H, D, HY } = view;
  const strip = Math.max(2, Math.round(1.5 * D));
  g.globalAlpha = 0.4;
  for (const k of [0, 1]) {
    for (let y = Math.ceil(HY); y < H - strip; y += strip) {
      const d = (y - HY) / (H - HY);
      const offset =
        (Math.sin((y / D) * 1.1 + t * 1.7 + k * 2) * 1.5 +
          Math.sin((y / D) * 0.37 - t * 1.1) * 2.2) *
        D *
        (0.25 + d * 1.6);
      const sway = Math.sin((y / D) * 0.8 + t * 1.3 + k) * D * (1 + 3.5 * d);
      g.drawImage(
        mirror,
        0,
        Math.max(HY, Math.min(H - strip, y + sway)),
        W,
        strip,
        offset,
        y,
        W,
        strip,
      );
    }
  }
  g.globalAlpha = 1;
}

export function paintWaves(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  waves: Wave[],
  t: number,
): void {
  const { W, H, D, HY } = view;
  const { water, night } = look;
  for (const { x, depth, size, tone } of waves) {
    const y = HY + 2 * D + depth * (H - HY);
    const scale = 0.25 + depth * 1.9;
    const left = ((x + t * 0.0025 * (0.5 + size)) % 1) * W;
    const width = (5 + size * 20) * scale * D;
    const twinkle = 0.5 + 0.5 * Math.sin(t * 1.3 + tone * 40);
    g.fillStyle =
      tone > 0.5
        ? css(
            mix(water, [255, 255, 255], night > 0.5 ? 0.22 : 0.6),
            0.42 * twinkle,
          )
        : css(
            mix(water, night > 0.5 ? [6, 9, 20] : [50, 75, 95], 0.45),
            0.3 * twinkle,
          );
    g.fillRect(left - width / 2, y, width, Math.max(1, 0.65 * scale * D));
  }
}

/** The sun's or moon's glitter path, while it is near or above the horizon. */
export function paintGlitter(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  orb: Point,
  t: number,
): void {
  const { H, D, HY } = view;
  if (orb[1] >= HY + H * 0.03) return;
  const { orb: orbColor, night } = look;
  for (let i = 0; i < 70; i++) {
    const b = (i / 70) ** 1.2;
    const y = HY + b * (H - HY);
    const spread = (4 + b * 46) * D;
    const x =
      orb[0] +
      Math.sin(i * 12.9 + Math.floor(t * 2.5 + i * 0.37) * 1.7) * spread * 0.6;
    const width = (3 + 9 * b) * D * (0.6 + 0.4 * Math.sin(i * 7.1));
    g.fillStyle = css(
      mix(orbColor, [255, 255, 255], 0.35),
      (night > 0.5 ? 0.34 : 0.5) * (1 - b * 0.6),
    );
    g.fillRect(x - width / 2, y, width, Math.max(1, 1.1 * D));
  }
}

/** Fades the lower water out, so the view dissolves into the page. */
export function fadeWater(g: CanvasRenderingContext2D, view: View): void {
  const { W, H, HY } = view;
  const gradient = g.createLinearGradient(0, HY + (H - HY) * 0.45, 0, H);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "#000");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = gradient;
  g.fillRect(0, HY, W, H - HY);
  g.globalCompositeOperation = "source-over";
}
