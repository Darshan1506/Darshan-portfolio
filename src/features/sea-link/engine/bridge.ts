/**
 * The Bandra-Worli Sea Link, in real metres. Two carriageways side by side,
 * each with its own pylon at the SAME point along the road (x = 0).
 * Towers 128 m, main spans 250 m each side, 264 stay cables at 6 m spacing,
 * viaduct piers every 50 m.
 */
import { css, type Look, lerp, mix, type RGB } from "./palette";
import {
  bend,
  DISTANCE,
  LANE,
  type Point,
  project,
  ROAD,
  SIN_AZ,
  type View,
} from "./projection";

export const TOWER_HEIGHT = 128;
export const MAIN_SPAN = 250;
export const PIER_SPACING = 50;
export const CABLE_SPACING = 6;
export const CABLES_PER_SIDE = 33;
/** Distance from the pylon to the first cable anchor on the deck. */
export const FIRST_CABLE = 46;
/** The viaduct drawn: from the Bandra end (west, negative x) to past the pylons. */
export const VIADUCT_START = -1500;
export const VIADUCT_END = 500;
/** The two carriageways' centre lines; each has a pylon at x = 0. */
export const CARRIAGEWAYS = [LANE, -LANE] as const;

export type Vec3 = [number, number, number];
export type Cable = { deck: Vec3; tower: Vec3 };

/** Pier positions along the road: every 50 m, except within the main spans. */
export function pierPositions(): number[] {
  const xs: number[] = [];
  for (let x = VIADUCT_START; x <= VIADUCT_END; x += PIER_SPACING) {
    if (Math.abs(x) >= MAIN_SPAN) xs.push(x);
  }
  return xs;
}

/**
 * One fan of stay cables: the near (e = 1) or far (e = -1) plane of the
 * carriageway at y, 33 cables each side of the pylon, 6 m apart on the deck.
 */
export function cableFan(y: number, e: 1 | -1): Cable[] {
  const cables: Cable[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < CABLES_PER_SIDE; i++) {
      cables.push({
        deck: [s * (FIRST_CABLE + i * CABLE_SPACING), y + e * 9.6, ROAD],
        tower: [s * 1.2, y + e * 1.1, lerp(88, 124, i / (CABLES_PER_SIDE - 1))],
      });
    }
  }
  return cables;
}

/** Every stay cable on the bridge. */
export function allCables(): Cable[] {
  return CARRIAGEWAYS.flatMap((y) => [...cableFan(y, 1), ...cableFan(y, -1)]);
}

/** Lamp posts along the road, every 35 m, except at the pylons. */
export function lampPositions(): number[] {
  const xs: number[] = [];
  for (let x = -1450; x <= 500; x += 35) if (Math.abs(x) >= 24) xs.push(x);
  return xs;
}

/** Sample points along the road, closer together near the pylons. */
const roadXs: number[] = [];
for (let x = VIADUCT_START; x <= 520; x += x < -350 ? 25 : 20) roadXs.push(x);

/** A tapered block, as levels of [z, centre x, centre y, half width x, half width y]. */
type Level = [number, number, number, number, number];

