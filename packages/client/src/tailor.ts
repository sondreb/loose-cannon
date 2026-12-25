import { DYES, type BossLook } from "@loose-cannon/shared";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  type Group, type Object3D, type Skeleton, type SkinnedMesh, type Texture } from "three";
import { castAsset, type ModelCrewSkin } from "./crewPortraits";
import { wardrobe } from "./styleCatalog";
import { fedora, gaiter, jacket } from "./crewCuts";

export function disposeObject(root: Object3D): void {
  const textures = new Set<Texture>();
  const materials = new Set<MeshStandardMaterial>();
  const geometry = new Set<Mesh["geometry"]>();
  const skeletons = new Set<Skeleton>();
  root.traverse(object => {
    const mesh = object as Mesh;
    if (mesh.geometry) geometry.add(mesh.geometry);
    if ((mesh as SkinnedMesh).isSkinnedMesh) skeletons.add((mesh as SkinnedMesh).skeleton);
    if (mesh.material) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material as MeshStandardMaterial);
      for (const value of Object.values(material)) if (value && typeof value === "object" && (value as Texture).isTexture) textures.add(value as Texture);
    }
  });
  for (const skeleton of skeletons) skeleton.dispose();
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const value of geometry) value.dispose();
}

/** Swap the face before fitting the clothes. Preserve the body's clip bindings. */
export async function loadActor(skin:ModelCrewSkin, look?:BossLook) {
  const loader=new GLTFLoader();
  const actor=await loader.loadAsync(castAsset(look?.outfit ?? skin,"model"));
  if (look && look.face!==look.outfit) {
    try {
      const donor=await loader.loadAsync(castAsset(look.face,"model"));
      const head=actor.scene.getObjectByName("head")!;
      const replacement=donor.scene.getObjectByName("head")!;
      // Some materials are shared between hands and head. Keep those in the donor
      // independent from the body when dyeing sleeves and changing skin tone.
      head.parent!.add(replacement);
      head.removeFromParent();
      disposeObject(head);
      disposeObject(donor.scene);
    } catch(e) { disposeObject(actor.scene); throw e; }
  }
  dressActor(actor.scene, look?.outfit ?? skin, look?.face ?? skin);
  return actor;
}

const finishes = {
  hide: [0x251f2d, .38, .1], felt: [0x342e39, .91, 0], ivory: [0xfbeace, .75, 0],
  brass: [0xeeb35f, .29, .64], steel: [0xc7d8e5, .32, .62], wine: [0x921e38, .46, .04],
};

function sew(joint: Object3D, panels: ReturnType<typeof jacket>, cloth?: MeshStandardMaterial) {
  for (const { finish, positions, uv, indices } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    // Keep the original fabric maps and dye key on matching panels.
    let material: MeshStandardMaterial;
    if (finish === "shell" && cloth) {
      material = cloth.clone();
      material.vertexColors = false;
    } else {
      const [color, roughness, metalness] = finishes[finish === "shell" ? "hide" : finish];
      material = new MeshStandardMaterial({ color, roughness, metalness });
    }
    material.side = DoubleSide;
    joint.add(new Mesh(geometry, material));
  }
}

