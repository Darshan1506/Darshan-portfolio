import { describe, expect, it } from "vitest";
import {
  allCables,
  CABLE_SPACING,
  CARRIAGEWAYS,
  cableFan,
  lampPositions,
  MAIN_SPAN,
  PIER_SPACING,
  pierPositions,
  TOWER_HEIGHT,
} from "@/features/sea-link/engine/bridge";
import { LANE, ROAD } from "@/features/sea-link/engine/projection";

describe("stay cables", () => {
  it("number 264 across the bridge", () => {
    expect(allCables()).toHaveLength(264);
  });

  it("come in four fans of 66: near and far plane of each carriageway", () => {
    for (const y of CARRIAGEWAYS) {
      expect(cableFan(y, 1)).toHaveLength(66);
      expect(cableFan(y, -1)).toHaveLength(66);
    }
  });

  it("are anchored 6 m apart along the deck, 33 each side of the pylon", () => {
    expect(CABLE_SPACING).toBe(6);
    for (const side of [-1, 1]) {
      const xs = cableFan(LANE, 1)
        .map((c) => c.deck[0])
        .filter((x) => Math.sign(x) === side)
        .sort((a, b) => a - b);
      expect(xs).toHaveLength(33);
      for (let i = 1; i < xs.length; i++) {
        expect((xs[i] as number) - (xs[i - 1] as number)).toBe(6);
      }
    }
  });

  it("land within the 250 m main spans, on the road deck", () => {
    for (const { deck } of allCables()) {
      expect(Math.abs(deck[0])).toBeLessThan(MAIN_SPAN);
      expect(deck[2]).toBe(ROAD);
    }
  });

  it("meet the pylon below its 128 m top", () => {
    for (const { tower } of allCables()) {
      expect(Math.abs(tower[0])).toBeLessThan(2);
      expect(tower[2]).toBeGreaterThanOrEqual(88);
      expect(tower[2]).toBeLessThanOrEqual(124);
      expect(tower[2]).toBeLessThan(TOWER_HEIGHT);
    }
  });
});

describe("pylons", () => {
  it("stand side by side at ONE position along the road", () => {
    // Each carriageway's cables converge on x = 0; the carriageways differ only in y.
    expect(CARRIAGEWAYS).toEqual([LANE, -LANE]);
    for (const y of CARRIAGEWAYS) {
      const towerXs = new Set(
        [...cableFan(y, 1), ...cableFan(y, -1)].map((c) =>
          Math.abs(c.tower[0]),
        ),
      );
      expect([...towerXs]).toEqual([1.2]);
    }
  });

  it("are 128 m tall", () => {
    expect(TOWER_HEIGHT).toBe(128);
  });
});

describe("piers", () => {
  const piers = pierPositions();

  it("stand every 50 m", () => {
    expect(PIER_SPACING).toBe(50);
    for (const x of piers) expect(Math.abs(x % 50)).toBe(0);
  });

  it("leave the 250 m main spans either side of the pylons clear", () => {
    expect(piers.every((x) => Math.abs(x) >= 250)).toBe(true);
    expect(piers).toContain(-250);
    expect(piers).toContain(250);
    expect(piers).not.toContain(-200);
    expect(piers).not.toContain(200);
  });

  it("run the length of the viaduct drawn", () => {
    expect(piers[0]).toBe(-1500);
    expect(piers.at(-1)).toBe(500);
    expect(piers).toHaveLength(32);
  });
});

describe("lamps", () => {
  it("stand every 35 m, except at the pylons", () => {
    const lamps = lampPositions();
    expect(lamps.every((x) => Math.abs(x) >= 24)).toBe(true);
    expect(lamps.every((x) => (x + 1450) % 35 === 0)).toBe(true);
  });
});
