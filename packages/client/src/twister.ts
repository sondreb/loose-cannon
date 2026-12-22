import { CLUB_STATIONS, CLUB_TRACKS, DANCERS, TWISTER, type ClubTrack } from "@loose-cannon/shared";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { worldToScreen } from "./iso";
import { showBeat } from "./floorShow";
import { modelUnitTexture, MODEL_UNIT_ANCHOR_Y } from "./modelSprites";
import { worldTexture } from "./textures";

const {rise,w,h} = TWISTER;
type Point = [number,number];
const at = (x:number,y:number,z=0):Point => [(x-y)*32,(x+y)*16-z];

/** Static scenery is baked once at double resolution on first entry. */
function room(): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width=1800; canvas.height=1300;
  const c=canvas.getContext("2d")!;
  c.scale(2,2);
  c.translate(432,194);
  const furniture=worldTexture("lounge")?.source.resource;
  function prop(index:number, [x,y]:Point, side:number, mirror=false) {
    if(!furniture) return;
    c.save(); c.translate(x,y); if (mirror) c.scale(-1,1);
    const cell=furniture.width/2;
    c.drawImage(furniture,(index%2)*cell,Math.floor(index/2)*cell,cell,cell,-side/2,-side*.85,side,side);
    c.restore();
  }
  const path = (pts:Point[]) => {
    c.beginPath(); c.moveTo(...pts[0]!);
    for (const p of pts.slice(1)) c.lineTo(...p);
  };
  function poly(pts:Point[], fill:string, edge="#130c1d") {
    path(pts); c.closePath(); c.fillStyle=fill; c.fill();
    c.lineWidth=1; c.strokeStyle=edge; c.stroke();
  }
  function line(a:Point,b:Point,color:string,width=1,blur=0) {
    c.save(); path([a,b]); c.lineWidth=width; c.strokeStyle=color;
    c.shadowColor=color; c.shadowBlur=blur*2; c.stroke(); c.restore();
  }
  function oval([x,y]:Point,rx:number,ry:number,color:string) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fill();
  }
  function neon([x,y]:Point,word:string,color:string,size:number,angle=0) {
    c.save();c.translate(x,y);c.transform(1,angle,0,1,0,0);
    c.font="900 "+size+"px Georgia"; c.textAlign="center";
    c.shadowBlur=20;c.shadowColor=color;
    c.fillStyle=color;c.fillText(word,0,0);
    c.fillStyle="#fff1d8";c.fillText(word,0,0);c.restore();
  }
  function box(x:number,y:number,a:number,b:number,base:number,d:number,top:string,side:string) {
    const face = (u:number,v:number):Point[] => [at(u,v,base),at(u,v,base+d)];
    const [l,lt]=face(x,y+b),[m,mt]=face(x+a,y+b),[r,rt]=face(x+a,y);
    poly([l!,m!,mt!,lt!],side);
    poly([r!,m!,mt!,rt!],side);
    poly([r!,m!,mt!,rt!],"#09072345");
    poly([at(x,y,base+d),rt!,mt!,lt!],top,"#b68c6577");
  }
  // Wall bays run on opposite slopes. Lit shelves behind the bar, velvet above the stage.
  for (const side of [-1,1]) {
    const span=(side>0?w:h)*32;
    c.save(); c.transform(side,.5,0,1,0,0);
    const wall=worldTexture("velvet")?.source.resource;
    c.fillStyle="#320c28"; c.fillRect(0,-149,span,149);
    if (wall) for(let j=0;j<3;j++) c.drawImage(wall,j*span/3,-149,span/3,149);
    c.fillStyle="#1e0a22aa";c.fillRect(0,-149,span,149);
    for (let n=0;n<=span;n+=16) {
      line([n,-149],[n,-39],n%64 ? "#84174066" : "#220a1b",n%64 ? 5 : 11);
      line([n+3,-149],[n+3,-39],n%64 ? "#ffc4e220" : "#fcaf64",1);
    }
    if(side<0) {
      const bottles=worldTexture("taps")?.source.resource;
      if(bottles)c.drawImage(bottles,9*32,-122,3*32,111);
    }
    line([0,-149],[span,-149],"#140b20",10);
    for(const z of [-142,-136,-43])line([0,z],[span,z],z===-136?"#ffd387":"#ff348b",2,6);
    for(let n=8;n<span;n+=16)oval([n,-131],1.3,1.8,"#ffe9be");
    c.restore();
  }
  // Central cabaret marquee with stepped brass frame.
  for (let i=3;i>=0;i--) {
    const a=65+i*7;
    poly([[-a,-103-i*5],[a,-103-i*5],[a,-71+i*4],[-a,-71+i*4]],"#210d24","#e59759");
  }
  neon([0,-108],"★   ★   ★","#ffa839",11);
  neon([0,-81],"TITTY TWISTER","#ff1779",15);
  // Deep front apron, bevelled brass mouldings and continuous illuminated risers.
  box(0,0,9,3,0,rise,"#361b38","#461128");
  box(0,3,3,6,0,rise,"#361b38","#461128");
  for(const side of [1,-1]){
    const p=(u:number,v:number,z:number)=>side>0 ? at(u,v,z):at(v,u,z);
    for (const [u,v,a,b] of [[3,3,9,3],[9,3,9,0]]) {
      for (const z of [3,7,21,26]) line(p(u,v,z),p(a,b,z),z===7?"#ff247b":"#e7af6a",z===7?3:1.5,5);
      for (let i=0;i<18;i++) {
        const t=(i+.5)/18;
        oval(p(u+(a-u)*t,v+(b-v)*t,14),1.55,2,"#ffcf82");
      }
    }
    for (let n=0;n<=9;n+=.5)line(p(n,0,rise),p(n,3,rise),"#ec8abc21");
    for (const v of [.14,.28,2.74,2.86])line(p(3,v,rise),p(9,v,rise),"#e6a662",1);
    prop(0,side===1 ? at(11.52,5.26) : at(9.72,11.15),110,side===-1);
  }
  // A fan of descending treads wraps around the central point.
  for(let j=0;j<3;j++){
    const r=1.38-j*.32, base=j*6;
    box(3,3,r,r,base,6,"#713244","#32142a");
    line(at(3,3+r,base+6),at(3+r,3+r,base+6),"#ffd891",1.6,3);
    line(at(3+r,3,base+6),at(3+r,3+r,base+6),"#ffd891",1.6,3);
  }
  for (const d of DANCERS) {
    const [x,y] = at(d.x,d.y,rise);
    c.save(); c.translate(x,y); c.scale(1,.45);
    const pool=c.createRadialGradient(0,0,0,0,0,52);
    pool.addColorStop(0,"#ff82c866");pool.addColorStop(1,"#ff317500");
    c.fillStyle=pool;c.fillRect(-52,-52,104,104);c.restore();
    const pole=x+(d.x>d.y?23:-23);
    const top=y-(d.key==="a"?95:114);
    line([pole,y-6],[pole,top],"#1a1328",6);
    line([pole,y-6],[pole,top],"#a380ae",4);
    line([pole-1,y-6],[pole-1,top],"#ffeff6",1.4);
    for(const y0 of [y-6,top])oval([pole,y0],6,3,"#fbbe72");
  }
  // Bartender stands just behind the bottles.
  prop(2,at(3.95,10.18),121);
  for(const [i,s] of CLUB_STATIONS.entries()){
    const [x,y]=at(s.x-TWISTER.x,s.y-TWISTER.y);
    oval([x,y+3],i?47:26,i?19:10,"#0a071b9e");
    prop(i?3:1,[x,y],i?106:85);
    neon([x,y-(i?78:76)],i?"HIGH LOW":"JUKEBOX",i?"#34ffb6":"#38ecff",11);
  }
  const sprite = new Sprite(Texture.from(canvas));
  sprite.position.set(-432,-194);sprite.scale.set(.5);
  return sprite;
}

