import assert from "node:assert/strict";
import test from "node:test";
import { GameWorld } from "../src/game.ts";
import { TICK_HZ, TRADES, crewRank } from "@loose-cannon/shared";

function fixture(world = new GameWorld("orders"), name = "Lou") {
  const joined = world.join(name, { characterId: null, send() {} });
  assert.ok(joined.ok);
  const p = world.posses.get(joined.posseId);
  const session = world.sessions.get(joined.characterId);
  const send = m => world.handle(joined.characterId, m);
  const snapshot = () => world.buildSnapshot(session);
  const [boss, hand] = world.members(p);
  const order = trade => send({ type:"posse.order", trade });
  const start = () => {
    send({ type:"shootout", action:"start" });
    return world.members(world.posses.get(p.shootout.enemyPosseId))[0];
  };
  return { world, p, boss, hand, send, snapshot, order, start };
}

test("only one's own living crew can switch jobs and order in a fight", () => {
  const { world, p, boss, hand, send, snapshot, order, start } = fixture();
  const other = fixture(world, "Mickey");
  assert.equal(boss.trade, "gunner");
  assert.equal(hand.trade, "heavy");
  assert.ok(!other.snapshot().units.find(u => u.id === hand.id).trade);
  const trade = (unitId, trade) => send({ type:"posse.trade", unitId, trade });
  trade(other.hand.id, "medic");
  assert.equal(other.hand.trade, "heavy");
  trade(hand.id, "__proto__");
  assert.equal(hand.trade, "heavy");
  trade(hand.id, "medic");
  assert.equal(hand.trade, "medic");
  order("gunner");
  assert.deepEqual(p.orders.readyAt, {});
  start();
  trade(hand.id, "heavy");
  assert.equal(hand.trade, "medic");
  assert.equal(snapshot().you.orders.canAssign, false);
  order("heavy");
  order("unknown");
  send({type:"jobBoard.call"});
  assert.equal(p.jobBoard, null);
  assert.deepEqual(p.orders.readyAt, {});
});

test("Vince sends the missing trade once, at server price and only to safe streets", () => {
  const { world, p, send, hand, snapshot, start } = fixture();
  const hire = () => send({type:"posse.hire", trade:"medic", cost:0, weapon:"tommy"});
  assert.equal(snapshot().you.orders.hire,"medic");
  p.cash = 199;
  hire();
  assert.equal(p.memberIds.length, 2);
  p.cash = 400;
  hire();
  hire();
  assert.equal(world.members(p)[2].trade, "medic");
  assert.equal(p.memberIds.length, 3);
  assert.equal(p.cash, 200);
  send({type:"posse.trade", unitId:hand.id, trade:"gunner"});
  assert.equal(snapshot().you.orders.hire, "heavy");
  start();
  send({type:"posse.hire", trade:"heavy"});
  assert.equal(p.cash, 200);
});

test("Blitz resets the opening shot, speeds up fire and shares a lock with Brace", t => {
  const { world, p, boss, hand, order, start } = fixture();
  const enemy = start();
  t.mock.method(Math, "random", () => .25);
  enemy.health = 999;
  boss.fireCd = 0;
  world.resolveShot(boss, enemy);
  const normal = boss.fireCd;
  assert.ok(normal > .08);
  order("gunner");
  assert.equal(boss.fireCd, .08);
  assert.ok(world.orderActive(p,"gunner"));
  order("heavy");
  assert.equal(p.orders.readyAt.heavy, undefined);
  boss.fireCd = 0;
  world.resolveShot(boss, enemy);
  assert.equal(boss.fireCd, normal / 1.5);
  world.tick = p.orders.lockUntil;
  const before = p.orders.readyAt.gunner;
  order("gunner");
  assert.equal(p.orders.readyAt.gunner, before);
  enemy.x = hand.x + .6;
  enemy.y = hand.y;
  const damage = () => {
    enemy.fireCd = 0;
    hand.health = 100;
    world.resolveShot(enemy, hand);
    return 100 - hand.health;
  };
  const full = damage();
  order("heavy");
  assert.ok(full > 2);
  assert.ok(Math.abs(damage() - full / 2) <= 1);
  world.tick += TRADES.heavy.duration * TICK_HZ;
  assert.ok(!world.orderActive(p,"heavy"));
  assert.equal(damage(), full);
});

test("a standing Medic can rescue a freshly downed boss once and cannot top up between rounds", () => {
  const { world, boss, p, hand, send, order, start, snapshot } = fixture();
  send({type:"posse.trade", unitId:hand.id, trade:"medic"});
  const enemy = start();
  hand.health = 1;
  p.hurtAt = world.tick;
  order("medic");
  assert.equal(hand.health, 1);
  p.shootout.phase = "fight";
  world.tryIncapacitateBoss(boss, enemy.posseId);
  const before = boss.health;
  assert.ok(boss.incapacitated);
  assert.ok(snapshot().you.orders.canPatch);
  order("medic");
  assert.equal(boss.health, before + 35);
  assert.equal(hand.health, 1);
  assert.equal(boss.incapacitated, false);
  world.tick += 2 * TICK_HZ;
  order("medic");
  assert.equal(hand.health, 1);
  world.tick += 23 * TICK_HZ;
  order("medic");
  assert.equal(hand.health, 1);
  assert.ok(!snapshot().you.orders.canPatch);
});

test("AI takedowns promote only the shooter and a downed boss cannot pay out again", t => {
  const { world, p, boss, hand, send } = fixture();
  send({type:"jobBoard.call"});
  send({type:"jobBoard.accept", missionId:"widows_cut"});
  const enemy = world.leader(world.posses.get(p.mission.enemyPosseId));
  t.mock.method(Math, "random", () => .25);
  boss.takedowns = 2;
  enemy.health = 1;
  boss.fireCd = 0;
  world.resolveShot(boss, enemy);
  assert.equal(boss.takedowns, 3);
  assert.equal(crewRank(boss.takedowns).power, 5);
  assert.equal(crewRank(8).power, 10);
  assert.ok(enemy.incapacitated);
  boss.fireCd = 0;
  world.resolveShot(boss, enemy);
  assert.equal(boss.takedowns, 3);
  assert.ok(!hand.takedowns);
});

test("manual steering survives auto-return fire", () => {
  const { world, p, boss, send, start } = fixture();
  const enemy = start();
  send({type:"intent.fire", targetId: enemy.id});
  assert.equal(p.shootout.phase,"fight");
  send({type:"intent.dir", dx:0, dy:1});
  world.step(1/TICK_HZ);
  assert.equal(boss.moveMode,"dir");
  assert.equal(p.attackTargetId,null);
});

test("one portrait follows a hand across observers, changed armor, recruitment and the memorial", () => {
  const { world, p, hand, send, snapshot } = fixture();
  const visitor = fixture(world, "June");
  const portrait = (snap, id) => snap().units.find(u => u.id === id)?.portrait;
  const first = portrait(snapshot, hand.id);
  assert.match(first, /^goon-[fm]-0[1-8]$/);
  assert.equal(portrait(visitor.snapshot, hand.id), first);
  hand.armor = "kevlar";
  send({type:"posse.hire",trade:"medic"});
  const crew = world.members(p);
  assert.equal(crew.length, 3);
  assert.equal(new Set(crew.map(u=>u.portrait)).size, 3);
  assert.equal(portrait(snapshot, hand.id), first);
  world.killUnit(hand, null);
  assert.equal(p.memorials[0].portrait, first);
  assert.equal(portrait(visitor.snapshot, crew[2].id), crew[2].portrait);
});
