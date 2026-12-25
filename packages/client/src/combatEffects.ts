import type { CombatFxEvent, UnitPublic, WeaponId, WorldSnapshot } from "@loose-cannon/shared";
import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { BurnDeaths, warmBurn } from "./burnDeaths";
import { modelCrewSkin } from "./crewPortraits";
import { worldToScreen } from "./iso";
import { facingFromDelta } from "./unitAnim";

type Burst = {
  kind: CombatFxEvent["kind"];
  shooter?: string;
  weapon: WeaponId;
  x: number; y: number; dx: number; dy: number; length: number;
  age: number; life: number; color: number; crit: boolean;
};
type Callout = {
  torched?: boolean;
  x: number; y: number; key?: string; kind: CombatFxEvent["kind"];
  age: number; dmg: number; crit: boolean; color: number; life: number;
};
type Reaction = {
  age: number; direction: number; hit: boolean; heavy: boolean; aim?: number;
};

// FX packets contain positions, not identities. Only use close matches for
// cosmetic reactions. Health, incapacitation and kills come from the server.
function at(units: UnitPublic[], x: number, y: number): UnitPublic | undefined {
  let result: UnitPublic | undefined, best = .55;
  for (const u of units) {
    const distance = Math.hypot(u.x - x, u.y - y);
    if (distance < best) {
      result = u;
      best = distance;
    }
  }
  return result;
}

// Barrel ends on the 2.7 m reference rig in model-studio, projected into
// the same eight 30-degree camera views as the weapon sprite sheets.
function barrelTip(sprite: Sprite, weapon: WeaponId) {
  const short = weapon === "pistol" || weapon === "uzi";
  const reach = short ? .72 : weapon === "tommy" ? 1.04 : weapon === "minigun" ? 1.16 : 1.11;
  const side = short ? .03 : -.09;
  const angle = (sprite.texture.frame.y / sprite.texture.frame.height - 3) * Math.PI/4;
  const c = Math.cos(angle), s = Math.sin(angle), scale = sprite.height / 2.7;
  const x = (reach*c + side*s) * scale;
  const crouch = sprite.texture.frame.x < sprite.texture.frame.width*4 ? .082 : 0;
  const y = ((reach*s - side*c)*.5 - ((short ? 1.28 : 1.23)-crouch)*Math.sqrt(.75)) * scale;
  const cos = Math.cos(sprite.rotation), sin = Math.sin(sprite.rotation);
  return {x:sprite.x + x*cos - y*sin, y:sprite.y + x*sin + y*cos};
}

function haloTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  const gradient = c.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,"#fff");
  gradient.addColorStop(.25,"#ffffff80");
  gradient.addColorStop(.57,"#ffffff25");
  gradient.addColorStop(1,"#ffffff00");
  c.fillStyle = gradient;
  c.fillRect(0,0,64,64);
  return Texture.from(canvas);
}

const GOLD = 0xffc051, RED = 0xff4c41, STEEL = 0xbad4ee;
const heavy = (w: WeaponId) => w === "shotgun" || w === "tommy" || w === "minigun";

/** Run the animation in projected world pixels. Each firing event owns one
 * timeline, even for a cone of fire or a spray of buckshot. */
export class CombatEffects {
  readonly burns = new BurnDeaths(this.light.bind(this));
  readonly ground = new Graphics();
  readonly layer = new Container();
  private trails = new Graphics();
  private glow = new Container();
  private halo = haloTexture();
  private lights: Sprite[] = [];
  private active = 0;
  private labels: Text[] = [];
  private bursts: Burst[] = [];
  private calls: Callout[] = [];
  private actors = new Map<string, Reaction>();
  private motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private narrow = false;
  hideCaptions = false;

  constructor() {
    this.ground.eventMode = this.layer.eventMode = "none";
    this.layer.addChild(this.glow, this.trails);
  }

  aim(id: string): number | undefined {
    return this.actors.get(id)?.aim;
  }

