import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Landmarks measured on a 206-unit square. Eyes (left/right), then chin.
// The original painting supplies the albedo on the front of a shaped head.
const cast = [
  // Look, landmarks, skin, hair, hairstyle, jacket, shirt, build, wardrobe.
  ["goon-m-01",[102,54,132,60,114,119],"ae7052","251c1a","crop","202431","e7d6ab",1.1,"biker"],
  ["goon-m-02",[79,55,105,50,100,101],"ab735d","141321","pompadour","812963","1c151f",.95,"pinstripe"],
  ["goon-m-03",[102,64,129,64,112,116],"d39c7f","32272c","beanie","242a35","e4dcc9",.87,"patches"],
  ["goon-m-04",[108,69,135,72,119,127],"b27751","27201e","slick","352328","e8cca0",1.04,"waistcoat"],
  ["goon-m-05",[86,39,109,36,100,80],"d49354","312323","bald","a52c24","fff1c7",1.23,"plaid"],
  ["goon-m-06",[92,62,115,59,107,100],"c28c78","1b1726","punk","694196","211f29",.91,"hoodie"],
  ["goon-m-07",[90,70,125,70,108,127],"c17a5b","231920","quiff","b52988","532140",1.02,"silk"],
  ["goon-m-08",[82,69,110,68,97,119],"aa8675","121427","knot","1b2531","525975",1.15,"vest"],
  ["goon-f-01",[86,51,105,46,98,85],"ac674a","211526","waves","24202c","161218",.98,"leather"],
  ["goon-f-02",[118,46,139,51,126,87],"f3d4cc","d8e3f3","bob","a9c5db","808dba",.89,"chrome"],
  ["goon-f-03",[90,58,111,55,104,93],"e1a177","fbd780","sweep","ff2483","ee2380",.95,"leopard"],
  ["goon-f-04",[120,46,139,55,121,87],"84452f","201328","curls","20202b","fcf0df",1.03,"denim"],
  ["goon-f-05",[117,42,140,47,122,81],"ebc1ae","131527","bob","ae1528","bf2332",.88,"brocade"],
  ["goon-f-06",[88,47,115,41,108,89],"d79165","ba481b","curls","536579","9b2521",.97,"match"],
  ["goon-f-07",[92,48,114,45,110,83],"bd865b","211c1b","long","b42923","191720",.98,"race"],
  ["goon-f-08",[86,71,106,66,101,100],"e5ae94","f21b8d","hawk","28212f","1a141c",.93,"studs"],
  ["vince",[117,56,135,58,125,85],"af785d","423633","crop","c9ac80","e1c69c",1.15,"apron","bartender-male"],
  ["venus",[109,49,125,47,119,69],"ce877d","21152e","tail","191525","f43287",.91,"club","bartender-female"],
  ["kate",[105,46,122,46,114,66],"b57851","301719","tail","221b28","b85e35",.93,"bar","bartender-female-2"],
  ["rita",[114,63,135,71,121,107],"e8b3aa","e6dfed","sweep","342438","873caa",1,"fur","club-female-2"],
];
export const profiles = cast.map(([name,landmarks,skin,hair,cut,coat,shirt,build,outfit,file]) => ({
  name, landmarks, skin, hair, cut, coat, shirt, build, outfit,
  female: name.startsWith("goon-f") || !!file && name !== "vince",
  staff: !!file, portrait: (file || "crew/" + name) + ".jpg",
}));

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
    paint.emissive.copy(paint.color).multiplyScalar(.08);
    materials.set(id,paint);
  }
  return materials.get(id);
}
const ink = color("12121c"), boot = color("242432",.24), gold = color("ffc04c",.52),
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
  const mesh = new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24);
  return part(parent,mesh,mat,0,0,0,1,1,depth);
}

