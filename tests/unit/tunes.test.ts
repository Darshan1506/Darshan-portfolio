/**
 * The tunes on the cables: their notes, and the player, with a small fake
 * AudioContext and fake timers.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CABLES_PER_SIDE } from "@/features/sea-link/engine/bridge";
import {
  barFor,
  cableFor,
  createPlayer,
  createTunes,
  frequencyOf,
  type Instrument,
} from "@/features/sea-link/engine/tunes";

const tunes = createTunes();

describe("the tunes", () => {
  it("are, in order, three from the design and then the two film pieces", () => {
    expect(tunes.map((t) => [t.name, t.by])).toEqual([
      ["Slow orbit", "Original"],
      ["Symphony No. 5", "Beethoven"],
      ["Für Elise", "Beethoven"],
      ["Zarathustra", "Strauss"],
      ["Valkyries", "Wagner"],
    ]);
  });

  it("every note of every tune maps to a real cable, without clamping", () => {
    for (const t of tunes) {
      const notes = t.notes.map((q) => q.n);
      expect(notes.length).toBeGreaterThan(10);
      for (const n of notes) {
        // A2 to F6: the notes the 33 cables span.
        expect(n).toBeGreaterThanOrEqual(45);
        expect(n).toBeLessThanOrEqual(85);
        const i = cableFor(n);
        expect(Number.isInteger(i)).toBe(true);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(CABLES_PER_SIDE);
      }
    }
  });

  it("low notes ring the long cables, high notes the short ones", () => {
    expect(cableFor(45)).toBe(32);
    expect(cableFor(85)).toBe(0);
    for (let n = 46; n <= 85; n++) {
      expect(cableFor(n)).toBeLessThanOrEqual(cableFor(n - 1));
    }
    expect(cableFor(20)).toBe(32);
    expect(cableFor(120)).toBe(0);
  });

  it("are ported exactly: lengths in beats, tempo and ring", () => {
    const written = tunes.slice(0, 3);
    expect(
      written.map((t) => [t.name, t.end, t.notes.length, t.beat, t.ring]),
    ).toEqual([
      ["Slow orbit", 35.75, 91, 0.56, 3.4],
      ["Symphony No. 5", 92, 64, 0.16, 1.5],
      ["Für Elise", 50, 53, 0.2, 1.9],
    ]);
  });

  it("the left hand plays the left side, the melody the right", () => {
    const orbit = tunes[0];
    if (!orbit) throw new Error("no Slow orbit");
    expect(orbit.notes.filter((q) => !q.left)[0]).toEqual({
      b: 0,
      d: 1.5,
      n: 79,
      left: false,
    });
    expect(orbit.notes.filter((q) => q.left)[0]).toEqual({
      b: 0,
      d: 0.5,
      n: 48,
      left: true,
    });
  });

  it("A4 is 440 Hz", () => {
    expect(frequencyOf(69)).toBe(440);
    expect(frequencyOf(81)).toBeCloseTo(880);
  });

  it("the four bars: low notes lift the left, high the right", () => {
    expect([40, 50, 60, 70, 80, 90].map(barFor)).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe("the two film pieces", () => {
  const [sunrise, valkyries] = tunes.slice(3);
  if (!sunrise || !valkyries) throw new Error("missing");

  it("both hands end together, with nothing left hanging", () => {
    for (const t of [sunrise, valkyries]) {
      const ends = [true, false].map((left) =>
        Math.max(
          ...t.notes.filter((q) => q.left === left).map((q) => q.b + q.d),
        ),
      );
      expect(ends[0]).toBe(ends[1]);
      expect(t.end).toBe(ends[0]);
    }
    expect([sunrise.end, valkyries.end]).toEqual([74, 91]);
  });

  it("Zarathustra: C, G, C three times, major then minor, minor then major, then C major", () => {
    const hi = sunrise.notes.filter((q) => !q.left);
    const at = (b: number) =>
      hi
        .filter((q) => q.b === b)
        .map((q) => q.n)
        .sort((x, y) => x - y);
    for (const start of [8, 29, 50]) {
      expect([at(start), at(start + 2), at(start + 4)]).toEqual([
        [60],
        [67],
        [72],
      ]);
    }
    expect(at(16)).toContain(76);
    expect(at(17)).toContain(75);
    expect(at(37)).toContain(75);
    expect(at(38)).toContain(76);
    expect(at(66)).toEqual([64, 67, 72, 84]);
    // The timpani between: C and G, back and forth.
    const drums = sunrise.notes.filter((q) => q.left && q.b >= 20 && q.b < 29);
    expect(drums.map((q) => q.n)).toEqual([48, 55, 48, 55, 48, 55, 48, 55, 48]);
  });

  it("Valkyries: the theme climbs B minor, then D major, to C sharp and resolves on B", () => {
    const melody = valkyries.notes.filter((q) => !q.left).map((q) => q.n);
    expect(melody.slice(0, 6)).toEqual([66, 71, 66, 71, 74, 71]);
    expect(Math.max(...melody)).toBe(85);
    expect(melody.slice(-2)).toEqual([82, 83]);
    // In 9/8: every bar of the gallop is nine eighths, after a one-eighth pickup.
    const bass = valkyries.notes.filter((q) => q.left);
    expect(bass[0]?.b).toBe(1);
    for (const q of bass) expect((q.b - 1) % 3).toBe(0);
  });
});

// ---- The player ----

class FakeAudio {
  static made = 0;
  currentTime = 0;
  outputLatency = 0;
  destination = {};
  oscillators = 0;
  constructor() {
    FakeAudio.made++;
  }
  createGain() {
    const param = {
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime: vi.fn(),
      cancelScheduledValues() {},
    };
    return {
      gain: param,
      connect: (node: unknown) => node,
      disconnect() {},
    };
  }
  createOscillator() {
    this.oscillators++;
    return {
      type: "",
      frequency: { value: 0 },
      connect: (node: unknown) => node,
      start() {},
      stop() {},
    };
  }
}

let audio: FakeAudio | null;
let rings: [number, number][];
let touched: number;
let changes: number[];
let notes: number[];

const instrument = (): Instrument => ({
  audio() {
    audio ??= new FakeAudio();
    return audio as unknown as AudioContext;
  },
  ring: (side, i) => rings.push([side, i]),
  touched: () => {
    touched++;
  },
});

const start = (withScene = true) =>
  createPlayer({
    instrument: () => (withScene ? instrument() : null),
    onChange: (dir) => changes.push(dir),
    onNote: (n) => notes.push(n),
  });

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudio.made = 0;
  audio = null;
  rings = [];
  touched = 0;
  changes = [];
  notes = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the player", () => {
  it("makes no sound, and no AudioContext, until play", () => {
    const player = start();
    vi.advanceTimersByTime(60_000);
    expect(FakeAudio.made).toBe(0);
    expect(rings).toEqual([]);
    expect(player.playing()).toBe(false);
    player.play();
    expect(FakeAudio.made).toBe(1);
  });

  it("play counts as touching the scene", () => {
    const player = start();
    player.play();
    expect(touched).toBe(1);
  });

  it("plays a tune's notes on the cables, each in time", () => {
    const player = start();
    player.play();
    expect(player.playing()).toBe(true);
    // Nothing for the first 80 ms...
    vi.advanceTimersByTime(79);
    expect(rings).toEqual([]);
    // ...then Slow orbit's first beat: the melody's G5 on the right, the
    // left hand's C3 on the left, both at once.
    vi.advanceTimersByTime(1);
    expect(rings).toEqual(
      expect.arrayContaining([
        [1, cableFor(79)],
        [-1, cableFor(48)],
      ]),
    );
    expect(notes).toEqual(expect.arrayContaining([79, 48]));
    // Three partials a note.
    expect(audio?.oscillators).toBe(rings.length * 3);
  });

  it("pauses: the notes stop, and play carries on from there", () => {
    const player = start();
    player.play();
    vi.advanceTimersByTime(2000);
    player.pause();
    const rung = rings.length;
    const at = player.progress();
    expect(player.playing()).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(rings.length).toBe(rung);
    expect(player.progress()).toBeCloseTo(at);
    player.play();
    vi.advanceTimersByTime(1000);
    expect(rings.length).toBeGreaterThan(rung);
    expect(player.progress()).toBeGreaterThan(at);
  });

  it("next and previous step through the tunes, wrapping round, and keep playing", () => {
    const player = start();
    player.next();
    expect(player.current()).toBe(1);
    expect(player.playing()).toBe(false);
    player.previous();
    player.previous();
    expect(player.current()).toBe(4);
    player.play();
    player.next();
    expect(player.current()).toBe(0);
    expect(player.playing()).toBe(true);
    expect(changes.filter((d) => d !== 0)).toEqual([1, -1, -1, 1]);
  });

  it("previous goes back to the start if the tune is more than 3 seconds in", () => {
    const player = start();
    player.play();
    vi.advanceTimersByTime(4000);
    player.previous();
    expect(player.current()).toBe(0);
    expect(player.progress()).toBeLessThan(0.01);
    expect(player.playing()).toBe(true);
    vi.advanceTimersByTime(2000);
    player.previous();
    expect(player.current()).toBe(4);
  });

  it("when a tune ends the next starts; after the last it stops, back at the first", () => {
    const player = start();
    player.next();
    player.next();
    expect(player.tunes[player.current()]?.name).toBe("Für Elise");
    player.play();
    // Für Elise: 50 beats of 0.2 s, then a 1.1 s pause.
    vi.advanceTimersByTime(50 * 200 + 1099);
    expect(player.tunes[player.current()]?.name).toBe("Für Elise");
    vi.advanceTimersByTime(1);
    expect(player.tunes[player.current()]?.name).toBe("Zarathustra");
    expect(player.playing()).toBe(true);

    // Zarathustra ends, then the Valkyries: back to the first tune, stopped.
    for (const i of [3, 4]) {
      const t = player.tunes[i];
      if (!t) throw new Error("missing");
      expect(player.current()).toBe(i);
      vi.advanceTimersByTime(80 + t.end * t.beat * 1000 + 1100);
    }
    expect(player.current()).toBe(0);
    expect(player.playing()).toBe(false);
  });

  it("strikes every note of a chord at once, each on its own cable", () => {
    const player = start();
    player.previous();
    player.previous();
    expect(player.tunes[player.current()]?.name).toBe("Zarathustra");
    player.play();
    // To the first chord, 16 beats of 0.45 s in: four notes, four cables.
    vi.advanceTimersByTime(80 + 16 * 450 - 1);
    rings = [];
    notes = [];
    vi.advanceTimersByTime(2);
    const chord = [64, 67, 72, 76];
    expect([...notes].sort((a, b) => a - b)).toEqual(
      expect.arrayContaining(chord),
    );
    expect(new Set(rings.map(([, i]) => i)).size).toBe(rings.length);
  });

  it("does nothing without a scene to play on", () => {
    const player = start(false);
    player.play();
    expect(player.playing()).toBe(false);
    expect(FakeAudio.made).toBe(0);
  });

  it("destroy stops everything and leaves no timers", () => {
    const player = start();
    player.play();
    player.destroy();
    expect(vi.getTimerCount()).toBe(0);
    expect(player.playing()).toBe(false);
    player.destroy();
    vi.advanceTimersByTime(60_000);
    expect(rings.length).toBe(0);
  });
});
