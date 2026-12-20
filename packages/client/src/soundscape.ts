import type { TileType, WorldSnapshot } from "@loose-cannon/shared";

/** A small, persistent sound stage. No downloads, timers, or per-frame audio buffers. */
export class StreetSoundscape {
  private rain: GainNode;
  private traffic: GainNode;
  private room: GainNode;
  private output: GainNode;
  private noise: AudioBuffer;
  private step: AudioBuffer;
  private environment = "";
  private previous: { x: number; y: number; id: string; layer: string | null } | null = null;
  private stride = 0;
  private foot = 1;
  private lastStep = 0;
  private nextDetail = 0;
  private nextWave = 0;
  private surfaces: TileType[] = [];
  private transients = new Set<AudioScheduledSourceNode>();

  constructor(private ctx: AudioContext, destination: AudioNode) {
    this.output = ctx.createGain();
    this.output.connect(destination);
    this.noise = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = this.noise.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    this.step = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
    const samples = this.step.getChannelData(0);
    let low = 0;
    for (let i = 0; i < samples.length; i++) {
      low = low * 0.65 + (Math.random() * 2 - 1) * 0.35;
      samples[i] = low * Math.pow(1 - i / samples.length, 3);
    }
    this.rain = this.bed("highpass", 1400);
    this.traffic = this.bed("lowpass", 190);
    this.room = this.bed("bandpass", 120);
  }

