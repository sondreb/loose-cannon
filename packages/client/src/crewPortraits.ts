import { crewPortrait, type WeaponId, type CrewPortrait, type UnitPublic } from "@loose-cannon/shared";

const staff = {
  npc_dealer: { skin: "gambler", portrait: "gambler" },
  npc_coach: { skin: "fighter", portrait: "fighter" },
  npc_fence: { skin: "specialist", portrait: "specialist" },
  npc_bartender: { skin: "vince", portrait: "bartender-male" },
  npc_club: { skin: "venus", portrait: "bartender-female" },
  npc_fixer: { skin: "rita", portrait: "club-female-2" },
  npc_gun: { skin: "kate", portrait: "bartender-female-2" },
} as const;
export type ModelCrewSkin = CrewPortrait | (typeof staff)[keyof typeof staff]["skin"];
/** The static host caches models for a day. Bump when replacing existing cast art. */
const revision = "cast=11";
export type CastSheet = ModelCrewSkin | `weapon-${WeaponId}`;
export function castAsset(skin: CastSheet, kind: "model" | "sprite") {
  const path = kind === "model" ? `models/${skin}.glb` : `sprites/models/${skin}.webp`;
  return `/art/${path}?${revision}`;
}
type Appearance = Pick<UnitPublic,"id" | "name" | "gender" | "portrait">;
function staffArt(id: string) {
  return Object.hasOwn(staff,id) ? staff[id as keyof typeof staff] : undefined;
}

function portraitId(unit: Appearance): CrewPortrait {
  const id = unit.id.replace(/^mem_/, "");
  return unit.portrait ?? crewPortrait((id.startsWith("wire_") ? "" : id) + unit.name, unit.gender === "female");
}

export function modelCrewSkin(unit: Appearance): ModelCrewSkin {
  return staffArt(unit.id)?.skin ?? portraitId(unit);
}

export function crewFaceUrl(id: CrewPortrait) {
  return `/art/crew/${id}.jpg?${revision}`;
}

export function unitFaceUrl(unit: Appearance): string {
  const named = staffArt(unit.id);
  return named ? `/art/${named.portrait}.jpg?${revision}` : crewFaceUrl(portraitId(unit));
}
