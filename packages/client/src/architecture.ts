import { Assets, Container, Graphics, Matrix, Text, Texture } from "pixi.js";
import type { BuildingPublic, LightingLook } from "@loose-cannon/shared";
import { entranceWall, worldToScreen } from "./iso";
import { worldTexture } from "./textures";
import { paintEntrance, paintLandmark } from "./landmarks";

// Authored elevations are mapped onto world-space faces; no screen-aligned window stamps.
const facades = new Map<string, Texture>();
export const STOREY_HEIGHT = 64;
export const buildingHeight = (b: BuildingPublic): number => Math.max(1, b.stories ?? 2) * STOREY_HEIGHT + 10;
export async function loadArchitecture(): Promise<void> {
  await Promise.all(["brick", "works", "rusty", "pawn"].map(async (kind) => {
    try {
      const texture = await Assets.load<Texture>(`/art/facades/${kind}.webp`);
      texture.source.scaleMode = "linear";
      texture.source.autoGenerateMipmaps = true;
      facades.set(kind, texture);
    } catch (error) { console.warn(`[architecture] ${kind} fallback`, error); }
  }));
}

type Point = { sx: number; sy: number };
const mix = (a: Point, b: Point, t: number): Point => ({ sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t });
const raised = (p: Point, z: number): Point => ({ sx: p.sx, sy: p.sy - z });
function polygon(g: Graphics, points: Point[], color: number, alpha = 1): void {
  g.poly(points.flatMap(p => [p.sx, p.sy])).fill({ color, alpha });
}
function line(g: Graphics, a: Point, b: Point, color: number, width = 1, alpha = 1): void {
  g.moveTo(a.sx, a.sy).lineTo(b.sx, b.sy).stroke({ color, width, alpha });
}
function face(g: Graphics, a: Point, b: Point, height: number, texture: Texture | null, tint: number): void {
  const at = raised(a, height), bt = raised(b, height);
  const points = [at.sx, at.sy, bt.sx, bt.sy, b.sx, b.sy, a.sx, a.sy];
  g.poly(points);
  if (texture) {
    const matrix = new Matrix((b.sx - a.sx) / texture.width, (b.sy - a.sy) / texture.width, 0, height / texture.height, at.sx, at.sy);
    g.fill({ texture, matrix, textureSpace: "global", color: tint });
  } else g.fill({ color: tint });
}

/** Iron parapet between the playable street and the distant city. */
export function parapet(g: Graphics, x: number, y: number) {
  const base = worldToScreen(x,y);
  for (const side of [-1,1]) {
    if (side < 0 ? x !== 0 : y !== 0) continue;
    const next = worldToScreen(x + (side>0 ? 1 : 0), y + (side<0 ? 1 : 0));
    for (const z of [1,10,22]) {
      line(g,raised(base,z),raised(next,z),0x15131c,z===1 ? 6 : 3);
      line(g,raised(base,z+1),raised(next,z+1),0x9c876e,1);
    }
    line(g,base,raised(base,24),0x19161d,5);
    g.ellipse(base.sx,base.sy-24,3,1.5).fill(0x997969);
    if ((x+y)%5===2) {
      g.rect(base.sx-3,base.sy-29,6,5).fill(0xfcaa38);
      g.rect(base.sx-4,base.sy-31,8,2).fill(0x1f1b24);
      g.circle(base.sx,base.sy-26,10).fill({color:0xff9440,alpha:.15});
    }
  }
}

/** Small true isometric rooftop solids, shared by HVAC, access huts and parapets. */
export function isoDetailBox(g: Graphics, x: number, y: number, w: number, d: number, base: number, h: number, color = 0x626672): Point[] {
  const p = [worldToScreen(x, y), worldToScreen(x + w, y), worldToScreen(x + w, y + d), worldToScreen(x, y + d)].map(v => raised(v, base));
  const t = p.map(v => raised(v, h));
  polygon(g, [p[1]!, p[2]!, t[2]!, t[1]!], color);
  polygon(g, [p[3]!, p[2]!, t[2]!, t[3]!], color);
  polygon(g, [p[3]!, p[2]!, t[2]!, t[3]!], 0x040917, 0.36);
  polygon(g, t, color);
  polygon(g, t, 0xb6c6d4, 0.12);
  line(g, t[0]!, t[1]!, 0xc8ced2, 1, 0.35);
  line(g, t[1]!, t[2]!, 0xc8ced2, 1, 0.24);
  return t;
}

