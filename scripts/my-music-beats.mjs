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
 * How: the sound is split into six bands, low to high, and each frame gets
 * an onset strength: how suddenly sound starts in it. The tempo is the beat
 * length at which those onsets repeat most. A beat tracker then follows that
 * pulse through the song, landing on the hits as it goes, so the cables ring
 * on the beat you'd tap your foot to, steady even where the music is busy.
 * Each beat rings the cable for the band hit hardest on it (a kick a long
 * cable, a hi-hat a short one); strong beats ring a second cable, and strong
 * off-beats ring too. Nothing rings while the music fades out.
 */
import { readFileSync, writeFileSync } from "node:fs";

const SIZE = 1024;
const HOP = 256;
/** Band edges in hertz, low to high. */
const EDGES = [40, 130, 320, 800, 2000, 4500, 10000];
/** How firmly the beats keep time: higher holds the tempo steadier. */
const TIGHT = 100;
/** Beats in the strongest quarter ring two cables... */
const ACCENT = 0.75;
/** ...and off-beats ring only when as strong as the beats' top 30%. */
const OFFBEAT = 0.7;
/** A beat this faint (in standard deviations of the onsets) rings nothing. */
const QUIET = 0.15;
/** Never again this share of the last six seconds' loudest: the music is fading out, no hits. */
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
 * True once the music is fading out for good: from here to the end it never
 * again reaches FADING of the loudest it was in the six seconds before. A
 * quiet passage that the music comes back from, like the opening, plays on.
 */
const smooth = span(0.25);
const level = loud.map((_, f) => {
  let sum = 0;
  for (let k = Math.max(0, f - smooth); k <= f; k++) sum += loud[k];
  return sum / (Math.min(f, smooth) + 1);
});
const ahead = new Float32Array(frames);
for (let f = frames - 1; f >= 0; f--) {
  ahead[f] = Math.max(level[f], f + 1 < frames ? ahead[f + 1] : 0);
}
const fading = (f) => {
  let most = 0;
  for (let k = Math.max(0, f - span(6)); k <= f; k++) {
    most = Math.max(most, level[k]);
  }
  return ahead[f] < most * FADING;
};

const duration = samples.length / rate;

/** Each band's flux on a common scale (by a high percentile, so loud passages don't drown quiet ones). */
const scaled = flux.map((x) => {
  const sorted = Float32Array.from(x).sort();
  const top = sorted[Math.floor(sorted.length * 0.995)] || 1;
  return x.map((y) => Math.min(1.5, y / top));
});

/** How much starts in each frame, all bands together, above the last third of a second. */
const onset = new Float32Array(frames);
{
  const sum = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    for (let b = 0; b < bands; b++) sum[f] += scaled[b][f];
  }
  const past = span(0.33);
  let run = 0;
  for (let f = 0; f < frames; f++) {
    run += sum[f] - (f >= past ? sum[f - past] : 0);
    onset[f] = Math.max(0, sum[f] - run / Math.min(f + 1, past));
  }
  let sq = 0;
  for (const o of onset) sq += o * o;
  const sd = Math.sqrt(sq / frames) || 1;
  for (let f = 0; f < frames; f++) onset[f] /= sd;
}

/**
 * The tempo: the beat length (in frames) at which the onsets repeat most,
 * between 70 and 180 beats a minute, leaning towards the 90 to 130 people
 * tap their feet to.
 */
let period = 0;
{
  let best = -Infinity;
  for (let bpm = 70; bpm <= 180; bpm += 0.1) {
    const lag = (60 / bpm) * (rate / HOP);
    const l0 = Math.floor(lag);
    const k = lag - l0;
    let ac = 0;
    for (let f = 0; f + l0 + 1 < frames; f++) {
      ac += onset[f] * ((1 - k) * onset[f + l0] + k * onset[f + l0 + 1]);
    }
    const lean = Math.exp(-0.5 * (Math.log2(bpm / 110) / 0.9) ** 2);
    if (ac * lean > best) {
      best = ac * lean;
      period = lag;
    }
  }
}
const tempo = (60 * rate) / HOP / period;

