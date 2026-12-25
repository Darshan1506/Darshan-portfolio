import { describe, expect, it } from "vitest";
import { createRandom } from "@/features/sea-link/engine/random";
import { CAR_COUNT } from "@/features/sea-link/engine/traffic";
import { WAVE_COUNT } from "@/features/sea-link/engine/water";
import { createWorld } from "@/features/sea-link/engine/world";

describe("createRandom", () => {
  it("is the Park–Miller generator seeded with 11", () => {
    const random = createRandom();
    expect(random()).toBeCloseTo((11 * 16807) / 2147483647, 15);
    expect(random()).toBeCloseTo(
      ((11 * 16807 * 16807) % 2147483647) / 2147483647,
      15,
    );
  });

  it("stays between 0 and 1", () => {
    const random = createRandom(7);
    for (let i = 0; i < 10_000; i++) {
      const n = random();
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe("createWorld", () => {
  it("is the same on every visit", () => {
    expect(createWorld()).toEqual(createWorld());
  });

  it("changes with the seed", () => {
    expect(createWorld(12)).not.toEqual(createWorld());
  });

  it("has two skyline layers spanning the view, 420 waves and 26 cars", () => {
    const { city, waves, cars } = createWorld();
    for (const layer of city) {
      expect(layer[0]?.x).toBe(-1.9);
      expect(layer.at(-1)?.x).toBeLessThan(1.9);
      expect(layer.length).toBeGreaterThan(40);
    }
    expect(waves).toHaveLength(WAVE_COUNT);
    expect(cars).toHaveLength(CAR_COUNT);
    expect(cars.filter((car) => car.lane === 1)).toHaveLength(13);
  });
});
