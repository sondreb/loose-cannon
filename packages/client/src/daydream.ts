import { DAYDREAM, DECK_ACTS, VENUE_ROOM } from "@loose-cannon/shared";
import { Graphics, Sprite, Texture } from "pixi.js";
import { worldToScreen } from "./iso";
import { music } from "./audio";

// The same teak, glass and chrome hull viewed from the quay and from the deck.
export function yacht(aboard:boolean) {
  const canvas=document.createElement("canvas");
  const c=canvas.getContext("2d")!;
  const W=aboard?1220:710,H=aboard?840:525;
  const ox=aboard?562:232,oy=aboard?262:164;
  canvas.width=W*2; canvas.height=H*2;
  c.scale(2,2);
  const rect=(x:number,y:number,w:number,h:number,color:string|CanvasGradient)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  const oval=(x:number,y:number,r:number,h:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill();
  };
  const line=(x:number,y:number,a:number,b:number,color:string,width=1)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  };
  const mesh=(points:number[],color:string)=>{
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fill();
  };
  const light=(x:number,y:number,r:number,color:string)=>{
    c.save();c.shadowColor=color;c.shadowBlur=13;
    oval(x,y,r,r,color);oval(x,y,r*.48,r*.48,"#fffbe9");c.restore();
  };
  const name=(text:string,x:number,y:number,size:number,ink:string)=>{
    c.save();c.textAlign="center";c.font="italic 900 "+size+"px Arial";
    c.shadowBlur=15;c.shadowColor=ink;c.fillStyle=ink;c.fillText(text,x,y);c.restore();
  };
  const aqua="#52fff3",rose="#ff4685",cream="#ffe9b7",navy="#101b35";
  let seed=17;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  if(aboard){
    const sky=c.createLinearGradient(0,0,0,H);
    for(const [t,ink] of [[0,"#140f2c"],[.19,"#532856"],[.254,"#fe977c"],[.255,"#263056"],[.5,"#103658"],[1,"#0b1024"]] as const)sky.addColorStop(t,ink);
    rect(0,0,W,H,sky);
    for(let i=0;i<180;i++)oval(rand()*W,rand()*181,rand(),.8,"#f3e6ffb0");
    oval(847,133,36,36,"#ffd38e33");oval(847,133,28,28,"#ffedc9");
    for(let layer=0;layer<2;layer++)for(let x=0;x<W;){
      const w=14+Math.floor(rand()*34),h=9+Math.floor(rand()*(layer?46:89));
      const y=215-h;
      rect(x,y,w,h,layer?"#111831":"#462741");
      if(h>63){line(x+6,y,x+6,y-17,navy,2);light(x+6,y-17,1,rose);}
      for(let j=4;j<w-3;j+=5)for(let k=5;k<h-4;k+=6)if(rand()>.59)rect(x+j,y+k,2,3,rand()>.33?"#ffa7779c":"#52d7e997");
      if(layer)for(let i=0;i<16;i++)rect(x+rand()*28,218+rand()**2*118,2+rand()*13,1,rand()>.5?"#eb817b44":"#34ccff42");
      x+=w+rand()*6;
    }
    for(let i=0;i<2800;i++){
      const x=rand()*W,y=rand()*(H-218)+218;
      rect(x,y,rand()*26+1,rand()*1.7+.4,Math.abs(x-847)<rand()*(y-155)*.43?"#ffd5a434":"#66e5ff16");
    }
    const edge=c.createRadialGradient(609,416,295,609,416,605);
    edge.addColorStop(0,"#100e2000");edge.addColorStop(1,"#100e20");rect(0,0,W,H,edge);
  }
  c.translate(ox,oy);
  const w=352,d=aboard?256:112;
  function plane(x:number,y:number,z:number,side=0){
    c.save();c.transform(side===-1?-1:1,.5,side?0:-1,side?1:.5,x-y,(x+y)/2-z);
  }
  function box(x:number,y:number,z:number,a:number,b:number,h:number,ink:string){
    plane(x,y+b,z,1);rect(0,-h,a,h,ink);rect(0,-h,a,h,"#2213304f");c.restore();
    plane(x+a,y,z,-1);rect(0,-h,b,h,ink);rect(0,-h,b,h,"#12153088");c.restore();
    plane(x,y,z+h);rect(0,0,a,b,ink);rect(0,0,a,1,"#fffcdf99");c.restore();
  }
  const draft=aboard?39:12;
  // Cast the shadow parallel to the hull and soften it out into the water.
  for(let i=0;i<12;i++){
    plane(-9,d*.024,-draft-i*1.2);
    rect(0,0,w-2,d+2,"#02091b0c");c.restore();
  }
  for(let i=0;i<94;i++){
    const x=rand()*(w+d)-d,y=(w+d-Math.abs(x-w+d))*.5+draft;
    rect(x-10,y+rand()*43,4+rand()*21,1+rand()*2,i%2?"#4bfdf563":"#ff65ad55");
  }
  box(0,0,-draft,w,d,draft,"#b7d7ea");
  // Bow and transom, gold rubbing strip and recessed portholes.
  const tipX=-56-d*.86,tipY=(-56+d*.86)/2;
  mesh([tipX,tipY,-d,d/2,-d,d/2+draft,tipX+7,tipY+draft],"#9bbddb");
  line(tipX,tipY+4,-d,d/2+4,navy,4);
  plane(0,0,0);mesh([0,0,0,d,-56,d*.86],"#f8edd4");c.restore();
  for(const s of [-1,1]){
    plane(s===1?0:w,s===1?d:0,0,s);
    const len=s===1?w:d;
    rect(0,2,len,5,navy);rect(0,6,len,2,aqua);
    for(let i=18;i<len;i+=31) {
      oval(i,draft*.59,7,7,navy);oval(i,draft*.59,5,5,"#29668d");oval(i-1,draft*.59-2,3,1,cream);
    }
    c.restore();
  }
  plane(0,0,0);rect(0,0,w,d,cream);
  for(let i=5;i<w-5;i+=8){
    rect(i,5,7.5,d-10,rand()>.5?"#ac6446":"#c68150");
    for(let y=rand()*57;y<d-7;y+=57)rect(i,y+3,7,1,"#3f193967");
  }
  c.restore();
  function rail(x:number,y:number,a:number,b:number,h:number,lights=false){
    const count=Math.ceil(Math.hypot(a,b)/25);
    for(let i=0;i<=count;i++){
      const X=x-y+(a-b)*i/count,Y=(x+y+(a+b)*i/count)/2;
      line(X,Y,X,Y-h,navy,3);line(X,Y,X,Y-h,"#b6def6",1.5);
      if(lights)light(X,Y-h,2.4,i%2?rose:aqua);
    }
    for(const j of [h,h*.5])line(x-y,(x+y)/2-j,x-y+a-b,(x+y+a+b)/2-j,cream,1.6);
  }
  rail(0,0,w,0,31,true);rail(0,0,0,d,31,true);
  if(!aboard){
    for(let i=0;i<2;i++){
      const x=53+i*50, y=12+i*9;
      box(x,y,i*42,210-i*90,85-i*19,42,"#f3eada");
      plane(x,y+85-i*19,i*42,1);
      rect(3,-38,204-i*90,25,navy);
      for(let j=6;j<196-i*90;j+=23){
        rect(j,-35,19,19,"#1e5676");rect(j,-19,19,3,aqua);line(j,-18,j+13,-34,"#51b8de",2);
      }
      c.restore();
      box(x-6,y-4,i*42+42,222-i*90,93-i*19,4,"#faf8d9");
    }
    plane(56,98,0,1);rect(0,-15,204,16,navy);name("D A Y D R E A M",102,-3,13,cream);c.restore();
    plane(263,12,0,-1);rect(5,-37,75,23,navy);rect(7,-35,71,19,"#255270");
    rect(9,-20,67,3,aqua);for(let j=24;j<=62;j+=18)rect(j,-36,3,20,navy);c.restore();
    for(const x of [275,301,327]){
      box(x,44,0,18,46,8,cream);box(x,44,8,18,12,6,"#f78571");
    }
    for(const x of [132,166]){
      box(x,39,88,25,28,3,"#32526b");
      plane(x,39,92);for(let i=3;i<=24;i+=4)rect(2,i,21,1,"#7db0cf");c.restore();
    }
    line(121,10,121,-51,cream,3);light(121,-51,4,rose);
    mesh([122,-49,158,-43,122,-32],rose);
    rail(0,d,w,0,17,true);rail(w,0,0,d,17);
    plane((DAYDREAM.doorX-160)*32,-39,3);
    rect(0,0,32,52,navy);for(let i=0;i<52;i+=6)rect(2,i,28,4,cream);
    rect(0,0,2,52,aqua);rect(30,0,2,52,aqua);c.restore();
    const x=(DAYDREAM.doorX-160)*32+32,y=64;
    rect(x-42,y-24,84,23,navy);line(x-42,y-1,x+42,y-1,aqua,2);
    name("BOARD ▼",x,y-7,14,aqua);
  }else{
    plane(0,0,0);
    rect(34,101,250,123,"#2c1534");rect(37,104,244,117,"#853866");
    for(let i=0;i<10;i++)for(let j=0;j<5;j++)rect(38+24*i,105+23*j,22,21,navy);
    c.restore();
    box(27,3,0,298,91,27,navy);
    plane(27,94,0,1);rect(1,-24,296,3,rose);name("D A Y D R E A M    ★    N O R T H   P I E R",149,-7,10,aqua);c.restore();
    for(const x of [5,319]){
      box(x,23,0,29,29,60,"#121422");
      plane(x,52,0,1);
      for(const y of [-45,-18]){
        oval(14,y,12,12,"#465373");oval(14,y,9,9,navy);oval(14,y,5,5,"#c7874d");
      }
      c.restore();
    }
    for(const x of [2,w-2]){
      line(x,x*.5,x,x*.5-130,navy,5);light(x,x*.5-130,3,cream);
    }
    for(let i=0;i<25;i++){
      const x=2+i*14.5,y=x*.5-130+Math.sin(i/24*Math.PI)*22;
      line(x,y,x+14.5,(x+14.5)*.5-130+Math.sin((i+1)/24*Math.PI)*22,navy,1.4);
      light(x,y+4,3,[cream,aqua,rose][i%3]);
    }
    for(let i=0;i<4;i++){
      const y=98+31*i;
      box(299,y,0,42,30,16,"#fff1d5");box(333,y,16,11,30,20,"#f28371");
      box(312,y+5,16,18,17,4,i%2?"#198690":"#ea5771");
    }
    for(const y of [102,182]){
      box(6,y,0,20,40,23,cream);
      for(let i=0;i<3;i++){
        const x=13+i*2-y-i*11,Y=(13+i*2+y+i*11)/2-24;
        rect(x,Y-11,5,11,"#0d5353");rect(x+1,Y-16,3,6,navy);rect(x,Y-7,5,4,cream);
      }
    }
    rail(0,d,148,0,17);rail(207,d,145,0,17);rail(w,0,0,d,17);
    plane(0,d,0,1);name("DAYDREAM",75,29,14,cream);c.restore();
  }
  const sprite=new Sprite(Texture.from(canvas));
  sprite.scale.set(.5);
  const p=aboard?worldToScreen(VENUE_ROOM.x,VENUE_ROOM.y):worldToScreen(160,24);
  sprite.position.set(p.sx-ox,p.sy-oy);
  sprite.eventMode="none";
  return sprite;
}