  private bed(type: BiquadFilterType, frequency: number): GainNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.65;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    src.start(0, Math.random() * 3);
    return gain;
  }

  resetMovement(): void {
    this.previous = null;
    this.stride = 0;
  }

  silenceDetails(): void {
    for (const src of this.transients) src.stop();
    this.transients.clear();
    this.resetMovement();
  }

  stop(): void {
    this.output.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    this.environment = "";
    this.surfaces = [];
    this.silenceDetails();
  }

  sync(s: WorldSnapshot): void {
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const inside = !!s.you.insideBuildingId;
    const building = inside ? s.buildings.find((b) => b.id === s.you.insideBuildingId) : undefined;
    const club = building?.id === "club_neon" || /titty|twister/i.test(building?.name ?? "");
    // Floors arrive on map/layer changes, not with every movement snapshot.
    if (!inside && s.floors) {
      this.surfaces = new Array(s.mapWidth * s.mapHeight);
      for (const f of s.floors) this.surfaces[f.y * s.mapWidth + f.x] = f.type;
    }
    const district = inside ? undefined : s.you.districtId;
    const wharf = district === "breakwater";
    const coast = wharf || district === "sunset";
    const scene = `${s.you.insideBuildingId ?? district}:${s.weather}:${s.dayPhase}:${s.you.inSafeZone}`;
    if (scene !== this.environment) {
      this.environment = scene;
      this.output.gain.setTargetAtTime(1, now, 0.25);
      const rain = s.weather === "storm" ? 0.075 : s.weather === "rain" ? 0.04 : 0;
      this.rain.gain.setTargetAtTime(rain * (inside ? 0.11 : 1), now, 1.2);
      this.traffic.gain.setTargetAtTime(inside ? 0.008 : wharf ? 0.045 : s.you.inSafeZone ? 0.1 : 0.065, now, 1.2);
      this.room.gain.setTargetAtTime(inside ? club ? 0.07 : 0.035 : 0, now, 0.7);
      // Give a newly entered space a moment to establish its bed before a detail.
      this.nextDetail = now + 3 + Math.random() * 5;
      this.nextWave = now;
    }

    const leaderId = s.posses.find((p) => p.id === s.you.posseId)?.leaderId;
    const leader = s.units.find((u) => u.id === leaderId);
    if (leader?.alive && !leader.incapacitated && !s.you.respawnIn) {
      const prev = this.previous;
      if (prev && prev.id === leader.id && prev.layer === s.you.insideBuildingId) {
        const distance = Math.hypot(leader.x - prev.x, leader.y - prev.y);
        // Snapshots, not input, drive footsteps. Reject teleports and layer changes.
        if (distance > 0.002 && distance < 1.25) {
          this.stride += distance;
          if (this.stride >= 0.65 && now - this.lastStep > 0.2) {
            this.stride %= 0.65;
            this.lastStep = now;
            this.foot *= -1;
            const surface = this.surfaces[Math.floor(leader.y) * s.mapWidth + Math.floor(leader.x)];
            this.footstep(inside, !inside && s.weather !== "clear", surface);
          }
        } else if (distance >= 1.25) this.stride = 0;
      }
      this.previous = { x: leader.x, y: leader.y, id: leader.id, layer: s.you.insideBuildingId };
    } else this.resetMovement();

    if (coast && now >= this.nextWave) {
      this.nextWave = now + 3.3 + Math.random() * 2.2;
      this.wave(wharf);
    }
    if (now > this.nextDetail) {
      this.nextDetail = now + 10 + Math.random() * 14;
      if (s.weather === "storm") this.thunder(inside);
      else if (wharf) this.fogHorn();
      else if (!inside) this.driveBy(district === "sunset");
    }
  }

  /** Follow one source through its optional filter, gain and pan. Hard cap includes
   * scheduled echo voices, so repeated border crossings cannot pile up sound. */
  private cue(
    source: AudioScheduledSourceNode, at: number, duration: number, gain: GainNode,
    x: number, filter?: BiquadFilterNode, endX = x,
  ): void {
    if (this.transients.size >= 8) return;
    const pan = this.ctx.createStereoPanner();
    pan.pan.setValueAtTime(x, at);
    if (endX !== x) pan.pan.linearRampToValueAtTime(endX, at + duration);
    if (filter) source.connect(filter);
    (filter ?? source).connect(gain);
    gain.connect(pan);
    pan.connect(this.output);
    this.transients.add(source);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      pan.disconnect();
      this.transients.delete(source);
    };
    source.start(at);
    source.stop(at + duration);
  }

  private envelope(t: number, peak: number, attack: number, length: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    return gain;
  }

  private footstep(inside: boolean, wet: boolean, surface?: TileType): void {
    const at = this.ctx.currentTime;
    const soft = !inside && surface === "grass";
    const src = this.ctx.createBufferSource();
    src.buffer = this.step;
    src.playbackRate.value = (inside ? 1.23 : soft ? 0.78 : 1) * (0.92 + Math.random() * 0.16);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = wet ? 2400 : inside ? 1500 : soft ? 650 : 1050;
    const gain = this.ctx.createGain();
    gain.gain.value = inside ? 0.15 : 0.12;
    this.cue(src, at, 0.15, gain, this.foot * 0.13, filter);

    // A heel knock on pavement, a brush of loose gravel or a delayed splash.
    if (wet || soft) {
      const scuff = this.ctx.createBufferSource();
      scuff.buffer = this.noise;
      const grit = this.ctx.createBiquadFilter();
      grit.type = "bandpass";
      grit.frequency.value = wet ? 3950 : 1800;
      this.cue(scuff, at + 0.03, 0.13,
        this.envelope(at + 0.03, wet ? 0.061 : 0.042, 0.018, 0.13), this.foot * 0.18, grit);
    } else {
      const heel = this.ctx.createOscillator();
      heel.frequency.setValueAtTime(inside ? 197 : 154, at);
      heel.frequency.exponentialRampToValueAtTime(66, at + 0.07);
      this.cue(heel, at, 0.09, this.envelope(at, 0.049, 0.006, 0.09), this.foot * 0.1);
    }
  }

  private thunder(inside: boolean): void {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(310, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 3);
    this.cue(src, now, 3.7, this.envelope(now, inside ? 0.14 : 0.4, 0.5, 3.6), -0.25, filter);
  }

  private wave(wharf: boolean): void {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.71 + Math.random() * 0.21;
    const surf = this.ctx.createBiquadFilter();
    surf.type = "lowpass";
    surf.frequency.setValueAtTime(320, now);
    surf.frequency.exponentialRampToValueAtTime(2600, now + 1.4);
    surf.frequency.exponentialRampToValueAtTime(500, now + 4);
    const gain = this.envelope(now, wharf ? 0.082 : 0.046, 1.25, 4);
    this.cue(src, now, 4, gain, 0.38, surf, -0.14);
  }

  private fogHorn(): void {
    const now = this.ctx.currentTime;
    const side = Math.random() < 0.5 ? 0.67 : -0.67;
    for (const hz of [82.4, 123.5]) {
      const horn = this.ctx.createOscillator();
      horn.type = "triangle";
      horn.frequency.setValueAtTime(hz * 0.966, now);
      horn.frequency.exponentialRampToValueAtTime(hz, now + 0.26);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.026, now + 0.3);
      gain.gain.linearRampToValueAtTime(0.019, now + 1.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.9);
      this.cue(horn, now, 2.9, gain, side);
    }
  }

  private driveBy(cruising: boolean): void {
    const now = this.ctx.currentTime;
    const side = Math.random() < 0.5 ? 0.91 : -0.91;
    const duration = cruising ? 3.4 : 2.6;
    const tires = this.ctx.createBufferSource();
    tires.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(410, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + duration / 2);
    filter.frequency.exponentialRampToValueAtTime(310, now + duration);
    this.cue(tires, now, duration, this.envelope(now, 0.08, duration / 2, duration), side, filter, -side);
    const engine = this.ctx.createOscillator();
    engine.type = "triangle";
    const pitch = cruising ? 102 : 142;
    engine.frequency.setValueAtTime(pitch, now);
    engine.frequency.linearRampToValueAtTime(pitch * 1.14, now + duration * 0.43);
    engine.frequency.linearRampToValueAtTime(pitch * 0.82, now + duration * 0.61);
    this.cue(engine, now, duration, this.envelope(now, 0.023, duration / 2, duration), side, undefined, -side);
  }
}
