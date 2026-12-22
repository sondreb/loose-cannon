import { Texture } from "pixi.js";
import type { ClubTrack } from "@loose-cannon/shared";
import { music } from "./audio";

type XY = [number, number];
const { sin, cos, PI } = Math;

// Beat frequencies and onset offsets measured from the three MP3s. Read the
// playhead every frame so a buffered track, seek or tab switch cannot drift.
const grid: Record<ClubTrack, XY> = {
  neon:[94.52,.084], sunset:[100,0], action:[121.02,-.064],
};
export function showBeat(track:ClubTrack, time:number) {
  const [tempo,offset]=grid[track];
  return (music.playhead(track) ?? time)*tempo/60-offset;
}

// Shoulder and elbow angles in radians, relative to each side's outward axis.
// Each 16-count phrase switches leads and resolves on a shared downbeat.
function choreography(key:string, beat:number) {
  const b=PI*beat, pulse=cos(2*b), side=sin(b/2), step=sin(b);
  const phrase=(1-cos(b/4))*.5;
  let hip=0, lean=0, drop=0, kick=0, lift=0;
  let left:XY, right:XY;
  switch(key) {
    case "a": // Cherry: wide figure eight, both hands framing her head, then open.
      hip=4.7*side; lean=-.23*side; drop=1.7*pulse; kick=3*step; lift=step*3;
      left=[-.38+.42*step,-1.98+.89*phrase];
      right=[-.38-.42*step,-1.98+.89*phrase];
      break;
    case "b": // Sable: alternating disco points and heel flicks.
      hip=-3*step; lean=.24*step; drop=1.35*pulse; kick=step*9; lift=step*10;
      left=[.02+step, -.9+step*1.2]; right=[.02-step,-.9-step*1.2];
      break;
    case "c": // Lola: slow plié with a diagonal arm sweep.
      hip=2.8*side; lean=.30*side; drop=4-4*cos(b/2)+pulse; kick=3*side; lift=2*step;
      left=[.45-side,-.53-side*1.3]; right=[.45+side,-.53+side*1.3];
      break;
    case "d": // Nova: syncopated shoulder pops, elbows high and feet travelling.
      hip=2.7*step; lean=.16*sin(2*b); drop=1.9*pulse; kick=step*6; lift=step*6;
      left=[.24+.36*step,-1.18+.7*pulse]; right=[.24-.36*step,-1.18-.7*pulse];
      break;
    default: // Violet: overhead ripple from wrist to wrist, crossing leg accents.
      hip=-4*side; lean=.16*step; drop=1.8*step; kick=-side*7; lift=side*5;
      left=[-.7-.52*side,-1.54-.7*step]; right=[-.7+.52*side,-1.54+.7*step];
  }
  return {hip,lean,drop,kick,lift,left,right,phrase};
}

const colors: Record<string,[string,string,string]> = {
  a:["#251425","#956d82","#190d1a"], b:["#ae5a12","#ffdd5d","#d99140"],
  c:["#a90726","#fc334c","#a91719"], d:["#006373","#2bf5de","#19111e"],
  e:["#65086d","#d74bf5","#421547"],
};
// Head and bodice centres in the original three costume sheets, in source pixels.
const anchors:Record<string, [number,number,number][]> = {
  a:[[67,43,81],[76,51,93],[90,66,105]],
  b:[[63,43,73],[69,54,89],[91,66,102]],
  c:[[77,43,83],[76,46,93],[91,65,102]],
  d:[[65,45,72],[70,55,93],[91,65,103]],
  e:[[91,43,100],[73,52,91],[91,65,104]],
};

type Frame={canvas:HTMLCanvasElement; tex:Texture; stamp:number; stage:number};
export class FloorShow {
  private frames=new Map<string,Frame>();

