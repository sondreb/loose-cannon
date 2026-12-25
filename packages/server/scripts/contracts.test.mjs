/** Real GameWorld contract progression; direct fixtures place crew and resolve lethal hits deterministically. */
import assert from "node:assert/strict";
import test from "node:test";
import { GameWorld } from "../src/game.ts";
import { CLUB_STATIONS, DANCERS, TWISTER, REGULARS, MAX_ACTIVE_GOONS, FLASH, TICK_HZ, MISSIONS, listMissionOffers, TRAFFIC, trafficX } from "@loose-cannon/shared";

function player(world = new GameWorld("contract-test"), name = "Contract Boss") {
  const messages = [];
  const joined = world.join(name, { characterId: null, send: (m) => messages.push(m) });
  assert.equal(joined.ok, true);
  const posse = world.posses.get(joined.posseId);
  posse.tutorialStep = null;
  const session = world.sessions.get(joined.characterId);
  return { world, posse, session, messages, send: (m) => world.handle(joined.characterId, m) };
}

function accept(p, missionId) {
  p.posse.jobBoard = { npcId: "rita", npcName: "Rita", title: "Jobs", offers: listMissionOffers({ completedIds: p.posse.completedMissions }) };
  p.send({ type: "jobBoard.accept", missionId, rewardCash: 999999, bonusCash: 999999, rank: "S" });
}

function crackStash(p) {
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = 44;
  lead.y = 28;
  p.send({ type: "intent.interact" });
}

function clearRaid(p) {
  const enemy = p.world.posses.get(p.posse.mission.enemyPosseId);
  for (const id of [...enemy.memberIds]) {
    const unit = p.world.units.get(id);
    if (unit?.alive) p.world.killUnit(unit, p.posse.id, p.session);
  }
}

function extractRaid(p) {
  const template = p.world.map.buildings.find((b) => b.id === p.posse.mission.templateBuildingId);
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = template.exitX + 0.5;
  lead.y = template.exitY + 0.5;
  p.send({ type: "intent.exit" });
}

const runtime = p => p.world.buildSnapshot(p.session).mission;
const press = (p, index, digit) => p.send({ type: "mission.vault", index, digit, cash: 999999 });

function standAtSafe(p) {
  const { x, y } = runtime(p).vault;
  Object.assign(p.world.leader(p.posse), { x, y });
}

test("Widows' Cut from Rita's call through two live fights, walking to the safe and collecting at the door", (t) => {
  const p = player();
  const cash = p.posse.cash;
  const boss = p.world.leader(p.posse);
  p.send({ type: "jobBoard.call" });
  const offer = p.posse.jobBoard.offers.find(o => o.id === "widows_cut");
  assert.equal(offer.vaultCash, 700);
  p.send({ type: "posse.setWeapon", unitId: boss.id, weaponId: "tommy" });
  p.send({ type: "jobBoard.accept", missionId: offer.id });
  const first = runtime(p);
  assert.equal(first.vault.stage, "guards");
  assert.equal(first.hintX, p.world.units.get(first.targetUnitId).x);
  t.mock.method(Math, "random", () => 0.24);
  const until = condition => {
    for (let i = 0; i < TICK_HZ * 12; i++) {
      if (condition()) return;
      p.world.step(1 / TICK_HZ);
    }
    assert.fail("expected raid transition");
  };
  for (let i = 0; i < 2 * TICK_HZ - 1; i++) p.world.step(1 / TICK_HZ);
  assert.ok(p.world.members(p.posse).every(u => u.health === u.stats.maxHealth), "room loading grace");
  assert.equal(runtime(p).vault.stage, "guards");
  until(() => runtime(p)?.vault.stage === "choice");
  const { x, y, code } = runtime(p).vault;
  p.send({ type: "intent.move", x, y });
  until(() => runtime(p).vault.near);
  code.forEach((digit, i) => press(p, i, digit));
  assert.equal(runtime(p).vault.stage, "alarm");
  assert.equal(runtime(p).vault.loud, false);
  assert.equal(p.world.posses.get(p.posse.mission.enemyPosseId).memberIds.length, 2);
  until(() => runtime(p)?.vault.stage === "secured");
  const { hintX, hintY } = runtime(p);
  assert.deepEqual([hintX, hintY], [51.5, 82.5]);
  assert.equal(p.posse.cash, cash, "neither wave drops loot before extraction");
  p.send({ type: "intent.move", x: hintX, y: hintY });
  until(() => Math.hypot(boss.x - hintX, boss.y - hintY) <= 2.5);
  p.send({ type: "intent.exit" });
  p.send({ type: "intent.exit" });
  assert.equal(p.posse.missionDebrief.vaultCash, 700);
  assert.equal(p.posse.missionDebrief.totalCash, 1260);
  assert.equal(p.posse.cash, cash + 1260);
  assert.equal(p.posse.rep, 4);
  assert.equal(p.posse.insideBuildingId, null);
});

test("Widows' Cut allows a partial code then safe extraction, and discounts the vault on replay", () => {
  const p = player();
  accept(p, "widows_cut");
  clearRaid(p);
  standAtSafe(p);
  press(p, 0, runtime(p).vault.code[0]);
  assert.equal(runtime(p).vault.entered, 1);
  extractRaid(p);
  assert.equal(p.posse.missionDebrief.totalCash, 560);
  assert.equal(p.posse.missionDebrief.vaultCash, undefined);
  p.send({ type: "jobBoard.call" });
  const offer = p.posse.jobBoard.offers.find(o => o.id === "widows_cut");
  assert.deepEqual([offer.rewardCash, offer.vaultCash, offer.rewardRep], [240, 420, 0]);
  p.send({ type: "jobBoard.accept", missionId: offer.id });
  clearRaid(p);
  standAtSafe(p);
  runtime(p).vault.code.forEach((digit, i) => press(p, i, digit));
  clearRaid(p);
  extractRaid(p);
  assert.equal(p.posse.missionDebrief.vaultCash, 420);
  assert.equal(p.posse.missionDebrief.totalCash, 756);
  assert.equal(p.posse.rep, 4);
});

