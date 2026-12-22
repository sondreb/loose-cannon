import { TRAFFIC, trafficX, TICK_HZ, QUAY_X, wireStops, type LightingLook, type WorldSnapshot } from "@loose-cannon/shared";
import { Container, Graphics, Sprite, Text } from "pixi.js";
import { worldToScreen } from "./iso";
import { modelPropTexture } from "./modelSprites";
import { isoDetailBox } from "./architecture";
import { vehicleOptics, reflection } from "./streetOptics";

function surface(g: Graphics, x: number, y: number, w: number, d: number, color: number, alpha = 1): void {
  const {sx:a, sy:b} = worldToScreen(x,y);
  g.poly([a,b,a+w*32,b+w*16,a+(w-d)*32,b+(w+d)*16,a-d*32,b+d*16]).fill({color,alpha});
}

export function drawPier(g: Graphics, x: number, y: number, look: LightingLook): void {
  surface(g,x,y,1.01,1.01,0x161926);
  for (let i=0;i<5;i++) {
    const grain = Math.imul((x * 37 + y * 177 + i), 1513552781) >>> 0;
    const color = [0x684938,0x8e6042,0x785541,0x966951,0x795341][grain % 5]!;
    surface(g,x,y+i*.2,1,.175,color,Math.min(1, look.groundBright));
    if (grain % 3 === 1) surface(g,x+.04,y+i*.2+.05,.5,.03,0xfbc688,.29);
  }
  if (x % 3 === 0) {
    for (const v of [.09,.88]) surface(g,x+.05,y+v,.075,.075,0x282127);
  }
}

export class StreetMotion {
  readonly traffic = new Container();
  readonly markers = new Container();
  private streakTexture = reflection();
  private cars = this.createFleet();
  private fleetTick = -1;
  private fleetTime = 0;
  private boats = [[163,26], [163,45], [162,59], [163,71], [174,80]].map(([x,y],i)=>{
    const boat = new Graphics();
    // Local coordinates in world tiles, with the prow along positive X.
    const hull = [-87,-21,-37,-45,69,8,94,43,19,32,-87,-21];
    const color = [0x9c3126,0x2e6575,0xb5442c,0x264963,0xcd8d28][i]!;
    boat.poly(hull.map((p,j)=>j%2?p+18:p-6)).fill({color:0x071322,alpha:.55});
    for (let k=13;k>=0;k--) {
      boat.poly(hull.map((p,j)=>j%2?p+k:p)).fill(k===0?0xac9679:k<3?0xfbe3b8:k<10?color:0x182732);
    }
    boat.poly(hull).stroke({color:0x222538,width:3});
    // Waterline stripe, rubber fenders and bow rail.
    boat.moveTo(-85,-12).lineTo(19,41).lineTo(92,52).stroke({width:1.5,color:0xe8d091});
    for (let k=0;k<5;k++) {
      const x = -72+k*19, y = -7+k*9.5;
      boat.ellipse(x,y,4.5,6).fill(0x101925).stroke({width:1.5,color:0x697279});
      boat.ellipse(x,y,2,3).fill(0x4d4042);
    }
    boat.moveTo(19,22).lineTo(94,33).lineTo(69,-2).stroke({color:0xe4dabb,width:1.5});
    for (let k=0;k<5;k++) {
      const x=19+k*18.75, y=22+k*2.75;
      boat.moveTo(x,y).lineTo(x,y+11).stroke({color:0xceae83,width:1.5});
    }
    isoDetailBox(boat,-1.35,-.58,1.7,1.24,1,19,0xddd7b4);
    isoDetailBox(boat,-1.25,-.52,1.5,1.12,20,13,0x25374a);
    for (let k=0;k<3;k++) {
      const p = worldToScreen(-1.19+k*.47,.62);
      boat.poly([p.sx,p.sy-22,p.sx+12,p.sy-16,p.sx+12,p.sy-25,p.sx,p.sy-31]).fill(k===0?0xe88a44:0xfadf87);
    }
    isoDetailBox(boat,-1.44,-.64,1.87,1.38,33,4,0xebe4cc);
    isoDetailBox(boat,.68,-.38,.63,.5,0,8,0x52616a);
    for (let k=0;k<2;k++) {
      const p = worldToScreen(.26,-.45+k*.52);
      boat.poly([p.sx,p.sy-22,p.sx-13,p.sy-15.5,p.sx-13,p.sy-25,p.sx,p.sy-31])
        .fill(0x466873).stroke({color:0x071c2f,width:1.5});
    }
    const ring = worldToScreen(.36,.31);
    boat.ellipse(ring.sx,ring.sy-11,6,7).stroke({color:0xc74127,width:4});
    boat.moveTo(ring.sx,ring.sy-20).lineTo(ring.sx,ring.sy-16)
      .moveTo(ring.sx,ring.sy-6).lineTo(ring.sx,ring.sy-2).stroke({color:0xffedc9,width:4});
    isoDetailBox(boat,-.81,-.45,.28,.26,37,16,0x364048);
    isoDetailBox(boat,-.81,-.45,.28,.26,53,4,0x9b3f2c);
    boat.moveTo(-26,-42).lineTo(-26,-99).moveTo(-43,-79).lineTo(-8,-79).stroke({color:0x202834,width:3});
    boat.moveTo(-26,-86).lineTo(68,11).moveTo(-73,-25).lineTo(-26,-84).stroke({color:0xb1c1c5,width:1,alpha:.7});
    boat.poly([-26,-94,-52,-93,-48,-87,-55,-82,-26,-85]).fill(color);
    boat.circle(-26,-98,8).fill({color:0xff4c39,alpha:.2});
    boat.circle(-26,-98,3).fill(0xff4c39);
    const p = worldToScreen(x,y);
    const glint = new Sprite(this.streakTexture);
    glint.anchor.set(.5);
    glint.tint = 0xffb250;
    glint.blendMode = "add";
    glint.width = 69;
    glint.height = 66;
    this.traffic.addChild(glint, boat);
    return {boat,p,glint};
  });
  readonly wake = new Container();
  private swells: Graphics[] = [];
  private guide = new Graphics();
  private labels = [0,1].map(() => {
    const t = new Text({ text:"", resolution:2, style:{fontFamily:"Arial",fontSize:11,fontWeight:"900",letterSpacing:.6,fill:0x9dffe4} });
    t.anchor.set(.5);
    return t;
  });

