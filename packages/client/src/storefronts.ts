import { CITY_BLOCKS, VENUES, type LightingLook } from "@loose-cannon/shared";
import { Container, Sprite, Texture } from "pixi.js";
import { worldTexture } from "./textures";
import { worldToScreen } from "./iso";

type Block = typeof CITY_BLOCKS[number];
type Canvas = CanvasRenderingContext2D;

// Paint architecture once in local pixels. On each wall the canvas x axis runs
// along the facade, the y axis points down and the origin is at ground level.
function frontage(block: Block): Sprite {
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  const w = block.w * 32, d = block.d * 32;
  const cinema = block.style === "cinema", motel = block.style === "motel";
  const cargo = block.style === "cargo", brick = block.style === "brick";
  const h = cargo ? 43 : cinema ? 124 : motel ? 102 : 145;
  const ox = d + 74, oy = h + 118;
  // The two marquees have small type that needs to survive a close look.
  // Only these canvases need the extra resolution.
  const scale = cinema ? 2 : 1;
  canvas.width = scale * (w + d + 164);
  canvas.height = scale * ((w + d) / 2 + oy + 86);
  c.scale(scale, scale);
  c.translate(ox, oy);
  let seed = block.x * 97 + block.y;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const pink = block.name === "LUCKY 7" ? "#ffc153" : "#ff3420";
  const aqua = "#ffc169";
  const freight = ["#984139","#287c81","#dc912b","#316194"][block.y % 4]!;
  const rect = (x: number, y: number, width: number, height: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x,y,width,height);
  };
  const tube = (x: number, y: number, width: number, height: number, color: string) => {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = 10 * scale;
    rect(x, y, width, height, color);
    c.shadowBlur = 4 * scale;
    rect(x, y, width, height, color);
    c.restore();
  };
  const lettering = (title: string, x: number, y: number, size: number, width: number, color: string, glow?: string) => {
    c.save();
    c.textAlign = "center";
    c.font = "900 " + size + "px Impact, Arial Narrow, sans-serif";
    c.fillStyle = color;
    if (glow) {
      c.shadowColor = glow;
      c.shadowBlur = 14 * scale;
      c.fillText(title, x, y, width);
      c.shadowBlur = 5 * scale;
    }
    c.fillText(title, x, y, width);
    c.restore();
  };
  function wall(length: number, front: boolean) {
    c.save();
    if (front) c.transform(1, .5, 0, 1, -d, d/2);
    else c.transform(-1, .5, 0, 1, w, w/2);
    const frontArt = cinema ? (block.name === "REX" ? "rex" : "lucky") : motel ? "motel" : null;
    const painting = frontArt && worldTexture(front ? frontArt : "factory")?.source.resource;
    if (painting) {
      // The side wall's local x-axis points left. Unmirror the painted advertising.
      if (!front) { c.translate(length,0); c.scale(-1,1); }
      c.drawImage(painting,0,-h,length,h);
      if (!front) rect(0,-h,length,h,"#090d18a0");
      c.restore();
      return;
    }
    const gradient = c.createLinearGradient(0,-h,0,0);
    gradient.addColorStop(0, cargo ? freight : cinema ? "#795054" : motel ? "#ce8c6c" : "#794635");
    gradient.addColorStop(1, cargo ? "#1d2330" : "#211d28");
    c.fillStyle = gradient;
    c.fillRect(0,-h,length,h);
    if (cargo) {
      for (let i = 4; i < length; i += 6) {
        rect(i,-h+3,2,h-6,"#09142766");
        rect(i+2,-h+3,1,h-6,"#e4dabb44");
      }
      if (length < 90) for (const x of [5,23,39,57]) {
        rect(x,-h,3,h,"#131722"); rect(x,-h,1,h,"#c1bbaa");
      }
      rect(3,-h+3,21,16,"#15242d");
      if (front) lettering(block.name,14,-h+16,13,18,"#ffecc0");
      rect(length-16,-12,12,7,"#e0b341");
    } else {
      // Masonry, lintels, mullions, venetian blinds and curtains.
      for (let y = -h; y < 0; y += 4) {
        rect(0,y,length,1,"#100a1833");
        for (let x = y % 8 ? 4 : 0; x < length - 8; x += 9)
          rect(x,y+1,8,3,random() < .5 ? "#ffcca00b" : "#0a0a1612");
      }
      for (let z = 4; z < h - 34; z += motel ? 46 : 44) {
        for (let x = 8; x < length - 28; x += motel ? 48 : 35) {
          const lit = random() > .42;
          rect(x-2,-z-34,25,33,"#141624");
          rect(x,-z-31,20,26,lit ? (random() > .4 ? "#ffc170" : "#e77849") : "#324150");
          rect(x,-z-27,20,22,lit ? "#a23c1644" : "#18122266");
          if (lit) {
            c.save();
            c.shadowColor = "#ff8d34";
            c.shadowBlur = 9;
            rect(x,-z-30,20,22,"#ff9f4144");
            c.restore();
            // A few occupied rooms behind the blinds.
            if ((x+z+block.x)%3 === 0) {
              c.fillStyle = "#2b1228c9";
              c.beginPath();
              c.ellipse(x+13,-z-19,3,4,0,0,Math.PI*2);
              c.fill();
              c.beginPath();
              c.moveTo(x+6,-z-5);
              c.quadraticCurveTo(x+10,-z-24,x+19,-z-13);
              c.lineTo(x+20,-z-5);
              c.fill();
            }
          }
          for (let j=0; j<7; j++) rect(x,-z-31+j*2,20,1,"#12132288");
          rect(x+9,-z-32,2,28,"#231c28");
          rect(x,-z-18,20,2,"#231c28");
          rect(x-3,-z-4,27,3,"#82726b");
          if (motel) {
            rect(x+24,-z-35,15,35,"#242736");
            rect(x+27,-z-26,9,4,"#f2ad74");
            tube(x+27,-z-39,9,2,"#ffd18b");
          }
        }
        if (motel && z > 4) {
          rect(0,-z,length,7,"#0e1926");
          rect(0,-z-16,length,2,"#1c2d39");
          for (let i=2;i<length;i+=6) rect(i,-z-15,1.4,16,"#152833");
          tube(0,-z+2,length,2,aqua);
        }
      }
    }
    const masonry = worldTexture("tenement")?.source.resource;
    if (masonry && (brick || (cinema && !front))) {
      const bays = Math.max(1, Math.round(length / (h * 1.35)));
      c.save();
      c.globalAlpha = .86;
      for (let n=0; n<bays; n++) c.drawImage(masonry, n*length/bays, -h, length/bays, h);
      c.restore();
    }
    rect(0,-h,length,4,"#202433");
    rect(0,-4,length,4,"#11131c");
    if (!front) rect(0,-h,length,h,"#05122b66");
    if (motel || cinema) {
      tube(0,-h+2,length,3,cinema ? pink : aqua);
      tube(0,-h+8,length,1.5,pink);
    }
    if (cinema && front) {
      // Brass box office and projecting, bulb-lined marquee.
      rect(18,-84,length-36,84,"#18172b");
      for (let i=25;i<length-28;i+=24) {
        rect(i,-38,21,38,"#bc7c46");
        rect(i+2,-36,17,28,"#482431");
        rect(i+3,-35,5,26,"#ffab6755");
        rect(i+3,-35,15,8,"#dd793a");
        rect(i+3,-35,15,2,"#fff5a2");
        rect(i+14,-20,2,8,"#ffc674");
      }
      const rex = block.name === "REX";
      const span = rex ? 78 : 48;
      for (let row = 0; row < 4; row++) {
        const len = span - 15 * row;
        const z = -109 + row * 6;
        tube(12,z,len,2,"#ffc164");
        tube(length-12-len,z,len,2,"#ffc164");
      }
      // A brass-trimmed ticket window, backlit against the entrance.
      const m = length/2;
      rect(m-17,-40,34,40,"#7a2432");
      rect(m-15,-35,30,23,"#ffae61");
      rect(m-10,-26,20,14,"#502030");
      rect(m-19,-13,38,3,"#f4bc77");
      lettering("TICKETS",m,-28,7,27,"#561828");
      for (const x of [-12,10]) rect(m+x,-9,2,9,"#e9b27b");
      rect(-8,-82,length+16,44,"#571d39");
      rect(-5,-77,length+10,32,"#ffdfa0");
      for (const z of [-82,-43]) {
        tube(-6,z,length+12,3,pink);
        for (let i=-3;i<length+6;i+=7) rect(i,z,3,3,"#ff9860");
      }
      lettering(rex ? "DOUBLE FEATURE" : "NO LIMIT POKER",length/2,-63,13,length-20,"#2c1822");
      lettering(rex ? "DIE NOW   •   PAY LATER" : "CASH YOUR ALIBI",length/2,-49,13,length-20,"#441e30");
      lettering(block.name,length/2,-89,41,length-28,"#ffe8aa",pink);
      for (const x of [5,length-8]) tube(x,-h+14,3,h-19,pink);
    }
    if (brick && front) {
      rect(0,-54,length,22,"#131c28");
      lettering(block.name,length/2,-37,18,length-14,"#f2c17e");
      for (let i=0;i<length;i+=14) rect(i,-32,13,7,i%28 ? "#88352e" : "#d4b07e");
    }
    if (front && VENUES.some(v=>v.sign===block.name)) {
      const x=(Math.floor(block.w/2)+.5)*32;
      const color=cinema?"#ffce70":aqua;
      rect(x-13,-34,26,34,"#080d1c");
      rect(x-10,-30,20,29,"#693d3c");
      rect(x-8,-27,16,17,"#ffc576");
      rect(x-6,-26,11,16,"#472336");
      rect(x+6,-13,2,5,"#ffe394");
      tube(x-13,-33,2,33,color); tube(x+11,-33,2,33,color);
      tube(x-13,-34,26,2,color);
      rect(x-11,-29,22,10,"#092329");
      lettering("OPEN",x,-21,7,20,"#bdfff0",aqua);
      tube(x-14,-2,28,2,color);
    }
    c.restore();
  }
  c.save();
  c.transform(1,.5,-1,.5,0,0);
  rect(-8,-34,w+59,d+44,"#01071355");
  rect(-4,-6,w+12,d+11,"#040a1466");
  if (cinema) {
    rect(w*.5-36,d,72,42,"#6d102e");
    for (const x of [-34,32]) rect(w*.5+x,d,2,42,"#dc9144");
    for (let k=0;k<8;k++) rect(w*.5-25+7*k,d+38,3,1,"#ffd893");
  }
  c.restore();
  wall(d,false);
  wall(w,true);
  c.save();
  c.transform(1,.5,-1,.5,0,-h);
  rect(0,0,w,d,cargo ? freight : "#343241");
  const roof=worldTexture("roof")?.source.resource;
  if (!cargo && roof) c.drawImage(roof,0,0,w,d);
  for (let i=0;i< w*d/25;i++) rect(random()*w,random()*d,2,1,random()<.5?"#0003":"#fff2");
  for (let i=3;i<w;i+=cargo?6:39) {
    rect(i,0,2,d,"#11161d66");
    rect(i+2,0,1,d,"#ffffff22");
  }
  rect(0,0,w,4,"#828388"); rect(0,0,4,d,"#64646e");
  if (!cargo) {
    rect(36,45,w-67,6,"#111323");
    rect(36,43,w-67,4,"#646878");
    for (let x=118; x<w-29; x+=18) rect(x,42,2,6,"#252033");
    rect(w-33,44,5,d-45,"#111323");
    rect(w-34,43,3,d-45,"#646878");
    for (let i=0;i<2;i++) {
      const x = 28+i*49;
      rect(x+9,35,50,31,"#080d1e88");
      rect(x,36,36,32,"#101720");
      rect(x-6,30,36,32,"#626778");
      for (let j=0;j<8;j++) rect(x,34+j*3,23,2,"#242b35");
    }
  }
  c.restore();
  if (motel || cinema) {
    if (motel) {
      c.save();
      c.transform(1,.5,0,1,-d,d/2-h);
      const sign = block.name;
      for (const x of [w*.24,w*.76]) {
        rect(x,-56,5,54,"#0f1525"); rect(x+2,-56,1,54,"#6f6b76");
      }
      rect(14,-62,w-28,49,"#0f1b2c");
      tube(17,-60,w-34,2,pink); tube(17,-18,w-34,2,pink);
      for (const x of [39,w-39]) lettering("★",x,-29,21,26,"#fff4b7","#ff9642");
      lettering(sign,w/2,-25,36,w-121,"#effff1",aqua);
      c.restore();
    }
    // Vertical blade sign with lamps, visible end-on from either avenue.
    c.save();
    c.transform(1,-.5,0,1,w-d,d/2+w/2);
    const word = motel ? "MOTEL" : "OPEN";
    rect(-19,-h-31,36,137,"#202335");
    for (const x of [-17,13]) tube(x,-h-29,2,132,pink);
    for (let i=0;i<word.length;i++) lettering(word[i]!,0,-h-5+25*i,25,25,"#ffe8b7",pink);
    c.restore();
  }
  const sprite = new Sprite(Texture.from(canvas));
  // Minify roof seams and window blinds smoothly during continuous zoom.
  sprite.texture.source.autoGenerateMipmaps = true;
  sprite.texture.source.scaleMode = "linear";
  sprite.scale.set(1 / scale);
  if (block.name === "REX") {
    // Project the advertised film onto the side elevation after its key art
    // arrives. The regular windows remain if it cannot load.
    const poster = new Image();
    poster.onload = () => {
      c.save();
      c.transform(1,-.5,0,1,w-d+25,(w+d)/2-h+10);
      rect(-5,-5,106,59,"#090f1e");
      rect(-2,-2,100,52,"#d28d50");
      c.imageSmoothingQuality = "high";
      c.drawImage(poster,0,0,96,48);
      for (const x of [8,67]) tube(x,-5,21,2,"#ffce72");
      c.restore();
      sprite.texture.source.update();
    };
    poster.src = "/art/double-feature.webp";
  }
  const at = worldToScreen(block.x,block.y);
  sprite.position.set(at.sx-ox,at.sy-oy);
  return sprite;
}

