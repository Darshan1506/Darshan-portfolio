import { describe, expect, it } from "vitest";
import {
  bend,
  createView,
  EYE,
  project,
  TOP,
} from "@/features/sea-link/engine/projection";

const view = createView(1200, 396, 1);

describe("createView", () => {
  it("puts the horizon at 70% of the height and the centre in the middle", () => {
    expect(view.HY).toBeCloseTo(396 * 0.7);
    expect(view.CX).toBe(600);
  });
});

describe("project", () => {
  it("puts the pylons' base point at eye height on the horizon, centred", () => {
    expect(project(view, 0, 0, EYE)).toEqual([view.CX, view.HY]);
  });

  it("puts any point at eye height on the horizon", () => {
    for (const [x, y] of [
      [-900, 40],
      [300, -20],
      [120, 500],
    ] as const) {
      expect(project(view, x, y, EYE)[1]).toBeCloseTo(view.HY, 9);
    }
  });

  it("puts the tallest point 7% below the top of the view", () => {
    expect(project(view, 0, 0, TOP)[1]).toBeCloseTo(view.H * 0.07, 9);
  });

  it("keeps vertical lines vertical", () => {
    const [x1] = project(view, 250, 20, 0);
    const [x2] = project(view, 250, 20, 128);
    expect(x1).toBeCloseTo(x2, 9);
  });

  it("draws things further away smaller and closer to the horizon", () => {
    const near = project(view, 0, -100, 100);
    const far = project(view, 0, 100, 100);
    expect(view.HY - far[1]).toBeLessThan(view.HY - near[1]);
  });

  it("never divides by a depth below 40 m", () => {
    const [sx, sy] = project(view, 5000, -5000, 20);
    expect(Number.isFinite(sx) && Number.isFinite(sy)).toBe(true);
  });
});

describe("bend", () => {
  it("is straight from x = -330 m eastwards", () => {
    for (const x of [-330, -100, 0, 500]) expect(bend(x)).toBe(0);
  });

  it("curves away towards Bandra, more the further west", () => {
    expect(bend(-400)).toBeGreaterThan(0);
    expect(bend(-1500)).toBeGreaterThan(bend(-800));
    expect(bend(-1500)).toBeCloseTo(1170 ** 2 / 2400);
  });
});
