import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { MissionVault } from "@loose-cannon/shared";
import { worldToScreen } from "./iso";

/** Projected steel safe. The server supplies the stage, shared dial progress,
 * and whether this crew can use the lock. All art stays beneath the actors. */
export class VaultView {
  readonly layer = new Container();
  private garage?: Sprite;
  private cabinet = new Graphics();
  private lamp = new Graphics();
  private caption = new Text({text:"", resolution:2, style: {
    fontFamily:"Impact,Arial Black,sans-serif", fontSize:12, letterSpacing:.6,
    stroke:{color:0x120d1a,width:3}
  }});
  private key = "";

  constructor() {
    this.layer.eventMode = "none";
    this.caption.anchor.set(.5);
    this.layer.addChild(this.cabinet, this.lamp, this.caption);
  }

  /** Keep the garage art aligned to the server's room, including its exit. */
  setRoom(x0: number, y0: number, v: MissionVault): void {
    if (!this.garage) this.garage = this.layer.addChildAt(garage(), 0);
    const origin = worldToScreen(x0-v.x, y0-v.y);
    this.garage.position.set(origin.sx-205, origin.sy-133);
  }

  update(v: MissionVault | undefined, time: number, zoom: number, reduced: boolean): void {
    this.layer.visible = !!v;
    if (!v) return;
    const key = [v.x,v.y,v.stage,v.entered,v.near,v.cash].join("|");
    const alarm = v.stage === "alarm", open = v.stage === "secured", ready = v.stage === "choice";
    const color = alarm ? 0xff4632 : open ? 0x56ffa1 : ready ? 0xffd250 : 0xb3c1d0;
    if (key !== this.key) {
      this.key = key;
      const p = worldToScreen(v.x,v.y);
      this.layer.position.set(p.sx,p.sy);
      this.caption.text = alarm ? "ALARM" : open ? "SECURED" : ready ? (v.near ? "CRACK IT" : "$"+v.cash) : "LOCKED";
      this.caption.style.fill = color;
      this.paint(v.entered, open);
      this.lamp.clear().circle(-11,-40,11).fill({color,alpha:.18})
        .circle(-11,-40,4).fill({color}).circle(-12,-41,1.5).fill(0xffffff);
    }
    const pulse = reduced ? .6 : .5 + .5*Math.sin(time*(alarm ? 8 : 4));
    this.lamp.alpha = ready || alarm ? .55+.45*pulse : 1;
    this.caption.scale.set(Math.min(1.42,Math.max(.85,1 / zoom)));
    this.caption.y = 29;
  }

  private paint(entered: number, open: boolean): void {
    const g = this.cabinet.clear();
    g.ellipse(0,4,43,18).fill({color:0x080910,alpha:.58});
    // Dented footplate with diagonal yellow safety paint.
    g.poly([-43,0,-3,-20,43,3,3,23]).fill(0x17191d);
    for (let x=-38;x<2;x+=8) {
      const y = x*.5 + 18;
      g.poly([x,y,x+4,y+2,x+10,y-1,x+6,y-3]).fill(0xe4a83d);
    }
    g.poly([-32,-33,7,-14,7,17,-32,-2]).fill(0x4f616c).stroke({color:0x101827,width:2});
    g.poly([7,-14,32,-27,32,4,7,17]).fill(0x242e3c).stroke({color:0x101827,width:2});
    g.poly([-32,-33,-7,-46,32,-27,7,-14]).fill(0x82909c).stroke({color:0x141b24,width:2});
    g.moveTo(-31,-32).lineTo(7,-13).lineTo(31,-26).stroke({color:0xdae6e7,width:1.8});
    for (let k=0;k<3;k++) {
      const y = -14+k*3;
      g.moveTo(14,y).lineTo(26,y-6).stroke({color:0x0f1721,width:1.6});
      g.circle(-2+k*7,-33+k*3,2).fill(k<entered || open ? 0x50ffa1 : 0x1e2634);
    }
    g.poly([-28,-28,3,-13,3,12,-28,-3]).fill(0x0e121a).stroke({color:0x9eacbd,width:1.4});
    if (open) {
      // Stacks of strapped notes inside and spilling over the sill.
      for (let i=0;i<3;i++) {
        const x=-24+i*7, y=-17+i*5;
        g.poly([x,y,x+11,y+5,x+11,y+12,x,y+7]).fill(0x438a56);
        g.poly([x,y,x+8,y-4,x+19,y+1,x+11,y+5]).fill(0x94e796);
        g.rect(x+4,y+2,3,7).fill(0xffe49a);
      }
      g.poly([-28,-28,-47,-18,-47,7,-28,-3]).fill(0x4a5866).stroke({color:0xc5ced5,width:1.5});
      for (let i=0;i<3;i++) g.rect(-49,-16+8*i,5,4).fill(0x9caeb3);
    } else {
      g.poly([-26,-25,1,-12,1,9,-26,-4]).fill(0x32404c);
      for (const y of [-25,-12]) g.roundRect(-30,y,4,8,1).fill(0xb5c6cc);
      g.ellipse(-13,-8,9,10).fill(0x0e1622);
      g.ellipse(-14,-10,7,8).fill(0x825423).stroke({color:0xffc565,width:2});
      for (let i=0;i<3;i++) {
        const a = (i+entered*.3)*Math.PI*2/3;
        g.moveTo(-14,-10).lineTo(-14+Math.cos(a)*7,-10+Math.sin(a)*7).stroke({color:0xffd763,width:2});
      }
      g.circle(-14,-10,2).fill(0xfff4bf);
    }
  }
}

