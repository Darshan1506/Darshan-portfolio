/** A seeded random number generator (Park–Miller), so every visit draws the same scene. */
export type Random = () => number;

export const SEED = 11;

export function createRandom(seed: number = SEED): Random {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
