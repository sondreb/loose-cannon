import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { worldToScreen } from "./iso";

// Palette, signage and light sources belong to the venue. All wall detailing
// and bounced light are painted at 2.5x once per visit, beneath the actors.
const venues = {
  warehouse_raid: ["PIER  09", "BONDED FREIGHT", "#ff8d27", "#52e4d1","#393731","#242932"],
  chop_shop_raid: ["CHOP SHOP", "CASH FOR WRECKS", "#ff4936","#fcbc45","#382b32","#402223"],
  cold_storage: ["COLD STORAGE","KEEP BELOW  −18°", "#87eaff","#5592ff","#294252","#263649"],
  chapel_cleanse: ["OUR LADY","BAD DECISIONS", "#ffb745","#ed4787","#372639","#301f33"],
  temple_sweat: ["IRON TEMPLE","GLOVES OFF", "#ff2847","#ffaa4a","#422633","#372028"],
};
type Venue = keyof typeof venues;
const ink="#0c0e17";

function paintRoom(id:Venue, h:number) {
  const [title,sub,hot,cool,tile,brick] = venues[id];
  const chapel=id==="chapel_cleanse", ice=id==="cold_storage", boxing=id==="temple_sweat";
  const garage=id==="chop_shop_raid";
  const canvas=document.createElement("canvas");
  canvas.width=1700; canvas.height=1300;
  const c=canvas.getContext("2d")!;
  c.scale(2.5,2.5);
  c.translate(265,190);
  let seed=713;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function box(x:number,y:number,w:number,d:number,fill:string){
    c.fillStyle=fill; c.fillRect(x,y,w,d);
  }
  function circle(x:number,y:number,r:number,color:string){
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fill();
  }
  function poly(color:string,...xy:number[]){
    c.beginPath(); c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function glow(x:number,y:number,r:number,color:string){
    const gr=c.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,color); gr.addColorStop(1,color.slice(0,7)+"00");
    c.fillStyle=gr; c.fillRect(x-r,y-r,r*2,r*2);
  }
  function lamp(x:number,y:number,w:number,d:number,color:string){
    c.save();
    c.shadowColor=color; c.shadowBlur=29;
    box(x-1,y-1,w+2,d+2,color);
    c.shadowBlur=8; box(x,y,w,d,"#fffbe9");
    c.restore();
  }
  function text(x:number,y:number,str:string,w:number,size:number,color:string){
    c.font=size+"px Impact,Arial Black,sans-serif"; c.textAlign="center";
    c.fillStyle=color; c.fillText(str,x,y,w);
  }
  function stripes(x:number,y:number,w:number){
    box(x,y,w,6,ink);
    for(let i=x+1;i<x+w-8;i+=9)poly("#e49836",i,y+6,i+4,y,i+8,y,i+4,y+6);
  }
  // The concrete slab has a cut edge on the two open sides.
  glow(58,108,269,hot+"27"); glow(-49,29,182,cool+"2f");
  poly("#070811", -h-10,h/2,0,-10,310,145,298-h,195+h/2,-h-10,h/2+32);
  for(let i=17;i>=1;i--){
    const edge=i===1?"#746353":i===4?"#15141a":i>14?ink:"#24212a";
    poly(edge,-h,h/2+i,0,i,288,144+i,288-h,144+h/2+i);
  }
  c.save(); c.transform(1,.5,-1,.5,0,0);
  box(0,0,288,h,ink);
  for(let x=0;x<288;x+=16)for(let y=0;y<h;y+=16){
    box(x,y,15.65,15.65,tile);
    box(x,y,15.5,15.5,(x+y)%32?"#ffffff08":"#00000012");
    box(x,y,15,.5,"#ffffff11");
  }
  if(chapel){
    box(115,0,58,h,"#501b30");
    for(const x of [117,121,166,170])box(x,0,1,h,"#ce8446");
    for(let y=4;y<h;y+=13)for(const x of [125,163])poly("#b98254",x,y-3,x+2,y,x,y+3,x-2,y);
    for(const x of [32,77,200,247]){
      c.save(); c.translate(x,0); c.transform(1,0,-.24,1,0,0);
      for(let y=6;y<h;y+=8)for(let i=0;i<4;i++)box(i*7,y,6,7,["#fb286236","#39b6ff42","#ffd75030"][(y/2+i)%3]);
      c.restore();
    }
  }else if(boxing){
    box(12,10,264,h-20,"#1c293d"); box(15,13,258,h-26,"#a26f5a");
    box(17,15,254,h-30,"#313441");
    circle(144,h/2,47,"#bf895966"); circle(144,h/2,44,"#492331");
    circle(144,h/2,40,"#292838"); text(144,h/2+16,"IT",64,52,"#e5b47799");
    for(let x=20;x<271;x+=8)box(x,h-18,4,1,"#ffe0ad91");
  }else{
    for(const x of [26,106,180,260])box(x,10,2,h-21,"#ecd49e88");
    for(const y of [11,h-15])for(let x=12;x<280;x+=11)box(x,y,7,2,"#f9b13bba");
    for(const x of [41,216]){
      for(const dx of [0,20])for(let y=14;y<h;y+=3)box(x+dx,y,5,2,ice?"#d0faff21":"#070a0eb0");
      text(x+11,h-24,x===41?"01":"02",32,22,"#ffeac452");
    }
    if(!ice)for(let i=0;i<27;i++)circle(120+rand()*31,36+rand()*32,rand()*10,"#05081735");
    for(const y of [33,h-45]){
      box(133,y,21,11,ink);
      for(let x=134;x<154;x+=3)box(x,y,1,11,"#64656a");
    }
  }
  for(let i=0;i<2400;i++)box(rand()*288,rand()*h,rand()*2+.2,.4,rand()<.6?"#09091260":"#fcffc02e");
  // Pools of light, long reflections broken by seams and contact shadows.
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,"#040410ba");shade.addColorStop(.35,"#00000004");shade.addColorStop(1,"#0508176c");
  c.fillStyle=shade;c.fillRect(0,0,288,h);
  for(const x of [38,100,188,251]){
    const col=x<120?cool:hot;
    glow(x,26,102,col+"4e");
    for(let j=0;j<100;j++){
      const y=rand()*h;
      box(x+rand()*17-y*.24,y,rand()*13,.3+rand()*.8,col+(j%5?"22":"48"));
    }
  }
  glow(5,104,100,cool+"4a");
  if(chapel){
    box(123,h-5,42,5,ink); lamp(124,h-3,40,1,"#38f294");
  } else {
    for(let y=2;y<28;y+=6)poly("#98ffbc7a",136,y+4,144,y,152,y+4,144,y+2);
  }
  c.restore();

  function windowArch(x:number, w:number) {
    c.save();c.translate(x,-20);
    poly(ink,0,0,0,-62,w/2,-88,w,-62,w,0);
    c.save();
    poly("#441c45",3,-3,3,-60,w/2,-83,w-3,-60,w-3,-3);
    c.clip();
    const panes=["#ff475e","#ef9742","#508ee3","#9b58c1","#f6cf60"];
    for(let j=0;j<12;j++)for(let i=0;i<6;i++){
      const x0=i*8+(j%2)*4,y=-j*7;
      poly(panes[Math.floor(rand()*5)],x0-3.7,y,x0,y-6.5,x0+3.7,y,x0,y+6.5);
    }
    c.restore();
    circle(w/2,-46,11,"#240f29"); circle(w/2,-46,9,"#f9ad37");
    box(w/2-3,-58,6,41,ink);box(w/2-11,-46,22,6,ink);
    lamp(w/2-1,-56,2,36,hot);lamp(w/2-10,-44,20,2,hot);
    box(-2,-2,w+4,4,"#926148");
    c.restore();
  }

  function fan(x:number,y:number){
    circle(x,y,24,ink);circle(x,y,21,"#6286a0");circle(x,y,19,"#102032");
    for(let i=0;i<6;i++){
      c.save();c.translate(x,y);c.rotate(i*Math.PI/3);
      poly("#47617b",0,0,6,-17,14,-11,6,-3);
      c.restore();
    }
    circle(x,y,5,"#a4c3cf");
    for(let i=-16;i<=16;i+=4)box(x-18,y+i,36,1,"#0b1426c0");
  }
  for(const left of [true,false]){
    const w=left?h:288;
    const neon=left?cool:hot;
    c.save();
    if(left)c.transform(1,-.5,0,1,-h,h*.5);
    else c.transform(1,.5,0,1,0,0);
    box(0,-119,w,119,brick);
    const step=ice?23:chapel?9:6;
    for(let j=0;j<116/step;j++)for(let x=j%2*8;x<w-13;x+=16){
      box(x,-115+j*step,15,step-1,rand()>.4?"#f9cbac0c":"#01051834");
    }
    box(0,-20,w,20,ink); box(0,-21,w,2,neon);
    for(let x=0;x<=w-4;x+=40){
      box(x,-118,4,118,"#11121a");box(x,-118,1,116,"#837363");
      for(const y of [-100,-77,-21,-5])circle(x+2,y,.7,"#908a7d");
    }
    box(0,-121,w,6,"#5d5555");box(0,-119,w,3,"#887b70");
    box(0,-115,w,3,ink);
    if(chapel){
      for(const x of left?[9,47,85]:[9,49,89,166,206,246])windowArch(x,32);
      if(!left){
        box(129,-98,30,93,"#150f1c");
        lamp(142,-88,4,60,hot);lamp(130,-69,28,4,hot);
      }
      for(let i=0;i<w;i+=5) {
        const y=-3-rand()*8;
        box(i,y,2,-y,"#efc696");
        glow(i+1,y-2,7,"#ff742cbd");box(i+.5,y-3,1,3,"#fff6ac");
      }
    }else{
      for(const y of [-105,-101]){
        box(0,y,w,3,ink); box(0,y,w,1,"#83716b");
        for(let x=4;x<w;x+=21)box(x,y-1,2,5,"#3b3336");
      }
      if(left){
        if(ice){
          for(const x of [30,80,130])fan(x,-60);
          for(let i=0;i<w-6;i+=4)poly("#a5e7faba",i,-96,i+2,-85+rand()*15,i+5,-96);
          stripes(4,-23,w-8);
        }else if(boxing){
          for(const x of [24,76,126]){
            for(let y=-100;y< -71;y+=4)box(x,y,1,3,"#c89e76");
            box(x-11,-73,22,58,ink);
            box(x-9,-70,18,53,"#992a2a");box(x-8,-69,4,51,"#d04a33");
            box(x-9,-66,18,6,ink);box(x-9,-27,18,6,ink);
            text(x,-44,"TKO",16,9,"#ffe7b4");
          }
        }else{
          box(10,-90,w-20,90,ink);
          for(let y=-87;y<0;y+=5){
            box(14,y,w-28,4,"#364046");box(14,y,w-28,.8,"#657175");
          }
          for(let x=18;x<w-22;x+=18){
            box(x,-72,15,14,ink);box(x+1,-71,13,12,rand()>.3?"#6cbec4":"#426471");
          }
          text(w/2,-20,garage?"SERVICE":"09",75,34,"#d9cc9c6b");
          stripes(11,-7,w-22);
          for(const x of [6,w-10])lamp(x,-82,1,76,neon);
        }
      }else{
        // An actual recessed opening sits over the extraction tile.
        box(122,-73,44,73,ink);box(127,-68,34,68,"#194138");
        for(const x of [130,140,150])box(x,-57,8,19,"#76b296");
        box(153,-27,5,3,"#f8c95e");
        for(const x of [124,162])lamp(x,-66,1,66,"#55f398");
        glow(144,-6,43,"#40ff9160");
        box(9,-84,105,56,ink);box(10,-83,103,54,hot);box(11,-82,101,52,"#1c1422");
        c.save();c.shadowColor=hot;c.shadowBlur=15;
        text(61,-54,title,92,22,"#ffefd1"); c.restore();
        text(61,-39,sub,94,10,hot);
        if(ice){
          for(const x of [176,211,246]){
            box(x,-86,31,84,ink);box(x+2,-84,27,81,"#56829b");
            for(const y of [-78,-74,-70,-66])box(x+6,y,19,1,ink);
            box(x+4,-47,3,19,"#c0f4ff");
            text(x+17,-31,String(10+(x-176)/35),20,17,"#24324a");
          }
        } else if(boxing){
          for(let i=0;i<3;i++){
            const x=176+i*34;
            box(x,-81,31,49,"#17131b");box(x+1,-80,29,47,i===1?"#a33428":"#d79f61");
            circle(x+16,-65,7,ink);
            poly(ink,x+3,-47,x+5,-58,x+17,-62,x+27,-56,x+29,-47);
            text(x+15,-37,["FRI 13","KO","MAIN"][i],27,10,"#fff0c7");
          }
          for(const y of [-32,-22,-12])box(173,y,109,2,y===-22?"#e9dcbe":"#c73331");
        } else if(garage){
          box(178,-80,98,44,"#735442");
          for(let i=0;i<10;i++){
            const x=183+i*9;
            box(x,-74,2,13+rand()*20,"#bec3c7");circle(x+1,-72,3,ink);
          }
          box(173,-37,109,4,ink);
          for(let i=0;i<4;i++)box(177,-31+i*7,58,6,"#bb3628");
          for(const x of [249,266])for(let i=0;i<4;i++){
            box(x-8,-9-i*8,17,8,ink);box(x-8,-8-i*8,16,1,"#665862");
          }
        }else{
          for(let j=0;j<2;j++)for(let i=0;i<4;i++){
            const x=176+i*25,y=-30-j*34;
            box(x,y,23,29,"#784329");box(x+1,y,19,26,i%2?"#b37749":"#ce915c");
            for(const dx of [4,16])box(x+dx,y,2,27,"#4f3431");
            box(x+6,y+6,9,6,"#e5c998");box(x+7,y+7,6,2,ink);
            box(x-1,y+28,25,5,ink);
          }
          stripes(174,-78,104);
        }
      }
      for(let x=12;x<w-45;x+=60){
        box(x-3,-97,49,7,ink);
        lamp(x,-95,43,2,neon); glow(x+22,-81,57,neon+"42");
      }
    }
    c.restore();
  }
  // Haze catches light below the fixtures. The gradient fades before the floor edge.
  for(const x of [33,91,190,252]){
    const y=x/2-91;
    const light=c.createLinearGradient(x,y,x-42,y+144);
    light.addColorStop(0,(chapel?cool:hot)+"39"); light.addColorStop(1,hot+"00");
    c.fillStyle=light; c.beginPath();c.moveTo(x-12,y);c.lineTo(x+14,y+13);
    c.lineTo(x+8,y+149);c.lineTo(x-112,y+133);c.fill();
  }
  const sprite=new Sprite(Texture.from(canvas));
  sprite.texture.source.autoGenerateMipmaps=true;
  sprite.scale.set(.4);
  sprite.position.set(-265,-190);
  return sprite;
}