  get reduced(): boolean { return this.motion.matches; }

  clear(): void {
    this.bursts.length = this.calls.length = 0;
    this.actors.clear();
    this.burns.clear();
    this.burning.clear();
    this.ground.clear();
    this.layer.visible = false;
  }

  /** The recoil stays on the shooter and the victim. Never displace the camera
   * or the pick position during a volley. */
  react(sprite: Sprite, id: string): void {
    const r = this.actors.get(id);
    if (!r || this.reduced) return;
    const t = r.age / .22;
    const kick = Math.exp(-4 * t) * Math.cos(t * 6);
    sprite.rotation += r.direction * kick * (r.heavy ? .17 : .095);
    if (r.hit && t < .45) sprite.tint = 0xff8476;
  }

  private light(x: number, y: number, w: number, h: number, color: number, alpha: number): void {
    if (this.active >= 48 || this.reduced) return;
    let s = this.lights[this.active++];
    if (!s) {
      s = new Sprite(this.halo);
      s.blendMode = "add";
      s.anchor.set(.5);
      this.glow.addChild(s);
      this.lights.push(s);
    }
    s.visible = true;
    s.position.set(x,y);
    s.tint = color;
    s.alpha = alpha;
    s.width = w;
    s.height = h;
  }

  push(e: CombatFxEvent, snap: WorldSnapshot, previous?: WorldSnapshot): void {
    const {kind, weapon} = e;
    const attack = kind === "shot" || kind === "flame" || kind === "melee";
    const death = kind === "death", water = kind === "hydrant_spray";
    if (kind === "hit" && e.dmg === 0) return; // incapacitation has a persistent marker
    const from = worldToScreen(e.x0,e.y0);
    const to = worldToScreen(e.x1,e.y1);
    const length = Math.hypot(to.sx - from.sx, to.sy - from.sy);
    const dx = (to.sx - from.sx) / (length || 1), dy = (to.sy - from.sy) / (length || 1);
    const source = at(snap.units, e.x0, e.y0);
    const victim = at(snap.units,e.x1,e.y1) ?? (previous && at(previous.units,e.x1,e.y1));
    if (kind === "hit" && weapon === "flamethrower" && victim) {
      const skin = modelCrewSkin(victim);
      if (skin.startsWith("goon-")) warmBurn(skin as NonNullable<UnitPublic["portrait"]>);
    }
    const own = source?.posseId === snap.you.posseId;
    const incoming = victim?.posseId === snap.you.posseId;
    const height = snap.shootout ? 25 : 20;
    const x = attack || water ? from.sx : to.sx;
    const y = (attack || water ? from.sy : to.sy) - (water ? 0 : height);
    const color = own && attack ? GOLD : incoming ? RED : 0xffab44;
    const life = water ? 3.2 : death ? 4.5 : kind === "melee" ? .24 : kind === "flame" ? .38 : .46;
    const crit = !!e.crit;
    if (death && e.burnVictim) {
      this.burns.start(e.burnVictim,x,to.sy,!snap.you.insideBuildingId || !!snap.shootout || snap.mission?.id==="neon_crossfire");
    } else {
      if (this.bursts.length >= 52) this.bursts.shift();
      this.bursts.push({kind,weapon,x,y,dx,dy,length,age:0,life,color,crit,shooter:attack ? source?.id : undefined});
    }
    const actor = attack ? source : kind === "hit" ? victim : undefined;
    if (actor) {
      this.actors.set(actor.id,{age:0,direction:(attack ? -1 : 1) * Math.sign(dx), hit:!attack,
        aim:attack ? facingFromDelta(e.x1-e.x0,e.y1-e.y0) : undefined, heavy:crit || heavy(weapon)});
    }
    if (!attack && !water) {
      const key = kind === "blocked" ? undefined : e.burnVictim?.id ?? victim?.id;
      const recent = this.calls.find(c => (key ? c.key === key : Math.hypot(c.x-x,c.y-y) < 10) && c.age < .36);
      const damage = e.dmg ?? 0;
      if (recent && recent.kind === "hit" && kind === "hit") {
        recent.dmg += damage;
        recent.crit ||= crit;
        recent.age = 0;
        recent.x = x;
        recent.y = y;
        return;
      }
      if (recent && kind === "miss" && recent.kind === "hit") return;
      if (recent) this.calls.splice(this.calls.indexOf(recent),1);
      if (this.calls.length >= 14) this.calls.shift();
      this.calls.push({kind,x,y,key,torched:!!e.burnVictim,dmg:damage,crit,age:0,color: incoming ? 0xff7766 : 0xffebbd,
        life:death ? 1.22 : kind === "hit" ? .84 : .58});
    }
  }

