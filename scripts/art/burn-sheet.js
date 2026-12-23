import { Vector3 } from "three";

// Frame, torso pitch, thigh pitch (world), knee flexion, upper arm lift,
// spread, elbow bend, head pitch, yaw, hip travel. Two beats of panic,
// weight onto the knees, then the shoulders hit and settle.
const poses=[
  [0,   .04,-.14,.28, .55,.25,.64, .03,.72,0],
  [3,  -.21,-.28,.46,1.14,1.08,.91,-.36,.18,-.09],
  [6,  -.08,-.18,.32,1.89,.77,1.14,-.29,-.33,-.17],
  [9,   .21,-.48,.89, .97,.41,1.76, .46,.55,.01],
  [11, -.11,-.25,1.49,1.44,1.18,.66,-.34,.94,.10],
  [13,  .26,-.54,2.03, .55,.72,.95, .35,1.02,.08],
  [15,  .09,-.41,1.94, .31,.58,.67, .26,1.06,.13],
  [17,  .64,-.12,1.69, .45,.55,.66, .36,1.07,.23],
  [19, 1.28, .56,1.03, .84,.55,.46, .22,1.10,.46],
  [20, 1.62,1.25,.53,1.67,.72,.56,-.07,1.12,.67],
  [21, 1.47,1.45,.42,1.65,.79,.31,-.13,1.12,.73],
  [23, 1.57,1.57,.07,1.61,.84,.18,-.04,1.12,.76],
];

export function burnSheet(root,scene,camera,renderer) {
  const body=root.getObjectByName("body"), head=root.getObjectByName("head");
  const limbs=["L","R"].map(s=>["arm","elbow","leg","knee"].map(id=>root.getObjectByName(id+s)));
  root.getObjectByName("sidearm").visible=false;
  const w=176,h=176;
  const canvas=document.createElement("canvas");
  canvas.width=w*6; canvas.height=h*4;
  const ctx=canvas.getContext("2d");
  const target= (106-h/2)/48/Math.sqrt(.75);
  camera.left=-72/48;camera.right=(w-72)/48;camera.top=h/96;camera.bottom=-h/96;
  camera.position.set(0,5+target,Math.sqrt(75));camera.lookAt(0,target,0);camera.updateProjectionMatrix();
  scene.add(root);
  renderer.setSize(2*w,2*h);
  for(let frame=0;frame<24;frame++){
    const i=Math.max(1,poses.findIndex(p=>p[0]>=frame));
    const a=poses[i-1],b=poses[i],t=(frame-a[0])/(b[0]-a[0]);
    const [,pitch,thigh,bend,lift,spread,fold,nod,yaw,slide]=a.map((v,j)=>v+t*(b[j]-v));
    root.rotation.y=yaw;
    const flail=Math.sin(frame*.83)*Math.min(1,frame/3,Math.max(0,(16-frame)/6));
    body.rotation.set(pitch,0,.2*flail);
    // Pivot at the pelvis instead of rotating the character around their feet.
    body.position.set(0,-.942,0).applyQuaternion(body.quaternion);
    body.position.z+=slide;
    head.rotation.set(nod,-flail*.48+Math.max(0,frame-17)*.18,.24*flail);
    let floor=Infinity;
    for(const [i,[arm,elbow,leg,knee]] of limbs.entries()){
      const s=i?1:-1;
      arm.rotation.set(-lift+s*flail*.54,-s*.24,s*spread+.2*flail);
      elbow.rotation.set(-fold,-s*.2,s*.26*flail);
      leg.rotation.set(thigh-pitch+s*flail*.41,0,s*.12);
      knee.rotation.x=bend;
    }
    root.updateMatrixWorld(true);
    // Plant boots, knees and chin as support shifts. Offset on the floor
    // is baked into the frames, leaving the authoritative tile untouched.
    const support=(part,y,z,r)=>{floor=Math.min(floor,new Vector3(0,y,z).applyMatrix4(part.matrixWorld).y-r);};
    support(head,0,0,.19);
    support(body,.94,0,.17);
    for(const [arm,elbow,leg,knee] of limbs){
      support(knee,0,0,.085);
      support(knee,-.50,-.12,0);
      support(knee,-.50,.23,0);
      support(elbow,0,0,.075);
      support(elbow,-.31,0,.064);
    }
    body.position.y-=floor;
    renderer.render(scene,camera);
    ctx.drawImage(renderer.domElement,(frame%6)*w,Math.floor(frame/6)*h,w,h);
  }
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let f=0;f<24;f++){
    let count=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const alpha=pixels[4*((y+Math.floor(f/6)*h)*canvas.width+x+f%6*w)+3];
      if(alpha<100)continue;
      if(Math.min(x,w-x-1,y,h-y-1)<3)throw Error(root.name+" clipped in frame "+f+" at "+x+","+y);
      count++;
    }
    if(count<600)throw Error(root.name+" missing in frame "+f);
  }
  scene.remove(root);
  return ctx;
}