test("Widows' keypad enforces combat, distance and sequence, then locks the exit for exactly one loud wave", () => {
  const p = player();
  const boss = p.world.leader(p.posse);
  const cash = p.posse.cash;
  accept(p, "widows_cut");
  const { code } = runtime(p).vault;
  standAtSafe(p);
  press(p, 0, code[0]);
  assert.equal(runtime(p).vault.entered, 0);
  p.world.tryIncapacitateBoss(boss, p.posse.mission.enemyPosseId);
  const hp = boss.health;
  clearRaid(p);
  assert.equal(boss.incapacitated, false, "surviving guards help the boss up after a clear");
  assert.equal(boss.health, hp);
  assert.equal(runtime(p).bonuses.find(b => b.id === "clean").eligible, false);
  boss.x -= 4;
  press(p, 0, code[0]);
  standAtSafe(p);
  for (const digit of ["2", 9, 0, 1.5, NaN]) press(p, 0, digit);
  press(p, 2, code[2]);
  assert.equal(runtime(p).vault.entered, 0);
  press(p, 0, code[0] % 3 + 1);
  const wave = p.posse.mission.enemyPosseId;
  assert.equal(runtime(p).vault.loud, true);
  assert.equal(runtime(p).objectives.find(o => !o.done).id, "cleanup");
  assert.equal(p.world.posses.get(wave).memberIds.length, 3);
  press(p, 0, code[0]);
  assert.equal(p.posse.mission.enemyPosseId, wave);
  extractRaid(p);
  assert.equal(runtime(p).phase, "active");
  p.send({ type: "mission.abandon" });
  assert.equal(p.world.posses.has(wave), false);
  assert.equal(p.posse.cash, cash);
  assert.equal(p.posse.missionDebrief, undefined);
});

test("Widows' co-op keypad counts concurrent taps once, survives a disconnect and never reopens a partner's payday", () => {
  const p = player();
  const q = player(p.world, "Funeral Director");
  const r = player(p.world, "Pall Bearer");
  for (const guest of [q, r]) {
    p.send({ type: "party.invite", targetName: guest.session.name });
    guest.send({ type: "party.accept" });
  }
  q.posse.completedMissions.push("widows_cut");
  accept(p, "widows_cut");
  clearRaid(p);
  extractRaid(r);
  assert.equal(r.posse.missionDebrief.totalCash, 560);
  for (const crew of [p, q]) standAtSafe(crew);
  const { code } = runtime(p).vault;
  assert.deepEqual(runtime(q).vault.code, code);
  press(p, 0, code[0]);
  press(q, 0, code[1] % 3 + 1);
  assert.equal(runtime(q).vault.entered, 1);
  press(q, 1, code[1]);
  press(p, 2, code[2]);
  const wave = q.posse.mission.enemyPosseId;
  assert.equal(p.posse.mission.enemyPosseId, wave);
  assert.equal(runtime(q).vault.loud, false);
  assert.equal(runtime(p).vault.cash, 700);
  assert.equal(runtime(q).vault.cash, 420);
  assert.equal(runtime(r), null);
  p.world.leave(p.session.characterId);
  assert.ok(p.world.posses.has(wave));
  clearRaid(q);
  extractRaid(q);
  assert.equal(p.world.posses.has(wave), false);
  assert.equal(q.posse.missionDebrief.totalCash, 756);
  assert.equal(r.posse.missionDebrief.totalCash, 560);
});

test("a wipe during the vault alarm loses the whole job and cleans up the second wave", () => {
  const p = player();
  p.posse.stashCash = 175;
  accept(p, "widows_cut");
  clearRaid(p);
  standAtSafe(p);
  runtime(p).vault.code.forEach((digit, index) => press(p, index, digit));
  const enemy = p.posse.mission.enemyPosseId;
  p.world.tryIncapacitateBoss(p.world.leader(p.posse), enemy);
  p.world.killUnit(p.world.goons(p.posse)[0], enemy);
  p.world.step(1 / TICK_HZ);
  assert.equal(runtime(p), null);
  assert.equal(p.posse.missionDebrief, undefined);
  assert.deepEqual(p.posse.completedMissions, []);
  assert.equal(p.posse.stashCash, 175);
  assert.equal(p.posse.cash, 0);
  assert.equal(p.world.posses.has(enemy), false);
  assert.ok(![...p.world.units.values()].some(u => u.posseId === enemy));
});

test("mission hints track the live outdoor boss and actual prop", () => {
  const p = player();
  accept(p, "collect_debt");
  const mark = p.world.units.get("ai_dogs_boss");
  mark.x += 2;
  mark.y += 1;
  const job = runtime(p);
  assert.deepEqual([job.targetUnitId, job.hintX, job.hintY], [mark.id, mark.x, mark.y]);
  p.send({ type: "mission.abandon" });
  accept(p, "smash_stash");
  const crate = p.world.map.props.find(v => v.id === "cr1");
  assert.deepEqual([runtime(p).hintX, runtime(p).hintY], [crate.x, crate.y]);
});

test("server awards clean, quick payday and ignores forged client rewards", () => {
  const p = player();
  assert.ok(listMissionOffers().every(offer => !("ending" in offer)));
  accept(p, "smash_stash");
  p.world.tick += 30 * TICK_HZ;
  const startCash = p.posse.cash;
  crackStash(p);
  assert.equal(p.posse.mission, null);
  const result = p.world.buildSnapshot(p.session).missionDebrief;
  assert.equal(result.rank, "S");
  assert.equal(result.elapsedSeconds, 30);
  assert.equal(result.baseCash, 280);
  assert.equal(result.bonusCash, 112);
  assert.equal(result.totalCash, 392);
  const payday = p.messages.find(m => m.type === "notify" && m.outcome === "complete");
  assert.ok(payday.body.includes(MISSIONS.smash_stash.ending));
  assert.equal(p.posse.rep, 2);
  assert.equal(p.posse.crateMarks, 1, "contract crates also feed the Pallet Pete fence loop");
  assert.ok(p.posse.cash >= startCash + 392 && p.posse.cash <= startCash + 431, "payday plus real crate loose change");
  const paid = p.posse.cash;
  p.world.tryCompleteMission(p.session, p.posse);
  assert.equal(p.posse.cash, paid, "duplicate completion cannot pay twice");
  accept(p, "smash_stash");
  assert.equal(p.posse.mission, null, "outdoor contract stays one-time");
});

