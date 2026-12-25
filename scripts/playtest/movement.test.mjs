import assert from "node:assert/strict";
import test from "node:test";
import { crewTravelSpeed, TICK_HZ } from "@loose-cannon/shared";
import { LeaderMotion, MovementTrack, PlaybackClock } from "../../packages/client/src/movement.ts";

const road = () => "road";
const runner = { x: 0, y: 0, stats: { speed: 6 }, alive: true };
const speed = crewTravelSpeed(6, 0, false, true);
const snapshot = (tick, seq, steering = true) => ({
  tick, you: { moveAck: { tick: 0, seq, steering } },
});

// Deliver real-time server positions late, in order, with repeated gaps and bursts.
for (const latency of [0, .12, .24, .4]) {
  test(`held steering at ${latency * 1000} ms round trip stays continuous, then brakes before acknowledgement`, () => {
    const m = new LeaderMotion();
    const seq = m.steer(1, 0, 0);
    const dt = 1 / 60;
    let p = runner, u = runner, next = -12;
    const deltas = [];
    for (let frame = 1; frame <= 120; frame++) {
      const now = frame * dt;
      while ((next - .5) / TICK_HZ + latency + (next % 4 === 0 ? .045 : 0) <= now) {
        u = { ...runner, x: Math.max(next, 0) / TICK_HZ * speed };
        m.snapshot(u, snapshot(next, next > 0 ? seq : 0), now);
        next++;
      }
      if (frame % 3 === 0) assert.equal(m.steer(1, 0, now), seq);
      const q = m.frame(p, u, false, road, now, dt);
      deltas.push(q.x - p.x);
      p = q;
    }
    assert.ok(deltas[0] > 0, "first frame responds");
    const steady = deltas.slice(40).map(d => d / (dt * speed));
    assert.ok(Math.min(...steady) > .55 && Math.max(...steady) < 1.45,
      `frame speeds ranged from ${Math.min(...steady)} to ${Math.max(...steady)}`);
    assert.ok(Math.abs(p.x / speed - 2) < .16);
    const stop = m.steer(0, 0, 2);
    m.snapshot(u, snapshot(next, seq), 2 + dt);
    assert.deepEqual(m.frame(p, u, false, road, 2 + dt, dt), p);
    m.snapshot(u, snapshot(next + 1, stop, false), 2 + latency + dt);
    assert.equal(m.frame(p, u, false, road, 2.5, dt), null);
  });
}

test("a continuously turning joystick can move while prior angles are in flight", () => {
  const m = new LeaderMotion();
  let p = runner;
  for (let tick = 0; tick < 6; tick++) {
    const t = tick / TICK_HZ;
    m.snapshot(runner, snapshot(tick, 0), t);
    m.steer(Math.cos(t), Math.sin(t), t);
    p = m.frame(p, runner, false, road, t + 1 / TICK_HZ, 1 / TICK_HZ);
  }
  assert.ok(p.x > speed * .19 && p.y > 0);
});

test("a newer turn wins over a late route, with bounded motion during a stall", () => {
  const m = new LeaderMotion();
  const walk = m.walk(10, 0, 0);
  const dir = m.steer(0, 1, .05);
  m.snapshot({ ...runner, route: [{ x: 1, y: 0 }] }, snapshot(2, walk, false), .1);
  let p = m.frame(runner, runner, false, road, .1, .05);
  assert.ok(p.y > 0 && p.x === 0);
  m.snapshot(runner, snapshot(3, dir), .2);
  for (let i = 1; i <= 120; i++) p = m.frame(p, runner, false, road, .2 + i / 60, 1 / 60);
  assert.ok(p.y > 0 && p.y <= speed * .321);
  assert.ok(Math.abs(m.frame(p, runner, false, road, 3, .05).y - p.y) < .0001);
  m.reset();
  assert.equal(m.frame(p, runner, false, road, 3.1, .05), null);
});

test("click prediction follows server turns, respects walls and releases a finished route", () => {
  const m = new LeaderMotion();
  const seq = m.walk(10, 0, 0);
  const wall = x => x >= .5 ? "wall" : "road";
  const p = m.frame(runner, runner, false, wall, .1, .1);
  assert.ok(p.x < .5);
  const u = { ...runner, route: [{ x: 0, y: 1 }, { x: 2, y: 1 }] };
  m.snapshot(u, snapshot(1, seq, false), .15);
  const turn = m.frame(runner, u, false, road, .2, .2);
  assert.ok(turn.y > .7 && turn.x > 0);
  m.snapshot(runner, snapshot(2, seq, false), .25);
  assert.equal(m.frame(turn, runner, false, road, .3, .05), null);
});

test("remote playback interpolates skipped ticks, never rewinds or extrapolates, and resets on teleport", () => {
  const clock = new PlaybackClock(), track = new MovementTrack();
  let x = 0;
  const steps = [];
  for (let frame = 0; frame < 90; frame++) {
    if (frame % 4 === 0 && frame < 70) {
      clock.receive(frame / 2, frame / 60, false);
      track.add(frame / 2, { x: frame / 2, y: 1 });
    }
    const q = track.at(clock.step(1 / 60));
    steps.push(q.x - x);
    assert.ok(q.x >= x && q.x <= Math.min(34, frame / 2));
    x = q.x;
  }
  assert.ok(steps.slice(15, 70).every(step => step > .35 && step < .65));
  assert.equal(x, 34);
  clock.receive(100, 2, true);
  track.add(100, { x: -42, y: 0 });
  assert.equal(track.at(clock.step(.016)).x, -42);
});
