/** City navigation regressions. Run with node --import tsx --test packages/server/scripts/city.test.mjs. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  MARLOWE, DAYDREAM, DECK_ACTS, DISTRICTS, QUAY_X, SAFE_Y_MAX, TICK_HZ, CITY_BLOCKS, VENUES, VENUE_SEARCH,
  crewTravelSpeed, districtAt, moveSpeedTilesPerSec, nearestWalkableTile,
} from "@loose-cannon/shared";
import { GameWorld } from "../src/game.ts";

test("every safe street building has a walkable entrance and a working return door",()=>{
  const {world,boss,posse,send}=player();
  const doors=world.map.buildings.filter(b=>b.doorY<SAFE_Y_MAX);
  for(const block of CITY_BLOCKS.filter(b=>b.y<SAFE_Y_MAX)){
    assert.ok(doors.some(b=>b.ex0===block.x && b.ey0===block.y),block.name);
  }
  const walk=(type,x,y)=>{
    send({type,x,y});
    for(let i=0;i<60*TICK_HZ;i++){
      if(Math.hypot(boss.x-x,boss.y-y)<.55)return;
      world.step(1/TICK_HZ);
    }
    assert.fail("Stranded in "+posse.insideBuildingId+" at "+boss.x+","+boss.y+" going to "+x+","+y);
  };
  for(const b of doors){
    walk("map.ping",b.exteriorSpawnX+.5,b.exteriorSpawnY+.5);
    send({type:"intent.interact"});
    assert.equal(posse.insideBuildingId,b.id,b.name);
    assert.ok(world.unitInSafeZone(boss));
    if(b.id===DAYDREAM.id){
      const cash=posse.cash;
      for(const a of DECK_ACTS){
        const act=world.units.get("deck_"+a.key);
        walk("intent.move",act.x,act.y+1);
        send({type:"intent.interact",targetUnitId:act.id});
        assert.equal(posse.dialogue?.text,a.intro);
        send({type:"dialogue.choice",choiceId:"tip_dancer"});
        assert.equal(posse.cash,cash);
        send({type:"dialogue.choice",choiceId:"deck_story"});
        assert.equal(posse.dialogue?.text,a.story);
        send({type:"dialogue.close"});
      }
    } else if(b.kind==="venue"){
      const clerk=world.units.get("clerk_"+b.id);
      walk("intent.move",clerk.x,clerk.y+1);
      send({type:"intent.interact",targetUnitId:clerk.id});
      assert.equal(posse.dialogue?.npcId,clerk.id);
      send({type:"dialogue.close"});
      walk("intent.move",VENUE_SEARCH.x,VENUE_SEARCH.y);
      send({type:"intent.interact",propId:VENUE_SEARCH.id});
      assert.equal(posse.dialogue?.npcId,VENUE_SEARCH.id);
      send({type:"dialogue.close"});
    }
    walk("intent.move",b.exitX+.5,b.exitY+.5);
    send({type:"intent.exit"});
    assert.equal(posse.insideBuildingId,null,b.name);
    assert.ok(Math.hypot(boss.x-b.exteriorSpawnX,boss.y-b.exteriorSpawnY)<1);
  }
});

test("Last Resort checks the offer, proximity and funds, then isolates the suite and charges once",()=>{
  const {world,boss,posse,send}=player();
  const stranger=world.join("Clive",{characterId:null,send(){}});
  const other=world.posses.get(stranger.posseId);
  const lobby=()=>world.buildSnapshot(world.sessions.get(stranger.characterId));
  const guest=world.units.get(MARLOWE.id);
  const talk=()=>send({type:"intent.interact",targetUnitId:guest.id});
  const hire=()=>send({type:"dialogue.choice",choiceId:"hire"});
  world.enterBuilding(other,MARLOWE.hotel);
  world.enterBuilding(posse,MARLOWE.hotel);
  const approach=()=>Object.assign(boss,{x:guest.x-1,y:guest.y});
  const cash=posse.cash;
  hire();
  assert.equal(posse.cash,cash);
  approach();talk();
  boss.x-=5;hire();
  assert.equal(posse.cash,cash);
  approach();
  posse.cash=MARLOWE.price-1;hire();
  assert.equal(posse.cash,MARLOWE.price-1);
  assert.equal(posse.insideBuildingId,MARLOWE.hotel);
  send({type:"dialogue.close"});
  posse.cash=cash;talk();
  send({type:"dialogue.choice",choiceId:"about"});
  hire();hire();talk();
  assert.equal(posse.cash,cash-MARLOWE.price);
  assert.ok(posse.dialogue.room12);
  assert.ok(world.unitInSafeZone(boss));
  assert.ok(!lobby().units.some(u=>u.posseId===posse.id));
  assert.equal(lobby().dialogue,null);
  send({type:"dialogue.close"});
  assert.equal(posse.insideBuildingId,MARLOWE.hotel);
  assert.equal(posse.dialogue,null);
  assert.ok(lobby().units.some(u=>u.id===boss.id));
});

test("City Hall pays once, choices respect distance, and the five businesses deliver their services",t=>{
  const {world,boss,posse,send}=player();
  const choice=choiceId=>send({type:"dialogue.choice",choiceId});
  const close=()=>send({type:"dialogue.close"});
  const answers={rex_lobby:2,royal_palms:1,last_resort:0,laundry:1,lucky_7:2};
  const rep=posse.rep;
  const random=t.mock.method(Math,"random",()=>0);
  for(const v of VENUES){
    world.enterBuilding(posse,v.id);
    const npc=world.units.get("clerk_"+v.id);
    boss.x=npc.x;boss.y=npc.y+1;
    send({type:"intent.interact",targetUnitId:npc.id});
    choice("receipt");
    assert.match(posse.dialogue.text,/left wall/);
    choice("search_"+answers[v.id]);
    assert.ok(!posse.receipts?.has(v.id));
    const funds=posse.cash;
    if(v.id==="rex_lobby"){
      random.mock.restore();
      choice("service");
      assert.ok(posse.shootout);
      send({type:"shootout",action:"quit"});
      assert.equal(posse.insideBuildingId,v.id);
      assert.ok(world.members(posse).every(u=>u.buildingId===v.id));
    }else if(v.id==="laundry"){
      choice("service");assert.equal(posse.cash,funds);
      posse.heat=25;choice("service");assert.equal(posse.heat,10);assert.equal(posse.cash,funds-60);
    }else if(v.id==="last_resort"){
      boss.health=36;choice("service");assert.equal(boss.health,71);assert.equal(posse.cash,funds-45);
    }else if(v.id==="lucky_7"){
      t.mock.method(Math,"random",()=>0);
      choice("service");choice("service");assert.equal(posse.cash,funds+140);
    }else{
      choice("service");assert.equal(posse.stashCash,100);
      choice("collect");choice("collect");assert.equal(posse.stashCash,0);assert.equal(posse.cash,funds);
    }
    close();
    Object.assign(boss,{x:VENUE_SEARCH.x,y:VENUE_SEARCH.y});
    send({type:"intent.interact",propId:VENUE_SEARCH.id});
    const before=posse.cash;
    boss.x+=6;choice("search_"+answers[v.id]);boss.x-=6;
    assert.ok(!posse.receipts.has(v.id));
    choice("search_"+((answers[v.id]+1)%3));
    assert.ok(!posse.receipts.has(v.id));
    choice("search_"+answers[v.id]);
    choice("search_"+answers[v.id]);
    assert.ok(posse.receipts.has(v.id));
    assert.equal(posse.cash,before+(posse.receipts.size===5?450:0));
    close();
    world.enterBuilding(posse,null);
  }
  assert.equal(posse.rep,rep+2);
});

test("one wallet per civilian, shared across players, with no downtown violence",()=>{
  const {world,send,boss,posse}=player();
  const u=world.units.get("ped_courier");
  const joined=world.join("Joe",{characterId:null,send(){}});
  const other=world.posses.get(joined.posseId);
  const talk={type:"intent.interact",targetUnitId:u.id};
  const rob={type:"dialogue.choice",choiceId:"rob"};
  for(const p of [posse,other]) Object.assign(world.leader(p),{x:u.x,y:u.y});
  send(talk);
  world.handle(joined.characterId,talk);
  assert.ok(posse.dialogue.choices.some(c=>c.id==="rob"));
  send({type:"dialogue.choice",choiceId:"attack_ped"});
  send({type:"intent.fire",targetId:u.id});
  assert.equal(posse.attackTargetId,null);
  const before=posse.cash, second=other.cash;
  send(rob);
  assert.ok(posse.cash>=before+20 && posse.cash<=before+80);
  assert.equal(posse.heat,6);
  world.handle(joined.characterId,rob);
  assert.equal(other.cash,second);
  assert.ok(u.pedestrian.fleeUntil>world.tick);
  const after=posse.cash;
  send(rob);
  assert.equal(posse.cash,after);
  world.tick+=91*TICK_HZ;
  send(talk);
  boss.x+=7;
  send(rob);
  assert.equal(posse.cash,after);
});

test("outdoor assault, explicit lethal order, heat and recovery with no crew loot",t=>{
  const {world,send,boss,posse}=player();
  const u=world.units.get("ped_valet");
  Object.assign(boss,{x:u.x-.2,y:u.y,fireCd:0});
  t.mock.method(Math,"random",()=>.25);
  const talk={type:"intent.interact",targetUnitId:u.id};
  send(talk);
  send({type:"dialogue.choice",choiceId:"swing"});
  assert.equal(u.health,u.stats.maxHealth-28);
  assert.ok(u.alive);
  assert.equal(posse.heat,8);
  boss.fireCd=0;
  u.health=1;
  const cash=posse.cash;
  send(talk);
  send({type:"dialogue.choice",choiceId:"attack_ped"});
  assert.equal(u.alive,false);
  assert.equal(posse.cash,cash);
  assert.equal(posse.heat,36);
  assert.ok(!boss.takedowns);
  world.tick+=60*TICK_HZ;
  world.step(1/TICK_HZ);
  assert.ok(u.alive);
  assert.equal(u.health,u.stats.maxHealth);
});

test("district edges cover the city continuously, including the fractional part of each tile", () => {
  const { map } = new GameWorld("districts");
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const district = DISTRICTS.find(d => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1);
      assert.ok(district, `Missing district at ${x},${y}`);
      assert.equal(districtAt(x + 0.999, y + 0.999).id, district.id);
    }
  }
  assert.equal(districtAt(109.99, SAFE_Y_MAX - 0.01).id, "neon_edge");
  assert.equal(districtAt(109.99, SAFE_Y_MAX).id, "docks");
  assert.equal(districtAt(110, SAFE_Y_MAX - 0.01).id, "sunset");
  assert.equal(districtAt(110, SAFE_Y_MAX).id, "breakwater");
});

test("outdoor streets form one connected component, including all piers", t => {
  const world = new GameWorld("reachability");
  const { width, height, playerSpawn, tiles } = world.map;
  const walkable = world.walkTileFn(null);
  const seen = new Set();
  // Four neighbors suffice because walk routes cannot cut blocked corners.
  const queue = [[Math.floor(playerSpawn.x), Math.floor(playerSpawn.y)]];
  let safe = 0;
  for (const [x, y] of queue) {
    const id = y * width + x;
    if (seen.has(id) || !walkable(x, y)) continue;
    seen.add(id);
    if (y < SAFE_Y_MAX) safe++;
    queue.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
  }
  t.diagnostic(`${seen.size} outdoor tiles reachable from spawn (${safe} safe, ${seen.size - safe} PvP)`);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Private interior exit mats share this grid and need no outdoor approach.
      if (tiles[y][x] !== "door" && walkable(x, y)) {
        assert.ok(seen.has(y * width + x), `Isolated street at ${x},${y}`);
      }
    }
  }
  for (const y of [20, 54, 64, 77]) assert.ok(seen.has(y * width + QUAY_X + 12));
  assert.equal(walkable(QUAY_X + 4, 35), false, "open water blocks movement");
});

test("every entrance, story stop and district center has a route from spawn within the server budget", () => {
  const world = new GameWorld("routes");
  const { playerSpawn, buildings, props } = world.map;
  const walkable = world.walkTileFn(null);
  function route(id, x, y) {
    assert.ok(walkable(x, y), `${id} needs an outdoor approach`);
    const path = world.findPathPoints(playerSpawn.x, playerSpawn.y, x + 0.5, y + 0.5, null);
    assert.deepEqual(path.at(-1), { x: x + 0.5, y: y + 0.5 }, id);
  }
  for (const b of buildings) route(b.id, b.exteriorSpawnX, b.exteriorSpawnY);
  for (const p of props.filter(p => p.id.startsWith("wire_"))) route(p.id, p.x, p.y);
  for (const d of DISTRICTS) {
    const center = nearestWalkableTile((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, walkable, 8);
    assert.ok(center, d.id);
    assert.equal(districtAt(center.x, center.y).id, d.id);
    route(d.id, center.x, center.y);
  }
});

function player() {
  const world = new GameWorld("city", false);
  // Remove roaming enemies so travel tests isolate movement from random combat.
  for (const { id } of world.map.aiPosseSpawns) {
    const gang = world.posses.get(id);
    for (const member of gang.memberIds) world.units.delete(member);
    world.posses.delete(id);
  }
  const joined = world.join("Navigator", { characterId: null, send() {} });
  assert.equal(joined.ok, true);
  const posse = world.posses.get(joined.posseId);
  const boss = world.units.get(posse.leaderId);
  const send = m => world.handle(joined.characterId, m);
  return { world, posse, boss, send };
}

test("movement acknowledgements retain the first tick and stale steering expires without cancelling walks", () => {
  const { world, boss, send } = player();
  const session = [...world.sessions.values()][0];
  const steer = { type: "intent.dir", dx: 1, dy: 0, seq: 42 };
  const start = world.tick;
  for (let i = 0; i < TICK_HZ; i++) {
    if (i % 2 === 0) send(steer);
    world.step(1 / TICK_HZ);
  }
  assert.deepEqual(world.buildSnapshot(session).you.moveAck, { seq: 42, tick: start, steering: true });
  for (let i = 0; i < TICK_HZ; i++) world.step(1 / TICK_HZ);
  assert.equal(boss.moveMode, "idle");
  assert.equal(world.buildSnapshot(session).you.moveAck.steering, false);
  send({ type: "intent.move", x: 125, y: 16, seq: 43 });
  for (let i = 0; i < TICK_HZ; i++) world.step(1 / TICK_HZ);
  assert.equal(boss.moveMode, "target");
  assert.equal(world.buildSnapshot(session).you.moveAck.seq, 43);
  send({ type: "intent.dir", dx: 0, dy: 0, seq: 44 });
  assert.equal(boss.moveMode, "idle");
  assert.equal(world.buildSnapshot(session).you.moveAck.seq, 44);
});

test("congestion skips snapshots without consuming terrain or blocking a second player", () => {
  const { world, send } = player();
  const session = [...world.sessions.values()][0];
  const messages = [], other = [];
  session.conn.ws = { bufferedAmount: 65536 };
  session.conn.send = m => messages.push(m);
  world.join("Observer", { characterId: null, send: m => other.push(m) });
  send({ type: "intent.dir", dx: 1, dy: 0, seq: 1 });
  world.step(1 / TICK_HZ);
  assert.equal(messages.some(m => m.type === "snapshot"), false);
  assert.equal(other.find(m => m.type === "snapshot").data.you.moveAck, undefined);
  session.conn.ws.bufferedAmount = 0;
  world.step(1 / TICK_HZ);
  const snap = messages.find(m => m.type === "snapshot").data;
  assert.ok(snap.floors.length && snap.blocked.length);
  assert.equal(snap.tick, world.tick);
  assert.equal(snap.you.moveAck.seq, 1);
});

test("the server boosts safe street travel but keeps PvP and interior movement at combat speed", () => {
  const { world, boss, send } = player();
  const speed = boss.stats.speed;
  const base = moveSpeedTilesPerSec(speed);
  assert.equal(crewTravelSpeed(speed, 15, true, false), base);
  function tick(x, y) {
    Object.assign(boss, { x, y });
    send({ type: "intent.dir", dx: 1, dy: 0 });
    world.step(1 / TICK_HZ);
    const measured = (boss.x - x) * TICK_HZ;
    const expected = crewTravelSpeed(speed, y, false, world.tileAt(x, y) === "road");
    assert.ok(Math.abs(measured - expected) < 0.0001);
    return measured;
  }
  const road = tick(39.5, SAFE_Y_MAX - 0.01);
  const pavement = tick(37.5, SAFE_Y_MAX - 0.01);
  assert.ok(road > pavement && pavement > base);
  assert.ok(Math.abs(tick(39.5, SAFE_Y_MAX) - base) < 0.0001);
});

test("a slow guard keeps up with the boss on the safe cross-town trip to the motel", () => {
  const { world, posse, boss, send } = player();
  const guard = world.units.get(posse.memberIds.find(id => id !== boss.id));
  guard.stats.speed = 3;
  send({ type: "map.ping", x: 125, y: 16 });
  for (let tick = 0; tick < 30 * TICK_HZ && Math.hypot(boss.x - 125, boss.y - 16) > 1; tick++) {
    world.step(1 / TICK_HZ);
  }
  const separation = Math.hypot(boss.x - guard.x, boss.y - guard.y);
  assert.ok(Math.hypot(boss.x - 125, boss.y - 16) <= 1);
  assert.ok(separation < 4, `Motel arrival split the crew by ${separation.toFixed(1)} tiles`);
});

test("a starter crew can walk to Sunset Exchange and Last Aid, use both counters and return outside", () => {
  const { world, posse, boss, send } = player();
  function walk(type, x, y) {
    send({ type, x, y });
    for (let i = 0; i < 45 * TICK_HZ; i++) {
      if (Math.hypot(boss.x - x, boss.y - y) < 0.4) return;
      world.step(1 / TICK_HZ);
    }
    assert.fail(`Stopped at ${boss.x},${boss.y} on the way to ${x},${y}`);
  }
  for (const id of ["sunset_exchange", "dock_clinic"]) {
    const b = world.map.buildings.find(b => b.id === id);
    const npc = world.map.npcSpawns.find(n => n.buildingId === id);
    walk("map.ping", b.exteriorSpawnX + 0.5, b.exteriorSpawnY + 0.5);
    send({ type: "intent.interact" });
    assert.equal(posse.insideBuildingId, id);
    walk("intent.move", npc.x + 1, npc.y);
    const cash = posse.cash;
    if (id === "dock_clinic") boss.health -= 20;
    send({ type: "intent.interact", targetUnitId: npc.id });
    if (id === "sunset_exchange") {
      assert.equal(posse.shop?.buildingId, id);
      send({ type: "shop.buyArmor", armorId: "leather", unitId: boss.id });
      assert.equal(boss.armor, "leather");
      send({ type: "shop.close" });
    } else {
      assert.equal(boss.health, boss.stats.maxHealth);
    }
    assert.ok(posse.cash < cash, "the service charged the crew");
    walk("intent.move", b.exitX + 0.5, b.exitY + 0.5);
    send({ type: "intent.exit" });
    assert.equal(posse.insideBuildingId, null);
    assert.ok(Math.hypot(boss.x - b.exteriorSpawnX, boss.y - b.exteriorSpawnY) < 2);
  }
});
