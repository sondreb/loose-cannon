import { footfall, hipLevel } from "./locomotion.js";
import { shadeCast } from "./cast-occlusion.js";
import { cloth, complexion, stocking } from "./cast-materials.js";
import { bindTailoring, movement } from "./garment-motion.js";
import { comb, rigHair } from "./combed-hair.js";
import { sculptFace } from "./face-rig.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Identity, inks, cut, jacket, lining, trade, proportions and painted landmarks.
// The six measures are shoulders, waist / bodice, depth, sleeve, leg, stance.
// Portrait coordinates are local pixels before the three-pixel atlas gutter:
// left pupil, right pupil, eye line, nose x/y, mouth y and chin y.
const cast = [
  ["goon-m-01","965939","211814","bald","593824","242022","Shearling",[1.34,1.18,1.27,1.29,1.22,1.24],[146,219,103,182,129,159,257]],
  ["goon-m-02","cc8860","181617","punk","a83c2b","242327","Speedway",[.91,.88,.89,.89,1,.96],[156,229,119,193,149,177,231]],
  ["goon-m-03","a66944","221e1b","crop","39363a","1d1c1a","Fixer",[1,.97,1,1.07,1.03,.98],[148,220,131,184,173,199,260]],
  ["goon-m-04","c18461","c5b6a5","slick","383337","f6dcc1","Financier",[1.08,1.02,1.08,1,1.04,1.06],[143,222,126,185,159,193,259]],
  ["goon-m-05","b57b55","30251c","crop","473a32","292321","Veteran",[1.24,.85,1.19,1.39,1.17,1.11],[151,226,97,190,130,160,218]],
  ["goon-m-06","d5936f","181318","slick","e7d3b6","221c1a","Ivory",[1.01,.83,.95,.92,.9,.94],[153,225,95,190,121,150,207]],
  ["goon-m-07","854929","181417","bald","413434","f5dcbf","Kingpin",[1.27,1.24,1.34,1.23,1.25,1.26],[146,218,85,185,111,143,232]],
  ["goon-m-08","b77750","241c1b","waves","dfccb3","3c3838","Tech",[.96,.93,.96,.88,1.06,.99],[151,218,96,185,122,149,207]],
  ["goon-f-01","ce855c","1b1414","tail","282323","241e21","Driver",[.94,.98,.98,.94,.99,1.04],[148,209,133,181,170,197,235]],
  ["goon-f-02","c57a54","903a1d","waves","872923","752222","Brawler",[1.05,1.05,1.05,1.03,1.12,1.12],[128,189,116,162,143,169,211]],
  ["goon-f-03","d59574","55334e","bob","423940","211c22","Hacker",[.91,.93,.94,1.02,1.08,1.03],[135,198,117,168,146,169,214]],
  ["goon-f-04","e1a27d","e9b565","curls","c19a6e","211b1c","Trench",[.98,1.1,1.05,.94,1,1.08],[132,197,107,166,132,157,204]],
  ["goon-f-05","d9956d","20171a","curls","852421","912c2b","Rusty Nail",[.99,1.12,1.06,.81,1.06,1.14],[134,201,108,169,134,161,207]],
  ["goon-f-06","88472d","201615","bald","29252a","201d20","Enforcer",[1.23,.96,1.14,1.28,1.21,1.12],[128,198,81,165,103,130,181]],
  ["goon-f-07","e3a583","161418","bob","201d24","1a1820","Socialite",[.92,1.11,1.03,.9,.95,1.02],[129,194,99,164,125,152,197]],
  ["goon-f-08","c88357","42271b","long","493027","211d1d","Gunslinger",[.98,1.01,1,.89,1,1.03],[128,195,106,165,135,163,208]],
  ["goon-f-09","c6845c","211a1b","tail","353033","171416","Cabbie",[.96,.99,1.02,.94,1.09,1.12],[139,205,128,173,169,196,235]],
  ["goon-f-10","c77c58","87361d","braids","63332d","462e2d","Cutwoman",[1.06,.96,1.06,1,.99,1.08],[129,197,127,165,170,197,235]],
  ["goon-f-11","9d5b3d","211716","braids","393336","252025","Street boss",[1.1,1.02,1.07,1.02,1.15,1.17],[138,207,127,172,166,193,235]],
  ["goon-f-12","d99b72","f4e4ce","bob","2e292a","14141a","Specialist",[.97,1.05,1,.98,.99,1.01],[136,201,122,170,151,179,222]],
  ["vince","c48762","1d1514","quiff","f0dcc2","392727","Barman",[1.07,.95,1,.96,1,1.01],[156,230,135,193,181,209,265],"bartender-male"],
  ["venus","d68a66","201418","curls","9a2927","79191e","Hostess",[.97,1.14,1.07,.79,1.08,1.11],[149,215,109,184,136,165,213],"bartender-female"],
  ["kate","c3805d","181217","knot","272327","bc8336","Armourer",[.94,.99,.96,.83,1.03,1.02],[137,201,133,171,175,203,246],"bartender-female-2"],
  ["rita","d49b72","d9a649","rolls","a97d55","352224","Broker",[1.01,1.03,1.05,.92,1,1.05],[133,195,116,167,145,174,221],"club-female-2"],
  ["gambler","b47753","584438","waves","763b33","472724","Gambler",[.98,.95,1,.88,.97,.99],[151,228,125,190,156,187,241],"gambler"],
  ["specialist","d18b66","171518","knot","2b282d","eaa120","Infiltrator",[.93,.81,.92,.82,.9,.9],[156,231,152,195,202,230,276],"specialist"],
  ["fighter","b27250","191717","crop","221f22","28211e","Fighter",[1.3,.95,1.22,1.45,1.22,1.16],[146,224,92,184,117,151,220],"fighter"],
];
export const profiles = cast.map(([name,skin,hair,cut,coat,shirt,outfit,shapeData,marks,file]) => {
  const [build,shape,depth,arm,leg,hip]=shapeData;
  const female=name.startsWith("goon-f") || ["kate","venus","rita"].includes(name);
  const [left,right,eye,x,nose,lip,chin]=marks.map(n=>(n-3)*206/(female?308:356));
  return {
    name, skin, hair, cut, coat, shirt, outfit, build, shape, depth, arm, leg, hip, female,
    landmarks:[left,eye,right,eye,x,chin], nose, lip,
    staff: !!file, portrait: (file || "crew/" + name) + ".jpg",
    cropped: ["Driver","Brawler","Enforcer","Gunslinger","Street boss","Cutwoman"].includes(outfit),
    hosiery: ["Driver","Trench","Rusty Nail","Hostess","Socialite","Broker","Gunslinger"].includes(outfit),
    bare: ["Brawler","Enforcer","Rusty Nail","Hostess","Cutwoman","Street boss","Veteran","Fighter"].includes(outfit),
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
    if (profile.outfit==="Broker") {
      ball(g,ivory,s*(radius+.015),-.057,.012,.022,.022,.022);
    } else if (profile.female || profile.cut==="knot" || profile.outfit==="Kingpin") {
      part(g,geo.hoop,profile.cut==="hawk"?silver:gold,s*(radius+.014),-.08,.018,.024,.033,.021);
    }
  }
}

function hairdo(g,p) {
  const {cut,outfit}=p;
  const hair=color(p.hair,.03);
  const locks=comb(p);
  if(locks)g.add(locks);
  if(!["bald","crop","punk","knot"].includes(cut)) {
    ball(g,hair,0,.046,-.057,.171,.193,.159);
    ball(g,hair,0,.166,-.008,.145,.063,.119);
  }
  if(cut==="knot" || cut==="rolls"){
    ball(g,hair,.025,.21,-.147,.09,.082,.09);
    band(g,gold,.018,.194,-.109,.063,.061,.016);
    if(cut==="knot")line(g,gold,[-.18,.225,-.15],[.128,.18,-.128],.008);
  }
  if(cut==="braids"){
    ball(g,hair,0,.078,-.025,.172,.157,.179);
    for(let i=-5;i<=5;i++){
      const a=i*.265;
      const x=.168*Math.sin(a), y=.196*Math.cos(a);
      const path=new T.CatmullRomCurve3([[x*.82,y*.68,.125],[x,y,.01],[x,y*.62,-.156],[x*1.09,-.09,-.171],[x*1.32,-.365,-.139]].map(v=>new T.Vector3(...v)));
      part(g,new T.TubeGeometry(path,24,.025,7),hair,0,0,0);
      if(i%2)band(g,gold,x*1.31,-.341,-.141,.026,.028,.018);
    }
  }
  if(outfit==="Brawler"){
    for(let j=0;j<6;j++)line(g,ink,[.155,.063-j*.008,-.024],[.139,.098-j*.008,.061],.003);
  }
  if(outfit==="Socialite"){
    for(let i=-9;i<=9;i++){
      const a=i*.118;
      ball(g,hair,.168*Math.sin(a),.137,.185*Math.cos(a)-.009,.024,.077,.021).rotation.x=-.23;
    }
  }
  if(outfit==="Cabbie"){
    band(g,color("972a1e"),0,.152,-.005,.182,.185,.06).rotation.z=-.18;
    for(const s of sides)ball(g,color("972a1e"),-.104+s*.042,.19,.124,.061,.031,.027).rotation.z=s*.48;
  }
  if(outfit==="Hostess"){
    for(let j=0;j<9;j++){
      const a=j*2*pi/9;
      ball(g,color(j%2?"aa2415":"771914"),-.177+.044*Math.cos(a),.126+.044*Math.sin(a),.163,.029,.031,.033);
    }
    ball(g,gold,-.177,.126,.186,.024,.024,.023);
  }
  if(["Shearling","Financier","Kingpin"].includes(outfit)){
    for(let i=-12;i<=12;i++){
      const a=i*.112;
      const y=-.177+.109*a*a;
      ball(g,hair,.135*Math.sin(a),y,.14*Math.cos(a)+.018,.026,.033+.018*Math.abs(a),.024).rotation.z=-a*.4;
    }
  }
  if(outfit==="Fixer"){
    const hood=cloth(p.coat);
    // Open hood, a rolled edge, and the yellow peak below it.
    const geo=new T.PlaneGeometry(1,1,44,24);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const t=.5+pos.getY(i),a=pos.getX(i)*pi;
      const edge=Math.cos(a);
      const r=.238-.044*t+.012*Math.sin(7*a);
      pos.setXYZ(i,r*Math.sin(a),-.293+t*(.342+.214*edge),.159-.41*(1-t)*edge);
    }
    geo.computeVertexNormals();hood.side=T.DoubleSide;
    part(g,geo,hood,0,0,0);
    ball(g,hood,0,.004,-.072,.216,.253,.193);
    for(let i=-15;i<15;i++){
      const edge=a=>[.195*Math.sin(a),.05+.209*Math.cos(a),.16];
      line(g,boot,edge(i*pi/30),edge((i+1)*pi/30),.014);
    }
    for(const side of sides)ball(g,hood,side*.183,-.085,-.015,.064,.226,.171);
    ball(g,ink,0,.118,.071,.172,.113,.177);
    ball(g,color("faaa0f"),0,.082,.2,.178,.021,.116);
  }
  const goggles=outfit==="Driver", specs=outfit==="Hacker";
  if(goggles || specs || ["Financier","Kingpin","Specialist","Armourer","Infiltrator"].includes(outfit)){
    const frame=specs?ink:gold;
    const lens=specs?null:color(["Financier","Driver"].includes(outfit)?"211911":"a75704",.46);
    const y=goggles?.154:.011,z=goggles?.171:.164;
    for(const side of sides){
      const mount=group(g,"lens"+(side<0?"L":"R"),side*.075,y,z);
      mount.rotation.y=side*.31;
      if(lens)ball(mount,lens,0,0,0,.072,.038,.017);
      part(mount,geo.hoop,frame,0,0,.006,.072,.038,.031);
      line(mount,frame,[side*.069,0,0],[side*.125,.02,-.165],.006);
      if(lens)line(mount,ivory,[-.041,.013,.017],[-.021,.025,.017],.002);
    }
    line(g,frame,[-.018,y+.008,z+.022],[.018,y+.008,z+.022],.007);
  }
}

