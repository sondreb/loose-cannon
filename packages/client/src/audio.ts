import type { WorldSnapshot } from "@loose-cannon/shared";
import { StreetSoundscape } from "./soundscape.js";

/**
 * Lightweight Web Audio SFX — no external files.
 * Punchy procedural combat + UI sounds (90s arcade / crime game energy).
 * Plus HTMLAudio music beds under /music/ (kept quieter than SFX).
 */

/** Title / splash (login) */
const TITLE_TRACK = "/music/rain-city-ledger.mp3";
/** Paired 48-bar cuts for the west side. See scripts/audio/second-mortgage.ts. */
const EXPLORE_TRACK = "/music/second-mortgage.mp3";
const REPO_TRACK = "/music/second-mortgage-repo.mp3";
const NEON_TRACK = "/music/neon-blackout.mp3";
/** Original coastal night drive, see scripts/audio/sunset-mile.ts */
const SUNSET_TRACK = "/music/sunset-mile.mp3";
/** War zone, instances, active firefight energy */
const ACTION_TRACK = "/music/neon-heist-run.mp3";

/** Music bed level — must stay under SFX master (~0.55) and voice (~0.85). */
const MUSIC_VOLUME = 0.12;
/** Longer crossfade from title into the first playable scene */
const TITLE_FADE_MS = 2800;
/** Crossfade between explore ↔ action beds */
const MOOD_CROSSFADE_MS = 1600;
/** About half a beat between alternate arrangements of the same score. */
const PAIR_FADE_MS = 270;
/** Hold action bed after last combat cue so it doesn't thrash */
const ACTION_HOLD_MS = 14_000;

export type Sfx =
  | "pin" | "flashbang"
  | "gun"
  | "pistol"
  | "shotgun"
  | "uzi"
  | "tommy"
  | "minigun"
  | "melee"
  | "blade"
  | "flame"
  | "scream"
  | "burnDeath"
  | "hit"
  | "crit"
  | "miss"
  | "death"
  | "playerDeath"
  | "lootFanfare"
  /** Job complete / payday sting (gritty brass-ish arpeggio) */
  | "payday"
  /** Job failed / wipe-adjacent dull thud */
  | "jobFail"
  | "buy"
  | "door"
  | "wire"
  | "route"
  | "ui"
  | "hurt"
  | "cash"
  | "dumpster";

export interface SoundOptions {
  force?: boolean;
  gain?: number;
  /** Isometric screen position, -1 (left) to +1 (right). */
  pan?: number;
  /** World-space distance in tiles. */
  distance?: number;
}

/** In-game bed mood (title is separate) */
export type MusicMood = "explore" | "repo" | "neon" | "sunset" | "action" | "marina";

export class SfxBus {
  private ctx: AudioContext | null = null;
  private muted = false;
  /** Overall loudness — combat needs to cut through */
  private master = 0.55;
  private lastPlay = new Map<string, number>();
  private output: GainNode | null = null;
  private gestureOk = false;
  private voices = new Set<GainNode>();
  private noiseCache = new Map<string, AudioBuffer>();
  private ambience: StreetSoundscape | null = null;

