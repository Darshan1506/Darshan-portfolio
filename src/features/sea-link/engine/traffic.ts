import { css, type Look, type RGB } from "./palette";
import { bend, LANE, project, ROAD, type View } from "./projection";
import type { Random } from "./random";

export type Car = {
  /** Starting distance along its loop, in metres. */
  offset: number;
  /** 0: the near carriageway, moving towards +x; 1: the far one, moving towards -x. */
  lane: 0 | 1;
  /** Speed in metres per second. */
  speed: number;
  /** Picks the body colour. */
  paint: number;
};

export const CAR_COUNT = 26;
/** Length of road each car loops along, in metres. */
const LOOP = 1700;

export function generateCars(random: Random): Car[] {
  return Array.from({ length: CAR_COUNT }, (_, i) => ({
    offset: random() * LOOP,
    lane: (i % 2) as 0 | 1,
    speed: random() * 6 + 15,
    paint: random(),
  }));
}

const bodyColor = (paint: number): RGB =>
  paint > 0.8
    ? [205, 60, 45]
    : paint > 0.6
      ? [235, 180, 50]
      : paint > 0.3
        ? [238, 238, 236]
        : [60, 64, 74];

export function paintTraffic(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  cars: Car[],
  t: number,
): void {
  const { D } = view;
  const { night } = look;
  for (const { offset, lane, speed, paint } of cars) {
    const direction = lane ? -1 : 1;
    const x = ((offset + t * speed) % LOOP) * direction + (lane ? 450 : -1250);
    const y = (lane ? LANE : -LANE) + bend(x);
    const rear = project(view, x - 2.3, y, ROAD + 2.9);
    const nose = project(view, x + 2.3, y, ROAD + 0.9);
    g.fillStyle = css(bodyColor(paint), 0.95 - night * 0.6);
    g.fillRect(
      rear[0],
      rear[1],
      Math.max(1.5, nose[0] - rear[0]),
      Math.max(1, nose[1] - rear[1]),
    );
    // Near cars show headlights, far cars tail lights.
    if (night > 0.2) {
      const light = project(view, x, y, ROAD + 1.8);
      g.fillStyle = lane
        ? css([255, 70, 50], 0.95 * night)
        : css([255, 250, 225], night);
      g.beginPath();
      g.arc(light[0], light[1], 1.3 * D, 0, 7);
      g.fill();
    }
  }
}
