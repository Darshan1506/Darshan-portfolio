/**
 * Tunes played on the bridge. Low notes ring the long cables, high notes the
 * short ones; the left hand plays the left side, the melody the right. Notes
 * are [midi, beats]; 0 is a rest.
 *
 * "Slow orbit" was written for this site. The others are out of copyright,
 * in short arrangements for two hands: two by Beethoven, and two that films
 * made famous. The opening of Strauss's "Also sprach Zarathustra" (the
 * sunrise of 2001: A Space Odyssey) is arranged from its well-known fanfare;
 * Wagner's "Ride of the Valkyries" (Apocalypse Now) takes its melody note for
 * note from a public arrangement in B minor (flutetunes.com), joining the
 * theme's two halves and ending on B.
 *
 * Plain TypeScript, no React. Sound starts only from play, which the visitor
 * presses: nothing here makes an AudioContext of its own.
 */
import { CABLES_PER_SIDE } from "./bridge";

/** A note, or a chord of notes struck together, and how many beats it lasts. */
type Note = readonly [midi: number | readonly number[], beats: number];

type Written = {
  name: string;
  by: string;
  /** Seconds per beat. */
  beat: number;
  /** How long a struck note rings, in seconds. */
  ring: number;
  hi: Note[];
  lo: Note[];
};

/** One note to play: when (beats), how long, pitch, which hand, and how loud (1 if left out). */
export type Struck = {
  b: number;
  d: number;
  n: number;
  left: boolean;
  v?: number;
};

export type Tune = {
  name: string;
  by: string;
  /** Seconds per beat. */
  beat: number;
  /** How long a struck note rings, in seconds. */
  ring: number;
  notes: Struck[];
  /** Where it ends, in beats. */
  end: number;
};

/** A bare number is one beat long; a pair says how long. */
const single = (n: number | readonly number[]): Note =>
  typeof n === "number" ? [n, 1] : [n[0] ?? 0, n[1] ?? 1];

const orbitChords = [
  [48, 55, 63, 70],
  [56, 63, 68, 72],
  [51, 58, 63, 67],
  [50, 58, 62, 65],
  [48, 55, 63, 70],
  [56, 63, 68, 72],
  [51, 58, 63, 67],
  [50, 58, 62, 65],
];

/** The fanfare's chords: C major (E on top) and C minor (E flat). */
const major = [64, 67, 72, 76];
const minor = [63, 67, 72, 75];
/** The timpani after each fanfare: C and G, back and forth, ending on C. */
const timpani: Note[] = [
  ...[48, 55, 48, 55, 48, 55, 48, 55].map((n): Note => [n, 0.75]),
  [48, 3],
];
/** Each bar of the Valkyries' gallop: root, fifth, root, a dotted beat each. */
const gallop = (root: number, fifth: number): Note[] => [
  [root, 3],
  [fifth, 3],
  [root, 3],
];
const eliseTurn = [76, 75, 76, 75, 76, 71, 74, 72];

