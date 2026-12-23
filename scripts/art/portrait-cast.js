import { sculptFace } from "./face-rig.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Landmarks measured on a 206-unit square. Eyes (left/right), then chin.
// The original painting supplies the albedo on the front of a shaped head.
const cast = [
  // Look, landmarks, skin, hair, hairstyle, jacket, shirt, build, wardrobe.
  ["goon-m-01",[102,54,132,60,114,119],"ae7052","251c1a","crop","202431","e7d6ab",1.1,"biker"],
  ["goon-m-02",[79,55,105,50,100,101],"ab735d","141321","pompadour","812963","1c151f",.95,"pinstripe"],
  ["goon-m-03",[104,63,130,64,112,116],"d39c7f","32272c","beanie","242a35","e4dcc9",.87,"patches"],
  ["goon-m-04",[108,69,135,72,119,127],"b27751","27201e","slick","352328","e8cca0",1.04,"waistcoat"],
  ["goon-m-05",[86,39,109,36,100,80],"d49354","312323","bald","a52c24","fff1c7",1.23,"plaid"],
  ["goon-m-06",[92,62,115,59,107,100],"c28c78","1b1726","punk","694196","211f29",.91,"hoodie"],
  ["goon-m-07",[90,70,125,70,108,127],"c17a5b","231920","quiff","b52988","532140",1.02,"silk"],
  ["goon-m-08",[82,69,110,68,97,119],"aa8675","121427","knot","1b2531","525975",1.15,"vest"],
  ["goon-f-01",[86,51,105,46,98,85],"ac674a","211526","waves","24202c","161218",.98,"leather"],
  ["goon-f-02",[118,46,139,51,126,87],"f3d4cc","d8e3f3","bob","a9c5db","808dba",.89,"chrome"],
  ["goon-f-03",[90,58,111,55,104,93],"e1a177","fbd780","sweep","ff2483","ee2380",.95,"leopard"],
  ["goon-f-04",[120,46,139,55,121,87],"84452f","201328","curls","20202b","fcf0df",1.03,"denim"],
  ["goon-f-05",[115,42,139,47,122,81],"ebc1ae","131527","bob","ae1528","bf2332",.88,"brocade"],
  ["goon-f-06",[89,47,113,41,108,89],"d79165","ba481b","curls","536579","9b2521",.97,"match"],
  ["goon-f-07",[92,48,114,45,110,83],"bd865b","211c1b","long","b42923","191720",.98,"race"],
  ["goon-f-08",[87,70,106,66,101,100],"e5ae94","f21b8d","hawk","28212f","1a141c",.93,"studs"],
  ["goon-f-09",[87,73,116,71,104,117],"864327","1d1319","afro","f3a310","18171b",.98,"taxi"],
  ["goon-f-10",[82,81,114,80,100,133],"ba714c","291818","rolls","066d6c","ebe2ce",1,"corner"],
  ["goon-f-11",[81,72,115,68,102,124],"d79062","ae3814","braids","29252a","c34c1a",1.09,"electric"],
  ["goon-f-12",[85,63,116,62,103,112],"c68260","beb5bc","pompadour","183cba","161620",.95,"pearls"],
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
  const mesh = new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40);
  return part(parent,mesh,mat,0,0,0,1,1,depth);
}

