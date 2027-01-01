import * as T from "three";

// Neutral base colours keep the player's dye controls independent of surface
// texture. Bake the height derivatives as tangent-space normals for glTF.
const tiles=new Map();
const tau=2*Math.PI;
function tile(kind){
  if(tiles.has(kind))return tiles.get(kind);
  const size=kind==="skin"?128:256;
  const height=new Float32Array(size*size);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(size,size);
  let seed=129;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const index=(x,y)=>((y+size)%size)*size+(x+size)%size;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=tau*x/size,v=tau*y/size;
    const noise=rand()-.5, thread=Math.sin((u+v)*64)+.45*Math.cos((u-v)*32);
    const slub=Math.cos(v*7+Math.sin(u*2))*Math.cos(u*9+Math.sin(v*4));
    let l=216+noise*36+thread*9+slub*8,relief=.07*thread+.065*noise;
    switch(kind){
      case "skin":
        l=249+noise*12+slub*4;
        relief=.052*noise+.018*slub;
        break;
      case "hide":
        l=212+noise*44+slub*12;
        relief=.17*noise+.037*slub;
        break;
      case "stocking":{
        // Diagonal diamonds, with a fine second strand along either edge.
        const lace=Math.max(Math.cos(15*u+9*v),Math.cos(15*u-9*v));
        l=lace>.92?49:lace>.76?128:222+noise*14;
        relief=lace>.92?.25:.02*noise;
        break;
      }
      case "silk":
        l=206+noise*16+slub*5;
        relief=.022*thread;
        break;
      case "denim":
        l=201+noise*49+thread*21+Math.sin(v*121)*9;
        break;
      case "pinstripe":
        if(x%22<2)l+=35;else l-=59;
        break;
      case "plaid":
        l*=((x%64)<31?.62:1)*((y%64)<31?.62:1);
        if(x%32<2||y%32<2)l+=46;
        break;
      case "brocade":{
        const vine=Math.sin(u*5+Math.sin(4*v)*1.6)*Math.sin(4*v+Math.sin(5*u));
        l=182+52*vine+thread*6;
        relief=.032*thread+.26*vine;
        break;
      }
    }
    const i=index(x,y);
    height[i]=relief;
    pixels.data.set([l,l,l,255],i*4);
  }
  ctx.putImageData(pixels,0,0);
  if(kind==="leopard"){
    for(let j=0;j<8;j++)for(let i=0;i<7;i++){
      const x=(i+.5)*size/7+rand()*10-5,y=(j+.5)*size/8+rand()*9-4;
      ctx.save();ctx.translate(x,y);ctx.rotate(rand()*tau);
      ctx.fillStyle="#704d64";ctx.strokeStyle="#24182a";ctx.lineWidth=3+rand()*3;
      ctx.beginPath();ctx.ellipse(0,0,8+rand()*5,5+rand()*4,0,0,tau);ctx.fill();
      ctx.setLineDash([10+rand()*13,3+rand()*7]);ctx.stroke();ctx.restore();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.userData.mimeType="image/jpeg";
  const normal=canvas.cloneNode(),nctx=normal.getContext("2d");
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=height[index(x-1,y)]-height[index(x+1,y)];
    const dy=height[index(x,y+1)]-height[index(x,y-1)];
    const s=127/Math.hypot(1,dx,dy);
    pixels.data.set([128+dx*s,128+dy*s,128+s,255],index(x,y)*4);
  }
  nctx.putImageData(pixels,0,0);
  const normalMap=new T.CanvasTexture(normal);
  const data={map,normalMap};
  tiles.set(kind,data);
  return data;
}

const cuts={Shearling:"hide",Driver:"hide",Brawler:"hide",Gunslinger:"hide",Speedway:"hide",Financier:"pinstripe",Gambler:"pinstripe",Socialite:"silk",Hostess:"silk","Rusty Nail":"brocade",Specialist:"hide",biker:"hide",leather:"hide",studs:"hide",race:"hide",club:"silk",bar:"silk",pearls:"silk",
  chrome:"silk",silk:"silk",match:"denim",denim:"denim",leopard:"leopard",plaid:"plaid",pinstripe:"pinstripe",brocade:"brocade"};
export function cloth(hex,cut){
  const kind=cuts[cut]??"cotton";
  const polished=cut==="chrome",leather=kind==="hide";
  const roughness=polished?.23:leather?.34:kind==="silk"?.38:kind==="brocade"?.49:.82;
  const mat=new T.MeshStandardMaterial({color:"#"+hex,roughness,metalness:polished?.74:.015,...tile(kind)});
  mat.name="cloth-"+hex;
  return mat;
}

export function stocking(hex) {
  const dye=new T.Color("#"+hex).multiplyScalar(.62);
  const mat=new T.MeshStandardMaterial({color:dye,roughness:.58,...tile("stocking")});
  mat.name="stocking";
  return mat;
}

export function complexion(hex){
  const mat=new T.MeshStandardMaterial({color:"#"+hex,roughness:.63,...tile("skin")});
  mat.name="skin-"+hex;
  return mat;
}

export function portraitFinish(map){
  // Keep skin satin and the eyes and lipstick moist. The existing anchors
  // locate these regions on every face, including angled source portraits.
  const canvas=document.createElement("canvas");
  canvas.width=256;canvas.height=160;
  const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(256,160);
  for(let y=0;y<160;y++)for(let x=0;x<256;x++){
    const q=Math.abs(Math.sin(((x+.5)/256-.5)*Math.PI/.8)),t=1-(y+.5)/160;
    const spot=(u,v,w,h)=>Math.exp(-(((q-u)/w)**2+((t-v)/h)**2));
    const gloss=110*spot(.41,.52,.21,.032)+82*spot(0,.216,.34,.044)+40*spot(0,.375,.19,.095);
    pixels.data.set([255,170-gloss,0,255],4*(y*256+x));
  }
  ctx.putImageData(pixels,0,0);
  const packed=new T.CanvasTexture(canvas);
  const material=new T.MeshStandardMaterial({map,roughness:1,metalness:0,roughnessMap:packed,
    metalnessMap:packed,normalMap:tile("skin").normalMap});
  material.name="portrait-skin";
  return material;
}
