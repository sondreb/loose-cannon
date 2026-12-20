/**
 * Second Mortgage / Repo Mix. Original paired cues for Loose Cannon.
 * Run from repo root: node scripts/audio/second-mortgage.ts (Node 24+, ffmpeg/LAME).
 * Both cuts share 48 bars and the same changes, down to the same number of
 * samples. We're free to swap arrangements in the middle of a phrase.
 */
import { spawnSync } from "node:child_process";

const rate = 48000;
const beat = 0.552; // 23 MPEG frames
const frames = Math.round(48 * 4 * beat * rate);
const left = new Float32Array(frames);
const right = new Float32Array(frames);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const sin = (cycles: number) => Math.sin(cycles * 2 * Math.PI);
let seed = 0;
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
}

// A little sixteenth-note swing, with circular tails across the loop seam.
function play(at: number, length: number, gain: number, pan: number, voice: (t: number) => number) {
  const swing = Math.round(at * 4) % 2 ? 0.035 : 0;
  const start = Math.round(((at + swing) * beat + noise() * 0.003) * rate);
  const count = Math.round(length * rate);
  const l = gain * Math.sqrt(1 - pan);
  const r = gain * Math.sqrt(1 + pan);
  for (let i = 0; i < count; i++) {
    const s = voice(i / rate) * Math.min(1, i / 28, (count - i) / 425);
    const j = (start + i + frames) % frames;
    left[j] += s * l;
    right[j] += s * r;
  }
}

function kick(at: number, v: number) {
  play(at, 0.29, v, 0, t => {
    const p = 52 * t - 1.08 * Math.exp(-45 * t) - 0.41 * Math.exp(-262 * t);
    return Math.tanh(1.8 * sin(p) + 0.56 * sin(p * 1.85) * Math.exp(-28 * t))
      * Math.exp(-13 * t) + 0.46 * noise() * Math.exp(-285 * t);
  });
}

function snare(at: number, v: number) {
  v *= 0.79;
  let n = 0;
  play(at, 0.26, v, -0.08, t => {
    n = n * 0.54 + noise() * 0.46;
    const wood = sin(191 * t - 0.75 * Math.exp(-100 * t)) + 0.55 * sin(311 * t) + 0.37 * sin(607 * t);
    return Math.tanh(1.35 * wood * Math.exp(-32 * t) + n * 2.3 * Math.exp(-16 * t));
  });
  // Loose double clap and the dry rattle of the snares.
  for (const offset of [0.014, 0.034, 0.052]) {
    let prev = 0;
    play(at + offset, 0.145, v * 0.48, offset === 0.034 ? -0.56 : 0.45, t => {
      const x = noise();
      prev = 0.79 * prev + 0.21 * x;
      return (x - prev) * (0.75 * Math.exp(-70 * t) + 0.4 * Math.exp(-25 * t));
    });
  }
}

function shaker(at: number, length: number, v: number, pan: number) {
  let prev = 0;
  play(at, length, v, pan, t => {
    const n = noise();
    const hiss = n - prev + 0.17 * sin(6735 * t) + 0.16 * sin(9071 * t);
    prev = n;
    return hiss * Math.exp(-4 * t / length) * Math.min(1, t * 1300);
  });
}

function conga(at: number, f: number, v: number) {
  play(at, 0.24, v, f > 230 ? 0.54 : -0.43, t => {
    const p = f * t - 0.18 * Math.exp(-80 * t);
    return (sin(p) + 0.53 * sin(p * 1.55) * Math.exp(-17 * t) + noise() * Math.exp(-192 * t)) * Math.exp(-20 * t);
  });
}

function bass(at: number, note: number, duration: number, vol: number, dirty: boolean) {
  const f = hz(note);
  play(at, beat * duration, vol, 0, t => {
    const p = t * f - 0.046 * Math.exp(-32 * t);
    const finger = Math.exp(-8 * t) * (0.43 * sin(p * 3.003) + 0.22 * sin(p * 5.008) + 0.11 * sin(p * 9.04));
    const low = sin(p) + 0.51 * sin(2 * p) + finger + 0.41 * noise() * Math.exp(-144 * t);
    return Math.tanh((dirty ? 2.4 : 1.35) * low) * Math.min(1, t * 310) * Math.exp(-1.72 * t);
  });
}

