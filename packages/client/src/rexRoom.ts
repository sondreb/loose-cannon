import { Assets, Graphics, Matrix, type Texture } from "pixi.js";
import { isoDetailBox } from "./architecture";
import { worldToScreen } from "./iso";

let poster: Texture | undefined;
export async function loadRex(): Promise<void> {
  poster = await Assets.load<Texture>("/art/double-feature.webp");
  poster.source.scaleMode = "linear";
  poster.source.autoGenerateMipmaps = true;
}

/** The screen and drapes are vertical faces on the back wall. Seats flank
 * the playable floor so their silhouettes never hide a standing gunman. */
export function drawRex(g: Graphics, bounds: { x0:number; y0:number; x1:number; y1:number }): void {
  const { x0, y0 } = bounds;
  const w = bounds.x1 + 1 - x0, d = bounds.y1 + 1 - y0;
  const origin = worldToScreen(x0, y0);
  function point(x:number, y:number, z=0) {
    return [origin.sx + 32*(x-y), origin.sy + 16*(x+y)-z];
  }
  function floor(x:number, y:number, a:number, b:number) {
    return g.poly([...point(x,y),...point(a,y),...point(a,b),...point(x,b)]);
  }
  function wall(a:number, b:number, low:number, high:number, side=false) {
    const p = (t:number, z:number) => side ? point(0,t,z) : point(t,0,z);
    return g.poly([...p(a,low),...p(a,high),...p(b,high),...p(b,low)]);
  }
  const [cx,cy] = point(w/2,d/2);
  for (let i=16;i>0;i--) {
    g.ellipse(cx,cy-30,210+i*13,130+i*7).fill({color:0x8e1629,alpha:.032});
  }
  isoDetailBox(g,x0-.08,y0-.08,w+.16,d+.16,-18,18,0x241522);
  isoDetailBox(g,x0-.08,y0-.08,w+.16,d+.16,-6,2,0xc9974e);
  floor(0,0,w,d).fill(0x521329);
  for (let i=0;i<w*2;i++) for (let j=0;j<d*2;j++) {
    const x = i/2+.25, y = j/2+.25;
    g.poly([...point(x-.19,y),...point(x,y-.19),...point(x+.19,y),...point(x,y+.19)])
      .stroke({color:0xf2ac69,width:.8,alpha:.21});
    const [sx,sy] = point(x,y);
    g.ellipse(sx,sy,1.5,.8).fill({color:0xdf9356,alpha:.32});
  }
  floor(0,1.8,w,3.2).fill(0x8b242e);
  for (const n of [.12,.19,.32]) floor(n,n,w-n,d-n).stroke({color:0xe6ab61,width:1,alpha:.82});
  for (const y of [1.8,1.9,3.1,3.2]) floor(0,y,w,y+.025).fill(0xce924a);
  for (let i=0;i<10;i++) floor(.2,i*.17,w-.2,d-.1).fill({color:0x080715,alpha:.045});
  for (const side of [false,true]) {
    const length = side ? d : w;
    wall(0,length,0,152,side).fill(side ? 0x182534 : 0x481322);
    wall(0,length,0,28,side).fill(0x201721);
    for (const z of [5,25,28,137,140,150]) {
      wall(0,length,z,z+1.3,side).fill(z===140 ? 0xff5033 : 0xb18056);
    }
  }
  for (let i=0;i<5;i++) {
    const t = i+.5;
    for (const k of [-.36,-.28,.28,.36]) wall(t+k,t+k+.055,29,137,true).fill(0x324053);
    wall(t-.18,t+.18,58,98,true).fill(0xb88249);
    wall(t-.12,t+.12,60,96,true).fill(0xffd583);
    wall(t-.04,t+.04,60,96,true).fill(0xfff4ce);
    const [x,y] = point(0,t,78);
    for (let j=1;j<7;j++) g.ellipse(x,y,j*3,j*6).fill({color:0xffb057,alpha:.041});
  }
  // Velvet folds, brass bezel and footlights.
  for (let i=0;i<90;i++) wall(i*.1,i*.1+.105,4,137).fill([0x5c1124,0x811733,0x410e1b,0x270b19][i%4]);
  wall(.82,w-.82,14,136).fill(0xcb914c);
  wall(.87,w-.87,16,134).fill(0x100f16);
  wall(1,w-1,19,131);
  if (poster) {
    const [x,y] = point(1,0,131);
    const scale = (w-2)*32/poster.width;
    g.fill({texture:poster,textureSpace:"global",matrix:new Matrix(scale,scale/2,0,112/poster.height,x,y)});
  } else g.fill(0xf6d3a9);
  for (let i=0;i<6;i++) floor(.8,0,w-.8,1.5-i*.22).fill({color:0xffb065,alpha:.042});
  for (let i=0;i<18;i++) {
    const [x,y] = point(i*.5+.25,0,8);
    g.ellipse(x,y,4,2).fill(0xffcf72);
    g.circle(x,y,7).fill({color:0xff8224,alpha:.2});
  }
  for (let row=0;row<2;row++) for (let i=0;i<10;i++) {
    const x=x0+.25+i*.84+(i>=5?.48:0), y=y0+d+.28+row*.8;
    isoDetailBox(g,x,y,.75,.63,-16,9,0x34132b);
    isoDetailBox(g,x,y,.75,.59,-7,4,0x9b2536);
    isoDetailBox(g,x,y+.5,.73,.17,-15,22,0x65142a);
    isoDetailBox(g,x,y+.5,.73,.17,7,2,0xb7363d);
    isoDetailBox(g,x+.68,y,.09,.6,-12,12,0x3a2331);
  }
}
