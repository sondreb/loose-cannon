import { Assets, Sprite, Texture, TilingSprite } from "pixi.js";
import type { LightingLook } from "@loose-cannon/shared";

export class CityBackdrop {
  readonly horizon = new TilingSprite({ texture: Texture.EMPTY });
  readonly shade: Sprite;

  async load() {
    const texture = await Assets.load<Texture>("/art/city/horizon.webp");
    texture.source.autoGenerateMipmaps = true;
    texture.source.scaleMode = "linear";
    this.horizon.texture = texture;
  }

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
    this.horizon.tileScale.set(Math.max(height, width / 2.4) / this.horizon.texture.height);
    this.horizon.tilePosition.y = 0;
    this.horizon.tilePosition.x = (width-this.horizon.tileScale.x*this.horizon.texture.width)/2 - x * .08;
    this.horizon.tint = look.phase === "night" ? 0x9398ba : look.phase === "day" ? 0xffffff : 0xffc7ae;
  }
}