function head(g, profile, skin, image) {
  const {face,radius}=sculptFace(profile,image);
  g.add(face);
  // Blend the jaw into the moving neck and give the chin an underside in low views.
  ball(g,skin,0,-.169,.021,.102,.043,.09);
  ball(g,skin,0,-.19,-.009,.085,.068,.082);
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

// Tapered highlights around a lock of hair. Generate this small repeating
// material once for the whole cast so the same detail survives GLB export.
function hairTexture(){
  const c=document.createElement("canvas");c.width=c.height=128;
  const ctx=c.getContext("2d");
  ctx.fillStyle="#ddd";ctx.fillRect(0,0,128,128);
  for(let i=0;i<84;i++){
    const x=i*128/84;
    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+8,44,x-9,77,x,128);
    ctx.lineWidth=.5+(i*7%11)/8;
    ctx.strokeStyle=["#fff","#888","#ccc","#aaa","#fff","#777","#ddd"][i%7];
    ctx.stroke();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
let fibre;
function hairdo(g,p,skin) {
  const {cut}=p;
  const hair=color(p.hair,.15).clone();
  hair.map=fibre??=hairTexture();
  hair.color.multiplyScalar(1.32);
  hair.roughness=.58;
  const shine=hair.clone();
  shine.color.lerp(new T.Color("#dcbcac"),.04);
  const strand=(points,thickness,mat=hair)=>{
    const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    const tube=new T.TubeGeometry(curve,10,thickness,6,false);
    const v=tube.attributes.position;
    for(let i=0;i<v.count;i++){
      const t=Math.floor(i/7)/10;
      const at=curve.getPointAt(t);
      const point=new T.Vector3().fromBufferAttribute(v,i).lerp(at,.96*t**2);
      v.setXYZ(i,point.x,point.y,point.z);
    }
    tube.computeVertexNormals();
    part(g,tube,mat,0,0,0);
  };
  const hairline=(x,y,z,w,h,d,tilt=0,mat=hair)=>{
    const lock=ball(g,mat,x,y,z,w,h,d); lock.rotation.z=tilt;
    return lock;
  };
  if(["quiff","pompadour","slick","punk"].includes(cut)){
    for(let i=-5;i<=5;i++){
      const d=i/5,r=Math.abs(d),x=d*.137;
      const height=(cut==="slick"?.233:cut==="punk"?.258:.246)-.053*r;
      strand([[x,.137-.044*r,.109-.035*r],[x-.023,height-.024,.137-.048*r],
        [x+.009,height,.017],[x+.028,height-.042,-.123],[x+.027,.114,-.171]],
        cut==="punk"?.023:.016,i%3===0?shine:hair);
    }
  }
  if(["curls","waves","long"].includes(cut)){
    for(const s of sides)for(let i=0;i<6;i++){
      const x=s*(.142+i*.012);
      const curl=cut==="curls"?.032:.014;
      const points=Array.from({length:11},(_,j)=>[
        x+(j>1?curl*Math.sin(j*1.7+i):0),.159-j*.061+i*.005,.096+.051*Math.sin(j*.63+i*.32)-j*.009
      ]);
      strand(points,.012,i%3?hair:shine);
    }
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
  if(cut==="sweep"){
    for(let j=0;j<7;j++)strand([[-.011+j*.012,.212,.043],[-.094+j*.009,.172,.143],[-.129+j*.01,.06,.172],[-.14+j*.009,-.089,.145]],.012,j%3?hair:shine);
  }
  if(cut==="braids"){
    const wool=color("f46210");
    hairline(0,.021,-.111,.185,.189,.111);
    hairline(0,.145,-.029,.206,.19,.203,-.085,wool);
    band(g,wool,0,.113,-.016,.214,.209,.087).rotation.z=.06;
    for(let i=0;i<22;i++){
      const a=i*pi/11;
      line(g,color("d54508"),[.213*Math.sin(a),.09,.207*Math.cos(a)-.016],
        [.21*Math.sin(a),.148,.205*Math.cos(a)-.016],.005);
    }
    hairline(-.082,.073,.124,.042,.101,.038,-.72);
    for(const s of sides){
      for(let j=0;j<10;j++){
        const zig=j%2?1:-1;
        hairline(s*(.161+zig*.012),.033-j*.05,Math.min(.208,.015+.037*j),
          .045,.061,.045,s*zig*.56,j%3===1?color("cf5218"):hair);
      }
      band(g,ink,.161*s,-.453,.201,.044,.044,.036);
      hairline(.159*s,-.511,.206,.04,.063,.034);
    }
    return;
  }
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
    for(let j=0;j<3;j++)line(g,ink,[-.101+j*.009,.083,.166+j*.005],[-.094+j*.009,.099,.17+j*.005],.003);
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
    if(cut==="crop"){
      for(let j=-7;j<=7;j++){
        const x=j*.019,y=.146-.033*(j/7)**2;
        strand([[x,y-.054,.113-.05*(j/7)**2],[x-.013,y+.024,.132-.04*(j/7)**2],[x+.024,y+.079,.015]],.013,j%4?hair:shine);
      }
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
      strand([[0,.14,0],[Math.cos(a)*.12,.206,.12*Math.sin(a)],[Math.cos(a)*.206,.204+.071*Math.sin(i*1.52),.194*Math.sin(a)]],.039,i%4?hair:shine);
    }
    for(let j=-3;j<4;j++) strand([[j*.027,.204,.06],[j*.036-.02,.139,.15],[j*.04-.028,.048+.049*Math.sin(j*5),.171]],.023,j===-1?shine:hair);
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
        const x=s*(.176+i*.012+Math.sin(i*6+k)*.036);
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

// Cut the top and neckline from a single curved front so the seams stay flush
// as the torso turns. The lapels, chains and pins follow the same surface.
function tailoredFront(g,p,coat,shirt,skin) {
  const kind=p.outfit;
  const scoop=["corner","denim","taxi","leopard","match","bar"].includes(kind);
  const fabric=["chrome","studs","club","bar","brocade","leather"].includes(kind)?coat:shirt;
  const drop=["leather","studs","race","club","fur","chrome"].includes(kind)?.027:0;
  // Draped fabric over a continuous ribcage. Softly merge the two lobes
  // at the sternum, with more fullness below the bust line than above.
  const fullness=.194+(p.build-.95)*.24+(["fur","leather","club","chrome","brocade"].includes(kind)?.024:0);
  function depth(x,y){
    const u=Math.hypot(x,.012);
    const base=.74*(.171+.08*Math.min(1,Math.max(0,(y-1.13)/.235)));
    const ribs=Math.sqrt(Math.max(.0025,base**2-(x*.69)**2));
    const dy=y-1.326;
    const lobe=Math.exp(-(((u-.101)/.129)**2+(dy/(dy<0?.106:.147))**2));
    const sternum=Math.exp(-((x/.035)**2));
    const taper=Math.min(1,Math.max(0,(1.538-y)/.083));
    const shoulder=Math.min(1,Math.max(0,(1.563-y)/.085));
    return ribs*(.51+.49*shoulder)+(fullness-.052*sternum)*lobe*taper+.018;
  }
  const at=(x,y,offset=0)=>[x,y,depth(x,y)+offset];
  const neckline=x=>1.277-drop+.22*Math.min(1,(Math.abs(x)/.148)**(scoop?2:1.12));
  const cloth=new T.PlaneGeometry(1,1,80,48);
  const pos=cloth.attributes.position;
  for(let j=0;j<=48;j++)for(let i=0;i<=80;i++){
    const x=(i-40)*.006, edge=neckline(x);
    const top=1.555-.035*Math.min(1,Math.abs(x)/.14);
    const y=j<=18?top-(top-edge)*j/18:j===19?edge-.009:edge-.009-(edge-1.095)*(j-19)/29;
    const z=depth(x,y);
    // Blend the outside into the jacket at the armholes and waist.
    const width=Math.min(.24,.151+Math.max(0,y-1.14)*.51,.16+Math.max(0,1.55-y)*1.18);
    const edgeFade=Math.max(0,Math.min(1,(width-Math.abs(x))/.042));
    // Tuck side vertices inside the torso as well as fading their depth.
    const cut=Math.min(.23,.149+Math.max(0,y-1.14)*.39,.152+Math.max(0,1.55-y)*1.18);
    const seam=Math.min(1,Math.max(0,(y-1.086)/.038));
    pos.setXYZ(j*81+i,Math.sign(x)*Math.min(cut,Math.abs(x)),y,z*edgeFade*seam*(1-Math.max(0,(y-1.511)*9)));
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
  if(!["studs","chrome","bar","club","brocade"].includes(kind)){
    for(const s of sides){
      const panel = new T.PlaneGeometry(1,1,18,32);
      const points=panel.attributes.position;
      for(let i=0;i<points.count;i++){
        const u=points.getX(i)+.5,t=points.getY(i)+.5;
        const x=s*(.082+.073*t)+(u-.5)*.084,y=1.16+.336*t-.021*(u-.5)*s;
        points.setXYZ(i,x,y,depth(x,y)+.014);
      }
      // Follow the lapel with a narrow rolled edge instead of a straight floating bar.
      let prev;
      for(let j=0;j<=18;j++){
        const t=j/18;
        const point=at(s*(.042+.073*t),1.16+.336*t,.018);
        if(prev)line(g,kind==="leather"?silver:ink,prev,point,.0038);
        prev=point;
      }
      panel.computeVertexNormals();
      part(g,panel,kind==="corner"?ivory:kind==="leopard"?ink:coat,0,0,0);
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
}

function wardrobe(g,p,coat,shirt,skin) {
  const kind=p.outfit;
  const open=["biker","pinstripe","patches","waistcoat","plaid","hoodie","silk","leather","leopard","match","denim","race","fur","taxi","corner","electric","pearls"].includes(kind);
  if(p.female)tailoredFront(g,p,coat,shirt,skin);
  const waist=p.female?.16:.22;
  ball(g,coat,0,1.418,0,p.female?.283:.314,.12,.168);
  ball(g,skin,0,1.562,0,.089,.115,.094);
  if(p.female){
    shaped(g,skin,[[.13,1.484],[.132,1.51],[.115,1.526],[.094,1.549],[.081,1.577],[.079,1.627]],.91);
    for(const s of sides){
      const clasp=kind==="chrome"?silver:gold;
      // Individually wrapped belt loops and pocket seams.
      box(g,boot,s*.114,.952,.164,.031,.101,.026).rotation.y=s*.37;
      ball(g,clasp,s*.114,.978,.178,.007,.007,.005);
      line(g,ink,[s*.11,1.018,.148],[s*.189,1.003,.089],.006);
    }
  }
  if(p.female){
    shaped(g,coat,[[0,.924],[.236,.924],[.239,.955],[.224,.995],[.19,1.045],[.166,1.092],[waist,1.127],[.169,1.164],[.199,1.22],[.222,1.284],[.237,1.35],[.251,1.42],[.245,1.466],[.216,1.49],[.16,1.515],[.085,1.535],[0,1.535]],.744);
  }else shaped(g,coat,[[0,.924],[.218,.924],[.228,1.007],[waist,1.135],[.236,1.31],[.253,1.39],[.264,1.47],[.19,1.515],[.09,1.54],[0,1.54]],.74);
  band(g,skin,0,1.56,.003,.091,.091,.183);
  band(g,boot,0,.953,0,.244,.184,.085);
  box(g,kind==="studs"?silver:gold,0,.955,.181,.092,.062,.018);
  box(g,ink,.229,.905,-.012,.106,.179,.124);
  if(open && !p.female){
    shaped(g,shirt,[[0,1.001],[.103,1.001],[.089,1.148],[.12,1.373],[.143,1.477],[.069,1.51],[0,1.51]],.69).position.z=.115;
    for(const s of sides){
      const collar=box(g,kind==="leopard"?ink:kind==="corner"?ivory:coat,s*.141,1.346,.159,.119,.332,.069);
      collar.rotation.z=-s*.265;
      line(g,kind==="biker"||kind==="leather"?silver:ink,[s*.064,1.008,.161],[s*.1,1.226,.193],.009);
      line(g,piping,[s*.167,1.488,.178],[s*.099,1.22,.201],.005);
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
  if(!p.female && !["vest","apron","hoodie"].includes(kind)){
    for(const s of sides) {
      line(g,gold,[s*.105,1.536,.051],[s*.081,1.475,.198],.011);
      line(g,gold,[s*.081,1.475,.198],[0,1.359,.225],.011);
    }
    ball(g,gold,0,1.334,.22,.038,.043,.015);
  }
}

function limbDetails(upper,lower,p,side,coat,skin) {
  const outfit=p.outfit;
  const bare=["studs","match","denim","bar","chrome","club"].includes(outfit);
  const rolled=["brocade","waistcoat","apron","plaid","vest"].includes(outfit);
  const material = bare?skin:outfit==="waistcoat"||outfit==="vest"?color(p.shirt):coat;
  const bulk=p.female?.84:Math.min(1.13,p.build);
  const sleeve=shaped(upper,material,[[0,-.319],[.046,-.313],[.074,-.291],[.082,-.265],[.085,-.231],[.099,-.172],[.098,-.137],[.096,-.113],[.103,-.086],[.115,-.054],[.121,-.021],[.118,.007],[.109,.031],[.092,.055],[.065,.074],[.037,.084],[0,.09]],bare?.88:1.02);
  sleeve.scale.x=bulk;
  const cuff=shaped(lower,rolled||bare?skin:coat,[[0,-.26],[.064,-.254],[.069,-.151],[.087,-.069],[.087,-.008],[.064,.04],[0,.04]],1.04);
  cuff.scale.x=bulk;
  if(p.female){
    cuff.scale.z=.9;
    sleeve.rotation.z=-side*.048;
  }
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
  if(outfit==="taxi" || outfit==="corner"){
    const trim=outfit==="taxi"?ink:ivory;
    for(const y of [-.142,-.193])band(upper,trim,0,y,0,.108*bulk,.112,.024);
    box(upper,trim,0,.073,0,.116,.027,.042);
  }
  if(outfit==="plaid"){
    for(const y of [-.023,-.087,-.175]){
      const r=y===-.023?.116:.103;
      band(upper,color("451f25"),0,y,0,r*bulk,r*1.03,.026);
      band(upper,ivory,0,y-.019,0,r*bulk,r*1.04,.005);
    }
    for(const s of sides)line(upper,color("47151e"),[s*.05,-.016,.112],[s*.044,-.208,.089],.009);
  }
  if (outfit==="leopard") for(let i=0;i<15;i++){
    const a=i*2.4,y=.015-.017*i;
    const r=.094+.022*Math.exp(-(((y+.018)/.066)**2))-.008*Math.max(0,(-y-.17)/.06);
    const spot=ball(sleeve,ink,Math.cos(a)*r,y,Math.sin(a)*r,.008,.018,.021);
    spot.rotation.y=-a;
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
  const hips=ball(body,pants,0,.903,p.female?-.021:0,p.female?.253:.231,.128,p.female?.194:.159);
  hips.name="hips";
  wardrobe(torso,p,coat,color(p.shirt),skin);
  const skull=group(body,"head",0,1.752,.01);
  skull.scale.setScalar(p.female?.905:.937);
  head(skull,p,skin,image);
  hairdo(skull,p,skin);
  const legs=[], knees=[], arms=[];
  for(const side of sides){
    const suffix=side<0?"L":"R";
    const leg=group(body,"leg"+suffix,side*.111,.942,0);legs.push(leg);
    const knee=group(leg,"knee"+suffix,0,-.408,0);knees.push(knee);
    if(p.female){
      // Taper from hip to kneecap and offset the calf muscle behind the shin.
      const thigh=shaped(leg,pants,[[0,-.46],[.061,-.434],[.078,-.395],[.082,-.355],[.089,-.307],[.112,-.228],[.127,-.153],[.133,-.085],[.126,-.037],[.11,.01],[.065,.04],[0,.04]],1.23);
      thigh.position.z=-.014;
      shaped(knee,pants,[[0,-.37],[.066,-.34],[.069,-.23],[.086,-.168],[.089,-.123],[.081,-.069],[.072,-.025],[.08,.019],[.061,.055],[0,.055]],1.13).position.z=-.012;
      for(const i of [-1,1]){
        band(leg,pants,0,-.351+i*.018,-.01,.085,.108,.011).rotation.z=i*.17;
        band(knee,pants,0,-.121+i*.016,-.011,.09,.103,.012).rotation.z=i*.13;
      }
    }else{
      shaped(leg,pants,[[0,-.456],[.085,-.407],[.093,-.315],[.115,-.16],[.113,-.042],[.09,.032],[0,.032]],1.07);
      shaped(knee,pants,[[0,-.369],[.075,-.348],[.089,-.19],[.088,-.035],[.076,.044],[0,.044]],1.08);
      for (const i of [-1,1]) {
        band(leg,pants,0,-.355+i*.019,0,.093,.106,.021).rotation.z=i*.17;
        band(knee,pants,0,-.146+i*.022,0,.094,.1,.019).rotation.z=i*.15;
      }
    }
    if(["vest","biker","plaid","match","patches"].includes(p.outfit)){
      box(leg,pants,side*.105,-.203,0,.054,.164,.146);
      box(leg,boot,side*.135,-.141,0,.019,.04,.157);
    }
    shaped(knee,boot,[[.091,-.39],[.086,-.31],[.083,-.271],[.093,-.224],[.096,-.194],[.067,-.19]],1.09);
    band(knee,ink,0,-.204,0,.098,.106,.025);
    const shoe=p.female?.91:1;
    ball(knee,boot,0,-.399,.024,.095*shoe,.092,.14);
    ball(knee,boot,0,-.418,.126,.096*shoe,.065,.109);
    box(knee,ink,0,-.48,.056,.19*shoe,.046,.341);
    ball(knee,ink,0,-.48,.167,.089*shoe,.023,.075);
    box(knee,boot,0,-.39,.142,.13*shoe,.073,.122).rotation.x=.22;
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
  return {root,pose,clips,image};
}
