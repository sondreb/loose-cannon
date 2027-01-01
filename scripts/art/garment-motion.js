import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Work in torso space. Keep the same deformation field for skin, fabric,
// piping and jewellery, with zero travel at the waist, sides and shoulders.
const ramp=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
function envelope(x,y,z) {
  return ramp(y,1.115,1.302)*(1-ramp(y,1.355,1.524))*
    ramp(z,.135,.265)*(1-ramp(Math.abs(x),.157,.232));
}

function bind(mesh) {
  const geo=mesh.geometry;
  const {position,normal}=geo.attributes;
  const targets=[
    ["lift",0,.019,.003],
    ["sway",.009,0,0],
    ["breath",0,.004,.008],
  ];
  const positions=[],normals=[];
  for(const [name,dx,dy,dz] of targets){
    const delta=new T.BufferAttribute(new Float32Array(position.count*3),3);
    const shading=new T.BufferAttribute(new Float32Array(position.count*3),3);
    delta.name=shading.name=name;
    const n=new T.Vector3(),grad=new T.Vector3();
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const w=envelope(x,y,z);
      if(!w)continue;
      delta.setXYZ(i,w*dx,w*dy,w*dz);
      // Inverse-transpose of the displacement gradient, preserving hard seams.
      const h=.0001;
      grad.set(envelope(x+h,y,z)-w,envelope(x,y+h,z)-w,envelope(x,y,z+h)-w).divideScalar(h);
      n.fromBufferAttribute(normal,i);
      n.addScaledVector(grad,-(dx*n.x+dy*n.y+dz*n.z)/(1+dx*grad.x+dy*grad.y+dz*grad.z)).normalize();
      shading.setXYZ(i,n.x-normal.getX(i),n.y-normal.getY(i),n.z-normal.getZ(i));
    }
    positions.push(delta);normals.push(shading);
  }
  geo.morphTargetsRelative=true;
  geo.morphAttributes={position:positions,normal:normals};
  mesh.updateMorphTargets();
}

// Bake the transforms of the many small trim pieces just once, then animate
// them as a single glTF node, sharing one draw group per finish.
export function bindTailoring(group) {
  const byMaterial=new Map();
  for(const mesh of [...group.children]){
    if(mesh.name==="neckline")continue;
    mesh.updateMatrix();
    const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));
    if(!byMaterial.has(mesh.material))byMaterial.set(mesh.material,[]);
    byMaterial.get(mesh.material).push(geometry);
    mesh.removeFromParent();
  }
  if(byMaterial.size){
    const pieces=Array.from(byMaterial.values(),list=>mergeGeometries(list));
    const trim=new T.Mesh(mergeGeometries(pieces,true),[...byMaterial.keys()]);
    trim.name="tailoredTrim";
    trim.castShadow=trim.receiveShadow=true;
    group.add(trim);
  }
  group.children.forEach(bind);
}

// Solve for the lag behind the body's acceleration at bake time. Warm up
// over several strides so the loop and the first step share the same state.
export function movement(positions,times,walking,outfit) {
  const count=times.length-1,dt=times[1];
  const support=["Driver","Brawler","Rusty Nail","Enforcer","Hostess"].includes(outfit);
  const frequency=support?26:20;
  function response(axis,travel){
    const h=dt/6,offset=i=>positions[((i+count)%count)*3+axis];
    const cycle=[];
    let v=0,x=0;
    for(let pass=0;pass<6;pass++)for(let i=0;i<count;i++){
      const acceleration=(offset(i+1)-2*offset(i)+offset(i-1))/(dt*dt);
      cycle[i]=Math.tanh(x/travel);
      for(let j=0;j<6;j++){
        v-=h*(acceleration+1.22*frequency*v+frequency*frequency*x);
        x+=h*v;
      }
    }
    return cycle;
  }
  const lift=response(1,.022),sway=response(0,.006);
  const result=lift.map((y,i)=>[y,sway[i],walking?0:Math.sin(2*Math.PI*i/count)]);
  result.push(result[0]);
  return result;
}