  // One small reusable texture per performer. The original costume paintings
  // supply faces and fabric. Joint positions drive the arms, legs and shoes.
  pose(key:string, stage:number, art:Texture, beat:number):Texture {
    const src=art.source.resource as CanvasImageSource;
    if (!src || !anchors[key]) return art;
    let frame=this.frames.get(key);
    if(!frame){
      const canvas=document.createElement("canvas");
      canvas.width=272; canvas.height=400;
      frame={canvas,tex:Texture.from(canvas),stamp:NaN,stage:-1};
      this.frames.set(key,frame);
    }
    const stamp=Math.floor(beat*14);
    if (stamp===frame.stamp && stage===frame.stage) return frame.tex;
    frame.stamp=stamp;
    frame.stage=stage;
    const c=frame.canvas.getContext("2d")!;
    c.setTransform(4,0,0,4,136,0);
    c.clearRect(-34,0,68,100);
    const [shade,shine,hair]=colors[key];
    const skin=key==="d" ? "#ab5c40" : "#ed996f";
    const highlight=key==="d" ? "#ef9968" : "#ffd1a0";
    const edge="#1a0c1c", gold=key==="e" ? "#ecdfff" : "#ffd96e";
    const {hip,lean,drop,kick,lift,left,right,phrase}=choreography(key,beat);
    const y=52+drop;
    const sx=hip+21*sin(lean), sy=y-21*cos(lean);
    const [hx,hy,bx]=anchors[key][stage];
    const oval=(x:number,y:number,w:number,h:number,fill:string,angle=0)=>{
      c.beginPath(); c.ellipse(x,y,w,h,angle,0,PI*2);c.fillStyle=fill;c.fill();
    };
    const line=(a:XY,b:XY,color:string,width:number)=>{
      c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;
      c.lineCap="round";c.stroke();
    };
    function limb(a:XY,b:XY,r:number,r2:number,cloth=false) {
      const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy);
      c.save();c.translate(...a);c.rotate(Math.atan2(-dx,dy));
      const grad=c.createLinearGradient(-r,0,r,0);
      grad.addColorStop(0,edge); grad.addColorStop(.28,cloth?shade:skin);
      grad.addColorStop(.6,cloth?shine:highlight);grad.addColorStop(1,cloth?shade:"#8c3841");
      c.beginPath();c.arc(0,0,r,PI,2*PI);c.lineTo(r2,len);
      c.arc(0,len,r2,0,PI);c.closePath();
      c.strokeStyle=edge;c.lineWidth=.95;c.stroke();c.fillStyle=grad;c.fill();
      // Carry the highlight through the joint, leaving the outside contour intact.
      c.beginPath();c.ellipse(0,0,r-.12,r+.55,0,0,PI*2);c.fill();c.restore();
    }
    // Fixed ankle on the supporting foot. Solve a knee bend for the lifted foot.
    for (const side of [-1,1]){
      const raised=Math.max(0,side*lift);
      const ankle:XY=[side*6+kick*(raised>0?1:0),92-raised];
      const thigh:XY=[hip+side*4.3,y];
      const span=Math.hypot(ankle[0]-thigh[0],ankle[1]-thigh[1]);
      const bend=Math.sqrt(Math.max(0,20.7**2-span**2/4));
      const knee:XY=[(thigh[0]+ankle[0])/2+side*bend*.34,(thigh[1]+ankle[1])/2-1];
      limb(thigh,knee,5.25,2.85);
      if(stage===2)limb([thigh[0]*.54+knee[0]*.46,thigh[1]*.54+knee[1]*.46],knee,3.9,2.8,true);
      limb(knee,ankle,2.84,1.52,stage===2);
      const [x,z]=ankle;
      line([x,z],[x-side*.6,z+5],edge,1.2);
      line([x,z],[x+side*3,z+4],edge,3.6);
      line([x,z],[x+side*3,z+4],shine,2);
      line([x-1.6,z-1],[x+1.6,z-1],gold,.85);
      oval(x+side*3,z+4.6,2.4,1.15,shade);
    }
    // Hair trails the turn, with a high ponytail for Sable.
    const headX=sx+4*sin(lean), headY=sy-8;
    if(key!=="e"){
      const flow=sin(beat*PI-.6);
      for(let i=-2;i<=2;i++){
        const x=headX+i*2.8;
        oval(x-1,headY+5,5,key==="b"?6:10,edge,.22*flow);
        oval(x,headY+5,4.6,key==="b"?5:9,hair,.22*flow);
      }
      if(key==="b")oval(headX-6,headY-3,4.8,7.6,hair,.4*flow);
    }
    for (const side of [-1,1]){
      const [upper,lower]=side===1?right:left;
      const joint=(p:XY,a:number,len:number):XY=>[p[0]+side*len*cos(a),p[1]+len*sin(a)];
      const shoulder:XY=[sx+side*6.1,sy+side*6*lean];
      const elbow=joint(shoulder,upper,10);
      const wrist=joint(elbow,lower,9.5);
      limb(shoulder,elbow,2.55,1.75);
      limb(elbow,wrist,1.75,1.15);
      const hand=joint(wrist,lower+.18,2.2);
      limb(wrist,hand,1,1.3);
      line(hand,joint(hand,lower,2),highlight,1);
      oval(...wrist,1.8,.85,gold,side*(lower+PI/2));
    }
    // Dress panels turn with the rib cage. Fringe and trim follow the hips.
    c.save();c.translate(hip,y);c.rotate(lean);
    const cloth=c.createLinearGradient(-10,0,10,0);
    cloth.addColorStop(0,edge);cloth.addColorStop(.25,shade);cloth.addColorStop(.55,shine);
    cloth.addColorStop(.9,shade);cloth.addColorStop(1,edge);
    c.beginPath();c.moveTo(-7,-22);c.quadraticCurveTo(-4,-10,-8,-3);
    c.lineTo(8,-3);c.quadraticCurveTo(4,-10,7,-22);c.closePath();
    c.fillStyle=stage===0?cloth:skin;c.fill();
    oval(0,-22,7.7,3.2,skin);
    line([0,-22],[0,-27],skin,5);
    c.save();
    c.beginPath();c.moveTo(-7,-23);c.lineTo(-3,-25);c.lineTo(4,-25);c.lineTo(8,-21);
    c.quadraticCurveTo(12,-14,6,-12);c.lineTo(5,-8);c.lineTo(-5,-8);
    c.lineTo(-7,-13);c.quadraticCurveTo(-9,-17,-7,-23);c.clip();
    c.drawImage(src,bx-37,stage===2?94:stage===1?84:73,74,78,-9,-25,19,18);
    c.restore();
    c.restore();
    c.save();c.translate(hip,y);c.rotate(-lean*.42);
    c.beginPath(); c.moveTo(-7,-5);c.quadraticCurveTo(0,-2,7,-5);
    c.quadraticCurveTo(10,-1,10,stage===0?5:2);
    c.lineTo(0,4);c.lineTo(-10,stage===0?9:2);
    c.quadraticCurveTo(-10,-2,-7,-5);c.closePath();
    c.fillStyle=cloth;c.fill();c.lineWidth=.7;c.strokeStyle=edge;c.stroke();
    c.save();c.clip();
    for(let n=0;n<5;n++){
      const v=n*2.4;
      c.beginPath();c.moveTo(-10,v-4);c.quadraticCurveTo(-2,v-5,9,v-10);c.strokeStyle=shine;
      c.lineWidth=.72;c.stroke();
      c.beginPath();c.moveTo(-10,v-3);c.quadraticCurveTo(-2,v-4,9,v-9);c.strokeStyle="#190b1f80";
      c.stroke();
    }
    c.restore();
    for(let i=-9;i<=9;i+=2){
      const rim=stage===0?6-i*.23:2-Math.abs(i)*.12;
      if(stage===1)line([i,rim],[i-lean*9,rim+4+sin(i+beat*PI)],shine,.82);
      oval(i,rim,.45,.47,gold);
    }
    c.restore();
    c.save();c.translate(headX,headY);c.rotate(-lean*.72+.11*sin(PI*beat));
    c.beginPath();c.ellipse(0,0,7.2,8.55,0,0,2*PI);c.clip();
    c.drawImage(src,hx-28,hy-35,56,68,-7.3,-8.65,14.6,17.3);
    c.restore();
    oval(headX+5,headY+3,.48,.95,gold);
    if(phrase>.7)oval(hip-4,y-2,.6,.55,"#fff9c8");
    frame.tex.source.update();
    return frame.tex;
  }
}
