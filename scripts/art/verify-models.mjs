/** Validate exported glTF structure, animation targets, and atlas dimensions. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const base=new URL('../../packages/client/public/art/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('sprites/models/manifest.json',base),'utf8'));
const cast=JSON.parse(await readFile(new URL('sprites/models/cast.json',base),'utf8'));
assert.equal(Object.keys(cast).length,24);
for(const [name,spec]of Object.entries({...manifest.specs,...cast})) {
  const glb=await readFile(new URL(`models/${name}.glb`,base));
  assert.equal(glb.readUInt32LE(0),0x46546c67,`${name}: GLB magic`);
  assert.equal(glb.readUInt32LE(4),2,`${name}: GLB version`);
  assert.equal(glb.readUInt32LE(8),glb.length,`${name}: declared file length`);
  const jsonLength=glb.readUInt32LE(12);
  const model=JSON.parse(glb.subarray(20,20+jsonLength).toString());
  assert.equal(model.asset.version,'2.0');
  const binaryOffset=20+jsonLength;
  assert.equal(glb.readUInt32LE(binaryOffset+4),0x004e4942,`${name}: embedded binary chunk`);
  const binaryLength=glb.readUInt32LE(binaryOffset);
  for(const view of model.bufferViews??[])assert.ok((view.byteOffset??0)+view.byteLength<=binaryLength,`${name}: buffer bounds`);
  for(const accessor of model.accessors??[])assert.ok(model.bufferViews[accessor.bufferView],`${name}: accessor buffer`);
  for(const animation of model.animations??[])for(const channel of animation.channels) {
    assert.ok(model.nodes[channel.target.node],`${name}: animation node`);
    assert.ok(animation.samplers[channel.sampler],`${name}: animation sampler`);
  }
  if(spec.frames>1)assert.deepEqual(model.animations.map(a=>a.name),['Street walk','Armed idle']);
  if(spec.portrait) {
    assert.ok((await readFile(new URL(spec.portrait,base))).length>0);
    assert.equal(spec.w,144);
    assert.equal(spec.h,192);
    const heads=model.nodes.filter(node=>node.name==="portrait");
    assert.equal(heads.length,1,`${name}: one face`);
    const face=model.meshes[heads[0].mesh].primitives[0];
    const skin=model.materials[face.material];
    assert.equal(skin.alphaMode??"OPAQUE","OPAQUE");
    assert.ok(model.accessors[face.attributes.POSITION].count>=4000);
    assert.ok(skin.pbrMetallicRoughness.baseColorTexture);
    if (name.startsWith("goon-f-") || ["venus","kate","rita"].includes(name)) {
      const front=model.nodes.find(node=>node.name==="neckline");
      assert.equal(model.meshes[front?.mesh]?.primitives.length,3,`${name}: fitted top, skin and trim`);
    }
    assert.ok(model.images.some(image=>image.mimeType==="image/jpeg"));
    const sheet=await readFile(new URL(`sprites/models/${name}.webp`,base));
    assert.equal(sheet.toString("ascii",8,16),"WEBPVP8X");
    assert.ok(sheet[20] & 16, `${name}: transparent sheet`);
    assert.equal(sheet.readUIntLE(24,3)+1,spec.w*spec.frames,`${name}: atlas columns`);
    assert.equal(sheet.readUIntLE(27,3)+1,spec.h*8,`${name}: atlas directions`);
  } else {
    const png=await readFile(new URL(`sprites/models/${name}.png`,base));
    assert.equal(png.readUInt32BE(16),spec.w*spec.frames,`${name}: atlas columns`);
    assert.equal(png.readUInt32BE(20),spec.h*8,`${name}: atlas directions`);
    assert.equal(png[25],6,`${name}: RGBA transparency`);
  }
  console.log(`${name}: valid GLB, ${model.meshes.length} meshes, ${model.animations?.length??0} clips, ${spec.frames*8} RGBA frames`);
}
for (const id of ["pistol","uzi","tommy","pipe","switchblade","shotgun","minigun","flamethrower"]) {
  const sheet=await readFile(new URL(`sprites/models/weapon-${id}.webp`,base));
  assert.equal(sheet.toString("ascii",8,16),"WEBPVP8X");
  assert.ok(sheet[20]&16,`${id}: transparent overlay`);
  assert.equal(sheet.readUIntLE(24,3)+1,144*12,`${id}: atlas columns`);
  assert.equal(sheet.readUIntLE(27,3)+1,192*8,`${id}: atlas directions`);
}
console.log('MODEL_ASSETS_OK');
