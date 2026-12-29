import { isBehindBridge, paintBoat } from "./boat";
import { paintNear, paintPlucks } from "./cables";
import type { View } from "./projection";
import { paintRipples } from "./ripples";
import type { Scene } from "./scene";
import { paintTraffic } from "./traffic";
import { fadeWater, paintGlitter, paintReflection, paintWaves } from "./water";

/** One animated frame at time t (seconds), over the static layers. */
export function paintFrame(scene: Scene, view: View, t: number): void {
  const { out: g, still, mirror, look, orb, world, boat } = scene;
  g.clearRect(0, 0, view.W, view.H);
  g.drawImage(still, 0, 0);
  paintReflection(g, view, mirror, t);
  paintWaves(g, view, look, world.waves, t);
  paintGlitter(g, view, look, orb, t);
  // Beyond the bridge, the boat goes behind its piers and legs.
  const behind = boat !== null && isBehindBridge(boat);
  if (boat && behind) {
    paintBoat(g, view, look, boat, scene.wake, t);
    g.drawImage(scene.span, 0, 0);
  }
  paintNear(g, view, look, scene.hover.cable);
  paintPlucks(g, view, look, scene.plucks);
  paintTraffic(g, view, look, world.cars, t);
  paintRipples(g, view, look, scene.rings);
  if (boat && !behind) paintBoat(g, view, look, boat, scene.wake, t);
  fadeWater(g, view);
}