// One continuous surface from jaw to skull. A shallow nasal bridge, cheekbones,
// eye sockets and lips give the painted features volume from the other seven views.
function head(g, profile, skin, image) {
  const [x1,y1,x2,y2,cx,cy] = profile.landmarks;
  const mid=(x1+x2)/2, eye=(y1+y2)/2;
  const jaw=profile.female ? .81 : profile.build;
  const radius=.163*(profile.female?.94:1);
  // In a three-quarter portrait one temple is already at the edge of the
  // painting. Avoid wrapping the scenery onto the back of the jaw.
  const bounds={
    "goon-m-01":[78,138], "goon-m-02":[73,119], "goon-m-03":[80,132], "goon-m-04":[83,139],
    "goon-m-05":[81,124], "goon-m-08":[73,130], "goon-f-01":[82,119], "goon-f-02":[104,142],
    "goon-f-03":[88,126], "goon-f-04":[105,140], "goon-f-05":[105,141], "goon-f-08":[84,125],
    vince:[105,140], venus:[106,135], kate:[96,125], rita:[100,138],
  }[profile.name];
  const rows=[[.003,.38,.07],[.055,.57,.056],[.19,.83,.028],[.34,.97,.009],[.55,1,0],[.72,.985,-.014],[.85,.89,-.019],[.93,.69,-.021],[.98,.4,-.018],[1,.01,-.018]];
  const surface=new T.PlaneGeometry(1,1,56,36);
  const pos=surface.attributes.position, uv=surface.attributes.uv;
  const tint=[];
  const bump=(x,y,w,h)=>Math.exp(-((x/w)**2+(y/h)**2));
  for(let i=0;i<pos.count;i++){
    const a=pos.getX(i)*2*pi,t=pos.getY(i)+.5;
    const j=Math.max(1,rows.findIndex(r=>r[0]>=t)), l=rows[j-1],r=rows[j];
    const u=Math.max(0,(t-l[0])/(r[0]-l[0]));
    const width=l[1]+u*(r[1]-l[1]), shift=l[2]+u*(r[2]-l[2]);
    const x=Math.sin(a)*radius*width*(1+(jaw-1)*Math.max(0,1-t*2));
    const relief=.037*bump(x,t-.36,.031,.07)+.022*bump(x,t-.44,.021,.14)
      +.014*bump(x,t-.225,.052,.058)-.006*bump(Math.abs(x)-.066,t-.52,.044,.06)
      +.009*bump(Math.abs(x)-.078,t-.385,.042,.07);
    pos.setXYZ(i,x,(t-.5)*.43,shift+.165*width*Math.cos(a)+relief*Math.max(0,Math.cos(a)));
    const temple = Math.tanh(x/.133)*1.13;
    const sx = mid+(cx-mid)*Math.min(1,(.52-t)*1.85)+temple*(x2-x1);
    const sy = eye+(.52-t)*(cy-eye)/.52+temple*(y2-y1);
    uv.setXY(i,sx/206,1-sy/206);
    const side=bounds?Math.max(0,Math.min(sx-bounds[0],bounds[1]-sx)/(x2-x1)*4):1;
    const edge=Math.min(side,1,Math.max(0,(1.31-Math.abs(a))*2.4),Math.max(0,(.87-t)*6),t*12);
    tint.push(1,1,1,edge);
  }
  surface.computeVertexNormals();
  const base=part(g,surface,skin,0,0,0);
  base.name="sculpt";
  const painted=surface.clone();
  painted.setAttribute("color",new T.Float32BufferAttribute(tint,4));
  const texture=new T.Texture(image);
  texture.userData.mimeType="image/jpeg";
  texture.colorSpace=T.SRGBColorSpace; texture.needsUpdate=true;
  const face = new T.MeshStandardMaterial({map:texture,vertexColors:true,transparent:true,roughness:.95,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const features=part(g,painted,face,0,0,0,1.003,1.003,1.003);
  features.name="portrait";features.castShadow=false;
  for (const s of sides) {
    ball(g,skin,s*radius*.984,-.014,-.009,.029,.05,.024);
    if (profile.female || profile.cut==="knot" || profile.cut==="bald") {
      part(g,geo.hoop,profile.cut==="hawk"?silver:gold,s*(radius+.014),-.08,.018,.024,.033,.021);
    }
  }
}

function hairdo(g,p,skin) {
  const {cut}=p;
  const hair=color(p.hair,.15);
  const shine=color(new T.Color("#"+p.hair).lerp(new T.Color("#bf9ecf"),.12).getHexString(),.18);
  const hairline=(x,y,z,w,h,d,tilt=0,mat=hair)=>{
    const lock=ball(g,mat,x,y,z,w,h,d); lock.rotation.z=tilt;
    return lock;
  };
  if (cut==="bald") {
    for(const s of sides) hairline(s*.152,.058,-.037,.015,.045,.057,0,color("754636"));
    return;
  }
  if (cut==="hawk" || cut==="knot") {
    hairline(0,.157,-.034,.098,.078,.151);
    if(cut==="hawk"){
      for(let i=0;i<13;i++){
        const a=i*.213-.48;
        line(g,i%3===0?color("ff6cc5"):hair,[0,.115*Math.cos(a),-.12*Math.sin(a)],
          [i%2?.045:-.06,.337*Math.cos(a),-.304*Math.sin(a)],.064,geo.cone);
      }
      hairline(-.089,.112,.127,.055,.141,.042,-.55);
    }else{
      hairline(.025,.243,-.133,.089,.085,.083);
      band(g,gold,.018,.205,-.109,.062,.061,.022);
      for(const s of sides)for(let i=0;i<3;i++)line(g,ink,[s*.167,.01+i*.019,.017],[s*.15,.05+i*.02,-.081],.005);
    }
    return;
  }
  if(cut==="beanie"){
    hairline(0,.13,-.028,.194,.169,.199,-.08);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      line(g,ink,[.19*Math.sin(a),.118,.19*Math.cos(a)-.027],[.131*Math.sin(a),.241,.131*Math.cos(a)-.027],.006);
    }
    band(g,ink,0,.091,-.011,.194,.187,.079).rotation.z=.04;
    box(g,ivory,-.087,.092,.158,.061,.034,.018).rotation.y=-.5;
    return;
  }
  const short = ["slick","crop","quiff","pompadour"].includes(cut);
  hairline(0,.035,-.108,.165,.184,.096);
  hairline(0,.143,-.04,.174,cut==="crop"?.082:.104,.185);
  if (short) {
    for(const s of sides) {
      const side=cut==="slick"?color("928178"):hair;
      hairline(s*.149,.074,-.026,.034,.086,.097,0,side);
    }
    if(cut!=="crop") {
      for(let i=-2;i<=2;i++) hairline(i*.044,.164-i*.009,.058,.076,.067,.122,.31,i===1 && cut==="slick"?shine:hair).rotation.x=-.36;
      if(cut!=="slick") hairline(-.103,.109,.139,.024,.079,.025,-.32);
    }
    return;
  }
  if(cut==="punk"){
    for(let i=0;i<15;i++){
      const a=i*2.4;
      line(g,i%4?hair:shine,[0,.135,0],[Math.cos(a)*.242,.19+.132*Math.sin(i*1.52),.214*Math.sin(a)],.071,geo.cone);
    }
    hairline(-.084,.094,.144,.051,.143,.036,-.56);
    return;
  }
  if(cut==="bob"){
    hairline(0,.04,-.105,.198,.218,.134);
    for(const s of sides) hairline(s*.153,.01,.008,.054,.196,.145,s*.05);
    for(let i=-3;i<=3;i++) hairline(i*.04,.14,.135,.037,.079,.034,i*.035,i===2?shine:hair);
    return;
  }
  if(cut==="tail") {
    hairline(0,.18,-.185,.11,.116,.103);
    hairline(.03,-.026,-.254,.092,.25,.069,-.16);
    hairline(-.088,.129,.105,.051,.127,.048,-.8);
    return;
  }
  const curls=cut==="curls" || cut==="waves";
  hairline(0,-.052,-.139,.186,.312,.098);
  for (const s of sides) {
    for (let i=0;i<5;i++) {
      const curl=Math.sin(i*2+s);
      hairline(s*(.151+i*.012+.013*curl),.124-i*.086,i>1?-.078:.002,
        curls?.083:.056,.126,.088,s*curl*.3,curls && i===1?shine:hair);
      if(curls)for(let k=0;k<3;k++){
        const x=s*(.169+i*.017+Math.sin(i*6+k)*.045);
        const wave=cut==="waves";
        hairline(x,.17-i*.103-k*.029,.078+Math.cos(k)*.039,.041,wave?.106:.056,.057,.5*curl,(i+k)%7===0?shine:hair);
      }
    }
  }
  hairline(-.074,.166,.094,.081,.149,.062,-.89);
  hairline(.082,.158,.077,.092,.121,.085,.65);
  if(cut==="sweep"){
    hairline(-.151,.012,.118,.058,.218,.06,-.32);
    hairline(-.197,-.218,.06,.072,.163,.081,.38);
    if(p.outfit==="leopard")box(g,color("ff267d"),.15,.105,.103,.089,.02,.02).rotation.z=.6;
  }
  if(cut==="waves"||cut==="long")hairline(.156,-.082,.078,.052,.21,.052,.15);
}

function wardrobe(g,p,coat,shirt,skin) {
  const kind=p.outfit;
  const open=["biker","pinstripe","patches","waistcoat","plaid","hoodie","silk","leather","leopard","match","denim","race","fur"].includes(kind);
  const tank=["chrome","studs","bar","club"].includes(kind);
  const waist=p.female?.169:.22;
  ball(g,coat,0,1.418,0,.314,.12,.168);
  ball(g,skin,0,1.562,0,.089,.115,.094);
  shaped(g,coat,[[0,.924],[.218,.924],[.228,1.007],[waist,1.135],[.236,1.31],[.253,1.39],[.264,1.47],[.19,1.515],[.09,1.54],[0,1.54]],.74);
  band(g,skin,0,1.56,.003,.091,.091,.183);
  band(g,boot,0,.953,0,.244,.184,.085);
  box(g,kind==="studs"?silver:gold,0,.955,.181,.092,.062,.018);
  box(g,ink,.229,.905,-.012,.106,.179,.124);
  if(open){
    shaped(g,shirt,[[0,1.001],[.103,1.001],[.089,1.148],[.12,1.373],[.143,1.477],[.069,1.51],[0,1.51]],.69).position.z=.115;
    for(const s of sides){
      const collar=box(g,kind==="leopard"?ink:coat,s*.141,1.346,.159,.119,.332,.069);
      collar.rotation.z=-s*.265;
      line(g,kind==="biker"||kind==="leather"?silver:ink,[s*.064,1.008,.161],[s*.1,1.226,.193],.009);
      line(g,piping,[s*.167,1.488,.178],[s*.099,1.22,.201],.005);
      box(g,coat,s*.16,1.088,.117,.105,.143,.066);
      line(g,ink,[s*.106,1.14,.154],[s*.211,1.106,.149],.007);
      if(kind!=="silk")ball(g,silver,s*.157,1.419,.196,.015,.015,.011);
    }
  }
  if (tank || ["pinstripe","silk","leather","fur","chrome"].includes(kind)) {
    ball(g,skin,0,1.466,.104,.113,.075,.091);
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
  if(kind==="pinstripe"||kind==="waistcoat"){
    for(const s of sides)for(let i=1;i<=3;i++){
      const x=i*.047*s;
      line(g,piping,[x,1.006,-.159+i*.009],[x*1.16,1.47,-.205+i*.015],.0045);
      line(g,kind==="pinstripe"?color("de7fd1"):piping,[s*.137+i*.021*s,1.23,.191],[s*.174+i*.021*s,1.465,.191],.004);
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
  if(kind==="fur"||kind==="hoodie"){
    for(let i=0;i<=12;i++){
      const a=i/12*pi*1.47-.735*pi;
      ball(g,kind==="hoodie"?ink:color(i%2?"746276":"63556d"),.244*Math.sin(a),1.478+.061*Math.cos(a),-.165*Math.cos(a),.095,.091,.097);
    }
  }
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
  if(kind==="club"||kind==="studs"||kind==="chrome")band(g,ink,0,1.563,0,.099,.099,.036);
  if(!["vest","apron","brocade","hoodie","bar"].includes(kind)){
    const metal=["studs","chrome","match"].includes(kind)?silver:gold;
    for(const s of sides) {
      line(g,metal,[s*.105,1.536,.051],[s*.081,1.475,.198],.011);
      line(g,metal,[s*.081,1.475,.198],[0,1.359,.225],.011);
    }
    if(kind==="denim"){
      box(g,gold,0,1.333,.222,.027,.125,.022);
      box(g,gold,0,1.357,.222,.081,.022,.023);
    }else{
      ball(g,kind==="studs"?color("ff409e"):metal,0,1.334,.22,.038,.043,.015);
    }
  }
}

function limbDetails(upper,lower,p,side,coat,skin) {
  const outfit=p.outfit;
  const bare=["studs","match","denim","bar","chrome","club"].includes(outfit);
  const rolled=["brocade","waistcoat","apron","plaid","vest"].includes(outfit);
  const material = bare?skin:outfit==="waistcoat"||outfit==="vest"?color(p.shirt):coat;
  const bulk=p.female?.84:Math.min(1.13,p.build);
  const sleeve=shaped(upper,material,[[0,-.319],[.075,-.296],[.086,-.26],[.1,-.16],[.094,-.107],[.116,-.052],[.113,.022],[.081,.072],[0,.089]],1.02);
  sleeve.scale.x=bulk;
  const cuff=shaped(lower,rolled||bare?skin:coat,[[0,-.26],[.064,-.254],[.069,-.151],[.087,-.069],[.087,-.008],[.064,.04],[0,.04]],1.04);
  cuff.scale.x=bulk;
  if(!bare){
    band(upper,rolled?material:boot,0,-.232,0,.096*bulk,.095,.052);
    if(!rolled) {
      for(const i of [-1,1]){
        band(lower,coat,0,-.077+i*.022,0,.088*bulk,.096,.022).rotation.z=side*i*.11;
      }
      line(upper,boot,[side*.098*bulk,-.191,.02],[side*.11*bulk,-.028,.011],.007);
      if(["biker","leather","pinstripe","race"].includes(outfit)){
        box(upper,boot,-.019*side,.07,0,.144,.027,.11).rotation.z=side*-.16;
        ball(upper,silver,0,.089,.01,.017,.009,.017);
      }
    }
  }
  if(outfit==="race")band(upper,ivory,0,-.153,0,.105,.111,.037);
  if(outfit==="plaid"){
    for(const y of [-.023,-.087,-.175]){
      const r=y===-.023?.116:.103;
      band(upper,color("451f25"),0,y,0,r*bulk,r*1.03,.026);
      band(upper,ivory,0,y-.019,0,r*bulk,r*1.04,.005);
    }
    for(const s of sides)line(upper,color("47151e"),[s*.05,-.016,.112],[s*.044,-.208,.089],.009);
  }
  if (outfit==="leopard") for(let i=0;i<15;i++){
    const a=i*2.4;
    ball(upper,ink,Math.cos(a)*.097,-.018*i,Math.sin(a)*.101,.023,.021,.017);
  }
  if (["plaid","match","studs","apron"].includes(outfit)){
    part(lower,geo.hoop,ink,side*.077,-.083,0,.046,.058,.03).rotation.y=pi/2;
    line(lower,ink,[side*.077,-.023,-.03],[side*.077,-.175,.026],.007);
    if (outfit==="plaid"||outfit==="apron"){
      const tattoo=color("524446");
      part(lower,geo.hoop,tattoo,0,-.092,.082,.04,.056,.031);
      for (const dir of sides) line(lower,tattoo,[-.03,-.092+dir*.035,.085],[.03,-.092-dir*.035,.085],.007);
    }
  }
  band(lower,side===1?gold:boot,0,-.214,0,.071,.073,.036);
  ball(lower,skin,0,-.291,.02,.073,.076,.066);
  ball(lower,skin,-side*.054,-.277,.048,.032,.051,.031);
  for(let i=0;i<3;i++)ball(lower,skin,side*.037,-.266-.025*i,.067,.033,.017,.028);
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
  const torso=group(body,"torso");
  torso.scale.set(p.build,1,1);
  const skin=color(p.skin),coat=color(p.coat,p.outfit==="chrome"?.46:.13);
  const pants=color(["pinstripe","silk"].includes(p.outfit)?"4e2d4d":p.outfit==="plaid"?"43506d":"303140");
  ball(body,pants,0,.903,0,.231,.121,.159);
  wardrobe(torso,p,coat,color(p.shirt),skin);
  const skull=group(body,"head",0,1.752,.01);
  head(skull,p,skin,image);
  hairdo(skull,p,skin);
  const legs=[], knees=[], arms=[];
  for(const side of sides){
    const suffix=side<0?"L":"R";
    const leg=group(body,"leg"+suffix,side*.111,.942,0);legs.push(leg);
    const knee=group(leg,"knee"+suffix,0,-.408,0);knees.push(knee);
    shaped(leg,pants,[[0,-.456],[.085,-.407],[.093,-.315],[.115,-.16],[.113,-.042],[.09,.032],[0,.032]],1.07);
    shaped(knee,pants,[[0,-.369],[.075,-.348],[.089,-.19],[.088,-.035],[.076,.044],[0,.044]],1.08);
    for (const i of [-1,1]) {
      band(leg,pants,0,-.355+i*.019,0,.093,.106,.021).rotation.z=i*.17;
      band(knee,pants,0,-.146+i*.022,0,.094,.1,.019).rotation.z=i*.15;
    }
    if(["vest","biker","plaid","match","patches"].includes(p.outfit)){
      box(leg,pants,side*.105,-.203,0,.054,.164,.146);
      box(leg,boot,side*.135,-.141,0,.019,.04,.157);
    }
    band(knee,boot,0,-.272,0,.095,.102,.154);
    box(knee,boot,0,-.401,.054,.183,.15,.305);
    ball(knee,boot,0,-.412,.15,.095,.07,.088);
    box(knee,ink,0,-.48,.056,.197,.046,.36);
    for(let i=0;i<3;i++)box(knee,piping,0,-.362-i*.021,.204,.103,.007,.013);
    const arm=group(body,"arm"+suffix,side*(.252*p.build+.018),1.456,0); arms.push(arm);
    const lower=group(arm,"elbow"+suffix,0,-.266,0);
    lower.rotation.x=p.staff?-.55:side===1?-.92:-.53;
    limbDetails(arm,lower,p,side,coat,skin);
    if(!p.staff&&side===1)sidearm(lower);
  }
  function pose(phase,walking) {
    const step=Math.sin(phase), swing=walking?step:0;
    body.position.y=0;
    torso.position.y=walking?0:.006*step;
    torso.rotation.y=walking?swing*.1:.026*step;
    skull.rotation.y=walking?-.04*swing:step*.096;
    skull.position.y=1.752+torso.position.y;
    skull.rotation.x=.012+Math.cos(phase)*.021;
    for(let i=0;i<2;i++){
      const side=sides[i], stride=side*swing;
      legs[i].rotation.set(.455*stride,side*.085,side*.081);
      knees[i].rotation.x=walking?.055+.72*Math.max(0,side*Math.cos(phase)):.045;
      const aim=!p.staff&&i===1;
      arms[i].rotation.set((aim?-.52:-.12)-(aim?.135:.36)*stride+.019*step,aim?-.29:0,side*(aim?-.145:.11));
    }
    // Ground the lower of heel and toe on the support leg at every phase.
    body.updateMatrixWorld(true);
    const corners=knees.flatMap(knee=>[-.124,.236].map(z=>new T.Vector3(0,-.503,z).applyMatrix4(knee.matrixWorld).y));
    body.position.y=-Math.min(...corners);
  }
  // Sample the same rig for the GLB clips and the street frames.
  const clips=[true,false].map(walking=>{
    const nodes=[torso,skull,...legs,...knees,...arms];
    const times=[],positions=[],breath=[],nod=[],angles=nodes.map(()=>[]);
    for(let i=0;i<=24;i++){
      times.push(i/24*(walking?1:2));
      pose(i*pi/12,walking); positions.push(...body.position.toArray());
      breath.push(...torso.position.toArray());nod.push(...skull.position.toArray());
      nodes.forEach((node,n)=>angles[n].push(...node.quaternion.toArray()));
    }
    const tracks=[new T.VectorKeyframeTrack("body.position",times,positions)];
    tracks.push(new T.VectorKeyframeTrack("torso.position",times,breath),new T.VectorKeyframeTrack("head.position",times,nod));
    nodes.forEach((node,i)=>tracks.push(new T.QuaternionKeyframeTrack(node.name+".quaternion",times,angles[i])));
    return new T.AnimationClip(walking?"Street walk":"Armed idle",times.at(-1),tracks);
  });
  pose(0,false);
  return {root,pose,clips};
}
