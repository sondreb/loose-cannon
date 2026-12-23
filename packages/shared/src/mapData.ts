import { DANCERS, REGULARS, TWISTER, onStage } from "./club.js";
import type { TileType } from "./protocol.js";

export type BuildingKind =
  | "venue"
  | "bar"
  | "shop"
  | "safehouse"
  | "warehouse"
  | "hospital"
  | "gym"
  | "club"
  | "garage"
  | "church"
  | "coldstore";

export interface MapBuildingDef {
  id: string;
  name: string;
  kind: BuildingKind;
  doorX: number;
  doorY: number;
  /** Exterior footprint for 3D isometric drawing (tile coords inclusive) */
  ex0: number;
  ey0: number;
  ex1: number;
  ey1: number;
  /** Visual height in "floors" for renderer */
  stories: number;
  ix0: number;
  iy0: number;
  ix1: number;
  iy1: number;
  spawnX: number;
  spawnY: number;
  exitX: number;
  exitY: number;
  exteriorSpawnX: number;
  exteriorSpawnY: number;
  /** Optional flavor for labels */
  blurb?: string;
  wallColor?: number;
  roofColor?: number;
  accentColor?: number;
}

export interface WorldMapDef {
  width: number;
  height: number;
  tiles: TileType[][];
  buildings: MapBuildingDef[];
  playerSpawn: { x: number; y: number };
  respawnPoints: Array<{ x: number; y: number }>;
  /** World props / activity spots (outdoor) */
  props: Array<{
    id: string;
    kind:
      | "dumpster"
      | "protection"
      | "hydrant"
      | "neon"
      | "car"
      | "crate"
      | "motorcycle"
      | "cone"
      | "phonebooth"
      | "mailbox";
    x: number;
    y: number;
    label?: string;
  }>;
  npcSpawns: Array<{
    id: string;
    name: string;
    x: number;
    y: number;
    role:
      | "bartender"
      | "fixer"
      | "thug"
      | "civilian"
      | "dealer"
      | "doc"
      | "coach"
      | "priest"
      | "mechanic"
      | "regular"
      | "dancer"
      | "smuggler"
      | "companion"
      | "clerk"
      | "icehand";
    buildingId?: string;
    /** Gentleman's club dancer art variant */
    dancerKey?: typeof DANCERS[number]["key"] | typeof DECK_ACTS[number]["key"];
  }>;
  aiPosseSpawns: Array<{
    id: string;
    name: string;
    x: number;
    y: number;
    color: number;
    aggression: number;
    /** Higher = better starter gear for visual threat */
    threat: number;
  }>;
}

function fill(w: number, h: number, t: TileType): TileType[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => t));
}

function rect(
  tiles: TileType[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: TileType,
) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (tiles[y]?.[x] !== undefined) tiles[y][x] = t;
    }
  }
}

