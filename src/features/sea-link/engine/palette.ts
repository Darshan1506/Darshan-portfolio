/**
 * The scene's colours through the day. Four keyed looks, blended along a
 * schedule of decimal hours. (The page theme switches at fixed hours in
 * lib/time.ts; the scene's light changes gradually.)
 */

export type RGB = [number, number, number];

export type Look = {
  /** Lit concrete. */
  light: RGB;
  /** Concrete in shade. */
  shade: RGB;
  cable: RGB;
  horizon: RGB;
  water: RGB;
  skyline: RGB;
  /** Sun or moon. */
  orb: RGB;
  /** 0 by day, 1 at night: lamps, windows and headlights fade in with it. */
  night: number;
  /** How strongly the faces turned towards us are lit. */
  front: number;
};

type Keyed = {
  [K in keyof Look]: Look[K] extends RGB ? string : number;
};

const looks = {
  dawn: {
    light: "#fbe3d6",
    shade: "#a58c97",
    cable: "#84707d",
    horizon: "#f9b7a0",
    water: "#c9a3ab",
    skyline: "#dcb3b2",
    orb: "#ff7d5a",
    night: 0,
    front: 0.62,
  },
  day: {
    light: "#f4f1ea",
    shade: "#9aa1a8",
    cable: "#6f7881",
    horizon: "#c4deed",
    water: "#86aebf",
    skyline: "#b9c8d3",
    orb: "#ffc83d",
    night: 0,
    front: 0.86,
  },
  dusk: {
    light: "#f2b08a",
    shade: "#5d3f4b",
    cable: "#5f4450",
    horizon: "#f58d55",
    water: "#b96f5c",
    skyline: "#c48577",
    orb: "#f4511f",
    night: 0.25,
    front: 0.38,
  },
  night: {
    light: "#ffe2ad",
    shade: "#5a5b69",
    cable: "#d8cfb6",
    horizon: "#33406a",
    water: "#17203a",
    skyline: "#232a44",
    orb: "#efeada",
    night: 1,
    front: 0.8,
  },
} as const satisfies Record<string, Keyed>;

type LookName = keyof typeof looks;

/** Hours at which each look is fully reached; between them, colours blend. */
const schedule: [number, LookName][] = [
  [0, "night"],
  [5.2, "night"],
  [6.2, "dawn"],
  [8.4, "dawn"],
  [10.4, "day"],
  [15.4, "day"],
  [17.5, "dusk"],
  [18.7, "dusk"],
  [19.4, "night"],
  [24, "night"],
];

export const hex = (color: string): RGB => [
  Number.parseInt(color.slice(1, 3), 16),
  Number.parseInt(color.slice(3, 5), 16),
  Number.parseInt(color.slice(5, 7), 16),
];

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const css = (color: RGB, alpha = 1): string =>
  `rgba(${color.map(Math.round)},${alpha})`;

const colorKeys = [
  "light",
  "shade",
  "cable",
  "horizon",
  "water",
  "skyline",
  "orb",
] as const;

/** The scene's look at a decimal hour in [0, 24). */
export function lookAt(hour: number): Look {
  const next = Math.max(
    1,
    schedule.findIndex(([at]) => at > hour),
  );
  const [fromHour, fromName] = schedule[next - 1] as [number, LookName];
  const [toHour, toName] = schedule[next] as [number, LookName];
  const t = (hour - fromHour) / (toHour - fromHour);
  const from = looks[fromName];
  const to = looks[toName];
  const look = {
    night: lerp(from.night, to.night, t),
    front: lerp(from.front, to.front, t),
  } as Look;
  for (const key of colorKeys) look[key] = mix(hex(from[key]), hex(to[key]), t);
  return look;
}
