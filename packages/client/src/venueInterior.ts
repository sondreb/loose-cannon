import { VENUE_ROOM, type BuildingPublic } from "@loose-cannon/shared";
import { Sprite, Texture } from "pixi.js";
import { worldToScreen } from "./iso";

// Rasterize only the occupied room. The floor, raised objects and two walls
// all use the street's 2:1 projection, so a footstep is exactly one tile.
export function venueInterior(b: BuildingPublic): Sprite {
  const canvas=document.createElement("canvas");
  const c=canvas.getContext("2d")!;
  const w=VENUE_ROOM.w*32, d=VENUE_ROOM.h*32;
  const ox=d+28,oy=122;
  canvas.width=(w+d+56)*2;
  canvas.height=(oy+(w+d)/2+46)*2;
  c.scale(2,2); c.translate(ox,oy);
  const laundry=b.id==="laundry", slots=b.id==="lucky_7", rex=b.id==="rex_lobby", palms=b.id==="royal_palms";
  const accent="#"+b.accentColor!.toString(16).padStart(6,"0");
  const wall=laundry?"#264758":slots?"#481e42":rex?"#562330":palms?"#1b4946":"#633438";
  const gold=laundry?"#82c6ce":"#e2b471";
  const dark="#100f20";
  const rect=(x:number,y:number,a:number,h:number,color:string|CanvasGradient)=>{
    c.fillStyle=color; c.fillRect(x,y,a,h);
  };
  const disc=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  const sign=(text:string,x:number,y:number,size:number,color:string,maxWidth:number)=>{
    c.save();c.font="bold "+size+"px Impact, sans-serif";c.textAlign="center";
    if(c.getTransform().a<0){ c.translate(2*x,0); c.scale(-1,1); }
    c.fillStyle=color;c.shadowColor=color;c.shadowBlur=8;c.fillText(text,x,y,maxWidth);c.restore();
  };
  const strip=(x:number,y:number,width:number,h:number,color:string)=>{
    c.save();c.shadowColor=color;c.shadowBlur=11;rect(x,y,width,h,color);c.restore();
  };
  function top(x:number,y:number,z:number){
    c.save();c.transform(1,.5,-1,.5,x-y,(x+y)/2-z);
  }
  function side(x:number,y:number,z:number,left=false){
    c.save();c.transform(left?-1:1,.5,0,1,x-y,(x+y)/2-z);
  }
  function box(x:number,y:number,z:number,a:number,h:number,rise:number,color:string){
    side(x,y+h,z);rect(0,-rise,a,rise,color);rect(0,-rise,a,rise,"#05061952");c.restore();
    side(x+a,y,z,true);rect(0,-rise,h,rise,color);rect(0,-rise,h,rise,"#05061988");c.restore();
    top(x,y,z+rise);rect(0,0,a,h,color);rect(0,0,a,1,"#fff2c797");c.restore();
  }
  // Checkerboard, worn brass inlay and reflected neon.
  top(0,0,0);
  rect(0,0,w,d,dark);
  for(let x=0;x<w;x+=16)for(let y=0;y<d;y+=16){
    rect(x,y,15.6,15.6,((x+y)/16)%2 ? wall : laundry?"#485965":"#281f30");
    if(!laundry)rect(x+7,y+7,2,2,gold+"52");
  }
  if(!laundry){
    rect(52,70,w-78,d-90,dark);
    rect(54,72,w-82,d-94,gold);
    rect(56,74,w-86,d-98,wall);
    for(let x=62;x<w-40;x+=16)for(let y=80;y<d-32;y+=16){
      c.save();c.translate(x,y);c.rotate(Math.PI/4);rect(-3,-3,6,6,"#f4b97822");c.restore();
    }
    for(const z of [0,1,2]){
      c.strokeStyle=gold+"84";c.lineWidth=z===1?2:1;
      c.beginPath();c.arc(w/2,150,32+z*4,0,2*Math.PI);c.stroke();
    }
    sign(slots?"777":palms?"RP":rex?"REX":"★",w/2,161,30,gold,53);
    rect(w/2-31,d-60,62,60,wall);
    for(const x of [-30,28])rect(w/2+x,d-60,2,60,gold);
  }
  const light=c.createRadialGradient(177,64,8,177,64,242);
  light.addColorStop(0,accent+"66");light.addColorStop(.62,"#11142518");light.addColorStop(1,"#04041477");
  rect(0,0,w,d,light);
  rect(0,0,46,d,"#05031173");rect(0,0,w,56,"#05031173");
  c.restore();
  for(const left of [true,false]){
    side(0,0,0,left);
    const length=left?d:w;
    const fade=c.createLinearGradient(0,-94,0,0);
    fade.addColorStop(0,dark);fade.addColorStop(.4,wall);fade.addColorStop(1,dark);
    rect(0,-100,length,100,fade);
    for(let x=2;x<length-12;x+=16){
      rect(x,-92,1,92,"#070516aa");rect(x+1,-92,1,92,"#fedcad25");
      rect(x,-31,14,28,"#131329");rect(x+2,-29,10,24,wall);
    }
    for(const y of [-98,-34,-5])rect(0,y,length,2,gold);
    strip(0,-90,length,2,accent);
    if(!left){
      rect(76,-86,200,47,dark);rect(80,-82,192,39,wall);
      sign(b.name.toUpperCase(),176,-58,25,accent,170);
      for(let x=78;x<278;x+=9)disc(x,-44,1.3,"#ffdfa8");
      for(const x of [10,288]){
        rect(x,-81,54,59,gold);rect(x+2,-79,50,55,dark);
        if(palms || (!slots&&!rex&&!laundry)){
          for(let k=0;k<20;k++){
            rect(x+6+k%5*9,-73+Math.floor(k/5)*12,7,9,"#5d493b");
            if(k%3)disc(x+9+k%5*9,-69+Math.floor(k/5)*12,1.6,accent);
          }
        }else{
          sign(rex?"★":slots?"7":"24",x+27,-46,26,gold,42);
          sign(rex?"ADMIT ONE":slots?"JACKPOT":"HOURS",x+27,-34,8,accent,44);
        }
      }
    }else{
      sign(laundry?"SEARCH   •   WASHERS":rex?"SEARCH   •   POSTERS":slots?"SEARCH   •   SLOTS":palms?"SEARCH   •   VAULT":"SEARCH   •   ROOMS",124,-68,14,accent,188);
    }
    c.restore();
  }
  // A different row of fixtures at each stop.
  for(let i=0;i<5;i++){
    const y=35+i*37;
    box(2,y,0,29,34,53,dark);
    side(31,y,0,true);
    rect(1,-52,32,50,wall);rect(3,-50,28,46,dark);
    if(laundry){
      rect(2,-51,30,49,"#a6b7bd");rect(4,-49,26,8,"#253245");
      disc(8,-45,2,accent);disc(24,-45,2,"#ffa760");
      disc(17,-23,13,"#dfe6d7");disc(17,-23,11,dark);disc(17,-23,9,"#25546c");
      disc(20,-26,4,"#b9eeff80");rect(6,-7,22,1,"#345669");
    }else if(slots){
      strip(3,-49,28,2,accent);rect(4,-37,26,14,"#f7d69d");
      sign(i%2?"BAR 7":"7 7 7",17,-26,10,"#8f183c",23);
      for(let j=0;j<3;j++)disc(8+j*8,-16,2,j===1?accent:gold);
      rect(8,-9,18,3,gold);
    }else if(rex){
      rect(3,-51,29,48,"#761e34");rect(6,-47,23,39,i%2?"#253548":"#511832");
      sign(["DIE","NOW","PAY","LATER","★"][i]!,17,-27,13,gold,22);
      for(let j=0;j<4;j++)disc(6+j*7,-5,1,"#fff5a1");
    }else if(palms){
      for(const z of [-49,-25]){
        rect(3,z,28,22,"#687c78");rect(5,z+2,24,18,"#354c54");
        disc(17,z+11,5,gold);disc(17,z+11,3,dark);
      }
    }else{
      rect(4,-50,26,48,"#74382c");rect(6,-48,22,43,"#452132");
      sign(String(i+10),17,-34,11,gold,21);disc(24,-22,1.6,gold);
    }
    c.restore();
  }
  for(const x of [38,222]){
    box(x,5,0,91,26,26,wall);box(x-2,3,26,95,30,4,gold);
    side(x,31,0);rect(0,-24,91,3,dark);strip(2,-21,87,1,accent);c.restore();
    box(x+12,11,30,18,11,11,dark);
    side(x+12,22,30);strip(3,-9,12,4,accent);c.restore();
    for(let j=0;j<4;j++)box(x+55+j,11,30+j*2,17,12,2,j%2?"#e6dfc7":wall);
  }
  // A furnished bay on the east side. The server reserves its footprint.
  top(0,0,0);rect(279,93,73,134,"#0e0c1b70");c.restore();
  if(laundry){
    for(const y of [108,161]){
      for(const x of [302,334])box(x,y,0,3,38,24,"#608189");
      box(294,y-4,24,50,46,3,"#adc5bf");
      for(let j=0;j<6;j++)box(302+j%2*2,y+5,27+j*2,30,17,2,["#ab6263","#e9cf94","#d6f0ec"][j%3]!);
      box(318,y+26,27,9,7,13,"#e85931");box(319,y+27,40,5,5,3,"#f9df91");
    }
  }else if(slots){
    box(308,130,0,18,54,17,dark);
    box(290,110,17,59,94,6,"#844038");
    top(292,112,24);
    rect(0,0,55,90,gold);rect(2,2,51,86,"#12513d");
    for(let i=0;i<8;i++){
      const x=8+i%4*11,y=47+Math.floor(i/4)*19;
      rect(x,y,9,16,i%2?"#9e2d39":dark);sign(String(i+1),x+5,y+11,7,"#fdf7e4",9);
    }
    disc(27,23,18,dark);disc(27,23,15,gold);
    for(let j=0;j<18;j++)disc(27+12*Math.sin(j*.349),23+12*Math.cos(j*.349),2,j%2?dark:"#ce3139");
    disc(27,23,5,dark);disc(26,21,2,"#fffdea");c.restore();
  }else if(rex){
    for(let i=0;i<4;i++){
      const y=98+i*31;
      box(299,y,0,29,28,13,"#411936");
      box(298,y,13,30,28,6,"#bd3240");box(326,y,0,9,28,34,"#912034");
      box(296,y,12,34,4,10,"#682439");box(296,y,22,34,4,2,gold);
    }
  }else{
    box(298,123,0,42,91,15,dark);box(298,123,15,42,91,6,wall);
    box(333,123,15,10,91,29,wall);
    for(let j=0;j<3;j++){
      box(298,125+j*29,21,34,27,4,palms?"#38685c":"#a45043");
      box(324,125+j*29,23,10,26,16,palms?"#63947b":"#bc684f");
    }
    for(const y of [121,208])box(295,y,14,43,7,17,wall);
    box(307,100,0,16,16,18,"#a46036");
    side(315,108,18);
    for(let j=0;j<11;j++){
      const angle=Math.sin(j*4)*1.2;
      c.save();c.rotate(angle);c.fillStyle=["#265948","#47845d","#689757"][j%3]!;
      c.beginPath();c.ellipse(0,-14-j%4*3,4,18+j%3*4,0,0,Math.PI*2);c.fill();c.restore();
    }
    c.restore();
  }
  // A rim along the cutaway edges, broken at the exit.
  for(const x of [0,192])box(x,d,0,160,3,3,gold);
  box(w,0,0,3,d,3,gold);
  const sprite=new Sprite(Texture.from(canvas));
  sprite.scale.set(.5);
  const origin=worldToScreen(VENUE_ROOM.x,VENUE_ROOM.y);
  sprite.position.set(origin.sx-ox,origin.sy-oy);
  sprite.eventMode="none";
  return sprite;
}
