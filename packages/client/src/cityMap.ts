import {
  AVENUES,
  createSkidrowMap,
  QUAY_X,
  STREETS,
  districtAt,
  findGridPath,
  nearestWalkableTile,
  SAFE_Y_MAX,
  wireStops,
  type Vec2,
  type WorldSnapshot,
} from "@loose-cannon/shared";
import "./cityMap.css";

type Stop = Vec2 & {
  id: string;
  label: string;
  detail?: string;
  index?: number;
  goal?: boolean;
};

const canvas = document.getElementById("districtMapCanvas") as HTMLCanvasElement;
const list = document.getElementById("districtMapList")!;
const walk = document.getElementById("cityMapGo") as HTMLButtonElement;
const route = document.getElementById("cityMapRoute")!;
const title = document.getElementById("cityMapTarget")!;

// Server snapshots omit floor data after login. Use the shared, deterministic outdoor
// grid for the street print and route previews only. Orders still go through map.ping.
const city = createSkidrowMap();
const scale = 5;
const w = city.width * scale;
const h = city.height * scale;
const paper = document.createElement("canvas");
canvas.width = paper.width = w * 2;
canvas.height = paper.height = h * 2;

function walkable(x: number, y: number): boolean {
  const t = city.tiles[y]?.[x];
  return t === "grass" || t === "sidewalk" || t === "parking" || t === "road" || t === "door";
}

function street(x: number, y: number): Vec2 | null {
  const tile = nearestWalkableTile(x, y, walkable, 8);
  return tile && { x: tile.x + 0.5, y: tile.y + 0.5 };
}

const places: Stop[] = city.buildings.map((b, i) => ({
  id: b.id, label: b.name, index: i + 1, detail:b.kind==="venue"?b.blurb:undefined,
  x: b.exteriorSpawnX + 0.5, y: b.exteriorSpawnY + 0.5,
}));