export class RaidRoom {
  readonly layer=new Container();
  private motes=new Graphics();
  private room?: Sprite;
  private depth=160;
  private color=0xffbf72;
  constructor(){
    this.layer.eventMode="none";
    this.layer.addChild(this.motes);
  }
  show(id:string, bounds:{x0:number;y0:number;y1:number}) {
    if(!Object.hasOwn(venues,id)) return;
    const p=worldToScreen(bounds.x0,bounds.y0);
    this.depth=(bounds.y1-bounds.y0+1)*32;
    this.color=Number.parseInt(venues[id as Venue][2].slice(1),16);
    this.layer.position.set(p.sx,p.sy);
    this.room=this.layer.addChildAt(paintRoom(id as Venue,this.depth),0);
  }
  clear() {
    this.room?.destroy({texture:true,textureSource:true});
    this.room=undefined;
    this.motes.clear();
  }
  update(time:number,reduced:boolean) {
    if (!this.room) return;
    const g=this.motes.clear();
    if(reduced) return;
    for(let i=0;i<48;i++){
      const x=i*83%288,y=i*57%this.depth,t=(i*.39+time*.14)%1;
      g.circle(x-y+Math.sin(i+t*4)*6,(x+y)/2-t*96,.48+i%3*.19)
        .fill({color:this.color,alpha:Math.sin(t*Math.PI)*.48});
    }
  }
}