/** Recessed fan cage, intake louvers and a strapped service panel. */
function roofFan(g: Graphics, x: number, y: number, base: number, width: number): void {
  const ink = 0x14121a;
  const t = isoDetailBox(g, x, y, width, .88, base, 17, 0x49434a);
  const center = mix(t[0], t[2], .5);
  for (const corner of [1, 3]) {
    const a = t[corner], b = t[2];
    const panel = (u: number, drop: number) => raised(mix(a,b,u),-drop);
    line(g,a,raised(a,-17),ink,1.3);
    line(g,panel(0,16),panel(1,16),ink,2);
    line(g,panel(0,1),panel(1,1),ink,2);
    line(g,a,b,0xc99769,1,.76);
    for (const u of [.09,.75,.93]) {
      line(g,panel(u,2),panel(u,15),ink,1.1);
      line(g,panel(u+.03,2),panel(u+.03,15),0xf2c494,.75,.4);
    }
    for (let i=4; i<=13; i+=2) line(g,panel(.14,i),panel(.71,i),ink,1.3);
    if (corner===1) line(g,panel(.79,5),panel(.89,5),0xf5ac41,2);
  }
  line(g,t[2],raised(t[2],-17),ink,1.5);
  const {sx,sy} = center;
  g.ellipse(sx,sy,15,7.5).fill(ink).stroke({color:0x9e8371,width:1});
  for (const r of [5,9,12]) g.ellipse(sx,sy,r,r/2).stroke({color:0x766668,width:.8});
  for (const side of t) line(g,center,mix(center,side,.49),0x998982,.9);
  g.ellipse(sx,sy,3,1.5).fill(0xb2906a);
}

export function buildingAccent(b: BuildingPublic): number {
  if (b.id === "bar_rusty") return 0xff5435;
  if (b.id === "shop_pawn") return 0xffb72b;
  if (b.kind === "bar" || b.kind === "club") return 0xf564b7;
  if (b.kind === "hospital") return 0xffc140;
  if (b.kind === "safehouse") return 0x7bd2a6;
  if (b.kind === "gym" || b.kind === "church") return 0xe1b760;
  if (b.kind === "shop") return 0xf59e54;
  return 0xe6b880;
}

