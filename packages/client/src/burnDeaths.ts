import type { CombatFxEvent, CrewPortrait } from "@loose-cannon/shared";
import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import { MODEL_UNIT_SPRITE_H, modelUnitTexture } from "./modelSprites";
import { crewHeight } from "./streetCrew";

const sheets = new Map<CrewPortrait, Texture[]>();
export function warmBurn(portrait: CrewPortrait): void {
  if (sheets.has(portrait)) return;
  sheets.set(portrait, []);
  void Assets.load<Texture>("/art/sprites/burns/" + portrait + ".webp?cast=10").then(atlas => {
    atlas.source.scaleMode = "linear";
    sheets.set(portrait, Array.from({ length: 24 }, (_, i) => new Texture({
      source: atlas.source, frame: new Rectangle(i % 6 * 176, Math.floor(i / 6) * 176, 176, 176),
    })));
  }).catch(() => console.warn("Burn pose unavailable", portrait));
}

type Victim = NonNullable<CombatFxEvent["burnVictim"]>;
type Fall = Victim & { body: Sprite; age: number; phase: number; direction: number; size: number };
type Light = (x:number, y:number, w:number, h:number, color:number, alpha:number) => void;
const clamp = (t:number) => Math.max(0,Math.min(1,t));
const impact = 1; // frame 20 at 20 fps, aligned with the thud in audio.ts

/** The back flames frame the silhouette. Only the lower, smaller flames pass
 * in front, keeping the victim's expression and collapsing pose visible. */
function tongue(g:Graphics, x:number, y:number, width:number, h:number, sway:number, opacity:number) {
  for (let k=0;k<3;k++) {
    const r=width*(1-.31*k), rise=h*(1-.32*k), lean=sway*(1-.26*k);
    g.moveTo(x-r,y)
      .bezierCurveTo(x-r*1.7,y-rise*.42,x+lean+r*.5,y-rise*.56,x+lean,y-rise)
      .bezierCurveTo(x+lean+r*.4,y-rise*.7,x+r*1.85,y-rise*.46,x+r,y)
      .quadraticCurveTo(x,y+r*.9,x-r,y)
      .fill({color:k===0?0xe73512:k===1?0xff8c0e:0xffef84,alpha:opacity});
  }
}

/** Finite cosmetic timelines separate from hit bursts so automatic fire
 * can't evict a fall midway through. None of these sprites are targets. */
export class BurnDeaths {
  readonly layer = new Container();
  private back = new Graphics();
  private falls: Fall[] = [];

  constructor(private light: Light) {
    this.layer.eventMode = "none";
    this.layer.addChild(this.back);
  }

  get active(): boolean { return this.falls.length > 0; }
  has(id:string): boolean { return this.falls.some(f => f.id === id); }

  start(victim:Victim, x:number, y:number, large:boolean):void {
    if (this.has(victim.id)) return;
    warmBurn(victim.portrait);
    if (this.falls.length >= 8) this.falls.shift()!.body.destroy();
    const body = this.layer.addChild(new Sprite());
    body.position.set(x,y+7);
    body.visible=false;
    let seed=0;
    for (const c of victim.id) seed=(seed*31+c.charCodeAt(0))>>>0;
    const size=crewHeight(victim.portrait, large ? MODEL_UNIT_SPRITE_H : 84)/78;
    this.falls.push({...victim,body,age:0,phase:seed%29,direction:seed%2?1:-1,size});
  }

  clear():void {
    for (const f of this.falls) f.body.destroy();
    this.falls.length=0;
    this.back.clear();
  }