function destinations(s: WorldSnapshot): Stop[] {
  const stops: Stop[] = [];
  const job = s.mission;
  if (job && !job.instanced && job.hintX != null && job.hintY != null) {
    const point = street(job.hintX, job.hintY);
    if (point) stops.push({ ...point, id: job.id, label: job.title, detail: "Active contract", goal: true });
  }
  for (const stop of wireStops(s.you.wire ?? "ringing")) {
    const prop = (s.props.length ? s.props : city.props).find(p => p.id === stop.id);
    if (prop) stops.push({ ...stop, x: prop.x + 0.5, y: prop.y + 0.5, goal: true, detail: stop.payoff });
  }
  stops.push(...places);
  for (const d of s.districts) {
    const center = street((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2);
    if (center) stops.push({ ...center, id: d.id, label: d.name, detail: d.landmark });
  }
  return stops;
}

function drawPaper(s: WorldSnapshot, compact: boolean): void {
  const ctx = paper.getContext("2d")!;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  // Sea and tidal marks show through the cutouts between piers.
  ctx.fillStyle = "#17232f";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#324356";
  for (let y = 2; y < h; y += 9) {
    for (let x = y % 16; x < w; x += 23) ctx.fillRect(x, y, 10, 1);
  }
  for (let y = 0; y < city.height; y++) {
    const war = y >= SAFE_Y_MAX;
    for (let x = 0; x < city.width; x++) {
      const t = city.tiles[y][x];
      if (t === "void" && x >= QUAY_X) continue;
      ctx.fillStyle = t === "road" ? (war ? "#9a5744" : "#797273")
        : t === "sidewalk" ? (war ? "#5e3831" : "#50494a")
        : t === "parking" ? (war ? "#794738" : "#645755")
        : t === "grass" ? (war ? "#40201f" : "#34343b")
        : war ? "#1c1919" : "#1c1b23";
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  // Worn lane markings and survey grid.
  ctx.fillStyle = "#e6dabe50";
  for (const a of AVENUES) {
    for (let y = 0; y < h; y += 10) ctx.fillRect((a + 2) * scale, y, 1, 5);
  }
  for (const r of STREETS) {
    for (let x = 0; x < QUAY_X * scale; x += 10) ctx.fillRect(x, (r + 2) * scale, 5, 1);
  }
  ctx.fillStyle = "#ece1bd12";
  for (let x = 0; x < w; x += 10 * scale) ctx.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += 10 * scale) ctx.fillRect(0, y, w, 1);

  // Exterior outlines rather than private rooms on the rim of the world grid.
  for (const b of city.buildings) {
    const x = b.ex0 * scale;
    const y = b.ey0 * scale;
    const bw = (b.ex1 - b.ex0 + 1) * scale;
    const bh = (b.ey1 - b.ey0 + 1) * scale;
    // Offset print shadow, diagonal roof hatching and a sunlit cornice.
    ctx.fillStyle = "#100e178f";
    ctx.fillRect(x+3,y+4,bw,bh);
    ctx.strokeStyle = "#fbd59c38";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i=6; i<bw+bh; i+=6) {
      ctx.moveTo(x+Math.max(0,i-bh),y+Math.min(i,bh));
      ctx.lineTo(x+Math.min(i,bw),y+Math.max(0,i-bw));
    }
    ctx.stroke();
    ctx.fillStyle = "#9e785244";
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = "#eaca87a6";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, bw, bh);
  }
  const line = SAFE_Y_MAX * scale;
  ctx.fillStyle = "#220e0bbf";
  ctx.fillRect(0, line - 3, w, 6);
  ctx.fillStyle = "#ff886d";
  for (let x = 0; x < w; x += 17) ctx.fillRect(x, line - 1.5, 11, 3);

  // Keep names off the doorway pins and the narrow strip either side of the line.
  const anchors: Record<string, [number, number]> = {
    downtown: [27, 9], neon_edge: [84, 4], sunset: [135, 6],
    war_fringe: [53, 49], war_deep: [41, 73], docks: [96, 69], breakwater: [133, 73],
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${compact ? 23 : 17}px 'Segoe UI', sans-serif`;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0b1412cc";
  for (const d of s.districts) {
    const anchor = anchors[d.id];
    if (!anchor) continue;
    const [x, y] = anchor;
    ctx.fillStyle = y >= SAFE_Y_MAX ? "#ffc4a5" : "#f9e3be";
    ctx.strokeText(d.short, x * scale, y * scale);
    ctx.fillText(d.short, x * scale, y * scale);
  }
}

function drawRoute(origin: Vec2 | undefined, path: Vec2[] | null): void {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(paper, 0, 0, w, h);
  if (origin && path?.length) {
    ctx.beginPath();
    ctx.moveTo(origin.x * scale, origin.y * scale);
    for (const p of path) ctx.lineTo(p.x * scale, p.y * scale);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#131410";
    ctx.lineWidth = compact ? 9 : 6;
    ctx.stroke();
    ctx.lineWidth = compact ? 5 : 3;
    ctx.strokeStyle = "#ffda72";
    ctx.setLineDash([9, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function pin(p: Vec2, r: number, color: string, diamond = false): void {
    ctx.beginPath();
    const x = p.x * scale;
    const y = p.y * scale;
    if (diamond) {
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, 2 * Math.PI);
    }
    ctx.lineWidth = compact ? 4 : 2.5;
    ctx.strokeStyle = "#101411";
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  ctx.font = `bold ${compact ? 18 : 13}px 'Segoe UI', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of stops) {
    if (p.goal) {
      pin(p, compact ? 19 : 14, "#ffc24b", true);
    } else if (p.index) {
      pin(p, compact ? 16 : 11, "#efe0bf");
      ctx.fillStyle = "#161a18";
      ctx.fillText(String(p.index), p.x * scale, p.y * scale);
    }
  }
  if (!target.goal && !target.index) pin(target, 7, "#ffd472");
  ctx.beginPath();
  ctx.arc(target.x * scale, target.y * scale, compact ? 23 : 18, 0, 2 * Math.PI);
  ctx.strokeStyle = "#ffda72";
  ctx.lineWidth = compact ? 5 : 3;
  ctx.stroke();
  if (origin) {
    pin(origin, compact ? 13 : 10, "#6cfade");
    pin(origin, compact ? 5 : 3, "#0b433b");
  }
}

let stops: Stop[] = [];
let target: Stop;
let snapshot: WorldSnapshot;
let compact = false;
let listKey = "";
let previewKey = "";

