import assert from "node:assert/strict";
import test from "node:test";
import { applySnapshotDelta, TICK_HZ } from "@loose-cannon/shared";
import { GameWorld } from "../src/game.ts";
import { SnapshotStream } from "../src/snapshotStream.ts";

const wire = data => JSON.parse(JSON.stringify(data));

function client(world, name) {
  const ws = { bufferedAmount: 0 };
  let frame, packet;
  const joined = world.join(name, {
    ws, stream: new SnapshotStream(),
    send(m) {
      if (m.type === "snapshot") frame = wire(m.data);
      else if (m.type === "snapshot.delta") frame = applySnapshotDelta(frame, wire(m.data));
      else return;
      packet = wire(m);
    },
  });
  assert.ok(joined.ok);
  const session = world.sessions.get(joined.characterId);
  const posse = world.posses.get(joined.posseId);
  const boss = world.units.get(posse.leaderId);
  return {
    session, posse, boss, ws, send: m => world.handle(joined.characterId, m),
    get frame() { return frame; }, get packet() { return packet; },
    compare() {
      const exact = wire(world.buildSnapshot(session));
      const actual = wire(frame);
      delete actual.floors;
      delete actual.blocked;
      delete actual.fx;
      // Only motion tuples round, always from an absolute coordinate.
      for (const [i, unit] of actual.units.entries()) {
        const other = exact.units[i];
        assert.ok(Math.hypot(unit.x - other.x, unit.y - other.y) < .00071);
        unit.x = other.x;
        unit.y = other.y;
      }
      assert.deepEqual(actual, exact);
    },
  };
}

test("ordered deltas match full snapshots through turns, roster changes, congestion and doors", () => {
  const w = new GameWorld("delta");
  const a = client(w, "Robin"), b = client(w, "June");
  const step = () => w.step(1 / TICK_HZ);
  step();
  const first = a.frame;
  assert.ok(first.floors.length && first.blocked.length);
  const initial = wire(first.units);
  a.send({ type: "intent.dir", dx: 1, dy: 0, seq: 10 });
  b.send({ type: "intent.move", x: 50, y: 33, seq: 1 });
  for (let i = 0; i < 8; i++) {
    if (i === 2) {
      a.posse.cash += 3;
      a.boss.stats.speed++;
      b.boss.weaponAmmo.set("shotgun", 7);
    }
    if (i === 3) a.send({ type: "intent.dir", dx: 0, dy: 1, seq: 11 });
    step();
    a.compare();
    b.compare();
    assert.equal(a.packet.type, "snapshot.delta");
    assert.equal(a.frame.floors, undefined);
    assert.ok(JSON.stringify(a.packet).length < 5000);
  }
  assert.deepEqual(first.units, initial);
  assert.throws(() => applySnapshotDelta(first, a.packet.data), /baseline/);
  a.ws.bufferedAmount = 100000;
  const held = a.frame;
  w.leave(b.session.characterId);
  step();
  assert.equal(a.frame, held);
  a.ws.bufferedAmount = 0;
  step();
  assert.equal(a.packet.data.base, held.tick);
  a.compare();
  const c = client(w, "Charlie");
  step();
  c.compare();
  a.compare();
  w.enterBuilding(a.posse, "bar_rusty", a.session);
  step();
  assert.equal(a.packet.type, "snapshot");
  assert.equal(a.frame.floors, undefined, "map revision has not changed");
  assert.ok(!a.frame.units.some(u => u.id === c.boss.id));
  assert.ok(!c.frame.units.some(u => u.id === a.boss.id));
  a.compare();
  c.compare();
  w.enterBuilding(a.posse, null, a.session);
  step();
  a.compare();
  c.compare();
  w.mapRevision++;
  step();
  assert.ok(a.frame.floors.length && c.frame.floors.length);
});

test("one-shot effects clear and optional fields can disappear from a delta", () => {
  const w = new GameWorld("events"), a = client(w, "Robin");
  const step = () => w.step(1 / TICK_HZ);
  step();
  a.posse.missionSetback = { tick: w.tick, outcome: "abandoned", missionId: "smash_stash" };
  w.pushCombatFx(a.boss, { x0: 40, x1: 41, y0: 30, y1: 30 });
  step();
  assert.equal(a.frame.fx.length, 1);
  assert.ok(a.frame.missionSetback);
  a.posse.missionSetback = undefined;
  step();
  assert.equal(a.frame.fx, undefined);
  assert.equal(a.frame.missionSetback, undefined);
  a.compare();
});

test("party and proximity history reach only the intended sockets", () => {
  const w = new GameWorld("chat");
  const a = client(w, "Robin"), b = client(w, "June"), c = client(w, "Charlie");
  a.send({ type: "party.invite", targetName: b.session.name });
  b.send({ type: "party.accept" });
  c.boss.x = 126;
  a.send({ type: "chat", text: "the heist", channel: "party" });
  a.send({ type: "chat", text: "nearby only" });
  w.step(1 / TICK_HZ);
  for (const p of [a, b, c]) {
    for (const phrase of ["the heist", "nearby only"]) {
      assert.equal(p.frame.recentChat.some(line => line.text.includes(phrase)), p !== c);
    }
    for (const unit of p.frame.units) {
      assert.equal(!!unit.ownedWeapons, unit.posseId === p.posse.id);
    }
    for (const gang of p.frame.posses) assert.equal(gang.cash !== undefined, gang.id === p.posse.id);
  }
});
