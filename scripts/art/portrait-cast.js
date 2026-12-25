import { footfall, hipLevel } from "./locomotion.js";
import { shadeCast } from "./cast-occlusion.js";
import { cloth, complexion, stocking } from "./cast-materials.js";
import { bindTailoring, movement } from "./garment-motion.js";
import { comb, rigHair } from "./combed-hair.js";
import { sculptFace } from "./face-rig.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Landmarks measured on a 206-unit square. Eyes (left/right), then chin.
// The original painting supplies the albedo on the front of a shaped head.
const cast = [
  // Look, landmarks, skin, hair, hairstyle, jacket, shirt, wardrobe.
  ["goon-m-01",[102,54,132,60,114,119],"ae7052","251c1a","crop","202431","e7d6ab","biker"],
  ["goon-m-02",[79,55,105,50,100,101],"ab735d","141321","pompadour","812963","1c151f","pinstripe"],
  ["goon-m-03",[104,63,130,64,112,116],"d39c7f","32272c","beanie","242a35","e4dcc9","patches"],
  ["goon-m-04",[108,69,135,72,119,127],"b27751","27201e","slick","352328","e8cca0","waistcoat"],
  ["goon-m-05",[86,39,109,36,100,80],"d49354","312323","bald","a52c24","fff1c7","plaid"],
  ["goon-m-06",[92,62,115,59,107,100],"c28c78","1b1726","punk","694196","211f29","hoodie"],
  ["goon-m-07",[90,70,125,70,108,127],"c17a5b","231920","quiff","b52988","532140","silk"],
  ["goon-m-08",[82,69,110,68,97,119],"aa8675","121427","knot","1b2531","525975","vest"],
  ["goon-f-01",[86,51,105,46,98,85],"ac674a","211526","waves","24202c","161218","leather"],
  ["goon-f-02",[118,46,139,51,126,87],"f3d4cc","d8e3f3","bob","a9c5db","808dba","chrome"],
  ["goon-f-03",[90,58,111,55,104,93],"e1a177","fbd780","sweep","ff2483","ee2380","leopard"],
  ["goon-f-04",[120,46,139,55,121,87],"84452f","201328","curls","20202b","fcf0df","denim"],
  ["goon-f-05",[115,42,139,47,122,81],"ebc1ae","131527","bob","ae1528","bf2332","brocade"],
  ["goon-f-06",[89,47,113,41,108,89],"d79165","ba481b","curls","536579","9b2521","match"],
  ["goon-f-07",[92,48,114,45,110,83],"bd865b","211c1b","long","b42923","191720","race"],
  ["goon-f-08",[87,70,106,66,101,100],"e5ae94","f21b8d","hawk","28212f","1a141c","studs"],
  ["goon-f-09",[87,73,116,71,104,117],"864327","1d1319","afro","f3a310","18171b","taxi"],
  ["goon-f-10",[82,81,114,80,100,133],"ba714c","291818","rolls","066d6c","ebe2ce","corner"],
  ["goon-f-11",[81,72,115,68,102,124],"d79062","ae3814","braids","29252a","c34c1a","electric"],
  ["goon-f-12",[85,63,116,62,103,112],"c68260","beb5bc","pompadour","183cba","161620","pearls"],
  ["vince",[117,56,135,58,125,85],"af785d","423633","crop","c9ac80","e1c69c","apron","bartender-male"],
  ["venus",[109,49,125,47,119,69],"ce877d","21152e","tail","191525","f43287","club","bartender-female"],
  ["kate",[105,46,122,46,114,66],"b57851","301719","tail","221b28","b85e35","bar","bartender-female-2"],
  ["rita",[114,63,135,71,121,107],"e8b3aa","e6dfed","sweep","342438","873caa","fur","club-female-2"],
];
// Body cuts in local joint space. Keep the heights, arm reach and foot
// contacts common so weapon overlays still line up across this lineup.
//                    shoulders  waist  depth  arms   legs   hips
const builds={
  biker:             [1.27,     .99,  1.17,  1.26,  1.22,  1.16],
  pinstripe:         [ .94,     .91,   .92,   .85,   .87,   .89],
  patches:           [ .84,     .95,   .91,   .81,  1.04,   .91],
  waistcoat:         [1.08,     .94,  1.04,   .99,   .94,   .98],
  plaid:             [1.24,    1.17,  1.32,  1.37,  1.32,  1.31],
  hoodie:            [ .91,    1.07,   .97,   .98,   .82,   .85],
  silk:              [1.16,    1.24,  1.29,  1.12,  1.18,  1.25],
  vest:              [1.30,     .79,  1.15,  1.42,  1.09,  1.03],
  apron:             [1.19,    1.19,  1.27,  1.21,  1.09,  1.21],
  //                  shoulders  bust   depth  arms   legs   hips
  leather:           [ .98,    1.18,  1.02,   .77,  1.09,  1.13],
  chrome:            [ .85,    1.08,   .96,   .68,   .93,   .99],
  leopard:           [ .93,    1.18,  1.06,   .74,  1.04,  1.06],
  denim:             [1.09,    1.02,  1.04,   .95,  1.15,  1.19],
  brocade:           [ .88,    1.17,   .99,   .70,   .97,  1.02],
  match:             [ .99,    1.09,  1.03,   .86,  1.07,  1.12],
  race:              [ .96,    1.05,  1.01,   .76,  1.01,  1.06],
  studs:             [ .91,    1.07,   .97,   .74,   .98,  1.02],
  taxi:              [ .98,    1.11,  1.01,   .81,  1.08,  1.16],
  corner:            [1.01,    1.14,  1.06,   .79,  1.11,  1.12],
  electric:          [1.13,     .87,  1.05,   .99,  1.19,  1.18],
  pearls:            [ .95,    1.04,   .97,   .74,   .94,  1.01],
  club:              [ .91,    1.19,  1.05,   .71,  1.09,  1.12],
  bar:               [ .95,    1.16,  1.02,   .78,  1.11,  1.11],
  fur:               [ .97,    1.22,  1.04,   .83,  1.06,  1.09],
};
export const profiles = cast.map(([name,landmarks,skin,hair,cut,coat,shirt,outfit,file]) => {
  const [build,shape,depth,arm,leg,hip]=builds[outfit];
  return {
    name, landmarks, skin, hair, cut, coat, shirt, outfit, build, shape, depth, arm, leg, hip,
    female: name.startsWith("goon-f") || !!file && name !== "vince",
    staff: !!file, portrait: (file || "crew/" + name) + ".jpg",
    cropped: ["leather","studs","denim","match","leopard","taxi","electric"].includes(outfit),
    hosiery: ["leather","leopard","chrome","studs","club","bar","brocade","fur"].includes(outfit),
  };
});

