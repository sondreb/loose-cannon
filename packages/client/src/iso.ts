import { TILE_H, TILE_W, type BuildingPublic } from "@loose-cannon/shared";

export function worldToScreen(x: number, y: number): { sx: number; sy: number } {
  return {
    sx: (x - y) * (TILE_W / 2),
    sy: (x + y) * (TILE_H / 2),
  };
}

/** Project offsets in tiles along the wall, starting at the outer edge of the door tile. */
export function entranceWall(b: BuildingPublic) {
  // North and west entries use the rear label and building cutaway.
  if (b.doorY === b.ey0 || b.doorX === b.ex0) return null;
  const x = b.doorX + .5, y = b.doorY + .5;
  if (b.doorY === b.ey1) return (along: number) => worldToScreen(x + along, y + .5);
  if (b.doorX === b.ex1) return (along: number) => worldToScreen(x + .5, y + along);
  return null;
}

/** Pure inverse of worldToScreen (no camera). Prefer WorldView.screenToWorld for input. */
export function screenToWorld(sx: number, sy: number, camX = 0, camY = 0): { x: number; y: number } {
  const lx = sx + camX;
  const ly = sy + camY;
  const x = ly / TILE_H + lx / TILE_W;
  const y = ly / TILE_H - lx / TILE_W;
  return { x, y };
}