// Share painted elevations across cutaways, weather changes and re-entry.
function paintedFace(id: string, width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): Texture {
  const cached = facades.get(id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const c = canvas.getContext("2d")!;
  c.scale(2,2);
  paint(c);
  const texture = Texture.from(canvas);
  texture.source.scaleMode = "linear";
  texture.source.autoGenerateMipmaps = true;
  facades.set(id,texture);
  return texture;
}

/** Riveted salvage tank and a service walk entirely inside the pawn roof. */
function salvageWorks(g: Graphics, p: Point, end: Point, labels: Container): void {
  const {sx:x,sy:y} = p;
  g.ellipse(x+25,y+6,75,26).fill({color:0x070812,alpha:.48});
  g.rect(x-52,y-89,104,89).fill(0x23232a);
  g.ellipse(x,y,52,24).fill(0x23232a);
  const at = (i: number) => ({sx:x-52*Math.cos(i*Math.PI/16),sy:y+24*Math.sin(i*Math.PI/16)});
  for (let j=0;j<16;j++) {
    const a=at(j), b=at(j+1);
    polygon(g,[a,b,raised(b,89),raised(a,89)],j<2 ? 0x444046 : j<6 ? 0x736461 : j<10 ? 0x534d50 : 0x303039);
    if (j>=3 && j<8) polygon(g,[raised(a,70),raised(b,70),raised(b,88),raised(a,88)],0xe59b2a,.86);
    line(g,a,raised(a,89),0x171824,1.5,.8);
    line(g,raised(mix(a,b,.24),85),raised(mix(a,b,.24),23+(j*17)%47),0x1d131a,2,.22);
    for (const z of [5,62,86]) line(g,raised(a,z),raised(b,z),0x171824,2);
  }
  g.ellipse(x,y-89,53,25).fill(0x191923);
  g.ellipse(x,y-90,50,23).fill(0x64606a);
  g.ellipse(x,y-90,44,20).stroke({color:0x262532,width:2});
  g.ellipse(x-15,y-93,12,6).fill(0x26232a);
  g.ellipse(x-15,y-96,12,6).fill(0x888185);
  // Ladder catches the same left-hand light as the rim.
  for (let i=0;i<14;i++) {
    g.moveTo(x-44,y+12-i*7).lineTo(x-33,y+17-i*7).stroke({color:0xad9683,width:1.5});
  }
  for (const dx of [-45,-33]) g.rect(x+dx,y-85,2,102).fill(0x191822);
  const stencil = new Text({text:"D3",style:{fontFamily:"Impact, sans-serif",fontSize:23,fontWeight:"bold",fill:0xe4ab55}});
  stencil.anchor.set(.5);
  stencil.position.set(x-8,y-28);
  labels.addChild(stencil);
  const start = {sx:x+24,sy:y+28}; // 1.25 tiles east, half a tile south
  const back = (a: Point) => ({sx:a.sx+12,sy:a.sy-6});
  polygon(g,[start,end,back(end),back(start)],0x070812,.45);
  polygon(g,[start,end,back(end),back(start)].map(a=>raised(a,32)),0x584e4d);
  line(g,raised(back(start),47),raised(back(end),47),0x9e7136,2);
  for (let j=0;j<=6;j++) {
    const a=mix(start,end,j/6);
    line(g,raised(back(a),32),raised(back(a),47),0x161723,2);
    line(g,a,raised(a,47),0x161723,3);
    if (j<6) line(g,a,raised(mix(start,end,(j+1)/6),28),0x181822,2);
  }
  line(g,raised(start,28),raised(end,28),0x11131d,9);
  line(g,raised(start,32),raised(end,32),0x746762,2);
  line(g,raised(start,47),raised(end,47),0xe4a130,2);
}

function waterTower(g: Graphics, p: Point, labels: Container): void {
  const {sx:x, sy:y} = p;
  g.ellipse(x+28,y+5,68,23).fill({color:0x030815,alpha:.42});
  for (const dx of [-29,-12,12,29]) {
    const offset = Math.abs(dx) === 29 ? 0 : 10;
    g.moveTo(x+dx,y+offset).lineTo(x+dx*.82,y-61).stroke({color:0x151d29,width:5});
    g.moveTo(x+dx-1,y+offset).lineTo(x+dx*.82-1,y-61).stroke({color:0x876754,width:1.5});
    g.moveTo(x+dx,y+offset).lineTo(x-dx*.82,y-49).stroke({color:0x312e32,width:2});
    g.ellipse(x+dx,y+offset,6,3).fill(0x605755);
  }
  g.ellipse(x,y-49,41,17).fill(0x161823);
  for (let dx=-36;dx<36;dx+=3) {
    const z = Math.sqrt(1-(dx/36)**2)*15;
    g.rect(x+dx,y-113+z,3.1,60).fill(dx>18 ? 0x533528 : dx>3 ? 0x804633 : dx>-24 ? 0x9e6341 : 0x7d4532);
    g.rect(x+dx,y-113+z,1,60).fill({color:0x211723,alpha:.4});
  }
  for (const h of [55,65,97,109]) {
    g.moveTo(x-36,y-h).bezierCurveTo(x-36,y-h+21,x+36,y-h+21,x+36,y-h)
      .stroke({color:0x21202a,width:3});
  }
  g.ellipse(x,y-112,40,16).fill(0x28303a);
  for (let i=0;i<16;i++) {
    const a = i*Math.PI/16, b = (i+1)*Math.PI/16;
    g.poly([x,y-140,x+40*Math.cos(a),y-112+16*Math.sin(a),x+40*Math.cos(b),y-112+16*Math.sin(b)])
      .fill(i<6 ? 0x333642 : i<12 ? 0x515564 : 0x707583);
  }
  g.rect(x-2,y-151,4,13).fill(0x29202c);
  g.circle(x,y-151,9).fill({color:0xff323c,alpha:.19});
  g.circle(x,y-151,3).fill(0xff513a);
  const brand = new Text({text:"SKIDROW",style:{fontFamily:"Impact",fontSize:13,fill:0xffdfa2,letterSpacing:1}});
  brand.anchor.set(.5);
  brand.position.set(x,y-65); labels.addChild(brand);
  for (let i=0;i<15;i++) g.rect(x+25,y-96+i*6,11,1.5).fill(0x989391);
  for (const dx of [25,35]) g.rect(x+dx,y-99,2,91).fill(0x292735);
}

export function drawArchitecture(g: Graphics, b: BuildingPublic, look: LightingLook, labels: Container): Text[] {
  const x = b.ex0!, y = b.ey0!, w = b.ex1! - x + 1, d = b.ey1! - y + 1;
  const h = buildingHeight(b), accent = buildingAccent(b);
  const a = worldToScreen(x, y), e = worldToScreen(x + w, y), s = worldToScreen(x + w, y + d), west = worldToScreen(x, y + d);
  const roof = [a, e, s, west].map(p => raised(p, h));
  const pawn = b.id === "shop_pawn";
  const entrance = entranceWall(b);
  const landmark = (pawn || b.id === "bar_rusty") && b.doorY === b.ey1 && b.doorX + .5 === x + w/2;
  const facadeTint = look.phase === "night" ? 0xeee6f6 : 0xffffff;
  const industrial = pawn || ["warehouse", "garage", "coldstore", "gym"].includes(b.kind);
  const style = industrial ? "freight" : b.kind==="shop" || b.kind==="club" ? "arcade"
    : b.kind==="hospital" || b.kind==="church" ? "stone" : "tenement";
  const masonry = facades.get(industrial ? "works" : "brick");
  const tex = (landmark || industrial || style === "tenement" ? masonry : undefined) ?? worldTexture(style) ?? masonry ?? worldTexture("brick");
  // Key light from upper left. Shorter, darker bands at the foundations.
  const reach = Math.min(90, h * .48);
  const cast = (p: Point, n: number) => ({sx:p.sx + n, sy:p.sy + n * .41});
  for (const k of [1, .84, .66]) {
    polygon(g, [e, s, cast(s,reach*k), cast(e,reach*k)], 0x030515, .14 - look.neon*.055);
  }
  for (const p of [west, e]) {
    polygon(g, [p,s,raised(s,-13),raised(p,-13)], 0x060613, .18);
    polygon(g, [p,s,raised(s,-5),raised(p,-5)], 0x04040c, .4);
  }
  // Keep the windows narrow on the long elevations. Frame each bay
  // independently so the ink lines follow the wall through camera zoom.
  for (const [start, length, tint] of [[e,d,0xfff0db],[west,w,0xc9b9b7]] as const) {
    if (landmark && start === west) {
      const width = s.sx - west.sx;
      const elevation = facades.get(pawn ? "pawn" : "rusty") ?? paintedFace(b.id,width,h,c => paintLandmark(c,!pawn,width,h));
      face(g,west,s,h,elevation,facadeTint);
      continue;
    }
    const panels=Math.max(1,Math.round(length*32/(h*1.68)));
    for(let i=0;i<panels;i++){
      // Keep the C7 stencil readable on the east wall.
      const first = mix(start,s,i/panels), last = mix(start,s,(i+1)/panels);
      const wall = industrial && (i + Number(start === e)) % 2 ? worldTexture("factory") ?? tex : tex;
      if (start === e && industrial) face(g,last,first,h,wall,tint);
      else face(g,first,last,h,wall,tint);
    }
  }
  // Foundation, stone belt courses, corner pilasters: all follow the wall plane.
  for (const [p, q] of [[e, s], [west, s]] as [Point, Point][]) {
    if (landmark && p === west) continue;
    for (const z of [3, h * 0.5, h - 3]) {
      line(g, raised(p, z), raised(q, z), 0x090c15, z === 3 ? 7 : 3, 0.55);
      line(g, raised(p, z + 2), raised(q, z + 2), 0xc1bac0, 1, 0.30);
    }
    line(g, raised(p, 0), raised(p, h), 0x161820, 5, 0.6);
    line(g, raised(q, 0), raised(q, h), 0xcac1b6, 2, 0.22);
  }
  // Roof membrane, sealed seams, parapet coping and proper volumetric service gear.
  polygon(g, roof, industrial ? 0x343b40 : 0x30333d);
  const roofTex = worldTexture("roof");
  if (roofTex) {
    const p = roof[0]!;
    g.poly(roof.flatMap(v => [v.sx, v.sy])).fill({ texture: roofTex, textureSpace: "global", matrix: new Matrix(0.33, 0.165, -0.33, 0.165, p.sx, p.sy), color: look.phase === "night" ? 0x9092ab : 0xbeb1a6, alpha: 0.97 });
  }
  for (let i = 1; i < w; i += 2) line(g, raised(worldToScreen(x + i, y), h), raised(worldToScreen(x + i, y + d), h), 0x0c111a, 1, 0.38);
  isoDetailBox(g, x, y, w, 0.18, h, 6, 0x6b6870);
  isoDetailBox(g, x, y, 0.18, d, h, 6, 0x575c68);
  isoDetailBox(g, x + w - 0.18, y, 0.18, d, h, 6, 0x4d474b);
  isoDetailBox(g, x, y + d - 0.18, w, 0.18, h, 6, 0x403b40);
  // Tarred seams, drip stains, utility shadows and roof access markings.
  const roofAt = (u: number, v: number) => raised(worldToScreen(x+w*u, y+d*v), h+.4);
  for (const [u,v,size] of [[.37,.47,.1],[.71,.63,.09],[.3,.24,.16]]) {
    const p = roofAt(u,v);
    const length = w*size*32;
    polygon(g,[p, {sx:p.sx+length,sy:p.sy-length*.5},
      {sx:p.sx+length*2,sy:p.sy+5},{sx:p.sx+length,sy:p.sy+length*.5+6}],0x0e0c17,.36);
  }
  for (let i=0; i<14; i++) {
    const u = .08 + ((i*67+x*7)%83)*.01;
    line(g,roofAt(u,.029),roofAt(u,.06+(i%5)*.017),0x110e17,2+i%4,.24);
  }
  if (industrial && w >= 6 && d >= 5) {
    for (const v of [.78,.89]) {
      line(g,roofAt(.12,v),roofAt(.87,v),0x191821,5,.78);
      for (let i=0; i<15; i++) {
        const u = .12 + .05*i;
        line(g,roofAt(u,v),roofAt(u+.024,v),0xefaf49,3,.73);
      }
    }
    for (const u of [.22,.51,.8]) {
      const top = isoDetailBox(g,x+w*u,y+d*.81,.46,.42,h,6,0x4c4542);
      polygon(g,top,0x17141a);
      for (let k=1; k<=4; k++) {
        line(g,mix(top[0],top[1],k/5),mix(top[3],top[2],k/5),0xa08b71,1);
      }
    }
  }
  // Banded duct runs join the roof vents, with a short cast shadow.
  const duct = (u: number, v: number) => raised(worldToScreen(x+w*u,y+d*v),h+2);
  for (const [p,q] of [[duct(.4,.46),duct(.4,.66)],[duct(.4,.66),duct(.7,.66)]]) {
    line(g,p,q,0x070915,13,.6);
    line(g,raised(p,4),raised(q,4),0x495063,9);
    line(g,raised(p,7),raised(q,7),0x778292,3);
    for (let k=0;k<8;k++) {
      const r=mix(p,q,k/8);
      line(g,raised(r,10),r,0x232833,1.5);
    }
  }
  roofFan(g, x+w*.36, y+d*.42, h, 1.15);
  roofFan(g, x+w*.62, y+d*.59, h, 1.05);
  if (b.id==="warehouse" || b.id==="bar_rusty" || b.id==="shop_gun" || b.id==="garage") {
    waterTower(g,duct(.3,.24),labels);
  } else if (!pawn) {
    isoDetailBox(g, x+w*.24, y+d*.23, 1.1, 1.35, h, 28, 0x4b4955);
    isoDetailBox(g, x+w*.24-.04, y+d*.23-.04, 1.18, 1.43, h+28, 4, 0x7b7881);
    const p = duct(.24,.23);
    g.moveTo(p.sx,p.sy-30).lineTo(p.sx,p.sy-79).stroke({color:0x1c202d,width:3});
    for (let i=0;i<4;i++) line(g,{sx:p.sx-10,sy:p.sy-77+i*5},{sx:p.sx+10,sy:p.sy-67+i*5},0x9fa4a5,1.6);
  }
  // Service pipes continue around the outside corner, with saddles on each storey.
  const pipe = mix(e,s,.93);
  for (const dx of [0,6]) {
    const p = {sx:pipe.sx+dx,sy:pipe.sy-dx*.5};
    line(g,p,raised(p,h),0x17161d,5);
    line(g,{sx:p.sx-1,sy:p.sy}, {sx:p.sx-1,sy:p.sy-h},0xae9c89,1.2,.76);
    for (let j=8; j<h; j+=26) line(g,{sx:p.sx-3,sy:p.sy-j+1.5},{sx:p.sx+3,sy:p.sy-j-1.5},0x18161f,3);
  }
  const stack = raised(worldToScreen(x + w * 0.7, y + d * 0.28), h);
  g.rect(stack.sx - 5, stack.sy - 22, 10, 23).fill({ color: 0x5d5962 });
  g.ellipse(stack.sx, stack.sy - 22, 7, 3.5).fill({ color: 0x969194 });
  g.ellipse(stack.sx, stack.sy - 23, 4, 1.7).fill({ color: 0x10141d });
  if (pawn) salvageWorks(g,duct(.23,.26),duct(.83,.26+.5/d),labels);
  // Move the Rusty Nail's fire escape to the alley, clear of the neon.
  if (!industrial && b.kind !== "church" && tex !== masonry) {
    const wall = landmark ? e : west, out = landmark ? 10 : -10;
    const p = mix(wall, s, 0.27), q = mix(wall, s, 0.49);
    for (let z = 48; z < h - 20; z += STOREY_HEIGHT) {
      const pa = raised(p, z), qa = raised(q, z);
      polygon(g, [pa, qa, { sx: qa.sx + out, sy: qa.sy + 5 }, { sx: pa.sx + out, sy: pa.sy + 5 }], 0x2c333c);
      const r1 = { sx: pa.sx + out, sy: pa.sy - 12 }, r2 = { sx: qa.sx + out, sy: qa.sy - 12 };
      line(g, r1, r2, 0x8a9297, 1.5);
      for (let k = 0; k <= 6; k++) { const r = mix(r1, r2, k / 6); line(g, r, { sx: r.sx, sy: r.sy + 18 }, 0x687782, 1); }
      if (z > 48) {
        const low = { sx: qa.sx + out, sy: qa.sy + STOREY_HEIGHT + 5 };
        const high = { sx: pa.sx + out, sy: pa.sy + 5 };
        line(g, high, low, 0x202630, 6);
        for (let k = 1; k < 12; k++) { const r = mix(high, low, k / 12); line(g, { sx: r.sx - 4, sy: r.sy }, { sx: r.sx + 4, sy: r.sy }, 0x9ba1a5, 1); }
      }
    }
  }
  if (b.kind === "church") {
    const p = raised(worldToScreen(x + w * 0.52, y + d * 0.5), h);
    polygon(g, [{ sx: p.sx, sy: p.sy - 78 }, { sx: p.sx - 23, sy: p.sy }, { sx: p.sx + 23, sy: p.sy }], 0x665654);
    polygon(g, [{ sx: p.sx, sy: p.sy - 78 }, p, { sx: p.sx + 23, sy: p.sy }], 0x352d38);
    line(g, raised(p, 98), raised(p, 73), 0xd4b972, 3);
    line(g, { sx: p.sx - 8, sy: p.sy - 89 }, { sx: p.sx + 8, sy: p.sy - 89 }, 0xd4b972, 3);
  }
  if (entrance && !landmark) {
    // Three tiles wide, including the canopy overhang and light falloff.
    const width = 96;
    const entry = paintedFace(`door:${style}:${accent}`,width,STOREY_HEIGHT,c => {
      c.translate(width/2,STOREY_HEIGHT);
      paintEntrance(c,"#454654",`#${accent.toString(16).padStart(6,"0")}`,industrial);
    });
    face(g,entrance(-1.5),entrance(1.5),STOREY_HEIGHT,entry,facadeTint);
  }
  // Blade signs hang off brackets at the corner, clear of the door hit area.
  const word = b.kind === "bar" ? "BAR" : b.kind === "club" ? "LIVE"
    : b.kind === "hospital" ? "24HR" : b.kind === "garage" ? "AUTO"
    : b.kind === "gym" ? "GYM" : b.kind === "shop" ? (b.id.includes("pawn") ? "LOANS" : "OPEN") : "";
  if (word) {
    const height = word.length*16 + 10;
    const x0 = s.sx + 8, y0 = s.sy - Math.max(h-8, height+23);
    const box = (pad: number) => [x0-pad,y0-pad,x0+22+pad,y0+11-pad,
      x0+22+pad,y0+11+height+pad,x0-pad,y0+height+pad];
    for (const offset of [6,height-8]) {
      g.moveTo(s.sx-3,y0+offset-4).lineTo(x0+3,y0+offset+2).stroke({color:0x12111d,width:5});
    }
    g.poly(box(3)).fill(0x10111c).stroke({color:0x060710,width:2});
    for (const width of [17,8,3,1]) {
      g.poly(box(0)).stroke({color:width===1 ? 0xfff3ec : accent, width, alpha:width>4 ? .11*look.neon : .94});
    }
    const tube = new Text({text:word.split("").join("\n"), style:{
      fontFamily:"Arial",fontSize:15,fontWeight:"bold",lineHeight:16,align:"center",
      fill:0xfff6f9,stroke:{color:accent,width:2},dropShadow:{color:accent,blur:7,distance:0,alpha:1},
    }});
    tube.anchor.set(.5);
    tube.position.set(x0+11,y0+5+height/2);
    tube.skew.y=Math.atan(.5);
    labels.addChild(tube);
  }
  // Business lettering, sized to the building. Warm signs complement cool city fill light.
  if (landmark) return []; // Already lettered on the wall.
  const sign = new Text({ resolution: 2, text: b.name.toUpperCase() + (entrance ? "" : " · REAR"), style: { fontFamily: "Impact, Arial Narrow, sans-serif", fontSize: b.kind === "club" ? 19 : 15, fontWeight: "700", fill: accent, letterSpacing: 1.5, stroke: { color: 0x080c14, width: 4 }, dropShadow: { color: accent, blur: 8, distance: 0, alpha: 0.65 } } });
  if (entrance) {
    const base = entrance(0), end = entrance(1);
    sign.anchor.set(.5);
    sign.skew.y = Math.atan((end.sy - base.sy) / (end.sx - base.sx));
    sign.position.set(base.sx,base.sy - Math.min(73,h - 7));
  } else {
    const door = worldToScreen(b.doorX + .5,b.doorY + .5);
    sign.anchor.set(.5,1);
    sign.position.set(door.sx,door.sy - h - 12);
    sign.style.letterSpacing = 1;
  }
  labels.addChild(sign);
  return [sign];
}
