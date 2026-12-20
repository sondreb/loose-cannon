import { Texture } from "pixi.js";

// Small pre-baked masks. Every moving vehicle shares the same projected pair of
// headlamps, so neither steering past a light nor zooming rebuilds its geometry.
type Brush = CanvasRenderingContext2D;
function mask(w: number, h: number, draw: (c: Brush) => void): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.translate(w / 2, h / 2);
  draw(c);
  return Texture.from(canvas);
}

function bloom(c: Brush, x: number, y: number, w: number, h: number, alpha: number): void {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  c.globalAlpha = alpha;
  const fade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(.24, "#ffffff8c");
  fade.addColorStop(1, "#ffffff00");
  c.fillStyle = fade;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/** Irregular strips of reflected light anchored to the pavement. */
export function reflection(): Texture {
  return mask(64, 160, c => {
    bloom(c, 0, -6, 27, 74, .38);
    let seed = 127;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    c.fillStyle = "#fff";
    for (let i = 0; i < 135; i++) {
      const y = (rand() - .5) * 156;
      const width = 2 + rand() * 19;
      c.globalAlpha = (.16 + rand() * .66) * (1 - Math.abs(y / 78));
      c.fillRect((rand() - rand()) * 21 - width / 2, y, width, .8 + rand() * 2);
    }
  });
}

/** Cone of dusty air from a street lamp. */
export function lampCone(): Texture {
  return mask(112, 96, c => {
    c.filter = "blur(2px)";
    const fade = c.createLinearGradient(0, -42, 0, 47);
    fade.addColorStop(0, "#ffffffcc");
    fade.addColorStop(.2, "#ffffff66");
    fade.addColorStop(1, "#ffffff00");
    c.fillStyle = fade;
    c.beginPath();
    c.moveTo(-6, -42);
    c.lineTo(6, -42);
    c.lineTo(53, 48);
    c.lineTo(-53, 48);
    c.fill();
    c.filter = "none";
    bloom(c, 0, -42, 35, 2.5, .7);
  });
}

export function vehicleOptics() {
  const shadow = mask(116, 76, c => {
    c.translate(0, -3);
    c.transform(1, .5, -1, .5, 0, 0);
    c.fillStyle = "#020615d9";
    c.filter = "blur(3px)";
    c.fillRect(-30, -13, 60, 26);
    c.filter = "none";
    c.fillRect(-29, -11, 58, 22);
  });
  // Direction 4 on the atlas comes towards us along the +X street. Direction 0
  // has the same footprint, rotated 180 degrees around the projected axle.
  const shafts = mask(320, 200, c => {
    c.filter = "blur(3px)";
    for (const side of [-1, 1]) {
      c.save();
      c.translate(28 + side * 9, -side * 4.5);
      c.transform(1, .58, -1, .5, 0, 0);
      const fade = c.createLinearGradient(0, 0, 108, 0);
      fade.addColorStop(0, "#ffffffbc");
      fade.addColorStop(.28, "#ffffff73");
      fade.addColorStop(1, "#ffffff00");
      c.fillStyle = fade;
      c.beginPath();
      c.moveTo(0, -2);
      c.lineTo(100, -22);
      c.lineTo(107, 22);
      c.lineTo(0, 2);
      c.fill();
      c.restore();
    }
  });
  const flares = mask(128, 64, c => {
    for (const side of [-1, 1]) {
      const x = 28 + side * 9, y = -side * 4.5;
      bloom(c, x, y, 23, 20, .52);
      bloom(c, x, y, 8, 6, 1);
      bloom(c, x, y, 24, 1.6, .9);
    }
  });
  return { shadow, shafts, flares };
}