// Cut the top and neckline from a single curved front so the seams stay flush
// as the torso turns. The lapels, chains and pins follow the same surface.
function tailoredFront(torso,p,coat,shirt,skin) {
  const g=group(torso,"tailoring");
  const kind=p.outfit;
  const scoop=["Brawler","Cutwoman","Enforcer","Street boss"].includes(kind);
  const fabric=p.bare || kind==="Socialite"?coat:shirt;
  const drop=["Driver","Rusty Nail","Hostess","Trench","Socialite","Gunslinger"].includes(kind)?.038:0;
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
  part(g,cloth,[fabric,skin,kind==="Specialist"?silver:ink],0,0,0).name="neckline";
  // Structured seams and a small zipper pull on the low-cut leather tops.
  if(["Driver","Brawler","Rusty Nail","Hostess","Gunslinger","Trench","Socialite"].includes(kind)){
    const metal=["Driver","Brawler"].includes(kind)?silver:gold;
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
  if(!p.bare && kind!=="Socialite"){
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
        if(prev)line(g,kind==="Driver"?silver:ink,prev,point,.0038);
        prev=point;
      }
      panel.computeVertexNormals();
      part(g,panel,kind==="Broker"?ivory:coat,0,0,0);
      if(["Trench","Driver","Gunslinger","Broker"].includes(kind)){
        const fastener=kind==="Trench"?gold:silver;
        for(const t of [.23,.54,.84]){
          const x=s*(.106+.056*t),y=1.177+.316*t;
          ball(g,fastener,...at(x,y,.019),.009,.009,.005);
        }
      }
    }
  }
  if(kind==="Broker"){
    for(let i=-6;i<=6;i++){
      const a=i*pi/12;
      ball(g,ivory,...at(.11*Math.sin(a),1.51-.072*Math.cos(a),.017),.018,.018,.018);
    }
  }else if(kind!=="Hacker"){
    const metal=["Brawler","Cutwoman","Driver","Street boss"].includes(kind)?silver:gold;
    for(const s of sides){
      let prev=[s*.085,1.538,.063];
      for(let j=1;j<=8;j++){
        const a=j*pi/16, next=at(s*.085*Math.cos(a),1.531-.108*Math.sin(a),.019+.029*Math.sin(a)**6);
        line(g,metal,prev,next,.006);
        prev=next;
      }
    }
    ball(g,metal,...at(0,1.405,.039),.019,.024,.012);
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
  const open=!p.bare && kind!=="Gambler" && kind!=="Barman";
  if(p.female)tailoredFront(g,p,coat,shirt,skin);
  const waist=p.female?.159:.205*p.shape;
  const bare=p.bare;
  ball(g,bare?skin:coat,0,1.43,0,p.female?.265:.29,.101,.153);
  for(const s of sides){
    const slope=ball(g,bare?skin:coat,s*.158,1.473,-.022,p.female?.135:.163,p.female?.047:.062,.109);
    slope.rotation.z=-s*.118;
  }
  // Widen the base of the neck gradually into the trapezius.
  shaped(g,skin,[[.17,1.465],[.155,1.488],[.134,1.507],[.111,1.524],[.092,1.539],[.077,1.56],[.071,1.585],[.072,1.605],[.084,1.641],[.085,1.678]],.94);
  if(p.female){
    for(const s of sides){
      const clasp=kind==="Specialist"?silver:gold;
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
      if(["Driver","Brawler","Street boss"].includes(kind))ball(g,silver,0,1.026,.152,.009,.01,.005);
    }
    shaped(g,coat,[...(p.cropped?[[0,1.16],[.181,1.16]]:mid),[.199,1.22],[.222,1.284],[.237,1.35],[.251,1.42],[.24,1.454],[.211,1.471],[.149,1.49],[.079,1.505],[0,1.505]],.744);
  }else {
    shaped(g,kind==="Veteran"?skin:coat,[[0,.924],[.218*p.shape,.924],[.228*p.shape,1.007],[waist,1.135],
      [.236+(p.shape-1)*.101,1.31],[.253,1.39],[.264,1.47],[.19,1.515],[.09,1.54],[0,1.54]],.74);
  }
  const belt=p.female?.275:.245*Math.max(.9,p.shape);
  band(g,boot,0,.953,0,belt,belt*.77,.085);
  box(g,kind==="Brawler"?silver:gold,0,.955,belt*.77,.102,.068,.018);
  box(g,ink,0,.955,belt*.77+.012,.069,.035,.011);
  box(g,kind==="Brawler"?silver:gold,.019,.955,belt*.77+.018,.043,.01,.013);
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
      line(g,kind==="Shearling"?silver:ink,[s*.055,1.024,.171],[s*.054,1.129,.174],.004);
      line(g,piping,[s*.13,1.51,.171],[s*.047,1.12,.171],.003);
      box(g,coat,s*.16,1.088,.117,.105,.143,.066);
      line(g,ink,[s*.106,1.14,.154],[s*.211,1.106,.149],.007);
      if(kind!=="Kingpin")ball(g,silver,s*.157,1.419,.196,.015,.015,.011);
    }
  }
  if(["Financier","Kingpin"].includes(kind)){
    const tie=color(kind==="Kingpin"?"f6a809":"812821");
    box(g,tie,0,1.289,.222,.064,.348,.029);
    box(g,tie,0,1.47,.207,.073,.073,.036).rotation.z=pi/4;
    for(let j=0;j<6;j++)line(g,ink,[-.027,1.151+j*.043,.238],[.026,1.183+j*.043,.238],.003);
  }
  if(["Veteran","Gambler","Barman"].includes(kind)){
    for(const s of sides){
      box(g,kind==="Veteran"?coat:boot,s*.181,1.301,.151,.062,.464,.055).rotation.z=-s*.116;
      for(const y of [1.19,1.37])box(g,silver,s*(.181+.116*(y-1.301)),y,.182,.065,.029,.009);
    }
    if(kind==="Veteran"){
      for(let j=0;j<4;j++)box(g,coat,(j-1.5)*.091,1.088,.186,.084,.161,.084);
    }
  }
  if(["Rusty Nail","Hostess","Barman"].includes(kind)){
    shaped(g,ink,[[.291,.678],[.292,.699],[.283,.87],[.264,.931]],.84);
    box(g,ivory,-.108,.84,.232,.134,.347,.026).rotation.z=-.084;
    for(const s of sides)line(g,boot,[-.11+s*.045,.99,.245],[-.094+s*.045,.678,.246],.003);
  }
  if(kind==="Hacker" || kind==="Tech"){
    for(const s of sides){
      const cup=group(g,"monitor"+(s<0?"L":"R"),s*.119,1.487,kind==="Hacker"?.235:.159);
      cup.rotation.y=s*.47;
      ball(cup,ink,0,0,0,.096,.096,.063);
      part(cup,geo.hoop,kind==="Tech"?gold:silver,0,0,.053,.069,.069,.039);
      ball(cup,kind==="Tech"?boot:color("504950"),0,0,.052,.056,.056,.021);
    }
    box(g,boot,-.169,1.06,.152,.105,.177,.038).rotation.z=-.13;
    for(let j=0;j<3;j++)box(g,j===1?color("bb3121"):ivory,-.168,1.103-j*.031,.175,.065,.011,.007);
  }
  if(["Socialite","Shearling","Kingpin"].includes(kind)){
    const pile=color(kind==="Shearling"?"cda679":kind==="Kingpin"?"a7825a":"dcc4a7");
    const heavy=kind!=="Shearling";
    for(let i=0;i<=30;i++){
      const a=i/30*pi*1.514-.757*pi;
      const x=(heavy?.251:.202)*Math.sin(a),z=-.166*Math.cos(a);
      const y=(kind==="Socialite"?1.399:1.507)+.063*Math.cos(a);
      const r=heavy?.119:.072;
      ball(g,pile,x,y,z,r,r*.864,r);
      for(let j=0;j<5;j++){
        const size=r*(.66+.29*Math.cos(7*i+3*j));
        const b=a+j*.05;
        const tuft=ball(g,j===0 && i%3===0?ivory:pile,x+r*(.83+.25*Math.sin(i))*Math.sin(b),y+r*(.54-j*.317),z-r*.93*Math.cos(b),size*.28,size*.88,size*.26);
        tuft.rotation.set(.54*Math.cos(a),0,.59*Math.sin(a));
      }
    }
  }
  const hems={Trench:.24,Broker:.4,Socialite:.19,Kingpin:.25,Financier:.49,Tech:.49,Fixer:.28,Specialist:.34,Infiltrator:.34,Armourer:.53,Ivory:.65};
  if(hems[kind])coatTail(g,coat,hems[kind],.354,gold);
  // Cut lapels for the raincoats. Catch the rim light along the turned back edge.
  if(["Trench","Broker","Tech","Gunslinger","Fixer","Kingpin"].includes(kind)){
    for(const s of sides){
      const blade=new T.PlaneGeometry(1,1,9,30);
      const points=blade.attributes.position;
      for(let j=0;j<points.count;j++){
        const t=points.getY(j)+.5,u=.5+s*points.getX(j);
        const span=.014+.126*t-.06*Math.exp(-(((t-.764)/.033)**2));
        const x=.159+.027*Math.sin(t*pi)+u*span;
        const z=.152+(p.female?.17:.054)*Math.sin(pi*t)-.084*u*u;
        points.setXYZ(j,s*x,1.031+t*.484-.064*u*t,z);
      }
      blade.computeVertexNormals();
      part(g,blade,coat,0,0,0);
      ball(g,gold,s*.206,1.4,p.female?.258:.174,.013,.012,.009);
    }
  }
  if(["Specialist","Infiltrator","Armourer","Speedway"].includes(kind)){
    const trim=kind==="Speedway"?ivory:color("f9ac16");
    band(g,coat,0,1.536,0,.121,.111,.076);
    band(g,trim,0,1.572,0,.124,.114,.009);
    for(const s of sides)line(g,trim,[s*.13,1.521,.099],[s*.062,1.153,.203],.007);
  }
  if(kind==="Street boss"||kind==="Cutwoman"){
    const tie=color("b22b21");
    band(g,tie,0,.987,0,.269,.214,.053);
    for(const s of sides)box(g,tie,-.153+s*.056,.804,.226,.067,.397,.024).rotation.z=s*.24;
  }
  if(kind==="Fixer"||kind==="Gunslinger"){
    line(g,boot,[-.206,1.508,.104],[.203,.955,.179],.036);
    box(g,boot,.246,.9,.054,.114,.197,.2);
    box(g,gold,.246,.91,.159,.05,.035,.009);
  }
  if(["Ivory","Shearling","Speedway","Fighter"].includes(kind)){
    for(const s of sides) {
      line(g,gold,[s*.105,1.536,.051],[s*.081,1.475,.198],.007);
      line(g,gold,[s*.081,1.475,.198],[0,1.359,.225],.007);
    }
    ball(g,gold,0,1.34,.223,.021,.025,.007);
  }
}