  private gun(f: Burst, sprite?: Sprite): void {
    const {x,y,age,color,weapon} = f, g = this.trails;
    const big = heavy(weapon), buck = weapon === "shotgun";
    let {dx,dy,length} = f;
    let muzzle = Math.min(big ? 19 : 14, length * .54);
    let mx = x + dx * muzzle, my = y + dy * muzzle;
    // Anchor the flash to the interpolated gun, including its recoil. The
    // server's impact stays fixed even if the shooter keeps running.
    if (sprite?.visible && age < .22) {
      const {x:tipX,y:tipY} = barrelTip(sprite, weapon);
      const vx = x + dx * length - tipX, vy = y + dy * length - tipY;
      if (vx*dx + vy*dy > 1) {
        mx = tipX;
        my = tipY;
        muzzle = 0;
        length = Math.hypot(vx,vy);
        dx = vx/length;
        dy = vy/length;
      }
    }
    const a = 1 - age / (buck ? .21 : weapon === "uzi" ? .11 : .155);
    if (a > 0) {
      const n = buck && !this.reduced ? 5 : 1;
      const head = this.reduced ? 1 : Math.min(1,.45 + age * 10);
      for (let i=0;i<n;i++) {
        const spread = (i - (n-1)/2) * Math.min(6,length * .05);
        const tx = mx + dx * (length-muzzle) * head - dy * spread;
        const ty = my + dy * (length-muzzle) * head + dx * spread;
        const w = buck ? 1.3 : weapon === "minigun" ? 3.5 : big ? 2.6 : 1.9;
        g.moveTo(mx,my).lineTo(tx,ty).stroke({color,width:w+3,alpha:a*.28});
        g.moveTo(mx,my).lineTo(tx,ty).stroke({color,width:w,alpha:a*.94});
        g.moveTo(mx+(tx-mx)*.56,my+(ty-my)*.56).lineTo(tx,ty).stroke({color:0xfffff5,width:1,alpha:a});
      }
      if (this.reduced) return;
      const size = (buck ? 30 : big ? 22 : 15) * a;
      this.light(mx,my,88*a,65*a,color,.85);
      // Point the flash down the barrel, including steep isometric angles.
      g.poly([mx-dx*3,my-dy*3, mx-dy*size*.47,my+dx*size*.47,
        mx+dx*size*.28-dy*3,my+dy*size*.28+dx*3, mx+dx*size,my+dy*size,
        mx+dx*size*.28+dy*3,my+dy*size*.28-dx*3, mx+dy*size*.47,my-dx*size*.47])
        .fill({color:0xffffd1,alpha:a});
    }
    if (this.reduced) return;
    const t = age/f.life;
    // Brass ejects sideways, spins and falls to the floor. A shotgun drops a red hull.
    const cx = x - dy*t*19 - dx*t*8, cy = y + dx*t*6 + t*22 - 88*t*(1-t);
    const spin = t*14;
    g.moveTo(cx,cy).lineTo(cx+Math.cos(spin)*5,cy+Math.sin(spin)*5)
      .stroke({color:buck ? 0xff573c : 0xffdb71,width:buck ? 3 : 2,alpha:1-t*t});
    if (big && !this.narrow) {
      g.circle(mx+t*9,my-t*25,3+t*8).fill({color:0xc9c2b4,alpha:.22*(1-t)});
    }
  }