const pi = Math.PI, sides = [-1,1];
const geo = {
  ball: new T.SphereGeometry(1,16,12),
  block: new RoundedBoxGeometry(1,1,1,1,.12),
  tube: new T.CylinderGeometry(1,1,1,10),
  cone: new T.CylinderGeometry(.02,1,1,9),
  hoop: new T.TorusGeometry(1,.13,6,20),
};
const materials = new Map();
function color(hex, shine = .08) {
  const id = hex + shine;
  if (!materials.has(id)) {
    const paint = new T.MeshStandardMaterial({color:"#"+hex, metalness:shine, roughness:.86-shine*.7});
    paint.emissive.copy(paint.color).multiplyScalar(.015);
    materials.set(id,paint);
  }
  return materials.get(id);
}
const ink = color("12121c"), boot = color("33313c",.21), gold = color("ffc04c",.52),
  silver = color("dae4ee",.53), piping = color("9e8bac",.25), ivory = color("ead7b8");
function group(parent, name, x=0, y=0, z=0) {
  const g = new T.Group();
  g.name=name; g.position.set(x,y,z); parent.add(g); return g;
}
function part(parent, shape, mat, x,y,z, w=1,h=1,d=1) {
  const obj=new T.Mesh(shape,mat);
  obj.position.set(x,y,z); obj.scale.set(w,h,d);
  obj.castShadow=true; obj.receiveShadow=true; parent.add(obj);
  return obj;
}
const ball = (parent,mat,...args) => part(parent,geo.ball,mat,...args);
const box = (parent,mat,...args) => part(parent,geo.block,mat,...args);
function line(parent, mat, from, to, radius, shape=geo.tube) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const v=b.clone().sub(a);
  const obj=part(parent,shape,mat,...a.lerp(b,.5).toArray(),radius,v.length(),radius);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  return obj;
}
function band(parent,mat,x,y,z,w,d,h) {
  return part(parent,geo.tube,mat,x,y,z,w,h,d);
}
function shaped(parent,mat,profile,depth=.7) {
  // Subdivide long fabric panels so folds catch light along elbows, waist and knees.
  const drape=mat.name.startsWith("cloth-");
  const rings=[];
  for(let j=0;j<profile.length;j++){
    const [r,y]=profile[j];
    if(drape && j){
      const [pr,py]=profile[j-1],n=Math.ceil((y-py)/.016);
      for(let i=1;i<n;i++)rings.push(new T.Vector2(pr+(r-pr)*i/n,py+(y-py)*i/n));
    }
    rings.push(new T.Vector2(r,y));
  }
  const mesh=new T.LatheGeometry(rings,32);
  if(drape){
    const pos=mesh.attributes.position;
    const joint=parent.name.startsWith("arm")?-.211:parent.name.startsWith("elbow")?-.065:
      parent.name.startsWith("leg")?-.342:parent.name.startsWith("knee")?-.069:1.107;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
      const angle=Math.atan2(x,z);
      const crease=(y-joint)+.021*Math.sin(2*angle+5*y)+.009*Math.cos(angle);
      const gather=Math.exp(-((crease/.097)**2));
      const fold=(.031*Math.sin(94*crease)+.014*Math.sin(155*crease+.6))*gather;
      const scale=1+fold+.014*Math.sin(6*angle+8*y);
      pos.setXYZ(i,x*scale,y,z*scale);
    }
    mesh.computeVertexNormals();
  }
  return part(parent,mesh,mat,0,0,0,1,1,depth);
}

function head(g, profile, skin, image) {
  const {face,radius}=sculptFace(profile,image);
  g.add(face);
  for (const s of sides) {
    const ear=group(g,"ear"+(s<0?"L":"R"),s*radius*.972,-.016,-.007);
    ear.rotation.y=s*.84;
    ear.rotation.z=-s*.15;
    ball(ear,skin,0,0,0,.032,.054,.021);
    ball(ear,color(new T.Color("#"+profile.skin).multiplyScalar(.53).getHexString()),0,.006,.013,.02,.035,.009);
    ball(ear,skin,-s*.007,-.004,.019,.009,.02,.006);
    if (profile.cut==="hawk") {
      for(let i=0;i<3;i++)ball(g,silver,s*(radius+.023),-.015-i*.016,.02,.008,.008,.008);
    }
    if (profile.outfit==="pearls") {
      ball(g,ivory,s*(radius+.015),-.057,.012,.022,.022,.022);
    } else if (profile.female || profile.cut==="knot" || profile.cut==="bald") {
      part(g,geo.hoop,profile.cut==="hawk"?silver:gold,s*(radius+.014),-.08,.018,.024,.033,.021);
    }
  }
}