function renderList(): void {
  list.replaceChildren();
  let previous = "";
  for (const p of stops) {
    const section = p.goal ? "Objectives" : p.index ? "Landmarks" : "Districts";
    if (section !== previous) {
      const heading = document.createElement("h3");
      heading.textContent = section;
      list.append(heading);
      previous = section;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.stop = p.id;
    if (!p.goal && !p.index) button.dataset.districtId = p.id;
    const mark = document.createElement("b");
    mark.className = p.goal ? "atlas-job" : p.y >= SAFE_Y_MAX ? "atlas-war" : "";
    mark.textContent = p.goal ? "◆" : p.index ? String(p.index) : "▰";
    const name = document.createElement("span");
    name.textContent = p.label;
    if (p.detail) {
      const hint = document.createElement("small");
      hint.textContent = p.detail;
      name.append(hint);
    }
    button.append(mark, name);
    button.onclick = () => select(p);
    list.append(button);
  }
}

function select(stop: Stop): void {
  target = stop;
  for (const button of list.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.stop === target.id));
  }
  previewKey = "";
  preview();
}

canvas.addEventListener("click", e => {
  const bounds = canvas.getBoundingClientRect();
  const x = (e.clientX - bounds.left) * city.width / bounds.width;
  const y = (e.clientY - bounds.top) * city.height / bounds.height;
  // Pins win over streets. Tapping a roof directs the crew to its entrance.
  const nearest = stops.filter(p => p.index || p.goal)
    .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))[0];
  if (nearest && Math.hypot(x - nearest.x, y - nearest.y) <= (compact ? 4.5 : 3)) {
    select(nearest);
    return;
  }
  const b = city.buildings.find(b =>
    x >= b.ex0 && x < b.ex1 + 1 && y >= b.ey0 && y < b.ey1 + 1);
  if (b) {
    select(places.find(p => p.id === b.id)!);
    return;
  }
  const point = street(x, y);
  if (point) select({ ...point, id: "pin", label: districtAt(point.x, point.y).name });
});

function preview(): void {
  const s = snapshot;
  const leader = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
  const origin = s.you.insideBuildingId ? undefined : leader;
  const ready = origin?.alive && !origin.incapacitated;
  // Don't recompute A* or disturb a touch scroll on each server tick.
  const key = [origin?.x.toFixed(0), origin?.y.toFixed(0), ready, s.you.rep, s.you.districtId].join("/");
  if (previewKey === key) return;
  previewKey = key;
  const path = origin && ready ? findGridPath(origin.x, origin.y, target.x, target.y, walkable) : null;
  drawRoute(origin, path);
  document.getElementById("districtMapHere")!.textContent = `${s.you.districtName} · Rep ${s.you.rep}`;
  title.textContent = target.label;
  walk.disabled = !path;
  const district = districtAt(target.x, target.y);
  const risk = (origin && origin.y >= SAFE_Y_MAX) || target.y >= SAFE_Y_MAX || path?.some(p => p.y >= SAFE_Y_MAX);
  route.classList.toggle("atlas-war", !!risk);
  if (!path || !origin) {
    route.textContent = s.you.insideBuildingId ? "Exit the building to walk there."
      : !ready ? "Waiting for your crew." : "No route. Try another street.";
    return;
  }
  let length = 0;
  let prev: Vec2 = origin;
  for (const next of path) {
    length += Math.hypot(next.x - prev.x, next.y - prev.y);
    prev = next;
  }
  const advice = district.minRep > s.you.rep ? ` · Rep ${district.minRep}+ advised` : "";
  route.textContent = `${Math.round(length)} tiles · ${risk ? "PvP on route" : "Safe route"}${advice}`;
}

/** Called on open and on snapshots while the map is visible. */
export function renderCityMap(s: WorldSnapshot, move: (x: number, y: number) => void): void {
  snapshot = s;
  walk.onclick = () => move(target.x, target.y);
  const small = canvas.clientWidth < 580;
  if (compact !== small || !listKey) {
    compact = small;
    drawPaper(s, compact);
    previewKey = "";
  }
  const key = [s.you.characterId, s.you.wire, s.mission?.id, s.you.insideBuildingId].join("/");
  if (listKey !== key) {
    listKey = key;
    stops = destinations(s);
    renderList();
    select(stops[0]);
    list.scrollTop = 0;
  } else {
    preview();
  }
}
