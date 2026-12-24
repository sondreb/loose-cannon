import { portraitFinish } from "./cast-materials.js";
import * as T from "three";

// Measured on the same 206-unit portrait as the eyes and chin in portrait-cast.
// Nose tip, lip centre, temple limits, face width, jaw width, bridge depth.
// Limit each side separately to keep scenery off the far cheek in angled art.
const fit={
  "goon-m-01":[118,71,114,88,84,144,1.04,1.14,1.08],
  "goon-m-02":[93,66,98,78,70,126,.95,.86,.96],
  "goon-m-03":[118,82,113,94,84,136,.93,.89,1.08],
  "goon-m-04":[124,91,121,103,93,140,1,.98,1.22],
  "goon-m-05":[97,46,101,57,78,128,1.11,1.23,1],
  "goon-m-06":[104,72,106,83,78,129,.94,.97,.93],
  "goon-m-07":[108,89,109,103,77,139,1,.99,1.04],
  "goon-m-08":[93,83,93,97,73,129,1.05,1.14,1.14],
  "goon-f-01":[93,59,96,68,78,126,.95,.84,.89],
  "goon-f-02":[132,60,129,72,98,146,.93,.81,.9],
  "goon-f-03":[100,69,102,79,85,128,.95,.85,.87],
  "goon-f-04":[128,60,122,71,101,145,1.01,.91,.86],
  "goon-f-05":[128,59,123,69,103,146,.92,.79,.9],
  "goon-f-06":[102,57,106,69,79,133,.99,.86,.84],
  "goon-f-07":[105,58,106,67,83,126,.95,.83,.91],
  "goon-f-08":[94,78,99,87,81,125,.96,.82,.9],
  "goon-f-09":[104,91,104,100,76,129,1,.89,.86],
  "goon-f-10":[99,102,100,113,66,126,.97,.9,.94],
  "goon-f-11":[101,90,102,101,69,134,1,.91,.9],
  "goon-f-12":[102,83,103,94,71,130,.96,.81,.96],
  vince:[127,65,125,73,102,141,1.09,1.12,.97],
  venus:[115,55,119,61,106,137,.96,.81,.89],
  kate:[114,53,113,57,96,125,.97,.85,.91],
  rita:[127,79,121,89,98,138,.94,.81,.92]
};
// Occluded temples in the painted three-quarter poses. At the far edge
// extend the visible cheek, rather than stretching a sliver of scenery.
const farSide={
  "goon-m-02":-1,"goon-m-03":1,"goon-m-04":1,"goon-m-05":-1,
  "goon-f-01":-1,"goon-f-02":1,"goon-f-03":-1,"goon-f-04":1,"goon-f-05":1,
  "goon-f-08":-1, vince:1,venus:-1,kate:1,rita:1,
};
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const bell=(x,y,w,h)=>Math.exp(-((x/w)**2+(y/h)**2));
function sample(rows,t) {
  const j=Math.max(1,rows.findIndex(r=>r[0]>=t));
  const a=rows[j-1],b=rows[j],f=clamp((t-a[0])/(b[0]-a[0]));
  return [mix(a[1],b[1],f),mix(a[2],b[2],f)];
}

