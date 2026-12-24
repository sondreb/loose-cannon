import type { BossLook } from "@loose-cannon/shared";
import type { ModelCrewSkin } from "./crewPortraits";

// Keep the same profiles in the bar windows and through walls.
export const barRegulars = ["goon-m-05", "goon-f-08", "goon-f-02", "goon-m-04"] as const;

// Clockwise from the left collar, relative to the point between the boots.
const heads = {
  crop: [-3,-25, -4,-30, -2,-33, 2,-33, 4,-31, 3,-25],
  bob: [-5,-25, -5,-30, -3,-33, 2,-34, 5,-31, 5,-25, 2,-26],
  hawk: [-3,-25, -4,-30, -2,-31, -2,-36, 3,-34, 4,-29, 3,-25],
  brim: [-3,-25, -4,-29, -8,-30, -4,-32, -3,-35, 3,-35, 4,-32, 8,-30, 4,-29, 3,-25],
  curls: [-5,-25, -7,-29, -5,-33, 0,-35, 5,-33, 7,-28, 5,-25],
};

export function crewOutline(skin: ModelCrewSkin, bulk: number, look?: BossLook): number[] {
  const face = look?.face ?? skin, outfit = look?.outfit ?? skin;
  const head = face === "goon-m-04" ? heads.brim : face === "goon-f-08" ? heads.hawk
    : ["goon-f-04","goon-f-06","goon-f-09"].includes(face) ? heads.curls
    : face.startsWith("goon-f") || face === "kate" || face === "rita" ? heads.bob : heads.crop;
  const wide = look && look.build !== "Classic" ? look.build !== "Lean"
    : ["goon-m-01","goon-m-05","goon-m-08","goon-f-11"].includes(outfit);
  const shoulder = (wide ? 10 : 7) + bulk * .55;
  const hem = ["goon-m-02","goon-m-07","goon-f-10","goon-f-12"].includes(outfit) ? -5 : -10;
  const hip = wide ? 8 : 6;
  const waist = hip - (wide ? 1 : 2);
  return [...head,
    shoulder,-23, shoulder+2,-15, hip+1,-10, waist,-14, hip,hem,
    6,2, 8,4, 8,6, 2,6, 0,-5, -2,6, -8,6, -8,4, -6,2,
    -hip,hem, -waist,-14, -hip-1,-10, -shoulder-2,-15, -shoulder,-23];
}
