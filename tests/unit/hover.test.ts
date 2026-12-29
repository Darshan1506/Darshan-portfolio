/**
 * A mouse over the Sea Link before any press: the nearest cable glows and
 * small rings follow it on the water. The numbers are ported from the design.
 */
import { describe, expect, it } from "vitest";
import { addPluck, sameCable } from "@/features/sea-link/engine/cables";
import { createView } from "@/features/sea-link/engine/projection";
import {
  HOVER_SPACING,
  hoverRingDue,
  hoverStrength,
} from "@/features/sea-link/engine/ripples";
import { distanceAt } from "@/features/sea-link/engine/sea";

const views = [createView(2400, 792, 2), createView(390, 270, 1)];

describe("hover rings", () => {
  it("come every 70 CSS px of movement, at any pixel ratio", () => {
    expect(HOVER_SPACING).toBe(70);
    for (const view of views) {
      const y = view.HY + (view.H - view.HY) * 0.6;
      const step = HOVER_SPACING * view.D;
      expect(hoverRingDue(view, 300 + step - 1, y, [300, y])).toBe(false);
      expect(hoverRingDue(view, 300 + step + 1, y, [300, y])).toBe(true);
      expect(hoverRingDue(view, 300, y + step + 1, [300, y])).toBe(true);
    }
  });

  it("only on the water well below the horizon, not on the sky or the bridge", () => {
    for (const view of views) {
      const far: [number, number] = [-1e4, -1e4];
      expect(hoverRingDue(view, 100, view.HY * 0.5, far)).toBe(false);
      expect(hoverRingDue(view, 100, view.HY + 6 * view.D, far)).toBe(false);
      expect(hoverRingDue(view, 100, view.HY + 6 * view.D + 1, far)).toBe(true);
    }
  });

  it("are gentler than a tap's: strength w / 800, between 0.12 and 0.5", () => {
    expect(hoverStrength(40)).toBe(0.12);
    expect(hoverStrength(200)).toBe(0.25);
    expect(hoverStrength(5000)).toBe(0.5);
    for (const view of views) {
      for (const k of [0.05, 0.3, 0.6, 0.99]) {
        const p = hoverStrength(
          distanceAt(view, view.HY + (view.H - view.HY) * k),
        );
        expect(p).toBeGreaterThanOrEqual(0.12);
        expect(p).toBeLessThanOrEqual(0.5);
      }
    }
  });
});

describe("cables", () => {
  it("tell one cable from another, and none from none", () => {
    expect(sameCable(null, null)).toBe(true);
    expect(sameCable({ s: 1, i: 4 }, { s: 1, i: 4 })).toBe(true);
    expect(sameCable({ s: 1, i: 4 }, { s: -1, i: 4 })).toBe(false);
    expect(sameCable({ s: 1, i: 4 }, { s: 1, i: 5 })).toBe(false);
    expect(sameCable({ s: 1, i: 4 }, null)).toBe(false);
  });

  it("keep up to 24 vibrating at once, dropping the oldest", () => {
    let plucks = addPluck([], { s: -1, i: 0 });
    for (let i = 1; i < 30; i++) plucks = addPluck(plucks, { s: 1, i });
    expect(plucks).toHaveLength(24);
    expect(plucks[0]).toMatchObject({ s: 1, i: 6 });
    expect(plucks.at(-1)).toMatchObject({ s: 1, i: 29 });
  });
});
