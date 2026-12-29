// @ts-check
/**
 * Finds the beats in "My music" and writes them as notes on the cables, so
 * the bridge plays along with the recording exactly in time, like the
 * written tunes (src/features/sea-link/engine/my-music.ts).
 *
 * Run it again only if the recording changes (see scripts/my-music-trim.mjs):
 *
 *   afconvert -f WAVE -d LEI16@22050 -c 1 public/music/my-music.m4a /tmp/my-music.wav
 *   node scripts/my-music-beats.mjs /tmp/my-music.wav
 *
 * (afconvert comes with macOS; elsewhere,
 * `ffmpeg -i public/music/my-music.m4a -ac 1 -ar 22050 /tmp/my-music.wav`
 * gives the same file.)
 *
 * How: the sound is split into six bands, low to high. A beat is a sudden
 * rise in one band (a kick in the lowest, a snare in the middle, a hi-hat at
 * the top), found as a peak in that band's spectral flux that stands out
 * from the last third of a second. Low bands ring the long cables on the
 * left, high bands the short ones on the right; within a band, a brighter hit
 * rings a slightly shorter cable.
 */
import { readFileSync, writeFileSync } from "node:fs";

const SIZE = 1024;
const HOP = 256;
/** Band edges in hertz, low to high. */
const EDGES = [40, 130, 320, 800, 2000, 4500, 10000];
/** The track's tempo: one beat every 60 / 95 s. */
const BEAT = 60 / 95;
/** Within a band, hits at least this far apart: half a beat low, a quarter high... */
const GAP = [0.5, 0.5, 0.5, 0.25, 0.25, 0.25].map((k) => k * BEAT * 0.9);
/** ...and at most this many a second, the strongest first: about five in all. */
const RATE = [1, 0.6, 0.8, 0.9, 0.9, 0.7];
/** A hit stands at least this far above the last third of a second. */
const LIFT = 0.08;
/** Below this share of the last six seconds' loudest, the music is fading: no hits. */
const FADING = 0.35;
/** The notes the cables span: A2 (longest) to F6 (shortest). */
const LOW_NOTE = 45;
const HIGH_NOTE = 85;

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/my-music-beats.mjs my-music.wav");
  process.exit(1);
}

/** Mono 16-bit PCM from a WAV file, as floats, and its sample rate. */
function readWav(path) {
  const buf = readFileSync(path);
  let at = 12;
  let rate = 0;
  let channels = 1;
  while (at + 8 <= buf.length) {
    const id = buf.toString("ascii", at, at + 4);
    const size = buf.readUInt32LE(at + 4);
    if (id === "fmt ") {
      channels = buf.readUInt16LE(at + 10);
      rate = buf.readUInt32LE(at + 12);
      const bits = buf.readUInt16LE(at + 22);
      if (bits !== 16) throw new Error("Expected 16-bit PCM");
    }
    if (id === "data") {
      const count = Math.floor(size / 2 / channels);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) {
          sum += buf.readInt16LE(at + 8 + (i * channels + c) * 2);
        }
        samples[i] = sum / channels / 32768;
      }
      return { samples, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("No audio data found");
}

/** In-place radix-2 FFT. */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

const { samples, rate } = readWav(file);
const frames = Math.floor((samples.length - SIZE) / HOP);
const bands = EDGES.length - 1;
const binOf = (hz) => Math.round((hz / rate) * SIZE);
const window = Float32Array.from(
  { length: SIZE },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE),
);

/** Per band and frame: spectral flux, and where the energy sits (0 low to 1 high). */
const flux = Array.from({ length: bands }, () => new Float32Array(frames));
const tilt = Array.from({ length: bands }, () => new Float32Array(frames));
let before = new Float32Array(SIZE / 2);
/** Loudness per frame, to let the cables fall quiet as the music fades out. */
const loud = new Float32Array(frames);
const re = new Float32Array(SIZE);
const im = new Float32Array(SIZE);
for (let f = 0; f < frames; f++) {
  let energy = 0;
  for (let i = 0; i < SIZE; i++) {
    const x = samples[f * HOP + i] ?? 0;
    energy += x * x;
    re[i] = x * window[i];
    im[i] = 0;
  }
  loud[f] = Math.sqrt(energy / SIZE);
  fft(re, im);
  const now = new Float32Array(SIZE / 2);
  for (let k = 0; k < SIZE / 2; k++) {
    now[k] = Math.log1p(100 * Math.hypot(re[k], im[k]));
  }
  for (let b = 0; b < bands; b++) {
    const lo = binOf(EDGES[b]);
    const hi = Math.max(lo + 1, binOf(EDGES[b + 1]));
    let rise = 0;
    let weight = 0;
    let total = 0;
    for (let k = lo; k < hi; k++) {
      const d = now[k] - before[k];
      if (d > 0) rise += d;
      weight += now[k] * (k - lo);
      total += now[k];
    }
    flux[b][f] = rise / (hi - lo);
    tilt[b][f] = total ? weight / total / Math.max(1, hi - lo - 1) : 0.5;
  }
  before = now;
}

