import * as T from "three";
import type { WeaponId } from "@loose-cannon/shared";

/** Hand-local models, in meters. The same geometry is used for the viewer
 * and the depth-masked, eight-direction street attachments. +Z is forward. */
export function weaponModel(id: WeaponId): T.Group {
  const gun = new T.Group();
  const material = (color: number, metalness = .36) =>
    new T.MeshStandardMaterial({color, metalness, roughness:.59, emissive:color, emissiveIntensity:.13});
  const blue = material(0x364257), black = material(0x181b24), steel = material(0xb4bdca);
  const wood = material(0xb85e2a,.13), red = material(0xe64628), brass = material(0xffb34b);
  function mesh(geo: T.BufferGeometry, mat: T.Material, x:number,y:number,z:number) {
    const obj = new T.Mesh(geo,mat);
    obj.position.set(x,y,z);
    obj.castShadow = obj.receiveShadow = true;
    gun.add(obj);
    return obj;
  }
  const block = (mat:T.Material,y:number,z:number,w:number,h:number,d:number) =>
    mesh(new T.BoxGeometry(w,h,d),mat,0,y,z);
  const barrel = (mat:T.Material,y:number,z:number,r:number,l:number,x=0) => {
    const obj=mesh(new T.CylinderGeometry(r,r,l,12),mat,x,y,z);
    obj.rotation.x=Math.PI/2;
    return obj;
  };
  if (id === "pipe") {
    barrel(steel,0,.16,.038,.74);
    for (const z of [-.18,.49]) barrel(blue,0,z,.049,.064);
    barrel(black,0,0,.042,.18);
    barrel(black,0,.53,.026,.01);
  } else if (id === "switchblade") {
    block(wood,0,0,.06,.07,.22);
    block(brass,0,.104,.073,.11,.025);
    block(steel,0,.21,.02,.066,.2);
    mesh(new T.ConeGeometry(.039,.13,4),steel,0,.003,.37).rotation.x=Math.PI/2;
  } else {
    block(black,-.058,-.006,.07,.194,.092).rotation.x=-.2;
    const short=id==="pistol" || id==="uzi";
    if (short) {
      const uzi=id==="uzi";
      block(blue,.031,.084,.096,uzi?.123:.074,.33);
      block(uzi?black:steel,.079,.083,.099,.031,.326);
      block(red,.102,.202,.022,.02,.026);
      barrel(black,.04,.265,.032,uzi?.12:.052);
      if (uzi) {
        block(blue,-.174,0,.062,.209,.076);
        for (let i=0;i<4;i++)block(steel,.025,.104+.03*i,.1,.073,.01);
        block(black,.058,-.145,.035,.04,.14);
      }
    } else {
      const heavy=id==="minigun" || id==="flamethrower";
      block(heavy?blue:wood,-.015,-.175,.09,.103,.32).rotation.x=-.24;
      block(black,.044,.104,.122,.132,.364);
      block(blue,.097,.112,.128,.042,.363);
      if (id==="shotgun") {
        for (const x of [-.031,.031]) barrel(steel,.081,.472,.031,.51,x);
        block(wood,.008,.39,.112,.08,.223);
        block(red,.119,.67,.02,.025,.036);
      } else if (id==="tommy") {
        barrel(blue,.058,.421,.036,.39);
        barrel(steel,.058,.624,.043,.06);
        for(let i=0;i<6;i++)barrel(black,.058,.31+.027*i,.048,.012);
        const drum=mesh(new T.CylinderGeometry(.117,.117,.122,18),blue,0,-.071,.16);
        drum.rotation.z=Math.PI/2;
        mesh(new T.CylinderGeometry(.084,.084,.128,18),black,0,-.071,.16).rotation.z=Math.PI/2;
        mesh(new T.CylinderGeometry(.037,.037,.13,14),brass,0,-.071,.16).rotation.z=Math.PI/2;
        block(wood,-.038,.398,.065,.178,.078).rotation.x=.32;
      } else if (id==="minigun") {
        barrel(blue,.044,.145,.14,.288);
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          barrel(steel,.044+.081*Math.cos(a),.522,.027,.524,.081*Math.sin(a));
        }
        for(const z of [.335,.634,.727]) barrel(black,.044,z,.124,.047);
        barrel(brass,.044,.37,.125,.036);
        block(black,.2,.159,.071,.08,.15);
      } else {
        barrel(red,.031,.15,.117,.3);
        for(const z of [.037,.255])barrel(brass,.031,z,.122,.036);
        barrel(steel,.06,.429,.047,.38);
        barrel(blue,.06,.62,.076,.12);
        barrel(brass,.06,.692,.062,.038);
        barrel(red,.005,.725,.022,.057);
      }
    }
  }
  // Small hardware catches the moving key light in the crew viewer.
  if(id!=="pipe" && id!=="switchblade"){
    const small=id==="pistol" || id==="uzi";
    const rim=small?.051:.067;
    for(const side of [-1,1]){
      for(const z of [-.04,.045,.182]) {
        mesh(new T.CylinderGeometry(.009,.009,.006,8),steel,side*rim,.04,z).rotation.z=Math.PI/2;
      }
      for(let i=0;i<5;i++) {
        mesh(new T.BoxGeometry(.007,.044,.008),black,side*rim,.05,-.07+.015*i).rotation.x=.24;
      }
    }
    if(id==="shotgun")for(let i=0;i<7;i++)block(black,.005,.31+i*.026,.114,.081,.007);
    if(id==="minigun")for(let i=0;i<9;i++){
      const round=barrel(brass,.05-.023*i,.133,.013,.12,.14+.018*Math.sin(i*.53));
      round.rotation.y=.14;
    }
    if(id==="flamethrower"){
      const hose=new T.CatmullRomCurve3([new T.Vector3(.07,0,-.18),new T.Vector3(.15,-.24,.12),
        new T.Vector3(.085,-.16,.38),new T.Vector3(.025,.02,.46)]);
      mesh(new T.TubeGeometry(hose,18,.018,8,false),black,0,0,0);
      for(let i=0;i<4;i++)barrel(black,.06,.575+i*.025,.079,.012);
      barrel(brass,.034,.383,.016,.38,.055);
      block(black,.172,.15,.04,.035,.18);
      for(const z of [.07,.23])block(steel,.148,z,.032,.06,.03);
    }
  }
  return gun;
}