const moves:Record<string,number[]>={
  rio:[1,2,1,0,2,1,0,1],
  pearl:[2,1,0,1,0,1,2,1],
  marina:[0,1,2,1,2,1,0,1],
};

export class DeckLights extends Graphics {
  pose(key:string){
    return moves[key]?.[Math.floor(this.beat*2)%8]??0;
  }
  beat=0;
  update(time:number,reduced:boolean){
    this.clear();
    this.beat=reduced?0:(music.playhead("marina")??time)*2;
    const phase=this.beat*Math.PI;
    const p=worldToScreen(VENUE_ROOM.x,VENUE_ROOM.y);
    this.position.set(p.sx,p.sy);
    const inks=[0xff467c,0x30fff1,0x9292ff];
    for(let i=0;i<10;i++)for(let j=0;j<5;j++){
      const x=38+i*24,y=105+j*23,a=x-y,b=(x+y)/2;
      this.poly([a,b,a+22,b+11,a+1,b+21.5,a-21,b+10.5])
        .fill({color:inks[(i+j)%3],alpha:.21+.14*Math.sin(phase/2+i*.72+j*.7)});
    }
    DECK_ACTS.forEach(({x},i)=>{
      const a=x*32-64,b=(x*32+64)/2-27;
      const source=a+Math.sin(phase*.25+i*2)*42+43;
      this.poly([source-5,b-135,source+5,b-135,a+33,b,a-33,b]).fill({color:inks[i],alpha:.17});
      this.ellipse(a,b,34,13).fill({color:inks[i],alpha:.4+.2*Math.cos(phase*2)});
      this.ellipse(a,b,25,8).stroke({color:inks[i],width:2});
    });
  }
}
