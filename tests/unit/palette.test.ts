import { describe, expect, it } from "vitest";
import { css, hex, lookAt, mix } from "@/features/sea-link/engine/palette";

describe("colour helpers", () => {
  it("parse hex, mix and format", () => {
    expect(hex("#ffc83d")).toEqual([255, 200, 61]);
    expect(mix([0, 0, 0], [255, 100, 50], 0.5)).toEqual([127.5, 50, 25]);
    expect(css([127.5, 50.2, 25], 0.5)).toBe("rgba(128,50,25,0.5)");
  });
});

describe("lookAt", () => {
  it("is fully day between 10.4 and 15.4", () => {
    for (const hour of [10.4, 12, 15.4]) {
      const look = lookAt(hour);
      expect(look.orb).toEqual(hex("#ffc83d"));
      expect(look.night).toBe(0);
    }
  });

  it("is fully night before 5.2 and from 19.4", () => {
    for (const hour of [0, 3, 5.2, 19.4, 22, 23.98]) {
      const look = lookAt(hour);
      expect(look.night).toBe(1);
      expect(look.water).toEqual(hex("#17203a"));
    }
  });

  it("is fully dawn between 6.2 and 8.4, and dusk between 17.5 and 18.7", () => {
    expect(lookAt(7).orb).toEqual(hex("#ff7d5a"));
    expect(lookAt(18.1).orb).toEqual(hex("#f4511f"));
    expect(lookAt(18.1).night).toBe(0.25);
  });

  it("blends gradually between looks", () => {
    const mid = lookAt(9.4); // halfway from dawn (8.4) to day (10.4)
    const dawn = hex("#ff7d5a");
    const day = hex("#ffc83d");
    mid.orb.forEach((channel, i) => {
      expect(channel).toBeCloseTo(
        ((dawn[i] as number) + (day[i] as number)) / 2,
      );
    });
    expect(lookAt(19.3).night).toBeGreaterThan(0.25);
    expect(lookAt(19.3).night).toBeLessThan(1);
  });
});
