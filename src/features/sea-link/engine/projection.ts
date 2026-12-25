/**
 * The camera. The world is in metres: x along the road, y away from us, z up.
 * We stand on the water, slightly turned, looking at the bridge.
 */

/** Camera turn, in radians. */
export const AZIMUTH = 0.47;
export const COS_AZ = Math.cos(AZIMUTH);
export const SIN_AZ = Math.sin(AZIMUTH);
/** Distance from the eye to the pylons, in metres. */
export const DISTANCE = 640;
/** Eye height above the water, in metres. */
export const EYE = 9;
/** Road deck height, in metres. */
export const ROAD = 26;
/** Each carriageway's offset from the centre line, in metres. */
export const LANE = 20;
/** The tallest point drawn (tower cap), which sits 7% below the top of the view. */
export const TOP = 131;

/** The canvas in device pixels. */
export type View = {
  /** Width and height in device pixels. */
  W: number;
  H: number;
  /** Device pixels per CSS pixel. */
  D: number;
  /** Focal length in device pixels. */
  F: number;
  /** Screen centre x and horizon y. */
  CX: number;
  HY: number;
};

export type Point = [number, number];

export function createView(width: number, height: number, D: number): View {
  const H = height;
  const HY = H * 0.7;
  return {
    W: width,
    H,
    D,
    CX: width * 0.5,
    HY,
    F: ((HY - H * 0.07) * DISTANCE) / (TOP - EYE),
  };
}

/** World metres to screen pixels. */
export function project(view: View, x: number, y: number, z: number): Point {
  const depth = Math.max(40, DISTANCE - x * SIN_AZ + y * COS_AZ);
  return [
    view.CX + (view.F * (x * COS_AZ + y * SIN_AZ)) / depth,
    view.HY - (view.F * (z - EYE)) / depth,
  ];
}

/** West of x = -330 m the road curves away from us, towards Bandra. */
export function bend(x: number): number {
  return x < -330 ? (x + 330) ** 2 / 2400 : 0;
}
