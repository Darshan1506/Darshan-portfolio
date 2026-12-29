// @ts-check
/**
 * Makes the site's copy of "My music" from the owner's full recording: its
 * first half, ending with a smooth fade just before the second section comes
 * in, so it finishes like an ending rather than a cut.
 *
 *   afconvert -f WAVE -d LEI16@44100 docs/my-music.mp3 /tmp/my-music-full.wav
 *   node scripts/my-music-trim.mjs /tmp/my-music-full.wav /tmp/my-music-site.wav
 *   afconvert -f m4af -d aac -b 192000 /tmp/my-music-site.wav public/music/my-music.m4a
 *
 * Then find its beats again (scripts/my-music-beats.mjs). afconvert comes
 * with macOS; ffmpeg does the same elsewhere.
 */
import { readFileSync, writeFileSync } from "node:fs";

/** Where the second section comes in (seconds): the ending lands just before. */
const END = 66.64;
/** The fade: long and gentle, on a raised-cosine curve, so it eases out. */
const FADE = 6;
/** A moment of silence after, so nothing clicks. */
const TAIL = 0.3;

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/my-music-trim.mjs full.wav site.wav");
  process.exit(1);
}

const wav = readFileSync(input);
let at = 12;
let channels = 0;
let rate = 0;
let fmt = null;
let data = 0;
let size = 0;
while (at + 8 <= wav.length) {
  const id = wav.toString("ascii", at, at + 4);
  const length = wav.readUInt32LE(at + 4);
  if (id === "fmt ") {
    fmt = wav.subarray(at + 8, at + 8 + length);
    channels = wav.readUInt16LE(at + 10);
    rate = wav.readUInt32LE(at + 12);
    if (wav.readUInt16LE(at + 22) !== 16)
      throw new Error("Expected 16-bit PCM");
  }
  if (id === "data") {
    data = at + 8;
    size = length;
    break;
  }
  at += 8 + length + (length % 2);
}
if (!fmt || !data) throw new Error("Not a WAV file");

const frames = Math.min(Math.round(END * rate), size / 2 / channels);
const fadeFrom = frames - Math.round(FADE * rate);
const tail = Math.round(TAIL * rate);
const pcm = Buffer.alloc((frames + tail) * channels * 2);
for (let f = 0; f < frames; f++) {
  // 1 until the fade, then down to 0 along half a cosine squared.
  const k =
    f < fadeFrom
      ? 1
      : Math.cos(((f - fadeFrom) / (frames - fadeFrom)) * (Math.PI / 2)) ** 2;
  for (let c = 0; c < channels; c++) {
    const i = (f * channels + c) * 2;
    pcm.writeInt16LE(Math.round(wav.readInt16LE(data + i) * k), i);
  }
}

const header = Buffer.alloc(12 + 8 + fmt.length + 8);
header.write("RIFF", 0, "ascii");
header.writeUInt32LE(header.length - 8 + pcm.length, 4);
header.write("WAVE", 8, "ascii");
header.write("fmt ", 12, "ascii");
header.writeUInt32LE(fmt.length, 16);
fmt.copy(header, 20);
header.write("data", 20 + fmt.length, "ascii");
header.writeUInt32LE(pcm.length, 24 + fmt.length);
writeFileSync(output, Buffer.concat([header, pcm]));
console.error(
  `${((frames + tail) / rate).toFixed(2)} s, fading out from ${(fadeFrom / rate).toFixed(2)} s`,
);
