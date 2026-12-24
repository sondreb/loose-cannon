import { AVENUES, QUAY_X, STREETS, type LightingLook } from "@loose-cannon/shared";
import { Container, Graphics, Matrix, Sprite, Texture } from "pixi.js";
import { worldToScreen } from "./iso";
import { paintRuts } from "./asphalt";

// One transparent detail pass above the four-tile roads. Keep the curb arcs,
// worn paint and irregular pools in world space through zoom and camera moves.
function plate(wet: boolean, variant: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 864;
  canvas.height = 520;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  c.translate(216, 130);
  let seed = variant * 1271 + 917;
  const rand = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
  function glow(x:number,y:number,w:number,h:number,hex:string) {
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,hex);
    g.addColorStop(1,hex.slice(0,7)+"00");
    c.save(); c.translate(x,y); c.scale(w,h);
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
  }
  // Local ground coordinates project onto the same 2:1 axes as worldToScreen.
  for(let i=0;i<4;i++){
    c.save();
    c.scale(Math.SQRT1_2,Math.SQRT1_2*.5);
    c.rotate(Math.PI/4 + i*Math.PI/2);
    if (!wet) {
      // The corner is rounded back into the footpath. Layer a gutter, a
      // raised edge and the light-catching lip in the same continuous path.
      for (const [offset,weight,color] of [[-2,8,"#090a1590"],[0,5,"#161423"],[2,3.4,"#595670"],[3,1,"#a09ba5"]] as const) {
        c.beginPath();
        c.moveTo(157,91+offset); c.lineTo(109,91+offset);
        c.quadraticCurveTo(91+offset,91+offset,91+offset,109);
        c.lineTo(91+offset,157); c.lineWidth=weight; c.strokeStyle=color; c.stroke();
      }
      for(const dist of [83,110]){
        c.fillStyle=dist===83?"#ede1cf9c":"#e1dddb78";
        c.fillRect(dist,-89,3.4,178);
        for(let k=0;k<110;k++){
          c.fillStyle="#24223580"; c.fillRect(dist+rand()*2,-89+rand()*177,rand()*1.8,.4+rand()*2);
        }
      }
      // Short patches, tyre marks and cracked sealant.
      for(let j=0;j<4;j++){
        let x=rand()*142, y=rand()*70;
        c.beginPath(); c.moveTo(x,y);
        for(let n=0;n<7;n++) c.lineTo(x+=rand()*6,y+=rand()*9-4.5);
        c.strokeStyle="#09081294"; c.lineWidth=.85; c.stroke();
      }
      for(let j=0;j<2;j++){
        c.beginPath(); c.moveTo(156,-29-j*17);
        c.quadraticCurveTo(34,-26-j*17,22-j*17,-128);
        c.lineWidth=4; c.strokeStyle="#0c0a1729"; c.stroke();
      }
      for(let j=0;j<14;j++){
        const x=98+rand()*36, y=98+rand()*27;
        c.fillStyle="#070916ce"; c.fillRect(x,y,3,2.6);
        c.fillStyle=["#99723d","#ba9c53","#756f75","#cdc1a9"][j%4]!;
        c.fillRect(x,y-.7,2+rand()*2,1.4);
      }
    } else {
      const hue=["#ff309b","#38ecd8","#427be9","#af44c8"][(i+variant)%4]!;
      glow(95,86,86,62,hue+"43");
      for(let j=0;j<2;j++) {
        const x=rand()*90+26, y=rand()*75;
        c.save(); c.translate(x,y); c.rotate(rand()*Math.PI);
        const width=13+rand()*18, height=7+rand()*7;
        c.beginPath();
        for(let n=0;n<22;n++){
          const angle=n*Math.PI/11, r=.7+rand()*.4;
          c.lineTo(width*r*Math.cos(angle),height*r*Math.sin(angle));
        }
        c.closePath();
        c.strokeStyle="#101325"; c.lineWidth=2; c.stroke();
        c.strokeStyle="#8dbaff79"; c.lineWidth=.85; c.stroke();
        c.clip(); c.fillStyle="#203a66ac"; c.fillRect(-34,-18,68,36);
        glow(-6,3,width,height,hue+"76");
        for(let k=0;k<14;k++){
          c.fillStyle=k%4===0?"#eefaff6c":hue+"42";
          c.fillRect(rand()*width*2-width,rand()*height*2-height,rand()*10,.35+rand()*1.2);
        }
        c.restore();
      }
    }
    c.restore();
  }
  const tex=Texture.from(canvas);
  tex.source.autoGenerateMipmaps=true;
  return tex;
}

