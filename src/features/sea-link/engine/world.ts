import { createRandom, SEED } from "./random";
import { type City, generateCity } from "./skyline";
import { type Car, generateCars } from "./traffic";
import { generateWaves, type Wave } from "./water";

/** Everything random in the scene, fixed for a given seed. */
export type World = {
  city: City;
  waves: Wave[];
  cars: Car[];
};

/**
 * Draws skyline, waves and cars from ONE random stream, in this order, so the
 * scene matches the approved design exactly. Do not reorder.
 */
export function createWorld(seed: number = SEED): World {
  const random = createRandom(seed);
  const city = generateCity(random);
  const waves = generateWaves(random);
  const cars = generateCars(random);
  return { city, waves, cars };
}
