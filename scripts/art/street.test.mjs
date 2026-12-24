// node --test scripts/art/street.test.mjs (Node 22.18+)
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fedora, gaiter, jacket } from "../../packages/client/src/crewCuts.ts";
import { StreetLabels } from "../../packages/client/src/streetLabels.ts";

test("crew panels have bounded, indexed geometry for each cast member", async () => {
  const cast = JSON.parse(await readFile(new URL("../../packages/client/public/art/sprites/models/cast.json", import.meta.url)));
  for (const id of Object.keys(cast)) {
    const parts = jacket(id);
    if (id.startsWith("goon-")) assert.ok(parts.size, id);
    const batches = [parts, gaiter(-1, true), gaiter(1, false)];
    if (id === "goon-m-04") batches.push(fedora());
    let triangles = 0;
    for (const batch of batches) for (const { positions, indices, uv } of batch.values()) {
      assert.ok(positions.every(n => Number.isFinite(n) && Math.abs(n) < 2), id);
      assert.ok(uv.every(n => n >= 0 && n <= 1), id);
      assert.equal(positions.length * 2, uv.length * 3);
      assert.equal(indices.length % 3, 0);
      assert.ok(indices.every(i => Number.isInteger(i) && i >= 0 && i < positions.length / 3), id);
      triangles += indices.length / 3;
    }
    assert.ok(triangles < 6000, id + " added " + triangles + " triangles");
  }
});

const pen = { moveTo(){ return this; }, lineTo(){ return this; }, stroke(){},
  roundRect(){ return this; }, fill(){} };
const overlaps = (a,b) => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;

test("stacked crew keep distinct tags when the depth order reverses", () => {
  const labels = new StreetLabels();
  function place(order) {
    const result = {};
    for (const id of order) {
      const name = {x:-23,y:-72,width:46,height:17,visible:true};
      labels.add({id,name,mine:true,priority:id === "Lou" ? 4 : 3},0,-52,0);
      result[id] = name;
    }
    labels.draw(pen);
    for (const a of Object.values(result)) {
      assert.ok(a.visible);
      assert.ok(a.y+a.height <= -52);
      for (const b of Object.values(result)) if (a !== b) assert.ok(!overlaps(a,b));
    }
    return result;
  }
  const crew = ["Lou","Sal","Ace","June","Rosa"];
  const first = place(crew);
  assert.equal(first.Lou.y,-72);
  assert.deepEqual(place(crew.reverse()), first);
});

test("hover takes precedence over overlapping role and equipment tags", () => {
  const labels = new StreetLabels();
  const tag = () => ({x:-24,y:-80,width:48,height:16,visible:true});
  const focus = tag(), name = tag(), role = tag(), gear = tag();
  labels.add({id:"rival",name,role,gear,priority:2},0,-61,0);
  labels.add({id:"boss",name:focus,hover:true,mine:true,priority:6},0,-61,0);
  labels.draw(pen);
  assert.equal(focus.y,-80);
  assert.equal(gear.visible,false);
  assert.ok(!overlaps(focus,name) && !overlaps(focus,role));
  assert.equal(name.y,role.y+role.height);
});