  draw(dt:number, floor:Graphics, front:Graphics, reduced:boolean, narrow:boolean):void {
    this.back.clear();
    for (let i=this.falls.length-1;i>=0;i--) {
      const f=this.falls[i];
      const {age,body,direction,size,phase}=f;
      if (age>=5) {
        body.destroy();
        this.falls.splice(i,1);
        continue;
      }
      f.age+=dt;
      const frame=reduced?23:Math.min(23,Math.floor(age*20));
      const pose=sheets.get(f.portrait)?.[frame];
      // A cold first-shot kill can arrive before the sheet. The familiar
      // standing sprite bridges the download, but never stands up from ash.
      const texture=pose ?? (frame<16 ? modelUnitTexture(f.portrait,4,age*14,true) : null);
      body.visible=!!texture;
      if(texture){
        body.texture=texture;
        body.anchor.set(pose?72/176:.5,pose?106/176:.86);
        const scale=size*78/(pose ? 128 : texture.height);
        body.scale.set(direction*scale,scale);
      }
      const fade=clamp((5-age)/1.2);
      const collapse=reduced?1:clamp((age-.76)/.25);
      const kneel=reduced?1:clamp((age-.46)/.2);
      const c=1-clamp((age-.38)/1.12);
      body.tint=(Math.round(45+210*c)<<16)|(Math.round(34+170*c*c)<<8)|Math.round(39+91*c*c);
      body.alpha=clamp((4.16-age)/1.32);
      const x=body.x+direction*size*19*collapse, y=body.y+size*5*collapse;
      const spread=size*(11+18*collapse);
      floor.ellipse(x,y,spread,spread*.36).fill({color:0x180f18,alpha:.78*fade});
      const splash=reduced?0:clamp(1-Math.abs(age-impact)*5);
      const flame=clamp((2.45-age)/1.4);
      const time=reduced?0:age;
      const heat=reduced?.36*flame:flame*(.88+.08*Math.sin(29*time+phase)+.26*splash);
      if(heat>0){
        const height=size*(56-15*kneel-20*collapse+19*splash)*(.45+.55*flame);
        this.light(x,y,spread*5.5,39*size,0xff6314,heat*.86);
        this.light(x,y-height*.6,size*98,height*2.8,0xff4811,heat);
        for(let j=0;j<7;j++){
          const u=(j-3)/3;
          const wave=time*12+j*2.4+phase;
          const py=y-3+Math.cos(j*4)*3;
          const h=height*(.99-.28*Math.abs(u)+.23*Math.sin(wave));
          tongue(this.back,x+u*spread,py,6*size,h,7*Math.sin(wave*.65)+4,heat);
          if(j%2===0) tongue(front,x+u*spread*.86,py+4,4*size,h*.42,4*Math.cos(wave),heat*.86);
        }
      }
      if(reduced) continue;
      // The impact throws embers outwards. Gravity wins before the next
      // plume carries up the lighter ash.
      const elapsed=age-impact;
      if(elapsed>=0 && elapsed<.62) {
        for(let j=0;j<(narrow?8:16);j++){
          const vx=Math.cos(j*2.4+phase)*(48+j*4), vy=-52-(j%5)*18;
          const px=x+vx*elapsed, py=y+elapsed*(vy+188*elapsed);
          if(py>y+5)continue;
          front.moveTo(px,py).lineTo(px-vx*.04,py-(vy+376*elapsed)*.04)
            .stroke({width:1.5,color:j%2?0xff9d23:0xffed91,alpha:1-elapsed/.62});
        }
      }
      for(let j=0;j<(narrow?6:11);j++){
        const p=(time*.84+j*.382)%1;
        const px=x+Math.sin(j*13+phase)*spread+p*(12+7*Math.cos(j+p*6));
        const py=y-size*(12+p*69);
        if(j%2 && age>.32){
          this.back.circle(px,py,4+13*p).fill({color:0x2d2031,alpha:.47*Math.sin(p*Math.PI)*clamp(3.65-age)});
        }
        front.circle(px,py,1.3-p*.75).fill({color:j%3?0xff9536:0xffeb9b,alpha:(1-p)*clamp(3.5-age)});
        floor.ellipse(x+Math.cos(j*7)*spread,y+Math.sin(j*4)*8,2.4,1.2)
          .fill({color:j%3?0x251621:0xe85917,alpha:fade*(.62+.25*Math.sin(time*6+j))});
      }
    }
  }
}
