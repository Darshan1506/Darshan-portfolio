import { css, type Look, mix } from "./palette";
import type { View } from "./projection";

/** A small fishing boat bobbing to the left of the bridge, lantern lit at night. */
export function paintBoat(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  t: number,
): void {
  const { W, H, D, CX, HY } = view;
  const x = CX - Math.min(W * 0.27, H * 0.8) + Math.sin(t * 0.12) * 7 * D;
  const y = HY + (H - HY) * 0.36 + Math.sin(t * 1.1) * 0.7 * D;
  const u = H / 340;

  g.fillStyle = css(mix(look.shade, [25, 24, 34], 0.7));
  // Hull
  g.beginPath();
  g.moveTo(x - 15 * u, y - 4 * u);
  g.quadraticCurveTo(x, y + 1 * u, x + 17 * u, y - 6 * u);
  g.lineTo(x + 12 * u, y + 2.5 * u);
  g.lineTo(x - 11 * u, y + 2.5 * u);
  g.fill();
  // Mast
  g.fillRect(x - 3 * u, y - 17 * u, 1 * u, 14 * u);
  // A figure on deck: body, then head
  g.fillRect(x + 4 * u, y - 9 * u, 2.4 * u, 6 * u);
  g.beginPath();
  g.arc(x + 5.2 * u, y - 10.5 * u, 1.5 * u, 0, 7);
  g.fill();
  if (look.night > 0.3) {
    g.fillStyle = css([255, 205, 120], look.night);
    g.beginPath();
    g.arc(x - 2.5 * u, y - 17 * u, 1.8 * u, 0, 7);
    g.fill();
  }
}