test("optional deadline expires without failing the job or withholding base cash", () => {
  const p = player();
  accept(p, "smash_stash");
  p.world.tick += 151 * TICK_HZ;
  assert.equal(p.world.buildSnapshot(p.session).mission.bonuses[0].eligible, false);
  assert.equal(p.posse.mission.phase, "active");
  crackStash(p);
  assert.equal(p.posse.missionDebrief.rank, "A");
  assert.equal(p.posse.missionDebrief.totalCash, 336);
});

test("a downed boss permanently loses clean bonus even after healing", () => {
  const p = player();
  accept(p, "smash_stash");
  const boss = p.world.units.get(p.posse.leaderId);
  assert.equal(p.world.tryIncapacitateBoss(boss, "ai_dogs"), true);
  boss.incapacitated = false;
  boss.health = boss.stats.maxHealth;
  p.world.tick += 151 * TICK_HZ;
  crackStash(p);
  assert.equal(p.posse.missionDebrief.rank, "B");
  assert.equal(p.posse.missionDebrief.bonusCash, 0);
  assert.equal(p.posse.missionDebrief.totalCash, 280);
});

test("crew casualty survives corpse cleanup in bonus evaluation", () => {
  const p = player();
  accept(p, "smash_stash");
  const goonId = p.posse.memberIds.find((id) => id !== p.posse.leaderId);
  p.world.killUnit(p.world.units.get(goonId), "ai_dogs");
  crackStash(p);
  assert.equal(p.posse.missionDebrief.rank, "A");
  assert.equal(p.posse.missionDebrief.bonuses.find((b) => b.id === "clean").eligible, false);
});

test("private raids require clear, replay at reduced cash, preserve best rank and never farm rep", () => {
  const p = player();
  accept(p, "warehouse_raid");
  const firstLayer = p.posse.insideBuildingId;
  p.send({ type: "intent.exit" });
  assert.ok(p.posse.mission, "exit sealed while enemies live");
  clearRaid(p);
  extractRaid(p);
  assert.equal(p.posse.mission, null);
  assert.equal(p.posse.missionDebrief.totalCash, 630);
  assert.equal(p.posse.rep, 4);
  const offer = listMissionOffers({ completedIds: p.posse.completedMissions, bestRanks: p.posse.bestMissionRanks }).find((m) => m.id === "warehouse_raid");
  assert.equal(offer.replay, true);
  assert.equal(offer.rewardCash, 270);
  assert.equal(offer.rewardRep, 0);
  assert.equal(offer.bestRank, "S");
  accept(p, "warehouse_raid");
  assert.notEqual(p.posse.insideBuildingId, firstLayer);
  assert.equal(p.posse.mission.replay, true);
  p.world.tick += 181 * TICK_HZ;
  clearRaid(p);
  extractRaid(p);
  assert.equal(p.posse.missionDebrief.totalCash, 324);
  assert.equal(p.posse.missionDebrief.rank, "A");
  assert.equal(p.posse.bestMissionRanks.warehouse_raid, "S");
  assert.equal(p.posse.rep, 4);
});

test("abandoning awards no money, record or completed flag", () => {
  const p = player();
  const cash = p.posse.cash;
  accept(p, "warehouse_raid");
  p.send({ type: "mission.abandon" });
  assert.equal(p.posse.cash, cash);
  assert.equal(p.posse.missionDebrief, undefined);
  assert.deepEqual(p.posse.completedMissions, []);
  assert.equal(p.posse.insideBuildingId, null);
});

test("party members get their own replay terms and host rerun cannot destroy a partner's old instance", () => {
  const a = player();
  const b = player(a.world, "Contract Partner");
  b.posse.completedMissions.push("warehouse_raid");
  a.send({ type: "party.invite", targetName: "Contract Partner" });
  b.send({ type: "party.accept" });
  accept(a, "warehouse_raid");
  assert.equal(a.posse.insideBuildingId, b.posse.insideBuildingId);
  assert.equal(a.posse.mission.replay, false);
  assert.equal(b.posse.mission.replay, true);
  const oldLayer = b.posse.insideBuildingId;
  const oldEnemies = b.posse.mission.enemyPosseId;
  clearRaid(a);
  extractRaid(a);
  accept(a, "warehouse_raid");
  assert.notEqual(a.posse.insideBuildingId, oldLayer);
  assert.equal(b.posse.insideBuildingId, oldLayer);
  assert.ok(a.world.posses.has(oldEnemies), "old shared instance survives new host run");
  extractRaid(b);
  assert.equal(b.posse.missionDebrief.totalCash, 378);
  assert.equal(b.posse.rep, 0);
  assert.ok(a.posse.mission, "partner extraction cannot complete host's new run");
});

test("invalid catalog keys and absent board cannot accept a contract", () => {
  const p = player();
  p.send({ type: "jobBoard.accept", missionId: "warehouse_raid" });
  assert.equal(p.posse.mission, null);
  for (const id of ["toString", "__proto__", "missing"]) {
    assert.doesNotThrow(() => accept(p, id));
    assert.equal(p.posse.mission, null);
  }
});

test("direct exit intent cannot skip walking to the extraction door", () => {
  const p = player();
  accept(p, "warehouse_raid");
  clearRaid(p);
  const lead = p.world.units.get(p.posse.leaderId);
  const template = p.world.map.buildings.find((b) => b.id === p.posse.mission.templateBuildingId);
  lead.x = template.exitX + 5;
  lead.y = template.exitY + 5;
  const cash = p.posse.cash;
  p.send({ type: "intent.exit" });
  assert.ok(p.posse.mission);
  assert.equal(p.posse.cash, cash);
  extractRaid(p);
  assert.equal(p.posse.mission, null);
  assert.ok(p.posse.cash > cash);
});

test("party acceptance cannot replay another member's retired outdoor job", () => {
  const a = player();
  const b = player(a.world, "Contract Partner");
  b.posse.completedMissions.push("smash_stash");
  a.send({ type: "party.invite", targetName: "Contract Partner" });
  b.send({ type: "party.accept" });
  accept(a, "smash_stash");
  assert.ok(a.posse.mission);
  assert.equal(b.posse.mission, null);
  const cash = b.posse.cash;
  crackStash(a);
  assert.equal(b.posse.cash, cash);
  assert.equal(b.posse.rep, 0);
});

