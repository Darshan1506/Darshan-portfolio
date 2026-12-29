/**
 * The near stay cables as strings. Touch one and it vibrates and plays a soft
 * note: long cables low, short ones high, on a pentatonic scale. Sound starts
 * only from a touch; the AudioContext is created on the first pluck.
 */
import { CABLES_PER_SIDE, cableFan } from "./bridge";
import { css, type Look, mix } from "./palette";
import { LANE, type Point, project, type View } from "./projection";

/** A string: s = -1 west of the pylon or 1 east, i = 0 (shortest) to 32 (longest). */
export type CableId = { s: -1 | 1; i: number };

export type Pluck = CableId & { t: number };

const MAX_PLUCKS = 24;
const PLUCK_LIFE = 1.8;
/** How close a touch must be to a cable, in CSS pixels. */
const REACH = 7;

/** The near fan of the near carriageway: the cables in front of everything. */
const near = cableFan(-LANE, -1);

/** A cable's ends on screen: deck anchor, then tower anchor. */
export function cableEnds(view: View, { s, i }: CableId): [Point, Point] {
  const cable = near[(s < 0 ? 0 : CABLES_PER_SIDE) + i];
  if (!cable) throw new RangeError(`No cable ${s},${i}`);
  return [project(view, ...cable.deck), project(view, ...cable.tower)];
}

/** The cable nearest a point (device px), if one is within reach. */
export function cableAt(view: View, x: number, y: number): CableId | null {
  let best: CableId | null = null;
  let bestDistance = REACH * view.D;
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < CABLES_PER_SIDE; i++) {
      const [a, b] = cableEnds(view, { s, i });
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const k = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
      if (k < 0.02 || k > 0.98) continue;
      const d = Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy);
      if (d < bestDistance) {
        bestDistance = d;
        best = { s, i };
      }
    }
  }
  return best;
}

/** Plucks with a new one added, keeping at most 24. */
export function addPluck(plucks: Pluck[], cable: CableId): Pluck[] {
  return [...plucks, { ...cable, t: 0 }].slice(-MAX_PLUCKS);
}

/** Plucks aged by dt seconds, dropping those that have rung out. */
export function agePlucks(plucks: Pluck[], dt: number): Pluck[] {
  return plucks
    .map((p) => ({ ...p, t: p.t + dt }))
    .filter((p) => p.t <= PLUCK_LIFE);
}

const SCALE = [0, 2, 4, 7, 9];

/** The note for cable i, in hertz: the longest is G2 (98 Hz), shorter ones climb a pentatonic scale. */
export function noteFor(i: number): number {
  const k = Math.floor((CABLES_PER_SIDE - 1 - i) / 2.2);
  return 98 * 2 ** (((SCALE[k % 5] as number) + 12 * Math.floor(k / 5)) / 12);
}

/** Plays cable i's note: a plucked tone with two quiet overtones. */
export function playNote(audio: AudioContext, i: number): void {
  const f = noteFor(i);
  const t = audio.currentTime;
  for (const [m, v, d] of [
    [1, 0.13, 1.9],
    [2.003, 0.05, 1.1],
    [3.01, 0.025, 0.6],
  ] as const) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = m === 1 ? "triangle" : "sine";
    osc.frequency.value = f * m;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(v, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0004, t + d);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + d);
  }
}

/** The same cable, or both none. */
export function sameCable(a: CableId | null, b: CableId | null): boolean {
  return a === b || (a !== null && b !== null && a.s === b.s && a.i === b.i);
}

/** The cable under a mouse that hasn't pressed yet: a quiet glow, no sound. */
export function paintNear(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  cable: CableId | null,
): void {
  if (!cable) return;
  const [a, b] = cableEnds(view, cable);
  g.strokeStyle = css(
    look.night > 0.5 ? [255, 236, 180] : mix(look.orb, look.shade, 0.3),
    0.75,
  );
  g.lineWidth = 1.3 * view.D;
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}

/** Vibrating cables, bright against the bridge. */
export function paintPlucks(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  plucks: Pluck[],
): void {
  for (const { s, i, t } of plucks) {
    const [a, b] = cableEnds(view, { s, i });
    const A = Math.exp(-t * 2.6) * 7 * view.D * Math.sin(t * 46);
    const n: Point = [a[1] - b[1], b[0] - a[0]];
    const l = Math.hypot(...n) || 1;
    g.strokeStyle = css(
      look.night > 0.5 ? [255, 236, 180] : mix(look.orb, look.shade, 0.25),
      Math.max(0, 1 - t / 1.8),
    );
    g.lineWidth = 1.6 * view.D;
    g.beginPath();
    g.moveTo(...a);
    g.quadraticCurveTo(
      (a[0] + b[0]) / 2 + (n[0] / l) * A,
      (a[1] + b[1]) / 2 + (n[1] / l) * A,
      ...b,
    );
    g.stroke();
  }
}