// A choked, wah-filtered rhythm guitar. Strum across the strings, sometimes
// just a muted scrape. The resonant peak moves up with the pedal.
function chop(at: number, chord: number[], duration: number, vol: number, open: boolean) {
  const pan = open ? 0.51 : -0.58;
  chord.slice(1).forEach((note, i) => {
    const f = hz(note);
    let lp = 0;
    let bp = 0;
    play(at + i * 0.009, duration * beat, vol, pan, t => {
      const p = f * t;
      const pick = 1.5 * noise() * Math.exp(-120 * t);
      const str = sin(p) + 0.53 * sin(p * 2.002) + 0.44 * sin(p * 3.007) + 0.3 * sin(p * 5.02) + pick;
      const cut = open ? 2050 - 1320 * Math.exp(-19 * t) : 620 + 740 * Math.exp(-17 * t);
      lp += 2 * Math.PI * cut / rate * bp;
      bp += 2 * Math.PI * cut / rate * (str - lp - 0.33 * bp);
      return Math.tanh(bp * 0.95) * Math.exp(-7.2 * t);
    });
  });
}

// Slow stereo rotor, lower and upper manuals panned apart.
function organ(at: number, chord: number[], duration: number, vol: number) {
  chord.forEach((note, i) => {
    const f = hz(note);
    const side = i % 2 ? 1 : -1;
    play(at + i * 0.006, beat * duration, vol, side * 0.43, t => {
      const rotor = sin(4.83 * t + side * 0.25);
      const p = f * t + 0.029 * rotor;
      const body = sin(p) + 0.51 * sin(p * 2) + 0.29 * sin(p * 3) + 0.25 * sin(p * 0.5);
      return body * (0.9 + 0.1 * rotor) * Math.min(1, t * 24, (duration * beat - t) * 12);
    });
  });
}

// Octave horn unison with a slightly late, brassy third voice and a slur.
function horns(at: number, note: number, duration: number, vol: number, scoop: boolean) {
  for (const [interval, pan, offset, amp] of [[0, -0.21, 0, 1], [-12, 0.18, 0.013, 0.72], [0.075, 0.49, 0.023, 0.43]]) {
    const f = hz(note + interval);
    play(at + offset, beat * duration, vol * amp, pan, t => {
      const end = beat * duration - t;
      const env = Math.min(1, t * 42, end * 23);
      const bend = scoop ? 0.0045 : 0.0008;
      const p = f * (t + bend * Math.exp(-27 * t) - 0.0019 * Math.exp(-29 * end))
        + 0.043 * sin((5.2 + pan) * t) * Math.min(1, t * 3);
      const lip = (0.088 + 0.072 * Math.exp(-6 * t)) * env;
      const brass = sin(p + lip * sin(p) + 0.052 * sin(2 * p)) + 0.28 * sin(2 * p)
        + (0.24 * sin(3 * p) + 0.18 * sin(4 * p) + 0.11 * sin(5 * p) + 0.052 * noise()) * env;
      return brass * env * (0.85 + 0.37 * Math.exp(-8 * t));
    });
  }
}

// Glide between notes and throw the end of each phrase to a pair of tape heads.
function whistle(at: number, note: number, duration: number, slide: number) {
  const f = hz(note);
  for (const [delay, v, pan] of [[0, 0.111, 0.16], [0.75, 0.043, -0.63], [1.5, 0.021, 0.66]]) {
    play(at + delay, duration * beat, v, pan, t => {
      const p = f * t + (f - hz(note - slide)) / 28 * Math.exp(-28 * t) + 0.074 * sin(t * 5.5) * Math.min(1, t * 3);
      const env = Math.min(1, t * 25, (duration * beat - t) * 11);
      return (sin(p) + 0.31 * sin(p * 1.006) + 0.19 * sin(p * 2)) * Math.exp(-0.66 * t) * env;
    });
  }
}

// Tremolo bowed section. Open the top voices in the pursuit arrangement.
function strings(at: number, chord: number[], duration: number, vol: number) {
  for (const note of chord) {
    for (const side of [-1, 1]) {
      const f = hz(note) * (1 + side * 0.003);
      play(at, duration * beat, vol, side * 0.72, t => {
        const p = f * t + 0.078 * sin((4.7 + side * 0.21) * t + f);
        const fade = Math.min(1, t * 2.6, (duration * beat - t) * 3.8);
        const bow = sin(p) + 0.48 * sin(2 * p) + 0.32 * sin(3 * p) + 0.23 * sin(4 * p) + 0.18 * sin(5 * p);
        return bow * fade * (0.86 + 0.14 * sin(9.3 * t));
      });
    }
  }
}

