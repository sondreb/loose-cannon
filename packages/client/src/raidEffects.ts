import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { FLASH, TICK_HZ, TILE_W, type WorldSnapshot } from "@loose-cannon/shared";
import { worldToScreen } from "./iso";

const tau = Math.PI * 2;
function glowTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const light = ctx.createRadialGradient(96,96,0,96,96,96);
  for (const [n,a] of [[0,1],[.22,.62],[.53,.18],[1,0]]) light.addColorStop(n,"rgba(255,255,255," + a + ")");
  ctx.fillStyle = light;
  ctx.fillRect(0,0,192,192);
  return Texture.from(canvas);
}

/** Project a world-space blast circle onto the floor. Use authoritative ticks for
 * the flight, impact and stun deadline, interpolating between snapshots. */
export class RaidEffects {
  readonly floor = new Graphics();
  readonly air = new Container();
  private arc = new Graphics();
  private bloom = new Sprite(glowTexture());
  private last = -1;
  private tick = 0;

  constructor() {
    this.floor.eventMode = this.air.eventMode = "none";
    this.air.addChild(this.bloom,this.arc);
    this.bloom.anchor.set(.5);
    this.bloom.blendMode = "add";
  }

  draw(s: WorldSnapshot, dt: number, reduced: boolean) {
    const m = s.mission;
    this.air.visible = this.floor.visible = !!(m?.flashAim || m?.flash);
    if (!this.air.visible) return;
    if (this.last !== s.tick) {
      this.last = this.tick = s.tick;
    } else this.tick = Math.min(s.tick + TICK_HZ * .15, this.tick + dt * TICK_HZ);
    const floor = this.floor.clear(), air = this.arc.clear(), glow = this.bloom;
    glow.visible = false;
    const f = m?.flash;
    const target = f ?? s.units.find(u => u.id === m?.flashAim?.targetId);
    if (!target) return;
    const {sx:x, sy:y} = worldToScreen(target.x,target.y);
    const r = FLASH.radius * TILE_W / Math.SQRT2;
    const t = f ? (this.tick - f.burstAt) / TICK_HZ : -1;

    if (t < 0) {
      const a = f ? .95 : m?.flashAim?.count === 1 ? .17 : .43;
      floor.ellipse(x,y,r,r/2).fill({color:0x53d7ff,alpha:a*.07});
      for (let i=0;i<24;i++) {
        const k = i*tau/24;
        floor.moveTo(x+r*Math.cos(k),y+r*.5*Math.sin(k))
          .lineTo(x+r*Math.cos(k+.16),y+r*.5*Math.sin(k+.16))
          .stroke({color:0x96edff,width:f?2:1,alpha:a});
      }
      if (!f) return;
      const start = worldToScreen(f.fromX,f.fromY);
      const p = Math.max(0,1+t*TICK_HZ/FLASH.fuse);
      const point = (q:number) => ({
        x:start.sx+(x-start.sx)*q,
        y:start.sy+(y-start.sy)*q-24*(1-q)-4*q*(1-q)*66
      });
      if (reduced) return;
      const tip = point(p);
      for(let i=1;i<=12;i++){
        const pt = point(Math.max(0,p-(12-i)*.025));
        air.circle(pt.x,pt.y,.6+i*.1).fill({color:0xb4edff,alpha:i/15});
      }
      const spin = p*tau*1.85;
      const dx = 4*Math.sin(spin), dy = 4*Math.cos(spin);
      air.circle(tip.x,tip.y,7).fill({color:0x040e19,alpha:.78});
      air.moveTo(tip.x-dx,tip.y-dy).lineTo(tip.x+dx,tip.y+dy).stroke({color:0xc1c8b3,width:6});
      air.circle(tip.x,tip.y,2.8).fill(0xff961e);
      return;
    }

    if (t < 1.25 && !reduced) {
      const wave = Math.min(1,t/.48);
      const outer = r*(1-(1-wave)**3);
      floor.ellipse(x,y,outer,outer*.5).fill({color:0xc7efff,alpha:.32*(1-wave)})
        .stroke({color:0xe2fcff,width:5*(1-wave)+.2,alpha:1-wave});
      glow.visible = true;
      glow.position.set(x,y-15);
      glow.tint = t < .09 ? 0xfffbd7 : 0x75cfff;
      glow.alpha = Math.exp(-5*t);
      glow.width = 310; glow.height = 215;
      for(let i=0;i<32;i++){
        const theta = i*2.4;
        const age = t/(.4 + i%7*.068);
        if(age>=1) continue;
        const d = (55+i%9*8)*(1-(1-age)**2);
        const px = Math.cos(theta)*d, py = Math.sin(theta)*d*.5;
        const z = (26+(i*31)%80)*4*age*(1-age);
        air.moveTo(x+px,y+py-z).lineTo(x+px*.91,y+py*.91-z+4)
          .stroke({color:i%3 ? 0xffefb5 : 0x86e9ff,width:i%2+1,alpha:1-age});
      }
      for(let i=0;i<10;i++) {
        const a = t/1.25, angle = i*2.4;
        const q = x+Math.cos(angle)*(20+a*56), h = y+Math.sin(angle)*16-a*38;
        floor.circle(q,h,7+a*15).fill({color:0xcddde0,alpha:.21*(1-a)});
      }
    }
    if (!f?.stunned || this.tick >= f.burstAt + FLASH.duration) return;
    for (const u of s.units) {
      if (!u.alive || u.incapacitated || !f.stunned.includes(u.id)) continue;
      const q = worldToScreen(u.x,u.y);
      floor.ellipse(q.sx,q.sy,22,11).stroke({color:0x95edff,width:2.3});
      for (let i=0;i<3;i++){
        const a = i*tau/3+(reduced ? 0 : t*6.5);
        const cx = q.sx+Math.sin(a)*16, cy = q.sy-49+Math.cos(a)*5;
        air.poly([cx,cy-5,cx+1.4,cy-1,cx+5,cy,cx+1.4,cy+1,cx,cy+5,cx-1.4,cy+1,cx-5,cy,cx-1.4,cy-1])
          .fill(0xcaefff).stroke({color:0x155e85,width:.9});
      }
    }
  }
}