// Cosmetic patrons share the existing unarmed cast sheets. They stay below
// interactive units and never intercept an input or block the server navmesh.
const guests = [
  ["goon-m-05",4.7,9.36,6], ["goon-f-03",5.45,10.18,0],
  ["goon-m-03",12.6,4.38,2], ["goon-f-09",12.12,7.44,1],
  ["goon-m-06",7.54,11.22,4],
  ["goon-f-02",5.22,6.56,1], ["goon-m-01",6.76,5.3,1],
  ["goon-f-12",7.82,7.25,0], ["goon-m-07",8.54,8.72,2],
] as const;

export class Twister {
  beat=0;
  private crowd=new Container();
  private patrons:Sprite[]=[];

  private animateGuests(reduced:boolean) {
    const beat=this.beat;
    for(const [i,[skin,x,y,direction]] of guests.entries()){
      const floor=i>=5;
      const t=beat*Math.PI+i;
      const walk=i===8;
      const travel=walk ? Math.cos(beat*Math.PI/8) : 0;
      const facing=walk ? (Math.sin(beat*Math.PI/8)<0?6:2) : floor ? direction+Math.round(Math.sin(t*.5)) : direction;
      const tex=modelUnitTexture(skin,facing,reduced?0:floor?t:t/3,!reduced && (walk || floor));
      if(!tex)continue;
      let s=this.patrons[i];
      if(!s){
        s=this.patrons[i]=new Sprite(tex);
        s.anchor.set(.5,MODEL_UNIT_ANCHOR_Y);
        s.scale.set(79/tex.height);
        this.crowd.addChild(s);
      }
      const [px,py]=at(x,y+travel*1.65);
      const step=reduced?0:Math.sin(t);
      s.texture=tex;
      s.x=px+(floor&&!walk?step*4:0);
      s.y=py-(floor?Math.abs(step)*3:step*.8);
      s.zIndex=py;
      s.rotation=step*(floor && !walk ? .085 : .019);
      s.tint=floor?0xffc0dc:0xc3a1b5;
      this.lights.ellipse(px,py,11,4).fill({color:0x100815,alpha:.54});
    }
  }