// Root and four upper voices. F minor, via A flat on the bridge.
const verse = [
  [29, 56, 60, 63, 67], [29, 56, 60, 62, 67], [34, 56, 60, 61, 65], [36, 52, 58, 61, 67],
  [29, 56, 60, 63, 67], [29, 56, 60, 62, 67], [37, 53, 56, 60, 63], [36, 52, 58, 63, 67],
];
const bridge = [
  [32, 55, 60, 63, 70], [31, 53, 58, 61, 65], [29, 56, 60, 63, 67], [39, 54, 58, 61, 65],
  [37, 53, 56, 60, 63], [36, 52, 58, 61, 67], [29, 56, 60, 63, 67], [36, 52, 58, 63, 67],
];
const score = [...verse, ...verse, ...bridge, ...verse, ...bridge, ...verse];

function arrange(repo: boolean) {
  left.fill(0);
  right.fill(0);
  score.forEach(([root, ...chord], bar) => {
    seed = 0xb055 + bar * 109;
    const b = bar * 4;
    const line = bar % 8;
    const section = Math.floor(bar / 8);
    const bridge = section === 2 || section === 4;
    const breakdown = section === 3 && line < 4;
    const turnaround = line === 7;
    const odd = bar % 2;
    const fifth = root === 31 ? 6 : 7;
    const next = score[(bar + 1) % score.length][0];

    kick(b, 0.87);
    if (!odd || repo) kick(b + 0.75, 0.58);
    if (!breakdown || repo) kick(b + (odd ? 2 : 1.75), 0.74);
    if (!turnaround) kick(b + (odd ? 2.75 : 2.5), 0.65);
    snare(b + 1.018, 0.45);
    if (!turnaround || repo) snare(b + 3.018, 0.47);
    snare(b + (odd ? 1.75 : 2.25), 0.09);
    if (repo) {
      kick(b + (odd ? 1.5 : 2), 0.53);
      kick(b + 3.5, 0.68);
      snare(b + (odd ? 3.75 : 1.5), 0.18);
    }
    for (let i = 0; i < 8; i++) {
      const open = i === 7 && odd && !turnaround;
      shaker(b + i / 2, open ? 0.29 : 0.099, (i % 2 ? 0.099 : 0.068) * (1 + 0.22 * noise()), -0.32);
      if (repo || (!breakdown && (i === 2 || i === 5))) shaker(b + i / 2 + 0.25, 0.069, 0.056, 0.59);
    }
    if (!line) shaker(b, 1.38, 0.123, 0.39);
    if (turnaround) {
      snare(b + 2.5, 0.23);
      snare(b + 2.75, 0.19);
      conga(b + 3.25, 212, 0.29);
      conga(b + 3.5, 162, 0.35);
    } else if (odd || breakdown) {
      conga(b + 0.5, 253, 0.16);
      conga(b + 1.75, 191, 0.19);
      conga(b + 3.25, 253, 0.12);
    }

    bass(b, root, odd ? 1.21 : 0.58, 0.33, repo);
    if (!odd) bass(b + 0.75, root + 12, 0.21, 0.27, repo);
    bass(b + 1.5, root + fifth, 0.23, 0.26, repo);
    bass(b + (odd ? 2 : 1.75), root, 0.44, 0.33, repo);
    if (!turnaround) {
      bass(b + (odd ? 2.75 : 2.5), root + (odd ? 12 : 10), 0.4, 0.28, repo);
      if (repo || line === 4) bass(b + 3.25, root + fifth, 0.19, 0.23, repo);
    }
    if (odd || repo) bass(b + 3.75, next - 1, 0.19, 0.24, repo);

    if (!breakdown) {
      chop(b + 0.5, chord, 0.22, 0.077, true);
      chop(b + 1.25, chord, 0.13, 0.054, false);
      chop(b + (odd ? 1.5 : 2.25), chord, 0.16, 0.065, false);
      if (!turnaround) chop(b + 3.5, chord, 0.31, 0.073, true);
    }
    if (bridge || breakdown) organ(b + (odd ? 0.5 : 0), chord, odd ? 2.5 : 3.55, 0.046);
    else {
      organ(b + (odd ? 0 : 1.75), chord, odd ? 0.83 : 0.51, 0.054);
      if (odd) organ(b + 2.75, chord, 0.43, 0.049);
    }

    if (repo || section === 4) {
      strings(b - 0.16, [chord[1] + 12, chord[2] + 12], 4.19, repo ? 0.032 : 0.022);
    }
    if (repo) {
      if (!odd && !breakdown) {
        horns(b + 2.5, chord[0], 0.31, 0.12, false);
        horns(b + 2.5, chord[1], 0.31, 0.105, false);
      }
      if (line === 3 || line === 7) {
        conga(b + 2, 158, 0.36);
        conga(b + 2.25, 158, 0.22);
        conga(b + 2.75, 119, 0.35);
        conga(b + 3.5, 91, 0.35);
      }
      // Double-time pursuit riff. Muted at the turnaround to leave room for the drums.
      for (const i of [0, 2, 3, 5, 7, 8, 10, 11, 13, 14]) {
        if (turnaround && i > 8) break;
        const f = hz(i === 7 || i === 11 ? chord[2] : root + 12);
        play(b + i / 4, 0.109, i % 2 ? 0.097 : 0.131, -0.31, t =>
          Math.tanh(2.3 * sin(f * t) + sin(2 * f * t) + 0.77 * sin(3 * f * t) + 0.52 * sin(5 * f * t)) * Math.exp(-7 * t));
      }
    }
    if (line !== 0 && line !== 4) return;
    const phrase = bridge
      ? [[0.5, 72, 1.38], [2, 70, 0.43], [2.5, 67, 1.3], [4.5, 65, 0.46], [5.25, 61, 0.22], [5.5, 58, 1.48]]
      : [[0, 65, 0.41], [0.75, 68, 0.22], [1.5, 72, 0.51], [2.5, 71, 0.21], [2.75, 70, 0.45],
        [3.5, 68, 0.28], [4.25, 65, 0.47], [5.5, 62, 1.19]];
    const answer = line === 4
      ? [[8.5, 68, 0.3], [9, 72, 0.27], [9.75, 75, 0.67], [10.75, 73, 0.21], [11, 72, 0.5], [12.5, 67, 0.54], [13.5, 64, 0.77]]
      : [[8.5, 65, 0.45], [9.25, 61, 0.21], [9.5, 58, 0.91], [11.75, 60, 0.19], [12.5, 61, 0.47], [13.25, 60, 0.21], [13.5, 55, 0.91]];
    // Give the rhythm section a few bars alone between horn phrases.
    if (section !== 1 && !breakdown && !(bridge && line)) {
      for (const [at, note, duration] of phrase) horns(b + at, note, duration, 0.112, duration > 0.4);
    }
    if (!bridge && !breakdown && (repo || line || section === 1)) {
      for (const [at, note, duration] of answer) horns(b + at, note, duration, 0.109, duration > 0.4);
    }
    if (!repo && !line && !bridge && section !== 1 && !breakdown) {
      whistle(b + 8.75, 77, 0.56, 2);
      whistle(b + 9.5, 80, 1.31, 3);
      whistle(b + 11.25, 77, 0.26, -1);
      whistle(b + 11.5, 73, 0.53, -3);
      whistle(b + 12.5, 72, 1.76, 1);
    }
    if (section === 1 || (bridge && line)) {
      whistle(b + 0.5, 72, 0.78, 2);
      whistle(b + 1.5, 75, 0.47, 1);
      whistle(b + 2, 77, 1.42, 2);
      whistle(b + 3.75, 80, 0.47, 2);
      whistle(b + 4.5, 79, 0.51, -1);
      whistle(b + 5.25, 75, 1.28, -3);
    }
  });
}