/** The written tunes: the first three ported note for note from the approved design. */
// biome-ignore format: the notes keep their written shape, phrase by phrase.
const WRITTEN = {
  orbit: {
    name: "Slow orbit",
    by: "Original",
    beat: 0.56,
    ring: 3.4,
    hi: [
      [79, 1.5], [75, 0.5], [74, 2], [72, 1], [75, 1], [80, 2], [79, 1.5],
      [77, 0.5], [70, 2], [74, 1], [77, 1], [82, 2], [84, 2], [79, 1],
      [75, 1], [80, 3], [79, 1], [77, 1], [75, 1], [79, 2], [74, 1], [70, 1],
      [72, 4],
    ],
    lo: [
      ...orbitChords.flatMap((c) =>
        [0, 1, 2, 3, 2, 1, 2, 1].map((i): Note => [c[i] as number, 0.5]),
      ),
      [48, 0.25], [55, 0.25], [63, 0.25], [67, 3],
    ],
  },
  fifth: {
    name: "Symphony No. 5",
    by: "Beethoven",
    beat: 0.16,
    ring: 1.5,
    hi: [
      0, 67, 67, 67, [63, 7], 0, 65, 65, 65, [62, 9], 0, 67, 67, 67, 63, 68,
      68, 68, 67, 75, 75, 75, [72, 4], 0, 67, 67, 67, 62, 68, 68, 68, 67, 77,
      77, 77, [74, 4], 0, 79, 79, 77, 75, 79, 79, 77, 75, 79, 79, 77, [75, 2],
      [72, 2], [72, 4], [74, 4], [79, 12],
    ].map(single),
    lo: [
      0, 55, 55, 55, [51, 7], 0, 53, 53, 53, [50, 9], [0, 12], [48, 4],
      [0, 12], [50, 4], [0, 4], [48, 4], [48, 4], [48, 4], [48, 4], [54, 4],
      [55, 12],
    ].map(single),
  },
  elise: {
    name: "Für Elise",
    by: "Beethoven",
    beat: 0.2,
    ring: 1.9,
    hi: [
      ...eliseTurn.map((n): Note => [n, 1]),
      [69, 3], [60, 1], [64, 1], [69, 1], [71, 3], [64, 1], [68, 1], [71, 1],
      [72, 3], [64, 1],
      ...eliseTurn.map((n): Note => [n, 1]),
      [69, 3], [60, 1], [64, 1], [69, 1], [71, 3], [64, 1], [72, 1], [71, 1],
      [69, 6],
    ],
    lo: [
      [0, 8], [45, 1], [52, 1], [57, 1], [0, 3], [52, 1], [56, 1], [59, 1],
      [0, 3], [45, 1], [52, 1], [57, 1], [0, 9], [45, 1], [52, 1], [57, 1],
      [0, 3], [52, 1], [56, 1], [59, 1], [0, 3], [45, 1], [52, 1], [57, 3],
    ],
  },
  sunrise: {
    name: "Zarathustra",
    by: "Strauss",
    beat: 0.45,
    ring: 3.2,
    hi: [
      [0, 8],
      // C, G, C, then the chord: major, at once minor.
      [60, 2], [67, 2], [72, 4], [major, 1], [minor, 3],
      [0, 9],
      // Again, the other way round: minor, then major.
      [60, 2], [67, 2], [72, 4], [minor, 1], [major, 3],
      [0, 9],
      // The third time it climbs, E to C, and breaks into C major.
      [60, 2], [67, 2], [72, 4], [major, 1], [[65, 69, 72, 77], 3],
      [[64, 67, 72, 79], 1], [[65, 69, 72, 81], 1], [[67, 71, 74, 83], 2],
      [[64, 67, 72, 84], 8],
    ],
    lo: [
      // The low C underneath, from the start.
      [48, 4], [48, 4],
      [48, 4], [48, 4], [48, 4],
      ...timpani,
      [48, 4], [48, 4], [48, 4],
      ...timpani,
      [48, 4], [48, 4], [48, 1], [53, 3],
      [55, 2], [55, 2], [[48, 55], 8],
    ],
  },
  valkyries: {
    name: "Valkyries",
    by: "Wagner",
    beat: 0.2,
    ring: 1.8,
    hi: [
      [66, 1],
      [71, 1.5], [66, 0.5], [71, 1], [74, 3], [71, 3],
      [74, 1.5], [71, 0.5], [74, 1], [78, 3], [74, 3],
      [78, 1.5], [74, 0.5], [78, 1], [81, 3], [69, 3],
      [74, 1.5], [69, 0.5], [74, 1], [78, 14],
      [69, 1],
      [74, 1.5], [69, 0.5], [74, 1], [78, 3], [74, 3],
      [78, 1.5], [74, 0.5], [78, 1], [81, 3], [78, 3],
      [81, 1.5], [78, 0.5], [81, 1], [85, 3], [73, 3],
      [78, 1.5], [73, 0.5], [78, 1], [82, 6],
      [83, 9],
    ],
    lo: [
      [0, 1],
      ...gallop(47, 54), ...gallop(47, 54), ...gallop(50, 57),
      ...gallop(50, 57), ...gallop(50, 57), ...gallop(50, 57),
      ...gallop(50, 57), ...gallop(54, 61), ...gallop(54, 61),
      ...gallop(47, 54),
    ],
  },
} satisfies Record<string, Written>;