// Reuse one signal silhouette. Lamps are painted separately so opposing
// lanes share a phase and the yellow interval never conflicts with green.
function post() {
  const g=new Graphics();
  g.ellipse(3,1,11,4).fill({color:0x060916,alpha:.53});
  g.poly([-5,0,-3,-12,3,-12,5,0,0,2]).fill(0x383551).stroke({color:0x110f21,width:1});
  g.moveTo(-2,-1).lineTo(-1,-11).stroke({color:0x827496,width:1});
  g.roundRect(-2,-70,4,59,1).fill(0x1d1a2a);
  g.rect(-1,-69,1.2,56).fill(0x756c86);
  g.moveTo(0,-65).lineTo(7,-65).lineTo(7,-59).stroke({color:0x121121,width:2});
  g.roundRect(3,-62,10,22,2).fill(0x222435).stroke({color:0x0a0913,width:1.4});
  for(let i=0;i<3;i++)g.circle(8,i*6-57,2.7).fill(0x0b0813);
  g.moveTo(3,-61).lineTo(12,-61).stroke({color:0x736680,width:1});
  return g;
}

export class Junctions {
  readonly floor=new Container();
  readonly lights=new Container();
  private signals=new Graphics();
  private pools=new Container();
  private wear=new Graphics();
  private phase=-1;
  private poles:{x:number;y:number;axis:number;dir:number}[]=[];
  constructor() {
    this.lights.eventMode=this.floor.eventMode="none";
    // Draw both stripes after terrain blocks. Painting them per tile lets
    // the neighbouring diamond cover half the centre seam.
    const stripes = new Graphics();
    const road = document.createElement("canvas");
    road.width = 256;
    road.height = 512;
    paintRuts(road.getContext("2d")!);
    const texture = Texture.from(road);
    texture.source.addressMode = "repeat";
    texture.source.autoGenerateMipmaps = true;
    const wear = this.wear;
    function paint(axis:number, across:boolean, crossings:number[], end:number) {
      let start=0;
      for(const stop of [...crossings,end+.5]) {
        const a=across?worldToScreen(start,axis):worldToScreen(axis,start);
        const b=across?worldToScreen(stop-.5,axis):worldToScreen(axis,stop-.5);
        // Project each run as one strip. Reverse the U axis on east-west
        // roads, and leave the intersections to their own painted plates.
        const dx = across ? -64 : 64;
        wear.poly([a.sx-dx,a.sy-32, a.sx+dx,a.sy+32, b.sx+dx,b.sy+32, b.sx-dx,b.sy-32])
          .fill({texture, textureSpace:"global", matrix:new Matrix(dx/128,.25,-dx/128,.25,a.sx-dx,a.sy-32)});
        for(const shift of [-1.65,1.65]) {
          stripes.moveTo(a.sx,a.sy+shift).lineTo(b.sx,b.sy+shift)
            .stroke({color:0xe3a838,width:1.55,alpha:.59});
        }
        start=stop+4.5;
      }
    }
    for(const x of AVENUES)paint(x+2,false,STREETS,90);
    for(const y of STREETS)paint(y+2,true,AVENUES,QUAY_X);
    this.floor.addChild(stripes,this.wear,this.pools);
    const base=plate(false,0), wet=[plate(true,0),plate(true,1),plate(true,2)];
    const pole=post().context;
    for(const x of AVENUES)for(const y of STREETS) {
      const {sx,sy}=worldToScreen(x+2,y+2);
      for(const tex of [base,wet[(x+y)%3]!]) {
        const s=new Sprite(tex);
        s.position.set(sx,sy); s.anchor.set(.5); s.scale.set(.5);
        if(tex===base)this.floor.addChildAt(s,0);
        else this.pools.addChild(s);
      }
      for(const [ox,oy,dir,axis] of [[-151,0,1,0],[151,0,-1,0],[0,76,1,1],[0,-76,-1,1]] as const){
        const s=new Graphics(pole);
        s.scale.x=dir;
        s.position.set(sx+ox,sy+oy);
        this.lights.addChild(s);
        this.poles.push({x:s.x,y:s.y,axis,dir});
      }
    }
    this.lights.addChild(this.signals);
  }
  update(inside:boolean, look:LightingLook, time:number) {
    this.floor.visible=this.lights.visible=!inside;
    if(inside)return;
    this.wear.alpha=.72+.28*look.wet;
    this.pools.alpha=look.wet*(.62+.38*look.neon);
    const phase=Math.floor(time/1.5)%10;
    if(this.phase===phase)return;
    this.phase=phase;
    const g=this.signals.clear();
    for(const p of this.poles){
      const step=(phase+p.axis*5)%10, lit=step<4?2:step===4?1:0;
      const x=p.x+p.dir*8,y=p.y-57+lit*6;
      const color=[0xff302d,0xffbc23,0x35e8a4][lit]!;
      g.circle(x,y,10).fill({color,alpha:.08});
      g.circle(x,y,4.5).fill({color,alpha:.2});
      g.circle(x,y,2.2).fill(color);
      g.circle(x-.4,y-.5,.85).fill(0xffecce);
    }
  }
}
