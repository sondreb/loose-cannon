// node --import tsx --test scripts/playtest/radio.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MISSIONS, TICK_HZ } from "@loose-cannon/shared";
import { GameWorld } from "../../packages/server/src/game.ts";
import { RadioDesk } from "../../packages/client/src/radioShow.ts";
import { VoiceBus } from "../../packages/client/src/voice.ts";

function fixture(world = new GameWorld("radio", false), name = "Lou") {
  const join = world.join(name, { characterId: null, send() {} });
  const posse = world.posses.get(join.posseId);
  const session = world.sessions.get(join.characterId);
  const snapshot = () => world.buildSnapshot(session);
  const desk = new RadioDesk();
  const send = m => world.handle(join.characterId, m);
  const accept = missionId => {
    send({ type: "jobBoard.call" });
    send({ type: "jobBoard.accept", missionId });
    assert.equal(posse.mission?.defId, missionId);
  };
  return { desk, world, posse, send, snapshot, accept };
}

test("a real payday airs once, the next unpaid job keeps the receipt and quotes the chosen caller", () => {
  const { desk, world, posse, send, snapshot, accept } = fixture();
  const listener = fixture(world, "Flo");
  assert.equal(desk.sync(snapshot()).title, "Open phones");
  accept("smash_stash");
  assert.equal(desk.sync(snapshot()), undefined);
  Object.assign(world.leader(posse), { x: 44, y: 28 });
  send({ type: "intent.interact" });
  const receipt = snapshot().missionDebrief;
  const cash = posse.cash;
  const first = desk.sync(snapshot());
  assert.equal(first.title, "Smash & Grab");
  assert.match(first.calls[0].text, /guns/);
  assert.match(first.calls[1].text, /boots/);
  desk.takeCall(first, 1);
  assert.equal(desk.sync(snapshot()), undefined);
  assert.equal(posse.cash, cash);
  accept("warehouse_raid");
  send({ type: "mission.abandon" });
  const next = desk.sync(snapshot());
  assert.equal(next.title, "Warehouse Wipe");
  assert.match(next.cuts[0].text, /Walked off/);
  assert.ok(next.cuts[1].text.includes(first.calls[1].text));
  assert.equal(desk.sync(snapshot()), undefined);
  assert.deepEqual(snapshot().missionDebrief, receipt);
  assert.equal(listener.snapshot().missionSetback, undefined);
  assert.equal(listener.snapshot().missionDebrief, null);
  assert.equal(listener.desk.sync(listener.snapshot()).title, "Open phones");
});

test("raid wipe gets a different lead, no payday, and a memorial", () => {
  const { desk, world, posse, snapshot, accept } = fixture();
  accept("warehouse_raid");
  const [boss, hand] = world.members(posse);
  const enemy = posse.mission.enemyPosseId;
  world.killUnit(hand, enemy);
  world.killUnit(boss, enemy);
  world.step(1 / TICK_HZ);
  assert.equal(snapshot().missionDebrief, null);
  const show = desk.sync(snapshot());
  assert.equal(show.title, "Warehouse Wipe");
  assert.match(show.cuts[0].text, /belly up/);
  assert.ok(show.cuts.find(c => c.drop === "chair").text.includes(hand.name));
});

test("crew, ads and dedications follow your own roster while archived lines stay intact", () => {
  const { desk, world, posse, send, snapshot } = fixture();
  const open = desk.sync(snapshot());
  const before = structuredClone(open);
  assert.match(open.calls[1].label, /Door guy/);
  const neighbor = fixture(world, "Stool Pigeon");
  neighbor.send({ type: "posse.sign", recruit: "goon-f-09" });
  assert.equal(desk.sync(snapshot()), undefined);
  send({ type: "posse.sign", recruit: "goon-f-10" });
  const newHire = desk.sync(snapshot());
  assert.match(newHire.calls[1].label, /baker/);
  assert.match(newHire.cuts.at(-1).label, /Six Bells/);
  const medic = world.members(posse).find(u => u.portrait === "goon-f-10");
  world.killUnit(medic, "ai_dogs");
  const dedication = desk.sync(snapshot());
  assert.ok(dedication.cuts.find(c => c.drop === "chair").text.includes(medic.name));
  assert.doesNotMatch(dedication.cuts.at(-1).text, /Inez/);
  assert.deepEqual(open, before);
});