// Four interleaved rows of bulbs. Animate their brightness, never rerasterize
// the facade or its lettering. Projection exactly matches the front wall.
function marquee(block: Block): Sprite[] {
  if (block.style !== "cinema") return [];
  const at = worldToScreen(block.x, block.y + block.d);
  return Array.from({length: 4}, (_, phase) => {
    const canvas = document.createElement("canvas");
    canvas.width = block.w * 32 + 24;
    canvas.height = 64;
    const c = canvas.getContext("2d")!;
    c.translate(12,10);
    c.shadowColor = "#ffdf55";
    c.shadowBlur = 6;
    c.fillStyle = "#fffad5";
    for (let x = 32 + phase * 5; x < block.w * 32 - 28; x += 20) {
      c.fillRect(x,0,2.5,1.8);
      c.fillRect(x+3,4,1.8,1.6);
    }
    const row = new Sprite(Texture.from(canvas));
    row.position.set(at.sx - 12,at.sy - (block.name === "REX" ? 67 : 73));
    row.skew.y = Math.atan(.5);
    row.scale.x = Math.hypot(1,.5);
    row.blendMode = "add";
    return row;
  });
}

function palm(variant: number): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 136; canvas.height = 165;
  const c: Canvas = canvas.getContext("2d")!;
  c.translate(68,149);
  c.fillStyle = "#03081255";
  c.beginPath(); c.ellipse(13,1,30,7,0,0,Math.PI*2); c.fill();
  const bend = (variant-1)*10;
  for (let i=0;i<21;i++) {
    const x = bend*Math.sin(i/14);
    c.fillStyle = "#31242a"; c.fillRect(x-4,-i*5,9-i*.15,6);
    c.fillStyle = i%2 ? "#845344" : "#ad7150"; c.fillRect(x-3,1-i*5,3,4);
  }
  c.translate(bend,-99);
  const colors = ["#14323b","#195050","#377468","#537c50","#569a6b"];
  for (let j=0;j<13;j++) {
    const a = j*2.4+variant;
    const x = Math.sin(a)*51, y = Math.cos(a)*33+15;
    c.strokeStyle = colors[j%5]!;
    c.lineWidth=2;
    c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(x*.7,y-44,x,y); c.stroke();
    for (let n=1;n<=13;n++) {
      const t=n/14, px=x*t*(1.4-.4*t), py=2*t*(1-t)*(y-44)+t*t*y;
      c.strokeStyle = colors[(j+n%2)%5]!;
      c.beginPath(); c.moveTo(px,py); c.lineTo(px+x*.13,py+Math.sin(t*Math.PI)*12+2); c.stroke();
    }
  }
  return Texture.from(canvas);
}

