import type { ModelCrewSkin } from "./crewPortraits";

// Metres in the GLB's joint space. Batch all the pieces with one finish on
// each joint together, including the turned edges of the cloth.
type Finish = "shell" | "hide" | "felt" | "ivory" | "brass" | "steel" | "wine";
type Point = [number, number, number];
type Panel = { finish: Finish; positions: number[]; uv: number[]; indices: number[] };
type Row = [height: number, width: number, depth: number, opening: number];

function panels() {
  const parts = new Map<Finish, Panel>();
  function grid(finish: Finish, columns: number, rows: number, sample: (u: number, row: number) => Point) {
    let part = parts.get(finish);
    if (!part) {
      part = { finish, positions: [], uv: [], indices: [] };
      parts.set(finish, part);
    }
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const n = part.positions.length / 3;
      const u = i / columns;
      part.positions.push(...sample(u, j));
      part.uv.push(u, 1 - j / rows);
      if (i && j) {
        const a = n - columns - 2;
        part.indices.push(a, a + 1, n, a, n, n - 1);
      }
    }
  }
  // A continuous open curve from one lapel, around the back, to the other.
  function wrap(finish: Finish, rows: Row[], roll = 0) {
    grid(finish, 40, rows.length - 1, (u, j) => {
      const [y, w, d, gap] = rows[j];
      const a = gap + (Math.PI - gap) * 2 * u;
      const fold = 1 + .025 * Math.cos(8 * a);
      return [w * Math.sin(a) * fold, y - roll * Math.cos(a), d * Math.cos(a) * fold];
    });
  }
  // Domed studs with a bevel. Also used for the trouser rivets.
  function stud(finish: Finish, x: number, y: number, z: number, r: number) {
    grid(finish, 10, 6, (u, j) => {
      const a = u * 2 * Math.PI, b = (j - 3) * .51;
      return [x + r * Math.sin(a) * Math.cos(b), y + r * Math.sin(b), z + r * Math.cos(a) * Math.cos(b)];
    });
  }
  return { grid, wrap, stud, parts };
}