  constructor() {
    this.traffic.eventMode = this.markers.eventMode = this.wake.eventMode = "none";
    this.markers.addChild(this.guide,...this.labels);
  }

  private createFleet() {
    const {shadow, shafts, flares} = vehicleOptics();
    const cast = new Container(), bodies = new Container(), bulbs = new Container();
    this.traffic.addChild(cast, bodies, bulbs);
    return TRAFFIC.map(({ reverse }, i) => {
      const tint = i % 4 ? 0xcce7ff : 0xffd792;
      const contact = new Sprite(shadow), beam = new Sprite(shafts);
      const car = new Sprite(), flare = new Sprite(flares), streak = new Sprite(this.streakTexture);
      car.anchor.set(.5, .75);
      for (const sprite of [contact, beam, flare, streak]) {
        sprite.anchor.set(.5);
        if (sprite !== contact) sprite.blendMode = "add";
      }
      if (reverse) beam.rotation = Math.PI;
      beam.tint = tint;
      streak.width = 36;
      streak.height = 71;
      streak.tint = flare.tint = reverse ? 0xff351c : tint;
      cast.addChild(contact, beam, streak);
      bodies.addChild(car);
      bulbs.addChild(flare);
      return {contact, beam, car, flare, streak, reverse};
    });
  }

  drawWater(g: Graphics, look: LightingLook): void {
    const dark = look.phase === "night";
    surface(g,QUAY_X,-80,135,250,dark ? 0x081b33 : 0x123344);
    for (let i=0;i<34;i++) {
      // Overlapping bands avoid bright seams along the coast at fractional zoom.
      surface(g,QUAY_X,-40,.5+i*.65,170,dark?0x1a6172:0x207883,.042);
    }
    surface(g,QUAY_X,0,.24,90,0x43515b);
    surface(g,QUAY_X+.24,0,.09,90,0x111d2c);
  }

  /** Build the pier edges and bands of glints once. Rebuilding thousands of
   * paths per frame on the coast used to interrupt movement and zoom. */
  private buildHarbor(): void {
    const g = this.wake.addChild(new Graphics());
    this.swells = Array.from({length: 9}, () => this.wake.addChild(new Graphics()));
    const piers = [[16,24,172],[49,57,174],[62,67,172],[74,82,172]];
    for (const [top,end,right] of piers) {
      surface(g,QUAY_X,end,right-QUAY_X,.22,0x071c26,.9);
      surface(g,right,top,.21,end-top,0x0c1b24,.85);
      for (let px=QUAY_X;px<right;px+=3) {
        const p = worldToScreen(px,end);
        const catwalk = (end === 57 || end === 67) && px < 171 && px + 3 > 168;
        if (px+3<right && !catwalk) {
          g.moveTo(p.sx,p.sy-6).quadraticCurveTo(p.sx+48,p.sy+49,p.sx+96,p.sy+42)
            .stroke({color:0x152131,width:3});
        }
        g.ellipse(p.sx,p.sy+8,11,4).fill({color:0x08162a,alpha:.64});
        g.rect(p.sx-4,p.sy-13,8,20).fill(0x202735);
        g.ellipse(p.sx,p.sy-13,4,2).fill(0xc6af83);
        g.rect(p.sx-4,p.sy-9,8,3).fill(0xe19a44);
      }
    }
    for (let i=0;i<2850;i++) {
      const u = QUAY_X+.5+((Math.imul(i, 1513552781)>>>0)%4200)/100;
      const v = ((Math.imul(i+32, 733197517)>>>0)%12200)/100-16;
      if ((v>56 && v<75 && u>=168 && u<171) ||
          piers.some(([a,b,r])=>v>a-.15 && v<b+.15 && u<r+.3)) continue;
      const p = worldToScreen(u,v);
      const width = 5+(i%13);
      const light = Math.abs(u-QUAY_X-v+20)<1.6 || Math.abs(u-QUAY_X-v+54)<1.5;
      const color = light ? (v<40 ? 0xed88a3 : 0xffbc62) : i%4 ? 0x69dce1 : 0x071a30;
      this.swells[i%this.swells.length]!.rect(p.sx,p.sy,width,i%2+1)
        .fill({color,alpha: light ? .68 : .30});
    }
  }