export class Storefronts {
  readonly layer = new Container();
  private blocks = CITY_BLOCKS.map(block => ({ block, sprite: frontage(block), bulbs: marquee(block) }));
  private trees: Sprite[] = [];
  private chase = 0;
  constructor() {
    const textures = [palm(0),palm(1),palm(2)];
    const positions: number[][] = [];
    for (const x of [112,116,122,128,135,140,146,151,157]) positions.push([x,16],[x-1,23],[x,36]);
    for (const [i, [x,y]] of positions.entries()) {
      const tree = new Sprite(textures[i%3]);
      const p = worldToScreen(x!,y!);
      tree.anchor.set(.5,149/165); tree.position.set(p.sx,p.sy);
      tree.scale.set(.78+(i%4)*.09);
      this.trees.push(tree);
    }
    this.layer.eventMode = "none";
    for (const {sprite, bulbs} of this.blocks) this.layer.addChild(sprite,...bulbs);
    this.layer.addChild(...this.trees);
  }
  frontDoor(x:number,y:number) {
    for(const {block:b,sprite} of this.blocks) {
      if(!sprite.visible || sprite.alpha<.65)continue;
      const v=VENUES.find(entry=>entry.sign===b.name);
      if(!v)continue;
      const depth=Math.min(b.x+b.w-x,b.y+b.d-y);
      if(depth>=0 && depth*32<155 && x+depth>=b.x && y+depth>=b.y)return v.id;
    }
  }
  /** Hit only the two projected walls, leaving the pavement and roof alone. */
  hitsRex(x: number, y: number): boolean {
    const {block:b,sprite} = this.blocks.find(({block}) => block.name === "REX")!;
    if (!sprite.visible || sprite.alpha < .65) return false;
    const depth = Math.min(b.x + b.w - x, b.y + b.d - y);
    return x + depth >= b.x && y + depth >= b.y && depth >= 1.25 && depth * 32 < 124;
  }
  obscures(x: number, y: number): boolean {
    return this.blocks.some(({block:b,sprite})=>{
      if (sprite.alpha < .65 || !sprite.visible) return false;
      const from = Math.max(0,b.x-x,b.y-y);
      return from < (b.style === "cargo" ? 1.4 : 4.5) && x+from < b.x+b.w && y+from < b.y+b.d;
    });
  }
  update(x: number, y: number, look: LightingLook, dt: number): void {
    const p = worldToScreen(x,y);
    const tint = look.phase === "night" ? 0xc2c9ee : 0xffffff;
    this.chase += dt * 5.5;
    for (const {block:b,sprite,bulbs} of this.blocks) {
      sprite.visible = Math.abs(x-b.x) < 54 && Math.abs(y-b.y) < 54;
      for (const bulb of bulbs) bulb.visible = sprite.visible;
      if (!sprite.visible) continue;
      sprite.tint = tint;
      const reach = b.style === "cargo" ? 1.6 : 5.5;
      const from = Math.max(0,b.x-x,b.y-y);
      const behind = from < reach && x+from < b.x+b.w && y+from < b.y+b.d;
      sprite.alpha += ((behind ? .3 : 1)-sprite.alpha)*Math.min(1,dt*9);
      for (let i = 0; i < bulbs.length; i++) {
        const wave = .53 + .43 * Math.cos(this.chase - Math.PI * .5 * i);
        bulbs[i]!.alpha = sprite.alpha * wave;
      }
    }
    for (const tree of this.trees) {
      tree.tint = tint;
      const near = Math.abs(tree.x-p.sx)<32 && tree.y>p.sy-6 && tree.y<p.sy+135;
      tree.alpha += ((near ? .32 : 1)-tree.alpha)*Math.min(1,dt*10);
    }
  }
}