test("quick bonus uses the server tick deadline boundary, without a client clock", () => {
  for (const [ticks, expectedRank] of [[150 * TICK_HZ, "S"], [150 * TICK_HZ + 1, "A"]]) {
    const p = player();
    accept(p, "smash_stash");
    p.world.tick += ticks;
    crackStash(p);
    assert.equal(p.posse.missionDebrief.rank, expectedRank);
  }
});

test("E selects the nearby mission crate instead of a farther hydrant earlier in the map catalog", () => {
  const p = player();
  accept(p, "still_not_guns");
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = 58;
  lead.y = 50;
  p.send({ type: "intent.interact" });
  assert.equal(p.posse.mission, null);
  assert.equal(p.posse.missionDebrief.missionId, "still_not_guns");
  assert.equal(p.posse.crateMarks, 1);
  assert.equal(p.world.propReadyAt.has("h2"), false, "nearby hydrant is not accidentally hustled");
});

test("bodyguards protect a downed boss from further shots until the last guard falls", () => {
  const p = player();
  accept(p, "warehouse_raid");
  const boss = p.world.units.get(p.posse.leaderId);
  const enemy = p.world.posses.get(p.posse.mission.enemyPosseId);
  const shooter = p.world.units.get(enemy.leaderId);
  assert.equal(p.world.tryIncapacitateBoss(boss, enemy.id), true);
  const hp = boss.health;
  for (let i = 0; i < 20; i++) {
    shooter.fireCd = 0;
    p.world.resolveShot(shooter, boss);
  }
  assert.equal(boss.alive, true);
  assert.equal(boss.health, hp, "additional bullets cannot execute protected downed boss");
  assert.notEqual(p.world.pickBestFireTarget(shooter, p.posse.memberIds)?.id, boss.id);
  for (const id of [...p.posse.memberIds]) {
    if (id !== boss.id) p.world.killUnit(p.world.units.get(id), enemy.id);
  }
  assert.equal(boss.alive, false, "last bodyguard death still finishes the full wipe");
});

test("attack-move and AI command switch to standing guards after their boss is downed", () => {
  const p = player();
  accept(p, "warehouse_raid");
  const enemy = p.world.posses.get(p.posse.mission.enemyPosseId);
  const boss = p.world.units.get(enemy.leaderId);
  assert.equal(p.world.tryIncapacitateBoss(boss, p.posse.id), true);
  const shooter = p.world.units.get(p.posse.leaderId);
  const hp = boss.health;
  p.world.resolveShot(shooter, boss);
  assert.equal(boss.health, hp, "same downed protection applies to AI bosses");
  assert.notEqual(p.world.aiCommander(enemy).id, boss.id);
  // Inspect the targeting decision before damage: a lucky critical can otherwise
  // kill the new target in this same update and correctly clear attackTargetId.
  for (const id of p.posse.memberIds) p.world.units.get(id).fireCd = 1;
  p.posse.attackTargetId = boss.id;
  p.world.updateAttackOrders();
  const next = p.world.units.get(p.posse.attackTargetId);
  assert.ok(next && !next.incapacitated && next.posseId === enemy.id, "attack order must switch to a standing member of the same gang");
});

test("boss contracts require the marked boss, never an unrelated bodyguard", () => {
  const p = player();
  accept(p, "collect_debt");
  const gang = p.world.posses.get("ai_dogs");
  const guard = p.world.units.get(gang.memberIds.find((id) => id !== gang.leaderId));
  p.world.killUnit(guard, p.posse.id);
  assert.ok(p.posse.mission, "bodyguard kill cannot claim boss payday");
  assert.equal(p.posse.mission.targetUnitId, gang.leaderId);
  assert.equal(p.posse.rep, 0);
  assert.equal(p.world.units.get(gang.leaderId).alive, true);
  p.world.killUnit(p.world.units.get(gang.leaderId), p.posse.id);
  assert.equal(p.posse.mission, null);
  assert.equal(p.posse.missionDebrief.missionId, "collect_debt");
  assert.ok(p.posse.rep >= 5);
});

test("E at the taxi jacks it instead of opening the nearby fence NPC", () => {
  const p = player();
  atProp(p, "taxi1");
  p.send({ type: "intent.interact" });
  assert.equal(p.posse.ride.id, "taxi1");
  assert.equal(p.posse.hotWheels, 1);
  assert.equal(p.posse.dialogue, null);
});

function atProp(p, id) {
  const {x, y} = p.world.map.props.find(prop => prop.id === id);
  for (const u of p.world.members(p.posse)) Object.assign(u, {x, y});
  return p.world.leader(p.posse);
}

test("passing traffic uses realm time and rejects remote, fake and duplicate takeovers", () => {
  const p = player(), other = player(p.world, "Meter reader");
  const car = TRAFFIC[0], jack = {type:"intent.interact", propId:car.id, x:40, y:30};
  p.world.tick = TICK_HZ * 5;
  p.send(jack);
  assert.equal(p.posse.ride, undefined);
  for (const u of [...p.world.members(p.posse), ...p.world.members(other.posse)]) {
    Object.assign(u, {x:trafficX(car,p.world.tick), y:car.y});
  }
  p.send({...jack, propId:"traffic_cab_500"});
  assert.equal(p.posse.ride, undefined);
  p.send(jack);
  other.send(jack);
  assert.equal(p.posse.ride.id, car.id);
  assert.equal(other.posse.ride, undefined);
  assert.deepEqual(p.world.buildSnapshot(other.session).takenCars, [car.id]);
  p.world.tick = p.posse.ride.until;
  p.world.step(1/TICK_HZ);
  assert.equal(p.posse.ride, undefined);
  assert.deepEqual(p.world.buildSnapshot(other.session).takenCars, []);
});

test("a ride takes the whole crew, grants one title and leaves no duplicate car", () => {
  const p = player(), rival = player(p.world, "Fare dodger");
  const jack = { type:"intent.interact", propId:"taxi1" };
  p.send(jack);
  assert.equal(p.posse.hotWheels, 0, "out of range");
  const boss = atProp(p, "taxi1");
  const guard = p.world.goons(p.posse)[0];
  guard.x += 12;
  p.send(jack);
  assert.equal(p.posse.ride, undefined, "no distant crew teleport");
  atProp(p, "taxi1");
  atProp(rival, "taxi1");
  p.send(jack);
  rival.send(jack);
  assert.equal(rival.posse.hotWheels, 0);
  const snap = p.world.buildSnapshot(rival.session);
  assert.equal(snap.units.find(u => u.id === boss.id).ride.kind, "car");
  assert.equal(snap.props.find(prop => prop.id === "taxi1").readyIn, 90);
  p.send({ type:"intent.dir", dx:1, dy:0 });
  for (let i=0; i<6; i++) p.world.step(1/TICK_HZ);
  assert.ok(boss.x > 39.8);
  assert.equal(guard.x, boss.x);
  assert.equal(guard.y, boss.y);
  p.send({ type:"intent.park" });
  assert.equal(p.posse.ride, undefined);
  assert.equal(boss.moveMode, "idle");
  assert.equal(p.posse.hotWheels, 1);
});

