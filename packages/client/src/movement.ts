import { crewTravelSpeed, TICK_HZ, type UnitPublic, type WorldSnapshot } from "@loose-cannon/shared";

type Point = { x: number; y: number };
type Order = { dir: Point } | { route: Point[] };
type Terrain = (x: number, y: number) => string | undefined;
const tick = 1 / TICK_HZ;
const maxForecast = .32; // seconds, including any missing snapshots

/** Local seconds throughout. Only the leader takes input. Guards follow server formations. */
export class LeaderMotion {
  private seq = 0;
  private sent = 0;
  private started = 0;
  private received = 0;
  private order?: Order;
  private confirmedAt?: number;

  steer(x: number, y: number, now: number): number {
    // Held keys resend the same order. Keep its time origin stable across resends.
    if (this.order && "dir" in this.order && x === this.order.dir.x && y === this.order.dir.y) {
      return this.seq;
    }
    return this.start({ dir: { x, y } }, now);
  }

  walk(x: number, y: number, now: number): number {
    return this.start({ route: [{ x, y }] }, now);
  }

  private start(order: Order, now: number): number {
    // A stick can change angle faster than a single round trip. Preserve
    // the allowance earned by fresh packets across those changes.
    if (!this.order) this.started = now;
    this.order = order;
    this.sent = now;
    this.confirmedAt = undefined;
    return ++this.seq;
  }

  reset(): void {
    this.order = undefined;
    this.confirmedAt = undefined;
  }

  snapshot(u: UnitPublic, snap: WorldSnapshot, now: number): void {
    this.received = now;
    if (!u.alive || u.incapacitated || snap.dialogue || snap.shop || snap.jobBoard || snap.stash) {
      this.reset();
      return;
    }
    const ack = snap.you.moveAck;
    if (!this.order) return;
    if (ack?.seq !== this.seq) {
      // Ignore earlier turns and stops in flight. Older servers don't echo IDs.
      if (!ack && now - this.sent > .45) this.reset();
      return;
    }
    if ("route" in this.order && u.route?.length) {
      this.order = { route: u.route };
    } else if ("route" in this.order || !ack.steering) {
      this.reset();
      return;
    }
    // Map server progress onto the input timeline, independent of packet arrival.
    // A command arrives on average half a tick before its first simulation step.
    const inputTime = this.sent + (snap.tick - ack.tick - .5) * tick;
    // Even on a very slow link, reserve two ticks of the budget for jitter.
    this.confirmedAt = Math.max(inputTime, now - maxForecast + 2 * tick);
  }

  frame(visual: Point, u: UnitPublic, indoors: boolean, tile: Terrain, now: number, dt: number): Point | null {
    const order = this.order;
    if (!order || !u.alive || u.incapacitated) return null;
    const base = u.ride ? 1.45 : .7;
    const speedAt = (p: Point) => crewTravelSpeed(u.stats.speed, p.y, indoors, tile(p.x, p.y) === "road", u.ride?.kind);
    if (this.confirmedAt == null) {
      // Release brakes immediately, even while older moving snapshots arrive.
      if ("dir" in order && !order.dir.x && !order.dir.y) return visual;
      const next = advance(visual, order, Math.min(dt, .1), indoors, tile, speedAt);
      // Extend the initial allowance only while fresh snapshots keep arriving.
      const extra = Math.min(.22, Math.max(0, this.received - this.started));
      const lead = Math.hypot(next.x - u.x, next.y - u.y);
      const limit = base + extra * speedAt(u);
      if (lead <= limit) return next;
      // Switching input during a stall cannot add distance or snap us backwards.
      const scale = Math.min(1, Math.max(limit, Math.hypot(visual.x - u.x, visual.y - u.y)) / lead);
      return { x: u.x + (next.x - u.x) * scale, y: u.y + (next.y - u.y) * scale };
    }

    // Replay from the latest authoritative point, including actual A* turns.
    // Follow the predicted motion at full speed and ease only the residual error.
    // An update can be newer than the previous rendered frame on loopback.
    // Still integrate a whole frame of motion instead of losing half a stride.
    const age = Math.max(dt, now - this.confirmedAt);
    const horizon = Math.min(maxForecast, Math.max(base / speedAt(u), this.received - this.confirmedAt + .09));
    const prev = advance(u, order, Math.min(horizon, age - dt), indoors, tile, speedAt);
    const next = advance(u, order, Math.min(horizon, age), indoors, tile, speedAt);
    const decay = Math.min(Math.exp(-10 * dt), 1.2 / Math.hypot(visual.x - prev.x, visual.y - prev.y));
    return { x: next.x + (visual.x - prev.x) * decay, y: next.y + (visual.y - prev.y) * decay };
  }
}

