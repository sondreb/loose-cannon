import { barRegulars, crewOutline } from "./streetCrew";

// Gap from entrance centre to glass and margin at the outer pilasters.
const inner = 40, outer = 21;
export function bayOffset(width: number): number {
  return (inner + width/2 - outer)/2;
}

const ink = "#15141c", brass = "#efa537";

function brushes(c: CanvasRenderingContext2D) {
  function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  }
  function wash(x: number, y: number, radius: number, color: string) {
    const g = c.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,color);
    g.addColorStop(1,"#ff672000");
    rect(x-radius,y-radius,2*radius,2*radius,g);
  }
  return { rect, wash };
}

// Wall coordinates relative to the foot of the opening. The half-tile
// recess puts the sill at (+16,-16), the projected server tile centre on
// either face. The pull sits eight pixels above it, inside the hover ring.
export const entrancePull = { x: 16, y: -24 } as const;

export function paintEntrance(c: CanvasRenderingContext2D, canopy: string, trim = "#e89f63", steel = false) {
  const { rect, wash } = brushes(c);
  rect(-22,-60,57,60,ink);
  rect(-21,-59,2,59,steel ? "#696878" : "#675555");
  rect(32,-59,2,59,steel ? "#90909a" : "#927664");
  rect(-18,-58,16,58,steel ? "#272635" : "#613329");
  rect(-2,-58,34,42,steel ? "#1d1c27" : "#361c19");
  rect(1,-55,28,36,steel ? "#545460" : "#894629");
  rect(3,-53,24,18,steel ? "#ffc972" : "#ffae49");
  rect(3,-46,24,4,"#35162055");
  for (const x of steel ? [8,14,20] : [14]) rect(x,-54,2,20,ink);
  rect(3,-33,24,12,steel ? "#282839" : "#492421");
  rect(4,-32,22,1,steel ? "#9e9083" : "#b26c3e");
  rect(entrancePull.x-2,entrancePull.y-5,5,10,ink);
  rect(entrancePull.x-1,entrancePull.y-4,2,8,"#ffe3a2");
  if (steel) {
    // Match the striped guards beside the loading bays.
    for (const x of [-22,31]) {
      rect(x,-21,4,21,ink);
      c.save();
      c.transform(1,-.75,0,1,x,-15);
      for (let j=0;j<15;j+=6) rect(0,j,4,3,trim);
      c.restore();
    }
  }
  // In wall space a horizontal surface extends out by (-1,+1) per pixel.
  c.save();
  c.beginPath();
  c.rect(-18,-16,50,16);
  c.clip();
  c.transform(1,0,-1,1,-2,-16);
  rect(0,0,50,16,steel ? "#353440" : "#463639");
  for (let j=0;j<16;j+=4) {
    rect(0,j,50,1,steel ? "#a69a92" : "#d09767");
    rect(0,j+2,50,2,ink);
  }
  c.restore();
  wash(12,-45,29,"#ff962256");
  c.save();
  c.transform(1,0,-1,1,-32,-62);
  rect(0,0,74,12,canopy);
  for (let k=1;k<74;k+=9) {
    rect(k,0,1,12,ink);
    rect(k+1,0,1,12,"#ffcf9255");
  }
  c.restore();
  rect(-44,-50,74,4,ink);
  rect(-44,-50,74,1,trim);
  rect(-13,-45,7,11,ink);
  rect(-12,-43,5,7,"#ffda81");
  rect(-13,-40,7,1,ink);
  wash(-10,-39,29,"#ff8e2999");
}

