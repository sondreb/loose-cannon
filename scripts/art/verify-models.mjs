/** Validate exported glTF structure, animation targets, and atlas dimensions. */
import { wardrobe } from "../../packages/client/src/styleCatalog.ts";
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const base=new URL('../../packages/client/public/art/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('sprites/models/manifest.json',base),'utf8'));
const cast=JSON.parse(await readFile(new URL('sprites/models/cast.json',base),'utf8'));
assert.equal(Object.keys(cast).length,27);
const silhouettes={m:new Set(),f:new Set()};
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
    assert.equal(spec.w,168);
    assert.equal(spec.h,224);
    assert.ok(spec.w*spec.frames<=2048 && spec.h*8<=2048);
    if(name.startsWith("goon-")){
      const joint=id=>model.nodes.find(node=>node.name===id);
      const thigh=joint("legL").scale?.[0]??1;
      const stance=joint("legR").translation[0];
      // glTF omits the scale property for an identity transform.
      const [chest,,depth]=joint("torso").scale ?? [1,1,1];
      assert.ok([thigh,stance,chest,depth].every(n=>Number.isFinite(n)&&n>0));
      assert.equal(thigh,joint("legR").scale?.[0]??1);
      assert.equal(stance,-joint("legL").translation[0]);
      silhouettes[name.split("-")[1]].add([chest,depth,thigh,stance].join(","));
    }
    if (Object.hasOwn(wardrobe,name)) {
      const {skin,coat}=wardrobe[name];
      for(const slot of ["skin-"+skin,"cloth-"+coat]){
        assert.ok(model.materials.some(m=>m.name===slot),name+": missing dye material "+slot);
      }
    }
    const heads=model.nodes.filter(node=>node.name==="portrait");
    assert.equal(heads.length,1,`${name}: one face`);
    const face=model.meshes[heads[0].mesh].primitives[0];
    const skin=model.materials[face.material];
    assert.equal(skin.alphaMode??"OPAQUE","OPAQUE");
    assert.ok(model.accessors[face.attributes.POSITION].count>=12000);
    const blink=model.accessors[face.targets[0].POSITION];
    assert.equal(model.meshes[heads[0].mesh].extras.targetNames[0],"blink");
    assert.ok(blink.min[1]<-.01 && blink.max[1]>.005,`${name}: both eyelids move`);
    checkStride(name,model,glb,binaryOffset+8);
    assert.ok(skin.pbrMetallicRoughness.baseColorTexture);
    assert.ok(skin.normalTexture && skin.pbrMetallicRoughness.metallicRoughnessTexture,
      `${name}: face relief and eye/lip gloss`);
    const shading=model.accessors[face.attributes.COLOR_0];
    assert.ok(shading.normalized && shading.min[0]<shading.max[0],`${name}: contact shading`);
    for(const prefix of ["skin-","cloth-"]){
      const surfaces=model.materials.filter(mat=>mat.name?.startsWith(prefix));
      assert.ok(surfaces.length>0 && surfaces.every(mat=>mat.normalTexture && mat.pbrMetallicRoughness.baseColorTexture),
        `${name}: textured ${prefix} materials`);
    }
    if(!["goon-m-01","goon-m-07","goon-f-06"].includes(name)){ // shaved head
      const locks=model.nodes.filter(node=>node.name==="combedHair");
      assert.equal(locks.length,1,`${name}: single hair mesh`);
      const hair=model.meshes[locks[0].mesh].primitives;
      assert.equal(hair.length,1);
      assert.ok(hair[0].attributes.COLOR_0!==undefined && hair[0].attributes.TEXCOORD_0!==undefined);
      if(["goon-f-01","goon-f-02","goon-f-03","goon-f-04","goon-f-05","goon-f-07","goon-f-08","goon-f-09","goon-f-10","goon-f-11","goon-f-12","goon-m-08","gambler","venus"].includes(name)){
        const binding=model.skins[locks[0].skin];
        assert.deepEqual(binding.joints.map(i=>model.nodes[i].name),["scalp","hairSwing"]);
        assert.ok(hair[0].attributes.JOINTS_0!==undefined && hair[0].attributes.WEIGHTS_0!==undefined);
      }
      const fibres=model.materials[hair[0].material];
      assert.ok(fibres.pbrMetallicRoughness.baseColorTexture);
      assert.ok(fibres.extensions.KHR_materials_anisotropy.anisotropyStrength>0,`${name}: directional hair`);
    }
    if (name.startsWith("goon-f-") || ["venus","kate","rita"].includes(name)) {
      const front=model.nodes.find(node=>node.name==="neckline");
      assert.equal(model.meshes[front?.mesh]?.primitives.length,3,`${name}: fitted top, skin and trim`);
      const pieces=model.nodes.find(node=>node.name==="tailoring").children;
      assert.ok(pieces.includes(model.nodes.indexOf(front)));
      for(const piece of pieces){
        const mesh=model.meshes[model.nodes[piece].mesh];
        for(const prim of mesh.primitives){
          assert.equal(prim.targets.length,3);
          for(const target of prim.targets)for(const attribute of ["POSITION","NORMAL"]){
            assert.equal(model.accessors[target[attribute]].count,model.accessors[prim.attributes[attribute]].count);
          }
        }
      }
      for(const animation of model.animations){
        let reference;
        for(const piece of pieces){
          const track=animation.channels.find(c=>c.target.node===piece && c.target.path==="weights");
          assert.ok(track,`${name}: garment motion in ${animation.name}`);
          const sampler=animation.samplers[track.sampler];
          const weights=model.accessors[sampler.output], view=model.bufferViews[weights.bufferView];
          assert.equal(weights.componentType,5126); // FLOAT
          assert.equal(weights.count,3*model.accessors[sampler.input].count);
          const start=binaryOffset+8+(view.byteOffset??0)+(weights.byteOffset??0);
          const values=Array.from({length:weights.count},(_,i)=>glb.readFloatLE(start+i*4));
          assert.ok(values.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
          assert.deepEqual(values.slice(0,3),values.slice(-3),`${name}: seamless motion`);
          reference??=values;
          assert.deepEqual(values,reference,`${name}: trim follows garment`);
          for(const axis of animation.name==="Street walk"?[0,1]:[2]){
            const channel=values.filter((_,i)=>i%3===axis);
            assert.ok(Math.min(...channel)<-.04 && Math.max(...channel)>.04,`${name}: motion axis ${axis}`);
          }
        }
      }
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
assert.equal(silhouettes.m.size,8,"distinct male body cuts");
assert.equal(silhouettes.f.size,12,"distinct female body cuts");
for (const id of ["pistol","uzi","tommy","pipe","switchblade","shotgun","minigun","flamethrower"]) {
  const sheet=await readFile(new URL(`sprites/models/weapon-${id}.webp`,base));
  assert.equal(sheet.toString("ascii",8,16),"WEBPVP8X");
  assert.ok(sheet[20]&16,`${id}: transparent overlay`);
  assert.equal(sheet.readUIntLE(24,3)+1,144*12,`${id}: atlas columns`);
  assert.equal(sheet.readUIntLE(27,3)+1,192*8,`${id}: atlas directions`);
}
console.log('MODEL_ASSETS_OK');

// Check the exported rotations, not just the input curves. Compose the
// actual thigh, shin and ankle chain at each sample of the walking clip.
function checkStride(name,model,glb,offset){
  const clip=model.animations[0];
  function track(joint){
    const channel=clip.channels.find(c=>model.nodes[c.target.node].name===joint);
    assert.ok(channel,`${name}: ${joint} motion`);
    const acc=model.accessors[clip.samplers[channel.sampler].output];
    const view=model.bufferViews[acc.bufferView];
    const start=offset+(view.byteOffset??0)+(acc.byteOffset??0);
    const size=acc.type==="VEC4"?4:3;
    const sample=i=>Array.from({length:size},(_,j)=>glb.readFloatLE(start+i*(view.byteStride??size*4)+4*j));
    assert.equal(acc.count,25);
    sample(0).forEach((v,i)=>assert.ok(Math.abs(v-sample(24)[i])<1e-5,`${name}: ${joint} seam`));
    return sample;
  }
  const body=track("body");
  for(const joint of ["hairSwing","hips","elbowL","elbowR"]){
    const samples=track(joint);
    assert.ok(samples(0).some((v,i)=>Math.abs(v-samples(6)[i])>.005),`${name}: ${joint} static`);
  }
  const feet=["L","R"].map(side=>{
    const angles=["leg","knee","ankle"].map(part=>track(part+side));
    return Array.from({length:24},(_,i)=>{
      const [hip,knee,ankle]=angles.map(sample=>{
        const [x,,,w]=sample(i);
        return 2*Math.atan2(x,w);
      });
      const pitch=hip+knee+ankle;
      const height=.942+body(i)[1]-.408*(Math.cos(hip)+Math.cos(hip+knee))-.095*Math.cos(pitch);
      return Math.min(height+.124*Math.sin(pitch),height-.236*Math.sin(pitch));
    });
  });
  for(let i=0;i<24;i++)assert.ok(Math.abs(Math.min(feet[0][i],feet[1][i]))<.001,`${name}: ground contact at ${i}`);
  for(const foot of feet)assert.ok(Math.max(...foot)>.065,`${name}: swinging foot clears ground`);
}
