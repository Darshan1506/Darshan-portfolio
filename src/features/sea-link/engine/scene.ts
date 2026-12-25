import type { Look } from "./palette";
import type { Point, View } from "./projection";
import type { World } from "./world";

/** All of one mounted scene's state. Nothing in the engine lives outside it. */
export type Scene = {
  canvas: HTMLCanvasElement;
  out: CanvasRenderingContext2D;
  /** Sky, water base, skyline and bridge: redrawn only when the hour or size changes. */
  still: HTMLCanvasElement;
  stillCtx: CanvasRenderingContext2D;
  /** The mirrored skyline and bridge, sliced into the water each frame. */
  mirror: HTMLCanvasElement;
  mirrorCtx: CanvasRenderingContext2D;
  world: World;
  /** The time slider, so the sun or moon sits above its thumb. */
  track: HTMLElement | null;
  maxPixelRatio: number;

  hour: number;
  /** Null until the canvas has a size. */
  view: View | null;
  look: Look;
  orb: Point;
  /**
   * Size, slider position and hour of the last full redraw, so a resize
   * callback that changes none of them (such as the observer's first) draws
   * nothing.
   */
  painted: string;
  /** Animation time in seconds. */
  time: number;
  /** True when the caller fixed the animation time. */
  fixedTime: boolean;

  loop: {
    /** Pending animation frame id, or 0. */
    frame: number;
    /** Timestamp of the last drawn frame. */
    last: number;
    onScreen: boolean;
    pageVisible: boolean;
    reducedMotion: boolean;
  };
  destroyed: boolean;
};
