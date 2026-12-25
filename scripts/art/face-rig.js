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
// Portrait-specific brow weight, eye tilt, nose width, cheek height,
// mouth width, smile and chin projection. Values are in head-local units.
const features={
  "goon-m-01":[1.35,.006,1.16,.393,1.09,-.011,1.24],
  "goon-m-02":[.92,.014,.81,.43,.99,.014,.93],
  "goon-m-03":[.75,.002,.92,.402,1.05,.021,.84],
  "goon-m-04":[1.21,.008,.9,.419,.93,-.01,1.16],
  "goon-m-05":[1.36,.011,1.21,.377,1.13,-.014,1.2],
  "goon-m-06":[.91,.003,.95,.397,.96,.003,.92],
  "goon-m-07":[1.07,.009,.87,.421,1.09,.015,1.03],
  "goon-m-08":[1.38,.007,1.15,.412,1,-.006,1.16],
  "goon-f-01":[.91,.014,1.04,.428,1.02,.006,1.04],
  "goon-f-02":[.75,.018,.79,.428,.9,-.004,.9],
  "goon-f-03":[.77,.009,.88,.409,1.06,.015,.96],
  "goon-f-04":[.74,.013,1.19,.431,1.14,.024,.92],
  "goon-f-05":[.8,.019,.77,.43,.86,-.006,.95],
  "goon-f-06":[.82,.008,.89,.416,1.12,.021,.98],
  "goon-f-07":[.94,.006,.86,.426,1,-.012,1.03],
  "goon-f-08":[.86,.016,.91,.412,1.04,.017,.95],
  "goon-f-09":[1,.012,1.15,.414,1.08,.008,1.06],
  "goon-f-10":[.87,.018,.94,.42,.97,.005,1.02],
  "goon-f-11":[1.02,.009,.96,.405,1.07,.01,1.05],
  "goon-f-12":[.88,.015,.85,.43,.98,.006,.95],
  vince:[1.23,.005,1.13,.38,1.08,-.009,1.14],
  venus:[.85,.01,.9,.419,1,.009,.91],
  kate:[.9,.004,.94,.411,1.08,.013,1.02],
  rita:[.81,.012,.82,.424,.96,.007,.96]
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
  const hair=profile.hair.match(/../g).map(s=>parseInt(s,16));
  const buzz=profile.cut==="crop"||profile.cut==="knot"||profile.cut==="slick";
  let seed=231;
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
      const lipScale=1-(profile.cut==="bob"?.39:profile.female?.105:0)*bell(0,t-.218,1,.092);
      const half=span*.5*taper*lipScale;
      const across=sign===far;
      const wing=across ? span*1.04*taper : Math.min(span*1.09*taper,extent);
      // Pull stretched detail back in from the temples and jaw on the curved surface.
      const eyeBand=bell(q-.412,t-.523,.3,.085);
      const u=q+.18*(q-.412)*eyeBand+.046*q*bell(q,t-.217,.56,.092);
      const dx=u<.412?half*u/.412:half+(Math.max(half,wing)-half)*(u-.412)/.588;
      // Johnny's far side is lit solid cyan right up to the pupil.
      const cheek=profile.name==="goon-m-03" ? .85 : hiddenJaw ? 1-smooth((t-.32)/.15) : 0;
      const crop=smooth((dx-extent+span*.18)/(span*.13));
      const symmetry=profile.cut==="bob"?.94:profile.name==="goon-f-03"?.76:profile.name==="goon-m-04"?.62:0;
      const turn=across ? Math.max(crop,Math.max(symmetry,cheek)*smooth(dx/(span*.15))) : 0;
      const frac=sign*q/.824*(y2-y1)*(.46+.54*smooth(t/.48));
      const fade=smooth((1.4-Math.abs(a))/.55)*(across?1:smooth((extent-dx)/Math.max(2,span*.12)))*
        smooth((.827-t)/.168)*smooth(t/.138);
      // Short, clipped sides lie directly on the scalp. Follow the temples
      // into the nape, keeping the front hairline irregular and receding.
      const grain=(seed=seed*16807%2147483647)/2147483647;
      const temple=.814+.049*q+.01*Math.sin(13*a)-.267*smooth((Math.abs(a)-.65)/.8)
        -.179*smooth((Math.abs(a)-1.33)/.47);
      const fadeCut=buzz ? smooth((t-temple+.039*grain)/.063)*(.68+.3*grain) : 0;
      const beard=["goon-m-01","goon-m-04","goon-m-07","vince"].includes(profile.name)
        ?.34*grain*smooth((.36+.14*q-t)/.145)*(1-bell(q,t-.217,.41,.075)):0;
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
        const pigment=(profile.female?.36:.47)+.47*feature;
        const skinTone=mix(skin,value,fade*pigment)+flush*[4,-2,-1][c];
        // A soft lip tint restores the outer corners of foreshortened mouths.
        const tint=profile.female?bell(q,t-.215,.354,.043)*.38:0;
        out.data[n+c]=mix(mix(skinTone,hair[c],Math.max(fadeCut,beard)),[152,30,53][c],tint);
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
  const [brow,tilt,nostril,cheek,mouth,smile,chin]=features[profile.name];
  const radius=.154*breadth;
  const contour=[[0,.235,.067],[.031,.457,.067],[.067,.587,.057],[.116,.699,.04],[.24,.838,.021],
    [.39,.971,.006],[.56,1,-.004],[.73,.98,-.011],[.85,.87,-.017],[.94,.64,-.019],[.984,.34,-.017],[1,.01,-.018]];
  // Reserve more edge loops for the eyelids, nose and lip line.
  const geometry=new T.PlaneGeometry(1,1,136,96);
  const {position,uv}=geometry.attributes;
  const blink=new T.BufferAttribute(new Float32Array(position.count*3),3);
  blink.name="blink";
  for(let i=0;i<position.count;i++){
    const theta=position.getX(i)*2*Math.PI,v=position.getY(i)+.5;
    const a=theta-.49*Math.sin(theta),t=v+.037*Math.sin(2*Math.PI*v);
    // Average neighbouring sections to round the jaw and brow transitions.
    const [w,z]=sample(contour,t);
    const [lo,back]=sample(contour,Math.max(0,t-.035));
    const [hi,frontZ]=sample(contour,Math.min(1,t+.035));
    // Close the underside of the jaw with its own continuous skin surface.
    const width=(lo+2*w+hi)/4*smooth(t/.023),shift=(back+2*z+frontZ)/4;
    const x=Math.sin(a)*radius*width*(1+(jaw-1)*(profile.female?.46:1)*smooth((.43-t)/.33));
    const side=Math.abs(x)/breadth,front=Math.max(0,Math.cos(a));
    const sideSign=Math.sign(x);
    const ridge=side-.063;
    const lidHeight=.526+tilt*ridge/.033;
    const eye=t-lidHeight;
    const aperture=Math.max(0,1-(ridge/.038)**2);
    const upper=.036*aperture,lower=-.026*aperture;
    const lid=bell(ridge,0,.037,1);
    const orbit=-.014*bell(ridge,eye,.047,.081)+.011*bell(ridge,eye,.034,.045)
      +.012*brow*bell(ridge-.005,eye-.082,.053,.036)
      -.008*bell(side-.128,t-.559,.029,.093)
      +lid*(.002*bell(0,eye-upper,1,.016)-.0015*bell(0,eye-upper-.014,1,.016)
        +.0022*bell(0,eye-lower,1,.014));
    const nx=(x-.003*Math.sin((t-.38)*17)*smooth((.58-t)/.13))/nostril;
    const bridge=nose*(.032*bell(nx,t-.36,.032,.059)+.025*bell(nx,t-.441,.028,.136)
      +.006*bell(nx,t-.532,.029,.106))
      +.016*bell(Math.abs(nx)-.026,t-.346,.016,.032)
      -.005*bell(Math.abs(nx)-.019,t-.326,.011,.013)
      +.007*bell(nx,t-.32,.009,.019);
    const lipX=x/mouth,lipY=t-.217-smile*(lipX/.058)**2;
    const cupid=.006*Math.cos(135*lipX);
    const lips=.008*bell(lipX,lipY-.021+cupid,.048,.032)
      +.009*bell(lipX,lipY+.021,.044,.028)-.002*bell(lipX,lipY,.05,.012)
      -.006*bell(side-.056*mouth,lipY,.012,.018)
      -.005*bell(x,t-.159,.036,.016)-.004*bell(x,t-.282,.008,.03);
    const cheekbone=.014*bell(side-.092,t-cheek,.054,.084)
      -.008*bell(side-.108,t-.284,.036,.079);
    const relief=(bridge+lips+orbit+cheekbone)*(profile.female?.79:1)+.012*chin*bell(x,t-.09,.058,.069)
      +.009*bell(x,t-.25,.077,.089)+sideSign*.0025*bell(ridge,eye-.06,.041,.037);
    const jawAngle=.015*(jaw-.96)*bell(side-.096,t-.176,.034,.084);
    const depth=shift+width*Math.cos(a)*(front>0?.166:.186)+front*(relief+jawAngle);
    // The angle of the jaw rises into the ear, rather than meeting the
    // neck in a horizontal shelf. Round the tip under the lower lip.
    const jawLift=mix(.042,.011+.037*(1-front),smooth(t/.023))*smooth((.26-t)/.24);
    position.setXYZ(i,x,(t-.5)*.43+jawLift,depth);
    // Collapse the painted eye into a crease. More travel comes from the upper lid.
    if(front>0 && aperture>0){
      const travel=Math.min(upper+.009,Math.max(lower-.009,eye));
      const falloff=smooth((.105-Math.abs(eye))/.06)*smooth(aperture/.56);
      blink.setXYZ(i,0,-.43*(.94*travel+.009*aperture)*falloff,.002*falloff);
    }
    uv.setXY(i,.5+Math.sign(a)*(.4*Math.min(1,Math.abs(a)*2/Math.PI)+.1*Math.max(0,Math.abs(a)*2/Math.PI-1)),t);
  }
  geometry.computeVertexNormals();
  geometry.morphAttributes.position=[blink];
  geometry.morphTargetsRelative=true;
  const map=faceMap(profile,image);
  // A single opaque surface also works after glTF export, where polygon
  // offset on the old transparent second skin was lost.
  const material=portraitFinish(map);
  const face=new T.Mesh(geometry,material);
  face.name="portrait";
  return {face,radius};
}