/** Every tune becomes one list of notes: when, how long, pitch, which hand. */
export function notesOf(tune: Pick<Written, "hi" | "lo">): {
  notes: Struck[];
  end: number;
} {
  const notes: Struck[] = [];
  let end = 0;
  for (const [part, left] of [
    [tune.hi, false],
    [tune.lo, true],
  ] as const) {
    let b = 0;
    for (const [n, d] of part) {
      for (const one of typeof n === "number" ? [n] : n) {
        if (one) notes.push({ b, d, n: one, left });
      }
      b += d;
    }
    end = Math.max(end, b);
  }
  return { notes, end };
}

const written = ({ name, by, beat, ring, ...parts }: Written): Tune => ({
  name,
  by,
  beat,
  ring,
  ...notesOf(parts),
});

/** The tunes, in the order the player steps through them. */
export function createTunes(): Tune[] {
  return [
    written(WRITTEN.orbit),
    written(WRITTEN.fifth),
    written(WRITTEN.elise),
    written(WRITTEN.sunrise),
    written(WRITTEN.valkyries),
  ];
}

/** The longest cable is 32, the shortest 0. */
const LONGEST = CABLES_PER_SIDE - 1;

/**
 * The cable a note rings, 0 (shortest) to 32 (longest): A2 (45) and below
 * ring the longest, F6 (85) and above the shortest.
 */
export function cableFor(n: number): number {
  return Math.max(
    0,
    Math.min(LONGEST, Math.round(LONGEST - ((n - 45) / 40) * LONGEST)),
  );
}

/** A midi note's frequency in hertz. */
export function frequencyOf(n: number): number {
  return 440 * 2 ** ((n - 69) / 12);
}

/** Which of the four bars a note lifts most: low on the left, high on the right. */
export function barFor(n: number): number {
  return Math.max(0, Math.min(3, Math.floor((n - 48) / 9)));
}

// ---- Playback ----

/** What the scene lends the player: its sound and its cables. */
export type Instrument = {
  /** The scene's one AudioContext, made (and woken) on first call. */
  audio(): AudioContext;
  /** Rings cable i on the left (-1) or right (1): it vibrates, silently. */
  ring(side: -1 | 1, i: number): void;
  /** Pressing play counts as touching the scene. */
  touched(): void;
};

export type PlayerHooks = {
  /** The scene's instrument, or null if the scene couldn't draw. */
  instrument(): Instrument | null;
  /** The tune or playing state changed; dir is +1 or -1 when the tune did. */
  onChange(dir: 1 | -1 | 0): void;
  /** A note sounded (midi), for the four bars. */
  onNote(n: number): void;
};

export type Player = {
  readonly tunes: readonly Tune[];
  /** The tune showing, by index. */
  current(): number;
  playing(): boolean;
  /** How far through the tune, 0 to 1. */
  progress(): number;
  play(): void;
  pause(): void;
  toggle(): void;
  next(): void;
  /** Back to the start if more than 3 seconds in, else the tune before. */
  previous(): void;
  /** Stops everything and lets go of the sound. Safe to call twice. */
  destroy(): void;
};

/** The first note sounds this long after play, in milliseconds. */
const LEAD_MS = 80;
/** The gap between one tune ending and the next starting. */
const TAIL_MS = 1100;
/** Previous restarts the tune when it is further in than this, in seconds. */
const RESTART_AFTER = 3;

