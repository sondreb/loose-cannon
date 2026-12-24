import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { LOAN_SHARKS } from "@loose-cannon/shared";
import { warmActor } from "./modelSprites";
import { worldToScreen } from "./iso";

const image="/art/neon-crossfire.webp";
export const CROSSING_WIDTH=860;
const LIGHTS=[
  // Source-art coordinates, footprint, tint, intensity
  [900,37,395,154,0xff0f94,.34],[1060,38,196,142,0x18fff7,.35],
  [158,124,172,348,0xff15b3,.3],[669,778,276,159,0x248eff,.42],
  [910,283,229,237,0xff2d88,.18],[1055,274,152,191,0x01fdff,.22],
  [1367,121,168,92,0xffb53c,.38],[1435,139,129,92,0xffbd50,.46],
  [1358,211,101,168,0xffbf54,.3],[237,521,183,112,0xff3882,.2],
  [378,568,51,48,0xff2412,.54],[1409,578,50,52,0xff312a,.46],
] as const;

export function warmCrossfire() {
  for(const shark of LOAN_SHARKS)warmActor(shark.portrait);
  warmActor("weapon-pistol");
  warmActor("weapon-uzi");
  return Assets.load<Texture>(image).catch(()=>null);
}

/** Centre the private nine-by-five tile footprint on the street. The atlas
 * is shared by the board and every replay. No async load can reopen a room. */
export class Crossfire {
  readonly layer=new Container();
  private scene=new Sprite();
  private halo:Sprite[]=[];
  private spray=new Graphics();
  private pending=false;
  constructor(){
    this.layer.visible=false;
    this.layer.eventMode="none";
    this.layer.addChild(this.scene);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=96;
    const c=canvas.getContext("2d")!;
    const light=c.createRadialGradient(48,48,0,48,48,48);
    light.addColorStop(0,"white");light.addColorStop(.35,"#ffffff76");light.addColorStop(1,"#ffffff00");
    c.fillStyle=light;c.fillRect(0,0,96,96);
    const tex=Texture.from(canvas);
    for(const [x,y,w,h,color,alpha] of LIGHTS){
      const s=new Sprite(tex);
      s.position.set(x,y);s.anchor.set(.5);s.width=w;s.height=h;s.alpha=alpha;
      s.blendMode="add";s.tint=color;
      this.layer.addChild(s);this.halo.push(s);
    }
    this.layer.addChild(this.spray);
  }
  show(bounds:{x0:number;y0:number;x1:number;y1:number}) {
    const p=worldToScreen((bounds.x0+bounds.x1+1)/2,(bounds.y0+bounds.y1+1)/2);
    this.layer.position.set(p.sx,p.sy);
    this.layer.pivot.set(887,461);
    this.layer.scale.set(CROSSING_WIDTH/1774);
    this.pending=true;
    void warmCrossfire().then(tex=>{
      if(!this.pending || !tex)return;
      this.scene.texture=tex;
      this.layer.visible=true;
    });
  }
  clear() {this.pending=this.layer.visible=false;}
  update(time:number,reduced:boolean){
    if(!this.layer.visible)return;
    const g=this.spray.clear();
    for(const [i,s] of this.halo.entries()){
      const pulse=.86+.12*Math.sin(time*3.4+i)+.05*Math.sin(time*7.3+i);
      s.alpha=LIGHTS[i]![5]*(reduced?1:pulse);
    }
    if(reduced)return;
    // Offset the rings from their source each cycle so rain doesn't loop in place.
    for(let i=0;i<78;i++){
      const a=time*1.85+i*.318;
      const t=a%1, seed=Math.floor(a)*197+i*121;
      const x=350+(seed*173%1087), y=267+(seed*71%408);
      if(y<441 && (x<447 || x>1415))continue;
      const w=t*12;
      const tint=x>979 && x<1140 ? 0x90ffff : x>710 && x<949 ? 0xff9ce7 : 0xa6c8ff;
      g.ellipse(x,y,w,w*.39).stroke({color:tint,width:1.3,alpha:.38*(1-t)});
      if(t<.21) g.moveTo(x-2,y-3).lineTo(x,y).lineTo(x+3,y-5).stroke({color:0xd3deff,width:1.55,alpha:.56});
    }
  }
}

/** Pool short, dark mirrored silhouettes underneath the actors. */
export class WetFooting {
  readonly layer=new Container();
  private pool:Sprite[]=[];
  private used=0;
  constructor(){this.layer.eventMode="none";}
  reset(){
    for(let i=0;i<this.used;i++) this.pool[i]!.visible=false;
    this.used=0;
  }
  private copy(body:Sprite) {
    let s=this.pool[this.used++];
    if(!s){
      s=new Sprite();
      this.layer.addChild(s);
      this.pool.push(s);
    }
    s.visible=true;
    s.texture=body.texture;
    s.anchor.copyFrom(body.anchor);
    s.skew.set(0,0);
    return s;
  }
  reflect(body:Sprite, wet:number, shade=0) {
    if(shade) {
      // Flatten the current pose onto the same diagonal as the buildings.
      const cast=this.copy(body);
      cast.position.copyFrom(body.position);
      cast.rotation=0;
      cast.skew.x=-1.18;
      cast.scale.set(body.scale.x,-body.scale.y*.54);
      cast.tint=0x080c18;
      cast.alpha=shade;
    }
    if(wet<.18)return;
    const s=this.copy(body);
    s.scale.set(body.scale.x,-body.scale.y*.6);
    s.position.set(body.x,body.y-1);
    s.rotation=-body.rotation;
    s.tint=0x9c97de;
    s.alpha=.21*wet;
  }
}
