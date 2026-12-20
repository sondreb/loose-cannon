/**
 * Sunset Mile — original instrumental for Loose Cannon. Regenerate from repo
 * root with `node scripts/audio/sunset-mile.ts` (Node 24+ and ffmpeg with LAME).
 * The client plays only the finished loop. No sample packs, runtime DSP or MIDI.
 */
import { spawnSync } from "node:child_process";

const rate = 48000;
const beat = 60 / 100;
const frames = Math.round(32 * 4 * beat * rate);
const left = new Float32Array(frames);
const right = new Float32Array(frames);
let seed = 0x51de;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const sin = (cycles: number) => Math.sin(cycles * 2 * Math.PI);
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const noise = () => 2 * random() - 1;

// Wrap releases and echoes into the next downbeat. Push the offbeats slightly late.
function play(at: number, seconds: number, vol: number, pan: number, sample: (t: number) => number) {
  const swing = Math.round(at * 4) % 2 ? 0.033 : 0;
  const start = Math.round(((at + swing) * beat + random() * 0.008) * rate);
  const length = Math.round(seconds * rate);
  const l = vol * Math.sqrt(1 - pan);
  const r = vol * Math.sqrt(1 + pan);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const amp = sample(t) * Math.min(1, t * 1300, (length - i) / 550);
    const pos = (start + i) % frames;
    left[pos] += amp * l;
    right[pos] += amp * r;
  }
}

function kick(at: number, amp: number) {
  play(at, 0.35, amp, 0, t =>
    sin(t * 51 - 1.98 * Math.exp(-64 * t)) * Math.exp(-12 * t)
    + 0.38 * noise() * Math.exp(-360 * t));
}

function snare(at: number, amp: number) {
  let hiss = 0;
  play(at, 0.27, amp, -0.09, t => {
    hiss = hiss * 0.42 + noise() * 0.58;
    const snap = sin(t * 181 - 0.45 * Math.exp(-t * 89)) + 0.29 * sin(t * 331);
    return snap * Math.exp(-t * 31) + hiss * (1.7 * Math.exp(-t * 17) + 0.68 * Math.exp(-t * 63));
  });
  for (const offset of [0.012, 0.025, 0.044]) {
    play(at + offset, 0.075, amp * 0.53, 0.42, t => noise() * Math.exp(-t * 65));
  }
}

function hat(at: number, amp: number, length: number, pan: number) {
  let prev = 0;
  play(at, length, amp, pan, t => {
    const n = noise();
    const tin = n - prev + 0.15 * sin(6433 * t) + 0.12 * sin(9201 * t);
    prev = n;
    return tin * Math.exp(-4.2 * t / length);
  });
}

function bass(at: number, note: number, beats: number, vol: number) {
  const f = hz(note);
  play(at, beats * beat, vol, 0, t => {
    const phase = t * f - 0.043 * Math.exp(-49 * t);
    const pluck = Math.exp(-t * 7);
    return Math.tanh(1.55 * sin(phase) + 0.48 * sin(phase * 2)
      + pluck * (0.43 * sin(phase * 3) + 0.18 * sin(phase * 7)))
      * Math.exp(-1.8 * t) * Math.min(1, t * 180);
  });
}

// Tine piano. Strike the upper notes a few milliseconds later and wider.
function keys(at: number, chord: number[], beats: number, vol: number) {
  chord.forEach((note, i) => {
    const freq = hz(note);
    play(at + 0.011 * i, beat * beats, vol, -0.48 + i * 0.23, t => {
      const ring = 0.17 * Math.exp(-t * 9) * sin(freq * 3.004 * t);
      return (sin(t * freq + ring) + 0.38 * sin(freq * 1.004 * t))
        * Math.exp(-1.65 * t) * (0.87 + 0.13 * sin(t * 4 + i / 5)) * Math.min(1, t * 95);
    });
  });
}

// Bent reed-like lead. Late vibrato and a pair of darker stereo tape repeats.
function lead(at: number, note: number, duration: number, bend = 0) {
  const f = hz(note);
  for (let echo = 0; echo <= 2; echo++) {
    play(at + echo * 0.75, duration * beat, 0.14 * 0.29 ** echo, [0.12, -0.64, 0.6][echo], t => {
      const breath = Math.min(1, t * 27);
      const phase = f * t + bend * f * 0.0035 * Math.exp(-t * 21)
        + 0.049 * sin(5.18 * t) * Math.min(1, t * 3);
      const edge = (0.22 * sin(phase * 2) + 0.18 * sin(phase * 3) + 0.032 * noise())
        * Math.exp(-t * 3) / (1 + echo);
      return (sin(phase) + edge) * Math.exp(-1.15 * t) * breath;
    });
  }
}

