import { paintBoat } from "./boat";
import type { View } from "./projection";
import type { Scene } from "./scene";
import { paintTraffic } from "./traffic";
import { fadeWater, paintGlitter, paintReflection, paintWaves } from "./water";

/** One animated frame at time t (seconds), over the static layers. */
export function paintFrame(scene: Scene, view: View, t: number): void {
  const { out: g, still, mirror, look, orb, world } = scene;
  g.clearRect(0, 0, view.W, view.H);
  g.drawImage(still, 0, 0);
  paintReflection(g, view, mirror, t);
  paintWaves(g, view, look, world.waves, t);
  paintGlitter(g, view, look, orb, t);
  paintTraffic(g, view, look, world.cars, t);
  paintBoat(g, view, look, t);
  fadeWater(g, view);
}