function outline(
  tiles: TileType[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: TileType,
) {
  for (let x = x0; x <= x1; x++) {
    tiles[y0][x] = t;
    tiles[y1][x] = t;
  }
  for (let y = y0; y <= y1; y++) {
    tiles[y][x0] = t;
    tiles[y][x1] = t;
  }
}

function shell(
  tiles: TileType[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  doorX: number,
  doorY: number,
) {
  outline(tiles, x0, y0, x1, y1, "wall");
  rect(tiles, x0 + 1, y0 + 1, x1 - 1, y1 - 1, "void");
  if (tiles[doorY]?.[doorX] !== undefined) tiles[doorY][doorX] = "door";
}

function roadH(tiles: TileType[][], y0: number, y1: number, w: number) {
  rect(tiles, 0, y0, w - 1, y1, "road");
  if (y0 > 1) rect(tiles, 0, y0 - 2, w - 1, y0 - 1, "sidewalk");
  if (y1 + 2 < tiles.length) rect(tiles, 0, y1 + 1, w - 1, y1 + 2, "sidewalk");
}

function roadV(tiles: TileType[][], x0: number, x1: number, h: number) {
  rect(tiles, x0, 0, x1, h - 1, "road");
  if (x0 > 1) rect(tiles, x0 - 2, 0, x0 - 1, h - 1, "sidewalk");
  if (x1 + 2 < tiles[0]!.length) rect(tiles, x1 + 1, 0, x1 + 2, h - 1, "sidewalk");
}

function outdoorWalkable(t: TileType): boolean {
  return t === "grass" || t === "road" || t === "sidewalk" || t === "parking";
}

/** Storefronts and freight stacks. One footprint for collision, street art and map. */
export const CITY_BLOCKS = [
  { x: 25, y: 24, w: 7, d: 4, name: "REX", style: "cinema" },
  { x: 24, y: 8, w: 8, d: 6, name: "CITY LAUNDRY", style: "brick" },
  { x: 48, y: 51, w: 7, d: 6, name: "BAIL BONDS", style: "brick" },
  { x: 114, y: 6, w: 13, d: 7, name: "LAST RESORT", style: "motel" },
  { x: 115, y: 27, w: 8, d: 6, name: "LUCKY 7", style: "cinema" },
  { x: 138, y: 27, w: 9, d: 7, name: "ROYAL PALMS", style: "motel" },
  { x: 115, y: 48, w: 9, d: 7, name: "EAST SALVAGE", style: "brick" },
  { x: 139, y: 48, w: 6, d: 2, name: "13", style: "cargo" },
  { x: 147, y: 55, w: 2, d: 5, name: "08", style: "cargo" },
  { x: 115, y: 73, w: 5, d: 2, name: "06", style: "cargo" },
  { x: 123, y: 78, w: 2, d: 6, name: "12", style: "cargo" },
  { x: 140, y: 71, w: 8, d: 7, name: "TIDE FISH CO.", style: "brick" },
  { x: 164, y: 51, w: 4, d: 2, name: "02", style: "cargo" },
] as const;

/** The five neon fronts have custom street art. Interior coordinates are
 * shared like a mission template, with a distinct building layer per shop. */
export const VENUE_ROOM = { x:161, y:28, w:11, h:8 } as const;
export const DAYDREAM = { id:"daydream", name:"Daydream Yacht", doorX:165, doorY:23,
  blurb:"North pier · Free deck party · No fighting" } as const;
export const DECK_ACTS = [
  { key:"marina", name:"Marina Cruz", age:34, x:5.5,
    intro:"Welcome aboard. I’m the captain until somebody asks to see a licence. Leave the guns below and take the floor.",
    story:"I won this boat playing pool with a customs agent. Turns out he was only supposed to be watching it." },
  { key:"rio", name:"Rio Valentine", age:32, x:2.45,
    intro:"See that light across the water? My old boss is still in the office. Let’s give him a wave.",
    story:"Used to count the take at Lucky 7. Now I count to four, and every fourth Friday I send the casino a postcard." },
  { key:"pearl", name:"Pearl West", age:36, x:8.55,
    intro:"That bass line? Recorded it in the engine room. You can feel it right through your shoes.",
    story:"I played piano on a cruise ship. The passengers wanted the same song every night. So I stole the piano and got off here." },
] as const;
export const MARLOWE = { id:"marlowe", name:"Marlowe Vale", age:35, price:150, hotel:"last_resort" } as const;
export const VENUE_SEARCH = { id:"case_search", x:VENUE_ROOM.x+1.6, y:VENUE_ROOM.y+4 };
export const VENUES = [
  { id:"rex_lobby", sign:"REX", name:"REX Cinema", host:"Matinee Max", accent:0xffad52, blurb:"Box office · Double Feature" },
  { id:"laundry", sign:"CITY LAUNDRY", name:"City Laundry", host:"Ivy Suds", accent:0x64ede3, blurb:"Wash away street heat" },
  { id:"last_resort", sign:"LAST RESORT", name:"Last Resort", host:"Rocco Nightshift", accent:0xff936f, blurb:"Crew rest · Meet Marlowe by the lounge" },
  { id:"lucky_7", sign:"LUCKY 7", name:"Lucky 7", host:"Cherry Chips", accent:0xff69b0, blurb:"Three reels · $10 a pull" },
  { id:"royal_palms", sign:"ROYAL PALMS", name:"Royal Palms", host:"Jade Keys", accent:0x7cf7b7, blurb:"Concierge · Crash Pad cash transfers" },
] as const;

export const QUAY_X = 158;
export const AVENUES = [16, 38, 60, 84, 108, 130, 152];
export const STREETS = [18, 40, 62];

export function createSkidrowMap(): WorldMapDef {
  const width = 176;
  const height = 90;
  const tiles = fill(width, height, "grass");

  // Road grid (multi-avenue)
  rect(tiles, 110, 0, QUAY_X - 1, 37, "sidewalk");
  rect(tiles, 110, 38, QUAY_X - 1, 89, "parking");
  rect(tiles, 23, 23, 35, 31, "parking");
  for (const x of AVENUES) roadV(tiles, x, x + 3, height);
  for (const y of STREETS) roadH(tiles, y, y + 3, width);
  // Keep cross streets continuous instead of painting sidewalks across the lanes.
  for (const x of AVENUES) for (const y of STREETS) rect(tiles, x, y - 2, x + 3, y + 5, "road");

  // Open water and four navigable piers, joined by a narrow catwalk in the south.
  rect(tiles, QUAY_X, 0, width - 1, height - 1, "void");
  rect(tiles, QUAY_X, 16, 171, 23, "parking");
  rect(tiles, QUAY_X, 49, 173, 56, "parking");
  rect(tiles, QUAY_X, 62, 171, 66, "parking");
  rect(tiles, QUAY_X, 74, 171, 81, "parking");
  rect(tiles, 168, 56, 170, 74, "parking");
  for (const b of CITY_BLOCKS) rect(tiles, b.x, b.y, b.x + b.w - 1, b.y + b.d - 1, "wall");

  // Parking lot (mid-south)
  rect(tiles, 44, 70, 58, 82, "parking");
  rect(tiles, 44, 70, 58, 70, "sidewalk");

  // --- Exterior shells ---
  shell(tiles, 4, 6, 12, 14, 8, 14); // Rusty Nail
  shell(tiles, 46, 6, 56, 14, 51, 14); // Pawn-O-Matic
  shell(tiles, 68, 6, 78, 14, 73, 14); // Doc's Stitch Hut
  shell(tiles, 90, 8, 102, 16, 96, 16); // Iron Temple Gym

  shell(tiles, 4, 26, 12, 34, 8, 26); // Crash pad
  shell(tiles, 46, 26, 60, 38, 53, 26); // Warehouse
  shell(tiles, 70, 28, 80, 36, 70, 32); // Chop Shop garage
  shell(tiles, 90, 28, 102, 36, 96, 28); // The Titty Twister (club)

  shell(tiles, 88, 48, 102, 58, 88, 53); // Cold Storage (docks freezer bay)
  shell(tiles, 22, 48, 32, 58, 27, 48); // Our Lady of Bad Decisions
  shell(tiles, 4, 70, 14, 80, 9, 70); // Southside Liquor (shop2)
  shell(tiles, 68, 70, 80, 82, 74, 70); // Ammo & Alibis (gun shop)
  shell(tiles, 137, 7, 146, 14, 142, 14);
  shell(tiles, 115, 81, 120, 86, 118, 86);

  // The exchange and the dock clinic each have a private interior pocket.
  outline(tiles, 112, 0, 121, 5, "wall");
  rect(tiles, 113, 1, 120, 4, "floor");
  tiles[5][117] = "door";
  tiles[2][114] = "shop";
  outline(tiles, 138, 0, 147, 5, "wall");
  rect(tiles, 139, 1, 146, 4, "floor");
  tiles[5][143] = "door";
  tiles[2][140] = "hospital";

  // --- Interiors (map rim pockets) ---
  // Bar
  rect(tiles, 1, 1, 10, 7, "floor");
  outline(tiles, 1, 1, 10, 7, "wall");
  rect(tiles, 2, 2, 9, 6, "floor");
  tiles[7][5] = "door";
  tiles[3][2] = "bar";
  tiles[4][2] = "bar";

  // Pawn
  rect(tiles, 98, 1, 108, 7, "floor");
  outline(tiles, 98, 1, 108, 7, "wall");
  rect(tiles, 99, 2, 107, 6, "floor");
  tiles[7][103] = "door";
  tiles[3][100] = "shop";
  tiles[3][101] = "shop";

  // Hospital
  rect(tiles, 1, 82, 10, 88, "floor");
  outline(tiles, 1, 82, 10, 88, "wall");
  rect(tiles, 2, 83, 9, 87, "floor");
  tiles[82][5] = "door";
  tiles[85][3] = "hospital";

  // Gym
  rect(tiles, 98, 82, 108, 88, "floor");
  outline(tiles, 98, 82, 108, 88, "wall");
  rect(tiles, 99, 83, 107, 87, "floor");
  tiles[82][103] = "door";
  tiles[85][105] = "gym";

  // Safehouse
  rect(tiles, 12, 1, 20, 6, "floor");
  outline(tiles, 12, 1, 20, 6, "wall");
  rect(tiles, 13, 2, 19, 5, "floor");
  tiles[6][16] = "door";

  // Warehouse interior
  rect(tiles, 22, 82, 32, 88, "floor");
  outline(tiles, 22, 82, 32, 88, "wall");
  rect(tiles, 23, 83, 31, 87, "floor");
  tiles[82][27] = "door";

  const club = TWISTER;
  const right = club.x+club.w, bottom = club.y+club.h;
  outline(tiles, club.x-1, club.y-1, right, bottom, "wall");
  for (let x=0; x<club.w; x++) for (let y=0; y<club.h; y++) {
    tiles[club.y+y]![club.x+x] = onStage(x,y) ? "wall" : "floor";
  }
  tiles[bottom]![club.x+6] = "door";
  tiles[club.y+10]![club.x+2] = "bar";

  // Garage
  rect(tiles, 46, 82, 56, 88, "floor");
  outline(tiles, 46, 82, 56, 88, "wall");
  rect(tiles, 47, 83, 55, 87, "floor");
  tiles[82][51] = "door";

  // Cold storage interior (dock freezer bay — private mission template)
  rect(tiles, 82, 82, 92, 88, "floor");
  outline(tiles, 82, 82, 92, 88, "wall");
  rect(tiles, 83, 83, 91, 87, "floor");
  tiles[82][87] = "door";

  // Church
  rect(tiles, 58, 1, 68, 6, "floor");
  outline(tiles, 58, 1, 68, 6, "wall");
  rect(tiles, 59, 2, 67, 5, "floor");
  tiles[6][63] = "door";

  // Gun shop interior
  rect(tiles, 70, 82, 80, 88, "floor");
  outline(tiles, 70, 82, 80, 88, "wall");
  rect(tiles, 71, 83, 79, 87, "floor");
  tiles[82][75] = "door";
  tiles[85][73] = "shop";
  tiles[85][74] = "shop";

  // Liquor store interior
  rect(tiles, 82, 1, 92, 6, "floor");
  outline(tiles, 82, 1, 92, 6, "wall");
  rect(tiles, 83, 2, 91, 5, "floor");
  tiles[6][87] = "door";
  tiles[3][85] = "shop";

  const buildings: MapBuildingDef[] = [
    {
      id: "sunset_exchange", name: "Sunset Exchange", kind: "shop",
      ex0: 137, ey0: 7, ex1: 146, ey1: 14, stories: 2,
      doorX: 142, doorY: 14, exteriorSpawnX: 142, exteriorSpawnY: 15,
      ix0: 113, iy0: 1, ix1: 120, iy1: 4, spawnX: 117, spawnY: 3, exitX: 117, exitY: 5,
      blurb: "Pawn it before the cops find it.",
    },
    {
      id: "dock_clinic", name: "Last Aid", kind: "hospital",
      ex0: 115, ey0: 81, ex1: 120, ey1: 86, stories: 1,
      doorX: 118, doorY: 86, exteriorSpawnX: 118, exteriorSpawnY: 87,
      ix0: 139, iy0: 1, ix1: 146, iy1: 4, spawnX: 143, spawnY: 3, exitX: 143, exitY: 5,
      blurb: "Industrial staples. Medical prices.",
    },
    {
      id: "bar_rusty",
      name: "The Rusty Nail",
      kind: "bar",
      doorX: 8,
      doorY: 14,
      ex0: 4,
      ey0: 6,
      ex1: 12,
      ey1: 14,
      stories: 2,
      ix0: 2,
      iy0: 2,
      ix1: 9,
      iy1: 6,
      spawnX: 5,
      spawnY: 5,
      exitX: 5,
      exitY: 7,
      exteriorSpawnX: 8,
      exteriorSpawnY: 15,
      blurb: "Where careers go to drink",
      wallColor: 0x3a2820,
      roofColor: 0x1a1210,
      accentColor: 0xc04030,
    },
    {
      id: "shop_pawn",
      name: "Pawn-O-Matic",
      kind: "shop",
      doorX: 51,
      doorY: 14,
      ex0: 46,
      ey0: 6,
      ex1: 56,
      ey1: 14,
      stories: 2,
      ix0: 99,
      iy0: 2,
      ix1: 107,
      iy1: 6,
      spawnX: 103,
      spawnY: 5,
      exitX: 103,
      exitY: 7,
      exteriorSpawnX: 51,
      exteriorSpawnY: 15,
      blurb: "Cash only, no refunds",
      wallColor: 0x2a3040,
      roofColor: 0x151820,
      accentColor: 0xc9a227,
    },
    {
      id: "hospital",
      name: "Doc's Stitch Hut",
      kind: "hospital",
      doorX: 73,
      doorY: 14,
      ex0: 68,
      ey0: 6,
      ex1: 78,
      ey1: 14,
      stories: 3,
      ix0: 2,
      iy0: 83,
      ix1: 9,
      iy1: 87,
      spawnX: 5,
      spawnY: 85,
      exitX: 5,
      exitY: 82,
      exteriorSpawnX: 73,
      exteriorSpawnY: 15,
      blurb: "We accept cash & threats",
      wallColor: 0x3a4850,
      roofColor: 0x1a2028,
      accentColor: 0xe05050,
    },
    {
      id: "gym",
      name: "Iron Temple",
      kind: "gym",
      doorX: 96,
      doorY: 16,
      ex0: 90,
      ey0: 8,
      ex1: 102,
      ey1: 16,
      stories: 2,
      ix0: 99,
      iy0: 83,
      ix1: 107,
      iy1: 87,
      spawnX: 103,
      spawnY: 85,
      exitX: 103,
      exitY: 82,
      exteriorSpawnX: 96,
      exteriorSpawnY: 17,
      blurb: "Guts for sale",
      wallColor: 0x3a3428,
      roofColor: 0x1a1810,
      accentColor: 0xe0a030,
    },
    {
      id: "safehouse",
      name: "Your Crash Pad",
      kind: "safehouse",
      doorX: 8,
      doorY: 26,
      ex0: 4,
      ey0: 26,
      ex1: 12,
      ey1: 34,
      stories: 2,
      ix0: 13,
      iy0: 2,
      ix1: 19,
      iy1: 5,
      spawnX: 16,
      spawnY: 4,
      exitX: 16,
      exitY: 6,
      exteriorSpawnX: 8,
      exteriorSpawnY: 25,
      wallColor: 0x2a2830,
      roofColor: 0x121018,
      accentColor: 0x60c080,
    },
    {
      id: "warehouse",
      name: "Old Warehouse",
      kind: "warehouse",
      doorX: 53,
      doorY: 26,
      ex0: 46,
      ey0: 26,
      ex1: 60,
      ey1: 38,
      stories: 2,
      ix0: 23,
      iy0: 83,
      ix1: 31,
      iy1: 87,
      spawnX: 27,
      spawnY: 85,
      // Door tile is y=82; extract check uses this. Walk onto y=83 under the door.
      exitX: 27,
      exitY: 82,
      exteriorSpawnX: 53,
      exteriorSpawnY: 25,
      blurb: "Pallets, secrets, and whatever fell off a truck",
      wallColor: 0x3a3a30,
      roofColor: 0x1a1a14,
      accentColor: 0x888860,
    },
    {
      id: "club_neon",
      name: "The Titty Twister",
      kind: "club",
      doorX: 96,
      doorY: 28,
      ex0: 90,
      ey0: 28,
      ex1: 102,
      ey1: 36,
      stories: 3,
      ix0: club.x,
      iy0: club.y,
      ix1: right-1,
      iy1: bottom-1,
      spawnX: club.x+6,
      spawnY: bottom-2,
      exitX: club.x+6,
      exitY: bottom,
      exteriorSpawnX: 96,
      exteriorSpawnY: 27,
      blurb: "Five floor shows · High Low · jukebox",
      wallColor: 0x2a1020,
      roofColor: 0x100810,
      accentColor: 0xff40aa,
    },
    {
      id: "garage",
      name: "Chop Shop",
      kind: "garage",
      doorX: 70,
      doorY: 32,
      ex0: 70,
      ey0: 28,
      ex1: 80,
      ey1: 36,
      stories: 1,
      ix0: 47,
      iy0: 83,
      ix1: 55,
      iy1: 87,
      spawnX: 51,
      spawnY: 85,
      exitX: 51,
      exitY: 82,
      exteriorSpawnX: 69,
      exteriorSpawnY: 32,
      blurb: "Wheels fall off free",
      wallColor: 0x3a3a3a,
      roofColor: 0x222,
      accentColor: 0x60a0e0,
    },
    {
      id: "coldstore",
      name: "Cold Storage",
      kind: "coldstore",
      doorX: 88,
      doorY: 53,
      ex0: 88,
      ey0: 48,
      ex1: 102,
      ey1: 58,
      stories: 2,
      ix0: 83,
      iy0: 83,
      ix1: 91,
      iy1: 87,
      spawnX: 87,
      spawnY: 85,
      // Door tile is y=82; extract walks onto the seal
      exitX: 87,
      exitY: 82,
      exteriorSpawnX: 87,
      exteriorSpawnY: 53,
      blurb: "Everything keeps. Including grudges.",
      wallColor: 0x2a3848,
      roofColor: 0x121820,
      accentColor: 0x60d0ff,
    },
    {
      id: "church",
      name: "Our Lady of Bad Decisions",
      kind: "church",
      doorX: 27,
      doorY: 48,
      ex0: 22,
      ey0: 48,
      ex1: 32,
      ey1: 58,
      stories: 3,
      ix0: 59,
      iy0: 2,
      ix1: 67,
      iy1: 5,
      spawnX: 63,
      spawnY: 4,
      exitX: 63,
      exitY: 6,
      exteriorSpawnX: 27,
      exteriorSpawnY: 47,
      blurb: "Forgiveness $50",
      wallColor: 0x4a4038,
      roofColor: 0x2a2018,
      accentColor: 0xc9a227,
    },
    {
      id: "shop_gun",
      name: "Ammo & Alibis",
      kind: "shop",
      doorX: 74,
      doorY: 70,
      ex0: 68,
      ey0: 70,
      ex1: 80,
      ey1: 82,
      stories: 2,
      ix0: 71,
      iy0: 83,
      ix1: 79,
      iy1: 87,
      spawnX: 75,
      spawnY: 85,
      exitX: 75,
      exitY: 82,
      exteriorSpawnX: 74,
      exteriorSpawnY: 69,
      blurb: "Bullets & excuses",
      wallColor: 0x2a3028,
      roofColor: 0x141810,
      accentColor: 0x80c040,
    },
    {
      id: "shop_liquor",
      name: "Southside Liquor",
      kind: "shop",
      doorX: 9,
      doorY: 70,
      ex0: 4,
      ey0: 70,
      ex1: 14,
      ey1: 80,
      stories: 1,
      ix0: 83,
      iy0: 2,
      ix1: 91,
      iy1: 5,
      spawnX: 87,
      spawnY: 4,
      exitX: 87,
      exitY: 6,
      exteriorSpawnX: 9,
      exteriorSpawnY: 69,
      blurb: "Courage in a bottle",
      wallColor: 0x3a2830,
      roofColor: 0x1a1018,
      accentColor: 0xc060a0,
    },
  ];

  const room = VENUE_ROOM;
  outline(tiles,room.x-1,room.y-1,room.x+room.w,room.y+room.h,"wall");
  rect(tiles,room.x,room.y,room.x+room.w-1,room.y+room.h-1,"floor");
  // Back counters and the machines on the left cannot be walked through.
  rect(tiles,room.x,room.y,room.x+room.w-1,room.y,"wall");
  rect(tiles,room.x,room.y+1,room.x,room.y+room.h-2,"wall");
  rect(tiles,room.x+9,room.y+3,room.x+10,room.y+6,"wall");
  tiles[room.y+room.h][room.x+5]="door";
  for(const v of VENUES) {
    const b=CITY_BLOCKS.find(b=>b.name===v.sign)!;
    const doorX=b.x+Math.floor(b.w/2),doorY=b.y+b.d-1;
    tiles[doorY][doorX]="door";
    buildings.push({
      id:v.id,name:v.name,kind:"venue",doorX,doorY,
      ex0:b.x,ey0:b.y,ex1:b.x+b.w-1,ey1:doorY,stories:2,
      ix0:room.x,iy0:room.y,ix1:room.x+room.w-1,iy1:room.y+room.h-1,
      spawnX:room.x+5.5,spawnY:room.y+5.8,exitX:room.x+5,exitY:room.y+room.h,
      exteriorSpawnX:doorX,exteriorSpawnY:doorY+1,blurb:v.blurb,accentColor:v.accent,
    });
  }

  // The gangway connects the last row of the north pier to a private deck layer.
  tiles[DAYDREAM.doorY][DAYDREAM.doorX]="door";
  buildings.push({
    ...DAYDREAM,kind:"venue",ex0:160,ey0:23,ex1:171,ey1:27,stories:1,
    ix0:room.x,iy0:room.y,ix1:room.x+room.w-1,iy1:room.y+room.h-1,
    spawnX:room.x+5.5,spawnY:room.y+5.8,exitX:room.x+5,exitY:room.y+room.h,
    exteriorSpawnX:DAYDREAM.doorX,exteriorSpawnY:DAYDREAM.doorY-1,accentColor:0x48f5ea,
  });

  const respawnPoints: Array<{ x: number; y: number }> = [];
  for (let y = 10; y < height - 10; y += 4) {
    for (let x = 10; x < width - 10; x += 4) {
      const t = tiles[y]![x]!;
      if (outdoorWalkable(t)) respawnPoints.push({ x: x + 0.5, y: y + 0.5 });
    }
  }

  const props: WorldMapDef["props"] = [
    { id: "wire_start", kind: "phonebooth", x: 38, y: 27, label: "The Dead Line" },
    { id: "wire_motel", kind: "phonebooth", x: 125, y: 16, label: "Last Resort Motel" },
    { id: "wire_mail", kind: "mailbox", x: 149, y: 24, label: "Sunset post" },
    { id: "wire_pier", kind: "crate", x: 157, y: 54, label: "Pier 13 drop" },
    { id: "cab_rex", kind: "car", x: 29, y: 30, label: "Matinee getaway" },
    { id: "sun_bike", kind: "motorcycle", x: 113, y: 16, label: "Honeymoon special" },
    { id: "sun_box", kind: "dumpster", x: 127, y: 28, label: "Casino rejects" },
    { id: "cab_sun", kind: "car", x: 119, y: 17, label: "Meter still running" },
    { id: "sun_plug", kind: "hydrant", x: 134, y: 22, label: "Street shower" },
    { id: "sun_auto", kind: "car", x: 143, y: 24, label: "Wedding limo" },
    { id: "sun_case", kind: "crate", x: 168, y: 21, label: "Lost luggage" },
    { id: "sun_sign", kind: "neon", x: 113, y: 33, label: "JACKPOT" },
    { id: "sun_drop", kind: "mailbox", x: 135, y: 10, label: "Divorce papers" },
    { id: "tide_bike", kind: "motorcycle", x: 127, y: 45, label: "Dock runner" },
    { id: "tide_tax", kind: "protection", x: 121, y: 58, label: "Union dues" },
    { id: "tide_plug", kind: "hydrant", x: 135, y: 61, label: "Salt water" },
    { id: "tide_box", kind: "crate", x: 142, y: 53, label: "Customs seizure" },
    { id: "tide_auto", kind: "car", x: 115, y: 68, label: "Salvage title" },
    { id: "tide_phone", kind: "phonebooth", x: 129, y: 74, label: "Coast guard hotline" },
    { id: "tide_bin", kind: "dumpster", x: 149, y: 78, label: "Fish guts" },
    { id: "tide_fee", kind: "protection", x: 168, y: 64, label: "Harbor master" },
    { id: "tide_crate", kind: "crate", x: 165, y: 79, label: "Under the table catch" },
    { id: "tide_skiff", kind: "motorcycle", x: 162, y: 54, label: "Pier courier" },
    // Safe downtown — denser street clutter (combat-scene energy)
    { id: "d1", kind: "dumpster", x: 14, y: 22, label: "Dumpster of Destiny" },
    { id: "d1b", kind: "dumpster", x: 34, y: 26, label: "Alley buffet" },
    { id: "n2", kind: "neon", x: 50, y: 12, label: "PAWN" },
    { id: "n2b", kind: "neon", x: 10, y: 18, label: "LIQUOR" },
    // Hydrants: 1–2 per district block (not a seed column on every sidewalk)
    { id: "h1", kind: "hydrant", x: 22, y: 23, label: "Downtown plug" },
    { id: "h1b", kind: "hydrant", x: 48, y: 17, label: "Pawn block plug" },
    { id: "cr1", kind: "crate", x: 44, y: 28, label: "Definitely not guns" },
    { id: "taxi1", kind: "car", x: 38, y: 20, label: "Checker cab (retired)" },
    { id: "cone1", kind: "cone", x: 18, y: 19 },
    { id: "cone2", kind: "cone", x: 41, y: 21 },
    { id: "phone1", kind: "phonebooth", x: 28, y: 22, label: "Last working booth" },
    { id: "mail1", kind: "mailbox", x: 46, y: 18, label: "Federal pigeonhole" },
    { id: "cone0", kind: "cone", x: 36, y: 24, label: "Union property" },
    // War zone
    { id: "d2", kind: "dumpster", x: 55, y: 45, label: "Smells like opportunity" },
    { id: "d3", kind: "dumpster", x: 88, y: 50, label: "Industrial salad" },
    { id: "d4", kind: "dumpster", x: 22, y: 52, label: "Evidence disposal" },
    { id: "p1", kind: "protection", x: 30, y: 48, label: "Protection Corner" },
    { id: "p2", kind: "protection", x: 72, y: 48, label: "Toll Booth (unofficial)" },
    { id: "p3", kind: "protection", x: 50, y: 66, label: "Parking Racket" },
    { id: "c1", kind: "car", x: 48, y: 74, label: "Rusty Coupe" },
    { id: "c2", kind: "car", x: 52, y: 78, label: "No plates, no problems" },
    { id: "c3", kind: "car", x: 56, y: 72, label: "Chop candidate" },
    { id: "c4", kind: "car", x: 40, y: 42, label: "Bullet magnet taxi" },
    { id: "c5", kind: "car", x: 62, y: 44, label: "Abandoned sedan" },
    { id: "bike1", kind: "motorcycle", x: 46, y: 46, label: "Burning hog" },
    { id: "bike2", kind: "motorcycle", x: 80, y: 52, label: "Chopper of regret" },
    { id: "n1", kind: "neon", x: 94, y: 58, label: "OPEN" },
    { id: "n3", kind: "neon", x: 26, y: 50, label: "LOANS" },
    { id: "n4", kind: "neon", x: 70, y: 62, label: "24HR" },
    { id: "h2", kind: "hydrant", x: 58, y: 48, label: "War plug" },
    { id: "h2b", kind: "hydrant", x: 74, y: 44, label: "Fringe plug" },
    { id: "cr2", kind: "crate", x: 58, y: 50, label: "Still not guns" },
    { id: "cone3", kind: "cone", x: 39, y: 41 },
    { id: "cone4", kind: "cone", x: 61, y: 43 },
    { id: "phone2", kind: "phonebooth", x: 16, y: 46, label: "Bulletproof glass (not)" },
    { id: "mail2", kind: "mailbox", x: 54, y: 48, label: "War mail" },
    { id: "phone3", kind: "phonebooth", x: 68, y: 54, label: "Collect-call cathedral" },
    { id: "mail3", kind: "mailbox", x: 78, y: 46, label: "Docks dropbox" },
    // Docks — cold storage street dressing
    { id: "n5", kind: "neon", x: 86, y: 52, label: "COLD" },
    { id: "cr3", kind: "crate", x: 84, y: 56, label: "Keep frozen (or else)" },
    { id: "cone5", kind: "cone", x: 87, y: 50, label: "Ice hazard" },
    { id: "h3", kind: "hydrant", x: 92, y: 56, label: "Frost valve" },
  ];

  return {
    width,
    height,
    tiles,
    buildings,
    // Start in safe downtown (north of war line ~y38)
  playerSpawn: { x: 40, y: 30 },
    respawnPoints,
    props,
    npcSpawns: [
      {id:MARLOWE.id,name:MARLOWE.name,role:"companion",x:room.x+8.1,y:room.y+4.6,buildingId:MARLOWE.hotel},
      ...DECK_ACTS.map(a=>({id:"deck_"+a.key,name:a.name,dancerKey:a.key,role:"dancer" as const,
        x:room.x+a.x,y:room.y+2,buildingId:DAYDREAM.id})),
      ...VENUES.map(v=>({id:"clerk_"+v.id,name:v.host,x:room.x+5.5,y:room.y+1.65,role:"clerk" as const,buildingId:v.id})),
      { id:"ped_courier", name:"Eddie the Courier", x:43.5, y:32.5, role:"civilian" },
      { id:"ped_nurse", name:"May Nightshift", x:23.5, y:23.5, role:"civilian" },
      { id:"ped_judge", name:"Judge Bloom", x:89.5, y:28.5, role:"civilian" },
      { id:"ped_stylist", name:"Ivy Scissors", x:124.5, y:22.5, role:"civilian" },
      { id:"ped_valet", name:"Stan the Valet", x:38.5, y:42.5, role:"civilian" },
      { id:"ped_chef", name:"Rosa Marinara", x:53.5, y:42.5, role:"civilian" },
      { id:"ped_tech", name:"Gus on Call", x:80.5, y:46.5, role:"civilian" },
      { id:"ped_bookie", name:"Betty Two Slips", x:112.5, y:43.5, role:"civilian" },
      { id: "npc_sunset", name: "Two Buck Chuck", x: 114.5, y: 2.5, role: "dealer", buildingId: "sunset_exchange" },
      { id: "npc_staples", name: "Doc Staples", x: 140.5, y: 2.5, role: "doc", buildingId: "dock_clinic" },
      { id: "npc_street9", name: "Motel Mo", x: 114.5, y: 23.5, role: "thug" },
      { id: "npc_street10", name: "Penny Slots", x: 134.5, y: 16.5, role: "thug" },
      { id: "npc_street11", name: "Jack Potts", x: 154.5, y: 27.5, role: "thug" },
      { id: "npc_boardwalk", name: "Salty Lou", x: 161.5, y: 18.5, role: "dealer" },
      { id: "npc_bartender", name: "Vince the Barman", x: 3, y: 3, role: "bartender", buildingId: "bar_rusty" },
      { id: "npc_fixer", name: "Rita Fix", x: 7, y: 4, role: "fixer", buildingId: "bar_rusty" },
      { id: "npc_dealer", name: "Pawnshop Phil", x: 100.5, y: 3.2, role: "dealer", buildingId: "shop_pawn" },
      { id: "npc_doc", name: "Doc Bandage", x: 3.5, y: 85, role: "doc", buildingId: "hospital" },
      { id: "npc_coach", name: "Coach Brick", x: 105, y: 85, role: "coach", buildingId: "gym" },
      { id: "npc_priest", name: "Father Trouble", x: 63, y: 3, role: "priest", buildingId: "church" },
      { id: "npc_mech", name: "Grease Tony", x: 51, y: 85, role: "mechanic", buildingId: "garage" },
      { id: "npc_dock", name: "Pallet Pete", x: 25, y: 85, role: "smuggler", buildingId: "warehouse" },
      { id: "npc_frost", name: "Frost Ida", x: 85, y: 85, role: "icehand", buildingId: "coldstore" },
      { id: "npc_gun", name: "Caliber Kate", x: 74, y: 85, role: "dealer", buildingId: "shop_gun" },
      { id: "npc_booze", name: "Bottle Bob", x: 86, y: 3, role: "dealer", buildingId: "shop_liquor" },
      { id: "npc_club", name: "Venus Static", x: club.x+2.5, y: club.y+10.7, role: "bartender", buildingId: "club_neon" },
      // Outdoor fence hustle (no shop building — dialogue deals only)
      { id: "npc_fence", name: "Fence Frankie", x: 36, y: 20, role: "dealer" },
      ...REGULARS.map(r => ({
        id:r.id, name:r.name, x:club.x+r.x, y:club.y+r.y, role:"regular" as const, buildingId:"club_neon",
      })),
      ...DANCERS.map(d => ({
        id: "npc_dancer_"+d.key, name:d.name, dancerKey:d.key,
        x:club.x+d.x, y:club.y+d.y, role:"dancer" as const, buildingId:"club_neon",
      })),
      // Recruitable street meat — SAFE DOWNTOWN only (y well below SAFE_Y_MAX≈38).
      // Never place hireables in the war zone; deep-war specials are mission NPCs / AI gangs.
      // Walkable road/sidewalk/grass; clear of phone1(28,22) / fence(36,20) / mail1(46,18).
      // Server loiters them near anchors (some barely move).
      { id: "npc_street", name: "Corner Carl", x: 22.5, y: 28.5, role: "thug" },
      { id: "npc_street2", name: "Alley Ace", x: 16.5, y: 24.5, role: "thug" },
      { id: "npc_street3", name: "Meter Maid Mayhem", x: 42.5, y: 24.5, role: "thug" },
      { id: "npc_street4", name: "Quiet Quentin", x: 30.5, y: 32.5, role: "thug" },
      { id: "npc_street5", name: "Bench Benny", x: 54.5, y: 24.5, role: "thug" },
      { id: "npc_street6", name: "Stoop Sally", x: 34.5, y: 28.5, role: "thug" },
      { id: "npc_street7", name: "Roxy Switch", x: 66.5, y: 30.5, role: "thug" },
      { id: "npc_street8", name: "Dutch Dumpster", x: 70.5, y: 24.5, role: "thug" },
    ],
    // Rival gangs only in WAR ZONE (y >= SAFE_Y_MAX ≈ 38) — keep clear of the line.
    // High-reward mission targets live here via job board / instance layers, not street hire.
    // Names/aggression/threat mirror packages/shared/src/gangs.ts profiles (gear + role bias live there).
    // Deep war only (y ≥ 50; safe line is y=38). Server also snaps to walkable +6 south of line.
    aiPosseSpawns: [
      { id: "ai_tide", name: "Tide Boys", x: 157, y: 58, color: 0x35cbcb, aggression: 0.58, threat: 2 },
      { id: "ai_salvage", name: "The Repo Men", x: 121, y: 62, color: 0xf49443, aggression: 0.48, threat: 2 },
      { id: "ai_hook", name: "Hook and Line", x: 144, y: 81, color: 0xb583ee, aggression: 0.64, threat: 3 },
      { id: "ai_rats", name: "Rail Rats", x: 38, y: 58, color: 0x8a4, aggression: 0.52, threat: 2 },
      { id: "ai_south", name: "Southside Slicks", x: 74, y: 72, color: 0xc84, aggression: 0.55, threat: 3 },
      { id: "ai_west", name: "West End Wreckers", x: 14, y: 66, color: 0x6a8, aggression: 0.58, threat: 2 },
      { id: "ai_lot", name: "Lot Lizards MC", x: 52, y: 80, color: 0x886, aggression: 0.48, threat: 3 },
      { id: "ai_church", name: "Choir of Pain", x: 28, y: 68, color: 0xa55, aggression: 0.32, threat: 2 },
      { id: "ai_docks", name: "Pier Punchers", x: 80, y: 68, color: 0x48a, aggression: 0.55, threat: 2 },
      { id: "ai_neon", name: "Neon Vipers", x: 96, y: 74, color: 0xf0c, aggression: 0.62, threat: 4 },
      { id: "ai_chrome", name: "Chrome Fists", x: 56, y: 62, color: 0xa6a, aggression: 0.6, threat: 3 },
      { id: "ai_dogs", name: "The Dumpster Dogs", x: 18, y: 76, color: 0xc44, aggression: 0.72, threat: 1 },
    ],
  };
}

export function isBlockedTile(t: TileType): boolean {
  return t === "wall" || t === "void";
}

export function tileColor(t: TileType): number {
  switch (t) {
    case "grass":
      return 0x4a5a32;
    case "road":
      return 0x3a3a44;
    case "sidewalk":
      return 0x6a655c;
    case "parking":
      return 0x3a3a48;
    case "wall":
      return 0x2a2520;
    case "floor":
      return 0x4a4038;
    case "door":
      return 0x8a5a2a;
    case "bar":
      return 0x6a3030;
    case "shop":
      return 0x30506a;
    case "hospital":
      return 0x405060;
    case "gym":
      return 0x4a4030;
    case "void":
      return 0x101010;
    default:
      return 0x333333;
  }
}
