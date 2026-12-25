// node --import tsx --test scripts/art/doors.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { createSkidrowMap } from "@loose-cannon/shared";
import { entranceWall, worldToScreen } from "../../packages/client/src/iso.ts";
import { entrancePull } from "../../packages/client/src/landmarks.ts";

const buildings = createSkidrowMap().buildings.filter(b => b.kind !== "venue");

function checkEntry(b, slope) {
  const wall = entranceWall(b);
  const a = wall(-1.5), z = wall(1.5);
  assert.equal((z.sy - a.sy) / (z.sx - a.sx), slope, b.name);
  assert.equal(Math.abs(z.sx - a.sx), 96);

  // Both the regular entry and the full landmark elevation use the threshold as origin.
  const dx = entrancePull.x * Math.sign(z.sx - a.sx);
  const pull = { sx: wall(0).sx + dx, sy: wall(0).sy + dx * slope + entrancePull.y };
  const tile = worldToScreen(b.doorX + .5, b.doorY + .5);
  assert.deepEqual(pull, { sx: tile.sx, sy: tile.sy - 8 }, b.name);
}

test("south entrances line up with their interaction rings, including off-centre doors", () => {
  for (const b of buildings.filter(b => b.doorY === b.ey1)) {
    checkEntry(b, .5);
    if (b.id === "shop_pawn" || b.id === "bar_rusty") {
      assert.equal(b.doorX, (b.ex0 + b.ex1) / 2, b.name);
    }
  }
});

test("east walls reverse the slope and keep the same recess", () => {
  const gym = buildings.find(b => b.id === "gym");
  checkEntry({ ...gym, doorX: gym.ex1, doorY: gym.ey0 + 2 }, -.5);
});

test("north and west entrances never paint a door on the visible walls", () => {
  for (const b of buildings.filter(b => b.doorY === b.ey0 || b.doorX === b.ex0)) {
    assert.equal(entranceWall(b), null, b.name);
  }
});