/** Dress the GLB once after a face swap. No joint or animation track is replaced. */
function dressActor(root: Group, outfit: ModelCrewSkin, face: ModelCrewSkin) {
  const torso = root.getObjectByName("torso")!;
  const head = root.getObjectByName("head")!;
  const broad = ["goon-m-01", "goon-m-05", "goon-m-08", "goon-f-11"].includes(outfit);
  head.scale.multiplyScalar(.95);
  head.scale.y *= 1.045;
  if (face === "goon-m-04") sew(head, fedora());
  let cloth: MeshStandardMaterial | undefined;
  const specialCoats: Partial<Record<ModelCrewSkin,string>> = {
    "goon-f-09":"f3a310", "goon-f-10":"066d6c", "goon-f-11":"29252a", "goon-f-12":"183cba",
  };
  const coat = specialCoats[outfit] ?? wardrobe[outfit as keyof typeof wardrobe]?.coat;
  torso.traverse((obj: Object3D) => {
    const m = (obj as Mesh).material as MeshStandardMaterial;
    if (m?.name === "cloth-" + coat) cloth = m;
    // Tuck the unnamed belt pouch from portrait-cast.js against the hip
    // instead of stretching the jacket around the outer corners of the box.
    if (obj.parent === torso && Math.abs(obj.position.x-.229)<.001 && Math.abs(obj.position.y-.905)<.001) {
      obj.position.x = .208;
      obj.scale.x *= .84;
    }
  });
  sew(torso, jacket(outfit), cloth);
  for (const suffix of ["L","R"]) {
    sew(root.getObjectByName("knee" + suffix)!, gaiter(suffix === "L" ? -1 : 1, broad));
    // Taper the upper sleeve below the shoulder seam, leaving the elbows,
    // hand sockets and animation transforms in the original pose.
    const arm = root.getObjectByName("arm" + suffix)!;
    for (const mesh of arm.children) {
      if (!(mesh instanceof Mesh) || mesh.scale.y !== 1 || !mesh.material.name?.startsWith("cloth-")) continue;
      const geometry = mesh.geometry as BufferGeometry;
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        const upper = Math.max(0, Math.min(1, (y + .17) / .19));
        const taper = .93 + upper * (broad ? .19 : .08);
        position.setXYZ(i, position.getX(i) * taper, y - .017 * upper, position.getZ(i) * taper);
      }
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    const leg = root.getObjectByName("leg" + suffix)!;
    leg.scale.x *= broad ? 1.11 : 1.035;
    leg.scale.z *= broad ? 1.08 : 1;
    leg.userData.rest = leg.scale.clone();
    leg.userData.stance = leg.position.x;
    arm.userData.rest = arm.scale.clone();
    arm.userData.stance = arm.position.x;
  }
}

const cut = {
  Lean: [.85,.88], Classic: [1,1], Heavy: [1.19,1.17], Power: [1.31,1.06],
};

/** The inspection model and the eight street directions use this same fitting. */
export function fitActor(root:Group,look:BossLook) {
  const [shoulders,waist]=cut[look.build];
  const body=root.getObjectByName("body")!;
  const torso=body.getObjectByName("torso")!;
  // Always fit against the authored shape, including shorter legs, wider
  // shoulders and coat depth. Repeated wardrobe changes must not compound.
  torso.userData.rest ??= torso.scale.clone();
  torso.scale.copy(torso.userData.rest);
  torso.scale.x *= shoulders;
  torso.scale.z *= waist;
  const hips=body.getObjectByName("hips");
  if(hips){
    hips.userData.rest ??= hips.scale.clone();
    hips.scale.copy(hips.userData.rest).multiplyScalar(waist);
    hips.scale.y=hips.userData.rest.y;
  }
  for (const side of [-1,1]) {
    const suffix=side<0?"L":"R";
    const arm=body.getObjectByName("arm"+suffix)!;
    arm.position.x=arm.userData.stance*shoulders;
    arm.scale.copy(arm.userData.rest);
    arm.scale.x *= shoulders;
    arm.scale.z *= waist;
    const leg=body.getObjectByName("leg"+suffix)!;
    leg.scale.copy(leg.userData.rest);
    leg.scale.x *= waist;
    leg.scale.z *= waist;
    leg.position.x=leg.userData.stance*waist;
  }
  const source=wardrobe[look.outfit];
  const pants=["303140","43506d","4e2d4d","706748","947354","615665","384550"];
  for (const part of body.children) {
    if (part.name==="head") continue;
    part.traverse(obj=>{
      const material=(obj as Mesh).material as MeshStandardMaterial;
      if (material?.name === "stocking") {
        material.color.set("#"+wardrobe[look.face].skin).multiplyScalar(.62);
        return;
      }
      if (!material?.color || (material.map && !/^(cloth|skin)-/.test(material.name))) return;
      const key:string=material.userData.original ??= material.color.getHexString();
      const dye=key===source.skin ? "#"+wardrobe[look.face].skin :
        key===source.coat ? DYES[look.coat] : pants.includes(key) ? DYES[look.pants] : "";
      if(key===source.skin || key===source.coat || pants.includes(key)){
        material.color.set(dye || "#"+key);
      }
    });
  }
}
