import assert from "node:assert/strict";
import test from "node:test";
import { GameWorld } from "../src/game.ts";
import { randomRecruitProfile } from "../src/names.ts";
import { STREET_CONTACTS } from "../src/street.ts";
import { WEAPONS, ARMORS, RECRUITS, SAFE_Y_MAX, TICK_HZ, TRADES, crewPortrait, crewRank } from "@loose-cannon/shared";

test("random street profiles split evenly without enforcing a posse quota", () => {
  const profiles = Array.from({length:100}, (_, i) => randomRecruitProfile(() => i / 100));
  assert.equal(profiles.filter(p => p.gender === "female").length, 50);
  assert.equal(profiles.filter(p => p.gender === "male").length, 50);
});

function fixture(world = new GameWorld("orders", false), name = "Lou") {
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

test("boss style is cosmetic, visible to nearby players and survives a wipe",()=>{
  const {world,boss,hand,p,send,snapshot}=fixture();
  const observer=fixture(world,"May");
  const before=[p.cash,boss.health,boss.armor,boss.weapon,hand.portrait];
  const look={face:"goon-f-01",outfit:"goon-m-06",build:"Lean",coat:"Jade",pants:"Ink"};
  send({type:"settings.look",look:{...look,health:800,weapon:"tommy"},unitId:hand.id});
  assert.deepEqual(boss.look,look);
  assert.equal(boss.gender,"female");
  assert.equal(boss.portrait,look.face);
  assert.deepEqual(observer.snapshot().units.find(u=>u.id===boss.id).look,look);
  assert.deepEqual([p.cash,boss.health,boss.armor,boss.weapon,hand.portrait],before);
  assert.equal(hand.look,undefined);
  world.killUnit(hand,"ai_dogs");
  world.killUnit(boss,"ai_dogs");
  for(let i=0;i<4*TICK_HZ;i++)world.step(1/TICK_HZ);
  assert.deepEqual(snapshot().units.find(u=>u.id===boss.id).look,look);
});

test("boss style rejects unknown assets, invalid dyes and rapid changes",()=>{
  const {boss,send}=fixture();
  const valid={face:"goon-m-06",outfit:"goon-f-08",build:"Power",coat:"Violet",pants:"Cream"};
  for(const look of [null,{}, {...valid,face:"../fake"},{...valid,build:5},{...valid,outfit:"rita"},
    {...valid,coat:"__proto__"},{...valid,pants:["Rose"]}]) {
    send({type:"settings.look",look});
    assert.equal(boss.look,undefined);
  }
  send({type:"settings.look",look:valid});
  send({type:"settings.look",look:{...valid,face:"goon-f-01"}});
  assert.deepEqual(boss.look,valid);
});

test("beta armory provisions only the boss, including after a wipe", () => {
  const { world, boss, hand, send } = fixture(new GameWorld("armory", true));
  function fullKit() {
    assert.deepEqual(boss.ownedWeapons, new Set(Object.keys(WEAPONS)));
    assert.deepEqual(boss.ownedArmors, new Set(Object.keys(ARMORS)));
    for (const w of Object.values(WEAPONS)) if (w.maxAmmo) assert.equal(boss.weaponAmmo.get(w.id), w.maxAmmo);
  }
  fullKit();
  assert.ok(!hand.ownedWeapons.has("flamethrower"));
  send({ type:"posse.setWeapon", unitId:boss.id, weaponId:"flamethrower" });
  assert.equal(boss.weapon,"flamethrower");
  world.killUnit(hand, "ai_dogs");
  world.killUnit(boss, "ai_dogs");
  assert.ok(!boss.alive);
  for (let i=0;i<4*TICK_HZ;i++) world.step(1/TICK_HZ);
  assert.ok(boss.alive);
  fullKit();
});

test("fuel refreshes one burn, delayed damage counts once and cannot execute a downed boss", t => {
  const { world, boss, start } = fixture(new GameWorld("burn", true));
  const enemy = start();
  t.mock.method(Math,"random",()=>.24);
  boss.weapon = "flamethrower";
  boss.x = enemy.x - .6;
  boss.y = enemy.y;
  enemy.health = 200;
  boss.fireCd = 0;
  world.resolveShot(boss,enemy);
  assert.ok(enemy.burn);
  const first = enemy.burn.next;
  world.tick++;
  boss.fireCd = 0;
  world.resolveShot(boss,enemy);
  assert.equal(enemy.burn.next,first);
  assert.equal(boss.weaponAmmo.get("flamethrower"),48);
  const hp = enemy.health;
  world.tick = first;
  world.updateBurn(enemy);
  assert.equal(enemy.health,hp-5);
  world.tick += TICK_HZ/2;
  enemy.health = 3;
  boss.weapon = "pistol";
  world.updateBurn(enemy);
  assert.ok(!enemy.alive || enemy.incapacitated);
  assert.ok(!enemy.burn);
  assert.equal(boss.takedowns,1);
  const death=world.combatFx.get(enemy.buildingId).find(f=>f.kind==="death");
  assert.equal(death.weapon,"flamethrower");
  assert.equal(death.burnVictim.id,enemy.id);
});

test("only lethal fire gets a burn death, never a downed boss or a victim holding a flamethrower", t=>{
  const {world,boss}=fixture(new GameWorld("fire-finish",true));
  const [chief,first,second]=world.members(world.posses.get("ai_dogs"));
  t.mock.method(Math,"random",()=>.24);
  Object.assign(boss,{x:38.5,y:42.5,weapon:"flamethrower"});
  const shoot=target=>{
    Object.assign(target,{x:39.2,y:42.5,health:1});
    boss.fireCd=0;
    world.resolveShot(boss,target);
  };
  const deaths=()=>world.combatFx.get(null).filter(f=>f.kind==="death");
  shoot(chief);
  assert.ok(chief.incapacitated);
  assert.equal(deaths().length,0);
  shoot(first);
  assert.equal(deaths()[0].burnVictim.id,first.id);
  assert.match(deaths()[0].burnVictim.portrait,/^goon-/);
  second.weapon="flamethrower";
  boss.weapon="pistol";
  shoot(second);
  assert.equal(deaths()[1].weapon,"pistol");
  assert.ok(deaths().slice(1).every(f=>!f.burnVictim));
});

test("flame cone reaches gang members only in front, with cover and layer checks",t=>{
  const {world,boss}=fixture(new GameWorld("cone",true));
  const gang=world.posses.get("ai_dogs");
  const [target,other]=world.members(gang);
  Object.assign(boss,{x:38.5,y:42.5});
  Object.assign(target,{x:41.5,y:42.5});
  Object.assign(other,{x:40.5,y:44.5});
  const ignite=()=>world.igniteCone(boss,target,gang);
  assert.ok(ignite());
  assert.ok(!other.burn);
  other.y=42.8;
  other.buildingId="mi_elsewhere";
  assert.equal(ignite(),false);
  assert.ok(!other.burn);
  other.buildingId=null;
  const wall=t.mock.method(world,"isLosBlockingTile",()=>true);
  ignite();
  assert.ok(!other.burn);
  wall.mock.mockImplementation(()=>false);
  ignite();
  assert.ok(other.burn);
  assert.ok(!world.units.get("ped_valet").burn);
  boss.y=22;
  world.updateBurn(other);
  assert.ok(!other.burn);
});

function lootFeed({ world, p }) {
  const receipts = [];
  world.sessionForPosse(p.id).conn.send = msg => {
    if (msg.type === "notify" && msg.kind === "loot") receipts.push(msg);
  };
  return receipts;
}

/** Resolve a real gang wipe with a predictable street loadout. */
function haul({ world, p }, weapons, armors, gangId = "ai_dogs") {
  const gang = world.posses.get(gangId);
  for (const u of world.members(gang)) {
    u.ownedWeapons = new Set(["pipe", ...weapons]);
    u.ownedArmors = new Set(["none", ...armors]);
    world.killUnit(u, p.id);
  }
}

test("auto-upgrade validates the toggle and immediately checks each living hand's own gear and ammo", () => {
  const { world, p, boss, hand, send, snapshot } = fixture();
  const other = fixture(world, "Mickey");
  assert.equal(snapshot().you.autoUpgrade, true);
  send({ type: "posse.autoUpgrade", enabled: "false" });
  assert.equal(snapshot().you.autoUpgrade, true);
  send({ type: "posse.autoUpgrade", enabled: false, posseId: other.p.id });
  assert.equal(snapshot().you.autoUpgrade, false);
  assert.equal(other.snapshot().you.autoUpgrade, true);
  boss.ownedArmors.add("kevlar");
  hand.ownedArmors.add("leather");
  hand.weaponAmmo.set("tommy", 0);
  send({ type: "posse.autoUpgrade", enabled: true, weaponId: "minigun", armorId: "plate" });
  assert.deepEqual([boss.weapon, boss.armor], ["tommy", "kevlar"]);
  assert.deepEqual([hand.weapon, hand.armor], ["pistol", "leather"]);
  assert.equal(hand.weaponAmmo.get("tommy"), 0);
  assert.equal(other.boss.weapon, "pistol");
  assert.ok(!boss.ownedWeapons.has("minigun"));
  assert.equal(snapshot().you.autoUpgrade, true);
});

test("party loot honors independent preferences, equips the entire crew and counts each person once", () => {
  const a = fixture();
  const b = fixture(a.world, "Mickey");
  const first = lootFeed(a);
  const second = lootFeed(b);
  a.send({ type: "party.invite", targetName: "Mickey" });
  b.send({ type: "party.accept" });
  b.send({ type: "posse.autoUpgrade", enabled: false });
  b.send({ type: "posse.setWeapon", unitId: b.hand.id, weaponId: "pipe" });
  a.world.tryIncapacitateBoss(a.boss, "ai_dogs");
  haul(a, ["minigun", "switchblade"], ["plate", "leather"]);
  assert.ok(a.boss.incapacitated, "loot cannot restore health or revive a downed boss");
  for (const u of [a.boss, a.hand]) {
    assert.deepEqual([u.weapon, u.armor], ["minigun", "plate"]);
    assert.ok(u.weaponAmmo.get("minigun") > 0);
  }
  assert.equal(first[0].autoEquipped, 2);
  assert.equal(second[0].autoEquipped, undefined);
  assert.deepEqual([b.boss.weapon, b.hand.weapon, b.hand.armor], ["pistol", "pipe", "none"]);
  assert.ok(b.hand.ownedWeapons.has("minigun") && b.boss.ownedArmors.has("plate"));
  b.send({ type: "posse.setArmor", unitId: b.hand.id, armorId: "leather" });
  assert.equal(b.hand.armor, "leather");
  b.send({ type: "posse.autoUpgrade", enabled: true });
  assert.deepEqual([b.boss.weapon, b.hand.weapon, b.hand.armor], ["minigun", "minigun", "plate"]);
});

test("upgrade feedback spots a recruit's gains even if the boss already has better gear", () => {
  const crew = fixture();
  const { boss, hand } = crew;
  const receipts = lootFeed(crew);
  boss.weapon = "tommy";
  boss.ownedArmors.add("plate");
  boss.armor = "plate";
  hand.weaponAmmo.set("tommy", 0);
  haul(crew, ["uzi", "tommy"], ["leather"]);
  assert.deepEqual([boss.weapon, boss.armor], ["tommy", "plate"]);
  assert.deepEqual([hand.weapon, hand.armor], ["uzi", "leather"]);
  assert.equal(hand.weaponAmmo.get("tommy"), 0, "duplicates cannot refill an empty gun");
  assert.equal(receipts[0].autoEquipped, 1);
  assert.deepEqual(receipts[0].upgrades.map(u => u.id), ["uzi", "leather"]);
  boss.weapon = "pistol";
  haul(crew, [], ["leather"], "ai_neon");
  assert.equal(receipts[1].autoEquipped, 0);
  assert.equal(boss.weapon, "pistol", "an armor-only haul leaves manual weapon choice intact");
});

test("a crate find upgrades only its recipient, with manual mode and dry-fire fallback independent", t => {
  const a = fixture();
  const b = fixture();
  b.send({ type: "posse.autoUpgrade", enabled: false });
  t.mock.method(Math, "random", () => .25);
  for (const { boss, hand, send } of [a, b]) {
    boss.weaponAmmo.set("tommy", 0);
    Object.assign(boss, { x: 44, y: 28 });
    send({ type: "intent.interact" });
    assert.ok(boss.ownedWeapons.has("uzi"));
    assert.ok(!hand.ownedWeapons.has("uzi"));
    assert.equal(hand.weapon, "pistol");
  }
  assert.equal(a.boss.weapon, "uzi");
  assert.equal(b.boss.weapon, "pistol");
  b.send({ type: "posse.setWeapon", unitId: b.boss.id, weaponId: "tommy" });
  const target = b.start();
  b.world.resolveShot(b.boss, target);
  assert.equal(b.boss.weapon, "uzi");
  assert.equal(b.snapshot().you.autoUpgrade, false);
});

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

test("Quiet Quentin and every street recruit keep their greeting portrait when a crewmate has the same face", () => {
  const streets = new GameWorld().map.npcSpawns.filter(n => n.role === "thug");
  const tips = new Set();
  assert.ok(streets.some(n => n.name === "Quiet Quentin"));
  for (const {id, name} of streets) {
    const { world, p, boss, hand, send, snapshot } = fixture();
    const visitor = fixture(world, "June");
    const npc = world.units.get(id);
    boss.x = npc.x;
    boss.y = npc.y;
    const face = crewPortrait(id + name, npc.gender === "female");
    hand.portrait = face;
    send({type:"intent.interact", targetUnitId:id});
    const greeting = snapshot();
    const contact = STREET_CONTACTS[id];
    assert.equal(npc.gender, contact.gender);
    assert.ok(greeting.dialogue.text.includes(contact.intro), name);
    assert.equal(greeting.dialogue?.npcId, id);
    assert.ok(greeting.dialogue.choices.some(c => c.id === "hire_street"));
    send({type:"dialogue.choice", choiceId:"street_tip"});
    assert.equal(p.cash, greeting.you.cash - 25);
    assert.equal(p.rep, greeting.you.rep + 1);
    assert.ok(p.dialogue.text.includes(contact.tip), name);
    tips.add(p.dialogue.text);
    send({type:"dialogue.choice", choiceId:"bye"});
    send({type:"intent.interact", targetUnitId:id});
    send({type:"dialogue.choice", choiceId:"hire_street"});
    const joined = snapshot();
    assert.equal(joined.dialogue?.npcId, id);
    assert.equal(joined.dialogue.npcName, name);
    assert.ok(joined.dialogue.text.includes(contact.joined), name);
    assert.deepEqual(joined.dialogue.choices.map(c => c.id), ["bye"]);
    assert.ok(p.memberIds.includes(id));
    assert.equal(joined.units.find(u => u.id === id).portrait, face, name);
    assert.equal(greeting.units.find(u => u.id === id).portrait, face, name);
    assert.equal(visitor.snapshot().units.find(u => u.id === id).portrait, face, name);
    send({type:"dialogue.choice", choiceId:"bye"});
    assert.equal(snapshot().units.find(u => u.id === id).portrait, face, name);
    world.killUnit(npc, null);
    assert.equal(p.memorials[0].portrait, face, name);
  }
  assert.equal(tips.size, streets.length);
});

test("each named recruit signs once with her own portrait, stats, initial gear and trade", () => {
  for (const r of RECRUITS) {
    const { world, p, snapshot, send } = fixture();
    const cash = p.cash;
    const sign = () => send({ type:"posse.sign", recruit:r.id, fee:1, weapon:"minigun", armor:"plate" });
    assert.equal(snapshot().you.orders.canHire, true);
    sign();
    sign();
    const hired = world.units.get(p.selectedUnitId);
    assert.equal(p.memberIds.length, 3);
    assert.equal(p.cash, cash - r.fee);
    assert.deepEqual([hired.name, hired.portrait, hired.trade, hired.gender], [r.name, r.id, r.trade, "female"]);
    assert.deepEqual(hired.stats, r.stats);
    assert.equal(hired.health, r.stats.maxHealth);
    assert.deepEqual([hired.weapon, hired.armor], [r.weapon, r.armor]);
    assert.ok(hired.ownedWeapons.has(r.weapon) && hired.ownedArmors.has(r.armor));
    if (r.weapon !== "pistol") assert.ok(hired.weaponAmmo.get(r.weapon) > 0);
    assert.deepEqual(snapshot().you.orders.signed, [r.id]);
    world.killUnit(hired, null);
    world.purgeDeadGoons(p);
    sign();
    assert.equal(p.memorials[0].portrait, r.id);
    assert.equal(p.memberIds.length, 2);
    assert.equal(p.cash, cash - r.fee);
  }
});

test("the server enforces available cash, valid identity, safe timing and crew capacity", () => {
  const { p, send, snapshot, hand } = fixture();
  const sign = r => send({ type:"posse.sign", recruit:r.id });
  const cash = p.cash;
  sign({ id:"goon-f-01" });
  sign({ id:"__proto__" });
  assert.equal(p.cash, cash);
  p.cash = RECRUITS[0].fee - 1;
  sign(RECRUITS[0]);
  assert.equal(p.cash, RECRUITS[0].fee - 1);
  p.cash = cash;
  send({ type:"jobBoard.call" });
  sign(RECRUITS[0]);
  send({ type:"jobBoard.close" });
  const y = hand.y;
  hand.y = SAFE_Y_MAX;
  assert.equal(snapshot().you.orders.canHire, false);
  sign(RECRUITS[0]);
  hand.y = y;
  assert.equal(p.cash, cash);
  for (const r of RECRUITS) sign(r);
  assert.equal(p.memberIds.length, 5);
  assert.equal(snapshot().you.orders.canHire, false);
  assert.deepEqual(snapshot().you.orders.signed, RECRUITS.slice(0,3).map(r => r.id));
  assert.equal(p.cash, cash - RECRUITS.slice(0,3).reduce((sum,r) => sum + r.fee,0));
});
