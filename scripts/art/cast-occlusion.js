import * as T from "three";

// Offline, short-range ambient occlusion. Project the neutral rig into depth
// maps from a Fibonacci sphere. Each vertex samples its own hemisphere.
// This adds contact shading to both the GLB and sprite sheets without another
// pass in the game. Ignore weapons, which change after the model is loaded.
const size=768, scale=300;
function raster(depth,points,indices) {
  for(let k=0;k<indices.length;k+=3){
    const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
    const ax=points[a],ay=points[a+1],az=points[a+2];
    const bx=points[b]-ax,by=points[b+1]-ay,cx=points[c]-ax,cy=points[c+1]-ay;
    const det=bx*cy-by*cx;
    if(det<=.001)continue;
    const x0=Math.ceil(ax+Math.min(0,bx,cx)),x1=Math.floor(ax+Math.max(0,bx,cx));
    const y0=Math.ceil(ay+Math.min(0,by,cy)),y1=Math.floor(ay+Math.max(0,by,cy));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=(x-ax)*cy-(y-ay)*cx,v=(y-ay)*bx-(x-ax)*by;
      if(u<0||v<0||u+v>det)continue;
      const z=az+(u*(points[b+2]-az)+v*(points[c+2]-az))/det;
      const i=y*size+x;
      if(z>depth[i])depth[i]=z;
    }
  }
}

export function shadeCast(root) {
  root.updateMatrixWorld(true);
  const parts=[];
  function gather(obj) {
    if(obj.name==="sidearm")return;
    if(obj.isMesh){
      const geo=obj.geometry, {position,normal}=geo.attributes;
      const count=position.count;
      parts.push({obj,xyz:position.clone().applyMatrix4(obj.matrixWorld).array,
        normals:normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(obj.matrixWorld)).array,
        indices:geo.index?.array??Uint32Array.from({length:count},(_,i)=>i),
        projected:new Float32Array(count*3),occlusion:new Float32Array(count)});
    }
    obj.children.forEach(gather);
  }
  gather(root);
  const depth=new Float32Array(size*size),samples=44;
  for(let i=0;i<samples;i++){
    const dy=(i+.5)*2/samples-1,r=Math.sqrt(1-dy*dy);
    const ca=Math.cos(2.399963*i),sa=Math.sin(2.399963*i);
    const dx=r*ca,dz=r*sa;
    depth.fill(-Infinity);
    for(const {xyz,indices,projected:p} of parts){
      for(let j=0;j<p.length;j+=3){
        const x=xyz[j],y=xyz[j+1]-1,z=xyz[j+2];
        p[j]=size/2+(sa*x-ca*z)*scale;
        p[j+1]=size/2+(r*y-dy*(ca*x+sa*z))*scale;
        p[j+2]=dx*x+dy*y+dz*z;
      }
      raster(depth,p,indices);
    }
    for(const {normals:n,projected:p,occlusion} of parts){
      for(let j=0;j<p.length;j+=3){
        const cosine=n[j]*dx+n[j+1]*dy+n[j+2]*dz;
        if(cosine<=0)continue;
        const distance=depth[Math.round(p[j+1])*size+Math.round(p[j])]-p[j+2];
        if(distance*cosine>.003 && distance<.19)
          occlusion[j/3]+=cosine*(1-T.MathUtils.smoothstep(distance,.04,.19))*4/samples;
      }
    }
  }
  const materials=new Map();
  function tinted(source){
    if(!materials.has(source)){
      const mat=source.clone();
      mat.vertexColors=true;
      materials.set(source,mat);
    }
    return materials.get(source);
  }
  for(const {obj,indices,occlusion} of parts){
    // Filter over connected triangles, never bleeding over gaps between locks.
    const sum=new Float32Array(occlusion.length),count=new Uint16Array(sum.length);
    for(let pass=0;pass<3;pass++){
      sum.fill(0); count.fill(0);
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j],b=indices[j+1],c=indices[j+2];
        sum[a]+=occlusion[b]+occlusion[c];sum[b]+=occlusion[c]+occlusion[a];sum[c]+=occlusion[a]+occlusion[b];
        count[a]+=2;count[b]+=2;count[c]+=2;
      }
      for(let j=0;j<sum.length;j++)if(count[j])occlusion[j]=.32*occlusion[j]+.68*sum[j]/count[j];
    }
    // Simple reusable primitives still share geometry and materials.
    const mat=obj.material;
    if(!Array.isArray(mat)&&!mat.map&&!mat.name.startsWith("skin-"))continue;
    if(obj.geometry.type==="SphereGeometry"&&obj.scale.length()<.11)continue;
    const geo=obj.geometry.clone(),base=geo.attributes.color;
    const color=new T.BufferAttribute(new Uint8Array(sum.length*3),3,true);
    const strength=obj.name==="portrait"?.67:obj.name==="combedHair"?.91:.78;
    for(let j=0;j<sum.length;j++){
      const shadow=Math.min(1,occlusion[j])*strength;
      color.setXYZ(j,Math.min(1,(base?.getX(j)??1)*(1-shadow*.94)),
        Math.min(1,(base?.getY(j)??1)*(1-shadow)),Math.min(1,(base?.getZ(j)??1)*(1-shadow)));
    }
    geo.setAttribute("color",color);
    obj.geometry=geo;
    obj.material=Array.isArray(mat)?mat.map(tinted):tinted(mat);
  }
}
