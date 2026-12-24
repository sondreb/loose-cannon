import { DYES, type BossLook } from "@loose-cannon/shared";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Group, Mesh, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, Texture } from "three";
import { castAsset, type ModelCrewSkin } from "./crewPortraits";
import { wardrobe } from "./styleCatalog";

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

/** Keep the body rig, including its clip bindings. Only the geometry under head changes. */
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
  return actor;
}

const cut = {
  Lean: [.85,.88], Classic: [1,1], Heavy: [1.19,1.17], Power: [1.31,1.06],
};

/** The inspection model and the eight street directions use this same fitting. */
export function fitActor(root:Group,look:BossLook) {
  const [shoulders,waist]=cut[look.build];
  const body=root.getObjectByName("body")!;
  const torso=body.getObjectByName("torso")!;
  torso.userData.width ??= torso.scale.x;
  const width=look.build==="Classic" ? torso.userData.width : shoulders;
  torso.scale.set(width,1,waist);
  const hips=body.getObjectByName("hips");
  if(hips){
    hips.userData.rest ??= hips.scale.clone();
    hips.scale.copy(hips.userData.rest).multiplyScalar(waist);
    hips.scale.y=hips.userData.rest.y;
  }
  for (const side of [-1,1]) {
    const suffix=side<0?"L":"R";
    const arm=body.getObjectByName("arm"+suffix)!;
    arm.position.x=side*(.252*width+.018);
    arm.scale.set(shoulders,1,waist);
    const leg=body.getObjectByName("leg"+suffix)!;
    leg.scale.set(waist,1,waist);
    leg.position.x=side*.111*waist;
  }
  const source=wardrobe[look.outfit];
  const pants=["303140","43506d","4e2d4d"];
  for (const part of body.children) {
    if (part.name==="head") continue;
    part.traverse(obj=>{
      const material=(obj as Mesh).material as MeshStandardMaterial;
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