function hairdo(g,p) {
  const {cut}=p;
  const hair=color(p.hair,.03);
  const locks=comb(p);
  if(locks)g.add(locks);
  const hairline=(x,y,z,w,h,d,tilt=0,mat=hair)=>{
    const lock=ball(g,mat,x,y,z,w,h,d); lock.rotation.z=tilt;
    return lock;
  };
  if(!["bald","hawk","knot","beanie","braids","crop"].includes(cut)){
    hairline(0,.046,-.057,.171,.193,.159);
    hairline(0,.166,-.008,.145,.063,.119);
  }
  if(cut==="afro" || cut==="rolls"){
    const cab=cut==="afro";
    const scarf=color(cab?"ffaf0f":"bf1821");
    hairline(0,.089,-.076,.184,.161,.188);
    if(cab){
      for(const s of sides)hairline(s*.149,.046,-.01,.033,.082,.089);
      hairline(0,.147,-.135,.312,.233,.232);
      for(let j=0;j<24;j++){
        const a=j*pi/12;
        hairline(.263*Math.sin(a),.142+.181*Math.cos(a),-.109+Math.sin(j*4)*.047,
          .079,.083,.099,0,j%7===1?color("382327"):hair);
      }
    }else{
      hairline(0,.157,-.157,.188,.136,.137);
      for(const s of sides){
        hairline(.069*s,.184-s*.017,.12,.104,.072,.087,.56*s);
        for(let j=0;j<3;j++){
          hairline((.046+j*.023)*s,.17+j*.014-s*.017,.197,.046,.011,.009,.69*s,
            color(j===1?"60372b":"432320"));
        }
        hairline(.159*s,.013,-.018,.031,.109,.067);
      }
    }
    const h=cab?.113:.087;
    band(g,scarf,0,h,-.016,.196,.2,.057).rotation.z=.055;
    const y=cab?.147:.245, z=cab?.173:.098;
    hairline(.022,y,z,.039,.039,.035,0,scarf);
    for(const s of sides) hairline(.022+s*.063,y+.024,z,.072,.032,.028,s*.51,scarf);
    if(!cab)for(let i=-4;i<=4;i++){
      const a=i*.307;
      ball(g,ivory,.193*Math.sin(a),h+.01*Math.sin(a),.202*Math.cos(a)-.016,.01,.01,.01);
      ball(g,ivory,.022+i*.026,y+Math.abs(i)*.009,z+.027,.008,.008,.008);
    }
    return;
  }
  if(cut==="sweep" && p.outfit==="leopard"){
    band(g,color("cc1970"),0,.2,-.18,.073,.056,.03);
    // The angled enamel barrette from the leopard-print portrait.
    const clip=group(g,"barrette",.128,.113,.163);
    clip.rotation.set(-.21,.56,.7);
    box(clip,boot,0,0,0,.09,.025,.012);
    box(clip,color("ec2489"),0,0,.008,.079,.018,.008);
    ball(clip,ivory,-.027,0,.013,.005,.005,.004);
  }
  if(cut==="braids"||cut==="beanie"){
    const wool=cloth(cut==="braids"?"c95e25":"292432");
    hairline(0,.137,-.03,.194,.155,.204,-.04,wool);
    band(g,wool,0,.1,-.014,.194,.197,.073);
    for(let i=0;i<46;i++){
      const a=i*pi/23;
      line(g,wool,[.194*Math.sin(a),.066,.197*Math.cos(a)-.014],[.194*Math.sin(a),.137,.197*Math.cos(a)-.014],.004);
    }
    if(cut==="beanie")box(g,ivory,-.055,.101,.177,.056,.025,.01).rotation.y=-.29;
    else for(const s of sides)band(g,ink,.167*s,-.461,.222,.048,.048,.028);
  }
  if(cut==="knot"){
    hairline(.025,.21,-.147,.09,.082,.09);
    band(g,gold,.018,.194,-.109,.063,.061,.016);
  }
  if(cut==="bald")for(const s of sides){
    hairline(s*.156,.051,-.052,.019,.089,.114,-s*.08,color("75513c"));
  }
}

// Cut the top and neckline from a single curved front so the seams stay flush
// as the torso turns. The lapels, chains and pins follow the same surface.
function tailoredFront(torso,p,coat,shirt,skin) {
  const g=group(torso,"tailoring");
  const kind=p.outfit;
  const scoop=["corner","denim","taxi","leopard","match","bar"].includes(kind);
  const fabric=["chrome","studs","club","bar","brocade","leather"].includes(kind)?coat:shirt;
  const drop=["leather","studs","race","club","fur","chrome"].includes(kind)?.045:.012;
  // Draped fabric over a continuous ribcage. Softly merge the two lobes
  // at the sternum, with more fullness below the bust line than above.
  const fullness=.198*p.shape;
  function depth(x,y){
    const u=Math.hypot(x,.012);
    const base=.74*(.171+.08*Math.min(1,Math.max(0,(y-1.13)/.235)));
    const ribs=Math.sqrt(Math.max(.0025,base**2-(x*.69)**2));
    const dy=y-1.327;
    const lobe=Math.exp(-(((u-.109)/.154)**2+(dy/(dy<0?.109:.147))**2));
    const sternum=Math.exp(-((x/.031)**2));
    const clavicle=.009*Math.exp(-(((y-1.473-.19*u)/.012)**2+((u-.094)/.077)**2));
    const taper=Math.min(1,Math.max(0,(1.538-y)/.083));
    const shoulder=Math.min(1,Math.max(0,(1.563-y)/.085));
    return ribs*(.51+.49*shoulder)+(fullness-.072*sternum)*lobe*taper+clavicle+.018;
  }
  const at=(x,y,offset=0)=>[x,y,depth(x,y)+offset];
  const neckline=x=>1.283-drop+.245*Math.min(1,(Math.abs(x)/.155)**(scoop?2.35:1.17));
  const cloth=new T.PlaneGeometry(1,1,80,48);
  const pos=cloth.attributes.position;
  for(let j=0;j<=48;j++)for(let i=0;i<=80;i++){
    const x=(i-40)*.006, edge=neckline(x);
    const top=1.551-.035*T.MathUtils.smoothstep(Math.abs(x),0,.133);
    const hem=p.cropped?1.16:1.086;
    const y=j<=18?top-(top-edge)*j/18:j===19?edge-.012:edge-.012-(edge-hem-.012)*(j-19)/29;
    const z=depth(x,y);
    // Blend the outside into the jacket at the armholes and waist.
    const width=Math.min(.258,.16+Math.max(0,y-1.14)*.55,.16+Math.max(0,1.55-y)*1.22);
    const edgeFade=Math.max(0,Math.min(1,(width-Math.abs(x))/.042));
    // Tuck side vertices inside the torso as well as fading their depth.
    const cut=Math.min(.23,.149+Math.max(0,y-1.14)*.39,.152+Math.max(0,1.55-y)*1.18);
    const seam=Math.min(1,Math.max(0,(y-hem)/.03));
    // Blend into the curved neck instead of leaving a flat edge across the collarbone.
    const neckRadius=.084+(1.55-y)*.86;
    const collar=.94*Math.sqrt(Math.max(.0001,neckRadius**2-x*x))-.003;
    const intoNeck=T.MathUtils.smoothstep(y,1.473,1.55)*(1-T.MathUtils.smoothstep(Math.abs(x),.06,.112));
    const front=T.MathUtils.lerp(z,collar,intoNeck);
    pos.setXYZ(j*81+i,Math.sign(x)*Math.min(cut,Math.abs(x)),y,front*edgeFade*seam);
  }
  const bands=[[],[],[]];
  for(let j=0;j<48;j++)for(let i=0;i<80;i++){
    const start=(j*80+i)*6;
    const m=j>18||i<16||i>=64?0:j===18?2:1;
    bands[m].push(...cloth.index.array.subarray(start,start+6));
  }
  cloth.setIndex(bands.flat());
  let start=0;
  bands.forEach((indices,i)=>{
    cloth.addGroup(start,indices.length,i);
    start+=indices.length;
  });
  cloth.computeVertexNormals();
  part(g,cloth,[fabric,skin,kind==="chrome"?silver:ink],0,0,0).name="neckline";
  // Structured seams and a small zipper pull on the low-cut leather tops.
  if(["leather","studs","club","brocade","bar","race","chrome"].includes(kind)){
    const metal=["leather","studs","chrome"].includes(kind)?silver:gold;
    const bottom=p.cropped?1.188:1.122;
    for(const s of sides){
      let prev;
      for(let j=0;j<=17;j++){
        const t=j/17;
        const x=s*(.015+.166*t),y=1.208+.071*t*t;
        const point=at(x,y,.008);
        if(prev)line(g,ink,prev,point,.005);
        prev=point;
      }
      for(let j=0;j<5;j++){
        const y=bottom+j*(neckline(0)-bottom)/5;
        ball(g,metal,...at(s*.014,y,.009),.006,.006,.004);
      }
    }
    part(g,geo.hoop,metal,...at(0,neckline(0)-.015,.027),.016,.02,.015);
  }
  if(!["studs","chrome","bar","club","brocade","denim"].includes(kind)){
    for(const s of sides){
      const panel = new T.PlaneGeometry(1,1,18,32);
      const points=panel.attributes.position;
      for(let i=0;i<points.count;i++){
        const u=points.getX(i)+.5,t=points.getY(i)+.5;
        const x=s*(.106+.056*t)+(u-.5)*.069,y=1.177+.316*t-.021*(u-.5)*s;
        points.setXYZ(i,x,y,depth(x,y)+.014);
      }
      // Follow the lapel with a narrow rolled edge instead of a straight floating bar.
      let prev;
      for(let j=0;j<=18;j++){
        const t=j/18;
        const point=at(s*(.072+.056*t),1.177+.316*t,.018);
        if(prev)line(g,kind==="leather"?silver:ink,prev,point,.0038);
        prev=point;
      }
      panel.computeVertexNormals();
      part(g,panel,kind==="corner"?ivory:coat,0,0,0);
      if(["match","leather","race","pearls"].includes(kind)){
        const fastener=kind==="match"?gold:silver;
        for(const t of [.23,.54,.84]){
          const x=s*(.106+.056*t),y=1.177+.316*t;
          ball(g,fastener,...at(x,y,.019),.009,.009,.005);
        }
      }
    }
  }
  if(kind==="taxi"){
    for(const s of sides)for(let j=0;j<5;j++)for(let row=0;row<2;row++){
      const x=s*(.089+j*.024),y=1.304+row*.024;
      box(g,(j+row)%2?ivory:ink,...at(x,y,.017),.03,.025,.018).rotation.y=s*(.13+j*.186);
    }
  }
  if(kind==="pearls"){
    for(let i=-6;i<=6;i++){
      const a=i*pi/12;
      ball(g,ivory,...at(.11*Math.sin(a),1.51-.072*Math.cos(a),.017),.018,.018,.018);
    }
  }else if(!["electric","brocade","bar"].includes(kind)){
    const metal=["studs","chrome","match","corner"].includes(kind)?silver:gold;
    for(const s of sides){
      let prev=[s*.085,1.538,.063];
      for(let j=1;j<=8;j++){
        const a=j*pi/16, next=at(s*.085*Math.cos(a),1.531-.108*Math.sin(a),.019+.029*Math.sin(a)**6);
        line(g,metal,prev,next,.006);
        prev=next;
      }
    }
    if(kind==="taxi"||kind==="denim"){
      part(g,geo.hoop,gold,...at(0,1.414,.048),.017,.017,.017);
      line(g,gold,at(0,1.396,.059),at(0,1.346,.091),.007);
      line(g,gold,at(0,1.351,.088),at(.02,1.351,.064),.007);
    }else if(kind!=="corner"){
      ball(g,kind==="studs"?color("ff409e"):metal,...at(0,1.405,.039),.022,.026,.013);
    }
  }
  bindTailoring(g);
}