test("road damage shares timers, has no loot and the bike returns when its timer runs out", () => {
  const p = player();
  const driver = atProp(p, "bike1");
  p.send({ type:"intent.interact", propId:"bike1" });
  assert.equal(p.posse.ride.kind, "motorcycle");
  const cash = p.posse.cash;
  for (const id of ["cone0", "h1"]) {
    atProp(p, id);
    p.send({ type:"intent.dir", dx:1, dy:0 });
    p.world.step(1/TICK_HZ);
    assert.ok(p.world.propReadyAt.get(id) > p.world.tick);
  }
  assert.equal(p.posse.cash, cash);
  p.world.tick = p.posse.ride.until - 1;
  p.world.step(1/TICK_HZ);
  assert.equal(p.posse.ride, undefined);
  assert.equal(driver.alive, true);
});

test("entering a building drops the ride and blocks forged outdoor prop actions", () => {
  const p = player();
  atProp(p, "cab_rex");
  p.send({ type:"intent.interact", propId:"cab_rex" });
  assert.ok(p.posse.ride);
  p.world.enterBuilding(p.posse, "bar_rusty", p.session);
  assert.equal(p.posse.ride, undefined);
  atProp(p, "taxi1");
  p.send({ type:"intent.interact", propId:"taxi1" });
  assert.equal(p.posse.hotWheels, 1);
});

test("an explicitly clicked NPC wins over a nearer prop, and E at the NPC still talks", () => {
  const p = player();
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = 38;
  lead.y = 20;
  p.send({ type: "intent.interact", targetUnitId: "npc_fence" });
  assert.equal(p.posse.hotWheels, 0);
  assert.equal(p.posse.dialogue?.npcId, "npc_fence");
  p.send({ type: "dialogue.close" });
  lead.x = 36;
  p.send({ type: "intent.interact" });
  assert.equal(p.posse.dialogue?.npcId, "npc_fence");
});

test("Tony remains interactable where his talk radius overlaps the garage exit", () => {
  const p = player();
  p.world.enterBuilding(p.posse, "garage");
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = 51;
  lead.y = 84.4;
  p.posse.hotWheels = 1;
  p.send({ type: "intent.interact" });
  assert.equal(p.posse.insideBuildingId, "garage");
  assert.ok(p.posse.dialogue?.choices.some((c) => c.id === "chop_car"));
  const cash = p.posse.cash;
  p.send({ type: "dialogue.choice", choiceId: "chop_car" });
  assert.equal(p.posse.hotWheels, 0);
  assert.ok(p.posse.cash > cash, "jacked title sells through Tony's real service");
  p.send({ type: "intent.exit" });
  assert.equal(p.posse.insideBuildingId, null, "explicit EXIT cannot be stolen by Tony");
});

test("E still leaves when the door is closer, while an explicit NPC click talks from the mat", () => {
  const p = player();
  p.world.enterBuilding(p.posse, "garage");
  const lead = p.world.units.get(p.posse.leaderId);
  lead.x = 51.5;
  lead.y = 83.4;
  p.send({ type: "intent.interact", targetUnitId: "npc_mech" });
  assert.equal(p.posse.dialogue?.npcId, "npc_mech");
  assert.equal(p.posse.insideBuildingId, "garage");
  p.send({ type: "dialogue.close" });
  p.send({ type: "intent.interact" });
  assert.equal(p.posse.insideBuildingId, null);
});

function rex(p, action) {
  p.send({ type: "shootout", action, wave: 3, pot: 999999, phase: "choice" });
  return p.world.buildSnapshot(p.session).shootout;
}

function openFire(p) {
  const enemies = p.world.posses.get(p.posse.shootout.enemyPosseId);
  p.send({ type: "intent.fire", targetId: enemies.leaderId });
  assert.equal(p.posse.shootout.phase, "fight");
  return enemies;
}

function clearWave(p) {
  const enemies = openFire(p);
  for (const id of enemies.memberIds) {
    const enemy = p.world.units.get(id);
    if (enemy.alive) p.world.killUnit(enemy, p.posse.id);
  }
  p.world.step(1 / TICK_HZ);
  assert.equal(p.world.posses.has(enemies.id), false);
  assert.equal(enemies.memberIds.some((id) => p.world.units.has(id)), false);
}

test("Rex waits for a real attack and isolates targeting, party invites and combat FX between screenings", () => {
  const p = player();
  const q = player(p.world, "Second showing");
  assert.deepEqual(rex(p, "start"), { phase: "ready", wave: 1, remaining: 1, pot: 100, nextPot: 350 });
  const layer = p.posse.insideBuildingId;
  q.send({ type: "party.invite", targetName: p.session.name });
  assert.equal(p.posse.pendingInvite, null);
  rex(q, "start");
  assert.notEqual(layer, q.posse.insideBuildingId);
  const targetId = p.world.posses.get(q.posse.shootout.enemyPosseId).leaderId;
  p.send({ type: "intent.fire", targetId });
  p.send({ type: "intent.exit" });
  p.send({ type: "intent.interact" });
  for (let i = 0; i < 3 * TICK_HZ; i++) p.world.step(1 / TICK_HZ);
  assert.equal(p.posse.insideBuildingId, layer);
  assert.equal(p.posse.shootout.phase, "ready");
  assert.equal(p.posse.attackTargetId, null);
  assert.ok(p.world.members(p.posse).every((u) => u.health === u.stats.maxHealth));
  assert.ok(!p.world.buildSnapshot(p.session).units.some((u) => u.id === targetId));
  const enemy = openFire(p);
  p.world.step(1 / TICK_HZ);
  assert.ok(p.messages.at(-1).data.fx.some((fx) => fx.kind === "shot"));
  assert.equal(q.messages.at(-1).data.fx, undefined);
  p.world.leave(p.session.characterId);
  assert.equal(p.world.posses.has(enemy.id), false);
  assert.equal(p.world.units.has(targetId), true, "the other screening is untouched");
});