/**
 * The beats: a path through the onsets one beat apart, give or take, that
 * lands on as many of them as it can (dynamic programming, after Ellis,
 * "Beat tracking by dynamic programming", 2007).
 */
const score = new Float32Array(frames);
const back = new Int32Array(frames).fill(-1);
for (let f = 0; f < frames; f++) {
  let best = 0;
  for (
    let g = f - Math.round(2 * period);
    g <= f - Math.round(period / 2);
    g++
  ) {
    if (g < 0) continue;
    const s = score[g] - TIGHT * Math.log((f - g) / period) ** 2;
    if (s > best || back[f] < 0) {
      best = s;
      back[f] = g;
    }
  }
  score[f] = onset[f] + Math.max(0, best);
}
/** The path ends on the best-scoring frame in the last beat before the fade. */
let last = frames - 1;
while (last > 0 && fading(last)) last--;
let end = last;
for (let f = last; f > last - period && f > 0; f--) {
  if (score[f] > score[end]) end = f;
}
const grid = [];
for (let f = end; f >= 0; f = back[f]) {
  grid.unshift(f);
  if (back[f] < 0 || back[f] >= f) break;
}

/** The onset peak within 23 ms of a frame: where the hit itself is. */
const peakNear = (f) => {
  let at = f;
  for (let k = f - 2; k <= f + 2; k++) {
    if (k >= 0 && k < frames && onset[k] > onset[at]) at = k;
  }
  return at;
};

/** The bands hit hardest at a frame, strongest first. */
const loudestBands = (f) =>
  [...Array(bands).keys()].sort((a, b) => scaled[b][f] - scaled[a][f]);

/** A band's note: its share of the cables, low to high; brighter hits sit higher. */
const noteOf = (b, f) => {
  const width = (HIGH_NOTE - LOW_NOTE) / bands;
  return Math.round(LOW_NOTE + width * (b + 0.15 + 0.7 * tilt[b][f]));
};

const onBeat = grid.map(peakNear).filter((f) => !fading(f));
const strengths = onBeat.map((f) => onset[f]).sort((a, b) => a - b);
const quantile = (q) => strengths[Math.floor(q * (strengths.length - 1))] ?? 0;
/** A beat this strong also rings its second band: two cables at once. */
const accent = quantile(ACCENT);
/** Something this strong halfway between two beats rings too. */
const offbeat = quantile(OFFBEAT);

/** @type {[number, number][]} [time, note] */
const beats = [];
const ring = (f, many) => {
  const t = Math.round(seconds(f) * 1000) / 1000;
  const [first, second] = loudestBands(f);
  if (first === undefined) return;
  beats.push([t, noteOf(first, f)]);
  if (
    many &&
    second !== undefined &&
    scaled[second][f] >= 0.6 * scaled[first][f]
  ) {
    beats.push([t, noteOf(second, f)]);
  }
};
for (let i = 0; i < onBeat.length; i++) {
  const f = onBeat[i];
  // Silence on a beat (the opening, a break) rings nothing.
  if (onset[f] < QUIET) continue;
  ring(f, onset[f] >= accent);
  const next = onBeat[i + 1];
  if (next === undefined) continue;
  const half = peakNear(Math.round((f + next) / 2));
  if (onset[half] >= offbeat && !fading(half)) ring(half, false);
}

const onGrid = onBeat.filter((f) => onset[f] >= QUIET).length;
console.error(
  `${tempo.toFixed(1)} bpm; ${onGrid} beats rung of ${onBeat.length}, ${beats.length} cables in ${duration.toFixed(1)} s (${(beats.length / duration).toFixed(1)} a second)`,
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
/** Its tempo, in beats a minute. */
export const MY_MUSIC_TEMPO = ${Math.round(tempo * 10) / 10};

// biome-ignore format: generated, one row of beats per line.
export const MY_MUSIC_BEATS: readonly (readonly [number, number])[] = [
${rows.join("\n")}
];
`,
);
