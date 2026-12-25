import { Sprite, Texture, TilingSprite } from "pixi.js";
import type { LightingLook } from "@loose-cannon/shared";

// Painted once behind the playable grid. No sprites, lights or hit areas per window.
function panorama(): Texture {
  const canvas = document.createElement("canvas");
  const w = canvas.width = 1536, h = canvas.height = 640;
  const c = canvas.getContext("2d")!;
  let seed = 381;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  function rect(x: number, y: number, width: number, height: number, fill: string | CanvasGradient) {
    c.fillStyle = fill;
    c.fillRect(x, y, width, height);
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    rect(x-radius, y-radius, radius*2, radius*2, light);
  }
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#383946");
  sky.addColorStop(.32, "#988687");
  sky.addColorStop(.62, "#ce9471");
  sky.addColorStop(1, "#17151c");
  rect(0, 0, w, h, sky);
  for (let i = 0; i < 120; i++) glow(random()*w, random()*200, 30+random()*120, "#18192248");

  // Progressively darker rows, stepped crowns, copper fins and aerials.
  for (let layer = 0; layer < 3; layer++) {
    const ink = ["#5c5159", "#393641", "#201f28"][layer];
    for (let x = 0; x < w;) {
      const width = 22 + Math.floor(random()*39) + layer*15;
      const top = Math.round(93 + layer*54 + random()*129);
      const spire = width > 45 && random() < .41;
      rect(x, top, width, h-top, ink);
      if (spire) {
        rect(x+width*.19, top-23, width*.62, 24, ink);
        rect(x+width*.35, top-38, width*.3, 17, ink);
        rect(x+width*.5, top-72, 2, 36, ink);
        rect(x+width*.5, top-72, 2, 2, "#ff644c");
        for (let j = -1; j <= 1; j++) rect(x+width*.5+j*4, top-30, 1, 26, "#ffbf66");
      } else {
        rect(x+3, top-9, width*.4, 9, ink);
        rect(x+7, top-29, 1, 26, ink);
      }
      for (let i = 4; i < width-3; i += 7) {
        rect(x+i-2, top, 1, h-top, "#100e1855");
        for (let y = top+6; y < 454; y += 11) {
          rect(x+i, y, 3, 6, random() < .21 ? (random() < .55 ? "#ffa445" : "#f7cd94") : "#11111e62");
        }
      }
      rect(x+width*.65, top, width*.35, h-top, "#12142377");
      if (layer === 1 && random() < .3) {
        glow(x+8, top+45, 48, "#ff331999");
        rect(x+2, top+15, 12, 60, "#aa2429");
        for (let j = 0; j < 5; j++) rect(x+5, top+19+j*11, 6, 7, "#ffad85");
      }
      x += width;
    }
    if (layer < 2) rect(0, 0, w, h, "#9e8c8a30");
  }

  // A continuous elevated line, lit from the platform.
  const steel = "#13131c";
  rect(0, 286, w, 14, steel);
  rect(0, 290, w, 2, "#90634b");
  rect(0, 272, w, 2, steel);
  for (let x = 0; x < w; x += 12) rect(x, 272, 2, 16, steel);
  for (let x = 0; x < w; x += 128) {
    rect(x, 300, 9, 200, steel);
    rect(x+2, 251, 3, 35, steel);
    rect(x+2, 251, 15, 3, steel);
    glow(x+15, 256, 35, "#ff9623cc");
    rect(x+11, 254, 8, 3, "#ffeda9");
    c.beginPath();
    c.moveTo(x, 335);
    c.lineTo(x+36, 299);
    c.quadraticCurveTo(x+65, 323, x+96, 299);
    c.lineTo(x+128, 335);
    c.lineWidth = 3;
    c.strokeStyle = steel;
    c.stroke();
  }
  const fog = c.createLinearGradient(0, 0, 0, 470);
  fog.addColorStop(0, "#221d2b33");
  fog.addColorStop(.42, "#27213052");
  fog.addColorStop(1, "#121219");
  rect(0, 0, w, h, fog);
  return Texture.from(canvas);
}

export class CityBackdrop {
  readonly horizon = new TilingSprite({ texture: panorama() });
  readonly shade: Sprite;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d")!;
    const ink = c.createRadialGradient(128, 128, 44, 128, 128, 180);
    ink.addColorStop(0, "transparent");
    ink.addColorStop(.55, "#100b1870");
    ink.addColorStop(1, "#080713ff");
    c.fillStyle = ink;
    c.fillRect(0, 0, 256, 256);
    this.shade = new Sprite(Texture.from(canvas));
    this.horizon.eventMode = this.shade.eventMode = "none";
  }

  update(width: number, height: number, x: number, indoor: boolean, look: LightingLook) {
    this.shade.width = width;
    this.shade.height = height;
    this.shade.alpha = indoor ? .66 : .32 + .28 * look.neon;
    this.horizon.visible = !indoor;
    if (indoor) return;
    this.horizon.width = width;
    this.horizon.height = height;
    this.horizon.tileScale.set(height * 1.12 / 640);
    this.horizon.tilePosition.y = -height * .12;
    this.horizon.tilePosition.x = -x * .12;
    this.horizon.tint = look.phase === "night" ? 0x9398ba : look.phase === "day" ? 0xffffff : 0xffc7ae;
  }
}