// Both shells have a centred south door. Paint once in wall coordinates,
// then let architecture.ts project the entire elevation like any other face.
export function paintLandmark(c: CanvasRenderingContext2D, bar: boolean, width: number, height: number) {
  const half = width / 2;
  let seed = bar ? 47 : 93;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const { rect, wash } = brushes(c);
  function line(color: string, weight: number, ...points: number[]) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }
  function type(text: string, x: number, y: number, font: string, span: number, color: string) {
    c.textAlign = "center";
    c.font = font;
    c.fillStyle = color;
    c.fillText(text,x,y,span);
  }
  c.save();
  c.translate(half,height);
  // Soot-streaked masonry, alternating courses and steel service pipes.
  rect(-half,-height,width,height,bar ? "#75493c" : "#564740");
  for (let y=-height; y<0; y+=5) {
    rect(-half,y,width,.8,"#170f1a99");
    for (let x=-half-(y%10 ? 0 : 6); x<half; x+=12) {
      rect(x,y,1,5,"#0e10195c");
      rect(x+1,y+1,11,4,rand()<.5 ? "#ffa37318" : "#0d0f2120");
    }
  }
  for (let i=0; i<110; i++) rect(rand()*width-half,-height,rand()*5,rand()*height,"#130f2024");
  const shade = c.createLinearGradient(0,-height,0,0);
  shade.addColorStop(0,"#080c19c9");
  shade.addColorStop(.5,"#23182733");
  shade.addColorStop(1,"#0d101bbd");
  rect(-half,-height,width,height,shade);
  for (const x of [-half+7,half-12]) {
    rect(x-2,-height,9,height,"#100e19aa");
    rect(x,-height,5,height,"#36353e");
    rect(x+1,-height,1,height,"#9a8980");
    for (let y=-120;y<0;y+=33) {
      rect(x-1,y,7,4,ink);
      rect(x-1,y,7,1,"#947769");
    }
  }
  // Top floor. Deep lintels, occasional occupied rooms and factory sash.
  const bays = bar ? 6 : 7;
  const pitch = (width-30)/bays;
  for (let i=0; i<bays; i++) {
    const x = -half+15+(i+.5)*pitch, w = bar ? 22 : 32;
    const lit = i===1 || i===bays-2 || (!bar && i===2);
    rect(x-w/2-3,-131,w+6,38,"#211a20");
    rect(x-w/2-4,-131,w+8,3,"#806054");
    rect(x-w/2,-126,w,29,lit ? "#d88239" : "#39404a");
    if (lit) wash(x,-106,23,"#ffc05c99");
    rect(x-w/2,-126,w,6+rand()*12,"#15142782");
    for (let j=1;j<(bar?2:4);j++) rect(x-w/2+j*w/(bar?2:4)-1,-126,2,29,ink);
    for (const y of bar ? [-116] : [-117,-107]) rect(x-w/2,y,w,2,ink);
    rect(x-w/2-4,-96,w+8,3,"#856e60");
    rect(x-w/2-4,-93,w+8,3,"#17131cbb");
  }
  rect(-half,-89,width,4,ink);
  rect(-half,-89,width,1,"#a9886b");
  // Warm glass. The regulars stay upright when the wall shears down to the right.
  for (const side of [-1,1]) {
    const w = half-inner-outer, x = side*bayOffset(width)-w/2;
    rect(x-5,-58,w+10,53,ink);
    const glass = c.createLinearGradient(0,-55,0,-12);
    glass.addColorStop(0,"#722d20");
    glass.addColorStop(.46,bar ? "#ff9c39" : "#ffd588");
    glass.addColorStop(1,"#72392a");
    rect(x,-54,w,41,glass);
    c.save();
    c.beginPath();
    c.rect(x,-54,w,41);
    c.clip();
    for (let k=0;k<2;k++) {
      const shelf = -36+16*k;
      rect(x,shelf,w,2,"#411c1c");
      for (let j=0;j<w-7;j+=5+rand()*6) {
        const h = 4+rand()*6;
        rect(x+j,shelf-h,4,h,"#491f1aba");
        rect(x+j+1,shelf-h-3,2,3,"#56221bbb");
      }
      const mid = x+w*(k ? .73 : .27);
      wash(mid,-45,23,"#ffb635be");
      rect(mid-1,-54,2,6,ink);
      rect(mid-5,-49,10,3,"#492324");
      rect(mid-4,-46,8,2,"#fff1ac");
      if (bar) {
        const points = crewOutline(barRegulars[(side<0?0:2)+k],0);
        c.save();
        c.translate(mid,k ? -4 : -7);
        c.transform(1,-.5,0,1,0,0);
        c.beginPath();
        for (let j=0;j<points.length;j+=2) c.lineTo(points[j],points[j+1]);
        c.fillStyle = "#291921";
        c.fill();
        c.restore();
      }
    }
    if (!bar) {
      for (let j=4; j<w; j+=10) rect(x+j,-54,1.3,41,"#241e22cc");
      rect(x,-31,w,2,ink);
    }
    for (let j=0;j<w;j+=21) line("#ffecd222",4,x+j,-54,x+j-13,-13);
    c.restore();
    rect(x+w/2-2,-55,4,43,ink);
    rect(x,-42,w,2,ink);
    rect(x-4,-12,w+8,2,"#aa7758");
    wash(x+w/2,-34,46,"#ff74231e");
  }
  paintEntrance(c,bar ? "#873f38" : "#4d535e");
  // Torn bills beside the stoop.
  for (const [x,y] of [[-34,-32],[-31,-25],[-32,-15]]) {
    rect(x,y,7,9,"#b5997c");
    rect(x+1,y+1,5,2,ink);
    rect(x+1,y+5,4,1,"#624343");
  }
  // A backlit fascia with exposed neon and a pair of gooseneck lights.
  const span = bar ? 196 : 212;
  rect(-span/2-2,-94,span+4,35,"#0e0c16");
  rect(-span/2,-92,span,30,bar ? "#422121" : "#2b2522");
  for (const y of [-92,-63]) rect(-span/2,y,span,1,bar ? "#a96350" : brass);
  for (const x of [-span/2+13,span/2-13]) {
    line(ink,3,x,-91,x,-101,x-5,-101,x-5,-95);
    rect(x-11,-97,12,5,ink);
    wash(x-5,-92,23,"#ff8d2980");
    rect(x-9,-92,8,1.5,"#ffe599");
  }
  c.save();
  c.lineJoin = c.lineCap = "round";
  c.shadowColor = bar ? "#ff3114" : "#ff9f1477";
  for (const glow of bar ? [13,4] : [9]) {
    c.shadowBlur = glow;
    if (bar) {
      type("The Rusty Nail",-10,-69,"italic bold 24px Georgia, serif",151,"#ffe3b5");
      line("#ffb089",1.7,70,-85,87,-85,78,-76,70,-85);
      line("#ffb089",1.7,78,-76,78,-69,73,-69,83,-69);
    } else {
      type("PAWN-O-MATIC",0,-69,"bold 22px Arial, sans-serif",176,"#ffd264");
    }
  }
  c.restore();
  if (!bar) {
    for (const side of [-1,1]) {
      const x = side*132;
      for (let j=-10;j<=10;j+=5) line(brass,2.5,x+j,-88,x+j-5,-78);
      type(side<0 ? "SCRAP" : "PARTS",x,-64,"900 12px Impact, sans-serif",43,"#e8cd9f");
    }
  }
  for (let i=0; i<1300; i++) rect(rand()*width-half,-rand()*height,rand()*2,.7,rand()<.5 ? "#07081136" : "#ffdb9a22");
  c.restore();
}
