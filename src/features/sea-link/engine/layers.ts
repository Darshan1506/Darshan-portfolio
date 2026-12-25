import { paintBridge } from "./bridge";
import type { Look } from "./palette";
import type { Point, View } from "./projection";
import type { Scene } from "./scene";
import { paintSky } from "./sky";
import { paintSkyline } from "./skyline";
import { paintWaterBase, tintReflection } from "./water";
import type { World } from "./world";

/** Skyline and bridge; m = 1 upright, -1 mirrored. */
function paintStructures(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  orb: Point,
  world: World,
  m: 1 | -1,
): void {
  paintSkyline(g, view, look, world.city, m);
  paintBridge(g, view, look, orb, m);
}

/** Redraws the static layers. Call only when the hour or size changes. */
export function paintStatic(scene: Scene, view: View): void {
  const { still, mirror, stillCtx: g, mirrorCtx: q, look, orb, world } = scene;
  const { W, H, HY } = view;
  // Resizing also clears each canvas and resets its drawing state.
  for (const canvas of [still, mirror, scene.span]) {
    canvas.width = W;
    canvas.height = H;
  }

  paintSky(g, view, look, orb);
  paintWaterBase(g, view, look);
  // The upright bridge stops halfway down the water; the reflection does the rest.
  g.save();
  g.beginPath();
  g.rect(0, 0, W, HY + (H - HY) * 0.5);
  g.clip();
  paintStructures(g, view, look, orb, world, 1);
  g.restore();

  // The bridge without the skyline, to cover the boat when it is beyond it.
  paintBridge(scene.spanCtx, view, look, orb, 1);

  paintStructures(q, view, look, orb, world, -1);
  tintReflection(q, view, look);
}