  readonly layer=new Container();
  private lights=new Graphics();
  private lastPaint=-1;

  update(track:ClubTrack|undefined, time:number, reduced:boolean):void {
    this.layer.visible=!!track;
    if (!track) return;
    if (!this.layer.children.length) {
      const p=worldToScreen(TWISTER.x,TWISTER.y);
      this.layer.position.set(p.sx,p.sy);
      this.crowd.sortableChildren=true;
      this.layer.addChild(room(),this.lights,this.crowd);
    }
    this.beat=reduced?0:showBeat(track,time);
    if(time-this.lastPaint<1/24)return;
    this.lastPaint=time;
    const t=reduced?0:time;
    const g=this.lights.clear();
    const color=CLUB_TRACKS[track].color;
    const beat=this.beat*Math.PI*2;
    for(let x=4;x<9;x++) for(let y=4;y<9;y++){
      const a=.14+.10*Math.cos(beat*.5+x+y*.8)+.12*Math.max(0,Math.cos(beat))**4;
      g.poly([...at(x,y),...at(x+.96,y),...at(x+.96,y+.96),...at(x,y+.96)])
        .fill({color:(x+y)%3 ? color:0xffedbc,alpha:a}).stroke({color:0x94518a,alpha:.5,width:1});
    }
    for (const [i,d] of DANCERS.entries()){
      const [x,y]=at(d.x,d.y,rise);
      const offset=21*Math.sin(beat*.125+i);
      const lamp=i%2 ? d.color:color;
      const lightY=y-(i===0?106:127);
      g.poly([x+offset-4,lightY,x+offset+4,lightY,x+37,y,x-37,y]).fill({color:lamp,alpha:.11+.055*Math.cos(beat)});
      g.ellipse(x+offset,lightY,9,5).fill(0x211824).stroke({color:0xeda667,width:1});
      g.ellipse(x+offset,lightY+2,6,2.7).fill(lamp);
      for(let j=0;j<8;j++){
        const u=t*.6+j*4+i;
        g.circle(x+25*Math.sin(u*3),y-12-((u*21)%95),1).fill({color:0xffddaf,alpha:.42+.35*Math.sin(u)});
      }
    }
    this.animateGuests(reduced);
  }
}