  private fire(f: Burst, gun?: Sprite): void {
    const tip = gun?.visible ? barrelTip(gun, f.weapon) : f;
    const x=tip.x, y=tip.y, g=this.trails;
    const vx=f.x+f.dx*f.length-x, vy=f.y+f.dy*f.length-y;
    const length=Math.hypot(vx,vy), dx=vx/(length||1), dy=vy/(length||1);
    const t = f.age / f.life;
    const n = this.narrow || this.reduced ? 7 : 13;
    const a = 1-t*t;
    // An unbroken hot core with curling tongues of progressively cooler flame.
    const endX = x + dx*length, endY = y + dy*length;
    g.poly([x,y,endX-dy*13,endY+dx*13,endX+dy*13,endY-dx*13]).fill({color:0xff8823,alpha:a});
    this.light(x,y,48,40,0xffb346,a*.9);
    g.poly([x-2*dy,y+2*dx,x+vx*.72,y+vy*.72,x+2*dy,y-2*dx]).fill({color:0xffffd8,alpha:a});
    for (let i=n;i>=1;i--) {
      const u = i/n, s = this.reduced ? u : Math.min(1,u*.85+t*.43);
      const sway = this.reduced ? 0 : Math.sin(i*5+t*13)*u*8;
      const px = x + dx*length*s - dy*sway;
      const py = y + dy*length*s + dx*sway - (this.reduced ? 0 : 24*u*t);
      const r = 3 + u*14;
      this.light(px,py,r*4,r*4,0xff5b12,a*.44);
      const tail = r*(1.25+Math.abs(sway)*.22);
      g.moveTo(px-r,py).quadraticCurveTo(px-r,py-r,px+sway,py-tail)
        .quadraticCurveTo(px+r*1.4,py-r*.51,px+r,py+r*.4)
        .quadraticCurveTo(px,py+r,px-r,py).fill({color:0xff4f16,alpha:.76*a});
      g.moveTo(px-r*.6,py).lineTo(px+sway*.8,py-tail*.76)
        .quadraticCurveTo(px+r*1.35,py+r*.72,px-r*.6,py)
        .fill({color:u>.6 ? 0xffb023 : 0xffef88,alpha:a});
      if (i%2 && !this.reduced) {
        g.circle(px+sway,py-tail-t*16,1.5).fill({color:GOLD,alpha:a});
      }
    }
  }

  private burning = new Map<string, Sprite>();
  private clock = 0;

  scorch(id:string, sprite:Sprite):void {
    this.burning.set(id,sprite);
    sprite.tint=0xff9952;
    if (!this.reduced) sprite.rotation += .12*Math.sin(this.clock*24);
  }

  private embers(sprite: Sprite):void {
    const g=this.trails, x=sprite.x, y=sprite.y-5;
    this.light(x,y-10,78,92,0xff4711,.95);
    this.light(x,y,100,32,0xff8c17,.62);
    for(let i=0;i<9;i++){
      const t=this.reduced ? i/9 : (this.clock*(1.2+i*.08)+i*.381)%1;
      const px=x+Math.sin(i*13.5+t*4)*12, py=y-48*t;
      const r=6*(1-t), sway=Math.sin(t*7+i)*6;
      if (t>.64) {
        g.circle(px,py,1.4).fill({color:0xffdd71,alpha:1-t*t});
        if (!this.reduced) g.circle(px+sway,py-8,8*t).fill({color:0x362339,alpha:.5*(1-t)});
        continue;
      }
      g.moveTo(px-r,py).quadraticCurveTo(px,py-r,px+sway,py-3*r)
        .quadraticCurveTo(px+2*r,py+r,px-r,py).fill({color:0xff4114,alpha:.93-t});
      g.circle(px,py-2,r*.58).fill({color:0xffdd58,alpha:1-t});
    }
  }

