/**
 * World-space materials for ground, façades and interiors.
 *
 * Critical: texture matrices must be **shared** (same for every poly of a type).
 * Per-tile translate() causes diamond-edge stitching that worsens under zoom.
 * UV follows geometry coordinates (worldToScreen space, pre-camera zoom) so
 * adjacent tiles share continuous samples on shared edges.
 */
import { Assets, Matrix, Texture } from "pixi.js";

export type GroundTexId = "asphalt" | "sidewalk" | "grass" | "debris";
export type BuildTexId = "brick" | "roof";
export type InteriorTexId = "wood_floor" | "plaster_wall" | "club_carpet" | "club_wall";

const URLS: Record<string, string> = {
  rex: "/art/facades/rex.webp",
  lucky: "/art/facades/lucky.webp",
  motel: "/art/facades/motel.webp",
  factory: "/art/facades/factory.webp",
  asphalt: "/art/city/asphalt.webp?v=11",
  sidewalk: "/art/city/walk.webp?v=11",
  grass: "/art/city/lot.webp?v=11",
  tenement: "/art/city/tenement.webp",
  freight: "/art/city/freight.webp",
  arcade: "/art/city/arcade.webp",
  stone: "/art/city/stone.webp",
  taps: "/art/city/taps.webp?v=11",
  shop: "/art/city/shop.webp?v=11",
  clinic: "/art/city/clinic.webp?v=11",
  velvet: "/art/city/velvet.webp?v=11",
  lounge: "/art/club/show/lounge.webp",
  debris: "/art/textures/debris.jpg",
  brick: "/art/textures/brick.jpg",
  roof: "/art/city/roof.webp?v=11",
  wood_floor: "/art/textures/wood-floor.jpg",
  plaster_wall: "/art/textures/plaster-wall.jpg",
  club_carpet: "/art/textures/club-carpet.jpg",
  club_wall: "/art/textures/club-wall.jpg",
};

let ready = false;
const cache = new Map<string, Texture>();

/** Shared matrices — never per-tile. ~1 texture repeat per N geometry px. */
const MAT = {
  /** Ground: finer grain, continuous across iso diamonds */
  ground: (() => {
    const m = new Matrix();
    // denser: smaller number → more repeats
    m.set(0.42, 0.21, -0.42, 0.21, 0, 0);
    return m;
  })(),
  /** Walls / roofs on building faces */
  wall: (() => {
    const m = new Matrix();
    m.scale(0.35, 0.35);
    return m;
  })(),
  /** Interior floors */
  floor: (() => {
    const m = new Matrix();
    m.set(0.075, 0.0375, -0.075, 0.0375, 0, 0);
    return m;
  })(),
  /** Sparse debris stamps — still global so no seam fight */
  debris: (() => {
    const m = new Matrix();
    m.scale(0.3, 0.3);
    return m;
  })(),
} as const;

export async function loadWorldTextures(): Promise<void> {
  if (ready) return;
  // Independent fallbacks: a missing wall must not disable the entire terrain.
  await Promise.all(Object.entries(URLS).map(async ([id,url]) => {
    try {
      const t=await Assets.load<Texture>(url);
      t.source.addressMode=["grass","asphalt","sidewalk","roof"].includes(id) ? "mirror-repeat" : "repeat";
      t.source.scaleMode="linear";
      t.source.autoGenerateMipmaps=true;
      cache.set(id,t);
    } catch(error) {
      console.warn("[textures] fallback", id, error);
    }
  }));
  ready=true;
}

export function texturesReady(): boolean {
  return ready;
}

export function worldTexture(id: string): Texture | null {
  if (!ready) return null;
  return cache.get(id) ?? null;
}

/** Shared continuous matrix for outdoor ground (road / sidewalk / grass). */
export function isoTileMatrix(_sx?: number, _sy?: number, _scale?: number): Matrix {
  return MAT.ground;
}

/** Shared matrix for building wall / roof faces. */
export function wallFaceMatrix(_sx?: number, _sy?: number, _scale?: number): Matrix {
  return MAT.wall;
}

/** Shared matrix for interior floors. */
export function floorTextureMatrix(): Matrix {
  return MAT.floor;
}

export function debrisTextureMatrix(): Matrix {
  return MAT.debris;
}

export function groundTexForType(type: string): GroundTexId | null {
  if (type === "road" || type === "parking") return "asphalt";
  if (type === "sidewalk") return "sidewalk";
  if (type === "grass") return "grass";
  return null;
}