// Wrap a cutaway panel around the back. Open fronts keep leg motion visible.
function coatTail(g,mat,hem,spread,trim) {
  const panel=new T.PlaneGeometry(1,1,48,24);
  const pos=panel.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=pos.getY(i)+.5;
    const a=pi+pos.getX(i)*(2*pi-2*(1.18-.61*t));
    const width=.24*t+spread*(1-t);
    const flare=1+.032*Math.sin(11*a+2*t)+.014*Math.cos(7*a-5*t);
    pos.setXYZ(i,width*Math.sin(a)*flare,
      hem+(1.124-hem)*t+(.034*Math.cos(3*a)+.11*Math.cos(a))*(1-t),
      (.19+.12*(1-t))*Math.cos(a)*flare-.062*(1-t));
  }
  panel.computeVertexNormals();
  mat.side=T.DoubleSide;
  part(g,panel,mat,0,0,0).name="coatTails";
  // Brass tabs on a cinched half belt.
  for(const side of sides)box(g,trim,.177*side,.992,-.154,.047,.037,.027).rotation.y=-side*.54;
}

function wardrobe(g,p,coat,shirt,skin) {
  const kind=p.outfit;
  const open=["biker","pinstripe","patches","waistcoat","plaid","hoodie","silk","leather","leopard","match","denim","race","fur","taxi","corner","electric","pearls"].includes(kind);
  if(p.female)tailoredFront(g,p,coat,shirt,skin);
  const waist=p.female?.159:.222*p.shape;
  const bare=["studs","match","denim","bar","chrome","club"].includes(kind);
  ball(g,bare?skin:coat,0,1.43,0,p.female?.279:.314,.101,.153);
  for(const s of sides){
    const slope=ball(g,bare?skin:coat,s*.158,1.473,-.022,p.female?.135:.163,p.female?.047:.062,.109);
    slope.rotation.z=-s*.118;
  }
  // Widen the base of the neck gradually into the trapezius.
  shaped(g,skin,[[.17,1.465],[.155,1.488],[.134,1.507],[.111,1.524],[.092,1.539],[.077,1.56],[.071,1.585],[.072,1.605],[.084,1.641],[.085,1.678]],.94);
  if(p.female){
    for(const s of sides){
      const clasp=kind==="chrome"?silver:gold;
      // Individually wrapped belt loops and pocket seams.
      box(g,boot,s*.114,.952,.164,.031,.101,.026).rotation.y=s*.37;
      ball(g,clasp,s*.114,.978,.178,.007,.007,.005);
      line(g,ink,[s*.11,1.018,.148],[s*.189,1.003,.089],.006);
    }
  }
  if(p.female){
    const mid=[[0,.943],[.254,.943],[.251,.955],[.235,.995],[.194,1.045],[.164,1.092],[waist,1.127],[.173,1.169]];
    if(p.cropped){
      shaped(g,skin,[...mid,[.175,1.187],[0,1.19]],.761);
      band(g,ink,0,1.163,0,.182,.141,.026);
      ball(g,color("773531"),0,1.048,.146,.006,.012,.004);
      if(["studs","leather","taxi"].includes(kind))ball(g,silver,0,1.026,.152,.009,.01,.005);
    }
    shaped(g,coat,[...(p.cropped?[[0,1.16],[.181,1.16]]:mid),[.199,1.22],[.222,1.284],[.237,1.35],[.251,1.42],[.24,1.454],[.211,1.471],[.149,1.49],[.079,1.505],[0,1.505]],.744);
  }else {
    shaped(g,coat,[[0,.924],[.218*p.shape,.924],[.228*p.shape,1.007],[waist,1.135],
      [.236+(p.shape-1)*.101,1.31],[.253,1.39],[.264,1.47],[.19,1.515],[.09,1.54],[0,1.54]],.74);
  }
  const belt=p.female?.275:.245*Math.max(.9,p.shape);
  band(g,boot,0,.953,0,belt,belt*.77,.085);
  box(g,kind==="studs"?silver:gold,0,.955,belt*.77,.102,.068,.018);
  box(g,ink,0,.955,belt*.77+.012,.069,.035,.011);
  box(g,kind==="studs"?silver:gold,.019,.955,belt*.77+.018,.043,.01,.013);
  if(!p.hosiery)box(g,ink,belt-.012,.905,-.012,.096,.168,.124);
  if(open && !p.female){
    const belly=Math.max(0,p.shape-1)*.167;
    shaped(g,shirt,[[0,1.001],[.103,1.001],[.089+belly,1.148],[.12,1.373],[.143,1.477],[.069,1.51],[0,1.51]],.69).position.z=.115+belly*.42;
    for(const s of sides){
      // Roll the lapel back from the opening. Step the outer seam in at the notch.
      const collar=new T.PlaneGeometry(1,1,9,40);
      const points=collar.attributes.position;
      for(let i=0;i<points.count;i++){
        const t=points.getY(i)+.5,u=.5+s*points.getX(i);
        const inner=.047+.082*t;
        const width=.021+.103*Math.sin(2.28*t)-.045*Math.exp(-(((t-.786)/.026)**2));
        const x=inner+u*width;
        const y=1.119+.389*t-.039*u*t;
        const z=.194-.09*u*u+.021*Math.sin(pi*u)-.052*Math.abs(t-.52);
        points.setXYZ(i,s*x,y,z);
      }
      collar.computeVertexNormals();
      part(g,collar,coat,0,0,0);
      line(g,kind==="biker"?silver:ink,[s*.055,1.024,.171],[s*.054,1.129,.174],.004);
      line(g,piping,[s*.13,1.51,.171],[s*.047,1.12,.171],.003);
      box(g,coat,s*.16,1.088,.117,.105,.143,.066);
      line(g,ink,[s*.106,1.14,.154],[s*.211,1.106,.149],.007);
      if(kind!=="silk")ball(g,silver,s*.157,1.419,.196,.015,.015,.011);
    }
  }
  if (["pinstripe","silk"].includes(kind)) {
    ball(g,skin,0,1.466,.104,.113,.075,.091);
  }
  if(kind==="electric"){
    const bolt=color("ffb600");
    box(g,ink,0,1.313,-.164,.199,.349,.047);
    for(const [x,y,z,k] of [[.163,1.342,.332,1],[0,1.313,-.193,1.71]]){
      line(g,bolt,[x+.027*k,y+.071*k,z],[x-.017*k,y,z],.016*k);
      line(g,bolt,[x-.033*k,y,z],[x+.034*k,y,z],.014*k);
      line(g,bolt,[x+.017*k,y,z],[x-.03*k,y-.087*k,z],.014*k);
    }
  }
  if(kind==="waistcoat"){
    box(g,ink,0,1.306,.214,.058,.355,.027);
    box(g,ink,0,1.47,.205,.075,.073,.036).rotation.z=pi/4;
  }
  if(kind==="vest" || kind==="silk"){
    for(const s of sides){
      box(g,boot,s*.208,1.335,.142,.071,.408,.069).rotation.z=-s*.16;
      box(g,silver,s*.212,1.37,.182,.072,.035,.014);
    }
    if(kind==="vest"){
      box(g,boot,0,1.245,.168,.412,.31,.088);
      for(const y of [1.17,1.245,1.32])box(g,color("42505b"),0,y,.217,.385,.044,.028);
    }
  }
  if(kind==="apron"||kind==="bar"){
    box(g,color(kind==="bar"?"463939":"a49371"),0,.872,.173,.405,.359,.044);
    band(g,boot,0,.983,0,.248,.199,.057);
    if(kind==="apron"){
      box(g,color("b7a47c"),0,1.182,.179,.329,.384,.046);
      for(const s of sides)line(g,boot,[s*.157,1.526,.054],[s*.124,1.35,.196],.022);
      box(g,ivory,-.134,.926,.211,.129,.34,.028).rotation.z=-.26;
    }
  }
  if(["fur","biker","silk","hoodie"].includes(kind)){
    const wool=kind==="biker"?"b59670":kind==="silk"?"8e6453":"b9a0a2";
    const pile=kind==="hoodie"?ink:color(wool);
    const heavy=kind==="fur"||kind==="silk";
    for(let i=0;i<=24;i++){
      const a=i/24*pi*1.514-.757*pi;
      const x=(heavy?.238:.192)*Math.sin(a),z=-.155*Math.cos(a);
      const y=1.484+.054*Math.cos(a);
      const r=heavy?.112:kind==="hoodie"?.099:.082;
      ball(g,pile,x,y,z,r,r*.864,r);
      if(kind!=="hoodie")for(let j=0;j<4;j++){
        const size=r*(.62+.25*Math.cos(7*i+3*j));
        const b=a+j*.05;
        const tuft=ball(g,j===0 && i%3===0?ivory:pile,x+r*.84*Math.sin(b),y+r*(.28-j*.215),z-r*.85*Math.cos(b),size*.42,size*.91,size*.43);
        tuft.rotation.set(.54*Math.cos(a),0,.59*Math.sin(a));
      }
    }
  }
  if(["fur","silk","pinstripe","waistcoat","pearls"].includes(kind))
    coatTail(g,kind==="fur"?cloth("b99866"):coat,kind==="fur"?.285:kind==="waistcoat"?.445:.574,.343,gold);
  if(kind==="patches"||kind==="race"||kind==="hoodie"){
    box(g,ivory,-.147,1.35,.21,.132,.062,.013).rotation.z=.1;
    box(g,ink,-.147,1.352,.221,.092,.012,.007);
    box(g,color("cb2e20"),.158,1.263,.208,.079,.053,.015);
    box(g,ivory,.009,1.298,-.191,.231,.202,.022).rotation.z=.2;
    ball(g,ink,.009,1.312,-.211,.071,.063,.02);
    for(const s of sides)ball(g,ivory,s*.026,1.312,-.229,.012,.021,.008);
  }
  if(kind==="brocade"){
    band(g,coat,0,1.556,0,.11,.108,.076);
    band(g,gold,0,1.59,0,.114,.109,.012);
    line(g,gold,[-.035,1.518,.106],[.164,1.34,.153],.012);
    for(let i=0;i<3;i++)box(g,gold,.098,1.326-i*.061,.167,.114,.015,.019);
  }
  if(kind==="club"||kind==="studs"||kind==="chrome"||kind==="leopard"){
    shaped(g,ink,[[.081,1.552],[.086,1.554],[.079,1.57],[.074,1.571]],.97);
    ball(g,kind==="club"?gold:silver,0,1.559,.082,.009,.01,.005);
  }
  if(!p.female && ["biker","plaid","patches","silk"].includes(kind)){
    for(const s of sides) {
      line(g,gold,[s*.105,1.536,.051],[s*.081,1.475,.198],.005);
      line(g,gold,[s*.081,1.475,.198],[0,1.359,.225],.005);
    }
    ball(g,gold,0,1.34,.223,.021,.025,.007);
  }
}

