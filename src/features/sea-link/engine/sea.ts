/**
 * Positions on the water, as seen from where we stand: u metres across the
 * view (right is positive) and w metres away. Bridge coordinates (x along
 * the road, y away from us) are the same plane turned by the camera's azimuth.
 */
import {
  COS_AZ,
  DISTANCE,
  EYE,
  type Point,
  SIN_AZ,
  type View,
} from "./projection";

/** The farthest the boat sails, in metres: it stays visible behind the bridge. */
export const FAR = 760;

/** A point u, w on the water, z metres up, in device pixels. */
export function onWater(view: View, u: number, w: number, z: number): Point {
  return [view.CX + (view.F * u) / w, view.HY - (view.F * (z - EYE)) / w];
}

/** View position to bridge coordinates. */
export function toBridge(u: number, w: number): Point {
  return [
    u * COS_AZ - (w - DISTANCE) * SIN_AZ,
    (w - DISTANCE) * COS_AZ + u * SIN_AZ,
  ];
}

/** Bridge coordinates to a view position. */
export function toView(x: number, y: number): Point {
  return [x * COS_AZ + y * SIN_AZ, DISTANCE - x * SIN_AZ + y * COS_AZ];
}

/** The nearest water the boat can reach: halfway down the visible water. */
export function nearestWater(view: View): number {
  return (view.F * EYE) / ((view.H - view.HY) * 0.5);
}

/** How far across the view the boat may go at distance w: either side of centre. */
export function halfWidthAt(view: View, w: number): number {
  return (view.W * 0.43 * w) / view.F;
}

/** True if a point on the canvas (device px) is on the water, not the sky or bridge. */
export function isWater(view: View, y: number): boolean {
  return y > view.HY + 3 * view.D;
}

/** The distance of the water at screen height y (device px). */
export function distanceAt(view: View, y: number): number {
  return (view.F * EYE) / (y - view.HY);
}