test("every contract has conflicting lines, replays are distinct and tape storage is bounded", () => {
  const { snapshot, desk } = fixture();
  const s = snapshot();
  s.you.heat = 80;
  const leads = new Set();
  for (const job of Object.values(MISSIONS)) {
    s.missionDebrief = { id: job.id, missionId: job.id, rank: "S", elapsedSeconds: 14 };
    const show = desk.sync(s);
    assert.equal(show.title, job.title);
    assert.notEqual(show.calls[0].text, show.calls[1].text);
    assert.match(show.cuts.at(-1).label, /City Laundry/);
    leads.add(show.calls[0].text);
  }
  assert.equal(leads.size, Object.keys(MISSIONS).length);
  s.missionDebrief = { id: "raid-1", missionId: "widows_cut", vaultCash: 700 };
  assert.match(desk.sync(s).cuts[0].text, /safe/);
  s.missionDebrief = { id: "raid-2", missionId: "widows_cut", replay: true };
  assert.match(desk.sync(s).cuts[0].text, /again/);
  assert.equal(desk.tapes.length, 5);
});

test("every sponsor has a local recording and a matching caller, including reassignments and solo play", () => {
  const { desk, world, posse, send, snapshot } = fixture();
  const hand = world.goons(posse)[0];
  assert.equal(desk.sync(snapshot()).cuts.at(-1).drop, "heavy");
  send({ type: "posse.trade", unitId: hand.id, trade: "medic" });
  assert.equal(desk.sync(snapshot()).cuts.at(-1).drop, "medic");
  const callers = new Set();
  for (const [identity, spot] of Object.entries({
    heavy: "heavy", medic: "medic", gunner: "gunner", solo: "solo",
    "goon-f-09": "cab", "goon-f-10": "bells", "goon-f-11": "doyle", "goon-f-12": "books",
  })) {
    const s = snapshot();
    const recruit = s.units.find(u => u.id === hand.id);
    if (identity === "solo") recruit.alive = false;
    else if (identity.startsWith("goon-")) recruit.portrait = identity;
    else recruit.trade = identity;
    const tape = new RadioDesk().sync(s);
    assert.equal(tape.cuts.at(-1).drop, spot);
    callers.add(tape.calls[1].label);
  }
  assert.equal(callers.size, 8);
  for (const id of ["rat", "meter", "one", "two", "chair", "heavy", "medic", "gunner", "solo", "cab", "bells", "doyle", "books", "heat"]) {
    const wav = readFileSync(new URL(`../../packages/client/public/radio/${id}.wav`, import.meta.url));
    assert.equal(wav.toString("ascii", 8, 12), "WAVE");
    assert.equal(wav.readUInt32LE(4) + 8, wav.length);
  }
});

test("radio respects voice mute and neither interrupts nor stops gameplay voice", () => {
  const played = [];
  globalThis.Audio = class {
    constructor(src) { this.src = src; }
    async play() { played.push(this.src); }
    pause() { played.push("stop"); }
    addEventListener() {}
  };
  try {
    const bus = new VoiceBus();
    bus.playRadio("one");
    bus.play("crew");
    bus.playRadio("two");
    bus.stopRadio();
    assert.deepEqual(played, ["/radio/one.wav", "stop", "/voice/crew.mp3"]);
    bus.setMuted(true);
    bus.playRadio("heavy");
    assert.equal(played.length, 4);
  } finally { delete globalThis.Audio; }
});