function advance(start: Point, order: Order, seconds: number, indoors: boolean, tile: Terrain,
  speedAt: (p: Point) => number): Point {
  const p = { x: start.x, y: start.y };
  const clear = (x: number, y: number) => {
    const t = tile(x, y);
    return t && (indoors ? ["floor","bar","shop","hospital","gym","door"] :
      ["grass","road","sidewalk","parking","door"]).includes(t);
  };
  let waypoint = 0;
  // Substep at server frequency so slow frames and fast vehicles can't skip walls.
  for (let left = seconds; left > .000001; left -= tick) {
    let step = speedAt(p) * Math.min(tick, left);
    let dx: number, dy: number;
    if ("dir" in order) {
      dx = order.dir.x;
      dy = order.dir.y;
    } else {
      const route = order.route;
      while (waypoint + 1 < route.length &&
          Math.hypot(route[waypoint].x - p.x, route[waypoint].y - p.y) < .28) waypoint++;
      dx = route[waypoint].x - p.x;
      dy = route[waypoint].y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < .04) break;
      step = Math.min(d, step) / d;
    }
    if (clear(p.x + dx * step, p.y)) p.x += dx * step;
    if (clear(p.x, p.y + dy * step)) p.y += dy * step;
  }
  return p;
}

/** One playback clock for all server-controlled actors. It never runs past the
 * newest sample or rewinds when jitter increases. Long outages skip old frames. */
export class PlaybackClock {
  private latest = 0;
  private cursor = 0;
  private arrival?: number;
  private jitter = 0;

  receive(t: number, now: number, reset: boolean): void {
    if (reset || this.arrival == null || t <= this.latest) {
      this.jitter = 0;
      this.cursor = t - 2;
    } else {
      const variation = Math.abs((now - this.arrival) * TICK_HZ - (t - this.latest));
      this.jitter += (Math.min(5, variation) - this.jitter) * .12;
    }
    this.latest = t;
    this.arrival = now;
  }

  step(dt: number): number {
    const delay = Math.min(5, 1.5 + this.jitter * 2);
    const gap = this.latest - this.cursor;
    const rate = Math.max(.85, Math.min(1.15, 1 + (gap - delay) * .08));
    this.cursor = Math.min(this.latest, Math.max(this.latest - 6, this.cursor + dt * TICK_HZ * rate));
    return this.cursor;
  }
}

type Sample = Point & { tick: number };

export class MovementTrack {
  private samples: Sample[] = [];

  add(tick: number, p: Point): void {
    const last = this.samples.at(-1);
    if (last && (tick <= last.tick || Math.hypot(p.x - last.x, p.y - last.y) > 6)) this.samples.length = 0;
    this.samples.push({ tick, x: p.x, y: p.y });
    if (this.samples.length > 8) this.samples.shift();
  }

  at(t: number): Point {
    const points = this.samples;
    while (points.length > 1 && points[1].tick <= t) points.shift();
    const [a, b] = points;
    if (!b || t <= a.tick) return a;
    const f = (t - a.tick) / (b.tick - a.tick);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }
}