test("Rex pays for a real starter crew fight once and returns everyone to their own street positions", (t) => {
  const p = player();
  p.posse.tutorialStep = "go_bar";
  p.session.wire = "drop";
  const cash = p.posse.cash;
  const positions = () => p.world.members(p.posse).map(({ x, y, buildingId }) => [x, y, buildingId]);
  const street = positions();
  rex(p, "start");
  assert.equal(p.world.buildSnapshot(p.session).tutorial, null);
  assert.equal(rex(p, "bank").phase, "ready");
  assert.equal(rex(p, "push").wave, 1);
  // Stable hit rolls, actual attack-move, AI, ammo consumption and kill handling.
  t.mock.method(Math, "random", () => 0.25);
  p.send({ type: "posse.setWeapon", unitId: p.posse.leaderId, weaponId: "tommy" });
  const boss = p.world.leader(p.posse);
  const rounds = boss.weaponAmmo.get("tommy");
  openFire(p);
  assert.equal(rex(p, "bank").phase, "fight");
  for (let i = 0; i < 8 * TICK_HZ && p.posse.shootout.phase === "fight"; i++) p.world.step(1 / TICK_HZ);
  assert.equal(p.posse.shootout.phase, "choice");
  assert.equal(p.posse.cash, cash, "no enemy loot before deciding");
  assert.ok(boss.weaponAmmo.get("tommy") < rounds);
  assert.equal(rex(p, "bank"), null);
  rex(p, "bank");
  assert.equal(p.posse.cash, cash + 100);
  assert.equal(p.posse.rep, 0);
  assert.deepEqual(positions(), street);
  assert.equal(p.world.buildSnapshot(p.session).tutorial.step, "go_bar");
  assert.equal(p.session.wire, "drop");
});

test("Rex carries wounds forward, clears downed on survival and auto-pays only the final pot", () => {
  const p = player();
  const cash = p.posse.cash;
  const boss = p.world.leader(p.posse);
  const gear = [...boss.ownedWeapons];
  rex(p, "start");
  assert.equal(p.world.tryIncapacitateBoss(boss, p.posse.shootout.enemyPosseId), true);
  const hp = boss.health;
  clearWave(p);
  assert.equal(boss.incapacitated, false);
  assert.equal(rex(p, "push").remaining, 2);
  assert.equal(rex(p, "push").wave, 2, "a repeated push cannot skip a wave");
  assert.equal(boss.health, hp);
  clearWave(p);
  assert.equal(p.posse.cash, cash);
  assert.deepEqual(rex(p, "push"), { wave: 3, phase: "ready", remaining: 3, pot: 900, nextPot: null });
  clearWave(p);
  assert.equal(rex(p, "bank"), null);
  assert.equal(p.posse.cash, cash + 900);
  assert.deepEqual([...boss.ownedWeapons], gear);
  assert.equal(p.posse.insideBuildingId, null);
});

test("Rex quit forfeits the take, wipes strip carried gear and respawn at the Crash Pad", () => {
  const p = player();
  const cash = p.posse.cash;
  p.posse.stashCash = 250;
  rex(p, "start");
  clearWave(p);
  rex(p, "push");
  const enemies = openFire(p);
  const boss = p.world.leader(p.posse);
  p.world.tryIncapacitateBoss(boss, enemies.id);
  rex(p, "quit");
  assert.equal(boss.incapacitated, false);
  assert.equal(p.posse.cash, cash);
  assert.equal(p.world.posses.has(enemies.id), false);
  rex(p, "start");
  const replay = openFire(p);
  assert.notEqual(replay.insideBuildingId, enemies.insideBuildingId);
  p.world.tryIncapacitateBoss(boss, replay.id);
  p.world.killUnit(p.world.goons(p.posse)[0], replay.id);
  p.world.step(1 / TICK_HZ);
  assert.equal(boss.alive, false);
  assert.equal(p.world.posses.has(replay.id), false);
  assert.equal(rex(p, "bank"), null);
  assert.equal(p.posse.cash, 0);
  assert.equal(p.posse.stashCash, 250);
  assert.equal(p.posse.memorials.length, 1);
  assert.deepEqual([...boss.ownedWeapons], ["pipe"]);
  for (let i = 0; i < 4 * TICK_HZ; i++) p.world.step(1 / TICK_HZ);
  assert.equal(p.posse.insideBuildingId, "safehouse");
  assert.equal(boss.alive, true);
});

test("Rex entry cannot escape a war zone, combat, interior, party or existing contract", () => {
  const p = player();
  const q = player(p.world, "Crewmate");
  const boss = p.world.leader(p.posse);
  const y = boss.y;
  boss.y = 50;
  assert.equal(rex(p, "start"), null);
  boss.y = y;
  p.posse.hostile = true;
  p.posse.combatUntil = p.world.tick + TICK_HZ;
  assert.equal(rex(p, "start"), null);
  p.posse.combatUntil = 0;
  p.world.enterBuilding(p.posse, "bar_rusty");
  assert.equal(rex(p, "start"), null);
  p.world.enterBuilding(p.posse, null);
  p.send({ type: "party.invite", targetName: q.session.name });
  q.send({ type: "party.accept" });
  assert.equal(rex(p, "start"), null);
  q.send({ type: "party.leave" });
  accept(p, "smash_stash");
  assert.equal(rex(p, "start"), null);
  assert.equal(p.posse.mission.defId, "smash_stash");
});

test("Neon Crossfire keeps the pawn shop private and pays after extracting", () => {
  const p=player(), w=p.world;
  accept(p,"neon_crossfire");
  const m=p.posse.mission, room=w.map.buildings.find(b=>b.id===m.templateBuildingId);
  assert.equal(room.id,"shop_pawn");
  const sharks=w.posses.get(m.enemyPosseId);
  assert.equal(sharks.name,"Loan Sharks");
  assert.equal(w.members(sharks).length,3);
  assert.equal(new Set(w.members(sharks).map(u=>u.portrait)).size,3);
  for (const u of [...w.members(p.posse),...w.members(sharks)]) {
    assert.equal(u.buildingId,m.instanceLayerId);
    assert.ok(u.x>=room.ix0 && u.x<room.ix1+1 && u.y>=room.iy0 && u.y<room.iy1+1);
  }
  assert.equal(runtime(p).flashAim.count,3);
  clearRaid(p);
  assert.equal(runtime(p).phase,"extract");
  const cash=p.posse.cash;
  extractRaid(p);
  assert.equal(p.posse.missionDebrief.missionId,"neon_crossfire");
  assert.equal(p.posse.cash,cash+p.posse.missionDebrief.totalCash);
  assert.equal(p.posse.insideBuildingId,null);
});

