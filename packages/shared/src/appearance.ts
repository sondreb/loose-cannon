/** Public cosmetic choices. All art and dyes come from the game's own catalog. */
export const FACES = [
  "goon-m-01","goon-m-02","goon-m-03","goon-m-04","goon-m-05","goon-m-06","goon-m-07","goon-m-08",
  "goon-f-01","goon-f-02","goon-f-03","goon-f-04","goon-f-05","goon-f-06","goon-f-07","goon-f-08",
] as const;
export const BUILDS = ["Lean","Classic","Heavy","Power"] as const;
export const DYES = {
  Original: "", Ink:"#191b28", Cream:"#ecd7ac", Scarlet:"#c62632", Rose:"#ce337d",
  Amber:"#e59126", Jade:"#10846b", Cobalt:"#3157b3", Violet:"#7946a1", Denim:"#516582"
} as const;
export type Face = typeof FACES[number];
export type Dye = keyof typeof DYES;
export interface BossLook {
  face: Face;
  outfit: Face;
  build: typeof BUILDS[number];
  coat: Dye;
  pants: Dye;
}
export function classicLook(face:Face):BossLook {
  return {face,outfit:face,build:"Classic",coat:"Original",pants:"Original"};
}
/** Copy only known fields, including when reading an old local preference. */
export function parseLook(raw:unknown):BossLook | undefined {
  if (!raw || typeof raw!=="object") return;
  const {face,outfit,build,coat,pants}=raw as BossLook;
  if (!FACES.includes(face) || !FACES.includes(outfit) || !BUILDS.includes(build) ||
      typeof coat!=="string" || typeof pants!=="string" || !Object.hasOwn(DYES,coat) || !Object.hasOwn(DYES,pants)) return;
  return {face,outfit,build,coat,pants};
}
