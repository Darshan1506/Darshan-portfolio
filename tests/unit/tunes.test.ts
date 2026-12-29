/**
 * The tunes on the cables: their notes, and the player, with a small fake
 * AudioContext and fake timers.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CABLES_PER_SIDE } from "@/features/sea-link/engine/bridge";
import {
  MY_MUSIC_BEATS,
  MY_MUSIC_TEMPO,
} from "@/features/sea-link/engine/my-music";
import {
  barFor,
  beatAfter,
  cableFor,
  createPlayer,
  createTunes,
  frequencyOf,
  type Instrument,
} from "@/features/sea-link/engine/tunes";

const tunes = createTunes("Darshan Rajpurohit");

describe("the tunes", () => {
  it("are, in order, the four from the design and then My music", () => {
    expect(tunes.map((t) => [t.name, t.by])).toEqual([
      ["Slow orbit", "Original"],
      ["Ode to Joy", "Beethoven"],
      ["Symphony No. 5", "Beethoven"],
      ["Für Elise", "Beethoven"],
      ["My music", "Darshan Rajpurohit"],
    ]);
  });

  it("every note of every tune maps to a real cable, without clamping", () => {
    for (const t of tunes) {
      const notes =
        t.kind === "notes"
          ? t.notes.map((q) => q.n)
          : t.beats.map(([, n]) => n);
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
    const written = tunes.filter((t) => t.kind === "notes");
    expect(
      written.map((t) => [t.name, t.end, t.notes.length, t.beat, t.ring]),
    ).toEqual([
      ["Slow orbit", 35.75, 91, 0.56, 3.4],
      ["Ode to Joy", 33, 46, 0.42, 1.8],
      ["Symphony No. 5", 92, 64, 0.16, 1.5],
      ["Für Elise", 50, 53, 0.2, 1.9],
    ]);
  });

  it("the left hand plays the left side, the melody the right", () => {
    const orbit = tunes[0];
    if (orbit?.kind !== "notes") throw new Error("Slow orbit has notes");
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

describe("My music's beats", () => {
  it("run in time order through the recording (67 s, its first half)", () => {
    const times = MY_MUSIC_BEATS.map(([t]) => t);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]).toBeGreaterThanOrEqual(times[i - 1] as number);
    }
    expect(times[0]).toBeGreaterThanOrEqual(0);
    expect(times.at(-1)).toBeLessThan(67);
  });

  it("keep the song's pulse: rings a beat, half a beat or two beats apart", () => {
    // About 96 beats a minute: one every 0.63 s.
    expect(MY_MUSIC_TEMPO).toBeGreaterThan(90);
    expect(MY_MUSIC_TEMPO).toBeLessThan(100);
    const beat = 60 / MY_MUSIC_TEMPO;
    const times = [...new Set(MY_MUSIC_BEATS.map(([t]) => t))];
    // One ring a beat, more or less, from the start to the fade.
    expect(times.length / 67).toBeGreaterThan(1.2);
    expect(times.length / 67).toBeLessThan(2.5);
    expect(times[0]).toBeLessThan(1);
    for (let i = 1; i < times.length; i++) {
      const gap = (times[i] as number) - (times[i - 1] as number);
      // Each ring snaps to the hit itself, so allow a little either side.
      const off = Math.min(
        ...[0.5, 1, 2].map((k) => Math.abs(gap - k * beat) / (k * beat)),
      );
      expect(off).toBeLessThan(0.15);
    }
  });

  it("fall silent as the music fades out, from about 60 s", () => {
    const last = MY_MUSIC_BEATS.at(-1)?.[0] ?? 0;
    expect(last).toBeGreaterThan(60);
    expect(last).toBeLessThan(65);
  });

  it("are found from any point, for a start or a jump back", () => {
    const beats = [
      [0.5, 50],
      [1, 60],
      [1, 70],
      [2, 80],
    ] as const;
    expect(beatAfter(beats, 0)).toBe(0);
    expect(beatAfter(beats, 0.5)).toBe(0);
    expect(beatAfter(beats, 0.6)).toBe(1);
    expect(beatAfter(beats, 1)).toBe(1);
    expect(beatAfter(beats, 1.5)).toBe(3);
    expect(beatAfter(beats, 9)).toBe(4);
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
  createMediaElementSource() {
    return { connect: (node: unknown) => node };
  }
}

class FakeMedia {
  static all: FakeMedia[] = [];
  src = "";
  preload = "";
  currentTime = 0;
  duration = 125;
  ended = false;
  paused = true;
  listeners: Record<string, () => void> = {};
  constructor() {
    FakeMedia.all.push(this);
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  addEventListener(type: string, fn: () => void) {
    this.listeners[type] = fn;
  }
  removeAttribute() {}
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
  createPlayer("Darshan Rajpurohit", {
    instrument: () => (withScene ? instrument() : null),
    onChange: (dir) => changes.push(dir),
    onNote: (n) => notes.push(n),
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Audio", FakeMedia);
  FakeAudio.made = 0;
  FakeMedia.all = [];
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
    player.next();
    expect(player.tunes[player.current()]?.name).toBe("Für Elise");
    player.play();
    // Für Elise: 50 beats of 0.2 s, then a 1.1 s pause.
    vi.advanceTimersByTime(50 * 200 + 1099);
    expect(player.tunes[player.current()]?.name).toBe("Für Elise");
    vi.advanceTimersByTime(1);
    expect(player.tunes[player.current()]?.name).toBe("My music");
    expect(player.playing()).toBe(true);
    expect(FakeMedia.all).toHaveLength(1);
    expect(FakeMedia.all[0]?.src).toBe("/music/my-music.m4a");

    // My music ends: back to the first tune, stopped.
    FakeMedia.all[0]?.listeners.ended?.();
    expect(player.current()).toBe(0);
    expect(player.playing()).toBe(false);
  });

  it("My music is fetched only when played, and its beats ring the cables as they are heard", () => {
    const player = start();
    player.previous();
    expect(player.tunes[player.current()]?.name).toBe("My music");
    expect(FakeMedia.all).toHaveLength(0);
    player.play();
    const media = FakeMedia.all[0];
    if (!media || !audio) throw new Error("no recording");
    expect(media.paused).toBe(false);
    // No written notes: the recording makes the sound.
    expect(audio.oscillators).toBe(0);

    const upTo = (t: number) => MY_MUSIC_BEATS.filter(([at]) => at <= t).length;
    media.currentTime = 0;
    player.listen();
    media.currentTime = 10;
    player.listen();
    // Beats long gone when drawing resumes are let go: only the last 0.25 s ring.
    const recent = upTo(10) - MY_MUSIC_BEATS.filter(([at]) => at < 9.75).length;
    expect(rings.length).toBe(upTo(0) + recent);
    rings = [];
    for (let t = 10; t <= 20; t += 1 / 60) {
      media.currentTime = t;
      player.listen();
    }
    expect(rings.length).toBe(upTo(20) - upTo(10));
    // Each rings its own cable: low on the left, high on the right.
    for (const [side, i] of rings) {
      expect(side === -1 ? i : 32 - i).toBeGreaterThanOrEqual(0);
    }
    expect(player.progress()).toBeCloseTo(20 / 125, 2);

    // Allowing for the time the sound takes to reach the speakers.
    rings = [];
    audio.outputLatency = 0.5;
    media.currentTime = 20.4;
    player.listen();
    expect(rings).toEqual([]);
  });

  it("starts the recording again from the top after a restart", () => {
    const player = start();
    player.previous();
    player.play();
    const media = FakeMedia.all[0];
    if (!media) throw new Error("no recording");
    media.currentTime = 30;
    player.listen();
    player.previous();
    vi.advanceTimersByTime(300);
    expect(media.currentTime).toBe(0);
    rings = [];
    media.currentTime = 0.5;
    player.listen();
    expect(rings.length).toBe(
      MY_MUSIC_BEATS.filter(([at]) => at <= 0.5).length,
    );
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
