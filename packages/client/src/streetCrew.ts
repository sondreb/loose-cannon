import type { BossLook } from "@loose-cannon/shared";
import type { ModelCrewSkin } from "./crewPortraits";

// Keep the same profiles in the bar windows and through walls.
export const barRegulars = ["goon-m-05", "goon-f-08", "goon-f-02", "goon-m-04"] as const;

// Body cuts share the same skeletal reach and boot anchor. Scale the whole
// actor (including its weapon) to give each regular a consistent stature.
const stature: Record<ModelCrewSkin, number> = {
  "goon-m-01": 1.07, "goon-m-02": 1.05, "goon-m-03": .93, "goon-m-04": 1.04,
  "goon-m-05": 1.03, "goon-m-06": 1.01, "goon-m-07": .985, "goon-m-08": 1.09,
  "goon-f-01": 1, "goon-f-02": .935, "goon-f-03": 1.035, "goon-f-04": 1.04,
  "goon-f-05": .95, "goon-f-06": 1, "goon-f-07": .98, "goon-f-08": 1.025,
  "goon-f-09": .99, "goon-f-10": 1.01, "goon-f-11": 1.06, "goon-f-12": 1.045,
  gambler: 1.02, fighter: 1.085, specialist: .98, vince: 1.045, venus: .98, rita: 1.035, kate: 1,
};

export function crewHeight(outfit: ModelCrewSkin, base: number) {
  return base * stature[outfit];
}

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
  const head = face === "goon-f-08" || face === "gambler" ? heads.brim : face === "goon-m-02" ? heads.hawk
    : ["goon-f-02","goon-f-04","goon-f-05","goon-m-08"].includes(face) ? heads.curls
    : face.startsWith("goon-f") || face === "kate" || face === "rita" ? heads.bob : heads.crop;
  const woman = outfit.startsWith("goon-f") || ["kate","rita","venus"].includes(outfit);
  const power = look?.build === "Power" || ["goon-m-05","goon-f-06","fighter"].includes(outfit);
  const heavy = look?.build === "Heavy" || ["goon-m-01","goon-m-07"].includes(outfit);
  const lean = look?.build === "Lean" || ["goon-m-02","goon-m-03","goon-m-06","goon-f-03"].includes(outfit);
  const wide = heavy || power || ["goon-m-01","goon-f-11","goon-f-04"].includes(outfit);
  const shoulder = (wide ? 10 : lean ? 6 : 7.5) + bulk * .55;
  const hem = ["goon-m-03","goon-m-04","goon-m-07","goon-m-08","goon-f-04","goon-f-07","goon-f-11","specialist"].includes(outfit) ? -5 : -10;
  const hip = heavy ? 9 : woman ? lean ? 6 : 7.5 : lean ? 5 : 6.5;
  const waist = woman ? hip*.62 : heavy ? 9.5 : power ? 5.2 : hip-.5;
  return [...head,
    shoulder,-23, shoulder+2,-15, shoulder,-11, waist,-15, hip,-10, hip,hem,
    6,2, 8,4, 8,6, 2,6, 0,-5, -2,6, -8,6, -8,4, -6,2,
    -hip,hem, -hip,-10, -waist,-15, -shoulder,-11, -shoulder-2,-15, -shoulder,-23];
}
