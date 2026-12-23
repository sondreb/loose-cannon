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
  const w=canvas.width=512,h=canvas.height=320,ctx=canvas.getContext("2d");
  const out=ctx.createImageData(w,h);
  const base=profile.skin.match(/../g).map(s=>parseInt(s,16));
  for(let row=0;row<h;row++){
    const t=1-(row+.5)/h;
    const [centre,y]=sample(anchors,t);
    const taper=sample([[0,.55,0],[.22,.78,0],[.4,1,0],[1,1,0]],t)[0];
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
      const wing=across ? span*.96*taper : Math.min(span*1.03*taper,extent);
      const dx=q<.412?half*q/.412:half+(Math.max(half,wing)-half)*(q-.412)/.588;
      // Johnny's far side is lit solid cyan right up to the pupil.
      const cheek=profile.name==="goon-m-03" ? .85 : hiddenJaw ? 1-smooth((t-.32)/.15) : 0;
      const crop=smooth((dx-extent+span*.18)/(span*.13));
      const turn=across ? Math.max(crop,cheek*smooth(dx/(span*.12))) : 0;
      const frac=sign*q/.824*(y2-y1)*(.46+.54*smooth(t/.48));
      const fade=smooth((1.49-Math.abs(a))/.5)*(across?1:smooth((extent-dx)/Math.max(2,span*.12)))*
        smooth((.92-t)/.19)*smooth(t/.102);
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
        out.data[n+c]=mix(base[c]*(.84+t*.23),value,fade);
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
  const radius=.161*breadth;
  const contour=[[0,.32,.075],[.045,.54,.063],[.14,.75,.033],[.24,.86,.019],
    [.39,.987,.003],[.56,1,0],[.73,.974,-.012],[.85,.88,-.019],[.94,.65,-.021],[.984,.36,-.018],[1,.01,-.018]];
  const geometry=new T.PlaneGeometry(1,1,108,72);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const a=position.getX(i)*2*Math.PI,t=position.getY(i)+.5;
    const [width,shift]=sample(contour,t);
    const x=Math.sin(a)*radius*width*(1+(jaw-1)*smooth((.43-t)/.33));
    const side=Math.abs(x)/breadth,front=Math.max(0,Math.cos(a));
    const bridge=nose*(.031*bell(x,t-.36,.026,.054)+.022*bell(x,t-.436,.021,.133))
      +.011*bell(side-.026,t-.335,.015,.033);
    const relief=bridge+.010*bell(x,t-.224,.054,.06)+.006*bell(x,t-.189,.041,.023)
      +.012*bell(x,t-.085,.057,.05)-.009*bell(side-.065,t-.526,.038,.052)
      +.011*bell(side-.061,t-.595,.055,.04)+.012*bell(side-.091,t-.412,.046,.074);
    position.setXYZ(i,x,(t-.5)*.43,shift+.166*width*Math.cos(a)+front*relief);
    uv.setXY(i,.5+Math.sign(a)*(.4*Math.min(1,Math.abs(a)*2/Math.PI)+.1*Math.max(0,Math.abs(a)*2/Math.PI-1)),t);
  }
  geometry.computeVertexNormals();
  const map=faceMap(profile,image);
  // A single opaque surface also works after glTF export, where polygon
  // offset on the old transparent second skin was lost.
  const material=new T.MeshStandardMaterial({map,roughness:.94,emissiveMap:map,emissive:0x777777});
  const face=new T.Mesh(geometry,material);
  face.name="portrait";
  return {face,radius};
}