export function jacket(outfit: ModelCrewSkin) {
  const { grid, wrap, stud, parts } = panels();
  const suit = ["goon-m-02", "goon-m-07", "goon-f-12", "goon-f-10"].includes(outfit);
  const biker = ["goon-m-01", "goon-m-03", "goon-f-01", "goon-f-07", "goon-f-11"].includes(outfit);
  const hardware = biker || outfit === "goon-f-08" ? "steel" : "brass";
  if (suit || biker || outfit === "goon-f-05") {
    // The sides flare out from the belt. Cut away the fronts to clear
    // the thighs in the ready pose and keep the buckle visible.
    const hem = suit ? (outfit === "goon-m-02" ? .685 : .765) : biker ? .925 : .825;
    const spread = suit ? .312 : .289;
    wrap("shell", [
      [hem + .01, spread - .012, .21, 1.02], [hem, spread, .225, 1.02],
      [hem + .022, spread, .227, .94], [.976, .28, .216, .61],
      [1.046, .248, .198, .4], [1.135, .225, .179, .25],
    ], -.018);
    wrap("hide", [[hem + .007, spread + .002, .229, 1.02], [hem + .018, spread + .002, .23, .98]], -.018);
    if (suit) {
      // Stitched half-belt across the back of the coat.
      wrap("hide", [[1.008,.281,.214,2.13],[1.048,.247,.202,2.13]]);
      for (const side of [-1,1]) stud("brass",side*.199,1.027,-.14,.014);
    }
  }
  if (suit || biker || outfit === "goon-m-08" || outfit === "goon-f-09") {
    const high = biker || outfit === "goon-m-08";
    const y = high ? 1.594 : 1.561;
    wrap(high ? "hide" : "shell", [
      [1.446, .232, .173, .86], [1.493, .207, .169, .72],
      [y, .15, .141, .61], [y + .006, .138, .13, .62], [y - .021, .128, .116, .62],
    ], .032);
    wrap(hardware, [[y - .013, .163, .149, .63], [y - .009, .161, .148, .63]], .032);
  }
  if (outfit.startsWith("goon-m") && outfit !== "goon-m-08" && outfit !== "goon-m-06") {
    // Peaked revers, narrow at the waist, with a pressed ridge and a notch.
    const dress = outfit === "goon-m-04";
    const rows: [number, number, number, number, number][] = [
      [1.114,.052,.078,.187,.178], [1.248,.078,.154,.209,.198],
      [1.385,.098,.229,.228,.16], [1.444,.108,.258,.223,.134],
      [1.431,.108,.194,.224,.185], [1.49,.105,.214,.212,.146],
      [1.535,.077,.133,.107,.067],
    ];
    for (const side of [-1, 1]) {
      grid(suit ? "hide" : "shell", 8, rows.length - 1, (u, j) => {
        const [y, inner, outer, z, edge] = rows[j];
        const t = side > 0 ? u : 1 - u;
        return [side * (inner + (outer - inner) * t), y + .017 * t,
          z + (edge - z) * t * t + .014 * Math.sin(Math.PI * t)];
      });
      stud(hardware, side * .143, 1.403, .231, .011);
      if (dress || suit || outfit === "goon-m-05") {
        const collar = [[.074,1.408,.239,.003],[.026,1.489,.236,.092],
          [.035,1.511,.196,.079],[.067,1.544,.078,.041]];
        grid(dress ? "ivory" : "wine", 6, collar.length - 1, (u, j) => {
          const t = side > 0 ? u : 1 - u;
          const [x,y,z,width] = collar[j];
          return [side * (x + t * width), y + t * .008, z - t * .012];
        });
      }
    }
    if (dress) grid("brass", 1, 1, (u, j) => [(u - .5) * .073, 1.295 + .012 * j, .233]);
  }
  // Studded belts and recessed buckles, below the moving front.
  const punk = ["goon-f-08","goon-m-06","goon-f-03"].includes(outfit);
  if (punk || outfit === "goon-m-08" || outfit === "goon-f-09") {
    wrap("hide", [[.914,.252,.187,.21],[.921,.258,.193,.21],[.985,.258,.193,.21],[.992,.252,.187,.21]]);
    for (let i = 1; i < 20; i++) {
      const a = i * Math.PI / 10;
      stud(hardware, .259 * Math.sin(a), .954, .193 * Math.cos(a), punk ? .013 : .008);
    }
  }
  if (outfit.startsWith("goon-")) {
    grid("hide", 1, 1, (u,j) => [(u-.5)*.071,.937+.036*j,.191]);
    grid(hardware, 1, 1, (u,j) => [u*.042,.951+.008*j,.193]);
  }
  if (!suit && outfit.startsWith("goon-")) {
    // Curb chain slung between belt loops on the free side.
    grid(hardware, 42, 6, (t, j) => {
      const a = .24 + t * 1.53, b = j * Math.PI / 3;
      const sag = Math.sin(t * Math.PI);
      const r = .008 * Math.cos(b) + .002 * Math.sin(t * Math.PI * 21);
      return [-Math.sin(a) * (.244 + .065 * sag + r), .965 - (punk ? .158 : .11) * sag + .008 * Math.sin(b),
        Math.cos(a) * (.185 + .069 * sag + r)];
    });
  }
  return parts;
}

/** Leather gaiter secured around the existing boot shaft, above the ankle
 * hinge. Alternate the clasp to the outside of each leg. */
export function gaiter(side: number, heavy: boolean) {
  const { wrap, stud, parts } = panels();
  for (const y of heavy ? [-.315, -.251] : [-.296]) {
    wrap("hide", [[y-.017,.086,.096,0],[y-.013,.092,.102,0],
      [y+.013,.092,.102,0],[y+.017,.087,.097,0]]);
    stud(heavy ? "steel" : "brass", .077*side, y, .053, .011);
  }
  return parts;
}

/** Pinched felt crown, swept brim, grosgrain ribbon. Only the slick cut
 * takes this hat, so a swapped face can never poke tall hair through it. */
export function fedora() {
  const { grid, parts } = panels();
  function shape(finish: Finish, rows: [number,number,number][]) {
    grid(finish, 48, rows.length - 1, (u, j) => {
      const [w, d, y] = rows[j], a = u * 2 * Math.PI;
      const brim = Math.max(0, (w - .18) / .10);
      const pinch = y > .2 ? .16 * Math.max(0, Math.cos(a)) ** 3 : 0;
      return [w * Math.sin(a) * (1 - pinch), y + brim * (.018 - .049 * Math.cos(a)) - .052 * w * Math.sin(a), d * Math.cos(a) - .018];
    });
  }
  shape("felt", [[.16,.19,.109],[.272,.31,.104],[.277,.315,.111],[.273,.31,.118],
    [.193,.231,.129],[.188,.223,.142],[.176,.216,.277],[.163,.202,.294],
    [.134,.174,.297],[.096,.144,.268],[.001,.001,.253]]);
  shape("wine", [[.193,.228,.135],[.19,.224,.185]]);
  shape("brass", [[.191,.225,.18],[.191,.225,.185]]);
  return parts;
}
