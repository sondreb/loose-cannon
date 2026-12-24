import { Assets, Container, Graphics, Matrix, Text, Texture } from "pixi.js";
import type { BuildingPublic, LightingLook } from "@loose-cannon/shared";
import { worldToScreen } from "./iso";
import { worldTexture } from "./textures";

// Authored elevations are mapped onto world-space faces; no screen-aligned window stamps.
const facades = new Map<string, Texture>();
export const STOREY_HEIGHT = 64;
export const buildingHeight = (b: BuildingPublic): number => Math.max(1, b.stories ?? 2) * STOREY_HEIGHT + 10;
export async function loadArchitecture(): Promise<void> {
  await Promise.all(["brownstone", "industrial"].map(async (kind) => {
    try {
      const texture = await Assets.load<Texture>(`/art/facades/${kind}-v1.png`);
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

export function buildingAccent(b: BuildingPublic): number {
  if (b.kind === "bar" || b.kind === "club") return 0xf564b7;
  if (b.kind === "hospital") return 0xf07464;
  if (b.kind === "safehouse") return 0x7bd2a6;
  if (b.kind === "gym" || b.kind === "church") return 0xe1b760;
  if (b.kind === "shop") return 0x63d6da;
  return 0x7eaec3;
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
  const industrial = ["warehouse", "garage", "coldstore", "gym"].includes(b.kind);
  const style = industrial ? "freight" : b.kind==="shop" || b.kind==="club" ? "arcade"
    : b.kind==="hospital" || b.kind==="church" ? "stone" : "tenement";
  const tex = worldTexture(style) ?? facades.get(industrial ? "industrial" : "brownstone") ?? worldTexture("brick");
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
  for (const [start, length, tint] of [[e,d,0xfff6ee],[west,w,0xbab8e2]] as const) {
    const panels=Math.max(1,Math.round(length*32/(h*1.55)));
    for(let i=0;i<panels;i++){
      face(g,mix(start,s,i/panels),mix(start,s,(i+1)/panels),h,tex,tint);
    }
  }
  // Foundation, stone belt courses, corner pilasters: all follow the wall plane.
  for (const [p, q] of [[e, s], [west, s]] as [Point, Point][]) {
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
    g.poly(roof.flatMap(v => [v.sx, v.sy])).fill({ texture: roofTex, textureSpace: "global", matrix: new Matrix(0.33, 0.165, -0.33, 0.165, p.sx, p.sy), color: look.phase === "night" ? 0x9389b2 : 0xd1c8c1, alpha: 0.97 });
  }
  for (let i = 1; i < w; i += 2) line(g, raised(worldToScreen(x + i, y), h), raised(worldToScreen(x + i, y + d), h), 0x0c111a, 1, 0.38);
  isoDetailBox(g, x, y, w, 0.18, h, 6, 0x6b6870);
  isoDetailBox(g, x, y, 0.18, d, h, 6, 0x575c68);
  isoDetailBox(g, x + w - 0.18, y, 0.18, d, h, 6, 0x73767d);
  isoDetailBox(g, x, y + d - 0.18, w, 0.18, h, 6, 0x5a5e68);
  const vent = isoDetailBox(g, x + w * 0.36, y + d * 0.42, 1.15, 0.85, h, 17, 0x737e86);
  const vc = mix(vent[0]!, vent[2]!, 0.5);
  g.ellipse(vc.sx, vc.sy, 10, 5).fill({ color: 0x18212c });
  for (let i = -3; i <= 3; i++) line(g, { sx: vc.sx - 7, sy: vc.sy + i }, { sx: vc.sx + 7, sy: vc.sy + i }, 0x929b9e, 0.6, 0.7);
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
  const fan = isoDetailBox(g, x+w*.62, y+d*.59, 1.05, .88, h, 17, 0x586071);
  const fc = mix(fan[0]!,fan[2]!,.5);
  g.ellipse(fc.sx,fc.sy,15,7).fill(0x171e2b);
  for (let k=-3;k<=3;k++) g.rect(fc.sx-11,fc.sy+k*1.7,22,1).fill(0x848693);
  if (b.id==="warehouse" || b.id==="bar_rusty" || b.id==="shop_gun" || b.id==="garage") {
    waterTower(g,duct(.3,.24),labels);
  } else {
    isoDetailBox(g, x+w*.24, y+d*.23, 1.1, 1.35, h, 28, 0x4b4955);
    isoDetailBox(g, x+w*.24-.04, y+d*.23-.04, 1.18, 1.43, h+28, 4, 0x7b7881);
    const p = duct(.24,.23);
    g.moveTo(p.sx,p.sy-30).lineTo(p.sx,p.sy-79).stroke({color:0x1c202d,width:3});
    for (let i=0;i<4;i++) line(g,{sx:p.sx-10,sy:p.sy-77+i*5},{sx:p.sx+10,sy:p.sy-67+i*5},0x9fa4a5,1.6);
  }
  const stack = raised(worldToScreen(x + w * 0.7, y + d * 0.28), h);
  g.rect(stack.sx - 5, stack.sy - 22, 10, 23).fill({ color: 0x5d5962 });
  g.ellipse(stack.sx, stack.sy - 22, 7, 3.5).fill({ color: 0x969194 });
  g.ellipse(stack.sx, stack.sy - 23, 4, 1.7).fill({ color: 0x10141d });
  // Fire escape on the left street elevation: landings, rail uprights and diagonal stairs.
  if (!industrial && b.kind !== "church") {
    const p = mix(west, s, 0.27), q = mix(west, s, 0.49);
    for (let z = 48; z < h - 20; z += STOREY_HEIGHT) {
      const pa = raised(p, z), qa = raised(q, z);
      polygon(g, [pa, qa, { sx: qa.sx - 10, sy: qa.sy + 5 }, { sx: pa.sx - 10, sy: pa.sy + 5 }], 0x2c333c);
      const r1 = { sx: pa.sx - 10, sy: pa.sy - 12 }, r2 = { sx: qa.sx - 10, sy: qa.sy - 12 };
      line(g, r1, r2, 0x8a9297, 1.5);
      for (let k = 0; k <= 6; k++) { const r = mix(r1, r2, k / 6); line(g, r, { sx: r.sx, sy: r.sy + 18 }, 0x687782, 1); }
      if (z > 48) {
        const low = { sx: qa.sx - 10, sy: qa.sy + STOREY_HEIGHT + 5 };
        line(g, { sx: pa.sx - 10, sy: pa.sy + 5 }, low, 0x202630, 6);
        for (let k = 1; k < 12; k++) { const r = mix({ sx: pa.sx - 10, sy: pa.sy + 5 }, low, k / 12); line(g, { sx: r.sx - 4, sy: r.sy }, { sx: r.sx + 4, sy: r.sy }, 0x9ba1a5, 1); }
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
  // Actual entrance remains at the server door; painted texture doors are decorative.
  const door = worldToScreen(b.doorX + 0.5, b.doorY + 0.5);
  const rearEntrance = b.doorY <= y || b.doorX <= x;
  if (!rearEntrance) {
  g.ellipse(door.sx, door.sy + 5, 25, 10).fill({ color: accent, alpha: 0.12 + look.neon * 0.12 });
  g.roundRect(door.sx - 11, door.sy - 30, 22, 33, 1).fill({ color: 0x0c121c }).stroke({ color: 0xc2bcb2, width: 2, alpha: 0.65 });
  g.rect(door.sx - 8, door.sy - 27, 16, 14).fill({ color: accent, alpha: 0.35 + look.neon * 0.3 });
  g.circle(door.sx + 6, door.sy - 8, 1.5).fill(0xe5cc8a);
  g.poly([door.sx - 28, door.sy - 38, door.sx + 24, door.sy - 38, door.sx + 33, door.sy - 30, door.sx - 20, door.sy - 30]).fill({ color: accent, alpha: 0.7 });
  line(g, { sx: door.sx - 20, sy: door.sy - 29 }, { sx: door.sx + 33, sy: door.sy - 29 }, 0x131721, 4);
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
  const sign = new Text({ text: b.name.toUpperCase() + (rearEntrance ? " · REAR" : ""), style: { fontFamily: "Impact, Arial Narrow, sans-serif", fontSize: b.kind === "club" ? 19 : 15, fontWeight: "700", fill: accent, letterSpacing: 1.5, stroke: { color: 0x080c14, width: 4 }, dropShadow: { color: accent, blur: 8, distance: 0, alpha: 0.65 } } });
  sign.anchor.set(0.5, 1);
  sign.position.set(door.sx, door.sy - (rearEntrance ? h + 12 : 43));
  labels.addChild(sign);
  return [sign];
}