// Give 80% of the UV space to the front half of the skull. Bake just the
// facial detail, without packing the full square cover painting into each GLB.
function faceMap(profile,image) {
  const [x1,y1,x2,y2,cx,cy]=profile.landmarks;
  const [nx,ny,mx,my,left,right]=fit[profile.name];
  const mid=(x1+x2)/2,eye=(y1+y2)/2,span=x2-x1;
  const far=farSide[profile.name];
  // Reconstruct the hidden half below the cheekbone from the visible side.
  // These portraits have either a cropped jaw, a hand, or a cigarette at the edge.
  const hiddenJaw=["goon-f-01","goon-f-02","goon-f-05","goon-f-08","venus","rita"].includes(profile.name);
  const anchors=[[0,cx,cy],[.215,mx,my],[.352,nx,ny],[.525,mid,eye],
    [1,mid-(cx-mid)*.55,eye-(cy-eye)*.96]];
  const input=document.createElement("canvas");
  input.width=image.naturalWidth; input.height=image.naturalHeight;
  const src=input.getContext("2d");
  src.drawImage(image,0,0);
  const pix=src.getImageData(0,0,input.width,input.height).data;
  const canvas=document.createElement("canvas");
  const w=canvas.width=640,h=canvas.height=400,ctx=canvas.getContext("2d");
  const out=ctx.createImageData(w,h);
  const base=profile.skin.match(/../g).map(s=>parseInt(s,16));
  for(let row=0;row<h;row++){
    const t=1-(row+.5)/h;
    const [centre,y]=sample(anchors,t);
    const taper=sample([[0,.52,0],[.22,.825,0],[.4,1,0],[1,1,0]],t)[0];
    for(let col=0;col<w;col++){
      const a=((col+.5)/w-.5)*Math.PI/.80;
      const sign=Math.sign(a);
      const q=Math.sin(Math.min(Math.abs(a),Math.PI/2));
      const extent=(sign>0?right-centre:centre-left);
      // Keep both pupils and the centre line fixed, even in three-quarter views.
      // The mouth in the two bob portraits is foreshortened. Reserve
      // more surface for it without moving the eyes or the chin.
      const lipScale=profile.cut==="bob" ? 1-.30*bell(0,t-.218,1,.078) : 1;
      const half=span*.5*taper*lipScale;
      const across=sign===far;
      const wing=across ? span*1.04*taper : Math.min(span*1.09*taper,extent);
      const dx=q<.412?half*q/.412:half+(Math.max(half,wing)-half)*(q-.412)/.588;
      // Johnny's far side is lit solid cyan right up to the pupil.
      const cheek=profile.name==="goon-m-03" ? .85 : hiddenJaw ? 1-smooth((t-.32)/.15) : 0;
      const crop=smooth((dx-extent+span*.18)/(span*.13));
      const symmetry=profile.cut==="bob"?.94:profile.name==="goon-f-03"?.76:profile.name==="goon-m-04"?.62:0;
      const turn=across ? Math.max(crop,Math.max(symmetry,cheek)*smooth(dx/(span*.15))) : 0;
      const frac=sign*q/.824*(y2-y1)*(.46+.54*smooth(t/.48));
      const fade=smooth((1.4-Math.abs(a))/.55)*(across?1:smooth((extent-dx)/Math.max(2,span*.12)))*
        smooth((.827-t)/.168)*smooth(t/.138);
      const n=(row*w+col)*4;
      for(let c=0;c<3;c++){
        const pixel=(side)=>{
          const xPos=clamp((centre+sign*dx*side)/206)*(input.width-2);
          const yPos=clamp((y+frac*side)/206)*(input.height-2);
          const ix=Math.floor(xPos),iy=Math.floor(yPos),sx=xPos-ix,sy=yPos-iy;
          const top=(iy*input.width+ix)*4+c,bottom=top+input.width*4;
          return mix(mix(pix[top],pix[top+4],sx),mix(pix[bottom],pix[bottom+4],sx),sy);
        };
        const value=turn?mix(pixel(1),pixel(-1),turn):pixel(1);
        // Retain the expression and makeup. Ease the ink and the coloured
        // key light baked into the cheeks so relief responds to a new light.
        const feature=Math.max(bell(q-.405,t-.545,.39,.103),bell(q,t-.215,.49,.082),bell(q,t-.35,.27,.052));
        const flush=bell(q-.59,t-.394,.28,.083);
        const skin=base[c]*(.955+.032*t)+flush*[9,-5,-3][c];
        const pigment=.52+.42*feature;
        out.data[n+c]=mix(skin,value,fade*pigment)+flush*[4,-2,-1][c];
      }
      out.data[n+3]=255;
    }
  }
  ctx.putImageData(out,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.userData.mimeType="image/jpeg";
  return map;
}

export function sculptFace(profile,image){
  const [,,,,,,breadth,jaw,nose]=fit[profile.name];
  const radius=.157*breadth;
  const contour=[[0,.23,.067],[.043,.49,.062],[.116,.689,.038],[.24,.838,.021],
    [.39,.971,.006],[.56,1,-.004],[.73,.98,-.011],[.85,.87,-.017],[.94,.64,-.019],[.984,.34,-.017],[1,.01,-.018]];
  const geometry=new T.PlaneGeometry(1,1,108,72);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const a=position.getX(i)*2*Math.PI,t=position.getY(i)+.5;
    // Average neighbouring sections to round the jaw and brow transitions.
    const [w,z]=sample(contour,t);
    const [lo,back]=sample(contour,Math.max(0,t-.035));
    const [hi,frontZ]=sample(contour,Math.min(1,t+.035));
    const width=(lo+2*w+hi)/4,shift=(back+2*z+frontZ)/4;
    const x=Math.sin(a)*radius*width*(1+(jaw-1)*smooth((.43-t)/.33));
    const side=Math.abs(x)/breadth,front=Math.max(0,Math.cos(a));
    const bridge=nose*(.032*bell(x,t-.363,.03,.054)+.023*bell(x,t-.438,.022,.139))
      +.016*bell(side-.027,t-.345,.016,.029)-.006*bell(side-.017,t-.321,.012,.013);
    const lips=.008*bell(x,t-.239,.048,.032)+.009*bell(x,t-.197,.045,.028)
      -.004*bell(x,t-.217,.04,.008)-.004*bell(x,t-.156,.035,.02);
    const orbit=-.013*bell(side-.064,t-.519,.052,.074)+.006*bell(side-.064,t-.515,.031,.028)
      +.011*bell(side-.072,t-.606,.058,.038)-.006*bell(side-.142,t-.55,.028,.092);
    const relief=bridge+lips+orbit+.013*bell(x,t-.086,.053,.053)
      +.012*bell(side-.097,t-.412,.056,.079)-.005*bell(side-.112,t-.299,.046,.079);
    position.setXYZ(i,x,(t-.5)*.43,shift+.166*width*Math.cos(a)+front*relief);
    uv.setXY(i,.5+Math.sign(a)*(.4*Math.min(1,Math.abs(a)*2/Math.PI)+.1*Math.max(0,Math.abs(a)*2/Math.PI-1)),t);
  }
  geometry.computeVertexNormals();
  const map=faceMap(profile,image);
  // A single opaque surface also works after glTF export, where polygon
  // offset on the old transparent second skin was lost.
  const material=portraitFinish(map);
  const face=new T.Mesh(geometry,material);
  face.name="portrait";
  return {face,radius};
}