  private melee(f: Burst): void {
    const {x,y,dx,dy,length} = f, g = this.trails;
    const t = f.age / f.life;
    const blade = f.weapon === "switchblade";
    const r = Math.min(56,length + 3);
    const sweep = this.reduced ? 0 : (t-.4) * (blade ? .75 : 1.2);
    const angle = Math.atan2(dy,dx) + sweep;
    const span = blade ? .65 : 1.05;
    g.arc(x,y,r,angle-span,angle+span).stroke({color:blade ? 0x9affff : f.color,width:blade ? 4 : 8,alpha:.57*(1-t)});
    g.arc(x,y,r+1,angle-span,angle+span).stroke({color:0xffffff,width:2,alpha:1-t});
    if (blade) g.arc(x,y,r-6,angle-span,angle+.12).stroke({color:STEEL,width:1.5,alpha:1-t});
  }

  private impact(f: Burst): void {
    const {x,y,kind,crit,dx,dy,age} = f, g = this.trails;
    if (kind==="hit" && f.weapon==="flamethrower") return;
    const death = kind === "death", blood = death || kind === "hit";
    if (death) {
      const fade = Math.min(1,(f.life-age)*1.2);
      this.ground.ellipse(x,y+25,20,8).fill({color:0x58111b,alpha:.8*fade});
      for (let i=0;i<9;i++) this.ground.ellipse(x+Math.sin(i*5.3)*21,y+25+Math.cos(i*3.7)*10,4,2)
        .fill({color:0x851323,alpha:.74*fade});
    }
    if (age >= .44) return;
    const t = age/.44, a = 1-t;
    const color = death ? RED : crit ? GOLD : blood ? 0xfff6dd : kind === "blocked" ? 0xff9327 : STEEL;
    if (blood && t < .65) {
      // Four short ticks leave the figure visible. Critical hits get longer prongs.
      const r = this.reduced ? 8 : 5 + t*16, end = r+(crit || death ? 11 : 6);
      for (const i of [-1,1]) for (const j of [-1,1]) {
        g.moveTo(x+i*r,y+j*r).lineTo(x+i*end,y+j*end);
      }
      g.stroke({color,width:crit || death ? 2.8 : 1.8,alpha:a});
      this.light(x,y,62,53,color,.57*a*a);
    }
    if (this.reduced) return;
    const count = (death || crit ? 13 : 7) - (this.narrow ? 3 : 0);
    for (let i=0;i<count;i++) {
      const angle = i*2.4;
      const d = (death || crit ? 38 : 23) * (.6 + i%4*.25);
      const vx = (Math.cos(angle)+dx*.65)*d;
      const vy = (Math.sin(angle)+dy*.65)*d*.5;
      const px = x + vx*t, py = y + vy*t + t*22 - t*(1-t)*(i%3+2)*24;
      if (blood) {
        g.circle(px,py,1.25+i%3).fill({color:i%2 ? 0xbe111e : 0x760717,alpha:a});
      } else {
        g.moveTo(px,py).lineTo(px+vx*.28,py+vy*.28).stroke({color,width:1.8,alpha:a});
      }
    }
  }

  private spray(f: Burst): void {
    // Each droplet has a repeating ballistic arc, no delayed timers after a layer change.
    const g = this.trails;
    for (let i=0;i<(this.narrow ? 20 : 38);i++) {
      const t = ((this.reduced ? 0 : f.age*1.1) + i*.37)%1;
      const x = f.x + Math.sin(i*3.4) * t * 45;
      const y = f.y - 12 - t*(1-t)*(172 + i%4*24) + t*(12+Math.cos(i*2.4)*20);
      g.circle(x,y,1.6+i%3).fill({color:i%3 ? 0x60c0ff : 0xdbfbff,alpha:Math.min(.9,f.life-f.age)});
    }
  }

