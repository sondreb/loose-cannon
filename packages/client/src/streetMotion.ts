import { AVENUES, STREETS, QUAY_X, wireStops, type LightingLook, type WorldSnapshot } from "@loose-cannon/shared";
import { Container, Graphics, Sprite, Text } from "pixi.js";
import { worldToScreen } from "./iso";
import { modelPropTexture } from "./modelSprites";
import { isoDetailBox } from "./architecture";

function surface(g: Graphics, x: number, y: number, w: number, d: number, color: number, alpha = 1): void {
  const {sx:a, sy:b} = worldToScreen(x,y);
  g.poly([a,b,a+w*32,b+w*16,a+(w-d)*32,b+(w+d)*16,a-d*32,b+d*16]).fill({color,alpha});
}

export function drawRoadPaint(g: Graphics, cx: number, cy: number, radius: number): void {
  for (const x of AVENUES) for (const y of STREETS) {
    if (Math.abs(cx-x)>radius || Math.abs(cy-y)>radius) continue;
    for (const offset of [-1.1,4.25]) {
      for (let i=0;i<9;i++) {
        const t = .3+i*.4;
        surface(g,x+t,y+offset,.21,.82,0xfff2cb,.52);
        if (x+offset<156) surface(g,x+offset,y+t,.82,.21,0xfff2cb,.52);
      }
    }
  }
}

export function drawPier(g: Graphics, x: number, y: number, look: LightingLook): void {
  surface(g,x,y,1.01,1.01,0x161926);
  for (let i=0;i<5;i++) surface(g,x,y+i*.2,1,.175,(y*7+x+i)%3 ? 0x865636 : 0x976849,look.groundBright);
}

export class StreetMotion {
  readonly traffic = new Container();
  readonly markers = new Container();
  private cars = Array.from({length: 9}, () => new Sprite());
  private headlamps = new Graphics();
  private boats = [[163,26], [163,45], [162,59], [163,71], [174,80]].map(([x,y],i)=>{
    const boat = new Graphics();
    // Local coordinates in world tiles, with the prow along positive X.
    const hull = [-87,-21,-37,-45,69,8,94,43,19,32,-87,-21];
    const color = [0x9c3126,0x2e6575,0xb5442c,0x264963,0xcd8d28][i]!;
    boat.ellipse(3,10,105,30).fill({color:0x041527,alpha:.45});
    for (let k=13;k>=0;k--) {
      boat.poly(hull.map((p,j)=>j%2?p+k:p)).fill(k===0?0xac9679:k<3?0xfbe3b8:k<10?color:0x182732);
    }
    boat.poly(hull).stroke({color:0x222538,width:3});
    for (let k=0;k<7;k++) boat.circle(-39+k*16,10+k*6,3).fill(0x0e1822);
    isoDetailBox(boat,-1.35,-.58,1.7,1.24,1,19,0xddd7b4);
    isoDetailBox(boat,-1.25,-.52,1.5,1.12,20,13,0x25374a);
    for (let k=0;k<3;k++) {
      const p = worldToScreen(-1.19+k*.47,.62);
      boat.poly([p.sx,p.sy-22,p.sx+12,p.sy-16,p.sx+12,p.sy-25,p.sx,p.sy-31]).fill(k===0?0xe88a44:0xfadf87);
    }
    isoDetailBox(boat,-1.44,-.64,1.87,1.38,33,4,0xebe4cc);
    isoDetailBox(boat,.68,-.38,.63,.5,0,8,0x52616a);
    boat.moveTo(-26,-42).lineTo(-26,-99).moveTo(-43,-79).lineTo(-8,-79).stroke({color:0x202834,width:3});
    boat.moveTo(-26,-86).lineTo(68,11).moveTo(-73,-25).lineTo(-26,-84).stroke({color:0xb1c1c5,width:1,alpha:.7});
    boat.circle(-26,-98,3).fill(0xff4c39);
    const p = worldToScreen(x,y);
    this.traffic.addChild(boat);
    return {boat,p};
  });
  readonly wake = new Graphics();
  private guide = new Graphics();
  private labels = [0,1].map(() => {
    const t = new Text({ text:"", style:{fontFamily:"Arial",fontSize:11,fontWeight:"900",letterSpacing:.6,fill:0x9dffe4} });
    t.anchor.set(.5);
    return t;
  });

  constructor() {
    this.traffic.addChild(this.headlamps, ...this.cars);
    this.markers.addChild(this.guide,...this.labels);
  }

  drawWater(g: Graphics, look: LightingLook): void {
    const dark = look.phase === "night";
    surface(g,QUAY_X,-80,135,250,dark ? 0x081b33 : 0x123344);
    for (let i=0;i<34;i++) {
      // Overlapping bands avoid bright seams along the coast at fractional zoom.
      surface(g,QUAY_X,-40,.5+i*.65,170,dark?0x154663:0x207883,.042);
    }
    surface(g,QUAY_X,0,.24,90,0x43515b);
    surface(g,QUAY_X+.24,0,.09,90,0x111d2c);
  }