export function createPlayer(hooks: PlayerHooks): Player {
  const tunes = createTunes();
  const last = tunes.length - 1;
  let cur = 0;
  /** Beats in, when last paused. */
  let pos = 0;
  /** When play last started, by performance.now(), plus the lead. */
  let since = 0;
  let on = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let instrument: Instrument | null = null;
  let destroyed = false;

  const tune = () => tunes[cur] as Tune;
  const clear = () => {
    for (const id of timers) clearTimeout(id);
    timers = [];
  };
  const later = (ms: number, fn: () => void) => {
    timers.push(setTimeout(fn, ms));
  };

  /** Wakes the scene's sound and routes the player through one master gain. */
  const open = (): AudioContext | null => {
    instrument = hooks.instrument();
    if (!instrument) return null;
    const audio = instrument.audio();
    if (audio !== ctx) {
      // A new context (the scene was mounted again): start the route afresh.
      ctx = audio;
      master = audio.createGain();
      master.connect(audio.destination);
    }
    return ctx;
  };

  /** Where the tune is now, in beats. */
  const place = () => {
    const t = tune();
    if (!on) return pos;
    return Math.min(t.end, pos + (performance.now() - since) / 1000 / t.beat);
  };

  const strike = (q: Struck, ring: number) => {
    if (!ctx || !master || !instrument) return;
    instrument.ring(q.left ? -1 : 1, cableFor(q.n));
    hooks.onNote(q.n);
    const f = frequencyOf(q.n);
    const t = ctx.currentTime;
    const v = (q.left ? 0.07 : 0.12) * (q.v ?? 1);
    for (const [m, k, d] of [
      [1, 1, ring],
      [2.003, 0.35, ring * 0.6],
      [3.01, 0.14, ring * 0.35],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = m === 1 ? "triangle" : "sine";
      osc.frequency.value = f * m;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(v * k, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + d);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + d);
    }
  };

  const fadeOut = () => {
    if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  };

  /** Stops, keeping the place unless asked to go back to the start. */
  const hush = (back = false) => {
    pos = back ? 0 : place();
    on = false;
    clear();
    fadeOut();
    hooks.onChange(0);
  };

  const step = (d: 1 | -1) => {
    hush(true);
    cur = (cur + d + tunes.length) % tunes.length;
    pos = 0;
    hooks.onChange(d);
  };

  /** A tune finished: on to the next, or stop after the last. */
  const ended = () => {
    const wasLast = cur === last;
    step(1);
    if (!wasLast) safely(perform);
  };

  const perform = () => {
    if (destroyed) return;
    const audio = open();
    if (!audio || !master || !instrument) return;
    instrument.touched();
    clear();
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(1, audio.currentTime, 0.01);
    const t = tune();
    on = true;
    if (pos >= t.end - 0.01) pos = 0;
    since = performance.now() + LEAD_MS;
    for (const q of t.notes) {
      if (q.b >= pos - 0.001) {
        later(LEAD_MS + (q.b - pos) * t.beat * 1000, () => strike(q, t.ring));
      }
    }
    later(TAIL_MS + (t.end - pos) * t.beat * 1000, ended);
    hooks.onChange(0);
  };

  const safely = (fn: () => void) => {
    try {
      fn();
    } catch {
      on = false;
      hooks.onChange(0);
    }
  };

  return {
    tunes,
    current: () => cur,
    playing: () => on,
    progress() {
      return place() / tune().end;
    },
    play() {
      if (!on) safely(perform);
    },
    pause() {
      if (on) hush();
    },
    toggle() {
      if (on) hush();
      else safely(perform);
    },
    next() {
      const was = on;
      step(1);
      if (was) safely(perform);
    },
    previous() {
      const was = on;
      if (place() * tune().beat > RESTART_AFTER) hush(true);
      else step(-1);
      if (was) safely(perform);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      on = false;
      clear();
      master?.disconnect();
      master = null;
      ctx = null;
    },
  };
}