function limbDetails(upper,lower,p,side,coat,skin) {
  const outfit=p.outfit;
  const bare=["studs","match","denim","bar","chrome","club"].includes(outfit);
  const rolled=["brocade","waistcoat","apron","plaid","vest"].includes(outfit);
  const material = bare?skin:outfit==="waistcoat"||outfit==="vest"?cloth(p.shirt):coat;
  const bulk=p.arm;
  const sleeve=shaped(upper,material,[[0,-.319],[.046,-.313],[.074,-.291],[.082,-.265],[.085,-.231],[.099,-.172],[.098,-.137],[.096,-.113],[.103,-.086],[.115,-.054],[.121,-.021],[.118,.007],[.109,.031],[.092,.051],[.065,.064],[.037,.07],[0,.072]],bare?.88:1.02);
  // Let the deltoid flow into the shoulder instead of sitting on top of it.
  const shoulder=sleeve.geometry.attributes.position;
  for(let i=0;i<shoulder.count;i++){
    const t=T.MathUtils.smoothstep(shoulder.getY(i),-.076,.071);
    shoulder.setX(i,shoulder.getX(i)-side*.042*t);
  }
  sleeve.geometry.computeVertexNormals();
  sleeve.scale.x=bulk;
  const cuff=shaped(lower,rolled||bare?skin:coat,[[0,-.26],[.064,-.254],[.069,-.151],[.087,-.069],[.087,-.008],[.064,.04],[0,.04]],1.04);
  cuff.scale.x=bulk;
  sleeve.scale.z*=p.female?.94*bulk+.09:.94*bulk+.04;
  cuff.scale.z=bulk*.87+.142;
  if(p.female){
    sleeve.rotation.z=-side*.048;
  }
  if(!bare){
    band(upper,rolled?material:boot,0,-.232,0,.096*bulk,.097*bulk,.052);
    if(!rolled) {
      band(lower,boot,0,-.217,0,.074*bulk,.078,.031);
      line(upper,boot,[side*.098*bulk,-.191,.02],[side*.11*bulk,-.028,.011],.007);
      if(["biker","leather","pinstripe","race"].includes(outfit)){
        box(upper,boot,-.044*side,.055,0,.131,.024,.091).rotation.z=side*-.16;
        ball(upper,silver,-side*.012,.069,.01,.012,.006,.012);
      }
    }
  }
  if(outfit==="race")band(upper,ivory,0,-.153,0,.105,.111,.037);
  if(["leather","electric","patches","biker","vest"].includes(outfit)){
    const trim=outfit==="biker"?ivory:color("ffac14");
    for(const y of [-.094,-.153]){
      const stripe=band(upper,trim,0,y,0,.109*bulk,.113*bulk,.033);
      stripe.rotation.z=.145*side;
    }
  }
  if(["denim","club","studs","match"].includes(outfit)){
    band(upper,boot,0,-.185,0,.102*bulk,.098*bulk,.042);
    band(upper,gold,0,-.198,0,.103*bulk,.099*bulk,.009);
    box(upper,gold,side*.1*bulk,-.182,0,.008,.026,.035);
  }
  if(outfit==="taxi" || outfit==="corner"){
    const trim=outfit==="taxi"?ink:ivory;
    for(const y of [-.142,-.193])band(upper,trim,0,y,0,.108*bulk,.112,.024);
    box(upper,trim,-side*.046,.052,0,.103,.019,.042);
  }
  if (["plaid","match","studs","apron"].includes(outfit)){
    // Trace the ink over the same tapered ellipse as the forearm.
    const tattoo=(point,count,mat=ink)=>{
      const curve=[];
      for(let i=0;i<=count;i++){
        const [angle,y]=point(i/count);
        const r=.087-.018*Math.min(1,Math.max(0,(-y-.069)/.082));
        curve.push(new T.Vector3(Math.sin(angle)*(r+.001),y,Math.cos(angle)*(r+.001)));
      }
      part(cuff,new T.TubeGeometry(new T.CatmullRomCurve3(curve),count,.004,6),mat,0,0,0);
    };
    tattoo(t=>[side*pi/2+Math.sin(t*pi*2)*.57,-.083+.054*Math.cos(t*pi*2)],32);
    tattoo(t=>[side*pi/2+.45-.87*t,-.025-.146*t],12);
    if (outfit==="plaid"||outfit==="apron"){
      const ink2=color("524446");
      tattoo(t=>[Math.cos(t*pi*2)*.51,-.092+.05*Math.sin(t*pi*2)],32,ink2);
      for (const dir of sides)tattoo(t=>[.37-.74*t,-.092+dir*(.034-.068*t)],16,ink2);
    }
  }
  band(lower,side===1?gold:boot,0,-.214,0,.076*bulk,.078*bulk,.036);
  // A compact palm with individual curled fingers around the weapon grip.
  const hand=group(lower,"hand"+(side>0?"R":"L"),0,-.289,.023);
  hand.scale.setScalar(p.female?.86:.95);
  ball(hand,skin,0,.009,0,.059,.073,.05);
  for(let j=0;j<4;j++){
    const y=.031-j*.022, l=.062-j*.002;
    const x=.031*side;
    ball(hand,skin,x,y,.036,.025,.015,.032);
    ball(hand,skin,.01*side,y,l,.031,.014,.015).rotation.z=-side*.12;
    ball(hand,skin,-.017*side,y,l-.008,.017,.013,.016);
  }
  ball(hand,skin,-side*.039,.023,.029,.021,.045,.021).rotation.x=-.48;
}
function sidearm(hand) {
  const gun=group(hand,"sidearm",0,-.306,.086);
  gun.rotation.x=1.54;
  box(gun,boot,0,.018,.083,.092,.088,.325);
  box(gun,color("8c939c",.55),0,.048,.086,.093,.033,.33);
  box(gun,ink,0,-.064,-.013,.069,.174,.098).rotation.x=-.19;
  line(gun,ink,[0,.015,.243],[0,.015,.269],.029);
  box(gun,silver,0,.075,.209,.02,.019,.023);
}