  private harbor(x: number, t: number, look: LightingLook): void {
    this.wake.visible = x > QUAY_X - 40;
    this.boats.forEach(({boat,p,glint},i)=>{
      boat.visible = glint.visible = this.wake.visible;
      if (!boat.visible) return;
      boat.position.set(p.sx+Math.cos(t+i)*2,p.sy+Math.sin(t*1.45+i)*2);
      boat.rotation=.012*Math.sin(t*1.5+i);
      boat.tint=look.entityTint;
      glint.position.set(boat.x-34,boat.y+34);
      glint.alpha=look.neon*(.4+.11*Math.sin(t*1.8+i));
    });
    if (!this.wake.visible) return;
    if (!this.swells.length) this.buildHarbor();
    this.swells.forEach((band,i) => {
      const wave = Math.sin(t * (1.2 + i * .1) + i * 2.4);
      band.position.set(wave * 4, wave * 1.8);
      band.alpha = (.56 + .42 * wave) * (look.phase === "night" ? .78 : 1);
    });
  }

  // Scenery only. Parked, interactive vehicles remain authoritative props.
  passingCar(sx: number, sy: number) {
    if (!this.traffic.visible) return undefined;
    const index = this.cars.findIndex(({car}) => car.visible &&
      Math.abs(car.x-sx) < 32 && Math.abs(car.y-15-sy) < 20);
    return TRAFFIC[index];
  }

  private trafficFlow(snap: WorldSnapshot, cx: number, cy: number, time: number, look: LightingLook): void {
    // Advance between snapshots so cars do not jump a whole packet at a time.
    if (snap.tick !== this.fleetTick) {
      this.fleetTick = snap.tick;
      this.fleetTime = time;
    }
    const tick = snap.tick + Math.min(.2,time-this.fleetTime)*TICK_HZ;
    const light = look.phase === "day" ? look.rain * .43 : Math.min(1, look.neon + .28);
    this.cars.forEach(({contact, beam, car, flare, streak, reverse},i) => {
      const path = TRAFFIC[i]!;
      const y = path.y;
      const x = trafficX(path, tick);
      const range = Math.max(Math.abs(cx-x), Math.abs(cy-y));
      const tex = range < 44 && !snap.takenCars?.includes(path.id) && modelPropTexture("car",reverse?0:4,path.id);
      contact.visible = car.visible = !!tex;
      flare.visible = beam.visible = !!tex && light > 0;
      streak.visible = flare.visible && look.rain > 0;
      if (!tex) return;
      const {sx,sy}=worldToScreen(x,y);
      const fade = Math.min(1, x / 5, (QUAY_X - x) / 5, (44 - range) / 4);
      car.texture = tex;
      car.scale.set(104/tex.height);
      car.position.set(sx,sy);
      car.tint = look.entityTint;
      contact.position.set(sx,sy);
      contact.alpha = car.alpha = fade;
      if (!flare.visible) return;
      beam.position.set(sx,sy-(reverse ? 24 : 0));
      beam.alpha = (.31 + .13 * look.wet) * light * fade;
      flare.position.set(sx,sy);
      flare.alpha = light * fade;
      streak.position.set(sx+28,sy+43);
      streak.alpha = .5 * look.wet * light * fade;
    });
  }

  update(snap: WorldSnapshot, x: number, y: number, time: number, look: LightingLook): void {
    this.markers.visible = this.traffic.visible = this.wake.visible = !snap.you.insideBuildingId;
    if (snap.you.insideBuildingId) return;
    this.harbor(x,time,look);
    this.trafficFlow(snap,x,y,time,look);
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
      const focus = worldToScreen(x,y);
      if (Math.abs(focus.sx-sx)<112 && Math.abs(focus.sy-sy+69)<53) return;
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
