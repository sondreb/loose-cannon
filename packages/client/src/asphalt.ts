/**
 * Combat-scene asphalt helpers — continuous wet charcoal surface (not a diamond grid).
 * Colors sampled from packages/client/public/art/combat-scene.jpg.
 */

/** Smooth multi-octave noise in ~0..1 from world tile coords (continuous across tiles). */
export function asphaltNoise(wx: number, wy: number): number {
  const n =
    Math.sin(wx * 1.73 + wy * 0.91) * 0.37 +
    Math.sin(wx * 0.41 - wy * 1.27) * 0.28 +
    Math.sin((wx + wy) * 2.33) * 0.2 +
    Math.sin(wx * 4.17 + wy * 3.61) * 0.15 +
    Math.sin(wx * 0.13 + wy * 0.19) * 0.12;
  return Math.min(1, Math.max(0, n * 0.5 + 0.5));
}

/** Finer grit octave for speckles. */
export function asphaltGrit(wx: number, wy: number): number {
  const n =
    Math.sin(wx * 11.3 + wy * 7.7) * 0.45 +
    Math.sin(wx * 19.1 - wy * 13.4) * 0.35 +
    Math.sin((wx * 3.1 + wy * 5.7) * 2.2) * 0.2;
  return n * 0.5 + 0.5;
}

/** One transparent eight-tile road repeat. Longitudinal wear follows the
 * lanes, while the base asphalt keeps its continuous city-wide UVs. */
export function paintRuts(c: CanvasRenderingContext2D): void {
  let seed = 917;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const falloff = c.createLinearGradient(0, 0, 256, 0);
  for (const [at, color] of [
    [0, "#030614da"], [.045, "#0709129c"], [.14, "#1b273e30"],
    [.28, "#85a8cd36"], [.47, "#22345316"], [.5, "#0c0d1836"],
    [.63, "#34446438"], [.77, "#799bbe27"], [.93, "#17142028"], [1, "#070914bb"],
  ] as const) falloff.addColorStop(at, color);
  c.fillStyle = falloff;
  c.fillRect(0, 0, 256, 512);
  for (const x of [37, 89, 167, 219]) {
    for (let i = 0; i < 34; i++) {
      const dx = (random() - .5) * 16, y = random() * 512;
      const length = 10 + 174 * random(), width = 1 + random() * 2;
      c.fillStyle = i % 5 === 0 ? "#aacbfc20" : "#05061427";
      for (const start of [y, y - 512]) c.fillRect(x + dx, start, width, length);
    }
  }
  // Broken white shoulder paint, scratches in the centre stripe and
  // aluminium road studs with a warm reflective face.
  for (const x of [15, 238]) {
    c.fillStyle = "#bebbb88a";
    c.fillRect(x, 0, 3, 512);
  }
  for (let i = 0; i < 600; i++) {
    const x = [15, 238, 124, 131][i % 4];
    c.fillStyle = i % 3 ? "#17152685" : "#0c0b18aa";
    c.fillRect(x + random() * 4 - 2, random() * 512, 1 + random() * 3, 1 + random() * 8);
  }
  for (let y = 60; y < 512; y += 128) {
    c.fillStyle = "#0b0b13";
    c.fillRect(125, y, 6, 7);
    c.fillStyle = "#ab8761";
    c.fillRect(125, y, 5, 5);
    c.fillStyle = "#ffe8ad";
    c.fillRect(125, y, 5, 2);
  }
}

/**
 * Base asphalt RGB matching combat-scene night streets:
 * dry charcoal with cool bias; wet deep blue-black.
 */
export function asphaltColor(
  wx: number,
  wy: number,
  wet: number,
  war: number,
  bright: number,
): number {
  const t = asphaltNoise(wx, wy);
  const g = asphaltGrit(wx + 0.3, wy - 0.2);

  // Concept art dry: ~#1c1c26 – #2a2a36; wet darker with blue sheen
  const dryLo = 0x16161e;
  const dryHi = 0x262630;
  const wetLo = 0x101018;
  const wetHi = 0x1c2430;

  let c = lerp(dryLo, dryHi, t * 0.65 + g * 0.12);
  if (wet > 0.15) {
    const wC = lerp(wetLo, wetHi, t * 0.55 + 0.2);
    c = lerp(c, wC, Math.min(1, wet * 0.95));
  }
  // War zone: slight warm blood-dirt
  if (war > 0.05) c = lerp(c, 0x1a1214, war * 0.55);
  if (bright !== 1) c = shade(c, bright);
  return c;
}

/** Sidewalk concrete — cooler gray, continuous. */
export function sidewalkColor(wx: number, wy: number, war: number, bright: number): number {
  const t = asphaltNoise(wx * 0.7, wy * 0.7);
  let c = lerp(0x4e4c58, 0x5a5866, t * 0.5);
  if (war > 0.05) c = lerp(c, 0x3e3438, war * 0.4);
  if (bright !== 1) c = shade(c, bright);
  return c;
}

function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.max(0, (color & 0xff) * factor));
  return (r << 16) | (g << 8) | b;
}

function lerp(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}