  private captions(zoom: number, tags: Map<string, Text>): void {
    const scale = Math.max(.82, Math.min(1.55,1/zoom));
    let used = 0;
    for (const c of this.calls) {
      const death = c.kind === "death", hit = c.kind === "hit";
      const t = c.age / c.life;
      if (t>=1) continue;
      let label = this.labels[used];
      if (!label) {
        label = new Text({text:"",resolution:2,style:{fontFamily:"Impact,Arial Black,sans-serif",
          fontWeight:"900",fontSize:17,stroke:{color:0x140c15,width:4},letterSpacing:.5}});
        label.anchor.set(.5);
        this.labels.push(label);
        this.layer.addChild(label);
      }
      label.text = c.torched ? "TORCHED" : death ? "OUT" : hit ? (c.crit ? "CRIT " : "−")+c.dmg : c.kind.toUpperCase();
      label.style.fill = c.torched ? 0xffba46 : death ? 0xff6959 : c.crit ? GOLD : hit ? c.color : STEEL;
      label.scale.set(scale*(death || c.crit ? 1.12 : hit ? .95 : .76));
      label.alpha = Math.min(1,(1-t)*4);
      label.visible = true;
      const lift = this.reduced ? 0 : 24*(1-(1-t)**3);
      label.position.set(c.x,c.y-(c.torched ? 56 : death ? 17 : 70)-lift);
      // Reserve the area above the nameplate and role, including on a phone.
      // Test the unit's own tags first, then separate bursts on close targets.
      if (c.key && !death) {
        const role = tags.get(c.key+":role");
        const tag = role?.visible ? role : tags.get(c.key);
        if (tag?.visible) label.y = Math.min(label.y, tag.y-label.height/2-4-lift);
      }
      for (let i=0;i<used;i++) {
        const other = this.labels[i]!;
        const spacing = (label.height+other.height)/2;
        if (Math.abs(label.x-other.x)<(label.width+other.width)/2 && Math.abs(label.y-other.y)<spacing) {
          label.y = other.y-spacing;
        }
      }
      used++;
    }
    for (let i=used;i<this.labels.length;i++) this.labels[i]!.visible = false;
  }

  draw(dt: number, zoom: number, narrow: boolean, tags: Map<string, Text>, guns: ReadonlyMap<string, Sprite>): void {
    this.narrow = narrow;
    this.clock += dt;
    if (!this.layer.visible && !this.bursts.length && !this.calls.length && !this.burning.size && !this.burns.active) return;
    this.layer.visible = this.burns.active || this.bursts.length + this.calls.length + this.burning.size > 0;
    this.ground.clear();
    this.trails.clear();
    if (!this.layer.visible) return;
    for (const [id,r] of this.actors) {
      if ((r.age += dt) >= .22) this.actors.delete(id);
    }
    this.active = 0;
    this.burns.draw(dt,this.ground,this.trails,this.reduced,narrow);
    for (const sprite of this.burning.values()) this.embers(sprite);
    this.burning.clear();
    for (const f of this.bursts) {
      if (f.kind === "shot") this.gun(f, f.shooter ? guns.get(f.shooter) : undefined);
      else if (f.kind === "melee") this.melee(f);
      else if (f.kind === "flame") this.fire(f, f.shooter ? guns.get(f.shooter) : undefined);
      else if (f.kind === "hydrant_spray") this.spray(f);
      else this.impact(f);
    }
    for (let i=this.active;i<this.lights.length;i++) this.lights[i]!.visible = false;
    if(this.hideCaptions) { for(const l of this.labels) l.visible=false; }
    else this.captions(zoom,tags);
    this.calls = this.calls.filter(c => (c.age += dt) < c.life);
    this.bursts = this.bursts.filter(f => (f.age += dt) < f.life);
  }
}