/** Draws the bridge; m = 1 upright, -1 mirrored for the reflection. */
export function paintBridge(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  orb: Point,
  m: 1 | -1,
): void {
  const { W, H, D, CX } = view;
  const { light, shade, cable, night, front: frontLight } = look;
  const Q = (x: number, y: number, z: number) => project(view, x, y, z * m);
  const poly = (points: Point[], fill: string | CanvasGradient) => {
    g.beginPath();
    for (const p of points) g.lineTo(p[0], p[1]);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };

  // Which side the light comes from: the sun's position across the view.
  const side = Math.max(-1, Math.min(1, (orb[0] - CX) / (W * 0.3)));
  const front = css(mix(shade, light, frontLight));
  const flank = css(
    mix(shade, light, night > 0.6 ? 0.35 : Math.max(0.08, 0.42 + side * 0.45)),
  );
  const under = css(
    mix(shade, (night > 0.5 ? [14, 18, 32] : [40, 40, 52]) as RGB, 0.45),
  );

  /** Draws a block's visible side face and front face, level by level. */
  const block = (x: number, y: number, levels: Level[], glow = false) => {
    const s = x < DISTANCE * SIN_AZ ? 1 : -1;
    for (let i = 1; i < levels.length; i++) {
      const [a, ax, ay, ah, ak] = levels[i - 1] as Level;
      const [b, bx, by, bh, bk] = levels[i] as Level;
      const face = (p: [number, number], q: [number, number]): Point[] => [
        Q(x + ax + p[0] * ah, y + ay + p[1] * ak, a),
        Q(x + ax + q[0] * ah, y + ay + q[1] * ak, a),
        Q(x + bx + q[0] * bh, y + by + q[1] * bk, b),
        Q(x + bx + p[0] * bh, y + by + p[1] * bk, b),
      ];
      let frontFill: string | CanvasGradient = front;
      let flankFill: string | CanvasGradient = flank;
      // At night the pylons are floodlit from below.
      if (glow && night > 0.05) {
        const low = Q(x, y, ROAD)[1];
        const high = Q(x, y, 132)[1];
        const floodlit = (k: number, j: number) => {
          const gradient = g.createLinearGradient(0, low, 0, high);
          gradient.addColorStop(0, css(mix(shade, light, k)));
          gradient.addColorStop(1, css(mix(shade, light, lerp(k, j, night))));
          return gradient;
        };
        frontFill = floodlit(frontLight, 0.42);
        flankFill = floodlit(night > 0.6 ? 0.45 : 0.42 + side * 0.4, 0.12);
      }
      poly(face([s, -1], [s, 1]), flankFill);
      poly(face([-1, -1], [1, -1]), frontFill);
    }
  };

  const pier = (x: number, y: number) => {
    const yb = y + bend(x);
    block(x, yb, [
      [0, 0, 0, 6, 8],
      [2.6, 0, 0, 6, 8],
    ]);
    block(x, yb, [
      [2.6, 0, 0, 2.1, 3],
      [15, 0, 0, 2.1, 3],
      [21.5, 0, 0, 2.4, 6.4],
    ]);
  };

  const road = (y: number) => {
    const strip = (
      y1: number,
      z1: number,
      y2: number,
      z2: number,
      fill: string,
    ) => {
      const near = roadXs.map((x) => Q(x, y + y1 + bend(x), z1));
      const far = roadXs.map((x) => Q(x, y + y2 + bend(x), z2)).reverse();
      poly(near.concat(far), fill);
    };
    strip(-5, 21.5, 5, 21.5, under);
    strip(-9.5, 24.6, -5, 21.5, css(mix(shade, light, frontLight * 0.35)));
    strip(-9.8, 24.5, -9.8, 26.9, front);
    g.strokeStyle = css(shade, 0.7);
    g.lineWidth = 0.6 * D;
    g.beginPath();
    for (const x of roadXs) g.lineTo(...Q(x, y - 9.8 + bend(x), 24.5));
    g.stroke();
  };

  const stays = (y: number, e: 1 | -1) => {
    g.beginPath();
    for (const { deck, tower } of cableFan(y, e)) {
      g.moveTo(...Q(...deck));
      g.lineTo(...Q(...tower));
    }
    g.strokeStyle = css(cable, night > 0.5 ? 0.5 : 0.62);
    g.lineWidth = Math.max(0.5, 0.62 * D * Math.min(1.2, H / D / 360));
    g.stroke();
  };

  const lamps = (y: number) => {
    for (const x of lampPositions()) {
      const b = bend(x);
      const base = Q(x, y + b, ROAD);
      const top = Q(x, y + b, ROAD + 10.5);
      g.strokeStyle = css(mix(shade, cable, 0.5), 0.8);
      g.lineWidth = 0.7 * D;
      g.beginPath();
      g.moveTo(...base);
      g.lineTo(...top);
      g.lineTo(...Q(x + 2, y + b, ROAD + 11));
      g.stroke();
      if (night > 0.2) {
        const p = Q(x + 2, y + b, ROAD + 10.8);
        const R =
          ((m > 0 ? 5.5 : 7) * D * DISTANCE) /
          Math.max(200, DISTANCE - x * SIN_AZ);
        const gradient = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R);
        gradient.addColorStop(0, css([255, 236, 190], night));
        gradient.addColorStop(0.18, css([255, 196, 105], 0.75 * night));
        gradient.addColorStop(1, "rgba(255,180,90,0)");
        g.fillStyle = gradient;
        g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
      }
    }
  };

  /** The pylon's inverted-Y legs: near (e = 1) or far (e = -1) pair. */
  const legs = (y: number, e: 1 | -1) => {
    for (const s of [-1, 1]) {
      block(
        0,
        y,
        [
          [4, 15 * s, 6 * e, 2.5, 2.2],
          [ROAD - 2, 11 * s, 12 * e, 2.1, 1.8],
          [92, 1.7 * s, 1.5 * e, 1.6, 1.5],
        ],
        true,
      );
    }
  };

  // Painter's order, back to front within each carriageway.
  for (const y of CARRIAGEWAYS) {
    for (const x of pierPositions()) pier(x, y);
    block(0, y, [
      [0, 0, 0, 20, 10],
      [4, 0, 0, 20, 10],
    ]);
    stays(y, 1);
    legs(y, 1);
    block(0, y, [
      [17.5, 0, 0, 11.5, 11],
      [21, 0, 0, 11.5, 11],
    ]);
    road(y);
    lamps(y);
    block(
      0,
      y,
      [
        [90, 0, 0, 3.4, 3.1],
        [TOWER_HEIGHT, 0, 0, 1.7, 1.6],
        [130, 0, 0, 1.5, 1.4],
      ],
      true,
    );
    legs(y, -1);
    stays(y, -1);
    // Aviation warning light on top.
    if (night > 0.3) {
      const p = Q(0, y, 132);
      g.fillStyle = css([255, 60, 50], night);
      g.beginPath();
      g.arc(p[0], p[1], 1.7 * D, 0, 7);
      g.fill();
    }
  }
}