  /** Only water receives moving highlights. The piers cast a dark edge into the channel. */
  private harbor(x: number, y: number, t: number, look: LightingLook): void {
    const g = this.wake.clear();
    this.boats.forEach(({boat,p},i)=>{
      boat.visible = x > QUAY_X - 40;
      boat.position.set(p.sx+Math.cos(t+i)*2,p.sy+Math.sin(t*1.45+i)*2);
      boat.rotation=.012*Math.sin(t*1.5+i);
      boat.tint=look.entityTint;
    });
    if (x < QUAY_X - 40) return;
    const piers = [[16,24,172],[49,57,174],[62,67,172],[74,82,172]];
    for (const [top,end,right] of piers) {
      surface(g,QUAY_X,end,right-QUAY_X,.22,0x071c26,.9);
      surface(g,right,top,.21,end-top,0x0c1b24,.85);
      for (let px=QUAY_X;px<right;px+=3) {
        const p = worldToScreen(px,end);
        g.rect(p.sx-4,p.sy-13,8,20).fill(0x202735);
        g.ellipse(p.sx,p.sy-13,4,2).fill(0xc6af83);
        g.rect(p.sx-4,p.sy-9,8,3).fill(0xe19a44);
      }
    }
    const dark = look.phase === "night";
    for (let i=0;i<2850;i++) {
      const u = QUAY_X+.5+((Math.imul(i, 1513552781)>>>0)%4200)/100;
      const v = ((Math.imul(i+32, 733197517)>>>0)%12200)/100-16;
      if (Math.abs(v-y)>32 || (v>56 && v<75 && u>=168 && u<171) ||
          piers.some(([a,b,r])=>v>a-.15 && v<b+.15 && u<r+.3)) continue;
      const p = worldToScreen(u,v);
      const wave = Math.sin(t*1.65+i*2.97);
      const width = 5+(i%13)+4*wave;
      const light = Math.abs(u-QUAY_X-v+20)<1.6 || Math.abs(u-QUAY_X-v+54)<1.5;
      const color = light ? (v<40 ? 0xed88a3 : 0xffbc62) : i%4 ? 0x69dce1 : 0x071a30;
      g.rect(p.sx+wave*4,p.sy+wave*1.8,width,i%2+1)
        .fill({color,alpha: (light ? .49 : dark ? .15 : .22)*(.8+.6*wave)});
    }
  }

  // Scenery only. Parked, interactive vehicles remain authoritative props.
  private trafficFlow(cx: number, cy: number, t: number, look: LightingLook): void {
    const g = this.headlamps.clear();
    this.cars.forEach((car,i) => {
      const reverse = i%2 === 1;
      const y = STREETS[i%3]!+(reverse ? .85 : 3.15);
      const travel = (t*(7.4+i%4)+i*37.6)%158;
      const x = reverse ? QUAY_X-travel : travel;
      car.visible = Math.abs(cx-x)<33 && Math.abs(cy-y)<32;
      if (!car.visible) return;
      const tex = modelPropTexture(i%4 === 0 ? "taxi" : "sedan",reverse?0:4);
      if (!tex) { car.visible = false; return; }
      const {sx,sy}=worldToScreen(x,y);
      car.texture = tex;
      car.anchor.set(.5,.75);
      car.scale.set(104/tex.height);
      car.position.set(sx,sy);
      car.tint = look.entityTint;
      const sign = reverse ? -1 : 1;
      g.ellipse(sx,sy+2,30,12).fill({color:0x030911,alpha:.5});
      if (look.phase!=="day") {
        g.poly([sx,sy-12,sx+sign*84-19,sy+sign*42+10,sx+sign*84+19,sy+sign*42-10])
          .fill({color:0xffdfa1,alpha:.1});
      }
    });
  }

  update(snap: WorldSnapshot, x: number, y: number, time: number, look: LightingLook): void {
    this.markers.visible = this.traffic.visible = this.wake.visible = !snap.you.insideBuildingId;
    if (snap.you.insideBuildingId) return;
    this.harbor(x,y,time,look);
    this.trafficFlow(x,y,time,look);
    const g = this.guide.clear();
    const leader = snap.units.find(u => u.posseId === snap.you.posseId && u.isPlayerLeader);
    if (leader?.route) {
      let from = {x,y}, offset = (time*2)%.5;
      for (const to of leader.route) {
        const distance = Math.hypot(to.x-from.x,to.y-from.y);
        for (;offset<distance;offset+=.5) {
          const t = offset/distance;
          const p = worldToScreen(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t);
          g.circle(p.sx,p.sy,2.6).fill({color:0xffd263,alpha:.85}).stroke({color:0x231c17,width:1});
        }
        offset-=distance;
        from=to;
      }
    }
    for (const t of this.labels) t.visible = false;
    if (!snap.you.wire) return;
    wireStops(snap.you.wire).forEach((stop,i)=>{
      const prop = snap.props.find(p=>p.id===stop.id);
      if (!prop || Math.hypot(x-prop.x,y-prop.y)>32) return;
      const {sx,sy}=worldToScreen(prop.x,prop.y);
      const color=stop.id==="wire_pier"?0xff9669:0x72ffdb;
      const pulse = (time*.85)%1;
      g.ellipse(sx,sy+3,15+pulse*18,7+pulse*9).stroke({color,alpha:1-pulse,width:2});
      const label = this.labels[i]!;
      label.visible = true;
      label.text = stop.label.toUpperCase();
      label.tint = color;
      const h = sy-84+Math.sin(time*3)*2;
      label.position.set(sx,h);
      const w = label.width+18;
      g.roundRect(sx-w/2,h-11,w,22,4).fill(0x0a1a21).stroke({color,width:1.5});
      g.poly([sx-5,h+15,sx+5,h+15,sx,h+21]).fill(color);
    });
  }
}
