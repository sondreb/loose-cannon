/** Render the customized rig off the game thread. Keep the street atlas layout
 * and hand poses identical to scripts/art/model-studio.js. */
import * as T from "three";
import type { BossLook } from "@loose-cannon/shared";
import { loadActor, fitActor, disposeObject } from "./tailor";

// 96 poses at the same resolution as the street cast. Neither atlas edge
// exceeds 2048 pixels, including on a phone with a limited drawing buffer.
const w=168,h=224,view=2.7;
const surface=new OffscreenCanvas(w*12,h*8);
const renderer=new T.WebGLRenderer({canvas:surface,alpha:true,antialias:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.24;
renderer.autoClear=false;
const scene=new T.Scene();
scene.add(new T.HemisphereLight(0xc5d9e9,0x463c34,2.3));
function light(color:number,power:number,x:number,y:number,z:number) {
  const lamp=new T.DirectionalLight(color,power);
  lamp.position.set(x,y,z);
  scene.add(lamp);
}
light(0xffdfac,3.8,-4,8,5);
light(0x70dcff,3.35,5,3,-5);
light(0xff6984,1.42,-5,2,-3);
const half=view/2;
const camera=new T.OrthographicCamera(-half*w/h,half*w/h,half,-half,.01,100);
const focus=.36*view/Math.cos(Math.PI/6);
camera.position.set(10,focus+Math.sqrt(200/3),10);
camera.lookAt(0,focus,0);

async function render(look:BossLook) {
  const actor=await loadActor(look.face,look);
  const root=actor.scene;
  const joint=(name:string)=>root.getObjectByName(name)!;
  try {
    fitActor(root,look);
    joint("sidearm").visible=false;
    scene.add(root);
    const mixer=new T.AnimationMixer(root);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.setScissorTest(true);
    for(const walking of [false,true]){
      const clip=actor.animations.find(c=>c.name===(walking?"Street walk":"Armed idle"))!;
      const action=mixer.clipAction(clip).play();
      const base=clip.tracks.find(t=>t.name==="body.position");
      const count=walking?8:4;
      for(let frame=0;frame<count;frame++){
        mixer.setTime(clip.duration*frame/count);
        if(!walking) {
          joint("armL").rotation.set(-.66,.59,.17);
          joint("legL").rotation.x=-.49;
          joint("legR").rotation.x=.14;
          joint("kneeL").rotation.x=.31;
          joint("kneeR").rotation.x=.26;
          joint("ankleL").rotation.x=.18;
          joint("ankleR").rotation.x=-.4;
          joint("elbowL").rotation.x=-.94;
          // GLB idle has 24 samples. Keep the crouch independent of mixer caching.
          joint("body").position.y=(base?.values[frame*18+1] ?? 0)-.034;
        }
        for(let dir=0;dir<8;dir++){
          root.rotation.y=1.5*Math.PI-dir*Math.PI/4;
          const x=(frame+(walking?4:0))*w,y=(7-dir)*h;
          renderer.setViewport(x,y,w,h);
          renderer.setScissor(x,y,w,h);
          renderer.render(scene,camera);
        }
      }
      action.stop();
    }
    // Match the dark edge on the stock cast so silhouettes read over lit pavement.
    const ink=new OffscreenCanvas(surface.width,surface.height);
    const ctx=ink.getContext("2d")!;
    for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]) ctx.drawImage(surface,x,y);
    ctx.globalCompositeOperation="source-in";
    ctx.fillStyle="#0a0a19";
    ctx.fillRect(0,0,ink.width,ink.height);
    ctx.globalCompositeOperation="source-over";
    ctx.drawImage(surface,0,0);
    return ink.transferToImageBitmap();
  } finally {
    renderer.setScissorTest(false);
    scene.remove(root);
    disposeObject(root);
  }
}
self.onmessage=async ({data}:MessageEvent<BossLook>)=>{
  try {
    const bitmap=await render(data);
    self.postMessage({bitmap},{transfer:[bitmap]});
  } catch(error) { self.postMessage({error:String(error)}); }
};