  constructor() {
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) {
        this.clearVoices();
        this.ambience?.silenceDetails();
        void this.ctx.suspend().catch(() => undefined);
      } else if (this.gestureOk && !this.muted) {
        void this.ctx.resume().catch(() => undefined);
      }
    });
  }

  private ensure(): AudioContext | null {
    if (this.muted || !this.gestureOk || document.hidden) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.output = this.ctx.createGain();
      // Keep overlapping automatic fire punchy without digital clipping.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 8;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      this.output.connect(limiter);
      limiter.connect(this.ctx.destination);
      this.ambience = new StreetSoundscape(this.ctx, this.output);
    }
    return this.ctx;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.output && this.ctx) {
      this.output.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
      if (m) this.clearVoices();
    }
    if (m) this.ambience?.silenceDetails();
    if (!m && this.gestureOk) this.unlock();
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Call from any user gesture so browsers allow audio. */
  unlock(): void {
    this.gestureOk = true;
    const ctx = this.ensure();
    if (ctx?.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  syncFromWorld(snapshot: WorldSnapshot): void {
    if (!this.ensure()) return;
    this.ambience?.sync(snapshot);
  }

  stopWorld(): void {
    this.ambience?.stop();
  }

  private clearVoices(): void {
    for (const node of this.voices) node.disconnect();
    this.voices.clear();
  }

  /**
   * Play a named sound. Optional rate-limit key prevents machine-gun clipping
   * from stacking dozens of identical buffers in one frame.
   */
  play(name: Sfx, opts?: SoundOptions): void {
    const now = performance.now();
    const minGap = name === "burnDeath" ? 325 : name === "scream" ? 770 :
      name === "minigun"
        ? 28
        : name === "uzi" || name === "tommy"
          ? 40
          : name === "gun" || name === "pistol"
            ? 55
            : name === "hit" || name === "crit"
              ? 35
              : 20;
    const last = this.lastPlay.get(name) ?? 0;
    if (!opts?.force && now - last < minGap) return;
    this.lastPlay.set(name, now);

    const ctx = this.ensure();
    if (!ctx || !this.output || ctx.state !== "running" || this.voices.size >= 48) return;

    const t = ctx.currentTime;
    const distance = Math.max(0, opts?.distance ?? 0);
    if (distance > 32) return;
    const master = this.master * Math.max(0, Math.min(2, opts?.gain ?? 1)) / (1 + distance * 0.1);
    const out = ctx.createGain();
    out.gain.value = master;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.9, Math.min(0.9, opts?.pan ?? 0));
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = Math.max(1800, 18000 / (1 + distance * 0.12));
    out.connect(air);
    air.connect(pan);
    pan.connect(this.output);
    this.voices.add(out);
    // Even delayed impacts end within 1.2 seconds; release its routing graph too.
    window.setTimeout(() => {
      out.disconnect();
      air.disconnect();
      pan.disconnect();
      this.voices.delete(out);
    }, 1200);

    switch (name) {
      case "pin":
        this.tone(ctx, out, t, 1700, .05, "triangle", .14);
        this.noiseBurst(ctx, out, t + .07, .09, .22, 4500);
        break;
      case "flashbang":
        this.gunshot(ctx, out, t, { bass: 52, body: .21, crack: .96, noise: .54 });
        this.noiseBurst(ctx, out, t + .04, .38, .28, 1900);
        this.tone(ctx, out, t + .095, 1450, .46, "sine", .037);
        break;
      case "pistol":
      case "gun":
        this.gunshot(ctx, out, t, { bass: 140, body: 0.07, crack: 0.9, noise: 0.32 });
        break;
      case "shotgun":
        this.gunshot(ctx, out, t, { bass: 70, body: 0.14, crack: 1.15, noise: 0.55 });
        this.noiseBurst(ctx, out, t + 0.02, 0.1, 0.25, 800);
        break;
      case "uzi":
        this.gunshot(ctx, out, t, { bass: 200, body: 0.04, crack: 0.7, noise: 0.22 });
        break;
      case "tommy":
        this.gunshot(ctx, out, t, { bass: 110, body: 0.055, crack: 0.85, noise: 0.28 });
        this.tone(ctx, out, t, 90, 0.04, "sawtooth", 0.12);
        break;
      case "minigun":
        // High-rate rotary brrrt
        this.gunshot(ctx, out, t, { bass: 95, body: 0.035, crack: 0.75, noise: 0.26 });
        this.tone(ctx, out, t, 160, 0.025, "sawtooth", 0.1);
        this.noiseBurst(ctx, out, t, 0.03, 0.18, 2500);
        break;
      case "melee":
        // Pipe / blunt thwack
        this.noiseBurst(ctx, out, t, 0.05, 0.35, 400);
        this.tone(ctx, out, t, 80, 0.08, "triangle", 0.28);
        this.tone(ctx, out, t + 0.02, 180, 0.05, "square", 0.12);
        break;
      case "blade":
        // Switchblade slice
        this.noiseBurst(ctx, out, t, 0.035, 0.22, 3000);
        this.tone(ctx, out, t, 520, 0.04, "sawtooth", 0.1);
        this.tone(ctx, out, t + 0.02, 280, 0.05, "triangle", 0.08);
        break;
      case "burnDeath":
        this.noiseBurst(ctx,out,t,.6,.63,1550);
        this.tone(ctx,out,t,78,.29,"triangle",.5);
        // A low impact under a final shower of sparks on frame 20.
        this.noiseBurst(ctx,out,t+1,.14,.64,700);
        this.tone(ctx,out,t+1,58,.17,"sine",.78);
        for(let i=0;i<6;i++)this.noiseBurst(ctx,out,t+.47+i*.12,.038,.19,3400);
        break;
      case "scream": {
        // A voiced "aaah" with a rising attack, imperfect pitch and a breathy break.
        const source = ctx.createBufferSource();
        source.buffer = this.cry(ctx, Math.floor(Math.random()*3));
        source.playbackRate.value = .94 + Math.random()*.12;
        source.connect(out);
        source.start(t);
        source.onended = () => source.disconnect();
        break;
      }
      case "flame":
        this.noiseBurst(ctx, out, t, .46, .8, 900);
        this.noiseBurst(ctx, out, t+.06, .28, .32, 4100);
        this.tone(ctx, out, t, 65, .38, "triangle", .65);
        this.tone(ctx, out, t+.04, 46, .32, "sine", .5);
        break;
      case "hit":
        this.noiseBurst(ctx, out, t, 0.04, 0.28, 900);
        this.tone(ctx, out, t, 100, 0.05, "square", 0.22);
        this.tone(ctx, out, t + 0.01, 55, 0.06, "sine", 0.15);
        break;
      case "crit":
        this.noiseBurst(ctx, out, t, 0.06, 0.4, 700);
        this.tone(ctx, out, t, 90, 0.07, "square", 0.3);
        this.tone(ctx, out, t + 0.03, 220, 0.08, "sawtooth", 0.18);
        this.tone(ctx, out, t + 0.06, 440, 0.05, "square", 0.1);
        break;
      case "miss":
        this.noiseBurst(ctx, out, t, 0.03, 0.12, 2500);
        this.tone(ctx, out, t, 480, 0.04, "triangle", 0.08);
        break;
      case "death":
        this.noiseBurst(ctx, out, t, 0.08, 0.3, 500);
        this.tone(ctx, out, t, 180, 0.12, "sawtooth", 0.22);
        this.tone(ctx, out, t + 0.06, 70, 0.22, "square", 0.18);
        this.tone(ctx, out, t + 0.12, 40, 0.2, "sine", 0.12);
        break;
      case "playerDeath":
        // Heavier, longer "you're dead" sting
        this.noiseBurst(ctx, out, t, 0.14, 0.5, 400);
        this.tone(ctx, out, t, 200, 0.1, "sawtooth", 0.28);
        this.tone(ctx, out, t + 0.05, 110, 0.18, "square", 0.24);
        this.tone(ctx, out, t + 0.12, 55, 0.35, "sine", 0.22);
        this.tone(ctx, out, t + 0.2, 40, 0.4, "triangle", 0.15);
        this.noiseBurst(ctx, out, t + 0.08, 0.2, 0.25, 200);
        break;
      case "lootFanfare":
        this.tone(ctx, out, t, 392, 0.08, "square", 0.14);
        this.tone(ctx, out, t + 0.07, 523, 0.09, "square", 0.16);
        this.tone(ctx, out, t + 0.15, 659, 0.12, "square", 0.18);
        this.tone(ctx, out, t + 0.24, 784, 0.18, "triangle", 0.14);
        this.noiseBurst(ctx, out, t + 0.1, 0.06, 0.12, 3000);
        break;
      case "payday":
        // Cheap street triumph — cash register + swagger, not victory fanfare
        this.tone(ctx, out, t, 196, 0.06, "triangle", 0.16);
        this.tone(ctx, out, t + 0.05, 294, 0.07, "square", 0.14);
        this.tone(ctx, out, t + 0.12, 392, 0.08, "square", 0.16);
        this.tone(ctx, out, t + 0.2, 523, 0.1, "triangle", 0.18);
        this.tone(ctx, out, t + 0.3, 659, 0.16, "square", 0.12);
        this.noiseBurst(ctx, out, t + 0.08, 0.05, 0.1, 3500);
        this.tone(ctx, out, t + 0.18, 880, 0.04, "square", 0.08);
        this.tone(ctx, out, t + 0.24, 1100, 0.05, "square", 0.07);
        break;
      case "jobFail":
        this.noiseBurst(ctx, out, t, 0.12, 0.28, 450);
        this.tone(ctx, out, t, 140, 0.14, "sawtooth", 0.18);
        this.tone(ctx, out, t + 0.08, 90, 0.2, "triangle", 0.16);
        this.tone(ctx, out, t + 0.16, 55, 0.28, "sine", 0.12);
        break;
      case "buy":
        this.tone(ctx, out, t, 520, 0.05, "square", 0.12);
        this.tone(ctx, out, t + 0.06, 780, 0.08, "square", 0.12);
        break;
      case "door":
        this.tone(ctx, out, t, 140, 0.08, "triangle", 0.14);
        this.noiseBurst(ctx, out, t + 0.02, 0.04, 0.1, 800);
        break;
      case "wire":
        // Receiver clicks, a double ring and a short burst of line hiss.
        this.noiseBurst(ctx, out, t, 0.035, 0.23, 2600);
        for (const delay of [0.03, 0.22]) {
          this.tone(ctx, out, t + delay, 440, 0.21, "triangle", 0.14);
          this.tone(ctx, out, t + delay, 480, 0.2, "sine", 0.12);
          this.tone(ctx, out, t + delay, 1320, 0.1, "sine", 0.04);
        }
        this.noiseBurst(ctx, out, t + 0.4, 0.26, 0.09, 1900);
        break;
      case "route":
        this.noiseBurst(ctx, out, t, 0.025, 0.19, 2500);
        this.tone(ctx, out, t, 330, 0.12, "triangle", 0.11);
        this.tone(ctx, out, t + 0.06, 660, 0.22, "sine", 0.1);
        break;
      case "ui":
        this.tone(ctx, out, t, 660, 0.03, "square", 0.07);
        break;
      case "hurt":
        this.tone(ctx, out, t, 160, 0.09, "sawtooth", 0.2);
        this.noiseBurst(ctx, out, t, 0.05, 0.15, 600);
        break;
      case "cash":
        this.tone(ctx, out, t, 880, 0.04, "square", 0.1);
        this.tone(ctx, out, t + 0.05, 1100, 0.05, "square", 0.09);
        break;
      case "dumpster":
        this.noiseBurst(ctx, out, t, 0.1, 0.25, 300);
        this.tone(ctx, out, t, 60, 0.1, "triangle", 0.14);
        break;
    }
  }

  /** Layered gunshot: low boom + mid body + high crack noise */
  private gunshot(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    p: { bass: number; body: number; crack: number; noise: number },
  ): void {
    // Slight pitch jitter so repeated fire doesn't sound robotic
    const j = 0.92 + Math.random() * 0.16;
    this.tone(ctx, dest, t, p.bass * j, p.body * 1.2, "sine", 0.35 * p.crack);
    this.tone(ctx, dest, t, p.bass * 1.6 * j, p.body, "triangle", 0.22 * p.crack);
    this.tone(ctx, dest, t, 320 * j, p.body * 0.45, "square", 0.1 * p.crack);
    this.noiseBurst(ctx, dest, t, p.body * 0.9, p.noise * p.crack, 1800);
    // Short high click / chamber
    this.noiseBurst(ctx, dest, t, 0.015, 0.2 * p.crack, 6000);
    // Reflected street report and a quiet mechanical return give each shot weight.
    this.noiseBurst(ctx, dest, t + 0.055, 0.16, 0.065 * p.crack, 700);
    this.noiseBurst(ctx, dest, t + p.body + 0.055, 0.025, 0.065, 3500);
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    // Snap attack, exponential decay
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.03);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }

  private cries = new Map<number,AudioBuffer>();
  private cry(ctx: AudioContext, variant: number): AudioBuffer {
    const cached = this.cries.get(variant);
    if (cached) return cached;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate*(.72+.075*variant)), ctx.sampleRate);
    const samples = buf.getChannelData(0);
    let phase=0, breath=0;
    for (let i=0;i<samples.length;i++) {
      const s=i/samples.length, t=i/ctx.sampleRate;
      const pitch=(205+variant*48)*(1 + .82*Math.sin(Math.PI*Math.pow(s,.57)) - .38*s)
        + 12*Math.sin(42*t)+6*Math.sin(95*t)+9*(Math.random()-.5);
      phase += pitch*2*Math.PI/ctx.sampleRate;
      breath = .62*breath + .38*(Math.random()-.5);
      // Vowel resonances, plus a subharmonic as the voice cracks.
      let voice = .15*Math.sin(phase)+.09*Math.sin(.5*phase)+.38*breath;
      for(let h=1;h<=14;h++) {
        const hz=h*pitch;
        const peak=(f:number,w:number)=>1/(1+((hz-f)/w)**2);
        voice += Math.sin(h*phase)*(.37*peak(830-210*s,115)+.21*peak(1240,140)+.09*peak(2850,240));
      }
      const env=Math.min(1,s*24)*(1-s**2)*(.84+.12*Math.sin(53*t)+.04*Math.sin(106*t));
      samples[i]=Math.tanh(voice*2.3)*env*.63;
    }
    this.cries.set(variant,buf);
    return buf;
  }

  /**
   * Filtered noise burst. `bright` is a crude low-pass cutoff (Hz) via simple averaging
   * for duller thuds vs sharper gun cracks.
   */
  private noiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    dur: number,
    vol: number,
    bright = 4000,
  ): void {
    const key = `${dur}:${bright}`;
    let buf = this.noiseCache.get(key);
    if (!buf) {
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Soft low-pass: mix with previous sample based on brightness
      const smooth = Math.min(0.95, Math.max(0.05, 1 - bright / 8000));
      let prev = 0;
      for (let i = 0; i < n; i++) {
        const white = Math.random() * 2 - 1;
        prev = prev * smooth + white * (1 - smooth);
        const env = 1 - i / n;
        data[i] = prev * env * env;
      }
      this.noiseCache.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(g);
    g.connect(dest);
    src.start(t);
    src.onended = () => { src.disconnect(); g.disconnect(); };
  }
}

