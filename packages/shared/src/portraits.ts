import type { NamedPortrait } from "./recruits.js";

/** Keep the portrait, 3D model and street sprite on the same identity across clients. */
export type CrewPortrait = NamedPortrait | `goon-${"f" | "m"}-0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export function crewPortrait(key: string, female: boolean, used: readonly (CrewPortrait | undefined)[] = []): CrewPortrait {
  const sex = female ? "f" : "m";
  let hash = 2166136261;
  const seed = key + "|" + sex;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  const start = (hash >>> 0) % 8;
  for (let n = 0; n < 8; n++) {
    const id = `goon-${sex}-0${1 + (start + n) % 8}` as CrewPortrait;
    if (!used.includes(id)) return id;
  }
  return `goon-${sex}-0${1 + start}` as CrewPortrait;
}
