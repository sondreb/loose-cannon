/** The Dead Line exercises real server intents and the same map used by the client. */
import assert from "node:assert/strict";
import test from "node:test";
import { TICK_HZ, WIRE_REWARDS, wireStops } from "@loose-cannon/shared";
import { GameWorld } from "../src/game.ts";

function player(world = new GameWorld("wire-test"), name = "Receiver") {
  const messages = [];
  const joined = world.join(name, { characterId: null, send: (m) => {
    if (m.type === "notify") messages.push(m);
  } });
  assert.equal(joined.ok, true);
  const session = world.sessions.get(joined.characterId);
  const posse = world.posses.get(session.posseId);
  const boss = world.units.get(posse.leaderId);
  const send = (m) => world.handle(joined.characterId, m);
  const snapshot = () => world.buildSnapshot(session);
  function visit(id, walk = false) {
    const { x, y } = snapshot().props.find((prop) => prop.id === id);
    assert.ok(world.canWalk(x, y, null), `${id} needs a public approach`);
    if (walk) {
      send({ type: "map.ping", x, y });
      for (let i = 0; i < TICK_HZ * 40 && Math.hypot(boss.x - x, boss.y - y) > 1; i++) {
        world.step(1 / TICK_HZ);
        assert.ok(boss.y < 38, "the safe ending must stay in the safe zone");
      }
    } else {
      Object.assign(boss, { x, y });
    }
    send({ type: "intent.interact" });
  }
  const choose = (choiceId) => send({ type: "dialogue.choice", choiceId, cash: 99999, rep: 99 });
  return { world, session, posse, boss, messages, snapshot, visit, choose };
}

function takeTape(p) {
  for (const id of ["wire_start", "wire_motel"]) {
    p.visit(id);
    assert.equal(p.snapshot().dialogue.npcId, id);
    p.choose(id);
  }
  assert.deepEqual(wireStops(p.snapshot().you.wire).map((s) => s.id), ["wire_mail", "wire_pier"]);
}

test("walk the safe branch from spawn with map orders, ask both questions and free June", () => {
  const p = player();
  const { cash, rep } = p.snapshot().you;
  for (const id of ["wire_start", "wire_motel", "wire_mail"]) {
    const stage = p.snapshot().you.wire;
    assert.equal(wireStops(stage)[0].id, id);
    p.visit(id, true);
    const dialogue = p.snapshot().dialogue;
    assert.equal(dialogue?.npcId, id);
    p.choose("wire_ask");
    assert.equal(p.snapshot().you.wire, stage);
    const answer = p.snapshot().dialogue;
    assert.notEqual(answer.text, dialogue.text);
    assert.ok(!answer.choices.some(c => c.id === "wire_ask"));
    if (id === "wire_motel") {
      for (const { cash } of Object.values(WIRE_REWARDS)) assert.ok(answer.text.includes("$" + cash));
    }
    p.choose(id);
    assert.equal(p.snapshot().dialogue, null);
  }
  const result = p.snapshot().you;
  assert.equal(result.wire, "mail");
  assert.deepEqual(wireStops(result.wire), []);
  assert.equal(result.cash, cash + 350);
  assert.equal(result.rep, rep + 4);
  assert.equal(result.heat, 0);
  assert.equal(p.messages.at(-1).outcome, "complete");
});

test("sell out June once, even with repeated packets or a visit to the other drop", () => {
  const p = player();
  const { cash, rep } = p.snapshot().you;
  takeTape(p);
  p.visit("wire_mail");
  p.choose("wire_pier");
  assert.equal(p.snapshot().you.wire, "drop");
  p.choose("bye");
  p.visit("wire_pier");
  p.choose("wire_ask");
  assert.equal(p.snapshot().you.wire, "drop");
  assert.ok(!p.snapshot().dialogue.choices.some(c => c.id === "wire_ask"));
  p.choose("wire_pier");
  p.choose("wire_pier");
  for (const id of ["wire_mail", "wire_start", "wire_pier"]) {
    p.visit(id);
    assert.equal(p.snapshot().dialogue, null);
    p.choose(id);
  }
  const result = p.snapshot().you;
  assert.equal(result.wire, "pier");
  assert.equal(result.cash, cash + 900);
  assert.equal(result.rep, rep + 1);
  assert.equal(result.heat, 18);
  assert.equal(result.crateMarks, 0, "the tape cannot double as a hustle");
  assert.equal(p.messages.filter((m) => m.outcome === "complete").length, 1);
});

test("reject out-of-order, stale, indoor, incapacitated and forged dialogue actions", () => {
  const p = player();
  const { cash } = p.snapshot().you;
  p.visit("wire_pier");
  p.choose("wire_pier");
  assert.equal(p.snapshot().you.wire, "ringing");
  p.visit("wire_start");
  p.choose("jobs");
  assert.equal(p.snapshot().jobBoard, null);
  p.choose("bye");
  takeTape(p);
  p.visit("wire_mail");
  p.boss.x -= 4;
  p.choose("wire_mail");
  p.visit("wire_mail");
  p.posse.insideBuildingId = "bar_rusty";
  p.choose("wire_mail");
  p.posse.insideBuildingId = null;
  p.visit("wire_pier");
  p.boss.incapacitated = true;
  p.choose("wire_pier");
  assert.equal(p.snapshot().you.wire, "drop");
  assert.equal(p.snapshot().you.cash, cash);
});

test("same-realm crews can take the same tape independently and reattaching preserves the session", () => {
  const a = player();
  const b = player(a.world, "Other Receiver");
  takeTape(a);
  assert.equal(b.snapshot().you.wire, "ringing");
  takeTape(b);
  a.session.conn = null;
  const joined = a.world.join(a.session.name, { characterId: null, send: () => {} });
  assert.equal(joined.characterId, a.session.characterId);
  assert.equal(a.snapshot().you.wire, "drop");
  a.visit("wire_mail");
  a.choose("wire_mail");
  assert.equal(b.snapshot().you.wire, "drop");
  b.visit("wire_mail");
  b.choose("wire_mail");
  assert.equal(a.snapshot().you.wire, "mail");
  assert.equal(b.snapshot().you.wire, "mail");
});