test("one flash per party raid, actual blast positions, stun expiry and isolation", () => {
  const a = player();
  const b = player(a.world, "Other Hand");
  const c = player(a.world, "Outside");
  const w = a.world;
  a.send({type:"party.invite", targetName:b.session.name});
  b.send({type:"party.accept"});
  accept(a, "warehouse_raid");
  accept(c, "warehouse_raid");
  const aim = runtime(a).flashAim;
  assert.equal(aim.count,3);
  const throwAt = (p, targetId) => p.send({type:"mission.flash", targetId, radius:100, bonus:9000});
  throwAt(a, runtime(c).flashAim.targetId);
  throwAt(a, b.posse.leaderId);
  assert.ok(!runtime(a).flash);
  throwAt(b, aim.targetId);
  const f = runtime(a).flash;
  assert.equal(f.burstAt, w.tick + FLASH.fuse);
  const victims = w.members(w.posses.get(a.posse.mission.enemyPosseId));
  throwAt(a, victims[1].id);
  assert.deepEqual(runtime(a).flash, runtime(b).flash);
  assert.equal(runtime(a).flash.x, victims[0].x);
  assert.ok(!runtime(c).flash);
  victims[2].x -= 5;
  w.tick = f.burstAt - 1;
  w.resolveFlash(a.posse.mission);
  assert.equal(f.stunned, undefined);
  w.tick++;
  w.resolveFlash(a.posse.mission);
  assert.deepEqual(f.stunned, victims.slice(0,2).map(u => u.id));
  const guard = victims[1], boss = w.leader(b.posse);
  guard.weapon = "pistol";
  guard.x = boss.x + .7;
  guard.y = boss.y;
  w.resolveShot(guard,boss);
  assert.equal(guard.fireCd,0);
  w.tick += FLASH.duration;
  w.resolveShot(guard,boss);
  assert.ok(guard.fireCd > 0);
  throwAt(a, guard.id);
  assert.equal(runtime(a).flash.burstAt, f.burstAt);
  assert.equal(runtime(a).flash.earned, undefined);
});

test("Lights Out requires a stunned takedown after catching two, pays once on exit and resets", t => {
  t.mock.method(Math, "random", () => .1);
  const p = player(), w = p.world;
  for (const mode of ["pair","single","late"]) {
    accept(p, "warehouse_raid");
    assert.equal(runtime(p).flash, undefined);
    const guards = w.members(w.posses.get(p.posse.mission.enemyPosseId));
    const shooter = w.leader(p.posse);
    p.send({type:"mission.flash",targetId:guards[0].id});
    if (mode === "single") for (const u of guards.slice(1)) u.x -= 4;
    w.tick += FLASH.fuse;
    w.resolveFlash(p.posse.mission);
    if (mode === "late") w.tick += FLASH.duration;
    guards[0].health = 1;
    shooter.fireCd = 0;
    shooter.x = guards[0].x - 1;
    shooter.y = guards[0].y;
    w.resolveShot(shooter,guards[0],p.session);
    assert.ok(guards[0].incapacitated);
    const won = mode === "pair";
    assert.equal(!!runtime(p).flash.earned, won);
    clearRaid(p);
    runtime(p);
    const cash = p.posse.cash;
    extractRaid(p);
    const result = p.posse.missionDebrief;
    assert.equal(result.flashCash ?? 0, won ? FLASH.bonus : 0);
    assert.equal(p.posse.cash, cash + result.totalCash);
    assert.equal(result.bonusCash, result.bonuses.reduce((v,b)=>v+b.cash,won ? FLASH.bonus : 0));
    p.send({type:"intent.exit"});
    assert.equal(p.posse.cash, cash + result.totalCash);
  }
});

function meet(p,regular) {
  if (!p.posse.insideBuildingId) p.world.enterBuilding(p.posse,"club_neon",p.session);
  const boss=p.world.leader(p.posse), npc=p.world.units.get(regular.id);
  boss.x=npc.x; boss.y=npc.y;
  p.send({type:"intent.interact",targetUnitId:npc.id});
  assert.equal(p.posse.dialogue?.npcId,regular.id);
  return choiceId=>p.send({type:"dialogue.choice",choiceId});
}

test("all nine regulars can talk and share a drink, with three real signings",()=>{
  const p=player();
  assert.equal(REGULARS.length,9);
  for (const r of REGULARS) {
    const choose=meet(p,r), start=p.posse.cash;
    assert.ok(p.world.canWalk(TWISTER.x+r.x,TWISTER.y+r.y,"club_neon"));
    choose("guest_story");
    assert.ok(p.posse.dialogue.text.includes(r.story));
    choose("guest_sign");
    choose("hire_street");
    choose("guest_round");
    choose("guest_round");
    assert.equal(p.posse.cash,start-25);
    assert.ok(p.posse.dialogue.text.includes(r.toast));
    choose("guest_sign");
    const npc=p.world.units.get(r.id);
    if(r.trade) {
      assert.equal(p.posse.cash,start-175);
      assert.equal(npc.trade,r.trade);
      assert.equal(npc.portrait,r.portrait);
      assert.equal(npc.kind,"goon");
      assert.equal(npc.npcRole,undefined);
      assert.ok(p.posse.memberIds.includes(r.id));
    } else {
      assert.equal(npc.kind,"npc");
      assert.equal(p.posse.cash,start-25);
    }
  }
  assert.equal(p.posse.memberIds.length,5);
});