// Bass roots followed by upper voices. D minor, with a bridge through F.
const verse = [
  [38, 53, 57, 60, 64], [31, 53, 59, 62, 64], [34, 53, 57, 60, 62], [33, 49, 55, 60, 64],
  [38, 53, 57, 60, 64], [31, 53, 57, 59, 64], [40, 50, 55, 58, 62], [33, 49, 55, 58, 64],
];
const bridge = [
  [31, 53, 57, 58, 62], [36, 52, 58, 62, 69], [29, 52, 57, 60, 67], [34, 53, 57, 62, 64],
  [31, 53, 57, 58, 62], [40, 50, 55, 58, 62], [33, 50, 55, 57, 64], [33, 49, 55, 58, 65],
];
const score = [...verse, ...verse, ...bridge, ...verse];

score.forEach(([root, ...chord], bar) => {
  const b = bar * 4;
  const sparse = bar < 4 || bar === 15 || bar === 31;
  const fill = bar % 4 === 3;
  kick(b, 0.82);
  kick(b + (bar % 2 ? 2 : 1.75), 0.68);
  if (!sparse) {
    kick(b + (bar % 2 ? 2.75 : 2.5), 0.55);
    if (bar % 4 === 1) kick(b + 0.75, 0.42);
  }
  snare(b + 1.022, 0.38);
  snare(b + 3.022, 0.42);
  if (!sparse && fill) {
    snare(b + 3.5, 0.17);
    snare(b + 3.75, 0.24);
  } else if (!sparse && bar % 2 === 0) snare(b + 2.25, 0.095);
  for (let i = 0; i < 8; i++) {
    const open = i === 7 && !sparse && bar % 2 === 1;
    hat(b + i / 2, (i % 2 ? 0.084 : 0.058) * (0.72 + random() * 0.41), open ? 0.34 : 0.082, -0.36);
    if (!sparse && (i === 2 || i === 5)) hat(b + i / 2 + 0.25, 0.052, 0.051, 0.41);
  }
  if (bar % 8 === 0) hat(b, 0.125, 1.34, 0.4);
  bass(b, root, 0.89, 0.34);
  bass(b + 1.5, root + 12, 0.28, 0.24);
  bass(b + 2, root + (root === 40 ? 6 : 7), 0.44, 0.28);
  bass(b + 2.75, root, 0.62, 0.31);
  if (fill || bar % 2) bass(b + 3.75, score[(bar + 1) % score.length][0] - 1, 0.22, 0.21);
  keys(b + (bar % 2 ? 0.5 : 0), chord, 1.46, 0.082);
  keys(b + 1.75, chord, 0.28, 0.064);
  if (!fill) keys(b + 2.5, chord, 0.84, 0.062);
  else keys(b + 3, chord.map(n => n + 12), 0.72, 0.045);
});

for (const bar of [4, 12, 24, 28]) {
  const b = bar * 4;
  lead(b + 0.5, 69, 0.55, 1);
  lead(b + 1.25, 72, 0.22);
  lead(b + 1.5, 74, 1.6, 1);
  lead(b + 3.75, 76, 0.36);
  lead(b + 4.25, 74, 0.48);
  lead(b + 4.85, 71, 1.25, 1);
  if (bar === 28) continue;
  lead(b + 8.5, 69, 0.44);
  lead(b + 9.25, 65, 0.22);
  lead(b + 9.5, 62, 1.4, 1);
  lead(b + 11.75, 64, 0.32);
  lead(b + 12.5, 67, 0.25);
  lead(b + 12.75, 64, 0.48);
  lead(b + 13.5, 61, 1.2, 1);
}
for (const [at, note, len] of [
  [64.5, 65, 1.5], [66.5, 69, 0.5], [67.5, 70, 1], [69, 72, 0.25], [69.25, 74, 1.5],
  [72.5, 76, 0.45], [73, 72, 0.25], [73.5, 69, 1.8], [76.5, 65, 1.6], [78.5, 62, 0.5],
  [83, 62, 0.6], [84, 64, 0.25], [84.5, 67, 0.45], [85, 70, 1.2], [88.5, 69, 1.8],
  [91.5, 67, 0.25], [92, 65, 0.4], [92.5, 64, 0.38], [93, 61, 1.4],
]) lead(at, note, len, len > 1 ? 1 : 0);

// Short, decorrelated room reflections. Mix in circular time then soft-limit.
const pcm = new Float32Array(2 * frames);
for (let i = 0; i < frames; i++) {
  const l = left[i] + 0.095 * right[(i + frames - 1673) % frames] + 0.05 * left[(i + frames - 4093) % frames];
  const r = right[i] + 0.11 * left[(i + frames - 2053) % frames] + 0.04 * right[(i + frames - 3557) % frames];
  pcm[i * 2] = Math.tanh(l * 1.55) * 0.68;
  pcm[i * 2 + 1] = Math.tanh(r * 1.55) * 0.68;
}
const run = spawnSync("ffmpeg", [
  "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "-",
  "-c:a", "libmp3lame", "-b:a", "160k", "-metadata", "title=Sunset Mile", "-metadata", "artist=Loose Cannon",
  "packages/client/public/music/sunset-mile.mp3",
], {input: pcm, windowsHide: true});
if (run.error) throw run.error;
if (run.status !== 0) throw new Error(run.stderr.toString());
