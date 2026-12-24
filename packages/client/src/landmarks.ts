import { barRegulars, crewOutline } from "./streetCrew";

// Gap from entrance centre to glass and margin at the outer pilasters.
const inner = 40, outer = 21;
export function bayOffset(width: number): number {
  return (inner + width/2 - outer)/2;
}

// Both shells have a centred south door. Paint once in wall coordinates,
// then let architecture.ts project the entire elevation like any other face.
export function paintLandmark(c: CanvasRenderingContext2D, bar: boolean, width: number, height: number) {
  const half = width / 2;
  let seed = bar ? 47 : 93;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const ink = "#15141c", brass = "#efa537";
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
  // Recess the entry half a tile. In this plane the server door is
  // (+16,-16) relative to the threshold. Leave the handle in the hover ring.
  rect(-22,-60,54,60,ink);
  for (let j=0;j<16;j++) {
    rect(-18+j,-58,1,58-j,"#613329");
    rect(-18+j,-j,1,j,"#9a6949");
  }
  rect(-2,-58,34,42,"#361c19");
  rect(1,-55,28,36,"#894629");
  rect(3,-53,24,18,"#ffae49");
  rect(14,-54,2,20,ink);
  rect(3,-33,24,12,"#492421");
  rect(16,-29,3,8,"#ffe3a2");
  for (let j=0;j<4;j++) {
    rect(-2-j*4,-16+j*4,34+j*4,4,"#463639");
    rect(-2-j*4,-16+j*4,34+j*4,1,"#d09767");
  }
  wash(12,-45,29,"#ff962256");
  // Ribbed canopy projects out over the pavement.
  for (let j=0;j<12;j++) {
    rect(-32-j,-62+j,74,1,bar ? "#873f38" : "#4d535e");
    for (let k=-31;k<42;k+=9) {
      rect(k-j,-62+j,1,1,ink);
      rect(k-j+1,-62+j,1,1,"#ffcf9255");
    }
  }
  rect(-44,-50,74,4,ink);
  rect(-44,-50,74,1,"#e89f63");
  // Torn bills beside the stoop and a caged bulb above the steps.
  for (const [x,y] of [[-34,-32],[-31,-25],[-32,-15]]) {
    rect(x,y,7,9,"#b5997c");
    rect(x+1,y+1,5,2,ink);
    rect(x+1,y+5,4,1,"#624343");
  }
  rect(-13,-45,7,11,ink);
  rect(-12,-43,5,7,"#ffda81");
  rect(-13,-40,7,1,ink);
  wash(-10,-39,29,"#ff8e2999");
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