export const sfx = new SfxBus();

type MusicPhase = "idle" | "title" | "game";

const MOOD_TRACK: Record<MusicMood, string> = {
  explore: EXPLORE_TRACK,
  repo: REPO_TRACK,
  marina: "/music/daydream.mp3",
  neon: NEON_TRACK,
  sunset: SUNSET_TRACK,
  action: ACTION_TRACK,
};

/** Two decks at most. Speech ducks both sides of an ongoing transition. */
export class MusicBus {
  private audio: HTMLAudioElement | null = null;
  private outgoing: HTMLAudioElement | null = null;
  private muted = false;
  private volume = MUSIC_VOLUME;
  private gestureOk = false;
  private phase: MusicPhase = "idle";
  private mood: MusicMood = "explore";
  private fadeRaf = 0;
  private actionUntil = 0;
  private dialogue = false;

  constructor() {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pause();
      else if (this.gestureOk) this.unlock();
    });
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (m) this.pause();
    else if (this.gestureOk) this.unlock();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.audio && !this.fadeRaf) (this.outgoing ?? this.audio).volume = this.level();
  }

  private level(): number {
    return this.volume * (this.dialogue ? 0.45 : 1);
  }

  unlock(): void {
    this.gestureOk = true;
    if (this.phase === "game") this.select(MOOD_TRACK[this.mood], 0);
    else this.playTitle();
  }

  playTitle(): void {
    if (this.phase === "game") return;
    this.phase = "title";
    this.select(TITLE_TRACK, 0);
  }

  enterGame(fadeMs = TITLE_FADE_MS): void {
    this.gestureOk = true;
    this.phase = "game";
    this.select(MOOD_TRACK[this.mood], fadeMs);
  }

  playhead(track: MusicMood): number | undefined {
    const current = this.audio;
    if (this.muted || !current || current.paused || !current.src.endsWith(MOOD_TRACK[track])) return;
    return current.currentTime;
  }

  setGameMood(want: MusicMood): void {
    if (this.phase !== "game" || want === this.mood) return;
    this.mood = want;
    this.select(MOOD_TRACK[want], MOOD_CROSSFADE_MS);
  }

  noteCombatActivity(): void {
    // syncFromWorld picks the district's arrangement after processing gunfire.
    this.actionUntil = performance.now() + ACTION_HOLD_MS;
  }

  isActionHeld(): boolean {
    return performance.now() < this.actionUntil;
  }

  syncFromWorld(state: {
    inSafeZone: boolean;
    instancedMission: boolean;
    shootout?: boolean;
    clubTrack?: import("@loose-cannon/shared").ClubTrack | "marina";
    combatFx: boolean;
    districtId?: string;
    dialogue?: boolean;
  }): void {
    if (this.phase !== "game") return;
    if (this.dialogue !== !!state.dialogue) {
      this.dialogue = !!state.dialogue;
      if (this.audio && !this.audio.paused && !this.outgoing) this.fade(this.dialogue ? 220 : 650);
    }
    if (state.combatFx) this.noteCombatActivity();
    const action = this.isActionHeld() || !state.inSafeZone || state.instancedMission;
    const district = state.districtId;
    if (state.clubTrack) {
      this.setGameMood(state.clubTrack);
    } else if (state.shootout) {
      // The Rex keeps its arrangement through the countdown and intermissions.
      this.setGameMood("repo");
    } else if (action) {
      const west = district === "downtown" || district === "war_fringe" || district === "war_deep";
      this.setGameMood(west && !state.instancedMission ? "repo" : "action");
    } else {
      this.setGameMood(district === "sunset" ? "sunset" : district === "neon_edge" ? "neon" : "explore");
    }
  }

  stop(): void {
    this.pause();
    this.dispose(this.audio);
    this.audio = null;
    this.phase = "idle";
    this.mood = "explore";
    this.actionUntil = 0;
    this.dialogue = false;
  }

  private select(src: string, ms: number): void {
    if (this.muted || !this.gestureOk || document.hidden) return;
    if (this.audio?.src.endsWith(src)) {
      if (this.audio.paused) {
        this.audio.volume = this.level();
        void this.audio.play().catch(() => undefined);
      }
      return;
    }

    cancelAnimationFrame(this.fadeRaf);
    this.fadeRaf = 0;
    // Crossing back over a boundary mid-fade reverses the mix in place.
    const back = this.outgoing?.src.endsWith(src) ? this.outgoing : null;
    if (!back && this.outgoing && this.audio?.volume === 0) {
      // A third scene arrived while the second was still buffering.
      this.dispose(this.audio);
    } else {
      if (!back) this.dispose(this.outgoing);
      this.outgoing = this.audio;
    }
    const out = this.outgoing;
    const incoming = back ?? new Audio(src);
    this.audio = incoming;
    incoming.loop = true;
    if (!back) incoming.volume = 0;
    const paired = !!out && (
      (src === EXPLORE_TRACK && out.src.endsWith(REPO_TRACK)) ||
      (src === REPO_TRACK && out.src.endsWith(EXPLORE_TRACK))
    );
    // Seek while silent. If buffering took appreciable time, catch up once
    // playback starts. Never restart the outgoing track on a quick reversal.
    if (paired && !back) incoming.currentTime = out.currentTime;
    const begin = () => {
      incoming.onplaying = null;
      if (incoming !== this.audio || this.muted || document.hidden) return;
      if (!out || out.paused) this.fade(0);
      else if (paired && !back) this.alignAndFade(incoming, out);
      else this.fade(paired ? PAIR_FADE_MS : ms, paired);
    };
    if (!back && out && !out.paused && ms > 0) incoming.onplaying = begin;
    else begin();
    void incoming.play().catch(() => {
      if (incoming !== this.audio || this.muted || document.hidden) return;
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = 0;
      this.dispose(incoming);
      this.audio = this.outgoing;
      this.outgoing = null;
      if (this.audio) this.audio.volume = this.level();
    });
  }

  private alignAndFade(incoming: HTMLAudioElement, out: HTMLAudioElement): void {
    if (Math.abs(incoming.currentTime - out.currentTime) > 0.012) incoming.currentTime = out.currentTime;
    // "playing" can precede actual decoder output by several frames.
    // Measure that delay on the silent deck, then compensate once.
    const started = performance.now();
    const align = (now: number) => {
      if (now - started < 110) {
        this.fadeRaf = requestAnimationFrame(align);
        return;
      }
      const length = incoming.duration;
      const lag = (out.currentTime - incoming.currentTime + length) % length;
      if (lag > 0.012 && lag < 0.24) incoming.currentTime = (out.currentTime + lag) % length;
      this.fade(PAIR_FADE_MS, true);
    };
    this.fadeRaf = requestAnimationFrame(align);
  }

  private fade(ms: number, paired = false): void {
    cancelAnimationFrame(this.fadeRaf);
    const incoming = this.audio!;
    const start = incoming.volume;
    const out = this.outgoing;
    const tail = out?.volume ?? 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = ms > 0 ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
      // A linear fade avoids doubling shared instruments in the two cuts.
      const k = out && !paired ? Math.sin(t * Math.PI / 2) : t;
      incoming.volume = start + (this.level() - start) * k;
      if (out) out.volume = tail * (paired ? 1 - t : Math.cos(t * Math.PI / 2));
      if (t < 1) this.fadeRaf = requestAnimationFrame(step);
      else {
        this.fadeRaf = 0;
        this.dispose(out);
        this.outgoing = null;
      }
    };
    step(t0);
  }

  private pause(): void {
    cancelAnimationFrame(this.fadeRaf);
    this.fadeRaf = 0;
    this.dispose(this.outgoing);
    this.outgoing = null;
    if (this.audio) {
      this.audio.onplaying = null;
      this.audio.pause();
    }
  }

  private dispose(el: HTMLAudioElement | null): void {
    if (!el) return;
    el.onplaying = null;
    el.pause();
    el.removeAttribute("src");
    el.load();
  }
}

export const music = new MusicBus();