test("Twister keeps a shared wallet, checks distance, cash, capacity and contested recruits",()=>{
  const p=player(), q=player(p.world,"Runner");
  const mac=REGULARS[0];
  const play=meet(p,mac), other=meet(q,mac);
  const start=p.posse.cash;
  p.posse.cash=0;
  play("guest_round");
  assert.ok(!p.posse.dialogue.choices.some(c=>c.id==="guest_sign"));
  p.posse.cash=start;
  p.world.leader(p.posse).x+=6;
  play("guest_rob");
  assert.equal(p.posse.cash,start);
  assert.equal(p.posse.dialogue,null);
  meet(p,mac);
  play("guest_rob");
  const take=p.posse.cash-start;
  assert.ok(take>=30 && take<=90);
  assert.equal(p.posse.heat,8);
  play("guest_rob");
  assert.equal(p.posse.cash,start+take);
  other("guest_rob");
  assert.equal(q.posse.cash,start);
  assert.ok(!p.posse.dialogue.choices.some(c=>c.id==="guest_round"));
  p.world.tick+=90*TICK_HZ;
  meet(p,mac);
  play("guest_round");
  other("guest_round");
  const initial=p.posse.memberIds.slice();
  while(p.posse.memberIds.length<MAX_ACTIVE_GOONS+1) p.posse.memberIds.push("occupied");
  play("guest_sign");
  assert.equal(p.posse.cash,start+take-25);
  p.posse.memberIds=initial;
  play("guest_sign");
  other("guest_sign");
  assert.equal(q.posse.cash,start-25);
  assert.equal(q.posse.dialogue,null);
  assert.equal(p.world.units.get(mac.id).posseId,p.posse.id);
});

test("bar fight counters expire after one exchange, can be abandoned, and award rep only once",()=>{
  const p=player(), r=REGULARS[1], play=meet(p,r);
  const boss=p.world.leader(p.posse), foe=p.world.units.get(r.id);
  const before=[boss.health,foe.health,p.posse.cash];
  play("guest_fight");
  const stale=p.posse.dialogue.choices[0].id;
  p.send({type:"dialogue.close"});
  meet(p,r);
  play("guest_fight");
  assert.ok(!p.posse.dialogue.brawl);
  for(const win of [true,true,false]){
    p.world.tick+=31*TICK_HZ;
    meet(p,r);
    play("guest_fight");
    const d=p.posse.dialogue, f=d.brawl;
    play(stale);
    assert.equal(f.you+f.opponent,0);
    for(let i=0;i<3;i++){
      const counter={hook:"duck",jab:"parry",rush:"step"}[f.windup];
      const id=d.choices.find(c=>c.id.endsWith(counter)===win).id;
      play(id);play(id);
      assert.equal(f.you+f.opponent,i+1);
    }
    assert.equal(win?f.you:f.opponent,3);
    assert.equal(d.choices.length,0);
    assert.equal(p.posse.rep,1);
    assert.deepEqual([boss.health,foe.health,p.posse.cash],before);
  }
  assert.equal(p.posse.heat,16);
});

test("Twister stage keeps guests below the five artists and tips are personal", () => {
  const p=player(), q=player(p.world,"Other guest");
  for(const guest of [p,q]) p.world.enterBuilding(guest.posse,"club_neon",guest.session);
  const boss=p.world.leader(p.posse);
  const choice=choiceId=>p.send({type:"dialogue.choice",choiceId});
  assert.equal(DANCERS.length,5);
  for(const artist of DANCERS) {
    const targetUnitId="npc_dancer_"+artist.key;
    const dancer=p.world.units.get(targetUnitId);
    assert.ok(artist.age>=18);
    assert.equal(p.world.canWalk(dancer.x,dancer.y,"club_neon"),false);
    boss.x=Math.max(TWISTER.x+3.5,dancer.x);
    boss.y=Math.max(TWISTER.y+3.5,dancer.y);
    assert.equal(p.world.canWalk(boss.x,boss.y,"club_neon"),true);
    p.send({type:"intent.interact",targetUnitId});
    assert.equal(p.posse.dialogue.dancerKey,artist.key);
    assert.ok(p.posse.dialogue.text.includes(artist.intro));
    if (artist.key === "a") {
      choice("bye");
      p.posse.completedMissions.push("viper_nest");
      p.send({type:"intent.interact",targetUnitId});
      assert.ok(!p.posse.dialogue.text.includes(artist.intro));
    }
    const before=p.posse.cash;
    choice("story_dancer");
    assert.ok(p.posse.dialogue.text.includes(artist.story));
    choice("tip_dancer");choice("tip_dancer");choice("tip_dancer");
    assert.equal(p.posse.cash,before-170);
    assert.equal(p.posse.dialogue.revealStage,2);
    assert.equal(q.world.buildSnapshot(q.session).units.find(u=>u.id===targetUnitId).revealStage,0);
    choice("bye");
  }
});

test("club activities validate proximity, preserve bets and only pay a pot once", t => {
  const p=player(),q=player(p.world,"Guest");
  const boss=p.world.leader(p.posse);
  const [box,table]=CLUB_STATIONS;
  const choice=choiceId=>p.send({type:"dialogue.choice",choiceId});
  const use=station=>p.send({type:"intent.interact",propId:station.id});
  const visit=station=>{boss.x=station.x;boss.y=station.y;use(station);};
  use(table);
  assert.equal(p.posse.dialogue,null);
  for(const guest of [p,q]) p.world.enterBuilding(guest.posse,"club_neon",guest.session);
  use(box);
  assert.equal(p.posse.dialogue,null);
  visit(box);choice("action");choice("invalid");
  assert.equal(p.world.buildSnapshot(p.session).you.clubTrack,"action");
  assert.equal(p.world.buildSnapshot(q.session).you.clubTrack,"neon");
  choice("bye");
  visit(table);
  const cash=p.posse.cash;
  const random=t.mock.method(Math,"random",()=>.15);
  choice("deal");choice("deal");choice("take");
  assert.equal(p.posse.cash,cash-25);
  const first=p.posse.hand.card;
  choice("higher");
  assert.equal(p.posse.hand.wins,0,"tie replays");
  choice("bye");visit(table);
  assert.equal(p.posse.hand.card,first);
  boss.x-=5;
  random.mock.mockImplementation(()=>.9);
  choice("higher");
  assert.equal(p.posse.hand.wins,0,"cannot play remotely");
  boss.x+=5;choice("higher");choice("take");choice("take");choice("deal");
  assert.equal(p.posse.cash,cash+25);
  assert.equal(p.posse.hand,undefined);
});