function limbDetails(upper,lower,p,side,coat,skin) {
  const outfit=p.outfit;
  const bare=p.bare;
  const rolled=["Gambler","Barman","Tech"].includes(outfit);
  const material=bare?skin:coat;
  const bulk=p.arm*.91;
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
      if(["Driver","Speedway","Financier","Trench"].includes(outfit)){
        box(upper,boot,-.044*side,.055,0,.131,.024,.091).rotation.z=side*-.16;
        ball(upper,silver,-side*.012,.069,.01,.012,.006,.012);
      }
    }
  }
  if(outfit==="Speedway")band(upper,ivory,0,-.153,0,.105,.111,.037);
  if(["Driver","Cabbie","Hacker","Specialist","Fixer","Infiltrator","Armourer","Speedway"].includes(outfit)){
    const trim=outfit==="Speedway"?ivory:color("ffac14");
    for(const y of [-.094,-.153]){
      const stripe=band(upper,trim,0,y,0,.109*bulk,.113*bulk,.033);
      stripe.rotation.z=.145*side;
    }
  }
  if(["Rusty Nail","Enforcer","Street boss","Hostess"].includes(outfit)){
    band(upper,boot,0,-.185,0,.102*bulk,.098*bulk,.042);
    band(upper,gold,0,-.198,0,.103*bulk,.099*bulk,.009);
    box(upper,gold,side*.1*bulk,-.182,0,.008,.026,.035);
  }
  if(outfit==="Fighter" || outfit==="Cutwoman" || (outfit==="Veteran" && side===-1)){
    const mech=outfit==="Veteran";
    for(let j=0;j<9;j++){
      const r=(.097-j*.002)*bulk;
      band(lower,mech?(j%3?boot:color("f8af19")):ivory,0,-.018-j*.027,0,r,r,.032).rotation.z=.08*Math.sin(j);
    }
  }
  if(["Brawler","Street boss","Veteran","Fighter","Cutwoman"].includes(outfit)){
    // Tattoo lines follow the upper arm and remain attached when it swings.
    for(let k=0;k<3;k++){
      const curve=[];
      for(let i=0;i<=54;i++){
        const t=i/54,a=t*4*pi+k*.51;
        const y=-.072-.075*k+.05*t*Math.sin(a);
        const r=y>-.1?.113:y>-.158?.101:.094;
        const angle=side*pi/2+.64*t*Math.cos(a);
        curve.push(new T.Vector3(Math.sin(angle)*r,y,.9*r*Math.cos(angle)));
      }
      part(sleeve,new T.TubeGeometry(new T.CatmullRomCurve3(curve),54,.005,5),ink,0,0,0);
    }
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
    if (outfit==="Brawler"||outfit==="Street boss"){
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
  const cargo=["Brawler","Enforcer","Hacker","Speedway","Street boss","Fighter","Veteran","Tech","Cabbie","Cutwoman"].includes(p.outfit);
  const trousers={Ivory:"dbc8af",Gambler:"514039",Veteran:"675341",Financier:"383538",Tech:"53463c"};
  const pants=cloth(trousers[p.outfit]??(cargo?"49403c":"28242a"),p.hosiery?"leather":cargo?"denim":"pinstripe");
  const tights=p.hosiery?stocking(p.skin):null;
  pants.emissive.copy(pants.color).multiplyScalar(.17);
  const hips=ball(body,pants,0,.887,p.female?-.028:0,p.hip*(p.female?.257:.232),.121,p.hip*(p.female?.197:.162));
  hips.name="hips";
  wardrobe(torso,p,coat,cloth(p.shirt,p.female?"leather":undefined),skin);
  const skull=group(body,"head",0,1.752,.01);
  skull.scale.set(p.female?.914:.912,.776,.831);
  head(skull,p,skin,image);
  hairdo(skull,p);
  const hairSwing=rigHair(skull,p);
  const legs=[], knees=[], ankles=[], arms=[], elbows=[];
  for(const side of sides){
    const suffix=side<0?"L":"R";
    const leg=group(body,"leg"+suffix,side*.111*p.hip,.942,0);legs.push(leg);
    leg.scale.x=p.leg*(cargo?1.07:1);
    const knee=group(leg,"knee"+suffix,0,-.408,0);knees.push(knee);
    if(p.female && !cargo){
      // Taper from hip to kneecap and offset the calf muscle behind the shin.
      const thigh=shaped(leg,tights??pants,[[0,-.46],[.061,-.434],[.078,-.395],[.082,-.355],[.089,-.307],[.112,-.228],[.127,-.153],[.133,-.085],[.126,-.037],[.11,.01],[.065,.04],[0,.04]],1.23);
      thigh.position.z=-.014;
      if(tights){
        // Straighten the diamond weave along the length of the stocking.
        const {position,uv}=thigh.geometry.attributes;
        for(let j=0;j<uv.count;j++)uv.setY(j,(position.getY(j)+.46)*2);
        shaped(leg,pants,[[.12,-.151],[.135,-.151],[.141,-.089],[.133,-.023],[.108,.017],[0,.026]],1.24).position.z=-.014;
        band(leg,boot,0,-.154,-.014,.137,.169,.028);
        if(side===-1 || p.outfit==="Driver"){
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
        band(leg,p.outfit==="Specialist"?silver:gold,0,-.319,-.011,.099,.119,.009);
      }
    }else{
      shaped(leg,pants,[[0,-.456],[.085,-.407],[.093,-.315],[.115,-.16],[.113,-.042],[.09,.032],[0,.032]],1.07);
      shaped(knee,pants,[[0,-.369],[.075,-.348],[.089,-.19],[.088,-.035],[.076,.044],[0,.044]],1.08);
    }
    if(cargo){
      // Loose pleated trousers narrow abruptly into the boot.
      shaped(knee,pants,[[.074,-.237],[.108,-.203],[.128,-.184],[.123,-.139],[.115,-.081],[.128,.008],[.116,.069],[.109,.103]],1.08);
      shaped(leg,pants,[[.11,-.415],[.131,-.358],[.129,-.29],[.118,-.201],[.139,-.086],[.12,-.003]],1.1);
      if(p.outfit==="Enforcer" || p.outfit==="Veteran"){
        for(const y of [-.106,-.169])band(leg,color("f5ad12"),0,y,0,.14,.159,.031).rotation.z=.31*side;
      }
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
