import { css, type Look, mix } from "./palette";
import type { View } from "./projection";
import type { Random } from "./random";

/** One tower, in fractions of the view height. */
export type Tower = {
  x: number;
  width: number;
  height: number;
  /** Height of a thin spire on top, or 0. */
  spire: number;
  /** Lit windows, as fractions of the tower's width and height. */
  windows: [number, number][];
};

/** Two hazy layers of towers: index 0 far, index 1 near. */
export type City = [Tower[], Tower[]];

export function generateCity(random: Random): City {
  const layer = (l: number): Tower[] => {
    const towers: Tower[] = [];
    let x = -1.9;
    while (x < 1.9) {
      const width = 0.012 + random() * 0.03;
      const envelope =
        0.4 +
        0.6 * Math.abs(Math.sin(x * 2.3 + l * 1.4) * Math.cos(x * 0.9 + l));
      const height = (0.02 + random() ** 2 * (l ? 0.1 : 0.17)) * envelope;
      const spire = random() > 0.8 ? height * 0.3 : 0;
      const windows = Array.from(
        { length: 7 },
        () => [random(), random()] as [number, number],
      );
      towers.push({ x, width, height, spire, windows });
      x += width * (random() > 0.75 ? 1.9 : 1);
    }
    return towers;
  };
  return [layer(0), layer(1)];
}

/** Draws the skyline; m = 1 upright, -1 mirrored for the reflection. */
export function paintSkyline(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  city: City,
  m: 1 | -1,
): void {
  const { H, D, CX, HY } = view;
  const { skyline, horizon, night } = look;
  for (const l of [0, 1] as const) {
    const layerFill = css(mix(skyline, horizon, l ? 0 : 0.45), l ? 0.95 : 0.7);
    g.fillStyle = layerFill;
    for (const { x, width, height, spire, windows } of city[l]) {
      const X = CX + x * H * 1.55;
      const y = height * H * 1.25;
      g.fillRect(X, m > 0 ? HY - y : HY, width * H, y);
      if (spire) {
        g.fillRect(
          X + width * H * 0.45,
          m > 0 ? HY - y - spire * H * 0.5 : HY + y,
          Math.max(1, width * H * 0.08),
          spire * H * 0.5,
        );
      }
      if (night > 0.3 && l) {
        g.fillStyle = css([255, 208, 130], 0.75 * night);
        for (const [a, b] of windows) {
          g.fillRect(
            X + a * width * H * 0.85,
            HY - m * b * y * 0.92,
            1.1 * D,
            1.1 * D,
          );
        }
        g.fillStyle = layerFill;
      }
    }
  }
}