function master(repo: boolean) {
  const pcm = new Float32Array(2 * frames);
  // Short, dark room with offset left and right returns. Prime it once with
  // the end of the song to let the last drum fill spill into the introduction.
  const room = new Float32Array(12000);
  let low = 0;
  let dc = 0;
  for (let i = -rate; i < frames; i++) {
    const p = (i + frames) % frames;
    const tap = (d: number) => room[(i + rate + room.length - d) % room.length];
    const l = tap(1207) * 0.115 + tap(2939) * 0.083 - tap(4673) * 0.057;
    const r = tap(1627) * 0.115 + tap(2347) * 0.083 - tap(5519) * 0.057;
    const mono = (left[p] + right[p]) * 0.5;
    low += 0.43 * (mono + tap(6653) * 0.41 - tap(3793) * 0.27 - low);
    room[(i + rate) % room.length] = low;
    dc += 0.0015 * (mono - dc);
    if (i < 0) continue;
    const drive = repo ? 1.18 : 1.42;
    pcm[i * 2] = 0.72 * Math.tanh((left[i] + l - dc) * drive);
    pcm[i * 2 + 1] = 0.72 * Math.tanh((right[i] + r - dc) * drive);
  }
  const run = spawnSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "-",
    "-c:a", "libmp3lame", "-b:a", "160k", "-metadata", "artist=Loose Cannon",
    "-metadata", "title=Second Mortgage" + (repo ? " (Repo Mix)" : ""),
    "packages/client/public/music/second-mortgage" + (repo ? "-repo" : "") + ".mp3",
  ], { input: pcm, windowsHide: true });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(run.stderr.toString());
}

for (const repo of [false, true]) {
  arrange(repo);
  master(repo);
}
