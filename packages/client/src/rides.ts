import type { LightingLook, UnitPublic } from "@loose-cannon/shared";
import { Container, Graphics, Matrix, Sprite, Texture } from "pixi.js";
import { modelPropTexture, modelPropStyle } from "./modelSprites";
import { vehicleOptics } from "./streetOptics";
import { facingToDir } from "./unitAnim";

type Ride = NonNullable<UnitPublic["ride"]>;

function vehicle(masks: ReturnType<typeof vehicleOptics>) {
  const group = new Container();
  const shadow = new Sprite(masks.shadow), beams = new Sprite(masks.shafts);
  const body = new Sprite(Texture.WHITE), flares = new Sprite(masks.flares);
  const detail = new Graphics();
  for (const s of [shadow, beams, flares]) s.anchor.set(.5);
  beams.blendMode = flares.blendMode = "add";
  group.addChild(shadow, beams, body, detail, flares);
  return {group, shadow, beams, body, detail, flares};
}

/** Pool by visible count. Eight-way body frames and light masks share an axle. */
export class StreetRides {
  readonly layer = new Container();
  private masks = vehicleOptics();
  private pool: ReturnType<typeof vehicle>[] = [];
  private count = 0;
  private matrix = new Matrix();

  reset(): void {
    for (let i=0; i<this.count; i++) this.pool[i]!.group.visible = false;
    this.count = 0;
  }

  draw(ride: Ride, x: number, y: number, facing: number, moving: boolean,
    mine: boolean, behind: boolean, look: LightingLook, time: number): void {
    if (!this.pool[this.count]) {
      const car = vehicle(this.masks);
      this.layer.addChild(car.group);
      this.pool.push(car);
    }
    const {group, shadow, beams, body, detail:g, flares} = this.pool[this.count++]!;
    group.visible = true;
    group.position.set(x, y+4);
    group.alpha = behind ? .54 : 1;
    const bike = ride.kind === "motorcycle";
    const tex = modelPropTexture(ride.kind, facing, ride.id);
    const style = modelPropStyle(ride.kind, ride.id)!;
    body.visible = !!tex;
    if (tex) {
      body.texture = tex;
      body.anchor.set(.5, style.anchorY);
      body.scale.set(style.displayHeight/tex.height);
      body.tint = look.entityTint;
    }
    const {dx,dy} = facingToDir(facing);
    const size = bike ? .65 : 1;
    // Rotate in map space before applying the 2:1 camera projection.
    this.matrix.set(dx*size, dy*.5*size, -dy*2*size, dx*size, 0, 0);
    shadow.setFromMatrix(this.matrix);
    const light = look.phase === "day" ? .16 + look.rain*.3 : Math.min(1,look.neon+.35);
    this.matrix.ty = -7;
    beams.setFromMatrix(this.matrix);
    flares.setFromMatrix(this.matrix);
    beams.alpha = light*.53;
    const front = dx+dy > .01;
    beams.tint = 0xffedbf;
    flares.tint = front ? 0xfff2d1 : 0xff3823;
    flares.alpha = front ? light : moving ? .6 : .96;
    if (!front) {
      this.matrix.a *= -1;
      this.matrix.b *= -1;
      this.matrix.c *= -1;
      this.matrix.d *= -1;
      flares.setFromMatrix(this.matrix);
    }
    const vx = dx-dy, vy = (dx+dy)/2;
    g.clear();
    if (!tex) g.roundRect(-22,-19,44,20,6).fill(0xce8b28).stroke({color:0x0c0a13,width:2});
    if (bike) {
      // Crouched rider, visor and hand reaching along the handlebars.
      g.moveTo(-vx*4,-14).lineTo(vx*2,-26).stroke({color:0x0f0d18,width:13,cap:"round"});
      g.moveTo(0,-25).lineTo(vx*9,-21+vy*8).lineTo(vx*13,-19+vy*10)
        .stroke({color:0x494664,width:5,cap:"round"});
      g.circle(vx*4,-31,7).fill(0x302c46).stroke({color:0x0e0b14,width:1.5});
      g.ellipse(vx*4-2,-34,3,1.4).fill(0xa587ac);
      if (vy>=0) g.ellipse(vx*6,-31,5,2).fill(0x58dbeb);
    }
    if (moving && look.wet>.15) {
      for (let i=0;i<10;i++) {
        const t = (time*3+i*.37)%1, lateral=(i%2 ? 1 : -1)*(size*11+t*5);
        const r = size*23+22*t;
        const px = -vx*r-2*vy*lateral, py = -vy*r+vx*lateral*.5-12*t*(1-t);
        g.moveTo(px,py).lineTo(px-4*vx,py-4*vy)
          .stroke({color:0xd7e5ff,width:1.3,alpha:(1-t)*.63*look.wet});
      }
    }
    if (mine) g.poly([-6,-59,6,-59,0,-53]).fill(0xffdb60).stroke({color:0x171425,width:1.5});
  }
}