/** The Widows' Cut uses the nine-by-five garage footprint. Bake the brickwork,
 * tooling, strip lights and lettering once in the same projection as the floor. */
function garage(): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 820;
  const c = canvas.getContext("2d")!;
  c.scale(2,2);
  c.translate(205,133);
  const rect = (x:number,y:number,w:number,h:number,fill:string) => {
    c.fillStyle = fill;
    c.fillRect(x,y,w,h);
  };
  const tube = (x:number,y:number,w:number,h:number,color:string) => {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = 26;
    rect(x,y,w,h,color);
    c.shadowBlur = 9;
    rect(x,y,w,h,"#fff2bf");
    c.restore();
  };
  const text = (x:number,y:number,s:string,w:number,h:number,color:string) => {
    c.fillStyle=color;
    c.textAlign="center";
    c.font=h+"px Impact,Arial Black,sans-serif";
    c.fillText(s,x,y,w);
  };
  c.save();
  c.transform(1,.5,-1,.5,0,0);
  rect(0,0,293,165,"#0c1016");
  rect(0,0,288,160,"#313138");
  for (let x=0;x<288;x+=32) for(let y=0;y<160;y+=32) {
    rect(x,y,31,31,(x+y)%64 ? "#35373b" : "#3a3939");
  }
  for (let i=0;i<1450;i++) {
    const x = (Math.imul(i,1522235431)>>>0)%285;
    const y = (Math.imul(1+i,711513413)>>>0)%160;
    rect(x,y,1+i%3,.85,i%2?"#14091070":"#a38e7d55");
  }
  // Faded parking lines and yellow diagonal stripes around the safe bay.
  for (const x of [17,101,177,270]) rect(x,24,2,115,"#bc9a5caa");
  for (let x=0;x<278;x+=14) rect(x,147,7,2,"#c7a751");
  for (let x=190;x<268;x+=8) rect(x,75,4,6,"#ebb548");
  for (const x of [29,101,174,249]) {
    const light=c.createRadialGradient(x,8,1,x,8,87);
    light.addColorStop(0,x>145?"#f18d3e6a":"#62c9ff58");
    light.addColorStop(1,"#00000000");
    c.fillStyle=light;
    c.fillRect(0,0,288,160);
  }
  c.restore();
  for (const left of [true,false]) {
    const w = left ? 160 : 288;
    c.save();
    if (left) c.transform(1,-.5,0,1,-160,80);
    else c.transform(1,.5,0,1,0,0);
    rect(0,-98,w,98,left?"#242633":"#41262b");
    for (let row=0;row<17;row++) for (let x=row%2*7;x<w-12;x+=14) {
      rect(x,-96+row*5,13,4,(x+row)%3?"#eed7bc10":"#110b1966");
    }
    rect(0,-23,w,23,"#171b23");
    rect(0,-24,w,2,"#d08c32");
    for(let x=2;x<w;x+=32) {
      rect(x,-98,4,98,"#151a22");
      rect(x,-98,1,98,"#61626a");
    }
    rect(0,-98,w,4,"#77716c");
    rect(0,-94,w,2,"#0b0e1a");
    if (left) {
      // Slatted shutters with narrow windows, a hanging chain, and tool drawers.
      for(const x of [12,85]) {
        rect(x,-79,60,79,"#111723");
        for(let i=0;i<14;i++) rect(x+2,-74+i*5,56,4,"#384458");
        for(let i=0;i<4;i++) rect(x+4+i*13,-60,12,8,i%2?"#86cccf":"#b9dfd5");
        tube(x+9,-85,41,2,"#43dcff");
      }
      for (let y=-72;y<-28;y+=5) rect(77,y,2,4,"#92897e");
      rect(14,-32,42,32,"#6f1e21");
      for(let y=-29;y<-2;y+=6) {
        rect(16,y,38,5,"#b83426");
        rect(25,y,18,1,"#f8dfaa");
      }
    } else {
      // Leave the center bay open for the extraction door.
      rect(125,-63,38,63,"#0c1116");
      rect(129,-59,30,59,"#233e35");
      for(const x of [126,161]) tube(x,-60,2,60,"#65ffa1");
      for(let i=0;i<3;i++) rect(133+i*8,-48,6,15,"#6db69a");
      rect(150,-25,5,2,"#f7c775");
      rect(9,-78,105,52,"#080e1a");
      rect(10,-77,103,50,"#b17143");
      rect(11,-76,101,48,"#291422");
      c.save();
      c.shadowColor="#ff3e28";
      c.shadowBlur=11;
      text(61,-51,"DOYLE & SONS",92,19,"#ffe0ae");
      c.restore();
      text(61,-36,"LAST RIDES   •   24 HR",90,10,"#ec9677");
      for(const x of [12,103]) tube(x,-74,2,7,"#ff6046");
      for(let x=182;x<273;x+=8) {
        rect(x,-71,6,31,"#8e6042");
        rect(x,-70,6,14,"#d99b5c");
      }
      for(let x=180;x<276;x+=24) rect(x,-74,3,39,"#161221");
      rect(177,-35,100,3,"#141421");
      for(const x of [27,116,197]) tube(x,-87,56,3,"#ff963e");
    }
    c.restore();
  }
  const sprite = new Sprite(Texture.from(canvas));
  sprite.texture.source.autoGenerateMipmaps = true;
  sprite.scale.set(.5);
  return sprite;
}