// A hit shows most in the flux once it is three quarters of the way into the
// window, where the window rises fastest: that's when it was heard.
const seconds = (f) => (f * HOP + (SIZE * 3) / 4) / rate;
const span = (s) => Math.max(1, Math.round((s * rate) / HOP));

/**
 * True while the music is fading away: quieter than FADING of the loudest it
 * was in the six seconds before. A quiet passage that stays quiet, like the
 * opening, still plays.
 */
const smooth = span(0.25);
const level = loud.map((_, f) => {
  let sum = 0;
  for (let k = Math.max(0, f - smooth); k <= f; k++) sum += loud[k];
  return sum / (Math.min(f, smooth) + 1);
});
const fading = (f) => {
  let most = 0;
  for (let k = Math.max(0, f - span(6)); k <= f; k++)
    most = Math.max(most, level[k]);
  return level[f] < most * FADING;
};

/** Candidate hits per band: [frame, how far it stands out]. */
const candidates = [];
for (let b = 0; b < bands; b++) {
  const x = flux[b];
  // Normalise by a high percentile, so loud passages don't drown quiet ones.
  const sorted = Float32Array.from(x).sort();
  const top = sorted[Math.floor(sorted.length * 0.995)] || 1;
  const v = x.map((y) => Math.min(1.5, y / top));
  const near = span(0.035);
  const past = span(0.33);
  const found = [];
  for (let f = past; f < frames - near; f++) {
    let peak = true;
    for (let k = f - near; k <= f + near && peak; k++) {
      if (k !== f && v[k] > v[f]) peak = false;
    }
    if (!peak) continue;
    let mean = 0;
    for (let k = f - past; k < f; k++) mean += v[k];
    mean /= past;
    if (v[f] - mean > LIFT && !fading(f)) found.push([f, v[f] - mean]);
  }
  candidates.push(found);
}

const duration = samples.length / rate;
/** The strongest hits in each band, never closer than its gap. */
const picked = candidates.map((found, b) => {
  const quota = Math.round(duration * RATE[b]);
  const gap = GAP[b];
  const keep = [];
  for (const [f, s] of [...found].sort((p, q) => q[1] - p[1])) {
    if (keep.length >= quota) break;
    const t = seconds(f);
    if (keep.some(([g]) => Math.abs(seconds(g) - t) < gap)) continue;
    keep.push([f, s]);
  }
  return keep;
});

/** @type {[number, number][]} [time, note] */
let beats = [];
picked.forEach((keep, b) => {
  const width = (HIGH_NOTE - LOW_NOTE) / bands;
  for (const [f] of keep) {
    // This band's share of the cables, low to high; brighter hits sit higher.
    const n = Math.round(LOW_NOTE + width * (b + 0.15 + 0.7 * tilt[b][f]));
    beats.push([seconds(f), n]);
  }
});
beats.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
// Hits in different bands within 30 ms are one hit: they ring together.
for (let i = 1; i < beats.length; i++) {
  const prev = beats[i - 1];
  const cur = beats[i];
  if (prev && cur && cur[0] - prev[0] < 0.03) cur[0] = prev[0];
}
beats = beats.map(([t, n]) => [Math.round(t * 1000) / 1000, n]);

const perBand = EDGES.slice(0, -1).map(
  (_, b) =>
    beats.filter(
      ([, n]) =>
        n >= LOW_NOTE + ((HIGH_NOTE - LOW_NOTE) / bands) * b &&
        n < LOW_NOTE + ((HIGH_NOTE - LOW_NOTE) / bands) * (b + 1),
    ).length,
);
console.error(
  `${beats.length} beats in ${duration.toFixed(1)} s (${(beats.length / duration).toFixed(1)} a second); per band, low to high: ${perBand.join(", ")}`,
);

const out = new URL(
  "../src/features/sea-link/engine/my-music.ts",
  import.meta.url,
);
const rows = [];
for (let i = 0; i < beats.length; i += 6) {
  rows.push(
    `  ${beats
      .slice(i, i + 6)
      .map(([t, n]) => `[${t}, ${n}]`)
      .join(", ")},`,
  );
}
writeFileSync(
  out,
  `/**
 * The beats of "My music", the owner's own recording, as [seconds, note]:
 * when each is heard and which cable it rings (note 45, the longest, to 85,
 * the shortest). Found by scripts/my-music-beats.mjs from the recording
 * itself: don't edit by hand, run that again if the recording changes.
 */
// biome-ignore format: generated, one row of beats per line.
export const MY_MUSIC_BEATS: readonly (readonly [number, number])[] = [
${rows.join("\n")}
];
`,
);