export async function createActor(p){
  const image=new Image();
  image.src="/portraits/"+p.portrait;
  await image.decode();
  const root=new T.Group();root.name=p.name;
  const body=group(root,"body");
  // Keep the existing metre-based joint heights and aim sockets. The old
  // rigs were nearly as broad as they were tall when seen from above.
  body.scale.set(.855,1,.88);
  const torso=group(body,"torso");
  torso.scale.set(p.build,1,p.depth);
  const skin=complexion(p.skin),coat=cloth(p.coat,p.outfit);
  const cargo=["plaid","patches","biker","electric","match","taxi"].includes(p.outfit);
  const trousers={plaid:"43506d",patches:"706748",vest:"706748",electric:"947354",match:"947354",
    denim:"384550",waistcoat:"615665",silk:"4e2d4d",pinstripe:"4e2d4d"};
  const pants=cloth(trousers[p.outfit]??"303140",p.hosiery||p.outfit==="race"?"leather":
    cargo?"denim":p.outfit==="waistcoat"?"pinstripe":p.outfit);
  const tights=p.hosiery?stocking(p.skin):null;
  pants.emissive.copy(pants.color).multiplyScalar(.17);
  const hips=ball(body,pants,0,.887,p.female?-.028:0,p.hip*(p.female?.257:.232),.121,p.hip*(p.female?.197:.162));
  hips.name="hips";
  wardrobe(torso,p,coat,cloth(p.shirt,p.outfit==="leopard"?"leopard":undefined),skin);
  const skull=group(body,"head",0,1.752,.01);
  skull.scale.set(p.female?.812:.861,.772,.815);
  head(skull,p,skin,image);
  hairdo(skull,p);
  const hairSwing=rigHair(skull,p);
  const legs=[], knees=[], ankles=[], arms=[], elbows=[];
  for(const side of sides){
    const suffix=side<0?"L":"R";
    const leg=group(body,"leg"+suffix,side*.111*p.hip,.942,0);legs.push(leg);
    leg.scale.x=p.leg;
    const knee=group(leg,"knee"+suffix,0,-.408,0);knees.push(knee);
    if(p.female){
      // Taper from hip to kneecap and offset the calf muscle behind the shin.
      const thigh=shaped(leg,tights??pants,[[0,-.46],[.061,-.434],[.078,-.395],[.082,-.355],[.089,-.307],[.112,-.228],[.127,-.153],[.133,-.085],[.126,-.037],[.11,.01],[.065,.04],[0,.04]],1.23);
      thigh.position.z=-.014;
      if(tights){
        // Straighten the diamond weave along the length of the stocking.
        const {position,uv}=thigh.geometry.attributes;
        for(let j=0;j<uv.count;j++)uv.setY(j,(position.getY(j)+.46)*2);
        shaped(leg,pants,[[.12,-.151],[.135,-.151],[.141,-.089],[.133,-.023],[.108,.017],[0,.026]],1.24).position.z=-.014;
        band(leg,boot,0,-.154,-.014,.137,.169,.028);
        if(side===-1 || p.outfit==="studs"){
          band(leg,ink,0,-.228,-.014,.12,.145,.035);
          box(leg,gold,side*.104,-.227,.049,.018,.04,.055).rotation.y=side*.32;
          line(leg,boot,[side*.114,-.229,.021],[side*.132,-.139,.021],.012);
        }
      }
      shaped(knee,pants,[[0,-.37],[.066,-.34],[.069,-.23],[.086,-.168],[.089,-.123],[.081,-.069],[.072,-.025],[.08,.019],[.061,.055],[0,.055]],1.13).position.z=-.012;
      if(tights){
        const top=shaped(leg,boot,[[0,-.464],[.073,-.429],[.089,-.394],[.092,-.36],[.094,-.312],[.089,-.31]],1.225);
        top.position.z=-.011;
        band(leg,ink,0,-.32,-.011,.098,.118,.028);
        band(leg,p.outfit==="chrome"?silver:gold,0,-.319,-.011,.099,.119,.009);
      }
    }else{
      shaped(leg,pants,[[0,-.456],[.085,-.407],[.093,-.315],[.115,-.16],[.113,-.042],[.09,.032],[0,.032]],1.07);
      shaped(knee,pants,[[0,-.369],[.075,-.348],[.089,-.19],[.088,-.035],[.076,.044],[0,.044]],1.08);
    }
    if(cargo || p.outfit==="vest"){
      box(leg,pants,side*.111,-.203,0,.062,.177,.157);
      box(leg,boot,side*.143,-.141,0,.019,.04,.161);
      box(leg,silver,side*.155,-.15,0,.012,.018,.032);
      band(leg,boot,0,-.275,0,.11,.127,.029);
      band(knee,boot,0,-.039,0,.099,.109,.04);
      box(knee,boot,0,-.008,.092,.146,.143,.046);
      box(knee,pants,0,-.008,.114,.113,.081,.025);
    }
    shaped(knee,boot,[[.091,-.39],[.086,-.31],[.083,-.271],[.093,-.224],[.096,-.194],[.067,-.19]],1.09);
    band(knee,ink,0,-.204,0,.098,.106,.025);
    const ankle=group(knee,"ankle"+suffix,0,-.408,0);ankles.push(ankle);
    const shoe=tights?.775:p.female?.84:.95;
    const sole=group(ankle,"boot"+suffix,0,.408,0);
    ball(sole,boot,0,-.399,.024,.095*shoe,.092,.14);
    ball(sole,boot,0,-.418,.126,.096*shoe,.065,.109);
    if(tights){
      box(sole,ink,0,-.48,.142,.18*shoe,.041,.155);
      box(sole,ink,0,-.455,-.061,.051,.102,.062).rotation.x=-.139;
      box(sole,gold,0,-.47,-.059,.053,.014,.065);
      box(sole,ink,0,-.436,.019,.133,.048,.184).rotation.x=.44;
    }else box(sole,ink,0,-.48,.056,.19*shoe,.046,.341);
    ball(sole,ink,0,-.48,.167,.089*shoe,.023,.075);
    box(sole,boot,0,-.39,.142,.13*shoe,.073,.122).rotation.x=.22;
    for(let i=0;i<4;i++)for(const s of sides){
      const y=-.341-i*.02,z=.156+i*.017;
      line(sole,boot,[s*.048,y,z],[-s*.048,y-.016,z+.016],.005);
      ball(sole,piping,s*.049,y,z,.006,.006,.005);
    }
    const arm=group(body,"arm"+suffix,side*(.252*p.build+.018),1.456,0); arms.push(arm);
    const lower=group(arm,"elbow"+suffix,0,-.266,0);
    elbows.push(lower);
    lower.rotation.x=p.staff?-.55:side===1?-.92:-.53;
    limbDetails(arm,lower,p,side,coat,skin);
    if(!p.staff&&side===1)sidearm(lower);
  }
  shadeCast(root);
  const moving=torso.getObjectByName("tailoring")?.children??[];
  const cycles=[];
  function pose(phase,walking) {
    const breath=Math.sin(phase-.15)+.11*Math.sin(2*phase+.45);
    const sway=Math.sin(phase-.2),stride=Math.cos(phase-.26);
    const glance=.08*Math.sin(phase-.54)+.044*Math.sin(2*phase+.21);
    const lean=walking?.029*sway:.012*Math.cos(phase+.38);
    const height=walking?hipLevel(phase):.942;
    body.position.set(walking?-.028*sway:.004*Math.sin(phase),height-.942,0);
    // Counter-rotate shoulders and hips, tipping about the waist.
    hips.rotation.set(0,walking?-.11*stride:0,walking?.049*sway:0);
    torso.rotation.set(0,walking?.129*stride:.03*breath,lean);
    torso.position.set(lean*1.08,walking?0:.0065*breath,0);
    skull.position.set(-.48*lean,1.752+torso.position.y+(walking?.006*Math.cos(2*phase-.81):0),.01);
    skull.rotation.set(walking?.033+.018*Math.sin(2*phase-.55):.012+.022*Math.cos(phase),
      walking?.048*Math.cos(phase-.72):glance,walking?-.019*sway:-.024*Math.sin(phase-.6));
    hairSwing.rotation.set(walking?.061*Math.cos(2*phase-.95):.017*Math.cos(phase-.45),
      walking?-.056*Math.cos(phase-.95):-.043*Math.sin(phase-1.1),
      walking?.081*Math.sin(phase-.77):.024*Math.sin(phase-1.28));
    for(let i=0;i<2;i++){
      const side=sides[i],swing=side*stride;
      const aim=!p.staff&&i===1;
      if(walking){
        const leg=footfall(phase/(2*pi)+i*.5,height);
        legs[i].rotation.set(leg.thigh,0,0);
        knees[i].rotation.x=leg.knee;
        ankles[i].rotation.x=leg.ankle;
      }else{
        legs[i].rotation.set(-.045+side*.043,side*.088,side*.072);
        knees[i].rotation.x=.089;
        ankles[i].rotation.x=-.044-side*.043;
      }
      const swingAngle=walking?(aim?.124:.335)*swing:.019*breath;
      arms[i].rotation.set((aim?-.52:-.12)-swingAngle,aim?-.29:0,side*(aim?-.145:.11)+lean*.55);
      elbows[i].rotation.x=(aim?-.92:-.53)-(walking?(aim?.056:.128)*side*Math.cos(phase-.61):.018*breath);
    }
    // Ground the lower of heel and toe on the support leg at every phase.
    body.updateWorldMatrix(true,true);
    const corners=ankles.flatMap(ankle=>[-.124,.236].map(z=>new T.Vector3(0,-.095,z).applyMatrix4(ankle.matrixWorld).y));
    body.position.y-=Math.min(...corners);
    const weights=cycles[+walking]?.[Math.round(phase*12/pi)%24];
    if(weights)for(const m of moving)m.morphTargetInfluences.splice(0,3,...weights);
  }
  // Sample the same rig for the GLB clips and the street frames.
  const clips=[true,false].map(walking=>{
    const nodes=[torso,hips,skull,hairSwing,...legs,...knees,...ankles,...arms,...elbows];
    const times=[],positions=[],breath=[],nod=[],angles=nodes.map(()=>[]);
    for(let i=0;i<=24;i++){
      times.push(i/24*(walking?1:3.6));
      pose(i*pi/12,walking); positions.push(...body.position.toArray());
      breath.push(...torso.position.toArray());nod.push(...skull.position.toArray());
      nodes.forEach((node,n)=>angles[n].push(...node.quaternion.toArray()));
    }
    const tracks=[new T.VectorKeyframeTrack("body.position",times,positions)];
    tracks.push(new T.VectorKeyframeTrack("torso.position",times,breath),new T.VectorKeyframeTrack("head.position",times,nod));
    nodes.forEach((node,i)=>tracks.push(new T.QuaternionKeyframeTrack(node.name+".quaternion",times,angles[i])));
    if(moving.length){
      const cycle=cycles[+walking]=movement(positions,times,walking,p.outfit);
      for(const m of moving)tracks.push(new T.NumberKeyframeTrack(m.name+".morphTargetInfluences",times,cycle.flat()));
    }
    return new T.AnimationClip(walking?"Street walk":"Armed idle",times.at(-1),tracks);
  });
  pose(0,false);
  return {root,pose,clips,image};
}
