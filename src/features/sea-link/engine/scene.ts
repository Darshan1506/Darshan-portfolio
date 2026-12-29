import type { Boat, WakePoint } from "./boat";
import type { CableId, Pluck } from "./cables";
import type { Look } from "./palette";
import type { Point, View } from "./projection";
import type { Ring } from "./ripples";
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
  /** The bridge alone, drawn over the boat when it sails beyond the bridge. */
  span: HTMLCanvasElement;
  spanCtx: CanvasRenderingContext2D;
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

  /** Null until the canvas first has a size. */
  boat: Boat | null;
  wake: WakePoint[];
  rings: Ring[];
  plucks: Pluck[];
  /** Arrow keys held down, by KeyboardEvent.key. */
  heldKeys: Set<string>;
  /** Created on the first pluck, never before: no sound without a touch. */
  audio: AudioContext | null;
  pointer: {
    /** The pointer whose press is being followed. */
    id: number | null;
    /** A touch not yet known to be a tap or a drag (it may become a scroll). */
    pending: { x: number; y: number; clientX: number; clientY: number } | null;
    /** What the press that is still down started on. */
    held: "water" | "cable" | null;
    /** Cables plucked in this press, so a drag plucks each one once. */
    plucked: Set<string>;
  };
  /** A mouse over the scene before it presses: no sound, only light and rings. */
  hover: {
    /** The cable under it, which glows. */
    cable: CableId | null;
    /** Where it left its last ring (device px). */
    lastRing: [number, number];
  };
  /** Called once, on the first tap, pluck or arrow key. */
  onFirstUse: (() => void) | null;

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
